// Teste de unidade: "MARCAR COMO MORTO AO CHEGAR A 0" (pedido do dono, 07/12/2026). Um status com a caixa ligada: quando um DANO leva o valor a 0, o token ganha a condição
// "Morto" sozinho (e o resultado diz quem morreu, para o servidor avisar todos). Sem a caixa, nada muda. A cura não tira o Morto. O "Morto" não pode ser excluído.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CONDICAO_MORTO, podeExcluirCondicao } from "../../src/condicoes.ts";
import { aplicarAcao, definirStatusDaMesa, estado, montarToken, receberToken } from "../../src/estado.ts";

function tokenComVida(nome: string, atual: number) {
    const t = montarToken(0x5f6570, 1, nome);
    assert.ok(t);
    receberToken(t);
    t.guardado = false;
    t.valores = [{ id: estado.statusDaMesa[0].id, atual, max: 10 }];
    return t;
}

test("Morto ao chegar a 0: ligado, o dano que zera marca Morto (uma vez); desligado, não marca; a cura não tira", () => {
    definirStatusDaMesa([{ id: 1, nome: "HP", variavel: "PV", cor: 0xff0000, mortoAoZerar: true }]);
    assert.equal(estado.statusDaMesa[0].mortoAoZerar, true, "o campo sobrevive à limpeza");
    const dano = estado.acoesDaMesa.find((a) => a.efeito === "reduzir");
    const cura = estado.acoesDaMesa.find((a) => a.efeito === "aumentar");
    assert.ok(dano && cura);

    const lobo = tokenComVida("Lobo", 5);
    const r1 = aplicarAcao(lobo, dano.id, "3", Math.random);
    assert.ok(r1.ok && r1.mortos === undefined, "ainda com 2 de vida: vivo");
    assert.ok(!lobo.condicoes.includes(CONDICAO_MORTO));
    const r2 = aplicarAcao(lobo, dano.id, "9", Math.random);
    assert.ok(r2.ok && r2.depois === 0);
    assert.deepEqual(r2.ok && r2.mortos, [lobo.id], "zerou: o resultado diz quem morreu");
    assert.ok(lobo.condicoes.includes(CONDICAO_MORTO));
    const r3 = aplicarAcao(lobo, dano.id, "4", Math.random);
    assert.ok(r3.ok && r3.mortos === undefined, "já estava em 0 (e Morto): não marca de novo");
    aplicarAcao(lobo, cura.id, "5", Math.random);
    assert.ok(lobo.condicoes.includes(CONDICAO_MORTO), "a cura não tira o Morto (a mesa decide)");

    definirStatusDaMesa([{ id: 1, nome: "HP", variavel: "PV", cor: 0xff0000 }]);
    assert.equal(estado.statusDaMesa[0].mortoAoZerar, false, "sem o campo: desligado");
    const ogro = tokenComVida("Ogro", 4);
    const r4 = aplicarAcao(ogro, dano.id, "10", Math.random);
    assert.ok(r4.ok && r4.depois === 0 && r4.mortos === undefined);
    assert.ok(!ogro.condicoes.includes(CONDICAO_MORTO), "caixa desligada: zerar não mata");
    assert.equal(podeExcluirCondicao(CONDICAO_MORTO), false, "o Morto não pode ser excluído");
});
