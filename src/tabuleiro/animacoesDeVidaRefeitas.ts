// =====================================================================
// AS ANIMAÇÕES REFEITAS (11/12/2026, pedidos do dono: "fracas", "mais chamativas", "rework"): FOGO, MAGMA, ÁGUA, PRIMAL e SANGRAMENTO
// (dano) e SANGUÍNEA, ESTELAR, PLANTA, FÔLEGO e MÚSICA (cura). As versões antigas saíram dos outros arquivos; `montarEfeitoRefeito` é chamado ANTES das outras listas
// (animacoesDeVida.ts), então um tipo daqui vale no lugar de qualquer outro.
//
// O formato é o de sempre (EfeitoDeVida, animacoesBase.ts): desenho em volta do CENTRO do token (0, 0), `raio` = o raio do token, `t` de 0 a 1.
// =====================================================================

import { Container, Graphics } from "pixi.js";
import { COR_CURA, COR_DANO, MS_ANIMACAO_CURA_LONGA, MS_ANIMACAO_DANO_LONGA, TIPOS_DE_CURA, TIPOS_DE_DANO } from "../config";
import { type EfeitoDeVida, cor, disco, entre, estrela, freiando, lamina, misturar, notaMusical, parado, piscada, sorteio, tremor, vinheta } from "./animacoesBase";
import { chama, gota, nuvem } from "./animacoesDeVidaMais";

// ---------------------------------------------------------------------
// DANO
// ---------------------------------------------------------------------

/** Uma CHAMA de três camadas (vermelho por fora, a cor do fogo no meio, amarelo no miolo), apontando para cima; 1 de altura. */
function chamaGrande(corDoFogo: number): Container {
    const c = new Container();
    const fora = chama(0xd8281a, 0.85);
    const meio = chama(corDoFogo, 0.9);
    meio.scale.set(0.72);
    meio.position.set(0, 0.12);
    const miolo = chama(0xffe060, 0.95);
    miolo.scale.set(0.42);
    miolo.position.set(0, 0.24);
    for (const g of [fora, meio, miolo]) g.blendMode = "add";
    c.addChild(fora, meio, miolo);
    return c;
}

/**
 * FOGO (2ª versão, 11/12/2026, pedido do dono: "mais chamativa"): um CLARÃO de ignição e um anel de fogo; CHAMAS GRANDES de três camadas acendem em toda a borda (as de
 * cima ficam atrás do token e sobem acima dele), chamas menores por cima, brasas sobem; o token fica em BRASA e, no fim, CHAMUSCADO, com fumaça.
 */
function danoDeFogo(raio: number, corDoFogo: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const brasa = disco(raio, 0xff3a00);
    brasa.blendMode = "add";
    const carvao = disco(raio, 0x1a0a04);
    const clarao = new Graphics();
    clarao.blendMode = "add";
    fx.addChild(carvao, brasa, clarao);
    const chamas = Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * Math.PI * 2 + sorteio(-0.1, 0.1);
        const c = chamaGrande(corDoFogo);
        (Math.sin(a) < -0.15 ? atras : fx).addChild(c);
        return { c, x: Math.cos(a) * raio * 0.92, y: Math.sin(a) * raio * 0.92, atraso: sorteio(0.03, 0.18), tamanho: sorteio(0.32, 0.48), fase: sorteio(0, Math.PI * 2) };
    });
    const dentro = Array.from({ length: 8 }, () => {
        const c = chamaGrande(corDoFogo);
        fx.addChild(c);
        const a = sorteio(0, Math.PI * 2);
        const d = sorteio(0, 0.6);
        return { c, x: Math.cos(a) * raio * d, y: Math.sin(a) * raio * d, atraso: sorteio(0.1, 0.3), tamanho: sorteio(0.2, 0.3), fase: sorteio(0, Math.PI * 2) };
    });
    const brasinhas = Array.from({ length: 16 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(0xffb040);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, x: sorteio(-1, 1) * raio, atraso: sorteio(0.15, 0.6), sobe: sorteio(1.3, 2.1), fase: sorteio(0, Math.PI * 2) };
    });
    const fumacas = Array.from({ length: 6 }, () => {
        const g = nuvem(0x3a3434, 0.55);
        fx.addChild(g);
        return { g, x: sorteio(-0.8, 0.8) * raio, atraso: sorteio(0.55, 0.7) };
    });
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.3,
        passo(t) {
            clarao.clear();
            const ig = entre(t, 0, 0.22);
            if (ig < 1) {
                clarao.circle(0, 0, raio).fill({ color: 0xffa040, alpha: 0.5 * (1 - ig) });
                clarao.circle(0, 0, raio * (0.6 + 0.9 * freiando(ig))).stroke({ width: raio * 0.12 * (1 - ig) + 1, color: 0xffc060, alpha: 1 - ig });
            }
            const vivo = (atraso: number): number => entre(t, atraso, atraso + 0.12) * (1 - entre(t, 0.7, 0.92));
            for (const lista of [chamas, dentro]) {
                for (const f of lista) {
                    const v = vivo(f.atraso);
                    f.c.position.set(f.x, f.y);
                    f.c.scale.set(raio * f.tamanho * (0.85 + 0.15 * Math.sin(t * 38 + f.fase)), raio * f.tamanho * 1.9 * v * (0.85 + 0.2 * Math.sin(t * 31 + f.fase)));
                    f.c.alpha = v;
                }
            }
            for (const b of brasinhas) {
                const u = entre(t, b.atraso, b.atraso + 0.35);
                b.g.position.set(b.x + Math.sin(u * 7 + b.fase) * raio * 0.1, raio * 0.6 - u * raio * b.sobe);
                b.g.scale.set(raio * 0.035);
                b.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
            for (const f of fumacas) {
                const u = entre(t, f.atraso, 1);
                f.g.position.set(f.x, -raio * 0.6 - u * raio * 0.9);
                f.g.scale.set(raio * (0.25 + 0.2 * u));
                f.g.alpha = piscada(u) * 0.8;
            }
            brasa.alpha = (0.32 + 0.08 * Math.sin(t * 45)) * piscada(entre(t, 0.03, 0.9));
            carvao.alpha = 0.4 * entre(t, 0.55, 0.8) * (1 - entre(t, 0.9, 1));
        },
        vibracao: tremor(raio, 0.05, 0.8),
        deformacao(t) {
            const calor = 0.03 * Math.sin(t * 40) * (1 - entre(t, 0.7, 1));
            return { sx: 1 + calor, sy: 1 - calor, giro: 0 };
        },
    };
}

