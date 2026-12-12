// =====================================================================
// A ANIMAÇÃO DE QUEM LANÇA (11/12/2026; 2ª versão na 4ª rodada do mesmo dia, pedido do dono: "as bordas parecem muito umas com as outras, dê mais personalidade a
// cada uma, com formas, tipo, origem"). Quando o número arrastado do chat sai da rolagem de um TOKEN e cai em OUTRO token, o token que rolou faz um GESTO voltado
// para o alvo, enquanto o alvo mostra o dano ou a cura. Usado em si mesmo, só o dano ou a cura aparecem (o servidor nem manda o lançador).
//
// CADA TIPO TEM O SEU GESTO, que combina com a animação que o ALVO mostra (no estilo, no movimento ou na origem). Exemplos:
//   - corpo a corpo: o token avança e volta; o CORTE na frente dele é a MESMA lâmina, na mesma direção, do corte que aparece no alvo; garras, mordida (mandíbula),
//     lança e espada (estocam), soco e chute (o punho e o pé fazem o arco do golpe), esmagamento (pula e cai), facada nas costas (some na fumaça);
//   - à distância: o ARCO (grande) solta a flecha, a BESTA solta o virote, a pistola dispara a bala, a funda gira a pedra sobre a cabeça e a solta;
//   - elementos: água e fogo são PROJETADOS do token, o ácido é ARREMESSADO (um frasco), o trovejante SAI DO TOKEN PARA CIMA, o elétrico estala EM VOLTA dele, o
//     magma racha o chão até o alvo; raízes: a energia DESCE pelo token e as raízes correm pelo chão;
//   - cura: o token JUNTA AS MÃOS (religiosa), OFERECE a tigela (culinária), joga a poção, DANÇA soltando notas (música), desenrola a atadura (medicina)...;
//   - o dreno de vida PUXA a vida do alvo PARA DENTRO do token.
// O círculo de marcas girando em volta (a 1ª versão, igual para todos) ficou só para o ARCANO e a cura ARCANA.
//
// COMO É FEITO: um "kit" (o token, a direção do alvo, as duas camadas) e PEÇAS que se combinam (`corte`, `projetil`, `jato`, `circuloNoChao`, `acima`...); cada tipo
// é uma RECEITA: as peças e o MOVIMENTO do corpo (avançar, coice, pular, dançar...). Devolve um EfeitoDeVida (o mesmo formato das animações de dano e cura).
// `angulo` = a direção do alvo, em radianos. Tempos em fração da animação (0 a 1); tamanhos em raios do token.
// =====================================================================

import { Container, Graphics } from "pixi.js";
import { AVANCO_GOLPE_LANCAMENTO, COICE_DISPARO_LANCAMENTO, COR_CURA, COR_DANO, LARGURA_CORTE_DANO, MS_ANIMACAO_LANCAMENTO, TIPOS_DE_CURA, TIPOS_DE_DANO } from "../config";
import { type Deformacao, type EfeitoDeVida, bezier, cor, disco, entre, estrela, freiando, lamina, misturar, notaMusical, parado, piscada, rastroDeGolpe, sorteio, tremor } from "./animacoesBase";
import { coracao, maosEmOracao } from "./animacoesDeVida";
import { labios } from "./animacoesDeVidaExtras";
import { chama, cranioComChifres, estrelaDeImpacto, fantasma, gota, letraZ, mostrador, nuvem, pedraIrregular, ponteiro, tigelaDeComida } from "./animacoesDeVidaMais";

const PI = Math.PI;

// ---------------------------------------------------------------------
// O KIT, A RECEITA E A MONTAGEM
// ---------------------------------------------------------------------

/**
 * O que toda peça recebe: o token (raio), a direção do alvo, as camadas e a cor do tipo. As camadas ficam DENTRO do token (tokens.ts), que é deformado pelo
 * movimento do corpo: `noCorpo` (o brilho e a sombra SOBRE o token) acompanha tudo (crescer, achatar, girar); `fx` (as PEÇAS: armas, jatos, fumaça) só acompanha o
 * DESLOCAMENTO (a escala e o giro do corpo são desfeitos nela), senão a fumaça encolhia com o token que some e o vento girava junto com o token.
 */
interface Kit {
    raio: number;
    angulo: number;
    fx: Container;
    noCorpo: Container;
    atras: Container;
    cor: number;
    clara: number;
    /** O ponto a `d` raios do centro, na direção do alvo, desviado `lado` raios para o lado (em pixels). */
    frente(d: number, lado?: number): [number, number];
    /**
     * Uma camada GIRADA para o alvo: dentro dela, x cresce na direção do alvo. Olhando para a esquerda ela é ESPELHADA na vertical, para "cima" continuar sendo cima
     * (a coronha da pistola, o punho do soco).
     */
    local(atras?: boolean): Container;
}
type Passo = (t: number) => void;
type Corpo = (t: number) => Partial<Deformacao>;
/** Um GESTO pronto: as peças (`passos`), o movimento do corpo e quanto ele dura (vezes MS_ANIMACAO_LANCAMENTO). */
interface Receita {
    passos: Passo[];
    corpo?: Corpo;
    vibracao?: (t: number) => number;
    vezes?: number;
}
type Gesto = (k: Kit) => Receita;

function montar(raio: number, angulo: number, corDoTipo: number, gesto: Gesto): EfeitoDeVida {
    const fx = new Container();
    const noCorpo = new Container();
    const pecas = new Container();
    fx.addChild(noCorpo, pecas);
    const atras = new Container();
    const k: Kit = {
        raio,
        angulo,
        fx: pecas,
        noCorpo,
        atras,
        cor: corDoTipo,
        clara: misturar(corDoTipo, 0xffffff, 0.45),
        frente: (d, lado = 0) => [(Math.cos(angulo) * d - Math.sin(angulo) * lado) * raio, (Math.sin(angulo) * d + Math.cos(angulo) * lado) * raio],
        local(naCamadaDeTras = false) {
            const c = new Container();
            c.rotation = angulo;
            c.scale.y = Math.cos(angulo) < 0 ? -1 : 1;
            (naCamadaDeTras ? atras : pecas).addChild(c);
            return c;
        },
    };
    const receita = gesto(k);
    const deformacao = (t: number): Deformacao => {
        const d = receita.corpo?.(t) ?? {};
        return { sx: d.sx ?? 1, sy: d.sy ?? 1, giro: d.giro ?? 0, dx: d.dx ?? 0, dy: d.dy ?? 0 };
    };
    return {
        fx,
        atras,
        duracao: MS_ANIMACAO_LANCAMENTO * (receita.vezes ?? 1),
        passo(t) {
            const d = deformacao(t);
            pecas.scale.set(1 / d.sx, 1 / d.sy); // (desfaz a escala e o giro do corpo nas peças: ver Kit)
            pecas.rotation = -d.giro;
            for (const p of receita.passos) p(t);
        },
        vibracao: receita.vibracao ?? parado,
        deformacao,
    };
}

