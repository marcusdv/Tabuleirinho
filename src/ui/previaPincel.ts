// =====================================================================
// A PRÉVIA DO PINCEL (HTML/SVG): o quadradinho que mostra o FORMATO e o TAMANHO do pincel numa grade em que cada quadradinho é 1 CASA. Era do painel do Fog
// (ui/painelFog.ts); desde a 3ª rodada de 09/12/2026 (pedido do dono: "uma prévia na Área visível igual à do Fog e da Área") também é usada pela Área visível do
// painel Visão (ui/painelVisao.ts). O tamanho na tela é o mesmo nas três prévias da pilha (Fog, Área e Área visível): a variável `--lado-previa`, css/pilha.css.
// =====================================================================

import { casasDaForma, contornoDasCasas, type FormaDeFog } from "../fog";

export interface PincelDaPrevia {
    /** A LARGURA e a ALTURA do pincel, em CASAS (o lado inteiro, não a metade). */
    largura: number;
    altura: number;
    forma: FormaDeFog;
    /** Por casa: o formato vira um conjunto de CASAS inteiras (a mesma conta do pincel de verdade). */
    porCasa: boolean;
    /** "Puxar": o tamanho vem do arrasto no mapa; a prévia mostra só o formato numa caixa tracejada (sem o texto do tamanho). */
    puxar: boolean;
    /** A cor do pincel (ex.: amarelo revela, laranja cobre; ciano pinta a área visível). */
    cor: string;
}

const NS = "http://www.w3.org/2000/svg";
const LADO_PREVIA = 112; // o desenho é feito em 112 × 112 e escala até o tamanho da prévia na tela

/** As casas que o pincel ocupa na prévia (por casa: arredondadas, no mínimo 1). */
const casasDoPincel = (p: PincelDaPrevia): { nx: number; ny: number } => ({
    nx: p.porCasa ? Math.max(1, Math.round(p.largura)) : p.largura,
    ny: p.porCasa ? Math.max(1, Math.round(p.altura)) : p.altura,
});

/** O texto embaixo da prévia: "4 × 4 casas" (vazio no Puxar). */
export function textoDaPrevia(p: PincelDaPrevia): string {
    if (p.puxar) return "";
    const { nx, ny } = casasDoPincel(p);
    const casas = (v: number): string => String(v).replace(".", ",");
    return `${casas(nx)} × ${casas(ny)} ${nx === 1 && ny === 1 ? "casa" : "casas"}`;
}

