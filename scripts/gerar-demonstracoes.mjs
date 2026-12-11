// GERA AS DEMONSTRAÇÕES DE DANO E CURA DO README (11/12/2026; pedido do dono: "algumas demonstrações de dano e cura, as animações, no github readme").
// Rodar: com o `npm run dev` LIGADO, `npm run demonstracoes` (de novo sempre que uma das animações da lista mudar). Grava em `docs/imagens/animacoes/`.
//
// Como funciona:
//   1) abre um Chrome sem janela e importa, do Vite, as MESMAS animações do jogo (animacoesDeVida.ts e animacoesDeLancamento.ts);
//   2) monta o palco da página Tags: quem lança (o disco azul) à esquerda e o goblin à direita; o alvo começa MS_ANTECEDENCIA_LANCAMENTO depois, como no jogo;
//   3) desenha cada quadro num tempo FIXO (a cada MS_QUADRO), sem depender do relógio, então o resultado é sempre igual;
//   4) junta os quadros num PNG ANIMADO (APNG: o GitHub e os navegadores o mostram animado; não precisa de ffmpeg nem de outra dependência).
// Para o arquivo ficar pequeno, cada quadro usa uma PALETA de 256 cores (como um GIF) e guarda só o RETÂNGULO que mudou em relação ao anterior.
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const SAIDA = join(RAIZ, "docs/imagens/animacoes");
const VITE = process.env.URL_VITE ?? "http://localhost:5173";
const CHROME = process.env.CHROME ?? "/usr/bin/google-chrome";
const MS_QUADRO = 40; // (25 quadros por segundo)

// [efeito, tipo, nome do arquivo]: os que aparecem no README (mudar aqui E no README juntos).
const LISTA = [
    ["dano", "corte-diagonal", "dano-corte"],
    ["dano", "flecha", "dano-flecha"],
    ["dano", "fogo", "dano-fogo"],
    ["dano", "eletrico", "dano-eletrico"],
    ["dano", "trovejante", "dano-trovejante"],
    ["dano", "gelo", "dano-gelo"],
    ["dano", "raizes", "dano-raizes"],
    ["dano", "espiritual", "dano-espiritual"],
    ["dano", "dreno-de-vida", "dano-dreno"],
    ["cura", "religiosa", "cura-religiosa"],
    ["cura", "terra", "cura-terra"],
    ["cura", "culinaria", "cura-culinaria"],
    ["cura", "pocao", "cura-pocao"],
    ["cura", "musica", "cura-musica"],
    ["cura", "planta", "cura-planta"],
];

mkdirSync(SAIDA, { recursive: true });
const navegador = await chromium.launch({ executablePath: CHROME, headless: true, args: ["--no-sandbox", "--use-gl=angle", "--use-angle=swiftshader"] });
const pagina = await navegador.newPage({ viewport: { width: 400, height: 300 } });
// A página em branco do próprio Vite: assim os módulos do jogo podem ser importados (mesma origem).
await pagina.goto(`${VITE}/@vite/client`);
await pagina.setContent("<body></body>");
await pagina.addScriptTag({
    type: "module",
    content: `
  const fonte = await (await fetch("${VITE}/src/tabuleiro/animacoesDeVida.ts")).text();
  window.PIXI = await import("${VITE}" + fonte.match(/from "(\\/node_modules\\/\\.vite\\/deps\\/pixi[^"]*)"/)[1]); // (o MESMO PixiJS que as animações usam)
  window.ANIM = await import("${VITE}/src/tabuleiro/animacoesDeVida.ts");
  window.LANC = await import("${VITE}/src/tabuleiro/animacoesDeLancamento.ts");
  window.EX = await import("${VITE}/src/exemplos.ts");
  window.CFG = await import("${VITE}/src/config.ts");
  window.pronto = true;`,
});
await pagina.waitForFunction(() => window.pronto, null, { timeout: 30000 });

for (const [efeito, tipo, arquivo] of LISTA) {
    const quadros = await pagina.evaluate(desenharQuadros, [efeito, tipo, MS_QUADRO]);
    const png = montarApng(quadros.map((q) => PNG.sync.read(Buffer.from(q, "base64"))), MS_QUADRO);
    writeFileSync(join(SAIDA, `${arquivo}.png`), png);
    console.log(`${arquivo}.png: ${quadros.length} quadros, ${Math.round(png.length / 1024)} KB`);
}
await navegador.close();

