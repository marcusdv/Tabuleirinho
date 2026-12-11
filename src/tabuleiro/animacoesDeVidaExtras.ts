// AS ANIMAÇÕES DE DANO E CURA DA 8ª LEVA (11/12/2026, pedido do dono): zarabatana, atropelamento, pedra elemental, sísmico, putrefação, vácuo, desintegração, beijo,
// infernal e sombras (dano); beijo e infernal (cura). Seguem o formato de animacoesBase.ts (`EfeitoDeVida`): `passo(t)` desenha o instante t (0 a 1), `vibracao` treme
// o token, `deformacao` achata/estica/desloca o desenho dele. animacoesDeVida.ts consulta `montarEfeitoExtra` antes das outras.
//
// O CHÃO NO MUNDO: as peças moram DENTRO do token, que é achatado e deslocado pela `deformacao`. Para uma peça ficar parada no mundo (a roda, o chão, a poeira), o
// passo converte a posição do mundo para a do token com `paraOToken` (o inverso de `aplicarDeformacao`).
import { Container, Graphics } from "pixi.js";
import { COR_CURA, COR_DANO, MS_ANIMACAO_CURA_TIPO, MS_ANIMACAO_DANO_LONGA, TIPOS_DE_CURA, TIPOS_DE_DANO } from "../config";
import { type Deformacao, type EfeitoDeVida, cor, disco, entre, freiando, lamina, misturar, parado, piscada, sorteio, tremor, vinheta } from "./animacoesBase";
import { chama, gota, nuvem, pedraIrregular } from "./animacoesDeVidaMais";

const PI = Math.PI;

/** De um ponto do MUNDO (relativo ao centro do token parado) para o ponto DENTRO do token deformado por `d` (o inverso de `aplicarDeformacao`, sem a vibração). */
function paraOToken(d: Deformacao, raio: number, x: number, y: number): [number, number] {
    return [x / d.sx - (d.dx ?? 0), (y - raio) / d.sy + raio - (d.dy ?? 0)];
}
/** Põe uma peça num ponto do MUNDO com o tamanho `tamanho` no mundo (desfaz o achatado do token). */
function noMundo(g: Container, d: Deformacao, raio: number, x: number, y: number, tamanho: number): void {
    const [lx, ly] = paraOToken(d, raio, x, y);
    g.position.set(lx, ly);
    g.scale.set(tamanho / d.sx, tamanho / d.sy);
}

// ---------------------------------------------------------------------
// DESENHOS (os lábios e o coração também servem a quem lança: animacoesDeLancamento.ts)
// ---------------------------------------------------------------------

/** OS LÁBIOS (o beijo): o de cima com o "arco do cupido", o de baixo cheio, a linha da boca e um brilho. Medida 1 = metade da largura. */
export function labios(corDoBatom: number, alpha = 1): Graphics {
    const escuro = misturar(corDoBatom, 0x000000, 0.45);
    return new Graphics()
        .moveTo(-1, 0)
        .bezierCurveTo(-0.6, -0.6, -0.2, -0.6, 0, -0.28)
        .bezierCurveTo(0.2, -0.6, 0.6, -0.6, 1, 0)
        .bezierCurveTo(0.5, -0.1, -0.5, -0.1, -1, 0)
        .fill({ color: corDoBatom, alpha })
        .moveTo(-1, 0)
        .bezierCurveTo(-0.5, 0.08, 0.5, 0.08, 1, 0)
        .bezierCurveTo(0.6, 0.62, -0.6, 0.62, -1, 0)
        .fill({ color: corDoBatom, alpha })
        .moveTo(-0.95, 0)
        .bezierCurveTo(-0.5, 0.06, 0.5, 0.06, 0.95, 0)
        .stroke({ width: 0.06, color: escuro, alpha })
        .ellipse(0.3, 0.3, 0.2, 0.06)
        .fill({ color: 0xffffff, alpha: 0.45 * alpha });
}

/** Os pontos do contorno de um CORAÇÃO (a ponta embaixo), de `de` a `ate` na volta (0 a 2π; π a 2π = a metade da esquerda). Medida 1 ≈ a metade da largura. */
function pontosDoCoracao(de = 0, ate = PI * 2, n = 28): number[] {
    const pontos: number[] = [];
    for (let i = 0; i <= n; i++) {
        const u = de + ((ate - de) * i) / n;
        pontos.push((16 * Math.pow(Math.sin(u), 3)) / 16, -(13 * Math.cos(u) - 5 * Math.cos(2 * u) - 2 * Math.cos(3 * u) - Math.cos(4 * u)) / 16);
    }
    return pontos;
}
/** Um CORAÇÃO inteiro, com um brilho. */
export function coracaoDeBeijo(corDoCoracao: number): Graphics {
    return new Graphics().poly(pontosDoCoracao()).fill(corDoCoracao).stroke({ width: 0.08, color: 0xffffff, alpha: 0.8 }).ellipse(-0.42, -0.35, 0.16, 0.1).fill({ color: 0xffffff, alpha: 0.6 });
}
/** A METADE de um coração partido (`lado` −1 = esquerda, 1 = direita), cortada em zigue-zague no meio. */
function metadeDoCoracao(corDoCoracao: number, lado: number): Graphics {
    // (a volta do coração: de 0 a π é a metade da DIREITA, do vão de cima até a ponta de baixo; de π a 2π, a da esquerda, da ponta até o vão)
    const racha = [0, -0.31, 0.1, -0.05, -0.08, 0.3, 0.12, 0.6, 0, 1.06]; // (o zigue-zague, do vão de cima até a ponta: o MESMO nas duas metades)
    const deBaixoParaCima: number[] = [];
    for (let i = racha.length - 2; i >= 0; i -= 2) deBaixoParaCima.push(racha[i], racha[i + 1]);
    const contorno = lado > 0 ? [...pontosDoCoracao(0, PI), ...deBaixoParaCima] : [...pontosDoCoracao(PI, PI * 2), ...racha];
    return new Graphics().poly(contorno).fill(corDoCoracao).stroke({ width: 0.07, color: 0x2a0010, alpha: 0.8 });
}
/** Uma RODA de carroça: o aro de madeira com a borda de ferro, oito raios e o cubo. Medida 1 = o raio. */
function rodaDeCarroca(): Graphics {
    const g = new Graphics();
    for (let i = 0; i < 8; i++) {
        const a = (i / 8) * PI * 2;
        g.moveTo(Math.cos(a) * 0.18, Math.sin(a) * 0.18).lineTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86);
    }
    g.stroke({ width: 0.1, color: 0x8a5a2b });
    g.circle(0, 0, 0.88).stroke({ width: 0.16, color: 0x8a5a2b }).circle(0, 0, 0.97).stroke({ width: 0.08, color: 0x3a3a40 }).circle(0, 0, 0.2).fill(0x5a3a1a).stroke({ width: 0.05, color: 0x2a1a0a });
    return g;
}

