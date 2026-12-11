// =====================================================================
// A VISÃO DE CADA CONEXÃO: o que cada pessoa pode fazer e o que ela RECEBE (tokens, fichas, valores de status, mapas, a lista de jogadores). É a regra ÚNICA de "quem vê o quê":
// todo aviso que depende de quem recebe deve passar por uma função daqui (assim um pedido novo não esquece o filtro e não vaza dados).
// Separado do servidor.ts em 17/11/2026 (arquitetura).
// =====================================================================

import { WebSocket } from "ws";
import { buscarToken, todosOsValoresDasFichas, valoresDaFichaComoObjeto, estado, pastaEAcima, visaoNoturnaEmMetros, type Desenho, type Ficha, type Mensagem, type Pasta, type Token } from "../src/estado.ts";
import { fonteDaLuz, fonteDoToken, mascaraDeVisao, poligonoDeVisao, somarAoExplorado, vistoEm, type FonteDeVisao } from "../src/visao.ts";
import { exploradoDe, exploradoDosJogadores, somarVisaoAoExplorado } from "./explorado.ts";
import { bloqueioDoMapa, esquecerLuzesOrfas, luzDoToken, luzesDoMapa, luzesDosTokensPara, paredesParaEnviar, versaoDasParedes } from "./paredes.ts";
import { MAX_MENSAGENS_CHAT } from "../src/config.ts";
import type { ValorDeStatus } from "../src/estado.ts";
import { estaBanido, nivelNaPasta, podeEditar, podeExcluir, podeLer, temPoderDeMestre, type NivelEfetivo } from "../src/permissoes.ts";
import { desenhosDoMapa } from "./desenhos.ts";
import { algumFogAtivo, fogDoMapa, sobOFog } from "./fog.ts";
import { mascaraParaTexto, novaMascara, type TracoDeFog } from "../src/fog.ts";
import { nivelDoUsuario, permissoes } from "./acesso.ts";
import { type RegistroDeMapa, type ResumoDaConta } from "../src/protocolo.ts";
import { listaDeContas } from "./contas.ts";
import { listaDeMapas } from "./mapas.ts";
import { type Conexao, conexoes, enviar, erro, avisarCada, avisarTodos } from "./conexoes.ts";
import { reenviarNotasDe } from "./notas.ts";
import { mapaAtual, mapaDaConexao, tamanhoDoMapa, gradeDoMapa, registroComCena } from "./cenas.ts";
import { ehFavoritoDe } from "./preferencias.ts";

export const SEM_PERMISSAO = "Você não tem permissão para isso.";

// --- ROLAGENS EM MODO MESTRE (pedido do dono, 19/11/2026) ---
// Uma rolagem feita com o clique direito "em modo mestre" é uma mensagem `secreta`: só o(s) MESTRE(s) e quem rolou a veem. O servidor guarda, À PARTE, quem rolou (o id de usuário nunca vai
// na mensagem: o navegador só recebe `secreta: true`, para desenhar o cadeado). Tudo que manda ou lê mensagens do chat passa por aqui, para nenhum caminho vazar uma rolagem secreta.
const donosDasSecretas = new Map<number, string>();

/** Esta pessoa pode ver esta mensagem? Mensagens comuns: todos. Secretas: o mestre e quem rolou. */
export function mensagemVisivelPara(c: Pick<Conexao, "mestre" | "usuario">, m: Pick<Mensagem, "id" | "secreta">): boolean {
    return m.secreta !== true || c.mestre || donosDasSecretas.get(m.id) === c.usuario;
}

/** O histórico do chat que ESTA pessoa recebe ao entrar (sem as rolagens secretas das quais ela não participa). */
export const mensagensVisiveisPara = (c: Pick<Conexao, "mestre" | "usuario">): Mensagem[] => estado.mensagens.filter((m) => mensagemVisivelPara(c, m));

/** Anuncia uma mensagem nova do chat: a todos, ou, se é secreta (rolada em modo mestre por `autor`), só ao(s) mestre(s) e a quem rolou. */
export function avisarMensagem(autor: Pick<Conexao, "usuario">, mensagem: Mensagem): void {
    if (mensagem.secreta !== true) return avisarTodos({ tipo: "mensagem", mensagem });
    donosDasSecretas.set(mensagem.id, autor.usuario);
    if (donosDasSecretas.size > MAX_MENSAGENS_CHAT * 2) {
        // (o chat guarda só as últimas mensagens: os donos de mensagens que já saíram dele não servem mais)
        const vivas = new Set(estado.mensagens.map((m) => m.id));
        for (const id of donosDasSecretas.keys()) if (!vivas.has(id)) donosDasSecretas.delete(id);
    }
    avisarCada((c) => (mensagemVisivelPara(c, mensagem) ? { tipo: "mensagem", mensagem } : null));
}

/** O nível de `c` sobre um token. As PEÇAS do tabuleiro seguem o MODELO delas (o token da bolsa). O mestre não passa por aqui. */
export function nivelNoToken(c: Conexao, token: Token): NivelEfetivo {
    const modelo = token.copiaDe === null ? token : buscarToken(token.copiaDe);
    return modelo ? nivelDoUsuario("tokens", modelo.id, c.usuario, modelo.grupos, pastaEAcima(modelo.pasta)) : null;
}

