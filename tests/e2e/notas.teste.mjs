// Teste e2e: a aba NOTAS e a JANELA DA NOTA (06/12/2026). Rodar: npm run test:e2e -- notas
// (precisa do servidor: npm run dev). Modo local (sem servidor do jogo): as notas vivem só nesta aba do navegador.
//
// (08/12/2026: a NOTA DE IMAGEM, passo 10.)
// (3º ajuste de 06/12/2026: o desenho POR CIMA do texto com os modos Escrever/Desenhar, o "?" de quem vê e a janela grande, centralizada e redimensionável: passos 4d-4f, 8 e 9.)
// A subaba "Notas" da BOLSA mostra a lista; "+ Criar nota" cria uma e abre a JANELA já na edição, EM CIMA DO PAPEL do tipo (a folha tem a classe do tipo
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

// 2) criar uma CARTA: a janela abre na edição e o TIPO se escolhe nela (o seletor de tipo da nota nova saiu na 3ª rodada de 09/12/2026)
await p.click("#notas-criar");
await p.waitForSelector("#nota-janela:not([hidden])");
ok("2a) a janela da nota abre já na edição", await p.locator("#notas-campo-texto").isVisible());
await p.selectOption("#notas-campo-tipo", "carta");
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

// 4d) QUEM VÊ (3º ajuste de 06/12/2026): só o menu do acesso e um "?" que mostra a explicação; os JOGADORES um a um só aparecem quando há jogadores
await p.click("#notas-editar");
ok("4d) na edição aparece 'Quem vê' só com o menu e o '?' (a explicação começa escondida)", (await p.locator("#notas-compartilhar").isVisible()) && (await p.locator("#notas-campo-acesso").isVisible()) && (await p.locator("#notas-acesso-explica").isHidden()));
await p.click("#notas-acesso-ajuda");
ok("4e) o '?' mostra a explicação das opções (e clicar de novo esconde)", (await p.locator("#notas-acesso-explica").isVisible()) && /Só eu e o mestre/.test(await p.locator("#notas-acesso-explica").textContent()) && (await p.getAttribute("#notas-acesso-ajuda", "aria-expanded")) === "true");
await p.click("#notas-acesso-ajuda");
await p.selectOption("#notas-campo-acesso", "edicao");
ok("4e2) sem jogadores na mesa (ou com todos editando), a lista de jogadores some", (await p.locator("#notas-acesso-explica").isHidden()) && (await p.locator("#notas-pessoas").isHidden()));
ok("4f) o modo (Escrever/Desenhar), o papel e quem vê ficam em LINHAS separadas", await p.evaluate(() => {
    const modo = document.getElementById("notas-desenho-ferramentas").getBoundingClientRect();
    const papel = document.getElementById("notas-campo-tipo").getBoundingClientRect();
    const quem = document.getElementById("notas-campo-acesso").getBoundingClientRect();
    return papel.top >= modo.bottom && quem.top >= papel.bottom;
}));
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

