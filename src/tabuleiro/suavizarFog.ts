// =====================================================================
// SOMBRAS LISAS (pedido do dono, 08/12/2026: "as sombras feitas pela visão são quadradas"). Só DESENHO: a regra (quem vê o quê) não muda.
//
// O escuro do fog e da visão é uma imagem pequena: 8 pontinhos por casa (SUB_FOG). Esticada até o tamanho do mapa, a borda vira uma ESCADINHA de quadrados borrados.
// Aqui a imagem é AMPLIADA (até 4 vezes) e a borda é refeita lisa, em 3 passos:
//   1. BORRAR de leve (duas passadas de uma "caixa" de 3 × 3: um borrado em forma de montanha, que alisa os degraus sem apagar frestas finas);
//   2. em cada pixel da imagem grande, ler o valor borrado (interpolando os 4 pontinhos em volta);
//   3. RECORTAR de novo no meio do caminho entre um tom e o outro (com uma rampa curtinha, para a borda não ficar serrilhada). O resultado: a borda passa pelo meio da
//      escadinha, como uma linha lisa.
// EM CAMADAS: a imagem tem poucos TONS (ex.: claro, cinza do explorado e preto). Cada DEGRAU entre um tom e o seguinte ("pelo menos este escuro?") é borrado e
// recortado SOZINHO, e os degraus são somados; alisar os tons todos juntos errava onde três se encontram (dentes e borrões).
// RÁPIDO: o trabalho fino só é feito nos trechos COM BORDA; um trecho todo igual é preenchido de uma vez.
// Funções puras (sem DOM): os testes de unidade usam direto.
// =====================================================================

/** Quantas vezes ampliar uma imagem de `w` × `h`: até `maxEscala`, sem passar de `maxPixels` na imagem grande. 0 = grande demais: não suavizar. */
export function escalaDaSuavizacao(w: number, h: number, maxEscala: number, maxPixels: number): number {
    if (w * h * 4 > maxPixels) return 0; // (nem 2 vezes cabe: a imagem já é enorme)
    return Math.max(2, Math.min(maxEscala, Math.floor(Math.sqrt(maxPixels / (w * h)))));
}

/** Até onde (em pontinhos, para cada lado) um pontinho influi depois do borrado: as duas caixas de 3 somam 2. */
const ALCANCE = 2;

/** Uma passada de "caixa" de 3 (horizontal ou vertical), com a borda da imagem repetida. */
function caixa3(de: Float32Array, para: Float32Array, w: number, h: number, horizontal: boolean): void {
    for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            if (horizontal) para[i] = (de[y * w + Math.max(0, x - 1)] + de[i] + de[y * w + Math.min(w - 1, x + 1)]) / 3;
            else para[i] = (de[Math.max(0, y - 1) * w + x] + de[i] + de[Math.min(h - 1, y + 1) * w + x]) / 3;
        }
    }
}

/**
 * A janela de cada "célula" (o quadrado entre os pontinhos x..x+1 e y..y+1), alargada pelo ALCANCE do borrado: o menor (`menor = true`) ou o maior valor de `alfa`
 * nela. Se os dois são iguais, a célula não tem borda (é copiada direto).
 */
function extremosDasCelulas(alfa: Uint8Array, w: number, h: number, menor: boolean): Uint8Array {
    // (em duas passadas, uma por direção; sem funções dentro do laço, que é o trecho mais repetido)
    const linhas = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        const l = y * w;
        for (let x = 0; x < w; x++) {
            let v = alfa[l + x];
            const fim = Math.min(w - 1, x + 1 + ALCANCE);
            for (let k = Math.max(0, x - ALCANCE); k <= fim; k++) {
                const a = alfa[l + k];
                if (menor ? a < v : a > v) v = a;
            }
            linhas[l + x] = v;
        }
    }
    const saida = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) {
        const fim = Math.min(h - 1, y + 1 + ALCANCE);
        for (let x = 0; x < w; x++) {
            let v = linhas[y * w + x];
            for (let k = Math.max(0, y - ALCANCE); k <= fim; k++) {
                const a = linhas[k * w + x];
                if (menor ? a < v : a > v) v = a;
            }
            saida[y * w + x] = v;
        }
    }
    return saida;
}

/**
 * Os pixels da imagem grande ao longo de um lado (n pontinhos × escala): para cada um, o pontinho da esquerda (ou de cima) e o quanto se anda até o próximo (0 a 1);
 * e, para cada pontinho, a FAIXA de pixels grandes que caem na célula dele (`inicio[p]` até `inicio[p + 1]`).
 */
