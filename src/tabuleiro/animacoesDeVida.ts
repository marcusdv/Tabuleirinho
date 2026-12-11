// =====================================================================
// AS ANIMAÇÕES DE VIDA NO TOKEN (PixiJS): o que aparece quando um token recebe DANO ou CURA. Desde 11/12/2026 (pedido do dono) cada TIPO de dano ou de cura tem a sua
// animação, escolhida pela etiqueta da rolagem (`{dano:fogo}`, `{cura:luz}`; as listas TIPOS_DE_DANO e TIPOS_DE_CURA ficam em config.ts). Sem tipo, vale a animação COMUM
// (dano: a piscada vermelha nas bordas, um corte e o tremor; cura: a piscada verde com as barrinhas subindo).
//
// Este módulo só MONTA o desenho e diz como ele muda com o tempo: quem o põe no token e o faz andar é o tabuleiro/tokens.ts (`animarVida`) e, nas Instruções das fichas,
// a página Tags (ui/exemplosDeTags.ts), que usa ESTE MESMO código para o exemplo ser igual ao do jogo.
// Tudo é desenhado em volta do CENTRO do token (0, 0), em pixels do mundo; `raio` é o raio do token. `t` vai de 0 (começo) a 1 (fim).
// Além do desenho, uma animação pode MEXER NO TOKEN: o tremor (`vibracao`) e a DEFORMAÇÃO (`deformacao`: achatar, esticar, girar; o esmagamento achata e volta).
// =====================================================================

import { Container, Graphics } from "pixi.js";
import {
    BARRAS_DA_CURA,
    COMPRIMENTO_CORTE_DANO,
    COR_CURA,
    COR_DANO,
    FRACAO_CORTE_DANO,
    LARGURA_CORTE_DANO,
    MS_ANIMACAO_CURA,
    MS_ANIMACAO_CURA_LONGA,
    MS_ANIMACAO_CURA_TIPO,
    MS_ANIMACAO_DANO,
    MS_ANIMACAO_DANO_LONGA,
    MS_EXTRA_ANIMACAO_VIDA,
    TIPOS_DE_CURA,
    TIPOS_DE_DANO,
} from "../config";

export { aplicarDeformacao, sortearTipo, type Deformacao, type EfeitoDeVida } from "./animacoesBase";
import { type EfeitoDeVida, cor, entre, piscada, freiando, sorteio, misturar, vinheta, disco, tremor, parado, estrela, notaMusical, lamina, sortearTipo } from "./animacoesBase";
import { montarEfeitoExtra } from "./animacoesDeVidaExtras";
import { montarEfeitoMais } from "./animacoesDeVidaMais";
import { montarEfeitoRefeito } from "./animacoesDeVidaRefeitas";

// ---------------------------------------------------------------------
// DANO
// ---------------------------------------------------------------------

/** COMUM (sem tipo) e os CORTES: a vinheta vermelha, os cortes (um por ângulo, um depois do outro) e o tremor. */
function danoDeCorte(raio: number, angulos: readonly number[], corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda);
    fx.addChild(borda);
    const c = raio * COMPRIMENTO_CORTE_DANO;
    const laminas = angulos.map((angulo) => {
        const g = lamina(c, raio * LARGURA_CORTE_DANO, corDaBorda);
        g.rotation = angulo;
        g.position.set((-Math.cos(angulo) * c) / 2, (-Math.sin(angulo) * c) / 2); // (o meio da lâmina passa pelo centro)
        g.scale.x = 0;
        fx.addChild(g);
        return g;
    });
    return {
        fx,
        duracao: angulos.length > 1 ? MS_ANIMACAO_DANO_LONGA * 0.8 : MS_ANIMACAO_DANO,
        passo(t) {
            borda.alpha = 0.95 * piscada(t);
            laminas.forEach((g, i) => {
                const inicio = i * 0.18;
                g.scale.x = freiando(entre(t, inicio, inicio + FRACAO_CORTE_DANO)); // a lâmina "corre"...
                g.alpha = t < inicio ? 0 : t <= inicio + FRACAO_CORTE_DANO ? 1 : 1 - entre(t, inicio + FRACAO_CORTE_DANO, 1); // ...e depois some
            });
        },
        vibracao: tremor(raio, 0, angulos.length > 1 ? 1.2 : 1),
    };
}

/** FLECHA (de volta a UMA animação só em 11/12/2026, pedido do dono; as 5 variações sorteadas saíram): voa de fora (cima à esquerda) até cravar no token; no impacto, a vinheta pisca e o token treme. */
function danoDeFlecha(raio: number, corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda);
    borda.alpha = 0;
    fx.addChild(borda);
    const flecha = new Graphics();
    const haste = raio * 1.3;
    const ponta = raio * 0.28;
    flecha.moveTo(-haste, 0).lineTo(0, 0).stroke({ width: Math.max(2, raio * 0.07), color: 0x8a5a2b }); // a haste de madeira
    flecha.poly([0, -ponta * 0.45, ponta, 0, 0, ponta * 0.45]).fill(0xd8d8e0).stroke({ width: 1, color: 0x55555f }); // a ponta de metal
    for (const lado of [-1, 1]) flecha.poly([-haste, 0, -haste + raio * 0.3, 0, -haste - raio * 0.05, lado * raio * 0.18]).fill(0xf2f2f2); // as penas
    const angulo = Math.PI / 4; // (aponta para baixo à direita)
    const dx = Math.cos(angulo);
    const dy = Math.sin(angulo);
    const inicio = { x: -dx * raio * 2.6, y: -dy * raio * 2.6 };
    const fim = { x: -dx * raio * 0.55, y: -dy * raio * 0.55 }; // (a ponta para um pouco depois do centro)
    fx.addChild(flecha);
    // (2ª versão do tempo, pedido do dono: "parecer que a flecha alcançou no momento que foi disparada"): ela só APARECE perto do instante em que quem lança solta a corda
    // e voa rápida até cravar logo depois; antes, ela voava desde o começo e chegava no alvo antes de sair do arco.
    const APARECE = 0.07;
    const IMPACTO = 0.15;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            const voo = Math.pow(entre(t, APARECE, IMPACTO), 1.4); // (rápida, acelerando um pouco)
            flecha.position.set(inicio.x + (fim.x - inicio.x) * voo, inicio.y + (fim.y - inicio.y) * voo);
            const depois = entre(t, IMPACTO, 1);
            flecha.rotation = angulo + (t > IMPACTO ? Math.sin(depois * Math.PI * 6) * 0.12 * (1 - depois) : 0); // (balança ao cravar)
            flecha.alpha = t < APARECE ? 0 : t < 0.7 ? 1 : 1 - entre(t, 0.7, 1);
            borda.alpha = t < IMPACTO ? 0 : 0.95 * piscada(entre(t, IMPACTO, 0.75));
        },
        vibracao: tremor(raio, IMPACTO),
    };
}

/** CONCUSSÃO: uma onda branca de impacto, o token balança amassando (de lado e de cima) e três estrelinhas giram sobre a cabeça dele, como quem ficou tonto. */
function danoDeConcussao(raio: number, corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda, 0.45);
    const onda = new Graphics().circle(0, 0, 1).stroke({ width: 0.1, color: 0xffffff });
    fx.addChild(borda, onda);
    const estrelas = Array.from({ length: 3 }, () => {
        const g = estrela(5, 0.45, 0xffe14d);
        g.scale.set(raio * 0.16);
        fx.addChild(g);
        return g;
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.2,
        passo(t) {
            borda.alpha = 0.8 * piscada(entre(t, 0, 0.5));
            const u = entre(t, 0, 0.4);
            onda.scale.set(raio * (0.4 + 1.1 * freiando(u)));
            onda.alpha = u >= 1 ? 0 : 1 - u;
            estrelas.forEach((g, i) => {
                const a = t * Math.PI * 4 + (i / 3) * Math.PI * 2; // (giram numa elipse sobre a cabeça)
                g.position.set(Math.cos(a) * raio * 0.55, -raio * 0.95 + Math.sin(a) * raio * 0.16);
                g.rotation = t * 6;
                g.alpha = entre(t, 0.15, 0.3) * (1 - entre(t, 0.8, 1));
            });
        },
        vibracao: tremor(raio, 0, 0.6),
        deformacao(t) {
            const u = entre(t, 0, 0.7);
            const balanco = Math.sin(u * Math.PI * 5) * (1 - u); // (balança e vai parando)
            return { sx: 1 + 0.14 * balanco, sy: 1 - 0.14 * balanco, giro: 0.06 * Math.sin(u * Math.PI * 4) * (1 - u) };
        },
    };
}

/** MORDIDA: duas fileiras de dentes (a de cima e a de baixo) fecham no token; ao morder, a vinheta pisca, o token amassa um pouco e treme, e fica a marca dos dentes. */
function danoDeMordida(raio: number, corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda);
    fx.addChild(borda);
    // A marca: dois arcos de furinhos vermelho-escuros, onde os dentes entraram.
    const marca = new Graphics();
    for (const lado of [-1, 1]) {
        for (let i = 0; i < 6; i++) {
            const x = (-0.55 + (1.1 * i) / 5) * raio;
            marca.ellipse(x, lado * (raio * 0.22 - raio * 0.12 * Math.pow(x / raio, 2)), raio * 0.05, raio * 0.08).fill(0x6a0000);
        }
    }
    marca.alpha = 0;
    fx.addChild(marca);
    /** Uma fileira de dentes apontando para BAIXO (a de baixo é ela espelhada), com a gengiva. */
    const fileira = (): Container => {
        const c = new Container();
        const gengiva = new Graphics().roundRect(-raio * 0.85, -raio * 0.16, raio * 1.7, raio * 0.18, raio * 0.08).fill(0x9c2a3a);
        const dentes = new Graphics();
        const quantos = 6;
        const largura = (raio * 1.6) / quantos;
        for (let i = 0; i < quantos; i++) {
            const x = -raio * 0.8 + largura * i;
            const comprido = i === 0 || i === quantos - 1 ? 0.42 : 0.3; // (os caninos, nas pontas, são maiores)
            dentes.poly([x, 0, x + largura, 0, x + largura / 2, raio * comprido]).fill(0xfbf8ee).stroke({ width: 1, color: 0xb8b0a0 });
        }
        c.addChild(gengiva, dentes);
        fx.addChild(c);
        return c;
    };
    const cima = fileira();
    const baixo = fileira();
    baixo.scale.y = -1;
    const MORDE = 0.3;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            // A distância de cada fileira ao centro: vem de longe e fecha (acelerando), segura um pouco e abre sumindo.
            const fecha = Math.pow(entre(t, 0, MORDE), 2);
            const abre = freiando(entre(t, 0.42, 0.75));
            const d = raio * (1.5 - 1.38 * fecha + 0.9 * abre);
            cima.y = -d;
            baixo.y = d;
            cima.alpha = baixo.alpha = 1 - entre(t, 0.5, 0.75);
            borda.alpha = t < MORDE ? 0 : 0.95 * piscada(entre(t, MORDE, 0.85));
            marca.alpha = t < MORDE ? 0 : 1 - entre(t, 0.6, 1);
        },
        vibracao: tremor(raio, MORDE),
        deformacao(t) {
            const aperto = piscada(entre(t, MORDE - 0.04, 0.5));
            return { sx: 1 + 0.06 * aperto, sy: 1 - 0.12 * aperto, giro: 0 };
        },
    };
}

/** ESMAGAMENTO: o token é ACHATADO contra o chão (fica largo e baixinho), levanta poeira dos lados e volta pulando, como uma mola, até parar. */
function danoDeEsmagamento(raio: number, corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda);
    fx.addChild(borda);
    const poeiras = Array.from({ length: 8 }, (_, i) => {
        const g = new Graphics().circle(0, 0, 1).fill(0xb8a88a);
        fx.addChild(g);
        return { g, lado: i % 2 === 0 ? -1 : 1, velocidade: sorteio(0.7, 1.3), subida: sorteio(0.1, 0.45), tamanho: sorteio(0.1, 0.18) * raio };
    });
    const ACHATA = 0.12; // (achata bem rápido)
    const SOLTA = 0.32; // (fica achatado até aqui e então volta)
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.1,
        passo(t) {
            borda.alpha = 0.95 * piscada(entre(t, 0, 0.7));
            for (const p of poeiras) {
                const u = entre(t, ACHATA, 0.8);
                p.g.position.set(p.lado * raio * (0.6 + 0.9 * freiando(u) * p.velocidade), raio * (0.95 - p.subida * freiando(u)));
                p.g.scale.set(p.tamanho * (0.6 + u));
                p.g.alpha = u <= 0 ? 0 : 0.75 * (1 - u);
            }
        },
        vibracao: tremor(raio, SOLTA, 0.4),
        deformacao(t) {
            let sy: number;
            if (t < ACHATA) sy = 1 - 0.58 * freiando(t / ACHATA);
            else if (t < SOLTA) sy = 0.42;
            else {
                const v = entre(t, SOLTA, 1); // a MOLA: volta passando do ponto e oscila até parar
                sy = 1 - 0.58 * Math.exp(-4.5 * v) * Math.cos(v * Math.PI * 3.5);
            }
            return { sx: 1 + (1 - sy) * 0.65, sy, giro: 0 };
        },
    };
}

