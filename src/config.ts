// =====================================================================
// CONFIGURAÇÕES: todos os "números mágicos" do projeto ficam aqui.
// Para ajustar o comportamento do tabuleiro, normalmente basta mexer neste arquivo.
// =====================================================================

// --- Preferências guardadas no navegador (localStorage; ver ui/preferencias.ts) ---
export const CHAVE_VISOES = "tabuleirinho.camera.visoes"; // JSON { [id do mapa]: { z: zoom, x, y } }: o zoom e a posição da câmera em cada mapa, para voltar como estava
export const CHAVE_ABA_BOLSA = "tabuleirinho.bolsa.aba"; // "tokens" ou "fichas": a última aba escolhida na bolsa
export const CHAVE_FILTROS_OCULTOS = "tabuleirinho.bolsa.filtrosOcultos"; // "1" = os FILTROS da bolsinha (pesquisa, ordem, favoritos, grupos) escondidos pelo botão "Filtros", "0" = à vista; sem nada guardado (1ª visita) = ESCONDIDOS (o index.html repete a chave)
export const CHAVE_INICIATIVA_RECOLHIDA = "tabuleirinho.iniciativa.recolhida"; // "1" = a gaveta da Iniciativa está recolhida
export const CHAVE_FOG_RECOLHIDO = "tabuleirinho.fog.recolhido"; // "1" = a gaveta do Fog está recolhida
export const MARGEM_GAVETA_PILHA = 16; // (px da tela) o espaço que a gaveta aberta da pilha deixa até o pé da tela (o resto do conteúdo rola por dentro)
export const CHAVE_VISAO_RECOLHIDA = "tabuleirinho.visao.recolhida"; // "1" = a gaveta da Visão (paredes e área visível) está recolhida
/**
 * A ESCALA do tamanho do pincel do Fog (pedido do dono, 18/11/2026): os deslizantes de largura e altura andam por ESTA lista, e não de forma linear: os tamanhos pequenos (que mais se
 * usam) ficam juntos e bem espaçados no começo, e no fim ela salta bastante. Cada valor é a METADE do lado, em casas (0,5 = 1 casa de lado). Precisa estar em ordem crescente, ter
 * todos os "tamanhos prontos" do painel (0,5; 1; 2; 3; 5; 8; 12; 20) e terminar em `RAIO_MAX_FOG` (src/fog.ts).
 */
export const ESCALA_DO_PINCEL: readonly number[] = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 5, 6, 8, 10, 12, 15, 20];
// --- INICIATIVA (a ordem de combate; ver iniciativa.ts) ---
export const MAX_ENTRADAS_INICIATIVA = 60; // quantos personagens cabem na ordem
export const MAX_CARACTERES_NOME_INICIATIVA = 24; // o nome de uma entrada (de uma pessoa temporária ou de um token)
export const VALOR_MAX_INICIATIVA = 1000; // o valor da iniciativa vai de -1000 a 1000
export const MAX_CONDICOES_NA_INICIATIVA = 3; // quantos ícones de condição aparecem ao lado do nome, na caixa da iniciativa (o resto vira "+N"; nunca quebra a linha)
export const CHAVE_COR_DESENHO = "tabuleirinho.desenho.cor"; // a cor de desenho escolhida, "#rrggbb": lembrada ao recarregar (e é a cor do lápis, das formas, da régua e do ping)
export const CHAVE_ALFA_DESENHO = "tabuleirinho.desenho.alfa"; // o nível de opacidade (0.1 a 1) escolhido junto com a cor
export const CHAVE_DESENHO_RECOLHIDO = "tabuleirinho.desenho.recolhido"; // "1" = o painel de Desenho está recolhido
export const CHAVE_AREA_RECOLHIDA = "tabuleirinho.area.recolhida"; // "1" = a barra de Área está recolhida
export const CHAVE_AREA_ALFA = "tabuleirinho.area.alfa"; // a opacidade do preenchimento das áreas (lembrada ao recarregar)
export const CHAVE_AREA_COR = "tabuleirinho.area.cor"; // a cor das áreas, "#rrggbb": a paleta da Área é PRÓPRIA, separada da do Desenho (lembrada ao recarregar)
export const CHAVE_AREA_RECENTES = "tabuleirinho.area.recentes"; // as cores recentes da paleta da Área, "#rrggbb,#rrggbb,...": lembradas ao recarregar (a cor escolhida volta MARCADA na paleta)
export const COR_INICIAL_AREA = 0x42a5f5; // a cor de abertura das áreas (azul: diferente do vermelho do desenho)
export const CHAVE_AREA_FORMA = "tabuleirinho.area.forma"; // a forma de área escolhida por último (lembrada ao recarregar)
export const CHAVE_AREA_TAMANHO = "tabuleirinho.area.casas."; // + a forma (ex.: "...casas.cone"): o tamanho, em casas, que a pessoa escolheu por último para cada forma
/** SELEÇÃO de tokens no tabuleiro: a cor e a espessura do anel dos selecionados e as cores do retângulo de seleção (Ctrl + arrastar). */
/** ANIMAÇÕES de vida no token: a piscada vermelha do DANO e a piscada verde da CURA (com barrinhas que sobem). Durações em ms. */
export const MS_ANIMACAO_DANO = 380;
export const MS_ANIMACAO_CURA = 950;
export const COR_DANO = 0xff2d2d;
export const PROFUNDIDADE_BORDA_DANO = 0.4; // quanto do raio, de fora para dentro, o vermelho do dano alcança (0 a 1)
export const ANEIS_DA_BORDA_DANO = 10; // em quantos anéis finos o vermelho é desenhado (mais anéis = degradê mais suave)
export const COR_CURA = 0x3ddc84;
export const BARRAS_DA_CURA = 7;

export const COR_SELECAO = 0xffd34d;
export const ALPHA_TILE_SELECAO = 0.25; // quão forte é o amarelo do tile do token selecionado (0 a 1; fraco de propósito)
export const ALPHA_RETANGULO_SELECAO = 0.15;

export const DURACAO_CARTAO_MS = 260; // ms: o texto de um cartão da ficha recolhe e expande suavemente
export const CHAVE_PASTAS_TOKENS = "tabuleirinho.bolsa.pastas.tokens"; // "0" = a bolsa mostra os tokens SEM pastas (todos juntos); o padrão é com pastas
export const CHAVE_PASTAS_FICHAS = "tabuleirinho.bolsa.pastas.fichas"; // idem na aba Fichas
export const CHAVE_PASTAS_NOTAS = "tabuleirinho.bolsa.pastas.notas"; // idem na aba Notas (09/12/2026)
export const CHAVE_ORDEM_NOTAS = "tabuleirinho.bolsa.ordem.notas"; // a ORDEM da lista de notas (3ª rodada de 09/12/2026)
export const CHAVE_ORDEM_TOKENS = "tabuleirinho.bolsa.ordem.tokens"; // a ordem escolhida na aba Tokens (ver ORDENS em ui/bolsa.ts)
export const CHAVE_ORDEM_FICHAS = "tabuleirinho.bolsa.ordem.fichas"; // idem na aba Fichas
export const CHAVE_STATUS_AJUDA = "tabuleirinho.status.ajuda.v2"; // "1" = a pessoa deixou à MOSTRA as instruções dos status (o "?"); sem escolha guardada: OCULTAS (pedido do dono; a chave é nova de propósito: a escolha antiga, de quando o padrão era à mostra, não vale mais)
export const CHAVE_ABA_LATERAL = "tabuleirinho.lateral.aba"; // "chat" ou "bolsa": a aba da coluna da direita (sem escolha guardada: "bolsa"; o index.html repete a regra)
export const CHAVE_COLUNA_MINIMIZADA = "tabuleirinho.lateral.minimizada"; // "1" = a coluna da direita (chat e bolsa) está minimizada: só sobra a linha das abas (sem escolha guardada: aberta)
export const CHAVE_DADOS_RECOLHIDO = "tabuleirinho.dadosPainel.recolhido"; // "1" = o PAINEL de dados (pilha da esquerda) está fechado. (08/12/2026: chave NOVA; a antiga, da barra em cima do chat, guardava "0" para quase todos e abriria o painel sozinho)
// (O index.html repete estas chaves num script que roda ANTES da primeira pintura: se mudar uma aqui, mude lá também.)

// --- Tabuleiro ---
export const COLUNAS_INICIAIS = 25; // quantas casas na horizontal ao abrir
export const LINHAS_INICIAIS = 22; // quantas casas na vertical ao abrir
export const TAMANHO_CASA = 64; // lado de cada casa, em pixels (no zoom 100%)

// Limites do tamanho do tabuleiro (em casas) pela barra de ferramentas.
// O mínimo tem que ser >= TAMANHO_MAX_TOKEN, senão um token não caberia.
export const MIN_CASAS = 5;
export const MAX_CASAS = 256; // (era 100; pedido do dono, 18/11/2026: mapas de até 12600 px cabem com casas de 50 px = 252 casas)

