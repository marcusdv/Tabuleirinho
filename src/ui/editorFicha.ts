// =====================================================================
// EDITOR DE FICHA (HTML): a janela onde se ABRE uma ficha (um clique no documento da grade da aba Fichas) para mudar o NOME e o TEXTO (de cada ABA/página; ver o item das abas abaixo).
//
//   - É uma janela FLUTUANTE e ARRASTÁVEL (por qualquer parte neutra: o título, o fundo, os rótulos...), e NÃO escurece o fundo nem bloqueia o resto da tela: dá para ver e usar o
//     chat, os dados e o tabuleiro com a ficha aberta (ver as rolagens). Por isso as teclas Esc e Ctrl+S só valem com o foco DENTRO da janela
//     (com o foco no chat, o Esc é do chat). A preferência de OCULTAR a tela de rolagens vale para TODAS as fichas (há uma só janela e a
//     escolha fica guardada no navegador). A posição fica guardada enquanto a página estiver aberta: ao reabrir, volta ao mesmo lugar.
//   - "Salvar" (ou Ctrl+S) grava por cima do arquivo e sobe a VERSÃO. O botão só vale quando algo mudou.
//   - Fechar (botão ou Esc) com alterações não salvas pergunta antes, na caixa de confirmar do jogo.
//   - CONFLITO: se outra pessoa salvou a ficha depois de você abri-la, o servidor recusa o seu salvamento (para não apagar o trabalho
//     dela). Aparece um aviso com a versão nova e um botão para carregá-la; o que você escreveu fica na tela até você decidir, e dá para
//     copiá-lo antes. Se você não tinha mudado nada, a tela se atualiza sozinha.
//   - EXCLUÍDA: se outra pessoa excluiu a ficha com ela aberta, a janela fecha sozinha (sem alterações) ou avisa e guarda o que você
//     escreveu para você copiar (com alterações).
//   - TEXTO COLORIDO: o campo tem por cima uma camada que mostra o mesmo texto com cores (variáveis, NOME da rolagem entre parênteses e
//     fórmula entre colchetes) e sublinhado vermelho onde há erro. O NOME da rolagem é a "palavra" com função: ao passar o mouse mostra a
//     fórmula já calculada, e ao clicar destaca a rolagem na lista lateral.
//   - TAMANHO: os botões A− e A+ do alto mudam a letra do texto (10 a 28 px, padrão 15) e a alça do canto inferior direito muda o tamanho da janela
//     (mínimo 520 × 360); as duas escolhas ficam no navegador (localStorage) e valem para todas as fichas.
//   - ROLAR: clicar no NOME de uma rolagem (no texto) ou no item dela na lista rola: o servidor sorteia e o resultado aparece no chat, com o
//     nome da rolagem. Rola a ficha SALVA (com mudanças não salvas, a janela pede para salvar antes, senão rolaria algo diferente do que se vê).
//   - BOTÕES NO ALTO: "Ocultar rolagens" esconde (ou mostra de novo) o painel lateral das rolagens, e o ✕ fecha a
//     ficha (igual ao Esc: com alterações não salvas pergunta antes). Sem o painel, o texto ocupa a largura
//     toda. A escolha fica guardada no navegador (localStorage) para as próximas vezes.
//   - ABAS (PÁGINAS): uma ficha tem de 1 a 6 abas, todas no MESMO arquivo. Uma linha de abas fica embaixo do nome: clicar abre a página, o "+" cria
//     uma nova, o DUPLO clique renomeia e o CLIQUE DIREITO abre o menu "Renomear página / Excluir página". Cada aba tem o seu texto e as suas ROLAGENS, mas as VARIÁVEIS valem para a ficha inteira (as
//     das outras abas aparecem esmaecidas na lista). O limite de caracteres é a SOMA de todas as abas. As abas são parte do rascunho: só valem ao Salvar.
//   - PAINEL LATERAL: em cima, a tela de rolagens (lê o texto enquanto você escreve, com formulas.ts): as VARIÁVEIS ("FOR:: 16" -> FOR = 16) e
//     as ROLAGENS ("(Ataque)[1d20 + FOR]" -> nome e fórmula já com os valores), com os erros. (As instruções de uso NÃO ficam mais nesta janela: estão na janela "Instruções" da aba Fichas da bolsa.)
//
// Este módulo só cuida da janela: salvar de verdade é com quem o criou (`aoSalvar`: no modo local grava na memória; online manda o
// pedido ao servidor e a resposta volta por `fichaMudou`, `conflito` e `recusada`). A marcação e o CSS ficam no index.html
// (ids "editor-ficha-*").
// =====================================================================

import { abrirMenuDeRolagem, fecharMenuDeRolagem, type ItemExtraDoMenuDeRolagem, type OpcaoDoLado } from "./menuRolagem";
import { coresDoMenu } from "./seletorDeCor";
import { pintarDisco } from "./aparenciaToken";
import { CORES_CARTAO, DURACAO_CARTAO_MS, GRUPOS_DE_CURA, GRUPOS_DE_DANO, TIPOS_DE_CURA, TIPOS_DE_DANO, MAX_ABAS_FICHA, MAX_ICONES_TOKENS_NA_FICHA, MAX_CARACTERES_NOME_ABA_FICHA, MAX_CARACTERES_NOME_FICHA, MAX_CARACTERES_TEXTO_FICHA, MAX_FICHAS_FIXADAS, TEMPO_TOAST_FICHA_ERRO_MS, TEMPO_TOAST_FICHA_MS } from "../config";
import { limitar } from "../coordenadas";
import {
    abasIguais,
    modelosDaFicha,
    nomePadraoDaAba,
    podeEditarFicha,
    normalizarAbas,
    normalizarNomeAba,
    normalizarNomeFicha,
    tamanhoDoTextoDasAbas,
    type AbaFicha,
    type Ficha,
    type MudancasFicha,
    type ResultadoEdicaoFicha,
    type Token,
    valoresAtuaisDaFicha,
} from "../estado";
import { analisarAbas, calcularConta, trechosDoTexto, type AnaliseDaFicha, type CartaoFicha, type EfeitoDeRolagem, type ExpressaoDoCartao, type Resultado, type RolagemFicha, type VariavelFicha } from "../formulas";
import { ehLinhaDeVariavel, formatarTexto, lerPedacos } from "../formatacao";
import { formaDoDado } from "./formaDado";

export interface OpcoesEditorFicha {
    /**
     * Salvar. `versao` é a que a janela tem agora (a do servidor, quando a pessoa abriu ou salvou pela última vez). Modo local: devolve
     * o resultado na hora. Online: o pedido vai ao servidor e devolve "enviada"; a resposta chega depois (`fichaMudou`, `conflito`,
     * `recusada`).
     */
    aoSalvar(id: number, versao: number, mudancas: Required<MudancasFicha>): ResultadoEdicaoFicha | "enviada";
    /**
     * A pessoa clicou no NOME de um CARTÃO (no texto): usar o cartão de posição `indice` da ABA `aba` da ficha `id` (na versão `versao`, a SALVA). Como `aoRolar`: devolve uma mensagem de erro para
     * mostrar na janela, ou null se deu certo (o cartão aparece no chat; online, um erro do servidor volta depois por `recusada`).
     */
    aoUsarCartao(id: number, versao: number, aba: number, indice: number, token: number | null, secreta?: boolean): string | null;
    /** A pessoa quer excluir uma aba que tem texto: pergunta se pode. Devolve true se sim. */
    confirmarExcluirAba(nome: string): Promise<boolean>;
    /** Há alterações não salvas e a pessoa quer fechar: pergunta se pode descartá-las. Devolve true se sim. */
    confirmarDescarte(podeSalvar: boolean, paraTrocar?: boolean): Promise<"descartar" | "salvar" | "cancelar">;
    // (`paraTrocar`: a pergunta é porque outra ficha vai ocupar esta janela, e não porque a janela vai fechar: o texto da caixa muda)
    /**
     * A pessoa clicou numa ROLAGEM (o nome no texto, ou o item da lista): rolar a rolagem de posição `indice` da ABA `aba` da ficha `id`, na versão
     * `versao` (a SALVA: o servidor é quem sabe o texto e sorteia). Devolve uma mensagem de erro para mostrar na janela, ou null se deu certo (o
     * resultado aparece no chat; online, um erro do servidor volta depois por `recusada`). `secreta` = MODO MESTRE (escolhido no clique direito): só o(s) mestre(s) e quem rolou veem.
     */
    aoRolar(id: number, versao: number, aba: number, indice: number, token: number | null, secreta?: boolean, cartao?: number): string | null; // (`cartao`: `indice` é uma rolagem de DENTRO desse cartão)
    /** ACESSO RÁPIDO (06/12/2026): esta rolagem (ficha, página, nome) já está lá? */
    estaNoAcessoRapido(ficha: number, aba: number, nome: string, cartao?: boolean): boolean;
    /** Põe (`colocar`) ou tira a rolagem do acesso rápido (pelo clique direito nela). */
    aoAlternarAcessoRapido(item: { ficha: number; aba: number; indice: number; nome: string; token: number | null; cartao?: boolean }, colocar: boolean): void;
    /**
     * A pessoa mudou o valor ATUAL de uma variável que muda (−, + ou o número digitado): SOMAR `delta` ao valor da variável `nome` da ficha `id`. Quem recebe aplica (o servidor
     * limita ao intervalo, grava e avisa todos; no modo local, aplica aqui mesmo) e depois chama `valoresMudaram`, que refaz o painel. Nada disto edita o texto nem sobe a versão.
     */
    aoAjustarValor(id: number, nome: string, delta: number): void;
    /** As fichas abertas mudaram (abriu, trocou ou fechou uma janela): a lista dos ids das que estão abertas agora. A bolsa usa isto para destacar o nome delas. */
    aoMudarAbertas(ids: number[]): void;
    /** Tentou FECHAR (✕ ou "Fechar") uma ficha FIXADA: ela não fecha; quem chama mostra o aviso na tela (pedido do dono, 08/12/2026). */
    avisar(texto: string): void;
}

/** O que cada JANELA recebe: tudo o que o editor recebe, menos o aviso das fichas abertas (quem junta as janelas é o gerente). */
type OpcoesJanela = Omit<OpcoesEditorFicha, "aoMudarAbertas">;
/** O que recebe um TIPO de dano ou de cura pelo clique direito: uma rolagem solta ou uma [expressão] de dentro de um cartão (`chave` = qual troca ela é, na fila de trocas). */
interface AlvoDoTipo {
    ler(): RolagemFicha | ExpressaoDoCartao | undefined;
    chave: string;
}

export interface EditorFicha {
    /**
     * Abre a ficha: na janela que JÁ a mostra (traz para a frente, sem descartar o que está escrito), senão na janela solta (não fixada), senão numa janela nova (as FIXADAS ficam como estão).
     * `token` = o token pelo qual ela foi aberta (duplo clique): as rolagens saem com o ícone dele; sem token (aba Fichas da bolsa), vale o ícone padrão.
     */
    abrir(ficha: Ficha, token?: Token | null): void;
    /** Os ids das fichas que estão abertas (uma por janela aberta). */
    readonly idsAbertos: number[];
    /**
     * Reabre as fichas que estavam FIXADAS da última vez (no lugar e no tamanho em que estavam). `buscar` devolve a ficha de um id (ou undefined se não existe mais). Só age na primeira vez
     * que é chamado: o main chama quando as fichas da mesa chegam.
     */
    restaurarFixadas(buscar: (id: number) => Ficha | undefined): void;
    /** Uma ficha mudou (salva por esta pessoa, por outra, ou a mesa foi recarregada): se é a que está aberta, a janela acompanha. */
    fichaMudou(ficha: Ficha): void;
    /** Os valores atuais das variáveis que mudam de uma ficha mudaram (por esta pessoa, por outra ou por uma ação Dano/Cura): se é a ficha aberta, o painel se refaz. */
    valoresMudaram(id: number): void;
    /** O servidor recusou o salvamento por conflito: esta é a versão ATUAL da ficha. */
    conflito(ficha: Ficha): void;
    /** A ficha foi EXCLUÍDA (por esta pessoa ou por outra): se é a que está aberta, a janela fecha ou avisa. */
    fichaExcluida(id: number): void;
    /** O servidor recusou por outro motivo (ou a conexão caiu): mostra o motivo e libera o botão Salvar. */
    recusada(motivo: string): void;
    /** Os TOKENS mudaram (criado, excluído, ligado ou desligado de uma ficha, imagem ou cor nova): as janelas refazem a fileira de ícones dos tokens da ficha, ao lado do nome. */
    tokensMudaram(): void;
    /** O PAPEL desta pessoa mudou (chegou do servidor que ela é mestre, ou deixou de ser): as janelas abertas conferem de novo se ela pode EDITAR ou só ler. */
    papelMudou(): void;
}

/** Onde uma janela FIXADA estava (guardado no navegador para ela voltar igual depois de recarregar). */
interface GeometriaFicha {
    x: number;
    y: number;
    largura: number;
    altura: number;
    minimizada: boolean;
}

/** Uma janela de ficha (o editor guarda várias: as fixadas e mais uma solta). Cada uma tem a sua ficha, o seu rascunho e a sua posição. */
interface JanelaFicha {
    readonly raiz: HTMLElement;
    /** Abre a janela com esta ficha (ver `EditorFicha.abrir`). `semFoco`: não leva o foco para a janela (usado ao restaurar as fixadas depois de recarregar). */
    abrir(ficha: Ficha, token?: Token | null, semFoco?: boolean): void;
    readonly idAberto: number | null;
    readonly aberta: boolean;
    readonly fixada: boolean;
    definirFixada(valor: boolean, avisar?: boolean): void;
    /** Põe OUTRA ficha nesta janela (a solta). Se há alterações não salvas, pergunta antes: descartar, salvar e abrir, ou cancelar (e a janela continua como estava). */
    trocarPara(ficha: Ficha, token?: Token | null): Promise<void>;
    geometria(): GeometriaFicha;
    aplicarGeometria(g: GeometriaFicha): void;
    fichaMudou: EditorFicha["fichaMudou"];
    valoresMudaram: EditorFicha["valoresMudaram"];
    conflito: EditorFicha["conflito"];
    fichaExcluida: EditorFicha["fichaExcluida"];
    recusada: EditorFicha["recusada"];
    tokensMudaram: EditorFicha["tokensMudaram"];
    papelMudou: EditorFicha["papelMudou"];
}

/** O que o GERENTE dá a cada janela para ela avisar o que acontece (e perguntar o que só ele sabe). */
interface GanchoJanela {
    /** Esta janela abriu, trocou de ficha ou fechou. */
    aoMudarAberta(): void;
    /** Esta janela FIXADA mudou (fixou, desafixou, mudou de lugar ou tamanho, minimizou ou fechou): o gerente guarda o conjunto das fixadas. */
    aoMudarFixacao(): void;
    /** A pessoa pegou nesta janela: ela vai para a frente das outras. */
    aoAtivar(): void;
    /** Quantos pixels a mais (na diagonal) esta janela ganha na primeira posição, para as janelas não nascerem coladas uma na outra. */
    deslocamento(): number;
    /** Quantas janelas estão fixadas agora (para respeitar o limite). */
    quantasFixadas(): number;
}

let instanciasCriadas = 0; // (conta as janelas criadas: cada uma tem um número, para o menu das abas saber de quem ele é)

