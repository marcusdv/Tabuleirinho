// =====================================================================
// PROTOCOLO da rede: o formato das mensagens trocadas entre o navegador e o servidor (WebSocket, em JSON).
// Este arquivo é COMPARTILHADO (o servidor e o navegador usam o mesmo): sem PixiJS, sem HTML.
//
//   - PedidoDoCliente: o que o navegador PEDE (mover um token, escrever no chat, rolar dados...).
//   - EventoDoServidor: o que o servidor AVISA a todos depois de validar e aplicar um pedido.
//
// REGRA DE SEGURANÇA (BRAINSTORM.md): tudo que chega de um navegador é dado NÃO confiável. `lerPedido` confere a
// FORMA de cada pedido (tipos certos, nenhum campo a mais) e devolve um objeto limpo, ou null. O sentido
// (o token existe? essa posição cabe? o texto passa do limite?) é conferido depois, pelas regras de estado.ts.
// =====================================================================

import { eGrupoDeParede, limparColuna, limparMetrosDeLuz, limparParede, limparPontoDeLuz, paredesDaLinha, type Coluna, type GrupoDeParede, type LuzDoMapa, type Parede, type PontoDeLuz, type TipoDeParede } from "./visao.ts";
import { limparDadosDaArea, limparEmanacao, type DadosDaArea } from "./areas.ts";
import { FORMAS_DE_PING, MAX_ABAS_FICHA, MAX_CASAS, MAX_PONTOS_DA_LINHA_DE_PAREDE, MAX_PAREDES_POR_MAPA, MAX_COLUNAS_POR_MAPA, MAX_BYTES_DESFAZER_AREA, MAX_PONTOS_REGUA, MAX_ACOES_MESA, MAX_CARACTERES_APELIDO, MAX_CARACTERES_IMAGEM_TOKEN, MAX_CARACTERES_NOME_VARIAVEL, MAX_CARACTERES_QUANTIA_ACAO, MAX_CARACTERES_TEXTO_FICHA, MAX_GRUPOS, MAX_STATUS_TOKEN, MAX_TOKENS_ACAO_EM_GRUPO, MAX_VALOR_VARIAVEL_QUE_MUDA, MAX_TEXTO_NOTA, MAX_NOME_NOTA,
    MAX_TITULO_NOTA, MAX_CARACTERES_NOME_ROLAGEM } from "./config.ts";
import { lerAcaoDaIniciativa, type AcaoDaIniciativa, type Iniciativa } from "./iniciativa.ts";
import { idDeUsuarioValido, LIMITE_MAXIMO_POR_JOGADOR, type NivelDeAcesso, type Permissoes, type TipoDeItem } from "./permissoes.ts";
import { limparCondicao, type Condicao } from "./condicoes.ts";
import { limparDesenho, type Desenho, type NovoDesenho } from "./estado.ts";
import { limparTraco, MAX_TRACOS_FOG, type TracoDeFog } from "./fog.ts";
import { eImagemDeNota, eAcessoDeNota, eFonteDeNota, eTamanhoDeFonteDaNota, eTipoDeNota, limparDesenhoDaNota, limparGruposDaNota, limparPessoas, type AcessoDaNota, type FonteDaNota, type Nota, type PessoaDaNota, type TipoDeNota, type TracoDaNota } from "./notas.ts";
import type { AbaFicha, AcaoDaMesa, AcaoNova, Ficha, GradeDaMesa, Grupo, Mensagem, MudancasToken, Pasta, StatusDoToken, StatusNovo, Token, ValorDeStatus } from "./estado.ts";

/** Os tipos de ping: ponto comum, "?" (Sumiu), "X" (Perigo), duas setas (Avançar), escudo (Ajuda) e os outros que estão em `DADOS_DAS_FORMAS_DE_PING` (config.ts). */
export type FormaDePing = (typeof FORMAS_DE_PING)[number];

/** Uma casa (coluna, linha) da régua. */
export interface CasaDaRegua {
    col: number;
    row: number;
}

/** Um jogador conectado à mesa. */
/** Uma conta como a tela Contas do mestre a vê (nunca leva senha, sal nem token). */
export interface ResumoDaConta {
    usuario: string; // o id de usuário (`u_ana`)
    nome: string;
    criadaEm: number;
    ultimoAcesso: number | null;
    mestre: boolean; // é a conta do mestre (a 1ª criada no computador do servidor)
    sessoes: number; // quantas sessões abertas (navegadores onde ela está logada)
    online: boolean; // está conectada na mesa agora
    banida: boolean;
    trocarSenha: boolean; // o mestre redefiniu e ela ainda não escolheu a nova
}

export interface Jogador {
    id: number;
    apelido: string;
    usuario?: string; // o ID de usuário estável (o servidor o preenche; é o que as permissões usam)
    mestre?: boolean; // tem poder de MESTRE agora (o servidor preenche)
    /** Esta pessoa está NA MESMA CENA (no mesmo mapa) de quem recebe a lista? O servidor calcula para cada destinatário (assim os ids dos mapas não vazam). */
    naMinhaCena?: boolean;
    /** O mapa em que a pessoa está (o servidor só preenche para o MESTRE, que sabe os ids): a aba Mapas mostra "jogadores aqui". */
    mapa?: string | null;
    /** (só para o MESTRE) a pessoa foi levada a um mapa que NÃO tem permissão de ver. */
    semPermissao?: boolean;
}

/** Um mapa da BIBLIOTECA da mesa (a imagem fica num arquivo no servidor, nunca na mensagem): quem o escolhe baixa por `/mapas/<id>`. O `id` é gerado pelo servidor (16 caracteres hexadecimais). */
export interface RegistroDeMapa {
    id: string;
    nome: string;
    tipo: "png" | "jpeg" | "webp";
    largura: number; // pixels, lidos no cabeçalho da imagem
    altura: number;
    bytes: number;
    /** QUEM VÊ este mapa (pedido do dono, 17/11/2026): o mestre sempre vê; `todos` = todos os jogadores; senão, só os `usuarios` listados (nenhum = só o mestre). Quem não vê o mapa atual vê o tabuleiro vazio. Sem o campo: todos. */
    quemVe?: { todos: boolean; usuarios: string[] };
    /** O tamanho do tabuleiro DESTE mapa (cada mapa tem o seu; sem o campo vale o da mesa). */
    colunas?: number;
    linhas?: number;
    /** A grade (espessura e cor) DESTE mapa: cada mapa tem a sua (sem o campo vale a da mesa). */
    grade?: GradeDaMesa;
    /** PASTAS E GRUPOS DOS MAPAS (11/12/2026, pedido do dono: "igual a fichas, tokens e notas"): a pasta (tipo "mapas") onde o mapa está (sem o campo = na raiz) e os
     *  GRUPOS da mesa em que ele está (só para organizar e filtrar a aba Mapas; só o MESTRE vê e muda, como a biblioteca inteira). */
    pasta?: number | null;
    grupos?: number[];
}

/** O formato de um id de mapa (o servidor gera; um pedido com outra coisa é recusado). */
export const ID_DE_MAPA = /^[0-9a-f]{16}$/;