// --- PREVER colunas e linhas de um mapa pelo TAMANHO da imagem (coordenadas.ts: `preverGrade`) ---
// Muitos mapas prontos são feitos com um número FIXO de pixels por quadrado (70 px é o padrão do Roll20, 50 e 100 px também são comuns). Se a largura e a
// altura da imagem são (quase) múltiplos exatos de um destes tamanhos, a previsão é tomada como EXATA; a ordem é a de preferência.
export const TAMANHOS_DE_CASA_COMUNS = [70, 50, 100, 140, 200, 128, 64]; // (50 antes de 100: 1000×700 cabe nos dois, e 20×14 casas é a escala mais comum em mapas táticos)
export const TOLERANCIA_PX_GRADE = 2; // quantos pixels a imagem pode "sobrar/faltar" para ainda contar como múltiplo exato de uma casa
export const TEMPO_AVISO_MAPA_MS = 9000; // quanto tempo o aviso da previsão fica na tela
// --- Ajustes da GRADE (barra "Tabuleiro": mostrar/esconder, espessura da linha e cor). Online, a ESPESSURA e a COR são da MESA (vêm do servidor, `dados/mesa.json`; só o mestre muda); "mostrar/esconder" é de cada pessoa. Sem servidor, tudo fica no navegador. Depois serão da CENA. ---
export const CHAVE_GRADE = "tabuleirinho.grade"; // JSON no navegador: { mostrar, espessura, cor } (online só o `mostrar` vale; o resto vem do servidor)
export const ALFA_GRADE_PADRAO = 0.85; // opacidade da linha da grade quando a pessoa escolhe a COR (1 = opaco; o "nível de transparência" do seletor de cor da grade muda isto)
export const ESPESSURA_GRADE_PADRAO = 1; // px NA TELA (a linha é desenhada com a espessura dividida pelo zoom, então não muda ao dar zoom)
/**
 * Os MAPAS DE EXEMPLO de uma MESA NOVA (08/12/2026, pedido do dono: "deixe somente o lago arruinado e a caverna, o lago com a grade de 0,5 px"). O servidor os cria UMA vez
 * (servidor/mapas.ts, `criarMapasDeExemplo`), lendo as imagens de `images/maps/` do site; o PRIMEIRO é o mapa com que a mesa abre. `espessuraGrade` (opcional) é a
 * espessura da linha da grade daquele mapa, em px na tela (passos de 0,5); sem ela, vale a da mesa. As outras imagens da pasta (ex.: acampamento.png, usada nos testes) ficam de fora.
 */
export const MAPAS_DE_EXEMPLO: readonly { arquivo: string; nome: string; espessuraGrade?: number }[] = [
    { arquivo: "caverna.png", nome: "Caverna" },
    { arquivo: "lago_arruinado.png", nome: "Lago arruinado", espessuraGrade: 0.5 },
];
export const ESPESSURA_GRADE_MIN = 0; // 0 px = SEM grade (pedido do dono: para quem prefere jogar sem as linhas)
export const ESPESSURA_GRADE_MAX = 4;
export const PASSO_ESPESSURA_GRADE = 0.5;
export const TEMPO_DESFAZER_MS = 8000; // quanto tempo o "Desfazer" de remover um token do tabuleiro fica à disposição
export const PX_POR_CASA_ESTIMADO = 70; // sem tamanho exato, a estimativa parte de casas de ~70 px (o padrão mais comum)

// --- Mapa (imagem de fundo) ---
// Imagem carregada ao abrir (teste). Fica em public/, por isso o endereço começa em "/".
// Depois virá de um botão "Imagem de fundo". null = só a grade, sem imagem.
export const MAPA_INICIAL: string | null = "/images/maps/caverna.png";