/**
 * MAGMA (2ª versão, 11/12/2026, pedido do dono: "melhore"): o CHÃO RACHA embaixo do token, com fendas em brasa; GOTAS DE LAVA saltam das fendas em arco e caem no token;
 * a LAVA SOBE pela metade de baixo do token (com a superfície ondulando e brilhando) e depois ESFRIA numa crosta escura com rachaduras acesas; fumaça sobe.
 */
function danoDeMagma(raio: number, corDoMagma: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const chao = new Graphics().ellipse(0, raio * 0.95, raio * 1.45, raio * 0.36).fill({ color: 0x2a0a02, alpha: 0.85 });
    const fendas = new Graphics();
    fendas.blendMode = "add";
    atras.addChild(chao, fendas);
    // As FENDAS do chão: zigue-zagues que saem do pé do token.
    const caminhos = Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + sorteio(-0.2, 0.2);
        const pontos: number[] = [0, raio * 0.95];
        for (let k = 1; k <= 3; k++) {
            const d = (k / 3) * raio * 1.4;
            pontos.push(Math.cos(a) * d + sorteio(-0.08, 0.08) * raio, raio * 0.95 + Math.sin(a) * d * 0.25 + sorteio(-0.04, 0.04) * raio);
        }
        return pontos;
    });
    const calor = disco(raio, 0xff4010);
    calor.blendMode = "add";
    const lava = new Graphics();
    const crosta = new Graphics();
    fx.addChild(calor, lava, crosta);
    const NIVEL_FINAL = -0.15; // (onde a lava para, em raios: um pouco acima do meio)
    const rachaduras = Array.from({ length: 7 }, () => {
        const x = sorteio(-0.7, 0.7) * raio;
        const y = sorteio(NIVEL_FINAL + 0.25, 0.85) * raio;
        const a = sorteio(0, Math.PI);
        const l = sorteio(0.15, 0.35) * raio;
        return [x - Math.cos(a) * l, y - Math.sin(a) * l, x + sorteio(-0.05, 0.05) * raio, y + sorteio(-0.05, 0.05) * raio, x + Math.cos(a) * l, y + Math.sin(a) * l];
    });
    const gotas = Array.from({ length: 10 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(corDoMagma).circle(0, 0, 0.55).fill(0xffd060);
        fx.addChild(g);
        return { g, x0: sorteio(-1.2, 1.2) * raio, x1: sorteio(-0.6, 0.6) * raio, y1: sorteio(-0.5, 0.4) * raio, alto: sorteio(1.3, 2.0) * raio, atraso: sorteio(0.05, 0.4), tamanho: sorteio(0.07, 0.12) * raio };
    });
    const fumacas = Array.from({ length: 6 }, () => {
        const g = nuvem(0x3a3434, 0.6);
        fx.addChild(g);
        return { g, x: sorteio(-0.8, 0.8) * raio, atraso: sorteio(0.5, 0.65) };
    });
    /** A forma da lava com a superfície na altura `nivel` (px; o fundo é a borda do token): a superfície ondula. */
    const formaDaLava = (nivel: number, t: number): number[] => {
        const w = Math.sqrt(Math.max(0, raio * raio - nivel * nivel));
        const pontos: number[] = [];
        for (let k = 0; k <= 16; k++) {
            const x = -w + (2 * w * k) / 16;
            pontos.push(x, nivel + Math.sin((x / raio) * 6 + t * 20) * raio * 0.04);
        }
        const aR = Math.atan2(nivel, w);
        const aL = Math.PI - aR;
        for (let k = 1; k < 16; k++) {
            const a = aR + ((aL - aR) * k) / 16;
            pontos.push(Math.cos(a) * raio, Math.sin(a) * raio);
        }
        return pontos;
    };
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.6,
        passo(t) {
            const fim = 1 - entre(t, 0.88, 1);
            chao.alpha = entre(t, 0, 0.12) * fim;
            fendas.clear();
            const brilho = entre(t, 0, 0.15) * (1 - entre(t, 0.75, 0.95));
            if (brilho > 0) {
                for (const p of caminhos) {
                    fendas.poly(p, false).stroke({ width: raio * 0.08, color: 0xff6a10, alpha: brilho, join: "round" });
                    fendas.poly(p, false).stroke({ width: raio * 0.03, color: 0xffe08a, alpha: brilho, join: "round" });
                }
            }
            for (const g of gotas) {
                const u = entre(t, g.atraso, g.atraso + 0.3);
                g.g.position.set(g.x0 + (g.x1 - g.x0) * u, raio * 0.95 + (g.y1 - raio * 0.95) * u - g.alto * 4 * u * (1 - u));
                g.g.scale.set(g.tamanho);
                g.g.alpha = u > 0 && u < 1 ? 1 : 0;
            }
            // A LAVA sobe, fica e esfria.
            lava.clear();
            crosta.clear();
            const sobe = freiando(entre(t, 0.25, 0.6));
            if (sobe > 0) {
                const nivel = raio * (1 - (1 - NIVEL_FINAL) * sobe);
                const forma = formaDaLava(nivel, t);
                lava.poly(forma).fill({ color: corDoMagma, alpha: 0.9 * fim });
                const superficie = forma.slice(0, 34);
                lava.poly(superficie, false).stroke({ width: raio * 0.07, color: 0xffd060, alpha: fim, cap: "round" });
                const esfria = entre(t, 0.62, 0.9);
                if (esfria > 0) {
                    crosta.poly(forma).fill({ color: 0x2a1208, alpha: 0.85 * esfria * fim });
                    for (const r of rachaduras) crosta.poly(r, false).stroke({ width: raio * 0.04, color: 0xff7a1a, alpha: esfria * fim, join: "round" });
                }
            }
            calor.alpha = 0.3 * piscada(entre(t, 0.15, 1));
            for (const f of fumacas) {
                const u = entre(t, f.atraso, 1);
                f.g.position.set(f.x, -u * raio * 1.3);
                f.g.scale.set(raio * (0.22 + 0.2 * u));
                f.g.alpha = piscada(u) * 0.8;
            }
        },
        vibracao: tremor(raio, 0.3, 0.7),
        deformacao(t) {
            const peso = piscada(entre(t, 0.3, 0.75));
            return { sx: 1 + 0.04 * peso, sy: 1 - 0.05 * peso, giro: 0 };
        },
    };
}

/**
 * ÁGUA (dano, 2ª versão, 11/12/2026, pedido do dono: "deixe a água maior"): um JATO GROSSO vem da esquerda e bate no token; no impacto, uma COROA de espuma e muitas
 * gotas grandes espirram para trás e para cima; a água cobre o token, que é EMPURRADO e achata; no fim, pinga.
 */
