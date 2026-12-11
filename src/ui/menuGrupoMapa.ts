// =====================================================================
// PAINEL DE AÇÕES DOS TOKENS NO TABULEIRO (HTML): abre no clique direito, para UM token ou para VÁRIOS selecionados (pedido do dono, 17/11/2026). Só oferece o que TODOS os tokens
// podem receber: se todos têm o status de uma ação (Dano, Cura...), a ação aparece. Clicar numa ação abre um CAMPO dentro do próprio painel (sem janela): digite um número ou dados
// (ex.: 7, 2d6+3), veja a conta logo abaixo e aperte Enter. Com vários tokens os dados são rolados UMA vez (o mesmo total para todos). "Add condição" liga a condição escolhida em todos.
// Um token só também ganha a LUZ ("Luz ▸", etapa 2 da visão, 07/12/2026: tocha, vela, magia Luz; só para quem edita o token) e as "extras" (Adicionar à iniciativa).
// A LUZ e as CONDIÇÕES abrem num PAINEL AO LADO (#menu-grupo-lado; 11/12/2026, pedido do dono: "uma janela ao lado em vez da mesma janela"). O "Remover do tabuleiro" de vários continua no cartão de aviso EMBAIXO, como antes.
// Fecha com Esc, com um clique fora ou ao aplicar. Os nomes entram por textContent (nunca como HTML).
// =====================================================================

import { CONDICOES, urlDoIcone } from "../condicoes";
import { criarListaDeLuz } from "./opcoesDeLuz";
import { limitar } from "../coordenadas";
import { formulaDosDados } from "../dados";
import { acoesEmComum, estado, lerQuantia, rotuloDoStatus, statusDaAcao, type AcaoDaMesa, type Token } from "../estado";

export interface OpcoesMenuGrupoMapa {
    /** A pessoa digitou o valor de uma ação (Dano, Cura...) e apertou Enter: aplicar nestes tokens (um número ou dados). */
    aoAplicar(acaoId: number, texto: string, tokens: Token[]): void;
    /** Escolheu uma condição: `ligar` = ligar em todos (se todos já a têm, desliga de todos). */
    aoCondicao(condicaoId: string, ligar: boolean, tokens: Token[]): void;
    /** A LUZ do token (só para um token): quem pode acender, qual está acesa (metros; 0 = nenhuma) e o que fazer ao escolher (0 = apagar). */
    luz?: {
        podeUsar(token: Token): boolean;
        atual(token: Token): number;
        aoEscolher(token: Token, metros: number): void;
    };
}

/** Um item a mais no fim do painel (só para um token: "Adicionar à iniciativa", "+ Nova ação"). */
export interface ExtraDoPainel {
    texto: string;
    dica?: string;
    /** A classe do ícone SVG do item (ex.: "icone-emanacao"); com `comX`, um ✕ vermelho aparece no canto do ícone ("remover"). */
    icone?: string;
    comX?: boolean;
    aoClicar(): void;
}

export interface MenuGrupoMapa {
    /** Abre o painel perto de (x, y), da tela, para estes tokens. */
    abrir(x: number, y: number, tokens: Token[], extras?: ExtraDoPainel[]): void;
    fechar(): void;
}