// --- Régua ---
export const METROS_POR_CASA = 1.5; // cada casa do tabuleiro vale 1,5 m (5 pés do livro)
// --- VISÃO NO ESCURO (etapa 1 do sistema de visão, 07/12/2026; ver src/visao.ts) ---
// A ficha diz o alcance da visão no escuro numa VARIÁVEL, em METROS: `VISAO_NOTURNA:: 18` (18 m = 12 casas). Sem a linha, o token não enxerga no escuro.
export const VARIAVEL_VISAO_NOTURNA = "VISAO_NOTURNA";
export const MAX_VISAO_NOTURNA_METROS = 120; // (um valor maior na ficha vale este; protege a conta do servidor)
// O ESCURO para o jogador (o fog): onde nunca viu, preto (opaco); onde JÁ VIU (explorado) mas não vê agora, um véu escuro TRANSPARENTE: ele conhece o terreno, mas não vê quem está lá.
export const ALFA_ESCURO_EXPLORADO = 0.72; // (08/12/2026, pedido do dono: um pouco mais escuro; antes 0,6)
// SOMBRAS LISAS (08/12/2026, pedido do dono): o escuro do fog e da visão é desenhado AMPLIADO (até esta escala) e com a borda alisada (tabuleiro/suavizarFog.ts).
// Um mapa enorme, cuja imagem ampliada passaria de MAX_PIXELS_SOMBRA_LISA, fica com o desenho antigo (rápido, mas "quadrado").
export const ESCALA_SOMBRA_LISA = 4;
export const MARGEM_DA_BORDA_DA_LUZ = 0.1; // (em casas) quanto o polígono de visão é alargado no desenho (cobre a ondulação do "já explorado" na beira da luz)
export const MAX_PIXELS_SOMBRA_LISA = 3_000_000; // (~10 ms num mapa de 25 × 25 casas, ~25 ms num de 50 × 50 com 4 vezes; um de 100 × 100 é ampliado só 2 vezes)
// O FOG PARA O MESTRE (filtros do mestre, 07/12/2026): ele vê tudo, com o fog translúcido, em CAMADAS. Quanto menor, mais claro:
// (Pedido do dono, 07/12/2026: primeiro os tons estavam próximos demais e foram afastados (0,78 / 0,42 / 0,08); depois o fog ficou escuro demais e voltou ao 0,55 de antes,
// com os outros dois degraus mais claros para continuarem bem separados.)
export const ALFA_FOG_MESTRE = 0.55; // onde nenhum jogador esteve (o fog de sempre do mestre)
export const ALFA_FOG_MESTRE_EXPLORADO = 0.27; // onde algum jogador JÁ ESTEVE (explorado), mas ninguém vê agora
export const ALFA_FOG_MESTRE_VISTO = 0.04; // o que algum jogador VÊ AGORA (com os tokens dele que enxergam no escuro): quase limpo
// PAREDES E ÁREA VISÍVEL (sistema de visão, etapas 3 e 4, 07/12/2026): o mestre desenha paredes e pinta a área visível no painel "Visão". Limites (o servidor confere):
export const MAX_PAREDES_POR_MAPA = 3000;
export const MAX_COLUNAS_POR_MAPA = 1000; // as COLUNAS (pilares que bloqueiam a visão)
// LUZES (sistema de visão, etapa 2, 07/12/2026): a luz de um TOKEN (temporária, pelo botão direito: dá visão ao dono e ao mestre) e as luzes do MAPA (só o mestre põe: dão visão a todos).
// O alcance é em METROS, contado do centro da luz (no token, da borda dele, como a visão no escuro). Sem luz forte e penumbra separadas: o alcance é o total (tocha: 6 m + 6 m = 12 m).
export const MAX_LUZES_POR_MAPA = 300;
export const MAX_METROS_DE_LUZ = 60;
// A LISTA DE LUZES (2ª rodada de 09/12/2026, pedido do dono: "de acordo com a área que temos em D&D 5.5"): os itens e magias do Livro do Jogador 2024 (os
// mesmos valores do 5e). `metros` = luz plena + penumbra (o alcance total, que é o que o jogo usa); `dica` = como está no livro. Vale no "Luz ▾" do token, no
// menu do foco de luz e no grupo "Luzes" do painel Visão. Itens com o MESMO alcance ficam numa linha só (a marcada é a do alcance aceso).
// (A Lanterna Direcional ilumina um CONE no livro; aqui toda luz é um círculo.)
export const LUZES_DO_TOKEN: readonly { metros: number; nome: string; dica: string }[] = [
    { metros: 3, nome: "Vela", dica: "Vela: luz plena de 1,5 m e penumbra de mais 1,5 m" },
    { metros: 6, nome: "Lâmina Flamejante", dica: "Magia Lâmina Flamejante: luz plena de 3 m e penumbra de mais 3 m" },
    { metros: 12, nome: "Tocha / magia Luz", dica: "Tocha e as magias Luz e Chama Contínua: luz plena de 6 m e penumbra de mais 6 m" },
    { metros: 13.5, nome: "Lamparina", dica: "Lamparina: luz plena de 4,5 m e penumbra de mais 9 m" },
    { metros: 18, nome: "Lanterna coberta", dica: "Lanterna coberta: luz plena de 9 m e penumbra de mais 9 m (com o capuz baixado, Ação Bônus: só 1,5 m de penumbra; use o campo de metros)" },
    { metros: 36, nome: "Lanterna direcional / Luz do Dia", dica: "Lanterna direcional (no livro, um CONE; aqui vira um círculo) e a magia Luz do Dia: luz plena de 18 m e penumbra de mais 18 m" },
];
// AS LUZES DE CENÁRIO (3ª rodada de 09/12/2026, pedido do dono: "itens que são colocados em cenários, e não itens como espadas: fogueira, tocha, vela"): a lista do
// grupo "Luzes" do painel Visão, do menu do FOCO DE LUZ (botão direito num foco) e do "Foco de luz" do botão direito do mapa. (A lista do TOKEN, acima, continua com
// a Lâmina Flamejante e a lanterna direcional: são luzes que se carregam.) Vela, tocha, lamparina e lanterna coberta são do PHB 2024; o BRASEIRO e a FOGUEIRA não
// têm alcance no livro: os valores são uma escolha da mesa (mudar aqui, se quiser).
export const LUZES_DO_AMBIENTE: readonly { metros: number; nome: string; dica: string }[] = [
    { metros: 3, nome: "Vela", dica: "Vela: luz plena de 1,5 m e penumbra de mais 1,5 m" },
    { metros: 9, nome: "Braseiro", dica: "Braseiro (sem regra no livro; valor da mesa): luz plena de 4,5 m e penumbra de mais 4,5 m" },
    { metros: 12, nome: "Tocha", dica: "Tocha na parede (e a magia Chama Contínua): luz plena de 6 m e penumbra de mais 6 m" },
    { metros: 13.5, nome: "Lamparina", dica: "Lamparina: luz plena de 4,5 m e penumbra de mais 9 m" },
    { metros: 18, nome: "Lanterna coberta", dica: "Lanterna coberta: luz plena de 9 m e penumbra de mais 9 m (com o capuz baixado, Ação Bônus: só 1,5 m de penumbra; use o campo de metros)" },
    { metros: 24, nome: "Fogueira", dica: "Fogueira (sem regra no livro; valor da mesa): luz plena de 12 m e penumbra de mais 12 m" },
];
// O CÍRCULO do foco de luz (semitransparente; quem o criou o arrasta por ele; a borracha do mestre apaga o foco clicando nele). O tamanho ACOMPANHA o alcance
// (pedido do dono, 08/12/2026): cresce em linha reta do mínimo (luz de 0 m) até o máximo (luz de METROS_DO_PONTO_MAXIMO ou mais). Ver raioDoPontoDeLuz em visao.ts.
export const RAIO_DO_PONTO_DE_LUZ = 0.4; // (em casas) o raio MÁXIMO do círculo
export const RAIO_MINIMO_DO_PONTO_DE_LUZ = 0.15; // (em casas) o raio do círculo de uma luz bem pequena
export const METROS_DO_PONTO_MAXIMO = 24; // a partir deste alcance (em metros), o círculo tem o raio máximo
export const MAX_FOCOS_POR_JOGADOR = 5; // (por mapa) quantos focos de luz cada JOGADOR pode criar (o mestre só tem o limite do mapa)
export const METROS_DO_FOCO = 9; // o alcance de um foco criado pelo botão direito do mapa (depois se muda no botão direito do próprio foco)
export const PASSOS_DESFAZER_VISAO = 50; // quantas mudanças do painel Visão o Ctrl+Z (e o botão Desfazer) guarda
export const MAX_BYTES_DESFAZER_AREA = 180000; // uma área maior que isto (em texto) não cabe numa mensagem de "desfazer" (mapas enormes): o desfazer avisa em vez de mandar
export const MAX_PONTOS_DA_LINHA_DE_PAREDE = 200; // (um pedido de "criar paredes" traz no máximo esta quantidade de pontos)
export const TOLERANCIA_APAGAR_PAREDE = 0.35; // a borracha de paredes apaga as que passam a menos disto (em casas) do clique
export const PONTA_QUE_BLOQUEIA = 0.12; // (em casas; 08/12/2026, pedido do dono) quanto cada parede, porta fechada ou janela fica MAIS COMPRIDA nas duas pontas na conta da visão: a bolinha da ponta também tapa, e a fresta onde duas linhas quase se encontram fica fechada
export const GRUDE_NA_PONTA = 0.3; // (em casas; 08/12/2026) ao desenhar, um clique a menos disto da PONTA de uma parede, porta ou janela que já existe usa EXATAMENTE aquela ponta (as junções ficam fechadas)
export const GRUDE_DA_PAREDE = 0.25; // (07/12/2026: nas pontas, no meio E entre os dois; antes 0,5) encaixe "Grade": as pontas das paredes vão para o ponto mais perto da grade a cada 1/4 de casa
// Como o MESTRE vê as paredes e a área com o painel Visão aberto (os jogadores nunca as veem):
// PAREDES e COLUNAS parecem PEDRA, algo SÓLIDO que corta a visão (pedido do dono, 08/12/2026; antes eram ciano, a mesma cor da área visível): miolo cinza de pedra com
// CONTORNO escuro (aparece tanto em mapa claro quanto escuro); a coluna é quase opaca, como um bloco.
export const COR_PAREDE = 0xa8a49b; // o miolo: COR DE CIMENTO (08/12/2026, pedido do dono; era cinza de pedra 0x8e8e98). Vale para paredes e colunas
export const COR_CONTORNO_PAREDE = 0x1c1c22; // o contorno escuro em volta
export const ALFA_COLUNA = 0.9; // a opacidade do preenchimento da coluna
// PORTAS e JANELAS (08/12/2026): a porta é um traço cinza CLARO (aberta: bem transparente); a janela, azul de vidro e mais fina. As duas com o contorno escuro.
export const COR_PORTA = 0x8b5a2b; // MARROM, de madeira (08/12/2026, pedido do dono; era cinza claro)
export const ALFA_PORTA_ABERTA = 0.35;
export const COR_JANELA = 0xc4ecf7; // COR DE VIDRO (08/12/2026, pedido do dono): azul bem claro, com o miolo um pouco transparente (ALFA_JANELA)
export const ALFA_JANELA = 0.7;
export const TOLERANCIA_PORTA = 0.5; // (em casas) o botão direito a menos disto de uma porta oferece "Abrir porta" / "Fechar porta"
export const COR_AREA_VISIVEL = 0x3ec7e0;
export const COR_LUZ = 0xffe066; // os FOCOS DE LUZ: amarelo claro de lâmpada (pedido do dono, 08/12/2026; antes cinza claro 0xf2f2f6)
export const ALFA_AREA_VISIVEL = 0.2;
export const TOLERANCIA_DO_CONTORNO = 0.5; // (em pontinhos, 1/8 de casa) o quanto a beira da área visível pode se afastar da escadinha ao virar linhas retas (tabuleiro/contornos.ts)
export const ALFA_BORDA_AREA_VISIVEL = 0.9; // o CONTORNO da área visível (forte; pedido do dono, 08/12/2026): uma linha de verdade sobre a beira (tabuleiro/contornos.ts)
export const RAJADA_PINGS = 3; // LIMITE ANTI-SPAM dos pings: quantos cabem de uma vez... (19/11/2026: o dono achou que "5 por segundo" parecia SEM limite; apertado para 3 de rajada)
// --- MOVER O TOKEN PELA RÉGUA (19/11/2026): o token desliza pelo caminho medido, com uma paradinha em cada ponto fixado com o botão direito ---
export const MS_DESLIZE_PADRAO = 240; // quanto dura o deslize de um token quando a posição dele muda por fora (outro jogador o moveu)
export const MS_POR_CASA_DO_DESLIZE = 130; // andando pela régua: quanto tempo cada casa de distância leva...
export const MS_DESLIZE_MIN = 220; // ...nunca menos que isto (um trecho curto ainda se vê)...
export const MS_DESLIZE_MAX = 900; // ...nem mais que isto (um trecho longo não demora demais)
export const MS_PAUSA_NO_PONTO_DA_REGUA = 450; // a paradinha em cada ponto fixado (botão direito) antes de seguir
export const MS_MIN_ENTRE_PINGS = 250; // INTERVALO MÍNIMO entre um ping e o seguinte (19/11/2026: "um mini delay de um ping a outro"): um ping logo depois de outro é ignorado em silêncio e não gasta a rajada
export const MS_PAGINA_PARADA = 700; // se a tela ficou sem desenhar quadros por mais que isto (alt-tab, aba oculta, janela minimizada), os pings que chegam NÃO são mostrados (senão, ao voltar, apareceriam todos de uma vez)
export const MS_RECARGA_PING = 500; // ...e depois vale 1 ping a cada meio segundo (= 2 por segundo, sustentado). Quem passa disso é ignorado no servidor e AVISADO ("Calma!"). A Riot não publica o limite do League of Legends.
export const MS_ENTRE_ENVIOS_REGUA = 30; // o servidor ignora uma atualização da régua de quem acabou de mandar outra (o navegador manda a cada MS_ENVIO_REGUA)
export const MS_ENVIO_REGUA = 70; // com a régua à vista, o navegador a manda aos outros no máximo a cada tanto (e sempre manda o último estado)
// --- ÁREAS DE EFEITO (19/11/2026; geometria em areas.ts, desenho em tabuleiro/formaDeArea.ts, ferramenta em tabuleiro/area.ts, painel em ui/painelArea.ts) ---
/** As formas de área, na ordem em que aparecem no painel e no menu. `circulo` é a ESFERA do livro (o cilindro, visto de cima, é o mesmo círculo). */
export const FORMAS_DE_AREA = ["cone", "linha", "circulo", "cubo", "emanacao"] as const;
/** Os dados de cada forma: o nome, o que o tamanho significa (o rótulo do campo), a dica e os tamanhos PRONTOS (em metros: os do livro, em múltiplos de 1,5 m). `padrao` é o tamanho inicial, em casas. */
export const DADOS_DAS_FORMAS_DE_AREA: Record<(typeof FORMAS_DE_AREA)[number], { nome: string; medida: string; dica: string; padrao: number; prontos: number[] }> = {
    cone: { nome: "Cone", medida: "Comprimento", dica: "Cone: abre em leque de 90° a partir de um ponto; na ortogonal vira um losango e na diagonal um triângulo (a diagonal conta 1,5 casa). Clique na ponta (num canto ele sai na diagonal, no meio da borda sai de frente) e depois na direção.", padrao: 3, prontos: [4.5, 9, 13.5, 18] },
    linha: { nome: "Linha", medida: "Comprimento", dica: "Linha reta de 1 casa (1,5 m) de largura; na diagonal alcança menos casas. Relâmpago, Sopro em linha. Clique no começo e depois na direção.", padrao: 6, prontos: [9, 18, 30] },
    circulo: { nome: "Esfera", medida: "Raio", dica: "Esfera (burst): octógono ao redor do centro; o tamanho é o RAIO. Bola de Fogo, Nuvem Fétida. Clique no centro (num cruzamento ou no meio de uma casa).", padrao: 4, prontos: [1.5, 3, 6, 9, 12] },
    cubo: { nome: "Cubo", medida: "Lado", dica: "Cubo (quadrado): o tamanho é o LADO. Onda Trovejante, Fúria dos Relâmpagos. Clique onde ele encosta e depois na direção.", padrao: 3, prontos: [1.5, 3, 4.5, 6, 9] },
    emanacao: { nome: "Emanação", medida: "Alcance", dica: "Emanação: sai do corpo de uma criatura em todas as direções até o alcance (auras, como a Aura de Proteção); o corpo também é pintado. Clique na criatura: o token sob o mouse define o tamanho do corpo.", padrao: 2, prontos: [1.5, 3, 4.5, 9] },
};
/** As ÁREAS RÁPIDAS do menu do botão direito (Área ▸): um clique escolhe a forma E o tamanho de uma só vez (os mais clássicos do livro; o tamanho é em metros). */
export const AREAS_RAPIDAS: { nome: string; forma: (typeof FORMAS_DE_AREA)[number]; metros: number }[] = [
    { nome: "Bola de Fogo", forma: "circulo", metros: 6 }, // esfera de 6 m de raio (20 pés)
    { nome: "Mãos Flamejantes", forma: "cone", metros: 4.5 }, // cone de 4,5 m (15 pés)
    { nome: "Relâmpago", forma: "linha", metros: 30 }, // linha de 30 m (100 pés)
    { nome: "Onda Trovejante", forma: "cubo", metros: 4.5 }, // cubo de 4,5 m (15 pés)
    { nome: "Aura de 3 m", forma: "emanacao", metros: 3 }, // emanação de 3 m (10 pés)
];
/** A EMANAÇÃO DO TOKEN (19/11/2026): um token pode emanar uma área semitransparente (uma aura) a partir do corpo dele, que o acompanha. O maior alcance (em casas), os limites da transparência e os valores de abertura. */
export const MAX_EMANACAO_TOKEN = 20; // 30 m
export const ALFA_MIN_EMANACAO = 0.01; // a transparência vai de 99% (quase invisível)...
export const ALFA_MAX_EMANACAO = 1; // ...até 0% (opaca)
export const EMANACAO_INICIAL_TOKEN = { casas: 2, cor: 0x42a5f5, alfa: 0.25 }; // ao ligar a emanação num token: 3 m, azul, bem leve
export const MAX_TAMANHO_AREA = 40; // o maior tamanho de uma área, em casas (60 m)
export const MAX_TAMANHO_DA_CRIATURA_NA_AREA = 4; // o corpo de uma emanação vai de 1×1 a 4×4 casas (como os tokens)
export const ALFA_PREENCHIMENTO_AREA = 0.34; // a opacidade de abertura das casas pintadas de uma área (a pessoa a muda no painel, de ALFA_MIN_AREA a ALFA_MAX_AREA)
export const ALFA_MIN_AREA = 0.01; // a mais transparente (99% de transparência)
export const ALFA_MAX_AREA = 1; // a mais opaca (0% de transparência)
export const ALFA_PREVIA_AREA = 0.5; // a das casas de uma área ainda sendo posicionada (um pouco mais forte, para se ver bem)
export const ESPESSURA_CONTORNO_AREA = 3; // a linha em volta da área, em pixels do mundo (cresce com o zoom, como os desenhos)
export const PX_MIN_ARRASTO_AREA = 8; // soltar o botão depois de andar pelo menos isto (px da tela) já FIXA a área (arrastar e soltar); soltar antes, espera o 2º clique
// Os TIPOS DE PING. O "comum" é só um ponto (na cor do desenho de quem pinga); os especiais têm um SÍMBOLO (um SVG de `public/images/svgs/pings/`), um NOME, uma COR fixa e uma dica.
// Para criar um tipo novo: o SVG na pasta + uma entrada aqui (e, se quiser na roda, uma linha em `LADOS_DA_RODA_DE_PING`, em ui/rodaPing.ts). O menu, a roda e o mapa se montam desta tabela.
export const FORMAS_ESPECIAIS_DE_PING = ["sumiu", "perigo", "avancar", "ajuda", "agrupar", "alvo", "atacar", "recuar", "armadilha", "investigar", "tesouro", "cura"] as const; // (a ORDEM é a do submenu)
export const FORMAS_DE_PING = ["comum", ...FORMAS_ESPECIAIS_DE_PING] as const;
export const DADOS_DAS_FORMAS_DE_PING: Record<(typeof FORMAS_ESPECIAIS_DE_PING)[number], { nome: string; cor: number; arquivo: string; dica: string }> = {
    sumiu: { nome: "Sumiu", cor: 0xffd54f, arquivo: "interrogacao", dica: "Sumiu: alguém ou algo sumiu daqui (? amarelo)" },
    perigo: { nome: "Perigo", cor: 0xe53935, arquivo: "perigo", dica: "Perigo: há ameaça mortal aqui (caveira vermelha)" },
    avancar: { nome: "Avançar", cor: 0x43a047, arquivo: "avancar", dica: "Avançar: vamos para lá (setas verdes)" },
    ajuda: { nome: "Ajuda", cor: 0x42a5f5, arquivo: "escudo", dica: "Ajuda: preciso de ajuda ou de proteção aqui (escudo azul)" },
    agrupar: { nome: "Agrupar", cor: 0x7c4dff, arquivo: "agrupar", dica: "Agrupar: venham todos para cá (violeta)" },
    alvo: { nome: "Alvo", cor: 0xff5252, arquivo: "alvo", dica: "Alvo: foquem este inimigo (mira vermelha)" },
    atacar: { nome: "Atacar", cor: 0xec407a, arquivo: "atacar", dica: "Atacar: ataquem aqui (rosa)" },
    recuar: { nome: "Recuar", cor: 0xff7043, arquivo: "recuar", dica: "Recuar: voltem, saiam daí (laranja-avermelhado)" },
    armadilha: { nome: "Armadilha", cor: 0xab47bc, arquivo: "armadilha", dica: "Armadilha: desconfio deste ponto (roxo)" },
    investigar: { nome: "Investigar", cor: 0x26c6da, arquivo: "investigar", dica: "Investigar: olhem este detalhe (ciano)" },
    tesouro: { nome: "Tesouro", cor: 0xffc400, arquivo: "tesouro", dica: "Tesouro: algo valioso aqui (dourado)" },
    cura: { nome: "Cura", cor: 0x00e676, arquivo: "cura", dica: "Cura: preciso de cura ou de ajuda (coração verde)" },
};
export const RAIO_RODA_PING = 112; // a distância (px) do centro da roda de pings até o centro de cada lado
export const COR_DA_MEDIDA_PADRAO = 0xe8e8f0; // a cor da régua enquanto nenhuma cor de desenho foi escolhida (cinza claro; era dourada até 06/12/2026: o dono tirou o dourado do site)
export const MARGEM_SETA_PING = 34; // a seta do ping fora da tela fica a este tanto (px) da borda da área livre
export const PX_ABRIR_RODA_PING = 18; // com o Shift apertado, o mouse precisa andar este tanto (px) para a RODA DE PINGS abrir (menos que isso é um clique: ping comum)
export const PX_ZONA_MORTA_RODA_PING = 30; // dentro deste raio (px) do centro da roda, soltar faz o ping COMUM; fora dele vale o lado para onde o mouse aponta
export const MS_SUBIDA_PING = 560; // o símbolo do ping SOBE do chão (do ponto clicado para cima) neste tempo, com um pulinho no fim
export const ALTURA_SIMBOLO_PING = 46; // a altura do símbolo do ping NA TELA (px; não muda com o zoom)
export const MS_PING_VISIVEL = 3200; // quanto tempo o anel do ping pulsa no mapa
export const MS_SETA_PING = 4500; // quanto tempo a SETA fica na borda da tela quando o ping caiu fora da tela
export const MAX_PONTOS_REGUA = 30; // quantos pontos (início + curvas) cabem numa medida da régua

