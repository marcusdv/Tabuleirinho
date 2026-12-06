// Teste e2e: a ABA STATUS da bolsa em tela cheia (desde 06/12/2026; antes os status ficavam na aba Tokens): a PRÉVIA DAS BARRAS fica na coluna da esquerda com largura FIXA, com 1 status ou com
// vários, mesmo de nome comprido (não alarga a coluna nem empurra o editor de status); e a aba Tokens não tem mais os status. Rodar: npm run test:e2e -- previa-barras-largura (precisa do npm run dev).
import { abrirPagina, lancar, ok, recolherDados, terminar } from "./ajuda.mjs";

const nav = await lancar();
const p = await nav.newPage({ viewport: { width: 1400, height: 900 } });
const erros = [];
p.on("pageerror", (e) => erros.push(String(e)));
await abrirPagina(p);
await recolherDados(p);
await p.keyboard.press("q"); // (a bolsa em tela cheia)
await p.waitForTimeout(600);
const tokensSemStatus = (await p.locator("#bolsa-conteudo #bolsa-status, #bolsa-conteudo #bolsa-previa-barras").count()) === 0 && (await p.locator("#bolsa-status").isHidden());
await p.click("#bolsa-aba-status");
await p.waitForTimeout(300);
ok("0) a aba Tokens não tem os status; a aba Status os mostra", tokensSemStatus && (await p.locator("#bolsa-status").isVisible()) && (await p.locator("#bolsa-previa-barras").isVisible()));

const medir = () => p.evaluate(() => {
    const r = (s) => { const b = document.querySelector(s).getBoundingClientRect(); return { x: Math.round(b.x), larg: Math.round(b.width) }; };
    return { coluna: r("#bolsa-status-previa"), barras: r("#bolsa-previa-barras"), editor: r("#bolsa-status") };
});

const antes = await medir();
ok("1) com 1 status, a prévia das barras ocupa a coluna da esquerda (220 px)", antes.barras.larg === antes.coluna.larg && antes.coluna.larg === 220, JSON.stringify(antes));

for (const [nome, variavel] of [["Pontos de Concentração Longos", "PCL"], ["Inspiração Heroica", "IH"]]) {
    await p.click("#bolsa-status button:has-text('+ Status')");
    await p.waitForTimeout(200);
    const linhas = p.locator("#bolsa-status .status-tabela tbody tr");
    const campos = linhas.nth((await linhas.count()) - 1).locator('input[type="text"], input:not([type])');
    await campos.nth(0).fill(nome);
    await campos.nth(1).fill(variavel);
    await campos.nth(1).press("Tab");
    await p.waitForTimeout(250);
}
const depois = await medir();
ok("2) com 3 status (nomes compridos), a prévia das barras continua com a mesma largura", depois.barras.larg === antes.barras.larg && depois.coluna.larg === antes.coluna.larg, JSON.stringify(depois));
ok("3) e o editor de status não se mexeu (mesmo x e mesma largura)", depois.editor.x === antes.editor.x && depois.editor.larg === antes.editor.larg, `${JSON.stringify(antes.editor)} -> ${JSON.stringify(depois.editor)}`);

const codigo = terminar(erros);
await nav.close();
process.exit(codigo);
