// =====================================================================
// O MENU DE ROLAGEM (HTML): o que abre com o CLIQUE DIREITO num dado ou numa rolagem (botões de rolagem da ficha e dados do painel de Dados). Oferece as duas formas de rolar:
//   - DE MESTRE (a 1ª opção): só o(s) mestre(s) e quem rolou veem (para o próprio mestre, só ele vê). Quem decide e filtra é o SERVIDOR (`avisarMensagem`, em servidor/visao.ts);
//     aqui só se escolhe e se manda `secreta: true` no pedido;
//   - LIVRE: como sempre, todos veem o resultado no chat.
// Um menu só para o site todo (criado na primeira vez): fecha ao escolher, ao clicar fora, com Esc, ao rolar a tela (não a lista dele) ou ao mudar o tamanho da janela.
// Só texto puro (`textContent`).
// =====================================================================

import { fecharSeletorDeCorAberto } from "./seletorDeCor";

/** O texto do "modo mestre" depende de quem está olhando: o mestre rola só para si; o jogador, para o mestre (e ele mesmo vê). */
const souMestre = (): boolean => !document.body.classList.contains("jogador");

let menu: HTMLDivElement | null = null;
let lado: HTMLDivElement | null = null; // o PAINEL AO LADO (11/12/2026): a lista que um item com `lado` abre, como "Luz ▸" no menu do token
let botaoDoLado: HTMLElement | null = null; // o item que abriu o painel ao lado (clicar nele de novo o fecha)
let aoFechar: (() => void) | null = null;

/** Fecha o menu (se está aberto) e tira os "ouvintes" que ele pôs na página. */
export function fecharMenuDeRolagem(): void {
    if (menu) menu.hidden = true;
    fecharLado();
    if (aoFechar) fecharSeletorDeCorAberto(); // (a caixa de "Outra cor" de um rodapé: fecha junto com o menu; 10/12/2026)
    aoFechar?.();
    aoFechar = null;
}

/** Uma opção do PAINEL AO LADO: `marcado` = a escolha de agora (fica destacada); `grupo` (opcional) = o título do grupo em que ela aparece (as sem grupo vêm primeiro). */
export interface OpcaoDoLado {
    titulo: string;
    dica?: string;
    marcado?: boolean;
    grupo?: string;
    acao(): void;
}

function fecharLado(): void {
    if (lado) lado.hidden = true;
    botaoDoLado?.classList.remove("lado-aberto");
    botaoDoLado = null;
}

/** Abre (ou, se já é deste item, FECHA) o painel ao lado do menu, encostado no item `origem`: à direita do menu, ou à esquerda se não couber. */
function abrirLado(origem: HTMLElement, titulo: string, opcoes: readonly OpcaoDoLado[]): void {
    if (botaoDoLado === origem && lado && !lado.hidden) {
        fecharLado();
        return;
    }
    fecharLado();
    if (!lado) {
        lado = document.createElement("div");
        lado.id = "menu-rolagem-lado";
        lado.setAttribute("role", "menu");
        lado.hidden = true;
        document.body.append(lado);
    }
    const painel = lado;
    const cabeca = document.createElement("h1");
    cabeca.textContent = titulo;
    const botao = (o: OpcaoDoLado): HTMLButtonElement => {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "menuitemradio");
        b.setAttribute("aria-checked", String(o.marcado === true));
        b.textContent = o.titulo;
        if (o.dica) b.title = o.dica;
        b.addEventListener("click", () => {
            fecharMenuDeRolagem();
            o.acao();
        });
        return b;
    };
    // OS GRUPOS (11/12/2026, pedido do dono: "separe em tipos, igual ao das instruções"): as opções sem grupo no topo; depois um bloco por grupo (título + botões), na
    // ordem em que aparecem. Os blocos ficam em COLUNAS (css/menuRolagem.css), para a lista não ficar comprida demais.
    const blocos = new Map<string, HTMLElement>();
    const soltas: HTMLButtonElement[] = [];
    for (const o of opcoes) {
        if (o.grupo === undefined) {
            soltas.push(botao(o));
            continue;
        }
        let bloco = blocos.get(o.grupo);
        if (!bloco) {
            bloco = document.createElement("div");
            bloco.className = "menu-rolagem-grupo";
            bloco.setAttribute("role", "group");
            bloco.setAttribute("aria-label", o.grupo);
            const h = document.createElement("h2");
            h.textContent = o.grupo;
            bloco.append(h);
            blocos.set(o.grupo, bloco);
        }
        bloco.append(botao(o));
    }
    const grupos = document.createElement("div");
    grupos.className = "menu-rolagem-grupos";
    grupos.append(...blocos.values());
    painel.classList.toggle("com-grupos", blocos.size > 0);
    painel.replaceChildren(cabeca, ...soltas, ...(blocos.size > 0 ? [grupos] : []));
    botaoDoLado = origem;
    origem.classList.add("lado-aberto");
    // Põe o painel: mede com ele visível e o encosta ao lado do menu, na altura do item, sem passar das bordas da janela.
    painel.style.left = "0px";
    painel.style.top = "0px";
    painel.hidden = false;
    const caixaDoMenu = (menu ?? origem).getBoundingClientRect();
    const caixaDoItem = origem.getBoundingClientRect();
    const margem = 6;
    const largura = painel.offsetWidth;
    const esquerda = caixaDoMenu.right + 4 + largura <= window.innerWidth - margem ? caixaDoMenu.right + 4 : Math.max(margem, caixaDoMenu.left - 4 - largura);
    painel.style.left = `${esquerda}px`;
    painel.style.top = `${Math.max(margem, Math.min(caixaDoItem.top - 8, window.innerHeight - painel.offsetHeight - margem))}px`;
}

