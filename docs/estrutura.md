# Estrutura do código

Movido do `CLAUDE.md` da raiz em 28/11/2026. O que cada arquivo de `src/` e `servidor/` faz. Ao criar, renomear ou dividir um módulo, atualizar esta lista.

```
main.ts               só cria os módulos e os liga (sem lógica; no modo online também aplica os eventos do servidor)
estilos.css           só a lista de `@import` dos arquivos de `src/css/` (a ORDEM importa: cada arquivo é um trecho contíguo do CSS, não reordene sem conferir a tela; o antigo `base.css` já foi dividido em `base`, `pilha`, `painelDesenho`, `chatColuna`, `dados`, `chatMensagens`, `canto`, `bolsa`, `status`, `bolsaAbas` e `chatCartaoFicha`; para achar uma regra: `grep -n "#id" src/css/*.css`), carregado pelo index.html por <link>; o Vite o empacota
protocolo.ts          COMPARTILHADO: o formato das mensagens da rede (pedidos e eventos) e `lerPedido`, que confere a forma de cada pedido
rede.ts               a conexão WebSocket do navegador com o servidor (só no modo online; conecta com `?token=` da sessão e, se o servidor recusa, devolve o motivo e volta ao login)
sessao.ts             o token de login guardado no navegador (localStorage ou sessionStorage), `modoOnline()` e o cabeçalho `Authorization` dos pedidos HTTP
config.ts             todas as constantes (tamanho da casa, limites de zoom, ícones, menus, balão...)
condicoes.ts          as CONDIÇÕES: o catálogo de fábrica (18) e a lista EM USO, que o mestre edita (criar, editar, excluir: `definirCondicoes`, `limparCondicao(s)`, `ordenarCondicoes`); COMPARTILHADO com o servidor, só dados, sem PixiJS
visao.ts              COMPARTILHADO (também as PAREDES e a ÁREA VISÍVEL, 07/12/2026: a linha de visão cortada por elas, `mascaraDeVisao` com `bloqueio`; a limpeza das paredes vindas de fora): a VISÃO NO ESCURO (sistema de visão, 07/12/2026): a fonte de visão de um token (VISAO_NOTURNA, em metros, a partir da borda), a máscara do que se vê (o formato da do fog, 1 = vê), o EXPLORADO e a limpeza das fontes que vêm da rede. O servidor decide com ela (servidor/visao.ts); o navegador só desenha (tabuleiro/fog.ts)
contornos.ts          COMPARTILHADO (desde 11/12/2026; antes em tabuleiro/): BORDA DA ÁREA VISÍVEL (08/12/2026): a beira da máscara vira LAÇOS de linhas (degraus viram chanfros, cantos de sala ficam, Douglas-Peucker); funções puras. Usada pela borda desenhada (tabuleiro/paredes.ts) e pelo polígono de visão (visao.ts), para a luz parar na mesma linha reta
areas.ts              COMPARTILHADO: a geometria das ÁREAS DE EFEITO (as casas que cada forma cobre, o encaixe da origem, o contorno) e a EMANAÇÃO DO TOKEN (`EmanacaoDoToken`, `limparEmanacao`); sem PixiJS
notas.ts              (COMPARTILHADO) as NOTAS: o tipo, a limpeza do que vem de fora e as regras de quem lê, edita e exclui (o servidor decide com elas: servidor/notas.ts, `dados/notas/`)
desenhos.ts           geometria pura dos desenhos e da régua (os desenhos em si são COMPARTILHADOS: servidor/desenhos.ts guarda `dados/desenhos.json`, um conjunto por mapa; Ctrl+Z e Ctrl+Y no main.ts) (borracha, distância, texto "4 □ = 6 m")
dados.ts              lógica pura das rolagens (rolarDados, fórmula, detalhe); SEM imports, testável direto no Node
limite.ts            COMPARTILHADO: o "balde que enche aos poucos" do limite anti-spam (rolagens e chat), valido no servidor
formulas.ts           COMPARTILHADO: lê o texto de uma ficha e acha as VARIÁVEIS ("FOR:: 16"), as ROLAGENS ("(Ataque)[1d20 + FOR]") e os CARTÕES (`(Nome)"""texto"""`, com [ ] rolados ou calculados), já calculados; sem eval. Rola uma rolagem (`rolarDaAnalise`), um cartão ou só uma [expressão] de dentro dele (`rolarExpressaoDoCartao`)
exemplos.ts          COMPARTILHADO: só dados das fichas de EXEMPLO (Goblin Guerreiro e Thorin, 2 páginas) e a imagem do goblin; o servidor as cria uma vez e o modo local toda vez
iniciativa.ts         COMPARTILHADO: a ORDEM DE COMBATE (entradas, vez, rodada, ordenação) e as regras, com a leitura segura do que vem de fora; o servidor é o dono do estado
formatacao.ts         só LÊ as marcas de formatação do texto da ficha (# títulos, **negrito**, *itálico*) e devolve dados; sem DOM
estado.ts             DADOS e regras: tokens (criar, editar, imagem), colunas/linhas, mover, condições, desenhos, chat (sem PixiJS)
coordenadas.ts        funções puras de coordenadas e do anel de ícones (sem PixiJS)
tabuleiro/
  camera.ts           mundo do PixiJS, pan, zoom, ajustar à janela, limites, tela <-> mundo
  ferramenta.ts       contrato das ferramentas de arrasto (ativa, medindo, comecar/arrastar/soltar)
  desenho.ts          pinturas no mapa: lápis, borracha, elipse, retângulo, triângulo (por baixo dos tokens)
  regua.ts            régua: mede de uma casa a outra (por cima de tudo); `criarVisualDeMedida` desenha uma medida (a sua e as dos outros). Medindo a partir de um token que se pode usar, ela o SELECIONA e o botão "Mover" leva o token pelo caminho (desliza e para em cada ponto fixado; `moverPelaRegua` no main.ts)
  rotuloDeMedida.ts   o rótulo da medida (régua e prévia das áreas): metros em cima e, embaixo, o número de quadrados com o SÍMBOLO do quadrado (`quadrado.svg`), não a palavra
  reguasDosOutros.ts  as réguas das OUTRAS pessoas da cena (na cor delas, com o nome)
  area.ts             a FERRAMENTA DE ÁREA (cone, linha, esfera, cubo, emanação): 1º clique na origem, o mouse escolhe a direção, 2º clique fixa (ou arrastar e soltar); o "fantasma" e a medida só na prévia
  formaDeArea.ts      o desenho de uma área (casas preenchidas, contorno em laços contínuos, origem) e a prévia com o rótulo "6 m = 4 □"
  areasDosOutros.ts   as prévias de área das OUTRAS pessoas da cena (na cor delas, com o nome)
  focosDeLuz.ts       os FOCOS DE LUZ (07/12/2026): o círculo semitransparente de cada foco (entre o fog e os tokens); quem o criou (ou o mestre) o arrasta (otimista; o servidor confere) e abre o menu dele no botão direito; o alcance aparece ao passar o mouse
  suavizarFog.ts      SOMBRAS LISAS (08/12/2026): amplia a transparência do fog/visão e refaz a borda lisa (borrado leve + recorte no meio); funções puras, usadas por tabuleiro/fog.ts
  curvaDeParede.ts    PAREDES CURVAS (10/12/2026): os pontos clicados no jeito "Curva" viram uma curva suave (Catmull-Rom centrípeta) em pedacinhos de 1/4 de casa, cada um uma parede; funções puras (testes em tests/unidade/curvaDeParede.test.ts)
  contornoDaVisao.ts  CONTORNO DA VISÃO do MESTRE (10/12/2026): com tokens selecionados (mapa com fog), o polígono da visão no escuro (cinza azulado) e o da luz (amarelo) de cada um, com a conta de src/visao.ts; refaz só quando a chave muda
  luzesDoMestre.ts    AS LUZES PARA O MESTRE (11/12/2026): num mapa com fog, os polígonos de TODAS as luzes do mapa (de qualquer token e os focos), com a conta de src/visao.ts; o fog do mestre fica limpo onde a luz alcança (fog.definirLuzesDoMestre); refaz só quando a chave muda
  pings.ts            o anel do ping no mapa e a SETA na borda da tela quando o ping está fora dela
  calibragem.ts       ferramenta "Alinhar mapa": retângulo de medição sobre o mapa
  mapa.ts             imagem de fundo, esticada sobre o tabuleiro inteiro (fica por baixo da grade)
  grade.ts            grade quadriculada e destaque da casa de destino
  tokens.ts           desenho e arrasto dos tokens: preenchimento, imagem, borda, X do Morto, ícones de condição
  animacoesDeVida.ts  as animações de DANO e CURA no token, uma por TIPO (`{dano:fogo}`, `{cura:luz}`; `criarEfeitoDeVida`): usada pelo tokens.ts e pela página Tags das Instruções
  animacoesDeVidaExtras.ts  as animações da 8ª leva (zarabatana, trombada, pedra elemental, sísmico, putrefação, vácuo, desintegração, beijo, infernal, sombras, e a cura primal com o espírito do cervo; `montarEfeitoExtra`, consultada primeiro pelo animacoesDeVida.ts); exporta também os lábios usados por quem lança
  animacoesDeVidaMais.ts  as animações da 3ª leva de tipos (virote, explosivo, gelo que congela, solar, culinária...; `montarEfeitoMais`, chamada pelo animacoesDeVida.ts)
  animacoesDeVidaRefeitas.ts  as animações REFEITAS em 11/12/2026 (fogo, magma, água, primal, sangramento; sanguínea, estelar, planta, fôlego, música; `montarEfeitoRefeito`, chamada ANTES das outras listas)
  animacoesDeLancamento.ts  a animação de QUEM LANÇA o dano ou a cura em outro token: um GESTO próprio por tipo (corte, arco, besta, jato, frasco arremessado, raio para cima, mãos em oração, tigela oferecida, dança...), montado com peças voltadas para o alvo (`criarEfeitoDeLancamento`; o `tokens.redesenhar` com o lançador o dispara 0,2 s ANTES do dano no alvo, e a página Tags também). As animações de dano com lado (flecha, virote, bala, lança, estocada, dreno, espiritual, pedra, soco, chute, água, vento) chegam do lado de quem lançou: `criarEfeitoDeVida(..., origem)` + `DIRECAO_DO_DANO` em animacoesDeVida.ts A peça `golpeDeCima` (12/12/2026) é o golpe pesado de cima para baixo, sem arma (o do esmagamento), feito para outros tipos reaproveitarem.
  animacoesBase.ts  a base de todas: o formato `EfeitoDeVida`, `aplicarDeformacao` (com o deslocamento `dx`/`dy`) e as peças comuns (entre, piscada, vinheta, disco, tremor, estrela, `bezier` e `rastroDeGolpe`, o rastro de luz do soco, do chute e do golpe de cima...)
  iconesCondicoes.ts  carrega as imagens das condições (texturas com mipmaps)
  interacao.ts        eventos do mouse no palco: pan e repasse para os tokens
ui/
  barra.ts            liga o zoom rápido e as configurações do TABULEIRO (colunas, linhas, grade, "Escolher mapa"...), que moram numa JANELA fora da coluna (`#mapas-tabuleiro`, só o mestre), aberta pelo ⚙ de cada mapa na aba Mapas
  abasEmLinhas.ts     as abas (coluna da direita e bolsa) que não cabem passam para a linha de baixo em partes IGUAIS (4 abas = 2 + 2)
  atalhos.ts          os atalhos de uma tecla só (R = régua, Q = bolsa); a lista completa está em `docs/atalhos.md`
  iconePing.ts        o ícone (SVG como máscara, na cor do tipo) de um tipo de ping, do menu e da roda
  rodaPing.ts         a RODA DE PINGS (Shift + arrastar): 8 lados criados da lista `LADOS_DA_RODA_DE_PING`
  painelVisao.ts      o painel VISÃO (5ª barra da pilha, só do mestre, 07/12/2026): as dicas ("?"; o desfazer é só Ctrl+Z/Ctrl+Y), o pincel da ÁREA VISÍVEL (com a PRÉVIA, ui/previaPincel.ts; abrir o grupo pelo título liga o Pintar no modo Livre; Livre/Casa/Puxar, círculo ou quadrado, tamanho com − e +), PAREDES e COLUNAS (encaixe Grade/Livre; o tamanho da coluna só com a Coluna ligada), FOCOS DE LUZ (a lista de luzes de cenário, LUZES_DO_AMBIENTE; a ferramenta cria focos), os botões de limpar (só clicáveis com algo para limpar) e "Resetar visão"; as ferramentas em si (desenho e mouse) ficam em tabuleiro/paredes.ts
  menuFoco.ts         o menu do FOCO DE LUZ (botão direito num foco): o alcance (ui/opcoesDeLuz.ts) e "Apagar o foco"
  opcoesDeLuz.ts      a lista de ALCANCES de uma luz, dividida pelo "Luz ▾" do token, pelo menu do foco e pelo painel Visão: os botões rápidos (nome em cima, alcance embaixo; o campo mostra o alcance escolhido e tem − e + de 1,5 m; LUZES_DO_TOKEN no token, LUZES_DO_AMBIENTE nos focos e no painel) e o campo "Outro" (valor digitado em metros)
  previaPincel.ts     a PRÉVIA DO PINCEL (09/12/2026): o SVG com a grade de casas e o formato/tamanho do pincel, usado pelo painel do Fog e pela Área visível do painel Visão (o tamanho na tela é o `--lado-previa` comum, css/pilha.css)
  menuMapa.ts         o menu do BOTÃO DIREITO no vazio do mapa: Lápis, Borracha, Ping (e um submenu com os 12 tipos, montado da tabela `DADOS_DAS_FORMAS_DE_PING` do config.ts), Régua, Borracha e (só o mestre) os pincéis do fog
  menuToken.ts        engrenagem (painel "Editar token"), lista de ações ("Add condição"...) e painel de condições
  painelDados.ts      o painel de DADOS da pilha da esquerda (ícone de dado no topo; 08/12/2026, antes uma barra em cima do chat): Livre/Secreta, a ROLAGEM RÁPIDA (um botão por dado, quantidade e modificador), o campo da FÓRMULA (a conta do "/r"; acompanha a quantidade e o modificador), Rolar e as 5 rolagens recentes (lidas do chat; clicar rola de novo)
  chat.ts             o chat: coluna vertical na direita (mais nova embaixo), cartões de rolagem com as peças em forma de dado (polígonos em SVG), animações
  bolsaCondicoes.ts   a aba "Condições" da bolsa em tela cheia (só o mestre): a lista, "+ Nova condição", Editar, Excluir e "Restaurar as de fábrica"
  editorCondicao.ts   a janela de criar/editar uma condição: nome, texto do balão (uma linha por item) e o ícone (imagem recortada e comprimida num "print" de 256 px)
  bolsaMapas.ts       a aba "Mapas" da bolsa: a biblioteca de mapas (lista, Usar, Excluir, + Enviar mapa; desde 11/12/2026 PASTAS, GRUPOS, ordem e botão direito, com uma instância própria de pastas.ts; só o mestre)
  bolsa.ts            a bolsa: aba da coluna da direita e tela cheia ("Abrir bolsa"): fichinhas dos tokens, fichas (documentos), grupos, favoritos, seleção em grupo (também a das NOTAS: o ui/notas.ts passa o clique para cá), criação de tokens (a janela flutuante "Criar token")
  aparenciaToken.ts   o que a criação e a edição de tokens compartilham: paleta de cores, desenho do "disco", seletor de arquivo
  seletorDeCor.ts     o SELETOR DE COR do site (quadrado de cores, matiz, transparência, código #rrggbb e a PALETA_DE_CORES no alto) e `coresDoMenu`: a paleta + "sem cor" + "Outra cor" dos menus do botão direito (barra rápida, cartão)
  editorToken.ts      janela "Editar token": nome, imagem, tamanho e as duas cores
  editorImagem.ts     janela de recorte da imagem do token (arrastar, zoom, "print" de 256 px em WebP)
  editorStatus.ts     o editor de STATUS (a regra da mesa: nome, variável, cor, grupos, "Exibir status"/"Exibir números", prévia das barras), na aba "Status" da bolsa em tela cheia (só o mestre)
  iniciativa.ts       a caixa da INICIATIVA (a 3ª gaveta da pilha): lista, ordenar, + Pessoa, Editar/Confirmar, Reset, arrastar para reorganizar, remover, soltar o total do chat; também a BARRA DA VEZ (11/12/2026, #barra-vez: quem tem a vez, abaixo dos ícones do topo, com as setas de Anterior e Próximo)
  editorGrupo.ts      janela de nome e cor de um grupo
  (permissões) src/permissoes.ts (COMPARTILHADO: tipos do `dados/permissoes.json`, níveis dono/leitor/editor, limites) e servidor/acesso.ts (o documento na memória e no disco)
  redimensionarColuna.ts  a alça de tamanho da coluna da direita (chat e bolsa): largura e altura com mínimos, lembrada no navegador
  menuGrupoMapa.ts    o PAINEL DE AÇÕES do clique direito num token (embaixo dele) ou em VÁRIOS selecionados: só as ações que todos podem receber (Dano, Cura...), com o valor digitado num campo DENTRO do painel, e "Add condição"
  pastas.ts           as PASTAS da bolsona (pastas de tokens, de fichas, desde 09/12/2026 de notas e desde 11/12/2026 de mapas, em árvore): a barra com o caminho e "+ Pasta", os ladrilhos, o arrastar itens para dentro; as regras em estado.ts e as permissões em `permissoes.pastas`
  tokensDaFicha.ts    a caixa "Tokens da ficha" (clique direito da ficha): os tokens ligados (Tirar) e os que dá para Botar, com pesquisa; ficha única = um token só
  modalAcao.ts        o modal do cálculo de uma ação ("Dano em <token>", valor ou dados)
  modalAcoes.ts       o modal "Ações dos tokens" (criar e excluir ações da mesa)
  editorFicha.ts      a janela da ficha (arrastável, minimizável): nome, páginas, texto colorido, painel de variáveis/recursos/rolagens, tipo da ficha, salvar com versão e conflito
  ajudaFichas.ts      a janela "Instruções" das fichas (variáveis, recursos, rolagens, páginas, formatação, tipos de ficha, status), aberta pelo botão da aba Fichas; duas páginas: Fichas e Tags
  exemplosDeTags.ts   a página "Tags" das Instruções: a lista de tags de dano e cura (por grupo) e o palco com DOIS tokens LADO A LADO numa grade, quem lança (à esquerda) e o goblin (o alvo, à direita), com os botões − e + da distância (1 a 5 quadrados), que mostram as animações da tag clicada
  exemplosDeCartoes.ts  a área "Personalizar cartões" da página Tags: escolher a cor e o modelo mostra o cartão pronto (como no chat, via `corpoDoCartao` do chat.ts) e o texto da ficha
  confirmar.ts        a caixa de confirmar do jogo, no lugar da do navegador ("Excluir token?", "Fechar sem salvar?")
  aviso.ts            o cartão curto do canto de baixo (com botão de ação opcional: "Desfazer", "Editar token")
  lateral.ts          as abas "Chat" e "Bolsa" da coluna da direita (e o contador de mensagens não lidas); avisa a troca de aba (`aoMudarAba`)
  notas.ts            a subaba NOTAS da bolsa (a lista, com a PESQUISA, os filtros de GRUPO e as PASTAS, 09/12/2026) e a JANELA DA NOTA (com os JOGADORES INDIVIDUAIS: Lê/Edita) (arrastável; leitura e edição em cima do papel do tipo: anotação, carta, pergaminho)
  desenhoNota.ts      o DESENHO da nota (06/12/2026): o canvas embaixo do texto, com lápis, borracha, cor (o seletor de cor do site) e "Limpar"; os traços são guardados na nota (`TracoDaNota`, src/notas.ts)
  acessoRapido.ts     a BARRA DE ACESSO RÁPIDO (06/12/2026): 9 espaços fixos no pé do mapa com rolagens de ficha (teclas 1 a 9; Shift = de mestre), guardada no navegador por conta; CSS em css/acessoRapido.css
  celular.ts          o LAYOUT DO CELULAR (1ª etapa): a barra de baixo (Mapa / Chat / Bolsa em tela cheia) e a gaveta das ferramentas; CSS em css/celular.css
  pilha.ts            os PAINÉIS da esquerda (Desenho, Iniciativa, Área, Fog e Visão): desde 08/12/2026 abrem pelos ÍCONES do topo (#barra-paineis, ao lado do zoom); na coluna só aparece o aberto. a pilha de barras da esquerda (Desenho, Área, Iniciativa e Fog: abrem PARA BAIXO e empurram as de baixo; abrir uma fecha a outra; a ORDEM é FIXA, não se arrasta mais desde 19/11/2026)
  animarPainel.ts     a animação de altura/clip das gavetas e caixas retráteis
  preferencias.ts     ler/guardar preferências no localStorage (com try/catch)
  painelDesenho.ts    painel da esquerda: ferramentas, cores (pilha de recentes + branco/preto) e Apagar tudo
  painelArea.ts       a barra ÁREA da pilha: prévia, forma, tamanho em metros, transparência, cor (paleta própria) e "Limpar áreas"
  painelCalibragem.ts painel da calibragem (campo de N casas, resultado, Concluir)
  balaoToken.ts       balão com as condições do token (ao passar o mouse)
  dicaCondicao.ts     balão com a DESCRIÇÃO de uma condição (compartilhado)
  login.ts            a TELA DE LOGIN (nome; a senha da mesa ou a do mestre, que é opcional; "Entrar" ou "Criar a conta do mestre"; `sairDaMesa`); a regra de verdade é do servidor
  senhaMestre.ts      o cartão "Senha do mestre" da aba Contas: pôr, trocar ou tirar a senha (opcional) do mestre (`POST /conta/senha`, só no computador do servidor)
  statusRede.ts       QUEM ESTÁ ONLINE (só online): no canto inferior esquerdo, os nomes com um círculo verde, o "Conectando…" e o erro do servidor; quase invisível (sem fundo), com a ABA de esconder do acesso rápido; sem botão Sair (08/12/2026; antes, a pílula do topo)
servidor/              o servidor do jogo (Node + ws). Desde 17/11/2026 dividido por assunto: contas.ts (as CONTAS: o NOME é a pessoa; só o mestre pode ter senha (scrypt; opcional desde 08/12/2026); jogadores entram com o nome + a senha da mesa, se houver; sessões por token, regra do mestre, trava de tentativas; `dados/contas.json`), configuracao.ts (o `dados/config.txt` do dono, estilo Minecraft: hoje só `senha_da_mesa`; criado explicado ao ligar e relido a cada login), condicoes.ts (a lista de condições da mesa em `dados/condicoes.json`), conexoes.ts (quem está ligado, enviar/avisar), visao.ts (a regra ÚNICA de "quem vê o quê": o que cada conexão recebe e pode fazer; todo aviso que depende de quem recebe passa por aqui), cenas.ts (em que mapa cada um está, `comCenaDe`, e o tamanho e a grade de cada cena em `dados/cenas.json`), preferencias.ts (favoritos por usuário em `dados/usuarios.json`), fila.ts (a fila de gravação), migracoes.ts (o `formato` de cada arquivo de dados e as conversões, num lugar só), backup.ts (o .zip da campanha), notas.ts (as NOTAS: `dados/notas/<id>.json` e quem recebe cada uma), imagensNotas.ts (as IMAGENS das NOTAS DE IMAGEM enviadas pelo mestre: `dados/notas-imagens/`, tipo pelos bytes e limites; as rotas `/notas-imagens` ficam no servidor.ts), explorado.ts (o EXPLORADO de cada jogador em cada mapa, da visão no escuro: `dados/explorado.json`), paredes.ts (as PAREDES, as COLUNAS, a ÁREA VISÍVEL e as LUZES de cada mapa, e as LUZES DOS TOKENS: `dados/paredes.json`; só o mestre edita paredes e recebe a lista), mestre.ts (o COMANDO DE TERMINAL `npm run mestre`: troca a senha ou o nome do mestre, com o servidor desligado); e servidor.ts (os pedidos), dados.ts (as fichas e os tokens em arquivos JSON), mapas.ts (a biblioteca de mapas: tipo e pixels lidos dos bytes, limites, arquivos em dados/mapas/) e o tsconfig próprio; importa o código compartilhado de src/
dados/                 a pasta do DONO DO SERVIDOR (fichas/, tokens/, pecas/, grupos/ e o arquivo mesa.json): as PASTAS vão no git e no pacote, o CONTEÚDO nunca (ver .gitignore e "Fichas = DOCUMENTOS")
vite.config.ts        no desenvolvimento, o Vite repassa /ws ao servidor
.github/workflows/pacote.yml  o GitHub Actions: ao PUBLICAR uma release, roda `npm run pacote` com a versão da tag e anexa o .zip à release
scripts/empacotar.ts  `npm run pacote` (depois do build): o .zip para outras pessoas rodarem o servidor, em `pacote-pronto/` (LEIA-ME, iniciadores, dist, servidor, o que ele importa de src, ws; sem dados/). O zip usa `escreverZip` de `servidor/backup.ts`
scripts/site-desatualizado.mjs  usado pelo `iniciar_linux.sh` e pelo `iniciar_windows.bat`: o código do site (index.html, src/, public/) é mais novo que o `dist/`? Sai com 2 (gerar de novo) ou 0 (em dia, ou o pacote pronto, sem src/)
scripts/gerar-icone.mjs  `npm run icone`: gera o ÍCONE do site (aba e favoritos), `public/icone.png`, a partir de `scripts/icone-original.png` (a imagem do dono) (quadrado e ampliado sem borrar a pixel art)
scripts/gerar-demonstracoes.mjs  `npm run demonstracoes` (com o `npm run dev` ligado): grava as animações de dano e cura do README em `docs/imagens/animacoes/` (PNG animado, APNG, com paleta de 256 cores; quadros em tempo fixo, quem lança e o goblin como na página Tags). A lista de tipos fica no script: mudar junto com o README
public/images/condicoes/   ícones PNG 256×256 das condições (o nome do arquivo é o id da condição)
public/fontes/         as FONTES DAS NOTAS (06/12/2026; uma pasta por família, com a licença OFL de cada uma). O `@font-face` de cada uma fica em `src/css/fontesNotas.css` e a lista que a nota aceita em `FONTES_DE_NOTA` (src/notas.ts): para pôr uma fonte nova, os três lugares
assets-originais/condicoes/ originais 1024×1024 dos ícones (backup; não é servido nem entra no build)
```
O HTML da barra, dos menus e dos balões fica em `index.html` (~850 linhas) e o CSS em `src/css/*.css`, importado por `src/estilos.css` (**o texto antigo deste arquivo que diz "CSS no index.html" fala de `src/css/`**; para achar uma regra: `grep -n "#id-da-coisa" src/css/*.css`) (os módulos de `ui/` só ligam os botões pelos ids).
