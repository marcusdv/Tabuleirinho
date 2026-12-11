// =====================================================================
// A BASE DAS ANIMAÇÕES DE VIDA (dano e cura no token): o formato de uma animação (`EfeitoDeVida`), como ela mexe no token (`aplicarDeformacao`) e as peças
// que todas usam (contas de tempo, vinheta, disco, tremor, estrela...). Separado em 11/12/2026, quando os tipos passaram de 70: as animações ficam em
// animacoesDeVida.ts (as primeiras) e animacoesDeVidaMais.ts (as da 3ª leva), e as duas importam daqui.
// =====================================================================

import { Container, Graphics } from "pixi.js";
import { AMPLITUDE_VIBRACAO_DANO, ANEIS_DA_BORDA_DANO, CORTES_DO_ALEATORIO, PROFUNDIDADE_BORDA_DANO, VIBRACOES_DANO } from "../config";

/**
 * Troca um tipo que SORTEIA por um tipo de verdade (11/12/2026, pedido do dono): o "corte-aleatorio" vira um dos CORTES_DO_ALEATORIO. Quem anima um golpe (tokens.ts, a
 * página Tags) sorteia UMA vez e passa o resultado às duas animações, para quem lança e o alvo fazerem o mesmo corte; as fábricas também chamam, por garantia.
 */
export function sortearTipo(tipo: string | null | undefined): string | null | undefined {
    if (tipo !== "corte-aleatorio") return tipo;
    return CORTES_DO_ALEATORIO[Math.floor(Math.random() * CORTES_DO_ALEATORIO.length)] ?? "corte-diagonal";
}

/** Como o TOKEN se deforma num instante: escala na largura (`sx`) e na altura (`sy`), 1 = normal, e um giro em radianos. O pé do token fica parado no chão. */
export interface Deformacao {
    sx: number;
    sy: number;
    giro: number;
    /** Quanto o desenho do token ANDA, em pixels (opcional; 11/12/2026: o avanço do golpe e o coice do disparo na animação de quem LANÇA). */
    dx?: number;
    dy?: number;
}

export interface EfeitoDeVida {
    /** O desenho (vai como filho da raiz do token, que tem a origem no centro), POR CIMA do token. */
    fx: Container;
    /** Um desenho POR BAIXO do token (opcional): o que passa "por trás" dele, como as voltas de trás das raízes (só aparece fora do contorno do token). */
    atras?: Container;
    /** Quanto tempo dura, em ms. */
    duracao: number;
    /** Atualiza o desenho para o instante `t` (0 a 1). */
    passo(t: number): void;
    /** O TREMOR do token no instante `t`: quantos pixels o desenho do token anda para o lado (0 = parado). */
    vibracao(t: number): number;
    /** A DEFORMAÇÃO do token no instante `t` (só algumas animações têm). Quem anima aplica com `aplicarDeformacao`. */
    deformacao?(t: number): Deformacao;
}

/**
 * Aplica a DEFORMAÇÃO e o TREMOR na raiz do token (tokens.ts e a página Tags fazem igual). `escalaBase` é a escala de antes (o destaque da vez aumenta o token);
 * `raio` é o do token. O PÉ do token fica no lugar: com a escala `s` na altura, o ponto de apoio (pivot) desce `raio·(1 − 1/s)`, e o pé não sai do chão.
 * Com `t` = 1 (o fim), tudo volta ao normal.
 */
export function aplicarDeformacao(raiz: Container, efeito: EfeitoDeVida, t: number, escalaBase: number, raio: number): void {
    const d = t < 1 && efeito.deformacao ? efeito.deformacao(t) : { sx: 1, sy: 1, giro: 0 };
    raiz.scale.set(escalaBase * d.sx, escalaBase * d.sy);
    raiz.rotation = d.giro;
    // (o `pivot` anda ao CONTRÁRIO do desenho: para o token ir `dx` para a direita, o ponto de apoio vai `dx` para a esquerda, dividido pela escala)
    raiz.pivot.set(t >= 1 ? 0 : efeito.vibracao(t) - (d.dx ?? 0) / escalaBase, raio * (1 - 1 / d.sy) - (t >= 1 ? 0 : (d.dy ?? 0) / escalaBase));
}

