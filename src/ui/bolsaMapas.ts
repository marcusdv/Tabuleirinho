// =====================================================================
// A ABA "MAPAS" DA BOLSA (HTML): a biblioteca de mapas da mesa. Online, o servidor guarda as imagens (`dados/mapas/`); o MESTRE envia, troca e apaga mapas, e todos veem o mapa atual.
//   - Lista: o nome, o tamanho em pixels e em MB, e o selo "Atual" no mapa que está à vista.
//   - "Usar" (mestre): troca o mapa atual para todos. "Excluir" (mestre): apaga da biblioteca (com a caixa de confirmar). "+ Enviar mapa" (mestre): abre o seletor de arquivos.
//   - Sem o servidor (modo local), a aba só explica que os mapas compartilhados precisam do modo online (o botão "Escolher mapa" da barra Tabuleiro continua valendo, só nesta aba).
//   - PASTAS E GRUPOS (11/12/2026, pedido do dono: "igual a fichas, tokens e notas"; só o mestre): a barra das pastas, os ladrilhos e o arrastar de ui/pastas.ts (uma
//     instância só desta aba); a ORDEM; os GRUPOS da mesa como chips (bolsona) ou "Grupos ▾" (bolsinha), "Sem grupo" e "+ Grupo"; o BOTÃO DIREITO num mapa (Usar,
//     Configurar, Quem vê, Grupos…, tirar da pasta, Excluir). Pesquisando, a barra das pastas some e aparecem os mapas de todas as pastas.
// Este módulo só desenha e avisa: quem manda no servidor é o `main.ts` (callbacks). Todo texto que vem do servidor (nomes) entra por `textContent`, nunca como HTML. A aba em si (a classe `aba-mapas`) é ligada pelo `ui/bolsa.ts`.
// =====================================================================

import { CHAVE_ORDEM_MAPAS, CHAVE_PASTAS_MAPAS, LADO_MAPA_RECOMENDADO, LADO_MINIATURA_MAPA, MAX_BYTES_MAPA, MAX_GRUPOS } from "../config";
import { caminhoDaPasta, estado, type Grupo, type Pasta } from "../estado";
import type { RegistroDeMapa } from "../protocolo";
import { corCss } from "./aparenciaToken";
import { criarPastasDaBolsa } from "./pastas";
import { guardarPreferencia, lerPreferencia } from "./preferencias";

export interface OpcoesBolsaMapas {
    /** O mestre escolheu um arquivo de imagem para enviar. */
    aoEnviar(arquivo: File): void;
    /** O mestre clicou em "Usar" num mapa da biblioteca. */
    aoUsar(mapa: RegistroDeMapa): void;
    /** O mestre clicou em "Excluir" num mapa da biblioteca (quem recebe pergunta antes). */
    aoExcluir(mapa: RegistroDeMapa): void;
    /** O mestre clicou em "Mover jogadores": todos os jogadores vão para o mapa em que ele está. */
    aoMoverJogadores(): void;
    /** O mestre mudou QUEM VÊ um mapa: todos os jogadores, ou só os `usuarios` (vazio = só o mestre). */
    aoMudarQuemVe(mapa: RegistroDeMapa, todos: boolean, usuarios: string[]): void;
    /** Os nomes dos jogadores (não mestres) que estão AGORA neste mapa (para o aviso "jogadores aqui"). */
    jogadoresNoMapa(idDoMapa: string): { nome: string; semPermissao: boolean }[];
    /** Os jogadores que o mestre conhece (para a lista do menu "Quem vê"). */
    jogadoresConhecidos(): { usuario: string; nome: string }[];
    /** MODO DE TESTE (sem servidor): o endereço do mapa de exemplo que está na mesa, para a aba mostrar o cartão dele (null = nenhum). */
    mapaDeTeste?(): string | null;
    // PASTAS E GRUPOS (11/12/2026): as pastas são as da mesa (tipo "mapas"); o servidor confere e avisa.
    aoCriarPasta(nome: string, pai: number | null): void;
    aoRenomearPasta(pasta: Pasta, nome: string): void;
    aoMoverPasta(pasta: Pasta, pai: number | null): void;
    aoExcluirPasta(pasta: Pasta): void;
    /** Põe mapas numa pasta (`pasta`; null = raiz) e/ou troca os grupos deles (`grupos`, a lista inteira). */
    aoOrganizar(ids: string[], mudanca: { pasta?: number | null; grupos?: number[] }): void;
    /** O "+ Grupo" e o botão direito num chip: as janelas de grupo da bolsa. */
    aoCriarGrupo(): void;
    aoEditarGrupo(grupo: Grupo): void;
}

export interface BolsaMapas {
    /** Refaz a aba com o que o estado tem agora. `online`: há conexão com o servidor (sem ela os mapas compartilhados não existem). */
    atualizar(online: boolean): void;
    /** Uma frase curta embaixo do botão (ex.: "Enviando…" ou o motivo de uma recusa). */
    mostrarAviso(texto: string, ehErro?: boolean): void;
}

function pegar<T extends HTMLElement>(id: string): T {
    return document.getElementById(id) as T;
}

const formatarMB = (bytes: number): string => `${(bytes / 1048576).toFixed(1).replace(".", ",")} MB`;