/**
 * O nível de `c` numa FICHA (pedido do dono, 17/11/2026): o que ele tem na PRÓPRIA ficha (dono, liberação direta, grupo ou PASTA da ficha) e, também, o que ele tem nos TOKENS LIGADOS a ela:
 * quem recebe um token para ler ou editar (direto, por grupo ou por pasta) tem o MESMO nível na ficha ligada a ele. O contrário NÃO vale: uma ficha compartilhada sozinha dá acesso só à ficha.
 * Vale o maior. (Ser dono do token não dá nada na ficha: ela tem o dono dela.)
 */
export function nivelNaFicha(c: Conexao, ficha: Ficha): NivelEfetivo {
    const proprio = nivelDoUsuario("fichas", ficha.id, c.usuario, ficha.grupos, pastaEAcima(ficha.pasta));
    if (proprio === "dono" || proprio === "editor") return proprio;
    let nivel: NivelEfetivo = proprio;
    for (const t of estado.tokens) {
        if (t.copiaDe !== null || t.ficha !== ficha.id) continue;
        const doToken = nivelNoToken(c, t);
        if (doToken === "editor") return "editor";
        if (doToken === "leitor") nivel = "leitor";
    }
    return nivel;
}

/** O que `c` recebe de uma PASTA: o mestre, todas; o jogador, só as que são dele ou que foram liberadas para ele (direto ou por uma pasta de cima), com o nível dele. */
export function pastaParaConexao(c: Conexao, pasta: Pasta): Pasta | null {
    if (c.mestre) return pasta;
    if (pasta.tipo === "mapas") return null; // (as pastas de MAPAS são só do mestre, como a biblioteca de mapas; 11/12/2026)
    const nivel = nivelNaPasta(permissoes, pasta.id, c.usuario, pastaEAcima(pasta.id));
    return nivel === null ? null : { ...pasta, nivel };
}
/** Avisa cada conexão de uma pasta nova ou mudada (quem deixa de vê-la recebe a exclusão). */
export function avisarPasta(pasta: Pasta): void {
    avisarCada((c) => {
        const vista = pastaParaConexao(c, pasta);
        return vista ? { tipo: "pasta_definida", pasta: vista } : { tipo: "pasta_excluida", id: pasta.id };
    });
}

/** "usar" = mover e usar o clique direito do tabuleiro (leitor ou mais); "editar" = configurações (editor ou dono); "excluir" = só o dono (e o mestre). */
export function podeNoToken(c: Conexao, token: Token, acao: "usar" | "editar" | "excluir"): boolean {
    if (c.mestre) return true;
    const nivel = nivelNoToken(c, token);
    return acao === "usar" ? podeLer(nivel) : acao === "editar" ? podeEditar(nivel) : podeExcluir(nivel);
}

/** "ler" = ver e rolar; "editar" = alterar o texto e os valores; "excluir" = só o dono (e o mestre). */
export function podeNaFicha(c: Conexao, ficha: Ficha, acao: "ler" | "editar" | "excluir"): boolean {
    if (c.mestre) return true;
    const nivel = nivelNaFicha(c, ficha);
    return acao === "ler" ? podeLer(nivel) : acao === "editar" ? podeEditar(nivel) : podeExcluir(nivel);
}

/**
 * Os valores de status de um token como `c` PODE VÊ-LOS (pedido do dono, 17/11/2026: "Quem vê" de cada status). O mestre vê todos. Para os outros, o valor de um status que ele não pode ver NÃO vai: chega
 * `{ oculto: true, atual: 0, max: 0 }` (a entrada existe só para o Dano e a Cura continuarem valendo; a interface não desenha barra nem conta para ela).
 */
export function valoresParaConexao(c: Conexao, token: Token): ValorDeStatus[] {
    if (c.mestre) return token.valores;
    const nivel = nivelNoToken(c, token);
    return token.valores.map((v) => {
        const q = token.status.find((s) => s.id === v.id)?.quemVe;
        const ve = !q || (nivel === null ? q.outros : q.leitores); // (o DONO segue os leitores e editores desde 06/12/2026: não há mais a caixa "Dono do token")
        return ve ? v : { id: v.id, atual: 0, max: 0, oculto: true };
    });
}

/** Manda a cada conexão os valores de status de um token, já filtrados pelo "Quem vê". */
export function avisarValoresDoToken(token: Token, efeito?: "dano" | "cura", tipoDoEfeito?: string | null, lancador?: Token | null): void {
    // `efeito` (só quando uma ação acabou de ser aplicada) diz a TODOS o que animar no token (dano ou cura), mesmo para quem não vê o valor: a animação não depende dos números, então não denuncia a vida.
    // `tipoDoEfeito` (11/12/2026): o TIPO ("fogo", "luz"...), que escolhe a animação; só vai junto com o `efeito`.
    // `lancador` (11/12/2026): o token que ROLOU o número (faz a animação de lançar). Vai só para quem pode ver esse token (fora do fog e com acesso) e nunca quando é o
    // próprio alvo (usar em si mesmo mostra só o dano ou a cura).
    const comLancador = efeito !== undefined && lancador && lancador.id !== token.id && !lancador.guardado ? lancador : null;
    avisarCada((c) =>
        pecaOcultaPelaFog(c, token)
            ? null
            : {
                  tipo: "valores_atualizados",
                  id: token.id,
                  valores: valoresParaConexao(c, token),
                  ...(efeito !== undefined && { efeito }),
                  ...(efeito !== undefined && tipoDoEfeito && { tipoDoEfeito }),
                  ...(comLancador && tokenParaConexao(c, comLancador) !== null && { lancador: comLancador.id }),
              },
    );
}

