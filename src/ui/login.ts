// =====================================================================
// TELA DE LOGIN (HTML criado aqui), só no modo online. Desde 08/12/2026 (pedido do dono) os JOGADORES não têm senha própria:
//   - a mesa SEM senha (o padrão): o jogador escreve só o NOME e entra com ele;
//   - a mesa COM senha (o dono preencheu `senha_da_mesa` no `dados/config.txt` do servidor): nome + a SENHA DA MESA, a mesma para todos;
//   - o nome é o do MESTRE: a senha DELE, se ele tem uma (e só no computador do servidor);
//   - a mesa ainda não tem mestre: no computador do servidor, quem entra CRIA a conta do mestre; de fora, a tela avisa que a mesa está fechada.
//   A SENHA DO MESTRE É OPCIONAL (08/12/2026, pedido do dono): ao criar, o campo pode ficar vazio (o "Repita" só aparece se algo foi digitado); depois ela é
//   posta, trocada ou tirada na aba Contas (ui/senhaMestre.ts). Um mestre sem senha entra só com o nome.
// O campo "Nome" pergunta ao servidor (`GET /conta/situacao`) qual desses casos vale. Toda regra de verdade está no servidor (servidor/contas.ts): aqui só se mostra.
// Todo texto entra por textContent (nunca como HTML).
// =====================================================================

import { cabecalhoDaSessao, guardarSessao, lerSessao, limparSessao, type Sessao } from "../sessao";

interface SituacaoDaMesa {
    mesaAberta: boolean;
    direto: boolean;
    existe: boolean;
    mestre: boolean; // o nome digitado é o do mestre
    mestreComSenha: boolean; // e ele tem senha (o servidor só conta a quem está no computador do servidor)
    senhaDaMesa: boolean; // o dono configurou uma senha da mesa (o servidor nunca diz QUAL)
    erro?: string;
}
interface RespostaDeEntrada {
    token?: string;
    nome?: string;
    erro?: string;
}

/** O que a tela pede agora (depende do nome digitado e da mesa). */
type Modo = "jogador" | "jogador-com-senha" | "mestre" | "criar-mestre" | "fechada";

const SENHA_MIN = 4; // (a da conta do MESTRE; o servidor confere de verdade, aqui só evita um pedido à toa)

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}, ...filhos: (Node | string)[]): HTMLElementTagNameMap[K] {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...filhos);
    return e;
}

async function pedirJson<T>(rota: string, corpo?: unknown): Promise<{ ok: boolean; status: number; json: T }> {
    const r = await fetch(rota, {
        method: corpo === undefined ? "GET" : "POST",
        headers: { ...(corpo === undefined ? {} : { "content-type": "application/json" }), ...cabecalhoDaSessao() },
        ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
    });
    return { ok: r.ok, status: r.status, json: ((await r.json().catch(() => ({}))) as T) };
}

/** A sessão guardada ainda vale? "invalida" = o servidor não a reconhece mais (apagada, encerrada); "erro" = não deu para perguntar (o servidor pode estar fora do ar). */
export async function validarSessao(): Promise<"ok" | "invalida" | "erro"> {
    if (lerSessao() === null) return "invalida";
    try {
        const r = await pedirJson<{ erro?: string }>("/conta/eu");
        if (r.ok) return "ok";
        if (r.status === 401) {
            limparSessao();
            return "invalida";
        }
        return "erro";
    } catch {
        return "erro";
    }
}

/** "Sair": encerra esta sessão no servidor, esquece o token e recarrega a página (que volta para a tela de login). */
export async function sairDaMesa(): Promise<void> {
    try {
        await pedirJson("/conta/sair", {});
    } catch {
        /* sem servidor: esquece daqui mesmo */
    }
    limparSessao();
    location.reload();
}

