// =====================================================================
// PAINEL DE DADOS (HTML; um painel da PILHA da esquerda, aberto pelo ícone de dado da barra do topo; 08/12/2026, pedido do dono. Antes era uma barra em cima do
// campo de mensagem do chat, com botões de d4 a d1000, quantidade e modificador).
//   - a ROLAGEM RÁPIDA (08/12/2026, pedido do dono: "não só em fórmula"): um botão para cada dado (d4 a d1000, de DADOS_DISPONIVEIS), mais a QUANTIDADE e o
//     MODIFICADOR com − e +. Clicar num dado escreve a conta no campo da fórmula (ex.: "2d6+3") e rola na hora;
//   - a FÓRMULA: escrita à mão, a MESMA conta do "/r" do chat (1d20+5, 2d6+3, (1d8+2)*2). Enter no campo ou o botão Rolar rolam;
//   - LIVRE ou SECRETA: a secreta é o "modo mestre" de sempre (só o mestre e quem rolou veem o resultado; quem filtra é o SERVIDOR);
//   - RECENTES: as 5 últimas rolagens de fórmula de QUEM ESTÁ USANDO (as deste painel e as do "/r" do chat), lidas das mensagens do chat: o resultado é o que o
//     servidor sorteou. Clicar numa delas põe a fórmula de volta no campo.
// Quem rola de verdade é o main.ts (online, o servidor confere e sorteia). A marcação fica no index.html e o CSS em css/dados.css.
// =====================================================================

import { DADOS_DISPONIVEIS, ESCALA_MODIFICADOR_DADOS, ESCALA_QUANTIDADE_DADOS, MAX_MODIFICADOR_DADOS, MAX_QUANTIDADE_DADOS } from "../config";
import { formulaDosDados } from "../dados";
import { estado, type Mensagem } from "../estado";
import { analisarConta } from "../formulas";
import { formaDoDado } from "./formaDado";

export interface OpcoesPainelDados {
    /** Rolar esta fórmula (já conferida aqui: o servidor confere de novo). `secreta` = só o mestre e quem rolou veem. */
    aoRolar(formula: string, secreta: boolean): void;
    /** O nome com que as MINHAS mensagens aparecem no chat (online, o apelido da conta; no modo local, "Você"): é por ele que o histórico acha as minhas rolagens. */
    meuNome(): string;
}

export interface PainelDados {
    /** O chat mudou: refaz a lista de rolagens recentes. */
    atualizarHistorico(): void;
}

const QUANTAS_RECENTES = 5;
const pegar = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** Uma rolagem de FÓRMULA no chat (o "/r", este painel, ou os dados antigos): a fórmula e o total. As rolagens de FICHA não entram (elas têm nome e ficha). */
function rolagemDeFormula(m: Mensagem): { formula: string; total: number } | null {
    if (m.rolagem) return { formula: formulaDosDados(m.rolagem.quantidade, m.rolagem.lados, m.rolagem.modificador), total: m.rolagem.total };
    if (m.rolagemFicha && m.rolagemFicha.ficha === "") return { formula: m.rolagemFicha.formula, total: m.rolagemFicha.total };
    return null;
}

