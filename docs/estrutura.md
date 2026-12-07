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
areas.ts              COMPARTILHADO: a geometria das ÁREAS DE EFEITO (as casas que cada forma cobre, o encaixe da origem, o contorno) e a EMANAÇÃO DO TOKEN (`EmanacaoDoToken`, `limparEmanacao`); sem PixiJS
notas.ts              (COMPARTILHADO) as NOTAS: o tipo, a limpeza do que vem de fora e as regras de quem lê, edita e exclui (o servidor decide com elas: servidor/notas.ts, `dados/notas/`)
desenhos.ts           geometria pura dos desenhos e da régua (os desenhos em si são COMPARTILHADOS: servidor/desenhos.ts guarda `dados/desenhos.json`, um conjunto por mapa; Ctrl+Z e Ctrl+Y no main.ts) (borracha, distância, texto "4 □ = 6 m")
dados.ts              lógica pura das rolagens (rolarDados, fórmula, detalhe); SEM imports, testável direto no Node
limite.ts            COMPARTILHADO: o "balde que enche aos poucos" do limite anti-spam (rolagens e chat), valido no servidor
formulas.ts           COMPARTILHADO: lê o texto de uma ficha e acha as VARIÁVEIS ("FOR:: 16"), as ROLAGENS ("(Ataque)[1d20 + FOR]") e os CARTÕES (`(Nome)"""texto"""`, com [ ] rolados ou calculados), já calculados; sem eval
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
  pings.ts            o anel do ping no mapa e a SETA na borda da tela quando o ping está fora dela
  calibragem.ts       ferramenta "Alinhar mapa": retângulo de medição sobre o mapa
  mapa.ts             imagem de fundo, esticada sobre o tabuleiro inteiro (fica por baixo da grade)
  grade.ts            grade quadriculada e destaque da casa de destino
  tokens.ts           desenho e arrasto dos tokens: preenchimento, imagem, borda, X do Morto, ícones de condição
  iconesCondicoes.ts  carrega as imagens das condições (texturas com mipmaps)
  interacao.ts        eventos do mouse no palco: pan e repasse para os tokens
