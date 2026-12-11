// =====================================================================
// O ACESSO RÁPIDO (06/12/2026, pedidos do dono): uma BARRA DE HABILIDADES no pé do mapa, como a dos jogos de ação, com MAX_ACESSO_RAPIDO (9) ESPAÇOS numerados.
// Cada espaço guarda uma rolagem de ficha. Para pôr uma rolagem: CLIQUE DIREITO nela na ficha, "Adicionar ao acesso rápido" (vai para o 1º espaço vazio).
//   - clique no espaço, ou a TECLA do número (1 a 9) = rolagem LIVRE;  Shift + clique, ou Shift + número = rolagem de MESTRE;
//   - clique direito no espaço = o menu de rolagem (de mestre ou livre), "Tirar do acesso rápido" e a COR e o ÍCONE do espaço;
//   - ARRASTAR um espaço até outro troca os dois de lugar (o número e a tecla vão junto com o lugar, não com a rolagem).
// O botão da SETA, na ponta esquerda, OCULTA a barra (sobra só ele), como as gavetas da pilha; a escolha fica no navegador. Oculta, as teclas 1 a 9 continuam rolando.
// Os espaços são FIXOS: tirar uma rolagem deixa o espaço vazio (as outras não mudam de número, e a tecla de cada uma continua a mesma).
// A COR é qualquer uma (as amostras da PALETA_DE_CORES ou o seletor livre, desde 10/12/2026), todas com a mesma transparência (ALFA_COR_ACESSO_RAPIDO); o ÍCONE é um dos ícones dos PINGS, na cor do ping, no canto de cima à direita.
//
// Cada item guarda ONDE a rolagem está (ficha, página, posição) e o NOME dela: ao rolar, o servidor confere o nome (e acha a rolagem pelo nome, se a ficha foi editada e
// ela mudou de lugar). A barra fica no NAVEGADOR, uma por conta (`CHAVE_ACESSO_RAPIDO` + o usuário), e é conferida ao ler (o que vem do armazenamento não é confiável).
// Um item cuja ficha esta pessoa não tem (apagada, ou não compartilhada) fica guardado, mas o espaço aparece vazio.
// =====================================================================

import {
    ALFA_COR_ACESSO_RAPIDO,
    CHAVE_ACESSO_RAPIDO,
    CHAVE_ACESSO_RAPIDO_OCULTO,
    DADOS_DAS_FORMAS_DE_PING,
    FORMAS_ESPECIAIS_DE_PING,
    MAX_ACESSO_RAPIDO,
    MAX_CARACTERES_NOME_ROLAGEM,
} from "../config";
import { abrirMenuDeRolagem } from "./menuRolagem";
import { coresDoMenu } from "./seletorDeCor";
import { guardarPreferencia, lerPreferencia } from "./preferencias";

/** Um dos ícones dos pings (o nome da forma: "alvo", "perigo"...). */
type IconeDoEspaco = (typeof FORMAS_ESPECIAIS_DE_PING)[number];

/** Uma rolagem no acesso rápido. */
export interface ItemDoAcessoRapido {
    ficha: number;
    aba: number;
    indice: number;
    nome: string;
    token: number | null; // o token da ficha quando a rolagem foi adicionada (o ícone no chat e a imagem do espaço); o servidor só aceita se o token ainda tem essa ficha
    cor?: number | null; // 0xRRGGBB, qualquer cor (null/ausente = o cinza padrão)
    icone?: IconeDoEspaco | null; // um dos ícones dos pings (null/ausente = sem ícone)
    cartao?: boolean; // é um CARTÃO da ficha, e não uma rolagem (08/12/2026): usar = mandar o cartão ao chat (achado pelo NOME na versão atual da ficha)
}

