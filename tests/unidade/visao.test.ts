// Teste de unidade: a VISÃO NO ESCURO (sistema de visão, etapa 1, 07/12/2026). O alcance vem da variável VISAO_NOTURNA da ficha (em metros), conta a partir da BORDA do token,
// vira uma máscara (1 = vê) e o que é visto entra no EXPLORADO, que só cresce.
import { test } from "node:test";
import assert from "node:assert/strict";
import { criarFicha, montarToken, visaoNoturnaEmMetros } from "../../src/estado.ts";
import { novaMascara } from "../../src/fog.ts";
import { fonteDoToken, limparFontes, mascaraDeVisao, somarAoExplorado, vistoEm } from "../../src/visao.ts";

test("alcance: 9 m = 6 casas, contadas da BORDA do token (o centro fica no meio dele)", () => {
    assert.deepEqual(fonteDoToken({ col: 10, row: 4, size: 1 }, 9), { x: 10.5, y: 4.5, raio: 6.5, lado: 1 });
    assert.deepEqual(fonteDoToken({ col: 0, row: 0, size: 2 }, 9), { x: 1, y: 1, raio: 7, lado: 2 }, "um token 2 × 2: a metade dele (1 casa) entra no alcance");
    assert.equal(fonteDoToken({ col: 0, row: 0, size: 1 }, 0), null, "sem visão no escuro: nenhuma fonte");
});

test("máscara de visão: vê dentro do alcance, não vê fora; a união de duas fontes; fora do tabuleiro não vê", () => {
    const m = mascaraDeVisao(30, 20, [{ x: 5.5, y: 5.5, raio: 3 }, { x: 25.5, y: 15.5, raio: 2 }]);
    assert.ok(vistoEm(m, 5.5, 5.5) && vistoEm(m, 7.9, 5.5), "dentro da 1ª");
    assert.ok(!vistoEm(m, 9.5, 5.5), "fora da 1ª");
    assert.ok(vistoEm(m, 25.5, 16.9), "dentro da 2ª");
    assert.ok(!vistoEm(m, 15, 10), "entre as duas: escuro");
    assert.ok(!vistoEm(m, -1, 5) && !vistoEm(m, 31, 5), "fora do tabuleiro: não vê");
});

test("explorado: o que foi visto entra e não sai mais; só cresce", () => {
    const explorado = novaMascara(20, 20, false);
    assert.equal(somarAoExplorado(explorado, mascaraDeVisao(20, 20, [{ x: 3, y: 3, raio: 2 }])), true);
    assert.equal(somarAoExplorado(explorado, mascaraDeVisao(20, 20, [{ x: 3, y: 3, raio: 2 }])), false, "a mesma visão de novo: nada novo");
    somarAoExplorado(explorado, mascaraDeVisao(20, 20, [{ x: 15, y: 15, raio: 2 }]));
    assert.ok(vistoEm(explorado, 3, 3) && vistoEm(explorado, 15, 15), "as duas áreas ficam exploradas");
    assert.ok(!vistoEm(explorado, 10, 10));
});

test("ficha: VISAO_NOTURNA:: 9 dá 9 m; sem a linha, 0; mudar o texto refaz a conta; valores estragados vêm da rede como lixo e são descartados", () => {
    const ficha = criarFicha("Teste");
    assert.ok(ficha);
    ficha.abas[0].texto = "PV:: 10\nVISAO_NOTURNA:: 9";
    const token = montarToken(0x333333, 1, "Anão");
    assert.ok(token);
    token.ficha = ficha.id;
    assert.equal(visaoNoturnaEmMetros(token), 9);
    ficha.abas[0].texto = "PV:: 10\nVISAO_NOTURNA:: 18";
    assert.equal(visaoNoturnaEmMetros(token), 18, "o texto mudou: a conta é refeita");
    ficha.abas[0].texto = "PV:: 10";
    assert.equal(visaoNoturnaEmMetros(token), 0, "sem a linha: não enxerga no escuro");
    token.ficha = null;
    assert.equal(visaoNoturnaEmMetros(token), 0, "sem ficha: 0");
    assert.deepEqual(limparFontes([{ x: 1, y: 2, raio: 3 }, { x: "a", y: 1, raio: 1 }, { x: 1, y: 1, raio: -2 }, null]), [{ x: 1, y: 2, raio: 3 }]);
});