/** A biblioteca que `c` recebe: o mestre, tudo; os outros, só os mapas que podem ver (sem a lista de quem vê). */
export function bibliotecaParaConexao(c: Conexao): RegistroDeMapa[] {
    if (c.mestre) return listaDeMapas().map(registroComCena); // (com o tamanho e a grade de cada cena)
    // O jogador não escolhe mapas (só o mestre o move): recebe só o mapa em que está (se pode vê-lo), sem a lista de quem vê.
    const meu = mapaDaConexao(c);
    return listaDeMapas().filter((m) => m.id === meu).map(({ quemVe: _quemVe, pasta: _pasta, grupos: _grupos, ...resto }) => registroComCena(resto)); // (sem quem vê, pasta e grupos: são do mestre)
}

/** A pessoa está num mapa que NÃO pode ver? (o mestre a levou para lá) */
export const semPermissaoNoMapa = (c: Conexao): boolean => !c.mestre && c.mapaVisto !== null && mapaDaConexao(c) === null;
/** Manda a UMA conexão o mapa em que ela está (a imagem e o tamanho do tabuleiro dele) e os desenhos dele. */
export function avisarMapaDe(c: Conexao, comTamanho = true): void {
    if (!c.jogador || c.ws.readyState !== WebSocket.OPEN) return;
    const mapa = mapaDaConexao(c);
    const tamanho = tamanhoDoMapa(mapa);
    // Foi levado a um mapa que NÃO pode ver: o tabuleiro vem vazio e o evento diz isso (`semPermissao`): o navegador mostra uma faixa FIXA até ele sair dali (pedido do dono, 17/11/2026).
    const semPermissao = semPermissaoNoMapa(c);
    enviar(c.ws, { tipo: "mapa_definido", mapa, grade: gradeDoMapa(mapa), ...(semPermissao && { semPermissao: true }), ...(comTamanho && { colunas: tamanho.colunas, linhas: tamanho.linhas }) });
    const doMapa = desenhosVisiveisPara(c, mapa);
    c.desenhosVistos = doMapa.map((d) => d.id).join(",");
    enviar(c.ws, { tipo: "desenhos_definidos", desenhos: doMapa }); // (cada mapa tem os seus desenhos; o fog esconde os que estão sob ele)
    enviarFogDe(c);
    reconciliarPecas(c);
}

// ---------------------------------------------------------------------
// O FOG na visão de cada pessoa (pedido do dono, 17/11/2026): o jogador NÃO recebe as peças dos outros nem os desenhos que estão sob o fog (o servidor nem envia a posição deles); o
// mestre vê tudo. As peças do próprio jogador e as que o mestre liberou para ele continuam visíveis, e ele sempre vê os desenhos que ele mesmo fez.
// ---------------------------------------------------------------------

/**
 * A PEÇA está escondida de `c` pelo fog? O centro dela está sob o fog ligado do mapa dela E fora da VISÃO NO ESCURO de `c` (vale para TODAS as peças, até as do próprio jogador:
 * pedido do dono, 18/11/2026; a visão noturna, desde 07/12/2026). Um token do próprio jogador que ENXERGA no escuro sempre se vê (está no centro da própria visão), mesmo que a
 * visão guardada ainda seja a de antes do movimento (ela é refeita logo depois do pedido, em `reconciliarPecas`).
 */
export function pecaOcultaPelaFog(c: Conexao, token: Token): boolean {
    if (c.mestre || token.copiaDe === null || token.guardado || !algumFogAtivo()) return false;
    const x = token.col + token.size / 2;
    const y = token.row + token.size / 2;
    if (!sobOFog(token.mapa, x, y)) return false;
    if (vistoPor(c, token.mapa, x, y)) return false;
    return !(visaoNoturnaEmMetros(token) > 0 && podeNoToken(c, token, "editar")); // (o próprio token que enxerga no escuro)
}
/** Este ponto (em casas) do mapa está escondido de `c` pelo fog? (o mestre vê tudo; a visão no escuro de `c` também revela) Usado pelo ping e pela régua dos outros. */
export const pontoOcultoPara = (c: Conexao, mapa: string | null, col: number, row: number): boolean => !c.mestre && algumFogAtivo() && sobOFog(mapa, col, row) && !vistoPor(c, mapa, col, row);

// ---------------------------------------------------------------------
// VISÃO NO ESCURO de cada jogador (sistema de visão, ETAPA 1, 07/12/2026; o cálculo é o de src/visao.ts). Cada jogador vê no escuro só o que os tokens DELE veem: as peças do
// mapa em que ele está das quais ele é DONO ou EDITOR (quem só LÊ um token não ganha a visão dele) e cuja ficha tem `VISAO_NOTURNA::`. O mestre vê tudo.
// ---------------------------------------------------------------------
/** O ponto está dentro da visão de `c`? (a visão guardada; só vale no mapa dela) */
function vistoPor(c: Conexao, mapa: string | null, col: number, row: number): boolean {
    return c.visao !== null && c.visao.mapa === mapa && vistoEm(c.visao.mascara, col, row);
}
/**
 * As FONTES DE VISÃO de `c` no mapa: os tokens dele (dono ou editor) que enxergam no escuro OU têm LUZ (a luz do token dá visão ao dono dele: vale o maior dos dois alcances),
 * e as LUZES DO MAPA (dão visão a todos os jogadores). Paredes, colunas e área cortam todas elas do mesmo jeito.
 */
