@echo off
chcp 65001 > nul
echo ============================================================
echo  CBSC — Mesa de Ayuda de Infraestructura y Aula Digital
echo  Descargar desde Google Apps Script via clasp
echo ============================================================
echo.

cd /d "%~dp0"

echo [1/2] Verificando .clasp.json...
if not exist ".clasp.json" (
  echo ERROR: .clasp.json no encontrado.
  pause
  exit /b 1
)

echo [2/2] Descargando archivos (clasp pull)...
call %APPDATA%\npm\clasp.cmd pull
if %errorlevel% neq 0 (
  echo ERROR al descargar. Revisa tu conexion o permisos.
  pause
  exit /b 1
)

echo.
echo ============================================================
echo  DESCARGA COMPLETADA EXITOSAMENTE
echo ============================================================
pause
