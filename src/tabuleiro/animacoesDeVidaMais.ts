// =====================================================================
// AS ANIMAÇÕES DE VIDA DA 3ª LEVA (11/12/2026, pedido do dono): mais tipos de DANO (virote, bala, pedra, explosivo, doença, sangramento, dreno de vida, cósmico,
// temporal, caos, divino, primal, espiritual, magma, vapor, gelo que CONGELA, vento, água) e de CURA (solar, lunar, estelar, cósmica, terra, arcana, glifo, temporal,
// água, fogo, culinária, descanso, necromântica, sanguínea, espiritual).
//
// Funciona igual às do animacoesDeVida.ts (que chama `montarEfeitoMais` antes da sua própria escolha): cada função devolve um EfeitoDeVida desenhado em volta do
// CENTRO do token (0, 0), com `raio` = o raio do token e `t` de 0 a 1. As peças comuns (entre, piscada, vinheta, disco, tremor...) vêm de animacoesBase.ts.
// =====================================================================

import { Container, Graphics } from "pixi.js";
import { COR_CURA, COR_DANO, FRACAO_CORTE_DANO, LARGURA_CORTE_DANO, MS_ANIMACAO_CURA_LONGA, MS_ANIMACAO_DANO, MS_ANIMACAO_DANO_LONGA, TIPOS_DE_CURA, TIPOS_DE_DANO } from "../config";
import { type EfeitoDeVida, cor, disco, entre, estrela, freiando, misturar, parado, piscada, sorteio, tremor, vinheta } from "./animacoesBase";

// ---------------------------------------------------------------------
// PEÇAS desta leva
// ---------------------------------------------------------------------

/** Uma GOTA (ponta para cima, 1 de altura do bico ao fundo): o tamanho vem da escala. */
export function gota(corDaGota: number): Graphics {
    return new Graphics().moveTo(0, -1).bezierCurveTo(0.65, -0.2, 0.6, 0.55, 0, 0.55).bezierCurveTo(-0.6, 0.55, -0.65, -0.2, 0, -1).fill(corDaGota);
}

/** Uma PEDRA irregular (raio ~1, pontos sorteados), cinza com contorno escuro e um reflexo claro. */
export function pedraIrregular(corDaPedra: number, lados = 8): Graphics {
    // 2ª versão (11/12/2026, pedido do dono: "as pedras não parecem pedras, parecem cocô"). O que faz parecer ROCHA: contorno ANGULOSO (poucos lados, quinas
    // vivas, pontas de tamanhos bem diferentes, um pouco achatado), FACES (a de cima e da esquerda mais clara, a de baixo e da direita mais escura, como a luz
    // vinda de cima), uma rachadura e a cor puxada para o CINZA (o marrom liso e redondo é que lembrava outra coisa).
    const base = misturar(corDaPedra, 0x8c8a86, 0.45);
    const n = Math.max(5, Math.min(7, lados));
    const pontos: number[] = [];
    const giro = sorteio(0, Math.PI * 2);
    for (let i = 0; i < n; i++) {
        const a = giro + ((i + sorteio(-0.25, 0.25)) / n) * Math.PI * 2;
        const r = sorteio(0.62, 1);
        pontos.push(Math.cos(a) * r, Math.sin(a) * r * 0.82);
    }
    const g = new Graphics().poly(pontos).fill(base);
    const [mx, my] = [sorteio(-0.15, 0.1), sorteio(-0.15, 0.05)]; // (o "cume" de onde saem as faces)
    for (let i = 0; i < n; i++) {
        const [x1, y1, x2, y2] = [pontos[i * 2], pontos[i * 2 + 1], pontos[((i + 1) % n) * 2], pontos[((i + 1) % n) * 2 + 1]];
        const luz = -((x1 + x2) / 2) * 0.6 - ((y1 + y2) / 2) * 1.0; // (positivo = virada para cima e para a esquerda)
        g.poly([mx, my, x1, y1, x2, y2]).fill(luz > 0.15 ? misturar(base, 0xffffff, Math.min(0.35, luz * 0.4)) : luz < -0.15 ? misturar(base, 0x000000, Math.min(0.4, -luz * 0.45)) : base);
    }
    const [cx, cy] = [pontos[0] * 0.85, pontos[1] * 0.85];
    return g
        .poly(pontos)
        .stroke({ width: 0.09, color: misturar(base, 0x000000, 0.65), join: "miter" })
        .moveTo(cx, cy)
        .lineTo(cx * 0.45 + 0.08, cy * 0.45 - 0.05)
        .lineTo(cx * 0.15, cy * 0.1 + 0.1)
        .stroke({ width: 0.05, color: misturar(base, 0x000000, 0.55) });
}

/** Um RELÓGIO (raio 1): o mostrador com 12 marcas. Os ponteiros vêm à parte, para girarem. */
export function mostrador(corDoRelogio: number): Graphics {
    const g = new Graphics().circle(0, 0, 1).fill({ color: 0x1a1408, alpha: 0.35 }).circle(0, 0, 1).stroke({ width: 0.06, color: corDoRelogio });
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const dentro = i % 3 === 0 ? 0.75 : 0.85;
        g.moveTo(Math.cos(a) * dentro, Math.sin(a) * dentro).lineTo(Math.cos(a) * 0.95, Math.sin(a) * 0.95);
    }
    return g.stroke({ width: 0.05, color: corDoRelogio });
}
/** Um PONTEIRO de relógio (do centro para cima, de comprimento `c`). */
export function ponteiro(corDoPonteiro: number, c: number, largura: number): Graphics {
    return new Graphics().moveTo(0, 0.1).lineTo(0, -c).stroke({ width: largura, color: corDoPonteiro, cap: "round" });
}

/** Uma CHAMA (ponta para cima, 1 de altura): o tamanho vem da escala. */
export function chama(corDaChama: number, alpha = 1): Graphics {
    return new Graphics().moveTo(0, -1).bezierCurveTo(0.35, -0.5, 0.5, -0.1, 0.4, 0.2).bezierCurveTo(0.3, 0.5, -0.3, 0.5, -0.4, 0.2).bezierCurveTo(-0.5, -0.1, -0.35, -0.5, 0, -1).fill({ color: corDaChama, alpha });
}

/** Partículas que SOBEM (brasas, bolhas, areia...): cada uma sai de um ponto sorteado e sobe ondulando. Devolve o passo para o instante `t`. */
function subindo(fx: Container, quantas: number, desenhar: (i: number) => Graphics, raio: number, de: number, ate: number, altura = 1.4): (t: number) => void {
    const lista = Array.from({ length: quantas }, (_, i) => {
        const g = desenhar(i);
        fx.addChild(g);
        return { g, x: sorteio(-0.85, 0.85) * raio, y: sorteio(0.1, 0.8) * raio, atraso: sorteio(de, ate), fase: sorteio(0, Math.PI * 2) };
    });
    return (t) => {
        for (const p of lista) {
            const u = entre(t, p.atraso, p.atraso + 0.4);
            p.g.position.set(p.x + Math.sin(u * 6 + p.fase) * raio * 0.08, p.y - u * raio * altura);
            p.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
        }
    };
}

// ---------------------------------------------------------------------
// DANO
// ---------------------------------------------------------------------

/** VIROTE: um virote de besta (curto, grosso, ponta quadrada e penas) vem da DIREITA, crava no token e fica; o token dá um tranco para a esquerda. */
function danoDeVirote(raio: number, corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda);
    const virote = new Graphics()
        .rect(0, -raio * 0.05, raio * 1.0, raio * 0.1)
        .fill(0x6a4424) // (a haste: grossa e curta)
        .poly([0, -raio * 0.12, -raio * 0.28, 0, 0, raio * 0.12])
        .fill(0x9aa0aa)
        .stroke({ width: 1, color: 0x50545c }) // (a ponta)
        .poly([raio * 0.78, -raio * 0.05, raio * 1.0, -raio * 0.2, raio * 1.0, -raio * 0.05])
        .fill(0xd8d0c0)
        .poly([raio * 0.78, raio * 0.05, raio * 1.0, raio * 0.2, raio * 1.0, raio * 0.05])
        .fill(0xd8d0c0); // (as penas)
    fx.addChild(borda, virote);
    const BATE = 0.1;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            virote.x = raio * 2.6 - raio * 2.55 * Math.pow(entre(t, 0, BATE), 2); // (a ponta para perto do centro e o virote fica cravado)
            virote.alpha = 1 - entre(t, 0.7, 0.9);
            borda.alpha = t < BATE ? 0 : 0.95 * piscada(entre(t, BATE, 0.9));
        },
        vibracao: (t) => -raio * 0.2 * piscada(entre(t, BATE, 0.5)) + tremor(raio, BATE, 0.8)(t),
        deformacao(t) {
            const golpe = piscada(entre(t, BATE - 0.02, 0.3));
            return { sx: 1 - 0.12 * golpe, sy: 1 + 0.04 * golpe, giro: -0.06 * golpe };
        },
    };
}

/** BALA: um CLARÃO de disparo longe à esquerda, um RISCO rápido até o token e FAÍSCAS no impacto, com um pouco de poeira; tremor seco. */
function danoDeBala(raio: number, corDoDisparo: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, COR_DANO);
    const clarao = estrela(6, 0.35, corDoDisparo);
    clarao.blendMode = "add";
    clarao.position.set(-raio * 2, 0);
    const risco = new Graphics();
    const faiscas = new Graphics();
    faiscas.blendMode = "add";
    fx.addChild(borda, clarao, risco, faiscas);
    const direcoes = Array.from({ length: 10 }, () => ({ a: sorteio(-Math.PI * 0.8, Math.PI * 0.8) + Math.PI, v: sorteio(0.5, 1) })); // (as faíscas voltam para o lado do tiro)
    const poeira = Array.from({ length: 5 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(0xb0a898);
        fx.addChild(g);
        return { g, a: sorteio(0, Math.PI * 2) };
    });
    const BATE = 0.08;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            clarao.scale.set(raio * 0.3 * piscada(entre(t, 0, 0.1)));
            clarao.alpha = 1 - entre(t, 0.05, 0.12);
            risco.clear();
            const u = entre(t, 0, BATE);
            if (t < BATE + 0.05) risco.moveTo(-raio * 2 + raio * 2 * Math.max(0, u - 0.4), 0).lineTo(-raio * 2 + raio * 2 * u, 0).stroke({ width: 2.5, color: 0xfff0c0, alpha: 1 - entre(t, BATE, BATE + 0.05) });
            faiscas.clear();
            const v = entre(t, BATE, 0.4);
            if (v > 0 && v < 1) {
                for (const d of direcoes) {
                    const r0 = raio * 0.1 + raio * 0.7 * d.v * freiando(v);
                    faiscas.moveTo(Math.cos(d.a) * r0, Math.sin(d.a) * r0).lineTo(Math.cos(d.a) * (r0 + raio * 0.15), Math.sin(d.a) * (r0 + raio * 0.15)).stroke({ width: 2, color: 0xffe08a, alpha: 1 - v });
                }
            }
            for (const p of poeira) {
                const w = entre(t, BATE, 0.8);
                p.g.position.set(Math.cos(p.a) * raio * 0.3 * w, Math.sin(p.a) * raio * 0.3 * w);
                p.g.scale.set(raio * (0.08 + 0.12 * w));
                p.g.alpha = w <= 0 ? 0 : 0.5 * (1 - w);
            }
            borda.alpha = t < BATE ? 0 : 0.9 * piscada(entre(t, BATE, 0.8));
        },
        vibracao: tremor(raio, BATE, 0.9),
        deformacao(t) {
            const golpe = piscada(entre(t, BATE - 0.02, 0.22));
            return { sx: 1 - 0.07 * golpe, sy: 1 + 0.02 * golpe, giro: 0.04 * golpe };
        },
    };
}

/** PEDRA: uma pedra vem em ARCO do alto à esquerda, girando, bate no token e se QUEBRA em pedaços que caem; o token achata e volta. */
function danoDePedra(raio: number, corDaPedra: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, COR_DANO);
    const pedra = pedraIrregular(corDaPedra);
    fx.addChild(borda, pedra);
    const cacos = Array.from({ length: 7 }, (_, i) => {
        const g = pedraIrregular(corDaPedra, 5);
        fx.addChild(g);
        const a = -Math.PI / 2 + (i - 3) * 0.45;
        return { g, vx: Math.cos(a) * sorteio(0.6, 1.1), vy: Math.sin(a) * sorteio(0.6, 1.0), giro: sorteio(-6, 6), tamanho: sorteio(0.08, 0.14) * raio };
    });
    const BATE = 0.28;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.1,
        passo(t) {
            const u = entre(t, 0, BATE); // (o arco: x anda reto, y é uma parábola)
            pedra.position.set(-raio * 1.8 * (1 - u), -raio * 0.3 - raio * 1.6 * (1 - u) - raio * 1.2 * u * (1 - u)); // (sobe um pouco no meio do caminho e desce)
            pedra.rotation = u * 5;
            pedra.scale.set(raio * 0.32);
            pedra.alpha = t < BATE ? 1 : 0;
            const v = entre(t, BATE, 0.85);
            for (const c of cacos) {
                c.g.position.set(c.vx * raio * 1.2 * v, -raio * 0.3 + c.vy * raio * 1.2 * v + raio * 2.2 * v * v); // (a gravidade puxa para baixo)
                c.g.rotation = c.giro * v;
                c.g.scale.set(c.tamanho);
                c.g.alpha = t < BATE ? 0 : 1 - entre(t, 0.65, 0.85);
            }
            borda.alpha = t < BATE ? 0 : 0.95 * piscada(entre(t, BATE, 0.9));
        },
        vibracao: tremor(raio, BATE, 1.1),
        deformacao(t) {
            const golpe = piscada(entre(t, BATE - 0.02, 0.5));
            return { sx: 1 + 0.1 * golpe, sy: 1 - 0.18 * golpe, giro: 0 };
        },
    };
}

/** Uma ESTRELA DE IMPACTO (como nos quadrinhos): a aura na cor do dano por fora e o miolo branco; raio 1, o tamanho vem da escala. */
export function estrelaDeImpacto(corDaAura: number): Container {
    const c = new Container();
    const aura = estrela(10, 0.55, corDaAura);
    aura.alpha = 0.7;
    const miolo = estrela(10, 0.5, 0xffffff);
    miolo.scale.set(0.62);
    miolo.rotation = 0.15;
    c.addChild(aura, miolo);
    return c;
}

