// =====================================================================
// PAINEL VISÃO (HTML; 5ª barra da pilha da esquerda; SÓ DO MESTRE; sistema de visão, etapas 3 e 4, 07/12/2026): as ferramentas da ÁREA VISÍVEL (pincel livre, por casa
// ou puxado; círculo ou quadrado; tamanho), das PAREDES e das COLUNAS (encaixe na grade ou livre; formato e tamanho da coluna), Desfazer/Refazer, as dicas (o "?"),
// os botões de limpar e "Resetar visão dos jogadores". A marcação fica no index.html e o CSS em css/painelVisao.css; quem manda ao servidor é o main.ts (callbacks).
// As ferramentas em si (o mouse no tabuleiro) ficam em tabuleiro/paredes.ts.
// =====================================================================

import { ESCALA_DO_PINCEL, LUZES_DO_AMBIENTE } from "../config";
import { criarListaDeLuz } from "./opcoesDeLuz";
import { desenharPreviaDoPincel, textoDaPrevia, type PincelDaPrevia } from "./previaPincel";
import type { AlinhamentoDaArea, FormaDaVisao, ModoDaVisao } from "../tabuleiro/paredes";
import { paredeDoGrupo, temAlgoPintado, type GrupoDeParede } from "../visao";
import { estado } from "../estado";

export interface OpcoesPainelVisao {
    /** Escolheu uma ferramenta (null = voltou a Mover: clicou de novo na que estava ligada). */
    aoEscolher(modo: ModoDaVisao | null): void;
    /** Mudou o pincel da área: a METADE do lado (em casas), o formato e o jeito de pintar. */
    aoMudarPincelDaArea(raio: number, forma: FormaDaVisao, alinhamento: AlinhamentoDaArea): void;
    /** Mudou a coluna: a METADE do lado (em casas) e o formato. */
    aoMudarColuna(raio: number, forma: FormaDaVisao): void;
    /** O encaixe das paredes e colunas: true = "Grade"; false = "Livre". */
    aoMudarGrudar(grudar: boolean): void;
    /** O jeito da linha (paredes, portas, janelas): true = "Curva" (curva suave ao terminar); false = "Reta". */
    aoMudarCurva(curva: boolean): void;
    /** Mudou o alcance (em metros) da próxima luz do mapa. */
    aoMudarLuz(metros: number): void;
    aoLimparLuzes(): void;
    /** "Limpar paredes", "Limpar portas" e "Limpar janelas": cada botão apaga só o seu grupo (09/12/2026). */
    aoLimparParedes(grupo: GrupoDeParede): void;
    aoLimparColunas(): void;
    aoLimparArea(): void;
    aoResetarVisao(): void;
}

export interface PainelVisao {
    /** Destaca a ferramenta escolhida (null = nenhuma). */
    marcar(modo: ModoDaVisao | null): void;
    /** A barra está aberta? Lê o BOTÃO de recolher, que muda no INSTANTE do clique (a caixa só muda no fim da animação). Aberta, as paredes e a área aparecem sobre o mapa. */
    aberto(): boolean;
    /** Os botões LIMPAR só ficam clicáveis quando há o que limpar no mapa (3ª rodada de 09/12/2026, pedido do dono, como o "Apagar tudo" do Desenho). Chamar quando as
     * paredes, as colunas, a área visível ou os focos de luz mudarem. */
    atualizarLimpar(): void;
}

const pegar = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** Um grupo de botões em que só UM fica ligado (formato, jeito de pintar, encaixe): liga o clicado e avisa o valor do `data-*` dele. */
function grupoDeEscolha(seletor: string, atributo: string, aoMudar: (valor: string) => void): void {
    const botoes = [...document.querySelectorAll<HTMLButtonElement>(seletor)];
    for (const b of botoes) {
        b.addEventListener("click", () => {
            for (const o of botoes) {
                o.classList.toggle("ativo", o === b);
                o.setAttribute("aria-pressed", String(o === b));
            }
            aoMudar(b.dataset[atributo] ?? "");
        });
    }
}

/**
 * Um TAMANHO com − e + (no lugar do deslizante), andando por uma ESCALA de valores (passos finos nos pequenos, grandes nos grandes). `texto` escreve o valor
 * escolhido; `aoMudar` recebe o valor (o chamador converte, se precisar). Devolve o valor inicial.
 */
