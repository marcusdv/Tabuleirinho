#!/usr/bin/env sh
# =====================================================================
# INICIAR O TABULEIRINHO (Linux e macOS: o macOS usa este mesmo arquivo): liga o servidor do jogo.
# Uso: DOIS CLIQUES neste arquivo (ele abre uma janela de terminal sozinho; 08/12/2026), ou num terminal nesta pasta:   ./iniciar_linux.sh
# (se aparecer "Permission denied", rode antes:  chmod +x iniciar_linux.sh)
# Confere o que o servidor precisa e, se faltar algo, diz o que fazer em vez de dar um erro difícil. Quem baixou o CÓDIGO e mexeu nele tem o site gerado
# de novo sozinho (npm run build) quando o código é mais novo que a pasta dist (scripts/site-desatualizado.mjs).
# Variáveis opcionais (as mesmas do servidor): PORT=3738 ./iniciar_linux.sh   ·   DADOS=/outra/pasta ./iniciar_linux.sh
# =====================================================================

cd "$(dirname "$0")" || exit 1

# 0) DOIS CLIQUES (08/12/2026, pedido do dono): aberto pelo gerenciador de arquivos, não há terminal para mostrar as mensagens (o endereço, os passos do
#    mestre e do jogador, o túnel). Então este mesmo arquivo é aberto de novo DENTRO de uma janela de terminal, com "--janela" (no fim, ela espera um
#    Enter antes de fechar, para dar tempo de ler). O 1º terminal tentado é o padrão do sistema (x-terminal-emulator, no Debian, Ubuntu, Pop!_OS...).
janela=""
[ "$1" = "--janela" ] && janela="sim"
if [ ! -t 1 ] && [ -z "$janela" ]; then
    script="$(pwd)/$(basename "$0")" # (este mesmo arquivo, iniciar_linux.sh)
    if [ "$(uname)" = "Darwin" ]; then
        exec open -a Terminal "$script"
    fi
    for terminal in x-terminal-emulator gnome-terminal ptyxis kgx konsole xfce4-terminal xterm; do
        command -v "$terminal" >/dev/null 2>&1 || continue
        case "$terminal" in
            gnome-terminal | ptyxis | kgx) exec "$terminal" -- "$script" --janela ;;
            xfce4-terminal) exec "$terminal" -x "$script" --janela ;;
            *) exec "$terminal" -e "$script" --janela ;;
        esac
    done
    exit 1 # (nenhum terminal conhecido: não há onde mostrar as mensagens)
fi

# No fim (ou num erro), a janela aberta pelos dois cliques espera um Enter: senão ela fecharia antes de a pessoa ler.
esperar_enter() {
    if [ -n "$janela" ]; then
        printf "Aperte Enter para fechar esta janela."
        read -r _
    fi
}

parar() {
    echo
    echo "$1"
    shift
    for linha in "$@"; do echo "  • $linha"; done
    echo
    esperar_enter
    exit 1
}

# 1) O Node precisa existir e ser a versão 22.18 ou mais nova (é ele que roda o servidor).
if ! command -v node >/dev/null 2>&1; then
    parar "O Node.js não foi encontrado." \
        "Instale o Node (versão 22.18 ou mais nova) em https://nodejs.org" \
        "Depois abra o iniciar_linux.sh de novo."
fi
if ! node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"; then
    parar "O Node.js é antigo demais (você tem a versão $(node -v))." \
        "O Tabuleirinho precisa da versão 22.18 ou mais nova." \
        "Baixe a atual em https://nodejs.org"
fi

# 2) Baixou o CÓDIGO (do GitHub) e é a 1ª vez: as bibliotecas ainda não existem. O npm baixa (precisa de internet). O pacote pronto não tem src/: pula.
if [ -d src ] && [ -f package.json ] && [ ! -d node_modules ]; then
    echo
    echo "Primeira vez: baixando as bibliotecas do Tabuleirinho (npm install)."
    echo "Precisa de internet e pode levar alguns minutos..."
    echo
    if ! npm install; then
        parar "Não deu para baixar as bibliotecas (veja o erro acima)." \
            "Confira a internet e abra o iniciar_linux.sh de novo."
    fi
fi

# 3) O site pronto. Quem tem o CÓDIGO (e as ferramentas: npm install) e mexeu nele: o site é gerado de novo aqui (código 2 = precisa e dá para gerar).
node scripts/site-desatualizado.mjs
if [ $? -eq 2 ]; then
    echo
    echo "O código do site mudou desde a última vez: gerando o site de novo (npm run build)..."
    echo
    if ! npm run build; then
        parar "Não deu para gerar o site (veja o erro acima)." \
            "Corrija o erro e abra o iniciar_linux.sh de novo."
    fi
fi
if [ ! -f dist/index.html ]; then
    parar "O site ainda não foi gerado (falta a pasta dist)." \
        "Se você baixou o pacote pronto, ele veio incompleto: baixe de novo." \
        "Se você baixou o código, rode:  npm install   e depois   npm run build"
fi
if [ ! -d node_modules/ws ]; then
    parar "Falta a dependência do servidor (a pasta node_modules/ws)." \
        "Rode:  npm install --omit=dev"
fi

echo
echo "Ligando o servidor do Tabuleirinho..."
echo "Para desligar, aperte Ctrl+C (ou feche esta janela)."
echo

# (o Ctrl+C para o SERVIDOR; este script segue para mostrar "O servidor parou". `trap :` é uma ação vazia, e não "ignorar": o servidor ainda recebe o Ctrl+C)
trap : INT
node servidor/servidor.ts
codigo=$?
echo
echo "O servidor parou (código $codigo)."
esperar_enter
exit "$codigo"