// ---------------------------------------------------------------
// MINIATURAS dos mapas (só o MESTRE as vê, só o mapa, sem ícones; pedido do dono, 18/11/2026). O navegador baixa a imagem do mapa (o servidor a entrega com cache), a REDUZ para
// `LADO_MINIATURA_MAPA` px e guarda o resultado na memória: cada mapa é gerado uma vez. Um de cada vez (fila), para não baixar vários mapas grandes juntos.
// ---------------------------------------------------------------
const miniaturas = new Map<string, string>(); // id do mapa -> endereço (blob:) da miniatura pronta
const miniaturasFalhas = new Set<string>(); // os que não deu para gerar (não insiste)
let filaDeMiniaturas: Promise<void> = Promise.resolve();

async function gerarMiniatura(id: string): Promise<string | null> {
    try {
        const resposta = await fetch(`/mapas/${id}`);
        if (!resposta.ok) return null;
        const original = await resposta.blob();
        // createImageBitmap já decodifica REDUZIDO (não guarda a imagem enorme inteira na memória).
        const bruto = await createImageBitmap(original);
        const fator = Math.min(1, LADO_MINIATURA_MAPA / Math.max(bruto.width, bruto.height));
        const largura = Math.max(1, Math.round(bruto.width * fator));
        const altura = Math.max(1, Math.round(bruto.height * fator));
        const pequeno = await createImageBitmap(bruto, { resizeWidth: largura, resizeHeight: altura, resizeQuality: "high" });
        bruto.close();
        const canvas = document.createElement("canvas");
        canvas.width = largura;
        canvas.height = altura;
        canvas.getContext("2d")?.drawImage(pequeno, 0, 0);
        pequeno.close();
        const miniatura = await new Promise<Blob | null>((resolver) => canvas.toBlob(resolver, "image/webp", 0.8));
        return miniatura ? URL.createObjectURL(miniatura) : null;
    } catch {
        return null; // (sem miniatura: o cartão continua funcionando)
    }
}

/** Põe a miniatura do mapa `id` em `imagem` (na hora, se já está pronta; senão entra na fila). */
function pedirMiniatura(id: string, imagem: HTMLImageElement): void {
    const pronta = miniaturas.get(id);
    if (pronta) {
        imagem.src = pronta;
        return;
    }
    if (miniaturasFalhas.has(id)) return;
    filaDeMiniaturas = filaDeMiniaturas.then(async () => {
        if (!miniaturas.has(id) && !miniaturasFalhas.has(id)) {
            const url = await gerarMiniatura(id);
            if (url) miniaturas.set(id, url);
            else miniaturasFalhas.add(id);
        }
        const feita = miniaturas.get(id);
        if (feita) imagem.src = feita; // (se o cartão foi refeito enquanto isso, a próxima montagem já acha no cache)
    });
}

/** Um mapa foi apagado: sua miniatura sai da memória. */
function esquecerMiniatura(id: string): void {
    const url = miniaturas.get(id);
    if (url) URL.revokeObjectURL(url);
    miniaturas.delete(id);
    miniaturasFalhas.delete(id);
}

