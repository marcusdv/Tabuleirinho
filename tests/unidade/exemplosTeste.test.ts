// Testes RÁPIDOS dos PERSONAGENS E MONSTROS DO MODO DE TESTE (src/exemplosTeste.ts): as fichas não podem ter erros no leitor do jogo, e os números principais
// (PV, CA, CDs) precisam bater com as regras do D&D 2024 no nível 3. Rodar: npm run test:unidade
import { test } from "node:test";
import assert from "node:assert/strict";
import { FICHAS_DE_TESTE } from "../../src/exemplosTeste.ts";
import { TIPOS_DE_CURA, TIPOS_DE_DANO } from "../../src/config.ts";
import { analisarAbas, type VariavelFicha } from "../../src/formulas.ts";

/** Analisa todas as páginas de uma ficha de teste (pelo nome) e devolve as análises. */
function analisar(nome: string) {
    const ficha = FICHAS_DE_TESTE.find((f) => f.nome === nome);
    assert.ok(ficha, `falta a ficha "${nome}"`);
    return analisarAbas(ficha.abas.map((a) => a.texto));
}
/** O valor de uma variável (fixa) ou o valor INICIAL de um recurso. */
function valor(nome: string, variavel: string): number | null {
    const v: VariavelFicha | undefined = analisar(nome)[0].variaveis.find((x) => x.nome === variavel);
    return v?.valor ?? null;
}

test("as 6 fichas de teste existem, com imagem WebP e o Ogro em 2×2", () => {
    assert.deepEqual(
        FICHAS_DE_TESTE.map((f) => f.nome),
        ["Helga Martelo-de-Sol", "Kael Ventoferro", "Pipa Pé-Ligeiro", "Boneco de Treino", "Lobo", "Ogro"],
    );
    for (const f of FICHAS_DE_TESTE) assert.ok(f.imagem.startsWith("data:image/webp;base64,"), `${f.nome}: imagem`);
    assert.equal(FICHAS_DE_TESTE.find((f) => f.nome === "Ogro")?.tamanho, 2);
});

test("nenhuma variável, rolagem ou cartão com erro", () => {
    for (const f of FICHAS_DE_TESTE) {
        for (const a of analisarAbas(f.abas.map((x) => x.texto))) {
            for (const v of a.variaveis) assert.equal(v.erro, null, `${f.nome}: variável ${v.nome}`);
            for (const r of a.rolagens) assert.equal(r.erro, null, `${f.nome}: rolagem ${r.nome}`);
            for (const c of a.cartoes) assert.equal(c.erro, null, `${f.nome}: cartão ${c.nome}`);
        }
    }
});

test("jogadores: fichas ÚNICAS (PV é recurso) com os números do nível 3", () => {
    for (const nome of ["Helga Martelo-de-Sol", "Kael Ventoferro", "Pipa Pé-Ligeiro"]) {
        const pv = analisar(nome)[0].variaveis.find((v) => v.nome === "PV");
        assert.ok(pv?.muda, `${nome}: PV::mín:atual:máx`);
    }
    assert.equal(valor("Helga Martelo-de-Sol", "PV_MAX"), 27); // 8+2, +2×(5+2), +3 da Robustez Anã
    assert.equal(valor("Helga Martelo-de-Sol", "CD_MAGIA"), 13);
    assert.equal(valor("Helga Martelo-de-Sol", "CA"), 18);
    assert.equal(valor("Kael Ventoferro", "PV_MAX"), 34); // 10+2, +2×(6+2), +6 do Robusto
    assert.equal(valor("Kael Ventoferro", "CD_MANOBRA"), 13);
    assert.equal(valor("Pipa Pé-Ligeiro", "PV_MAX"), 24); // 8+2, +2×(5+2)
    assert.equal(valor("Pipa Pé-Ligeiro", "CA"), 14);
});

test("monstros: fichas COMUNS (PV fixo) com os números do Manual dos Monstros", () => {
    for (const nome of ["Lobo", "Ogro"]) {
        const pv = analisar(nome)[0].variaveis.find((v) => v.nome === "PV");
        assert.ok(pv && !pv.muda, `${nome}: PV:: valor`);
    }
    assert.equal(valor("Lobo", "PV"), 11);
    assert.equal(valor("Lobo", "PERCEPCAO_PASSIVA"), 15);
    assert.equal(valor("Ogro", "PV"), 68);
    assert.equal(valor("Ogro", "MOD_INT"), -3); // (5 - 10) / 2 arredonda para BAIXO
});

test("só os 3 personagens de jogador vão para o grupo Jogadores", () => {
    assert.deepEqual(
        FICHAS_DE_TESTE.filter((f) => f.jogador).map((f) => f.nome),
        ["Helga Martelo-de-Sol", "Kael Ventoferro", "Pipa Pé-Ligeiro"],
    );
});

test("Boneco de Treino: uma rolagem de cada TIPO de dano e de cura (tags com acento e maiúscula também valem)", () => {
    const a = analisar("Boneco de Treino")[0];
    const tipos = (efeito: string): (string | null)[] => a.rolagens.filter((r) => r.efeito === efeito).map((r) => r.tipoDoEfeito);
    assert.deepEqual(tipos("dano"), [null, ...TIPOS_DE_DANO.map((t) => t.id), "gelo"]); // (todos os tipos de dano, na ordem da lista, e o da encadeada)
    assert.deepEqual(tipos("cura"), [null, ...TIPOS_DE_CURA.map((t) => t.id)]);
    assert.deepEqual(
        a.cartoes[0].expressoes.map((e) => e.tipoDoEfeito),
        ["fogo", "gelo", "escuridao", "planta", "raizes"],
    );
});
