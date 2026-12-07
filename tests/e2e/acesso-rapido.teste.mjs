// Teste e2e: ROLAGENS ENCADEADAS e BARRA DE ACESSO RÁPIDO (06/12/2026), no modo LOCAL. Rodar: npm run test:e2e -- acesso-rapido
// (precisa do servidor: npm run dev).
//
// Na ficha, `(Ataque)[..](Dano)[..]{dano}(Fogo)[..]{dano}` COLADAS formam uma corrente: o cartão de cada uma no chat tem o botão "Rolar <próxima>".
// Botão direito numa rolagem da ficha: "Adicionar ao acesso rápido" (o menu mostra só títulos, sem descrição). A barra tem 9 espaços fixos no pé do mapa:
// clique ou tecla 1 a 9 rola; arrastar troca dois espaços de lugar; botão direito no espaço muda a COR e o ÍCONE (no canto de cima à direita); a ABA da seta (no topo
// da barra, só aparece com o mouse em cima) oculta a barra, sobrando só a aba no rodapé da tela (e o navegador lembra).
import { abrirPagina, escNaFicha, escolherAba, lancar, ok, terminar, criarFichaFechada } from "./ajuda.mjs";

const nav = await lancar();
const p = await nav.newPage({ viewport: { width: 1400, height: 800 } });
const erros = [];
p.on("pageerror", (e) => erros.push(String(e)));
await abrirPagina(p);

const espaco = (n) => p.locator(`#acesso-rapido-espacos [data-numero="${n}"]`);
const mensagens = () => p.locator("#chat .chat-mensagem").count();
const ultima = () => p.locator("#chat .chat-mensagem").last();
async function esperarMensagens(quantas) {
    await p.waitForFunction((n) => document.querySelectorAll("#chat .chat-mensagem").length >= n, quantas, { timeout: 3000 }).catch(() => {});
}

// ================= 0) a barra começa com os 9 espaços VAZIOS, à vista
ok("0a) a barra de acesso rápido aparece com 9 espaços vazios", (await p.locator("#acesso-rapido-espacos .acesso-rapido-espaco.vazio").count()) === 9 && (await p.locator("#acesso-rapido-espacos").isVisible()));

// ================= 1) uma ficha com uma CORRENTE e uma rolagem sozinha (salva: o modo local rola a ficha SALVA)
await p.click("#bolsa-aba-fichas");
await criarFichaFechada(p);
await p.locator(".bolsa-doc").dblclick();
await p.fill("#editor-ficha-texto", "FOR:: 16\n(Ataque)[1d20 + FOR](Dano)[1d8 + FOR]{dano}(Fogo)[1d6]{dano}\n(Sozinha)[1d4]");
await p.click("#editor-ficha-salvar");
await p.waitForTimeout(300);

// ================= 2) o menu do botão direito: só títulos, e "Adicionar ao acesso rápido"
await p.locator('#editor-ficha-rolagens li[data-rolagem="0"]').click({ button: "right" });
ok("2a) o menu de rolagem abre SEM as descrições (só os títulos)", (await p.locator("#menu-rolagem").isVisible()) && (await p.locator("#menu-rolagem .menu-rolagem-detalhe").count()) === 0);
await p.locator("#menu-rolagem button", { hasText: "Adicionar ao acesso rápido" }).click();
await p.locator('#editor-ficha-rolagens li[data-rolagem="3"]').click({ button: "right" });
await p.locator("#menu-rolagem button", { hasText: "Adicionar ao acesso rápido" }).click();
ok("2b) as duas rolagens foram para os espaços 1 e 2", (await espaco(1).innerText()).includes("Ataque") && (await espaco(2).innerText()).includes("Sozinha"), `${await espaco(1).innerText()} | ${await espaco(2).innerText()}`);
await p.locator('#editor-ficha-rolagens li[data-rolagem="0"]').click({ button: "right" });
ok("2c) numa rolagem que já está na barra, o menu oferece 'Tirar do acesso rápido'", await p.locator("#menu-rolagem button", { hasText: "Tirar do acesso rápido" }).isVisible());
await p.keyboard.press("Escape");
await escNaFicha(p);
await escolherAba(p, "chat");

// ================= 3) a CORRENTE: o espaço 1 rola o Ataque; o cartão tem "Rolar Dano"; o do Dano tem "Rolar Fogo"; o do Fogo não tem botão
let antes = await mensagens();
await espaco(1).click();
await esperarMensagens(antes + 1);
ok("3a) clicar no espaço 1 rola o Ataque, e o cartão tem o botão 'Rolar Dano'", (await mensagens()) === antes + 1 && (await ultima().locator(".chat-seguinte").innerText()) === "Rolar Dano");
await ultima().locator(".chat-seguinte").click();
await esperarMensagens(antes + 2);
ok("3b) o botão rola o Dano, e o cartão dele tem 'Rolar Fogo'", (await mensagens()) === antes + 2 && (await ultima().locator(".chat-seguinte").innerText()) === "Rolar Fogo");
await ultima().locator(".chat-seguinte").click();
await esperarMensagens(antes + 3);
ok("3c) o Fogo é o fim da corrente: o cartão dele não tem botão", (await mensagens()) === antes + 3 && (await ultima().locator(".chat-seguinte").count()) === 0);

