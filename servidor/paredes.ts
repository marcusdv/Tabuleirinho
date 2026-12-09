// =====================================================================
// AS PAREDES E A ÁREA VISÍVEL DE CADA MAPA no servidor (sistema de visão, etapas 3 e 4, 07/12/2026). Só o MESTRE as edita (os pedidos conferem isso em servidor.ts).
// A conta da visão (src/visao.ts) as usa para cortar a linha de visão de cada token. Gravadas em `dados/paredes.json` (debounce de 1 s, como o fog).
// A chave é o id do mapa, ou "_" para "sem mapa". `versao` sobe a cada mudança: a visão de cada jogador guarda a versão com que foi feita e sabe quando refazer.
// Os JOGADORES nunca recebem as paredes nem a área: o servidor manda a eles só a máscara do que veem.
// Também guarda as LUZES (etapa 2, 07/12/2026): as do MAPA (junto das paredes de cada mapa) e as dos TOKENS (`luzesDosTokens`: id da peça → metros; a luz some quando a
// peça sai do tabuleiro). As duas viram fontes de visão em servidor/visao.ts.
// =====================================================================

import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { MAX_COLUNAS_POR_MAPA, MAX_FOCOS_POR_JOGADOR, MAX_LUZES_POR_MAPA, MAX_PAREDES_POR_MAPA } from "../src/config.ts";
import { mascaraDoTexto, mascaraParaTexto, novaMascara, pintarTraco, type MascaraDeFog, type TracoDeFog } from "../src/fog.ts";
import { colunasSemAsDoPonto, limparColuna, limparLuz, limparMetrosDeLuz, limparParede, luzesSemAsDoPonto, paredeDoGrupo, paredesSemAsDePerto, portaPerto, temAlgoPintado, type BloqueioDeVisao, type Coluna, type GrupoDeParede, type LuzDoMapa, type Parede, type PontoDeLuz } from "../src/visao.ts";
import { PASTA_DE_DADOS } from "./dados.ts";
import { naFilaDeArquivos } from "./fila.ts";
import { comFormato } from "./migracoes.ts";

interface BloqueioDoMapa {
    paredes: Parede[];
    colunas: Coluna[];
    area: MascaraDeFog | null;
    luzes: LuzDoMapa[]; // os FOCOS DE LUZ (não bloqueiam: dão visão a todos; moram aqui por serem do mapa). Fora do desfazer do painel: cada jogador mexe nos seus.
}

const ARQUIVO = join(PASTA_DE_DADOS, "paredes.json");
const mapas = new Map<string, BloqueioDoMapa>();
const luzesDosTokens = new Map<number, number>(); // id da PEÇA → alcance da luz em metros
let ultimoFoco = 0; // o número do último foco de luz criado (cada foco ganha o seguinte)
const chave = (id: string | null): string => id ?? "_";
let versao = 0;

/** A versão das paredes e áreas (sobe a cada mudança, em qualquer mapa): entra na "chave" da visão de cada jogador. */
export const versaoDasParedes = (): number => versao;
/** O que bloqueia a visão neste mapa (null = nada: nem paredes nem área). */
export function bloqueioDoMapa(id: string | null): BloqueioDeVisao | null {
    const b = mapas.get(chave(id));
    return b && (b.paredes.length > 0 || b.colunas.length > 0 || b.area) ? b : null;
}

function doMapa(id: string | null): BloqueioDoMapa {
    let b = mapas.get(chave(id));
    if (!b) {
        b = { paredes: [], colunas: [], area: null, luzes: [] };
        mapas.set(chave(id), b);
    }
    return b;
}
function mudou(): void {
    versao++;
    agendarGravacao();
}