/** O que o navegador PEDE ao servidor. */
export type PedidoDoCliente =
    | { tipo: "entrar"; apelido: string }
    | { tipo: "colocar_token"; id: number; col: number; row: number } // soltar um token no mapa (mover ou tirar da bolsa)
    | { tipo: "guardar_token"; id: number } // soltar um token na bolsa
    | { tipo: "alternar_condicao"; id: number; condicao: string } // liga/desliga uma condição (ex.: "morto") de um token; o servidor confere, grava e avisa todos
    | { tipo: "ajustar_valor_ficha"; ficha: number; nome: string; delta: number } // SOMAR `delta` (+ ou -) ao valor atual de uma variável que muda da ficha: o SERVIDOR limita ao intervalo, grava e avisa todos
    | { tipo: "iniciativa"; acao: AcaoDaIniciativa } // uma ação na ordem de COMBATE (adicionar, remover, mover, valor, ordenar, resetar, próxima vez...): o SERVIDOR aplica, guarda e avisa todos
    | { tipo: "arrastar_resultado_varios"; tokens: number[]; mensagem: number; indice?: number; dado?: number } // o mesmo, solto em VÁRIOS tokens selecionados (06/12/2026): cada um recebe o total, com uma frase POR TOKEN no chat
    | { tipo: "arrastar_resultado"; token: number; mensagem: number; indice?: number; dado?: number } // o TOTAL de uma rolagem do chat (ou um DADO dela, `dado` = a posição) foi solto num token: ele perde essa quantidade do status marcado; o SERVIDOR lê o total da mensagem (o navegador não manda número)
    | { tipo: "aplicar_acao_varios"; tokens: number[]; acao: number; valor: string } // a mesma ação em VÁRIOS tokens de uma vez (dano ou cura em área): os dados são rolados UMA vez (o mesmo total para todos)
    | { tipo: "condicao_varios"; tokens: number[]; condicao: string; ligar: boolean } // LIGA ou desliga uma condição em vários tokens de uma vez
    | { tipo: "aplicar_acao"; token: number; acao: number; valor: string } // aplicar uma ação (Dano, Cura...) a um token: `valor` = um número ou dados ("2d6+3"); o SERVIDOR sorteia e aplica
    | { tipo: "definir_acoes"; acoes: AcaoNova[] } // mudar as AÇÕES da mesa inteira (criar, excluir)
    | { tipo: "definir_status"; status: StatusNovo[] } // mudar os STATUS (barras) da MESA INTEIRA: vale para todos os tokens e peças; o SERVIDOR guarda e avisa todos
    | { tipo: "definir_grade"; espessura: number; cor: string | null; alfa?: number } // mudar a espessura e a cor da grade da MESA (só o mestre): o servidor limpa, grava e avisa todos
    | { tipo: "definir_tamanho"; colunas: number; linhas: number } // mudar o tamanho do tabuleiro (trocar de mapa, botões de colunas/linhas, Alinhar mapa): o SERVIDOR é quem decide e avisa todos
    | { tipo: "colocar_modelo"; modelo: number; col: number; row: number; valores?: { id: number; atual: number }[]; condicoes?: string[] } // arrastar um token da BOLSA para o tabuleiro: o SERVIDOR cria uma PEÇA (cópia temporária); `valores`/`condicoes` só no "Desfazer" de uma remoção
    | { tipo: "enviar_mensagem"; texto: string }
    | { tipo: "rolar_dados"; lados: number; quantidade: number; modificador: number; secreta?: boolean } // `secreta` = MODO MESTRE (clique direito): só o(s) mestre(s) e quem rolou veem o resultado; vale também em `rolar_conta`, `rolar_ficha` e `usar_cartao`
    | { tipo: "rolar_conta"; texto: string; secreta?: boolean } // o "/r" do chat: uma conta com dados (o servidor confere, sorteia e manda o cartão)
    | { tipo: "criar_token"; nome: string; cor: number; corBorda: number; tamanho: number; imagem: string | null; ficha?: number | null } // o SERVIDOR dá o id e cria o arquivo (`ficha` = "Gerar um token" a partir de uma ficha)
    | { tipo: "editar_token"; id: number; mudancas: MudancasToken } // nome, tamanho, cores, imagem e/ou a emanação (aura)
    | { tipo: "duplicar_token"; id: number } // DUPLICA um token da bolsa (igual, com ficha, grupos e pasta; sem o favorito; ficha ÚNICA fica vazia): o SERVIDOR cria o arquivo e responde com "token_criado"
    | { tipo: "excluir_token"; id: number } // apaga o token E o arquivo dele
    | { tipo: "salvar_condicao"; condicao: Condicao } // o MESTRE cria (id novo) ou edita (id que já existe) UMA condição: nome, descrição (o texto do balão) e o ícone (o "print" da imagem). Um pedido por condição: uma lista inteira com imagens não cabe numa mensagem
    | { tipo: "excluir_condicao"; id: string } // o MESTRE exclui uma condição (ela sai de todos os tokens que a tinham)
    | { tipo: "restaurar_condicoes" } // o MESTRE recria as condições de FÁBRICA que foram excluídas (as que existem ficam como estão)
    | { tipo: "criar_ficha"; token?: number } // o SERVIDOR dá o id e cria o arquivo NA HORA (a ficha nasce vazia, "Ficha N"); com `token` (um token da bolsa SEM ficha), ela nasce com o NOME do token e já fica LIGADA a ele
    | { tipo: "editar_ficha"; id: number; versao: number; nome?: string; abas?: AbaFicha[] } // `versao` = a que a pessoa tinha na tela ao abrir; `abas` = a lista INTEIRA de abas (1 a 6)
    | { tipo: "duplicar_ficha"; id: number } // DUPLICA uma ficha (mesmo texto e páginas, sem o favorito e SEM tokens ligados): o SERVIDOR cria o arquivo e responde com "ficha_criada"
    | { tipo: "excluir_ficha"; id: number } // apaga a ficha E o arquivo dela
    | { tipo: "mostrar_nota"; id: number } // MOSTRAR AOS JOGADORES (08/12/2026, só o mestre): a nota abre na tela de todos; uma nota PRIVADA passa a "Todos leem"
    | { tipo: "criar_nota"; tipoNota: TipoDeNota } // NOTAS (06/12/2026): o SERVIDOR dá o id, grava `dados/notas/<id>.json` e devolve "nota" (nasce privada, de quem pediu)
    | { tipo: "editar_nota"; id: number; titulo?: string; nome?: string; tipoNota?: TipoDeNota; fonte?: FonteDaNota; tamanhoFonte?: number; texto?: string; acesso?: AcessoDaNota; pessoas?: PessoaDaNota[]; desenho?: TracoDaNota[]; imagem?: string; grupos?: number[] } // `grupos` (09/12/2026): os grupos da nota, só o mestre; `pessoas`: os jogadores com acesso individual (a lista inteira); o servidor confere a permissão (`mudarNota`, notas.ts)
    | { tipo: "excluir_nota"; id: number } // só o dono e o mestre
    | { tipo: "marcar_ficha"; id: number; favorito?: boolean; grupos?: number[] } // estrela e/ou grupos da ficha: NÃO sobe a versão (não é o conteúdo)
    | { tipo: "criar_grupo"; nome: string; cor: number } // o SERVIDOR dá o id e cria o arquivo em dados/grupos/
    | { tipo: "editar_grupo"; id: number; nome?: string; cor?: number }
    | { tipo: "excluir_grupo"; id: number } // apaga o grupo E a marca dele em todos os tokens e fichas (os itens ficam)
    | { tipo: "rolar_ficha"; id: number; versao: number; aba: number; indice: number; token?: number | null; secreta?: boolean; nome?: string; cartao?: number } // `cartao` (11/12/2026): rola só a [expressão] `indice` de DENTRO do cartão `cartao` // `nome` (06/12/2026): o botão de ENCADEAMENTO do chat e o ACESSO RÁPIDO mandam o nome, e o servidor confere (ou acha a rolagem pelo nome, se ela mudou de lugar) // rola a rolagem de posição `indice` da ABA `aba` da ficha SALVA (na versão `versao`)
    | { tipo: "definir_mapa"; id: string | null; colunas?: number; linhas?: number } // o MESTRE troca o mapa atual (null = nenhum); o servidor confere que ele existe e avisa todos
    | { tipo: "desenhar"; desenho: NovoDesenho; ref?: string } // um desenho novo (lápis ou forma) no mapa atual; o SERVIDOR confere, dá o id e o autor e avisa todos (`ref` volta junto, para quem desenhou reconhecer o seu)
    | { tipo: "apagar_desenhos"; ids: number[] } // apagar desenhos (a borracha, o Ctrl+Z, "Apagar tudo"): o servidor apaga só os que a pessoa pode (o mestre, todos; os outros, os próprios)
    | { tipo: "liberar"; item: TipoDeItem | "grupos" | "pastas"; id: number; usuario: string; nivel: NivelDeAcesso | null } // o MESTRE libera um token, uma ficha ou um GRUPO a um jogador como leitor ou editor (nivel null = tirar a liberação)
    | { tipo: "definir_limites"; tokens: number; fichas: number } // o MESTRE muda os limites por jogador (configuração da mesa)
    | { tipo: "criar_pasta"; tipoDaPasta: "tokens" | "fichas" | "notas" | "mapas"; nome: string; pai: number | null } // PASTAS da bolsa: criar uma (o mestre, ou um jogador: vira o dono); "notas" desde 09/12/2026; "mapas" (só o mestre) desde 11/12/2026
    | { tipo: "editar_pasta"; id: number; nome?: string; pai?: number | null } // renomear e/ou pôr dentro de outra pasta (o dono da pasta, um editor dela ou o mestre)
    | { tipo: "excluir_pasta"; id: number } // apagar (o que estava dentro sobe um nível; nada é apagado junto)
    | { tipo: "mover_para_pasta"; item: "tokens" | "fichas" | "notas"; ids: number[]; pasta: number | null } // pôr itens numa pasta (arrastar na bolsa); null = raiz
    | { tipo: "fog_ativar"; mapa: string; ativo: boolean; cobrirTudo?: boolean } // o MESTRE liga/desliga o fog de um mapa (ao ligar, `cobrirTudo` o começa todo coberto)
    | { tipo: "fog_pintar"; tracos: TracoDeFog[] } // o MESTRE pinta o fog do mapa em que está (cobre ou revela, com um pincel redondo)
    | { tipo: "fog_preencher"; cobrir: boolean } // o MESTRE cobre ou revela o mapa inteiro
    // O PAINEL VISÃO do mestre (sistema de visão, etapas 3 e 4, 07/12/2026): tudo no mapa em que o mestre está. Só o mestre (o servidor confere).
    | { tipo: "paredes_criar"; pontos: { x: number; y: number }[]; paredeTipo?: TipoDeParede } // uma LINHA de pontos: cada par seguido vira uma parede (`paredeTipo`: porta ou janela, 08/12/2026)
    | { tipo: "porta_alternar"; x: number; y: number } // o MESTRE abre ou fecha a porta mais perto do ponto (botão direito nela; 08/12/2026)
    | { tipo: "paredes_apagar"; x: number; y: number } // a borracha de paredes: apaga as que passam perto do ponto (em casas)
    | { tipo: "paredes_limpar"; qual?: GrupoDeParede } // apaga as paredes do mapa: só as comuns, só as portas ou só as janelas (`qual`, 09/12/2026); sem `qual`, TODAS (como antes)
    | { tipo: "area_pintar"; tracos: TracoDeFog[] } // pinta (`cobrir: true`) ou apaga a ÁREA VISÍVEL
    | { tipo: "area_limpar" } // tira a área visível do mapa (volta a valer o mapa todo)
    | { tipo: "visao_resetar" } // esquece o que os jogadores já EXPLORARAM neste mapa
    | { tipo: "colunas_criar"; coluna: Coluna } // uma COLUNA (pilar) que bloqueia a visão
    | { tipo: "colunas_apagar"; x: number; y: number } // a borracha de colunas: apaga as que estão no ponto
    | { tipo: "colunas_limpar" } // apaga todas as colunas do mapa
    | { tipo: "visao_restaurar"; paredes: Parede[]; colunas: Coluna[]; area: string | null } // DESFAZER/REFAZER do painel Visão: põe de volta paredes, colunas e área (em texto) de uma vez
    | { tipo: "visao_apagar"; x: number; y: number } // a borracha do painel Visão: apaga as paredes perto, as colunas e as luzes do mapa no ponto
    | { tipo: "foco_criar"; foco: PontoDeLuz } // um FOCO DE LUZ no mapa (o mestre e os jogadores criam; dá visão a todos os jogadores)
    | { tipo: "foco_mudar"; id: number; x?: number; y?: number; metros?: number } // arrastar o foco ou mudar o alcance (só quem o criou, ou o mestre)
    | { tipo: "foco_apagar"; id: number } // apagar um foco (só quem o criou, ou o mestre)
    | { tipo: "luzes_limpar" } // o mestre apaga todos os focos de luz do mapa
    | { tipo: "luz_token"; id: number; metros: number } // a LUZ de uma peça (0 = apagar): o mestre em qualquer uma, o jogador nas que ele edita
    | { tipo: "mover_jogadores" } // o MESTRE leva todos os jogadores para o mapa em que ele está
    | { tipo: "organizar_mapas"; ids: string[]; pasta?: number | null; grupos?: number[] } // o MESTRE põe mapas numa PASTA (`pasta`; null = raiz) e/ou troca os GRUPOS deles (`grupos`, a lista inteira); 11/12/2026
    | { tipo: "definir_quem_ve_mapa"; id: string; todos: boolean; usuarios: string[] } // o MESTRE escolhe quem vê um mapa da biblioteca (todos os jogadores, jogadores específicos ou só o mestre)
    | { tipo: "banir"; usuario: string; banir: boolean; nome?: string } // o MESTRE bane (ou desbane) um jogador da mesa: ele é desconectado e não consegue entrar de novo
    | { tipo: "definir_mestre"; usuario: string; mestre: boolean } // o MESTRE dá (ou tira) o poder de mestre a outro usuário (o dono do servidor nunca perde)
    | { tipo: "excluir_mapa"; id: string } // o MESTRE apaga um mapa da biblioteca (e o arquivo)
    | { tipo: "restaurar_mapa"; id: string } // o MESTRE clicou em "Desfazer" logo depois de apagar um mapa: o servidor o põe de volta (imagem, cena, fog, peças e posições), se ainda guarda a cópia
    | { tipo: "conta_sessoes"; usuario: string } // (idem) encerra todas as sessões de uma conta: ela é desconectada e precisa entrar de novo
    | { tipo: "conta_apagar"; usuario: string } // (idem) apaga a conta (o nome volta a ficar livre); a do mestre não se apaga
    | { tipo: "limpar_acessos"; usuario: string | null } // (idem) tira as liberações (leitor/editor) de uma pessoa, ou de TODAS (null); a posse dos itens não muda
    | { tipo: "ping"; col: number; row: number; forma: FormaDePing; cor: number } // um PING no mapa (em casas, com fração: o ponto exato clicado) com a `cor` do desenho escolhida (0xRRGGBB); o SERVIDOR confere, limita a frequência e avisa quem está na mesma cena e vê aquele ponto
    | { tipo: "regua"; caminho: CasaDaRegua[] | null; cor: number } // a RÉGUA de quem mede (os pontos em casas; null = a medida sumiu) na `cor` do desenho escolhida: o servidor repassa a quem está na mesma cena
    | { tipo: "area_previa"; area: DadosDaArea | null; cor: number; alfa?: number } // a PRÉVIA de uma área de efeito que a pessoa está posicionando (null = sumiu: ela fixou, cancelou ou soltou a ferramenta) na `cor` do desenho: o servidor repassa a quem está na mesma cena (não é guardada; a área fixada vai por `desenhar`)
    | { tipo: "usar_cartao"; id: number; versao: number; aba: number; indice: number; token?: number | null; secreta?: boolean }; // usa o CARTÃO de posição `indice` da ABA `aba` da ficha SALVA: o servidor calcula/rola as [expressões] e manda o cartão ao chat