// ================= 4) a TECLA 2 rola o espaço 2 (a rolagem sozinha: sem botão de próxima)
await p.evaluate(() => document.activeElement?.blur());
antes = await mensagens();
await p.keyboard.press("2");
await esperarMensagens(antes + 1);
ok("4) a tecla 2 rola 'Sozinha' (e o cartão dela não tem botão de próxima)", (await mensagens()) === antes + 1 && (await ultima().innerText()).includes("Sozinha") && (await ultima().locator(".chat-seguinte").count()) === 0);

// ================= 5) ARRASTAR o espaço 1 até o 5: troca de lugar
await espaco(1).dragTo(espaco(5));
ok("5) arrastar o espaço 1 até o 5 leva o Ataque para o 5 (e o 1 fica vazio)", (await espaco(5).innerText()).includes("Ataque") && (await espaco(1).getAttribute("class")).includes("vazio"));

// ================= 6) COR e ÍCONE pelo botão direito no espaço
await espaco(5).click({ button: "right" });
ok("6a) o menu do espaço tem as seções Cor e Ícone", (await p.locator("#menu-rolagem .acesso-rapido-personalizar").isVisible()) && (await p.locator("#menu-rolagem .acesso-rapido-amostras").count()) === 2);
await p.locator("#menu-rolagem .acesso-rapido-amostras").first().locator(".acesso-rapido-amostra").nth(1).click();
await p.locator('#menu-rolagem .acesso-rapido-amostra[title="Alvo"]').click();
ok("6b) escolher NÃO fecha o menu", await p.locator("#menu-rolagem").isVisible());
await p.keyboard.press("Escape");
const caixa = await espaco(5).boundingBox();
const icone = await espaco(5).locator(".acesso-rapido-icone").boundingBox();
ok("6c) o espaço ganhou a cor e o ícone", ((await espaco(5).getAttribute("class")) ?? "").includes("com-cor") && icone !== null);
ok("6d) o ícone fica no canto de CIMA à DIREITA do espaço", icone && icone.x + icone.width > caixa.x + caixa.width - 6 && icone.y < caixa.y + 6, JSON.stringify({ caixa, icone }));

// ================= 7) a ABA de ocultar: invisível até o mouse passar pela barra; fica no TOPO da barra; oculta, sobra só ela no RODAPÉ da tela (e o navegador lembra)
const opacidadeDaAba = () => p.evaluate(() => getComputedStyle(document.getElementById("acesso-rapido-alternar")).opacity);
await p.mouse.move(700, 200);
await p.waitForTimeout(250);
ok("7a) sem o mouse na barra, a aba de ocultar fica invisível", (await opacidadeDaAba()) === "0");
await espaco(3).hover();
await p.waitForTimeout(250);
const barra = await p.locator("#acesso-rapido").boundingBox();
const aba = await p.locator("#acesso-rapido-alternar").boundingBox();
ok("7b) com o mouse na barra, a aba aparece no meio do TOPO dela", (await opacidadeDaAba()) === "1" && Math.abs(aba.y + aba.height - barra.y) <= 2 && Math.abs(aba.x + aba.width / 2 - (barra.x + barra.width / 2)) <= 2, JSON.stringify({ barra, aba }));
await p.click("#acesso-rapido-alternar");
await p.mouse.move(700, 200);
await p.waitForTimeout(250);
const abaOculta = await p.locator("#acesso-rapido-alternar").boundingBox();
ok("7c) oculta: os espaços somem e a aba fica à vista, colada no rodapé da tela", (await p.locator("#acesso-rapido-espacos").isHidden()) && (await opacidadeDaAba()) === "1" && Math.abs(abaOculta.y + abaOculta.height - 800) <= 1, JSON.stringify(abaOculta));
await abrirPagina(p);
ok("7d) ao recarregar, a barra continua oculta", (await p.locator("#acesso-rapido-espacos").isHidden()) && (await p.getAttribute("#acesso-rapido-alternar", "aria-expanded")) === "false");
await p.click("#acesso-rapido-alternar");
ok("7e) a aba mostra a barra de novo", await p.locator("#acesso-rapido-espacos").isVisible());
// MODO LOCAL não guarda a barra (06/12/2026): guardada, ela trazia de volta rolagens de um teste antigo (as fichas de exemplo renascem com os mesmos números).
ok("7f) no modo LOCAL, ao recarregar, os 9 espaços voltam VAZIOS (a barra não é guardada no navegador)", (await p.locator("#acesso-rapido-espacos .acesso-rapido-espaco.vazio").count()) === 9);

await nav.close();
terminar(erros);
