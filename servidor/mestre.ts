// O COMANDO DO MESTRE no terminal (pedido do dono, 07/12/2026): trocar a SENHA ou o NOME (nick) da conta do mestre, sem precisar entrar no site.
// Serve para quando o mestre ESQUECE a senha: ninguém pode redefinir a conta do mestre pela tela (só ele mesmo, no computador do servidor, por aqui).
//
//   npm run mestre                        mostra quem é o mestre e esta ajuda
//   npm run mestre -- senha               pede a senha nova (sem mostrar o que se digita) e a grava
//   npm run mestre -- nome "Novo nome"    troca o nome com que o mestre entra
//
// Usa a mesma pasta de dados do servidor (`dados/`, ou a de `DADOS=/outra/pasta`). O SERVIDOR PRECISA ESTAR DESLIGADO: ele guarda as contas na memória e
// gravaria por cima do que este comando mudar. Por isso o comando confere a porta e se recusa a mexer com ele ligado.
import { existsSync } from "node:fs";
import { readdir, readFile, rename, writeFile } from "node:fs/promises";
import { createConnection } from "node:net";
import { join } from "node:path";
import { PORTA_SERVIDOR } from "../src/config.ts";
import { conferirNome, conferirSenha, novaSenhaGravada } from "./contas.ts";
import { PASTA_DE_DADOS } from "./dados.ts";

const ARQUIVO_DE_CONTAS = join(PASTA_DE_DADOS, "contas.json");
const porta = Number(process.env.PORT) || PORTA_SERVIDOR;

/** Termina com uma mensagem (de erro, com código 1). */
function sair(mensagem: string, codigo = 1): never {
    console.log(mensagem);
    process.exit(codigo);
}

/** O servidor está ligado nesta porta? (tenta conectar: se alguém atende, está) */
function servidorLigado(): Promise<boolean> {
    return new Promise((resolver) => {
        const conexao = createConnection({ host: "127.0.0.1", port: porta });
        conexao.once("connect", () => (conexao.destroy(), resolver(true)));
        conexao.once("error", () => resolver(false));
    });
}

/** Grava um JSON de forma atômica (escreve num temporário e troca), como o servidor faz. */
async function gravarJson(caminho: string, dados: unknown, modo?: number): Promise<void> {
    const temporario = `${caminho}.tmp`;
    await writeFile(temporario, JSON.stringify(dados, null, 2), { encoding: "utf8", ...(modo !== undefined && { mode: modo }) });
    await rename(temporario, caminho);
}

/** Pergunta algo no terminal SEM mostrar o que se digita (para a senha). Fora de um terminal (ex.: um `echo senha |`), lê a linha normalmente. */
function perguntarEscondido(pergunta: string): Promise<string> {
    return new Promise((resolver) => {
        process.stdout.write(pergunta);
        const entrada = process.stdin;
        if (!entrada.isTTY) {
            let tudo = "";
            entrada.setEncoding("utf8");
            entrada.on("data", (d) => (tudo += d));
            entrada.on("end", () => resolver(tudo.split(/\r?\n/)[0] ?? ""));
            return;
        }
        let digitado = "";
        entrada.setRawMode(true);
        entrada.resume();
        entrada.setEncoding("utf8");
        const aoDigitar = (tecla: string): void => {
            for (const c of tecla) {
                if (c === "\r" || c === "\n") {
                    entrada.setRawMode(false);
                    entrada.pause();
                    entrada.off("data", aoDigitar);
                    process.stdout.write("\n");
                    return resolver(digitado);
                }
                if (c === "\u0003") sair("\nCancelado."); // Ctrl+C
                if (c === "\u007f" || c === "\b") digitado = digitado.slice(0, -1); // Backspace
                else if (c >= " ") digitado += c;
            }
        };
        entrada.on("data", aoDigitar);
    });
}

/**
 * Troca o ID de usuário `antigo` por `novo` em TODOS os .json da pasta de dados (as permissões, os favoritos, os desenhos, o explorado, as notas...): o id da conta
 * vem do nome (`u_pb`), e é ele que diz de quem é cada coisa. Troca os textos que são EXATAMENTE o id (valores e chaves) e as chaves "id|mapa" do explorado.
 * Devolve quantos arquivos mudaram.
 */
async function trocarIdNosDados(antigo: string, novo: string): Promise<number> {
    const trocar = (v: unknown): unknown => {
        if (v === antigo) return novo;
        if (Array.isArray(v)) return v.map(trocar);
        if (v !== null && typeof v === "object") {
            const saida: Record<string, unknown> = {};
            for (const [k, x] of Object.entries(v)) {
                const chave = k === antigo ? novo : k.startsWith(`${antigo}|`) ? `${novo}${k.slice(antigo.length)}` : k;
                saida[chave] = trocar(x);
            }
            return saida;
        }
        return v;
    };
    let mudados = 0;
    const percorrer = async (pasta: string): Promise<void> => {
        for (const item of await readdir(pasta, { withFileTypes: true })) {
            const caminho = join(pasta, item.name);
            if (item.isDirectory()) await percorrer(caminho);
            else if (item.isFile() && item.name.endsWith(".json")) {
                const texto = await readFile(caminho, "utf8");
                if (!texto.includes(antigo)) continue; // (a maioria dos arquivos nem cita o id: nem são reescritos)
                let dados: unknown;
                try {
                    dados = JSON.parse(texto);
                } catch {
                    console.log(`  (ignorado, não é um JSON válido: ${caminho})`);
                    continue;
                }
                const novos = trocar(dados);
                if (JSON.stringify(novos) === JSON.stringify(dados)) continue;
                await gravarJson(caminho, novos, item.name === "contas.json" ? 0o600 : undefined);
                mudados++;
            }
        }
    };
    await percorrer(PASTA_DE_DADOS);
    return mudados;
}