// ---- PAREDES e ÁREA VISÍVEL (etapas 3 e 4, 07/12/2026) ----
import { pintarTraco } from "../../src/fog.ts";
import { paredesDaLinha, paredesSemAsDePerto, limparParede } from "../../src/visao.ts";

test("parede: corta a linha de visão (o que está atrás dela não se vê); sem parede, a bolha inteira", () => {
    const fonte = [{ x: 5.5, y: 5.5, raio: 6 }];
    const semParede = mascaraDeVisao(20, 12, fonte);
    assert.ok(vistoEm(semParede, 9.5, 5.5));
    const comParede = mascaraDeVisao(20, 12, fonte, { paredes: [{ x1: 8, y1: 0, x2: 8, y2: 12 }], area: null });
    assert.ok(vistoEm(comParede, 7.5, 5.5), "antes da parede: vê");
    assert.ok(!vistoEm(comParede, 9.5, 5.5), "atrás da parede: não vê");
    const curta = mascaraDeVisao(20, 12, fonte, { paredes: [{ x1: 8, y1: 5, x2: 8, y2: 6 }], area: null });
    assert.ok(!vistoEm(curta, 9.5, 5.5) && vistoEm(curta, 9.5, 2.5), "uma parede curta faz só uma 'sombra'");
});

test("área visível em L: fora dela nada se vê; a BORDA corta a linha de visão (do fim do braço horizontal não se vê o topo do vertical)", () => {
    // O L: um braço horizontal (linhas 8 a 10, colunas 0 a 12) e um vertical (colunas 0 a 2, linhas 0 a 10).
    const area = novaMascara(20, 12, false);
    for (let x = 0.5; x < 12; x += 0.5) pintarTraco(area, { x, y: 9, raio: 1, cobrir: true, forma: "quadrado" });
    for (let y = 0.5; y < 10; y += 0.5) pintarTraco(area, { x: 1, y, raio: 1, cobrir: true, forma: "quadrado" });
    const fonte = [{ x: 10.5, y: 9, raio: 15 }];
    const m = mascaraDeVisao(20, 12, fonte, { paredes: [], area });
    assert.ok(vistoEm(m, 5.5, 9), "no mesmo braço: vê");
    assert.ok(vistoEm(m, 1, 9), "o canto do L: vê");
    assert.ok(!vistoEm(m, 1, 1.5), "o topo do braço vertical: a borda corta (não vê)");
    assert.ok(!vistoEm(m, 10.5, 4), "fora da área: nunca vê");
    const vazia = novaMascara(20, 12, false);
    assert.ok(vistoEm(mascaraDeVisao(20, 12, fonte, { paredes: [], area: vazia }), 10.5, 4), "área sem nada pintado: não restringe");
});

test("paredes vindas de fora: a linha vira paredes, as estragadas saem; a borracha apaga as de perto", () => {
    const linha = paredesDaLinha([{ x: 1, y: 1 }, { x: 4, y: 1 }, { x: 4, y: 1 }, { x: "a", y: 2 }, { x: 4, y: 5 }], 100);
    assert.deepEqual(linha, [{ x1: 1, y1: 1, x2: 4, y2: 1 }], "o ponto repetido e o estragado não viram parede");
    assert.equal(limparParede({ x1: -1, y1: 0, x2: 1, y2: 1 }), null, "fora do tabuleiro: recusada");
    assert.deepEqual(paredesSemAsDePerto([{ x1: 0, y1: 0, x2: 4, y2: 0 }, { x1: 0, y1: 3, x2: 4, y2: 3 }], 2, 0.2, 0.35), [{ x1: 0, y1: 3, x2: 4, y2: 3 }]);
});

