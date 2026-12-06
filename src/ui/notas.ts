// =====================================================================
// A ABA "NOTAS" da coluna da direita (06/12/2026, pedido do dono): cartas, pergaminhos e anotações.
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

import { MAX_TEXTO_NOTA, MAX_TITULO_NOTA } from "../config";
import { formatarTexto } from "../formatacao";
import {
    ACESSOS_DE_NOTA,
    eDonoDaNota,
    notasEmOrdem,
    podeEditarNota,
    podeGerenciarNota,
    tituloDaNota,
    TIPOS_DE_NOTA,
    type AcessoDaNota,
    type MudancasDaNota,
    type NivelNaNota,
    type Nota,
    type PessoaDaNota,
    type QuemNaNota,
    type TipoDeNota,
} from "../notas";

export interface OpcoesNotas {
    /** Quem está usando agora (o id de usuário e se é mestre): muda ao entrar e ao ganhar/perder o poder de mestre. */
    quem(): QuemNaNota;
    /** Os jogadores que podem ganhar acesso individual (os conhecidos: para o mestre, também os que não estão online). */
    jogadores(): { usuario: string; nome: string }[];
    aoCriar(tipo: TipoDeNota): void;
    aoSalvar(id: number, mudancas: MudancasDaNota): void;
    aoExcluir(id: number): void;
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
    const campoAcesso = pegar<HTMLSelectElement>("notas-campo-acesso");
    const campoTexto = pegar<HTMLTextAreaElement>("notas-campo-texto");
    const botaoExcluir = pegar<HTMLButtonElement>("notas-excluir");
    const botaoCancelar = pegar<HTMLButtonElement>("notas-cancelar");
    const caixaPessoas = pegar<HTMLFieldSetElement>("notas-pessoas");
    const listaPessoas = pegar("notas-pessoas-lista");
    const pessoasVazio = pegar("notas-pessoas-vazio");

    campoTitulo.maxLength = MAX_TITULO_NOTA;
    campoTexto.maxLength = MAX_TEXTO_NOTA;
    // As opções dos <select> vêm das listas de src/notas.ts (uma fonte só).
    for (const sel of [tipoNovo, campoTipo]) for (const t of TIPOS_DE_NOTA) sel.add(new Option(t.nome, t.id));
    for (const a of ACESSOS_DE_NOTA) campoAcesso.add(new Option(a.nome, a.id));

    let notas: Nota[] = [];
    let aberta: number | null = null; // a nota da JANELA (null = janela fechada)
    let editando = false;
    let abrirAProximaMinha = false; // acabei de pedir uma nota nova: quando ela chegar, abre direto na edição
    let pessoasEditadas = new Map<string, { nome: string; nivel: NivelNaNota }>(); // as escolhas da edição (usuário -> nível); só viram pedido ao salvar

    /** A lista "Jogadores (um a um)" da edição: os conhecidos e os que já estão na nota (menos eu e o dono), cada um com "—", "Lê" ou "Edita". */
    function desenharPessoas(nota: Nota, podeGerenciar: boolean): void {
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
            escolha.add(new Option("Sem acesso", ""));
            escolha.add(new Option("Lê", "leitor"));
            escolha.add(new Option("Edita", "editor"));
            escolha.value = pessoasEditadas.get(usuario)?.nivel ?? "";
            escolha.disabled = !podeGerenciar;
            escolha.setAttribute("aria-label", `Acesso de ${nome} a esta nota`);
            escolha.addEventListener("change", () => {
                if (escolha.value === "") pessoasEditadas.delete(usuario);
                else pessoasEditadas.set(usuario, { nome, nivel: escolha.value as NivelNaNota });
            });
            linha.append(rotulo, escolha);
            listaPessoas.appendChild(linha);
        }
        pessoasVazio.hidden = todos.size > 0;
        caixaPessoas.title = podeGerenciar ? "Passe a nota para jogadores específicos" : "Só quem criou a nota (ou o mestre) escolhe os jogadores";
    }
    const pessoasDaEdicao = (): PessoaDaNota[] => [...pessoasEditadas].map(([usuario, p]) => ({ usuario, nome: p.nome, nivel: p.nivel }));

    function abrir(id: number | null, editar = false): void {
        const estavaFechada = aberta === null;
        aberta = id;
        editando = editar;
        desenhar();
        if (id !== null && estavaFechada) painel.focus({ preventScroll: true }); // (o foco na janela: é ele que recebe o Esc)
        if (editar) campoTexto.focus();
    }

    /** O TIPO à vista na folha (na edição, o do <select>: trocar o tipo troca o papel na hora). */
    function vestirFolha(tipo: TipoDeNota): void {
        folha.className = `nota-papel nota-tipo-${tipo}`;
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
        vestirFolha(editando ? (campoTipo.value as TipoDeNota) : nota.tipo);
        if (editando) {
            crescerTexto();
            desenharPessoas(nota, podeGerenciar);
        }
        if (!editando) {
            leitura.replaceChildren();
            const h = document.createElement("h2");
            h.className = "nota-titulo";
            h.textContent = tituloDaNota(nota);
            const corpo = document.createElement("div");
            corpo.className = "nota-corpo";
            desenharTexto(corpo, nota.texto);
            if (nota.texto.trim() === "") {
                corpo.replaceChildren();
                const p = document.createElement("p");
                p.className = "nota-sem-texto";
                p.textContent = podeEditar ? "Nota vazia. Clique em Editar para escrever." : "Nota vazia.";
                corpo.appendChild(p);
            }
            leitura.append(h, corpo);
        }
        campoAcesso.disabled = !podeGerenciar;
        campoAcesso.title = podeGerenciar ? "Quem mais pode ler ou editar esta nota" : "Só quem criou a nota (ou o mestre) muda quem tem acesso";
        botaoExcluir.hidden = !podeGerenciar;
    }

    /** Preenche o formulário com a nota (ao entrar na edição; não durante, para não apagar o que a pessoa está digitando). */
    function preencher(nota: Nota): void {
        campoTitulo.value = nota.titulo;
        campoTipo.value = nota.tipo;
        campoAcesso.value = nota.acesso;
        campoTexto.value = nota.texto;
        pessoasEditadas = new Map(nota.pessoas.map((p) => [p.usuario, { nome: p.nome, nivel: p.nivel }]));
    }

    botaoCriar.addEventListener("click", () => {
        abrirAProximaMinha = true;
        opcoes.aoCriar(tipoNovo.value as TipoDeNota);
    });
    botaoFechar.addEventListener("click", () => abrir(null));
    campoTipo.addEventListener("change", () => vestirFolha(campoTipo.value as TipoDeNota));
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
        arrasto = null;
    };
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
        if (campoTexto.value !== nota.texto) mudancas.texto = campoTexto.value;
        if (!campoAcesso.disabled && campoAcesso.value !== nota.acesso) mudancas.acesso = campoAcesso.value as AcessoDaNota;
        const pessoas = pessoasDaEdicao();
        if (podeGerenciarNota(nota, opcoes.quem()) && JSON.stringify(pessoas) !== JSON.stringify(nota.pessoas)) mudancas.pessoas = pessoas;
        if (Object.keys(mudancas).length > 0) opcoes.aoSalvar(nota.id, mudancas);
        editando = false; // (volta à leitura; o texto novo aparece quando o servidor confirmar)
        desenhar();
    });
    botaoExcluir.addEventListener("click", () => {
        const nota = notas.find((n) => n.id === aberta);
        if (nota && confirm(`Apagar a nota "${tituloDaNota(nota)}"? Isso não pode ser desfeito.`)) opcoes.aoExcluir(nota.id);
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
