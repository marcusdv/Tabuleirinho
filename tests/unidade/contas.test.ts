// Testes RÁPIDOS das CONTAS do servidor (08/12/2026: os JOGADORES entram com NOME + a SENHA DA MESA, se houver; só o MESTRE tem senha própria), da sessão, da regra do
// mestre, do limite de tentativas e da leitura do `config.txt`. Rodar: npm run test:unidade
// O arquivo de contas vai para uma pasta temporária (DADOS), nunca para a `dados/` do dono.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";

const pasta = await mkdtemp(join(process.cwd(), "node_modules", ".contas-teste-"));
process.env.DADOS = pasta;
const C = await import("../../servidor/contas.ts");
const CFG = await import("../../servidor/configuracao.ts");
const { naFilaDeArquivos } = await import("../../servidor/fila.ts");

/** Quem está "online" nos testes (o servidor de verdade olha as conexões abertas). */
const online = new Set<string>();
const base = { banido: (_: string) => false, online: (id: string) => online.has(id), senhaDaMesa: "" as string | null };
const direto = (nome: string, senha = "") => ({ ...base, nome, senha, direto: true, ip: "127.0.0.1" });
const deFora = (nome: string, senha = "", extra: Partial<typeof base> & { ip?: string } = {}) => ({ ...base, nome, senha, direto: false, ip: "192.168.0.7", ...extra });
const aguardarGravacao = (): Promise<void> => new Promise((resolver) => naFilaDeArquivos(async () => resolver()));

before(async () => {
    await C.carregarContas();
});
after(async () => {
    await rm(pasta, { recursive: true, force: true });
});

test("antes de existir mestre, jogador de fora NÃO entra (não ocupa o lugar dele)", async () => {
    const r = await C.entrar(deFora("Intruso"));
    assert.equal(r.ok, false);
    assert.equal(C.temMestre(), false);
});

test("a 1ª entrada no computador do servidor CRIA o MESTRE (com senha) e já sai com sessão", async () => {
    assert.equal((await C.entrar(direto("Marcus", "12"))).ok, false); // (a senha do mestre tem um mínimo)
    const r = await C.entrar(direto("Marcus", "segredo"));
    assert.ok(r.ok);
    assert.equal(r.conta.mestre, true);
    assert.equal(r.criada, true);
    assert.equal(r.conta.id, "u_marcus");
    assert.equal(C.contaDaSessao(r.token)?.nome, "Marcus");
    assert.equal(C.temMestre(), true);
});

test("mesa SEM senha: o jogador entra só com o NOME (a conta nasce sem senha); o mesmo nome volta a ser a mesma conta", async () => {
    const a = await C.entrar(deFora("Ána"));
    assert.ok(a.ok);
    assert.equal(a.conta.mestre, false);
    assert.equal(a.criada, true);
    assert.equal(a.conta.hash, "");
    const b = await C.entrar(deFora("ana", "qualquer coisa", { ip: "192.168.0.8" })); // (sem senha da mesa, o que vier no campo não importa)
    assert.ok(b.ok);
    assert.equal(b.criada, false);
    assert.equal(b.conta.id, "u_ana");
    assert.deepEqual(C.situacaoDoNome("ANA"), { valido: true, existe: true, mestre: false, mestreComSenha: false });
    assert.deepEqual(C.situacaoDoNome("marcus"), { valido: true, existe: true, mestre: true, mestreComSenha: true });
    assert.deepEqual(C.situacaoDoNome("Beto"), { valido: true, existe: false, mestre: false, mestreComSenha: false });
});

test("mesa COM senha: só entra quem digita a senha da mesa (a mesma para todos)", async () => {
    const comSenha = { senhaDaMesa: "abacaxi" };
    const errada = await C.entrar(deFora("Beto", "banana", { ...comSenha, ip: "10.1.1.1" }));
    assert.ok(!errada.ok);
    assert.match(errada.erro, /senha da mesa/i);
    assert.equal((await C.entrar(deFora("Beto", "", { ...comSenha, ip: "10.1.1.2" }))).ok, false);
    assert.ok((await C.entrar(deFora("Beto", "abacaxi", { ...comSenha, ip: "10.1.1.3" }))).ok);
    assert.ok((await C.entrar(deFora("Ana", "abacaxi", { ...comSenha, ip: "10.1.1.4" }))).ok);
    // (a senha do config.txt inválida fecha a mesa aos jogadores, com um motivo claro)
    const invalida = await C.entrar(deFora("Ana", "abacaxi", { senhaDaMesa: null, ip: "10.1.1.5" }));
    assert.ok(!invalida.ok);
    assert.match(invalida.erro, /config\.txt/);
});