/** ÁCIDO: gotas amarelo-esverdeadas caem sobre o token e escorrem por ele, que fica esverdeado; bolhinhas chiam e estouram. */
function danoDeAcido(raio: number, corDoAcido: number): EfeitoDeVida {
    const fx = new Container();
    const tinta = disco(raio, corDoAcido);
    const borda = vinheta(raio, corDoAcido, 0.45);
    fx.addChild(tinta, borda);
    const gotas = Array.from({ length: 9 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill({ color: corDoAcido, alpha: 0.95 }).circle(-0.3, -0.3, 0.3).fill({ color: 0xffffff, alpha: 0.6 });
        fx.addChild(g);
        const angulo = sorteio(0, Math.PI * 2);
        const distancia = Math.sqrt(Math.random()) * raio * 0.75;
        return { g, x: Math.cos(angulo) * distancia, y: Math.sin(angulo) * distancia, atraso: sorteio(0, 0.25), tamanho: sorteio(0.09, 0.15) * raio };
    });
    const bolhas = Array.from({ length: 8 }, () => {
        const g = new Graphics().circle(0, 0, 1).stroke({ width: 0.25, color: 0xeaffb0 });
        fx.addChild(g);
        return { g, x: sorteio(-0.6, 0.6) * raio, y: sorteio(-0.5, 0.6) * raio, atraso: sorteio(0.3, 0.7), tamanho: sorteio(0.04, 0.07) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.2,
        passo(t) {
            tinta.alpha = 0.35 * piscada(entre(t, 0.15, 1));
            borda.alpha = 0.9 * piscada(entre(t, 0.1, 0.9));
            for (const d of gotas) {
                const queda = entre(t, d.atraso, d.atraso + 0.18); // cai de cima...
                const escorre = entre(t, d.atraso + 0.18, 1); // ...e escorre, esticando
                d.g.position.set(d.x, queda < 1 ? d.y - raio * 1.6 * (1 - queda * queda) : d.y + raio * 0.35 * escorre);
                d.g.scale.set(d.tamanho * (1 - 0.3 * escorre), d.tamanho * (1 + 0.8 * escorre));
                d.g.alpha = t < d.atraso ? 0 : 1 - entre(t, 0.7, 1);
            }
            for (const b of bolhas) {
                const u = entre(t, b.atraso, b.atraso + 0.25);
                b.g.position.set(b.x, b.y - u * raio * 0.15);
                b.g.scale.set(b.tamanho * (1 + u));
                b.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - u;
            }
        },
        vibracao: tremor(raio, 0.15, 0.5),
    };
}

/** NECRÓTICO: o token ESCURECE e murcha (encolhe um pouco); fiapos verdes de vida saem dele e se apagam. */
function danoNecrotico(raio: number, corNecrotica: number): EfeitoDeVida {
    const fx = new Container();
    const sombra = disco(raio, 0x0a0f05);
    const borda = vinheta(raio, corNecrotica, 0.55);
    fx.addChild(sombra, borda);
    const fiapos = Array.from({ length: 14 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(0x9be06a);
        g.blendMode = "add";
        fx.addChild(g);
        const angulo = sorteio(-Math.PI, 0) + sorteio(-0.4, 0.4); // (mais para cima)
        return { g, angulo, atraso: sorteio(0.05, 0.45), tamanho: sorteio(0.03, 0.06) * raio, distancia: sorteio(0.7, 1.4) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.2,
        passo(t) {
            sombra.alpha = 0.55 * piscada(t);
            borda.alpha = 0.9 * piscada(t);
            for (const f of fiapos) {
                const u = entre(t, f.atraso, f.atraso + 0.45);
                const d = raio * 0.5 + f.distancia * freiando(u);
                f.g.position.set(Math.cos(f.angulo) * d + Math.sin(u * 8) * raio * 0.05, Math.sin(f.angulo) * d - u * raio * 0.3);
                f.g.scale.set(f.tamanho * (1 - 0.5 * u));
                f.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: tremor(raio, 0.05, 0.4),
        deformacao(t) {
            const murcha = 1 - 0.1 * piscada(t);
            return { sx: murcha, sy: murcha, giro: 0 };
        },
    };
}

/** RADIANTE: um PILAR de luz cai do alto sobre o token, com um clarão branco e faíscas douradas que espirram; o token treme no impacto. */
function danoRadiante(raio: number, corDaLuz: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, 0xffa530, 0.5);
    const pilar = new Container();
    const alto = raio * 3.2;
    for (const [largura, alpha, corDoPilar] of [
        [1.0, 0.25, corDaLuz],
        [0.65, 0.45, corDaLuz],
        [0.3, 0.95, 0xffffff],
    ] as const) {
        pilar.addChild(new Graphics().rect((-largura * raio) / 2, -alto, largura * raio, alto + raio * 0.2).fill({ color: corDoPilar, alpha }));
    }
    pilar.blendMode = "add";
    const clarao = disco(raio * 1.05, 0xffffff);
    clarao.blendMode = "add";
    fx.addChild(borda, pilar, clarao);
    const faiscas = Array.from({ length: 12 }, () => {
        const g = estrela(4, 0.35, corDaLuz);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, angulo: sorteio(0, Math.PI * 2), distancia: sorteio(0.9, 1.5) * raio, tamanho: sorteio(0.08, 0.14) * raio };
    });
    const BATE = 0.12;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            pilar.scale.x = freiando(entre(t, 0, BATE));
            pilar.alpha = 1 - entre(t, 0.4, 0.7);
            clarao.alpha = 0.85 * piscada(entre(t, BATE * 0.6, 0.45));
            borda.alpha = 0.9 * piscada(entre(t, BATE, 1));
            for (const f of faiscas) {
                const u = entre(t, BATE, 0.75);
                const d = raio * 0.3 + f.distancia * freiando(u);
                f.g.position.set(Math.cos(f.angulo) * d, Math.sin(f.angulo) * d);
                f.g.scale.set(f.tamanho * (1 - 0.6 * u));
                f.g.rotation = u * 3;
                f.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - u;
            }
        },
        vibracao: tremor(raio, BATE),
    };
}

/** TROVEJANTE: um raio cai no token, ONDAS DE CHOQUE grossas se espalham, e o token incha de leve e treme forte. */
function danoTrovejante(raio: number, corDoTrovao: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDoTrovao, 0.45);
    fx.addChild(borda);
    const ondas = Array.from({ length: 3 }, () => {
        const g = new Graphics();
        fx.addChild(g);
        return g;
    });
    // O RAIO: um zigue-zague do alto até o token (o miolo branco sobre a aura azul).
    const pontos: number[] = [];
    const passos = 7;
    for (let i = 0; i <= passos; i++) {
        const y = -raio * 2.6 + (raio * 2.4 * i) / passos;
        pontos.push(i === 0 || i === passos ? 0 : (i % 2 === 0 ? 1 : -1) * raio * sorteio(0.12, 0.3), y);
    }
    const raioDoCeu = new Graphics()
        .poly(pontos, false)
        .stroke({ width: raio * 0.16, color: corDoTrovao, alpha: 0.6, join: "miter" })
        .poly(pontos, false)
        .stroke({ width: raio * 0.06, color: 0xffffff, join: "miter" });
    raioDoCeu.blendMode = "add";
    fx.addChild(raioDoCeu);
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            raioDoCeu.alpha = t < 0.18 ? (Math.floor(t * 60) % 2 === 0 ? 1 : 0.4) : 1 - entre(t, 0.18, 0.3); // (pisca, como um relâmpago)
            borda.alpha = 0.9 * piscada(entre(t, 0.08, 0.9));
            ondas.forEach((g, i) => {
                const u = entre(t, 0.08 + i * 0.1, 0.55 + i * 0.1);
                g.clear();
                if (u <= 0 || u >= 1) return;
                g.circle(0, 0, raio * (0.5 + 1.2 * freiando(u))).stroke({ width: raio * 0.2 * (1 - u) + 1, color: i === 0 ? 0xffffff : corDoTrovao, alpha: 1 - u });
            });
        },
        vibracao: tremor(raio, 0.08, 1.8),
        deformacao(t) {
            const incha = 0.1 * piscada(entre(t, 0.08, 0.3));
            return { sx: 1 + incha, sy: 1 + incha, giro: 0 };
        },
    };
}

/** VENENOSO: o token PULSA em verde duas vezes, balança enjoado (gira para um lado e para o outro) e solta bolhas verde-arroxeadas. */
function danoVenenoso(raio: number, corDoVeneno: number): EfeitoDeVida {
    const fx = new Container();
    const tinta = disco(raio, corDoVeneno);
    const borda = vinheta(raio, 0x6a2f8a, 0.45);
    fx.addChild(tinta, borda);
    const bolhas = Array.from({ length: 10 }, (_, i) => {
        const g = new Graphics()
            .circle(0, 0, 1)
            .fill({ color: i % 2 === 0 ? corDoVeneno : 0x9b4dca, alpha: 0.55 })
            .stroke({ width: 0.15, color: 0xd9ffb0 });
        fx.addChild(g);
        return { g, x: sorteio(-0.6, 0.6) * raio, atraso: sorteio(0.05, 0.5), tamanho: sorteio(0.06, 0.11) * raio, fase: sorteio(0, Math.PI * 2) };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.3,
        passo(t) {
            tinta.alpha = 0.45 * Math.abs(Math.sin(t * Math.PI * 2)) * (1 - entre(t, 0.8, 1));
            borda.alpha = 0.8 * piscada(t);
            for (const b of bolhas) {
                const u = entre(t, b.atraso, b.atraso + 0.45);
                b.g.position.set(b.x + Math.sin(u * 7 + b.fase) * raio * 0.07, raio * 0.4 - u * raio * 1.3);
                b.g.scale.set(b.tamanho * (1 + 0.5 * u));
                b.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - u * u;
            }
        },
        vibracao: tremor(raio, 0, 0.35),
        deformacao(t) {
            return { sx: 1, sy: 1 - 0.05 * Math.abs(Math.sin(t * Math.PI * 2)), giro: 0.1 * Math.sin(t * Math.PI * 4) * (1 - t) };
        },
    };
}

/** ARCANO: um CÍRCULO MÁGICO (dois anéis com runas) gira em volta do token; faíscas violeta e azuis se juntam no centro e ESTOURAM num clarão. */
function danoArcano(raio: number, corArcana: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corArcana, 0.5);
    const circulo = new Graphics()
        .circle(0, 0, raio * 1.28)
        .stroke({ width: 2, color: corArcana })
        .circle(0, 0, raio * 1.08)
        .stroke({ width: 1.5, color: 0x6bd5ff });
    for (let i = 0; i < 8; i++) {
        // Uma "runa" entre os dois anéis: um triangulinho apontando para fora.
        const a = (i / 8) * Math.PI * 2;
        const x = Math.cos(a) * raio * 1.18;
        const y = Math.sin(a) * raio * 1.18;
        const frente = { x: Math.cos(a) * raio * 0.07, y: Math.sin(a) * raio * 0.07 };
        const lado = { x: Math.cos(a + Math.PI / 2) * raio * 0.05, y: Math.sin(a + Math.PI / 2) * raio * 0.05 };
        circulo.poly([x + frente.x, y + frente.y, x + lado.x - frente.x, y + lado.y - frente.y, x - lado.x - frente.x, y - lado.y - frente.y]).fill(0xe8d0ff);
    }
    circulo.blendMode = "add";
    const clarao = disco(raio, 0xe8c8ff);
    clarao.blendMode = "add";
    fx.addChild(borda, circulo, clarao);
    const faiscas = Array.from({ length: 12 }, (_, i) => {
        const g = estrela(4, 0.4, i % 2 === 0 ? corArcana : 0x6bd5ff);
        g.blendMode = "add";
        g.scale.set(raio * 0.12);
        fx.addChild(g);
        return { g, angulo: (i / 12) * Math.PI * 2, atraso: sorteio(0, 0.15) };
    });
    const ESTOURO = 0.55;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.2,
        passo(t) {
            circulo.rotation = t * 2.4;
            circulo.scale.set(0.7 + 0.3 * freiando(entre(t, 0, 0.3)));
            circulo.alpha = entre(t, 0, 0.15) * (1 - entre(t, 0.7, 1));
            for (const f of faiscas) {
                const u = entre(t, 0.08 + f.atraso, ESTOURO); // vêm de longe para o centro, girando
                const d = raio * 1.6 * (1 - u * u);
                const a = f.angulo + u * 2;
                f.g.position.set(Math.cos(a) * d, Math.sin(a) * d);
                f.g.alpha = u <= 0 || u >= 1 ? 0 : 1;
            }
            clarao.alpha = 0.8 * piscada(entre(t, ESTOURO - 0.05, 0.85));
            borda.alpha = 0.9 * piscada(entre(t, ESTOURO - 0.05, 1));
        },
        vibracao: tremor(raio, ESTOURO, 1.1),
    };
}

/**
 * MÚSICA (dano, 2ª versão, 11/12/2026, pedido do dono: "se inspire na cura de música"): a mesma PAUTA da cura, mas TORTA e escura, gira em volta do token e o APERTA
 * (vai fechando); a cada BATIDA (quatro) uma onda de som se FECHA sobre o token (de fora para dentro) e notas são DISPARADAS da pauta contra ele, estourando em estrelinhas;
 * a vinheta pisca e o token ACHATA a cada batida e treme.
 */
function danoDeMusica(raio: number, corDaMusica: number): EfeitoDeVida {
    const fx = new Container();
    const cores = [corDaMusica, 0x9a3aff, 0xff3355, 0xffffff];
    const borda = vinheta(raio, corDaMusica);
    const pauta = new Graphics();
    const ondas = new Graphics();
    fx.addChild(borda, ondas, pauta);
    const BATIDAS = [0.18, 0.36, 0.54, 0.72];
    const batida = (t: number): number => Math.max(...BATIDAS.map((b) => piscada(entre(t, b, b + 0.1))));
    // As NOTAS disparadas: duas por batida, saindo da pauta (de lados sorteados) até o token.
    const tiros = BATIDAS.flatMap((b, k) =>
        [0, 1].map((i) => {
            const nota = notaMusical(cores[(k * 2 + i) % cores.length]);
            const estouro = estrela(6, 0.45, cores[(k * 2 + i) % cores.length]);
            estouro.blendMode = "add";
            fx.addChild(nota, estouro);
            const a = sorteio(0, Math.PI * 2);
            return { nota, estouro, a, sai: b - 0.12 + i * 0.03, chega: b + i * 0.03 };
        }),
    );
    /** O raio da linha `k` (0 a 4) da pauta no ângulo `a`: TORTA (zigue-zague) e fechando com o tempo. */
    const raioDaLinha = (k: number, a: number, t: number): number => raio * (1.55 - 0.35 * freiando(entre(t, 0, 0.75)) + k * 0.06 + 0.07 * Math.sign(Math.sin(a * 7 + t * 9)) * Math.abs(Math.sin(a * 7 + t * 9)) ** 0.3);
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.5,
        passo(t) {
            const fim = 1 - entre(t, 0.82, 1);
            const abre = freiando(entre(t, 0, 0.2));
            const giro = -t * 5;
            pauta.clear();
            if (abre > 0) {
                for (let k = 0; k < 5; k++) {
                    const pontos: number[] = [];
                    const n = 56;
                    for (let i = 0; i <= n; i++) {
                        const a = giro + (i / n) * Math.PI * 2 * abre;
                        const r = raioDaLinha(k, a, t);
                        pontos.push(Math.cos(a) * r, Math.sin(a) * r);
                    }
                    pauta.poly(pontos, false).stroke({ width: k === 2 ? 2.5 : 1.5, color: k === 2 ? corDaMusica : misturar(corDaMusica, 0x2a1030, 0.45), alpha: 0.95 * fim });
                }
            }
            // As ONDAS: fecham sobre o token a cada batida (de 1,9 raio até a borda).
            ondas.clear();
            BATIDAS.forEach((inicio, k) => {
                const o = entre(t, inicio - 0.1, inicio);
                if (o > 0 && o < 1) ondas.circle(0, 0, raio * (1.9 - 0.9 * o * o)).stroke({ width: raio * 0.05 + 3 * o, color: cores[k % cores.length], alpha: 0.3 + 0.7 * o });
            });
            for (const tiro of tiros) {
                const u = entre(t, tiro.sai, tiro.chega);
                const d = raio * (1.45 - 1.25 * u * u);
                tiro.nota.position.set(Math.cos(tiro.a) * d, Math.sin(tiro.a) * d);
                tiro.nota.rotation = u * 6;
                tiro.nota.scale.set(raio * 0.5);
                tiro.nota.alpha = u <= 0 || u >= 1 ? 0 : 1;
                const e = entre(t, tiro.chega, tiro.chega + 0.12);
                tiro.estouro.position.set(Math.cos(tiro.a) * raio * 0.2, Math.sin(tiro.a) * raio * 0.2);
                tiro.estouro.scale.set(raio * 0.28 * (0.5 + 0.5 * e));
                tiro.estouro.alpha = e <= 0 || e >= 1 ? 0 : 1 - e;
            }
            borda.alpha = 0.9 * batida(t);
        },
        vibracao: (t) => raio * 0.05 * batida(t) * Math.sin(t * 120),
        deformacao(t) {
            const b = batida(t);
            return { sx: 1 + 0.08 * b, sy: 1 - 0.1 * b, giro: 0.05 * Math.sin(t * 60) * b };
        },
    };
}