export function criarMenuGrupoMapa(opcoes: OpcoesMenuGrupoMapa): MenuGrupoMapa {
    const menu = document.getElementById("menu-grupo-mapa") as HTMLElement;
    // O PAINEL AO LADO (11/12/2026): a lista de luzes ou a grade de condições, encostado no menu (à direita; à esquerda se não couber), na altura do botão que o abriu.
    const lado = document.getElementById("menu-grupo-lado") as HTMLElement;
    let ladoDe: "luz" | "condicoes" | null = null;
    let botaoDoLado: HTMLElement | null = null;
    let alvos: Token[] = [];
    let ponto = { x: 0, y: 0 }; // onde o painel foi aberto (para o re-encaixe quando ele CRESCE: o campo de valor e a grade de condições)

    /** Mantém o painel inteiro dentro da janela (chamado ao abrir e quando ele cresce). */
    function caber(): void {
        const caixa = menu.getBoundingClientRect();
        menu.style.left = `${Math.max(4, Math.min(ponto.x, window.innerWidth - caixa.width - 4))}px`;
        menu.style.top = `${Math.max(4, Math.min(ponto.y, window.innerHeight - caixa.height - 4))}px`;
        posicionarLado();
    }

    /** O painel ao lado: à DIREITA do menu (à esquerda, se não couber), com o topo na altura do botão que o abriu, sempre dentro da janela. */
    function posicionarLado(): void {
        if (lado.hidden) return;
        const m = menu.getBoundingClientRect();
        const origem = botaoDoLado?.getBoundingClientRect() ?? m;
        const c = lado.getBoundingClientRect();
        let x = m.right + 6;
        if (x + c.width > window.innerWidth - 4) x = m.left - c.width - 6;
        lado.style.left = `${Math.max(4, x)}px`;
        lado.style.top = `${Math.max(4, Math.min(origem.top - 8, window.innerHeight - c.height - 4))}px`;
    }
    function fecharLado(): void {
        lado.hidden = true;
        lado.replaceChildren();
        ladoDe = null;
        botaoDoLado?.classList.remove("aberta");
        botaoDoLado = null;
    }
    /** Abre `conteudo` no painel ao lado (clicar de novo no mesmo botão FECHA; abrir o outro troca o conteúdo). */
    function abrirAoLado(qual: "luz" | "condicoes", titulo: string, conteudo: HTMLElement, origem: HTMLElement): void {
        const mesmo = ladoDe === qual;
        fecharLado();
        if (mesmo) return;
        menu.querySelector(".linha-valor-grupo")?.remove(); // (o campo de uma ação fecha: um assunto por vez)
        menu.querySelectorAll("button.aberta").forEach((b) => b.classList.remove("aberta"));
        const cabecalho = document.createElement("h1");
        cabecalho.textContent = titulo;
        lado.replaceChildren(cabecalho, conteudo);
        lado.hidden = false;
        ladoDe = qual;
        botaoDoLado = origem;
        origem.classList.add("aberta");
        posicionarLado();
    }

    function fechar(): void {
        fecharLado();
        menu.hidden = true;
        alvos = [];
        document.removeEventListener("pointerdown", aoApertarFora, true);
        document.removeEventListener("keydown", aoTeclar, true);
    }
    function aoApertarFora(e: PointerEvent): void {
        if (!menu.contains(e.target as Node) && !lado.contains(e.target as Node)) fechar();
    }
    function aoTeclar(e: KeyboardEvent): void {
        if (e.key !== "Escape") return;
        fechar(); // (sem `stopPropagation`: o mesmo Esc também fecha a engrenagem do token, que escuta a janela)
    }

    function botao(texto: string, aoClicar: () => void, dica = ""): HTMLButtonElement {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "menuitem");
        b.textContent = texto;
        if (dica) b.title = dica;
        b.addEventListener("click", aoClicar);
        return b;
    }

    /** A CONTA que aparece embaixo do campo, a cada tecla: o que vai acontecer. Um token: "HP: 10 − 7 = 3". Vários: o que vale para todos. `ok` = o texto é válido (Enter aplica). */
    function previa(acao: AcaoDaMesa, texto: string): { texto: string; erro: boolean; ok: boolean } {
        if (texto.trim() === "") return { texto: "", erro: false, ok: false };
        const quantia = lerQuantia(texto);
        if (!quantia) return { texto: "Não entendi: escreva um número (ex.: 7) ou dados (ex.: 2d6+3).", erro: true, ok: false };
        const sinal = acao.efeito === "reduzir" ? "−" : "+";
        const quantidade = quantia.tipo === "numero" ? String(quantia.valor) : formulaDosDados(quantia.quantidade, quantia.lados, quantia.modificador);
        // Vários tokens: só a quantidade e quantos tokens (sem explicações; os dados são rolados uma vez, o mesmo total para todos).
        if (alvos.length > 1) return { texto: `${sinal} ${quantidade} em ${alvos.length} tokens`, erro: false, ok: true };
        const status = statusDaAcao(alvos[0], acao);
        const valor = status ? alvos[0].valores.find((v) => v.id === status.id) : undefined;
        if (!status || !valor || valor.oculto) return { texto: `${sinal} ${quantidade}`, erro: false, ok: true }; // (um status que esta pessoa não pode ver: sem a conta, só a quantidade)
        const nome = rotuloDoStatus(status);
        if (quantia.tipo === "numero") {
            const depois = limitar(acao.efeito === "reduzir" ? valor.atual - quantia.valor : valor.atual + quantia.valor, 0, valor.max);
            return { texto: `${nome}: ${valor.atual} ${sinal} ${quantia.valor} = ${depois}`, erro: false, ok: true };
        }
        return { texto: `${nome}: ${valor.atual} ${sinal} ${quantidade}`, erro: false, ok: true };
    }

    /** O CAMPO que abre dentro do painel, logo abaixo do botão da ação clicada (só um por vez). */
    function abrirCampo(acao: AcaoDaMesa, depoisDe: HTMLElement): void {
        fecharLado();
        menu.querySelector(".linha-valor-grupo")?.remove();
        menu.querySelectorAll("button.aberta").forEach((b) => b.classList.remove("aberta"));
        depoisDe.classList.add("aberta");
        const bloco = document.createElement("div");
        bloco.className = "linha-valor-grupo";
        const linha = document.createElement("div");
        linha.className = "linha";
        const campo = document.createElement("input");
        campo.type = "text";
        campo.placeholder = "Valor ou dados (ex.: 7, 2d6+3)";
        campo.autocomplete = "off";
        campo.setAttribute("aria-label", `Valor de ${acao.nome}`);
        const aplicarBotao = document.createElement("button");
        aplicarBotao.type = "button";
        aplicarBotao.className = "aplicar";
        aplicarBotao.textContent = acao.nome;
        aplicarBotao.disabled = true;
        linha.append(campo, aplicarBotao);
        const conta = document.createElement("p");
        conta.className = "previa";
        bloco.append(linha, conta);
        depoisDe.after(bloco);

        const atualizar = (): void => {
            const p = previa(acao, campo.value);
            conta.textContent = p.texto;
            conta.classList.toggle("erro", p.erro);
            aplicarBotao.disabled = !p.ok;
        };
        const aplicar = (): void => {
            if (aplicarBotao.disabled) return;
            const texto = campo.value;
            const lista = alvos;
            fechar();
            opcoes.aoAplicar(acao.id, texto, lista);
        };
        campo.addEventListener("input", atualizar);
        campo.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.isComposing) {
                e.preventDefault();
                aplicar();
            }
        });
        aplicarBotao.addEventListener("click", aplicar);
        caber();
        campo.focus();
    }

    /**
     * A grade das condições: as que TODOS já têm ficam marcadas (clicar nelas desliga de todos); as outras ligam em todos.
     * A ORDEM (pedido do dono, 19/11/2026): o "Morto" SEMPRE em primeiro (acesso rápido), depois as condições LIGADAS (as escolhidas sobem), depois as outras, cada grupo na ordem da lista da mesa.
     * Ao ligar ou desligar uma condição a grade se reordena na hora.
     */
    /** "Luz ▸": abre a lista de luzes no PAINEL AO LADO (a acesa fica marcada; botões rápidos e um campo para outro valor); escolher acende e fecha tudo. */
    function desenharLuzes(token: Token, luz: NonNullable<OpcoesMenuGrupoMapa["luz"]>, origem: HTMLElement): void {
        const lista = criarListaDeLuz({
            atual: luz.atual(token),
            textoApagar: "Apagar a luz",
            aoEscolher: (metros) => {
                fechar();
                luz.aoEscolher(token, metros);
            },
        });
        abrirAoLado("luz", "Luz", lista, origem);
    }

    function desenharCondicoes(origem: HTMLElement): void {
        const grade = document.createElement("div");
        grade.className = "grade-condicoes-grupo";
        const itensDaGrade: { id: string; botao: HTMLButtonElement; posicao: number }[] = [];
        const reordenar = (): void => {
            const peso = (i: { id: string; botao: HTMLButtonElement }): number => (i.id === "Morto" ? 0 : i.botao.classList.contains("ativa") ? 1 : 2);
            grade.append(...itensDaGrade.toSorted((a, b) => peso(a) - peso(b) || a.posicao - b.posicao).map((i) => i.botao)); // (anexar de novo só MOVE os botões que já existem)
        };
        for (const condicao of CONDICOES) {
            let todosTem = alvos.every((t) => t.condicoes.includes(condicao.id)); // (muda a cada clique: a caixa FICA ABERTA para escolher várias condições)
            const b = document.createElement("button");
            b.type = "button";
            b.className = `condicao-grupo${todosTem ? " ativa" : ""}`;
            const dicaDe = (): string => (alvos.length === 1 ? (todosTem ? `${condicao.nome}: clique para tirar` : `${condicao.nome}: colocar`) : todosTem ? `${condicao.nome}: todos têm; clique para tirar de todos` : `${condicao.nome}: colocar em todos`);
            b.title = dicaDe();
            const imagem = document.createElement("img");
            imagem.src = urlDoIcone(condicao.id);
            imagem.alt = "";
            imagem.draggable = false;
            const rotulo = document.createElement("span");
            rotulo.textContent = condicao.nome;
            b.append(imagem, rotulo);
            b.addEventListener("click", () => {
                // NÃO fecha a caixa (pedido do dono, 17/11/2026): a pessoa pode escolher várias condições seguidas. O botão muda na hora (o servidor confirma depois).
                todosTem = !todosTem;
                opcoes.aoCondicao(condicao.id, todosTem, alvos);
                b.classList.toggle("ativa", todosTem);
                b.title = dicaDe();
                reordenar(); // (a escolhida sobe; a que saiu desce)
            });
            itensDaGrade.push({ id: condicao.id, botao: b, posicao: itensDaGrade.length });
        }
        reordenar();
        abrirAoLado("condicoes", "Condições", grade, origem); // (só um assunto no painel ao lado: abrir as condições troca a lista de luzes, e vice-versa)
    }

    return {
        abrir(x, y, tokens, extras = []) {
            fecharLado();
            alvos = [...tokens];
            const titulo = document.createElement("h1");
            titulo.textContent = alvos.length === 1 ? alvos[0].nome : `${alvos.length} tokens selecionados`;
            const itens: HTMLElement[] = [titulo];
            const comuns = acoesEmComum(alvos);
            for (const acao of comuns) {
                const b = botao(acao.nome, () => abrirCampo(acao, b), alvos.length === 1 ? `${acao.nome}: digite o valor aqui mesmo` : `${acao.nome} em todos os selecionados (os dados são rolados uma vez: o mesmo total para todos)`);
                itens.push(b);
            }
            if (comuns.length === 0) {
                const nada = document.createElement("p");
                nada.className = "grupo-vazio";
                // Sem acesso ao token (o jogador só recebe a peça, sem a ficha): o motivo é o ACESSO, e não "não tem ficha" (seria falso e repetiria o aviso de sem acesso).
                const semAcesso = !estado.mestre && alvos.some((t) => t.somenteMapa === true);
                nada.textContent = semAcesso
                    ? "Você não tem acesso a este token."
                    : alvos.length === 1
                      ? "Este token não tem status para receber dano ou cura (precisa de uma ficha com a variável do status)."
                      : "Nenhuma ação vale para todos (algum não tem o status ou a ficha).";
                itens.push(nada);
            }
            const luz = opcoes.luz;
            const sozinho = alvos[0];
            if (luz && alvos.length === 1 && sozinho && luz.podeUsar(sozinho)) {
                const acesa = luz.atual(sozinho);
                const bLuz = botao(acesa > 0 ? `Luz: ${String(acesa).replace(".", ",")} m ▸` : "Luz ▸", () => desenharLuzes(sozinho, luz, bLuz), "Acender ou apagar uma luz no token (tocha, vela, magia Luz): dura enquanto ele estiver no tabuleiro. Abre ao lado");
                itens.push(bLuz);
            }
            const bCondicao = botao("Add condição ▸", () => desenharCondicoes(bCondicao), alvos.length === 1 ? "Colocar ou tirar uma condição (abre ao lado)" : "Colocar uma condição em todos os selecionados (abre ao lado)");
            itens.push(bCondicao);
            for (const extra of extras) {
                const item = botao(extra.texto, () => {
                    fechar();
                    extra.aoClicar();
                }, extra.dica ?? "");
                if (extra.icone) {
                    // Com ícone: o símbolo (e, se for o caso, um ✕ no canto dele) vem antes do texto.
                    const caixa = document.createElement("span");
                    caixa.className = "extra-icone";
                    const icone = document.createElement("span");
                    icone.className = `icone-svg ${extra.icone}`;
                    icone.setAttribute("aria-hidden", "true");
                    caixa.append(icone);
                    if (extra.comX) {
                        const x = document.createElement("span");
                        x.className = "extra-x";
                        x.textContent = "✕";
                        x.setAttribute("aria-hidden", "true");
                        caixa.append(x);
                    }
                    item.classList.add("com-icone");
                    item.replaceChildren(caixa, document.createTextNode(extra.texto)); // (o texto entra como TEXTO)
                }
                itens.push(item);
            }
            menu.replaceChildren(...itens);
            menu.hidden = false;
            ponto = { x, y };
            caber(); // (dentro da janela: se não couber à direita ou embaixo, recua)
            document.addEventListener("pointerdown", aoApertarFora, true);
            document.addEventListener("keydown", aoTeclar, true);
        },
        fechar,
    };
}
