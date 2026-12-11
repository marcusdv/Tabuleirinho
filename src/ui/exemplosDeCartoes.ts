// =====================================================================
// PERSONALIZAR CARTÕES, na página Tags das Instruções (11/12/2026, pedido do dono: "uma área mostrando como os cards podem ser customizados, igual ao que temos com o
// token"). Botões de COR (a padrão, as CORES_CARTAO com nome e um exemplo por código) e de MODELO (magia, cura, item, habilidade); ao lado, a PRÉVIA do cartão como
// ele aparece no CHAT e, embaixo, o TEXTO que se escreve na ficha para chegar nele.
//
// A prévia usa o MESMO código do chat (`corpoDoCartao` e `criarAvatar`, ui/chat.ts) e o mesmo leitor da ficha (`analisarFicha` + `rolarCartaoDaAnalise`, formulas.ts),
// com um sorteio fixo: o que se vê aqui é o que o jogo faz com esse texto.
// =====================================================================

import { CORES_CARTAO } from "../config";
import { analisarFicha, rolarCartaoDaAnalise } from "../formulas";
import { corpoDoCartao, criarAvatar } from "./chat";

/** Os MODELOS de cartão: `{cor}` no texto é trocado pela marca da cor escolhida (ou some, na cor padrão). */
const MODELOS: readonly { nome: string; texto: string }[] = [
    {
        nome: "Magia",
        texto: '(Bola de Fogo){cor}"""\n# Bola de Fogo\n*Evocação de 3º nível*, alcance 45 m.\nSalvaguarda de Destreza, CD [15].\nDano: [8d6]{dano:fogo} de fogo (metade se passar).\n"""',
    },
    { nome: "Cura", texto: '(Cura em Massa){cor}"""\n## Cura em Massa\nCada aliado a até 9 m recupera [2d6 + 3]{cura:luz} pontos de vida.\n"""' },
    { nome: "Item", texto: '(Amuleto de Aurora){cor}"""\n**Amuleto de Aurora** (raro)\nUma vez por descanso, ilumina 9 m de raio por 1 hora.\n"""' },
    {
        nome: "Habilidade",
        texto: '(Fúria){cor}"""\n### Fúria (ação bônus)\nPor 1 minuto: **+2** no dano corpo a corpo e *resistência* a dano físico.\nUsos: [3] por descanso longo.\n"""',
    },
];
/** As CORES: a padrão (sem marca), as com nome e um exemplo de código. `marca` = o que vai entre as chaves; `cor` = 0xRRGGBB (null = o verde-água padrão). */
const CORES: readonly { nome: string; marca: string | null; cor: number | null }[] = [
    { nome: "Padrão (sem cor)", marca: null, cor: null },
    ...CORES_CARTAO.map((c) => ({ nome: c.nome, marca: c.nome, cor: c.cor })),
    { nome: "Código #8a6a3a", marca: "#8a6a3a", cor: 0x8a6a3a },
];
const SORTEIO_FIXO = (): number => 0.6; // (os números da prévia não mudam a cada clique)
const COR_PADRAO = 0x4dd0b4; // (o verde-água do cartão sem cor: o mesmo do CSS, só para o botão "Padrão")

const hex = (cor: number): string => `#${cor.toString(16).padStart(6, "0")}`;