// --- Desenho (lápis, borracha e formas: elipse, retângulo e triângulo, só contorno) ---
export const ESPESSURA_DESENHO = 4; // espessura do traço, em pixels do MUNDO (cresce e encolhe com o zoom)
export const RAIO_BORRACHA = 14; // raio da borracha, em pixels de TELA (não muda com o zoom)
export const DISTANCIA_MIN_PONTO = 3; // o lápis só grava um novo ponto a cada tantos pixels do mundo
export const TAMANHO_MIN_FORMA = 6; // formas menores que isto (pixels do mundo) são cliques e não viram desenho
export const COR_INICIAL_DESENHO = 0xff5a5f; // (paleta viva de 17/11/2026: coral-vermelho)
// Cores prontas do painel de desenho (além do seletor de cor livre).
// As amostras são: uma PILHA das últimas cores usadas (a mais recente primeiro), que começa com estas,
// seguida de duas cores FIXAS (branco e preto). A pilha tem sempre o mesmo tamanho: ao entrar uma
// cor nova, a mais antiga sai.
export const CORES_RECENTES_INICIAIS = [0xff5a5f, 0xff9f43, 0xffd23f, 0x7ed957, 0x3ec7e0, 0x9b7bff]; // (cores vivas, que aparecem bem sobre o mapa; pedido do dono, 17/11/2026)
export const CORES_FIXAS_DESENHO = [0xffffff, 0x000000];

