// =====================================================================
// OS FOCOS DE LUZ NO TABULEIRO (sistema de visão, etapa 2, pedido do dono, 07/12/2026). Cada foco é um CÍRCULO SEMITRANSPARENTE no centro da luz; quem o CRIOU (ou o
// mestre) o ARRASTA pelo mapa com o botão esquerdo, e o botão DIREITO nele abre o menu do foco (alcance e apagar). O alcance (um círculo claro e bem fraco) aparece ao
// passar o mouse no foco, durante o arrasto e, para o mestre, com o painel Visão aberto.
// Todos veem os focos (a luz se vê). O arrasto é OTIMISTA (como o dos tokens): o foco anda aqui na hora e, ao soltar, o lugar vai ao servidor, que confere e avisa todos.
//
// Cada foco tem DESENHOS PERMANENTES (um grupo com o alcance e o círculo), reaproveitados a cada atualização: passar o mouse só liga a visibilidade do alcance.
// (08/12/2026: antes tudo era destruído e refeito ao passar o mouse, e o PixiJS só calcula a posição de um desenho NOVO no quadro seguinte: um clique logo depois de
// chegar ao foco "errava" o círculo recém-criado e caía no mapa.)
// =====================================================================

import { Container, Graphics, type FederatedPointerEvent } from "pixi.js";
import { COR_LUZ, METROS_POR_CASA, TAMANHO_CASA } from "../config";
import { estado } from "../estado";
import { raioDoPontoDeLuz, type LuzDoMapa } from "../visao";
import type { Camera } from "./camera";

export interface OpcoesFocosDeLuz {
    /** Esta pessoa pode arrastar e mudar o foco? (quem o criou, ou o mestre) */
    podeMexer(foco: LuzDoMapa): boolean;
    /** Soltou o foco arrastado neste ponto (em casas). */
    aoMover(foco: LuzDoMapa, x: number, y: number): void;
    /** Botão direito no foco: abrir o menu dele em (x, y) da tela. */
    aoMenu(foco: LuzDoMapa, ponto: { x: number; y: number }): void;
}

export interface FocosDeLuz {
    /** Redesenha a partir de `estado.focosDeLuz`. */
    atualizar(): void;
    /** Com outra ferramenta ligada (lápis, régua...), os focos não pegam o mouse. */
    definirInterativo(sim: boolean): void;
    /** Mostra o alcance de TODOS os focos (o mestre com o painel Visão aberto). */
    mostrarAlcances(sim: boolean): void;
}

/** Os desenhos de UM foco (vivem enquanto o foco existir). `metros` = o alcance desenhado (o círculo só é refeito se ele mudar). */
interface DesenhoDoFoco {
    grupo: Container;
    alcance: Graphics;
    centro: Graphics;
    metros: number;
}

