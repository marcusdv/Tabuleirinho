# Tabuleirinho

Mesa virtual (VTT) de RPG no navegador, inspirada no Roll20, com foco em **D&D 5.5**. Hoje é um **protótipo**: tabuleiro, tokens, fichas, mapas, fog (névoa), condições, chat, dados, iniciativa, pings e régua funcionam, e há um servidor simples para jogar online com amigos.

> Detalhes técnicos e decisões: `CLAUDE.md`, `BRAINSTORM.md`, `TODO.md` e `docs/historico.md`. Teclas de atalho e gestos do mouse: `docs/atalhos.md`.

## Começar

Requisitos: **Node.js 22.18 ou mais novo** (o servidor roda o TypeScript direto, sem compilar) e um navegador moderno.

```
npm install
npm run dev        # modo local: http://localhost:5173 (nada é guardado)
```

> **Baixou o código do GitHub?** As pastas `node_modules/` (as bibliotecas) e `dist/` (o site pronto) **não vêm no download**: `npm install` recria a primeira e `npm run build` gera a segunda. Sem o `npm run build`, o servidor só responde "Não encontrado. (Rode `npm run build`…)".

## Jogar online

O mestre hospeda: o **servidor** roda no computador dele e **é a sala**. Enquanto ele estiver ligado, a mesa está aberta e os amigos entram por um link. (Cada servidor tem uma mesa; várias mesas ao mesmo tempo ainda não existem. Tudo o que a mesa guarda fica em `dados/`, então ao ligar de novo a sala volta como estava.)

### Passo 1: criar a sala (o mestre, no computador que vai hospedar)

```
npm install        # só na 1ª vez
npm run build      # gera o site em dist/ (refazer sempre que o código mudar)
npm run servidor   # liga a sala: site + jogo na porta 3737
```

**Atalho (sem digitar `npm run servidor`):** use o inicializador, que confere o Node (versão 22.18 ou mais nova), o site e a dependência do servidor e, se faltar algo, diz o que fazer. No **Windows**, dê dois cliques em `iniciar.bat`. No **Linux e macOS**, rode `./iniciar.sh` num terminal (se der "Permission denied", rode antes `chmod +x iniciar.sh`). Ele liga o mesmo servidor e aceita as mesmas variáveis (`PORT`, `DADOS`...). O `iniciar.bat` ainda não foi testado num Windows de verdade.

O servidor imprime no terminal os endereços para entrar (mestre e jogador). **Deixe esse terminal aberto**: fechá-lo (ou apertar `Ctrl+C`) fecha a sala. Use sempre a porta **3737** (o servidor entrega o site); a 5173 é só do desenvolvimento.

Opção na hora de ligar (veja "Variáveis do servidor" mais abaixo): `PORT=3738 npm run servidor` usa outra porta. **No Windows**, `PORT=3738 npm run servidor` não funciona: no PowerShell use `$env:PORT="3738"; npm run servidor` e, no Prompt de Comando, `set PORT=3738 && npm run servidor` (o mesmo vale para `HOST`, `DADOS` e as outras variáveis).

### Passo 2: entrar como mestre

No **mesmo computador do servidor**, abra no navegador:

```
http://127.0.0.1:3737/
```

- Aparece a **tela de login**. Na primeira vez, escreva o seu **nome** e uma **senha** (mínimo de 4 caracteres) e clique em **Criar a conta do mestre**. **Quem entra primeiro neste computador é o mestre.** Antes disso, nenhum jogador entra.
- O mestre só entra **do próprio computador do servidor**: quem vem de fora, por rede ou túnel, entra sempre como jogador. Depois do primeiro login a sessão fica guardada e você não precisa entrar de novo.
- Deu certo quando aparece, no canto inferior esquerdo, a lista de **quem está online** (o seu nome com um círculo verde). Só o mestre tem, na bolsa em tela cheia (tecla **Q**), as abas **Mapas**, **Contas** e **Condições**.
- **Esqueceu a senha do mestre?** Desligue o servidor e, na pasta do jogo, rode `npm run mestre -- senha` (pede a senha nova). As fichas, os tokens e os mapas não são tocados.

### Passo 3: deixar os amigos entrarem

Escolha como eles chegam até o seu computador:

- **Amigos fora de casa:** crie um túnel (logo abaixo).
- **Amigos na mesma rede:** ligue o servidor com `HOST=0.0.0.0 npm run servidor` (no Windows, veja a nota do passo 1) e libere a porta 3737 no firewall.
- **Só você, para testar:** abra uma segunda aba do navegador (veja o passo 4).

#### Criar o túnel no cloudflared (amigos fora de casa)

O cloudflared cria um endereço público temporário que leva até o seu servidor. É grátis, **não precisa de conta** e não exige abrir portas no roteador.