import { colunasSemAsDoPonto, limparColuna } from "../../src/visao.ts";

test("colunas: uma coluna redonda ou quadrada faz sombra; a coluna em cima do token não o cega; conferência e borracha", () => {
    const fonte = [{ x: 4.5, y: 5.5, raio: 12 }];
    for (const forma of ["circulo", "quadrado"] as const) {
        const m = mascaraDeVisao(20, 12, fonte, { paredes: [], colunas: [{ x: 8, y: 5.5, rx: 1, ry: 1, forma }], area: null });
        assert.ok(vistoEm(m, 6.5, 5.5), `${forma}: antes da coluna, vê`);
        assert.ok(!vistoEm(m, 11.5, 5.5), `${forma}: atrás da coluna, não vê`);
        assert.ok(vistoEm(m, 11.5, 1.5), `${forma}: ao lado da sombra, vê`);
    }
    const emCima = mascaraDeVisao(20, 12, fonte, { paredes: [], colunas: [{ x: 4.5, y: 5.5, rx: 1, ry: 1, forma: "circulo" }], area: null });
    assert.ok(vistoEm(emCima, 9.5, 5.5), "um token dentro da coluna enxerga (ela é ignorada para ele)");
    assert.deepEqual(limparColuna({ x: 3, y: 4, rx: 0.5, ry: 0.5, forma: "quadrado" }), { x: 3, y: 4, rx: 0.5, ry: 0.5, forma: "quadrado" });
    assert.equal(limparColuna({ x: 3, y: 4, rx: 0, ry: 0.5, forma: "quadrado" }), null, "tamanho zero: recusada");
    assert.equal(limparColuna({ x: 3, y: 4, rx: 1, ry: 1, forma: "triangulo" }), null, "forma desconhecida: recusada");
    const lista = [{ x: 3, y: 3, rx: 1, ry: 1, forma: "circulo" as const }, { x: 10, y: 3, rx: 1, ry: 1, forma: "circulo" as const }];
    assert.equal(colunasSemAsDoPonto(lista, 3.5, 3, 0.35).length, 1, "a borracha apaga só a coluna embaixo dela");
});

import { fonteDaLuz, limparLuz, limparMetrosDeLuz, limparPontoDeLuz, luzesSemAsDoPonto, raioDoPontoDeLuz } from "../../src/visao.ts";
import { METROS_DO_PONTO_MAXIMO, RAIO_DO_PONTO_DE_LUZ, RAIO_MINIMO_DO_PONTO_DE_LUZ } from "../../src/config.ts";

test("paredes: a linha que passa EXATAMENTE pelo NÓ onde duas paredes se encontram não vaza (pedido do dono, 07/12/2026)", () => {
    // Um "L": uma parede desce até (5, 5) e outra sai de lá para a direita. A fonte fica fora do L; o alvo (7,625; 0,625), dentro dele, é um dos pontos que o cálculo
    // testa, e a linha até ele passa justo por (5, 5): antes, nenhuma das duas paredes contava a própria ponta e a visão vazava pelo nó.
    const paredes = [{ x1: 5, y1: 0, x2: 5, y2: 5 }, { x1: 5, y1: 5, x2: 10, y2: 5 }];
    const m = mascaraDeVisao(12, 10, [{ x: 3.5, y: 7.5, raio: 9 }], { paredes, area: null });
    assert.ok(!vistoEm(m, 7.6, 0.6), "o ponto atrás do nó não é visto");
    assert.ok(vistoEm(m, 3.5, 2.5) && vistoEm(m, 8.5, 7.5), "dos dois lados de fora do L, vê");
    // A linha deitada SOBRE a parede (as duas pontas nela) não corta: andar ao longo da parede continua permitido.
    const ao_longo = mascaraDeVisao(12, 10, [{ x: 0.5, y: 5 }].map((p) => ({ ...p, raio: 6 })), { paredes: [{ x1: 2, y1: 5, x2: 4, y2: 5 }], area: null });
    assert.ok(vistoEm(ao_longo, 5.1, 4.9) || vistoEm(ao_longo, 5.1, 5.1), "em volta da parede fina continua visível");
});

