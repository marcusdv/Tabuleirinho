// =====================================================================
// A PÁGINA "TAGS" DAS INSTRUÇÕES (11/12/2026, pedido do dono): uma lista com cada TAG de dano e de cura (`{dano:fogo}`, `{cura:luz}`...), o nome e o que ela faz. Ao lado,
// um PALCO com DOIS tokens LADO A LADO numa grade: QUEM LANÇA (à esquerda) e o ALVO, o GOBLIN (a mesma imagem da ficha de exemplo), cada um num quadrado; os botões
// − e + mudam a DISTÂNCIA entre eles (de 1 = colados a 5 quadrados; as casas diminuem para caber). CLICAR numa tag toca as duas animações: o gesto de quem lança
// (tabuleiro/animacoesDeLancamento.ts) e o dano ou a cura no alvo.
// As linhas saem das listas TIPOS_DE_DANO e TIPOS_DE_CURA (config.ts): um tipo novo aparece aqui sozinho, no GRUPO dele (GRUPOS_DE_DANO / GRUPOS_DE_CURA: cada
// grupo tem um título e a sua grade de botões; pedido do dono, 11/12/2026). Cada botão tem DUAS LINHAS: o nome em cima e a tag embaixo.
//
// As animações são as MESMAS do jogo (tabuleiro/animacoesDeVida.ts). O palco é um desenhista (renderer) do PixiJS com o próprio canvas, criado só quando a página Tags
// abre pela primeira vez; ele só desenha enquanto uma animação está rodando.
// =====================================================================

import { Assets, autoDetectRenderer, Container, Graphics, Sprite, type Renderer, type Texture } from "pixi.js";
import {
    ALTURA_PALCO_TAGS,
    DISTANCIA_INICIAL_PALCO_TAGS,
    DISTANCIA_MAX_PALCO_TAGS,
    DISTANCIA_MIN_PALCO_TAGS,
    FOLGA_TOKEN,
    FRACAO_ALTURA_TOKENS_PALCO_TAGS,
    GRUPOS_DE_CURA,
    GRUPOS_DE_DANO,
    LARGURA_PALCO_TAGS,
    MS_ANTECEDENCIA_LANCAMENTO,
    PX_CASA_MAX_PALCO_TAGS,
    PX_MARGEM_PALCO_TAGS,
    TAMANHO_CASA,
    TIPOS_DE_CURA,
    TIPOS_DE_DANO,
} from "../config";
import { IMAGEM_GOBLIN } from "../exemplos";
import { criarEfeitoDeLancamento } from "../tabuleiro/animacoesDeLancamento";
import { aplicarDeformacao, criarEfeitoDeVida, type EfeitoDeVida } from "../tabuleiro/animacoesDeVida";

/**
 * Onde ficam os dois tokens a `distancia` quadrados um do outro (1 = colados): o lado da CASA (o maior que cabe na largura do palco, até PX_CASA_MAX_PALCO_TAGS), o raio
 * dos tokens (a mesma folga do mapa, na proporção da casa) e o centro de cada um. Os dois ficam centralizados no palco, na mesma altura.
 */
function arrumacao(distancia: number): { casa: number; raio: number; xLancador: number; xAlvo: number; y: number; x0: number } {
    const casa = Math.min(PX_CASA_MAX_PALCO_TAGS, (LARGURA_PALCO_TAGS - 2 * PX_MARGEM_PALCO_TAGS) / (distancia + 1));
    const x0 = (LARGURA_PALCO_TAGS - casa * (distancia + 1)) / 2; // (a borda esquerda da casa de quem lança)
    return {
        casa,
        raio: casa / 2 - (FOLGA_TOKEN * casa) / TAMANHO_CASA,
        xLancador: x0 + casa / 2,
        xAlvo: x0 + casa * distancia + casa / 2,
        y: ALTURA_PALCO_TAGS * FRACAO_ALTURA_TOKENS_PALCO_TAGS,
        x0,
    };
}

/** "Colados (1 quadrado, 1,5 m)" ou "3 quadrados (4,5 m)": a distância como no livro, em metros. */
function textoDaDistancia(d: number): string {
    const metros = (d * 1.5).toLocaleString("pt-BR");
    return d === 1 ? `Colados (1 quadrado, ${metros} m)` : `${d} quadrados (${metros} m)`;
}