// ---------------------------------------------------------------------
// DANO
// ---------------------------------------------------------------------

/** ZARABATANA: um DARDO fino, com o tufo colorido atrás, chega muito rápido (do lado de quem lançou) e crava; veias de veneno verde se espalham do furo e bolhas sobem. */
function danoDeZarabatana(raio: number, corDoVeneno: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDoVeneno, 0.5);
    const veias = new Graphics();
    const dardo = new Graphics();
    const L = raio * 0.95;
    dardo
        .moveTo(-L, 0)
        .lineTo(0, 0)
        .stroke({ width: Math.max(1.5, raio * 0.035), color: 0x6a4a2a })
        .poly([0, -raio * 0.045, raio * 0.22, 0, 0, raio * 0.045])
        .fill(0xc8ccd2);
    for (const [x, y, r] of [
        [-L, 0, 0.11],
        [-L - raio * 0.07, -raio * 0.05, 0.08],
        [-L - raio * 0.07, raio * 0.05, 0.08],
    ])
        dardo.circle(x, y, raio * r).fill(0xff5a3a); // (o tufo)
    fx.addChild(borda, veias, dardo);
    const FURO = { x: -raio * 0.1, y: 0 };
    const caminhos = Array.from({ length: 6 }, (_, i) => {
        let a = PI + (i - 2.5) * 0.55;
        const pontos = [FURO.x, FURO.y];
        let x = FURO.x;
        let y = FURO.y;
        for (let k = 0; k < 4; k++) {
            a += sorteio(-0.5, 0.5);
            x += Math.cos(a) * -raio * 0.16;
            y += Math.sin(a) * raio * 0.16;
            pontos.push(x, y);
        }
        return pontos;
    });
    const bolhas = Array.from({ length: 7 }, () => ({ x: sorteio(-0.5, 0.5) * raio, atraso: sorteio(0.25, 0.65), tamanho: sorteio(0.04, 0.07) * raio }));
    const BATE = 0.08;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.1,
        passo(t) {
            const voo = entre(t, 0, BATE);
            dardo.position.set(-raio * 3 + (FURO.x + raio * 0.1 + raio * 3) * voo, 0);
            dardo.rotation = t > BATE ? Math.sin(entre(t, BATE, 0.4) * PI * 6) * 0.08 * (1 - entre(t, BATE, 0.4)) : 0;
            dardo.alpha = 1 - entre(t, 0.75, 0.95);
            borda.alpha = t < BATE ? 0 : 0.85 * piscada(entre(t, BATE, 0.9));
            veias.clear();
            const cresce = freiando(entre(t, BATE, 0.45));
            const apaga = 1 - entre(t, 0.75, 1);
            if (cresce > 0)
                for (const p of caminhos) {
                    const parte = p.slice(0, Math.max(2, Math.round((p.length / 2) * cresce)) * 2);
                    veias.poly(parte, false).stroke({ width: raio * 0.05, color: corDoVeneno, alpha: 0.85 * apaga, cap: "round", join: "round" });
                }
            for (const b of bolhas) {
                const u = entre(t, b.atraso, b.atraso + 0.3);
                if (u > 0 && u < 1) veias.circle(b.x + Math.sin(u * 8) * raio * 0.05, raio * 0.4 - u * raio * 1.3, b.tamanho).fill({ color: corDoVeneno, alpha: piscada(u) });
            }
        },
        vibracao: tremor(raio, BATE, 0.5),
        deformacao: (t) => ({ sx: 1, sy: 1, giro: 0, dx: raio * 0.08 * piscada(entre(t, BATE, 0.3)) }),
    };
}

