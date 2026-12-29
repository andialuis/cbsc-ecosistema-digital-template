@echo off
chcp 65001 > nul
cls
echo ===================================================================
echo     COLEGIO BRITANICO - DESCARGAR DESDE GOOGLE APPS SCRIPT
echo ===================================================================
echo.
echo Proyecto:  Gestion de Aulas Virtuales CBSC
echo Script ID: TU_GOOGLE_ID_AQUIxl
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
