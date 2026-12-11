// =====================================================================
// VISÃO NO ESCURO (sistema de visão, ETAPA 1: visão noturna sem paredes; 07/12/2026, pedido do dono). Código COMPARTILHADO entre navegador e servidor:
// sem DOM, sem PixiJS, imports com ".ts".
//
// COMO FUNCIONA:
// - O "escuro" é o FOG do mapa (src/fog.ts): onde o mestre revelou, todos veem; onde ainda há fog, é escuro.
// - Um token cuja ficha tem `VISAO_NOTURNA:: 18` (em METROS) enxerga no escuro até essa distância, medida a partir da BORDA do token (um token de 2 × 2 casas enxerga
//   o mesmo alcance a partir de qualquer lado dele). Cada uma dessas "bolhas" é uma FONTE DE VISÃO.
// - Cada JOGADOR vê só o que os tokens DELE veem (os que ele controla: dono ou editor); o MESTRE vê tudo. Quem decide é o SERVIDOR (servidor/visao.ts), que não
//   manda ao jogador as peças que ele não vê; o navegador usa este mesmo código só para DESENHAR o escuro.
// - O que o jogador JÁ VIU fica EXPLORADO: o escuro ali vira um véu transparente (ele conhece o terreno, mas não vê quem está lá agora). O servidor guarda o explorado de
//   cada pessoa em cada mapa (dados/explorado.json).
// - PAREDES e ÁREA VISÍVEL (etapas 3 e 4, 07/12/2026): o mestre desenha PAREDES (segmentos de reta) e pinta a ÁREA VISÍVEL (o chão por onde se anda). A linha de visão
//   de um token até um ponto é cortada por qualquer parede, e, se o mapa tem área, também por sair dela (a BORDA da pintura funciona como parede: numa sala em L, quem
//   está numa ponta não vê o fim do outro braço). Fora da área nada é visto. Sem paredes nem área, a visão é a bolha inteira.
// - Quem calcula é o SERVIDOR, que manda ao jogador a máscara PRONTA (não as paredes: o navegador do jogador não fica sabendo onde há salas escondidas).
// Falta: as luzes (no token e no mapa).
// =====================================================================

import { MAX_CASAS, MAX_METROS_DE_LUZ, METROS_DO_PONTO_MAXIMO, METROS_POR_CASA, PONTA_QUE_BLOQUEIA, RAIO_DO_PONTO_DE_LUZ, RAIO_MINIMO_DO_PONTO_DE_LUZ, TOLERANCIA_DO_CONTORNO } from "./config.ts";
import { contornosDaMascara } from "./contornos.ts";
import { novaMascara, pintarTraco, SUB_FOG, type MascaraDeFog } from "./fog.ts";

/**
 * Uma PAREDE: um segmento de reta, de (x1, y1) a (x2, y2), em casas (com fração). PORTAS e JANELAS (pedido do dono, 08/12/2026) são paredes com `tipo`:
 * - "porta": bloqueia enquanto FECHADA; o mestre abre e fecha (botão direito nela). `aberta` só existe nas portas.
 * - "janela": bloqueia, MENOS para quem está no MESMO TILE que ela (ver `paredesQueBloqueiam`).
 */
export interface Parede {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    tipo?: TipoDeParede;
    aberta?: boolean;
}
export type TipoDeParede = "porta" | "janela";
/** Os GRUPOS para os botões "Limpar" do painel Visão (09/12/2026, pedido do dono): só as paredes COMUNS (sem tipo), só as PORTAS ou só as JANELAS. */
export type GrupoDeParede = "paredes" | "portas" | "janelas";
export const eGrupoDeParede = (v: unknown): v is GrupoDeParede => v === "paredes" || v === "portas" || v === "janelas";
/** A parede pertence ao grupo? (as comuns não têm `tipo`) */
export function paredeDoGrupo(p: Parede, grupo: GrupoDeParede): boolean {
    if (grupo === "portas") return p.tipo === "porta";
    if (grupo === "janelas") return p.tipo === "janela";
    return p.tipo === undefined;
}
/** Uma COLUNA (pilar, pedra, árvore...): um círculo (ou elipse) ou um retângulo, com o centro e as METADES da largura e da altura, em casas. Bloqueia a visão como uma parede. */
export interface Coluna {
    x: number;
    y: number;
    rx: number;
    ry: number;
    forma: "circulo" | "quadrado";
}
/** O que BLOQUEIA a visão num mapa: as paredes, as colunas e a área visível (null, ou sem nada pintado = sem área: vale o mapa todo). */
export interface BloqueioDeVisao {
    paredes: readonly Parede[];
    colunas?: readonly Coluna[];
    area: MascaraDeFog | null;
}
/** O ponto (x, y) está DENTRO da coluna? */
export function dentroDaColuna(x: number, y: number, c: Coluna): boolean {
    if (c.forma === "quadrado") return Math.abs(x - c.x) <= c.rx && Math.abs(y - c.y) <= c.ry;
    return ((x - c.x) / c.rx) ** 2 + ((y - c.y) / c.ry) ** 2 <= 1;
}
/** O segmento (a → b) passa POR DENTRO da coluna? (retângulo: o teste das "faixas"; elipse: a conta vira a de um círculo de raio 1, esticando os eixos) */
function cruzaColuna(ax: number, ay: number, bx: number, by: number, c: Coluna): boolean {
    if (c.forma === "quadrado") {
        let t0 = 0;
        let t1 = 1;
        for (const [p, d, min, max] of [[ax, bx - ax, c.x - c.rx, c.x + c.rx], [ay, by - ay, c.y - c.ry, c.y + c.ry]] as const) {
            if (d === 0) {
                if (p < min || p > max) return false;
                continue;
            }
            let ta = (min - p) / d;
            let tb = (max - p) / d;
            if (ta > tb) [ta, tb] = [tb, ta];
            t0 = Math.max(t0, ta);
            t1 = Math.min(t1, tb);
            if (t0 > t1) return false;
        }
        return true;
    }
    const px = (ax - c.x) / c.rx;
    const py = (ay - c.y) / c.ry;
    const dx = (bx - ax) / c.rx;
    const dy = (by - ay) / c.ry;
    const d2 = dx * dx + dy * dy;
    const t = d2 === 0 ? 0 : Math.max(0, Math.min(1, -(px * dx + py * dy) / d2)); // (o ponto do segmento mais perto do centro)
    return (px + t * dx) ** 2 + (py + t * dy) ** 2 < 1;
}