/** ATROPELAMENTO: uma RODA DE CARROÇA vem rolando (do lado de quem lançou) e passa POR CIMA do token, que fica achatado; fica a marca da roda e poeira; ele volta ao normal balançando. */
function danoDeAtropelamento(raio: number, corDaPoeira: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const marca = new Graphics();
    const roda = rodaDeCarroca();
    const suporte = new Container(); // (desfaz o achatado do token; só a roda de dentro GIRA: girar e achatar na mesma peça entortava a roda)
    suporte.addChild(roda);
    fx.addChild(marca, suporte);
    const poeiras = Array.from({ length: 6 }, (_, i) => {
        const g = nuvem(misturar(corDaPoeira, 0xe8dcc0, 0.4), 0.75);
        (i % 2 ? fx : atras).addChild(g);
        return { g, quando: 0.08 + i * 0.07, x: 0, lado: sorteio(-0.3, 0.3) };
    });
    const RR = raio * 0.9;
    const X = (t: number): number => -raio * 3.3 + raio * 6.6 * entre(t, 0.04, 0.52);
    const MEIO = 0.28; // (a roda passa pelo meio do token)
    const achatado = (t: number): number => (t < MEIO ? Math.max(0, 1 - Math.abs(X(t)) / (raio * 1.3)) : t < 0.5 ? 1 : 1 - freiando(entre(t, 0.5, 0.78)));
    const deformacao = (t: number): Deformacao => {
        const f = achatado(t);
        const u = entre(t, 0.5, 0.95);
        const balanca = t > 0.5 ? Math.sin(u * PI * 4) * (1 - u) * 0.1 : 0;
        return { sx: 1 + 0.38 * f - balanca, sy: 1 - 0.62 * f + balanca, giro: 0 };
    };
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.4,
        passo(t) {
            const d = deformacao(t);
            const x = X(t);
            const perto = Math.max(0, 1 - Math.pow(x / (raio * 1.2), 2));
            const sobe = 2 * raio * d.sy * Math.sqrt(perto); // (a roda sobe por cima do token)
            noMundo(suporte, d, raio, x, raio - RR - sobe, RR);
            roda.rotation = x / RR;
            suporte.visible = t > 0.03 && t < 0.53;
            marca.clear();
            const apaga = 1 - entre(t, 0.55, 0.9);
            if (t > MEIO && apaga > 0) {
                const h = raio * 0.32;
                marca.rect(-raio * 0.95, -h / 2, raio * 1.9, h).fill({ color: 0x2a1e14, alpha: 0.55 * apaga });
                for (let i = -4; i <= 4; i++) marca.moveTo(i * raio * 0.2 - raio * 0.05, -h / 2).lineTo(i * raio * 0.2 + raio * 0.05, h / 2).stroke({ width: raio * 0.05, color: 0x120c08, alpha: 0.6 * apaga });
            }
            for (const p of poeiras) {
                const u = entre(t, p.quando, p.quando + 0.4);
                if (u <= 0) p.x = X(p.quando) - RR * 0.6;
                noMundo(p.g, d, raio, p.x - u * raio * 0.4, raio * (0.85 + p.lado * 0.3) - u * raio * 0.3, raio * (0.3 + 0.35 * u));
                p.g.alpha = u <= 0 || u >= 1 ? 0 : 0.8 * piscada(u);
            }
        },
        vibracao: (t) => (t > 0.18 && t < 0.4 ? raio * 0.03 * Math.sin(t * 140) : 0),
        deformacao,
    };
}

/** PEDRA ELEMENTAL: pedras GIRAM em volta do token, se fecham e BATEM nele formando uma casca; a casca racha e as pedras caem em pedaços, com poeira. */
function danoPedraElemental(raio: number, corDaPedra: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaPedra, 0.5);
    const clarao = disco(raio, 0xffffff);
    clarao.blendMode = "add";
    const rachas = new Graphics();
    fx.addChild(borda, clarao);
    const pedras = Array.from({ length: 8 }, (_, i) => {
        const g = pedraIrregular(i % 2 ? corDaPedra : misturar(corDaPedra, 0x5a4a3a, 0.4));
        fx.addChild(g);
        return { g, a: (i / 8) * PI * 2, cai: sorteio(-0.6, 0.6), tamanho: sorteio(0.26, 0.34) * raio };
    });
    fx.addChild(rachas);
    const BATE = 0.42;
    const QUEBRA = 0.66;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.5,
        passo(t) {
            const fecha = freiando(entre(t, 0.04, BATE));
            const cai = entre(t, QUEBRA, 1);
            rachas.clear();
            for (const p of pedras) {
                const a = p.a + (1 - fecha) * 5 + fecha * 0.0; // (giram cada vez mais devagar até parar na casca)
                const r = raio * (2 - 1.25 * fecha);
                let x = Math.cos(a) * r;
                let y = Math.sin(a) * r * 0.85;
                if (cai > 0) {
                    x += Math.cos(p.a) * raio * 0.6 * cai + p.cai * raio * cai;
                    y += raio * 2.4 * cai * cai - raio * 0.3 * cai;
                }
                p.g.position.set(x, y);
                p.g.rotation = a + cai * p.cai * 6;
                p.g.scale.set(p.tamanho);
                p.g.alpha = entre(t, 0.02, 0.1) * (1 - entre(t, 0.85, 1));
                if (t > BATE + 0.08 && cai <= 0) rachas.moveTo(x - p.tamanho * 0.5, y - p.tamanho * 0.3).lineTo(x, y + p.tamanho * 0.1).lineTo(x + p.tamanho * 0.4, y - p.tamanho * 0.4).stroke({ width: 1.5, color: 0x2a1e14 });
            }
            clarao.alpha = 0.55 * piscada(entre(t, BATE, BATE + 0.12));
            borda.alpha = t < BATE ? 0 : 0.9 * piscada(entre(t, BATE, 1));
        },
        vibracao: (t) => tremor(raio, BATE, 0.62)(t) + tremor(raio, QUEBRA, 0.8)(t) * 0.6,
        deformacao(t) {
            const aperta = piscada(entre(t, BATE - 0.02, QUEBRA + 0.05));
            return { sx: 1 - 0.1 * aperta, sy: 1 - 0.1 * aperta, giro: 0 };
        },
    };
}

