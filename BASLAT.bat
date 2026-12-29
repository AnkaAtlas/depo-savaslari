@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Depo Savaslari
where node >nul 2>nul || (echo Node.js bulunamadi. https://nodejs.org adresinden kur. & pause & exit /b 1)
node -e "process.exit(+process.versions.node.split('.')[0]<20?1:0)" || (echo Node.js surumu eski. 20 ya da ustunu https://nodejs.org adresinden kur. & pause & exit /b 1)
set EKSIK=
for %%p in (ws three esbuild @fontsource-variable\commissioner) do if not exist "node_modules\%%p\package.json" set EKSIK=1
if defined EKSIK (echo Ilk kurulum yapiliyor... & call npm install || (echo Kurulum tamamlanamadi. Internet baglantisini denetleyip yeniden dene. & pause & exit /b 1))
set DEPO_TARAYICI=1
node scripts\build.mjs --if-needed || (pause & exit /b 1)
set DENE=0
:ac
node server\index.js
set KOD=%ERRORLEVEL%
if "%KOD%"=="0" goto son
if "%KOD%"=="-1073741510" goto son
set /a DENE+=1
if %DENE% GEQ 5 goto son
echo Sunucu beklenmedik bicimde kapandi. 3 saniye sonra yeniden aciliyor...
timeout /t 3 /nobreak >nul
goto ac
:son
pause
