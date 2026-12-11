// =====================================================================
// O CONTORNO DA VISÃO PARA O MESTRE (pedido do dono, 10/12/2026: "fazer com que o mestre veja o que o token está enxergando"). O mestre continua vendo o mapa
// todo; ao SELECIONAR tokens (num mapa com fog), aparece sobre o mapa até onde cada um enxerga:
//   - a VISÃO NO ESCURO (`VISAO_NOTURNA::` da ficha), num contorno cinza azulado (COR_CONTORNO_VISAO_ESCURO): o que o jogador vê ali sai em tons de cinza;
//   - a LUZ do token (a luz temporária do botão direito, "Luz ▾"), num contorno amarelo (COR_LUZ): ali o jogador vê colorido.
// A conta é a MESMA do servidor (src/visao.ts: fonteDoToken e poligonoDeVisao), com as paredes, colunas, portas e a área visível que o mestre já tem
// (`estado.paredesDoMapa`). Só desenha: não muda nada do que os jogadores recebem.
// A cada quadro, uma CHAVE barata (o mapa, o zoom, as paredes e a posição, o tamanho e os alcances dos tokens) diz se algo mudou; só aí a conta é refeita.
// =====================================================================

import { Graphics, type Ticker } from "pixi.js";
import { ALFA_CONTORNO_VISAO, ALFA_DENTRO_DO_CONTORNO, COR_CONTORNO_VISAO_ESCURO, COR_LUZ, LARGURA_CONTORNO_VISAO, MAX_TOKENS_COM_CONTORNO, TAMANHO_CASA } from "../config";
import { buscarToken, estado, visaoNoturnaEmMetros, type Token } from "../estado";
import { fonteDoToken, poligonoDeVisao, temAlgoPintado } from "../visao";
import type { Camera } from "./camera";

export interface ContornoDaVisao {
    /** Os tokens selecionados agora (os ids); a lista vazia apaga os contornos. */
    definirSelecao(ids: readonly number[]): void;
}

export function criarContornoDaVisao(camera: Camera, ticker: Ticker): ContornoDaVisao {
    const g = new Graphics();
    camera.mundo.addChild(g);
    let ids: number[] = [];
    let chaveAnterior = "";

    // Um número para cada LISTA (as paredes, as colunas e a área mudam trocando a lista inteira): entra na chave sem precisar comparar o conteúdo.
    const numeros = new WeakMap<object, number>();
    let proximo = 1;
    const numeroDe = (o: object | null): number => {
        if (!o) return 0;
        let n = numeros.get(o);
        if (n === undefined) numeros.set(o, (n = proximo++));
        return n;
    };

    /** Os tokens com contorno: os selecionados que estão no tabuleiro (até MAX_TOKENS_COM_CONTORNO), com os alcances (em metros) da visão no escuro e da luz. */
    function tokensComVisao(): { token: Token; noEscuro: number; luz: number }[] {
        const lista: { token: Token; noEscuro: number; luz: number }[] = [];
        for (const id of ids) {
            if (lista.length >= MAX_TOKENS_COM_CONTORNO) break;
            const token = buscarToken(id);
            if (!token || token.copiaDe === null || token.guardado) continue;
            const noEscuro = visaoNoturnaEmMetros(token);
            const luz = estado.luzesDosTokens.get(id) ?? 0;
            if (noEscuro > 0 || luz > 0) lista.push({ token, noEscuro, luz });
        }
        return lista;
    }

    /**
     * O mapa tem FOG DE VERDADE: ligado E cobrindo alguma parte (11/12/2026, pedido do dono: "o auxílio de visão só num mapa com fog"; um fog ligado mas todo revelado
     * parece um mapa sem fog, e o contorno aparecia nele).
     */
    const comFog = (): boolean => estado.fog.ativo && estado.fog.mascara !== null && temAlgoPintado(estado.fog.mascara);

    function chave(lista: ReturnType<typeof tokensComVisao>): string {
        if (!estado.mestre || lista.length === 0 || !comFog()) return "";
        const p = estado.paredesDoMapa;
        const portasAbertas = p.paredes.reduce((n, w) => n + (w.aberta ? 1 : 0), 0); // (abrir uma porta muda a parede no lugar)
        const tokens = lista.map(({ token: t, noEscuro, luz }) => `${t.col},${t.row},${t.size},${noEscuro},${luz}`).join(";");
        return `${camera.zoom.toFixed(3)}|${estado.colunas}x${estado.linhas}|${numeroDe(p.paredes)}:${p.paredes.length}:${portasAbertas}|${numeroDe(p.colunas)}:${p.colunas.length}|${numeroDe(p.area)}|${tokens}`;
    }

    /** Um polígono de visão (em casas): um preenchimento leve e a linha do contorno, fina (11/12/2026, pedido do dono: antes havia uma borda suave larga). */
    function desenharPoligono(poligono: readonly number[], cor: number): void {
        if (poligono.length < 6) return;
        const pixel = 1 / Math.max(camera.zoom, 0.2);
        g.moveTo(poligono[0] * TAMANHO_CASA, poligono[1] * TAMANHO_CASA);
        for (let i = 2; i < poligono.length; i += 2) g.lineTo(poligono[i] * TAMANHO_CASA, poligono[i + 1] * TAMANHO_CASA);
        g.closePath();
        g.fill({ color: cor, alpha: ALFA_DENTRO_DO_CONTORNO });
        g.stroke({ width: LARGURA_CONTORNO_VISAO * pixel, color: cor, alpha: ALFA_CONTORNO_VISAO, join: "round" });
    }

    function desenhar(lista: ReturnType<typeof tokensComVisao>): void {
        g.clear();
        if (!estado.mestre || !comFog()) return;
        const bloqueio = estado.paredesDoMapa; // (as paredes, colunas e área do mapa em que o mestre está: o mesmo formato que o servidor usa)
        for (const { token, noEscuro, luz } of lista) {
            // A visão no escuro primeiro (por baixo); a luz por cima. Com a luz mais longe que a visão no escuro, só a luz conta (tudo ali é colorido).
            const doEscuro = noEscuro > luz ? fonteDoToken(token, noEscuro) : null;
            if (doEscuro) desenharPoligono(poligonoDeVisao(doEscuro, estado.colunas, estado.linhas, bloqueio), COR_CONTORNO_VISAO_ESCURO);
            const daLuz = fonteDoToken(token, luz);
            if (daLuz) desenharPoligono(poligonoDeVisao(daLuz, estado.colunas, estado.linhas, bloqueio), COR_LUZ);
        }
    }

    ticker.add(() => {
        const lista = estado.mestre && ids.length > 0 ? tokensComVisao() : [];
        const atual = chave(lista);
        if (atual === chaveAnterior) return;
        chaveAnterior = atual;
        desenhar(atual === "" ? [] : lista);
    });

    return {
        definirSelecao(novos) {
            ids = [...novos];
        },
    };
}
