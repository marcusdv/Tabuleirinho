// =====================================================================
// CONTAS E JOGADORES (HTML): a aba "Contas" da bolsa (o código ainda chama de "jogadores") e a janela "Compartilhar" (SÓ do MESTRE; para os jogadores esses controles nem aparecem, e o servidor recusa os pedidos de qualquer jeito).
//   - Aba "Contas" (23/11/2026; antes "Jogadores"): as CONTAS da mesa (online ou não, último acesso), o papel de cada uma, e por conta: Redefinir senha, Encerrar sessões, Tirar acessos,
//     Apagar conta, Tornar/Tirar mestre e Banir; mais "Limpar todos os acessos", os banidos, o backup e a CONFIGURAÇÃO DA MESA (limites de tokens e de fichas por jogador).
//     SÓ abre no computador do servidor (conexão direta): um mestre que veio de fora vê o aviso no lugar. O servidor recusa os pedidos de qualquer jeito.
//   - Janela "Compartilhar": para UM token, UMA ficha ou UM grupo, escolhe para cada jogador "Sem acesso", "Leitor" ou "Editor" (o dono, quando há, aparece fixo).
// O mestre vê o documento de permissões inteiro (o servidor só o manda aos mestres). Os nomes entram por textContent (nunca como HTML). Quem manda no servidor é o `main.ts` (callbacks).
// =====================================================================

import { LIMITE_PADRAO_FICHAS_POR_JOGADOR, LIMITE_PADRAO_TOKENS_POR_JOGADOR, type NivelDeAcesso, type Permissoes, type TipoDeItem } from "../permissoes";
import type { Jogador, ResumoDaConta } from "../protocolo";

export interface OpcoesJogadores {
    /** Dar ou tirar o poder de mestre de um usuário. */
    aoDefinirMestre(usuario: string, mestre: boolean): void;
    /** Mudar os limites por jogador (tokens e fichas). */
    aoDefinirLimites(tokens: number, fichas: number): void;
    /** Banir (ou desbanir) alguém da mesa. */
    aoBanir(usuario: string, nome: string, banir: boolean): void;
    /** Pergunta antes de uma ação séria (tornar mestre, banir): devolve true se a pessoa confirmou. */
    confirmar(pergunta: { titulo: string; mensagem: string; confirmar: string }): Promise<boolean>;
    /** Redefinir a senha de uma conta para uma provisória (a pessoa escolhe a dela no próximo acesso). */
    aoRedefinirSenha(usuario: string, senha: string): void;
    /** Encerrar todas as sessões de uma conta (ela é desconectada e precisa entrar de novo). */
    aoEncerrarSessoes(usuario: string): void;
    /** Apagar uma conta. */
    aoApagarConta(usuario: string): void;
    /** Tirar as liberações (leitor/editor) de uma pessoa, ou de todas (null). */
    aoLimparAcessos(usuario: string | null): void;
    /** Liberar (ou tirar a liberação de) um token, uma ficha ou um grupo para um usuário. */
    aoLiberar(item: TipoDeItem | "grupos" | "pastas", id: number, usuario: string, nivel: NivelDeAcesso | null): void;
}

export interface Jogadores {
    /** O servidor mandou o documento de permissões (só os mestres o recebem). */
    definirPermissoes(permissoes: Permissoes | null): void;
    /** O servidor mandou a lista de contas (só ao mestre que está no computador do servidor). */
    definirContas(contas: ResumoDaConta[]): void;
    /** Esta conexão é a do computador do servidor? Senão a aba mostra o aviso em vez dos controles de conta. */
    definirDireto(direto: boolean): void;
    /** A lista de quem está conectado mudou. */
    definirConectados(lista: Jogador[], meuUsuario: string | null): void;
    /** Abre a janela "Compartilhar" de um item. */
    compartilhar(item: TipoDeItem | "grupos" | "pastas", id: number, nome: string, gruposDoItem?: number[]): void;
    /** Os jogadores (que não são mestres) que o mestre conhece: para escolher quem vê um mapa. */
    jogadoresConhecidos(): { usuario: string; nome: string }[];
}

