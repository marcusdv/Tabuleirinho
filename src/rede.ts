// =====================================================================
// REDE (navegador): a conexão com o servidor por WebSocket (protótipo; o servidor está em servidor/servidor.ts).
//
// Este módulo só cuida da CONEXÃO: conecta, se apresenta ("entrar"), manda pedidos e entrega os eventos recebidos a
// quem o criou (`aoReceber`). O que fazer com cada evento (mover o token, mostrar a mensagem...) é com o main.ts.
// Se a conexão cai, tenta de novo (esperando cada vez mais, até 8 s).
//
// O modo online é OPCIONAL: liga quando um servidor de jogo entregou a página (ou, no desenvolvimento com o Vite, com `?online`). Quem se identifica é a SESSÃO da conta (token em
// `src/sessao.ts`, aberta pela tela de login): nada de nome ou papel no endereço. Sem o modo online o programa funciona local, como sempre funcionou.
// =====================================================================

import type { EventoDoServidor, PedidoDoCliente } from "./protocolo";

export interface OpcoesRede {
    /** Como a pessoa se chama (o servidor usa o nome da CONTA; este só vai no pedido de entrada). */
    apelido: string;
    /** O token da sessão atual (o do login). */
    token(): string;
    /** O servidor RECUSOU a conexão (sessão inválida, banimento...): não adianta tentar de novo; a tela de login volta com o motivo. */
    aoRecusar(motivo: string): void;
    /** Chegou um evento do servidor (já convertido de JSON). */
    aoReceber(evento: EventoDoServidor): void;
    /** A conexão ficou ativa (true, depois de receber o estado inicial) ou caiu (false). */
    aoMudarConexao(conectada: boolean): void;
}

export interface Rede {
    /** true enquanto conectado e apresentado: só então as ações vão para o servidor (senão valem só localmente). */
    readonly ativa: boolean;
    /** Manda um pedido ao servidor (ignorado se não há conexão ativa). */
    enviar(pedido: PedidoDoCliente): void;
}

export function criarRede(opcoes: OpcoesRede): Rede {
    let ws: WebSocket | null = null;
    let ativa = false;
    let espera = 500; // ms até a próxima tentativa de conexão
    let ultimoErro = ""; // o último motivo de erro que o servidor mandou (explica uma recusa)
    let parou = false; // o servidor recusou: para de reconectar

    function conectar(): void {
        if (parou) return;
        const protocolo = location.protocol === "https:" ? "wss" : "ws";
        // O mesmo endereço que entregou a página: no desenvolvimento o Vite repassa /ws ao servidor.
        // O token da sessão vai no endereço (o WebSocket do navegador não manda cabeçalhos); o servidor decide quem é e o papel.
        const socket = new WebSocket(`${protocolo}://${location.host}/ws?token=${encodeURIComponent(opcoes.token())}`);
        ws = socket;

        socket.addEventListener("open", () => {
            espera = 500;
            const entrar: PedidoDoCliente = { tipo: "entrar", apelido: opcoes.apelido };
            socket.send(JSON.stringify(entrar));
        });

        socket.addEventListener("message", (mensagem: MessageEvent<unknown>) => {
            let evento: EventoDoServidor;
            try {
                evento = JSON.parse(String(mensagem.data)) as EventoDoServidor;
            } catch {
                return; // lixo: ignora
            }
            if (evento.tipo === "erro") ultimoErro = evento.motivo;
            if (evento.tipo === "estado_inicial") ativa = true; // a partir daqui as ações vão para o servidor
            opcoes.aoReceber(evento);
            if (evento.tipo === "estado_inicial") opcoes.aoMudarConexao(true);
        });

        socket.addEventListener("close", (fechamento) => {
            if (ws === socket) ws = null;
            if (ativa) {
                ativa = false;
                opcoes.aoMudarConexao(false);
            }
            if (fechamento.code === 1008) {
                parou = true; // (1008 = o servidor recusou: sessão inválida, banido, mensagens demais)
                opcoes.aoRecusar(ultimoErro || fechamento.reason || "O servidor recusou a conexão.");
                return;
            }
            setTimeout(conectar, espera);
            espera = Math.min(espera * 2, 8000);
        });
    }
    conectar();

    // Ao sair da página (fechar a aba, recarregar, navegar), avisa o servidor na hora com um fechamento limpo, para o nome sair da lista de online sem esperar o batimento.
    window.addEventListener("pagehide", () => ws?.close(1000, "Saiu da página."));

    return {
        get ativa() {
            return ativa;
        },
        enviar(pedido) {
            if (ativa && ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(pedido));
        },
    };
}
