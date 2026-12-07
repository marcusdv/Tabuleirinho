// =====================================================================
// NOTAS (06/12/2026, pedido do dono): cartas, pergaminhos e anotações escritas durante o jogo, na aba "Notas" da coluna da direita.
//
// Código COMPARTILHADO entre o navegador e o servidor (imports com ".ts", sem PixiJS nem `document`): o TIPO da nota, a LIMPEZA de tudo que chega de fora
// (um arquivo de `dados/notas/` ou um pedido de um navegador: dados não confiáveis) e as regras de QUEM VÊ e QUEM EDITA. Quem decide de verdade é o
// SERVIDOR, com estas mesmas funções; a interface só as usa para esconder botões.
//
// Regras (decididas pelo dono): mestre e jogadores criam notas. Quem cria é o DONO. O dono escolhe quem mais tem acesso (`acesso`):
//   "privada" = só ele (e o mestre, que vê e mexe em todas);  "leitura" = todos leem, só ele edita;  "edicao" = todos leem e editam.
// Além disso, JOGADORES INDIVIDUAIS (`pessoas`, pedido do dono, 06/12/2026): cada um pode ganhar "leitor" ou "editor" naquela nota (ex.: o mestre passa
// uma carta só para a Ana). Vale somado ao `acesso` (uma nota privada com a Ana como leitora: só o dono, o mestre e a Ana leem).
// Excluir e mudar o acesso ou as pessoas: só o dono e o mestre. Uma nota criada pelo mestre tem dono `null` ("do mestre").
// =====================================================================

import { ALTURA_DESENHO_NOTA, ESPESSURA_BORRACHA_NOTA, ESPESSURA_LAPIS_NOTA, ESPESSURA_MAX_NOTA, LARGURA_DESENHO_NOTA, MAX_NUMEROS_DESENHO_NOTA, MAX_PESSOAS_NOTA, MAX_TEXTO_NOTA, MAX_TITULO_NOTA, MAX_TRACOS_NOTA, TAMANHO_FONTE_PADRAO_NOTA, TAMANHOS_FONTE_NOTA } from "./config.ts";
import { idDeUsuarioValido } from "./permissoes.ts";

/** O TIPO da nota muda só o VISUAL (o papel). O 1º da lista é o da nota NOVA: o PAPEL TIMBRADO (5º ajuste de 06/12/2026, pedido do dono). */
export type TipoDeNota = "timbrado" | "anotacao" | "carta" | "pergaminho";
export const TIPOS_DE_NOTA: readonly { id: TipoDeNota; nome: string }[] = [
    { id: "pergaminho", nome: "Pergaminho" }, // (o 1º, o da nota nova, a pedido do dono, 07/12/2026; antes o papel timbrado)
    { id: "timbrado", nome: "Papel timbrado" },
    { id: "anotacao", nome: "Anotação" },
    { id: "carta", nome: "Carta" },
];

/**
 * A LETRA da nota (4º ajuste de 06/12/2026, pedido do dono: as fontes de `public/fontes/`, SÓ para as notas; a padrão é a MedievalSharp). LISTA FECHADA: o servidor
 * só aceita estes ids. A ordem é a do menu: as mais LEGÍVEIS primeiro e as mais ESTRANHAS por último (pedido do dono). O `id` é o nome da família no CSS
 * (src/css/fontesNotas.css, que diz onde está cada arquivo).
 */
export const FONTES_DE_NOTA = [
    { id: "Jacquard 24", nome: "Jacquard 24" }, // (a PADRÃO desde o 5º ajuste de 06/12/2026, pedido do dono; antes a MedievalSharp)
    { id: "MedievalSharp", nome: "Medieval Sharp" },
    { id: "Eagle Lake", nome: "Eagle Lake" },
    { id: "Kantumruy Pro", nome: "Kantumruy Pro" },
    { id: "Noto Sans Limbu", nome: "Noto Sans" },
    { id: "Caveat", nome: "Caveat" },
    { id: "Patrick Hand SC", nome: "Patrick Hand" },
    { id: "Yuyu", nome: "Yuyu" },
    { id: "Kings", nome: "Kings" },
    { id: "Princess Sofia", nome: "Princess Sofia" },
    { id: "Jim Nightshade", nome: "Jim Nightshade" },
    { id: "Pinyon Script", nome: "Pinyon Script" },
    { id: "Rock Salt", nome: "Rock Salt" },
    { id: "Creepster", nome: "Creepster" },
    { id: "Puppies Play", nome: "Puppies Play" },
    { id: "Palette Mosaic", nome: "Palette Mosaic" },
] as const;
export type FonteDaNota = (typeof FONTES_DE_NOTA)[number]["id"];
export const FONTE_PADRAO_NOTA: FonteDaNota = "Jacquard 24";
/** O TAMANHO da letra: só os de TAMANHOS_FONTE_NOTA (config.ts). */
export const eTamanhoDeFonteDaNota = (v: unknown): v is number => typeof v === "number" && (TAMANHOS_FONTE_NOTA as readonly number[]).includes(v);
export const eFonteDeNota = (v: unknown): v is FonteDaNota => FONTES_DE_NOTA.some((f) => f.id === v);

