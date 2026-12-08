// Testes RÁPIDOS das NOTAS (06/12/2026): quem lê, quem edita, quem exclui, e a limpeza do que vem de fora. Rodar: npm run test:unidade
import { test } from "node:test";
import assert from "node:assert/strict";
import { ALTURA_DESENHO_NOTA, LARGURA_DESENHO_NOTA, MAX_NUMEROS_DESENHO_NOTA, MAX_TRACOS_NOTA } from "../../src/config.ts";
import { FONTE_PADRAO_NOTA, FONTES_DE_NOTA, TIPOS_DE_NOTA, eImagemDeNota, nomeDaNota, notasEmOrdem, idDaImagemEnviada, limparDesenhoDaNota, limparNota, mudarNota, novaNota, podeEditarNota, podeGerenciarNota, podeLerNota, podeUsarTipoDeNota, tituloDaNota } from "../../src/notas.ts";
import { lerPedido } from "../../src/protocolo.ts";

const ana = { usuario: "ana", mestre: false };
const beto = { usuario: "beto", mestre: false };
const mestre = { usuario: "mestre", mestre: true };

test("nota privada: só o dono e o mestre leem; os outros nem leem", () => {
    const nota = novaNota(1, "carta", "ana", "Ana", 0);
    assert.equal(nota.acesso, "privada");
    assert.equal(podeLerNota(nota, ana), true);
    assert.equal(podeLerNota(nota, mestre), true);
    assert.equal(podeLerNota(nota, beto), false);
});

test("acesso: 'leitura' todos leem e só o dono edita; 'edicao' todos editam; gerenciar é só do dono e do mestre", () => {
    const leitura = { ...novaNota(1, "anotacao", "ana", "Ana", 0), acesso: "leitura" as const };
    assert.equal(podeLerNota(leitura, beto), true);
    assert.equal(podeEditarNota(leitura, beto), false);
    const edicao = { ...leitura, acesso: "edicao" as const };
    assert.equal(podeEditarNota(edicao, beto), true);
    assert.equal(podeGerenciarNota(edicao, beto), false);
    assert.equal(podeGerenciarNota(edicao, mestre), true);
    // uma nota do MESTRE (dono null) é de qualquer mestre
    const doMestre = novaNota(2, "pergaminho", null, "", 0);
    assert.equal(podeGerenciarNota(doMestre, mestre), true);
    assert.equal(podeLerNota(doMestre, ana), false);
});

test("mudarNota: confere a permissão; mudar o acesso pede ser dono ou mestre", () => {
    const edicao = { ...novaNota(1, "carta", "ana", "Ana", 0), acesso: "edicao" as const };
    const texto = mudarNota(edicao, { texto: "Olá" }, beto, 5);
    assert.ok(texto.ok);
    assert.equal(texto.nota.texto, "Olá");
    assert.equal(texto.nota.atualizada, 5);
    assert.equal(mudarNota(edicao, { acesso: "privada" }, beto, 5).ok, false, "beto edita, mas não muda o acesso");
    assert.equal(mudarNota(novaNota(2, "carta", "ana", "Ana", 0), { texto: "x" }, beto, 5).ok, false, "privada: beto não edita");
    assert.equal(mudarNota(edicao, { acesso: "privada" }, ana, 5).ok, true);
});

test("limparNota: aceita a nota certa e recusa tipo, acesso ou id inválidos (e descarta campos estranhos)", () => {
    const certa = { ...novaNota(3, "carta", "ana", "Ana", 7), extra: "<script>" };
    const limpa = limparNota(certa);
    assert.ok(limpa);
    assert.equal("extra" in limpa, false);
    assert.equal(limparNota({ ...certa, tipo: "bilhete" }), null);
    assert.equal(limparNota({ ...certa, acesso: "todos" }), null);
    assert.equal(limparNota({ ...certa, id: 0 }), null);
    assert.equal(limparNota({ ...certa, texto: "x".repeat(20001) }), null);
    assert.equal(tituloDaNota(limpa), "", "sem título: vazio (a interface não mostra nada)");
});

