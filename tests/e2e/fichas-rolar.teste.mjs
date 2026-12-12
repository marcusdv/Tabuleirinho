// Teste e2e: ROLAR as rolagens da ficha pelo editor e ver o cartão no chat (modo LOCAL). Rodar: npm run test:e2e -- fichas-rolar
// (precisa do servidor: npm run dev). Veja tests/e2e/ajuda.mjs. O sorteio no servidor é do teste `rolar-ficha`.
//
// Clicar no NOME da rolagem (a pílula laranja no texto) ou no item dela na lista rola (também com Enter no teclado): o cartão aparece no chat com o
// nome da rolagem, o da ficha, a fórmula com o que saiu em cada dado e o total. Com texto não salvo pede para salvar; rolagem com erro não rola e
// mostra o motivo; nomes com HTML aparecem como texto. Os itens da lista não têm rótulo "Rolar" (a caixa inteira é o botão).
import { abrirPagina, lancar, ok, terminar, criarFichaFechada } from "./ajuda.mjs";

const nav = await lancar();
const p = await nav.newPage({ viewport: { width: 1400, height: 800 } });
const erros = [];
p.on("pageerror", (e) => erros.push(String(e)));
await abrirPagina(p);

const cartoes = () => p.locator(".chat-mensagem.chat-rolagem-ficha").evaluateAll((els) => els.map((e) => ({
    autor: e.querySelector("strong")?.textContent, titulo: e.querySelector(".chat-titulo-ficha strong")?.textContent, ficha: e.querySelector(".chat-criatura")?.textContent,
    detalhe: e.querySelector(".chat-detalhe")?.textContent, total: e.querySelector(".chat-total")?.textContent,
})));

await p.click("#bolsa-aba-fichas");
await criarFichaFechada(p);
await p.locator(".bolsa-doc").first().dblclick();
await p.fill("#editor-ficha-nome", "Goblin Chefe");
await p.fill("#editor-ficha-texto", "FOR:: 16\nPROF:: 3\nMOD:: (FOR - 10) / 2\n(Ataque com espada)[1d20 + MOD + PROF]\n(Dano)[2d6 + MOD]\n(Errada)[1d20 + SORTE]\n[1d8]");
await p.waitForTimeout(150);

// ----- com texto NÃO salvo
const nomeAtaque = p.locator("#editor-ficha-cores .rolagem-nome").first();
await nomeAtaque.click();
ok("1a) clicar no nome com o texto NÃO salvo não rola e pede para salvar", (await cartoes()).length === 0 && /Salve a ficha/.test(await p.locator("#editor-ficha-aviso").textContent()), await p.locator("#editor-ficha-aviso").textContent());
ok("1b) a dica do nome diz 'Clique para rolar' com a fórmula calculada", /Clique para rolar: Ataque com espada: 1d20 \+ 3 \+ 3/.test((await nomeAtaque.getAttribute("title")) ?? ""), await nomeAtaque.getAttribute("title"));

// ----- salva e rola pelo nome no texto
await p.keyboard.press("Control+s");
await p.waitForTimeout(100);
await nomeAtaque.click();
let c = await cartoes();
ok("2a) clicar no NOME da rolagem (texto salvo) coloca um cartão no chat", c.length === 1, JSON.stringify(c));
ok("2b) o cartão mostra o nome da rolagem, o da ficha, o detalhe e o total", c[0]?.titulo === "Ataque com espada" && c[0].ficha === "Goblin Chefe" && /^1d20 \[\d+\] \+ 3 \+ 3$/.test(c[0].detalhe ?? "") && Number(c[0].total) >= 7 && Number(c[0].total) <= 26, JSON.stringify(c[0]));
const dado = Number(/\[(\d+)\]/.exec(c[0].detalhe)[1]);
ok("2c) o total bate com o dado: dado + 3 + 3", Number(c[0].total) === dado + 6, `${dado} -> ${c[0].total}`);
ok("2d) o autor do cartão é o jogador local ('Você')", c[0].autor === "Você");
ok("2e) a janela da ficha continua aberta e avisa que rolou", (await p.locator("#editor-ficha").isVisible()) && /rolada/.test(await p.locator("#editor-ficha-aviso").textContent()));
// O aviso é um TOAST DENTRO da área de texto (08/12/2026, pedido do dono: antes ficava no rodapé, ao lado dos botões), e está à vista logo depois de rolar.
ok("2e2) o aviso aparece como toast dentro da área de texto (não no rodapé)", (await p.locator("#editor-ficha-area #editor-ficha-aviso").count()) === 1 && (await p.locator("#editor-ficha-rodape #editor-ficha-aviso").count()) === 0 && (await p.locator("#editor-ficha-aviso").isVisible()));
ok("2f) o clique no nome NÃO tirou o foco do campo de texto", (await p.evaluate(() => document.activeElement?.id)) === "editor-ficha-texto");

