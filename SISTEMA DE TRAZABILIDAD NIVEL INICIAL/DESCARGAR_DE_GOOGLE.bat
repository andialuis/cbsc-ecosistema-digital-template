�@echo off
chcp 65001 > nul
cls
echo ===================================================================
echo     COLEGIO BRITANICO - DESCARGAR DESDE GOOGLE APPS SCRIPT
echo ===================================================================
echo.
echo Proyecto:  Sistema de Trazabilidad Nivel Inicial 2026
echo Script ID: TU_GOOGLE_ID_AQUI
echo.
call clasp pull
if exist "C�digo.js" (
    copy /y "C�digo.js" "C�digo.gs" > nul
    del "C�digo.js"
)
echo.
echo ===================================================================
echo  �DESCARGA EXITOSA! Archivos locales actualizados.
echo ===================================================================
pause
