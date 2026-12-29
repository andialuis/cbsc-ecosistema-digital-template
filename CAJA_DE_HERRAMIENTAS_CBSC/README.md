# 🏛️ CAJA DE HERRAMIENTAS DE GESTIÓN EDUCATIVA — CBSC 2026
## Portal Centralizador del Ecosistema Institucional
### Colegio Británico Santa Cruz &middot; Santa Cruz de la Sierra, Bolivia

Plataforma Web unificada para docentes, directivos, coordinadores, gabinete psicológico, enfermería y personal administrativo del **Colegio Británico Santa Cruz (CBSC)**. Centraliza el acceso, la gobernanza y la interoperabilidad de las **16 aplicaciones y hojas maestras del ecosistema 2026**.

---

## 📍 Parámetros Institucionales y de Sede
* **Institución:** Colegio Británico Santa Cruz
* **Sede:** Santa Cruz de la Sierra, Bolivia
* **Departamento:** Santa Cruz
* **Zona Horaria IANA:** `America/La_Paz` (UTC-4 - Hora Oficial del Estado Plurinacional de Bolivia)
* **Ciclo Lectivo:** 2026
* **Dominio Institucional:** `@colegiobritanico.edu.bo` (alias secundario compatible: `@britanico.edu.bo`)

---

## 🏛️ Catálogo de las 16 Herramientas Integradas

| # | ID del Módulo | Herramienta Institucional | Categoría | Fuente de Datos / ID |
|---|---|---|---|---|
| **01** | `consola_super_admin` | **Consola Super Administrador CBSC** | Gobernanza | GAS / RBAC ScriptProperties |
| **02** | `padron_estudiantes` | **Directorio Central y Padrón Maestro** | Datos Maestros | Sheet: `TU_GOOGLE_ID_AQUI` |
| **03** | `app_sociogramas` | **Sociogramas & Convivencia Escolar ARS** | Convivencia | GAS: `TU_GOOGLE_ID_AQUI` |
| **04** | `enfermeria_salud` | **Enfermería Escolar (CBSC Care)** | Salud & Campus | GAS: `SISTEMA_DE_ENFERMERIA_CBSC` |
| **05** | `app_admisiones` | **Sistema de Admisiones 2027 v2** | Institucional | GAS: `TU_GOOGLE_ID_AQUI` |
| **06** | `control_ingreso_porteria` | **Control de Ingreso y Visitas Portería** | Seguridad | GAS: `CONTROL_DE_INGRESO_PORTERIA` |
| **07** | `aulas_virtuales` | **Gestión de Aulas Virtuales CBSC** | TIC | GAS: `TU_GOOGLE_ID_AQUIxl` |
| **08** | `asistencia_movil` | **App de Asistencia Móvil Docente** | Asistencias | GAS: `TU_GOOGLE_ID_AQUI` |
| **09** | `asistencia_primaria_tm` | **Asistencias Primaria Turno Mañana (TM)** | Asistencias | GAS: `TU_GOOGLE_ID_AQUI` |
| **10** | `asistencia_primaria_tt` | **Asistencias Primaria/Inicial Turno Tarde (TT)** | Asistencias | GAS: `TU_GOOGLE_ID_AQUI` |
| **11** | `asistencia_secundaria_tm` | **Asistencias Secundaria Turno Mañana (TM)** | Asistencias | GAS: `TU_GOOGLE_ID_AQUI` |
| **12** | `asistencia_secundaria_tt` | **Asistencias Secundaria Turno Tarde (TT)** | Asistencias | GAS: `TU_GOOGLE_ID_AQUIDzDhOuW6fE6aqvn` |
| **13** | `pase_pasillo` | **Pase de Pasillo Digital (Hall Pass CBSC)** | Aula & Convivencia | GAS: `PASE_DE_PASILLO_DIGITAL` |
| **14** | `trazabilidad_inicial` | **Sistema de Trazabilidad Nivel Inicial** | Trazabilidad | GAS: `TU_GOOGLE_ID_AQUI` |
| **15** | `trazabilidad_holistica` | **Trazabilidad Holística Primaria y Secundaria** | Trazabilidad | GAS: `TU_GOOGLE_ID_AQUITl3olNm7KqAYiwNT0C5F` |
| **16** | `banco_de_medios` | **Banco de Medios & CDN Institucional CBSC** | Gobernanza & Media | GAS: `TU_GOOGLE_ID_AQUI` |

---

## 📁 Estructura de Archivos Estandarizada

```
CAJA_DE_HERRAMIENTAS_CBSC/
├── .clasp.json               # Configuración de vinculación Clasp
├── appsscript.json           # Manifiesto con zona horaria America/La_Paz
├── CBSC_Hub_Codigo.js        # Backend: Enrutador, RBAC, feature toggles y auditoría
├── CBSC_Hub_Config.js        # Catálogo maestro de las 15 apps y tokens visuales
├── CBSC_Hub_Bridge.js        # Conector para consulta al Padrón Maestro
├── CBSC_Hub_Index.html       # Vista principal del Hub institucional
├── CBSC_Hub_Navbar.html      # Componente universal de barra superior y Waffle
├── CBSC_Hub_Styles.html      # Sistema de diseño y hojas de estilo CSS
├── CBSC_Hub_Scripts.html     # Controlador frontend del Hub (filtros, visor, modal)
├── MANUAL_ECOSISTEMA_CBSC.md # Manual técnico del ecosistema
├── README.md                 # Documentación institucional del proyecto
├── SUBIR_A_GOOGLE.bat        # Script de sincronización (Push a Google)
└── DESCARGAR_DE_GOOGLE.bat   # Script de sincronización (Pull de Google)
```

---

## 🚀 Despliegue y Sincronización

### Vía Scripts Automatizados (.bat):
1. Para subir cambios hacia Google Apps Script: ejecuta `SUBIR_A_GOOGLE.bat`.
2. Para descargar la última versión desde Google: ejecuta `DESCARGAR_DE_GOOGLE.bat`.

### Vía Google Clasp CLI:
```bash
# Para verificar estado
clasp status

# Para subir cambios
clasp push

# Para abrir en el editor web de Google
clasp open
```

---

## ⚙️ Configuración y Gobernanza

El portal permite gestionar en vivo:
1. **URLs de Aplicaciones:** Modificación de URLs activas sin necesidad de recompilar ni tocar código.
2. **Feature Toggles:** Poner herramientas en mantenimiento o pausarlas con un solo clic.
3. **Usuarios y Roles RBAC:** Asignación de roles de acceso (`SUPER_ADMIN`, `DIRECTIVO`, `DOCENTE_...`, `ENFERMERIA`, `SEGURIDAD_PORTERIA`, etc.).
4. **Sede Santa Cruz de la Sierra:** Ajustes geográficos, ciclo lectivo y parámetros compartidos.
5. **Auditoría Continua:** Registro inmutable de eventos con opción de exportación a CSV.