/** SÍSMICO: uma RACHADURA corre pelo chão (do lado de quem lançou) até o pé do token, o chão ESTOURA embaixo dele, lascas voam e ele é JOGADO para cima; cai amassando. */
function danoSismico(raio: number, corDaTerra: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const chao = new Graphics();
    atras.addChild(chao);
    const frente = new Graphics();
    fx.addChild(frente);
    const racha: number[] = [];
    for (let i = 0; i <= 12; i++) racha.push(-raio * 3.2 + (raio * 3.2 * i) / 12, sorteio(-0.06, 0.06) * raio);
    const lascas = Array.from({ length: 7 }, (_, i) => {
        const g = pedraIrregular(i % 2 ? corDaTerra : misturar(corDaTerra, 0x4a3420, 0.5), 6);
        (i % 2 ? fx : atras).addChild(g);
        return { g, vx: sorteio(-1.4, 1.4) * raio, sobe: sorteio(1.2, 2.2) * raio, tamanho: sorteio(0.12, 0.22) * raio, gira: sorteio(-8, 8) };
    });
    const ESTOURA = 0.24;
    const voo = (t: number): number => {
        const u = entre(t, ESTOURA, 0.56);
        return u <= 0 || u >= 1 ? 0 : 4 * u * (1 - u);
    };
    const deformacao = (t: number): Deformacao => {
        const amassa = piscada(entre(t, 0.55, 0.72));
        const impulso = piscada(entre(t, ESTOURA - 0.03, ESTOURA + 0.05));
        return { sx: 1 + 0.14 * amassa - 0.06 * impulso, sy: 1 - 0.2 * amassa + 0.1 * impulso, giro: 0, dy: -raio * 0.8 * voo(t) };
    };
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.5,
        passo(t) {
            const d = deformacao(t);
            const [, chaoY] = paraOToken(d, raio, 0, raio);
            const apaga = 1 - entre(t, 0.8, 1);
            const corre = freiando(entre(t, 0, ESTOURA));
            chao.clear();
            frente.clear();
            if (corre > 0 && apaga > 0) {
                const parte = racha.slice(0, Math.max(2, Math.round((racha.length / 2) * corre)) * 2).map((v, i) => (i % 2 ? chaoY + v / d.sy : v / d.sx));
                chao.poly(parte, false).stroke({ width: raio * 0.1, color: 0x1a120a, alpha: apaga, cap: "round", join: "round" });
                chao.poly(parte, false).stroke({ width: raio * 0.035, color: corDaTerra, alpha: apaga, cap: "round", join: "round" });
            }
            const estoura = entre(t, ESTOURA, ESTOURA + 0.3);
            if (estoura > 0 && apaga > 0) {
                const r = raio * (0.6 + 1.1 * freiando(estoura));
                chao.ellipse(0, chaoY, r / d.sx, (r * 0.3) / d.sy).fill({ color: 0x2a1e12, alpha: 0.6 * (1 - estoura) * apaga });
                frente.ellipse(0, chaoY, (r * 1.1) / d.sx, (r * 0.33) / d.sy).stroke({ width: raio * 0.08, color: misturar(corDaTerra, 0xffffff, 0.3), alpha: 0.7 * (1 - estoura) });
            }
            for (const l of lascas) {
                const u = entre(t, ESTOURA, ESTOURA + 0.5);
                noMundo(l.g, d, raio, l.vx * u, raio - l.sobe * u + raio * 2.8 * u * u, l.tamanho);
                l.g.rotation = l.gira * u;
                l.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - entre(u, 0.75, 1);
            }
        },
        vibracao: (t) => (t > ESTOURA - 0.05 && t < ESTOURA + 0.05 ? raio * 0.06 * Math.sin(t * 160) : 0) + tremor(raio, 0.56, 0.75)(t),
        deformacao,
    };
}

