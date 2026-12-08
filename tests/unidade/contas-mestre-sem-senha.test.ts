// Testes RÁPIDOS: o MESTRE criado SEM SENHA (08/12/2026, pedido do dono: a senha do mestre é opcional). Arquivo à parte porque precisa de uma mesa VAZIA
// (sem mestre): o node:test roda cada arquivo num processo próprio. As contas vão para uma pasta temporária (DADOS), nunca para a `dados/` do dono.
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";

const pasta = await mkdtemp(join(process.cwd(), "node_modules", ".contas-sem-senha-"));
process.env.DADOS = pasta;
const C = await import("../../servidor/contas.ts");
const { naFilaDeArquivos } = await import("../../servidor/fila.ts");
await C.carregarContas();
after(async () => {
    await new Promise<void>((pronto) => naFilaDeArquivos(async () => pronto())); // (espera as contas terminarem de ser gravadas antes de apagar a pasta)
    await rm(pasta, { recursive: true, force: true });
});

const base = { banido: () => false, online: () => false, senhaDaMesa: "" as string | null };

test("criar o mestre com a senha VAZIA: ele nasce sem senha e entra só com o nome, só pelo computador do servidor", async () => {
    const r = await C.entrar({ ...base, nome: "Marcus", senha: "", direto: true, ip: "127.0.0.1" });
    assert.ok(r.ok);
    assert.equal(r.conta.mestre, true);
    assert.equal(C.temSenha(r.conta), false);
    assert.ok((await C.entrar({ ...base, nome: "marcus", senha: "", direto: true, ip: "127.0.0.1" })).ok);
    assert.ok((await C.entrar({ ...base, nome: "Marcus", senha: "qualquer coisa", direto: true, ip: "127.0.0.1" })).ok); // (sem senha, o que vier no campo não importa)
    const deFora = await C.entrar({ ...base, nome: "Marcus", senha: "", direto: false, ip: "10.0.0.9" });
    assert.ok(!deFora.ok);
    assert.match(deFora.erro, /computador do servidor/);
});
