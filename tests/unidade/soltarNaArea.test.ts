// Testes RÁPIDOS de SOLTAR UM DANO OU UMA CURA DO CHAT NUMA ÁREA (11/12/2026): qual área está sob o ponto (a de cima; emanações não contam) e quais tokens estão dentro dela.
// Rodar: npm run test:unidade
import { test } from "node:test";
import assert from "node:assert/strict";
import { areaNoPonto } from "../../src/desenhos.ts";
import { estado, tokensNaArea, type Desenho, type Token } from "../../src/estado.ts";

const token = (id: number, col: number, row: number, extra: Partial<Token> = {}): Token => ({
    id, nome: "Goblin", imagem: null, col, row, cor: 0x2a4a7a, corBorda: 0xffffff, size: 1, condicoes: [], guardado: false, favorito: false, grupos: [], ficha: null,
    status: [], valores: [], copiaDe: null, mapa: null, ...extra,
});
// Um cubo de 3 casas saindo na diagonal (↘) do canto (10, 10): cobre as colunas e linhas 10, 11 e 12.
const cubo = { id: 1, tipo: "area", cor: 0xff0000, forma: "cubo", x: 10, y: 10, angulo: Math.PI / 4, casas: 3, bloco: 1 } as Desenho & { tipo: "area" };
const esfera = { id: 2, tipo: "area", cor: 0x00ff00, forma: "circulo", x: 12, y: 12, angulo: 0, casas: 1, bloco: 1 } as Desenho & { tipo: "area" };
const emanacao = { id: 3, tipo: "area", cor: 0x0000ff, forma: "emanacao", x: 30, y: 30, angulo: 0, casas: 2, bloco: 1 } as Desenho & { tipo: "area" };
const livre: Desenho = { id: 4, tipo: "livre", cor: 0xffffff, pontos: [{ x: 20, y: 20 }] } as Desenho;

test("areaNoPonto: acha a área cuja casa contém o ponto; fora dela, null", () => {
    assert.equal(areaNoPonto([cubo], { x: 11.5, y: 11.2 })?.id, 1);
    assert.equal(areaNoPonto([cubo], { x: 13.1, y: 11 }), null); // (a coluna 13 está fora)
    assert.equal(areaNoPonto([livre], { x: 20, y: 20 }), null); // (só áreas de efeito contam)
});

test("areaNoPonto: com duas áreas no mesmo lugar, vale a de CIMA (a última da lista)", () => {
    assert.equal(areaNoPonto([cubo, esfera], { x: 12.5, y: 12.5 })?.id, 2);
    assert.equal(areaNoPonto([esfera, cubo], { x: 12.5, y: 12.5 })?.id, 1);
});

test("areaNoPonto: EMANAÇÃO não conta (pedido do dono)", () => {
    assert.equal(areaNoPonto([emanacao], { x: 30.5, y: 30.5 }), null);
    assert.equal(areaNoPonto([cubo, emanacao], { x: 11.5, y: 11.5 })?.id, 1, "a emanação por cima não esconde a área de baixo");
});

test("tokensNaArea: os tokens à vista com pelo menos uma casa dentro; grandes contam pela borda; guardados e de outro mapa ficam de fora", () => {
    estado.tokens.length = 0;
    estado.tokens.push(
        token(1, 10, 10), // dentro
        token(2, 12, 12), // dentro (o canto)
        token(3, 13, 10), // fora (logo à direita)
        token(4, 8, 8, { size: 3 }), // grande: ocupa 8..10, encosta na casa (10, 10)
        token(5, 11, 11, { guardado: true }), // na bolsa: não está no mapa
        token(6, 11, 11, { copiaDe: 99, mapa: "outro-mapa" }), // peça de outro mapa
    );
    assert.deepEqual(tokensNaArea(cubo).map((t) => t.id).sort((a, b) => a - b), [1, 2, 4]);
    estado.tokens.length = 0;
});