/** Um sorteio REPETÍVEL (a mesma semente dá os mesmos números): os raios elétricos mudam de forma aos saltos, não a cada quadro. */
function aleatorio(semente: number): () => number {
    let s = Math.abs(Math.floor(semente)) % 2147483647 || 1;
    return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
/** Uma linha em ZIGUE-ZAGUE de (x0, y0) a (x1, y1), com `partes` pedaços que desviam até `desvio` pixels para os lados. */
function zigue(x0: number, y0: number, x1: number, y1: number, partes: number, desvio: number, rnd: () => number): number[] {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const l = Math.hypot(dx, dy) || 1;
    const pontos = [x0, y0];
    for (let i = 1; i < partes; i++) {
        const s = i / partes;
        const j = (rnd() * 2 - 1) * desvio;
        pontos.push(x0 + dx * s + (-dy / l) * j, y0 + dy * s + (dx / l) * j);
    }
    pontos.push(x1, y1);
    return pontos;
}

// ---------------------------------------------------------------------
// MOVIMENTOS DO CORPO (combinados com `somar`)
// ---------------------------------------------------------------------

const somar =
    (...corpos: Corpo[]): Corpo =>
    (t) => {
        const r = { sx: 1, sy: 1, giro: 0, dx: 0, dy: 0 };
        for (const c of corpos) {
            const d = c(t);
            r.sx *= d.sx ?? 1;
            r.sy *= d.sy ?? 1;
            r.giro += d.giro ?? 0;
            r.dx += d.dx ?? 0;
            r.dy += d.dy ?? 0;
        }
        return r;
    };
/** O GOLPE: recua um pouco, AVANÇA até o alvo (chega em `bate`) e volta. */
const avanco =
    (k: Kit, bate = 0.42, quanto = AVANCO_GOLPE_LANCAMENTO): Corpo =>
    (t) => {
        const recua = -0.3 * piscada(entre(t, 0, bate - 0.12));
        const vai = t < bate - 0.14 ? 0 : t < bate ? freiando(entre(t, bate - 0.14, bate)) : 1 - freiando(entre(t, bate, 1));
        const [dx, dy] = k.frente(quanto * (recua + vai));
        return { dx, dy };
    };
/** O COICE de um disparo: o token vai para trás no instante `quando` e volta. */
const coice =
    (k: Kit, quando: number, quanto = COICE_DISPARO_LANCAMENTO): Corpo =>
    (t) => {
        const [dx, dy] = k.frente(-quanto * piscada(entre(t, quando - 0.02, quando + 0.35)));
        return { dx, dy };
    };
/** ENCHE (cresce e volta), como quem junta força. */
const enche =
    (de: number, ate: number, quanto = 0.08): Corpo =>
    (t) => {
        const p = 1 + quanto * piscada(entre(t, de, ate));
        return { sx: p, sy: p };
    };
/** ESTICA para cima (fino e alto), como quem ergue os braços. */
const estica =
    (de: number, ate: number, quanto = 0.12): Corpo =>
    (t) => {
        const p = piscada(entre(t, de, ate));
        return { sx: 1 - quanto * 0.5 * p, sy: 1 + quanto * p };
    };
/** AGACHA (baixo e largo), como quem toma impulso ou se apoia no chão. */
const agacha =
    (de: number, ate: number, quanto = 0.12): Corpo =>
    (t) => {
        const p = piscada(entre(t, de, ate));
        return { sx: 1 + quanto * 0.5 * p, sy: 1 - quanto * p };
    };
/** PULA (sobe `altura` raios entre `de` e `ate`) e, ao cair, AMASSA. */
const pulo =
    (k: Kit, de: number, ate: number, altura = 0.5): Corpo =>
    (t) => {
        const u = entre(t, de, ate);
        const amassa = piscada(entre(t, ate, ate + 0.18));
        return { dy: -k.raio * altura * 4 * u * (1 - u), sy: 1 - 0.18 * amassa, sx: 1 + 0.12 * amassa };
    };
/** DANÇA: balança de um lado para o outro, inclina e quica no ritmo. */
const danca =
    (k: Kit, de: number, ate: number): Corpo =>
    (t) => {
        const u = entre(t, de, ate);
        const forca = Math.min(1, piscada(u) * 2.5);
        const lado = Math.sin(u * PI * 4);
        return { dx: lado * k.raio * 0.14 * forca, giro: lado * 0.16 * forca, sy: 1 + 0.07 * Math.abs(Math.sin(u * PI * 8)) * forca };
    };
/** SOME (encolhe até quase nada) e volta: a fumaça cobre o token, como quem desaparece. */
const desaparece =
    (de: number, ate: number): Corpo =>
    (t) => {
        const p = 1 - 0.8 * Math.min(1, piscada(entre(t, de, ate)) * 1.6);
        return { sx: p, sy: p };
    };

// ---------------------------------------------------------------------
// PEÇAS
// ---------------------------------------------------------------------

/** O token BRILHA na cor dada (um disco somado por cima) entre `de` e `ate`. */
function aura(k: Kit, c: number, de: number, ate: number, forca = 0.45): Passo {
    const g = disco(k.raio, c);
    g.blendMode = "add";
    k.noCorpo.addChild(g);
    return (t) => {
        g.alpha = forca * piscada(entre(t, de, ate));
    };
}
/** O token ESCURECE (um disco escuro por cima) entre `de` e `ate`. */
function sombra(k: Kit, c: number, de: number, ate: number, forca = 0.5): Passo {
    const g = disco(k.raio, c);
    k.noCorpo.addChild(g);
    return (t) => {
        g.alpha = forca * piscada(entre(t, de, ate));
    };
}

/**
 * Um CORTE na frente do token: a MESMA lâmina do corte do alvo (animacoesBase.ts `lamina`), na direção `angTela` da tela (a mesma do alvo: π/2 = de cima para baixo),
 * que CORRE entre `de` e `ate` e some. `lado` desloca a lâmina para o lado dela (as três garras).
 */
function corte(k: Kit, angTela: number, de: number, ate: number, o: { cor?: number; onde?: number; comprimento?: number; lado?: number; largura?: number; doCentro?: boolean } = {}): Passo {
    const c = k.raio * (o.comprimento ?? 1.7);
    const g = lamina(c, k.raio * LARGURA_CORTE_DANO * (o.largura ?? 1), o.cor ?? k.cor);
    g.rotation = angTela;
    const [cx, cy] = k.frente(o.onde ?? 1.25);
    const lado = (o.lado ?? 0) * k.raio;
    const recua = o.doCentro ? 0 : c / 2; // (`doCentro`: a lâmina NASCE no ponto e corre para fora, como no DILACERAR; senão o meio dela passa pelo ponto)
    g.position.set(cx - Math.cos(angTela) * recua - Math.sin(angTela) * lado, cy - Math.sin(angTela) * recua + Math.cos(angTela) * lado);
    g.scale.x = 0;
    k.fx.addChild(g);
    return (t) => {
        g.scale.x = freiando(entre(t, de, ate));
        g.alpha = t < de ? 0 : 1 - entre(t, ate + 0.05, ate + 0.4);
    };
}

/** RESPINGOS (sangue, ácido): gotas que saem da frente do token no instante `quando`, abrindo e caindo. */
function respingos(k: Kit, quando: number, c: number, quantos = 9, onde = 1.2): Passo {
    const g = new Graphics();
    k.fx.addChild(g);
    const lista = Array.from({ length: quantos }, () => ({ a: k.angulo + sorteio(-0.9, 0.9), v: sorteio(0.35, 1), r: sorteio(0.03, 0.065) }));
    const [ox, oy] = k.frente(onde);
    return (t) => {
        g.clear();
        const u = entre(t, quando, quando + 0.35);
        if (u <= 0 || u >= 1) return;
        for (const p of lista) g.circle(ox + Math.cos(p.a) * k.raio * p.v * u, oy + Math.sin(p.a) * k.raio * p.v * u + k.raio * 0.9 * u * u, k.raio * p.r).fill({ color: c, alpha: 1 - u * 0.6 });
    };
}

/** Uma ESTRELA DE IMPACTO (a do soco e do chute do alvo) que estoura a `onde` raios na frente, no instante `quando`. */
function impacto(k: Kit, quando: number, c: number, onde = 1.3, tamanho = 0.32): Passo {
    const g = estrelaDeImpacto(c);
    g.position.set(...k.frente(onde));
    k.fx.addChild(g);
    return (t) => {
        const u = entre(t, quando, quando + 0.3);
        g.scale.set(k.raio * tamanho * (0.4 + 0.6 * freiando(u)));
        g.alpha = u <= 0 ? 0 : 1 - entre(u, 0.35, 1);
    };
}


/** A MANDÍBULA da mordida: duas fileiras de dentes abrem na frente do token e FECHAM em `fecha`. */
function mandibula(k: Kit, de: number, fecha: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const fileira = (): Graphics => {
        const g = new Graphics().roundRect(R * 1.0, -R * 0.12, R * 1.15, R * 0.2, R * 0.1).fill(misturar(k.cor, 0x400000, 0.3)).stroke({ width: 1.5, color: 0x3a0000 });
        for (let i = 0; i < 5; i++) {
            const x = R * (1.12 + i * 0.22);
            g.poly([x - R * 0.075, R * 0.06, x, R * 0.3, x + R * 0.075, R * 0.06]).fill(0xfafafa).stroke({ width: 1, color: 0x8a8a8a });
        }
        loc.addChild(g);
        return g;
    };
    const cima = fileira();
    const baixo = fileira();
    baixo.scale.y = -1;
    return (t) => {
        const fechado = freiando(entre(t, de + 0.1, fecha));
        const aberto = R * (0.65 - 0.53 * fechado);
        cima.y = -aberto;
        baixo.y = aberto;
        cima.alpha = baixo.alpha = entre(t, de, de + 0.08) * (1 - entre(t, fecha + 0.2, fecha + 0.4));
    };
}

/** O PUNHO (soco: um cruzado, vindo de cima e curvando para a frente) ou o PÉ (chute: de baixo para cima), com o rastro do golpe e a estrela de impacto na ponta. */
function golpeComMembro(k: Kit, estilo: "soco" | "chute", de: number, bate: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const caminho =
        estilo === "soco"
            ? [
                  [0.2, -1.15],
                  [1.7, -1.15],
                  [1.6, 0],
              ]
            : [
                  [0.1, 1.15],
                  [1.45, 1.3],
                  [1.65, -0.05],
              ];
    const [P0, C1, P1] = caminho.map((p) => p.map((v) => v * R));
    const rastro = new Graphics();
    const membro = new Graphics();
    const contorno = { width: Math.max(1.5, R * 0.03), color: 0x3a2414 };
    if (estilo === "soco") {
        membro
            .roundRect(-R * 0.28, -R * 0.25, R * 0.53, R * 0.5, R * 0.16)
            .fill(0xf0c49a)
            .stroke(contorno)
            .moveTo(R * 0.06, -R * 0.17)
            .lineTo(R * 0.06, R * 0.17)
            .moveTo(R * 0.15, -R * 0.17)
            .lineTo(R * 0.15, R * 0.17)
            .stroke({ width: 1, color: 0x8a5a3a }); // (os dedos dobrados)
    } else {
        membro
            .roundRect(-R * 0.3, -R * 0.2, R * 0.62, R * 0.38, R * 0.13)
            .fill(0x5a3a22)
            .stroke(contorno)
            .rect(-R * 0.3, R * 0.1, R * 0.62, R * 0.08)
            .fill(0x2a1a0a); // (a bota e a sola)
    }
    const estrelaDoGolpe = estrelaDeImpacto(k.cor);
    estrelaDoGolpe.position.set(P1[0] + R * 0.05, P1[1]);
    loc.addChild(rastro, membro, estrelaDoGolpe);
    return (t) => {
        const u = freiando(entre(t, de, bate));
        const [x, y] = bezier(P0, C1, P1, u);
        membro.position.set(x, y);
        membro.alpha = entre(t, de - 0.08, de) * (1 - entre(t, 0.7, 0.85));
        rastro.clear();
        if (u > 0.03) rastroDeGolpe(rastro, P0, C1, P1, Math.max(0, u - 0.7), u, R * 0.26, k.cor, 1 - entre(t, bate, 0.75));
        const e = entre(t, bate - 0.02, bate + 0.3);
        estrelaDoGolpe.scale.set(R * 0.3 * (0.4 + 0.6 * freiando(e)));
        estrelaDoGolpe.alpha = e <= 0 ? 0 : 1 - entre(e, 0.35, 1);
    };
}

/**
 * O GOLPE DE CIMA (12/12/2026, pedido do dono, o do ESMAGAMENTO; feito para ser REAPROVEITADO): sem arma nenhuma, só o MOVIMENTO, como os cortes. O rastro sai de
 * ACIMA DA CABEÇA, faz o arco por cima e DESCE PESADO na frente do token (chega em `bate`, acelerando), com a estrela de impacto no chão (a bolinha que juntava
 * força acima da cabeça saiu: os outros golpes não têm). `o.tamanho` muda o tamanho do arco (1 = o normal), `o.grossura` a largura da ponta do rastro, em raios (0,8: grosso como uma clava), e `o.cor`, a cor (a do tipo, se não vier).
 */
function golpeDeCima(k: Kit, de: number, bate: number, o: { cor?: number; tamanho?: number; grossura?: number } = {}): Passo {
    const R = k.raio * (o.tamanho ?? 1);
    const tinta = o.cor ?? k.cor;
    const loc = k.local();
    const P0 = [-0.25 * R, -1.5 * R]; // (acima e um pouco atrás da cabeça)
    const C1 = [1.05 * R, -2.5 * R];
    const P1 = [1.7 * R, 0.3 * R]; // (na frente, no chão)
    const rastro = new Graphics();
    const estrelaDoGolpe = estrelaDeImpacto(tinta);
    estrelaDoGolpe.position.set(P1[0], P1[1]);
    loc.addChild(rastro, estrelaDoGolpe);
    return (t) => {
        const u = Math.pow(entre(t, de, bate), 1.8); // (começa devagar e desce rápido: o PESO do golpe)
        rastro.clear();
        if (u > 0.02) rastroDeGolpe(rastro, P0, C1, P1, Math.max(0, u - 0.75), u, R * (o.grossura ?? 0.8), tinta, 1 - entre(t, bate, bate + 0.3)); // (grosso como uma CLAVA: pedido do dono)
        const e = entre(t, bate - 0.02, bate + 0.3);
        estrelaDoGolpe.scale.set(R * 0.42 * (0.4 + 0.6 * freiando(e)));
        estrelaDoGolpe.alpha = e <= 0 ? 0 : 1 - entre(e, 0.35, 1);
    };
}

/** Uma FLECHA (ou um VIROTE, mais curto, grosso e com penas vermelhas) deitada no eixo x, com a PONTA em x = 0. */
function desenhoDaFlecha(comprimento: number, grossura: number, virote = false): Graphics {
    const g = new Graphics();
    const ponta = comprimento * (virote ? 0.24 : 0.2);
    g.moveTo(-comprimento, 0).lineTo(0, 0).stroke({ width: grossura, color: virote ? 0x4a3a2a : 0x8a5a2b });
    g.poly([0, -ponta * 0.45, ponta, 0, 0, ponta * 0.45]).fill(virote ? 0x6a6a76 : 0xd8d8e0).stroke({ width: 1, color: 0x45454f });
    for (const lado of [-1, 1]) g.poly([-comprimento, 0, -comprimento + comprimento * 0.22, 0, -comprimento - comprimento * 0.04, lado * comprimento * (virote ? 0.1 : 0.14)]).fill(virote ? 0xb83a2a : 0xf2f2f2);
    return g;
}

/** O ARCO (grande, pedido do dono): aparece na frente do token, a corda é PUXADA com a flecha e SOLTA em `solta`; a flecha voa e a corda vibra. */
function arco(k: Kit, solta: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const g = new Graphics();
    const flecha = desenhoDaFlecha(R * 1.25, Math.max(2, R * 0.06));
    loc.addChild(g, flecha);
    const xa = R * 0.75; // (onde ficam as pontas do arco)
    const alto = R * 1.15;
    return (t) => {
        g.clear();
        const alpha = entre(t, 0, 0.08) * (1 - entre(t, 0.72, 0.9));
        const puxa = t < solta ? freiando(entre(t, 0.05, solta - 0.04)) : 0;
        const vibra = t >= solta ? Math.sin(entre(t, solta, solta + 0.25) * PI * 6) * (1 - entre(t, solta, solta + 0.25)) : 0;
        g.moveTo(xa, -alto)
            .quadraticCurveTo(xa + R * 0.8, 0, xa, alto)
            .stroke({ width: Math.max(3, R * 0.11), color: 0x8a5a2b, alpha, cap: "round" })
            .moveTo(xa + R * 0.36, -R * 0.14)
            .lineTo(xa + R * 0.36, R * 0.14)
            .stroke({ width: Math.max(4, R * 0.16), color: 0x3a2414, alpha }); // (a empunhadura)
        const corda = xa - R * 0.65 * puxa + vibra * R * 0.1;
        g.moveTo(xa, -alto).lineTo(corda, 0).lineTo(xa, alto).stroke({ width: 1.5, color: 0xf2f2f2, alpha });
        if (t < solta) {
            flecha.x = corda + R * 1.25;
            flecha.alpha = alpha * entre(t, 0.04, 0.1);
        } else {
            const v = entre(t, solta, solta + 0.09); // (sai rápida: no alvo ela crava logo depois)
            flecha.x = xa + R * 1.25 + v * R * 3.2;
            flecha.alpha = 1 - v;
        }
    };
}

/** A BESTA (pedido do dono: o virote sai de uma besta, não de um arco): a coronha apontada para o alvo, o arco de metal atravessado, a corda armada e o virote; dispara em `solta`. */
function besta(k: Kit, solta: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const arma = new Container();
    const corpo = new Graphics()
        .roundRect(R * 0.45, -R * 0.11, R * 1.6, R * 0.22, R * 0.05)
        .fill(0x6a4424)
        .stroke({ width: 1.5, color: 0x2a1a0a }) // (a coronha)
        .rect(R * 0.85, R * 0.1, R * 0.1, R * 0.22)
        .fill(0x2a2a30); // (o gatilho)
    const arcoDeMetal = new Graphics();
    const virote = desenhoDaFlecha(R * 0.9, Math.max(3, R * 0.1), true);
    arma.addChild(corpo, arcoDeMetal, virote);
    loc.addChild(arma);
    const xArco = R * 1.75;
    return (t) => {
        arma.alpha = entre(t, 0, 0.08) * (1 - entre(t, 0.75, 0.92));
        const vibra = t >= solta ? Math.sin(entre(t, solta, solta + 0.2) * PI * 6) * (1 - entre(t, solta, solta + 0.2)) : 0;
        arma.rotation = -0.25 * piscada(entre(t, solta, solta + 0.3)); // (o tranco do disparo levanta a ponta)
        arcoDeMetal.clear();
        arcoDeMetal
            .moveTo(xArco - R * 0.25, -R * 1.0)
            .quadraticCurveTo(xArco + R * 0.35, 0, xArco - R * 0.25, R * 1.0)
            .stroke({ width: Math.max(4, R * 0.14), color: 0x5a5a66, cap: "round" })
            .moveTo(xArco - R * 0.25, -R * 1.0)
            .lineTo(t < solta ? R * 0.95 : xArco - R * 0.05 + vibra * R * 0.06, 0)
            .lineTo(xArco - R * 0.25, R * 1.0)
            .stroke({ width: 1.5, color: 0xe8e8e8 }); // (a corda: armada para trás até disparar)
        if (t < solta) {
            virote.x = R * 1.95;
            virote.alpha = 1;
        } else {
            const v = entre(t, solta, solta + 0.18);
            virote.x = R * 1.95 + v * R * 3.4;
            virote.alpha = 1 - v;
        }
    };
}

/** A PISTOLA da bala: aparece apontada para o alvo, dispara em `solta` (o clarão na boca do cano), dá o tranco para cima e solta fumaça. */
function pistola(k: Kit, solta: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const arma = new Graphics()
        .rect(R * 0.55, -R * 0.11, R * 0.9, R * 0.14)
        .fill(0x3a3a44)
        .stroke({ width: 1.5, color: 0x15151a }) // (o cano)
        .poly([R * 0.55, -R * 0.11, R * 0.88, -R * 0.11, R * 0.82, R * 0.05, R * 0.72, R * 0.4, R * 0.5, R * 0.38, R * 0.58, R * 0.03])
        .fill(0x6a4424)
        .stroke({ width: 1.5, color: 0x2a1a0a }); // (a coronha)
    arma.pivot.set(R * 0.7, R * 0.1);
    arma.position.set(R * 0.7, R * 0.1);
    const clarao = estrela(8, 0.4, 0xffe28a);
    clarao.blendMode = "add";
    clarao.position.set(R * 1.55, -R * 0.04);
    loc.addChild(arma, clarao);
    const fumaca = new Graphics();
    k.fx.addChild(fumaca);
    const [bx, by] = k.frente(1.5);
    return (t) => {
        arma.alpha = entre(t, 0, 0.08) * (1 - entre(t, 0.75, 0.92));
        arma.rotation = -0.55 * piscada(entre(t, solta, solta + 0.32));
        const c = piscada(entre(t, solta - 0.02, solta + 0.12));
        clarao.scale.set(R * 0.5 * c);
        clarao.alpha = c;
        fumaca.clear();
        const u = entre(t, solta, 1);
        if (u > 0 && u < 1) for (let i = 0; i < 3; i++) fumaca.circle(bx + i * R * 0.12, by - u * R * (0.6 + i * 0.25), R * (0.1 + 0.18 * u)).fill({ color: 0xc8c8c8, alpha: 0.5 * (1 - u) });
    };
}

/** A FUNDA da pedra: a pedra GIRA sobre a cabeça do token, presa pela tira, e é SOLTA em `solta` na direção do alvo, voando em arco. */
function funda(k: Kit, solta: number): Passo {
    const R = k.raio;
    const tira = new Graphics();
    const pedra = pedraIrregular(0x9a8f80);
    k.fx.addChild(tira, pedra);
    const cy = -R * 1.25;
    const pontoNoGiro = (g: number): [number, number] => [Math.cos(g) * R * 0.85, cy + Math.sin(g) * R * 0.3];
    const [sx, sy] = pontoNoGiro(k.angulo);
    const [ax, ay] = k.frente(2.7);
    return (t) => {
        tira.clear();
        pedra.scale.set(R * 0.26);
        pedra.rotation = t * 12;
        if (t < solta) {
            const g = k.angulo - (1 - freiando(entre(t, 0.02, solta))) * PI * 4; // (duas voltas, terminando do lado do alvo)
            const [x, y] = pontoNoGiro(g);
            pedra.position.set(x, y);
            pedra.alpha = entre(t, 0, 0.08);
            tira.moveTo(0, -R * 0.85).lineTo(x, y).stroke({ width: Math.max(2, R * 0.06), color: 0x6a4a2a, alpha: pedra.alpha });
        } else {
            const u = entre(t, solta, solta + 0.3);
            pedra.position.set(sx + (ax - sx) * u, sy + (ay - sy) * u - R * 0.5 * 4 * u * (1 - u));
            pedra.alpha = 1 - entre(u, 0.75, 1);
        }
    };
}

/** Um PROJÉTIL: o desenho aparece na frente do token (cresce entre `aparece` e `de`), voa até `ate` raios entre `de` e `chega` (em arco, se `altura`) e some. */
function projetil(k: Kit, desenho: Container, o: { aparece?: number; de: number; chega: number; ate?: number; desde?: number; altura?: number; gira?: number; tamanho: number; apontar?: boolean }): Passo {
    k.fx.addChild(desenho);
    const [x0, y0] = k.frente(o.desde ?? 0.95);
    const [x1, y1] = k.frente(o.ate ?? 2.6);
    const altura = (o.altura ?? 0) * k.raio;
    return (t) => {
        const u = entre(t, o.de, o.chega);
        desenho.position.set(x0 + (x1 - x0) * u, y0 + (y1 - y0) * u - altura * 4 * u * (1 - u));
        desenho.rotation = o.apontar ? Math.atan2(y1 - y0 - altura * 4 * (1 - 2 * u), x1 - x0) : (o.gira ?? 0) * u;
        const cresce = o.aparece === undefined ? 1 : freiando(entre(t, o.aparece, o.de));
        desenho.scale.set(k.raio * o.tamanho * cresce);
        desenho.alpha = (o.aparece === undefined ? (u > 0 ? 1 : 0) : t >= o.aparece ? 1 : 0) * (1 - entre(u, 0.8, 1));
    };
}

/** Opções de um JATO de partículas (fogo, frio, vapor, veneno, miasma...). Tamanhos e distâncias em raios. */
interface OpcoesDeJato {
    de: number;
    ate: number;
    quantas: number;
    abre: number; // (meia abertura do leque, em radianos)
    alcance: number; // (negativo = as partículas vêm PARA o token)
    vida: number; // (quanto do tempo cada partícula vive)
    tamanho: [number, number];
    cor: (u: number) => number;
    alpha?: number;
    sobe?: number; // (quanto sobe, em raios, ao longo da vida)
    cai?: number; // (quanto cai, como a gravidade)
    forma?: "bola" | "floco" | "nuvem";
    somar?: boolean;
    desde?: number;
}
/** Um JATO DE PARTÍCULAS saindo da frente do token num leque, na direção do alvo. */
function jato(k: Kit, o: OpcoesDeJato): Passo {
    const g = new Graphics();
    if (o.somar) g.blendMode = "add";
    k.fx.addChild(g);
    const lista = Array.from({ length: o.quantas }, (_, i) => ({
        nasce: o.de + ((o.ate - o.de) * i) / o.quantas + sorteio(-0.01, 0.01),
        desvio: sorteio(-o.abre, o.abre),
        rapidez: sorteio(0.75, 1.2),
        giro: sorteio(0, PI),
        cor: o.cor(Math.random()),
    }));
    const R = k.raio;
    return (t) => {
        g.clear();
        for (const p of lista) {
            const u = (t - p.nasce) / o.vida;
            if (u < 0 || u > 1) continue;
            const d = (o.desde ?? 0.85) + o.alcance * u * p.rapidez;
            const a = k.angulo + p.desvio * (0.3 + 0.7 * u);
            const x = Math.cos(a) * d * R;
            const y = Math.sin(a) * d * R - (o.sobe ?? 0) * R * u + (o.cai ?? 0) * R * u * u;
            const r = R * (o.tamanho[0] + (o.tamanho[1] - o.tamanho[0]) * u);
            const alpha = (o.alpha ?? 1) * (u < 0.15 ? u / 0.15 : 1 - (u - 0.15) / 0.85);
            const c = o.forma === undefined || o.forma === "bola" ? o.cor(u) : p.cor;
            if (o.forma === "floco") {
                for (let i = 0; i < 3; i++) {
                    const ag = p.giro + (i * PI) / 3 + u * 3;
                    g.moveTo(x - Math.cos(ag) * r, y - Math.sin(ag) * r).lineTo(x + Math.cos(ag) * r, y + Math.sin(ag) * r);
                }
                g.stroke({ width: Math.max(1, r * 0.25), color: c, alpha });
            } else if (o.forma === "nuvem") {
                g.circle(x, y, r).circle(x + r * 0.6, y + r * 0.15, r * 0.7).circle(x - r * 0.6, y + r * 0.15, r * 0.7).fill({ color: c, alpha: alpha * 0.6 });
            } else {
                g.circle(x, y, r).fill({ color: c, alpha });
            }
        }
    };
}

/** O JATO DE ÁGUA: um jorro grosso sai da frente do token para o alvo, com o miolo claro, a borda ondulando e gotas na ponta. */
function jatoDeAgua(k: Kit, c: number, de: number, para: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const g = new Graphics();
    loc.addChild(g);
    const clara = misturar(c, 0xffffff, 0.5);
    const gotas = Array.from({ length: 16 }, () => ({ quando: sorteio(de + 0.1, para + 0.1), a: sorteio(-0.9, 0.9), v: sorteio(0.3, 0.8), r: sorteio(0.04, 0.08), clara: Math.random() < 0.5 }));
    return (t) => {
        g.clear();
        const cabeca = R * (0.75 + 2.1 * freiando(entre(t, de, de + 0.2)));
        const rabo = R * (0.75 + 2.1 * entre(t, para, para + 0.2));
        if (t >= de && cabeca > rabo + 2) {
            const w = R * 0.42 * (1 + 0.08 * Math.sin(t * 60));
            g.moveTo(rabo, 0).lineTo(cabeca, 0).stroke({ width: w, color: c, alpha: 0.92, cap: "round" });
            g.moveTo(rabo, 0).lineTo(cabeca, 0).stroke({ width: w * 0.35, color: 0xffffff, alpha: 0.55, cap: "round" });
            for (const lado of [-1, 1]) {
                const pontos: number[] = [];
                for (let i = 0; i <= 10; i++) {
                    const x = rabo + ((cabeca - rabo) * i) / 10;
                    pontos.push(x, lado * w * 0.3 + Math.sin(x * 0.2 + t * 40) * w * 0.07);
                }
                g.poly(pontos, false).stroke({ width: 1.5, color: clara, alpha: 0.8 });
            }
        }
        for (const p of gotas) {
            const u = entre(t, p.quando, p.quando + 0.25);
            if (u <= 0 || u >= 1) continue;
            g.circle(cabeca + Math.cos(p.a) * R * p.v * u, Math.sin(p.a) * R * p.v * u, R * p.r).fill({ color: p.clara ? clara : c, alpha: 1 - u });
        }
    };
}

/** LINHAS DE VENTO (com o caracol na ponta) correndo da frente do token para o alvo. */
function ventos(k: Kit, c: number, de: number, ate: number, quantas = 4): Passo {
    const R = k.raio;
    const loc = k.local();
    const g = new Graphics();
    loc.addChild(g);
    return (t) => {
        g.clear();
        for (let i = 0; i < quantas; i++) {
            const inicio = de + ((ate - de - 0.35) * i) / Math.max(1, quantas - 1);
            const u = entre(t, inicio, inicio + 0.35);
            if (u <= 0 || u >= 1) continue;
            const y = (i - (quantas - 1) / 2) * R * 0.45;
            const x = R * (0.8 + 2.0 * u);
            g.moveTo(x - R * 1.1, y)
                .bezierCurveTo(x - R * 0.6, y - R * 0.22, x - R * 0.3, y + R * 0.16, x, y - R * 0.05)
                .arc(x - R * 0.13, y - R * 0.18, R * 0.13, PI * 0.4, PI * 2.1)
                .stroke({ width: Math.max(2.5, R * 0.08), color: c, alpha: piscada(u), cap: "round" });
        }
    };
}

/** Os RAIOS ELÉTRICOS que estalam EM VOLTA do token (pedido do dono: o elétrico sai em volta), mudando de forma aos saltos, com faíscas. */
function eletricidade(k: Kit, de: number, ate: number): Passo {
    const R = k.raio;
    const g = new Graphics();
    g.blendMode = "add";
    k.fx.addChild(g);
    return (t) => {
        g.clear();
        if (t < de || t > ate) return;
        const rnd = aleatorio(Math.floor(t * 30) + 7);
        const forca = Math.min(1, piscada(entre(t, de, ate)) * 1.8);
        for (let i = 0; i < 4; i++) {
            const a0 = rnd() * PI * 2;
            const a1 = a0 + 0.7 + rnd() * 0.9;
            const pontos: number[] = [];
            for (let s = 0; s <= 8; s++) {
                const a = a0 + ((a1 - a0) * s) / 8;
                const r = R * (1.08 + (rnd() * 2 - 1) * 0.12);
                pontos.push(Math.cos(a) * r, Math.sin(a) * r);
            }
            g.poly(pontos, false).stroke({ width: 4, color: k.cor, alpha: 0.6 * forca });
            g.poly(pontos, false).stroke({ width: 1.5, color: 0xffffff, alpha: forca });
        }
        for (let i = 0; i < 6; i++) {
            const a = rnd() * PI * 2;
            const r = R * (1.1 + rnd() * 0.35);
            g.circle(Math.cos(a) * r, Math.sin(a) * r, R * 0.035).fill({ color: 0xffffff, alpha: forca });
        }
    };
}

/** UM RAIO QUE SOBE do alto do token até o céu (pedido do dono: o trovão sai do usuário por cima), com galhos e um clarão em cima, piscando entre `de` e `ate`. */
function raioParaCima(k: Kit, de: number, ate: number): Passo {
    const R = k.raio;
    const g = new Graphics();
    g.blendMode = "add";
    k.fx.addChild(g);
    return (t) => {
        g.clear();
        if (t < de || t > ate) return;
        const pisca = (Math.floor(t * 40) % 3 === 0 ? 0.5 : 1) * (1 - entre(t, ate - 0.08, ate));
        const sobe = freiando(entre(t, de, de + 0.012)); // (quase instantâneo: um raio, pedido do dono)
        const rnd = aleatorio(Math.floor(t * 18) + 3);
        const topo = -R * (0.9 + 2.6 * sobe);
        const tronco = zigue(0, -R * 0.85, (rnd() * 2 - 1) * 0.1 * R, topo, 7, R * 0.22, rnd);
        g.poly(tronco, false).stroke({ width: R * 0.2, color: k.cor, alpha: 0.5 * pisca, join: "round" });
        g.poly(tronco, false).stroke({ width: R * 0.07, color: 0xffffff, alpha: pisca, join: "round" });
        for (let i = 2; i < tronco.length / 2 - 2; i += 2) {
            const x = tronco[i * 2];
            const y = tronco[i * 2 + 1];
            const galho = zigue(x, y, x + (rnd() * 2 - 1) * R * 0.6, y - R * 0.45, 3, R * 0.1, rnd);
            g.poly(galho, false).stroke({ width: R * 0.035, color: 0xffffff, alpha: 0.8 * pisca });
        }
        g.circle(0, topo, R * 0.4 * sobe).fill({ color: k.clara, alpha: 0.35 * pisca });
        g.circle(0, -R * 0.9, R * 0.3).fill({ color: 0xffffff, alpha: 0.4 * pisca });
    };
}

/** Um CÍRCULO NO CHÃO, embaixo do token (visto de lado: achatado; atrás do token), em vários estilos, girando entre `de` e `ate`. */
function circuloNoChao(k: Kit, estilo: "runas" | "selo" | "transmutacao" | "sangue" | "ambar", c: number, de: number, ate: number): Passo {
    const base = new Container();
    base.position.set(0, k.raio * 0.92);
    base.scale.y = 0.38;
    k.atras.addChild(base);
    const g = new Graphics();
    base.addChild(g);
    const clara = misturar(c, 0xffffff, 0.4);
    if (estilo === "sangue") g.circle(0, 0, 1).fill({ color: c, alpha: 0.35 });
    g.circle(0, 0, 1).stroke({ width: 0.05, color: c }).circle(0, 0, 0.84).stroke({ width: 0.025, color: clara });
    if (estilo === "runas" || estilo === "ambar") {
        for (let i = 0; i < 12; i++) {
            const a = (i / 12) * PI * 2;
            g.moveTo(Math.cos(a) * 0.87, Math.sin(a) * 0.87).lineTo(Math.cos(a + 0.16) * 0.97, Math.sin(a + 0.16) * 0.97).lineTo(Math.cos(a + 0.3) * 0.88, Math.sin(a + 0.3) * 0.88);
        }
        g.stroke({ width: 0.025, color: clara });
    }
    if (estilo === "selo") {
        const pontos: number[] = [];
        for (let i = 0; i < 5; i++) pontos.push(Math.cos(-PI / 2 + (i * 4 * PI) / 5) * 0.82, Math.sin(-PI / 2 + (i * 4 * PI) / 5) * 0.82);
        g.poly(pontos).stroke({ width: 0.04, color: clara });
    }
    if (estilo === "transmutacao") {
        const tri: number[] = [];
        for (let i = 0; i < 3; i++) tri.push(Math.cos(-PI / 2 + (i * 2 * PI) / 3) * 0.82, Math.sin(-PI / 2 + (i * 2 * PI) / 3) * 0.82);
        g.poly(tri).stroke({ width: 0.03, color: clara }).rect(-0.4, -0.4, 0.8, 0.8).stroke({ width: 0.025, color: c }).circle(0, 0, 0.3).stroke({ width: 0.025, color: clara });
    }
    if (estilo === "sangue") for (let i = 0; i < 8; i++) g.circle(Math.cos((i / 8) * PI * 2) * 1.08, Math.sin((i / 8) * PI * 2) * 1.08, 0.05).fill(c);
    if (estilo !== "sangue") g.blendMode = "add";
    return (t) => {
        g.scale.set(k.raio * 1.4 * freiando(entre(t, de, de + 0.15)));
        g.rotation = t * (estilo === "selo" ? -1.5 : 1.8);
        g.alpha = entre(t, de, de + 0.1) * (1 - entre(t, ate - 0.15, ate));
    };
}

/** Desenhos que SOBEM DO CHÃO em volta do token (de baixo para cima), entre `de` e `ate`. */
function sobem(k: Kit, desenhar: (i: number) => Container, o: { quantas: number; de: number; ate: number; altura?: number; tamanho: number; largura?: number }): Passo {
    const R = k.raio;
    const lista = Array.from({ length: o.quantas }, (_, i) => {
        const d = desenhar(i);
        k.fx.addChild(d);
        return { d, x: sorteio(-1, 1) * R * (o.largura ?? 1), nasce: sorteio(o.de, o.ate - 0.3), fase: sorteio(0, PI * 2) };
    });
    return (t) => {
        for (const p of lista) {
            const u = entre(t, p.nasce, p.nasce + 0.3);
            p.d.position.set(p.x + Math.sin(u * 6 + p.fase) * R * 0.08, R * 0.9 - u * R * (o.altura ?? 1.9));
            p.d.scale.set(R * o.tamanho * (0.6 + 0.4 * piscada(u)));
            p.d.alpha = u <= 0 || u >= 1 ? 0 : piscada(u);
        }
    };
}

/** PELO CHÃO, do pé do token até o alvo: uma FENDA na terra (com a terra viva brilhando no fundo), SOMBRAS (tentáculos escuros) ou RACHADURAS em brasa (magma), crescendo entre `de` e `ate`. */
function peloChao(k: Kit, estilo: "fenda" | "sombra" | "racha" | "terra", de: number, ate: number): Passo {
    const R = k.raio;
    const g = new Graphics();
    k.fx.addChild(g);
    const oy = R * 0.9;
    const base = Math.atan2(Math.sin(k.angulo) * 0.45, Math.cos(k.angulo)); // (no chão, visto de lado: a direção achata)
    const caminhos = [-0.4, 0, 0.4].map((abre) => {
        const a = base + abre;
        const pontos: number[] = [0, oy];
        for (let i = 1; i <= 7; i++) {
            const d = (i / 7) * R * 2.3;
            pontos.push(Math.cos(a) * d + sorteio(-0.08, 0.08) * R, oy + Math.sin(a) * d * 0.9 + sorteio(-0.05, 0.05) * R);
        }
        return pontos;
    });
    return (t) => {
        g.clear();
        const cresce = freiando(entre(t, de, de + (ate - de) * 0.6));
        const apaga = 1 - entre(t, ate - 0.12, ate);
        if (cresce <= 0 || apaga <= 0) return;
        for (const p of caminhos) {
            const parte = p.slice(0, Math.max(2, Math.round((p.length / 2) * cresce)) * 2);
            const ultimo = [parte[parte.length - 2], parte[parte.length - 1]];
            if (estilo === "fenda") {
                g.poly(parte, false).stroke({ width: R * 0.13, color: 0x2a1a0a, alpha: apaga, cap: "round", join: "round" });
                g.poly(parte, false).stroke({ width: R * 0.045, color: 0x9fe070, alpha: apaga, cap: "round", join: "round" }); // (a terra viva brilha no fundo da fenda)
                g.circle(ultimo[0], ultimo[1], R * 0.06).fill({ color: 0x9fe070, alpha: apaga });
            } else if (estilo === "sombra") {
                g.poly(parte, false).stroke({ width: R * 0.28, color: 0x14001f, alpha: 0.85 * apaga, cap: "round", join: "round" });
                g.poly(parte, false).stroke({ width: R * 0.07, color: k.cor, alpha: 0.7 * apaga, cap: "round", join: "round" });
            } else if (estilo === "terra") {
                g.poly(parte, false).stroke({ width: R * 0.12, color: 0x1a120a, alpha: apaga, cap: "round", join: "round" }); // (a rachadura seca do sísmico, sem lava)
                g.poly(parte, false).stroke({ width: R * 0.04, color: k.cor, alpha: apaga, cap: "round", join: "round" });
            } else {
                g.poly(parte, false).stroke({ width: R * 0.1, color: 0x1a0a04, alpha: apaga, cap: "round", join: "round" });
                g.poly(parte, false).stroke({ width: R * 0.045, color: 0xffa030, alpha: apaga, cap: "round", join: "round" });
            }
        }
    };
}

/** ONDAS em arco correndo do token para o alvo (empurrão, ondas da mente, o estrondo), uma por início de `inicios`. */
function ondas(k: Kit, c: number, inicios: readonly number[], o: { dura?: number; ate?: number; abre?: number; largura?: number; desde?: number } = {}): Passo {
    const g = new Graphics();
    k.fx.addChild(g);
    return (t) => {
        g.clear();
        for (const s of inicios) {
            const u = entre(t, s, s + (o.dura ?? 0.32));
            if (u <= 0 || u >= 1) continue;
            const r = k.raio * ((o.desde ?? 1.0) + ((o.ate ?? 2.5) - (o.desde ?? 1.0)) * u);
            const abre = o.abre ?? 0.6;
            const a0 = k.angulo - abre;
            g.moveTo(Math.cos(a0) * r, Math.sin(a0) * r)
                .arc(0, 0, r, a0, k.angulo + abre)
                .stroke({ width: (o.largura ?? 4) * (1 - u) + 1, color: c, alpha: 1 - u });
        }
    };
}

/** Um desenho ACIMA DA CABEÇA do token: aparece (cresce), fica (flutuando) e some. `animar` recebe a fração interna (0 a 1) para mexer no desenho. */
function acima(k: Kit, desenho: Container, o: { de: number; ate: number; altura?: number; tamanho: number; sobe?: number }, animar?: (u: number, t: number) => void): Passo {
    k.fx.addChild(desenho);
    return (t) => {
        const u = entre(t, o.de, o.ate);
        desenho.position.set(0, -k.raio * ((o.altura ?? 1.55) + (o.sobe ?? 0) * u) + Math.sin(t * 9) * k.raio * 0.03);
        desenho.scale.set(k.raio * o.tamanho * freiando(entre(u, 0, 0.25)));
        desenho.alpha = u <= 0 || u >= 1 ? 0 : 1 - entre(u, 0.8, 1);
        animar?.(u, t);
    };
}

/** Coisas que SAEM do token num leque, na direção do alvo (notas, fantasmas, folhas, letras Z...), cada uma ondulando. */
function saem(k: Kit, desenhar: (i: number) => Container, o: { quantas: number; de: number; ate: number; alcance?: number; abre?: number; sobe?: number; tamanho: number; apontar?: boolean; gira?: number; desde?: number }): Passo {
    const R = k.raio;
    const lista = Array.from({ length: o.quantas }, (_, i) => {
        const d = desenhar(i);
        k.fx.addChild(d);
        return { d, nasce: o.de + ((o.ate - o.de - 0.3) * i) / Math.max(1, o.quantas - 1), a: k.angulo + sorteio(-(o.abre ?? 0.5), o.abre ?? 0.5), fase: sorteio(0, PI * 2) };
    });
    return (t) => {
        for (const p of lista) {
            const u = entre(t, p.nasce, p.nasce + 0.32);
            const d = R * ((o.desde ?? 0.7) + (o.alcance ?? 1.9) * u);
            const onda = Math.sin(u * 8 + p.fase) * R * 0.12;
            p.d.position.set(Math.cos(p.a) * d - Math.sin(p.a) * onda, Math.sin(p.a) * d + Math.cos(p.a) * onda - (o.sobe ?? 0) * R * u);
            p.d.rotation = o.apontar ? p.a : (o.gira ?? 0) * u + Math.sin(u * 7 + p.fase) * 0.3;
            p.d.scale.set(R * o.tamanho * (0.5 + 0.5 * freiando(entre(u, 0, 0.3))));
            p.d.alpha = u <= 0 || u >= 1 ? 0 : 1 - entre(u, 0.7, 1);
        }
    };
}

/** Coisas que saem do token em ESPIRAL até o alvo (os orbes de energia, as gotas de sangue, a corrente de água). */
function espiral(k: Kit, desenhar: (i: number) => Container, o: { quantas: number; de: number; ate: number; tamanho: number; voltas?: number }): Passo {
    const R = k.raio;
    const lista = Array.from({ length: o.quantas }, (_, i) => {
        const d = desenhar(i);
        k.fx.addChild(d);
        return { d, fase: (i / o.quantas) * PI * 2, atraso: i * 0.05 };
    });
    return (t) => {
        for (const p of lista) {
            const s = entre(t, o.de + p.atraso, o.ate + p.atraso);
            p.d.position.set(...k.frente(0.3 + 2.2 * s, Math.sin(s * PI * 2 * (o.voltas ?? 1.5) + p.fase) * 0.45 * (1 - s * 0.5)));
            p.d.scale.set(R * o.tamanho);
            p.d.alpha = s <= 0 || s >= 1 ? 0 : Math.min(1, piscada(s) * 1.4);
        }
    };
}

/** Um desenho SEGURADO NA FRENTE do token (oferecido para o alvo): sai do token, vai até `ateOnde` raios e fica, balançando, até `ate`. */
function oferece(k: Kit, desenho: Container, o: { de: number; ate: number; tamanho: number; ateOnde?: number; sobe?: number }, animar?: (t: number) => void): Passo {
    k.fx.addChild(desenho);
    return (t) => {
        const vai = freiando(entre(t, o.de, o.de + 0.25));
        const [x, y] = k.frente(0.4 + ((o.ateOnde ?? 1.25) - 0.4) * vai);
        desenho.position.set(x, y - k.raio * (o.sobe ?? 0.15) * vai + Math.sin(t * 10) * k.raio * 0.02);
        desenho.scale.set(k.raio * o.tamanho * vai);
        desenho.alpha = t < o.de ? 0 : 1 - entre(t, o.ate - 0.12, o.ate);
        animar?.(t);
    };
}

/** Os RAIOS DE LUZ atrás do token (o radiante: quem lança BRILHA, pedido do dono): duas estrelas de muitas pontas, girando ao contrário, entre `de` e `ate`. */
function raiosAtras(k: Kit, c: number, de: number, ate: number, tamanho = 1.75): Passo {
    const fora = estrela(16, 0.42, c);
    const dentro = estrela(12, 0.3, 0xffffff);
    for (const g of [fora, dentro]) {
        g.blendMode = "add";
        k.atras.addChild(g);
    }
    return (t) => {
        const u = entre(t, de, ate);
        const cresce = k.raio * tamanho * (0.7 + 0.3 * freiando(u));
        fora.scale.set(cresce);
        fora.rotation = t * 1.5;
        fora.alpha = piscada(u);
        dentro.scale.set(cresce * 0.8);
        dentro.rotation = -t * 2;
        dentro.alpha = 0.7 * piscada(u);
    };
}

/** A MÃO QUE APONTA para o alvo (o divino: quem lança aponta e declama, pedido do dono): sai do token, estica o dedo e uma estrela dourada brilha na ponta. */
function maoQueAponta(k: Kit, c: number, de: number, ate: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const pele = 0xf0c49a;
    const traco = { width: 0.035, color: 0x8a5a3a };
    const mao = new Graphics()
        .roundRect(-0.78, -0.14, 0.44, 0.28, 0.06)
        .fill(0xf4f0ff)
        .stroke({ width: 0.035, color: 0xb8a8d8 }) // (a manga)
        .roundRect(-0.38, -0.2, 0.44, 0.4, 0.14)
        .fill(pele)
        .stroke(traco) // (a mão fechada)
        .roundRect(-0.02, -0.2, 0.52, 0.14, 0.07)
        .fill(pele)
        .stroke(traco) // (o INDICADOR, esticado para o alvo)
        .roundRect(-0.22, -0.34, 0.14, 0.22, 0.07)
        .fill(pele)
        .stroke(traco); // (o polegar, para cima)
    const brilho = estrela(8, 0.35, c);
    brilho.blendMode = "add";
    loc.addChild(mao, brilho);
    return (t) => {
        const vai = freiando(entre(t, de, de + 0.22));
        mao.scale.set(R * 1.35);
        mao.position.set(R * (0.75 + 0.6 * vai), R * 0.05);
        mao.alpha = entre(t, de, de + 0.06) * (1 - entre(t, ate - 0.12, ate));
        const b = piscada(entre(t, de + 0.22, de + 0.55));
        brilho.position.set(mao.x + R * 0.7, mao.y - R * 0.18);
        brilho.scale.set(R * 0.38 * b);
        brilho.rotation = t * 4;
        brilho.alpha = b;
    };
}

/** A ALMA QUE SAI do token (o espiritual, pedido do dono): um espírito brota de dentro dele, cresce ao sair pela frente e voa até o alvo, ondulando, com um rastro. */
function almaQueSai(k: Kit, de: number, sai: number, chega: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const rastro = new Graphics();
    rastro.blendMode = "add";
    const alma = fantasma(0xeefaff, 0.85);
    alma.blendMode = "add";
    loc.addChild(rastro, alma);
    const ondaY = (x: number): number => Math.sin(x / R * 2.2) * R * 0.12;
    return (t) => {
        const saindo = freiando(entre(t, de, sai));
        const voando = entre(t, sai, chega);
        const x = R * (0.1 + 1.0 * saindo + 1.8 * voando);
        alma.position.set(x, ondaY(x));
        alma.scale.set(R * (0.35 + 0.55 * saindo));
        alma.alpha = entre(t, de, de + 0.08) * (1 - entre(voando, 0.75, 1));
        rastro.clear();
        if (voando > 0 && voando < 1)
            for (let i = 1; i <= 5; i++) {
                const xi = x - i * R * 0.22;
                rastro.circle(xi, ondaY(xi), R * (0.14 - i * 0.02)).fill({ color: 0xd8f4ff, alpha: 0.35 * (1 - i / 6) * (1 - voando) });
            }
    };
}

/**
 * FIOS DE VIDA (o dreno, pedido do dono): bolinhas claras com rastro que voam em curva. `entram`: vêm do alvo e terminam em pontos DIFERENTES dentro do token (o dano
 * dreno de vida: ele suga). `saem`: nascem em pontos diferentes dentro dele e vão até o alvo (a cura sanguínea: ele dá do próprio sangue).
 */
function fiosDeVida(k: Kit, c: number, de: number, ate: number, sentido: "entram" | "saem" = "entram", corDaPonta = 0xffd0e0): Passo {
    const R = k.raio;
    const g = new Graphics();
    g.blendMode = "add";
    k.fx.addChild(g);
    const fios = Array.from({ length: 12 }, () => {
        const fora = k.frente(sorteio(1.9, 2.6), sorteio(-0.8, 0.8));
        const a = sorteio(0, PI * 2);
        const d = Math.sqrt(Math.random()) * 0.7 * R;
        const dentro = [Math.cos(a) * d, Math.sin(a) * d];
        const [origem, fim] = sentido === "entram" ? [fora, dentro] : [dentro, fora];
        const curva = sorteio(-0.8, 0.8) * R;
        const meio = [(origem[0] + fim[0]) / 2 - Math.sin(k.angulo) * curva, (origem[1] + fim[1]) / 2 + Math.cos(k.angulo) * curva];
        return { origem, meio, fim, atraso: sorteio(de, ate - 0.45) };
    });
    return (t) => {
        g.clear();
        for (const f of fios) {
            const u = entre(t, f.atraso, f.atraso + 0.45);
            if (u <= 0 || u >= 1) continue;
            const [px, py] = bezier(f.origem, f.meio, f.fim, u);
            const [qx, qy] = bezier(f.origem, f.meio, f.fim, Math.max(0, u - 0.15));
            const alpha = Math.min(1, u * 4) * (1 - entre(u, 0.85, 1));
            g.moveTo(qx, qy).lineTo(px, py).stroke({ width: R * 0.06, color: c, alpha: 0.6 * alpha, cap: "round" });
            g.circle(px, py, R * 0.06).fill({ color: corDaPonta, alpha });
        }
    };
}

/**
 * O CHÃO QUEBRA no pé do token (raízes e terra, pedido do dono): um buraco escuro achatado e rachaduras em volta (atrás do token: só aparece o que passa da borda dele)
 * e pedrinhas que pulam, no instante `de`; tudo some até `ate`.
 */
function chaoQuebrado(k: Kit, de: number, ate: number): Passo {
    const R = k.raio;
    const chao = new Graphics();
    k.atras.addChild(chao);
    const rachas = Array.from({ length: 7 }, (_, i) => {
        const a = (i / 7) * PI * 2 + sorteio(-0.25, 0.25);
        const pontos: number[] = [];
        const l = sorteio(1.0, 1.5);
        for (let s = 0; s <= 4; s++) {
            const d = (s / 4) * l;
            pontos.push(Math.cos(a) * d * R + sorteio(-0.06, 0.06) * R, R * 0.92 + Math.sin(a) * d * R * 0.35);
        }
        return pontos;
    });
    const pedrinhas = Array.from({ length: 6 }, () => {
        const p = pedraIrregular(0x8a7458, 6);
        k.fx.addChild(p);
        return { p, x: sorteio(-0.7, 0.7) * R, vx: sorteio(-0.6, 0.6) * R, alto: sorteio(0.3, 0.6) * R, tamanho: sorteio(0.06, 0.1) * R };
    });
    return (t) => {
        chao.clear();
        const abre = freiando(entre(t, de, de + 0.1));
        const apaga = 1 - entre(t, ate - 0.15, ate);
        if (abre > 0 && apaga > 0) {
            chao.ellipse(0, R * 0.95, R * 0.85 * abre, R * 0.26 * abre).fill({ color: 0x1a0f06, alpha: 0.85 * apaga });
            for (const r of rachas) {
                const n = Math.max(2, Math.round((r.length / 2) * abre));
                chao.poly(r.slice(0, n * 2), false).stroke({ width: R * 0.06, color: 0x1a0f06, alpha: apaga, cap: "round", join: "round" });
            }
        }
        for (const q of pedrinhas) {
            const u = entre(t, de, de + 0.3);
            q.p.position.set(q.x + q.vx * u, R * 0.95 - q.alto * 4 * u * (1 - u));
            q.p.scale.set(q.tamanho);
            q.p.rotation = u * 8;
            q.p.alpha = u <= 0 || u >= 1 ? 0 : 1;
        }
    };
}

/** As RAÍZES que saem do PÉ do token e ENTRAM no chão logo abaixo dele (pedido do dono): crescem da borda de baixo, curvam para fora e para baixo e depois afundam na terra. */
function raizesNoPe(k: Kit, de: number, ate: number): Passo {
    const R = k.raio;
    const g = new Graphics();
    k.fx.addChild(g);
    const raizes = [-0.75, -0.3, 0.3, 0.75].map((abre) => {
        const a = PI / 2 + abre;
        const x0 = Math.cos(a) * R * 0.88;
        const y0 = Math.sin(a) * R * 0.88;
        const lado = Math.sign(x0) || 1;
        const p0 = [x0, y0];
        const c = [x0 + lado * R * 0.65, y0 + R * 0.12];
        const p1 = [x0 + lado * R * 0.5, R * 1.5];
        return { p0, c, p1 };
    });
    return (t) => {
        g.clear();
        const cresce = freiando(entre(t, de, de + (ate - de) * 0.4));
        const afunda = entre(t, de + (ate - de) * 0.55, ate); // (o começo da raiz anda para a ponta: ela "entra" na terra)
        if (cresce <= 0 || afunda >= 1) return;
        for (const r of raizes) {
            const pontos: number[] = [];
            for (let i = 0; i <= 10; i++) pontos.push(...bezier(r.p0, r.c, r.p1, afunda + (cresce - afunda) * (i / 10)));
            g.poly(pontos, false).stroke({ width: R * 0.17, color: 0x4a2c14, cap: "round", join: "round" });
            g.poly(pontos, false).stroke({ width: R * 0.08, color: 0x8a5a2b, cap: "round", join: "round" });
            const [mx, my] = bezier(r.p0, r.c, r.p1, (afunda + cresce) / 2);
            g.ellipse(mx + R * 0.06, my - R * 0.03, R * 0.07, R * 0.035).fill(0x7fc040); // (uma folhinha)
        }
    };
}

/** A ZARABATANA (8ª leva): um tubo comprido na boca do token, apontado para o alvo; ele ENCHE as bochechas e, em `solta`, o dardo sai voando rápido. */
function zarabatana(k: Kit, solta: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const tubo = new Graphics()
        .roundRect(R * 0.55, -R * 0.07, R * 1.5, R * 0.14, R * 0.05)
        .fill(0x9a7a4a)
        .stroke({ width: 1, color: 0x4a3418 })
        .rect(R * 0.8, -R * 0.075, R * 0.08, R * 0.15)
        .rect(R * 1.5, -R * 0.075, R * 0.08, R * 0.15)
        .fill(0x5a3a1a);
    const dardo = new Graphics().moveTo(-R * 0.35, 0).lineTo(0, 0).stroke({ width: 1.5, color: 0x6a4a2a }).circle(-R * 0.35, 0, R * 0.06).fill(0xff5a3a);
    loc.addChild(tubo, dardo);
    return (t) => {
        const alpha = entre(t, 0, 0.08) * (1 - entre(t, 0.75, 0.92));
        tubo.alpha = alpha;
        const v = entre(t, solta, solta + 0.07);
        dardo.x = R * 2.05 + v * R * 2.5;
        dardo.alpha = t < solta ? 0 : 1 - v;
    };
}
/** POEIRA que levanta ATRÁS do token quando ele arranca (a trombada). */
function poeiraAtras(k: Kit, de: number, ate: number): Passo {
    const nuvens = Array.from({ length: 5 }, (_, i) => {
        const g = nuvem(0xc8b490, 0.75);
        k.fx.addChild(g);
        return { g, atraso: de + ((ate - de) * i) / 6, lado: sorteio(-0.4, 0.4) };
    });
    return (t) => {
        for (const n of nuvens) {
            const u = entre(t, n.atraso, n.atraso + 0.35);
            const [x, y] = k.frente(-0.7 - 0.8 * u, n.lado);
            n.g.position.set(x, y + k.raio * 0.6 - u * k.raio * 0.4);
            n.g.scale.set(k.raio * (0.25 + 0.35 * u));
            n.g.alpha = u <= 0 || u >= 1 ? 0 : 0.85 * piscada(u);
        }
    };
}
/** Um FEIXE reto (a desintegração): carrega uma bola de luz na frente do token e, de `de` a `ate`, um raio fino sai dela até o alvo. */
function feixe(k: Kit, c: number, de: number, ate: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const g = new Graphics();
    g.blendMode = "add";
    loc.addChild(g);
    return (t) => {
        g.clear();
        const carrega = freiando(entre(t, 0.02, de)) * (1 - entre(t, ate, ate + 0.1));
        if (carrega > 0) g.circle(R * 1.0, 0, R * 0.22 * carrega).fill({ color: c, alpha: 0.6 }).circle(R * 1.0, 0, R * 0.11 * carrega).fill(0xffffff);
        const liga = entre(t, de, de + 0.04) * (1 - entre(t, ate - 0.06, ate));
        if (liga > 0) {
            const h = R * 0.13 * (0.85 + 0.15 * Math.sin(t * 90));
            g.rect(R * 1.0, -h, R * 3.4, h * 2).fill({ color: c, alpha: 0.45 * liga }).rect(R * 1.0, -h * 0.4, R * 3.4, h * 0.8).fill({ color: 0xffffff, alpha: 0.9 * liga });
        }
    };
}
/** O BEIJO SOPRADO: uns lábios aparecem na frente do token fazendo biquinho (estalam em `estala`). */
function beijoSoprado(k: Kit, c: number, de: number, estala: number): Passo {
    const boca = labios(c);
    k.fx.addChild(boca);
    const [x, y] = k.frente(1.05);
    return (t) => {
        const aparece = freiando(entre(t, de, de + 0.12)) * (1 - entre(t, estala + 0.05, estala + 0.18));
        const bico = 1 - 0.3 * piscada(entre(t, estala - 0.1, estala + 0.04)); // (franze para estalar)
        boca.position.set(x, y);
        boca.scale.set(k.raio * 0.5 * aparece * bico, k.raio * 0.5 * aparece);
        boca.alpha = aparece;
    };
}

/** O ROLO DE ESPARADRAPO (a fita branca de prender curativo): um anel claro com o furo no meio. Medida 1 = o raio do rolo. */
function rolo(): Graphics {
    return new Graphics()
        .circle(0, 0, 1)
        .fill(0xf2eee2)
        .stroke({ width: 0.12, color: 0xa8a294 })
        .circle(0, 0, 0.72)
        .stroke({ width: 0.05, color: 0xd6d0c0 })
        .circle(0, 0, 0.42)
        .fill(0x5a544a)
        .stroke({ width: 0.08, color: 0xa8a294 });
}
/** O SERROTE: a lâmina larga de aço com os dentes embaixo e o cabo de madeira com o buraco da mão. Medida 1 = o comprimento da lâmina; o cabo fica atrás de x = 0. */
function serrote(): Graphics {
    const g = new Graphics();
    // A lâmina: a borda de cima reta e, embaixo, os DENTES (da ponta até o cabo); a lâmina afina para a ponta.
    const baixo = (x: number): number => 0.16 - 0.08 * x;
    const contorno: number[] = [0, -0.18, 1, -0.07, 1, baixo(1)];
    for (let i = 9; i >= 0; i--) contorno.push(i * 0.1 + 0.05, baixo(i * 0.1 + 0.05) + 0.07, i * 0.1, baixo(i * 0.1));
    g.poly(contorno)
        .fill(0xc9ced6)
        .stroke({ width: 0.025, color: 0x6a707a });
    g.moveTo(0.05, -0.1).lineTo(0.9, -0.04).stroke({ width: 0.02, color: 0xffffff, alpha: 0.7 }); // (o brilho do aço)
    g.roundRect(-0.34, -0.24, 0.38, 0.46, 0.1)
        .fill(0x9a6230)
        .stroke({ width: 0.03, color: 0x4a2c14 })
        .ellipse(-0.15, 0, 0.09, 0.13)
        .fill(0x2a1a0e);
    return g;
}
/** Uma MÃO pequena (luva clara, com o polegar), para o token segurar algo. Medida 1 = o raio da mão. */
function maozinha(): Graphics {
    return new Graphics().circle(0, 0, 1).fill(0xf3e3cf).stroke({ width: 0.18, color: 0x8a6a4a }).ellipse(0.55, -0.6, 0.38, 0.28).fill(0xf3e3cf).stroke({ width: 0.14, color: 0x8a6a4a });
}
/**
 * O MÉDICO PUXA AS FERRAMENTAS (cura de medicina; 2ª versão, 11/12/2026, pedido do dono: "o serrote de um lado e o esparadrapo de outro, um em cada mão"): duas
 * MÃOS saem do corpo, uma de cada lado. A de TRÁS (longe do alvo) ergue o SERROTE pelo cabo e serra no ar; a da FRENTE segura o ROLO DE ESPARADRAPO, que
 * desenrola uma fita até o alvo. Tudo some no fim.
 */
function ferramentasDeMedico(k: Kit, de: number, ate: number): Passo {
    const R = k.raio;
    const loc = k.local();
    const fita = new Graphics();
    const oRolo = rolo();
    const oSerrote = serrote();
    const maoDoSerrote = maozinha();
    const maoDoRolo = maozinha();
    loc.addChild(fita, oSerrote, maoDoSerrote, oRolo, maoDoRolo);
    const S = R * 1.15; // (o comprimento da lâmina)
    return (t) => {
        const puxa = freiando(entre(t, de, de + 0.25)); // (as mãos saem de dentro dele, uma para cada lado)
        const apaga = 1 - entre(t, ate - 0.12, ate);
        const visivel = t < de ? 0 : Math.min(1, puxa * 3) * apaga;
        // A MÃO DE TRÁS e o SERROTE: a lâmina para cima e para trás; serrar = ir e vir ao longo da lâmina.
        const serra = Math.sin(entre(t, de + 0.25, ate - 0.1) * PI * 4) * R * 0.16 * (t > de + 0.25 ? 1 : 0); // (2 vaivéns largos: com 4,5 ficava frenético; pedido do dono, 11/12/2026)
        const giro = -PI / 2 - 0.45 + 0.5 * (1 - puxa);
        const [ux, uy] = [Math.cos(giro), Math.sin(giro)];
        const mx = -R * 1.05 * puxa + ux * serra;
        const my = R * 0.05 + uy * serra;
        maoDoSerrote.position.set(mx, my);
        maoDoSerrote.scale.set(R * 0.17 * (0.4 + 0.6 * puxa));
        oSerrote.rotation = giro;
        oSerrote.scale.set(S * (0.3 + 0.7 * puxa));
        oSerrote.position.set(mx + ux * 0.15 * S * (0.3 + 0.7 * puxa), my + uy * 0.15 * S * (0.3 + 0.7 * puxa)); // (o buraco do cabo, em x = −0,15, fica na mão)
        // A MÃO DA FRENTE e o ROLO: o rolo na mão; depois ele gira soltando a fita até o alvo.
        const solta = freiando(entre(t, de + 0.3, ate - 0.15));
        const rx = R * 1.05 * puxa;
        const ry = R * 0.05;
        maoDoRolo.position.set(rx - R * 0.08, ry + R * 0.2);
        maoDoRolo.scale.set(R * 0.17 * (0.4 + 0.6 * puxa));
        oRolo.position.set(rx, ry);
        oRolo.scale.set(R * 0.28 * (0.3 + 0.7 * puxa) * (1 - 0.3 * solta));
        oRolo.rotation = solta * 9;
        for (const g of [oSerrote, maoDoSerrote, oRolo, maoDoRolo]) g.alpha = visivel;
        fita.clear();
        if (solta > 0.01 && visivel > 0) {
            const x1 = rx + R * 1.5 * solta;
            const pontos: number[] = [];
            for (let n = 0; n <= 12; n++) {
                const u = n / 12;
                pontos.push(rx + (x1 - rx) * u, ry + R * 0.26 + (R * 0.05 - R * 0.26) * u + Math.sin(u * 7 + t * 12) * R * 0.035);
            }
            fita.poly(pontos, false).stroke({ width: R * 0.2, color: 0xf2eee2, alpha: visivel }).poly(pontos, false).stroke({ width: 1, color: 0xb8b2a4, alpha: visivel });
        }
    };
}

// ---------------------------------------------------------------------
// DESENHOS (no tamanho 1: a escala dá o tamanho)
// ---------------------------------------------------------------------

/** Uma BOLA de energia: halo na cor, miolo claro e centro branco. */
function orbe(c: number): Graphics {
    const g = new Graphics().circle(0, 0, 1).fill({ color: c, alpha: 0.35 }).circle(0, 0, 0.6).fill(misturar(c, 0xffffff, 0.45)).circle(0, 0, 0.28).fill(0xffffff);
    g.blendMode = "add";
    return g;
}
/** Um FRASCO redondo com rolha e o líquido na cor dada (poção, ácido). */
function frasco(c: number): Graphics {
    return new Graphics()
        .circle(0, 0.2, 0.55)
        .fill(c)
        .circle(0, 0.2, 0.55)
        .stroke({ width: 0.07, color: 0xffffff })
        .rect(-0.17, -0.65, 0.34, 0.45)
        .fill({ color: 0xdff4ff, alpha: 0.6 })
        .stroke({ width: 0.06, color: 0xffffff })
        .roundRect(-0.16, -0.85, 0.32, 0.24, 0.05)
        .fill(0xb07a4a)
        .ellipse(-0.2, 0.0, 0.08, 0.16)
        .fill({ color: 0xffffff, alpha: 0.7 });
}
/** Uma BOMBA redonda com o pavio aceso. */
function bomba(): Container {
    const c = new Container();
    c.addChild(
        new Graphics()
            .circle(0, 0, 0.6)
            .fill(0x22222a)
            .stroke({ width: 0.06, color: 0x55556a })
            .rect(-0.15, -0.75, 0.3, 0.18)
            .fill(0x55556a)
            .moveTo(0, -0.75)
            .quadraticCurveTo(0.25, -1.0, 0.35, -1.1)
            .stroke({ width: 0.07, color: 0xc8a060 })
            .ellipse(-0.2, -0.22, 0.12, 0.18)
            .fill({ color: 0xffffff, alpha: 0.35 }),
    );
    const faisca = estrela(6, 0.4, 0xffd060);
    faisca.position.set(0.35, -1.1);
    faisca.scale.set(0.25);
    faisca.blendMode = "add";
    c.addChild(faisca);
    return c;
}
/** Um SOL (o disco e os raios). */
function sol(c: number): Container {
    const s = new Container();
    const raios = new Graphics();
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * PI * 2;
        const r = i % 2 === 0 ? 1 : 0.85;
        raios.moveTo(Math.cos(a) * 0.62, Math.sin(a) * 0.62).lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    raios.stroke({ width: 0.1, color: c, cap: "round" });
    s.addChild(raios, new Graphics().circle(0, 0, 0.5).fill(c).circle(0, 0, 0.36).fill(0xfff6c0));
    return s;
}
/** Uma LUA CRESCENTE (dois arcos). */
function lua(c: number): Graphics {
    const pontos: number[] = [];
    for (let i = 0; i <= 20; i++) {
        const a = -PI / 2 - PI * 0.85 + (i / 20) * PI * 1.7;
        pontos.push(Math.cos(a) * 0.7 - 0.1, Math.sin(a) * 0.7);
    }
    for (let i = 20; i >= 0; i--) {
        const a = -PI / 2 - PI * 0.6 + (i / 20) * PI * 1.2;
        pontos.push(Math.cos(a) * 0.55 + 0.12, Math.sin(a) * 0.62);
    }
    const g = new Graphics().poly(pontos).fill(c).stroke({ width: 0.04, color: 0xffffff });
    g.rotation = -0.5;
    return g;
}
/** O OLHO da maldição (a pálpebra abre com a escala em y). */
function olho(c: number): Graphics {
    return new Graphics().ellipse(0, 0, 0.9, 0.5).fill({ color: 0x0a0010, alpha: 0.9 }).ellipse(0, 0, 0.9, 0.5).stroke({ width: 0.12, color: c }).circle(0, 0, 0.26).fill(0xff3a6a).circle(0, 0, 0.1).fill(0x0a0010);
}
/** Uma GALÁXIA (dois braços de pontinhos em espiral, achatada), para girar. */
function galaxia(c: number): { galaxia: Container; giro: Container } {
    const fora = new Container();
    const achata = new Container();
    achata.scale.y = 0.55;
    const g = new Graphics();
    for (let i = 0; i < 46; i++) {
        const braco = i % 2;
        const r = 0.1 + 0.9 * (Math.floor(i / 2) / 23);
        const a = braco * PI + r * 4.2;
        g.circle(Math.cos(a) * r, Math.sin(a) * r, 0.08 + 0.06 * (1 - r)).fill(i % 5 === 0 ? 0xffffff : misturar(c, 0xffffff, r * 0.5));
    }
    g.circle(0, 0, 0.45).fill({ color: c, alpha: 0.35 }).circle(0, 0, 0.2).fill(0xffffff);
    g.blendMode = "add";
    achata.addChild(g);
    fora.addChild(achata);
    return { galaxia: fora, giro: g };
}
/** Um RELÓGIO (o mostrador e os dois ponteiros, que giram). */
function relogio(c: number): { relogio: Container; ponteiros: Graphics[] } {
    const r = new Container();
    const p1 = ponteiro(c, 0.55, 0.08);
    const p2 = ponteiro(0xffffff, 0.8, 0.05);
    r.addChild(mostrador(c), p1, p2);
    return { relogio: r, ponteiros: [p1, p2] };
}
/** Uma FOLHA (com a nervura). */
function folha(c: number): Graphics {
    return new Graphics().ellipse(0, 0, 1, 0.42).fill(c).moveTo(-0.9, 0).lineTo(0.9, 0).stroke({ width: 0.08, color: misturar(c, 0x000000, 0.4) });
}
/** Uma FLOR (cinco pétalas e o miolo). */
function flor(c: number): Graphics {
    const g = new Graphics();
    for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        g.ellipse(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.4, 0.4).fill(c);
    }
    return g.circle(0, 0, 0.3).fill(0xffd84a);
}
/** Uma CRUZINHA de cura. */
function cruz(c: number): Graphics {
    return new Graphics().rect(-0.3, -1, 0.6, 2).rect(-1, -0.3, 2, 0.6).fill(c);
}