test("jogadores INDIVIDUAIS: numa nota privada, o leitor marcado lê (não edita), o editor edita, e só o dono ou o mestre mudam a lista", () => {
    const base = novaNota(4, "carta", null, "", 0); // (do mestre)
    const comAna = mudarNota(base, { pessoas: [{ usuario: "ana", nome: "Ana", nivel: "leitor" }] }, mestre, 1);
    assert.ok(comAna.ok);
    assert.equal(podeLerNota(comAna.nota, ana), true, "a Ana foi marcada: lê");
    assert.equal(podeEditarNota(comAna.nota, ana), false, "leitora não edita");
    assert.equal(podeLerNota(comAna.nota, beto), false, "o Beto não foi marcado");
    const anaEditora = mudarNota(comAna.nota, { pessoas: [{ usuario: "ana", nome: "Ana", nivel: "editor" }] }, mestre, 2);
    assert.ok(anaEditora.ok);
    assert.equal(podeEditarNota(anaEditora.nota, ana), true);
    assert.equal(mudarNota(anaEditora.nota, { pessoas: [] }, ana, 3).ok, false, "a Ana edita o texto, mas não muda quem tem acesso");
    assert.equal(limparNota({ ...anaEditora.nota, pessoas: [{ usuario: "ana", nome: "Ana", nivel: "dono" }] }), null, "nível estranho: recusado");
    assert.deepEqual(limparNota({ ...base, pessoas: undefined })?.pessoas, [], "arquivo antigo, sem a lista: vale lista vazia");
});

test("DESENHO da nota: aceita traços certos (lápis e borracha) e recusa cor, pontos ou tamanho inválidos", () => {
    const certo = [{ cor: "#3a2e1e", espessura: 3, pontos: [0, 0, 10, 20] }, { cor: null, espessura: 40, pontos: [LARGURA_DESENHO_NOTA, ALTURA_DESENHO_NOTA] }];
    assert.deepEqual(limparDesenhoDaNota(certo), certo);
    assert.equal(limparDesenhoDaNota([{ cor: null, espessura: 0, pontos: [1, 1] }]), null, "espessura de 1 a 60");
    assert.equal(limparDesenhoDaNota([{ cor: null, espessura: 61, pontos: [1, 1] }]), null);
    assert.equal(limparDesenhoDaNota([{ cor: null, espessura: 2.5, pontos: [1, 1] }]), null);
    assert.equal(limparDesenhoDaNota([{ cor: "#000000", pontos: [1, 1] }])?.[0].espessura, 3, "sem espessura (traço antigo): a inicial do lápis");
    assert.deepEqual(limparDesenhoDaNota([]), []);
    assert.equal(limparDesenhoDaNota("x"), null);
    assert.equal(limparDesenhoDaNota([{ cor: "red", pontos: [1, 1] }]), null, "cor só em #rrggbb");
    assert.equal(limparDesenhoDaNota([{ cor: "#FFFFFF", pontos: [1, 1] }]), null, "minúsculas (como o <input type=color> manda)");
    assert.equal(limparDesenhoDaNota([{ cor: null, pontos: [1] }]), null, "pontos em pares");
    assert.equal(limparDesenhoDaNota([{ cor: null, pontos: [1.5, 2] }]), null, "só inteiros");
    assert.equal(limparDesenhoDaNota([{ cor: null, pontos: [LARGURA_DESENHO_NOTA + 1, 0] }]), null, "dentro da folha");
    assert.equal(limparDesenhoDaNota([{ cor: null, pontos: [0, -1] }]), null);
    assert.equal(limparDesenhoDaNota(Array.from({ length: MAX_TRACOS_NOTA + 1 }, () => ({ cor: null, pontos: [1, 1] }))), null, "traços demais");
    assert.equal(limparDesenhoDaNota([{ cor: null, pontos: Array.from({ length: MAX_NUMEROS_DESENHO_NOTA + 2 }, () => 1) }]), null, "pontos demais");
    // A nota sem desenho (arquivos antigos) ganha um desenho vazio; mudarNota troca o desenho.
    const antiga = { ...novaNota(1, "anotacao", "ana", "Ana", 1) } as Record<string, unknown>;
    delete antiga.desenho;
    const lida = limparNota(antiga);
    assert.ok(lida);
    assert.deepEqual(lida.desenho, []);
    const feito = mudarNota(lida, { desenho: certo }, { usuario: "ana", mestre: false }, 2);
    assert.ok(feito.ok && feito.nota.desenho.length === 2);
});