function criarJanelaFicha(raiz: HTMLElement, opcoes: OpcoesJanela, gancho: GanchoJanela): JanelaFicha {
    const minhaInstancia = ++instanciasCriadas;
    const telaPequena = window.matchMedia("(max-width: 700px)"); // CELULAR: a ficha ocupa a tela toda (ver o fim de editorFicha.css) e não minimiza nem fixa
    // (cada janela é uma CÓPIA do mesmo HTML, com os mesmos ids: por isso se procura DENTRO da raiz desta janela, e não no documento)
    const pegar = <T extends HTMLElement>(id: string): T => raiz.querySelector<T>(`#${id}`) as T;
    const janela = raiz;
    const painel = pegar("editor-ficha-painel");
    painel.tabIndex = -1; // (a janela pode receber o foco: ao abrir por um token o foco fica nela, e não no campo de texto)
    const campoNome = pegar<HTMLInputElement>("editor-ficha-nome");
    const campoTexto = pegar<HTMLTextAreaElement>("editor-ficha-texto");
    const avisoUnica = pegar("editor-ficha-aviso-unica"); // o aviso VERMELHO: ficha única com vários tokens ligados
    const fileiraDeTokens = pegar("editor-ficha-tokens"); // os ÍCONES dos tokens ligados a esta ficha, à esquerda do nome (some se não há nenhum)
    const aviso = pegar("editor-ficha-aviso");
    const caixaConflito = pegar("editor-ficha-conflito");
    const textoConflito = pegar("editor-ficha-conflito-texto");
    const botaoRecarregar = pegar<HTMLButtonElement>("editor-ficha-recarregar");
    const botaoFechar = pegar<HTMLButtonElement>("editor-ficha-fechar");
    const botaoSalvar = pegar<HTMLButtonElement>("editor-ficha-salvar");
    const botaoMinimizar = pegar<HTMLButtonElement>("editor-ficha-minimizar");
    const miniNome = pegar("editor-ficha-mini-nome");
    const listaVariaveis = pegar("editor-ficha-variaveis");
    const listaRolagens = pegar("editor-ficha-rolagens");
    const listaMudam = pegar("editor-ficha-mudam");
    const semMudam = pegar("editor-ficha-sem-mudam");
    const semVariaveis = pegar("editor-ficha-sem-variaveis");
    const semRolagens = pegar("editor-ficha-sem-rolagens");
    const botaoX = pegar<HTMLButtonElement>("editor-ficha-x");
    const alcaRedimensionar = pegar("editor-ficha-redimensionar");
    const camadaCores = pegar("editor-ficha-cores");
    const listaAbas = pegar("editor-ficha-abas-lista");
    const botaoNovaAba = pegar<HTMLButtonElement>("editor-ficha-aba-nova");
    // (o menu das abas NÃO fica dentro da janela: é UM só, no documento, para todas as janelas; o "dono" dele diz de qual janela é o clique)
    const menuAba = document.getElementById("menu-aba") as HTMLElement;
    const menuAbaRenomear = document.getElementById("menu-aba-renomear") as HTMLButtonElement;
    const menuAbaExcluir = document.getElementById("menu-aba-excluir") as HTMLButtonElement;
    const botaoVer = pegar<HTMLButtonElement>("editor-ficha-ver");
    const previa = pegar("editor-ficha-previa");
    const barraDeRolagem = pegar("editor-ficha-barra");
    const polegarDaBarra = pegar("editor-ficha-barra-polegar");

    // A BARRA DE ROLAGEM PRÓPRIA do texto (e da leitura). A nativa ficava DENTRO do campo, e o ponteiro virava o de texto sobre ela; esta fica numa faixa à direita,
    // FORA do texto, com ponteiro de seta. Acompanha o que está à vista (o campo, ou a leitura quando ela está ligada).
    const elementoQueRola = (): HTMLElement => (previa.hidden ? campoTexto : previa);
    function atualizarBarraDeRolagem(): void {
        const alvo = elementoQueRola();
        const excesso = alvo.scrollHeight - alvo.clientHeight;
        barraDeRolagem.hidden = excesso <= 1; // (cabe tudo: sem barra)
        if (barraDeRolagem.hidden) return;
        const trilha = barraDeRolagem.clientHeight;
        const altura = Math.max(24, (trilha * alvo.clientHeight) / alvo.scrollHeight); // (proporcional ao que está à vista)
        polegarDaBarra.style.height = `${altura}px`;
        polegarDaBarra.style.transform = `translateY(${((trilha - altura) * alvo.scrollTop) / excesso}px)`;
    }
    /** Depois de mudar o texto, a janela ou a letra: o layout só está pronto no próximo quadro. */
    const agendarBarraDeRolagem = (): void => void requestAnimationFrame(atualizarBarraDeRolagem);

    campoNome.maxLength = MAX_CARACTERES_NOME_FICHA; // o navegador corta ao digitar/colar (a regra também vale no servidor)
    campoTexto.maxLength = MAX_CARACTERES_TEXTO_FICHA;

    let base: Ficha | null = null; // a ficha como o servidor a tem (a última que esta janela conhece): nome, abas e VERSÃO
    let rascunho: AbaFicha[] = []; // as abas como estão na janela agora (com o que a pessoa escreveu e renomeou, ainda não salvo)
    let abaAtual = 0; // qual aba está aberta no campo de texto
    let salvando = false; // online: o pedido foi ao servidor e a resposta ainda não chegou
    let enviado: Required<MudancasFicha> | null = null; // o que foi mandado no salvamento em andamento
    let maisNova: Ficha | null = null; // uma versão mais nova que a minha (alguém salvou): enquanto existir, salvar fica bloqueado
    let excluida = false; // alguém excluiu a ficha com ela aberta: não dá mais para salvar
    let ultimaAnalise: AnaliseDaFicha | null = null; // o que o texto define agora (variáveis e rolagens): as rolagens clicáveis vêm daqui
    let aguardandoRolagem = false; // um pedido de rolagem acabou de ir ao servidor: um erro que ele devolva é desta rolagem
    let lugar: { x: number; y: number } | null = null; // onde a janela está (canto superior esquerdo, em pixels da tela); null = ainda não foi aberta
    let fixada = false; // FIXADA: não fecha ao abrir outra ficha, o Esc só a minimiza, e ela lembra o lugar e o tamanho (ver `definirFixada`)

    // --- Recolher/abrir cada CAIXA do painel lateral (variáveis da ficha, variáveis de recursos e rolagens desta página): cada escolha fica guardada no navegador ---

    function lerPreferencia(chave: string): boolean {
        try {
            return localStorage.getItem(chave) === "1";
        } catch {
            return false; // (sem armazenamento, ex.: janela privada: vale só enquanto a página estiver aberta)
        }
    }
    function guardarPreferencia(chave: string, valor: boolean): void {
        try {
            localStorage.setItem(chave, valor ? "1" : "0");
        } catch {
            /* sem armazenamento: tudo bem */
        }
    }
    // Cada caixa tem `data-secao` no index.html e um botão (o título) que a recolhe: o CSS esconde tudo que não é o título quando a caixa tem a classe "recolhida".
    for (const caixa of Array.from(raiz.querySelectorAll<HTMLElement>("#editor-ficha-lateral [data-secao]"))) {
        const botao = caixa.querySelector<HTMLButtonElement>(".secao-botao");
        if (!botao) continue;
        const chave = `tabuleirinho.ficha.recolher.${caixa.dataset.secao}`;
        const aplicar = (recolhida: boolean): void => {
            caixa.classList.toggle("recolhida", recolhida);
            botao.setAttribute("aria-expanded", String(!recolhida));
        };
        aplicar(lerPreferencia(chave));
        botao.addEventListener("click", () => {
            const recolhida = !caixa.classList.contains("recolhida");
            aplicar(recolhida);
            guardarPreferencia(chave, recolhida);
        });
    }

    // --- Tamanho da JANELA (alça do canto): fica guardado no navegador e vale para todas as fichas. (A letra tem tamanho FIXO: os botões A− e A+ saíram em 06/12/2026, pedido do dono.) ---

    const CHAVE_TAMANHO = "tabuleirinho.ficha.tamanho"; // "largura,altura" em pixels
    const LARGURA_MIN_JANELA = 520; // (o mesmo do min-width do CSS)
    const ALTURA_MIN_JANELA = 360;

    function lerTexto(chave: string): string | null {
        try {
            return localStorage.getItem(chave);
        } catch {
            return null; // sem armazenamento: vale só enquanto a página estiver aberta
        }
    }
    function guardarTexto(chave: string, valor: string): void {
        try {
            localStorage.setItem(chave, valor);
        } catch {
            /* sem armazenamento: tudo bem */
        }
    }

    /** Dá à janela este tamanho, sem deixar ficar menor que o mínimo nem passar da borda da tela (a partir de onde ela está). */
    function dimensionar(largura: number, altura: number): void {
        const maxLargura = Math.max(LARGURA_MIN_JANELA, window.innerWidth - Math.max(painel.offsetLeft, 0) - 8);
        const maxAltura = Math.max(ALTURA_MIN_JANELA, window.innerHeight - Math.max(painel.offsetTop, 0) - 8);
        // (variáveis CSS, e não `style.width`: um estilo inline venceria até o modo minimizado e o celular, que antes precisavam de !important)
        painel.style.setProperty("--ficha-largura", `${limitar(largura, LARGURA_MIN_JANELA, maxLargura)}px`);
        painel.style.setProperty("--ficha-altura", `${limitar(altura, ALTURA_MIN_JANELA, maxAltura)}px`);
    }
    function aplicarTamanhoGuardado(): void {
        const partes = (lerTexto(CHAVE_TAMANHO) ?? "").split(",").map(Number);
        if (partes.length === 2 && partes.every((n) => Number.isFinite(n) && n > 0)) dimensionar(partes[0], partes[1]);
    }

    let redimensionando: { x: number; y: number; largura: number; altura: number } | null = null;
    alcaRedimensionar.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.stopPropagation(); // (o painel inteiro arrasta a janela: aqui é a alça, que só muda o tamanho)
        e.preventDefault();
        redimensionando = { x: e.clientX, y: e.clientY, largura: painel.offsetWidth, altura: painel.offsetHeight };
        alcaRedimensionar.setPointerCapture(e.pointerId);
    });
    alcaRedimensionar.addEventListener("mousedown", (e) => e.preventDefault()); // não tira o foco do campo de texto
    alcaRedimensionar.addEventListener("pointermove", (e) => {
        if (!redimensionando) return;
        dimensionar(redimensionando.largura + e.clientX - redimensionando.x, redimensionando.altura + e.clientY - redimensionando.y);
    });
    const terminouRedimensionar = (): void => {
        if (!redimensionando) return;
        redimensionando = null;
        // Uma FIXADA lembra o seu próprio tamanho (o gerente guarda); a solta guarda o tamanho que vale para as próximas fichas.
        if (fixada) gancho.aoMudarFixacao();
        else guardarTexto(CHAVE_TAMANHO, `${painel.offsetWidth},${painel.offsetHeight}`);
    };
    alcaRedimensionar.addEventListener("pointerup", terminouRedimensionar);
    alcaRedimensionar.addEventListener("pointercancel", terminouRedimensionar);

    // --- A janela é ARRASTÁVEL por qualquer parte NEUTRA dela (não só pela barra do título) ---

    /** Põe a janela em (x, y), sem deixar a barra do título sair da tela (sempre sobra um pedaço para agarrar e arrastar de volta). */
    function posicionar(x: number, y: number): void {
        const pedacoVisivel = 80; // px da janela que sempre ficam à vista nas laterais
        // A BARRINHA (minimizada) BATE NAS PAREDES: as quatro bordas da tela a seguram, e ela fica sempre INTEIRA à vista (não atravessa nenhuma). A janela grande continua podendo sair um pouco pelos lados.
        const barrinha = painel.classList.contains("minimizada");
        const nova = barrinha
            ? {
                  x: limitar(x, 0, Math.max(0, window.innerWidth - painel.offsetWidth)),
                  y: limitar(y, 0, Math.max(0, window.innerHeight - painel.offsetHeight)),
              }
            : {
                  x: limitar(x, pedacoVisivel - painel.offsetWidth, window.innerWidth - pedacoVisivel),
                  y: limitar(y, 0, window.innerHeight - 44), // 44 px: a altura da barra do título (e um respiro)
              };
        lugar = nova;
        painel.style.setProperty("--ficha-x", `${nova.x}px`); // (variáveis CSS: ver `dimensionar`)
        painel.style.setProperty("--ficha-y", `${nova.y}px`);
    }

    /**
     * MINIMIZAR a ficha: a janela vira uma barrinha (o nome, o botão de restaurar e o ✕) que dá para arrastar pela tela, e o resto fica escondido (o texto não se perde: é só CSS). O botão
     * vira "▢" (restaurar). Abrir uma ficha (ou fechar) sempre restaura. Só reposiciona com a janela VISÍVEL (escondida ela mede 0 px de largura).
     */
    /**
     * MINIMIZAR a ficha: a janela vira uma barrinha (o nome, o botão de restaurar e o ✕) que dá para arrastar pela tela, e o resto fica escondido (o texto não se perde: é só CSS). O botão
     * vira "▢" (restaurar). Abrir uma ficha (ou fechar) sempre restaura. Só reposiciona com a janela VISÍVEL (escondida ela mede 0 px de largura).
     */
    function definirMinimizada(minimizada: boolean): void {
        if (minimizada && telaPequena.matches) return; // (no celular a ficha é a tela toda: não há barrinha)
        painel.classList.toggle("minimizada", minimizada);
        botaoMinimizar.textContent = minimizada ? "▢" : "–";
        botaoMinimizar.title = minimizada ? "Restaurar a ficha" : "Minimizar a ficha: ela vira uma barrinha que dá para arrastar pela tela";
        botaoMinimizar.setAttribute("aria-label", minimizada ? "Restaurar a ficha" : "Minimizar a ficha");
        if (minimizada) miniNome.textContent = campoNome.value.trim() || "Ficha";
        if (!janela.hidden) {
            if (!minimizada && lugar) {
                // Restaurando: a janela GRANDE volta a caber na tela (a barrinha pode ter ficado num canto, até parcialmente fora dela, e a janela inteira não pode herdar isso).
                posicionar(limitar(lugar.x, 0, Math.max(0, window.innerWidth - painel.offsetWidth)), limitar(lugar.y, 0, Math.max(0, window.innerHeight - painel.offsetHeight)));
            } else colocarNaTela(); // (a barrinha nunca sai da tela por inteiro: sempre sobra um pedaço para agarrar)
            agendarBarraDeRolagem();
        }
        if (fixada) gancho.aoMudarFixacao(); // (uma fixada lembra se estava minimizada)
    }
    botaoMinimizar.addEventListener("click", () => definirMinimizada(!painel.classList.contains("minimizada")));

    /** Ao abrir: volta ao último lugar; na primeira vez, centraliza na área livre à ESQUERDA da coluna do chat/bolsa e encosta no topo (a coluna da direita fica livre). */
    function colocarNaTela(): void {
        if (lugar) posicionar(lugar.x, lugar.y);
        else {
            const coluna = document.getElementById("chat");
            const limiteDireito = coluna && coluna.offsetWidth > 0 ? coluna.getBoundingClientRect().left : window.innerWidth;
            const desloca = gancho.deslocamento(); // (as janelas seguintes nascem um pouco mais abaixo e à direita: dá para ver que há mais de uma)
            posicionar(Math.max(8, (limiteDireito - painel.offsetWidth) / 2) + desloca, 16 + desloca);
        }
    }

    /**
     * É uma parte NEUTRA da janela (o fundo, as bordas e folgas, o título, os rótulos, o contador, os itens das listas...)? Agarrar e arrastar
     * por ela move a janela. NÃO são neutros: os controles (botões, campos e o texto da ficha), o texto que a pessoa pode querer SELECIONAR
     * e copiar (os parágrafos e os exemplos das dicas) e a barra de rolagem das áreas que rolam (que rola, e não arrasta).
     */
    function ehParteNeutra(e: MouseEvent): boolean {
        const alvo = e.target;
        if (!(alvo instanceof HTMLElement)) return false;
        if (alvo.closest("button, input, textarea, select, a, p, pre, code, li[data-rolagem], #editor-ficha-cores, #editor-ficha-previa, #editor-ficha-barra, #editor-ficha-redimensionar, #editor-ficha-divisoria")) return false;
        // Numa área que rola, o clique na própria barra de rolagem (à direita ou embaixo do conteúdo) é para rolar.
        const naBarraVertical = alvo.scrollHeight > alvo.clientHeight && e.offsetX >= alvo.clientWidth;
        const naBarraHorizontal = alvo.scrollWidth > alvo.clientWidth && e.offsetY >= alvo.clientHeight;
        return !naBarraVertical && !naBarraHorizontal;
    }

    /**
     * Clicar numa parte NEUTRA da janela (fora do campo do valor de um recurso) APLICA a conta que está nele. Neutra = o clique cancela o padrão do navegador (para a janela arrastar e para o
     * foco não sair do texto), então o campo não perderia o foco sozinho: tira-se o foco dele aqui (o "blur" do campo aplica) e o foco vai para a JANELA (o Esc e o Ctrl+S continuam valendo).
     */
    function aplicarCampoDoRecursoAberto(): void {
        const ativo = document.activeElement;
        if (ativo instanceof HTMLInputElement && ativo.classList.contains("campo-muda")) {
            ativo.blur();
            painel.focus({ preventScroll: true });
        }
    }

    let arrasto: { dx: number; dy: number } | null = null; // quanto o mouse estava longe do canto da janela ao agarrar
    // Pegar em QUALQUER ponto da janela (fase de captura, antes de tudo) a traz para a frente das outras e leva o foco para ela: com várias janelas, é o foco que decide quem recebe o Esc e o Ctrl+S.
    painel.addEventListener(
        "pointerdown",
        () => {
            gancho.aoAtivar();
            if (!painel.contains(document.activeElement)) painel.focus({ preventScroll: true });
        },
        true,
    );
    painel.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || !ehParteNeutra(e)) return;
        aplicarCampoDoRecursoAberto();
        arrasto = { dx: e.clientX - painel.offsetLeft, dy: e.clientY - painel.offsetTop };
        painel.setPointerCapture(e.pointerId); // o arrasto continua mesmo se o mouse sair da janela
        painel.classList.add("arrastando");
        e.preventDefault(); // sem selecionar texto durante o arrasto
    });
    // Sem isto, apertar numa parte neutra tiraria o foco do campo de texto (e o Esc e o Ctrl+S, que só valem com o foco na janela, parariam).
    painel.addEventListener("mousedown", (e) => {
        if (!ehParteNeutra(e)) return;
        e.preventDefault();
        aplicarCampoDoRecursoAberto(); // (se o navegador mandar o mousedown mesmo com o pointerdown cancelado)
    });
    painel.addEventListener("pointermove", (e) => {
        if (arrasto) posicionar(e.clientX - arrasto.dx, e.clientY - arrasto.dy);
    });
    const soltou = (): void => {
        const arrastou = arrasto !== null;
        arrasto = null;
        painel.classList.remove("arrastando");
        if (arrastou && fixada) gancho.aoMudarFixacao(); // (uma fixada lembra onde foi deixada)
    };
    painel.addEventListener("pointerup", soltou);
    painel.addEventListener("pointercancel", soltou);
    // DUPLO CLIQUE na barra de cima: minimiza a ficha; e, com ela minimizada, expande de novo. (O arrasto captura o mouse no painel, então o evento chega nele: vale a POSIÇÃO do clique, dentro da
    // barra e fora de botões e campos.)
    const topo = pegar("editor-ficha-topo");
    painel.addEventListener("dblclick", (e) => {
        const barra = topo.getBoundingClientRect();
        if (e.clientX < barra.left || e.clientX > barra.right || e.clientY < barra.top || e.clientY > barra.bottom) return;
        if (e.target instanceof Element && e.target.closest("button, input, textarea")) return;
        definirMinimizada(!painel.classList.contains("minimizada"));
    });
    window.addEventListener("resize", () => {
        if (janela.hidden || !lugar) return;
        if (window.innerWidth <= 700) return; // (no tamanho de CELULAR a ficha ocupa a tela toda pelo CSS: não aperta o tamanho do desktop, que volta intacto quando a janela alarga)
        dimensionar(painel.offsetWidth, painel.offsetHeight); // a janela da página mudou de tamanho: a ficha não pode passar da borda
        posicionar(lugar.x, lugar.y); // e é puxada de volta para dentro
    });

    /** Há alterações não salvas? (Compara com a limpeza que o servidor faz: espaços repetidos no nome não contam como mudança.) */
    function sujo(): boolean {
        if (!base) return false;
        const abas = normalizarAbas(rascunho);
        return normalizarNomeFicha(base.id, campoNome.value) !== base.nome || abas === null || !abasIguais(abas, base.abas);
    }

    /**
     * O LIMITE DE CARACTERES ALCANÇADO (06/12/2026, pedido do dono: o contador "N/25000" do rodapé saiu): quando o texto chega ao limite, o aviso do rodapé diz isso em vermelho.
     * Dois momentos: ao TENTAR escrever com o campo já cheio (o navegador não deixa entrar nada, e sem o aviso a pessoa não saberia por quê) e quando uma colagem é CORTADA no limite.
     */
    function avisarLimiteDeTexto(): void {
        mostrarAviso(`Limite de ${MAX_CARACTERES_TEXTO_FICHA.toLocaleString("pt-BR")} caracteres alcançado (somando todas as páginas da ficha).`, true);
    }
    campoTexto.addEventListener("beforeinput", (e) => {
        if (!e.inputType.startsWith("insert")) return; // (apagar sempre pode)
        const semSelecao = campoTexto.selectionStart === campoTexto.selectionEnd;
        if (semSelecao && campoTexto.value.length >= campoTexto.maxLength) avisarLimiteDeTexto();
    });
    campoTexto.addEventListener("input", () => {
        if (campoTexto.value.length >= campoTexto.maxLength) avisarLimiteDeTexto();
    });

    /** O limite de caracteres é a SOMA das abas: o campo desta aba só aceita o que sobra depois dos textos das outras. */
    function ajustarLimiteDoCampo(): void {
        const dasOutras = tamanhoDoTextoDasAbas(rascunho) - (rascunho[abaAtual]?.texto.length ?? 0);
        campoTexto.maxLength = Math.max(0, MAX_CARACTERES_TEXTO_FICHA - dasOutras);
    }

    function atualizarTela(): void {
        if (!base) return;
        painel.dataset.versao = String(base.versao); // (não aparece na tela: só serve para os testes conferirem em que versão o editor está)
        botaoNovaAba.disabled = rascunho.length >= MAX_ABAS_FICHA;
        botaoNovaAba.title = rascunho.length >= MAX_ABAS_FICHA ? `Limite de ${MAX_ABAS_FICHA} páginas` : "Nova página";
        botaoSalvar.disabled = !sujo() || salvando || maisNova !== null || excluida;
        botaoSalvar.textContent = salvando ? "Salvando…" : "Salvar";
        // Há alterações? O botão Salvar fica VERDE (css: :not(:disabled)) e a dica diz isso (o texto "alterações não salvas" do alto saiu em 08/12/2026, pedido do dono).
        botaoSalvar.title = sujo() ? "Há alterações não salvas: salvar a ficha (Ctrl+S)" : "Nada para salvar (Ctrl+S)";
        caixaConflito.hidden = maisNova === null && !excluida;
        botaoRecarregar.hidden = excluida; // (uma ficha excluída não tem "versão atual" para carregar)
    }

    /**
     * O AVISO da ficha é um TOAST (08/12/2026, pedido do dono): aparece flutuando no pé da área de texto e SOME SOZINHO depois de alguns segundos
     * (`TEMPO_TOAST_FICHA_MS`; erros ficam `TEMPO_TOAST_FICHA_ERRO_MS`). Um aviso novo troca o texto e recomeça a contagem; um texto VAZIO esconde na hora.
     * Quem mostra/esconde é o atributo `data-visivel` (o CSS faz a animação). O texto CONTINUA no elemento depois de sumir (os testes o leem).
     */
    let relogioDoAviso: number | undefined;
    function mostrarAviso(texto: string, ehErro = false): void {
        window.clearTimeout(relogioDoAviso);
        aviso.textContent = texto;
        if (ehErro) aviso.dataset.erro = "";
        else delete aviso.dataset.erro;
        if (texto === "") {
            delete aviso.dataset.visivel;
            return;
        }
        aviso.dataset.visivel = "";
        relogioDoAviso = window.setTimeout(() => delete aviso.dataset.visivel, ehErro ? TEMPO_TOAST_FICHA_ERRO_MS : TEMPO_TOAST_FICHA_MS);
    }

    // --- O painel lateral: variáveis e rolagens que o texto define (tudo entra por textContent, nunca como HTML) ---

    function itemDaLista(classe: string, nome: string, valor: string, dica: string, erro: boolean, indiceDaRolagem?: number): HTMLLIElement {
        const item = document.createElement("li");
        item.className = classe + (erro ? " com-erro" : "");
        item.title = dica;
        const rotulo = document.createElement("span");
        rotulo.className = "nome";
        rotulo.textContent = nome;
        const resultado = document.createElement("span");
        resultado.className = "valor";
        resultado.textContent = valor;
        item.append(rotulo, resultado);
        if (indiceDaRolagem !== undefined) {
            // Uma rolagem da lista é CLICÁVEL (e alcançável pelo teclado): rola.
            item.dataset.rolagem = String(indiceDaRolagem);
            item.tabIndex = 0;
            item.setAttribute("role", "button"); // (sem texto "Rolar": clicar na caixa já é intuitivo; o cursor e o destaque mostram que é clicável)
        }
        return item;
    }

    const formatarNumero = (n: number): string => n.toLocaleString("pt-BR");
    /** A fórmula tem um d20 (ex.: "1d20 + MOD", "2d20")? Só o d20 de verdade: "d200" ou "ad20x" não contam. */
    const TEM_D20 = /(?:^|[^\p{L}\p{N}_])\d*[dD]20(?![\p{L}\p{N}_])/u;
    /** O ícone de UM tipo de dado (o mesmo desenho do chat), na cor dele (a cor vem do CSS pelo `data-lados`). null se esse dado não tem forma (ex.: d1). */
    function iconeDoDado(lados: number): HTMLElement | null {
        const forma = formaDoDado(lados);
        if (!forma) return null;
        const icone = document.createElement("span");
        icone.className = "rolagem-dado";
        icone.dataset.lados = String(lados);
        icone.append(forma);
        return icone;
    }
    /**
     * O ÍCONE DO EFEITO de uma rolagem (2ª rodada de 09/12/2026, pedido do dono): a ESPADA (`{dano}`) ou o CORAÇÃO (`{cura}`), os mesmos desenhos do chat
     * (o `atacar.svg` e o `cura.svg` dos pings), ao lado da rolagem na lista lateral e na leitura. Sem etiqueta, null (nada aparece). O desenho é uma máscara no CSS.
     */
    function iconeDoEfeito(efeito: "cura" | "dano" | null): HTMLElement | null {
        if (efeito === null) return null;
        const icone = document.createElement("span");
        icone.className = `rolagem-efeito efeito-${efeito}`;
        icone.setAttribute("role", "img");
        icone.setAttribute("aria-label", efeito === "cura" ? "Cura" : "Dano");
        icone.title = efeito === "cura" ? "Cura: arrastar o número até um token soma ao HP" : "Dano: arrastar o número até um token tira do HP";
        return icone;
    }
    /** Os termos de dado de uma fórmula ("2d6", "d20"): a quantidade (pode faltar) e os lados. Só conta "dN" inteiro: "d200x" ou "ad6" não. */
    const TERMO_DE_DADO = /(?<![\p{L}\p{N}_])(\d*)[dD](\d+)(?![\p{L}\p{N}_])/gu;
    /** A fórmula como peças: o texto de sempre e, em cada termo de dado, o ÍCONE do dado ao lado e o termo na cor do tipo (ex.: `1d20 + 1d6` -> [d20] 1d20 + [d6] 1d6). */
    function pecasDaFormula(texto: string): Node[] {
        const pecas: Node[] = [];
        let cursor = 0;
        for (const m of texto.matchAll(TERMO_DE_DADO)) {
            const lados = Number(m[2]);
            const icone = iconeDoDado(lados);
            if (!icone || m.index === undefined) continue;
            if (m.index > cursor) pecas.push(document.createTextNode(texto.slice(cursor, m.index)));
            const termo = document.createElement("span");
            termo.className = "termo-dado";
            termo.dataset.lados = String(lados);
            termo.append(icone, m[0]);
            pecas.push(termo);
            cursor = m.index + m[0].length;
        }
        if (cursor < texto.length) pecas.push(document.createTextNode(texto.slice(cursor)));
        return pecas;
    }
    /** O PRIMEIRO tipo de dado (com forma) da fórmula: é ele que dá a cor ao botão da rolagem. null se não tem dado. */
    function dadoPrincipal(formula: string): number | null {
        for (const m of formula.matchAll(TERMO_DE_DADO)) if (formaDoDado(Number(m[2]))) return Number(m[2]);
        return null;
    }
    /** Um ícone por TIPO de dado que a fórmula usa (na ordem em que aparecem, sem repetir): é o que vai antes do nome de uma rolagem na lista. */
    function iconesDosDados(formula: string): HTMLElement[] {
        const vistos = new Set<number>();
        const icones: HTMLElement[] = [];
        for (const m of formula.matchAll(TERMO_DE_DADO)) {
            const lados = Number(m[2]);
            if (vistos.has(lados)) continue;
            vistos.add(lados);
            const icone = iconeDoDado(lados);
            if (icone) icones.push(icone);
        }
        return icones;
    }

    /**
     * Pede para mudar o valor ATUAL de uma variável que muda (a conta é uma SOMA: nunca "valor novo"). Quem aplica limita ao intervalo e depois manda `valoresMudaram`, que
     * refaz o painel (e as rolagens passam a usar o valor novo). Se nada muda (já estava no limite), o painel só se refaz para o campo voltar ao valor certo.
     */
    function mudarValorAtual(v: VariavelFicha, novo: number): void {
        if (!base || !v.muda || v.valor === null) return;
        const delta = Math.min(v.muda.max, Math.max(v.muda.min, novo)) - v.valor;
        if (delta === 0) return atualizarAssistente();
        opcoes.aoAjustarValor(base.id, v.nome, delta);
    }

    /**
     * O item de uma variável que MUDA: nome, "−", o campo do valor atual, "+", uma barra (só quando o intervalo é pequeno) e os limites. Se a linha do texto
     * está errada, só o nome e a mensagem de erro. Tudo entra por `textContent` (nada do texto da ficha vira HTML).
     */
    function itemDaVariavelQueMuda(v: VariavelFicha, deOutra: boolean): HTMLLIElement {
        const item = document.createElement("li");
        item.className = "muda" + (v.erro ? " com-erro" : "") + (deOutra ? " de-outra-aba" : "");
        item.dataset.nome = v.nome;
        item.title = `${v.nome}::${v.conta.replace(/\s+/g, "")}${deOutra ? ` (definida na página "${rascunho[v.aba]?.nome ?? ""}")` : ""}`;
        const linha = document.createElement("div");
        linha.className = "muda-linha";
        const rotulo = document.createElement("span");
        rotulo.className = "nome";
        rotulo.textContent = v.nome;
        linha.append(rotulo);
        const limites = document.createElement("span");
        limites.className = "limites-muda";
        const { muda, valor } = v;
        if (v.erro !== null || !muda || valor === null) {
            limites.textContent = v.erro ?? "Recurso inválido.";
            item.append(linha, limites);
            return item;
        }
        const menos = document.createElement("button");
        menos.type = "button";
        menos.className = "passo";
        menos.dataset.controle = "menos";
        menos.textContent = "−";
        menos.title = `Diminuir ${v.nome}`;
        const mais = document.createElement("button");
        mais.type = "button";
        mais.className = "passo";
        mais.dataset.controle = "mais";
        mais.textContent = "+";
        mais.title = `Aumentar ${v.nome}`;
        const campo = document.createElement("input");
        campo.type = "text";
        campo.className = "campo-muda";
        campo.inputMode = "text"; // (aceita contas: + − * /)
        campo.autocomplete = "off";
        campo.dataset.controle = "campo";
        campo.value = formatarNumero(valor);
        campo.setAttribute("aria-label", `Valor atual de ${v.nome}`);
        campo.title = "Valor atual. Clique e continue com uma conta (ex.: 44 - 7); aperte Enter ou clique fora para aplicar.";
        // Ao clicar, o valor atual FICA no campo (sem os pontos de milhar) com o cursor no fim: é só continuar a conta ("44" + " - 5") e aplicar. (O clique põe o cursor onde foi; o
        // temporizador o leva ao fim depois. Para trocar o valor por outro, selecione tudo e digite.)
        campo.addEventListener("focus", () => {
            campo.value = String(valor);
            window.setTimeout(() => campo.setSelectionRange(campo.value.length, campo.value.length), 0);
        });
        campo.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.isComposing) campo.blur(); // (Enter e clicar fora aplicam do mesmo jeito: pelo "blur" logo abaixo)
        });
        // A conta escrita no campo: só números e + − * / (a divisão arredonda para baixo); os pontos de milhar ("1.250 - 50") são tirados antes. Campo vazio: nada a calcular.
        const lerCampo = (): Resultado<number> | null => {
            if (campo.value.trim() === "") return null;
            return calcularConta(campo.value.replace(/(?<=\d)\.(?=\d{3}(?!\d))/g, ""));
        };
        campo.addEventListener("blur", () => {
            // Aplica um instante DEPOIS: ao clicar direto de um campo para outro, o foco ainda está chegando ao segundo; aplicar na hora refaria a lista e destruiria o campo de destino
            // (o que a pessoa digitasse nele se perderia). Com a espera, o foco já está lá e `lembrarFocoDasVariaveisQueMudam` o devolve ao campo novo.
            window.setTimeout(() => {
                const conta = lerCampo();
                if (conta === null) campo.value = formatarNumero(valor);
                else if (!conta.ok) {
                    campo.value = formatarNumero(valor); // (conta inválida: o valor não muda)
                    campo.classList.add("invalido");
                    window.setTimeout(() => campo.classList.remove("invalido"), 1500);
                    mostrarAviso(`Conta inválida em ${v.nome}: ${conta.erro}`, true);
                } else if (conta.valor !== valor) mudarValorAtual(v, conta.valor); // (fora do intervalo é limitado a ele)
                else campo.value = formatarNumero(valor);
            }, 0);
        });
        // − e +: se a pessoa acabou de escrever uma conta no campo, soma/subtrai do RESULTADO dela. O aperto do botão não tira o foco do campo (mousedown cancelado): senão o campo
        // perderia o foco, o painel seria refeito e o botão novo nunca receberia o clique.
        for (const [botao, passo] of [[menos, -1], [mais, 1]] as const) {
            botao.addEventListener("mousedown", (e) => e.preventDefault());
            botao.addEventListener("click", () => {
                const conta = lerCampo();
                mudarValorAtual(v, (conta?.ok ? conta.valor : valor) + passo);
            });
        }
        linha.append(menos, campo, mais);
        item.append(linha);
        if (muda.max - muda.min <= 1000) {
            // Intervalo pequeno (PV, exaustão...): uma barra mostra o quanto falta. (Uma barra de ouro até 999 milhões não diria nada.)
            const fracao = muda.max === muda.min ? 1 : (valor - muda.min) / (muda.max - muda.min);
            const barra = document.createElement("div");
            barra.className = "barra-muda" + (fracao <= 0.25 ? " critica" : fracao <= 0.5 ? " baixa" : "");
            const enchimento = document.createElement("i");
            enchimento.style.width = `${Math.round(fracao * 100)}%`;
            barra.append(enchimento);
            item.append(barra);
        }
        limites.textContent = `mín ${formatarNumero(muda.min)} · máx ${formatarNumero(muda.max)}`;
        item.append(limites);
        return item;
    }

    /** Se o foco está num controle de uma variável que muda, devolve uma função que o põe de volta no controle equivalente depois de a lista ser refeita. */
    function lembrarFocoDasVariaveisQueMudam(): (() => void) | null {
        const ativo = document.activeElement;
        if (!(ativo instanceof HTMLElement) || !listaMudam.contains(ativo)) return null;
        const nome = ativo.closest<HTMLElement>("li")?.dataset.nome;
        const controle = ativo.dataset.controle;
        if (nome === undefined || controle === undefined) return null;
        return () => {
            for (const li of Array.from(listaMudam.children) as HTMLElement[]) {
                if (li.dataset.nome !== nome) continue;
                li.querySelector<HTMLElement>(`[data-controle="${controle}"]`)?.focus();
            }
        };
    }

    /**
     * Pinta o texto na CAMADA DE CORES que fica por cima do campo (o texto do campo é transparente): variáveis, nomes e fórmulas. Só entra
     * texto puro (`textContent` e `append` de texto): nada do que a pessoa escreve vira HTML.
     */
    function pintarTexto(texto: string, analise: AnaliseDaFicha): void {
        const pedacos = document.createDocumentFragment();
        let posicao = 0;
        // O valor de uma variável que é uma CONTA (e não só um número) ganha, ao lado, o RESULTADO, como a dica de um editor de código. Fica no
        // atributo `data-resultado` e o CSS o desenha (::after): não é texto da ficha, não se seleciona e não ocupa espaço (não muda a quebra).
        const resultadoPorPosicao = new Map<number, number>();
        for (const v of analise.variaveis) {
            if (v.aba !== analise.aba) continue; // (as posições das variáveis são dentro da aba delas)
            if (v.erro === null && v.valor !== null && !/^\s*-?\d+\s*$/.test(v.conta)) resultadoPorPosicao.set(v.posConta.inicio, v.valor);
        }
        for (const trecho of trechosDoTexto(analise)) {
            if (trecho.inicio < posicao) continue; // (trechos que se sobrepõem: vale o primeiro)
            pedacos.append(texto.slice(posicao, trecho.inicio));
            const span = document.createElement("span");
            span.className = `trecho ${trecho.tipo}${trecho.erro ? " com-erro" : ""}`;
            span.textContent = texto.slice(trecho.inicio, trecho.fim);
            const resultado = trecho.tipo === "variavel-valor" ? resultadoPorPosicao.get(trecho.inicio) : undefined;
            if (resultado !== undefined) span.dataset.resultado = String(resultado);
            if (trecho.tipo === "rolagem-nome") {
                span.title = trecho.erro ? trecho.dica : `Clique para rolar: ${trecho.dica}`; // ao passar o mouse: a fórmula já calculada (ou o erro)
                if (trecho.rolagem !== null) {
                    span.dataset.rolagem = String(trecho.rolagem);
                    const principal = dadoPrincipal(analise.rolagens[trecho.rolagem]?.formula ?? "");
                    if (principal !== null) span.dataset.lados = String(principal); // (o nome ganha a cor do primeiro dado da fórmula)
                }
            }
            if (trecho.tipo === "cartao-nome") {
                span.title = trecho.erro ? trecho.dica : `Clique para mandar o cartão ao chat: ${trecho.dica}`;
                if (trecho.cartao !== null) span.dataset.cartao = String(trecho.cartao);
            }
            if (trecho.tipo === "cartao-formula") {
                span.title = trecho.dica; // (a conta já resolvida, ou o erro)
                const indice = trecho.cartao === null ? -1 : (analise.cartoes[trecho.cartao]?.expressoes.findIndex((x) => x.pos.inicio === trecho.inicio) ?? -1);
                if (indice >= 0) span.dataset.expressaoCartao = `${trecho.cartao}:${indice}`; // (o clique direito escolhe o tipo de dano ou de cura dela)
            }
            pedacos.append(span);
            posicao = trecho.fim;
        }
        pedacos.append(texto.slice(posicao) + "\n"); // o "\n" final mantém a altura igual à do campo quando o texto termina numa linha vazia
        camadaCores.replaceChildren(pedacos);
        camadaCores.scrollTop = campoTexto.scrollTop;
    }

    /**
     * Refaz TUDO o que depende do texto: as listas do painel (variáveis e rolagens) e as cores. Roda a cada tecla, na hora: o texto do campo
     * é transparente, então a camada de cores precisa estar sempre em dia, senão o que se digita ficaria invisível por um instante.
     */
    function atualizarAssistente(): void {
        const texto = campoTexto.value;
        const analise = analisarAbas(
            rascunho.map((aba) => aba.texto),
            base ? valoresAtuaisDaFicha(base.id) : undefined, // (as variáveis que mudam valem o valor ATUAL, guardado à parte do texto)
        )[abaAtual]; // (variáveis da ficha toda; rolagens só desta aba)
        ultimaAnalise = analise;
        if (!previa.hidden) desenharPrevia(); // (a leitura formatada acompanha a aba aberta; precisa da análise nova para as rolagens clicáveis)
        // Ficha ÚNICA (tem pelo menos um recurso válido: a mesma regra de `fichaDeJogador`, em `estado.ts`) com VÁRIOS tokens ligados (ela ganhou recursos depois de ter vários):
        // aviso em vermelho numa linha embaixo do nome. (A etiqueta "Ficha Token Único"/"Ficha Multi Tokens" do alto saiu em 06/12/2026, pedido do dono.)
        const unica = analise.variaveis.some((v) => v.muda !== null);
        const quantos = base ? modelosDaFicha(base.id).length : 0;
        const demais = unica && quantos > 1;
        avisoUnica.hidden = !demais;
        if (demais) avisoUnica.textContent = `⚠ Esta ficha é única (tem recursos), mas ${quantos} tokens estão ligados a ela. Deixe só um (clique direito na ficha, na bolsa: "Tokens da ficha").`;
        // Duas colunas: à esquerda as variáveis FIXAS ("NOME:: valor"), à direita as que MUDAM ("NOME::mín:inicial:máx"; o ":" no valor é o que as distingue).
        const fixas = analise.variaveis.filter((v) => !v.conta.includes(":"));
        const mudam = analise.variaveis.filter((v) => v.conta.includes(":"));
        semVariaveis.hidden = fixas.length > 0;
        semMudam.hidden = mudam.length > 0;
        semRolagens.hidden = analise.rolagens.length > 0 || analise.cartoes.length > 0;
        const foco = lembrarFocoDasVariaveisQueMudam(); // (as listas são refeitas: sem isto, apertar + ou − tiraria o foco do botão)
        listaVariaveis.replaceChildren(
            ...fixas.map((v) => {
                const deOutra = v.aba !== abaAtual;
                const item = itemDaLista("variavel", v.nome, v.erro ?? String(v.valor), `${v.nome}:: ${v.conta}${deOutra ? ` (definida na página "${rascunho[v.aba]?.nome ?? ""}")` : ""}`, v.erro !== null);
                if (deOutra) item.classList.add("de-outra-aba"); // (vale aqui também, mas está escrita em outra página)
                return item;
            }),
        );
        listaMudam.replaceChildren(...mudam.map((v) => itemDaVariavelQueMuda(v, v.aba !== abaAtual)));
        foco?.();
        // As rolagens da lista são AGRUPADAS pelo título mais próximo ACIMA delas no texto (pedido do dono, 19/11/2026): cada grupo ganha o título como cabeçalho
        // e um espaço em cima, separando "Perícias" de "Salvaguardas". Rolagens antes de qualquer título ficam soltas, no começo, sem cabeçalho.
        const titulos = titulosDoTexto(texto, analise);
        const itensDaLista: HTMLElement[] = [];
        let grupoAtual = -1; // (o índice do título do grupo que está sendo montado; -1 = ainda sem título)
        // Os CARTÕES também entram na lista (08/12/2026, pedido do dono: "permitir colocar cartões na rolagem rápida"), na ordem do texto, misturados às rolagens.
        const entradas = [
            ...analise.rolagens.map((r, i) => ({ cartao: false, i, inicio: (r.posNome ?? r.posFormula).inicio })),
            ...analise.cartoes.map((c, i) => ({ cartao: true, i, inicio: c.posTotal.inicio })),
        ].sort((a, b) => a.inicio - b.inicio);
        for (const entrada of entradas) {
            const grupo = titulos.reduce((achado, titulo, indiceDoTitulo) => (titulo.inicio < entrada.inicio ? indiceDoTitulo : achado), -1);
            if (grupo !== grupoAtual) {
                grupoAtual = grupo;
                if (grupo >= 0) {
                    const cabecalho = document.createElement("li");
                    cabecalho.className = "titulo-grupo" + (itensDaLista.length > 0 ? " depois-de-grupo" : "");
                    cabecalho.setAttribute("role", "heading");
                    cabecalho.setAttribute("aria-level", "3");
                    cabecalho.textContent = titulos[grupo].texto;
                    cabecalho.title = titulos[grupo].texto; // (o título pode terminar em reticências: a dica mostra inteiro)
                    itensDaLista.push(cabecalho);
                }
            }
            if (entrada.cartao) {
                // Um CARTÃO na lista: clicar manda ao chat (como o nome dele no texto); a cor é a dele.
                const c = analise.cartoes[entrada.i];
                const item = itemDaLista("rolagem cartao", c.nome, c.erro ?? "Cartão", c.erro !== null ? `${c.nome}: ${c.erro}` : `Clique para mandar o cartão ao chat: ${c.nome}`, c.erro !== null);
                item.dataset.cartao = String(entrada.i);
                item.tabIndex = 0;
                item.setAttribute("role", "button");
                if (c.cor !== null) item.style.setProperty("--cor-cartao", corHex(c.cor));
                itensDaLista.push(item);
                continue;
            }
            const i = entrada.i;
            const r = analise.rolagens[i];
            const item = itemDaLista("rolagem", r.nome, r.erro ?? r.resolvida ?? "", r.erro !== null ? `${r.nome}: ${r.erro}` : `Clique para rolar: ${r.nome} [${r.formula}]`, r.erro !== null, i); // (o nome e o cálculo podem terminar em reticências: a dica traz o nome inteiro)
            if (TEM_D20.test(r.formula)) item.classList.add("d20"); // (cor levemente diferente: testes e ataques de d20 se acham mais rápido no meio dos danos e outros dados)
            const efeito = iconeDoEfeito(r.efeito); // (a espada do {dano} ou o coração da {cura}, logo depois dos dados)
            item.querySelector(".nome")?.prepend(...iconesDosDados(r.formula), ...(efeito ? [efeito] : [])); // (o ícone de cada tipo de dado da rolagem, na cor dele, antes do nome)
            const principal = dadoPrincipal(r.formula);
            if (principal !== null) item.dataset.lados = String(principal); // (o botão ganha a cor e o fundo do dado)
            itensDaLista.push(item);
        }
        listaRolagens.replaceChildren(...itensDaLista);
        try {
            pintarTexto(texto, analise);
            campoTexto.classList.add("colorido");
        } catch {
            // Se algo der errado nas cores, o texto do campo volta a aparecer normalmente (nunca fica invisível).
            campoTexto.classList.remove("colorido");
            camadaCores.replaceChildren();
        }
    }

    /**
     * Os TÍTULOS ("# ", "## ", "### " no começo da linha) do texto da aba, na ordem em que aparecem, com a posição (em caracteres) onde começam. Servem para agrupar a lista de
     * rolagens. Linhas que estão DENTRO de um cartão (`"""..."""`) não contam: o texto do cartão não é a página. As marcas de negrito/itálico (`*`) saem do título.
     */
    function titulosDoTexto(texto: string, analise: AnaliseDaFicha): { inicio: number; texto: string }[] {
        const titulos: { inicio: number; texto: string }[] = [];
        let inicio = 0;
        for (const linha of texto.split("\n")) {
            const achou = /^#{1,3} +(.*)$/.exec(linha);
            const dentroDeCartao = analise.cartoes.some((c) => inicio >= c.posTotal.inicio && inicio < c.posTotal.fim);
            const nome = achou?.[1].replace(/\*+/g, "").trim() ?? "";
            if (nome !== "" && !dentroDeCartao) titulos.push({ inicio, texto: nome });
            inicio += linha.length + 1; // (+1 do "\n")
        }
        return titulos;
    }

    /** Rola a rolagem `indice` (a pessoa clicou no nome dela no texto, ou no item da lista). O resultado aparece no chat. `secreta` = modo mestre (clique direito). */
    function rolar(indice: number, secreta = false): void {
        if (!base) return;
        destacarRolagem(indice);
        const rolagem = ultimaAnalise?.rolagens[indice];
        if (!rolagem) return;
        if (excluida || maisNova !== null) return mostrarAviso("Esta ficha foi alterada por outra pessoa. Carregue a versão atual para rolar.", true);
        if (sujo()) return mostrarAviso("Salve a ficha (Ctrl+S) para rolar com as mudanças que você fez.", true);
        if (rolagem.erro !== null) return mostrarAviso(`Não dá para rolar "${rolagem.nome}": ${rolagem.erro}`, true);
        const erro = opcoes.aoRolar(base.id, base.versao, abaAtual, indice, tokenDaAbertura?.id ?? null, secreta);
        if (erro) return mostrarAviso(erro, true);
        // (sem aviso de sucesso: o "rolada: veja o resultado no chat" saiu a pedido do dono, 12/12/2026; os avisos de ERRO continuam)
        aguardandoRolagem = true; // (online, um erro do servidor nos próximos instantes é desta rolagem)
        setTimeout(() => (aguardandoRolagem = false), 3000);
    }

    /**
     * Rola SÓ UMA rolagem de dentro de um CARTÃO (11/12/2026, pedido do dono: as rolagens do cartão viram botões, como as da ficha). Mesmas regras do `rolar`; no chat
     * sai uma rolagem comum com o nome do cartão (o número se arrasta até o token, com a tag dela).
     */
    function rolarExpressao(indiceDoCartao: number, indiceDaExpressao: number, secreta = false): void {
        if (!base) return;
        const cartao = ultimaAnalise?.cartoes[indiceDoCartao];
        const expressao = cartao?.expressoes[indiceDaExpressao];
        if (!cartao || !expressao) return;
        if (excluida || maisNova !== null) return mostrarAviso("Esta ficha foi alterada por outra pessoa. Carregue a versão atual para rolar.", true);
        if (sujo()) return mostrarAviso("Salve a ficha (Ctrl+S) para rolar com as mudanças que você fez.", true);
        if (expressao.erro !== null) return mostrarAviso(`Não dá para rolar [${expressao.formula}]: ${expressao.erro}`, true);
        const erro = opcoes.aoRolar(base.id, base.versao, abaAtual, indiceDaExpressao, tokenDaAbertura?.id ?? null, secreta, indiceDoCartao);
        if (erro) return mostrarAviso(erro, true);
        aguardandoRolagem = true;
        setTimeout(() => (aguardandoRolagem = false), 3000);
    }

    /** Usa o cartão `indice` (a pessoa clicou no nome dele no texto ou na leitura): ele vai para o chat, com cada [expressão] calculada ou rolada. Mesmas regras do rolar: a ficha SALVA e sem conflito. */
    function usarCartao(indice: number, secreta = false): void {
        if (!base) return;
        const cartao = ultimaAnalise?.cartoes[indice];
        if (!cartao) return;
        if (excluida || maisNova !== null) return mostrarAviso("Esta ficha foi alterada por outra pessoa. Carregue a versão atual para usar o cartão.", true);
        if (sujo()) return mostrarAviso("Salve a ficha (Ctrl+S) para usar o cartão com as mudanças que você fez.", true);
        if (cartao.erro !== null) return mostrarAviso(`Não dá para usar "${cartao.nome}": ${cartao.erro}`, true);
        const erro = opcoes.aoUsarCartao(base.id, base.versao, abaAtual, indice, tokenDaAbertura?.id ?? null, secreta);
        if (erro) return mostrarAviso(erro, true);
        // (sem aviso de sucesso: o "enviado ao chat" saiu a pedido do dono, 12/12/2026)
        aguardandoRolagem = true; // (online, um erro do servidor nos próximos instantes é deste cartão)
        setTimeout(() => (aguardandoRolagem = false), 3000);
    }

    /** Destaca, por um instante, uma rolagem na lista lateral (quando a pessoa clica no nome dela no texto). */
    function destacarRolagem(indice: number): void {
        const item = listaRolagens.querySelector(`[data-rolagem="${indice}"]`); // (pelo número, e não pela posição: a lista tem cabeçalhos de título no meio)
        if (!(item instanceof HTMLElement)) return;
        item.scrollIntoView({ block: "nearest" });
        item.classList.add("destaque");
        setTimeout(() => item.classList.remove("destaque"), 1400);
    }

    /** Põe esta ficha na janela (descartando o que estava escrito): vira a "base" para comparar e para a checagem de versão. */
    function carregar(ficha: Ficha, manterAba = false): void {
        base = ficha;
        agendarBarraDeRolagem();
        rascunho = ficha.abas.map((aba) => ({ ...aba }));
        abaAtual = manterAba ? Math.min(abaAtual, rascunho.length - 1) : 0;
        maisNova = null;
        salvando = false;
        enviado = null;
        excluida = false;
        campoNome.value = ficha.nome;
        campoTexto.value = rascunho[abaAtual].texto;
        ajustarLimiteDoCampo();
        renderizarAbas();
        atualizarTela();
        atualizarAssistente();
        desenharTokensDaFicha();
    }

    // --- Os ÍCONES DOS TOKENS da ficha (pedido do dono, 06/12/2026): à esquerda do nome, um disco por token ligado (como o token no mapa: a cor por baixo, a imagem por
    // cima e a borda na cor da borda), um cobrindo um pedacinho do outro; passar o mouse mostra o nome. Mais de MAX_ICONES_TOKENS_NA_FICHA: os primeiros e um "+N".
    // Ficha sem token ligado: a fileira some. Só se refaz quando algo mudou de verdade (a "assinatura" dos tokens), porque o main avisa a cada mudança de token. ---
    let assinaturaDosTokens: string | null = null;
    function desenharTokensDaFicha(): void {
        const ligados = base ? modelosDaFicha(base.id) : [];
        const assinatura = ligados.map((t) => `${t.id}|${t.nome}|${t.cor}|${t.corBorda}|${t.imagem ?? ""}`).join("\n");
        if (assinatura === assinaturaDosTokens) return;
        assinaturaDosTokens = assinatura;
        fileiraDeTokens.hidden = ligados.length === 0;
        // O TAMANHO (06/12/2026, pedido do dono: "bem maior, principalmente se for 1"): os discos ficam no canto de cima, da altura do topo até a linha do nome; um token sozinho
        // ocupa essa altura toda, vários ficam um pouco menores e sobrepostos. O CSS empurra o topo e o nome para a direita conforme QUANTOS são (variáveis CSS, editorFicha.css).
        const mostrados = Math.min(ligados.length, MAX_ICONES_TOKENS_NA_FICHA);
        painel.classList.toggle("com-tokens", ligados.length > 0);
        painel.classList.toggle("varios-tokens", ligados.length > 1);
        painel.style.setProperty("--ficha-tokens-qtd", String(Math.max(1, mostrados)));
        painel.style.setProperty("--ficha-tokens-mais", ligados.length > MAX_ICONES_TOKENS_NA_FICHA ? "1" : "0");
        const discos: HTMLElement[] = ligados.slice(0, MAX_ICONES_TOKENS_NA_FICHA).map((t) => {
            const disco = document.createElement("span");
            disco.className = "disco";
            disco.title = t.nome;
            pintarDisco(disco, t.cor, t.corBorda, t.imagem);
            return disco;
        });
        if (ligados.length > MAX_ICONES_TOKENS_NA_FICHA) {
            const mais = document.createElement("span");
            mais.className = "mais";
            mais.textContent = `+${ligados.length - MAX_ICONES_TOKENS_NA_FICHA}`;
            mais.title = ligados.slice(MAX_ICONES_TOKENS_NA_FICHA).map((t) => t.nome).join(", ");
            discos.push(mais);
        }
        fileiraDeTokens.replaceChildren(...discos);
        fileiraDeTokens.setAttribute("aria-label", ligados.length === 1 ? `Token da ficha: ${ligados[0].nome}` : `Tokens da ficha: ${ligados.map((t) => t.nome).join(", ")}`);
    }

    // --- As ABAS (páginas): escolher, criar, renomear (duplo clique) e excluir. Tudo mexe só no rascunho: vale ao Salvar. ---

    /** Refaz a linha de abas a partir do rascunho (nomes entram por textContent). */
    function renderizarAbas(): void {
        listaAbas.replaceChildren(
            ...rascunho.map((aba, i) => {
                const item = document.createElement("div");
                item.className = "aba-ficha" + (i === abaAtual ? " ativa" : "");
                item.setAttribute("role", "tab");
                item.setAttribute("aria-selected", String(i === abaAtual));
                const rotulo = document.createElement("button");
                rotulo.type = "button";
                rotulo.className = "aba-ficha-nome";
                rotulo.textContent = aba.nome;
                rotulo.title = `${aba.nome} (clique direito: renomear ou excluir)`;
                rotulo.addEventListener("click", () => selecionarAba(i));
                rotulo.addEventListener("dblclick", () => renomearAba(i, item));
                item.addEventListener("contextmenu", (e) => {
                    e.preventDefault();
                    abrirMenuAba(i, e.clientX, e.clientY);
                });
                item.append(rotulo);
                return item;
            }),
        );
    }

    /** Põe no campo de texto a aba `i` (o rascunho da aba que estava aberta já está guardado, a cada tecla). */
    function selecionarAba(i: number): void {
        if (i === abaAtual || i < 0 || i >= rascunho.length) return;
        abaAtual = i;
        campoTexto.value = rascunho[i].texto;
        campoTexto.scrollTop = 0;
        ajustarLimiteDoCampo();
        renderizarAbas();
        atualizarTela();
        atualizarAssistente();
        if (previa.hidden) campoTexto.focus({ preventScroll: true }); // (na leitura, trocar de página não volta ao campo de texto)
        // A página nova começa do TOPO, na edição E na leitura (são duas áreas com rolagem própria: antes só o campo voltava ao topo, e a leitura herdava a rolagem
        // da página anterior), e a barra de rolagem do jogo é refeita para a página nova.
        voltarAoTopo();
    }

    /** O TOPO de TODAS as áreas que rolam na janela: o texto (edição E leitura, duas áreas com rolagem própria), a camada de cores e o PAINEL LATERAL (variáveis,
     *  recursos e rolagens, e o assistente dentro dele); e a barra de rolagem do jogo refeita. */
    const lateral = pegar("editor-ficha-lateral");
    const assistente = pegar("editor-ficha-assistente");
    function voltarAoTopo(): void {
        campoTexto.scrollTop = 0;
        previa.scrollTop = 0;
        camadaCores.scrollTop = 0;
        lateral.scrollTop = 0;
        assistente.scrollTop = 0;
        agendarBarraDeRolagem();
    }

    /** ABRIR uma ficha (pedido do dono, 24/11/2026): ela sempre começa na PÁGINA 1 e no TOPO da rolagem, mesmo se já estava aberta em outra página (o rascunho de cada página não se perde). */
    function voltarAoInicio(): void {
        if (abaAtual !== 0) selecionarAba(0);
        voltarAoTopo();
    }

    function novaAba(): void {
        if (!base || rascunho.length >= MAX_ABAS_FICHA) return;
        // O primeiro "Página N" que ainda não está em uso (apagando a 2 de 1, 2, 3, a próxima volta a ser "Página 2", e não outra "Página 3").
        const usados = new Set(rascunho.map((aba) => aba.nome));
        let numero = 0;
        while (usados.has(nomePadraoDaAba(numero))) numero += 1;
        rascunho.push({ nome: nomePadraoDaAba(numero), texto: "" });
        mostrarAviso("");
        selecionarAba(rascunho.length - 1);
    }

    /** Duplo clique no nome: o botão vira um campo. Enter ou sair do campo confirma; Esc cancela (e só isso: não fecha a ficha). */
    function renomearAba(i: number, item: HTMLElement): void {
        const rotulo = item.querySelector(".aba-ficha-nome");
        if (!rotulo) return;
        const campo = document.createElement("input");
        campo.type = "text";
        campo.className = "aba-ficha-campo";
        campo.dataset.renomeandoAba = ""; // (o Esc e o Ctrl+S da janela deixam este campo em paz)
        campo.maxLength = MAX_CARACTERES_NOME_ABA_FICHA;
        campo.value = rascunho[i].nome;
        campo.setAttribute("aria-label", "Nome da página");
        rotulo.replaceWith(campo);
        campo.focus();
        campo.select();
        let terminou = false;
        const concluir = (aplicar: boolean): void => {
            if (terminou) return;
            terminou = true;
            if (aplicar) rascunho[i].nome = normalizarNomeAba(i, campo.value);
            renderizarAbas();
            atualizarTela();
            if (aplicar) atualizarAssistente(); // (o nome aparece na dica das variáveis)
            campoTexto.focus();
        };
        campo.addEventListener("keydown", (e) => {
            if (e.key === "Enter" && !e.isComposing) {
                e.preventDefault();
                concluir(true);
            } else if (e.key === "Escape") {
                e.preventDefault();
                e.stopPropagation();
                concluir(false);
            }
        });
        campo.addEventListener("blur", () => concluir(true));
    }

    /** Menu do clique direito numa aba: "Renomear página" e "Excluir página" (a última página não se exclui). */
    let abaDoMenu = -1;
    function fecharMenuAba(): void {
        menuAba.hidden = true;
        abaDoMenu = -1;
    }
    function abrirMenuAba(i: number, x: number, y: number): void {
        abaDoMenu = i;
        menuAba.dataset.dono = String(minhaInstancia); // (o menu é UM só para todas as janelas: o clique nele só vale para a janela que o abriu)
        menuAbaExcluir.disabled = rascunho.length <= 1;
        menuAbaExcluir.title = rascunho.length <= 1 ? "A ficha precisa ter pelo menos uma página" : "";
        menuAba.hidden = false;
        const caixa = menuAba.getBoundingClientRect();
        menuAba.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
        menuAba.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
        menuAbaRenomear.focus();
    }
    menuAbaRenomear.addEventListener("click", () => {
        if (menuAba.dataset.dono !== String(minhaInstancia)) return;
        const i = abaDoMenu;
        fecharMenuAba();
        const item = listaAbas.children[i];
        if (item instanceof HTMLElement) renomearAba(i, item);
    });
    menuAbaExcluir.addEventListener("click", () => {
        if (menuAba.dataset.dono !== String(minhaInstancia)) return;
        const i = abaDoMenu;
        fecharMenuAba();
        void excluirAba(i);
    });
    // Fecha com clique fora, Esc (só o menu: o Esc não fecha a ficha), roda do mouse ou ao mexer na janela.
    document.addEventListener("mousedown", (e) => {
        if (!menuAba.hidden && !menuAba.contains(e.target as Node)) fecharMenuAba();
    }, true);
    document.addEventListener("keydown", (e) => {
        if (menuAba.hidden || e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        fecharMenuAba();
    }, true);
    window.addEventListener("resize", fecharMenuAba);

    // --- FORMATAÇÃO: botões que inserem as marcas no texto (ver formatacao.ts) e a visualização formatada. ---

    /** Troca o trecho [de, ate) do campo por `novo`, mantendo o desfazer (Ctrl+Z) quando o navegador deixa; respeita o limite de caracteres. */
    function substituirNoCampo(de: number, ate: number, novo: string, selecionarDe: number, selecionarAte: number): void {
        if (novo.length - (ate - de) > campoTexto.maxLength - campoTexto.value.length) {
            mostrarAviso("Sem espaço: o limite de caracteres da ficha foi atingido.", true);
            return;
        }
        campoTexto.focus();
        campoTexto.setSelectionRange(de, ate);
        if (!document.execCommand("insertText", false, novo)) {
            campoTexto.setRangeText(novo, de, ate, "end");
            campoTexto.dispatchEvent(new Event("input", { bubbles: true })); // (atualiza o rascunho, as cores e as rolagens)
        }
        campoTexto.setSelectionRange(selecionarDe, selecionarAte);
    }

    /** Negrito (`**`) e itálico (`*`): cerca a seleção com a marca; se ela já está cercada, tira. Sem seleção, põe o par e deixa o cursor no meio. */
    function alternarMarca(marca: string): void {
        const texto = campoTexto.value;
        const de = campoTexto.selectionStart;
        const ate = campoTexto.selectionEnd;
        const m = marca.length;
        // Variáveis NÃO têm formatação (decisão do dono): numa linha "NOME:: valor" o botão não faz nada.
        const iniLinha = texto.lastIndexOf("\n", de - 1) + 1;
        const fimLinha = texto.indexOf("\n", ate) < 0 ? texto.length : texto.indexOf("\n", ate);
        if (texto.slice(iniLinha, fimLinha).split("\n").some(ehLinhaDeVariavel)) return mostrarAviso("Variáveis não têm formatação: são só texto.");
        if (de >= m && texto.startsWith(marca, de - m) && texto.startsWith(marca, ate) && texto[de - m - 1] !== "*" && texto[ate + m] !== "*") {
            substituirNoCampo(de - m, ate + m, texto.slice(de, ate), de - m, ate - m); // já estava cercada: tira
        } else {
            substituirNoCampo(de, ate, marca + texto.slice(de, ate) + marca, de + m, ate + m);
        }
    }

    // (Os botões de formatação foram removidos da janela; ficam os atalhos Ctrl+B e Ctrl+I, e as marcas "#", "**" e "*" continuam valendo no texto.)
    campoTexto.addEventListener("keydown", (e) => {
        if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
        const tecla = e.key.toLowerCase();
        if (tecla !== "b" && tecla !== "i") return;
        e.preventDefault();
        alternarMarca(tecla === "b" ? "**" : "*");
    });

    /**
     * Desenha um trecho do texto já formatado: uma linha do texto vira um bloco. `inicio` é onde o trecho começa no texto da aba (as posições das rolagens são em caracteres da aba). Tudo por
     * createElement + textContent: o texto da ficha NUNCA vira HTML.
     */
    function blocosDoTexto(texto: string, inicio: number): HTMLElement[] {
        // As ROLAGENS ficam clicáveis também na leitura: o motor (`ultimaAnalise`) diz onde cada uma está no texto (posNome/posFormula, em caracteres da aba);
        // cada linha é cortada nesses trechos: o texto de fora é formatado como sempre e o trecho da rolagem vira um botão (nome + fórmula).
        const rolagens = ultimaAnalise?.rolagens ?? [];
        let inicioDaLinha = inicio;
        return texto.split("\n").map((linha) => {
            const fimDaLinha = inicioDaLinha + linha.length;
            const deslocamento = inicioDaLinha;
            inicioDaLinha = fimDaLinha + 1; // (+1 do "\n")
            const bloco = document.createElement("div");
            if (linha === "") bloco.append(document.createElement("br")); // (linha vazia mantém a altura)
            const acrescentarTexto = (trechoDeTexto: string): void => {
                for (const pedaco of lerPedacos(trechoDeTexto)) {
                    const trecho = document.createElement("span");
                    if (pedaco.negrito) trecho.classList.add("negrito");
                    if (pedaco.italico) trecho.classList.add("italico");
                    trecho.textContent = pedaco.texto;
                    bloco.append(trecho);
                }
            };
            // As [EXPRESSÕES] DE CARTÃO deste pedaço da linha (11/12/2026): continuam com a mesma cara, mas dentro de um span marcado, para o clique direito escolher o
            // tipo de dano ou de cura de cada uma (rolarComMenu).
            const expressoesDoCartao = (ultimaAnalise?.cartoes ?? []).flatMap((c, ci) => c.expressoes.map((x, ei) => ({ ci, ei, x, ini: x.pos.inicio - deslocamento, fim: x.pos.fim - deslocamento })));
            const acrescentarComExpressoes = (de: number, ate: number): void => {
                let posicao = de;
                for (const x of expressoesDoCartao) {
                    if (x.ini < posicao || x.fim > ate) continue;
                    acrescentarTexto(linha.slice(posicao, x.ini));
                    const marca = document.createElement("span");
                    marca.dataset.expressaoCartao = `${x.ci}:${x.ei}`;
                    if (x.x.temDado) {
                        // Com DADO: um BOTÃO de rolagem, igual ao de uma rolagem sem nome da ficha (11/12/2026, pedido do dono): clicar rola só ela; o clique direito escolhe o tipo.
                        marca.className = "rolagem-previa" + (x.x.erro ? " com-erro" : "");
                        marca.dataset.rolarExpressao = "";
                        marca.setAttribute("role", "button");
                        const principal = dadoPrincipal(x.x.formula);
                        if (principal !== null) marca.dataset.lados = String(principal);
                        marca.title = x.x.erro ?? `Clique para rolar: ${x.x.resolvida ?? x.x.formula} (o cartão inteiro vai pelo nome dele)`;
                        // (o BOTÃO é a conta só, sem os colchetes nem a {tag}, com o fundo na cor do dado, como o nome de uma rolagem; a tag aparece no ícone de espada ou coração)
                        const nome = document.createElement("span");
                        nome.className = "rolagem-previa-nome";
                        nome.append(...pecasDaFormula(x.x.formula.trim()));
                        marca.append(nome);
                        const efeito = iconeDoEfeito(x.x.efeito);
                        if (efeito) marca.append(efeito);
                    } else {
                        marca.className = "cartao-expressao-previa"; // (uma CONTA sem dado, como [CD_MAGIA]: continua texto; o clique direito ainda escolhe a tag)
                        marca.textContent = linha.slice(x.ini, x.fim);
                    }
                    bloco.append(marca);
                    posicao = x.fim;
                }
                acrescentarTexto(linha.slice(posicao, ate));
            };
            // Variáveis NÃO têm formatação (nem rolagem): texto puro. Se o valor é uma CONTA, na leitura o texto da conta é TROCADO pelo RESULTADO ("FOR:: 10 + 2" aparece "FOR:: 12"); na edição
            // continua a conta (pedido do dono, 23/11/2026; antes o resultado aparecia ao lado, "= 12").
            if (ehLinhaDeVariavel(linha)) {
                const analise = ultimaAnalise;
                const variavel = analise?.variaveis.find((v) => v.aba === analise.aba && v.posConta.inicio >= deslocamento && v.posConta.inicio <= fimDaLinha);
                if (variavel && variavel.erro === null && variavel.valor !== null && !/^\s*-?\d+\s*$/.test(variavel.conta)) {
                    const de = variavel.posConta.inicio - deslocamento;
                    const ate = variavel.posConta.fim - deslocamento;
                    if (de >= 0 && ate <= linha.length && de <= ate) {
                        if (de > 0) bloco.append(document.createTextNode(linha.slice(0, de)));
                        const resultado = document.createElement("span");
                        resultado.className = "resultado-variavel";
                        resultado.title = `Conta: ${variavel.conta.trim()}`; // (a conta continua à mão, na dica do mouse)
                        resultado.textContent = String(variavel.valor);
                        bloco.append(resultado);
                        if (ate < linha.length) bloco.append(document.createTextNode(linha.slice(ate)));
                        return bloco;
                    }
                }
                if (linha !== "") bloco.append(document.createTextNode(linha));
                return bloco;
            }
            // Título ("# ", "## ", "### ") no começo da linha: só vale se a linha começa assim.
            const titulo = /^(#{1,3}) /.exec(linha);
            const prefixo = titulo ? titulo[0].length : 0;
            if (titulo) bloco.className = `titulo t${titulo[1].length}`;
            // As rolagens desta linha, em ordem (o índice é o da lista do motor: é o que o `rolar` recebe).
            const naLinha = rolagens
                .map((rolagem, indice) => ({ rolagem, indice, ini: (rolagem.posNome?.inicio ?? rolagem.posFormula.inicio) - deslocamento, fim: rolagem.posFormula.fim - deslocamento }))
                .filter(({ ini, fim }) => ini >= prefixo && fim <= linha.length)
                .sort((x, y) => x.ini - y.ini);
            let cursor = prefixo;
            for (const { rolagem, indice, ini, fim } of naLinha) {
                if (ini < cursor) continue; // (trechos que se encostam: ignora o segundo)
                acrescentarComExpressoes(cursor, ini);
                const botao = document.createElement("span");
                botao.className = "rolagem-previa" + (rolagem.erro ? " com-erro" : "");
                const principal = dadoPrincipal(rolagem.formula);
                if (principal !== null) botao.dataset.lados = String(principal); // (o botão ganha a cor do PRIMEIRO dado da fórmula; cada termo "1d6" da fórmula tem a sua, pelo `data-lados` dele)
                botao.dataset.rolagem = String(indice);
                botao.setAttribute("role", "button");
                // Sem `title`: a dica do navegador demora. O cálculo aparece NA HORA numa caixa própria (`dicaDeRolagem`, logo abaixo de `desenharPrevia`); o `aria-label` mantém o botão acessível.
                botao.setAttribute("aria-label", rolagem.erro ? `${rolagem.nome}: ${rolagem.erro}` : `Clique para rolar: ${rolagem.nome}: ${rolagem.resolvida ?? rolagem.formula}`);
                const corte = rolagem.posFormula.inicio - deslocamento; // onde começam os colchetes
                // Com NOME "(Ataque)[1d20 + FOR]": na leitura só o nome aparece (é ele que se clica); a fórmula fica na dica do mouse (`title`) e no modo de edição.
                // SEM nome "[1d20 + FOR]": a fórmula é o único lugar para clicar, então continua visível (pedido do dono, 19/11/2026).
                const temNome = rolagem.posNome !== null;
                const nome = document.createElement("span");
                nome.className = "rolagem-previa-nome";
                nome.textContent = temNome ? linha.slice(ini, corte).trimEnd() : linha.slice(ini, corte); // (sem a fórmula, o espaço entre o nome e o colchete sobraria)
                botao.append(nome);
                const efeito = iconeDoEfeito(rolagem.efeito); // (a espada do {dano} ou o coração da {cura}, ao lado do nome)
                if (efeito) botao.append(efeito);
                if (!temNome) {
                    const formula = document.createElement("span");
                    formula.className = "rolagem-previa-formula";
                    formula.append(...pecasDaFormula(linha.slice(corte, fim))); // (cada dado da fórmula com o seu ícone e a sua cor)
                    botao.append(formula);
                }
                bloco.append(botao);
                cursor = fim;
            }
            acrescentarComExpressoes(cursor, linha.length);
            return bloco;
        });
    }

    // CARTÕES ESCONDIDOS (pedido do dono, 23/11/2026): na leitura, cada cartão tem um botão que esconde ou mostra o texto dele; o que está escondido é LEMBRADO neste navegador
    // (por ficha e nome do cartão), e volta escondido ao reabrir a ficha ou recarregar a página.
    const CHAVE_CARTOES_ESCONDIDOS = "tabuleirinho.ficha.cartoesEscondidos";
    const MAX_CARTOES_LEMBRADOS = 500; // (para a lista não crescer sem fim: ao passar, os mais antigos saem)
    const cartoesEscondidos = ((): string[] => {
        try {
            const lido: unknown = JSON.parse(lerTexto(CHAVE_CARTOES_ESCONDIDOS) ?? "[]");
            return Array.isArray(lido) ? lido.filter((x): x is string => typeof x === "string").slice(-MAX_CARTOES_LEMBRADOS) : [];
        } catch {
            return []; // (texto estragado: começa sem nenhum escondido)
        }
    })();
    const chaveDoCartao = (nome: string): string => `${base?.id ?? 0}|${nome}`;
    function lembrarCartao(chave: string, escondido: boolean): void {
        const i = cartoesEscondidos.indexOf(chave);
        if (i >= 0) cartoesEscondidos.splice(i, 1);
        if (escondido) cartoesEscondidos.push(chave);
        if (cartoesEscondidos.length > MAX_CARTOES_LEMBRADOS) cartoesEscondidos.splice(0, cartoesEscondidos.length - MAX_CARTOES_LEMBRADOS);
        guardarTexto(CHAVE_CARTOES_ESCONDIDOS, JSON.stringify(cartoesEscondidos));
    }

    /** Um CARTÃO na leitura: uma caixa com o NOME (um botão: clicar manda o cartão ao chat) e o texto de dentro formatado. As [expressões] aparecem como estão escritas; viram resultado só no chat. */
    function caixaDoCartao(cartao: CartaoFicha, indice: number): HTMLElement {
        const caixa = document.createElement("div");
        caixa.className = "cartao-previa" + (cartao.erro ? " com-erro" : "");
        if (cartao.cor !== null) caixa.style.setProperty("--cor-cartao", corHex(cartao.cor)); // (a COR escrita no cartão; 08/12/2026)
        const botao = document.createElement("span");
        botao.className = "cartao-previa-nome";
        botao.dataset.cartao = String(indice);
        botao.setAttribute("role", "button");
        botao.textContent = cartao.nome;
        botao.title = cartao.erro ? `${cartao.nome}: ${cartao.erro}` : `Clique para mandar o cartão "${cartao.nome}" ao chat`;
        const corpo = document.createElement("div");
        corpo.className = "cartao-previa-corpo";
        // (o texto de um cartão costuma começar e terminar numa linha à parte: essas linhas em branco não aparecem)
        const comeco = /^\s*\n/.exec(cartao.texto)?.[0].length ?? 0;
        corpo.append(...blocosDoTexto(cartao.texto.slice(comeco).replace(/\s+$/, ""), cartao.posTexto.inicio + comeco));
        // O botão de ESCONDER/MOSTRAR o texto deste cartão, no canto DIREITO da caixa (só na leitura; o clique não manda o cartão ao chat nem sai da leitura). O ícone é a `.seta` do site (a mesma dos outros botões de recolher): ‹ apontando para a esquerda com o texto escondido e ▾ com ele à vista; GIRA suavemente entre os dois.
        const alternar = document.createElement("button");
        alternar.type = "button";
        alternar.className = "cartao-previa-alternar";
        alternar.dataset.alternarCartao = "";
        alternar.append(Object.assign(document.createElement("span"), { className: "seta" }));
        const chave = chaveDoCartao(cartao.nome);
        let animacao: Animation | null = null; // a animação em curso (um clique novo a interrompe)
        /** O estado FINAL: o texto escondido ou à vista, sem animação. */
        const aplicar = (escondido: boolean): void => {
            corpo.hidden = escondido;
            caixa.classList.toggle("escondido", escondido);
            corpo.style.overflow = "";
        };
        /** Esconde ou mostra o texto do cartão; com `animar` (um clique), a altura do texto cresce ou encolhe SUAVEMENTE. */
        const mostrarEstado = (escondido: boolean, animar = false): void => {
            alternar.classList.toggle("recolhido", escondido); // (a classe vira no instante do clique: a seta gira junto com a animação do texto)
            alternar.title = escondido ? "Mostrar o texto do cartão" : "Esconder o texto do cartão";
            alternar.setAttribute("aria-label", alternar.title);
            alternar.setAttribute("aria-expanded", String(!escondido));
            animacao?.cancel();
            animacao = null;
            if (!animar || window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof corpo.animate !== "function") return aplicar(escondido);
            // (esconder: o texto ainda ocupa lugar enquanto encolhe e só some no fim; mostrar: já aparece, mas cresce de 0 até a altura dele)
            if (!escondido) aplicar(false);
            const altura = corpo.offsetHeight;
            corpo.style.overflow = "hidden";
            const quadros: Keyframe[] = escondido ? [{ height: `${altura}px`, opacity: 1 }, { height: "0px", opacity: 0 }] : [{ height: "0px", opacity: 0 }, { height: `${altura}px`, opacity: 1 }];
            const atual = corpo.animate(quadros, { duration: DURACAO_CARTAO_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)" });
            animacao = atual;
            atual.onfinish = () => {
                aplicar(escondido);
                if (animacao === atual) animacao = null;
                agendarBarraDeRolagem();
            };
        };
        mostrarEstado(cartoesEscondidos.includes(chave));
        alternar.addEventListener("click", (e) => {
            e.stopPropagation();
            const escondido = alternar.getAttribute("aria-expanded") === "true"; // (o estado de DESTINO: vale também no meio de uma animação)
            mostrarEstado(escondido, true);
            lembrarCartao(chave, escondido);
        });
        caixa.append(botao, alternar, corpo);
        return caixa;
    }

    /**
     * A CAIXA DO CÁLCULO de uma rolagem (pedido do dono, 19/11/2026): ao passar o mouse no botão dela na leitura, aparece NA HORA, junto ao botão, com o nome, a fórmula como
     * foi escrita ("[1d20 + FOR]") e o cálculo já resolvido ("= 1d20 + 3"), ou o erro. Uma só caixa, criada aqui e posta no <body> (acima das janelas de ficha). Só texto puro (`textContent`).
     */
    const dicaDeRolagem = document.createElement("div");
    dicaDeRolagem.id = "editor-ficha-dica-rolagem";
    dicaDeRolagem.hidden = true;
    document.body.append(dicaDeRolagem);
    function esconderDicaDeRolagem(): void {
        dicaDeRolagem.hidden = true;
    }
    function mostrarDicaDeRolagem(botao: HTMLElement): void {
        const rolagem = ultimaAnalise?.rolagens[Number(botao.dataset.rolagem)];
        if (!rolagem) return esconderDicaDeRolagem();
        const linha = (classe: string, texto: string): HTMLElement => {
            const el = document.createElement("div");
            el.className = classe;
            el.textContent = texto;
            return el;
        };
        const linhas = [linha("dica-nome", rolagem.nome)];
        linhas.push(linha("dica-escrita", `[${rolagem.formula}]`));
        if (rolagem.erro !== null) linhas.push(linha("dica-erro", rolagem.erro));
        else if (rolagem.resolvida !== null && rolagem.resolvida !== rolagem.formula) linhas.push(linha("dica-conta", `= ${rolagem.resolvida}`)); // (só quando há o que calcular: variáveis trocadas por valores)
        dicaDeRolagem.replaceChildren(...linhas);
        // Mede com a caixa visível (ainda fora de vista) e então a põe: abaixo do botão, ou acima se não couber; sempre dentro da janela do navegador.
        dicaDeRolagem.style.left = "0px";
        dicaDeRolagem.style.top = "0px";
        dicaDeRolagem.hidden = false;
        const alvo = botao.getClientRects()[0] ?? botao.getBoundingClientRect(); // (um botão que quebra de linha tem vários retângulos: vale o primeiro)
        const folga = 6;
        const largura = dicaDeRolagem.offsetWidth;
        const altura = dicaDeRolagem.offsetHeight;
        const esquerda = Math.max(8, Math.min(alvo.left, window.innerWidth - largura - 8));
        const abaixo = alvo.bottom + folga;
        const topo = abaixo + altura <= window.innerHeight - 8 ? abaixo : Math.max(8, alvo.top - altura - folga);
        dicaDeRolagem.style.left = `${esquerda}px`;
        dicaDeRolagem.style.top = `${topo}px`;
    }

    /** Desenha a aba aberta já formatada: o texto de sempre, e cada CARTÃO como uma caixa (o texto é cortado onde os cartões começam e terminam). */
    function desenharPrevia(): void {
        esconderDicaDeRolagem(); // (os botões são refeitos: o que estava sob o mouse deixou de existir)
        const texto = campoTexto.value;
        const cartoes = (ultimaAnalise?.cartoes ?? []).map((cartao, indice) => ({ cartao, indice })).sort((x, y) => x.cartao.posTotal.inicio - y.cartao.posTotal.inicio);
        const pecas: HTMLElement[] = [];
        let cursor = 0;
        /**
         * O texto entre dois cartões (ou antes/depois de um): as LINHAS EM BRANCO que encostam num cartão não são desenhadas (08/12/2026, pedido do dono: os cartões ficavam
         * "muitas linhas um longe do outro"); a distância fica a margem de UMA linha do cartão (editorFichaJanelas.css). `depoisDeCartao`/`antesDeCartao`: de que lado há um cartão.
         */
        const pedacoDeTexto = (inicio: number, fim: number, depoisDeCartao: boolean, antesDeCartao: boolean): void => {
            let trecho = texto.slice(inicio, fim);
            if (depoisDeCartao) {
                const sobra = /^[ \t]*(?:\n[ \t]*)*(?:\n|$)/.exec(trecho)?.[0].length ?? 0; // (o resto da linha do fim do cartão e as linhas vazias seguintes)
                trecho = trecho.slice(sobra);
                inicio += sobra;
            }
            if (antesDeCartao) trecho = trecho.replace(/\n[ \t\n]*$/, ""); // (as linhas vazias antes do cartão)
            if (trecho.trim() !== "") pecas.push(...blocosDoTexto(trecho, inicio));
        };
        for (const { cartao, indice } of cartoes) {
            if (cartao.posTotal.inicio < cursor || cartao.posTotal.fim > texto.length) continue; // (cartões que se encostam, ou uma análise velha demais: ignora)
            if (cartao.posTotal.inicio > cursor) pedacoDeTexto(cursor, cartao.posTotal.inicio, pecas.length > 0 && cursor > 0, true);
            pecas.push(caixaDoCartao(cartao, indice));
            cursor = cartao.posTotal.fim;
        }
        if (cursor <= texto.length) {
            if (cartoes.length === 0) pecas.push(...blocosDoTexto(texto, 0)); // (sem cartões: o texto como sempre, inteiro)
            else pedacoDeTexto(cursor, texto.length, cursor > 0, false);
        }
        previa.replaceChildren(...pecas);
    }
    /** LEITOR: esta pessoa só pode ler e rolar a ficha (não editar nem salvar). Os botões de editar somem e o texto fica só na leitura. */
    let somenteLeitura = false;
    function aplicarSomenteLeitura(): void {
        somenteLeitura = !!base && !podeEditarFicha(base);
        botaoVer.hidden = somenteLeitura;
        botaoSalvar.hidden = somenteLeitura;
        campoNome.readOnly = somenteLeitura;
        campoTexto.readOnly = somenteLeitura;
        janela.classList.toggle("somente-leitura", somenteLeitura);
        if (somenteLeitura && previa.hidden) mostrarPrevia(true, false);
    }
    function mostrarPrevia(ligada: boolean, focar = true): void {
        if (somenteLeitura) ligada = true; // (o leitor nunca entra na edição)
        // O texto NÃO pode rolar ao trocar entre leitura e edição (clicar em "Editar", duplo clique, Esc): anota onde a área visível estava e devolve a MESMA posição depois da troca
        // (a leitura e o campo são duas áreas com rolagem própria; e focar o campo faria o navegador rolar até o cursor, no começo do texto: por isso `preventScroll`).
        const rolagem = elementoQueRola().scrollTop;
        previa.hidden = !ligada;
        esconderDicaDeRolagem(); // (a leitura some ou é refeita: a caixa do cálculo não pode ficar solta)
        botaoVer.setAttribute("aria-pressed", String(ligada));
        botaoVer.textContent = ligada ? "Editar" : "Confirmar"; // (na leitura: "Editar"; na edição: "Confirmar", que volta à leitura sem salvar)
        botaoVer.title = ligada ? "Editar o texto (ou dê um duplo clique no texto)" : "Confirmar: voltar à leitura (o que você escreveu continua; para gravar, use Salvar)";
        if (ligada) desenharPrevia();
        else if (focar) campoTexto.focus({ preventScroll: true });
        elementoQueRola().scrollTop = rolagem;
        camadaCores.scrollTop = campoTexto.scrollTop; // (a camada de cores acompanha o campo)
        agendarBarraDeRolagem(); // (a barra passa a acompanhar a leitura, ou o campo)
    }
    // A caixa do cálculo: aparece ao entrar num botão de rolagem da leitura e some ao sair dele (ou da leitura inteira, ou ao rolar o texto).
    previa.addEventListener("mouseover", (e) => {
        const botao = (e.target as HTMLElement).closest<HTMLElement>(".rolagem-previa");
        if (botao && previa.contains(botao)) mostrarDicaDeRolagem(botao);
        else esconderDicaDeRolagem();
    });
    previa.addEventListener("mouseleave", esconderDicaDeRolagem);
    previa.addEventListener("scroll", esconderDicaDeRolagem);
    botaoVer.addEventListener("mousedown", (e) => e.preventDefault()); // (o campo não perde o foco: senão a leitura ligaria sozinha e o clique a desligaria)
    botaoVer.addEventListener("click", () => mostrarPrevia(previa.hidden === true));

    // FORMATAÇÃO AUTOMÁTICA (pedido do dono): ao SAIR do campo de texto (clicar em outro lugar), ele passa a mostrar o texto já formatado (se há alguma
    // marca para formatar); clicar na leitura (ou focar o campo de novo) volta às marcas para editar. Não vale ao trocar de janela do sistema.
    const temFormatacao = (): boolean => formatarTexto(campoTexto.value).some((l) => l.nivel > 0 || l.pedacos.some((p) => p.negrito || p.italico));
    campoTexto.addEventListener("blur", () => {
        if (janela.hidden || !previa.hidden || !document.hasFocus()) return;
        if (temFormatacao()) mostrarPrevia(true, false);
    });
    campoTexto.addEventListener("focus", () => {
        if (!previa.hidden) mostrarPrevia(false, false); // o foco voltou ao campo (por teclado, por trocar de página...): sai da leitura
    });
    // Na leitura, UM clique no texto não faz nada (dá para selecionar e copiar); clicar numa ROLAGEM rola. Voltar a editar: DUPLO clique no texto ou o botão "Editar".
    previa.addEventListener("click", (e) => {
        const botao = (e.target as HTMLElement).closest<HTMLElement>("[data-rolagem]");
        if (botao) return rolar(Number(botao.dataset.rolagem)); // clicar numa ROLAGEM rola (e a leitura continua)
        const daCartao = (e.target as HTMLElement).closest<HTMLElement>("[data-rolar-expressao]");
        if (daCartao) {
            const [ci, ei] = (daCartao.dataset.expressaoCartao ?? "").split(":").map(Number);
            return rolarExpressao(ci, ei); // clicar numa rolagem de DENTRO de um cartão rola só ela
        }
        const cartao = (e.target as HTMLElement).closest<HTMLElement>("[data-cartao]");
        if (cartao) usarCartao(Number(cartao.dataset.cartao)); // clicar no nome de um CARTÃO o manda ao chat (e a leitura continua)
    });
    previa.addEventListener("dblclick", (e) => {
        if ((e.target as HTMLElement).closest("[data-rolagem], [data-cartao], [data-alternar-cartao], [data-rolar-expressao]")) return; // (o duplo clique numa rolagem ou num cartão não sai da leitura)
        mostrarPrevia(false);
    });

    /** ✕ da aba: tira a página do rascunho (pergunta antes se ela tem texto). A última página não pode ser excluída. */
    async function excluirAba(i: number): Promise<void> {
        if (rascunho.length <= 1 || !rascunho[i]) return;
        if (rascunho[i].texto.trim() !== "" && !(await opcoes.confirmarExcluirAba(rascunho[i].nome))) return;
        if (rascunho.length <= 1 || !rascunho[i]) return; // (a ficha pode ter mudado enquanto a caixa estava aberta)
        rascunho.splice(i, 1);
        if (i < abaAtual) abaAtual -= 1;
        abaAtual = Math.min(abaAtual, rascunho.length - 1);
        campoTexto.value = rascunho[abaAtual].texto;
        ajustarLimiteDoCampo();
        renderizarAbas();
        mostrarAviso("");
        atualizarTela();
        atualizarAssistente();
    }

    function mostrarConflito(ficha: Ficha): void {
        fecharAposSalvar = false; // (o salvamento foi bloqueado: nada de fechar)
        depoisDeFechar = null;
        maisNova = ficha;
        textoConflito.textContent = `Outra pessoa salvou esta ficha (agora na versão ${ficha.versao}). Para não apagar o trabalho dela, o seu salvamento foi bloqueado. Copie o que você escreveu, se quiser guardar, e carregue a versão atual.`;
        mostrarAviso("");
        atualizarTela();
    }

    /** O salvamento deu certo: a ficha que o servidor guardou é a nova base. */
    let fecharAposSalvar = false; // o salvamento em andamento veio de "Salvar e fechar": ao dar certo, a janela fecha
    let depoisDeFechar: (() => void) | null = null; // o que fazer quando a janela fechar de verdade ("Salvar e abrir a outra ficha": abre a outra assim que o salvamento der certo)
    let lerAposSalvar = false; // o salvamento em andamento foi pedido pelo BOTÃO Salvar: ao terminar, a ficha passa para o modo de LEITURA (pedido do dono)

    function salvou(ficha: Ficha): void {
        if (fecharAposSalvar) {
            fecharAposSalvar = false;
            fecharSemPerguntar(); // "Salvar e fechar": salvou, então fecha
            return;
        }
        carregar(ficha, true); // (o servidor pode ter limpado o texto: a janela mostra exatamente o que ficou guardado; continua na mesma aba)
        mostrarAviso("Ficha salva."); // (06/12/2026, pedido do dono: sem o número da versão; ele continua existindo por dentro, para a checagem de conflito)
        if (lerAposSalvar) {
            lerAposSalvar = false;
            mostrarPrevia(true, false);
            botaoVer.focus(); // (o foco fica DENTRO da janela, no botão "Editar": o Esc e o Ctrl+S só valem com o foco nela, e digitar não cai no campo escondido)
        }
        aplicarCoresDaFila(); // (as trocas de cor feitas enquanto este salvamento esperava o servidor)
    }

    /** `paraLer`: foi o BOTÃO Salvar (vai para a leitura ao terminar). O Ctrl+S não: quem salva com ele costuma estar digitando e continua editando. */
    function salvar(paraLer = false): void {
        if (!base || botaoSalvar.disabled) {
            fecharAposSalvar = false;
            depoisDeFechar = null;
            return;
        }
        lerAposSalvar = paraLer;
        const dados = { nome: campoNome.value, abas: rascunho.map((aba) => ({ ...aba })) };
        mostrarAviso("");
        const resultado = opcoes.aoSalvar(base.id, base.versao, dados);
        if (resultado === "enviada") {
            salvando = true;
            enviado = dados;
            atualizarTela();
        } else if (resultado.ok) {
            salvou(resultado.ficha);
        } else {
            fecharAposSalvar = false; // não salvou: a janela fica aberta com o aviso
            depoisDeFechar = null;
            mostrarAviso(
                resultado.erro === "nao_existe" ? "Essa ficha não existe mais." : resultado.erro === "texto_longo" ? `O texto passa de ${MAX_CARACTERES_TEXTO_FICHA} caracteres (somando todas as páginas).` : resultado.erro === "abas_invalidas" ? `A ficha precisa ter de 1 a ${MAX_ABAS_FICHA} páginas.` : "Esta ficha mudou. Feche e abra de novo.",
                true,
            );
        }
    }

    /** Fecha a janela sem perguntar nada. */
    // O TOKEN pelo qual a ficha foi aberta (duplo clique num token): as rolagens saem no chat com o ícone dele. Sem token (aberta pela aba Fichas da bolsa): null.
    let tokenDaAbertura: { id: number; nome: string } | null = null;
    function definirTokenDaAbertura(token: Token | null): void {
        tokenDaAbertura = token ? { id: token.id, nome: token.nome } : null; // (não aparece mais na janela: só serve para as rolagens saírem no chat com o ícone dele)
    }

    function fecharSemPerguntar(): void {
        trocasNaFila = [];
        const eraFixada = fixada;
        definirFixada(false, false); // (aqui a janela fecha de verdade: só acontece com uma ficha solta, ou quando a ficha foi excluída; o ✕ de uma fixada só a minimiza)
        definirTokenDaAbertura(null);
        janela.hidden = true;
        definirMinimizada(false); // (a próxima ficha abre normal)
        document.removeEventListener("keydown", aoTeclar, true);
        base = null;
        gancho.aoMudarAberta();
        if (eraFixada) gancho.aoMudarFixacao(); // (o gerente esquece esta fixada)
        maisNova = null;
        salvando = false;
        enviado = null;
        excluida = false;
        rascunho = [];
        const seguir = depoisDeFechar; // ("Salvar e abrir a outra ficha": agora que esta fechou, abre a outra)
        depoisDeFechar = null;
        seguir?.();
    }

    /** Põe outra ficha nesta janela. Com alterações não salvas, pergunta antes (descartar, salvar e abrir, ou cancelar): nada se perde sem a pessoa saber. */
    async function trocarPara(ficha: Ficha, token?: Token | null): Promise<void> {
        if (!base || janela.hidden || !sujo()) return api.abrir(ficha, token);
        const resposta = await opcoes.confirmarDescarte(!botaoSalvar.disabled, true);
        if (resposta === "cancelar") return;
        if (resposta === "descartar") return api.abrir(ficha, token);
        depoisDeFechar = () => api.abrir(ficha, token); // a janela só fecha quando o salvamento DER CERTO; se falhar, ela continua com o aviso e a outra ficha não abre
        fecharAposSalvar = true;
        salvar();
    }

    async function fechar(): Promise<void> {
        if (sujo()) {
            // "Salvar e fechar" só é oferecido quando dá para salvar agora (sem conflito, sem salvamento em andamento, ficha ainda existente).
            const resposta = await opcoes.confirmarDescarte(!botaoSalvar.disabled);
            if (resposta === "cancelar") return;
            if (resposta === "salvar") {
                fecharAposSalvar = true; // a janela só fecha quando o salvamento DER CERTO (`salvou`); se falhar, ela continua aberta com o aviso
                salvar();
                return;
            }
        }
        fecharSemPerguntar();
    }

    function aoTeclar(e: KeyboardEvent): void {
        // Com a caixa de confirmar (ou a das instruções) aberta por cima, o Esc e as teclas são DELAS.
        if (document.getElementById("confirmar")?.hidden === false || document.getElementById("ajuda-fichas")?.hidden === false) return;
        // A janela não é modal: com o foco FORA dela (no chat, por exemplo) estas teclas são de quem tem o foco.
        if (!janela.contains(document.activeElement)) return;
        if (e.target instanceof HTMLElement && e.target.dataset.renomeandoAba !== undefined) return; // renomeando uma aba: Enter e Esc são do campo dela
        if (e.key === "Escape") {
            e.stopPropagation(); // só esta janela fecha (a bolsa por baixo continua aberta)
            // Editando (o campo de texto à vista): o 1º Esc só volta para a VISUALIZAÇÃO (o que foi escrito fica no rascunho); o 2º Esc fecha a ficha.
            if (previa.hidden) {
                mostrarPrevia(true, false);
                painel.focus({ preventScroll: true }); // (o foco fica DENTRO da janela: é ele que faz o 2º Esc valer)
                return;
            }
            // FIXADA: o Esc só MINIMIZA (ela fica à vista; fechar de verdade é pelo ✕).
            if (fixada) {
                definirMinimizada(true);
                return;
            }
            void fechar();
        } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
            e.preventDefault(); // (sem isto o navegador abriria "Salvar página")
            salvar();
        }
    }

    for (const campo of [campoNome, campoTexto]) {
        campo.addEventListener("input", () => {
            if (campo === campoTexto && rascunho[abaAtual]) {
                rascunho[abaAtual].texto = campoTexto.value; // (o rascunho da aba aberta acompanha cada tecla)
                ajustarLimiteDoCampo();
            }
            mostrarAviso(""); // ("Ficha salva." já não vale: a pessoa voltou a escrever)
            atualizarTela();
            atualizarAssistente();
        });
    }
    botaoNovaAba.addEventListener("click", novaAba);

    // --- FIXAR: a ficha fica à vista. Fixada, ela NÃO fecha ao abrir outra ficha (a outra abre numa janela nova), o Esc só a MINIMIZA, e o gerente guarda o lugar, o tamanho e se estava
    // minimizada (reabre igual depois de recarregar). O ✕ e o botão Fechar de uma fixada só a MINIMIZAM: para fechar de verdade, solte-a (clicar em "Fixada") e feche. Limite: `MAX_FICHAS_FIXADAS` ao mesmo tempo. ---
    const botaoFixar = pegar<HTMLButtonElement>("editor-ficha-fixar");
    function definirFixada(valor: boolean, avisar = true): void {
        fixada = valor;
        painel.classList.toggle("fixada", valor);
        botaoFixar.setAttribute("aria-pressed", String(valor));
        botaoX.title = valor ? "A ficha está fixada e não fecha: para fechar, solte-a clicando no alfinete" : "Fechar a ficha (Esc)";
        // (O botão é só o ALFINETE desenhado, desde 06/12/2026: fixada, ele fica cheio de dourado; quem diz o estado é o aria-pressed, o title e o aria-label.)
        botaoFixar.setAttribute("aria-label", valor ? "Soltar a ficha (está fixada)" : "Fixar a ficha");
        botaoFixar.title = valor
            ? "Ficha FIXADA: não fecha ao abrir outra ficha e o Esc só a minimiza. Clique para soltar."
            : "Fixar a ficha: ela não fecha ao abrir outra ficha, o Esc só a minimiza, e ela lembra o lugar e o tamanho";
        if (avisar) gancho.aoMudarFixacao();
    }
    botaoFixar.addEventListener("click", () => {
        if (!fixada && gancho.quantasFixadas() >= MAX_FICHAS_FIXADAS) return mostrarAviso(`Já há ${MAX_FICHAS_FIXADAS} fichas fixadas. Solte uma delas (clicando no alfinete) para fixar esta.`, true);
        definirFixada(!fixada);
    });

    /** Onde a janela está (lugar, tamanho normal e se está minimizada). O tamanho vem do estilo guardado: minimizada, a janela mede só a barrinha. */
    function geometria(): GeometriaFicha {
        const largura = parseFloat(painel.style.getPropertyValue("--ficha-largura"));
        const altura = parseFloat(painel.style.getPropertyValue("--ficha-altura"));
        return {
            x: lugar?.x ?? painel.offsetLeft,
            y: lugar?.y ?? painel.offsetTop,
            largura: Number.isFinite(largura) ? largura : painel.offsetWidth,
            altura: Number.isFinite(altura) ? altura : painel.offsetHeight,
            minimizada: painel.classList.contains("minimizada"),
        };
    }
    /** Põe a janela (já visível) onde ela estava: o lugar, o tamanho e a barrinha. Tudo é limitado à tela de hoje (ela pode ter encolhido). */
    function aplicarGeometria(g: GeometriaFicha): void {
        posicionar(g.x, g.y);
        dimensionar(g.largura, g.altura);
        posicionar(g.x, g.y);
        if (g.minimizada) definirMinimizada(true); // (só a barrinha é aplicada: "restaurar" empurraria a janela para dentro da tela e ela não voltaria exatamente onde estava)
    }

    // --- A DIVISÓRIA entre o texto e o painel de variáveis e rolagens: arrastar muda a largura do painel; arrastada até o fim (o painel ficaria menor que `LATERAL_ESCONDE_ABAIXO`), ele se
    // ESCONDE e a divisória vira uma faixa invisível no canto direito: com o mouse em cima aparece um BOTÃO COM SETA (◂, como a aba de ocultar a barra de acesso rápido; 09/12/2026);
    // clicar nele (ou arrastá-lo para a esquerda) traz o painel de volta. Vale para todas as fichas. ---
    const divisoria = pegar("editor-ficha-divisoria");
    const corpo = pegar("editor-ficha-corpo");
    const CHAVE_LATERAL = "tabuleirinho.ficha.lateral"; // "oculta" ou a largura do painel em pixels
    const LATERAL_PADRAO = 470;
    const LATERAL_MIN = 260; // (menor que isto o painel das duas colunas não cabe: ele esconde)
    const LATERAL_ESCONDE_ABAIXO = 200;
    const TEXTO_MIN = 220; // (o texto sempre sobra pelo menos isto)
    let larguraLateral = LATERAL_PADRAO;
    let lateralOculta = false;
    {
        const guardada = lerTexto(CHAVE_LATERAL);
        if (guardada === "oculta") lateralOculta = true;
        else if (guardada !== null && Number.isFinite(Number(guardada)) && Number(guardada) >= LATERAL_MIN) larguraLateral = Number(guardada);
    }
    function aplicarLateral(): void {
        painel.classList.toggle("lateral-oculta", lateralOculta);
        painel.style.setProperty("--largura-lateral", `${Math.round(larguraLateral)}px`);
        divisoria.setAttribute("aria-expanded", String(!lateralOculta));
        divisoria.title = lateralOculta ? "Mostrar as variáveis e rolagens (clique, ou arraste para a esquerda)" : "Arraste para mudar a largura do painel; arraste até o fim para escondê-lo";
        divisoria.setAttribute("aria-label", lateralOculta ? "Mostrar as variáveis e rolagens" : "Divisória do painel de variáveis e rolagens"); // (a aba só tem a seta desenhada: o nome vai aqui)
        agendarBarraDeRolagem(); // (o texto mudou de largura)
    }
    aplicarLateral();
    let arrastandoDivisoria: { x0: number; moveu: boolean } | null = null;
    divisoria.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.stopPropagation(); // (o painel inteiro arrasta a janela: aqui é a divisória)
        e.preventDefault();
        arrastandoDivisoria = { x0: e.clientX, moveu: false };
        divisoria.setPointerCapture(e.pointerId);
    });
    divisoria.addEventListener("mousedown", (e) => e.preventDefault()); // (não tira o foco do campo de texto)
    divisoria.addEventListener("pointermove", (e) => {
        if (!arrastandoDivisoria) return;
        if (Math.abs(e.clientX - arrastandoDivisoria.x0) > 3) arrastandoDivisoria.moveu = true;
        if (!arrastandoDivisoria.moveu) return;
        const caixa = corpo.getBoundingClientRect();
        const bruta = caixa.right - e.clientX; // a largura que o painel teria com a divisória onde está o mouse
        if (bruta < LATERAL_ESCONDE_ABAIXO) lateralOculta = true;
        else {
            lateralOculta = false;
            larguraLateral = limitar(bruta, LATERAL_MIN, Math.max(LATERAL_MIN, caixa.width - TEXTO_MIN));
        }
        aplicarLateral();
    });
    const soltouDivisoria = (): void => {
        if (!arrastandoDivisoria) return;
        const foiClique = !arrastandoDivisoria.moveu;
        arrastandoDivisoria = null;
        if (foiClique && lateralOculta) lateralOculta = false; // (clicar na aba do canto traz o painel de volta; clicar na divisória aberta não esconde: é só para arrastar)
        aplicarLateral();
        guardarTexto(CHAVE_LATERAL, lateralOculta ? "oculta" : String(Math.round(larguraLateral)));
    };
    divisoria.addEventListener("pointerup", soltouDivisoria);
    divisoria.addEventListener("pointercancel", soltouDivisoria);

    // A camada de cores acompanha a rolagem do campo (os dois têm o mesmo tamanho e a mesma quebra de linha).
    campoTexto.addEventListener("scroll", () => {
        camadaCores.scrollTop = campoTexto.scrollTop;
        atualizarBarraDeRolagem();
    });
    previa.addEventListener("scroll", atualizarBarraDeRolagem);
    campoTexto.addEventListener("input", agendarBarraDeRolagem);
    new ResizeObserver(agendarBarraDeRolagem).observe(pegar("editor-ficha-area")); // (a janela foi redimensionada)
    // Arrastar o cursor da barra, ou clicar na trilha (rola uma "página"). O mousedown não tira o foco do campo (senão a leitura ligaria sozinha ao clicar na barra).
    barraDeRolagem.addEventListener("mousedown", (e) => e.preventDefault());
    polegarDaBarra.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        e.stopPropagation(); // (não conta como clique na trilha)
        const alvo = elementoQueRola();
        const inicioY = e.clientY;
        const inicioRolagem = alvo.scrollTop;
        polegarDaBarra.setPointerCapture(e.pointerId);
        const mover = (ev: PointerEvent): void => {
            const livre = barraDeRolagem.clientHeight - polegarDaBarra.offsetHeight;
            if (livre > 0) alvo.scrollTop = inicioRolagem + ((ev.clientY - inicioY) / livre) * (alvo.scrollHeight - alvo.clientHeight);
        };
        const soltar = (): void => {
            polegarDaBarra.removeEventListener("pointermove", mover);
            polegarDaBarra.removeEventListener("pointerup", soltar);
            polegarDaBarra.removeEventListener("pointercancel", soltar);
        };
        polegarDaBarra.addEventListener("pointermove", mover);
        polegarDaBarra.addEventListener("pointerup", soltar);
        polegarDaBarra.addEventListener("pointercancel", soltar);
    });
    barraDeRolagem.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        const alvo = elementoQueRola();
        const acima = e.clientY < polegarDaBarra.getBoundingClientRect().top;
        alvo.scrollTop += (acima ? -1 : 1) * alvo.clientHeight * 0.9;
    });
    // O nome de uma rolagem aceita o mouse: o clique ROLA (e destaca a rolagem na lista). O "mousedown" não pode tirar o foco do campo de texto.
    camadaCores.addEventListener("mousedown", (e) => {
        if ((e.target as HTMLElement).closest("[data-rolagem], [data-cartao]")) e.preventDefault();
    });
    camadaCores.addEventListener("click", (e) => {
        const nome = (e.target as HTMLElement).closest<HTMLElement>("[data-rolagem]");
        if (nome) return rolar(Number(nome.dataset.rolagem));
        const cartao = (e.target as HTMLElement).closest<HTMLElement>("[data-cartao]");
        if (cartao) usarCartao(Number(cartao.dataset.cartao));
    });
    // Os itens da lista de rolagens também rolam (clique, ou Enter/Espaço com o foco neles).
    listaRolagens.addEventListener("click", (e) => {
        const item = (e.target as HTMLElement).closest<HTMLElement>("li[data-rolagem]");
        if (item) rolar(Number(item.dataset.rolagem));
        const cartao = (e.target as HTMLElement).closest<HTMLElement>("li[data-cartao]"); // (um CARTÃO da lista: vai ao chat)
        if (cartao) usarCartao(Number(cartao.dataset.cartao));
    });
    listaRolagens.addEventListener("keydown", (e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        const item = (e.target as HTMLElement).closest<HTMLElement>("li[data-rolagem]");
        const cartao = (e.target as HTMLElement).closest<HTMLElement>("li[data-cartao]");
        if (!item && !cartao) return;
        e.preventDefault();
        if (item) rolar(Number(item.dataset.rolagem));
        else if (cartao) usarCartao(Number(cartao.dataset.cartao));
    });
    // CLIQUE DIREITO numa rolagem ou num cartão (no texto em leitura, nos nomes coloridos do campo ou na lista lateral): o MENU DE ROLAGEM (ui/menuRolagem.ts, o mesmo dos Dados) pergunta
    // "Rolar livre" (todos veem) ou "Rolar em modo mestre" (só o mestre e quem rolou veem; quem filtra é o SERVIDOR). Pedido do dono, 06/12/2026.
    const rolarComMenu = (e: MouseEvent): void => {
        const alvo = e.target as HTMLElement;
        const rolagem = alvo.closest<HTMLElement>("[data-rolagem]");
        // Uma [EXPRESSÃO] DENTRO de um cartão (11/12/2026): o menu do cartão + o tipo de dano ou de cura DESTA expressão.
        const expressao = alvo.closest<HTMLElement>("[data-expressao-cartao]");
        if (!rolagem && expressao) {
            const [indiceDoCartao, indiceDaExpressao] = (expressao.dataset.expressaoCartao ?? "").split(":").map(Number);
            if (ultimaAnalise?.cartoes[indiceDoCartao]?.expressoes[indiceDaExpressao]) {
                e.preventDefault();
                // (um BOTÃO de rolagem do cartão: o menu rola só ela, de mestre ou livre, e escolhe o tipo dela; uma conta sem dado: o menu do cartão + o tipo)
                if (expressao.dataset.rolarExpressao !== undefined) abrirMenuDeRolagem(e.clientX, e.clientY, (secreta) => rolarExpressao(indiceDoCartao, indiceDaExpressao, secreta), itensDeTipoDaExpressao(indiceDoCartao, indiceDaExpressao));
                else abrirMenuDeRolagem(e.clientX, e.clientY, (secreta) => usarCartao(indiceDoCartao, secreta), [...extrasDoCartao(indiceDoCartao), ...itensDeTipoDaExpressao(indiceDoCartao, indiceDaExpressao)], somenteLeitura ? undefined : linhaDeCoresDoCartao(indiceDoCartao));
                return;
            }
        }
        // O CARTÃO: o nome dele ou QUALQUER PARTE da caixa (o texto, o botão de esconder; 11/12/2026, pedido do dono: antes só o nome abria o menu).
        const cartao = rolagem ? null : (alvo.closest<HTMLElement>("[data-cartao]") ?? alvo.closest(".cartao-previa")?.querySelector<HTMLElement>("[data-cartao]") ?? null);
        if (!rolagem && !cartao) return; // (fora de uma rolagem ou de um cartão, o clique direito continua o do navegador: copiar, colar...)
        e.preventDefault();
        if (rolagem) {
            const indice = Number(rolagem.dataset.rolagem);
            const nome = ultimaAnalise?.rolagens[indice]?.nome;
            // ACESSO RÁPIDO (06/12/2026): o 3º item põe ou tira esta rolagem da BARRA DE ACESSO RÁPIDO (no pé do mapa, teclas 1 a 9).
            const extras =
                base && nome !== undefined
                    ? (() => {
                          const ficha = base.id;
                          const naFaixa = opcoes.estaNoAcessoRapido(ficha, abaAtual, nome);
                          const item = { ficha, aba: abaAtual, indice, nome, token: tokenDaAbertura?.id ?? null };
                          return [
                              naFaixa
                                  ? { titulo: "Tirar do acesso rápido", acao: () => opcoes.aoAlternarAcessoRapido(item, false) }
                                  : { titulo: "Adicionar ao acesso rápido", dica: "Um espaço na barra do pé do mapa (teclas 1 a 9)", acao: () => opcoes.aoAlternarAcessoRapido(item, true) },
                          ];
                      })()
                    : [];
            abrirMenuDeRolagem(e.clientX, e.clientY, (secreta) => rolar(indice, secreta), [...extras, ...itensDeTipoDaRolagem(indice)]);
        }
        else if (cartao) {
            const indice = Number(cartao.dataset.cartao);
            // A COR do cartão (08/12/2026, pedido do dono): a linha de cores embaixo do menu (as da barra rápida). Só quem pode editar a ficha.
            // O ACESSO RÁPIDO (08/12/2026, pedido do dono): o cartão também vai para a barra do pé do mapa (teclas 1 a 9), como uma rolagem.
            abrirMenuDeRolagem(e.clientX, e.clientY, (secreta) => usarCartao(indice, secreta), extrasDoCartao(indice), somenteLeitura ? undefined : linhaDeCoresDoCartao(indice));
        }
    };

    /** Os itens do ACESSO RÁPIDO no menu de um cartão (o cartão também vai para a barra do pé do mapa, teclas 1 a 9). */
    function extrasDoCartao(indice: number): ItemExtraDoMenuDeRolagem[] {
        const nome = ultimaAnalise?.cartoes[indice]?.nome;
        if (!base || nome === undefined) return [];
        const item = { ficha: base.id, aba: abaAtual, indice, nome, token: tokenDaAbertura?.id ?? null, cartao: true };
        return opcoes.estaNoAcessoRapido(base.id, abaAtual, nome, true)
            ? [{ titulo: "Tirar do acesso rápido", acao: () => opcoes.aoAlternarAcessoRapido(item, false) }]
            : [{ titulo: "Adicionar ao acesso rápido", dica: "Um espaço na barra do pé do mapa (teclas 1 a 9)", acao: () => opcoes.aoAlternarAcessoRapido(item, true) }];
    }

    /**
     * As CORES do menu do clique direito de um cartão: a PALETA_DE_CORES, "sem cor" (o verde-água) e "Outra cor" (o seletor livre; 10/12/2026, pedido do dono: "mais cores e
     * paleta"). A cor de agora fica marcada. Cada troca SALVA a ficha, então a cor do seletor livre só vale quando a caixa dele FECHA (e não a cada movimento do mouse).
     */
    function linhaDeCoresDoCartao(indice: number): HTMLElement | undefined {
        const cartao = ultimaAnalise?.cartoes[indice];
        if (!cartao) return undefined;
        const caixa = document.createElement("div");
        caixa.className = "acesso-rapido-personalizar"; // (o mesmo visual da cor de um espaço do acesso rápido)
        caixa.append(
            ...coresDoMenu({
                titulo: "Cor do cartão",
                atual: cartao.cor,
                dicaSem: "Cor padrão",
                aoVivo: false,
                aoEscolher(cor) {
                    fecharMenuDeRolagem();
                    mudarCorDoCartao(indice, cor);
                },
            }),
        );
        return caixa;
    }

    /**
     * O TIPO DO EFEITO no menu do clique direito de uma rolagem (11/12/2026, pedidos do dono): "Tipo de dano ▸" e "Tipo de cura ▸" abrem um PAINEL AO LADO (como "Luz ▸"
     * e "Add condição ▸" no menu do token) com "Comum" e os tipos de TIPOS_DE_DANO / TIPOS_DE_CURA; o de agora fica marcado. "Tirar o efeito" só aparece com uma tag.
     * O tipo escolhe a ANIMAÇÃO no token quando o número é arrastado até ele. Só quem pode editar a ficha. Os tipos vêm SEPARADOS POR GRUPO (pedido do dono, 11/12/2026:
     * "igual ao das instruções"), na ordem de GRUPOS_DE_DANO / GRUPOS_DE_CURA.
     */
    function itensDeTipoDaRolagem(indice: number): ItemExtraDoMenuDeRolagem[] {
        return itensDeTipo({ ler: () => ultimaAnalise?.rolagens[indice], chave: `tipo:${indice}` });
    }
    /**
     * O MESMO menu de tipo para uma [expressão] DENTRO DE UM CARTÃO (11/12/2026, pedido do dono: "cartões podem ter rolagens de dano"): o clique direito numa
     * expressão do cartão abre o menu do cartão com "Tipo de dano ▸" e "Tipo de cura ▸" dessa expressão.
     */
    function itensDeTipoDaExpressao(cartao: number, expressao: number): ItemExtraDoMenuDeRolagem[] {
        return itensDeTipo({ ler: () => ultimaAnalise?.cartoes[cartao]?.expressoes[expressao], chave: `tipo:${cartao}:${expressao}` });
    }
    function itensDeTipo(alvo: AlvoDoTipo): ItemExtraDoMenuDeRolagem[] {
        const rolagem = alvo.ler();
        if (!rolagem || somenteLeitura) return [];
        const opcoes = (efeito: EfeitoDeRolagem, grupos: readonly string[], lista: readonly { id: string; nome: string; dica: string; grupo: string }[]): OpcaoDoLado[] => [
            { titulo: "Comum", dica: efeito === "dano" ? "Dano sem tipo: {dano}" : "Cura sem tipo: {cura}", marcado: rolagem.efeito === efeito && rolagem.tipoDoEfeito === null, acao: () => mudarTipo(alvo, efeito, null) },
            ...grupos.flatMap((g) =>
                lista
                    .filter((x) => x.grupo === g)
                    .map((x) => ({ titulo: x.nome, grupo: g, dica: `${x.dica}: {${efeito}:${x.id}}`, marcado: rolagem.efeito === efeito && rolagem.tipoDoEfeito === x.id, acao: () => mudarTipo(alvo, efeito, x.id) })),
            ),
        ];
        return [
            { titulo: "Tipo de dano ▸", dica: "A animação no token quando este número tira vida. Use na rolagem de DANO, não na de ataque", lado: { titulo: "Tipo de dano", opcoes: opcoes("dano", GRUPOS_DE_DANO, TIPOS_DE_DANO) } },
            { titulo: "Tipo de cura ▸", dica: "A animação no token quando este número cura. Use na rolagem de CURA, não na de ataque", lado: { titulo: "Tipo de cura", opcoes: opcoes("cura", GRUPOS_DE_CURA, TIPOS_DE_CURA) } },
            ...(rolagem.efeito !== null ? [{ titulo: "Tirar o efeito", dica: "Sem tag: o número arrastado tira vida, com a animação comum", acao: () => mudarTipo(alvo, null, null) }] : []),
        ];
    }

    /**
     * Muda o TIPO DO EFEITO de uma rolagem: troca a etiqueta logo depois do "]" no TEXTO da ficha (`{dano:fogo}`, `{cura}`, ou nada). Como a cor do cartão: se a ficha
     * não tinha outras mudanças, SALVA na hora; durante um salvamento, a troca entra na FILA.
     */
    function mudarTipo(alvo: AlvoDoTipo, efeito: EfeitoDeRolagem | null, tipo: string | null, salvarDepois = true): void {
        const rolagem = alvo.ler();
        if (!rolagem || somenteLeitura) return;
        const estavaSalva = !sujo();
        const texto = campoTexto.value;
        const { inicio, fim } = "posFormula" in rolagem ? rolagem.posFormula : rolagem.pos; // (do "[" até o fim da etiqueta, se havia: igual na rolagem e na expressão do cartão)
        const fecha = texto.lastIndexOf("]", fim - 1); // (a etiqueta nunca tem "]": o último "]" é o que fecha a fórmula)
        if (fecha < inicio) return;
        const etiqueta = efeito === null ? "" : `{${efeito}${tipo ? `:${tipo}` : ""}}`;
        campoTexto.value = texto.slice(0, fecha + 1) + etiqueta + texto.slice(fim);
        campoTexto.dispatchEvent(new Event("input")); // (o rascunho, a análise e a leitura se refazem como numa digitação)
        if (salvando) {
            trocasNaFila = trocasNaFila.filter((x) => x.aba !== abaAtual || x.chave !== alvo.chave);
            trocasNaFila.push({ aba: abaAtual, chave: alvo.chave, refazer: () => mudarTipo(alvo, efeito, tipo, false) });
            return;
        }
        if (estavaSalva && salvarDepois) salvar(!previa.hidden);
    }

    // TROCAS DE COR NA FILA (10/12/2026; bug contado pelo dono: "troquei a de cima, após tentar trocar a de baixo não foi"). Cada troca salva a ficha; ONLINE, enquanto a
    // resposta do servidor não chega, o Salvar fica desligado (a 2ª troca não salvava) e, quando a resposta chega, a janela recarrega a versão do servidor (a 2ª troca
    // sumia do texto). Agora a troca feita nesse intervalo aparece na hora, entra nesta fila e, quando o salvamento termina (`salvou`), é refeita e salva.
    // (11/12/2026: a fila guarda também as trocas de TIPO DO EFEITO das rolagens; cada entrada sabe se refazer, e a `chave` diz qual troca ela substitui.)
    let trocasNaFila: { aba: number; chave: string; refazer: () => void }[] = [];

    /**
     * Muda a COR de um cartão: escreve (ou troca, ou tira) a marca `{cor}` logo depois do nome, no TEXTO da ficha (é dele que o servidor lê a cor, ao mandar o cartão
     * ao chat). As cores com nome (CORES_CARTAO) vão pelo nome (`{vermelho}`); as outras, pelo código (`{#2a5bb8}`).
     * Se a ficha não tinha outras mudanças, ela é SALVA na hora (a cor vale já); senão, entra junto com as outras e vale ao Salvar. `salvarDepois` = false: só escreve.
     */
    function mudarCorDoCartao(indice: number, cor: number | null, salvarDepois = true): void {
        const cartao = ultimaAnalise?.cartoes[indice];
        if (!cartao || somenteLeitura) return;
        const estavaSalva = !sujo();
        const marca = cor === null ? "" : `{${CORES_CARTAO.find((c) => c.cor === cor)?.nome ?? corHex(cor)}}`;
        const texto = campoTexto.value;
        const [inicio, fim] = cartao.posCor ? [cartao.posCor.inicio, cartao.posCor.fim] : [cartao.posNome.fim, cartao.posNome.fim];
        campoTexto.value = texto.slice(0, inicio) + marca + texto.slice(fim);
        campoTexto.dispatchEvent(new Event("input")); // (o rascunho, a análise e a leitura se refazem como numa digitação)
        if (salvando) {
            // Um salvamento ainda espera o servidor: esta troca entra na FILA (a mais nova de cada cartão vale) e é refeita quando ele terminar.
            trocasNaFila = trocasNaFila.filter((x) => x.aba !== abaAtual || x.chave !== `cor:${indice}`);
            trocasNaFila.push({ aba: abaAtual, chave: `cor:${indice}`, refazer: () => mudarCorDoCartao(indice, cor, false) });
            return;
        }
        if (estavaSalva && salvarDepois) salvar(!previa.hidden);
    }

    /** O salvamento terminou: refaz as trocas de cor que ficaram na FILA (as desta página) e salva de novo, de uma vez. */
    function aplicarCoresDaFila(): void {
        const fila = trocasNaFila.filter((x) => x.aba === abaAtual);
        trocasNaFila = [];
        if (fila.length === 0) return;
        for (const x of fila) x.refazer();
        if (sujo()) salvar(!previa.hidden);
    }
    previa.addEventListener("contextmenu", rolarComMenu);
    camadaCores.addEventListener("contextmenu", rolarComMenu);
    listaRolagens.addEventListener("contextmenu", rolarComMenu);
    botaoSalvar.addEventListener("click", () => salvar(true));
    // O ✕ do alto e o botão Fechar fazem o mesmo que o Esc: fecham a ficha (com a pergunta, se há alterações não salvas). EXCETO numa ficha FIXADA: ali só MINIMIZAM (ela nunca fecha sem antes ser solta,
    // clicando em "Fixada"; o botão de fixar continua à vista na barrinha).
    // O ✕ e o "Fechar" de uma ficha FIXADA não fecham nem minimizam: só AVISAM por quê (pedido do dono, 08/12/2026; antes minimizavam sem dizer nada). Para
    // minimizar há o botão –; para fechar, solte-a no alfinete. (No celular não há fixar: o ✕ fecha de verdade.)
    // (11/12/2026, pedido do dono) Além do aviso, o ALFINETE PISCA, para mostrar onde soltar a ficha. A classe sai e volta (com uma leitura de tamanho no meio, que
    // obriga o navegador a "ver" a troca): assim a animação recomeça a cada tentativa.
    const piscarAlfinete = (): void => {
        botaoFixar.classList.remove("piscando");
        void botaoFixar.offsetWidth;
        botaoFixar.classList.add("piscando");
    };
    botaoFixar.addEventListener("animationend", () => botaoFixar.classList.remove("piscando"));
    const pedirFechar = (): void => {
        if (fixada && !telaPequena.matches) {
            opcoes.avisar(`A ficha "${campoNome.value.trim() || "sem nome"}" está FIXADA e não pode ser fechada. Para fechar, solte-a no alfinete.`);
            piscarAlfinete();
        } else void fechar();
    };
    botaoFechar.addEventListener("click", pedirFechar);
    botaoX.addEventListener("click", pedirFechar);
    botaoRecarregar.addEventListener("click", () => {
        if (!maisNova) return;
        carregar(maisNova, true);
        mostrarAviso(`Versão ${base?.versao} carregada.`);
    });

    const api: JanelaFicha = {
        raiz,
        trocarPara,
        abrir(ficha, token, semFoco = false) {
            definirMinimizada(false); // (abrir uma ficha é querer vê-la: sai da barrinha, de volta onde estava)
            // A MESMA ficha já aberta (por outro token, ou de novo pela bolsa): só traz a janela e troca o token, se veio um (carregar de novo poderia descartar o que a pessoa escreveu e ainda não salvou).
            if (base && !janela.hidden && base.id === ficha.id) {
                // (confere de novo se esta pessoa pode editar: se a janela nasceu "só leitura" antes de o servidor dizer que ela é mestre, abrir de novo a conserta)
                aplicarSomenteLeitura();
                if (token) definirTokenDaAbertura(token);
                voltarAoInicio(); // (página 1 e topo, também quando já estava aberta)
                // O duplo clique num documento chama `abrir` DUAS vezes (o 2º clique devolve o foco ao documento da bolsa e abre de novo): a 2ª chamada não pode tirar o cursor do campo de uma ficha
                // VAZIA (a recém-criada: é para escrever). Ficha com texto: o foco vai para a janela, como sempre.
                if (!semFoco && !janela.contains(document.activeElement)) {
                    if (previa.hidden && rascunho.every((a) => a.texto.trim() === "")) campoTexto.focus({ preventScroll: true });
                    else painel.focus({ preventScroll: true });
                }
                return;
            }
            definirTokenDaAbertura(token ?? null);
            carregar(ficha); // (já na página 1)
            voltarAoTopo(); // (antes de escolher o modo: `mostrarPrevia` devolve a rolagem que encontrar, e a da ficha anterior não pode passar para esta)
            mostrarAviso("");
            janela.hidden = false;
            aplicarTamanhoGuardado(); // (o tamanho que a pessoa escolheu da última vez; sem escolha vale o padrão do CSS)
            colocarNaTela(); // (depois de mostrar: só então dá para medir o tamanho da janela)
            gancho.aoMudarAberta();
            document.addEventListener("keydown", aoTeclar, true);
            // A ficha abre NO MODO QUE O TEXTO PEDE (leitura, se tem formatação; senão o campo), tanto por um TOKEN quanto pela lista de fichas da bolsa (pedido do dono: o duplo
            // clique no documento não pode cair direto na edição). O foco vai para a JANELA, não para o campo: assim o Esc fecha (quem clicou sem querer não fica preso) e nada
            // troca de modo sozinho. (Antes o foco ia para o campo, o navegador o tirava logo depois por causa do 2º clique, a leitura aparecia, e o foco devolvido ao campo a
            // trocava de novo por edição: o "pisca" de leitura para edição.)
            // Exceção: uma ficha VAZIA (a recém-criada) abre no campo, com o cursor, porque o que a pessoa quer ali é escrever.
            aplicarSomenteLeitura();
            const vazia = !somenteLeitura && rascunho.every((a) => a.texto.trim() === "");
            if (vazia) {
                mostrarPrevia(false, false);
                if (!semFoco) campoTexto.focus();
            } else if (semFoco) {
                mostrarPrevia(true, false); // (restaurando uma fixada ao carregar a página: não rouba o foco de quem está usando o jogo)
            } else {
                // Aberta por um TOKEN (duplo clique): SEMPRE na leitura (pedido do dono), mesmo sem formatação: a pessoa quer consultar/rolar, não editar. Para editar: duplo clique
                // no texto ou o botão "Editar". Pela lista da bolsa TAMBÉM na leitura (08/12/2026, pedido do dono: sem formatação ela abria editando).
                mostrarPrevia(true, false);
                painel.focus({ preventScroll: true });
                window.setTimeout(() => {
                    if (!janela.hidden && !janela.contains(document.activeElement)) painel.focus({ preventScroll: true }); // (o navegador ainda pode mover o foco para o fundo com o fim do clique)
                }, 80);
            }
            agendarBarraDeRolagem();
            // No DUPLO CLIQUE de um documento, o 1º clique abre a janela e o 2º chegaria nela: se um botão dela (como "Fechar") estiver bem onde
            // o mouse está, a ficha abriria e fecharia na hora. Por isso a janela ignora o mouse por um instante depois de abrir (o 2º clique
            // passa para o documento, que apenas a abre de novo).
            painel.style.pointerEvents = "none"; // (o painel é quem pega o mouse: a "janela" é só a camada que cobre a tela)
            window.setTimeout(() => {
                painel.style.pointerEvents = "";
            }, 400);
        },
        get idAberto() {
            return base ? base.id : null;
        },
        get aberta() {
            return !janela.hidden;
        },
        get fixada() {
            return fixada;
        },
        definirFixada,
        geometria,
        aplicarGeometria,
        valoresMudaram(id) {
            if (!janela.hidden && base?.id === id) atualizarAssistente();
        },
        tokensMudaram() {
            if (!janela.hidden) desenharTokensDaFicha();
        },
        papelMudou() {
            if (!janela.hidden && base) aplicarSomenteLeitura(); // (virou mestre: os botões de editar voltam; deixou de ser: a janela passa à leitura)
        },
        fichaMudou(ficha) {
            if (!base || ficha.id !== base.id) return;
            // O mestre mudou o que esta pessoa pode fazer com a ficha (de leitor para editor, por exemplo): a janela se ajusta NA HORA, sem fechar.
            if (ficha.nivel !== base.nivel) {
                base = { ...base, nivel: ficha.nivel };
                aplicarSomenteLeitura();
            }
            // O que chegou é o resultado do MEU salvamento? (mesma versão seguinte e o mesmo conteúdo que eu mandei, já limpo.)
            const abasEnviadas = enviado ? normalizarAbas(enviado.abas) : null;
            const ehMinha =
                salvando &&
                enviado !== null &&
                abasEnviadas !== null &&
                ficha.versao >= base.versao &&
                ficha.nome === normalizarNomeFicha(ficha.id, enviado.nome) &&
                abasIguais(ficha.abas, abasEnviadas);
            if (ehMinha) return salvou(ficha);
            if (ficha.versao <= base.versao) return; // notícia velha (ou a mesma versão que já tenho)
            if (!sujo() && !salvando) {
                // Eu não tinha mudado nada: a janela só se atualiza.
                carregar(ficha, true);
                mostrarAviso(`Atualizada: outra pessoa salvou a versão ${ficha.versao}.`);
            } else {
                mostrarConflito(ficha); // eu tinha mudanças: não as apago; o salvamento fica bloqueado até eu decidir
            }
        },
        conflito(ficha) {
            if (!base || ficha.id !== base.id) return;
            trocasNaFila = []; // (as trocas continuam no texto, à vista: a pessoa decide o que fazer com o conflito)
            salvando = false;
            enviado = null;
            mostrarConflito(ficha);
        },
        fichaExcluida(id) {
            if (!base || id !== base.id) return;
            if (!sujo()) return fecharSemPerguntar(); // nada a perder: a janela só fecha
            excluida = true;
            salvando = false;
            enviado = null;
            maisNova = null;
            textoConflito.textContent = "Esta ficha foi excluída. O que você escreveu continua aqui: copie, se quiser guardar. Ao fechar a janela, o texto se perde.";
            mostrarAviso("");
            atualizarTela();
        },
        recusada(motivo) {
            if (!salvando && !aguardandoRolagem) return;
            fecharAposSalvar = false; // o servidor recusou: a janela continua aberta
            depoisDeFechar = null;
            aguardandoRolagem = false;
            salvando = false;
            enviado = null;
            trocasNaFila = []; // (as trocas continuam no texto: valem ao Salvar)
            mostrarAviso(motivo, true);
            atualizarTela();
        },
    };
    return api;
}

