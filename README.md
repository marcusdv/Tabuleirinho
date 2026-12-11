# Tabuleirinho

Mesa virtual de RPG no navegador, gratuita. O mestre liga o servidor no computador dele e os amigos entram por um link.

> **Protótipo:** uma mesa por servidor; o chat some ao desligar.

![Uma partida no Tabuleirinho: o mapa com os tokens e as barras de vida, a iniciativa à esquerda e o chat com as rolagens à direita](docs/imagens/tela-do-jogo.png)

**Mapas:** ficam na aba **Mapas** da bolsa. O mestre escolhe o mapa da mesa e quem vê cada um.

![A aba Mapas da bolsa com a biblioteca de mapas (rio, barco atracado, coliseu) e o mapa atual na mesa, com a grade e os tokens](docs/imagens/mapas.png)

**Notas e imagens:** ficam na aba **Notas**. **Mostrar aos jogadores** abre a nota na tela de todos.

<img src="docs/imagens/notas-e-imagens.png" width="480" alt="Uma nota de imagem aberta sobre o mapa (um aventureiro montado numa mula), com os botões Mostrar aos jogadores e Editar">

**Bolsa:** tokens, fichas (com variáveis e rolagens), status e condições são criados na bolsa e separados em pastas e grupos.

![A bolsa aberta na aba Tokens: o formulário de criar token (imagem, tamanho e cores) e os tokens da mesa organizados em pastas e grupos](docs/imagens/bolsa-tokens.png)

**Fichas:** são texto livre, sem modelo de nenhum sistema. Você monta a ficha do jeito que quiser, para qualquer RPG, usando:

- **Variáveis:** `FOR:: 16`. Podem ser contas com outras variáveis: `MOD_FOR:: (FOR - 10) / 2`.
- **Recursos:** `PV:: 0:9:9` (mínimo, inicial, máximo). Mudam durante o jogo pelos botões − e +.
- **Rolagens:** `(Ataque)[1d20 + MOD_DES + PROF]`. Viram botões que rolam no chat.
- **Cartões:** `(Ataque Furtivo)"""texto com [2d6]"""`. Blocos de texto com rolagens ou contas dentro.

O painel ao lado lista as variáveis, os recursos e as rolagens da página.

![Uma ficha de Ladina: atributos e modificadores como variáveis, ataques com rolagens, cartões de habilidades e, ao lado, o painel com as variáveis, o PV com botões − e + e as rolagens da página](docs/imagens/ficha.png)

**Fog:** o mestre cobre o mapa com névoa. Cada jogador vê só o que os tokens dele enxergam (luz, visão no escuro e paredes).

![Uma caverna com fog: a parte longe dos tokens fica escura e só o entorno deles aparece](docs/imagens/fog.png)

**Dano e cura:** arraste o número de uma rolagem do chat até um token, uma seleção ou uma área. A vida muda e os dois tokens animam: quem rolou faz o gesto e, logo depois, o alvo recebe o efeito do tipo escrito na ficha (`[1d8]{dano:fogo}`, `[2d4]{cura:terra}`). A lista completa de tipos fica na página **Tags** das instruções.