// 8) o DESENHO da nota (06/12/2026): lápis, borracha e cor, POR CIMA do texto (3º ajuste). A edição tem DOIS MODOS: Escrever (o mouse vai para o texto) e
// Desenhar (o mouse vai para o desenho; aparecem as ferramentas). Vale ao Salvar; Cancelar desfaz.
await p.click("#bolsa-aba-notas");
// ABRIR uma nota: como nos tokens e fichas (4ª rodada de 09/12/2026), o 1º clique SELECIONA e o 2º abre (se ela já estava selecionada, um clique basta).
const abrirPrimeiraNota = async () => {
    const cartao = p.locator("#notas-lista .nota-item").first();
    await cartao.click();
    if (await p.locator("#nota-janela").isHidden()) await cartao.click();
};
await abrirPrimeiraNota();
await p.waitForSelector("#nota-janela:not([hidden])");
// 9) a JANELA abre GRANDE e no MEIO da tela (sem lugar guardado)
const caixaJanela = () => p.locator("#nota-janela-painel").evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.left, y: r.top, l: r.width, a: r.height }; });
const j0 = await caixaJanela();
ok("9a) a janela abre grande (760 px de largura) e centralizada", j0.l === 760 && Math.abs(j0.x + j0.l / 2 - 700) <= 2, JSON.stringify(j0));
await p.click("#notas-editar");
const pe = () => p.locator("#nota-desenho").evaluate((c) => getComputedStyle(c).pointerEvents);
ok("8a) a edição começa no modo ESCREVER: o desenho fica por cima do texto mas NÃO pega o mouse, e as ferramentas ficam escondidas", (await p.locator("#nota-desenho").isVisible()) && (await pe()) === "none" && (await p.getAttribute("#notas-modo-escrever", "aria-pressed")) === "true" && (await p.locator("#notas-lapis").isHidden()));
await p.click("#notas-modo-desenhar");
ok("8a2) no modo DESENHAR o desenho pega o mouse e aparecem as ferramentas (lápis ligado); a dica do texto some", (await pe()) === "auto" && (await p.getAttribute("#notas-lapis", "aria-pressed")) === "true" && (await p.locator("#notas-borracha").isVisible()) && (await p.locator("#notas-dica-texto").isHidden()));
ok("8a3) o desenho cobre a NOTA INTEIRA (4º ajuste): de uma borda à outra do papel e, no mínimo, toda a altura à vista (por cima do texto)", await p.evaluate(() => {
    const folha = document.getElementById("nota-folha");
    const c = document.getElementById("nota-desenho").getBoundingClientRect();
    const f = folha.getBoundingClientRect();
    const t = document.getElementById("notas-campo-titulo").getBoundingClientRect();
    const borda = parseFloat(getComputedStyle(folha).borderLeftWidth) || 0;
    return Math.abs(c.left - (f.left + borda)) <= 1 && Math.abs(c.width - folha.clientWidth) <= 1 && c.height >= folha.clientHeight - 1 && c.top <= t.top;
}));
/** Risca uma linha HORIZONTAL no meio da área de desenho (de 30% a 70% da largura). */
async function riscar() {
    await p.locator("#nota-desenho").scrollIntoViewIfNeeded();
    const c = await p.locator("#nota-desenho").boundingBox();
    await p.mouse.move(c.x + c.width * 0.3, c.y + c.height / 2);
    await p.mouse.down();
    for (let i = 1; i <= 10; i++) await p.mouse.move(c.x + c.width * (0.3 + 0.04 * i), c.y + c.height / 2);
    await p.mouse.up();
}
/** O canvas tem tinta no MEIO (o centro da linha)? Lê o pixel pelo próprio canvas. */
const tintaNoMeio = () => p.evaluate(() => {
    const c = document.getElementById("nota-desenho");
    return c.getContext("2d").getImageData(Math.floor(c.width / 2), Math.floor(c.height / 2), 1, 1).data[3] > 0;
});
await riscar();
ok("8b) riscar com o lápis pinta o canvas", await tintaNoMeio());
await p.click("#notas-edicao button[type=submit]");
ok("8c) depois de Salvar, a LEITURA mostra o desenho (o canvas à vista, com a tinta)", (await p.locator("#nota-desenho").isVisible()) && (await tintaNoMeio()) && !(await p.locator("#nota-desenho").getAttribute("class")).includes("editavel"));
await p.click("#notas-editar");
await p.click("#notas-modo-desenhar");
await p.click("#notas-borracha");
ok("8d) a borracha fica ligada (e o lápis desligado)", (await p.getAttribute("#notas-borracha", "aria-pressed")) === "true" && (await p.getAttribute("#notas-lapis", "aria-pressed")) === "false");
await riscar();
ok("8e) passar a borracha por cima apaga a linha", !(await tintaNoMeio()));
await p.click("#notas-cancelar");
ok("8f) Cancelar desfaz a borracha: na leitura a linha continua lá", await tintaNoMeio());