export const cor = (lista: readonly { id: string; cor: number }[], id: string, padrao: number): number => lista.find((x) => x.id === id)?.cor ?? padrao;
export const entre = (x: number, a: number, b: number): number => Math.max(0, Math.min(1, (x - a) / (b - a))); // (0 antes de `a`, 1 depois de `b`)
export const piscada = (u: number): number => Math.sin(Math.PI * Math.max(0, Math.min(1, u))); // sobe e desce uma vez
export const freiando = (u: number): number => 1 - Math.pow(1 - u, 3); // anda rápido e freia no fim
export const sorteio = (a: number, b: number): number => a + Math.random() * (b - a);
/** Mistura duas cores (0 = a primeira, 1 = a segunda). */
export function misturar(a: number, b: number, u: number): number {
    const canal = (deslocamento: number): number => Math.round(((a >> deslocamento) & 255) * (1 - u) + ((b >> deslocamento) & 255) * u);
    return (canal(16) << 16) | (canal(8) << 8) | canal(0);
}

/** A VINHETA: anéis finos encostados na borda por dentro, cada um mais fraco que o de fora (o meio do token fica limpo). */
export function vinheta(raio: number, corDaBorda: number, profundidade = PROFUNDIDADE_BORDA_DANO): Graphics {
    const g = new Graphics();
    const passo = (raio * profundidade) / ANEIS_DA_BORDA_DANO;
    for (let i = 0; i < ANEIS_DA_BORDA_DANO; i++) {
        g.circle(0, 0, raio - passo * (i + 0.5)).stroke({ width: passo + 0.5, color: corDaBorda, alpha: Math.pow(1 - i / ANEIS_DA_BORDA_DANO, 1.5) }); // (+0.5: sem frestas)
    }
    return g;
}

/** Um círculo do tamanho do token (para TINGIR o token inteiro de uma cor), começando invisível. */
export function disco(raio: number, corDoDisco: number): Graphics {
    const g = new Graphics().circle(0, 0, raio).fill(corDoDisco);
    g.alpha = 0;
    return g;
}

/** O tremor de sempre: idas e voltas que diminuem até parar; começa em `inicio` (0 a 1) e tem `forca` vezes a amplitude padrão. */
export function tremor(raio: number, inicio = 0, forca = 1): (t: number) => number {
    return (t) => {
        if (t < inicio || t >= 1) return 0;
        const u = (t - inicio) / (1 - inicio);
        return raio * AMPLITUDE_VIBRACAO_DANO * forca * Math.sin(2 * Math.PI * VIBRACOES_DANO * u) * (1 - u);
    };
}
export const parado = (): number => 0;

/** Uma ESTRELA de `pontas` pontas (raio de fora 1, de dentro `dentro`): o tamanho vem da escala. */
export function estrela(pontas: number, dentro: number, corDaEstrela: number): Graphics {
    const pontos: number[] = [];
    for (let i = 0; i < pontas * 2; i++) {
        const a = (i / (pontas * 2)) * Math.PI * 2 - Math.PI / 2;
        const r = i % 2 === 0 ? 1 : dentro;
        pontos.push(Math.cos(a) * r, Math.sin(a) * r);
    }
    return new Graphics().poly(pontos).fill(corDaEstrela);
}

/** Uma NOTA MUSICAL (a cabeça, a haste e a bandeirinha), com 1 de altura: o tamanho vem da escala. */
export function notaMusical(corDaNota: number): Graphics {
    return new Graphics()
        .ellipse(0, 0, 0.3, 0.22)
        .fill(corDaNota)
        .rect(0.22, -1, 0.08, 1)
        .fill(corDaNota)
        .poly([0.3, -1, 0.62, -0.66, 0.56, -0.54, 0.3, -0.76])
        .fill(corDaNota);
}

/** Uma LÂMINA de corte, deitada no eixo x, de 0 a `c`, afinando nas pontas (aura colorida por baixo, miolo branco). */
export function lamina(c: number, w: number, aura: number): Graphics {
    const pontos = (l: number): number[] => [0, 0, c * 0.35, -l, c * 0.7, -l * 0.8, c, 0, c * 0.7, l * 0.35, c * 0.35, l * 0.45];
    return new Graphics().poly(pontos(w * 2.2)).fill({ color: aura, alpha: 0.55 }).poly(pontos(w)).fill(0xffffff);
}
