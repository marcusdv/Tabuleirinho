// Teste e2e: o painel de DADOS (08/12/2026: um painel da PILHA da esquerda, aberto pelo ícone de dado da barra do topo; antes era uma barra em cima do campo de mensagem do chat).
// Escreve-se a FÓRMULA (a mesma conta do "/r") ou clica-se num DADO RÁPIDO (com quantidade e modificador), escolhe-se Livre ou Secreta, rola; embaixo, as 5 rolagens recentes. Rodar: npm run test:e2e -- dados (precisa do npm run dev).
// A lógica das contas está nos testes de unidade (formulas).
import { abrirPagina, lancar, ok, terminar } from "./ajuda.mjs";

const navegador = await lancar();
const p = await navegador.newPage({ viewport: { width: 1400, height: 800 } });
const erros = [];
p.on("pageerror", (e) => erros.push(String(e)));
await abrirPagina(p, "", { aba: "chat" });

const cartoes = p.locator(".chat-mensagem.chat-rolagem");
const recentes = () => p.locator("#dados-historico li").allInnerTexts();
const sorteio = (v) => p.evaluate((v) => { Math.random = () => v; }, v); // (modo local: o navegador sorteia)
const rolarCom = async (formula, como = "enter") => {
    await p.fill("#dados-formula", formula);
    if (como === "enter") await p.press("#dados-formula", "Enter");
    else await p.click("#dados-rolar");
    await p.waitForTimeout(400); // (a pausa das rolagens e o limite anti-spam)
};

// ================= 1) onde fica: um painel da pilha, aberto pelo ícone do topo; nada de dados no chat
ok("1a) a barra de dados saiu do chat", (await p.locator("#chat #dados").count()) === 0 && (await p.locator("#pilha > #dados").count()) === 1);
ok("1b) começa FECHADO (some da coluna) e o ícone de dado está no topo", !(await p.locator("#dados").isVisible()) && (await p.locator('#barra-paineis [data-painel="dados"]').isVisible()));
await p.click('#barra-paineis [data-painel="dados"]'); await p.waitForTimeout(450);
ok("1c) o ícone abre o painel (e fica destacado)", (await p.locator("#dados-formula").isVisible()) && (await p.getAttribute('#barra-paineis [data-painel="dados"]', "aria-pressed")) === "true");
ok("1d) ao abrir: fórmula 1d20, Livre escolhido, nenhuma rolagem recente", (await p.inputValue("#dados-formula")) === "1d20" && (await p.getAttribute('#dados [data-modo="livre"]', "aria-pressed")) === "true" && (await p.locator("#dados-historico-vazio").isVisible()));

// ================= 2) rolar: Enter no campo ou o botão; o resultado vai ao chat e às recentes
await sorteio(0.5);
const antes = await cartoes.count();
await rolarCom("1d20+5");
ok("2a) Enter no campo rola: um cartão novo no chat (0,5 → 11, +5 = 16)", (await cartoes.count()) === antes + 1 && (await cartoes.last().locator(".chat-total").innerText()).trim() === "16");
ok("2b) a rolagem aparece nas recentes (fórmula e total)", (await recentes())[0]?.replace(/\s+/g, " ") === "1d20 + 5 16", JSON.stringify(await recentes()));
await rolarCom("2d6+3", "botao");
ok("2c) o botão Rolar também rola, e a mais nova fica EM CIMA", (await recentes()).length === 2 && (await recentes())[0].startsWith("2d6 + 3"), JSON.stringify(await recentes()));

// ================= 3) fórmula errada: erro embaixo do campo, nada é rolado
{
    const n = await cartoes.count();
    await rolarCom("2x+");
    ok("3a) uma conta inválida mostra o erro e não rola", (await p.locator("#dados-erro").isVisible()) && (await p.getAttribute("#dados-formula", "aria-invalid")) === "true" && (await cartoes.count()) === n);
    await p.type("#dados-formula", "1");
    ok("3b) voltar a digitar apaga o erro", !(await p.locator("#dados-erro").isVisible()));
}

