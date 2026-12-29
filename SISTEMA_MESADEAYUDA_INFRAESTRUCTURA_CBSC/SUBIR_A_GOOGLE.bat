@echo off
chcp 65001 > nul
echo ============================================================
echo  CBSC — Mesa de Ayuda de Infraestructura y Aula Digital
echo  Subir a Google Apps Script via clasp
echo ============================================================
echo.

cd /d "%~dp0"

echo [1/3] Verificando autenticacion clasp...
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
  pause
  exit /b 1
)

echo.
echo [3/3] Subiendo archivos (clasp push --force)...
call %APPDATA%\npm\clasp.cmd push --force
if %errorlevel% neq 0 (
  echo ERROR al subir archivos.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo  SUBIDA COMPLETADA EXITOSAMENTE
echo ============================================================
pause
