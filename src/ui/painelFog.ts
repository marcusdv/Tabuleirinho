// =====================================================================
// PAINEL DO FOG (HTML; 4ª barra da pilha da esquerda; SÓ DO MESTRE): liga o fog do mapa, escolhe o pincel (revelar ou cobrir) e o formato e o tamanho dele.
// A marcação e o CSS ficam no index.html e em css/fog.css; quem manda ao servidor é o main.ts (callbacks).
// =====================================================================

import { estado } from "../estado";
import { ESCALA_DO_PINCEL } from "../config";
import type { FormaDeFog } from "../fog";
import { desenharPreviaDoPincel, textoDaPrevia, type PincelDaPrevia } from "./previaPincel";

export type ModoDoPincel = "cobrir" | "revelar";

export interface OpcoesPainelFog {
    /** Clicou em "Ativar fog" (o fog estava desligado). */
    aoAtivar(): void;
    /** Clicou em "Resetar fog": cobrir o mapa inteiro de novo. */
    aoResetar(): void;
    /** Clicou em "Remover fog": desligar o fog do mapa. */
    aoRemover(): void;
    /** Escolheu o pincel (ou null: voltou a Mover). */
    aoEscolher(modo: ModoDoPincel | null): void;
    /** Escolheu o formato do pincel. */
    aoEscolherForma(forma: FormaDeFog): void;
    /** Escolheu "livre" (padrão) ou "casa" (por tile: casas inteiras da grade). */
    aoEscolherAlinhamento(alinhamento: "livre" | "casa" | "area"): void;
    /** Mudou a largura ou a altura do pincel (as metades, em casas). */
    aoMudarRaio(raioX: number, raioY: number): void;
}

export interface PainelFog {
    /** Refaz o que depende do estado (quais botões de Ativar/Resetar/Remover aparecem e se os botões do pincel podem ser usados). */
    atualizar(): void;
    /** Destaca o pincel escolhido (null = nenhum). */
    marcar(modo: ModoDoPincel | null): void;
}

