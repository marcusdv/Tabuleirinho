# Contas e login — instruções (rascunho para a janela "Instruções" do site)

> Decidido com o dono em 23/11/2026. Este arquivo guarda o TEXTO para o jogador e para o mestre, para depois virar uma janela de ajuda no site (como a de `ui/ajudaFichas.ts`). Código: `servidor/contas.ts` (regras), `tests/unidade/contas.test.ts` (testes).

## Ligar o servidor (o mestre)

- **Precisa do Node.js, versão 22.18 ou mais nova** (https://nodejs.org). É a única coisa a instalar; o pacote já traz o site pronto.
- **Windows:** dê dois cliques em **`iniciar.bat`**. A janela que abrir é a sala: **deixe-a aberta** enquanto jogam e feche-a para encerrar.
- **Linux e macOS:** abra um terminal na pasta e rode **`./iniciar.sh`** (se aparecer "Permission denied", rode antes `chmod +x iniciar.sh`).
- Se faltar algo (Node ausente ou antigo, site ou dependência), o inicializador explica o que fazer.
- Para trocar a porta ou a pasta de dados: Linux e macOS `PORT=3738 ./iniciar.sh`; no Windows, PowerShell `$env:PORT="3738"; .\iniciar.bat`.
- Depois de ligar, siga o console: o mestre abre o endereço **neste computador**, cria a conta e, para amigos fora de casa, abre o túnel (seção "Túnel").

## Para o jogador

- **Como entrar:** abra o endereço que o mestre passou. Escreva o seu **nome** e uma **senha curta** (mínimo de 4 caracteres). Na primeira vez, o botão vira **"Criar conta"**.
- **A sua conta existe só no servidor deste mestre.** Ela não vale em outras mesas, e o mestre pode apagá-la ou redefini-la. (Esse aviso aparece na tela de login.)
- **O nome é único** na mesa e não diferencia maiúsculas, acentos nem pontuação: "Ana" e "ana!" são a mesma conta.
- **Ficar logado:** com "Lembrar neste dispositivo", você não precisa digitar de novo. A sessão **não expira**. Só acaba se você clicar em **Sair**, se o mestre encerrá-la ou se a conta for apagada.
- **Apagou o histórico do navegador?** Sem problema: entre de novo com o mesmo nome e a mesma senha.
- **Esqueceu a senha?** Peça ao mestre para **redefinir** (tela Contas). Ele cria uma senha provisória, e você escolhe a sua no próximo acesso.
- **Senha errada várias vezes:** depois de 5 erros seguidos, a tentativa trava por 5 minutos.
- **Mesa fechada:** se aparecer "A mesa ainda não foi aberta pelo mestre", é porque o mestre ainda não entrou. Tente de novo mais tarde.

## Para o mestre

- **Você é o mestre se criou a primeira conta pelo computador do servidor**, abrindo `http://127.0.0.1:3737/` (o endereço direto). Antes disso, ninguém mais consegue criar conta.
- **O mestre só entra pelo computador do servidor**, mesmo sabendo a senha. Quem vem pelo IP da rede ou pelo túnel entra sempre como jogador. Logou uma vez, a sessão fica guardada: não precisa relogar.
- **Tela Contas** (a aba **Contas** da bolsa em tela cheia; só abre pelo endereço direto): lista das contas (online ou não, último acesso), **redefinir senha**, **encerrar sessão**, **apagar conta**, **banir/desbanir** e **limpar permissões e acessos** (fichas, tokens, grupos e pastas). Reúne o que antes ficava na aba Jogadores (poder de mestre, banidos, backup e limites por jogador). Cada conta tem "Ações" (redefinir senha, encerrar sessões, tirar acessos, tornar/tirar mestre, banir, apagar conta). "Limpar todos os acessos" tira de todos o que foi liberado (a posse dos itens não muda).
- **Quem tenta abrir a tela Contas fora do endereço direto** (um mestre por promoção que veio da rede ou do túnel) vê o aviso, e o servidor recusa banir, mexer em contas, limites e poder de mestre a quem não está no computador do servidor: *"A configuração do mestre só abre no computador do servidor, pelo endereço direto."*
- **Esqueceu a SUA senha de mestre?** Ninguém pode redefinir a conta do mestre pela tela. Com o servidor **desligado**, abra `dados/contas.json`, apague a conta marcada com `"mestre": true` (e as sessões dela) e ligue o servidor. Em seguida, crie a conta de novo pelo computador do servidor. Os dados da mesa (fichas, tokens, mapas) não são tocados. **Use o MESMO nome de antes**: o id da conta vem do nome, então você reencontra tudo o que era seu (itens, favoritos, permissões). Com outro nome, os itens que eram seus ficam sem dono de jogador (isto é, do mestre).
- **Atrás de um túnel (cloudflared):** o servidor reconhece o túnel pelos cabeçalhos e nunca aceita mestre de fora. **Aviso:** um proxy reverso seu (nginx, por exemplo) precisa mandar `X-Forwarded-For`; sem ele, o servidor veria todo mundo como o próprio computador.
- **Segurança:** as senhas ficam em `dados/contas.json` só como hash (scrypt), e as sessões só como hash do token. Mesmo assim, esse arquivo faz parte do **backup**: guarde-o como guarda a campanha.

## Para os consoles do `npm run servidor` (bullets, por tema, frases curtas)

Ao ligar, em bullets por tema: SERVIDOR (endereço e pasta de dados), COMO ENTRAR, TÚNEL, MESTRE (se a mesa já tem mestre), SEGURANÇA (a conta só existe neste servidor; como recuperar a senha do mestre) e DESENVOLVIMENTO. Depois, uma linha por evento (`• Login: Ana`, `• Conta criada: Beto`, `• Conta do MESTRE criada: Marcus`, `• Entrou na mesa: Ana (jogador) · 2 online`, `• Senha redefinida: Ana`).

## Túnel (cloudflared)

- Comando (igual no Linux, macOS e Windows; só a instalação muda): `cloudflared tunnel --url http://127.0.0.1:3737`. O endereço `https://algo.trycloudflare.com` que ele mostra é o que se manda aos jogadores e muda a cada vez.
- O README tem a instalação passo a passo por sistema.
