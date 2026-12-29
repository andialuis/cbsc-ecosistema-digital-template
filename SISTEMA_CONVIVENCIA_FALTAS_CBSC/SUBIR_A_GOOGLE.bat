@echo off
chcp 65001 > nul
echo ============================================================
echo  CBSC — Sistema Convivencia y Faltas Disciplinarias
echo  Subir a Google Apps Script via clasp
echo ============================================================
echo.

cd /d "%~dp0"

echo [1/3] Verificando autenticación clasp...
call %APPDATA%\npm\clasp.cmd login --status
if %errorlevel% neq 0 (
  echo ERROR: No autenticado. Ejecuta: clasp login
  pause
  exit /b 1
)

echo.
echo [2/3] Verificando .clasp.json...
if not exist ".clasp.json" (
  echo ERROR: .clasp.json no encontrado.
  echo Ejecuta primero: clasp create --title "CBSC - Convivencia y Faltas" --type webapp
  pause
  exit /b 1
)

echo.
echo [3/3] Empujando archivos a Google Apps Script...
call %APPDATA%\npm\clasp.cmd push -f

echo.
echo ============================================================
echo  [OK] Archivos subidos. Ahora despliega en Apps Script:
echo  1. Ve a script.google.com y abre el proyecto
echo  2. Implementar > Nueva implementación > Aplicación web
echo  3. Ejecutar como: TU CUENTA
echo  4. Acceso: Cualquier usuario de la organización
echo  5. Implementar y copia la URL
echo  6. Actualiza urlPredeterminada en CBSC_Hub_Config.js
echo ============================================================
pause
