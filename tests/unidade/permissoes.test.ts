// Testes RÁPIDOS das regras de permissão (código compartilhado). Rodar: npm run test:unidade
import { test } from "node:test";
import assert from "node:assert/strict";
import { lerPedido } from "../../src/protocolo.ts";
import { idDeUsuarioDoNome, limparAcessosDe, limparPermissoes, nivelNoItem, permissoesVazias, podeEditar, podeExcluir, podeLer } from "../../src/permissoes.ts";

test("o id de usuário vem do nome: minúsculas, sem acento, só letras e números", () => {
    assert.equal(idDeUsuarioDoNome("Ána Maria"), "u_ana_maria");
    assert.equal(idDeUsuarioDoNome("   "), "u_anonimo");
});

test("dono, liberação direta e liberação pelo grupo (vale a MAIOR)", () => {
    const p = permissoesVazias();
    p.tokens["7"] = { dono: "u_ana", acessos: { u_beto: "leitor" } };
    p.grupos["3"] = { u_beto: "editor" };
    assert.equal(nivelNoItem(p, "tokens", 7, "u_ana", []), "dono");
    assert.equal(nivelNoItem(p, "tokens", 7, "u_beto", []), "leitor");
    assert.equal(nivelNoItem(p, "tokens", 7, "u_beto", [3]), "editor"); // (o grupo dá mais que a liberação direta)
    assert.equal(nivelNoItem(p, "tokens", 7, "u_caio", []), null);
});

test("o que cada nível pode fazer: só o dono exclui; o editor edita; o leitor só lê", () => {
    assert.ok(podeExcluir("dono") && !podeExcluir("editor"));
    assert.ok(podeEditar("editor") && !podeEditar("leitor"));
    assert.ok(podeLer("leitor") && !podeLer(null));
});

test("limparPermissoes descarta o que é inválido (arquivo editado à mão) e nunca lança erro", () => {
    const p = limparPermissoes({ dono: "NOME INVÁLIDO", mestres: ["u_ok", 5, "u_ok"], banidos: [{ usuario: "u_mau", nome: "Mau" }, { usuario: "!!" }], tokens: { abc: {}, "2": { dono: "u_x", acessos: { u_y: "dono" } } } });
    assert.equal(p.dono, null);
    assert.deepEqual(p.mestres, ["u_ok"]);
    assert.deepEqual(p.banidos, [{ usuario: "u_mau", nome: "Mau" }]);
    assert.deepEqual(Object.keys(p.tokens), ["2"]);
    assert.deepEqual(p.tokens["2"].acessos, {}); // ("dono" não é um nível de liberação)
    assert.deepEqual(limparPermissoes("lixo"), permissoesVazias());
});

test("limpar acessos de UMA pessoa tira só as liberações dela e deixa a posse e as dos outros", () => {
    const p = permissoesVazias();
    p.tokens["1"] = { dono: "u_ana", acessos: { u_beto: "leitor", u_carla: "editor" } };
    p.fichas["2"] = { dono: null, acessos: { u_beto: "editor" } };
    p.pastas["3"] = { dono: null, acessos: { u_beto: "leitor" } };
    p.grupos["4"] = { u_beto: "leitor" };
    p.grupos["5"] = { u_beto: "leitor", u_carla: "leitor" };
    assert.equal(limparAcessosDe(p, "u_beto"), 5);
    assert.deepEqual(p.tokens["1"], { dono: "u_ana", acessos: { u_carla: "editor" } }); // (a posse da Ana não mudou)
    assert.deepEqual(p.fichas["2"].acessos, {});
    assert.deepEqual(p.pastas["3"].acessos, {});
    assert.equal(p.grupos["4"], undefined); // (grupo que ficou sem ninguém some)
    assert.deepEqual(p.grupos["5"], { u_carla: "leitor" });
});

test("limpar acessos de TODOS (null) zera as liberações mas não a posse", () => {
    const p = permissoesVazias();
    p.tokens["1"] = { dono: "u_ana", acessos: { u_beto: "leitor", u_carla: "editor" } };
    p.grupos["4"] = { u_beto: "leitor" };
    assert.equal(limparAcessosDe(p, null), 3);
    assert.equal(p.tokens["1"].dono, "u_ana");
    assert.deepEqual(p.tokens["1"].acessos, {});
    assert.deepEqual(p.grupos, {});
    assert.equal(limparAcessosDe(p, null), 0);
});

test("os pedidos da tela Contas só passam bem formados", () => {
    assert.deepEqual(lerPedido({ tipo: "conta_senha", usuario: "u_ana", senha: "abcd" }), { tipo: "conta_senha", usuario: "u_ana", senha: "abcd" });
    assert.equal(lerPedido({ tipo: "conta_senha", usuario: "u_ana", senha: "abc" }), null); // (curta demais)
    assert.equal(lerPedido({ tipo: "conta_senha", usuario: "../x", senha: "abcd" }), null); // (id inválido)
    assert.deepEqual(lerPedido({ tipo: "conta_sessoes", usuario: "u_ana" }), { tipo: "conta_sessoes", usuario: "u_ana" });
    assert.deepEqual(lerPedido({ tipo: "conta_apagar", usuario: "u_ana" }), { tipo: "conta_apagar", usuario: "u_ana" });
    assert.deepEqual(lerPedido({ tipo: "limpar_acessos", usuario: null }), { tipo: "limpar_acessos", usuario: null });
    assert.equal(lerPedido({ tipo: "limpar_acessos", usuario: 5 }), null);
    assert.equal(lerPedido({ tipo: "limpar_acessos" }), null);
});
