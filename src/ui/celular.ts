// =====================================================================
// LAYOUT DO CELULAR, 1ª etapa (06/12/2026, decisão do dono: "navegação + gestos"). Vale até LARGURA_MAX_CELULAR (o CSS repete o número no @media).
//
// No celular, uma BARRA no pé da tela alterna o que ocupa a tela INTEIRA: o MAPA, o CHAT ou a BOLSA (as duas últimas são as abas da coluna
// da direita, que no celular cobre a tela; as Notas são uma subaba da Bolsa; a linha de abas dela some, porque a barra faz o papel). O botão FERRAMENTAS abre e fecha a pilha de barras
// da esquerda (Desenho, Tabuleiro, Iniciativa, zoom) como uma GAVETA por cima do mapa. Os GESTOS do mapa (pinça, dois dedos, segurar) ficam no
// tabuleiro/interacao.ts.
//
// Este módulo só põe atributos no <body> (`data-celular-vista`, a classe `celular-ferramentas`); quem esconde e mostra é o CSS (src/css/celular.css,
// dentro de um @media, para não mexer em nada no computador).
// =====================================================================

import { LARGURA_MAX_CELULAR } from "../config";
import type { AbaLateral, Lateral } from "./lateral";

type Vista = "mapa" | AbaLateral;

/** O que o resto do app pede ao layout do celular. */
export interface Celular {
    /** Um token está sendo ARRASTADO da bolsa (11/12/2026, pedido do dono): no celular a bolsa cobre a tela, então a vista vai para o MAPA, onde ele pode ser solto. */
    aoArrastarDaBolsa(): void;
}

export function criarCelular(lateral: Lateral): Celular {
    const barra = document.getElementById("barra-celular");
    const botaoFerramentas = document.getElementById("celular-ferramentas");
    if (!barra || !botaoFerramentas) return { aoArrastarDaBolsa: () => {} };
    const botoes = [...barra.querySelectorAll<HTMLButtonElement>("button[data-vista]")];
    const tela = window.matchMedia(`(max-width: ${LARGURA_MAX_CELULAR}px)`);
    let vista: Vista = "mapa"; // no celular começa pelo MAPA

    function mostrar(nova: Vista): void {
        vista = nova;
        document.body.dataset.celularVista = vista;
        for (const b of botoes) b.setAttribute("aria-pressed", String(b.dataset.vista === vista));
        if (vista !== "mapa") {
            fecharFerramentas();
            if (lateral.aba !== vista) lateral.escolher(vista);
            lateral.minimizar(false);
        }
    }
    function fecharFerramentas(): void {
        document.body.classList.remove("celular-ferramentas");
        botaoFerramentas?.setAttribute("aria-pressed", "false");
    }

    for (const b of botoes) b.addEventListener("click", () => mostrar(b.dataset.vista as Vista));
    botaoFerramentas.addEventListener("click", () => {
        const abrir = !document.body.classList.contains("celular-ferramentas");
        if (abrir && vista !== "mapa") mostrar("mapa"); // (as ferramentas são do mapa)
        document.body.classList.toggle("celular-ferramentas", abrir);
        botaoFerramentas.setAttribute("aria-pressed", String(abrir));
    });
    // O código trocou a aba da coluna sozinho (ex.: rolar um dado leva ao Chat): com um painel à vista, a barra acompanha. No mapa, fica no mapa.
    lateral.aoMudarAba = (aba) => {
        if (vista !== "mapa" && aba !== vista) mostrar(aba);
    };
    mostrar(tela.matches ? "mapa" : lateral.aba);
    tela.addEventListener("change", () => {
        if (!tela.matches) fecharFerramentas();
    });
    return {
        aoArrastarDaBolsa() {
            if (tela.matches && vista !== "mapa") mostrar("mapa"); // (fica no mapa depois de soltar: a pessoa vê onde o token caiu; a barra de baixo volta à bolsa)
        },
    };
}
