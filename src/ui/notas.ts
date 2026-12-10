// =====================================================================
// A ABA "NOTAS" da coluna da direita (06/12/2026, pedido do dono): cartas, pergaminhos e anotações.
//
// A nota também tem um DESENHO (06/12/2026): lápis, borracha e cor, POR CIMA do texto, no mesmo papel (ui/desenhoNota.ts). Na edição, o MODO diz quem recebe
// o mouse: "Escrever" (o texto) ou "Desenhar" (o desenho, até por cima das letras).
//
// A JANELA abre grande e no meio da tela, ou onde a pessoa a deixou da última vez (arrastando); a alça do canto inferior direito muda o tamanho (o navegador lembra os dois).
//
// A aba mostra a LISTA (como uma PILHA: a criada por último em cima), com "+ Criar nota" e o tipo da nota nova. Clicar numa nota abre a JANELA DA NOTA (pedido do dono:
// "bem parecido com as fichas"), que se arrasta pela barra de cima e fecha no ✕ ou no Esc. Dentro dela, a FOLHA tem o visual do tipo (papel de anotação,
// de carta ou de pergaminho) tanto na LEITURA quanto na EDIÇÃO (pedido do dono: editar mantendo a estilização final): editar troca o texto formatado
// por um título e um texto editáveis EM CIMA DO MESMO PAPEL, com a mesma letra; trocar o tipo na edição troca o papel na hora.
//
// Este módulo só DESENHA e avisa (callbacks). Os dados vêm do main.ts (`receberTodas`, `receber`, `remover`), que fala com o servidor. Online, nada muda
// aqui antes de o servidor confirmar (política do projeto): salvar manda o pedido e a nota volta pelo evento "nota". As regras de quem lê, edita e exclui
// são as de src/notas.ts; aqui elas só ESCONDEM botões (quem decide é o servidor).
//
// BUSCA, GRUPOS E PASTAS (09/12/2026, pedido do dono: "use o mesmo método de layout do de tokens e ficha; siga o mesmo padrão de tudo"): a PESQUISA mora na barra de
// cima da bolsa (#bolsa-notas-busca, como as dos tokens e das fichas) e procura no nome, no título e no texto; os GRUPOS (os mesmos dos tokens e fichas) filtram por
// chips na bolsona e por "Grupos ▾" na bolsinha, e só o mestre põe uma nota num grupo ("Grupos…" no clique direito); as PASTAS de notas usam a barra, os ladrilhos e o
// arrastar de ui/pastas.ts (a instância é a da bolsa: `opcoes.pastas()`). Pesquisando, a barra das pastas some e aparecem as notas de todas as pastas.
// =====================================================================

import {
    MAX_GRUPOS,
    ALTURA_MIN_JANELA_NOTA,
    CHAVE_LUGAR_JANELA_NOTA,
    CHAVE_TAMANHO_JANELA_NOTA,
    FRACAO_MAX_IMAGEM_AO_LADO_NOTA,
    FRACAO_MIN_IMAGEM_NOTA,
    FRACAO_TELA_JANELA_IMAGEM_NOTA,
    LARGURA_MIN_JANELA_NOTA,
    LARGURA_TEXTO_AO_LADO_NOTA,
    MAX_BYTES_IMAGEM_NOTA,
    MAX_NOME_NOTA,
    MAX_TEXTO_NOTA,
    MAX_TITULO_NOTA,
    TAMANHO_FONTE_PADRAO_NOTA,
    TAMANHOS_FONTE_NOTA,
} from "../config";
import { formatarTexto } from "../formatacao";
import {
    ACESSOS_DE_NOTA,
    eDonoDaNota,
    FONTE_PADRAO_NOTA,
    FONTES_DE_NOTA,
    idDaImagemEnviada,
    imagemDeExemplo,
    nomeDaNota,
    notasEmOrdem,
    podeEditarNota,
    podeGerenciarNota,
    podeUsarTipoDeNota,
    tituloDaNota,
    TIPOS_DE_NOTA,
    type AcessoDaNota,
    type FonteDaNota,
    type MudancasDaNota,
    type NivelNaNota,
    type Nota,
    type PessoaDaNota,
    type QuemNaNota,
    type TipoDeNota,
} from "../notas";
import { criarDesenhoNota } from "./desenhoNota";
import { estado, type Grupo } from "../estado";
import { corCss } from "./aparenciaToken";
import type { PastasDaBolsa } from "./pastas";
import { guardarPreferencia, lerPreferencia } from "./preferencias";
import { CHAVE_ORDEM_NOTAS } from "../config";

export interface OpcoesNotas {
    /** Quem está usando agora (o id de usuário e se é mestre): muda ao entrar e ao ganhar/perder o poder de mestre. */
    quem(): QuemNaNota;
    /** Os jogadores que podem ganhar acesso individual (os conhecidos: para o mestre, também os que não estão online). */
    jogadores(): { usuario: string; nome: string }[];
    aoCriar(tipo: TipoDeNota): void;
    aoSalvar(id: number, mudancas: MudancasDaNota): void;
    aoExcluir(id: number): void;
    /** MOSTRAR AOS JOGADORES (só o mestre): a nota abre na tela de todos. */
    aoMostrar(id: number): void;
    /** Um aviso curto para a pessoa (ex.: o desenho chegou ao limite). */
    avisar(texto: string): void;
    /** NOTA DE IMAGEM: envia a imagem (online, ao servidor; no modo local, fica só nesta aba); devolve o id dela ou a mensagem de erro. */
    enviarImagem(arquivo: File): Promise<{ ok: true; id: string } | { ok: false; erro: string }>;
    /** O endereço de uma imagem ENVIADA (com a sessão: o servidor só a entrega a quem pode ler a nota). */
    enderecoDaImagemEnviada(id: string): string;
    /** As PASTAS da bolsa (ui/pastas.ts), ou null enquanto a bolsa ainda não existe. */
    pastas(): PastasDaBolsa | null;
    /** A visão em pastas da aba Notas está ligada? (o 📁 da barra das pastas) */
    verPastas(): boolean;
    /** O "+ Grupo" (só o mestre): a janela de criar grupo da bolsa. */
    aoCriarGrupo(): void;
    /** Botão direito (ou duplo clique) num chip de grupo: a janela de editar grupo da bolsa. */
    aoEditarGrupo(grupo: Grupo): void;
    /** A SELEÇÃO das notas é a da BOLSA (4ª rodada de 09/12/2026, pedido do dono: "as mesmas mecânicas de tokens e fichas: selecionar, selecionar vários"). Clique num
     *  cartão: a bolsa decide (o 1º clique seleciona, o 2º abre; Ctrl e Shift somam, na bolsona) e chama `abrir` quando for para abrir. */
    aoClicarNota(id: number, e: MouseEvent, abrir: () => void): void;
    /** Clique direito num cartão: com VÁRIAS notas selecionadas (e esta entre elas), a bolsa abre o menu da seleção e devolve true; senão, false (abre o menu da nota). */
    aoMenuDaNota(id: number, x: number, y: number): boolean;
    /** As notas que um arrasto até uma pasta leva: as selecionadas, se esta está entre elas; senão, só esta. */
    idsParaArrastar(id: number): number[];
    /** A lista foi redesenhada: a bolsa repõe o destaque das selecionadas. */
    aoRedesenharLista(): void;
}

export interface PainelNotas {
    /** Troca a lista inteira (estado inicial). */
    receberTodas(notas: Nota[]): void;
    /** Uma nota criada ou mudada (a que EU acabei de pedir abre direto na edição). */
    receber(nota: Nota): void;
    remover(id: number): void;
    /** O mestre MOSTROU esta nota a todos: abre a janela dela (se a pessoa está editando outra nota, só avisa, para não perder o que ela escreve). */
    mostrar(id: number): void;
    /** Redesenha (ex.: depois de mudar o papel: os botões que aparecem mudam). */
    atualizar(): void;
    /** Refaz SÓ a lista (as pastas, os grupos ou a pesquisa mudaram): a janela de uma nota aberta, mesmo em edição, não é tocada. */
    atualizarLista(): void;
    /** As notas que esta pessoa vê agora (a bolsa conta as de cada pasta). */
    todas(): readonly Nota[];
}

function pegar<T extends HTMLElement>(id: string): T {
    return document.getElementById(id) as T;
}

/** Minúsculas e sem acento (a mesma pesquisa da bolsa): "Carta à Ana" casa com "carta a ana". */
const normalizar = (texto: string): string => texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const nomeDoTipo = (tipo: TipoDeNota): string => TIPOS_DE_NOTA.find((t) => t.id === tipo)?.nome ?? "Nota";
const nomeDoAcesso = (acesso: AcessoDaNota): string => ({ privada: "Privada", leitura: "Todos leem", edicao: "Todos editam" })[acesso];

