// =====================================================================
// AS PAREDES, AS COLUNAS E A ÁREA VISÍVEL NO TABULEIRO (só do MESTRE; sistema de visão, etapas 3 e 4, 07/12/2026). Desenha por cima do mapa as paredes (linhas), as
// colunas (círculos e quadrados) e a área visível (uma mancha translúcida) do mapa em que o mestre está, e tem as ferramentas do painel Visão:
//   - "area-pintar" e "area-apagar": o pincel da área visível, como o do fog: LIVRE (onde o mouse estiver), POR CASA (casas inteiras) ou ARRASTAR (uma caixa do
//     ponto em que apertou ao ponto em que soltou), em CÍRCULO ou QUADRADO.
//   - "parede": cada CLIQUE acrescenta um ponto e liga ao anterior (uma linha de paredes); clicar de novo no último ponto, ou apertar Esc, termina a linha. ARRASTAR
//     (apertar, andar e soltar) faz UMA parede, do ponto em que apertou ao ponto em que soltou. No encaixe "Grade", as pontas vão para a grade (a cada 1/4 de casa); o padrão é "Livre".
//     No jeito "CURVA" (10/12/2026): os cliques só juntam pontos (com a prévia da curva até o mouse); clicar de novo no último ponto (ou Esc) termina, clicar no 1º
//     FECHA a curva, e aí os pontos viram UMA curva suave em pedacinhos de 1/4 de casa (tabuleiro/curvaDeParede.ts), num pedido só. O padrão é "Reta".
//   - "porta" e "janela" (08/12/2026): desenhadas como a "parede" (mesmos cliques e arrasto), com outra cor. A PORTA fechada tapa a visão e o mestre a abre e fecha
//     pelo botão direito (menu do mapa); a JANELA tapa a visão, menos para o token na MESMA CASA que ela (a regra está em visao.ts: paredesQueBloqueiam).
//     A borda da área visível é desenhada em LINHAS (tabuleiro/contornos.ts).
//   - "coluna": cada clique põe uma COLUNA (um pilar que bloqueia a visão), redonda ou quadrada, do tamanho escolhido. No encaixe "Grade", ela fica alinhada às casas.
//   - "luz": cada clique põe um FOCO DE LUZ (fogueira, tocha na parede), com o alcance escolhido em metros: dá visão a TODOS os jogadores (etapa 2, 07/12/2026). Os focos
//     em si são desenhados (e arrastados) por tabuleiro/focosDeLuz.ts; aqui só fica a prévia do foco que vai nascer.
//   - "parede-apagar": a borracha: clicar (ou arrastar) perto de uma parede, sobre uma coluna ou no pontinho de uma luz a apaga.
// Quem guarda é o SERVIDOR (servidor/paredes.ts): as paredes e colunas só mudam na tela quando ele avisa ("paredes_definidas"); a área, como o fog, é pintada aqui na
// hora e enviada em lotes. Antes de cada mudança a ferramenta avisa (`antesDeMudar`): é o que o DESFAZER do painel usa para guardar como estava.
// =====================================================================

import { Container, Graphics, Sprite, Texture, type PointData } from "pixi.js";
import { ALFA_AREA_VISIVEL, ALFA_JANELA, ALFA_BORDA_AREA_VISIVEL, ALFA_COLUNA, ALFA_PORTA_ABERTA, COR_AREA_VISIVEL, COR_CONTORNO_PAREDE, COR_JANELA, COR_LUZ, COR_PAREDE, COR_PORTA, GRUDE_DA_PAREDE, GRUDE_NA_PONTA, METROS_POR_CASA, TAMANHO_CASA, TOLERANCIA_APAGAR_PAREDE, TOLERANCIA_DO_CONTORNO, ESCALA_SOMBRA_LISA, MAX_PIXELS_SOMBRA_LISA, MAX_PONTOS_DA_LINHA_DE_PAREDE, ALFA_BORDA_SUAVE_PAREDE, CURVA_SEM_NO } from "../config";
import { curvaSuave } from "./curvaDeParede";
import { estado } from "../estado";
import { casasDaForma, contornoDasCasas, novaMascara, pintarTraco, RAIO_MAX_FOG, RAIO_MIN_FOG, SUB_FOG, type TracoDeFog } from "../fog";
import { colunasSemAsDoPonto, luzesSemAsDoPonto, paredesSemAsDePerto, raioDoPontoDeLuz, type Coluna, type Parede, type PontoDeLuz, type TipoDeParede } from "../visao";
import type { Camera } from "./camera";
import type { FerramentaDeArrasto } from "./ferramenta";
import { contornosDaMascara } from "../contornos";
import { escalaDaSuavizacao } from "./suavizarFog";

export type ModoDaVisao = "area-pintar" | "area-apagar" | "parede" | "porta" | "janela" | "coluna" | "luz" | "parede-apagar";
/** As ferramentas que desenham LINHAS (parede, porta, janela: o mesmo jeito de clicar e arrastar). */
const ehLinha = (m: ModoDaVisao | null): m is "parede" | "porta" | "janela" => m === "parede" || m === "porta" || m === "janela";
/** Como o pincel da área anda: "livre" (onde o mouse estiver), "casa" (casas inteiras da grade) ou "area" (arrastar uma caixa). */
export type AlinhamentoDaArea = "livre" | "casa" | "area";
export type FormaDaVisao = "circulo" | "quadrado";

const MS_ENTRE_LOTES = 80; // as pinceladas da área vão ao servidor em lotes (como as do fog)
const MOVER_PARA_ARRASTAR = 0.3; // (em casas) andar mais que isto entre apertar e soltar vira "arrastar uma parede"; menos é um clique
const MESMO_PONTO = 0.15; // (em casas) clicar tão perto do último ponto termina a linha de paredes
const COR_APAGAR = 0xff7a45; // (o anel da borracha e do "apagar área")