/** PSÍQUICO: anéis roxos saem do centro, um atrás do outro, e a vinheta roxa pisca; o token treme de leve. */
function danoPsiquico(raio: number, corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda, 0.5);
    fx.addChild(borda);
    const aneis = Array.from({ length: 3 }, () => {
        const g = new Graphics().circle(0, 0, 1).stroke({ width: 0.06, color: 0xe6b3ff });
        g.blendMode = "add";
        fx.addChild(g);
        return g;
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            borda.alpha = 0.9 * piscada(t);
            aneis.forEach((g, i) => {
                const u = entre(t, i * 0.14, i * 0.14 + 0.6);
                g.scale.set(raio * (0.2 + 1.3 * freiando(u)));
                g.alpha = u <= 0 || u >= 1 ? 0 : 1 - u;
            });
        },
        vibracao: tremor(raio, 0.1, 0.7),
    };
}

/** FRIO (era o "gelo" até 11/12/2026): cristais crescem da borda para dentro, o token fica azulado (geada) e depois tudo some; um tremor curto. */
function danoDeGelo(raio: number, corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const geada = disco(raio, corDaBorda);
    const borda = vinheta(raio, corDaBorda);
    fx.addChild(geada, borda);
    const cristais = Array.from({ length: 9 }, (_, i) => {
        const angulo = (i / 9) * Math.PI * 2 + sorteio(-0.15, 0.15);
        const comprimento = raio * sorteio(0.4, 0.62);
        const largura = raio * sorteio(0.16, 0.24);
        const g = new Graphics().poly([0, -largura / 2, 0, largura / 2, -comprimento, 0]).fill({ color: 0xeaf9ff, alpha: 0.95 }).stroke({ width: 1.2, color: 0x4fb3e8 });
        g.position.set(Math.cos(angulo) * raio, Math.sin(angulo) * raio);
        g.rotation = angulo; // (a ponta aponta para o centro)
        fx.addChild(g);
        return { g, atraso: sorteio(0, 0.12) };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            borda.alpha = 0.9 * piscada(t);
            geada.alpha = 0.35 * piscada(entre(t, 0.1, 1));
            for (const c of cristais) {
                c.g.scale.x = freiando(entre(t, c.atraso, c.atraso + 0.3));
                c.g.alpha = t < 0.65 ? 1 : 1 - entre(t, 0.65, 1);
            }
        },
        vibracao: tremor(raio, 0.25, 0.5),
    };
}

/**
 * RAÍZES (3ª versão, 11/12/2026: "estão feias"): a terra racha no pé do token e CINCO RAÍZES grossas saem dela, cada uma um GALHO CHEIO que afina até a ponta (não mais
 * um traço de pedacinhos), com contorno escuro, um reflexo claro de um lado, nós e raizinhas. As de fora sobem pelos LADOS do token e se curvam por cima dele; as de dentro
 * sobem pela frente; todas param na METADE do token. Depois APERTAM (as pontas se fecham para o meio e o token é espremido) e somem.
 */
function danoDeRaizes(raio: number, corDaRaiz: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container(); // a terra rachada fica POR BAIXO do token (é o chão)
    const buraco = new Graphics().ellipse(0, raio * 0.95, raio * 1.15, raio * 0.3).fill({ color: 0x2a1a0c, alpha: 0.85 });
    for (let i = 0; i < 6; i++) {
        const a = Math.PI + (i / 5) * Math.PI; // (rachaduras para os lados, no chão)
        buraco.moveTo(0, raio * 0.95).lineTo(Math.cos(a) * raio * 1.4, raio * 0.95 + Math.sin(a) * raio * 0.12);
    }
    buraco.stroke({ width: 2, color: 0x1a0f05 });
    atras.addChild(buraco);
    const borda = vinheta(raio, 0x5a3416, 0.4);
    const terra = new Graphics();
    for (let i = 0; i < 8; i++) terra.ellipse(sorteio(-0.9, 0.9) * raio, raio * sorteio(0.9, 1.08), raio * sorteio(0.07, 0.13), raio * sorteio(0.04, 0.07)).fill(i % 2 === 0 ? 0x4a3020 : 0x6b4a2a); // (torrões soltos)
    const desenho = new Graphics();
    fx.addChild(borda, desenho, terra);
    const CASCA = 0x6b4423;
    const ESCURO = 0x24160a;
    /** Cada raiz é uma curva (quatro pontos, em unidades do raio): começa no chão e termina na metade do token. As da direita são o espelho das da esquerda. */
    const moldes = [
        { p: [-1.0, 1.15, -1.45, 0.45, -1.05, -0.2, -0.38, 0.02], grossura: 0.2, atraso: 0 },
        { p: [-0.5, 1.12, -0.85, 0.75, -0.62, 0.3, -0.2, 0.38], grossura: 0.15, atraso: 0.06 },
        { p: [0.02, 1.12, 0.25, 0.85, -0.12, 0.62, 0.05, 0.5], grossura: 0.11, atraso: 0.12 },
    ];
    const espelho = (m: (typeof moldes)[number], atraso: number) => ({ ...m, p: m.p.map((v, k) => (k % 2 === 0 ? -v : v)), atraso });
    const raizes = [...moldes, espelho(moldes[1], 0.03), espelho(moldes[0], 0.09)].map((m) => ({
        ...m,
        fase: sorteio(0, Math.PI * 2),
        // Nós e raizinhas: onde ficam (em `s`, de 0 a 1 ao longo da raiz) e para que lado. Sorteados uma vez, para não mudarem a cada quadro.
        nos: [sorteio(0.25, 0.4), sorteio(0.55, 0.7)],
        raizinhas: Array.from({ length: 3 }, () => ({ s: sorteio(0.15, 0.75), lado: Math.random() < 0.5 ? -1 : 1, tamanho: sorteio(0.12, 0.2) })),
    }));
    type Raiz = (typeof raizes)[number];
    /** O ponto da curva em `s` (bezier cúbica), já com o APERTO (as pontas vão para o meio) e uma ondulação miúda (raiz não é lisa). */
    const ponto = (r: Raiz, s: number, aperto: number): { x: number; y: number } => {
        const p = r.p;
        const u = 1 - s;
        const bx = u * u * u * p[0] + 3 * u * u * s * p[2] + 3 * u * s * s * p[4] + s * s * s * p[6];
        const by = u * u * u * p[1] + 3 * u * u * s * p[3] + 3 * u * s * s * p[5] + s * s * s * p[7];
        const puxa = aperto * 0.18 * s * s; // (só a parte de cima se fecha)
        return { x: (bx - Math.sign(bx) * puxa + Math.sin(s * 11 + r.fase) * 0.025) * raio, y: (by + puxa * 0.3) * raio };
    };
    const PASSOS = 26;
    const SOBE = 0.42; // até aqui as raízes sobem; depois apertam
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.4,
        passo(t) {
            const aperto = piscada(entre(t, SOBE, 0.88));
            const some = 1 - entre(t, 0.85, 1);
            buraco.alpha = entre(t, 0, 0.12) * some;
            terra.alpha = entre(t, 0.02, 0.12) * some;
            borda.alpha = 0.9 * aperto;
            desenho.clear();
            desenho.alpha = some;
            for (const r of raizes) {
                const quanto = freiando(entre(t, r.atraso, SOBE + r.atraso * 0.5));
                if (quanto <= 0.02) continue;
                // A raiz como uma FORMA CHEIA: os pontos do lado esquerdo indo e os do direito voltando, com a largura afinando até a ponta.
                const centro: { x: number; y: number }[] = [];
                for (let k = 0; k <= PASSOS; k++) centro.push(ponto(r, (k / PASSOS) * quanto, aperto));
                const esquerda: number[] = [];
                const direita: number[] = [];
                const reflexo: number[] = [];
                centro.forEach((c, k) => {
                    const a = centro[Math.max(0, k - 1)];
                    const b = centro[Math.min(PASSOS, k + 1)];
                    const dx = b.x - a.x;
                    const dy = b.y - a.y;
                    const n = Math.hypot(dx, dy) || 1;
                    const s = k / PASSOS; // (0 no pé, 1 na ponta que já cresceu)
                    const largura = raio * r.grossura * (1 + 0.2 * aperto) * (1 - 0.85 * s) * 0.5 + 0.6;
                    esquerda.push(c.x - (dy / n) * largura, c.y + (dx / n) * largura);
                    direita.unshift(c.x + (dy / n) * largura, c.y - (dx / n) * largura);
                    reflexo.push(c.x - (dy / n) * largura * 0.45, c.y + (dx / n) * largura * 0.45);
                });
                desenho.poly([...esquerda, ...direita]).fill(CASCA).stroke({ width: 2, color: ESCURO, join: "round" });
                desenho.poly(reflexo, false).stroke({ width: Math.max(1, raio * r.grossura * 0.12), color: corDaRaiz, alpha: 0.75, cap: "round" });
                // Os NÓS (calombos escuros) e as RAIZINHAS, só onde a raiz já chegou.
                for (const s of r.nos) {
                    if (s > quanto) continue;
                    const c = ponto(r, s, aperto);
                    desenho.ellipse(c.x, c.y, raio * r.grossura * 0.28, raio * r.grossura * 0.18).fill(ESCURO);
                }
                for (const f of r.raizinhas) {
                    if (f.s > quanto) continue;
                    const c = ponto(r, f.s, aperto);
                    const d = ponto(r, Math.min(1, f.s + 0.05), aperto);
                    const ang = Math.atan2(d.y - c.y, d.x - c.x) + f.lado * 1.1;
                    const tam = raio * f.tamanho * entre(quanto, f.s, f.s + 0.2);
                    const fim = { x: c.x + Math.cos(ang) * tam, y: c.y + Math.sin(ang) * tam };
                    const meioX = (c.x + fim.x) / 2 + f.lado * tam * 0.2;
                    const meioY = (c.y + fim.y) / 2;
                    desenho.moveTo(c.x, c.y).quadraticCurveTo(meioX, meioY, fim.x, fim.y).stroke({ width: 2.5, color: ESCURO, cap: "round" });
                    desenho.moveTo(c.x, c.y).quadraticCurveTo(meioX, meioY, fim.x, fim.y).stroke({ width: 1.2, color: CASCA, cap: "round" });
                }
            }
        },
        vibracao: tremor(raio, SOBE, 0.9),
        deformacao(t) {
            const aperto = piscada(entre(t, SOBE, 0.88)); // ESPREMIDO pelas raízes: fica mais fino e um pouco mais alto
            return { sx: 1 - 0.14 * aperto, sy: 1 + 0.05 * aperto, giro: 0 };
        },
    };
}

/**
 * ESCURIDÃO (mais sombria, 11/12/2026): o lugar em volta ESCURECE, TENTÁCULOS de sombra rastejam de fora até o token, o escuro fecha da borda para o centro até
 * ENGOLIR o token quase inteiro (ele encolhe um pouco, como se afundasse), segura um instante e se desfaz em fumaça NEGRA que sobe e se espalha.
 */
function danoDeEscuridao(raio: number, corDaSombra: number): EfeitoDeVida {
    const fx = new Container();
    const PRETO = 0x050008;
    const halo = new Graphics();
    for (let i = 0; i < 6; i++) halo.circle(0, 0, raio * (1.9 - i * 0.15)).fill({ color: PRETO, alpha: 0.12 }); // (a penumbra em volta, mais escura perto)
    const tentaculos = new Graphics();
    const sombra = new Graphics();
    fx.addChild(halo, tentaculos, sombra);
    const fumacas = Array.from({ length: 14 }, (_, i) => {
        const g = new Graphics().circle(0, 0, 1).fill(i % 3 === 0 ? corDaSombra : PRETO);
        fx.addChild(g);
        return { g, angulo: (i / 14) * Math.PI * 2 + sorteio(-0.2, 0.2), tamanho: sorteio(0.2, 0.34) * raio, sobe: sorteio(0.2, 0.6) };
    });
    const fios = Array.from({ length: 9 }, (_, i) => ({ angulo: (i / 9) * Math.PI * 2 + sorteio(-0.2, 0.2), fase: sorteio(0, Math.PI * 2), atraso: sorteio(0, 0.12) }));
    const FECHADO = 0.42;
    const SOLTA = 0.62;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.2,
        passo(t) {
            const some = 1 - entre(t, SOLTA, 0.85);
            halo.alpha = entre(t, 0, 0.2) * (1 - entre(t, SOLTA, 1));
            // Os tentáculos: linhas onduladas que vêm de longe e chegam à borda.
            tentaculos.clear();
            for (const f of fios) {
                const u = freiando(entre(t, f.atraso, FECHADO));
                if (u <= 0) continue;
                const pontos: number[] = [];
                const comeco = raio * 1.9;
                const fim = comeco - (comeco - raio * 0.85) * u;
                for (let k = 0; k <= 10; k++) {
                    const d = comeco - ((comeco - fim) * k) / 10;
                    const a = f.angulo + Math.sin(k * 0.9 + f.fase + t * 8) * 0.12;
                    pontos.push(Math.cos(a) * d, Math.sin(a) * d);
                }
                tentaculos.poly(pontos, false).stroke({ width: raio * 0.13, color: PRETO, alpha: 0.85 * some, cap: "round", join: "round" });
                tentaculos.poly(pontos, false).stroke({ width: raio * 0.05, color: corDaSombra, alpha: 0.9 * some, cap: "round", join: "round" });
            }
            // A sombra fecha da borda até o CENTRO (no fim cobre o token todo, quase opaca).
            const profundidade = freiando(entre(t, 0.08, FECHADO));
            sombra.clear();
            const aneis = 12;
            const passo = (raio * profundidade) / aneis;
            for (let i = 0; i < aneis; i++) sombra.circle(0, 0, raio - passo * (i + 0.5)).stroke({ width: passo + 0.6, color: i < 5 ? PRETO : corDaSombra, alpha: 0.97 - (i / aneis) * 0.17 });
            sombra.alpha = some;
            for (const f of fumacas) {
                const u = entre(t, SOLTA - 0.05, 1);
                const d = raio * (0.5 + 1.0 * u);
                f.g.position.set(Math.cos(f.angulo) * d, Math.sin(f.angulo) * d - u * raio * f.sobe);
                f.g.scale.set(f.tamanho * (0.7 + 0.9 * u));
                f.g.alpha = u <= 0 ? 0 : 0.85 * (1 - u);
            }
        },
        vibracao: tremor(raio, 0.15, 0.5),
        deformacao(t) {
            const afunda = piscada(entre(t, 0.2, 0.85)); // (encolhe um pouco, engolido)
            return { sx: 1 - 0.08 * afunda, sy: 1 - 0.08 * afunda, giro: 0 };
        },
    };
}

// ---------------------------------------------------------------------
// CURA (nenhuma treme)
// ---------------------------------------------------------------------