/**
 * SOCO (2ª versão, 11/12/2026, pedido do dono: "parecer um cruzado, mais curto; as 3 linhas pareciam um laser; parecida com o chute"): um GANCHO. Um arco curto e
 * grosso (o caminho do punho) vem da ESQUERDA, curva para dentro e termina no meio do token, onde estoura a estrela de impacto; o token gira para o lado do soco.
 */
function danoDeSoco(raio: number, corDaBorda: number): EfeitoDeVida {
    // (um quarto de círculo com o centro embaixo à esquerda: começa fora do token, à esquerda, e sobe curvando como um "C" até o meio)
    return danoDeArco(raio, corDaBorda, { cx: -0.25, cy: 0.7, rho: 0.9, a0: Math.PI * 1.02, a1: Math.PI * 1.5, largura: 1.5, giro: 0.16 });
}

/**
 * CHUTE (11/12/2026, pedido do dono: "parecido com os cortes"): um ARCO (o rastro curvo do pé, com a aura vermelha e o miolo branco da lâmina do corte, afinando nas
 * pontas) varre o token de BAIXO para CIMA, curvando pela esquerda; na ponta do arco estoura uma ESTRELA DE IMPACTO e o token é jogado de lado (gira um pouco) e treme.
 */
function danoDeChute(raio: number, corDaBorda: number): EfeitoDeVida {
    // (o centro do arco fica embaixo à direita: o arco começa embaixo à esquerda do token e termina dentro dele, em cima à direita)
    return danoDeArco(raio, corDaBorda, { cx: 0.9, cy: 0.9, rho: 1.5, a0: Math.PI * 0.95, a1: Math.PI * 1.42, largura: 1, giro: 0.14 });
}

/**
 * Um GOLPE EM ARCO (o chute e o soco): um pedaço de círculo de centro (`cx`, `cy`) e raio `rho` (em raios do token), de `a0` até `a1`, que CORRE como a lâmina do corte
 * (aura na cor do dano, miolo branco, afinando nas pontas; `largura` = vezes a largura do corte); na ponta, a ESTRELA DE IMPACTO; o token gira `giro` e treme.
 */
function danoDeArco(raio: number, corDaBorda: number, forma: { cx: number; cy: number; rho: number; a0: number; a1: number; largura: number; giro: number }): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda);
    const arco = new Graphics();
    const impacto = estrelaDeImpacto(corDaBorda);
    fx.addChild(borda, arco, impacto);
    const cx = raio * forma.cx;
    const cy = raio * forma.cy;
    const rho = raio * forma.rho;
    impacto.position.set(cx + Math.cos(forma.a1) * rho, cy + Math.sin(forma.a1) * rho);
    const w = raio * LARGURA_CORTE_DANO * forma.largura;
    /** O arco de a0 até `ate`, com a largura `largura` no meio (afina nas duas pontas, mais grosso perto da frente, como a lâmina). */
    const desenhar = (ate: number, largura: number, corDoArco: number, alpha: number): void => {
        const fora: number[] = [];
        const dentro: number[] = [];
        const n = 22;
        for (let k = 0; k <= n; k++) {
            const s = k / n;
            const a = forma.a0 + (ate - forma.a0) * s;
            const l = largura * Math.sin(Math.PI * Math.pow(s, 1.6));
            fora.push(cx + Math.cos(a) * (rho + l), cy + Math.sin(a) * (rho + l));
            dentro.unshift(cx + Math.cos(a) * (rho - l * 0.6), cy + Math.sin(a) * (rho - l * 0.6));
        }
        arco.poly([...fora, ...dentro]).fill({ color: corDoArco, alpha });
    };
    const FRACAO = FRACAO_CORTE_DANO;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO * 1.2,
        passo(t) {
            arco.clear();
            const corre = freiando(entre(t, 0, FRACAO)); // o arco "corre" como a lâmina do corte...
            const alpha = t <= FRACAO ? 1 : 1 - entre(t, FRACAO, 1); // ...e depois some
            if (corre > 0.02 && alpha > 0) {
                const ate = forma.a0 + (forma.a1 - forma.a0) * corre;
                arco.alpha = alpha;
                desenhar(ate, w * 2.2, corDaBorda, 0.55);
                desenhar(ate, w, 0xffffff, 1);
            }
            const u = entre(t, FRACAO * 0.85, FRACAO * 0.85 + 0.4);
            impacto.scale.set(raio * 0.5 * (0.4 + 0.6 * freiando(u)));
            impacto.alpha = u <= 0 ? 0 : 1 - entre(u, 0.35, 1);
            borda.alpha = 0.95 * piscada(entre(t, FRACAO * 0.6, 1));
        },
        vibracao: tremor(raio, FRACAO * 0.8),
        deformacao(t) {
            const golpe = piscada(entre(t, FRACAO * 0.7, FRACAO + 0.4));
            return { sx: 1 - 0.06 * golpe, sy: 1 + 0.04 * golpe, giro: forma.giro * golpe };
        },
    };
}

/** EXPLOSIVO: um CLARÃO branco, a BOLA DE FOGO que cresce (amarelo no meio, vermelho fora), a ONDA DE CHOQUE, estilhaços voando e fumaça subindo; tremor forte. */
function danoExplosivo(raio: number, corDoFogo: number): EfeitoDeVida {
    const fx = new Container();
    const clarao = disco(raio * 1.4, 0xffffff);
    clarao.blendMode = "add";
    const bola = new Graphics().circle(0, 0, 1).fill({ color: 0xc02010, alpha: 0.85 }).circle(0, 0, 0.75).fill(corDoFogo).circle(0, 0, 0.45).fill(0xffe070);
    bola.blendMode = "add";
    const onda = new Graphics();
    const estilhacos = new Graphics();
    fx.addChild(clarao, bola, onda, estilhacos);
    const direcoes = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * Math.PI * 2 + sorteio(-0.2, 0.2), v: sorteio(0.7, 1.2) }));
    const fumacas = Array.from({ length: 9 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(0x4a4440);
        fx.addChild(g);
        return { g, x: sorteio(-0.7, 0.7) * raio, tamanho: sorteio(0.25, 0.4) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.3,
        passo(t) {
            clarao.alpha = 0.9 * (1 - entre(t, 0, 0.12));
            const b = freiando(entre(t, 0, 0.35));
            bola.scale.set(raio * (0.3 + 1.1 * b));
            bola.alpha = 1 - entre(t, 0.3, 0.6);
            onda.clear();
            const w = entre(t, 0.02, 0.45);
            if (w > 0 && w < 1) onda.circle(0, 0, raio * (0.5 + 1.8 * freiando(w))).stroke({ width: raio * 0.12 * (1 - w) + 1, color: 0xfff0d0, alpha: 0.7 * (1 - w) });
            estilhacos.clear();
            const e = entre(t, 0.03, 0.55);
            if (e > 0 && e < 1) {
                for (const d of direcoes) {
                    const r0 = raio * (0.4 + 1.5 * d.v * freiando(e));
                    estilhacos.moveTo(Math.cos(d.a) * r0, Math.sin(d.a) * r0).lineTo(Math.cos(d.a) * (r0 + raio * 0.2), Math.sin(d.a) * (r0 + raio * 0.2)).stroke({ width: 2.5, color: 0xffb040, alpha: 1 - e });
                }
            }
            for (const f of fumacas) {
                const u = entre(t, 0.3, 1);
                f.g.position.set(f.x * (1 + u * 0.5), -u * raio * 1.2);
                f.g.scale.set(f.tamanho * (0.6 + 0.8 * u));
                f.g.alpha = u <= 0 ? 0 : 0.6 * (1 - u);
            }
        },
        vibracao: tremor(raio, 0.02, 1.7),
        deformacao(t) {
            const golpe = piscada(entre(t, 0, 0.35));
            return { sx: 1 + 0.12 * golpe, sy: 1 - 0.14 * golpe, giro: 0 };
        },
    };
}

/** DOENÇA: o token fica ESVERDEADO, BOLHAS doentias aparecem nele, incham e estouram, vapores verdes sobem e ele BALANÇA, enjoado. */
function danoDeDoenca(raio: number, corDaDoenca: number): EfeitoDeVida {
    const fx = new Container();
    const tinta = disco(raio, 0x5a7a14);
    const vapores = new Graphics();
    fx.addChild(tinta, vapores);
    const bolhas = Array.from({ length: 11 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(corDaDoenca).circle(0, 0, 1).stroke({ width: 0.2, color: 0x4a5a10 }).circle(-0.3, -0.3, 0.25).fill({ color: 0xffffff, alpha: 0.5 });
        fx.addChild(g);
        const a = sorteio(0, Math.PI * 2);
        const d = Math.sqrt(Math.random()) * 0.78;
        return { g, x: Math.cos(a) * d * raio, y: Math.sin(a) * d * raio, atraso: sorteio(0.05, 0.5), tamanho: sorteio(0.06, 0.11) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.4,
        passo(t) {
            tinta.alpha = 0.4 * piscada(entre(t, 0, 1));
            for (const b of bolhas) {
                const u = entre(t, b.atraso, b.atraso + 0.35);
                b.g.position.set(b.x, b.y);
                b.g.scale.set(b.tamanho * (0.3 + u * 0.9));
                b.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - entre(u, 0.85, 1); // (estoura no fim)
            }
            vapores.clear();
            for (let i = 0; i < 3; i++) {
                const pontos: number[] = [];
                const x0 = (i - 1) * raio * 0.45;
                for (let k = 0; k <= 8; k++) pontos.push(x0 + Math.sin(k * 0.9 + t * 12 + i) * raio * 0.1, -raio * 0.6 - k * raio * 0.11);
                vapores.poly(pontos, false).stroke({ width: 3, color: corDaDoenca, alpha: 0.6 * piscada(entre(t, 0.1 + i * 0.08, 0.9)), cap: "round" });
            }
        },
        vibracao: parado,
        deformacao(t) {
            const enjoo = piscada(entre(t, 0, 1));
            return { sx: 1 + 0.03 * Math.sin(t * 14) * enjoo, sy: 1 - 0.03 * Math.sin(t * 14) * enjoo, giro: 0.07 * Math.sin(t * 9) * enjoo };
        },
    };
}

/** DRENO DE VIDA: fios de vida (bolinhas rosadas com rastro) são PUXADOS para fora do token, em curva, para o alto à direita; o token escurece e encolhe. */
function danoDrenoDeVida(raio: number, corDaVida: number): EfeitoDeVida {
    const fx = new Container();
    const escuro = disco(raio, 0x1a0010);
    const rastros = new Graphics();
    rastros.blendMode = "add";
    fx.addChild(escuro, rastros);
    const fios = Array.from({ length: 12 }, () => {
        const a = sorteio(0, Math.PI * 2);
        const d = Math.sqrt(Math.random()) * 0.7;
        return { x: Math.cos(a) * d * raio, y: Math.sin(a) * d * raio, atraso: sorteio(0, 0.45), curva: sorteio(-0.8, 0.8) };
    });
    const destino = { x: raio * 1.9, y: -raio * 1.9 };
    const posicao = (f: (typeof fios)[number], u: number): { x: number; y: number } => {
        const meioX = (f.x + destino.x) / 2 + f.curva * raio;
        const meioY = (f.y + destino.y) / 2 + f.curva * raio * 0.5;
        const v = 1 - u;
        return { x: v * v * f.x + 2 * v * u * meioX + u * u * destino.x, y: v * v * f.y + 2 * v * u * meioY + u * u * destino.y };
    };
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.4,
        passo(t) {
            escuro.alpha = 0.45 * piscada(entre(t, 0, 1));
            rastros.clear();
            for (const f of fios) {
                const u = entre(t, f.atraso, f.atraso + 0.45);
                if (u <= 0 || u >= 1) continue;
                const p = posicao(f, u);
                const q = posicao(f, Math.max(0, u - 0.15));
                rastros.moveTo(q.x, q.y).lineTo(p.x, p.y).stroke({ width: raio * 0.06, color: corDaVida, alpha: 0.6 * (1 - u), cap: "round" });
                rastros.circle(p.x, p.y, raio * 0.06).fill({ color: 0xffd0e0, alpha: 1 - u });
            }
        },
        vibracao: tremor(raio, 0.05, 0.4),
        deformacao(t) {
            const seca = piscada(entre(t, 0.1, 1));
            return { sx: 1 - 0.08 * seca, sy: 1 - 0.08 * seca, giro: 0 };
        },
    };
}

/** CÓSMICO: um CÉU ESTRELADO (azul-escuro, nebulosa e estrelas piscando) cresce sobre o token, gira e IMPLODE num clarão, soltando um anel. */
function danoCosmico(raio: number, corCosmica: number): EfeitoDeVida {
    const fx = new Container();
    const ceu = new Container();
    const fundo = new Graphics().circle(0, 0, 1).fill({ color: 0x0a0a2a, alpha: 0.85 });
    const nebulosa = new Graphics();
    for (let i = 0; i < 7; i++) nebulosa.circle(sorteio(-0.5, 0.5), sorteio(-0.5, 0.5), sorteio(0.25, 0.45)).fill({ color: [corCosmica, 0xff5ad0, 0x5ad0ff][i % 3], alpha: 0.18 });
    nebulosa.blendMode = "add";
    ceu.addChild(fundo, nebulosa);
    const estrelas = Array.from({ length: 22 }, () => {
        const g = new Graphics().circle(0, 0, 0.025).fill(0xffffff);
        const a = sorteio(0, Math.PI * 2);
        const d = Math.sqrt(Math.random()) * 0.9;
        g.position.set(Math.cos(a) * d, Math.sin(a) * d);
        ceu.addChild(g);
        return { g, fase: sorteio(0, Math.PI * 2) };
    });
    const clarao = disco(raio, 0xffffff);
    clarao.blendMode = "add";
    const anel = new Graphics();
    fx.addChild(ceu, clarao, anel);
    const IMPLODE = 0.6;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.4,
        passo(t) {
            const cresce = freiando(entre(t, 0, 0.35));
            const fecha = entre(t, IMPLODE, IMPLODE + 0.12);
            ceu.scale.set(raio * cresce * (1 - fecha));
            ceu.rotation = t * 2.5;
            ceu.alpha = t < IMPLODE + 0.12 ? 1 : 0;
            for (const e of estrelas) e.g.alpha = 0.5 + 0.5 * Math.sin(t * 30 + e.fase);
            clarao.alpha = 0.8 * piscada(entre(t, IMPLODE + 0.08, IMPLODE + 0.3));
            anel.clear();
            const w = entre(t, IMPLODE + 0.1, 1);
            if (w > 0 && w < 1) anel.circle(0, 0, raio * (0.3 + 1.5 * freiando(w))).stroke({ width: 3 * (1 - w) + 1, color: corCosmica, alpha: 1 - w });
        },
        vibracao: tremor(raio, IMPLODE + 0.1, 1.2),
        deformacao(t) {
            const puxa = piscada(entre(t, IMPLODE - 0.05, IMPLODE + 0.2));
            return { sx: 1 - 0.1 * puxa, sy: 1 - 0.1 * puxa, giro: 0 };
        },
    };
}

/** TEMPORAL (dano): um RELÓGIO aparece sobre o token, os ponteiros DISPARAM para a frente, ecos do contorno ficam para trás e o token ENGASGA aos solavancos. */
function danoTemporal(raio: number, corDoTempo: number): EfeitoDeVida {
    const fx = new Container();
    const ecos = new Graphics();
    const relogio = new Container();
    const face = mostrador(corDoTempo);
    const horas = ponteiro(corDoTempo, 0.5, 0.09);
    const minutos = ponteiro(0xfff0c0, 0.8, 0.05);
    relogio.addChild(face, horas, minutos);
    fx.addChild(ecos, relogio);
    /** Um "solavanco" que muda de repente a cada pedaço do tempo (para o token parecer engasgar). */
    const solavanco = (t: number): number => Math.sin(Math.floor(t * 14) * 12.9898) * 0.5 + Math.sin(Math.floor(t * 14) * 78.233) * 0.5;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.4,
        passo(t) {
            relogio.scale.set(raio * 0.85 * freiando(entre(t, 0, 0.2)));
            relogio.alpha = 1 - entre(t, 0.75, 0.95);
            const gira = Math.pow(entre(t, 0.1, 0.8), 2) * Math.PI * 2 * 6; // (acelerando)
            minutos.rotation = gira;
            horas.rotation = gira / 12;
            ecos.clear();
            for (let i = 1; i <= 3; i++) {
                const atras = solavanco(t - i * 0.07) * raio * 0.15;
                ecos.circle(atras, 0, raio).stroke({ width: 2, color: corDoTempo, alpha: 0.35 * piscada(entre(t, 0.1, 0.85)) / i });
            }
        },
        vibracao: (t) => (t > 0.15 && t < 0.85 ? raio * 0.08 * solavanco(t) : 0),
        deformacao(t) {
            const k = t > 0.15 && t < 0.85 ? solavanco(t + 0.3) : 0;
            return { sx: 1 + 0.06 * k, sy: 1 - 0.06 * k, giro: 0.05 * k };
        },
    };
}

