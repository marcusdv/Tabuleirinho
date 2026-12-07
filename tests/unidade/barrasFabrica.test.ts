// Teste de unidade: as 2 BARRAS DE FÁBRICA de uma mesa nova (4º ajuste de 06/12/2026, pedido do dono): Jogador (verde, todos veem, só o grupo "Jogador")
// e Monstro (vermelha, só o mestre vê, os tokens sem grupo). As duas leem PV, mostram números, ficam em cima, sem nome, e recebem o dano arrastado.
import { test } from "node:test";
import assert from "node:assert/strict";
import { COR_GRUPO_JOGADOR, COR_STATUS_JOGADOR, COR_STATUS_MONSTRO, NOME_GRUPO_JOGADOR } from "../../src/config.ts";
import { definirStatusDaMesa, estado, montarGrupo, montarToken, receberGrupo, statusAplicaveis, statusDaAcao, statusDeFabricaComJogador } from "../../src/estado.ts";

test("barras de fábrica: Jogador (verde, todos veem) só no grupo; Monstro (vermelha, só o mestre) nos sem grupo; o Dano acha a barra certa", () => {
    const grupo = montarGrupo(NOME_GRUPO_JOGADOR, COR_GRUPO_JOGADOR);
    assert.ok(grupo);
    receberGrupo(grupo);
    definirStatusDaMesa(statusDeFabricaComJogador(grupo.id));
    const [jogador, monstro] = estado.statusDaMesa;
    assert.equal(estado.statusDaMesa.length, 2);
    assert.equal(jogador.cor, COR_STATUS_JOGADOR);
    assert.equal(monstro.cor, COR_STATUS_MONSTRO);
    for (const s of [jogador, monstro]) {
        assert.equal(s.variavel, "PV");
        assert.equal(s.numeros, true, "mostra os números");
        assert.equal(s.mostrarNome, false, "sem o nome");
        assert.equal(s.recebeArrasto, true, "recebe o dano arrastado");
        assert.equal(s.posicao, "cima");
    }
    assert.deepEqual(jogador.grupos, [grupo.id]);
    assert.deepEqual(jogador.quemVe, { dono: true, leitores: true, outros: true });
    assert.deepEqual(monstro.grupos, []);
    assert.equal(monstro.semGrupo, true);
    assert.deepEqual(monstro.quemVe, { dono: false, leitores: false, outros: false }, "só o mestre vê a do monstro");

    const heroi = montarToken(0x2a4a7a, 1, "Thorin");
    const lobo = montarToken(0x5f6570, 1, "Lobo");
    assert.ok(heroi && lobo);
    heroi.grupos = [grupo.id];
    assert.deepEqual(statusAplicaveis(heroi).map((s) => s.id), [jogador.id], "o jogador só tem a barra verde");
    assert.deepEqual(statusAplicaveis(lobo).map((s) => s.id), [monstro.id], "o monstro só tem a barra vermelha");
    const dano = estado.acoesDaMesa.find((a) => a.nome === "Dano");
    assert.ok(dano);
    assert.equal(statusDaAcao(heroi, dano)?.id, jogador.id);
    assert.equal(statusDaAcao(lobo, dano)?.id, monstro.id, "num monstro, o Dano acha a barra vermelha (mesma variável PV)");
});
