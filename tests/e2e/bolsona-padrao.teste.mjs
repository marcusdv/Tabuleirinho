// Teste e2e: o PADRÃO DA BOLSONA (06/12/2026), no modo LOCAL. Rodar: npm run test:e2e -- bolsona-padrao  (precisa do servidor: npm run dev).
//
// Na bolsa em tela cheia, cada aba tem no alto uma LINHA DE AÇÕES com o botão principal, todos com a mesma cara (32 px de altura; src/css/bolsonaPadrao.css).
// Na aba Tokens, a SETA ao lado do título "Criar token" (o padrão de recolher dos painéis) recolhe a criação: sobra o título e os tokens tomam a largura toda; o navegador lembra.
// Na aba Notas, o "+ Nova nota" vem antes do tipo, no estilo dos outros botões (não mais dourado), e a lista ocupa a largura toda.
import { abrirPagina, lancar, ok, terminar } from "./ajuda.mjs";

const nav = await lancar();
const p = await nav.newPage({ viewport: { width: 1400, height: 800 } });
const erros = [];
p.on("pageerror", (e) => erros.push(String(e)));
await abrirPagina(p);
await p.click("#bolsa-gerenciar");
await p.waitForTimeout(300);

const altura = (seletor) => p.locator(seletor).evaluate((el) => Math.round(el.getBoundingClientRect().height));
const largura = (seletor) => p.locator(seletor).evaluate((el) => Math.round(el.getBoundingClientRect().width));

// ================= 1) Tokens: a seta do título "Criar token" recolhe e abre a criação
await p.click("#bolsa-aba-tokens");
ok("1a) o título 'Criar token' tem a seta de recolher, aberta (a criação à vista)", (await p.locator("#bolsa-criar-cabecalho h3").textContent()) === "Criar token" && (await p.getAttribute("#bolsa-criar-alternar", "aria-expanded")) === "true" && (await p.locator("#bolsa-nome").isVisible()));
const larguraAntes = await largura("#bolsa-conteudo");
await p.click("#bolsa-criar-alternar");
await p.waitForTimeout(200);
ok("1b) clicar recolhe: sobra o título, e os tokens descem e tomam a largura toda", (await p.locator("#bolsa-criar-cabecalho").isVisible()) && (await p.locator("#bolsa-nome").isHidden()) && (await largura("#bolsa-conteudo")) > larguraAntes + 200 && (await p.getAttribute("#bolsa-criar-alternar", "aria-expanded")) === "false", `${larguraAntes} -> ${await largura("#bolsa-conteudo")}`);
await abrirPagina(p);
await p.click("#bolsa-gerenciar");
await p.click("#bolsa-aba-tokens");
ok("1c) ao recarregar, a criação continua recolhida (o navegador lembra)", await p.locator("#bolsa-nome").isHidden());
await p.click("#bolsa-criar-cabecalho h3");
ok("1d) clicar no TÍTULO (o cabeçalho inteiro alterna) abre de novo", await p.locator("#bolsa-nome").isVisible());

// ================= 2) Os botões principais das abas têm a MESMA altura
await p.click("#bolsa-aba-fichas");
const hFicha = await altura("#bolsa-ficha-criar-botao");
await p.click("#bolsa-aba-notas");
const hNota = await altura("#notas-criar");
ok("2) '+ Criar ficha' e '+ Nova nota' têm 32 px de altura", hFicha === 32 && hNota === 32, JSON.stringify({ hFicha, hNota }));

// ================= 3) Notas: o botão vem antes do tipo, sem o dourado, e a lista ocupa a largura toda
const ordem = await p.evaluate(() => {
    const botao = document.getElementById("notas-criar");
    const tipo = document.getElementById("notas-novo-tipo");
    return Boolean(botao.compareDocumentPosition(tipo) & Node.DOCUMENT_POSITION_FOLLOWING);
});
ok("3a) o '+ Nova nota' vem ANTES do tipo e não tem mais o estilo dourado", ordem && !(await p.locator("#notas-criar").getAttribute("class")).includes("principal"));
ok("3b) a aba Notas usa a LARGURA TODA da bolsona (não fica presa na coluna estreita)", (await largura("#notas")) > 1000, String(await largura("#notas")));

await nav.close();
terminar(erros);