function danoDeAgua(raio: number, corDaAgua: number): EfeitoDeVida {
    const fx = new Container();
    const molhado = disco(raio, corDaAgua);
    const jato = new Graphics();
    const espuma = new Graphics();
    fx.addChild(molhado, jato, espuma);
    const clara = misturar(corDaAgua, 0xffffff, 0.5);
    const IMPACTO = 0.18;
    const PARA = 0.55;
    const impacto = { x: -raio * 0.85, y: 0 };
    const gotas = Array.from({ length: 26 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(Math.random() < 0.3 ? clara : corDaAgua);
        fx.addChild(g);
        return { g, quando: sorteio(IMPACTO, PARA), a: Math.PI + sorteio(-1.4, 1.4), longe: sorteio(0.6, 1.5), tamanho: sorteio(0.05, 0.11) };
    });
    const pingos = Array.from({ length: 6 }, () => {
        const g = gota(corDaAgua); // (ponta para cima: a forma de uma gota caindo)
        fx.addChild(g);
        return { g, x: sorteio(-0.6, 0.6) * raio, atraso: sorteio(0.6, 0.75) };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.3,
        passo(t) {
            jato.clear();
            const cabeca = -raio * 2.9 + (impacto.x + raio * 2.9) * Math.min(1, entre(t, 0, IMPACTO) * 1.0);
            const rabo = -raio * 2.9 + (cabeca + raio * 2.9) * entre(t, PARA, PARA + 0.15);
            if (t < PARA + 0.15 && cabeca > rabo + 2) {
                const w = raio * 0.45 * (1 + 0.08 * Math.sin(t * 50));
                jato.moveTo(rabo, 0).lineTo(cabeca, 0).stroke({ width: w, color: corDaAgua, alpha: 0.9, cap: "round" });
                jato.moveTo(rabo, 0).lineTo(cabeca, 0).stroke({ width: w * 0.35, color: 0xffffff, alpha: 0.55, cap: "round" });
                for (const lado of [-1, 1]) {
                    const pontos: number[] = [];
                    for (let k = 0; k <= 12; k++) {
                        const x = rabo + ((cabeca - rabo) * k) / 12;
                        pontos.push(x, lado * w * 0.3 + Math.sin(x * 0.15 + t * 40) * w * 0.06);
                    }
                    jato.poly(pontos, false).stroke({ width: 1.5, color: clara, alpha: 0.8 });
                }
            }
            espuma.clear();
            const e = entre(t, IMPACTO, PARA + 0.1);
            if (e > 0 && e < 1) {
                const forca = piscada(e);
                espuma.circle(impacto.x, impacto.y, raio * 0.32 * (0.6 + 0.4 * forca)).fill({ color: 0xffffff, alpha: 0.65 * forca });
                for (let k = 0; k < 9; k++) {
                    const a = Math.PI * 0.55 + (k / 8) * Math.PI * 0.9 + Math.sin(t * 30 + k) * 0.1; // (a coroa: para trás e para os lados)
                    const l = raio * (0.35 + 0.25 * Math.sin(t * 25 + k * 2)) * forca;
                    espuma
                        .moveTo(impacto.x + Math.cos(a) * raio * 0.2, impacto.y + Math.sin(a) * raio * 0.2)
                        .lineTo(impacto.x + Math.cos(a) * (raio * 0.2 + l), impacto.y + Math.sin(a) * (raio * 0.2 + l))
                        .stroke({ width: raio * 0.07, color: 0xffffff, alpha: 0.8 * forca, cap: "round" });
                }
            }
            for (const g of gotas) {
                const u = entre(t, g.quando, g.quando + 0.3);
                g.g.position.set(impacto.x + Math.cos(g.a) * raio * g.longe * u, impacto.y + Math.sin(g.a) * raio * g.longe * u + raio * 1.1 * u * u);
                g.g.scale.set(raio * g.tamanho);
                g.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - u * 0.7;
            }
            for (const p of pingos) {
                const u = entre(t, p.atraso, 1);
                p.g.position.set(p.x, raio * (0.85 + 0.9 * u * u));
                p.g.scale.set(raio * 0.1);
                p.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - u;
            }
            molhado.alpha = 0.5 * piscada(entre(t, IMPACTO, 0.95));
        },
        vibracao: tremor(raio, IMPACTO, 1.2),
        deformacao(t) {
            const empurra = piscada(entre(t, IMPACTO - 0.02, PARA + 0.2));
            return { sx: 1 - 0.12 * empurra, sy: 1 + 0.06 * empurra, giro: 0, dx: raio * 0.14 * empurra, dy: 0 };
        },
    };
}

/**
 * PRIMAL (dano, 2ª versão, 11/12/2026, pedido do dono: "mais interessante"): um CÍRCULO DE RUNAS âmbar acende no chão; ESPINHOS DE PEDRA brotam em toda a volta do
 * token (por trás dele, como uma coroa de pedra); TRÊS GARRAS espectrais verdes rasgam o token, como a pata de uma fera; ONDAS de rugido se abrem e folhas voam.
 */
function danoPrimal(raio: number, corPrimal: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const ambar = misturar(corPrimal, 0xffd070, 0.45);
    const verde = 0x6ad84a;
    const runas = new Graphics().circle(0, 0, 1).stroke({ width: 0.04, color: ambar }).circle(0, 0, 0.86).stroke({ width: 0.025, color: verde });
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        runas.moveTo(c * 0.88, s * 0.88).lineTo(c * 0.98, s * 0.98).moveTo(c * 0.93 - s * 0.04, s * 0.93 + c * 0.04).lineTo(c * 0.93 + s * 0.04, s * 0.93 - c * 0.04); // (cruzinhas: as marcas)
    }
    runas.stroke({ width: 0.025, color: ambar });
    runas.blendMode = "add";
    atras.addChild(runas);
    const espinhos = Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + sorteio(-0.12, 0.12);
        const comprimento = raio * sorteio(0.5, 0.75);
        const base = raio * 0.16;
        const g = new Graphics()
            .poly([0, -base, comprimento, 0, 0, base])
            .fill(0x7a6a52)
            .poly([0, -base, comprimento, 0, 0, 0])
            .fill(0x9a8a6a) // (o lado iluminado)
            .poly([0, -base, comprimento, 0, 0, base])
            .stroke({ width: Math.max(1, raio * 0.025), color: 0x2a2218 })
            .moveTo(0, 0)
            .lineTo(comprimento * 0.9, 0)
            .stroke({ width: 1, color: verde, alpha: 0.7 });
        g.position.set(Math.cos(a) * raio * 0.8, Math.sin(a) * raio * 0.8);
        g.rotation = a;
        g.scale.x = 0;
        atras.addChild(g);
        return { g, atraso: 0.12 + i * 0.012 };
    });
    const ondas = new Graphics();
    fx.addChild(ondas);
    const garras = [-1, 0, 1].map((k) => {
        const c = raio * 1.9;
        const g = lamina(c, raio * 0.09, verde);
        const a = -Math.PI / 3;
        g.rotation = a;
        const desvio = k * raio * 0.32;
        g.position.set((-Math.cos(a) * c) / 2 - Math.sin(a) * desvio, (-Math.sin(a) * c) / 2 + Math.cos(a) * desvio);
        g.scale.x = 0;
        g.blendMode = "add";
        fx.addChild(g);
        return { g, atraso: 0.42 + (k + 1) * 0.05 };
    });
    const folhas = Array.from({ length: 10 }, () => {
        const g = new Graphics().ellipse(0, 0, 1, 0.45).fill(Math.random() < 0.5 ? verde : 0x3a9a2a);
        fx.addChild(g);
        return { g, a: sorteio(0, Math.PI * 2), longe: sorteio(1.1, 1.9), giro: sorteio(-8, 8) };
    });
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.5,
        passo(t) {
            const fim = 1 - entre(t, 0.8, 1);
            runas.scale.set(raio * 1.4);
            runas.rotation = t * 1.5;
            runas.alpha = entre(t, 0, 0.15) * fim;
            for (const e of espinhos) {
                const u = freiando(entre(t, e.atraso, e.atraso + 0.16));
                e.g.scale.x = u * (1 - entre(t, 0.75, 0.95));
            }
            for (const g of garras) {
                const u = entre(t, g.atraso, g.atraso + 0.15);
                g.g.scale.x = freiando(u);
                g.g.alpha = u <= 0 ? 0 : 1 - entre(t, g.atraso + 0.15, g.atraso + 0.45);
            }
            ondas.clear();
            for (const inicio of [0.38, 0.5]) {
                const o = entre(t, inicio, inicio + 0.3);
                if (o > 0 && o < 1) ondas.circle(0, 0, raio * (1 + 0.9 * freiando(o))).stroke({ width: raio * 0.08 * (1 - o) + 1, color: ambar, alpha: 1 - o });
            }
            const v = entre(t, 0.45, 0.85);
            for (const f of folhas) {
                f.g.position.set(Math.cos(f.a) * raio * (0.6 + f.longe * freiando(v)), Math.sin(f.a) * raio * (0.6 + f.longe * freiando(v)));
                f.g.scale.set(raio * 0.09);
                f.g.rotation = f.giro * v;
                f.g.alpha = v <= 0 || v >= 1 ? 0 : 1 - v;
            }
        },
        vibracao: tremor(raio, 0.45, 1.3),
        deformacao(t) {
            const golpe = piscada(entre(t, 0.42, 0.7));
            return { sx: 1 - 0.08 * golpe, sy: 1 + 0.1 * golpe, giro: -0.08 * golpe };
        },
    };
}

