// Teste de unidade: as PAREDES LISAS e a VISÃO NO ESCURO EM CINZA (10/12/2026). A curva suave das paredes (src/tabuleiro/curvaDeParede.ts) passa EXATAMENTE pelos
// pontos clicados, vira pedacinhos curtos, respeita o limite de pontos de um pedido e não repete pontos (cada par seguido vira uma parede: um ponto repetido seria
// uma parede de tamanho zero, que o servidor descarta, abrindo uma fresta). E a lista `escuro` que vem da rede é conferida (src/visao.ts limparIndicesDoEscuro).
import { test } from "node:test";
import assert from "node:assert/strict";
import { curvaSuave, PASSO_DA_CURVA } from "../../src/tabuleiro/curvaDeParede.ts";
import { limparIndicesDoEscuro } from "../../src/visao.ts";

const tem = (lista: { x: number; y: number }[], p: { x: number; y: number }): boolean => lista.some((q) => q.x === p.x && q.y === p.y);
const maiorPasso = (lista: { x: number; y: number }[]): number => Math.max(...lista.slice(1).map((q, i) => Math.hypot(q.x - lista[i].x, q.y - lista[i].y)));

test("curva aberta: começa no 1º ponto, termina no último e passa por todos os clicados", () => {
    const clicados = [{ x: 1, y: 1 }, { x: 4, y: 2.5 }, { x: 6, y: 6 }, { x: 9.25, y: 7 }];
    const curva = curvaSuave(clicados, false, 200);
    assert.deepEqual(curva[0], clicados[0]);
    assert.deepEqual(curva[curva.length - 1], clicados[clicados.length - 1]);
    for (const p of clicados) assert.ok(tem(curva, p), `o ponto clicado (${p.x}, ${p.y}) fica exato na curva`);
    assert.ok(curva.length > 20, "vira muitos pedacinhos");
    assert.ok(maiorPasso(curva) < PASSO_DA_CURVA * 1.6, "os pedacinhos são curtos (perto de 1/4 de casa)");
});

test("curva fechada: volta ao 1º ponto (a última parede termina onde a primeira começa)", () => {
    const clicados = [{ x: 5, y: 2 }, { x: 8, y: 5 }, { x: 5, y: 8 }, { x: 2, y: 5 }];
    const curva = curvaSuave(clicados, true, 200);
    assert.deepEqual(curva[0], clicados[0]);
    assert.deepEqual(curva[curva.length - 1], clicados[0]);
    for (const p of clicados) assert.ok(tem(curva, p));
    // um "círculo" de raio 3 em volta de (5, 5): os pontos do meio ficam perto do raio, sem bicos para fora
    for (const p of curva) assert.ok(Math.hypot(p.x - 5, p.y - 5) < 3.4, `(${p.x}, ${p.y}) não escapa do círculo`);
});

test("sem pontos repetidos seguidos, arredondado a 0,01 e nunca negativo", () => {
    const curva = curvaSuave([{ x: 0, y: 0 }, { x: 0, y: 0 }, { x: 0.3, y: 2 }, { x: 3, y: 0.1 }], false, 200);
    for (let i = 1; i < curva.length; i++) assert.ok(curva[i].x !== curva[i - 1].x || curva[i].y !== curva[i - 1].y, "cada par seguido tem comprimento");
    for (const p of curva) {
        assert.ok(p.x >= 0 && p.y >= 0);
        assert.equal(Math.round(p.x * 100) / 100, p.x);
        assert.equal(Math.round(p.y * 100) / 100, p.y);
    }
});

test("o limite de pontos de um pedido: com uma curva enorme, os pedacinhos ficam mais compridos", () => {
    const clicados = Array.from({ length: 30 }, (_, i) => ({ x: i * 5, y: (i % 2) * 6 }));
    const curva = curvaSuave(clicados, false, 200);
    assert.ok(curva.length <= 200, `${curva.length} pontos`);
    for (const p of clicados) assert.ok(tem(curva, p), "os clicados continuam exatos");
});

test("menos de 2 pontos (ou de 3, fechada): devolve como está", () => {
    assert.deepEqual(curvaSuave([{ x: 1, y: 1 }], false, 200), [{ x: 1, y: 1 }]);
    assert.deepEqual(curvaSuave([{ x: 1, y: 1 }, { x: 2, y: 2 }], true, 200), [{ x: 1, y: 1 }, { x: 2, y: 2 }]);
});

test("a lista `escuro` da rede: só inteiros dentro da lista de polígonos, sem repetir", () => {
    assert.deepEqual(limparIndicesDoEscuro([0, 2, 2, 5, -1, 1.5, "1", null], 3), [0, 2]);
    assert.deepEqual(limparIndicesDoEscuro("nada", 3), []);
});
