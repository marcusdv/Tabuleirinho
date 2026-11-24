@echo off
rem =====================================================================
rem INICIAR O TABULEIRINHO (Windows): liga o servidor do jogo. Dê dois cliques neste arquivo.
rem Confere o que o servidor precisa e, se faltar algo, diz o que fazer.
rem =====================================================================
chcp 65001 >nul
cd /d "%~dp0"
title Tabuleirinho - servidor

where node >nul 2>nul
if errorlevel 1 goto sem_node

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"
if errorlevel 1 goto node_antigo

if not exist "dist\index.html" goto sem_site
if not exist "node_modules\ws" goto sem_modulos

echo.
echo Ligando o servidor do Tabuleirinho...
echo Para desligar, feche esta janela ou aperte Ctrl+C.
echo.
node servidor/servidor.ts
echo.
echo O servidor parou.
pause
exit /b

:sem_node
echo.
echo O Node.js não foi encontrado.
echo   - Instale o Node, versão 22.18 ou mais nova, em https://nodejs.org
echo   - Depois dê dois cliques em iniciar.bat de novo.
echo.
pause
exit /b 1

:node_antigo
echo.
echo O Node.js é antigo demais. O Tabuleirinho precisa da versão 22.18 ou mais nova.
echo   - Baixe a atual em https://nodejs.org
echo.
pause
exit /b 1

:sem_site
echo.
echo O site ainda não foi gerado, falta a pasta dist.
echo   - Se você baixou o pacote pronto, ele veio incompleto: baixe de novo.
echo   - Se você baixou o código, rode: npm install e depois npm run build
echo.
pause
exit /b 1

:sem_modulos
echo.
echo Falta a dependência do servidor, a pasta node_modules\ws.
echo   - Rode: npm install --omit=dev
echo.
pause
exit /b 1
