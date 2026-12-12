# Atalhos de teclado e de mouse — Tabuleirinho

A lista do que existe hoje. **Ao criar ou mudar um atalho, atualizar este arquivo** e mostrar o atalho entre parênteses na dica do mouse do botão (regra do dono, 14/11/2026), ex.: "Régua (R)".
Atalhos de uma letra só moram em `src/ui/atalhos.ts` (não valem enquanto se digita num campo de texto, nem com Ctrl, Alt ou Cmd apertados). Os outros ficam junto da tela a que pertencem (a coluna "Onde" diz o arquivo).

## Teclado — no mapa

| Tecla | O que faz | Onde |
|---|---|---|
| **R** | Liga a régua; de novo, volta a Mover | `ui/atalhos.ts` |
| **B** | Liga a **borracha** dos desenhos; de novo, volta a Mover | `ui/atalhos.ts` |
| **A** | Liga a ferramenta de **Área** (com a última forma escolhida); de novo, volta a Mover | `ui/atalhos.ts` |
| **1** a **9** (fila de cima ou teclado numérico) | Rola o espaço com esse número da **barra de acesso rápido** (rolagens), no pé do mapa: rolagem livre. Espaço vazio: nada | `ui/atalhos.ts`, `ui/acessoRapido.ts` |
| **Shift + 1** a **9** | O mesmo, como **rolagem de mestre** (secreta) | `ui/atalhos.ts`, `ui/acessoRapido.ts` |
| **Q** | Abre a bolsa em tela cheia (mesmo com a aba "Chat" à frente: a coluna troca sozinha para a "Bolsa"); de novo, fecha | `ui/atalhos.ts` |
| **← ↑ → ↓** | Move a visão **1 casa** por toque, no sentido da seta (segurar repete). Só com o foco no mapa (não num campo, botão ou janela) | `tabuleiro/interacao.ts` |
| **Espaço** (segurado) + botão esquerdo | Arrasta a tela | `tabuleiro/interacao.ts` |
| **Esc** | Volta a Mover (desliga a ferramenta), fecha menus e janelas, tira a seleção | vários |
| **Esc** (ferramenta **Parede** do painel Visão, com uma linha em andamento) | Termina a linha de paredes; a ferramenta continua ligada (o 2º Esc volta a Mover) | `main.ts`, `tabuleiro/paredes.ts` |
| **Delete** | Remove os tokens selecionados do tabuleiro (com "Desfazer") | `main.ts` |
| **Ctrl+Z** | Desfaz o último desenho seu | `main.ts` |
| **Ctrl+Z** / **Ctrl+Y** (mestre, com o painel **Visão** aberto em Mover ou com uma ferramenta dele) | Desfaz / refaz a última mudança de paredes, colunas ou área visível (no lugar dos desenhos). É o ÚNICO jeito: os botões Desfazer/Refazer do painel saíram em 09/12/2026 | `main.ts` |
| **Ctrl+Y** ou **Ctrl+Shift+Z** | Refaz o desenho desfeito | `main.ts` |

## Teclado — na bolsa e nas janelas

| Tecla | O que faz | Onde |
|---|---|---|
| **Esc** (janela da nota) | Lendo: fecha a janela. Editando: cancela sem salvar | `ui/notas.ts` |
| **Ctrl+Enter** (janela da nota, editando) | Salva a nota | `ui/notas.ts` |
| **Ctrl+Z** / **Ctrl+Shift+Z** ou **Ctrl+Y** (janela da nota, editando, fora do título e do texto) | Desfaz / refaz o último traço do DESENHO (também o "Limpar"); no título e no texto vale o desfazer do navegador | `ui/notas.ts`, `ui/desenhoNota.ts` |
| **Ctrl+A** | Seleciona tudo na bolsa em tela cheia (tokens, fichas e, desde 09/12/2026, notas) | `ui/bolsa.ts` |
| **Esc** | Na bolsa em tela cheia: fecha a janela "Criar token" (se aberta), depois limpa a pesquisa, depois a seleção, depois fecha | `ui/bolsa.ts` |
| **Ctrl+S** | Salva a ficha aberta | `ui/editorFicha.ts` |
| **Ctrl+B** / **Ctrl+I** | Negrito e itálico no texto da ficha | `ui/editorFicha.ts` |
| **Enter** | Confirma a caixa ou o campo em foco | vários |
| **↑ ↓ → ←** | No menu do botão direito: andam pelos itens; → abre os tipos de ping, ← volta | `ui/menuMapa.ts` |

