@echo off
chcp 65001 >nul
rem Ayni agdaki arkadaslarin baglanabilmesi icin Windows Guvenlik Duvari'na tek bir izin ekler:
rem yalniz bu oyunun portu (TCP) ve yalniz ayni yerel ag. Geri almak icin AG_IZNI_KALDIR.bat
net session >nul 2>nul || (powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs" & exit /b)
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\ag-izni.ps1" -Islem ver
pause
