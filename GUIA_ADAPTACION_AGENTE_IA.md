# 🤖 GUÍA DE ADAPTACIÓN PARA AGENTES DE INTELIGENCIA ARTIFICIAL
## Protocolo Maestro para Migrar y Portar el Ecosistema a Otra Escuela o Colegio
**Destinatario:** Agentes de IA (Google Antigravity, Claude Code, Cursor, GitHub Copilot, OpenAI GPTs, Roo Code, Windsurf, etc.) o ingenieros de software asistidos por IA.  
**Origen:** Ecosistema Digital CBSC Multi-Gestión (2027+, Colegio Británico Santa Cruz · Bolivia)  
**Objetivo:** Clonar, desacoplar, renombrar, reparametrizar (dominio, zona horaria, gestión académica `2027+` vía `scripts/configure_institution.py --year`) y desplegar este ecosistema completo en una nueva institución educativa sin romper enlaces, iframes, contratos de datos ni controles de acceso RBAC.  
**Multi-gestión:** El cambio de año lectivo se propaga entre las 22 apps mediante `CBSC_ECOSISTEMA_MANIFIESTO.json` en Google Drive y `adminIniciarAperturaNuevaGestion` (idempotente y por fases).

---

> [!IMPORTANT]
> ### 📋 DIRECTIVA OBLIGATORIA PARA EL AGENTE DE IA
> Cuando un usuario te pida: *"Adapta este repositorio para mi colegio [Nombre del Colegio]"*, **NO intentes adivinar ni cambiar archivos al azar**. 
> Sigue rigurosamente las **6 FASES SECUENCIALES** descritas en este documento.
> Antes de escribir código, lee:
> 1. [`README.md`](README.md) — Visión global y catálogo de despliegues.
> 2. [`ARCHITECTURE.md`](ARCHITECTURE.md) — Arquitectura modular federada y sandbox bridge.
> 3. [`MATRIZ_DE_COMPATIBILIDAD_Y_DICCIONARIO_DATOS_CBSC.md`](MATRIZ_DE_COMPATIBILIDAD_Y_DICCIONARIO_DATOS_CBSC.md) — Contratos exactos de Google Sheets.
> 4. [`.env.example`](.env.example) — Plantilla canónica de variables y IDs.

---

```mermaid
flowchart TD
    F0["Fase 0: Auditoría y Reconocimiento"] --> F1["Fase 1: Formulario de Relevamiento Institucional"]
    F1 --> F2["Fase 2: Infraestructura en Google Drive & Sheets"]
    F2 --> F3["Fase 3: Refactorización de Constantes & Design Tokens"]
    F3 --> F4["Fase 4: Adaptación Curricular & Marco Normativo"]
    F4 --> F5["Fase 5: Despliegue con Clasp & Conexión al Hub"]
    F5 --> F6["Fase 6: Pruebas E2E, Resiliencia y Entrega"]
```

---

## 🧭 FASE 0: AUDITORÍA Y RECONOCIMIENTO INICIAL DEL MONOREPO

Antes de realizar modificaciones, el Agente de IA debe entender los 4 pilares estructurales:

1. **Arquitectura Federada:** Este repositorio **NO es un monolito**. Contiene ~20 aplicaciones independientes de Google Apps Script (GAS) orquestadas por un **Hub Central** (`CAJA_DE_HERRAMIENTAS_CBSC`).
2. **Capa Transversal `_SHARED/`:** Todos los componentes comunes (diseño, selector de cuenta, tutorial, asistente IA, lanzador waffle, utilidades de fecha y RBAC) residen en `_SHARED/`.
   - **Regla Inquebrantable:** Toda mejora global se edita en `_SHARED/` y se propaga ejecutando:
     ```powershell
     powershell -ExecutionPolicy Bypass -File .\sync-shared.ps1
     ```
   - **Nunca** edites un componente compartido dentro de una app satélite sin actualizar `_SHARED/`, o el script lo sobrescribirá.