/** O que o servidor AVISA aos navegadores. */
export type EventoDoServidor =
    | { tipo: "estado_inicial"; voce: Jogador; colunas: number; linhas: number; status: StatusDoToken[]; acoes: AcaoDaMesa[]; tokens: Token[]; mensagens: Mensagem[]; fichas: Ficha[]; grupos: Grupo[]; valores: Record<string, Record<string, number>>; iniciativa: Iniciativa; mestre: boolean; direto?: boolean; mapa: string | null; mapas: RegistroDeMapa[]; grade: GradeDaMesa; permissoes: Permissoes | null; desenhos: Desenho[]; semPermissao?: boolean; pastas?: Pasta[]; condicoes?: Condicao[]; notas?: Nota[] } // `condicoes`: a lista de condições da mesa (sem ela valem as de fábrica); `permissoes`: o documento inteiro, SÓ para o mestre (null para os jogadores);  `grade`: a espessura e a cor da grade da mesa; `mestre`: esta conexão é a do MESTRE (por enquanto: a do computador do servidor); `mapa`: o id do mapa atual; `mapas`: a biblioteca
    | { tipo: "nota"; nota: Nota } // uma NOTA criada ou mudada (ou que esta pessoa passou a poder ler): quem recebe cria ou troca a dela
    | { tipo: "nota_mostrada"; id: number } // o mestre mostrou esta nota a todos: ela ABRE na tela de quem recebe (08/12/2026)
    | { tipo: "nota_excluida"; id: number } // a nota foi apagada (ou esta pessoa deixou de poder lê-la)
    | { tipo: "token_criado"; token: Token } // já gravado no disco do servidor; nasce guardado na bolsa
    | { tipo: "condicoes_definidas"; condicoes: Condicao[] } // a lista INTEIRA de condições da mesa (depois de "restaurar")
    | { tipo: "condicao_salva"; condicao: Condicao } // uma condição criada ou editada pelo mestre (quem recebe a põe na lista e a ordena)
    | { tipo: "condicao_excluida"; id: string } // uma condição foi excluída (os tokens que a tinham mandam "condicoes_atualizadas")
    | { tipo: "iniciativa_definida"; iniciativa: Iniciativa } // a ordem de combate inteira, como ficou depois de uma ação
    | { tipo: "valores_ficha"; id: number; valores: Record<string, number> } // os valores atuais das variáveis que mudam de uma ficha (NOME em MAIÚSCULAS -> valor): o SERVIDOR já limitou; cada navegador refaz as barras dos tokens dela
    | { tipo: "condicoes_atualizadas"; id: number; condicoes: string[] } // as condições de um token mudaram (a lista inteira, na ordem em que foram aplicadas)
    | { tipo: "valores_atualizados"; id: number; valores: ValorDeStatus[]; efeito?: "dano" | "cura"; tipoDoEfeito?: string; lancador?: number } // `lancador` (11/12/2026): o token que rolou o número arrastado (faz a animação de lançar; nunca o próprio alvo) // `tipoDoEfeito` (11/12/2026): o tipo do dano/cura ("fogo", "luz"...), para a animação // os valores (PV...) de uma peça mudaram (uma ação foi aplicada)
    | { tipo: "acoes_definidas"; acoes: AcaoDaMesa[] } // a lista de ações da mesa mudou
    | { tipo: "status_definidos"; status: StatusDoToken[]; pecas: { id: number; valores: ValorDeStatus[] }[] } // a regra dos status mudou para todos; `pecas`: os valores (PV...) de cada peça, que o servidor já refez
    | { tipo: "luzes_dos_tokens"; luzes: Record<string, number> } // as luzes das peças que esta pessoa pode editar (id → metros); o mestre recebe todas
    | { tipo: "focos_de_luz"; focos: LuzDoMapa[] } // os focos de luz do mapa em que a pessoa está (TODOS recebem: a luz se vê)
    | { tipo: "paredes_definidas"; paredes: Parede[]; colunas: Coluna[]; area: { colunas: number; linhas: number; bits: string } | null } // só ao MESTRE: as paredes e a área visível do mapa dele (07/12/2026)
    | { tipo: "area_pintada"; tracos: TracoDeFog[] } // só aos OUTROS mestres: pinceladas da área visível (quem pinta já as aplicou na hora)
    | { tipo: "visao_dos_jogadores"; colunas: number; linhas: number; vista: string; poligonos?: number[][]; explorado?: string } // só ao MESTRE (07/12/2026): as fontes de visão de TODOS os jogadores conectados no mapa dele e, na 1ª vez no mapa, o explorado de todos somado (os filtros do fog do mestre)
    | { tipo: "visao_definida"; colunas: number; linhas: number; vista: string; poligonos?: number[][]; escuro?: number[]; explorado?: string } // (`escuro`, 10/12/2026: as posições, em `poligonos`, dos que são só VISÃO NO ESCURO: tons de cinza) (`poligonos`, 08/12/2026: o polígono de visão de cada fonte, em casas [x0, y0, x1, y1, ...]: só para DESENHAR a borda da luz reta; src/visao.ts poligonoDeVisao) // a VISÃO NO ESCURO de um JOGADOR no mapa em que ele está (07/12/2026): as fontes (os tokens dele que enxergam no escuro; o navegador refaz a máscara com src/visao.ts) e, na 1ª vez no mapa, o EXPLORADO inteiro (base64)
    | { tipo: "fog_definido"; ativo: boolean; colunas?: number; linhas?: number; bits?: string } // o fog do mapa em que você está (a máscara inteira, em base64; sem fog: só `ativo: false`)
    | { tipo: "fog_pintado"; tracos: TracoDeFog[] } // pinceladas novas do mestre (cada navegador as aplica na máscara que já tem)
    | { tipo: "pasta_definida"; pasta: Pasta } // uma pasta nova ou mudada (só chega a quem pode vê-la)
    | { tipo: "pasta_excluida"; id: number } // a pasta sumiu (apagada, ou esta pessoa deixou de poder vê-la)
    | { tipo: "mapa_definido"; mapa: string | null; colunas?: number; linhas?: number; grade?: GradeDaMesa; semPermissao?: boolean } // `semPermissao`: o mestre levou esta pessoa a um mapa que ela NÃO pode ver (tabuleiro vazio) // o mapa atual mudou (o id na biblioteca; null = nenhum)
    | { tipo: "mapas_definidos"; mapas: RegistroDeMapa[] } // a biblioteca mudou (enviaram ou apagaram um mapa): a lista inteira
    | { tipo: "mapa_excluido"; id: string; nome: string; segundos: number } // (só ao mestre que apagou) o mapa foi apagado; dá para DESFAZER por `segundos` (pedido "restaurar_mapa")
    | { tipo: "grade_definida"; grade: GradeDaMesa } // a espessura e a cor da grade DO MAPA em que você está mudaram (já limpas)
    | { tipo: "tamanho_definido"; colunas: number; linhas: number } // o tamanho do tabuleiro mudou (já limitado ao permitido); cada navegador puxa para dentro os tokens que ficaram fora
    | { tipo: "peca_criada"; token: Token } // uma PEÇA nova no tabuleiro (cópia de um token da bolsa), já gravada no servidor
    | { tipo: "token_editado"; token: Token } // o token inteiro, como ficou
    | { tipo: "token_excluido"; id: number }
    | { tipo: "ficha_criada"; ficha: Ficha }
    | { tipo: "ficha_excluida"; id: number }
    | { tipo: "ficha_editada"; ficha: Ficha } // já gravada no disco do servidor (a ficha inteira, com a versão nova)
    | { tipo: "ficha_conflito"; ficha: Ficha } // só para quem pediu: a ficha mudou desde que ele a abriu; esta é a versão ATUAL // já gravada no disco do servidor
    | { tipo: "grupo_criado"; grupo: Grupo }
    | { tipo: "grupo_editado"; grupo: Grupo }
    | { tipo: "grupo_excluido"; id: number } // quem recebe tira o grupo também de todos os tokens e fichas (`excluirGrupo`)
    | { tipo: "jogadores"; lista: Jogador[] }
    | { tipo: "desenho_criado"; desenho: Desenho; ref?: string } // um desenho novo no mapa (com id e autor); `ref` é o que o autor mandou
    | { tipo: "desenhos_apagados"; ids: number[] }
    | { tipo: "desenhos_definidos"; desenhos: Desenho[] } // os desenhos do mapa inteiro (o mestre trocou de mapa)
    | { tipo: "contas"; contas: ResumoDaConta[] } // SÓ para o mestre que está no computador do servidor: as contas (online ou não, último acesso...) para a tela Contas
    | { tipo: "permissoes"; permissoes: Permissoes } // SÓ para os mestres: o documento de permissões mudou (liberações, limites, mestres)
    | { tipo: "papel"; mestre: boolean } // SÓ para quem mudou de papel (foi promovido ou rebaixado): a interface se refaz
    | { tipo: "token_colocado"; id: number; col: number; row: number; valores?: ValorDeStatus[] } // `valores`: os status temporários (nascem ao sair da bolsa; o SERVIDOR os calcula lendo a ficha)
    | { tipo: "token_guardado"; id: number }
    | { tipo: "mensagem"; mensagem: Mensagem } // texto do chat OU cartão de rolagem (criados só pelo servidor)
    | { tipo: "ping"; col: number; row: number; forma: FormaDePing; cor: number; usuario: string; apelido: string; seu?: boolean } // um ping de alguém da sua cena (`seu`: foi você que pingou)
    | { tipo: "regua"; usuario: string; apelido: string; caminho: CasaDaRegua[] | null; cor: number } // a régua de alguém da sua cena (null = sumiu: ele soltou a ferramenta, saiu ou mudou de mapa)
    | { tipo: "area_previa"; usuario: string; apelido: string; area: DadosDaArea | null; cor: number; alfa?: number } // a prévia de área de alguém da sua cena (null = sumiu)
    | { tipo: "erro"; motivo: string };