/**
 * SANGRAMENTO (2ª versão, 11/12/2026, pedido do dono: "está fraca"): TRÊS FERIDAS abrem no token; a cada PULSO (como batidas do coração, três vezes) a borda fica
 * vermelha e o sangue JORRA das feridas em gotas; o sangue escorre, uma POÇA cresce embaixo do token e ele EMPALIDECE.
 */
function danoDeSangramento(raio: number, corDoSangue: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const poca = new Graphics();
    atras.addChild(poca);
    const palidez = disco(raio, 0xe8e0e0);
    const borda = vinheta(raio, corDoSangue);
    const feridas = new Graphics();
    const sangue = new Graphics();
    fx.addChild(palidez, borda, feridas, sangue);
    const escuro = 0x5a0008;
    const PULSOS = [0.1, 0.38, 0.66];
    const cortes = [
        { x: -0.35, y: -0.25, a: -0.5 },
        { x: 0.28, y: 0.02, a: -0.35 },
        { x: -0.05, y: 0.42, a: -0.6 },
    ].map((c) => ({
        ...c,
        x: c.x * raio,
        y: c.y * raio,
        gotas: PULSOS.map(() => Array.from({ length: 6 }, () => ({ abre: sorteio(-0.7, 0.7), longe: sorteio(0.35, 0.8), tamanho: sorteio(0.035, 0.06) }))),
    }));
    const pulso = (t: number): number => Math.max(...PULSOS.map((p) => piscada(entre(t, p, p + 0.14))));
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.6,
        passo(t) {
            const fim = 1 - entre(t, 0.9, 1);
            const p = pulso(t);
            borda.alpha = 0.95 * p;
            palidez.alpha = 0.28 * entre(t, 0.2, 0.9) * fim;
            // As FERIDAS: abrem no começo (uma fenda escura com a borda vermelha).
            feridas.clear();
            const abre = freiando(entre(t, 0, 0.1)) * fim;
            for (const c of cortes) {
                const l = raio * 0.24 * abre;
                const w = raio * 0.05 * abre * (1 + 0.4 * p);
                const cx = Math.cos(c.a);
                const sx = Math.sin(c.a);
                const forma = [c.x - cx * l, c.y - sx * l, c.x - sx * w, c.y + cx * w, c.x + cx * l, c.y + sx * l, c.x + sx * w, c.y - cx * w];
                feridas.poly(forma).fill(escuro).stroke({ width: Math.max(1, raio * 0.02), color: corDoSangue });
            }
            // O SANGUE: jorra a cada pulso (para fora da ferida, caindo) e escorre para baixo.
            sangue.clear();
            cortes.forEach((c) => {
                const normal = c.a - Math.PI / 2; // (para fora da fenda)
                PULSOS.forEach((inicio, k) => {
                    const u = entre(t, inicio, inicio + 0.3);
                    if (u <= 0 || u >= 1) return;
                    for (const g of c.gotas[k]) {
                        const a = normal + g.abre;
                        sangue.circle(c.x + Math.cos(a) * raio * g.longe * u, c.y + Math.sin(a) * raio * g.longe * u + raio * 0.9 * u * u, raio * g.tamanho * (1 - 0.3 * u)).fill({ color: corDoSangue, alpha: 1 - u * 0.6 });
                    }
                });
                const escorre = entre(t, 0.12, 0.85) * raio * 0.55;
                if (escorre > 1) {
                    sangue.moveTo(c.x, c.y).lineTo(c.x + raio * 0.02, c.y + escorre).stroke({ width: raio * 0.045, color: corDoSangue, alpha: 0.9 * fim, cap: "round" });
                    sangue.circle(c.x + raio * 0.02, c.y + escorre, raio * 0.04).fill({ color: corDoSangue, alpha: 0.9 * fim });
                }
            });
            // A POÇA embaixo do token.
            poca.clear();
            const cresce = entre(t, 0.15, 0.9);
            if (cresce > 0) {
                poca.ellipse(raio * 0.1, raio * 0.95, raio * (0.3 + 0.75 * cresce), raio * (0.1 + 0.2 * cresce)).fill({ color: escuro, alpha: 0.85 * fim });
                poca.ellipse(raio * 0.0, raio * 0.9, raio * (0.12 + 0.3 * cresce), raio * 0.05).fill({ color: corDoSangue, alpha: 0.5 * fim });
            }
        },
        vibracao: (t) => raio * 0.035 * pulso(t) * Math.sin(t * 90),
        deformacao(t) {
            const p = 0.05 * pulso(t);
            return { sx: 1 - p, sy: 1 - p, giro: 0 };
        },
    };
}

