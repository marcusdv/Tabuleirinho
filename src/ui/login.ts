// =====================================================================
// TELA DE LOGIN (HTML criado aqui): nome + senha curta, só no modo online. A conta existe SÓ no servidor do mestre (o aviso fica na tela).
// Fluxo: o campo "Nome" pergunta ao servidor (`GET /conta/situacao`) se o nome já existe: existe = "Entrar"; não existe = "Criar conta" (com a senha repetida).
// A 1ª conta de uma mesa nova, criada no computador do servidor, é a do MESTRE; antes disso o servidor não deixa ninguém mais criar conta (a tela avisa).
// Se o mestre redefiniu a senha, a pessoa entra com a provisória e a tela pede a senha nova. Toda regra de verdade está no servidor (servidor/contas.ts): aqui só se mostra.
// Todo texto entra por textContent (nunca como HTML).
// =====================================================================

import { cabecalhoDaSessao, guardarSessao, lerSessao, limparSessao, type Sessao } from "../sessao";

interface SituacaoDaMesa {
    mesaAberta: boolean;
    direto: boolean;
    existe: boolean;
    erro?: string;
}
interface RespostaDeEntrada {
    token?: string;
    nome?: string;
    trocarSenha?: boolean;
    erro?: string;
}

const SENHA_MIN = 4; // (o servidor confere de verdade; aqui só evita um pedido à toa)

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
        const campoSenha = el("input", { id: "login-senha", type: "password", maxLength: 100, autocomplete: "current-password", required: true });
        const campoRepetir = el("input", { id: "login-repetir", type: "password", maxLength: 100, autocomplete: "new-password" });
        const olho = el("button", { type: "button", id: "login-olho", textContent: "Mostrar", title: "Mostrar ou esconder a senha" });
        const lembrar = el("input", { id: "login-lembrar", type: "checkbox", checked: true });
        const botao = el("button", { type: "submit", id: "login-entrar", textContent: "Entrar" });
        const mensagemMesa = el("p", { id: "login-mesa" });
        const mensagemErro = el("p", { id: "login-erro" });
        mensagemErro.setAttribute("role", "alert");
        const linhaRepetir = el("label", { id: "login-linha-repetir", hidden: true }, "Repita a senha", campoRepetir);

        const formulario = el(
            "form",
            { id: "login-form", noValidate: true },
            el("label", {}, "Seu nome", campoNome),
            el("label", {}, "Senha", el("span", { className: "login-senha" }, campoSenha, olho)),
            linhaRepetir,
            el("label", { className: "login-lembrar" }, lembrar, " Lembrar neste dispositivo"),
            mensagemErro,
            botao,
        );
        const cartao = el(
            "div",
            { id: "login-cartao" },
            el("h1", { id: "login-titulo", textContent: "Tabuleirinho" }),
            el("p", { id: "login-sub", textContent: aviso !== "" ? aviso : "Entre na mesa com o seu nome e uma senha curta." }),
            mensagemMesa,
            formulario,
            el("p", { id: "login-aviso", textContent: "Esta conta existe só no servidor deste mestre. Ela não vale em outras mesas." }),
            el("details", { id: "login-esqueci" }, el("summary", { textContent: "Esqueci minha senha" }), "Peça ao mestre para redefinir a sua senha. Ele cria uma provisória, e você escolhe a sua ao entrar."),
        );
        if (aviso !== "") cartao.querySelector("#login-sub")?.classList.add("com-aviso");
        tela.append(cartao);
        document.body.append(tela);
        campoNome.focus();

        let situacao: SituacaoDaMesa = { mesaAberta: true, direto: false, existe: false };
        let criar = false;
        let ocupado = false;
        let pergunta = 0;

        const dizerErro = (texto: string): void => {
            mensagemErro.textContent = texto;
        };
        /** Reflete a situação do nome na tela: "Entrar" ou "Criar conta", o campo de repetir a senha e o aviso da mesa. */
        function atualizar(): void {
            criar = campoNome.value.trim() !== "" && !situacao.existe;
            linhaRepetir.hidden = !criar;
            campoSenha.autocomplete = criar ? "new-password" : "current-password";
            botao.textContent = criar ? "Criar conta" : "Entrar";
            const semMestre = !situacao.mesaAberta;
            mensagemMesa.hidden = !semMestre;
            mensagemMesa.textContent = semMestre
                ? situacao.direto
                    ? "Esta mesa ainda não tem mestre. A conta que você criar agora será a do MESTRE."
                    : "O mestre ainda não abriu a mesa. Tente de novo mais tarde."
                : "";
            botao.disabled = ocupado || (semMestre && !situacao.direto);
        }
        async function perguntarSituacao(): Promise<void> {
            const minha = ++pergunta;
            try {
                const r = await pedirJson<SituacaoDaMesa>(`/conta/situacao?nome=${encodeURIComponent(campoNome.value)}`);
                if (minha !== pergunta) return; // (chegou uma resposta mais nova)
                situacao = { mesaAberta: r.json.mesaAberta !== false, direto: r.json.direto === true, existe: r.json.existe === true };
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
            situacao.existe = false; // (até a resposta chegar, trata como nome novo só visualmente)
            atualizar();
        });
        olho.addEventListener("click", () => {
            const mostrar = campoSenha.type === "password";
            for (const c of [campoSenha, campoRepetir]) c.type = mostrar ? "text" : "password";
            olho.textContent = mostrar ? "Esconder" : "Mostrar";
        });

        /** Depois de entrar com uma senha provisória: pede a senha definitiva. */
        function pedirSenhaNova(sessao: Sessao): void {
            formulario.replaceChildren();
            const nova = el("input", { type: "password", maxLength: 100, autocomplete: "new-password", required: true });
            const repetir = el("input", { type: "password", maxLength: 100, autocomplete: "new-password", required: true });
            const erro = el("p", { id: "login-erro" });
            erro.setAttribute("role", "alert");
            const enviar = el("button", { type: "submit", textContent: "Guardar a nova senha" });
            formulario.append(el("p", { id: "login-mesa", textContent: "O mestre redefiniu a sua senha. Escolha a sua." }), el("label", {}, "Nova senha", nova), el("label", {}, "Repita a nova senha", repetir), erro, enviar);
            nova.focus();
            formulario.onsubmit = async (e) => {
                e.preventDefault();
                if (nova.value.length < SENHA_MIN) return void (erro.textContent = `A senha precisa de pelo menos ${SENHA_MIN} caracteres.`);
                if (nova.value !== repetir.value) return void (erro.textContent = "As duas senhas não são iguais.");
                enviar.disabled = true;
                try {
                    const r = await pedirJson<{ erro?: string }>("/conta/senha", { nova: nova.value });
                    if (!r.ok) {
                        erro.textContent = r.json.erro ?? "Não foi possível guardar a senha.";
                        enviar.disabled = false;
                        return;
                    }
                    terminar(sessao);
                } catch {
                    erro.textContent = "Não consegui falar com o servidor.";
                    enviar.disabled = false;
                }
            };
        }
        function terminar(sessao: Sessao): void {
            tela.remove();
            resolver(sessao);
        }

        formulario.onsubmit = async (e) => {
            e.preventDefault();
            if (ocupado) return;
            dizerErro("");
            if (campoNome.value.trim() === "") return dizerErro("Escreva o seu nome.");
            if (campoSenha.value.length < SENHA_MIN) return dizerErro(`A senha precisa de pelo menos ${SENHA_MIN} caracteres.`);
            if (criar && campoSenha.value !== campoRepetir.value) return dizerErro("As duas senhas não são iguais.");
            ocupado = true;
            atualizar();
            try {
                const r = await pedirJson<RespostaDeEntrada>("/conta/entrar", { nome: campoNome.value, senha: campoSenha.value, criar });
                if (!r.ok || typeof r.json.token !== "string") {
                    dizerErro(r.json.erro ?? "Não foi possível entrar.");
                    void perguntarSituacao(); // (talvez o nome tenha sido criado por outra pessoa nesse meio-tempo)
                    return;
                }
                const sessao: Sessao = { token: r.json.token, nome: r.json.nome ?? campoNome.value.trim() };
                guardarSessao(sessao, lembrar.checked);
                if (r.json.trocarSenha === true) pedirSenhaNova(sessao);
                else terminar(sessao);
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