function fontesDe(c: Conexao, mapa: string | null): FonteDeVisao[] {
    const fontes: FonteDeVisao[] = [];
    for (const t of estado.tokens) {
        if (t.copiaDe === null || t.guardado || t.mapa !== mapa) continue;
        const noEscuro = visaoNoturnaEmMetros(t);
        const luz = luzDoToken(t.id);
        if ((noEscuro <= 0 && luz <= 0) || !podeNoToken(c, t, "editar")) continue;
        // TONS DE CINZA (10/12/2026): a LUZ do token é uma fonte (colorida) e a VISÃO NO ESCURO, se for mais longe que a luz, outra, marcada `escuro`. Juntas, mostram
        // exatamente o mesmo que antes (o maior dos dois alcances); a marca só diz ao navegador o que pintar em cinza.
        const daLuz = fonteDoToken(t, luz);
        if (daLuz) fontes.push(daLuz);
        const doEscuro = noEscuro > luz ? fonteDoToken(t, noEscuro) : null;
        if (doEscuro) fontes.push({ ...doEscuro, escuro: true });
    }
    for (const luz of luzesDoMapa(mapa)) fontes.push(fonteDaLuz(luz));
    return fontes;
}
/** A peça ainda está no tabuleiro? (as luzes dos tokens só valem enquanto ela estiver) */
function pecaNoTabuleiro(id: number): boolean {
    const t = buscarToken(id);
    return !!t && t.copiaDe !== null && !t.guardado;
}
/** Manda a `c` as LUZES DOS TOKENS que ela pode editar (o mestre recebe todas): o menu do token mostra qual está acesa. */
export function enviarLuzesDosTokensDe(c: Conexao): void {
    if (!c.jogador || c.ws.readyState !== WebSocket.OPEN) return;
    enviar(c.ws, {
        tipo: "luzes_dos_tokens",
        luzes: luzesDosTokensPara((id) => {
            const t = buscarToken(id);
            return !!t && (c.mestre || podeNoToken(c, t, "editar"));
        }),
    });
}
/** Manda a `c` os FOCOS DE LUZ do mapa em que ela está (todos recebem: a luz se vê; quem o criou o arrasta). */
export function enviarFocosDe(c: Conexao): void {
    if (!c.jogador || c.ws.readyState !== WebSocket.OPEN) return;
    enviar(c.ws, { tipo: "focos_de_luz", focos: [...luzesDoMapa(mapaDaConexao(c))] });
}
/** Os focos do mapa `id` mudaram: todos que estão nele recebem a lista nova. */
export function avisarFocosDoMapa(id: string | null): void {
    for (const c of conexoes) if (mapaDaConexao(c) === id) enviarFocosDe(c);
}
export function avisarLuzesDosTokens(): void {
    for (const c of conexoes) enviarLuzesDosTokensDe(c);
}
/**
 * Refaz a VISÃO de `c` (chamada antes de decidir o que ele vê: ao entrar, ao trocar de mapa e depois de cada pedido). Devolve true se ela MUDOU (as fontes, o mapa ou o fog):
 * aí quem chama manda a visão nova ao navegador. Junta o que ele vê agora ao EXPLORADO dele (dados/explorado.json).
 */
export function atualizarVisaoDe(c: Conexao): boolean {
    const mapa = c.mestre || !c.jogador ? null : mapaDaConexao(c);
    const f = c.mestre || !c.jogador ? undefined : fogDoMapa(mapa);
    if (!f || !f.ativo) {
        const mudou = c.visao !== null;
        c.visao = null;
        c.exploradoEnviado = null;
        return mudou;
    }
    const fontes = fontesDe(c, mapa);
    // (a chave junta o mapa, o tamanho, as fontes e a VERSÃO das paredes: mudar uma parede ou a área visível também refaz a visão)
    const chave = `${mapa ?? "_"}|${f.mascara.colunas}x${f.mascara.linhas}|p${versaoDasParedes()}|${fontes.map((x) => `${x.x},${x.y},${x.raio},${x.lado ?? 0}${x.escuro ? "e" : ""}`).join(";")}`;
    if (c.visao && c.visao.chave === chave) return false;
    const bloqueio = bloqueioDoMapa(mapa);
    const mascara = mascaraDeVisao(f.mascara.colunas, f.mascara.linhas, fontes, bloqueio); // (as paredes e a área visível cortam a linha de visão)
    // O POLÍGONO de cada fonte (08/12/2026): o navegador desenha com ele a borda da luz RETA; a máscara continua decidindo o que se vê.
    const poligonos = fontes.map((fonte) => poligonoDeVisao(fonte, f.mascara.colunas, f.mascara.linhas, bloqueio));
    c.visao = { mapa, chave, fontes, mascara, poligonos };
    somarVisaoAoExplorado(c.usuario, mapa, mascara);
    return true;
}
/**
 * Manda a `c` a visão dele: a máscara PRONTA do que ele vê (desde as paredes, 07/12/2026: antes iam as fontes e o navegador refazia a conta, mas aí ele precisaria das
 * paredes, e elas contariam ao jogador onde há salas escondidas) e, na 1ª vez neste mapa, o EXPLORADO inteiro (depois o navegador soma sozinho).
 */
