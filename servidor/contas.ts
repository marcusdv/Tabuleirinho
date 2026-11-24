// =====================================================================
// CONTAS (SERVIDOR): quem é cada pessoa que entra na mesa. Decidido com o dono em 23/11/2026 (ver `docs/historico.md`).
//
//   - A conta é NOME + SENHA CURTA e existe SÓ NESTE SERVIDOR (o mestre é o dono dela; não há e-mail nem login do Google).
//   - O nome é ÚNICO (sem diferenciar maiúsculas, acentos nem pontuação: "Ana" e "ana!" são a mesma conta). O ID do usuário que as permissões usam vem dele.
//   - A senha nunca é guardada: só o resultado do `scrypt` (com um sal próprio de cada conta). A comparação é de tempo constante.
//   - Entrar dá um TOKEN DE SESSÃO (32 bytes aleatórios). O navegador o guarda; o servidor guarda só o HASH dele (se o arquivo vazar, ninguém vira ninguém).
//     A sessão NÃO expira: só acaba quando a pessoa sai, o mestre encerra, ou a conta é apagada.
//   - O MESTRE é a conta criada ENQUANTO NÃO HÁ MESTRE e SÓ pelo computador do servidor (conexão direta, sem cabeçalhos de túnel). Antes disso ninguém mais cria conta
//     (para um jogador da mesma rede não ocupar o lugar). Depois, o mestre só entra pelo computador do servidor.
//   - Muitas senhas erradas seguidas travam a tentativa por um tempo (por pessoa de fora + nome, e só por pessoa de fora).
//
// Nada aqui sabe de HTTP nem de WebSocket: quem chama diz se a conexão é direta, qual o IP e se o nome está banido. Assim dá para testar sem subir o servidor.
// O arquivo é `dados/contas.json` (gravado na fila, num temporário e depois renomeado).
// =====================================================================

import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { promisify } from "node:util";
import { idDeUsuarioDoNome } from "../src/permissoes.ts";
import { PASTA_DE_DADOS } from "./dados.ts";
import { naFilaDeArquivos } from "./fila.ts";

const derivar = promisify(scrypt) as (senha: string, sal: Buffer, tamanho: number) => Promise<Buffer>;

export const NOME_MAX = 30;
export const SENHA_MIN = 4;
export const SENHA_MAX = 100;
/** Quantas senhas erradas seguidas travam a tentativa, por quanto tempo, e o teto de entradas guardadas (para o mapa de tentativas não crescer sem fim). */
export const FALHAS_ATE_TRAVAR = 5;
/** Por NOME (qualquer que seja o IP, que pode ser forjado por cabeçalho): o limite é maior, para quem erra a própria senha não ser travado por pouco. */
export const FALHAS_POR_NOME_ATE_TRAVAR = 20;
export const MS_DE_TRAVA = 5 * 60 * 1000;
const MAX_CHAVES_DE_TENTATIVA = 5000;

export interface Conta {
    id: string; // o id de usuário (`u_ana`): é o que as permissões, os favoritos e o banimento usam
    nome: string; // como a pessoa escreveu ao criar (é o que aparece no jogo)
    sal: string; // hexadecimal
    hash: string; // hexadecimal (scrypt da senha com o sal)
    criadaEm: number;
    ultimoAcesso: number | null;
    mestre: boolean; // a conta do mestre (a 1ª criada no computador do servidor)
    trocarSenha: boolean; // o mestre redefiniu: a pessoa deve escolher a dela no próximo acesso
}

/** O que a tela de Contas do mestre pode ver de cada conta (nunca o sal nem o hash). */
export interface ResumoDeConta {
    id: string;
    nome: string;
    criadaEm: number;
    ultimoAcesso: number | null;
    mestre: boolean;
    sessoes: number;
    trocarSenha: boolean;
}

let contas: Record<string, Conta> = {};
/** hash do token -> de quem é e quando foi aberta. */
let sessoes: Record<string, { usuario: string; criadaEm: number }> = {};
const ARQUIVO = (): string => join(PASTA_DE_DADOS, "contas.json");

const hashDoToken = (token: string): string => createHash("sha256").update(token).digest("hex");

// ---------------------------------------------------------------------
// Disco
// ---------------------------------------------------------------------