/** COMUM (sem tipo): a piscada verde suave e as barrinhas verdes subindo. */
function curaComum(raio: number): EfeitoDeVida {
    const fx = new Container();
    const brilho = disco(raio, COR_CURA);
    fx.addChild(brilho);
    const barrinhas = Array.from({ length: BARRAS_DA_CURA }, (_, i) => {
        const g = new Graphics().roundRect(-1.5, -9, 3, 18, 1.5).fill(COR_CURA);
        g.position.set((-0.75 + (1.5 * (i + 0.5)) / BARRAS_DA_CURA) * raio * 0.9, raio * 0.6); // (espalhadas pela largura do círculo)
        g.alpha = 0;
        fx.addChild(g);
        return { g, atraso: ((i % 3) * 120 + Math.random() * 80) / MS_ANIMACAO_CURA, velocidade: 0.7 + Math.random() * 0.5 };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA,
        passo(t) {
            brilho.alpha = 0.35 * piscada(t / 0.6);
            for (const b of barrinhas) {
                const u = entre(t, b.atraso, 1 - 200 / MS_ANIMACAO_CURA + b.atraso);
                b.g.y = raio * 0.6 - u * raio * 1.5 * b.velocidade;
                b.g.alpha = u <= 0 ? 0 : 0.95 * (1 - u);
            }
        },
        vibracao: parado,
    };
}

/** LUZ (mais radiante, a pedido do dono): um HALO dourado grande, duas rodas de raios girando para lados opostos, um clarão branco no meio e brilhos piscando em volta. */
function curaDeLuz(raio: number, corDaLuz: number): EfeitoDeVida {
    const fx = new Container();
    const halo = new Graphics();
    for (let i = 0; i < 5; i++) halo.circle(0, 0, raio * (1.6 - i * 0.16)).fill({ color: corDaLuz, alpha: 0.035 + i * 0.015 }); // (menos intensa: pedido do dono)
    halo.blendMode = "add";
    halo.alpha = 0;
    const rodaDeRaios = (quantos: number, comprimento: number, corDosRaios: number, fino: number): Container => {
        const c = new Container();
        for (let i = 0; i < quantos; i++) {
            const g = new Graphics().poly([0, -fino, comprimento, 0, 0, fino]).fill(corDosRaios);
            g.rotation = (i / quantos) * Math.PI * 2;
            c.addChild(g);
        }
        c.blendMode = "add";
        return c;
    };
    const raiosLongos = rodaDeRaios(8, 2.1, 0xfff3c4, 0.05);
    const raiosCurtos = rodaDeRaios(16, 1.4, corDaLuz, 0.04);
    const nucleo = disco(raio * 0.75, 0xffffff);
    nucleo.blendMode = "add";
    fx.addChild(halo, raiosCurtos, raiosLongos, nucleo);
    const brilhos = Array.from({ length: 9 }, () => {
        const g = estrela(4, 0.22, 0xffffff);
        g.blendMode = "add";
        fx.addChild(g);
        const angulo = sorteio(0, Math.PI * 2);
        const distancia = sorteio(0.5, 1.5) * raio;
        return { g, x: Math.cos(angulo) * distancia, y: Math.sin(angulo) * distancia, atraso: sorteio(0.05, 0.6), tamanho: sorteio(0.08, 0.15) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_TIPO * 1.1,
        passo(t) {
            const forca = piscada(t);
            halo.alpha = forca;
            halo.scale.set(0.8 + 0.25 * freiando(entre(t, 0, 0.4)));
            raiosLongos.rotation = t * 0.9;
            raiosCurtos.rotation = -t * 1.3;
            raiosLongos.scale.set(raio * (0.5 + 0.65 * freiando(entre(t, 0, 0.45))));
            raiosCurtos.scale.set(raio * (0.4 + 0.6 * freiando(entre(t, 0.05, 0.5))));
            raiosLongos.alpha = raiosCurtos.alpha = 0.45 * forca;
            nucleo.alpha = 0.2 * piscada(entre(t, 0, 0.55)); // (forte demais esconde o token)
            for (const b of brilhos) {
                const u = entre(t, b.atraso, b.atraso + 0.3);
                b.g.position.set(b.x, b.y);
                b.g.scale.set(b.tamanho * piscada(u));
                b.g.rotation = u * 1.5;
                b.g.alpha = u <= 0 || u >= 1 ? 0 : 1;
            }
        },
        vibracao: parado,
    };
}

/**
 * Um par de MÃOS EM ORAÇÃO (as palmas juntas, os dedos para cima, com os punhos das mangas), com 1 de altura e o centro no meio: o tamanho vem da escala.
 * Cada mão é um contorno (do punho até a ponta dos dedos, no meio); a da direita é a da esquerda espelhada. Um traço marca o polegar.
 */
export function maosEmOracao(): Container {
    const c = new Container();
    const pele = 0xffe2b8;
    const contorno = 0xc8963c;
    for (const lado of [-1, 1]) {
        const g = new Graphics()
            // O contorno da mão (do punho, por fora, subindo pelo polegar e pelos dedos até a ponta, no meio, e descendo pelo meio).
            .poly([-0.34, 0.44, -0.36, 0.24, -0.45, 0.08, -0.44, -0.04, -0.36, -0.06, -0.31, -0.2, -0.26, -0.38, -0.18, -0.52, -0.09, -0.63, -0.02, -0.68, 0, -0.68, 0, 0.44])
            .fill(pele)
            .stroke({ width: 0.03, color: contorno, join: "round" })
            .moveTo(-0.36, -0.06)
            .quadraticCurveTo(-0.28, 0.06, -0.3, 0.2)
            .stroke({ width: 0.025, color: contorno, cap: "round" }) // (a dobra do polegar, por fora)
            .moveTo(-0.24, -0.36)
            .lineTo(-0.03, -0.22)
            .moveTo(-0.29, -0.2)
            .lineTo(-0.05, -0.06)
            .moveTo(-0.16, -0.5)
            .lineTo(-0.02, -0.4)
            .stroke({ width: 0.02, color: contorno, alpha: 0.7, cap: "round" }) // (as divisões dos dedos)
            .moveTo(0, -0.68)
            .lineTo(0, 0.44)
            .stroke({ width: 0.03, color: 0xa87830 }) // (a linha do meio, onde as palmas se encontram)
            .roundRect(-0.36, 0.38, 0.36, 0.14, 0.03)
            .fill(0xf4f0ff)
            .stroke({ width: 0.025, color: 0xb8a8d8 }); // (o punho da manga)
        g.scale.x = lado;
        c.addChild(g);
    }
    return c;
}

/** RELIGIOSA: MÃOS EM ORAÇÃO aparecem sobre o token, com um brilho dourado; delas cai uma chuva de luz que entra no token, que brilha. */
function curaReligiosa(raio: number, corDaFe: number): EfeitoDeVida {
    const fx = new Container();
    const brilhoNoToken = disco(raio, corDaFe);
    brilhoNoToken.blendMode = "add";
    const aura = new Graphics();
    for (let i = 0; i < 4; i++) aura.ellipse(0, 0, raio * (0.75 - i * 0.12), raio * (0.85 - i * 0.12)).fill({ color: corDaFe, alpha: 0.12 + i * 0.05 });
    aura.blendMode = "add";
    const maos = maosEmOracao();
    const ALTURA_MAOS = raio * 1.1;
    maos.scale.set(ALTURA_MAOS);
    const Y_MAOS = -raio * 0.95;
    fx.addChild(brilhoNoToken, aura, maos);
    const gotasDeLuz = Array.from({ length: 16 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(0xfff2c0);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, x: sorteio(-0.35, 0.35) * raio, atraso: sorteio(0.25, 0.65), tamanho: sorteio(0.03, 0.06) * raio, destino: sorteio(-0.2, 0.5) * raio };
    });
    const SAIDA = Y_MAOS + ALTURA_MAOS * 0.35; // (a luz sai da base das mãos)
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            const aparece = entre(t, 0, 0.22) * (1 - entre(t, 0.75, 1));
            maos.alpha = aparece;
            maos.position.set(0, Y_MAOS + (1 - freiando(entre(t, 0, 0.25))) * raio * 0.3 + Math.sin(t * Math.PI * 3) * raio * 0.03); // (descem um pouco e flutuam)
            aura.position.copyFrom(maos.position);
            aura.alpha = aparece * (0.75 + 0.25 * Math.sin(t * Math.PI * 6));
            brilhoNoToken.alpha = 0.4 * piscada(entre(t, 0.35, 1));
            for (const g of gotasDeLuz) {
                const u = entre(t, g.atraso, g.atraso + 0.3);
                g.g.position.set(g.x * (1 - u * 0.5), SAIDA + (g.destino - SAIDA) * u);
                g.g.scale.set(g.tamanho);
                g.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: parado,
    };
}

/** MEDICINA: uma ATADURA branca (com a costura tracejada) atravessa o token, e cruzes verdes de remédio sobem dele. */
function curaDeMedicina(raio: number, corDoRemedio: number): EfeitoDeVida {
    const fx = new Container();
    const brilho = disco(raio, corDoRemedio);
    fx.addChild(brilho);
    const atadura = new Graphics();
    const comprimento = raio * 2.1;
    const largura = raio * 0.42;
    atadura.rect(0, -largura / 2, comprimento, largura).fill(0xf7f5ee).stroke({ width: 1, color: 0xc8c2b0 });
    for (let x = raio * 0.08; x < comprimento - raio * 0.1; x += raio * 0.18) {
        for (const y of [-largura * 0.32, largura * 0.32]) atadura.rect(x, y - 0.75, raio * 0.09, 1.5).fill(0xb8b0a0); // (a costura)
    }
    const angulo = -0.45;
    atadura.rotation = angulo;
    atadura.position.set((-Math.cos(angulo) * comprimento) / 2, (-Math.sin(angulo) * comprimento) / 2);
    atadura.scale.x = 0;
    fx.addChild(atadura);
    const cruzes = Array.from({ length: 6 }, () => {
        const g = new Graphics()
            .rect(-1, -0.33, 2, 0.66)
            .fill(corDoRemedio)
            .rect(-0.33, -1, 0.66, 2)
            .fill(corDoRemedio)
            .rect(-0.7, -0.14, 1.4, 0.28)
            .fill(0xeafff0)
            .rect(-0.14, -0.7, 0.28, 1.4)
            .fill(0xeafff0);
        fx.addChild(g);
        return { g, x: sorteio(-0.7, 0.7) * raio, atraso: sorteio(0.25, 0.6), tamanho: sorteio(0.1, 0.15) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_TIPO * 1.15,
        passo(t) {
            brilho.alpha = 0.3 * piscada(t);
            atadura.scale.x = freiando(entre(t, 0.05, 0.35)); // (a atadura se desenrola...)
            atadura.alpha = 1 - entre(t, 0.7, 0.95); // (...e some no fim)
            for (const c of cruzes) {
                const u = entre(t, c.atraso, c.atraso + 0.4);
                c.g.position.set(c.x, raio * 0.4 - u * raio * 1.4);
                c.g.scale.set(c.tamanho * (0.6 + 0.4 * piscada(u)));
                c.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: parado,
    };
}

/**
 * POÇÃO (2ª versão, 11/12/2026, pedido do dono: "faça o token beber uma poção de cura"): um FRASCO redondo (rolha, gargalo e o líquido na cor da poção) entra pela
 * direita, a ROLHA salta, e ele sobe e INCLINA na boca do token; o líquido BAIXA enquanto o token dá três GOLES (incha um pouco a cada um); o frasco vazio vai embora girando; o token
 * BRILHA na cor da poção, com bolhas e cruzinhas de cura subindo.
 */
function curaDePocao(raio: number, corDaPocao: number): EfeitoDeVida {
    const fx = new Container();
    const brilho = disco(raio, corDaPocao);
    brilho.blendMode = "add";
    fx.addChild(brilho);
    // O FRASCO (de pé, o centro do bojo em 0,0; o gargalo para cima, até y = -1,15): o bojo e o gargalo de vidro, o líquido (redesenhado a cada quadro) e a rolha.
    const frasco = new Container();
    const vidro = new Graphics().circle(0, 0, 0.62).fill({ color: 0xdff4ff, alpha: 0.35 }).rect(-0.2, -1.05, 0.4, 0.5).fill({ color: 0xdff4ff, alpha: 0.35 });
    const liquido = new Graphics();
    const contorno = new Graphics().circle(0, 0, 0.62).stroke({ width: 0.06, color: 0xffffff }).rect(-0.2, -1.05, 0.4, 0.5).stroke({ width: 0.06, color: 0xffffff }).ellipse(-0.25, -0.22, 0.1, 0.2).fill({ color: 0xffffff, alpha: 0.7 }); // (o reflexo)
    const rolha = new Graphics().roundRect(-0.17, -1.3, 0.34, 0.28, 0.06).fill(0xb07a4a).stroke({ width: 0.04, color: 0x6a4424 });
    frasco.addChild(vidro, liquido, contorno, rolha);
    fx.addChild(frasco);
    const fio = new Graphics(); // (o fio do líquido entrando na boca)
    fx.addChild(fio);
    const bolhas = Array.from({ length: 12 }, (_, i) => {
        const g = i % 3 === 0 ? new Graphics().rect(-0.3, -1, 0.6, 2).rect(-1, -0.3, 2, 0.6).fill(0xffffff) : new Graphics().circle(0, 0, 1).fill({ color: misturar(corDaPocao, 0xffffff, 0.4), alpha: 0.85 });
        fx.addChild(g);
        return { g, x: sorteio(-0.8, 0.8) * raio, atraso: sorteio(0.62, 0.8), tamanho: i % 3 === 0 ? 0.07 : sorteio(0.04, 0.08) };
    });
    const BOCA = { x: raio * 0.12, y: raio * 0.32 };
    const BEBE = 0.25; // (o frasco chega na boca)
    const ACABA = 0.55; // (o último gole)
    const GOLES = [0.31, 0.39, 0.47];
    const gole = (t: number): number => Math.max(...GOLES.map((g) => piscada(entre(t, g, g + 0.07))));
    const ESCALA = raio * 0.62;
    const INCLINADO = -2.1; // (o gargalo aponta para baixo à esquerda, para a boca)
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA * 1.1,
        passo(t) {
            // A POSE do frasco: de pé à direita, embaixo (t = 0) -> inclinado na boca (BEBE a ACABA) -> sai girando para cima à direita.
            const chega = freiando(entre(t, 0.04, BEBE));
            const sai = entre(t, ACABA, ACABA + 0.18);
            const giro = INCLINADO * chega * (1 - freiando(sai) * 0.4) + sai * 3;
            // (com o giro, o gargalo fica a 1,1 da boca: o bojo vai para o lado oposto do gargalo)
            const gx = Math.sin(giro);
            const gy = -Math.cos(giro);
            const naBoca = { x: BOCA.x - gx * ESCALA * 1.1, y: BOCA.y - gy * ESCALA * 1.1 };
            const longe = { x: raio * 1.5, y: raio * 0.7 };
            frasco.position.set(longe.x + (naBoca.x - longe.x) * chega + sai * raio * 1.2, longe.y + (naBoca.y - longe.y) * chega - sai * raio * 1.6);
            frasco.rotation = giro;
            frasco.scale.set(ESCALA);
            frasco.alpha = entre(t, 0, 0.06) * (1 - sai);
            // A ROLHA salta do gargalo antes de chegar na boca (sobe no sentido do gargalo e some).
            const salta = entre(t, 0.12, 0.24);
            rolha.position.set(0, -salta * 0.9);
            rolha.alpha = 1 - salta;
            // O LÍQUIDO: o nível BAIXA enquanto bebe (em y, que cresce para baixo: de -0,45, quase cheio, até 0,55, quase vazio).
            const nivel = -0.45 + 1.0 * entre(t, BEBE + 0.03, ACABA);
            liquido.clear();
            if (nivel < 0.58) {
                const w = Math.sqrt(Math.max(0, 0.58 * 0.58 - nivel * nivel));
                const pontos: number[] = [];
                const a0 = Math.atan2(nivel, w);
                for (let k = 0; k <= 16; k++) {
                    const a = a0 + ((Math.PI - 2 * a0) * k) / 16;
                    pontos.push(Math.cos(a) * 0.58, Math.sin(a) * 0.58);
                }
                liquido.poly([-w, nivel, w, nivel, ...pontos]).fill(corDaPocao);
            }
            fio.clear();
            if (t > BEBE && t < ACABA) {
                const bx = BOCA.x - gx * ESCALA * 0.1;
                const by = BOCA.y - gy * ESCALA * 0.1;
                fio.moveTo(bx, by).lineTo(BOCA.x, BOCA.y).stroke({ width: raio * 0.07, color: corDaPocao, cap: "round" });
            }
            brilho.alpha = 0.45 * piscada(entre(t, ACABA, 1)); // (só o brilho LENTO do fim, quando acaba o frasco; as piscadas a cada gole saíram a pedido do dono)
            for (const b of bolhas) {
                const u = entre(t, b.atraso, b.atraso + 0.3);
                b.g.position.set(b.x + Math.sin(u * 9 + b.x) * raio * 0.08, raio * 0.7 - u * raio * 1.7);
                b.g.scale.set(raio * b.tamanho);
                b.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: parado,
        deformacao(t) {
            const g = gole(t);
            const fica = 0.06 * piscada(entre(t, ACABA, 1));
            return { sx: 1 + 0.03 * g + fica, sy: 1 + 0.06 * g + fica, giro: 0 };
        },
    };
}

// ---------------------------------------------------------------------
// MAIS TIPOS (11/12/2026, 2ª leva do dono)
// ---------------------------------------------------------------------

/** LANÇA (era "perfurante"): uma LANÇA estoca o token de lado, rápido, e volta; o token amassa no golpe e treme (sem furo: pedido do dono). */
function danoDeLanca(raio: number, corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda);
    const lanca = new Graphics()
        .rect(-raio * 2.2, -raio * 0.035, raio * 2.2, raio * 0.07)
        .fill(0x8a5a2b) // (a haste)
        .poly([0, -raio * 0.11, raio * 0.42, 0, 0, raio * 0.11])
        .fill(0xdcdce6)
        .stroke({ width: 1, color: 0x6a6a78 }); // (a ponta de metal)
    fx.addChild(borda, lanca);
    const BATE = 0.14;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            const vai = Math.pow(entre(t, 0, BATE), 2);
            const volta = freiando(entre(t, 0.32, 0.55));
            lanca.x = -raio * 2.4 + raio * 2.3 * vai - raio * 1.6 * volta; // (a ponta para logo depois do centro)
            lanca.alpha = 1 - entre(t, 0.45, 0.6);
            borda.alpha = t < BATE ? 0 : 0.95 * piscada(entre(t, BATE, 0.9));
        },
        vibracao: tremor(raio, BATE),
        deformacao(t) {
            const golpe = piscada(entre(t, BATE - 0.03, 0.32));
            return { sx: 1 - 0.1 * golpe, sy: 1 + 0.04 * golpe, giro: 0.05 * golpe };
        },
    };
}

/** ESTOCADA: uma ESPADA (lâmina prateada, guarda dourada e cabo) estoca o token em linha reta, de baixo à esquerda, com um rastro branco (o BRILHO na ponta saiu a pedido do dono, 11/12/2026). */
function danoDeEstocada(raio: number, corDaBorda: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaBorda);
    const espada = new Container();
    const lamina = new Graphics()
        .poly([0, -raio * 0.07, raio * 1.5, -raio * 0.05, raio * 1.75, 0, raio * 1.5, raio * 0.05, 0, raio * 0.07])
        .fill(0xe4e6ee)
        .stroke({ width: 1, color: 0x7a7c88 })
        .moveTo(raio * 0.05, 0)
        .lineTo(raio * 1.5, 0)
        .stroke({ width: 1, color: 0xa8aab6 }); // (o sulco no meio da lâmina)
    const guarda = new Graphics().roundRect(-raio * 0.06, -raio * 0.28, raio * 0.12, raio * 0.56, raio * 0.04).fill(0xd4a72c).stroke({ width: 1, color: 0x8a6a10 });
    const cabo = new Graphics().rect(-raio * 0.5, -raio * 0.05, raio * 0.44, raio * 0.1).fill(0x5a3a1e).circle(-raio * 0.54, 0, raio * 0.08).fill(0xd4a72c);
    espada.addChild(cabo, guarda, lamina);
    const angulo = -Math.PI / 6; // (sobe um pouco: de baixo à esquerda para o centro)
    espada.rotation = angulo;
    const rastro = new Graphics();
    fx.addChild(borda, rastro, espada);
    const dx = Math.cos(angulo);
    const dy = Math.sin(angulo);
    const PONTA = raio * 1.75; // (o comprimento da guarda até a ponta)
    const BATE = 0.13;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            const vai = Math.pow(entre(t, 0, BATE), 2);
            const volta = freiando(entre(t, 0.35, 0.58));
            const alcance = -raio * 2.6 + raio * 2.85 * vai - raio * 1.8 * volta; // (onde está a PONTA: vem de longe até um pouco depois do centro e volta)
            const base = alcance - PONTA;
            espada.position.set(dx * base, dy * base);
            espada.alpha = 1 - entre(t, 0.48, 0.62);
            rastro.clear();
            if (t < BATE + 0.12) {
                const a = Math.max(0, 1 - entre(t, BATE, BATE + 0.12));
                rastro.moveTo(dx * (alcance - raio * 1.4), dy * (alcance - raio * 1.4)).lineTo(dx * alcance, dy * alcance).stroke({ width: raio * 0.14, color: 0xffffff, alpha: 0.35 * a, cap: "round" });
            }
            borda.alpha = t < BATE ? 0 : 0.95 * piscada(entre(t, BATE, 0.9));
        },
        vibracao: tremor(raio, BATE),
        deformacao(t) {
            const golpe = piscada(entre(t, BATE - 0.03, 0.3));
            return { sx: 1 - 0.08 * golpe, sy: 1 + 0.03 * golpe, giro: 0.04 * golpe };
        },
    };
}

/**
 * FACADA NAS COSTAS: uma FUMAÇA escura surge ATRÁS do token e dela sai uma ADAGA que crava pelas costas, de cima para baixo. A fumaça e a adaga ficam na camada DE
 * BAIXO (`atras`): só aparece o que passa da borda do token, como se viesse mesmo por trás. No golpe, a borda fica vermelha e o token dá um TRANCO para a frente.
 */
function danoFacadaNasCostas(raio: number, corDoSangue: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const borda = vinheta(raio, corDoSangue);
    fx.addChild(borda); // (sem marca na frente: a facada é nas COSTAS; pedido do dono)
    // Atrás: a fumaça (bolas escuras) e a adaga (apontando para baixo à esquerda, vindo de cima à direita).
    const fumacas = Array.from({ length: 7 }, () => {
        const g = new Graphics().circle(0, 0, 1).fill(0x140a1e);
        atras.addChild(g);
        return { g, x: sorteio(0.2, 1.0) * raio, y: sorteio(-1.2, -0.5) * raio, tamanho: sorteio(0.18, 0.3) * raio };
    });
    // (11/12/2026, pedido do dono: "difícil de ver a adaga") A adaga ficou MAIOR, com CONTORNO escuro e um fio claro, e crava menos fundo: mais dela fica fora do token.
    const contorno = { width: Math.max(1.5, raio * 0.035), color: 0x101018 };
    const adaga = new Graphics()
        .poly([0, -raio * 0.1, raio * 1.25, 0, 0, raio * 0.1])
        .fill(0xe8eaf2)
        .stroke(contorno)
        .moveTo(raio * 0.05, -raio * 0.02)
        .lineTo(raio * 1.05, 0)
        .stroke({ width: Math.max(1, raio * 0.025), color: 0xffffff }) // (o fio, claro)
        .roundRect(-raio * 0.07, -raio * 0.26, raio * 0.12, raio * 0.52, raio * 0.04)
        .fill(0x8a6a2a)
        .stroke(contorno)
        .rect(-raio * 0.55, -raio * 0.07, raio * 0.48, raio * 0.14)
        .fill(0x3a2414)
        .stroke(contorno)
        .circle(-raio * 0.6, 0, raio * 0.09)
        .fill(0x8a6a2a)
        .stroke(contorno);
    const angulo = Math.PI * 0.72; // (aponta para baixo e para a esquerda)
    adaga.rotation = angulo;
    const rastro = new Graphics(); // (o risco claro da estocada)
    atras.addChild(rastro, adaga);
    const dx = Math.cos(angulo);
    const dy = Math.sin(angulo);
    const origem = { x: raio * 1.3, y: -raio * 1.7 };
    const BATE = 0.32;
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.2,
        passo(t) {
            const fumaca = entre(t, 0, 0.18) * (1 - entre(t, 0.6, 0.9));
            for (const f of fumacas) {
                f.g.position.set(f.x, f.y - entre(t, 0, 1) * raio * 0.2);
                f.g.scale.set(f.tamanho * (0.5 + 0.7 * entre(t, 0, 0.3)));
                f.g.alpha = 0.85 * fumaca;
            }
            // A adaga: aparece na fumaça, recua um pouco (o "preparo") e crava rápido; fica um instante e sai.
            const preparo = piscada(entre(t, 0.1, BATE - 0.04)) * 0.25;
            const crava = Math.pow(entre(t, BATE - 0.06, BATE), 2);
            const sai = freiando(entre(t, 0.6, 0.8));
            const andou = raio * (-preparo + 0.75 * crava - 0.9 * sai);
            adaga.position.set(origem.x + dx * andou, origem.y + dy * andou);
            adaga.alpha = entre(t, 0.08, 0.18) * (1 - entre(t, 0.72, 0.85));
            rastro.clear();
            const r = piscada(entre(t, BATE - 0.07, BATE + 0.1));
            if (r > 0) {
                const ponta = andou + raio * 1.25;
                rastro
                    .moveTo(origem.x + dx * (ponta - raio * 1.1), origem.y + dy * (ponta - raio * 1.1))
                    .lineTo(origem.x + dx * ponta, origem.y + dy * ponta)
                    .stroke({ width: raio * 0.16, color: 0xffffff, alpha: 0.45 * r, cap: "round" });
            }
            borda.alpha = t < BATE ? 0 : 0.95 * piscada(entre(t, BATE, 1));
        },
        // O TRANCO: o token é jogado para a frente (para baixo à esquerda, para longe da adaga) e volta, tremendo.
        vibracao: (t) => raio * 0.18 * piscada(entre(t, BATE, 0.6)) + tremor(raio, BATE, 1.1)(t),
        deformacao(t) {
            const golpe = piscada(entre(t, BATE - 0.02, 0.5));
            return { sx: 1 + 0.06 * golpe, sy: 1 - 0.1 * golpe, giro: -0.12 * golpe };
        },
    };
}