/** Uma FONTE DE VISÃO: o centro (em casas, com fração) e o alcance (em casas, já com a metade do tamanho do token). */
export interface FonteDeVisao {
    x: number;
    y: number;
    raio: number;
    /** O LADO do token (em casas) que enxerga daqui; sem ele (um foco de luz), um ponto. Decide se ele está "em cima ou do lado" de uma janela. */
    lado?: number;
    /**
     * Só VISÃO NO ESCURO, sem luz (10/12/2026, pedido do dono): o que só esta fonte mostra aparece em TONS DE CINZA para o jogador (como na regra do D&D: no escuro,
     * a visão no escuro não distingue cores). Não muda O QUE se vê (a máscara ignora esta marca); só como o navegador pinta. Sem a marca: luz (colorido).
     */
    escuro?: boolean;
}

/**
 * As paredes que BLOQUEIAM a visão da fonte `f` (portas e janelas, 08/12/2026), já ALONGADAS para a conta da visão:
 *  - a PORTA ABERTA não bloqueia;
 *  - a JANELA não bloqueia quem está NO MESMO TILE que ela (2ª rodada, pedido do dono, 08/12/2026: antes valia também a casa vizinha): o bloco do token e a janela
 *    dividem um TRECHO (passar por dentro da casa, ou correr pela beira dela: a janela na linha entre duas casas é das duas). Encostar só pela QUINA não vale;
 *  - tudo o que bloqueia fica `PONTA_QUE_BLOQUEIA` mais comprido nas duas pontas (pedido do dono, 08/12/2026: "a visão deve ser impedida da ponta da bolinha
 *    até a outra ponta, sem margem"): a BOLINHA da ponta também tapa, e onde duas linhas quase se encontram (uma porta e uma janela desenhadas em separado) a
 *    fresta entre elas fica fechada.
 */
export function paredesQueBloqueiam(paredes: readonly Parede[], f: FonteDeVisao): Parede[] {
    const saida: Parede[] = [];
    for (const p of paredes) {
        if (p.tipo === "porta" && p.aberta) continue;
        if (p.tipo === "janela" && noMesmoTile(p, f.x, f.y, (f.lado ?? 0) / 2)) continue;
        saida.push(alongar(p, PONTA_QUE_BLOQUEIA));
    }
    return saida;
}
/** A parede com as duas pontas esticadas `quanto` casas para fora (na mesma reta). */
function alongar(p: Parede, quanto: number): Parede {
    const dx = p.x2 - p.x1;
    const dy = p.y2 - p.y1;
    const n = Math.hypot(dx, dy);
    if (n === 0) return p;
    const ex = (dx / n) * quanto;
    const ey = (dy / n) * quanto;
    return { ...p, x1: p.x1 - ex, y1: p.y1 - ey, x2: p.x2 + ex, y2: p.y2 + ey };
}
/**
 * A janela e o bloco quadrado de centro (cx, cy) e metade do lado `meio` (o token) dividem um TRECHO de comprimento (a beira do bloco conta; só a quina, não)?
 * É a conta das "faixas" (Liang-Barsky): o pedaço do segmento que fica dentro do bloco, nos dois eixos.
 */
function noMesmoTile(p: Parede, cx: number, cy: number, meio: number): boolean {
    if (meio <= 0) return false; // (um foco de luz é um ponto: não está "em" janela nenhuma)
    const m = meio + 1e-6;
    let t0 = 0;
    let t1 = 1;
    for (const [a, d, min, max] of [[p.x1, p.x2 - p.x1, cx - m, cx + m], [p.y1, p.y2 - p.y1, cy - m, cy + m]] as const) {
        if (d === 0) {
            if (a < min || a > max) return false;
            continue;
        }
        let ta = (min - a) / d;
        let tb = (max - a) / d;
        if (ta > tb) [ta, tb] = [tb, ta];
        t0 = Math.max(t0, ta);
        t1 = Math.min(t1, tb);
        if (t0 > t1) return false;
    }
    return (t1 - t0) * Math.hypot(p.x2 - p.x1, p.y2 - p.y1) > 0.01;
}
/** A PORTA mais perto do ponto (x, y), a menos de `tolerancia` casas: o índice dela em `paredes` (-1 = nenhuma). */
export function portaPerto(paredes: readonly Parede[], x: number, y: number, tolerancia: number): number {
    let melhor = -1;
    let menor = tolerancia;
    paredes.forEach((p, i) => {
        if (p.tipo !== "porta") return;
        const d = distanciaAParede(x, y, p);
        if (d <= menor) {
            menor = d;
            melhor = i;
        }
    });
    return melhor;
}

