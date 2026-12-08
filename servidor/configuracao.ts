// =====================================================================
// O ARQUIVO DE CONFIGURAÇÃO DO SERVIDOR: `dados/config.txt` (08/12/2026, pedido do dono: "um arquivo de texto igual ao do Minecraft").
//
//   - Texto simples, uma opção por linha: `chave=valor`. Linhas que começam com # são comentários; linhas vazias são ignoradas.
//   - Hoje há UMA opção: `senha_da_mesa`. Vazia (o padrão) = a mesa NÃO tem senha: os jogadores entram só com um nome.
//     Preenchida = todos os jogadores digitam ESSA senha (a mesma para todos) ao entrar. O mestre continua com a senha dele (servidor/contas.ts).
//   - O arquivo é criado sozinho, já explicado, na primeira vez que o servidor liga. Ele é relido A CADA LOGIN (é pequeno): mudar a senha não exige religar.
//     Quem já entrou continua dentro (a sessão guardada no navegador vale); para tirar alguém, o mestre usa a aba Contas.
//   - Fica na pasta `dados/` (do dono do servidor, fora do git e do pacote; o servidor NUNCA entrega essa pasta ao navegador). A senha fica em texto puro, como no
//     Minecraft: quem lê os arquivos do servidor já é o dono dele.
// =====================================================================

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PASTA_DE_DADOS } from "./dados.ts";

export const ARQUIVO_DE_CONFIGURACAO = (): string => join(PASTA_DE_DADOS, "config.txt");
/** O tamanho máximo da senha da mesa (uma maior é ignorada, com aviso no terminal: a mesa fica SEM senha seria perigoso, então ela fica FECHADA, ver `senhaDaMesa`). */
export const SENHA_DA_MESA_MAX = 100;

const MODELO = `# =====================================================================
# CONFIGURAÇÃO DO TABULEIRINHO
# Este arquivo é do dono do servidor. Linhas que começam com # são comentários.
# Depois de mudar, salve: vale no próximo login (não precisa religar o servidor).
# =====================================================================

# SENHA DA MESA: a senha que TODOS os jogadores digitam para entrar (a mesma para todos).
# Vazia = mesa SEM senha: quem tiver o endereço entra só com um nome.
# Exemplo: senha_da_mesa=abacaxi
# (O mestre continua entrando com a senha dele, só neste computador.)
senha_da_mesa=
`;

/** Cria o `config.txt` explicado, se ainda não existe (ao ligar o servidor). Nunca sobrescreve o do dono. */
export function garantirConfiguracao(): void {
    try {
        if (existsSync(ARQUIVO_DE_CONFIGURACAO())) return;
        mkdirSync(PASTA_DE_DADOS, { recursive: true });
        writeFileSync(ARQUIVO_DE_CONFIGURACAO(), MODELO, { encoding: "utf8", mode: 0o600 }); // (só o dono do computador lê: pode ter a senha)
    } catch (falha) {
        console.warn(`Não consegui criar o config.txt: ${falha instanceof Error ? falha.message : "erro ao gravar"}`);
    }
}

/** Lê as opções do texto: `chave=valor` por linha (a chave sem maiúsculas; o valor sem os espaços das pontas). Exportada para os testes. */
export function lerOpcoes(texto: string): Map<string, string> {
    const opcoes = new Map<string, string>();
    for (const bruta of texto.replace(/^﻿/, "").split(/\r?\n/)) {
        const linha = bruta.trim();
        if (linha === "" || linha.startsWith("#")) continue;
        const igual = linha.indexOf("=");
        if (igual <= 0) continue;
        opcoes.set(linha.slice(0, igual).trim().toLowerCase(), linha.slice(igual + 1).trim());
    }
    return opcoes;
}

/** O que vale agora: a senha da mesa ("" = sem senha) ou `null` = a senha do arquivo é inválida (comprida demais): a mesa fica FECHADA aos jogadores até o dono corrigir. */
export function senhaDaMesa(): string | null {
    let texto: string;
    try {
        texto = readFileSync(ARQUIVO_DE_CONFIGURACAO(), "utf8");
    } catch {
        return ""; // (sem arquivo: sem senha, como no padrão)
    }
    const senha = lerOpcoes(texto).get("senha_da_mesa") ?? "";
    return senha.length > SENHA_DA_MESA_MAX ? null : senha;
}