test("luzes: o alcance em metros vira casas; a parede corta a luz; conferência e borracha", () => {
    assert.deepEqual(fonteDaLuz({ x: 5.5, y: 5.5, metros: 12 }), { x: 5.5, y: 5.5, raio: 8 }, "12 m = 8 casas, do ponto da luz");
    const m = mascaraDeVisao(20, 12, [fonteDaLuz({ x: 5.5, y: 5.5, metros: 9 })], { paredes: [{ x1: 8, y1: 0, x2: 8, y2: 12 }], area: null });
    assert.ok(vistoEm(m, 7.5, 5.5) && !vistoEm(m, 9.5, 5.5), "a luz ilumina até a parede, não atrás dela");
    assert.deepEqual(limparPontoDeLuz({ x: 2, y: 3, metros: 6 }), { x: 2, y: 3, metros: 6 });
    assert.equal(limparPontoDeLuz({ x: 2, y: 3, metros: 0 }), null, "alcance zero: recusada");
    assert.equal(limparPontoDeLuz({ x: 2, y: 3, metros: 999 }), null, "alcance acima do máximo: recusada");
    assert.deepEqual(limparLuz({ id: 4, dono: "u1", x: 2, y: 3, metros: 6 }), { id: 4, dono: "u1", x: 2, y: 3, metros: 6 }, "o foco inteiro: número, dono, ponto e alcance");
    assert.equal(limparLuz({ x: 2, y: 3, metros: 6 }), null, "foco sem número nem dono: recusado");
    assert.equal(limparLuz({ id: 0, dono: "u1", x: 2, y: 3, metros: 6 }), null, "número inválido: recusado");
    assert.equal(limparMetrosDeLuz(0), 0, "a luz do token aceita 0 (apagar)");
    assert.equal(limparMetrosDeLuz(-1), null);
    assert.equal(luzesSemAsDoPonto([{ id: 1, dono: "m", x: 2, y: 2, metros: 6 }, { id: 2, dono: "m", x: 9, y: 9, metros: 6 }], 2.2, 2.1, 0.35).length, 1, "a borracha apaga só o foco clicado");
});

test("focos: o CÍRCULO do foco cresce com o alcance, até o tamanho máximo (pedido do dono, 08/12/2026)", () => {
    assert.equal(raioDoPontoDeLuz(0), RAIO_MINIMO_DO_PONTO_DE_LUZ, "luz mínima: círculo mínimo");
    assert.equal(raioDoPontoDeLuz(METROS_DO_PONTO_MAXIMO), RAIO_DO_PONTO_DE_LUZ, "no alcance máximo: o círculo máximo");
    assert.equal(raioDoPontoDeLuz(60), RAIO_DO_PONTO_DE_LUZ, "acima dele, não passa do máximo");
    assert.ok(raioDoPontoDeLuz(3) < raioDoPontoDeLuz(9) && raioDoPontoDeLuz(9) < raioDoPontoDeLuz(18), "luz maior, círculo maior");
    // A borracha segue o tamanho: 0,3 casa do centro pega o foco grande, mas não o pequeno (com tolerância 0).
    const foco = (metros: number) => [{ id: 1, dono: "m", x: 5, y: 5, metros }];
    assert.equal(luzesSemAsDoPonto(foco(24), 5.3, 5, 0).length, 0, "foco grande: apagado");
    assert.equal(luzesSemAsDoPonto(foco(3), 5.3, 5, 0).length, 1, "foco pequeno: fica");
});

import { limparPoligonos, poligonoDeVisao } from "../../src/visao.ts";

