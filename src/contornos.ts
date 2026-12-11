// =====================================================================
// OS CONTORNOS DE UMA MÁSCARA (pedido do dono, 08/12/2026: "as bordas da área visível retas e smooth"). Funções puras (sem DOM): os testes de unidade usam direto.
//
// A área visível é uma grade de pontinhos (8 por casa). Desenhada como imagem, a beira dela é uma ESCADINHA. Aqui a beira vira LINHAS:
//   1. CONTORNAR: cada lado de pontinho que separa "dentro" de "fora" vira uma aresta, sempre no mesmo sentido (o "dentro" à direita de quem anda); as arestas se
//      ligam em LAÇOS fechados (a volta de fora de cada mancha e a de cada buraco). Os DEGRAUS da escadinha viram chanfros (o laço passa pelo meio deles); os
//      cantos de verdade (de uma sala) ficam onde estão;
//   2. SIMPLIFICAR cada laço (Douglas-Peucker): pontos que ficam a menos de `tolerancia` da reta entre os vizinhos saem. A escadinha vira uma reta inclinada;
//      um círculo vira um polígono de lados curtos. O resultado se desenha com linhas de verdade (retas e nítidas em qualquer zoom).
// =====================================================================

/**
 * Os LAÇOS da beira da máscara `dentro(px, py)` (w × h pontinhos), já SIMPLIFICADOS, em pontinhos: cada laço é uma lista plana [x0, y0, x1, y1, ...] (fechado: o
 * último ponto liga no primeiro). `tolerancia` em pontinhos (~0,7 alisa a escadinha sem mudar a forma).
 */
export function contornosDaMascara(dentro: (px: number, py: number) => boolean, w: number, h: number, tolerancia: number): number[][] {
    // Cada canto da grade é um número: y × (w + 1) + x. De cada canto saem no máximo 2 arestas (no "xadrez", onde duas manchas se tocam pela ponta).
    const L = w + 1;
    const saida1 = new Int32Array(L * (h + 1)).fill(-1);
    const saida2 = new Int32Array(L * (h + 1)).fill(-1);
    const ligar = (de: number, para: number): void => {
        if (saida1[de] < 0) saida1[de] = para;
        else saida2[de] = para;
    };
    const em = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h && dentro(x, y);
    // 1. As ARESTAS: dando a volta em cada pontinho de dentro no sentido do relógio (na tela, com o y para baixo), cada lado cujo vizinho está fora.
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            if (!dentro(x, y)) continue;
            if (!em(x, y - 1)) ligar(y * L + x, y * L + x + 1); // em cima: da esquerda para a direita
            if (!em(x + 1, y)) ligar(y * L + x + 1, (y + 1) * L + x + 1); // à direita: de cima para baixo
            if (!em(x, y + 1)) ligar((y + 1) * L + x + 1, (y + 1) * L + x); // embaixo: da direita para a esquerda
            if (!em(x - 1, y)) ligar((y + 1) * L + x, y * L + x); // à esquerda: de baixo para cima
        }
    }
    // 2. Os LAÇOS: de cada aresta ainda não usada, anda de canto em canto até voltar ao começo.
    const lacos: number[][] = [];
    for (let inicio = 0; inicio < saida1.length; inicio++) {
        while (saida1[inicio] >= 0 || saida2[inicio] >= 0) {
            const pontos: number[] = [];
            let canto = inicio;
            do {
                pontos.push(canto % L, Math.floor(canto / L));
                let proximo = saida1[canto];
                if (proximo >= 0) saida1[canto] = -1;
                else {
                    proximo = saida2[canto];
                    saida2[canto] = -1;
                }
                canto = proximo;
            } while (canto !== inicio && canto >= 0);
            const { pontos: lisos, fixos } = chanfrarDegraus(semColineares(pontos));
            const simples = simplificarLaco(lisos, fixos, tolerancia);
            if (simples.length >= 6) lacos.push(simples);
        }
    }
    return lacos;
}