ui/
  barra.ts            liga o zoom rápido e as configurações do TABULEIRO (colunas, linhas, grade, "Escolher mapa"...), que moram numa JANELA fora da coluna (`#mapas-tabuleiro`, só o mestre), aberta pelo ⚙ de cada mapa na aba Mapas
  abasEmLinhas.ts     as abas (coluna da direita e bolsa) que não cabem passam para a linha de baixo em partes IGUAIS (4 abas = 2 + 2)
  atalhos.ts          os atalhos de uma tecla só (R = régua, Q = bolsa); a lista completa está em `docs/atalhos.md`
  iconePing.ts        o ícone (SVG como máscara, na cor do tipo) de um tipo de ping, do menu e da roda
  rodaPing.ts         a RODA DE PINGS (Shift + arrastar): 8 lados criados da lista `LADOS_DA_RODA_DE_PING`
  menuMapa.ts         o menu do BOTÃO DIREITO no vazio do mapa: Lápis, Borracha, Ping (e um submenu com os 12 tipos, montado da tabela `DADOS_DAS_FORMAS_DE_PING` do config.ts), Régua, Borracha e (só o mestre) os pincéis do fog
  menuToken.ts        engrenagem (painel "Editar token"), lista de ações ("Add condição"...) e painel de condições
  painelDados.ts      a barra "DADOS" da coluna da direita (retrátil), entre as mensagens do chat e o campo de mensagem (na aba Bolsa fica no pé da coluna): d4..d1000, quantidade, modificador, Rolar
  chat.ts             o chat: coluna vertical na direita (mais nova embaixo), cartões de rolagem com as peças em forma de dado (polígonos em SVG), animações
  bolsaCondicoes.ts   a aba "Condições" da bolsa em tela cheia (só o mestre): a lista, "+ Nova condição", Editar, Excluir e "Restaurar as de fábrica"
  editorCondicao.ts   a janela de criar/editar uma condição: nome, texto do balão (uma linha por item) e o ícone (imagem recortada e comprimida num "print" de 256 px)
  bolsaMapas.ts       a aba "Mapas" da bolsa: a biblioteca de mapas (lista, Usar, Excluir, + Enviar mapa; só o mestre)
  bolsa.ts            a bolsa: aba da coluna da direita e tela cheia ("Abrir bolsa"): fichinhas dos tokens, fichas (documentos), grupos, favoritos, seleção em grupo, criação de tokens
  aparenciaToken.ts   o que a criação e a edição de tokens compartilham: paleta de cores, desenho do "disco", seletor de arquivo
  editorToken.ts      janela "Editar token": nome, imagem, tamanho e as duas cores
  editorImagem.ts     janela de recorte da imagem do token (arrastar, zoom, "print" de 256 px em WebP)
  editorStatus.ts     o editor de STATUS (a regra da mesa: nome, variável, cor, grupos, "Exibir status"/"Exibir números", prévia das barras), na aba "Status" da bolsa em tela cheia (só o mestre)
  iniciativa.ts       a caixa da INICIATIVA (a 3ª gaveta da pilha): lista, ordenar, + Pessoa, Editar/Confirmar, Reset, arrastar para reorganizar, remover, soltar o total do chat
  editorGrupo.ts      janela de nome e cor de um grupo
  (permissões) src/permissoes.ts (COMPARTILHADO: tipos do `dados/permissoes.json`, níveis dono/leitor/editor, limites) e servidor/acesso.ts (o documento na memória e no disco)
  redimensionarColuna.ts  a alça de tamanho da coluna da direita (chat e bolsa): largura e altura com mínimos, lembrada no navegador
  menuGrupoMapa.ts    o PAINEL DE AÇÕES do clique direito num token (embaixo dele) ou em VÁRIOS selecionados: só as ações que todos podem receber (Dano, Cura...), com o valor digitado num campo DENTRO do painel, e "Add condição"
  pastas.ts           as PASTAS da bolsona (pastas de tokens e de fichas, em árvore): a barra com o caminho e "+ Pasta", os ladrilhos, o arrastar itens para dentro; as regras em estado.ts e as permissões em `permissoes.pastas`
  tokensDaFicha.ts    a caixa "Tokens da ficha" (clique direito da ficha): os tokens ligados (Tirar) e os que dá para Botar, com pesquisa; ficha única = um token só
  modalAcao.ts        o modal do cálculo de uma ação ("Dano em <token>", valor ou dados)
  modalAcoes.ts       o modal "Ações dos tokens" (criar e excluir ações da mesa)
  editorFicha.ts      a janela da ficha (arrastável, minimizável): nome, páginas, texto colorido, painel de variáveis/recursos/rolagens, tipo da ficha, salvar com versão e conflito
  ajudaFichas.ts      a janela "Instruções" das fichas (variáveis, recursos, rolagens, páginas, formatação, tipos de ficha, status), aberta pelo botão da aba Fichas
  confirmar.ts        a caixa de confirmar do jogo, no lugar da do navegador ("Excluir token?", "Fechar sem salvar?")
  aviso.ts            o cartão curto do canto de baixo (com botão de ação opcional: "Desfazer", "Editar token")
  lateral.ts          as abas "Chat" e "Bolsa" da coluna da direita (e o contador de mensagens não lidas); avisa a troca de aba (`aoMudarAba`)
  notas.ts            a subaba NOTAS da bolsa (a lista) e a JANELA DA NOTA (com os JOGADORES INDIVIDUAIS: Lê/Edita) (arrastável; leitura e edição em cima do papel do tipo: anotação, carta, pergaminho)
  desenhoNota.ts      o DESENHO da nota (06/12/2026): o canvas embaixo do texto, com lápis, borracha, cor (o seletor de cor do site) e "Limpar"; os traços são guardados na nota (`TracoDaNota`, src/notas.ts)
  acessoRapido.ts     a BARRA DE ACESSO RÁPIDO (06/12/2026): 9 espaços fixos no pé do mapa com rolagens de ficha (teclas 1 a 9; Shift = de mestre), guardada no navegador por conta; CSS em css/acessoRapido.css
  celular.ts          o LAYOUT DO CELULAR (1ª etapa): a barra de baixo (Mapa / Chat / Bolsa em tela cheia) e a gaveta das ferramentas; CSS em css/celular.css
  pilha.ts            a pilha de barras da esquerda (Desenho, Área, Iniciativa e Fog: abrem PARA BAIXO e empurram as de baixo; abrir uma fecha a outra; a ORDEM é FIXA, não se arrasta mais desde 19/11/2026)
  animarPainel.ts     a animação de altura/clip das gavetas e caixas retráteis
  preferencias.ts     ler/guardar preferências no localStorage (com try/catch)
  painelDesenho.ts    painel da esquerda: ferramentas, cores (pilha de recentes + branco/preto) e Apagar tudo
  painelArea.ts       a barra ÁREA da pilha: prévia, forma, tamanho em metros, transparência, cor (paleta própria) e "Limpar áreas"
  painelCalibragem.ts painel da calibragem (campo de N casas, resultado, Concluir)
  balaoToken.ts       balão com as condições do token (ao passar o mouse)
  dicaCondicao.ts     balão com a DESCRIÇÃO de uma condição (compartilhado)
  login.ts            a TELA DE LOGIN (nome + senha curta; "Entrar" ou "Criar conta" conforme o nome existe; senha provisória; `sairDaMesa`); a regra de verdade é do servidor
  statusRede.ts       a pílula de status do modo online ("● Online: Ana · Na mesa: Ana, Beto")
