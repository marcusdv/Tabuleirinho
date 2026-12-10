// =====================================================================
// O MENU DO FOCO DE LUZ (HTML; sistema de visão, etapa 2, 07/12/2026): abre com o botão direito num foco (de quem o criou, ou qualquer um para o mestre). Mostra o
// alcance (os botões rápidos e um campo para outro valor, ui/opcoesDeLuz.ts) e "Apagar o foco". Fecha com Esc, com um clique fora ou ao escolher.
// =====================================================================

import type { LuzDoMapa } from "../visao";
import { criarListaDeLuz } from "./opcoesDeLuz";
import { LUZES_DO_AMBIENTE } from "../config";

export interface OpcoesMenuFoco {
    /** Escolheu um alcance (metros > 0) ou "Apagar o foco" (0). */
    aoEscolher(foco: LuzDoMapa, metros: number): void;
}

export interface MenuFoco {
    abrir(foco: LuzDoMapa, x: number, y: number): void;
    fechar(): void;
}

export function criarMenuFoco(opcoes: OpcoesMenuFoco): MenuFoco {
    const menu = document.getElementById("menu-foco") as HTMLElement;
    function fechar(): void {
        menu.hidden = true;
        document.removeEventListener("pointerdown", aoApertarFora, true);
        document.removeEventListener("keydown", aoTeclar, true);
    }
    function aoApertarFora(e: PointerEvent): void {
        if (!menu.contains(e.target as Node)) fechar();
    }
    function aoTeclar(e: KeyboardEvent): void {
        if (e.key === "Escape") fechar();
    }
    return {
        abrir(foco, x, y) {
            const titulo = document.createElement("h1");
            titulo.textContent = "Foco de luz";
            const lista = criarListaDeLuz({
                atual: foco.metros,
                luzes: LUZES_DO_AMBIENTE, // (um foco é uma luz de CENÁRIO: fogueira, tocha na parede...)
                textoApagar: "Apagar o foco",
                aoEscolher: (metros) => {
                    fechar();
                    opcoes.aoEscolher(foco, metros);
                },
            });
            menu.replaceChildren(titulo, lista);
            menu.hidden = false;
            // (dentro da janela: se não couber à direita ou embaixo, recua)
            const caixa = menu.getBoundingClientRect();
            menu.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
            menu.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
            document.addEventListener("pointerdown", aoApertarFora, true);
            document.addEventListener("keydown", aoTeclar, true);
        },
        fechar,
    };
}