/**
 * CAOS (2ª versão, 11/12/2026, pedido do dono: "deve vir do caos do mundo do D&D"): o RAIO DO CAOS. Um raio torto de DUAS CORES que se trocam vem de longe e bate no
 * token; o clarão e a borda TROCAM DE COR sem parar (o dano do raio do caos é sorteado entre ácido, frio, fogo, força, elétrico, veneno, psíquico e trovejante); um
 * REDEMOINHO de matéria do caos gira em volta (como o Limbo, o plano onde os elementos se misturam sem ordem) e PEDAÇOS DE CADA ELEMENTO pipocam nele (gota, cristal,
 * chama, estrela, faísca, bolhas, espiral, onda); no fim, o raio SALTA para fora por outro lado, como o raio do caos que pula para outro alvo. O token se deforma sem rumo.
 */
function danoDeCaos(raio: number, corDoCaos: number): EfeitoDeVida {
    const fx = new Container();
    // As oito cores do raio do caos, na ordem do d8: ácido, frio, fogo, força, elétrico, veneno, psíquico, trovejante (a cor do tipo entra no lugar da força).
    const cores = [0xb5e61d, 0x8fdcff, 0xff7a1a, corDoCaos, 0xfff04a, 0x5fd13f, 0xc05cff, 0x5a8cff];
    const corNo = (t: number, salto = 0): number => cores[(Math.floor(t * 16) + salto) % cores.length]; // (troca 16 vezes na animação: rápido, sem virar um pisca-pisca)
    const borda = vinheta(raio, 0xffffff, 0.5); // (branca: o `tint` dá a cor do momento)
    const redemoinho = new Graphics();
    redemoinho.blendMode = "add";
    const clarao = new Graphics();
    clarao.blendMode = "add";
    const raios = new Graphics();
    raios.blendMode = "add";
    fx.addChild(borda, redemoinho, clarao);
    // Um pedaço de cada elemento (na ordem das cores).
    const espiral = (c: number): Graphics => {
        const pontos: number[] = [];
        for (let k = 0; k <= 18; k++) pontos.push(Math.cos(k * 0.55) * (0.1 + k * 0.05), Math.sin(k * 0.55) * (0.1 + k * 0.05));
        return new Graphics().poly(pontos, false).stroke({ width: 0.16, color: c, cap: "round" });
    };
    const formas: ((c: number) => Graphics)[] = [
        (c) => gota(c), // ácido
        (c) => new Graphics().poly([0, -1, 0.35, 0, 0, 1, -0.35, 0]).fill(c), // um cristal de gelo (frio)
        (c) => chama(c), // fogo
        (c) => estrela(4, 0.35, c), // força
        (c) => new Graphics().poly([0.15, -1, -0.35, 0.05, 0.02, 0.05, -0.2, 1, 0.4, -0.15, 0.04, -0.15]).fill(c), // uma faísca em zigue-zague (elétrico)
        (c) => new Graphics().circle(0, 0.15, 0.45).stroke({ width: 0.16, color: c }).circle(0.45, -0.5, 0.25).stroke({ width: 0.14, color: c }), // bolhas (veneno)
        (c) => espiral(c), // psíquico
        (c) => new Graphics().arc(0, 0, 0.85, -0.9, 0.9).stroke({ width: 0.16, color: c }).arc(0, 0, 0.5, -0.9, 0.9).stroke({ width: 0.14, color: c }), // ondas (trovejante)
    ];
    const pedacos = Array.from({ length: 18 }, (_, i) => {
        const g = formas[i % formas.length](cores[i % cores.length]);
        fx.addChild(g);
        return { g, a: sorteio(0, Math.PI * 2), d: sorteio(0.5, 1.3), atraso: sorteio(0.16, 0.62), giro: sorteio(-6, 6), tamanho: sorteio(0.2, 0.28) };
    });
    fx.addChild(raios);
    const IMPACTO = 0.16;
    const SALTA = 0.6;
    const DE = -Math.PI * 0.8; // de onde o raio vem (em cima à esquerda)
    const PARA = -Math.PI * 0.12; // para onde ele salta (à direita, um pouco para cima)
    /** Um raio TORTO de duas fitas trançadas (cores `a` e `b`), de `ini` a `fim` raios de distância do centro, na direção `angulo`. */
    const raioDoCaos = (angulo: number, ini: number, fim: number, a: number, b: number, alpha: number, t: number): void => {
        const n = 10;
        const dx = Math.cos(angulo);
        const dy = Math.sin(angulo);
        for (const [lado, corDaFita] of [[1, a], [-1, b]] as const) {
            const pontos: number[] = [];
            for (let k = 0; k <= n; k++) {
                const s = k / n;
                const d = raio * (ini + (fim - ini) * s);
                const torto = (Math.sin(s * 9 + t * 60) * 0.11 * lado + sorteio(-0.05, 0.05)) * raio * Math.min(1, s * 3, (1 - s) * 3 + 0.3);
                pontos.push(dx * d - dy * torto, dy * d + dx * torto);
            }
            raios.poly(pontos, false).stroke({ width: raio * 0.2, color: corDaFita, alpha: 0.3 * alpha, join: "round", cap: "round" });
            raios.poly(pontos, false).stroke({ width: raio * 0.07, color: misturar(corDaFita, 0xffffff, 0.5), alpha, join: "round", cap: "round" });
        }
    };
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.5,
        passo(t) {
            raios.clear();
            // O raio vem de longe (a ponta corre até o centro) e some depois do impacto.
            if (t < IMPACTO + 0.14) {
                const ponta = 2.6 - 2.6 * Math.pow(entre(t, 0, IMPACTO), 1.5);
                raioDoCaos(DE, 2.6, ponta, corNo(t), corNo(t, 3), 1 - entre(t, IMPACTO, IMPACTO + 0.14), t);
            }
            // O SALTO: sai do centro para o outro lado.
            if (t > SALTA && t < SALTA + 0.26) {
                const ponta = 2.6 * freiando(entre(t, SALTA, SALTA + 0.12));
                const rabo = 2.6 * entre(t, SALTA + 0.1, SALTA + 0.26);
                raioDoCaos(PARA, rabo, ponta, corNo(t, 5), corNo(t, 1), 1, t);
            }
            // O clarão do impacto (troca de cor) e uma onda.
            clarao.clear();
            const u = entre(t, IMPACTO, 0.8);
            if (u > 0 && u < 1) {
                clarao.circle(0, 0, raio).fill({ color: corNo(t, 2), alpha: 0.35 * (1 - u) });
                const o = entre(t, IMPACTO, IMPACTO + 0.25);
                if (o < 1) clarao.circle(0, 0, raio * (0.5 + 1.0 * freiando(o))).stroke({ width: raio * 0.08 * (1 - o) + 1, color: corNo(t, 4), alpha: 1 - o });
            }
            borda.tint = corNo(t, 6);
            borda.alpha = t < IMPACTO ? 0 : 0.9 * piscada(entre(t, IMPACTO, 1));
            // O REDEMOINHO: três braços em espiral, cada pedaço numa cor que anda.
            redemoinho.clear();
            const forca = entre(t, IMPACTO, IMPACTO + 0.12) * (1 - entre(t, 0.7, 0.9));
            if (forca > 0) {
                for (let j = 0; j < 3; j++) {
                    for (let k = 0; k < 14; k++) {
                        const a1 = (j / 3) * Math.PI * 2 + k * 0.3 + t * 11;
                        const a2 = a1 + 0.3;
                        const r1 = raio * (0.35 + k * 0.075);
                        const r2 = raio * (0.35 + (k + 1) * 0.075);
                        redemoinho
                            .moveTo(Math.cos(a1) * r1, Math.sin(a1) * r1)
                            .lineTo(Math.cos(a2) * r2, Math.sin(a2) * r2)
                            .stroke({ width: raio * 0.09 * (1 - k / 16), color: cores[(j * 3 + k + Math.floor(t * 16)) % cores.length], alpha: 0.75 * forca * (1 - k / 15), cap: "round" });
                    }
                }
            }
            // Os PEDAÇOS de cada elemento: pipocam e giram com o redemoinho.
            for (const p of pedacos) {
                const v = entre(t, p.atraso, p.atraso + 0.28);
                const a = p.a + t * 5;
                p.g.position.set(Math.cos(a) * raio * p.d, Math.sin(a) * raio * p.d);
                p.g.rotation = p.giro * t;
                p.g.scale.set(raio * p.tamanho * (0.5 + 0.5 * piscada(v)));
                p.g.alpha = v <= 0 || v >= 1 ? 0 : Math.min(1, piscada(v) * 1.6);
            }
        },
        vibracao: (t) => (t > IMPACTO && t < 0.85 ? raio * 0.06 * Math.sin(t * 53) * Math.cos(t * 31) : 0),
        deformacao(t) {
            const forca = entre(t, IMPACTO, IMPACTO + 0.05) * (1 - entre(t, 0.6, 1));
            return { sx: 1 + 0.12 * Math.sin(t * 37) * forca, sy: 1 + 0.12 * Math.cos(t * 29) * forca, giro: 0.1 * Math.sin(t * 23) * forca };
        },
    };
}

/** DIVINO: uma ESPADA DE LUZ dourada desce do alto e CRAVA no token; no golpe, um clarão dourado, raios se abrem e penas brancas descem. */
function danoDivino(raio: number, corDivina: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDivina, 0.4);
    const espada = new Container();
    const aura = new Graphics().poly([-raio * 0.14, -raio * 1.9, raio * 0.14, -raio * 1.9, raio * 0.1, 0, 0, raio * 0.35, -raio * 0.1, 0]).fill({ color: corDivina, alpha: 0.45 });
    aura.blendMode = "add";
    const lamina = new Graphics().poly([-raio * 0.07, -raio * 1.8, raio * 0.07, -raio * 1.8, raio * 0.05, 0, 0, raio * 0.25, -raio * 0.05, 0]).fill(0xfffbe8);
    const guarda = new Graphics().roundRect(-raio * 0.35, -raio * 1.86, raio * 0.7, raio * 0.1, raio * 0.05).fill(corDivina).rect(-raio * 0.05, -raio * 2.3, raio * 0.1, raio * 0.44).fill(0xc89a20);
    espada.addChild(aura, lamina, guarda);
    const clarao = disco(raio, corDivina);
    clarao.blendMode = "add";
    const raios = new Graphics();
    raios.blendMode = "add";
    fx.addChild(borda, raios, clarao, espada);
    const penas = Array.from({ length: 7 }, () => {
        const g = new Graphics().ellipse(0, 0, 1, 0.35).fill({ color: 0xffffff, alpha: 0.9 }).moveTo(-1, 0).lineTo(1, 0).stroke({ width: 0.1, color: 0xd8d0b0 });
        fx.addChild(g);
        return { g, x: sorteio(-1, 1) * raio, atraso: sorteio(0.3, 0.5), fase: sorteio(0, Math.PI * 2) };
    });
    const BATE = 0.22;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.4,
        passo(t) {
            espada.y = -raio * 2.2 * (1 - Math.pow(entre(t, 0, BATE), 2)) + raio * 0.1;
            espada.alpha = entre(t, 0, 0.06) * (1 - entre(t, 0.7, 0.9));
            clarao.alpha = 0.6 * piscada(entre(t, BATE - 0.02, BATE + 0.3));
            raios.clear();
            const r = entre(t, BATE, 0.8);
            if (r > 0 && r < 1) {
                for (let i = 0; i < 12; i++) {
                    const a = (i / 12) * Math.PI * 2;
                    raios.moveTo(Math.cos(a) * raio * 0.4, Math.sin(a) * raio * 0.4).lineTo(Math.cos(a) * raio * (0.8 + 0.9 * freiando(r)), Math.sin(a) * raio * (0.8 + 0.9 * freiando(r))).stroke({ width: 3, color: corDivina, alpha: 0.8 * (1 - r) });
                }
            }
            for (const p of penas) {
                const u = entre(t, p.atraso, p.atraso + 0.5);
                p.g.position.set(p.x + Math.sin(u * 7 + p.fase) * raio * 0.2, -raio * 1.0 + u * raio * 1.6);
                p.g.rotation = Math.sin(u * 7 + p.fase) * 0.6;
                p.g.scale.set(raio * 0.09);
                p.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
            borda.alpha = t < BATE ? 0 : 0.9 * piscada(entre(t, BATE, 1));
        },
        vibracao: tremor(raio, BATE, 1.2),
        deformacao(t) {
            const golpe = piscada(entre(t, BATE - 0.02, 0.45));
            return { sx: 1 + 0.08 * golpe, sy: 1 - 0.12 * golpe, giro: 0 };
        },
    };
}

