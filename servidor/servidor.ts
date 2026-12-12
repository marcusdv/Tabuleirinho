// =====================================================================
// SERVIDOR do Tabuleirinho (PROTÓTIPO). Rodar: `npm run servidor`.
//
// O que ele faz:
//   1) ENTREGA O SITE: serve a pasta `dist/` (o resultado de `npm run build`). No desenvolvimento, quem entrega o
//      site é o Vite (porta 5173), que repassa o endereço /ws para cá.
//   2) FALA COM OS NAVEGADORES por WEBSOCKET (/ws): uma conexão que fica aberta nos dois sentidos.
//   3) É O DONO DO ESTADO DA MESA: os navegadores só PEDEM mudanças; o servidor valida, aplica (com as MESMAS funções
//      de src/estado.ts que o navegador usa) e AVISA todo mundo (ver src/protocolo.ts).
//
// Neste protótipo só estas coisas passam pelo servidor: os TOKENS (criar, editar, excluir, soltar no mapa ou na bolsa), o chat, os
// dados e CRIAR FICHAS. Tokens e fichas são GRAVADOS: um arquivo JSON por item na pasta `dados/` (ver servidor/dados.ts); o resto
// (chat, tamanho do tabuleiro) vive na memória e some ao reiniciar. Sem login, sem permissões (qualquer um mexe em tudo), uma mesa só.
//
// SEGURANÇA (regras no BRAINSTORM.md): tudo que chega é dado NÃO confiável. Aqui: a forma do pedido é conferida
// (`lerPedido`), o sentido é conferido pelas regras compartilhadas (`posicaoValida`, `rolagemValida`, o limite do
// chat...), o sorteio é do servidor (`crypto.randomInt`), há limite de frequência e de tamanho, a origem da conexão é
// conferida, e os arquivos do site só saem da pasta `dist/` (nada de `../`). Nunca se usa `eval`.
// =====================================================================