export interface OpcoesParedes {
    /** Uma linha de pontos virou paredes (cada par seguido): o main.ts manda ao servidor (ou, no modo local, guarda aqui mesmo). `tipo`: porta ou janela (sem = parede). */
    aoCriarParedes(pontos: { x: number; y: number }[], tipo?: TipoDeParede): void;
    /** Uma coluna nova (já com o encaixe aplicado). */
    aoCriarColuna(coluna: Coluna): void;
    /** Um foco de luz novo (o ponto e o alcance). */
    aoCriarLuz(luz: PontoDeLuz): void;
    /** A borracha passou neste ponto (em casas): apaga as paredes perto e as colunas embaixo. */
    aoApagarEm(x: number, y: number): void;
    /** Um lote de pinceladas da área visível (já pintado aqui). */
    aoPintarArea(tracos: TracoDeFog[]): void;
    /** Vai mudar algo (uma vez por gesto): o main.ts guarda uma cópia para o DESFAZER. */
    antesDeMudar(): void;
}

export interface ParedesDoTabuleiro extends FerramentaDeArrasto {
    /** Redesenha tudo a partir de `estado.paredesDoMapa`. */
    atualizar(): void;
    /** O ZOOM mudou: refaz só as LINHAS (paredes, portas, a borda da área), que têm a mesma grossura na tela em qualquer zoom. */
    redesenharLinhas(): void;
    /** Pinceladas da área que vieram do servidor (de outro mestre). */
    aplicarTracosDaArea(tracos: readonly TracoDeFog[]): void;
    /** Escolhe a ferramenta (null = nenhuma). */
    definirModo(modo: ModoDaVisao | null): void;
    /** Mostra ou esconde as paredes, as colunas e a área (o painel Visão aberto mostra). */
    definirVisivel(visivel: boolean): void;
    /** O pincel da área: a metade do lado (em casas), o formato e o jeito de pintar. */
    definirPincelDaArea(raio: number, forma: FormaDaVisao, alinhamento: AlinhamentoDaArea): void;
    /** A coluna que o próximo clique põe: a metade do lado (em casas) e o formato. */
    definirColuna(raio: number, forma: FormaDaVisao): void;
    /** O alcance (em metros) da próxima luz do mapa. */
    definirLuz(metros: number): void;
    /** O encaixe das paredes e colunas: true = "Grade" (pontas e colunas alinhadas à grade); false = "Livre". */
    definirGrudar(grudar: boolean): void;
    /** O jeito da LINHA (parede, porta, janela): true = "Curva" (os cliques viram uma curva suave ao terminar); false = "Reta" (cada clique, uma parede reta). */
    definirCurva(curva: boolean): void;
    /** Esc: termina a linha de paredes em andamento. Devolve true se havia uma. */
    terminarLinha(): boolean;
}

type Ponto = { x: number; y: number };