/** Um FANTASMA (cabeça redonda e cauda ondulada, de 1 de altura), voltado para a direita. */
export function fantasma(corDoFantasma: number, alpha: number): Graphics {
    return new Graphics()
        .moveTo(0.35, 0)
        .bezierCurveTo(0.35, -0.45, -0.25, -0.45, -0.3, 0)
        .bezierCurveTo(-0.6, 0.1, -0.8, -0.1, -1.1, 0.05)
        .bezierCurveTo(-0.8, 0.2, -0.6, 0.35, -0.25, 0.3)
        .bezierCurveTo(0.1, 0.35, 0.35, 0.25, 0.35, 0)
        .fill({ color: corDoFantasma, alpha })
        .circle(0.12, -0.08, 0.05)
        .fill(0x203040)
        .circle(-0.05, -0.08, 0.05)
        .fill(0x203040);
}

/**
 * ESPIRITUAL (dano; 2ª versão, 4ª rodada 11/12/2026, pedido do dono: "uma alma entrar e sair pelo token"): UMA ALMA pálida vem de fora (do lado de quem lançou; sem
 * lançador, da esquerda), ondulando, ENTRA no token (que fica gelado, azulado, e estremece forte enquanto ela está dentro) e SAI do outro lado, puxando o token um pouco
 * atrás dela; um rastro de névoa a segue.
 */
function danoEspiritual(raio: number, corDoEspirito: number): EfeitoDeVida {
    const fx = new Container();
    const frio = disco(raio, corDoEspirito);
    const rastro = new Graphics();
    rastro.blendMode = "add";
    const alma = fantasma(0xeefaff, 0.85);
    alma.blendMode = "add";
    fx.addChild(frio, rastro, alma);
    const posicao = (u: number): { x: number; y: number } => ({ x: raio * (-2.4 + 5.0 * u), y: Math.sin(u * Math.PI * 3) * raio * 0.12 });
    const DENTRO = [0.28, 0.68]; // (a fração em que a alma está dentro do token)
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.4,
        passo(t) {
            const u = entre(t, 0.02, 0.92);
            const p = posicao(u);
            alma.position.set(p.x, p.y);
            alma.rotation = Math.cos(u * Math.PI * 3) * 0.15;
            alma.scale.set(raio * 0.9);
            const dentro = u > DENTRO[0] && u < DENTRO[1];
            alma.alpha = u <= 0 || u >= 1 ? 0 : Math.min(1, piscada(u) * 2.5) * (dentro ? 0.6 : 1);
            rastro.clear();
            for (let i = 1; i <= 6; i++) {
                const q = posicao(Math.max(0, u - i * 0.035));
                rastro.circle(q.x - raio * 0.3, q.y, raio * (0.2 - i * 0.025)).fill({ color: 0xd8f4ff, alpha: alma.alpha * 0.3 * (1 - i / 7) });
            }
            frio.alpha = 0.5 * piscada(entre(u, DENTRO[0] - 0.05, DENTRO[1] + 0.2)) * (0.8 + 0.2 * Math.sin(t * 40));
        },
        vibracao: (t) => {
            const u = entre(t, 0.02, 0.92);
            return u > DENTRO[0] && u < DENTRO[1] + 0.08 ? raio * 0.05 * Math.sin(t * 110) : 0;
        },
        deformacao(t) {
            const puxa = piscada(entre(entre(t, 0.02, 0.92), DENTRO[1] - 0.1, 1)); // (a alma sai e puxa o token atrás dela)
            return { sx: 1 - 0.04 * puxa, sy: 1 + 0.02 * puxa, giro: 0, dx: raio * 0.14 * puxa };
        },
    };
}

/** Uma NUVEM fofa (cinco bolas juntas, raio ~1). */
export function nuvem(corDaNuvem: number, alpha: number): Graphics {
    return new Graphics().circle(0, 0, 0.6).circle(0.55, 0.1, 0.45).circle(-0.55, 0.1, 0.45).circle(0.25, -0.35, 0.45).circle(-0.25, -0.3, 0.4).fill({ color: corDaNuvem, alpha });
}