/** PUTREFAÇÃO: MANCHAS DE MOFO brotam e se espalham pelo token, que escurece, murcha e ESCORRE (gotas caem); três MOSCAS zumbem em volta da cabeça. */
function danoDePutrefacao(raio: number, corDoMofo: number): EfeitoDeVida {
    const fx = new Container();
    const podre = disco(raio, 0x4a4010);
    const borda = vinheta(raio, corDoMofo, 0.6);
    fx.addChild(podre, borda);
    const manchas = Array.from({ length: 9 }, () => {
        const pontos: number[] = [];
        for (let k = 0; k < 9; k++) {
            const a = (k / 9) * PI * 2;
            const r = sorteio(0.7, 1);
            pontos.push(Math.cos(a) * r, Math.sin(a) * r);
        }
        const g = new Graphics().poly(pontos).fill({ color: corDoMofo, alpha: 0.85 }).circle(0, 0, 0.45).fill({ color: misturar(corDoMofo, 0x1a1a04, 0.6), alpha: 0.8 }).circle(0.3, -0.25, 0.12).fill({ color: 0xe0e8a0, alpha: 0.6 });
        fx.addChild(g);
        const a = sorteio(0, PI * 2);
        const d = Math.sqrt(Math.random()) * raio * 0.65;
        return { g, x: Math.cos(a) * d, y: Math.sin(a) * d, atraso: sorteio(0.05, 0.4), tamanho: sorteio(0.12, 0.22) * raio };
    });
    const gotas = Array.from({ length: 3 }, (_, i) => {
        const g = gota(misturar(corDoMofo, 0x3a2a08, 0.3));
        fx.addChild(g);
        return { g, x: (i - 1) * raio * 0.4 + sorteio(-0.1, 0.1) * raio, atraso: 0.4 + i * 0.1 };
    });
    const moscas = Array.from({ length: 3 }, (_, i) => {
        const g = new Graphics();
        fx.addChild(g);
        return { g, fase: i * 2.1, velocidade: sorteio(14, 20) };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.6,
        passo(t) {
            const apaga = 1 - entre(t, 0.82, 1);
            podre.alpha = 0.4 * Math.min(1, entre(t, 0.05, 0.5) * 1.5) * apaga;
            borda.alpha = 0.8 * piscada(entre(t, 0.05, 1));
            for (const m of manchas) {
                const u = freiando(entre(t, m.atraso, m.atraso + 0.35));
                m.g.position.set(m.x, m.y);
                m.g.scale.set(m.tamanho * u);
                m.g.alpha = apaga;
            }
            for (const g of gotas) {
                const u = entre(t, g.atraso, g.atraso + 0.4);
                g.g.position.set(g.x, raio * 0.8 + u * u * raio * 0.9);
                g.g.scale.set(raio * 0.12 * Math.min(1, u * 3));
                g.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - entre(u, 0.7, 1);
            }
            for (const m of moscas) {
                const a = t * m.velocidade + m.fase;
                const x = Math.cos(a) * raio * 0.85 + Math.sin(a * 2.7) * raio * 0.15;
                const y = -raio * 1.05 + Math.sin(a * 1.6) * raio * 0.22;
                const bate = Math.abs(Math.sin(t * 260 + m.fase));
                m.g.clear();
                const aparece = entre(t, 0.1, 0.25) * apaga;
                if (aparece > 0)
                    m.g
                        .ellipse(x - raio * 0.05, y - raio * 0.05, raio * 0.06, raio * 0.035 * bate)
                        .ellipse(x + raio * 0.05, y - raio * 0.05, raio * 0.06, raio * 0.035 * bate)
                        .fill({ color: 0xffffff, alpha: 0.7 * aparece })
                        .circle(x, y, raio * 0.05)
                        .fill({ color: 0x101010, alpha: aparece });
            }
        },
        vibracao: parado,
        deformacao(t) {
            const murcha = piscada(entre(t, 0.15, 1));
            return { sx: 1 + 0.06 * murcha, sy: 1 - 0.1 * murcha, giro: 0 };
        },
    };
}

/** VÁCUO: um PONTO ESCURO aparece no meio do token e SUGA tudo: riscos de ar correm para dentro e o token se CONTRAI; o vácuo se fecha num ESTALO e o token volta de uma vez. */
function danoDeVacuo(raio: number, corDoVacuo: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDoVacuo, 0.5);
    const riscos = new Graphics();
    const buraco = new Graphics();
    const onda = new Graphics().circle(0, 0, 1).stroke({ width: 0.08, color: 0xffffff });
    fx.addChild(borda, riscos, buraco, onda);
    const ar = Array.from({ length: 16 }, () => ({ a: sorteio(0, PI * 2), atraso: sorteio(0.05, 0.45), longe: sorteio(1.4, 2) }));
    const ESTALO = 0.6;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.3,
        passo(t) {
            const abre = freiando(entre(t, 0.04, 0.3)) * (1 - entre(t, ESTALO - 0.06, ESTALO));
            buraco.clear();
            if (abre > 0) {
                const r = raio * 0.32 * abre;
                buraco.circle(0, 0, r * 1.5).fill({ color: corDoVacuo, alpha: 0.35 }).circle(0, 0, r).fill(0x05040c);
                for (let i = 0; i < 3; i++) {
                    const a = t * 14 + (i * PI * 2) / 3;
                    buraco.arc(0, 0, r * 1.25, a, a + 1.4).stroke({ width: raio * 0.04, color: misturar(corDoVacuo, 0xffffff, 0.4) });
                }
            }
            riscos.clear();
            for (const a of ar) {
                const u = entre(t, a.atraso, a.atraso + 0.22);
                if (u <= 0 || u >= 1) continue;
                const d1 = raio * a.longe * (1 - u * u);
                const d2 = d1 + raio * 0.35 * (1 - u);
                riscos.moveTo(Math.cos(a.a) * d2, Math.sin(a.a) * d2).lineTo(Math.cos(a.a) * d1, Math.sin(a.a) * d1).stroke({ width: raio * 0.04, color: misturar(corDoVacuo, 0xffffff, 0.5), alpha: piscada(u), cap: "round" });
            }
            const o = entre(t, ESTALO, ESTALO + 0.25);
            onda.scale.set(raio * (0.3 + 1.2 * freiando(o)));
            onda.alpha = o <= 0 || o >= 1 ? 0 : 1 - o;
            borda.alpha = 0.85 * piscada(entre(t, 0.05, 0.9));
        },
        vibracao: (t) => (t > 0.3 && t < ESTALO ? raio * 0.02 * Math.sin(t * 150) : 0),
        deformacao(t) {
            const suga = freiando(entre(t, 0.08, ESTALO - 0.04));
            const volta = entre(t, ESTALO, 1);
            const pulo = t >= ESTALO ? 0.12 * Math.sin(volta * PI * 3) * (1 - volta) : 0;
            const s = t < ESTALO ? 1 - 0.28 * suga : 1 + pulo;
            return { sx: s, sy: s, giro: t < ESTALO ? 0.15 * suga : 0 };
        },
    };
}

/** DESINTEGRAÇÃO: um RAIO VERDE atravessa o token (do lado de quem lançou); PEDACINHOS QUADRADOS se soltam dele e somem no ar, levados para o lado de lá; o token pisca e encolhe. */
function danoDeDesintegracao(raio: number, corDoRaio: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDoRaio, 0.55);
    const feixe = new Graphics();
    feixe.blendMode = "add";
    const pedacos = new Graphics();
    fx.addChild(borda, pedacos, feixe);
    const lista = Array.from({ length: 34 }, (_, i) => {
        const a = sorteio(0, PI * 2);
        const d = Math.sqrt(Math.random()) * raio * 0.95;
        return { x: Math.cos(a) * d, y: Math.sin(a) * d, atraso: sorteio(0.12, 0.6), vx: sorteio(0.8, 1.8) * raio, vy: sorteio(-1, 0.2) * raio, lado: sorteio(0.06, 0.12) * raio, cor: [corDoRaio, 0xffffff, 0x2a2a2a][i % 3] };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.3,
        passo(t) {
            const liga = entre(t, 0.02, 0.08) * (1 - entre(t, 0.45, 0.6));
            feixe.clear();
            if (liga > 0) {
                const h = raio * 0.24 * (0.85 + 0.15 * Math.sin(t * 90));
                feixe.rect(-raio * 4, -h, raio * 8, h * 2).fill({ color: corDoRaio, alpha: 0.35 * liga }).rect(-raio * 4, -h * 0.4, raio * 8, h * 0.8).fill({ color: 0xffffff, alpha: 0.85 * liga });
            }
            pedacos.clear();
            for (const p of lista) {
                const u = entre(t, p.atraso, p.atraso + 0.35);
                if (u <= 0 || u >= 1) continue;
                const x = p.x + p.vx * u;
                const y = p.y + p.vy * u;
                const l = p.lado * (1 - u);
                pedacos.rect(x - l / 2, y - l / 2, l, l).fill({ color: p.cor, alpha: 1 - u });
            }
            borda.alpha = 0.95 * piscada(entre(t, 0.04, 0.9));
        },
        vibracao: tremor(raio, 0.04, 0.6),
        deformacao(t) {
            const some = piscada(entre(t, 0.1, 0.95));
            return { sx: 1 - 0.1 * some + 0.03 * Math.sin(t * 70) * some, sy: 1 - 0.1 * some, giro: 0 };
        },
    };
}