/** Desenha a prévia: a grade (cada quadradinho = 1 casa, com 1 casa de folga em volta do pincel), o formato na proporção largura × altura e, no Puxar, a caixa tracejada. */
export function desenharPreviaDoPincel(p: PincelDaPrevia): SVGSVGElement {
    const { nx, ny } = casasDoPincel(p);
    const emArea = p.puxar;
    const casasVisiveis = Math.max(4, Math.ceil(Math.max(nx, ny)) + 2); // (no mínimo 4 casas no quadradinho)
    const escala = emArea ? 14 : LADO_PREVIA / casasVisiveis;
    const w = emArea ? 56 : nx * escala;
    const h = emArea ? 42 : ny * escala;
    const cx = LADO_PREVIA / 2;
    const cy = LADO_PREVIA / 2;
    const cor = p.cor;
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${LADO_PREVIA} ${LADO_PREVIA}`);
    svg.setAttribute("width", String(LADO_PREVIA));
    svg.setAttribute("height", String(LADO_PREVIA));
    // As linhas passam pelas BORDAS do pincel (assim dá para contar as casas dele). Com casas muito pequenas, só uma linha a cada 5.
    const grade = document.createElementNS(NS, "path");
    const passo = escala < 4 ? 5 * escala : escala;
    const ox = cx - w / 2;
    const oy = cy - h / 2;
    let tracos = "";
    for (let x = ox - Math.floor(ox / passo) * passo; x <= LADO_PREVIA; x += passo) tracos += `M${x} 0V${LADO_PREVIA}`;
    for (let y = oy - Math.floor(oy / passo) * passo; y <= LADO_PREVIA; y += passo) tracos += `M0 ${y}H${LADO_PREVIA}`;
    grade.setAttribute("d", tracos);
    grade.setAttribute("stroke", "#ffffff");
    grade.setAttribute("stroke-opacity", "0.13");
    grade.setAttribute("stroke-width", "1");
    svg.appendChild(grade);
    let figura: SVGElement;
    let contorno: SVGElement | null = null; // (por casa: o traço é um desenho à parte, só com o contorno de FORA)
    if (p.porCasa && p.forma !== "quadrado") {
        // Por casa: o círculo e o triângulo são feitos de CASAS inteiras (a mesma conta do pincel e do servidor), com só o contorno externo (sem as linhas entre as casas).
        figura = document.createElementNS(NS, "path");
        const ccx = nx % 2 === 1 ? 0.5 : 0; // (lado ímpar: o centro é o meio de uma casa; par: o canto entre casas)
        const ccy = ny % 2 === 1 ? 0.5 : 0;
        const fileiras = casasDaForma(p.forma, ccx, ccy, nx / 2, ny / 2);
        let d = "";
        for (const f of fileiras) d += `M${cx + (f.col - ccx) * escala} ${cy + (f.row - ccy) * escala}h${f.largura * escala}v${escala}h${-f.largura * escala}z`;
        figura.setAttribute("d", d);
        let traco = "";
        for (const s of contornoDasCasas(fileiras)) traco += `M${cx + (s.x1 - ccx) * escala} ${cy + (s.y1 - ccy) * escala}L${cx + (s.x2 - ccx) * escala} ${cy + (s.y2 - ccy) * escala}`;
        contorno = document.createElementNS(NS, "path");
        contorno.setAttribute("d", traco);
        contorno.setAttribute("fill", "none");
        contorno.setAttribute("stroke", cor);
        contorno.setAttribute("stroke-width", "2");
        contorno.setAttribute("stroke-linecap", "square"); // (as quinas se encontram sem falha)
    } else if (p.forma === "circulo") {
        figura = document.createElementNS(NS, "ellipse");
        figura.setAttribute("cx", String(cx));
        figura.setAttribute("cy", String(cy));
        figura.setAttribute("rx", String(w / 2));
        figura.setAttribute("ry", String(h / 2));
    } else if (p.forma === "triangulo") {
        figura = document.createElementNS(NS, "polygon");
        figura.setAttribute("points", `${cx},${cy - h / 2} ${cx + w / 2},${cy + h / 2} ${cx - w / 2},${cy + h / 2}`);
    } else {
        figura = document.createElementNS(NS, "rect");
        figura.setAttribute("x", String(cx - w / 2));
        figura.setAttribute("y", String(cy - h / 2));
        figura.setAttribute("width", String(w));
        figura.setAttribute("height", String(h));
    }
    figura.setAttribute("fill", cor);
    figura.setAttribute("fill-opacity", "0.25");
    figura.setAttribute("stroke", contorno ? "none" : cor);
    figura.setAttribute("stroke-width", "2");
    svg.appendChild(figura);
    if (contorno) svg.appendChild(contorno);
    if (emArea) {
        // No Puxar, a caixa arrastada aparece tracejada em volta do formato.
        const caixa = document.createElementNS(NS, "rect");
        caixa.setAttribute("x", String(cx - w / 2));
        caixa.setAttribute("y", String(cy - h / 2));
        caixa.setAttribute("width", String(w));
        caixa.setAttribute("height", String(h));
        caixa.setAttribute("fill", "none");
        caixa.setAttribute("stroke", cor);
        caixa.setAttribute("stroke-width", "1");
        caixa.setAttribute("stroke-dasharray", "4 3");
        svg.appendChild(caixa);
    }
    return svg;
}
