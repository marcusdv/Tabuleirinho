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

import { MAX_PESSOAS_NOTA, MAX_TEXTO_NOTA, MAX_TITULO_NOTA } from "./config.ts";
import { idDeUsuarioValido } from "./permissoes.ts";

/** O TIPO da nota muda só o VISUAL na leitura (papel de anotação, de carta ou de pergaminho). */
export type TipoDeNota = "anotacao" | "carta" | "pergaminho";
export const TIPOS_DE_NOTA: readonly { id: TipoDeNota; nome: string }[] = [
    { id: "anotacao", nome: "Anotação" },
    { id: "carta", nome: "Carta" },
    { id: "pergaminho", nome: "Pergaminho" },
];

/** Quem, além do dono e do mestre, tem acesso à nota. */
export type AcessoDaNota = "privada" | "leitura" | "edicao";
export const ACESSOS_DE_NOTA: readonly { id: AcessoDaNota; nome: string }[] = [
    { id: "privada", nome: "Só eu, o mestre e quem eu marcar" },
    { id: "leitura", nome: "Todos leem" },
    { id: "edicao", nome: "Todos leem e editam" },
];

/** O que um jogador marcado pode fazer naquela nota. */
export type NivelNaNota = "leitor" | "editor";
/** Um jogador com acesso individual à nota. O `nome` é só para mostrar (o que vale é o `usuario`). */
export interface PessoaDaNota {
    usuario: string;
    nome: string;
    nivel: NivelNaNota;
}

export interface Nota {
    id: number;
    titulo: string;
    tipo: TipoDeNota;
    texto: string; // com a mesma formatação do texto das fichas (# título, **negrito**, *itálico*; ver formatacao.ts)
    dono: string | null; // o id do usuário que criou; null = do mestre
    donoNome: string; // o apelido de quem criou, para mostrar na lista ("de Ana")
    acesso: AcessoDaNota;
    pessoas: PessoaDaNota[]; // jogadores com acesso INDIVIDUAL (leitor ou editor), somado ao `acesso`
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
    return { id: b.id, titulo: b.titulo, tipo: b.tipo, texto: b.texto, dono: b.dono, donoNome: eTexto(b.donoNome, 200) ? b.donoNome : "", acesso: b.acesso, pessoas, atualizada };
}

/** O título que aparece quando a nota não tem um ("Carta sem título"). */
export const tituloDaNota = (nota: Pick<Nota, "titulo" | "tipo">): string =>
    nota.titulo.trim() || `${TIPOS_DE_NOTA.find((t) => t.id === nota.tipo)?.nome ?? "Nota"} sem título`;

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
/** Pode EDITAR o título, o tipo e o texto: o mestre, o dono, todos numa nota "edicao", ou quem foi marcado como editor. */
export const podeEditarNota = (nota: Nota, quem: QuemNaNota): boolean =>
    quem.mestre || eDonoDaNota(nota, quem) || nota.acesso === "edicao" || nivelNaNota(nota, quem) === "editor";
/** Pode EXCLUIR e mudar o ACESSO e as PESSOAS: só o dono e o mestre. */
export const podeGerenciarNota = (nota: Nota, quem: QuemNaNota): boolean => quem.mestre || eDonoDaNota(nota, quem);

/** As mudanças pedidas numa nota (todas opcionais). Já LIMPAS pelo protocolo. */
export interface MudancasDaNota {
    titulo?: string;
    tipo?: TipoDeNota;
    texto?: string;
    acesso?: AcessoDaNota;
    pessoas?: PessoaDaNota[];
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
            ...(mudancas.texto !== undefined && { texto: mudancas.texto.slice(0, MAX_TEXTO_NOTA) }),
            ...(mudancas.acesso !== undefined && { acesso: mudancas.acesso }),
            ...(mudancas.pessoas !== undefined && { pessoas: mudancas.pessoas.filter((p) => p.usuario !== nota.dono).slice(0, MAX_PESSOAS_NOTA) }), // (o dono não precisa estar na lista)
            atualizada: agora,
        },
    };
}

/** Uma nota nova, vazia, do tipo pedido (privada: o dono escolhe depois se compartilha). */
export const novaNota = (id: number, tipo: TipoDeNota, dono: string | null, donoNome: string, agora: number): Nota => ({
    id,
    titulo: "",
    tipo,
    texto: "",
    dono,
    donoNome,
    acesso: "privada",
    pessoas: [],
    atualizada: agora,
});

/** A lista em ordem para a aba: as mudadas mais recentemente primeiro. */
export const notasEmOrdem = (notas: readonly Nota[]): Nota[] => [...notas].sort((a, b) => b.atualizada - a.atualizada || b.id - a.id);
