# 🏛️ MANUAL DE ARQUITECTURA Y ESTÁNDARES DEL ECOSISTEMA CBSC 2026
## Guía Oficial de Identidad Visual, Coherencia Estructural e Interoperabilidad
### Colegio Británico Santa Cruz &middot; Santa Cruz de la Sierra, Bolivia

---

## 📍 Parámetros Institucionales y de Sede
* **Institución:** Colegio Británico Santa Cruz
* **Sede:** Santa Cruz de la Sierra, Bolivia (Departamento de Santa Cruz)
* **Zona Horaria IANA:** `America/La_Paz` (GMT-4 - Hora Oficial del Estado Plurinacional de Bolivia)
* **Ciclo Lectivo:** 2026
* **Dominio Institucional:** `@colegiobritanico.edu.bo` (alias secundario: `@britanico.edu.bo`)

---

## 🎨 1. Identidad Visual Institucional y Design Tokens

Todo el software desarrollado para el Colegio Británico Santa Cruz debe proyectar una identidad uniforme, académica, británica y moderna. Se prohíben colores arbitrarios no contemplados en la paleta oficial.

### Paleta Cromática Oficial (Design Tokens)

| Variable CSS | Color Hex | Uso Institucional |
|---|---|---|
| `--cbsc-navy` | `#0A2540` | Color institucional principal (Headers, botones primarios, títulos) |
| `--cbsc-navy-light` | `#16385C` | Gradientes de cabecera y estados hover |
| `--cbsc-navy-dark` | `#06182B` | Paneles de superadministrador y pie de página oscuro |
| `--cbsc-gold` | `#D4AF37` | Acento de excelencia, insignias de honor, bordes y botones destacados |
| `--cbsc-gold-hover` | `#B89726` | Hover para elementos dorados |
| `--cbsc-blue` | `#0070F3` | Enlaces interactivos, chips y tecnología |
| `--cbsc-bg` | `#F8FAFC` | Fondo general de páginas y aplicaciones |
| `--cbsc-card` | `#FFFFFF` | Superficies de tarjetas, modales y formularios |
| `--cbsc-border` | `#E2E8F0` | Bordes sutiles entre secciones |
| `--cbsc-text` | `#0F172A` | Tipografía de alta legibilidad |
| `--cbsc-muted` | `#64748B` | Subtítulos, metadatos y notas |

### Tipografía y Componentes
* **Familia Tipográfica:** `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`.
* **Iconografía:** FontAwesome 6 (CDN oficial).
* **Bordes y Sombras:**
  * Tarjetas: `border-radius: 12px` o `16px`.
  * Botones: `border-radius: 6px` o `8px`.
  * Sombras: Elevación suave (`box-shadow: 0 4px 6px -1px rgba(0,0,0,0.05)`).
* **Feedback al Usuario:** Se prohíbe el uso de `alert()` o `confirm()` nativos en producción; se deben emplear notificaciones flotantes (*Toasts*) temporizadas.

---

## 🏗️ 2. Líneas de Desarrollo Comunes y Nomenclatura Estandarizada

Para evitar que los proyectos se confundan con nombres genéricos (`Código.js`, `Index.html`), se establece la nomenclatura oficial de prefijos por módulo:

```
PROYECTO_CBSC/
├── appsscript.json            <-- Manifiesto (Zona horaria America/La_Paz)
├── .clasp.json                <-- Script ID vinculado
├── SUBIR_A_GOOGLE.bat         <-- Sincronización en 1 clic (clasp push)
├── DESCARGAR_DE_GOOGLE.bat    <-- Sincronización en 1 clic (clasp pull)
├── CBSC_[Modulo]_Codigo.js    <-- Backend con JSDoc y control de concurrencia
├── CBSC_[Modulo]_Index.html   <-- Layout de interfaz y vista HTML
├── CBSC_[Modulo]_Styles.html  <-- Estilos institucionales
├── CBSC_[Modulo]_Scripts.html <-- Controlador reactivo de cliente
└── README.md                  <-- Documentación y especificación técnica
```