// ----- pelo item da lista
await p.locator("#editor-ficha-rolagens li").nth(1).click();
c = await cartoes();
ok("3a) clicar no ITEM da lista também rola (o 'Dano')", c.length === 2 && c.some((x) => x.titulo === "Dano" && /^2d6 \[\d+, \d+\] \+ 3$/.test(x.detalhe)), JSON.stringify(c.map((x) => x.titulo)));
ok("3b) os itens da lista NÃO têm o rótulo 'Rolar': a caixa inteira é clicável (cursor de mãozinha; 'ajuda' no item com erro)", (await p.locator("#editor-ficha-rolagens li .acao").count()) === 0 && (await p.locator("#editor-ficha-rolagens li").first().evaluate((e) => getComputedStyle(e).cursor)) === "pointer" && (await p.locator("#editor-ficha-rolagens li.com-erro").first().evaluate((e) => getComputedStyle(e).cursor)) === "help");
await p.locator("#editor-ficha-rolagens li").nth(3).focus();
await p.keyboard.press("Enter");
ok("3c) pelo TECLADO (Enter num item focado) também rola: a rolagem sem nome '1d8'", (await cartoes()).some((x) => x.titulo === "1d8" && /^1d8 \[\d+\]$/.test(x.detalhe)));
// ----- com erro
await p.locator("#editor-ficha-rolagens li").nth(2).click();
ok("4a) rolagem com erro (variável inexistente) NÃO rola e mostra o motivo", (await cartoes()).length === 3 && /SORTE/.test(await p.locator("#editor-ficha-aviso").textContent()), await p.locator("#editor-ficha-aviso").textContent());
// ----- voltou a editar: bloqueia
await p.fill("#editor-ficha-texto", "(Nova)[1d4]");
await p.locator("#editor-ficha-rolagens li").first().click();
ok("5) depois de mexer no texto (não salvo) volta a pedir para salvar", (await cartoes()).length === 3 && /Salve a ficha/.test(await p.locator("#editor-ficha-aviso").textContent()));
// ----- o chat mostra os cartões e o texto da ficha é texto puro
await p.fill("#editor-ficha-texto", "(<img src=x onerror=alert>)[1d4]\n(Normal)[1d6]");
await p.keyboard.press("Control+s");
await p.waitForTimeout(100);
await p.locator("#editor-ficha-cores .rolagem-nome").first().click();
ok("6) um nome de rolagem com HTML aparece como TEXTO no cartão (nenhum <img> nas mensagens do chat; a aba Condições, que mora dentro do #chat, tem ícones de verdade)", (await p.locator(".chat-mensagem img").count()) === 0 && (await cartoes()).some((x) => /<img/.test(x.titulo ?? "")));
// ----- ROLAR também na LEITURA formatada (clicando no nome da rolagem)
await p.fill("#editor-ficha-texto", "# Ataques\n**(Golpe forte)[1d8 + 2]** e *texto*\nFOR:: 16\n(Normal)[1d6]");
await p.keyboard.press("Control+s");
await p.waitForTimeout(150);
const antes = (await cartoes()).length;
await p.focus("#editor-ficha-nome"); // sai do campo de texto: a leitura formatada liga sozinha
await p.waitForTimeout(100);
ok("8a) a leitura mostra o título formatado e as 2 rolagens como BOTÕES (nome + fórmula)", (await p.locator("#editor-ficha-previa").isVisible()) && (await p.locator("#editor-ficha-previa .t1").count()) === 1 && (await p.locator("#editor-ficha-previa .rolagem-previa").count()) === 2 && (await p.locator("#editor-ficha-previa .rolagem-previa-nome").first().textContent()) === "(Golpe forte)");
ok("8b) a variável aparece como TEXTO PURO na leitura (sem botão)", /FOR:: 16/.test(await p.locator("#editor-ficha-previa").textContent()));
await p.locator("#editor-ficha-previa .rolagem-previa-nome").first().click();
await p.waitForTimeout(150);
ok("8c) clicar numa rolagem NA LEITURA rola (o cartão vai ao chat) e a leitura continua à vista", (await cartoes()).length === antes + 1 && (await cartoes()).some((x) => x.titulo === "Golpe forte") && (await p.locator("#editor-ficha-previa").isVisible()));
ok("8d) com NOME, a leitura esconde a fórmula entre colchetes (só o nome aparece; a fórmula fica na dica)", (await p.locator("#editor-ficha-previa .rolagem-previa-formula").count()) === 0 && !/\[1d8/.test(await p.locator("#editor-ficha-previa").textContent()));
await p.locator("#editor-ficha-previa .rolagem-previa-nome").nth(1).click();
await p.waitForTimeout(150);
ok("8e) clicar no nome da segunda rolagem rola ('Normal')", (await cartoes()).some((x) => x.titulo === "Normal"));
// ----- SEM nome, a fórmula continua visível na leitura (é o único lugar para clicar)
await p.focus("#editor-ficha-texto");
await p.fill("#editor-ficha-texto", "[1d20 + 3]");
await p.keyboard.press("Control+s");
await p.waitForTimeout(150);
await p.focus("#editor-ficha-nome"); // sai do campo: a leitura liga sozinha só se há formatação; senão usa o botão Editar/Confirmar
await p.waitForTimeout(100);
if (!(await p.locator("#editor-ficha-previa").isVisible())) await p.click("#editor-ficha-ver");
ok("8f) SEM nome, a leitura mostra a fórmula (botão clicável)", (await p.locator("#editor-ficha-previa .rolagem-previa-formula").count()) === 1);

// ----- a lista lateral AGRUPA as rolagens pelo título mais próximo acima delas, e a leitura mostra o CÁLCULO na hora, numa caixa
if (await p.locator("#editor-ficha-previa").isVisible()) await p.click("#editor-ficha-ver"); // (volta ao campo de texto para escrever)
await p.fill("#editor-ficha-texto", "FOR:: 14\n(Solta)[1d4]\n# Perícias\n(Furtividade)[1d20 + 2]\n(Atletismo)[1d20 + FOR]\n## Salvaguardas\n(Força)[1d20 + 3]");
await p.keyboard.press("Control+s");
await p.waitForTimeout(150);
const cabecalhos = await p.locator("#editor-ficha-rolagens li.titulo-grupo").evaluateAll((els) => els.map((e) => ({ texto: e.textContent, depois: e.classList.contains("depois-de-grupo") })));
ok("9a) a lista tem um CABEÇALHO por título que tem rolagens ('Perícias' e 'Salvaguardas'); a rolagem solta de antes de qualquer título não ganha cabeçalho", JSON.stringify(cabecalhos.map((c) => c.texto)) === JSON.stringify(["Perícias", "Salvaguardas"]) && (await p.locator("#editor-ficha-rolagens li[data-rolagem]").count()) === 4);
ok("9b) os cabeçalhos separam os grupos (espaço em cima), e a ordem é: solta, Perícias (2), Salvaguardas (1)", cabecalhos.every((c) => c.depois) && JSON.stringify(await p.locator("#editor-ficha-rolagens > li").evaluateAll((els) => els.map((e) => (e.classList.contains("titulo-grupo") ? "T" : "R")))) === JSON.stringify(["R", "T", "R", "R", "T", "R"]));
await p.locator("#editor-ficha-rolagens li[data-rolagem]").nth(2).click(); // (a 3ª rolagem, 'Atletismo': o número da rolagem não se perde com os cabeçalhos no meio)
await p.waitForTimeout(100);
ok("9c) clicar numa rolagem da lista, com cabeçalhos no meio, rola a certa ('Atletismo')", (await cartoes()).some((x) => x.titulo === "Atletismo"));
await p.focus("#editor-ficha-nome"); // sai do campo: a leitura liga sozinha (há títulos para formatar)
await p.waitForTimeout(100);
await p.locator("#editor-ficha-previa .rolagem-previa").nth(2).hover();
ok("9d) ao passar o mouse no botão da leitura a caixa do CÁLCULO aparece NA HORA, com o nome, a fórmula escrita e o resultado ('= 1d20 + 14')", await p.locator("#editor-ficha-dica-rolagem").isVisible() && /Atletismo/.test(await p.locator("#editor-ficha-dica-rolagem").textContent()) && /\[1d20 \+ FOR\]/.test(await p.locator("#editor-ficha-dica-rolagem").textContent()) && /= 1d20 \+ 14/.test(await p.locator("#editor-ficha-dica-rolagem").textContent()));
await p.mouse.move(2, 2); // (tira o mouse do botão)
await p.waitForTimeout(50);
ok("9e) ao tirar o mouse a caixa some", !(await p.locator("#editor-ficha-dica-rolagem").isVisible()));

// CLIQUE DIREITO numa rolagem da ficha (06/12/2026): o menu "Rolagem de mestre" (1ª) / "Rolagem livre"; a de mestre manda a rolagem SECRETA (só o mestre e quem rolou veem).
const ultimaMensagem = () => p.evaluate(() => { const m = window.__tabuleirinho.estado.mensagens.at(-1); return { titulo: m?.rolagemFicha?.nome ?? null, secreta: m?.secreta === true }; });
await p.locator("#editor-ficha-previa .rolagem-previa").nth(2).click({ button: "right" });
await p.waitForTimeout(100);
ok("10a) o clique direito numa rolagem da leitura abre o menu com as duas opções, a de MESTRE primeiro", (await p.locator("#menu-rolagem").isVisible()) && (await p.locator('#menu-rolagem button:is([data-modo="mestre"], [data-modo="livre"])').count()) === 2 && /* (11/12/2026: os itens extras, como "Tipo de dano ▸", vêm depois) */ (await p.locator("#menu-rolagem button").first().getAttribute("data-modo")) === "mestre");
await p.click('#menu-rolagem button[data-modo="mestre"]');
await p.waitForTimeout(150);
const secreta = await ultimaMensagem();
ok("10b) 'Rolagem de mestre' rola a rolagem certa como SECRETA", secreta.titulo === "Atletismo" && secreta.secreta, JSON.stringify(secreta));
const ultimoCartao = p.locator("#chat-faixa .chat-mensagem").last();
ok("10b2) no chat ela tem a cara secreta e o marcador 'Secreta' (sem emoji)", ((await ultimoCartao.getAttribute("class")) ?? "").includes("chat-secreta") && /Secreta/.test(await ultimoCartao.locator(".chat-marca-secreta").textContent()));
await p.locator("#editor-ficha-rolagens li[data-rolagem]").nth(2).click({ button: "right" });
await p.waitForTimeout(100);
await p.click('#menu-rolagem button[data-modo="livre"]');
await p.waitForTimeout(150);
const livre = await ultimaMensagem();
ok("10c) na lista lateral também; 'Rolagem livre' rola para todos (não secreta, sem marcador)", livre.titulo === "Atletismo" && !livre.secreta && (await p.locator("#chat-faixa .chat-mensagem").last().locator(".chat-marca-secreta").count()) === 0, JSON.stringify(livre));

ok("7) nenhum erro de JavaScript", erros.length === 0, erros.join(" | "));
const codigo = terminar(erros);
await nav.close();
process.exitCode = codigo;