// --- Chat ---
export const AUTOR_PROVISORIO = "Você"; // nome nas mensagens enquanto não há contas de usuário
export const MAX_MENSAGENS_CHAT = 100; // quantas mensagens são guardadas (as mais antigas saem)
export const MAX_CARACTERES_MENSAGEM = 72; // limite de caracteres de uma mensagem
export const DURACAO_ANIMACAO_CHAT = 320; // ms: a mensagem nova entra e as outras deslizam para a direita

// --- Rede (protótipo do servidor; ver servidor/servidor.ts e src/protocolo.ts) ---
export const PORTA_SERVIDOR = 3737; // porta do servidor (o Vite, no desenvolvimento, repassa o endereço /ws para ela). Incomum de propósito: a 3000 costuma estar ocupada por outros projetos
export const MAX_CARACTERES_APELIDO = 20; // o apelido de quem entra na mesa é cortado a este tamanho
export const TAMANHO_MAX_MENSAGEM_REDE = 262144; // bytes (256 KB): o servidor recusa mensagens maiores que isto. Tem de caber a imagem de um token (até MAX_CARACTERES_IMAGEM_TOKEN = 150 mil caracteres) e o texto de uma ficha no pior caso (25000 caracteres de controle viram "\u0001", 6 bytes cada: ~150 KB)
export const MAX_MENSAGENS_POR_SEGUNDO = 40; // por conexão: o excesso é ignorado (e quem insiste é desconectado)
export const MS_ESPERA_GRAVACAO_TOKEN = 300; // o servidor espera este tempo antes de gravar a posição de um token que andou (vários movimentos seguidos viram uma gravação só)
export const SEGUNDOS_PARA_ENTRAR = 5; // quem conecta e não se apresenta ("entrar") neste tempo é desconectado
export const SEGUNDOS_BATIMENTO = 15; // o servidor "chama" cada conexão (ping) a cada tanto tempo; quem não responde até a próxima chamada é considerada caída e sai da lista de online

// --- Dados (a barra de dados ao lado do chat) ---
export const DADOS_DISPONIVEIS = [4, 6, 8, 10, 12, 20, 100, 1000]; // d4, d6, d8, d10, d12, d20, d100, d1000
export const DADO_INICIAL = 20; // dado escolhido ao abrir
export const MAX_QUANTIDADE_DADOS = 99; // quantos dados de uma vez (mínimo 1)
export const MAX_MODIFICADOR_DADOS = 99; // o modificador vai de -99 a +99
// As POSIÇÕES dos deslizantes de quantidade e modificador do painel Dados (3ª rodada de 09/12/2026, pedido do dono: "as primeiras casas são as pequenas: 1 a 10, 20,
// 30, 40"). Valores maiores (até os máximos acima) se digitam no campo.
export const ESCALA_QUANTIDADE_DADOS: readonly number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40];
export const ESCALA_MODIFICADOR_DADOS: readonly number[] = [-40, -30, -20, -10, -9, -8, -7, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30, 40];
export const MAX_DADOS_NO_CARTAO = 12; // o cartão do chat mostra no máximo estes dados individuais (e "…")

// --- Zoom --- (1 = 100%). Cada clique multiplica/divide por PASSO_ZOOM.
export const ZOOM_MIN = 0.2;
export const ZOOM_MAX = 3;
export const PASSO_ZOOM = 1.25;
/** Ctrl + roda do mouse: cada unidade de rolagem multiplica o zoom por e^(-delta × isto). 0,001 faz um "clique" da roda (100) valer ~1,1× (mais suave que o PASSO_ZOOM; era 0,002, forte demais para o dono). */
// --- STATUS do token (as barras embaixo dele no tabuleiro: HP e outras) ---
/** Quantos status (barras) um token pode ter. */
export const MAX_STATUS_TOKEN = 20;
/** Quantas barras a "Prévia das barras" (embaixo da prévia do token, na bolsa em tela cheia) mostra: só as primeiras, para a prévia ter altura fixa e não empurrar a lista de tokens. */
export const BARRAS_NA_PREVIA_STATUS = 3;

// --- AÇÕES dos tokens (Dano, Cura e as que o dono criar): mudam o valor de um status de uma peça (ex.: tirar PV) ---
/** Quantas ações a mesa pode ter. */
export const MAX_ACOES_MESA = 12;
/** Tamanho máximo do nome de uma ação (ex.: "Dano", "Cura", "Veneno"). */
export const MAX_CARACTERES_NOME_ACAO = 20;
/** Tamanho máximo do texto do valor de uma ação (um número, ou dados como "2d6+3"). */
export const MAX_CARACTERES_QUANTIA_ACAO = 40;
/** O maior valor que uma ação pode somar ou tirar de uma vez. */
export const MAX_QUANTIA_ACAO = 1_000_000;
/** O TAMANHO da coluna da direita (chat e bolsa), que a pessoa ajusta arrastando o canto de cima à esquerda (pedido do dono, 17/11/2026): largura e altura mínimas (para o layout não quebrar) e a largura máxima. */
export const LARGURA_MIN_COLUNA = 260;
export const LARGURA_MAX_COLUNA = 720;
export const ALTURA_MIN_COLUNA = 280;
export const CHAVE_TAMANHO_COLUNA = "tabuleirinho.coluna.tamanho";
/** A régua só aparece depois de o mouse andar pelo menos isto (px da tela) com o botão apertado: um clique simples não desenha nada (pedido do dono, 17/11/2026: dá a ideia de que é preciso ARRASTAR para medir). */
export const PX_MIN_ARRASTO_REGUA = 4;
/** DESENHOS COMPARTILHADOS (17/11/2026): quantos desenhos um mapa guarda no servidor, quantos pontos tem um traço do lápis e até onde (em casas) um ponto pode ir (o tabuleiro tem no máximo 100 casas de lado). */
export const MAX_DESENHOS_POR_MAPA = 3000;
export const MAX_PONTOS_DO_TRACO = 1500;
export const LIMITE_COORDENADA_DESENHO = 300;
/** Quantas ações de desenho a pessoa consegue desfazer com Ctrl+Z (e refazer com Ctrl+Y). */
export const MAX_HISTORICO_DESENHO = 100;
/** Quantos tokens uma ação em ÁREA (dano, cura ou condição em vários tokens selecionados) pode atingir de uma vez. */
export const MAX_TOKENS_ACAO_EM_GRUPO = 50;
/** Tamanho máximo do NOME de um status (ex.: "HP", "Mana"). */
export const MAX_CARACTERES_NOME_STATUS = 12;
/** O status que todo token novo tem: a barra de vida "HP", que lê a variável PV:: da ficha atribuída ao token. */
export const STATUS_PADRAO_NOME = "HP";
export const STATUS_PADRAO_VARIAVEL = "PV";
export const COR_STATUS_HP = 0x4cd17a;
// AS BARRAS DE FÁBRICA de uma mesa NOVA com os exemplos (4º ajuste de 06/12/2026, pedido do dono): uma de JOGADOR (verde, para os tokens do grupo "Jogador"; todos veem)
// e uma de MONSTRO (vermelha, para os tokens SEM grupo; só o mestre vê). As duas leem PV, mostram os números, ficam EM CIMA, sem o nome, e recebem o dano arrastado.
export const COR_STATUS_JOGADOR = COR_STATUS_HP; // verde
export const COR_STATUS_MONSTRO = 0xe5484d; // vermelho
export const NOME_GRUPO_JOGADOR = "Jogador"; // o grupo dos personagens de JOGADOR (as barras de fábrica e os exemplos usam este grupo; o modo local também)
export const COR_GRUPO_JOGADOR = 0x3498db; // azul
/** As cores oferecidas ao criar um status novo (a próxima que ainda não está em uso). */
export const CORES_STATUS = [0x4cd17a, 0x4f8cff, 0xff9f43, 0xb05ce8, 0xf5b83d, 0xe5484d];
/** A barra no tabuleiro: altura e vão entre uma barra e a próxima (em pixels do mundo, antes do zoom). */
export const ALTURA_BARRA_STATUS = 8; // barras FINAS (já foram 14 e 10; pedido do dono): o número "100/100" ainda cabe DENTRO dela, com a letra pequena
export const TAMANHO_NUMERO_BARRA = 13; // tamanho da letra do número e do nome da barra (era 16; o texto é feito com o dobro e reduzido à metade, então fica nítido)
export const VAO_BARRA_TOKEN = 1; // px entre a BORDA do círculo do token e a primeira barra (a barra encosta no círculo, não no bloco)
export const VAO_BARRA_STATUS = 2;

