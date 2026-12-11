// =====================================================================
// A CURVA SUAVE DAS PAREDES (pedido do dono, 10/12/2026: "as paredes ainda não são smooth"). No encaixe de linha "Curva" do painel Visão, os pontos clicados
// não viram paredes retas uma a uma: quando a linha termina, eles viram UMA CURVA SUAVE que passa exatamente por cada ponto, cortada em pedacinhos curtos.
// Cada pedacinho é uma parede comum: a curva que se vê é a mesma que corta a visão (o servidor e a conta da visão não mudam).
//
// A conta é a curva de CATMULL-ROM "centrípeta" (a variante que não faz laços nem pontas quando os pontos estão a distâncias muito diferentes): entre dois
// pontos seguidos, a curva usa também o ponto de antes e o de depois para saber a direção com que entra e sai. Funções puras, sem PixiJS (os testes de unidade
// a importam direto).
// =====================================================================

export interface PontoDaCurva {
    x: number;
    y: number;
}

/** O comprimento de cada pedacinho da curva, em casas (1/4 de casa: curto o bastante para parecer redondo, sem paredes demais). */
export const PASSO_DA_CURVA = 0.25;

const arred = (v: number): number => Math.round(v * 100) / 100;
const distancia = (a: PontoDaCurva, b: PontoDaCurva): number => Math.hypot(a.x - b.x, a.y - b.y);

/**
 * Os pontos da CURVA SUAVE que passa por `pontos` (em casas), em ordem, prontos para virar paredes (cada par seguido = uma parede).
 *  - `fechada`: a curva volta ao 1º ponto (uma sala redonda, uma caverna fechada); o último ponto devolvido é igual ao 1º, e a junção fica lisa.
 *  - `maximo`: no máximo esta quantidade de pontos (o limite de um pedido ao servidor); com pontos demais, os pedacinhos ficam mais compridos.
 * Os pontos clicados continuam EXATOS na curva (as pontas que grudaram numa parede existente continuam grudadas). Arredondados a 0,01 e nunca negativos.
 * Menos de 2 pontos (ou de 3, fechada): devolve os pontos como estão.
 */
export function curvaSuave(pontos: readonly PontoDaCurva[], fechada: boolean, maximo: number, passo = PASSO_DA_CURVA): PontoDaCurva[] {
    // (pontos repetidos seguidos não dizem nada à curva e fariam divisões por zero)
    const p: PontoDaCurva[] = [];
    for (const q of pontos) if (p.length === 0 || distancia(p[p.length - 1], q) > 1e-6) p.push({ x: q.x, y: q.y });
    if (fechada && p.length > 1 && distancia(p[0], p[p.length - 1]) < 1e-6) p.pop();
    if (p.length < 2 || (fechada && p.length < 3)) return p.map((q) => ({ x: arred(q.x), y: arred(q.y) }));

    const n = p.length;
    const trechos = fechada ? n : n - 1; // (cada trecho vai de p[i] a p[i + 1])
    /** O ponto de controle `i`, com as pontas: na curva aberta, o ponto "antes do 1º" e o "depois do último" são o reflexo do vizinho (a curva sai reta). */
    const ponto = (i: number): PontoDaCurva => {
        if (fechada) return p[((i % n) + n) % n];
        if (i < 0) return { x: 2 * p[0].x - p[1].x, y: 2 * p[0].y - p[1].y };
        if (i >= n) return { x: 2 * p[n - 1].x - p[n - 2].x, y: 2 * p[n - 1].y - p[n - 2].y };
        return p[i];
    };

    // Quantos pedacinhos em cada trecho: um a cada `passo`; se passar do máximo, o passo cresce até caber.
    let passoUsado = passo;
    let divisoes: number[] = [];
    for (let tentativa = 0; tentativa < 20; tentativa++) {
        divisoes = [];
        for (let i = 0; i < trechos; i++) divisoes.push(Math.max(1, Math.ceil(distancia(ponto(i), ponto(i + 1)) / passoUsado)));
        const total = divisoes.reduce((a, b) => a + b, 0) + 1;
        if (total <= maximo) break;
        passoUsado *= total / Math.max(2, maximo - 1);
    }

    const saida: PontoDaCurva[] = [];
    const juntar = (q: PontoDaCurva): void => {
        const r = { x: Math.max(0, arred(q.x)), y: Math.max(0, arred(q.y)) };
        const u = saida[saida.length - 1];
        if (!u || u.x !== r.x || u.y !== r.y) saida.push(r);
    };
    for (let i = 0; i < trechos; i++) {
        const [p0, p1, p2, p3] = [ponto(i - 1), ponto(i), ponto(i + 1), ponto(i + 2)];
        // Os "tempos" de cada ponto: a raiz da distância (centrípeta). O mínimo evita a divisão por zero quando o ponto refletido cai em cima de outro.
        const t0 = 0;
        const t1 = t0 + Math.max(1e-4, Math.sqrt(distancia(p0, p1)));
        const t2 = t1 + Math.max(1e-4, Math.sqrt(distancia(p1, p2)));
        const t3 = t2 + Math.max(1e-4, Math.sqrt(distancia(p2, p3)));
        /** A mistura de `a` e `b` no tempo `t`, entre os tempos `ta` e `tb`. */
        const mistura = (a: PontoDaCurva, b: PontoDaCurva, ta: number, tb: number, t: number): PontoDaCurva => ({
            x: ((tb - t) * a.x + (t - ta) * b.x) / (tb - ta),
            y: ((tb - t) * a.y + (t - ta) * b.y) / (tb - ta),
        });
        for (let k = 0; k < divisoes[i]; k++) {
            const t = t1 + ((t2 - t1) * k) / divisoes[i]; // (k = 0 é o próprio p1: o ponto clicado fica exato)
            const a1 = mistura(p0, p1, t0, t1, t);
            const a2 = mistura(p1, p2, t1, t2, t);
            const a3 = mistura(p2, p3, t2, t3, t);
            const b1 = mistura(a1, a2, t0, t2, t);
            const b2 = mistura(a2, a3, t1, t3, t);
            juntar(k === 0 ? p1 : mistura(b1, b2, t1, t2, t));
        }
    }
    juntar(fechada ? p[0] : p[n - 1]); // (a ponta final exata: na fechada, o 1º ponto de novo)
    return saida;
}