/** Limite do texto de um pedido ANTES de qualquer outra conta (o estado.ts aplica o limite de verdade). */
const TEXTO_MAX_BRUTO = 1000;

const eInteiro = (valor: unknown): valor is number => typeof valor === "number" && Number.isSafeInteger(valor);
/** Uma cor 0xRRGGBB (inteiro de 0 a 16777215). */
const eCor = (valor: unknown): valor is number => eInteiro(valor) && valor >= 0 && valor <= 0xffffff;
const eNumero = (valor: unknown): valor is number => typeof valor === "number" && Number.isFinite(valor);
const eTexto = (valor: unknown, maximo: number): valor is string => typeof valor === "string" && valor.length <= maximo;
/** O campo `secreta` (MODO MESTRE) de um pedido de rolagem: ausente ou booleano. Qualquer outra coisa invalida o pedido (nada de valor estranho passando como "talvez"). */
const eSecretaValida = (valor: unknown): boolean => valor === undefined || typeof valor === "boolean";

/** Uma lista de ids de grupos: só inteiros, no máximo MAX_GRUPOS (o sentido, se o grupo existe, é conferido por `limparGrupos`). null se for outra coisa. */
function lerListaDeIds(bruto: unknown): number[] | null {
    if (!Array.isArray(bruto) || bruto.length > MAX_GRUPOS || !bruto.every(eInteiro)) return null;
    return [...(bruto as number[])];
}