// ---------------------------------------------------------------------
// CURA
// ---------------------------------------------------------------------

/**
 * SANGUÍNEA (2ª versão, 11/12/2026, pedido do dono: "está fraca"): um CÍRCULO DE SANGUE com um selo acende e gira no chão; CINCO FITAS de sangue sobem em espiral e
 * entram no token; ele PULSA duas vezes em vermelho (como um coração) e as veias acesas se fecham.
 */
function curaSanguinea(raio: number, corDoSangue: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const claro = misturar(corDoSangue, 0xff8080, 0.4);
    const circulo = new Graphics().circle(0, 0, 1).fill({ color: corDoSangue, alpha: 0.18 }).circle(0, 0, 1).stroke({ width: 0.05, color: corDoSangue }).circle(0, 0, 0.82).stroke({ width: 0.025, color: claro });
    const triangulo = [0, 1, 2].flatMap((i) => [Math.cos(-Math.PI / 2 + (i * Math.PI * 2) / 3) * 0.8, Math.sin(-Math.PI / 2 + (i * Math.PI * 2) / 3) * 0.8]);
    circulo.poly(triangulo).stroke({ width: 0.03, color: claro });
    const invertido = triangulo.map((v, i) => (i % 2 === 1 ? -v : v));
    circulo.poly(invertido).stroke({ width: 0.03, color: claro });
    circulo.blendMode = "add";
    atras.addChild(circulo);
    const batimento = disco(raio, corDoSangue);
    batimento.blendMode = "add";
    const fitas = new Graphics();
    const veias = new Graphics();
    veias.blendMode = "add";
    fx.addChild(batimento, fitas, veias);
    const listaDeFitas = Array.from({ length: 5 }, (_, i) => ({ a0: (i / 5) * Math.PI * 2, atraso: i * 0.05 }));
    const ramos = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * Math.PI * 2 + sorteio(-0.2, 0.2);
        const pontos: number[] = [0, 0];
        for (let k = 1; k <= 3; k++) pontos.push(Math.cos(a + sorteio(-0.25, 0.25)) * raio * 0.28 * k, Math.sin(a + sorteio(-0.25, 0.25)) * raio * 0.28 * k);
        return pontos;
    });
    /** O ponto `s` (0 = fora, 1 = no centro) da fita que começa no ângulo `a0`. */
    const naFita = (a0: number, s: number): [number, number] => {
        const a = a0 + s * Math.PI * 2.2;
        const d = raio * 1.45 * Math.pow(1 - s, 0.9);
        return [Math.cos(a) * d, Math.sin(a) * d];
    };
    const batidas = (t: number): number => Math.max(piscada(entre(t, 0.6, 0.7)), piscada(entre(t, 0.74, 0.86)));
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.15,
        passo(t) {
            const fim = 1 - entre(t, 0.85, 1);
            circulo.scale.set(raio * 1.4);
            circulo.rotation = -t * 2;
            circulo.alpha = entre(t, 0, 0.15) * fim;
            fitas.clear();
            for (const f of listaDeFitas) {
                const cabeca = freiando(entre(t, 0.08 + f.atraso, 0.55 + f.atraso));
                const rabo = Math.max(0, cabeca - 0.4) + 0.6 * entre(t, 0.5 + f.atraso, 0.7 + f.atraso);
                if (cabeca <= rabo) continue;
                const n = 14;
                for (let k = 0; k < n; k++) {
                    const s1 = rabo + ((cabeca - rabo) * k) / n;
                    const s2 = rabo + ((cabeca - rabo) * (k + 1)) / n;
                    const [x1, y1] = naFita(f.a0, s1);
                    const [x2, y2] = naFita(f.a0, s2);
                    const largura = raio * 0.11 * (0.3 + 0.7 * (k / n));
                    fitas.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: largura, color: corDoSangue, alpha: 0.95, cap: "round" });
                    if (k > n * 0.6) fitas.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: largura * 0.35, color: claro, alpha: 0.8, cap: "round" });
                }
            }
            const b = batidas(t);
            batimento.alpha = 0.4 * b;
            veias.clear();
            const fecha = 1 - entre(t, 0.7, 0.95);
            const acende = entre(t, 0.55, 0.62) * fecha;
            if (acende > 0) {
                for (const r of ramos) {
                    const corte = Math.max(2, Math.round((r.length / 2) * fecha)) * 2;
                    veias.poly(r.slice(0, corte), false).stroke({ width: raio * 0.04, color: claro, alpha: acende * (0.6 + 0.4 * b), join: "round", cap: "round" });
                }
            }
        },
        vibracao: parado,
        deformacao(t) {
            const p = 0.07 * batidas(t);
            return { sx: 1 + p, sy: 1 + p, giro: 0 };
        },
    };
}

/**
 * ESTELAR (2ª versão, 11/12/2026, pedido do dono: "mais chamativa"): um CÉU escuro se abre em volta do token; as estrelas de uma CONSTELAÇÃO acendem uma a uma e as
 * LINHAS entre elas se desenham; depois as estrelas MERGULHAM no token deixando rastro, e ele acende numa ESTRELA grande de quatro pontas, com um anel e brilhinhos.
 */
