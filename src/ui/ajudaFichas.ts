// =====================================================================
// INSTRUÇÕES DAS FICHAS (HTML): a janela que explica como escrever VARIÁVEIS e ROLAGENS numa ficha, com exemplos. Abre pelos botões que
// têm o atributo `data-abrir-ajuda-fichas`: o botão "Instruções" ao lado de "+ Criar ficha" (aba Fichas) e o link "Ver todas as
// instruções" do painel lateral do editor de ficha. Fecha com o botão, com Esc ou clicando no fundo escuro. O Esc é só dela (captura +
// `stopPropagation`): o editor de ficha que pode estar por baixo ignora as teclas enquanto esta janela está aberta.
//
// É só texto fixo: a marcação e o CSS ficam no index.html (ids "ajuda-fichas-*").
// =====================================================================

import { criarExemplosDeCartoes } from "./exemplosDeCartoes";
import { criarExemplosDeTags } from "./exemplosDeTags";

function pegar<T extends HTMLElement>(id: string): T {
    return document.getElementById(id) as T;
}

export function criarAjudaFichas(): void {
    const janela = pegar("ajuda-fichas");
    const botaoFechar = pegar<HTMLButtonElement>("ajuda-fichas-fechar");
    let focoAnterior: HTMLElement | null = null; // quem tinha o foco antes de abrir (volta para ele ao fechar)

    // As DUAS PÁGINAS (11/12/2026, pedido do dono): "Fichas" (o índice e o corpo de sempre) e "Tags" (as tags de dano e cura, com o token do goblin; ui/exemplosDeTags.ts).
    const corpoFichas = pegar("ajuda-fichas-corpo");
    const indice = pegar("ajuda-fichas-indice");
    const corpoTags = pegar("ajuda-tags-corpo");
    // (o TÍTULO do topo saiu em 11/12/2026, pedido do dono; o nome de cada página continua no texto copiado)
    const nomeDaPagina = (qual: "fichas" | "tags"): string => (qual === "fichas" ? "Instruções: variáveis e rolagens" : "Instruções: tags, cores e cartões");
    const exemplos = criarExemplosDeTags(pegar("ajuda-tags-dano"), pegar("ajuda-tags-cura"), pegar("ajuda-tags-palco"), pegar("ajuda-tags-legenda"));
    criarExemplosDeCartoes(pegar("ajuda-cartoes-cores"), pegar("ajuda-cartoes-modelos"), pegar("ajuda-cartoes-previa"), pegar("ajuda-cartoes-codigo"));
    let pagina: "fichas" | "tags" = "fichas";
    function mostrarPagina(qual: "fichas" | "tags"): void {
        pagina = qual;
        corpoFichas.hidden = indice.hidden = qual !== "fichas";
        corpoTags.hidden = qual !== "tags";
        for (const b of document.querySelectorAll<HTMLElement>("#ajuda-fichas-paginas [data-pagina-ajuda]")) b.setAttribute("aria-selected", String(b.dataset.paginaAjuda === qual));
        if (qual === "tags") exemplos.ligar();
        else exemplos.desligar();
    }
    for (const b of document.querySelectorAll<HTMLElement>("#ajuda-fichas [data-pagina-ajuda]")) {
        b.addEventListener("click", () => mostrarPagina(b.dataset.paginaAjuda === "tags" ? "tags" : "fichas"));
    }

    function fechar(): void {
        janela.hidden = true;
        exemplos.desligar();
        document.removeEventListener("keydown", aoTeclar, true);
        focoAnterior?.focus();
        focoAnterior = null;
    }

    function aoTeclar(e: KeyboardEvent): void {
        if (e.key !== "Escape") return;
        e.stopPropagation(); // só esta janela fecha (o editor de ficha por baixo continua aberto)
        fechar();
    }

    function abrir(): void {
        if (!janela.hidden) return;
        focoAnterior = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        janela.hidden = false;
        if (pagina === "tags") exemplos.ligar();
        document.addEventListener("keydown", aoTeclar, true);
        botaoFechar.focus();
    }

    // O botão "Copiar tudo" copia TODO o texto das instruções (para colar numa IA, por exemplo: o rodapé sugere isso). Mostra "Copiado" (verde) por um instante.
    // (Só o TEXTO do botão muda: o ícone fica. Sem emojis: regra do dono, 06/12/2026.)
    const botaoCopiar = pegar<HTMLButtonElement>("ajuda-fichas-copiar");
    const textoCopiar = pegar("ajuda-fichas-copiar-texto");
    let temporizador: number | undefined;
    botaoCopiar.addEventListener("click", () => {
        const texto = `${nomeDaPagina(pagina)}\n\n${(pagina === "tags" ? pegar("ajuda-tags-textos") : corpoFichas).innerText}`; // (a página que está à vista)
        const avisar = (deuCerto: boolean): void => {
            textoCopiar.textContent = deuCerto ? "Copiado" : "Não copiou";
            botaoCopiar.title = deuCerto ? "Copiado!" : "Não foi possível copiar: selecione o texto e use Ctrl+C";
            botaoCopiar.classList.toggle("copiado", deuCerto);
            botaoCopiar.classList.toggle("falhou", !deuCerto);
            window.clearTimeout(temporizador);
            temporizador = window.setTimeout(() => {
                textoCopiar.textContent = "Copiar tudo";
                botaoCopiar.title = "Copiar todo o texto das instruções (para colar numa IA, por exemplo)";
                botaoCopiar.classList.remove("copiado", "falhou");
            }, 1800);
        };
        navigator.clipboard.writeText(texto).then(() => avisar(true), () => avisar(false));
    });

    // O ÍNDICE do alto de cada página (o da página Tags desde 11/12/2026): cada botão leva (rolando) até o título da parte.
    const reduzirMovimento = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    for (const botao of document.querySelectorAll<HTMLElement>(":is(#ajuda-fichas-indice, #ajuda-tags-indice) [data-ir]")) {
        botao.addEventListener("click", () => document.getElementById(botao.dataset.ir ?? "")?.scrollIntoView({ block: "start", behavior: reduzirMovimento ? "auto" : "smooth" }));
    }

    for (const botao of document.querySelectorAll<HTMLElement>("[data-abrir-ajuda-fichas]")) botao.addEventListener("click", abrir);
    botaoFechar.addEventListener("click", fechar);
    janela.addEventListener("click", (e) => {
        if (e.target === janela) fechar(); // clicou no fundo escuro, fora da caixa
    });
}