export function criarParedes(camera: Camera, opcoes: OpcoesParedes): ParedesDoTabuleiro {
    const camada = new Container();
    camada.visible = false;
    camera.mundo.addChild(camada); // (criada depois do fog: fica POR CIMA dele)
    const imagemDaArea = new Sprite();
    camada.addChild(imagemDaArea);
    const bordaDaArea = new Graphics(); // a BORDA da área visível, em linhas (08/12/2026)
    camada.addChild(bordaDaArea);
    let lacosDaArea: number[][] = []; // os laços da beira da área (em pontinhos), guardados para redesenhar a borda no zoom sem refazer a conta
    let ladoDaArea = { w: 0, h: 0 }; // (o tamanho da área em pontinhos, quando os laços foram feitos)
    const linhas = new Graphics(); // as paredes e as colunas
    camada.addChild(linhas);
    const previa = new Graphics(); // a parede que está sendo desenhada, a coluna que vai nascer, o contorno do pincel
    camada.addChild(previa);
    // As PORTAS ficam numa camada própria, SEMPRE à vista do mestre (mesmo com o painel Visão fechado): no jogo, ele as abre e fecha pelo botão direito (08/12/2026).
    // (Os jogadores nunca recebem as paredes: para eles, nada é desenhado aqui.)
    const portas = new Graphics();
    camera.mundo.addChild(portas);

    let canvas: HTMLCanvasElement | null = null;
    let textura: Texture | null = null;
    let modo: ModoDaVisao | null = null;
    let visivel = false;
    let grudar = false; // (começa LIVRE; "Grade" é a opção, pedido do dono, 07/12/2026)
    // o pincel da área
    let raio = 0.5;
    let forma: FormaDaVisao = "circulo";
    let alinhamento: AlinhamentoDaArea = "livre";
    // a coluna
    let raioDaColuna = 0.5;
    let formaDaColuna: FormaDaVisao = "circulo";
    // a luz do mapa
    let metrosDaLuz = 12;

    let arrastando = false;
    let inicio: Ponto | null = null; // onde o botão foi apertado (parede, coluna, caixa da área)
    let atual: Ponto | null = null; // onde o mouse está agora, durante o arrasto
    let cadeia: Ponto | null = null; // o último ponto da linha de paredes em andamento (null = nenhuma)
    let curva = false; // (o jeito "Curva", 10/12/2026: os cliques juntam pontos e, ao terminar, viram uma curva suave; ver tabuleiro/curvaDeParede.ts)
    let pontosDaCurva: Ponto[] = []; // os pontos clicados da curva em andamento (ainda não enviados)
    let ultimoPincel: Ponto | null = null;
    let ultimaCasa = "";
    let ultimoApagar: Ponto | null = null;
    let apagouNesteGesto = false; // (a borracha guarda a cópia do desfazer uma vez só por gesto, e só se for apagar algo)
    let lote: TracoDeFog[] = [];
    let temporizador: number | undefined;

    const emCasas = (ponto: PointData): Ponto => {
        const m = camera.telaParaMundo(ponto);
        return { x: m.x / TAMANHO_CASA, y: m.y / TAMANHO_CASA };
    };
    const arred = (v: number): number => Math.round(v * 100) / 100;
    /**
     * A ponta da parede. Primeiro, a PONTA de uma parede, porta ou janela que já existe, se o clique caiu a menos de `GRUDE_NA_PONTA` dela (08/12/2026: as junções
     * ficam EXATAS, sem a fresta por onde a visão vazava); senão, no encaixe "Grade", o ponto da grade (a cada 1/4 de casa) mais perto; no "Livre", o ponto como está.
     */
    const ponta = (p: Ponto): Ponto => {
        let perto: Ponto | null = null;
        let menor = GRUDE_NA_PONTA;
        for (const w of estado.paredesDoMapa.paredes) {
            for (const q of [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }]) {
                const d = Math.hypot(q.x - p.x, q.y - p.y);
                if (d < menor) {
                    menor = d;
                    perto = q;
                }
            }
        }
        if (perto) return perto;
        const passo = grudar ? GRUDE_DA_PAREDE : 0.01;
        const g = (v: number): number => arred(Math.round(Math.max(0, v) / passo) * passo);
        return { x: g(p.x), y: g(p.y) };
    };
    /** A coluna que nasce com o mouse em `p`. No encaixe "Grade", as bordas caem na grade (a cada casa; a cada meia casa nas colunas menores que uma casa). */
    const colunaEm = (p: Ponto): Coluna => {
        const encaixar = (v: number): number => {
            if (!grudar) return arred(v);
            const g = raioDaColuna * 2 < 1 ? 0.5 : 1;
            return arred(Math.round((v - raioDaColuna) / g) * g + raioDaColuna);
        };
        return { x: Math.max(0, encaixar(p.x)), y: Math.max(0, encaixar(p.y)), rx: raioDaColuna, ry: raioDaColuna, forma: formaDaColuna };
    };
    /** A luz que nasce com o mouse em `p`: no encaixe "Grade", no meio da casa. */
    const luzEm = (p: Ponto): PontoDeLuz => {
        const g = (v: number): number => (grudar ? Math.floor(v) + 0.5 : arred(v));
        return { x: Math.max(0, g(p.x)), y: Math.max(0, g(p.y)), metros: metrosDaLuz };
    };
    const distancia = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.y - b.y);
    const largura = (): number => 3 / Math.max(camera.zoom, 0.2); // (a linha tem sempre ~3 px na tela, em qualquer zoom)
    const pixel = (): number => largura() / 3; // (1 pixel da tela, em unidades do mundo: a largura da BORDA SUAVE das linhas)

    /** A ÁREA VISÍVEL como uma mancha translúcida (um pontinho por subcasa, como o fog). */
    function desenharArea(): void {
        const area = estado.paredesDoMapa.area;
        imagemDaArea.visible = !!area;
        lacosDaArea = [];
        desenharBordaDaArea();
        if (!area) return;
        const w = area.colunas * SUB_FOG;
        const h = area.linhas * SUB_FOG;
        // BORDAS RETAS E LISAS (pedido do dono, 08/12/2026): a beira da área vira LAÇOS de linhas (tabuleiro/contornos.ts: a escadinha dos pontinhos vira retas). O
        // PREENCHIMENTO é pintado com eles num canvas (ampliado, com os buracos certos: "evenodd") e a BORDA é uma linha de verdade do PixiJS, nítida em qualquer zoom.
        const lacos = (lacosDaArea = contornosDaMascara((px, py) => (area.bits[(py * w + px) >> 3] & (1 << ((py * w + px) & 7))) !== 0, w, h, TOLERANCIA_DO_CONTORNO));
        ladoDaArea = { w, h };
        const escala = Math.max(1, escalaDaSuavizacao(w, h, ESCALA_SOMBRA_LISA, MAX_PIXELS_SOMBRA_LISA));
        const W = w * escala;
        const H = h * escala;
        if (!canvas || canvas.width !== W || canvas.height !== H) {
            canvas = document.createElement("canvas");
            canvas.width = W;
            canvas.height = H;
            textura?.destroy(true);
            textura = Texture.from(canvas);
            imagemDaArea.texture = textura;
        }
        const contexto = canvas.getContext("2d");
        if (!contexto) return;
        contexto.setTransform(1, 0, 0, 1, 0, 0);
        contexto.clearRect(0, 0, W, H);
        contexto.setTransform(escala, 0, 0, escala, 0, 0); // (daqui em diante, as medidas são em PONTINHOS)
        const caminho = new Path2D();
        for (const laco of lacos) {
            caminho.moveTo(laco[0], laco[1]);
            for (let i = 2; i < laco.length; i += 2) caminho.lineTo(laco[i], laco[i + 1]);
            caminho.closePath();
        }
        const cor = COR_AREA_VISIVEL.toString(16).padStart(6, "0");
        contexto.fillStyle = `#${cor}`;
        contexto.globalAlpha = ALFA_AREA_VISIVEL;
        contexto.fill(caminho, "evenodd");
        contexto.globalAlpha = 1;
        textura?.source.update();
        imagemDaArea.width = area.colunas * TAMANHO_CASA;
        imagemDaArea.height = area.linhas * TAMANHO_CASA;
        desenharBordaDaArea();
    }
    /** A BORDA da área: cada lado dos laços (já calculados), menos os que correm pela BEIRA DO MAPA (a área que encosta na beira não ganha contorno ali). */
    function desenharBordaDaArea(): void {
        bordaDaArea.clear();
        const { w, h } = ladoDaArea;
        const lacos = lacosDaArea;
        if (lacos.length === 0) return;
        const k = TAMANHO_CASA / SUB_FOG;
        const naBeira = (ax: number, ay: number, bx: number, by: number): boolean =>
            (ax === bx && (ax === 0 || ax === w)) || (ay === by && (ay === 0 || ay === h));
        for (const laco of lacos) {
            const n = laco.length / 2;
            for (let i = 0; i < n; i++) {
                const j = (i + 1) % n;
                const [ax, ay, bx, by] = [laco[2 * i], laco[2 * i + 1], laco[2 * j], laco[2 * j + 1]];
                if (naBeira(ax, ay, bx, by)) continue;
                bordaDaArea.moveTo(ax * k, ay * k).lineTo(bx * k, by * k);
            }
        }
        bordaDaArea.stroke({ width: largura() * 1.4, color: COR_AREA_VISIVEL, alpha: ALFA_BORDA_AREA_VISIVEL, cap: "round", join: "round" });
    }
    /** Uma forma (círculo/elipse ou retângulo) em casas, num Graphics. */
    function forma2d(g: Graphics, f: FormaDaVisao | "retangulo", x: number, y: number, rx: number, ry: number): Graphics {
        const cx = x * TAMANHO_CASA;
        const cy = y * TAMANHO_CASA;
        if (f === "circulo") return g.ellipse(cx, cy, rx * TAMANHO_CASA, ry * TAMANHO_CASA);
        return g.rect(cx - rx * TAMANHO_CASA, cy - ry * TAMANHO_CASA, 2 * rx * TAMANHO_CASA, 2 * ry * TAMANHO_CASA);
    }
    /**
     * Traça PAREDES como PEDRA (pedido do dono, 08/12/2026): primeiro o CONTORNO escuro e largo de todas, depois o MIOLO cinza por cima. (No PixiJS um traço não
     * reaproveita o caminho do traço anterior, por isso o caminho é feito várias vezes.) `forca` deixa tudo mais fraco (a prévia).
     * BORDA SUAVE (10/12/2026, pedido do dono: "as paredes não são smooth"): o PixiJS só alisa as bordas com o antialias (MSAA) da placa de vídeo, que muitos
     * navegadores (o Chrome no Linux, por exemplo) não ligam; aí a linha sai em escadinha. Por isso cada traço ganha, por baixo, um traço 1 pixel de tela mais
     * largo e meio transparente (`ALFA_BORDA_SUAVE_PAREDE`): a passagem da pedra para o mapa fica gradual, com ou sem MSAA.
     */
    function tracarParedes(g: Graphics, segmentos: readonly { x1: number; y1: number; x2: number; y2: number }[], forca: number, tipo?: TipoDeParede): void {
        if (segmentos.length === 0) return;
        const caminho = (): void => {
            for (const p of segmentos) g.moveTo(p.x1 * TAMANHO_CASA, p.y1 * TAMANHO_CASA).lineTo(p.x2 * TAMANHO_CASA, p.y2 * TAMANHO_CASA);
        };
        // (a PORTA é mais grossa e clara; a JANELA, mais fina e azul de vidro; a parede, pedra)
        // (cores de 08/12/2026: a porta MARROM, a janela de VIDRO, com o miolo um pouco transparente, e a parede de CIMENTO)
        const [contorno, miolo, cor, alfa] = tipo === "porta" ? [3.2, 2.2, COR_PORTA, 1] : tipo === "janela" ? [2.4, 1.4, COR_JANELA, ALFA_JANELA] : [2.8, 1.8, COR_PAREDE, 1];
        const px = pixel();
        caminho();
        g.stroke({ width: largura() * contorno + 2 * px, color: COR_CONTORNO_PAREDE, alpha: forca * ALFA_BORDA_SUAVE_PAREDE, cap: "round", join: "round" }); // (a borda suave de fora)
        caminho();
        g.stroke({ width: largura() * contorno, color: COR_CONTORNO_PAREDE, alpha: forca, cap: "round", join: "round" });
        caminho();
        g.stroke({ width: largura() * miolo + px, color: cor, alpha: forca * alfa * 0.5, cap: "round", join: "round" }); // (a borda suave entre o contorno e o miolo)
        caminho();
        g.stroke({ width: largura() * miolo, color: cor, alpha: forca * alfa, cap: "round", join: "round" });
    }
    /**
     * O CADEADO no meio de uma PORTA (só o mestre vê as portas; pedido do dono, 08/12/2026): FECHADO (a alça encaixada) quando a porta está fechada, ABERTO (a alça
     * levantada, solta de um lado) quando está aberta. Tem sempre o mesmo tamanho na tela, em qualquer zoom. Cinza claro com contorno escuro (nada dourado).
     */
    function desenharCadeado(g: Graphics, x: number, y: number, aberta: boolean): void {
        const u = largura() * 1.15; // (a unidade do desenho: ~3,5 px na tela)
        const cx = x * TAMANHO_CASA;
        const cy = y * TAMANHO_CASA + u * 0.8;
        const alca = aberta ? cy - u * 3.4 : cy - u * 2.2; // (onde fica o topo das hastes da alça)
        // a ALÇA: um arco com duas hastes; aberta, sobe e a haste da direita fica solta
        g.moveTo(cx - u * 1.6, cy - u * 1.2).lineTo(cx - u * 1.6, alca).arc(cx, alca, u * 1.6, Math.PI, 0);
        if (!aberta) g.lineTo(cx + u * 1.6, cy - u * 1.2);
        g.stroke({ width: u * 1.5, color: COR_CONTORNO_PAREDE, cap: "round" });
        g.moveTo(cx - u * 1.6, cy - u * 1.2).lineTo(cx - u * 1.6, alca).arc(cx, alca, u * 1.6, Math.PI, 0);
        if (!aberta) g.lineTo(cx + u * 1.6, cy - u * 1.2);
        g.stroke({ width: u * 0.7, color: 0xe4e4ea, cap: "round" });
        // o CORPO, com o buraco da chave
        g.roundRect(cx - u * 2.6, cy - u * 1.6, u * 5.2, u * 4, u * 0.8).fill({ color: 0xe4e4ea }).stroke({ width: u * 0.6, color: COR_CONTORNO_PAREDE });
        g.circle(cx, cy + u * 0.2, u * 0.55).fill({ color: COR_CONTORNO_PAREDE });
    }
    /** Um NÓ (a ponta de uma parede): um botãozinho de pedra um pouco mais largo que a parede, para ver onde elas se encontram. */
    function desenharNo(g: Graphics, x: number, y: number, forca: number, cor = COR_PAREDE): void {
        g.circle(x * TAMANHO_CASA, y * TAMANHO_CASA, largura() * 1.85 + pixel()).fill({ color: COR_CONTORNO_PAREDE, alpha: forca * ALFA_BORDA_SUAVE_PAREDE }); // (a borda suave)
        g.circle(x * TAMANHO_CASA, y * TAMANHO_CASA, largura() * 1.6)
            .fill({ color: cor, alpha: forca })
            .stroke({ width: largura() * 0.5, color: COR_CONTORNO_PAREDE, alpha: forca });
    }
    /**
     * Onde desenhar os NÓS (10/12/2026): em cada ponta de parede, MENOS onde exatamente duas linhas do mesmo tipo se encontram quase em linha reta (a curva vira
     * menos que `CURVA_SEM_NO`): é o meio de uma curva suave ou de uma reta feita em vários cliques, e ali o nó pareceria uma conta de colar. Cantos, pontas
     * soltas e cruzamentos continuam com o nó.
     */
    function nosVisiveis(lista: readonly Parede[]): { x: number; y: number; tipo?: TipoDeParede }[] {
        const pontas = new Map<string, { x: number; y: number; tipo?: TipoDeParede; saidas: { dx: number; dy: number }[] }>();
        for (const p of lista) {
            const comprimento = Math.hypot(p.x2 - p.x1, p.y2 - p.y1) || 1;
            for (const [x, y, sinal] of [[p.x1, p.y1, 1], [p.x2, p.y2, -1]] as const) {
                const chave = `${p.tipo ?? ""}|${x}|${y}`;
                let ponta = pontas.get(chave);
                if (!ponta) pontas.set(chave, (ponta = { x, y, tipo: p.tipo, saidas: [] }));
                ponta.saidas.push({ dx: (sinal * (p.x2 - p.x1)) / comprimento, dy: (sinal * (p.y2 - p.y1)) / comprimento }); // (a direção em que a parede SAI desta ponta)
            }
        }
        const limite = -Math.cos(CURVA_SEM_NO); // (duas saídas quase opostas = a linha segue quase reta)
        const nos: { x: number; y: number; tipo?: TipoDeParede }[] = [];
        for (const ponta of pontas.values()) {
            const [a, b] = ponta.saidas;
            if (ponta.saidas.length === 2 && a.dx * b.dx + a.dy * b.dy < limite) continue;
            nos.push(ponta);
        }
        return nos;
    }
    /** Os pontos de uma linha (em casas) como segmentos seguidos. */
    const segmentosDe = (pontos: readonly Ponto[]): { x1: number; y1: number; x2: number; y2: number }[] =>
        pontos.slice(1).map((q, i) => ({ x1: pontos[i].x, y1: pontos[i].y, x2: q.x, y2: q.y }));
    /** O tipo da linha que a ferramenta desenha (sem = parede). */
    const tipoDaLinha = (): TipoDeParede | undefined => (modo === "porta" || modo === "janela" ? modo : undefined);
    const corDaLinha = (): number => (modo === "porta" ? COR_PORTA : modo === "janela" ? COR_JANELA : COR_PAREDE);
    /** A curva em andamento fecha se o próximo ponto cair no 1º? (precisa de pelo menos 2 pontos já clicados) */
    const fechaACurva = (p: Ponto): boolean => pontosDaCurva.length >= 2 && distancia(p, pontosDaCurva[0]) < MESMO_PONTO;
    /** A PRÉVIA da curva em andamento: a curva suave pelos pontos clicados e pelo mouse (`mouse`), e um nó claro em cada ponto clicado. */
    function mostrarPreviaDaCurva(mouse: Ponto | null): void {
        previa.clear();
        const fechar = mouse !== null && fechaACurva(mouse);
        const pontos = mouse && !fechar ? [...pontosDaCurva, mouse] : pontosDaCurva;
        if (pontos.length >= 2) tracarParedes(previa, segmentosDe(curvaSuave(pontos, fechar, MAX_PONTOS_DA_LINHA_DE_PAREDE)), 0.55, tipoDaLinha());
        for (const p of pontosDaCurva) desenharNo(previa, p.x, p.y, 0.6, corDaLinha());
        if (mouse) desenharNo(previa, mouse.x, mouse.y, 0.85, corDaLinha());
    }
    /** Termina a curva em andamento: com 2 pontos ou mais, ela vira paredes (UM pedido só: um Ctrl+Z desfaz a curva inteira). `fechada`: volta ao 1º ponto. */
    function enviarCurva(fechada: boolean): void {
        const pontos = pontosDaCurva;
        pontosDaCurva = [];
        previa.clear();
        if (pontos.length < 2) return;
        opcoes.antesDeMudar();
        opcoes.aoCriarParedes(curvaSuave(pontos, fechada && pontos.length >= 3, MAX_PONTOS_DA_LINHA_DE_PAREDE), tipoDaLinha());
    }
    /** As PAREDES (traço de pedra, com um nó em cada ponta) e as COLUNAS (blocos de pedra quase opacos). */
    function desenharParedes(): void {
        linhas.clear();
        const { paredes: lista, colunas } = estado.paredesDoMapa;
        if (colunas.length > 0) {
            for (const c of colunas) forma2d(linhas, c.forma, c.x, c.y, c.rx, c.ry);
            linhas.stroke({ width: largura() + 2 * pixel(), color: COR_CONTORNO_PAREDE, alpha: ALFA_BORDA_SUAVE_PAREDE }); // (a borda suave)
            for (const c of colunas) forma2d(linhas, c.forma, c.x, c.y, c.rx, c.ry);
            linhas.fill({ color: COR_PAREDE, alpha: ALFA_COLUNA }).stroke({ width: largura(), color: COR_CONTORNO_PAREDE, alpha: 1 });
        }
        // As paredes e as JANELAS aqui (só com o painel aberto); as PORTAS na camada delas (sempre à vista do mestre).
        const deTipo = (t: TipoDeParede | undefined): Parede[] => lista.filter((p) => p.tipo === t);
        tracarParedes(linhas, deTipo(undefined), 1);
        tracarParedes(linhas, deTipo("janela"), 1, "janela");
        for (const no of nosVisiveis(lista.filter((p) => p.tipo !== "porta"))) desenharNo(linhas, no.x, no.y, 1, no.tipo === "janela" ? COR_JANELA : COR_PAREDE);
        portas.clear();
        portas.visible = estado.mestre;
        const todas = deTipo("porta");
        tracarParedes(portas, todas.filter((p) => !p.aberta), 1, "porta"); // (fechada: cheia)
        tracarParedes(portas, todas.filter((p) => p.aberta), ALFA_PORTA_ABERTA, "porta"); // (aberta: bem transparente)
        for (const p of todas) desenharCadeado(portas, (p.x1 + p.x2) / 2, (p.y1 + p.y2) / 2, p.aberta === true);
    }
    /** A PRÉVIA do foco que vai nascer: o círculo do alcance (claro e translúcido) e o círculo do foco no centro. */
    function desenharLuz(g: Graphics, l: PontoDeLuz, forca: number): void {
        const cx = l.x * TAMANHO_CASA;
        const cy = l.y * TAMANHO_CASA;
        const alcance = (l.metros / METROS_POR_CASA) * TAMANHO_CASA;
        g.circle(cx, cy, alcance).fill({ color: COR_LUZ, alpha: 0.07 * forca }).stroke({ width: largura() * 0.6, color: COR_LUZ, alpha: 0.5 * forca });
        g.circle(cx, cy, raioDoPontoDeLuz(l.metros) * TAMANHO_CASA).fill({ color: COR_LUZ, alpha: 0.2 * forca }).stroke({ width: largura() * 0.6, color: COR_LUZ, alpha: 0.5 * forca });
    }
    function redesenhar(): void {
        camada.visible = visivel || modo !== null;
        desenharArea();
        desenharParedes();
    }
    /** A PRÉVIA da parede que vai nascer (de `de` até `ate`). */
    function mostrarPreviaDaParede(de: Ponto, ate: Ponto): void {
        previa.clear();
        const tipo = modo === "porta" || modo === "janela" ? modo : undefined;
        tracarParedes(previa, [{ x1: de.x, y1: de.y, x2: ate.x, y2: ate.y }], 0.55, tipo);
        desenharNo(previa, ate.x, ate.y, 0.85, tipo === "porta" ? COR_PORTA : tipo === "janela" ? COR_JANELA : COR_PAREDE);
    }
    function mostrarPonto(p: Ponto): void {
        previa.clear();
        desenharNo(previa, p.x, p.y, 0.85, modo === "porta" ? COR_PORTA : modo === "janela" ? COR_JANELA : COR_PAREDE);
    }
    function mostrarColuna(p: Ponto): void {
        previa.clear();
        const c = colunaEm(p);
        forma2d(previa, c.forma, c.x, c.y, c.rx, c.ry).fill({ color: COR_PAREDE, alpha: ALFA_COLUNA * 0.5 }).stroke({ width: largura(), color: COR_CONTORNO_PAREDE, alpha: 0.7 });
    }
    function mostrarLuz(p: Ponto): void {
        previa.clear();
        desenharLuz(previa, luzEm(p), 0.6);
    }
    function mostrarBorracha(p: Ponto): void {
        previa.clear();
        previa.circle(p.x * TAMANHO_CASA, p.y * TAMANHO_CASA, TOLERANCIA_APAGAR_PAREDE * TAMANHO_CASA).stroke({ width: largura() * 0.7, color: COR_APAGAR, alpha: 0.95 });
    }

    // ---- O pincel da área (a mesma ideia do pincel do fog) ----
    /** O que o pincel pinta com o mouse em `p`: no "livre", onde o mouse está; "por casa", uma caixa de N × N casas inteiras alinhada à grade. */
    function pincelEm(p: Ponto): { x: number; y: number; raio: number } {
        if (alinhamento !== "casa") return { x: p.x, y: p.y, raio };
        const n = Math.max(1, Math.round(raio * 2)); // o lado, em casas inteiras
        const centro = (v: number): number => (n % 2 === 1 ? Math.floor(v) + 0.5 : Math.round(v)); // (lado ímpar: o meio de uma casa; par: o canto entre casas)
        return { x: centro(p.x), y: centro(p.y), raio: n / 2 };
    }
    const corDoPincel = (): number => (modo === "area-apagar" ? COR_APAGAR : COR_AREA_VISIVEL);
    function mostrarPincel(p: Ponto): void {
        previa.clear();
        const b = pincelEm(p);
        const cor = corDoPincel();
        if (alinhamento === "casa" && forma === "circulo") {
            // Por casa: o preenchimento mostra as CASAS que serão pintadas e o traço é só o contorno de fora.
            const fileiras = casasDaForma("circulo", b.x, b.y, b.raio, b.raio);
            for (const f of fileiras) previa.rect(f.col * TAMANHO_CASA, f.row * TAMANHO_CASA, f.largura * TAMANHO_CASA, TAMANHO_CASA);
            previa.fill({ color: cor, alpha: 0.12 });
            for (const s of contornoDasCasas(fileiras)) previa.moveTo(s.x1 * TAMANHO_CASA, s.y1 * TAMANHO_CASA).lineTo(s.x2 * TAMANHO_CASA, s.y2 * TAMANHO_CASA);
            previa.stroke({ width: largura() * 0.7, color: cor, alpha: 0.95, cap: "square" });
            return;
        }
        forma2d(previa, forma, b.x, b.y, b.raio, b.raio).fill({ color: cor, alpha: 0.12 }).stroke({ width: largura() * 0.7, color: cor, alpha: 0.95 });
    }
    /** A caixa ARRASTADA da área (de `a` até `b`): o círculo vira elipse e o quadrado vira retângulo. */
    function caixaEntre(a: Ponto, b: Ponto): TracoDeFog {
        return {
            x: arred((a.x + b.x) / 2),
            y: arred((a.y + b.y) / 2),
            raio: Math.min(RAIO_MAX_FOG, Math.max(RAIO_MIN_FOG, Math.abs(a.x - b.x) / 2)),
            raioY: Math.min(RAIO_MAX_FOG, Math.max(RAIO_MIN_FOG, Math.abs(a.y - b.y) / 2)),
            cobrir: modo === "area-pintar",
            forma: forma === "quadrado" ? "retangulo" : "circulo",
        };
    }
    function mostrarCaixa(t: TracoDeFog): void {
        previa.clear();
        const cor = corDoPincel();
        forma2d(previa, t.forma === "retangulo" ? "quadrado" : "circulo", t.x, t.y, t.raio, t.raioY ?? t.raio).fill({ color: cor, alpha: 0.18 }).stroke({ width: largura() * 0.7, color: cor, alpha: 0.95 });
    }
    function enviarLote(): void {
        window.clearTimeout(temporizador);
        temporizador = undefined;
        if (lote.length === 0) return;
        const enviar = lote;
        lote = [];
        opcoes.aoPintarArea(enviar);
    }
    /** A área deste mapa, criada vazia se ainda não há (ou se o tabuleiro mudou de tamanho). */
    function areaDoMapa() {
        const doMapa = estado.paredesDoMapa;
        if (!doMapa.area || doMapa.area.colunas !== estado.colunas || doMapa.area.linhas !== estado.linhas) doMapa.area = novaMascara(estado.colunas, estado.linhas, false);
        return doMapa.area;
    }
    /** Pinta uma pincelada aqui (na hora) e a põe no lote que vai ao servidor. */
    function aplicarTraco(traco: TracoDeFog): void {
        pintarTraco(areaDoMapa(), traco);
        lote.push(traco);
        desenharArea();
        if (temporizador === undefined) temporizador = window.setTimeout(enviarLote, MS_ENTRE_LOTES);
    }
    function pincelar(p: Ponto): void {
        if (modo !== "area-pintar" && modo !== "area-apagar") return;
        const b = pincelEm(p);
        if (alinhamento === "casa") {
            // (por casa, a mesma casa não é pintada de novo enquanto o mouse não sair dela)
            const chave = `${b.x},${b.y},${b.raio}`;
            if (chave === ultimaCasa) return;
            ultimaCasa = chave;
        }
        aplicarTraco({ x: arred(b.x), y: arred(b.y), raio: b.raio, cobrir: modo === "area-pintar", forma, ...(alinhamento === "casa" && { casas: true }) });
    }

    /** A borracha: manda apagar no ponto (no arrasto, só a cada pedacinho andado, para não mandar um pedido por pixel). */
    function apagarEm(p: Ponto): void {
        if (ultimoApagar && distancia(ultimoApagar, p) < 0.2) return;
        ultimoApagar = p;
        const x = arred(p.x);
        const y = arred(p.y);
        const doMapa = estado.paredesDoMapa;
        const vaiApagar =
            paredesSemAsDePerto(doMapa.paredes, x, y, TOLERANCIA_APAGAR_PAREDE).length !== doMapa.paredes.length ||
            colunasSemAsDoPonto(doMapa.colunas, x, y, TOLERANCIA_APAGAR_PAREDE).length !== doMapa.colunas.length ||
            luzesSemAsDoPonto(estado.focosDeLuz, x, y, TOLERANCIA_APAGAR_PAREDE).length !== estado.focosDeLuz.length;
        if (!vaiApagar) return; // (nada ali: nem pede ao servidor)
        if (!apagouNesteGesto) opcoes.antesDeMudar();
        apagouNesteGesto = true;
        opcoes.aoApagarEm(x, y);
    }

    return {
        get ativa() {
            return modo !== null;
        },
        get medindo() {
            return arrastando;
        },
        comecar(ponto) {
            if (!modo) return;
            arrastando = true;
            const c = emCasas(ponto);
            if (ehLinha(modo)) {
                inicio = ponta(c);
                atual = inicio;
                return;
            }
            if (modo === "coluna") {
                inicio = c;
                return mostrarColuna(c);
            }
            if (modo === "luz") {
                inicio = c;
                return mostrarLuz(c);
            }
            if (modo === "parede-apagar") {
                ultimoApagar = null;
                apagouNesteGesto = false;
                mostrarBorracha(c);
                return apagarEm(c);
            }
            // a área
            if (alinhamento === "area") {
                inicio = c;
                atual = c;
                return mostrarCaixa(caixaEntre(c, c));
            }
            opcoes.antesDeMudar();
            ultimaCasa = "";
            ultimoPincel = c;
            pincelar(c);
            mostrarPincel(c);
        },
        arrastar(ponto) {
            if (!arrastando || !modo) return;
            const c = emCasas(ponto);
            if (ehLinha(modo)) {
                atual = ponta(c);
                if (curva) return mostrarPreviaDaCurva(atual); // (na curva, o ponto vale onde o botão for SOLTO)
                if (inicio && distancia(inicio, atual) > MOVER_PARA_ARRASTAR) mostrarPreviaDaParede(inicio, atual);
                return;
            }
            if (modo === "coluna") {
                inicio = c; // (a coluna nasce onde o botão for SOLTO: dá para ajustar o lugar arrastando)
                return mostrarColuna(c);
            }
            if (modo === "luz") {
                inicio = c; // (como a coluna: nasce onde soltar)
                return mostrarLuz(c);
            }
            if (modo === "parede-apagar") {
                mostrarBorracha(c);
                return apagarEm(c);
            }
            if (alinhamento === "area" && inicio) {
                atual = c;
                return mostrarCaixa(caixaEntre(inicio, c));
            }
            mostrarPincel(c);
            // Entre o ponto anterior e este, uma pincelada a cada 1/3 do raio: o traço sai contínuo mesmo com o mouse rápido.
            const de = ultimoPincel ?? c;
            const n = Math.floor(distancia(de, c) / Math.max(0.15, raio / 3));
            for (let i = 1; i <= n; i++) pincelar({ x: de.x + ((c.x - de.x) * i) / n, y: de.y + ((c.y - de.y) * i) / n });
            if (n > 0) ultimoPincel = c;
        },
        soltar() {
            arrastando = false;
            if (ehLinha(modo) && curva && atual) {
                // A CURVA (10/12/2026): cada clique junta um ponto. Clicar de novo no último ponto termina; clicar no 1º FECHA a curva (e termina).
                const p = atual;
                const ultimo = pontosDaCurva[pontosDaCurva.length - 1];
                inicio = null;
                atual = null;
                if (fechaACurva(p)) return enviarCurva(true);
                if (ultimo && distancia(p, ultimo) < MESMO_PONTO) return enviarCurva(false);
                pontosDaCurva.push(p);
                return mostrarPreviaDaCurva(null);
            }
            if (ehLinha(modo) && inicio && atual) {
                const tipo = modo === "parede" ? undefined : modo; // (porta ou janela)
                if (distancia(inicio, atual) > MOVER_PARA_ARRASTAR) {
                    opcoes.antesDeMudar();
                    opcoes.aoCriarParedes([inicio, atual], tipo); // ARRASTOU: uma parede só (e a linha em andamento termina)
                    cadeia = null;
                } else if (!cadeia) {
                    cadeia = inicio; // 1º clique: começa uma linha
                } else if (distancia(cadeia, inicio) < MESMO_PONTO) {
                    cadeia = null; // clicou de novo no último ponto: a linha termina
                } else {
                    opcoes.antesDeMudar();
                    opcoes.aoCriarParedes([cadeia, inicio], tipo); // mais um clique: mais uma parede, do último ponto até aqui
                    cadeia = inicio;
                }
                inicio = null;
                atual = null;
                previa.clear();
                if (cadeia) mostrarPonto(cadeia);
                return;
            }
            if (modo === "coluna" && inicio) {
                opcoes.antesDeMudar();
                opcoes.aoCriarColuna(colunaEm(inicio));
                inicio = null;
                return;
            }
            if (modo === "luz" && inicio) {
                opcoes.antesDeMudar();
                opcoes.aoCriarLuz(luzEm(inicio));
                inicio = null;
                return;
            }
            if ((modo === "area-pintar" || modo === "area-apagar") && alinhamento === "area" && inicio && atual) {
                opcoes.antesDeMudar();
                aplicarTraco(caixaEntre(inicio, atual));
            }
            inicio = null;
            atual = null;
            ultimoPincel = null;
            ultimoApagar = null;
            previa.clear();
            enviarLote();
        },
        passar(ponto) {
            if (!modo || arrastando) return;
            const c = emCasas(ponto);
            if (ehLinha(modo) && curva) return pontosDaCurva.length > 0 ? mostrarPreviaDaCurva(ponta(c)) : mostrarPonto(ponta(c));
            if (ehLinha(modo)) return cadeia ? mostrarPreviaDaParede(cadeia, ponta(c)) : mostrarPonto(ponta(c));
            if (modo === "coluna") return mostrarColuna(c);
            if (modo === "luz") return mostrarLuz(c);
            if (modo === "parede-apagar") return mostrarBorracha(c);
            if (alinhamento === "area") return void previa.clear(); // (arrastar: o contorno só aparece durante o arrasto)
            mostrarPincel(c);
        },
        atualizar: redesenhar,
        redesenharLinhas() {
            desenharParedes();
            desenharBordaDaArea();
        },
        aplicarTracosDaArea(tracos) {
            const area = areaDoMapa();
            for (const t of tracos) pintarTraco(area, t);
            desenharArea();
        },
        definirModo(novo) {
            if (novo !== modo) {
                enviarCurva(false); // (a curva em andamento não se perde ao trocar de ferramenta: vira paredes com o tipo da ferramenta de antes)
                cadeia = null;
                inicio = null;
                arrastando = false;
                previa.clear();
                enviarLote();
            }
            modo = novo;
            redesenhar();
        },
        definirVisivel(v) {
            visivel = v;
            redesenhar();
        },
        definirPincelDaArea(r, f, a) {
            raio = Math.min(RAIO_MAX_FOG, Math.max(RAIO_MIN_FOG, r));
            forma = f;
            alinhamento = a;
            previa.clear();
        },
        definirColuna(r, f) {
            raioDaColuna = Math.min(RAIO_MAX_FOG, Math.max(RAIO_MIN_FOG, r));
            formaDaColuna = f;
            previa.clear();
        },
        definirLuz(metros) {
            metrosDaLuz = metros;
            previa.clear();
        },
        definirGrudar(sim) {
            grudar = sim;
        },
        definirCurva(sim) {
            if (sim === curva) return;
            enviarCurva(false); // (trocar de Curva para Reta no meio de uma curva: ela vira paredes)
            cadeia = null;
            curva = sim;
            previa.clear();
        },
        terminarLinha() {
            if (curva && pontosDaCurva.length > 0) {
                enviarCurva(false); // (Esc termina a curva: com 2 pontos ou mais, ela vira paredes)
                return true;
            }
            if (!cadeia) return false;
            cadeia = null;
            previa.clear();
            return true;
        },
    };
}
