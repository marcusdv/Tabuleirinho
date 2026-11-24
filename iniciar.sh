#!/usr/bin/env sh
# =====================================================================
# INICIAR O TABULEIRINHO (Linux e macOS): liga o servidor do jogo.
# Uso: abra um terminal nesta pasta e rode   ./iniciar.sh
# (se aparecer "Permission denied", rode antes:  chmod +x iniciar.sh)
# Confere o que o servidor precisa e, se faltar algo, diz o que fazer em vez de dar um erro difícil.
# Variáveis opcionais (as mesmas do servidor): PORT=3738 ./iniciar.sh   ·   DADOS=/outra/pasta ./iniciar.sh
# =====================================================================

cd "$(dirname "$0")" || exit 1

parar() {
    echo
    echo "$1"
    shift
    for linha in "$@"; do echo "  • $linha"; done
    echo
    exit 1
}

# 1) O Node precisa existir e ser a versão 22.18 ou mais nova (é ele que roda o servidor).
if ! command -v node >/dev/null 2>&1; then
    parar "O Node.js não foi encontrado." \
        "Instale o Node (versão 22.18 ou mais nova) em https://nodejs.org" \
        "Depois feche e abra o terminal e rode ./iniciar.sh de novo."
fi
if ! node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"; then
    parar "O Node.js é antigo demais (você tem a versão $(node -v))." \
        "O Tabuleirinho precisa da versão 22.18 ou mais nova." \
        "Baixe a atual em https://nodejs.org"
fi

# 2) O site pronto e a dependência do servidor.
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
echo "Para desligar, aperte Ctrl+C."
echo

node servidor/servidor.ts
codigo=$?
echo
echo "O servidor parou (código $codigo)."
exit "$codigo"
