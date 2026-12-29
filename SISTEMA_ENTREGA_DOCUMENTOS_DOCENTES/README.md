# 📂 Sistema de Gestión y Entrega Documental Docente ISO 9001 — CBSC 2026

**Colegio Británico Santa Cruz — Santa Cruz de la Sierra, Bolivia**  
**Normas de Referencia:** ISO 9001:2015 (Cláusula 7.5 Información Documentada) | ISO 15489-1:2016 (Records Management)  
**Zona Horaria:** `America/La_Paz` (UTC-4) | **Ciclo Escolar:** Gestión 2026  

---

## 1. Propósito y Alcance

Este sistema gestiona el ciclo de vida completo de recepción, auditoría, archivo físico/digital y aprobación formal de todos los instrumentos pedagógicos, curriculares y administrativos del Colegio Británico Santa Cruz:
- Planes de Desarrollo Curricular (**PDC**) con adaptaciones metodológicas **DUA**.
- Planes de Bloque (**PDB**).
- Registros Pedagógicos y Cuadernos de Notas Trimestrales (**REG**).
- Baterías de Exámenes y Rúbricas Sumativas (**EXA**).
- Informes de Evaluación Diagnóstica Inicial (**DIA**).
- Informes Psicopedagógicos, Actas de Entrevista y Casos NEE (**INF** / **ACT**).
- **Verificación Física de Carpetas Pedagógicas** con la Matriz Oficial Institucional de **13 Indicadores**.

---

## 2. Parámetros de Despliegue en Google Apps Script

- **Script ID:** `TU_GOOGLE_ID_AQUI`
- **Deployment ID Canónico:** `TU_DEPLOYMENT_ID_AQUI`
- **Versión Activa:** `@37`
- **Modo de Ejecución:** WebApp ejecutada como el usuario que accede (`access: ANYONE`, `executeAs: USER_ACCESSING`).
- **X-Frame-Options:** `ALLOWALL` (compatible con incrustación en el Hub Central *Caja de Herramientas CBSC*).

---

## 3. Arquitectura de Datos y Hojas de Cálculo

- **Hoja Maestra:** `CBSC_ENTREGA_DOCUMENTOS_2026`
- **Pestaña Principal:** `DOCUMENTOS_ENTREGAS`
  - Columnas: `ID_ENTREGA`, `CODIGO_ISO`, `FECHA_ENTREGA`, `NIVEL`, `TIPO_DOCUMENTO`, `TITULO`, `TRIMESTRE`, `MATERIA`, `CURSO`, `DOCENTE_NOMBRE`, `DOCENTE_EMAIL`, `ARCHIVO_URL`, `ARCHIVO_NOMBRE`, `VERSION`, `ESTADO`, `FECHA_LIMITE`, `CUMPLIMIENTO`, `REVISOR_EMAIL`, `FECHA_REVISION`, `FEEDBACK_OBSERVACION`, `HASH_ACUSE`, `ACTIVO`, `MODALIDAD`.
- **Pestaña de Revisiones Físicas:** `_REVISION_FISICA_CARPETAS`
  - Almacena las evaluaciones in situ de carpetas pedagógicas según la matriz oficial institucional de 13 indicadores.
- **Pestaña de Convocatorias:** `CONVOCATORIAS_PROGRAMADAS`
  - Define las convocatorias directivas con alertas programadas (`alertaDias`).
- **Pestaña de Auditoría:** `AUDITORIA_LOG`
- **Padrón Central Relacionado:** `TU_GOOGLE_ID_AQUI`

---

## 4. Matriz Oficial de Verificación Física de Carpetas Pedagógicas (13 Indicadores)

El módulo de auditoría curricular in situ evalúa el archivador físico de cada docente a través de tres dimensiones estandarizadas:

### Dimensión 1: Organización Pedagógica General (7 Criterios)
1. **Registro Docente:** Datos personales, carátula institucional y carga horaria.
2. **Calendario Escolar:** Cronograma institucional oficial CBSC 2026.
3. **Horario de Clases:** Horario pedagógico por materias y cursos.
4. **Documentación Interna:** Circulares normativas y comunicaciones de Dirección.
5. **Filiación de Estudiantes:** Nóminas oficiales y fichas de filiación del curso.
6. **Registro de Notas:** Cuaderno pedagógico estructurado con dimensiones formativas.
7. **Evaluación Diagnóstica:** Informes e instrumentos de diagnóstico inicial.

### Dimensión 2: Seguimiento a Dificultades Cognitivas (3 Criterios)
8. **Carátula del Estudiante:** Carátula con fotografía y datos personales del estudiante con dificultad.
9. **Carta de Derivación e Informes:** Informes psicopedagógicos integrales y derivaciones autorizadas.
10. **Comunicación a Padres de Familia:** Actas de citación suscritas y exámenes de recuperación firmados.