/** FORÇA: anéis de energia (quase invisíveis, violeta-claros) e linhas de impacto batem no token, que é EMPURRADO para trás, amassa e volta. */
function danoDeForca(raio: number, corDaForca: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDaForca, 0.4);
    const ondas = new Graphics();
    const linhas = new Graphics();
    fx.addChild(borda, ondas, linhas);
    const BATE = 0.15;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            borda.alpha = 0.8 * piscada(entre(t, BATE * 0.5, 0.8));
            ondas.clear();
            for (let i = 0; i < 3; i++) {
                const u = entre(t, i * 0.07, BATE + i * 0.07 + 0.35);
                if (u <= 0 || u >= 1) continue;
                // Ondas que vêm da ESQUERDA e passam pelo token (arcos grandes, finos, translúcidos).
                ondas.arc(-raio * 2.2 + raio * 3 * u, 0, raio * 1.3, -0.7, 0.7).stroke({ width: raio * 0.12 * (1 - u) + 1, color: 0xffffff, alpha: 0.5 * (1 - u) });
            }
            linhas.clear();
            const u = entre(t, BATE, 0.5);
            if (u > 0 && u < 1) {
                for (let i = 0; i < 9; i++) {
                    const a = Math.PI + (i - 4) * 0.22; // (linhas de impacto, do lado do golpe)
                    const r0 = raio * (1.05 + 0.4 * u);
                    linhas.moveTo(Math.cos(a) * r0, Math.sin(a) * r0).lineTo(Math.cos(a) * (r0 + raio * 0.35), Math.sin(a) * (r0 + raio * 0.35)).stroke({ width: 2, color: corDaForca, alpha: 1 - u });
                }
            }
        },
        // O EMPURRÃO: o token anda para a direita (para longe do golpe) e volta, com um tremor por cima.
        vibracao: (t) => raio * 0.28 * piscada(entre(t, BATE, 0.6)) * (t < 1 ? 1 : 0) * -1 + tremor(raio, BATE, 0.5)(t),
        deformacao(t) {
            const golpe = piscada(entre(t, BATE - 0.03, 0.4));
            return { sx: 1 - 0.16 * golpe, sy: 1 + 0.06 * golpe, giro: 0.08 * golpe };
        },
    };
}

/** ELÉTRICO: ARCOS ELÉTRICOS (zigue-zagues azul-claros que mudam a cada quadro) estalam pela borda do token, faíscas pulam, o token pisca em branco e treme miúdo. */
function danoEletrico(raio: number, corDoChoque: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, corDoChoque, 0.4);
    const clarao = disco(raio, 0xffffff);
    const arcos = new Graphics();
    arcos.blendMode = "add";
    const faiscas = new Graphics();
    faiscas.blendMode = "add";
    fx.addChild(borda, clarao, arcos, faiscas);
    /** Um arco: de um ângulo a outro, pela borda (por dentro e por fora), com pontos sorteados a cada quadro. */
    const arco = (comeco: number, abertura: number): number[] => {
        const pontos: number[] = [];
        const passos = 9;
        for (let i = 0; i <= passos; i++) {
            const a = comeco + (abertura * i) / passos;
            const r = raio * (i === 0 || i === passos ? 0.98 : sorteio(0.78, 1.18));
            pontos.push(Math.cos(a) * r, Math.sin(a) * r);
        }
        return pontos;
    };
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA,
        passo(t) {
            const ativo = t < 0.75;
            borda.alpha = 0.85 * piscada(t);
            clarao.alpha = ativo && Math.random() < 0.3 ? 0.35 : 0; // (pisca de vez em quando)
            arcos.clear();
            faiscas.clear();
            if (!ativo) return;
            for (let i = 0; i < 4; i++) {
                if (Math.random() < 0.25) continue; // (os arcos aparecem e somem: estalando)
                const pontos = arco(sorteio(0, Math.PI * 2), sorteio(0.6, 1.4));
                arcos.poly(pontos, false).stroke({ width: raio * 0.09, color: corDoChoque, alpha: 0.55, join: "miter" });
                arcos.poly(pontos, false).stroke({ width: raio * 0.03, color: 0xffffff, join: "miter" });
            }
            for (let i = 0; i < 6; i++) {
                const a = sorteio(0, Math.PI * 2);
                const r0 = raio * sorteio(0.9, 1.1);
                const r1 = r0 + raio * sorteio(0.1, 0.3);
                faiscas.moveTo(Math.cos(a) * r0, Math.sin(a) * r0).lineTo(Math.cos(a + 0.1) * r1, Math.sin(a + 0.1) * r1).stroke({ width: 1.5, color: 0xffffff });
            }
        },
        vibracao: (t) => (t < 0.75 ? raio * 0.035 * Math.sin(t * 140) : 0), // (um tremor miúdo e rápido, de choque)
    };
}

