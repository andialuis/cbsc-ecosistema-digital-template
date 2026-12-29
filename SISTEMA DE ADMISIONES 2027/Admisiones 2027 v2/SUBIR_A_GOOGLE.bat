@echo off
chcp 65001 > nul
cls
echo ===================================================================
echo     COLEGIO BRITANICO - SINCRONIZACION CON GOOGLE APPS SCRIPT
echo ===================================================================
echo.
echo Proyecto:  Sistema de Admisiones 2027 (v2.1.0)
echo Script ID: TU_GOOGLE_ID_AQUI
echo Cuenta:    personal.06@tu-colegio.edu.bo
echo.
if not exist "%USERPROFILE%\.clasprc.json" (
    echo [PASO 1/2] Autenticacion con tu cuenta de Google...
    echo           Se abrira tu navegador de Google.
    echo           Selecciona tu cuenta: personal.06@tu-colegio.edu.bo
    echo           y haz clic en "Permitir / Continuar".
    echo.
    pause
    call clasp login
    echo.
)
if not exist "%USERPROFILE%\.clasprc.json" (
    echo [!] No se completo el inicio de sesion en el navegador.
    echo     Por favor vuelve a ejecutar este archivo y autoriza tu cuenta.
    echo.
    pause
    exit /b 1
)
echo [PASO 2/2] Subiendo archivos locales a Google Apps Script...
echo.
call clasp push --force
echo.
if %ERRORLEVEL% EQU 0 (
    echo ===================================================================
    echo  �SINCRONIZACION EXITOSA!
    echo  Todos los archivos .gs y .html estan actualizados en tu proyecto.
    echo ===================================================================
) else (
    echo [!] Hubo un problema al subir los archivos.
    echo     Asegurate de que la API de Google Apps Script este Activada en:
    echo     https://script.google.com/home/usersettings
)
echo.
pause