export interface OpcoesAcessoRapido {
    /**
     * O usuário desta pessoa: cada conta tem a sua barra, GUARDADA no navegador. `null` = modo LOCAL (ou online antes de entrar): a barra vive só na MEMÓRIA e some ao
     * recarregar, como tudo no modo local (06/12/2026: guardada, ela trazia de volta rolagens de um teste antigo, já que as fichas de exemplo renascem com os mesmos números).
     */
    usuario(): string | null;
    /** O nome da ficha, se esta pessoa a tem (senão o espaço aparece vazio). */
    nomeDaFicha(id: number): string | null;
    /** A imagem do token do item (o fundo do espaço), ou null. */
    imagemDoToken(id: number | null): string | null;
    /** Rola o item (livre ou de mestre). Devolve o motivo de não rolar, ou null. */
    aoRolar(item: ItemDoAcessoRapido, secreta: boolean): string | null;
    /** Mostra um aviso curto (barra cheia, erro ao rolar). */
    avisar(texto: string): void;
}

export interface AcessoRapido {
    /** Esta rolagem (ficha, página e nome) já está na barra? */
    tem(ficha: number, aba: number, nome: string, cartao?: boolean): boolean;
    /** Põe a rolagem no 1º espaço vazio (ou avisa que a barra está cheia). */
    adicionar(item: ItemDoAcessoRapido): void;
    /** Tira a rolagem da barra (o espaço fica vazio). */
    tirar(ficha: number, aba: number, nome: string, cartao?: boolean): void;
    /** Rola o espaço `numero` (1 a 9; a TECLA do número). */
    rolarEspaco(numero: number, secreta: boolean): void;
    /** Relê a barra (o usuário pode ter mudado) e redesenha (as fichas visíveis mudaram). */
    atualizar(): void;
}

type Espaco = ItemDoAcessoRapido | null;

/** O tipo do dado arrastado (só os espaços desta barra o entendem: arrastar outra coisa por cima não faz nada). */
const TIPO_ARRASTO = "application/x-tabuleirinho-acesso-rapido";

const mesmo = (a: Espaco, ficha: number, aba: number, nome: string, cartao = false): boolean => !!a && a.ficha === ficha && a.aba === aba && a.nome === nome && !!a.cartao === cartao;
const eInteiro = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);
const eIcone = (v: unknown): v is IconeDoEspaco => typeof v === "string" && (FORMAS_ESPECIAIS_DE_PING as readonly string[]).includes(v);

/** A cor (0xRRGGBB) em CSS: com a transparência do acesso rápido, ou opaca (`alfa` = 1, a cor do ícone). */
function corCss(cor: number, alfa: number): string {
    return `rgba(${(cor >> 16) & 255}, ${(cor >> 8) & 255}, ${cor & 255}, ${alfa})`;
}

/** Confere a barra lida do navegador: sempre MAX_ACESSO_RAPIDO espaços, cada um um item válido ou vazio (cor e ícone fora da lista viram "nenhum"). */
function limparEspacos(bruto: unknown): Espaco[] {
    const espacos: Espaco[] = Array.from({ length: MAX_ACESSO_RAPIDO }, () => null);
    if (!Array.isArray(bruto)) return espacos;
    for (let n = 0; n < MAX_ACESSO_RAPIDO; n++) {
        const b: unknown = bruto[n];
        if (typeof b !== "object" || b === null) continue;
        const i = b as Record<string, unknown>;
        if (!eInteiro(i.ficha) || !eInteiro(i.aba) || !eInteiro(i.indice) || typeof i.nome !== "string" || i.nome.length > MAX_CARACTERES_NOME_ROLAGEM) continue;
        espacos[n] = {
            ficha: i.ficha,
            aba: i.aba,
            indice: i.indice,
            nome: i.nome,
            token: eInteiro(i.token) ? i.token : null,
            cor: eInteiro(i.cor) && i.cor >= 0 && i.cor <= 0xffffff ? i.cor : null, // (qualquer cor desde 10/12/2026: a paleta ou o seletor livre)
            icone: eIcone(i.icone) ? i.icone : null,
            ...(i.cartao === true && { cartao: true }),
        };
    }
    return espacos;
}