/** Quem, além do dono e do mestre, tem acesso à nota. */
export type AcessoDaNota = "privada" | "leitura" | "edicao";
export const ACESSOS_DE_NOTA: readonly { id: AcessoDaNota; nome: string }[] = [
    { id: "privada", nome: "Só eu e o mestre" },
    { id: "leitura", nome: "Todos os jogadores leem" },
    { id: "edicao", nome: "Todos os jogadores leem e editam" },
];

/** O que um jogador marcado pode fazer naquela nota. */
export type NivelNaNota = "leitor" | "editor";
/** Um jogador com acesso individual à nota. O `nome` é só para mostrar (o que vale é o `usuario`). */
export interface PessoaDaNota {
    usuario: string;
    nome: string;
    nivel: NivelNaNota;
}

/**
 * Um TRAÇO do desenho da nota (06/12/2026): a COR ("#rrggbb") e os PONTOS, em pares [x1, y1, x2, y2, ...] de números inteiros na folha de
 * LARGURA_DESENHO_NOTA de largura (a altura, na mesma escala, vai até ALTURA_DESENHO_NOTA). `cor: null` é a BORRACHA: o traço APAGA o que ficou por baixo (os traços são desenhados em ordem).
 */
export interface TracoDaNota {
    cor: string | null;
    espessura: number; // a grossura do traço, em unidades da folha (1 a ESPESSURA_MAX_NOTA)
    pontos: number[];
}

export interface Nota {
    id: number;
    titulo: string;
    tipo: TipoDeNota;
    fonte: FonteDaNota; // a LETRA do título e do texto (FONTES_DE_NOTA)
    tamanhoFonte: number; // o TAMANHO da letra do texto, em pixels (TAMANHOS_FONTE_NOTA); o título e os títulos internos crescem junto
    texto: string; // com a mesma formatação do texto das fichas (# título, **negrito**, *itálico*; ver formatacao.ts)
    dono: string | null; // o id do usuário que criou; null = do mestre
    donoNome: string; // o apelido de quem criou, para mostrar na lista ("de Ana")
    acesso: AcessoDaNota;
    pessoas: PessoaDaNota[]; // jogadores com acesso INDIVIDUAL (leitor ou editor), somado ao `acesso`
    desenho: TracoDaNota[]; // o DESENHO (lápis e borracha), embaixo do texto; vazio = sem desenho
    atualizada: number; // quando mudou pela última vez (milissegundos): a lista mostra as mais recentes primeiro
}

const eTexto = (v: unknown, max: number): v is string => typeof v === "string" && v.length <= max;
export const eTipoDeNota = (v: unknown): v is TipoDeNota => TIPOS_DE_NOTA.some((t) => t.id === v);
export const eAcessoDeNota = (v: unknown): v is AcessoDaNota => ACESSOS_DE_NOTA.some((a) => a.id === v);

/** Confere a lista de pessoas que veio de fora: só itens válidos, sem repetir o usuário, até MAX_PESSOAS_NOTA. Null se não é uma lista. */
export function limparPessoas(bruto: unknown): PessoaDaNota[] | null {
    if (!Array.isArray(bruto) || bruto.length > MAX_PESSOAS_NOTA) return null;
    const vistos = new Set<string>();
    const pessoas: PessoaDaNota[] = [];
    for (const item of bruto) {
        if (typeof item !== "object" || item === null) return null;
        const b = item as Record<string, unknown>;
        if (!idDeUsuarioValido(b.usuario) || !eTexto(b.nome, 200) || (b.nivel !== "leitor" && b.nivel !== "editor")) return null;
        if (vistos.has(b.usuario)) continue;
        vistos.add(b.usuario);
        pessoas.push({ usuario: b.usuario, nome: b.nome, nivel: b.nivel });
    }
    return pessoas;
}

const COR_HEX = /^#[0-9a-f]{6}$/;
/**
 * Confere o DESENHO que veio de fora (dados não confiáveis): uma lista de até MAX_TRACOS_NOTA traços, cada um com cor "#rrggbb" (ou null, a borracha) e pontos INTEIROS dentro da
 * folha, em pares, somando no máximo MAX_NUMEROS_DESENHO_NOTA números. Qualquer coisa fora disso recusa o desenho inteiro (null): o limite é conferido ANTES de olhar cada número.
 */