// ---------------------------------------------------------------------
// O comando
// ---------------------------------------------------------------------
const [acao, ...resto] = process.argv.slice(2);
const AJUDA = [
    "Comandos do mestre (com o servidor DESLIGADO):",
    "  npm run mestre -- senha               define uma senha nova para o mestre",
    '  npm run mestre -- nome "Novo nome"    troca o nome com que o mestre entra',
    `Pasta de dados: ${PASTA_DE_DADOS}`,
].join("\n");

if (!existsSync(ARQUIVO_DE_CONTAS)) sair(`Ainda não há contas nesta mesa (${ARQUIVO_DE_CONTAS}).\nLigue o servidor e crie a conta do mestre pelo endereço direto (http://127.0.0.1:${porta}/).`);
const arquivo = JSON.parse(await readFile(ARQUIVO_DE_CONTAS, "utf8")) as { formato?: number; contas?: Record<string, Record<string, unknown>>; sessoes?: Record<string, { usuario?: string }> };
const contas = arquivo.contas ?? {};
const idDoMestre = Object.keys(contas).find((id) => contas[id]?.mestre === true);
if (!idDoMestre) sair(`Esta mesa ainda não tem mestre.\nLigue o servidor e crie a conta do mestre pelo endereço direto (http://127.0.0.1:${porta}/): a 1ª conta criada nele é a do mestre.`);
const mestre = contas[idDoMestre];

if (acao === undefined) sair(`O mestre desta mesa é: ${String(mestre.nome)}\n\n${AJUDA}`, 0);
if (acao !== "senha" && acao !== "nome") sair(`Comando desconhecido: ${acao}\n\n${AJUDA}`);
if (await servidorLigado()) sair(`O servidor está LIGADO (porta ${porta}). Desligue-o (Ctrl+C na janela dele) e rode o comando de novo.\n(Com ele ligado, ele gravaria as contas por cima do que este comando mudar.)`);

if (acao === "senha") {
    const senha = await perguntarEscondido(`Senha nova para o mestre "${String(mestre.nome)}": `);
    const erro = conferirSenha(senha);
    if (erro !== null) sair(erro);
    if (process.stdin.isTTY && (await perguntarEscondido("Repita a senha: ")) !== senha) sair("As duas senhas não são iguais. Nada mudou.");
    Object.assign(mestre, await novaSenhaGravada(senha), { trocarSenha: false });
    // As sessões abertas do mestre (navegadores com "Lembrar") são encerradas: entra-se de novo com a senha nova.
    const sessoes = arquivo.sessoes ?? {};
    for (const [h, s] of Object.entries(sessoes)) if (s?.usuario === idDoMestre) delete sessoes[h];
    await gravarJson(ARQUIVO_DE_CONTAS, arquivo, 0o600);
    sair(`Senha do mestre "${String(mestre.nome)}" trocada. Ligue o servidor e entre pelo endereço direto (http://127.0.0.1:${porta}/).`, 0);
}

// acao === "nome"
const n = conferirNome(resto.join(" "));
if ("erro" in n) sair(`${n.erro}\nUso: npm run mestre -- nome "Novo nome"`);
if (n.id === idDoMestre) {
    // O mesmo id (só mudam maiúsculas, acentos ou espaços: "pb" → "PB"): troca só como o nome aparece.
    mestre.nome = n.nome;
    await gravarJson(ARQUIVO_DE_CONTAS, arquivo, 0o600);
    sair(`Nome do mestre trocado para "${n.nome}".`, 0);
}
if (contas[n.id]) sair(`Já existe uma conta com o nome "${String(contas[n.id].nome)}". Escolha outro nome (ou apague essa conta na tela Contas).`);
// Um id NOVO: a conta muda de id, e tudo o que era do mestre (permissões, favoritos, desenhos, explorado...) passa para o id novo.
mestre.nome = n.nome;
await gravarJson(ARQUIVO_DE_CONTAS, arquivo, 0o600); // (primeiro o nome; a troca do id abaixo reescreve o contas.json inteiro, já com o id novo)
const mudados = await trocarIdNosDados(idDoMestre, n.id);
sair(`Nome do mestre trocado para "${n.nome}" (${mudados} arquivo(s) de dados atualizados). As sessões continuam valendo: quem estava logado não precisa entrar de novo.`, 0);
