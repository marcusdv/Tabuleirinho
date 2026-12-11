// =====================================================================
// INSTRUÇÕES DAS FICHAS (HTML): a janela que explica como escrever VARIÁVEIS e ROLAGENS numa ficha, com exemplos. Abre pelos botões que
// têm o atributo `data-abrir-ajuda-fichas`: o botão "Instruções" ao lado de "+ Criar ficha" (aba Fichas) e o link "Ver todas as
// instruções" do painel lateral do editor de ficha. Fecha com o botão, com Esc ou clicando no fundo escuro. O Esc é só dela (captura +
// `stopPropagation`): o editor de ficha que pode estar por baixo ignora as teclas enquanto esta janela está aberta.
//
// É só texto fixo: a marcação e o CSS ficam no index.html (ids "ajuda-fichas-*").
// =====================================================================

import { TIPOS_DE_CURA, TIPOS_DE_DANO } from "../config";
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
    // A 3ª PÁGINA, "FICHAS COM IA" (11/12/2026, pedido do dono): o texto para colar numa IA. A lista de tipos de dano e cura vem do config.ts, agrupada como no menu.
    const corpoIa = pegar("ajuda-ia-corpo");
    const textoIa = pegar("ajuda-ia-texto");
    const listarTipos = (tipos: readonly { id: string; grupo: string }[]): string => {
        const grupos = new Map<string, string[]>();
        for (const t of tipos) grupos.set(t.grupo, [...(grupos.get(t.grupo) ?? []), t.id]);
        return [...grupos].map(([grupo, ids]) => `    ${grupo}: ${ids.join(", ")}`).join("\n");
    };
    pegar("ajuda-ia-tipos").textContent = `  Dano ({dano:tipo}):\n${listarTipos(TIPOS_DE_DANO)}\n  Cura ({cura:tipo}):\n${listarTipos(TIPOS_DE_CURA)}`;
    // (o TÍTULO do topo saiu em 11/12/2026, pedido do dono; o nome de cada página continua no texto copiado)
    type Pagina = "fichas" | "tags" | "ia";
    const nomeDaPagina = (qual: Pagina): string => (qual === "fichas" ? "Instruções: variáveis e rolagens\n\n" : qual === "tags" ? "Instruções: tags, cores e cartões\n\n" : ""); // (a skill da IA vai sem título)
    const exemplos = criarExemplosDeTags(pegar("ajuda-tags-dano"), pegar("ajuda-tags-cura"), pegar("ajuda-tags-palco"), pegar("ajuda-tags-legenda"));
    criarExemplosDeCartoes(pegar("ajuda-cartoes-cores"), pegar("ajuda-cartoes-modelos"), pegar("ajuda-cartoes-previa"), pegar("ajuda-cartoes-codigo"));
    let pagina: Pagina = "fichas";
    function mostrarPagina(qual: Pagina): void {
        pagina = qual;
        corpoFichas.hidden = indice.hidden = qual !== "fichas";
        corpoTags.hidden = qual !== "tags";
        corpoIa.hidden = qual !== "ia";
        for (const b of document.querySelectorAll<HTMLElement>("#ajuda-fichas-paginas [data-pagina-ajuda]")) b.setAttribute("aria-selected", String(b.dataset.paginaAjuda === qual));
        if (qual === "tags") exemplos.ligar();
        else exemplos.desligar();
    }
    for (const b of document.querySelectorAll<HTMLElement>("#ajuda-fichas [data-pagina-ajuda]")) {
        const qual = b.dataset.paginaAjuda;
        b.addEventListener("click", () => mostrarPagina(qual === "tags" || qual === "ia" ? qual : "fichas"));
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
    const botaoCopiarIa = pegar<HTMLButtonElement>("ajuda-ia-copiar");
    function copiar(texto: string): void {
        const avisar = (deuCerto: boolean): void => {
            textoCopiar.textContent = deuCerto ? "Copiado" : "Não copiou";
            botaoCopiarIa.textContent = deuCerto ? "Copiado" : "Não copiou: selecione o texto e use Ctrl+C";
            botaoCopiar.title = deuCerto ? "Copiado!" : "Não foi possível copiar: selecione o texto e use Ctrl+C";
            botaoCopiar.classList.toggle("copiado", deuCerto);
            botaoCopiar.classList.toggle("falhou", !deuCerto);
            window.clearTimeout(temporizador);
            temporizador = window.setTimeout(() => {
                textoCopiar.textContent = "Copiar tudo";
                botaoCopiarIa.textContent = "Copiar o texto para a IA";
                botaoCopiar.title = "Copiar todo o texto das instruções (para colar numa IA, por exemplo)";
                botaoCopiar.classList.remove("copiado", "falhou");
            }, 1800);
        };
        navigator.clipboard.writeText(texto).then(() => avisar(true), () => avisar(false));
    }
    // (a página que está à vista; na de IA, só o texto da skill)
    botaoCopiar.addEventListener("click", () => copiar(`${nomeDaPagina(pagina)}${(pagina === "tags" ? pegar("ajuda-tags-textos") : pagina === "ia" ? textoIa : corpoFichas).innerText}`));
    botaoCopiarIa.addEventListener("click", () => copiar(textoIa.innerText));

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