import type { DadosDaArea } from "../src/areas.ts";
import { randomInt, timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { networkInterfaces } from "node:os";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { ARQUIVO_DE_CONFIGURACAO, garantirConfiguracao, senhaDaMesa } from "./configuracao.ts";
import { anotarAcesso, apagarConta, carregarContas, contaDaSessao, contaDoId, contaDoMestre, encerrarSessao, encerrarSessoesDe, entrar, mudarSenha, situacaoDoNome, temMestre, temSenha, type Conta } from "./contas.ts";
import { dirname, extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { WebSocket, WebSocketServer, type RawData } from "ws";
import {
    MAX_CARACTERES_TEXTO_FICHA,
    MAX_FICHAS,
    MAX_GRUPOS,
    MAX_MENSAGENS_POR_SEGUNDO,
    SEGUNDOS_BATIMENTO,
    MS_ENTRE_ENVIOS_REGUA,
    MAX_CONDICOES,
    MS_MIN_ENTRE_PINGS,
    MS_RECARGA_PING,
    RAJADA_PINGS,
    MS_RECARGA_CHAT,
    MS_RECARGA_ROLAGEM,
    RAJADA_CHAT,
    RAJADA_ROLAGENS,
    MAX_PECAS,
    MAX_TOKENS,
    MS_ESPERA_GRAVACAO_TOKEN,
    PORTA_SERVIDOR,
    SEGUNDOS_PARA_ENTRAR,
    TAMANHO_MAX_ARQUIVO_FICHA,
    TAMANHO_MAX_ARQUIVO_GRUPO,
    TAMANHO_MAX_ARQUIVO_PASTA,
    TAMANHO_MAX_ARQUIVO_TOKEN,
    TAMANHO_MAX_MENSAGEM_REDE,
    MAX_BYTES_MAPA,
    MAX_BYTES_IMAGEM_NOTA,
    MAX_NIVEIS_PASTA,
    MAX_MAPAS_PARA_DESFAZER,
    SEGUNDOS_DESFAZER_MAPA,
    COR_GRUPO_JOGADOR,
    NOME_GRUPO_JOGADOR,
    MAX_PONTOS_DA_LINHA_DE_PAREDE,
    TOLERANCIA_APAGAR_PAREDE,
} from "../src/config.ts";
import { rolarDados } from "../src/dados.ts";
import {
    adicionarMensagem,
    adicionarRolagem,
    adicionarCartaoDeFicha,
    adicionarRolagemDeFicha,
    tokenDaRolagem,
    rolarIniciativaDoToken,
    montarPeca,
    pecasDoModelo,
    motivoFichaOcupada,
    restaurarEstadoDaPeca,
    buscarToken,
    colocarToken,
    definirFichas,
    definirGrupos,
    definirPastas,
    montarPasta,
    receberPasta,
    excluirPasta,
    moverParaPasta,
    podeMoverPasta,
    pastaValida,
    limparNomeDePasta,
    pastaEAcima,
    aplicarAcao,
    aplicarAcaoEmVarios,
    definirCondicao,
    aplicarResultado,
    rolarDaFichaComSeguinte,
    aplicarResultadoEmVarios,
    avisoDosPulados,
    totalDaRolagem,
    efeitoDaRolagem,
    tipoDoEfeitoDaRolagem,
    tokenQueRolou,
    type ResultadoDeAcao,
    ajustarValorDaFicha,
    aplicarStatusDaMesaAosTokens,
    definirTodosOsValoresDasFichas,
    motivoParaNaoColocar,
    sincronizarValoresDaFicha,
    todosOsValoresDasFichas,
    valoresAtuaisDaFicha,
    valoresDaFichaComoObjeto,
    carregarAcoesDaMesa,
    carregarStatusDaMesa,
    definirAcoesDaMesa,
    frasePraChatDaAcao,
    definirStatusDaMesa,
    statusDeFabricaComJogador,
    definirGradeDaMesa,
    type GradeDaMesa,
    definirTamanhoTabuleiro,
    definirTokens,
    editarToken,
    estado,
    excluirFicha,
    excluirTokenComPecas,
    alternarCondicao,
    definirMapaAtual,
    fichaExiste,
    excluirGrupo,
    fichaValida,
    grupoValido,
    guardarToken,
    montarEdicaoDaFicha,
    montarEdicaoDoGrupo,
    montarFicha,
    montarDuplicataDeFicha,
    montarGrupo,
    montarMarcacaoDaFicha,
    montarToken,
    montarDuplicata,
    normalizarAbas,
    normalizarNomeFicha,
    posicaoValida,
    receberFicha,
    receberGrupo,
    receberToken,
    rolagemValida,
    tokenValido,
    type Ficha,
    type Token,
} from "../src/estado.ts";
import { aplicarAcaoDaIniciativa, definirIniciativa, iniciativaComoObjeto } from "../src/iniciativa.ts";
import {
    ABAS_THORIN,
    IMAGEM_GOBLIN,
    NOME_CLERIGA,
    NOME_DADOS,
    NOME_GOBLIN,
    NOME_THORIN,
    TEXTO_CLERIGA,
    TEXTO_DADOS,
    TEXTO_GOBLIN,
} from "../src/exemplos.ts";
import { FICHAS_DE_TESTE, NOTAS_DE_EXEMPLO } from "../src/exemplosTeste.ts"; // (os personagens e monstros do site de teste da Vercel: também entram numa mesa nova, 08/12/2026)
import {
    analisarAbas,
    rolarCartaoDaAnalise,
    rolarConta,
    type AnaliseDaFicha,
} from "../src/formulas.ts";
import type { ValorDeStatus } from "../src/estado.ts";
import { gastar, novoBalde, passouOIntervalo, type Balde } from "../src/limite.ts";
import {
    CONDICOES,
    CONDICOES_DE_FABRICA,
    copiarCondicoes,
    definirCondicoes,
    ordenarCondicoes,
    podeExcluirCondicao,
} from "../src/condicoes.ts";
import { carregarCondicoes, gravarCondicoes } from "./condicoes.ts";
import {
    estaBanido,
    limparAcessosDe,
    idDeUsuarioDoNome,
    LIMITE_MAXIMO_POR_JOGADOR,
    podeEditar,
    podeExcluir,
    podeLer,
    temPoderDeMestre,
    type NivelEfetivo,
    type TipoDeItem,
    nivelNaPasta,
} from "../src/permissoes.ts";
import {
    adicionarDesenhoNoMapa,
    apagarDesenhosDoMapa,
    carregarDesenhos,
    desenhosDoMapa,
    gravarDesenhosPendentes,
} from "./desenhos.ts";
import {
    carregarPermissoes,
    definirDono,
    esquecerItem,
    gravarPermissoes,
    motivoDoLimite,
    nivelDoUsuario,
    permissoes,
} from "./acesso.ts";
import {
    lerPedido,
    limparApelido,
    type EventoDoServidor,
    type Jogador,
    type PedidoDoCliente,
    type RegistroDeMapa,
} from "../src/protocolo.ts";
import {
    acharMapa,
    apagarMapa,
    definirQuemVeMapa,
    caminhoDoMapa,
    carregarMapas,
    criarMapasDeExemplo,
    guardarMapa,
    lerArquivoDoMapa,
    listaDeMapas,
    mapasSobemDaPasta,
    organizarMapas,
    restaurarMapa,
    tirarGrupoDosMapas,
    TIPO_MIME,
} from "./mapas.ts";
import { enviarBackup, instrucoesDoBackup } from "./backup.ts";
import {
    ajustarFogAoTamanho,
    ativarFog,
    desativarFog,
    pintarFog,
    preencherFog,
    esquecerFog,
    carregarFog,
    gravarFogAgora,
    fogDoMapa,
    restaurarFog,
    type FogDoMapa,
} from "./fog.ts";
import { carregarExplorado, esquecerExploradoDoMapa, gravarExploradoAgora } from "./explorado.ts";
import { alternarPortaPerto, apagarColunasEm, apagarLuzesEm, apagarFoco, apagarParedesPerto, carregarParedes, criarColuna, criarFoco, criarParedes, focoDoMapa, mudarFoco, definirLuzDoToken, esquecerParedesDoMapa, gravarParedesAgora, limparArea, limparColunas, limparLuzes, limparParedes, pintarArea, restaurarBloqueio } from "./paredes.ts";
import { mascaraDoTexto } from "../src/fog.ts";
import { paredesDaLinha } from "../src/visao.ts";
import {
    apagarDaPasta,
    carregarMesa,
    carregarPasta,
    gravarMesa,
    gravarNaPasta,
    PASTA_DE_DADOS,
    type NomeDaPasta,
} from "./dados.ts";

import { filaDeArquivos, naFilaDeArquivos } from "./fila.ts";
import { carregarNotas, criarNotasDeExemplo, imagensEmUso, moverNotasParaPasta, notasPara, notasSobemDaPasta, podeVerImagemDeNota, refazerVisaoDasNotas, tirarGrupoDasNotas, tratarPedidoDeNota } from "./notas.ts";
import { apagarImagensSemNota, arquivoDaImagemDeNota, carregarImagensDeNotas, guardarImagemDeNota } from "./imagensNotas.ts";
import {
    type Conexao,
    SEM_LIMITE_SPAM,
    podeRolar,
    podeEscrever,
    conexoes,
    novoIdDeConexao,
    listaDeJogadores,
    enviar,
    avisarTodos,
    erro,
    avisarCada,
} from "./conexoes.ts";
import {
    mapaAtual,
    mapaDaConexao,
    mapaDoUsuario,
    irParaMapa,
    tamanhoDoMapa,
    gradeDoMapa,
    comCenaDe,
    definirMapaDoMestre,
    configDaCena,
    lembrarTamanhoDaCena,
    lembrarGradeDaCena,
    esquecerCena,
    carregarCenas,
    restaurarCena,
    type ConfigDaCena,
} from "./cenas.ts";
import {
    SEM_PERMISSAO,
    avisarMensagem,
    mensagemVisivelPara,
    mensagensVisiveisPara,
    podeNoToken,
    podeNaFicha,
    valoresParaConexao,
    avisarValoresDoToken,
    bibliotecaParaConexao,
    avisarMapaDe,
    avisarMapaAtual,
    avisarJogadores,
    avisarMapasDefinidos,
    tokenParaConexao,
    tokenParaConexaoSemEstrela,
    fichaParaConexao,
    sincronizarVisaoDe,
    sincronizarVisaoDeTodos,
    avisarPermissoes,
    avisarContas,
    atualizarPapeisConectados,
    avisarToken,
    avisarFicha,
    valoresVisiveisPara,
    avisarValoresDaFicha,
    semPermissaoNoMapa,
    pastaParaConexao,
    avisarPasta,
    avisarFogDoMapa,
    avisarFogPintado,
    desenhoOcultoPara,
    desenhosVisiveisPara,
    enviarFogDe,
    enviarVisaoDe,
    avisarParedesDoMapa,
    atualizarVisaoDoMestre,
    atualizarVisaoDosMestres,
    atualizarVisaoDe,
    pecaOcultaPelaFog,
    reconciliarTodos,
    pontoOcultoPara,
    avisarLuzesDosTokens,
    avisarFocosDoMapa,
} from "./visao.ts";
import { carregarPreferencias, definirFavoritoDe } from "./preferencias.ts";

// A pasta do site: `dist/` (o resultado de `npm run build`). Dá para trocar com a variável SITE (ex.: SITE=/outra/pasta npm run servidor).
const PASTA_DO_SITE = resolve(process.env.SITE ?? resolve(dirname(fileURLToPath(import.meta.url)), "..", "dist"));

// ---------------------------------------------------------------------
// 1) O SITE (arquivos estáticos de dist/)
// ---------------------------------------------------------------------

const TIPOS_DE_ARQUIVO: Record<string, string> = {
    ".html": "text/html; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon",
};

function responder(resposta: ServerResponse, status: number, texto: string): void {
    resposta.writeHead(status, { "content-type": "text/plain; charset=utf-8" });
    resposta.end(texto);
}

/**
 * A conexão veio do PRÓPRIO COMPUTADOR do servidor (127.0.0.1)? Atrás de um TÚNEL (cloudflared, ngrok) toda conexão chega de 127.0.0.1, mas o túnel acrescenta cabeçalhos com o
 * endereço de verdade (`Cf-Connecting-Ip`, `X-Forwarded-For`): com eles, a conexão NÃO é do próprio computador (era por isso que, no túnel, todo mundo virava mestre).
 */
function veioDoProprioComputador(requisicao: IncomingMessage): boolean {
    const c = requisicao.headers;
    if (c["cf-connecting-ip"] || c["x-forwarded-for"] || c["forwarded"] || c["x-real-ip"]) return false;
    const endereco = requisicao.socket.remoteAddress;
    return endereco === "127.0.0.1" || endereco === "::1" || endereco === "::ffff:127.0.0.1";
}

/**
 * A CONTA de quem fez o pedido: o token da sessão vem em `?token=` (o WebSocket do navegador não consegue mandar cabeçalhos) ou em `Authorization: Bearer <token>` (pedidos HTTP).
 * null = sem token, token que não vale mais ou conta apagada.
 */
function contaDaRequisicao(requisicao: IncomingMessage): Conta | null {
    let token: string | null = null;
    const autorizacao = requisicao.headers.authorization;
    if (typeof autorizacao === "string" && autorizacao.startsWith("Bearer ")) token = autorizacao.slice(7).trim();
    if (token === null) {
        try {
            token = new URL(requisicao.url ?? "/", "http://local").searchParams.get("token");
        } catch {
            /* sem token */
        }
    }
    return token === null ? null : contaDaSessao(token);
}

/**
 * O PAPEL vem SEMPRE da conta (23/11/2026; antes vinha do endereço, `?papel=`, que foi removido junto com a `SENHA_MESA`): sem sessão válida a conexão é recusada.
 * O mestre continua só pelo computador do servidor, mesmo que o token vaze. Devolve o papel, ou o MOTIVO da recusa.
 */
function papelDaRequisicao(requisicao: IncomingMessage): { papel: "mestre" | "jogador" } | { recusa: string } {
    const conta = contaDaRequisicao(requisicao);
    if (conta === null) return { recusa: "Sessão inválida. Entre de novo com o seu nome e a sua senha." };
    if (!conta.mestre && !temPoderDeMestre(permissoes, conta.id) && estaBanido(permissoes, conta.id)) return { recusa: "Você foi banido desta mesa." };
    if (!conta.mestre) return { papel: "jogador" };
    return veioDoProprioComputador(requisicao) ? { papel: "mestre" } : { recusa: "O mestre só entra pelo computador do servidor." };
}

/** Atende o envio de mapas e o backup por HTTP: só o mestre (a sessão do pedido, vinda do computador do servidor). */
function ehMestre(requisicao: IncomingMessage): boolean {
    const resultado = papelDaRequisicao(requisicao);
    return "papel" in resultado && resultado.papel === "mestre";
}

function responderJson(resposta: ServerResponse, status: number, corpo: unknown): void {
    resposta.writeHead(status, {
        "content-type": "application/json; charset=utf-8",
        "x-content-type-options": "nosniff",
    });
    resposta.end(JSON.stringify(corpo));
}

/**
 * Os MAPAS pelo HTTP (a imagem NUNCA vai pelo WebSocket, que recusa mensagens grandes):
 *   - POST /mapas?nome=...  o MESTRE envia uma imagem (o corpo é a imagem pura). Confere o mestre, a origem do pedido, o tamanho enquanto lê (corta assim que passa do limite) e depois o tipo e os pixels (servidor/mapas.ts).
 *   - GET /mapas/<id>       entrega a imagem de um mapa da biblioteca: o id vem do registro (16 caracteres hexadecimais), o tipo do conteúdo é o da imagem conferida, e o navegador não pode "adivinhar" outro (nosniff).
 * Devolve true se o pedido era de mapas (e já foi respondido).
 */
async function tratarMapas(requisicao: IncomingMessage, resposta: ServerResponse): Promise<boolean> {
    let url: URL;
    try {
        url = new URL(requisicao.url ?? "/", "http://local");
    } catch {
        return false;
    }
    const caminho = url.pathname;
    if (caminho === "/mapas" && requisicao.method === "POST") {
        if (!ehMestre(requisicao))
            return (responderJson(resposta, 403, { erro: "Só o mestre pode enviar mapas." }), true);
        if (!origemPermitida(requisicao))
            return (responderJson(resposta, 403, { erro: "Origem não permitida." }), true);
        const declarado = Number(requisicao.headers["content-length"]);
        if (Number.isFinite(declarado) && declarado > MAX_BYTES_MAPA) {
            requisicao.resume();
            return (
                responderJson(resposta, 413, {
                    erro: `Imagem grande demais (${(declarado / 1048576).toFixed(1)} MB): o máximo é ${MAX_BYTES_MAPA / 1048576} MB.`,
                }),
                true
            );
        }
        const pedacos: Buffer[] = [];
        let total = 0;
        let estourou = false;
        await new Promise<void>((pronto) => {
            requisicao.on("data", (parte: Buffer) => {
                if (estourou) return;
                total += parte.length;
                if (total > MAX_BYTES_MAPA) {
                    estourou = true; // (para de guardar na memória; o resto do corpo é descartado)
                    pedacos.length = 0;
                    return;
                }
                pedacos.push(parte);
            });
            requisicao.on("end", () => pronto());
            requisicao.on("error", () => pronto());
            requisicao.on("close", () => pronto());
        });
        if (estourou)
            return (
                responderJson(resposta, 413, {
                    erro: `Imagem grande demais: o máximo é ${MAX_BYTES_MAPA / 1048576} MB.`,
                }),
                true
            );
        const resultado = await guardarMapa(Buffer.concat(pedacos), url.searchParams.get("nome"));
        if (!resultado.ok) return (responderJson(resposta, 400, { erro: resultado.erro }), true);
        console.log(
            `Mapa enviado: "${resultado.valor.nome}" (${resultado.valor.largura}×${resultado.valor.altura}, ${(resultado.valor.bytes / 1048576).toFixed(1)} MB)`,
        );
        avisarMapasDefinidos();
        return (responderJson(resposta, 201, resultado.valor), true);
    }
    const achou = /^\/mapas\/([0-9a-f]{16})$/.exec(caminho);
    if (achou && (requisicao.method === "GET" || requisicao.method === "HEAD")) {
        const arquivo = caminhoDoMapa(achou[1]);
        if (!arquivo) return (responder(resposta, 404, "Mapa não encontrado."), true);
        try {
            const conteudo = await readFile(arquivo.caminho);
            resposta.writeHead(200, {
                "content-type": TIPO_MIME[arquivo.tipo],
                "content-length": conteudo.length,
                "x-content-type-options": "nosniff",
                "cache-control": "public, max-age=31536000, immutable", // (o id nunca muda de imagem: o navegador pode guardar)
            });
            resposta.end(requisicao.method === "HEAD" ? undefined : conteudo);
        } catch {
            responder(resposta, 404, "Mapa não encontrado.");
        }
        return true;
    }
    return false;
}

/** Quem fez o pedido HTTP, para as regras das NOTAS: o id da conta e se age como MESTRE (o papel de mestre, ou o PODER de mestre dado a um jogador: a mesma regra das conexões). null = sem sessão válida ou banido. */
function quemNasNotasPelaRequisicao(requisicao: IncomingMessage): { usuario: string; mestre: boolean } | null {
    const conta = contaDaRequisicao(requisicao);
    const papel = papelDaRequisicao(requisicao);
    if (conta === null || !("papel" in papel)) return null;
    return { usuario: conta.id, mestre: papel.papel === "mestre" || temPoderDeMestre(permissoes, conta.id) };
}

/** Lê o CORPO do pedido até `maximo` bytes. Passou disso: para de guardar (o resto é descartado) e devolve null. */
async function lerCorpoLimitado(requisicao: IncomingMessage, maximo: number): Promise<Buffer | null> {
    const pedacos: Buffer[] = [];
    let total = 0;
    let estourou = false;
    await new Promise<void>((pronto) => {
        requisicao.on("data", (parte: Buffer) => {
            if (estourou) return;
            total += parte.length;
            if (total > maximo) {
                estourou = true;
                pedacos.length = 0;
                return;
            }
            pedacos.push(parte);
        });
        requisicao.on("end", () => pronto());
        requisicao.on("error", () => pronto());
        requisicao.on("close", () => pronto());
    });
    return estourou ? null : Buffer.concat(pedacos);
}

/**
 * As IMAGENS DAS NOTAS DE IMAGEM pelo HTTP (08/12/2026; como os mapas, a imagem NUNCA vai pelo WebSocket):
 *   - POST /notas-imagens          o MESTRE envia uma imagem (o corpo é a imagem pura); devolve { id }. Depois, a nota passa a usá-la com "editar_nota" (imagem: "enviada:<id>").
 *   - GET /notas-imagens/<id>      entrega a imagem SÓ a quem pode ler uma nota que a usa (ou ao mestre). O navegador manda o token em `?token=` (uma <img> não manda cabeçalhos).
 * Devolve true se o pedido era deste caminho (e já foi respondido).
 */
async function tratarImagensDeNotas(requisicao: IncomingMessage, resposta: ServerResponse): Promise<boolean> {
    let url: URL;
    try {
        url = new URL(requisicao.url ?? "/", "http://local");
    } catch {
        return false;
    }
    const caminho = url.pathname;
    if (caminho === "/notas-imagens" && requisicao.method === "POST") {
        const quem = quemNasNotasPelaRequisicao(requisicao);
        if (!quem?.mestre) return (responderJson(resposta, 403, { erro: "Só o mestre envia imagens de nota." }), true);
        if (!origemPermitida(requisicao)) return (responderJson(resposta, 403, { erro: "Origem não permitida." }), true);
        const declarado = Number(requisicao.headers["content-length"]);
        if (Number.isFinite(declarado) && declarado > MAX_BYTES_IMAGEM_NOTA) {
            requisicao.resume();
            return (responderJson(resposta, 413, { erro: `Imagem grande demais: o máximo é ${MAX_BYTES_IMAGEM_NOTA / 1048576} MB.` }), true);
        }
        const corpo = await lerCorpoLimitado(requisicao, MAX_BYTES_IMAGEM_NOTA);
        if (corpo === null) return (responderJson(resposta, 413, { erro: `Imagem grande demais: o máximo é ${MAX_BYTES_IMAGEM_NOTA / 1048576} MB.` }), true);
        const resultado = await guardarImagemDeNota(corpo);
        if (!resultado.ok) return (responderJson(resposta, 400, { erro: resultado.erro }), true);
        console.log(`Imagem de nota enviada (${(corpo.length / 1048576).toFixed(1)} MB).`);
        return (responderJson(resposta, 201, resultado.valor), true);
    }
    const achou = /^\/notas-imagens\/([0-9a-f]{16})$/.exec(caminho);
    if (achou && (requisicao.method === "GET" || requisicao.method === "HEAD")) {
        const quem = quemNasNotasPelaRequisicao(requisicao);
        const arquivo = arquivoDaImagemDeNota(achou[1]);
        // (sem permissão ou sem a imagem, a MESMA resposta: quem não pode ver não descobre se a imagem existe)
        if (!quem || !arquivo || !podeVerImagemDeNota(achou[1], quem)) return (responder(resposta, 404, "Imagem não encontrada."), true);
        try {
            const conteudo = await readFile(arquivo.caminho);
            resposta.writeHead(200, {
                "content-type": arquivo.mime,
                "content-length": conteudo.length,
                "x-content-type-options": "nosniff",
                "cache-control": "private, max-age=3600", // (só no navegador desta pessoa: a imagem não é pública)
            });
            resposta.end(requisicao.method === "HEAD" ? undefined : conteudo);
        } catch {
            responder(resposta, 404, "Imagem não encontrada.");
        }
        return true;
    }
    return false;
}

/**
 * GET /backup: o BACKUP DA CAMPANHA (a pasta `dados/` inteira num .zip). SÓ o mestre baixa (o servidor confere pelo endereço, como no envio de mapas). Antes de empacotar, grava o que
 * ainda estava esperando para ser gravado, para o backup não sair com a edição de um segundo atrás faltando. Devolve true se o pedido era deste caminho.
 */
async function tratarBackup(requisicao: IncomingMessage, resposta: ServerResponse): Promise<boolean> {
    let caminho: string;
    try {
        caminho = new URL(requisicao.url ?? "/", "http://local").pathname;
    } catch {
        return false;
    }
    if (caminho !== "/backup" || requisicao.method !== "GET") return false;
    if (!ehMestre(requisicao))
        return (responderJson(resposta, 403, { erro: "Só o mestre baixa o backup da campanha." }), true);
    try {
        if (gravacaoAgendada !== null) {
            clearTimeout(gravacaoAgendada);
            gravarTokensSujos();
        }
        await gravarDesenhosPendentes();
        gravarFogAgora(); // (o fog também, antes de empacotar)
        gravarParedesAgora(); // (e as paredes e a área visível)
        gravarExploradoAgora(); // (e o explorado de cada jogador)
        await new Promise<void>((pronto) => naFilaDeArquivos(async () => pronto())); // (espera a fila de gravação esvaziar)
        const hoje = new Date();
        const dia = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
        const resumo = `Conteúdo: ${estado.fichas.length} ficha(s), ${estado.tokens.filter((t) => t.copiaDe === null).length} token(s), ${estado.grupos.length} grupo(s) e ${listaDeMapas().length} mapa(s).`;
        await enviarBackup(resposta, PASTA_DE_DADOS, `tabuleirinho-backup-${dia}.zip`, [
            { nome: "LEIA-ME.txt", texto: instrucoesDoBackup(dia, resumo) },
        ]);
        console.log("Backup da campanha baixado pelo mestre.");
    } catch (falha) {
        console.error("Erro ao montar o backup:", falha);
        if (!resposta.headersSent) responderJson(resposta, 500, { erro: "Não foi possível montar o backup." });
        else resposta.destroy();
    }
    return true;
}

/** O endereço de quem fez o pedido (só para o limite de tentativas de senha): atrás de um túnel vem nos cabeçalhos; senão é o do socket. */
function enderecoDe(requisicao: IncomingMessage): string {
    const c = requisicao.headers;
    const encaminhado = c["cf-connecting-ip"] ?? c["x-forwarded-for"];
    const primeiro = (Array.isArray(encaminhado) ? encaminhado[0] : encaminhado)?.split(",")[0]?.trim();
    return (primeiro || requisicao.socket.remoteAddress || "desconhecido").slice(0, 80);
}

/** Lê o corpo JSON de um pedido pequeno (até 4 KB; passou disso, corta). Devolve null se não for um objeto JSON. */
async function lerCorpoJson(requisicao: IncomingMessage): Promise<Record<string, unknown> | null> {
    const pedacos: Buffer[] = [];
    let total = 0;
    let estourou = false;
    await new Promise<void>((pronto) => {
        requisicao.on("data", (parte: Buffer) => {
            total += parte.length;
            if (total > 4096) estourou = true;
            else pedacos.push(parte);
        });
        requisicao.on("end", () => pronto());
        requisicao.on("error", () => pronto());
        requisicao.on("close", () => pronto());
    });
    if (estourou) return null;
    try {
        const corpo: unknown = JSON.parse(Buffer.concat(pedacos).toString("utf8"));
        return typeof corpo === "object" && corpo !== null && !Array.isArray(corpo) ? (corpo as Record<string, unknown>) : null;
    } catch {
        return null;
    }
}

/**
 * O LOGIN pelo HTTP (as contas ficam em servidor/contas.ts). Nada aqui decide quem é mestre: isso é a regra de `entrar` (primeira conta, só no computador do servidor).
 *   - GET  /conta/situacao?nome=...  {mesaAberta, direto, existe, mestre, senhaDaMesa}: a tela de login mostra o campo certo (a senha do MESTRE, a SENHA DA MESA,
 *     ou nenhum, se a mesa não tem senha) e avisa se falta o mestre abrir a mesa. `senhaDaMesa` só diz SE há senha (nunca qual).
 *   - POST /conta/entrar {nome, senha}  devolve {token, nome, mestre, trocarSenha, criada}.
 *   - POST /conta/senha {atual, nova}  (com o token, SÓ no computador do servidor) o MESTRE põe, troca ou tira (nova vazia) a senha dele; ela é opcional desde
 *     08/12/2026. `/conta/eu` diz se ele tem senha (`temSenha`), e `/conta/situacao` também (`mestreComSenha`), mas só a quem está no computador do servidor.
 *   - POST /conta/sair (com o token)  encerra esta sessão.
 * Os POSTs só valem se a origem for o mesmo site (como o WebSocket). Devolve true se o pedido era de contas.
 */
async function tratarContas(requisicao: IncomingMessage, resposta: ServerResponse): Promise<boolean> {
    let url: URL;
    try {
        url = new URL(requisicao.url ?? "/", "http://local");
    } catch {
        return false;
    }
    if (!url.pathname.startsWith("/conta/")) return false;
    const direto = veioDoProprioComputador(requisicao);
    if (url.pathname === "/conta/situacao" && requisicao.method === "GET") {
        const s = situacaoDoNome(url.searchParams.get("nome") ?? "");
        responderJson(resposta, 200, {
            mesaAberta: temMestre(),
            direto,
            existe: s.existe,
            mestre: s.mestre,
            mestreComSenha: direto && s.mestreComSenha, // (de fora o mestre nem entra: não há por que contar)
            senhaDaMesa: senhaDaMesa() !== "",
            ...(s.erro !== undefined && { erro: s.erro }),
        });
        return true;
    }
    if (url.pathname === "/conta/eu" && requisicao.method === "GET") {
        // A sessão guardada no navegador ainda vale? (A tela de login usa isto ao abrir a página.)
        const eu = contaDaRequisicao(requisicao);
        if (eu === null) return (responderJson(resposta, 401, { erro: "Sessão inválida." }), true);
        responderJson(resposta, 200, { nome: eu.nome, mestre: eu.mestre, temSenha: eu.mestre && temSenha(eu), trocarSenha: eu.trocarSenha, direto });
        return true;
    }
    if (requisicao.method !== "POST") return (responderJson(resposta, 405, { erro: "Método não permitido." }), true);
    if (!origemPermitida(requisicao)) return (responderJson(resposta, 403, { erro: "Origem não permitida." }), true);
    const corpo = await lerCorpoJson(requisicao);
    if (url.pathname === "/conta/entrar") {
        if (corpo === null) return (responderJson(resposta, 400, { erro: "Pedido inválido." }), true);
        const r = await entrar({
            nome: corpo.nome,
            senha: corpo.senha,
            direto,
            ip: enderecoDe(requisicao),
            banido: (id) => !temPoderDeMestre(permissoes, id) && estaBanido(permissoes, id),
            online: (id) => [...conexoes].some((x) => x.jogador !== null && x.usuario === id), // (um nome que já está na mesa não entra de novo)
            senhaDaMesa: senhaDaMesa(), // (relida a cada login: o dono muda o config.txt sem religar)
        });
        if (!r.ok) return (responderJson(resposta, r.esperaSegundos !== undefined ? 429 : 401, { erro: r.erro }), true);
        avisarContas();
        console.log(`  • ${r.criada ? (r.conta.mestre ? "Conta do MESTRE criada" : "Conta criada") : r.conta.mestre ? "Mestre fez login" : "Login"}: ${r.conta.nome}`);
        responderJson(resposta, 200, { token: r.token, nome: r.conta.nome, mestre: r.conta.mestre, trocarSenha: r.conta.trocarSenha, criada: r.criada });
        return true;
    }
    const conta = contaDaRequisicao(requisicao);
    if (url.pathname === "/conta/sair") {
        const autorizacao = requisicao.headers.authorization;
        if (typeof autorizacao === "string") encerrarSessao(autorizacao.replace(/^Bearer /, "").trim());
        responderJson(resposta, 200, { ok: true });
        return true;
    }
    if (url.pathname === "/conta/senha") {
        if (conta === null || corpo === null) return (responderJson(resposta, 401, { erro: "Entre de novo." }), true);
        if (!direto) return (responderJson(resposta, 403, { erro: "A senha do mestre só muda no computador do servidor." }), true);
        const r = await mudarSenha(conta, corpo.atual, corpo.nova);
        if (r.ok) console.log(`  • Senha do mestre ${temSenha(conta) ? "definida" : "tirada"}: ${conta.nome}`);
        responderJson(resposta, r.ok ? 200 : r.esperaSegundos !== undefined ? 429 : 400, r.ok ? { ok: true, temSenha: temSenha(conta) } : { erro: r.erro });
        return true;
    }
    responderJson(resposta, 404, { erro: "Não encontrado." });
    return true;
}

async function servirSite(requisicao: IncomingMessage, resposta: ServerResponse): Promise<void> {
    if (await tratarContas(requisicao, resposta)) return;
    if (await tratarBackup(requisicao, resposta)) return;
    if (await tratarMapas(requisicao, resposta)) return;
    if (await tratarImagensDeNotas(requisicao, resposta)) return;
    if (requisicao.method !== "GET" && requisicao.method !== "HEAD")
        return responder(resposta, 405, "Método não permitido.");
    let caminho: string;
    try {
        caminho = decodeURIComponent(new URL(requisicao.url ?? "/", "http://local").pathname);
    } catch {
        return responder(resposta, 400, "Endereço inválido.");
    }
    const alvo = resolve(PASTA_DO_SITE, caminho === "/" ? "index.html" : caminho.slice(1));
    // SEGURANÇA: o arquivo precisa estar DENTRO de dist/ ("../../" e caminhos absolutos são recusados).
    if (alvo !== PASTA_DO_SITE && !alvo.startsWith(PASTA_DO_SITE + sep)) return responder(resposta, 403, "Proibido.");
    try {
        let conteudo = await readFile(alvo);
        // A página principal leva uma marca avisando que ela foi entregue por UM SERVIDOR DE JOGO: é isso (e não um `?online` no endereço) que liga o modo online e a tela de login.
        if (extname(alvo).toLowerCase() === ".html") conteudo = Buffer.from(conteudo.toString("utf8").replace("</head>", '<meta name="tabuleirinho-servidor" content="1" />\n</head>'));
        resposta.writeHead(200, {
            "content-type": TIPOS_DE_ARQUIVO[extname(alvo).toLowerCase()] ?? "application/octet-stream",
            "x-content-type-options": "nosniff",
        });
        resposta.end(requisicao.method === "HEAD" ? undefined : conteudo);
    } catch {
        responder(
            resposta,
            404,
            "Não encontrado. (Rode `npm run build` para gerar o site, ou abra o endereço do Vite, porta 5173.)",
        );
    }
}

// ---------------------------------------------------------------------
// 2) AS CONEXÕES
// ---------------------------------------------------------------------

// ---------------------------------------------------------------------
// PERMISSÕES E VISÃO (17/11/2026; ver `src/permissoes.ts`): o servidor decide quem vê e quem faz o quê. O mestre pode tudo; o jogador só o que é dele ou foi liberado.
// ---------------------------------------------------------------------

/** Sorteio do SERVIDOR: `crypto.randomInt` é imprevisível e sem viés (o Math.random do navegador permitiria trapacear). */
// (randomInt só aceita faixas MENORES que 2**48, por isso 2**47: dá 47 bits de precisão, de sobra para um d1000.)
const sortear = (): number => randomInt(0, 2 ** 47) / 2 ** 47;

/** Limite de frequência por conexão: o excesso é ignorado, e quem insiste muito é desconectado. */
function dentroDoLimite(c: Conexao): boolean {
    const agora = Date.now();
    if (agora - c.inicioDaJanela >= 1000) {
        c.inicioDaJanela = agora;
        c.mensagensNaJanela = 0;
    }
    c.mensagensNaJanela++;
    if (c.mensagensNaJanela > MAX_MENSAGENS_POR_SEGUNDO * 3) c.ws.close(1008, "Mensagens demais.");
    return c.mensagensNaJanela <= MAX_MENSAGENS_POR_SEGUNDO;
}

// ---------------------------------------------------------------------
// 3) OS PEDIDOS: validar, aplicar no estado e avisar todos
// ---------------------------------------------------------------------

/**
 * Cria a ficha VAZIA e o seu ARQUIVO NA HORA (não espera ninguém escrever nada: o texto vem depois, pelo editor), e só então a
 * guarda na mesa e avisa todos: o que todos veem já está no disco.
 */
async function criarFichaNoServidor(c: Conexao, idDoToken?: number): Promise<void> {
    // "Criar ficha" a partir de um token: só vale para um token da BOLSA que ainda não tem ficha; a ficha nasce com o nome dele.
    const modelo = idDoToken === undefined ? undefined : buscarToken(idDoToken);
    if (idDoToken !== undefined && (!modelo || modelo.copiaDe !== null)) return erro(c.ws, "Esse token não existe.");
    if (modelo && modelo.ficha !== null && fichaExiste(modelo.ficha)) return erro(c.ws, "Esse token já tem uma ficha.");
    if (modelo && !podeNoToken(c, modelo, "editar")) return erro(c.ws, SEM_PERMISSAO); // (ligar uma ficha é configurar o token)
    const limite = c.mestre ? null : motivoDoLimite("fichas", c.usuario);
    if (limite) return erro(c.ws, limite);
    const ficha = montarFicha(modelo?.nome ?? "");
    if (!ficha) return erro(c.ws, `Não foi possível criar a ficha: o limite é de ${MAX_FICHAS} fichas na mesa.`);
    try {
        await gravarNaPasta("fichas", ficha);
    } catch (falha) {
        console.error(`Não foi possível gravar a ficha ${ficha.id}:`, falha);
        return erro(c.ws, "Não foi possível gravar a ficha no servidor."); // sem detalhes internos para quem pediu
    }
    receberFicha(ficha);
    definirDono("fichas", ficha.id, c.mestre ? null : c.usuario); // (quem cria é o dono; o mestre cria fichas "do mestre")
    naFilaDeArquivos(() => gravarPermissoes());
    avisarPermissoes(); // (os mestres veem o dono novo na janela "Compartilhar", sem recarregar)
    avisarFicha("ficha_criada", ficha);
    if (modelo) {
        ligarTokenAFicha(modelo.id, ficha.id); // (a ficha nova não tem recursos, então nunca está "ocupada")
        sincronizarVisaoDeTodos([modelo.id], [ficha.id]); // (quem tem acesso ao token passa a ter o mesmo acesso à ficha nova)
    }
}

/** "Duplicar ficha": a cópia leva o texto e as páginas, mas NÃO o favorito nem os tokens ligados. Quem pede precisa poder LER a ficha; quem não é mestre não herda grupos nem pasta. */
async function duplicarFichaNoServidor(c: Conexao, id: number): Promise<void> {
    const modelo = estado.fichas.find((f) => f.id === id);
    if (!modelo || !podeNaFicha(c, modelo, "ler")) return erro(c.ws, "Essa ficha não existe.");
    const limite = c.mestre ? null : motivoDoLimite("fichas", c.usuario);
    if (limite) return erro(c.ws, limite);
    const pastaExiste = modelo.pasta != null && estado.pastas.some((p) => p.id === modelo.pasta);
    const ficha = montarDuplicataDeFicha(modelo, { grupos: c.mestre ? modelo.grupos : [], pasta: c.mestre && pastaExiste ? (modelo.pasta ?? null) : null });
    if (!ficha) return erro(c.ws, `Não foi possível duplicar a ficha: o limite é de ${MAX_FICHAS} fichas na mesa.`);
    try {
        await gravarNaPasta("fichas", ficha);
    } catch (falha) {
        console.error(`Não foi possível gravar a ficha ${ficha.id}:`, falha);
        return erro(c.ws, "Não foi possível gravar a ficha no servidor.");
    }
    receberFicha(ficha);
    definirDono("fichas", ficha.id, c.mestre ? null : c.usuario);
    naFilaDeArquivos(() => gravarPermissoes());
    avisarPermissoes();
    avisarFicha("ficha_criada", ficha);
}

/** Liga o token da bolsa à ficha e avisa todos (o token e as peças dele), regravando os arquivos. Quem chama já conferiu a regra da ficha única. */
function ligarTokenAFicha(idDoToken: number, idDaFicha: number | null): void {
    const token = editarToken(idDoToken, { ficha: idDaFicha });
    if (!token) return;
    avisarToken("token_editado", token);
    agendarGravacaoDoToken(token.id);
    if (token.copiaDe === null) {
        for (const peca of pecasDoModelo(token.id)) {
            avisarToken("token_editado", peca);
            agendarGravacaoDoToken(peca.id);
        }
    }
}

/**
 * Edita nome e/ou texto de uma ficha. A checagem de VERSÃO decide: se a ficha já está numa versão mais nova do que a que a pessoa
 * tinha na tela, o servidor NÃO grava e devolve só a ela a versão atual (`ficha_conflito`). Senão grava o arquivo (a versão sobe) e só
 * então guarda na mesa e avisa todos. Roda na fila de arquivos: dois salvamentos seguidos nunca se misturam.
 */
async function editarFichaNoServidor(
    c: Conexao,
    pedido: Extract<PedidoDoCliente, { tipo: "editar_ficha" }>,
): Promise<void> {
    const existente = estado.fichas.find((f) => f.id === pedido.id);
    if (existente && !podeNaFicha(c, existente, "editar"))
        return erro(c.ws, "Você só pode editar as fichas que são suas ou que o mestre liberou como EDITOR para você.");
    const resultado = montarEdicaoDaFicha(pedido.id, pedido.versao, { nome: pedido.nome, abas: pedido.abas });
    if (!resultado.ok) {
        if (resultado.erro === "versao_antiga") {
            const atual = estado.fichas.find((f) => f.id === pedido.id);
            const vista = atual ? fichaParaConexao(c, atual) : null;
            if (vista) enviar(c.ws, { tipo: "ficha_conflito", ficha: vista });
            return;
        }
        return erro(
            c.ws,
            resultado.erro === "nao_existe"
                ? "Essa ficha não existe."
                : resultado.erro === "abas_invalidas"
                  ? "A ficha precisa ter de 1 a 6 páginas."
                  : `O texto da ficha (somando todas as páginas) passa de ${MAX_CARACTERES_TEXTO_FICHA} caracteres.`,
        );
    }
    if (resultado.mudou) {
        try {
            await gravarNaPasta("fichas", resultado.ficha);
        } catch (falha) {
            console.error(`Não foi possível gravar a ficha ${resultado.ficha.id}:`, falha);
            return erro(c.ws, "Não foi possível gravar a ficha no servidor."); // a ficha na mesa continua como estava
        }
        receberFicha(resultado.ficha);
        // O texto pode ter mudado o mínimo/máximo de uma variável que muda: as barras dos tokens dela no tabuleiro são refeitas (cada navegador faz a mesma conta ao receber "ficha_editada").
        for (const token of sincronizarValoresDaFicha(resultado.ficha.id)) agendarGravacaoDoToken(token.id);
    }
    avisarFicha("ficha_editada", resultado.ficha);
}

/**
 * Exclui a ficha: apaga o ARQUIVO primeiro e só então a tira da mesa e avisa todos (assim nunca sobra uma ficha sem arquivo, nem um
 * arquivo de uma ficha que sumiu). Roda na MESMA fila dos salvamentos: um salvamento que ainda estava gravando termina antes, e um
 * pedido de salvar que chega depois cai em "essa ficha não existe". O id não é reaproveitado.
 */
async function excluirFichaNoServidor(c: Conexao, id: number): Promise<void> {
    const alvoDaExclusao = estado.fichas.find((f) => f.id === id);
    if (!alvoDaExclusao) return erro(c.ws, "Essa ficha não existe.");
    if (!podeNaFicha(c, alvoDaExclusao, "excluir")) return erro(c.ws, "Só o dono da ficha e o mestre podem excluí-la.");
    try {
        await apagarDaPasta("fichas", id);
    } catch (falha) {
        console.error(`Não foi possível apagar a ficha ${id}:`, falha);
        return erro(c.ws, "Não foi possível apagar o arquivo da ficha no servidor."); // a ficha continua na mesa
    }
    const soltos = estado.tokens.filter((t) => t.ficha === id); // (excluirFicha os deixa SEM ficha: é preciso avisar e regravar cada um)
    excluirFicha(id);
    esquecerItem("fichas", id); // (some do documento de permissões)
    naFilaDeArquivos(() => gravarPermissoes());
    avisarPermissoes();
    analisesDasFichas.delete(id);
    naFilaDeArquivos(() => gravarMesaAtual()); // (os valores atuais dela saem do mesa.json)
    avisarTodos({ tipo: "ficha_excluida", id });
    for (const token of soltos) {
        avisarToken("token_editado", token);
        agendarGravacaoDoToken(token.id);
    }
}

// A análise do texto de uma ficha (variáveis e rolagens) custa um pouco, e a mesma ficha é rolada muitas vezes: guardamos a análise por
// ficha e só a refazemos quando a VERSÃO muda (o servidor é quem manda na versão, então nunca fica velha).
// (uma análise POR ABA: as variáveis valem para a ficha inteira, mas cada aba só tem as rolagens do seu texto.)
// A chave do cache é a VERSÃO e também os valores atuais das variáveis que mudam (eles mudam sem subir a versão): qualquer um dos dois que mude refaz a análise.
const analisesDasFichas = new Map<number, { chave: string; analises: AnaliseDaFicha[] }>();
function analiseDaFicha(ficha: Ficha, aba: number): AnaliseDaFicha | undefined {
    const chave = `${ficha.versao}|${JSON.stringify(valoresDaFichaComoObjeto(ficha.id))}`;
    const guardada = analisesDasFichas.get(ficha.id);
    if (guardada?.chave === chave) return guardada.analises[aba];
    const analises = analisarAbas(
        ficha.abas.map((a) => a.texto),
        valoresAtuaisDaFicha(ficha.id),
    );
    analisesDasFichas.set(ficha.id, { chave, analises });
    return analises[aba];
}

/** Marca a ficha (estrela e/ou grupos): grava o arquivo ANTES, SEM subir a versão (não é o conteúdo), e avisa todos. */
async function marcarFichaNoServidor(
    c: Conexao,
    pedido: Extract<PedidoDoCliente, { tipo: "marcar_ficha" }>,
): Promise<void> {
    // A ESTRELA é de cada pessoa (qualquer um que possa ler a ficha favorita as dele); os GRUPOS são só do mestre.
    if (pedido.favorito !== undefined) {
        const alvo = estado.fichas.find((f) => f.id === pedido.id);
        const vista = alvo ? fichaParaConexao(c, alvo) : null;
        if (!alvo || !vista) return erro(c.ws, "Essa ficha não existe.");
        definirFavoritoDe(c.usuario, "fichas", alvo.id, pedido.favorito);
        for (const x of conexoes)
            if (x.usuario === c.usuario && x.jogador && x.ws.readyState === WebSocket.OPEN) {
                const v = fichaParaConexao(x, alvo);
                if (v) enviar(x.ws, { tipo: "ficha_editada", ficha: v });
            }
        if (pedido.grupos === undefined) return;
    }
    if (!c.mestre) return erro(c.ws, "Só o mestre mexe nos grupos.");
    const ficha = montarMarcacaoDaFicha(pedido.id, { grupos: pedido.grupos });
    if (!ficha) return erro(c.ws, "Essa ficha não existe.");
    try {
        await gravarNaPasta("fichas", ficha);
    } catch (falha) {
        console.error(`Não foi possível gravar a ficha ${ficha.id}:`, falha);
        return erro(c.ws, "Não foi possível gravar a ficha no servidor.");
    }
    receberFicha(ficha);
    avisarFicha("ficha_editada", ficha); // (mesma versão: quem edita a ficha não vê conflito nenhum)
    if (pedido.grupos !== undefined) sincronizarVisaoDeTodos([], [ficha.id]); // (os grupos mudaram: quem tem acesso pelo grupo ganha ou perde esta ficha)
}

/** Cria o grupo: grava o arquivo ANTES de guardá-lo na mesa e avisar todos. */
async function criarGrupoNoServidor(
    c: Conexao,
    pedido: Extract<PedidoDoCliente, { tipo: "criar_grupo" }>,
): Promise<void> {
    if (!c.mestre) return erro(c.ws, "Só o mestre cria grupos.");
    const grupo = montarGrupo(pedido.nome, pedido.cor);
    if (!grupo) return erro(c.ws, `Não foi possível criar o grupo: o limite é de ${MAX_GRUPOS} grupos na mesa.`);
    try {
        await gravarNaPasta("grupos", grupo);
    } catch (falha) {
        console.error(`Não foi possível gravar o grupo ${grupo.id}:`, falha);
        return erro(c.ws, "Não foi possível gravar o grupo no servidor.");
    }
    receberGrupo(grupo);
    avisarTodos({ tipo: "grupo_criado", grupo });
}

async function editarGrupoNoServidor(
    c: Conexao,
    pedido: Extract<PedidoDoCliente, { tipo: "editar_grupo" }>,
): Promise<void> {
    if (!c.mestre) return erro(c.ws, "Só o mestre edita grupos.");
    const grupo = montarEdicaoDoGrupo(pedido.id, { nome: pedido.nome, cor: pedido.cor });
    if (!grupo) return erro(c.ws, "Esse grupo não existe.");
    try {
        await gravarNaPasta("grupos", grupo);
    } catch (falha) {
        console.error(`Não foi possível gravar o grupo ${grupo.id}:`, falha);
        return erro(c.ws, "Não foi possível gravar o grupo no servidor.");
    }
    receberGrupo(grupo);
    avisarTodos({ tipo: "grupo_editado", grupo });
}

/** Exclui o grupo: apaga o arquivo dele, tira a marca de todos os tokens e fichas (regrava os que mudaram) e avisa todos. Os itens ficam. */
async function excluirGrupoNoServidor(c: Conexao, id: number): Promise<void> {
    if (!c.mestre) return erro(c.ws, "Só o mestre exclui grupos.");
    if (!estado.grupos.some((g) => g.id === id)) return erro(c.ws, "Esse grupo não existe.");
    try {
        await apagarDaPasta("grupos", id);
    } catch (falha) {
        console.error(`Não foi possível apagar o grupo ${id}:`, falha);
        return erro(c.ws, "Não foi possível apagar o arquivo do grupo no servidor.");
    }
    const mudados = excluirGrupo(id);
    avisarTodos({ tipo: "grupo_excluido", id });
    await tirarGrupoDasNotas(id); // (as NOTAS também perdem a marca do grupo, desde 09/12/2026)
    if (await tirarGrupoDosMapas(id)) avisarMapasDefinidos(); // (e os MAPAS, desde 11/12/2026)
    if (mudados?.status) {
        // Algum status valia para esse grupo: a regra mudou (para todos), então os tokens e a mesa são regravados.
        avisarCada((c) => ({
            tipo: "status_definidos",
            status: estado.statusDaMesa,
            pecas: estado.tokens
                .filter((t) => t.copiaDe !== null)
                .map((t) => ({ id: t.id, valores: valoresParaConexao(c, t) })),
        }));
        for (const token of estado.tokens) agendarGravacaoDoToken(token.id);
        naFilaDeArquivos(() => gravarMesaAtual());
    }
    for (const tokenId of mudados?.tokens ?? []) agendarGravacaoDoToken(tokenId);
    for (const fichaId of mudados?.fichas ?? []) {
        const ficha = estado.fichas.find((f) => f.id === fichaId);
        if (ficha)
            await gravarNaPasta("fichas", ficha).catch((falha: unknown) =>
                console.error(`Não foi possível regravar a ficha ${fichaId}:`, falha),
            );
    }
}

/** Igual às fichas: monta o token (valida), GRAVA o arquivo e só então o guarda na mesa e avisa todos. Nasce guardado na bolsa. */
// As FICHAS DE EXEMPLO (Goblin Guerreiro, de monstro, e Thorin, de jogador, com 2 páginas) entram na mesa UMA vez, para quem está começando se familiarizar com o texto das fichas
// (`src/exemplos.ts`). A marca `exemplos` em `dados/mesa.json` impede que voltem se o dono as apagar; SEM_EXEMPLOS=1 desliga (os testes automáticos usam isto).
const SEM_EXEMPLOS = process.env.SEM_EXEMPLOS === "1";
let exemplosCriados = false;
let exemploDeDadosCriado = false; // a ficha "Teste de Dados" (uma rolagem de cada dado) também tem marca própria: mesas antigas a recebem UMA vez
let exemploDeCuraCriado = false; // a Clériga Aurora (o token que cura) tem a marca própria: mesas que já tinham os outros exemplos também a recebem, UMA vez
let mapasDeExemploCriados = false;
let mapaDeVisaoCriado = false; // (a cópia da caverna para testar a visão no escuro: criada UMA vez, ver `criarMapaDeTesteDaVisao`)
/**
 * O grupo "Jogador" (4º ajuste de 06/12/2026): devolve o id dele (o que já existe com esse nome; numa mesa NOVA, um criado agora). Com `mesaNova`, liga também as 2 BARRAS DE FÁBRICA
 * (Jogador e Monstro; `statusDeFabricaComJogador`), que valem para os tokens de agora e os que vierem. Só é chamado junto com os EXEMPLOS: uma mesa que já existia mantém as
 * barras dela, e os testes (SEM_EXEMPLOS=1) continuam com a barra única de HP. null se não deu para criar o grupo (o limite de grupos).
 */
async function garantirGrupoJogador(mesaNova: boolean): Promise<number | null> {
    let grupo = estado.grupos.find((g) => g.nome.trim().toLowerCase() === NOME_GRUPO_JOGADOR.toLowerCase());
    if (!grupo && !mesaNova) return null; // (numa mesa que já existia, só USA o grupo se o dono o tem: não cria grupo nenhum)
    if (!grupo) {
        const novo = montarGrupo(NOME_GRUPO_JOGADOR, COR_GRUPO_JOGADOR);
        if (!novo) return null;
        try {
            await gravarNaPasta("grupos", novo);
        } catch (falha) {
            console.error("Não foi possível gravar o grupo Jogador:", falha);
            return null;
        }
        receberGrupo(novo);
        grupo = novo;
    }
    if (mesaNova) definirStatusDaMesa(statusDeFabricaComJogador(grupo.id)); // (o mesa.json é gravado logo depois dos exemplos)
    return grupo.id;
}

/** Cria as fichas de exemplo (cada uma com o seu token na bolsa). `quais`: "todos" (mesa nova), "cura" (só a Clériga) ou "dados" (só o Teste de Dados), numa mesa que já tinha os outros exemplos. */

async function semearExemplos(quais: "todos" | "cura" | "dados" = "todos"): Promise<void> {
    // O grupo "Jogador" (4º ajuste de 06/12/2026): os personagens de JOGADOR dos exemplos (Thorin e a Clériga) entram nele; numa mesa NOVA ele nasce aqui, com as 2 barras de fábrica.
    const grupoJogador = await garantirGrupoJogador(quais === "todos");
    const todos = [
        {
            nome: NOME_GOBLIN,
            abas: [{ nome: "Página 1", texto: TEXTO_GOBLIN }],
            cor: 0x2f5d2a,
            corBorda: 0xffffff,
            imagem: IMAGEM_GOBLIN as string | null,
        },
        { nome: NOME_THORIN, abas: ABAS_THORIN, cor: 0x2a4a7a, corBorda: 0xffd54f, imagem: null as string | null, jogador: true },
        {
            nome: NOME_CLERIGA,
            abas: [{ nome: "Página 1", texto: TEXTO_CLERIGA }],
            cor: 0xf1c40f,
            corBorda: 0xffffff,
            imagem: null as string | null,
            jogador: true,
        },
        {
            nome: NOME_DADOS,
            abas: [{ nome: "Página 1", texto: TEXTO_DADOS }],
            cor: 0x8e44ad,
            corBorda: 0xffffff,
            imagem: null as string | null,
        },
        // OS PERSONAGENS E MONSTROS DO SITE DE TESTE (08/12/2026, pedido do dono: "coloque no jogo inicial os personagens que usamos na Vercel"): Helga, Kael e Pipa (jogadores
        // de nível 3) e o Lobo e o Ogro (o Ogro é Grande: token 2×2), cada um com o seu token desenhado. Os mesmos do modo local (`src/exemplosTeste.ts`).
        ...FICHAS_DE_TESTE.map((t) => ({ nome: t.nome, abas: t.abas, cor: t.cor, corBorda: t.corBorda, imagem: t.imagem as string | null, tamanho: t.tamanho, jogador: t.jogador })),
    ];
    const exemplos =
        quais === "cura"
            ? todos.filter((e) => e.nome === NOME_CLERIGA)
            : quais === "dados"
              ? todos.filter((e) => e.nome === NOME_DADOS)
              : todos;
    for (const e of exemplos) {
        const ficha = montarFicha();
        const abas = normalizarAbas(e.abas);
        if (!ficha || !abas) {
            console.warn(`Ficha de exemplo "${e.nome}" ignorada (texto fora dos limites).`);
            continue;
        }
        ficha.nome = normalizarNomeFicha(ficha.id, e.nome);
        ficha.abas = abas;
        const grupos = "jogador" in e && e.jogador && grupoJogador !== null ? [grupoJogador] : []; // (personagem de jogador: no grupo "Jogador"; os outros, sem grupo = monstro)
        ficha.grupos = [...grupos];
        await gravarNaPasta("fichas", ficha); // (o arquivo nasce ANTES de a ficha entrar na mesa, como nas outras criações)
        receberFicha(ficha);
        const token = montarToken(e.cor, "tamanho" in e ? e.tamanho : 1, e.nome, e.imagem, e.corBorda, ficha.id); // (nasce na bolsa, com a ficha atribuída)
        if (!token) continue;
        token.grupos = [...grupos];
        await gravarNaPasta("tokens", token);
        receberToken(token);
    }
    if (quais === "todos") await criarNotasDeExemplo(NOTAS_DE_EXEMPLO); // (as NOTAS de exemplo, numa mesa NOVA: 08/12/2026)
}

/** Grava `dados/mesa.json` com o estado de AGORA (tamanho do tabuleiro e status da mesa). */
/** A CÓPIA de um mapa apagado, guardada na memória por SEGUNDOS_DESFAZER_MAPA para o "Desfazer" do mestre (pedido "restaurar_mapa"). */
interface ExclusaoDeMapa {
    registro: RegistroDeMapa;
    bytes: Buffer;
    cena: ConfigDaCena;
    fog: FogDoMapa | null;
    pecas: Token[];
    eraAtual: boolean;
    usuarios: string[];
    esquecer: ReturnType<typeof setTimeout>;
}
const exclusoesDeMapas = new Map<string, ExclusaoDeMapa>();
/** Guarda a cópia (no máximo MAX_MAPAS_PARA_DESFAZER: a mais antiga sai, porque cada uma tem a imagem inteira na memória). */
function guardarExclusaoDeMapa(id: string, copia: ExclusaoDeMapa): void {
    exclusoesDeMapas.set(id, copia);
    while (exclusoesDeMapas.size > MAX_MAPAS_PARA_DESFAZER) {
        const [maisAntiga, dela] = exclusoesDeMapas.entries().next().value as [string, ExclusaoDeMapa];
        clearTimeout(dela.esquecer);
        exclusoesDeMapas.delete(maisAntiga);
    }
}

function gravarMesaAtual(): Promise<void> {
    return gravarMesa({
        colunas: estado.colunas,
        linhas: estado.linhas,
        status: estado.statusDaMesa,
        acoes: estado.acoesDaMesa,
        valores: todosOsValoresDasFichas(),
        exemplos: exemplosCriados,
        exemploDeCura: exemploDeCuraCriado,
        exemploDeDados: exemploDeDadosCriado,
        mapa: mapaAtual,
        mapasDeExemplo: mapasDeExemploCriados,
        mapaDeVisao: mapaDeVisaoCriado,
        iniciativa: iniciativaComoObjeto(),
        grade: estado.grade,
    }).catch((falha) => console.error("Não foi possível gravar mesa.json:", falha));
}

/** A pasta de um token: os tokens da BOLSA (modelos) em `dados/tokens/`, as PEÇAS do tabuleiro em `dados/pecas/`. */
const pastaDoToken = (token: Token): NomeDaPasta => (token.copiaDe === null ? "tokens" : "pecas");

/** "Arrastar um token da bolsa para o tabuleiro": cria a PEÇA (cópia temporária), grava o arquivo dela e avisa todos. O token da bolsa não muda. */
async function criarPecaNoServidor(
    c: Conexao,
    pedido: Extract<PedidoDoCliente, { tipo: "colocar_modelo" }>,
): Promise<void> {
    const modelo = buscarToken(pedido.modelo);
    if (modelo && !podeNoToken(c, modelo, "usar"))
        return erro(c.ws, "Esse token não é seu: só dá para colocar no mapa os tokens que o mestre liberou para você.");
    const motivo = modelo ? motivoParaNaoColocar(modelo) : null; // ficha de jogador (variáveis que mudam): só um token por cena
    if (motivo) return erro(c.ws, motivo);
    const peca = montarPeca(pedido.modelo, pedido.col, pedido.row);
    if (!peca)
        return erro(
            c.ws,
            `Não foi possível colocar o token: ele não existe, a posição não vale ou a mesa já tem ${MAX_PECAS} peças.`,
        );
    restaurarEstadoDaPeca(peca, pedido.valores, pedido.condicoes); // (só no "Desfazer": devolve o PV e as condições que a peça tinha; as regras do estado.ts limpam tudo)
    try {
        await gravarNaPasta("pecas", peca);
    } catch (falha) {
        console.error(`Não foi possível gravar a peça ${peca.id}:`, falha);
        return erro(c.ws, "Não foi possível gravar a peça no servidor.");
    }
    receberToken(peca);
    avisarToken("peca_criada", peca);
}

async function criarTokenNoServidor(
    c: Conexao,
    pedido: Extract<PedidoDoCliente, { tipo: "criar_token" }>,
): Promise<void> {
    if (pedido.ficha != null && !fichaExiste(pedido.ficha)) return erro(c.ws, "Essa ficha não existe.");
    if (pedido.ficha != null) {
        const ligada = estado.fichas.find((f) => f.id === pedido.ficha);
        if (ligada && !podeNaFicha(c, ligada, "editar")) return erro(c.ws, SEM_PERMISSAO); // (só se liga uma ficha que se pode editar)
    }
    const limite = c.mestre ? null : motivoDoLimite("tokens", c.usuario);
    if (limite) return erro(c.ws, limite);
    const ocupada = pedido.ficha == null ? null : motivoFichaOcupada(pedido.ficha, null);
    if (ocupada) return erro(c.ws, ocupada);
    const token = montarToken(
        pedido.cor,
        pedido.tamanho,
        pedido.nome,
        pedido.imagem,
        pedido.corBorda,
        pedido.ficha ?? null,
    );
    if (!token) return erro(c.ws, `Não foi possível criar o token: o limite é de ${MAX_TOKENS} tokens na mesa.`);
    try {
        await gravarNaPasta("tokens", token);
    } catch (falha) {
        console.error(`Não foi possível gravar o token ${token.id}:`, falha);
        return erro(c.ws, "Não foi possível gravar o token no servidor.");
    }
    receberToken(token);
    definirDono("tokens", token.id, c.mestre ? null : c.usuario); // (quem cria é o dono; o mestre cria itens "do mestre")
    naFilaDeArquivos(() => gravarPermissoes());
    avisarPermissoes(); // (os mestres veem o dono novo na janela "Compartilhar", sem recarregar)
    avisarToken("token_criado", token);
}

/**
 * DUPLICAR um token da bolsa: quem pediu precisa VER o token (um modelo, não uma peça); o novo token é dele (dono) e conta no limite de tokens dele, como qualquer criação.
 * Vai igual: nome, imagem, cores, tamanho e FICHA (uma ficha ÚNICA fica vazia: `montarDuplicata`); NÃO vai o favorito. Quem não é mestre também não herda os GRUPOS nem a PASTA (só o mestre
 * mexe nisso) e só mantém a ficha se puder editá-la (a mesma regra de ligar uma ficha ao criar).
 */
async function duplicarTokenNoServidor(c: Conexao, id: number): Promise<void> {
    const modelo = buscarToken(id);
    if (!modelo || modelo.copiaDe !== null || !tokenParaConexaoSemEstrela(c, modelo))
        return erro(c.ws, "Esse token não existe.");
    const limite = c.mestre ? null : motivoDoLimite("tokens", c.usuario);
    if (limite) return erro(c.ws, limite);
    let ficha = modelo.ficha;
    if (ficha !== null && !c.mestre) {
        const ligada = estado.fichas.find((f) => f.id === ficha);
        if (!ligada || !podeNaFicha(c, ligada, "editar")) ficha = null;
    }
    const pastaExiste = modelo.pasta != null && estado.pastas.some((p) => p.id === modelo.pasta);
    const token = montarDuplicata(modelo, {
        ficha,
        grupos: c.mestre ? modelo.grupos : [],
        pasta: c.mestre && pastaExiste ? (modelo.pasta ?? null) : null,
    });
    if (!token) return erro(c.ws, `Não foi possível duplicar o token: o limite é de ${MAX_TOKENS} tokens na mesa.`);
    try {
        await gravarNaPasta("tokens", token);
    } catch (falha) {
        console.error(`Não foi possível gravar o token ${token.id}:`, falha);
        return erro(c.ws, "Não foi possível gravar o token no servidor.");
    }
    receberToken(token);
    definirDono("tokens", token.id, c.mestre ? null : c.usuario);
    naFilaDeArquivos(() => gravarPermissoes());
    avisarPermissoes();
    avisarToken("token_criado", token);
}

// A POSIÇÃO de um token muda a toda hora (cada vez que alguém o solta). Em vez de gravar a cada movimento, marcamos o token como
// "sujo" e gravamos o estado ATUAL dele um instante depois (MS_ESPERA_GRAVACAO_TOKEN): vários movimentos seguidos viram uma gravação só.
const tokensSujos = new Set<number>();
let gravacaoAgendada: ReturnType<typeof setTimeout> | null = null;

function gravarTokensSujos(): void {
    gravacaoAgendada = null;
    const ids = [...tokensSujos];
    tokensSujos.clear();
    for (const id of ids) {
        naFilaDeArquivos(async () => {
            const token = buscarToken(id); // o estado de AGORA (se foi excluído nesse meio tempo, não há o que gravar)
            if (token) await gravarNaPasta(pastaDoToken(token), token);
        });
    }
}

function agendarGravacaoDoToken(id: number): void {
    tokensSujos.add(id);
    gravacaoAgendada ??= setTimeout(gravarTokensSujos, MS_ESPERA_GRAVACAO_TOKEN);
}

/** O TOKEN que rolou a mensagem (`tokenQueRolou`, estado.ts), se ainda existe: faz a animação de lançar no navegador (11/12/2026). */
function lancadorDaRolagem(idDaMensagem: number): Token | null {
    const id = tokenQueRolou(idDaMensagem);
    return id === null ? null : (buscarToken(id) ?? null);
}

/**
 * Depois de mudar o valor de um status de um token (uma ação do menu ou um dano arrastado): avisa todos (valores da peça; e, se mudou NA FICHA de um jogador, os valores da ficha), grava os arquivos
 * (das peças e o mesa.json) e põe a frase no chat em nome de quem agiu.
 */
function publicarResultadoDeAcao(
    autor: string,
    alvo: Token,
    resultado: Extract<ResultadoDeAcao, { ok: true }>,
    frase: string | null,
    tipoDoEfeito: string | null = null, // (o tipo do dano/cura de um número ARRASTADO, para a animação; 11/12/2026)
    lancador: Token | null = null, // (o token que ROLOU o número arrastado: faz a animação de lançar; 11/12/2026)
): void {
    avisarValoresDoToken(alvo, resultado.quantia > 0 ? (resultado.efeito === "reduzir" ? "dano" : "cura") : undefined, tipoDoEfeito, lancador); // (dano e cura animam em TODAS as telas, mesmo com a vida em 0 ou escondida)
    if (resultado.fichaAlterada !== undefined) {
        // Ficha de jogador: mudou o valor da FICHA (as barras de todos os tokens dela já foram refeitas): avisa, grava os arquivos das peças e o mesa.json.
        avisarValoresDaFicha(resultado.fichaAlterada);
        for (const t of estado.tokens)
            if (t.ficha === resultado.fichaAlterada && !t.guardado) agendarGravacaoDoToken(t.id);
        naFilaDeArquivos(() => gravarMesaAtual());
    }
    if (frase !== null) {
        const mensagem = adicionarMensagem(autor, frase);
        if (mensagem) avisarTodos({ tipo: "mensagem", mensagem });
    }
    // MORTO AO CHEGAR A 0 (07/12/2026): os tokens que ganharam a condição "Morto" agora (o status tem a caixa ligada) -> avisa todos (como o "alternar_condicao") e grava.
    for (const id of resultado.mortos ?? []) {
        const morto = buscarToken(id);
        if (!morto) continue;
        avisarCada((c2) => (pecaOcultaPelaFog(c2, morto) ? null : { tipo: "condicoes_atualizadas", id: morto.id, condicoes: morto.condicoes }));
        agendarGravacaoDoToken(morto.id);
    }
    agendarGravacaoDoToken(alvo.id);
}

/** Quem pode EDITAR uma pasta (renomear, mover, pôr itens nela, criar pastas dentro): o mestre, o dono e quem tem nível de editor nela (ou numa pasta de cima). */
function podeEditarPasta(c: Conexao, id: number): boolean {
    if (c.mestre) return true;
    const nivel = nivelNaPasta(permissoes, id, c.usuario, pastaEAcima(id));
    return nivel === "dono" || nivel === "editor";
}
/** Depois de uma mudança que afeta QUEM VÊ as pastas (liberar, mover, apagar): cada um recebe de novo as pastas que vê, e os tokens, as fichas e as NOTAS que estão em pastas são reconferidos. */
function refazerVisaoDasPastas(): void {
    for (const pasta of estado.pastas) avisarPasta(pasta);
    sincronizarVisaoDeTodos(
        estado.tokens.filter((t) => t.copiaDe === null && t.pasta != null).map((t) => t.id),
        estado.fichas.filter((f) => f.pasta != null).map((f) => f.id),
    );
    refazerVisaoDasNotas(); // (as notas também ganham acesso pelas pastas desde 09/12/2026)
}

/** Trata um pedido com a CENA de quem o mandou (o mapa e o tamanho do tabuleiro dele; ver `comCenaDe`). */
/** Quando cada conexão pingou / mandou a régua pela última vez (anti-spam; some junto com a conexão). */
const baldesDePings = new WeakMap<Conexao, Balde>();
/** Quando cada conexão foi avisada pela última vez de que está pingando rápido demais (o aviso sai no máximo a cada 1,5 s: não vira spam de erros). */
const ultimoAvisoDePing = new WeakMap<Conexao, number>();
/** O LIMITE de pings (até RAJADA_PINGS de uma vez, depois 1 a cada MS_RECARGA_PING): o excesso é ignorado (e a pessoa é avisada de vez em quando). */
const ultimoPing = new WeakMap<Conexao, number>();
/** "ok" = o ping vale; "intervalo" = veio logo depois de outro (o mini delay: ignorado em silêncio, sem gastar a rajada); "limite" = passou da rajada/ritmo (ignorado e a pessoa é avisada). */
function podePingar(c: Conexao): "ok" | "intervalo" | "limite" {
    if (SEM_LIMITE_SPAM) return "ok";
    const agora = Date.now();
    if (!passouOIntervalo(ultimoPing.get(c) ?? 0, MS_MIN_ENTRE_PINGS, agora)) return "intervalo";
    let balde = baldesDePings.get(c);
    if (!balde) baldesDePings.set(c, (balde = novoBalde(RAJADA_PINGS)));
    if (!gastar(balde, RAJADA_PINGS, MS_RECARGA_PING)) return "limite";
    ultimoPing.set(c, agora);
    return "ok";
}
const ultimaRegua = new WeakMap<Conexao, number>();

/** Manda aos OUTROS da mesma cena a régua de `c` (null = sumiu). Quem tem um ponto dela sob o fog não a recebe (o mestre vê tudo). */
function avisarReguaDe(
    c: Conexao,
    mapa: string | null,
    caminho: { col: number; row: number }[] | null,
    cor: number,
): void {
    const evento = { tipo: "regua" as const, usuario: c.usuario, apelido: c.jogador?.apelido ?? "", caminho, cor };
    avisarCada((c2) => {
        if (c2 === c || mapaDaConexao(c2) !== mapa) return null;
        // Sob o fog: manda "sumiu" (e não nada), para a régua que já estava à vista deixar de aparecer quando passa a ficar sob a névoa.
        const oculta = caminho?.some((p) => pontoOcultoPara(c2, mapa, p.col + 0.5, p.row + 0.5)) ?? false;
        return oculta ? { ...evento, caminho: null } : evento;
    });
}

/** Quando cada conexão mandou a prévia de área pela última vez (o mesmo espaçamento da régua; some junto com a conexão). */
const ultimaPreviaDeArea = new WeakMap<Conexao, number>();
/** Manda aos OUTROS da mesma cena a prévia de área de `c` (null = sumiu). Quem não vê a origem dela (sob o fog) recebe "sumiu"; o mestre vê tudo. */
function avisarPreviaDeAreaDe(
    c: Conexao,
    mapa: string | null,
    area: DadosDaArea | null,
    cor: number,
    alfa?: number,
): void {
    const evento = {
        tipo: "area_previa" as const,
        usuario: c.usuario,
        apelido: c.jogador?.apelido ?? "",
        area,
        cor,
        ...(alfa !== undefined && { alfa }),
    };
    avisarCada((c2) => {
        if (c2 === c || mapaDaConexao(c2) !== mapa) return null;
        const oculta = area !== null && pontoOcultoPara(c2, mapa, area.x, area.y);
        return oculta ? { ...evento, area: null } : evento;
    });
}

/** O que dizer a um mestre que veio de fora e tentou mexer em contas, banimentos, limites ou no poder de mestre. */
const SO_NO_COMPUTADOR_DO_SERVIDOR = "A configuração do mestre só abre no computador do servidor, pelo endereço direto.";

function tratar(c: Conexao, pedido: PedidoDoCliente): void {
    comCenaDe(c, () => tratarNaCena(c, pedido));
    reconciliarTodos(); // (o fog: a peça que acabou de sair dele aparece para os jogadores e a que entrou some; sem fog em uso, não faz nada)
}
function tratarNaCena(c: Conexao, pedido: PedidoDoCliente): void {
    // Antes de tudo a pessoa precisa se apresentar.
    if (pedido.tipo === "entrar") {
        if (c.jogador) return erro(c.ws, "Você já entrou.");
        // SEM PAPEL NO ENDEREÇO a conexão é recusada (decisão do dono, 17/11/2026): o motivo explica como entrar, e a conexão fecha.
        if (c.recusa !== null || c.papel === null) {
            erro(c.ws, c.recusa ?? "Faltou o papel no endereço.");
            c.ws.close(1008, "Papel obrigatório.");
            return;
        }
        // COM CONTA, o nome e o id vêm DELA (o apelido que o navegador manda é ignorado); sem conta (endereço antigo de teste), vêm do apelido.
        const apelidoDeEntrada = c.conta ? c.conta.nome : limparApelido(pedido.apelido, c.id);
        const usuarioDeEntrada = c.conta ? c.conta.id : idDeUsuarioDoNome(apelidoDeEntrada);
        if (c.conta) anotarAcesso(c.conta.id);
        // BANIDO (pelo mestre, na aba Jogadores): não entra. (Um mestre nunca é barrado.)
        if (
            c.papel !== "mestre" &&
            !temPoderDeMestre(permissoes, usuarioDeEntrada) &&
            estaBanido(permissoes, usuarioDeEntrada)
        ) {
            erro(c.ws, "Você foi banido desta mesa.");
            c.ws.close(1008, "Banido.");
            return;
        }
        c.jogador = { id: c.id, apelido: apelidoDeEntrada };
        c.usuario = usuarioDeEntrada;
        c.mestre = c.papel === "mestre" || temPoderDeMestre(permissoes, c.usuario);
        c.jogador.usuario = c.usuario;
        c.jogador.mestre = c.mestre;
        // O mapa em que esta pessoa começa: o em que estava da última vez (se ainda existe) ou o do mestre.
        const lembrado = mapaDoUsuario.get(c.usuario);
        c.mapaVisto = lembrado !== undefined && (lembrado === null || acharMapa(lembrado)) ? lembrado : mapaAtual;
        // Quem entra recebe o estado COMPLETO uma vez; depois só os eventos.
        atualizarVisaoDe(c); // (a VISÃO NO ESCURO dele, antes de decidir quais peças ele vê)
        c.pecasEscondidas = new Set(
            estado.tokens
                .filter((t) => t.copiaDe !== null && !t.guardado && tokenParaConexao(c, t) === null)
                .map((t) => t.id),
        ); // (o fog esconde peças: o servidor lembra quais já escondeu)
        enviar(c.ws, {
            tipo: "estado_inicial",
            voce: c.jogador,
            colunas: tamanhoDoMapa(mapaDaConexao(c)).colunas,
            linhas: tamanhoDoMapa(mapaDaConexao(c)).linhas,
            status: estado.statusDaMesa,
            acoes: estado.acoesDaMesa,
            tokens: estado.tokens.flatMap((t) => tokenParaConexao(c, t) ?? []),
            mensagens: mensagensVisiveisPara(c),
            fichas: estado.fichas.flatMap((f) => fichaParaConexao(c, f) ?? []),
            grupos: estado.grupos,
            valores: valoresVisiveisPara(c),
            iniciativa: iniciativaComoObjeto(),
            mestre: c.mestre,
            direto: c.direto,
            mapa: mapaDaConexao(c),
            mapas: bibliotecaParaConexao(c),
            grade: gradeDoMapa(mapaDaConexao(c)),
            condicoes: copiarCondicoes(CONDICOES),
            permissoes: c.mestre ? permissoes : null,
            desenhos: desenhosVisiveisPara(c, mapaDaConexao(c)),
            ...(semPermissaoNoMapa(c) && { semPermissao: true }),
            pastas: estado.pastas.flatMap((p) => pastaParaConexao(c, p) ?? []),
            notas: notasPara(c), // (só as que esta pessoa pode ler)
        });
        enviarFogDe(c);
        enviarVisaoDe(c); // (depois do fog: as fontes da visão no escuro e o EXPLORADO dele neste mapa)
        atualizarVisaoDoMestre(c); // (se é o mestre: os filtros do que os jogadores veem e já exploraram)
        avisarJogadores(); // (também manda a lista de contas ao mestre direto)
        console.log(`  • Entrou na mesa: ${c.jogador.apelido} (${c.mestre ? "mestre" : "jogador"}) · ${listaDeJogadores().length} online`);
        return;
    }
    if (!c.jogador) return erro(c.ws, "Apresente-se primeiro (entrar).");
    const autor = c.jogador.apelido;

    switch (pedido.tipo) {
        case "colocar_token": {
            const token = buscarToken(pedido.id);
            if (!token) return erro(c.ws, "Esse token não existe.");
            if (!podeNoToken(c, token, "usar"))
                return erro(c.ws, "Esse token não é seu: só dá para mover os tokens que o mestre liberou para você.");
            if (!posicaoValida(token, pedido.col, pedido.row)) {
                // Pedido inválido: quem pediu recebe a verdade (o token como está de fato) para se corrigir.
                enviar(
                    c.ws,
                    token.guardado
                        ? { tipo: "token_guardado", id: token.id }
                        : {
                              tipo: "token_colocado",
                              id: token.id,
                              col: token.col,
                              row: token.row,
                              valores: valoresParaConexao(c, token),
                          },
                );
                return erro(c.ws, "Posição inválida.");
            }
            colocarToken(token.id, pedido.col, pedido.row);
            // `valores`: os status temporários (se o token acabou de sair da bolsa, foram calculados agora, lendo a ficha NESTE servidor: todos veem os mesmos números)
            avisarCada((c2) =>
                pecaOcultaPelaFog(c2, token)
                    ? null
                    : {
                          tipo: "token_colocado",
                          id: token.id,
                          col: pedido.col,
                          row: pedido.row,
                          valores: valoresParaConexao(c2, token),
                      },
            ); // (sob o fog, os jogadores não recebem a posição)
            agendarGravacaoDoToken(token.id);
            return;
        }
        case "alternar_condicao": {
            // Liga/desliga uma condição (Morto, Caído...): o servidor confere que o token e a condição existem, muda, GRAVA o arquivo do token e avisa todos.
            const alvo = buscarToken(pedido.id);
            if (!alvo) return erro(c.ws, "Esse token não existe.");
            if (!alternarCondicao(alvo.id, pedido.condicao)) return erro(c.ws, "Essa condição não existe.");
            avisarCada((c2) =>
                pecaOcultaPelaFog(c2, alvo)
                    ? null
                    : { tipo: "condicoes_atualizadas", id: alvo.id, condicoes: alvo.condicoes },
            );
            agendarGravacaoDoToken(alvo.id);
            return;
        }
        case "salvar_condicao": {
            // O MESTRE cria ou edita UMA condição. O pedido já foi conferido pela forma (`limparCondicao`); aqui vale o limite da mesa e o "Morto" nunca perde o X vermelho.
            if (!c.mestre) return erro(c.ws, "Só o mestre cria e edita condições.");
            const nova =
                pedido.condicao.id === "Morto"
                    ? { ...pedido.condicao, visual: "x-vermelho" as const }
                    : pedido.condicao;
            const existe = CONDICOES.some((x) => x.id === nova.id);
            if (!existe && CONDICOES.length >= MAX_CONDICOES)
                return erro(
                    c.ws,
                    `A mesa já tem ${MAX_CONDICOES} condições (o máximo). Exclua alguma para criar outra.`,
                );
            definirCondicoes(
                ordenarCondicoes(existe ? CONDICOES.map((x) => (x.id === nova.id ? nova : x)) : [...CONDICOES, nova]),
            );
            gravarCondicoes();
            avisarTodos({ tipo: "condicao_salva", condicao: nova });
            return;
        }
        case "excluir_condicao": {
            // O MESTRE exclui uma condição: ela sai da lista E de todos os tokens (modelos e peças) que a tinham; cada token afetado é regravado e avisado.
            if (!c.mestre) return erro(c.ws, "Só o mestre exclui condições.");
            if (!podeExcluirCondicao(pedido.id))
                return erro(c.ws, "A condição Morto não pode ser excluída: o jogo a usa para o X vermelho do token.");
            if (!CONDICOES.some((x) => x.id === pedido.id)) return erro(c.ws, "Essa condição não existe.");
            definirCondicoes(CONDICOES.filter((x) => x.id !== pedido.id));
            gravarCondicoes();
            avisarTodos({ tipo: "condicao_excluida", id: pedido.id });
            for (const t of estado.tokens) {
                if (!t.condicoes.includes(pedido.id)) continue;
                t.condicoes = t.condicoes.filter((x) => x !== pedido.id);
                avisarCada((c2) =>
                    pecaOcultaPelaFog(c2, t)
                        ? null
                        : { tipo: "condicoes_atualizadas", id: t.id, condicoes: t.condicoes },
                );
                agendarGravacaoDoToken(t.id);
            }
            return;
        }
        case "restaurar_condicoes": {
            // O MESTRE recria as condições de FÁBRICA que foram excluídas (as que ainda existem, editadas ou não, ficam como estão).
            if (!c.mestre) return erro(c.ws, "Só o mestre restaura condições.");
            const faltam = CONDICOES_DE_FABRICA.filter((f) => !CONDICOES.some((x) => x.id === f.id));
            if (faltam.length === 0) return erro(c.ws, "Todas as condições de fábrica já estão na mesa.");
            definirCondicoes(ordenarCondicoes([...CONDICOES, ...faltam]));
            gravarCondicoes();
            avisarTodos({ tipo: "condicoes_definidas", condicoes: copiarCondicoes(CONDICOES) });
            return;
        }
        case "guardar_token": {
            const token = buscarToken(pedido.id);
            if (!token) return erro(c.ws, "Esse token não existe.");
            if (!podeNoToken(c, token, "editar")) return erro(c.ws, SEM_PERMISSAO); // (guardar na bolsa é uma configuração do token: leitor não faz)
            guardarToken(token.id);
            avisarTodos({ tipo: "token_guardado", id: token.id });
            agendarGravacaoDoToken(token.id);
            return;
        }
        case "colocar_modelo":
            naFilaDeArquivos(() => criarPecaNoServidor(c, pedido));
            return;
        case "definir_grade": {
            // A espessura e a cor da grade são da MESA: só o mestre as muda. O servidor limpa (limites e cor "#rrggbb"), grava em mesa.json e avisa todos.
            if (!c.mestre) return erro(c.ws, "Só o mestre pode mudar a grade.");
            definirGradeDaMesa({ espessura: pedido.espessura, cor: pedido.cor, alfa: pedido.alfa });
            const idDaGrade = mapaAtual;
            if (idDaGrade !== null) {
                lembrarGradeDaCena(idDaGrade, estado.grade); // (cada mapa guarda a SUA grade)
                avisarMapasDefinidos();
            }
            avisarCada((c2) =>
                mapaDaConexao(c2) === mapaAtual ? { tipo: "grade_definida", grade: estado.grade } : null,
            ); // (só quem está no mapa do mestre)
            naFilaDeArquivos(() => gravarMesaAtual());
            return;
        }
        case "definir_tamanho": {
            if (!c.mestre) return erro(c.ws, "Só o mestre pode mudar o tamanho do tabuleiro.");
            // O tamanho do tabuleiro é do SERVIDOR (ele valida as posições com ele): limita ao permitido, puxa para dentro os tokens que ficaram fora, grava e avisa todos.
            const movidos = definirTamanhoTabuleiro(pedido.colunas, pedido.linhas);
            const idDoMapa = mapaAtual;
            lembrarTamanhoDaCena(idDoMapa, estado.colunas, estado.linhas); // (cada cena guarda o seu tamanho)
            if (ajustarFogAoTamanho(idDoMapa, estado.colunas, estado.linhas)) avisarFogDoMapa(idDoMapa); // (o fog acompanha o tamanho novo)
            avisarMapasDefinidos(); // (a biblioteca leva o tamanho de cada mapa: o navegador do mestre não manda a previsão da imagem por cima do que ele configurou)
            avisarCada((c2) =>
                mapaDaConexao(c2) === mapaAtual
                    ? { tipo: "tamanho_definido", colunas: estado.colunas, linhas: estado.linhas }
                    : null,
            ); // (só quem está no mapa do mestre; cada navegador refaz a mesma conta e puxa os tokens para dentro)
            for (const token of movidos) agendarGravacaoDoToken(token.id);
            naFilaDeArquivos(() => gravarMesaAtual());
            return;
        }
        case "ajustar_valor_ficha": {
            // "+" e "−" (ou o número digitado) de uma variável que muda: o cliente só diz QUAL ficha, QUAL variável e QUANTO somar; o servidor confere, limita ao intervalo, grava e avisa todos.
            const fichaAjustada = estado.fichas.find((f) => f.id === pedido.ficha);
            if (fichaAjustada && !podeNaFicha(c, fichaAjustada, "editar")) return erro(c.ws, SEM_PERMISSAO);
            const resultado = ajustarValorDaFicha(pedido.ficha, pedido.nome, pedido.delta);
            if (!resultado.ok) return erro(c.ws, resultado.erro);
            avisarValoresDaFicha(pedido.ficha);
            for (const token of sincronizarValoresDaFicha(pedido.ficha)) agendarGravacaoDoToken(token.id); // (as barras dos tokens dela espelham o valor)
            naFilaDeArquivos(() => gravarMesaAtual());
            return;
        }
        case "aplicar_acao": {
            // "Dano", "Cura"...: o cliente só diz QUAL token, QUAL ação e o VALOR escrito (número ou dados); o servidor confere, sorteia os dados, muda o valor da peça, grava e avisa todos.
            const alvo = buscarToken(pedido.token);
            if (!alvo) return erro(c.ws, "Esse token não existe.");
            if (!podeRolar(c)) return erro(c.ws, "Calma! Você está agindo rápido demais.");
            const resultado = aplicarAcao(alvo, pedido.acao, pedido.valor, sortear);
            if (!resultado.ok) return erro(c.ws, resultado.erro);
            publicarResultadoDeAcao(autor, alvo, resultado, frasePraChatDaAcao(alvo, pedido.acao, resultado));
            return;
        }
        case "aplicar_acao_varios": {
            // Dano ou cura em ÁREA: a mesma ação em vários tokens selecionados. Os dados são rolados UMA vez (o mesmo total para todos) e cada token perde ou ganha dentro do status e do máximo DELE.
            // Qualquer jogador pode (como no dano de um token só); o limite anti-spam gasta UMA rolagem. UMA FRASE POR TOKEN no chat (06/12/2026, pedido do dono; antes era um resumo "Dano 8 em 3 tokens").
            const alvos = pedido.tokens.flatMap((id) => buscarToken(id) ?? []);
            if (alvos.length !== pedido.tokens.length || alvos.some((t) => t.guardado))
                return erro(c.ws, "Algum token não está no tabuleiro.");
            if (!podeRolar(c)) return erro(c.ws, "Calma! Você está agindo rápido demais.");
            const feito = aplicarAcaoEmVarios(alvos, pedido.acao, pedido.valor, sortear);
            if (!feito.ok) return erro(c.ws, feito.erro);
            for (const { token, resultado } of feito.itens) publicarResultadoDeAcao(autor, token, resultado, frasePraChatDaAcao(token, pedido.acao, resultado));
            return;
        }
        case "condicao_varios": {
            // Liga (ou desliga) uma condição em vários tokens de uma vez: o servidor confere que todos existem e a condição também, muda, grava e avisa todos.
            const alvos = pedido.tokens.flatMap((id) => buscarToken(id) ?? []);
            if (alvos.length !== pedido.tokens.length || alvos.some((t) => t.guardado))
                return erro(c.ws, "Algum token não está no tabuleiro.");
            for (const alvo of alvos) {
                if (!definirCondicao(alvo.id, pedido.condicao, pedido.ligar))
                    return erro(c.ws, "Essa condição não existe.");
                avisarCada((c2) =>
                    pecaOcultaPelaFog(c2, alvo)
                        ? null
                        : { tipo: "condicoes_atualizadas", id: alvo.id, condicoes: alvo.condicoes },
                );
                agendarGravacaoDoToken(alvo.id);
            }
            return;
        }
        case "iniciativa": {
            // Comentado por marcus, agora quero que qualquer um adcione a iniciativa
            // if (!c.mestre) return erro(c.ws, "Só o mestre mexe na iniciativa."); // (nesta etapa; o jogador rolar a do próprio token fica para depois)
            // Uma ação na ORDEM DE COMBATE (a lista, quem tem a vez, a rodada): o servidor confere, aplica com as regras de iniciativa.ts, guarda em mesa.json e avisa todos.
            let { acao } = pedido;
            if (acao.acao === "adicionar" && acao.token !== null) {
                const token = buscarToken(acao.token);
                if (!token) return erro(c.ws, "Esse token não existe.");
                if (acao.rolar) {
                    // "Adicionar à iniciativa" pelo token: o SERVIDOR rola a "Iniciativa" da ficha dele (o valor do pedido é ignorado); sem essa rolagem, entra com 0.
                    const rolado = rolarIniciativaDoToken(token, sortear);
                    if (rolado && !podeRolar(c)) return erro(c.ws, "Calma! Você está rolando rápido demais.");
                    if (rolado)
                        avisarTodos({
                            tipo: "mensagem",
                            mensagem: adicionarRolagemDeFicha(autor, rolado.resultado, token.id),
                        });
                    acao = {
                        acao: "adicionar",
                        nome: acao.nome,
                        token: acao.token,
                        valor: rolado ? Math.round(rolado.total) : 0,
                    };
                }
            }
            const resultado = aplicarAcaoDaIniciativa(acao);
            if (!resultado.ok) return erro(c.ws, resultado.erro);
            avisarTodos({ tipo: "iniciativa_definida", iniciativa: iniciativaComoObjeto() });
            naFilaDeArquivos(() => gravarMesaAtual());
            return;
        }
        case "arrastar_resultado": {
            // O TOTAL de uma rolagem do chat foi solto num token (só DANO): o cliente só diz QUAL token e QUAL mensagem; o servidor lê o total da mensagem, acha o status marcado com
            // "Valor subtraído por números arrastados", tira o valor e avisa todos (as mesmas regras da ação "Dano").
            const alvo = buscarToken(pedido.token);
            if (!alvo || alvo.guardado) return erro(c.ws, "Esse token não está no tabuleiro.");
            const mensagemArrastada = estado.mensagens.find((m) => m.id === pedido.mensagem);
            if (mensagemArrastada && !mensagemVisivelPara(c, mensagemArrastada))
                return erro(c.ws, "Essa mensagem não é uma rolagem."); // (uma rolagem secreta que esta pessoa não vê não existe para ela)
            const total = totalDaRolagem(pedido.mensagem, pedido.indice, pedido.dado);
            if (total === null) return erro(c.ws, "Essa mensagem não é uma rolagem.");
            if (!podeRolar(c)) return erro(c.ws, "Calma! Você está agindo rápido demais.");
            const resultado = aplicarResultado(alvo, total, efeitoDaRolagem(pedido.mensagem, pedido.indice)); // ({cura} soma ao HP; {dano} ou sem etiqueta tira; o efeito vem da MENSAGEM guardada no servidor, não do navegador)
            if (!resultado.ok) return erro(c.ws, resultado.erro);
            publicarResultadoDeAcao(autor, alvo, resultado, null, tipoDoEfeitoDaRolagem(pedido.mensagem, pedido.indice), lancadorDaRolagem(pedido.mensagem)); // (sem frase no chat: pedido do dono, 11/12/2026)
            return;
        }
        case "arrastar_resultado_varios": {
            // O TOTAL de uma rolagem do chat solto em VÁRIOS tokens selecionados (06/12/2026): as mesmas regras do de um token só, para cada um. O limite anti-spam gasta UMA vez. Cada token recebe
            // o total dentro do status e do máximo DELE, e o chat ganha UMA FRASE POR TOKEN (quem perdeu ou ganhou quanto). Quem não tem o status é pulado (e quem arrastou é avisado).
            const alvos = pedido.tokens.flatMap((id) => buscarToken(id) ?? []);
            if (alvos.length !== pedido.tokens.length || alvos.some((t) => t.guardado)) return erro(c.ws, "Algum token não está no tabuleiro.");
            const mensagemArrastada = estado.mensagens.find((m) => m.id === pedido.mensagem);
            if (mensagemArrastada && !mensagemVisivelPara(c, mensagemArrastada)) return erro(c.ws, "Essa mensagem não é uma rolagem.");
            const total = totalDaRolagem(pedido.mensagem, pedido.indice, pedido.dado);
            if (total === null) return erro(c.ws, "Essa mensagem não é uma rolagem.");
            if (!podeRolar(c)) return erro(c.ws, "Calma! Você está agindo rápido demais.");
            const feito = aplicarResultadoEmVarios(alvos, total, efeitoDaRolagem(pedido.mensagem, pedido.indice));
            const tipoDoEfeito = tipoDoEfeitoDaRolagem(pedido.mensagem, pedido.indice);
            const lancador = lancadorDaRolagem(pedido.mensagem);
            for (const { token, resultado } of feito.itens) publicarResultadoDeAcao(autor, token, resultado, null, tipoDoEfeito, lancador); // (sem frase no chat)
            if (feito.pulados.length > 0) return erro(c.ws, feito.itens.length === 0 ? feito.pulados[0].erro : avisoDosPulados(feito.pulados));
            return;
        }
        case "definir_acoes": {
            if (!c.mestre) return erro(c.ws, "Só o mestre pode mudar as ações da mesa.");
            // As AÇÕES são da MESA INTEIRA (como os status): o servidor limpa a lista, guarda em mesa.json e avisa todos.
            if (!definirAcoesDaMesa(pedido.acoes)) return erro(c.ws, "Lista de ações inválida.");
            avisarTodos({ tipo: "acoes_definidas", acoes: estado.acoesDaMesa });
            naFilaDeArquivos(() => gravarMesaAtual());
            return;
        }
        case "definir_status": {
            if (!c.mestre) return erro(c.ws, "Só o mestre pode mudar os status da mesa.");
            // A regra dos STATUS é da MESA INTEIRA: vale para todos os tokens e peças (sem escolher nenhum). O servidor limpa a lista, copia para todos, refaz os valores das peças
            // se a estrutura mudou, grava (mesa.json e o arquivo de cada token) e avisa todos.
            definirStatusDaMesa(pedido.status);
            avisarCada((c) => ({
                tipo: "status_definidos",
                status: estado.statusDaMesa,
                pecas: estado.tokens
                    .filter((t) => t.copiaDe !== null)
                    .map((t) => ({ id: t.id, valores: valoresParaConexao(c, t) })),
            }));
            for (const token of estado.tokens) agendarGravacaoDoToken(token.id);
            naFilaDeArquivos(() => gravarMesaAtual());
            return;
        }
        case "criar_token":
            naFilaDeArquivos(() => criarTokenNoServidor(c, pedido));
            return;
        case "duplicar_token":
            naFilaDeArquivos(() => duplicarTokenNoServidor(c, pedido.id));
            return;
        case "editar_token": {
            // A ESTRELA é de cada pessoa: qualquer um que veja o token favorita o dele; o resto do pedido segue as regras de sempre.
            let mudancas = pedido.mudancas;
            if (mudancas.favorito !== undefined) {
                const { favorito, ...resto } = mudancas;
                const alvoDaEstrela = buscarToken(pedido.id);
                if (!alvoDaEstrela || alvoDaEstrela.copiaDe !== null || !tokenParaConexaoSemEstrela(c, alvoDaEstrela))
                    return erro(c.ws, "Esse token não existe.");
                definirFavoritoDe(c.usuario, "tokens", alvoDaEstrela.id, favorito === true);
                for (const x of conexoes)
                    if (x.usuario === c.usuario && x.jogador && x.ws.readyState === WebSocket.OPEN) {
                        const v = tokenParaConexao(x, alvoDaEstrela);
                        if (v) enviar(x.ws, { tipo: "token_editado", token: v });
                    }
                if (Object.keys(resto).length === 0) return;
                mudancas = resto;
            }
            // Ficha ÚNICA que já tem outro token: recusa com o motivo (o modelo de uma peça não conta: ela só espelha).
            const alvoDaEdicao = buscarToken(pedido.id);
            // A EMANAÇÃO (aura) é de TODOS (pedido do dono, 19/11/2026: "qualquer jogador coloca emanações em qualquer token, sem nenhuma autoridade"): um pedido que SÓ mexe nela vale para qualquer pessoa, em qualquer token que
            // esteja no tabuleiro; nada mais do token pode mudar por esse caminho. Vale só para ESSE token (08/12/2026, pedido do dono: antes ia para o MODELO e todas as peças
            // copiavam, então pôr a aura num goblin dava a aura a todos os goblins).
            const soEmanacao = mudancas.emanacao !== undefined && Object.keys(mudancas).length === 1;
            const noTabuleiro = !!alvoDaEdicao && !alvoDaEdicao.guardado;
            const emanacaoLivre = soEmanacao && noTabuleiro;
            const idDaEdicao = pedido.id;
            if (!emanacaoLivre && alvoDaEdicao && !podeNoToken(c, alvoDaEdicao, "editar"))
                return erro(
                    c.ws,
                    "Você só pode mudar as configurações dos tokens que o mestre liberou como EDITOR para você.",
                );
            // Quem não é mestre não mexe nos GRUPOS nem na estrela (a liberação por grupo seria um atalho para dar acesso a si mesmo), e só liga uma ficha que pode editar.
            if (!c.mestre && (mudancas.grupos !== undefined || false))
                return erro(c.ws, "Só o mestre mexe nos grupos e nos favoritos.");
            if (!c.mestre && typeof mudancas.ficha === "number") {
                const fichaLigada = estado.fichas.find((f) => f.id === mudancas.ficha);
                if (!fichaLigada || !podeNaFicha(c, fichaLigada, "editar")) return erro(c.ws, SEM_PERMISSAO);
            }
            if (alvoDaEdicao && alvoDaEdicao.copiaDe === null && typeof mudancas.ficha === "number") {
                const ocupada = motivoFichaOcupada(mudancas.ficha, alvoDaEdicao.id);
                if (ocupada) return erro(c.ws, ocupada);
            }
            // editarToken aplica as MESMAS regras da criação (nome aparado, tamanho de 1 a 4, cores válidas, imagem válida).
            const fichaAntes = alvoDaEdicao?.ficha ?? null;
            const token = editarToken(idDaEdicao, mudancas);
            if (!token) return erro(c.ws, "Esse token não existe.");
            // Trocou a FICHA ligada: quem tinha acesso ao token passa a ver a nova e deixa de ver a antiga (o acesso ao token vale para a ficha ligada).
            if (mudancas.ficha !== undefined && token.copiaDe === null && token.ficha !== fichaAntes)
                sincronizarVisaoDeTodos([token.id], fichaAntes === null ? [] : [fichaAntes]);
            avisarToken("token_editado", token);
            agendarGravacaoDoToken(token.id);
            if (mudancas.grupos !== undefined && token.copiaDe === null) sincronizarVisaoDeTodos([token.id], []); // (os grupos mudaram: quem tem acesso pelo grupo ganha ou perde este token)
            // Editar um token da BOLSA atualiza as PEÇAS dele no tabuleiro (visual, ficha, status): cada uma é avisada e regravada.
            if (token.copiaDe === null) {
                for (const peca of pecasDoModelo(token.id)) {
                    avisarToken("token_editado", peca);
                    agendarGravacaoDoToken(peca.id);
                }
            }
            return;
        }
        case "excluir_token": {
            const alvo = buscarToken(pedido.id);
            if (!alvo) return erro(c.ws, "Esse token não existe.");
            // Excluir o token da BOLSA é só do dono e do mestre; tirar uma PEÇA do tabuleiro (arrastá-la para a bolsa) vale para quem pode USAR o token: leitor, editor, dono e o mestre.
            if (!podeNoToken(c, alvo, alvo.copiaDe === null ? "excluir" : "usar"))
                return erro(
                    c.ws,
                    alvo.copiaDe === null ? "Só o dono do token e o mestre podem excluí-lo." : SEM_PERMISSAO,
                );
            // Excluir um token da BOLSA também exclui as PEÇAS dele; excluir uma peça ("Remover do tabuleiro") só apaga ela. Cada arquivo some da pasta certa.
            const apagados = [alvo, ...(alvo.copiaDe === null ? pecasDoModelo(alvo.id) : [])].map((t) => ({
                id: t.id,
                pasta: pastaDoToken(t),
            }));
            excluirTokenComPecas(pedido.id);
            if (alvo.copiaDe === null) {
                esquecerItem("tokens", alvo.id); // (some do documento de permissões)
                naFilaDeArquivos(() => gravarPermissoes());
                avisarPermissoes();
            }
            for (const { id, pasta } of apagados) {
                tokensSujos.delete(id); // não há mais o que gravar
                avisarTodos({ tipo: "token_excluido", id });
                naFilaDeArquivos(() => apagarDaPasta(pasta, id)); // e o arquivo dele some
            }
            return;
        }
        case "enviar_mensagem": {
            if (!podeEscrever(c)) return erro(c.ws, "Calma! Você está escrevendo rápido demais.");
            // adicionarMensagem aplica o limite de 72 caracteres e recusa texto vazio (devolve null).
            const mensagem = adicionarMensagem(autor, pedido.texto);
            if (!mensagem) return erro(c.ws, "Mensagem vazia ou longa demais.");
            avisarTodos({ tipo: "mensagem", mensagem });
            return;
        }
        case "rolar_dados": {
            if (!rolagemValida(pedido.lados, pedido.quantidade, pedido.modificador))
                return erro(c.ws, "Rolagem inválida.");
            if (!podeRolar(c)) return erro(c.ws, "Calma! Você está rolando rápido demais.");
            const rolagem = rolarDados(pedido.lados, pedido.quantidade, pedido.modificador, sortear); // o SERVIDOR sorteia
            avisarMensagem(c, adicionarRolagem(autor, rolagem, pedido.secreta === true)); // (em modo mestre só o mestre e quem rolou veem)
            return;
        }
        case "rolar_conta": {
            // O "/r" do chat: uma conta com dados digitada na hora (sem variáveis). Entra no MESMO limite das rolagens; o servidor confere a conta e sorteia.
            if (!podeRolar(c)) return erro(c.ws, "Calma! Você está rolando rápido demais.");
            const feito = rolarConta(pedido.texto, sortear);
            if (!feito.ok) return erro(c.ws, feito.erro);
            avisarMensagem(c, adicionarRolagemDeFicha(autor, feito.valor, undefined, pedido.secreta === true));
            return;
        }
        case "rolar_ficha": {
            // Rola a rolagem de uma ficha SALVA: o cliente só diz QUAL (ficha, versão, aba e posição); o texto e o sorteio são do servidor.
            const ficha = estado.fichas.find((f) => f.id === pedido.id);
            if (!ficha) return erro(c.ws, "Essa ficha não existe.");
            if (!podeNaFicha(c, ficha, "ler")) return erro(c.ws, SEM_PERMISSAO);
            if (ficha.versao !== pedido.versao)
                return erro(c.ws, "Esta ficha foi alterada. Feche e abra de novo para rolar.");
            const analise = analiseDaFicha(ficha, pedido.aba);
            if (!analise) return erro(c.ws, "Essa página não existe.");
            const resultado = rolarDaFichaComSeguinte(analise, pedido.indice, pedido.nome, ficha, sortear, pedido.cartao); // o SERVIDOR sorteia (com `cartao`: só uma rolagem de dentro do cartão) (e prepara o botão da rolagem ENCADEADA, se houver)
            if (!resultado.ok) return erro(c.ws, resultado.erro);
            if (!podeRolar(c)) return erro(c.ws, "Calma! Você está rolando rápido demais."); // (só gasta ficha do balde numa rolagem que de fato vai acontecer)
            // O token que "rolou": só vale se existe e tem ESTA ficha (se não, a mensagem sai sem token e o chat usa o ícone padrão).
            avisarMensagem(
                c,
                adicionarRolagemDeFicha(
                    autor,
                    resultado.valor,
                    tokenDaRolagem(ficha.id, pedido.token),
                    pedido.secreta === true,
                ),
            );
            return;
        }
        case "usar_cartao": {
            // Usa o CARTÃO de uma ficha SALVA: como na rolagem, o cliente só diz QUAL (ficha, versão, aba e posição); o texto, as contas e o sorteio são do servidor.
            const ficha = estado.fichas.find((f) => f.id === pedido.id);
            if (!ficha) return erro(c.ws, "Essa ficha não existe.");
            if (!podeNaFicha(c, ficha, "ler")) return erro(c.ws, SEM_PERMISSAO);
            if (ficha.versao !== pedido.versao)
                return erro(c.ws, "Esta ficha foi alterada. Feche e abra de novo para usar o cartão.");
            const analise = analiseDaFicha(ficha, pedido.aba);
            if (!analise) return erro(c.ws, "Essa página não existe.");
            const resultado = rolarCartaoDaAnalise(analise, pedido.indice, ficha.nome, sortear); // o SERVIDOR calcula e sorteia
            if (!resultado.ok) return erro(c.ws, resultado.erro);
            if (!podeRolar(c)) return erro(c.ws, "Calma! Você está rolando rápido demais."); // (o limite anti-spam é o mesmo das rolagens)
            avisarMensagem(
                c,
                adicionarCartaoDeFicha(
                    autor,
                    resultado.valor,
                    tokenDaRolagem(ficha.id, pedido.token),
                    pedido.secreta === true,
                ),
            );
            return;
        }
        case "desenhar": {
            // Um desenho novo (lápis ou forma) no mapa atual: o pedido já foi conferido pela forma (`limparDesenho`); o servidor dá o id e o autor e avisa todos (todos podem desenhar).
            const meuMapa = mapaDaConexao(c);
            if (!c.mestre && meuMapa === null) return erro(c.ws, "Você não está em nenhum mapa.");
            const criado = adicionarDesenhoNoMapa(meuMapa, pedido.desenho, c.usuario);
            if (!criado) return erro(c.ws, "Este mapa já tem desenhos demais. Peça ao mestre para apagar alguns.");
            if (criado.tipo === "area") avisarPreviaDeAreaDe(c, meuMapa, null, 0); // (a área foi fixada: a prévia dela some da tela dos outros, por garantia)
            avisarCada((c2) =>
                mapaDaConexao(c2) === meuMapa && !desenhoOcultoPara(c2, criado, meuMapa)
                    ? { tipo: "desenho_criado", desenho: criado, ...(pedido.ref !== undefined && { ref: pedido.ref }) }
                    : null,
            ); // (só quem vê o mapa vê o desenho)
            return;
        }
        case "ping": {
            // Um PING: quem está na MESMA cena vê (e quem tem o ponto sob o fog não: só o autor e o mestre). Não é guardado; no máximo 5 por segundo por pessoa (balde que enche aos poucos).
            const meuMapa = mapaDaConexao(c);
            if (!c.mestre && meuMapa === null) return;
            const vale = podePingar(c);
            if (vale === "intervalo") return; // (o mini delay entre pings: só ignora)
            if (vale === "limite") {
                const agora = Date.now();
                if (agora - (ultimoAvisoDePing.get(c) ?? 0) > 1500) {
                    ultimoAvisoDePing.set(c, agora);
                    erro(c.ws, "Calma! Você está pingando rápido demais."); // (o excesso é descartado AQUI, antes de reenviar a qualquer um; o aviso deixa claro que há um limite)
                }
                return;
            }
            const { colunas, linhas } = tamanhoDoMapa(meuMapa);
            const col = Math.min(Math.max(pedido.col, 0), colunas);
            const row = Math.min(Math.max(pedido.row, 0), linhas);
            const base = {
                tipo: "ping" as const,
                col,
                row,
                forma: pedido.forma,
                cor: pedido.cor,
                usuario: c.usuario,
                apelido: c.jogador?.apelido ?? "",
            };
            avisarCada((c2) =>
                mapaDaConexao(c2) === meuMapa && (c2 === c || !pontoOcultoPara(c2, meuMapa, col, row))
                    ? { ...base, ...(c2 === c && { seu: true }) }
                    : null,
            );
            return;
        }
        case "regua": {
            // A RÉGUA de quem mede: os outros da mesma cena a veem (não é guardada). Os pontos são limitados ao tabuleiro da cena; sob o fog, só o autor e o mestre veem.
            const meuMapa = mapaDaConexao(c);
            if (!c.mestre && meuMapa === null) return;
            const agora = Date.now();
            if (pedido.caminho !== null && agora - (ultimaRegua.get(c) ?? 0) < MS_ENTRE_ENVIOS_REGUA) return;
            ultimaRegua.set(c, agora);
            const { colunas, linhas } = tamanhoDoMapa(meuMapa);
            const caminho =
                pedido.caminho === null
                    ? null
                    : pedido.caminho.map((p) => ({
                          col: Math.min(p.col, colunas - 1),
                          row: Math.min(p.row, linhas - 1),
                      }));
            avisarReguaDe(c, meuMapa, caminho, pedido.cor);
            return;
        }
        case "area_previa": {
            // A PRÉVIA da área que a pessoa está posicionando: os outros da cena a veem ao vivo (não é guardada). A origem fica limitada ao tabuleiro da cena.
            const meuMapa = mapaDaConexao(c);
            if (!c.mestre && meuMapa === null) return;
            const agora = Date.now();
            if (pedido.area !== null && agora - (ultimaPreviaDeArea.get(c) ?? 0) < MS_ENTRE_ENVIOS_REGUA) return;
            ultimaPreviaDeArea.set(c, agora);
            const { colunas, linhas } = tamanhoDoMapa(meuMapa);
            const area =
                pedido.area === null
                    ? null
                    : {
                          ...pedido.area,
                          x: Math.min(Math.max(pedido.area.x, 0), colunas),
                          y: Math.min(Math.max(pedido.area.y, 0), linhas),
                      };
            avisarPreviaDeAreaDe(c, meuMapa, area, pedido.cor, pedido.alfa);
            return;
        }
        case "apagar_desenhos": {
            // A borracha, o Ctrl+Z e o "Apagar tudo": o mestre apaga todos; os outros, só os desenhos que eles mesmos fizeram (o resto do pedido é ignorado).
            const meuMapa = mapaDaConexao(c);
            const apagados = apagarDesenhosDoMapa(meuMapa, pedido.ids, c.usuario, c.mestre);
            if (apagados.length === 0) {
                if (!c.mestre) erro(c.ws, "Você só pode apagar os desenhos que você mesmo fez.");
                return;
            }
            avisarCada((c2) => (mapaDaConexao(c2) === meuMapa ? { tipo: "desenhos_apagados", ids: apagados } : null));
            return;
        }
        case "liberar": {
            // O MESTRE libera (ou tira a liberação de) um token, uma ficha ou um GRUPO inteiro para um usuário, como leitor ou editor. Guarda em permissoes.json e refaz a visão dessa pessoa.
            if (!c.mestre) return erro(c.ws, "Só o mestre libera itens para os jogadores.");
            const { item, id, usuario, nivel } = pedido;
            if (item === "pastas") {
                // Liberar uma PASTA: vale para ela, para as pastas dentro dela e para os tokens/fichas que estão nelas.
                if (!estado.pastas.some((p) => p.id === id)) return erro(c.ws, "Essa pasta não existe.");
                const registro = (permissoes.pastas[String(id)] ??= { dono: null, acessos: {} });
                if (nivel === null) delete registro.acessos[usuario];
                else registro.acessos[usuario] = nivel;
                naFilaDeArquivos(() => gravarPermissoes());
                avisarPermissoes();
                refazerVisaoDasPastas();
                return;
            }
            if (item === "grupos") {
                if (!estado.grupos.some((g) => g.id === id)) return erro(c.ws, "Esse grupo não existe.");
                const doGrupo = (permissoes.grupos[String(id)] ??= {});
                if (nivel === null) delete doGrupo[usuario];
                else doGrupo[usuario] = nivel;
                if (Object.keys(doGrupo).length === 0) delete permissoes.grupos[String(id)];
            } else {
                const existe =
                    item === "tokens" ? buscarToken(id)?.copiaDe === null : estado.fichas.some((f) => f.id === id);
                if (!existe) return erro(c.ws, item === "tokens" ? "Esse token não existe." : "Essa ficha não existe.");
                // O token e a ficha são liberados SEPARADAMENTE (pedido do dono, 17/11/2026): compartilhar um não leva o outro, mesmo ligados.
                const registro = (permissoes[item][String(id)] ??= { dono: null, acessos: {} });
                if (nivel === null) delete registro.acessos[usuario];
                else registro.acessos[usuario] = nivel;
            }
            naFilaDeArquivos(() => gravarPermissoes());
            avisarPermissoes();
            // quem é afetado: o próprio item, ou todos os tokens e fichas do grupo
            const tokensAfetados =
                item === "tokens"
                    ? [id]
                    : item === "fichas"
                      ? []
                      : estado.tokens.filter((t) => t.copiaDe === null && t.grupos.includes(id)).map((t) => t.id);
            const fichasAfetadas =
                item === "fichas"
                    ? [id]
                    : item === "tokens"
                      ? []
                      : estado.fichas.filter((f) => f.grupos.includes(id)).map((f) => f.id);
            sincronizarVisaoDe(usuario, tokensAfetados, fichasAfetadas);
            if (item === "grupos") refazerVisaoDasNotas(); // (um grupo também dá acesso às NOTAS dele, desde 09/12/2026)
            return;
        }
        case "definir_limites": {
            if (!c.mestre) return erro(c.ws, "Só o mestre muda os limites da mesa.");
            if (!c.direto) return erro(c.ws, SO_NO_COMPUTADOR_DO_SERVIDOR);
            permissoes.limites = {
                tokensPorJogador: Math.min(pedido.tokens, LIMITE_MAXIMO_POR_JOGADOR),
                fichasPorJogador: Math.min(pedido.fichas, LIMITE_MAXIMO_POR_JOGADOR),
            };
            naFilaDeArquivos(() => gravarPermissoes());
            avisarPermissoes();
            return;
        }
        case "organizar_mapas": {
            // PASTAS E GRUPOS DOS MAPAS (11/12/2026): só o mestre. A pasta precisa ser de MAPAS (ou null = raiz); os grupos que não existem são ignorados.
            if (!c.mestre) return erro(c.ws, "Só o mestre organiza os mapas.");
            const { pasta, grupos } = pedido;
            if (pasta !== undefined && pasta !== null && !estado.pastas.some((p) => p.id === pasta && p.tipo === "mapas")) return erro(c.ws, "Essa pasta não existe.");
            const ids = pedido.ids.filter((id) => acharMapa(id) !== undefined);
            if (ids.length === 0) return erro(c.ws, "Esse mapa não existe.");
            const gruposValidos = grupos?.filter((g) => estado.grupos.some((x) => x.id === g));
            naFilaDeArquivos(async () => {
                if ((await organizarMapas(ids, pasta, gruposValidos)) > 0) avisarMapasDefinidos();
            });
            return;
        }
        case "definir_quem_ve_mapa": {
            // O mestre escolhe quem vê um mapa (todos os jogadores, jogadores específicos ou só ele). Quem passa a não ver o mapa ATUAL recebe o tabuleiro vazio, e vice-versa.
            if (!c.mestre) return erro(c.ws, "Só o mestre escolhe quem vê um mapa.");
            const { id, todos, usuarios } = pedido;
            naFilaDeArquivos(async () => {
                if (!(await definirQuemVeMapa(id, todos, usuarios))) return erro(c.ws, "Esse mapa não existe.");
                avisarMapasDefinidos();
                avisarMapaAtual(false, id); // (quem está nesse mapa recebe o que pode ver dele)
            });
            return;
        }
        case "banir": {
            // O mestre bane (ou desbane) um jogador: o banido é desconectado na hora e não consegue entrar de novo. Não se bane um mestre nem a si mesmo.
            if (!c.mestre) return erro(c.ws, "Só o mestre bane jogadores.");
            if (!c.direto) return erro(c.ws, SO_NO_COMPUTADOR_DO_SERVIDOR);
            if (pedido.banir) {
                if (pedido.usuario === c.usuario) return erro(c.ws, "Você não pode banir a si mesmo.");
                if (
                    pedido.usuario === permissoes.dono ||
                    permissoes.mestres.includes(pedido.usuario) ||
                    [...conexoes].some((x) => x.usuario === pedido.usuario && x.mestre)
                )
                    return erro(c.ws, "Não dá para banir um mestre: tire o poder de mestre antes.");
                if (!estaBanido(permissoes, pedido.usuario)) {
                    const conhecido = [...conexoes].find((x) => x.usuario === pedido.usuario)?.jogador?.apelido;
                    permissoes.banidos.push({
                        usuario: pedido.usuario,
                        nome: (conhecido ?? pedido.nome ?? pedido.usuario).slice(0, 40),
                    });
                }
                for (const x of [...conexoes]) {
                    if (x.usuario !== pedido.usuario) continue;
                    erro(x.ws, "Você foi banido desta mesa.");
                    x.ws.close(1008, "Banido.");
                }
            } else {
                permissoes.banidos = permissoes.banidos.filter((b) => b.usuario !== pedido.usuario);
            }
            naFilaDeArquivos(() => gravarPermissoes());
            avisarPermissoes();
            return;
        }
        case "conta_sessoes":
        case "conta_apagar":
        case "limpar_acessos": {
            // A TELA CONTAS: só o mestre, e só pelo computador do servidor (um mestre que veio de fora não mexe em contas).
            if (!c.mestre) return erro(c.ws, "Só o mestre mexe nas contas.");
            if (!c.direto) return erro(c.ws, SO_NO_COMPUTADOR_DO_SERVIDOR);
            if (pedido.tipo === "limpar_acessos") {
                const tiradas = limparAcessosDe(permissoes, pedido.usuario);
                naFilaDeArquivos(() => gravarPermissoes());
                avisarPermissoes();
                // Quem perdeu acesso enxerga a mudança na hora (a visão de tokens, fichas e pastas é refeita para todos).
                sincronizarVisaoDeTodos(estado.tokens.filter((t) => t.copiaDe === null).map((t) => t.id), estado.fichas.map((f) => f.id));
                refazerVisaoDasPastas();
                console.log(`  • Acessos limpos: ${tiradas} liberação(ões)${pedido.usuario === null ? " (de todos)" : ` de ${pedido.usuario}`}`);
                return;
            }
            const alvo = contaDoId(pedido.usuario);
            if (!alvo) return erro(c.ws, "Essa conta não existe.");
            if (alvo.mestre) return erro(c.ws, "A conta do mestre não se mexe por aqui (para a senha dela, veja as instruções no console).");
            const derrubar = (motivo: string): void => {
                for (const x of [...conexoes]) {
                    if (x.usuario !== alvo.id) continue;
                    erro(x.ws, motivo);
                    x.ws.close(1008, "Sessão encerrada.");
                }
            };
            if (pedido.tipo === "conta_sessoes") {
                encerrarSessoesDe(alvo.id);
                derrubar("O mestre encerrou a sua sessão. Entre de novo.");
                console.log(`  • Sessões encerradas: ${alvo.nome}`);
                avisarContas();
                return;
            }
            // conta_apagar (o "redefinir senha" de jogador saiu em 08/12/2026: os jogadores não têm senha própria)
            const r = apagarConta(alvo.id);
            if (!r.ok) return erro(c.ws, r.erro);
            derrubar("A sua conta foi apagada pelo mestre.");
            console.log(`  • Conta apagada: ${alvo.nome}`);
            avisarContas();
            return;
        }
        case "definir_mestre": {
            // O mestre dá (ou tira) o poder de mestre a outro usuário. O DONO do servidor nunca perde o poder; ninguém tira o próprio poder por engano (use outro mestre).
            if (!c.mestre) return erro(c.ws, "Só o mestre dá o poder de mestre.");
            if (!c.direto) return erro(c.ws, SO_NO_COMPUTADOR_DO_SERVIDOR);
            if (pedido.usuario === permissoes.dono) return erro(c.ws, "O dono do servidor sempre é mestre.");
            if (!pedido.mestre && pedido.usuario === c.usuario)
                return erro(c.ws, "Peça a outro mestre para tirar o seu poder.");
            const lista = permissoes.mestres.filter((m) => m !== pedido.usuario);
            permissoes.mestres = pedido.mestre ? [...lista, pedido.usuario] : lista;
            naFilaDeArquivos(() => gravarPermissoes());
            atualizarPapeisConectados();
            avisarPermissoes();
            return;
        }
        case "definir_mapa": {
            // O MESTRE troca o mapa atual (um id da biblioteca, ou null): o servidor confere que ele existe, guarda em mesa.json e avisa todos. O tamanho do tabuleiro acompanha pelo pedido `definir_tamanho` do mestre.
            if (!c.mestre) return erro(c.ws, "Só o mestre pode trocar o mapa.");
            if (pedido.id !== null && !acharMapa(pedido.id)) return erro(c.ws, "Esse mapa não existe.");
            const mapaAnterior = mapaAtual;
            if (mapaAnterior !== null && mapaAnterior !== pedido.id) {
                const tamanhoAnterior = { colunas: estado.colunas, linhas: estado.linhas };
                lembrarTamanhoDaCena(mapaAnterior, tamanhoAnterior.colunas, tamanhoAnterior.linhas); // (a cena que o mestre deixa guarda o tamanho e a grade dela)
                lembrarGradeDaCena(mapaAnterior, estado.grade);
            }
            definirMapaDoMestre(pedido.id);
            definirMapaAtual(mapaAtual);
            // A PRIMEIRA vez que a mesa ganha um mapa, as peças que já estavam no tabuleiro (colocadas sem mapa) passam a ser deste: senão sumiriam de vista.
            if (mapaAnterior === null && mapaAtual !== null) {
                for (const p of estado.tokens.filter((t) => t.copiaDe !== null && t.mapa === null)) {
                    p.mapa = mapaAtual;
                    avisarToken("token_editado", p);
                    agendarGravacaoDoToken(p.id);
                }
            } // (as peças novas nascem com o mapa que está à vista)
            // O tamanho do tabuleiro que acompanha o mapa (a previsão do mestre) é aplicado AQUI, com as mesmas regras do `definir_tamanho` (limites, tokens puxados para dentro), e vai no MESMO evento: cada
            // navegador baixa a imagem e só então troca o mapa e o tamanho, de uma vez.
            const guardado = configDaCena(mapaAtual);
            if (guardado.grade)
                definirGradeDaMesa(guardado.grade); // (a grade deste mapa; um mapa novo, sem grade guardada, começa com a de agora)
            else if (mapaAtual !== null) {
                // Um mapa usado pela PRIMEIRA vez começa com a grade de 1 px PRETA, para ajudar a alinhar (pedido do dono, 17/11/2026); depois vale o que o mestre configurar.
                definirGradeDaMesa({ espessura: 1, cor: "#000000" });
                lembrarGradeDaCena(mapaAtual, estado.grade);
                avisarCada((c2) =>
                    mapaDaConexao(c2) === mapaAtual ? { tipo: "grade_definida", grade: estado.grade } : null,
                );
            }
            // O tamanho que o mestre CONFIGUROU para o mapa vale sempre (os mapas lembram as colunas e linhas); a previsão pela imagem (o pedido) só vale para um mapa SEM tamanho guardado (recém-enviado).
            const tamanhoNovo =
                guardado.colunas !== undefined && guardado.linhas !== undefined
                    ? { colunas: guardado.colunas, linhas: guardado.linhas }
                    : pedido.colunas !== undefined && pedido.linhas !== undefined
                      ? { colunas: pedido.colunas, linhas: pedido.linhas }
                      : null;
            const comTamanho = tamanhoNovo !== null;
            const movidos = tamanhoNovo ? definirTamanhoTabuleiro(tamanhoNovo.colunas, tamanhoNovo.linhas) : [];
            const idNovo = mapaAtual;
            if (comTamanho) lembrarTamanhoDaCena(idNovo, estado.colunas, estado.linhas);
            if (comTamanho && ajustarFogAoTamanho(idNovo, estado.colunas, estado.linhas)) avisarFogDoMapa(idNovo);
            // SÓ o mestre vai para o mapa novo: os jogadores ficam onde estavam, até o mestre "mover jogadores" (pedido do dono, 17/11/2026).
            for (const x of conexoes) if (x.mestre) avisarMapaDe(x, true);
            avisarMapasDefinidos();
            avisarJogadores();
            for (const token of movidos) agendarGravacaoDoToken(token.id);
            naFilaDeArquivos(() => gravarMesaAtual());
            return;
        }
        case "criar_pasta": {
            // Uma PASTA nova na bolsa. O mestre cria em qualquer lugar; um JOGADOR cria na raiz ou dentro de uma pasta onde pode editar, e vira o DONO dela.
            if (!c.mestre && pedido.tipoDaPasta === "mapas") return erro(c.ws, "Só o mestre organiza os mapas."); // (a biblioteca de mapas é só do mestre)
            if (!c.mestre && pedido.pai !== null && !podeEditarPasta(c, pedido.pai))
                return erro(c.ws, "Você não pode criar pastas dentro desta pasta.");
            const pasta = montarPasta(pedido.tipoDaPasta, pedido.nome, pedido.pai);
            if (!pasta)
                return erro(
                    c.ws,
                    `Não foi possível criar a pasta (a pasta de cima não existe, já há ${MAX_NIVEIS_PASTA} níveis de pastas, ou o limite de pastas da mesa foi atingido).`,
                );
            naFilaDeArquivos(async () => {
                await gravarNaPasta("pastas", pasta);
                receberPasta(pasta);
                if (!c.mestre) {
                    permissoes.pastas[String(pasta.id)] = { dono: c.usuario, acessos: {} };
                    await gravarPermissoes();
                    avisarPermissoes();
                }
                avisarPasta(pasta);
            });
            return;
        }
        case "editar_pasta": {
            // Renomear e/ou pôr dentro de outra pasta: o mestre, o dono da pasta ou quem é editor dela. Mover leva junto tudo o que está dentro (e a permissão herdada muda: a visão é refeita).
            const pasta = estado.pastas.find((p) => p.id === pedido.id);
            if (!pasta || (!c.mestre && !pastaParaConexao(c, pasta))) return erro(c.ws, "Essa pasta não existe.");
            if (!podeEditarPasta(c, pasta.id)) return erro(c.ws, "Você não pode mudar esta pasta.");
            if (pedido.nome !== undefined) pasta.nome = limparNomeDePasta(pedido.nome);
            const mudouDeLugar = pedido.pai !== undefined && pedido.pai !== pasta.pai;
            if (mudouDeLugar) {
                const destino = pedido.pai ?? null;
                if (!podeMoverPasta(pasta.id, destino))
                    return erro(c.ws, `Não dá para pôr a pasta aí (dentro dela mesma, numa pasta de outro tipo, ou passaria de ${MAX_NIVEIS_PASTA} níveis de pastas).`);
                if (!c.mestre && destino !== null && !podeEditarPasta(c, destino))
                    return erro(c.ws, "Você não pode pôr pastas dentro desta pasta.");
                pasta.pai = destino;
            }
            naFilaDeArquivos(() => gravarNaPasta("pastas", pasta));
            if (mudouDeLugar) refazerVisaoDasPastas();
            else avisarPasta(pasta);
            return;
        }
        case "excluir_pasta": {
            // Apagar uma pasta (o mestre ou o dono): o que estava dentro SOBE para a pasta de cima; nenhum token ou ficha é apagado.
            const pasta = estado.pastas.find((p) => p.id === pedido.id);
            if (!pasta || (!c.mestre && !pastaParaConexao(c, pasta))) return erro(c.ws, "Essa pasta não existe.");
            if (!c.mestre && permissoes.pastas[String(pasta.id)]?.dono !== c.usuario)
                return erro(c.ws, "Só o dono da pasta e o mestre podem apagá-la.");
            const mudou = excluirPasta(pasta.id);
            if (!mudou) return;
            delete permissoes.pastas[String(pasta.id)];
            naFilaDeArquivos(async () => {
                await apagarDaPasta("pastas", pasta.id);
                for (const p of mudou.pastas) await gravarNaPasta("pastas", p);
                for (const f of mudou.fichas) await gravarNaPasta("fichas", f);
                if (pasta.tipo === "notas") await notasSobemDaPasta(pasta.id, pasta.pai); // (as NOTAS de dentro sobem também; 09/12/2026)
                if (pasta.tipo === "mapas" && (await mapasSobemDaPasta(pasta.id, pasta.pai))) avisarMapasDefinidos(); // (e os MAPAS; 11/12/2026)
                await gravarPermissoes();
            });
            for (const t of mudou.tokens) agendarGravacaoDoToken(t.id);
            avisarCada(() => ({ tipo: "pasta_excluida", id: pasta.id }));
            avisarPermissoes();
            refazerVisaoDasPastas();
            return;
        }
        case "mover_para_pasta": {
            // ARRASTAR tokens ou fichas para uma pasta (ou para a raiz). Quem não é mestre só move o que pode EDITAR, e só para uma pasta onde pode editar.
            if (pedido.pasta !== null) {
                const destino = estado.pastas.find((p) => p.id === pedido.pasta);
                if (!destino || destino.tipo !== pedido.item || (!c.mestre && !pastaParaConexao(c, destino)))
                    return erro(c.ws, "Essa pasta não existe.");
                if (!podeEditarPasta(c, destino.id)) return erro(c.ws, "Você não pode pôr itens nesta pasta.");
            }
            if (pedido.item === "notas") {
                // As NOTAS (09/12/2026) moram em servidor/notas.ts: a mesma regra (só as que a pessoa pode EDITAR), gravadas na fila e avisadas a cada um conforme o acesso.
                const { ids, pasta } = pedido;
                naFilaDeArquivos(async () => {
                    const motivo = await moverNotasParaPasta(c, ids, pasta);
                    if (motivo) erro(c.ws, motivo);
                });
                return;
            }
            const permitidos = pedido.ids.filter((id) => {
                if (pedido.item === "tokens") {
                    const t = buscarToken(id);
                    return !!t && t.copiaDe === null && podeNoToken(c, t, "editar");
                }
                const f = estado.fichas.find((x) => x.id === id);
                return !!f && podeNaFicha(c, f, "editar");
            });
            if (permitidos.length === 0) return erro(c.ws, SEM_PERMISSAO);
            const mudaram = moverParaPasta(pedido.item, permitidos, pedido.pasta);
            for (const item of mudaram) {
                if (pedido.item === "tokens") {
                    agendarGravacaoDoToken(item.id);
                    avisarToken("token_editado", item as Token);
                } else {
                    naFilaDeArquivos(() => gravarNaPasta("fichas", item as Ficha));
                    avisarFicha("ficha_editada", item as Ficha);
                }
            }
            // (a pasta pode dar ou tirar acesso: quem passa a ver ou deixa de ver os itens recebe a atualização)
            sincronizarVisaoDeTodos(
                pedido.item === "tokens" ? mudaram.map((i) => i.id) : [],
                pedido.item === "fichas" ? mudaram.map((i) => i.id) : [],
            );
            return;
        }
        case "fog_ativar": {
            // O MESTRE liga ou desliga o fog de um mapa. Ao ligar, o mapa começa todo COBERTO (a menos que `cobrirTudo` seja falso) e o mestre vai revelando.
            if (!c.mestre) return erro(c.ws, "Só o mestre mexe no fog.");
            const idDoFog = pedido.mapa === "_" ? null : pedido.mapa;
            if (idDoFog !== null && !acharMapa(idDoFog)) return erro(c.ws, "Esse mapa não existe.");
            if (pedido.ativo) {
                const tamanho = tamanhoDoMapa(idDoFog);
                ativarFog(idDoFog, tamanho.colunas, tamanho.linhas, pedido.cobrirTudo ?? true);
            } else desativarFog(idDoFog);
            avisarFogDoMapa(idDoFog);
            return;
        }
        case "fog_pintar": {
            // O MESTRE pinta o fog do mapa em que está (cobre ou revela). O servidor guarda e avisa quem está nesse mapa; os jogadores nunca editam o fog.
            if (!c.mestre) return erro(c.ws, "Só o mestre mexe no fog.");
            if (!pintarFog(mapaAtual, pedido.tracos)) return erro(c.ws, "Ligue o fog neste mapa antes de pintar.");
            avisarFogPintado(mapaAtual, pedido.tracos);
            return;
        }
        case "fog_preencher": {
            if (!c.mestre) return erro(c.ws, "Só o mestre mexe no fog.");
            if (!preencherFog(mapaAtual, pedido.cobrir))
                return erro(c.ws, "Ligue o fog neste mapa antes de cobrir ou revelar tudo.");
            avisarFogDoMapa(mapaAtual);
            return;
        }
        // ---- O PAINEL VISÃO do mestre (sistema de visão, etapas 3 e 4, 07/12/2026): paredes, área visível e "resetar a visão dos jogadores". Sempre no mapa do MESTRE.
        // Depois de cada pedido a reconciliação refaz a visão dos jogadores (a versão das paredes entra na chave dela) e manda a quem perdeu ou ganhou peças.
        case "paredes_criar": {
            if (!c.mestre) return erro(c.ws, "Só o mestre desenha paredes.");
            const problema = criarParedes(mapaAtual, paredesDaLinha(pedido.pontos, MAX_PONTOS_DA_LINHA_DE_PAREDE, pedido.paredeTipo)); // (portas e janelas: 08/12/2026)
            if (problema) return erro(c.ws, problema);
            avisarParedesDoMapa(mapaAtual);
            return;
        }
        case "porta_alternar": {
            // PORTAS (08/12/2026): só o MESTRE abre e fecha. A visão dos jogadores é refeita pela reconciliação (a versão das paredes mudou).
            if (!c.mestre) return erro(c.ws, "Só o mestre abre e fecha portas.");
            if (alternarPortaPerto(mapaAtual, pedido.x, pedido.y, TOLERANCIA_APAGAR_PAREDE) !== null) avisarParedesDoMapa(mapaAtual);
            return;
        }
        case "paredes_apagar": {
            if (!c.mestre) return erro(c.ws, "Só o mestre apaga paredes.");
            if (apagarParedesPerto(mapaAtual, pedido.x, pedido.y, TOLERANCIA_APAGAR_PAREDE) > 0) avisarParedesDoMapa(mapaAtual);
            return;
        }
        case "paredes_limpar": {
            if (!c.mestre) return erro(c.ws, "Só o mestre apaga paredes.");
            limparParedes(mapaAtual, pedido.qual); // (`qual`: só as comuns, as portas ou as janelas; sem ele, todas)
            avisarParedesDoMapa(mapaAtual);
            return;
        }
        case "area_pintar": {
            // (como o pincel do fog: quem pinta já pintou na tela dele; os OUTROS mestres no mapa recebem as pinceladas)
            if (!c.mestre) return erro(c.ws, "Só o mestre pinta a área visível.");
            const tamanho = tamanhoDoMapa(mapaAtual);
            pintarArea(mapaAtual, tamanho.colunas, tamanho.linhas, pedido.tracos);
            for (const outro of conexoes) if (outro !== c && outro.mestre && mapaDaConexao(outro) === mapaAtual) enviar(outro.ws, { tipo: "area_pintada", tracos: pedido.tracos });
            return;
        }
        case "area_limpar": {
            if (!c.mestre) return erro(c.ws, "Só o mestre apaga a área visível.");
            limparArea(mapaAtual);
            avisarParedesDoMapa(mapaAtual);
            return;
        }
        case "colunas_criar": {
            if (!c.mestre) return erro(c.ws, "Só o mestre põe colunas.");
            const problema = criarColuna(mapaAtual, pedido.coluna);
            if (problema) return erro(c.ws, problema);
            avisarParedesDoMapa(mapaAtual);
            return;
        }
        case "colunas_apagar": {
            if (!c.mestre) return erro(c.ws, "Só o mestre apaga colunas.");
            if (apagarColunasEm(mapaAtual, pedido.x, pedido.y, TOLERANCIA_APAGAR_PAREDE) > 0) avisarParedesDoMapa(mapaAtual);
            return;
        }
        case "colunas_limpar": {
            if (!c.mestre) return erro(c.ws, "Só o mestre apaga colunas.");
            limparColunas(mapaAtual);
            avisarParedesDoMapa(mapaAtual);
            return;
        }
        case "visao_restaurar": {
            // DESFAZER/REFAZER do painel Visão: o navegador do mestre manda a cópia de como estava (paredes, colunas e a área em texto). A área só vale se for do tamanho do mapa.
            if (!c.mestre) return erro(c.ws, "Só o mestre desfaz mudanças da visão.");
            const tamanho = tamanhoDoMapa(mapaAtual);
            const area = pedido.area === null ? null : mascaraDoTexto(tamanho.colunas, tamanho.linhas, pedido.area);
            if (pedido.area !== null && !area) return erro(c.ws, "Não deu para desfazer: a área foi pintada num tamanho de tabuleiro diferente do atual.");
            restaurarBloqueio(mapaAtual, pedido.paredes, pedido.colunas, area);
            avisarParedesDoMapa(mapaAtual);
            return;
        }
        case "visao_apagar": {
            // A borracha do painel Visão: um pedido só apaga as paredes perto do ponto, as colunas embaixo dele e as luzes do mapa cujo pontinho está ali.
            if (!c.mestre) return erro(c.ws, "Só o mestre apaga paredes, colunas e luzes.");
            const { x, y } = pedido;
            const saiu = apagarParedesPerto(mapaAtual, x, y, TOLERANCIA_APAGAR_PAREDE) + apagarColunasEm(mapaAtual, x, y, TOLERANCIA_APAGAR_PAREDE);
            if (saiu > 0) avisarParedesDoMapa(mapaAtual);
            if (apagarLuzesEm(mapaAtual, x, y, TOLERANCIA_APAGAR_PAREDE) > 0) avisarFocosDoMapa(mapaAtual); // (os focos de luz: todos recebem a lista nova)
            return;
        }
        case "foco_criar": {
            // Um FOCO DE LUZ (07/12/2026, pedido do dono): o mestre e os jogadores criam no mapa em que estão; quem criou é o dono (só ele e o mestre o mudam).
            const mapa = mapaDaConexao(c); // (o mapa de QUEM pediu: o jogador pode estar num mapa diferente do mestre)
            const foco = criarFoco(mapa, c.usuario, pedido.foco, c.mestre);
            if (typeof foco === "string") return erro(c.ws, foco);
            avisarFocosDoMapa(mapa);
            return;
        }
        case "foco_mudar":
        case "foco_apagar": {
            const mapa = mapaDaConexao(c);
            const foco = focoDoMapa(mapa, pedido.id);
            if (!foco) return erro(c.ws, "Esse foco de luz não existe mais.");
            if (!c.mestre && foco.dono !== c.usuario) {
                avisarFocosDoMapa(mapa); // (quem arrastou sem poder volta a ver o foco no lugar certo)
                return erro(c.ws, "Só quem criou o foco de luz (ou o mestre) pode mexer nele.");
            }
            if (pedido.tipo === "foco_apagar") apagarFoco(mapa, pedido.id);
            else mudarFoco(mapa, pedido.id, { ...(pedido.x !== undefined && { x: pedido.x }), ...(pedido.y !== undefined && { y: pedido.y }), ...(pedido.metros !== undefined && { metros: pedido.metros }) });
            avisarFocosDoMapa(mapa);
            return;
        }
        case "luzes_limpar": {
            if (!c.mestre) return erro(c.ws, "Só o mestre apaga luzes do mapa.");
            limparLuzes(mapaAtual);
            avisarFocosDoMapa(mapaAtual);
            return;
        }
        case "luz_token": {
            // A LUZ DE UM TOKEN (etapa 2, 07/12/2026): temporária, numa PEÇA do tabuleiro. O mestre acende em qualquer uma; o jogador, nas que ele edita (dono ou editor).
            // Ela dá visão a quem edita a peça (a reconciliação depois do pedido refaz a visão) e apaga sozinha quando a peça sai do tabuleiro.
            const peca = buscarToken(pedido.id);
            if (!peca || peca.copiaDe === null || peca.guardado) return erro(c.ws, "Esse token não está no tabuleiro.");
            if (!podeNoToken(c, peca, "editar")) return erro(c.ws, "Você só pode acender luz nos seus tokens.");
            definirLuzDoToken(peca.id, pedido.metros);
            avisarLuzesDosTokens();
            return;
        }
        case "visao_resetar": {
            // O mestre esquece o que os jogadores JÁ EXPLORARAM neste mapa: o véu some e só fica o que cada um vê agora. Cada conexão recebe a visão de novo, com o explorado zerado.
            if (!c.mestre) return erro(c.ws, "Só o mestre reseta a visão dos jogadores.");
            esquecerExploradoDoMapa(mapaAtual ?? "_");
            for (const x of conexoes) {
                if (x.mestre) {
                    x.visaoDosJogadoresEnviada = null;
                    x.exploradoDosJogadoresEnviado = null;
                } else if (x.visao?.mapa === mapaAtual) {
                    x.visao = null; // (a reconciliação refaz a visão e manda o explorado novo, só com o que ele vê agora)
                    x.exploradoEnviado = null;
                }
            }
            return;
        }
        case "mover_jogadores": {
            // O mestre leva TODOS os jogadores para o mapa em que ele está (quem não pode ver esse mapa fica com o tabuleiro vazio).
            if (!c.mestre) return erro(c.ws, "Só o mestre move os jogadores.");
            mapaDoUsuario.clear();
            for (const x of conexoes) {
                if (x.mestre || !x.jogador) continue;
                irParaMapa(x, mapaAtual);
                avisarMapaDe(x, true);
            }
            avisarMapasDefinidos(); // (a biblioteca de cada jogador é só o mapa em que ele está)
            avisarJogadores();
            return;
        }
        case "excluir_mapa": {
            // O MESTRE apaga um mapa da biblioteca (o arquivo também). Se era o mapa atual, a mesa fica sem mapa.
            if (!c.mestre) return erro(c.ws, "Só o mestre pode apagar mapas.");
            const id = pedido.id;
            const registro = acharMapa(id);
            if (!registro) return erro(c.ws, "Esse mapa não existe.");
            naFilaDeArquivos(async () => {
                // O DESFAZER (06/12/2026, pedido do dono): ANTES de apagar, guarda uma cópia de tudo o que vai embora (a imagem, quem vê, a cena, o fog, as peças com as posições
                // e quem estava nele). O aviso do mestre ganha "Desfazer" por SEGUNDOS_DESFAZER_MAPA; depois disso a cópia é esquecida e a exclusão vale de vez.
                const bytes = await lerArquivoDoMapa(id);
                const copia: ExclusaoDeMapa | null = bytes
                    ? {
                          registro: structuredClone(registro),
                          bytes,
                          cena: structuredClone(configDaCena(id)),
                          fog: fogDoMapa(id) ? structuredClone(fogDoMapa(id) as FogDoMapa) : null,
                          pecas: estado.tokens.filter((t) => t.copiaDe !== null && t.mapa === id).map((t) => structuredClone(t)),
                          eraAtual: mapaAtual === id,
                          usuarios: [...mapaDoUsuario].filter(([, m]) => m === id).map(([u]) => u),
                          esquecer: setTimeout(() => exclusoesDeMapas.delete(id), SEGUNDOS_DESFAZER_MAPA * 1000),
                      }
                    : null;
                await apagarMapa(id);
                esquecerCena(id); // (a configuração da cena vai junto)
                esquecerFog(id); // (e o fog dele)
                esquecerExploradoDoMapa(id); // (e o que cada jogador explorou nele)
                esquecerParedesDoMapa(id); // (e as paredes e a área visível dele)
                // As peças que estavam NESSE mapa vão embora com ele (cada mapa guarda as suas); os modelos da bolsa ficam.
                for (const p of estado.tokens.filter((t) => t.copiaDe !== null && t.mapa === id)) {
                    excluirTokenComPecas(p.id);
                    tokensSujos.delete(p.id);
                    avisarTodos({ tipo: "token_excluido", id: p.id });
                    naFilaDeArquivos(() => apagarDaPasta("pecas", p.id));
                }
                const afetados = [...conexoes].filter((x) => !x.mestre && x.mapaVisto === id);
                for (const [u, m] of mapaDoUsuario) if (m === id) mapaDoUsuario.delete(u);
                if (mapaAtual === id) {
                    definirMapaDoMestre(null);
                    definirMapaAtual(null);
                    await gravarMesaAtual();
                }
                for (const x of afetados) irParaMapa(x, mapaAtual); // (quem estava no mapa apagado vai para o do mestre)
                for (const x of conexoes) if (x.mestre || afetados.includes(x)) avisarMapaDe(x, true);
                avisarMapasDefinidos();
                avisarJogadores();
                if (copia) {
                    guardarExclusaoDeMapa(id, copia);
                    enviar(c.ws, { tipo: "mapa_excluido", id, nome: registro.nome, segundos: SEGUNDOS_DESFAZER_MAPA });
                }
            });
            return;
        }
        case "restaurar_mapa": {
            // DESFAZER a exclusão: só o mestre, e só enquanto a cópia existe. Volta tudo como estava: a imagem e quem vê, a cena (tamanho e grade), o fog, as peças nas MESMAS posições
            // (as de um modelo que foi excluído nesse meio tempo ficam de fora), o mapa atual (se ninguém escolheu outro) e os jogadores que estavam nele.
            if (!c.mestre) return erro(c.ws, "Só o mestre pode desfazer a exclusão de um mapa.");
            const id = pedido.id;
            const copia = exclusoesDeMapas.get(id);
            if (!copia) return erro(c.ws, "Não dá mais para desfazer: o tempo acabou.");
            clearTimeout(copia.esquecer);
            exclusoesDeMapas.delete(id);
            naFilaDeArquivos(async () => {
                const volta = await restaurarMapa(copia.registro, copia.bytes);
                if (!volta.ok) return erro(c.ws, volta.erro);
                restaurarCena(id, copia.cena);
                if (copia.fog) restaurarFog(id, copia.fog);
                for (const peca of copia.pecas) {
                    if (buscarToken(peca.id) || peca.copiaDe === null || !buscarToken(peca.copiaDe)) continue; // (o modelo foi excluído: a peça não tem de quem ser cópia)
                    try {
                        await gravarNaPasta("pecas", peca);
                    } catch (falha) {
                        console.error(`Não foi possível devolver a peça ${peca.id}:`, falha);
                        continue;
                    }
                    receberToken(peca);
                }
                if (copia.eraAtual && mapaAtual === null) {
                    definirMapaDoMestre(id);
                    definirMapaAtual(id);
                    await gravarMesaAtual();
                }
                const devolvidos = [...conexoes].filter((x) => !x.mestre && copia.usuarios.includes(x.usuario));
                for (const x of devolvidos) irParaMapa(x, id);
                for (const x of conexoes) if (x.mestre || devolvidos.includes(x)) avisarMapaDe(x, true); // (o mapa e as peças dele chegam a quem está nele)
                avisarMapasDefinidos();
                avisarJogadores();
            });
            return;
        }
        case "marcar_ficha":
            naFilaDeArquivos(() => marcarFichaNoServidor(c, pedido));
            return;
        case "criar_grupo":
            naFilaDeArquivos(() => criarGrupoNoServidor(c, pedido));
            return;
        case "editar_grupo":
            naFilaDeArquivos(() => editarGrupoNoServidor(c, pedido));
            return;
        case "excluir_grupo": {
            const id = pedido.id;
            naFilaDeArquivos(() => excluirGrupoNoServidor(c, id));
            return;
        }
        case "criar_ficha":
            naFilaDeArquivos(() => criarFichaNoServidor(c, pedido.token));
            return;
        case "duplicar_ficha": {
            const { id } = pedido;
            naFilaDeArquivos(() => duplicarFichaNoServidor(c, id));
            return;
        }
        case "editar_ficha":
            naFilaDeArquivos(() => editarFichaNoServidor(c, pedido));
            return;
        case "excluir_ficha": {
            const { id } = pedido;
            naFilaDeArquivos(() => excluirFichaNoServidor(c, id));
            return;
        }
        case "criar_nota":
        case "editar_nota":
        case "excluir_nota":
        case "mostrar_nota":
            // NOTAS (06/12/2026; servidor/notas.ts): na fila de arquivos, como as fichas (o arquivo é gravado antes de avisar).
            naFilaDeArquivos(async () => {
                const recusa = await tratarPedidoDeNota(c, pedido, autor).catch(() => "Não consegui gravar a nota.");
                if (recusa) erro(c.ws, recusa);
            });
            return;
    }
}

// ---------------------------------------------------------------------
// 4) LIGANDO TUDO
// ---------------------------------------------------------------------

const servidorHttp = createServer((requisicao, resposta) => void servirSite(requisicao, resposta));
const wss = new WebSocketServer({ noServer: true, maxPayload: TAMANHO_MAX_MENSAGEM_REDE });

/**
 * SEGURANÇA: um navegador sempre diz de que site veio a conexão (cabeçalho Origin). Só aceitamos o MESMO site que
 * entregou a página (senão qualquer página aberta no navegador do mestre poderia se conectar a este servidor).
 * Programas que não são navegadores não mandam Origin e passam.
 */
function origemPermitida(requisicao: IncomingMessage): boolean {
    const origem = requisicao.headers.origin;
    if (origem === undefined) return true;
    try {
        return new URL(origem).host === requisicao.headers.host;
    } catch {
        return false;
    }
}

servidorHttp.on("upgrade", (requisicao, socket, cabeca) => {
    let caminho = "";
    try {
        caminho = new URL(requisicao.url ?? "/", "http://local").pathname;
    } catch {
        /* caminho vazio: recusado abaixo */
    }
    if (caminho !== "/ws" || !origemPermitida(requisicao)) {
        socket.write("HTTP/1.1 403 Forbidden\r\n\r\n");
        socket.destroy();
        return;
    }
    wss.handleUpgrade(requisicao, socket, cabeca, (ws) => wss.emit("connection", ws, requisicao));
});

wss.on("connection", (ws, requisicao: IncomingMessage) => {
    const conexao: Conexao = {
        id: novoIdDeConexao(),
        ws,
        jogador: null,
        inicioDaJanela: Date.now(),
        mensagensNaJanela: 0,
        baldeRolagens: novoBalde(RAJADA_ROLAGENS),
        baldeChat: novoBalde(RAJADA_CHAT),
        ...(() => {
            const r = papelDaRequisicao(requisicao);
            return "papel" in r ? { papel: r.papel, recusa: null } : { papel: null, recusa: r.recusa };
        })(),
        direto: veioDoProprioComputador(requisicao),
        conta: (() => {
            const conta = contaDaRequisicao(requisicao);
            return conta ? { id: conta.id, nome: conta.nome } : null;
        })(),
        usuario: "",
        desenhosVistos: "",
        pecasEscondidas: new Set<number>(),
        visao: null,
        exploradoEnviado: null,
        visaoDosJogadoresEnviada: null,
        exploradoDosJogadoresEnviado: null,
        mapaVisto: null,
        mestre: false, // (definido ao entrar: papel mestre OU poder de mestre guardado no permissoes.json)
    };
    conexoes.add(conexao);

    // Quem conecta e não se apresenta a tempo é desconectado (não ocupa a mesa à toa).
    const prazo = setTimeout(() => {
        if (!conexao.jogador) ws.close(1008, "Apresente-se.");
    }, SEGUNDOS_PARA_ENTRAR * 1000);

    ws.on("message", (dados: RawData, binario: boolean) => {
        if (!dentroDoLimite(conexao)) return;
        if (binario) return erro(ws, "Só mensagens de texto.");
        try {
            const pedido = lerPedido(JSON.parse(dados.toString()) as unknown);
            if (!pedido) return erro(ws, "Pedido inválido.");
            tratar(conexao, pedido);
        } catch (falha) {
            // JSON quebrado ou um erro nosso: nunca derruba o servidor, e não revela detalhes internos a quem pediu.
            if (!(falha instanceof SyntaxError)) console.error("Erro ao tratar um pedido:", falha);
            erro(ws, "Pedido inválido.");
        }
    });

    // BATIMENTO: uma conexão que cai SEM avisar (túnel, Wi-Fi, aba congelada) nunca dispara "close" sozinha, e o nome ficaria para sempre em "Online" e "Na cena".
    // A cada ciclo mandamos um ping; o navegador responde pong sozinho. Se nenhum pong chegou desde o ciclo anterior, a conexão é derrubada (o que dispara o "close" abaixo).
    let respondeu = true;
    ws.on("pong", () => (respondeu = true));
    const batimento = setInterval(() => {
        if (!respondeu) return ws.terminate();
        respondeu = false;
        ws.ping();
    }, SEGUNDOS_BATIMENTO * 1000);

    ws.on("close", () => {
        if (conexao.jogador) avisarReguaDe(conexao, mapaDaConexao(conexao), null, 0); // (a régua dele some da tela dos outros)
        if (conexao.jogador) avisarPreviaDeAreaDe(conexao, mapaDaConexao(conexao), null, 0); // (e a prévia de área também)
        clearInterval(batimento);
        clearTimeout(prazo);
        conexoes.delete(conexao);
        if (conexao.jogador && !conexao.mestre) atualizarVisaoDosMestres(); // (um jogador saiu: o que ele via deixa de aparecer nos filtros do mestre)
        if (conexao.jogador) {
            console.log(`  • Saiu da mesa: ${conexao.jogador.apelido} · ${listaDeJogadores().length} online`);
            avisarJogadores();
        }
    });
    ws.on("error", () => ws.terminate());
});

/**
 * MIGRAÇÃO (arquivos de antes das PEÇAS): um token da bolsa que estava no tabuleiro (`guardado: false`) vira um token na bolsa + UMA PEÇA na mesma posição (com as
 * condições e os valores que ele tinha), para o tabuleiro continuar igual. Só acontece uma vez: depois o token já está na bolsa e a peça tem arquivo próprio.
 */
async function migrarTokensDoTabuleiro(): Promise<void> {
    for (const modelo of estado.tokens.filter((t) => t.copiaDe === null && !t.guardado)) {
        const peca = montarPeca(modelo.id, modelo.col, modelo.row);
        modelo.guardado = true; // (a partir daqui o token fica na bolsa)
        if (peca) {
            peca.condicoes = [...modelo.condicoes];
            if (modelo.valores.length > 0) peca.valores = modelo.valores.map((v) => ({ ...v }));
            receberToken(peca);
            await gravarNaPasta("pecas", peca);
            console.log(
                `Migrado: "${modelo.nome}" estava no tabuleiro: agora é um token na bolsa + uma peça em (${modelo.col}, ${modelo.row}).`,
            );
        }
        modelo.condicoes = [];
        modelo.valores = [];
        await gravarNaPasta("tokens", modelo);
    }
}

// Antes de aceitar conexões, lê as fichas e os tokens que estão gravados na pasta de dados (se ela não existir, é criada).
try {
    // O tamanho do tabuleiro vem ANTES de tudo: as posições dos tokens e das peças são conferidas com ele ao carregar.
    const mesa = await carregarMesa();
    if (mesa) definirTamanhoTabuleiro(mesa.colunas, mesa.linhas);
    // As MARCAS de "já criado uma vez" são lidas LOGO AQUI, antes de qualquer gravação do mesa.json: `gravarMesaAtual` grava o valor que está na memória, e uma
    // gravação feita mais abaixo (ao criar os mapas de exemplo ou a caverna de teste) gravava `false` em marcas ainda não lidas. Foi o que aconteceu em 07/12/2026:
    // a marca `exemplos` sumiu e, ao religar, o servidor achou que a mesa era NOVA (recriou as fichas de exemplo e trocou o status da mesa pelo de fábrica).
    exemplosCriados = mesa?.exemplos === true;
    exemploDeCuraCriado = mesa?.exemploDeCura === true;
    exemploDeDadosCriado = mesa?.exemploDeDados === true;
    mapasDeExemploCriados = mesa?.mapasDeExemplo === true;
    mapaDeVisaoCriado = mesa?.mapaDeVisao === true;
    await carregarPermissoes(); // (quem é dono de quê e o que foi liberado: `dados/permissoes.json`)
    await carregarContas(); // (as contas e as sessões: `dados/contas.json`)
    garantirConfiguracao(); // (o `dados/config.txt`, com a senha da mesa: criado explicado na primeira vez)
    await carregarPreferencias(); // (os favoritos de cada usuário: `dados/usuarios.json`; migra do permissoes.json na 1ª vez)
    await carregarDesenhos(); // (os desenhos de cada mapa: `dados/desenhos.json`)
    await carregarNotas(); // (as NOTAS: `dados/notas/`)
    await carregarImagensDeNotas(); // (as IMAGENS das notas de imagem: `dados/notas-imagens/`; 08/12/2026)
    const semNota = await apagarImagensSemNota(imagensEmUso()); // (as enviadas e nunca salvas numa nota: a pessoa cancelou a edição)
    if (semNota > 0) console.log(`${semNota} imagem(ns) de nota sem uso apagada(s).`);
    const fichasLidas = await carregarPasta("fichas", fichaValida, TAMANHO_MAX_ARQUIVO_FICHA);
    const tokensLidos = await carregarPasta("tokens", tokenValido, TAMANHO_MAX_ARQUIVO_TOKEN);
    const pecasLidas = await carregarPasta("pecas", tokenValido, TAMANHO_MAX_ARQUIVO_TOKEN);
    const gruposLidos = await carregarPasta("grupos", grupoValido, TAMANHO_MAX_ARQUIVO_GRUPO);
    const pastasLidas = await carregarPasta("pastas", pastaValida, TAMANHO_MAX_ARQUIVO_PASTA); // as PASTAS da bolsa (dados/pastas/)
    definirPastas(pastasLidas.itens, pastasLidas.maiorId + 1);
    // (O 2º argumento reserva os ids de arquivos IGNORADOS por estarem estragados: um item novo nunca os sobrescreve.)
    definirFichas(fichasLidas.itens, fichasLidas.maiorId + 1);
    if (mesa?.valores !== undefined) definirTodosOsValoresDasFichas(mesa.valores);
    if (mesa?.iniciativa !== undefined) definirIniciativa(mesa.iniciativa); // (a ordem de combate sobrevive a reiniciar o servidor) // (os valores atuais das variáveis que mudam; só de fichas que existem)
    // Os tokens da bolsa (modelos) e as peças do tabuleiro dividem a MESMA sequência de ids (e os ids de arquivos ignorados continuam reservados).
    definirTokens([...tokensLidos.itens, ...pecasLidas.itens], Math.max(tokensLidos.maiorId, pecasLidas.maiorId) + 1);
    // Uma peça cujo modelo já não existe é um resto (o arquivo continua na pasta, intacto, para o dono ver): sai da memória.
    estado.tokens = estado.tokens.filter(
        (t) => t.copiaDe === null || estado.tokens.some((m) => m.id === t.copiaDe && m.copiaDe === null),
    );
    definirGrupos(gruposLidos.itens, gruposLidos.maiorId + 1);
    // (um arquivo pode citar um grupo que já foi apagado: a marca é descartada para não sobrar grupo fantasma)
    for (const item of [...estado.tokens, ...estado.fichas])
        item.grupos = item.grupos.filter((g) => estado.grupos.some((gr) => gr.id === g));
    // (idem para a ficha de um token: se ela foi apagada, o token fica sem ficha)
    for (const token of estado.tokens) if (token.ficha !== null && !fichaExiste(token.ficha)) token.ficha = null;
    // A regra dos STATUS só depois dos GRUPOS (ela cita grupos, e os que não existem mais são descartados): se viesse antes, todos os grupos seriam descartados e o status
    // não valeria para ninguém depois de reiniciar. Cada arquivo de token traz uma cópia da lista, que pode estar velha: vale a da mesa.
    if (mesa?.grade !== undefined) definirGradeDaMesa(mesa.grade);
    if (mesa?.status !== undefined) carregarStatusDaMesa(mesa.status);
    if (mesa?.acoes !== undefined) carregarAcoesDaMesa(mesa.acoes);
    aplicarStatusDaMesaAosTokens();
    await migrarTokensDoTabuleiro(); // (usa os grupos e os status: por isso por último)
    for (const ficha of estado.fichas) sincronizarValoresDaFicha(ficha.id); // (as barras ligadas a variáveis que mudam espelham o valor atual da ficha)
    // A BIBLIOTECA DE MAPAS: lê o índice, escolhe o mapa atual (o da mesa, se ainda existe) e, UMA vez, cria os mapas de exemplo que vêm com o site.
    let mapasDeExemploNovos: Awaited<ReturnType<typeof criarMapasDeExemplo>> = null;
    await carregarMapas();
    if (mesa?.mapa !== undefined) definirMapaDoMestre(mesa.mapa !== null && acharMapa(mesa.mapa) ? mesa.mapa : null);
    if (mesa?.mapasDeExemplo === true) mapasDeExemploCriados = true;
    else if (!SEM_EXEMPLOS) {
        const pastas = [
            join(PASTA_DO_SITE, "images", "maps"),
            resolve(dirname(fileURLToPath(import.meta.url)), "..", "public", "images", "maps"),
        ];
        for (const pasta of pastas) {
            mapasDeExemploNovos = await criarMapasDeExemplo(pasta);
            if (mapasDeExemploNovos !== null) break;
        }
        if (mapasDeExemploNovos !== null && mesa?.mapa === undefined) definirMapaDoMestre(mapasDeExemploNovos.inicial); // (uma mesa NOVA já abre com o mapa de exemplo)
        mapasDeExemploCriados = true;
        await gravarMesaAtual();
        console.log(`Mapas de exemplo criados (${listaDeMapas().length}).`);
    }
    definirMapaAtual(mapaAtual);
    await carregarCondicoes(); // (as condições da mesa: dados/condicoes.json; sem o arquivo, as de fábrica)
    await carregarCenas(); // (o tamanho e a grade de cada cena: dados/cenas.json; migra do índice dos mapas na 1ª vez)
    // A GRADE própria de cada mapa de exemplo recém-criado (ex.: o lago com 0,5 px; MAPAS_DE_EXEMPLO em config.ts): só DEPOIS de carregar as cenas, senão o carregamento a apagaria.
    for (const criado of mapasDeExemploNovos?.criados ?? [])
        if (criado.espessuraGrade !== undefined) lembrarGradeDaCena(criado.id, { ...estado.grade, espessura: criado.espessuraGrade });
    await carregarFog(); // (o fog de cada mapa: dados/fog.json)
    await carregarParedes(); // (as paredes e a área visível de cada mapa: dados/paredes.json)
    await carregarExplorado(); // (o que cada jogador já viu no escuro, em cada mapa: dados/explorado.json)
    if (mesa?.mapaDeVisao === true) mapaDeVisaoCriado = true; // (a "Caverna (teste de visão)" deixou de ser criada numa mesa nova em 08/12/2026: só a caverna e o lago; a marca fica para as mesas antigas)
    const cenaDoMestre = configDaCena(mapaAtual);
    if (cenaDoMestre.grade) definirGradeDaMesa(cenaDoMestre.grade);
    else lembrarGradeDaCena(mapaAtual, estado.grade);
    if (cenaDoMestre.colunas === undefined) lembrarTamanhoDaCena(mapaAtual, estado.colunas, estado.linhas); // (o mapa atual ainda sem tamanho próprio guarda o da mesa)
    // Peças de arquivos ANTIGOS (sem o mapa gravado) passam a pertencer ao mapa que está à vista agora.
    for (const p of estado.tokens.filter((t) => t.copiaDe !== null && t.mapa === null && mapaAtual !== null)) {
        p.mapa = mapaAtual;
        agendarGravacaoDoToken(p.id);
    }
    // Cada PEÇA tem de caber no tabuleiro do MAPA DELA (e não no tamanho global da mesa). A que não cabe sai da memória, com um aviso; o arquivo fica na pasta, intacto.
    // ÓRFÃS: a peça cujo mapa não existe mais na biblioteca some de vez (memória e arquivo): são peças temporárias, que se recolocam quando quiser.
    const orfas = estado.tokens.filter((p) => p.copiaDe !== null && p.mapa !== null && !acharMapa(p.mapa));
    for (const p of orfas) {
        console.warn(`Peça removida (pecas/${p.id}.json): o mapa dela (${p.mapa}) não existe mais`);
        await apagarDaPasta("pecas", p.id);
    }
    estado.tokens = estado.tokens.filter((p) => {
        if (p.copiaDe === null) return true;
        if (orfas.includes(p)) return false;
        const { colunas, linhas } = tamanhoDoMapa(p.mapa);
        const cabe = p.col + p.size <= colunas && p.row + p.size <= linhas;
        if (!cabe) console.warn(`Peça ignorada (pecas/${p.id}.json): fora do tabuleiro do mapa dela (${colunas}×${linhas})`);
        return cabe;
    });
    if (mesa?.exemplos === true) exemplosCriados = true;
    else if (!SEM_EXEMPLOS) {
        await semearExemplos();
        exemplosCriados = true;
        exemploDeCuraCriado = true; // (a mesa nova já recebeu a Clériga junto)
        exemploDeDadosCriado = true; // (e o Teste de Dados)
        await gravarMesaAtual(); // (guarda a marca: se o dono apagar os exemplos, eles não voltam)
        console.log(
            "Fichas de exemplo criadas: Goblin Guerreiro, Thorin Escudo-de-Carvalho, Clériga Aurora e Teste de Dados (com seus tokens na bolsa).",
        );
    }
    if (mesa?.exemploDeCura === true || exemploDeCuraCriado) exemploDeCuraCriado = true;
    else if (!SEM_EXEMPLOS) {
        // Uma mesa que já existia (criada antes da Clériga): ela ganha só a ficha que cura, uma vez; se o dono a apagar, não volta.
        await semearExemplos("cura");
        exemploDeCuraCriado = true;
        await gravarMesaAtual();
        console.log("Ficha de exemplo criada: Clériga Aurora (o token que cura, com rolagens {cura} e {dano}).");
    }
    if (mesa?.exemploDeDados === true || exemploDeDadosCriado) exemploDeDadosCriado = true;
    else if (!SEM_EXEMPLOS) {
        // Uma mesa que já existia (criada antes do Teste de Dados): ela ganha só essa ficha, uma vez; se o dono a apagar, não volta.
        await semearExemplos("dados");
        exemploDeDadosCriado = true;
        await gravarMesaAtual();
        console.log("Ficha de exemplo criada: Teste de Dados (uma rolagem de cada dado, para ver as cores).");
    }
    console.log(`  • Carregado: ${estado.fichas.length} ficha(s), ${estado.tokens.length} token(s), ${estado.grupos.length} grupo(s).`);
} catch (falha) {
    console.error(
        `Não foi possível ler/criar a pasta de dados (${PASTA_DE_DADOS}):`,
        falha instanceof Error ? falha.message : falha,
    );
    process.exit(1);
}

// Por padrão só escuta neste computador (127.0.0.1). Para a rede local: HOST=0.0.0.0 npm run servidor
const host = process.env.HOST ?? "127.0.0.1";
const porta = Number(process.env.PORT) || PORTA_SERVIDOR;
servidorHttp.on("error", (falha: NodeJS.ErrnoException) => {
    if (falha.code === "EADDRINUSE")
        console.error(
            [
                "",
                `A porta ${porta} já está em uso: o Tabuleirinho (ou outro programa) já está ligado.`,
                "  • Use a janela que já está aberta, ou feche-a e ligue de novo.",
                "  • Ou ligue em outra porta:",
                `      Linux e macOS:  PORT=${porta + 1} ./iniciar_linux.sh`,
                `      Windows:        set "PORT=${porta + 1}" && iniciar_windows.bat`,
                `      (com o código:  PORT=${porta + 1} npm run servidor; o Vite usa a porta de PORTA_SERVIDOR, em config.ts)`,
                "",
            ].join("\n"),
        );
    else console.error("Erro no servidor:", falha.message);
    process.exit(1);
});

/** Os endereços deste computador na REDE LOCAL (IPv4, sem o 127.0.0.1): só valem quando o servidor escuta a rede (HOST=0.0.0.0). */
function enderecosNaRede(): string[] {
    return Object.values(networkInterfaces())
        .flat()
        .filter((i) => i !== undefined && i.family === "IPv4" && !i.internal)
        .map((i) => (i as { address: string }).address);
}

/**
 * A MENSAGEM DE ABERTURA no terminal (revisada em 08/12/2026, pedido do dono: "verifique se as mensagens estão corretas e faça com que a ÚLTIMA seja o link
 * para o mestre e o comando do cloudflared"). As seções explicam; o QUADRO do fim é o que a pessoa precisa para começar, e fica à vista no pé da janela.
 */
servidorHttp.listen(porta, host, () => {
    const endereco = `http://127.0.0.1:${porta}`;
    const comandoDoTunel = `cloudflared tunnel --url ${endereco}`;
    const escutaARede = host !== "127.0.0.1" && host !== "localhost" && host !== "::1";
    const naRede = escutaARede ? enderecosNaRede().map((ip) => `http://${ip}:${porta}`) : [];
    const temCodigo = existsSync(resolve(dirname(fileURLToPath(import.meta.url)), "..", "node_modules", ".bin", "vite")); // (quem baixou o CÓDIGO, e não o pacote)
    const linhas = [
        "",
        "SERVIDOR",
        `  • Ligado em ${endereco}`,
        `  • Dados em ${PASTA_DE_DADOS}`,
        "  • Para desligar: Ctrl+C nesta janela (ou feche-a).",
        "",
        "MESTRE",
        "  • Só entra por ESTE computador, no endereço do quadro abaixo.",
        ...(() => {
            const mestre = contaDoMestre();
            if (mestre === null)
                return [
                    "  • A mesa ainda NÃO tem mestre: na 1ª vez, escreva um nome (a senha é opcional)",
                    "    e clique em \"Criar a conta do mestre\".",
                    "  • Até lá, nenhum jogador entra.",
                ];
            return temSenha(mestre)
                ? [`  • Mestre: ${mestre.nome} (com senha).`, "  • Esqueceu a senha? Desligue o servidor e rode:  npm run mestre -- senha"]
                : [`  • Mestre: ${mestre.nome} (sem senha: entra só com o nome, e só por aqui).`, "  • Para pôr uma senha: aba Contas da bolsa, no site."];
        })(),
        "",
        "JOGADORES",
        "  • Fora de casa: pelo endereço do TÚNEL (abaixo).",
        ...(escutaARede
            ? naRede.length > 0
                ? ["  • Na mesma rede (Wi-Fi):", ...naRede.map((e) => `      ${e}`)]
                : ["  • Na mesma rede: o IP deste computador, na porta " + porta + "."]
            : ["  • Na mesma rede: desligue e ligue de novo com HOST=0.0.0.0 (veja o LEIA-ME.txt)."]),
        "  • O jogador escreve só o NOME (e a senha da mesa, se houver). O navegador lembra.",
        "  • Um nome que já está ONLINE não entra de novo.",
        "",
        "SENHA DA MESA",
        ...(() => {
            const senha = senhaDaMesa();
            if (senha === null) return ["  • INVÁLIDA no config.txt (longa demais): os jogadores NÃO entram até corrigir.", `      ${ARQUIVO_DE_CONFIGURACAO()}`];
            return senha === ""
                ? ["  • Nenhuma: quem tiver o endereço entra só com um nome.", "  • Para pôr uma (a mesma para todos), edite o arquivo:", `      ${ARQUIVO_DE_CONFIGURACAO()}`, "      senha_da_mesa=suasenha", "  • Vale no próximo login (não precisa religar)."]
                : ["  • Ligada: os jogadores digitam a senha do arquivo:", `      ${ARQUIVO_DE_CONFIGURACAO()}`, "  • Para tirar, deixe vazio: senha_da_mesa=", "  • Vale no próximo login (não precisa religar)."];
        })(),
        "",
        "TÚNEL (amigos fora de casa)",
        "  • Precisa do cloudflared instalado (passo a passo no LEIA-ME.txt).",
        "    Download: https://developers.cloudflare.com/tunnel/downloads/",
        "  • Com este servidor ligado, rode o comando do quadro abaixo em OUTRO terminal",
        "    (é o mesmo no Linux, no macOS e no Windows).",
        "  • Aparece um endereço https://algo.trycloudflare.com: mande-o aos jogadores.",
        "  • Ele muda toda vez que o túnel é aberto.",
        ...(temCodigo ? ["", "DESENVOLVIMENTO", "  • Com o npm run dev ligado: http://localhost:5173/?online"] : []),
        "",
        // O QUADRO FINAL: o link do mestre e o comando do túnel (a última coisa na tela).
        "=".repeat(78),
        "  PARA COMEÇAR",
        `  Mestre, neste computador:   ${endereco}`,
        `  Túnel, em OUTRO terminal:   ${comandoDoTunel}`,
        "=".repeat(78),
        "",
    ];
    console.log(linhas.join("\n"));
});

process.on("SIGINT", async () => {
    console.log("\nDesligando o servidor...");
    for (const c of conexoes) c.ws.close(1001, "Servidor desligando.");
    // Grava as posições que ainda estavam esperando (um token que acabou de andar não pode ser perdido).
    if (gravacaoAgendada) clearTimeout(gravacaoAgendada);
    gravarTokensSujos();
    await gravarDesenhosPendentes(); // (os últimos traços também)
    gravarFogAgora(); // (e o fog)
    gravarParedesAgora(); // (e as paredes)
    gravarExploradoAgora(); // (e o explorado de cada jogador)
    await filaDeArquivos;
    servidorHttp.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1000).unref();
});