export function enviarVisaoDe(c: Conexao): void {
    if (!c.visao || c.ws.readyState !== WebSocket.OPEN) return;
    const { mapa, mascara, poligonos, fontes } = c.visao;
    const marca = `${mapa ?? "_"}|${mascara.colunas}x${mascara.linhas}`;
    const explorado = c.exploradoEnviado === marca ? undefined : mascaraParaTexto(exploradoDe(c.usuario, mapa, mascara.colunas, mascara.linhas));
    c.exploradoEnviado = marca;
    // `escuro` (10/12/2026): as POSIÇÕES, em `poligonos`, dos polígonos só de visão no escuro (o navegador os pinta em tons de cinza, menos onde há luz).
    const escuro = fontes.flatMap((f, i) => (f.escuro ? [i] : []));
    enviar(c.ws, { tipo: "visao_definida", colunas: mascara.colunas, linhas: mascara.linhas, vista: mascaraParaTexto(mascara), poligonos, escuro, ...(explorado !== undefined && { explorado }) });
}
/**
 * OS FILTROS DO MESTRE (pedido do dono, 07/12/2026): o mestre vê tudo, mas sob o fog ele enxerga em camadas o que os JOGADORES VEEM AGORA (a soma das visões dos
 * jogadores conectados no mapa dele) e o que eles JÁ EXPLORARAM (a soma do explorado de todos os jogadores nesse mapa, também de quem saiu). Manda as FONTES (o navegador
 * refaz a máscara com o mesmo código, como na visão do jogador) e, na 1ª vez em cada mapa, o explorado inteiro; depois o navegador do mestre soma sozinho o que eles veem.
 * Só reenvia quando muda. Só informa: não muda nada do que cada jogador recebe.
 */
export function atualizarVisaoDoMestre(c: Conexao): void {
    if (!c.mestre || !c.jogador || c.ws.readyState !== WebSocket.OPEN) return;
    const mapa = mapaDaConexao(c);
    const f = fogDoMapa(mapa);
    if (!f || !f.ativo) return; // (sem fog, a camada do fog nem aparece: nada a mandar; ao ligar o fog, a marca abaixo muda e tudo é mandado)
    const { colunas, linhas } = f.mascara;
    // A SOMA do que cada jogador conectado neste mapa vê agora (as máscaras já prontas, com as paredes). A assinatura junta as chaves das visões deles: só reenvia se alguma mudou.
    const vista = novaMascara(colunas, linhas, false);
    const chaves: string[] = [];
    const poligonos: number[][] = []; // (os polígonos de visão de todos eles: a borda reta do que eles veem)
    for (const outro of conexoes) {
        if (outro.mestre || !outro.visao || outro.visao.mapa !== mapa || outro.visao.mascara.colunas !== colunas || outro.visao.mascara.linhas !== linhas) continue;
        somarAoExplorado(vista, outro.visao.mascara);
        poligonos.push(...outro.visao.poligonos);
        if (outro.visao.fontes.length > 0) chaves.push(outro.visao.chave);
    }
    const marca = `${mapa ?? "_"}|${colunas}x${linhas}`;
    const assinatura = `${marca}|${[...new Set(chaves)].sort().join("#")}`;
    if (assinatura === c.visaoDosJogadoresEnviada) return;
    c.visaoDosJogadoresEnviada = assinatura;
    const explorado = c.exploradoDosJogadoresEnviado === marca ? undefined : mascaraParaTexto(exploradoDosJogadores(mapa, colunas, linhas));
    c.exploradoDosJogadoresEnviado = marca;
    enviar(c.ws, { tipo: "visao_dos_jogadores", colunas, linhas, vista: mascaraParaTexto(vista), poligonos, ...(explorado !== undefined && { explorado }) });
}
/** Refaz os filtros de TODOS os mestres conectados (depois que a visão de algum jogador pode ter mudado, ou quando alguém sai da mesa). */
export function atualizarVisaoDosMestres(): void {
    for (const c of conexoes) atualizarVisaoDoMestre(c);
}
/** O ponto "representativo" de um desenho, em casas (as coordenadas dos desenhos já são em casas): o centro da forma, ou o 1º ponto do traço. */
function pontoDoDesenho(d: Desenho): { col: number; row: number } {
    if (d.tipo === "livre") return { col: d.pontos[0]?.x ?? 0, row: d.pontos[0]?.y ?? 0 };
    if (d.tipo === "area") return { col: d.x, row: d.y }; // (a origem da área)
    return { col: d.x + d.largura / 2, row: d.y + d.altura / 2 };
}
/** O desenho está escondido de `c` pelo fog do mapa dele? (o autor sempre vê o dele) */
export function desenhoOcultoPara(c: Conexao, d: Desenho, mapa: string | null): boolean {
    if (c.mestre || d.autor === c.usuario || !algumFogAtivo()) return false;
    const p = pontoDoDesenho(d);
    return sobOFog(mapa, p.col, p.row) && !vistoPor(c, mapa, p.col, p.row);
}
export const desenhosVisiveisPara = (c: Conexao, mapa: string | null): Desenho[] => desenhosDoMapa(mapa).filter((d) => !desenhoOcultoPara(c, d, mapa));
/** Reenvia a lista de desenhos a um jogador SÓ se o que o fog deixa ver mudou desde a última vez (pintar o fog muitas vezes por segundo não pode reenviar tudo a cada pincelada). */
function atualizarDesenhosDoJogador(c: Conexao, mapa: string | null): void {
    const visiveis = desenhosVisiveisPara(c, mapa);
    const assinatura = visiveis.map((d) => d.id).join(",");
    if (assinatura === c.desenhosVistos) return;
    c.desenhosVistos = assinatura;
    enviar(c.ws, { tipo: "desenhos_definidos", desenhos: visiveis });
}

