// =====================================================================
// BOLSA (HTML): a aba "Bolsa" da coluna da direita (ao lado do chat), onde se GUARDAM tokens e fichas. (Já foi uma caixa flutuante no canto.)
//   - Arrastar um token do tabuleiro até aqui e soltar o guarda (ele some do mapa).
//   - Arrastar uma fichinha daqui para o mapa coloca o token na casa onde soltar.
//   - O botão "⤢ Criar/editar" EXPANDE a bolsa: ela cobre quase a tela toda (sobra só uma margem) e mostra a
//     área "Criar token", onde se escolhe nome, imagem (opcional), tamanho, cor de PREENCHIMENTO e cor
//     da BORDA e se cria um token novo. Fechar: botão "Fechar", Esc ou clique na margem.
//   - A imagem fica por cima do preenchimento (as partes transparentes herdam a cor de preenchimento).
//     O CLIQUE DIREITO numa ficha abre um menu: "Editar token…" (nome, tamanho, cores, imagem) e
//     "Alterar imagem…". (Remover a imagem fica dentro da janela "Editar token".)
//
// SELEÇÃO (como no Windows): o 1º clique num token ou numa ficha o SELECIONA; um clique de novo no que é o único selecionado (ou o Enter, ou
// o duplo clique) o ABRE ("Editar token" / a janela da ficha). Ctrl+clique soma ou tira um item, Shift+clique seleciona um intervalo, Ctrl+A
// seleciona tudo, e arrastar o mouse numa área VAZIA da lista desenha um retângulo que seleciona o que ele toca. Com vários selecionados, a
// linha da pesquisa dá lugar a uma barra de ações ("N selecionados · Excluir"), e o clique direito abre o menu das ações em grupo.
//
// Aberta, a barra de pesquisa do topo filtra as fichas pelo nome (ou pelo tamanho, ex.: "3x3").
//
// O arrasto de um token do mapa é do PixiJS (tokens.ts). Este módulo cuida do
// painel e do arrasto que COMEÇA aqui: como o clique começa num elemento HTML,
// acompanhamos o mouse pelo documento e repassamos ao tokens.ts por callbacks.
// O recorte da imagem é do editorImagem.ts. A marcação e o CSS ficam no index.html.
// =====================================================================

import type { PointData } from "pixi.js";
import {
    CHAVE_PASTAS_FICHAS,
    CHAVE_PASTAS_NOTAS,
    CHAVE_PASTAS_TOKENS,
    COR_BORDA_INICIAL_TOKEN,
    COR_INICIAL_TOKEN,
    MAX_CARACTERES_NOME_TOKEN,
    MAX_FICHAS,
    MAX_TOKENS,
    TAMANHO_INICIAL_TOKEN,
    CHAVE_ABA_BOLSA,
    CHAVE_FILTROS_OCULTOS,
    CHAVE_ORDEM_FICHAS,
    CHAVE_ORDEM_TOKENS,
    MAX_GRUPOS,
    MS_SEGURAR_ARRASTO_BOLSA,
    PX_TOLERANCIA_SEGURAR,
} from "../config";
import { estado, fichaDeJogador, podeConfigurarToken, podeEditarFicha, podeExcluirFicha, podeExcluirToken, fichaUnicaComVariosTokens, modelosDaFicha, motivoFichaOcupada, quantosModelos, type Ficha, type Grupo, type Pasta, type StatusNovo, type Token } from "../estado";
import { criarEditorGrupo } from "./editorGrupo";
import { criarTokensDaFicha } from "./tokensDaFicha";
import { criarEditorStatus } from "./editorStatus";
import { corCss, escolherArquivo, marcarEscolhida, montarPaleta, pintarDisco } from "./aparenciaToken";
import { criarPastasDaBolsa, type PastasDaBolsa, type TipoDePasta } from "./pastas";
import type { Nota } from "../notas";
import { guardarPreferencia, lerPreferencia } from "./preferencias";

/** O que a área "Criar token" pede ao criar. */
export interface DadosNovoToken {
    nome: string;
    cor: number; // preenchimento
    corBorda: number;
    tamanho: number;
    imagem: string | null;
    ficha?: number | null; // "Gerar um token" a partir de uma ficha: o token já nasce com ela atribuída
}

export interface OpcoesBolsa {
    /**
     * O usuário apertou o mouse numa fichinha: começar a arrastar aquele token.
     * Devolve false se não for possível agora (a bolsa então não acompanha o mouse).
     */
    aoComecarArrasto(id: number, ponto: PointData): boolean;
    /** O mouse andou durante o arrasto (ponto na TELA). */
    aoArrastar(ponto: PointData): void;
    /** O usuário soltou o botão do mouse. */
    aoSoltar(): void;
    /**
     * O usuário pediu um token novo: nome, cor de preenchimento e de borda (0xRRGGBB), tamanho 1 a 4 e a
     * imagem recortada (ou null). Modo local: devolve o token criado, ou null se não coube. Online: o pedido vai ao servidor
     * e devolve "enviado"; o token só existe quando o servidor grava o arquivo e avisa (`bolsa.tokenCriado`), ou recusa
     * (`bolsa.tokenRecusado`).
     */
    aoCriarToken(dados: DadosNovoToken): Token | "enviado" | null;
    /** O usuário pediu "Excluir token…" no menu de uma ficha (quem trata pede a confirmação). */
    aoExcluir(token: Token): void;
    /** Mostra um aviso curto no canto (ex.: "Token criado na bolsa"). */
    aoAvisar(texto: string): void;
    /** Mudar a estrela e/ou os grupos de vários itens (tokens ou fichas) de uma vez; cada alteração diz o id e o que muda. Online vira pedidos ao servidor. */
    aoAlterarItens(tipo: "tokens" | "fichas", alteracoes: { id: number; favorito?: boolean; grupos?: number[] }[]): void;
    /** Criar um grupo (nome e cor). Devolve o grupo (modo local), "enviado" (online: ele chega por `bolsa.grupoCriado`) ou null (limite). */
    aoCriarGrupo(nome: string, cor: number): Grupo | "enviado" | null;
    /** Mudar o nome e/ou a cor de um grupo. */
    aoEditarGrupo(id: number, mudancas: { nome?: string; cor?: number }): void;
    /** Excluir um grupo (quem trata pede a confirmação; os itens continuam, só perdem a marca). */
    aoExcluirGrupo(grupo: Grupo): void;
    /** O usuário pediu para excluir VÁRIOS tokens de uma vez (quem trata pede UMA confirmação). */
    aoExcluirTokens(tokens: Token[]): void;
    /** O usuário pediu para excluir VÁRIAS fichas de uma vez (quem trata pede UMA confirmação). */
    aoExcluirFichas(fichas: Ficha[]): void;
    /** O usuário clicou num documento da aba Fichas: abrir essa ficha para editar. */
    aoAbrirFicha(ficha: Ficha): void;
    /** O usuário pediu "Excluir ficha" (menu do clique direito, ou a tecla Delete, num documento): quem trata pede a confirmação. */
    aoExcluirFicha(ficha: Ficha): void;
    /** "Duplicar ficha": online o SERVIDOR cria a cópia (devolve "enviada"; ela chega por `fichaCriada`); no modo local devolve a cópia (ou null se a mesa já tem fichas demais). Sem tokens ligados. */
    aoDuplicarFicha(ficha: Ficha): Ficha | "enviada" | null;
    /** A bolsa foi expandida (quem a criou fecha menus e balões que ficariam soltos por baixo). */
    aoAbrir(): void;
    /**
     * Abre o editor de recorte com este arquivo (`corFundo` = o preenchimento do token, que aparece atrás
     * das partes transparentes). Devolve a miniatura recortada, ou null se o usuário cancelou.
     */
    editarImagem(arquivo: File, corFundo: number): Promise<string | null>;
    /** O usuário pediu "Editar token…" no menu de uma ficha: abrir a janela de edição desse token. */
    aoEditar(token: Token): void;
    /** O usuário pediu "Duplicar token": online o SERVIDOR cria a cópia (devolve "enviado"; ela chega por `tokenCriado`); no modo local devolve a cópia (ou null se a mesa já tem tokens demais). */
    aoDuplicar(token: Token): Token | "enviado" | null;
    /** Os STATUS (barras) da MESA mudaram no editor da bolsa em tela cheia: aplicar AO VIVO a TODOS os tokens e peças. `status` = a lista inteira. */
    aoMudarStatus(status: StatusNovo[]): void;
    /** "Botar"/"Tirar" na caixa "Tokens da ficha": liga o token à ficha (`idFicha`) ou desfaz a ligação (`null`). Online o servidor confere (ficha única com token = recusa). */
    aoLigarFicha(token: Token, idFicha: number | null): void;
    /** "Compartilhar…" (só o mestre): abre a janela de liberações de um token, uma ficha ou um grupo. */
    aoCompartilhar(item: "tokens" | "fichas" | "grupos" | "pastas", id: number, nome: string): void;
    /** PASTAS da bolsa em tela cheia (ver ui/pastas.ts): criar, renomear, pôr dentro de outra, apagar e pôr itens numa pasta. */
    aoCriarPasta(tipo: TipoDePasta, nome: string, pai: number | null): void;
    aoRenomearPasta(pasta: Pasta, nome: string): void;
    aoMoverPasta(pasta: Pasta, pai: number | null): void;
    aoExcluirPasta(pasta: Pasta): void;
    aoMoverParaPasta(tipo: Exclude<TipoDePasta, "mapas">, ids: number[], pasta: number | null): void;
    /** As NOTAS que esta pessoa vê (moram no ui/notas.ts): a bolsa precisa delas para as PASTAS de notas (contar o que há em cada pasta e saber se uma nota muda de pasta). */
    notas(): readonly Nota[];
    /** A lista de notas precisa ser refeita (a pasta aberta, a visão em pastas ou os grupos mudaram). */
    aoMudarListaDeNotas(): void;
    /** Excluir VÁRIAS notas selecionadas (Delete, a barra ou o menu da seleção): quem trata pede uma confirmação e só apaga as que a pessoa pode. */
    aoExcluirNotas(ids: number[]): void;
    /** Os GRUPOS de várias notas mudaram pelo menu de grupos da seleção (só o mestre; o servidor confere). */
    aoAgruparNotas(alteracoes: { id: number; grupos: number[] }[]): void;
    /** A caixa de confirmar do jogo (a bolsa do canto pergunta antes de mudar um item de pasta). */
    confirmar(pergunta: { titulo: string; mensagem: string; confirmar: string }): Promise<boolean>;
    /** Duplo clique (ou Enter) num token da bolsa: abrir a ficha atribuída a ele (sem ficha, quem trata avisa). */
    aoAbrirFichaDoToken(token: Token): void;
    /** Quem chama de fora avisou que os TOKENS mudaram (`atualizar`): repassa a quem mais mostra tokens (a janela da ficha mostra os ícones dos tokens ligados). */
    aoTokensMudarem?(): void;
    /** O botão "recolher" da fichinha: tirar do tabuleiro TODAS as peças deste token (modelo). */
    aoRecolherPecas(modelo: number): void;
    /**
     * O usuário clicou em "Criar ficha" (a ficha nasce VAZIA, com o arquivo criado na hora). Modo local: devolve a ficha criada (ou null se não coube). Online: o pedido vai ao
     * servidor e devolve "enviada"; a ficha só existe quando o servidor a grava e avisa (`bolsa.fichaSalva`), ou recusa
     * (`bolsa.fichaRecusada`). Com `token` (um token da bolsa SEM ficha): a ficha nasce com o NOME dele e já LIGADA a ele.
     */
    aoCriarFicha(token?: Token): Ficha | "enviada" | null;
}

/** As seções da carteira: os tokens guardados (o que a bolsa já era) e as fichas de personagem (em construção). */
export type AbaBolsa = "tokens" | "fichas";
/** De quem é uma seleção: os tokens, as fichas ou (4ª rodada de 09/12/2026) as notas. */
type TipoDeSelecao = AbaBolsa | "notas";
/** As abas que são um MODO À PARTE da bolsa (o CSS esconde o que é de tokens e fichas e mostra o painel delas): "condicoes" e "status" só existem na bolsa em tela cheia. */
export type AbaExtra = "mapas" | "jogadores" | "condicoes" | "status" | "notas"; // "notas": a subaba NOTAS (06/12/2026; o painel é o ui/notas.ts)
const ABAS_EXTRAS: readonly AbaExtra[] = ["mapas", "jogadores", "condicoes", "status", "notas"];
const CLASSES_DAS_ABAS_EXTRAS = ABAS_EXTRAS.map((a) => `aba-${a}`);
const eAbaExtra = (aba: string): aba is AbaExtra => (ABAS_EXTRAS as readonly string[]).includes(aba);

export interface Bolsa {
    /** A aba aberta agora. */
    readonly aba: AbaBolsa;
    /** Troca de aba. */
    escolherAba(aba: AbaBolsa): void;
    /** Refaz a lista de fichinhas conforme os tokens guardados no estado. */
    atualizar(): void;
    /** O servidor criou um token: refaz a lista e, se foi o que esta pessoa pediu, limpa o formulário e libera o botão. */
    tokenCriado(token: Token): void;
    /** O servidor recusou (ou a conexão caiu): se esta pessoa esperava um token, mostra o motivo e libera o botão. */
    tokenRecusado(motivo: string): void;
    /** Os grupos mudaram (criado, editado, excluído, por esta pessoa ou outra): refaz os "chips" e as duas listas. */
    atualizarGrupos(): void;
    /** O servidor criou um grupo (online). Se foi esta pessoa que o pediu, termina o que ela estava fazendo (ex.: adicionar os selecionados a ele). */
    grupoCriado(grupo: Grupo): void;
    /** Os STATUS da mesa mudaram (por esta pessoa ou outra): refaz o editor de status da tela cheia. */
    statusMudaram(): void;
    /** Refaz a lista da aba Fichas conforme `estado.fichas`. */
    atualizarFichas(): void;
    /** "Criar ficha" a partir de um token da bolsa: cria a ficha com o nome dele, liga os dois e abre a ficha. */
    criarFichaDoToken(token: Token): void;
    /** Quais fichas estão abertas nas janelas de edição (lista vazia = nenhuma): o nome delas ganha outra cor na lista. */
    marcarFichaAberta(ids: number[]): void;
    /** O servidor criou uma ficha: libera o botão "Criar ficha" e, se foi esta pessoa que a pediu, ABRE a ficha nova (a lista é refeita a partir de `estado.fichas`). */
    fichaSalva(ficha?: Ficha): void;
    /** O servidor recusou (ou a conexão caiu): se esta pessoa esperava uma ficha, mostra o motivo e libera o formulário. */
    fichaRecusada(motivo: string): void;
    /** O ponto da TELA está em cima da bolsa? */
    contem(ponto: PointData): boolean;
    /** Liga/desliga o destaque "pode soltar aqui". */
    marcarAlvo(sobre: boolean): void;
    /**
     * Mostra, POR CIMA da bolsa, uma cópia em HTML do token que está sendo arrastado (o token de verdade é do
     * canvas, que fica atrás dos painéis). Centro e diâmetro em pixels da tela; `borda` = espessura da borda.
     */
    mostrarFantasma(token: Token, centro: PointData, diametro: number, borda: number): void;
    /** Esconde a cópia do token arrastado. */
    esconderFantasma(): void;
    /** true enquanto a bolsa está EXPANDIDA (tela cheia: criar e editar). */
    readonly expandida: boolean;
    /** As PASTAS da bolsa (ui/pastas.ts): a aba Notas usa a barra, os ladrilhos e o arrastar das pastas de notas (09/12/2026). */
    readonly pastas: PastasDaBolsa;
    /** A SELEÇÃO das notas (4ª rodada de 09/12/2026): o clique num cartão (o 1º seleciona, o 2º chama `abrir`; Ctrl e Shift na bolsona). */
    clicarNota(id: number, e: MouseEvent, abrir: () => void): void;
    /** Clique direito numa nota: com várias selecionadas (esta entre elas), abre o menu da seleção e devolve true; senão seleciona só ela e devolve false. */
    menuDaNota(id: number, x: number, y: number): boolean;
    /** As notas que um arrasto leva (as selecionadas, se esta está entre elas). */
    idsParaArrastarNota(id: number): number[];
    /** A lista de notas foi redesenhada: repõe o destaque das selecionadas. */
    notasRedesenhadas(): void;
    /** A visão em pastas da aba Notas está ligada? (o 📁 da barra) */
    verPastasDasNotas(): boolean;
    /** Abre a janela de criar grupo (o "+ Grupo" das notas usa a mesma da bolsa). */
    criarGrupo(): void;
    /** Abre a janela de editar um grupo (o botão direito num chip de grupo das notas). */
    editarGrupo(grupo: Grupo): void;
    /** Expande a bolsa (tela cheia). */
    abrir(): void;
    /** Volta a bolsa ao canto (o tamanho de sempre). */
    fechar(): void;
}

