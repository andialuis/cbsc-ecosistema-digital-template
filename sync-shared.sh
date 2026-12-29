#!/usr/bin/env bash
# Sincronizador multiplataforma (Linux/macOS) de componentes compartidos (_SHARED)
# Uso: ./sync-shared.sh [--dry-run]
set -euo pipefail

DRY_RUN=false
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN=true
fi

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SHARED_DIR="$ROOT/_SHARED"

SHARED_FILES=(
  "CBSC_Copilot_Universal.html"
  "CBSC_Copilot_Servicio.js"
  "CBSC_School_Intelligence.js"
  "CBSC_Utils.js"
  "CBSC_Design_Tokens.html"
  "CBSC_App_Launcher.html"
  "CBSC_Help_Tutorial.html"
  "CBSC_Account_Modal.html"
  "CBSC_Acceso_Denegado.html"
  "CBSC_Head_Meta.html"
  "CBSC_PWA_Install.html"
  "CBSC_Padron_Client.html"
)

TARGETS=(
  "CAJA_DE_HERRAMIENTAS_CBSC"
  "CONSOLA_SUPER_ADMIN_CBSC"
  "CONTROL_DE_INGRESO_PORTERIA"
  "PASE_DE_PASILLO_DIGITAL"
  "SISTEMA_CIRCULARES_COMUNICACIONES_CBSC"
  "SISTEMA_CONVIVENCIA_FALTAS_CBSC"
  "SISTEMA_DE_ENFERMERIA_CBSC"
  "SISTEMA_ENTREGA_DOCUMENTOS_DOCENTES"
  "APP DE ASISTENCIAS MOVIL DOCENTE"
  "GESTION_DE_AULAS_VIRTUALES"
  "SISTEMA DE TRAZABILIDAD HOLISTICA PRIMARIA Y SECUNDARIA"
  "APP DE ASISTENCIAS PRIMARIA TM"
  "APP DE ASISTENCIAS PRIMARIA E INICIAL TT"
  "APP DE ASISTENCIAS SECUNDARIA TM"
  "APP DE ASISTENCIAS SECUNDARIA TT"
  "SISTEMA DE TRAZABILIDAD NIVEL INICIAL"
  "GESTOR_PADRON_LISTA_NUBE_CBSC"
  "BANCO_DE_MEDIOS_Y_CDN_CBSC"
  "SISTEMA_CITACIONES_ENTREVISTAS_CBSC"
  "SISTEMA_MESADEAYUDA_INFRAESTRUCTURA_CBSC"
  "SISTEMA DE CONVIVENCIA ESCOLAR/scripts"
  "SISTEMA DE ADMISIONES 2027/Admisiones 2027 v2"
)

COPIED=0
for target in "${TARGETS[@]}"; do
  dest="$ROOT/$target"
  if [[ ! -d "$dest" ]]; then
    echo "SKIP (missing dir): $target"
    continue
  fi
  for f in "${SHARED_FILES[@]}"; do
    src="$SHARED_DIR/$f"
    if [[ ! -f "$src" ]]; then
      echo "WARN (missing shared file): $f"
      continue
    fi
    if $DRY_RUN; then
      echo "[DRY-RUN] $f -> $target/"
    else
      cp "$src" "$dest/$f"
    fi
    COPIED=$((COPIED + 1))
  done
done

echo "Done. Files processed: $COPIED (dry-run=$DRY_RUN)"
