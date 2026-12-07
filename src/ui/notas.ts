// =====================================================================
// A ABA "NOTAS" da coluna da direita (06/12/2026, pedido do dono): cartas, pergaminhos e anotações.
//
// A nota também tem um DESENHO (06/12/2026): lápis, borracha e cor, POR CIMA do texto, no mesmo papel (ui/desenhoNota.ts). Na edição, o MODO diz quem recebe
// o mouse: "Escrever" (o texto) ou "Desenhar" (o desenho, até por cima das letras).
//
// A JANELA abre grande e no meio da tela, ou onde a pessoa a deixou da última vez (arrastando); a alça do canto inferior direito muda o tamanho (o navegador lembra os dois).
//
// A aba mostra a LISTA (as mais recentes primeiro), com "+ Nova nota" e o tipo da nota nova. Clicar numa nota abre a JANELA DA NOTA (pedido do dono:
// "bem parecido com as fichas"), que se arrasta pela barra de cima e fecha no ✕ ou no Esc. Dentro dela, a FOLHA tem o visual do tipo (papel de anotação,
// de carta ou de pergaminho) tanto na LEITURA quanto na EDIÇÃO (pedido do dono: editar mantendo a estilização final): editar troca o texto formatado
// por um título e um texto editáveis EM CIMA DO MESMO PAPEL, com a mesma letra; trocar o tipo na edição troca o papel na hora.
//
// Este módulo só DESENHA e avisa (callbacks). Os dados vêm do main.ts (`receberTodas`, `receber`, `remover`), que fala com o servidor. Online, nada muda
// aqui antes de o servidor confirmar (política do projeto): salvar manda o pedido e a nota volta pelo evento "nota". As regras de quem lê, edita e exclui
// são as de src/notas.ts; aqui elas só ESCONDEM botões (quem decide é o servidor).
// =====================================================================