1. **Instale o cloudflared** (uma vez):
   - **Linux, sem `sudo`:**
     ```
     mkdir -p ~/bin
     curl -L -o ~/bin/cloudflared https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64
     chmod +x ~/bin/cloudflared
     ```
     Se o comando não for encontrado, use `~/bin/cloudflared` no lugar de `cloudflared`.
   - **macOS:** `brew install cloudflared`
   - **Windows:** `winget install --id Cloudflare.cloudflared` (depois feche e abra o terminal).
   - **Outros sistemas:** a página de downloads do cloudflared, no site da Cloudflare.
2. Com o servidor já ligado (passo 1), abra **outro terminal** e rode:
   ```
   cloudflared tunnel --url http://127.0.0.1:3737
   ```
   É o **mesmo comando** no Linux, no macOS e no Windows (só a instalação muda). Se a porta do servidor não for a 3737, troque o número. Usamos `127.0.0.1` (e não `localhost`) porque o servidor escuta nesse endereço.
3. Entre as mensagens aparece um endereço como **`https://algo.trycloudflare.com`**. Esse é o endereço da sua sala. Ele **muda a cada vez** que você abre o túnel.
4. Mande aos amigos o link do passo 4, com esse endereço no começo.
5. Para encerrar, `Ctrl+C` nos dois terminais. Enquanto jogam, mantenha os dois abertos e o computador ligado e sem suspender.

### Passo 4: entrar como jogador

Cada amigo abre no navegador o endereço do servidor (sem mais nada depois):

| De onde | Endereço |
|---|---|
| **Fora de casa** (pelo túnel) | `https://algo.trycloudflare.com/` |
| **Mesma rede** | `http://IP-DO-PC:3737/` |

- O jogador **não tem senha própria**: escreve só o seu **nome** e entra. O nome existe só neste servidor, é único (não diferencia maiúsculas nem acentos) e é ele que guarda as fichas e os tokens da pessoa: use sempre o mesmo. Um nome que já está na mesa não entra de novo.
- **SENHA DA MESA (opcional).** A mesa começa **sem senha**: quem tiver o endereço entra. Para fechar a mesa, abra o arquivo **`dados/config.txt`** (criado sozinho na primeira vez que o servidor liga) e preencha `senha_da_mesa=suasenha`. Todos os jogadores passam a digitar essa senha (a mesma para todos). Vale no próximo login, sem religar; quem já entrou continua dentro (para tirar alguém, use a aba **Contas**). Depois de 5 senhas erradas seguidas, a tentativa trava por 5 minutos.
- A sessão **não expira**: o navegador lembra a pessoa. Só termina se o mestre a encerrar ou a conta for apagada. Apagou o histórico do navegador? É só entrar de novo com o mesmo nome.
- O `IP-DO-PC` é o endereço do computador do mestre na rede: `hostname -I` no Linux, `ipconfig` no Windows, `ipconfig getifaddr en0` no macOS.
- O jogador só vê e usa o que é dele ou o que o mestre liberou. O mestre libera tokens, fichas e grupos pelo menu **Compartilhar…** (clique direito numa ficha de token da bolsa) e define os limites por jogador na aba **Contas**.

### Mestre × jogador

- **Mestre** é a conta criada primeiro, no computador do servidor, e só entra **de lá**, com a **senha dele** (a única senha própria da mesa): o servidor reconhece o túnel e ninguém de fora se promove a mestre.
- **Jogador** é qualquer outro nome, de qualquer lugar. Para testar o outro lado, use uma segunda janela anônima.
- O mestre controla tudo. O **jogador só vê e usa o que é dele ou o que o mestre liberou**, mas todos veem as peças no tabuleiro. Quem cria um token ou uma ficha é o **dono** (limite padrão de 5 de cada por jogador; o mestre muda isso na aba **Contas** da bolsa em tela cheia). As liberações (leitor e editor) ficam em `dados/permissoes.json`.
- **Aba Contas** (bolsa em tela cheia, só o mestre, **só no computador do servidor**): lista as contas (online ou não, último acesso) e, por conta, **Encerrar sessões**, **Tirar acessos**, **Tornar/Tirar mestre**, **Banir** e **Apagar conta**. Também tem **Limpar todos os acessos**, a lista de **Banidos**, o backup e os limites por jogador. Um mestre que veio de fora (por ter recebido o poder) vê o aviso *"A configuração do mestre só abre no computador do servidor, pelo endereço direto"*. Quem recebe o poder de mestre o mantém entre as sessões (guardado em `dados/permissoes.json`).
- **A pessoa é o seu nome** (`dados/contas.json`; a senha do mestre fica só como hash). As permissões e os favoritos seguem o id da conta (`u_ana`).

### Cuidados

