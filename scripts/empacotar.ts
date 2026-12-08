// =====================================================================
// O PACOTE PARA OUTRAS PESSOAS (08/12/2026, pedido do dono: "como eu separo os itens que outra pessoa vai precisar para rodar o servidor?").
//
//   npm run pacote      (gera o site de novo com `npm run build` e depois roda este arquivo)
//
// Gera `pacote-pronto/Tabuleirinho-<versão>.zip` (a versão vem do package.json) com SÓ o que o servidor precisa para rodar, dentro de uma pasta "Tabuleirinho/":
//   - LEIA-ME.txt e os iniciadores (iniciar_windows.bat, iniciar_linux.sh, este com a marca de executável dentro do zip);
//   - dist/ (o site pronto) e scripts/site-desatualizado.mjs (o iniciador o chama; no pacote ele responde "em dia", porque não há as ferramentas de desenvolvimento);
//   - servidor/*.ts e os arquivos de src/ que o servidor IMPORTA (descobertos aqui, seguindo os `import`: o pacote acompanha sozinho quando o servidor passa a usar outro);
//   - node_modules/ws (a única biblioteca do servidor; assim ninguém precisa de `npm install` nem de internet);
//   - um package.json ENXUTO (o tipo "module", a versão do Node e os comandos `npm run servidor` e `npm run mestre`).
// NÃO entra a pasta dados/ (a campanha do dono: regra do projeto). Na 1ª vez, o servidor de quem baixou cria uma mesa nova, com os exemplos.
// O zip é escrito pelo mesmo código do backup (servidor/backup.ts, `escreverZip`), com compressão.
// `SAIDA=/outra/pasta node scripts/empacotar.ts` grava em outro lugar (os testes usam isso).
// `VERSAO=v0.0.2` troca a versão do package.json pela da RELEASE (o GitHub Actions, .github/workflows/pacote.yml, passa a tag; o "v" do começo sai).
// =====================================================================

import { createWriteStream, existsSync } from "node:fs";
import { mkdir, readFile, readdir, stat } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { escreverZip, listarArquivos, type ArquivoDoZip } from "../servidor/backup.ts";

const RAIZ = resolve(import.meta.dirname, "..");
const PASTA_NO_ZIP = "Tabuleirinho"; // (descompactado, vira uma pasta com este nome)

/** Para com uma mensagem clara (o `npm run pacote` mostra o motivo). */
function parar(mensagem: string): never {
    console.error(`\nNão deu para gerar o pacote: ${mensagem}\n`);
    process.exit(1);
}

const relativo = (completo: string): string => relative(RAIZ, completo).split(sep).join("/");

// 1) O que precisa existir antes.
if (!existsSync(join(RAIZ, "dist", "index.html"))) parar("falta o site pronto (dist/). Rode `npm run pacote`, que gera o site antes.");
if (!existsSync(join(RAIZ, "node_modules", "ws", "package.json"))) parar("falta a biblioteca ws (node_modules/ws). Rode `npm install`.");

const pacoteDoProjeto = JSON.parse(await readFile(join(RAIZ, "package.json"), "utf8")) as {
    name: string;
    version: string;
    engines?: Record<string, string>;
    dependencies?: Record<string, string>;
};

// A VERSÃO: a da release (VERSAO, vinda da tag do GitHub) ou a do package.json. Vira parte do nome do arquivo: só letras, números, ponto e hífen.
const versao = (process.env.VERSAO ?? pacoteDoProjeto.version).replace(/^v/, "");
if (!/^[0-9A-Za-z.-]{1,40}$/.test(versao)) parar(`versão inválida: "${versao}" (use algo como 0.0.2).`);