export function criarFocosDeLuz(camera: Camera, opcoes: OpcoesFocosDeLuz): FocosDeLuz {
    const camada = new Container();
    camera.mundo.addChild(camada); // (criada depois do fog e das paredes, antes dos tokens: fica por cima do escuro e por baixo dos tokens)
    const largura = TAMANHO_CASA * 0.04;
    const desenhos = new Map<number, DesenhoDoFoco>(); // número do foco → os desenhos dele
    let interativo = true;
    let todosOsAlcances = false;
    let sobOMouse: number | null = null; // o foco com o mouse em cima (mostra o alcance)
    let arrasto: { foco: LuzDoMapa; dx: number; dy: number; x: number; y: number } | null = null;

    const emCasas = (ponto: { x: number; y: number }): { x: number; y: number } => {
        const m = camera.telaParaMundo(ponto);
        return { x: m.x / TAMANHO_CASA, y: m.y / TAMANHO_CASA };
    };
    /** O foco `numero` como está AGORA na lista (a lista é trocada a cada aviso do servidor: os eventos sempre buscam o atual). */
    const focoAtual = (numero: number): LuzDoMapa | undefined => estado.focosDeLuz.find((f) => f.id === numero);

    /** O alcance de um foco aparece com o mouse em cima, no arrasto ou com "todos os alcances" ligado. */
    function mostrarAlcanceDe(numero: number): void {
        const d = desenhos.get(numero);
        if (d) d.alcance.visible = todosOsAlcances || sobOMouse === numero || arrasto?.foco.id === numero;
    }

    /** Cria os desenhos de um foco e liga o mouse no círculo do centro. */
    function criarDesenho(numero: number): DesenhoDoFoco {
        const grupo = new Container();
        const alcance = new Graphics();
        alcance.eventMode = "none"; // (o alcance não pega o mouse: só o círculo do centro)
        const centro = new Graphics(); // (desenhado em atualizar(): o tamanho depende do alcance)
        centro.on("pointerover", () => {
            sobOMouse = numero;
            mostrarAlcanceDe(numero);
        });
        centro.on("pointerout", () => {
            if (sobOMouse !== numero) return;
            sobOMouse = null;
            mostrarAlcanceDe(numero);
        });
        centro.on("pointerdown", (evento: FederatedPointerEvent) => {
            const foco = focoAtual(numero);
            if (!foco) return;
            if (evento.button === 2) {
                evento.stopPropagation(); // (o menu do FOCO, e não o do mapa)
                opcoes.aoMenu(foco, { x: evento.global.x, y: evento.global.y });
                return;
            }
            if (evento.button !== 0) return;
            evento.stopPropagation(); // (o arrasto é do foco: nem o mapa nem a ferramenta recebem)
            const c = emCasas(evento.global);
            arrasto = { foco, dx: foco.x - c.x, dy: foco.y - c.y, x: foco.x, y: foco.y };
            mostrarAlcanceDe(numero);
        });
        grupo.addChild(alcance, centro);
        camada.addChild(grupo);
        return { grupo, alcance, centro, metros: -1 };
    }

    function atualizar(): void {
        const vivos = new Set<number>();
        for (const foco of estado.focosDeLuz) {
            vivos.add(foco.id);
            const d = desenhos.get(foco.id) ?? criarDesenho(foco.id);
            desenhos.set(foco.id, d);
            const pos = arrasto?.foco.id === foco.id ? arrasto : foco; // (no meio do arrasto, vale o lugar do arrasto)
            d.grupo.position.set(pos.x * TAMANHO_CASA, pos.y * TAMANHO_CASA);
            if (d.metros !== foco.metros) {
                d.metros = foco.metros;
                d.alcance
                    .clear()
                    .circle(0, 0, (foco.metros / METROS_POR_CASA) * TAMANHO_CASA)
                    .fill({ color: COR_LUZ, alpha: 0.06 })
                    .stroke({ width: largura, color: COR_LUZ, alpha: 0.45 });
                // O círculo do centro: menor numa luz pequena, no máximo numa grande; bem transparente (pedido do dono, 08/12/2026).
                d.centro
                    .clear()
                    .circle(0, 0, raioDoPontoDeLuz(foco.metros) * TAMANHO_CASA)
                    .fill({ color: COR_LUZ, alpha: 0.2 })
                    .stroke({ width: largura, color: COR_LUZ, alpha: 0.5 });
            }
            // (o foco de OUTRA pessoa não pega o mouse: o clique vai ao mapa, como se ele não estivesse ali)
            const mexe = opcoes.podeMexer(foco);
            d.centro.eventMode = interativo && mexe ? "static" : "none";
            d.centro.cursor = mexe ? "grab" : "default";
            mostrarAlcanceDe(foco.id);
        }
        // Os focos que sumiram da lista: os desenhos saem.
        for (const [numero, d] of desenhos) {
            if (vivos.has(numero)) continue;
            d.grupo.destroy({ children: true });
            desenhos.delete(numero);
            if (sobOMouse === numero) sobOMouse = null;
        }
    }

    // O ARRASTO: o foco acompanha o mouse (só a posição do grupo muda); ao soltar, o lugar vai a quem trata (o servidor confere).
    camada.eventMode = "static";
    camada.on("globalpointermove", (evento: FederatedPointerEvent) => {
        if (!arrasto) return;
        const c = emCasas(evento.global);
        arrasto.x = Math.max(0, Math.round((c.x + arrasto.dx) * 100) / 100);
        arrasto.y = Math.max(0, Math.round((c.y + arrasto.dy) * 100) / 100);
        desenhos.get(arrasto.foco.id)?.grupo.position.set(arrasto.x * TAMANHO_CASA, arrasto.y * TAMANHO_CASA);
    });
    window.addEventListener("pointerup", () => {
        if (!arrasto) return;
        const { foco, x, y } = arrasto;
        arrasto = null;
        if (x !== foco.x || y !== foco.y) {
            foco.x = x; // (OTIMISTA: fica onde foi solto; o servidor confirma ou devolve)
            foco.y = y;
            opcoes.aoMover(foco, x, y);
        }
        atualizar();
    });

    return {
        atualizar,
        definirInterativo(sim) {
            if (sim === interativo) return;
            interativo = sim;
            atualizar();
        },
        mostrarAlcances(sim) {
            if (sim === todosOsAlcances) return;
            todosOsAlcances = sim;
            atualizar();
        },
    };
}