const pegar = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export function criarPainelFog(opcoes: OpcoesPainelFog): PainelFog {
    const ativar = pegar<HTMLButtonElement>("fog-ativar");
    const resetar = pegar<HTMLButtonElement>("fog-resetar");
    const remover = pegar<HTMLButtonElement>("fog-remover");
    const raio = pegar<HTMLInputElement>("fog-raio");
    const raioValor = pegar("fog-raio-valor");
    const botoes = [...document.querySelectorAll<HTMLButtonElement>("#fog-botoes button")];
    let atual: ModoDoPincel | null = null;
    let formaAtual: FormaDeFog = "circulo";
    let modoDeRevelar: "livre" | "casa" | "area" = "livre";
    const previa = pegar("fog-previa");
    const previaTexto = pegar("fog-previa-texto");

    const formas = [...document.querySelectorAll<HTMLButtonElement>("#fog-formas button")];
    const predefinidos = [...document.querySelectorAll<HTMLButtonElement>("#fog-tamanhos button")];
    const menos = pegar<HTMLButtonElement>("fog-raio-menos");
    const mais = pegar<HTMLButtonElement>("fog-raio-mais");
    const ESCALA = ESCALA_DO_PINCEL;

    ativar.addEventListener("click", () => opcoes.aoAtivar());
    resetar.addEventListener("click", () => opcoes.aoResetar());
    remover.addEventListener("click", () => opcoes.aoRemover());
    const alturaValor = pegar("fog-altura-valor");
    // O pincel é sempre PROPORCIONAL (pedido do dono, 08/12/2026: saíram o deslizante vertical da altura e o botão "Proporcional"): a altura acompanha a largura.
    // O deslizante guarda só a POSIÇÃO na escala (0 a N−1); o tamanho de verdade (a metade do lado, em casas) fica nestas duas variáveis.
    let larguraAtual = 2;
    let alturaAtual = 2;
    raio.min = "0";
    raio.max = String(ESCALA.length - 1);
    raio.step = "1";
    /** A posição, na escala, do valor mais perto de `v`. */
    const indiceDe = (v: number): number => {
        let melhor = 0;
        for (let i = 1; i < ESCALA.length; i++) if (Math.abs(ESCALA[i] - v) < Math.abs(ESCALA[melhor] - v)) melhor = i;
        return melhor;
    };
    /** O valor válido (da escala) mais perto de `v`. */
    const limitar = (v: number): number => ESCALA[indiceDe(v)];
    /** Um passo para cima (+1) ou para baixo (−1) NA ESCALA (nos pequenos o passo é fino; nos grandes, grande). */
    const passo = (v: number, direcao: 1 | -1): number => ESCALA[Math.min(ESCALA.length - 1, Math.max(0, indiceDe(v) + direcao))];
    const texto = (v: number): string => String(v).replace(".", ",");
    /** Redesenha a PRÉVIA (o desenho é o de ui/previaPincel.ts, o mesmo da Área visível): o formato na proporção largura × altura; por casa, casas inteiras; no Puxar, a caixa tracejada. */
    function desenharPrevia(): void {
        const pincel: PincelDaPrevia = {
            largura: larguraAtual * 2, // (as variáveis guardam a METADE do lado)
            altura: alturaAtual * 2,
            forma: formaAtual,
            porCasa: modoDeRevelar === "casa",
            puxar: modoDeRevelar === "area",
            cor: atual === "cobrir" ? "#ff7a45" : "#ffd23f",
        };
        previa.replaceChildren(desenharPreviaDoPincel(pincel));
        previaTexto.textContent = textoDaPrevia(pincel);
    }
    /** Põe a largura e a altura (já limitadas) nos campos, nos números e no pincel. */
    function pôrTamanho(largura: number, alto: number): void {
        const l = limitar(largura);
        const a = limitar(alto);
        larguraAtual = l;
        alturaAtual = a;
        raio.value = String(indiceDe(l));
        // (o valor do campo é só a posição na escala: quem usa leitor de tela ouve o tamanho de verdade, em casas)
        raio.setAttribute("aria-valuetext", `${texto(l * 2)} casas de lado`);
        raioValor.textContent = texto(l);
        alturaValor.textContent = texto(a);
        for (const b of predefinidos) b.classList.toggle("ativo", Number(b.dataset.raio) === l && l === a);
        opcoes.aoMudarRaio(l, a);
        desenharPrevia();
    }
    /** Mudou o TAMANHO para `v`: largura e altura iguais. */
    const mudouTamanho = (v: number): void => pôrTamanho(v, v);
    raio.addEventListener("input", () => mudouTamanho(ESCALA[Number(raio.value)]));
    menos.addEventListener("click", () => mudouTamanho(passo(larguraAtual, -1)));
    mais.addEventListener("click", () => mudouTamanho(passo(larguraAtual, 1)));
    for (const b of predefinidos) b.addEventListener("click", () => mudouTamanho(Number(b.dataset.raio)));
    const alinhamentos = [...document.querySelectorAll<HTMLButtonElement>("#fog-alinhamento button")];
    for (const b of alinhamentos) {
        b.addEventListener("click", () => {
            for (const o of alinhamentos) {
                o.classList.toggle("ativo", o === b);
                o.setAttribute("aria-pressed", String(o === b));
            }
            // (por casa, o formato é sempre o quadrado: os botões de formato ficam travados)
            const modo = b.dataset.alinhamento as "livre" | "casa" | "area";
            modoDeRevelar = modo;
            desenharPrevia();
            opcoes.aoEscolherAlinhamento(modo);
            if (atual === null && estado.fog.ativo) opcoes.aoEscolher("revelar"); // (sem pincel escolhido, usar um modo já liga o Revelar)
        });
    }
    for (const b of formas) {
        b.addEventListener("click", () => {
            for (const o of formas) {
                o.classList.toggle("ativo", o === b);
                o.setAttribute("aria-pressed", String(o === b));
            }
            formaAtual = b.dataset.forma as FormaDeFog;
            desenharPrevia();
            opcoes.aoEscolherForma(formaAtual);
        });
    }
    for (const b of botoes) {
        // Clicar no pincel que já está ligado o desliga (volta a Mover), como nas outras ferramentas.
        b.addEventListener("click", () => opcoes.aoEscolher(atual === b.dataset.fog ? null : (b.dataset.fog as ModoDoPincel)));
    }
    pôrTamanho(larguraAtual, alturaAtual);

    function atualizar(): void {
        // Desligado: só "Ativar fog". Ligado: "Resetar fog" e "Remover fog".
        ativar.hidden = estado.fog.ativo;
        resetar.hidden = !estado.fog.ativo;
        remover.hidden = !estado.fog.ativo;
        // (as SEÇÕES também somem: assim não sobra o espaço de uma seção vazia, nem no topo nem no fim)
        pegar("fog-ativar-secao").hidden = estado.fog.ativo;
        pegar("fog-estado-secao").hidden = !estado.fog.ativo;
        for (const b of botoes) b.disabled = !estado.fog.ativo;
    }
    atualizar();

    return {
        atualizar,
        marcar(modo) {
            atual = modo;
            desenharPrevia(); // (a cor da prévia segue o pincel: amarelo revela, laranja cobre)
            for (const b of botoes) {
                const ligado = b.dataset.fog === modo;
                b.classList.toggle("ativo", ligado);
                b.setAttribute("aria-pressed", String(ligado));
            }
        },
    };
}