// 2) O SERVIDOR e o que ele importa. Começa por todos os servidor/*.ts e segue cada `import ... from "./x.ts"` (e `import("./x.ts")`) relativo,
//    até não aparecer arquivo novo. Os imports de bibliotecas ("ws", "node:fs") não são arquivos do projeto e ficam de fora.
const IMPORT_RELATIVO = /(?:\bfrom\s*|\bimport\s*\(\s*|^\s*import\s+)["'](\.{1,2}\/[^"']+)["']/gm;
const doServidor = new Set<string>();
const fila = (await readdir(join(RAIZ, "servidor"))).filter((n) => n.endsWith(".ts")).map((n) => join(RAIZ, "servidor", n));
while (fila.length > 0) {
    const arquivo = fila.pop() as string;
    if (doServidor.has(arquivo)) continue;
    if (!arquivo.startsWith(RAIZ + sep)) parar(`um import sai da pasta do projeto: ${arquivo}`);
    if (!existsSync(arquivo)) parar(`um import aponta para um arquivo que não existe: ${relativo(arquivo)}`);
    doServidor.add(arquivo);
    const texto = await readFile(arquivo, "utf8");
    for (const achado of texto.matchAll(IMPORT_RELATIVO)) fila.push(resolve(dirname(arquivo), achado[1]));
}

// 3) A lista do pacote: [caminho no projeto, caminho dentro do zip].
const entradas: { origem: string; nome: string; executavel?: boolean }[] = [];
const incluir = (origem: string, executavel = false): void => {
    entradas.push({ origem, nome: `${PASTA_NO_ZIP}/${relativo(origem)}`, executavel });
};
incluir(join(RAIZ, "LEIA-ME.txt")); // (primeiro: quem abre o zip o vê logo)
incluir(join(RAIZ, "iniciar_windows.bat"));
incluir(join(RAIZ, "iniciar_linux.sh"), true);
incluir(join(RAIZ, "scripts", "site-desatualizado.mjs"));
for (const arquivo of [...doServidor].sort()) incluir(arquivo);
for (const pasta of ["dist", join("node_modules", "ws")]) for (const nome of await listarArquivos(join(RAIZ, pasta))) incluir(join(RAIZ, pasta, nome));

// O package.json ENXUTO: sem as ferramentas de desenvolvimento e sem os comandos de teste.
const pacoteEnxuto = {
    name: pacoteDoProjeto.name,
    version: versao,
    private: true,
    type: "module",
    engines: pacoteDoProjeto.engines,
    scripts: { servidor: "node servidor/servidor.ts", mestre: "node servidor/mestre.ts" },
    dependencies: { ws: pacoteDoProjeto.dependencies?.ws },
};

// 4) Escreve o zip.
const pastaDeSaida = resolve(process.env.SAIDA ?? join(RAIZ, "pacote-pronto"));
await mkdir(pastaDeSaida, { recursive: true });
const destino = join(pastaDeSaida, `Tabuleirinho-${versao}.zip`);
const saida = createWriteStream(destino);
const escrever = (parte: Buffer): Promise<void> => new Promise((pronto) => (saida.write(parte) ? pronto() : saida.once("drain", () => pronto())));
const arquivos: ArquivoDoZip[] = [
    ...(await Promise.all(
        entradas.map(async (e) => ({ nome: e.nome, ler: () => readFile(e.origem), quando: (await stat(e.origem)).mtime, executavel: e.executavel })),
    )),
    { nome: `${PASTA_NO_ZIP}/package.json`, ler: async () => Buffer.from(`${JSON.stringify(pacoteEnxuto, null, 2)}\n`, "utf8"), quando: new Date() },
];
await escreverZip(escrever, arquivos, true);
await new Promise<void>((pronto, falhou) => saida.end((erro?: Error | null) => (erro ? falhou(erro) : pronto())));

const megas = ((await stat(destino)).size / 1024 / 1024).toFixed(1);
const doSrc = [...doServidor].filter((a) => relativo(a).startsWith("src/")).length;
console.log(
    [
        "",
        `Pacote pronto: ${destino}`,
        `  ${arquivos.length} arquivos, ${megas} MB (o servidor: ${doServidor.size - doSrc} arquivos de servidor/ e ${doSrc} de src/).`,
        "  Sem a pasta dados/: quem baixar começa com uma mesa nova, com os exemplos.",
        "",
        "Para distribuir: suba este .zip numa versão (Release) do GitHub.",
        "Quem baixar: descompacta, instala o Node 22.18 ou mais novo e dá dois cliques no iniciador (veja o LEIA-ME.txt).",
        "",
    ].join("\n"),
);
