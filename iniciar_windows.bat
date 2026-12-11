@echo off
rem =====================================================================
rem INICIAR O TABULEIRINHO (Windows): liga o servidor do jogo. De dois cliques neste arquivo.
rem Confere o que o servidor precisa e, se faltar algo, diz o que fazer. Quem baixou o CODIGO e mexeu nele tem o site gerado de novo
rem sozinho (npm run build) quando o codigo e mais novo que a pasta dist (scripts\site-desatualizado.mjs; 08/12/2026).
rem =====================================================================
rem SEM ACENTOS NESTE ARQUIVO e sem chcp 65001 (10/12/2026): no Windows 10, um .bat em UTF-8 com letras acentuadas faz o cmd perder
rem a posicao no arquivo (o acento tem 2 bytes) e executar pedacos de linhas ('ULEIRINHO' nao e reconhecido...). As mensagens do
rem servidor continuam com acento: quem as escreve e o Node, que mostra acentos no console sem precisar do chcp.
cd /d "%~dp0"
title Tabuleirinho - servidor

where node >nul 2>nul
if errorlevel 1 goto sem_node

node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=18)?0:1)"
if errorlevel 1 goto node_antigo

rem Baixou o CODIGO (do GitHub) e e a 1a vez: as bibliotecas ainda nao existem. O npm baixa (precisa de internet). O pacote pronto nao tem src: pula.
if exist "src" if exist "package.json" if not exist "node_modules" goto instalar
:depois_de_instalar

rem O site pronto: o codigo 2 = o codigo do site mudou e da para gerar de novo ("call": o npm do Windows e um .cmd).
node scripts\site-desatualizado.mjs
if errorlevel 2 goto gerar_site
:conferir_site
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

:instalar
echo.
echo Primeira vez: baixando as bibliotecas do Tabuleirinho (npm install).
echo Precisa de internet e pode levar alguns minutos...
echo.
call npm install
if errorlevel 1 goto erro_instalar
goto depois_de_instalar

:erro_instalar
echo.
echo Nao deu para baixar as bibliotecas (veja o erro acima).
echo   - Confira a internet e de dois cliques em iniciar_windows.bat de novo.
echo.
pause
exit /b 1

:gerar_site
echo.
echo O codigo do site mudou desde a ultima vez: gerando o site de novo (npm run build)...
echo.
call npm run build
if errorlevel 1 goto erro_build
goto conferir_site

:erro_build
echo.
echo Nao deu para gerar o site (veja o erro acima).
echo   - Corrija o erro e de dois cliques em iniciar_windows.bat de novo.
echo.
pause
exit /b 1

:sem_node
echo.
echo O Node.js nao foi encontrado.
echo   - Instale o Node, versao 22.18 ou mais nova, em https://nodejs.org
echo   - Depois de dois cliques em iniciar_windows.bat de novo.
echo.
pause
exit /b 1

:node_antigo
echo.
echo O Node.js e antigo demais. O Tabuleirinho precisa da versao 22.18 ou mais nova.
echo   - Baixe a atual em https://nodejs.org
echo.
pause
exit /b 1

:sem_site
echo.
echo O site ainda nao foi gerado, falta a pasta dist.
echo   - Se voce baixou o pacote pronto, ele veio incompleto: baixe de novo.
echo   - Se voce baixou o codigo, rode: npm install e depois npm run build
echo.
pause
exit /b 1

:sem_modulos
echo.
echo Falta a dependencia do servidor, a pasta node_modules\ws.
echo   - Rode: npm install --omit=dev
echo.
pause
exit /b 1
