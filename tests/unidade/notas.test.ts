// Testes RÁPIDOS das NOTAS (06/12/2026): quem lê, quem edita, quem exclui, e a limpeza do que vem de fora. Rodar: npm run test:unidade
import { test } from "node:test";
import assert from "node:assert/strict";
import { limparNota, mudarNota, novaNota, podeEditarNota, podeGerenciarNota, podeLerNota, tituloDaNota } from "../../src/notas.ts";

const ana = { usuario: "ana", mestre: false };
const beto = { usuario: "beto", mestre: false };
const mestre = { usuario: "mestre", mestre: true };

test("nota privada: só o dono e o mestre leem; os outros nem leem", () => {
    const nota = novaNota(1, "carta", "ana", "Ana", 0);
    assert.equal(nota.acesso, "privada");
    assert.equal(podeLerNota(nota, ana), true);
    assert.equal(podeLerNota(nota, mestre), true);
    assert.equal(podeLerNota(nota, beto), false);
});

test("acesso: 'leitura' todos leem e só o dono edita; 'edicao' todos editam; gerenciar é só do dono e do mestre", () => {
    const leitura = { ...novaNota(1, "anotacao", "ana", "Ana", 0), acesso: "leitura" as const };
    assert.equal(podeLerNota(leitura, beto), true);
    assert.equal(podeEditarNota(leitura, beto), false);
    const edicao = { ...leitura, acesso: "edicao" as const };
    assert.equal(podeEditarNota(edicao, beto), true);
    assert.equal(podeGerenciarNota(edicao, beto), false);
    assert.equal(podeGerenciarNota(edicao, mestre), true);
    // uma nota do MESTRE (dono null) é de qualquer mestre
    const doMestre = novaNota(2, "pergaminho", null, "", 0);
    assert.equal(podeGerenciarNota(doMestre, mestre), true);
    assert.equal(podeLerNota(doMestre, ana), false);
});

test("mudarNota: confere a permissão; mudar o acesso pede ser dono ou mestre", () => {
    const edicao = { ...novaNota(1, "carta", "ana", "Ana", 0), acesso: "edicao" as const };
    const texto = mudarNota(edicao, { texto: "Olá" }, beto, 5);
    assert.ok(texto.ok);
    assert.equal(texto.nota.texto, "Olá");
    assert.equal(texto.nota.atualizada, 5);
    assert.equal(mudarNota(edicao, { acesso: "privada" }, beto, 5).ok, false, "beto edita, mas não muda o acesso");
    assert.equal(mudarNota(novaNota(2, "carta", "ana", "Ana", 0), { texto: "x" }, beto, 5).ok, false, "privada: beto não edita");
    assert.equal(mudarNota(edicao, { acesso: "privada" }, ana, 5).ok, true);
});

test("limparNota: aceita a nota certa e recusa tipo, acesso ou id inválidos (e descarta campos estranhos)", () => {
    const certa = { ...novaNota(3, "carta", "ana", "Ana", 7), extra: "<script>" };
    const limpa = limparNota(certa);
    assert.ok(limpa);
    assert.equal("extra" in limpa, false);
    assert.equal(limparNota({ ...certa, tipo: "bilhete" }), null);
    assert.equal(limparNota({ ...certa, acesso: "todos" }), null);
    assert.equal(limparNota({ ...certa, id: 0 }), null);
    assert.equal(limparNota({ ...certa, texto: "x".repeat(20001) }), null);
    assert.equal(tituloDaNota(limpa), "Carta sem título");
});

test("jogadores INDIVIDUAIS: numa nota privada, o leitor marcado lê (não edita), o editor edita, e só o dono ou o mestre mudam a lista", () => {
    const base = novaNota(4, "carta", null, "", 0); // (do mestre)
    const comAna = mudarNota(base, { pessoas: [{ usuario: "ana", nome: "Ana", nivel: "leitor" }] }, mestre, 1);
    assert.ok(comAna.ok);
    assert.equal(podeLerNota(comAna.nota, ana), true, "a Ana foi marcada: lê");
    assert.equal(podeEditarNota(comAna.nota, ana), false, "leitora não edita");
    assert.equal(podeLerNota(comAna.nota, beto), false, "o Beto não foi marcado");
    const anaEditora = mudarNota(comAna.nota, { pessoas: [{ usuario: "ana", nome: "Ana", nivel: "editor" }] }, mestre, 2);
    assert.ok(anaEditora.ok);
    assert.equal(podeEditarNota(anaEditora.nota, ana), true);
    assert.equal(mudarNota(anaEditora.nota, { pessoas: [] }, ana, 3).ok, false, "a Ana edita o texto, mas não muda quem tem acesso");
    assert.equal(limparNota({ ...anaEditora.nota, pessoas: [{ usuario: "ana", nome: "Ana", nivel: "dono" }] }), null, "nível estranho: recusado");
    assert.deepEqual(limparNota({ ...base, pessoas: undefined })?.pessoas, [], "arquivo antigo, sem a lista: vale lista vazia");
});