// 9b) REDIMENSIONAR pela alça do canto e ARRASTAR pela barra de cima: ao fechar e abrir de novo, a janela volta com o mesmo tamanho e no mesmo lugar
const alca = await p.locator("#nota-janela-redimensionar").boundingBox();
await p.mouse.move(alca.x + 9, alca.y + 9);
await p.mouse.down();
await p.mouse.move(alca.x - 150, alca.y - 100, { steps: 5 });
await p.mouse.up();
const j1 = await caixaJanela();
ok("9b) a alça do canto diminui a janela", Math.abs(j1.l - (j0.l - 159)) <= 3 && j1.x === j0.x, JSON.stringify(j1));
const barra = await p.locator("#notas-info").boundingBox();
await p.mouse.move(barra.x + 5, barra.y + 5);
await p.mouse.down();
await p.mouse.move(barra.x - 100, barra.y + 40, { steps: 5 });
await p.mouse.up();
const j2 = await caixaJanela();
await p.click("#nota-janela-fechar");
await abrirPrimeiraNota();
await p.waitForSelector("#nota-janela:not([hidden])");
const j3 = await caixaJanela();
ok("9c) ao abrir de novo, a janela volta onde foi deixada e com o mesmo tamanho", Math.abs(j3.x - j2.x) <= 1 && Math.abs(j3.y - j2.y) <= 1 && Math.abs(j3.l - j1.l) <= 1, JSON.stringify({ j2, j3 }));

// 10) A NOTA DE IMAGEM (08/12/2026): o mestre cria, escolhe uma imagem de exemplo e a vê ao lado do texto; o jogador nem vê o tipo no menu
await p.keyboard.press("Escape");
await p.click("#notas-criar");
await p.waitForSelector("#notas-campo-texto:visible");
await p.selectOption("#notas-campo-tipo", "imagem"); // (o tipo se escolhe na edição)
ok("10a) na edição de uma nota de imagem, o mestre vê a seção 'Imagem' com 'Enviar imagem' (sem menu de exemplos)", (await p.locator("#notas-secao-imagem").isVisible()) && (await p.locator("#notas-imagem-enviar").isVisible()) && (await p.locator("#notas-imagem-tirar").isHidden()));
// (o modo local guarda a imagem só nesta aba: um endereço blob:)
await p.setInputFiles("#notas-imagem-arquivo", new URL("../../public/images/notas/castelo.png", import.meta.url).pathname);
await p.waitForFunction(() => document.getElementById("nota-imagem")?.getAttribute("src")?.startsWith("blob:"));
await p.fill("#notas-campo-texto", "O castelo do barão");
await p.click("#notas-edicao button[type=submit]");
await p.waitForFunction(() => document.getElementById("nota-imagem")?.complete && document.getElementById("nota-imagem").naturalWidth > 0);
const quadro = await p.locator("#nota-imagem-quadro").boundingBox();
const texto = await p.locator("#notas-leitura").boundingBox();
ok("10b) na leitura, a imagem ENVIADA aparece EM CIMA do texto (castelo: mais larga que alta)", ((await p.locator("#nota-imagem").getAttribute("src")) ?? "").startsWith("blob:") && quadro.y + quadro.height <= texto.y + 1, JSON.stringify({ quadro, texto }));
// 10d) o CLIQUE DIREITO abre o MENU (como nos tokens e fichas); "Renomear" muda o NOME na lista (a janela, ajustada à imagem, pode cobrir a lista: fecha antes)
await p.click("#nota-janela-fechar");
await p.locator("#notas-lista .nota-item").first().click({ button: "right" });
ok("10d1) o clique direito numa nota abre o menu, com Abrir, Editar, Renomear, Mostrar aos jogadores, Grupos… (só o mestre, 09/12/2026) e Excluir", (await p.locator("#menu-nota").isVisible()) && (await p.locator("#menu-nota button:visible").count()) === 6);
await p.click("#menu-nota-renomear");
await p.fill(".nota-item-campo", "Castelo do barão");
await p.keyboard.press("Enter");
ok("10d2) 'Renomear' muda o NOME da nota na lista", (await p.locator("#notas-lista .nota-item-titulo").first().textContent()) === "Castelo do barão");
// 10e) QUEM PODE LER na miniatura: o menu do cartão muda o acesso
await p.locator("#notas-lista li").first().locator(".nota-item-acesso").selectOption("privada");
ok("10e) o menu de acesso da miniatura muda quem pode ler", (await p.locator("#notas-lista li").first().locator(".nota-item-acesso").inputValue()) === "privada");
const pj = await navegador.newPage({ viewport: { width: 1400, height: 800 } });
pj.on("pageerror", (e) => erros.push(String(e)));
await abrirPagina(pj, "?papel=jogador");
await pj.click("#bolsa-aba-notas");
await pj.click("#notas-criar");
await pj.waitForSelector("#notas-campo-texto:visible");
const tiposDoJogador = await pj.$$eval("#notas-campo-tipo option", (os) => os.filter((o) => !o.hidden).map((o) => o.value));
ok("10c) para o jogador, o tipo 'Imagem' não aparece no menu de tipo da nota", !tiposDoJogador.includes("imagem") && tiposDoJogador.length > 0, tiposDoJogador.join(","));
await pj.close();