test("LETRA da nota (4º e 5º ajustes de 06/12/2026): nasce na Jacquard 24, aceita só as da lista e um arquivo antigo (sem a letra) fica com a padrão", () => {
    const nota = novaNota(7, "carta", "u1", "Ana", 1);
    assert.equal(nota.fonte, "Jacquard 24");
    assert.equal(FONTE_PADRAO_NOTA, "Jacquard 24");
    assert.equal(FONTES_DE_NOTA[0].id, FONTE_PADRAO_NOTA, "a padrão é a 1ª do menu");
    assert.equal(limparNota({ ...nota, fonte: "Creepster" })?.fonte, "Creepster");
    assert.equal(limparNota({ ...nota, fonte: "Comic Sans; } body { display:none" })?.fonte, FONTE_PADRAO_NOTA, "fonte fora da lista vira a padrão");
    const { fonte: _semFonte, ...antiga } = nota;
    assert.equal(limparNota(antiga)?.fonte, FONTE_PADRAO_NOTA, "arquivo de antes da letra");
    const r = mudarNota(nota, { fonte: "Caveat" }, { usuario: "u1", mestre: false }, 2);
    assert.ok(r.ok && r.nota.fonte === "Caveat");
});

test("TAMANHO da letra e PAPEL TIMBRADO (5º ajuste de 06/12/2026): a nota nasce com 18 px; só os tamanhos da lista; o timbrado é um tipo válido e o 1º do menu", () => {
    const nota = novaNota(8, "timbrado", null, "", 1);
    assert.equal(nota.tamanhoFonte, 18);
    assert.equal(limparNota({ ...nota, tamanhoFonte: 24 })?.tamanhoFonte, 24);
    assert.equal(limparNota({ ...nota, tamanhoFonte: 999 })?.tamanhoFonte, 18, "fora da lista vira o padrão");
    assert.equal(limparNota({ ...nota, tipo: "timbrado" })?.tipo, "timbrado");
    assert.equal(TIPOS_DE_NOTA[0].id, "pergaminho", "o 1º do menu é o pergaminho (07/12/2026)");
    assert.equal(tituloDaNota(nota), "");
    const r = mudarNota(nota, { tamanhoFonte: 32 }, { usuario: "x", mestre: true }, 2);
    assert.ok(r.ok && r.nota.tamanhoFonte === 32);
});