servidor/              o servidor do jogo (Node + ws). Desde 17/11/2026 dividido por assunto: contas.ts (as CONTAS: nome + senha em scrypt, sessões por token, regra do mestre, trava de tentativas; `dados/contas.json`), condicoes.ts (a lista de condições da mesa em `dados/condicoes.json`), conexoes.ts (quem está ligado, enviar/avisar), visao.ts (a regra ÚNICA de "quem vê o quê": o que cada conexão recebe e pode fazer; todo aviso que depende de quem recebe passa por aqui), cenas.ts (em que mapa cada um está, `comCenaDe`, e o tamanho e a grade de cada cena em `dados/cenas.json`), preferencias.ts (favoritos por usuário em `dados/usuarios.json`), fila.ts (a fila de gravação), migracoes.ts (o `formato` de cada arquivo de dados e as conversões, num lugar só), backup.ts (o .zip da campanha), notas.ts (as NOTAS: `dados/notas/<id>.json` e quem recebe cada uma); e servidor.ts (os pedidos), dados.ts (as fichas e os tokens em arquivos JSON), mapas.ts (a biblioteca de mapas: tipo e pixels lidos dos bytes, limites, arquivos em dados/mapas/) e o tsconfig próprio; importa o código compartilhado de src/
dados/                 a pasta do DONO DO SERVIDOR (fichas/, tokens/, pecas/, grupos/ e o arquivo mesa.json): as PASTAS vão no git e no pacote, o CONTEÚDO nunca (ver .gitignore e "Fichas = DOCUMENTOS")
vite.config.ts        no desenvolvimento, o Vite repassa /ws ao servidor
scripts/gerar-icone.mjs  `npm run icone`: gera o ÍCONE do site (aba e favoritos), `public/icone.png`, a partir de `scripts/icone-original.png` (a imagem do dono) (quadrado e ampliado sem borrar a pixel art)
public/images/condicoes/   ícones PNG 256×256 das condições (o nome do arquivo é o id da condição)
public/fontes/         as FONTES DAS NOTAS (06/12/2026; uma pasta por família, com a licença OFL de cada uma). O `@font-face` de cada uma fica em `src/css/fontesNotas.css` e a lista que a nota aceita em `FONTES_DE_NOTA` (src/notas.ts): para pôr uma fonte nova, os três lugares
assets-originais/condicoes/ originais 1024×1024 dos ícones (backup; não é servido nem entra no build)
```
O HTML da barra, dos menus e dos balões fica em `index.html` (~850 linhas) e o CSS em `src/css/*.css`, importado por `src/estilos.css` (**o texto antigo deste arquivo que diz "CSS no index.html" fala de `src/css/`**; para achar uma regra: `grep -n "#id-da-coisa" src/css/*.css`) (os módulos de `ui/` só ligam os botões pelos ids).
