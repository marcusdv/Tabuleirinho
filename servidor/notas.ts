// =====================================================================
// NOTAS NO SERVIDOR (06/12/2026): a lista de notas da mesa, os arquivos `dados/notas/<id>.json` e QUEM recebe cada nota.
//
// As regras (quem lê, quem edita, quem exclui) são as de `src/notas.ts`, as mesmas que a interface usa só para esconder botões: aqui elas DECIDEM.
// Cada pessoa só RECEBE as notas que pode ler (uma nota privada de outro jogador nem chega ao navegador dela). Ao mudar o acesso de uma nota, quem
// passou a poder ler recebe "nota" e quem deixou de poder recebe "nota_excluida".
// =====================================================================

import { LIMITE_NOTAS_POR_JOGADOR, TAMANHO_MAX_ARQUIVO_NOTA } from "../src/config.ts";
import { limparNota, mudarNota, novaNota, podeGerenciarNota, podeLerNota, type Nota } from "../src/notas.ts";
import type { PedidoDoCliente } from "../src/protocolo.ts";
import { avisarCada, enviar, type Conexao } from "./conexoes.ts";
import { apagarDaPasta, carregarPasta, gravarNaPasta } from "./dados.ts";

let notas: Nota[] = [];
let proximoId = 1;

/** Quem é a conexão para as regras das notas. */
const quem = (c: Conexao) => ({ usuario: c.usuario, mestre: c.mestre });

/** Lê `dados/notas/` ao ligar o servidor (arquivo estragado é ignorado, e o id dele fica reservado). */
export async function carregarNotas(): Promise<void> {
    const lidas = await carregarPasta("notas", limparNota, TAMANHO_MAX_ARQUIVO_NOTA);
    notas = lidas.itens;
    proximoId = lidas.maiorId + 1;
}

/** As notas que esta conexão pode ler (vão no estado inicial). */
export const notasPara = (c: Conexao): Nota[] => notas.filter((n) => podeLerNota(n, quem(c)));

/** Avisa a TODOS sobre esta nota: quem pode ler recebe a nota inteira; quem não pode, "nota_excluida" (se ela tinha a nota, some; se não tinha, nada acontece). */
function avisarNota(nota: Nota): void {
    avisarCada((c) => (podeLerNota(nota, quem(c)) ? { tipo: "nota", nota } : { tipo: "nota_excluida", id: nota.id }));
}

/** Depois de alguém ganhar ou perder o poder de mestre: refaz a lista de notas dessa conexão (o mestre vê todas). */
export function reenviarNotasDe(c: Conexao): void {
    for (const nota of notas) enviar(c.ws, podeLerNota(nota, quem(c)) ? { tipo: "nota", nota } : { tipo: "nota_excluida", id: nota.id });
}

/** Trata os pedidos das notas (chamado DENTRO da fila de arquivos: um de cada vez, e o arquivo é gravado ANTES de avisar). Devolve o motivo de uma recusa, ou null. */
export async function tratarPedidoDeNota(c: Conexao, pedido: Extract<PedidoDoCliente, { tipo: "criar_nota" | "editar_nota" | "excluir_nota" }>, apelido: string): Promise<string | null> {
    switch (pedido.tipo) {
        case "criar_nota": {
            if (!c.mestre && notas.filter((n) => n.dono === c.usuario).length >= LIMITE_NOTAS_POR_JOGADOR)
                return `Limite de ${LIMITE_NOTAS_POR_JOGADOR} notas por jogador. Apague alguma para criar outra.`;
            const nota = novaNota(proximoId++, pedido.tipoNota, c.mestre ? null : c.usuario, apelido, Date.now());
            await gravarNaPasta("notas", nota);
            notas.push(nota);
            avisarNota(nota);
            return null;
        }
        case "editar_nota": {
            const atual = notas.find((n) => n.id === pedido.id);
            if (!atual || !podeLerNota(atual, quem(c))) return "Essa nota não existe.";
            const feito = mudarNota(atual, { titulo: pedido.titulo, tipo: pedido.tipoNota, fonte: pedido.fonte, tamanhoFonte: pedido.tamanhoFonte, texto: pedido.texto, acesso: pedido.acesso, pessoas: pedido.pessoas, desenho: pedido.desenho }, quem(c), Date.now());
            if (!feito.ok) return feito.erro;
            await gravarNaPasta("notas", feito.nota);
            notas = notas.map((n) => (n.id === atual.id ? feito.nota : n));
            avisarNota(feito.nota);
            return null;
        }
        case "excluir_nota": {
            const atual = notas.find((n) => n.id === pedido.id);
            if (!atual || !podeLerNota(atual, quem(c))) return "Essa nota não existe.";
            if (!podeGerenciarNota(atual, quem(c))) return "Só quem criou a nota (ou o mestre) pode apagá-la.";
            await apagarDaPasta("notas", atual.id);
            notas = notas.filter((n) => n.id !== atual.id);
            avisarCada(() => ({ tipo: "nota_excluida", id: atual.id }));
            return null;
        }
    }
}
