@echo off
rem =====================================================================
rem INICIAR O TABULEIRINHO (Windows): liga o servidor do jogo. Dê dois cliques neste arquivo.
rem Confere o que o servidor precisa e, se faltar algo, diz o que fazer. Quem baixou o CODIGO e mexeu nele tem o site gerado de novo
rem sozinho (npm run build) quando o codigo e mais novo que a pasta dist (scripts\site-desatualizado.mjs; 08/12/2026).
rem =====================================================================
chcp 65001 >nul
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
echo Não deu para baixar as bibliotecas (veja o erro acima).
echo   - Confira a internet e dê dois cliques em iniciar_windows.bat de novo.
echo.
pause
exit /b 1

:gerar_site
echo.
echo O código do site mudou desde a última vez: gerando o site de novo (npm run build)...
echo.
call npm run build
if errorlevel 1 goto erro_build
goto conferir_site

:erro_build
echo.
echo Não deu para gerar o site (veja o erro acima).
echo   - Corrija o erro e dê dois cliques em iniciar_windows.bat de novo.
echo.
pause
exit /b 1

:sem_node
echo.
echo O Node.js não foi encontrado.
echo   - Instale o Node, versão 22.18 ou mais nova, em https://nodejs.org
echo   - Depois dê dois cliques em iniciar_windows.bat de novo.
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