/** Duplo clique num token do tabuleiro: o 2º aperto no mesmo token vale se vier em até isto (ms) e com o mouse parado (até PX_DUPLO_CLIQUE pixels de tela). */
export const MS_DUPLO_CLIQUE = 400;
export const PX_DUPLO_CLIQUE = 5;
export const SENSIBILIDADE_ZOOM_RODA = 0.001;

// --- Câmera ---
// A câmera deixa sobrar, além da borda do mapa, NO MÁXIMO este tanto de espaço vazio (em pixels de TELA, em cada eixo; pedido do dono, 18/11/2026: "menos espaço livre além do mapa").
// Um pouco mais que a largura de cada painel lateral (~340 px), para dar para tirar a borda do mapa de trás deles. Quanto MENOR o número, mais presa a câmera fica ao mapa.
export const MARGEM_LIVRE_CAMERA = 360;
// Ao "ajustar à tela", sobra esta folga (px) de cada lado do tabuleiro.
export const MARGEM_AJUSTE = 24;
export const MS_SUAVIZAR_CAMERA = 70; // o deslize da câmera (setas e inércia do arrasto): a cada instante ela anda a fração `1 - e^(-tempo / isto)` do que falta. Menor = mais seco, maior = mais "mole"
export const FATOR_INERCIA_PAN = 110; // ao SOLTAR um arrasto em movimento, a câmera ainda desliza: velocidade (px por ms) × isto = distância (px) que falta percorrer
export const MS_JANELA_VELOCIDADE_PAN = 90; // a velocidade do arrasto é medida nos últimos ms; se o mouse ficou parado antes de soltar, não há inércia
export const VELOCIDADE_MIN_INERCIA_PAN = 0.15; // px por ms: abaixo disto soltar não desliza (um arrasto lento e preciso pára onde parou)

// --- Tokens ---
export const TAMANHO_MIN_TOKEN = 1; // um token ocupa no mínimo 1x1 casa
export const TAMANHO_MAX_TOKEN = 4; // e no máximo 4x4 casas
export const FOLGA_TOKEN = 6; // espaço (px) entre o círculo do token e a borda do bloco
export const MAX_TOKENS = 100; // quantos tokens (os da BOLSA, os "modelos") a mesa aceita
export const MAX_PECAS = 300; // quantas PEÇAS (as cópias temporárias que ficam no tabuleiro, feitas ao arrastar um token da bolsa) a mesa aceita
export const MAX_CARACTERES_NOME_TOKEN = 20; // o nome do token é cortado a este tamanho

// --- Fichas (documentos de texto guardados no servidor; ver estado.ts e servidor/fichas.ts) ---
export const ATRASO_ROLAGEM_MS = 100; // pausa curta (pedido do dono) entre pedir uma rolagem (dados ou ficha) e o resultado aparecer no chat. Os testes zeram isto pelo gancho do `npm run dev`
// LIMITE ANTI-SPAM por pessoa (balde que enche aos poucos; ver limite.ts). O SERVIDOR faz valer; o navegador só avisa. Valores escolhidos pelo Claude (ajuste à vontade):
export const RAJADA_ROLAGENS = 5; // quantas rolagens (dados e fichas, juntas) cabem de uma vez (o dono pediu 5)...
export const MS_RECARGA_ROLAGEM = 1000; // ...e depois vale 1 rolagem a cada tanto
export const RAJADA_CHAT = 5; // quantas mensagens de chat de uma vez...
export const MS_RECARGA_CHAT = 2000; // ...e depois vale 1 mensagem a cada tanto
export const MAX_GRUPOS = 50; // quantos grupos (de tokens e fichas) a mesa aceita
export const MAX_NIVEIS_PASTA = 3; // quantos níveis de pasta dentro de pasta (\Monstros\Goblins\Chefes = 3): a raiz não conta
export const MAX_PASTAS = 300; // quantas PASTAS (de tokens e de fichas, somadas) a mesa aceita
export const MAX_CARACTERES_NOME_PASTA = 40;
export const TAMANHO_MAX_ARQUIVO_PASTA = 4 * 1024; // bytes: o arquivo de uma pasta é pequeno (id, nome, tipo, pai)
export const MAX_CARACTERES_NOME_GRUPO = 20; // nome do grupo (aparado e cortado a isto)
export const COR_INICIAL_GRUPO = 0x4f8cff; // a cor sugerida ao criar um grupo (as amostras são as de CORES_TOKEN)
export const TAMANHO_MAX_ARQUIVO_GRUPO = 4096; // bytes: ao ligar, o servidor ignora arquivos de grupo maiores que isto
// --- A BIBLIOTECA DE MAPAS (imagens que o MESTRE envia ao servidor; todos veem o mapa atual) ---
export const MAX_BYTES_MAPA = 20 * 1024 * 1024; // bytes: o servidor RECUSA uma imagem de mapa maior que isto (20 MB; antes 10 MB, pedido do dono, 18/11/2026), antes mesmo de lê-la inteira
export const LADO_MAPA_RECOMENDADO = 8192; // pixels: acima disto o mapa é "grande demais": muitas placas de vídeo o reduzem e ele pesa no desempenho; a aba Mapas recomenda excluir (só um aviso, o limite de verdade é o de baixo)
export const LADO_MINIATURA_MAPA = 320; // pixels: o maior lado da miniatura de um mapa na aba Mapas (só o mestre a vê; o navegador a gera reduzindo a imagem que baixou)
export const MAX_LADO_MAPA = 12600; // pixels: o lado maior de um mapa (lido no cabeçalho da imagem); acima disto muitas placas de vídeo não conseguem desenhar a textura, e uma imagem pequena em bytes pode ter bilhões de pixels
export const MAX_MAPAS = 40; // quantos mapas a biblioteca guarda
/** Por quanto tempo o mestre pode DESFAZER a exclusão de um mapa (o servidor guarda uma cópia na memória: imagem, cena, fog e peças). O aviso com "Desfazer" dura o mesmo. */
export const SEGUNDOS_DESFAZER_MAPA = 15;
/** Quantas exclusões de mapa o servidor guarda ao mesmo tempo para o Desfazer (cada uma tem a imagem inteira na memória). */
export const MAX_MAPAS_PARA_DESFAZER = 3;
export const MAX_BYTES_TOTAL_MAPAS = 400 * 1024 * 1024; // bytes: a soma de todos os mapas guardados (o disco do dono do servidor não enche por abuso)
export const MAX_CARACTERES_NOME_MAPA = 40; // o nome que se dá a um mapa (só texto)
export const MAX_FICHAS = 200; // quantas fichas a mesa aceita
export const MAX_CARACTERES_NOME_FICHA = 40; // o nome da ficha é cortado a este tamanho
export const MAX_ABAS_FICHA = 8; // quantas ABAS (páginas) uma ficha pode ter (era 6 até 08/12/2026, pedido do dono): continua sendo UM arquivo só em dados/fichas
export const MAX_FICHAS_FIXADAS = 5; // quantas janelas de ficha podem estar FIXADAS ao mesmo tempo (fora elas, ainda cabe mais uma janela solta, que troca de ficha)
/** Quantos ÍCONES de tokens a janela da ficha mostra ao lado do nome (os tokens ligados a ela); passando disso, os primeiros e um "+N". */
export const MAX_ICONES_TOKENS_NA_FICHA = 4;
// O AVISO da janela da ficha é um TOAST dentro do texto, que some sozinho (08/12/2026, pedido do dono). Os ERROS ficam mais tempo: costumam ser mais longos de ler.
export const TEMPO_TOAST_FICHA_MS = 3500; // aviso comum ("Ficha salva.", "rolada: veja o resultado no chat")
export const TEMPO_TOAST_FICHA_ERRO_MS = 6000; // aviso de erro (em vermelho)
export const MAX_CARACTERES_NOME_ABA_FICHA = 20; // o nome de uma aba é cortado a este tamanho (vazio vira "Página N")
export const MAX_CARACTERES_TEXTO_FICHA = 25000; // o texto de uma ficha (cerca de 8 páginas de Word) é a SOMA de todas as abas; passar disto é recusado (não é cortado, para não perder o fim sem avisar)
export const TAMANHO_MAX_ARQUIVO_TOKEN = 262144; // bytes (256 KB): ao ligar, o servidor ignora arquivos de token maiores que isto. Tem de caber a imagem máxima (150 mil caracteres) e o resto
export const TAMANHO_MAX_ARQUIVO_FICHA = 131072; // bytes (128 KB): ao ligar, o servidor ignora arquivos de ficha maiores que isto (alguém pode ter mexido na pasta). Tem de caber o texto máximo: 25000 caracteres valem até ~75 KB em UTF-8