/** BEIJO (dano): uns LÁBIOS grandes chegam e ESTALAM um beijo no token, deixando a marca de batom; um CORAÇÃO aparece sobre ele e PARTE ao meio; o token fica corado e tonto. */
function danoDeBeijo(raio: number, corDoBatom: number): EfeitoDeVida {
    const fx = new Container();
    const corado = new Graphics().ellipse(-0.45, 0.2, 0.22, 0.12).ellipse(0.45, 0.2, 0.22, 0.12).fill({ color: 0xff6a8a, alpha: 0.55 });
    corado.scale.set(raio);
    const marca = labios(corDoBatom, 0.75);
    const boca = labios(corDoBatom);
    const onda = new Graphics().circle(0, 0, 1).stroke({ width: 0.07, color: 0xff9ac0 });
    const esquerda = metadeDoCoracao(0xff2a5a, -1);
    const direita = metadeDoCoracao(0xff2a5a, 1);
    fx.addChild(corado, marca, onda, boca, esquerda, direita);
    const BEIJA = 0.2;
    const PARTE = 0.5;
    const ONDE = { x: raio * 0.22, y: raio * 0.12 };
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.5,
        passo(t) {
            const chega = freiando(entre(t, 0.02, BEIJA));
            boca.position.set(ONDE.x + raio * 0.9 * (1 - chega), ONDE.y - raio * 0.7 * (1 - chega));
            boca.scale.set(raio * (0.9 - 0.45 * chega) * (1 + 0.15 * piscada(entre(t, BEIJA - 0.04, BEIJA + 0.06))));
            boca.rotation = -0.3;
            boca.alpha = Math.min(1, chega * 3) * (1 - entre(t, BEIJA + 0.02, BEIJA + 0.12));
            marca.position.set(ONDE.x, ONDE.y);
            marca.rotation = -0.3;
            marca.scale.set(raio * 0.45);
            marca.alpha = t < BEIJA ? 0 : 1 - entre(t, 0.8, 1);
            const o = entre(t, BEIJA, BEIJA + 0.2);
            onda.position.set(ONDE.x, ONDE.y);
            onda.scale.set(raio * (0.2 + 0.8 * o));
            onda.alpha = o <= 0 || o >= 1 ? 0 : 1 - o;
            corado.alpha = piscada(entre(t, BEIJA, 1));
            // O CORAÇÃO: aparece inteiro sobre a cabeça e PARTE em duas metades que caem.
            const aparece = freiando(entre(t, BEIJA + 0.05, PARTE - 0.1));
            const cai = entre(t, PARTE, 0.95);
            for (const [metade, lado] of [
                [esquerda, -1],
                [direita, 1],
            ] as const) {
                metade.position.set(lado * raio * 0.5 * cai, -raio * 1.35 + raio * 1.2 * cai * cai);
                metade.rotation = lado * cai * 0.9;
                metade.scale.set(raio * 0.38 * aparece);
                metade.alpha = aparece * (1 - entre(cai, 0.6, 1));
            }
        },
        vibracao: tremor(raio, BEIJA, 0.45),
        deformacao(t) {
            const tonto = entre(t, PARTE, 1);
            const estalo = piscada(entre(t, BEIJA - 0.02, BEIJA + 0.1));
            return { sx: 1 - 0.06 * estalo, sy: 1 + 0.04 * estalo, giro: 0.12 * Math.sin(tonto * PI * 4) * (1 - tonto) };
        },
    };
}

/** INFERNAL (dano): o chão se abre num CÍRCULO DE BRASA no pé do token e uma COLUNA DE FOGO do inferno sobe e o engole; fumaça preta sobe por cima; o token fica tostado e treme. */
function danoInfernal(raio: number, corDoFogo: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const PE = raio * 0.95;
    const buraco = new Graphics();
    atras.addChild(buraco);
    const tostado = disco(raio, 0x1a0804);
    const borda = vinheta(raio, corDoFogo, 0.6);
    fx.addChild(tostado, borda);
    const chamas = Array.from({ length: 24 }, (_, i) => {
        const g = chama([corDoFogo, 0xffc040, 0x9a1008][i % 3], 0.9);
        g.blendMode = "add";
        (i % 2 ? fx : atras).addChild(g);
        return { g, x: sorteio(-0.75, 0.75) * raio, atraso: sorteio(0.1, 0.55), tamanho: sorteio(0.5, 0.85) * raio, altura: sorteio(2.0, 2.9) * raio };
    });
    const fumacas = Array.from({ length: 5 }, () => {
        const g = nuvem(0x140c0a, 0.75);
        fx.addChild(g);
        return { g, x: sorteio(-0.5, 0.5) * raio, atraso: sorteio(0.3, 0.55) };
    });
    const brasas = new Graphics();
    brasas.blendMode = "add";
    fx.addChild(brasas);
    const pontos = Array.from({ length: 14 }, () => ({ x: sorteio(-1, 1) * raio, atraso: sorteio(0.2, 0.75), sobe: sorteio(1.2, 2) * raio }));
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.5,
        passo(t) {
            const abre = freiando(entre(t, 0, 0.14)) * (1 - entre(t, 0.8, 1));
            buraco.clear();
            if (abre > 0)
                buraco
                    .ellipse(0, PE, raio * 1.2 * abre, raio * 0.34 * abre)
                    .fill({ color: 0x2a0404 })
                    .ellipse(0, PE, raio * 1.2 * abre, raio * 0.34 * abre)
                    .stroke({ width: raio * 0.08, color: corDoFogo })
                    .ellipse(0, PE, raio * 0.8 * abre, raio * 0.2 * abre)
                    .fill({ color: 0xffa030, alpha: 0.8 });
            for (const c of chamas) {
                const u = entre(t, c.atraso, c.atraso + 0.32);
                c.g.position.set(c.x + Math.sin(u * 7 + c.x) * raio * 0.08, PE - c.altura * u);
                c.g.scale.set(c.tamanho * (1 - 0.45 * u), c.tamanho * (1.3 - 0.4 * u));
                c.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
            for (const f of fumacas) {
                const u = entre(t, f.atraso, f.atraso + 0.45);
                f.g.position.set(f.x, -raio * 1.2 - u * raio * 1.1);
                f.g.scale.set(raio * (0.3 + 0.4 * u));
                f.g.alpha = u <= 0 || u >= 1 ? 0 : 0.85 * piscada(u);
            }
            brasas.clear();
            for (const p of pontos) {
                const u = entre(t, p.atraso, p.atraso + 0.3);
                if (u > 0 && u < 1) brasas.circle(p.x + Math.sin(u * 9) * raio * 0.1, PE - p.sobe * u, raio * 0.04).fill({ color: 0xffb040, alpha: 1 - u });
            }
            tostado.alpha = 0.45 * piscada(entre(t, 0.2, 1));
            borda.alpha = 0.95 * piscada(entre(t, 0.1, 0.95));
        },
        vibracao: tremor(raio, 0.15, 0.75),
        deformacao(t) {
            const p = piscada(entre(t, 0.15, 0.85));
            return { sx: 1 - 0.05 * p, sy: 1 + 0.05 * p + 0.02 * Math.sin(t * 50) * p, giro: 0 };
        },
    };
}

