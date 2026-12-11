// Testes RÁPIDOS das PASTAS da bolsa: o limite de NÍVEIS (pasta dentro de pasta, no máximo MAX_NIVEIS_PASTA). Rodar: npm run test:unidade
import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_NIVEIS_PASTA } from "../../src/config.ts";
import { alturaDaPasta, cabePastaDentro, definirPastas, montarPasta, nivelDaPasta, pastaValida, podeMoverPasta, receberPasta, type Pasta } from "../../src/estado.ts";
import { lerPedido } from "../../src/protocolo.ts";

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

// PASTAS E GRUPOS DOS MAPAS (11/12/2026)
test("mapas: pasta do tipo 'mapas' é criada e lida do arquivo; não entra numa pasta de outro tipo", () => {
    definirPastas([]);
    const m = montarPasta("mapas", "Masmorras", null);
    assert.ok(m);
    receberPasta(m);
    assert.equal(m.tipo, "mapas");
    assert.ok(montarPasta("mapas", "Andar 1", m.id));
    assert.equal(montarPasta("tokens", "X", m.id), null);
    assert.deepEqual(pastaValida({ id: 7, nome: "Cidades", tipo: "mapas", pai: null }), { id: 7, nome: "Cidades", tipo: "mapas", pai: null });
});

test("mapas: o pedido organizar_mapas só aceita ids de mapa e precisa de pasta ou grupos", () => {
    const id = "0123456789abcdef";
    assert.deepEqual(lerPedido({ tipo: "organizar_mapas", ids: [id, id], pasta: 3 }), { tipo: "organizar_mapas", ids: [id], pasta: 3 });
    assert.deepEqual(lerPedido({ tipo: "organizar_mapas", ids: [id], pasta: null }), { tipo: "organizar_mapas", ids: [id], pasta: null });
    assert.deepEqual(lerPedido({ tipo: "organizar_mapas", ids: [id], grupos: [2, 2, 5] }), { tipo: "organizar_mapas", ids: [id], grupos: [2, 5] });
    assert.equal(lerPedido({ tipo: "organizar_mapas", ids: [id] }), null); // (nada para mudar)
    assert.equal(lerPedido({ tipo: "organizar_mapas", ids: ["../x"], pasta: 1 }), null);
    assert.equal(lerPedido({ tipo: "organizar_mapas", ids: [id], grupos: ["a"] }), null);
    assert.ok(lerPedido({ tipo: "criar_pasta", tipoDaPasta: "mapas", nome: "Masmorras", pai: null }));
});