// --- Variáveis e fórmulas das fichas (ver formulas.ts). Limites de SEGURANÇA: o texto vem de jogadores e o servidor também o analisa ---
export const MAX_CARACTERES_FORMULA = 200; // uma fórmula ou o valor de uma variável (ex.: "1d20 + MOD_FOR + PROF")
export const MAX_CARACTERES_NOME_VARIAVEL = 30; // o nome de uma variável (ex.: "MOD_FOR")
export const MAX_CARACTERES_NOME_ROLAGEM = 60; // o nome de uma rolagem, entre parênteses (ex.: "Ataque com espada")
export const MAX_VARIAVEIS_POR_FICHA = 100; // além destas, as linhas "NOME:: valor" são ignoradas (limita o trabalho por ficha)
export const MAX_ROLAGENS_POR_FICHA = 100; // idem para as rolagens "(Nome)[fórmula]"
export const MAX_CARTOES_POR_FICHA = 40; // idem para os CARTÕES (Nome)"""texto""" (magias, itens...): além destes, são ignorados
export const MAX_CARACTERES_CARTAO = 3000; // o texto de dentro das aspas triplas de UM cartão (maior que isto, o cartão dá erro e não vai ao chat)
export const MAX_EXPRESSOES_POR_CARTAO = 20; // quantos [cálculos ou rolagens] cabem dentro de UM cartão (cada um é calculado/rolado quando o cartão vai ao chat)
export const MAX_PROFUNDIDADE_FORMULA = 50; // profundidade da conta (cada parêntese aninhado conta 4: cabem 12 níveis)
export const MAX_VALOR_VARIAVEL_QUE_MUDA = 999_999_999; // as variáveis que MUDAM durante o jogo ("OURO::0:150:999999999"): mínimo, inicial e máximo ficam entre -999.999.999 e +999.999.999
export const MAX_VALOR_FORMULA = 1_000_000_000; // nenhum número (nem resultado de conta) pode passar disto: evita estouro e números absurdos

// --- Imagem do token ---
// A imagem escolhida é RECORTADA e REDUZIDA na hora (como um "print"): só essa miniatura é guardada,
// e a foto original é descartada. A imagem fica POR CIMA do preenchimento (as partes transparentes
// mostram a cor de preenchimento) e a borda colorida fica por cima de tudo.
export const TAMANHO_IMAGEM_TOKEN = 256; // lado (px) da miniatura guardada (um token 4×4 mede ~244 px no zoom 100%)
export const QUALIDADE_IMAGEM_TOKEN = 0.85; // qualidade do WebP (0 a 1): menor = arquivo mais leve
export const MAX_CARACTERES_IMAGEM_TOKEN = 150_000; // tamanho máximo do texto da miniatura ("data:image/webp;base64,...")
export const LARGURA_BORDA_TOKEN = 3; // espessura (px) da borda do token (a mesma com ou sem imagem)
export const COR_BORDA_INICIAL_TOKEN = 0xffffff; // cor da borda marcada ao abrir a bolsa (branco, como sempre foi)
export const LADO_MAX_EDICAO_IMAGEM = 2450; // fotos maiores são reduzidas ao abrir o editor (poupa memória)
export const VISAO_RECORTE = 320; // lado (px) da área do editor de recorte
export const DIAMETRO_RECORTE = 280; // diâmetro (px) do círculo de recorte dentro dessa área
// Zoom do recorte: 1 = a imagem mal cobre o círculo. Abaixo de 1 a imagem fica MENOR que o círculo (sobra espaço
// vazio em volta, que sai transparente e herda o preenchimento do token); acima de 1 aproxima.
export const ZOOM_MIN_RECORTE = 1; // (era 0.2: afastar deixava a imagem MENOR que o círculo, com uma moldura da cor do token; agora a imagem sempre PREENCHE o token até a borda, pedido do dono, 17/11/2026)
export const ZOOM_MAX_RECORTE = 6;

// --- Bolsa expandida: criação de tokens ---
// Paleta de cores do token (e dos grupos): cores VIVAS e harmônicas (pedido do dono, 17/11/2026: "cores mais interessantes"): carmim, coral, âmbar, lima, esmeralda, turquesa,
// azul, índigo, violeta e magenta; branco e grafite, fixos, por último.
export const CORES_TOKEN = [
    0xe5484d, 0xff7a45, 0xf5b83d, 0x9bd448, 0x2fc28a, 0x1fb5c9,
    0x4f8cff, 0x7c6cf6, 0xb05ce8, 0xf06aa8, 0xffffff, 0x1f2430,
];
export const COR_INICIAL_TOKEN = 0x4f8cff; // cor marcada ao abrir a bolsa (azul)
export const TAMANHO_INICIAL_TOKEN = 1; // tamanho marcado ao abrir a bolsa (1 = 1×1)

// --- A aba CONDIÇÕES (o mestre cria, edita e exclui condições; ver condicoes.ts e ui/bolsaCondicoes.ts) ---
export const MAX_CONDICOES = 60; // quantas condições a mesa pode ter
export const MAX_CARACTERES_NOME_CONDICAO = 30;
export const MAX_LINHAS_DESCRICAO_CONDICAO = 12; // a descrição (o texto do balão ao passar o mouse) tem uma linha por item
export const MAX_CARACTERES_LINHA_CONDICAO = 300;

// --- Ícones de condições (desenhados em anel na borda do token) ---
// Diâmetro do ícone = TAMANHO_CASA * (BASE + POR_CASA * size): cresce com o token.
// Ex.: token 1x1 -> 0,21 casa (~13 px); token 4x4 -> 0,36 casa (~23 px). (Pedido do dono, 18/11/2026: "diminua bastante": era 0,3 + 0,1 por casa, ~26 px num 1x1 e ~45 px num 4x4.)
export const ICONE_CONDICAO_BASE = 0.16;
export const ICONE_CONDICAO_POR_CASA = 0.05;
// (Pedido do dono, 19/11/2026: as condições saem do ANEL em volta do token e vão para o RODAPÉ do tile, da esquerda para a direita, uma ao lado da outra.)
export const ESPACO_ICONES = 1; // folga (px) entre ícones vizinhos no rodapé
export const MARGEM_ICONES_RODAPE = 2; // folga (px) entre os ícones e as bordas do tile (a de baixo e a da esquerda)
// Quantos ícones cabem no rodapé depende da LARGURA do tile (um 1x1 comporta uns 4; um 4x4, uns 10): com MAIS condições que isso, o último lugar vira um distintivo "+N"
// (N = quantas ficaram de fora). O balão ao passar o mouse sempre lista todas.

// --- Menu do token (botões e painéis que abrem com o clique direito) ---
// Vão (px) entre os botões e o canto superior esquerdo do token: quanto maior, mais longe do token.
export const AFASTAMENTO_OPCOES_TOKEN = 12;
// Vão (px) entre os botões e o painel que eles abrem.
export const DISTANCIA_PAINEL = 6;
// Altura mínima (px) útil de um painel. Se acima dos botões não couber nem isso, o painel vai para baixo.
export const ALTURA_MIN_PAINEL = 140;

// --- Balão com as condições do token (ao passar o mouse) ---
// Altura máxima (px). Com mais condições que cabem, a lista ganha barra de rolagem.
export const ALTURA_MAX_BALAO = 260;
// Altura mínima (px) que o balão mantém ao se espremer para caber acima ou abaixo do token.
export const ALTURA_MIN_BALAO = 90;