### Reglas Obligatorias de Backend en Google Apps Script
1. **Zona Horaria Institucional Obligatoria:**
   En `appsscript.json` siempre debe figurar:
   ```json
   "timeZone": "America/La_Paz"
   ```
2. **Permisividad de Visor Embebido (Iframe):**
   Toda función `doGet()` debe incluir la cláusula para visor embebido sin error de *Clickjacking*:
   ```javascript
   function doGet(e) {
     return HtmlService.createTemplateFromFile("CBSC_Modulo_Index")
       .evaluate()
       .setTitle("CBSC — Nombre del Módulo")
       .addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no")
       .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
   }
   ```
3. **Estructura Estándar de Respuestas RPC:**
   Todas las funciones invocadas desde el cliente mediante `google.script.run` deben responder con un objeto JSON:
   ```javascript
   // Éxito:
   return { exito: true, mensaje: "Operación completada.", datos: resultado };

   // Error:
   return { exito: false, error: "Detalle comprensible del error." };
   ```

---

## 🔗 3. Conectividad e Interoperabilidad de Datos (Data Fabric)

El ecosistema CBSC no trabaja con silos de información desconectados. Se establece una jerarquía de bases de datos compartidas:

### A. La Fuente Única de Verdad (Single Source of Truth)
* **Padrón Central de Estudiantes:**
  * **Spreadsheet ID:** `TU_GOOGLE_ID_AQUI`
  * **GID Hoja 1:** `161399527`
  * **Uso:** Todas las aplicaciones (Asistencias, Trazabilidad, Convivencia ARS, Pase de Pasillo, Enfermería y Admisiones) deben basar sus listas en esta hoja.
  * **Campos Maestros:** `NOMBRE COMPLETO`, `CURSO`, `TURNO` (TM/TT), `ESTADO` (ACTIVO/RETIRADO).

### B. Hojas de Asistencias Centralizadas
* **Asistencia Secundaria TM:** `TU_GOOGLE_ID_AQUI`
* **Asistencia Secundaria TT:** `TU_GOOGLE_ID_AQUI`

### C. Repositorio Centralizador y Convivencia
* **Hoja Índice de Reprobación y Trazabilidad:** `TU_GOOGLE_ID_AQUI`
* **Pestaña `BD_CONVIVENCIA_HOLISTICA`:** Cruce directo de sociogramas con notas académicas.

---

## 👥 4. Matriz de Roles y Control de Acceso (RBAC)

El acceso a las 15 herramientas está gobernado por el módulo de usuarios alojado en `CAJA_DE_HERRAMIENTAS_CBSC` y `CONSOLA_SUPER_ADMIN_CBSC`.

| Rol | Sigla | Ámbito de Acción Principal |
|---|---|---|
| **Super Administrador** | `SUPER_ADMIN` | Acceso a todo el ecosistema, gestión de usuarios, auditoría y feature toggles |
| **Directorio y Coordinación** | `DIRECTIVO` | Trazabilidad, informes holísticos, dashboards directivos de asistencia |
| **Docente Primaria TM** | `DOCENTE_PRIMARIA_TM` | Asistencias primaria mañana, móvil, pases de pasillo |
| **Docente Primaria/Inicial TT** | `DOCENTE_PRIMARIA_TT` | Asistencias primaria/inicial tarde, móvil, pases de pasillo |
| **Docente Secundaria TM** | `DOCENTE_SECUNDARIA_TM` | Asistencias secundaria mañana, móvil, pases de pasillo |
| **Docente Secundaria TT** | `DOCENTE_SECUNDARIA_TT` | Asistencias secundaria tarde, móvil, pases de pasillo |
| **Gabinete Psicológico** | `GABINETE_PSICOLOGIA` | Sociogramas ARS, Convivencia escolar, diagnósticos con Gemini API |
| **Enfermería y Salud** | `ENFERMERIA` | Ficha clínica escolar, atenciones médicas y avisos a padres |
| **Seguridad y Portería** | `SEGURIDAD_PORTERIA` | Garita, control de visitas de terceros, gafetes y placas |
| **Secretaría Académica** | `SECRETARIA` | Padrón central de estudiantes, matrícula y reportes oficiales |
| **Admisiones** | `ADMISIONES` | Postulantes, agenda de entrevistas y fichas de evaluación |