const pegar = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

/** Um usuário que o mestre conhece: o id, o nome (se está conectado, o apelido; senão o próprio id sem o "u_") e se está online. */
interface Conhecido {
    usuario: string;
    nome: string;
    online: boolean;
    mestre: boolean;
    eu: boolean;
    conta: ResumoDaConta | null; // os dados da conta, se o servidor mandou (só o mestre direto recebe)
}

export function criarJogadores(opcoes: OpcoesJogadores): Jogadores {
    const lista = pegar("bolsa-jogadores-lista");
    const botaoBanidos = pegar<HTMLButtonElement>("bolsa-banidos-botao");
    const listaBanidos = pegar("bolsa-banidos-lista");
    const secao = pegar("bolsa-jogadores");
    const contagem = pegar("bolsa-contas-contagem"); // quantas contas há (no título do cartão "Contas da mesa")
    const botaoLimparTodos = pegar<HTMLButtonElement>("bolsa-limpar-acessos");
    const campoTokens = pegar<HTMLInputElement>("bolsa-limite-tokens");
    const campoFichas = pegar<HTMLInputElement>("bolsa-limite-fichas");
    // Os campos começam com o PADRÃO (5 tokens e 5 fichas por jogador; pedido do dono, 06/12/2026): antes ficavam vazios até o servidor mandar as permissões.
    campoTokens.value = String(LIMITE_PADRAO_TOKENS_POR_JOGADOR);
    campoFichas.value = String(LIMITE_PADRAO_FICHAS_POR_JOGADOR);
    const botaoLimites = pegar<HTMLButtonElement>("bolsa-limites-salvar");
    const janela = pegar("compartilhar");
    const titulo = pegar("compartilhar-titulo");
    const listaLiberacao = pegar("compartilhar-lista");
    const vazioLiberacao = pegar("compartilhar-vazio");
    const botaoFechar = pegar<HTMLButtonElement>("compartilhar-fechar");

    let temporizadorSalvo = 0;
    let permissoes: Permissoes | null = null;
    let conectados: Jogador[] = [];
    let meuUsuario: string | null = null;
    let contas: ResumoDaConta[] = [];
    let direto = true; // (sem a informação do servidor, não esconde nada: ele recusa de qualquer jeito)
    let expandido: string | null = null; // a linha cujas AÇÕES estão abertas
    let redefinindo: string | null = null; // a conta cuja senha provisória está sendo digitada
    let valorDaSenha = "";
    let aberto: { item: TipoDeItem | "grupos" | "pastas"; id: number; nome: string; grupos: number[] } | null = null;

    /** Todos os usuários que o mestre conhece: os conectados e os que aparecem no documento (donos, liberados, mestres). */
    function conhecidos(): Conhecido[] {
        const porId = new Map<string, Conhecido>();
        const nomeDoId = (u: string): string => u.replace(/^u_/, "").replace(/_/g, " ");
        const garantir = (usuario: string): Conhecido => {
            let c = porId.get(usuario);
            if (!c) {
                c = { usuario, nome: nomeDoId(usuario), online: false, mestre: false, eu: usuario === meuUsuario, conta: null };
                porId.set(usuario, c);
            }
            return c;
        };
        for (const j of conectados) {
            if (!j.usuario) continue;
            const c = garantir(j.usuario);
            c.nome = j.apelido;
            c.online = true;
            c.mestre = j.mestre === true;
        }
        for (const conta of contas) {
            const c = garantir(conta.usuario);
            c.conta = conta;
            c.nome = conta.nome;
            c.online = c.online || conta.online;
            c.mestre = c.mestre || conta.mestre;
        }
        if (permissoes) {
            if (permissoes.dono) garantir(permissoes.dono).mestre = true;
            for (const m of permissoes.mestres) garantir(m).mestre = true;
            for (const tipo of ["tokens", "fichas"] as const) {
                for (const item of Object.values(permissoes[tipo])) {
                    if (item.dono) garantir(item.dono);
                    for (const u of Object.keys(item.acessos)) garantir(u);
                }
            }
            for (const acessos of Object.values(permissoes.grupos)) for (const u of Object.keys(acessos)) garantir(u);
        }
        return [...porId.values()].sort((a, b) => Number(b.mestre) - Number(a.mestre) || a.nome.localeCompare(b.nome, "pt-BR"));
    }

    /** "há 5 min", "ontem"... ou a data: quando a conta entrou pela última vez. */
    /** A COR do rosto de uma conta: um tom (0 a 359) tirado das letras do nome de usuário, sempre o mesmo para a mesma pessoa. */
    function matizDoNome(usuario: string): number {
        let soma = 0;
        for (const letra of usuario) soma = (soma * 31 + (letra.codePointAt(0) ?? 0)) % 360;
        return soma;
    }
    function quando(c: Conhecido): string {
        if (c.online) return "online agora";
        const t = c.conta?.ultimoAcesso;
        if (t === null || t === undefined) return c.conta ? "nunca entrou" : "";
        return `visto ${new Date(t).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}`;
    }
    const botao = (texto: string, aoClicar: () => void, classe = "", dica = ""): HTMLButtonElement => {
        const b = document.createElement("button");
        b.type = "button";
        b.textContent = texto;
        if (classe !== "") b.className = classe;
        if (dica !== "") b.title = dica;
        b.addEventListener("click", aoClicar);
        return b;
    };

    /** Os botões de ação de UMA conta (a linha expandida). */
    function acoesDe(c: Conhecido): HTMLElement {
        const caixa = document.createElement("div");
        caixa.className = "conta-acoes";
        const ehDono = permissoes?.dono === c.usuario;
        if (redefinindo === c.usuario) {
            const campo = document.createElement("input");
            campo.type = "text";
            campo.placeholder = "Senha provisória (mín. 4)";
            campo.maxLength = 100;
            campo.autocomplete = "off";
            campo.value = valorDaSenha;
            campo.setAttribute("aria-label", `Senha provisória de ${c.nome}`);
            campo.addEventListener("input", () => (valorDaSenha = campo.value));
            const enviar = (): void => {
                if (valorDaSenha.length < 4) return void campo.setCustomValidity("Mínimo de 4 caracteres");
                opcoes.aoRedefinirSenha(c.usuario, valorDaSenha);
                redefinindo = null;
                valorDaSenha = "";
                desenharLista();
            };
            campo.addEventListener("keydown", (e) => {
                if (e.key === "Enter") enviar();
            });
            caixa.append(campo, botao("Definir", enviar), botao("Cancelar", () => ((redefinindo = null), (valorDaSenha = ""), desenharLista())));
            queueMicrotask(() => campo.focus());
            return caixa;
        }
        if (c.conta && !c.conta.mestre) {
            caixa.append(botao("Redefinir senha", () => ((redefinindo = c.usuario), (valorDaSenha = ""), desenharLista()), "", "Cria uma senha provisória; a pessoa escolhe a dela ao entrar"));
            if (c.conta.sessoes > 0)
                caixa.append(
                    botao("Encerrar sessões", () => void opcoes.confirmar({ titulo: "Encerrar as sessões?", mensagem: `${c.nome} será desconectado e precisará entrar de novo com a senha.`, confirmar: "Encerrar" }).then((sim) => sim && opcoes.aoEncerrarSessoes(c.usuario))),
                );
        }
        caixa.append(
            botao("Tirar acessos", () => void opcoes.confirmar({ titulo: "Tirar os acessos?", mensagem: `${c.nome} perde tudo o que você liberou (tokens, fichas, grupos e pastas). O que é dele continua dele.`, confirmar: "Tirar acessos" }).then((sim) => sim && opcoes.aoLimparAcessos(c.usuario)), "", "Tira as liberações de leitor e editor desta pessoa"),
        );
        if (!ehDono && !c.eu)
            caixa.append(
                botao(c.mestre ? "Tirar mestre" : "Tornar mestre", () =>
                    void opcoes
                        .confirmar(
                            c.mestre
                                ? { titulo: "Tirar o poder de mestre?", mensagem: `${c.nome} deixa de ser mestre e volta a ser jogador.`, confirmar: "Tirar mestre" }
                                : { titulo: "Tornar mestre?", mensagem: `${c.nome} passa a ter o poder de mestre: vê e controla tudo na mesa (mas não mexe em contas: isso é só no computador do servidor).`, confirmar: "Tornar mestre" },
                        )
                        .then((sim) => sim && opcoes.aoDefinirMestre(c.usuario, !c.mestre)),
                ),
            );
        if (!ehDono && !c.eu && !c.mestre && !c.conta?.banida)
            caixa.append(
                botao("Banir", () => void opcoes.confirmar({ titulo: "Banir da mesa?", mensagem: `${c.nome} será desconectado e não poderá entrar de novo até você desfazer o banimento.`, confirmar: "Banir" }).then((sim) => sim && opcoes.aoBanir(c.usuario, c.nome, true)), "banir", "Tira esta pessoa da mesa e impede que ela volte (dá para desfazer na lista de banidos)"),
            );
        if (c.conta && !c.conta.mestre && !c.eu)
            caixa.append(
                botao("Apagar conta", () => void opcoes.confirmar({ titulo: "Apagar a conta?", mensagem: `A conta de ${c.nome} será apagada e o nome volta a ficar livre. Os tokens e as fichas dela continuam na mesa.`, confirmar: "Apagar conta" }).then((sim) => sim && opcoes.aoApagarConta(c.usuario)), "banir", "Apaga a conta (a pessoa pode criar outra com o mesmo nome)"),
            );
        return caixa;
    }

    function desenharLista(): void {
        secao.classList.toggle("sem-direto", !direto);
        const todos = conhecidos();
        contagem.textContent = String(todos.length);
        lista.replaceChildren(
            ...todos.map((c) => {
                const item = document.createElement("li");
                item.classList.toggle("conectada", c.online);
                // O ROSTO da conta (06/12/2026): um círculo com a INICIAL do nome, numa cor tirada do nome (sempre a mesma para a mesma pessoa), e a bolinha de conectado no canto.
                const rosto = document.createElement("span");
                rosto.className = "conta-rosto";
                rosto.textContent = (c.nome.trim()[0] ?? "?").toUpperCase();
                rosto.style.setProperty("--matiz", String(matizDoNome(c.usuario)));
                rosto.setAttribute("aria-hidden", "true");
                const ponto = document.createElement("span");
                ponto.className = `ponto ${c.online ? "online" : ""}`;
                ponto.title = c.online ? "Conectado" : "Desconectado";
                rosto.append(ponto);
                const texto = document.createElement("span");
                texto.className = "conta-texto";
                const nome = document.createElement("span");
                nome.className = "jogador-nome";
                nome.textContent = c.eu ? `${c.nome} (você)` : c.nome;
                nome.title = `${c.usuario}${quando(c) !== "" ? ` · ${quando(c)}` : ""}`;
                texto.append(nome);
                const info = quando(c);
                if (info !== "" || c.online) {
                    const sub = document.createElement("span");
                    sub.className = "conta-quando";
                    sub.textContent = c.online ? "conectado agora" : info;
                    texto.append(sub);
                }
                const papel = document.createElement("span");
                papel.className = `papel ${c.mestre ? "mestre" : ""}`;
                papel.textContent = c.conta?.banida ? "Banido" : permissoes?.dono === c.usuario ? "Dono" : c.mestre ? "Mestre" : c.conta?.trocarSenha ? "Senha provisória" : "Jogador";
                item.append(rosto, texto, papel);
                if (!c.eu && permissoes?.dono !== c.usuario) {
                    const aberta = expandido === c.usuario;
                    const mais = botao(aberta ? "Fechar" : "Ações", () => ((expandido = aberta ? null : c.usuario), (redefinindo = null), desenharLista()));
                    mais.setAttribute("aria-expanded", String(aberta));
                    item.append(mais);
                }
                if (expandido === c.usuario && !c.eu) item.append(acoesDe(c));
                return item;
            }),
        );
        // Os BANIDOS: um botão com a contagem mostra/esconde a lista, onde dá para cancelar o banimento.
        const banidos = permissoes?.banidos ?? [];
        botaoBanidos.textContent = `Banidos (${banidos.length})`;
        listaBanidos.replaceChildren(
            ...(banidos.length === 0
                ? [Object.assign(document.createElement("li"), { textContent: "Ninguém foi banido." })]
                : banidos.map((b) => {
                      const item = document.createElement("li");
                      const nome = document.createElement("span");
                      nome.className = "jogador-nome";
                      nome.textContent = b.nome;
                      nome.title = b.usuario;
                      const desfazer = document.createElement("button");
                      desfazer.type = "button";
                      desfazer.textContent = "Desbanir";
                      desfazer.addEventListener("click", () => opcoes.aoBanir(b.usuario, b.nome, false));
                      item.append(nome, desfazer);
                      return item;
                  })),
        );
        if (permissoes) {
            if (document.activeElement !== campoTokens) campoTokens.value = String(permissoes.limites.tokensPorJogador);
            if (document.activeElement !== campoFichas) campoFichas.value = String(permissoes.limites.fichasPorJogador);
        }
    }

    botaoLimparTodos.addEventListener("click", () => {
        void opcoes
            .confirmar({ titulo: "Limpar todos os acessos?", mensagem: "Todos os jogadores perdem o que você liberou (tokens, fichas, grupos e pastas). O que cada um criou continua dele.", confirmar: "Limpar tudo" })
            .then((sim) => sim && opcoes.aoLimparAcessos(null));
    });
    botaoBanidos.addEventListener("click", () => {
        const mostrar = listaBanidos.hidden;
        listaBanidos.hidden = !mostrar;
        botaoBanidos.setAttribute("aria-expanded", String(mostrar));
    });
    botaoLimites.addEventListener("click", () => {
        const tokens = Math.max(0, Math.min(100, Math.round(Number(campoTokens.value) || 0)));
        const fichas = Math.max(0, Math.min(100, Math.round(Number(campoFichas.value) || 0)));
        opcoes.aoDefinirLimites(tokens, fichas);
        // A CONFIRMAÇÃO de que salvou (pedido do dono, 17/11/2026): um "✓ Salvo" ao lado do botão, por 2 segundos (o mesmo elemento serve à bolsa do canto e à tela cheia).
        campoTokens.value = String(tokens);
        campoFichas.value = String(fichas);
        const salvo = pegar("bolsa-limites-salvo");
        salvo.hidden = false;
        window.clearTimeout(temporizadorSalvo);
        temporizadorSalvo = window.setTimeout(() => (salvo.hidden = true), 2000);
    });

    // ---------------------------------------------------------------
    // A janela "Compartilhar"
    // ---------------------------------------------------------------

    /** O nível que um usuário tem hoje sobre o item aberto, só pela liberação direta (o dono aparece à parte). */
    function nivelAtual(usuario: string): NivelDeAcesso | "dono" | null {
        if (!permissoes || !aberto) return null;
        if (aberto.item === "grupos") return permissoes.grupos[String(aberto.id)]?.[usuario] ?? null;
        const registro = permissoes[aberto.item][String(aberto.id)];
        if (registro?.dono === usuario) return "dono";
        return registro?.acessos[usuario] ?? null;
    }

    /** O maior nível que o usuário tem sobre o item aberto POR UM GRUPO a que o item pertence (ou null). Aparece junto do seletor, para a janela nunca dizer "sem acesso" a quem tem. */
    function nivelPeloGrupo(usuario: string): NivelDeAcesso | null {
        if (!permissoes || !aberto) return null;
        let melhor: NivelDeAcesso | null = null;
        for (const g of aberto.grupos) {
            const n = permissoes.grupos[String(g)]?.[usuario] ?? null;
            if (n === "editor" || (n === "leitor" && melhor === null)) melhor = n;
        }
        return melhor;
    }

    function desenharJanela(): void {
        if (!aberto) return;
        titulo.textContent = `Compartilhar: ${aberto.nome}`;
        // Quem tem poder de mestre já vê tudo: só os jogadores entram na lista.
        const jogadores = conhecidos().filter((c) => !c.mestre);
        vazioLiberacao.hidden = jogadores.length > 0;
        listaLiberacao.replaceChildren(
            ...jogadores.map((c) => {
                const item = document.createElement("li");
                const nome = document.createElement("span");
                nome.className = "jogador-nome";
                nome.textContent = c.nome;
                nome.title = c.usuario;
                item.append(nome);
                const atual = nivelAtual(c.usuario);
                if (atual === "dono") {
                    const fixo = document.createElement("span");
                    fixo.className = "papel";
                    fixo.textContent = "Dono";
                    item.append(fixo);
                } else {
                    const seletor = document.createElement("select");
                    seletor.setAttribute("aria-label", `Acesso de ${c.nome}`);
                    for (const [valor, rotulo] of [["", "Sem acesso"], ["leitor", "Leitor"], ["editor", "Editor"]] as const) {
                        const opcao = document.createElement("option");
                        opcao.value = valor;
                        opcao.textContent = rotulo;
                        seletor.append(opcao);
                    }
                    seletor.value = atual ?? "";
                    seletor.addEventListener("change", () => {
                        if (aberto) opcoes.aoLiberar(aberto.item, aberto.id, c.usuario, seletor.value === "" ? null : (seletor.value as NivelDeAcesso));
                    });
                    item.append(seletor);
                    const peloGrupo = nivelPeloGrupo(c.usuario);
                    if (peloGrupo) {
                        const nota = document.createElement("span");
                        nota.className = "papel";
                        nota.textContent = `${peloGrupo === "editor" ? "Editor" : "Leitor"} pelo grupo`;
                        nota.title = "Esta pessoa já tem este acesso por um grupo a que o item pertence";
                        item.append(nota);
                    }
                }
                return item;
            }),
        );
    }

    function fechar(): void {
        janela.hidden = true;
        aberto = null;
    }
    botaoFechar.addEventListener("click", fechar);
    janela.addEventListener("pointerdown", (e) => {
        if (e.target === janela) fechar();
    });
    document.addEventListener(
        "keydown",
        (e) => {
            if (janela.hidden || e.key !== "Escape") return;
            e.stopPropagation();
            fechar();
        },
        true,
    );

    return {
        definirPermissoes(novas) {
            permissoes = novas;
            desenharLista();
            desenharJanela();
        },
        definirContas(novas) {
            contas = novas;
            desenharLista();
            desenharJanela();
        },
        definirDireto(novo) {
            direto = novo;
            desenharLista();
        },
        definirConectados(nova, eu) {
            conectados = nova;
            meuUsuario = eu;
            desenharLista();
            desenharJanela();
        },
        jogadoresConhecidos() {
            return conhecidos().filter((c) => !c.mestre).map((c) => ({ usuario: c.usuario, nome: c.nome }));
        },
        compartilhar(item, id, nome, gruposDoItem = []) {
            aberto = { item, id, nome, grupos: gruposDoItem };
            desenharJanela();
            janela.hidden = false;
            botaoFechar.focus();
        },
    };
}
