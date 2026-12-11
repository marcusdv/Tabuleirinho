// =====================================================================
// FICHAS DE EXEMPLO que vêm SEMPRE no jogo, para quem está começando se familiarizar com o texto das fichas (variáveis, recursos, rolagens, páginas, formatação):
//   - "Goblin Guerreiro": ficha de MONSTRO (básica): o HP vem de `PV:: 10` e cada peça no tabuleiro guarda o seu; a imagem do token dele é um goblin desenhado pelo Claude (WebP 256×256).
//   - "Thorin Escudo-de-Carvalho": ficha de JOGADOR (tem RECURSOS: `NOME::mín:inicial:máx`), com DUAS páginas: a ficha e os itens mágicos.
// COMPARTILHADO entre o navegador e o servidor (só dados, sem imports). O servidor as cria UMA vez (marca `exemplos` em `dados/mesa.json`; se o dono as apagar, não voltam;
// `SEM_EXEMPLOS=1` desliga, e os testes automáticos usam isso) e o modo local (sem servidor) as cria toda vez que a página abre (menos nos testes automáticos).
// =====================================================================

export const NOME_GOBLIN = "Goblin Guerreiro";

/** O texto da ficha (variáveis e rolagens no formato do jogo). */
export const TEXTO_GOBLIN = "# Goblin Guerreiro\nFeérico Pequeno (Goblinoide), Caótico e Neutro\n\nFOR:: 8\nDES:: 15\nCON:: 10\nINT:: 10\nSAB:: 8\nCAR:: 8\nPROF:: 2\n\nMOD_FOR:: (FOR - 10) / 2\nMOD_DES:: (DES - 10) / 2\nMOD_CON:: (CON - 10) / 2\nMOD_INT:: (INT - 10) / 2\nMOD_SAB:: (SAB - 10) / 2\nMOD_CAR:: (CAR - 10) / 2\n\nCA:: 15\nPV:: 10\nFURTIVIDADE:: MOD_DES + PROF * 2\nPERCEPCAO_PASSIVA:: 10 + MOD_SAB\n\n## Pontos de Vida e testes\n(Pontos de Vida)[3d6]\n(Iniciativa)[1d20 + MOD_DES]\n(Furtividade)[1d20 + FURTIVIDADE]\n\n## Salvaguardas\n(Salvaguarda de Força)[1d20 + MOD_FOR]\n(Salvaguarda de Destreza)[1d20 + MOD_DES]\n(Salvaguarda de Constituição)[1d20 + MOD_CON]\n(Salvaguarda de Inteligência)[1d20 + MOD_INT]\n(Salvaguarda de Sabedoria)[1d20 + MOD_SAB]\n(Salvaguarda de Carisma)[1d20 + MOD_CAR]\n\n## Características\nIniciativa +2 (12). Deslocamento 9 m.\nPerícias: Furtividade +6.\nEquipamento: Armadura de Couro, Cimitarra, Escudo, Arco Curto.\nSentidos: Visão no Escuro 18 m, Percepção Passiva 9.\nIdiomas: Comum, Goblin.\nNível de Desafio 1/4 (50 XP). Bônus de Proficiência +2.\n\n## Ações\nCimitarra. Jogada de Ataque Corpo a Corpo, alcance 1,5 m: (Ataque da Cimitarra)[1d20 + MOD_DES + PROF](Dano da Cimitarra)[1d6 + MOD_DES]{dano:corte-horizontal} Cortante (média 5), mais (Dano extra da Cimitarra)[1d4] Cortante (média 2) se a jogada de ataque tiver Vantagem.\n\nArco Curto. Jogada de Ataque à Distância, alcance 24/96 m: (Ataque do Arco Curto)[1d20 + MOD_DES + PROF](Dano do Arco Curto)[1d6 + MOD_DES]{dano:flecha} Perfurante (média 5), mais (Dano extra do Arco Curto)[1d4] Perfurante (média 2) se a jogada de ataque tiver Vantagem.\n\n## Ações Bônus\nEscapada Ágil. O goblin executa a ação Desengajar ou Esconder.";