---

## 🎛️ 5. Gobernanza y Feature Toggles (Modo Mantenimiento)

La consola de administración permite suspender temporalmente el acceso a cualquiera de las 15 herramientas sin desinstalar código ni alterar permisos de Google Drive:
* Al activar el toggle de mantenimiento, la tarjeta en el Hub cambia automáticamente al estado `⚠️ En Mantenimiento`.
* Los docentes que intenten ingresar verán el botón bloqueado con el aviso: *"Módulo en Pausa por Dirección"*.
* Los administradores conservan acceso para realizar pruebas y mantenimiento.
* Toda modificación genera un evento en la **Auditoría Continua (Audit Trail)** exportable a CSV.

---

## ⚡ 6. Arquitectura de Mitigación de Límites y Cuotas de Google Apps Script

Debido a que Google Apps Script tiene restricciones de infraestructura nativas, el ecosistema CBSC implementa una **arquitectura de resiliencia y alta eficiencia**:

### A. Mitigación del Límite de 9 KB de `PropertiesService` (`CBSC_Storage`)
* **Límite de Google:** Máximo 9,216 bytes por valor en `ScriptProperties`.
* **Solución CBSC:** La utilidad `CBSC_Storage` calcula los bytes en UTF-8 antes de cualquier escritura. Si una colección de logs, visitas o pases supera los **7,800 bytes**, aplica automáticamente un **Ring Buffer (recorte circular)** podando los registros más antiguos. Esto previene de forma 100% garantizada el error irrecuperable `Argument too large: value (limit 9216 bytes)`.

### B. Prevención de Condiciones de Carrera (`CBSC_Lock`)
* **Riesgo:** Múltiples docentes o garitas guardando información simultáneamente provocan escrituras destructivas (Lost Updates).
* **Solución CBSC:** Toda operación de mutación crítica se ejecuta dentro del wrapper:
  ```javascript
  CBSC_Lock.ejecutarConBloqueo(8000, function() {
    // Lectura, mutación y escritura atómica garantizada
  });
  ```
  Esto usa `LockService.getScriptLock()` y garantiza la liberación del bloqueo en el bloque `finally`.

### C. Aceleración L1 en RAM con `CacheService`
* **Riesgo:** `SpreadsheetApp.openById()` demora de 800ms a 2,500ms y consume cuota de lectura diaria.
* **Solución CBSC:** `CBSC_Bridge.obtenerNominaEstudiantes()` almacena el Padrón en la memoria RAM de Google (`CacheService`) con un TTL de 20 minutos (1,200 segundos). Si 100 docentes consultan la lista, 99 peticiones se resuelven en **menos de 5 milisegundos**.

### D. Smart Visibility Polling en el Frontend
* **Riesgo:** 50 pestañas abiertas haciendo polling periódico agotan el límite de 30 ejecuciones concurrentes de Apps Script.
* **Solución CBSC:** El frontend escucha el evento `document.visibilitychange`. Cuando el navegador está minimizado o la pestaña está en segundo plano (`document.hidden === true`), el temporizador se suspende de inmediato, reactivándose al instante cuando el usuario vuelve a enfocar la ventana.

---

## 5. Integración con Google Workspace for Education Admin

La Consola de Super Administrador (`CONSOLA_SUPER_ADMIN_CBSC`) incorpora administración directa del dominio escolar `@colegiobritanico.edu.bo`:

1. **Gestión de Cuentas Institucionales:**
   * Creación de cuentas con nombre, apellidos, correo institucional, contraseña temporal y asignación a Unidades Organizativas (OUs: `/Estudiantes`, `/Docentes`, `/Directivos`, `/Administrativos`).
   * Activación de la directiva `changePasswordAtNextLogin: true` para exigir el cambio de clave en el primer acceso.
   * Restablecimiento instantáneo de credenciales olvidadas para alumnos y profesores sin tener que ingresar a la consola externa de Google Admin.
   * Suspensión preventiva y reactivación de cuentas con un solo clic.