3. **Sandbox Bridge para Iframes:** El Hub Central embebe las apps satélites en `iframe`. Por eso, cada `doGet()` inyecta `var CBSC_SCRIPT_URL = ScriptApp.getService().getUrl();` para que la navegación interna (`irAPagina`) nunca se abra en blanco ni apunte a `googleusercontent.com`.
4. **Base de Datos Desacoplada (Google Sheets):** Las aplicaciones no usan SQL tradicional; utilizan Google Sheets como motor relacional ágil mediante `SpreadsheetApp`.

---

## 📝 FASE 1: RELEVAMIENTO DE PARÁMETROS INSTITUCIONALES

El Agente de IA debe solicitar al usuario (o extraer del prompt) las siguientes variables maestras:

| Parámetro | Variable Clave | Ejemplo de Valor | Dónde Impacta |
| :--- | :--- | :--- | :--- |
| **Nombre Completo** | `NOMBRE_INSTITUCION` | `Colegio San Ignacio` | Títulos HTML, cabeceras, circulares |
| **Siglas / Acrónimo** | `SIGLAS_COLEGIO` | `CSI` | Prefijos de logs, nombres de hojas, Hub |
| **Dominio Workspace** | `DOMINIO_EMAIL` | `sanignacio.edu.pe` | Validación RBAC, selector de cuentas |
| **Zona Horaria (IANA)** | `TIMEZONE` | `America/Lima` | `Utilities.formatDate`, auditorías, marcas |
| **Color Primario** | `--school-primary` | `#1E3A8A` (Azul San Ignacio) | `_SHARED/CBSC_Design_Tokens.html` |
| **Color Acento** | `--school-accent` | `#F59E0B` (Ámbar / Dorado) | Bordes, botones de realce, badges |
| **Régimen Académico** | `PERIODOS_TIPO` | `Bimestral` (1B, 2B, 3B, 4B) | Carpetas pedagógicas, asistencias, notas |
| **Correos Directivos** | `DIRECTIVOS_LISTA` | `['director@...', 'coord@...']` | Arrays `DIRECTIVOS_EMAILS` en backends |
| **Normativa Menores** | `LEY_PROTECCION` | `Ley 29733 (Protección Datos)` | `CBSC_Help_Tutorial.html` pestaña legal |

---

## 🗄️ FASE 2: INFRAESTRUCTURA EN GOOGLE DRIVE Y GOOGLE SHEETS

Para que el nuevo colegio funcione, el Agente de IA debe guiar al administrador a crear las siguientes hojas y carpetas en su Google Workspace, registrando sus IDs en una copia de `.env`:

### 2.1 Google Sheets Requeridas (Ver esquemas en `MATRIZ_DE_COMPATIBILIDAD_...md`)

1. **Padrón Central de Estudiantes (SSOT):**
   - **Nombre sugerido:** `[SIGLAS]_PADRON_CENTRAL_ESTUDIANTES_2026`
   - **Columnas obligatorias:** `ID_ESTUDIANTE` | `APELLIDOS_NOMBRES` | `TURNO` | `NIVEL` | `CURSO` | `PARALELO` | `EMAIL_TUTOR` | `ESTADO` (`ACTIVO`/`RETIRADO`).
2. **Hojas de Asistencias Diarias:**
   - Crear una hoja de cálculo por cada combinación de Nivel/Turno utilizada por el colegio (ej. Primaria Mañana, Secundaria Mañana).
3. **Hoja Maestra de Gestión Documental:**
   - **Nombre:** `[SIGLAS]_ENTREGA_DOCUMENTOS_2026`
   - **Pestañas mínimas:** `DOCUMENTOS_ENTREGAS`, `CATALOGO_PLAZOS`, `AUDITORIA_LOG`, `CONVOCATORIAS_PROGRAMADAS`, `REVISIONES_CARPETAS_FISICAS`.
4. **Hoja de Convivencia y Faltas:**
   - **Nombre:** `[SIGLAS]_CONVIVENCIA_DISCIPLINA_2026`
   - **Pestañas:** `INCIDENTES_FALTAS`, `EXPEDIENTES_ESTUDIANTES`, `AUDITORIA`.
5. **Hoja de Enfermería y Atenciones de Salud:**
   - **Nombre:** `[SIGLAS]_KARDEX_ENFERMERIA_2026`