### Dimensión 3: Seguimiento a Dificultades Conductuales (3 Criterios)
11. **Carátula del Estudiante:** Carátula con fotografía y datos personales del caso disciplinario.
12. **Derivación a Dirección de Disciplina:** Protocolo de derivación formal con medidas formativas.
13. **Comunicación a Padres de Familia:** Registro de notas en agenda escolar y actas suscritas.

---

## 5. Control de Acceso y RBAC Estricto (ISO 9001:2015 Cláusula 7.5)

El sistema implementa separación estricta de privilegios:

1. **Bitácora Institucional de Carpetas Pedagógicas Físicas:**
   - **Exclusiva para:** Administradores, Directores Académicos y Secretaría (`esAdminDirectorSecretaria_`).
   - Muestra el historial completo de todos los docentes del colegio, buscador por nombre/email y filtros por trimestre (`1T`, `2T`, `3T`).
   - **Protección a nivel Servidor:** Si un docente regular ejecuta `obtenerRevisionesCarpetasFisicas()`, el backend devuelve `revisiones: []`, garantizando confidencialidad absoluta sobre los expedientes de sus colegas.

2. **Formulario de Registro de Dictamen Físico:**
   - **Exclusivo para:** Administradores, Directores y Secretaría.
   - Permite calificar los 13 indicadores, asignar ubicación en archivo físico (estante/casillero), fijar plazos de subsanación y emitir notificación por correo con hash SHA-256.

3. **Vista Docente (Maestros):**
   - Acceso habilitado a la pestaña para consultar el dictamen de su archivador, desglose de sus 13 indicadores y estado de subsanación por trimestre (`1er Trimestre`, `2do Trimestre`, `3er Trimestre`).

---

## 6. Panel de Estadísticas Segmentadas por Rol

El módulo de estadísticas (`#box-estadisticas-carpeta-fisica`) se adapta dinámicamente según la identidad del usuario activo:

### A. Vista de Administrador, Director o Secretaría (Estadísticas Consolidadas de Todos)
- **Carpetas Evaluadas:** Total de expedientes registrados y conteo de docentes únicos evaluados.
- **Carpetas Aprobadas (100%):** Conteo y porcentaje de cumplimiento institucional.
- **Carpetas Observadas:** Total de carpetas con requerimiento de subsanación.
- **Cumplimiento Promedio Global:** Porcentaje promedio de cumplimiento y media de indicadores aprobados sobre 13.
- **Cumplimiento por Dimensión Oficial:** Barras de progreso con el promedio de cumplimiento institucional en Organización Pedagógica (7), Dificultades Cognitivas (3) y Dificultades Conductuales (3).
- **Desglose por Nivel Educativo:** Métricas de volumen y porcentaje para Inicial, Primaria y Secundaria.

### B. Vista de Maestro / Docente Regular (Estadística Individual)
- **Estado Oficial de su Carpeta:** Badge con dictamen (`APROBADA COMPLETA`, `OBSERVADA`, `EN PROCESO`, `PENDIENTE`).
- **Indicadores Cumplidos:** Conteo individual (ej. `13 / 13 — 100%`).
- **Desglose en las 3 Dimensiones:** Avance individual en Pedagógica (X/7), Cognitiva (X/3) y Conductual (X/3).
- **Ubicación en Archivo:** Ubicación en Secretaría (estante/casillero) y fecha límite para subsanar si estuviera observada.
- **Alertas de Retroalimentación:** Visualización destacada de orientaciones y observaciones emitidas por secretaría.
- **Sincronización Trimestral:** Al alternar entre trimestres en las tarjetas de historial, las estadísticas se recalculan en tiempo real para el trimestre seleccionado.

---

## 7. Garantía de Integridad y No Repudio (ISO 15489-1)

1. **Codificación Inalterable:**
   Formato: `CBSC-GD-[NIVEL]-[TIPO]-2026-NNNN` (ej. `CBSC-GD-SEC-PDC-2026-0042`).
2. **Hash Criptográfico SHA-256:**
   Se calcula sobre `[CODIGO_ISO]|[DOCENTE_EMAIL]|[TIMESTAMP_SCZ]` generando un comprobante digital único entregado al docente.
3. **Bloqueo Atómico:**
   Implementado con `LockService.getScriptLock()` (15 a 20 segundos) para evitar condiciones de carrera en registros y evaluaciones.
4. **Protección Anti-Suplantación (SEC-003):**
   El backend fuerza el email institucional desde `Session.getActiveUser().getEmail()`, validando contra el Padrón Central.

---

## 8. Notificaciones Automáticas y Triggers

- **Notificaciones de Convocatorias Documentales:** `enviarNotificacionesVencimiento()`
  - Trigger diario a las 07:00 AM SCZ para alertar a los docentes con entregas pendientes o próximas a vencer (3 días, 1 día, hoy o vencidas).
- **Notificaciones de Dictamen de Carpeta Física:**
  - Envío automático de correo con el desglose formal de los 13 indicadores y constancia digital al momento de registrar o actualizar la evaluación in situ en secretaría.