/** Acrescenta paredes (já conferidas) ao mapa. Devolve o motivo se passou do limite. */
export function criarParedes(id: string | null, novas: readonly Parede[]): string | null {
    const b = doMapa(id);
    if (b.paredes.length + novas.length > MAX_PAREDES_POR_MAPA) return `Este mapa já tem o máximo de paredes (${MAX_PAREDES_POR_MAPA}).`;
    b.paredes.push(...novas);
    mudou();
    return null;
}
/** A borracha de paredes: apaga as que passam perto do ponto. Devolve quantas saíram. */
export function apagarParedesPerto(id: string | null, x: number, y: number, tolerancia: number): number {
    const b = mapas.get(chave(id));
    if (!b) return 0;
    const antes = b.paredes.length;
    b.paredes = paredesSemAsDePerto(b.paredes, x, y, tolerancia);
    if (b.paredes.length !== antes) mudou();
    return antes - b.paredes.length;
}
/** Apaga as paredes do mapa: só as de um GRUPO (comuns, portas ou janelas; 09/12/2026) ou, sem `grupo`, todas. */
export function limparParedes(id: string | null, grupo?: GrupoDeParede): void {
    const b = mapas.get(chave(id));
    if (!b || b.paredes.length === 0) return;
    const ficam = grupo === undefined ? [] : b.paredes.filter((p) => !paredeDoGrupo(p, grupo));
    if (ficam.length === b.paredes.length) return; // (não havia nenhuma desse grupo)
    b.paredes = ficam;
    mudou();
}
/** Põe uma COLUNA (já conferida). Devolve o motivo se passou do limite. */
export function criarColuna(id: string | null, coluna: Coluna): string | null {
    const b = doMapa(id);
    if (b.colunas.length >= MAX_COLUNAS_POR_MAPA) return `Este mapa já tem o máximo de colunas (${MAX_COLUNAS_POR_MAPA}).`;
    b.colunas.push(coluna);
    mudou();
    return null;
}
/** A borracha de colunas: apaga as que estão no ponto (ou bem perto). Devolve quantas saíram. */
export function apagarColunasEm(id: string | null, x: number, y: number, tolerancia: number): number {
    const b = mapas.get(chave(id));
    if (!b) return 0;
    const antes = b.colunas.length;
    b.colunas = colunasSemAsDoPonto(b.colunas, x, y, tolerancia);
    if (b.colunas.length !== antes) mudou();
    return antes - b.colunas.length;
}
/**
 * ABRE ou FECHA a porta mais perto do ponto (a menos de `tolerancia` casas; portas e janelas, 08/12/2026). Devolve se ela ficou aberta, ou null se não há porta ali.
 * (Fica fora do Desfazer do painel: abrir uma porta é coisa do jogo, não da montagem do mapa.)
 */
export function alternarPortaPerto(id: string | null, x: number, y: number, tolerancia: number): boolean | null {
    const b = mapas.get(chave(id));
    if (!b) return null;
    const i = portaPerto(b.paredes, x, y, tolerancia);
    if (i < 0) return null;
    const aberta = !b.paredes[i].aberta;
    b.paredes[i] = { ...b.paredes[i], aberta };
    mudou();
    return aberta;
}
export function limparColunas(id: string | null): void {
    const b = mapas.get(chave(id));
    if (!b || b.colunas.length === 0) return;
    b.colunas = [];
    mudou();
}
// ---- Os FOCOS DE LUZ do mapa ----
/** Os focos de luz do mapa (vazio = nenhum). */
export const luzesDoMapa = (id: string | null): readonly LuzDoMapa[] => mapas.get(chave(id))?.luzes ?? [];
/** O foco `numero` do mapa (undefined = não existe). */
export const focoDoMapa = (id: string | null, numero: number): LuzDoMapa | undefined => mapas.get(chave(id))?.luzes.find((l) => l.id === numero);
/** Cria um foco de `dono` (um id de conta). `mestre` = sem o limite por jogador. Devolve o foco novo ou o motivo da recusa. */
export function criarFoco(id: string | null, dono: string, ponto: PontoDeLuz, mestre: boolean): LuzDoMapa | string {
    const b = doMapa(id);
    if (b.luzes.length >= MAX_LUZES_POR_MAPA) return `Este mapa já tem o máximo de focos de luz (${MAX_LUZES_POR_MAPA}).`;
    if (!mestre && b.luzes.filter((l) => l.dono === dono).length >= MAX_FOCOS_POR_JOGADOR) return `Você já tem ${MAX_FOCOS_POR_JOGADOR} focos de luz neste mapa: apague um para criar outro.`;
    const foco: LuzDoMapa = { id: ++ultimoFoco, dono, ...ponto };
    b.luzes.push(foco);
    mudou();
    return foco;
}
/** Muda o lugar e/ou o alcance de um foco (quem pode já foi conferido). */
export function mudarFoco(id: string | null, numero: number, mudancas: Partial<PontoDeLuz>): boolean {
    const foco = focoDoMapa(id, numero);
    if (!foco) return false;
    Object.assign(foco, mudancas);
    mudou();
    return true;
}
export function apagarFoco(id: string | null, numero: number): boolean {
    const b = mapas.get(chave(id));
    if (!b) return false;
    const antes = b.luzes.length;
    b.luzes = b.luzes.filter((l) => l.id !== numero);
    if (b.luzes.length === antes) return false;
    mudou();
    return true;
}
export function apagarLuzesEm(id: string | null, x: number, y: number, tolerancia: number): number {
    const b = mapas.get(chave(id));
    if (!b) return 0;
    const antes = b.luzes.length;
    b.luzes = luzesSemAsDoPonto(b.luzes, x, y, tolerancia);
    if (b.luzes.length !== antes) mudou();
    return antes - b.luzes.length;
}
export function limparLuzes(id: string | null): void {
    const b = mapas.get(chave(id));
    if (!b || b.luzes.length === 0) return;
    b.luzes = [];
    mudou();
}