/** VAPOR: NUVENS de vapor quente brotam em volta e em cima do token, crescem e sobem; o token fica avermelhado (escaldado) e estremece. */
function danoDeVapor(raio: number, corDoVapor: number): EfeitoDeVida {
    const fx = new Container();
    const escaldado = disco(raio, 0xff5030);
    fx.addChild(escaldado);
    const nuvens = Array.from({ length: 12 }, () => {
        const g = nuvem(corDoVapor, 0.55);
        fx.addChild(g);
        const a = sorteio(0, Math.PI * 2);
        const d = sorteio(0.3, 1.0);
        return { g, x: Math.cos(a) * d * raio, y: Math.sin(a) * d * raio * 0.8 + raio * 0.2, atraso: sorteio(0, 0.35), tamanho: sorteio(0.22, 0.35) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.4,
        passo(t) {
            escaldado.alpha = 0.35 * piscada(entre(t, 0.05, 1));
            for (const n of nuvens) {
                const u = entre(t, n.atraso, n.atraso + 0.6);
                n.g.position.set(n.x, n.y - u * raio * 0.9);
                n.g.scale.set(n.tamanho * (0.4 + 0.9 * u));
                n.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: (t) => (t < 0.85 ? raio * 0.025 * Math.sin(t * 70) : 0),
    };
}

/**
 * GELO (2ª versão, 11/12/2026: "congele o token"; a animação antiga virou o FRIO): a GEADA se espalha da borda para o meio, um BLOCO DE GELO translúcido se forma
 * sobre o token e ele fica PARADO, azul, congelado; o gelo RACHA (riscos brancos) e SE ESTILHAÇA em cacos que voam e caem.
 */
function danoDeGelo(raio: number, corDoGelo: number): EfeitoDeVida {
    const fx = new Container();
    const geada = new Graphics();
    const azul = disco(raio, 0x7fc8ff);
    const lados = 7;
    const contorno: number[] = [];
    for (let i = 0; i < lados; i++) {
        const a = (i / lados) * Math.PI * 2 - Math.PI / 2;
        const r = raio * (1.12 + (i % 2) * 0.08);
        contorno.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    const bloco = new Graphics()
        .poly(contorno)
        .fill({ color: corDoGelo, alpha: 0.4 })
        .stroke({ width: 2.5, color: 0xffffff, alpha: 0.85 })
        .moveTo(-raio * 0.6, -raio * 0.7)
        .lineTo(-raio * 0.2, -raio * 0.85)
        .moveTo(-raio * 0.75, -raio * 0.35)
        .lineTo(-raio * 0.45, -raio * 0.5)
        .stroke({ width: 3, color: 0xffffff, alpha: 0.7 }); // (reflexos)
    const rachaduras = new Graphics();
    fx.addChild(azul, geada, bloco, rachaduras);
    const riscos = Array.from({ length: 6 }, (_, i) => ({ a: (i / 6) * Math.PI * 2 + sorteio(-0.3, 0.3), dobra: sorteio(-0.4, 0.4) }));
    const cacos = Array.from({ length: 14 }, (_, i) => {
        const s = sorteio(0.12, 0.22);
        const g = new Graphics().poly([0, -s, s * 0.8, s * 0.5, -s * 0.7, s * 0.6]).fill({ color: corDoGelo, alpha: 0.75 }).stroke({ width: 0.03, color: 0xffffff });
        fx.addChild(g);
        const a = (i / 14) * Math.PI * 2;
        return { g, a, v: sorteio(0.8, 1.3), giro: sorteio(-7, 7) };
    });
    const FORMA = 0.35;
    const RACHA = 0.6;
    const QUEBRA = 0.72;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.8,
        passo(t) {
            const espalha = freiando(entre(t, 0, FORMA));
            geada.clear();
            const aneis = 10;
            const passo = (raio * espalha) / aneis;
            for (let i = 0; i < aneis; i++) geada.circle(0, 0, raio - passo * (i + 0.5)).stroke({ width: passo + 0.5, color: 0xe8f8ff, alpha: 0.55 * (1 - i / aneis) });
            geada.alpha = 1 - entre(t, QUEBRA, QUEBRA + 0.1);
            azul.alpha = 0.45 * entre(t, 0.1, FORMA) * (1 - entre(t, QUEBRA, 1));
            const forma = freiando(entre(t, 0.15, FORMA));
            bloco.scale.set(0.85 + 0.15 * forma);
            bloco.alpha = forma * (t < QUEBRA ? 1 : 0);
            rachaduras.clear();
            const r = entre(t, RACHA, QUEBRA);
            if (r > 0 && t < QUEBRA) {
                for (const k of riscos) {
                    const meio = raio * 0.5 * r;
                    rachaduras
                        .moveTo(0, 0)
                        .lineTo(Math.cos(k.a) * meio, Math.sin(k.a) * meio)
                        .lineTo(Math.cos(k.a + k.dobra) * raio * 1.1 * r, Math.sin(k.a + k.dobra) * raio * 1.1 * r)
                        .stroke({ width: 2, color: 0xffffff });
                }
            }
            const v = entre(t, QUEBRA, 1);
            for (const c of cacos) {
                c.g.position.set(Math.cos(c.a) * raio * (0.6 + c.v * v), Math.sin(c.a) * raio * (0.6 + c.v * v) + raio * 1.5 * v * v);
                c.g.rotation = c.giro * v;
                c.g.scale.set(raio);
                c.g.alpha = t < QUEBRA ? 0 : 1 - v;
            }
        },
        vibracao: (t) => (t < 0.12 ? tremor(raio, 0, 0.5)(t) : t >= QUEBRA ? tremor(raio, QUEBRA, 1.3)(t) : 0), // (congelado = parado)
        deformacao(t) {
            const preso = entre(t, 0.15, FORMA) * (1 - entre(t, QUEBRA, QUEBRA + 0.05));
            return { sx: 1 - 0.03 * preso, sy: 1 - 0.03 * preso, giro: 0 };
        },
    };
}

/** VENTO: RAJADAS (linhas curvas, brancas e translúcidas) e um redemoinho varrem o token da esquerda para a direita, com folhas; o token se INCLINA e é empurrado. */
function danoDeVento(raio: number, corDoVento: number): EfeitoDeVida {
    const fx = new Container();
    const rajadas = new Graphics();
    fx.addChild(rajadas);
    const linhas = Array.from({ length: 8 }, () => ({ y: sorteio(-0.9, 0.9), atraso: sorteio(0, 0.35), comprimento: sorteio(0.8, 1.4), curva: sorteio(-0.2, 0.2) }));
    const folhas = Array.from({ length: 5 }, (_, i) => {
        const g = new Graphics().ellipse(0, 0, 1, 0.45).fill(i % 2 === 0 ? 0x7fb83a : 0xc8a040);
        fx.addChild(g);
        return { g, y: sorteio(-0.7, 0.7), atraso: sorteio(0.05, 0.35) };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.3,
        passo(t) {
            rajadas.clear();
            for (const l of linhas) {
                const u = entre(t, l.atraso, l.atraso + 0.45);
                if (u <= 0 || u >= 1) continue;
                const x0 = -raio * 2.2 + raio * 4.4 * u;
                const x1 = x0 - raio * l.comprimento;
                const y = l.y * raio;
                rajadas.moveTo(x1, y).quadraticCurveTo((x0 + x1) / 2, y + l.curva * raio, x0, y).stroke({ width: 2.5, color: corDoVento, alpha: 0.75 * piscada(u), cap: "round" });
            }
            // O redemoinho: uma espiral que gira no meio.
            const r = piscada(entre(t, 0.15, 0.75));
            if (r > 0.02) {
                const pontos: number[] = [];
                for (let k = 0; k <= 30; k++) {
                    const a = k * 0.4 + t * 12;
                    const d = raio * 0.1 + k * raio * 0.025;
                    pontos.push(Math.cos(a) * d, Math.sin(a) * d * 0.6);
                }
                rajadas.poly(pontos, false).stroke({ width: 2, color: 0xffffff, alpha: 0.5 * r });
            }
            for (const f of folhas) {
                const u = entre(t, f.atraso, f.atraso + 0.5);
                f.g.position.set(-raio * 2 + raio * 4 * u, f.y * raio + Math.sin(u * 10) * raio * 0.15);
                f.g.rotation = u * 12;
                f.g.scale.set(raio * 0.08);
                f.g.alpha = u <= 0 || u >= 1 ? 0 : 1;
            }
        },
        vibracao: (t) => raio * 0.15 * piscada(entre(t, 0.1, 0.8)),
        deformacao(t) {
            const empurra = piscada(entre(t, 0.1, 0.8));
            return { sx: 1, sy: 1, giro: 0.14 * empurra + 0.03 * Math.sin(t * 40) * empurra };
        },
    };
}

// ---------------------------------------------------------------------
// CURA (nenhuma treme)
// ---------------------------------------------------------------------

/** SOLAR: um SOL (disco dourado com raios girando) aparece acima do token, e a luz desce sobre ele num feixe morno; o token se aquece. */
function curaSolar(raio: number, corDoSol: number): EfeitoDeVida {
    const fx = new Container();
    const feixe = new Graphics().poly([-raio * 0.3, -raio * 1.25, raio * 0.3, -raio * 1.25, raio * 1.0, raio * 0.9, -raio * 1.0, raio * 0.9]).fill({ color: corDoSol, alpha: 0.22 });
    feixe.blendMode = "add";
    const morno = disco(raio, corDoSol);
    morno.blendMode = "add";
    const sol = new Container();
    const raiosDoSol = new Graphics();
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        raiosDoSol.poly([Math.cos(a - 0.12) * 0.55, Math.sin(a - 0.12) * 0.55, Math.cos(a) * 1, Math.sin(a) * 1, Math.cos(a + 0.12) * 0.55, Math.sin(a + 0.12) * 0.55]);
    }
    raiosDoSol.fill(corDoSol);
    const miolo = new Graphics().circle(0, 0, 0.5).fill(0xfff0a0).circle(0, 0, 0.5).stroke({ width: 0.06, color: corDoSol });
    sol.addChild(raiosDoSol, miolo);
    sol.position.set(0, -raio * 1.3);
    fx.addChild(feixe, morno, sol);
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            sol.scale.set(raio * 0.42 * freiando(entre(t, 0, 0.25)));
            sol.alpha = 1 - entre(t, 0.8, 1);
            raiosDoSol.rotation = t * 2;
            feixe.alpha = piscada(entre(t, 0.15, 1));
            morno.alpha = 0.3 * piscada(entre(t, 0.25, 1));
        },
        vibracao: parado,
    };
}

/** LUNAR: uma LUA CRESCENTE prateada surge acima do token com um halo; uma luz prateada desce sobre ele e pontinhos de luz caem devagar. */
function curaLunar(raio: number, corDaLua: number): EfeitoDeVida {
    const fx = new Container();
    const feixe = new Graphics().poly([-raio * 0.25, -raio * 1.2, raio * 0.25, -raio * 1.2, raio * 0.9, raio * 0.9, -raio * 0.9, raio * 0.9]).fill({ color: corDaLua, alpha: 0.2 });
    feixe.blendMode = "add";
    const prata = disco(raio, corDaLua);
    prata.blendMode = "add";
    const lua = new Container();
    const halo = new Graphics().circle(0, 0, 1.5).fill({ color: corDaLua, alpha: 0.15 }).circle(0, 0, 1.2).fill({ color: corDaLua, alpha: 0.15 });
    halo.blendMode = "add";
    const crescente = new Graphics().circle(0, 0, 1).fill(0xf0f4ff).circle(0.45, -0.25, 0.85).cut(); // (o círculo menos outro círculo deslocado: a lua crescente)
    lua.addChild(halo, crescente);
    lua.position.set(0, -raio * 1.3);
    fx.addChild(feixe, prata, lua);
    const pontos = Array.from({ length: 12 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(0xffffff);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, x: sorteio(-0.9, 0.9) * raio, atraso: sorteio(0.15, 0.6), tamanho: sorteio(0.02, 0.04) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            lua.scale.set(raio * 0.36 * freiando(entre(t, 0, 0.25)));
            lua.alpha = 1 - entre(t, 0.8, 1);
            feixe.alpha = piscada(entre(t, 0.15, 1));
            prata.alpha = 0.25 * piscada(entre(t, 0.25, 1));
            for (const p of pontos) {
                const u = entre(t, p.atraso, p.atraso + 0.4);
                p.g.position.set(p.x, -raio * 0.9 + u * raio * 1.6);
                p.g.scale.set(p.tamanho);
                p.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: parado,
    };
}

/**
 * CÓSMICA (cura, 2ª versão, 11/12/2026, pedido do dono: "está fraca"): uma GALÁXIA se forma em volta do token, com o céu escuro atrás: dois BRAÇOS em espiral de
 * nebulosa (violeta, rosa e azul) e estrelas giram; a galáxia se enrola cada vez mais rápido e é SUGADA para dentro do token, que acende num clarão com uma grande
 * ESTRELA DE QUATRO PONTAS; depois fica um brilho violeta e estrelinhas piscando em volta.
 */
function curaCosmica(raio: number, corCosmica: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const ceu = new Graphics();
    for (let i = 0; i < 5; i++) ceu.circle(0, 0, raio * (1.9 - i * 0.18)).fill({ color: 0x0a0624, alpha: 0.16 }); // (o céu escuro em volta, mais forte perto do token)
    atras.addChild(ceu);
    const nebulosa = new Graphics();
    nebulosa.blendMode = "add";
    const estrelas = new Graphics();
    estrelas.blendMode = "add";
    const brilho = disco(raio, corCosmica);
    brilho.blendMode = "add";
    const nucleo = new Graphics().circle(0, 0, 1).fill({ color: 0xffffff, alpha: 0.9 }).circle(0, 0, 1.8).fill({ color: corCosmica, alpha: 0.35 });
    nucleo.blendMode = "add";
    const estrelona = estrela(4, 0.16, 0xffffff);
    estrelona.blendMode = "add";
    const anel = new Graphics();
    fx.addChild(nebulosa, estrelas, nucleo, brilho, anel, estrelona);
    const cores = [corCosmica, 0xff6ad5, 0x5ab8ff];
    // As estrelas de cada braço: um ponto da espiral (s de 0 = perto do centro a 1 = na ponta) com um desvio sorteado.
    const pontos = Array.from({ length: 56 }, (_, i) => ({ braco: i % 2, s: sorteio(0, 1), desvio: sorteio(-0.18, 0.18), tamanho: sorteio(0.018, 0.045), fase: sorteio(0, Math.PI * 2) }));
    const brilhinhos = Array.from({ length: 10 }, () => {
        const g = estrela(4, 0.3, 0xffffff);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, a: sorteio(0, Math.PI * 2), d: sorteio(0.4, 1.5), atraso: sorteio(0.05, 0.9) };
    });
    /** Onde fica o ponto `s` do braço `b` (em raios), com a galáxia do tamanho `escala` e girada de `giro`. */
    const naEspiral = (b: number, s: number, escala: number, giro: number, desvio = 0): [number, number] => {
        const a = b * Math.PI + s * Math.PI * 1.7 + giro + desvio;
        const d = raio * (0.25 + 1.35 * s) * escala;
        return [Math.cos(a) * d, Math.sin(a) * d];
    };
    const SUGA = 0.45;
    const CLARAO = 0.78;
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.1,
        passo(t) {
            const aparece = freiando(entre(t, 0, 0.2));
            const fecha = Math.pow(entre(t, SUGA, CLARAO), 1.6); // (devagar no começo, depressa no fim)
            const escala = (0.6 + 0.4 * aparece) * (1 - fecha);
            const giro = t * 3 + fecha * fecha * 9;
            const forca = aparece * (t < CLARAO ? 1 : 0);
            ceu.alpha = aparece * (1 - entre(t, CLARAO, 1));
            // A NEBULOSA: manchas macias ao longo dos dois braços.
            nebulosa.clear();
            if (forca > 0) {
                for (let b = 0; b < 2; b++) {
                    for (let k = 0; k <= 9; k++) {
                        const s = k / 9;
                        const [x, y] = naEspiral(b, s, escala, giro);
                        const c = cores[(k + b) % cores.length];
                        const r = raio * (0.38 - 0.18 * s) * Math.max(0.35, escala);
                        nebulosa.circle(x, y, r).fill({ color: c, alpha: 0.07 * forca }).circle(x, y, r * 0.6).fill({ color: c, alpha: 0.09 * forca });
                    }
                }
            }
            // As ESTRELAS dos braços.
            estrelas.clear();
            if (forca > 0) {
                for (const p of pontos) {
                    const [x, y] = naEspiral(p.braco, p.s, escala, giro, p.desvio);
                    estrelas.circle(x, y, raio * p.tamanho * (0.7 + 0.3 * Math.sin(t * 30 + p.fase))).fill({ color: 0xffffff, alpha: forca });
                }
            }
            // O NÚCLEO: cresce enquanto a galáxia entra.
            nucleo.scale.set(raio * (0.06 + 0.16 * fecha) * (t < CLARAO ? 1 : 1 + 2 * entre(t, CLARAO, 0.9)));
            nucleo.alpha = aparece * (1 - entre(t, CLARAO, 0.95));
            // O CLARÃO: a estrela de quatro pontas, o brilho violeta e um anel.
            const c = piscada(entre(t, CLARAO - 0.02, 0.98));
            estrelona.scale.set(raio * 1.5 * c);
            estrelona.rotation = 0.2 + t * 0.6;
            estrelona.alpha = c;
            brilho.alpha = 0.5 * piscada(entre(t, CLARAO - 0.05, 1));
            anel.clear();
            const o = entre(t, CLARAO, 1);
            if (o > 0 && o < 1) anel.circle(0, 0, raio * (0.8 + 0.7 * freiando(o))).stroke({ width: 3 * (1 - o) + 1, color: misturar(corCosmica, 0xffffff, 0.4), alpha: 1 - o });
            for (const b of brilhinhos) {
                const u = entre(t, b.atraso, b.atraso + 0.12);
                b.g.position.set(Math.cos(b.a) * raio * b.d, Math.sin(b.a) * raio * b.d);
                b.g.scale.set(raio * 0.13 * piscada(u));
                b.g.alpha = piscada(u);
            }
        },
        vibracao: parado,
        deformacao(t) {
            const pulso = 0.07 * piscada(entre(t, CLARAO - 0.04, 1));
            return { sx: 1 + pulso, sy: 1 + pulso, giro: 0 };
        },
    };
}

/**
 * TERRA (cura; 2ª versão, 4ª rodada 11/12/2026, pedido do dono: "rework"): o CHÃO RACHA no pé do token e um MONTE DE TERRA o ERGUE devagar; CRISTAIS verdes brotam da
 * terra em volta, brilham e se DESFAZEM em luz que entra no token (que brilha verde-dourado); no fim o monte afunda e o token volta ao chão, mais firme (alarga um pouco).
 */
function curaDeTerra(raio: number, corDaTerra: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const ERGUE = 0.25; // (quanto o monte ergue o token, em raios)
    const chao = new Graphics(); // (o monte e as rachaduras: ficam no chão, por isso descem o que o token sobe)
    atras.addChild(chao);
    const frente = new Graphics(); // (a borda da frente do monte e os brotos, na frente do token)
    const brilho = disco(raio, 0xb8f080);
    brilho.blendMode = "add";
    const luzes = new Graphics();
    luzes.blendMode = "add";
    fx.addChild(frente, brilho, luzes);
    const rachas = Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2 + sorteio(-0.2, 0.2);
        const l = sorteio(1.1, 1.6);
        const pontos: number[] = [];
        for (let k = 0; k <= 4; k++) pontos.push(Math.cos(a) * (k / 4) * l * raio + sorteio(-0.05, 0.05) * raio, Math.sin(a) * (k / 4) * l * raio * 0.35);
        return pontos;
    });
    const cristais = Array.from({ length: 6 }, (_, i) => {
        const a = (i / 6) * Math.PI * 2 + 0.3;
        const g = new Graphics()
            .poly([0, -1, 0.35, -0.45, 0.3, 0.45, 0, 0.6, -0.3, 0.45, -0.35, -0.45])
            .fill({ color: i % 2 === 0 ? 0x7fe0a0 : 0xc8f070, alpha: 0.92 })
            .stroke({ width: 0.08, color: 0xffffff, alpha: 0.8 })
            .poly([0, -0.8, 0.12, -0.3, 0, 0.3])
            .fill({ color: 0xffffff, alpha: 0.6 });
        (Math.sin(a) < 0 ? atras : fx).addChild(g); // (os de trás passam por trás do token)
        return { g, a, atraso: i * 0.03, tamanho: sorteio(0.28, 0.38) * raio };
    });
    const ergueEm = (t: number): number => freiando(entre(t, 0.1, 0.4)) * (1 - freiando(entre(t, 0.75, 1)));
    const PE = raio * 0.95; // (a altura do chão, no pé do token)
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.2,
        passo(t) {
            const ergue = ergueEm(t);
            const desce = raio * ERGUE * ergue; // (o que o token subiu: o chão fica no lugar)
            const abre = freiando(entre(t, 0.02, 0.14));
            const apaga = 1 - entre(t, 0.85, 1);
            chao.clear();
            frente.clear();
            if (abre > 0 && apaga > 0) {
                for (const r of rachas) chao.poly(r.map((v, i) => (i % 2 === 0 ? v * abre : PE + desce + v * abre)), false).stroke({ width: raio * 0.06, color: 0x2a1a0a, alpha: apaga, cap: "round" });
                // O MONTE: uma cúpula de terra que cresce embaixo do token.
                const alto = raio * (0.12 + ERGUE) * ergue;
                chao.ellipse(0, PE + desce - alto * 0.3, raio * 1.05, raio * 0.3 + alto).fill({ color: 0x6a4a2a, alpha: apaga }).stroke({ width: 2, color: 0x3a2414, alpha: apaga });
                frente.ellipse(0, PE + desce, raio * 1.05, raio * 0.3).fill({ color: corDaTerra, alpha: 0.9 * apaga * Math.min(1, ergue * 3) }).stroke({ width: 2, color: 0x3a2414, alpha: apaga * Math.min(1, ergue * 3) });
                for (let i = 0; i < 6; i++) {
                    const x = (i - 2.5) * raio * 0.34;
                    const y = PE + desce + raio * 0.2 * Math.cos((i - 2.5) * 0.5);
                    const b = entre(t, 0.35 + i * 0.03, 0.5 + i * 0.03) * apaga;
                    if (b > 0) frente.moveTo(x, y).quadraticCurveTo(x + raio * 0.08, y - raio * 0.12 * b, x + raio * 0.02, y - raio * 0.2 * b).stroke({ width: 2, color: 0x5fb83a, alpha: b, cap: "round" }); // (brotos)
                }
            }
            luzes.clear();
            for (const c of cristais) {
                const nasce = freiando(entre(t, 0.15 + c.atraso, 0.32 + c.atraso));
                const quebra = entre(t, 0.55 + c.atraso, 0.65 + c.atraso);
                const x = Math.cos(c.a) * raio * 1.2;
                const y = PE + desce + Math.sin(c.a) * raio * 0.35;
                c.g.position.set(x, y - c.tamanho * 0.6 * nasce);
                c.g.scale.set(c.tamanho * nasce * (1 + 0.3 * quebra));
                c.g.alpha = quebra >= 1 ? 0 : 1 - quebra;
                // Ao QUEBRAR, o cristal vira LUZ que voa até o token.
                const voa = entre(t, 0.6 + c.atraso, 0.85 + c.atraso);
                if (voa > 0 && voa < 1)
                    for (let k = 0; k < 3; k++) {
                        const v = Math.max(0, voa - k * 0.08);
                        luzes.circle(x * (1 - v), (y - c.tamanho * 0.6) * (1 - v), raio * 0.07 * (1 - v * 0.5)).fill({ color: k === 0 ? 0xffffff : 0xb8f080, alpha: 1 - v });
                    }
            }
            brilho.alpha = 0.4 * piscada(entre(t, 0.62, 1));
        },
        vibracao: (t) => (t > 0.1 && t < 0.4 ? raio * 0.02 * Math.sin(t * 90) : 0), // (o chão treme enquanto o monte sobe)
        deformacao(t) {
            const firme = piscada(entre(t, 0.62, 1));
            return { sx: 1 + 0.06 * firme, sy: 1 - 0.02 * firme, giro: 0, dy: -raio * ERGUE * ergueEm(t) };
        },
    };
}