function pegar<T extends HTMLElement>(id: string): T {
    return document.getElementById(id) as T;
}

export function criarBolsa(opcoes: OpcoesBolsa): Bolsa {
    const bolsa = pegar("bolsa");
    const coluna = pegar("chat"); // a COLUNA da direita (chat e bolsa): a tela cheia escurece o fundo por uma classe dela
    const itens = pegar("bolsa-itens");
    // Os FILTROS (ordem, favoritos, grupos): na bolsa em TELA CHEIA eles ficam logo ACIMA da grade, nas abas Tokens E Fichas (o mesmo layout nas duas; pedido do dono, 17/11/2026);
    // na bolsa do canto, no lugar de sempre (o topo).
    const caixaDeFiltros = pegar("bolsa-organizar");
    const lugarDoOrganizar = { pai: caixaDeFiltros.parentElement as HTMLElement, depois: caixaDeFiltros.nextSibling };
    function posicionarOrganizar(): void {
        const juntoDosTokens = expandida && !CLASSES_DAS_ABAS_EXTRAS.some((c) => bolsa.classList.contains(c));
        const tipo = aba === "fichas" ? "fichas" : "tokens";
        const vazia = tipo === "fichas" ? fichasVazia : pegar("bolsa-vazia");
        // (os filtros ficam logo ANTES do aviso de lista vazia, que vem antes da grade)
        if (juntoDosTokens && caixaDeFiltros.nextElementSibling !== vazia) vazia.before(caixaDeFiltros);
        else if (!juntoDosTokens && caixaDeFiltros.parentElement !== lugarDoOrganizar.pai) lugarDoOrganizar.pai.insertBefore(caixaDeFiltros, lugarDoOrganizar.depois);
        caixaDeFiltros.classList.toggle("junto-dos-tokens", juntoDosTokens);
        // A BARRA DAS PASTAS: na BOLSONA, a da aba aberta fica logo ACIMA da linha dos filtros (ordenar, ★, grupos); na BOLSINHA do canto as duas moram no RODAPÉ,
        // logo acima do "Abrir bolsa" (o CSS mostra só a da aba aberta, pelo `data-tipo`).
        const rodape = pegar("bolsa-gerenciar");
        for (const t of ["tokens", "fichas"] as const) {
            const barra = pastas.barra(t);
            if (juntoDosTokens && t === tipo) {
                if (barra.nextElementSibling !== caixaDeFiltros) caixaDeFiltros.before(barra);
            } else if (barra.parentElement !== rodape.parentElement) rodape.before(barra);
        }
        // A das NOTAS (09/12/2026): na BOLSONA com a aba Notas aberta, logo acima dos filtros das notas (#notas-organizar), como nas outras abas; senão, no rodapé.
        const barraDasNotas = pastas.barra("notas");
        const filtrosDasNotas = pegar("notas-organizar");
        if (expandida && bolsa.classList.contains("aba-notas")) {
            if (barraDasNotas.nextElementSibling !== filtrosDasNotas) filtrosDasNotas.before(barraDasNotas);
        } else if (barraDasNotas.parentElement !== rodape.parentElement) rodape.before(barraDasNotas);
        // A dos MAPAS (11/12/2026; criada pelo ui/bolsaMapas.ts): na BOLSONA logo acima da linha de ordem e grupos dos mapas; na BOLSINHA, no rodapé.
        const barraDosMapas = bolsa.querySelector<HTMLElement>('.bolsa-pastas-barra[data-tipo="mapas"]');
        const filtrosDosMapas = document.getElementById("bolsa-mapas-organizar");
        if (barraDosMapas && filtrosDosMapas) {
            if (expandida) {
                if (barraDosMapas.nextElementSibling !== filtrosDosMapas) filtrosDosMapas.before(barraDosMapas);
            } else if (barraDosMapas.parentElement !== rodape.parentElement) rodape.before(barraDosMapas);
        }
    }
    const vazia = pegar("bolsa-vazia");
    const botaoGerenciar = pegar<HTMLButtonElement>("bolsa-gerenciar"); // o ⤢ do alto: abre a tela cheia
    const botaoCriarToken = pegar<HTMLButtonElement>("bolsa-criar-token-botao"); // o "+ Criar token" da linha da pesquisa (abre a tela cheia)
    const botaoFechar = pegar<HTMLButtonElement>("bolsa-fechar");
    const botoesTamanho = Array.from(bolsa.querySelectorAll<HTMLButtonElement>("button[data-tamanho]"));
    const amostras = pegar("bolsa-amostras");
    const amostrasBorda = pegar("bolsa-amostras-borda");
    const seletorCor = pegar<HTMLInputElement>("bolsa-cor");
    const seletorCorBorda = pegar<HTMLInputElement>("bolsa-cor-borda");
    const previa = pegar("bolsa-previa");
    const campoNome = pegar<HTMLInputElement>("bolsa-nome");
    const botaoImagem = pegar<HTMLButtonElement>("bolsa-imagem-escolher");
    const botaoSemImagem = pegar<HTMLButtonElement>("bolsa-imagem-remover");
    const arquivo = pegar<HTMLInputElement>("bolsa-arquivo");
    const botaoCriar = pegar<HTMLButtonElement>("bolsa-criar-botao");
    const aviso = pegar("bolsa-aviso");
    const campoBusca = pegar<HTMLInputElement>("bolsa-busca"); // a pesquisa dos TOKENS
    const campoBuscaFichas = pegar<HTMLInputElement>("bolsa-fichas-busca"); // a pesquisa das FICHAS (independente da outra)
    const fantasma = pegar("token-fantasma");
    let fantasmaPintado = ""; // o que a cópia mostra agora (para repintar só quando o token muda)
    const menuFicha = pegar("menu-ficha");
    const menuEditar = pegar<HTMLButtonElement>("menu-ficha-editar");
    const menuDuplicar = pegar<HTMLButtonElement>("menu-ficha-duplicar"); // "Duplicar token": um token igual (ficha, grupos e pasta; sem o favorito)
    const menuFichaDoToken = pegar<HTMLButtonElement>("menu-ficha-ficha"); // "Abrir ficha" (se o token tem uma) ou "Criar ficha" (se não tem)
    const menuExcluir = pegar<HTMLButtonElement>("menu-ficha-excluir");
    const menuRecolher = pegar<HTMLButtonElement>("menu-ficha-recolher"); // "Recolher do tabuleiro": tira as peças deste token que estão NESTE mapa
    const menuDoc = pegar("menu-doc");
    const menuDocAbrir = pegar<HTMLButtonElement>("menu-doc-abrir");
    const menuDocExcluir = pegar<HTMLButtonElement>("menu-doc-excluir");
    const menuDocGerarToken = pegar<HTMLButtonElement>("menu-doc-gerar-token");
    const menuDocAdicionarToken = pegar<HTMLButtonElement>("menu-doc-adicionar-token"); // apagado se a ficha é única e já tem token
    const menuDocTokens = pegar<HTMLButtonElement>("menu-doc-tokens");
    const fichasVazia = pegar("bolsa-fichas-vazia");
    const listaFichas = pegar("bolsa-fichas-lista");
    const listaNotas = pegar("notas-lista"); // (quem desenha os cartões é o ui/notas.ts; aqui só a SELEÇÃO deles)
    // As PASTAS (só na tela cheia; ver ui/pastas.ts): a barra (caminho + "+ Pasta") fica logo acima de cada grade, antes do aviso de lista vazia.
    const pastas = criarPastasDaBolsa({
        aoCriar: (tipo, nome, pai) => opcoes.aoCriarPasta(tipo, nome, pai),
        aoRenomear: (pasta, nome) => opcoes.aoRenomearPasta(pasta, nome),
        aoMoverPasta: (pasta, pai) => opcoes.aoMoverPasta(pasta, pai),
        aoExcluir: (pasta) => opcoes.aoExcluirPasta(pasta),
        aoMoverItens: (tipo, ids, pasta) => {
            if (tipo === "notas") {
                // As NOTAS (09/12/2026): o mesmo jeito dos tokens e fichas (só o que muda de pasta; a bolsinha pergunta antes), sem seleção.
                const mudam = ids.filter((id) => {
                    const nota = opcoes.notas().find((n) => n.id === id);
                    return nota !== undefined && nota.pasta !== pasta;
                });
                if (mudam.length === 0) return;
                selecao.notas.ids = new Set(); // (as notas saem da vista: a seleção delas não fica pendurada)
                if (expandida) return opcoes.aoMoverParaPasta("notas", mudam, pasta);
                const destino = pasta === null ? "\\ (a raiz)" : (estado.pastas.find((p) => p.id === pasta)?.nome ?? "esta pasta");
                void opcoes.confirmar({ titulo: "Mudar de pasta?", mensagem: `${mudam.length === 1 ? "Esta nota" : `Estas ${mudam.length} notas`} irá para a pasta "${destino}".`, confirmar: "Mover" }).then((sim) => {
                    if (sim) opcoes.aoMoverParaPasta("notas", mudam, pasta);
                });
                return;
            }
            // Só conta o que MUDA de pasta (soltar na pasta onde já está não faz nada).
            const lista: { id: number; pasta?: number | null }[] = tipo === "tokens" ? estado.tokens : estado.fichas;
            const pastaDe = (item: { pasta?: number | null }): number | null => item.pasta ?? null;
            const mudam = ids.filter((id) => {
                const item = lista.find((i) => i.id === id);
                return item !== undefined && pastaDe(item) !== pasta;
            });
            if (mudam.length === 0) return;
            const mover = (): void => {
                selecao[tipo].ids = new Set(); // (os itens saem da vista: a seleção deles não fica pendurada)
                opcoes.aoMoverParaPasta(tipo, ids, pasta);
            };
            // Na bolsa do CANTO (a "bolsinha") um arrasto errado é fácil: pergunta antes. Na tela cheia move direto.
            if (expandida) return mover();
            const destino = pasta === null ? "\\ (a raiz)" : (estado.pastas.find((p) => p.id === pasta)?.nome ?? "esta pasta");
            const quantos = mudam.length === 1 ? (tipo === "tokens" ? "Este token" : "Esta ficha") : `Estes ${mudam.length} itens`;
            void opcoes.confirmar({ titulo: "Mudar de pasta?", mensagem: `${quantos} irá para a pasta "${destino}".`, confirmar: "Mover" }).then((sim) => {
                if (sim) mover();
            });
        },
        aoCompartilhar: (pasta) => opcoes.aoCompartilhar("pastas", pasta.id, pasta.nome),
        visaoLigada: (tipo) => pastasLigadas[tipo],
        aoAlternarVisao: (tipo) => {
            pastasLigadas[tipo] = !pastasLigadas[tipo];
            guardarPreferencia(tipo === "tokens" ? CHAVE_PASTAS_TOKENS : tipo === "fichas" ? CHAVE_PASTAS_FICHAS : CHAVE_PASTAS_NOTAS, pastasLigadas[tipo] ? "1" : "0");
            atualizar();
            atualizarFichas();
            opcoes.aoMudarListaDeNotas();
        },
        ehMestre: () => estado.mestre,
        aoMudarPasta: () => {
            atualizar();
            atualizarFichas();
            opcoes.aoMudarListaDeNotas();
        },
        quantasNotasNaPasta: (id) => opcoes.notas().filter((n) => n.pasta === id).length,
    });
    // (no começo a bolsa está no CANTO: as barras das pastas vão para o rodapé, acima do "Abrir bolsa"; depois quem as muda de lugar é o `posicionarOrganizar`)
    pegar("bolsa-gerenciar").before(pastas.barra("tokens"), pastas.barra("fichas"), pastas.barra("notas"));
    /** Os itens que vão junto num arrasto: os selecionados, se este está entre eles; senão, só ele. */
    const idsDoArrasto = (tipo: "tokens" | "fichas", id: number): number[] => (selecao[tipo].ids.has(id) ? [...selecao[tipo].ids] : [id]);
    const botaoCriarFicha = pegar<HTMLButtonElement>("bolsa-ficha-criar-botao");
    const avisoFicha = pegar("bolsa-ficha-aviso");
    const listaAbas = pegar("bolsa-abas");

    // O botão FILTROS (06/12/2026, pedido do dono): mostra ou esconde a pesquisa, a ordem, os favoritos e os grupos da BOLSINHA (a tela cheia mostra sempre).
    // Só liga a classe `filtros-ocultos` na bolsa (o CSS esconde, em estados.css) e lembra a escolha no navegador.
    const botaoFiltros = pegar<HTMLButtonElement>("bolsa-filtros-botao");
    function mostrarFiltros(visiveis: boolean): void {
        bolsa.classList.toggle("filtros-ocultos", !visiveis);
        botaoFiltros.setAttribute("aria-pressed", String(visiveis));
        botaoFiltros.title = visiveis ? "Ocultar os filtros (pesquisa, ordem, favoritos e grupos)" : "Mostrar os filtros (pesquisa, ordem, favoritos e grupos)";
    }
    mostrarFiltros(lerPreferencia(CHAVE_FILTROS_OCULTOS) === "0"); // na PRIMEIRA visita (sem escolha guardada) os filtros começam OCULTOS (pedido do dono, 06/12/2026)
    botaoFiltros.addEventListener("click", () => {
        const visiveis = bolsa.classList.contains("filtros-ocultos");
        if (!visiveis) {
            // Escondendo: a pesquisa que estava escrita deixa de valer (senão a lista ficaria filtrada sem a pessoa ver por quê).
            if (campoBusca.value || campoBuscaFichas.value) {
                campoBusca.value = "";
                campoBuscaFichas.value = "";
                atualizar();
                atualizarFichas();
            }
            const campoBuscaNotas = pegar<HTMLInputElement>("bolsa-notas-busca"); // (a das NOTAS, 09/12/2026: quem filtra a lista é o ui/notas.ts)
            if (campoBuscaNotas.value) {
                campoBuscaNotas.value = "";
                opcoes.aoMudarListaDeNotas();
            }
        }
        mostrarFiltros(visiveis);
        guardarPreferencia(CHAVE_FILTROS_OCULTOS, visiveis ? "0" : "1");
    });
    // CRIAR TOKEN numa JANELA FLUTUANTE (4ª rodada de 09/12/2026, pedido do dono: "tirar o Criar token que dropa; um botão Criar token que abre o menu flutuante,
    // igual ao de fichas e notas"). Na bolsona, o "+ Criar token" fica na linha de ações da aba (onde estão o "+ Criar ficha" e o "+ Criar nota") e abre esta janela;
    // ela fecha no ✕, no Esc, num clique no fundo escuro e depois de criar o token. (Antes: uma coluna à esquerda dos tokens, recolhível pela seta do título.)
    const janelaCriar = pegar("bolsa-criar-janela");
    function abrirJanelaCriar(): void {
        aviso.textContent = "";
        janelaCriar.hidden = false;
        campoNome.focus();
    }
    function fecharJanelaCriar(): void {
        if (janelaCriar.hidden) return;
        janelaCriar.hidden = true;
        if (expandida) botaoCriarToken.focus(); // (o foco volta para o botão que abriu a janela)
    }
    pegar("bolsa-criar-fechar").addEventListener("click", fecharJanelaCriar);
    janelaCriar.addEventListener("pointerdown", (e) => {
        if (e.target === janelaCriar) fecharJanelaCriar(); // (o clique no fundo escuro, fora do painel)
    });
    const selectOrdem = pegar<HTMLSelectElement>("bolsa-ordem");
    const botaoFiltroFavoritos = pegar<HTMLButtonElement>("bolsa-filtro-favoritos");
    // A visão em PASTAS é um TOGGLE por aba (lembrado; o padrão é ligada). Desligada, os itens aparecem todos juntos e a barra do caminho some.
    const pastasLigadas: Record<TipoDePasta, boolean> = {
        tokens: lerPreferencia(CHAVE_PASTAS_TOKENS) !== "0",
        fichas: lerPreferencia(CHAVE_PASTAS_FICHAS) !== "0",
        notas: lerPreferencia(CHAVE_PASTAS_NOTAS) !== "0",
        mapas: false, // (não usado aqui: as pastas de mapas são da instância da aba Mapas, em ui/bolsaMapas.ts)
    };
    const verPastas = (tipo: "tokens" | "fichas"): boolean => pastasLigadas[tipo];
    const caixaChips = pegar("bolsa-grupos-chips");
    const botaoGrupoNovo = pegar<HTMLButtonElement>("bolsa-grupo-novo");
    const botaoFiltroGrupos = pegar<HTMLButtonElement>("bolsa-filtro-grupos"); // a lista suspensa de grupos da bolsa do CANTO
    const menuGrupos = pegar("menu-grupos");
    const botaoSelecaoFavoritar = pegar<HTMLButtonElement>("bolsa-selecao-favoritar");
    const botaoSelecaoGrupos = pegar<HTMLButtonElement>("bolsa-selecao-grupos");
    const menuFichaFavorito = pegar<HTMLButtonElement>("menu-ficha-favorito");
    const menuFichaGrupos = pegar<HTMLButtonElement>("menu-ficha-grupos");
    const menuDocFavorito = pegar<HTMLButtonElement>("menu-doc-favorito");
    const menuDocGrupos = pegar<HTMLButtonElement>("menu-doc-grupos");
    const menuSelecaoFavorito = pegar<HTMLButtonElement>("menu-selecao-favorito");
    const menuSelecaoGrupos = pegar<HTMLButtonElement>("menu-selecao-grupos");
    const editorGrupo = criarEditorGrupo();
    const tokensDaFicha = criarTokensDaFicha({ aoLigar: (token, idFicha) => opcoes.aoLigarFicha(token, idFicha) }); // a caixa "Tokens da ficha" (clique direito da ficha)
    const barraSelecao = pegar("bolsa-selecao-barra");
    const contagemSelecao = pegar("bolsa-selecao-contagem");
    const botaoSelecaoExcluir = pegar<HTMLButtonElement>("bolsa-selecao-excluir");
    const botaoSelecaoLimpar = pegar<HTMLButtonElement>("bolsa-selecao-limpar");
    const menuSelecao = pegar("menu-selecao");
    const menuSelecaoExcluir = pegar<HTMLButtonElement>("menu-selecao-excluir");
    const retanguloSelecao = pegar("bolsa-retangulo");
    const botoesAba = Array.from(listaAbas.querySelectorAll<HTMLButtonElement>(".bolsa-aba")); // na ordem da tela: Tokens, Fichas

    // Os DOIS tamanhos: a bolsa do CANTO (o padrão: com pesquisa; o mapa continua acessível, então dá para arrastar tokens para ele) e
    // a EXPANDIDA (tela cheia, para criar e editar tokens). `expandida` = tela cheia.
    let expandida = false;
    // A SELEÇÃO de cada aba (os ids marcados) e a "âncora" (o último item clicado, de onde o Shift+clique conta o intervalo).
    // A SELEÇÃO de cada aba. As NOTAS entraram na 4ª rodada de 09/12/2026 (pedido do dono: "as mesmas mecânicas de tokens e fichas: selecionar, selecionar vários"):
    // o ui/notas.ts desenha os cartões e passa o clique para cá (`clicarNota`); o resto (Ctrl, Shift, retângulo, Ctrl+A, Delete, a barra e o menu da seleção) é o mesmo.
    const selecao = {
        tokens: { ids: new Set<number>(), ancora: null as number | null },
        fichas: { ids: new Set<number>(), ancora: null as number | null },
        notas: { ids: new Set<number>(), ancora: null as number | null },
    };

    // O EDITOR DE STATUS (as barras) da tela cheia, ao lado da prévia: UMA regra para a MESA INTEIRA (pedido do dono: "a regra que muda ali serve para TODOS OS TOKENS", e
    // "não precisa selecionar antes"). Cada mudança (checkbox na hora; nome, variável e cor um instante depois de parar de digitar; "+ Status" e ✕ na hora) vale AO VIVO para
    // todos os tokens e todas as peças do tabuleiro.
    // A "Prévia das barras" (só as 3 primeiras) fica EMBAIXO da prévia do token, com altura fixa: não empurra a lista de tokens.
    const editorStatus = criarEditorStatus(pegar("bolsa-status"), (lista) => opcoes.aoMudarStatus(lista), { rotulo: pegar("bolsa-previa-barras-rotulo"), caixa: pegar("bolsa-previa-barras") });
    /** Mostra no editor a lista de status da mesa. Não mexe nele enquanto a pessoa está digitando (a lista que ela vê já é a dela). */
    function mostrarStatusDaMesa(): void {
        if (editorStatus.temFoco()) return;
        editorStatus.definir(estado.statusDaMesa);
    }
    let visiveisTokens: Token[] = []; // o que a lista de tokens mostra agora (depois da pesquisa), na ordem da tela
    let visiveisFichas: Ficha[] = []; // idem para as fichas
    let avisarAoCriar: string | null = null; // online: o token foi pedido por "Gerar um token" (clique direito numa ficha): quando chegar, avisa em vez de abrir o editor
    let abrirEditorAoCriar = false; // online: o token genérico foi pedido pelo "+ Criar token": quando chegar, abre o "Editar token"
    let fichaDoMenu: Ficha | null = null; // o documento (ficha) em que o clique direito abriu o menu
    let aguardandoToken = false; // online: o pedido de criar token já foi ao servidor e a resposta ainda não chegou
    let aba: AbaBolsa = "tokens"; // a aba aberta; vale para os dois tamanhos (abrir ou fechar a tela cheia não troca de aba)
    // O que será criado: tamanho, cores e imagem marcados na área "Criar token".
    let tamanhoEscolhido = TAMANHO_INICIAL_TOKEN;
    let corEscolhida = COR_INICIAL_TOKEN; // preenchimento
    let corBordaEscolhida = COR_BORDA_INICIAL_TOKEN;
    let imagemEscolhida: string | null = null;
    // O token cuja ficha recebeu o clique direito (o menu "Alterar imagem" age sobre ele).
    let tokenDoMenu: Token | null = null;

    // ---------------------------------------------------------------
    // Fichinhas (os tokens guardados) e o arrasto que começa nelas
    // ---------------------------------------------------------------

    /** Acompanha o mouse pelo documento até soltar (o clique começou fora do canvas). */
    function acompanhar(aoTerminar?: () => void): void {
        const mover = (e: PointerEvent): void => opcoes.aoArrastar({ x: e.clientX, y: e.clientY });
        const terminar = (): void => {
            document.removeEventListener("pointermove", mover);
            document.removeEventListener("pointerup", terminar);
            document.removeEventListener("pointercancel", terminar);
            aoTerminar?.();
            opcoes.aoSoltar();
        };
        document.addEventListener("pointermove", mover);
        document.addEventListener("pointerup", terminar);
        document.addEventListener("pointercancel", terminar);
    }

    /**
     * O ARRASTO PELO TOQUE (celular e tablet; 11/12/2026, pedido do dono: no celular não dava para pôr tokens no mapa). Com o dedo, começar o arrasto no
     * aperto brigava com a ROLAGEM da lista (o navegador rola e cancela o arrasto). Agora: SEGURAR o dedo parado por MS_SEGURAR_ARRASTO_BOLSA começa o
     * arrasto (e a partir daí a página não rola); deslizar antes disso é rolagem, e tocar e soltar é o clique de sempre (selecionar).
     * No celular, quando o arrasto anda, a vista vai para o mapa (main.ts + ui/celular.ts), porque lá a bolsa cobre a tela.
     */
    let arrastandoPorToque = false;
    function segurarParaArrastar(alvo: HTMLElement, aperto: PointerEvent, id: number): void {
        const inicio = { x: aperto.clientX, y: aperto.clientY };
        let ponto = inicio;
        const desistir = (): void => {
            window.clearTimeout(temporizador);
            alvo.removeEventListener("pointermove", mexeu);
            alvo.removeEventListener("pointerup", desistir);
            alvo.removeEventListener("pointercancel", desistir);
        };
        const mexeu = (e: PointerEvent): void => {
            ponto = { x: e.clientX, y: e.clientY };
            if (Math.hypot(ponto.x - inicio.x, ponto.y - inicio.y) > PX_TOLERANCIA_SEGURAR) desistir(); // (andou: é rolagem)
        };
        const temporizador = window.setTimeout(() => {
            desistir();
            if (!opcoes.aoComecarArrasto(id, ponto)) return;
            arrastandoPorToque = true;
            // (o toque "prende" o ponteiro no item da lista; solto, os movimentos seguintes vão para o que está sob o dedo: o mapa, quando a bolsa sai da frente)
            if (alvo.hasPointerCapture(aperto.pointerId)) alvo.releasePointerCapture(aperto.pointerId);
            const semRolar = (t: TouchEvent): void => t.preventDefault(); // (cancelar o touchmove impede a página de rolar durante o arrasto)
            document.addEventListener("touchmove", semRolar, { passive: false });
            acompanhar(() => {
                document.removeEventListener("touchmove", semRolar);
                arrastandoPorToque = false;
            });
        }, MS_SEGURAR_ARRASTO_BOLSA);
        alvo.addEventListener("pointermove", mexeu);
        alvo.addEventListener("pointerup", desistir);
        alvo.addEventListener("pointercancel", desistir);
    }

    /** Minúsculas, sem acento e com "×" virando "x": "Goblin Ágil 3×3" casa com "agil" e com "3x3". */
    const normalizar = (texto: string): string =>
        texto.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/×/g, "x");

    function atualizar(): void {
        // Só os tokens da BOLSA (as peças do tabuleiro não aparecem aqui) e só os que esta pessoa pode ler ou editar: o modelo de uma peça que o servidor mandou só para o mapa (`somenteMapa`) fica fora da bolsa.
        const guardados = estado.tokens.filter((t) => t.guardado && t.copiaDe === null && !t.somenteMapa);
        // A pesquisa filtra pelo nome e pelo tamanho; vazia, mostra todos.
        const busca = normalizar(campoBusca.value.trim());
        bolsa.classList.toggle("buscando", busca !== ""); // pesquisando, a prévia grande some e os resultados sobem
        const visiveis = organizar(busca === "" ? guardados : guardados.filter((t) => normalizar(`${t.nome} ${t.size}x${t.size}`).includes(busca)), "tokens", (t) => t.ficha !== null && fichaDeJogador(t.ficha)); // (o filtro de fichas únicas: o token pertence a uma ficha única)
        // Na TELA CHEIA (e sem pesquisa), só o que está na PASTA aberta, com as pastas dela no começo da grade.
        const comPastas = verPastas("tokens") && busca === "";
        const ladrilhos = comPastas ? pastas.ladrilhos("tokens", "div") : [];
        const naPasta = comPastas ? pastas.filtrar("tokens", visiveis) : visiveis;
        pastas.atualizarBarra("tokens");
        pastas.barra("tokens").hidden = busca !== ""; // (pesquisando, a barra some: a pesquisa mostra os itens de todas as pastas)
        visiveisTokens = naPasta;
        vazia.hidden = naPasta.length > 0 || ladrilhos.some((l) => !l.classList.contains("bolsa-pasta-acima")); // (o ladrilho da pasta de cima não conta: uma pasta vazia ainda avisa)
        vazia.textContent =
            guardados.length > 0
                ? busca !== ""
                    ? `Nenhum token encontrado para "${campoBusca.value.trim()}".`
                    : "Nenhum token neste filtro."
                : expandida
                  ? "Nenhum token guardado ainda. Crie um no botão + Criar token."
                  : "Arraste tokens para cá para guardá-los.";
        const cheia = quantosModelos() >= MAX_TOKENS;
        botaoCriar.disabled = aguardandoToken || cheia;
        botaoCriar.title = cheia ? `Limite de ${MAX_TOKENS} tokens na mesa` : "";

        itens.replaceChildren(
            ...ladrilhos,
            ...naPasta.map((token) => {
                const ficha = document.createElement("button");
                ficha.className = "ficha";
                ficha.dataset.id = String(token.id);
                ficha.title = expandida
                    ? `${token.nome} (${token.size}×${token.size}): clique para selecionar, duplo clique para abrir a ficha (botão direito: mais opções)`
                    : `${token.nome} (${token.size}×${token.size}): arraste para o mapa; clique para selecionar, duplo clique para abrir a ficha (botão direito: mais opções)`;
                ficha.setAttribute("aria-label", `${token.nome}, ${token.size} por ${token.size}`);

                const disco = document.createElement("span");
                disco.className = "disco";
                pintarDisco(disco, token.cor, token.corBorda, token.imagem);
                // O nome vem do usuário: entra por textContent (nunca como HTML). Nomes longos ganham "…" (CSS).
                const nome = document.createElement("span");
                nome.className = "ficha-nome";
                const textoDoNome = document.createElement("span"); // (o texto vai num elemento interno: a caixa de fora CENTRALIZA o nome na vertical dentro das 2 linhas reservadas; o corte em 2 linhas é do interno)
                textoDoNome.className = "ficha-nome-texto";
                textoDoNome.textContent = token.nome;
                nome.append(textoDoNome);
                const tamanho = document.createElement("small");
                tamanho.textContent = `${token.size}×${token.size}`;
                // AS MARCAS ficam numa LINHA EMBAIXO DO NOME (06/12/2026, pedido do dono; antes, numa faixa a cavalo na borda de cima): o tamanho, o selo da ficha (abaixo), a estrela e os grupos.
                // Assim o alto da miniatura fica livre e o TOKEN ganha esse espaço.
                const marcas = document.createElement("span");
                marcas.className = "item-marcas";
                marcas.append(tamanho, ...marcasDoItem(token));
                ficha.append(disco, nome, marcas, estrelaDoItem("tokens", token));
                ficha.title += dicaDosGrupos(token);
                const fichaDoToken = token.ficha === null ? undefined : estado.fichas.find((f) => f.id === token.ficha);
                if (fichaDoToken) {
                    // A ficha atribuída: um selinho no canto (o nome vai por textContent/title, nunca como HTML).
                    const vinculo = document.createElement("span");
                    vinculo.className = "item-ficha-vinculo";
                    vinculo.textContent = ""; // (o CSS desenha um ARQUIVO pequeno: pedido do dono, 17/11/2026; o nome da ficha vai na dica)
                    vinculo.setAttribute("aria-hidden", "true");
                    marcas.insertBefore(vinculo, tamanho.nextSibling); // (na linha das marcas, logo depois do tamanho)
                    ficha.title += ` · Ficha: ${fichaDoToken.nome}`;
                    if (fichaDeJogador(fichaDoToken.id)) {
                        // Ficha ÚNICA: o MESMO ícone do arquivo, em DOURADO (cinza nas fichas normais; pedido do dono, 19/11/2026: um ícone só, no lugar do arquivo + o selo separado).
                        vinculo.classList.add("unica");
                        ficha.title += " (ficha única)";
                    }
                }

                ficha.addEventListener("pointerdown", (e) => {
                    pontoDoAperto = { x: e.clientX, y: e.clientY };
                    if (e.button !== 0 || expandida) return; // só o botão esquerdo, e não na tela cheia (a média arrasta para o mapa)
                    if (e.pointerType === "touch") return segurarParaArrastar(ficha, e, token.id); // (no toque: segurar um instante; deslizar rola a lista)
                    e.preventDefault(); // sem selecionar texto nem arrastar a "imagem" do botão
                    if (opcoes.aoComecarArrasto(token.id, { x: e.clientX, y: e.clientY })) acompanhar();
                });
                // O 2º clique NÃO abre mais o "Editar token" (o duplo clique abre a FICHA; "Editar token…" fica no clique direito). Enter (clique sem mouse) abre a ficha.
                ficha.addEventListener("click", (e) => aoClicarItem(token.id, e, () => { if (e.detail === 0) opcoes.aoAbrirFichaDoToken(token); }));
                ficha.addEventListener("dblclick", (e) => {
                    if (e.ctrlKey || e.metaKey || e.shiftKey) return; // (com Ctrl/Shift o gesto é de seleção)
                    opcoes.aoAbrirFichaDoToken(token);
                });
                // Botão direito: menu de ações (em vez do menu do navegador). Num item fora da seleção, ele vira a seleção (como no Windows).
                ficha.addEventListener("contextmenu", (e) => {
                    e.preventDefault();
                    if (arrastandoPorToque) return; // (o dedo parado DURANTE o arrasto não abre o menu)
                    if (!selecao.tokens.ids.has(token.id)) selecionarSo(selecao.tokens, token.id);
                    if (selecao.tokens.ids.size > 1) abrirMenuSelecao(e.clientX, e.clientY);
                    else abrirMenuFicha(token, e.clientX, e.clientY);
                });
                if (comPastas) pastas.ligarArrastoDoItem(ficha, "tokens", () => idsDoArrasto("tokens", token.id)); // (tela cheia: arrastar para uma pasta)
                return ficha;
            }),
        );
        aplicarSelecao();
        reabrirMenuDeGrupos();
    }

    // ---------------------------------------------------------------
    // SELEÇÃO (como no Windows): clicar seleciona, clicar de novo abre, Ctrl/Shift somam, o retângulo seleciona em área
    // ---------------------------------------------------------------

    // ---------------------------------------------------------------
    // ORDENAR, FILTRAR e GRUPOS, e a ESTRELA de favorito (tokens e fichas)
    // ---------------------------------------------------------------

    type Ordem = "antigos" | "recentes" | "favoritos" | "grupo" | "nome";
    /** As ordens da lista: o id só SOBE (nunca é reaproveitado), então a ordem do id é a ordem de CRIAÇÃO (a data). */
    const ORDENS: [Ordem, string][] = [
        ["recentes", "Mais recentes"], // o PADRÃO (pedido do dono)
        ["antigos", "Menos recentes"],
        ["favoritos", "Favoritos primeiro"],
        ["grupo", "Por grupo"],
        ["nome", "Nome (A–Z)"],
    ];
    const lerOrdem = (chave: string): Ordem => {
        const guardada = lerPreferencia(chave);
        return ORDENS.some(([o]) => o === guardada) ? (guardada as Ordem) : "recentes";
    };
    const ordem: Record<AbaBolsa, Ordem> = { tokens: lerOrdem(CHAVE_ORDEM_TOKENS), fichas: lerOrdem(CHAVE_ORDEM_FICHAS) };
    // O filtro de cada aba: nenhum grupo marcado e favoritos desligado = mostra tudo; com grupos marcados, mostra o item que está em QUALQUER um deles.
    // `semGrupo` = a opção "Sem grupo": mostra também quem não está em grupo nenhum (soma-se aos grupos marcados).
    // `unica` = o filtro de FICHAS ÚNICAS (pedido do dono, 17/11/2026): na aba Fichas mostra só as fichas únicas (as que têm recursos); na aba Tokens, só os tokens que pertencem a uma ficha única. Soma-se aos outros filtros (E).
    const filtro: Record<AbaBolsa, { grupos: Set<number>; favoritos: boolean; semGrupo: boolean; unica: boolean }> = {
        tokens: { grupos: new Set(), favoritos: false, semGrupo: false, unica: false },
        fichas: { grupos: new Set(), favoritos: false, semGrupo: false, unica: false },
    };
    selectOrdem.replaceChildren(...ORDENS.map(([valor, texto]) => new Option(texto, valor)));

    interface ItemMarcavel {
        id: number;
        nome: string;
        favorito: boolean;
        grupos: number[];
    }

    /** Aplica o filtro (favoritos e grupos) e a ORDEM da aba; devolve uma lista nova (a original não é mexida). */
    function organizar<T extends ItemMarcavel>(lista: T[], qual: AbaBolsa, ehUnica: (i: T) => boolean): T[] {
        const f = filtro[qual];
        const existentes = new Set(estado.grupos.map((g) => g.id));
        for (const id of [...f.grupos]) if (!existentes.has(id)) f.grupos.delete(id); // (um grupo excluído some do filtro)
        const posicaoDoGrupo = (item: T): number => {
            const p = estado.grupos.findIndex((g) => item.grupos.includes(g.id));
            return p < 0 ? Infinity : p; // sem grupo vai para o fim
        };
        const filtraGrupo = f.grupos.size > 0 || f.semGrupo;
        const semGrupo = (i: T): boolean => i.grupos.every((g) => !existentes.has(g)); // (só conta grupo que ainda existe)
        const resultado = lista.filter((i) => (!f.favoritos || i.favorito) && (!f.unica || ehUnica(i)) && (!filtraGrupo || i.grupos.some((g) => f.grupos.has(g)) || (f.semGrupo && semGrupo(i))));
        const porId = (a: T, b: T): number => a.id - b.id;
        switch (ordem[qual]) {
            case "recentes":
                return resultado.sort((a, b) => b.id - a.id);
            case "favoritos":
                return resultado.sort((a, b) => Number(b.favorito) - Number(a.favorito) || porId(a, b));
            case "grupo":
                return resultado.sort((a, b) => posicaoDoGrupo(a) - posicaoDoGrupo(b) || porId(a, b)); // (sem subtração: Infinity - Infinity dá NaN)
            case "nome":
                return resultado.sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { sensitivity: "base" }) || porId(a, b));
            default:
                return resultado.sort(porId);
        }
    }

    const grupoPorId = (id: number): Grupo | undefined => estado.grupos.find((g) => g.id === id);
    const refazerLista = (): void => (aba === "tokens" ? atualizar() : atualizarFichas());

    /** Desenha os "chips" dos grupos (clicar liga/desliga o filtro; botão direito ou duplo clique edita) e põe o seletor e o ★ no estado da aba aberta. */
    function renderizarChips(): void {
        selectOrdem.value = ordem[aba];
        botaoFiltroFavoritos.setAttribute("aria-pressed", String(filtro[aba].favoritos));
        botaoGrupoNovo.disabled = estado.grupos.length >= MAX_GRUPOS;
        const ligados = filtro[aba].grupos.size + (filtro[aba].semGrupo ? 1 : 0);
        botaoFiltroGrupos.textContent = ligados > 0 ? `Grupos (${ligados}) ▾` : "Grupos ▾";
        botaoFiltroGrupos.setAttribute("aria-pressed", String(ligados > 0));
        // O chip "Sem grupo" (cinza, sempre o último): mostra quem não tem grupo nenhum. Não se edita (não é um grupo de verdade).
        const chipSemGrupo = document.createElement("button");
        chipSemGrupo.type = "button";
        chipSemGrupo.className = "bolsa-chip sem-grupo";
        chipSemGrupo.style.setProperty("--cor-grupo", "#8a8a99");
        chipSemGrupo.setAttribute("aria-pressed", String(filtro[aba].semGrupo));
        chipSemGrupo.title = "Sem grupo: mostra só quem não está em nenhum grupo (some-se aos grupos marcados)";
        const pontoSem = document.createElement("span");
        pontoSem.className = "ponto-grupo";
        const nomeSem = document.createElement("span");
        nomeSem.textContent = "Sem grupo";
        chipSemGrupo.append(pontoSem, nomeSem);
        chipSemGrupo.addEventListener("click", () => {
            filtro[aba].semGrupo = !filtro[aba].semGrupo;
            renderizarChips();
            refazerLista();
        });
        // O chip "Fichas únicas" / "De ficha única" (azul): só as fichas únicas na aba Fichas; só os tokens de fichas únicas na aba Tokens. Não é um grupo (não se edita).
        const chipUnica = document.createElement("button");
        chipUnica.type = "button";
        chipUnica.className = "bolsa-chip chip-unica";
        chipUnica.setAttribute("aria-pressed", String(filtro[aba].unica));
        chipUnica.title = aba === "fichas" ? "Mostrar só as fichas únicas (as que têm recursos)" : "Mostrar só os tokens que pertencem a uma ficha única";
        const iconeUnica = document.createElement("span");
        iconeUnica.className = "icone-unica";
        iconeUnica.setAttribute("aria-hidden", "true");
        const nomeUnica = document.createElement("span");
        nomeUnica.textContent = aba === "fichas" ? "Fichas únicas" : "De ficha única";
        chipUnica.append(iconeUnica, nomeUnica);
        chipUnica.addEventListener("click", () => {
            filtro[aba].unica = !filtro[aba].unica;
            renderizarChips();
            refazerLista();
        });
        caixaChips.replaceChildren(
            ...estado.grupos.map((grupo) => {
                const chip = document.createElement("button");
                chip.type = "button";
                chip.className = "bolsa-chip";
                chip.style.setProperty("--cor-grupo", corCss(grupo.cor));
                chip.setAttribute("aria-pressed", String(filtro[aba].grupos.has(grupo.id)));
                chip.title = `Grupo "${grupo.nome}": clique para filtrar (botão direito ou duplo clique: editar)`;
                const ponto = document.createElement("span");
                ponto.className = "ponto-grupo";
                const nome = document.createElement("span");
                nome.textContent = grupo.nome; // (texto de jogador: textContent, nunca HTML)
                chip.append(ponto, nome);
                chip.addEventListener("click", () => {
                    const ligados = filtro[aba].grupos;
                    if (ligados.has(grupo.id)) ligados.delete(grupo.id);
                    else ligados.add(grupo.id);
                    renderizarChips();
                    refazerLista();
                });
                chip.addEventListener("contextmenu", (e) => {
                    e.preventDefault();
                    editarGrupo(grupo);
                });
                chip.addEventListener("dblclick", () => editarGrupo(grupo));
                return chip;
            }),
            chipSemGrupo,
            chipUnica, // (sempre os dois últimos)
        );
    }

    selectOrdem.addEventListener("change", () => {
        ordem[aba] = selectOrdem.value as Ordem;
        guardarPreferencia(aba === "tokens" ? CHAVE_ORDEM_TOKENS : CHAVE_ORDEM_FICHAS, ordem[aba]);
        refazerLista();
    });
    botaoFiltroFavoritos.addEventListener("click", () => {
        filtro[aba].favoritos = !filtro[aba].favoritos;
        renderizarChips();
        refazerLista();
    });

    // --- criar, editar e excluir grupos ---
    let aguardandoGrupo = false; // online: o pedido de criar grupo já foi ao servidor
    let pendenteGrupo: { tipo: TipoDeSelecao; ids: number[] } | null = null; // "Novo grupo…" do menu de grupos: depois de criado, os itens selecionados entram nele

    /** Liga (ou desliga) um grupo em vários itens de uma vez (cada item recebe a lista de grupos nova). */
    function aplicarGrupoAosItens(tipo: TipoDeSelecao, ids: number[], grupoId: number, ligar: boolean): void {
        const itensDoTipo = itensDe(tipo);
        const alteracoes = ids.flatMap((id) => {
            const item = itensDoTipo.find((i) => i.id === id);
            if (!item) return [];
            const grupos = ligar ? [...new Set([...item.grupos, grupoId])] : item.grupos.filter((g) => g !== grupoId);
            return [{ id, grupos }];
        });
        if (alteracoes.length > 0) {
            if (tipo === "notas") opcoes.aoAgruparNotas(alteracoes); // (as notas: o ui/notas.ts manda cada uma ao servidor; só o mestre, o servidor confere)
            else opcoes.aoAlterarItens(tipo, alteracoes);
        }
        atualizarGrupos();
    }

    function concluirGrupoCriado(grupo: Grupo): void {
        const pendente = pendenteGrupo;
        pendenteGrupo = null;
        if (pendente) aplicarGrupoAosItens(pendente.tipo, pendente.ids, grupo.id, true);
        else atualizarGrupos();
    }

    function criarGrupoNovo(pendente: { tipo: TipoDeSelecao; ids: number[] } | null): void {
        editorGrupo.abrir({
            aoSalvar: (nome, cor) => {
                const resultado = opcoes.aoCriarGrupo(nome, cor);
                if (resultado === "enviado") {
                    aguardandoGrupo = true;
                    pendenteGrupo = pendente;
                } else if (resultado !== null) {
                    pendenteGrupo = pendente;
                    concluirGrupoCriado(resultado);
                }
            },
        });
    }
    botaoGrupoNovo.addEventListener("click", () => criarGrupoNovo(null));

    function editarGrupo(grupo: Grupo): void {
        editorGrupo.abrir({
            grupo,
            aoSalvar: (nome, cor) => {
                opcoes.aoEditarGrupo(grupo.id, { nome, cor });
                atualizarGrupos();
            },
            aoExcluir: () => opcoes.aoExcluirGrupo(grupo),
            aoCompartilhar: () => opcoes.aoCompartilhar("grupos", grupo.id, grupo.nome), // (libera o grupo inteiro a um jogador)
        });
    }

    function atualizarGrupos(): void {
        renderizarChips();
        atualizar();
        atualizarFichas();
        opcoes.aoMudarListaDeNotas(); // (os chips e as bolinhas de grupo das NOTAS também)
        mostrarStatusDaMesa(); // (os nomes dos grupos nos menus dos status)
    }

    /** Se o menu "Grupos…" está aberto, refaz as linhas (✓ e –) com o estado de agora (vale também quando a confirmação do servidor chega depois). */
    function reabrirMenuDeGrupos(): void {
        if (menuAtribuirAberto && !menuGrupos.hidden) abrirMenuGrupos(menuAtribuirAberto.x, menuAtribuirAberto.y);
    }

    function grupoCriado(grupo: Grupo): void {
        if (aguardandoGrupo) {
            aguardandoGrupo = false;
            concluirGrupoCriado(grupo);
        } else {
            atualizarGrupos(); // (o grupo é de outra pessoa: só a lista muda)
        }
    }

    // --- favoritar e o menu de GRUPOS (agem sobre a SELEÇÃO da aba aberta) ---
    /** Os itens de cada tipo, com o que a estrela e os grupos precisam (as notas não têm estrela: `favorito` é sempre falso). */
    const itensDe = (tipo: TipoDeSelecao): readonly ItemMarcavel[] =>
        tipo === "tokens" ? estado.tokens : tipo === "fichas" ? estado.fichas : opcoes.notas().map((n) => ({ id: n.id, nome: n.nome || n.titulo, favorito: false, grupos: n.grupos }));
    const itensSelecionados = (): ItemMarcavel[] => {
        const ids = selDaAba().ids;
        return itensDe(abaDaSelecao()).filter((i) => ids.has(i.id));
    };

    /** Estrela nos selecionados: se TODOS já são favoritos, tira; senão, marca todos. */
    function favoritarSelecao(): void {
        const itens = itensSelecionados();
        const aba = abaDaSelecao();
        if (itens.length === 0 || aba === "notas") return; // (as notas não têm estrela)
        const marcar = !itens.every((i) => i.favorito);
        opcoes.aoAlterarItens(aba, itens.map((i) => ({ id: i.id, favorito: marcar })));
        refazerLista();
    }

    function alternarFavorito(tipo: AbaBolsa, id: number): void {
        const item = (tipo === "tokens" ? estado.tokens : estado.fichas).find((i) => i.id === id);
        if (!item) return;
        opcoes.aoAlterarItens(tipo, [{ id, favorito: !item.favorito }]);
        if (tipo === "tokens") atualizar();
        else atualizarFichas();
    }

    /** O texto dos botões de favorito dos menus (depende da seleção). */
    function atualizarRotulosDeFavorito(): void {
        const itens = itensSelecionados();
        const texto = itens.length > 0 && itens.every((i) => i.favorito) ? "Tirar dos favoritos" : "Favoritar";
        menuFichaFavorito.textContent = menuDocFavorito.textContent = menuSelecaoFavorito.textContent = texto;
        botaoSelecaoFavoritar.title = texto;
    }

    /** Uma linha do menu de grupos: a marca (✓, – ou +), o pontinho da cor do grupo (opcional) e o nome (por textContent). */
    function linhaDeMenuGrupos(marca: string, cor: number | null, texto: string, aoClicar: () => void): HTMLButtonElement {
        const botao = document.createElement("button");
        botao.type = "button";
        botao.setAttribute("role", "menuitem");
        const m = document.createElement("span");
        m.className = "marca";
        m.textContent = marca;
        botao.append(m);
        if (cor !== null) {
            const ponto = document.createElement("span");
            ponto.className = "ponto-grupo";
            ponto.style.setProperty("--cor-grupo", corCss(cor));
            botao.append(ponto);
        }
        const t = document.createElement("span");
        t.textContent = texto;
        botao.append(t);
        botao.addEventListener("click", aoClicar);
        return botao;
    }

    /**
     * A LISTA SUSPENSA de grupos da bolsa do canto: marcar um grupo liga o FILTRO por ele (✓), e o menu continua aberto para marcar outros;
     * botão direito num grupo o edita; "Novo grupo…" cria. (Na tela cheia os grupos são chips.)
     */
    function abrirMenuFiltroGrupos(x: number, y: number): void {
        fecharMenuFicha();
        const ligados = filtro[aba].grupos;
        const linhas = estado.grupos.map((grupo) => {
            const botao = linhaDeMenuGrupos(ligados.has(grupo.id) ? "✓" : "", grupo.cor, grupo.nome, () => {
                if (ligados.has(grupo.id)) ligados.delete(grupo.id);
                else ligados.add(grupo.id);
                renderizarChips();
                refazerLista();
                abrirMenuFiltroGrupos(x, y); // (refaz o menu no mesmo lugar, com os ✓ novos)
            });
            botao.addEventListener("contextmenu", (e) => {
                e.preventDefault();
                fecharMenuFicha();
                editarGrupo(grupo);
            });
            return botao;
        });
        const novo = linhaDeMenuGrupos("+", null, "Novo grupo…", () => {
            fecharMenuFicha();
            criarGrupoNovo(null);
        });
        const semGrupo = linhaDeMenuGrupos(filtro[aba].semGrupo ? "✓" : "", null, "Sem grupo", () => {
            filtro[aba].semGrupo = !filtro[aba].semGrupo;
            renderizarChips();
            refazerLista();
            abrirMenuFiltroGrupos(x, y);
        });
        // O filtro de FICHAS ÚNICAS também está neste menu (na bolsa pequena os chips não aparecem), embaixo dos grupos e junto de "Mostrar todos", com o SELO de ficha única no lugar da bolinha azul.
        const unica = linhaDeMenuGrupos(filtro[aba].unica ? "✓" : "", null, aba === "fichas" ? "Fichas únicas" : "De ficha única", () => {
            filtro[aba].unica = !filtro[aba].unica;
            renderizarChips();
            refazerLista();
            abrirMenuFiltroGrupos(x, y);
        });
        const seloDoMenu = document.createElement("span");
        seloDoMenu.className = "icone-unica";
        seloDoMenu.setAttribute("aria-hidden", "true");
        unica.children[0]?.after(seloDoMenu); // (depois da marca ✓, antes do texto)
        const limpar = linhaDeMenuGrupos("", null, "Mostrar todos", () => {
            ligados.clear();
            filtro[aba].semGrupo = false;
            filtro[aba].unica = false;
            renderizarChips();
            refazerLista();
            fecharMenuFicha();
        });
        menuGrupos.replaceChildren(semGrupo, ...linhas, document.createElement("hr"), unica, limpar, document.createElement("hr"), novo);
        menuGrupos.hidden = false;
        const caixa = menuGrupos.getBoundingClientRect();
        menuGrupos.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
        menuGrupos.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
    }
    botaoFiltroGrupos.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!menuGrupos.hidden) return fecharMenuFicha(); // (clicar de novo fecha)
        const r = botaoFiltroGrupos.getBoundingClientRect();
        abrirMenuFiltroGrupos(r.left, r.bottom + 2);
    });

    /** O menu de grupos perto de (x, y): ✓ = todos os selecionados estão no grupo, – = alguns; clicar liga/desliga em todos. */
    function abrirMenuGrupos(x: number, y: number): void {
        const tipo = abaDaSelecao();
        const ids = [...selDaAba().ids];
        if (ids.length === 0) return;
        const itens = itensSelecionados();
        fecharMenuFicha();
        menuAtribuirAberto = { x, y };
        const linha = linhaDeMenuGrupos;
        const linhas = estado.grupos.map((grupo) => {
            const dentro = itens.filter((i) => i.grupos.includes(grupo.id)).length;
            const todos = dentro === itens.length;
            return linha(todos ? "✓" : dentro > 0 ? "–" : "", grupo.cor, grupo.nome, () => {
                // O menu NÃO fecha: um item pode estar em vários grupos, então a pessoa marca quantos quiser e fecha quando terminar
                // (clique fora, Esc ou o botão "Grupos ▾" de novo). Ele se refaz com os ✓ novos assim que as listas se atualizam.
                aplicarGrupoAosItens(tipo, ids, grupo.id, !todos);
            });
        });
        const novo = linha("+", null, "Novo grupo…", () => {
            fecharMenuFicha();
            criarGrupoNovo({ tipo, ids });
        });
        menuGrupos.replaceChildren(...linhas, ...(linhas.length > 0 ? [document.createElement("hr")] : []), novo);
        menuGrupos.hidden = false;
        const caixa = menuGrupos.getBoundingClientRect();
        menuGrupos.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
        menuGrupos.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
    }

    let menuAtribuirAberto: { x: number; y: number } | null = null; // o menu "Grupos…" aberto (e onde): fica aberto até a pessoa fechar e se refaz quando os itens mudam
    let pontoDoMenu = { x: 0, y: 0 }; // onde o último menu do clique direito abriu (o menu de grupos abre no mesmo lugar)
    botaoSelecaoFavoritar.addEventListener("click", favoritarSelecao);
    botaoSelecaoGrupos.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!menuGrupos.hidden) return fecharMenuFicha(); // (clicar de novo fecha)
        const r = botaoSelecaoGrupos.getBoundingClientRect();
        abrirMenuGrupos(r.left, r.bottom + 2);
    });
    for (const botao of [menuFichaFavorito, menuDocFavorito, menuSelecaoFavorito]) {
        botao.addEventListener("click", () => {
            fecharMenuFicha();
            favoritarSelecao();
        });
    }
    for (const botao of [menuFichaGrupos, menuDocGrupos, menuSelecaoGrupos]) {
        botao.addEventListener("click", () => abrirMenuGrupos(pontoDoMenu.x, pontoDoMenu.y));
    }

    /** A estrela e os pontos de grupo que cada item (token ou ficha) leva dentro. A estrela é um <span> (o item do token já é um <button>). */
    /** A ESTRELA de favorito do item. Fica no CANTO SUPERIOR ESQUERDO do token e da ficha (4º ajuste de 06/12/2026, pedido do dono: "a estrela no canto superior
     *  esquerdo; os grupos no meio, embaixo"); quem a põe lá é o CSS (`.item-estrela-canto`). */
    function estrelaDoItem(tipo: AbaBolsa, item: ItemMarcavel): HTMLElement {
        const estrela = document.createElement("span");
        estrela.className = "item-estrela" + (item.favorito ? " ligada" : "");
        estrela.textContent = item.favorito ? "★" : "☆";
        estrela.title = item.favorito ? "Tirar dos favoritos" : "Favoritar";
        estrela.setAttribute("role", "button");
        estrela.setAttribute("aria-label", item.favorito ? "Tirar dos favoritos" : "Favoritar");
        // O aperto na estrela não pode começar um arrasto de token nem o clique de seleção do item.
        estrela.addEventListener("pointerdown", (e) => e.stopPropagation());
        estrela.addEventListener("click", (e) => {
            e.stopPropagation();
            alternarFavorito(tipo, item.id);
        });
        estrela.classList.add("item-estrela-canto");
        return estrela;
    }
    /** Os GRUPOS do item (bolinhas coloridas), para a linha das marcas, CENTRALIZADA embaixo do nome. */
    function marcasDoItem(item: ItemMarcavel): HTMLElement[] {
        const marcas: HTMLElement[] = [];
        const doItem = item.grupos.map(grupoPorId).filter((g): g is Grupo => g !== undefined);
        if (doItem.length > 0) {
            const caixa = document.createElement("span");
            caixa.className = "item-grupos";
            caixa.setAttribute("aria-hidden", "true");
            for (const g of doItem.slice(0, 3)) { // (no máximo 3 bolinhas; os nomes de todos os grupos vão na dica do mouse)
                const ponto = document.createElement("i");
                ponto.style.setProperty("--cor-grupo", corCss(g.cor));
                caixa.append(ponto);
            }
            marcas.push(caixa);
        }
        return marcas;
    }

    // Quais fichas são "Token Único" (têm recursos)? A conta analisa o texto da ficha, então guarda o resultado por ficha e versão (a bolsa se redesenha a cada seleção).
    const cacheTokenUnico = new Map<string, boolean>();
    function ehTokenUnico(ficha: Ficha): boolean {
        const chave = `${ficha.id}:${ficha.versao}`;
        let valor = cacheTokenUnico.get(chave);
        if (valor === undefined) {
            valor = fichaDeJogador(ficha.id);
            cacheTokenUnico.set(chave, valor);
        }
        return valor;
    }

    /** Acrescenta os nomes dos grupos à dica do mouse do item. */
    const dicaDosGrupos = (item: ItemMarcavel): string => {
        const nomes = item.grupos.map(grupoPorId).filter((g): g is Grupo => g !== undefined).map((g) => g.nome);
        return (item.favorito ? " ★" : "") + (nomes.length > 0 ? ` [${nomes.join(", ")}]` : "");
    };

    let pontoDoAperto = { x: 0, y: 0 }; // onde o último aperto do mouse começou (para ignorar o clique que sobra de um ARRASTO)

    /** De quem é a seleção agora: a aba Notas não muda o `aba` interno (que é só Tokens ou Fichas), então ela se vê pela classe da bolsa. */
    const abaDaSelecao = (): TipoDeSelecao => (bolsa.classList.contains("aba-notas") ? "notas" : aba);
    const selDaAba = (): { ids: Set<number>; ancora: number | null } => selecao[abaDaSelecao()];
    /** Os ids das notas NA ORDEM DA TELA (quem desenha e filtra é o ui/notas.ts: a ordem vem dos cartões). */
    const idsDasNotasNaTela = (): number[] => [...listaNotas.querySelectorAll<HTMLElement>("li[data-id]")].map((li) => Number(li.dataset.id));
    const idsVisiveis = (): number[] => {
        const tipo = abaDaSelecao();
        return tipo === "tokens" ? visiveisTokens.map((t) => t.id) : tipo === "fichas" ? visiveisFichas.map((f) => f.id) : idsDasNotasNaTela();
    };

    function selecionarSo(s: { ids: Set<number>; ancora: number | null }, id: number): void {
        s.ids = new Set([id]);
        s.ancora = id;
        aplicarSelecao();
    }

    /** Liga a classe "selecionada" nos itens da tela, tira da seleção o que sumiu (excluído ou escondido pela pesquisa) e mostra a barra de ações. */
    function aplicarSelecao(): void {
        for (const [s, visiveis, lista, seletor] of [
            [selecao.tokens, visiveisTokens.map((t) => t.id), itens, ".ficha"],
            [selecao.fichas, visiveisFichas.map((f) => f.id), listaFichas, ".bolsa-doc"],
            [selecao.notas, idsDasNotasNaTela(), listaNotas, "li[data-id]"],
        ] as const) {
            for (const id of [...s.ids]) if (!visiveis.includes(id)) s.ids.delete(id);
            if (s.ancora !== null && !visiveis.includes(s.ancora)) s.ancora = null;
            for (const el of lista.querySelectorAll<HTMLElement>(seletor)) el.classList.toggle("selecionada", s.ids.has(Number(el.dataset.id)));
        }
        const n = selDaAba().ids.size;
        const abaComItens = abaDaSelecao() === "notas" || bolsa.classList.contains("aba-tokens") || bolsa.classList.contains("aba-fichas"); // (Status, Mapas etc. não têm seleção)
        const barra = n > 1 && expandida && abaComItens; // a barra de ações é para VÁRIOS itens, e vários só na tela cheia (com um só, o clique direito e o clique de novo bastam)
        // ONDE a barra fica: na aba Fichas em tela cheia, na linha do botão "Instruções"; nos outros casos, na linha da pesquisa (no lugar dela).
        // A barra fica SEMPRE no alto, na linha da pesquisa (nas duas abas): numa linha própria ela empurraria o resto da interface para baixo.
        const destino = botaoFechar.parentElement as HTMLElement;
        if (barraSelecao.parentElement !== destino) destino.insertBefore(barraSelecao, botaoFechar);
        barraSelecao.hidden = !barra;
        bolsa.classList.toggle("com-selecao", barra); // (a pesquisa continua à vista; a classe só dá o espaço entre ela e a barra)
        contagemSelecao.textContent = `${n} selecionados`;
        atualizarRotulosDeFavorito();
        const tipo = abaDaSelecao();
        menuSelecaoExcluir.textContent = `Excluir ${n} ${tipo}`;
        // As NOTAS não têm estrela; os grupos delas são só do mestre (o servidor confere).
        botaoSelecaoFavoritar.hidden = menuSelecaoFavorito.hidden = tipo === "notas";
        botaoSelecaoGrupos.hidden = menuSelecaoGrupos.hidden = tipo === "notas" && !estado.mestre;
    }

    /** Na tela cheia, o "+ Criar ficha" fica na linha do botão "Instruções"; na bolsa do canto, volta para a linha da pesquisa (a linha das instruções só existe na tela cheia). */
    /** O "+ Criar token" (4ª rodada de 09/12/2026): como o "+ Criar ficha", na BOLSONA fica na linha de ações da aba Tokens (e abre a janela "Criar token");
     *  na BOLSINHA, na linha da pesquisa (e cria um token e abre o "Editar token"). */
    function posicionarBotaoCriarToken(): void {
        const linha = pegar("bolsa-tokens-botoes");
        if (expandida) {
            if (botaoCriarToken.parentElement !== linha) linha.append(botaoCriarToken);
        } else {
            const topo = botaoFechar.parentElement as HTMLElement;
            if (botaoCriarToken.parentElement !== topo) topo.insertBefore(botaoCriarToken, botaoFechar);
        }
    }

    function posicionarBotaoCriarFicha(): void {
        const linha = pegar("bolsa-fichas-botoes");
        if (expandida) {
            if (botaoCriarFicha.parentElement !== linha) linha.append(botaoCriarFicha);
        } else {
            const topo = botaoFechar.parentElement as HTMLElement;
            if (botaoCriarFicha.parentElement !== topo) topo.insertBefore(botaoCriarFicha, botaoFechar);
        }
    }

    /** O "+ Criar nota" (3ª rodada de 09/12/2026, pedido do dono: "os botões semelhantes no mesmo lugar"): como o "+ Criar ficha", na BOLSONA fica na linha de ações
     *  da aba (.notas-topo) e na BOLSINHA vai para a linha da pesquisa, à direita dela ([funil][pesquisa][+ Criar nota]). O CSS o mostra só na aba Notas. */
    function posicionarBotaoNovaNota(): void {
        const botao = pegar("notas-criar");
        const linha = bolsa.querySelector(".notas-topo") as HTMLElement;
        if (expandida) {
            if (botao.parentElement !== linha) linha.append(botao);
        } else {
            const topo = botaoFechar.parentElement as HTMLElement;
            if (botao.parentElement !== topo) topo.insertBefore(botao, botaoFechar);
        }
        // A aba MAPAS (11/12/2026, pedido do dono): na BOLSINHA, "Mover jogadores para este mapa" e o "+" (enviar mapa) vão para a linha do FUNIL ([funil][Mover jogadores][+]);
        // a pesquisa dos mapas desce para a linha de baixo (CSS). Na BOLSONA os dois voltam para a linha de ações da aba.
        const mover = pegar("bolsa-mapas-mover");
        const enviar = pegar("bolsa-mapas-enviar");
        const barraMapas = pegar("bolsa-mapas-barra");
        if (expandida) {
            if (enviar.parentElement !== barraMapas) barraMapas.prepend(enviar);
            if (mover.parentElement !== barraMapas) enviar.after(mover);
        } else {
            const topo = botaoFechar.parentElement as HTMLElement;
            if (mover.parentElement !== topo) topo.insertBefore(mover, botaoFechar);
            if (enviar.parentElement !== topo) topo.insertBefore(enviar, botaoFechar);
        }
    }

    function limparSelecao(): void {
        const s = selDaAba();
        s.ids = new Set();
        s.ancora = null;
        aplicarSelecao();
    }

    /**
     * Clique num item. Sem teclas: se ele já é o ÚNICO selecionado, ABRE (o "segundo clique" do Windows); senão vira o único selecionado.
     * Ctrl: soma ou tira o item. Shift: seleciona do último clicado até este (na ordem da tela; com Ctrl, soma ao que já estava).
     */
    function aoClicarItem(id: number, e: MouseEvent, abrirItem: () => void): void {
        // O clique que sobra depois de ARRASTAR (um token saindo da bolsa, por exemplo) não é um clique de verdade.
        if (e.detail > 0 && Math.hypot(e.clientX - pontoDoAperto.x, e.clientY - pontoDoAperto.y) > 4) return;
        if (pastas.engolirClique()) return; // (acabou de soltar o item numa pasta)
        const s = selDaAba();
        // Selecionar VÁRIOS itens (Ctrl, Shift) só vale na bolsa em TELA CHEIA (pedido do dono); na do canto cada clique seleciona um item só.
        const soma = expandida && (e.ctrlKey || e.metaKey);
        if (expandida && e.shiftKey && s.ancora !== null) {
            const ordem = idsVisiveis();
            const a = ordem.indexOf(s.ancora);
            const b = ordem.indexOf(id);
            if (a >= 0 && b >= 0) {
                const faixa = ordem.slice(Math.min(a, b), Math.max(a, b) + 1);
                s.ids = soma ? new Set([...s.ids, ...faixa]) : new Set(faixa);
            }
        } else if (soma) {
            if (s.ids.has(id)) s.ids.delete(id);
            else s.ids.add(id);
            s.ancora = id;
        } else if (s.ids.size === 1 && s.ids.has(id)) {
            abrirItem(); // o segundo clique abre
            return;
        } else {
            s.ids = new Set([id]);
            s.ancora = id;
        }
        aplicarSelecao();
    }

    /** O menu do clique direito com VÁRIOS itens selecionados (as ações em grupo). */
    function abrirMenuSelecao(x: number, y: number): void {
        fecharMenuFicha();
        pontoDoMenu = { x, y };
        atualizarRotulosDeFavorito();
        menuSelecao.hidden = false;
        const caixa = menuSelecao.getBoundingClientRect();
        menuSelecao.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
        menuSelecao.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
    }

    /** Exclui o que está selecionado na aba aberta (quem trata pede UMA confirmação, com o número de itens). */
    function excluirSelecionados(): void {
        const s = selDaAba();
        if (abaDaSelecao() === "notas") {
            const ids = idsDasNotasNaTela().filter((id) => s.ids.has(id));
            if (ids.length > 0) opcoes.aoExcluirNotas(ids); // (quem trata pede UMA confirmação e só apaga as que a pessoa pode)
        } else if (aba === "tokens") {
            const lista = visiveisTokens.filter((t) => s.ids.has(t.id));
            if (lista.length === 1) opcoes.aoExcluir(lista[0]);
            else if (lista.length > 1) opcoes.aoExcluirTokens(lista);
        } else {
            const lista = visiveisFichas.filter((f) => s.ids.has(f.id));
            if (lista.length === 1) opcoes.aoExcluirFicha(lista[0]);
            else if (lista.length > 1) opcoes.aoExcluirFichas(lista);
        }
    }
    botaoSelecaoExcluir.addEventListener("click", excluirSelecionados);
    botaoSelecaoLimpar.addEventListener("click", limparSelecao);
    menuSelecaoExcluir.addEventListener("click", () => {
        fecharMenuFicha();
        excluirSelecionados();
    });

    /**
     * O RETÂNGULO de seleção: apertar o botão esquerdo numa área VAZIA da lista e arrastar desenha um retângulo; os itens que ele toca ficam
     * selecionados (com Ctrl, somam ao que já estava). Um clique simples no vazio (sem arrastar) limpa a seleção.
     */
    function ligarRetangulo(lista: HTMLElement, seletor: string): void {
        lista.addEventListener("pointerdown", (e) => {
            if (!expandida || e.button !== 0 || (e.target as HTMLElement).closest(`${seletor}, .bolsa-pasta`)) return; // só na tela cheia, e só no vazio (os itens têm o clique deles)
            const caixa = lista.getBoundingClientRect();
            if (e.clientX - caixa.left >= lista.clientWidth) return; // a barra de rolagem é da barra de rolagem
            e.preventDefault(); // sem selecionar texto da página enquanto arrasta
            const s = selDaAba();
            const base = e.ctrlKey || e.metaKey ? new Set(s.ids) : new Set<number>();
            const inicio = { x: e.clientX, y: e.clientY };
            let arrastou = false;
            const mover = (m: PointerEvent): void => {
                if (!arrastou && Math.hypot(m.clientX - inicio.x, m.clientY - inicio.y) < 4) return;
                arrastou = true;
                const esquerda = Math.min(inicio.x, m.clientX);
                const topo = Math.min(inicio.y, m.clientY);
                const direita = Math.max(inicio.x, m.clientX);
                const baixo = Math.max(inicio.y, m.clientY);
                retanguloSelecao.hidden = false;
                retanguloSelecao.style.left = `${esquerda}px`;
                retanguloSelecao.style.top = `${topo}px`;
                retanguloSelecao.style.width = `${direita - esquerda}px`;
                retanguloSelecao.style.height = `${baixo - topo}px`;
                const marcados = new Set(base);
                for (const el of lista.querySelectorAll<HTMLElement>(seletor)) {
                    const r = el.getBoundingClientRect();
                    if (r.right >= esquerda && r.left <= direita && r.bottom >= topo && r.top <= baixo) marcados.add(Number(el.dataset.id));
                }
                s.ids = marcados;
                aplicarSelecao();
            };
            const terminar = (): void => {
                document.removeEventListener("pointermove", mover);
                document.removeEventListener("pointerup", terminar);
                document.removeEventListener("pointercancel", terminar);
                retanguloSelecao.hidden = true;
                if (!arrastou && !(e.ctrlKey || e.metaKey)) limparSelecao(); // clique no vazio: tira a seleção
            };
            document.addEventListener("pointermove", mover);
            document.addEventListener("pointerup", terminar);
            document.addEventListener("pointercancel", terminar);
        });
    }
    ligarRetangulo(itens, ".ficha");
    ligarRetangulo(listaFichas, ".bolsa-doc");
    ligarRetangulo(listaNotas, "li[data-id]");
    // (o aperto num cartão de nota guarda o ponto: o clique que sobra de um ARRASTO até uma pasta não conta como clique)
    listaNotas.addEventListener("pointerdown", (e) => {
        pontoDoAperto = { x: e.clientX, y: e.clientY };
    }, true);

    // Ctrl+A seleciona tudo o que a aba mostra; Delete exclui a seleção (só com o foco na bolsa e fora dos campos de texto).
    bolsa.addEventListener("keydown", (e) => {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        if (expandida && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a") {
            e.preventDefault();
            const s = selDaAba();
            s.ids = new Set(idsVisiveis());
            aplicarSelecao();
        } else if (e.key === "Delete" && selDaAba().ids.size > 0) {
            e.preventDefault();
            excluirSelecionados();
        }
    });

    // ---------------------------------------------------------------
    // Escolher arquivo e recortar (usado ao criar e ao alterar uma ficha)
    // ---------------------------------------------------------------

    /** Seletor de arquivo + editor de recorte. Devolve a miniatura pronta, ou null se cancelou. */
    async function escolherEcortar(corFundo: number): Promise<string | null> {
        const escolhido = await escolherArquivo(arquivo);
        return escolhido ? opcoes.editarImagem(escolhido, corFundo) : null;
    }

    // ---------------------------------------------------------------
    // Menu do clique direito numa ficha
    // ---------------------------------------------------------------

    function fecharMenuFicha(): void {
        menuFicha.hidden = true;
        menuDoc.hidden = true; // (os menus fecham juntos)
        menuSelecao.hidden = true;
        menuGrupos.hidden = true;
        menuAtribuirAberto = null;
        tokenDoMenu = null;
        fichaDoMenu = null;
    }

    function abrirMenuFicha(token: Token, x: number, y: number): void {
        pontoDoMenu = { x, y };
        atualizarRotulosDeFavorito();
        tokenDoMenu = token;
        menuFichaDoToken.textContent = token.ficha !== null && estado.fichas.some((f) => f.id === token.ficha) ? "Abrir ficha" : "Criar ficha";
        // O que a pessoa pode fazer com ESTE token (o servidor confere de novo): sem permissão, o item some do menu (pedido do dono, 17/11/2026).
        const temFicha = token.ficha !== null && estado.fichas.some((f) => f.id === token.ficha);
        menuEditar.hidden = !podeConfigurarToken(token);
        // "Recolher do tabuleiro": só as peças deste token no mapa em que estou (as de outros mapas ficam); apagado se não há nenhuma aqui.
        const quantas = estado.tokens.filter((t) => t.copiaDe === token.id && !t.guardado && t.mapa === estado.mapaId).length;
        menuRecolher.disabled = quantas === 0;
        menuRecolher.textContent = quantas > 1 ? `Recolher do tabuleiro (${quantas})` : "Recolher do tabuleiro";
        menuRecolher.title = quantas === 0 ? "Este token não tem peça neste mapa" : `Tira do tabuleiro ${quantas === 1 ? "a peça" : `as ${quantas} peças`} deste token que estão NESTE mapa (as de outros mapas ficam)`;
        menuExcluir.hidden = !podeExcluirToken(token);
        menuFichaDoToken.hidden = !temFicha && !podeConfigurarToken(token); // ("Criar ficha" é configurar o token; "Abrir ficha" qualquer um que vê a ficha)
        for (const id of ["menu-ficha-favorito", "menu-ficha-grupos", "menu-ficha-compartilhar"]) pegar<HTMLButtonElement>(id).hidden = !estado.mestre; // (favoritos, grupos e liberações: do mestre)
        menuFicha.hidden = false;
        // Dentro da janela: se não couber à direita/embaixo, abre para o lado oposto do clique.
        const caixa = menuFicha.getBoundingClientRect();
        menuFicha.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
        menuFicha.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
    }

    menuEditar.addEventListener("click", () => {
        const token = tokenDoMenu;
        fecharMenuFicha();
        if (token) opcoes.aoEditar(token);
    });
    menuDuplicar.addEventListener("click", () => {
        const token = tokenDoMenu;
        fecharMenuFicha();
        if (!token) return;
        const resultado = opcoes.aoDuplicar(token);
        if (resultado === "enviado") return; // (online: o servidor cria e a cópia chega por `tokenCriado`)
        if (resultado === null) return void opcoes.aoAvisar(`Não foi possível duplicar: a mesa tem o limite de ${MAX_TOKENS} tokens.`);
        atualizar();
        opcoes.aoAvisar(`Token "${resultado.nome}" duplicado.`);
    });
    menuRecolher.addEventListener("click", () => {
        const token = tokenDoMenu;
        fecharMenuFicha();
        if (token) opcoes.aoRecolherPecas(token.id);
    });
    menuExcluir.addEventListener("click", () => {
        const token = tokenDoMenu;
        fecharMenuFicha();
        if (token) opcoes.aoExcluir(token);
    });
    /** O menu do clique direito num DOCUMENTO da aba Fichas: abre perto do mouse, sem sair da janela. */
    function abrirMenuDoc(ficha: Ficha, x: number, y: number): void {
        fecharMenuFicha();
        pontoDoMenu = { x, y };
        atualizarRotulosDeFavorito();
        fichaDoMenu = ficha;
        // Ficha ÚNICA que já tem um token: "Gerar um token" e "Adicionar a um token" ficam APAGADOS, com o motivo na dica (pedido do dono, 17/11/2026).
        // Só o mestre mexe nas ligações, nos grupos, nos favoritos e nas liberações; excluir é do dono e do mestre.
        menuDocAdicionarToken.hidden = !estado.mestre;
        menuDocTokens.hidden = !estado.mestre;
        menuDocExcluir.hidden = !podeExcluirFicha(ficha);
        for (const id of ["menu-doc-favorito", "menu-doc-grupos", "menu-doc-compartilhar"]) pegar<HTMLButtonElement>(id).hidden = !estado.mestre;
        const ocupada = motivoFichaOcupada(ficha.id, null);
        for (const botao of [menuDocGerarToken, menuDocAdicionarToken]) {
            botao.disabled = ocupada !== null;
            botao.title = ocupada ?? "";
        }
        menuDocTokens.textContent = `Tokens da ficha (${modelosDaFicha(ficha.id).length})`;
        menuDoc.hidden = false;
        const caixa = menuDoc.getBoundingClientRect();
        menuDoc.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
        menuDoc.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
    }
    menuDocAbrir.addEventListener("click", () => {
        const ficha = fichaDoMenu;
        fecharMenuFicha();
        if (ficha) opcoes.aoAbrirFicha(ficha);
    });
    menuDocGerarToken.addEventListener("click", () => {
        const ficha = fichaDoMenu;
        fecharMenuFicha();
        if (ficha) gerarTokenDaFicha(ficha);
    });
    menuDocAdicionarToken.addEventListener("click", () => {
        const ficha = fichaDoMenu;
        fecharMenuFicha();
        if (ficha) tokensDaFicha.abrir(ficha, true); // já na pesquisa dos tokens para botar
    });
    menuDocTokens.addEventListener("click", () => {
        const ficha = fichaDoMenu;
        fecharMenuFicha();
        if (ficha) tokensDaFicha.abrir(ficha);
    });
    pegar<HTMLButtonElement>("menu-doc-duplicar").addEventListener("click", () => {
        const ficha = fichaDoMenu;
        fecharMenuFicha();
        if (!ficha) return;
        const resultado = opcoes.aoDuplicarFicha(ficha);
        if (resultado === "enviada") {
            // online: o servidor cria e a cópia chega pelo evento "ficha_criada"; ao chegar, a lista a SELECIONA e rola até ela (ela entra no fim, e a lista pode ser longa), sem abrir a janela
            aguardandoFicha = true;
            abrirFichaAoCriar = false;
            destacarFichaNova = true;
            return;
        }
        if (resultado === null) return void opcoes.aoAvisar(`Não foi possível duplicar: a mesa tem o limite de ${MAX_FICHAS} fichas.`);
        atualizar();
        opcoes.aoAvisar(`Ficha "${resultado.nome}" criada.`);
    });
    menuDocExcluir.addEventListener("click", () => {
        const ficha = fichaDoMenu;
        fecharMenuFicha();
        if (ficha) opcoes.aoExcluirFicha(ficha);
    });
    pegar<HTMLButtonElement>("menu-ficha-compartilhar").addEventListener("click", () => {
        const token = tokenDoMenu;
        fecharMenuFicha();
        if (token) opcoes.aoCompartilhar("tokens", token.id, token.nome);
    });
    pegar<HTMLButtonElement>("menu-doc-compartilhar").addEventListener("click", () => {
        const ficha = fichaDoMenu;
        fecharMenuFicha();
        if (ficha) opcoes.aoCompartilhar("fichas", ficha.id, ficha.nome);
    });
    menuFichaDoToken.addEventListener("click", () => {
        const token = tokenDoMenu;
        fecharMenuFicha();
        if (!token) return;
        if (token.ficha !== null && estado.fichas.some((f) => f.id === token.ficha)) opcoes.aoAbrirFichaDoToken(token);
        else criarFicha(token); // sem ficha: cria uma com o nome do token, liga e abre
    });
    // O menu fecha com um aperto fora dele (captura: roda antes de qualquer outro tratamento), com Esc e ao rolar.
    document.addEventListener(
        "pointerdown",
        (e) => {
            const aberto = !menuFicha.hidden || !menuDoc.hidden || !menuSelecao.hidden || !menuGrupos.hidden;
            const dentro = [menuFicha, menuDoc, menuSelecao, menuGrupos].some((m) => m.contains(e.target as Node));
            if (aberto && !dentro && e.target !== botaoSelecaoGrupos && !botaoFiltroGrupos.contains(e.target as Node)) fecharMenuFicha();
        },
        true,
    );
    document.addEventListener(
        "keydown",
        (e) => {
            if (e.key === "Escape" && (!menuFicha.hidden || !menuDoc.hidden || !menuSelecao.hidden || !menuGrupos.hidden)) {
                e.stopPropagation(); // fecha só o menu (a bolsa por baixo continua aberta)
                fecharMenuFicha();
            }
        },
        true,
    );
    window.addEventListener("resize", fecharMenuFicha);

    // ---------------------------------------------------------------
    // Criar token: nome, imagem, tamanho, as duas paletas (preenchimento e borda) e a prévia
    // ---------------------------------------------------------------

    /** Mostra na prévia (e nos botões) o que está escolhido agora. */
    function atualizarEscolha(): void {
        for (const botao of botoesTamanho) {
            const ligado = Number(botao.dataset.tamanho) === tamanhoEscolhido;
            botao.classList.toggle("ativo", ligado);
            botao.setAttribute("aria-pressed", String(ligado));
        }
        const disco = previa.querySelector<HTMLElement>(".disco")!;
        pintarDisco(disco, corEscolhida, corBordaEscolhida, imagemEscolhida);
        disco.style.setProperty("--t", String(tamanhoEscolhido));
        previa.querySelector("small")!.textContent = `${tamanhoEscolhido}×${tamanhoEscolhido}`;
        seletorCor.value = corCss(corEscolhida);
        seletorCorBorda.value = corCss(corBordaEscolhida);
        marcarEscolhida(amostras, corEscolhida);
        marcarEscolhida(amostrasBorda, corBordaEscolhida);
        botaoImagem.textContent = imagemEscolhida ? "Trocar imagem…" : "Escolher imagem…";
        botaoSemImagem.hidden = imagemEscolhida === null;
    }

    for (const botao of botoesTamanho) {
        botao.addEventListener("click", () => {
            tamanhoEscolhido = Number(botao.dataset.tamanho);
            atualizarEscolha();
        });
    }
    seletorCor.addEventListener("input", () => {
        corEscolhida = parseInt(seletorCor.value.slice(1), 16);
        atualizarEscolha();
    });
    seletorCorBorda.addEventListener("input", () => {
        corBordaEscolhida = parseInt(seletorCorBorda.value.slice(1), 16);
        atualizarEscolha();
    });
    botaoImagem.addEventListener("click", async () => {
        const imagem = await escolherEcortar(corEscolhida);
        if (imagem) {
            imagemEscolhida = imagem;
            atualizarEscolha();
        }
    });
    botaoSemImagem.addEventListener("click", () => {
        imagemEscolhida = null;
        atualizarEscolha();
    });
    campoNome.maxLength = MAX_CARACTERES_NOME_TOKEN; // o navegador já corta ao digitar/colar (a regra também vale no estado)
    /** Depois que o token existe (criado aqui, ou confirmado pelo servidor): mensagem, formulário limpo e lista refeita. */
    function aposCriarToken(token: Token): void {
        aviso.textContent = "";
        campoNome.value = ""; // o próximo começa sem nome (e ganha "Token N" se ficar assim)
        campoBusca.value = ""; // limpa a pesquisa: o token novo precisa aparecer na lista
        imagemEscolhida = null; // e sem imagem
        atualizarEscolha();
        atualizar();
        fecharJanelaCriar(); // (a janela fecha; o token novo fica SELECIONADO na lista, para a pessoa ver onde ele ficou)
        selecionarSo(selecao.tokens, token.id);
    }

    function criar(): void {
        if (aguardandoToken || botaoCriar.disabled) return;
        const resultado = opcoes.aoCriarToken({
            nome: campoNome.value,
            cor: corEscolhida,
            corBorda: corBordaEscolhida,
            tamanho: tamanhoEscolhido,
            imagem: imagemEscolhida,
        });
        if (resultado === "enviado") {
            // Online: o formulário fica como está até o servidor responder (se ele recusar, o que a pessoa montou não se perde).
            aguardandoToken = true;
            aviso.textContent = "Criando o token no servidor…";
            atualizar();
        } else if (resultado === null) {
            aviso.textContent = `Não foi possível criar: a mesa tem o limite de ${MAX_TOKENS} tokens.`;
            atualizar();
        } else {
            aposCriarToken(resultado);
        }
    }

    function tokenCriado(token: Token): void {
        if (!aguardandoToken) return atualizar(); // o token é de outra pessoa: só a lista muda
        aguardandoToken = false;
        if (avisarAoCriar !== null) {
            const nomeDaFicha = avisarAoCriar;
            avisarAoCriar = null;
            atualizar();
            opcoes.aoAvisar(`Token "${token.nome}" criado na bolsa (aba Tokens), com a ficha "${nomeDaFicha}".`);
            opcoes.aoEditar(token); // vindo de "Gerar um token": abre o "Editar token" já com a ficha escolhida
            return;
        }
        if (abrirEditorAoCriar) {
            abrirEditorAoCriar = false; // veio do "+ Criar token": o formulário da tela cheia não é tocado; abre o "Editar token"
            atualizar();
            selecionarSo(selecao.tokens, token.id);
            opcoes.aoEditar(token);
            return;
        }
        aposCriarToken(token);
    }

    function tokenRecusado(motivo: string): void {
        if (!aguardandoToken) return;
        aguardandoToken = false;
        abrirEditorAoCriar = false;
        avisarAoCriar = null;
        aviso.textContent = motivo;
        atualizar();
    }
    botaoCriar.addEventListener("click", criar);
    campoNome.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.isComposing) criar(); // Enter no campo de nome cria o token (o Enter que só confirma uma composição de texto/IME é ignorado)
    });

    // ---------------------------------------------------------------
    // Abrir e fechar
    // ---------------------------------------------------------------

    /** Abre a TELA CHEIA (criar e editar tokens). */
    function abrir(): void {
        if (expandida) return;
        expandida = true;
        posicionarBotaoCriarToken();
        posicionarBotaoCriarFicha();
        posicionarBotaoNovaNota();
        aplicarSelecao(); // (a barra de ações muda de lugar na tela cheia)
        opcoes.aoAbrir();
        bolsa.classList.add("expandida");
        coluna.classList.add("bolsa-aberta");
        botaoFechar.hidden = false;
        campoBusca.value = "";
        campoBuscaFichas.value = "";
        aviso.textContent = "";
        atualizar(); // os textos mudam com a bolsa aberta
        atualizarFichas();
        posicionarOrganizar();
        botaoFechar.focus();
    }

    /** Volta a bolsa ao canto (o tamanho de sempre). */
    function fechar(): void {
        if (!expandida) return;
        expandida = false;
        janelaCriar.hidden = true; // (a janela "Criar token" é da bolsona)
        // (as abas Condições, Status e Contas só existem na bolsa em tela cheia: volta à aba de tokens ou fichas de antes; Contas desde 06/12/2026, pedido do dono)
        if (bolsa.classList.contains("aba-condicoes") || bolsa.classList.contains("aba-status") || bolsa.classList.contains("aba-jogadores")) escolherAba(aba);
        // Na bolsa do canto só há UM item selecionado por vez: de uma seleção múltipla da tela cheia fica o último clicado.
        for (const s of [selecao.tokens, selecao.fichas, selecao.notas]) {
            if (s.ids.size > 1) s.ids = new Set(s.ancora !== null && s.ids.has(s.ancora) ? [s.ancora] : [[...s.ids][0]]);
        }
        posicionarBotaoCriarToken();
        posicionarBotaoCriarFicha();
        posicionarBotaoNovaNota();
        aplicarSelecao();
        bolsa.classList.remove("expandida");
        coluna.classList.remove("bolsa-aberta");
        botaoFechar.hidden = true;
        campoBusca.value = ""; // as pesquisas são limpas ao voltar ao canto
        campoBuscaFichas.value = "";
        atualizar();
        atualizarFichas();
        posicionarOrganizar();
        botaoGerenciar.focus();
    }

    // ---------------------------------------------------------------
    // Abas: "Tokens" e "Fichas"
    // ---------------------------------------------------------------

    /**
     * Troca a aba. O CSS faz o resto a partir da classe `aba-fichas` na bolsa (esconde o que é só dos tokens e mostra o painel das
     * fichas). `focar` leva o foco do teclado ao botão da aba (usado pelas setas, como nas abas de qualquer programa).
     */
    function escolherAba(nova: AbaBolsa | AbaExtra, focar = false): void {
        if (eAbaExtra(nova)) return mostrarAbaExtra(nova, focar);
        bolsa.classList.remove(...CLASSES_DAS_ABAS_EXTRAS); // (voltando de Mapas, Contas, Condições, Status ou Notas para Tokens ou Fichas)
        aba = nova;
        guardarPreferencia(CHAVE_ABA_BOLSA, nova); // a última aba clicada volta ao recarregar a página
        fecharMenuFicha(); // o menu do clique direito é das fichinhas de token: não pode ficar solto sobre a outra aba
        bolsa.classList.toggle("aba-fichas", nova === "fichas");
        bolsa.classList.toggle("aba-tokens", nova === "tokens"); // (a criação de token recolhida só muda o layout da aba Tokens)
        for (const botao of botoesAba) {
            const ligada = botao.dataset.aba === nova;
            botao.setAttribute("aria-selected", String(ligada));
            botao.tabIndex = ligada ? 0 : -1; // só a aba aberta entra na ordem do Tab; as setas passeiam entre elas
            if (ligada && focar) botao.focus();
        }
        aplicarSelecao(); // a barra de ações e o destaque são da aba aberta
        renderizarChips(); // a ordem e os filtros também são de cada aba
        posicionarOrganizar();
    }

    /**
     * A aba MAPAS (a biblioteca de mapas, ver ui/bolsaMapas.ts) é um modo à parte: só liga a classe `aba-mapas` (o CSS esconde tudo o que é de tokens e de fichas e mostra o painel). O `aba` daqui NÃO muda: muita coisa na
     * bolsa (a ordem, a seleção, os filtros) usa o nome da aba como índice, e só existe para "tokens" e "fichas". Não é guardada como "a aba da última vez": a bolsa volta sempre a Tokens ou Fichas.
     */
    function mostrarAbaExtra(qual: AbaExtra, focar: boolean): void {
        fecharMenuFicha();
        bolsa.classList.remove("aba-fichas", "aba-tokens", ...CLASSES_DAS_ABAS_EXTRAS);
        bolsa.classList.add(`aba-${qual}`);
        posicionarOrganizar();
        aplicarSelecao(); // (a barra da seleção é da aba aberta: na aba Notas, a das notas; nas outras extras, nenhuma)
        for (const botao of botoesAba) {
            const ligada = botao.dataset.aba === qual;
            botao.setAttribute("aria-selected", String(ligada));
            botao.tabIndex = ligada ? 0 : -1;
            if (ligada && focar) botao.focus();
        }
    }

    escolherAba(lerPreferencia(CHAVE_ABA_BOLSA) === "fichas" ? "fichas" : "tokens"); // a aba da última vez (sem preferência: Tokens)

    for (const botao of botoesAba) {
        botao.addEventListener("click", () => escolherAba(botao.dataset.aba as AbaBolsa | AbaExtra));
    }
    listaAbas.addEventListener("keydown", (e) => {
        // Só as abas À VISTA contam (06/12/2026): na bolsinha, Status e Condições (só da tela cheia) e, para o jogador, as do mestre ficam escondidas, e as setas as pulam.
        const visiveis = botoesAba.filter((b) => b.getClientRects().length > 0);
        if (visiveis.length === 0) return;
        const atual = visiveis.findIndex((b) => b.getAttribute("aria-selected") === "true"); // (a aba SELECIONADA: a aba Mapas não muda o `aba` interno, então ele não serve aqui)
        // ← e → andam entre as abas (dando a volta); Home e End vão à primeira e à última.
        const destino =
            e.key === "ArrowRight" ? (atual + 1) % visiveis.length
            : e.key === "ArrowLeft" ? (atual - 1 + visiveis.length) % visiveis.length
            : e.key === "Home" ? 0
            : e.key === "End" ? visiveis.length - 1
            : -1;
        if (destino < 0) return;
        e.preventDefault();
        escolherAba(visiveis[destino].dataset.aba as AbaBolsa | AbaExtra, true);
    });

    // ---------------------------------------------------------------
    // Aba Fichas: o botão "Criar ficha" e a GRADE de documentos (organizada como a de tokens). Cada ficha é um arquivo
    // guardado no servidor, criado no instante do clique; abrir e editar o texto virá depois.
    // ---------------------------------------------------------------

    let abrirFichaAoCriar = false; // online: a ficha pedida deve abrir quando o servidor a devolver (sempre: ligada ao pedir)
    let destacarFichaNova = false; // a ficha que vem é uma CÓPIA (Duplicar ficha): selecionar e rolar até ela, sem abrir
    let aguardandoFicha = false; // online: o pedido já foi ao servidor e a resposta ainda não chegou

    function mostrarAvisoFicha(texto: string, ehErro = false): void {
        avisoFicha.textContent = texto;
        if (ehErro) avisoFicha.dataset.erro = "";
        else delete avisoFicha.dataset.erro;
    }

    let idsFichasAbertas: number[] = []; // as fichas abertas nas janelas de edição (o nome delas fica em outra cor)

    function atualizarFichas(): void {
        const fichas = estado.fichas;
        // A pesquisa da aba Fichas (um campo só dela) filtra as fichas pelo nome (ignora maiúsculas e acentos).
        const busca = normalizar(campoBuscaFichas.value.trim());
        const visiveis = organizar(busca === "" ? fichas : fichas.filter((f) => normalizar(f.nome).includes(busca)), "fichas", (f) => ehTokenUnico(f)); // (o filtro de fichas únicas)
        const comPastas = verPastas("fichas") && busca === "";
        const ladrilhos = comPastas ? pastas.ladrilhos("fichas", "li") : [];
        const naPasta = comPastas ? pastas.filtrar("fichas", visiveis) : visiveis;
        pastas.atualizarBarra("fichas");
        pastas.barra("fichas").hidden = busca !== "";
        visiveisFichas = naPasta;
        fichasVazia.hidden = naPasta.length > 0 || ladrilhos.some((l) => !l.classList.contains("bolsa-pasta-acima"));
        fichasVazia.textContent =
            fichas.length > 0 ? (busca !== "" ? `Nenhuma ficha encontrada para "${campoBuscaFichas.value.trim()}".` : "Nenhuma ficha neste filtro.") : "Nenhuma ficha ainda.";
        listaFichas.replaceChildren(
            ...ladrilhos,
            ...naPasta.map((ficha) => {
                const doc = document.createElement("li");
                doc.className = "bolsa-doc" + (idsFichasAbertas.includes(ficha.id) ? " aberta" : "");
                doc.dataset.id = String(ficha.id);
                doc.title = `${ficha.nome}: clique para selecionar, clique de novo (ou Enter) para abrir e editar (botão direito: mais opções)`;
                doc.tabIndex = 0; // dá para chegar pelo teclado
                doc.setAttribute("role", "button");
                doc.addEventListener("pointerdown", (e) => {
                    pontoDoAperto = { x: e.clientX, y: e.clientY };
                });
                doc.addEventListener("click", (e) => aoClicarItem(ficha.id, e, () => opcoes.aoAbrirFicha(ficha)));
                doc.addEventListener("keydown", (e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        opcoes.aoAbrirFicha(ficha);
                    } else if (e.key === "Delete") {
                        // (o Delete da seleção inteira é tratado no "keydown" da bolsa; aqui só garante que a ficha focada entra nela)
                        if (!selecao.fichas.ids.has(ficha.id)) selecionarSo(selecao.fichas, ficha.id);
                    }
                });
                doc.addEventListener("contextmenu", (e) => {
                    e.preventDefault(); // o menu do jogo no lugar do menu do navegador
                    if (!selecao.fichas.ids.has(ficha.id)) selecionarSo(selecao.fichas, ficha.id);
                    if (selecao.fichas.ids.size > 1) abrirMenuSelecao(e.clientX, e.clientY);
                    else abrirMenuDoc(ficha, e.clientX, e.clientY);
                });
                // O nome vem do usuário: entra por textContent (nunca como HTML). Nomes longos ganham "…" (CSS).
                const nome = document.createElement("span");
                nome.className = "bolsa-doc-nome";
                nome.textContent = ficha.nome;
                // AS MARCAS ficam numa LINHA EMBAIXO DO NOME (06/12/2026, pedido do dono; antes, a cavalo na borda de cima): o selo de ficha única e o aviso (abaixo), a estrela e os grupos.
                const marcas = document.createElement("span");
                marcas.className = "item-marcas";
                marcas.append(...marcasDoItem(ficha));
                doc.append(estrelaDoItem("fichas", ficha));
                doc.append(nome, marcas); // (o número da versão da ficha ("v3") não aparece mais: pedido do dono, 18/11/2026)
                if (ehTokenUnico(ficha)) {
                    // "Ficha Token Único" (tem recursos): só a dica do mouse diz (o SELO azul na linha das marcas saiu em 06/12/2026, pedido do dono; o filtro "Fichas únicas" continua).
                    doc.title += " · Ficha Token Único: só pode ter um token por cena (em outra cena pode aparecer, com os mesmos valores)";
                }
                // Os 3 PRIMEIROS tokens ligados à ficha, em miniatura (embaixo do nome; a imagem acompanha o token, porque a lista é refeita a cada mudança). "+N" se houver mais.
                const ligados = modelosDaFicha(ficha.id);
                if (ligados.length > 0) {
                    const faixa = document.createElement("span");
                    faixa.className = "bolsa-doc-tokens";
                    faixa.dataset.quantos = String(Math.min(ligados.length, 3)); // (o CSS cresce o token quando há poucos: 1 = grande)
                    for (const t of ligados.slice(0, 3)) {
                        const mini = document.createElement("span");
                        mini.className = "disco mini";
                        mini.title = t.nome;
                        pintarDisco(mini, t.cor, t.corBorda, t.imagem);
                        faixa.append(mini);
                    }
                    if (ligados.length > 3) {
                        const mais = document.createElement("span");
                        mais.className = "mais";
                        mais.textContent = `+${ligados.length - 3}`;
                        faixa.append(mais);
                    }
                    doc.append(faixa);
                    doc.title += ` · Tokens: ${ligados.map((t) => t.nome).join(", ")}`;
                }
                // AVISO EM VERMELHO: ficha única com vários tokens ligados (deixe só um).
                if (fichaUnicaComVariosTokens(ficha.id)) {
                    doc.classList.add("erro-unica");
                    const alerta = document.createElement("span");
                    alerta.className = "bolsa-doc-alerta";
                    alerta.textContent = "!"; // (só o sinal, em vermelho; os detalhes vão na dica. Sem emoji: regra do dono, 06/12/2026)
                    marcas.prepend(alerta);
                    doc.title += " · Atenção: ficha única com vários tokens ligados: deixe só um (clique direito: Tokens da ficha)";
                }
                doc.title += dicaDosGrupos(ficha);
                if (comPastas) pastas.ligarArrastoDoItem(doc, "fichas", () => idsDoArrasto("fichas", ficha.id)); // (tela cheia: arrastar para uma pasta)
                return doc;
            }),
        );
        aplicarSelecao();
        reabrirMenuDeGrupos();
        const cheia = fichas.length >= MAX_FICHAS;
        botaoCriarFicha.disabled = aguardandoFicha || cheia;
        botaoCriarFicha.title = cheia ? `Limite de ${MAX_FICHAS} fichas na mesa` : "";
    }

    function criarFicha(token?: Token): void {
        if (aguardandoFicha || (!token && botaoCriarFicha.disabled)) return;
        const resultado = opcoes.aoCriarFicha(token);
        mostrarAvisoFicha("");
        if (resultado === null) {
            const texto = `Não foi possível criar: a mesa já tem o máximo de ${MAX_FICHAS} fichas.`;
            if (token) opcoes.aoAvisar(texto); // (a partir de um token, a aba Fichas pode nem estar à vista)
            else mostrarAvisoFicha(texto, true);
        } else if (resultado === "enviada") {
            aguardandoFicha = true; // online: o botão espera o servidor criar o arquivo (evita cliques repetidos); a ficha abre quando chegar
            abrirFichaAoCriar = true; // (a ficha nova SEMPRE abre, na bolsa do canto e na tela cheia: pedido do dono, 16/11/2026; a janela da ficha fica por cima da bolsa)
        } else {
            atualizarFichas();
            if (token) atualizar(); // (o token ganhou a ficha: a fichinha dele muda)
            selecionarSo(selecao.fichas, resultado.id);
            opcoes.aoAbrirFicha(resultado); // modo local: a ficha já existe, abre na hora (na bolsa do canto e na tela cheia)
            return;
        }
        atualizarFichas();
    }

    /** O servidor criou uma ficha (a lista já está no estado). Se era a que esta pessoa pediu, libera o botão. */
    function fichaSalva(ficha?: Ficha): void {
        const euPedi = aguardandoFicha; // (se não esperava nenhuma, a ficha nova é de outra pessoa: só a lista muda)
        aguardandoFicha = false;
        atualizarFichas();
        if (euPedi && ficha && destacarFichaNova) {
            destacarFichaNova = false;
            selecionarSo(selecao.fichas, ficha.id);
            listaFichas.querySelector(`[data-id="${ficha.id}"]`)?.scrollIntoView({ block: "nearest" });
        }
        if (euPedi && ficha && abrirFichaAoCriar) {
            selecionarSo(selecao.fichas, ficha.id);
            opcoes.aoAbrirFicha(ficha); // "Criar ficha" já ABRE a ficha recém-criada
        }
    }

    function fichaRecusada(motivo: string): void {
        if (!aguardandoFicha) return;
        aguardandoFicha = false;
        destacarFichaNova = false;
        mostrarAvisoFicha(motivo, true);
        atualizarFichas();
    }

    botaoCriarFicha.addEventListener("click", () => {
        campoBuscaFichas.value = ""; // limpa a pesquisa das fichas: a ficha nova precisa aparecer na lista
        criarFicha();
    });

    botaoFechar.addEventListener("click", fechar);
    botaoGerenciar.addEventListener("click", abrir); // ⤢: a tela cheia (a bolsa do canto não expande mais ao clicar nela)
    /**
     * "+ Criar token" (a bolsa do canto): cria um token GENÉRICO ("Token N", 1×1, cores padrão) já guardado na bolsa e ABRE o "Editar token" nele,
     * para a pessoa dar nome, imagem e cores. (O formulário completo continua na tela cheia, pelo ⤢.)
     */
    function criarTokenGenerico(): void {
        if (aguardandoToken || quantosModelos() >= MAX_TOKENS) return;
        campoBusca.value = ""; // (o token novo precisa aparecer na lista)
        const resultado = opcoes.aoCriarToken({ nome: "", cor: COR_INICIAL_TOKEN, corBorda: COR_BORDA_INICIAL_TOKEN, tamanho: TAMANHO_INICIAL_TOKEN, imagem: null });
        if (resultado === "enviado") {
            aguardandoToken = true; // online: espera o servidor criar o arquivo; o "Editar token" abre quando o token chegar (tokenCriado)
            abrirEditorAoCriar = true;
        } else if (resultado !== null) {
            atualizar();
            selecionarSo(selecao.tokens, resultado.id);
            opcoes.aoEditar(resultado);
        }
    }
    botaoCriarToken.addEventListener("click", () => (expandida ? abrirJanelaCriar() : criarTokenGenerico()));
    /**
     * "Gerar um token" (clique direito numa ficha): cria um token com o NOME da ficha (cortado no limite de nome de token), as cores padrão, já guardado na bolsa
     * e ATRIBUÍDO a ela. Uma ficha pode gerar quantos tokens quiser. Avisa onde o token ficou e ABRE o "Editar token" nele (com a ficha já
     * escolhida), para a pessoa acertar nome, imagem, tamanho e cores na hora, sem trocar de aba.
     */
    function gerarTokenDaFicha(ficha: Ficha): void {
        if (aguardandoToken) return;
        const ocupada = motivoFichaOcupada(ficha.id, null);
        if (ocupada) return opcoes.aoAvisar(ocupada); // (ficha única que já tem token)
        if (quantosModelos() >= MAX_TOKENS) return opcoes.aoAvisar(`Não foi possível criar: a mesa tem o limite de ${MAX_TOKENS} tokens.`);
        const resultado = opcoes.aoCriarToken({ nome: ficha.nome, cor: COR_INICIAL_TOKEN, corBorda: COR_BORDA_INICIAL_TOKEN, tamanho: TAMANHO_INICIAL_TOKEN, imagem: null, ficha: ficha.id });
        if (resultado === "enviado") {
            aguardandoToken = true; // online: o token chega pelo servidor (tokenCriado), e só então vêm o aviso e o "Editar token"
            avisarAoCriar = ficha.nome;
        } else if (resultado !== null) {
            atualizar();
            opcoes.aoAvisar(`Token "${resultado.nome}" criado na bolsa (aba Tokens), com a ficha "${ficha.nome}".`);
            opcoes.aoEditar(resultado);
        }
    }

    campoBusca.addEventListener("input", atualizar); // filtra os tokens a cada letra
    campoBuscaFichas.addEventListener("input", atualizarFichas); // e esta, só as fichas (cada aba tem a sua pesquisa)
    document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        if (!janelaCriar.hidden) {
            e.stopImmediatePropagation();
            return fecharJanelaCriar(); // o 1º Esc fecha a janela "Criar token"; a bolsona continua aberta
        }
        // Com texto na pesquisa, o primeiro Esc só LIMPA a pesquisa; o seguinte fecha a tela cheia.
        const limpouPesquisa = (): boolean => {
            const campo = document.activeElement === campoBusca ? campoBusca : document.activeElement === campoBuscaFichas ? campoBuscaFichas : null;
            if (!campo || campo.value === "") return false;
            campo.value = "";
            if (campo === campoBusca) atualizar();
            else atualizarFichas();
            return true;
        };
        if (expandida) {
            if (!limpouPesquisa()) {
                if (selDaAba().ids.size > 0) limparSelecao(); // 1º Esc: tira a seleção; o seguinte fecha a tela cheia
                else fechar();
            }
        } else if (bolsa.contains(document.activeElement)) {
            // (Só com o foco na bolsa: o Esc também serve para outras coisas, como sair de uma ferramenta de desenho.)
            if (!limpouPesquisa() && selDaAba().ids.size > 0) limparSelecao();
        }
    });
    // Clicar na margem escura (que é o "::before" da coluna da direita) também fecha a tela cheia.
    coluna.addEventListener("click", (e) => {
        if (expandida && e.target === coluna) fechar();
    });

    montarPaleta(amostras, (cor) => {
        corEscolhida = cor;
        atualizarEscolha();
    });
    montarPaleta(amostrasBorda, (cor) => {
        corBordaEscolhida = cor;
        atualizarEscolha();
    });
    atualizarEscolha();
    atualizar();
    atualizarFichas();
    mostrarStatusDaMesa();
    posicionarBotaoNovaNota(); // (a bolsa começa no CANTO: o "+ Criar nota" vai para a linha da pesquisa)

    return {
        // A SELEÇÃO DAS NOTAS (4ª rodada de 09/12/2026): o ui/notas.ts chama estes pelo main.ts.
        clicarNota: (id, e, abrir) => aoClicarItem(id, e, abrir),
        menuDaNota(id, x, y) {
            if (!selecao.notas.ids.has(id) || selecao.notas.ids.size < 2) {
                selecionarSo(selecao.notas, id); // (o clique direito seleciona a nota, como nos tokens e fichas)
                return false;
            }
            abrirMenuSelecao(x, y);
            return true;
        },
        idsParaArrastarNota: (id) => (selecao.notas.ids.has(id) ? [...selecao.notas.ids] : [id]),
        notasRedesenhadas: () => aplicarSelecao(),
        pastas,
        verPastasDasNotas: () => pastasLigadas.notas,
        criarGrupo: () => criarGrupoNovo(null),
        editarGrupo,
        statusMudaram: mostrarStatusDaMesa,
        get aba() {
            return aba;
        },
        escolherAba: (nova) => escolherAba(nova),
        // (quem chama de fora avisa que os tokens mudaram: a aba Fichas também muda, pelas miniaturas e pelo aviso da ficha única, e a caixa "Tokens da ficha" idem)
        atualizar: () => {
            atualizar();
            atualizarFichas();
            tokensDaFicha.atualizar();
            opcoes.aoTokensMudarem?.(); // (as janelas de ficha refazem os ícones dos tokens ligados)
        },
        tokenCriado,
        tokenRecusado,
        atualizarFichas: () => {
            atualizarFichas();
            tokensDaFicha.atualizar();
        },
        criarFichaDoToken: (token) => criarFicha(token),
        atualizarGrupos,
        grupoCriado,
        marcarFichaAberta(ids) {
            idsFichasAbertas = ids;
            // (sem refazer a lista: só liga/desliga a classe, para não perder o foco do teclado)
            for (const doc of listaFichas.querySelectorAll<HTMLElement>(".bolsa-doc")) doc.classList.toggle("aberta", ids.some((id) => doc.dataset.id === String(id)));
        },
        fichaSalva,
        fichaRecusada,
        contem(ponto) {
            const r = bolsa.getBoundingClientRect();
            return ponto.x >= r.left && ponto.x <= r.right && ponto.y >= r.top && ponto.y <= r.bottom;
        },
        marcarAlvo(sobre) {
            bolsa.classList.toggle("alvo", sobre);
        },
        mostrarFantasma(token, centro, diametro, borda) {
            // Repintar mexe no CSS (e a imagem é um texto grande): só quando o token ou as cores mudam.
            const chave = `${token.id}|${token.cor}|${token.corBorda}|${token.imagem?.length ?? 0}`;
            if (chave !== fantasmaPintado) {
                pintarDisco(fantasma, token.cor, token.corBorda, token.imagem);
                fantasmaPintado = chave;
            }
            fantasma.style.width = `${diametro}px`;
            fantasma.style.height = `${diametro}px`;
            fantasma.style.borderWidth = `${Math.max(1.5, borda)}px`;
            fantasma.style.left = `${centro.x}px`;
            fantasma.style.top = `${centro.y}px`;
            fantasma.hidden = false;
        },
        esconderFantasma() {
            if (!fantasma.hidden) fantasma.hidden = true;
        },
        get expandida() {
            return expandida;
        },
        abrir,
        fechar,
    };
}