## Mouse — no mapa

| Gesto | O que faz |
|---|---|
| **Botão do meio** arrastado | Arrasta a tela (com qualquer ferramenta, até sobre um token) |
| **Espaço + esquerdo** arrastado | O mesmo (veja acima) |
| **Ctrl + roda** | Zoom em torno do cursor |
| **Botão direito** perto de uma PORTA (só o mestre) | O menu mostra "Abrir porta" / "Fechar porta" (08/12/2026) |
| **Ctrl + esquerdo** arrastado no vazio | Retângulo de seleção de tokens |
| **Ctrl + clique** num token | Liga e desliga o token na seleção |
| **Esquerdo** no vazio | Tira a seleção |
| **Shift + esquerdo** (clique) | Ping comum no ponto clicado (vale com qualquer ferramenta e sobre tokens) |
| **Shift + esquerdo** arrastado | Abre a **roda de pings** (12 posições, com os 12 tipos) no ponto apertado: o mouse aponta um lado e soltar faz o ping dele. Do alto, no sentido do relógio: **Ajuda** (cima), Alvo, Atacar, **Avançar** (direita), Investigar, Tesouro, **Perigo** (baixo), Armadilha, Recuar, **Sumiu** (esquerda), Agrupar e Cura. No meio: ping comum. **Esc** cancela |
| **Direito** no vazio | Menu do mapa: **Lápis**, **Borracha**, **Ping** (e o submenu com os 12 tipos: Sumiu, Perigo, Avançar, Ajuda, Agrupar, Alvo, Atacar, Recuar, Armadilha, Investigar, Tesouro, Cura), **Foco de luz** (o item põe 9 m; o submenu tem os alcances prontos e um campo para digitar outro), **Área** (submenu com as 5 formas, cada uma com o tamanho que você usou por último, e as áreas rápidas: Bola de Fogo, Mãos Flamejantes, Relâmpago, Onda Trovejante, Aura de 3 m), **Régua**, **Limpar áreas**, **Borracha** e, só para o mestre, **Borracha de fog** e **Pincel de fog** |
| **Direito** num token | Engrenagem e lista de ações do token |
| **Clique** na caixa de um personagem na **iniciativa** | Faz um **ping** em cima do token dele no tabuleiro (para todos acharem de quem é a vez); arrastar a caixa só reordena |
| **Direito**, com a régua medindo (esquerdo apertado) | Fixa um ponto e a medida continua dali (curvas) |
| **Régua** começando em cima de um **token seu** (que você pode usar) | Seleciona o token; ao soltar, o botão **Mover** aparece junto da ponta: clicar leva o token pelo caminho, deslizando e parando um instante em cada ponto fixado |
| **Esquerdo** com a ferramenta de **Área** ligada | **Cone, linha e cubo:** clique na origem e depois na direção (a área acompanha o mouse e mostra a medida "6 m = 4 □"; o 2º clique fixa), ou arraste e solte. **Esfera e emanação:** um clique (ou apertar, ajustar e soltar) coloca. **Emanação sobre um token:** o token passa a emanar (clique de novo com os mesmos valores para parar). Antes de clicar, um "fantasma" (sempre apontando para a direita) acompanha o mouse |
| **Direito** com uma área sendo posicionada | Cancela a área (o menu não abre) |
| **Arrastar** um **foco de luz** (o círculo claro; só quem o criou, ou o mestre) / **Direito** nele | Leva a luz para outro lugar / muda o alcance (botões rápidos ou outro valor) ou apaga o foco | `tabuleiro/focosDeLuz.ts`, `ui/menuFoco.ts` |
| **Direito** com uma ferramenta ligada (régua parada, lápis, borracha, formas, Área, pincéis do Fog, ferramentas da Visão) | Larga a ferramenta e volta a Mover, com o cursor normal (o menu não abre). **Parede com uma linha em andamento** (08/12/2026): o 1º direito só SOLTA a linha (o próximo clique começa uma parede nova); o 2º volta a Mover. No MEIO de uma medida da régua, o direito ainda fixa um ponto | `tabuleiro/interacao.ts`, `main.ts` |
| **Arrastar o número** (ou um dado) de uma rolagem do chat até um token | Dano no token (com `{cura}`, cura). Solto num token que faz parte de uma **seleção de 2 ou mais**, vale para **todos os selecionados** (todos crescem enquanto se arrasta; quem não tem o status é pulado; desde 11/12/2026 nenhuma frase vai ao chat). Solto numa casa de uma **área de efeito** (cone, linha, esfera, cubo; **emanação não**) fora de um token, vale para **todos os tokens dentro da área** (basta uma casa do token estar nela; todos crescem enquanto se arrasta; o token sob o ponteiro tem a preferência) | `ui/chat.ts`, `main.ts`, `desenhos.ts` (`areaNoPonto`), `estado.ts` (`tokensNaArea`) |
| **Duplo clique** no **ícone de um token** numa mensagem do chat (rolagem feita pela ficha aberta por esse token) | Abre a ficha do token, se a pessoa tiver acesso a ela (senão, um aviso explica) | `ui/chat.ts`, `main.ts` (`abrirFichaDoToken`) |
| **Direito** num dado do painel de **Dados**, ou numa **rolagem/cartão da ficha** (no texto, nos nomes coloridos ou na lista lateral) | Menu de rolagem (mestre e jogador): **Rolagem de mestre** (a 1ª; secreta: só o mestre e quem rolou veem, com a cara "secreta" e o marcador "Secreta" no chat) ou **Rolagem livre** (todos veem). Numa **rolagem da ficha** (não nos cartões nem nos dados), um 3º item: **Adicionar ao acesso rápido** (vai para o 1º espaço vazio da barra; até 9) ou **Tirar do acesso rápido** | `ui/menuRolagem.ts`, `ui/painelDados.ts`, `ui/editorFicha.ts` |
| **Clique** num espaço da **barra de acesso rápido** (pé do mapa) | Rolagem livre daquela rolagem da ficha. **Shift + clique**: rolagem de mestre. **Direito**: menu de rolagem, **Tirar do acesso rápido** (o espaço fica vazio; os outros não mudam de número), a **Cor** do espaço (cores fixas, mesma transparência) e o **Ícone** (os dos pings, no canto de cima à direita) | `ui/acessoRapido.ts` |
| **Clique** na **aba da seta** no meio do topo da barra de acesso rápido (aparece ao passar o mouse pela barra; no celular, sempre à vista) | Oculta a barra: sobra só a aba, fixa no rodapé da tela; clicar nela mostra a barra de novo. O navegador lembra. Oculta, as teclas 1 a 9 continuam rolando | `ui/acessoRapido.ts` |
| **Arrastar** um espaço da barra de acesso rápido até outro | Troca os dois de lugar (o número e a tecla ficam com o lugar); num espaço vazio, a rolagem só muda de lugar | `ui/acessoRapido.ts` |
| **Clique** no **⤢** dentro da aba **"Bolsa"** da coluna da direita (09/12/2026) / **duplo clique** na aba | Abre a bolsa em tela cheia num clique (o resto da aba só troca para a Bolsa) / o mesmo, com dois cliques | `main.ts` |
| **Clique** no **"+ Criar token"** (bolsa em tela cheia, aba Tokens; 09/12/2026) | Abre a janela flutuante **Criar token** (fecha no ✕, no Esc, num clique fora ou depois de criar). Na bolsa do canto, o mesmo botão cria um token e abre o "Editar token" | `ui/bolsa.ts` |
| **Clique** numa nota da **lista** (aba Notas da bolsa; 09/12/2026) | Como nos tokens e fichas: o 1º clique seleciona, o 2º abre. Na tela cheia, **Ctrl + clique** soma, **Shift + clique** pega uma faixa, arrastar no vazio desenha o retângulo de seleção e **Delete** exclui as selecionadas | `ui/bolsa.ts`, `ui/notas.ts` |
| **Clique** em **"Desfazer"** no aviso "Mapa ... excluído." (mestre, até 15 s depois de excluir) | Devolve o mapa com tudo: imagem, quem vê, grade, fog, tokens nas posições e o "Atual" | `main.ts`, `servidor/servidor.ts` |
| **Arrastar** na área de desenho da **nota** (editando, no modo **Desenhar**) | Desenha com o **lápis** (na cor escolhida) ou apaga com a **borracha** (os botões da barra de baixo), por cima do texto; no modo **Escrever** o mouse vai para o texto. Vale ao Salvar, Cancelar desfaz | `ui/desenhoNota.ts` |
| **Arrastar** tokens ou fichas até o ladrilho **Pasta de cima** (o 1º da grade, dentro de uma pasta) / **duplo clique** nele | Tira os itens desta pasta (vão para a pasta pai) / sobe um nível | `ui/pastas.ts` |
| **Arrastar** a barra de cima / o **canto inferior direito** da janela da **nota** | Move / redimensiona a janela; o navegador lembra o lugar e o tamanho (sem nada guardado, ela abre grande e no meio da tela) | `ui/notas.ts` |
| **Clique direito** numa nota da **lista** (aba Notas da bolsa) | Com várias notas selecionadas, abre o menu da SELEÇÃO (Grupos… do mestre, Excluir N notas). Com uma só, abre o **menu da nota** (como nos tokens e fichas): Abrir, Editar, Renomear (o NOME na lista: Enter ou clicar fora salva, Esc cancela), Mostrar aos jogadores (só o mestre) e Excluir; cada item só para quem pode (08/12/2026) | `ui/notas.ts` |
| **Clique direito** num **cartão** da ficha (no texto em leitura ou na lista lateral) | Além de rolar livre/de mestre: **Adicionar ao acesso rápido** e a linha **Cor do cartão** (as cores da barra rápida; escreve `{cor}` no texto e salva, se a ficha não tinha outras mudanças) (08/12/2026) | `ui/editorFicha.ts` |
| **Clique** numa **rolagem de dentro de um cartão** (o botão `8d6` de `[8d6]{dano}`, no texto em leitura) | Rola SÓ ela (não o cartão inteiro): no chat sai uma rolagem comum com o nome do cartão e a tag dela (o número se arrasta até o token). O cartão inteiro continua no clique no NOME dele (11/12/2026) | `ui/editorFicha.ts` (`rolarExpressao`) |
| **Clique direito** numa **rolagem de dentro de um cartão** (o botão, com dado) | **Rolagem de mestre**, **Rolagem livre** (só ela), **Tipo de dano ▸**, **Tipo de cura ▸** e **Tirar o efeito** (a tag é escrita no texto) (11/12/2026) | `ui/editorFicha.ts` |
| **Clique direito** numa **[conta] sem dado** de dentro de um cartão (ex.: `[CD_MAGIA]`, no texto em leitura) | O menu do cartão e mais **Tipo de dano ▸**, **Tipo de cura ▸** e **Tirar o efeito** DESSA conta (11/12/2026) | `ui/editorFicha.ts` |
| **Clique** no botão **"Rolar <próxima>"** de um cartão de rolagem no chat (rolagens ENCADEADAS: `(Ataque)[..](Dano)[..]` coladas na ficha) | Rola a próxima da corrente, com o mesmo token e do mesmo jeito (de mestre ou livre) da que a criou | `ui/chat.ts`, `main.ts` (`rolarRolagemDeFicha`) |

