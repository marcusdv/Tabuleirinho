// =====================================================================
// A PÁGINA "TAGS" DAS INSTRUÇÕES (11/12/2026, pedido do dono): uma lista com cada TAG de dano e de cura (`{dano:fogo}`, `{cura:luz}`...), o nome e o que ela faz. Ao lado,
// um PALCO com DOIS tokens: QUEM LANÇA (em cima) e o ALVO, o GOBLIN (a mesma imagem da ficha de exemplo). CLICAR numa tag toca as duas animações: o gesto de quem lança
// (tabuleiro/animacoesDeLancamento.ts) e o dano ou a cura no alvo.
// As linhas saem das listas TIPOS_DE_DANO e TIPOS_DE_CURA (config.ts): um tipo novo aparece aqui sozinho, no GRUPO dele (GRUPOS_DE_DANO / GRUPOS_DE_CURA: cada
// grupo tem um título e a sua grade de botões; pedido do dono, 11/12/2026). Cada botão tem DUAS LINHAS: o nome em cima e a tag embaixo.
//
// As animações são as MESMAS do jogo (tabuleiro/animacoesDeVida.ts). O palco é um desenhista (renderer) do PixiJS com o próprio canvas, criado só quando a página Tags
// abre pela primeira vez; ele só desenha enquanto uma animação está rodando.
// =====================================================================

import { Assets, autoDetectRenderer, Container, Graphics, Sprite, type Renderer, type Texture } from "pixi.js";
import { GRUPOS_DE_CURA, GRUPOS_DE_DANO, MS_ANTECEDENCIA_LANCAMENTO, TIPOS_DE_CURA, TIPOS_DE_DANO } from "../config";
import { IMAGEM_GOBLIN } from "../exemplos";
import { criarEfeitoDeLancamento } from "../tabuleiro/animacoesDeLancamento";
import { aplicarDeformacao, criarEfeitoDeVida, sortearTipo, type EfeitoDeVida } from "../tabuleiro/animacoesDeVida";

// O PALCO (tamanho em pixels de CSS): quem lança em cima à esquerda e o alvo embaixo à direita, com espaço em volta para as animações.
const LARGURA_PALCO = 260;
const ALTURA_PALCO = 330;
const RAIO_TOKEN = 54; // o raio do token do goblin (o alvo)
const RAIO_LANCADOR = 34; // o raio do token de quem lança
const POS_LANCADOR = { x: 62, y: 66 };
const POS_ALVO = { x: 150, y: 222 };

/** Um token do palco: a raiz (que treme e deforma), o raio e a animação que está tocando nele. */
interface Ator {
    raiz: Container;
    raio: number;
    atual: EfeitoDeVida | null;
    /** Quantos ms depois do começo a animação dele anda (o alvo espera o gesto de quem lança, como no jogo). */
    atraso: number;
}

/**
 * Uma LINHA da lista: um botão com DUAS LINHAS, o NOME do tipo em cima e a TAG embaixo (pedido do dono, 11/12/2026: todos com a mesma altura). A descrição saiu
 * (a animação no token já mostra).
 */
function montarLinha(efeito: "dano" | "cura", tipo: string | null, nome: string): HTMLButtonElement {
    const linha = document.createElement("button");
    linha.type = "button";
    linha.className = "ajuda-tag";
    linha.dataset.efeito = efeito;
    linha.title = "Ver a animação nos tokens";
    // O ÍCONE do efeito (a espada do dano ou o coração da cura, os mesmos da ficha) no lugar da antiga faixa colorida da esquerda (pedido do dono, 11/12/2026).
    const icone = document.createElement("span");
    icone.className = `rolagem-efeito efeito-${efeito} ajuda-tag-icone`;
    icone.setAttribute("aria-hidden", "true");
    const textos = document.createElement("span");
    textos.className = "ajuda-tag-textos";
    const b = document.createElement("b");
    b.className = "ajuda-tag-nome";
    b.textContent = nome;
    const codigo = document.createElement("code");
    codigo.className = "ajuda-tag-codigo";
    codigo.textContent = tipo ? `{${efeito}:${tipo}}` : `{${efeito}}`;
    textos.append(b, codigo);
    linha.append(icone, textos);
    return linha;
}