/** O ícone de um ping como um <span> (máscara com o SVG, pintada na cor do ping), para o espaço e para as amostras do menu. */
function spanDoIcone(icone: IconeDoEspaco, classe: string): HTMLSpanElement {
    const span = document.createElement("span");
    span.className = classe;
    span.setAttribute("aria-hidden", "true");
    span.style.setProperty("--icone-url", `url("/images/svgs/pings/${DADOS_DAS_FORMAS_DE_PING[icone].arquivo}.svg")`);
    span.style.setProperty("--icone-cor", corCss(DADOS_DAS_FORMAS_DE_PING[icone].cor, 1));
    return span;
}

export function criarAcessoRapido(opcoes: OpcoesAcessoRapido): AcessoRapido {
    const caixa = document.getElementById("acesso-rapido") as HTMLElement;
    const barra = document.getElementById("acesso-rapido-espacos") as HTMLElement; // (os 9 espaços)
    const botaoOcultar = document.getElementById("acesso-rapido-alternar") as HTMLButtonElement;
    let espacos: Espaco[] = limparEspacos(null);

    // OCULTAR a barra (a ABA da seta, no meio do topo da barra; aparece ao passar o mouse): a classe "recolhida" esconde os espaços e a moldura, e a aba desce até o
    // rodapé da tela, sempre à vista (src/css/estados.css); o botão ganha "recolhido" (a seta gira de ▾ para ▴).
    function mostrarOculta(oculta: boolean): void {
        caixa.classList.toggle("recolhida", oculta);
        botaoOcultar.classList.toggle("recolhido", oculta);
        botaoOcultar.setAttribute("aria-expanded", String(!oculta));
        const texto = oculta ? "Mostrar a barra de acesso rápido" : "Ocultar a barra de acesso rápido";
        botaoOcultar.title = texto;
        botaoOcultar.setAttribute("aria-label", texto);
    }
    mostrarOculta(lerPreferencia(CHAVE_ACESSO_RAPIDO_OCULTO) === "1");
    botaoOcultar.addEventListener("click", () => {
        const oculta = !caixa.classList.contains("recolhida");
        mostrarOculta(oculta);
        guardarPreferencia(CHAVE_ACESSO_RAPIDO_OCULTO, oculta ? "1" : "0");
    });

    const chave = (): string => `${CHAVE_ACESSO_RAPIDO}.${opcoes.usuario()}`;
    function ler(): void {
        if (opcoes.usuario() === null) return; // (modo local: a barra é só a da memória, que continua como está)
        try {
            espacos = limparEspacos(JSON.parse(lerPreferencia(chave()) ?? "[]"));
        } catch {
            espacos = limparEspacos(null); // (estragado: começa vazia)
        }
    }
    const guardar = (): void => {
        if (opcoes.usuario() !== null) guardarPreferencia(chave(), JSON.stringify(espacos)); // (modo local: não guarda nada)
    };

    /** O item do espaço, se a ficha dele está com esta pessoa (senão, o espaço conta como vazio na tela). */
    const visivel = (n: number): ItemDoAcessoRapido | null => {
        const item = espacos[n];
        return item && opcoes.nomeDaFicha(item.ficha) !== null ? item : null;
    };

    function rolar(item: ItemDoAcessoRapido, secreta: boolean): void {
        const erro = opcoes.aoRolar(item, secreta);
        if (erro) opcoes.avisar(erro);
    }

    /** Troca os espaços `de` e `para` de lugar (o arrasto). Um deles pode estar vazio: aí a rolagem só muda de lugar. */
    function trocar(de: number, para: number): void {
        if (de === para || !espacos[de]) return;
        [espacos[de], espacos[para]] = [espacos[para], espacos[de]];
        guardar();
        desenhar();
    }

    /** Muda a cor ou o ícone do espaço `n` (pelo menu do botão direito). */
    function personalizar(n: number, mudanca: { cor?: number | null; icone?: IconeDoEspaco | null }): void {
        const item = espacos[n];
        if (!item) return;
        espacos[n] = { ...item, ...mudanca };
        guardar();
        desenhar();
    }

    /**
     * O fim do menu do botão direito de um espaço: a linha de CORES e a grade de ÍCONES (cada uma começa com "sem"). Escolher NÃO fecha o menu (dá para trocar a cor e o
     * ícone de uma vez); a amostra escolhida fica marcada (aria-pressed).
     */
    function montarPersonalizar(n: number, item: ItemDoAcessoRapido): HTMLElement {
        const caixa = document.createElement("div");
        caixa.className = "acesso-rapido-personalizar";
        const grupo = <T>(titulo: string, valores: readonly (T | null)[], atual: T | null, montar: (botao: HTMLButtonElement, valor: T | null) => void, escolher: (valor: T | null) => void): void => {
            const rotulo = document.createElement("span");
            rotulo.className = "acesso-rapido-rotulo";
            rotulo.textContent = titulo;
            const linha = document.createElement("div");
            linha.className = "acesso-rapido-amostras";
            linha.setAttribute("role", "group");
            linha.setAttribute("aria-label", titulo);
            for (const valor of valores) {
                const botao = document.createElement("button");
                botao.type = "button";
                botao.className = "acesso-rapido-amostra";
                botao.setAttribute("aria-pressed", String(valor === atual));
                montar(botao, valor);
                botao.addEventListener("click", () => {
                    for (const outro of linha.children) outro.setAttribute("aria-pressed", String(outro === botao));
                    escolher(valor);
                });
                linha.append(botao);
            }
            caixa.append(rotulo, linha);
        };
        // A COR (10/12/2026, pedido do dono: "mais cores e paleta"): a paleta inteira + "sem cor" + "Outra cor" (o seletor livre, que vale a cada movimento: aqui é barato).
        caixa.append(
            ...coresDoMenu({
                titulo: "Cor",
                atual: item.cor ?? null,
                dicaSem: "Sem cor",
                pintarAmostra: (cor) => corCss(cor, ALFA_COR_ACESSO_RAPIDO),
                aoVivo: true,
                aoEscolher: (cor) => personalizar(n, { cor }),
            }),
        );
        grupo<IconeDoEspaco>(
            "Ícone",
            [null, ...FORMAS_ESPECIAIS_DE_PING],
            item.icone ?? null,
            (botao, icone) => {
                if (icone === null) {
                    botao.classList.add("sem");
                    botao.title = "Sem ícone";
                } else {
                    botao.append(spanDoIcone(icone, "acesso-rapido-icone-amostra"));
                    botao.title = DADOS_DAS_FORMAS_DE_PING[icone].nome;
                }
            },
            (icone) => personalizar(n, { icone }),
        );
        return caixa;
    }

    function desenhar(): void {
        barra.replaceChildren();
        for (let n = 0; n < MAX_ACESSO_RAPIDO; n++) {
            const item = visivel(n);
            // Um <div role="button"> (e não um <button>): o Firefox não deixa ARRASTAR um <button>.
            const espaco = document.createElement("div");
            espaco.setAttribute("role", "button");
            espaco.className = "acesso-rapido-espaco";
            espaco.dataset.numero = String(n + 1);
            const tecla = document.createElement("span");
            tecla.className = "acesso-rapido-tecla";
            tecla.textContent = String(n + 1);

            // Qualquer espaço (até o vazio) RECEBE um espaço arrastado: os dois trocam de lugar.
            espaco.addEventListener("dragover", (e) => {
                if (!e.dataTransfer?.types.includes(TIPO_ARRASTO)) return;
                e.preventDefault();
                e.dataTransfer.dropEffect = "move";
                espaco.classList.add("alvo-arrasto");
            });
            espaco.addEventListener("dragleave", () => espaco.classList.remove("alvo-arrasto"));
            espaco.addEventListener("drop", (e) => {
                const de = e.dataTransfer?.getData(TIPO_ARRASTO);
                if (!de) return;
                e.preventDefault();
                trocar(Number(de), n);
            });

            if (!item) {
                espaco.classList.add("vazio");
                espaco.setAttribute("aria-disabled", "true");
                espaco.title = `Espaço ${n + 1} vazio. Para pôr uma rolagem aqui: botão direito nela na ficha, "Adicionar ao acesso rápido"`;
                espaco.append(tecla);
                barra.append(espaco);
                continue;
            }
            espaco.tabIndex = 0;
            espaco.draggable = true;
            if (item.cor != null) {
                espaco.classList.add("com-cor");
                espaco.style.setProperty("--cor-espaco", corCss(item.cor, ALFA_COR_ACESSO_RAPIDO));
            }
            const imagem = opcoes.imagemDoToken(item.token);
            if (imagem) {
                const fundo = document.createElement("img");
                fundo.className = "acesso-rapido-imagem";
                fundo.src = imagem;
                fundo.alt = "";
                fundo.draggable = false;
                espaco.append(fundo);
            }
            const nome = document.createElement("span");
            nome.className = "acesso-rapido-nome";
            nome.textContent = item.nome; // (texto da ficha: só por textContent)
            espaco.append(nome, tecla);
            if (item.icone) espaco.append(spanDoIcone(item.icone, "acesso-rapido-icone"));
            espaco.title = `${item.nome} (${opcoes.nomeDaFicha(item.ficha)}). Clique ou tecla ${n + 1}: rolagem livre. Shift: rolagem de mestre. Arraste para trocar de lugar. Botão direito: mais opções`;
            espaco.setAttribute("aria-label", `${item.nome}, tecla ${n + 1}`);
            espaco.addEventListener("click", (e) => rolar(item, e.shiftKey));
            espaco.addEventListener("keydown", (e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                rolar(item, e.shiftKey);
            });
            espaco.addEventListener("dragstart", (e) => {
                if (!e.dataTransfer) return;
                e.dataTransfer.setData(TIPO_ARRASTO, String(n));
                e.dataTransfer.effectAllowed = "move";
                espaco.classList.add("arrastando");
            });
            espaco.addEventListener("dragend", () => {
                espaco.classList.remove("arrastando");
                for (const outro of barra.querySelectorAll(".alvo-arrasto")) outro.classList.remove("alvo-arrasto");
            });
            espaco.addEventListener("contextmenu", (e) => {
                e.preventDefault();
                abrirMenuDeRolagem(
                    e.clientX,
                    e.clientY,
                    (secreta) => rolar(item, secreta),
                    [{ titulo: "Tirar do acesso rápido", acao: () => api.tirar(item.ficha, item.aba, item.nome, !!item.cartao) }],
                    montarPersonalizar(n, item),
                );
            });
            barra.append(espaco);
        }
    }

    const api: AcessoRapido = {
        tem: (ficha, aba, nome, cartao = false) => espacos.some((e) => mesmo(e, ficha, aba, nome, cartao)),
        adicionar(item) {
            if (api.tem(item.ficha, item.aba, item.nome, !!item.cartao)) return;
            // O 1º espaço VAZIO (um item de uma ficha que esta pessoa não tem mais também conta como vazio: ele é trocado).
            const livre = espacos.findIndex((_, n) => visivel(n) === null);
            if (livre < 0) return opcoes.avisar(`O acesso rápido já tem ${MAX_ACESSO_RAPIDO} rolagens: tire uma (botão direito nela) para pôr outra.`);
            espacos[livre] = { ...item, cor: null, icone: null };
            guardar();
            desenhar();
            opcoes.avisar(`"${item.nome}" foi para o espaço ${livre + 1} do acesso rápido (tecla ${livre + 1}).`);
        },
        tirar(ficha, aba, nome, cartao = false) {
            espacos = espacos.map((e) => (mesmo(e, ficha, aba, nome, cartao) ? null : e));
            guardar();
            desenhar();
        },
        rolarEspaco(numero, secreta) {
            const item = visivel(numero - 1);
            if (item) rolar(item, secreta);
        },
        atualizar() {
            ler();
            desenhar();
        },
    };
    api.atualizar();
    return api;
}
