// =====================================================================
// DADOS NO DISCO: cada ficha e cada token é UM arquivo JSON (`dados/fichas/<id>.json`, `dados/tokens/<id>.json`), na máquina de
// quem controla o servidor.
//
// A PASTA `dados/` É DO DONO DO SERVIDOR (ele customiza o que há dentro e faz backup). As PASTAS (`dados/fichas/`,
// `dados/tokens/`) existem no projeto e no pacote que se distribui, para o servidor ter onde guardar os itens; mas o
// CONTEÚDO delas NÃO vai para o git, nem para o GitHub, nem para o download do usuário final (ver .gitignore). Dá para
// trocar a pasta de lugar com a variável DADOS (ex.: DADOS=/minha/pasta npm run servidor). O servidor só entrega ao
// navegador a pasta do SITE (dist/), nunca esta.
//
// GRAVAÇÃO ATÔMICA ("tudo ou nada"): gravar direto no arquivo é perigoso, porque se o computador cair no meio ele fica
// pela metade e corrompido. Por isso escrevemos primeiro num arquivo TEMPORÁRIO e, só quando terminou, o RENOMEAMOS para o
// nome definitivo. Renomear é instantâneo: o arquivo real sempre tem a versão antiga inteira ou a nova inteira.
//
// SEGURANÇA: o nome do arquivo é só o `id` (um número que o próprio servidor gera), nunca texto de um jogador, então não
// há como sair da pasta com "../". O nome da PASTA ("fichas", "tokens") é uma constante do código. Ao ligar, o que está no
// disco também é conferido (alguém pode ter editado à mão).
// =====================================================================