test("NOTA DE IMAGEM (08/12/2026): só o mestre cria, passa uma nota para o tipo e escolhe a imagem; só imagens da lista ou ids enviados", () => {
    // o tipo
    assert.equal(podeUsarTipoDeNota("imagem", mestre), true);
    assert.equal(podeUsarTipoDeNota("imagem", ana), false);
    assert.equal(podeUsarTipoDeNota("carta", ana), true);
    assert.ok(TIPOS_DE_NOTA.some((t) => t.id === "imagem"));
    // os valores da imagem
    assert.equal(eImagemDeNota(""), true);
    assert.equal(eImagemDeNota("exemplo:feira"), true);
    assert.equal(eImagemDeNota("exemplo:../../etc/passwd"), false, "exemplo fora da lista");
    assert.equal(eImagemDeNota("enviada:0123456789abcdef"), true);
    assert.equal(eImagemDeNota("enviada:0123456789ABCDEF"), false, "só hexadecimal minúsculo");
    assert.equal(eImagemDeNota("enviada:../x"), false);
    assert.equal(eImagemDeNota("https://exemplo.com/a.png"), false, "nada de endereço de fora");
    assert.equal(idDaImagemEnviada("enviada:0123456789abcdef"), "0123456789abcdef");
    assert.equal(idDaImagemEnviada("exemplo:feira"), null);
    // as regras de mudarNota
    const daAna = { ...novaNota(1, "carta", "ana", "Ana", 0), acesso: "edicao" as const };
    assert.equal(mudarNota(daAna, { tipo: "imagem" }, ana, 1).ok, false, "jogador não passa a nota para imagem");
    assert.equal(mudarNota(daAna, { imagem: "exemplo:feira" }, ana, 1).ok, false, "jogador não escolhe a imagem");
    const feito = mudarNota(daAna, { tipo: "imagem", imagem: "exemplo:castelo" }, mestre, 1);
    assert.ok(feito.ok);
    assert.equal(feito.nota.imagem, "exemplo:castelo");
    // um jogador que EDITA uma nota de imagem muda o texto (a imagem fica)
    const texto = mudarNota(feito.nota, { texto: "Oi" }, beto, 2);
    assert.ok(texto.ok);
    assert.equal(texto.nota.imagem, "exemplo:castelo");
    // arquivo antigo (sem o campo) fica sem imagem; um valor estranho também
    const { imagem: _fora, ...antiga } = novaNota(4, "carta", null, "", 0);
    assert.equal(limparNota(antiga)?.imagem, "");
    assert.equal(limparNota({ ...novaNota(5, "imagem", null, "", 0), imagem: "javascript:alert(1)" })?.imagem, "");
    // o protocolo recusa o pedido com uma imagem inválida
    assert.equal(lerPedido({ tipo: "editar_nota", id: 1, imagem: "exemplo:nada" }), null);
    assert.deepEqual(lerPedido({ tipo: "editar_nota", id: 1, imagem: "exemplo:feira" }), { tipo: "editar_nota", id: 1, imagem: "exemplo:feira" });
});

test("NOME da nota (08/12/2026): a lista mostra o nome ou, sem ele, o título; quem edita a nota muda o nome; arquivo antigo fica sem nome", () => {
    const nota = { ...novaNota(1, "carta", "ana", "Ana", 0), titulo: "Para Thorin", acesso: "edicao" as const };
    assert.equal(nomeDaNota(nota), "Para Thorin");
    const feito = mudarNota(nota, { nome: "Carta da Ladina" }, beto, 1);
    assert.ok(feito.ok);
    assert.equal(nomeDaNota(feito.nota), "Carta da Ladina");
    assert.equal(mudarNota(novaNota(2, "carta", "ana", "Ana", 0), { nome: "x" }, beto, 1).ok, false, "privada: beto não muda o nome");
    const { nome: _fora, ...antiga } = novaNota(3, "carta", null, "", 0);
    assert.equal(limparNota(antiga)?.nome, "");
    assert.equal(lerPedido({ tipo: "editar_nota", id: 1, nome: "x".repeat(81) }), null, "nome comprido demais");
    assert.deepEqual(lerPedido({ tipo: "editar_nota", id: 1, nome: "Cartaz" }), { tipo: "editar_nota", id: 1, nome: "Cartaz" });
});

test("ORDEM da lista (08/12/2026): como uma PILHA, a criada por último em cima; mexer numa nota não a tira do lugar", () => {
    const velha = { ...novaNota(1, "carta", null, "", 0), atualizada: 999 }; // (mudada por último)
    const nova = novaNota(2, "carta", null, "", 5);
    assert.deepEqual(notasEmOrdem([velha, nova]).map((n) => n.id), [2, 1]);
});