// ---- As LUZES DOS TOKENS (temporárias: valem enquanto a peça estiver no tabuleiro) ----
/** O alcance da luz da peça, em metros (0 = sem luz). */
export const luzDoToken = (id: number): number => luzesDosTokens.get(id) ?? 0;
/** Acende (metros > 0) ou apaga (0) a luz de uma peça. */
export function definirLuzDoToken(id: number, metros: number): void {
    if (metros > 0) luzesDosTokens.set(id, metros);
    else luzesDosTokens.delete(id);
    agendarGravacao();
}
/** Esquece as luzes das peças que saíram do tabuleiro (`continua` diz se a peça ainda está nele). Devolve true se alguma saiu. */
export function esquecerLuzesOrfas(continua: (id: number) => boolean): boolean {
    let saiu = false;
    for (const id of luzesDosTokens.keys()) {
        if (continua(id)) continue;
        luzesDosTokens.delete(id);
        saiu = true;
    }
    if (saiu) agendarGravacao();
    return saiu;
}
/** As luzes dos tokens que passam no filtro (cada conexão recebe só as das peças que ela pode editar). */
export function luzesDosTokensPara(mostra: (id: number) => boolean): Record<string, number> {
    const saida: Record<string, number> = {};
    for (const [id, metros] of luzesDosTokens) if (mostra(id)) saida[id] = metros;
    return saida;
}

/** DESFAZER (e refazer) do painel Visão: põe de volta, de uma vez, as paredes, as colunas e a área de antes (o navegador do mestre guardou a cópia; os focos de luz ficam). */
export function restaurarBloqueio(id: string | null, paredes: Parede[], colunas: Coluna[], area: MascaraDeFog | null): void {
    const b = doMapa(id);
    b.paredes = paredes.slice(0, MAX_PAREDES_POR_MAPA);
    b.colunas = colunas.slice(0, MAX_COLUNAS_POR_MAPA);
    b.area = area && temAlgoPintado(area) ? area : null;
    mudou();
}
/** Pinta (`cobrir: true`) ou apaga (`cobrir: false`) a ÁREA VISÍVEL. Sem área ainda (ou com o tabuleiro de outro tamanho), nasce uma vazia. */
export function pintarArea(id: string | null, colunas: number, linhas: number, tracos: readonly TracoDeFog[]): void {
    const b = doMapa(id);
    if (!b.area || b.area.colunas !== colunas || b.area.linhas !== linhas) b.area = novaMascara(colunas, linhas, false);
    for (const t of tracos) pintarTraco(b.area, t);
    if (!temAlgoPintado(b.area)) b.area = null; // (apagou tudo: o mapa volta a não ter área)
    mudou();
}
export function limparArea(id: string | null): void {
    const b = mapas.get(chave(id));
    if (!b || !b.area) return;
    b.area = null;
    mudou();
}
/** O mapa foi apagado: as paredes e a área dele também. */
export function esquecerParedesDoMapa(id: string): void {
    if (mapas.delete(id)) mudou();
}
/** Para mandar ao MESTRE: as paredes e a área (em texto) do mapa. */
export function paredesParaEnviar(id: string | null): { paredes: Parede[]; colunas: Coluna[]; area: { colunas: number; linhas: number; bits: string } | null } {
    const b = mapas.get(chave(id));
    return { paredes: b?.paredes ?? [], colunas: b?.colunas ?? [], area: b?.area ? { colunas: b.area.colunas, linhas: b.area.linhas, bits: mascaraParaTexto(b.area) } : null };
}

