// Testes RÁPIDOS das CONTAS do servidor (nome + senha, sessão, regra do mestre, limite de tentativas). Rodar: npm run test:unidade
// O arquivo de contas vai para uma pasta temporária (DADOS), nunca para a `dados/` do dono.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { join } from "node:path";

const pasta = await mkdtemp(join(process.cwd(), "node_modules", ".contas-teste-"));
process.env.DADOS = pasta;
const C = await import("../../servidor/contas.ts");
const { naFilaDeArquivos } = await import("../../servidor/fila.ts");

const direto = (nome: string, senha: string, criar = false) => ({ nome, senha, criar, direto: true, ip: "127.0.0.1", banido: () => false });
const deFora = (nome: string, senha: string, criar = false, ip = "192.168.0.7", banido = (_: string) => false) => ({ nome, senha, criar, direto: false, ip, banido });
const aguardarGravacao = (): Promise<void> => new Promise((resolver) => naFilaDeArquivos(async () => resolver()));

before(async () => {
    await C.carregarContas();
});
after(async () => {
    await rm(pasta, { recursive: true, force: true });
});

test("antes de existir mestre, jogador de fora NÃO cria conta (não ocupa o lugar dele)", async () => {
    const r = await C.entrarOuCriar(deFora("Intruso", "1234", true));
    assert.equal(r.ok, false);
    assert.equal(C.temMestre(), false);
});

test("a 1ª conta criada no computador do servidor é o MESTRE e já sai com sessão", async () => {
    const r = await C.entrarOuCriar(direto("Marcus", "segredo", true));
    assert.ok(r.ok);
    assert.equal(r.conta.mestre, true);
    assert.equal(r.conta.id, "u_marcus");
    assert.equal(C.contaDaSessao(r.token)?.nome, "Marcus");
    assert.equal(C.temMestre(), true);
});

test("depois do mestre, jogadores de fora criam conta; o nome é único (sem olhar maiúsculas nem acento)", async () => {
    const a = await C.entrarOuCriar(deFora("Ána", "abcd", true));
    assert.ok(a.ok);
    assert.equal(a.conta.mestre, false);
    const b = await C.entrarOuCriar(deFora("ana", "outra", true, "192.168.0.8"));
    assert.equal(b.ok, false);
    assert.deepEqual(C.situacaoDoNome("ANA"), { valido: true, existe: true });
    assert.deepEqual(C.situacaoDoNome("Beto"), { valido: true, existe: false });
});

test("entrar com a senha certa funciona; a errada e o nome inexistente dão a MESMA mensagem", async () => {
    assert.ok((await C.entrarOuCriar(deFora("Ana", "abcd"))).ok);
    const errada = await C.entrarOuCriar(deFora("Ana", "zzzz", false, "10.0.0.1"));
    const inexistente = await C.entrarOuCriar(deFora("Fantasma", "zzzz", false, "10.0.0.2"));
    assert.ok(!errada.ok && !inexistente.ok);
    assert.equal(errada.erro, inexistente.erro);
});

test("o MESTRE só entra pelo computador do servidor, mesmo com a senha certa", async () => {
    const r = await C.entrarOuCriar(deFora("Marcus", "segredo", false, "10.0.0.3"));
    assert.equal(r.ok, false);
    assert.ok((await C.entrarOuCriar(direto("Marcus", "segredo"))).ok);
});

test("nome e senha inválidos são recusados com motivo", async () => {
    assert.equal((await C.entrarOuCriar(direto("", "1234", true))).ok, false);
    assert.equal((await C.entrarOuCriar(direto("x".repeat(31), "1234", true))).ok, false);
    assert.equal((await C.entrarOuCriar(direto("日本語", "1234", true))).ok, false);
    assert.equal((await C.entrarOuCriar(deFora("Carla", "123", true, "10.0.0.4"))).ok, false);
});

test("banido não entra nem cria conta", async () => {
    const r = await C.entrarOuCriar(deFora("Ana", "abcd", false, "10.0.0.5", (id) => id === "u_ana"));
    assert.ok(!r.ok);
    assert.match(r.erro, /banido/);
});