function curaEstelar(raio: number, corDaEstrela: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const ceu = new Graphics();
    for (let i = 0; i < 5; i++) ceu.circle(0, 0, raio * (1.95 - i * 0.18)).fill({ color: 0x0a0a2a, alpha: 0.15 });
    for (let i = 0; i < 22; i++) {
        const a = sorteio(0, Math.PI * 2);
        const d = sorteio(1.05, 1.85) * raio;
        ceu.circle(Math.cos(a) * d, Math.sin(a) * d, sorteio(0.6, 1.4)).fill({ color: 0xffffff, alpha: sorteio(0.4, 0.9) });
    }
    atras.addChild(ceu);
    const linhas = new Graphics();
    linhas.blendMode = "add";
    const rastros = new Graphics();
    rastros.blendMode = "add";
    const brilho = disco(raio, corDaEstrela);
    brilho.blendMode = "add";
    const estrelona = estrela(4, 0.16, 0xffffff);
    estrelona.blendMode = "add";
    const anel = new Graphics();
    fx.addChild(linhas, rastros, brilho, anel, estrelona);
    // A CONSTELAÇÃO: sete pontos em volta do token (um desenho fixo, como uma constelação de verdade).
    const pontos = [
        [-1.35, -0.6],
        [-0.85, -1.2],
        [-0.1, -1.4],
        [0.7, -1.15],
        [1.35, -0.45],
        [1.15, 0.55],
        [0.45, 1.3],
    ].map(([x, y], i) => {
        const g = estrela(4, 0.3, i % 2 === 0 ? 0xffffff : misturar(corDaEstrela, 0xffffff, 0.3));
        g.blendMode = "add";
        fx.addChild(g);
        return { g, x: x * raio, y: y * raio, acende: 0.04 + i * 0.045, mergulha: 0.46 + i * 0.025 };
    });
    const brilhinhos = Array.from({ length: 10 }, () => {
        const g = estrela(4, 0.3, 0xffffff);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, a: sorteio(0, Math.PI * 2), d: sorteio(0.6, 1.5), atraso: sorteio(0.72, 0.9) };
    });
    const ESTOURO = 0.72;
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.15,
        passo(t) {
            ceu.alpha = entre(t, 0, 0.15) * (1 - entre(t, 0.8, 1));
            // As LINHAS da constelação: se desenham de uma estrela para a outra e somem quando elas mergulham.
            linhas.clear();
            const desenha = entre(t, 0.12, 0.44) * (pontos.length - 1);
            const somem = 1 - entre(t, 0.44, 0.52);
            for (let i = 0; i < pontos.length - 1 && i < desenha; i++) {
                const a = pontos[i];
                const b = pontos[i + 1];
                const q = Math.min(1, desenha - i);
                linhas.moveTo(a.x, a.y).lineTo(a.x + (b.x - a.x) * q, a.y + (b.y - a.y) * q).stroke({ width: 1.5, color: misturar(corDaEstrela, 0xffffff, 0.5), alpha: 0.75 * somem });
            }
            rastros.clear();
            for (const p of pontos) {
                const u = Math.pow(entre(t, p.mergulha, p.mergulha + 0.18), 2);
                const x = p.x * (1 - u);
                const y = p.y * (1 - u);
                p.g.position.set(x, y);
                p.g.rotation = t * 3;
                const aceso = entre(t, p.acende, p.acende + 0.06);
                p.g.scale.set(raio * 0.16 * aceso * (0.85 + 0.15 * Math.sin(t * 40 + p.x)));
                p.g.alpha = aceso * (u >= 1 ? 0 : 1);
                if (u > 0 && u < 1) rastros.moveTo(p.x * (1 - Math.max(0, u - 0.35)), p.y * (1 - Math.max(0, u - 0.35))).lineTo(x, y).stroke({ width: raio * 0.06, color: 0xffffff, alpha: 0.6, cap: "round" });
            }
            const c = piscada(entre(t, ESTOURO - 0.02, 0.98));
            estrelona.scale.set(raio * 1.5 * c);
            estrelona.rotation = 0.3 + t * 0.5;
            estrelona.alpha = c;
            brilho.alpha = 0.45 * piscada(entre(t, ESTOURO - 0.05, 1));
            anel.clear();
            const o = entre(t, ESTOURO, 1);
            if (o > 0 && o < 1) anel.circle(0, 0, raio * (0.8 + 0.8 * freiando(o))).stroke({ width: 3 * (1 - o) + 1, color: misturar(corDaEstrela, 0xffffff, 0.4), alpha: 1 - o });
            for (const b of brilhinhos) {
                const u = entre(t, b.atraso, b.atraso + 0.12);
                b.g.position.set(Math.cos(b.a + t) * raio * b.d, Math.sin(b.a + t) * raio * b.d);
                b.g.scale.set(raio * 0.12 * piscada(u));
                b.g.alpha = piscada(u);
            }
        },
        vibracao: parado,
        deformacao(t) {
            const p = 0.07 * piscada(entre(t, ESTOURO - 0.04, 1));
            return { sx: 1 + p, sy: 1 + p, giro: 0 };
        },
    };
}

/**
 * PLANTA (2ª versão, 11/12/2026, pedido do dono: "mais chamativa"; a flor do alto saiu a pedido do dono): TREPADEIRAS brotam do chão e sobem pelos lados do token,
 * enrolando na borda, com FOLHAS brotando pelo caminho; um brilho verde cobre o token e pontinhos de luz sobem. No fim, tudo murcha devagar.
 */