/** Um token do palco: a raiz (que treme e deforma), o raio e a animação que está tocando nele. */
interface Ator {
    raiz: Container;
    /** O desenho do token (redesenhado quando a distância muda o tamanho da casa). */
    corpo: Container;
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

/**
 * O TÍTULO de um GRUPO na lista (12/12/2026, pedidos do dono: "colunas separadas por tópico" e "o título com a mesma altura dos botões"): o título e os botões do grupo
 * são itens SOLTOS da mesma lista, que desce pelas colunas (CSS `columns`): quando um grupo acaba, o próximo começa logo abaixo, e um grupo comprido CONTINUA no alto da
 * coluna seguinte. Como o título tem a altura de um botão, as colunas ficam alinhadas em linhas iguais. Devolve onde pôr os botões (a própria lista).
 */
function montarGrupo(lista: HTMLElement, titulo: string): HTMLElement {
    const h = document.createElement("h5");
    h.className = "ajuda-tags-grupo";
    h.textContent = titulo;
    lista.append(h);
    return lista;
}

export interface ExemplosDeTags {
    /** A página Tags ficou à vista: prepara o palco (na primeira vez). */
    ligar(): void;
    /** A página saiu da vista ou a janela fechou: para a animação. */
    desligar(): void;
}

/**
 * Monta as linhas em `listaDano` e `listaCura` (a "comum" de cada e um tipo por linha) e os tokens em `palco`. O palco só tem o desenho e a DISTÂNCIA (− valor +): a legenda
 * ("Dano: Fogo") e a linha "à esquerda, quem lança" saíram a pedido do dono (11/12/2026); a tag que está tocando fica marcada na lista (classe `tocando`).
 */
export function criarExemplosDeTags(listaDano: HTMLElement, listaCura: HTMLElement, palco: HTMLElement): ExemplosDeTags {
    const linhas: HTMLButtonElement[] = [];
    const adicionar = (lista: HTMLElement, efeito: "dano" | "cura", tipo: string | null, nome: string): void => {
        const linha = montarLinha(efeito, tipo, nome);
        linha.addEventListener("click", () => {
            for (const l of linhas) l.classList.toggle("tocando", l === linha);
            tocar(efeito, tipo);
        });
        linhas.push(linha);
        lista.append(linha);
    };
    // "Comum" no topo (sem título) e depois um grupo por vez, na ordem de GRUPOS_DE_DANO / GRUPOS_DE_CURA.
    const montarLista = (lista: HTMLElement, efeito: "dano" | "cura", grupos: readonly string[], tipos: readonly { id: string; nome: string; grupo: string }[]): void => {
        adicionar(montarGrupo(lista, "Comum"), efeito, null, "Comum");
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
    // DOIS TOKENS (pedido do dono, 11/12/2026): à esquerda, QUEM LANÇA (um token simples), e à direita o ALVO (o goblin), cada um num quadrado da grade. Cada um tem a sua
    // raiz (o tremor e a animação andam com ela, como no jogo) e a sua animação; as duas começam juntas, como quando o número é solto num token.
    const grade = new Graphics(); // (a grade fraca do fundo: mostra a distância em quadrados)
    const lancador: Ator = { raiz: new Container(), corpo: new Container(), raio: 0, atual: null, atraso: 0 };
    const alvo: Ator = { raiz: new Container(), corpo: new Container(), raio: 0, atual: null, atraso: 0 };
    lancador.raiz.addChild(lancador.corpo);
    alvo.raiz.addChild(alvo.corpo);
    cena.addChild(grade, lancador.raiz, alvo.raiz);
    const ANGULO = 0; // (a direção do lançador até o alvo: os dois na mesma altura, o alvo à direita)
    let comeco = 0;
    let quadro = 0;
    let distancia = DISTANCIA_INICIAL_PALCO_TAGS;
    let texturaDoGoblin: Texture | null = null;
    let ultimaTag: { efeito: "dano" | "cura"; tipo: string | null } | null = null; // (mudar a distância toca de novo a última tag)

    /** O TOKEN do goblin (o alvo): a foto recortada num círculo, com a borda branca (como os tokens do mapa). */
    function montarAlvo(textura: Texture): void {
        const r = alvo.raio;
        const foto = new Sprite(textura);
        foto.anchor.set(0.5);
        foto.width = foto.height = r * 2;
        const mascara = new Graphics().circle(0, 0, r).fill(0xffffff);
        foto.mask = mascara;
        const fundo = new Graphics().circle(0, 0, r).fill(0x2a2a34);
        const borda = new Graphics().circle(0, 0, r).stroke({ width: 3, color: 0xffffff });
        alvo.corpo.addChild(fundo, foto, mascara, borda);
    }
    /** O token de QUEM LANÇA: um disco azul com a borda branca e dois olhinhos (como um token sem imagem). */
    function montarLancador(): void {
        const r = lancador.raio;
        lancador.corpo.addChild(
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

    /** Põe os tokens e a grade no lugar para a `distancia` atual (e redesenha os tokens no tamanho da casa). */
    function arrumar(): void {
        const a = arrumacao(distancia);
        for (const ator of [lancador, alvo]) {
            for (const filho of ator.corpo.removeChildren()) filho.destroy();
            ator.raio = a.raio;
        }
        lancador.raiz.position.set(a.xLancador, a.y);
        alvo.raiz.position.set(a.xAlvo, a.y);
        montarLancador();
        if (texturaDoGoblin) montarAlvo(texturaDoGoblin);
        // A GRADE: linhas fracas no tamanho da casa, alinhadas com os quadrados dos tokens, no palco todo.
        grade.clear();
        const inicioX = a.x0 - Math.ceil(a.x0 / a.casa) * a.casa;
        const topo = a.y - a.casa / 2;
        const inicioY = topo - Math.ceil(topo / a.casa) * a.casa;
        for (let x = inicioX; x <= LARGURA_PALCO_TAGS; x += a.casa) grade.moveTo(x, 0).lineTo(x, ALTURA_PALCO_TAGS);
        for (let y = inicioY; y <= ALTURA_PALCO_TAGS; y += a.casa) grade.moveTo(0, y).lineTo(LARGURA_PALCO_TAGS, y);
        grade.stroke({ width: 1, color: 0xffffff, alpha: 0.08 });
    }

    // Os botões − e + da DISTÂNCIA (no HTML do palco): mudam de 1 em 1 quadrado, entre DISTANCIA_MIN_PALCO_TAGS e DISTANCIA_MAX_PALCO_TAGS.
    const botaoPerto = palco.querySelector<HTMLButtonElement>("#ajuda-tags-perto");
    const botaoLonge = palco.querySelector<HTMLButtonElement>("#ajuda-tags-longe");
    const valorDistancia = palco.querySelector<HTMLElement>("#ajuda-tags-distancia-valor");
    function mostrarDistancia(): void {
        if (valorDistancia) valorDistancia.textContent = textoDaDistancia(distancia);
        if (botaoPerto) botaoPerto.disabled = distancia <= DISTANCIA_MIN_PALCO_TAGS;
        if (botaoLonge) botaoLonge.disabled = distancia >= DISTANCIA_MAX_PALCO_TAGS;
    }
    function mudarDistancia(passo: number): void {
        const nova = Math.max(DISTANCIA_MIN_PALCO_TAGS, Math.min(DISTANCIA_MAX_PALCO_TAGS, distancia + passo));
        if (nova === distancia) return;
        distancia = nova;
        mostrarDistancia();
        if (!desenhista) return; // (o palco ainda não abriu: ele já nasce na distância nova)
        cancelAnimationFrame(quadro);
        limpar(lancador);
        limpar(alvo);
        arrumar();
        desenhar();
        if (ultimaTag) tocar(ultimaTag.efeito, ultimaTag.tipo); // (mostra a última tag na distância nova)
    }
    botaoPerto?.addEventListener("click", () => mudarDistancia(-1));
    botaoLonge?.addEventListener("click", () => mudarDistancia(1));
    mostrarDistancia();

    function preparar(): Promise<void> {
        preparando ??= (async () => {
            const resolucao = Math.min(2, window.devicePixelRatio || 1);
            const [r, textura] = await Promise.all([
                autoDetectRenderer({ width: LARGURA_PALCO_TAGS, height: ALTURA_PALCO_TAGS, backgroundAlpha: 0, antialias: true, resolution: resolucao, autoDensity: true, preference: "webgl" }),
                Assets.load<Texture>(IMAGEM_GOBLIN),
            ]);
            desenhista = r;
            r.canvas.classList.add("ajuda-tags-canvas");
            r.canvas.setAttribute("aria-hidden", "true");
            palco.prepend(r.canvas);
            texturaDoGoblin = textura;
            arrumar();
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
        ultimaTag = { efeito, tipo: tipoPedido };
        const tipo = tipoPedido;
        void preparar().then(() => {
            cancelAnimationFrame(quadro);
            comecar(lancador, criarEfeitoDeLancamento(efeito, tipo, lancador.raio, ANGULO));
            comecar(alvo, criarEfeitoDeVida(efeito, tipo, alvo.raio, ANGULO + Math.PI, lancador.raio), MS_ANTECEDENCIA_LANCAMENTO); // (o alvo começa depois do gesto e o dano chega do lado de quem lança)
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
