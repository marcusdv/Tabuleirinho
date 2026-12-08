// =====================================================================
// O DESENHO DA NOTA (06/12/2026, pedido do dono: "permitir que as anotações também sejam um canvas de desenho, com lápis, borracha e seletor de cor").
//
// Um <canvas> por cima da FOLHA inteira da nota (até as bordas), com o papel e as letras aparecendo por trás (o canvas é transparente). A ALTURA do canvas
// é a da nota à vista, ou mais, se o texto ou o desenho descem além dela (4º ajuste de 06/12/2026, pedido do dono). O desenho é uma LISTA DE TRAÇOS
// (src/notas.ts, `TracoDaNota`): cada traço tem a cor e os pontos, em unidades de uma "folha" de LARGURA_DESENHO_NOTA de largura, que se estica na
// largura da nota (o mesmo desenho em qualquer tela; a altura usa a mesma escala). A BORRACHA também é um traço (cor null): desenhado com "destination-out", ele APAGA o que está
// por baixo, deixando ver o papel. Os traços são desenhados sempre na ordem em que foram feitos.
//
// NA NOTA DE IMAGEM (08/12/2026, pedido do dono: "ao salvar, a janela ocupa toda a imagem e o desenho feito é deslocado"): o desenho fica PRESO À IMAGEM
// (`prenderNaImagem`). O canvas vai para dentro do quadro da imagem e cobre só a FIGURA à vista (descontando as faixas do `object-fit: contain`), e as
// unidades passam a ser da LARGURA DA IMAGEM. Assim o traço fica no mesmo lugar da imagem em qualquer tamanho de janela (na edição, na leitura, ao redimensionar).
//
// Este módulo só desenha e junta os traços. Quem SALVA é o ui/notas.ts (o desenho vai junto com o texto no "Salvar", e o servidor confere tudo de novo).
// =====================================================================

import {
    ALTURA_DESENHO_NOTA,
    CHAVE_ESPESSURAS_NOTA,
    DISTANCIA_MIN_PONTO_NOTA,
    ESPESSURA_BORRACHA_NOTA,
    ESPESSURA_LAPIS_NOTA,
    ESPESSURA_MAX_LAPIS_NOTA,
    ESPESSURA_MAX_NOTA,
    LARGURA_DESENHO_NOTA,
    MAX_NUMEROS_DESENHO_NOTA,
    MAX_TRACOS_NOTA, PASSOS_DESFAZER_NOTA } from "../config";
import { tamanhoDoDesenho, type TracoDaNota } from "../notas";
import { guardarPreferencia, lerPreferencia } from "./preferencias";
import { criarSeletorDeCor } from "./seletorDeCor";

export interface OpcoesDesenhoNota {
    canvas: HTMLCanvasElement;
    /** A FOLHA da nota (o canvas cobre ela inteira) e o CONTEÚDO dela (o texto): a altura do canvas acompanha os dois. */
    folha: HTMLElement;
    conteudo: HTMLElement;
    botaoLapis: HTMLButtonElement;
    botaoBorracha: HTMLButtonElement;
    /** O <input type="color"> do lápis (o seletor de cor do site fica no lugar dele). */
    entradaCor: HTMLInputElement;
    botaoLimpar: HTMLButtonElement;
    /** DESFAZER e REFAZER (5º ajuste de 06/12/2026, pedido do dono: "permitir ctrl-z nas notas"): os botões ↶ e ↷; o atalho (Ctrl+Z, Ctrl+Shift+Z / Ctrl+Y) fica em ui/notas.ts. */
    botaoDesfazer: HTMLButtonElement;
    botaoRefazer: HTMLButtonElement;
    /** A ESPESSURA da ferramenta escolhida: o deslizante, os botões − e + e o número ao lado (como o pincel do fog). */
    espessura: { deslizante: HTMLInputElement; menos: HTMLButtonElement; mais: HTMLButtonElement; numero: HTMLElement };
    /** Um aviso para a pessoa (ex.: o limite do desenho). */
    aoAvisar(texto: string): void;
}

