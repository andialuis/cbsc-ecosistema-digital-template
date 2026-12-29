> [!IMPORTANT]
> **Plantilla Arquitectónica Open Source (Saneada)**
> Este repositorio es una versión pública **100 % saneada** (sin datos de estudiantes, sin correos ni teléfonos reales, sin archivos `.clasp.json`, sin IDs de Google Sheets/Drive/Apps Script productivos y sin duplicar `_SHARED/`).  
> Antes de desplegar en tu institución:
> 1. Copia `.clasp.json.example` como `.clasp.json` en cada módulo y coloca tu `scriptId`.
> 2. Configura las `Script Properties` documentadas en `.env.example` (en especial **`CBSC_BRIDGE_SECRET`** idéntico en `GESTION_DE_AULAS_VIRTUALES` y `SISTEMA DE CONVIVENCIA ESCOLAR`).
> 3. Sincroniza la capa compartida antes de ejecutar `clasp push`: `./sync-shared.sh` (Linux/macOS) o `.\sync-shared.ps1` (Windows).
> 4. Ejecuta la verificación anti-fugas y de sintaxis JS: `python3 scripts/verify_sanitization.py`.

---

## Guía de adopción para otra institución (5 pasos)

1. **Crea tu copia:** pulsa **Use this template → Create a new repository** en GitHub o clona este repositorio.
2. **Adapta dominio, zona horaria, nombre y gestión académica (2027+) en 1 comando:**
   ```bash
   python3 scripts/configure_institution.py --domain micolegio.edu.bo --timezone America/La_Paz --name "Mi Colegio" --year 2027 --start-date 2027-02-01
   ```
   *(Agrega `--dry-run` primero si deseas previsualizar los cambios.)*
3. **Configura `Script Properties`** en cada proyecto Apps Script según [`.env.example`](.env.example): `INSTITUTION_DOMAIN`, `PADRON_SPREADSHEET_ID`, `CBSC_BRIDGE_SECRET` (idéntico en *Gestión de Aulas Virtuales* y *Convivencia Escolar*) y tu propia `GEMINI_API_KEY`.
4. **Sincroniza la capa compartida `_SHARED/`** antes de desplegar:
   - Linux/macOS: `./sync-shared.sh`
   - Windows: `.\sync-shared.ps1`
5. **Verifica y despliega:** ejecuta `python3 scripts/verify_sanitization.py && node scripts/test_multi_year.js`, copia `.clasp.json.example` como `.clasp.json` en cada módulo y despliega *in-place* con `clasp push && clasp deploy -i <TU_DEPLOYMENT_ID>`.

---

# 🏛️ Ecosistema Digital CBSC — Monorepo Institucional Multi-Gestión (2027+)
### Colegio Británico Santa Cruz &middot; Santa Cruz de la Sierra, Bolivia
**Gestión Institucional por defecto:** `2027` (inicio `2027-02-01`, totalmente parametrizable para `2028+` vía manifiesto compartido `CBSC_ECOSISTEMA_MANIFIESTO.json` en Drive)  
**Zona Horaria Oficial:** `America/La_Paz` (UTC-4 — Hora Oficial del Estado Plurinacional de Bolivia)  
**Stack Principal:** Google Apps Script (V8 Runtime), HTML5, Tailwind CSS / Vanilla CSS (Design System British Modern), Google Sheets API, Google Drive API, Google Classroom API.

---

## 🎯 1. Visión y Arquitectura General

El **Ecosistema Digital CBSC** es una plataforma integral modular compuesta por más de 20 aplicaciones web interconectadas que digitalizan, optimizan y auditan todos los procesos pedagógicos, convivenciales, asistenciales y administrativos del colegio.