/**
 * Um FOCO DE LUZ no mapa (fogueira, tocha na parede, uma luz que o jogador carrega...): o número dele, QUEM o criou (o id da conta; só ele e o mestre o arrastam e mudam),
 * o ponto, em casas, e o alcance em metros. O mestre e os jogadores criam (pedido do dono, 07/12/2026); dá visão a TODOS os jogadores do mapa (com as paredes cortando).
 */
export interface LuzDoMapa {
    id: number;
    dono: string;
    x: number;
    y: number;
    metros: number;
}
/** O ponto e o alcance de um foco novo (o que vem num pedido: o servidor dá o número e o dono). */
export type PontoDeLuz = Pick<LuzDoMapa, "x" | "y" | "metros">;
/** A fonte de visão de uma luz do mapa (o alcance conta do ponto dela). */
export const fonteDaLuz = (l: PontoDeLuz): FonteDeVisao => ({ x: l.x, y: l.y, raio: Math.round((l.metros / METROS_POR_CASA) * 100) / 100 });
/** Confere o ponto e o alcance de uma luz que veio de fora (ponto dentro do tabuleiro máximo, alcance entre 0,5 m e o máximo). null = estragado. */
export function limparPontoDeLuz(bruto: unknown): PontoDeLuz | null {
    if (!bruto || typeof bruto !== "object") return null;
    const b = bruto as Record<string, unknown>;
    const n = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 100) / 100 : null);
    const x = n(b.x, 0, MAX_CASAS);
    const y = n(b.y, 0, MAX_CASAS);
    const metros = n(b.metros, 0.5, MAX_METROS_DE_LUZ);
    return x === null || y === null || metros === null ? null : { x, y, metros };
}
/** Confere um foco inteiro (com número e dono: o que vem do arquivo ou do servidor). null = estragado. */
export function limparLuz(bruto: unknown): LuzDoMapa | null {
    const ponto = limparPontoDeLuz(bruto);
    if (!ponto) return null;
    const b = bruto as Record<string, unknown>;
    if (!Number.isSafeInteger(b.id) || (b.id as number) < 1 || typeof b.dono !== "string" || b.dono.length === 0 || b.dono.length > 100) return null;
    return { id: b.id as number, dono: b.dono, ...ponto };
}
/** O raio (em casas) do CÍRCULO de um foco de `metros` de alcance: cresce com o alcance, do mínimo até o máximo (em METROS_DO_PONTO_MAXIMO). */
export const raioDoPontoDeLuz = (metros: number): number =>
    RAIO_MINIMO_DO_PONTO_DE_LUZ + (RAIO_DO_PONTO_DE_LUZ - RAIO_MINIMO_DO_PONTO_DE_LUZ) * Math.min(1, Math.max(0, metros) / METROS_DO_PONTO_MAXIMO);
/** As luzes que sobram depois de a borracha passar em (x, y): sai a luz cujo CÍRCULO está a menos de `tolerancia` do clique. */
export const luzesSemAsDoPonto = (luzes: readonly LuzDoMapa[], x: number, y: number, tolerancia: number): LuzDoMapa[] =>
    luzes.filter((l) => Math.hypot(l.x - x, l.y - y) > raioDoPontoDeLuz(l.metros) + tolerancia);
/** Confere o alcance da LUZ DE UM TOKEN (em metros): 0 = apagada; até MAX_METROS_DE_LUZ. null = valor estragado. */
export const limparMetrosDeLuz = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_METROS_DE_LUZ ? Math.round(v * 100) / 100 : null);

/** A fonte de visão de um token com `metros` de visão no escuro (null = não enxerga no escuro). O alcance conta a partir da borda do token. */
export function fonteDoToken(token: { col: number; row: number; size: number }, metros: number): FonteDeVisao | null {
    if (!(metros > 0)) return null;
    const arred = (v: number): number => Math.round(v * 100) / 100;
    return { x: arred(token.col + token.size / 2), y: arred(token.row + token.size / 2), raio: arred(metros / METROS_POR_CASA + token.size / 2), lado: token.size };
}

