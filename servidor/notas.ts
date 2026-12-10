// =====================================================================
// NOTAS NO SERVIDOR (06/12/2026): a lista de notas da mesa, os arquivos `dados/notas/<id>.json` e QUEM recebe cada nota.
//
// As regras (quem lê, quem edita, quem exclui) são as de `src/notas.ts`, as mesmas que a interface usa só para esconder botões: aqui elas DECIDEM.
// Cada pessoa só RECEBE as notas que pode ler (uma nota privada de outro jogador nem chega ao navegador dela). Ao mudar o acesso de uma nota, quem
// passou a poder ler recebe "nota" e quem deixou de poder recebe "nota_excluida".
// GRUPOS E PASTAS (2ª rodada de 09/12/2026, pedido do dono: "o mesmo padrão de tokens e fichas"): a liberação de um grupo ou de uma pasta (e ser dono da pasta)
// soma-se ao acesso próprio da nota (`quem`, logo abaixo, com `nivelPorGruposEPastas`). Cada JOGADOR recebe a nota com o `nivelExtra` dele (para a interface
// mostrar os botões certos). Quando as liberações ou as pastas mudam, `refazerVisaoDasNotas` reconfere tudo para todos.
// =====================================================================

import { LIMITE_NOTAS_POR_JOGADOR, TAMANHO_MAX_ARQUIVO_NOTA } from "../src/config.ts";
import { pastaEAcima } from "../src/estado.ts";
import { idDaImagemEnviada, limparNota, mudarNota, nivelExtraNaNota, novaNota, podeEditarNota, podeGerenciarNota, podeLerNota, podeUsarTipoDeNota, type Nota, type QuemNaNota } from "../src/notas.ts";
import { nivelPorGruposEPastas } from "../src/permissoes.ts";
import { permissoes } from "./acesso.ts";
import type { NotaDeExemplo } from "../src/exemplosTeste.ts";
import type { PedidoDoCliente } from "../src/protocolo.ts";
import { avisarCada, enviar, type Conexao } from "./conexoes.ts";
import { apagarDaPasta, carregarPasta, gravarNaPasta } from "./dados.ts";
import { apagarImagemDeNota, existeImagemDeNota } from "./imagensNotas.ts";

let notas: Nota[] = [];
let proximoId = 1;

/** Quem é a conexão para as regras das notas: com o nível que os GRUPOS e as PASTAS da nota dão a ela (o mesmo cálculo dos tokens e das fichas). */
const quem = (c: Conexao): QuemNaNota => ({
    usuario: c.usuario,
    mestre: c.mestre,
    extra: (n) => nivelPorGruposEPastas(permissoes, c.usuario, n.grupos, pastaEAcima(n.pasta)),
});
/** A nota como ESTA conexão a recebe: para um jogador, com o `nivelExtra` dele (o que os grupos e as pastas dão); o mestre recebe a nota como está. */
function notaPara(c: Conexao, nota: Nota): Nota {
    if (c.mestre) return nota;
    const extra = nivelExtraNaNota(nota, quem(c));
    return extra === null ? nota : { ...nota, nivelExtra: extra };
}

/** Lê `dados/notas/` ao ligar o servidor (arquivo estragado é ignorado, e o id dele fica reservado). */
export async function carregarNotas(): Promise<void> {
    const lidas = await carregarPasta("notas", limparNota, TAMANHO_MAX_ARQUIVO_NOTA);
    notas = lidas.itens;
    proximoId = lidas.maiorId + 1;
}

/**
 * Cria as NOTAS DE EXEMPLO numa mesa NOVA (08/12/2026, pedido do dono; a lista é `NOTAS_DE_EXEMPLO`, src/exemplosTeste.ts, a mesma do site de teste). Cada uma é do
 * MESTRE e todos podem ler. Passa por `limparNota` (a mesma conferência de um arquivo lido do disco): uma entrada fora das regras é ignorada, não gravada.
 */