/** Só ao MESTRE: as paredes e a área visível do mapa em que ele está (os jogadores nunca as recebem). */
export function enviarParedesDe(c: Conexao): void {
    if (!c.mestre || !c.jogador || c.ws.readyState !== WebSocket.OPEN) return;
    enviar(c.ws, { tipo: "paredes_definidas", ...paredesParaEnviar(mapaDaConexao(c)) });
}
/** As paredes ou a área do mapa `id` mudaram: os MESTRES nele recebem a lista nova (a visão dos jogadores é refeita na reconciliação, pela versão das paredes). */
export function avisarParedesDoMapa(id: string | null, exceto?: Conexao): void {
    for (const c of conexoes) if (c !== exceto && c.mestre && mapaDaConexao(c) === id) enviarParedesDe(c);
}
/** Manda a `c` o fog do mapa em que ele está (a máscara inteira; sem fog, só `ativo: false`). */
export function enviarFogDe(c: Conexao): void {
    if (!c.jogador || c.ws.readyState !== WebSocket.OPEN) return;
    if (c.mestre) enviarParedesDe(c); // (o MESTRE também recebe as paredes e a área visível do mapa: só ele as vê e edita)
    enviarLuzesDosTokensDe(c); // (as luzes dos tokens que ele pode editar: o menu do token mostra a acesa)
    enviarFocosDe(c); // (os focos de luz do mapa: todos veem)
    const f = fogDoMapa(mapaDaConexao(c));
    enviar(c.ws, f && f.ativo ? { tipo: "fog_definido", ativo: true, colunas: f.mascara.colunas, linhas: f.mascara.linhas, bits: mascaraParaTexto(f.mascara) } : { tipo: "fog_definido", ativo: false });
}
/**
 * Compara as peças que `c` DEVERIA ver com as que o servidor já escondeu dele (`pecasEscondidas`) e manda a diferença: a peça que saiu do fog aparece (`peca_criada`) e a que entrou nele some
 * (`token_excluido`). Chamada depois de cada pedido (veja `tratar`), então cobre mover peças, pintar o fog, trocar liberações... Só o mestre não passa por aqui.
 */
export function reconciliarPecas(c: Conexao): void {
    if (c.mestre || !c.jogador || c.ws.readyState !== WebSocket.OPEN) return;
    if (atualizarVisaoDe(c)) {
        // (a visão no escuro mudou: o navegador redesenha o escuro, e os desenhos que ela revela ou esconde são reconferidos)
        enviarVisaoDe(c);
        atualizarDesenhosDoJogador(c, mapaDaConexao(c));
    }
    const escondidasAgora = new Set<number>();
    for (const t of estado.tokens) {
        if (t.copiaDe === null || t.guardado) continue;
        const visto = tokenParaConexao(c, t);
        if (visto) {
            if (c.pecasEscondidas.has(t.id)) enviar(c.ws, { tipo: "peca_criada", token: visto }); // saiu do fog: aparece
        } else {
            escondidasAgora.add(t.id);
            if (!c.pecasEscondidas.has(t.id)) enviar(c.ws, { tipo: "token_excluido", id: t.id }); // entrou no fog: some
        }
    }
    c.pecasEscondidas = escondidasAgora;
}
export function reconciliarTodos(): void {
    if (esquecerLuzesOrfas(pecaNoTabuleiro)) avisarLuzesDosTokens(); // (a peça saiu do tabuleiro: a luz dela apaga)
    if (!algumFogAtivo() && ![...conexoes].some((c) => (c.pecasEscondidas.size > 0 || c.visao !== null) && !c.mestre)) return;
    for (const c of conexoes) reconciliarPecas(c);
    atualizarVisaoDosMestres(); // (depois dos jogadores: os filtros do mestre usam a visão que acabou de ser refeita)
}
/** O fog do mapa `id` mudou de estado (ligou, desligou, foi preenchido): quem está nele recebe a máscara, e os desenhos e as peças são reconferidos. */
export function avisarFogDoMapa(id: string | null): void {
    for (const c of conexoes) {
        if (!c.jogador || c.ws.readyState !== WebSocket.OPEN || mapaDaConexao(c) !== id) continue;
        enviarFogDe(c);
        if (!c.mestre) atualizarDesenhosDoJogador(c, id);
    }
    reconciliarTodos();
}
/** Pinceladas novas: quem está no mapa as aplica na máscara que já tem; os desenhos e as peças dos jogadores são reconferidos. */
export function avisarFogPintado(id: string | null, tracos: TracoDeFog[]): void {
    for (const c of conexoes) {
        if (!c.jogador || c.ws.readyState !== WebSocket.OPEN || mapaDaConexao(c) !== id) continue;
        enviar(c.ws, { tipo: "fog_pintado", tracos });
        if (!c.mestre) atualizarDesenhosDoJogador(c, id);
    }
    reconciliarTodos();
}

/** Manda a quem está no mapa `id` (ou a todos, sem `id`) o mapa dele de novo. */
export function avisarMapaAtual(comTamanho: boolean, id?: string | null): void {
    for (const c of conexoes) if (id === undefined || c.mapaVisto === id || (c.mestre && mapaAtual === id)) avisarMapaDe(c, comTamanho);
    avisarMapasDefinidos();
    avisarJogadores();
}

