# ==============================================================================
# CBSC Monorepo - Sincronizador de Componentes Compartidos (_SHARED)
# Colegio Britanico Santa Cruz - Ciclo 2026
# ==============================================================================
# Uso:
#   powershell -ExecutionPolicy Bypass -File .\sync-shared.ps1
# ==============================================================================

param(
    [switch]$DryRun = $false
)

$ErrorActionPreference = "Stop"
$Raiz = $PSScriptRoot

Write-Host ""
Write-Host "==============================================================" -ForegroundColor DarkCyan
Write-Host "CBSC Ecosistema - Sincronizador de Componentes Compartidos" -ForegroundColor Cyan
Write-Host "==============================================================" -ForegroundColor DarkCyan

$CarpetaShared = Join-Path $Raiz "_SHARED"
if (-not (Test-Path $CarpetaShared)) {
    Write-Host "Error: No se encontro la carpeta _SHARED en $CarpetaShared" -ForegroundColor Red
    exit 1
}

# Archivos a sincronizar
$ArchivosShared = @(
    "CBSC_Copilot_Universal.html",
    "CBSC_Copilot_Servicio.js",
    "CBSC_School_Intelligence.js",
    "CBSC_Utils.js",
    "CBSC_Design_Tokens.html",
    "CBSC_App_Launcher.html",
    "CBSC_Help_Tutorial.html",
    "CBSC_Account_Modal.html",
    "CBSC_Acceso_Denegado.html",
    "CBSC_Head_Meta.html",
    "CBSC_PWA_Install.html",
    "CBSC_Padron_Client.html"
)

# Proyectos destino canonicos
$ProyectosDestino = @(
    "CAJA_DE_HERRAMIENTAS_CBSC",
    "CONSOLA_SUPER_ADMIN_CBSC",
    "CONTROL_DE_INGRESO_PORTERIA",
    "PASE_DE_PASILLO_DIGITAL",
    "SISTEMA_CIRCULARES_COMUNICACIONES_CBSC",
    "SISTEMA_CONVIVENCIA_FALTAS_CBSC",
    "SISTEMA_DE_ENFERMERIA_CBSC",
    "SISTEMA_ENTREGA_DOCUMENTOS_DOCENTES",
    "APP DE ASISTENCIAS MOVIL DOCENTE",
    "GESTION_DE_AULAS_VIRTUALES",
    "SISTEMA DE TRAZABILIDAD HOLISTICA PRIMARIA Y SECUNDARIA",
    "APP DE ASISTENCIAS PRIMARIA TM",
    "APP DE ASISTENCIAS PRIMARIA E INICIAL TT",
    "APP DE ASISTENCIAS SECUNDARIA TM",
    "APP DE ASISTENCIAS SECUNDARIA TT",
    "SISTEMA DE TRAZABILIDAD NIVEL INICIAL",
    "GESTOR_PADRON_LISTA_NUBE_CBSC",
    "BANCO_DE_MEDIOS_Y_CDN_CBSC",
    "SISTEMA_CITACIONES_ENTREVISTAS_CBSC",
    "SISTEMA_MESADEAYUDA_INFRAESTRUCTURA_CBSC",
    "SISTEMA DE CONVIVENCIA ESCOLAR\scripts",
    "SISTEMA DE ADMISIONES 2027\Admisiones 2027 v2"
)

$TotalCopiados = 0
$TotalSaltados = 0

foreach ($proyecto in $ProyectosDestino) {
    $rutaDestino = Join-Path $Raiz $proyecto
    if (-not (Test-Path $rutaDestino)) {
        Write-Host "Saltando '$proyecto' (carpeta no existe)" -ForegroundColor Yellow
        continue
    }

    Write-Host ""
    Write-Host "Sincronizando: $proyecto" -ForegroundColor Yellow

    foreach ($archivo in $ArchivosShared) {
        $origen = Join-Path $CarpetaShared $archivo
        $destino = Join-Path $rutaDestino $archivo

        if (-not (Test-Path $origen)) {
            Write-Host "  Archivo fuente no encontrado: $archivo" -ForegroundColor DarkYellow
            continue
        }

        $copiar = $true
        if (Test-Path $destino) {
            $hashOrigen = (Get-FileHash -Algorithm SHA256 -Path $origen).Hash
            $hashDestino = (Get-FileHash -Algorithm SHA256 -Path $destino).Hash
            if ($hashOrigen -eq $hashDestino) {
                Write-Host "  [OK] $archivo (actualizado)" -ForegroundColor DarkGray
                $TotalSaltados++
                $copiar = $false
            }
        }

        if ($copiar) {
            if ($DryRun) {
                Write-Host "  [DRY-RUN] Copiaria $archivo -> $proyecto" -ForegroundColor Magenta
            } else {
                Copy-Item -Path $origen -Destination $destino -Force
                Write-Host "  [ACTUALIZADO] $archivo" -ForegroundColor Green
                $TotalCopiados++
            }
        }
    }
}

Write-Host ""
Write-Host "==============================================================" -ForegroundColor DarkCyan
Write-Host "Resumen de Sincronizacion:" -ForegroundColor Cyan
Write-Host "   Archivos actualizados: $TotalCopiados" -ForegroundColor Green
Write-Host "   Archivos sin cambios:  $TotalSaltados" -ForegroundColor Gray
Write-Host "Sincronizacion completada con exito." -ForegroundColor Green
Write-Host ""