/** GARRAS (era o "demoníaco" da 1ª versão): três GARRAS (curvas, paralelas) rasgam o token na diagonal, uma depois da outra, e o token dá um tranco de lado. */
function danoDeGarras(raio: number, corInfernal: number): EfeitoDeVida {
    const fx = new Container();
    const borda = vinheta(raio, 0x5a0008);
    const garras = Array.from({ length: 3 }, (_, i) => {
        const g = new Graphics();
        const deslocamento = (i - 1) * raio * 0.32;
        // Um rasgo: curva grossa no meio e fina nas pontas (aura vermelha + miolo claro).
        const curva = (largura: number): number[] => {
            const pontos: number[] = [];
            const n = 12;
            for (let k = 0; k <= n; k++) {
                const s = k / n;
                const x = (-0.9 + 1.8 * s) * raio;
                pontos.push(x, deslocamento + Math.sin(s * Math.PI) * raio * 0.18 - largura * Math.sin(s * Math.PI));
            }
            for (let k = n; k >= 0; k--) {
                const s = k / n;
                const x = (-0.9 + 1.8 * s) * raio;
                pontos.push(x, deslocamento + Math.sin(s * Math.PI) * raio * 0.18 + largura * Math.sin(s * Math.PI));
            }
            return pontos;
        };
        g.poly(curva(raio * 0.09)).fill({ color: corInfernal, alpha: 0.75 }).poly(curva(raio * 0.035)).fill(0xffd0c0);
        g.rotation = -Math.PI / 4;
        const mascara = new Graphics().rect(-raio * 1.2, -raio * 1.2, 1, raio * 2.4).fill(0xffffff); // (revela o rasgo da esquerda para a direita)
        mascara.rotation = -Math.PI / 4;
        g.mask = mascara;
        fx.addChild(g, mascara);
        return { g, mascara, atraso: i * 0.07 };
    });
    fx.addChildAt(borda, 0);
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.1,
        passo(t) {
            borda.alpha = 0.95 * piscada(t);
            for (const c of garras) {
                const u = freiando(entre(t, c.atraso, c.atraso + 0.18));
                c.mascara.clear().rect(-raio * 1.3, -raio * 1.3, raio * 2.6 * u, raio * 2.6).fill(0xffffff);
                c.g.alpha = 1 - entre(t, 0.55, 0.85);
            }
        },
        vibracao: tremor(raio, 0.05, 1.2),
        deformacao(t) {
            const golpe = piscada(entre(t, 0.04, 0.4));
            return { sx: 1 - 0.06 * golpe, sy: 1 + 0.03 * golpe, giro: -0.1 * golpe };
        },
    };
}

/** O SELO DEMONÍACO (círculo duplo e estrela de cinco pontas, linhas vermelhas): usado pelo dano e pela cura demoníacos. */
function seloDemoniaco(raio: number, corInfernal: number): Graphics {
    const selo = new Graphics().circle(0, 0, raio * 1.15).stroke({ width: 2, color: corInfernal }).circle(0, 0, raio * 1.0).stroke({ width: 1, color: corInfernal });
    const pontas: number[] = [];
    for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + ((i * 2) % 5) * ((Math.PI * 2) / 5); // (liga as pontas pulando uma: a estrela)
        pontas.push(Math.cos(a) * raio, Math.sin(a) * raio);
    }
    return selo.poly(pontas).stroke({ width: 1.5, color: corInfernal });
}

/** DEMONÍACO (dano; 2ª versão, "parecido com a cura demoníaca"): o SELO vermelho acende sobre o token e gira, a sombra cresce dentro dele e, de repente, uma FUMAÇA vermelho-escura EXPLODE para fora girando, com um clarão vermelho; o token incha e treme. É a cura ao contrário (lá a fumaça entra). */
function danoDemoniaco(raio: number, corInfernal: number): EfeitoDeVida {
    const fx = new Container();
    const selo = seloDemoniaco(raio, corInfernal);
    const sombra = disco(raio, 0x2a0008);
    const clarao = disco(raio, corInfernal);
    clarao.blendMode = "add";
    const borda = vinheta(raio, 0x5a0008);
    fx.addChild(borda, selo, sombra, clarao);
    const fumacas = Array.from({ length: 16 }, (_, i) => {
        const g = new Graphics().circle(0, 0, 1).fill(i % 2 === 0 ? 0x3a0010 : 0x8a0018);
        fx.addChild(g);
        return { g, angulo: (i / 16) * Math.PI * 2, tamanho: sorteio(0.14, 0.24) * raio, alcance: sorteio(1.3, 1.8) };
    });
    const ESTOURA = 0.4;
    return {
        fx,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.3,
        passo(t) {
            selo.rotation = t * 1.6;
            selo.alpha = entre(t, 0, 0.18) * (1 - entre(t, 0.7, 0.95)) * (0.75 + 0.25 * Math.sin(t * 34));
            sombra.alpha = 0.5 * entre(t, 0.05, ESTOURA) * (1 - entre(t, ESTOURA, 0.8));
            clarao.alpha = 0.55 * piscada(entre(t, ESTOURA - 0.03, ESTOURA + 0.3));
            borda.alpha = t < ESTOURA ? 0.4 * entre(t, 0.1, ESTOURA) : 0.95 * (1 - entre(t, ESTOURA + 0.2, 1));
            for (const f of fumacas) {
                const u = freiando(entre(t, ESTOURA, 1)); // (de dentro para fora, girando)
                const d = raio * (0.2 + f.alcance * u);
                const a = f.angulo + u * Math.PI * 1.2;
                f.g.position.set(Math.cos(a) * d, Math.sin(a) * d);
                f.g.scale.set(f.tamanho * (0.5 + 0.9 * u));
                f.g.alpha = t < ESTOURA ? 0 : 0.85 * (1 - entre(t, ESTOURA + 0.15, 1));
            }
        },
        vibracao: tremor(raio, ESTOURA, 1.2),
        deformacao(t) {
            const incha = piscada(entre(t, ESTOURA - 0.05, ESTOURA + 0.3));
            return { sx: 1 + 0.08 * incha, sy: 1 + 0.08 * incha, giro: 0 };
        },
    };
}

/** Uma RUNA (traços retos sorteados numa caixinha de 1 × 1, linhas da cor dada): cada maldição tem as suas. */
function runa(corDaRuna: number): Graphics {
    const g = new Graphics().moveTo(0, -0.5).lineTo(0, 0.5); // (a haste)
    const galhos = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < galhos; i++) {
        const y = sorteio(-0.45, 0.3);
        const lado = Math.random() < 0.5 ? -1 : 1;
        g.moveTo(0, y).lineTo(lado * sorteio(0.25, 0.4), y + sorteio(-0.3, 0.3));
    }
    return g.stroke({ width: 0.13, color: corDaRuna, cap: "round" });
}

/**
 * MALDIÇÃO (2ª versão, 11/12/2026, pedido do dono: "mais amaldiçoado"): um CÍRCULO DE RUNAS escuro acende no chão, atrás do token, soltando FUMAÇA roxa; TENTÁCULOS
 * de sombra sobem e se enrolam no token; as RUNAS giram e fecham nele; DUAS CORRENTES se fecham em X por cima; a MARCA (círculo, triângulo e o OLHO, que se ABRE) é
 * gravada no token e PINGA escuridão; o token escurece, encolhe e treme, mal-assombrado.
 */
function danoDeMaldicao(raio: number, corDaMaldicao: number): EfeitoDeVida {
    const fx = new Container();
    const atras = new Container();
    const claro = 0xe0c0ff;
    // ATRÁS: a poça escura e o círculo de runas no chão (gira devagar), e a fumaça que sobe dele.
    const chao = new Graphics().circle(0, 0, 1).fill({ color: 0x0a0010, alpha: 0.75 }).circle(0, 0, 1).stroke({ width: 0.04, color: corDaMaldicao }).circle(0, 0, 0.84).stroke({ width: 0.02, color: corDaMaldicao });
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        chao.moveTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86).lineTo(Math.cos(a + 0.18) * 0.98, Math.sin(a + 0.18) * 0.98).lineTo(Math.cos(a + 0.3) * 0.88, Math.sin(a + 0.3) * 0.88);
    }
    chao.stroke({ width: 0.025, color: claro });
    const fumacas = Array.from({ length: 8 }, () => {
        const g = new Graphics().circle(0, 0, 0.6).circle(0.5, 0.1, 0.42).circle(-0.5, 0.1, 0.42).fill({ color: 0x2a0a3a, alpha: 0.7 });
        atras.addChild(g);
        return { g, a: sorteio(0, Math.PI * 2), atraso: sorteio(0, 0.4) };
    });
    atras.addChildAt(chao, 0);
    const escuro = disco(raio, 0x14001f);
    const borda = vinheta(raio, corDaMaldicao, 0.5);
    const tentaculos = new Graphics();
    const anel = new Graphics();
    const correntes = new Graphics();
    const pingos = new Graphics();
    fx.addChild(escuro, borda, tentaculos, anel, correntes, pingos);
    const runas = Array.from({ length: 8 }, (_, i) => {
        const g = runa(claro);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, angulo: (i / 8) * Math.PI * 2 };
    });
    // A MARCA: o círculo e o triângulo; o OLHO à parte, para se abrir (escala em y).
    const marca = new Container();
    const sinal = new Graphics().circle(0, 0, 1).stroke({ width: 0.08, color: corDaMaldicao }).poly([0, 0.8, -0.7, -0.4, 0.7, -0.4]).stroke({ width: 0.07, color: corDaMaldicao });
    const olho = new Graphics().ellipse(0, 0, 0.36, 0.2).fill({ color: 0x0a0010, alpha: 0.9 }).ellipse(0, 0, 0.36, 0.2).stroke({ width: 0.07, color: claro }).circle(0, 0, 0.1).fill(0xff3a6a);
    olho.position.set(0, -0.05);
    marca.addChild(sinal, olho);
    marca.blendMode = "add";
    fx.addChild(marca);
    const listaDeTentaculos = Array.from({ length: 5 }, (_, i) => ({ a0: Math.PI / 2 + (i - 2) * 0.45, lado: i % 2 === 0 ? 1 : -1, atraso: i * 0.03 }));
    const listaDePingos = Array.from({ length: 6 }, () => ({ x: sorteio(-0.35, 0.35), atraso: sorteio(0.6, 0.8) }));
    const FECHA = 0.4;
    const MARCA = 0.5;
    /**
     * Uma CORRENTE reta de (x1, y1) a (x2, y2), até a fração `ate`: ELOS em fila, alternando um ANEL de frente (uma elipse vazada, ao longo da corrente) e um de LADO
     * (um traço curto), como uma corrente de verdade.
     */
    const corrente = (x1: number, y1: number, x2: number, y2: number, ate: number, alpha: number): void => {
        const a = Math.atan2(y2 - y1, x2 - x1);
        const passo = raio * 0.16;
        const total = Math.hypot(x2 - x1, y2 - y1) * ate;
        const ca = Math.cos(a);
        const sa = Math.sin(a);
        for (let d = 0, k = 0; d <= total; d += passo, k++) {
            const x = x1 + ca * d;
            const y = y1 + sa * d;
            if (k % 2 === 0) {
                const pontos: number[] = [];
                for (let i = 0; i < 14; i++) {
                    const u = (i / 14) * Math.PI * 2;
                    const ex = Math.cos(u) * raio * 0.12;
                    const ey = Math.sin(u) * raio * 0.065;
                    pontos.push(x + ex * ca - ey * sa, y + ex * sa + ey * ca);
                }
                correntes.poly(pontos).stroke({ width: raio * 0.05 + 2, color: 0x14101a, alpha });
                correntes.poly(pontos).stroke({ width: raio * 0.035, color: 0xa8a4b8, alpha });
            } else {
                const p1 = [x - ca * raio * 0.11, y - sa * raio * 0.11];
                const p2 = [x + ca * raio * 0.11, y + sa * raio * 0.11];
                correntes.moveTo(p1[0], p1[1]).lineTo(p2[0], p2[1]).stroke({ width: raio * 0.05 + 2, color: 0x14101a, alpha, cap: "round" });
                correntes.moveTo(p1[0], p1[1]).lineTo(p2[0], p2[1]).stroke({ width: raio * 0.035, color: 0x8a86a0, alpha, cap: "round" });
            }
        }
    };
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_DANO_LONGA * 1.7,
        passo(t) {
            const fim = 1 - entre(t, 0.82, 1);
            chao.scale.set(raio * 1.55 * freiando(entre(t, 0, 0.15)));
            chao.rotation = -t * 1.2;
            chao.alpha = fim;
            for (const f of fumacas) {
                const u = entre(t, f.atraso, f.atraso + 0.5);
                f.g.position.set(Math.cos(f.a) * raio * 1.3, Math.sin(f.a) * raio * 0.5 - u * raio * 0.9);
                f.g.scale.set(raio * (0.2 + 0.2 * u));
                f.g.alpha = piscada(u) * fim;
            }
            // Os TENTÁCULOS: sobem de baixo do token e se enrolam nele (a ponta curva para dentro).
            tentaculos.clear();
            for (const tc of listaDeTentaculos) {
                const cresce = freiando(entre(t, 0.08 + tc.atraso, 0.45 + tc.atraso));
                if (cresce <= 0.02) continue;
                const pontos: number[] = [];
                const n = 18;
                for (let k = 0; k <= n; k++) {
                    const s = (k / n) * cresce;
                    const a = tc.a0 + tc.lado * s * 2.4 + Math.sin(t * 14 + k) * 0.05;
                    const r = raio * (1.35 - 0.4 * s);
                    pontos.push(Math.cos(a) * r, Math.sin(a) * r);
                }
                tentaculos.poly(pontos, false).stroke({ width: raio * 0.13, color: 0x12001c, alpha: 0.9 * fim, cap: "round", join: "round" });
                tentaculos.poly(pontos, false).stroke({ width: raio * 0.04, color: corDaMaldicao, alpha: 0.8 * fim, cap: "round", join: "round" });
            }
            // As RUNAS: giram e fecham no token.
            const fecha = freiando(entre(t, 0, FECHA));
            const entra = entre(t, FECHA, MARCA);
            const r = raio * (1.75 - 0.8 * fecha - 0.8 * entra);
            anel.clear();
            if (t < MARCA) anel.circle(0, 0, r).stroke({ width: 1.5, color: corDaMaldicao, alpha: 0.7 * entre(t, 0, 0.15) });
            for (const g of runas) {
                const a = g.angulo + t * 3.2;
                g.g.position.set(Math.cos(a) * r, Math.sin(a) * r);
                g.g.scale.set(raio * 0.22 * (1 - 0.6 * entra));
                g.g.alpha = entre(t, 0, 0.15) * (1 - entra);
            }
            // As CORRENTES: entram das pontas e se fecham em X sobre o token.
            correntes.clear();
            const prende = freiando(entre(t, 0.36, 0.5));
            if (prende > 0) {
                const d = raio * 1.15;
                corrente(-d, -d, d, d, prende, fim);
                corrente(d, -d, -d, d, prende, fim);
            }
            // A MARCA: gravada no token; o olho se abre e o sinal pulsa.
            const aparece = entre(t, MARCA - 0.02, MARCA + 0.08);
            marca.scale.set(raio * 0.6 * (1.4 - 0.4 * aparece));
            marca.alpha = aparece * fim * (0.8 + 0.2 * Math.sin(t * 40));
            olho.scale.y = freiando(entre(t, MARCA + 0.06, MARCA + 0.18));
            pingos.clear();
            for (const p of listaDePingos) {
                const u = entre(t, p.atraso, p.atraso + 0.2);
                if (u <= 0 || u >= 1) continue;
                const x = raio * p.x;
                const y = raio * (0.3 + 0.8 * u * u);
                pingos.moveTo(x, raio * 0.3).lineTo(x, y).stroke({ width: raio * 0.035, color: 0x12001c, alpha: 1 - u * 0.5, cap: "round" });
                pingos.circle(x, y, raio * 0.05).fill({ color: corDaMaldicao, alpha: 1 - u * 0.5 });
            }
            escuro.alpha = (0.6 + 0.1 * Math.sin(t * 50)) * entre(t, 0.3, MARCA + 0.1) * fim;
            borda.alpha = 0.95 * entre(t, FECHA, MARCA) * fim;
        },
        vibracao: tremor(raio, MARCA, 0.8),
        deformacao(t) {
            const aperta = piscada(entre(t, 0.45, 1));
            return { sx: 1 - 0.08 * aperta, sy: 1 - 0.08 * aperta, giro: 0.08 * Math.sin(t * 28) * aperta };
        },
    };
}