/** Manda a cada um a lista de quem está na mesa, marcando quem está NA CENA DELE (o mesmo mapa). */
export function avisarJogadores(): void {
    avisarContas(); // (quem está online mudou: a tela Contas do mestre também se atualiza)
    avisarCada((c) => {
        const meu = mapaDaConexao(c);
        // O MESTRE também recebe o mapa de cada um (a aba Mapas mostra "jogadores aqui"); os jogadores, não (os ids dos mapas não vazam).
        return { tipo: "jogadores", lista: [...conexoes].flatMap((x) => (x.jogador ? [{ ...x.jogador, naMinhaCena: mapaDaConexao(x) === meu, ...(c.mestre && { mapa: x.mestre ? mapaAtual : x.mapaVisto, semPermissao: !x.mestre && x.mapaVisto !== null && mapaDaConexao(x) === null }) }] : [])) };
    });
}

/** Manda a cada um a biblioteca que ele pode ver. */
export function avisarMapasDefinidos(): void {
    avisarCada((c) => ({ tipo: "mapas_definidos", mapas: bibliotecaParaConexao(c) }));
}

/** O que `c` recebe sobre um token: as PEÇAS do tabuleiro todos veem; um token da BOLSA só quem tem acesso (o dono, os liberados e o mestre). Um modelo de uma peça que está no mapa vai SEM a ficha e marcado `somenteMapa` (os grupos ficam: valem para os status) (não aparece na bolsa). Quem não é mestre recebe também o `nivel` dele (a interface esconde o que ele não pode). */
export function tokenParaConexao(c: Conexao, token: Token): Token | null {
    if (pecaOcultaPelaFog(c, token)) return null; // (sob o fog: o jogador nem recebe a peça)
    const visto = tokenParaConexaoSemEstrela(c, token);
    return visto && visto.copiaDe === null ? { ...visto, favorito: ehFavoritoDe(c.usuario, "tokens", token.id) } : visto; // (a estrela é de cada pessoa)
}

export function tokenParaConexaoSemEstrela(c: Conexao, token: Token): Token | null {
    if (c.mestre) return token;
    const nivel = nivelNoToken(c, token);
    const valores = valoresParaConexao(c, token);
    if (token.copiaDe !== null) return { ...token, valores, ...(nivel !== null && { nivel }) }; // (a peça do mapa todos veem, mesmo sem nível; os status só para quem pode vê-los)
    if (podeLer(nivel)) return { ...token, valores, ...(nivel !== null && { nivel }) };
    if (estado.tokens.some((p) => p.copiaDe === token.id)) return { ...token, ficha: null, favorito: false, somenteMapa: true }; // (os GRUPOS ficam: o cliente os usa para saber quais status, e portanto quais ações como Dano e Cura, valem para a peça; são só números, não revelam a ficha)
    return null;
}

export function fichaParaConexao(c: Conexao, ficha: Ficha): Ficha | null {
    const visto = fichaParaConexaoSemEstrela(c, ficha);
    return visto ? { ...visto, favorito: ehFavoritoDe(c.usuario, "fichas", ficha.id) } : null; // (a estrela é de cada pessoa)
}

export function fichaParaConexaoSemEstrela(c: Conexao, ficha: Ficha): Ficha | null {
    if (c.mestre) return ficha;
    const nivel = nivelNaFicha(c, ficha);
    return podeLer(nivel) && nivel !== null ? { ...ficha, nivel } : null;
}

/**
 * Depois de mudar o que uma pessoa pode ver (liberar, tirar a liberação, virar mestre): refaz a visão DELA dos itens indicados. Um item que ela passou a ver chega inteiro (`token_editado` /
 * `ficha_editada` fazem "criar ou trocar"); um token que deixou de ver vira só o modelo "somente mapa" (se há peça dele no mapa) ou é tirado; uma ficha que deixou de ver é tirada.
 * As PEÇAS no mapa desses tokens também são reenviadas (o nível delas vem do token da bolsa: ver `nivelNoToken`), e a visão no escuro e as luzes dela são refeitas.
 */
export function sincronizarVisaoDe(usuario: string, idsDeTokens: number[], idsDeFichasPedidas: number[]): void {
    // As fichas LIGADAS a esses tokens também mudam de visibilidade (o acesso ao token vale para a ficha dele; ver `nivelNaFicha`).
    const idsDeFichas = [...new Set([...idsDeFichasPedidas, ...idsDeTokens.flatMap((id) => { const f = buscarToken(id)?.ficha; return f == null ? [] : [f]; })])];
    const modelos = new Set(idsDeTokens);
    for (const c of conexoes) {
        if (!c.jogador || c.usuario !== usuario || c.ws.readyState !== WebSocket.OPEN) continue;
        // A VISÃO NO ESCURO e o FOG primeiro: ela vem dos tokens que a pessoa controla, e acabou de mudar. Isto também mostra ou esconde as peças que o fog cobre.
        reconciliarPecas(c);
        for (const id of idsDeTokens) {
            const token = buscarToken(id);
            if (!token) continue;
            const visto = tokenParaConexao(c, token);
            enviar(c.ws, visto ? { tipo: "token_editado", token: visto } : { tipo: "token_excluido", id });
        }
        // As PEÇAS NO MAPA desses tokens (bug apontado pelo dono, 09/12/2026): antes só o token da BOLSA era reenviado, e a peça que já estava no tabuleiro continuava,
        // no navegador do jogador, com o nível antigo (sem poder mover nem usar, sem as barras de status) até ele recarregar a página. A peça escondida pelo fog fica
        // de fora (quem cuida dela é o `reconciliarPecas`, acima).
        for (const peca of estado.tokens) {
            if (peca.copiaDe === null || !modelos.has(peca.copiaDe) || c.pecasEscondidas.has(peca.id)) continue;
            const vista = tokenParaConexao(c, peca);
            if (vista) enviar(c.ws, { tipo: "token_editado", token: vista });
        }
        enviarLuzesDosTokensDe(c); // (o menu do token mostra a luz acesa só nos tokens que a pessoa edita: a lista dela mudou)
        for (const id of idsDeFichas) {
            const ficha = estado.fichas.find((f) => f.id === id);
            if (!ficha) continue;
            const vista = fichaParaConexao(c, ficha);
            if (vista) {
                enviar(c.ws, { tipo: "ficha_editada", ficha: vista });
                enviar(c.ws, { tipo: "valores_ficha", id, valores: valoresDaFichaComoObjeto(id) });
            } else enviar(c.ws, { tipo: "ficha_excluida", id });
        }
    }
}