/** O pontinho (px, py) da máscara está ligado? (o mesmo arranjo de src/fog.ts: linha a linha, SUB_FOG pontinhos por lado de casa) */
function bitEm(m: MascaraDeFog, px: number, py: number): boolean {
    const i = py * m.colunas * SUB_FOG + px;
    return (m.bits[i >> 3] & (1 << (i & 7))) !== 0;
}
function ligarBit(m: MascaraDeFog, px: number, py: number): void {
    const i = py * m.colunas * SUB_FOG + px;
    m.bits[i >> 3] |= 1 << (i & 7);
}
/** A máscara tem ALGUM pontinho ligado? (a área visível só vale se o mestre pintou alguma coisa) */
export function temAlgoPintado(m: MascaraDeFog): boolean {
    const total = m.colunas * SUB_FOG * m.linhas * SUB_FOG;
    const bytesCheios = total >> 3;
    for (let i = 0; i < bytesCheios; i++) if (m.bits[i] !== 0) return true;
    for (let i = bytesCheios * 8; i < total; i++) if ((m.bits[i >> 3] & (1 << (i & 7))) !== 0) return true;
    return false;
}
/** De que lado da reta (a → b) está o ponto p: >0 de um, <0 do outro, 0 em cima. */
const lado = (ax: number, ay: number, bx: number, by: number, px: number, py: number): number => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
/** O segmento (a → b) CRUZA a parede? (cada um tem as pontas de lados opostos do outro; encostar ou correr junto não conta) */
function cruza(ax: number, ay: number, bx: number, by: number, p: Parede): boolean {
    const d1 = lado(p.x1, p.y1, p.x2, p.y2, ax, ay);
    const d2 = lado(p.x1, p.y1, p.x2, p.y2, bx, by);
    if ((d1 > 0 && d2 > 0) || (d1 < 0 && d2 < 0) || d1 === 0 || d2 === 0) return false;
    const d3 = lado(ax, ay, bx, by, p.x1, p.y1);
    const d4 = lado(ax, ay, bx, by, p.x2, p.y2);
    // A linha que passa EXATAMENTE por uma ponta da parede também é cortada (pedido do dono, 07/12/2026: nos NÓS, onde duas paredes se encontram, a visão vazava, porque
    // nenhuma das duas contava a ponta). Só a linha deitada SOBRE a parede (as duas pontas nela) não conta.
    if (d3 === 0 && d4 === 0) return false;
    return (d3 >= 0 && d4 <= 0) || (d3 <= 0 && d4 >= 0);
}
/** A menor distância do ponto (x, y) ao segmento da parede, em casas. */
export function distanciaAParede(x: number, y: number, p: Parede): number {
    const dx = p.x2 - p.x1;
    const dy = p.y2 - p.y1;
    const comprimento2 = dx * dx + dy * dy;
    const t = comprimento2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - p.x1) * dx + (y - p.y1) * dy) / comprimento2));
    return Math.hypot(x - (p.x1 + t * dx), y - (p.y1 + t * dy));
}
/** Perto do token a linha de visão não é conferida contra a ÁREA (em casas): o mestre pinta a área à mão, e um token encostado na borda não pode ficar cego por um pontinho. */
const FOLGA_DA_AREA = 0.35;

/**
 * A LINHA DE VISÃO de (fx, fy) até (tx, ty) está livre? Nenhuma parede a corta e, com área, ela não sai da área no caminho (conferido a cada pontinho do caminho;
 * a cada meio pontinho ficava 3 vezes mais lento e não mudava o resultado com uma área pintada a pincel).
 */
function linhaLivre(fx: number, fy: number, tx: number, ty: number, paredes: readonly Parede[], colunas: readonly Coluna[], area: MascaraDeFog | null): boolean {
    for (const p of paredes) if (cruza(fx, fy, tx, ty, p)) return false;
    for (const c of colunas) if (cruzaColuna(fx, fy, tx, ty, c)) return false;
    if (!area) return true;
    const distancia = Math.hypot(tx - fx, ty - fy);
    const passos = Math.ceil(distancia * SUB_FOG);
    const largura = area.colunas * SUB_FOG;
    const altura = area.linhas * SUB_FOG;
    for (let i = 1; i < passos; i++) {
        const t = i / passos;
        if (t * distancia < FOLGA_DA_AREA) continue;
        const px = Math.floor((fx + (tx - fx) * t) * SUB_FOG);
        const py = Math.floor((fy + (ty - fy) * t) * SUB_FOG);
        if (px < 0 || py < 0 || px >= largura || py >= altura || !bitEm(area, px, py)) return false;
    }
    return true;
}

/**
 * A MÁSCARA DE VISÃO de um mapa de `colunas` × `linhas`: o mesmo formato da máscara do fog (SUB_FOG pontinhos por lado de casa), mas aqui 1 = VÊ. É a união das bolhas
 * das fontes. Com `bloqueio` (paredes e/ou área visível), cada pontinho da bolha só entra se a LINHA DE VISÃO do centro da fonte até ele estiver livre.
 */
