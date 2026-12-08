// As SOMBRAS LISAS (src/tabuleiro/suavizarFog.ts, 08/12/2026): a imagem ampliada mantém o lugar das bordas, não apaga frestas finas e não mexe onde não há borda.
import { test } from "node:test";
import assert from "node:assert/strict";
import { escalaDaSuavizacao, suavizarAlfa } from "../../src/tabuleiro/suavizarFog.ts";

const W = 20;
const H = 20;
/** Uma imagem W × H com `escuro` (255) onde `cobre(x, y)` e 0 no resto. */
function imagem(cobre: (x: number, y: number) => boolean): Uint8Array {
    const a = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = cobre(x, y) ? 255 : 0;
    return a;
}

test("sombras lisas: sem borda, nada muda; a imagem sai ampliada", () => {
    const s = suavizarAlfa(imagem(() => true), W, H, 4);
    assert.equal(s.length, W * 4 * H * 4);
    assert.ok(s.every((v) => v === 255));
});

test("sombras lisas: uma borda reta continua no mesmo lugar (metade escura, metade clara)", () => {
    const s = suavizarAlfa(imagem((x) => x < 10), W, H, 4);
    const linha = 40 * W * 4; // (uma linha do meio da imagem grande)
    assert.equal(s[linha + 36], 255, "bem dentro do escuro");
    assert.equal(s[linha + 43], 0, "bem dentro do claro");
    assert.ok(s[linha + 38] > 200 && s[linha + 41] < 55, "a troca acontece na borda (entre os pixels 39 e 40)");
});

test("sombras lisas: uma fresta de visão de 2 pontinhos (1/4 de casa) não some", () => {
    const s = suavizarAlfa(imagem((x) => x !== 9 && x !== 10), W, H, 4);
    assert.ok(s[40 * W * 4 + 40] < 128, "o meio da fresta continua claro");
});

test("sombras lisas: a escala respeita o limite de pixels", () => {
    assert.equal(escalaDaSuavizacao(200, 200, 4, 6_000_000), 4);
    assert.equal(escalaDaSuavizacao(800, 800, 4, 6_000_000), 3);
    assert.equal(escalaDaSuavizacao(2048, 2048, 4, 6_000_000), 0, "mapa enorme: desenho antigo");
});

test("sombras lisas: TRÊS tons lado a lado (preto, cinza do explorado, claro) mantêm cada um o seu valor", () => {
    const a = new Uint8Array(W * H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) a[y * W + x] = x < 7 ? 255 : x < 14 ? 184 : 0;
    const s = suavizarAlfa(a, W, H, 4);
    const linha = 40 * W * 4;
    assert.equal(s[linha + 10], 255, "no meio do preto");
    assert.equal(s[linha + 42], 184, "no meio do cinza");
    assert.equal(s[linha + 70], 0, "no meio do claro");
    for (let X = 0; X < W * 4; X++) assert.ok([255, 184, 0].includes(s[linha + X]) || Math.abs(X - 28) <= 2 || Math.abs(X - 56) <= 2, `só há mistura nas bordas (pixel ${X})`);
});

import { contornosDaMascara } from "../../src/tabuleiro/contornos.ts";

test("área visível (08/12/2026): a beira vira LAÇOS de linhas retas", () => {
    const quadrado = contornosDaMascara((x, y) => x >= 2 && x < 8 && y >= 3 && y < 9, 12, 12, 0.75);
    assert.equal(quadrado.length, 1, "um laço");
    assert.deepEqual([...quadrado[0]].sort((a, b) => a - b), [2, 2, 3, 3, 8, 8, 9, 9], "os 4 cantos do quadrado, retos (cantos de verdade não viram chanfro)");
    // Uma ESCADINHA (degraus de 1 pontinho): a beira vira uma reta inclinada, sem os cantos de cada degrau.
    const escada = contornosDaMascara((x, y) => y >= x, 20, 20, 0.75);
    assert.equal(escada.length, 1);
    assert.ok(escada[0].length / 2 <= 6, `poucos pontos (${escada[0].length / 2}), não um por degrau`);
    // Um BURACO: dois laços (a volta de fora e a do buraco).
    const anel = contornosDaMascara((x, y) => x >= 1 && x < 11 && y >= 1 && y < 11 && !(x >= 4 && x < 7 && y >= 4 && y < 7), 12, 12, 0.75);
    assert.equal(anel.length, 2);
});