/** Uma GRADE de botões (a classe da grade de sempre), com o TÍTULO do grupo acima quando há um. */
function montarGrupo(lista: HTMLElement, titulo: string | null): HTMLElement {
    if (titulo) {
        const h = document.createElement("h5");
        h.className = "ajuda-tags-grupo";
        h.textContent = titulo;
        lista.append(h);
    }
    const grade = document.createElement("div");
    grade.className = "ajuda-tags-lista";
    lista.append(grade);
    return grade;
}

export interface ExemplosDeTags {
    /** A página Tags ficou à vista: prepara o palco (na primeira vez). */
    ligar(): void;
    /** A página saiu da vista ou a janela fechou: para a animação. */
    desligar(): void;
}

/** Monta as linhas em `listaDano` e `listaCura` (a "comum" de cada e um tipo por linha) e o token do goblin em `palco`; `legenda` diz qual tag está tocando. */
export function criarExemplosDeTags(listaDano: HTMLElement, listaCura: HTMLElement, palco: HTMLElement, legenda: HTMLElement): ExemplosDeTags {
    const linhas: HTMLButtonElement[] = [];
    const adicionar = (lista: HTMLElement, efeito: "dano" | "cura", tipo: string | null, nome: string): void => {
        const linha = montarLinha(efeito, tipo, nome);
        linha.addEventListener("click", () => {
            for (const l of linhas) l.classList.toggle("tocando", l === linha);
            legenda.textContent = `${efeito === "dano" ? "Dano" : "Cura"}: ${nome}`;
            tocar(efeito, tipo);
        });
        linhas.push(linha);
        lista.append(linha);
    };
    // "Comum" no topo (sem título) e depois um grupo por vez, na ordem de GRUPOS_DE_DANO / GRUPOS_DE_CURA.
    const montarLista = (lista: HTMLElement, efeito: "dano" | "cura", grupos: readonly string[], tipos: readonly { id: string; nome: string; grupo: string }[]): void => {
        adicionar(montarGrupo(lista, null), efeito, null, "Comum");
        for (const g of grupos) {
            const doGrupo = tipos.filter((t) => t.grupo === g);
            if (doGrupo.length === 0) continue;
            const grade = montarGrupo(lista, g);
            for (const t of doGrupo) adicionar(grade, efeito, t.id, t.nome);
        }
    };
    montarLista(listaDano, "dano", GRUPOS_DE_DANO, TIPOS_DE_DANO);
    montarLista(listaCura, "cura", GRUPOS_DE_CURA, TIPOS_DE_CURA);

    let desenhista: Renderer | null = null;
    let preparando: Promise<void> | null = null;
    const cena = new Container();
    // DOIS TOKENS (pedido do dono, 11/12/2026): em cima à esquerda, QUEM LANÇA (um token simples, menor), e embaixo à direita o ALVO (o goblin). Cada um tem a sua raiz
    // (o tremor e a animação andam com ela, como no jogo) e a sua animação; as duas começam juntas, como quando o número é solto num token.
    const lancador: Ator = { raiz: new Container(), raio: RAIO_LANCADOR, atual: null, atraso: 0 };
    const alvo: Ator = { raiz: new Container(), raio: RAIO_TOKEN, atual: null, atraso: 0 };
    lancador.raiz.position.set(POS_LANCADOR.x, POS_LANCADOR.y);
    alvo.raiz.position.set(POS_ALVO.x, POS_ALVO.y);
    cena.addChild(lancador.raiz, alvo.raiz);
    const ANGULO = Math.atan2(POS_ALVO.y - POS_LANCADOR.y, POS_ALVO.x - POS_LANCADOR.x); // (a direção do lançador até o alvo)
    let comeco = 0;
    let quadro = 0;

    /** O TOKEN do goblin (o alvo): a foto recortada num círculo, com a borda branca (como os tokens do mapa). */
    function montarAlvo(textura: Texture): void {
        const foto = new Sprite(textura);
        foto.anchor.set(0.5);
        foto.width = foto.height = RAIO_TOKEN * 2;
        const mascara = new Graphics().circle(0, 0, RAIO_TOKEN).fill(0xffffff);
        foto.mask = mascara;
        const fundo = new Graphics().circle(0, 0, RAIO_TOKEN).fill(0x2a2a34);
        const borda = new Graphics().circle(0, 0, RAIO_TOKEN).stroke({ width: 3, color: 0xffffff });
        alvo.raiz.addChild(fundo, foto, mascara, borda);
    }
    /** O token de QUEM LANÇA: um disco azul com a borda branca e dois olhinhos (como um token sem imagem). */
    function montarLancador(): void {
        const r = RAIO_LANCADOR;
        lancador.raiz.addChild(
            new Graphics()
                .circle(0, 0, r)
                .fill(0x3a6ab0)
                .circle(-r * 0.3, -r * 0.1, r * 0.12)
                .fill(0x1a1a24)
                .circle(r * 0.3, -r * 0.1, r * 0.12)
                .fill(0x1a1a24)
                .circle(0, 0, r)
                .stroke({ width: 3, color: 0xffffff }),
        );
    }

    function desenhar(): void {
        desenhista?.render({ container: cena, clear: true });
    }

    function preparar(): Promise<void> {
        preparando ??= (async () => {
            const resolucao = Math.min(2, window.devicePixelRatio || 1);
            const [r, textura] = await Promise.all([
                autoDetectRenderer({ width: LARGURA_PALCO, height: ALTURA_PALCO, backgroundAlpha: 0, antialias: true, resolution: resolucao, autoDensity: true, preference: "webgl" }),
                Assets.load<Texture>(IMAGEM_GOBLIN),
            ]);
            desenhista = r;
            r.canvas.classList.add("ajuda-tags-canvas");
            r.canvas.setAttribute("aria-hidden", "true");
            palco.prepend(r.canvas);
            montarLancador();
            montarAlvo(textura);
            desenhar();
        })();
        return preparando;
    }

    /** Tira a animação de um token e o devolve ao normal. */
    function limpar(ator: Ator): void {
        ator.atual?.fx.destroy({ children: true });
        ator.atual?.atras?.destroy({ children: true });
        ator.atual = null;
        ator.raiz.scale.set(1);
        ator.raiz.rotation = 0;
        ator.raiz.pivot.set(0, 0);
    }
    /** Põe uma animação num token (a camada de baixo, `atras`, vai atrás do desenho dele). */
    function comecar(ator: Ator, efeito: EfeitoDeVida, atraso = 0): void {
        limpar(ator);
        ator.atual = efeito;
        ator.atraso = atraso;
        ator.raiz.addChild(efeito.fx);
        if (efeito.atras) ator.raiz.addChildAt(efeito.atras, 0);
        efeito.passo(0);
    }

    function passo(agora: number): void {
        let rodando = false;
        for (const ator of [lancador, alvo]) {
            const efeito = ator.atual;
            if (!efeito) continue;
            const t = Math.max(0, Math.min(1, (agora - comeco - ator.atraso) / efeito.duracao));
            efeito.passo(t);
            aplicarDeformacao(ator.raiz, efeito, t, 1, ator.raio); // (o tremor e a deformação, como no jogo)
            if (t >= 1) limpar(ator);
            else rodando = true;
        }
        desenhar();
        if (rodando) quadro = requestAnimationFrame(passo);
    }

    /** Toca as duas animações (recomeçam se outras estavam no meio): o gesto de quem lança e o dano ou a cura no alvo. */
    function tocar(efeito: "dano" | "cura", tipoPedido: string | null): void {
        const tipo = sortearTipo(tipoPedido) ?? null; // (o "corte-aleatorio" sorteia uma vez: os dois tokens fazem o mesmo corte)
        void preparar().then(() => {
            cancelAnimationFrame(quadro);
            comecar(lancador, criarEfeitoDeLancamento(efeito, tipo, RAIO_LANCADOR, ANGULO));
            comecar(alvo, criarEfeitoDeVida(efeito, tipo, RAIO_TOKEN, ANGULO + Math.PI), MS_ANTECEDENCIA_LANCAMENTO); // (o alvo começa depois do gesto e o dano chega do lado de quem lança)
            comeco = performance.now();
            quadro = requestAnimationFrame(passo);
        });
    }

    return {
        ligar() {
            void preparar();
        },
        desligar() {
            cancelAnimationFrame(quadro);
            if (lancador.atual || alvo.atual) {
                limpar(lancador);
                limpar(alvo);
                desenhar();
            }
        },
    };
}