// ---------------------------------------------------------------------
// ABA DE NOTAS (06/12/2026): cartas, pergaminhos e anotações (ver src/notas.ts)
// ---------------------------------------------------------------------
export const MAX_TITULO_NOTA = 80; // caracteres do título de uma nota
export const MAX_NOME_NOTA = 80; // caracteres do NOME da nota (o que aparece na lista; sem ele, vale o título: 08/12/2026)
export const MAX_TEXTO_NOTA = 20000; // caracteres do texto de uma nota (a ficha aceita 25000)
export const LIMITE_NOTAS_POR_JOGADOR = 30; // quantas notas um jogador pode ter (o mestre não tem limite)
export const TAMANHO_MAX_ARQUIVO_NOTA = 262144; // bytes (256 KB): ao ligar, o servidor ignora arquivos de nota maiores (20000 caracteres valem até ~60 KB em UTF-8, e o desenho cheio ~80 KB)
// A NOTA DE IMAGEM (08/12/2026, pedido do dono: paisagens, personagens, cidades, itens...): a imagem ENVIADA pelo mestre fica em `dados/notas-imagens/` (servidor/imagensNotas.ts).
export const MAX_BYTES_IMAGEM_NOTA = 10 * 1024 * 1024; // bytes (10 MB): o servidor RECUSA uma imagem de nota maior que isto, antes de lê-la inteira
export const MAX_LADO_IMAGEM_NOTA = 8192; // pixels: o lado maior da imagem (lido no cabeçalho): uma imagem pequena em bytes pode ter bilhões de pixels
export const FRACAO_TELA_JANELA_IMAGEM_NOTA = 0.85; // a janela da nota de imagem se AJUSTA à imagem (pedido do dono, 08/12/2026), ocupando no máximo esta fração da tela (largura e altura)
export const FRACAO_MIN_IMAGEM_NOTA = 0.5; // com texto comprido, a imagem fica com pelo menos esta fração da altura da janela (o resto do texto rola)
export const LARGURA_TEXTO_AO_LADO_NOTA = 340; // px: a coluna do TEXTO ao lado de uma imagem EM PÉ (mais alta que larga), ao ajustar a janela
export const FRACAO_MAX_IMAGEM_AO_LADO_NOTA = 0.7; // a imagem em pé ocupa no máximo esta fração da largura da folha (o resto é do texto); igual ao 70cqw de notas.css
export const MAX_IMAGENS_NOTA = 300; // quantas imagens de nota o servidor guarda
export const MAX_BYTES_TOTAL_IMAGENS_NOTA = 1024 * 1024 * 1024; // bytes (1 GB): o espaço total das imagens de nota
// O DESENHO da nota (06/12/2026, pedido do dono: lápis, borracha e cor). Os pontos são números inteiros numa "folha" de LARGURA_DESENHO_NOTA unidades de largura,
// que se estica na largura da nota (o desenho é o mesmo em qualquer tela); a ALTURA usa a MESMA escala e vai até ALTURA_DESENHO_NOTA (4º ajuste de 06/12/2026, pedido do dono:
// "desenhar em toda a altura da carta, até as bordas": a área de desenho é a nota inteira, e a altura depende do tamanho da janela; antes era uma folha fixa de 800 × 500).
// Os limites seguram o tamanho do arquivo e da mensagem (16000 números ≈ 80 KB).
export const LARGURA_DESENHO_NOTA = 800;
export const ALTURA_DESENHO_NOTA = 4000; // (a altura MÁXIMA: 5 larguras)
export const MAX_TRACOS_NOTA = 500; // quantos traços (lápis ou borracha) um desenho pode ter
export const MAX_NUMEROS_DESENHO_NOTA = 16000; // quantos números (x e y de cada ponto) o desenho inteiro pode ter, somando os traços
export const ESPESSURA_LAPIS_NOTA = 3; // a espessura INICIAL do lápis, em unidades da folha (a pessoa muda na barra de edição: de 1 a ESPESSURA_MAX_LAPIS_NOTA)
export const ESPESSURA_BORRACHA_NOTA = 22; // a espessura INICIAL da borracha (de 1 a ESPESSURA_MAX_NOTA)
export const ESPESSURA_MAX_LAPIS_NOTA = 40; // (era 24; 40 a pedido do dono, 07/12/2026)
export const CHAVE_ESPESSURAS_NOTA = "tabuleirinho.nota.espessuras"; // "lápis,borracha": as espessuras escolhidas no desenho das notas (preferência do navegador)
export const ESPESSURA_MAX_NOTA = 60; // a maior espessura de um traço (a da borracha; o servidor recusa mais que isto)
// A JANELA DA NOTA (3º ajuste de 06/12/2026): o menor tamanho ao redimensionar e onde o navegador lembra o lugar ("x,y", só se a pessoa arrastou) e o tamanho ("largura,altura").
// Sem nada guardado, ela abre GRANDE e no MEIO da tela (notas.css).
// O TAMANHO DA LETRA da nota (5º ajuste de 06/12/2026, pedido do dono: um menu de tamanhos): os que a nota aceita (lista fechada, o servidor confere) e o inicial.
export const TAMANHOS_FONTE_NOTA = [12, 14, 16, 18, 20, 22, 24, 28, 32, 40, 48, 60] as const; // (até 60 a pedido do dono, 07/12/2026; antes até 40)
export const TAMANHO_FONTE_PADRAO_NOTA = 18;
// O ANEL DA VEZ (o token de quem é a vez na iniciativa): amarelo dourado, a única exceção à regra "sem dourado" (pedido do dono, 07/12/2026).
// Um pouco maior que antes (o fio era de 3 a 3 px do token; o brilho, de 9 a 5 px).
export const COR_ANEL_VEZ = 0xffd54f;
export const ANEL_VEZ = { distanciaFio: 4, larguraFio: 4, distanciaBrilho: 7, larguraBrilho: 12 } as const;
export const LARGURA_MIN_JANELA_NOTA = 380;
// Quantos passos o DESFAZER do desenho da nota guarda (Ctrl+Z; 5º ajuste de 06/12/2026).
export const PASSOS_DESFAZER_NOTA = 100;
export const ALTURA_MIN_JANELA_NOTA = 360;
export const CHAVE_LUGAR_JANELA_NOTA = "tabuleirinho.nota.lugar";
export const CHAVE_TAMANHO_JANELA_NOTA = "tabuleirinho.nota.tamanho";
export const DISTANCIA_MIN_PONTO_NOTA = 2; // unidades: um ponto novo só entra no traço se andou pelo menos isto (traços leves, sem pontos repetidos)

// ---------------------------------------------------------------------
// CELULAR (06/12/2026, 1ª etapa do layout do celular: ver ui/celular.ts e os gestos em tabuleiro/interacao.ts)
// ---------------------------------------------------------------------
export const LARGURA_MAX_CELULAR = 700; // px: até esta largura vale o layout de celular (o CSS repete o número no @media)
export const MS_SEGURAR_TOQUE = 550; // segurar o dedo parado por este tempo no mapa = botão DIREITO (menu do mapa ou do token)
export const PX_TOLERANCIA_SEGURAR = 10; // se o dedo andar mais que isto, não é "segurar" (é arrastar)
export const MAX_PESSOAS_NOTA = 50; // quantos jogadores, um a um, podem ganhar acesso a uma nota
export const MAX_ACESSO_RAPIDO = 9; // quantas rolagens cabem no ACESSO RÁPIDO (pedido do dono, 06/12/2026)
export const CHAVE_ONLINE_OCULTO = "tabuleirinho.onlineOculto"; // "1" = a lista de QUEM ESTÁ ONLINE oculta (só a aba da seta, no pé da tela; 08/12/2026)
export const CHAVE_ACESSO_RAPIDO_OCULTO = "tabuleirinho.acessoRapidoOculto"; // "1" = a barra de acesso rápido OCULTA (só o botão da seta); o script do index.html lê a mesma chave antes da 1ª pintura
export const CHAVE_ACESSO_RAPIDO = "tabuleirinho.acessoRapido"; // + "." + o usuário: as rolagens do acesso rápido de cada conta, neste navegador
export const CORES_ACESSO_RAPIDO = [0xe5484d, 0xff7a45, 0xf5b83d, 0x9bd448, 0x2fc28a, 0x1fb5c9, 0x4f8cff, 0x7c6cf6, 0xb05ce8, 0xf06aa8]; // as cores FIXAS de um espaço do acesso rápido (as de CORES_TOKEN, sem o branco e o preto)
// AS CORES DOS CARTÕES da ficha (08/12/2026, pedido do dono: "cores predefinidas iguais às da barra rápida"): as MESMAS de CORES_ACESSO_RAPIDO, cada uma com o NOME
// que se escreve no cartão: `(Bola de Fogo){vermelho}"""texto"""`. Sem marca, o cartão fica com o verde-água de sempre.
export const NOMES_CORES_CARTAO = ["vermelho", "laranja", "amarelo", "lima", "verde", "ciano", "azul", "anil", "roxo", "rosa"] as const;
export const CORES_CARTAO: readonly { nome: string; cor: number }[] = NOMES_CORES_CARTAO.map((nome, i) => ({ nome, cor: CORES_ACESSO_RAPIDO[i] }));
export const ALFA_COR_ACESSO_RAPIDO = 0.5; // a MESMA transparência para todas as cores do acesso rápido (o fundo escuro aparece por trás e o nome continua legível)