export function mascaraDeVisao(colunas: number, linhas: number, fontes: readonly FonteDeVisao[], bloqueio?: BloqueioDeVisao | null): MascaraDeFog {
    const m = novaMascara(colunas, linhas, false);
    const area = bloqueio?.area && bloqueio.area.colunas === m.colunas && bloqueio.area.linhas === m.linhas && temAlgoPintado(bloqueio.area) ? bloqueio.area : null;
    const paredes = bloqueio?.paredes ?? [];
    const pilares = bloqueio?.colunas ?? []; // (as COLUNAS de pedra; "colunas" aqui já é o número de colunas do tabuleiro)
    const largura = m.colunas * SUB_FOG;
    const altura = m.linhas * SUB_FOG;
    for (const f of fontes) {
        if (!area && paredes.length === 0 && pilares.length === 0) {
            pintarTraco(m, { x: f.x, y: f.y, raio: f.raio, cobrir: true }); // ("cobrir" = pôr 1 nos pontinhos: aqui, 1 = vê)
            continue;
        }
        const perto = paredesQueBloqueiam(paredes, f).filter((p) => distanciaAParede(f.x, f.y, p) <= f.raio); // (só as que bloqueiam ESTA fonte e que a bolha alcança)
        // (só as colunas que a bolha alcança; uma coluna em cima do próprio token não o cega: ela é ignorada para ele)
        const colunasPerto = pilares.filter((c) => Math.hypot(c.x - f.x, c.y - f.y) <= f.raio + Math.max(c.rx, c.ry) && !dentroDaColuna(f.x, f.y, c));
        const raio2 = f.raio * f.raio;
        const x0 = Math.max(0, Math.floor((f.x - f.raio) * SUB_FOG));
        const x1 = Math.min(largura - 1, Math.ceil((f.x + f.raio) * SUB_FOG));
        const y0 = Math.max(0, Math.floor((f.y - f.raio) * SUB_FOG));
        const y1 = Math.min(altura - 1, Math.ceil((f.y + f.raio) * SUB_FOG));
        // 1ª PASSADA: uma LINHA DE VISÃO por BLOCO de 2 × 2 pontinhos (a cada 1/4 de casa), até o centro do bloco: 4 vezes menos linhas que uma por pontinho (com paredes
        // e área, de ~21 ms para ~8 ms numa bolha de 18 m). Guarda o resultado de cada bloco: 1 = vê, 0 = não vê, -1 = nenhum pontinho do bloco precisou.
        const bx0 = x0 - (x0 % 2);
        const by0 = y0 - (y0 % 2);
        const blocosX = Math.floor((x1 - bx0) / 2) + 1;
        const blocosY = Math.floor((y1 - by0) / 2) + 1;
        const blocos = new Int8Array(blocosX * blocosY).fill(-1);
        /** O pontinho entra na conta? (dentro da bolha e, com área, dentro da área visível) */
        const conta = (px: number, py: number): boolean =>
            ((px + 0.5) / SUB_FOG - f.x) ** 2 + ((py + 0.5) / SUB_FOG - f.y) ** 2 <= raio2 && (!area || bitEm(area, px, py)); // (a conta ao quadrado evita a raiz)
        for (let j = 0; j < blocosY; j++) {
            for (let i = 0; i < blocosX; i++) {
                const bx = bx0 + 2 * i;
                const by = by0 + 2 * j;
                let precisa = false;
                for (let py = by; py <= Math.min(by + 1, altura - 1) && !precisa; py++) for (let px = bx; px <= Math.min(bx + 1, largura - 1); px++) if (conta(px, py)) precisa = true;
                if (precisa) blocos[j * blocosX + i] = linhaLivre(f.x, f.y, (bx + 1) / SUB_FOG, (by + 1) / SUB_FOG, perto, colunasPerto, area) ? 1 : 0;
            }
        }
        // 2ª PASSADA: liga os pontinhos. Na BORDA da sombra (um bloco vizinho deu o contrário), a linha é traçada até o PRÓPRIO pontinho: o degrau da borda cai de
        // 1/4 para 1/8 de casa (pedido do dono, 08/12/2026: sombras menos "quadradas"; o desenho ainda alisa a borda, ver tabuleiro/suavizarFog.ts).
        const blocoEm = (i: number, j: number): number => (i < 0 || j < 0 || i >= blocosX || j >= blocosY ? -1 : blocos[j * blocosX + i]);
        for (let j = 0; j < blocosY; j++) {
            for (let i = 0; i < blocosX; i++) {
                const meu = blocos[j * blocosX + i];
                if (meu === -1) continue;
                const outro = 1 - meu;
                const naBorda = blocoEm(i - 1, j) === outro || blocoEm(i + 1, j) === outro || blocoEm(i, j - 1) === outro || blocoEm(i, j + 1) === outro;
                const bx = bx0 + 2 * i;
                const by = by0 + 2 * j;
                for (let py = by; py <= Math.min(by + 1, altura - 1); py++) {
                    for (let px = bx; px <= Math.min(bx + 1, largura - 1); px++) {
                        if (!conta(px, py) || bitEm(m, px, py)) continue; // (fora da conta, ou outra fonte já vê este pontinho)
                        const livre = naBorda ? linhaLivre(f.x, f.y, (px + 0.5) / SUB_FOG, (py + 0.5) / SUB_FOG, perto, colunasPerto, area) : meu === 1;
                        if (livre) ligarBit(m, px, py);
                    }
                }
            }
        }
    }
    return m;
}

// ---------------------------------------------------------------------
// O POLÍGONO DE VISÃO (pedido do dono, 08/12/2026: "quero a sombra completamente reta"). A MÁSCARA acima (pontinhos de 1/8 de casa) continua decidindo o que se vê;
// o polígono só serve para DESENHAR a borda da luz reta e nítida. Ele sai de RAIOS a partir do centro da fonte: cada raio para na primeira parede ou coluna, ou onde
// sai da área visível (a beira dela, já em linhas retas), ou no alcance. Além dos raios a cada fração de grau, há raios logo antes e logo depois de cada PONTA de parede e de cada TANGENTE de coluna
// redonda: é deles que sai a borda da sombra, exatamente na reta certa. O servidor manda o polígono junto da máscara; ele só mostra o que a máscara já mostra.
// ---------------------------------------------------------------------

