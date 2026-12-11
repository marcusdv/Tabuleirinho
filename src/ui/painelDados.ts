// =====================================================================
// PAINEL DE DADOS (HTML; um painel da PILHA da esquerda, aberto pelo ícone de dado da barra do topo; 08/12/2026, pedido do dono. Antes era uma barra em cima do
// campo de mensagem do chat, com botões de d4 a d1000, quantidade e modificador).
//   - a ROLAGEM RÁPIDA (08/12/2026, pedido do dono: "não só em fórmula"): um botão para cada dado (d4 a d1000, de DADOS_DISPONIVEIS), mais a QUANTIDADE e o
//     MODIFICADOR com − e +. Clicar num dado passa a conta para o botão grande (ex.: "2d6 + 3") e rola na hora. Mexer na quantidade ou no modificador (deslizante,
//     − e + ou digitando) também REESCREVE a fórmula na hora, com o dado dela (10/12/2026, pedido do dono);
//   - o BOTÃO GRANDE DE ROLAR (11/12/2026, 3ª rodada, pedido do dono: no lugar do campo de escrever a fórmula): mostra a FORMA do dado e a FÓRMULA que vão ser
//     rolados; clicar rola. Uma conta diferente ("(1d8+2)*2") se escreve no "/r" do chat; ela entra nas recentes e, clicada lá, aparece no botão;
//   - LIVRE ou SECRETA: a secreta é o "modo mestre" de sempre (só o mestre e quem rolou veem o resultado; quem filtra é o SERVIDOR);
//   - RECENTES: as 5 últimas FÓRMULAS roladas por QUEM ESTÁ USANDO (as deste painel e as do "/r" do chat), lidas das mensagens do chat. Clicar numa delas ROLA DE
//     NOVO aquela fórmula (10/12/2026, pedido do dono), no modo Livre/Secreta marcado agora, e ela passa para o botão grande. Desde 11/12/2026 (pedido do dono) a lista
//     mostra SÓ a fórmula (sem o resultado, que já está no chat) e SEM REPETIR: rolar de novo uma fórmula que já está lá só a traz para o topo;
//   - LIMPAR (11/12/2026, pedido do dono): volta o painel ao começo (quantidade 1, modificador 0 e o dado inicial).
// Quem rola de verdade é o main.ts (online, o servidor confere e sorteia). A marcação fica no index.html e o CSS em css/dados.css.
// =====================================================================

import { DADO_INICIAL, DADOS_DISPONIVEIS, ESCALA_MODIFICADOR_DADOS, ESCALA_QUANTIDADE_DADOS, MAX_MODIFICADOR_DADOS, MAX_QUANTIDADE_DADOS } from "../config";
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
function formulaDaMensagem(m: Mensagem): string | null {
    if (m.rolagem) return formulaDosDados(m.rolagem.quantidade, m.rolagem.lados, m.rolagem.modificador);
    if (m.rolagemFicha && m.rolagemFicha.ficha === "") return m.rolagemFicha.formula;
    return null;
}
/** A fórmula sem espaços e em minúsculas: "1d20 + 5" e "1D20+5" são a MESMA (não repetem nas recentes). */
const chaveDaFormula = (f: string): string => f.replace(/\s+/g, "").toLowerCase();

/** Uma conta SIMPLES ("3d8+2", "1d20", "2d6 - 1"): um tipo de dado e um modificador. Só essa forma combina com a quantidade e o modificador do painel. */
const CONTA_SIMPLES = /^\s*(\d+)\s*d\s*(\d+)\s*(?:([+-])\s*(\d+))?\s*$/i;
function lerContaSimples(texto: string): { quantidade: number; lados: number; modificador: number } | null {
    const achou = CONTA_SIMPLES.exec(texto);
    if (!achou) return null;
    const modificador = achou[4] === undefined ? 0 : Number(achou[4]) * (achou[3] === "-" ? -1 : 1);
    return { quantidade: Number(achou[1]), lados: Number(achou[2]), modificador };
}