function controleDeEscala(id: string, escala: readonly number[], inicial: number, texto: (v: number) => string, aoMudar: (v: number) => void): number {
    const caixa = pegar(id);
    const menos = caixa.querySelector<HTMLButtonElement>('[data-passo="-1"]') as HTMLButtonElement;
    const mais = caixa.querySelector<HTMLButtonElement>('[data-passo="1"]') as HTMLButtonElement;
    const valor = caixa.querySelector(".visao-tamanho-valor") as HTMLElement;
    let indice = Math.max(0, escala.indexOf(inicial));
    const mostrar = (): void => {
        valor.textContent = texto(escala[indice]);
        menos.disabled = indice === 0;
        mais.disabled = indice === escala.length - 1;
    };
    const andar = (passo: number): void => {
        indice = Math.min(escala.length - 1, Math.max(0, indice + passo));
        mostrar();
        aoMudar(escala[indice]);
    };
    menos.addEventListener("click", () => andar(-1));
    mais.addEventListener("click", () => andar(1));
    mostrar();
    return escala[indice];
}
const decimal = (v: number): string => String(v).replace(".", ",");
/** O tamanho em CASAS (pincel e coluna): mostra o LADO; quem recebe ganha a METADE (o "raio"). Devolve o raio inicial. */
const controleDeTamanho = (id: string, ladoInicial: number, aoMudar: (raio: number) => void): number =>
    controleDeEscala(id, ESCALA_DO_PINCEL, ladoInicial, (lado) => `${decimal(lado)} ${lado > 1 ? "casas" : "casa"}`, (lado) => aoMudar(lado / 2)) / 2;