// ================= 4) Secreta: o cartão ganha a cara de secreta e a recente o marcador
await p.click('#dados [data-modo="secreta"]');
ok("4a) Secreta fica escolhida (e Livre não)", (await p.getAttribute('#dados [data-modo="secreta"]', "aria-pressed")) === "true" && (await p.getAttribute('#dados [data-modo="livre"]', "aria-pressed")) === "false");
await rolarCom("1d8");
ok("4b) a rolagem secreta sai como secreta no chat e com o marcador nas recentes", (await cartoes.last().evaluate((c) => c.classList.contains("chat-secreta"))) && /secreta/i.test((await recentes())[0] ?? ""), JSON.stringify(await recentes()));
await p.click('#dados [data-modo="livre"]');

// ================= 5) só as 5 mais recentes; o "/r" do chat também entra; clicar numa recente reusa a fórmula
for (const f of ["1d4", "1d6", "1d10"]) await rolarCom(f);
await p.fill("#chat-texto", "/r 1d12"); await p.press("#chat-texto", "Enter"); await p.waitForTimeout(400);
const cinco = await recentes();
ok("5a) no máximo 5 recentes, e o '/r' do chat também conta", cinco.length === 5 && cinco[0].startsWith("1d12") && cinco[4].startsWith("2d6 + 3"), JSON.stringify(cinco));
await p.locator("#dados-historico li button").nth(2).click();
ok("5b) clicar numa recente põe a fórmula de volta no campo", (await p.inputValue("#dados-formula")) === "1d6");

// ================= 5c) ROLAGEM RÁPIDA (08/12/2026): um botão por dado, com quantidade e modificador (− e +)
ok("5c) há os 8 dados rápidos (d4 a d1000)", (await p.locator("#dados-rapidos .dados-rapido").allInnerTexts()).join() === "d4,d6,d8,d10,d12,d20,d100,d1000");
await p.click("#dados-qtd-mais");
for (let i = 0; i < 3; i++) await p.click("#dados-mod-mais");
ok("5d) o + da quantidade e do modificador sobem (2 e 3) e a dica do dado mostra a conta", (await p.inputValue("#dados-qtd")) === "2" && (await p.inputValue("#dados-mod")) === "3" && (await p.getAttribute('#dados-rapidos [data-lados="6"]', "title")) === "Rolar 2d6+3");
{
    await sorteio(0.5);
    const n = await cartoes.count();
    await p.click('#dados-rapidos [data-lados="6"]'); await p.waitForTimeout(400);
    ok("5e) clicar no d6 rola 2d6+3 (0,5 → 4 e 4, +3 = 11) e a conta fica no campo da fórmula", (await cartoes.count()) === n + 1 && (await cartoes.last().locator(".chat-total").innerText()).trim() === "11" && (await p.inputValue("#dados-formula")) === "2d6+3");
}
await p.click("#dados-qtd-menos"); await p.click("#dados-qtd-menos");
ok("5f) a quantidade não desce de 1", (await p.inputValue("#dados-qtd")) === "1");
await p.fill("#dados-mod", "-500"); await p.press("#dados-mod", "Tab");
ok("5g) um modificador fora do limite volta ao limite (-99) e o negativo aparece na dica", (await p.inputValue("#dados-mod")) === "-99" && (await p.getAttribute('#dados-rapidos [data-lados="20"]', "title")) === "Rolar 1d20-99");
// O DESLIZANTE (3ª rodada de 09/12/2026): as posições são 1 a 10 e depois 20, 30, 40; o modificador fora da escala (-99) deixa o deslizante na ponta.
await p.locator("#dados-qtd-deslizante").evaluate((d) => { d.value = "10"; d.dispatchEvent(new Event("input")); });
ok("5h) o deslizante da quantidade: a 11ª posição vale 20, e o − volta de 1 em 1 (19)", (await p.inputValue("#dados-qtd")) === "20" && (await p.click("#dados-qtd-menos"), (await p.inputValue("#dados-qtd")) === "19"));
ok("5i) o modificador -99 (digitado) deixa o deslizante na primeira posição (-40)", (await p.inputValue("#dados-mod-deslizante")) === "0");

// ================= 6) fechar pelo cabeçalho
await p.click("#dados-alternar"); await p.waitForTimeout(450);
ok("6) o botão do cabeçalho fecha o painel (e o ícone deixa de estar destacado)", !(await p.locator("#dados").isVisible()) && (await p.getAttribute('#barra-paineis [data-painel="dados"]', "aria-pressed")) === "false");

ok("7) nenhum erro de JavaScript", erros.length === 0, erros.join(" | "));
const codigo = terminar(erros);
await navegador.close();
process.exitCode = codigo;