function curaDePlanta(raio: number, corDaFolha: number): EfeitoDeVida {
    const fx = new Container();
    const brilho = disco(raio, corDaFolha);
    brilho.blendMode = "add";
    const ramos = new Graphics();
    fx.addChild(brilho, ramos);
    const escuro = 0x1f5a1a;
    // Cada trepadeira sai do PÉ do token e sobe pela borda (para a esquerda ou a direita), num raio um pouco maior que o do token, ondulando.
    const trepadeiras = [
        { lado: -1, r: 1.02, ate: 0.85, atraso: 0 },
        { lado: 1, r: 1.02, ate: 0.85, atraso: 0.05 },
        { lado: -1, r: 1.16, ate: 0.6, atraso: 0.1 },
        { lado: 1, r: 1.16, ate: 0.6, atraso: 0.14 },
    ];
    const ponto = (v: (typeof trepadeiras)[number], s: number): [number, number] => {
        const a = Math.PI / 2 + v.lado * Math.PI * v.ate * s;
        const r = raio * (v.r + 0.06 * Math.sin(s * 14));
        return [Math.cos(a) * r, Math.sin(a) * r];
    };
    const folhas = trepadeiras.flatMap((v, i) =>
        [0.25, 0.45, 0.65, 0.85].map((s, k) => {
            const g = new Graphics().ellipse(0.5, 0, 0.5, 0.22).fill(k % 2 === 0 ? corDaFolha : misturar(corDaFolha, escuro, 0.35)).moveTo(0.05, 0).lineTo(0.9, 0).stroke({ width: 0.04, color: escuro });
            fx.addChild(g);
            return { g, v, s, lado: (k + i) % 2 === 0 ? 1 : -1 };
        }),
    );
    const luzes = Array.from({ length: 12 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(misturar(corDaFolha, 0xffffff, 0.5));
        g.blendMode = "add";
        fx.addChild(g);
        return { g, x: sorteio(-0.9, 0.9) * raio, atraso: sorteio(0.4, 0.75) };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.15,
        passo(t) {
            const murcha = 1 - entre(t, 0.85, 1);
            ramos.clear();
            const cresce = (v: (typeof trepadeiras)[number]): number => freiando(entre(t, 0.05 + v.atraso, 0.5 + v.atraso));
            for (const v of trepadeiras) {
                const ate = cresce(v);
                if (ate <= 0.01) continue;
                const n = 24;
                const pontos: number[] = [];
                for (let k = 0; k <= n; k++) pontos.push(...ponto(v, (ate * k) / n));
                ramos.poly(pontos, false).stroke({ width: raio * 0.1, color: escuro, alpha: murcha, cap: "round", join: "round" });
                ramos.poly(pontos, false).stroke({ width: raio * 0.06, color: corDaFolha, alpha: murcha, cap: "round", join: "round" });
            }
            for (const f of folhas) {
                const ate = cresce(f.v);
                const u = entre(ate, f.s, f.s + 0.15);
                const [x, y] = ponto(f.v, f.s);
                const [x2, y2] = ponto(f.v, Math.min(1, f.s + 0.02));
                f.g.position.set(x, y);
                f.g.rotation = Math.atan2(y2 - y, x2 - x) + f.lado * 1.1 + Math.sin(t * 8 + f.s * 10) * 0.12;
                f.g.scale.set(raio * 0.32 * freiando(u));
                f.g.alpha = murcha;
            }
            brilho.alpha = 0.32 * piscada(entre(t, 0.45, 1));
            for (const l of luzes) {
                const u = entre(t, l.atraso, l.atraso + 0.3);
                l.g.position.set(l.x, raio * 0.7 - u * raio * 1.6);
                l.g.scale.set(raio * 0.04);
                l.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: parado,
        deformacao(t) {
            const p = 0.05 * piscada(entre(t, 0.5, 1));
            return { sx: 1 + p, sy: 1 + p, giro: 0 };
        },
    };
}

/**
 * FÔLEGO (rework, 11/12/2026, pedido do dono: "como se estivesse tirando o suor da testa"): GOTAS DE SUOR na testa do token; uma MÃO entra pela ESQUERDA, passa pela
 * testa até a direita, limpando, e VOLTA pelo mesmo caminho, saindo pela esquerda (o braço é do token: vai e volta do lado de onde veio, pedido do dono); quando a mão
 * para e volta, as gotas que ela juntou seguem VOANDO para a direita (sacudidas); uma brisa fresca passa e o token RESPIRA fundo, aliviado (cresce e volta).
 */
function curaDeFolego(raio: number, corDoAr: number): EfeitoDeVida {
    const fx = new Container();
    const frescor = disco(raio, corDoAr);
    frescor.blendMode = "add";
    const brisa = new Graphics();
    fx.addChild(frescor, brisa);
    const TESTA = -0.62; // (a altura da testa, em raios: acima dos olhos)
    const suor = Array.from({ length: 6 }, (_, i) => {
        const g = gota(0xbfe8ff);
        fx.addChild(g);
        return { g, x: (-0.5 + i * 0.2 + sorteio(-0.04, 0.04)) * raio, y: (TESTA + sorteio(-0.08, 0.12)) * raio, voa: sorteio(-1.1, -0.3), longe: sorteio(0.6, 1.2) };
    });
    // A MÃO (com o antebraço e a manga), apontando para a direita.
    const braco = new Container();
    const contorno = { width: Math.max(1, raio * 0.025), color: 0x5a3a22 };
    const pele = 0xf0c49a;
    braco.addChild(
        new Graphics().roundRect(-raio * 1.3, -raio * 0.15, raio * 0.85, raio * 0.3, raio * 0.08).fill(0x4a6a9a).stroke(contorno), // a manga
        new Graphics().roundRect(-raio * 0.5, -raio * 0.11, raio * 0.55, raio * 0.22, raio * 0.08).fill(pele).stroke(contorno), // o antebraço
        new Graphics()
            .roundRect(0, -raio * 0.15, raio * 0.36, raio * 0.3, raio * 0.1)
            .fill(pele)
            .stroke(contorno) // a palma
            .roundRect(raio * 0.05, -raio * 0.25, raio * 0.18, raio * 0.11, raio * 0.05)
            .fill(pele)
            .stroke(contorno), // o polegar
    );
    fx.addChild(braco);
    const LIMPA_DE = 0.15; // (a mão começa a passar pela testa)
    const VIRA = 0.42; // (a mão chega do outro lado e volta)
    const SAI = 0.68; // (a mão já saiu pela esquerda)
    const X_VIRA = 0.55; // (onde a mão vira, em raios)
    /** Onde está a mão (em x): entra pela esquerda, vai até X_VIRA limpando e volta, saindo pela esquerda. */
    const xDaMao = (t: number): number => {
        if (t < LIMPA_DE) return raio * (-1.6 + 0.6 * freiando(entre(t, 0.05, LIMPA_DE)));
        if (t < VIRA) return raio * (-1.0 + (X_VIRA + 1.0) * freiando(entre(t, LIMPA_DE, VIRA)));
        const u = entre(t, VIRA, SAI);
        return raio * (X_VIRA - (X_VIRA + 2.0) * u * u);
    };
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.15,
        passo(t) {
            const mx = xDaMao(t);
            braco.position.set(mx - raio * 0.2, TESTA * raio - raio * 0.04 + Math.sin(entre(t, LIMPA_DE, SAI) * Math.PI * 2) * raio * 0.04);
            braco.rotation = -0.12;
            braco.alpha = entre(t, 0.05, 0.12) * (1 - entre(t, SAI - 0.08, SAI));
            for (const s of suor) {
                const pego = t >= VIRA || (t >= LIMPA_DE && mx + raio * 0.15 >= s.x); // (a mão já passou por esta gota)
                if (!pego) {
                    s.g.position.set(s.x, s.y + Math.sin(t * 6 + s.x) * raio * 0.01);
                    s.g.scale.set(raio * 0.09 * entre(t, 0, 0.08));
                    s.g.alpha = 1;
                    continue;
                }
                // A gota vai junto da mão até ela virar e então segue VOANDO (para a direita e para cima, caindo), enquanto a mão volta.
                const u = entre(t, VIRA, VIRA + 0.3);
                const ox = t < VIRA ? mx : raio * X_VIRA;
                s.g.position.set(ox + Math.cos(s.voa) * raio * s.longe * u, TESTA * raio + Math.sin(s.voa) * raio * s.longe * u + raio * 1.2 * u * u);
                s.g.scale.set(raio * 0.08);
                s.g.alpha = u >= 1 ? 0 : 1 - u * 0.5;
            }
            // A BRISA fresca e a respiração.
            brisa.clear();
            const b = entre(t, 0.55, 0.95);
            if (b > 0 && b < 1) {
                for (let k = 0; k < 3; k++) {
                    const y = raio * (-0.3 + k * 0.35);
                    const x0 = raio * (-1.5 + 3 * b) - k * raio * 0.3;
                    brisa
                        .moveTo(x0 - raio * 0.7, y)
                        .bezierCurveTo(x0 - raio * 0.3, y - raio * 0.15, x0 - raio * 0.1, y + raio * 0.1, x0, y - raio * 0.05)
                        .arc(x0 - raio * 0.08, y - raio * 0.12, raio * 0.08, Math.PI * 0.4, Math.PI * 2.1)
                        .stroke({ width: 2, color: misturar(corDoAr, 0xffffff, 0.4), alpha: piscada(b) });
                }
            }
            frescor.alpha = 0.25 * piscada(entre(t, 0.5, 1));
        },
        vibracao: parado,
        deformacao(t) {
            const respira = 0.08 * piscada(entre(t, 0.55, 0.95));
            return { sx: 1 + respira * 0.7, sy: 1 + respira, giro: 0 };
        },
    };
}

/**
 * MÚSICA (cura, 2ª versão, 11/12/2026, pedido do dono: "mais intensa"): uma PAUTA (cinco linhas onduladas) gira em volta do token, com NOTAS correndo nela; a cada
 * BATIDA (quatro) uma onda de som se abre e o token PULA; notas coloridas sobem dançando.
 */
function curaDeMusica(raio: number, corDaMusica: number): EfeitoDeVida {
    const fx = new Container();
    const cores = [corDaMusica, 0xff6bd5, 0xffd34a, 0x8f7bff];
    const brilho = disco(raio, corDaMusica);
    brilho.blendMode = "add";
    const pauta = new Graphics();
    const ondas = new Graphics();
    fx.addChild(brilho, ondas, pauta);
    const BATIDAS = [0.2, 0.38, 0.56, 0.74];
    const batida = (t: number): number => Math.max(...BATIDAS.map((b) => piscada(entre(t, b, b + 0.1))));
    const naPauta = Array.from({ length: 7 }, (_, i) => {
        const g = notaMusical(cores[i % cores.length]);
        fx.addChild(g);
        return { g, a: (i / 7) * Math.PI * 2, linha: i % 5 };
    });
    const subindo = Array.from({ length: 12 }, (_, i) => {
        const c = notaMusical(cores[i % cores.length]);
        fx.addChild(c);
        return { c, x: sorteio(-1, 1) * raio, atraso: sorteio(0.15, 0.6), fase: sorteio(0, Math.PI * 2), tamanho: sorteio(0.32, 0.46) };
    });
    /** O raio da linha `k` (0 a 4) da pauta no ângulo `a`, ondulando. */
    const raioDaLinha = (k: number, a: number, t: number): number => raio * (1.18 + k * 0.06 + 0.06 * Math.sin(a * 3 + t * 6));
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.15,
        passo(t) {
            const fim = 1 - entre(t, 0.82, 1);
            const abre = freiando(entre(t, 0, 0.3)); // (a pauta cresce em volta do token)
            const giro = t * 4;
            pauta.clear();
            if (abre > 0) {
                for (let k = 0; k < 5; k++) {
                    const pontos: number[] = [];
                    const n = 48;
                    for (let i = 0; i <= n; i++) {
                        const a = giro + (i / n) * Math.PI * 2 * abre;
                        const r = raioDaLinha(k, a, t);
                        pontos.push(Math.cos(a) * r, Math.sin(a) * r);
                    }
                    pauta.poly(pontos, false).stroke({ width: 1.5, color: 0xffffff, alpha: 0.7 * fim });
                }
            }
            const b = batida(t);
            for (const n of naPauta) {
                const a = n.a + giro * 1.3;
                const r = raioDaLinha(n.linha, a, t);
                n.g.position.set(Math.cos(a) * r, Math.sin(a) * r);
                n.g.scale.set(raio * 0.3 * (1 + 0.3 * b));
                n.g.alpha = entre(t, 0.15, 0.3) * fim;
            }
            ondas.clear();
            for (const inicio of BATIDAS) {
                const o = entre(t, inicio, inicio + 0.3);
                if (o > 0 && o < 1) ondas.circle(0, 0, raio * (1 + 0.8 * freiando(o))).stroke({ width: raio * 0.06 * (1 - o) + 1, color: cores[BATIDAS.indexOf(inicio) % cores.length], alpha: 1 - o });
            }
            for (const s of subindo) {
                const u = entre(t, s.atraso, s.atraso + 0.4);
                s.c.position.set(s.x + Math.sin(u * 8 + s.fase) * raio * 0.15, raio * 0.6 - u * raio * 1.9);
                s.c.rotation = Math.sin(u * 10 + s.fase) * 0.3;
                s.c.scale.set(raio * s.tamanho * (1 + 0.2 * b));
                s.c.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
            brilho.alpha = (0.12 + 0.25 * b) * fim;
        },
        vibracao: parado,
        deformacao(t) {
            const b = batida(t);
            return { sx: 1 - 0.04 * b, sy: 1 + 0.08 * b, giro: 0.05 * Math.sin(t * Math.PI * 8) * (1 - entre(t, 0.8, 1)) };
        },
    };
}

/** Monta a animação de um tipo DESTE arquivo; devolve null se o tipo não for daqui (aí os outros arquivos escolhem). */
export function montarEfeitoRefeito(efeito: "dano" | "cura", tipo: string | null | undefined, raio: number): EfeitoDeVida | null {
    if (efeito === "dano") {
        const c = (id: string): number => cor(TIPOS_DE_DANO, id, COR_DANO);
        switch (tipo) {
            case "fogo":
                return danoDeFogo(raio, c("fogo"));
            case "magma":
                return danoDeMagma(raio, c("magma"));
            case "agua":
                return danoDeAgua(raio, c("agua"));
            case "primal":
                return danoPrimal(raio, c("primal"));
            case "sangramento":
                return danoDeSangramento(raio, c("sangramento"));
        }
        return null;
    }
    const c = (id: string): number => cor(TIPOS_DE_CURA, id, COR_CURA);
    switch (tipo) {
        case "sanguinea":
            return curaSanguinea(raio, c("sanguinea"));
        case "estelar":
            return curaEstelar(raio, c("estelar"));
        case "planta":
            return curaDePlanta(raio, c("planta"));
        case "folego":
            return curaDeFolego(raio, c("folego"));
        case "musica":
            return curaDeMusica(raio, c("musica"));
    }
    return null;
}