```mermaid
flowchart TD
    subgraph Hub["🏛️ HUB CENTRAL UNIFICADO"]
        H["CAJA_DE_HERRAMIENTAS_CBSC<br/>(Portal Maestro con Iframe & Token de Sesión)"]
    end

    subgraph Modulos["🏫 Módulos Satélites Operativos"]
        A["Portería & Accesos<br/>CONTROL_DE_INGRESO_PORTERIA"]
        B["Enfermería Escolar<br/>SISTEMA_DE_ENFERMERIA_CBSC"]
        C["Convivencia & Disciplina<br/>SISTEMA_CONVIVENCIA_FALTAS_CBSC"]
        D["Pases de Pasillo QR<br/>PASE_DE_PASILLO_DIGITAL"]
        E["Gestión Documental ISO<br/>SISTEMA_ENTREGA_DOCUMENTOS_DOCENTES"]
        F["Classroom Analytics & Códigos<br/>GESTION_DE_AULAS_VIRTUALES"]
        G["Asistencias Diarias TM/TT<br/>(4 Aplicaciones por Nivel/Turno)"]
        I["Circulares & Comunicados<br/>SISTEMA_CIRCULARES_COMUNICACIONES_CBSC"]
    end

    subgraph Data["📊 Fuentes de Datos Centrales"]
        P["Padrón Central de Estudiantes<br/>(Google Sheets: TU_GOOGLE_ID_AQUI)"]
        M["Matriz de Compatibilidad & Diccionario<br/>(MATRIZ_DE_COMPATIBILIDAD_Y_DICCIONARIO_DATOS_CBSC.md)"]
    end

    subgraph Shared["🧩 Componentes Compartidos (_SHARED)"]
        CP["CBSC Copilot Universal v2.0 (IA Asistente)"]
        SI["CBSC School Intelligence (Motor Analítico)"]
        CS["CBSC Copilot Servicio (Backend Bridge)"]
    end

    H -->|Embebe vía iframe seguro| Modulos
    Modulos -->|Consultas cruzadas en tiempo real| P
    Shared -.->|Sincronizado vía sync-shared.ps1| Modulos
```

---

## 🚀 2. Tabla Canónica de Despliegues de Producción

> [!IMPORTANT]
> **Regla de Oro de Despliegues In-Place:**  
> **NUNCA** ejecutar `clasp deploy` plano sin flags. Siempre usar `clasp deploy -i <DEPLOYMENT_ID> -d "descripción"` para preservar las URLs ya distribuidas a directivos, docentes y familias.

| Aplicación | Directorio Local | Deployment ID Canónico | Versión | Rol Principal |
| :--- | :--- | :--- | :---: | :--- |
| **Hub Central** | `CAJA_DE_HERRAMIENTAS_CBSC` | `TU_DEPLOYMENT_ID_AQUI` | **@57** | Dashboard orquestador general |
| **Consola Super Admin** | `CONSOLA_SUPER_ADMIN_CBSC` | `TU_DEPLOYMENT_ID_AQUI` | **@60** | Gobernanza, RBAC, toggles y auditoría |
| **Classroom & Dashboard** | `GESTION_DE_AULAS_VIRTUALES` | `TU_DEPLOYMENT_ID_AQUI` | **@73** | Analytics docente, métricas podio y portal tutores |
| **Gestión Documental** | `SISTEMA_ENTREGA_DOCUMENTOS_DOCENTES` | `TU_DEPLOYMENT_ID_AQUI` | **@23** | Entregas ISO, convocatorias, emails |
| **Convivencia & Faltas** | `SISTEMA_CONVIVENCIA_FALTAS_CBSC` | `TU_DEPLOYMENT_ID_AQUI` | **@25** | Faltas disciplinarias y expedientes |
| **Portería y Accesos** | `CONTROL_DE_INGRESO_PORTERIA` | `TU_DEPLOYMENT_ID_AQUI` | **@30** | Retiros anticipados y visitas |
| **Enfermería Escolar** | `SISTEMA_DE_ENFERMERIA_CBSC` | `TU_DEPLOYMENT_ID_AQUI` | **@31** | Atenciones de salud y seguros |
| **Pase de Pasillo QR** | `PASE_DE_PASILLO_DIGITAL` | `TU_DEPLOYMENT_ID_AQUI` | **@32** | Control de movilidad en pasillos |
| **Circulares Oficiales** | `SISTEMA_CIRCULARES_COMUNICACIONES_CBSC` | `TU_DEPLOYMENT_ID_AQUI` | **@13** | Circulares internas y avisos ISO |
| **Asistencia Móvil Docente** | `APP DE ASISTENCIAS MOVIL DOCENTE` | `TU_DEPLOYMENT_ID_AQUI` | **@61** | Marcación diaria en aula móvil |
| **Trazabilidad Primaria & Secundaria** | `SISTEMA DE TRAZABILIDAD HOLISTICA...` | `TU_DEPLOYMENT_ID_AQUI` | **@179** | Consolidado analítico integral |
| **Asistencia Primaria TM** | `APP DE ASISTENCIAS PRIMARIA TM` | `TU_DEPLOYMENT_ID_AQUI` | **@34** | Dirección Primaria Mañana |
| **Asistencia Primaria/Inicial TT** | `APP DE ASISTENCIAS PRIMARIA E INICIAL TT` | `TU_DEPLOYMENT_ID_AQUI` | **@16** | Dirección Primaria/Inicial Tarde |
| **Asistencia Secundaria TM** | `APP DE ASISTENCIAS SECUNDARIA TM` | `TU_DEPLOYMENT_ID_AQUI` | **@17** | Dirección Secundaria Mañana |
| **Asistencia Secundaria TT** | `APP DE ASISTENCIAS SECUNDARIA TT` | `TU_DEPLOYMENT_ID_AQUI` | **@19** | Dirección Secundaria Tarde |
| **Trazabilidad Nivel Inicial** | `SISTEMA DE TRAZABILIDAD NIVEL INICIAL` | `TU_DEPLOYMENT_ID_AQUI` | **@45** | Informes y libretas inicial |
| **Padrón Central en Nube** | `GESTOR_PADRON_LISTA_NUBE_CBSC` | `TU_DEPLOYMENT_ID_AQUI` | **@18** | Sincronización nómina oficial |
| **Banco de Medios & CDN** | `BANCO_DE_MEDIOS_Y_CDN_CBSC` | `TU_DEPLOYMENT_ID_AQUI` | **@5** | Assets institucionales y logos |