/** Igual a `sincronizarVisaoDe`, para TODOS os usuários conectados (quando os grupos de um item mudam, quem tem acesso pelo grupo ganha ou perde o item). */
export function sincronizarVisaoDeTodos(idsDeTokens: number[], idsDeFichas: number[]): void {
    for (const usuario of new Set([...conexoes].map((c) => c.usuario))) if (usuario !== "") sincronizarVisaoDe(usuario, idsDeTokens, idsDeFichas);
}

/** O documento de permissões vai SÓ aos mestres (a aba "Jogadores" o mostra). */
export function avisarPermissoes(): void {
    avisarContas(); // (banimentos e poder de mestre aparecem na tela Contas)
    for (const c of conexoes) if (c.jogador && c.mestre) enviar(c.ws, { tipo: "permissoes", permissoes });
}

/** O mestre mudou: refaz o papel de quem estava conectado com esse usuário, a visão dele e a lista de jogadores. */
export function atualizarPapeisConectados(): void {
    for (const c of conexoes) {
        if (!c.jogador) continue;
        const antes = c.mestre;
        c.mestre = c.papel === "mestre" || temPoderDeMestre(permissoes, c.usuario);
        c.jogador.mestre = c.mestre;
        if (antes !== c.mestre) {
            enviar(c.ws, { tipo: "papel", mestre: c.mestre });
            sincronizarVisaoDe(c.usuario, estado.tokens.filter((t) => t.copiaDe === null).map((t) => t.id), estado.fichas.map((f) => f.id));
            if (c.mestre) enviar(c.ws, { tipo: "permissoes", permissoes });
            reenviarNotasDe(c); // (o mestre lê todas as notas; quem deixou de ser mestre perde as privadas dos outros)
        }
    }
    avisarJogadores();
}

export function avisarToken(tipo: "token_criado" | "token_editado" | "peca_criada", token: Token): void {
    avisarCada((c) => {
        const visto = tokenParaConexao(c, token);
        return visto ? { tipo, token: visto } : null;
    });
}

export function avisarFicha(tipo: "ficha_criada" | "ficha_editada", ficha: Ficha): void {
    avisarCada((c) => {
        const vista = fichaParaConexao(c, ficha);
        return vista ? { tipo, ficha: vista } : null;
    });
}

/** Os valores atuais das variáveis que mudam, SÓ das fichas que `c` pode ver (ficha -> NOME -> valor). */
export function valoresVisiveisPara(c: Conexao): Record<string, Record<string, number>> {
    const todos = todosOsValoresDasFichas();
    const visiveis: Record<string, Record<string, number>> = {};
    for (const ficha of estado.fichas) if (podeNaFicha(c, ficha, "ler") && todos[String(ficha.id)]) visiveis[String(ficha.id)] = todos[String(ficha.id)];
    return visiveis;
}

/** Os valores atuais de uma ficha: quem VÊ a ficha recebe todos; os outros recebem só as barras (valores) das peças dela no tabuleiro. */
export function avisarValoresDaFicha(id: number): void {
    const ficha = estado.fichas.find((f) => f.id === id);
    if (ficha) avisarCada((c) => (podeNaFicha(c, ficha, "ler") ? { tipo: "valores_ficha", id, valores: valoresDaFichaComoObjeto(id) } : null));
    for (const t of estado.tokens) if (t.ficha === id && t.copiaDe !== null && !t.guardado) avisarValoresDoToken(t);
}

/** As CONTAS (online ou não, último acesso...) vão SÓ ao mestre que está no computador do servidor: a tela Contas. Quem é mestre mas veio de fora não as recebe. */
export function avisarContas(): void {
    const destinos = [...conexoes].filter((c) => c.jogador && c.mestre && c.direto && c.ws.readyState === WebSocket.OPEN);
    if (destinos.length === 0) return;
    const online = new Set([...conexoes].filter((c) => c.jogador).map((c) => c.usuario));
    const contas: ResumoDaConta[] = listaDeContas().map((r) => ({
        usuario: r.id,
        nome: r.nome,
        criadaEm: r.criadaEm,
        ultimoAcesso: r.ultimoAcesso,
        mestre: r.mestre,
        sessoes: r.sessoes,
        online: online.has(r.id),
        banida: estaBanido(permissoes, r.id),
        trocarSenha: r.trocarSenha,
    }));
    for (const c of destinos) enviar(c.ws, { tipo: "contas", contas });
}
