# 👑 CONSOLA DE SUPER ADMINISTRADOR — CBSC 2026
## Centro de Gobernanza, Seguridad y Control Institucional
### Colegio Británico Santa Cruz &middot; Santa Cruz de la Sierra, Bolivia

Módulo de administración central y gobierno de TI exclusivo para la Dirección General, Coordinación y Super Administradores del **Colegio Británico Santa Cruz**. Permite gestionar la seguridad de las 15 aplicaciones del ecosistema, controlar el acceso basado en roles (RBAC), habilitar o pausar módulos en vivo, auditar operaciones y configurar los parámetros de la sede en Santa Cruz de la Sierra.

---

## 📍 Configuración de Sede y Zona Horaria
* **Sede Territorial:** Santa Cruz de la Sierra, Departamento de Santa Cruz, Bolivia
* **Zona Horaria IANA:** `America/La_Paz` (GMT-4 - Hora Oficial del Estado Plurinacional de Bolivia)
* **Ciclo Lectivo:** 2026
* **Dominio Institucional:** `@colegiobritanico.edu.bo` (alias secundario: `@britanico.edu.bo`)
* **Padrón Central:** Hoja de Cálculo Maestra `TU_GOOGLE_ID_AQUI`

---

## 🚀 Capacidades y Módulos de la Consola

1. **👥 Gestión de Usuarios y Matriz RBAC:**
   * Altas, bajas y modificaciones de personal institucional.
   * Asignación granular de roles:
     - `SUPER_ADMIN`: Control irrestricto de todas las herramientas y ajustes.
     - `DIRECTIVO`: Visualización estratégica y reportes ejecutivos.
     - `DOCENTE_PRIMARIA_TM` / `DOCENTE_PRIMARIA_TT`: Asistencias y aula nivel primario.
     - `DOCENTE_SECUNDARIA_TM` / `DOCENTE_SECUNDARIA_TT`: Asistencias y aula nivel secundario.
     - `GABINETE_PSICOLOGIA`: Sociometría ARS, Convivencia Escolar y Trazabilidad.
     - `ENFERMERIA`: Fichas clínicas, primeros auxilios y medicación escolar.
     - `SEGURIDAD_PORTERIA`: Garita de acceso, visitas y vehículos.
     - `SECRETARIA`: Nóminas, certificados y padrón general.
     - `ADMISIONES`: Postulantes y entrevistas 2027.
   * Interruptor en tiempo real para activar o pausar cuentas de usuario.

2. **🎛️ Feature Toggles para las 15 Aplicaciones:**
   * Conmutadores visuales ON/OFF para colocar herramientas en mantenimiento preventivo o curricular.
   * Configuración de roles con permiso de acceso por cada herramienta.

3. **⚙️ Parámetros de Sede & Ajustes Globales:**
   * Configuración institucional de Santa Cruz de la Sierra, Bolivia.
   * Diagnóstico y test de conectividad en vivo con el Padrón Central de Estudiantes.
   * Almacenamiento seguro de Google Gemini API Key para diagnósticos de convivencia asistidos por IA.
   * Interruptor de Modo Mantenimiento Global del colegio.

4. **📜 Registro de Auditoría Continua (Audit Trail):**
   * Bitácora inmutable de eventos con marca de tiempo oficial de Bolivia (`America/La_Paz`).
   * Exportación instantánea a archivo CSV institucional descargable.
   * Herramienta de purga protegida para el Super Administrador.

---

## 📁 Archivos del Proyecto

```
CONSOLA_SUPER_ADMIN_CBSC/
├── .clasp.json               # Configuración de Clasp
├── appsscript.json           # Manifiesto GAS (Zona Horaria America/La_Paz)
├── CBSC_Admin_Codigo.js      # Backend: Lógica de gobernanza, RBAC, toggles y auditoría
├── CBSC_Admin_Index.html     # Vista principal de la consola de administración
├── CBSC_Admin_Styles.html    # Hojas de estilo institucionales de la consola
├── CBSC_Admin_Scripts.html   # Controlador frontend, eventos, reloj y llamadas a servidor
├── README.md                 # Documentación técnica y funcional
├── SUBIR_A_GOOGLE.bat        # Automatización de subida a Google Apps Script
└── DESCARGAR_DE_GOOGLE.bat   # Automatización de descarga desde Google Apps Script
```

---

## 🛠️ Implementación y Despliegue

```bash
# 1. Subir archivos a Google Apps Script
SUBIR_A_GOOGLE.bat

# 2. O mediante línea de comandos
clasp push

# 3. Abrir en el navegador para implementar la Web App
clasp open
```
* **Tipo de Despliegue:** Aplicación Web.
* **Ejecutar como:** `Usuario que accede a la aplicación web` (o `Mi cuenta`).
* **Quién tiene acceso:** `Solo usuarios de la organización Colegio Británico Santa Cruz`.