---

## 📁 3. Mapa de Directorios del Ecosistema

```
mis app script/
├── _SHARED/                              # ⭐️ Fuente única de verdad de componentes compartidos
│   ├── CBSC_Account_Modal.html          # Selector Universal de Cuenta Google Multi-Sesión (Z-Index 2600)
│   ├── CBSC_Acceso_Denegado.html        # Plantilla Standalone para Accesos No Autorizados
│   ├── CBSC_Help_Tutorial.html          # Modal Universal de Tutorial & Declaración de Uso (5 Pestañas)
│   ├── CBSC_Design_Tokens.html          # Design Tokens British Modern 2026 & Escala Z-Index
│   ├── CBSC_App_Launcher.html           # Lanzador Rápido de Apps CBSC (Waffle 9 puntos)
│   ├── CBSC_Copilot_Universal.html      # Copilot Asistente IA (Frontend)
│   ├── CBSC_Copilot_Servicio.js         # Copilot Puente RPC (Backend)
│   ├── CBSC_School_Intelligence.js     # Motor de reglas y analítica escolar
│   └── CBSC_Utils.js                    # Utilidades transversales (SCZ time, normalización, RBAC)
├── sync-shared.ps1                      # ⚡ Script PowerShell para sincronizar _SHARED a 18 aplicaciones
├── CAJA_DE_HERRAMIENTAS_CBSC/           # Hub Central (Orquestador)
├── GESTION_DE_AULAS_VIRTUALES/          # Portal Classroom & Dashboard Analytics
├── SISTEMA_ENTREGA_DOCUMENTOS_DOCENTES/ # Gestión de Entregas Docentes ISO 9001/15489
├── SISTEMA_CONVIVENCIA_FALTAS_CBSC/     # Registro de Incidentes Disciplinarios 2026
├── CONTROL_DE_INGRESO_PORTERIA/         # Control de Portería y Retiros
├── SISTEMA_DE_ENFERMERIA_CBSC/          # Atención Médica y Registro Clínico
├── PASE_DE_PASILLO_DIGITAL/             # Pases Digitales QR
├── CONSOLA_SUPER_ADMIN_CBSC/            # Configuración Global y Roles
├── SISTEMA_CIRCULARES_COMUNICACIONES_CBSC/ # Circulares Oficiales
├── GESTOR_PADRON_LISTA_NUBE_CBSC/       # Sincronización Padrón Central
├── APP DE ASISTENCIAS PRIMARIA TM/      # Asistencias Primaria Mañana
├── APP DE ASISTENCIAS SECUNDARIA TM/    # Asistencias Secundaria Mañana
├── APP DE ASISTENCIAS PRIMARIA E INICIAL TT/ # Asistencias Inicial/Primaria Tarde
├── APP DE ASISTENCIAS SECUNDARIA TT/    # Asistencias Secundaria Tarde
├── APP DE ASISTENCIAS MOVIL DOCENTE/    # Asistencias Interfaz Móvil
├── SISTEMA DE ADMISIONES 2027/          # Módulo de Postulaciones y Admisiones
├── SISTEMA DE CONVIVENCIA ESCOLAR/      # Módulo Histórico Psicosocial
├── SISTEMA DE TRAZABILIDAD .../         # Módulos de Trazabilidad por Niveles
├── BANCO_DE_MEDIOS_Y_CDN_CBSC/          # Assets gráficos institucionales
├── documentacion_institucional/         # PDFs normativos (POA, Protocolos, Agendas)
├── tests_data/                          # Volcados y fixtures JSON de prueba
├── MATRIZ_DE_COMPATIBILIDAD_...md       # Contrato de Esquemas de Google Sheets
└── README.md                            # Este documento maestro
```