// 11) SELEÇÃO DAS NOTAS (4ª rodada de 09/12/2026, pedido do dono: "as mesmas mecânicas de tokens e fichas"): na bolsona, Ctrl+clique soma, a barra da seleção aparece
// (sem a estrela: nota não tem favorito), Ctrl+A pega todas e o clique direito com várias abre o menu da SELEÇÃO ("Excluir N notas").
for (let i = 0; i < 2; i++) {
    await p.click("#notas-criar");
    await p.waitForSelector("#nota-janela:not([hidden])");
    await p.click("#nota-janela-fechar");
}
await p.click("#lateral-abrir-bolsona");
await p.click("#bolsa-aba-notas");
const cartoes = p.locator("#notas-lista li[data-id] .nota-item");
const selecionadas = () => p.locator("#notas-lista li.selecionada").count();
const nNotas = await cartoes.count();
await cartoes.nth(0).click();
ok("11a) um clique seleciona a nota (e não abre)", (await selecionadas()) === 1 && (await p.locator("#nota-janela").isHidden()));
await cartoes.nth(1).click({ modifiers: ["Control"] });
ok("11b) Ctrl+clique soma: 2 selecionadas, a barra da seleção aparece sem a estrela", (await selecionadas()) === 2 && (await p.locator("#bolsa-selecao-barra").isVisible()) && (await p.locator("#bolsa-selecao-favoritar").isHidden()));
await p.keyboard.press("Control+a");
ok("11c) Ctrl+A seleciona todas as notas da lista", (await selecionadas()) === nNotas, `${await selecionadas()} de ${nNotas}`);
await cartoes.nth(0).click({ button: "right" });
ok("11d) clique direito com várias selecionadas abre o menu da seleção", (await p.locator("#menu-selecao").isVisible()) && (await p.locator("#menu-selecao-excluir").textContent()) === `Excluir ${nNotas} notas`);
await p.keyboard.press("Escape");
await p.keyboard.press("Escape");
ok("11e) Esc tira a seleção", (await selecionadas()) === 0);
await cartoes.nth(0).click();
await cartoes.nth(0).click();
ok("11f) o 2º clique na nota selecionada a abre", await p.locator("#nota-janela").isVisible());
await p.click("#nota-janela-fechar");

ok("7) nenhum erro de JavaScript durante o teste", erros.length === 0, erros.join(" | "));
const codigo = terminar(erros);
await navegador.close();
process.exitCode = codigo;
