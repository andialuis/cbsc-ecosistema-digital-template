# Arquitectura de Software del Ecosistema Digital CBSC 2026
### Colegio Británico Santa Cruz · Santa Cruz de la Sierra, Bolivia

---

## 🏛️ 1. Visión General de la Arquitectura

El Ecosistema Digital CBSC adopta una **Arquitectura Modular Federada** basada en Google Cloud y Google Workspace (Google Apps Script Runtime V8, Google Sheets API, Google Drive API, Google Classroom API).

En lugar de un monolito gigante en Apps Script (que colisionaría con los límites de 50 MB de cuota y tiempos máximos de ejecución de 6 minutos de Google), el ecosistema está desacoplado en:
1. **Un Hub Central Orquestador** (`CAJA_DE_HERRAMIENTAS_CBSC`): Provee autenticación unificada, selector de perfiles, menú interactivo y contenedor para navegación en iframes o ventanas independientes.
2. **Módulos Satélites Especializados (22 aplicaciones web)**: Cada uno resuelve un dominio de negocio específico (Asistencias por turno/nivel, Portería, Enfermería, Faltas, Documentos ISO, Classroom Analytics, Circulares, Admisiones, Trazabilidad Holística).
3. **Capa Transversal de Componentes Compartidos (`_SHARED`)**: Garantiza identidad visual, asistente de IA institucional, telemetría, saneamiento canónico de datos y utilidades comunes sin duplicar código.
4. **Padrón Central de Estudiantes (SSOT - Single Source of Truth)**: Base de datos centralizada en Google Sheets con réplicas y cachés en memoria.
5. **Infraestructura de Almacenamiento en Google Drive (8 Ramas Maestras)**: Árbol corporativo estandarizado (`01 - PADRON Y MATRICULA` hasta `08 - DOCUMENTACION INSTITUCIONAL Y NORMATIVA`) administrado desde la Consola Super Admin para auditoría y archivo digital perenne.

---

## 📊 2. Diagrama de Capas del Sistema

```mermaid
flowchart TB
    subgraph UI["Capa 1: Presentación & UX (Frontend Client-Side)"]
        H["Hub Maestro CBSC"]
        V1["Vistas de Asistencia Móvil"]
        V2["Kardex Clínico Enfermería"]
        V3["Bitácora de Portería"]
        V4["Expedientes Disciplinarios"]
        V5["Dashboard de Classroom"]
    end

    subgraph SharedLayer["Capa 2: Componentes Transversales (_SHARED)"]
        DT["CBSC Design Tokens 2026<br/>(CSS Variables, Responsive, Print)"]
        HM["CBSC Head Meta<br/>(SEO, Open Graph, PWA, SVG Favicon)"]
        CU["CBSC Copilot Universal v2.0<br/>(Asistente IA Contextual)"]
        AL["CBSC App Launcher<br/>(Waffle 3x3 Inter-Apps)"]
        AM["CBSC Account Modal<br/>(Selector RBAC)"]
    end

    subgraph Backend["Capa 3: Aplicación & Servicios (Google Apps Script V8)"]
        doGet["doGet(e)<br/>(Routing, Template Evaluation, Sandbox Bridge)"]
        SR["google.script.run<br/>(Llamadas RPC Asíncronas)"]
        Auth["Control RBAC & Sesión Google Workspace"]
        Lock["LockService<br/>(Manejo de Concurrencia)"]
        Cache["CacheService<br/>(Optimización de Lecturas)"]
    end

    subgraph Data["Capa 4: Datos & APIs de Google Workspace"]
        Padron["Padrón Central de Estudiantes<br/>(Google Sheets SSOT)"]
        Drive["Google Drive API<br/>(Almacenamiento de Documentos ISO & Certificados)"]
        Classroom["Google Classroom API<br/>(Aulas, Tareas, Calificaciones)"]
        Gmail["GmailApp<br/>(Triggers Diarios de Notificación)"]
    end

    UI --> SharedLayer
    SharedLayer --> Backend
    Backend --> Data
```

---

## 🔄 3. Mecanismos de Comunicación Inter-Aplicaciones

### 3.1 Embebido en Iframe Seguro y Modo Standalone
Las aplicaciones web de Apps Script están configuradas con:
```javascript
return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle(titulo)
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover');
```
Esto permite que el Hub Central embeba los módulos satélites dentro de su iframe principal sin bloqueos de seguridad de navegador, mientras que cada aplicación también puede abrirse directamente en su propia pestaña (`_blank`).

### 3.2 Deep Linking y Transferencia de Contexto
El flujo entre aplicaciones se realiza mediante parámetros de consulta estandarizados:
- `?page=...`: Identificador de la vista o módulo interno (`registro`, `expedientes`, `reportes`, `radar`).
- `?tab=...`: Subpestaña activa dentro de la vista (`pendientes`, `historial`, `convocatorias`).
- `?estudiante=...`: Nombre o ID del estudiante para auto-completar formularios.
- `?curso=...`: Nivel y paralelo (`Primaria_5A`, `Secundaria_2B`).
- `?motivo=...`: Motivo de derivación inter-módulos (`medico`, `disciplinario`, `retiro`).