export async function criarNotasDeExemplo(lista: readonly NotaDeExemplo[]): Promise<void> {
    for (const exemplo of lista) {
        const nota = novaNota(proximoId++, exemplo.tipo, null, "", Date.now());
        nota.titulo = exemplo.titulo;
        nota.texto = exemplo.texto;
        if (exemplo.fonte) nota.fonte = exemplo.fonte;
        if (exemplo.imagem) nota.imagem = exemplo.imagem;
        if (exemplo.nome) nota.nome = exemplo.nome;
        nota.acesso = "leitura"; // (todos podem ler)
        const conferida = limparNota(nota);
        if (!conferida) {
            console.warn(`Nota de exemplo "${exemplo.nome ?? exemplo.titulo}" ignorada (fora das regras).`);
            continue;
        }
        await gravarNaPasta("notas", conferida);
        notas.push(conferida);
    }
}

/** Os ids das imagens ENVIADAS que alguma nota usa (ao ligar, as outras são apagadas: servidor/imagensNotas.ts). */
export const imagensEmUso = (): Set<string> => new Set(notas.flatMap((n) => idDaImagemEnviada(n.imagem) ?? []));

/** Esta pessoa pode RECEBER a imagem enviada `id`? O mestre, sempre; os outros, se podem LER alguma nota que a usa (08/12/2026). */
export const podeVerImagemDeNota = (id: string, quemPede: QuemNaNota): boolean => quemPede.mestre || notas.some((n) => idDaImagemEnviada(n.imagem) === id && podeLerNota(n, quemPede));

/** Se a imagem enviada que a nota usava não é mais usada por nenhuma nota, apaga o arquivo. */
async function largarImagemSeSobrou(imagemAntiga: string): Promise<void> {
    const id = idDaImagemEnviada(imagemAntiga);
    if (id !== null && !imagensEmUso().has(id)) await apagarImagemDeNota(id);
}

/** As notas que esta conexão pode ler (vão no estado inicial). */
export const notasPara = (c: Conexao): Nota[] => notas.filter((n) => podeLerNota(n, quem(c))).map((n) => notaPara(c, n));

/** Avisa a TODOS sobre esta nota: quem pode ler recebe a nota inteira; quem não pode, "nota_excluida" (se ela tinha a nota, some; se não tinha, nada acontece). */
function avisarNota(nota: Nota): void {
    avisarCada((c) => (podeLerNota(nota, quem(c)) ? { tipo: "nota", nota: notaPara(c, nota) } : { tipo: "nota_excluida", id: nota.id }));
}

/**
 * Depois de uma mudança que afeta QUEM VÊ as notas pelos grupos ou pelas pastas (liberar um grupo ou uma pasta, mover ou apagar uma pasta, virar mestre...):
 * cada um recebe de novo as notas que pode ler (e perde as que não pode mais). Chamado junto com a reconferência dos tokens e das fichas.
 */
export function refazerVisaoDasNotas(): void {
    for (const nota of notas) avisarNota(nota);
}

/** Grava e avisa uma nota mudada (por pasta ou grupo): troca na lista, grava o arquivo e conta a todos. */
async function gravarEAvisar(nova: Nota): Promise<void> {
    await gravarNaPasta("notas", nova);
    notas = notas.map((n) => (n.id === nova.id ? nova : n));
    avisarNota(nova);
}

/**
 * ARRASTAR notas para uma pasta (ou para a raiz: null). Como nos tokens e nas fichas: quem não é mestre só move as notas que pode EDITAR, e só para uma pasta onde
 * pode editar (`podeEditarPasta`, conferido por quem chama, servidor.ts). Chamado DENTRO da fila de arquivos. Devolve o motivo de uma recusa, ou null.
 */
export async function moverNotasParaPasta(c: Conexao, ids: readonly number[], pasta: number | null): Promise<string | null> {
    const permitidas = notas.filter((n) => ids.includes(n.id) && podeLerNota(n, quem(c)) && podeEditarNota(n, quem(c)));
    if (permitidas.length === 0) return "Você não tem permissão para isso.";
    for (const nota of permitidas) if (nota.pasta !== pasta) await gravarEAvisar({ ...nota, pasta });
    return null;
}

/** Uma PASTA de notas foi apagada: as notas que estavam nela SOBEM para a pasta de cima (`pai`; nenhuma nota é apagada). Chamado dentro da fila de arquivos. */
export async function notasSobemDaPasta(id: number, pai: number | null): Promise<void> {
    for (const nota of notas.filter((n) => n.pasta === id)) await gravarEAvisar({ ...nota, pasta: pai });
}

