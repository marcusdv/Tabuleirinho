// =====================================================================
// ÍCONES NO TOPO (pedido do dono, 08/12/2026, VALE MAIS que o resto deste cabeçalho): os painéis abrem pelos ÍCONES da barra ao lado do zoom (#barra-paineis); na
// coluna só aparece o painel ABERTO (com o cabeçalho, que o fecha); os fechados somem (CSS: .caixa-pilha.recolhida).
// A PILHA DE BARRAS (HTML), na borda ESQUERDA da tela: "Desenho", "Área", "Fog" e "Iniciativa" (o Tabuleiro foi para a aba Mapas da bolsa). Cada uma é uma BARRA estreita, e todas têm SEMPRE a mesma
// largura, por isso dá para empilhá-las. Clicar numa barra abre o CONTEÚDO dela PARA BAIXO, dentro da própria caixa, empurrando as barras de baixo
// (pedido do dono, 17/11/2026; só UMA fica aberta por vez: abrir uma fecha a outra; a altura cresce com animação, ver `alternarRecolhida` em animarPainel.ts).
//
// A ORDEM É FIXA (pedido do dono, 19/11/2026: "remover a possibilidade de reorganizar a pilha lateral"): antes dava para arrastar uma barra para trocar de lugar; isso saiu, junto com o botão
// "Reorganizar telas" e a ordem guardada no navegador.
//
// A marcação e o CSS ficam no index.html (um script no fim dele aplica a ordem e o que está aberto ANTES da primeira pintura: as regras são as mesmas).
// =====================================================================

import { CHAVE_AREA_RECOLHIDA, CHAVE_DADOS_RECOLHIDO, CHAVE_DESENHO_RECOLHIDO, CHAVE_FOG_RECOLHIDO, CHAVE_INICIATIVA_RECOLHIDA, CHAVE_VISAO_RECOLHIDA, MARGEM_GAVETA_PILHA } from "../config";
import { alternarRecolhida } from "./animarPainel";
import { guardarPreferencia, lerPreferencia } from "./preferencias";

interface Barra {
    id: string; // o id do elemento da caixa
    nome: string;
    chave: string; // a preferência: "1" = recolhida
    caixa: HTMLElement;
    botao: HTMLButtonElement;
    gaveta: HTMLElement;
    cabecalho: HTMLElement;
}

const ORDEM_DE_FABRICA = ["ferramentas-desenho", "iniciativa", "area", "dados", "fog", "visao"]; // (+ os Dados, 08/12/2026: antes eram uma barra em cima do chat)
// (+ a Visão, 07/12/2026: paredes e área visível, só do mestre, logo depois do Fog)
// (de cima para baixo: Desenho, Iniciativa, Área e Fog (a do Fog é só do mestre; a Iniciativa logo depois do Desenho a pedido do dono em 07/12/2026; antes era a última)