/** ARCANA (cura): um CÍRCULO ARCANO violeta (com um hexagrama) gira sob o token e estrelinhas de quatro pontas sobem em espiral e entram nele. */
function curaArcana(raio: number, corArcana: number): EfeitoDeVida {
    const fx = new Container();
    const circulo = new Graphics().circle(0, 0, 1.1).stroke({ width: 0.04, color: corArcana }).circle(0, 0, 0.95).stroke({ width: 0.02, color: corArcana });
    for (const inicio of [-Math.PI / 2, Math.PI / 2]) {
        const pontos: number[] = [];
        for (let i = 0; i < 3; i++) pontos.push(Math.cos(inicio + (i * Math.PI * 2) / 3) * 0.95, Math.sin(inicio + (i * Math.PI * 2) / 3) * 0.95);
        circulo.poly(pontos).stroke({ width: 0.03, color: corArcana });
    }
    circulo.blendMode = "add";
    const brilho = disco(raio, corArcana);
    brilho.blendMode = "add";
    fx.addChild(circulo, brilho);
    const estrelinhas = Array.from({ length: 10 }, (_, i) => {
        const g = estrela(4, 0.3, i % 2 === 0 ? 0xe0c8ff : corArcana);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, a: (i / 10) * Math.PI * 2, atraso: sorteio(0.1, 0.35) };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            circulo.scale.set(raio * freiando(entre(t, 0, 0.25)));
            circulo.rotation = t * 1.5;
            circulo.alpha = 1 - entre(t, 0.75, 1);
            brilho.alpha = 0.3 * piscada(entre(t, 0.5, 1));
            for (const e of estrelinhas) {
                const u = entre(t, e.atraso, e.atraso + 0.5);
                const d = raio * 1.3 * (1 - u);
                const a = e.a + u * Math.PI * 2;
                e.g.position.set(Math.cos(a) * d, Math.sin(a) * d - raio * 0.3 * Math.sin(u * Math.PI));
                e.g.scale.set(raio * 0.09 * (1 - 0.5 * u));
                e.g.rotation = u * 6;
                e.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: parado,
    };
}

/** GLIFO: um GLIFO (runa grande, azul-esverdeada) se DESENHA traço a traço sobre o token, pulsa e se desfaz em faíscas que sobem. */
function curaDeGlifo(raio: number, corDoGlifo: number): EfeitoDeVida {
    const fx = new Container();
    const desenho = new Graphics();
    desenho.blendMode = "add";
    const brilho = disco(raio, corDoGlifo);
    brilho.blendMode = "add";
    fx.addChild(brilho, desenho);
    // Os traços do glifo (em unidades do raio): uma haste, um losango e dois braços.
    const tracos: [number, number, number, number][] = [
        [0, -0.8, 0, 0.8],
        [0, -0.45, 0.4, 0],
        [0.4, 0, 0, 0.45],
        [0, 0.45, -0.4, 0],
        [-0.4, 0, 0, -0.45],
        [-0.6, -0.6, -0.25, -0.25],
        [0.6, -0.6, 0.25, -0.25],
        [-0.5, 0.75, 0.5, 0.75],
    ];
    const faiscas = subindo(fx, 14, () => {
        const g = estrela(4, 0.3, 0xd0fff8);
        g.scale.set(raio * 0.06);
        g.blendMode = "add";
        return g;
    }, raio, 0.6, 0.8, 1.3);
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            desenho.clear();
            const pulso = 1 + 0.5 * piscada(entre(t, 0.5, 0.65));
            const some = 1 - entre(t, 0.65, 0.85);
            tracos.forEach(([x0, y0, x1, y1], i) => {
                const u = entre(t, i * 0.05, i * 0.05 + 0.1);
                if (u <= 0) return;
                desenho.moveTo(x0 * raio, y0 * raio).lineTo((x0 + (x1 - x0) * u) * raio, (y0 + (y1 - y0) * u) * raio);
            });
            desenho.stroke({ width: 3 * pulso, color: corDoGlifo, alpha: some, cap: "round" });
            brilho.alpha = 0.3 * piscada(entre(t, 0.4, 0.9));
            faiscas(t);
        },
        vibracao: parado,
    };
}

/** TEMPORAL (cura; "volta no tempo"): um RELÓGIO aparece, os ponteiros giram AO CONTRÁRIO, a areia SOBE de volta para o token e anéis se FECHAM (uma onda ao contrário). */
function curaTemporal(raio: number, corDoTempo: number): EfeitoDeVida {
    const fx = new Container();
    const aneis = new Graphics();
    const relogio = new Container();
    const face = mostrador(corDoTempo);
    const horas = ponteiro(corDoTempo, 0.5, 0.09);
    const minutos = ponteiro(0xfff0c0, 0.8, 0.05);
    relogio.addChild(face, horas, minutos);
    const brilho = disco(raio, corDoTempo);
    brilho.blendMode = "add";
    fx.addChild(brilho, aneis, relogio);
    const graos = Array.from({ length: 24 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(0xf0d890);
        fx.addChild(g);
        return { g, x: sorteio(-1.1, 1.1) * raio, atraso: sorteio(0.1, 0.5), tamanho: sorteio(0.02, 0.035) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            relogio.scale.set(raio * 0.8 * freiando(entre(t, 0, 0.2)));
            relogio.alpha = 0.9 * (1 - entre(t, 0.75, 0.95));
            const volta = -freiando(entre(t, 0.1, 0.85)) * Math.PI * 2 * 3; // (para TRÁS, freando)
            minutos.rotation = volta;
            horas.rotation = volta / 12;
            aneis.clear();
            for (let i = 0; i < 3; i++) {
                const u = entre(t, 0.1 + i * 0.15, 0.45 + i * 0.15);
                if (u > 0 && u < 1) aneis.circle(0, 0, raio * (1.9 - 0.9 * u)).stroke({ width: 2, color: corDoTempo, alpha: 0.7 * u });
            }
            for (const g of graos) {
                const u = entre(t, g.atraso, g.atraso + 0.35); // (a areia caída volta a subir até o meio)
                g.g.position.set(g.x * (1 - u), raio * 1.1 - u * raio * 1.1);
                g.g.scale.set(g.tamanho);
                g.g.alpha = u <= 0 || u >= 1 ? 0 : 1;
            }
            brilho.alpha = 0.3 * piscada(entre(t, 0.55, 1));
        },
        vibracao: parado,
    };
}

/**
 * ÁGUA (cura, 2ª versão, 11/12/2026, pedido do dono: "faça a água girar em volta do token para curar"): DUAS CORRENTES de água brotam de lados opostos e GIRAM em
 * volta do token, como um redemoinho, cada vez mais rápidas e mais perto da borda, com espuma branca na crista, uma ondinha no corpo e gotas voando; no fim, as
 * correntes se juntam num anel que ENTRA no token (um brilho azul o cobre) e algumas gotas respingam para cima.
 */
function curaDeAgua(raio: number, corDaAgua: number): EfeitoDeVida {
    const fx = new Container();
    const brilho = disco(raio, corDaAgua);
    brilho.blendMode = "add";
    const correntes = new Graphics();
    fx.addChild(brilho, correntes);
    const clara = misturar(corDaAgua, 0xffffff, 0.45);
    const gotas = Array.from({ length: 16 }, (_, i) => {
        const g = new Graphics().circle(0, 0, 1).fill(clara);
        fx.addChild(g);
        return { g, corrente: i % 2, quando: sorteio(0.15, 0.68), d: sorteio(0.25, 0.5) };
    });
    const respingos = Array.from({ length: 9 }, () => {
        const g = gota(clara);
        fx.addChild(g);
        return { g, x: sorteio(-0.7, 0.7), sobe: sorteio(0.6, 1.1) };
    });
    const ENTRA = 0.72;
    /** O ângulo da CABEÇA da corrente `i` no instante `t` (acelera). */
    const cabeca = (i: number, t: number): number => i * Math.PI + Math.PI * 2 * (1.3 * t + 1.1 * t * t);
    /** O raio do giro: começa largo, encosta na borda e, no fim, entra no token. */
    const giro = (t: number): number => raio * (1.5 - 0.36 * freiando(entre(t, 0, 0.55)) - 0.5 * freiando(entre(t, ENTRA, 0.9)));
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            correntes.clear();
            const r = giro(t);
            const comprimento = Math.PI * (0.25 + 0.6 * freiando(entre(t, 0, 0.3)) + 0.18 * entre(t, 0.55, ENTRA)); // (cresce e, no fim, as duas se juntam num anel)
            const alpha = entre(t, 0, 0.08) * (1 - entre(t, ENTRA, 0.84));
            if (alpha > 0) {
                for (let i = 0; i < 2; i++) {
                    const a0 = cabeca(i, t);
                    const n = 26;
                    for (let k = 0; k < n; k++) {
                        // Do pedaço k ao k+1, da cabeça (k = 0, mais grossa) para o rabo (afina).
                        const s1 = k / n;
                        const s2 = (k + 1) / n;
                        const a1 = a0 - comprimento * s1;
                        const a2 = a0 - comprimento * s2;
                        const onda = (a: number): number => r + Math.sin(a * 5 + t * 18) * raio * 0.04 * (1 - entre(t, ENTRA, 0.82)); // (a ondinha se desfaz quando a água entra)
                        const largura = raio * 0.22 * Math.pow(1 - s1, 0.7) * Math.min(1, (s1 + 0.04) * 8);
                        const x1 = Math.cos(a1) * onda(a1);
                        const y1 = Math.sin(a1) * onda(a1);
                        const x2 = Math.cos(a2) * onda(a2);
                        const y2 = Math.sin(a2) * onda(a2);
                        correntes.moveTo(x1, y1).lineTo(x2, y2).stroke({ width: largura, color: corDaAgua, alpha: 0.8 * alpha, cap: "round" });
                        if (k < 18) {
                            // A ESPUMA na crista (a borda de fora).
                            const fora = largura * 0.3;
                            correntes
                                .moveTo(x1 + Math.cos(a1) * fora, y1 + Math.sin(a1) * fora)
                                .lineTo(x2 + Math.cos(a2) * fora, y2 + Math.sin(a2) * fora)
                                .stroke({ width: Math.max(1, largura * 0.3), color: 0xffffff, alpha: 0.75 * alpha * (1 - s1 * 1.4), cap: "round" });
                        }
                    }
                }
            }
            // As GOTAS que voam da cabeça das correntes (para fora, pela tangente).
            for (const g of gotas) {
                const u = entre(t, g.quando, g.quando + 0.16);
                if (u <= 0 || u >= 1) {
                    g.g.alpha = 0;
                    continue;
                }
                const a = cabeca(g.corrente, g.quando);
                const rr = giro(g.quando) + raio * g.d * u;
                const desliza = a + 0.5 * u; // (seguem um pouco o giro)
                g.g.position.set(Math.cos(desliza) * rr, Math.sin(desliza) * rr);
                g.g.scale.set(raio * 0.045 * (1 - u * 0.5));
                g.g.alpha = 1 - u;
            }
            brilho.alpha = 0.35 * piscada(entre(t, ENTRA, 1));
            // Os RESPINGOS: sobem do alto do token quando a água entra e caem.
            const v = entre(t, ENTRA + 0.08, 1);
            for (const p of respingos) {
                p.g.position.set(p.x * raio * (1 + 0.3 * v), -raio * 0.6 - raio * p.sobe * (1.6 * v - 1.4 * v * v));
                p.g.scale.set(raio * 0.09);
                p.g.alpha = v <= 0 || v >= 1 ? 0 : 1 - v;
            }
        },
        vibracao: parado,
        deformacao(t) {
            const enche = 0.06 * piscada(entre(t, ENTRA, 1));
            return { sx: 1 + enche, sy: 1 + enche, giro: 0.05 * Math.sin(t * Math.PI * 4) * (1 - entre(t, 0.5, 0.9)) };
        },
    };
}

/** FOGO (cura): CHAMAS mornas e douradas sobem suaves pelo token (sem queimar), brasas sobem e um calor dourado o envolve. */
function curaDeFogo(raio: number, corDoFogo: number): EfeitoDeVida {
    const fx = new Container();
    const calor = disco(raio, corDoFogo);
    calor.blendMode = "add";
    fx.addChild(calor);
    const chamas = Array.from({ length: 14 }, (_, i) => {
        const g = chama(i % 2 === 0 ? corDoFogo : 0xffe08a, 0.8);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, x: sorteio(-0.85, 0.85) * raio, atraso: sorteio(0, 0.45), tamanho: sorteio(0.18, 0.3) * raio };
    });
    const brasas = subindo(fx, 12, () => {
        const g = new Graphics().circle(0, 0, raio * 0.025).fill(0xfff0b0);
        g.blendMode = "add";
        return g;
    }, raio, 0.2, 0.65, 1.6);
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            calor.alpha = 0.3 * piscada(entre(t, 0.05, 1));
            for (const c of chamas) {
                const u = entre(t, c.atraso, c.atraso + 0.45);
                c.g.position.set(c.x + Math.sin(u * 8) * raio * 0.05, raio * 0.8 - u * raio * 1.3);
                c.g.scale.set(c.tamanho * (1 - 0.4 * u), c.tamanho * 1.4 * (1 - 0.3 * u));
                c.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
            brasas(t);
        },
        vibracao: parado,
    };
}

/** CULINÁRIA: uma TIGELA fumegante (com comida) aparece acima do token; ela desce até ele (uma "mordida"), o token mastiga (achata e estica duas vezes) e brilha contente. */
/**
 * A TIGELA de comida (1,7 de largura; a borda em y = 0): a tigela de madeira com a comida, a verdura e o tomate, e a FUMAÇA por trás (redesenhada por
 * `fumegar`). Usada pela cura de culinária e pela animação de quem lança essa cura (o token OFERECE o mesmo prato; tabuleiro/animacoesDeLancamento.ts).
 */
