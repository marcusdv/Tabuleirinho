// =====================================================================
// BACKUP DA CAMPANHA (pedido do dono, 17/11/2026): entrega a pasta `dados/` inteira (fichas, tokens, peças, grupos, mapas com as imagens, desenhos, permissões e a mesa) como UM arquivo .zip.
// O formato ZIP é escrito aqui mesmo, SEM biblioteca nova: cada arquivo é guardado sem compressão ("stored": as imagens já são comprimidas), com o CRC-32 do Node (`zlib.crc32`). Os arquivos
// são lidos e enviados UM POR VEZ (a memória usada é a do maior arquivo, não a da campanha toda). Os nomes ficam em UTF-8 e sempre RELATIVOS à pasta (nunca saem dela).
// Restaurar é manual: descompactar o zip dentro da pasta `dados/` com o servidor desligado.
// =====================================================================

import { readdir, readFile, stat } from "node:fs/promises";
import type { ServerResponse } from "node:http";
import { join, relative, sep } from "node:path";
import { crc32, deflateRawSync } from "node:zlib";

/** Todos os arquivos de uma pasta (recursivo), com o caminho relativo usando "/" (como o ZIP exige). Pastas vazias não entram. */
export async function listarArquivos(raiz: string, pasta = raiz): Promise<string[]> {
    const achados: string[] = [];
    for (const entrada of await readdir(pasta, { withFileTypes: true })) {
        const completo = join(pasta, entrada.name);
        if (entrada.isDirectory()) achados.push(...(await listarArquivos(raiz, completo)));
        else if (entrada.isFile()) achados.push(relative(raiz, completo).split(sep).join("/"));
    }
    return achados.sort();
}

/** Data e hora no formato do MS-DOS (o que o ZIP guarda). */
function dataDoZip(quando: Date): { hora: number; data: number } {
    return { hora: (quando.getHours() << 11) | (quando.getMinutes() << 5) | Math.floor(quando.getSeconds() / 2), data: ((Math.max(quando.getFullYear(), 1980) - 1980) << 9) | ((quando.getMonth() + 1) << 5) | quando.getDate() };
}

/** Um arquivo para o ZIP: o nome (relativo, com "/"), como ler o conteúdo (lido só na hora de escrever: um por vez na memória) e a data. */
export interface ArquivoDoZip {
    nome: string;
    ler(): Promise<Buffer>;
    quando: Date;
    executavel?: boolean; // marca de "programa" do Linux/macOS (ex.: o iniciar_linux.sh do pacote): sem ela, descompactar dá "Permission denied"
}

/**
 * Escreve um ZIP com estes arquivos, parte por parte, por `escrever` (a resposta HTTP do backup, ou um arquivo no disco: o pacote, scripts/empacotar.ts).
 * `comprimir` (o pacote, 08/12/2026) guarda cada arquivo COMPRIMIDO ("deflate") quando isso diminui o tamanho; sem ele, tudo vai "guardado" (o backup:
 * as imagens já são comprimidas). Um arquivo que some no meio do caminho fica de fora.
 */
export async function escreverZip(escrever: (parte: Buffer) => Promise<void>, arquivos: readonly ArquivoDoZip[], comprimir = false): Promise<void> {
    const central: Buffer[] = [];
    let deslocamento = 0;
    let quantos = 0;
    for (const arquivo of arquivos) {
        let original: Buffer;
        try {
            original = await arquivo.ler();
        } catch {
            continue; // (o arquivo sumiu no meio do caminho: fica de fora)
        }
        const nomeBytes = Buffer.from(arquivo.nome, "utf8");
        const { hora, data } = dataDoZip(arquivo.quando);
        const soma = crc32(original);
        const comprimido = comprimir ? deflateRawSync(original) : null;
        const usarComprimido = comprimido !== null && comprimido.length < original.length;
        const conteudo = usarComprimido ? comprimido : original;
        const metodo = usarComprimido ? 8 : 0; // 8 = deflate; 0 = guardado, sem compressão
        // Cabeçalho LOCAL + nome + conteúdo.
        const local = Buffer.alloc(30);
        local.writeUInt32LE(0x04034b50, 0); // assinatura do cabeçalho local
        local.writeUInt16LE(20, 4); // versão necessária
        local.writeUInt16LE(0x0800, 6); // nomes em UTF-8
        local.writeUInt16LE(metodo, 8);
        local.writeUInt16LE(hora, 10);
        local.writeUInt16LE(data, 12);
        local.writeUInt32LE(soma, 14);
        local.writeUInt32LE(conteudo.length, 18); // tamanho no zip
        local.writeUInt32LE(original.length, 22); // tamanho original
        local.writeUInt16LE(nomeBytes.length, 26);
        local.writeUInt16LE(0, 28);
        await escrever(local);
        await escrever(nomeBytes);
        await escrever(conteudo);
        // A entrada do DIRETÓRIO CENTRAL (vai no fim). "Feito no Unix" (3) e as permissões guardam a marca de executável.
        const entrada = Buffer.alloc(46);
        entrada.writeUInt32LE(0x02014b50, 0); // assinatura da entrada do diretório central
        entrada.writeUInt16LE((3 << 8) | 20, 4); // feito por: Unix, versão 2.0
        entrada.writeUInt16LE(20, 6);
        entrada.writeUInt16LE(0x0800, 8);
        entrada.writeUInt16LE(metodo, 10);
        entrada.writeUInt16LE(hora, 12);
        entrada.writeUInt16LE(data, 14);
        entrada.writeUInt32LE(soma, 16);
        entrada.writeUInt32LE(conteudo.length, 20);
        entrada.writeUInt32LE(original.length, 24);
        entrada.writeUInt16LE(nomeBytes.length, 28);
        entrada.writeUInt32LE(((arquivo.executavel ? 0o100755 : 0o100644) << 16) >>> 0, 38); // permissões do Unix (arquivo comum)
        entrada.writeUInt32LE(deslocamento, 42);
        central.push(entrada, nomeBytes);
        deslocamento += 30 + nomeBytes.length + conteudo.length;
        quantos++;
    }
    const diretorio = Buffer.concat(central);
    const fim = Buffer.alloc(22);
    fim.writeUInt32LE(0x06054b50, 0); // assinatura do fim do diretório central
    fim.writeUInt16LE(quantos, 8);
    fim.writeUInt16LE(quantos, 10);
    fim.writeUInt32LE(diretorio.length, 12);
    fim.writeUInt32LE(deslocamento, 16);
    await escrever(diretorio);
    await escrever(fim);
}