test("um nome que já está ONLINE não entra de novo", async () => {
    online.add("u_ana");
    const r = await C.entrar(deFora("Ana", "", { ip: "10.2.2.2" }));
    online.delete("u_ana");
    assert.ok(!r.ok);
    assert.match(r.erro, /já está na mesa/);
});

test("o MESTRE só entra pelo computador do servidor, e com a senha DELE (a da mesa não serve)", async () => {
    assert.equal((await C.entrar(deFora("Marcus", "segredo", { ip: "10.0.0.3" }))).ok, false);
    assert.equal((await C.entrar(direto("Marcus", "abacaxi"))).ok, false);
    assert.ok((await C.entrar(direto("Marcus", "segredo"))).ok);
});

test("nomes inválidos são recusados com motivo", async () => {
    assert.equal((await C.entrar(deFora(""))).ok, false);
    assert.equal((await C.entrar(deFora("x".repeat(31)))).ok, false);
    assert.equal((await C.entrar(deFora("日本語"))).ok, false);
});

test("banido não entra", async () => {
    const r = await C.entrar(deFora("Ana", "", { banido: (id) => id === "u_ana", ip: "10.0.0.5" }));
    assert.ok(!r.ok);
    assert.match(r.erro, /banido/);
});

test("5 senhas da mesa erradas travam aquela pessoa de fora, mesmo que a próxima seja a certa", async () => {
    C.esquecerTentativas();
    const comSenha = { senhaDaMesa: "abacaxi", ip: "10.9.9.9" };
    for (let i = 0; i < 5; i++) await C.entrar(deFora("Ana", "errada", comSenha));
    const r = await C.entrar(deFora("Ana", "abacaxi", comSenha));
    assert.ok(!r.ok);
    assert.ok((r.esperaSegundos ?? 0) > 0);
    assert.ok((await C.entrar(deFora("Ana", "abacaxi", { senhaDaMesa: "abacaxi", ip: "10.8.8.8" }))).ok); // (outra pessoa de fora não é travada)
});

test("a trava passa com o tempo (senha do mestre errada)", async () => {
    C.esquecerTentativas();
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) await C.entrar(direto("Marcus", "errada"), t0);
    assert.ok(!(await C.entrar(direto("Marcus", "segredo"), t0 + 1000)).ok);
    assert.ok((await C.entrar(direto("Marcus", "segredo"), t0 + C.MS_DE_TRAVA + 1)).ok);
});

test("sair encerra só aquela sessão; só o MESTRE troca de senha", async () => {
    const um = await C.entrar(deFora("Ana", "", { ip: "10.6.6.1" }));
    const dois = await C.entrar(deFora("Ana", "", { ip: "10.6.6.2" }));
    assert.ok(um.ok && dois.ok);
    C.encerrarSessao(um.token);
    assert.equal(C.contaDaSessao(um.token), null);
    assert.equal(C.contaDaSessao(dois.token)?.id, "u_ana");
    assert.equal((await C.mudarSenha(dois.conta, "", "minhanova")).ok, false); // (jogador não tem senha própria)
    const mestre = await C.entrar(direto("Marcus", "segredo"));
    assert.ok(mestre.ok);
    assert.equal((await C.mudarSenha(mestre.conta, "errada", "outranova")).ok, false); // (pede a atual)
    assert.ok((await C.mudarSenha(mestre.conta, "segredo", "novosegredo")).ok);
    assert.ok((await C.entrar(direto("Marcus", "novosegredo"))).ok);
});

test("apagar a conta libera o nome e derruba a sessão; a do mestre não se apaga", async () => {
    const r = await C.entrar(deFora("Dora", "", { ip: "10.5.5.5" }));
    assert.ok(r.ok);
    assert.ok(C.apagarConta("u_dora").ok);
    assert.equal(C.contaDaSessao(r.token), null);
    assert.deepEqual(C.situacaoDoNome("Dora"), { valido: true, existe: false, mestre: false, mestreComSenha: false });
    assert.equal(C.apagarConta("u_marcus").ok, false);
});

test("token inventado ou mal formado não vale nada", () => {
    assert.equal(C.contaDaSessao("abc"), null);
    assert.equal(C.contaDaSessao("0".repeat(64)), null);
    assert.equal(C.contaDaSessao(undefined), null);
});

