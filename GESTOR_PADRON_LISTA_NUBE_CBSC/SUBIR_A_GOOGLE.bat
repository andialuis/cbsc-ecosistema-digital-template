@echo off
chcp 65001 > nul
echo ===================================================
echo 🚀 CBSC - SUBIENDO GESTOR DE PADRON GENERAL A GOOGLE
echo Sede: Santa Cruz de la Sierra, Bolivia (UTC-4)
echo ===================================================
call npx @google/clasp push
echo.
echo ✅ Sincronización completada con éxito.
pause
