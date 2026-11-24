// =====================================================================
// SESSÃO (navegador): o token de login guardado neste navegador e o aviso de que a página veio de um servidor de jogo.
//
// O token é o que prova quem você é para o servidor (ver `servidor/contas.ts`). Com "Lembrar neste dispositivo" ele fica no localStorage (sobrevive a fechar o navegador);
// sem isso, no sessionStorage (some ao fechar a aba). Apagar o histórico do navegador apaga o token, mas a CONTA continua no servidor: é só entrar de novo.
// Tudo com try/catch: em janela privada ou com dados bloqueados o armazenamento pode falhar, e aí a pessoa só precisa logar a cada abertura.
// =====================================================================

const CHAVE = "tabuleirinho.sessao";

export interface Sessao {
    token: string;
    nome: string;
}

/** O modo ONLINE liga quando o servidor de jogo entregou a página (ele acrescenta a marca `tabuleirinho-servidor`) ou, no desenvolvimento com o Vite, com `?online` no endereço. */
export function modoOnline(): boolean {
    return new URLSearchParams(location.search).has("online") || document.querySelector('meta[name="tabuleirinho-servidor"]') !== null;
}

function ler(armazenamento: () => Storage): Sessao | null {
    try {
        const bruto = armazenamento().getItem(CHAVE);
        if (bruto === null) return null;
        const s = JSON.parse(bruto) as Partial<Sessao>;
        return typeof s.token === "string" && /^[0-9a-f]{64}$/.test(s.token) && typeof s.nome === "string" ? { token: s.token, nome: s.nome } : null;
    } catch {
        return null;
    }
}

/** A sessão guardada neste navegador (ou null). */
export const lerSessao = (): Sessao | null => ler(() => localStorage) ?? ler(() => sessionStorage);

/** Guarda a sessão: `lembrar` = no dispositivo (localStorage); senão só nesta aba (sessionStorage). */
export function guardarSessao(sessao: Sessao, lembrar: boolean): void {
    limparSessao();
    try {
        (lembrar ? localStorage : sessionStorage).setItem(CHAVE, JSON.stringify(sessao));
    } catch {
        /* sem armazenamento: vale só até recarregar */
    }
}

export function limparSessao(): void {
    for (const a of [() => localStorage, () => sessionStorage]) {
        try {
            a().removeItem(CHAVE);
        } catch {
            /* ignora */
        }
    }
}

/** O cabeçalho dos pedidos HTTP que precisam provar quem é (envio de mapas, backup). */
export function cabecalhoDaSessao(): Record<string, string> {
    const s = lerSessao();
    return s ? { Authorization: `Bearer ${s.token}` } : {};
}