test("o disco guarda só o hash da senha do mestre e o hash do token (nunca os originais) e recarrega igual", async () => {
    const r = await C.entrar(deFora("Eva", "", { ip: "10.4.4.4" }));
    assert.ok(r.ok);
    await aguardarGravacao();
    const texto = await readFile(join(pasta, "contas.json"), "utf8");
    assert.ok(!texto.includes("novosegredo"));
    assert.ok(!texto.includes(r.token));
    await C.carregarContas();
    assert.equal(C.contaDaSessao(r.token)?.nome, "Eva");
    assert.ok((await C.entrar(direto("Marcus", "novosegredo"))).ok);
    assert.ok(C.listaDeContas()[0]?.mestre); // (o mestre vem primeiro na lista)
});

test("as senhas ANTIGAS de jogador (do tempo das contas com senha) são esquecidas ao carregar", async () => {
    await aguardarGravacao();
    const bruto = JSON.parse(await readFile(join(pasta, "contas.json"), "utf8"));
    bruto.contas.u_eva.sal = "ab".repeat(16);
    bruto.contas.u_eva.hash = "cd".repeat(32);
    bruto.contas.u_eva.trocarSenha = true;
    await writeFile(join(pasta, "contas.json"), JSON.stringify(bruto));
    await C.carregarContas();
    const eva = C.contaDoId("u_eva");
    assert.equal(eva?.hash, "");
    assert.equal(eva?.trocarSenha, false);
    assert.notEqual(C.contaDoId("u_marcus")?.hash, ""); // (a do mestre continua)
});

test("config.txt: é criado explicado, sem senha; a senha é lida a cada vez (sem religar)", async () => {
    CFG.garantirConfiguracao();
    const texto = await readFile(CFG.ARQUIVO_DE_CONFIGURACAO(), "utf8");
    assert.match(texto, /^senha_da_mesa=$/m);
    assert.equal(CFG.senhaDaMesa(), "");
    await writeFile(CFG.ARQUIVO_DE_CONFIGURACAO(), "# comentário\r\n  Senha_da_Mesa =  abacaxi  \n");
    assert.equal(CFG.senhaDaMesa(), "abacaxi");
    CFG.garantirConfiguracao(); // (nunca sobrescreve o do dono)
    assert.equal(CFG.senhaDaMesa(), "abacaxi");
    await writeFile(CFG.ARQUIVO_DE_CONFIGURACAO(), `senha_da_mesa=${"x".repeat(CFG.SENHA_DA_MESA_MAX + 1)}\n`);
    assert.equal(CFG.senhaDaMesa(), null); // (longa demais: inválida, a mesa fecha aos jogadores)
    assert.equal(CFG.lerOpcoes("a=1=2\nsem igual\n=x").get("a"), "1=2");
});

test("SENHA DO MESTRE OPCIONAL (08/12/2026): tirar (pede a atual), entrar só com o nome (só no computador do servidor) e pôr de novo", async () => {
    C.esquecerTentativas();
    const mestre = C.contaDoMestre();
    assert.ok(mestre);
    assert.equal((await C.mudarSenha(mestre, "errada", "")).ok, false); // (tirar também pede a atual)
    assert.ok((await C.mudarSenha(mestre, "novosegredo", "")).ok);
    assert.equal(C.temSenha(mestre), false);
    assert.equal(C.situacaoDoNome("Marcus").mestreComSenha, false);
    assert.ok((await C.entrar(direto("Marcus"))).ok); // (sem senha: só o nome)
    assert.equal((await C.entrar(deFora("Marcus", "", { ip: "10.2.2.2" }))).ok, false); // (e continua só pelo computador do servidor)
    assert.equal((await C.mudarSenha(mestre, "", "12")).ok, false); // (a senha posta tem o mínimo)
    assert.ok((await C.mudarSenha(mestre, "", "voltei")).ok); // (sem senha, pôr uma não pede a atual)
    assert.equal(C.situacaoDoNome("Marcus").mestreComSenha, true);
    assert.equal((await C.entrar(direto("Marcus"))).ok, false); // (agora a senha é pedida)
    assert.ok((await C.entrar(direto("Marcus", "voltei"))).ok);
});

test("trocar a senha do mestre: muitas tentativas com a atual errada travam por um tempo", async () => {
    C.esquecerTentativas();
    const mestre = C.contaDoMestre();
    assert.ok(mestre);
    const t0 = 2_000_000;
    for (let i = 0; i < C.FALHAS_ATE_TRAVAR; i++) await C.mudarSenha(mestre, "errada", "qualquer", t0);
    const travada = await C.mudarSenha(mestre, "voltei", "outra1", t0 + 1000);
    assert.ok(!travada.ok && (travada.esperaSegundos ?? 0) > 0);
    assert.ok((await C.mudarSenha(mestre, "voltei", "outra1", t0 + C.MS_DE_TRAVA + 1)).ok);
});