const eTexto = (v: unknown): v is string => typeof v === "string";
const eNumero = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/** Lê `dados/contas.json` ao ligar o servidor. Sem ele, começa do zero; estragado, avisa e começa do zero (o arquivo fica intacto até a próxima gravação). */
export async function carregarContas(): Promise<void> {
    contas = {};
    sessoes = {};
    try {
        const bruto = JSON.parse(await readFile(ARQUIVO(), "utf8")) as { contas?: Record<string, Record<string, unknown>>; sessoes?: Record<string, Record<string, unknown>> };
        for (const [id, c] of Object.entries(bruto.contas ?? {})) {
            if (!c || id !== idDeUsuarioDoNome(String(c.nome ?? "")) || !eTexto(c.nome) || !eTexto(c.sal) || !eTexto(c.hash)) continue;
            contas[id] = {
                id,
                nome: c.nome.slice(0, NOME_MAX),
                sal: c.sal,
                hash: c.hash,
                criadaEm: eNumero(c.criadaEm) ? c.criadaEm : Date.now(),
                ultimoAcesso: eNumero(c.ultimoAcesso) ? c.ultimoAcesso : null,
                mestre: c.mestre === true,
                trocarSenha: c.trocarSenha === true,
            };
        }
        for (const [h, s] of Object.entries(bruto.sessoes ?? {})) {
            if (s && eTexto(s.usuario) && contas[s.usuario] && /^[0-9a-f]{64}$/.test(h)) sessoes[h] = { usuario: s.usuario, criadaEm: eNumero(s.criadaEm) ? s.criadaEm : Date.now() };
        }
    } catch (falha) {
        if ((falha as NodeJS.ErrnoException).code !== "ENOENT") console.warn(`contas.json ignorado: ${falha instanceof Error ? falha.message : "erro ao ler"}`);
    }
}

function gravarContas(): void {
    const copia = JSON.stringify({ formato: 1, contas, sessoes }, null, 2);
    naFilaDeArquivos(async () => {
        await mkdir(PASTA_DE_DADOS, { recursive: true });
        const temporario = `${ARQUIVO()}.tmp`;
        await writeFile(temporario, copia, { encoding: "utf8", mode: 0o600 }); // (só o dono do computador lê: tem os hashes das senhas)
        await rename(temporario, ARQUIVO());
    });
}

// ---------------------------------------------------------------------
// Perguntas
// ---------------------------------------------------------------------

export const temMestre = (): boolean => Object.values(contas).some((c) => c.mestre);
export const quantasContas = (): number => Object.keys(contas).length;
export const contaDoId = (id: string): Conta | null => contas[id] ?? null;

/** Confere o nome que veio de fora: devolve o nome limpo e o id, ou o motivo de não servir. */
export function conferirNome(bruto: unknown): { nome: string; id: string } | { erro: string } {
    if (!eTexto(bruto)) return { erro: "Escreva um nome." };
    const nome = bruto.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim();
    if (nome.length === 0) return { erro: "Escreva um nome." };
    if (nome.length > NOME_MAX) return { erro: `O nome pode ter até ${NOME_MAX} letras.` };
    const id = idDeUsuarioDoNome(nome);
    // Um nome sem nenhuma letra ou número do alfabeto latino viraria o id de "anônimo" e colidiria com todos os parecidos.
    if (id === "u_anonimo" && !/^anonimo$/i.test(nome.normalize("NFD").replace(/[̀-ͯ]/g, ""))) return { erro: "Use letras (de A a Z) ou números no nome." };
    return { nome, id };
}

export function conferirSenha(bruta: unknown): string | null {
    if (!eTexto(bruta) || bruta.length < SENHA_MIN) return `A senha precisa de pelo menos ${SENHA_MIN} caracteres.`;
    if (bruta.length > SENHA_MAX) return `A senha pode ter até ${SENHA_MAX} caracteres.`;
    return null;
}

/** O nome existe? (A tela de login usa isto para trocar "Entrar" por "Criar conta".) */
export function situacaoDoNome(bruto: unknown): { valido: boolean; existe: boolean; erro?: string } {
    const n = conferirNome(bruto);
    if ("erro" in n) return { valido: false, existe: false, erro: n.erro };
    return { valido: true, existe: contas[n.id] !== undefined };
}

// ---------------------------------------------------------------------
// Limite de tentativas
// ---------------------------------------------------------------------

const tentativas = new Map<string, { falhas: number; travadoAte: number }>();

