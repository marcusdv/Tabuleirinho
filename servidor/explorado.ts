// =====================================================================
// O EXPLORADO de cada pessoa em cada mapa (sistema de visão, etapa 1, 07/12/2026): o que os tokens de um jogador JÁ VIRAM no escuro. Ali o escuro vira um véu transparente
// (ele conhece o terreno, mas não vê quem está lá agora). Fica em `dados/explorado.json`, gravado com debounce (as peças andam muitas vezes por minuto).
// A chave é "usuário|mapa" ("_" = sem mapa). A máscara tem o tamanho do FOG do mapa: se o tabuleiro mudar de tamanho, o explorado daquele mapa recomeça.
// =====================================================================

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { mascaraDoTexto, mascaraParaTexto, novaMascara, type MascaraDeFog } from "../src/fog.ts";
import { somarAoExplorado } from "../src/visao.ts";
import { PASTA_DE_DADOS } from "./dados.ts";
import { naFilaDeArquivos } from "./fila.ts";
import { comFormato } from "./migracoes.ts";

const ARQUIVO = join(PASTA_DE_DADOS, "explorado.json");
const explorados = new Map<string, MascaraDeFog>();
const chave = (usuario: string, mapa: string | null): string => `${usuario}|${mapa ?? "_"}`;

/** O explorado desta pessoa neste mapa, do tamanho pedido (nasce vazio; se o tamanho mudou, recomeça). */
export function exploradoDe(usuario: string, mapa: string | null, colunas: number, linhas: number): MascaraDeFog {
    const k = chave(usuario, mapa);
    let m = explorados.get(k);
    if (!m || m.colunas !== colunas || m.linhas !== linhas) {
        m = novaMascara(colunas, linhas, false);
        explorados.set(k, m);
    }
    return m;
}

/** O EXPLORADO DE TODOS os jogadores neste mapa, somado (os filtros do mestre, 07/12/2026): onde algum jogador já passou. Só as máscaras do mesmo tamanho. */
export function exploradoDosJogadores(mapa: string | null, colunas: number, linhas: number): MascaraDeFog {
    const soma = novaMascara(colunas, linhas, false);
    const fim = `|${mapa ?? "_"}`;
    for (const [k, m] of explorados) if (k.endsWith(fim) && m.colunas === colunas && m.linhas === linhas) somarAoExplorado(soma, m);
    return soma;
}

/** Junta a visão de agora ao explorado da pessoa (e agenda a gravação se ele cresceu). */
export function somarVisaoAoExplorado(usuario: string, mapa: string | null, visao: MascaraDeFog): void {
    if (somarAoExplorado(exploradoDe(usuario, mapa, visao.colunas, visao.linhas), visao)) agendarGravacao();
}

/** O mapa foi apagado: o explorado de todos nele também. */
export function esquecerExploradoDoMapa(mapa: string): void {
    let mudou = false;
    for (const k of [...explorados.keys()]) if (k.endsWith(`|${mapa}`)) mudou = explorados.delete(k) || mudou;
    if (mudou) agendarGravacao();
}

let gravacaoAgendada: ReturnType<typeof setTimeout> | null = null;
function agendarGravacao(): void {
    if (gravacaoAgendada) clearTimeout(gravacaoAgendada);
    gravacaoAgendada = setTimeout(gravarExploradoAgora, 1000);
}
/** Grava `dados/explorado.json` já (também ao desligar o servidor e antes do backup). */
export function gravarExploradoAgora(): void {
    if (gravacaoAgendada) clearTimeout(gravacaoAgendada);
    gravacaoAgendada = null;
    const lista: Record<string, { colunas: number; linhas: number; bits: string }> = {};
    for (const [k, m] of explorados) lista[k] = { colunas: m.colunas, linhas: m.linhas, bits: mascaraParaTexto(m) };
    const texto = JSON.stringify(comFormato({ explorados: lista }));
    naFilaDeArquivos(async () => {
        await mkdir(PASTA_DE_DADOS, { recursive: true });
        const temporario = `${ARQUIVO}.tmp`;
        await writeFile(temporario, texto);
        await rename(temporario, ARQUIVO);
    });
}

/** Lê `dados/explorado.json` ao ligar o servidor (entrada estragada é ignorada). */
export async function carregarExplorado(): Promise<void> {
    explorados.clear();
    let bruto: unknown;
    try {
        bruto = JSON.parse(await readFile(ARQUIVO, "utf8"));
    } catch (falha) {
        if ((falha as NodeJS.ErrnoException).code !== "ENOENT") console.warn(`explorado.json ignorado: ${falha instanceof Error ? falha.message : "erro"}`);
        return;
    }
    const lista = bruto && typeof bruto === "object" ? (bruto as { explorados?: unknown }).explorados : undefined;
    if (!lista || typeof lista !== "object") return;
    for (const [k, v] of Object.entries(lista as Record<string, unknown>)) {
        if (!/^[^|]{1,200}\|(_|[0-9a-f]{16})$/.test(k) || !v || typeof v !== "object") continue;
        const x = v as Record<string, unknown>;
        const m = mascaraDoTexto(x.colunas as number, x.linhas as number, x.bits);
        if (m) explorados.set(k, m);
    }
}