6. **Hoja de Portería y Control Perimetral:**
   - **Nombre:** `[SIGLAS]_PORTERIA_RETIROS_VISITAS_2026`

### 2.2 Carpetas de Google Drive
Crear una carpeta principal `[SIGLAS]_ECOSISTEMA_DIGITAL_2026` con subcarpetas para:
- `Entregas_Documentales_Docentes`
- `Circulares_Oficiales_PDF`
- `Certificados_y_Comprobantes`
- `Assets_Logos_Institucionales`

---

## ⚙️ FASE 3: REFACTORIZACIÓN AUTOMATIZADA DE CÓDIGO Y BRANDING

El Agente de IA debe ejecutar las siguientes transformaciones puntuales:

### 3.1 Actualizar Design Tokens y Assets Institucionales (`_SHARED/`)

1. **Colores y Estilos en `_SHARED/CBSC_Design_Tokens.html`:**
   ```html
   :root {
     /* Reemplazar los colores corporativos de origen por los del nuevo colegio */
     --cbsc-navy: #1E3A8A;        /* Nuevo color institucional primario */
     --cbsc-navy-dark: #0F172A;   /* Fondos oscuros */
     --cbsc-gold: #F59E0B;        /* Nuevo color acento / secundario */
     --cbsc-gold-light: #FEF3C7;  /* Fondos suaves de alerta */
   }
   ```
2. **Logotipo y Escudo en `_SHARED/CBSC_Design_Tokens.html` y Modales:**
   - Reemplazar la URL o ID del escudo institucional por la del nuevo colegio.
3. **Textos Legales y Contactos en `_SHARED/CBSC_Help_Tutorial.html`:**
   - Pestaña 1: Cambiar "Ley 548" por la ley del país receptor (o normativa interna).
   - Pestaña 4: Actualizar teléfonos y correos de la Mesa de Ayuda del nuevo colegio.
4. **Propagar los cambios inmediatamente:**
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\sync-shared.ps1
   ```

### 3.2 Actualizar Constantes de Backend (`Codigo.js` en cada aplicación)

En cada carpeta de aplicación satélite:
1. **Dominio y Directivos:**
   ```javascript
   // Reemplazar correos institucionales
   var DIRECTIVOS_EMAILS = [
     'director@tu-colegio.edu.bo',
     'personal.01@tu-colegio.edu.bo',
     'admin@tu-colegio.edu.bo'
   ];
   ```
2. **Zona Horaria Oficial:**
   ```javascript
   // Cambiar 'America/La_Paz' por la del país destino
   var TIMEZONE = 'America/Lima'; // ej. America/Santiago, America/Bogota, America/Mexico_City
   ```
3. **ID del Padrón y Spreadsheets:**
   ```javascript
   var PADRON_SPREADSHEET_ID = 'NUEVO_ID_DE_GOOGLE_SHEETS_AQUI';
   ```

### 3.3 Regla de Preservación de Sintaxis V8
- **NUNCA** introducir expresiones inválidas en Google Apps Script V8.
- Validar siempre con Node.js antes de desplegar:
  ```powershell
  node -c Codigo.js
  ```
- Mantener la regla de llamadas seguras: todo `google.script.run` debe encadenar `.withFailureHandler(...)`.

---

## 📚 FASE 4: ADAPTACIÓN CURRICULAR Y ESTRUCTURA ACADÉMICA

### 4.1 Régimen de Períodos Académicos
Por defecto, el CBSC utiliza **3 Trimestres** (`1er Trimestre`, `2do Trimestre`, `3er Trimestre`).
Si el nuevo colegio opera bajo **Bimestres** (ej. 4 bimestres en Perú o México):
1. En `SISTEMA_ENTREGA_DOCUMENTOS_DOCENTES/DocumentosApp.html`:
   - Cambiar los botones de selección `1T | 2T | 3T` a `1B | 2B | 3B | 4B`.
2. En `SISTEMA_ENTREGA_DOCUMENTOS_DOCENTES/Codigo.js`:
   - Adaptar las constantes de períodos y validación de plazos.
3. En `GESTION_DE_AULAS_VIRTUALES/Dashboard.html`:
   - Ajustar el selector de cortes evaluativos.

### 4.2 Matriz de 13 Indicadores de Carpetas Pedagógicas Físicas
Si el nuevo colegio evalúa otros criterios para la revisión física de carpetas de aula:
- Editar la función `obtenerCriteriosVerificacionFisica()` en `SISTEMA_ENTREGA_DOCUMENTOS_DOCENTES/Codigo.js` para reflejar las dimensiones curriculares propias de la nueva institución (ej. Planificación Anual, Rúbricas Formativas, Cuaderno Pedagógico, Adaptaciones Curriculares Inclusivas).

---

## 🚀 FASE 5: DESPLIEGUE CON CLASP Y ENSAMBLAJE DEL HUB

El Agente de IA debe guiar la creación de los scripts en la cuenta de Google del nuevo colegio:

### 5.1 Iniciar Sesión en Google Apps Script
```powershell
npx @google/clasp login
```

### 5.2 Inicializar y Desplegar Cada Aplicación
Para cada directorio (`CAJA_DE_HERRAMIENTAS_CBSC`, `SISTEMA_ENTREGA_DOCUMENTOS_DOCENTES`, etc.):
1. Si existe un archivo `.clasp.json` antiguo, actualizarlo o crear un nuevo proyecto en la nube:
   ```powershell
   npx @google/clasp create --type webapp --title "CSI - Gestion Documental 2026"
   ```
2. Subir el código fuente:
   ```powershell
   npx @google/clasp push --force
   ```
3. Crear el primer despliegue web app:
   ```powershell
   npx @google/clasp deploy -d "v1.0.0 - Despliegue inicial de produccion"
   ```
4. **Anotar el Deployment ID canónico** (ej. `AKfycb...`) y la **URL de ejecución** (`https://script.google.com/macros/s/.../exec`).