export function limparDesenhoDaNota(bruto: unknown): TracoDaNota[] | null {
    if (!Array.isArray(bruto) || bruto.length > MAX_TRACOS_NOTA) return null;
    let total = 0;
    const tracos: TracoDaNota[] = [];
    for (const item of bruto) {
        if (typeof item !== "object" || item === null) return null;
        const b = item as Record<string, unknown>;
        if (b.cor !== null && !(typeof b.cor === "string" && COR_HEX.test(b.cor))) return null;
        // A espessura (desde o 2º ajuste de 06/12/2026; um traço sem ela, de antes, fica com a espessura inicial da ferramenta).
        const espessura = b.espessura === undefined ? (b.cor === null ? ESPESSURA_BORRACHA_NOTA : ESPESSURA_LAPIS_NOTA) : b.espessura;
        if (typeof espessura !== "number" || !Number.isInteger(espessura) || espessura < 1 || espessura > ESPESSURA_MAX_NOTA) return null;
        if (!Array.isArray(b.pontos) || b.pontos.length < 2 || b.pontos.length % 2 !== 0) return null;
        total += b.pontos.length;
        if (total > MAX_NUMEROS_DESENHO_NOTA) return null;
        for (let i = 0; i < b.pontos.length; i++) {
            const n: unknown = b.pontos[i];
            const max = i % 2 === 0 ? LARGURA_DESENHO_NOTA : ALTURA_DESENHO_NOTA;
            if (typeof n !== "number" || !Number.isInteger(n) || n < 0 || n > max) return null;
        }
        tracos.push({ cor: b.cor, espessura, pontos: [...(b.pontos as number[])] });
    }
    return tracos;
}
/** Quantos números o desenho tem (para a interface avisar quando o limite está perto). */
export const tamanhoDoDesenho = (desenho: readonly TracoDaNota[]): number => desenho.reduce((soma, t) => soma + t.pontos.length, 0);

/** Confere uma nota que veio de fora (arquivo ou rede). Devolve a nota LIMPA (só os campos conhecidos) ou null se algo não serve. */
export function limparNota(bruto: unknown): Nota | null {
    if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) return null;
    const b = bruto as Record<string, unknown>;
    if (typeof b.id !== "number" || !Number.isSafeInteger(b.id) || b.id < 1) return null;
    if (!eTexto(b.titulo, MAX_TITULO_NOTA) || !eTexto(b.texto, MAX_TEXTO_NOTA) || !eTipoDeNota(b.tipo) || !eAcessoDeNota(b.acesso)) return null;
    if (b.dono !== null && !eTexto(b.dono, 200)) return null;
    const atualizada = typeof b.atualizada === "number" && Number.isFinite(b.atualizada) ? b.atualizada : 0;
    const pessoas = b.pessoas === undefined ? [] : limparPessoas(b.pessoas); // (arquivos de antes de 06/12/2026 não têm a lista)
    if (!pessoas) return null;
    const desenho = b.desenho === undefined ? [] : limparDesenhoDaNota(b.desenho); // (arquivos de antes de 06/12/2026, de tarde, não têm desenho)
    if (!desenho) return null;
    const fonte = eFonteDeNota(b.fonte) ? b.fonte : FONTE_PADRAO_NOTA; // (arquivos de antes do 4º ajuste de 06/12/2026 não têm a fonte: ficam com a padrão)
    const tamanhoFonte = eTamanhoDeFonteDaNota(b.tamanhoFonte) ? b.tamanhoFonte : TAMANHO_FONTE_PADRAO_NOTA; // (idem para o tamanho, desde o 5º ajuste)
    return { id: b.id, titulo: b.titulo, tipo: b.tipo, fonte, tamanhoFonte, texto: b.texto, dono: b.dono, donoNome: eTexto(b.donoNome, 200) ? b.donoNome : "", acesso: b.acesso, pessoas, desenho, atualizada };
}

/** O título da nota, sem espaços nas pontas. VAZIO quando ela não tem título: aí a interface simplesmente não mostra o título
 *  (pedido do dono, 07/12/2026: nada de "Pergaminho sem título"; antes, inventava-se um). */
export const tituloDaNota = (nota: Pick<Nota, "titulo">): string => nota.titulo.trim();

/** Quem é a pessoa para as regras: o id do usuário e se tem poder de mestre. */
export interface QuemNaNota {
    usuario: string;
    mestre: boolean;
}