// =====================================================================
// O GERENTE DAS JANELAS DE FICHA. Há até `MAX_FICHAS_FIXADAS` (5) janelas FIXADAS (que ficam à vista) mais UMA solta, que troca de ficha a cada abertura (como era antes de existir "fixar").
//   - Abrir uma ficha: se alguma janela já a mostra, ela vem para a frente (sem descartar o que está escrito); senão vai para a janela solta; senão para uma janela nova.
//   - Cada janela extra é uma CÓPIA do HTML da primeira (tirada antes de ligar qualquer coisa a ela) e fica escondida depois de fechada, para ser reaproveitada.
//   - Pegar numa janela a põe na frente das outras (o z-index vai de 50 a 55, abaixo das instruções (56), da telinha do tipo (57), do menu das abas (59) e da caixa de confirmar (60)).
//   - As FIXADAS são guardadas no navegador (qual ficha, onde estava, o tamanho e se estava minimizada) e reabertas quando a mesa chega do servidor (`restaurarFixadas`).
// =====================================================================

const CHAVE_FIXADAS = "tabuleirinho.ficha.fixadas";
const Z_BASE_FICHAS = 50;
const AFASTAMENTO_JANELAS = 28; // px de diferença (para baixo e para a direita) entre a posição inicial de uma janela e a da anterior