/** Escreve o .zip da pasta `raiz` na resposta HTTP (com o nome de arquivo sugerido para o download). */
export async function enviarBackup(resposta: ServerResponse, raiz: string, nomeDoArquivo: string, extras: { nome: string; texto: string }[] = []): Promise<void> {
    const arquivos = await listarArquivos(raiz);
    resposta.writeHead(200, {
        "content-type": "application/zip",
        "content-disposition": `attachment; filename="${nomeDoArquivo}"`,
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
    });
    const escrever = (parte: Buffer): Promise<void> => new Promise((pronto) => (resposta.write(parte) ? pronto() : resposta.once("drain", () => pronto())));
    const agora = new Date();
    await escreverZip(escrever, [
        // O arquivo de INSTRUÇÕES vai primeiro (quem abre o zip o vê logo).
        ...extras.map((extra) => ({ nome: extra.nome, ler: async () => Buffer.from(extra.texto, "utf8"), quando: agora })),
        ...(await Promise.all(
            arquivos.map(async (nome) => ({
                nome,
                ler: () => readFile(join(raiz, nome)),
                quando: await stat(join(raiz, nome)).then((s) => s.mtime, () => agora),
            })),
        )),
    ]);
    resposta.end();
}

/** O texto do LEIA-ME que vai dentro do zip: o passo a passo de como aplicar o backup ao jogo (em tópicos). `contagens` e `dia` só enfeitam o cabeçalho. */
export function instrucoesDoBackup(dia: string, resumo: string): string {
    const linhas = [
        "BACKUP DA CAMPANHA - TABULEIRINHO",
        `Gerado em ${dia}`,
        resumo,
        "",
        "O QUE É ESTE ARQUIVO",
        "- Este .zip é uma cópia da pasta \"dados\" do servidor do jogo: fichas, tokens, peças, grupos, mapas (com as imagens), desenhos, permissões e as configurações da mesa.",
        "- NÃO inclui o chat, nem o mapa em que cada jogador está agora, nem quem está conectado.",
        "- NÃO inclui o programa do jogo: só os dados. Para usar em outro computador, instale o Tabuleirinho antes.",
        "",
        "COMO APLICAR O BACKUP AO JOGO (PASSO A PASSO)",
        "1. DESLIGUE o servidor do jogo (na janela onde ele roda, aperte Ctrl + C). Nunca restaure com o servidor ligado.",
        "2. Abra a pasta do jogo e ache a pasta \"dados\" (ela fica dentro da pasta do projeto, ao lado de \"src\" e \"servidor\").",
        "3. SE a pasta \"dados\" já tem uma campanha que você quer guardar, faça uma cópia dela antes (ex.: renomeie para \"dados-antiga\") e crie uma pasta \"dados\" vazia.",
        "4. Extraia TODO o conteúdo deste .zip para dentro da pasta \"dados\". Devem ficar, direto dentro dela: mesa.json, permissoes.json, desenhos.json e as pastas fichas, tokens, pecas, grupos e mapas.",
        "5. Confira que NÃO ficou uma pasta extra no meio (ex.: dados/tabuleirinho-backup/mesa.json está ERRADO; o certo é dados/mesa.json).",
        "6. Ligue o servidor de novo (npm run servidor). No terminal deve aparecer quantas fichas, tokens e grupos foram carregados.",
        "7. Abra o jogo no navegador como mestre e confira se a campanha voltou (fichas, tokens, mapas e grupos).",
        "8. Se der certo, pode apagar este arquivo LEIA-ME.txt de dentro da pasta \"dados\" (ele é só uma instrução e o jogo o ignora).",
        "",
        "SE A PASTA DE DADOS FICA EM OUTRO LUGAR",
        "- Extraia o zip em qualquer pasta nova e ligue o servidor apontando para ela: DADOS=/caminho/da/pasta npm run servidor",
        "",
        "DICAS",
        "- Faça backup antes de mudanças grandes e guarde o .zip em outro lugar (nuvem ou pen drive), não só no computador do servidor.",
        "- O arquivo pode ficar grande por causa das imagens dos mapas.",
        "- Se algo não carregar, veja as mensagens no terminal do servidor e confira os nomes das pastas.",
        "",
    ];
    return linhas.join("\r\n");
}
