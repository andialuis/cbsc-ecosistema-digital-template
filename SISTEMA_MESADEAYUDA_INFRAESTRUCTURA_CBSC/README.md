# Mesa de Ayuda de Infraestructura y Aula Digital CBSC 2026

**Colegio Británico Santa Cruz**  
*Santa Cruz de la Sierra, Bolivia · Gestión Educativa 2026*  
*Conformidad Técnica: Mantenimiento Preventivo/Correctivo & Sistema de Gestión de Calidad ISO 9001:2015*

---

## 📌 Descripción General
Módulo oficial del Ecosistema Digital CBSC para la canalización ágil de requerimientos de soporte técnico, climatización, infraestructura edilicia, pupitres, plomería y equipamiento multimedia de aulas (*Data Display*, audio, cableado, Wi-Fi).

## 🚀 Características Principales
1. **Reporte Móvil Ultrarrápido en 15 Segundos:**
   - Selección ágil de aula o dependencia escolar en lista desplegable.
   - Selector visual de rubros técnicos (TIC, Climatización, Electricidad, Mobiliario, Cerrajería, Plomería, Limpieza).
   - Nivel de urgencia con disparador de alarma para incidencias con categoría **Crítica (Aula Paralizada)**.

2. **Captura Directa de Evidencia Fotográfica:**
   - Compatibilidad directa con la cámara del smartphone o tablet docente (`accept="image/*" capture="environment"`).
   - Redimensión en memoria cliente y subida automática a Google Drive institucional (`CBSC_Evidencias_Helpdesk_2026`).

3. **Tablero Operativo de Atención para Intendencia:**
   - Estados dinámicos del ciclo de vida: *PENDIENTE*, *EN ATENCIÓN*, *RESUELTO*, *DESCARTADO*.
   - Asignación de técnico responsable, cálculo de horas de atención y registro de bitácora técnica.
   - Notificación por correo electrónico automático al docente reportante cuando el problema es solucionado.

4. **Indicadores de Calidad & Tiempos de Respuesta (SLA ISO 9001):**
   - Análisis de rubros con mayor demanda y ranking de aulas con recurrencia de incidencias.

5. **Suite Universal CBSC Integrada:**
   - Incluye `CBSC_Design_Tokens`, `CBSC_Head_Meta`, `CBSC_App_Launcher`, `CBSC_Help_Tutorial`, `CBSC_Account_Modal` y `CBSC_Copilot_Universal`.

---

## 🛠️ Arquitectura de Datos
- **Base de Datos Central:** Spreadsheet `TU_GOOGLE_ID_AQUI`.
- **Hoja Utilizada:** `_HELPDESK_TICKETS_2026` con 16 columnas normalizadas.
- **Carpeta Drive de Evidencias:** `CBSC_Evidencias_Helpdesk_2026`.