/** Monta a área em `cores`, `modelos`, `previa` e `codigo` (elementos do index.html). */
export function criarExemplosDeCartoes(cores: HTMLElement, modelos: HTMLElement, previa: HTMLElement, codigo: HTMLElement): void {
    let corAtual = CORES[0];
    let modeloAtual = MODELOS[0];

    /** O texto do modelo com a marca da cor escolhida. */
    const textoAtual = (): string => modeloAtual.texto.replace("{cor}", corAtual.marca === null ? "" : `{${corAtual.marca}}`);

    function desenhar(): void {
        const texto = textoAtual();
        // A PRÉVIA: o cartão do chat, montado do texto pelo mesmo leitor do jogo.
        const rolado = rolarCartaoDaAnalise(analisarFicha(texto), 0, "Exemplo", SORTEIO_FIXO);
        const cartao = document.createElement("div");
        cartao.className = "chat-mensagem chat-rolagem chat-cartao-ficha";
        if (rolado.ok) {
            if (rolado.valor.cor !== undefined) cartao.style.setProperty("--cor-cartao", hex(rolado.valor.cor));
            const cabecalho = document.createElement("div");
            cabecalho.className = "chat-cabecalho";
            const autor = document.createElement("strong");
            autor.textContent = "Você";
            const hora = document.createElement("time");
            hora.textContent = "20:30";
            cabecalho.append(autor, hora);
            const titulo = document.createElement("p");
            titulo.className = "chat-formula chat-titulo-ficha";
            const nome = document.createElement("strong");
            nome.textContent = rolado.valor.nome;
            titulo.append(nome);
            const criatura = document.createElement("p");
            criatura.className = "chat-criatura";
            criatura.textContent = rolado.valor.ficha;
            cartao.append(criarAvatar("Você"), cabecalho, titulo, criatura, corpoDoCartao(rolado.valor));
        } else cartao.textContent = rolado.erro; // (não acontece com os modelos daqui; fica por segurança)
        previa.replaceChildren(cartao);
        // O TEXTO da ficha, colorido como na ficha: o nome do cartão, a marca da cor (na própria cor) e as [expressões].
        const pecas: Node[] = [];
        const nomeDoCartao = /^\([^)]*\)/.exec(texto)?.[0] ?? "";
        const span = (classe: string, t: string): HTMLSpanElement => {
            const s = document.createElement("span");
            s.className = classe;
            s.textContent = t;
            return s;
        };
        pecas.push(span("trecho cartao-nome", nomeDoCartao));
        let resto = texto.slice(nomeDoCartao.length);
        if (corAtual.marca !== null) {
            const marca = span("ajuda-cartoes-marca", `{${corAtual.marca}}`);
            marca.style.setProperty("--cor-marca", hex(corAtual.cor ?? COR_PADRAO));
            pecas.push(marca);
            resto = resto.slice(corAtual.marca.length + 2);
        }
        let ultimo = 0;
        for (const e of resto.matchAll(/\[[^\]\n]*\](?:\{[^}\n]*\})?/g)) {
            pecas.push(document.createTextNode(resto.slice(ultimo, e.index)));
            pecas.push(span("trecho cartao-formula", e[0]));
            ultimo = e.index + e[0].length;
        }
        pecas.push(document.createTextNode(resto.slice(ultimo)));
        codigo.replaceChildren(...pecas);
    }

    /** Liga um grupo de botões em que só um fica marcado. */
    function grupo<T>(onde: HTMLElement, itens: readonly T[], montar: (item: T, botao: HTMLButtonElement) => void, aoEscolher: (item: T) => void): void {
        const botoes = itens.map((item, i) => {
            const b = document.createElement("button");
            b.type = "button";
            b.setAttribute("aria-pressed", String(i === 0));
            montar(item, b);
            b.addEventListener("click", () => {
                for (const o of botoes) o.setAttribute("aria-pressed", String(o === b));
                aoEscolher(item);
                desenhar();
            });
            return b;
        });
        onde.replaceChildren(...botoes);
    }
    grupo(
        cores,
        CORES,
        (c, b) => {
            b.className = "ajuda-cartoes-cor";
            b.style.setProperty("--cor-amostra", hex(c.cor ?? COR_PADRAO));
            b.title = c.marca === null ? "Sem marca de cor: o verde-água padrão" : `{${c.marca}}`;
            b.setAttribute("aria-label", c.nome);
            if (c.marca === null) b.classList.add("padrao");
        },
        (c) => (corAtual = c),
    );
    grupo(
        modelos,
        MODELOS,
        (m, b) => {
            b.className = "ajuda-cartoes-modelo";
            b.textContent = m.nome;
        },
        (m) => (modeloAtual = m),
    );
    desenhar();
}