/** Mostra a tela de login e devolve a sessão quando a pessoa entra. `aviso` aparece em cima (ex.: "Você foi banido desta mesa."). */
export function entrarNaMesa(aviso = ""): Promise<Sessao> {
    return new Promise((resolver) => {
        const tela = el("div", { id: "login" });
        tela.setAttribute("role", "dialog");
        tela.setAttribute("aria-modal", "true");
        tela.setAttribute("aria-labelledby", "login-titulo");

        const campoNome = el("input", { id: "login-nome", type: "text", maxLength: 30, autocomplete: "username", spellcheck: false, required: true });
        const campoSenha = el("input", { id: "login-senha", type: "password", maxLength: 100, autocomplete: "current-password" });
        const campoRepetir = el("input", { id: "login-repetir", type: "password", maxLength: 100, autocomplete: "new-password" });
        const olho = el("button", { type: "button", id: "login-olho", textContent: "Mostrar", title: "Mostrar ou esconder a senha" });
        const lembrar = el("input", { id: "login-lembrar", type: "checkbox", checked: true });
        const botao = el("button", { type: "submit", id: "login-entrar", textContent: "Entrar" });
        const mensagemMesa = el("p", { id: "login-mesa" });
        const mensagemErro = el("p", { id: "login-erro" });
        mensagemErro.setAttribute("role", "alert");
        const rotuloSenha = el("span", { textContent: "Senha da mesa" });
        const linhaSenha = el("label", { id: "login-linha-senha", hidden: true }, rotuloSenha, el("span", { className: "login-senha" }, campoSenha, olho));
        const linhaRepetir = el("label", { id: "login-linha-repetir", hidden: true }, "Repita a senha", campoRepetir);
        // A dica do MESTRE (07/12/2026): só aparece no computador do servidor (o único lugar em que o mestre entra e em que o comando funciona). O comando, no terminal,
        // com o servidor desligado, troca a senha ou o nome do mestre (servidor/mestre.ts).
        const dicaDoMestre = el(
            "p",
            { id: "login-esqueci-mestre", hidden: true },
            "Mestre: desligue o servidor e, na pasta do jogo, rode ",
            el("code", { textContent: "npm run mestre -- senha" }),
            " (pede a senha nova). Para trocar o seu nome: ",
            el("code", { textContent: 'npm run mestre -- nome "Novo nome"' }),
            ".",
        );
        const dicaDoJogador = el("p", { textContent: "Jogador: a senha da mesa é a mesma para todos. Peça ao mestre (ela fica no arquivo config.txt do servidor)." });
        const esqueci = el("details", { id: "login-esqueci", hidden: true }, el("summary", { textContent: "Não sei a senha" }), dicaDoJogador, dicaDoMestre);

        const formulario = el(
            "form",
            { id: "login-form", noValidate: true },
            el("label", {}, "Seu nome", campoNome),
            linhaSenha,
            linhaRepetir,
            el("label", { className: "login-lembrar" }, lembrar, " Lembrar neste dispositivo"),
            mensagemErro,
            botao,
        );
        const cartao = el(
            "div",
            { id: "login-cartao" },
            el("h1", { id: "login-titulo", textContent: "Tabuleirinho" }),
            el("p", { id: "login-sub", textContent: aviso !== "" ? aviso : "Entre na mesa com o seu nome." }),
            mensagemMesa,
            formulario,
            el("p", { id: "login-aviso", textContent: "O seu nome vale só nesta mesa. Use sempre o mesmo: é ele que guarda as suas fichas e os seus tokens." }),
            esqueci,
        );
        if (aviso !== "") cartao.querySelector("#login-sub")?.classList.add("com-aviso");
        tela.append(cartao);
        document.body.append(tela);
        campoNome.focus();

        let situacao: SituacaoDaMesa = { mesaAberta: true, direto: false, existe: false, mestre: false, mestreComSenha: false, senhaDaMesa: false };
        let modo: Modo = "jogador";
        let ocupado = false;
        let pergunta = 0;

        const dizerErro = (texto: string): void => {
            mensagemErro.textContent = texto;
        };
        function modoAtual(): Modo {
            if (!situacao.mesaAberta) return situacao.direto ? "criar-mestre" : "fechada";
            if (situacao.mestre) return "mestre";
            return situacao.senhaDaMesa ? "jogador-com-senha" : "jogador";
        }
        /** Reflete a situação na tela: que senha pedir (nenhuma, a da mesa, a do mestre, ou criar a do mestre), o botão e o aviso da mesa. */
        function atualizar(): void {
            modo = modoAtual();
            // (o mestre SEM senha não vê o campo; ao CRIAR o mestre, a senha é opcional e o "Repita" só aparece se algo foi digitado)
            const pedeSenha = modo === "jogador-com-senha" || modo === "criar-mestre" || (modo === "mestre" && (situacao.mestreComSenha || !situacao.direto));
            linhaSenha.hidden = !pedeSenha;
            linhaRepetir.hidden = modo !== "criar-mestre" || campoSenha.value === "";
            rotuloSenha.textContent = modo === "jogador-com-senha" ? "Senha da mesa" : modo === "criar-mestre" ? "Senha do mestre (opcional)" : "Senha do mestre";
            campoSenha.autocomplete = modo === "criar-mestre" ? "new-password" : "current-password";
            botao.textContent = modo === "criar-mestre" ? "Criar a conta do mestre" : "Entrar";
            const textoDaMesa =
                modo === "criar-mestre"
                    ? "Esta mesa ainda não tem mestre. Quem entrar agora será o MESTRE: escolha o seu nome. A senha é opcional (dá para pôr ou trocar depois, na aba Contas)."
                    : modo === "fechada"
                      ? "O mestre ainda não abriu a mesa. Tente de novo mais tarde."
                      : modo === "mestre" && !situacao.direto
                        ? "O mestre só entra pelo computador do servidor."
                        : "";
            mensagemMesa.hidden = textoDaMesa === "";
            mensagemMesa.textContent = textoDaMesa;
            botao.disabled = ocupado || modo === "fechada" || (modo === "mestre" && !situacao.direto);
            esqueci.hidden = !pedeSenha;
            dicaDoJogador.hidden = modo !== "jogador-com-senha";
            dicaDoMestre.hidden = !situacao.direto || modo === "jogador-com-senha"; // (só no computador do servidor)
        }
        async function perguntarSituacao(): Promise<void> {
            const minha = ++pergunta;
            try {
                const r = await pedirJson<SituacaoDaMesa>(`/conta/situacao?nome=${encodeURIComponent(campoNome.value)}`);
                if (minha !== pergunta) return; // (chegou uma resposta mais nova)
                situacao = {
                    mesaAberta: r.json.mesaAberta !== false,
                    direto: r.json.direto === true,
                    existe: r.json.existe === true,
                    mestre: r.json.mestre === true,
                    mestreComSenha: r.json.mestreComSenha === true,
                    senhaDaMesa: r.json.senhaDaMesa === true,
                };
                if (mensagemErro.textContent?.startsWith("Não consegui")) dizerErro("");
            } catch {
                if (minha === pergunta) dizerErro("Não consegui falar com o servidor.");
            }
            atualizar();
        }
        let espera = 0;
        campoNome.addEventListener("input", () => {
            window.clearTimeout(espera);
            espera = window.setTimeout(() => void perguntarSituacao(), 250);
        });
        campoSenha.addEventListener("input", () => {
            if (modo === "criar-mestre") linhaRepetir.hidden = campoSenha.value === "";
        });
        olho.addEventListener("click", () => {
            const mostrar = campoSenha.type === "password";
            for (const c of [campoSenha, campoRepetir]) c.type = mostrar ? "text" : "password";
            olho.textContent = mostrar ? "Esconder" : "Mostrar";
        });

        formulario.onsubmit = async (e) => {
            e.preventDefault();
            if (ocupado) return;
            dizerErro("");
            if (campoNome.value.trim() === "") return dizerErro("Escreva o seu nome.");
            if (modo === "criar-mestre" && campoSenha.value !== "") {
                if (campoSenha.value.length < SENHA_MIN) return dizerErro(`A senha do mestre tem pelo menos ${SENHA_MIN} caracteres (ou deixe vazia).`);
                if (campoSenha.value !== campoRepetir.value) return dizerErro("As duas senhas não são iguais.");
            }
            if (modo === "mestre" && situacao.mestreComSenha && campoSenha.value === "") return dizerErro("Escreva a senha do mestre.");
            if (modo === "jogador-com-senha" && campoSenha.value === "") return dizerErro("Escreva a senha da mesa.");
            ocupado = true;
            atualizar();
            try {
                const senha = modo === "jogador" || (modo === "mestre" && !situacao.mestreComSenha) ? "" : campoSenha.value;
                const r = await pedirJson<RespostaDeEntrada>("/conta/entrar", { nome: campoNome.value, senha });
                if (!r.ok || typeof r.json.token !== "string") {
                    dizerErro(r.json.erro ?? "Não foi possível entrar.");
                    void perguntarSituacao(); // (a mesa pode ter mudado: ganhou mestre, ou o dono pôs ou tirou a senha da mesa)
                    return;
                }
                const sessao: Sessao = { token: r.json.token, nome: r.json.nome ?? campoNome.value.trim() };
                guardarSessao(sessao, lembrar.checked);
                tela.remove();
                resolver(sessao);
            } catch {
                dizerErro("Não consegui falar com o servidor.");
            } finally {
                ocupado = false;
                atualizar();
            }
        };

        void perguntarSituacao();
    });
}