export function criarPainelDados(opcoes: OpcoesPainelDados): PainelDados {
    const erro = pegar("dados-erro");
    const botaoRolar = pegar<HTMLButtonElement>("dados-rolar");
    const dadoDoBotao = pegar("dados-rolar-dado");
    const formulaDoBotao = pegar("dados-rolar-formula");
    let formula = ""; // a FÓRMULA que o botão grande rola (o que ele mostra)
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
    }
    /** O BOTÃO GRANDE passa a mostrar (e a rolar) `nova`: a forma do dado dela (se for uma conta simples, como "2d6 + 3") e o texto. */
    function mostrarFormula(nova: string): void {
        formula = nova;
        formulaDoBotao.textContent = nova;
        botaoRolar.title = botaoRolar.dataset.dica = `Rolar ${nova}`;
        botaoRolar.setAttribute("aria-label", `Rolar ${nova}`);
        const lados = lerContaSimples(nova)?.lados;
        const forma = lados === undefined ? null : formaDoDado(lados);
        dadoDoBotao.replaceChildren(...(forma ? [forma] : []));
        dadoDoBotao.hidden = forma === null; // (uma conta com vários dados, "(1d8+2)*2", não tem um dado só: fica só o texto)
        botaoRolar.classList.toggle("formula-longa", nova.length > 12); // (texto longo: letra menor, para caber)
        mostrarErro("");
    }
    /** Confere a fórmula AQUI (a mesma regra do servidor, em formulas.ts) para o erro aparecer na hora; o servidor confere de novo. */
    function rolar(): void {
        const analise = analisarConta(formula);
        if (!analise.ok) return mostrarErro(analise.erro);
        mostrarErro("");
        opcoes.aoRolar(formula, secreta);
    }
    botaoRolar.addEventListener("click", rolar);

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
    // O DADO da fórmula: o da conta simples do botão, ou o último dado rápido clicado (uma conta mais complexa, como "(1d8+2)*2", não tem um dado só).
    let ladosAtuais = DADO_INICIAL;
    /** A quantidade ou o modificador mudou (deslizante, − e + ou digitando): a FÓRMULA acompanha na hora, com o dado dela (10/12/2026, pedido do dono). */
    function escreverFormula(): void {
        mostrarFormula(formulaDosDados(quantidade(), ladosAtuais, modificador()));
    }
    /** A fórmula do botão mudou (uma recente): se for uma conta simples dentro dos limites, a quantidade, o modificador e os deslizantes passam a mostrar os números dela. */
    function lerDaFormula(): void {
        const conta = lerContaSimples(formula);
        if (!conta || conta.lados < 2) return;
        ladosAtuais = conta.lados;
        if (conta.quantidade < 1 || conta.quantidade > MAX_QUANTIDADE_DADOS || Math.abs(conta.modificador) > MAX_MODIFICADOR_DADOS) return;
        campoQtd.value = String(conta.quantidade);
        campoMod.value = String(conta.modificador);
        corrigir();
    }
    // Arrastar o deslizante escreve no campo o valor da posição (e a fórmula acompanha).
    for (const [d, c] of [[deslizanteQtd, campoQtd], [deslizanteMod, campoMod]] as const) {
        d.addEventListener("input", () => {
            c.value = String(escalaDe(d)[Number(d.value)]);
            corrigir();
            escreverFormula();
        });
    }
    const passo = (c: HTMLInputElement, delta: number): void => {
        c.value = String((c === campoQtd ? quantidade() : modificador()) + delta);
        corrigir();
        escreverFormula();
    };
    pegar("dados-qtd-menos").addEventListener("click", () => passo(campoQtd, -1));
    pegar("dados-qtd-mais").addEventListener("click", () => passo(campoQtd, 1));
    pegar("dados-mod-menos").addEventListener("click", () => passo(campoMod, -1));
    pegar("dados-mod-mais").addEventListener("click", () => passo(campoMod, 1));
    for (const c of [campoQtd, campoMod]) {
        c.addEventListener("input", () => {
            atualizarDicas();
            if (c.value.trim() !== "" && c.value.trim() !== "-") escreverFormula(); // (no meio da digitação, um campo vazio ou só "-" ainda não muda a fórmula)
        });
        c.addEventListener("change", () => {
            corrigir();
            escreverFormula();
        });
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
            ladosAtuais = lados; // (daqui em diante, os ajustes reescrevem a fórmula com este dado)
            escreverFormula(); // (a conta fica no botão grande: dá para ver o que rolou e repetir com um clique)
            rolar();
        });
        botoesDeDado.push(b);
    }
    grade.replaceChildren(...botoesDeDado);
    corrigir(); // (os deslizantes começam na posição dos números iniciais; as dicas também)
    escreverFormula(); // (o botão grande começa com a conta inicial: 1d20)

    // LIMPAR (11/12/2026, pedido do dono: "zerar os valores"): quantidade 1 (o mínimo), modificador 0 e o dado inicial, como o painel abre.
    pegar("dados-limpar").addEventListener("click", () => {
        campoQtd.value = "1";
        campoMod.value = "0";
        ladosAtuais = DADO_INICIAL;
        corrigir();
        escreverFormula();
    });

    /** As 5 FÓRMULAS que eu rolei por último (a mais nova em cima), SEM REPETIR: uma fórmula rolada de novo sobe para o topo. Os textos entram por textContent. */
    function atualizarHistorico(): void {
        const eu = opcoes.meuNome();
        const formulas: string[] = [];
        const vistas = new Set<string>();
        for (let i = estado.mensagens.length - 1; i >= 0 && formulas.length < QUANTAS_RECENTES; i--) {
            const m = estado.mensagens[i];
            if (m.autor !== eu) continue;
            const f = formulaDaMensagem(m);
            if (f === null || vistas.has(chaveDaFormula(f))) continue; // (a mais nova de cada fórmula já entrou: as antigas iguais não repetem)
            vistas.add(chaveDaFormula(f));
            formulas.push(f);
        }
        vazio.hidden = formulas.length > 0;
        lista.replaceChildren(
            ...formulas.map((f) => {
                const li = document.createElement("li");
                const botao = document.createElement("button");
                botao.type = "button";
                botao.className = "dados-recente";
                botao.title = `Rolar de novo: ${f}`;
                const formula = document.createElement("span");
                formula.className = "dados-recente-formula";
                formula.textContent = f;
                botao.append(formula);
                // Clicar ROLA DE NOVO (10/12/2026, pedido do dono): a fórmula passa para o botão grande (e a quantidade e o modificador acompanham, se ela for simples)
                // e rola, no modo Livre/Secreta marcado agora no alto do painel.
                botao.addEventListener("click", () => {
                    mostrarFormula(f);
                    lerDaFormula();
                    rolar();
                });
                li.append(botao);
                return li;
            }),
        );
    }
    atualizarHistorico();

    return { atualizarHistorico };
}