/** SOMBRAS: a SOMBRA do token se LEVANTA do chão atrás dele (de olhos acesos), maior que ele, e o RASGA com três garras escuras; depois afunda de volta no chão. */
function danoDeSombras(raio: number, corDosOlhos: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const PE = raio * 0.95;
    const mancha = new Graphics().ellipse(0, 0, 1, 0.3).fill({ color: 0x0a0414, alpha: 0.85 });
    const vulto = new Container();
    const corpo = new Graphics()
        .moveTo(-1, 0)
        .bezierCurveTo(-1.1, -1.2, -0.7, -2.2, 0, -2.2)
        .bezierCurveTo(0.7, -2.2, 1.1, -1.2, 1, 0)
        .fill({ color: 0x0c0618, alpha: 0.92 })
        .stroke({ width: 0.05, color: corDosOlhos, alpha: 0.7 }); // (a borda roxa: senão some no fundo escuro)
    const olhos = new Graphics().ellipse(-0.35, -1.8, 0.16, 0.08).ellipse(0.35, -1.8, 0.16, 0.08).fill(misturar(corDosOlhos, 0xffffff, 0.4)); // (acima da cabeça do token)
    vulto.addChild(corpo, olhos);
    atras.addChild(mancha, vulto);
    const escuro = disco(raio, 0x0a0414);
    const borda = vinheta(raio, corDosOlhos, 0.5);
    fx.addChild(escuro, borda);
    const garras = [-0.35, 0, 0.35].map((lado) => {
        const c = raio * 2;
        const g = lamina(c, raio * 0.09, corDosOlhos);
        g.tint = 0x2a1048;
        g.rotation = (PI * 3) / 4 - 0.1;
        g.position.set(raio * 0.75 + lado * raio * 0.6, -raio * 0.75 + lado * raio * 0.6);
        g.scale.x = 0;
        fx.addChild(g);
        return g;
    });
    const RASGA = 0.42;
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.5,
        passo(t) {
            const levanta = freiando(entre(t, 0.05, 0.35)) * (1 - freiando(entre(t, 0.72, 0.95)));
            mancha.position.set(0, PE);
            mancha.scale.set(raio * (1.1 + 0.2 * levanta));
            mancha.alpha = entre(t, 0, 0.08) * (1 - entre(t, 0.9, 1));
            vulto.position.set(-raio * 0.2, PE);
            vulto.scale.set(raio * 1.05, raio * 1.3 * levanta);
            vulto.alpha = Math.min(1, levanta * 2);
            olhos.alpha = entre(t, 0.25, 0.32) * (1 - entre(t, 0.7, 0.8));
            garras.forEach((g, i) => {
                const de = RASGA + i * 0.04;
                g.scale.x = freiando(entre(t, de, de + 0.1));
                g.alpha = t < de ? 0 : 1 - entre(t, de + 0.15, de + 0.4);
            });
            escuro.alpha = 0.5 * piscada(entre(t, 0.15, 0.95));
            borda.alpha = t < RASGA ? 0.4 * entre(t, 0.15, RASGA) : 0.9 * (1 - entre(t, RASGA, 1));
        },
        vibracao: tremor(raio, RASGA, 0.75),
        deformacao(t) {
            const p = piscada(entre(t, RASGA, 0.7));
            return { sx: 1 - 0.06 * p, sy: 1 - 0.04 * p, giro: -0.08 * p };
        },
    };
}

// ---------------------------------------------------------------------
// CURA
// ---------------------------------------------------------------------

