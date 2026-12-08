// =====================================================================
// AS OPÇÕES DE ALCANCE DE UMA LUZ (HTML; sistema de visão, etapa 2, 07/12/2026): a lista usada pelo "Luz ▾" do token (ui/menuGrupoMapa.ts) e pelo menu do FOCO DE LUZ
// (ui/menuFoco.ts). Os botões rápidos (`LUZES_DO_TOKEN`: vela, 6 m, 9 m, tocha...) e um CAMPO para digitar qualquer valor em metros (pedido do dono, 07/12/2026), com
// "Apagar" no fim quando há luz acesa. A acesa fica marcada.
// =====================================================================

import { LUZES_DO_TOKEN, MAX_METROS_DE_LUZ } from "../config";

export interface OpcoesDaListaDeLuz {
    /** O alcance aceso agora, em metros (0 = nenhum). */
    atual: number;
    /** Escolheu um alcance (0 = apagar). */
    aoEscolher(metros: number): void;
    /** O texto do botão de apagar (sem ele, o botão não aparece). */
    textoApagar?: string;
}

const metrosEmTexto = (m: number): string => `${String(m).replace(".", ",")} m`;

/** Monta a lista (um elemento novo a cada chamada). */
export function criarListaDeLuz(opcoes: OpcoesDaListaDeLuz): HTMLElement {
    const lista = document.createElement("div");
    lista.className = "grade-luzes-grupo";
    const botao = (texto: string, metros: number, dica: string): void => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `luz-grupo${metros === opcoes.atual ? " ativa" : ""}`;
        b.textContent = texto;
        b.title = dica;
        b.setAttribute("aria-pressed", String(metros === opcoes.atual));
        b.addEventListener("click", () => opcoes.aoEscolher(metros));
        lista.append(b);
    };
    for (const l of LUZES_DO_TOKEN) botao(`${l.nome} · ${metrosEmTexto(l.metros)}`, l.metros, `Luz de ${metrosEmTexto(l.metros)}`);

    // OUTRO VALOR: um campo em metros + "Ok" (Enter também vale).
    const linha = document.createElement("div");
    linha.className = "luz-outro";
    const campo = document.createElement("input");
    campo.type = "number";
    campo.min = "0.5";
    campo.max = String(MAX_METROS_DE_LUZ);
    campo.step = "0.5";
    campo.placeholder = "Outro";
    campo.setAttribute("aria-label", "Outro alcance, em metros");
    const personalizado = LUZES_DO_TOKEN.some((l) => l.metros === opcoes.atual) ? null : opcoes.atual;
    if (personalizado && personalizado > 0) campo.value = String(personalizado);
    const unidade = document.createElement("span");
    unidade.textContent = "m";
    const ok = document.createElement("button");
    ok.type = "button";
    ok.className = "luz-grupo";
    ok.textContent = "Ok";
    ok.title = `Acender com este alcance (de 0,5 a ${MAX_METROS_DE_LUZ} m)`;
    const aplicar = (): void => {
        const metros = Math.round(Number(campo.value.replace(",", ".")) * 2) / 2; // (de meio em meio metro)
        if (!(metros >= 0.5 && metros <= MAX_METROS_DE_LUZ)) {
            campo.setCustomValidity(`De 0,5 a ${MAX_METROS_DE_LUZ} m`);
            campo.reportValidity();
            return;
        }
        opcoes.aoEscolher(metros);
    };
    campo.addEventListener("input", () => campo.setCustomValidity(""));
    campo.addEventListener("keydown", (e) => {
        if (e.key === "Enter") aplicar();
    });
    ok.addEventListener("click", aplicar);
    linha.append(campo, unidade, ok);
    lista.append(linha);

    if (opcoes.textoApagar && opcoes.atual > 0) botao(opcoes.textoApagar, 0, opcoes.textoApagar);
    return lista;
}
