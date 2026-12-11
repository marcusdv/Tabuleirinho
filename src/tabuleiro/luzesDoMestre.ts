// =====================================================================
// AS LUZES PARA O MESTRE (pedido do dono, 11/12/2026: "o mestre também vê a luz dinâmica iluminando, para saber até onde os monstros, os jogadores e os itens
// enxergam"). O jogador vê limpo o que a luz alcança; o mestre via o mapa todo sob o fog translúcido, sem saber onde a luz chegava. Aqui, num mapa com fog, são
// calculados os POLÍGONOS de TODAS as luzes do mapa:
//   - a LUZ de cada token no tabuleiro (a do "Luz ▾" do botão direito), de QUALQUER dono: monstros e jogadores;
//   - os FOCOS DE LUZ do mapa (fogueira, tocha na parede).
// A conta é a MESMA do servidor (src/visao.ts: fonteDoToken, fonteDaLuz e poligonoDeVisao), cortada pelas paredes, colunas, portas e área visível que o mestre já
// tem (`estado.paredesDoMapa`). Os polígonos vão para a camada do fog (tabuleiro/fog.ts, `definirLuzesDoMestre`), que ali deixa o fog do mestre limpo
// (ALFA_FOG_MESTRE_LUZ). Só desenha: não muda nada do que os jogadores recebem.
// A cada quadro, uma CHAVE barata (o mapa, as paredes, os focos e a posição, o tamanho e o alcance de cada token com luz) diz se algo mudou; só aí a conta é refeita,
// e no máximo a cada MS_ENTRE_LUZES_DO_MESTRE (arrastar um token com luz não refaz a conta a cada quadro).
// =====================================================================

import type { Ticker } from "pixi.js";
import { MS_ENTRE_LUZES_DO_MESTRE } from "../config";
import { estado, naCenaAtual } from "../estado";
import { fonteDaLuz, fonteDoToken, poligonoDeVisao, temAlgoPintado, type FonteDeVisao } from "../visao";

/** Liga a conta das luzes do mestre ao `ticker`; `aoMudar` recebe os polígonos novos (em casas; a lista vazia = nenhuma luz, ou não é mestre, ou não há fog). */
export function criarLuzesDoMestre(ticker: Ticker, aoMudar: (poligonos: number[][]) => void): void {
    let chaveAnterior = "";
    let ultimaConta = 0;

    // Um número para cada LISTA (as paredes, as colunas e a área mudam trocando a lista inteira): entra na chave sem precisar comparar o conteúdo.
    const numeros = new WeakMap<object, number>();
    let proximo = 1;
    const numeroDe = (o: object | null): number => {
        if (!o) return 0;
        let n = numeros.get(o);
        if (n === undefined) numeros.set(o, (n = proximo++));
        return n;
    };

    /** As FONTES de luz do mapa atual: os tokens no tabuleiro que têm luz e os focos de luz. */
    function fontes(): FonteDeVisao[] {
        const lista: FonteDeVisao[] = [];
        for (const token of estado.tokens) {
            if (token.copiaDe === null || !naCenaAtual(token)) continue; // (só as PEÇAS à vista neste mapa)
            const metros = estado.luzesDosTokens.get(token.id) ?? 0;
            const fonte = metros > 0 ? fonteDoToken(token, metros) : null;
            if (fonte) lista.push(fonte);
        }
        for (const foco of estado.focosDeLuz) if (foco.metros > 0) lista.push(fonteDaLuz(foco));
        return lista;
    }

    function chave(lista: readonly FonteDeVisao[]): string {
        if (!estado.mestre || !estado.fog.ativo || lista.length === 0) return "";
        const p = estado.paredesDoMapa;
        const portasAbertas = p.paredes.reduce((n, w) => n + (w.aberta ? 1 : 0), 0); // (abrir uma porta muda a parede no lugar)
        const luzes = lista.map((f) => `${f.x},${f.y},${f.raio},${f.lado ?? 0}`).join(";");
        return `${estado.mapaId}|${estado.colunas}x${estado.linhas}|${numeroDe(p.paredes)}:${p.paredes.length}:${portasAbertas}|${numeroDe(p.colunas)}:${p.colunas.length}|${numeroDe(p.area)}|${luzes}`;
    }

    // (só num mapa com FOG DE VERDADE: ligado e cobrindo alguma parte; um fog todo revelado não tem o que clarear. 11/12/2026, como o contorno da visão)
    const comFog = (): boolean => estado.fog.ativo && estado.fog.mascara !== null && temAlgoPintado(estado.fog.mascara);
    ticker.add(() => {
        const lista = estado.mestre && comFog() ? fontes() : [];
        const atual = chave(lista);
        if (atual === chaveAnterior) return;
        const agora = performance.now();
        if (atual !== "" && agora - ultimaConta < MS_ENTRE_LUZES_DO_MESTRE) return; // (mudou há pouco: espera; a chave continua diferente e a conta sai num quadro seguinte)
        chaveAnterior = atual;
        ultimaConta = agora;
        if (atual === "") return void aoMudar([]);
        const bloqueio = estado.paredesDoMapa;
        const poligonos: number[][] = [];
        for (const f of lista) {
            const p = poligonoDeVisao(f, estado.colunas, estado.linhas, bloqueio);
            if (p.length >= 6) poligonos.push(p);
        }
        aoMudar(poligonos);
    });
}
