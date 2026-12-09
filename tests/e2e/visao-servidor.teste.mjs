// Teste e2e: a VISÃO NO ESCURO no SERVIDOR (sistema de visão, etapa 1, 07/12/2026). Rodar: npm run test:e2e -- visao-servidor
// (não precisa do Vite: sobe um servidor temporário na porta 3799, com dados temporários; o `dados/` do projeto não é tocado. Entra com CONTAS, pelo login de verdade.)
// O que confere: um jogador vê no escuro só o que os tokens DELE (com VISAO_NOTURNA na ficha) veem; o que fica fora some; andar muda o que ele vê; outro jogador sem tokens
// não vê nada; o mestre vê tudo; o explorado é guardado em dados/explorado.json; os FILTROS DO MESTRE (o que os jogadores veem e já exploraram) chegam só a ele.
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import WebSocket from "ws";
import { ok, terminar } from "./ajuda.mjs";

const RAIZ = fileURLToPath(new URL("../../", import.meta.url));
const PORTA = 3799;
const BASE = `http://127.0.0.1:${PORTA}`;
const dados = mkdtempSync(join(tmpdir(), "tabuleirinho-visao-"));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const proc = spawn(process.execPath, ["servidor/servidor.ts"], { cwd: RAIZ, env: { ...process.env, PORT: String(PORTA), DADOS: dados, SEM_LIMITE_SPAM: "1", SEM_EXEMPLOS: "1" } });
let saida = "";
proc.stdout.on("data", (d) => (saida += d));
proc.stderr.on("data", (d) => (saida += d));
await new Promise((r) => { const t = setInterval(() => { if (/escutando|Ligado em/.test(saida)) { clearInterval(t); r(); } }, 30); setTimeout(() => { clearInterval(t); r(); }, 10000); });

/** Cria a conta (a 1ª, no computador do servidor, é a do MESTRE) e devolve o token da sessão. */
async function criarConta(nome) {
    const r = await fetch(`${BASE}/conta/entrar`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nome, senha: "senha-de-teste-123", criar: true }) });
    const corpo = await r.json();
    if (!corpo.token) throw new Error(`conta ${nome}: ${JSON.stringify(corpo)}`);
    return corpo.token;
}
/** Conecta com a conta e entra na mesa. `vistas` = as peças que esta pessoa tem na tela agora (somando "peca_criada" e tirando "token_excluido"). */
async function conectar(nome) {
    const token = await criarConta(nome);
    const ws = new WebSocket(`ws://127.0.0.1:${PORTA}/ws?token=${encodeURIComponent(token)}`);
    const eventos = [];
    const vistas = new Set();
    ws.on("message", (d) => {
        const e = JSON.parse(String(d));
        eventos.push(e);
        if (e.tipo === "estado_inicial") for (const t of e.tokens) if (t.copiaDe !== null) vistas.add(t.id);
        if (e.tipo === "peca_criada") vistas.add(e.token.id);
        if (e.tipo === "token_excluido") vistas.delete(e.id);
    });
    await new Promise((r, j) => { ws.once("open", r); ws.once("error", j); });
    ws.send(JSON.stringify({ tipo: "entrar", apelido: nome }));
    while (!eventos.some((e) => e.tipo === "estado_inicial")) await esperar(30);
    const usuario = eventos.find((e) => e.tipo === "estado_inicial").voce.usuario;
    return { ws, token, eventos, vistas, usuario, enviar: (p) => ws.send(JSON.stringify(p)) };
}
/** A máscara que veio em texto (base64; 8 pontinhos por lado de casa, linha a linha) vê o ponto (col, row), em casas? */
function vistoNoTexto(colunas, texto, col, row) {
    if (typeof texto !== "string") return false;
    const bytes = Buffer.from(texto, "base64");
    const i = Math.floor(row * 8) * colunas * 8 + Math.floor(col * 8);
    return (bytes[i >> 3] & (1 << (i & 7))) !== 0;
}
const vazioNoTexto = (texto) => typeof texto === "string" && Buffer.from(texto, "base64").every((b) => b === 0);
const pedir = async (c, p, ms = 300) => { const antes = c.eventos.length; c.enviar(p); await esperar(ms); return c.eventos.slice(antes); };
const ultimo = (c, tipo) => c.eventos.filter((e) => e.tipo === tipo).at(-1);