/** Um GRUPO foi apagado: sai de todas as notas que o tinham (as notas ficam). Chamado dentro da fila de arquivos. */
export async function tirarGrupoDasNotas(grupo: number): Promise<void> {
    for (const nota of notas.filter((n) => n.grupos.includes(grupo))) await gravarEAvisar({ ...nota, grupos: nota.grupos.filter((g) => g !== grupo) });
}

/** Depois de alguém ganhar ou perder o poder de mestre: refaz a lista de notas dessa conexão (o mestre vê todas). */
export function reenviarNotasDe(c: Conexao): void {
    for (const nota of notas) enviar(c.ws, podeLerNota(nota, quem(c)) ? { tipo: "nota", nota: notaPara(c, nota) } : { tipo: "nota_excluida", id: nota.id });
}

/** Trata os pedidos das notas (chamado DENTRO da fila de arquivos: um de cada vez, e o arquivo é gravado ANTES de avisar). Devolve o motivo de uma recusa, ou null. */
export async function tratarPedidoDeNota(c: Conexao, pedido: Extract<PedidoDoCliente, { tipo: "criar_nota" | "editar_nota" | "excluir_nota" | "mostrar_nota" }>, apelido: string): Promise<string | null> {
    switch (pedido.tipo) {
        case "criar_nota": {
            if (!podeUsarTipoDeNota(pedido.tipoNota, quem(c))) return "Só o mestre cria notas de imagem.";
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
            // Uma imagem ENVIADA tem de existir aqui (o mestre a enviou antes, por POST /notas-imagens).
            const novaEnviada = pedido.imagem === undefined ? null : idDaImagemEnviada(pedido.imagem);
            if (novaEnviada !== null && !existeImagemDeNota(novaEnviada)) return "Essa imagem não está no servidor. Envie de novo.";
            const feito = mudarNota(atual, { titulo: pedido.titulo, nome: pedido.nome, tipo: pedido.tipoNota, fonte: pedido.fonte, tamanhoFonte: pedido.tamanhoFonte, texto: pedido.texto, acesso: pedido.acesso, pessoas: pedido.pessoas, desenho: pedido.desenho, imagem: pedido.imagem, grupos: pedido.grupos }, quem(c), Date.now());
            if (!feito.ok) return feito.erro;
            await gravarNaPasta("notas", feito.nota);
            notas = notas.map((n) => (n.id === atual.id ? feito.nota : n));
            avisarNota(feito.nota);
            if (feito.nota.imagem !== atual.imagem) await largarImagemSeSobrou(atual.imagem); // (trocou de imagem: a antiga, se ninguém mais usa, sai do disco)
            return null;
        }
        case "excluir_nota": {
            const atual = notas.find((n) => n.id === pedido.id);
            if (!atual || !podeLerNota(atual, quem(c))) return "Essa nota não existe.";
            if (!podeGerenciarNota(atual, quem(c))) return "Só quem criou a nota (ou o mestre) pode apagá-la.";
            await apagarDaPasta("notas", atual.id);
            notas = notas.filter((n) => n.id !== atual.id);
            avisarCada(() => ({ tipo: "nota_excluida", id: atual.id }));
            await largarImagemSeSobrou(atual.imagem); // (a imagem enviada desta nota, se nenhuma outra a usa)
            return null;
        }
        case "mostrar_nota": {
            // MOSTRAR AOS JOGADORES (08/12/2026, pedido do dono): só o MESTRE. Para todos poderem LER (e receber a imagem), uma nota PRIVADA passa a "Todos leem";
            // depois, todos (menos quem pediu) recebem "nota_mostrada" e a janela da nota abre na tela deles.
            const atual = notas.find((n) => n.id === pedido.id);
            if (!atual || !podeLerNota(atual, quem(c))) return "Essa nota não existe.";
            if (!c.mestre) return "Só o mestre mostra uma nota aos jogadores.";
            if (atual.acesso === "privada") {
                const aberta: Nota = { ...atual, acesso: "leitura", atualizada: Date.now() };
                await gravarNaPasta("notas", aberta);
                notas = notas.map((n) => (n.id === atual.id ? aberta : n));
                avisarNota(aberta); // (a nota chega a todos ANTES do pedido de abrir)
            }
            avisarCada((x) => (x === c ? null : { tipo: "nota_mostrada", id: atual.id }));
            return null;
        }
    }
}