- O login é **só o nome** (mais a senha da mesa, se você pôs uma no `dados/config.txt`), e só neste servidor (sem Google nem e-mail). **Sem senha da mesa, qualquer um com o endereço entra e pode escolher o nome de outro jogador que não esteja online:** para jogar com o túnel aberto, ponha uma senha. Um proxy reverso seu (nginx, por exemplo) precisa mandar `X-Forwarded-For`; o `cloudflared` já manda. Guarde o `dados/contas.json` junto do backup.
- Os dois terminais ficam abertos e o computador ligado e sem suspender.
- O que a mesa guarda é **gravado em `dados/`**, que é **sua**: faça backup e não a envie ao git (`DADOS=/outra/pasta npm run servidor` troca o lugar). Ali ficam: `fichas/`, `tokens/`, `pecas/`, `grupos/`, `pastas/` e `mapas/` (com as imagens); e os arquivos `mesa.json` (tamanho do tabuleiro, status, ações, valores e a **iniciativa**), `permissoes.json`, `desenhos.json`, `cenas.json` (tamanho e grade de cada mapa), `fog.json` (a névoa), `condicoes.json` (as condições da mesa) e `usuarios.json` (favoritos de cada pessoa) e `contas.json` (contas e sessões). **Só o chat** segue a vida do servidor (some ao reiniciar).
- **Backup da campanha:** na aba **Contas** (só o mestre, só online) o botão **"Baixar backup da campanha"** baixa um `.zip` com a pasta `dados/` inteira.
- Os **desenhos** (lápis, formas e borracha) são **compartilhados**: cada mapa tem os seus, gravados em `dados/desenhos.json`; todos desenham, o mestre apaga todos e cada jogador apaga os próprios; **Ctrl+Z** e **Ctrl+Y** desfazem e refazem os seus. A **régua** também é vista pelos outros da mesma cena enquanto você mede (na sua cor de desenho), mas **não é guardada**. Os **pings** (botão direito no mapa, ou Shift + clique) aparecem para todos da cena e somem sozinhos (limite de 5 por segundo por pessoa). A câmera é só de cada pessoa (a de cada mapa é lembrada no navegador, assim como a cor de desenho).
- Mudou o código? `npm run build` e reinicie o servidor.

### Problemas comuns

| Sintoma | Solução |
|---|---|
| Link com erro / túnel com `connection refused` | O servidor não está rodando: `npm run build` e `npm run servidor`. |
| A página diz "Não encontrado. (Rode `npm run build`…)" | Falta gerar o site (a pasta `dist/` não vem no download): `npm run build`. |
| `A porta 3737 já está em uso` | Há outro servidor rodando. Feche-o, ou use `PORT=3738 npm run servidor` (e aponte o túnel para a nova porta, no `--url` do `cloudflared`). |
| Fica em "Conectando ao servidor…" | O servidor caiu, ou (no `npm run dev`) faltou `?online` no endereço. |
| Mudei o código e nada mudou | Falta `npm run build` e reiniciar o servidor. |
| `ws proxy error ECONNREFUSED` no `npm run dev` | Aba com `?online` sem o servidor ligado. |
| O `iniciar` diz que o Node é antigo ou não existe | Instale o Node 22.18 ou mais novo em https://nodejs.org, feche e abra o terminal e tente de novo (`node -v` mostra a versão). |
| "A mesa ainda não foi aberta pelo mestre" | O mestre precisa criar a conta dele primeiro, no computador do servidor. |
| "O mestre só entra pelo computador do servidor" | Abra `http://127.0.0.1:3737/` no computador que roda o servidor. |

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Site em desenvolvimento (http://localhost:5173) |
| `npm run build` | Confere os tipos (navegador e servidor) e gera o site em `dist/` |
| `npm run servidor` | Servidor do jogo (porta 3737) |
| `./iniciar.sh` (Linux/macOS) ou `iniciar.bat` (Windows, dois cliques) | O mesmo servidor, com conferência do Node (22.18 ou mais novo), do site e da dependência `ws`; diz o que fazer se faltar algo |
| `npm run test:unidade` | Testes rápidos do código compartilhado e do servidor (menos de 1 segundo) |
| `npm run test:e2e` | Testes de ponta a ponta (precisa do `npm run dev` ligado) |
| `npx tsc --noEmit` | Só confere os tipos do navegador (`npx tsc -p servidor/tsconfig.json` confere os do servidor) |

### Variáveis do servidor

| Variável | O que faz |
|---|---|
| `PORT` | Porta do servidor (padrão 3737) |
| `HOST` | `0.0.0.0` para aceitar a rede local (padrão: só este computador) |
| `DADOS` | Outra pasta de dados no lugar de `dados/` |
| `SITE` | Outra pasta do site no lugar de `dist/` |
| `SEM_EXEMPLOS=1` | Não cria as fichas e os mapas de exemplo na primeira vez |