/** O raio que sai de (px, py) na direção (dx, dy) (de tamanho 1) bate no segmento (a → b)? Devolve a distância (em casas) ou Infinity. */
function raioNoSegmento(px: number, py: number, dx: number, dy: number, ax: number, ay: number, bx: number, by: number): number {
    const ex = bx - ax;
    const ey = by - ay;
    const denominador = dx * ey - dy * ex;
    if (Math.abs(denominador) < 1e-12) return Infinity; // (paralelos)
    const qx = ax - px;
    const qy = ay - py;
    const t = (qx * ey - qy * ex) / denominador; // (a distância ao longo do raio)
    const u = (qx * dy - qy * dx) / denominador; // (onde, no segmento: 0 = a, 1 = b)
    return t > 1e-9 && u >= -1e-9 && u <= 1 + 1e-9 ? t : Infinity;
}
/** O raio bate na coluna REDONDA (elipse)? A conta vira a de um círculo de raio 1, esticando os eixos. Devolve a distância ou Infinity. */
function raioNaElipse(px: number, py: number, dx: number, dy: number, c: Coluna): number {
    const ox = (px - c.x) / c.rx;
    const oy = (py - c.y) / c.ry;
    const vx = dx / c.rx;
    const vy = dy / c.ry;
    const a = vx * vx + vy * vy;
    const b = 2 * (ox * vx + oy * vy);
    const k = ox * ox + oy * oy - 1;
    const delta = b * b - 4 * a * k;
    if (delta < 0) return Infinity;
    const t = (-b - Math.sqrt(delta)) / (2 * a);
    return t > 1e-9 ? t : Infinity;
}

/** Os laços já calculados (as últimas áreas vistas): a chave é o tamanho e um resumo dos bits, então uma área pintada no lugar (o mesmo objeto) também é refeita. */
const CACHE_DE_LACOS = new Map<string, number[][]>();
const MAX_CACHE_DE_LACOS = 8;
/**
 * Os LAÇOS da beira da área visível (em CASAS): `contornosDaMascara` no mapa inteiro com TOLERANCIA_DO_CONTORNO, exatamente como a borda que o mestre vê
 * (tabuleiro/paredes.ts). Guardados num cache: a conta só é refeita quando a área muda.
 */
function lacosDaArea(area: MascaraDeFog): number[][] {
    let resumo = 2166136261; // (FNV-1a dos bytes: barato perto do contorno)
    for (let i = 0; i < area.bits.length; i++) resumo = Math.imul(resumo ^ area.bits[i], 16777619);
    const chave = `${area.colunas}x${area.linhas}:${area.bits.length}:${resumo >>> 0}`;
    const pronto = CACHE_DE_LACOS.get(chave);
    if (pronto) return pronto;
    const w = area.colunas * SUB_FOG;
    const h = area.linhas * SUB_FOG;
    const lacos = contornosDaMascara((x, y) => bitEm(area, x, y), w, h, TOLERANCIA_DO_CONTORNO).map((laco) => laco.map((v) => v / SUB_FOG));
    if (CACHE_DE_LACOS.size >= MAX_CACHE_DE_LACOS) CACHE_DE_LACOS.delete(CACHE_DE_LACOS.keys().next().value as string);
    CACHE_DE_LACOS.set(chave, lacos);
    return lacos;
}

/**
 * O POLÍGONO DE VISÃO de uma fonte (ver acima), como uma lista plana [x0, y0, x1, y1, ...] em casas (arredondada a 0,01). `colunas` × `linhas` = o tamanho do
 * tabuleiro (para a área visível, que tem esse tamanho).
 */