import {
    ALTURA_MIN_JANELA_NOTA,
    CHAVE_LUGAR_JANELA_NOTA,
    CHAVE_TAMANHO_JANELA_NOTA,
    LARGURA_MIN_JANELA_NOTA,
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
    notasEmOrdem,
    podeEditarNota,
    podeGerenciarNota,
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
import { guardarPreferencia, lerPreferencia } from "./preferencias";

export interface OpcoesNotas {
    /** Quem está usando agora (o id de usuário e se é mestre): muda ao entrar e ao ganhar/perder o poder de mestre. */
    quem(): QuemNaNota;
    /** Os jogadores que podem ganhar acesso individual (os conhecidos: para o mestre, também os que não estão online). */
    jogadores(): { usuario: string; nome: string }[];
    aoCriar(tipo: TipoDeNota): void;
    aoSalvar(id: number, mudancas: MudancasDaNota): void;
    aoExcluir(id: number): void;
    /** Um aviso curto para a pessoa (ex.: o desenho chegou ao limite). */
    avisar(texto: string): void;
}

export interface PainelNotas {
    /** Troca a lista inteira (estado inicial). */
    receberTodas(notas: Nota[]): void;
    /** Uma nota criada ou mudada (a que EU acabei de pedir abre direto na edição). */
    receber(nota: Nota): void;
    remover(id: number): void;
    /** Redesenha (ex.: depois de mudar o papel: os botões que aparecem mudam). */
    atualizar(): void;
}

function pegar<T extends HTMLElement>(id: string): T {
    return document.getElementById(id) as T;
}

const nomeDoTipo = (tipo: TipoDeNota): string => TIPOS_DE_NOTA.find((t) => t.id === tipo)?.nome ?? "Nota";
const nomeDoAcesso = (acesso: AcessoDaNota): string => ({ privada: "Privada", leitura: "Todos leem", edicao: "Todos editam" })[acesso];

export function criarNotas(opcoes: OpcoesNotas): PainelNotas {
    const lista = pegar<HTMLUListElement>("notas-lista");
    const vazio = pegar("notas-vazio");
    const tipoNovo = pegar<HTMLSelectElement>("notas-novo-tipo");
    const botaoCriar = pegar<HTMLButtonElement>("notas-criar");
    const janela = pegar("nota-janela");
    const painel = pegar("nota-janela-painel");
    const topo = pegar("nota-janela-topo");
    const botaoFechar = pegar<HTMLButtonElement>("nota-janela-fechar");
    const folha = pegar("nota-folha");
    const campos = pegar("notas-campos");
    const botaoEditar = pegar<HTMLButtonElement>("notas-editar");
    const rotuloQuem = pegar("notas-info");
    const leitura = pegar("notas-leitura");
    const form = pegar<HTMLFormElement>("notas-edicao");
    const campoTitulo = pegar<HTMLInputElement>("notas-campo-titulo");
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
    campoTexto.maxLength = MAX_TEXTO_NOTA;
    // As opções dos <select> vêm das listas de src/notas.ts (uma fonte só).
    for (const sel of [tipoNovo, campoTipo]) for (const t of TIPOS_DE_NOTA) sel.add(new Option(t.nome, t.id));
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

    function desenharLista(): void {
        lista.replaceChildren();
        const quem = opcoes.quem();
        for (const nota of notasEmOrdem(notas)) {
            const item = document.createElement("li");
            const botao = document.createElement("button");
            botao.type = "button";
            botao.className = `nota-item nota-tipo-${nota.tipo}`;
            const titulo = document.createElement("span");
            titulo.className = "nota-item-titulo";
            titulo.textContent = tituloDaNota(nota);
            titulo.hidden = titulo.textContent === ""; // (sem título: o cartão fica só com a linha de informação, que já diz o papel)
            const info = document.createElement("span");
            info.className = "nota-item-info";
            const dono = eDonoDaNota(nota, quem) ? "sua" : nota.dono === null ? "do mestre" : `de ${nota.donoNome || "um jogador"}`;
            const marcados = nota.pessoas.length > 0 ? ` + ${nota.pessoas.length}` : "";
            info.textContent = `${nomeDoTipo(nota.tipo)} · ${dono} · ${nomeDoAcesso(nota.acesso)}${marcados}`;
            botao.append(titulo, info);
            botao.addEventListener("click", () => abrir(nota.id));
            item.appendChild(botao);
            lista.appendChild(item);
        }
        vazio.hidden = notas.length > 0;
    }

    function desenhar(): void {
        const nota = aberta === null ? undefined : notas.find((n) => n.id === aberta);
        if (!nota) {
            aberta = null;
            editando = false;
        }
        desenharLista(); // (a lista fica sempre à vista na aba: a janela flutua por cima do mapa)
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
        leitura.hidden = editando;
        campos.hidden = !editando;
        form.hidden = !editando;
        if (editando) vestirComOsCampos();
        else vestirFolha(nota.tipo, nota.fonte, nota.tamanhoFonte);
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
            if (nota.texto.trim() === "" && nota.desenho.length === 0) {
                corpo.replaceChildren();
                const p = document.createElement("p");
                p.className = "nota-sem-texto";
                p.textContent = podeEditar ? "Nota vazia. Clique em Editar para escrever." : "Nota vazia.";
                corpo.appendChild(p);
            }
            if (nota.texto.trim() === "" && nota.desenho.length > 0) corpo.replaceChildren(); // (só desenho: nada de "Nota vazia")
            leitura.append(h, corpo);
        }
        campoAcesso.disabled = !podeGerenciar;
        botaoExcluir.hidden = !podeGerenciar;
    }

    /** Preenche o formulário com a nota (ao entrar na edição; não durante, para não apagar o que a pessoa está digitando). */
    function preencher(nota: Nota): void {
        campoTitulo.value = nota.titulo;
        campoTipo.value = nota.tipo;
        campoFonte.value = nota.fonte;
        campoTamanho.value = String(nota.tamanhoFonte);
        campoAcesso.value = nota.acesso;
        campoTexto.value = nota.texto;
        canvasDesenho.hidden = false;
        desenho.mostrar(nota.desenho, true);
        escolherModo(false); // (a edição começa ESCREVENDO)
        pessoasEditadas = new Map(nota.pessoas.map((p) => [p.usuario, { nome: p.nome, nivel: p.nivel }]));
    }

    botaoCriar.addEventListener("click", () => {
        abrirAProximaMinha = true;
        opcoes.aoCriar(tipoNovo.value as TipoDeNota);
    });
    botaoFechar.addEventListener("click", () => abrir(null));
    // Trocar o tipo ou a letra na edição troca o papel / a letra NA HORA (só vale ao Salvar).
    campoTipo.addEventListener("change", vestirComOsCampos);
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
        if (campoTipo.value !== nota.tipo) mudancas.tipo = campoTipo.value as TipoDeNota;
        if (campoFonte.value !== nota.fonte) mudancas.fonte = campoFonte.value as FonteDaNota;
        if (Number(campoTamanho.value) !== nota.tamanhoFonte) mudancas.tamanhoFonte = Number(campoTamanho.value);
        if (campoTexto.value !== nota.texto) mudancas.texto = campoTexto.value;
        if (!campoAcesso.disabled && campoAcesso.value !== nota.acesso) mudancas.acesso = campoAcesso.value as AcessoDaNota;
        const pessoas = pessoasDaEdicao();
        if (podeGerenciarNota(nota, opcoes.quem()) && JSON.stringify(pessoas) !== JSON.stringify(nota.pessoas)) mudancas.pessoas = pessoas;
        if (desenho.mudou()) mudancas.desenho = desenho.tracos();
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
                return;
            }
            desenhar();
        },
        remover(id) {
            notas = notas.filter((n) => n.id !== id);
            desenhar();
        },
        atualizar: desenhar,
    };
}
