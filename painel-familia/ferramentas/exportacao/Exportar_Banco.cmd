@echo off
setlocal
title Universo do Pedro - Backup do banco
cd /d "%~dp0" || goto pasta
if not exist "%~dp0Exportar_Banco.mjs" goto pasta
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 24 ? 0 : 1)" >nul 2>&1
if errorlevel 1 goto instalar
node.exe "%~dp0Exportar_Banco.mjs"
if errorlevel 1 goto falha
echo.
pause
exit /b 0
:pasta
echo Extraia os dois arquivos Exportar_Banco na mesma pasta de Iniciar.cmd.
goto falha
:instalar
echo Instale o Node.js 24 usado no Universo do Pedro e tente novamente.
:falha
echo.
pause
exit /b 1