test("polígono de visão (08/12/2026): sem bloqueio é o círculo do alcance; a parede para os raios exatamente nela", () => {
    const pontos = (p: number[]) => Array.from({ length: p.length / 2 }, (_, i) => ({ x: p[2 * i], y: p[2 * i + 1] }));
    const livre = pontos(poligonoDeVisao({ x: 10, y: 10, raio: 4 }, 30, 30, null));
    assert.ok(livre.length >= 96, "muitos pontos na volta");
    assert.ok(livre.every((q) => Math.abs(Math.hypot(q.x - 10, q.y - 10) - 4) < 0.01), "todos no alcance");
    // Uma parede vertical em x = 12, de y = 8 a y = 12: os raios para a direita param nela.
    const comParede = pontos(poligonoDeVisao({ x: 10, y: 10, raio: 4 }, 30, 30, { paredes: [{ x1: 12, y1: 8, x2: 12, y2: 12 }], area: null }));
    assert.ok(comParede.some((q) => q.x === 12 && q.y >= 7.88 && q.y <= 12.12), "há ponto SOBRE a parede (os do meio dela, na mesma reta, saem para a mensagem ficar menor; a parede bloqueia 0,12 casa além de cada ponta)");
    assert.ok(!comParede.some((q) => q.x > 12.01 && Math.abs(q.y - 10) < 1.9), "nada passa da parede");
    // A BORDA DA SOMBRA é a reta que sai da fonte pela ponta (alongada) da parede (12; 7,88): há um ponto nessa reta, além da ponta (é ela que deixa a sombra reta).
    assert.ok(comParede.some((q) => q.x > 12.5 && Math.abs((q.y - 10) / (q.x - 10) - -2.12 / 2) < 0.01), "um ponto na reta da fonte pela ponta da parede, depois dela");
});

test("polígono de visão: a área visível corta; a coluna redonda faz sombra", () => {
    const area = novaMascara(30, 30, false);
    pintarTraco(area, { x: 10, y: 10, raio: 2, cobrir: true, forma: "quadrado" });
    const p = poligonoDeVisao({ x: 10, y: 10, raio: 6 }, 30, 30, { paredes: [], area });
    for (let i = 0; i < p.length; i += 2) assert.ok(Math.abs(p[i] - 10) <= 2.01 && Math.abs(p[i + 1] - 10) <= 2.01, "nenhum ponto fora da sala pintada");
    const c = poligonoDeVisao({ x: 10, y: 10, raio: 6 }, 30, 30, { paredes: [], colunas: [{ forma: "circulo", x: 13, y: 10, rx: 1, ry: 1 }], area: null });
    const q = Array.from({ length: c.length / 2 }, (_, i) => ({ x: c[2 * i], y: c[2 * i + 1] }));
    assert.ok(!q.some((p) => Math.abs(p.y - 10) < 0.3 && p.x > 12.05), "nada passa da coluna, na direção dela");
    assert.ok(q.some((p) => Math.abs(Math.hypot(p.x - 13, p.y - 10) - 1) < 0.01), "há pontos sobre a beira da coluna");
    assert.deepEqual(limparPoligonos([[1, 2, 3, 4, 5, 6], [1, 2], "x", [1, 2, 3, Number.NaN, 5, 6]]), [[1, 2, 3, 4, 5, 6]], "a limpeza descarta os estragados");
});

import { paredesQueBloqueiam, portaPerto } from "../../src/visao.ts";