export function criarBolsaMapas(opcoes: OpcoesBolsaMapas): BolsaMapas {
    const botaoEnviar = pegar<HTMLButtonElement>("bolsa-mapas-enviar");
    const campoArquivo = pegar<HTMLInputElement>("bolsa-mapas-arquivo");
    const aviso = pegar("bolsa-mapas-aviso");
    const explicacao = pegar("bolsa-mapas-explicacao");
    const lista = pegar("bolsa-mapas-lista");
    const campoBusca = pegar<HTMLInputElement>("bolsa-mapas-busca");
    const botaoMover = pegar<HTMLButtonElement>("bolsa-mapas-mover");
    const botaoConfigurar = pegar<HTMLButtonElement>("bolsa-mapas-configurar");
    const janela = pegar("mapas-tabuleiro");
    const tituloJanela = pegar("mapas-tabuleiro-titulo");
    const notaJanela = pegar("mapas-tabuleiro-nota");
    const grade = pegar("mapas-tabuleiro-grade");
    let online = false;
    let mapaDaJanela: RegistroDeMapa | null = null; // o mapa cuja configuração a janela mostra (null = o único tabuleiro do modo local)

    // ---------------------------------------------------------------
    // PASTAS, ORDEM E GRUPOS DOS MAPAS (11/12/2026, pedido do dono: "igual a fichas, tokens e notas"). Só o mestre (só ele vê a biblioteca).
    // ---------------------------------------------------------------
    const linhaOrganizar = pegar("bolsa-mapas-organizar");
    const caixaChips = pegar("bolsa-mapas-grupos-chips");
    const botaoFiltroGrupos = pegar<HTMLButtonElement>("bolsa-mapas-filtro-grupos");
    const botaoGrupoNovo = pegar<HTMLButtonElement>("bolsa-mapas-grupo-novo");
    const menuGrupos = pegar("menu-mapas-grupos");
    const filtroGrupos = new Set<number>(); // os grupos marcados no filtro (vale o mapa que está em QUALQUER um deles)
    let filtroSemGrupo = false; // "Sem grupo": soma-se aos grupos marcados
    let verPastas = lerPreferencia(CHAVE_PASTAS_MAPAS) !== "0"; // a visão em pastas (o 📁 da barra liga e desliga; lembrado)
    const pastas = criarPastasDaBolsa({
        aoCriar: (_tipo, nome, pai) => opcoes.aoCriarPasta(nome, pai),
        aoRenomear: (pasta, nome) => opcoes.aoRenomearPasta(pasta, nome),
        aoMoverPasta: (pasta, pai) => opcoes.aoMoverPasta(pasta, pai),
        aoExcluir: (pasta) => opcoes.aoExcluirPasta(pasta),
        aoMoverItens: () => undefined, // (nesta instância só há mapas: vão por `aoMoverMapas`)
        aoMoverMapas: (ids, pasta) => moverParaPasta(ids, pasta),
        aoCompartilhar: () => undefined, // (pastas de mapas não se compartilham)
        visaoLigada: () => verPastas,
        aoAlternarVisao: () => {
            verPastas = !verPastas;
            guardarPreferencia(CHAVE_PASTAS_MAPAS, verPastas ? "1" : "0");
            atualizar(online);
        },
        ehMestre: () => estado.mestre,
        aoMudarPasta: () => atualizar(online),
        quantasNotasNaPasta: () => 0,
    });
    const barraPastas = pastas.barra("mapas");
    pegar("bolsa-gerenciar").before(barraPastas); // (começa no RODAPÉ da bolsinha, como as outras; na bolsona o ui/bolsa.ts a leva para cima dos filtros)
    /** Só os mapas que MUDAM de pasta vão ao servidor. */
    function moverParaPasta(ids: string[], pasta: number | null): void {
        const mudam = ids.filter((id) => {
            const m = estado.mapas.find((x) => x.id === id);
            return m !== undefined && (m.pasta ?? null) !== pasta;
        });
        if (mudam.length > 0) opcoes.aoOrganizar(mudam, { pasta });
    }

    // A ORDEM da lista (lembrada no navegador). A biblioteca vem na ordem de ENVIO (o mais antigo primeiro).
    type OrdemDosMapas = "recentes" | "antigos" | "nome" | "grupo";
    const ORDENS: [OrdemDosMapas, string][] = [
        ["antigos", "Menos recentes"], // o PADRÃO (a ordem de sempre da aba)
        ["recentes", "Mais recentes"],
        ["nome", "Nome (A–Z)"],
        ["grupo", "Por grupo"],
    ];
    const seletorOrdem = pegar<HTMLSelectElement>("bolsa-mapas-ordem");
    seletorOrdem.replaceChildren(...ORDENS.map(([valor, texto]) => new Option(texto, valor)));
    const ordemGuardada = lerPreferencia(CHAVE_ORDEM_MAPAS);
    let ordem: OrdemDosMapas = ORDENS.some(([o]) => o === ordemGuardada) ? (ordemGuardada as OrdemDosMapas) : "antigos";
    seletorOrdem.value = ordem;
    seletorOrdem.addEventListener("change", () => {
        ordem = seletorOrdem.value as OrdemDosMapas;
        guardarPreferencia(CHAVE_ORDEM_MAPAS, ordem);
        atualizar(online);
    });
    const gruposDoMapa = (m: RegistroDeMapa): Grupo[] => (m.grupos ?? []).map((g) => estado.grupos.find((x) => x.id === g)).filter((g): g is Grupo => g !== undefined);
    function emOrdem(lista: readonly RegistroDeMapa[]): RegistroDeMapa[] {
        const comparar = new Intl.Collator("pt-BR", { sensitivity: "base", numeric: true }).compare;
        const copia = [...lista];
        if (ordem === "recentes") return copia.reverse();
        if (ordem === "nome") return copia.sort((a, b) => comparar(a.nome, b.nome));
        if (ordem === "grupo") return copia.sort((a, b) => comparar(gruposDoMapa(a)[0]?.nome ?? "\uffff", gruposDoMapa(b)[0]?.nome ?? "\uffff")); // (sem grupo: no fim)
        return copia;
    }
    /** Passa pelo filtro de GRUPOS? (qualquer grupo marcado, ou "Sem grupo"; nada marcado = todos) */
    function passaNoFiltro(m: RegistroDeMapa): boolean {
        const existentes = new Set(estado.grupos.map((g) => g.id));
        for (const id of [...filtroGrupos]) if (!existentes.has(id)) filtroGrupos.delete(id); // (um grupo excluído sai do filtro)
        if (filtroGrupos.size === 0 && !filtroSemGrupo) return true;
        const grupos = (m.grupos ?? []).filter((g) => existentes.has(g));
        return grupos.some((g) => filtroGrupos.has(g)) || (filtroSemGrupo && grupos.length === 0);
    }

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
        texto.textContent = nome; // (texto da mesa: textContent, nunca HTML)
        b.append(ponto, texto);
        b.addEventListener("click", aoClicar);
        return b;
    }
    function alternarFiltro(id: number): void {
        if (filtroGrupos.has(id)) filtroGrupos.delete(id);
        else filtroGrupos.add(id);
        atualizar(online);
    }
    function desenharChips(): void {
        botaoGrupoNovo.disabled = estado.grupos.length >= MAX_GRUPOS;
        const ligados = filtroGrupos.size + (filtroSemGrupo ? 1 : 0);
        botaoFiltroGrupos.textContent = ligados > 0 ? `Grupos (${ligados}) ▾` : "Grupos ▾";
        botaoFiltroGrupos.setAttribute("aria-pressed", String(ligados > 0));
        const chips = estado.grupos.map((grupo) => {
            const c = chip(grupo.nome, corCss(grupo.cor), filtroGrupos.has(grupo.id), `Grupo "${grupo.nome}": clique para filtrar (botão direito ou duplo clique: editar)`, () => alternarFiltro(grupo.id));
            c.addEventListener("contextmenu", (e) => {
                e.preventDefault();
                opcoes.aoEditarGrupo(grupo);
            });
            c.addEventListener("dblclick", () => opcoes.aoEditarGrupo(grupo));
            return c;
        });
        const semGrupo = chip("Sem grupo", "#8a8a99", filtroSemGrupo, "Sem grupo: mostra só os mapas que não estão em nenhum grupo (soma-se aos grupos marcados)", () => {
            filtroSemGrupo = !filtroSemGrupo;
            atualizar(online);
        });
        semGrupo.classList.add("sem-grupo");
        caixaChips.replaceChildren(...chips, semGrupo);
    }
    botaoGrupoNovo.addEventListener("click", () => opcoes.aoCriarGrupo());

    /** Uma linha de um menu de grupos: a marca (✓ ou +), o pontinho da cor (opcional) e o texto. */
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
    let menuDeGruposDe: { mapa: string | null; x: number; y: number } | null = null; // o menu aberto: o filtro (mapa null) ou os grupos de um mapa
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
        menuDeGruposDe = { mapa: null, x, y };
        const linhas = estado.grupos.map((g) => linhaDoMenu(filtroGrupos.has(g.id) ? "✓" : "", g.cor, g.nome, () => alternarFiltro(g.id)));
        const semGrupo = linhaDoMenu(filtroSemGrupo ? "✓" : "", null, "Sem grupo", () => {
            filtroSemGrupo = !filtroSemGrupo;
            atualizar(online);
        });
        const todos = linhaDoMenu("", null, "Mostrar todos", () => {
            filtroGrupos.clear();
            filtroSemGrupo = false;
            fecharMenuDeGrupos();
            atualizar(online);
        });
        const novo = linhaDoMenu("+", null, "Novo grupo…", () => {
            fecharMenuDeGrupos();
            opcoes.aoCriarGrupo();
        });
        menuGrupos.replaceChildren(semGrupo, ...linhas, document.createElement("hr"), todos, document.createElement("hr"), novo);
        posicionarMenuDeGrupos(x, y);
    }
    botaoFiltroGrupos.addEventListener("click", (e) => {
        e.stopPropagation();
        if (!menuGrupos.hidden) return fecharMenuDeGrupos(); // (clicar de novo fecha)
        const r = botaoFiltroGrupos.getBoundingClientRect();
        abrirFiltroDeGrupos(r.left, r.bottom + 2);
    });
    /** Os GRUPOS DE UM MAPA: ✓ = está no grupo; clicar põe ou tira (vale quando o servidor confirmar: o menu se refaz sozinho). */
    function abrirGruposDoMapa(id: string, x: number, y: number): void {
        const mapa = estado.mapas.find((m) => m.id === id);
        if (!mapa) return fecharMenuDeGrupos();
        menuDeGruposDe = { mapa: id, x, y };
        const atuais = mapa.grupos ?? [];
        const linhas = estado.grupos.map((g) => {
            const dentro = atuais.includes(g.id);
            return linhaDoMenu(dentro ? "✓" : "", g.cor, g.nome, () => opcoes.aoOrganizar([id], { grupos: dentro ? atuais.filter((x) => x !== g.id) : [...atuais, g.id] }));
        });
        const novo = linhaDoMenu("+", null, "Novo grupo…", () => {
            fecharMenuDeGrupos();
            opcoes.aoCriarGrupo();
        });
        menuGrupos.replaceChildren(...linhas, ...(linhas.length > 0 ? [document.createElement("hr")] : []), novo);
        posicionarMenuDeGrupos(x, y);
    }
    function refazerMenuDeGrupos(): void {
        if (!menuDeGruposDe || menuGrupos.hidden) return;
        const { mapa, x, y } = menuDeGruposDe;
        if (mapa === null) abrirFiltroDeGrupos(x, y);
        else abrirGruposDoMapa(mapa, x, y);
    }
    document.addEventListener("pointerdown", (e) => {
        if (!menuGrupos.hidden && !menuGrupos.contains(e.target as Node) && e.target !== botaoFiltroGrupos) fecharMenuDeGrupos();
    }, true);
    window.addEventListener("resize", fecharMenuDeGrupos);

    // O BOTÃO DIREITO num mapa: o mesmo visual do menu das pastas (.menu-pasta).
    let menuDoMapa: HTMLElement | null = null;
    function fecharMenuDoMapa(): void {
        menuDoMapa?.remove();
        menuDoMapa = null;
        document.removeEventListener("pointerdown", fecharMenuDoMapaFora, true);
    }
    function fecharMenuDoMapaFora(e: PointerEvent): void {
        if (menuDoMapa && !menuDoMapa.contains(e.target as Node)) fecharMenuDoMapa();
    }
    document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        if (menuDoMapa) fecharMenuDoMapa();
        if (!menuGrupos.hidden) fecharMenuDeGrupos();
    });
    function abrirMenuDoMapa(mapa: RegistroDeMapa, cartao: HTMLElement, x: number, y: number): void {
        fecharMenuDoMapa();
        fecharMenuDeGrupos();
        const menu = document.createElement("div");
        menu.className = "menu-pasta";
        menu.setAttribute("role", "menu");
        const item = (texto: string, acao: () => void): HTMLButtonElement => {
            const b = document.createElement("button");
            b.type = "button";
            b.setAttribute("role", "menuitem");
            b.textContent = texto;
            b.addEventListener("click", () => {
                fecharMenuDoMapa();
                acao();
            });
            return b;
        };
        if (estado.mapaId !== mapa.id) menu.append(item("Usar", () => opcoes.aoUsar(mapa)));
        menu.append(item("Configurar o tabuleiro", () => abrirJanela(mapa)));
        const quem = cartao.querySelector<HTMLElement>(".bolsa-mapa-quem");
        if (quem) menu.append(item("Quem vê…", () => abrirMenuQuemVe(mapa, quem)));
        menu.append(item("Grupos…", () => abrirGruposDoMapa(mapa.id, x, y)));
        const pastaDoMapa = mapa.pasta != null && estado.pastas.some((p) => p.id === mapa.pasta && p.tipo === "mapas") ? mapa.pasta : null;
        if (pastaDoMapa !== null) menu.append(item("Tirar desta pasta (subir um nível)", () => moverParaPasta([mapa.id], caminhoDaPasta(pastaDoMapa).at(-2)?.id ?? null)));
        menu.append(item("Excluir", () => opcoes.aoExcluir(mapa)));
        document.body.append(menu);
        const caixa = menu.getBoundingClientRect();
        menu.style.left = `${Math.max(4, Math.min(x, window.innerWidth - caixa.width - 4))}px`;
        menu.style.top = `${Math.max(4, Math.min(y, window.innerHeight - caixa.height - 4))}px`;
        menuDoMapa = menu;
        document.addEventListener("pointerdown", fecharMenuDoMapaFora, true);
    }

    // ---------------------------------------------------------------
    // A JANELA DO TABULEIRO (colunas, linhas, mapa de fundo, grade), FORA da caixa do chat: abre pelo ⚙ de cada mapa (pedido do dono, 17/11/2026). As configurações valem para o mapa em
    // que o mestre ESTÁ; para outro mapa os controles ficam travados e a nota diz para usar o mapa primeiro.
    // ---------------------------------------------------------------
    function atualizarJanela(): void {
        const outroMapa = online && mapaDaJanela !== null && estado.mapaId !== mapaDaJanela.id;
        tituloJanela.textContent = mapaDaJanela ? `Tabuleiro: ${mapaDaJanela.nome}` : "Tabuleiro"; // (o nome vem de fora: textContent)
        notaJanela.hidden = !outroMapa;
        grade.toggleAttribute("inert", outroMapa);
        grade.classList.toggle("travada", outroMapa);
    }
    function abrirJanela(mapa: RegistroDeMapa | null): void {
        mapaDaJanela = mapa;
        janela.hidden = false;
        atualizarJanela();
    }
    function fecharJanela(): void {
        janela.hidden = true;
    }
    pegar("mapas-tabuleiro-fechar").addEventListener("click", fecharJanela);
    pegar("mapas-tabuleiro-ok").addEventListener("click", fecharJanela); // (o OK no pé da janela)
    document.addEventListener("keydown", (e) => {
        // (Esc dentro de um campo da janela só sai do campo, como sempre; fora dele fecha a janela.)
        if (e.key === "Escape" && !janela.hidden && !(e.target instanceof HTMLInputElement)) fecharJanela();
    });
    botaoConfigurar.addEventListener("click", () => (janela.hidden ? abrirJanela(null) : fecharJanela()));
    botaoMover.addEventListener("click", () => opcoes.aoMoverJogadores());

    botaoEnviar.title = `Enviar uma imagem (PNG, JPEG ou WebP, até ${MAX_BYTES_MAPA / 1048576} MB) para a biblioteca e usá-la como o mapa de todos`;
    botaoEnviar.addEventListener("click", () => campoArquivo.click());
    campoArquivo.addEventListener("change", () => {
        const arquivo = campoArquivo.files?.[0];
        campoArquivo.value = ""; // (escolher o mesmo arquivo de novo também dispara)
        if (arquivo) opcoes.aoEnviar(arquivo);
    });

    function mostrarAviso(texto: string, ehErro = false): void {
        aviso.textContent = texto;
        if (ehErro) aviso.dataset.erro = "";
        else delete aviso.dataset.erro;
    }

    /** O menu flutuante de QUEM VÊ um mapa: "Mestre" (sempre, travada), "Todos os jogadores" e uma caixa por jogador conhecido. Cada marcação vale na hora. */
    let menuQuem: HTMLElement | null = null;
    function fecharMenuQuem(): void {
        menuQuem?.remove();
        menuQuem = null;
        document.removeEventListener("pointerdown", fecharAoApertarFora, true);
    }
    function fecharAoApertarFora(e: PointerEvent): void {
        if (menuQuem && !menuQuem.contains(e.target as Node) && !(e.target as HTMLElement).closest(".bolsa-mapa-quem")) fecharMenuQuem();
    }
    function abrirMenuQuemVe(mapa: RegistroDeMapa, botao: HTMLElement): void {
        const reabrir = menuQuem !== null;
        fecharMenuQuem();
        if (reabrir && botao.getAttribute("aria-expanded") === "true") {
            botao.setAttribute("aria-expanded", "false");
            return;
        }
        botao.setAttribute("aria-expanded", "true");
        let todos = mapa.quemVe?.todos ?? true;
        let usuarios = [...(mapa.quemVe?.usuarios ?? [])];
        const menu = document.createElement("div");
        menu.className = "status-menu-grupos"; // (o mesmo visual do menu de grupos e de "Quem vê" dos status)
        menu.setAttribute("role", "menu");
        const linha = (texto: string, ligado: boolean, travada: boolean, aoMudar: (v: boolean) => void): HTMLElement => {
            const rotulo = document.createElement("label");
            const campo = document.createElement("input");
            campo.type = "checkbox";
            campo.checked = ligado;
            campo.disabled = travada;
            campo.addEventListener("change", () => {
                aoMudar(campo.checked);
                opcoes.aoMudarQuemVe(mapa, todos, usuarios);
                desenhar();
            });
            const nome = document.createElement("span");
            nome.textContent = texto; // (o nome do jogador vem de fora: textContent)
            rotulo.append(campo, nome);
            return rotulo;
        };
        const desenhar = (): void => {
            const conhecidos = opcoes.jogadoresConhecidos();
            const linhas = [
                linha("Mestre", true, true, () => undefined),
                linha("Todos os jogadores", todos, false, (v) => (todos = v)),
                ...conhecidos.map((j) => linha(j.nome, todos || usuarios.includes(j.usuario), todos, (v) => (usuarios = v ? [...usuarios, j.usuario] : usuarios.filter((u) => u !== j.usuario)))),
            ];
            if (conhecidos.length === 0) {
                const vazio = document.createElement("p");
                vazio.className = "status-menu-vazio";
                vazio.textContent = "Nenhum jogador conhecido ainda: eles aparecem aqui depois de entrar na mesa.";
                linhas.push(vazio);
            }
            menu.replaceChildren(...linhas);
        };
        desenhar();
        document.body.append(menu);
        const r = botao.getBoundingClientRect();
        const caixa = menu.getBoundingClientRect();
        menu.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - caixa.width - 4))}px`;
        menu.style.top = `${r.bottom + caixa.height + 8 > window.innerHeight ? Math.max(4, r.top - caixa.height - 4) : r.bottom + 4}px`;
        menuQuem = menu;
        document.addEventListener("pointerdown", fecharAoApertarFora, true);
    }

    /** O selo "Atual" (o mapa que está à vista agora). */
    function seloAtual(): HTMLElement {
        const selo = document.createElement("span");
        selo.className = "bolsa-mapa-selo";
        selo.textContent = "Atual";
        return selo;
    }

    /** O MAPA DE EXEMPLO do modo de teste (5º ajuste de 06/12/2026, pedido do dono: "o mapa que temos no site para testes em aba mapas"). Sem servidor não há biblioteca:
     *  o cartão mostra o mapa que está na mesa (MAPA_INICIAL, de public/), no mesmo formato dos cartões online, com o selo "Atual" e o ⚙ do tabuleiro. */
    function criarCartaoDeTeste(url: string): HTMLLIElement {
        const item = document.createElement("li");
        item.className = "bolsa-mapa atual bolsa-mapa-teste";
        const miniatura = document.createElement("img");
        miniatura.className = "bolsa-mapa-miniatura";
        miniatura.alt = "";
        miniatura.decoding = "async";
        miniatura.draggable = false;
        miniatura.src = url; // (a imagem do próprio site: não precisa de miniatura gerada)
        const capa = document.createElement("div");
        capa.className = "bolsa-mapa-capa";
        capa.append(miniatura, seloAtual());
        const nome = document.createElement("span");
        nome.className = "bolsa-mapa-nome";
        nome.textContent = "Caverna (mapa de exemplo)";
        const info = document.createElement("span");
        info.className = "bolsa-mapa-info";
        info.textContent = "Modo de teste";
        // (o tamanho em pixels aparece quando a imagem chega)
        miniatura.addEventListener("load", () => (info.textContent = `${miniatura.naturalWidth}×${miniatura.naturalHeight} px · modo de teste`), { once: true });
        const acoes = document.createElement("div");
        acoes.className = "bolsa-mapa-acoes";
        const configurar = document.createElement("button");
        configurar.type = "button";
        configurar.className = "bolsa-mapa-config";
        configurar.textContent = "⚙";
        configurar.title = "Configurar o tabuleiro (colunas, linhas, mapa de fundo, grade)";
        configurar.setAttribute("aria-label", "Configurar o tabuleiro");
        configurar.addEventListener("click", () => abrirJanela(null));
        acoes.append(configurar);
        item.append(capa, nome, info, acoes);
        return item;
    }

    function criarLinha(mapa: RegistroDeMapa, ehMestre: boolean): HTMLLIElement {
        const atual = estado.mapaId === mapa.id;
        const item = document.createElement("li");
        item.className = "bolsa-mapa" + (atual ? " atual" : "");
        item.dataset.id = mapa.id;

        if (ehMestre) {
            // A MINIATURA (só o mestre): só o mapa, sem ícones nem nada por cima. Antes de ficar pronta, a caixa já tem o tamanho certo (a proporção da imagem).
            const miniatura = document.createElement("img");
            miniatura.className = "bolsa-mapa-miniatura";
            miniatura.alt = ""; // (decorativa: o nome do mapa já está logo abaixo)
            miniatura.decoding = "async";
            miniatura.draggable = false;
            miniatura.style.aspectRatio = `${mapa.largura} / ${mapa.altura}`;
            pedirMiniatura(mapa.id, miniatura);
            // A CAPA (06/12/2026): a miniatura numa moldura própria; o selo "Atual" fica POR CIMA dela, no canto (para quem não vê miniatura, ele continua na linha dos botões).
            const capa = document.createElement("div");
            capa.className = "bolsa-mapa-capa";
            capa.append(miniatura);
            if (atual) capa.append(seloAtual());
            item.append(capa);
        }

        const nome = document.createElement("span");
        nome.className = "bolsa-mapa-nome";
        nome.textContent = mapa.nome;
        const grupos = ehMestre ? gruposDoMapa(mapa) : [];
        nome.title = grupos.length > 0 ? `${mapa.nome} [${grupos.map((g) => g.nome).join(", ")}]` : mapa.nome;
        if (grupos.length > 0) {
            // Os GRUPOS do mapa: as bolinhas coloridas dos tokens, fichas e notas (no máximo 3; os nomes na dica do mouse).
            const bolinhas = document.createElement("span");
            bolinhas.className = "item-grupos";
            bolinhas.setAttribute("aria-hidden", "true");
            for (const g of grupos.slice(0, 3)) {
                const ponto = document.createElement("i");
                ponto.style.setProperty("--cor-grupo", corCss(g.cor));
                bolinhas.append(ponto);
            }
            nome.append(bolinhas);
        }
        if (ehMestre) {
            item.addEventListener("contextmenu", (e) => {
                e.preventDefault();
                abrirMenuDoMapa(mapa, item, e.clientX, e.clientY);
            });
            pastas.ligarArrastoDoItem(item, "mapas", () => [mapa.id]); // (arrastar o cartão até uma pasta, ou até o caminho, o põe lá)
        }
        const info = document.createElement("span");
        info.className = "bolsa-mapa-info";
        info.textContent = `${mapa.largura}×${mapa.altura} px · ${formatarMB(mapa.bytes)}`;
        if (Math.max(mapa.largura, mapa.altura) > LADO_MAPA_RECOMENDADO) {
            // Mapa muito grande: muitos computadores o reduzem e ele pesa no desempenho. O mestre é aconselhado a excluí-lo (só um conselho).
            info.textContent += " · ⚠ grande demais";
            info.title = `Mapa grande demais (acima de ${LADO_MAPA_RECOMENDADO} px): recomendamos excluí-lo para não prejudicar o desempenho. Muitas placas de vídeo o reduzem.`;
            item.classList.add("grande-demais");
        }

        const acoes = document.createElement("div");
        acoes.className = "bolsa-mapa-acoes";
        if (atual) {
            if (!ehMestre) acoes.append(seloAtual());
        } else if (ehMestre) {
            const usar = document.createElement("button");
            usar.type = "button";
            usar.className = "bolsa-mapa-usar";
            usar.textContent = "Usar";
            usar.title = `Ir para "${mapa.nome}" (os jogadores continuam onde estão, até você clicar em "Mover jogadores")`;
            usar.addEventListener("click", () => opcoes.aoUsar(mapa));
            acoes.append(usar);
        }
        if (ehMestre) {
            // QUEM VÊ este mapa (um menu suspenso com caixas, como o dos status): todos os jogadores, jogadores específicos ou só o mestre.
            const q = mapa.quemVe ?? { todos: true, usuarios: [] };
            const quem = document.createElement("button");
            quem.type = "button";
            quem.className = "bolsa-mapa-quem";
            quem.title = "Quem vê este mapa (o mestre sempre vê)";
            quem.setAttribute("aria-haspopup", "menu");
            quem.textContent = q.todos ? "Todos ▾" : q.usuarios.length === 0 ? "Só o mestre ▾" : `${q.usuarios.length} jogador${q.usuarios.length === 1 ? "" : "es"} ▾`;
            quem.addEventListener("click", () => abrirMenuQuemVe(mapa, quem));
            acoes.append(quem);
        }
        if (ehMestre) {
            const configurar = document.createElement("button");
            configurar.type = "button";
            configurar.className = "bolsa-mapa-config";
            configurar.textContent = "⚙";
            configurar.title = `Configurar o tabuleiro de "${mapa.nome}" (colunas, linhas, mapa de fundo, grade)`;
            configurar.setAttribute("aria-label", `Configurar o tabuleiro do mapa ${mapa.nome}`);
            configurar.addEventListener("click", () => abrirJanela(mapa));
            acoes.append(configurar);
        }
        if (ehMestre) {
            const excluir = document.createElement("button");
            excluir.type = "button";
            excluir.className = "bolsa-mapa-excluir";
            excluir.textContent = "✕";
            excluir.title = `Excluir "${mapa.nome}" da biblioteca`;
            excluir.setAttribute("aria-label", `Excluir o mapa ${mapa.nome}`);
            excluir.addEventListener("click", () => opcoes.aoExcluir(mapa));
            acoes.append(excluir);
        }
        // O layout é EMPILHADO (cabe na coluna estreita): o nome em cima; embaixo dele o tamanho, bem pequeno e apagado; depois "jogadores aqui" (se há jogadores neste mapa); e por último o menu e os botões.
        const aqui = opcoes.jogadoresNoMapa(mapa.id);
        item.append(nome, info);
        if (aqui.length > 0) {
            const aviso = document.createElement("span");
            aviso.className = "bolsa-mapa-aqui";
            const sem = aqui.filter((j) => j.semPermissao).length;
            // O TOTAL ao lado do aviso e, entre eles, quantos NÃO têm permissão de ver este mapa (o tabuleiro deles fica vazio).
            aviso.textContent = `(jogadores aqui: ${aqui.length}${sem > 0 ? ` · ${sem} sem permissão` : ""})`;
            aviso.classList.toggle("com-problema", sem > 0);
            aviso.title = `Jogadores neste mapa: ${aqui.map((j) => j.nome + (j.semPermissao ? " (sem permissão para ver)" : "")).join(", ")}`; // (os nomes vêm de fora: textContent / title)
            item.append(aviso);
        }
        item.append(acoes);
        return item;
    }

    /** Sem acento nem maiúsculas: a pesquisa acha "Caverna" digitando "caverna" ou "cáverna". */
    const normalizar = (texto: string): string => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    campoBusca.addEventListener("input", () => atualizar(online));

    function atualizar(estaOnline: boolean): void {
        online = estaOnline;
        const ehMestre = online && estado.mestre;
        botaoEnviar.hidden = !ehMestre;
        botaoMover.hidden = !ehMestre;
        botaoConfigurar.hidden = online; // (online, a configuração abre pelo ⚙ de cada mapa; sem servidor há um tabuleiro só)
        if (mapaDaJanela !== null && !estado.mapas.some((m) => m.id === mapaDaJanela?.id)) fecharJanela(); // (o mapa foi apagado)
        atualizarJanela();
        // (sem servidor, a lista só aparece no MODO DE TESTE, com o mapa de exemplo: `opcoes.mapaDeTeste`)
        const mapaDeTeste = !online && estado.mestre ? (opcoes.mapaDeTeste?.() ?? null) : null;
        lista.hidden = !online && !mapaDeTeste;
        campoBusca.hidden = !online || estado.mapas.length === 0; // (a pesquisa só faz sentido com mapas na biblioteca)
        explicacao.hidden = false;
        if (!online) {
            explicacao.textContent = 'Os mapas compartilhados ficam no servidor: abra o jogo no modo online (?online) para enviar mapas e escolher o de todos. Neste modo, "Escolher mapa" (na janela do tabuleiro) troca o mapa só nesta aba.';
            lista.replaceChildren(...(mapaDeTeste ? [criarCartaoDeTeste(mapaDeTeste)] : []));
            return;
        }
        const busca = normalizar(campoBusca.value.trim());
        const visiveis = emOrdem(estado.mapas.filter((m) => (busca === "" || normalizar(m.nome).includes(busca)) && (!ehMestre || passaNoFiltro(m))));
        // PASTAS (só o mestre, sem pesquisa): a barra (o 📁 sempre; o caminho e o "+ Pasta" com a visão ligada), os ladrilhos e só os mapas da pasta aberta.
        linhaOrganizar.hidden = !ehMestre || estado.mapas.length === 0;
        barraPastas.hidden = !ehMestre || busca !== "";
        if (!barraPastas.hidden) pastas.atualizarBarra("mapas");
        const comPastas = ehMestre && verPastas && busca === "";
        const naPasta = comPastas ? pastas.filtrar("mapas", visiveis) : visiveis;
        const ladrilhos = comPastas ? pastas.ladrilhos("mapas", "li") : [];
        if (estado.mapas.length === 0) explicacao.textContent = ehMestre ? 'Nenhum mapa ainda. Use "+ Enviar mapa".' : "Nenhum mapa na biblioteca ainda.";
        else if (visiveis.length === 0) explicacao.textContent = busca !== "" ? `Nenhum mapa encontrado para "${campoBusca.value.trim()}".` : "Nenhum mapa com esse filtro."; // (o texto vem de quem digitou: textContent)
        else if (naPasta.length === 0) explicacao.textContent = "Nenhum mapa nesta pasta.";
        else explicacao.hidden = true;
        for (const id of [...miniaturas.keys()]) if (!estado.mapas.some((m) => m.id === id)) esquecerMiniatura(id); // (mapas apagados)
        lista.replaceChildren(...ladrilhos, ...naPasta.map((m) => criarLinha(m, ehMestre)));
        if (ehMestre) desenharChips();
        refazerMenuDeGrupos();
        if (!ehMestre) {
            fecharMenuDoMapa();
            fecharMenuDeGrupos();
        }
    }

    atualizar(false);
    return { atualizar, mostrarAviso };
}