---

## 🛡️ 4. Estándares Técnicos y Convenciones

### 4.1 Patrón de Integración Iframe (Hub ↔ Apps Satélites)
Para evitar que una app web cargue en blanco o construya rutas erróneas cuando se ejecuta dentro del `iframe` del Hub Central, todas las aplicaciones implementan el siguiente estándar en `doGet()`:

```javascript
function doGet(e) {
  var template = HtmlService.createTemplateFromFile('IndexApp');
  // ... pasar parámetros a template ...
  var SCRIPT_URL = ScriptApp.getService().getUrl();
  var rawHtml = template.evaluate().getContent();
  var patchedHtml = rawHtml.replace(
    '</head>',
    '<script>var CBSC_SCRIPT_URL = "' + SCRIPT_URL + '";</script></head>'
  );

  return HtmlService.createHtmlOutput(patchedHtml)
    .setTitle('CBSC — Nombre App')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}
```

### 4.2 Cascada Estándar de Selección
Para todo formulario que involucre estudiantes o cursos, el orden obligatorio de los selectores es:
1. **Turno:** `MAÑANA` o `TARDE`
2. **Nivel:** `Inicial`, `Primaria` o `Secundaria`
3. **Curso y Paralelo:** Ej. `4to Secundaria A`
4. **Nombre del Estudiante:** Orden alfabético (Apellidos, Nombres)

### 4.3 Manejo de Tiempos y Fechas
Toda marca temporal debe formatearse explícitamente en hora de Bolivia (`America/La_Paz`, UTC-4):
```javascript
var TIMEZONE = 'America/La_Paz';
var ahoraSCZ = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd HH:mm:ss');
var hoySCZ = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
```

### 4.4 Reglas del Ciclo Escolar 2026 y Calendario Académico (Classroom & Analytics)
Para asegurar total coherencia con el calendario del Ministerio de Educación de Bolivia y la normativa CBSC 2026:
1. **Período Lectivo Oficial:** El ciclo escolar activo abarca de **Febrero a Noviembre 2026** (10 meses de actividad pedagógica).
2. **Exclusión de Períodos de Receso:** 
   - **Enero (`2026-01`):** Receso previo al inicio de clases; excluido formalmente de tarjetas mensuales, selectores de períodos y cómputos de ranking.
   - **Diciembre (`2026-12`):** Período de vacaciones de fin de gestión y cierre escolar; excluido del cómputo de métricas y premiación docente.
3. **Regla Especial de Febrero (`2026-02`):**
   - El uso lectivo de Google Classroom inicia la última semana de Febrero. Por ende, la actividad publicada (tareas, materiales, anuncios) se acumula en el score total anual pero **no es objeto de premiación mensual** (`habilitado: false`, sin medallas ni diplomas para Febrero).
4. **Jerarquía Oficial de Premiación y Podio (Top 3 vs. Mención Honorífica):**
   - **Top 3 (1°, 2° y 3° lugar):** Reconocimiento de honor con Medallas/Copas, emisión oficial de **Diplomas de Honor** y **Cartas de Felicitación** de Dirección, con botones de vista previa y descarga en PDF.
   - **4° Puesto (Mención Honorífica):** Se destaca en el podio docente como reconocimiento al esfuerzo pedagógico, pero **no incluye diploma ni carta de felicitación**, manteniendo la exclusividad documental de los tres primeros puestos.
