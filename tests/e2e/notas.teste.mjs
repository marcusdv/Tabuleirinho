// Teste e2e: a aba NOTAS e a JANELA DA NOTA (06/12/2026). Rodar: npm run test:e2e -- notas
// (precisa do servidor: npm run dev). Modo local (sem servidor do jogo): as notas vivem só nesta aba do navegador.
//
// A subaba "Notas" da BOLSA mostra a lista; "+ Nova nota" cria uma e abre a JANELA já na edição, EM CIMA DO PAPEL do tipo (a folha tem a classe do tipo
// também na edição). Trocar o tipo na edição troca o papel na hora. Salvar volta à leitura com o texto formatado; Esc fecha a janela.
import { abrirPagina, lancar, ok, terminar } from "./ajuda.mjs";

const navegador = await lancar();
const p = await navegador.newPage({ viewport: { width: 1400, height: 800 } });
const erros = [];
p.on("pageerror", (e) => erros.push(String(e)));
await abrirPagina(p);

// 1) a subaba Notas da bolsa: a lista vazia com o aviso
await p.click("#bolsa-aba-notas");
ok("1a) clicar em 'Notas' (na bolsa) mostra a lista de notas e esconde os tokens", (await p.locator("#notas").isVisible()) && (await p.locator("#bolsa-conteudo").isHidden()));
ok("1b) sem notas, aparece o aviso de lista vazia", await p.locator("#notas-vazio").isVisible());

// 2) criar uma CARTA: a janela abre na edição, com o papel da carta
await p.selectOption("#notas-novo-tipo", "carta");
await p.click("#notas-criar");
await p.waitForSelector("#nota-janela:not([hidden])");
ok("2a) a janela da nota abre já na edição", await p.locator("#notas-campo-texto").isVisible());
ok("2b) na edição a folha JÁ tem o papel do tipo (carta)", ((await p.locator("#nota-folha").getAttribute("class")) ?? "").includes("nota-tipo-carta"));

// 3) trocar o tipo na edição troca o papel na hora
await p.selectOption("#notas-campo-tipo", "pergaminho");
ok("3) trocar o tipo para Pergaminho troca o papel na hora", ((await p.locator("#nota-folha").getAttribute("class")) ?? "").includes("nota-tipo-pergaminho"));

// 4) escrever e salvar: volta à leitura com o título e o texto formatado
await p.fill("#notas-campo-titulo", "Mapa do tesouro");
await p.fill("#notas-campo-texto", "# Ilha\nO **X** marca o lugar.");
await p.click('#notas-edicao button[type="submit"]');
await p.waitForSelector("#notas-leitura:not([hidden])");
ok("4a) a leitura mostra o título", (await p.locator("#notas-leitura .nota-titulo").innerText()) === "Mapa do tesouro");
ok("4b) o texto sai formatado (# vira título, ** vira negrito)", (await p.locator("#notas-leitura h3").innerText()) === "Ilha" && (await p.locator("#notas-leitura strong").innerText()) === "X");
ok("4c) a lista mostra a nota com o tipo novo", (await p.locator("#notas-lista .nota-item").count()) === 1 && (await p.locator("#notas-lista .nota-item-info").innerText()).startsWith("Pergaminho"));

// 4d) a lista de JOGADORES (um a um) aparece na edição
await p.click("#notas-editar");
ok("4d) na edição aparece a caixa 'Jogadores (um a um)'", await p.locator("#notas-pessoas").isVisible());
await p.click("#notas-cancelar");

// 5) Esc fecha a janela
await p.locator("#nota-janela-painel").focus();
await p.keyboard.press("Escape");
ok("5) Esc fecha a janela da nota", await p.locator("#nota-janela").isHidden());

// 6) o botão FILTROS da bolsinha: esconde a pesquisa e a linha de ordem/grupos, e o navegador lembra ao recarregar
await p.click("#bolsa-aba-tokens");
ok("6a) com os filtros à vista, a pesquisa aparece", await p.locator("#bolsa-busca").isVisible());
await p.click("#bolsa-filtros-botao");
ok("6b) 'Filtros' esconde a pesquisa e a linha de ordem/grupos", (await p.locator("#bolsa-busca").isHidden()) && (await p.locator("#bolsa-organizar").isHidden()));
await p.reload();
await p.waitForFunction(() => window.__tabuleirinho?.pronto);
ok("6c) depois de recarregar, os filtros continuam escondidos", (await p.locator("#bolsa-busca").isHidden()) && (await p.locator("#bolsa-filtros-botao").getAttribute("aria-pressed")) === "false");
await p.click("#bolsa-filtros-botao");
ok("6d) clicar de novo mostra os filtros", await p.locator("#bolsa-busca").isVisible());

ok("7) nenhum erro de JavaScript durante o teste", erros.length === 0, erros.join(" | "));
const codigo = terminar(erros);
await navegador.close();
process.exitCode = codigo;