export interface DesenhoNota {
    /** Mostra este desenho (uma CÓPIA: o original não muda). `editavel` liga o lápis e a borracha. */
    mostrar(desenho: readonly TracoDaNota[], editavel: boolean): void;
    /** Os traços de agora (para salvar). */
    tracos(): TracoDaNota[];
    /** Mudou desde o último `mostrar`? */
    mudou(): boolean;
    /** Fecha a caixa do seletor de cor (ao sair da edição). */
    fecharCor(): void;
    /** PRENDE o desenho à IMAGEM da nota de imagem (o canvas cobre só a figura e as unidades são da largura dela), ou SOLTA (null: volta a cobrir a folha). */
    prenderNaImagem(imagem: HTMLImageElement | null): void;
    /** Volta o desenho ao que era antes do último traço (ou do último "Limpar"). Devolve false se não havia o que desfazer. */
    desfazer(): boolean;
    /** Refaz o que o último "desfazer" tirou. Devolve false se não havia o que refazer. */
    refazer(): boolean;
}

type Ferramenta = "lapis" | "borracha";

export function criarDesenhoNota(opcoes: OpcoesDesenhoNota): DesenhoNota {
    const { canvas, botaoLapis, botaoBorracha, entradaCor, botaoLimpar, botaoDesfazer, botaoRefazer } = opcoes;
    const contexto = canvas.getContext("2d");
    const seletorCor = criarSeletorDeCor({ entrada: entradaCor }); // (o mesmo seletor do painel de desenho do mapa, sem a transparência)

    let tracos: TracoDaNota[] = [];
    let editavel = false;
    let mudou = false;
    let ferramenta: Ferramenta = "lapis";
    let atual: TracoDaNota | null = null; // o traço sendo feito agora (o dedo/mouse ainda está apertado)
    let avisouLimite = false;

    // O HISTÓRICO para desfazer/refazer: cópias do desenho INTEIRO como estava antes de cada mudança (um traço novo, ou o "Limpar").
    // Cópias inteiras são simples e seguras (o desenho tem limite de tamanho, MAX_NUMEROS_DESENHO_NOTA); guardamos no máximo PASSOS_DESFAZER_NOTA.
    let paraDesfazer: TracoDaNota[][] = [];
    let paraRefazer: TracoDaNota[][] = [];
    const copia = (lista: readonly TracoDaNota[]): TracoDaNota[] => lista.map((t) => ({ ...t, pontos: [...t.pontos] }));
    /** Liga/desliga os botões ↶ e ↷ conforme haja o que desfazer/refazer. */
    function atualizarBotoesHistorico(): void {
        botaoDesfazer.disabled = !editavel || paraDesfazer.length === 0;
        botaoRefazer.disabled = !editavel || paraRefazer.length === 0;
    }
    /** Chamado ANTES de mudar o desenho: guarda como ele estava (e um caminho novo apaga o "refazer", como em qualquer editor). */
    function guardarParaDesfazer(): void {
        paraDesfazer.push(copia(tracos));
        if (paraDesfazer.length > PASSOS_DESFAZER_NOTA) paraDesfazer.shift();
        paraRefazer = [];
        atualizarBotoesHistorico();
    }
    /** Troca o desenho de agora por um do histórico (o de agora vai para a outra pilha). */
    function voltarPara(de: TracoDaNota[][], para: TracoDaNota[][]): boolean {
        if (!editavel || atual) return false; // (no meio de um traço, não)
        const anterior = de.pop();
        if (!anterior) return false;
        para.push(copia(tracos));
        tracos = anterior;
        mudou = true;
        avisouLimite = false;
        redesenhar();
        atualizarBotoesHistorico();
        return true;
    }
    botaoDesfazer.addEventListener("click", () => voltarPara(paraDesfazer, paraRefazer));
    botaoRefazer.addEventListener("click", () => voltarPara(paraRefazer, paraDesfazer));

    /** Quantos pixels do canvas valem uma unidade da folha (o canvas acompanha a largura da nota; a altura usa a mesma escala). */
    const escala = (): number => canvas.width / LARGURA_DESENHO_NOTA;

    /** A ALTURA do canvas na tela: a da nota à vista (no mínimo), ou até o fim do texto, ou até o ponto mais baixo do desenho (o que for maior).
     *  Vai por uma variável CSS (--altura-desenho), como as outras medidas que o JavaScript muda. */
    function ajustarAltura(): void {
        if (imagemPresa) return ajustarNaImagem(imagemPresa);
        const { folha, conteudo } = opcoes;
        const largura = Math.max(1, folha.clientWidth);
        const estiloFolha = getComputedStyle(folha);
        const fimDoTexto = conteudo.offsetTop + conteudo.offsetHeight + parseFloat(estiloFolha.paddingBottom || "0");
        let maisBaixo = 0;
        for (const t of tracos) for (let i = 1; i < t.pontos.length; i += 2) maisBaixo = Math.max(maisBaixo, t.pontos[i] + t.espessura);
        const fimDoDesenho = (maisBaixo * largura) / LARGURA_DESENHO_NOTA;
        const altura = Math.ceil(Math.max(folha.clientHeight, fimDoTexto, fimDoDesenho));
        if (canvas.style.getPropertyValue("--altura-desenho") !== `${altura}px`) canvas.style.setProperty("--altura-desenho", `${altura}px`);
    }

    /** Prepara o pincel para um traço: a cor (ou a borracha, que apaga), a espessura e as pontas redondas. */
    function prepararPincel(traco: TracoDaNota): void {
        if (!contexto) return;
        const s = escala();
        contexto.globalCompositeOperation = traco.cor === null ? "destination-out" : "source-over";
        contexto.strokeStyle = traco.cor ?? "#000";
        contexto.fillStyle = traco.cor ?? "#000";
        contexto.lineWidth = traco.espessura * s;
        contexto.lineCap = "round";
        contexto.lineJoin = "round";
    }

    /** Desenha um traço inteiro (um ponto só vira uma bolinha). */
    function desenharTraco(traco: TracoDaNota): void {
        if (!contexto) return;
        const s = escala();
        const p = traco.pontos;
        prepararPincel(traco);
        if (p.length === 2) {
            contexto.beginPath();
            contexto.arc(p[0] * s, p[1] * s, contexto.lineWidth / 2, 0, Math.PI * 2);
            contexto.fill();
            return;
        }
        contexto.beginPath();
        contexto.moveTo(p[0] * s, p[1] * s);
        for (let i = 2; i < p.length; i += 2) contexto.lineTo(p[i] * s, p[i + 1] * s);
        contexto.stroke();
    }

    /** Refaz o canvas inteiro: o tamanho de pixels acompanha o tamanho na tela (nítido em telas de alta densidade) e os traços são desenhados em ordem. */
    function redesenhar(): void {
        if (!contexto || canvas.hidden) return;
        ajustarAltura();
        const densidade = window.devicePixelRatio || 1;
        const largura = Math.max(1, Math.round(canvas.clientWidth * densidade));
        const altura = Math.max(1, Math.round(canvas.clientHeight * densidade));
        if (canvas.width !== largura || canvas.height !== altura) {
            canvas.width = largura;
            canvas.height = altura;
        }
        contexto.clearRect(0, 0, canvas.width, canvas.height);
        for (const traco of tracos) desenharTraco(traco);
    }
    // PRESO À IMAGEM: o canvas fica dentro do quadro da imagem (o <figure>, que é o "pai posicionado"), no retângulo da FIGURA à vista.
    const casaDaFolha = canvas.parentElement; // (onde o canvas mora nas notas comuns: a folha)
    let imagemPresa: HTMLImageElement | null = null;
    /** Mede a FIGURA dentro do <img> (com `object-fit: contain`, a figura pode ter faixas dos lados ou em cima e embaixo) e põe o canvas exatamente em cima dela. */
    function ajustarNaImagem(img: HTMLImageElement): void {
        const caixaL = img.clientWidth;
        const caixaA = img.clientHeight;
        let largura = caixaL;
        let altura = caixaA;
        if (img.naturalWidth > 0 && img.naturalHeight > 0 && caixaL > 0 && caixaA > 0) {
            const fator = Math.min(caixaL / img.naturalWidth, caixaA / img.naturalHeight);
            largura = img.naturalWidth * fator;
            altura = img.naturalHeight * fator;
        }
        const definir = (nome: string, px: number): void => {
            const valor = `${Math.round(px * 100) / 100}px`;
            if (canvas.style.getPropertyValue(nome) !== valor) canvas.style.setProperty(nome, valor);
        };
        definir("--desenho-x", img.offsetLeft + (caixaL - largura) / 2);
        definir("--desenho-y", img.offsetTop + (caixaA - altura) / 2);
        definir("--desenho-largura", Math.max(1, largura));
        definir("--altura-desenho", Math.max(1, altura));
    }
    const aoCarregarImagem = (): void => redesenhar();

    // A nota mudou de tamanho (janela redimensionada) ou o texto cresceu: a altura e a escala do canvas acompanham, e o desenho é refeito.
    const observador = new ResizeObserver(redesenhar);
    observador.observe(canvas);
    observador.observe(opcoes.folha);
    observador.observe(opcoes.conteudo);

    // A ESPESSURA (2º ajuste de 06/12/2026): cada ferramenta tem a sua (o lápis de 1 a 24, a borracha de 1 a 60), lembradas no navegador. O controle mostra a da ferramenta
    // escolhida; o traço guarda a espessura com que foi feito.
    const espessuras: Record<Ferramenta, number> = { lapis: ESPESSURA_LAPIS_NOTA, borracha: ESPESSURA_BORRACHA_NOTA };
    const maximo: Record<Ferramenta, number> = { lapis: ESPESSURA_MAX_LAPIS_NOTA, borracha: ESPESSURA_MAX_NOTA };
    {
        const [l, b] = (lerPreferencia(CHAVE_ESPESSURAS_NOTA) ?? "").split(",").map(Number);
        if (Number.isInteger(l) && l >= 1 && l <= ESPESSURA_MAX_LAPIS_NOTA) espessuras.lapis = l;
        if (Number.isInteger(b) && b >= 1 && b <= ESPESSURA_MAX_NOTA) espessuras.borracha = b;
    }
    const { deslizante, menos, mais, numero } = opcoes.espessura;
    function mostrarEspessura(): void {
        deslizante.max = String(maximo[ferramenta]);
        deslizante.value = String(espessuras[ferramenta]);
        numero.textContent = String(espessuras[ferramenta]);
        menos.disabled = espessuras[ferramenta] <= 1;
        mais.disabled = espessuras[ferramenta] >= maximo[ferramenta];
    }
    function mudarEspessura(valor: number): void {
        espessuras[ferramenta] = Math.min(maximo[ferramenta], Math.max(1, Math.round(valor)));
        guardarPreferencia(CHAVE_ESPESSURAS_NOTA, `${espessuras.lapis},${espessuras.borracha}`);
        mostrarEspessura();
    }
    deslizante.addEventListener("input", () => mudarEspessura(Number(deslizante.value)));
    menos.addEventListener("click", () => mudarEspessura(espessuras[ferramenta] - 1));
    mais.addEventListener("click", () => mudarEspessura(espessuras[ferramenta] + 1));

    function escolherFerramenta(qual: Ferramenta): void {
        ferramenta = qual;
        mostrarEspessura();
        botaoLapis.setAttribute("aria-pressed", String(qual === "lapis"));
        botaoBorracha.setAttribute("aria-pressed", String(qual === "borracha"));
        canvas.dataset.ferramenta = qual; // (o CSS troca o cursor)
    }
    botaoLapis.addEventListener("click", () => escolherFerramenta("lapis"));
    botaoBorracha.addEventListener("click", () => escolherFerramenta("borracha"));
    entradaCor.addEventListener("input", () => escolherFerramenta("lapis")); // (trocar a cor volta ao lápis: é com ele que a cor vale)
    botaoLimpar.addEventListener("click", () => {
        if (tracos.length === 0) return;
        guardarParaDesfazer(); // (o "Limpar" também se desfaz)
        tracos = [];
        mudou = true;
        redesenhar();
    });

    /** O ponto do mouse/dedo, em unidades da folha (inteiros, dentro dela). */
    function pontoDe(e: PointerEvent): [number, number] {
        const caixa = canvas.getBoundingClientRect();
        const x = ((e.clientX - caixa.left) / Math.max(1, caixa.width)) * LARGURA_DESENHO_NOTA;
        const y = ((e.clientY - caixa.top) / Math.max(1, caixa.width)) * LARGURA_DESENHO_NOTA; // (a MESMA escala da largura)
        // (preso à imagem, o ponto não passa da borda de baixo da figura)
        const maxY = imagemPresa ? Math.min(ALTURA_DESENHO_NOTA, (caixa.height / Math.max(1, caixa.width)) * LARGURA_DESENHO_NOTA) : ALTURA_DESENHO_NOTA;
        return [Math.round(Math.min(LARGURA_DESENHO_NOTA, Math.max(0, x))), Math.round(Math.min(maxY, Math.max(0, y)))];
    }

    /** Os LIMITES do desenho (os mesmos que o servidor confere): avisa uma vez e não deixa passar. */
    function cabeMais(numeros: number): boolean {
        if (tracos.length < MAX_TRACOS_NOTA && tamanhoDoDesenho(tracos) + numeros <= MAX_NUMEROS_DESENHO_NOTA) return true;
        if (!avisouLimite) opcoes.aoAvisar("O desenho chegou ao limite de tamanho. Apague algo (ou use Limpar) para continuar.");
        avisouLimite = true;
        return false;
    }

    canvas.addEventListener("pointerdown", (e) => {
        if (!editavel || e.button !== 0) return;
        avisouLimite = false;
        if (!cabeMais(2)) return;
        const [x, y] = pontoDe(e);
        guardarParaDesfazer();
        atual = { cor: ferramenta === "borracha" ? null : entradaCor.value.toLowerCase(), espessura: espessuras[ferramenta], pontos: [x, y] };
        tracos.push(atual);
        mudou = true;
        desenharTraco(atual);
        canvas.setPointerCapture(e.pointerId);
        e.preventDefault();
    });
    canvas.addEventListener("pointermove", (e) => {
        if (!atual || !contexto) return;
        const [x, y] = pontoDe(e);
        const p = atual.pontos;
        const ultimoX = p[p.length - 2];
        const ultimoY = p[p.length - 1];
        if (Math.hypot(x - ultimoX, y - ultimoY) < DISTANCIA_MIN_PONTO_NOTA) return; // (andou pouco: o traço fica leve)
        if (tracos.length > MAX_TRACOS_NOTA || tamanhoDoDesenho(tracos) + 2 > MAX_NUMEROS_DESENHO_NOTA) {
            cabeMais(2); // (só para avisar)
            return;
        }
        p.push(x, y);
        // Desenha só o PEDAÇO novo (redesenhar tudo a cada movimento pesaria com desenhos grandes).
        const s = escala();
        prepararPincel(atual);
        contexto.beginPath();
        contexto.moveTo(ultimoX * s, ultimoY * s);
        contexto.lineTo(x * s, y * s);
        contexto.stroke();
    });
    const terminar = (): void => {
        atual = null;
    };
    canvas.addEventListener("pointerup", terminar);
    canvas.addEventListener("pointercancel", terminar);

    escolherFerramenta("lapis");

    return {
        mostrar(desenho, podeEditar) {
            tracos = desenho.map((t) => ({ ...t, pontos: [...t.pontos] }));
            editavel = podeEditar;
            mudou = false;
            atual = null;
            paraDesfazer = []; // (cada abertura começa com o histórico vazio: o Cancelar já desfaz tudo)
            paraRefazer = [];
            atualizarBotoesHistorico();
            canvas.classList.toggle("editavel", podeEditar);
            seletorCor.atualizar();
            redesenhar();
        },
        tracos: () => tracos.map((t) => ({ ...t, pontos: [...t.pontos] })),
        mudou: () => mudou,
        fecharCor: () => seletorCor.fechar(),
        prenderNaImagem(imagem) {
            if (imagem === imagemPresa) return;
            if (imagemPresa) {
                observador.unobserve(imagemPresa);
                imagemPresa.removeEventListener("load", aoCarregarImagem);
            }
            imagemPresa = imagem;
            if (imagem) {
                imagem.parentElement?.append(canvas); // (dentro do quadro: ele acompanha a imagem, inclusive a "presa" da imagem em pé)
                observador.observe(imagem);
                imagem.addEventListener("load", aoCarregarImagem);
            } else {
                casaDaFolha?.append(canvas);
                for (const nome of ["--desenho-x", "--desenho-y", "--desenho-largura"]) canvas.style.removeProperty(nome);
            }
            redesenhar();
        },
        desfazer: () => voltarPara(paraDesfazer, paraRefazer),
        refazer: () => voltarPara(paraRefazer, paraDesfazer),
    };
}