### 5.3 Enlazar las Apps en el Hub Central (`CAJA_DE_HERRAMIENTAS_CBSC`)
1. Abrir `CAJA_DE_HERRAMIENTAS_CBSC/CBSC_Hub_Config.js`.
2. Actualizar el array `CATALOGO` con las nuevas URLs y Script IDs de las aplicaciones desplegadas.
3. Desplegar el Hub Central con Clasp.
4. Distribuir únicamente la URL del Hub Central a los docentes y directivos del nuevo colegio.

---

## ✅ FASE 6: CHECKLIST DE VERIFICACIÓN Y AUDITORÍA DE CALIDAD

Antes de dar por concluida la adaptación, el Agente de IA debe verificar el siguiente checklist:

- [ ] **Compilación:** `node -c` ejecutado con éxito en todos los archivos `.js`.
- [ ] **Branding:** No quedan textos residuales de "Colegio Británico Santa Cruz" en pantallas públicas (salvo mención de licencia o autor original).
- [ ] **Dominio:** La validación de correo acepta únicamente el nuevo `@dominio.edu...`.
- [ ] **Zona Horaria:** Todas las marcas temporales se registran en la hora correcta del nuevo país.
- [ ] **Google Sheets:** Todas las hojas requeridas tienen sus encabezados intactos según la matriz.
- [ ] **Anti-Solapamiento Z-Index:** Toasts (`2500`), selector de cuentas (`2600`) y modales (`1100`) operan sin superposiciones erróneas.
- [ ] **Manejo de Errores:** 100% de llamadas `google.script.run` tienen `.withFailureHandler(...)`.
- [ ] **Humano en el Bucle (HITL):** Ningún correo, mensaje o notificación externa a familias o estudiantes se envía de forma implícita o automática al guardar formularios o decisiones administrativas; todo despacho exige confirmación humana previa.
- [ ] **Navegación en Iframe:** Al abrir cualquier herramienta dentro del Hub, no aparece error de pantalla en blanco ni URLs de sandbox rotas.
- [ ] **Git:** Cambios versionados limpiamente con `git add`, `git commit` y listos en el nuevo repositorio.

---

*Desarrollado originalmente para el Colegio Británico Santa Cruz por Luis Alfredo Andia Valverde y Directivo Demo 1.*  
*Diseñado para portabilidad global bajo Licencia MIT y principios de Soberanía Tecnológica Educativa.*