import { randomUUID } from "node:crypto";
import { mkdir, readdir, readFile, rename, stat, unlink, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { ID_DE_MAPA } from "../src/protocolo.ts";
import { fileURLToPath } from "node:url";
import { comFormato, FORMATO_ATUAL, migrarArquivo } from "./migracoes.ts";

/** A pasta de dados do servidor (fora do git). Padrão: `dados/` na raiz do projeto, ao lado de `servidor/`. */
export const PASTA_DE_DADOS = resolve(process.env.DADOS ?? join(dirname(fileURLToPath(import.meta.url)), "..", "dados"));

/** As subpastas que existem (uma por tipo de item). */
export type NomeDaPasta = "fichas" | "tokens" | "grupos" | "pecas" | "pastas" | "notas";

/** O único nome de arquivo aceito: um número inteiro positivo e ".json" (ex.: "7.json"). */
const NOME_DE_ARQUIVO = /^([1-9]\d{0,14})\.json$/;

const pastaDe = (nome: NomeDaPasta): string => join(PASTA_DE_DADOS, nome);

/**
 * Lê todos os itens de uma pasta (criando a pasta se não existir). `validar` confere o conteúdo de cada arquivo e devolve o item
 * limpo, ou null. Arquivo estragado, grande demais (`tamanhoMax`, em bytes) ou com id diferente do nome é ignorado, com um aviso.
 * Devolve também o MAIOR id que aparece nos nomes dos arquivos, ignorados inclusive: um arquivo ignorado continua no disco (o dono
 * pode querer consertá-lo à mão), então o id dele NÃO pode ser dado a um item novo, que o sobrescreveria.
 */
export async function carregarPasta<T extends { id: number }>(
    nome: NomeDaPasta,
    validar: (bruto: unknown) => T | null,
    tamanhoMax: number,
): Promise<{ itens: T[]; maiorId: number }> {
    const pasta = pastaDe(nome);
    await mkdir(pasta, { recursive: true });
    const itens: T[] = [];
    let maiorId = 0;
    for (const arquivo of await readdir(pasta)) {
        const caminho = join(pasta, arquivo);
        // Sobra de uma gravação interrompida (o arquivo temporário): pode apagar, o definitivo continua intacto.
        if (arquivo.endsWith(".tmp")) {
            await unlink(caminho).catch(() => undefined);
            continue;
        }
        const achou = NOME_DE_ARQUIVO.exec(arquivo);
        if (!achou) continue; // qualquer outro arquivo na pasta (como o .gitkeep) não é nosso: deixa quieto
        maiorId = Math.max(maiorId, Number(achou[1]));
        try {
            if ((await stat(caminho)).size > tamanhoMax) throw new Error("arquivo grande demais");
            const item = validar(migrarArquivo(nome, JSON.parse(await readFile(caminho, "utf8")) as unknown)); // (o arquivo passa pelas migrações de formato antes da limpeza)
            if (!item || item.id !== Number(achou[1])) throw new Error("conteúdo inválido ou id diferente do nome do arquivo");
            itens.push(item);
        } catch (falha) {
            console.warn(`Item ignorado (${nome}/${arquivo}): ${falha instanceof Error ? falha.message : "erro ao ler"}`);
        }
    }
    return { itens, maiorId };
}

/** Grava (ou sobrescreve) o arquivo do item, de forma atômica. Lança erro se não conseguir. */
export async function gravarNaPasta(nome: NomeDaPasta, item: { id: number }): Promise<void> {
    if (!Number.isSafeInteger(item.id) || item.id < 1) throw new Error("id inválido");
    const pasta = pastaDe(nome);
    await mkdir(pasta, { recursive: true });
    const destino = join(pasta, `${item.id}.json`);
    const temporario = `${destino}.${randomUUID()}.tmp`;
    try {
        // `flush: true` manda o conteúdo de fato para o disco antes de seguir (e só então renomeamos).
        await writeFile(temporario, JSON.stringify(comFormato(item), null, 2) + "\n", { encoding: "utf8", flush: true });
        await rename(temporario, destino);
    } catch (falha) {
        await unlink(temporario).catch(() => undefined); // não deixa lixo para trás
        throw falha;
    }
}

/** O tamanho do tabuleiro (a "mesa"): um arquivo só, `dados/mesa.json`. */
export interface Mesa {
    colunas: number;
    linhas: number;
    acoes?: unknown; // a lista de AÇÕES da mesa (Dano, Cura...); quem lê limpa (`limparAcoes`). Arquivos antigos não têm: valem as de fábrica
    status?: unknown; // a lista de STATUS da mesa (barras: HP etc.); quem lê limpa (`limparStatus`). Arquivos antigos não têm: valem os de fábrica
    grade?: unknown; // a espessura e a cor da grade da mesa (`limparGradeDaMesa` confere ao ler); arquivos antigos não têm: vale o padrão
    iniciativa?: unknown; // a ordem de combate (`lerIniciativa` confere ao ler)
    exemplos?: boolean; // as fichas de exemplo (Goblin e Thorin) já foram criadas uma vez: se o dono as apagar, não voltam
    exemploDeCura?: boolean; // a ficha de exemplo da Clériga Aurora (o token que cura) já foi criada uma vez (marca própria: mesas que já tinham os outros exemplos também a recebem, uma vez)
    exemploDeDados?: boolean; // a ficha de exemplo "Teste de Dados" (uma rolagem de cada dado) já foi criada uma vez (marca própria, como a da Clériga: mesas antigas também a recebem, uma vez)
    mapa?: string | null; // o id do mapa ATUAL na biblioteca (dados/mapas/); null = nenhum; arquivos antigos não têm
    mapasDeExemplo?: boolean; // os mapas de exemplo já foram criados uma vez: se o dono os apagar, não voltam
    mapaDeVisao?: boolean; // a "Caverna (teste de visão)" já foi criada uma vez (sistema de visão, 07/12/2026): se o dono a apagar, não volta
    valores?: unknown; // os valores ATUAIS das variáveis que mudam (ficha -> NOME -> valor); quem lê confere (`definirTodosOsValoresDasFichas`). Arquivos antigos não têm: valem os iniciais
}

/** Lê `dados/mesa.json`. Devolve null se não existe (a mesa começa com o tamanho de fábrica) ou se está estragado (com um aviso; o arquivo fica intacto). */
export async function carregarMesa(): Promise<Mesa | null> {
    const caminho = join(PASTA_DE_DADOS, "mesa.json");
    try {
        const bruto = migrarArquivo("mesa", JSON.parse(await readFile(caminho, "utf8"))) as Record<string, unknown>;
        if (!Number.isSafeInteger(bruto.colunas) || !Number.isSafeInteger(bruto.linhas)) throw new Error("conteúdo inválido");
        return { colunas: bruto.colunas as number, linhas: bruto.linhas as number, ...(Array.isArray(bruto.status) && { status: bruto.status }), ...(Array.isArray(bruto.acoes) && { acoes: bruto.acoes }), ...(typeof bruto.valores === "object" && bruto.valores !== null && !Array.isArray(bruto.valores) && { valores: bruto.valores }), ...(bruto.exemplos === true && { exemplos: true }), ...(bruto.exemploDeCura === true && { exemploDeCura: true }), ...(bruto.exemploDeDados === true && { exemploDeDados: true }), ...(bruto.mapa === null || (typeof bruto.mapa === "string" && ID_DE_MAPA.test(bruto.mapa)) ? { mapa: bruto.mapa } : {}), ...(bruto.mapasDeExemplo === true && { mapasDeExemplo: true }), ...(bruto.mapaDeVisao === true && { mapaDeVisao: true }), ...(typeof bruto.iniciativa === "object" && bruto.iniciativa !== null && { iniciativa: bruto.iniciativa }), ...(bruto.grade !== undefined && { grade: bruto.grade }) }; // (a GRADE faltava aqui: a grade gravada nunca era lida ao ligar; corrigido em 17/11/2026)
    } catch (falha) {
        if ((falha as NodeJS.ErrnoException).code !== "ENOENT") console.warn(`mesa.json ignorado: ${falha instanceof Error ? falha.message : "erro ao ler"}`);
        return null;
    }
}

/** Grava `dados/mesa.json` de forma atômica (o mesmo jeito dos outros arquivos). Lança erro se não conseguir. */
export async function gravarMesa(mesa: Mesa): Promise<void> {
    await mkdir(PASTA_DE_DADOS, { recursive: true });
    const destino = join(PASTA_DE_DADOS, "mesa.json");
    const temporario = `${destino}.${randomUUID()}.tmp`;
    try {
        await writeFile(temporario, JSON.stringify({ formato: FORMATO_ATUAL, colunas: mesa.colunas, linhas: mesa.linhas, ...(mesa.status !== undefined && { status: mesa.status }), ...(mesa.acoes !== undefined && { acoes: mesa.acoes }), ...(mesa.valores !== undefined && { valores: mesa.valores }), ...(mesa.exemplos === true && { exemplos: true }), ...(mesa.exemploDeCura === true && { exemploDeCura: true }), ...(mesa.exemploDeDados === true && { exemploDeDados: true }), ...(mesa.mapa !== undefined && { mapa: mesa.mapa }), ...(mesa.mapasDeExemplo === true && { mapasDeExemplo: true }), ...(mesa.mapaDeVisao === true && { mapaDeVisao: true }), ...(mesa.iniciativa !== undefined && { iniciativa: mesa.iniciativa }), ...(mesa.grade !== undefined && { grade: mesa.grade }) }, null, 2) + "\n", { encoding: "utf8", flush: true });
        await rename(temporario, destino);
    } catch (falha) {
        await unlink(temporario).catch(() => undefined);
        throw falha;
    }
}

/** Apaga o arquivo do item. Se ele já não existe (alguém apagou à mão), tudo bem. Lança erro nos outros problemas. */
export async function apagarDaPasta(nome: NomeDaPasta, id: number): Promise<void> {
    if (!Number.isSafeInteger(id) || id < 1) throw new Error("id inválido");
    await unlink(join(pastaDe(nome), `${id}.json`)).catch((falha: NodeJS.ErrnoException) => {
        if (falha.code !== "ENOENT") throw falha;
    });
}