// ---------------------------------------------------------------------
// OS GESTOS DE DANO
// ---------------------------------------------------------------------

/** O golpe com lâmina: o token avança e o corte (o mesmo do alvo, nas mesmas direções) passa na frente dele. */
const golpeDeCorte =
    (angulos: readonly number[]): Gesto =>
    (k) => ({ passos: angulos.map((a, i) => corte(k, a, 0.28 + i * 0.14, 0.44 + i * 0.14)), corpo: avanco(k, 0.42), vezes: angulos.length > 1 ? 1.15 : 1 });

/** O CÍRCULO MÁGICO em volta do token (a 1ª versão, igual para todos; ficou para o ARCANO e a cura ARCANA): gira, faíscas se juntam e um orbe (ou estrelas) sai para o alvo. */
function anelMagico(k: Kit, efeito: "dano" | "cura"): Receita {
    const R = k.raio;
    const circulo = new Graphics().circle(0, 0, 1).stroke({ width: 0.05, color: k.cor }).circle(0, 0, 0.86).stroke({ width: 0.025, color: k.clara });
    for (let i = 0; i < 12; i++) {
        const a = (i / 12) * PI * 2;
        const r = i % 3 === 0 ? 1.12 : 1.04;
        circulo.moveTo(Math.cos(a) * 0.86, Math.sin(a) * 0.86).lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    circulo.stroke({ width: 0.035, color: k.cor });
    circulo.blendMode = "add";
    k.atras.addChild(circulo);
    const anel: Passo = (t) => {
        const forca = entre(t, 0, 0.15) * (1 - entre(t, 0.6, 0.85));
        circulo.scale.set(R * (1.2 + 0.1 * forca));
        circulo.rotation = t * 3;
        circulo.alpha = forca;
    };
    const juntam = jato(k, { de: 0.02, ate: 0.4, quantas: 12, abre: PI, alcance: -0.7, vida: 0.3, tamanho: [0.04, 0.05], cor: () => k.clara, desde: 1.6, somar: true });
    const solto = efeito === "dano" ? projetil(k, orbe(k.cor), { aparece: 0.3, de: 0.5, chega: 0.85, tamanho: 0.22 }) : saem(k, () => estrela(4, 0.35, k.clara), { quantas: 5, de: 0.45, ate: 0.95, tamanho: 0.18, abre: 0.4 });
    return { passos: [anel, juntam, solto], corpo: enche(0.1, 0.55, 0.08), vezes: 1.15 };
}

const GESTOS_DE_DANO: Record<string, Gesto> = {
    // ---- cortante: o corte do alvo, na mesma direção
    // OS TRÊS CORTES (pedido do dono, 11/12/2026: "o próprio nome já diz"): cada um com o movimento do corpo que dá aquele corte.
    // VERTICAL: um PULINHO e, na descida, a lâmina corta de cima para baixo; ao cair, amassa.
    "corte-vertical": (k) => ({ passos: [corte(k, PI / 2, 0.3, 0.46, { comprimento: 1.9 })], corpo: somar(pulo(k, 0.04, 0.44, 0.55), avanco(k, 0.44, 0.12)), vezes: 1.2 }),
    // HORIZONTAL (reto): GIRA o corpo para trás e solta o giro cortando de lado a lado, na altura do peito.
    "corte-horizontal": (k) => {
        const lado = Math.cos(k.angulo) < 0 ? -1 : 1;
        return {
            passos: [corte(k, PI, 0.32, 0.46, { lado: 0.45, comprimento: 1.7, onde: 1.5 })],
            corpo: somar(avanco(k, 0.44, 0.14), (t) => ({ giro: lado * (-0.3 * piscada(entre(t, 0.02, 0.34)) + 0.35 * piscada(entre(t, 0.3, 0.75))) })),
            vezes: 1.1,
        };
    },
    // DIAGONAL: ergue a arma do alto e INCLINA o corpo para a frente cortando na diagonal (do alto à frente para baixo atrás).
    "corte-diagonal": (k) => {
        const lado = Math.cos(k.angulo) < 0 ? -1 : 1;
        return {
            passos: [corte(k, (PI * 5) / 4, 0.3, 0.46, { comprimento: 2.0 })],
            corpo: somar(avanco(k, 0.44), estica(0.02, 0.32, 0.1), (t) => ({ giro: lado * 0.28 * piscada(entre(t, 0.3, 0.8)) })),
            vezes: 1.1,
        };
    },
    "corte-duplo": golpeDeCorte([-PI / 4, (PI * 5) / 4]),
    // OS CORTES DA 11ª RODADA (12/12/2026, pedido do dono):
    // ALTO E BAIXO: dois cortes diagonais paralelos, o de cima e logo depois o de baixo (o corpo avança e estica no 1º).
    "corte-alto-e-baixo": (k) => ({
        passos: [corte(k, PI / 4, 0.26, 0.4, { lado: -0.38, comprimento: 1.6 }), corte(k, PI / 4, 0.42, 0.56, { lado: 0.38, comprimento: 1.6 })],
        corpo: somar(avanco(k, 0.42, 0.18), estica(0.02, 0.3, 0.08)),
        vezes: 1.2,
    }),
    // DILACERAR (3ª versão, 12/12/2026, pedido do dono): as duas lâminas nascem na FRENTE do token (do lado do alvo) e correm para as COSTAS dele, uma de cada lado
    // do corpo, como quem PUXA duas adagas para trás no golpe (o corpo avança e recua nessa hora). (1ª versão: abria para cima e para baixo; 2ª: para os lados.)
    dilacerar: (k) => ({
        passos: [-1, 1].map((l) => corte(k, k.angulo + PI + l * 0.14, 0.34, 0.5, { doCentro: true, onde: 1.15, lado: l * 0.8, comprimento: 2.4 })), // (rente às bordas do corpo, abrindo um pouco atrás)
        corpo: somar(avanco(k, 0.36, 0.16), coice(k, 0.44, 0.12), enche(0.34, 0.62, 0.08)),
        vezes: 1.15,
    }),
    // EM CRUZ: um PULINHO cortando de cima para baixo e, ao cair, um corte de lado a lado no meio.
    "corte-em-cruz": (k) => ({
        passos: [corte(k, PI / 2, 0.26, 0.4, { comprimento: 1.8 }), corte(k, PI, 0.46, 0.58, { comprimento: 1.8 })],
        corpo: somar(pulo(k, 0.04, 0.4, 0.45), avanco(k, 0.46, 0.14)),
        vezes: 1.25,
    }),
    garras: (k) => ({ passos: [-1, 0, 1].map((l, i) => corte(k, -PI / 3, 0.28 + i * 0.05, 0.42 + i * 0.05, { lado: l * 0.3, comprimento: 1.4, largura: 0.7 })), corpo: avanco(k, 0.42) }),
    sangramento: (k) => ({ passos: [corte(k, (PI * 5) / 4, 0.28, 0.44), respingos(k, 0.4, k.cor, 12)], corpo: avanco(k, 0.42) }),
    // ---- perfurante
    // LANÇA e ESTOCADA (2ª versão, pedido do dono: "igual aos cortes"): a LÂMINA DE LUZ dos cortes num golpe reto para o alvo, no lugar da lança e da espada.
    lanca: (k) => ({ passos: [corte(k, k.angulo, 0.3, 0.42, { onde: 1.75, comprimento: 2.3, largura: 0.7 })], corpo: avanco(k, 0.42, 0.22), vezes: 1.1 }),
    estocada: (k) => ({ passos: [corte(k, k.angulo, 0.3, 0.42, { onde: 1.5, comprimento: 1.5 })], corpo: avanco(k, 0.42, 0.42) }),
    "facada-nas-costas": (k) => ({
        // (o token SOME na fumaça: a adaga aparece pelas costas do alvo)
        passos: [jato(k, { de: 0.02, ate: 0.4, quantas: 14, abre: PI, alcance: 0.6, vida: 0.45, tamanho: [0.25, 0.5], cor: () => 0x1a0f24, forma: "nuvem", desde: 0.2, sobe: 0.5, alpha: 0.9 })],
        corpo: desaparece(0.1, 0.8),
        vezes: 1.3,
    }),
    mordida: (k) => ({ passos: [mandibula(k, 0.2, 0.46)], corpo: avanco(k, 0.46) }),
    flecha: (k) => ({ passos: [arco(k, 0.42)], corpo: coice(k, 0.42), vezes: 1.3 }),
    virote: (k) => ({ passos: [besta(k, 0.4)], corpo: coice(k, 0.4, COICE_DISPARO_LANCAMENTO * 1.7), vezes: 1.25 }),
    bala: (k) => ({ passos: [pistola(k, 0.35)], corpo: coice(k, 0.35, COICE_DISPARO_LANCAMENTO * 1.3), vezes: 1.2 }),
    // ---- impacto
    soco: (k) => ({ passos: [golpeComMembro(k, "soco", 0.15, 0.45)], corpo: avanco(k, 0.45, 0.25) }),
    chute: (k) => ({ passos: [golpeComMembro(k, "chute", 0.15, 0.45)], corpo: somar(avanco(k, 0.45, 0.2), (t) => ({ giro: -0.25 * (Math.cos(k.angulo) < 0 ? -1 : 1) * piscada(entre(t, 0.2, 0.7)) })) }),
    concussao: (k) => ({ passos: [ondas(k, k.cor, [0.42, 0.5], { abre: 0.8, ate: 2.4 }), impacto(k, 0.42, k.cor, 1.25, 0.36)], corpo: somar(pulo(k, 0.08, 0.42, 0.35), avanco(k, 0.42, 0.15)), vezes: 1.15 }),
    // ESMAGAMENTO (2ª versão, 12/12/2026, pedido do dono): o GOLPE DE CIMA (`golpeDeCima`, sem arma: só o movimento): o corpo se ESTICA erguendo a força acima da cabeça,
    // o arco desce pesado na frente e o corpo AGACHA no impacto; a poeira sobe do chão onde bateu.
    esmagamento: (k) => ({
        passos: [golpeDeCima(k, 0.24, 0.44), jato(k, { de: 0.44, ate: 0.5, quantas: 10, abre: PI, alcance: 0.9, vida: 0.4, tamanho: [0.18, 0.35], cor: () => 0xa08c70, forma: "nuvem", desde: 1.6, alpha: 0.8 })],
        corpo: somar(estica(0.0, 0.42, 0.16), agacha(0.42, 0.7, 0.16), avanco(k, 0.44, 0.16)),
        vezes: 1.25,
    }),
    pedra: (k) => ({ passos: [funda(k, 0.5)], corpo: somar(agacha(0, 0.45, 0.06), coice(k, 0.5, 0.06)), vezes: 1.35 }),
    // ---- elemental
    fogo: (k) => ({
        passos: [aura(k, 0xff7a1a, 0.02, 0.7, 0.4), jato(k, { de: 0.12, ate: 0.55, quantas: 46, abre: 0.28, alcance: 2.3, vida: 0.3, tamanho: [0.1, 0.36], cor: (u) => misturar(0xffe060, 0xd8281a, u), somar: true })],
        corpo: somar(enche(0, 0.15, 0.06), coice(k, 0.15, 0.06)),
        vezes: 1.35,
    }),
    magma: (k) => ({ passos: [peloChao(k, "racha", 0.28, 1), jato(k, { de: 0.3, ate: 0.5, quantas: 8, abre: PI, alcance: 0.5, vida: 0.4, tamanho: [0.05, 0.08], cor: () => 0xff7a1a, desde: 0.7, sobe: 1, cai: 1.2, somar: true })], corpo: pulo(k, 0.03, 0.3, 0.4), vezes: 1.35 }),
    vapor: (k) => ({ passos: [jato(k, { de: 0.1, ate: 0.6, quantas: 18, abre: 0.4, alcance: 1.8, vida: 0.4, tamanho: [0.12, 0.4], cor: () => 0xf2f6f8, forma: "nuvem", sobe: 0.4 })], corpo: enche(0, 0.25, 0.12), vezes: 1.35 }),
    explosivo: (k) => ({ passos: [projetil(k, bomba(), { aparece: 0.05, de: 0.3, chega: 0.65, altura: 1.0, gira: 7, tamanho: 0.3 })], corpo: somar(agacha(0.05, 0.3, 0.06), coice(k, 0.3, 0.08)), vezes: 1.3 }),
    frio: (k) => ({
        passos: [
            jato(k, { de: 0.1, ate: 0.6, quantas: 22, abre: 0.35, alcance: 2.0, vida: 0.4, tamanho: [0.12, 0.38], cor: () => 0xd8f4ff, forma: "nuvem", alpha: 0.7 }),
            jato(k, { de: 0.12, ate: 0.6, quantas: 14, abre: 0.35, alcance: 2.2, vida: 0.4, tamanho: [0.06, 0.1], cor: () => 0xffffff, forma: "floco" }),
        ],
        corpo: enche(0, 0.2, 0.08),
        vezes: 1.35,
    }),
    gelo: (k) => ({
        passos: [0, 1, 2].map((i) =>
            projetil(k, new Graphics().poly([0, -0.3, 1, 0, 0, 0.3, -0.3, 0]).fill({ color: 0xd8f4ff, alpha: 0.9 }).stroke({ width: 0.08, color: 0xffffff }), {
                aparece: 0.05 + i * 0.05,
                de: 0.35 + i * 0.06,
                chega: 0.6 + i * 0.06,
                tamanho: 0.32,
                apontar: true,
                desde: 1.0,
            }),
        ),
        corpo: somar(enche(0, 0.3, 0.06), coice(k, 0.35, 0.08)),
        vezes: 1.3,
    }),
    agua: (k) => ({ passos: [jatoDeAgua(k, k.cor, 0.12, 0.6)], corpo: coice(k, 0.15, 0.12), vezes: 1.35 }),
    vento: (k) => ({ passos: [ventos(k, k.clara, 0.2, 0.85, 4)], corpo: somar(enche(0.02, 0.25, 0.08), coice(k, 0.22, 0.08)), vezes: 1.2 }), // (enche e solta a rajada; a pirueta saiu a pedido do dono)
    eletrico: (k) => ({ passos: [aura(k, k.cor, 0.02, 0.85, 0.35), eletricidade(k, 0.03, 0.85)], vibracao: tremor(k.raio, 0.03, 0.5), vezes: 1.2 }),
    trovejante: (k) => ({ passos: [aura(k, k.cor, 0.15, 0.5, 0.45), raioParaCima(k, 0.2, 0.42), ondas(k, k.clara, [0.2], { abre: PI, desde: 1.0, ate: 1.8, dura: 0.22 })], corpo: somar(agacha(0.02, 0.21), estica(0.2, 0.5, 0.16)), vezes: 1.15 }),
    acido: (k) => ({ passos: [projetil(k, frasco(k.cor), { aparece: 0.05, de: 0.3, chega: 0.62, altura: 0.9, gira: 9, tamanho: 0.65, desde: 1.3 })], corpo: somar(agacha(0.05, 0.3, 0.06), coice(k, 0.3, 0.08)), vezes: 1.25 }),
    // ---- natureza e veneno
    raizes: (k) => ({ passos: [chaoQuebrado(k, 0.22, 1), raizesNoPe(k, 0.25, 0.95)], corpo: somar(agacha(0.02, 0.24, 0.14), agacha(0.24, 0.9, 0.05)), vezes: 1.4 }), // (pisa forte, o chão quebra e as raízes saem do pé e entram na terra)
    primal: (k) => {
        const ambar = misturar(k.cor, 0xffd070, 0.4);
        return { passos: [circuloNoChao(k, "ambar", ambar, 0, 0.9), ondas(k, ambar, [0.35, 0.45, 0.55], { abre: 0.7 })], corpo: somar(enche(0.1, 0.7, 0.1), (t) => ({ giro: 0.06 * Math.sin(t * 60) * piscada(entre(t, 0.35, 0.7)) })), vezes: 1.3 };
    },
    venenoso: (k) => ({ passos: [jato(k, { de: 0.25, ate: 0.45, quantas: 18, abre: 0.25, alcance: 1.9, vida: 0.35, tamanho: [0.1, 0.15], cor: (u) => misturar(0x9fe05f, 0x4f8a2a, u), cai: 0.6 })], corpo: somar(enche(0, 0.25, 0.1), coice(k, 0.25, 0.07)), vezes: 1.2 }),
    doenca: (k) => ({ passos: [jato(k, { de: 0.05, ate: 0.7, quantas: 16, abre: 0.5, alcance: 1.6, vida: 0.5, tamanho: [0.15, 0.4], cor: () => 0xa8c03a, forma: "nuvem", alpha: 0.6, sobe: 0.3 })], corpo: (t) => ({ giro: 0.06 * Math.sin(t * 14) * piscada(t) }), vezes: 1.4 }),
    // ---- mágico
    arcano: (k) => anelMagico(k, "dano"),
    forca: (k) => ({ passos: [ondas(k, 0xe8e0ff, [0.25, 0.33, 0.41], { abre: 0.5, largura: 6 })], corpo: avanco(k, 0.3, 0.15) }),
    psiquico: (k) => {
        const brilho = new Graphics().circle(0, 0, 1).fill({ color: k.cor, alpha: 0.4 }).circle(0, 0, 0.5).fill(0xffffff);
        brilho.blendMode = "add";
        return { passos: [acima(k, brilho, { de: 0.05, ate: 0.75, altura: 0.45, tamanho: 0.18 }), ondas(k, k.cor, [0.2, 0.32, 0.44, 0.56], { abre: 0.45, desde: 0.6 })], vibracao: tremor(k.raio, 0.15, 0.3), vezes: 1.3 };
    },
    musica: (k) => ({ passos: [saem(k, (i) => notaMusical([k.cor, 0x9a3aff, 0xff3355][i % 3]), { quantas: 7, de: 0.08, ate: 0.9, tamanho: 0.55, abre: 0.6, sobe: 0.3 })], corpo: danca(k, 0, 0.95), vezes: 1.5 }),
    cosmico: (k) => {
        const { galaxia: gal, giro } = galaxia(k.cor);
        const estrelaEscura = estrela(4, 0.3, 0x2a1a6a);
        estrelaEscura.addChild(estrela(4, 0.3, 0xffffff)).scale.set(0.45);
        return {
            passos: [
                oferece(k, gal, { de: 0.02, ate: 0.42, tamanho: 0.9, ateOnde: 1.5 }, (t) => {
                    giro.rotation = t * 6;
                    gal.scale.set(k.raio * 0.9 * (1 - entre(t, 0.3, 0.42)) * freiando(entre(t, 0.02, 0.2)));
                }),
                projetil(k, estrelaEscura, { de: 0.42, chega: 0.68, tamanho: 0.5, gira: 6, desde: 1.5 }),
            ],
            corpo: enche(0, 0.45, 0.06),
            vezes: 1.4,
        };
    },
    temporal: (k) => {
        const { relogio: r, ponteiros } = relogio(k.cor);
        return {
            passos: [
                acima(k, r, { de: 0.03, ate: 0.9, tamanho: 0.62, altura: 1.75 }, (u) => {
                    ponteiros[0].rotation = u * PI * 4;
                    ponteiros[1].rotation = u * PI * 16;
                }),
            ],
            corpo: (t) => ({ dx: (Math.floor(t * 12) % 2) * k.raio * 0.04 * piscada(entre(t, 0.2, 0.85)) }), // (engasga aos saltos)
            vezes: 1.4,
        };
    },
    caos: (k) => {
        const g = new Graphics();
        g.blendMode = "add";
        k.fx.addChild(g);
        const cores = [0xff3b3b, 0xff8a1a, 0xffe03a, 0x5fd35f, 0x3a9bff, 0x9b4dff, 0xff3bd0, 0xffffff];
        const raioColorido: Passo = (t) => {
            g.clear();
            const u = entre(t, 0.35, 0.6);
            if (u <= 0 || u >= 1) return;
            const rnd = aleatorio(Math.floor(t * 30) + 11);
            const [x0, y0] = k.frente(0.9);
            const [x1, y1] = k.frente(0.9 + 2.0 * freiando(entre(u, 0, 0.3)));
            const pontos = zigue(x0, y0, x1, y1, 8, k.raio * 0.2, rnd);
            for (let i = 0; i < pontos.length / 2 - 1; i++)
                g.moveTo(pontos[i * 2], pontos[i * 2 + 1])
                    .lineTo(pontos[i * 2 + 2], pontos[i * 2 + 3])
                    .stroke({ width: k.raio * 0.16, color: cores[(i + Math.floor(t * 20)) % cores.length], alpha: 1 - entre(u, 0.6, 1), cap: "round" });
        };
        return {
            passos: [jato(k, { de: 0.02, ate: 0.4, quantas: 26, abre: PI, alcance: 0.6, vida: 0.25, tamanho: [0.1, 0.04], cor: () => cores[Math.floor(Math.random() * cores.length)], desde: 1.0, somar: true }), raioColorido],
            corpo: somar(enche(0, 0.35, 0.06), coice(k, 0.38, 0.08)),
            vibracao: tremor(k.raio, 0.02, 0.3),
            vezes: 1.3,
        };
    },
    // ---- sagrado
    radiante: (k) => ({
        // (pedido do dono: a luz não sai dele; quem lança BRILHA)
        passos: [raiosAtras(k, k.cor, 0.02, 0.9), aura(k, k.cor, 0.02, 0.9, 0.7), aura(k, 0xffffff, 0.25, 0.55, 0.45), sobem(k, () => estrela(4, 0.3, 0xfff6c0), { quantas: 8, de: 0.1, ate: 0.9, tamanho: 0.14, altura: 1.6 })],
        corpo: estica(0.02, 0.8, 0.1),
        vezes: 1.3,
    }),
    divino: (k) => ({
        // (pedido do dono: quem lança APONTA para o alvo e declama; a espada só cai no alvo)
        passos: [aura(k, k.cor, 0.05, 0.8, 0.3), ondas(k, k.clara, [0.04, 0.12], { abre: 0.35, desde: 0.75, ate: 1.4, dura: 0.22, largura: 3 }), maoQueAponta(k, k.cor, 0.08, 0.95), saem(k, () => estrela(4, 0.3, 0xfff0a0), { quantas: 5, de: 0.4, ate: 0.95, tamanho: 0.16, abre: 0.12, desde: 2.1, alcance: 1.0 })],
        corpo: somar(estica(0.02, 0.35, 0.08), avanco(k, 0.32, 0.1)),
        vezes: 1.35,
    }),
    espiritual: (k) => ({
        // (pedido do dono: uma ALMA sai de quem lança e vai até o alvo, que ela atravessa)
        passos: [aura(k, 0xe8f8ff, 0.05, 0.7, 0.4), almaQueSai(k, 0.05, 0.35, 0.8)],
        corpo: (t) => ({ sx: 1 - 0.06 * piscada(entre(t, 0.05, 0.6)), sy: 1 - 0.06 * piscada(entre(t, 0.05, 0.6)), dx: -k.raio * 0.06 * Math.cos(k.angulo) * piscada(entre(t, 0.1, 0.45)) }),
        vezes: 1.4,
    }),
    // ---- sombrio
    necrotico: (k) => ({ passos: [circuloNoChao(k, "runas", k.cor, 0, 0.85), sombra(k, 0x0a1406, 0.05, 0.6, 0.35), sobem(k, () => chama(k.cor, 0.7), { quantas: 6, de: 0.05, ate: 0.6, tamanho: 0.22 }), projetil(k, orbe(k.cor), { aparece: 0.1, de: 0.4, chega: 0.7, tamanho: 0.32, desde: 1.2 })], corpo: agacha(0.05, 0.45, 0.06), vezes: 1.3 }),
    // A 8ª LEVA (pedido do dono, 11/12/2026): cada uma casa com a animação do alvo (animacoesDeVidaExtras.ts).
    zarabatana: (k) => ({ passos: [zarabatana(k, 0.35)], corpo: somar(enche(0.05, 0.36, 0.1), coice(k, 0.36, 0.08)), vezes: 1.1 }), // (enche as bochechas e sopra)
    // TROMBADA (era "atropelamento"; pedido do dono): toma distância agachado, ARRANCA inclinado para o alvo (o corpo esticado na corrida), amassa no tranco e volta.
    trombada: (k) => ({
        passos: [poeiraAtras(k, 0.3, 0.6)],
        corpo: somar(agacha(0.02, 0.34, 0.14), avanco(k, 0.46, 1.1), (t) => {
            const lado = Math.cos(k.angulo) < 0 ? -1 : 1; // (inclina para o lado do alvo)
            const corre = piscada(entre(t, 0.28, 0.62));
            const tranco = piscada(entre(t, 0.44, 0.58));
            return { giro: lado * 0.3 * corre, sx: 1 - 0.12 * tranco, sy: 1 + 0.06 * tranco };
        }),
        vezes: 1.2,
    }),
    "pedra-elemental": (k) => ({
        passos: [
            espiral(k, () => pedraIrregular(k.cor), { quantas: 5, de: 0.03, ate: 0.5, tamanho: 0.2, voltas: 1.5 }),
            saem(k, () => pedraIrregular(k.cor), { quantas: 5, de: 0.42, ate: 0.75, tamanho: 0.2, abre: 0.5, alcance: 2.2, desde: 1.0, gira: 6 }),
        ],
        corpo: somar(enche(0.03, 0.42, 0.08), coice(k, 0.45, 0.08)),
        vezes: 1.35,
    }),
    sismico: (k) => ({ passos: [chaoQuebrado(k, 0.3, 0.95), peloChao(k, "terra", 0.3, 0.95)], corpo: somar(pulo(k, 0.02, 0.3, 0.6), agacha(0.3, 0.6, 0.08)), vezes: 1.35 }), // (pula e PISA: a rachadura corre até o alvo)
    putrefacao: (k) => ({
        passos: [sombra(k, 0x2a2a08, 0.05, 0.7, 0.3), jato(k, { de: 0.15, ate: 0.6, quantas: 14, abre: 0.45, alcance: 1.7, vida: 0.45, tamanho: [0.15, 0.35], cor: (u) => misturar(0x8a9a3a, 0x5a4a1a, u), forma: "nuvem", alpha: 0.6, sobe: 0.2 })],
        corpo: somar(enche(0.02, 0.2, 0.08), coice(k, 0.2, 0.05)),
        vezes: 1.4,
    }),
    vacuo: (k) => ({
        passos: [fiosDeVida(k, 0xd8dcff, 0.02, 0.5, "entram", 0xffffff), projetil(k, orbe(0x05040c), { aparece: 0.3, de: 0.5, chega: 0.8, tamanho: 0.28 })],
        corpo: somar(enche(0.02, 0.5, -0.1), coice(k, 0.5, 0.06)),
        vezes: 1.35,
    }), // (o ar é SUGADO para ele, que encolhe, e ele solta a bola de vácuo)
    desintegracao: (k) => ({ passos: [aura(k, k.cor, 0.02, 0.6, 0.3), feixe(k, k.cor, 0.3, 0.62)], corpo: somar(enche(0.02, 0.3, 0.06), coice(k, 0.32, 0.1)), vezes: 1.25 }),
    beijo: (k) => ({ passos: [beijoSoprado(k, 0xe0204a, 0.05, 0.3), projetil(k, labios(0xe0204a), { de: 0.32, chega: 0.6, tamanho: 0.32, altura: 0.25, desde: 1.0 })], corpo: somar(estica(0.02, 0.3, 0.06), avanco(k, 0.32, 0.08)), vezes: 1.25 }), // (manda um beijo: os lábios voam até o alvo; sem coração, pedido do dono)
    infernal: (k) => ({
        passos: [circuloNoChao(k, "selo", k.cor, 0, 0.9), sobem(k, (i) => chama(i % 2 ? k.cor : 0x9a1008, 0.85), { quantas: 10, de: 0.03, ate: 0.6, tamanho: 0.3, largura: 1.0 }), peloChao(k, "racha", 0.35, 0.95)],
        corpo: somar(estica(0.02, 0.35, 0.12), agacha(0.33, 0.62, 0.12)),
        vezes: 1.4,
    }),
    sombras: (k) => ({ passos: [sombra(k, 0x0a0414, 0.02, 0.8, 0.45), peloChao(k, "sombra", 0.15, 0.95)], corpo: agacha(0.05, 0.75, 0.08), vezes: 1.35 }), // (a sombra DELE corre pelo chão até o alvo)
    // NECROMÂNTICO (pedido do dono, 11/12/2026): ERGUE os braços entre chamas verdes, BATE no chão e uma fenda viva corre pela terra até o alvo (de onde saem as mãos).
    necromantico: (k) => ({
        passos: [aura(k, k.cor, 0.02, 0.55, 0.35), sobem(k, () => chama(k.cor, 0.8), { quantas: 7, de: 0.02, ate: 0.45, tamanho: 0.26 }), circuloNoChao(k, "runas", k.cor, 0.28, 0.95), peloChao(k, "fenda", 0.34, 0.95)],
        corpo: somar(estica(0.02, 0.32, 0.14), agacha(0.3, 0.62, 0.14)),
        vezes: 1.45,
    }),
    "dreno-de-vida": (k) => ({ passos: [fiosDeVida(k, k.cor, 0.05, 0.9), aura(k, k.cor, 0.35, 1, 0.45)], corpo: enche(0.35, 1, 0.08), vezes: 1.6 }),
    maldicao: (k) => {
        const o = olho(k.cor);
        return {
            passos: [
                circuloNoChao(k, "runas", k.cor, 0, 0.9),
                sombra(k, 0x14001f, 0.1, 0.85, 0.4),
                sobem(k, () => nuvem(0x2a0a3a, 0.7), { quantas: 8, de: 0.1, ate: 0.85, tamanho: 0.3, altura: 1.4 }),
                acima(k, o, { de: 0.08, ate: 0.85, tamanho: 0.55, altura: 1.6 }, (u) => (o.scale.y *= freiando(entre(u, 0.15, 0.4)))),
            ],
            corpo: agacha(0.05, 0.85, 0.06),
            vezes: 1.4,
        };
    },
    demoniaco: (k) => ({
        passos: [circuloNoChao(k, "selo", k.cor, 0, 0.9), sombra(k, 0x2a0000, 0.1, 0.85, 0.3), sobem(k, (i) => chama(i % 2 ? k.cor : 0xff7a1a, 0.85), { quantas: 12, de: 0.1, ate: 0.85, tamanho: 0.3, altura: 1.6, largura: 1.1 })],
        corpo: enche(0.1, 0.8, 0.06),
        vezes: 1.4,
    }),
    escuridao: (k) => ({ passos: [sombra(k, 0x14001f, 0.02, 0.85, 0.55), peloChao(k, "sombra", 0.15, 1)], corpo: agacha(0.05, 0.8, 0.05), vezes: 1.4 }),
};

// ---------------------------------------------------------------------
// OS GESTOS DE CURA
// ---------------------------------------------------------------------

const GESTOS_DE_CURA: Record<string, Gesto> = {
    // ---- luz e céu
    luz: (k) => {
        const halo = new Graphics().ellipse(0, 0, 1, 0.32).stroke({ width: 0.16, color: k.cor });
        halo.blendMode = "add";
        return { passos: [acima(k, halo, { de: 0.03, ate: 0.9, tamanho: 0.6, altura: 1.25 }), aura(k, k.cor, 0.15, 0.9, 0.45), saem(k, () => estrela(4, 0.3, 0xffffff), { quantas: 5, de: 0.3, ate: 0.95, tamanho: 0.18, abre: 0.5 })], corpo: estica(0.05, 0.8, 0.08), vezes: 1.35 };
    },
    solar: (k) => {
        const s = sol(k.cor);
        return { passos: [acima(k, s, { de: 0.0, ate: 0.85, tamanho: 0.55, altura: 1.1, sobe: 0.6 }, (_, t) => (s.rotation = t * 2)), aura(k, k.cor, 0.2, 0.9, 0.4)], corpo: estica(0.05, 0.75, 0.1), vezes: 1.35 };
    },
    lunar: (k) => ({ passos: [acima(k, lua(k.cor), { de: 0.0, ate: 0.85, tamanho: 0.55, altura: 1.5 }), aura(k, k.cor, 0.2, 0.9, 0.35), saem(k, () => estrela(4, 0.3, 0xe8f0ff), { quantas: 4, de: 0.35, ate: 0.95, tamanho: 0.18, abre: 0.6 })], corpo: estica(0.05, 0.75, 0.08), vezes: 1.35 }),
    estelar: (k) => {
        const ceu = new Container();
        for (let i = 0; i < 6; i++) {
            const e = estrela(4, 0.3, i % 2 === 0 ? 0xffffff : k.cor);
            e.position.set(Math.cos(i * 1.05) * 0.9, Math.sin(i * 1.05) * 0.4);
            e.scale.set(0.25);
            e.blendMode = "add";
            ceu.addChild(e);
        }
        const cadente = estrela(4, 0.3, 0xffffff);
        cadente.blendMode = "add";
        return { passos: [acima(k, ceu, { de: 0.0, ate: 0.6, tamanho: 1.0, altura: 1.6 }, (_, t) => (ceu.rotation = Math.sin(t * 4) * 0.1)), projetil(k, cadente, { de: 0.45, chega: 0.8, tamanho: 0.32, gira: 8, desde: 1.4, altura: 0.6 })], corpo: estica(0.05, 0.55, 0.08), vezes: 1.4 };
    },
    cosmica: (k) => {
        const { galaxia: gal, giro } = galaxia(k.cor);
        return { passos: [oferece(k, gal, { de: 0.02, ate: 0.95, tamanho: 0.9, ateOnde: 1.6 }, (t) => (giro.rotation = t * 5)), saem(k, () => estrela(4, 0.3, 0xffffff), { quantas: 5, de: 0.4, ate: 0.95, tamanho: 0.18, abre: 0.4 })], corpo: enche(0, 0.8, 0.05), vezes: 1.4 };
    },
    // ---- fé e espírito
    religiosa: (k) => {
        // (pedido do dono: o token JUNTA AS MÃOS; são as mesmas mãos da cura religiosa do alvo)
        const maos = maosEmOracao();
        const brilho = new Graphics().circle(0, 0, 1).fill({ color: k.cor, alpha: 0.45 });
        brilho.blendMode = "add";
        const juntas = new Container();
        juntas.addChild(brilho, maos);
        k.fx.addChild(juntas);
        const reza: Passo = (t) => {
            const u = entre(t, 0.05, 0.95);
            const junta = freiando(entre(u, 0, 0.3));
            juntas.position.set(0, k.raio * (0.5 - 0.12 * junta));
            juntas.scale.set(k.raio * 0.8 * junta);
            brilho.scale.set(0.9 + 0.15 * Math.sin(t * 12));
            juntas.alpha = u <= 0 || u >= 1 ? 0 : 1 - entre(u, 0.8, 1);
        };
        return {
            passos: [aura(k, k.cor, 0.1, 0.95, 0.35), reza, saem(k, () => estrela(4, 0.3, 0xfff0c0), { quantas: 5, de: 0.35, ate: 0.95, tamanho: 0.18, abre: 0.5, sobe: 0.4 })],
            corpo: (t) => ({ sy: 1 - 0.04 * piscada(entre(t, 0.05, 0.9)), dy: k.raio * 0.04 * piscada(entre(t, 0.05, 0.9)) }), // (abaixa a cabeça, rezando)
            vezes: 1.5,
        };
    },
    espiritual: (k) => ({ passos: [aura(k, k.cor, 0.05, 0.6, 0.3), saem(k, () => fantasma(0xffffff, 0.8), { quantas: 4, de: 0.1, ate: 0.9, tamanho: 0.75, abre: 0.7, sobe: 0.6, apontar: true })], corpo: (t) => ({ dy: -k.raio * 0.12 * piscada(entre(t, 0.05, 0.9)) }), vezes: 1.4 }),
    chakra: (k) => {
        const cores = [0xff3b3b, 0xff8a1a, 0xffe03a, 0x5fd35f, 0x3a9bff, 0x4b3bff, 0xb06bff];
        const pontos = cores.map((c) => {
            const g = new Graphics().circle(0, 0, 1).fill({ color: c, alpha: 0.4 }).circle(0, 0, 0.55).fill(misturar(c, 0xffffff, 0.4));
            g.blendMode = "add";
            k.fx.addChild(g);
            return g;
        });
        const acende: Passo = (t) =>
            pontos.forEach((g, i) => {
                const u = entre(t, 0.05 + i * 0.07, 0.15 + i * 0.07);
                g.position.set(0, k.raio * (0.75 - (i / 6) * 1.5));
                g.scale.set(k.raio * 0.15 * u * (1 + 0.15 * Math.sin(t * 20 + i)));
                g.alpha = 1 - entre(t, 0.85, 1);
            });
        const aureola = new Graphics().ellipse(0, 0, 1, 0.3).stroke({ width: 0.14, color: 0xb06bff });
        aureola.blendMode = "add";
        return { passos: [acende, acima(k, aureola, { de: 0.55, ate: 1, tamanho: 0.65, altura: 1.25 })], corpo: estica(0.05, 0.9, 0.06), vezes: 1.5 };
    },
    // ---- natureza e elementos
    planta: (k) => {
        const g = new Graphics();
        k.fx.addChild(g);
        const trepa: Passo = (t) => {
            g.clear();
            const cresce = freiando(entre(t, 0.02, 0.45));
            const apaga = 1 - entre(t, 0.8, 1);
            for (const lado of [-1, 1]) {
                const pontos: number[] = [];
                for (let i = 0; i <= 12; i++) {
                    const s = (i / 12) * cresce;
                    const a = PI / 2 + lado * PI * 0.55 * s;
                    pontos.push(Math.cos(a) * k.raio * (1.05 + 0.05 * Math.sin(s * 14)), Math.sin(a) * k.raio * 1.05);
                }
                g.poly(pontos, false).stroke({ width: k.raio * 0.08, color: 0x2a6a1a, alpha: apaga, cap: "round" }).poly(pontos, false).stroke({ width: k.raio * 0.04, color: k.cor, alpha: apaga, cap: "round" });
            }
        };
        return { passos: [trepa, saem(k, () => folha(k.cor), { quantas: 5, de: 0.35, ate: 0.95, tamanho: 0.24, abre: 0.5, gira: 4 })], corpo: estica(0.1, 0.8, 0.06), vezes: 1.4 };
    },
    flores: (k) => {
        const cores = [k.cor, 0xffffff, 0xffd166];
        const brotam = [-0.6, 0, 0.6].map((x, i): Passo => {
            const f = flor(cores[i]);
            k.fx.addChild(f);
            return (t) => {
                const u = freiando(entre(t, 0.05 + i * 0.06, 0.3 + i * 0.06));
                f.position.set(x * k.raio, k.raio * 0.85);
                f.scale.set(k.raio * 0.3 * u);
                f.rotation = u * 1.5;
                f.alpha = 1 - entre(t, 0.8, 1);
            };
        });
        return { passos: [...brotam, saem(k, (i) => new Graphics().ellipse(0, 0, 1, 0.55).fill(cores[i % 3]), { quantas: 8, de: 0.3, ate: 0.95, tamanho: 0.14, abre: 0.6, gira: 6 })], corpo: enche(0.05, 0.8, 0.04), vezes: 1.4 };
    },
    terra: (k) => ({
        // (2ª versão, pedido do dono: o token PISA FORTE, o chão quebra no pé dele e uma FENDA viva corre pela terra até o alvo, que é erguido pelo monte de terra)
        passos: [chaoQuebrado(k, 0.24, 0.95), peloChao(k, "fenda", 0.28, 0.95)],
        corpo: somar(pulo(k, 0.02, 0.24, 0.4), agacha(0.24, 0.6, 0.05)),
        vezes: 1.45,
    }),
    primal: (k) => ({ passos: [circuloNoChao(k, "ambar", k.cor, 0, 0.9), sobem(k, () => chama(0x7fe05a, 0.85), { quantas: 10, de: 0.15, ate: 0.85, tamanho: 0.3 })], corpo: enche(0.1, 0.85, 0.1), vezes: 1.4 }),
    agua: (k) => ({ passos: [espiral(k, () => orbe(k.cor), { quantas: 6, de: 0.05, ate: 0.65, tamanho: 0.18, voltas: 1.5 })], corpo: (t) => ({ giro: 0.1 * Math.sin(t * PI * 4) * piscada(t) }), vezes: 1.4 }),
    fogo: (k) => ({ passos: [sobem(k, () => chama(0xffc060, 0.85), { quantas: 8, de: 0.02, ate: 0.6, tamanho: 0.32, largura: 0.7 }), projetil(k, orbe(0xffa03a), { aparece: 0.15, de: 0.45, chega: 0.8, tamanho: 0.28, altura: 0.4, desde: 1.2 })], corpo: enche(0.05, 0.6, 0.06), vezes: 1.4 }),
    folego: (k) => ({ passos: [ventos(k, k.cor, 0.25, 0.9, 3)], corpo: (t) => ({ sx: 1 + 0.12 * piscada(entre(t, 0.02, 0.3)), sy: 1 + 0.05 * piscada(entre(t, 0.02, 0.3)) }), vezes: 1.3 }), // (enche as bochechas e SOPRA a brisa)
    // ---- mágica
    energia: (k) => ({ passos: [espiral(k, () => orbe(k.cor), { quantas: 4, de: 0.1, ate: 0.7, tamanho: 0.25, voltas: 1 })], corpo: enche(0.02, 0.4, 0.06), vezes: 1.3 }),
    arcana: (k) => anelMagico(k, "cura"),
    glifo: (k) => {
        const g = new Graphics();
        g.blendMode = "add";
        k.fx.addChild(g);
        const circulo: number[][] = [];
        for (let i = 0; i <= 24; i++) circulo.push([Math.cos((i / 24) * PI * 2) * 0.9, Math.sin((i / 24) * PI * 2) * 0.9]);
        const estrelaDoGlifo = [0, 2, 4, 1, 3, 0].map((i) => [Math.cos(-PI / 2 + (i * 2 * PI) / 5) * 0.8, Math.sin(-PI / 2 + (i * 2 * PI) / 5) * 0.8]);
        const [cx, cy] = k.frente(1.25);
        const desenha: Passo = (t) => {
            g.clear();
            const u = entre(t, 0.05, 0.5);
            const apaga = 1 - entre(t, 0.75, 0.95);
            if (u <= 0 || apaga <= 0) return;
            const s = k.raio * 0.5 * (1 + 0.08 * piscada(entre(t, 0.5, 0.7)));
            const ponto = (p: number[]): number[] => [cx + p[0] * s, cy + p[1] * s];
            const ate1 = Math.round(circulo.length * Math.min(1, u * 2));
            if (ate1 > 1) g.poly(circulo.slice(0, ate1).flatMap(ponto), false).stroke({ width: 3, color: k.cor, alpha: apaga });
            const ate2 = Math.round(estrelaDoGlifo.length * Math.max(0, u * 2 - 1));
            if (ate2 > 1) g.poly(estrelaDoGlifo.slice(0, ate2).flatMap(ponto), false).stroke({ width: 2.5, color: 0xffffff, alpha: apaga });
        };
        return { passos: [desenha, saem(k, () => estrela(4, 0.3, k.clara), { quantas: 5, de: 0.55, ate: 1, tamanho: 0.18, abre: 0.3 })], corpo: enche(0.05, 0.6, 0.05), vezes: 1.4 };
    },
    alquimia: (k) => {
        const tri: number[] = [];
        for (let i = 0; i < 3; i++) tri.push(Math.cos(-PI / 2 + (i * 2 * PI) / 3) * 0.82, Math.sin(-PI / 2 + (i * 2 * PI) / 3) * 0.82);
        const circulo = new Graphics().circle(0, 0, 1).stroke({ width: 0.07, color: k.cor }).poly(tri).stroke({ width: 0.06, color: 0xffffff }).circle(0, 0, 0.35).stroke({ width: 0.05, color: k.cor });
        circulo.blendMode = "add";
        return { passos: [oferece(k, circulo, { de: 0.02, ate: 0.85, tamanho: 0.6, ateOnde: 1.55, sobe: 0 }, (t) => (circulo.rotation = t * 3)), saem(k, () => estrela(4, 0.3, k.cor), { quantas: 6, de: 0.35, ate: 0.95, tamanho: 0.18, abre: 0.4 })], corpo: enche(0.05, 0.7, 0.05), vezes: 1.4 };
    },
    temporal: (k) => {
        const { relogio: r, ponteiros } = relogio(k.cor);
        return {
            passos: [
                acima(k, r, { de: 0.03, ate: 0.9, tamanho: 0.62, altura: 1.75 }, (u) => {
                    ponteiros[0].rotation = -u * PI * 4; // (ao contrário: o tempo volta)
                    ponteiros[1].rotation = -u * PI * 16;
                }),
                aura(k, k.cor, 0.3, 0.95, 0.3),
            ],
            vezes: 1.4,
        };
    },
    musica: (k) => ({ passos: [saem(k, (i) => notaMusical([k.cor, 0xff6bd5, 0xffd34a, 0x8f7bff][i % 4]), { quantas: 8, de: 0.05, ate: 0.95, tamanho: 0.55, abre: 0.7, sobe: 0.5 })], corpo: danca(k, 0, 0.95), vezes: 1.6 }),
    // ---- cuidados
    // MEDICINA (2ª versão, pedido do dono): PUXA de si um rolo de esparadrapo e um serrote; o serrote serra no ar e o esparadrapo desenrola até o alvo.
    medicina: (k) => ({ passos: [ferramentasDeMedico(k, 0.04, 0.95)], corpo: somar(enche(0.02, 0.26, 0.1), avanco(k, 0.5, 0.08)), vezes: 1.6 }),

    pocao: (k) => ({ passos: [projetil(k, frasco(k.cor), { aparece: 0.05, de: 0.3, chega: 0.65, altura: 0.9, gira: 8, tamanho: 0.65, desde: 1.3 })], corpo: somar(agacha(0.05, 0.3, 0.06), coice(k, 0.3, 0.06)), vezes: 1.3 }),
    culinaria: (k) => {
        // (pedido do dono: o token OFERECE o mesmo prato da cura de culinária)
        const { tigela, fumegar } = tigelaDeComida(k.cor);
        return { passos: [oferece(k, tigela, { de: 0.05, ate: 0.95, tamanho: 0.7, ateOnde: 1.65, sobe: 0.2 }, fumegar)], corpo: avanco(k, 0.35, 0.12), vezes: 1.5 };
    },
    descanso: (k) => ({ passos: [saem(k, () => letraZ(k.cor), { quantas: 3, de: 0.1, ate: 0.95, tamanho: 0.5, abre: 0.3, sobe: 0.7 })], corpo: (t) => ({ sx: 1 + 0.05 * Math.sin(t * PI * 3), sy: 1 + 0.05 * Math.sin(t * PI * 3), giro: 0.08 * piscada(t) }), vezes: 1.6 }),
    "energia-vital": (k) => {
        const c = coracao(k.cor);
        const bate = (t: number): number => Math.max(piscada(entre(t, 0.12, 0.24)), piscada(entre(t, 0.3, 0.42)));
        return {
            passos: [
                projetil(k, c, { aparece: 0.02, de: 0.5, chega: 0.85, tamanho: 0.4, desde: 1.2 }),
                (t) => {
                    if (t < 0.5) c.scale.set(k.raio * 0.4 * (1 + 0.25 * bate(t)) * freiando(entre(t, 0.02, 0.12)));
                },
            ],
            corpo: (t) => ({ sx: 1 + 0.06 * bate(t), sy: 1 + 0.06 * bate(t) }), // (o coração e o token batem juntos, duas vezes)
            vezes: 1.4,
        };
    },
    // ---- sombria
    demoniaco: (k) => ({ passos: [circuloNoChao(k, "selo", k.cor, 0, 0.9), sobem(k, (i) => chama(i % 2 ? k.cor : 0xff5a3a, 0.85), { quantas: 12, de: 0.1, ate: 0.85, tamanho: 0.3, altura: 1.6, largura: 1.1 })], corpo: enche(0.1, 0.8, 0.06), vezes: 1.4 }),
    necromantica: (k) => {
        const { cranio, olhos } = cranioComChifres(k.cor);
        return {
            passos: [
                sobem(k, () => chama(k.cor, 0.75), { quantas: 8, de: 0.05, ate: 0.8, tamanho: 0.28 }),
                acima(k, cranio, { de: 0.05, ate: 0.9, tamanho: 0.65, altura: 1.75 }, (_, t) => (olhos.alpha = 0.6 + 0.4 * Math.sin(t * 30))),
                espiral(k, () => orbe(k.cor), { quantas: 3, de: 0.45, ate: 0.95, tamanho: 0.18, voltas: 1 }),
            ],
            corpo: enche(0.05, 0.85, 0.05),
            vezes: 1.5,
        };
    },
    // BEIJO e INFERNAL (8ª leva): manda um beijo (os lábios voam até o alvo); chamas do inferno sobem em volta e uma brasa vai até o alvo.
    beijo: (k) => ({
        passos: [beijoSoprado(k, 0xff4f8a, 0.05, 0.28), aura(k, k.cor, 0.05, 0.6, 0.25), projetil(k, labios(0xff4f8a), { de: 0.3, chega: 0.62, tamanho: 0.32, altura: 0.3, desde: 1.0 })], // (sem corações: pedido do dono)
        corpo: somar(estica(0.02, 0.3, 0.06), avanco(k, 0.3, 0.06)),
        vezes: 1.35,
    }),
    infernal: (k) => ({
        passos: [circuloNoChao(k, "selo", k.cor, 0, 0.9), sobem(k, (i) => chama(i % 2 ? k.cor : 0x9a1008, 0.85), { quantas: 8, de: 0.03, ate: 0.55, tamanho: 0.28 }), projetil(k, orbe(0xff8a2a), { aparece: 0.25, de: 0.45, chega: 0.8, tamanho: 0.26, altura: 0.3 })],
        corpo: enche(0.03, 0.6, 0.07),
        vezes: 1.4,
    }),
    // SANGUÍNEA (2ª versão, pedido do dono: "a animação do dreno saia do caster"): os fios de vida do dreno, mas SAINDO dele até o alvo; ele pulsa e murcha um pouco (dá do próprio sangue).
    sanguinea: (k) => ({
        passos: [circuloNoChao(k, "sangue", k.cor, 0, 0.9), aura(k, k.cor, 0.02, 0.45, 0.35), fiosDeVida(k, k.cor, 0.1, 0.92, "saem", 0xff9aa8)],
        corpo: somar(enche(0.02, 0.22, 0.08), agacha(0.25, 0.95, 0.05)),
        vezes: 1.5,
    }),
};

/** A CURA COMUM (sem tipo): o token brilha em verde, cruzinhas sobem dele e uma bola de luz verde vai para o alvo. */
const curaComum: Gesto = (k) => ({
    passos: [aura(k, k.cor, 0.05, 0.8, 0.35), sobem(k, () => cruz(0xffffff), { quantas: 5, de: 0.05, ate: 0.7, tamanho: 0.08 }), projetil(k, orbe(k.cor), { aparece: 0.2, de: 0.45, chega: 0.8, tamanho: 0.2 })],
    corpo: enche(0.05, 0.5, 0.06),
    vezes: 1.2,
});
/** O DANO COMUM (sem tipo): o golpe com o corte diagonal, o mesmo corte do dano comum no alvo. */
const danoComum: Gesto = golpeDeCorte([-PI / 4]);

/** A animação de quem LANÇA um dano ou uma cura do TIPO dado (null = comum) em outro token, na direção `angulo` (radianos, do lançador até o alvo). */
export function criarEfeitoDeLancamento(efeito: "dano" | "cura", tipoPedido: string | null | undefined, raio: number, angulo: number): EfeitoDeVida {
    const tipo = tipoPedido;
    const lista = efeito === "dano" ? TIPOS_DE_DANO : TIPOS_DE_CURA;
    const padrao = efeito === "dano" ? COR_DANO : COR_CURA;
    const gestos = efeito === "dano" ? GESTOS_DE_DANO : GESTOS_DE_CURA;
    const gesto = (tipo ? gestos[tipo] : undefined) ?? (efeito === "dano" ? danoComum : curaComum);
    return montar(raio, angulo, tipo ? cor(lista, tipo, padrao) : padrao, gesto);
}
