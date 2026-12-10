// =====================================================================
// AS OPÇÕES DE ALCANCE DE UMA LUZ (HTML; sistema de visão, etapa 2, 07/12/2026): a lista usada pelo "Luz ▾" do token (ui/menuGrupoMapa.ts) e pelo menu do FOCO DE LUZ
// (ui/menuFoco.ts) e pelo grupo "Luzes" do painel Visão. Os botões rápidos (`LUZES_DO_TOKEN` no token; `LUZES_DO_AMBIENTE`, as de cenário, nos focos e no painel) e um CAMPO para digitar qualquer valor em metros (pedido do dono, 07/12/2026), com
// "Apagar" no fim quando há luz acesa. A acesa fica marcada.
// =====================================================================

import { LUZES_DO_TOKEN, MAX_METROS_DE_LUZ, METROS_POR_CASA } from "../config";

/** Uma luz pronta da lista (as de `LUZES_DO_TOKEN` e de `LUZES_DO_AMBIENTE`, config.ts). */
export interface LuzPronta {
    /** O alcance TOTAL (luz plena + penumbra), que é o que o jogo usa e o que o botão mostra. */
    metros: number;
    nome: string;
    dica: string;
}

const comVirgula = (m: number): string => String(m).replace(".", ",");

export interface OpcoesDaListaDeLuz {
    /** O alcance aceso agora, em metros (0 = nenhum). */
    atual: number;
    /** Escolheu um alcance (0 = apagar). */
    aoEscolher(metros: number): void;
    /** O texto do botão de apagar (sem ele, o botão não aparece). */
    textoApagar?: string;
    /** As luzes prontas (sem isto, as do TOKEN; o painel Visão e os focos usam as de CENÁRIO, `LUZES_DO_AMBIENTE`). */
    luzes?: readonly LuzPronta[];
    /** O − e o + do campo de metros já ESCOLHEM o valor (o painel Visão, onde escolher só prepara a próxima luz). Sem isto, só mudam o campo e o "Ok" confirma
     *  (nos menus do foco e do token, escolher fecha o menu). */
    aplicarNoMaisEMenos?: boolean;
}

const metrosEmTexto = (m: number): string => `${comVirgula(m)} m`;

/** Monta a lista (um elemento novo a cada chamada). */
export function criarListaDeLuz(opcoes: OpcoesDaListaDeLuz): HTMLElement {
    const lista = document.createElement("div");
    lista.className = "grade-luzes-grupo";
    const luzes = opcoes.luzes ?? LUZES_DO_TOKEN;
    // Cada botão: o NOME no alto e o ALCANCE na linha de baixo (3ª rodada de 09/12/2026, pedido do dono); o botão de apagar só tem o nome.
    const botao = (texto: string, metros: number, dica: string, alcance?: string): void => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = `luz-grupo${metros === opcoes.atual ? " ativa" : ""}`;
        const nome = document.createElement("span");
        nome.className = "luz-nome";
        nome.textContent = texto;
        b.append(nome);
        if (alcance) {
            const linha = document.createElement("span");
            linha.className = "luz-alcance";
            linha.textContent = alcance;
            b.append(linha);
        }
        b.title = dica;
        b.setAttribute("aria-pressed", String(metros === opcoes.atual));
        b.addEventListener("click", () => opcoes.aoEscolher(metros));
        lista.append(b);
    };
    for (const l of luzes) botao(l.nome, l.metros, `${l.dica} (total: ${metrosEmTexto(l.metros)})`, metrosEmTexto(l.metros));

    // OUTRO VALOR: [−][campo em metros][+] m [Ok] (Enter também vale). O campo mostra SEMPRE o alcance escolhido, também o de uma luz pronta (4ª rodada de
    // 09/12/2026, pedido do dono: "ao selecionar uma luz, o número em metros aparece no campo; + e − nas pontas"); o − e o + andam de uma casa (1,5 m).
    const linha = document.createElement("div");
    linha.className = "luz-outro";
    const campo = document.createElement("input");
    campo.type = "number";
    campo.min = "0.5";
    campo.max = String(MAX_METROS_DE_LUZ);
    campo.step = "0.5";
    campo.placeholder = "Outro";
    campo.setAttribute("aria-label", "Outro alcance, em metros");
    if (opcoes.atual > 0) campo.value = String(opcoes.atual);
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
    const passo = (sinal: 1 | -1, texto: string, dica: string): HTMLButtonElement => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "luz-grupo luz-passo";
        b.textContent = texto;
        b.title = dica;
        b.setAttribute("aria-label", dica);
        b.addEventListener("click", () => {
            const agora = Number(campo.value.replace(",", ".")) || 0;
            // (vai para o múltiplo de 1,5 m seguinte ou anterior: de 13,5 com + vai a 15; de 14 com − vai a 13,5)
            const casas = sinal > 0 ? Math.floor(agora / METROS_POR_CASA + 1e-9) + 1 : Math.ceil(agora / METROS_POR_CASA - 1e-9) - 1;
            const metros = Math.min(MAX_METROS_DE_LUZ, Math.max(METROS_POR_CASA, casas * METROS_POR_CASA));
            campo.value = String(metros);
            campo.setCustomValidity("");
            if (opcoes.aplicarNoMaisEMenos) opcoes.aoEscolher(metros);
        });
        return b;
    };
    linha.append(passo(-1, "−", "Menos 1,5 m"), campo, passo(1, "+", "Mais 1,5 m"), unidade, ok);
    lista.append(linha);

    if (opcoes.textoApagar && opcoes.atual > 0) botao(opcoes.textoApagar, 0, opcoes.textoApagar);
    return lista;
}