/** BEIJO (cura): um beijo ESTALA de leve no token, deixando a marca de batom que brilha; CORAÇÕES sobem balançando e o token brilha rosado e fica contente (incha um pouco). */
function curaDeBeijo(raio: number, corDoBeijo: number): EfeitoDeVida {
    const fx = new Container();
    const brilho = disco(raio, corDoBeijo);
    brilho.blendMode = "add";
    const marca = labios(0xff3a7a, 0.8);
    const boca = labios(0xff3a7a);
    const onda = new Graphics().circle(0, 0, 1).stroke({ width: 0.06, color: 0xffc0dc });
    fx.addChild(brilho, marca, onda, boca);
    const coracoes = Array.from({ length: 6 }, (_, i) => {
        const g = coracaoDeBeijo([0xff4f8a, 0xff8ab8, 0xff2a5a][i % 3]);
        fx.addChild(g);
        return { g, x: sorteio(-0.8, 0.8) * raio, atraso: 0.25 + i * 0.07, tamanho: sorteio(0.14, 0.22) * raio };
    });
    const BEIJA = 0.18;
    const ONDE = { x: -raio * 0.25, y: raio * 0.1 };
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_TIPO,
        passo(t) {
            const chega = freiando(entre(t, 0.02, BEIJA));
            boca.position.set(ONDE.x - raio * 0.6 * (1 - chega), ONDE.y - raio * 0.6 * (1 - chega));
            boca.scale.set(raio * (0.7 - 0.3 * chega));
            boca.rotation = 0.25;
            boca.alpha = Math.min(1, chega * 3) * (1 - entre(t, BEIJA, BEIJA + 0.1));
            marca.position.set(ONDE.x, ONDE.y);
            marca.rotation = 0.25;
            marca.scale.set(raio * 0.4);
            marca.alpha = t < BEIJA ? 0 : 1 - entre(t, 0.8, 1);
            const o = entre(t, BEIJA, BEIJA + 0.25);
            onda.position.set(ONDE.x, ONDE.y);
            onda.scale.set(raio * (0.2 + 0.9 * o));
            onda.alpha = o <= 0 || o >= 1 ? 0 : 1 - o;
            for (const c of coracoes) {
                const u = entre(t, c.atraso, c.atraso + 0.5);
                c.g.position.set(c.x + Math.sin(u * 7 + c.x) * raio * 0.12, -raio * 0.2 - u * raio * 1.4);
                c.g.scale.set(c.tamanho * Math.min(1, u * 4));
                c.g.rotation = Math.sin(u * 7 + c.x) * 0.2;
                c.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - entre(u, 0.7, 1);
            }
            brilho.alpha = 0.4 * piscada(entre(t, BEIJA, 1));
        },
        vibracao: parado,
        deformacao(t) {
            const contente = piscada(entre(t, BEIJA, 0.9));
            return { sx: 1 + 0.06 * contente, sy: 1 + 0.06 * contente + 0.03 * Math.sin(t * 30) * contente, giro: 0 };
        },
    };
}

/** INFERNAL (cura): CHAMAS do inferno sobem em volta do token e o envolvem SEM QUEIMAR; ele fica em brasa, BRILHA alaranjado e renasce: as brasas sobem e ele esfria, mais forte. */
function curaInfernal(raio: number, corDoFogo: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const PE = raio * 0.95;
    const circulo = new Graphics();
    atras.addChild(circulo);
    const brasa = disco(raio, corDoFogo);
    brasa.blendMode = "add";
    fx.addChild(brasa);
    const chamas = Array.from({ length: 12 }, (_, i) => {
        const g = chama(i % 2 ? corDoFogo : 0x8a0c08, 0.85);
        g.blendMode = "add";
        const frente = i % 2 === 0;
        (frente ? fx : atras).addChild(g);
        return { g, a: (i / 12) * PI * 2, atraso: sorteio(0.05, 0.35) };
    });
    const brasas = new Graphics();
    brasas.blendMode = "add";
    fx.addChild(brasas);
    const pontos = Array.from({ length: 18 }, () => ({ x: sorteio(-0.8, 0.8) * raio, y: sorteio(-0.6, 0.6) * raio, atraso: sorteio(0.55, 0.8) }));
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_CURA_TIPO * 1.25,
        passo(t) {
            const acende = freiando(entre(t, 0, 0.15)) * (1 - entre(t, 0.85, 1));
            circulo.clear();
            if (acende > 0) circulo.ellipse(0, PE, raio * 1.15, raio * 0.32).fill({ color: 0x2a0606, alpha: 0.7 * acende }).ellipse(0, PE, raio * 1.15, raio * 0.32).stroke({ width: raio * 0.06, color: corDoFogo, alpha: acende });
            for (const c of chamas) {
                const u = entre(t, c.atraso, c.atraso + 0.45);
                const a = c.a + u * 3; // (sobem girando em volta)
                c.g.position.set(Math.cos(a) * raio * 0.95, PE - u * raio * 1.9 + Math.sin(a) * raio * 0.2);
                c.g.scale.set(raio * 0.3 * (1 - 0.4 * u), raio * 0.45 * (1 - 0.3 * u));
                c.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
            brasas.clear();
            for (const p of pontos) {
                const u = entre(t, p.atraso, p.atraso + 0.25);
                if (u > 0 && u < 1) brasas.circle(p.x, p.y - u * raio * 1.2, raio * 0.045).fill({ color: 0xffb040, alpha: 1 - u });
            }
            brasa.alpha = 0.55 * piscada(entre(t, 0.25, 1)); // (um brilho só, lento: em brasa e depois esfria)
        },
        vibracao: parado,
        deformacao(t) {
            const renasce = piscada(entre(t, 0.5, 0.9));
            return { sx: 1 + 0.07 * renasce, sy: 1 + 0.07 * renasce, giro: 0 };
        },
    };
}

/** Os tipos desta leva (null = não é daqui: animacoesDeVida.ts procura nas outras). */
export function montarEfeitoExtra(efeito: "dano" | "cura", tipo: string | null | undefined, raio: number): EfeitoDeVida | null {
    if (efeito === "dano") {
        const c = (id: string): number => cor(TIPOS_DE_DANO, id, COR_DANO);
        switch (tipo) {
            case "zarabatana":
                return danoDeZarabatana(raio, c("zarabatana"));
            case "atropelamento":
                return danoDeAtropelamento(raio, c("atropelamento"));
            case "pedra-elemental":
                return danoPedraElemental(raio, c("pedra-elemental"));
            case "sismico":
                return danoSismico(raio, c("sismico"));
            case "putrefacao":
                return danoDePutrefacao(raio, c("putrefacao"));
            case "vacuo":
                return danoDeVacuo(raio, c("vacuo"));
            case "desintegracao":
                return danoDeDesintegracao(raio, c("desintegracao"));
            case "beijo":
                return danoDeBeijo(raio, c("beijo"));
            case "infernal":
                return danoInfernal(raio, c("infernal"));
            case "sombras":
                return danoDeSombras(raio, c("sombras"));
        }
        return null;
    }
    const c = (id: string): number => cor(TIPOS_DE_CURA, id, COR_CURA);
    switch (tipo) {
        case "beijo":
            return curaDeBeijo(raio, c("beijo"));
        case "infernal":
            return curaInfernal(raio, c("infernal"));
    }
    return null;
}