/** A lista de status de um token: no máximo MAX_STATUS_TOKEN itens, cada um com nome e variável (texto curto), cor (inteiro) e, se já existia, o id. O estado.ts (`limparStatus`) limpa o conteúdo. null se for outra coisa. */
function lerListaDeStatus(bruto: unknown): StatusNovo[] | null {
    if (!Array.isArray(bruto) || bruto.length > MAX_STATUS_TOKEN) return null;
    const lista: StatusNovo[] = [];
    for (const s of bruto) {
        if (typeof s !== "object" || s === null || Array.isArray(s)) return null;
        const x = s as Record<string, unknown>;
        if (!eTexto(x.nome, TEXTO_MAX_BRUTO) || !eTexto(x.variavel, TEXTO_MAX_BRUTO) || !eInteiro(x.cor)) return null;
        if (x.id !== undefined && !eInteiro(x.id)) return null;
        if ((x.mostrar !== undefined && typeof x.mostrar !== "boolean") || (x.numeros !== undefined && typeof x.numeros !== "boolean") || (x.mostrarNome !== undefined && typeof x.mostrarNome !== "boolean")) return null;
        let quemVe: { dono: boolean; leitores: boolean; outros: boolean } | undefined;
        if (x.quemVe !== undefined) {
            const q = x.quemVe as Record<string, unknown> | null;
            if (typeof q !== "object" || q === null || typeof q.dono !== "boolean" || typeof q.leitores !== "boolean" || typeof q.outros !== "boolean") return null;
            quemVe = { dono: q.dono, leitores: q.leitores, outros: q.outros };
        }
        let grupos: number[] | null | undefined;
        if (x.grupos !== undefined && x.grupos !== null) {
            if (!Array.isArray(x.grupos) || x.grupos.length > MAX_GRUPOS || !x.grupos.every(eInteiro)) return null; // (a lista de grupos em que o status vale; o estado.ts descarta os que não existem)
            grupos = [...(x.grupos as number[])];
        } else grupos = x.grupos;
        lista.push({ ...(x.id !== undefined && { id: x.id }), nome: x.nome, variavel: x.variavel, cor: x.cor, ...(x.mostrar !== undefined && { mostrar: x.mostrar }), ...(x.mostrarNome !== undefined && { mostrarNome: x.mostrarNome }), ...(x.numeros !== undefined && { numeros: x.numeros }), ...(grupos !== undefined && { grupos }), ...(x.semGrupo === true && { semGrupo: true }), ...(x.recebeArrasto === true && { recebeArrasto: true }), ...(x.mortoAoZerar === true && { mortoAoZerar: true }), ...(quemVe !== undefined && { quemVe }), ...((x.posicao === "cima" || x.posicao === "baixo") && { posicao: x.posicao }) }); // (`posicao`: os dois valores vão ao servidor; sem o campo vale EM CIMA)
    }
    return lista;
}

/**
 * Confere a FORMA de um pedido que veio da rede (já convertido de JSON). Devolve um pedido limpo (só os campos
 * conhecidos) ou null se for qualquer outra coisa. Nunca lança erro, não importa o que chegue.
 */
/** Uma lista de ids de tokens para uma ação em ÁREA: de 1 a MAX_TOKENS_ACAO_EM_GRUPO números inteiros, sem repetir. Qualquer outra coisa invalida o pedido. */
function lerIdsDeTokens(bruto: unknown): number[] | null {
    if (!Array.isArray(bruto) || bruto.length < 1 || bruto.length > MAX_TOKENS_ACAO_EM_GRUPO) return null;
    const ids: number[] = [];
    for (const id of bruto) {
        if (!eInteiro(id) || ids.includes(id)) return null;
        ids.push(id);
    }
    return ids;
}

