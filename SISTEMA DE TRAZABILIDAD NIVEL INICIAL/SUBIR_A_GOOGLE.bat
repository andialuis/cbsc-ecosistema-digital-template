�@echo off
chcp 65001 > nul
cls
echo ===================================================================
echo     COLEGIO BRITANICO - SUBIR A GOOGLE APPS SCRIPT
echo ===================================================================
echo.
echo Proyecto:  Sistema de Trazabilidad Nivel Inicial 2026
echo Script ID: TU_GOOGLE_ID_AQUI
echo.
call clasp push --force
echo.
if %ERRORLEVEL% EQU 0 (
    echo ===================================================================
    echo  �SUBIDA EXITOSA! Todo el codigo local esta en Google Apps Script.
    echo ===================================================================
) else (
    echo [!] Hubo un problema al subir los archivos.
)
pause