/** Uma cor 0xRRGGBB como "#rrggbb" (para o CSS; a cor do cartão, 08/12/2026). */
const corHex = (cor: number): string => `#${cor.toString(16).padStart(6, "0")}`;

export function criarEditorFicha(opcoes: OpcoesEditorFicha): EditorFicha {
    const primeira = document.getElementById("editor-ficha") as HTMLElement;
    const molde = primeira.cloneNode(true) as HTMLElement; // (copiado ANTES de ligar qualquer coisa à primeira janela: serve de molde das extras)
    const janelas: JanelaFicha[] = [];
    const daFrente: JanelaFicha[] = []; // da de trás para a da frente
    let restaurando = false; // enquanto reabre as fixadas, o que as janelas avisam não deve apagar o que está guardado
    let jaRestaurou = false; // só depois da restauração é que se guarda o conjunto das fixadas (assim o que estava guardado nunca é apagado antes de ser lido; e no modo local, que não chama a restauração, nada é guardado)

    const idsAbertos = (): number[] => janelas.flatMap((j) => (j.idAberto === null ? [] : [j.idAberto]));

    /** Põe a janela na frente das outras (cada uma tem um z-index próprio, de 50 para cima). */
    function frente(janela: JanelaFicha): void {
        const posicao = daFrente.indexOf(janela);
        if (posicao >= 0) daFrente.splice(posicao, 1);
        daFrente.push(janela);
        daFrente.forEach((j, n) => (j.raiz.style.zIndex = String(Z_BASE_FICHAS + n)));
    }

    /** Guarda no navegador as janelas fixadas (qual ficha e onde estão). */
    function salvarFixadas(): void {
        if (restaurando || !jaRestaurou) return;
        const lista = janelas.flatMap((j) => (j.fixada && j.idAberto !== null ? [{ id: j.idAberto, ...j.geometria() }] : []));
        try {
            localStorage.setItem(CHAVE_FIXADAS, JSON.stringify(lista));
        } catch {
            /* sem armazenamento: tudo bem */
        }
    }

    /** As fixadas guardadas (o que não tiver a forma certa é ignorado: o navegador guardou, mas qualquer coisa pode ter mexido). */
    function lerFixadas(): Array<{ id: number } & GeometriaFicha> {
        try {
            const bruto: unknown = JSON.parse(localStorage.getItem(CHAVE_FIXADAS) ?? "[]");
            if (!Array.isArray(bruto)) return [];
            const validas: Array<{ id: number } & GeometriaFicha> = [];
            for (const g of bruto) {
                if (g && typeof g === "object" && Number.isInteger(g.id) && [g.x, g.y, g.largura, g.altura].every((n) => typeof n === "number" && Number.isFinite(n)) && typeof g.minimizada === "boolean") {
                    validas.push({ id: g.id, x: g.x, y: g.y, largura: g.largura, altura: g.altura, minimizada: g.minimizada });
                }
            }
            return validas.slice(0, MAX_FICHAS_FIXADAS);
        } catch {
            return [];
        }
    }

    function criarJanela(raiz: HTMLElement): JanelaFicha {
        const janela: JanelaFicha = criarJanelaFicha(raiz, opcoes, {
            aoMudarAberta: () => opcoes.aoMudarAbertas(idsAbertos()),
            aoMudarFixacao: salvarFixadas,
            aoAtivar: () => frente(janela),
            deslocamento: () => AFASTAMENTO_JANELAS * Math.max(0, janelas.indexOf(janela)),
            quantasFixadas: () => janelas.filter((j) => j.fixada).length,
        });
        janelas.push(janela);
        daFrente.push(janela);
        return janela;
    }
    /** Uma janela nova, copiada do molde e posta logo depois da última no HTML. */
    function janelaNova(): JanelaFicha {
        const copia = molde.cloneNode(true) as HTMLElement;
        janelas[janelas.length - 1].raiz.after(copia);
        return criarJanela(copia);
    }
    criarJanela(primeira);

    return {
        abrir(ficha, token) {
            const dela = janelas.find((j) => j.idAberto === ficha.id);
            const solta = dela ? undefined : janelas.find((j) => j.aberta && !j.fixada);
            const alvo = dela ?? solta ?? janelas.find((j) => !j.aberta) ?? janelaNova();
            if (solta) void solta.trocarPara(ficha, token); // (a janela solta vai mudar de ficha: se há alterações não salvas, ela pergunta antes)
            else alvo.abrir(ficha, token);
            frente(alvo);
        },
        get idsAbertos() {
            return idsAbertos();
        },
        restaurarFixadas(buscar) {
            if (jaRestaurou) return;
            if (window.matchMedia("(max-width: 700px)").matches) return; // (no celular as fixadas do computador não reabrem: cada ficha ocuparia a tela toda; e nada é guardado por cima)
            restaurando = true;
            try {
                for (const g of lerFixadas()) {
                    const ficha = buscar(g.id);
                    if (!ficha || janelas.some((j) => j.idAberto === g.id)) continue; // (a ficha foi excluída, ou já está aberta)
                    const alvo = janelas.find((j) => !j.aberta) ?? janelaNova();
                    alvo.abrir(ficha, null, true); // (sem tirar o foco de quem está usando o jogo)
                    alvo.definirFixada(true, false);
                    alvo.aplicarGeometria(g);
                    frente(alvo);
                }
            } finally {
                restaurando = false;
                jaRestaurou = true;
            }
            salvarFixadas(); // (o que sobrou: as fichas que já não existem saem da lista guardada)
        },
        fichaMudou: (ficha) => janelas.forEach((j) => j.fichaMudou(ficha)),
        valoresMudaram: (id) => janelas.forEach((j) => j.valoresMudaram(id)),
        conflito: (ficha) => janelas.forEach((j) => j.conflito(ficha)),
        fichaExcluida: (id) => janelas.forEach((j) => j.fichaExcluida(id)),
        recusada: (motivo) => janelas.forEach((j) => j.recusada(motivo)),
        tokensMudaram: () => janelas.forEach((j) => j.tokensMudaram()),
        papelMudou: () => janelas.forEach((j) => j.papelMudou()),
    };
}