/** A miniatura do token: um "data:image/webp;base64,..." (o formato que os tokens usam). */
export const IMAGEM_GOBLIN = "data:image/webp;base64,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";

// Uma ficha de JOGADOR (tem recursos: NOME::mín:inicial:máx; o PV máximo é uma CONTA do nível e da CON). Só pode ter UM token por CENA (mapa), e a barra de vida do token dela mostra, ao vivo, o PV da ficha.
// (O Goblin acima é de monstro: o HP dele nasce quando a peça entra no tabuleiro.) Duas páginas: a ficha e os itens mágicos.
export const NOME_THORIN = "Thorin Escudo-de-Carvalho";
export const ABAS_THORIN: { nome: string; texto: string }[] = [
    { nome: "Ficha", texto: "# Thorin Escudo-de-Carvalho\nAnão, Guerreiro nível 5\n\nFOR:: 16\nDES:: 12\nCON:: 15\nNIVEL:: 5\nPROF:: 3\nVISAO_NOTURNA:: 9\nMOD_FOR:: (FOR - 10) / 2\nMOD_DES:: (DES - 10) / 2\nMOD_CON:: (CON - 10) / 2\nCA:: 18\nPV_MAX:: (10 + MOD_CON) + (NIVEL - 1) * (6 + MOD_CON)\n\n## Recursos\n(mín:inicial:máx; uma conta vai ENTRE PARÊNTESES e não leva dados)\nPV::0:(PV_MAX):(PV_MAX)\nFLECHAS::0:20:20\nOURO::0:150:999999999\nEXAUSTAO::0:0:6\n\n## Ataques\n(Ataque com machado)[1d20 + MOD_FOR + PROF](Dano do machado)[1d12 + MOD_FOR]{dano}\n(Tiro com arco)[1d20 + MOD_DES + PROF]\n\n## Testes\n(Iniciativa)[1d20 + MOD_DES]\n" },
    { nome: "Itens mágicos", texto: "# Itens mágicos\nVeja que os recursos e as variáveis da outra página valem aqui também.\n\n## Machado Flamejante +1\nBONUS_MACHADO:: 1\n(Ataque flamejante)[1d20 + MOD_FOR + PROF + BONUS_MACHADO](Dano flamejante)[1d12 + MOD_FOR + BONUS_MACHADO]{dano}(Chamas)[1d6]{dano}\nRolagens ENCADEADAS: role o ataque e o chat mostra o botão do dano cortante; o cartão do dano mostra o botão das chamas (de fogo).\n\n## Anel de Proteção\nConcede +1 na CA e nos testes de resistência.\n\n## Poções de Cura\nPOCOES::0:3:3\nCada poção recupera (Poção de Cura)[2d4 + 2] pontos de vida. Gaste uma diminuindo o recurso POCOES no painel.\n\n## Botas Élficas\nSeus passos não fazem barulho: **vantagem** em testes de Furtividade.\n\n## Capa da Sorte\nUma vez por descanso longo, role de novo um d20: (Re-rolagem da capa)[1d20].\n\n## Pergaminho de Bola de Fogo\nUm CARTÃO: clique no nome para mandar o texto ao chat. Os [ ] de dentro são calculados ou rolados na hora (a CD e o dano).\n(Bola de Fogo)\"\"\"\n# Bola de Fogo\nEvocação de 3º nível, alcance 45 m.\nCada criatura na esfera de 6 m faz uma salvaguarda de Destreza, CD [8 + PROF + MOD_DES].\nDano: [8d6] de fogo, ou metade se passar.\n\"\"\"\n" },
];