export function tigelaDeComida(corDaComida: number): { tigela: Container; fumegar(t: number): void } {
    const tigela = new Container();
    const corpo = new Graphics()
        .ellipse(0, -0.05, 0.7, 0.3)
        .fill(corDaComida) // (a comida)
        .circle(-0.25, -0.2, 0.12)
        .fill(0x7fc040)
        .circle(0.2, -0.22, 0.1)
        .fill(0xe05030) // (verdura e tomate)
        .moveTo(-0.85, 0)
        .bezierCurveTo(-0.8, 0.75, 0.8, 0.75, 0.85, 0)
        .closePath()
        .fill(0xa0603a)
        .stroke({ width: 0.06, color: 0x5a3018 })
        .rect(-0.85, -0.04, 1.7, 0.08)
        .fill(0xc07a4a); // (a tigela e a borda)
    const fumaca = new Graphics();
    tigela.addChild(fumaca, corpo);
    /** A fumaça: três fios ondulando para cima, mexendo com `t`. */
    const fumegar = (t: number): void => {
        fumaca.clear();
        for (let i = 0; i < 3; i++) {
            const pontos: number[] = [];
            for (let k = 0; k <= 6; k++) pontos.push((i - 1) * 0.3 + Math.sin(k * 1.2 + t * 14 + i) * 0.08, -0.2 - k * 0.15);
            fumaca.poly(pontos, false).stroke({ width: 0.06, color: 0xffffff, alpha: 0.6, cap: "round" });
        }
    };
    return { tigela, fumegar };
}

function curaCulinaria(raio: number, corDaComida: number): EfeitoDeVida {
    const fx = new Container();
    const { tigela, fumegar } = tigelaDeComida(corDaComida);
    const brilho = disco(raio, corDaComida);
    brilho.blendMode = "add";
    fx.addChild(brilho, tigela);
    const faiscas = subindo(fx, 8, () => {
        const g = estrela(4, 0.3, 0xfff0c0);
        g.scale.set(raio * 0.06);
        g.blendMode = "add";
        return g;
    }, raio, 0.55, 0.75, 1.2);
    const DESCE = 0.5;
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            tigela.scale.set(raio * 0.62 * freiando(entre(t, 0, 0.2)) * (1 - entre(t, DESCE, DESCE + 0.1)));
            tigela.y = -raio * 1.3 + raio * 1.1 * entre(t, DESCE - 0.15, DESCE);
            fumegar(t);
            brilho.alpha = 0.3 * piscada(entre(t, DESCE, 1));
            faiscas(t);
        },
        vibracao: parado,
        deformacao(t) {
            const m = entre(t, DESCE, DESCE + 0.3);
            const mastiga = m > 0 && m < 1 ? Math.abs(Math.sin(m * Math.PI * 2)) : 0;
            return { sx: 1 + 0.06 * mastiga, sy: 1 - 0.06 * mastiga, giro: 0 };
        },
    };
}

/** Uma letra Z (de 1 de altura), feita de três traços. */
export function letraZ(corDaLetra: number): Graphics {
    return new Graphics().moveTo(-0.4, -0.5).lineTo(0.4, -0.5).lineTo(-0.4, 0.5).lineTo(0.4, 0.5).stroke({ width: 0.14, color: corDaLetra, cap: "round", join: "round" });
}

/** DESCANSO: letras Z sobem devagar do alto do token, crescendo; uma luz azul suave e o token RESPIRA fundo duas vezes, tranquilo. */
function curaDeDescanso(raio: number, corDoSono: number): EfeitoDeVida {
    const fx = new Container();
    const calma = disco(raio, corDoSono);
    calma.blendMode = "add";
    fx.addChild(calma);
    const zs = Array.from({ length: 4 }, (_, i) => {
        const g = letraZ(i % 2 === 0 ? 0xffffff : corDoSono);
        fx.addChild(g);
        return { g, atraso: i * 0.15 };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.2,
        passo(t) {
            calma.alpha = 0.25 * piscada(entre(t, 0, 1));
            for (const z of zs) {
                const u = entre(t, z.atraso, z.atraso + 0.45);
                z.g.position.set(raio * (0.4 + 0.7 * u) + Math.sin(u * 6) * raio * 0.08, -raio * (0.5 + 0.9 * u));
                z.g.scale.set(raio * (0.2 + 0.25 * u));
                z.g.rotation = -0.2;
                z.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: parado,
        deformacao(t) {
            const respira = Math.sin(t * Math.PI * 4 - Math.PI / 2) * 0.5 + 0.5; // (duas respirações lentas)
            const forca = piscada(entre(t, 0, 1));
            return { sx: 1 + 0.02 * respira * forca, sy: 1 + 0.05 * respira * forca, giro: 0 };
        },
    };
}

/**
 * Um CRÂNIO COM CHIFRES (para a cura necromântica; 11/12/2026): chifres curvos de carneiro, osso escuro e as órbitas fundas. Os OLHOS acesos vêm à parte (`olhos`),
 * para brilharem sozinhos. Raio ~1 (o crânio), os chifres passam disso; o tamanho vem da escala.
 */
export function cranioComChifres(corDosOlhos: number): { cranio: Container; olhos: Graphics } {
    const cranio = new Container();
    const osso = 0x4a4838;
    const contorno = 0x0c0a08;
    const chifres = new Graphics();
    for (const lado of [-1, 1]) {
        chifres
            .moveTo(lado * 0.3, -0.45)
            .bezierCurveTo(lado * 0.7, -0.9, lado * 1.25, -0.85, lado * 1.25, -0.35)
            .bezierCurveTo(lado * 1.25, -0.05, lado * 1.0, 0.05, lado * 0.92, -0.2)
            .bezierCurveTo(lado * 1.02, -0.45, lado * 0.85, -0.6, lado * 0.42, -0.25)
            .fill(0x2e2a26)
            .stroke({ width: 0.05, color: contorno });
        for (let k = 1; k <= 3; k++) {
            const a = -0.5 + k * 0.08;
            chifres.moveTo(lado * (0.45 + k * 0.18), a - 0.32).lineTo(lado * (0.55 + k * 0.18), a - 0.12).stroke({ width: 0.03, color: 0x14110e }); // (os anéis do chifre)
        }
    }
    const cabeca = new Graphics()
        .ellipse(0, -0.15, 0.62, 0.58)
        .fill(osso)
        .stroke({ width: 0.05, color: contorno })
        .roundRect(-0.34, 0.25, 0.68, 0.38, 0.12)
        .fill(osso)
        .stroke({ width: 0.05, color: contorno })
        .poly([-0.26, -0.22, -0.02, -0.08, -0.12, 0.08, -0.4, 0.02])
        .fill(0x050403) // (a órbita da esquerda, inclinada: cara de mau)
        .poly([0.26, -0.22, 0.02, -0.08, 0.12, 0.08, 0.4, 0.02])
        .fill(0x050403)
        .poly([0, 0.12, -0.07, 0.27, 0.07, 0.27])
        .fill(0x050403);
    for (let k = -2; k <= 2; k++) cabeca.rect(k * 0.11 - 0.015, 0.42, 0.03, 0.17).fill(0x050403); // (os dentes)
    const olhos = new Graphics()
        .circle(-0.2, -0.04, 0.22)
        .fill({ color: corDosOlhos, alpha: 0.3 })
        .circle(0.2, -0.04, 0.22)
        .fill({ color: corDosOlhos, alpha: 0.3 })
        .circle(-0.2, -0.04, 0.09)
        .fill(corDosOlhos)
        .circle(0.2, -0.04, 0.09)
        .fill(corDosOlhos)
        .circle(-0.2, -0.04, 0.04)
        .fill(0xffffff)
        .circle(0.2, -0.04, 0.04)
        .fill(0xffffff);
    olhos.blendMode = "add";
    cranio.addChild(chifres, cabeca, olhos);
    return { cranio, olhos };
}

/**
 * NECROMÂNTICA (2ª versão, 11/12/2026, pedido do dono: "está fraca; no estilo do necromante de Hora de Aventura"): FUMAÇA preta-arroxeada sobe do chão e rodeia o
 * token, que escurece; CHAMAS VERDE-LIMÃO (com o miolo quase branco) acendem em volta e sobem altas (as de cima ficam atrás do token); da fumaça surge um grande CRÂNIO
 * COM CHIFRES, escuro, de OLHOS acesos; os olhos brilham forte e soltam DOIS FIOS de energia verde que descem em espiral e entram no token; o crânio se desfaz subindo e o
 * token fica com um brilho verde doentio que pulsa (a cura vem da morte).
 */
function curaNecromantica(raio: number, corNecro: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const miolo = misturar(corNecro, 0xffffff, 0.65);
    const escuro = 0x140a1e;
    const sombra = disco(raio, escuro);
    const brilho = disco(raio, corNecro);
    brilho.blendMode = "add";
    // A FUMAÇA: nuvens escuras em volta (as de cima atrás do token, as de baixo na frente).
    const fumacas = Array.from({ length: 12 }, (_, i) => {
        const a = (i / 12) * Math.PI * 2 + sorteio(-0.2, 0.2);
        const g = nuvem(escuro, 0.7);
        (Math.sin(a) < 0 ? atras : fx).addChild(g);
        return { g, a, d: sorteio(0.95, 1.2), tamanho: sorteio(0.32, 0.45), fase: sorteio(0, Math.PI * 2) };
    });
    fx.addChild(sombra, brilho);
    // As CHAMAS verde-limão na borda, todas apontando para cima.
    const chamas = Array.from({ length: 14 }, (_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const c = new Container();
        const fora = chama(corNecro, 0.9);
        fora.blendMode = "add";
        const dentro = chama(miolo, 0.9);
        dentro.blendMode = "add";
        dentro.scale.set(0.5);
        dentro.position.set(0, 0.2);
        c.addChild(fora, dentro);
        (Math.sin(a) < -0.2 ? atras : fx).addChild(c);
        return { c, a, atraso: sorteio(0.05, 0.25), tamanho: sorteio(0.22, 0.32), fase: sorteio(0, Math.PI * 2) };
    });
    const fios = new Graphics();
    fios.blendMode = "add";
    const { cranio, olhos } = cranioComChifres(corNecro);
    fx.addChild(cranio, fios);
    const ALTURA_CRANIO = -raio * 0.6;
    const ESCALA_CRANIO = raio * 0.78;
    /** Um ponto do FIO que sai do olho `lado` (−1 ou 1) e desce em espiral até o token (s de 0 = no olho a 1 = dentro do token). */
    const noFio = (lado: number, s: number, t: number): [number, number] => {
        const ox = lado * 0.2 * ESCALA_CRANIO;
        const oy = ALTURA_CRANIO - 0.04 * ESCALA_CRANIO;
        const volta = Math.sin(s * Math.PI * 2.5 + t * 8) * raio * 0.45 * (1 - s) * lado;
        return [ox * (1 - s) + volta, oy + (raio * 0.25 - oy) * s];
    };
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.2,
        passo(t) {
            const fim = 1 - entre(t, 0.8, 1);
            for (const f of fumacas) {
                const u = entre(t, 0, 0.35);
                const a = f.a + t * 0.8;
                f.g.position.set(Math.cos(a) * raio * f.d, Math.sin(a) * raio * f.d * 0.9 - raio * 0.2 * t);
                f.g.scale.set(raio * f.tamanho * (0.6 + 0.4 * freiando(u)) * (1 + 0.06 * Math.sin(t * 9 + f.fase)));
                f.g.alpha = freiando(u) * (1 - entre(t, 0.7, 0.95));
            }
            sombra.alpha = 0.45 * entre(t, 0.05, 0.3) * (1 - entre(t, 0.55, 0.8));
            for (const c of chamas) {
                const u = entre(t, c.atraso, c.atraso + 0.12) * (1 - entre(t, 0.72, 0.92));
                c.c.position.set(Math.cos(c.a) * raio * 0.98, Math.sin(c.a) * raio * 0.98);
                c.c.scale.set(raio * c.tamanho * (0.85 + 0.15 * Math.sin(t * 40 + c.fase)), raio * c.tamanho * 1.7 * (0.8 + 0.25 * Math.sin(t * 33 + c.fase)));
                c.c.alpha = u;
            }
            // O CRÂNIO: sobe da fumaça, os olhos acendem, depois se desfaz subindo.
            const surge = freiando(entre(t, 0.2, 0.38));
            const some = entre(t, 0.7, 0.88);
            cranio.position.set(0, ALTURA_CRANIO + raio * 0.3 * (1 - surge) - raio * 0.35 * some);
            cranio.scale.set(ESCALA_CRANIO * (0.85 + 0.15 * surge) * (1 + 0.15 * some));
            cranio.alpha = surge * (1 - some);
            olhos.alpha = 0.6 + 0.4 * Math.max(piscada(entre(t, 0.36, 0.5)), entre(t, 0.4, 0.45) * (1 - entre(t, 0.62, 0.72)));
            olhos.scale.set(1 + 0.3 * piscada(entre(t, 0.36, 0.5)));
            // Os FIOS de energia: correm do olho até o token e depois somem do olho para baixo.
            fios.clear();
            const cabeca = freiando(entre(t, 0.42, 0.62));
            const rabo = entre(t, 0.58, 0.75);
            if (cabeca > rabo) {
                for (const lado of [-1, 1]) {
                    const pontos: number[] = [];
                    for (let k = 0; k <= 16; k++) {
                        const s = rabo + (cabeca - rabo) * (k / 16);
                        pontos.push(...noFio(lado, s, t));
                    }
                    fios.poly(pontos, false).stroke({ width: raio * 0.14, color: corNecro, alpha: 0.35, join: "round", cap: "round" });
                    fios.poly(pontos, false).stroke({ width: raio * 0.05, color: miolo, alpha: 0.95, join: "round", cap: "round" });
                }
            }
            brilho.alpha = (0.28 + 0.12 * Math.sin(t * 30)) * entre(t, 0.58, 0.7) * fim;
        },
        vibracao: (t) => (t > 0.6 && t < 0.75 ? raio * 0.025 * Math.sin(t * 90) : 0),
        deformacao(t) {
            const forte = 0.05 * entre(t, 0.62, 0.72) * (1 - entre(t, 0.85, 1));
            return { sx: 1 + forte, sy: 1 + forte, giro: 0 };
        },
    };
}

/**
 * ESPIRITUAL (cura, 2ª versão, 11/12/2026, pedido do dono: "está fraca"): uma COLUNA de luz pálida desce sobre o token; ESPÍRITOS brilhantes (cada um com um halo e um
 * RASTRO de luz) giram em espiral em volta dele, cada vez mais perto, e MERGULHAM nele um depois do outro, e a cada mergulho o token pisca claro; no fim, um anel de luz
 * se abre, uma aura azul-clara fica na borda e orbes sobem devagar. O token flutua (cresce um pouco) enquanto recebe os espíritos.
 */
function curaEspiritual(raio: number, corDoEspirito: number): EfeitoDeVida {
    const fx = new Container();
    const claro = misturar(corDoEspirito, 0xffffff, 0.55);
    const coluna = new Graphics();
    for (let i = 0; i < 12; i++) coluna.rect(-raio * (0.45 + i * 0.065), -raio * 3.2, raio * (0.9 + i * 0.13), raio * 4.1).fill({ color: corDoEspirito, alpha: 0.018 }); // (muitas faixas fracas: a borda da luz fica macia)
    coluna.ellipse(0, raio * 0.9, raio * 1.2, raio * 0.28).fill({ color: claro, alpha: 0.18 }); // (onde a luz toca o chão)
    coluna.blendMode = "add";
    const brilho = disco(raio, claro);
    brilho.blendMode = "add";
    const aura = vinheta(raio, corDoEspirito, 0.35);
    aura.blendMode = "add";
    aura.alpha = 0;
    const rastros = new Graphics();
    rastros.blendMode = "add";
    const anel = new Graphics();
    fx.addChild(coluna, brilho, aura, rastros, anel);
    const N = 7;
    const VIDA = 0.45;
    const espiritos = Array.from({ length: N }, (_, i) => {
        const c = new Container();
        const halo = new Graphics().circle(0, 0, 0.7).fill({ color: corDoEspirito, alpha: 0.22 }).circle(0, 0, 0.45).fill({ color: claro, alpha: 0.3 });
        halo.blendMode = "add";
        c.addChild(halo, fantasma(claro, 0.95));
        fx.addChild(c);
        return { c, a: (i / N) * Math.PI * 2 + ((i * 0.055) / VIDA) * Math.PI * 2.4, atraso: 0.06 + i * 0.055 }; // (o ângulo compensa o atraso: senão andariam enfileirados)
    });
    /** Onde o espírito está quando já percorreu `u` (0 a 1) do caminho: gira e fecha até o centro. */
    const ondeEsta = (a0: number, u: number): [number, number, number] => {
        const a = a0 + u * Math.PI * 2.4;
        const d = raio * 1.55 * (1 - Math.pow(u, 1.8));
        return [Math.cos(a) * d, Math.sin(a) * d * 0.85, a];
    };
    const subir = subindo(fx, 9, () => {
        const g = new Graphics().circle(0, 0, raio * 0.06).fill(claro);
        g.blendMode = "add";
        return g;
    }, raio, 0.55, 0.65, 1.3);
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.15,
        passo(t) {
            coluna.alpha = 0.9 * entre(t, 0, 0.15) * (1 - entre(t, 0.75, 1));
            rastros.clear();
            let mergulhos = 0;
            for (const e of espiritos) {
                const u = entre(t, e.atraso, e.atraso + VIDA);
                const [x, y, a] = ondeEsta(e.a, u);
                e.c.position.set(x, y);
                e.c.rotation = a + Math.PI / 2; // (de lado, seguindo a volta)
                e.c.scale.set(raio * 0.42 * (1 - 0.45 * u));
                e.c.alpha = u <= 0 || u >= 1 ? 0 : Math.min(1, u * 6, (1 - u) * 8);
                // O RASTRO: pontinhos de luz onde o espírito passou há pouco.
                if (u > 0 && u < 1) {
                    for (let k = 1; k <= 9; k++) {
                        const v = u - k * 0.022;
                        if (v <= 0) break;
                        const [rx, ry] = ondeEsta(e.a, v);
                        rastros.circle(rx, ry, raio * 0.07 * (1 - k / 10)).fill({ color: claro, alpha: 0.5 * (1 - k / 10) * e.c.alpha });
                    }
                }
                mergulhos = Math.max(mergulhos, piscada(entre(t, e.atraso + VIDA - 0.04, e.atraso + VIDA + 0.1)));
            }
            brilho.alpha = 0.1 * mergulhos + 0.08 * piscada(entre(t, 0.72, 1));
            aura.alpha = 0.55 * piscada(entre(t, 0.6, 1));
            anel.clear();
            const o = entre(t, 0.74, 1);
            if (o > 0 && o < 1) anel.circle(0, 0, raio * (0.9 + 0.7 * freiando(o))).stroke({ width: 3 * (1 - o) + 1, color: claro, alpha: 1 - o });
            subir(t);
        },
        vibracao: parado,
        deformacao(t) {
            const flutua = 0.05 * piscada(entre(t, 0.08, 1));
            return { sx: 1 + flutua, sy: 1 + flutua, giro: 0 };
        },
    };
}

/**
 * Uma MÃO DE ESQUELETO saindo do chão, com os dedos para cima: o antebraço (dois ossos) até o pulso e a palma em 0; os dedos são redesenhados por `dedos(fecha)` (0 = abertos,
 * 1 = fechados, AGARRANDO para o lado `lado`: −1 = para a esquerda, 1 = para a direita). Medida 1 = o comprimento da mão até o chão (o chão fica em y = 1).
 */
function maoEsqueletica(lado: number): { mao: Container; dedos(fecha: number): void } {
    const mao = new Container();
    const osso = 0xe6e0c4;
    const escuro = 0x26261a;
    const braco = new Graphics();
    for (const [largura, cor] of [
        [0.11, escuro],
        [0.065, osso],
    ] as const)
        braco.moveTo(-0.06, 0.25).lineTo(-0.05, 1).moveTo(0.06, 0.25).lineTo(0.07, 1).stroke({ width: largura, color: cor, cap: "round" });
    braco.roundRect(-0.17, -0.06, 0.34, 0.3, 0.08).fill(osso).stroke({ width: 0.035, color: escuro });
    const g = new Graphics();
    mao.addChild(braco, g);
    const dedos = (fecha: number): void => {
        g.clear();
        const ossos: number[][] = [];
        for (let i = 0; i < 4; i++) {
            const x = -0.12 + i * 0.08;
            const abre = (i - 1.5) * 0.18 * (1 - fecha);
            const a1 = -Math.PI / 2 + abre + lado * fecha * 0.55;
            const a2 = a1 + lado * fecha * 1.4;
            const l1 = 0.2 - Math.abs(i - 1.5) * 0.02;
            const p1 = [x + Math.cos(a1) * l1, -0.06 + Math.sin(a1) * l1];
            const p2 = [p1[0] + Math.cos(a2) * l1 * 0.85, p1[1] + Math.sin(a2) * l1 * 0.85];
            ossos.push([x, -0.06, p1[0], p1[1], p2[0], p2[1]]);
        }
        const ap = -lado * 0.9 + lado * fecha * 1.3; // (o polegar, do outro lado, fecha junto)
        const px = -lado * 0.17;
        ossos.push([px, 0.08, px + Math.cos(-Math.PI / 2 + ap) * 0.16, 0.08 + Math.sin(-Math.PI / 2 + ap) * 0.16]);
        for (const [largura, cor] of [
            [0.08, escuro],
            [0.045, osso],
        ] as const)
            for (const o of ossos) g.poly(o, false).stroke({ width: largura, color: cor, cap: "round", join: "round" });
    };
    dedos(0);
    return { mao, dedos };
}

/**
 * NECROMÂNTICO (dano; pedido do dono, 11/12/2026): o chão escurece com um brilho verde no pé do token, MÃOS DE ESQUELETO saem da terra, AGARRAM o token e o PUXAM para
 * baixo; fiapos verdes da vida dele afundam na terra e chamas verdes sobem; no fim as mãos voltam para baixo e o token se solta.
 */
function danoNecromantico(raio: number, corNecromantica: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const PE = raio * 0.92; // (o chão, no pé do token)
    const PUXA = 0.16; // (quanto as mãos puxam o token para baixo, em raios)
    const chao = new Graphics();
    atras.addChild(chao);
    const brilho = vinheta(raio, corNecromantica, 0.5);
    const escuro = disco(raio, 0x0c1a08);
    const fiapos = new Graphics();
    fiapos.blendMode = "add";
    fx.addChild(escuro, brilho, fiapos);
    // As MÃOS: duas na frente, dos lados (agarram as bordas do token), e duas atrás, mais altas.
    const maos = (
        [
            [-0.86, 1.0, false, 0],
            [0.86, 1.0, false, 0.04],
            [-0.45, 1.25, true, 0.08],
            [0.45, 1.25, true, 0.11],
        ] as const
    ).map(([x, tamanho, deTras, atraso]) => {
        const lado = x < 0 ? 1 : -1; // (agarram para o MEIO do token)
        const m = maoEsqueletica(lado);
        m.mao.pivot.set(0, 1);
        (deTras ? atras : fx).addChild(m.mao);
        return { ...m, x: x * raio, tamanho: tamanho * raio, atraso };
    });
    const chamas = Array.from({ length: 8 }, (_, i) => {
        const g = chama(corNecromantica, 0.8);
        g.blendMode = "add";
        (i % 2 ? fx : atras).addChild(g);
        return { g, x: sorteio(-1.1, 1.1) * raio, atraso: sorteio(0.1, 0.6), tamanho: sorteio(0.22, 0.34) * raio };
    });
    const almas = Array.from({ length: 10 }, () => ({ x: sorteio(-0.5, 0.5) * raio, y: sorteio(-0.5, 0.3) * raio, atraso: sorteio(0.42, 0.7) }));
    const puxaEm = (t: number): number => freiando(entre(t, 0.4, 0.55)) * (1 - freiando(entre(t, 0.8, 1)));
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.5,
        passo(t) {
            const desce = raio * PUXA * puxaEm(t); // (o token desce: o que é do CHÃO sobe o mesmo tanto, para ficar no lugar)
            const chaoY = PE - desce;
            const aparece = freiando(entre(t, 0, 0.12)) * (1 - entre(t, 0.85, 1));
            chao.clear();
            if (aparece > 0) {
                chao.ellipse(0, chaoY, raio * 1.25, raio * 0.36).fill({ color: 0x0a1206, alpha: 0.85 * aparece });
                chao.ellipse(0, chaoY, raio * 1.25, raio * 0.36).stroke({ width: raio * 0.05, color: corNecromantica, alpha: 0.6 * aparece });
            }
            for (const m of maos) {
                const sobe = freiando(entre(t, 0.06 + m.atraso, 0.34 + m.atraso)) * (1 - freiando(entre(t, 0.8, 0.97)));
                m.mao.position.set(m.x, chaoY);
                m.mao.scale.set(m.tamanho, m.tamanho * sobe); // (cresce para cima a partir do chão: parece sair da terra)
                m.mao.visible = sobe > 0.01;
                m.dedos(freiando(entre(t, 0.34 + m.atraso, 0.44 + m.atraso)) * (1 - entre(t, 0.8, 0.9)));
            }
            for (const c of chamas) {
                const u = entre(t, c.atraso, c.atraso + 0.35);
                c.g.position.set(c.x, chaoY - raio * 0.6 * u);
                c.g.scale.set(c.tamanho * (1 - 0.5 * u));
                c.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u) * 0.9;
            }
            // A VIDA AFUNDA: fiapos verdes saem do token e descem até a terra.
            fiapos.clear();
            for (const a of almas) {
                const u = entre(t, a.atraso, a.atraso + 0.28);
                if (u <= 0 || u >= 1) continue;
                const y = a.y + (chaoY - a.y) * u * u;
                fiapos.moveTo(a.x, y - raio * 0.18).lineTo(a.x, y).stroke({ width: raio * 0.05, color: corNecromantica, alpha: 0.5 * piscada(u), cap: "round" });
                fiapos.circle(a.x, y, raio * 0.05).fill({ color: 0xeaffd8, alpha: piscada(u) });
            }
            escuro.alpha = 0.45 * piscada(entre(t, 0.3, 1));
            brilho.alpha = 0.9 * piscada(entre(t, 0.05, 0.95));
        },
        vibracao: (t) => (t > 0.4 && t < 0.8 ? raio * 0.035 * Math.sin(t * 120) : 0), // (se debate preso)
        deformacao(t) {
            const p = puxaEm(t);
            return { sx: 1 + 0.05 * p, sy: 1 - 0.08 * p, giro: 0, dy: raio * PUXA * p };
        },
    };
}