### Toque (celular)

Um dedo arrastando o espaço vazio move a visão. Com uma ferramenta ligada o dedo é dela (volte a Mover pelo ponteiro do Acesso rápido das FERRAMENTAS, no topo, à direita dos ícones dos painéis; não confundir com a barra de acesso rápido das ROLAGENS, no pé do mapa). Desde 06/12/2026 (`tabuleiro/interacao.ts`): **pinça** = zoom (o ponto entre os dedos fica parado); **dois dedos** arrastando = move a visão; **segurar um dedo parado** (0,55 s) = **botão direito** ali (menu do mapa no vazio, menu do token em cima de um token). No celular, a **barra de baixo** alterna Mapa / Chat / Bolsa (as Notas são uma subaba da Bolsa) e o botão **Ferramentas** abre a pilha da esquerda (`ui/celular.ts`). **Pôr um token da bolsa no mapa pelo toque** (11/12/2026): **segurar o dedo parado** no token da bolsa por um instante (0,22 s) e arrastar; no celular a vista troca para o Mapa assim que o dedo anda, e o token cai onde o dedo soltar. Deslizar sem segurar rola a lista; tocar e soltar seleciona (`ui/bolsa.ts`).

## Ideias para depois (ainda NÃO feitas)

Abrir o Desenho e o Fog por tecla, trocar de aba da coluna da direita, rolar o último dado, lápis e borracha por letra. Ver `BRAINSTORM.md` ("ATALHOS DE TECLADO").
