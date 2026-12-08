// =====================================================================
// CONTAS (SERVIDOR): quem é cada pessoa que entra na mesa. Decidido com o dono em 23/11/2026 (ver `docs/historico.md`).
//
//   - SENHA DA MESA (08/12/2026, pedido do dono, VALE MAIS que o resto deste cabeçalho): os JOGADORES não têm senha própria. Entram com um NOME e, se o dono
//     preencheu `senha_da_mesa` no `dados/config.txt` (servidor/configuracao.ts), com essa senha, a MESMA para todos. Sem senha configurada (o padrão), o nome basta.
//     A conta do jogador continua existindo (é o nome que guarda as permissões, os favoritos e o banimento), mas sem sal nem hash. Um nome que já está ONLINE é
//     recusado (para ninguém "virar" outro jogador enquanto ele joga). Só o MESTRE tem senha própria (e só entra pelo computador do servidor).
//   - A SENHA DO MESTRE É OPCIONAL (08/12/2026, pedido do dono): na 1ª entrada ele pode deixá-la vazia, e depois pôr, trocar ou tirar pela aba Contas (`mudarSenha`;
//     `POST /conta/senha`, só no computador do servidor). Sem senha, o mestre entra só com o NOME, e continua só pelo computador do servidor (a conexão direta é a
//     proteção; um proxy que esconda os cabeçalhos de túnel a enganaria: por isso a senha é recomendada a quem expõe o servidor de outro jeito que não o cloudflared).
//   - A conta é um NOME e existe SÓ NESTE SERVIDOR (o mestre é o dono dela; não há e-mail nem login do Google).
//   - O nome é ÚNICO (sem diferenciar maiúsculas, acentos nem pontuação: "Ana" e "ana!" são a mesma conta). O ID do usuário que as permissões usam vem dele.
//   - A senha DO MESTRE nunca é guardada: só o resultado do `scrypt` (com um sal próprio). A comparação é de tempo constante (a da senha da mesa também).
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
    sal: string; // hexadecimal ("" nas contas de JOGADOR, e no MESTRE SEM SENHA: desde 08/12/2026 a senha do mestre é opcional)
    hash: string; // hexadecimal (scrypt da senha com o sal; "" = sem senha)
    criadaEm: number;
    ultimoAcesso: number | null;
    mestre: boolean; // a conta do mestre (a 1ª criada no computador do servidor)
    trocarSenha: boolean; // (do tempo das senhas de jogador; hoje sempre false: fica no arquivo para não quebrar a leitura)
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
            const mestre = c.mestre === true;
            contas[id] = {
                id,
                nome: c.nome.slice(0, NOME_MAX),
                // (as senhas antigas dos JOGADORES não valem mais desde 08/12/2026: são esquecidas aqui, e saem do arquivo na próxima gravação)
                sal: mestre ? c.sal : "",
                hash: mestre ? c.hash : "",
                criadaEm: eNumero(c.criadaEm) ? c.criadaEm : Date.now(),
                ultimoAcesso: eNumero(c.ultimoAcesso) ? c.ultimoAcesso : null,
                mestre,
                trocarSenha: mestre && c.trocarSenha === true,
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
    const copia = JSON.stringify({ formato: 1, contas, sessoes }, null, 2); // (o formato não mudou em 08/12/2026: as contas de jogador só ficaram sem sal e hash)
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
/** O mestre tem senha? (Opcional desde 08/12/2026: hash vazio = entra só com o nome, e só pelo computador do servidor.) */
export const temSenha = (conta: Conta): boolean => conta.hash !== "";
/** A conta do MESTRE (o dono da mesa), se já existe. */
export const contaDoMestre = (): Conta | null => Object.values(contas).find((c) => c.mestre) ?? null;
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

/**
 * O nome existe? É o do mestre? O mestre tem senha? (A tela de login usa isto para mostrar o campo certo: a senha do MESTRE, nenhuma, ou a senha da mesa.
 * O servidor só conta se o mestre tem senha a quem está no computador do servidor: de fora, o mestre nem entra.)
 */
export function situacaoDoNome(bruto: unknown): { valido: boolean; existe: boolean; mestre: boolean; mestreComSenha: boolean; erro?: string } {
    const n = conferirNome(bruto);
    if ("erro" in n) return { valido: false, existe: false, mestre: false, mestreComSenha: false, erro: n.erro };
    const conta = contas[n.id];
    return { valido: true, existe: conta !== undefined, mestre: conta?.mestre === true, mestreComSenha: conta?.mestre === true && temSenha(conta) };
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
    senha: unknown; // a senha do MESTRE (para a conta do mestre) ou a SENHA DA MESA (para os jogadores, se o dono configurou uma)
    direto: boolean; // a conexão veio do PRÓPRIO computador do servidor (sem cabeçalhos de túnel)?
    ip: string; // de onde veio (só para o limite de tentativas)
    banido: (id: string) => boolean;
    online: (id: string) => boolean; // esse nome já está na mesa agora (alguma conexão aberta)?
    senhaDaMesa: string | null; // a do `config.txt`: "" = sem senha; null = a do arquivo é inválida (mesa fechada aos jogadores)
}

/** A senha como fica GRAVADA (sal aleatório + scrypt). Exportada para o comando `npm run mestre` (servidor/mestre.ts) gravar no mesmo formato. */
export async function novaSenhaGravada(senha: string): Promise<{ sal: string; hash: string }> {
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

/** Compara a senha digitada com a da mesa em tempo constante (os dois lados viram um hash do mesmo tamanho antes). */
function senhaDaMesaConfere(digitada: string, certa: string): boolean {
    const a = createHash("sha256").update(digitada).digest();
    const b = createHash("sha256").update(certa).digest();
    return timingSafeEqual(a, b);
}

/**
 * ENTRAR NA MESA (08/12/2026). Três caminhos, decididos AQUI (nunca pela tela):
 *   1) o nome é o do MESTRE: só pelo computador do servidor, com a senha DELE (se ele tem uma: é opcional desde 08/12/2026);
 *   2) a mesa ainda não tem mestre: só pelo computador do servidor, e quem entra CRIA a conta do mestre (com a senha que digitou, ou sem senha, se veio vazia);
 *   3) JOGADOR: com a senha da mesa, se o dono configurou uma (senão, só o nome). O nome novo vira uma conta (sem senha); um nome ONLINE é recusado.
 * Devolve o token da sessão, ou o motivo (em português, para mostrar na tela).
 */
export async function entrar(p: PedidoDeEntrada, agora: number = Date.now()): Promise<Resultado<{ token: string; conta: Conta; criada: boolean }>> {
    const n = conferirNome(p.nome);
    if ("erro" in n) return { ok: false, erro: n.erro };

    const chaveIp = `ip|${p.ip}`;
    const chaveNome = `${p.ip}|${n.id}`;
    const chaveSoNome = `nome|${n.id}`;
    const espera = Math.max(segundosDeEspera(chaveIp, agora), segundosDeEspera(chaveNome, agora), segundosDeEspera(chaveSoNome, agora));
    if (espera > 0) return { ok: false, erro: `Muitas tentativas. Espere ${espera >= 60 ? `${Math.ceil(espera / 60)} min` : `${espera} s`} e tente de novo.`, esperaSegundos: espera };

    if (p.banido(n.id)) return { ok: false, erro: "Você foi banido desta mesa." };

    const existente = contas[n.id];
    // 1) A conta do MESTRE: só no computador do servidor, e com a senha dele, SE ele tem uma.
    if (existente?.mestre) {
        if (!p.direto) return { ok: false, erro: "O mestre só entra pelo computador do servidor." };
        if (temSenha(existente) && (!eTexto(p.senha) || !(await senhaConfere(existente, p.senha)))) {
            registrarFalha(chaveIp, agora);
            registrarFalha(chaveNome, agora);
            registrarFalha(chaveSoNome, agora, FALHAS_POR_NOME_ATE_TRAVAR);
            return { ok: false, erro: "Senha do mestre incorreta." };
        }
        zerarFalhas(chaveNome);
        zerarFalhas(chaveSoNome);
        return { ok: true, token: abrirSessao(existente), conta: existente, criada: false };
    }

    // 2) A mesa ainda NÃO tem mestre: só o computador do servidor entra, e cria a conta do mestre.
    if (!temMestre()) {
        if (!p.direto) return { ok: false, erro: "A mesa ainda não foi aberta pelo mestre. Tente de novo mais tarde." };
        const semSenha = p.senha === undefined || p.senha === null || p.senha === ""; // (a senha do mestre é OPCIONAL)
        if (!semSenha) {
            const erroDeSenha = conferirSenha(p.senha);
            if (erroDeSenha !== null) return { ok: false, erro: erroDeSenha };
        }
        const { sal, hash } = semSenha ? { sal: "", hash: "" } : await novaSenhaGravada(p.senha as string);
        // (conferido de novo depois do `await`: dois pedidos juntos não podem criar dois mestres)
        if (temMestre()) return { ok: false, erro: "A mesa acabou de ganhar um mestre. Entre de novo." };
        const conta: Conta = { id: n.id, nome: n.nome, sal, hash, criadaEm: agora, ultimoAcesso: null, mestre: true, trocarSenha: false };
        contas[n.id] = conta;
        return { ok: true, token: abrirSessao(conta), conta, criada: true };
    }

    // 3) JOGADOR: a senha da mesa (se houver), e o nome não pode estar em uso agora.
    if (p.senhaDaMesa === null) return { ok: false, erro: "A senha da mesa no config.txt do servidor está inválida (longa demais). Avise o mestre." };
    if (p.senhaDaMesa !== "" && !(eTexto(p.senha) && senhaDaMesaConfere(p.senha, p.senhaDaMesa))) {
        registrarFalha(chaveIp, agora);
        return { ok: false, erro: "Senha da mesa incorreta." };
    }
    if (p.online(n.id)) return { ok: false, erro: "Esse nome já está na mesa agora. Escolha outro (ou, se for você, feche a outra aba)." };
    const conta: Conta = existente ?? { id: n.id, nome: n.nome, sal: "", hash: "", criadaEm: agora, ultimoAcesso: null, mestre: false, trocarSenha: false };
    contas[n.id] = conta;
    return { ok: true, token: abrirSessao(conta), conta, criada: existente === undefined };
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

/**
 * A SENHA DO MESTRE (aba Contas, 08/12/2026, pedido do dono: "uma opção de adicionar senha ao login do mestre, e mudar essa senha"): PÔR (ele não tinha),
 * TROCAR ou TIRAR (`nova` vazia). Se ele já tem senha, a ATUAL é conferida (com o mesmo limite de tentativas do login, pelo nome). Os jogadores não têm senha própria.
 * Quem chama confere que o pedido veio do computador do servidor.
 */
export async function mudarSenha(conta: Conta, senhaAtual: unknown, nova: unknown, agora: number = Date.now()): Promise<Resultado<object>> {
    if (!conta.mestre) return { ok: false, erro: "Os jogadores não têm senha própria: a mesa usa a senha do config.txt (se houver)." };
    const tirar = nova === undefined || nova === null || nova === "";
    if (!tirar) {
        const erro = conferirSenha(nova);
        if (erro !== null) return { ok: false, erro };
    }
    if (temSenha(conta) && !conta.trocarSenha) {
        const chave = `senha|${conta.id}`;
        const espera = segundosDeEspera(chave, agora);
        if (espera > 0) return { ok: false, erro: `Muitas tentativas. Espere ${espera >= 60 ? `${Math.ceil(espera / 60)} min` : `${espera} s`} e tente de novo.`, esperaSegundos: espera };
        if (!(eTexto(senhaAtual) && (await senhaConfere(conta, senhaAtual)))) {
            registrarFalha(chave, agora);
            return { ok: false, erro: "A senha atual não confere." };
        }
        zerarFalhas(chave);
    }
    Object.assign(conta, tirar ? { sal: "", hash: "" } : await novaSenhaGravada(nova as string));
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
