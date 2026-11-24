// Testes RÁPIDOS das PASTAS da bolsa: o limite de NÍVEIS (pasta dentro de pasta, no máximo MAX_NIVEIS_PASTA). Rodar: npm run test:unidade
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_NIVEIS_PASTA } from "../../src/config.ts";
import { alturaDaPasta, cabePastaDentro, definirPastas, montarPasta, nivelDaPasta, podeMoverPasta, receberPasta, type Pasta } from "../../src/estado.ts";

/** Cria uma pasta de tokens dentro de `pai` (e a guarda), ou falha o teste se não deu. */
function criar(nome: string, pai: number | null): Pasta {
    const pasta = montarPasta("tokens", nome, pai);
    assert.ok(pasta, `devia criar "${nome}"`);
    receberPasta(pasta);
    return pasta;
}

test("o limite é de 3 níveis", () => assert.equal(MAX_NIVEIS_PASTA, 3));

test("criar: cabem 3 níveis (\\A\\B\\C); a 4ª pasta dentro não é criada", () => {
    definirPastas([]);
    const a = criar("A", null);
    const b = criar("B", a.id);
    const c = criar("C", b.id);
    assert.equal(nivelDaPasta(null), 0);
    assert.equal(nivelDaPasta(c.id), 3);
    assert.equal(cabePastaDentro(b.id), true);
    assert.equal(cabePastaDentro(c.id), false);
    assert.equal(montarPasta("tokens", "D", c.id), null);
});

test("mover: a pasta leva as de DENTRO junto, e o total não pode passar de 3 níveis", () => {
    definirPastas([]);
    const a = criar("A", null);
    const b = criar("B", a.id); // \A\B
    const x = criar("X", null);
    criar("Y", x.id); // \X\Y: X ocupa 2 níveis
    assert.equal(alturaDaPasta(x.id), 2);
    assert.equal(podeMoverPasta(x.id, a.id), true); // \A\X\Y = 3 níveis
    assert.equal(podeMoverPasta(x.id, b.id), false); // \A\B\X\Y = 4 níveis
    assert.equal(podeMoverPasta(x.id, null), true); // (para a raiz sempre pode)
});
