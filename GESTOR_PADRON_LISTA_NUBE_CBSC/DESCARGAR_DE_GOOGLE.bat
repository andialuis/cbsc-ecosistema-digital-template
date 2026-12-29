@echo off
chcp 65001 > nul
echo =======================================================
echo 📥 CBSC - DESCARGANDO GESTOR DE PADRON GENERAL DE GOOGLE
echo Sede: Santa Cruz de la Sierra, Bolivia (UTC-4)
echo =======================================================
call npx @google/clasp pull
echo.
echo ✅ Descarga completada con éxito.
pause