/** Monta a animação de um tipo DESTA leva; devolve null se o tipo não for daqui (aí o animacoesDeVida.ts escolhe). */
export function montarEfeitoMais(efeito: "dano" | "cura", tipo: string | null | undefined, raio: number): EfeitoDeVida | null {
    if (efeito === "dano") {
        const c = (id: string): number => cor(TIPOS_DE_DANO, id, COR_DANO);
        switch (tipo) {
            case "virote":
                return danoDeVirote(raio, c("virote"));
            case "bala":
                return danoDeBala(raio, c("bala"));
            case "pedra":
                return danoDePedra(raio, c("pedra"));
            case "soco":
                return danoDeSoco(raio, c("soco"));
            case "chute":
                return danoDeChute(raio, c("chute"));
            case "explosivo":
                return danoExplosivo(raio, c("explosivo"));
            case "doenca":
                return danoDeDoenca(raio, c("doenca"));
            case "dreno-de-vida":
                return danoDrenoDeVida(raio, c("dreno-de-vida"));
            case "cosmico":
                return danoCosmico(raio, c("cosmico"));
            case "temporal":
                return danoTemporal(raio, c("temporal"));
            case "caos":
                return danoDeCaos(raio, c("caos"));
            case "divino":
                return danoDivino(raio, c("divino"));
            case "espiritual":
                return danoEspiritual(raio, c("espiritual"));
            case "vapor":
                return danoDeVapor(raio, c("vapor"));
            case "gelo":
                return danoDeGelo(raio, c("gelo"));
            case "vento":
                return danoDeVento(raio, c("vento"));
            case "necromantico":
                return danoNecromantico(raio, c("necromantico"));
        }
        return null;
    }
    const c = (id: string): number => cor(TIPOS_DE_CURA, id, COR_CURA);
    switch (tipo) {
        case "solar":
            return curaSolar(raio, c("solar"));
        case "lunar":
            return curaLunar(raio, c("lunar"));
        case "cosmica":
            return curaCosmica(raio, c("cosmica"));
        case "terra":
            return curaDeTerra(raio, c("terra"));
        case "arcana":
            return curaArcana(raio, c("arcana"));
        case "glifo":
            return curaDeGlifo(raio, c("glifo"));
        case "temporal":
            return curaTemporal(raio, c("temporal"));
        case "agua":
            return curaDeAgua(raio, c("agua"));
        case "fogo":
            return curaDeFogo(raio, c("fogo"));
        case "culinaria":
            return curaCulinaria(raio, c("culinaria"));
        case "descanso":
            return curaDeDescanso(raio, c("descanso"));
        case "necromantica":
            return curaNecromantica(raio, c("necromantica"));
        case "espiritual":
            return curaEspiritual(raio, c("espiritual"));
    }
    return null;
}