/**
 * Um item EXTRA do menu, depois das duas formas de rolar (ex.: "Adicionar ao acesso rápido", 06/12/2026). `dica`: só a dica do mouse (o menu mostra só o título).
 * Com `lado` (11/12/2026), o item não faz nada sozinho: abre um PAINEL AO LADO com as opções (ex.: "Tipo de dano ▸").
 */
export interface ItemExtraDoMenuDeRolagem {
    titulo: string;
    dica?: string;
    acao?(): void;
    lado?: { titulo: string; opcoes: readonly OpcaoDoLado[] };
}

/**
 * Abre o menu junto ao ponto (x, y) da tela (o do clique direito); `aoEscolher(secreta)` roda UMA vez com a escolha (`true` = modo mestre).
 * `extras` entram embaixo, separados por um traço; `rodape` (opcional) é um conteúdo pronto que vai no fim (ex.: a cor e o ícone de um espaço do acesso rápido; clicar
 * nele NÃO fecha o menu). Fica sempre dentro da janela do navegador.
 * Desde 06/12/2026 (pedido do dono: "muita informação") cada item mostra SÓ o título; a explicação fica na dica do mouse.
 */
export function abrirMenuDeRolagem(x: number, y: number, aoEscolher: (secreta: boolean) => void, extras: readonly ItemExtraDoMenuDeRolagem[] = [], rodape?: HTMLElement): void {
    fecharMenuDeRolagem();
    if (!menu) {
        menu = document.createElement("div");
        menu.id = "menu-rolagem";
        menu.setAttribute("role", "menu");
        menu.hidden = true;
        document.body.append(menu);
    }
    const caixa = menu;
    const item = (titulo: string, dica: string | undefined, secreta: boolean | ItemExtraDoMenuDeRolagem): HTMLButtonElement => {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.setAttribute("role", "menuitem");
        botao.dataset.modo = typeof secreta === "boolean" ? (secreta ? "mestre" : "livre") : "extra";
        const t = document.createElement("span");
        t.className = "menu-rolagem-titulo";
        t.textContent = titulo;
        botao.append(t);
        if (dica) botao.title = dica;
        botao.addEventListener("click", () => {
            if (typeof secreta !== "boolean" && secreta.lado) {
                abrirLado(botao, secreta.lado.titulo, secreta.lado.opcoes); // (o painel ao lado: o menu continua aberto)
                return;
            }
            fecharMenuDeRolagem();
            if (typeof secreta === "boolean") aoEscolher(secreta);
            else secreta.acao?.();
        });
        if (typeof secreta !== "boolean" && secreta.lado) botao.dataset.lado = "sim";
        return botao;
    };
    // A ROLAGEM DE MESTRE vem PRIMEIRO (pedido do dono, 06/12/2026), para o mestre e para o jogador; no chat ela aparece com a cara "secreta" e o marcador "Secreta" (ui/chat.ts).
    caixa.replaceChildren(
        item("Rolagem de mestre", souMestre() ? "Secreta: só você vê o resultado" : "Secreta: só o mestre e você veem o resultado", true),
        item("Rolagem livre", "Todos veem o resultado", false),
        ...extras.map((extra) => item(extra.titulo, extra.dica, extra)),
    );
    if (rodape) caixa.append(rodape);
    // Põe o menu: mede com ele visível e depois o encosta no ponto do clique, sem passar das bordas da janela.
    caixa.style.left = "0px";
    caixa.style.top = "0px";
    caixa.hidden = false;
    const margem = 6;
    caixa.style.left = `${Math.max(margem, Math.min(x, window.innerWidth - caixa.offsetWidth - margem))}px`;
    caixa.style.top = `${Math.max(margem, Math.min(y, window.innerHeight - caixa.offsetHeight - margem))}px`;
    caixa.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });

    // Fechar: clique fora (na fase de captura, antes de a página reagir), Esc, rolar, redimensionar ou perder o foco da janela do navegador.
    // (A CAIXA DE COR de "Outra cor" fica fora do menu, no fim da página: clicar nela não conta como "fora". 10/12/2026.)
    const foraDoMenu = (e: Event): void => {
        const alvo = e.target as Element;
        if (!caixa.contains(alvo) && !lado?.contains(alvo) && !alvo.closest?.(".seletor-cor-caixa")) fecharMenuDeRolagem(); // (o painel ao lado conta como "dentro")
    };
    const teclou = (e: KeyboardEvent): void => {
        if (e.key === "Escape") {
            e.stopPropagation(); // (o Esc fecha só o menu, não a janela da ficha que está por baixo)
            fecharMenuDeRolagem();
        }
    };
    document.addEventListener("pointerdown", foraDoMenu, true);
    document.addEventListener("keydown", teclou, true);
    window.addEventListener("resize", fecharMenuDeRolagem);
    window.addEventListener("blur", fecharMenuDeRolagem);
    // ROLAR A PÁGINA fecha o menu, mas rolar a lista DENTRO do menu ou do painel ao lado não (11/12/2026, pedido do dono: a lista de tipos sumia ao usar a rodinha).
    const rolou = (e: Event): void => {
        const alvo = e.target;
        if (alvo instanceof Node && (caixa.contains(alvo) || lado?.contains(alvo))) return;
        fecharMenuDeRolagem();
    };
    document.addEventListener("scroll", rolou, true);
    aoFechar = () => {
        document.removeEventListener("pointerdown", foraDoMenu, true);
        document.removeEventListener("keydown", teclou, true);
        window.removeEventListener("resize", fecharMenuDeRolagem);
        window.removeEventListener("blur", fecharMenuDeRolagem);
        document.removeEventListener("scroll", rolou, true);
    };
}