function segundosDeEspera(chave: string, agora: number): number {
    const t = tentativas.get(chave);
    return t !== undefined && t.travadoAte > agora ? Math.ceil((t.travadoAte - agora) / 1000) : 0;
}
function registrarFalha(chave: string, agora: number, limite: number = FALHAS_ATE_TRAVAR): void {
    const t = tentativas.get(chave) ?? { falhas: 0, travadoAte: 0 };
    if (t.travadoAte !== 0 && t.travadoAte <= agora) {
        t.falhas = 0; // (a trava passou: recomeça a contar)
        t.travadoAte = 0;
    }
    t.falhas++;
    if (t.falhas >= limite) t.travadoAte = agora + MS_DE_TRAVA;
    if (!tentativas.has(chave) && tentativas.size >= MAX_CHAVES_DE_TENTATIVA) tentativas.delete(tentativas.keys().next().value as string);
    tentativas.set(chave, t);
}
const zerarFalhas = (chave: string): void => void tentativas.delete(chave);
/** Só para os testes. */
export const esquecerTentativas = (): void => tentativas.clear();

// ---------------------------------------------------------------------
// Entrar, criar, sair
// ---------------------------------------------------------------------

export type Resultado<T> = ({ ok: true } & T) | { ok: false; erro: string; esperaSegundos?: number };

export interface PedidoDeEntrada {
    nome: unknown;
    senha: unknown;
    criar: boolean;
    direto: boolean; // a conexão veio do PRÓPRIO computador do servidor (sem cabeçalhos de túnel)?
    ip: string; // de onde veio (só para o limite de tentativas)
    banido: (id: string) => boolean;
}

async function novaSenhaGravada(senha: string): Promise<{ sal: string; hash: string }> {
    const sal = randomBytes(16);
    return { sal: sal.toString("hex"), hash: (await derivar(senha, sal, 32)).toString("hex") };
}
async function senhaConfere(conta: Conta, senha: string): Promise<boolean> {
    const esperado = Buffer.from(conta.hash, "hex");
    const obtido = await derivar(senha, Buffer.from(conta.sal, "hex"), esperado.length);
    return obtido.length === esperado.length && timingSafeEqual(obtido, esperado);
}

function abrirSessao(conta: Conta): string {
    const token = randomBytes(32).toString("hex");
    sessoes[hashDoToken(token)] = { usuario: conta.id, criadaEm: Date.now() };
    conta.ultimoAcesso = Date.now();
    gravarContas();
    return token;
}

/** Entra numa conta que existe, ou cria uma (`criar`). Devolve o token da sessão, ou o motivo (em português, para mostrar na tela). */
export async function entrarOuCriar(p: PedidoDeEntrada, agora: number = Date.now()): Promise<Resultado<{ token: string; conta: Conta; criada: boolean }>> {
    const n = conferirNome(p.nome);
    if ("erro" in n) return { ok: false, erro: n.erro };
    const erroDeSenha = conferirSenha(p.senha);
    if (erroDeSenha !== null) return { ok: false, erro: erroDeSenha };
    const senha = p.senha as string;

    const chaveIp = `ip|${p.ip}`;
    const chaveNome = `${p.ip}|${n.id}`;
    const chaveSoNome = `nome|${n.id}`;
    const espera = Math.max(segundosDeEspera(chaveIp, agora), segundosDeEspera(chaveNome, agora), segundosDeEspera(chaveSoNome, agora));
    if (espera > 0) return { ok: false, erro: `Muitas tentativas. Espere ${espera >= 60 ? `${Math.ceil(espera / 60)} min` : `${espera} s`} e tente de novo.`, esperaSegundos: espera };

    if (p.banido(n.id)) return { ok: false, erro: "Você foi banido desta mesa." };

    const existente = contas[n.id];
    if (p.criar) {
        if (existente) return { ok: false, erro: "Esse nome já está em uso. Escolha outro ou entre com a senha." };
        if (!temMestre() && !p.direto) return { ok: false, erro: "A mesa ainda não foi aberta pelo mestre. Tente de novo mais tarde." };
        const { sal, hash } = await novaSenhaGravada(senha);
        // (conferido de novo depois do `await`: dois pedidos juntos não podem criar o mesmo nome nem dois mestres)
        if (contas[n.id]) return { ok: false, erro: "Esse nome já está em uso. Escolha outro ou entre com a senha." };
        const eMestre = !temMestre();
        if (eMestre && !p.direto) return { ok: false, erro: "A mesa ainda não foi aberta pelo mestre. Tente de novo mais tarde." };
        const conta: Conta = { id: n.id, nome: n.nome, sal, hash, criadaEm: agora, ultimoAcesso: null, mestre: eMestre, trocarSenha: false };
        contas[n.id] = conta;
        return { ok: true, token: abrirSessao(conta), conta, criada: true };
    }

    if (!existente) {
        registrarFalha(chaveIp, agora); // (adivinhar nomes também gasta tentativas)
        return { ok: false, erro: "Nome ou senha incorretos." }; // (a mesma frase de senha errada: não confirma se o nome existe)
    }
    if (existente.mestre && !p.direto) return { ok: false, erro: "O mestre só entra pelo computador do servidor." };
    if (!(await senhaConfere(existente, senha))) {
        registrarFalha(chaveIp, agora);
        registrarFalha(chaveNome, agora);
        registrarFalha(chaveSoNome, agora, FALHAS_POR_NOME_ATE_TRAVAR);
        return { ok: false, erro: "Nome ou senha incorretos." };
    }
    zerarFalhas(chaveNome);
    zerarFalhas(chaveSoNome);
    return { ok: true, token: abrirSessao(existente), conta: existente, criada: false };
}

