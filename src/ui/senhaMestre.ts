// =====================================================================
// A SENHA DO MESTRE (08/12/2026, pedido do dono: "coloque uma opção de adicionar senha ao login do mestre; é possível mudar essa senha?").
//
// Um cartão da aba Contas da bolsa (#bolsa-senha-mestre, no index.html). A senha do mestre é OPCIONAL: sem ela, ele entra só com o nome, e só pelo computador
// do servidor. Aqui ele PÕE uma senha (se não tem), TROCA (pedindo a atual) ou TIRA (pedindo a atual e confirmando).
//   - Só aparece para a conta do MESTRE (o dono da mesa) no computador do servidor: quem decide é o servidor (`GET /conta/eu` diz `mestre`, `direto` e `temSenha`).
//   - Muda por `POST /conta/senha {atual, nova}` (nova vazia = tirar); o SERVIDOR confere tudo de novo (servidor/contas.ts, `mudarSenha`), inclusive o limite de tentativas.
// O texto que a pessoa digita só vai para o servidor; a tela só usa textContent.
// =====================================================================

import { cabecalhoDaSessao } from "../sessao";

export interface OpcoesSenhaMestre {
    /** Há conexão com o servidor? (No modo local não há contas.) */
    online(): boolean;
    /** Pergunta antes de TIRAR a senha (devolve true se a pessoa confirmou). */
    confirmar(pergunta: { titulo: string; mensagem: string; confirmar: string }): Promise<boolean>;
}

export interface SenhaMestre {
    /** Pergunta ao servidor quem é esta conta e redesenha o cartão (ao abrir a aba Contas). */
    atualizar(): Promise<void>;
}

const SENHA_MIN = 4; // (o servidor confere de verdade: SENHA_MIN de servidor/contas.ts)

const pegar = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

export function criarSenhaMestre(opcoes: OpcoesSenhaMestre): SenhaMestre {
    const cartao = pegar("bolsa-senha-mestre");
    const estado = pegar("bolsa-senha-estado");
    const formulario = pegar<HTMLFormElement>("bolsa-senha-form");
    const linhaAtual = pegar("bolsa-senha-linha-atual");
    const campoAtual = pegar<HTMLInputElement>("bolsa-senha-atual");
    const campoNova = pegar<HTMLInputElement>("bolsa-senha-nova");
    const campoRepetir = pegar<HTMLInputElement>("bolsa-senha-repetir");
    const botaoSalvar = pegar<HTMLButtonElement>("bolsa-senha-salvar");
    const botaoTirar = pegar<HTMLButtonElement>("bolsa-senha-tirar");
    const mensagem = pegar("bolsa-senha-msg");

    let temSenha = false;
    let ocupado = false;

    /** Desenha o cartão conforme o mestre tem senha ou não. */
    function desenhar(): void {
        estado.textContent = temSenha
            ? "Você entra com senha. Para trocar, digite a atual e a nova."
            : "Sem senha: você entra só com o nome, e só por este computador. Uma senha protege a conta do mestre.";
        linhaAtual.hidden = !temSenha;
        botaoSalvar.textContent = temSenha ? "Trocar senha" : "Pôr senha";
        botaoTirar.hidden = !temSenha;
        botaoSalvar.disabled = ocupado;
        botaoTirar.disabled = ocupado;
    }

    async function atualizar(): Promise<void> {
        if (!opcoes.online()) {
            cartao.hidden = true;
            return;
        }
        try {
            const r = await fetch("/conta/eu", { headers: cabecalhoDaSessao() });
            const eu = (await r.json().catch(() => null)) as { mestre?: boolean; direto?: boolean; temSenha?: boolean } | null;
            // (só a conta do MESTRE, e só no computador do servidor: é lá que a senha muda)
            cartao.hidden = !(r.ok && eu?.mestre === true && eu.direto === true);
            temSenha = eu?.temSenha === true;
            desenhar();
        } catch {
            cartao.hidden = true;
        }
    }

    /** Manda a mudança ao servidor (`nova` vazia = tirar a senha). */
    async function enviar(nova: string): Promise<void> {
        ocupado = true;
        desenhar();
        try {
            const r = await fetch("/conta/senha", {
                method: "POST",
                headers: { "content-type": "application/json", ...cabecalhoDaSessao() },
                body: JSON.stringify({ atual: campoAtual.value, nova }),
            });
            const corpo = (await r.json().catch(() => null)) as { erro?: string; temSenha?: boolean } | null;
            if (!r.ok) {
                mensagem.textContent = corpo?.erro ?? `O servidor recusou (erro ${r.status}).`;
                return;
            }
            const tinha = temSenha;
            temSenha = corpo?.temSenha === true;
            for (const c of [campoAtual, campoNova, campoRepetir]) c.value = "";
            mensagem.textContent = !temSenha ? "Senha tirada: agora você entra só com o nome." : tinha ? "Senha trocada." : "Senha posta: no próximo login, ela será pedida.";
        } catch {
            mensagem.textContent = "Não consegui falar com o servidor.";
        } finally {
            ocupado = false;
            desenhar();
        }
    }

    formulario.addEventListener("submit", (e) => {
        e.preventDefault();
        if (ocupado) return;
        mensagem.textContent = "";
        if (temSenha && campoAtual.value === "") return void (mensagem.textContent = "Digite a senha atual.");
        if (campoNova.value.length < SENHA_MIN) return void (mensagem.textContent = `A senha nova precisa de pelo menos ${SENHA_MIN} caracteres.`);
        if (campoNova.value !== campoRepetir.value) return void (mensagem.textContent = "As duas senhas novas não são iguais.");
        void enviar(campoNova.value);
    });

    botaoTirar.addEventListener("click", async () => {
        if (ocupado) return;
        mensagem.textContent = "";
        if (campoAtual.value === "") return void (mensagem.textContent = "Para tirar a senha, digite a senha atual.");
        const certeza = await opcoes.confirmar({
            titulo: "Tirar a senha do mestre?",
            mensagem: "Você passa a entrar só com o nome, e só por este computador do servidor.",
            confirmar: "Tirar a senha",
        });
        if (certeza) void enviar("");
    });

    // Ao abrir a aba Contas, o cartão confere a situação de novo (a senha pode ter mudado pelo `npm run mestre`).
    pegar("bolsa-aba-jogadores").addEventListener("click", () => void atualizar());

    return { atualizar };
}
