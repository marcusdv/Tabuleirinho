// Testes RÁPIDOS das ROLAGENS ENCADEADAS (06/12/2026): `(Ataque)[1d20 + FOR](Dano)[2d8 + FOR]{dano}` — a rolagem COLADA depois de outra vira o botão "Rolar <próxima>" no chat.
// Rodar: npm run test:unidade
import { test } from "node:test";
import assert from "node:assert/strict";
import { analisarAbas, analisarFicha } from "../../src/formulas.ts";
import { rolarDaFichaComSeguinte } from "../../src/estado.ts";

const sorteio = () => 0.5;
const FICHA = "FOR:: 3\n(Ataque da Clava)[1d20 + FOR](Dano da Clava Grande)[2d8 + FOR]{dano}(Dano Mágico)[1d6]{dano}\n(Sozinha)[1d4] (Separada)[1d6]";

test("encadear: rolagens COLADAS apontam para a próxima; com espaço no meio, não", () => {
    const { rolagens } = analisarFicha(FICHA);
    assert.deepEqual(rolagens.map((r) => [r.nome, r.seguinte]), [
        ["Ataque da Clava", 1],
        ["Dano da Clava Grande", 2], // (a etiqueta {dano} fica no meio e ainda conta como colada)
        ["Dano Mágico", null], // (fim da linha)
        ["Sozinha", null], // (há um espaço antes de "(Separada)": não encadeia)
        ["Separada", null],
    ]);
});

test("encadear por PÁGINA: a posição da próxima é a da lista da página", () => {
    const [pagina1, pagina2] = analisarAbas(["(Um)[1d4]", "FOR:: 3\n(Golpe)[1d20](Dano)[1d8 + FOR]{dano}"]);
    assert.equal(pagina1.rolagens[0].seguinte, null);
    assert.deepEqual(pagina2.rolagens.map((r) => r.seguinte), [1, null]);
});

test("rolar com seguinte: o resultado diz qual é a próxima (para o botão do chat); a última não tem", () => {
    const [analise] = analisarAbas([FICHA]);
    const ataque = rolarDaFichaComSeguinte(analise, 0, undefined, { id: 7, nome: "Ogro" }, sorteio);
    assert.ok(ataque.ok);
    assert.deepEqual(ataque.valor.seguinte, { nome: "Dano da Clava Grande", ficha: 7, aba: 0, indice: 1 });
    const magico = rolarDaFichaComSeguinte(analise, 2, undefined, { id: 7, nome: "Ogro" }, sorteio);
    assert.ok(magico.ok);
    assert.equal(magico.valor.seguinte, undefined);
    assert.equal(magico.valor.efeito, "dano");
});

test("rolar pelo NOME: se a rolagem mudou de lugar, acha pelo nome; se sumiu, erro com o motivo", () => {
    const [analise] = analisarAbas([FICHA]);
    const achou = rolarDaFichaComSeguinte(analise, 0, "Dano Mágico", { id: 7, nome: "Ogro" }, sorteio); // (a posição 0 é o Ataque: vale o nome)
    assert.ok(achou.ok);
    assert.equal(achou.valor.nome, "Dano Mágico");
    const sumiu = rolarDaFichaComSeguinte(analise, 0, "Bola de Fogo", { id: 7, nome: "Ogro" }, sorteio);
    assert.equal(sumiu.ok, false);
    assert.match(sumiu.ok ? "" : sumiu.erro, /Bola de Fogo/);
});

test("as FICHAS DE EXEMPLO usam o encadeamento: ataque -> dano (e o Machado Flamejante: ataque -> corte -> chamas)", async () => {
    const { TEXTO_GOBLIN, ABAS_THORIN, TEXTO_CLERIGA } = await import("../../src/exemplos.ts");
    const proximaDe = (texto: string, nome: string): string | null => {
        const { rolagens } = analisarFicha(texto);
        const r = rolagens.find((x) => x.nome === nome);
        assert.ok(r, `a rolagem "${nome}" existe`);
        return r.seguinte === null ? null : rolagens[r.seguinte].nome;
    };
    assert.equal(proximaDe(TEXTO_GOBLIN, "Ataque da Cimitarra"), "Dano da Cimitarra");
    assert.equal(proximaDe(TEXTO_GOBLIN, "Ataque do Arco Curto"), "Dano do Arco Curto");
    assert.equal(proximaDe(ABAS_THORIN[0].texto, "Ataque com machado"), "Dano do machado");
    assert.equal(proximaDe(ABAS_THORIN[1].texto, "Ataque flamejante"), "Dano flamejante");
    assert.equal(proximaDe(ABAS_THORIN[1].texto, "Dano flamejante"), "Chamas");
    assert.equal(proximaDe(TEXTO_CLERIGA, "Ataque com a maça"), "Dano da maça");
});