function posicoes(n: number, escala: number): { base: Int32Array; frac: Float32Array; inicio: Int32Array } {
    const N = n * escala;
    const base = new Int32Array(N);
    const frac = new Float32Array(N);
    const inicio = new Int32Array(n + 1).fill(N);
    for (let i = N - 1; i >= 0; i--) {
        const p = Math.min(n - 1, Math.max(0, (i + 0.5) / escala - 0.5)); // (o centro do pixel grande, medido nos centros dos pontinhos)
        base[i] = Math.min(n - 1, Math.floor(p));
        frac[i] = p - base[i];
        inicio[base[i]] = i;
    }
    for (let p = n - 1; p >= 0; p--) inicio[p] = Math.min(inicio[p], inicio[p + 1]); // (um pontinho sem pixel próprio começa onde o seguinte começa)
    return { base, frac, inicio };
}

/** A rampa do recorte (0 a 1), em volta do meio do caminho: curta (borda nítida), mas não um salto seco (borda serrilhada). */
const MEIA_RAMPA = 0.12;
const rampa = (t: number): number => {
    const u = Math.min(1, Math.max(0, (t - (0.5 - MEIA_RAMPA)) / (2 * MEIA_RAMPA)));
    return u * u * (3 - 2 * u);
};

/**
 * A transparência `alfa` (w × h, 0 a 255) AMPLIADA `escala` vezes e com as bordas LISAS (ver o topo do arquivo). Devolve uma imagem de (w × escala) × (h × escala).
 */
export function suavizarAlfa(alfa: Uint8Array, w: number, h: number, escala: number): Uint8Array {
    // Os TONS que aparecem na imagem, do mais claro ao mais escuro, e o BORRADO de cada degrau entre um tom e o seguinte.
    const existe = new Uint8Array(256);
    for (let i = 0; i < alfa.length; i++) existe[alfa[i]] = 1;
    const tons: number[] = [];
    for (let v = 0; v < 256; v++) if (existe[v]) tons.push(v);
    const borrados: Float32Array[] = [];
    for (let k = 1; k < tons.length; k++) {
        const a = new Float32Array(w * h);
        for (let i = 0; i < alfa.length; i++) a[i] = alfa[i] >= tons[k] ? 1 : 0;
        const b = new Float32Array(w * h);
        caixa3(a, b, w, h, true);
        caixa3(b, a, w, h, true);
        caixa3(a, b, w, h, false);
        caixa3(b, a, w, h, false);
        borrados.push(a);
    }
    const menores = extremosDasCelulas(alfa, w, h, true);
    const maiores = extremosDasCelulas(alfa, w, h, false);

    const W = w * escala;
    const saida = new Uint8Array(W * h * escala);
    const px = posicoes(w, escala);
    const py = posicoes(h, escala);
    for (let y0 = 0; y0 < h; y0++) {
        const y1 = Math.min(h - 1, y0 + 1);
        for (let x0 = 0; x0 < w; x0++) {
            const c = y0 * w + x0;
            const lo = menores[c];
            const hi = maiores[c];
            if (lo === hi) {
                // SEM BORDA: o bloco todo com o mesmo valor.
                if (lo !== 0) for (let Y = py.inicio[y0]; Y < py.inicio[y0 + 1]; Y++) for (let X = px.inicio[x0]; X < px.inicio[x0 + 1]; X++) saida[Y * W + X] = lo;
                continue;
            }
            const x1 = Math.min(w - 1, x0 + 1);
            for (let Y = py.inicio[y0]; Y < py.inicio[y0 + 1]; Y++) {
                const fy = py.frac[Y];
                for (let X = px.inicio[x0]; X < px.inicio[x0 + 1]; X++) {
                    const fx = px.frac[X];
                    // Os degraus abaixo de `lo` já valem inteiros; os acima de `hi` não valem; os do meio são recortados no meio do borrado deles.
                    let v = lo;
                    for (let k = 1; k < tons.length; k++) {
                        if (tons[k] <= lo || tons[k] > hi) continue;
                        const b = borrados[k - 1];
                        const cima = b[y0 * w + x0] * (1 - fx) + b[y0 * w + x1] * fx;
                        const baixo = b[y1 * w + x0] * (1 - fx) + b[y1 * w + x1] * fx;
                        v += (tons[k] - tons[k - 1]) * rampa(cima * (1 - fy) + baixo * fy);
                    }
                    saida[Y * W + X] = Math.round(v);
                }
            }
        }
    }
    return saida;
}