// A CLÉRIGA AURORA (19/11/2026): um token que CURA, para testar as ETIQUETAS de efeito das rolagens. Depois do colchete, `{cura}` faz o número arrastado do chat SOMAR ao HP da criatura (o número aparece
// dentro de um coração verde); `{dano}` marca o dano de forma explícita (o número leva uma espada); sem etiqueta o número tira HP, como sempre. Funciona também dentro de um cartão. Ficha de
// monstro/aliado simples (sem recursos): pode ter vários tokens no tabuleiro.
export const NOME_CLERIGA = "Clériga Aurora";
export const TEXTO_CLERIGA = [
    "# Clériga Aurora",
    "Humana, Clériga nível 3",
    "",
    "SAB:: 16",
    "NIVEL:: 3",
    "PROF:: 2",
    "MOD_SAB:: (SAB - 10) / 2",
    "PV:: 22",
    "VISAO_NOTURNA:: 9", // (visão no escuro, em metros: sistema de visão, 07/12/2026)
    "",
    "## Cura",
    "O número vai para um coração: arraste-o até uma criatura para curá-la.",
    "(Curar Ferimentos)[1d8 + MOD_SAB + 3]{cura}",
    "(Palavra de Cura)[2d4 + MOD_SAB]{cura}",
    "(Poção de cura)[2d4 + 2]{cura}",
    "",
    "## Ataques",
    "O {dano} é opcional: sem etiqueta o número também tira HP.",
    "(Ataque com a maça)[1d20 + MOD_SAB + PROF](Dano da maça)[1d6 + MOD_SAB]{dano}",
    "(Chama Sagrada)[1d8]{dano}",
    "",
    "## Cartão",
    "Cada número do cartão tem a sua etiqueta.",
    '(Cura em Massa)"""',
    "Aurora ergue o símbolo sagrado: todos os aliados ao alcance recuperam [2d6 + MOD_SAB]{cura} pontos de vida.",
    "Se o alvo for um morto-vivo, ele sofre [2d6]{dano} de dano radiante.",
    '"""',
].join("\n");

// A FICHA "TESTE DE DADOS" (19/11/2026, pedido do dono): uma rolagem de CADA dado (d4 a d1000), para ver as cores dos dados na lista lateral, na leitura e no modo de edição, e para conferir
// o resto do que a ficha mostra com rolagens: fórmulas com vários dados (a cor de cada termo), rolagem sem nome, variável (a caixa do cálculo) e um nome comprido (reticências). Sem recursos:
// pode ter vários tokens. Para mudar as cores, ver o bloco "CORES DOS DADOS NAS FICHAS" em `src/css/editorFicha.css`.
export const NOME_DADOS = "Teste de Dados";
export const TEXTO_DADOS = [
    "# Teste de Dados",
    "Clique em qualquer rolagem (na lista da direita ou aqui no texto) para rolar. Serve para ver a cor de cada dado.",
    "",
    "## Um de cada dado",
    "(Dado d4)[1d4]",
    "(Dado d6)[1d6]",
    "(Dado d8)[1d8]",
    "(Dado d10)[1d10]",
    "(Dado d12)[1d12]",
    "(Dado d20)[1d20]",
    "(Dado d100)[1d100]",
    "(Dado d1000)[1d1000]",
    "",
    "## Vários dados juntos",
    "O botão leva a cor do PRIMEIRO dado; cada termo da fórmula leva a cor do seu.",
    "(Ataque furtivo)[1d20 + 2d6 + 1d4]",
    "(Golpe pesado)[1d12 + 1d8 + 1d10]",
    "(Percentil)[1d100 + 1d10]",
    "",
    "## Sem nome e com variável",
    "Sem nome, a fórmula fica à mostra: [1d20 + 1d6]",
    "BONUS:: 3",
    "(Ataque com bônus)[1d20 + BONUS]",
    "",
    "## Nome comprido",
    "(Um nome bem comprido para testar as reticências do botão)[1d8]",
].join("\n");