5. **Saneamiento Canónico de Materias y Aulas:**
   - Centralizado en `_SHARED/CBSC_Utils.js` mediante las funciones `CBSC_normalizarMateriaNombre` y `CBSC_sanearNombreAulaOCurso`.
   - Corrección sistemática de errores tipográficos en títulos de aulas (p. ej., `QUIMICIA` $\rightarrow$ `QUÍMICA`, `FíSICA` $\rightarrow$ `FÍSICA`, capitalización formal y remoción de dobles espacios).
   - Rutina de mantenimiento `ejecutarSaneamientoCicloLectivoCBSC` en backend (`GESTION_DE_AULAS_VIRTUALES/Codigo.js`) para sanear masivamente la base de datos de Google Sheets.
6. **Unificación y Consolidación de Identidades Docentes:**
   - Resolución de alias y cuentas múltiples para docentes con cuentas compartidas o históricas (p. ej., `personal.03@tu-colegio.edu.bo` $\leftrightarrow$ `personal.04@tu-colegio.edu.bo` en Química/Matemática), garantizando la consolidación de puntajes en una única ficha docente.

### 4.5 Arquitectura Jerárquica de Google Drive Institucional (8 Ramas Maestras)
La infraestructura documental del colegio se organiza en una raíz institucional de 8 ramas administrada desde la `CONSOLA_SUPER_ADMIN_CBSC`:
- `01 - PADRON Y MATRICULA`: Bases de datos canónicas y nómina oficial de estudiantes.
- `02 - ASISTENCIAS Y TRAZABILIDAD`: Registros diarios de marcación por nivel y turno, consolidados holísticos y seguimiento de Aula de Apoyo.
- `03 - GESTION DOCUMENTAL ISO`: Repositorio ISO 9001/15489 de planificaciones, dossiers y circulares.
- `04 - CONVIVENCIA Y DISCIPLINA`: Actas de incidentes, compromisos formativos y expedientes confidenciales.
- `05 - ENFERMERIA Y SALUD ESCOLAR`: Fichas clínicas, atenciones de enfermería y pólizas de seguro estudiantil.
- `06 - PORTERIA Y ACCESOS`: Bitácoras perimetrales de ingreso/egreso y pases de salida.
- `07 - ASSETS Y MULTIMEDIA`: Repositorio CDN de logos, heráldica, plantillas y recursos gráficos.
- `08 - DOCUMENTACION INSTITUCIONAL Y NORMATIVA`: Reglamentos internos, Proyecto Operativo Anual (POA), Protocolos de Protección de Menores (Ley 548) y expedientes psicopedagógicos de Aula de Apoyo.

---

## 🎨 5. Design System "British Modern 2026" & Jerarquía de Interfaces

Todas las aplicaciones del ecosistema comparten una identidad visual coherente, accesible y libre de solapamientos involuntarios de ventanas o alertas.

### 5.1 Matriz de Tokens Visuales Canónicos (`CBSC_Design_Tokens.html`)
| Token CSS | Valor Canónico | Uso Institucional |
| :--- | :--- | :--- |
| `--cbsc-navy` | `#0A2540` | Color primario de identidad, cabeceras institucionales y botones principales |
| `--cbsc-navy-dark` | `#061524` | Fondos de alto contraste, modo nocturno y tarjetas de profundidad |
| `--cbsc-gold` | `#D4AF37` | Acentos dorados, heráldica institucional, iconos clave y bordes de realce |
| `--cbsc-gold-light` | `#FDF6B2` | Iluminaciones, chips informativos y fondos de alertas pedagógicas |
| `--cbsc-bg-page` | `#F8FAFC` | Fondo de página diurno (Slate 50) de bajo cansancio ocular |
| `--cbsc-border` | `rgba(212, 175, 55, 0.25)` | Bordes formales con velo dorado |
| `--cbsc-success` | `#10B981` | Guardados confirmados, asistencias y acuses de recibo exitosos |
| `--cbsc-danger` | `#EF4444` | Alertas críticas, faltas gravísimas e incidentes de salud |

### 5.2 Escala de Capas Z-INDEX Anti-Solapamiento
Para asegurar que **ninguna alerta, toast o notificación quede tapada** por ventanas emergentes, y que los modales anidados no rompan el flujo visual:

```
┌─────────────────────────────────────────────────────────────┐
│  Nivel 3000: --cbsc-z-lock (Pantallas de bloqueo / Auth)    │
├─────────────────────────────────────────────────────────────┤
│  Nivel 2600: --cbsc-z-account (Selector Cuenta Google CBSC) │ ◄── Prioridad Máxima
├─────────────────────────────────────────────────────────────┤
│  Nivel 2500: --cbsc-z-toast (Toasts y Notificaciones)       │ ◄── NUNCA queda oculto
├─────────────────────────────────────────────────────────────┤
│  Nivel 2400: --cbsc-z-help (Tutorial & Declaración de Uso)  │
├─────────────────────────────────────────────────────────────┤
│  Nivel 2300: --cbsc-z-waffle (Lanzador Apps CBSC 9 puntos)  │
├─────────────────────────────────────────────────────────────┤
│  Nivel 1200: --cbsc-z-drawer (Sidebar Copilot Universal IA) │
├─────────────────────────────────────────────────────────────┤
│  Nivel 1100: --cbsc-z-modal (Modales estándar / Diálogos)   │
├─────────────────────────────────────────────────────────────┤
│  Nivel 1050: --cbsc-z-dropdown (Listas y autocompletados)   │
├─────────────────────────────────────────────────────────────┤
│  Nivel  100: --cbsc-z-sticky (Cabeceras y barras fijas)     │
├─────────────────────────────────────────────────────────────┤
│  Nivel  1-10: --cbsc-z-base (Contenido, tablas y tarjetas)  │
└─────────────────────────────────────────────────────────────┘
```

> [!TIP]
> **Regla de Toasts:** El contenedor de alertas flotantes `#toast-container` o `.toast-container` debe declararse en `z-index: 2500 !important; pointer-events: none;`, mientras que las tarjetas de alerta individuales usan `pointer-events: auto;` para permitir clics de cierre sin bloquear la interacción del modal subyacente.

### 5.3 Procesos Guiados en Pasos Numerados & Ayudas Informativas `(i)`
Los formularios complejos (registro de faltas, emisión de circulares, pases de salida, entrega de documentos) siguen la estructura:
1. **Badges de Paso:** Marcados con `.cbsc-step-badge` (`Paso 1`, `Paso 2`, `Paso 3`...) para orientar la secuencia lógica del usuario.
2. **Cajas Informativas:** Contenedores `.cbsc-info-box` con icono `.cbsc-info-icon` `(i)` que explican el propósito formativo, normativo o legal de la acción.
3. **Bloqueo de Fondo:** Al abrir cualquier modal se activa la clase `body.cbsc-modal-open` para congelar el scroll del fondo.

---

## 🔐 6. Solución Universal Multi-Cuenta Google Workspace

Muchos usuarios cuentan con múltiples cuentas de Google abiertas en el navegador (personal `@gmail.com` e institucional `@tu-colegio.edu.bo`). Para evitar que queden bloqueados o que Google seleccione la sesión no autorizada:

1. **Selector Proactivo en Pantalla:**
   - Todas las apps cuentan con un botón interactivo `⇄ Cuenta` o el User Pill clicable en el encabezado.
   - Abre el modal `CBSC_Account_Modal.html` (Capa Z-2600), mostrando el correo detectado y permitiendo conmutar al instante.
2. **Acceso Denegado Reactivo:**
   - Si el backend detecta un correo externo o sin rol, renderiza `CBSC_Acceso_Denegado.html` con las opciones de:
     - `Ingresar con otra cuenta (Selector Google)`: Invoca `https://accounts.google.com/AccountChooser?continue=<URL>`.
     - `Cerrar sesión de Google y volver a entrar`: Invoca `https://accounts.google.com/Logout?continue=<URL>`.
     - `Reintentar con esta cuenta`: Recarga la página.
3. **Recomendación para Docentes:**
   - Crear un **Perfil de Google Chrome dedicado** exclusivamente a la cuenta `@tu-colegio.edu.bo`.

---

## ❓ 7. Tutorial Universal y Declaración de Uso Institucional

Todas las aplicaciones del ecosistema integran el componente `CBSC_Help_Tutorial.html` accesible mediante el botón `.cbsc-btn-help` (`❓ Tutorial & Uso`) en el encabezado.