test("portas e janelas (08/12/2026): a porta fechada bloqueia e a aberta não; a janela não bloqueia quem está nela ou do lado", () => {
    const porta = limparParede({ x1: 5, y1: 2, x2: 5, y2: 8, tipo: "porta" });
    assert.deepEqual(porta, { x1: 5, y1: 2, x2: 5, y2: 8, tipo: "porta", aberta: false }, "a porta nasce fechada");
    assert.equal(limparParede({ x1: 1, y1: 1, x2: 2, y2: 1, tipo: "outra" })?.tipo, undefined, "tipo desconhecido vira parede comum");
    const longe = { x: 2.5, y: 5.5, raio: 6, lado: 1 }; // (um token na casa 2: a porta e a janela estão na linha x = 5)
    assert.equal(paredesQueBloqueiam([porta!], longe).length, 1, "porta fechada bloqueia");
    assert.equal(paredesQueBloqueiam([{ ...porta!, aberta: true }], longe).length, 0, "porta aberta não bloqueia");
    const janela = { x1: 5, y1: 2, x2: 5, y2: 8, tipo: "janela" as const };
    assert.equal(paredesQueBloqueiam([janela], longe).length, 1, "janela bloqueia quem está a 2 casas");
    assert.equal(paredesQueBloqueiam([janela], { x: 4.5, y: 5.5, raio: 6, lado: 1 }).length, 0, "não bloqueia quem está na casa do lado (4)");
    assert.equal(paredesQueBloqueiam([janela], { x: 5.5, y: 5.5, raio: 6, lado: 1 }).length, 0, "nem quem está do outro lado, encostado (5)");
    assert.equal(paredesQueBloqueiam([{ x1: 5.5, y1: 2, x2: 5.5, y2: 8, tipo: "janela" }], { x: 5.5, y: 5.5, raio: 6, lado: 1 }).length, 0, "nem quem está EM CIMA dela");
    assert.equal(paredesQueBloqueiam([janela], { x: 3.5, y: 0.5, raio: 6, lado: 1 }).length, 1, "na diagonal longe da janela, bloqueia");
    // Na máscara: o token longe não vê atrás da janela; o encostado vê.
    assert.equal(vistoEm(mascaraDeVisao(12, 10, [longe], { paredes: [janela], area: null }), 7.5, 5.5), false);
    assert.equal(vistoEm(mascaraDeVisao(12, 10, [{ x: 4.5, y: 5.5, raio: 6, lado: 1 }], { paredes: [janela], area: null }), 7.5, 5.5), true);
    // portaPerto acha só PORTAS, dentro da tolerância.
    assert.equal(portaPerto([janela, porta!], 5.2, 4, 0.5), 1);
    assert.equal(portaPerto([janela, porta!], 6, 4, 0.5), -1);
});

test("2ª rodada de portas e janelas (08/12/2026): a janela só abre a visão de quem está NO MESMO TILE; a fresta entre duas linhas não vaza", () => {
    const janela = { x1: 5, y1: 2, x2: 5, y2: 8, tipo: "janela" as const };
    assert.equal(paredesQueBloqueiam([janela], { x: 3.5, y: 5.5, raio: 6, lado: 1 }).length, 1, "a casa VIZINHA da casa da janela já não vê (antes via)");
    assert.equal(paredesQueBloqueiam([janela], { x: 4.5, y: 5.5, raio: 6, lado: 1 }).length, 0, "a casa encostada na linha da janela vê");
    assert.equal(paredesQueBloqueiam([janela], { x: 4.5, y: 8.5, raio: 6, lado: 1 }).length, 1, "só a QUINA encostada na ponta da janela não vale");
    assert.equal(paredesQueBloqueiam([janela], { x: 4.5, y: 5.5, raio: 6 }).length, 1, "um foco de luz (sem lado) não está em janela nenhuma");
    // Uma PORTA e uma JANELA desenhadas em separado, com uma FRESTA de 0,05 casa entre as pontas: a visão não passa por ela.
    const porta = { x1: 6, y1: 2, x2: 6, y2: 5, tipo: "porta" as const, aberta: false };
    const vidro = { x1: 6, y1: 5.05, x2: 6, y2: 8, tipo: "janela" as const };
    const fonte = { x: 3.5, y: 5.025, raio: 8, lado: 1 };
    assert.equal(vistoEm(mascaraDeVisao(12, 10, [fonte], { paredes: [porta, vidro], area: null }), 9.5, 5.025), false, "a máscara não vê pela fresta");
    const p = poligonoDeVisao(fonte, 12, 10, { paredes: [porta, vidro], area: null });
    for (let i = 0; i < p.length; i += 2) assert.ok(!(p[i] > 6.05 && Math.abs(p[i + 1] - 5.025) < 0.5), `o polígono não passa pela fresta (${p[i]}, ${p[i + 1]})`);
});