/** FLORES: flores (cinco pétalas e o miolo amarelo) DESABROCHAM em volta e em cima do token, girando um pouco; depois soltam pétalas que sobem. */
function curaDeFlores(raio: number, corDaFlor: number): EfeitoDeVida {
    const fx = new Container();
    const brilho = disco(raio, corDaFlor);
    fx.addChild(brilho);
    const cores = [corDaFlor, 0xffffff, 0xffd166, 0xc7a0ff];
    const flores = Array.from({ length: 9 }, (_, i) => {
        const g = new Graphics();
        const corDaPetala = cores[i % cores.length];
        for (let k = 0; k < 5; k++) {
            const a = (k / 5) * Math.PI * 2;
            g.ellipse(Math.cos(a) * 0.55, Math.sin(a) * 0.55, 0.42, 0.42).fill(corDaPetala);
        }
        g.circle(0, 0, 0.32).fill(0xffc83a).circle(0, 0, 0.32).stroke({ width: 0.06, color: 0xd99a1a });
        fx.addChild(g);
        const angulo = (i / 9) * Math.PI * 2 + sorteio(-0.3, 0.3);
        const distancia = i % 3 === 0 ? sorteio(0, 0.4) : sorteio(0.75, 1.05);
        return { g, x: Math.cos(angulo) * distancia * raio, y: Math.sin(angulo) * distancia * raio, atraso: sorteio(0, 0.3), tamanho: sorteio(0.14, 0.22) * raio };
    });
    const petalas = Array.from({ length: 14 }, (_, i) => {
        const g = new Graphics().ellipse(0, 0, 1, 0.55).fill(cores[i % cores.length]);
        fx.addChild(g);
        return { g, x: sorteio(-0.9, 0.9) * raio, atraso: sorteio(0.35, 0.6), fase: sorteio(0, Math.PI * 2), tamanho: sorteio(0.05, 0.08) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_TIPO * 1.2,
        passo(t) {
            brilho.alpha = 0.3 * piscada(t);
            for (const f of flores) {
                const abre = freiando(entre(t, f.atraso, f.atraso + 0.3));
                f.g.position.set(f.x, f.y);
                f.g.scale.set(f.tamanho * abre);
                f.g.rotation = abre * 1.2;
                f.g.alpha = 1 - entre(t, 0.7, 0.95);
            }
            for (const p of petalas) {
                const u = entre(t, p.atraso, p.atraso + 0.4);
                p.g.position.set(p.x + Math.sin(u * 6 + p.fase) * raio * 0.15, raio * 0.3 - u * raio * 1.4);
                p.g.rotation = u * 4 + p.fase;
                p.g.scale.set(p.tamanho);
                p.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: parado,
    };
}

/** PRIMAL: um ANEL ÂMBAR com marcas acende no chão, embaixo do token; chamas verdes e âmbar sobem dele e o token CRESCE de força por um instante. */
function curaPrimal(raio: number, corPrimal: number): EfeitoDeVida {
    const fx = new Container();
    const anel = new Graphics().ellipse(0, 0, raio * 1.05, raio * 0.32).stroke({ width: 3, color: corPrimal }).ellipse(0, 0, raio * 0.85, raio * 0.24).stroke({ width: 1.5, color: 0x9bd35a });
    for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        anel.moveTo(Math.cos(a) * raio * 0.88, Math.sin(a) * raio * 0.26).lineTo(Math.cos(a) * raio * 1.02, Math.sin(a) * raio * 0.31); // (as marcas)
    }
    anel.stroke({ width: 2, color: 0xffe08a });
    anel.blendMode = "add";
    anel.position.set(0, raio * 0.85);
    const brilho = disco(raio, corPrimal);
    fx.addChild(brilho, anel);
    const forma = [0, -1, 0.4, -0.2, 0.35, 0.35, 0, 0.6, -0.35, 0.35, -0.4, -0.2];
    const chamas = Array.from({ length: 16 }, (_, i) => {
        const g = new Graphics().poly(forma).fill({ color: i % 2 === 0 ? 0x7fd13f : corPrimal, alpha: 0.8 });
        g.blendMode = "add";
        fx.addChild(g);
        const a = sorteio(0, Math.PI * 2);
        return { g, x: Math.cos(a) * raio * 0.95, y: raio * 0.85 + Math.sin(a) * raio * 0.28, atraso: sorteio(0.1, 0.5), tamanho: sorteio(0.1, 0.18) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_TIPO * 1.2,
        passo(t) {
            anel.alpha = entre(t, 0, 0.2) * (1 - entre(t, 0.75, 1));
            anel.scale.set(0.7 + 0.3 * freiando(entre(t, 0, 0.3)));
            brilho.alpha = 0.3 * piscada(entre(t, 0.2, 1));
            for (const c of chamas) {
                const u = entre(t, c.atraso, c.atraso + 0.45);
                c.g.position.set(c.x, c.y - u * raio * 1.6);
                c.g.scale.set(c.tamanho * (1 - 0.5 * u), c.tamanho * 1.8 * (1 - 0.3 * u));
                c.g.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
            }
        },
        vibracao: parado,
        deformacao(t) {
            const forca = 0.1 * piscada(entre(t, 0.25, 0.85));
            return { sx: 1 + forca, sy: 1 + forca, giro: 0 };
        },
    };
}

/** ENERGIA: orbes azul-claros (com brilho) GIRAM EM ESPIRAL de fora para dentro e entram no token, que dá um clarão azul e solta um anel. */
function curaDeEnergia(raio: number, corDaEnergia: number): EfeitoDeVida {
    const fx = new Container();
    const clarao = disco(raio, corDaEnergia);
    clarao.blendMode = "add";
    const anel = new Graphics().circle(0, 0, 1).stroke({ width: 0.06, color: 0xffffff });
    anel.blendMode = "add";
    fx.addChild(clarao, anel);
    const orbes = Array.from({ length: 10 }, (_, i) => {
        const g = new Graphics().circle(0, 0, 1).fill({ color: corDaEnergia, alpha: 0.35 }).circle(0, 0, 0.5).fill(0xffffff);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, angulo: (i / 10) * Math.PI * 2, atraso: sorteio(0, 0.15), tamanho: sorteio(0.08, 0.13) * raio };
    });
    const ENTRA = 0.6;
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_TIPO * 1.2,
        passo(t) {
            for (const o of orbes) {
                const u = entre(t, o.atraso, ENTRA);
                const d = raio * 1.6 * (1 - u);
                const a = o.angulo + u * Math.PI * 2.5;
                o.g.position.set(Math.cos(a) * d, Math.sin(a) * d);
                o.g.scale.set(o.tamanho * (1 - 0.5 * u));
                o.g.alpha = u >= 1 ? 0 : entre(t, o.atraso, o.atraso + 0.1);
            }
            clarao.alpha = 0.3 * piscada(entre(t, ENTRA - 0.08, 1));
            const v = entre(t, ENTRA, 1);
            anel.scale.set(raio * (0.6 + 0.9 * freiando(v)));
            anel.alpha = v <= 0 || v >= 1 ? 0 : 1 - v;
        },
        vibracao: parado,
    };
}

/** Um CORAÇÃO (dois lóbulos redondos em cima e a ponta embaixo; ~1,9 de largura e ~1,4 de altura, o centro no meio): o tamanho vem da escala. Redesenhado em 11/12/2026 (o antigo saía pontudo, com cara de escudo). */
export function coracao(corDoCoracao: number): Graphics {
    return new Graphics()
        .moveTo(0, 0.7)
        .bezierCurveTo(-0.2, 0.5, -0.95, 0.1, -0.95, -0.25)
        .bezierCurveTo(-0.95, -0.75, -0.2, -0.85, 0, -0.35)
        .bezierCurveTo(0.2, -0.85, 0.95, -0.75, 0.95, -0.25)
        .bezierCurveTo(0.95, 0.1, 0.2, 0.5, 0, 0.7)
        .fill(corDoCoracao);
}

/** ENERGIA VITAL: um CORAÇÃO aparece sobre o token e BATE DUAS VEZES; a cada batida sai um anel rosa e o token pulsa; a LINHA DO BATIMENTO corre pelo meio. */
function curaDeEnergiaVital(raio: number, corDaVida: number): EfeitoDeVida {
    const fx = new Container();
    const brilho = disco(raio, corDaVida);
    const aneis = new Graphics();
    const linha = new Graphics();
    const coracaoGrande = coracao(corDaVida);
    const reflexo = new Graphics().ellipse(0, 0, 0.22, 0.12).fill(0xffffff); // (o brilho no lóbulo da esquerda)
    reflexo.alpha = 0.45;
    reflexo.position.set(-0.5, -0.45);
    reflexo.rotation = -0.6;
    coracaoGrande.addChild(reflexo);
    fx.addChild(brilho, aneis, linha, coracaoGrande);
    // A batida: dois pulsos curtos (como "tum-tum"), em 0.3 e 0.5.
    const batida = (t: number): number => Math.max(piscada(entre(t, 0.25, 0.37)), piscada(entre(t, 0.45, 0.57)));
    // A linha do batimento: reta, um pico para cima e um para baixo no meio, reta de novo (em unidades do raio, de −1 a 1 em x).
    const formaDaLinha = [-1, 0, -0.35, 0, -0.25, -0.15, -0.12, 0.35, 0.02, -0.75, 0.15, 0.25, 0.25, 0, 1, 0];
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_TIPO * 1.3,
        passo(t) {
            const pulso = batida(t);
            coracaoGrande.alpha = entre(t, 0.05, 0.2) * (1 - entre(t, 0.75, 0.95));
            coracaoGrande.scale.set(raio * (0.4 + 0.12 * pulso));
            coracaoGrande.position.set(0, -raio * 0.05);
            brilho.alpha = 0.15 + 0.3 * pulso * (1 - entre(t, 0.8, 1));
            aneis.clear();
            for (const inicio of [0.25, 0.45]) {
                const u = entre(t, inicio, inicio + 0.35);
                if (u > 0 && u < 1) aneis.circle(0, 0, raio * (0.6 + 0.8 * u)).stroke({ width: 3 * (1 - u) + 1, color: corDaVida, alpha: 1 - u });
            }
            // A linha aparece da esquerda para a direita e depois some.
            linha.clear();
            const quanto = entre(t, 0.1, 0.6);
            const pontos: number[] = [];
            for (let k = 0; k < formaDaLinha.length; k += 2) {
                const x = formaDaLinha[k];
                if ((x + 1) / 2 > quanto) break;
                pontos.push(x * raio * 0.95, raio * 0.45 + formaDaLinha[k + 1] * raio * 0.35);
            }
            if (pontos.length >= 4) linha.poly(pontos, false).stroke({ width: 2.5, color: 0xffffff, alpha: 1 - entre(t, 0.7, 0.95), join: "round", cap: "round" });
        },
        vibracao: parado,
        deformacao(t) {
            const pulso = 0.06 * batida(t);
            return { sx: 1 + pulso, sy: 1 + pulso, giro: 0 };
        },
    };
}

/** CHAKRA: os SETE CHAKRAS (pontos nas cores do arco-íris, do pé à cabeça) acendem de baixo para cima no meio do token; no fim, uma auréola violeta se abre sobre ele. */
function curaDeChakra(raio: number, corDoChakra: number): EfeitoDeVida {
    const fx = new Container();
    const cores = [0xe53935, 0xfb8c00, 0xfdd835, 0x43a047, 0x1e88e5, 0x3949ab, 0x8e24aa];
    const brilho = disco(raio, corDoChakra);
    const coluna = new Graphics().rect(-raio * 0.04, -raio * 0.8, raio * 0.08, raio * 1.6).fill({ color: 0xffffff, alpha: 0.35 });
    coluna.blendMode = "add";
    fx.addChild(brilho, coluna);
    const pontos = cores.map((c, i) => {
        const g = new Graphics().circle(0, 0, 1.6).fill({ color: c, alpha: 0.35 }).circle(0, 0, 1).fill(c).circle(0, 0, 0.45).fill(0xffffff);
        g.blendMode = "add";
        g.position.set(0, raio * (0.75 - (1.5 * i) / (cores.length - 1)));
        fx.addChild(g);
        return g;
    });
    const aureola = new Graphics().ellipse(0, 0, raio * 0.55, raio * 0.16).stroke({ width: 3, color: corDoChakra }).ellipse(0, 0, raio * 0.55, raio * 0.16).stroke({ width: 8, color: corDoChakra, alpha: 0.3 });
    aureola.blendMode = "add";
    aureola.position.set(0, -raio * 1.05);
    fx.addChild(aureola);
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            coluna.alpha = entre(t, 0, 0.1) * (1 - entre(t, 0.8, 1));
            pontos.forEach((g, i) => {
                const acende = entre(t, 0.05 + i * 0.07, 0.15 + i * 0.07);
                g.scale.set(raio * 0.08 * (0.6 + 0.6 * acende + 0.15 * Math.sin(t * 20 + i)));
                g.alpha = acende * (1 - entre(t, 0.8, 1));
            });
            const v = entre(t, 0.6, 0.8);
            aureola.scale.set(0.4 + 0.6 * freiando(v));
            aureola.alpha = v * (1 - entre(t, 0.85, 1));
            brilho.alpha = 0.25 * piscada(entre(t, 0.4, 1));
        },
        vibracao: parado,
    };
}