/**
 * Os DEGRAUS viram chanfros; os CANTOS DE VERDADE ficam. Um canto cujos dois lados têm `LADO_DE_CANTO` pontinhos ou mais (o canto de uma sala) é mantido e marcado
 * como FIXO (a simplificação não pode tirá-lo: senão o retângulo sai torto). Os outros (os degraus da escadinha de uma curva ou de uma diagonal) dão lugar aos
 * MEIOS dos lados: a beira "de verdade" passa pelo meio dos degraus, e a simplificação junta os chanfros numa linha lisa.
 */
const LADO_DE_CANTO = 3;
function chanfrarDegraus(c: number[]): { pontos: number[]; fixos: number[] } {
    const n = c.length / 2;
    const pontos: number[] = [];
    const fixos: number[] = []; // (os índices, em `pontos`, dos cantos que ficam)
    const lado = (i: number, j: number): number => Math.abs(c[2 * j] - c[2 * i]) + Math.abs(c[2 * j + 1] - c[2 * i + 1]); // (os lados são retos: na horizontal ou na vertical)
    for (let i = 0; i < n; i++) {
        const antes = (i + n - 1) % n;
        const depois = (i + 1) % n;
        if (lado(antes, i) >= LADO_DE_CANTO && lado(i, depois) >= LADO_DE_CANTO) {
            fixos.push(pontos.length / 2);
            pontos.push(c[2 * i], c[2 * i + 1]);
        }
        pontos.push((c[2 * i] + c[2 * depois]) / 2, (c[2 * i + 1] + c[2 * depois + 1]) / 2);
    }
    return { pontos, fixos };
}
/** Tira de um laço os pontos no MEIO de uma reta (a grade gera um ponto em cada canto de pontinho, mesmo nos trechos retos). */
function semColineares(p: number[]): number[] {
    const n = p.length / 2;
    const saida: number[] = [];
    for (let i = 0; i < n; i++) {
        const a = (i + n - 1) % n;
        const c = (i + 1) % n;
        const cruz = (p[2 * i] - p[2 * a]) * (p[2 * c + 1] - p[2 * a + 1]) - (p[2 * i + 1] - p[2 * a + 1]) * (p[2 * c] - p[2 * a]);
        if (cruz !== 0) saida.push(p[2 * i], p[2 * i + 1]);
    }
    return saida;
}

/** Douglas-Peucker num laço FECHADO: corta nos pontos FIXOS (e no 1º e no mais longe dele) e simplifica cada trecho entre eles. */
function simplificarLaco(p: number[], fixos: number[], tolerancia: number): number[] {
    const n = p.length / 2;
    if (n < 4) return p;
    let longe = 0;
    let maior = -1;
    for (let i = 1; i < n; i++) {
        const d = (p[2 * i] - p[0]) ** 2 + (p[2 * i + 1] - p[1]) ** 2;
        if (d > maior) {
            maior = d;
            longe = i;
        }
    }
    const manter = new Uint8Array(n + 1);
    manter[0] = 1;
    manter[longe] = 1;
    manter[n] = 1;
    for (const f of fixos) manter[f] = 1;
    const ponto = (i: number): [number, number] => [p[2 * (i % n)], p[2 * (i % n) + 1]];
    // Os trechos entre dois pontos que ficam. (pilha em vez de recursão: um laço comprido não estoura a pilha do JavaScript)
    const pilha: [number, number][] = [];
    for (let a = 0, b = 1; b <= n; b++) {
        if (!manter[b]) continue;
        pilha.push([a, b]);
        a = b;
    }
    while (pilha.length > 0) {
        const [a, b] = pilha.pop() as [number, number];
        const [ax, ay] = ponto(a);
        const [bx, by] = ponto(b);
        const comprimento = Math.hypot(bx - ax, by - ay) || 1;
        let pior = -1;
        let distancia = tolerancia;
        for (let i = a + 1; i < b; i++) {
            const [x, y] = ponto(i);
            const d = Math.abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / comprimento;
            if (d > distancia) {
                distancia = d;
                pior = i;
            }
        }
        if (pior < 0) continue;
        manter[pior] = 1;
        pilha.push([a, pior], [pior, b]);
    }
    const saida: number[] = [];
    for (let i = 0; i < n; i++) if (manter[i]) saida.push(p[2 * i], p[2 * i + 1]);
    return saida;
}