export function criarPilha(): void {
    const pegar = (id: string): HTMLElement => document.getElementById(id) as HTMLElement;
    const barras: Barra[] = [
        { id: "ferramentas-desenho", nome: "Desenho", chave: CHAVE_DESENHO_RECOLHIDO, botao: "desenho-alternar" },
        { id: "area", nome: "Área", chave: CHAVE_AREA_RECOLHIDA, botao: "area-alternar" },
        { id: "iniciativa", nome: "Iniciativa", chave: CHAVE_INICIATIVA_RECOLHIDA, botao: "iniciativa-alternar" },
        { id: "fog", nome: "Fog", chave: CHAVE_FOG_RECOLHIDO, botao: "fog-alternar" },
        { id: "visao", nome: "Visão", chave: CHAVE_VISAO_RECOLHIDA, botao: "visao-alternar" },
        { id: "dados", nome: "Dados", chave: CHAVE_DADOS_RECOLHIDO, botao: "dados-alternar" },
    ].map((d) => {
        const caixa = pegar(d.id);
        return { id: d.id, nome: d.nome, chave: d.chave, caixa, botao: pegar(d.botao) as HTMLButtonElement, gaveta: caixa.querySelector<HTMLElement>(".conteudo")!, cabecalho: caixa.querySelector<HTMLElement>(".cabecalho")! };
    });

    // ---------------------------------------------------------------
    // Ordem (o `order` do CSS, de cada barra): FIXA
    // ---------------------------------------------------------------
    const barrasEmOrdem = (): Barra[] => ORDEM_DE_FABRICA.map((id) => barras.find((b) => b.id === id)!);
    for (const barra of barras) barra.caixa.style.order = String(ORDEM_DE_FABRICA.indexOf(barra.id));

    // ---------------------------------------------------------------
    // Abrir e fechar a gaveta
    // ---------------------------------------------------------------
    function aplicarEstado(barra: Barra, recolhida: boolean): void {
        barra.caixa.classList.toggle("recolhida", recolhida);
        const icone = document.querySelector<HTMLButtonElement>(`#barra-paineis [data-painel="${barra.id}"]`);
        icone?.classList.toggle("ativo", !recolhida);
        icone?.setAttribute("aria-pressed", String(!recolhida));
        barra.botao.title = recolhida ? `Abrir ${barra.nome}` : `Fechar ${barra.nome}`;
        barra.botao.setAttribute("aria-expanded", String(!recolhida));
    }
    /** INVERTE o estado de UMA barra, com animação (a altura cresce ou encolhe), e guarda a escolha. (`_recolher` só documenta o destino: quem chama já conferiu que ele é o oposto do atual.) */
    function definir(barra: Barra, _recolher: boolean): void {
        const recolhida = alternarRecolhida(barra.caixa, "recolhida", (r) => aplicarEstado(barra, r));
        barra.botao.classList.toggle("recolhido", recolhida); // a SETA gira junto com a gaveta (CSS: mesma duração e curva)
        guardarPreferencia(barra.chave, recolhida ? "1" : "0");
    }
    /** Clicou numa barra: ela abre (ou fecha) PARA BAIXO; ao abrir, a OUTRA fecha (só uma aberta por vez; pedido do dono, 17/11/2026). */
    function alternar(barra: Barra): void {
        const abrir = barra.caixa.classList.contains("recolhida");
        definir(barra, !abrir);
        if (abrir) for (const outra of barras) if (outra !== barra && !outra.caixa.classList.contains("recolhida")) definir(outra, true);
    }

    // O que estava aberto da última vez (sem escolha guardada: tudo recolhido). Só UMA fica aberta (se por engano duas estavam, vale a de cima).
    let jaAberta = false;
    for (const barra of barrasEmOrdem()) {
        let recolhida = lerPreferencia(barra.chave) !== "0";
        if (!recolhida && jaAberta) {
            recolhida = true;
            guardarPreferencia(barra.chave, "1");
        }
        if (!recolhida) jaAberta = true;
        aplicarEstado(barra, recolhida);
        barra.botao.classList.toggle("recolhido", recolhida); // (a seta já nasce na posição certa, sem girar)
    }

    // ---------------------------------------------------------------
    // Clicar no cabeçalho abre/fecha a gaveta
    // ---------------------------------------------------------------
    for (const barra of barras) {
        barra.cabecalho.title = "Clique para fechar";
        barra.cabecalho.addEventListener("click", () => alternar(barra));
    }
    // Os ÍCONES DO TOPO (pedido do dono, 08/12/2026): cada um abre ou fecha o seu painel (o mesmo que clicar no cabeçalho).
    for (const icone of document.querySelectorAll<HTMLButtonElement>("#barra-paineis [data-painel]")) {
        const barra = barras.find((b) => b.id === icone.dataset.painel);
        if (barra) icone.addEventListener("click", () => alternar(barra));
    }

    // ---------------------------------------------------------------
    // A ALTURA DA GAVETA (pedido do dono, 07/12/2026: numa tela baixa, a gaveta aberta passava do pé da tela e escondia ferramentas, principalmente a Visão).
    // Cada gaveta ganha `--altura-gaveta` = o espaço do topo dela até o pé da tela; o CSS a limita a isso e o resto ROLA por dentro. Refeito quando a pilha muda de
    // tamanho (abrir e fechar barras, com a animação) e quando a janela muda. A pilha é desenhada em escala (`--escala-pilha`): a medida da tela é dividida por ela.
    // ---------------------------------------------------------------
    const pilha = document.getElementById("pilha");
    const ajustarAlturas = (): void => {
        if (!pilha) return;
        const escala = parseFloat(getComputedStyle(pilha).getPropertyValue("--escala-pilha")) || 1;
        for (const barra of barras) {
            const conteudo = barra.caixa.querySelector<HTMLElement>(":scope > .conteudo");
            if (!conteudo || barra.caixa.classList.contains("recolhida")) continue;
            const topo = conteudo.getBoundingClientRect().top; // (em pixels da TELA, já com a escala)
            // (a lista de QUEM ESTÁ ONLINE fica no canto inferior esquerdo, 08/12/2026: a gaveta para acima dela)
            const online = document.getElementById("rede-status");
            const embaixo = online && !online.hidden && getComputedStyle(online).bottom !== "auto" ? window.innerHeight - online.getBoundingClientRect().top : 0;
            const livre = Math.max(120, window.innerHeight - topo - Math.max(MARGEM_GAVETA_PILHA, embaixo + 8));
            barra.caixa.style.setProperty("--altura-gaveta", `${Math.floor(livre / escala)}px`);
        }
    };
    if (pilha) new ResizeObserver(ajustarAlturas).observe(pilha);
    const listaOnline = document.getElementById("rede-status");
    if (listaOnline) new ResizeObserver(ajustarAlturas).observe(listaOnline); // (entrou ou saiu alguém: a lista muda de altura)
    window.addEventListener("resize", ajustarAlturas);
    ajustarAlturas();
}