/** É o DONO da nota? (Uma nota do mestre, `dono: null`, é de qualquer mestre.) */
export const eDonoDaNota = (nota: Nota, quem: QuemNaNota): boolean => (nota.dono === null ? quem.mestre : nota.dono === quem.usuario);
/** O nível INDIVIDUAL desta pessoa na nota (marcada pelo dono ou pelo mestre), ou null. */
export const nivelNaNota = (nota: Nota, quem: QuemNaNota): NivelNaNota | null => nota.pessoas.find((p) => p.usuario === quem.usuario)?.nivel ?? null;
/** Pode LER: o mestre lê todas; o dono, as suas; os outros, as que não são privadas ou em que foram marcados. */
export const podeLerNota = (nota: Nota, quem: QuemNaNota): boolean => quem.mestre || eDonoDaNota(nota, quem) || nota.acesso !== "privada" || nivelNaNota(nota, quem) !== null;
/** Pode EDITAR o título, o tipo, o texto e o desenho: o mestre, o dono, todos numa nota "edicao", ou quem foi marcado como editor. */
export const podeEditarNota = (nota: Nota, quem: QuemNaNota): boolean =>
    quem.mestre || eDonoDaNota(nota, quem) || nota.acesso === "edicao" || nivelNaNota(nota, quem) === "editor";
/** Pode EXCLUIR e mudar o ACESSO e as PESSOAS: só o dono e o mestre. */
export const podeGerenciarNota = (nota: Nota, quem: QuemNaNota): boolean => quem.mestre || eDonoDaNota(nota, quem);

/** As mudanças pedidas numa nota (todas opcionais). Já LIMPAS pelo protocolo. */
export interface MudancasDaNota {
    titulo?: string;
    tipo?: TipoDeNota;
    fonte?: FonteDaNota;
    tamanhoFonte?: number;
    texto?: string;
    acesso?: AcessoDaNota;
    pessoas?: PessoaDaNota[];
    desenho?: TracoDaNota[];
}

/**
 * Aplica as mudanças numa nota conferindo a PERMISSÃO (servidor e modo local usam esta mesma função). Devolve a nota nova (outro objeto) ou o motivo da recusa.
 * Mudar o acesso pede `podeGerenciarNota`; o resto, `podeEditarNota`.
 */
export function mudarNota(nota: Nota, mudancas: MudancasDaNota, quem: QuemNaNota, agora: number): { ok: true; nota: Nota } | { ok: false; erro: string } {
    if (!podeEditarNota(nota, quem)) return { ok: false, erro: "Você não pode editar essa nota." };
    const mudaPessoas = mudancas.pessoas !== undefined && JSON.stringify(mudancas.pessoas) !== JSON.stringify(nota.pessoas);
    if (((mudancas.acesso !== undefined && mudancas.acesso !== nota.acesso) || mudaPessoas) && !podeGerenciarNota(nota, quem))
        return { ok: false, erro: "Só quem criou a nota (ou o mestre) muda quem tem acesso." };
    return {
        ok: true,
        nota: {
            ...nota,
            ...(mudancas.titulo !== undefined && { titulo: mudancas.titulo.slice(0, MAX_TITULO_NOTA) }),
            ...(mudancas.tipo !== undefined && { tipo: mudancas.tipo }),
            ...(mudancas.fonte !== undefined && { fonte: mudancas.fonte }),
            ...(mudancas.tamanhoFonte !== undefined && eTamanhoDeFonteDaNota(mudancas.tamanhoFonte) && { tamanhoFonte: mudancas.tamanhoFonte }),
            ...(mudancas.texto !== undefined && { texto: mudancas.texto.slice(0, MAX_TEXTO_NOTA) }),
            ...(mudancas.acesso !== undefined && { acesso: mudancas.acesso }),
            ...(mudancas.pessoas !== undefined && { pessoas: mudancas.pessoas.filter((p) => p.usuario !== nota.dono).slice(0, MAX_PESSOAS_NOTA) }), // (o dono não precisa estar na lista)
            ...(mudancas.desenho !== undefined && { desenho: mudancas.desenho }), // (já LIMPO por limparDesenhoDaNota: o protocolo confere antes)
            atualizada: agora,
        },
    };
}

/** Uma nota nova, vazia, do tipo pedido (privada: o dono escolhe depois se compartilha). */
export const novaNota = (id: number, tipo: TipoDeNota, dono: string | null, donoNome: string, agora: number): Nota => ({
    id,
    titulo: "",
    tipo,
    fonte: FONTE_PADRAO_NOTA,
    tamanhoFonte: TAMANHO_FONTE_PADRAO_NOTA,
    texto: "",
    dono,
    donoNome,
    acesso: "privada",
    pessoas: [],
    desenho: [],
    atualizada: agora,
});

/** A lista em ordem para a aba: as mudadas mais recentemente primeiro. */
export const notasEmOrdem = (notas: readonly Nota[]): Nota[] => [...notas].sort((a, b) => b.atualizada - a.atualizada || b.id - a.id);