### 3.3 El Desafío del Sandbox de Google y su Solución Canónica
Cuando una aplicación Apps Script se ejecuta dentro de un iframe, el navegador ve la URL `https://n-xxx.googleusercontent.com/userCodeAppPanel`, por lo que `window.location.search` no contiene los parámetros pasados al Hub.
**Patrón de Solución CBSC:** El backend `doGet(e)` evalúa los parámetros del objeto `e.parameter` e inyecta las variables en la plantilla HTML:
```html
<script>
  window.APP_PARAM_ESTUDIANTE = "<?= paramEstudiante ?>";
  window.APP_PARAM_CURSO = "<?= paramCurso ?>";
  window.APP_PARAM_TAB = "<?= paramTab ?>";
</script>
```

---

## ⚡ 4. Rendimiento, Caché y Gestión de Cuotas de Google

| Recurso / Límite de Google | Restricción Oficial | Estrategia de Mitigación CBSC |
|---|---|---|
| **Tiempo de Ejecución** | Máximo 6 minutos por ejecución | Lecturas por lotes (`getValues()`), procesamiento en memoria y paginación en clientes. |
| **Cuota de Lectura/Escritura Sheets** | 300 solicitudes por minuto por proyecto | Caché local con `CacheService.getScriptCache()` (TTL 600 segundos para padrones y tablas estáticas). |
| **Concurrencia en Escritura** | Riesgo de sobreescritura de celdas | Bloqueo transaccional con `LockService.getScriptLock().waitLock(10000)`. |
| **Cuota de Emails Diarios** | 1,500 correos/día (Google Workspace for Education) | Verificación de cuota con `GmailApp.getRemainingDailyQuota() < 10` y consolidación de reportes a directivos. |
| **Tamaño de Proyectos** | 50 MB por proyecto de Apps Script | Monorepo modular: 20 proyectos pequeños e independientes sincronizados con `_SHARED`. |

---

## 🔐 5. Modelo de Gobernanza y RBAC (Role-Based Access Control)

La matriz de seguridad define 8 roles formales:
1. `SUPER_ADMIN`: Control total, gestión de usuarios, auditoría global y switches de mantenimiento.
2. `DIRECTIVOS`: Acceso a reportes holísticos, aprobación documental ISO y circulares oficiales.
3. `COORDINADORES`: Supervisión académica y asistencia por ciclo o turno.
4. `DOCENTES`: Marcación de asistencia de aula, registro de faltas, pases de pasillo y entregas documentales.
5. `ENFERMERIA`: Kardex de salud, atención médica escolar y derivaciones a portería.
6. `SEGURIDAD_PORTERIA`: Control perimetral, retiros autorizados y bitácora de visitantes.
7. `PSICOLOGIA`: Seguimiento convivencial confidencial y planes de apoyo emocional.
8. `SECRETARIA`: Emisión de certificados, inscripciones y legalizaciones.

---

## 📅 6. Arquitectura Multi-Gestión (2027+) y Manifiesto Compartido en Drive

Debido a que en Google Apps Script `PropertiesService.getScriptProperties()` está aislado por proyecto, el ecosistema utiliza un **manifiesto JSON compartido en Google Drive** (`CBSC_ECOSISTEMA_MANIFIESTO.json`) administrado desde [`_SHARED/CBSC_Utils.js`](_SHARED/CBSC_Utils.js) y [`CONSOLA_SUPER_ADMIN_CBSC/CBSC_Apertura_Gestion.js`](CONSOLA_SUPER_ADMIN_CBSC/CBSC_Apertura_Gestion.js):

1. **Propagación cross-project:** `CBSC_EstablecerGestionActiva(anio, fechaInicio)` y `CBSC_RegistrarIDRecurso(clave, id)` persisten los cambios en `CBSC_ECOSISTEMA_MANIFIESTO.json` y limpian `ScriptCache`, permitiendo que las 22 apps lean automáticamente la gestión activa (`2027` por defecto) y los IDs actualizados.
2. **Resolución unificada de recursos:** `CBSC_ResolverIDRecurso` prioriza: `ScriptCache` → override local en `ScriptProperties` → manifiesto compartido en Drive (`overrides` y `gestiones[anio]`) → mapa local `MAPA_GESTION_<anio>` → catálogo canónico (18 claves incluyendo `PADRON_CENTRAL`, 4 `CENTRALIZADOR_*`, `MASTER_ASISTENCIAS`, `CLASSROOM_MASTER` y bases satélite).
3. **Apertura idempotente por fases:** `adminIniciarAperturaNuevaGestion({ anioDestino, fase, fechaInicio, activarInmediatamente })` ejecuta por fases (`ESTRUCTURA_BASE`, `INICIAL`, `PRIMARIA_TM`, `PRIMARIA_TT`, `SECUNDARIA_TM`, `SECUNDARIA_TT`) con reutilización de carpetas/archivos existentes y guardia de tiempo de 240 s para evitar el límite de 6 minutos de Apps Script.
4. **Verificación automatizada:** `node scripts/test_multi_year.js` valida en `vm` de Node.js la propagación cross-project, los filtros estrictos de fechas/aulas, el parseo de fechas cortas y la idempotencia de apertura.