### Contenido Estructurado en 5 Pestañas:
1. 🏛️ **Declaración Institucional & Custodia de Datos:**
   - Cumplimiento de la **Ley 548 (Código Niña, Niño y Adolescente)** del Estado Plurinacional de Bolivia.
   - Principios de confidencialidad, no estigmatización y finalidad exclusivamente pedagógica/formativa.
   - Inmutabilidad de auditoría en registros disciplinarios, médicos y asistenciales.
2. 🧭 **Tutorial Paso a Paso:**
   - Guía interactiva de operación estándar por roles (Directivo, Docente, Administrativo).
3. 💡 **Buenas Prácticas & Tips de Eficiencia:**
   - Atajos de teclado (Escape para cerrar modales), prevención de pérdidas de datos y filtros.
4. 📞 **Soporte & Mesa de Ayuda:**
   - Contactos directos de la Dirección Académica y de Sistemas (Luis Alfredo Andia & Directivo Demo 1).
5. 🔐 **Cambiar Cuenta Google (Multi-Sesión):**
   - Acceso directo al selector oficial de cuentas de Google Workspace sin salir de la ayuda.

---

## ⚡ 8. Flujo de Trabajo y Mantenimiento

### Actualizar Componentes Compartidos (_SHARED)
1. Edite los archivos fuente ubicados en `_SHARED/`:
   - `CBSC_Design_Tokens.html`
   - `CBSC_App_Launcher.html`
   - `CBSC_Help_Tutorial.html`
   - `CBSC_Account_Modal.html`
   - `CBSC_Copilot_Universal.html`
   - `CBSC_Utils.js`
2. Ejecute en PowerShell desde la raíz:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\sync-shared.ps1
   ```
3. El script distribuirá automáticamente las actualizaciones a las aplicaciones satélite del ecosistema.
4. Despliegue las apps modificadas usando `clasp deploy -i <ID> -d "..."`.

---

## 🛡️ 9. Protocolo de Auditoría de Clics, Enrutamiento y Resiliencia de Errores

Para garantizar cero pantallas congeladas, cero clics huérfanos y máxima estabilidad para los usuarios:

### 9.1 Alias Canónicos de Modales y Enlaces Universales
Los 3 componentes universales en `_SHARED/` exponen tanto sus nombres descriptivos como sus alias de llamada rápida en el ámbito global `window`:
- **Selector de Cuenta:** `window.abrirSelectorCuentaGoogleCBSC` ↔ `window.abrirModalSelectorCuenta`
- **Tutorial & Declaración:** `window.abrirModalTutorialCBSC` ↔ `window.abrirModalTutorial`
- **Lanzador de Apps:** `window.abrirLanzadorCBSC` ↔ `window.abrirLanzadorApps`

### 9.2 Regla de Oro en `google.script.run`
Toda llamada asíncrona al backend de Apps Script **DEBE** incluir obligatoriamente `.withFailureHandler(...)` encadenado:
```javascript
showLoading(true);
google.script.run
  .withSuccessHandler(function(resp) {
    showLoading(false);
    if (resp && resp.exito) {
      mostrarToast("Operación exitosa", "success");
    } else {
      mostrarToast("Error: " + (resp ? resp.error : "Fallo desconocido"), "error");
    }
  })
  .withFailureHandler(function(err) {
    showLoading(false); // ⚡ CRÍTICO: Previene que el spinner quede bloqueando la pantalla
    mostrarToast("Error de conexión con el servidor: " + (err.message || err), "error");
  })
  .metodoServidor(...);