export function criarPainelDados(opcoes: OpcoesPainelDados): PainelDados {
    const campo = pegar<HTMLInputElement>("dados-formula");
    const erro = pegar("dados-erro");
    const botaoRolar = pegar<HTMLButtonElement>("dados-rolar");
    const lista = pegar("dados-historico");
    const vazio = pegar("dados-historico-vazio");
    const botoesDeModo = [...document.querySelectorAll<HTMLButtonElement>("#dados .dados-modo [data-modo]")];
    let secreta = false;

    // LIVRE ou SECRETA: só um ligado.
    for (const b of botoesDeModo) {
        b.addEventListener("click", () => {
            secreta = b.dataset.modo === "secreta";
            for (const o of botoesDeModo) {
                o.classList.toggle("ativo", o === b);
                o.setAttribute("aria-pressed", String(o === b));
            }
        });
    }

    function mostrarErro(texto: string): void {
        erro.textContent = texto;
        erro.hidden = texto === "";
        campo.setAttribute("aria-invalid", String(texto !== ""));
    }
    /** Confere a fórmula AQUI (a mesma regra do servidor, em formulas.ts) para o erro aparecer na hora, embaixo do campo; o servidor confere de novo. */
    function rolar(): void {
        const formula = campo.value.trim();
        if (formula === "") return mostrarErro("Escreva uma conta com dados e números. Ex.: 2d6+3");
        const analise = analisarConta(formula);
        if (!analise.ok) return mostrarErro(analise.erro);
        mostrarErro("");
        opcoes.aoRolar(formula, secreta);
    }
    botaoRolar.addEventListener("click", rolar);
    campo.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) {
            e.preventDefault();
            rolar();
        }
    });
    campo.addEventListener("input", () => mostrarErro(""));

    // ---- ROLAGEM RÁPIDA: quantidade, modificador e um botão por dado ----
    const campoQtd = pegar<HTMLInputElement>("dados-qtd");
    const campoMod = pegar<HTMLInputElement>("dados-mod");
    campoQtd.max = String(MAX_QUANTIDADE_DADOS);
    campoMod.min = String(-MAX_MODIFICADOR_DADOS);
    campoMod.max = String(MAX_MODIFICADOR_DADOS);
    /** Um número inteiro do campo, preso entre `min` e `max` (vazio ou inválido vira `padrao`). */
    const lerNumero = (c: HTMLInputElement, min: number, max: number, padrao: number): number => {
        const v = Math.trunc(Number(c.value));
        return c.value.trim() === "" || !Number.isFinite(v) ? padrao : Math.min(max, Math.max(min, v));
    };
    const quantidade = (): number => lerNumero(campoQtd, 1, MAX_QUANTIDADE_DADOS, 1);
    const modificador = (): number => lerNumero(campoMod, -MAX_MODIFICADOR_DADOS, MAX_MODIFICADOR_DADOS, 0);
    const botoesDeDado: HTMLButtonElement[] = [];
    /** A dica de cada dado mostra a conta que ele vai rolar (ex.: "Rolar 2d6+3"), acompanhando a quantidade e o modificador. */
    function atualizarDicas(): void {
        for (const b of botoesDeDado) b.title = `Rolar ${formulaDosDados(quantidade(), Number(b.dataset.lados), modificador())}`;
    }
    // OS DESLIZANTES (3ª rodada de 09/12/2026, pedido do dono): o valor do deslizante é só a POSIÇÃO na escala (config.ts); o número de verdade é o do campo.
    const deslizanteQtd = pegar<HTMLInputElement>("dados-qtd-deslizante");
    const deslizanteMod = pegar<HTMLInputElement>("dados-mod-deslizante");
    const escalaDe = (d: HTMLInputElement): readonly number[] => (d === deslizanteQtd ? ESCALA_QUANTIDADE_DADOS : ESCALA_MODIFICADOR_DADOS);
    for (const d of [deslizanteQtd, deslizanteMod]) {
        d.min = "0";
        d.max = String(escalaDe(d).length - 1);
    }
    /** A posição da escala mais perto de `v` (um valor digitado fora da escala, ex.: 15, deixa o deslizante na posição mais perto). */
    const posicaoDe = (escala: readonly number[], v: number): number => {
        let melhor = 0;
        for (let i = 1; i < escala.length; i++) if (Math.abs(escala[i] - v) < Math.abs(escala[melhor] - v)) melhor = i;
        return melhor;
    };
    /** Põe no campo o valor já corrigido (ao sair dele ou pelos botões − e +) e o deslizante na posição dele. */
    function corrigir(): void {
        campoQtd.value = String(quantidade());
        campoMod.value = String(modificador());
        deslizanteQtd.value = String(posicaoDe(ESCALA_QUANTIDADE_DADOS, quantidade()));
        deslizanteMod.value = String(posicaoDe(ESCALA_MODIFICADOR_DADOS, modificador()));
        deslizanteQtd.setAttribute("aria-valuetext", `${quantidade()} ${quantidade() === 1 ? "dado" : "dados"}`);
        deslizanteMod.setAttribute("aria-valuetext", String(modificador()));
        atualizarDicas();
    }
    // Arrastar o deslizante escreve no campo o valor da posição.
    for (const [d, c] of [[deslizanteQtd, campoQtd], [deslizanteMod, campoMod]] as const) {
        d.addEventListener("input", () => {
            c.value = String(escalaDe(d)[Number(d.value)]);
            corrigir();
        });
    }
    const passo = (c: HTMLInputElement, delta: number): void => {
        c.value = String((c === campoQtd ? quantidade() : modificador()) + delta);
        corrigir();
    };
    pegar("dados-qtd-menos").addEventListener("click", () => passo(campoQtd, -1));
    pegar("dados-qtd-mais").addEventListener("click", () => passo(campoQtd, 1));
    pegar("dados-mod-menos").addEventListener("click", () => passo(campoMod, -1));
    pegar("dados-mod-mais").addEventListener("click", () => passo(campoMod, 1));
    for (const c of [campoQtd, campoMod]) {
        c.addEventListener("input", atualizarDicas);
        c.addEventListener("change", corrigir);
    }
    const grade = pegar("dados-rapidos");
    for (const lados of DADOS_DISPONIVEIS) {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "dados-rapido";
        b.dataset.lados = String(lados);
        // A FORMA do dado (2ª rodada de 09/12/2026, pedido do dono): o MESMO desenho do chat (ui/formaDado.ts: d4 triângulo, d6 quadrado... d1000 círculo) atrás do
        // nome; as cores vêm do CSS (css/dados.css). Um dado sem forma fica com a caixinha de sempre.
        const forma = formaDoDado(lados);
        if (forma) {
            b.classList.add("com-forma");
            b.append(forma);
        }
        const nome = document.createElement("span");
        nome.className = "dados-rapido-nome";
        nome.textContent = `d${lados}`;
        b.append(nome);
        b.addEventListener("click", () => {
            corrigir();
            campo.value = formulaDosDados(quantidade(), lados, modificador()); // (a conta fica no campo: dá para ver o que rolou e repetir com Enter)
            rolar();
        });
        botoesDeDado.push(b);
    }
    grade.replaceChildren(...botoesDeDado);
    corrigir(); // (os deslizantes começam na posição dos números iniciais; as dicas também)

    /** As 5 rolagens de fórmula mais recentes MINHAS (a mais nova em cima). Os textos entram por textContent. */
    function atualizarHistorico(): void {
        const eu = opcoes.meuNome();
        const minhas: { formula: string; total: number; secreta: boolean }[] = [];
        for (let i = estado.mensagens.length - 1; i >= 0 && minhas.length < QUANTAS_RECENTES; i--) {
            const m = estado.mensagens[i];
            if (m.autor !== eu) continue;
            const r = rolagemDeFormula(m);
            if (r) minhas.push({ ...r, secreta: m.secreta === true });
        }
        vazio.hidden = minhas.length > 0;
        lista.replaceChildren(
            ...minhas.map((r) => {
                const li = document.createElement("li");
                const botao = document.createElement("button");
                botao.type = "button";
                botao.className = "dados-recente";
                botao.title = "Usar esta fórmula de novo";
                const formula = document.createElement("span");
                formula.className = "dados-recente-formula";
                formula.textContent = r.formula;
                const total = document.createElement("span");
                total.className = "dados-recente-total";
                total.textContent = String(r.total);
                botao.append(formula);
                if (r.secreta) {
                    const marca = document.createElement("span");
                    marca.className = "dados-recente-secreta";
                    marca.textContent = "Secreta";
                    botao.append(marca);
                }
                botao.append(total);
                botao.addEventListener("click", () => {
                    campo.value = r.formula;
                    mostrarErro("");
                    campo.focus();
                });
                li.append(botao);
                return li;
            }),
        );
    }
    atualizarHistorico();

    return { atualizarHistorico };
}