export function lerPedido(bruto: unknown): PedidoDoCliente | null {
    if (typeof bruto !== "object" || bruto === null || Array.isArray(bruto)) return null;
    const p = bruto as Record<string, unknown>;
    switch (p.tipo) {
        case "entrar":
            return eTexto(p.apelido, TEXTO_MAX_BRUTO) ? { tipo: "entrar", apelido: p.apelido } : null;
        case "colocar_token":
            return eInteiro(p.id) && eInteiro(p.col) && eInteiro(p.row) ? { tipo: "colocar_token", id: p.id, col: p.col, row: p.row } : null;
        case "alternar_condicao":
            return eInteiro(p.id) && eTexto(p.condicao, 40) ? { tipo: "alternar_condicao", id: p.id, condicao: p.condicao } : null;
        case "guardar_token":
            return eInteiro(p.id) ? { tipo: "guardar_token", id: p.id } : null;
        case "ajustar_valor_ficha":
            return eInteiro(p.ficha) && eTexto(p.nome, MAX_CARACTERES_NOME_VARIAVEL) && eInteiro(p.delta) && Math.abs(p.delta) <= 2 * MAX_VALOR_VARIAVEL_QUE_MUDA ? { tipo: "ajustar_valor_ficha", ficha: p.ficha, nome: p.nome, delta: p.delta } : null;
        case "iniciativa": {
            const acao = lerAcaoDaIniciativa(p.acao);
            return acao ? { tipo: "iniciativa", acao } : null;
        }
        case "arrastar_resultado":
            return eInteiro(p.token) && eInteiro(p.mensagem) && (p.indice === undefined || eInteiro(p.indice)) && (p.dado === undefined || eInteiro(p.dado)) ? { tipo: "arrastar_resultado", token: p.token, mensagem: p.mensagem, ...(p.indice !== undefined && { indice: p.indice }), ...(p.dado !== undefined && { dado: p.dado }) } : null; // (`indice`: qual número de um CARTÃO foi arrastado)
        case "arrastar_resultado_varios": {
            const ids = lerIdsDeTokens(p.tokens);
            return ids && eInteiro(p.mensagem) && (p.indice === undefined || eInteiro(p.indice)) && (p.dado === undefined || eInteiro(p.dado))
                ? { tipo: "arrastar_resultado_varios", tokens: ids, mensagem: p.mensagem, ...(p.indice !== undefined && { indice: p.indice }), ...(p.dado !== undefined && { dado: p.dado }) }
                : null;
        }
        case "aplicar_acao_varios": {
            const ids = lerIdsDeTokens(p.tokens);
            return ids && eInteiro(p.acao) && eTexto(p.valor, MAX_CARACTERES_QUANTIA_ACAO) ? { tipo: "aplicar_acao_varios", tokens: ids, acao: p.acao, valor: p.valor } : null;
        }
        case "condicao_varios": {
            const ids = lerIdsDeTokens(p.tokens);
            return ids && eTexto(p.condicao, 40) && typeof p.ligar === "boolean" ? { tipo: "condicao_varios", tokens: ids, condicao: p.condicao, ligar: p.ligar } : null;
        }
        case "aplicar_acao":
            return eInteiro(p.token) && eInteiro(p.acao) && eTexto(p.valor, MAX_CARACTERES_QUANTIA_ACAO) ? { tipo: "aplicar_acao", token: p.token, acao: p.acao, valor: p.valor } : null;
        case "definir_acoes": {
            if (!Array.isArray(p.acoes) || p.acoes.length > MAX_ACOES_MESA) return null;
            const acoes: AcaoNova[] = [];
            for (const a of p.acoes) {
                const x = typeof a === "object" && a !== null ? (a as Record<string, unknown>) : null;
                if (!x || !eTexto(x.nome, TEXTO_MAX_BRUTO) || !eInteiro(x.status) || (x.efeito !== "reduzir" && x.efeito !== "aumentar")) return null;
                if (x.id !== undefined && !eInteiro(x.id)) return null;
                acoes.push({ ...(x.id !== undefined && { id: x.id }), nome: x.nome, status: x.status, efeito: x.efeito });
            }
            return { tipo: "definir_acoes", acoes };
        }
        case "definir_status": {
            const status = lerListaDeStatus(p.status);
            return status === null ? null : { tipo: "definir_status", status };
        }
        case "definir_mapa":
            // `colunas` e `linhas` (as duas ou nenhuma): o tamanho do tabuleiro que acompanha o mapa. Vão JUNTOS no mesmo evento, para cada navegador trocar a imagem e o tamanho de uma vez, só depois de a imagem chegar.
            if (!(p.id === null || (typeof p.id === "string" && ID_DE_MAPA.test(p.id)))) return null;
            if (p.colunas === undefined && p.linhas === undefined) return { tipo: "definir_mapa", id: p.id };
            return eInteiro(p.colunas) && eInteiro(p.linhas) ? { tipo: "definir_mapa", id: p.id, colunas: p.colunas, linhas: p.linhas } : null;
        case "desenhar": {
            const desenho = limparDesenho(p.desenho);
            if (!desenho || (p.ref !== undefined && !eTexto(p.ref, 24))) return null;
            return { tipo: "desenhar", desenho, ...(p.ref !== undefined && { ref: p.ref as string }) };
        }
        case "apagar_desenhos": {
            if (!Array.isArray(p.ids) || p.ids.length < 1 || p.ids.length > 5000 || !p.ids.every(eInteiro)) return null;
            return { tipo: "apagar_desenhos", ids: [...(p.ids as number[])] };
        }
        case "liberar":
            return (p.item === "tokens" || p.item === "fichas" || p.item === "grupos" || p.item === "pastas") && eInteiro(p.id) && idDeUsuarioValido(p.usuario) && (p.nivel === null || p.nivel === "leitor" || p.nivel === "editor")
                ? { tipo: "liberar", item: p.item, id: p.id, usuario: p.usuario, nivel: p.nivel }
                : null;
        case "definir_limites":
            return eInteiro(p.tokens) && eInteiro(p.fichas) && p.tokens >= 0 && p.fichas >= 0 && p.tokens <= LIMITE_MAXIMO_POR_JOGADOR && p.fichas <= LIMITE_MAXIMO_POR_JOGADOR ? { tipo: "definir_limites", tokens: p.tokens, fichas: p.fichas } : null;
        case "organizar_mapas": {
            const idsOk = Array.isArray(p.ids) && p.ids.length >= 1 && p.ids.length <= 500 && p.ids.every((x) => typeof x === "string" && ID_DE_MAPA.test(x));
            const pastaOk = p.pasta === undefined || p.pasta === null || eInteiro(p.pasta);
            const gruposOk = p.grupos === undefined || (Array.isArray(p.grupos) && p.grupos.length <= MAX_GRUPOS && p.grupos.every((g) => eInteiro(g)));
            if (!idsOk || !pastaOk || !gruposOk || (p.pasta === undefined && p.grupos === undefined)) return null;
            return {
                tipo: "organizar_mapas",
                ids: [...new Set(p.ids as string[])],
                ...(p.pasta !== undefined && { pasta: p.pasta as number | null }),
                ...(p.grupos !== undefined && { grupos: [...new Set(p.grupos as number[])] }),
            };
        }
        case "definir_quem_ve_mapa":
            return typeof p.id === "string" && ID_DE_MAPA.test(p.id) && typeof p.todos === "boolean" && Array.isArray(p.usuarios) && p.usuarios.length <= 100 && p.usuarios.every((u) => idDeUsuarioValido(u))
                ? { tipo: "definir_quem_ve_mapa", id: p.id, todos: p.todos, usuarios: [...new Set(p.usuarios as string[])] }
                : null;
        case "banir":
            return idDeUsuarioValido(p.usuario) && typeof p.banir === "boolean" && (p.nome === undefined || eTexto(p.nome, 40)) ? { tipo: "banir", usuario: p.usuario, banir: p.banir, ...(p.nome !== undefined && { nome: p.nome as string }) } : null;
        case "conta_sessoes":
            return idDeUsuarioValido(p.usuario) ? { tipo: "conta_sessoes", usuario: p.usuario } : null;
        case "conta_apagar":
            return idDeUsuarioValido(p.usuario) ? { tipo: "conta_apagar", usuario: p.usuario } : null;
        case "limpar_acessos":
            return p.usuario === null || idDeUsuarioValido(p.usuario) ? { tipo: "limpar_acessos", usuario: p.usuario } : null;
        case "definir_mestre":
            return idDeUsuarioValido(p.usuario) && typeof p.mestre === "boolean" ? { tipo: "definir_mestre", usuario: p.usuario, mestre: p.mestre } : null;
        case "fog_ativar":
            return typeof p.mapa === "string" && (ID_DE_MAPA.test(p.mapa) || p.mapa === "_") && typeof p.ativo === "boolean" && (p.cobrirTudo === undefined || typeof p.cobrirTudo === "boolean")
                ? { tipo: "fog_ativar", mapa: p.mapa, ativo: p.ativo, ...(p.cobrirTudo !== undefined && { cobrirTudo: p.cobrirTudo }) }
                : null;
        case "fog_pintar": {
            if (!Array.isArray(p.tracos) || p.tracos.length < 1 || p.tracos.length > MAX_TRACOS_FOG) return null;
            const tracos = p.tracos.map(limparTraco);
            return tracos.every((t) => t !== null) ? { tipo: "fog_pintar", tracos: tracos as TracoDeFog[] } : null;
        }
        case "ping": {
            // O ponto em casas (com fração). Só confere a forma e o tamanho do número; o servidor limita ao tabuleiro da cena.
            const limite = MAX_CASAS + 1;
            const forma = (FORMAS_DE_PING as readonly unknown[]).includes(p.forma) ? (p.forma as FormaDePing) : null;
            return forma && eCor(p.cor) && eNumero(p.col) && eNumero(p.row) && p.col >= -limite && p.col <= limite && p.row >= -limite && p.row <= limite ? { tipo: "ping", col: p.col, row: p.row, forma, cor: p.cor } : null;
        }
        case "regua": {
            if (!eCor(p.cor)) return null;
            if (p.caminho === null) return { tipo: "regua", caminho: null, cor: p.cor };
            if (!Array.isArray(p.caminho) || p.caminho.length < 1 || p.caminho.length > MAX_PONTOS_REGUA + 1) return null;
            const caminho: CasaDaRegua[] = [];
            for (const c of p.caminho as unknown[]) {
                if (typeof c !== "object" || c === null || Array.isArray(c)) return null;
                const { col, row } = c as Record<string, unknown>;
                if (!eInteiro(col) || !eInteiro(row) || col < 0 || col >= MAX_CASAS || row < 0 || row >= MAX_CASAS) return null;
                caminho.push({ col, row });
            }
            return { tipo: "regua", caminho, cor: p.cor };
        }
        case "area_previa": {
            if (!eCor(p.cor)) return null;
            if (p.alfa !== undefined && (typeof p.alfa !== "number" || !Number.isFinite(p.alfa))) return null;
            const alfa = typeof p.alfa === "number" ? { alfa: Math.min(1, Math.max(0.01, Math.round(p.alfa * 100) / 100)) } : {}; // (a opacidade do preenchimento, opcional)
            if (p.area === null) return { tipo: "area_previa", area: null, cor: p.cor, ...alfa };
            const area = limparDadosDaArea(p.area);
            return area ? { tipo: "area_previa", area, cor: p.cor, ...alfa } : null;
        }
        case "fog_preencher":
            return typeof p.cobrir === "boolean" ? { tipo: "fog_preencher", cobrir: p.cobrir } : null;
        case "paredes_criar": {
            if (!Array.isArray(p.pontos) || p.pontos.length < 2 || p.pontos.length > MAX_PONTOS_DA_LINHA_DE_PAREDE) return null;
            const paredes = paredesDaLinha(p.pontos, MAX_PONTOS_DA_LINHA_DE_PAREDE);
            if (paredes.length === 0) return null;
            const paredeTipo = p.paredeTipo === "porta" || p.paredeTipo === "janela" ? p.paredeTipo : undefined;
            return { tipo: "paredes_criar", pontos: (p.pontos as { x: number; y: number }[]).map((q) => ({ x: Number(q?.x), y: Number(q?.y) })), ...(paredeTipo && { paredeTipo }) }; // (o servidor refaz as paredes com `paredesDaLinha`, que descarta as estragadas)
        }
        case "porta_alternar":
            return eNumero(p.x) && eNumero(p.y) ? { tipo: "porta_alternar", x: p.x, y: p.y } : null;
        case "paredes_apagar":
            return eNumero(p.x) && eNumero(p.y) ? { tipo: "paredes_apagar", x: p.x, y: p.y } : null;
        case "paredes_limpar":
            // (`qual` é opcional; se veio, tem de ser um dos três grupos: qualquer outra coisa recusa o pedido)
            if (p.qual === undefined) return { tipo: "paredes_limpar" };
            return eGrupoDeParede(p.qual) ? { tipo: "paredes_limpar", qual: p.qual } : null;
        case "area_pintar": {
            if (!Array.isArray(p.tracos) || p.tracos.length < 1 || p.tracos.length > MAX_TRACOS_FOG) return null;
            const tracos = p.tracos.map(limparTraco);
            return tracos.every((t) => t !== null) ? { tipo: "area_pintar", tracos: tracos as TracoDeFog[] } : null;
        }
        case "area_limpar":
            return { tipo: "area_limpar" };
        case "visao_resetar":
            return { tipo: "visao_resetar" };
        case "colunas_criar": {
            const coluna = limparColuna(p.coluna);
            return coluna ? { tipo: "colunas_criar", coluna } : null;
        }
        case "colunas_apagar":
            return eNumero(p.x) && eNumero(p.y) ? { tipo: "colunas_apagar", x: p.x, y: p.y } : null;
        case "colunas_limpar":
            return { tipo: "colunas_limpar" };
        case "visao_restaurar": {
            // (as listas são conferidas item a item; os estragados saem. A área vai em texto e o servidor a confere com o tamanho do mapa.)
            if (!Array.isArray(p.paredes) || !Array.isArray(p.colunas) || p.paredes.length > MAX_PAREDES_POR_MAPA || p.colunas.length > MAX_COLUNAS_POR_MAPA) return null;
            if (p.area !== null && (typeof p.area !== "string" || p.area.length > MAX_BYTES_DESFAZER_AREA)) return null;
            const paredes = p.paredes.flatMap((x) => { const limpa = limparParede(x); return limpa ? [limpa] : []; });
            const colunas = p.colunas.flatMap((x) => { const limpa = limparColuna(x); return limpa ? [limpa] : []; });
            return { tipo: "visao_restaurar", paredes, colunas, area: p.area as string | null };
        }
        case "visao_apagar":
            return eNumero(p.x) && eNumero(p.y) ? { tipo: "visao_apagar", x: p.x, y: p.y } : null;
        case "foco_criar": {
            const foco = limparPontoDeLuz(p.foco);
            return foco ? { tipo: "foco_criar", foco } : null;
        }
        case "foco_mudar": {
            // (cada campo é opcional, mas o que vier é conferido com as mesmas regras de um foco novo)
            if (!Number.isSafeInteger(p.id)) return null;
            const base = limparPontoDeLuz({ x: p.x ?? 0, y: p.y ?? 0, metros: p.metros ?? 1 });
            if (!base) return null;
            return { tipo: "foco_mudar", id: p.id as number, ...(p.x !== undefined && { x: base.x }), ...(p.y !== undefined && { y: base.y }), ...(p.metros !== undefined && { metros: base.metros }) };
        }
        case "foco_apagar":
            return Number.isSafeInteger(p.id) ? { tipo: "foco_apagar", id: p.id as number } : null;
        case "luzes_limpar":
            return { tipo: "luzes_limpar" };
        case "luz_token": {
            const metros = limparMetrosDeLuz(p.metros);
            return Number.isSafeInteger(p.id) && metros !== null ? { tipo: "luz_token", id: p.id as number, metros } : null;
        }
        case "criar_pasta":
            return (p.tipoDaPasta === "tokens" || p.tipoDaPasta === "fichas" || p.tipoDaPasta === "notas" || p.tipoDaPasta === "mapas") && eTexto(p.nome, 200) && (p.pai === null || eInteiro(p.pai)) ? { tipo: "criar_pasta", tipoDaPasta: p.tipoDaPasta, nome: p.nome, pai: p.pai as number | null } : null;
        case "editar_pasta":
            if (!eInteiro(p.id) || (p.nome !== undefined && !eTexto(p.nome, 200)) || (p.pai !== undefined && p.pai !== null && !eInteiro(p.pai))) return null;
            return { tipo: "editar_pasta", id: p.id, ...(p.nome !== undefined && { nome: p.nome as string }), ...(p.pai !== undefined && { pai: p.pai as number | null }) };
        case "excluir_pasta":
            return eInteiro(p.id) ? { tipo: "excluir_pasta", id: p.id } : null;
        case "mover_para_pasta":
            return (p.item === "tokens" || p.item === "fichas" || p.item === "notas") && Array.isArray(p.ids) && p.ids.length >= 1 && p.ids.length <= 500 && p.ids.every((x) => eInteiro(x)) && (p.pasta === null || eInteiro(p.pasta))
                ? { tipo: "mover_para_pasta", item: p.item, ids: [...new Set(p.ids as number[])], pasta: p.pasta as number | null }
                : null;
        case "mover_jogadores":
            return { tipo: "mover_jogadores" };
        case "excluir_mapa":
            return typeof p.id === "string" && ID_DE_MAPA.test(p.id) ? { tipo: "excluir_mapa", id: p.id } : null;
        case "restaurar_mapa":
            return typeof p.id === "string" && ID_DE_MAPA.test(p.id) ? { tipo: "restaurar_mapa", id: p.id } : null;
        case "definir_grade":
            return typeof p.espessura === "number" && Number.isFinite(p.espessura) && (p.cor === null || (typeof p.cor === "string" && p.cor.length <= 7)) ? { tipo: "definir_grade", espessura: p.espessura, cor: p.cor, ...(typeof p.alfa === "number" && Number.isFinite(p.alfa) && { alfa: p.alfa }) } : null; // (o sentido e os limites: `limparGradeDaMesa`)
        case "definir_tamanho":
            return eInteiro(p.colunas) && eInteiro(p.linhas) ? { tipo: "definir_tamanho", colunas: p.colunas, linhas: p.linhas } : null;
        case "colocar_modelo": {
            if (!eInteiro(p.modelo) || !eInteiro(p.col) || !eInteiro(p.row)) return null;
            let valores: { id: number; atual: number }[] | undefined;
            if (p.valores !== undefined) {
                if (!Array.isArray(p.valores) || p.valores.length > MAX_STATUS_TOKEN) return null;
                valores = [];
                for (const v of p.valores) {
                    const x = typeof v === "object" && v !== null ? (v as Record<string, unknown>) : {};
                    if (!eInteiro(x.id) || !eInteiro(x.atual)) return null;
                    valores.push({ id: x.id, atual: x.atual });
                }
            }
            let condicoes: string[] | undefined;
            if (p.condicoes !== undefined) {
                if (!Array.isArray(p.condicoes) || p.condicoes.length > 40 || !p.condicoes.every((c) => eTexto(c, 40))) return null;
                condicoes = [...(p.condicoes as string[])];
            }
            return { tipo: "colocar_modelo", modelo: p.modelo, col: p.col, row: p.row, ...(valores && { valores }), ...(condicoes && { condicoes }) };
        }
        case "enviar_mensagem":
            return eTexto(p.texto, TEXTO_MAX_BRUTO) ? { tipo: "enviar_mensagem", texto: p.texto } : null;
        case "rolar_conta":
            return eTexto(p.texto, TEXTO_MAX_BRUTO) && eSecretaValida(p.secreta) ? { tipo: "rolar_conta", texto: p.texto, ...(p.secreta === true && { secreta: true }) } : null;
        case "rolar_dados":
            return eInteiro(p.lados) && eInteiro(p.quantidade) && eInteiro(p.modificador) && eSecretaValida(p.secreta)
                ? { tipo: "rolar_dados", lados: p.lados, quantidade: p.quantidade, modificador: p.modificador, ...(p.secreta === true && { secreta: true }) }
                : null;
        case "criar_token":
            return eTexto(p.nome, TEXTO_MAX_BRUTO) &&
                eInteiro(p.cor) &&
                eInteiro(p.corBorda) &&
                eInteiro(p.tamanho) &&
                (p.imagem === null || eTexto(p.imagem, MAX_CARACTERES_IMAGEM_TOKEN)) &&
                (p.ficha === undefined || p.ficha === null || eInteiro(p.ficha))
                ? { tipo: "criar_token", nome: p.nome, cor: p.cor, corBorda: p.corBorda, tamanho: p.tamanho, imagem: p.imagem, ...(p.ficha !== undefined && { ficha: p.ficha }) }
                : null;
        case "editar_token": {
            if (!eInteiro(p.id) || typeof p.mudancas !== "object" || p.mudancas === null || Array.isArray(p.mudancas)) return null;
            const m = p.mudancas as Record<string, unknown>;
            const mudancas: MudancasToken = {};
            // Só entram os campos conhecidos; um campo presente com o tipo errado invalida o pedido inteiro.
            if (m.nome !== undefined) { if (!eTexto(m.nome, TEXTO_MAX_BRUTO)) return null; mudancas.nome = m.nome; }
            if (m.size !== undefined) { if (!eInteiro(m.size)) return null; mudancas.size = m.size; }
            if (m.cor !== undefined) { if (!eInteiro(m.cor)) return null; mudancas.cor = m.cor; }
            if (m.corBorda !== undefined) { if (!eInteiro(m.corBorda)) return null; mudancas.corBorda = m.corBorda; }
            if (m.imagem !== undefined) {
                if (m.imagem !== null && !eTexto(m.imagem, MAX_CARACTERES_IMAGEM_TOKEN)) return null;
                mudancas.imagem = m.imagem;
            }
            if (m.emanacao !== undefined) {
                if (m.emanacao === null) mudancas.emanacao = null;
                else { const e = limparEmanacao(m.emanacao); if (e === null) return null; mudancas.emanacao = e; }
            }
            if (m.favorito !== undefined) { if (typeof m.favorito !== "boolean") return null; mudancas.favorito = m.favorito; }
            if (m.grupos !== undefined) { const g = lerListaDeIds(m.grupos); if (g === null) return null; mudancas.grupos = g; }
            if (m.ficha !== undefined) { if (m.ficha !== null && !eInteiro(m.ficha)) return null; mudancas.ficha = m.ficha; }
            return { tipo: "editar_token", id: p.id, mudancas };
        }
        case "duplicar_token":
            return eInteiro(p.id) ? { tipo: "duplicar_token", id: p.id } : null;
        case "salvar_condicao": {
            const condicao = limparCondicao(p.condicao);
            return condicao ? { tipo: "salvar_condicao", condicao } : null;
        }
        case "excluir_condicao":
            return typeof p.id === "string" && /^[A-Za-z0-9_-]{1,40}$/.test(p.id) ? { tipo: "excluir_condicao", id: p.id } : null;
        case "restaurar_condicoes":
            return { tipo: "restaurar_condicoes" };
        case "excluir_token":
            return eInteiro(p.id) ? { tipo: "excluir_token", id: p.id } : null;
        case "marcar_ficha": {
            if (!eInteiro(p.id)) return null;
            if (p.favorito !== undefined && typeof p.favorito !== "boolean") return null;
            const grupos = p.grupos === undefined ? undefined : lerListaDeIds(p.grupos);
            if (grupos === null) return null;
            return { tipo: "marcar_ficha", id: p.id, ...(p.favorito !== undefined && { favorito: p.favorito }), ...(grupos !== undefined && { grupos }) };
        }
        case "criar_grupo":
            return eTexto(p.nome, TEXTO_MAX_BRUTO) && eInteiro(p.cor) ? { tipo: "criar_grupo", nome: p.nome, cor: p.cor } : null;
        case "editar_grupo":
            if (!eInteiro(p.id) || (p.nome !== undefined && !eTexto(p.nome, TEXTO_MAX_BRUTO)) || (p.cor !== undefined && !eInteiro(p.cor))) return null;
            return { tipo: "editar_grupo", id: p.id, ...(p.nome !== undefined && { nome: p.nome }), ...(p.cor !== undefined && { cor: p.cor }) };
        case "excluir_grupo":
            return eInteiro(p.id) ? { tipo: "excluir_grupo", id: p.id } : null;
        case "criar_ficha":
            if (p.token !== undefined && !eInteiro(p.token)) return null;
            return { tipo: "criar_ficha", ...(p.token !== undefined && { token: p.token }) }; // qualquer outro campo que venha junto é descartado
        case "duplicar_ficha":
            return eInteiro(p.id) ? { tipo: "duplicar_ficha", id: p.id } : null;
        case "criar_nota":
            return eTipoDeNota(p.tipoNota) ? { tipo: "criar_nota", tipoNota: p.tipoNota } : null;
        case "editar_nota": {
            const pessoas = p.pessoas === undefined ? undefined : limparPessoas(p.pessoas);
            if (pessoas === null) return null;
            const desenho = p.desenho === undefined ? undefined : limparDesenhoDaNota(p.desenho); // (o DESENHO: traços conferidos um a um, com limites; ver src/notas.ts)
            if (desenho === null) return null;
            const grupos = p.grupos === undefined ? undefined : limparGruposDaNota(p.grupos); // (os GRUPOS, 09/12/2026: números inteiros, até MAX_GRUPOS)
            if (grupos === null) return null;
            return eInteiro(p.id) &&
                (p.titulo === undefined || eTexto(p.titulo, MAX_TITULO_NOTA)) &&
                (p.nome === undefined || eTexto(p.nome, MAX_NOME_NOTA)) && // (o NOME da nota na lista; 08/12/2026)
                (p.texto === undefined || eTexto(p.texto, MAX_TEXTO_NOTA)) &&
                (p.tipoNota === undefined || eTipoDeNota(p.tipoNota)) &&
                (p.fonte === undefined || eFonteDeNota(p.fonte)) && // (a LETRA: só as da lista fechada)
                (p.tamanhoFonte === undefined || eTamanhoDeFonteDaNota(p.tamanhoFonte)) && // (o TAMANHO: só os da lista fechada)
                (p.acesso === undefined || eAcessoDeNota(p.acesso)) &&
                (p.imagem === undefined || eImagemDeNota(p.imagem)) // (a IMAGEM da nota de imagem: "", "exemplo:<id da lista>" ou "enviada:<id>"; 08/12/2026)
                ? {
                      tipo: "editar_nota",
                      id: p.id,
                      ...(p.titulo !== undefined && { titulo: p.titulo }),
                      ...(p.nome !== undefined && { nome: p.nome as string }),
                      ...(p.texto !== undefined && { texto: p.texto }),
                      ...(p.tipoNota !== undefined && { tipoNota: p.tipoNota }),
                      ...(p.fonte !== undefined && { fonte: p.fonte }),
                      ...(p.tamanhoFonte !== undefined && { tamanhoFonte: p.tamanhoFonte }),
                      ...(p.acesso !== undefined && { acesso: p.acesso }),
                      ...(pessoas !== undefined && { pessoas }),
                      ...(desenho !== undefined && { desenho }),
                      ...(p.imagem !== undefined && { imagem: p.imagem as string }),
                      ...(grupos !== undefined && { grupos }),
                  }
                : null;
        }
        case "excluir_nota":
            return eInteiro(p.id) ? { tipo: "excluir_nota", id: p.id } : null;
        case "mostrar_nota":
            return eInteiro(p.id) ? { tipo: "mostrar_nota", id: p.id } : null;
        case "excluir_ficha":
            return eInteiro(p.id) ? { tipo: "excluir_ficha", id: p.id } : null;
        case "rolar_ficha":
            return eInteiro(p.id) && eInteiro(p.versao) && eInteiro(p.aba) && eInteiro(p.indice) && (p.token === undefined || p.token === null || eInteiro(p.token)) && eSecretaValida(p.secreta) && (p.cartao === undefined || eInteiro(p.cartao))
                ? { tipo: "rolar_ficha", id: p.id, versao: p.versao, aba: p.aba, indice: p.indice, ...(p.token !== undefined && { token: p.token }), ...(p.secreta === true && { secreta: true }), ...(eTexto(p.nome, MAX_CARACTERES_NOME_ROLAGEM) && { nome: p.nome }), ...(p.cartao !== undefined && { cartao: p.cartao }) }
                : null;
        case "usar_cartao":
            return eInteiro(p.id) && eInteiro(p.versao) && eInteiro(p.aba) && eInteiro(p.indice) && (p.token === undefined || p.token === null || eInteiro(p.token)) && eSecretaValida(p.secreta)
                ? { tipo: "usar_cartao", id: p.id, versao: p.versao, aba: p.aba, indice: p.indice, ...(p.token !== undefined && { token: p.token }), ...(p.secreta === true && { secreta: true }) }
                : null;
        case "editar_ficha": {
            if (!eInteiro(p.id) || !eInteiro(p.versao)) return null;
            if (p.nome !== undefined && !eTexto(p.nome, TEXTO_MAX_BRUTO)) return null;
            // (a limpeza só ENCURTA o texto, então este limite bruto já é o de verdade; o sentido — inclusive o limite da SOMA dos textos — é conferido por montarEdicaoDaFicha)
            let abas: AbaFicha[] | undefined;
            if (p.abas !== undefined) {
                if (!Array.isArray(p.abas) || p.abas.length < 1 || p.abas.length > MAX_ABAS_FICHA) return null;
                abas = [];
                for (const bruta of p.abas as unknown[]) {
                    if (typeof bruta !== "object" || bruta === null) return null;
                    const { nome, texto } = bruta as Record<string, unknown>;
                    if (!eTexto(nome, TEXTO_MAX_BRUTO) || !eTexto(texto, MAX_CARACTERES_TEXTO_FICHA)) return null;
                    abas.push({ nome, texto }); // (só estes dois campos: qualquer outro é descartado)
                }
            }
            if (abas && abas.reduce((soma, aba) => soma + aba.texto.length, 0) > MAX_CARACTERES_TEXTO_FICHA) return null; // (a SOMA das abas também tem o limite: recusa antes de qualquer trabalho)
            return { tipo: "editar_ficha", id: p.id, versao: p.versao, ...(p.nome !== undefined && { nome: p.nome }), ...(abas !== undefined && { abas }) };
        }
        default:
            return null; // tipo desconhecido: só existe o que está na lista acima
    }
}

/** Apelido limpo: sem caracteres de controle, espaços aparados e cortado ao máximo. Vazio vira "Jogador N". */
export function limparApelido(apelido: string, id: number): string {
    const limpo = apelido.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim().slice(0, MAX_CARACTERES_APELIDO).trim();
    return limpo === "" ? `Jogador ${id}` : limpo;
}