```

### 9.3 Auditoría Automatizada de Clics
Se dispone del script `scratch/audit_clicks_and_errors.js` que verifica recursivamente:
- 100% de funciones `onclick` declaradas en HTML existan en el JavaScript correspondiente.
- Selectores DOM (`document.getElementById`) coincidan exactamente con elementos del DOM.
- Manejadores de éxito y falla en llamadas remotas.
- Estado actual de auditoría: **0 llamadas huérfanas, 0 destinos rotos**.

### 9.4 Simulación E2E Multi-Rol y Enrutamiento Inter-Apps
El script `scratch/simulate_role_workflows.js` simula los flujos integrados de los 5 roles clave:
- **Docentes:** Registro diario de asistencia, emisión de pase de pasillo digital, registro de incidentes disciplinarios y entrega de documentos ISO.
- **Directivos:** Supervisión consolidada en tiempo real, gestión y aprobación de convocatorias documentales, auditoría de asistencia por turno.
- **Enfermería Escolar:** Recepción de derivaciones médicas desde pase de pasillo, precarga automática de Kardex clínico (`?estudiante=...`), derivación directa a portería para retiros anticipados.
- **Seguridad & Portería:** Procesamiento de retiros de estudiantes con datos precargados desde enfermería (`?motivo=salida&estudiante=...`) y bitácora perimetral.
- **Super Admin:** Gobernanza global, administración RBAC e integración con Google Workspace Directory.

---

## 🌐 10. Gobernanza Open Source, SEO y Diseño Responsivo

El ecosistema opera bajo directrices de código abierto y modernización web móvil:

- **Licencia:** Distribuido bajo [MIT License](LICENSE) con atribución institucional.
- **Guía de Contribución:** Procedimientos de desarrollo con Clasp y Apps Script V8 en [CONTRIBUTING.md](CONTRIBUTING.md).
- **Código de Conducta:** Entorno comunitario seguro y respetuoso en [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).
- **Seguridad y Privacidad:** Políticas de protección de datos de menores y divulgación responsable en [SECURITY.md](SECURITY.md).
- **Arquitectura de Sistemas:** Visión federada y contratos de comunicación en [ARCHITECTURE.md](ARCHITECTURE.md).
- **Plantilla de Desacoplamiento:** Variables de entorno y Script Properties en [.env.example](.env.example).
- **SEO & Metadatos Canónicos:** Componente universal `_SHARED/CBSC_Head_Meta.html` con Open Graph, Schema.org, SVG Favicon Data URI y directivas de privacidad `noindex`.
- **Responsive & Touch Ergonomics:** Tokens CSS en `_SHARED/CBSC_Design_Tokens.html` con soporte de Safe Area Insets (iOS/Android), touch targets de 44px (WCAG 2.2 AA) y estilos de impresión `@media print`.

---

## 🤖 11. Guía de Adaptación para Agentes de IA (Portabilidad a Otra Escuela / Colegio)

Si has descargado o clonado este repositorio para implementarlo en otra institución educativa mediante un **Agente de Inteligencia Artificial** (Antigravity, Cursor, Claude Code, GitHub Copilot, OpenAI GPTs, Roo Code, etc.), el agente dispone de guías estandarizadas listas para su ejecución:

* 📄 **Guía Maestra Paso a Paso:** Consulta [`GUIA_ADAPTACION_AGENTE_IA.md`](GUIA_ADAPTACION_AGENTE_IA.md) para el protocolo integral en 6 fases.
* 🤖 **Directivas para Asistentes:** Consulta [`AGENTS.md`](AGENTS.md) para las reglas del sistema de archivos, sincronización y Clasp.

### Resumen del Flujo de Adaptación Automatizada:
1. **Fase 1 (Relevamiento):** Indicar al Agente de IA el nombre del colegio, siglas, dominio `@...`, zona horaria IANA (ej. `America/Lima`, `America/Santiago`) y colores corporativos.
2. **Fase 2 (Google Sheets & Drive):** Crear las hojas de cálculo del Padrón Central, Asistencias, Documentos y Convivencia siguiendo los esquemas de [`MATRIZ_DE_COMPATIBILIDAD_Y_DICCIONARIO_DATOS_CBSC.md`](MATRIZ_DE_COMPATIBILIDAD_Y_DICCIONARIO_DATOS_CBSC.md).
3. **Fase 3 (Tokens & Constantes):** Modificar colores en `_SHARED/CBSC_Design_Tokens.html`, ejecutar `powershell .\sync-shared.ps1` y actualizar constantes en los archivos `Codigo.js` (Spreadsheet IDs, `DIRECTIVOS_EMAILS`, `TIMEZONE`).
4. **Fase 4 (Curricular & Legal):** Ajustar períodos (trimestres vs. bimestres/semestres) y normativas locales de protección de menores en `CBSC_Help_Tutorial.html`.
5. **Fase 5 (Despliegue Clasp):** Autenticar con `npx @google/clasp login`, crear y desplegar las aplicaciones con `clasp push` y `clasp deploy`, y registrar las nuevas URLs en `CAJA_DE_HERRAMIENTAS_CBSC/CBSC_Hub_Config.js`.

---
*Colegio Británico Santa Cruz &middot; Departamento de Tecnología Educativa &middot; Ciclo 2026*

