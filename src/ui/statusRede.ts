// =====================================================================
// STATUS DA REDE (HTML), só no modo online: QUEM ESTÁ ONLINE, no canto inferior esquerdo (só os nomes, com um círculo verde; 08/12/2026), o "Conectando…",
// o erro do servidor por uns instantes e a aba de esconder a lista. A marcação fica no index.html (id "rede-status") e o CSS em css/diversos.css.
// =====================================================================

import { CHAVE_ONLINE_OCULTO } from "../config";
import type { Jogador } from "../protocolo";
import { guardarPreferencia, lerPreferencia } from "./preferencias";

export interface StatusRede {
    /** Entrou na mesa com este apelido (o servidor pode ter limpado o que você digitou). */
    mostrarEntrada(apelido: string): void;
    /** A lista de quem está na mesa mudou. */
    mostrarJogadores(lista: Jogador[]): void;
    /** A conexão caiu (false) ou voltou (true). */
    mostrarConexao(conectada: boolean): void;
    /** O servidor recusou um pedido: mostra o motivo por uns instantes. */
    mostrarErro(motivo: string): void;
}

export function criarStatusRede(): StatusRede {
    const pilula = document.getElementById("rede-status") as HTMLElement;
    const conteudo = document.getElementById("rede-status-lista") as HTMLElement; // (a parte redesenhada; a ABA de esconder fica fora dela)
    const botaoOcultar = document.getElementById("rede-status-alternar") as HTMLButtonElement;
    pilula.hidden = false;
    // ESCONDER a lista (pedido do dono, 08/12/2026: "igual ao acesso rápido"): a classe "recolhida" esconde os nomes; a aba fica colada no pé da tela.
    function mostrarOculta(oculta: boolean): void {
        pilula.classList.toggle("recolhida", oculta);
        botaoOcultar.classList.toggle("recolhido", oculta);
        botaoOcultar.setAttribute("aria-expanded", String(!oculta));
        const texto = oculta ? "Mostrar quem está online" : "Ocultar a lista de quem está online";
        botaoOcultar.title = texto;
        botaoOcultar.setAttribute("aria-label", texto);
    }
    mostrarOculta(lerPreferencia(CHAVE_ONLINE_OCULTO) === "1");
    botaoOcultar.addEventListener("click", () => {
        const oculta = !pilula.classList.contains("recolhida");
        mostrarOculta(oculta);
        guardarPreferencia(CHAVE_ONLINE_OCULTO, oculta ? "1" : "0");
    });
    let voce = "";
    let jogadores: Jogador[] = [];
    let conectada = false;
    let aviso = "";
    let temporizador = 0;

    /**
     * QUEM ESTÁ ONLINE (pedido do dono, 08/12/2026): no CANTO INFERIOR ESQUERDO, só os NOMES, cada um com um CÍRCULO VERDE (antes era uma pílula no topo com
     * "Online: ... · Na mesa: ..." e "Na cena: ..."). Quase INVISÍVEL (sem fundo; os nomes bem transparentes, legíveis ao passar o mouse) e com a aba de
     * esconder. Ficam, discretos: "Conectando…" (círculo cinza) quando a conexão cai e o erro do servidor por uns instantes. Os nomes entram por textContent.
     */
    function desenhar(): void {
        pilula.classList.toggle("offline", !conectada);
        const partes: HTMLElement[] = [];
        if (aviso !== "") {
            const erro = document.createElement("p");
            erro.className = "rede-erro";
            erro.textContent = aviso;
            partes.push(erro);
        }
        const lista = document.createElement("ul");
        lista.className = "rede-online";
        lista.setAttribute("aria-label", "Quem está online");
        const linha = (nome: string, online: boolean): HTMLLIElement => {
            const li = document.createElement("li");
            const ponto = document.createElement("span");
            ponto.className = online ? "rede-ponto" : "rede-ponto apagado";
            ponto.setAttribute("aria-hidden", "true");
            const texto = document.createElement("span");
            texto.className = "rede-nome";
            texto.textContent = nome;
            li.append(ponto, texto);
            return li;
        };
        if (!conectada) lista.append(linha("Conectando…", false));
        else {
            // (você primeiro, marcado; depois os outros em ordem alfabética)
            const outros = jogadores.map((j) => j.apelido).filter((n) => n !== voce).sort((a, b) => a.localeCompare(b, "pt-BR"));
            if (voce !== "") lista.append(linha(`${voce} (você)`, true));
            for (const nome of outros) lista.append(linha(nome, true));
        }
        partes.push(lista);
        conteudo.replaceChildren(...partes); // (o botão Sair saiu, pedido do dono, 08/12/2026)
    }
    desenhar();

    return {
        mostrarEntrada(apelido) {
            voce = apelido;
            conectada = true;
            desenhar();
        },
        mostrarJogadores(lista) {
            jogadores = lista;
            desenhar();
        },
        mostrarConexao(ligada) {
            conectada = ligada;
            desenhar();
        },
        mostrarErro(motivo) {
            aviso = motivo;
            desenhar();
            window.clearTimeout(temporizador);
            temporizador = window.setTimeout(() => {
                aviso = "";
                desenhar();
            }, 3000);
        },
    };
}
