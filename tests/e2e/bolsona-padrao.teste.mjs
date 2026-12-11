// Teste e2e: o PADRÃO DA BOLSONA (06/12/2026), no modo LOCAL. Rodar: npm run test:e2e -- bolsona-padrao  (precisa do servidor: npm run dev).
//
// Na bolsa em tela cheia, cada aba tem no alto uma LINHA DE AÇÕES com o botão principal, todos com a mesma cara (32 px de altura; src/css/bolsonaPadrao.css).
// Na aba Tokens, o "+ Criar token" fica no mesmo lugar do "+ Criar ficha" e do "+ Criar nota" e abre a JANELA FLUTUANTE de criação (4ª rodada de 09/12/2026; antes, uma coluna recolhível).
// Na aba Notas, o "+ Criar nota" vem antes do tipo, no estilo dos outros botões (não mais dourado), e a lista ocupa a largura toda.
import { abrirPagina, lancar, ok, terminar } from "./ajuda.mjs";

const nav = await lancar();
const p = await nav.newPage({ viewport: { width: 1400, height: 800 } });
const erros = [];
p.on("pageerror", (e) => erros.push(String(e)));
await abrirPagina(p);
await p.click("#lateral-abrir-bolsona");
await p.waitForTimeout(300);

const altura = (seletor) => p.locator(seletor).evaluate((el) => Math.round(el.getBoundingClientRect().height));
const largura = (seletor) => p.locator(seletor).evaluate((el) => Math.round(el.getBoundingClientRect().width));

// ================= 1) Tokens: o "+ Criar token" (4ª rodada de 09/12/2026) fica na linha de ações e abre a JANELA FLUTUANTE de criação; a lista usa a largura toda
await p.click("#bolsa-aba-tokens");
const caixa = (seletor) => p.locator(seletor).evaluate((el) => { const r = el.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y) }; });
ok("1a) a criação começa FECHADA e a lista de tokens toma a largura toda", (await p.locator("#bolsa-criar").isHidden()) && (await largura("#bolsa-conteudo")) > 1200, String(await largura("#bolsa-conteudo")));
const lugarToken = await caixa("#bolsa-criar-token-botao");
await p.click("#bolsa-criar-token-botao");
ok("1b) o '+ Criar token' abre a janela 'Criar token' com o formulário", (await p.locator("#bolsa-criar-titulo").textContent()) === "Criar token" && (await p.locator("#bolsa-nome").isVisible()));
await p.click("#bolsa-criar-fechar");
ok("1c) o ✕ fecha a janela (a bolsona continua)", (await p.locator("#bolsa-criar").isHidden()) && (await p.locator("#bolsa.expandida").count()) === 1);
await p.click("#bolsa-aba-fichas");
const lugarFicha = await caixa("#bolsa-ficha-criar-botao");
await p.click("#bolsa-aba-notas");
const lugarNota = await caixa("#notas-criar");
ok("1d) '+ Criar token', '+ Criar ficha' e '+ Criar nota' ficam no MESMO lugar", [lugarFicha, lugarNota].every((l) => Math.abs(l.x - lugarToken.x) < 2 && Math.abs(l.y - lugarToken.y) < 2), JSON.stringify({ lugarToken, lugarFicha, lugarNota }));

// ================= 2) Os botões principais das abas têm a MESMA altura
await p.click("#bolsa-aba-tokens");
const hToken = await altura("#bolsa-criar-token-botao");
await p.click("#bolsa-aba-fichas");
const hFicha = await altura("#bolsa-ficha-criar-botao");
await p.click("#bolsa-aba-notas");
const hNota = await altura("#notas-criar");
ok("2) '+ Criar token', '+ Criar ficha' e '+ Criar nota' têm 32 px de altura", hToken === 32 && hFicha === 32 && hNota === 32, JSON.stringify({ hToken, hFicha, hNota }));

// ================= 3) Notas: SEM o seletor de tipo (3ª rodada de 09/12/2026: o tipo se escolhe dentro da nota), sem o dourado, e a lista ocupa a largura toda
const semTipo = await p.evaluate(() => document.getElementById("notas-novo-tipo") === null);
ok("3a) o '+ Criar nota' está sozinho (sem o seletor de tipo) e não tem o estilo dourado", semTipo && !(await p.locator("#notas-criar").getAttribute("class")).includes("principal"));
ok("3b) a aba Notas usa a LARGURA TODA da bolsona (não fica presa na coluna estreita)", (await largura("#notas")) > 1000, String(await largura("#notas")));

await nav.close();
terminar(erros);