<table>
<tr>
<td align="center"><img src="docs/imagens/animacoes/dano-corte.png" width="260" alt="Dano cortante: o token azul golpeia e um corte diagonal atravessa o goblin"><br>Corte</td>
<td align="center"><img src="docs/imagens/animacoes/dano-flecha.png" width="260" alt="Dano de flecha: o token azul atira com um arco e a flecha acerta o goblin vindo do lado dele"><br>Flecha</td>
<td align="center"><img src="docs/imagens/animacoes/dano-fogo.png" width="260" alt="Dano de fogo: o token azul lança fogo e o goblin queima"><br>Fogo</td>
</tr>
<tr>
<td align="center"><img src="docs/imagens/animacoes/dano-eletrico.png" width="260" alt="Dano elétrico: faíscas em volta do token azul e um choque no goblin"><br>Elétrico</td>
<td align="center"><img src="docs/imagens/animacoes/dano-trovejante.png" width="260" alt="Dano trovejante: um raio sobe do token azul e cai no goblin"><br>Trovejante</td>
<td align="center"><img src="docs/imagens/animacoes/dano-gelo.png" width="260" alt="Dano de gelo: o goblin fica coberto de gelo"><br>Gelo</td>
</tr>
<tr>
<td align="center"><img src="docs/imagens/animacoes/dano-raizes.png" width="260" alt="Dano de raízes: o chão quebra no pé do token azul e raízes prendem o goblin"><br>Raízes</td>
<td align="center"><img src="docs/imagens/animacoes/dano-espiritual.png" width="260" alt="Dano espiritual: uma alma sai do token azul, entra no goblin e sai do outro lado"><br>Espiritual</td>
<td align="center"><img src="docs/imagens/animacoes/dano-dreno.png" width="260" alt="Dreno de vida: a vida sai do goblin e entra no token azul"><br>Dreno de vida</td>
</tr>
<tr>
<td align="center"><img src="docs/imagens/animacoes/cura-religiosa.png" width="260" alt="Cura religiosa: mãos em oração aparecem sobre o goblin e derramam luz"><br>Cura religiosa</td>
<td align="center"><img src="docs/imagens/animacoes/cura-terra.png" width="260" alt="Cura de terra: um monte de terra ergue o goblin e cristais viram luz que entra nele"><br>Cura de terra</td>
<td align="center"><img src="docs/imagens/animacoes/cura-culinaria.png" width="260" alt="Cura culinária: o token azul oferece um prato de comida e o goblin se cura"><br>Cura culinária</td>
</tr>
<tr>
<td align="center"><img src="docs/imagens/animacoes/cura-pocao.png" width="260" alt="Cura de poção: o goblin bebe uma poção"><br>Poção</td>
<td align="center"><img src="docs/imagens/animacoes/cura-musica.png" width="260" alt="Cura de música: o token azul dança e notas musicais envolvem o goblin"><br>Cura de música</td>
<td align="center"><img src="docs/imagens/animacoes/cura-planta.png" width="260" alt="Cura de planta: plantas crescem em volta do goblin"><br>Cura de planta</td>
</tr>
</table>

---

## Só quero jogar

Leia o **[`LEIA-ME.txt`](LEIA-ME.txt)**: o que baixar, como ligar, como chamar os jogadores e os problemas comuns.

Resumo:

1. Instale o **Node.js 22.18 ou mais novo** (https://nodejs.org).
2. Instale o **[cloudflared](https://developers.cloudflare.com/tunnel/downloads/)**: é ele que cria a conexão pela internet (passo a passo no `LEIA-ME.txt`).
3. Baixe o `.zip` em **[Releases](https://github.com/marcusdv/Tabuleirinho/releases)** e descompacte.
4. Dois cliques em **`iniciar_windows.bat`** (Windows) ou **`iniciar_linux.sh`** (Linux; no macOS, `./iniciar_linux.sh` no Terminal).
5. O **mestre** abre `http://127.0.0.1:3737/` **no mesmo computador** e cria a conta dele.
6. Os **jogadores** entram pelo link do túnel do [cloudflared](https://developers.cloudflare.com/tunnel/downloads/) (`cloudflared tunnel --url http://127.0.0.1:3737`) e escrevem só o nome.

---

## Hospedar (o mestre)

| Assunto | Como |
|---|---|
| Ligar | Os iniciadores (acima) ou `npm run servidor`. Deixe a janela aberta: fechá-la fecha a mesa. |
| Mestre | Só entra pelo computador do servidor, em `http://127.0.0.1:3737/`. A 1ª conta criada lá é a do mestre. |
| Amigos fora de casa | Túnel do [cloudflared](https://developers.cloudflare.com/tunnel/downloads/) ([GitHub](https://github.com/cloudflare/cloudflared); passo a passo no `LEIA-ME.txt`). O endereço muda a cada vez. |
| Amigos na mesma rede | `HOST=0.0.0.0 npm run servidor`; eles abrem `http://IP-DO-PC:3737/`. |
| Senha da mesa | `senha_da_mesa=...` em `dados/config.txt` (a mesma para todos). Use sempre com o túnel. |
| Senha do mestre | Opcional. Pôr, trocar ou tirar: aba **Contas** do site (cartão "Senha do mestre"). Esqueceu? Servidor desligado: `npm run mestre -- senha`. |
| Dados da campanha | Pasta `dados/` (é sua: faça backup; nunca vai para o git). Backup pelo site: aba **Contas**. |

Variáveis do servidor: `PORT` (porta, padrão 3737), `HOST` (`0.0.0.0` aceita a rede), `DADOS` (outra pasta de dados), `SITE` (outra pasta do site), `SEM_EXEMPLOS=1` (não cria os exemplos).
No Windows (Prompt de Comando): `set "PORT=3738" && npm run servidor`.

Contas, papéis e permissões: [`docs/contas-e-login.md`](docs/contas-e-login.md) e [`docs/permissoes.md`](docs/permissoes.md).

---

## Desenvolver

```
npm install
npm run dev          # site em desenvolvimento, modo local: http://localhost:5173 (nada é guardado)
npm run servidor     # servidor do jogo (porta 3737); com o dev ligado, abra http://localhost:5173/?online
```

| Comando | O que faz |
|---|---|
| `npm run build` | Confere os tipos (navegador e servidor) e gera o site em `dist/`. Refaça sempre que o código mudar. |
| `npm run pacote` | Build + o `.zip` para distribuir, em `pacote-pronto/`. |
| `npm run test:unidade` | Testes rápidos (menos de 1 s). |
| `npm run test:e2e` | Testes no navegador (precisa do `npm run dev` ligado; ver `tests/e2e/CLAUDE.md`). |
| `npx tsc --noEmit` | Só os tipos do navegador (`npx tsc -p servidor/tsconfig.json`: os do servidor). |

**Nova versão:** no GitHub, **Releases → Draft a new release**, crie uma tag nova (ex.: `v0.0.2`) e publique. O GitHub gera o `.zip` e o anexa sozinho (`.github/workflows/pacote.yml`; acompanhe na aba **Actions**). Rode os testes antes: lá eles não rodam.

O código baixado do GitHub não traz `node_modules/` nem `dist/`: `npm install` e `npm run build` (os iniciadores fazem isso sozinhos).

---

## Problemas comuns

| Sintoma | Solução |
|---|---|
| "Não encontrado. (Rode `npm run build`…)" | Falta o site: `npm run build`. |
| Mudei o código e nada mudou | `npm run build` e reinicie o servidor (os iniciadores refazem o build sozinhos). |
| "A porta 3737 já está em uso" | Já há um servidor ligado. Feche-o ou use `PORT=3738`. |
| Fica em "Conectando ao servidor…" | O servidor caiu, ou faltou `?online` no endereço do `npm run dev`. |
| Túnel com `connection refused` | Ligue o servidor antes de abrir o túnel. |
| "O mestre só entra pelo computador do servidor" | Abra `http://127.0.0.1:3737/` nesse computador. |
| "A mesa ainda não foi aberta pelo mestre" | O mestre precisa criar a conta primeiro. |

---

## Onde está o resto

| Arquivo | Conteúdo |
|---|---|
| [`docs/estado-atual.md`](docs/estado-atual.md) | O que já funciona |
| [`docs/atalhos.md`](docs/atalhos.md) | Teclas de atalho e gestos do mouse |
| [`docs/estrutura.md`](docs/estrutura.md) | O que cada arquivo do código faz |
| [`TODO.md`](TODO.md) | O que falta fazer |
| [`docs/historico.md`](docs/historico.md) | Decisões tomadas e por quê |
| [`BRAINSTORM.md`](BRAINSTORM.md) | Ideias e decisões de produto |
| [`CLAUDE.md`](CLAUDE.md) | Regras do projeto para quem mexe no código |