/** De quem é esta sessão? (null = não existe, foi encerrada ou a conta foi apagada.) */
export function contaDaSessao(token: unknown): Conta | null {
    if (!eTexto(token) || !/^[0-9a-f]{64}$/.test(token)) return null;
    const s = sessoes[hashDoToken(token)];
    return s ? (contas[s.usuario] ?? null) : null;
}

/** "Sair": encerra só esta sessão. */
export function encerrarSessao(token: unknown): void {
    if (!eTexto(token)) return;
    if (delete sessoes[hashDoToken(token)]) gravarContas();
}

/** Encerra TODAS as sessões de uma conta (o mestre usa na tela de Contas). Devolve quantas eram. */
export function encerrarSessoesDe(id: string): number {
    let n = 0;
    for (const [h, s] of Object.entries(sessoes))
        if (s.usuario === id) {
            delete sessoes[h];
            n++;
        }
    if (n > 0) gravarContas();
    return n;
}

/** A própria pessoa escolhe uma senha nova (depois de o mestre redefinir, ou quando quiser: confere a atual, exceto se o mestre acabou de redefinir). */
export async function mudarSenha(conta: Conta, senhaAtual: unknown, nova: unknown): Promise<Resultado<object>> {
    const erro = conferirSenha(nova);
    if (erro !== null) return { ok: false, erro };
    if (!conta.trocarSenha && !(eTexto(senhaAtual) && (await senhaConfere(conta, senhaAtual)))) return { ok: false, erro: "A senha atual não confere." };
    Object.assign(conta, await novaSenhaGravada(nova as string));
    conta.trocarSenha = false;
    gravarContas();
    return { ok: true };
}

// ---------------------------------------------------------------------
// O que só o mestre faz (a tela de Contas)
// ---------------------------------------------------------------------

export function listaDeContas(): ResumoDeConta[] {
    const porConta = new Map<string, number>();
    for (const s of Object.values(sessoes)) porConta.set(s.usuario, (porConta.get(s.usuario) ?? 0) + 1);
    return Object.values(contas)
        .map((c) => ({ id: c.id, nome: c.nome, criadaEm: c.criadaEm, ultimoAcesso: c.ultimoAcesso, mestre: c.mestre, sessoes: porConta.get(c.id) ?? 0, trocarSenha: c.trocarSenha }))
        .sort((a, b) => Number(b.mestre) - Number(a.mestre) || a.nome.localeCompare(b.nome, "pt-BR"));
}

/** O mestre redefine a senha de alguém para uma provisória: as sessões dele caem e, no próximo acesso, ele escolhe a dele. */
export async function redefinirSenha(id: string, provisoria: unknown): Promise<Resultado<object>> {
    const conta = contas[id];
    if (!conta) return { ok: false, erro: "Essa conta não existe." };
    const erro = conferirSenha(provisoria);
    if (erro !== null) return { ok: false, erro };
    Object.assign(conta, await novaSenhaGravada(provisoria as string));
    conta.trocarSenha = true;
    encerrarSessoesDe(id);
    gravarContas();
    return { ok: true };
}

/** Apaga a conta (e as sessões). A do mestre não se apaga (a mesa ficaria sem dono). O nome volta a ficar livre. */
export function apagarConta(id: string): Resultado<object> {
    const conta = contas[id];
    if (!conta) return { ok: false, erro: "Essa conta não existe." };
    if (conta.mestre) return { ok: false, erro: "A conta do mestre não pode ser apagada." };
    encerrarSessoesDe(id);
    delete contas[id];
    gravarContas();
    return { ok: true };
}

/** Anota o último acesso de quem acabou de entrar na mesa (não grava sozinho: vai junto da próxima gravação). */
export function anotarAcesso(id: string): void {
    const c = contas[id];
    if (c) c.ultimoAcesso = Date.now();
}