/** (Roda no NAVEGADOR) Desenha todos os quadros de uma animação e devolve cada um como PNG em base64. */
async function desenharQuadros([efeito, tipo, msQuadro]) {
    const { autoDetectRenderer, Assets, Container, Graphics, Sprite } = window.PIXI;
    const { criarEfeitoDeVida, aplicarDeformacao } = window.ANIM;
    const LARGURA = 300, ALTURA = 180, RAIO_LANCADOR = 28, RAIO_ALVO = 42;
    const POS_LANCADOR = { x: 62, y: 100 }, POS_ALVO = { x: 218, y: 100 };
    window.desenhista ??= await autoDetectRenderer({ width: LARGURA, height: ALTURA, backgroundColor: 0x23262e, antialias: true, resolution: 2, preference: "webgl" });
    window.textura ??= await Assets.load(window.EX.IMAGEM_GOBLIN);
    const cena = new Container();
    // Quem lança: o disco azul com dois olhinhos (como na página Tags).
    const lancador = new Container();
    lancador.position.set(POS_LANCADOR.x, POS_LANCADOR.y);
    const r = RAIO_LANCADOR;
    lancador.addChild(new Graphics().circle(0, 0, r).fill(0x3a6ab0).circle(-r * 0.3, -r * 0.1, r * 0.12).fill(0x1a1a24).circle(r * 0.3, -r * 0.1, r * 0.12).fill(0x1a1a24).circle(0, 0, r).stroke({ width: 3, color: 0xffffff }));
    // O alvo: o goblin recortado num círculo, com a borda branca.
    const alvo = new Container();
    alvo.position.set(POS_ALVO.x, POS_ALVO.y);
    const foto = new Sprite(window.textura);
    foto.anchor.set(0.5);
    foto.width = foto.height = RAIO_ALVO * 2;
    const mascara = new Graphics().circle(0, 0, RAIO_ALVO).fill(0xffffff);
    foto.mask = mascara;
    alvo.addChild(new Graphics().circle(0, 0, RAIO_ALVO).fill(0x2a2a34), foto, mascara, new Graphics().circle(0, 0, RAIO_ALVO).stroke({ width: 3, color: 0xffffff }));
    cena.addChild(lancador, alvo);
    const angulo = Math.atan2(POS_ALVO.y - POS_LANCADOR.y, POS_ALVO.x - POS_LANCADOR.x);
    const atores = [
        { raiz: lancador, raio: RAIO_LANCADOR, efeito: window.LANC.criarEfeitoDeLancamento(efeito, tipo, RAIO_LANCADOR, angulo), atraso: 0 },
        { raiz: alvo, raio: RAIO_ALVO, efeito: criarEfeitoDeVida(efeito, tipo, RAIO_ALVO, angulo + Math.PI), atraso: window.CFG.MS_ANTECEDENCIA_LANCAMENTO },
    ];
    for (const a of atores) {
        a.raiz.addChild(a.efeito.fx);
        if (a.efeito.atras) a.raiz.addChildAt(a.efeito.atras, 0);
        a.efeito.passo(0);
    }
    const total = Math.max(...atores.map((a) => a.atraso + a.efeito.duracao)) + 500; // (+ meio segundo parado antes de repetir)
    const saida = [];
    for (let ms = 0; ms <= total; ms += msQuadro) {
        for (const a of atores) {
            const t = Math.max(0, Math.min(1, (ms - a.atraso) / a.efeito.duracao));
            a.efeito.passo(t);
            aplicarDeformacao(a.raiz, a.efeito, t, 1, a.raio);
            if (t >= 1) {
                // (acabou: some o efeito e o token volta ao normal, como no jogo)
                a.efeito.fx.visible = false;
                if (a.efeito.atras) a.efeito.atras.visible = false;
                a.raiz.scale.set(1);
                a.raiz.rotation = 0;
                a.raiz.pivot.set(0, 0);
            }
        }
        window.desenhista.render({ container: cena, clear: true });
        saida.push(window.desenhista.canvas.toDataURL("image/png").split(",")[1]);
    }
    cena.destroy({ children: true });
    return saida;
}

// ------------------------------------------------------------------ APNG

/** Um bloco ("chunk") de PNG: tamanho, tipo, dados e o CRC. */
function bloco(tipo, dados) {
    const nome = Buffer.from(tipo, "ascii");
    const tamanho = Buffer.alloc(4);
    tamanho.writeUInt32BE(dados.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([nome, dados])) >>> 0);
    return Buffer.concat([tamanho, nome, dados, crc]);
}