/** ALQUIMIA: um CÍRCULO DE TRANSMUTAÇÃO dourado se DESENHA sobre o token (o círculo, um triângulo, um quadrado e marcas), brilha, e faíscas douradas sobem. */
function curaDeAlquimia(raio: number, corDoOuro: number): EfeitoDeVida {
    const fx = new Container();
    const desenho = new Graphics();
    desenho.blendMode = "add";
    const brilho = disco(raio, corDoOuro);
    fx.addChild(brilho, desenho);
    const R = raio * 1.1;
    /** Um traço reto, desenhado só até a fração `u` (0 a 1). */
    const tracoParcial = (x0: number, y0: number, x1: number, y1: number, u: number): void => {
        if (u <= 0) return;
        desenho.moveTo(x0, y0).lineTo(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u);
    };
    const triangulo = [0, 1, 2].map((i) => ({ x: Math.cos(-Math.PI / 2 + (i * Math.PI * 2) / 3) * R * 0.92, y: Math.sin(-Math.PI / 2 + (i * Math.PI * 2) / 3) * R * 0.92 }));
    const quadrado = [0, 1, 2, 3].map((i) => ({ x: Math.cos(Math.PI / 4 + (i * Math.PI) / 2) * R * 0.46, y: Math.sin(Math.PI / 4 + (i * Math.PI) / 2) * R * 0.46 }));
    const faiscas = Array.from({ length: 12 }, () => {
        const g = estrela(4, 0.35, 0xfff0b0);
        g.blendMode = "add";
        fx.addChild(g);
        return { g, x: sorteio(-0.9, 0.9) * raio, atraso: sorteio(0.45, 0.7), tamanho: sorteio(0.06, 0.1) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            desenho.clear();
            const some = 1 - entre(t, 0.8, 1);
            const brilhoDoTraco = 1 + 0.6 * piscada(entre(t, 0.5, 0.75)); // (o círculo pronto BRILHA um instante)
            const u1 = entre(t, 0, 0.25);
            if (u1 > 0) desenho.arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * u1).stroke({ width: 2.2 * brilhoDoTraco, color: corDoOuro, alpha: some });
            const u2 = entre(t, 0.12, 0.35);
            if (u2 > 0) desenho.arc(0, 0, R * 0.92, Math.PI / 2, Math.PI / 2 - Math.PI * 2 * u2, true).stroke({ width: 1.2 * brilhoDoTraco, color: corDoOuro, alpha: some });
            for (let i = 0; i < 3; i++) {
                const a = triangulo[i];
                const b = triangulo[(i + 1) % 3];
                tracoParcial(a.x, a.y, b.x, b.y, entre(t, 0.25 + i * 0.05, 0.35 + i * 0.05));
            }
            for (let i = 0; i < 4; i++) {
                const a = quadrado[i];
                const b = quadrado[(i + 1) % 4];
                tracoParcial(a.x, a.y, b.x, b.y, entre(t, 0.35 + i * 0.03, 0.45 + i * 0.03));
            }
            desenho.stroke({ width: 1.8 * brilhoDoTraco, color: corDoOuro, alpha: some });
            // As MARCAS: bolinhas nos vértices do triângulo e no centro.
            if (t > 0.45) {
                for (const v of triangulo) desenho.circle(v.x, v.y, raio * 0.07).fill({ color: 0xfff0b0, alpha: some });
                desenho.circle(0, 0, raio * 0.1).stroke({ width: 1.5, color: 0xfff0b0, alpha: some });
            }
            brilho.alpha = 0.3 * piscada(entre(t, 0.45, 1));
            for (const f of faiscas) {
                const u = entre(t, f.atraso, f.atraso + 0.3);
                f.g.position.set(f.x, raio * 0.5 - u * raio * 1.3);
                f.g.scale.set(f.tamanho);
                f.g.rotation = u * 3;
                f.g.alpha = u <= 0 || u >= 1 ? 0 : 1 - u;
            }
        },
        vibracao: parado,
    };
}

/** DEMONÍACO (cura): um SELO vermelho (círculo e estrela) acende embaixo do token, fumaça vermelho-escura entra GIRANDO nele, e ele brilha em vermelho-escuro. */
function curaDemoniaca(raio: number, corInfernal: number): EfeitoDeVida {
    const fx = new Container();
    const selo = seloDemoniaco(raio, corInfernal); // (cor normal: "somar" com o token o deixava amarelado)
    const sombra = disco(raio, 0x2a0008);
    const brilho = disco(raio, corInfernal);
    brilho.blendMode = "add";
    fx.addChild(selo, sombra, brilho);
    const fumacas = Array.from({ length: 14 }, (_, i) => {
        const g = new Graphics().circle(0, 0, 1).fill(i % 2 === 0 ? 0x3a0010 : 0x7a0018);
        fx.addChild(g);
        return { g, angulo: (i / 14) * Math.PI * 2, atraso: sorteio(0, 0.2), tamanho: sorteio(0.12, 0.2) * raio };
    });
    return {
        fx,
        duracao: MS_ANIMACAO_CURA_LONGA,
        passo(t) {
            selo.rotation = -t * 1.2;
            selo.alpha = entre(t, 0, 0.2) * (1 - entre(t, 0.75, 1)) * (0.75 + 0.25 * Math.sin(t * 30));
            sombra.alpha = 0.35 * piscada(entre(t, 0, 0.7));
            for (const f of fumacas) {
                const u = entre(t, f.atraso, f.atraso + 0.55); // (de fora para dentro, girando)
                const d = raio * 1.5 * (1 - u);
                const a = f.angulo + u * Math.PI * 1.5;
                f.g.position.set(Math.cos(a) * d, Math.sin(a) * d);
                f.g.scale.set(f.tamanho * (1 - 0.6 * u));
                f.g.alpha = u <= 0 || u >= 1 ? 0 : 0.8 * piscada(u);
            }
            brilho.alpha = 0.45 * piscada(entre(t, 0.5, 1));
        },
        vibracao: parado,
    };
}

/**
 * Monta a animação de DANO ou CURA do TIPO dado (o `id` de TIPOS_DE_DANO/TIPOS_DE_CURA; null ou um tipo desconhecido = a animação comum) para um token de raio `raio`.
 */
export function criarEfeitoDeVida(efeito: "dano" | "cura", tipoPedido: string | null | undefined, raio: number, origem?: number): EfeitoDeVida {
    const tipo = sortearTipo(tipoPedido); // (o "corte-aleatorio" vira um corte de verdade)
    const montado = montarEfeito(efeito, tipo, raio);
    montado.duracao += MS_EXTRA_ANIMACAO_VIDA; // (todas um pouco mais longas: o tempo de cada parte estica junto, porque tudo anda por `t`, de 0 a 1)
    const direcao = efeito === "dano" && tipo ? DIRECAO_DO_DANO[tipo] : undefined;
    return direcao && origem !== undefined ? orientar(montado, direcao.vem, origem, direcao.jeito) : montado;
}

/**
 * DE ONDE CHEGA cada animação de DANO que tem direção (4ª rodada, 11/12/2026, pedido do dono: "que a animação, onde cabe, venha da direção do caster"): `vem` = o
 * ângulo, visto do alvo, de onde o golpe chega no desenho original (π = da esquerda, −3π/4 = de cima à esquerda; y cresce para baixo). Com quem lançou conhecido,
 * `orientar` vira a animação para chegar do lado dele: "girar" = gira (ou espelha, o que deixar o "para cima" mais para cima) para vir EXATAMENTE da direção dele;
 * "espelhar" = só espelha na horizontal quando ele está do outro lado (as que têm gravidade: pedra, água, vento, soco e chute). Os tipos fora da lista não têm lado.
 */
const DIRECAO_DO_DANO: Record<string, { vem: number; jeito: "girar" | "espelhar" }> = {
    flecha: { vem: (-Math.PI * 3) / 4, jeito: "girar" },
    virote: { vem: 0, jeito: "girar" },
    bala: { vem: Math.PI, jeito: "girar" },
    lanca: { vem: Math.PI, jeito: "girar" },
    estocada: { vem: (Math.PI * 3) / 4, jeito: "girar" },
    "dreno-de-vida": { vem: -Math.PI / 4, jeito: "girar" }, // (os fios de vida são puxados PARA quem lançou)
    espiritual: { vem: Math.PI, jeito: "girar" }, // (a alma vem de quem lançou e sai do outro lado)
    pedra: { vem: (-Math.PI * 3) / 4, jeito: "espelhar" },
    soco: { vem: Math.PI, jeito: "espelhar" },
    chute: { vem: (Math.PI * 3) / 4, jeito: "espelhar" },
    agua: { vem: Math.PI, jeito: "espelhar" },
    vento: { vem: Math.PI, jeito: "espelhar" },
    zarabatana: { vem: Math.PI, jeito: "girar" }, // (8ª leva: animacoesDeVidaExtras.ts)
    desintegracao: { vem: Math.PI, jeito: "girar" },
    atropelamento: { vem: Math.PI, jeito: "espelhar" }, // (a roda e a rachadura andam pelo CHÃO: só espelham)
    sismico: { vem: Math.PI, jeito: "espelhar" },
};

/**
 * Vira uma animação que chega de `vem` para chegar de `para` (ângulos vistos do alvo). As camadas ganham um contêiner por fora (girado e/ou espelhado) e o empurrão
 * do corpo (`dx`, `dy`, `giro`) vira junto. Espelhar = refletir na linha do meio entre as duas direções (contêiner girado `vem + para` com a escala y = −1).
 */
function orientar(efeito: EfeitoDeVida, vem: number, para: number, jeito: "girar" | "espelhar"): EfeitoDeVida {
    let rotacao: number;
    let espelho: boolean;
    if (jeito === "espelhar") {
        if (Math.cos(vem) * Math.cos(para) >= 0) return efeito; // (do mesmo lado: fica como é)
        rotacao = Math.PI; // (girar π com y espelhado = espelhar na horizontal)
        espelho = true;
    } else {
        espelho = -Math.cos(vem + para) > Math.cos(para - vem); // (o que deixar o "para cima" da tela mais para cima)
        rotacao = espelho ? vem + para : para - vem;
    }
    const envolver = (c: Container): Container => {
        const fora = new Container();
        fora.addChild(c);
        fora.rotation = rotacao;
        fora.scale.y = espelho ? -1 : 1;
        return fora;
    };
    const cos = Math.cos(rotacao);
    const sen = Math.sin(rotacao);
    const deformacao = efeito.deformacao;
    return {
        ...efeito,
        fx: envolver(efeito.fx),
        atras: efeito.atras ? envolver(efeito.atras) : undefined,
        deformacao: deformacao
            ? (t) => {
                  const d = deformacao(t);
                  const dx = d.dx ?? 0;
                  const dy = espelho ? -(d.dy ?? 0) : (d.dy ?? 0);
                  return { ...d, dx: dx * cos - dy * sen, dy: dx * sen + dy * cos, giro: espelho ? -d.giro : d.giro };
              }
            : undefined,
    };
}

function montarEfeito(efeito: "dano" | "cura", tipo: string | null | undefined, raio: number): EfeitoDeVida {
    const refeito = montarEfeitoRefeito(efeito, tipo, raio); // (as animações REFEITAS em 11/12/2026 ficam em animacoesDeVidaRefeitas.ts e valem antes de todas)
    if (refeito) return refeito;
    const extra = montarEfeitoExtra(efeito, tipo, raio); // (os tipos da 8ª leva ficam em animacoesDeVidaExtras.ts)
    if (extra) return extra;
    const mais = montarEfeitoMais(efeito, tipo, raio); // (os tipos da 3ª leva ficam em animacoesDeVidaMais.ts)
    if (mais) return mais;
    if (efeito === "dano") {
        const c = (id: string): number => cor(TIPOS_DE_DANO, id, COR_DANO);
        switch (tipo) {
            case "corte-vertical":
                return danoDeCorte(raio, [Math.PI / 2], c("corte-vertical")); // (de cima para baixo)
            case "corte-horizontal":
                return danoDeCorte(raio, [Math.PI], c("corte-horizontal")); // (da direita para a esquerda)
            case "corte-duplo":
                return danoDeCorte(raio, [-Math.PI / 4, (Math.PI * 5) / 4], c("corte-duplo")); // (um X)
            case "corte-diagonal":
                return danoDeCorte(raio, [(Math.PI * 5) / 4], c("corte-diagonal")); // (a outra diagonal: a do corte comum é −π/4)
            case "lanca":
                return danoDeLanca(raio, c("lanca"));
            case "estocada":
                return danoDeEstocada(raio, c("estocada"));
            case "facada-nas-costas":
                return danoFacadaNasCostas(raio, c("facada-nas-costas"));
            case "flecha":
                return danoDeFlecha(raio, c("flecha"));
            case "forca":
                return danoDeForca(raio, c("forca"));
            case "eletrico":
                return danoEletrico(raio, c("eletrico"));
            case "garras":
                return danoDeGarras(raio, c("garras"));
            case "demoniaco":
                return danoDemoniaco(raio, c("demoniaco"));
            case "maldicao":
                return danoDeMaldicao(raio, c("maldicao"));
            case "concussao":
                return danoDeConcussao(raio, c("concussao"));
            case "mordida":
                return danoDeMordida(raio, c("mordida"));
            case "esmagamento":
                return danoDeEsmagamento(raio, c("esmagamento"));
            case "acido":
                return danoDeAcido(raio, c("acido"));
            case "necrotico":
                return danoNecrotico(raio, c("necrotico"));
            case "radiante":
                return danoRadiante(raio, c("radiante"));
            case "trovejante":
                return danoTrovejante(raio, c("trovejante"));
            case "venenoso":
                return danoVenenoso(raio, c("venenoso"));
            case "arcano":
                return danoArcano(raio, c("arcano"));
            case "musica":
                return danoDeMusica(raio, c("musica"));
            case "psiquico":
                return danoPsiquico(raio, c("psiquico"));
            case "frio": // (era o "gelo" até 11/12/2026; o "gelo" agora CONGELA o token: animacoesDeVidaMais.ts)
                return danoDeGelo(raio, c("frio"));
            case "raizes":
                return danoDeRaizes(raio, c("raizes"));
            case "escuridao":
                return danoDeEscuridao(raio, c("escuridao"));
            default:
                return danoDeCorte(raio, [-Math.PI / 4], COR_DANO);
        }
    }
    const c = (id: string): number => cor(TIPOS_DE_CURA, id, COR_CURA);
    switch (tipo) {
        case "luz":
            return curaDeLuz(raio, c("luz"));
        case "religiosa":
            return curaReligiosa(raio, c("religiosa"));
        case "medicina":
            return curaDeMedicina(raio, c("medicina"));
        case "flores":
            return curaDeFlores(raio, c("flores"));
        case "primal":
            return curaPrimal(raio, c("primal"));
        case "energia":
            return curaDeEnergia(raio, c("energia"));
        case "energia-vital":
            return curaDeEnergiaVital(raio, c("energia-vital"));
        case "chakra":
            return curaDeChakra(raio, c("chakra"));
        case "alquimia":
            return curaDeAlquimia(raio, c("alquimia"));
        case "demoniaco":
            return curaDemoniaca(raio, c("demoniaco"));
        case "pocao":
            return curaDePocao(raio, c("pocao"));
        default:
            return curaComum(raio);
    }
}