export function criarNotas(opcoes: OpcoesNotas): PainelNotas {
    const lista = pegar<HTMLUListElement>("notas-lista");
    const vazio = pegar("notas-vazio");
    const botaoCriar = pegar<HTMLButtonElement>("notas-criar");
    const janela = pegar("nota-janela");
    const painel = pegar("nota-janela-painel");
    const topo = pegar("nota-janela-topo");
    const botaoFechar = pegar<HTMLButtonElement>("nota-janela-fechar");
    const folha = pegar("nota-folha");
    const campos = pegar("notas-campos");
    const botaoEditar = pegar<HTMLButtonElement>("notas-editar");
    const botaoMostrar = pegar<HTMLButtonElement>("notas-mostrar");
    // O MENU DO CLIQUE DIREITO numa nota da lista (08/12/2026, pedido do dono: "siga o padrão dos tokens e fichas"; no index.html, junto dos menus da bolsa)
    const menu = pegar("menu-nota");
    const menuAbrir = pegar<HTMLButtonElement>("menu-nota-abrir");
    const menuEditar = pegar<HTMLButtonElement>("menu-nota-editar");
    const menuRenomear = pegar<HTMLButtonElement>("menu-nota-renomear");
    const menuMostrar = pegar<HTMLButtonElement>("menu-nota-mostrar");
    const menuExcluir = pegar<HTMLButtonElement>("menu-nota-excluir");
    const menuGruposDaNota = pegar<HTMLButtonElement>("menu-nota-grupos"); // "Grupos…" (só o mestre)
    // A PESQUISA, os FILTROS de grupo e o menu de grupos das notas (09/12/2026; ver o cabeçalho).
    const campoBusca = pegar<HTMLInputElement>("bolsa-notas-busca");
    const caixaChips = pegar("notas-grupos-chips");
    const botaoFiltroGrupos = pegar<HTMLButtonElement>("notas-filtro-grupos");
    const botaoGrupoNovo = pegar<HTMLButtonElement>("notas-grupo-novo");
    const menuGrupos = pegar("menu-notas-grupos");
    const filtroGrupos = new Set<number>(); // os grupos marcados no filtro (vale quem está em QUALQUER um deles)
    let filtroSemGrupo = false; // "Sem grupo": soma-se aos grupos marcados
    // A ORDEM da lista (3ª rodada de 09/12/2026, pedido do dono: os filtros iguais aos dos tokens e fichas). O id só sobe, então a ordem do id é a de CRIAÇÃO.
    type OrdemDasNotas = "recentes" | "antigos" | "grupo" | "nome" | "tipo";
    const ORDENS_DAS_NOTAS: [OrdemDasNotas, string][] = [
        ["recentes", "Mais recentes"], // o PADRÃO (como nos tokens e fichas)
        ["antigos", "Menos recentes"],
        ["grupo", "Por grupo"],
        ["nome", "Nome (A–Z)"],
        ["tipo", "Por tipo"],
    ];
    const seletorOrdem = pegar<HTMLSelectElement>("notas-ordem");
    seletorOrdem.replaceChildren(...ORDENS_DAS_NOTAS.map(([valor, texto]) => new Option(texto, valor)));
    const ordemGuardada = lerPreferencia(CHAVE_ORDEM_NOTAS);
    let ordem: OrdemDasNotas = ORDENS_DAS_NOTAS.some(([o]) => o === ordemGuardada) ? (ordemGuardada as OrdemDasNotas) : "recentes";
    seletorOrdem.value = ordem;
    seletorOrdem.addEventListener("change", () => {
        ordem = seletorOrdem.value as OrdemDasNotas;
        guardarPreferencia(CHAVE_ORDEM_NOTAS, ordem);
        desenharLista();
    });
    /** As notas na ordem escolhida (o desempate é sempre a mais nova primeiro). */
    function emOrdem(lista: readonly Nota[]): Nota[] {
        const novas = notasEmOrdem(lista); // (mais nova primeiro)
        const comparar = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true }).compare;
        const nomeDoGrupo = (n: Nota): string => estado.grupos.find((g) => n.grupos.includes(g.id))?.nome ?? "\uffff"; // (sem grupo: no fim)
        const ordemDoTipo = (n: Nota): number => TIPOS_DE_NOTA.findIndex((t) => t.id === n.tipo);
        if (ordem === "antigos") return novas.reverse();
        if (ordem === "nome") return novas.sort((a, b) => comparar(nomeDaNota(a), nomeDaNota(b)));
        if (ordem === "grupo") return novas.sort((a, b) => comparar(nomeDoGrupo(a), nomeDoGrupo(b)));
        if (ordem === "tipo") return novas.sort((a, b) => ordemDoTipo(a) - ordemDoTipo(b));
        return novas;
    }
    const rotuloQuem = pegar("notas-info");
    const leitura = pegar("notas-leitura");
    const form = pegar<HTMLFormElement>("notas-edicao");
    const campoTitulo = pegar<HTMLInputElement>("notas-campo-titulo");
    const campoNome = pegar<HTMLInputElement>("notas-campo-nome");
    const campoTipo = pegar<HTMLSelectElement>("notas-campo-tipo");
    const campoFonte = pegar<HTMLSelectElement>("notas-campo-fonte");
    const campoTamanho = pegar<HTMLSelectElement>("notas-campo-tamanho");
    const campoAcesso = pegar<HTMLSelectElement>("notas-campo-acesso");
    const campoTexto = pegar<HTMLTextAreaElement>("notas-campo-texto");
    const botaoExcluir = pegar<HTMLButtonElement>("notas-excluir");
    const botaoCancelar = pegar<HTMLButtonElement>("notas-cancelar");
    const caixaPessoas = pegar("notas-pessoas");
    const explicaAcesso = pegar("notas-acesso-explica");
    const botaoAjudaAcesso = pegar<HTMLButtonElement>("notas-acesso-ajuda");
    // O "?" mostra ou esconde a explicação do acesso (como o "?" do Status).
    botaoAjudaAcesso.addEventListener("click", () => {
        explicaAcesso.hidden = !explicaAcesso.hidden;
        botaoAjudaAcesso.setAttribute("aria-expanded", String(!explicaAcesso.hidden));
    });
    const listaPessoas = pegar("notas-pessoas-lista");
    // A NOTA DE IMAGEM (08/12/2026): o quadro da imagem no ALTO da folha (o texto embaixo) e a linha "Imagem" da edição (só do mestre).
    const quadroImagem = pegar("nota-imagem-quadro");
    const imagemDaFolha = pegar<HTMLImageElement>("nota-imagem");
    const semImagem = pegar("nota-imagem-vazia");
    const linhaImagem = pegar("notas-secao-imagem"); // (a SEÇÃO "Imagem" da edição: só no tipo Imagem e para o mestre)
    const botaoTirarImagem = pegar<HTMLButtonElement>("notas-imagem-tirar");
    const botaoEnviarImagem = pegar<HTMLButtonElement>("notas-imagem-enviar");
    const arquivoImagem = pegar<HTMLInputElement>("notas-imagem-arquivo");
    const estadoImagem = pegar("notas-imagem-estado");
    const canvasDesenho = pegar<HTMLCanvasElement>("nota-desenho");
    // O DESENHO da nota (lápis, borracha e cor; ui/desenhoNota.ts): embaixo do texto, no papel. Vale ao Salvar, junto com o texto.
    const desenho = criarDesenhoNota({
        canvas: canvasDesenho,
        folha,
        conteudo: pegar("nota-folha-conteudo"),
        botaoLapis: pegar<HTMLButtonElement>("notas-lapis"),
        botaoBorracha: pegar<HTMLButtonElement>("notas-borracha"),
        entradaCor: pegar<HTMLInputElement>("notas-desenho-cor"),
        botaoLimpar: pegar<HTMLButtonElement>("notas-desenho-limpar"),
        botaoDesfazer: pegar<HTMLButtonElement>("notas-desenho-desfazer"),
        botaoRefazer: pegar<HTMLButtonElement>("notas-desenho-refazer"),
        espessura: {
            deslizante: pegar<HTMLInputElement>("notas-espessura-valor"),
            menos: pegar<HTMLButtonElement>("notas-espessura-menos"),
            mais: pegar<HTMLButtonElement>("notas-espessura-mais"),
            numero: pegar("notas-espessura-numero"),
        },
        aoAvisar: (texto) => opcoes.avisar(texto),
    });

    // O MODO da edição (3º ajuste de 06/12/2026, pedido do dono: "um modo desenhando e um escrevendo, para desenhar por cima das letras"). O desenho fica sempre
    // POR CIMA da folha inteira; o modo só decide quem recebe o mouse (o CSS liga o canvas com a classe `modo-desenho` no painel) e quais controles aparecem na barra.
    const botaoModoEscrever = pegar<HTMLButtonElement>("notas-modo-escrever");
    const botaoModoDesenhar = pegar<HTMLButtonElement>("notas-modo-desenhar");
    const controlesDesenho = pegar("notas-desenho-controles");
    const dicaTexto = pegar("notas-dica-texto");
    function escolherModo(desenhar: boolean): void {
        painel.classList.toggle("modo-desenho", desenhar);
        botaoModoEscrever.setAttribute("aria-pressed", String(!desenhar));
        botaoModoDesenhar.setAttribute("aria-pressed", String(desenhar));
        controlesDesenho.hidden = !desenhar;
        dicaTexto.hidden = desenhar;
        if (!desenhar) desenho.fecharCor();
    }
    botaoModoEscrever.addEventListener("click", () => {
        escolherModo(false);
        campoTexto.focus();
    });
    botaoModoDesenhar.addEventListener("click", () => escolherModo(true));

    campoTitulo.maxLength = MAX_TITULO_NOTA;
    campoNome.maxLength = MAX_NOME_NOTA;
    campoTexto.maxLength = MAX_TEXTO_NOTA;
    // As opções dos <select> vêm das listas de src/notas.ts (uma fonte só).
    // (O seletor de tipo da nota NOVA saiu na 3ª rodada de 09/12/2026, pedido do dono: a nota nasce com o 1º tipo permitido e abre na edição, onde se escolhe o tipo.)
    for (const t of TIPOS_DE_NOTA) campoTipo.add(new Option(t.nome, t.id));
    // A LETRA: cada nome aparece ESCRITO NA PRÓPRIA FONTE (5º ajuste de 06/12/2026, pedido do dono), por uma variável CSS da opção (`--fonte-opcao`, ver notas.css).
    for (const f of FONTES_DE_NOTA) {
        const opcao = new Option(f.id === FONTE_PADRAO_NOTA ? `${f.nome} (padrão)` : f.nome, f.id);
        opcao.style.setProperty("--fonte-opcao", `"${f.id}"`);
        campoFonte.add(opcao);
    }
    // O TAMANHO da letra (5º ajuste de 06/12/2026): a lista fechada de config.ts.
    for (const t of TAMANHOS_FONTE_NOTA) campoTamanho.add(new Option(t === TAMANHO_FONTE_PADRAO_NOTA ? `${t} px (padrão)` : `${t} px`, String(t)));
    for (const a of ACESSOS_DE_NOTA) campoAcesso.add(new Option(a.nome, a.id));

    let notas: Nota[] = [];
    let aberta: number | null = null; // a nota da JANELA (null = janela fechada)
    let editando = false;
    let abrirAProximaMinha = false; // acabei de pedir uma nota nova: quando ela chegar, abre direto na edição
    let pessoasEditadas = new Map<string, { nome: string; nivel: NivelNaNota }>(); // as escolhas da edição (usuário -> nível); só viram pedido ao salvar
    let imagemEditada = ""; // a IMAGEM escolhida na edição ("", "exemplo:<id>" ou "enviada:<id>"); só vira pedido ao salvar
    let enviandoImagem = false;

    /** O "Imagem" dos menus de tipo só aparece para o MESTRE (quem não é mestre não cria nem passa uma nota para esse tipo; o servidor também recusa). */
    function ajustarTiposPermitidos(nota: Nota | undefined): void {
        const quem = opcoes.quem();
        for (const opcao of campoTipo.options) {
            const permitido = podeUsarTipoDeNota(opcao.value as TipoDeNota, quem) || nota?.tipo === opcao.value; // (o tipo que a nota JÁ tem fica)
            opcao.hidden = !permitido;
            opcao.disabled = !permitido;
        }
    }

    /** O endereço de uma imagem da nota ("" = sem imagem). As de exemplo vêm do site; as enviadas, do servidor. */
    function enderecoDaImagem(imagem: string): string {
        const exemplo = imagemDeExemplo(imagem);
        if (exemplo) return `/images/notas/${exemplo.arquivo}`;
        const id = idDaImagemEnviada(imagem);
        return id ? opcoes.enderecoDaImagemEnviada(id) : "";
    }

    /**
     * O QUADRO DA IMAGEM na folha: só no tipo "Imagem", no ALTO da folha, com o texto embaixo; sem imagem, uma frase no lugar.
     * `soImagem`: na leitura, sem título e sem texto, a imagem ocupa a nota inteira (a classe `nota-so-imagem` da folha; notas.css).
     */
    function mostrarImagem(tipo: TipoDeNota, imagem: string, titulo: string, soImagem = false): void {
        // O DESENHO da nota de imagem fica PRESO À IMAGEM (08/12/2026; ui/desenhoNota.ts): o traço não escorrega quando a janela muda de tamanho.
        desenho.prenderNaImagem(tipo === "imagem" && enderecoDaImagem(imagem) !== "" ? imagemDaFolha : null);
        folha.classList.toggle("nota-so-imagem", tipo === "imagem" && soImagem && enderecoDaImagem(imagem) !== "");
        quadroImagem.hidden = tipo !== "imagem";
        if (tipo !== "imagem") return;
        const endereco = enderecoDaImagem(imagem);
        imagemDaFolha.hidden = endereco === "";
        semImagem.hidden = endereco !== "";
        if (endereco !== "" && imagemDaFolha.getAttribute("src") !== endereco) imagemDaFolha.src = endereco; // (a mesma imagem não é baixada de novo)
        if (endereco === "") imagemDaFolha.removeAttribute("src");
        marcarOrientacao();
        // A JANELA SE AJUSTA À IMAGEM (pedido do dono, 08/12/2026): só na LEITURA (na edição, a barra de baixo ocupa altura e a janela encolheria demais: ela fica
        // do tamanho que tinha), e só ao ABRIR a nota ou quando a imagem muda (não a cada redesenho: assim, se a pessoa mudar o tamanho na alça, ele fica).
        // A imagem pode ainda estar baixando: então o ajuste espera o "load".
        const chave = `${aberta}|${endereco}`;
        if (!editando && endereco !== "" && chave !== ultimoAjuste) {
            ultimoAjuste = chave;
            if (imagemDaFolha.complete && imagemDaFolha.naturalWidth > 0) requestAnimationFrame(ajustarJanelaAImagem); // (depois de o texto ser desenhado: ele entra na conta)
            else esperandoImagem = true;
        }
        imagemDaFolha.alt = titulo || "Imagem da nota";
        semImagem.textContent = editando && opcoes.quem().mestre ? "Sem imagem. Escolha uma embaixo, em Imagem." : "Sem imagem.";
    }

    /** Os botões da IMAGEM na edição: "Enviar imagem" (ou "Trocar imagem", se já tem uma) e "Tirar imagem". */
    function desenharEscolhaDeImagem(): void {
        botaoEnviarImagem.textContent = imagemEditada === "" ? "Enviar imagem" : "Trocar imagem";
        botaoEnviarImagem.disabled = enviandoImagem;
        botaoTirarImagem.hidden = imagemEditada === "";
    }

    let ultimoAjuste = ""; // a nota, a imagem e o modo do último ajuste da janela
    let esperandoImagem = false; // o ajuste espera a imagem terminar de baixar
    let tamanhoAjustado = false; // a janela está no tamanho da imagem (ao abrir uma nota comum, volta ao tamanho de sempre)
    /**
     * A imagem EM PÉ (mais alta que larga) fica com o TEXTO AO LADO; deitada ou quadrada, com o texto EMBAIXO (pedido do dono, 08/12/2026). A classe
     * `nota-imagem-em-pe` da folha (notas.css) só entra depois de a imagem baixar (antes disso, o tamanho dela não é conhecido).
     */
    function marcarOrientacao(): void {
        const pronta = !imagemDaFolha.hidden && imagemDaFolha.complete && imagemDaFolha.naturalWidth > 0;
        folha.classList.toggle("nota-imagem-em-pe", !quadroImagem.hidden && pronta && imagemDaFolha.naturalHeight > imagemDaFolha.naturalWidth);
    }
    imagemDaFolha.addEventListener("load", () => {
        marcarOrientacao();
        if (!esperandoImagem) return;
        esperandoImagem = false;
        ajustarJanelaAImagem();
    });

    /**
     * Dá à JANELA o tamanho da IMAGEM: a imagem na largura toda, sem faixas dos lados, e o texto (se houver) embaixo, tudo à vista. Nunca passa de
     * FRACAO_TELA_JANELA_IMAGEM_NOTA da tela: se não cabe, a imagem diminui (guardando pelo menos FRACAO_MIN_IMAGEM_NOTA da altura; um texto comprido rola).
     * O que não é a folha (a barra de cima, as bordas, a barra da edição) é MEDIDO, e não suposto.
     */
    function ajustarJanelaAImagem(): void {
        if (aberta === null || editando || quadroImagem.hidden || imagemDaFolha.hidden || imagemDaFolha.naturalWidth === 0) return; // (só na leitura)
        const proporcao = imagemDaFolha.naturalHeight / imagemDaFolha.naturalWidth;
        const sobraLargura = painel.offsetWidth - folha.clientWidth;
        const sobraAltura = painel.offsetHeight - folha.clientHeight;
        const maxLargura = window.innerWidth * FRACAO_TELA_JANELA_IMAGEM_NOTA - sobraLargura;
        const maxAltura = window.innerHeight * FRACAO_TELA_JANELA_IMAGEM_NOTA - sobraAltura;
        const minLargura = LARGURA_MIN_JANELA_NOTA - sobraLargura;
        const soImagem = folha.classList.contains("nota-so-imagem");
        // IMAGEM EM PÉ com texto: a janela fica com a ALTURA da imagem e a LARGURA da imagem + a coluna do texto (um texto comprido rola ao lado).
        if (folha.classList.contains("nota-imagem-em-pe") && !soImagem) {
            let alturaImagem = Math.min(imagemDaFolha.naturalHeight, maxAltura);
            let larguraImagem = alturaImagem / proporcao;
            if (larguraImagem + LARGURA_TEXTO_AO_LADO_NOTA > maxLargura) {
                larguraImagem = Math.max(0, maxLargura - LARGURA_TEXTO_AO_LADO_NOTA);
                alturaImagem = larguraImagem * proporcao;
            }
            const larguraFolha = Math.max(minLargura, larguraImagem + LARGURA_TEXTO_AO_LADO_NOTA, larguraImagem / FRACAO_MAX_IMAGEM_AO_LADO_NOTA);
            painel.style.setProperty("--nota-largura", `${Math.round(Math.min(larguraFolha, maxLargura) + sobraLargura)}px`);
            painel.style.setProperty("--nota-altura", `${Math.round(Math.max(ALTURA_MIN_JANELA_NOTA, alturaImagem + sobraAltura))}px`);
            tamanhoAjustado = true;
            if (painel.style.getPropertyValue("--nota-x") !== "")
                posicionar(Math.min(painel.offsetLeft, window.innerWidth - painel.offsetWidth - 8), Math.min(painel.offsetTop, window.innerHeight - painel.offsetHeight - 8));
            return;
        }
        const definirLargura = (l: number): void => painel.style.setProperty("--nota-largura", `${Math.round(l + sobraLargura)}px`);
        const alturaDoTexto = (): number => (soImagem ? 0 : (editando ? campos : leitura).offsetHeight); // (medida DEPOIS de mudar a largura: o texto quebra diferente)
        // 1) a largura da própria imagem (sem passar da tela); 2) o texto nessa largura; 3) se a soma não cabe na altura, a imagem encolhe (e a janela estreita junto)
        let largura = Math.max(minLargura, Math.min(imagemDaFolha.naturalWidth, maxLargura));
        definirLargura(largura);
        let texto = alturaDoTexto();
        const espacoDaImagem = Math.max(maxAltura * FRACAO_MIN_IMAGEM_NOTA, maxAltura - texto);
        if (largura * proporcao > espacoDaImagem) {
            largura = Math.max(minLargura, espacoDaImagem / proporcao);
            definirLargura(largura);
            texto = alturaDoTexto();
        }
        const altura = Math.max(ALTURA_MIN_JANELA_NOTA, Math.min(maxAltura, largura * proporcao + texto) + sobraAltura);
        painel.style.setProperty("--nota-altura", `${Math.round(altura)}px`);
        tamanhoAjustado = true;
        // (uma janela que a pessoa arrastou para um lugar fica lá, só voltando para dentro da tela se passou da borda; sem lugar guardado, o CSS a centraliza)
        if (painel.style.getPropertyValue("--nota-x") !== "")
            posicionar(Math.min(painel.offsetLeft, window.innerWidth - painel.offsetWidth - 8), Math.min(painel.offsetTop, window.innerHeight - painel.offsetHeight - 8));
    }

    /** Depois de uma nota de imagem: a janela volta ao tamanho que a pessoa escolheu na alça (ou ao do CSS). */
    function voltarAoTamanhoGuardado(): void {
        if (!tamanhoAjustado) return;
        tamanhoAjustado = false;
        const partes = (lerPreferencia(CHAVE_TAMANHO_JANELA_NOTA) ?? "").split(",").map(Number);
        if (partes.length === 2 && partes.every((n) => Number.isFinite(n))) dimensionar(partes[0], partes[1]);
        else {
            painel.style.removeProperty("--nota-largura");
            painel.style.removeProperty("--nota-altura");
        }
    }

    /** Na EDIÇÃO: a linha "Imagem" (tipo Imagem + mestre) e o quadro com a imagem escolhida. */
    function atualizarImagemDaEdicao(): void {
        const tipo = campoTipo.value as TipoDeNota;
        linhaImagem.hidden = tipo !== "imagem" || !opcoes.quem().mestre;
        mostrarImagem(tipo, imagemEditada, campoTitulo.value);
    }

    /**
     * O bloco "QUEM PODE VER ESTA NOTA" da edição (2º ajuste de 06/12/2026, pedido do dono: "a parte de jogadores é confusa"): uma frase explica o acesso escolhido em cima,
     * e a lista de JOGADORES ESPECÍFICOS só oferece o que faz sentido para ele:
     *   - "Só eu e o mestre": cada jogador pode ganhar "Lê" ou "Edita" (o padrão é "Não vê");
     *   - "Todos os jogadores leem": todos já leem, então a escolha é só "Lê" (como todos) ou "Edita";
     *   - "Todos os jogadores leem e editam": a lista some (não há o que dar a mais).
     * As escolhas ficam guardadas mesmo quando a lista some (valem de novo se o acesso voltar a ser mais fechado).
     */
    function desenharPessoas(nota: Nota, podeGerenciar: boolean): void {
        const acesso = campoAcesso.value as AcessoDaNota;
        // A explicação (atrás do "?"): o acesso geral e o que os menus de cada jogador fazem.
        explicaAcesso.textContent =
            (podeGerenciar ? "" : "Só quem criou a nota (ou o mestre) muda quem vê. ") +
            "Só eu e o mestre: os outros jogadores não veem a nota. Todos os jogadores leem: todos leem, só você e o mestre editam. Todos os jogadores leem e editam: todos mexem nela. " +
            "Nos jogadores listados embaixo, dê acesso a um jogador só (Lê ou Edita), somado ao de cima.";
        const eu = opcoes.quem().usuario;
        const todos = new Map<string, string>();
        for (const j of opcoes.jogadores()) todos.set(j.usuario, j.nome);
        for (const [usuario, p] of pessoasEditadas) if (!todos.has(usuario)) todos.set(usuario, p.nome);
        todos.delete(eu);
        if (nota.dono !== null) todos.delete(nota.dono);
        listaPessoas.replaceChildren();
        for (const [usuario, nome] of [...todos].sort((a, b) => a[1].localeCompare(b[1]))) {
            const linha = document.createElement("label");
            linha.className = "nota-pessoa";
            const rotulo = document.createElement("span");
            rotulo.textContent = nome;
            const escolha = document.createElement("select");
            const nivel = pessoasEditadas.get(usuario)?.nivel;
            if (acesso === "leitura") {
                escolha.add(new Option("Lê (como todos)", ""));
                escolha.add(new Option("Edita", "editor"));
                escolha.value = nivel === "editor" ? "editor" : "";
            } else {
                escolha.add(new Option("Não vê", ""));
                escolha.add(new Option("Lê", "leitor"));
                escolha.add(new Option("Edita", "editor"));
                escolha.value = nivel ?? "";
            }
            escolha.disabled = !podeGerenciar;
            escolha.setAttribute("aria-label", `Acesso de ${nome} a esta nota`);
            escolha.addEventListener("change", () => {
                if (escolha.value === "") pessoasEditadas.delete(usuario);
                else pessoasEditadas.set(usuario, { nome, nivel: escolha.value as NivelNaNota });
            });
            linha.append(rotulo, escolha);
            listaPessoas.appendChild(linha);
        }
        caixaPessoas.hidden = acesso === "edicao" || todos.size === 0; // (todos já editam, ou não há jogadores conhecidos: a lista some)
        caixaPessoas.title = podeGerenciar ? "Passe a nota para jogadores específicos" : "Só quem criou a nota (ou o mestre) escolhe os jogadores";
        campoAcesso.title = podeGerenciar ? "Quem mais pode ler ou editar esta nota" : "Só quem criou a nota (ou o mestre) muda quem tem acesso";
    }
    const pessoasDaEdicao = (): PessoaDaNota[] => [...pessoasEditadas].map(([usuario, p]) => ({ usuario, nome: p.nome, nivel: p.nivel }));

    function abrir(id: number | null, editar = false): void {
        const estavaFechada = aberta === null;
        aberta = id;
        editando = editar;
        desenhar();
        if (id !== null && estavaFechada) aplicarLugarGuardado(); // (a janela já está à vista: dá para medir e caber na tela)
        if (id !== null && estavaFechada) painel.focus({ preventScroll: true }); // (o foco na janela: é ele que recebe o Esc)
        if (editar) campoTexto.focus();
    }

    /** O TIPO à vista na folha (na edição, o do <select>: trocar o tipo troca o papel na hora). */
    function vestirFolha(tipo: TipoDeNota, fonte: FonteDaNota, tamanho: number): void {
        folha.className = `nota-papel nota-tipo-${tipo}`;
        // A LETRA e o TAMANHO vão por variáveis CSS (notas.css usa `--fonte-nota` e `--tamanho-nota` no título e no texto, na leitura e na edição).
        // Os valores vêm das LISTAS FECHADAS (FONTES_DE_NOTA, TAMANHOS_FONTE_NOTA).
        folha.style.setProperty("--fonte-nota", `"${fonte}"`);
        folha.style.setProperty("--tamanho-nota", `${tamanho}px`);
        // O menu da letra, fechado, mostra o nome na fonte escolhida.
        campoFonte.style.setProperty("--fonte-opcao", `"${fonte}"`);
    }

    /** Na EDIÇÃO, a folha se veste com o que está nos menus (trocar o papel, a letra ou o tamanho muda a folha na hora). */
    function vestirComOsCampos(): void {
        vestirFolha(campoTipo.value as TipoDeNota, campoFonte.value as FonteDaNota, Number(campoTamanho.value));
    }

    /** O campo de texto cresce com o conteúdo (quem rola é a FOLHA, como na leitura: assim as pautas do papel acompanham o texto). */
    function crescerTexto(): void {
        campoTexto.style.setProperty("--altura-texto", "auto");
        campoTexto.style.setProperty("--altura-texto", `${campoTexto.scrollHeight}px`);
    }

    /** O texto da nota, formatado como nas fichas (# título, **negrito**, *itálico*). Sempre por `textContent` (o texto vem de outras pessoas). */
    function desenharTexto(destino: HTMLElement, texto: string): void {
        destino.replaceChildren();
        for (const linha of formatarTexto(texto)) {
            const el = document.createElement(linha.nivel === 1 ? "h3" : linha.nivel === 2 ? "h4" : linha.nivel === 3 ? "h5" : "p");
            if (linha.pedacos.length === 0) el.className = "nota-linha-vazia";
            for (const pedaco of linha.pedacos) {
                let alvo: HTMLElement = el;
                if (pedaco.negrito) alvo = alvo.appendChild(document.createElement("strong"));
                if (pedaco.italico) alvo = alvo.appendChild(document.createElement("em"));
                alvo.appendChild(document.createTextNode(pedaco.texto));
            }
            destino.appendChild(el);
        }
    }

    let renomeando: number | null = null; // a nota cujo NOME está sendo mudado na lista (clique direito): a lista não se redesenha por baixo do campo

    /** CLIQUE DIREITO numa nota da lista: o cartão vira um campo com o NOME (Enter ou clicar fora salva; Esc cancela; vazio = volta a valer o título). */
    function renomearNaLista(nota: Nota, item: HTMLLIElement): void {
        renomeando = nota.id;
        const campo = document.createElement("input");
        campo.type = "text";
        campo.className = "nota-item-campo";
        campo.maxLength = MAX_NOME_NOTA;
        campo.value = nomeDaNota(nota);
        campo.placeholder = "Nome na lista";
        campo.setAttribute("aria-label", "Nome da nota");
        item.replaceChildren(campo);
        campo.focus();
        campo.select();
        let terminou = false;
        const concluir = (aplicar: boolean): void => {
            if (terminou) return;
            terminou = true;
            renomeando = null;
            const atual = notas.find((n) => n.id === nota.id);
            // (o nome igual ao título não é guardado: assim, se o título mudar depois, a lista acompanha)
            const novo = campo.value.trim() === (atual ? tituloDaNota(atual) : "") ? "" : campo.value.trim();
            if (aplicar && atual && novo !== atual.nome) opcoes.aoSalvar(atual.id, { nome: novo }); // (online, o nome novo aparece quando o servidor confirmar)
            desenharLista();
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

    /** As notas que passam pela PESQUISA e pelo filtro de GRUPOS (a mesma regra da bolsa: qualquer grupo marcado, ou "Sem grupo"). */
    function notasFiltradas(busca: string): Nota[] {
        const existentes = new Set(estado.grupos.map((g) => g.id));
        for (const id of [...filtroGrupos]) if (!existentes.has(id)) filtroGrupos.delete(id); // (um grupo excluído sai do filtro)
        const filtraGrupo = filtroGrupos.size > 0 || filtroSemGrupo;
        return emOrdem(notas).filter((nota) => {
            if (busca !== "" && !normalizar(`${nomeDaNota(nota)} ${nota.titulo} ${nota.texto}`).includes(busca)) return false;
            if (!filtraGrupo) return true;
            const grupos = nota.grupos.filter((g) => existentes.has(g));
            return grupos.some((g) => filtroGrupos.has(g)) || (filtroSemGrupo && grupos.length === 0);
        });
    }

    function desenharLista(): void {
        if (renomeando !== null && notas.some((n) => n.id === renomeando)) return; // (o campo do nome está aberto: redesenha quando ele fechar)
        renomeando = null;
        renderizarChips();
        lista.replaceChildren();
        const quem = opcoes.quem();
        // A PESQUISA e os GRUPOS; depois, as PASTAS (só sem pesquisa e com a visão em pastas ligada): os ladrilhos no começo e só as notas da pasta aberta.
        const busca = normalizar(campoBusca.value.trim());
        const visiveis = notasFiltradas(busca);
        const pastas = opcoes.pastas();
        const comPastas = pastas !== null && opcoes.verPastas() && busca === "";
        if (pastas) {
            pastas.atualizarBarra("notas");
            pastas.barra("notas").hidden = busca !== ""; // (pesquisando, a barra some: a pesquisa mostra as notas de todas as pastas)
        }
        const ladrilhos = comPastas ? pastas.ladrilhos("notas", "li") : [];
        const naPasta = comPastas ? pastas.filtrar("notas", visiveis) : visiveis;
        lista.append(...ladrilhos);
        for (const nota of naPasta) {
            const item = document.createElement("li");
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = `nota-item nota-tipo-${nota.tipo}`;
            const titulo = document.createElement("span");
            titulo.className = "nota-item-titulo";
            titulo.textContent = nomeDaNota(nota); // (o NOME, se tiver; senão, o título)
            titulo.hidden = titulo.textContent === ""; // (sem título: o cartão fica só com a linha de informação, que já diz o papel)
            const info = document.createElement("span");
            info.className = "nota-item-info";
            const dono = eDonoDaNota(nota, quem) ? "sua" : nota.dono === null ? "do mestre" : `de ${nota.donoNome || "um jogador"}`;
            const marcados = nota.pessoas.length > 0 ? ` + ${nota.pessoas.length}` : "";
            // QUEM PODE LER, NA MINIATURA (pedido do dono, 08/12/2026): quem pode mudar o acesso (o dono e o mestre) tem um menu no canto do cartão; os outros leem o texto.
            const mudaAcesso = podeGerenciarNota(nota, quem);
            info.textContent = mudaAcesso ? `${nomeDoTipo(nota.tipo)} · ${dono}${marcados}` : `${nomeDoTipo(nota.tipo)} · ${dono} · ${nomeDoAcesso(nota.acesso)}${marcados}`;
            // Os GRUPOS da nota: as bolinhas coloridas dos tokens e das fichas (no máximo 3; os nomes de todos vão na dica do mouse).
            const gruposDaNota = nota.grupos.map((g) => estado.grupos.find((x) => x.id === g)).filter((g): g is Grupo => g !== undefined);
            if (gruposDaNota.length > 0) {
                const bolinhas = document.createElement("span");
                bolinhas.className = "item-grupos";
                bolinhas.setAttribute("aria-hidden", "true");
                for (const g of gruposDaNota.slice(0, 3)) {
                    const ponto = document.createElement("i");
                    ponto.style.setProperty("--cor-grupo", corCss(g.cor));
                    bolinhas.append(ponto);
                }
                info.append(bolinhas);
            }
            botao.append(titulo, info);
            // O CLIQUE é o da bolsa (como nos tokens e fichas): o 1º seleciona, o 2º abre; na bolsona, Ctrl soma e Shift pega uma faixa.
            botao.addEventListener("click", (e) => opcoes.aoClicarNota(nota.id, e, () => abrir(nota.id)));
            if (comPastas) pastas.ligarArrastoDoItem(botao, "notas", () => opcoes.idsParaArrastar(nota.id)); // (arrastar o cartão, ou as selecionadas, até uma pasta, ou até o caminho, as põe lá)
            // CLIQUE DIREITO: o MENU de opções (como nos tokens e fichas); com várias selecionadas, o menu da SELEÇÃO
            botao.title = `Clique de novo para abrir (Ctrl: selecionar várias; clique direito: mais opções)${gruposDaNota.length > 0 ? ` [${gruposDaNota.map((g) => g.nome).join(", ")}]` : ""}`;
            botao.addEventListener("contextmenu", (e) => {
                e.preventDefault();
                if (opcoes.aoMenuDaNota(nota.id, e.clientX, e.clientY)) return;
                abrirMenu(nota, e.clientX, e.clientY);
            });
            item.dataset.nota = String(nota.id);
            item.dataset.id = String(nota.id); // (o `data-id` é o que a seleção da bolsa lê, como nos tokens e fichas)
            item.appendChild(botao);
            if (mudaAcesso) {
                const acesso = document.createElement("select");
                acesso.className = "nota-item-acesso";
                for (const a of ACESSOS_DE_NOTA) acesso.add(new Option(nomeDoAcesso(a.id), a.id));
                acesso.value = nota.acesso;
                acesso.title = "Quem pode ler esta nota";
                acesso.setAttribute("aria-label", `Quem pode ler ${nomeDaNota(nota) || "esta nota"}`);
                // (online, o cartão mostra o acesso novo quando o servidor confirmar)
                acesso.addEventListener("change", () => opcoes.aoSalvar(nota.id, { acesso: acesso.value as AcessoDaNota }));
                item.classList.add("com-acesso");
                item.appendChild(acesso);
            }
            lista.appendChild(item);
        }
        // O AVISO de lista vazia: sem nota nenhuma, a explicação de sempre; com filtro ou pasta, um aviso curto. (O ladrilho da pasta de cima não conta.)
        const temPastaDentro = ladrilhos.some((l) => !l.classList.contains("bolsa-pasta-acima"));
        vazio.hidden = naPasta.length > 0 || temPastaDentro;
        vazio.textContent =
            notas.length === 0
                ? "Nenhuma nota ainda. Crie uma anotação, uma carta ou um pergaminho: começa só sua, e você escolhe se os outros podem ler."
                : visiveis.length === 0
                  ? "Nenhuma nota com esse filtro."
                  : "Nenhuma nota nesta pasta.";
        opcoes.aoRedesenharLista(); // (a bolsa repõe o destaque das notas selecionadas)
    }

    // --- OS FILTROS DE GRUPO (os chips da bolsona e a lista suspensa da bolsinha) e o MENU DE GRUPOS de uma nota (só o mestre) ---
    /** Um chip de filtro (o visual dos chips da bolsa): o pontinho da cor e o nome; `ligado` = marcado. */
    function chip(nome: string, cor: string, ligado: boolean, dica: string, aoClicar: () => void): HTMLButtonElement {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "bolsa-chip";
        b.style.setProperty("--cor-grupo", cor);
        b.setAttribute("aria-pressed", String(ligado));
        b.title = dica;
        const ponto = document.createElement("span");
        ponto.className = "ponto-grupo";
        const texto = document.createElement("span");
        texto.textContent = nome; // (texto de jogador: textContent, nunca HTML)
        b.append(ponto, texto);
        b.addEventListener("click", aoClicar);
        return b;
    }
    function renderizarChips(): void {
        botaoGrupoNovo.disabled = estado.grupos.length >= MAX_GRUPOS;
        const ligados = filtroGrupos.size + (filtroSemGrupo ? 1 : 0);
        botaoFiltroGrupos.textContent = ligados > 0 ? `Grupos (${ligados}) ▾` : "Grupos ▾";
        botaoFiltroGrupos.setAttribute("aria-pressed", String(ligados > 0));
        const chips = estado.grupos.map((grupo) => {
            const c = chip(grupo.nome, corCss(grupo.cor), filtroGrupos.has(grupo.id), `Grupo "${grupo.nome}": clique para filtrar (botão direito ou duplo clique: editar)`, () => alternarFiltro(grupo.id));
            if (estado.mestre) {
                c.addEventListener("contextmenu", (e) => {
                    e.preventDefault();
                    opcoes.aoEditarGrupo(grupo);
                });
                c.addEventListener("dblclick", () => opcoes.aoEditarGrupo(grupo));
            }
            return c;
        });
        const semGrupo = chip("Sem grupo", "#8a8a99", filtroSemGrupo, "Sem grupo: mostra só as notas que não estão em nenhum grupo (soma-se aos grupos marcados)", () => {
            filtroSemGrupo = !filtroSemGrupo;
            desenharLista();
        });
        semGrupo.classList.add("sem-grupo");
        caixaChips.replaceChildren(...chips, semGrupo);
    }
    function alternarFiltro(id: number): void {
        if (filtroGrupos.has(id)) filtroGrupos.delete(id);
        else filtroGrupos.add(id);
        desenharLista();
    }
    botaoGrupoNovo.addEventListener("click", () => opcoes.aoCriarGrupo());
    campoBusca.addEventListener("input", () => desenharLista());

    /** Uma linha de um menu de grupos: a marca (✓, – ou +), o pontinho da cor (opcional) e o texto. */
    function linhaDoMenu(marca: string, cor: number | null, texto: string, aoClicar: () => void): HTMLButtonElement {
        const b = document.createElement("button");
        b.type = "button";
        b.setAttribute("role", "menuitem");
        const m = document.createElement("span");
        m.className = "marca";
        m.textContent = marca;
        b.append(m);
        if (cor !== null) {
            const ponto = document.createElement("span");
            ponto.className = "ponto-grupo";
            ponto.style.setProperty("--cor-grupo", corCss(cor));
            b.append(ponto);
        }
        const t = document.createElement("span");
        t.textContent = texto;
        b.append(t);
        b.addEventListener("click", aoClicar);
        return b;
    }
    let menuDeGruposDe: { nota: number | null; x: number; y: number } | null = null; // o menu de grupos aberto: o filtro (nota null) ou os grupos de uma nota
    function posicionarMenuDeGrupos(x: number, y: number): void {
        menuGrupos.hidden = false;
        const caixa = menuGrupos.getBoundingClientRect();
        menuGrupos.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
        menuGrupos.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
    }
    function fecharMenuDeGrupos(): void {
        menuGrupos.hidden = true;
        menuDeGruposDe = null;
    }
    /** A LISTA SUSPENSA do filtro (bolsinha): marcar um grupo liga o filtro; o menu continua aberto para marcar outros. */
    function abrirFiltroDeGrupos(x: number, y: number): void {
        menuDeGruposDe = { nota: null, x, y };
        const linhas = estado.grupos.map((g) => linhaDoMenu(filtroGrupos.has(g.id) ? "✓" : "", g.cor, g.nome, () => {
            alternarFiltro(g.id);
            abrirFiltroDeGrupos(x, y);
        }));
        const semGrupo = linhaDoMenu(filtroSemGrupo ? "✓" : "", null, "Sem grupo", () => {
            filtroSemGrupo = !filtroSemGrupo;
            desenharLista();
            abrirFiltroDeGrupos(x, y);
        });
        const todos = linhaDoMenu("", null, "Mostrar todas", () => {
            filtroGrupos.clear();
            filtroSemGrupo = false;
            desenharLista();
            fecharMenuDeGrupos();
        });
        const extras: HTMLElement[] = estado.mestre ? [document.createElement("hr"), linhaDoMenu("+", null, "Novo grupo…", () => {
            fecharMenuDeGrupos();
            opcoes.aoCriarGrupo();
        })] : [];
        menuGrupos.replaceChildren(semGrupo, ...linhas, document.createElement("hr"), todos, ...extras);
        posicionarMenuDeGrupos(x, y);
    }
    botaoFiltroGrupos.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!menuGrupos.hidden) return fecharMenuDeGrupos(); // (clicar de novo fecha)
        const r = botaoFiltroGrupos.getBoundingClientRect();
        abrirFiltroDeGrupos(r.left, r.bottom + 2);
    });
    /** Os GRUPOS DE UMA NOTA (só o mestre; o servidor confere): ✓ = está no grupo; clicar põe ou tira. O menu fica aberto e se refaz quando a nota volta do servidor. */
    function abrirGruposDaNota(id: number, x: number, y: number): void {
        const nota = notas.find((n) => n.id === id);
        if (!nota) return fecharMenuDeGrupos();
        menuDeGruposDe = { nota: id, x, y };
        const linhas = estado.grupos.map((g) => {
            const dentro = nota.grupos.includes(g.id);
            return linhaDoMenu(dentro ? "✓" : "", g.cor, g.nome, () => {
                const grupos = dentro ? nota.grupos.filter((x) => x !== g.id) : [...nota.grupos, g.id];
                opcoes.aoSalvar(nota.id, { grupos }); // (online, o ✓ muda quando o servidor confirmar)
            });
        });
        const novo = linhaDoMenu("+", null, "Novo grupo…", () => {
            fecharMenuDeGrupos();
            opcoes.aoCriarGrupo();
        });
        menuGrupos.replaceChildren(...linhas, ...(linhas.length > 0 ? [document.createElement("hr")] : []), novo);
        posicionarMenuDeGrupos(x, y);
    }
    /** O menu de grupos aberto se refaz com o estado de agora (a nota voltou do servidor, ou os grupos mudaram). */
    function refazerMenuDeGrupos(): void {
        if (!menuDeGruposDe || menuGrupos.hidden) return;
        const { nota, x, y } = menuDeGruposDe;
        if (nota === null) abrirFiltroDeGrupos(x, y);
        else abrirGruposDaNota(nota, x, y);
    }
    // O menu de grupos fecha com um aperto fora dele (e fora do botão que o abre), com Esc e ao mudar o tamanho da janela.
    document.addEventListener("pointerdown", (e) => {
        if (!menuGrupos.hidden && !menuGrupos.contains(e.target as Node) && e.target !== botaoFiltroGrupos) fecharMenuDeGrupos();
    }, true);
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !menuGrupos.hidden) {
            e.stopPropagation();
            fecharMenuDeGrupos();
        }
    }, true);
    window.addEventListener("resize", fecharMenuDeGrupos);

    function desenhar(): void {
        const nota = aberta === null ? undefined : notas.find((n) => n.id === aberta);
        if (!nota) {
            aberta = null;
            editando = false;
            ultimoAjuste = ""; // (fechou: ao abrir de novo, a janela se ajusta outra vez)
        }
        desenharLista(); // (a lista fica sempre à vista na aba: a janela flutua por cima do mapa)
        ajustarTiposPermitidos(nota); // (o "Imagem" só para o mestre: o papel pode ter mudado)
        janela.hidden = !nota;
        if (!nota) return;
        const quem = opcoes.quem();
        const podeEditar = podeEditarNota(nota, quem);
        const podeGerenciar = podeGerenciarNota(nota, quem);
        if (editando && !podeEditar) editando = false; // (perdeu a permissão enquanto editava)
        const dono = eDonoDaNota(nota, quem) ? "Sua" : nota.dono === null ? "Do mestre" : `De ${nota.donoNome || "um jogador"}`;
        const marcados = nota.pessoas.length > 0 ? ` + ${nota.pessoas.length} ${nota.pessoas.length === 1 ? "jogador" : "jogadores"}` : "";
        rotuloQuem.textContent = `${nomeDoTipo(nota.tipo)} · ${dono} · ${nomeDoAcesso(nota.acesso)}${marcados}`;
        botaoEditar.hidden = editando || !podeEditar;
        botaoMostrar.hidden = editando || !quem.mestre; // (MOSTRAR AOS JOGADORES: só o mestre)
        leitura.hidden = editando;
        campos.hidden = !editando;
        form.hidden = !editando;
        if (editando) vestirComOsCampos();
        else vestirFolha(nota.tipo, nota.fonte, nota.tamanhoFonte);
        if ((editando ? campoTipo.value : nota.tipo) !== "imagem") {
            voltarAoTamanhoGuardado(); // (uma nota comum depois de uma de imagem: o tamanho de sempre)
            ultimoAjuste = "";
        }
        if (editando) atualizarImagemDaEdicao();
        else mostrarImagem(nota.tipo, nota.imagem, tituloDaNota(nota), tituloDaNota(nota) === "" && nota.texto.trim() === "");
        // O DESENHO: na edição fica sempre à vista (o `preencher` já o carregou, e não é recarregado aqui para não perder o que a pessoa está desenhando);
        // na leitura, só aparece se a nota tem desenho.
        if (editando) canvasDesenho.hidden = false;
        else {
            desenho.fecharCor();
            canvasDesenho.hidden = nota.desenho.length === 0;
            desenho.mostrar(nota.desenho, false);
        }
        if (editando) {
            crescerTexto();
            desenharPessoas(nota, podeGerenciar);
        }
        if (!editando) {
            leitura.replaceChildren();
            const h = document.createElement("h2");
            h.className = "nota-titulo";
            h.textContent = tituloDaNota(nota);
            h.hidden = h.textContent === ""; // (sem título: o espaço do título some)
            const corpo = document.createElement("div");
            corpo.className = "nota-corpo";
            desenharTexto(corpo, nota.texto);
            if (nota.texto.trim() === "" && nota.desenho.length === 0 && nota.tipo !== "imagem") {
                corpo.replaceChildren();
                const p = document.createElement("p");
                p.className = "nota-sem-texto";
                p.textContent = podeEditar ? "Nota vazia. Clique em Editar para escrever." : "Nota vazia.";
                corpo.appendChild(p);
            }
            if (nota.texto.trim() === "" && (nota.desenho.length > 0 || nota.tipo === "imagem")) corpo.replaceChildren(); // (só desenho, ou só a imagem: nada de "Nota vazia")
            leitura.append(h, corpo);
        }
        campoAcesso.disabled = !podeGerenciar;
        botaoExcluir.hidden = !podeGerenciar;
    }

    /** Preenche o formulário com a nota (ao entrar na edição; não durante, para não apagar o que a pessoa está digitando). */
    function preencher(nota: Nota): void {
        campoTitulo.value = nota.titulo;
        campoNome.value = nota.nome;
        campoTipo.value = nota.tipo;
        campoFonte.value = nota.fonte;
        campoTamanho.value = String(nota.tamanhoFonte);
        campoAcesso.value = nota.acesso;
        campoTexto.value = nota.texto;
        canvasDesenho.hidden = false;
        desenho.mostrar(nota.desenho, true);
        escolherModo(false); // (a edição começa ESCREVENDO)
        imagemEditada = nota.imagem;
        estadoImagem.textContent = "";
        desenharEscolhaDeImagem();
        pessoasEditadas = new Map(nota.pessoas.map((p) => [p.usuario, { nome: p.nome, nivel: p.nivel }]));
    }

    botaoCriar.addEventListener("click", () => {
        abrirAProximaMinha = true;
        // (o 1º tipo que esta pessoa pode usar; o tipo de verdade se escolhe na edição, que abre sozinha quando a nota chega)
        opcoes.aoCriar(TIPOS_DE_NOTA.find((t) => podeUsarTipoDeNota(t.id, opcoes.quem()))?.id ?? TIPOS_DE_NOTA[0].id);
    });
    botaoFechar.addEventListener("click", () => abrir(null));
    botaoMostrar.addEventListener("click", () => {
        if (aberta !== null) opcoes.aoMostrar(aberta);
    });

    // --- O MENU DO CLIQUE DIREITO (cada item só aparece para quem pode; o servidor confere de novo) ---
    let notaDoMenu: number | null = null;
    function abrirMenu(nota: Nota, x: number, y: number): void {
        const quem = opcoes.quem();
        notaDoMenu = nota.id;
        menuEditar.hidden = !podeEditarNota(nota, quem);
        menuRenomear.hidden = !podeEditarNota(nota, quem);
        menuMostrar.hidden = !quem.mestre;
        menuGruposDaNota.hidden = !quem.mestre; // (os GRUPOS são só do mestre, como nos tokens e nas fichas)
        menuExcluir.hidden = !podeGerenciarNota(nota, quem);
        menu.hidden = false;
        // Dentro da janela: se não couber à direita/embaixo, abre para o lado oposto do clique (como o menu da bolsa).
        const caixa = menu.getBoundingClientRect();
        menu.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
        menu.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
        menuAbrir.focus({ preventScroll: true });
    }
    function fecharMenu(): void {
        menu.hidden = true;
        notaDoMenu = null;
    }
    /** O item do menu: fecha o menu e faz a ação com a nota (se ela ainda existe). */
    function noMenu(botao: HTMLButtonElement, acao: (nota: Nota) => void): void {
        botao.addEventListener("click", () => {
            const nota = notas.find((n) => n.id === notaDoMenu);
            fecharMenu();
            if (nota) acao(nota);
        });
    }
    noMenu(menuAbrir, (nota) => abrir(nota.id));
    noMenu(menuEditar, (nota) => {
        preencher(nota);
        abrir(nota.id, true);
    });
    noMenu(menuRenomear, (nota) => {
        const item = lista.querySelector<HTMLLIElement>(`li[data-nota="${nota.id}"]`);
        if (item) renomearNaLista(nota, item);
    });
    noMenu(menuMostrar, (nota) => opcoes.aoMostrar(nota.id));
    let pontoDoMenu = { x: 0, y: 0 }; // onde o menu da nota abriu (o de grupos abre no mesmo lugar)
    menu.addEventListener("pointerdown", () => {
        const r = menu.getBoundingClientRect();
        pontoDoMenu = { x: r.left, y: r.top };
    });
    noMenu(menuGruposDaNota, (nota) => abrirGruposDaNota(nota.id, pontoDoMenu.x, pontoDoMenu.y));
    noMenu(menuExcluir, (nota) => {
        if (confirm(`Apagar ${nomeDaNota(nota) ? `a nota "${nomeDaNota(nota)}"` : "esta nota"}? Isso não pode ser desfeito.`)) opcoes.aoExcluir(nota.id);
    });
    // O menu fecha com um aperto fora dele (captura: antes de qualquer outro tratamento), com Esc e ao mudar o tamanho da janela.
    document.addEventListener("pointerdown", (e) => {
        if (!menu.hidden && !menu.contains(e.target as Node)) fecharMenu();
    }, true);
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !menu.hidden) {
            e.stopPropagation();
            fecharMenu();
        }
    }, true);
    window.addEventListener("resize", fecharMenu);
    // Trocar o tipo ou a letra na edição troca o papel / a letra NA HORA (só vale ao Salvar).
    campoTipo.addEventListener("change", () => {
        vestirComOsCampos();
        atualizarImagemDaEdicao(); // (virou "Imagem": aparece o quadro e a linha da imagem; deixou de ser: somem)
    });
    // TIRAR a imagem (vale ao Salvar; Cancelar desfaz).
    botaoTirarImagem.addEventListener("click", () => {
        imagemEditada = "";
        estadoImagem.textContent = "";
        desenharEscolhaDeImagem();
        atualizarImagemDaEdicao();
    });
    // ENVIAR do computador: online, o arquivo vai ao servidor JÁ (ele confere o tipo pelos bytes e o tamanho); a nota passa a usá-lo ao Salvar.
    botaoEnviarImagem.addEventListener("click", () => arquivoImagem.click());
    arquivoImagem.addEventListener("change", async () => {
        const arquivo = arquivoImagem.files?.[0];
        arquivoImagem.value = ""; // (escolher o mesmo arquivo de novo também avisa)
        if (!arquivo || enviandoImagem) return;
        if (arquivo.size > MAX_BYTES_IMAGEM_NOTA) {
            estadoImagem.textContent = `Imagem grande demais (${(arquivo.size / 1048576).toFixed(1)} MB): o máximo é ${MAX_BYTES_IMAGEM_NOTA / 1048576} MB.`;
            return;
        }
        enviandoImagem = true;
        estadoImagem.textContent = "Enviando…";
        desenharEscolhaDeImagem();
        const resultado = await opcoes.enviarImagem(arquivo);
        enviandoImagem = false;
        if (resultado.ok) {
            imagemEditada = `enviada:${resultado.id}`;
            estadoImagem.textContent = "Imagem enviada: clique em Salvar para usá-la.";
        } else estadoImagem.textContent = resultado.erro;
        desenharEscolhaDeImagem();
        if (editando) atualizarImagemDaEdicao();
    });
    campoFonte.addEventListener("change", () => {
        vestirComOsCampos();
        crescerTexto(); // (outra letra = outra altura do texto)
    });
    // A FONTE chega DEPOIS (o arquivo baixa quando é usada pela 1ª vez): quando termina de carregar, o texto em edição é medido de novo (senão fica cortado ou sobrando).
    document.fonts?.addEventListener("loadingdone", () => {
        if (editando) crescerTexto();
    });
    campoTamanho.addEventListener("change", () => {
        vestirComOsCampos();
        crescerTexto(); // (letra maior = texto mais alto)
    });
    // Trocar o acesso refaz a frase e as opções dos jogadores (o que cada um pode ganhar depende dele).
    campoAcesso.addEventListener("change", () => {
        const nota = notas.find((n) => n.id === aberta);
        if (nota && editando) desenharPessoas(nota, podeGerenciarNota(nota, opcoes.quem()));
    });
    campoTexto.addEventListener("input", crescerTexto);
    // ESC: na edição, cancela (sem salvar); lendo, fecha a janela. (Vale com o foco DENTRO da janela, como na ficha.)
    painel.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            if (editando) botaoCancelar.click();
            else abrir(null);
        } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey) && editando) {
            e.preventDefault();
            form.requestSubmit();
        } else if ((e.ctrlKey || e.metaKey) && !e.altKey && editando && (e.key.toLowerCase() === "z" || e.key.toLowerCase() === "y")) {
            // CTRL+Z / CTRL+SHIFT+Z / CTRL+Y (5º ajuste de 06/12/2026): no TÍTULO e no TEXTO, fica o desfazer do próprio navegador (desfaz a digitação);
            // fora deles (no modo Desenhar, no papel, nos botões), desfaz/refaz os TRAÇOS do desenho.
            const alvo = e.target as HTMLElement;
            if (alvo.matches("input[type=text], input:not([type]), textarea")) return;
            const refazer = e.key.toLowerCase() === "y" || e.shiftKey;
            e.preventDefault(); // (mesmo sem nada a desfazer: o navegador não faz outra coisa com a tecla)
            if (refazer) desenho.refazer();
            else desenho.desfazer();
        }
    });

    // ARRASTAR a janela pela barra de cima (fora dos botões). O lugar vai por variáveis CSS (--nota-x, --nota-y), nunca por estilo que precise ser vencido.
    let arrasto: { dx: number; dy: number } | null = null;
    function posicionar(x: number, y: number): void {
        const maxX = window.innerWidth - Math.min(painel.offsetWidth, 120);
        const maxY = window.innerHeight - topo.offsetHeight - 8;
        painel.style.setProperty("--nota-x", `${Math.round(Math.max(0, Math.min(maxX, x)))}px`);
        painel.style.setProperty("--nota-y", `${Math.round(Math.max(0, Math.min(maxY, y)))}px`);
    }
    topo.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 || (e.target instanceof Element && e.target.closest("button"))) return;
        arrasto = { dx: e.clientX - painel.offsetLeft, dy: e.clientY - painel.offsetTop };
        topo.setPointerCapture(e.pointerId);
        e.preventDefault();
    });
    topo.addEventListener("pointermove", (e) => {
        if (arrasto) posicionar(e.clientX - arrasto.dx, e.clientY - arrasto.dy);
    });
    const soltar = (): void => {
        if (!arrasto) return;
        arrasto = null;
        guardarPreferencia(CHAVE_LUGAR_JANELA_NOTA, `${painel.offsetLeft},${painel.offsetTop}`); // (da próxima vez abre aqui)
    };

    // REDIMENSIONAR pela alça do canto (como a da ficha). O tamanho vai por variáveis CSS (--nota-largura, --nota-altura), nunca menor que o mínimo nem passando da tela.
    const alcaRedimensionar = pegar("nota-janela-redimensionar");
    function dimensionar(largura: number, altura: number): void {
        const maxLargura = Math.max(LARGURA_MIN_JANELA_NOTA, window.innerWidth - Math.max(painel.offsetLeft, 0) - 8);
        const maxAltura = Math.max(ALTURA_MIN_JANELA_NOTA, window.innerHeight - Math.max(painel.offsetTop, 0) - 8);
        painel.style.setProperty("--nota-largura", `${Math.round(Math.min(maxLargura, Math.max(LARGURA_MIN_JANELA_NOTA, largura)))}px`);
        painel.style.setProperty("--nota-altura", `${Math.round(Math.min(maxAltura, Math.max(ALTURA_MIN_JANELA_NOTA, altura)))}px`);
    }
    let redimensionando: { x: number; y: number; largura: number; altura: number } | null = null;
    alcaRedimensionar.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        e.preventDefault();
        // (o lugar fica PRESO onde está: sem isto, uma janela centralizada andaria para o lado enquanto cresce)
        posicionar(painel.offsetLeft, painel.offsetTop);
        redimensionando = { x: e.clientX, y: e.clientY, largura: painel.offsetWidth, altura: painel.offsetHeight };
        alcaRedimensionar.setPointerCapture(e.pointerId);
    });
    alcaRedimensionar.addEventListener("pointermove", (e) => {
        if (redimensionando) dimensionar(redimensionando.largura + e.clientX - redimensionando.x, redimensionando.altura + e.clientY - redimensionando.y);
    });
    const terminouRedimensionar = (): void => {
        if (!redimensionando) return;
        redimensionando = null;
        guardarPreferencia(CHAVE_TAMANHO_JANELA_NOTA, `${painel.offsetWidth},${painel.offsetHeight}`);
        guardarPreferencia(CHAVE_LUGAR_JANELA_NOTA, `${painel.offsetLeft},${painel.offsetTop}`);
    };
    alcaRedimensionar.addEventListener("pointerup", terminouRedimensionar);
    alcaRedimensionar.addEventListener("pointercancel", terminouRedimensionar);

    /** Ao abrir: o tamanho e o lugar que o navegador lembra (cabendo na tela de agora). Sem nada guardado, o CSS abre grande e no meio. */
    function aplicarLugarGuardado(): void {
        const numeros = (chave: string): number[] | null => {
            const partes = (lerPreferencia(chave) ?? "").split(",").map(Number);
            return partes.length === 2 && partes.every((n) => Number.isFinite(n)) ? partes : null;
        };
        const tamanho = numeros(CHAVE_TAMANHO_JANELA_NOTA);
        const lugar = numeros(CHAVE_LUGAR_JANELA_NOTA);
        if (lugar) posicionar(lugar[0], lugar[1]);
        if (tamanho) dimensionar(tamanho[0], tamanho[1]);
    }
    topo.addEventListener("pointerup", soltar);
    topo.addEventListener("pointercancel", soltar);
    botaoEditar.addEventListener("click", () => {
        const nota = notas.find((n) => n.id === aberta);
        if (!nota) return;
        preencher(nota);
        abrir(nota.id, true);
    });
    botaoCancelar.addEventListener("click", () => {
        editando = false;
        desenhar();
    });
    form.addEventListener("submit", (e) => {
        e.preventDefault();
        const nota = notas.find((n) => n.id === aberta);
        if (!nota) return;
        const mudancas: MudancasDaNota = {};
        if (campoTitulo.value !== nota.titulo) mudancas.titulo = campoTitulo.value;
        if (campoNome.value.trim() !== nota.nome) mudancas.nome = campoNome.value.trim();
        if (campoTipo.value !== nota.tipo) mudancas.tipo = campoTipo.value as TipoDeNota;
        if (campoFonte.value !== nota.fonte) mudancas.fonte = campoFonte.value as FonteDaNota;
        if (Number(campoTamanho.value) !== nota.tamanhoFonte) mudancas.tamanhoFonte = Number(campoTamanho.value);
        if (campoTexto.value !== nota.texto) mudancas.texto = campoTexto.value;
        if (!campoAcesso.disabled && campoAcesso.value !== nota.acesso) mudancas.acesso = campoAcesso.value as AcessoDaNota;
        const pessoas = pessoasDaEdicao();
        if (podeGerenciarNota(nota, opcoes.quem()) && JSON.stringify(pessoas) !== JSON.stringify(nota.pessoas)) mudancas.pessoas = pessoas;
        if (desenho.mudou()) mudancas.desenho = desenho.tracos();
        // A IMAGEM (só o mestre muda): a escolhida; se a nota deixou de ser de imagem, ela perde a imagem (e o servidor apaga a enviada que ninguém mais usa).
        if (opcoes.quem().mestre) {
            const imagem = campoTipo.value === "imagem" ? imagemEditada : "";
            if (imagem !== nota.imagem) mudancas.imagem = imagem;
        }
        if (Object.keys(mudancas).length > 0) opcoes.aoSalvar(nota.id, mudancas);
        editando = false; // (volta à leitura; o texto novo aparece quando o servidor confirmar)
        desenhar();
    });
    botaoExcluir.addEventListener("click", () => {
        const nota = notas.find((n) => n.id === aberta);
        if (nota && confirm(`Apagar ${tituloDaNota(nota) ? `a nota "${tituloDaNota(nota)}"` : "esta nota"}? Isso não pode ser desfeito.`)) opcoes.aoExcluir(nota.id);
    });

    desenhar();
    return {
        receberTodas(novas) {
            notas = [...novas];
            desenhar();
        },
        receber(nota) {
            const nova = !notas.some((n) => n.id === nota.id);
            notas = nova ? [...notas, nota] : notas.map((n) => (n.id === nota.id ? nota : n));
            if (nova && abrirAProximaMinha && eDonoDaNota(nota, opcoes.quem())) {
                abrirAProximaMinha = false;
                preencher(nota);
                abrir(nota.id, true);
                return;
            }
            // Editando ESTA nota: não mexe no formulário (o que a pessoa digita não some); o resto se redesenha.
            if (editando && nota.id === aberta) {
                desenharLista();
                refazerMenuDeGrupos();
                return;
            }
            desenhar();
            refazerMenuDeGrupos(); // (o "Grupos…" aberto mostra o ✓ novo)
        },
        remover(id) {
            notas = notas.filter((n) => n.id !== id);
            desenhar();
        },
        mostrar(id) {
            const nota = notas.find((n) => n.id === id);
            if (!nota) return;
            if (editando && aberta !== id) return opcoes.avisar(`O mestre mostrou a nota "${nomeDaNota(nota) || nomeDoTipo(nota.tipo)}" a todos: ela está na aba Notas.`);
            if (!editando) abrir(id);
        },
        atualizar: desenhar,
        atualizarLista: () => {
            desenharLista();
            refazerMenuDeGrupos();
        },
        todas: () => notas,
    };
}