try {
    const mestre = await conectar("Mestre");
    const caio = await conectar("Caio");
    const bia = await conectar("Bia");

    // Um mapa 20 × 12, que todos podem ver, com todos nele.
    const resposta = await fetch(`${BASE}/mapas?nome=escuro`, { method: "POST", headers: { "content-type": "image/png", authorization: `Bearer ${mestre.token}` }, body: readFileSync(join(RAIZ, "public/images/maps/caverna.png")) });
    const mapa = await resposta.json();
    ok("0a) o mestre enviou o mapa", typeof mapa.id === "string", JSON.stringify(mapa));
    await pedir(mestre, { tipo: "definir_mapa", id: mapa.id, colunas: 20, linhas: 12 }, 400);
    await pedir(mestre, { tipo: "definir_quem_ve_mapa", id: mapa.id, todos: true, usuarios: [] });
    await pedir(mestre, { tipo: "mover_jogadores" }, 400);

    // O ANÃO do Caio: uma ficha com VISAO_NOTURNA:: 9 (6 casas, + meia casa do corpo) e o token ligado a ela, liberado ao Caio como EDITOR.
    await pedir(mestre, { tipo: "criar_ficha" });
    const ficha = ultimo(mestre, "ficha_criada").ficha;
    await pedir(mestre, { tipo: "editar_ficha", id: ficha.id, versao: ficha.versao, abas: [{ nome: "Ficha", texto: "PV:: 10\nVISAO_NOTURNA:: 9" }] });
    await pedir(mestre, { tipo: "criar_token", nome: "Anão", cor: 0x3366aa, corBorda: 0xffffff, tamanho: 1, imagem: null, ficha: ficha.id });
    const anao = ultimo(mestre, "token_criado").token;
    await pedir(mestre, { tipo: "liberar", item: "tokens", id: anao.id, usuario: caio.usuario, nivel: "editor" });
    // Dois lobos do mestre (sem ficha): um PERTO do anão, outro LONGE.
    await pedir(mestre, { tipo: "criar_token", nome: "Lobo", cor: 0x2ecc71, corBorda: 0xffffff, tamanho: 1, imagem: null });
    const lobo = ultimo(mestre, "token_criado").token;
    await pedir(mestre, { tipo: "colocar_modelo", modelo: anao.id, col: 3, row: 3 }, 400);
    const pecaAnao = ultimo(mestre, "peca_criada").token;
    await pedir(mestre, { tipo: "colocar_modelo", modelo: lobo.id, col: 6, row: 3 }, 400);
    const loboPerto = ultimo(mestre, "peca_criada").token;
    await pedir(mestre, { tipo: "colocar_modelo", modelo: lobo.id, col: 16, row: 9 }, 400);
    const loboLonge = ultimo(mestre, "peca_criada").token;

    // Liga o fog, todo coberto: tudo escuro.
    const antesDoFog = caio.eventos.length;
    await pedir(mestre, { tipo: "fog_ativar", mapa: mapa.id, ativo: true, cobrirTudo: true }, 600);
    const visao1 = caio.eventos.slice(antesDoFog).filter((e) => e.tipo === "visao_definida").at(-1);
    ok("1a) o Caio recebe a VISÃO dele pronta: vê em volta do anão (alcance 6,5 casas) e não além", vistoNoTexto(20, visao1?.vista, 3.5, 3.5) && vistoNoTexto(20, visao1?.vista, 9.5, 3.5) && !vistoNoTexto(20, visao1?.vista, 11.5, 3.5));
    ok("1b) ...e o EXPLORADO inteiro deste mapa (1ª vez nele)", typeof visao1?.explorado === "string" && visao1.colunas === 20 && visao1.linhas === 12);
    ok("1c) o Caio VÊ o próprio anão no escuro", caio.vistas.has(pecaAnao.id));
    ok("1d) ...e o lobo PERTO (3 casas), dentro da visão do anão", caio.vistas.has(loboPerto.id));
    ok("1e) o lobo LONGE some para o Caio (fora da visão, no escuro)", !caio.vistas.has(loboLonge.id));
    ok("1f) a Bia, sem tokens, não vê NADA no escuro (nem o anão do Caio)", bia.vistas.size === 0, [...bia.vistas].join(","));
    ok("1g) a Bia não vê nada no escuro (a máscara dela vem vazia)", bia.eventos.filter((e) => e.tipo === "visao_definida").every((e) => vazioNoTexto(e.vista)));
    ok("1h) o MESTRE vê tudo e não recebe visão (não precisa)", mestre.vistas.has(loboLonge.id) && !mestre.eventos.some((e) => e.tipo === "visao_definida"));
    // Os FILTROS DO MESTRE: ele recebe o que os jogadores veem (as fontes de todos) e o explorado deles somado.
    const filtro1 = ultimo(mestre, "visao_dos_jogadores");
    ok("1i) o mestre recebe a visão DOS JOGADORES: o que o anão do Caio vê", vistoNoTexto(20, filtro1?.vista, 3.5, 3.5) && !vistoNoTexto(20, filtro1?.vista, 16.5, 9.5));
    ok("1j) ...e o explorado dos jogadores neste mapa (1ª vez)", typeof filtro1?.explorado === "string" && filtro1.colunas === 20 && filtro1.linhas === 12);
    ok("1k) os jogadores NÃO recebem os filtros do mestre", !caio.eventos.some((e) => e.tipo === "visao_dos_jogadores") && !bia.eventos.some((e) => e.tipo === "visao_dos_jogadores"));

    // O Caio leva o anão para perto do lobo longe: a visão anda junto.
    const antesDeAndar = caio.eventos.length;
    await pedir(caio, { tipo: "colocar_token", id: pecaAnao.id, col: 13, row: 9 }, 500);
    const visao2 = caio.eventos.slice(antesDeAndar).filter((e) => e.tipo === "visao_definida").at(-1);
    ok("2a) andar manda a visão nova (no lugar novo), SEM o explorado de novo", vistoNoTexto(20, visao2?.vista, 13.5, 9.5) && !vistoNoTexto(20, visao2?.vista, 3.5, 3.5) && visao2.explorado === undefined);
    ok("2b) o lobo longe APARECE para o Caio (agora está perto)", caio.vistas.has(loboLonge.id));
    ok("2c) o lobo que era perto SOME (ficou fora da visão; o lugar está explorado, mas quem está lá não se vê)", !caio.vistas.has(loboPerto.id));
    ok("2d) o Caio continua vendo o anão", caio.vistas.has(pecaAnao.id));
    const filtro2 = ultimo(mestre, "visao_dos_jogadores");
    ok("2e) o filtro do mestre acompanha: a visão no lugar novo, sem o explorado de novo", vistoNoTexto(20, filtro2?.vista, 13.5, 9.5) && filtro2.explorado === undefined);

    // PAREDES (etapa 3): uma parede entre o anão (13,5; 9,5) e o lobo longe (16,5; 9,5) corta a visão; os jogadores nunca recebem as paredes.
    let r = await pedir(mestre, { tipo: "paredes_criar", pontos: [{ x: 15, y: 6 }, { x: 15, y: 12 }] }, 500);
    const paredesDoMestre = r.filter((e) => e.tipo === "paredes_definidas").at(-1);
    ok("2f) o mestre cria a parede e recebe a lista", paredesDoMestre?.paredes?.length === 1, JSON.stringify(r.map((e) => e.tipo)));
    ok("2g) com a parede no meio, o lobo longe SOME para o Caio", !caio.vistas.has(loboLonge.id));
    ok("2h) o Caio NUNCA recebe as paredes", !caio.eventos.some((e) => e.tipo === "paredes_definidas") && !bia.eventos.some((e) => e.tipo === "paredes_definidas"));
    r = await pedir(caio, { tipo: "paredes_limpar" }, 300);
    ok("2i) um jogador não mexe nas paredes", r.some((e) => e.tipo === "erro"));
    await pedir(mestre, { tipo: "paredes_apagar", x: 15, y: 9 }, 500);
    ok("2j) a borracha apaga a parede: o lobo longe volta a aparecer", caio.vistas.has(loboLonge.id) && ultimo(mestre, "paredes_definidas")?.paredes?.length === 0);

    // ÁREA VISÍVEL (etapa 4): pintada só em volta do anão, o lobo (fora dela) some; limpar a área o traz de volta.
    await pedir(mestre, { tipo: "area_pintar", tracos: [{ x: 13.5, y: 9.5, raio: 1.2, cobrir: true }] }, 500);
    ok("2k) com a área só em volta do anão, o lobo longe (fora da área) SOME", !caio.vistas.has(loboLonge.id) && caio.vistas.has(pecaAnao.id));
    await pedir(mestre, { tipo: "area_limpar" }, 500);
    ok("2l) limpar a área: o lobo longe volta", caio.vistas.has(loboLonge.id));

    // COLUNAS (07/12/2026): uma coluna entre o anão e o lobo longe faz sombra; um jogador não põe colunas; o "restaurar" do DESFAZER põe tudo de volta de uma vez.
    await pedir(mestre, { tipo: "colunas_criar", coluna: { x: 15, y: 9.5, rx: 1, ry: 1, forma: "circulo" } }, 500);
    ok("2m) com uma coluna no meio, o lobo longe SOME", !caio.vistas.has(loboLonge.id) && ultimo(mestre, "paredes_definidas")?.colunas?.length === 1);
    r = await pedir(caio, { tipo: "colunas_criar", coluna: { x: 15, y: 9.5, rx: 1, ry: 1, forma: "circulo" } }, 300);
    ok("2n) um jogador não põe colunas", r.some((e) => e.tipo === "erro"));
    await pedir(mestre, { tipo: "visao_restaurar", paredes: [], colunas: [], area: null }, 500);
    ok("2o) o desfazer (restaurar sem nada) tira a coluna: o lobo longe volta", caio.vistas.has(loboLonge.id) && ultimo(mestre, "paredes_definidas")?.colunas?.length === 0);
    await pedir(mestre, { tipo: "visao_restaurar", paredes: [{ x1: 15, y1: 6, x2: 15, y2: 12 }], colunas: [], area: null }, 500);
    ok("2p) o refazer (restaurar com a parede) a põe de volta: o lobo longe some", !caio.vistas.has(loboLonge.id));
    await pedir(mestre, { tipo: "paredes_limpar" }, 500);

    // LUZES (etapa 2, 07/12/2026). O FOCO DE LUZ dá visão a TODOS (até à Bia, que não tem tokens); o mestre e os jogadores criam, e só quem criou (ou o mestre) o
    // muda. A LUZ DO TOKEN dá visão ao dono (o Caio, editor do anão).
    await pedir(mestre, { tipo: "foco_criar", foco: { x: 16.5, y: 2.5, metros: 3 } }, 500);
    const focoDoMestre = ultimo(mestre, "focos_de_luz")?.focos?.[0];
    ok("2q) o foco do mestre: a Bia (sem tokens) passa a ver em volta dele; e todos recebem o foco", vistoNoTexto(20, ultimo(bia, "visao_definida")?.vista, 16.5, 2.5) && ultimo(bia, "focos_de_luz")?.focos?.length === 1 && focoDoMestre?.metros === 3);
    await pedir(bia, { tipo: "foco_criar", foco: { x: 2, y: 2, metros: 3 } }, 500);
    const focoDaBia = ultimo(bia, "focos_de_luz")?.focos?.find((f) => f.id !== focoDoMestre?.id);
    ok("2r) um JOGADOR também cria um foco (e o Caio o recebe)", !!focoDaBia && ultimo(caio, "focos_de_luz")?.focos?.length === 2);
    r = await pedir(bia, { tipo: "foco_mudar", id: focoDoMestre?.id, x: 5, y: 5 }, 300);
    ok("2r2) a Bia NÃO arrasta o foco do mestre", r.some((e) => e.tipo === "erro") && ultimo(mestre, "focos_de_luz")?.focos?.find((f) => f.id === focoDoMestre?.id)?.x === 16.5);
    await pedir(bia, { tipo: "foco_mudar", id: focoDaBia?.id, x: 4, y: 3 }, 500);
    ok("2r3) a Bia arrasta o próprio foco", ultimo(mestre, "focos_de_luz")?.focos?.find((f) => f.id === focoDaBia?.id)?.x === 4);
    r = await pedir(caio, { tipo: "foco_apagar", id: focoDaBia?.id }, 300);
    ok("2r4) o Caio não apaga o foco da Bia", r.some((e) => e.tipo === "erro"));
    await pedir(bia, { tipo: "foco_apagar", id: focoDaBia?.id }, 500);
    ok("2r5) a Bia apaga o próprio foco", ultimo(mestre, "focos_de_luz")?.focos?.length === 1);
    r = await pedir(bia, { tipo: "luz_token", id: pecaAnao.id, metros: 12 }, 300);
    ok("2s) a Bia não acende luz no anão do Caio", r.some((e) => e.tipo === "erro"));
    ok("2t) antes da tocha, o Caio não vê a 10 casas do anão", !vistoNoTexto(20, ultimo(caio, "visao_definida")?.vista, 3.5, 9.5));
    await pedir(caio, { tipo: "luz_token", id: pecaAnao.id, metros: 18 }, 500);
    ok("2u) com a luz de 18 m no anão, o Caio vê a 10 casas dele; e recebe a luz acesa", vistoNoTexto(20, ultimo(caio, "visao_definida")?.vista, 3.5, 9.5) && ultimo(caio, "luzes_dos_tokens")?.luzes?.[pecaAnao.id] === 18);
    await pedir(caio, { tipo: "luz_token", id: pecaAnao.id, metros: 0 }, 400);
    await pedir(mestre, { tipo: "visao_apagar", x: 16.5, y: 2.5 }, 500);
    ok("2v) a borracha do mestre apaga o foco: a Bia deixa de ver ali", !vistoNoTexto(20, ultimo(bia, "visao_definida")?.vista, 16.5, 2.5) && ultimo(mestre, "focos_de_luz")?.focos?.length === 0);

    // O mestre revela uma área com o pincel: ali todos veem (até a Bia).
    await pedir(mestre, { tipo: "fog_pintar", tracos: [{ x: 6.5, y: 3.5, raio: 1.5, cobrir: false }] }, 500);
    ok("3a) o que o mestre REVELA vale para todos: a Bia passa a ver o lobo perto", bia.vistas.has(loboPerto.id));
    ok("3b) ...e o Caio também", caio.vistas.has(loboPerto.id));

    // Tirar a liberação: o Caio perde a visão do anão.
    await pedir(mestre, { tipo: "liberar", item: "tokens", id: anao.id, usuario: caio.usuario, nivel: null }, 500);
    const visao3 = ultimo(caio, "visao_definida");
    ok("4a) sem o anão, o Caio não vê mais nada no escuro", vazioNoTexto(visao3?.vista));
    ok("4b) ...e o lobo longe some de novo para ele", !caio.vistas.has(loboLonge.id));
    ok("4c) o filtro do mestre fica vazio (nenhum jogador vê nada agora)", vazioNoTexto(ultimo(mestre, "visao_dos_jogadores")?.vista));
    // A PEÇA do anão no mapa acompanha a liberação NA HORA (09/12/2026). Aqui há fog: sem o anão ela fica no escuro e SOME para o Caio; devolvida, ela volta já com o nível novo.
    // (A última notícia da peça pode vir como "peca_criada", "token_editado" ou "token_excluido". Sem fog, a correção a reenvia como "token_editado": esse caso não tem teste aqui.)
    const pecaDoAnaoNoCaio = () => caio.eventos.filter((e) => (e.tipo === "token_editado" || e.tipo === "peca_criada") && e.token.id === pecaAnao.id).at(-1)?.token;
    ok("4c2) tirada a liberação, a PEÇA do anão (no escuro) sai da tela do Caio na hora", !caio.vistas.has(pecaAnao.id));

    // RESETAR a visão dos jogadores: o Caio (de novo com o anão) esquece o que explorou; fica só o que vê agora.
    await pedir(mestre, { tipo: "liberar", item: "tokens", id: anao.id, usuario: caio.usuario, nivel: "editor" }, 500);
    ok("4c3) liberado de novo, a PEÇA do anão volta para o Caio na hora, como EDITOR (ele a move sem recarregar a página)", caio.vistas.has(pecaAnao.id) && pecaDoAnaoNoCaio()?.nivel === "editor", JSON.stringify(pecaDoAnaoNoCaio()?.nivel));
    await pedir(mestre, { tipo: "visao_resetar" }, 500);
    const visao4 = ultimo(caio, "visao_definida");
    ok("4d) resetar: o Caio recebe o explorado de novo, sem o lugar antigo (3,5; 3,5) e com o de agora", typeof visao4?.explorado === "string" && !vistoNoTexto(20, visao4.explorado, 3.5, 3.5) && vistoNoTexto(20, visao4.explorado, 13.5, 9.5));

    // O explorado foi gravado (dados/explorado.json, ~1 s depois).
    await esperar(1500);
    const arquivo = join(dados, "explorado.json");
    const gravado = existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, "utf8")) : null;
    ok("5a) o EXPLORADO do Caio neste mapa foi gravado em dados/explorado.json", !!gravado?.explorados?.[`${caio.usuario}|${mapa.id}`], Object.keys(gravado?.explorados ?? {}).join(","));

    for (const c of [mestre, caio, bia]) c.ws.close();
} catch (falha) {
    ok("o teste rodou até o fim", false, String(falha?.stack ?? falha));
} finally {
    proc.kill();
    rmSync(dados, { recursive: true, force: true });
}
terminar();