let gravacaoAgendada: ReturnType<typeof setTimeout> | null = null;
function agendarGravacao(): void {
    if (gravacaoAgendada) clearTimeout(gravacaoAgendada);
    gravacaoAgendada = setTimeout(gravarParedesAgora, 1000);
}
/** Grava `dados/paredes.json` já (também ao desligar o servidor e antes do backup). */
export function gravarParedesAgora(): void {
    if (gravacaoAgendada) clearTimeout(gravacaoAgendada);
    gravacaoAgendada = null;
    const saida: Record<string, { paredes: Parede[]; colunas: Coluna[]; luzes: LuzDoMapa[]; area?: { colunas: number; linhas: number; bits: string } }> = {};
    for (const [id, b] of mapas) {
        if (b.paredes.length === 0 && b.colunas.length === 0 && b.luzes.length === 0 && !b.area) continue;
        saida[id] = { paredes: b.paredes, colunas: b.colunas, luzes: b.luzes, ...(b.area && { area: { colunas: b.area.colunas, linhas: b.area.linhas, bits: mascaraParaTexto(b.area) } }) };
    }
    const texto = JSON.stringify(comFormato({ mapas: saida, luzesDosTokens: Object.fromEntries(luzesDosTokens) }));
    naFilaDeArquivos(async () => {
        await mkdir(PASTA_DE_DADOS, { recursive: true });
        const temporario = `${ARQUIVO}.tmp`;
        await writeFile(temporario, texto);
        await rename(temporario, ARQUIVO);
    });
}
/** Lê `dados/paredes.json` ao ligar o servidor (entradas estragadas são ignoradas). */
export async function carregarParedes(): Promise<void> {
    mapas.clear();
    luzesDosTokens.clear();
    ultimoFoco = 0;
    let bruto: unknown;
    try {
        bruto = JSON.parse(await readFile(ARQUIVO, "utf8"));
    } catch (falha) {
        if ((falha as NodeJS.ErrnoException).code !== "ENOENT") console.warn(`paredes.json ignorado: ${falha instanceof Error ? falha.message : "erro"}`);
        return;
    }
    const tokensLidos = bruto && typeof bruto === "object" ? (bruto as { luzesDosTokens?: unknown }).luzesDosTokens : undefined;
    if (tokensLidos && typeof tokensLidos === "object") {
        for (const [id, metros] of Object.entries(tokensLidos as Record<string, unknown>)) {
            const m = limparMetrosDeLuz(metros);
            if (/^\d+$/.test(id) && m) luzesDosTokens.set(Number(id), m);
        }
    }
    const lidos = bruto && typeof bruto === "object" ? (bruto as { mapas?: unknown }).mapas : undefined;
    if (!lidos || typeof lidos !== "object") return;
    for (const [id, v] of Object.entries(lidos as Record<string, unknown>)) {
        if (!(id === "_" || /^[0-9a-f]{16}$/.test(id)) || !v || typeof v !== "object") continue;
        const x = v as { paredes?: unknown; colunas?: unknown; luzes?: unknown; area?: { colunas?: unknown; linhas?: unknown; bits?: unknown } };
        const luzes = (Array.isArray(x.luzes) ? x.luzes : []).slice(0, MAX_LUZES_POR_MAPA).flatMap((l) => {
            const limpa = limparLuz(l);
            return limpa ? [limpa] : [];
        });
        for (const l of luzes) ultimoFoco = Math.max(ultimoFoco, l.id); // (os números novos continuam depois dos que já existem)
        const pilares = (Array.isArray(x.colunas) ? x.colunas : []).slice(0, MAX_COLUNAS_POR_MAPA).flatMap((c) => {
            const limpa = limparColuna(c);
            return limpa ? [limpa] : [];
        });
        const paredes = (Array.isArray(x.paredes) ? x.paredes : []).slice(0, MAX_PAREDES_POR_MAPA).flatMap((p) => {
            const limpa = limparParede(p);
            return limpa ? [limpa] : [];
        });
        const area = x.area ? mascaraDoTexto(x.area.colunas as number, x.area.linhas as number, x.area.bits) : null;
        if (paredes.length > 0 || pilares.length > 0 || luzes.length > 0 || area) mapas.set(id, { paredes, colunas: pilares, area: area && temAlgoPintado(area) ? area : null, luzes });
    }
}