export function poligonoDeVisao(f: FonteDeVisao, colunas: number, linhas: number, bloqueio?: BloqueioDeVisao | null): number[] {
    const area =
        bloqueio?.area && bloqueio.area.colunas === Math.round(colunas) && bloqueio.area.linhas === Math.round(linhas) && temAlgoPintado(bloqueio.area) ? bloqueio.area : null;
    // Os SEGMENTOS que param os raios: as paredes ao alcance e os lados das colunas quadradas; e as colunas redondas (conta própria).
    const segmentos: number[][] = [];
    for (const p of paredesQueBloqueiam(bloqueio?.paredes ?? [], f)) if (distanciaAParede(f.x, f.y, p) <= f.raio) segmentos.push([p.x1, p.y1, p.x2, p.y2]);
    const redondas: Coluna[] = [];
    const angulosExtras: number[] = [];
    for (const c of bloqueio?.colunas ?? []) {
        if (Math.hypot(c.x - f.x, c.y - f.y) > f.raio + Math.max(c.rx, c.ry) || dentroDaColuna(f.x, f.y, c)) continue; // (fora do alcance, ou o token está nela)
        if (c.forma === "quadrado") {
            const [x0, x1, y0, y1] = [c.x - c.rx, c.x + c.rx, c.y - c.ry, c.y + c.ry];
            segmentos.push([x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]);
            continue;
        }
        redondas.push(c);
        // As duas TANGENTES (de onde sai a borda da sombra): no círculo de raio 1 (eixos esticados), os pontos de tangência ficam a ±acos(1/d) da direção da fonte.
        const ox = (f.x - c.x) / c.rx;
        const oy = (f.y - c.y) / c.ry;
        const d = Math.hypot(ox, oy);
        if (d <= 1) continue;
        const base = Math.atan2(oy, ox);
        const abertura = Math.acos(1 / d);
        for (const fi of [base + abertura, base - abertura]) angulosExtras.push(Math.atan2(c.y + c.ry * Math.sin(fi) - f.y, c.x + c.rx * Math.cos(fi) - f.x));
    }
    for (const [ax, ay, bx, by] of segmentos) angulosExtras.push(Math.atan2(ay - f.y, ax - f.x), Math.atan2(by - f.y, bx - f.x));

    // A BEIRA DA ÁREA VISÍVEL como PAREDES RETAS (pedido do dono, 11/12/2026: "a visão na parede é serrada; quero exatamente como a borda aparece"). Antes cada raio
    // andava pelos pontinhos da área (1/8 de casa) até sair dela, e a borda da luz copiava a ESCADINHA da grade. Agora a beira vira LAÇOS de linhas, com a MESMA conta
    // e a MESMA entrada da borda azul que o mestre vê (o mapa inteiro, `lacosDaArea`; tabuleiro/paredes.ts), e os raios param neles como numa parede.
    const segmentosDaArea: number[][] = [];
    if (area) {
        for (const laco of lacosDaArea(area)) {
            for (let i = 0; i < laco.length; i += 2) {
                const j = (i + 2) % laco.length; // (o laço é fechado: o último ponto liga no primeiro)
                const seg = [laco[i], laco[i + 1], laco[j], laco[j + 1]];
                if (distanciaAParede(f.x, f.y, { x1: seg[0], y1: seg[1], x2: seg[2], y2: seg[3] }) > f.raio) continue; // (fora do alcance)
                segmentosDaArea.push(seg);
                angulosExtras.push(Math.atan2(seg[1] - f.y, seg[0] - f.x)); // (de cada canto da beira sai a borda de uma sombra; o outro canto é o início do lado seguinte)
            }
        }
    }

    // Os ÂNGULOS: um a cada ~0,08 casa na beira do alcance (entre 96 e 720 raios) e, de cada ângulo especial, um pouquinho antes e um pouquinho depois.
    const quantos = Math.min(720, Math.max(96, Math.ceil((2 * Math.PI * f.raio) / 0.08)));
    const angulos: number[] = [];
    for (let i = 0; i < quantos; i++) angulos.push(-Math.PI + (2 * Math.PI * i) / quantos);
    const DESVIO = 1e-4;
    for (const a of angulosExtras) angulos.push(a - DESVIO, a + DESVIO);
    angulos.sort((a, b) => a - b);

    const largura = (area?.colunas ?? 0) * SUB_FOG;
    const altura = (area?.linhas ?? 0) * SUB_FOG;
    /** O ponto (em casas) está DENTRO da área visível? */
    const naArea = (x: number, y: number): boolean => {
        const px = Math.floor(x * SUB_FOG);
        const py = Math.floor(y * SUB_FOG);
        return px >= 0 && py >= 0 && px < largura && py < altura && bitEm(area as MascaraDeFog, px, py);
    };
    const pontos: number[] = [];
    for (const a of angulos) {
        const dx = Math.cos(a);
        const dy = Math.sin(a);
        let t = f.raio;
        for (const [ax, ay, bx, by] of segmentos) t = Math.min(t, raioNoSegmento(f.x, f.y, dx, dy, ax, ay, bx, by));
        for (const c of redondas) t = Math.min(t, raioNaElipse(f.x, f.y, dx, dy, c));
        if (area && FOLGA_DA_AREA < t) {
            // A ÁREA: perto da fonte (a FOLGA, como na máscara) ela não conta. Se o raio já começa FORA da área depois da folga, ele para ali; senão, para na
            // primeira linha da beira que cruzar (as que cruzam dentro da folga não contam).
            if (!naArea(f.x + dx * FOLGA_DA_AREA, f.y + dy * FOLGA_DA_AREA)) t = FOLGA_DA_AREA;
            else {
                for (const [ax, ay, bx, by] of segmentosDaArea) {
                    const d = raioNoSegmento(f.x, f.y, dx, dy, ax, ay, bx, by);
                    if (d > FOLGA_DA_AREA && d < t) t = d;
                }
            }
        }
        const x = Math.round((f.x + dx * t) * 100) / 100;
        const y = Math.round((f.y + dy * t) * 100) / 100;
        // (um ponto na MESMA reta dos dois anteriores não muda o polígono: sai, para a mensagem ficar menor)
        const n = pontos.length;
        if (n >= 4) {
            const [x1, y1, x2, y2] = [pontos[n - 4], pontos[n - 3], pontos[n - 2], pontos[n - 1]];
            if (Math.abs((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)) < 1e-4) {
                pontos[n - 2] = x;
                pontos[n - 1] = y;
                continue;
            }
        }
        pontos.push(x, y);
    }
    return pontos;
}
/** Confere os polígonos de visão que vieram da rede: no máximo `MAX_POLIGONOS` listas de números finitos, cada uma com pares (x, y) e um tamanho razoável. */
const MAX_POLIGONOS = 300;
const MAX_NUMEROS_DO_POLIGONO = 8000;
export function limparPoligonos(bruto: unknown): number[][] {
    if (!Array.isArray(bruto)) return [];
    const saida: number[][] = [];
    for (const p of bruto.slice(0, MAX_POLIGONOS)) {
        if (!Array.isArray(p) || p.length < 6 || p.length % 2 !== 0 || p.length > MAX_NUMEROS_DO_POLIGONO) continue;
        if (p.every((v) => typeof v === "number" && Number.isFinite(v))) saida.push(p as number[]);
    }
    return saida;
}