test("5 senhas erradas travam a tentativa, mesmo que a próxima seja a certa", async () => {
    C.esquecerTentativas();
    for (let i = 0; i < 5; i++) await C.entrarOuCriar(deFora("Ana", "errada", false, "10.9.9.9"));
    const r = await C.entrarOuCriar(deFora("Ana", "abcd", false, "10.9.9.9"));
    assert.ok(!r.ok);
    assert.ok((r.esperaSegundos ?? 0) > 0);
    assert.ok((await C.entrarOuCriar(deFora("Ana", "abcd", false, "10.8.8.8"))).ok); // (outra pessoa de fora não é travada)
});

test("a trava passa com o tempo", async () => {
    C.esquecerTentativas();
    const t0 = 1_000_000;
    for (let i = 0; i < 5; i++) await C.entrarOuCriar(deFora("Ana", "errada", false, "10.7.7.7"), t0);
    assert.ok(!(await C.entrarOuCriar(deFora("Ana", "abcd", false, "10.7.7.7"), t0 + 1000)).ok);
    assert.ok((await C.entrarOuCriar(deFora("Ana", "abcd", false, "10.7.7.7"), t0 + C.MS_DE_TRAVA + 1)).ok);
});

test("sair encerra só aquela sessão; redefinir a senha derruba todas e pede senha nova", async () => {
    const um = await C.entrarOuCriar(deFora("Ana", "abcd", false, "10.6.6.1"));
    const dois = await C.entrarOuCriar(deFora("Ana", "abcd", false, "10.6.6.2"));
    assert.ok(um.ok && dois.ok);
    C.encerrarSessao(um.token);
    assert.equal(C.contaDaSessao(um.token), null);
    assert.equal(C.contaDaSessao(dois.token)?.id, "u_ana");

    assert.ok((await C.redefinirSenha("u_ana", "provisoria")).ok);
    assert.equal(C.contaDaSessao(dois.token), null);
    assert.equal((await C.entrarOuCriar(deFora("Ana", "abcd", false, "10.6.6.3"))).ok, false);
    const novo = await C.entrarOuCriar(deFora("Ana", "provisoria", false, "10.6.6.4"));
    assert.ok(novo.ok);
    assert.equal(novo.conta.trocarSenha, true);
    assert.ok((await C.mudarSenha(novo.conta, undefined, "minhanova")).ok); // (depois de redefinida, não pede a antiga)
    assert.equal(novo.conta.trocarSenha, false);
    assert.equal((await C.mudarSenha(novo.conta, "errada", "outranova")).ok, false); // (no uso normal, pede a atual)
    assert.ok((await C.entrarOuCriar(deFora("Ana", "minhanova", false, "10.6.6.5"))).ok);
});

test("apagar a conta libera o nome e derruba a sessão; a do mestre não se apaga", async () => {
    const r = await C.entrarOuCriar(deFora("Dora", "dora1", true, "10.5.5.5"));
    assert.ok(r.ok);
    assert.ok(C.apagarConta("u_dora").ok);
    assert.equal(C.contaDaSessao(r.token), null);
    assert.deepEqual(C.situacaoDoNome("Dora"), { valido: true, existe: false });
    assert.equal(C.apagarConta("u_marcus").ok, false);
});

test("token inventado ou mal formado não vale nada", () => {
    assert.equal(C.contaDaSessao("abc"), null);
    assert.equal(C.contaDaSessao("0".repeat(64)), null);
    assert.equal(C.contaDaSessao(undefined), null);
});

test("o disco guarda só o hash da senha e o hash do token (nunca os originais) e recarrega igual", async () => {
    const r = await C.entrarOuCriar(deFora("Eva", "senhaDaEva", true, "10.4.4.4"));
    assert.ok(r.ok);
    await aguardarGravacao();
    const texto = await readFile(join(pasta, "contas.json"), "utf8");
    assert.ok(!texto.includes("senhaDaEva"));
    assert.ok(!texto.includes(r.token));
    await C.carregarContas();
    assert.equal(C.contaDaSessao(r.token)?.nome, "Eva");
    assert.ok((await C.entrarOuCriar(deFora("Eva", "senhaDaEva", false, "10.4.4.5"))).ok);
    assert.ok(C.listaDeContas()[0]?.mestre); // (o mestre vem primeiro na lista)
});