2. **Grupos de Distribución Institucionales:**
   * Creación y visualización de grupos de correo (ej. `docentes@tu-colegio.edu.bo`, `personal.34@tu-colegio.edu.bo`, `gabinete@tu-colegio.edu.bo`).
   * Consulta del conteo de miembros directos y copia rápida de correos al portapapeles.

3. **Sincronización Bidireccional con el Padrón Central de Estudiantes:**
   * Análisis comparativo en vivo entre la Hoja Maestra del Padrón Central (`TU_GOOGLE_ID_AQUI`) y las cuentas activas del dominio.
   * Métricas en tiempo real: Total de alumnos, alumnos con correo institucional y alumnos pendientes de provisión de cuenta.

4. **Arquitectura Dual-Mode (En vivo / Integrada Local):**
   * Si el administrador activa el servicio avanzado `AdminDirectory` en Google Cloud (`Admin SDK API`), las operaciones se ejecutan en tiempo real contra los servidores de Google.
   * Si la API aún no está autorizada, el sistema conmuta automáticamente al **Modo Integrado Local**, permitiendo probar y gestionar los usuarios sin interrupción ni caídas del sistema.

---

## 6. Motor Cognitivo Google Gemini IA y CBSC Copilot Chatbot

El ecosistema integra inteligencia artificial generativa oficial de Google:

1. **Google Gemini API REST:**
   * Conector configurable desde la Consola Super Admin:
     * **Modelos soportados:** `gemini-2.5-flash` (alta velocidad, recomendado), `gemini-2.5-pro` (análisis pedagógico profundo), `gemini-1.5-flash`.
     * **Control de Temperatura:** Regulable mediante slider (0.0 a 1.0, por defecto 0.3 para máxima precisión normativa).
     * **Inyección de Contexto Institucional:** Se inyecta automáticamente la ubicación (*Santa Cruz de la Sierra, Bolivia*), la hora local (`America/La_Paz` UTC-4), el ciclo lectivo activo y el estado en vivo del campus (pases de pasillo y visitas activas).

2. **CBSC Copilot — Chatbot Flotante Interconectado:**
   * Widget flotante presente en la esquina inferior derecha tanto en la **Consola de Super Administrador** como en la **Caja de Herramientas (Hub Central)**.
   * Permite a directivos y docentes consultar mediante lenguaje natural:
     * Estudiantes en circulación autorizada fuera del aula (Pase de Pasillo Digital).
     * Visitantes y proveedores dentro de las instalaciones escolares.
     * Integridad y estado de conexión del Padrón Central.
     * Orientación sobre el funcionamiento de las 15 herramientas escolares.
   * **Base de Conocimientos Local (Fallback Offline):** Si no se ha configurado una clave de Google AI Studio, el chatbot responde de forma inmediata empleando su motor local de conocimiento escolar sin emitir errores.

---

## 7. Gobernanza de Alertas y Tiempos de Sincronización

Todos los umbrales críticos del colegio son personalizables sin editar código:

| Parámetro | Valor Predeterminado | Impacto en el Ecosistema |
| :--- | :---: | :--- |
| **Tiempo Máximo de Pase de Pasillo** | 7 minutos | Dispara alerta visual/sonora y ticket de seguimiento si el alumno demora en regresar al aula. |
| **Tiempo Máximo Visitas en Portería** | 60 minutos | Advierte a seguridad y portería sobre visitantes externos con estancia prolongada. |
| **Umbral Inasistencias Consecutivas** | 3 días | Genera alerta preventiva temprana para el Gabinete Psicológico y Dirección. |
| **Intervalo de Polling en Vivo** | 35 segundos | Frecuencia de actualización en segundo plano balanceada para no exceder cuotas de ejecución de GAS. |
| **TTL de Caché RAM (`CacheService`)** | 1,200 segundos (20 min) | Mantiene el Padrón en memoria RAM para servir consultas en < 5ms sin sobrecargar Google Sheets. |
| **Notificaciones Automáticas por Email** | Activas | Envía correos preventivos inmediatos en inasistencias críticas y atenciones médicas graves en enfermería. |