/** Confere a lista `escuro` que veio da rede (as POSIÇÕES, em `poligonos`, dos polígonos só de visão no escuro: tons de cinza): inteiros de 0 a `quantos` − 1, sem repetir. */
export function limparIndicesDoEscuro(bruto: unknown, quantos: number): number[] {
    if (!Array.isArray(bruto)) return [];
    return [...new Set(bruto.filter((i): i is number => Number.isInteger(i) && i >= 0 && i < quantos))];
}

/** Confere uma parede que veio de fora: números finitos dentro do tabuleiro máximo, arredondados a 0,01, com algum comprimento. null = estragada. */
export function limparParede(bruto: unknown): Parede | null {
    if (!bruto || typeof bruto !== "object") return null;
    const b = bruto as Record<string, unknown>;
    const n = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= MAX_CASAS ? Math.round(v * 100) / 100 : null);
    const x1 = n(b.x1);
    const y1 = n(b.y1);
    const x2 = n(b.x2);
    const y2 = n(b.y2);
    if (x1 === null || y1 === null || x2 === null || y2 === null || (x1 === x2 && y1 === y2)) return null;
    if (b.tipo === "porta") return { x1, y1, x2, y2, tipo: "porta", aberta: b.aberta === true };
    if (b.tipo === "janela") return { x1, y1, x2, y2, tipo: "janela" };
    return { x1, y1, x2, y2 };
}
/** Confere uma coluna que veio de fora: centro dentro do tabuleiro máximo, metades entre 0,1 e 20 casas, forma conhecida. null = estragada. */
export function limparColuna(bruto: unknown): Coluna | null {
    if (!bruto || typeof bruto !== "object") return null;
    const b = bruto as Record<string, unknown>;
    const n = (v: unknown, min: number, max: number): number | null => (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max ? Math.round(v * 100) / 100 : null);
    const x = n(b.x, 0, MAX_CASAS);
    const y = n(b.y, 0, MAX_CASAS);
    const rx = n(b.rx, 0.1, 20);
    const ry = n(b.ry, 0.1, 20);
    if (x === null || y === null || rx === null || ry === null || (b.forma !== "circulo" && b.forma !== "quadrado")) return null;
    return { x, y, rx, ry, forma: b.forma };
}
/** As colunas que sobram depois de apagar as que estão no ponto (x, y) ou a menos de `tolerancia` casas dele (a borracha de colunas). */
export const colunasSemAsDoPonto = (colunas: readonly Coluna[], x: number, y: number, tolerancia: number): Coluna[] =>
    colunas.filter((c) => !dentroDaColuna(x, y, { ...c, rx: c.rx + tolerancia, ry: c.ry + tolerancia }));

/** As paredes de uma LINHA de pontos (cada par seguido vira uma parede). Pontos estragados descartam a parede deles. */
export function paredesDaLinha(pontos: unknown, maximo: number, tipo?: TipoDeParede): Parede[] {
    if (!Array.isArray(pontos)) return [];
    const saida: Parede[] = [];
    for (let i = 1; i < pontos.length && saida.length < maximo; i++) {
        const a = pontos[i - 1] as { x?: unknown; y?: unknown } | null;
        const b = pontos[i] as { x?: unknown; y?: unknown } | null;
        const p = limparParede({ x1: a?.x, y1: a?.y, x2: b?.x, y2: b?.y, tipo }); // (a porta nasce FECHADA)
        if (p) saida.push(p);
    }
    return saida;
}
/** As paredes que sobram depois de apagar as que passam a menos de `tolerancia` casas do ponto (x, y) (a borracha de paredes). */
export const paredesSemAsDePerto = (paredes: readonly Parede[], x: number, y: number, tolerancia: number): Parede[] =>
    paredes.filter((p) => distanciaAParede(x, y, p) > tolerancia);

/** O ponto (em casas) está DENTRO da visão? Fora do tabuleiro: não. */
export function vistoEm(m: MascaraDeFog, col: number, row: number): boolean {
    const px = Math.floor(col * SUB_FOG);
    const py = Math.floor(row * SUB_FOG);
    if (px < 0 || py < 0 || px >= m.colunas * SUB_FOG || py >= m.linhas * SUB_FOG) return false;
    const i = py * m.colunas * SUB_FOG + px;
    return (m.bits[i >> 3] & (1 << (i & 7))) !== 0;
}

/** Junta a visão de agora ao EXPLORADO (o que já foi visto fica para sempre). As duas máscaras têm o mesmo tamanho. Devolve true se o explorado cresceu. */
export function somarAoExplorado(explorado: MascaraDeFog, visao: MascaraDeFog): boolean {
    if (explorado.bits.length !== visao.bits.length) return false;
    let cresceu = false;
    for (let i = 0; i < explorado.bits.length; i++) {
        const novo = explorado.bits[i] | visao.bits[i];
        if (novo !== explorado.bits[i]) {
            explorado.bits[i] = novo;
            cresceu = true;
        }
    }
    return cresceu;
}

/** Confere uma lista de fontes que veio da rede (o navegador recebe do servidor): números finitos e alcance positivo. Itens estragados são descartados. */
export function limparFontes(bruto: unknown): FonteDeVisao[] {
    if (!Array.isArray(bruto)) return [];
    const n = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
    return bruto.flatMap((f) => (f && typeof f === "object" && n(f.x) && n(f.y) && n(f.raio) && f.raio > 0 ? [{ x: f.x, y: f.y, raio: f.raio }] : []));
}