export function criarPainelVisao(opcoes: OpcoesPainelVisao): PainelVisao {
    const botoes = [...document.querySelectorAll<HTMLButtonElement>("#visao [data-visao]")];
    let atual: ModoDaVisao | null = null;
    for (const b of botoes) {
        b.addEventListener("click", () => {
            const modo = atual === b.dataset.visao ? null : (b.dataset.visao as ModoDaVisao);
            // Ligar a COLUNA põe o encaixe em LIVRE (pedido do dono, 07/12/2026); dá para trocar para Grade depois.
            if (modo === "coluna") document.querySelector<HTMLButtonElement>('#visao-encaixe [data-grudar="nao"]')?.click();
            opcoes.aoEscolher(modo);
        });
    }

    // O pincel da ÁREA: jeito de pintar, formato e tamanho (começa com 2 casas de lado).
    let formaDaArea: FormaDaVisao = "circulo";
    let alinhamento: AlinhamentoDaArea = "livre";
    let raioDaArea = controleDeTamanho("visao-tamanho-area", 2, (r) => {
        raioDaArea = r;
        avisarPincel();
    });
    // A PRÉVIA do pincel da área (3ª rodada de 09/12/2026): o mesmo desenho da do Fog (ui/previaPincel.ts). Ciano pinta (a cor da área visível no mapa); vermelho apaga.
    const previa = pegar("visao-previa");
    const previaTexto = pegar("visao-previa-texto");
    const desenharPrevia = (): void => {
        const pincel: PincelDaPrevia = {
            largura: raioDaArea * 2,
            altura: raioDaArea * 2,
            forma: formaDaArea,
            porCasa: alinhamento === "casa",
            puxar: alinhamento === "area",
            cor: atual === "area-apagar" ? "#ff7a7a" : "#4dd0e1",
        };
        previa.replaceChildren(desenharPreviaDoPincel(pincel));
        previaTexto.textContent = textoDaPrevia(pincel);
    };
    const avisarPincel = (): void => {
        desenharPrevia();
        opcoes.aoMudarPincelDaArea(raioDaArea, formaDaArea, alinhamento);
    };
    grupoDeEscolha("#visao-alinhamento [data-alinhamento]", "alinhamento", (v) => {
        alinhamento = v as AlinhamentoDaArea;
        // Escolher Livre, Casa ou Puxar já liga o PINTAR, se nem Pintar nem Apagar da área estavam ligados (pedido do dono, 07/12/2026).
        if (atual !== "area-pintar" && atual !== "area-apagar") opcoes.aoEscolher("area-pintar");
        // "Puxar" escolhe o QUADRADO sozinho (pedido do dono, 07/12/2026: salas são retângulos); dá para clicar no círculo depois.
        if (alinhamento === "area" && formaDaArea !== "quadrado") return void document.querySelector<HTMLButtonElement>('#visao-formas-area [data-forma="quadrado"]')?.click();
        avisarPincel();
    });
    grupoDeEscolha("#visao-formas-area [data-forma]", "forma", (v) => {
        formaDaArea = v as FormaDaVisao;
        avisarPincel();
    });
    avisarPincel();

    // A COLUNA: só o tamanho (começa com 1 casa de lado). É SEMPRE REDONDA (pedido do dono, 08/12/2026: saiu a escolha círculo/quadrado; as colunas quadradas
    // que já existem nos mapas continuam valendo).
    const formaDaColuna: FormaDaVisao = "circulo";
    const linhaDaColuna = pegar("visao-linha-coluna");
    let raioDaColuna = controleDeTamanho("visao-tamanho-coluna", 1, (r) => {
        raioDaColuna = r;
        opcoes.aoMudarColuna(raioDaColuna, formaDaColuna);
    });
    opcoes.aoMudarColuna(raioDaColuna, formaDaColuna);

    // A LUZ DO MAPA: o alcance em metros (começa com 12 m, o de uma tocha). Desde a 2ª rodada de 09/12/2026 (pedido do dono) é a MESMA LISTA do botão direito
    // (ui/opcoesDeLuz.ts: vela, tocha, lamparina... do D&D 5.5, e o campo "Outro"); antes eram − e +. Escolher uma luz já liga a ferramenta Luz (se não estava).
    const lugarDasLuzes = pegar("visao-luzes-lista");
    let luzEscolhida = 12;
    const desenharLuzes = (): void => {
        lugarDasLuzes.replaceChildren(
            criarListaDeLuz({
                atual: luzEscolhida,
                luzes: LUZES_DO_AMBIENTE, // (as luzes de CENÁRIO: vela, braseiro, tocha, lamparina, lanterna, fogueira)
                aplicarNoMaisEMenos: true, // (aqui o − e o + já escolhem: só preparam a próxima luz)
                aoEscolher(metros) {
                    if (metros <= 0) return; // (sem "Apagar" aqui: a lista só escolhe o alcance da próxima luz)
                    luzEscolhida = metros;
                    opcoes.aoMudarLuz(metros);
                    desenharLuzes(); // (a escolhida fica marcada)
                    if (atual !== "luz") opcoes.aoEscolher("luz");
                },
            }),
        );
    };
    desenharLuzes();
    opcoes.aoMudarLuz(luzEscolhida);

    // O ENCAIXE das paredes e colunas: Grade ou Livre.
    grupoDeEscolha("#visao-encaixe [data-grudar]", "grudar", (v) => opcoes.aoMudarGrudar(v === "sim"));
    // O JEITO DA LINHA (10/12/2026): Reta ou Curva.
    grupoDeEscolha("#visao-jeito-da-linha [data-curva]", "curva", (v) => opcoes.aoMudarCurva(v === "sim"));

    // Os GRUPOS são uma SANFONA (pedido do dono, 08/12/2026): abrir um fecha os outros. O `name` igual nos <details> já faz isso nos navegadores novos; este
    // ouvinte faz o mesmo nos antigos (e não atrapalha nos novos: lá os outros já estão fechados).
    const grupos = [...document.querySelectorAll<HTMLDetailsElement>("#visao .visao-grupo")];
    for (const g of grupos) g.addEventListener("toggle", () => {
        if (g.open) for (const outro of grupos) if (outro !== g && outro.open) outro.open = false;
    });
    // ABRIR a "Área visível" pelo título já liga o PINTAR no modo LIVRE (4ª rodada de 09/12/2026, pedido do dono: "para facilitar"). Só o clique da pessoa no
    // título conta (o grupo também abre sozinho quando a ferramenta é ligada por outro caminho) e só ao ABRIR (fechar o grupo não muda a ferramenta).
    const tituloDaArea = document.querySelector<HTMLElement>('#visao .visao-grupo:has([data-visao="area-pintar"]) > summary');
    tituloDaArea?.addEventListener("click", () => {
        const grupo = tituloDaArea.parentElement as HTMLDetailsElement;
        if (grupo.open) return; // (o clique vai FECHAR o grupo)
        document.querySelector<HTMLButtonElement>('#visao-alinhamento [data-alinhamento="livre"]')?.click();
        if (atual !== "area-pintar") opcoes.aoEscolher("area-pintar");
    });

    // As DICAS: o "?" mostra e esconde (pedido do dono, 07/12/2026: a dica não fica sempre à vista).
    const ajuda = pegar<HTMLButtonElement>("visao-ajuda");
    const dicas = pegar("visao-dicas");
    // O "?" fica no CABEÇALHO (4ª rodada de 09/12/2026): o clique nele não chega ao cabeçalho (que recolhe o painel); com o painel recolhido, o "?" o abre já com as dicas.
    ajuda.addEventListener("click", (e) => {
        e.stopPropagation();
        const caixa = ajuda.closest(".caixa-pilha");
        if (caixa?.classList.contains("recolhida")) {
            dicas.hidden = false;
            (caixa.querySelector(".cabecalho") as HTMLElement).click(); // (abre o painel pelo caminho de sempre, ui/pilha.ts)
        } else {
            dicas.hidden = !dicas.hidden;
        }
        ajuda.setAttribute("aria-expanded", String(!dicas.hidden));
    });

    // (Os botões Desfazer e Refazer saíram na 3ª rodada de 09/12/2026, pedido do dono: o Ctrl+Z e o Ctrl+Y continuam valendo, ver main.ts.)
    pegar("visao-limpar-paredes").addEventListener("click", () => opcoes.aoLimparParedes("paredes"));
    pegar("visao-limpar-portas").addEventListener("click", () => opcoes.aoLimparParedes("portas"));
    pegar("visao-limpar-janelas").addEventListener("click", () => opcoes.aoLimparParedes("janelas"));
    pegar("visao-limpar-colunas").addEventListener("click", () => opcoes.aoLimparColunas());
    pegar("visao-limpar-luzes").addEventListener("click", () => opcoes.aoLimparLuzes());
    pegar("visao-limpar-area").addEventListener("click", () => opcoes.aoLimparArea());
    pegar("visao-resetar").addEventListener("click", () => opcoes.aoResetarVisao());

    // Os LIMPAR só clicáveis quando há o que limpar (as contas usam o que o mestre recebeu do servidor: estado.paredesDoMapa e estado.focosDeLuz).
    const limpares: [HTMLButtonElement, () => boolean][] = [
        [pegar("visao-limpar-area"), () => estado.paredesDoMapa.area !== null && temAlgoPintado(estado.paredesDoMapa.area)],
        [pegar("visao-limpar-paredes"), () => estado.paredesDoMapa.paredes.some((p) => paredeDoGrupo(p, "paredes"))],
        [pegar("visao-limpar-portas"), () => estado.paredesDoMapa.paredes.some((p) => paredeDoGrupo(p, "portas"))],
        [pegar("visao-limpar-janelas"), () => estado.paredesDoMapa.paredes.some((p) => paredeDoGrupo(p, "janelas"))],
        [pegar("visao-limpar-colunas"), () => estado.paredesDoMapa.colunas.length > 0],
        [pegar("visao-limpar-luzes"), () => estado.focosDeLuz.length > 0],
    ];
    const atualizarLimpar = (): void => {
        for (const [botao, temAlgo] of limpares) botao.disabled = !temAlgo();
    };
    atualizarLimpar();

    return {
        marcar(modo) {
            atual = modo;
            for (const b of botoes) {
                const ligado = b.dataset.visao === modo;
                b.classList.toggle("ativo", ligado);
                b.setAttribute("aria-pressed", String(ligado));
            }
            // O GRUPO da ferramenta ligada (Área visível, Paredes e colunas ou Luzes) fica em destaque (pedido do dono, 08/12/2026; CSS em css/painelVisao.css).
            // (o grupo da ferramenta também ABRE, se estava fechado: ex.: Esc e voltar à ferramenta por outro caminho)
            const grupoEmUso = botoes.find((b) => b.dataset.visao === modo)?.closest<HTMLDetailsElement>(".visao-grupo") ?? null;
            for (const g of document.querySelectorAll<HTMLDetailsElement>("#visao .visao-grupo")) g.classList.toggle("em-uso", g === grupoEmUso);
            if (grupoEmUso) grupoEmUso.open = true;
            linhaDaColuna.hidden = modo !== "coluna"; // (o tamanho da coluna, em casas, só com a Coluna ligada)
            desenharPrevia(); // (a cor da prévia segue Pintar ou Apagar)
        },
        aberto: () => !pegar("visao-alternar").classList.contains("recolhido"),
        atualizarLimpar,
    };
}