/** A PALETA de 256 cores de todos os quadros juntos ("median cut": divide sempre a caixa de cores mais espalhada ao meio). */
function paletaDe(imagens) {
    const amostra = [];
    for (const im of imagens) for (let i = 0; i < im.data.length; i += 4 * 7) amostra.push([im.data[i], im.data[i + 1], im.data[i + 2]]); // (um pixel a cada 7 basta)
    const caixas = [amostra];
    while (caixas.length < 256) {
        let melhor = -1, faixa = 0, canal = 0;
        caixas.forEach((c, k) => {
            if (c.length < 2) return;
            for (let ch = 0; ch < 3; ch++) {
                let menor = 255, maior = 0;
                for (const px of c) {
                    if (px[ch] < menor) menor = px[ch];
                    if (px[ch] > maior) maior = px[ch];
                }
                const f = (maior - menor) * Math.sqrt(c.length);
                if (f > faixa) [faixa, melhor, canal] = [f, k, ch];
            }
        });
        if (melhor < 0) break;
        const c = caixas[melhor].sort((x, y) => x[canal] - y[canal]);
        caixas.splice(melhor, 1, c.slice(0, c.length >> 1), c.slice(c.length >> 1));
    }
    return caixas.map((c) => [0, 1, 2].map((ch) => Math.round(c.reduce((s, px) => s + px[ch], 0) / c.length)));
}

/** Junta os quadros num APNG de paleta: o 1º quadro inteiro (IDAT); os outros, só o retângulo que mudou (fdAT), desenhado POR CIMA do anterior. */
function montarApng(imagens, ms) {
    const w = imagens[0].width, h = imagens[0].height;
    const paleta = paletaDe(imagens);
    const memoria = new Map();
    const indice = (r, g, b) => {
        const chave = ((r >> 2) << 12) | ((g >> 2) << 6) | (b >> 2);
        let v = memoria.get(chave);
        if (v === undefined) {
            let menor = Infinity;
            paleta.forEach((c, i) => {
                const d = (c[0] - r) ** 2 * 3 + (c[1] - g) ** 2 * 4 + (c[2] - b) ** 2 * 2; // (o olho nota mais o verde)
                if (d < menor) [menor, v] = [d, i];
            });
            memoria.set(chave, v);
        }
        return v;
    };
    const indices = imagens.map((im) => {
        const a = new Uint8Array(w * h);
        for (let i = 0; i < w * h; i++) a[i] = indice(im.data[i * 4], im.data[i * 4 + 1], im.data[i * 4 + 2]);
        return a;
    });
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(w, 0);
    ihdr.writeUInt32BE(h, 4);
    ihdr[8] = 8; // (8 bits por pixel)
    ihdr[9] = 3; // (cor por paleta)
    const actl = Buffer.alloc(8);
    actl.writeUInt32BE(imagens.length, 0); // (repetições = 0: para sempre)
    const partes = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco("IHDR", ihdr), bloco("PLTE", Buffer.from(paleta.flat())), bloco("acTL", actl)];
    let sequencia = 0;
    indices.forEach((a, n) => {
        let x0 = 0, y0 = 0, x1 = w - 1, y1 = h - 1;
        if (n > 0) {
            const antes = indices[n - 1];
            [x0, y0, x1, y1] = [w, h, -1, -1];
            for (let y = 0; y < h; y++)
                for (let x = 0; x < w; x++)
                    if (a[y * w + x] !== antes[y * w + x]) {
                        if (x < x0) x0 = x;
                        if (x > x1) x1 = x;
                        if (y < y0) y0 = y;
                        if (y > y1) y1 = y;
                    }
            if (x1 < 0) [x0, y0, x1, y1] = [0, 0, 0, 0]; // (nada mudou: um pixel só)
        }
        const lw = x1 - x0 + 1, lh = y1 - y0 + 1;
        const cru = Buffer.alloc((lw + 1) * lh); // (cada linha começa com o filtro 0)
        for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) cru[y * (lw + 1) + 1 + x] = a[(y0 + y) * w + x0 + x];
        const dados = deflateSync(cru, { level: 9 });
        const fctl = Buffer.alloc(26);
        fctl.writeUInt32BE(sequencia++, 0);
        fctl.writeUInt32BE(lw, 4);
        fctl.writeUInt32BE(lh, 8);
        fctl.writeUInt32BE(x0, 12);
        fctl.writeUInt32BE(y0, 16);
        fctl.writeUInt16BE(ms, 20);
        fctl.writeUInt16BE(1000, 22); // (a duração do quadro: ms/1000 s)
        // (bytes 24 e 25 = 0: não apaga nada depois e desenha substituindo o retângulo)
        partes.push(bloco("fcTL", fctl));
        if (n === 0) partes.push(bloco("IDAT", dados));
        else {
            const seq = Buffer.alloc(4);
            seq.writeUInt32BE(sequencia++);
            partes.push(bloco("fdAT", Buffer.concat([seq, dados])));
        }
    });
    partes.push(bloco("IEND", Buffer.alloc(0)));
    return Buffer.concat(partes);
}
