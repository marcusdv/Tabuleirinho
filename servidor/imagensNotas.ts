// =====================================================================
// AS IMAGENS DAS NOTAS DE IMAGEM (08/12/2026, pedido do dono): as imagens que o MESTRE envia para as notas do tipo "imagem" (paisagens, personagens, cidades...),
// guardadas em `dados/notas-imagens/<id>.<extensão>`. A nota guarda só "enviada:<id>" (src/notas.ts).
//
// SEGURANÇA (as mesmas regras dos mapas, servidor/mapas.ts: uma imagem vem de uma pessoa e é aberta pelo navegador de todos):
//   - O TIPO é conferido pelos PRIMEIROS BYTES (PNG, JPEG ou WebP; `lerCabecalhoDaImagem` dos mapas), nunca pelo nome nem pelo tipo que o cliente diz.
//   - O TAMANHO em bytes e em PIXELS tem limite (MAX_BYTES_IMAGEM_NOTA, MAX_LADO_IMAGEM_NOTA), e o total também (MAX_IMAGENS_NOTA, MAX_BYTES_TOTAL_IMAGENS_NOTA).
//   - O nome do arquivo no disco é só o ID que ESTE módulo gera (16 caracteres hexadecimais): nada que venha do pedido vira caminho.
//   - QUEM RECEBE a imagem é decidido no servidor.ts (só quem pode LER uma nota que a usa, ou o mestre): este módulo só guarda e acha os arquivos.
// Nenhuma função lança erro para quem a chama: os problemas voltam como mensagem.
// =====================================================================

import { randomBytes } from "node:crypto";
import { mkdir, readdir, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { MAX_BYTES_IMAGEM_NOTA, MAX_BYTES_TOTAL_IMAGENS_NOTA, MAX_IMAGENS_NOTA, MAX_LADO_IMAGEM_NOTA } from "../src/config.ts";
import { ID_IMAGEM_NOTA } from "../src/notas.ts";
import { PASTA_DE_DADOS } from "./dados.ts";
import { lerCabecalhoDaImagem, TIPO_MIME } from "./mapas.ts";

type Resultado<T> = { ok: true; valor: T } | { ok: false; erro: string };
type TipoDeImagem = keyof typeof TIPO_MIME;

const PASTA = join(PASTA_DE_DADOS, "notas-imagens");
const EXTENSAO: Record<TipoDeImagem, string> = { png: "png", jpeg: "jpg", webp: "webp" };
const TIPO_DA_EXTENSAO: Record<string, TipoDeImagem> = { png: "png", jpg: "jpeg", webp: "webp" };

/** As imagens guardadas: o id -> o tipo e o tamanho em bytes (lidos da pasta ao ligar; o disco é a fonte da verdade). */
const imagens = new Map<string, { tipo: TipoDeImagem; bytes: number }>();
const arquivoDe = (id: string, tipo: TipoDeImagem): string => join(PASTA, `${id}.${EXTENSAO[tipo]}`);

/** Lê a pasta ao ligar o servidor (criando-a se não existir). Só entram arquivos com o nome no formato que ESTE módulo gera ("<16 hex>.png|jpg|webp"). */
export async function carregarImagensDeNotas(): Promise<void> {
    await mkdir(PASTA, { recursive: true });
    imagens.clear();
    for (const nome of await readdir(PASTA)) {
        const partes = /^([0-9a-f]{16})\.(png|jpg|webp)$/.exec(nome);
        if (!partes) continue; // (o .gitkeep e qualquer outro arquivo são ignorados)
        try {
            imagens.set(partes[1], { tipo: TIPO_DA_EXTENSAO[partes[2]], bytes: (await stat(join(PASTA, nome))).size });
        } catch {
            /* o arquivo sumiu no meio da leitura: fica de fora */
        }
    }
}

/** Confere e GUARDA uma imagem nova. Devolve o id gerado, ou a mensagem do que está errado. */
export async function guardarImagemDeNota(bytes: Buffer): Promise<Resultado<{ id: string }>> {
    if (bytes.length === 0) return { ok: false, erro: "A imagem está vazia." };
    if (bytes.length > MAX_BYTES_IMAGEM_NOTA) return { ok: false, erro: `Imagem grande demais (${(bytes.length / 1048576).toFixed(1)} MB): o máximo é ${MAX_BYTES_IMAGEM_NOTA / 1048576} MB.` };
    const cabecalho = lerCabecalhoDaImagem(bytes);
    if (!cabecalho) return { ok: false, erro: "Só imagens PNG, JPEG ou WebP são aceitas." };
    if (cabecalho.largura < 1 || cabecalho.altura < 1) return { ok: false, erro: "A imagem tem um tamanho inválido." };
    if (cabecalho.largura > MAX_LADO_IMAGEM_NOTA || cabecalho.altura > MAX_LADO_IMAGEM_NOTA)
        return { ok: false, erro: `Imagem grande demais (${cabecalho.largura}×${cabecalho.altura} px): cada lado pode ter no máximo ${MAX_LADO_IMAGEM_NOTA} px.` };
    if (imagens.size >= MAX_IMAGENS_NOTA) return { ok: false, erro: `Já há ${MAX_IMAGENS_NOTA} imagens de nota guardadas: apague alguma nota de imagem antes.` };
    const ocupado = [...imagens.values()].reduce((soma, i) => soma + i.bytes, 0);
    if (ocupado + bytes.length > MAX_BYTES_TOTAL_IMAGENS_NOTA) return { ok: false, erro: "O espaço das imagens de nota está cheio: apague alguma nota de imagem antes." };
    let id = randomBytes(8).toString("hex");
    while (imagens.has(id)) id = randomBytes(8).toString("hex");
    try {
        await mkdir(PASTA, { recursive: true });
        await writeFile(arquivoDe(id, cabecalho.tipo), bytes);
    } catch (falha) {
        return { ok: false, erro: `Não foi possível guardar a imagem: ${falha instanceof Error ? falha.message : "erro"}` };
    }
    imagens.set(id, { tipo: cabecalho.tipo, bytes: bytes.length });
    return { ok: true, valor: { id } };
}

/** A imagem existe? (Para recusar uma nota que aponta para uma imagem que não está aqui.) */
export const existeImagemDeNota = (id: string): boolean => ID_IMAGEM_NOTA.test(id) && imagens.has(id);

/** O arquivo de uma imagem (para entregar), ou undefined. O caminho vem SEMPRE do id que este módulo gerou, nunca do texto do pedido. */
export function arquivoDaImagemDeNota(id: string): { caminho: string; mime: string } | undefined {
    const i = ID_IMAGEM_NOTA.test(id) ? imagens.get(id) : undefined;
    return i ? { caminho: arquivoDe(id, i.tipo), mime: TIPO_MIME[i.tipo] } : undefined;
}

/** Apaga uma imagem (o arquivo e o registro). Não reclama se ela não existe. */
export async function apagarImagemDeNota(id: string): Promise<void> {
    const i = imagens.get(id);
    if (!i) return;
    imagens.delete(id);
    await unlink(arquivoDe(id, i.tipo)).catch(() => undefined);
}

/** Apaga as imagens que NENHUMA nota usa (`emUso`: os ids que as notas usam). Chamado ao ligar: limpa as enviadas e nunca salvas numa nota (a pessoa cancelou a edição). */
export async function apagarImagensSemNota(emUso: ReadonlySet<string>): Promise<number> {
    let apagadas = 0;
    for (const id of [...imagens.keys()]) {
        if (emUso.has(id)) continue;
        await apagarImagemDeNota(id);
        apagadas++;
    }
    return apagadas;
}
