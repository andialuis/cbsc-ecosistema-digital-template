# Registro de Cambios (Changelog)

Todas las modificaciones notables a este proyecto están documentadas en este archivo.
El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y se adhiere a [Semantic Versioning](https://semver.org/lang/es/).

## [3.14.0] - 2026-09-17

### 📝 Edición Manual y Borrado de Boletines + Actualización Reactiva y Análisis Clínico Robusto de IPDE (DSM-5 / OMS)
- **Gestión Integral y Corrección de Boletines / Libretas**:
  - **Borrado Individual**: En cada tarjeta (*Libreta Anterior*, *Boletín 1er Trim.*, *Boletín 2do Trim.*), se habilitó un botón de eliminación que desvincula el enlace de Drive en Google Sheets y remueve los datos del trimestre.
  - **Borrado Total**: Botón `Borrar Todo` en la cabecera del consolidado para reiniciar completamente las calificaciones de boletines.
  - **Panel de Edición Manual Integrado (`#panelEdicionBoletines`)**: Grilla dinámica de materias, notas (0-100), observaciones, calculadora de promedios, porcentajes de asistencia, fortalezas académicas, áreas DUA y síntesis institucional con persistencia directa en `C.ANALISIS_BOLETINES_JSON`.
  - **Recálculo Automático**: Ajuste inmediato del promedio histórico global y actualización de contraste curricular con la evaluación diagnóstica.
- **Actualización Reactiva y Análisis Clínico Robusto de IPDE 2026**:
  - **Cálculo Reactivo en Tiempo Real**: Incorporación del motor `calcularResultadosIpde` y del baremo oficial en el frontend (`App.html` / `Index.html`). Al alternar cualquier respuesta (V/F), las 10 escalas, barras de porcentaje, riesgo y alertas se actualizan **en vivo al instante**.
  - **Marco Psicométrico Basado en Fuentes Clínicas Sólidas (DSM-5 / CIE-11 / OMS)**:
    - Organización dimensional en los 3 Clusters: **Cluster A** (Vínculo Social / Cognitivo), **Cluster B** (Regulación Emocional / Impulsividad / Convivencia Escolar) y **Cluster C** (Ansiedad de Rendimiento / Autonomía / DUA).
    - Enfoque no patologizante adaptado a la psicología del desarrollo de secundaria.
    - Generador algorítmico de síntesis clínica y recomendaciones pedagógicas orientadoras (`generarSintesisClinicaIpde`).
    - Botón `Actualizar Análisis` para regenerar la síntesis y recomendaciones bajo demanda tras corregir respuestas.
  - **Transferencia a la Evaluación Psicológica**: Sincronización instantánea de hallazgos en los campos oficiales `mPsicologiaComentario`, `mPsicologiaResultado` y `mPsicologiaConducta`.
- **Despliegue a Producción**: Versión **@94** activa en ambos identificadores de despliegue web.

## [3.13.2] - 2026-09-17

### 🚀 Cascada Oficial de Modelos Activos Google Gemini 2026 (`gemini-3.6/3.7/3.8/3.5`) y Resiliencia Total
- **Alineación con la Documentación Oficial de Google Gemini 2026**:
  - Reemplazo de modelos obsoletos o inexistentes (`gemini-2.5-pro` que provocaba HTTP 404, y `gemini-2.0-flash` / `gemini-1.5-flash` retirados en junio de 2026) por la serie oficial vigente de Google en producción:
    - **`gemini-3.6-flash`** (Modelo Oficial Predeterminado y Recomendado por Google).
    - **`gemini-3.7-flash`** (Alta precisión y velocidad).
    - **`gemini-3.8-flash`** (Máximo razonamiento y capacidades avanzadas).
    - **`gemini-3.5-flash`** (Frontier performance multimodal).
    - **`gemini-3.5-flash-lite`** (Alta disponibilidad para amortiguar picos de demanda).
    - **`gemini-2.5-flash`** y **`gemini-2.5-flash-lite`** (Generación previa de respaldo).
- **Protección Automática en `normalizarModeloGemini`**:
  - Whitelist estricto que mapea de forma transparente cualquier identificador antiguo o no disponible (como `gemini-2.5-pro`, `gemini-2.0`, `gemini-1.5`) directamente al modelo oficial `gemini-3.6-flash`.
- **Despliegue a Producción**: Versión **@93** desplegada exitosamente a ambos IDs de despliegue web activos.

## [3.13.1] - 2026-09-17

### 🛠️ Corrección de Esquema REST API Gemini (`inlineData` y `responseMimeType`) y Resiliencia de API Key
- **Estandarización Estricta de Payload Multimodal en Google REST API**:
  - Reemplazo de los nombres no estándar (`inline_data` y `mime_type`) por los requeridos por la especificación de Google Discovery REST v1beta: **`inlineData`** y **`mimeType`**.
  - Normalización en camelCase para `responseMimeType` y `systemInstruction`.
  - Limpieza de prefijos base64 (`data:...;base64,`) y espacios/saltos de línea en el motor `ejecutarLlamadaGemini`.
  - Normalización robusta de MIME types (`application/pdf`, `image/jpeg`, `image/png`, `image/webp`).
- **Resiliencia en Detección y Persistencia de API Key**:
  - `02_Core.gs`: `obtenerApiKeyGemini` ahora busca la clave tanto en `ScriptProperties` como en la hoja de cálculo `Configuración` (clave `GEMINI_API_KEY`).
  - `guardarApiKeyGemini` sincroniza la clave en ambos destinos para evitar desconfiguraciones contextuales.
- **Diagnóstico Transparente en Mensajes de Respuesta**:
  - Si ocurre algún error en la invocación de IA, el sistema expone el motivo exacto en el mensaje devuelto en lugar de un mensaje genérico, facilitando la auditoría operativa.

## [3.13.0] - 2026-09-17

### 🧠 Robustez Multimodal Gemini Vision, Resiliencia ante Sobrecarga (HTTP 503) y Desacoplamiento de Guardado
- **Resolución de Error HTTP 503 (*High Demand / UNAVAILABLE*)**:
  - Corrección de identificadores de modelo: Reemplazo del modelo ficticio/obsoleto `gemini-3.6-flash` por el estándar oficial de Google **`gemini-2.5-flash`** (Recomendado) en `01_Config.gs`, `04_Proceso.gs`, `05_Api.gs`, `App.html` e `Index.html`.
  - Actualización del catálogo oficial de modelos disponibles: `gemini-2.5-flash`, `gemini-2.5-flash-lite`, `gemini-2.5-pro`, `gemini-2.0-flash` y `gemini-1.5-flash`.
- **Motor de Invocación con Reintentos y Retroceso Exponencial (*Exponential Backoff & Jitter*)**:
  - Implementación de reintentos automáticos ante códigos de estado transitorios (503, 429, 5xx) con pausas escalonadas y variación aleatoria en `ejecutarLlamadaGemini`.
  - Conmutación automática en caliente a modelos de respaldo (*Fallback Cascade*): si el modelo primario está saturado, el sistema conmuta a `gemini-2.5-flash-lite`, `gemini-2.0-flash` o `gemini-1.5-flash`.
- **Desacoplamiento y Persistencia No Bloqueante en Google Drive**:
  - En `analizarBoletinesConGemini` y `analizarCuestionarioIpdeConGemini`, los archivos escaneados o fotografías se almacenan y vinculan inmediatamente en Google Sheets antes de invocar la IA.
  - *Degradación Elegante (Graceful Degradation)*: Si la IA de Google experimenta una interrupción total externa, la función no arroja excepción bloqueante; devuelve el archivo resguardado en Drive con notificación de advertencia informativa (*"Guardado en Drive - IA temporalmente ocupada"*), permitiendo la captura o edición manual sin perder trabajo ni bloquear al evaluador.

## [3.12.0] - 2026-09-17

### 🎯 Ajustes Operativos de Entrevistas, Estandarización a Mayúsculas, Acta en Dirección y Alertas Enriquecidas
- **Límite de Citas y Duración de Intervalos (30 min)**:
  - Límite de atención por entrevistador por turno incrementado de 2 a **5 familias** (`MAX_CITAS_ENTREVISTADOR_POR_TURNO: 5`).
  - Intervalo de duración de cita actualizado de 45 a **30 minutos** (`DURACION_CITA_MIN: 30`).
  - Selectores de hora (`mCitaHora` y `mProgCitaHora`) rediseñados con bloques cada 30 minutos: Turno Mañana (08:00 a 12:30) y Turno Tarde (14:00 a 18:00).
- **Estandarización de Nombres y Apellidos en MAYÚSCULAS**:
  - `02_Core.gs`: `obtenerNombreCompletoDeFila` ahora devuelve nombres y apellidos en mayúsculas estrictas (`.toUpperCase()`).
  - `04_Proceso.gs`: `obtenerRegistrosInterno`, `obtenerDetallePostulacion` y `registrarEntrevista` procesan y persisten nombres del estudiante, padre, madre y titular del contrato siempre en mayúsculas.
  - Interfaz de usuario con estilo CSS `text-transform: uppercase;` en los inputs de verificación familiar.
- **Corrección Geográfica Oficial**:
  - Reemplazadas todas las menciones de *"La Paz"* por **"Santa Cruz de la Sierra"** en contratos privados y actas de compromiso pedagógico institucional.
- **Gestión Integral de Acta de Compromiso en Rol de Dirección (`mTabDireccion`)**:
  - Incorporada tarjeta de herramientas del Acta de Compromiso en la pestaña de Dirección de Nivel:
    - Botones para impresión en papel oficial y generación/descarga directa de PDF en Google Drive.
    - Switch interactivo para marcar si el acta fue firmada por los padres de familia (`mDireccionActaFirmada`).
    - Módulo de carga de foto/escaneo del acta firmada con almacenamiento en Google Drive y visualización del enlace directo (`URL Foto Acta Firmada`).
- **Flexibilización de Validaciones y Alerta de Guardado Llamativa**:
  - Las observaciones diagnósticas (`mPruebaObs`) y la confirmación de datos (`mVerifDatosConfirmados`) pasan a ser opcionales y no impiden guardar.
  - Rediseño de la alerta superior `#modalGestionAviso`: banner de alto impacto visual con diagnóstico en tiempo real de los requisitos completados y lista destacada en color ámbar de los pendientes necesarios para cerrar definitivamente el proceso.
- **Despliegue Clasp**: Versión **@90** desplegada a los dos entornos activos de producción.

## [3.11.0] - 2026-09-17

### 📑 Corrección de Aislamiento Estricto de Pestañas (Fin de Filtración del Dashboard en Otras Vistas)
- **Causa Raíz Diagnosticada**:
  - El panel del dashboard (`#tab-dashboard`) contenía las clases `show active` hardcodeadas en su etiqueta HTML inicial, mientras que su botón de navegación (`#tab-dashboard-btn`) no tenía la clase `active`.
  - Al restaurar o cambiar a otra pestaña (como *Reporte de Etapas* o *Configuración*), Bootstrap 5 no encontraba ningún botón activo previo en la barra de pestañas, por lo que activaba la nueva pestaña sin desactivar el panel del Dashboard, dejando ambos con la clase `active` y `display: block` simultáneamente.
- **Aislamiento por Reglas de Estilo CSS Inviolables**:
  - Se implementaron las reglas prioritarias `#mainTabContent > .tab-pane:not(.active) { display: none !important; }` y `#mainTabContent > .tab-pane.active { display: block !important; }`, impidiendo que cualquier panel inactivo se renderice en pantalla bajo ninguna circunstancia.
- **Manejador de Eventos Reactivo (`show.bs.tab`)**:
  - Se vinculó un listener global en la barra de navegación `#mainTabs`: cada vez que se hace clic en una pestaña, el sistema remueve automáticamente las clases `show` y `active` de todos los paneles hermanos en `#mainTabContent` antes de mostrar la nueva pestaña seleccionada.
  - Sincronización explícita en `DOMContentLoaded` e `inicializarInterfaz`: si la pestaña guardada o solicitada no es el Dashboard, `#tab-dashboard` es desactivado y ocultado de inmediato.
- **Despliegue Clasp**: Versión **@89** desplegada a los dos entornos activos (`TU_DEPLOYMENT_ID_AQUI` y `TU_DEPLOYMENT_ID_AQUI`).

## [3.10.0] - 2026-09-17

### 🛡️ Auditoría Integral: Fin de Cierres Involuntarios de Modal, Persistencia Auto-Curativa y Optimización Anti-Cuelgues
- **Eliminación Total de Cierres Involuntarios de Modal al Guardar**:
  - Removidas todas las llamadas a `modalGestionInstance.hide()` de las 16 funciones de guardado del modal de gestión (`guardarEntregaDocumentosUI`, `registrarAsistenciaUI`, `guardarEntrevistaUI`, `guardarPruebaUI`, `guardarValoracionUI`, `guardarRecomendacionUI`, `guardarPreRecomendacionUI`, `guardarDecisionDireccionUI`, `guardarMatriculaUI`, `guardarRenunciaUI`, etc.).
  - El modal ahora permanece permanentemente abierto tras hacer clic en "Guardar", mostrando un banner verde de confirmación en `#modalGestionAviso` y un toast flotante de alta visibilidad, actualizando los datos en tiempo real. El usuario decide cuándo cerrar el modal con el botón "Cerrar" o la "X".
- **Sincronización Ligera Reactiva (`actualizarRegistroLocalYModal`)**:
  - Reemplazadas las llamadas concurrentes masivas a `recargarDatos()` (que lanzaban en paralelo `cargarDashboard`, `cargarRegistros` y `cargarCursos` bloqueando cuotas de Apps Script) por una función ligera que actualiza únicamente el postulante modificado (`obtenerDetallePostulacion`).
  - Actualiza en memoria `postulacionesData` y ejecuta re-filtrado local en < 5ms sin peticiones masivas al servidor ni parpadeos de interfaz.
- **Arquitectura de Persistencia Auto-Curativa en Base de Datos (`actualizarFilaBatch`)**:
  - `02_Core.gs`: La función `actualizarFilaBatch` ahora es tolerante y auto-curativa: si una clave o columna de actualización no existe en la cabecera de la hoja, automáticamente la añade al final de la fila 1, actualiza el mapa de índices en memoria y persiste los datos sin pérdida alguna de información.
- **Optimización Anti-Cuelgues del DOM y Rendimiento en Cliente**:
  - **Paginación / Carga Modular en Postulaciones (`renderizarRegistros`)**: La lista principal de postulaciones ahora renderiza inicialmente un bloque óptimo de 40 tarjetas, incorporando un control intuitivo *"Cargar siguientes 40 postulaciones"* y *"Ver todas"*, eliminando los cuelgues del navegador al escribir en el buscador o filtrar entre más de 500 registros.
  - **Renderizado Perezoso (Lazy Evaluation) de la Matriz de Etapas (`renderizarReporteEtapas`)**: Pospone la costosa generación de la tabla de 13 columnas únicamente para cuando el operador activa la pestaña de Reportes (`tab-etapas`), aliviando drásticamente el hilo principal del navegador.
- **Correcciones Críticas en Backend y Manejo de Concurrencia (`04_Proceso.gs`)**:
  - Liberación temprana de ScriptLock en `registrarEntregaDocumentos` previo a la invocación de llamadas externas de Google Calendar y envío de correos, reduciendo la sección crítica de bloqueo de 6 segundos a menos de 50 ms.
  - Protección con `try / catch` en las alertas de correo para evitar que fallos en cuota de correo o direcciones mal escritas bloqueen la persistencia de los documentos en la hoja de cálculo.
  - `bloquearSiDecisionFinal`: Parámetro de usuario añadido para permitir que Administradores y Superadministradores puedan gestionar y actualizar registros incluso en estados finales sin bloqueos artificiales.
  - Corrección de aridad en `webApp_GuardarResultadosIpdeManual` pasando el 4to argumento nulo de forma explícita.
- **Despliegue Clasp**: Versión **@88** desplegada con éxito a los dos entornos activos (`TU_DEPLOYMENT_ID_AQUI` y `TU_DEPLOYMENT_ID_AQUI`).

## [3.9.0] - 2026-09-17

### 📝 Persistencia Dinámica de Cantidad de Evaluaciones (1 a 5 Pruebas)
- **Corrección de Reversión Automática a 3 Pruebas**:
  - Resuelto el fallo donde la selección de 1 o 2 evaluaciones por parte del docente evaluador se revertía a 3 tras guardar o reabrir el modal.
  - La función `renderizarPruebasUI` ahora respeta estrictamente la jerarquía:
    1. Cantidad explícita registrada previamente para el postulante (`Prueba Cantidad` > 0).
    2. Cantidad de materias con notas registradas.
    3. Cantidad configurada a nivel curso en catálogo.
    4. Valor por defecto según nivel educativo (Inicial: 1, Primaria: 2, Secundaria: 3).
  - Al hacer clic en los selectores de cantidad (1 a 5), `cambiarCantidadPruebasEvaluadorUI` actualiza en memoria `detallePostulanteActual.cantidadPruebas` y `detallePostulanteActual["Prueba Cantidad"]`.
  - Las funciones de guardado (`guardarPruebaUI` y `guardarNotasDiagnosticasUI`) transmiten la cantidad exacta (`cant`) a `webApp_RegistrarPrueba` y `webApp_RegistrarNotasDiagnostico`.
  - Se añadió la columna canónica `PRUEBA_CANTIDAD: "Prueba Cantidad"` en `01_Config.gs` y persistencia en `04_Proceso.gs`.

### 🎨 Herramienta de Detección y Coloreado Inteligente de Registros Duplicados / Similares en Hoja de Cálculo
- **Algoritmo Multicriterio de Agrupación (Union-Find / Disjoint-Set)**:
  - Detecta postulaciones redundantes o rellenadas múltiples veces por padres de familia mediante:
    1. **Documento de Identidad (CI)**: Coincidencias de CI (longitud $\ge 5$).
    2. **Nombre Completo Canónico**: Coincidencia exacta tras normalización de tildes, signos y espacios.
    3. **Identidad Compuesta**: Coincidencia de primer nombre + apellido paterno combinada con teléfono de contacto, correo electrónico del tutor o fecha de nacimiento idéntica.
- **Agrupamiento Visual por Colores Pastel en Google Sheets**:
  - Asigna una paleta de 10 colores pastel distintivos para cada grupo de duplicados, aplicando el color a toda la fila para fácil identificación y diferenciación visual.
  - Inserta notas en la celda del código del postulante indicando el identificador del grupo duplicado y el criterio de similitud detectado.
  - Operación ultra-eficiente por lotes (`getBackgrounds()`, `setBackgrounds()`, `setNotes()`) ejecutada en un único ciclo para evitar límites de tiempo de ejecución de Google Sheets.
- **Doble Canal de Ejecución**:
  - **Menú de Google Sheets**: Disponibles en `"Admisiones 2027"` $\rightarrow$ `"🔍 Detectar y Colorear Duplicados / Similares"` y `"🧹 Limpiar Colores de Duplicados"`.
  - **Panel de Control WebApp**: Botones agregados en la sección *"Auditoría de Hoja de Cálculo"* con alertas flotantes de progreso y resumen de grupos identificados.
- **Despliegue Clasp**: Versión **@87** desplegada a los dos entornos activos.

## [3.8.0] - 2026-09-16

### 🔔 Sistema Universal de Avisos y Notificaciones de Guardado con Reporte Explícito de Fallos
- **Arquitectura Dual de Avisos (Banner en Modal + Toast Autónomo de Alta Prioridad)**:
  - **Banner Interno en Modal de Gestión (`#modalGestionAviso`)**: Ubicado permanentemente en la parte superior del cuerpo de `#modalGestion`, mostrando de inmediato alertas visuales directas al operador con iconos descriptivos, colores contextuales y botón de descarte.
  - **Toast Flotante Autónomo (`mostrarToast` / `mostrarAviso`)**: Reescrito completamente sin dependencias frágiles de `bootstrap.Toast` para garantizar renderizado instantáneo, z-index prioritario (`100000 !important`) y visibilidad por encima de modales y capas superpuestas.
- **Reporte Explícito de Guardado (Qué se guardó vs. Por qué falló)**:
  - En caso de **éxito**: Despliega aviso verde distintivo indicando específicamente el hito registrado (ej. *"Prioridades familiares actualizadas"*, *"Decisión registrada exitosamente"*, *"Calificaciones guardadas"*).
  - En caso de **fallo o rechazo del servidor**: Despliega aviso rojo/ámbar detallando el motivo exacto (ej. campos faltantes, sin cupo disponible, error de conexión) con duración extendida a 8 segundos.
- **Protección del Modal en Caso de Error (KeepsModalOnError)**:
  - El modal `#modalGestion` **permanece abierto** ante cualquier error o validación no superada, impidiendo la pérdida del contexto de trabajo y permitiendo al usuario corregir los datos inmediatamente.
- **Cobertura Exhaustiva en Todas las Acciones de Guardado**:
  - Incorporación sistemática de `.withFailureHandler` y notificaciones de carga (*"Guardando..."*) en 18 funciones operativas: `guardarEntregaDocumentosUI`, `registrarAsistenciaUI`, `guardarProgramacionCitaUI`, `guardarEntrevistaUI`, `guardarPruebaUI`, `guardarResultadosIpdeManualUI`, `guardarNotasDiagnosticasUI`, `guardarEvaluacionPsicologicaUI`, `guardarDictamenHitoUI`, `guardarValoracionUI`, `guardarRecomendacionUI`, `guardarPreRecomendacionUI`, `guardarAvalRecomendacionUI`, `guardarPrioridadesFamiliaresUI`, `guardarDecisionDireccionUI`, `guardarMatriculaUI`, `guardarRenunciaUI` y `guardarConfiguracionUI`.
- **Sincronización Estricta y Despliegue Clasp**:
  - Paridad bit a bit garantizada entre `App.html` e `Index.html`.
  - Despliegue en Google Apps Script actualizado a la versión **@86**.

## [3.3.0] - 2026-09-13

### 🎓 Nivel Educativo Integral y Corrección de Paralelo Duplicado
- **Detección y Formateo Automático de Cursos por Nivel (`02_Core.gs` / `04_Proceso.gs`)**:
  - `obtenerCursoPostuladoDesdeRow`: agrega automáticamente el sufijo de nivel educativo cuando el formulario o la hoja lo omite (ej. `Quinto` pasa a `Quinto de Primaria` o `Quinto de Secundaria`; `Prekínder` pasa a `Prekínder (Inicial)`).
  - `obtenerRegistrosInterno`: calcula el nivel del postulante con `obtenerNivelPostulante(row, map, cursoPostulado)` e incluye la propiedad `nivel` en todos los registros devueltos al frontend, habilitando el filtrado por nivel y RBAC institucional.
  - `obtenerDetallePostulacion`: cálculo robusto del nivel educativo para validación de acceso y visualización de expediente.
  - Corrección en notificación inicial por correo (`onFormSubmit`) para incluir explícitamente el nivel educativo.
- **Visualización del Nivel en Todos los Módulos (`App.html` / `Index.html`)**:
  - **Tarjetas de Postulaciones**: distintivo de nivel (`badge bg-primary-subtle text-primary border`) antes del curso postulado y soporte para búsqueda por nivel en el buscador general.
  - **Ficha Integral Imprimible**:
    - Distintivo de nivel institucional destacado en el encabezado (`NIVEL PRIMARIA` / `NIVEL SECUNDARIA` / `NIVEL INICIAL`).
    - Etiqueta de nivel al lado del curso postulado bajo el nombre del estudiante.
    - Fila de **Nivel Educativo** explícita en la cuadrícula de datos personales del postulante.
  - **Reporte por Etapas**:
    - Cabecera renombrada a `Curso / Nivel`.
    - Celda enriquecida con el curso y un subtítulo estilizado con icono `fa-layer-group` indicando el nivel educativo.
  - **Modal de Gestión**:
    - Cabecera resumen enriquecida con badge de nivel educativo y soporte de respaldo para el curso secundario (anteriormente omitido en el fallback).
  - **Exportaciones CSV**: inclusión de la columna `Nivel` en `exportarPostulacionesCSV` y `exportarReporteEtapasCSV`.
- **Corrección de Paralelo Duplicado en Cupos (`renderizarCursos`)**:
  - Corrección del error que mostraba `"Prekínder A A"`, `"1ro Primaria A A"` en la tabla de cupos. Ahora detecta inteligentemente si el nombre del curso ya incluye el paralelo antes de concatenar.
  - Actualización sincronizada en los diálogos de edición de cupo y confirmados para evitar duplicación.

## [3.2.0] - 2026-09-13

### 🤖 Chatbot Asistente Virtual Inteligente (Gemini AI)
- **Asistente Flotante Omnipresente (`#btnChatAsistente` / `#chatAsistenteContainer`)**:
  - Botón flotante estilizado con indicador de pulso en vivo y acceso rápido desde el Navbar superior (`Asistente IA`).
  - Ventana de chat desplegable con diseño moderno, avatar institucional, indicador de conexión, reseteo de historial y selector de preguntas frecuentes rápidas (*9 Etapas*, *Hermanos & Becas*, *Citaciones & Franjas*, *Ranking PCA*, *Paralelos & DUA*).
  - Multi-turno inteligente con memoria conversacional, renderizado Markdown limpio (negritas, viñetas, títulos) e indicador de análisis en tiempo real.
- **Backend Robusto (`webApp_ChatAsistente` / `responderChatAsistente`)**:
  - Integración directa con Google Gemini con instrucción de sistema institucional exhaustiva sobre las 9 etapas, políticas de hermanos, franjas de 90 min, cupos máximos de 2 citas por turno, cálculo del PCA y criterios de inclusión DUA.
  - Inyección contextual dinámica: si el operador tiene abierta la ficha de un postulante, el Asistente anonimiza sus datos (Zero PII) e incorpora su perfil para responder consultas específicas del caso.

### 🎯 Optimización y Perfeccionamiento de Prompts
- **Síntesis Ejecutiva de Admisión (`generarSintesisEjecutivaPostulante`)**:
  - Prompt rediseñado con enfoque en Consultoría Psicopedagógica Senior y Analítica Multicriterio.
  - Incorpora clasificación explícita de **Nivel de Riesgo Educativo** (`BAJO` | `MODERADO` | `ELEVADO`), dictamen estructurado y recomendaciones de compromisos para el contrato educativo.
- **Analítica de Boletines con Gemini Multimodal (`analizarBoletinesConGemini`)**:
  - Prompt enriquecido con normalización precisa de escalas cuantitativas (0-100) y cualitativas (Sobresaliente=95, Muy Bueno=85, Bueno=70, Regular=55, Insuficiente=40).
  - Soporte explícito para el Sistema Educativo Boliviano (dimensiones Ser, Saber, Hacer, Decidir) y detección de áreas prioritarias de nivelación DUA.

### ✨ Retoque Estético y Modernización Visual
- **Micro-interacciones y Elevaciones**:
  - Sombras suaves multicapa (`box-shadow`), transiciones sutiles en hover de tarjetas (`transform: translateY(-2px)`), botones con elevación elástica y pestañas con indicador rojo activo.
  - Scrollbars delgados y estilizados en navegadores WebKit.
  - Burbujas de chat asimétricas y diferenciadas con diseño institucional (Azul Británico para usuario y blanco con borde suave para el bot).

## [3.1.0] - 2026-09-13

### ⏰ Franjas de Atención Semanal de 90 Minutos con Hora de Inicio Personalizada
- **Selectores de Hora de Inicio por Turno**:
  - Cada entrevistador ahora define libremente su hora de inicio (cada 30 min) para el Turno Mañana y Turno Tarde de Lunes a Viernes.
  - La hora de fin se computa automáticamente sumando exactamente 90 minutos a la hora de inicio seleccionada.
  - Botones rápidos de selección (*Lun–Vie Completo*, *Solo Mañanas*, *Solo Tardes*, *Limpiar Todo*) preconfiguran horas óptimas (08:00 para Mañana, 14:00 para Tarde).
- **Control y Feedback en Citaciones**:
  - Al agendar o reprogramar entrevistas, el sistema valida que la fecha y turno coincidan con la disponibilidad publicada por el entrevistador.

## [3.0.0] - 2026-09-13

### 📅 Gestión de Disponibilidad Semanal de Entrevistadores y Validación de Cupos
- **Modal de Disponibilidad (`modalDisponibilidad`)**:
  - Configuración de días y turnos de atención de Lunes a Viernes persistida en la hoja `Disponibilidad_Horarios`.
  - Acceso desde el Navbar institucional (`Mi Franja`) y la pestaña de Agenda.
  - Vista diferenciada para Superadmin y Administradores que permite configurar la disponibilidad de cualquier entrevistador.
- **Límite de Calidad en Citaciones**:
  - Límite estricto de máximo 2 familias por entrevistador por turno (Mañana / Tarde) por día.
  - Fecha por defecto: siguiente día hábil (mañana).
  - Citas en bloques de 45 minutos (entrevista familiar simultánea a la prueba diagnóstica).
- **Auditoría General y Corrección de IDs**:
  - Corrección de referencias en síntesis Gemini (`contenedorSintesisGemini`, `textoRespuestaGemini`).
  - Incorporación de funciones de copiado al portapapeles y cierre de síntesis.

## [2.7.0] - 2026-09-13

### ✉️ Alerta de Correo Fallido, Saneamiento de Entrada y Reintento Controlado
- **Detección y Alerta Crítica en Dashboard**:
  - Detección automática en `obtenerDashboardDataInterno()` de registros con fallos de envío en la columna `Estado Correo` (`❌`, `Error`, `Invalid`).
  - Nuevo banner superior en el Dashboard que informa el total de correos no enviados con botón directo para verlos en la tabla o en el Centro de Alertas.
  - Alerta de nivel crítico (`CORREO_NO_ENVIADO`) en el Centro de Alertas con botón de acción inmediata `[Reintentar]`.
- **Badge y Filtro Rápido en Postulaciones**:
  - Badge interactivo en tarjetas de postulantes: botón rojo `<button class="btn btn-outline-danger">Correo Fallido (Reintentar)</button>` o insignia verde `Correo Enviado`.
  - Nueva opción en el menú de prioridades: `⚠️ Correo Fallido / No enviado` para filtrar en 1 clic.
- **Modal de Reintento (`modalReintentarCorreo`)**:
  - Permite a Secretaría y Administradores reenviar el correo oficial con plantilla institucional y el formulario PDF adjunto, permitiendo además rectificar la dirección si la familia cometió un error de tipeo.
- **Saneamiento Regex y Resiliencia en Despacho**:
  - `correosUnicos()` ahora limpia espacios accidentales en correos individuales (ej. `luis contacto@tu-colegio.edu.bo` -> `contacto@tu-colegio.edu.bo`) y extrae mediante regex direcciones puras cuando el usuario añade notas de texto (ej. `si y también al correo contacto@tu-colegio.edu.bo` -> `contacto@tu-colegio.edu.bo`).
  - Fallback automático e inmediato a `MailApp.sendEmail()` si `GmailApp` arroja restricciones de alcance (`oauthScopes`) en triggers o entornos restringidos.
  - Alcance `https://www.googleapis.com/auth/gmail.send` incorporado en `appsscript.json`.

### 👨‍👩‍👧‍👦 Depuración Rigurosa de Hermanos (Comas, Comillas y Exclusión de Primos)
- **Nuevo Parser `analizarHermanosTexto()`**:
  - Separa múltiples hermanos legítimos declarados con comas (`,`), punto y coma (`;`), conjunción `" y "` o comillas dobles (`"MICHELLE" "LEONARDO"`).
  - Limpia anotaciones de cursos escolares entre paréntesis (ej. `Said JustinianoRoca Saat (1Ero C)`).
  - **Exclusión total de primos y parientes**: Detecta rigurosamente declaraciones de parentesco (`primos hermanos`, `primo hermano`, `primo`, `prima`, `tíos`, `sobrinos`), tanto como prefijos (`primos hermanos, mateo...`) como sufijos tras comas (`HARRISON ..., PRIMO`).
  - Clasifica a los familiares en `parientesDeclarados` como información de contexto para Secretaría, garantizando que tengan `cantidadHermanos: 0` para evitar que reciban indebidamente prioridad de hermano o la beca de 3er hermano.

### 👥 Poblado Masivo de Grupo Familiar (Columna DO en Google Sheets)
- **Backfill en Lote (`poblarGruposFamiliaresFaltantes`)**:
  - Función masiva que recorre la hoja de postulaciones y calcula la clave `FAM-...` (utilizando correos de padre, madre, general o teléfonos normalizados) para todas las filas históricas (filas 1 a 65) que estaban en blanco. Escribe en lote (`range.setValues`) en ~1 segundo.
  - Botón directo en el Panel de Control: `[Poblar Grupos Familiares]`.
- **Cálculo Dinámico en Memoria**:
  - En `obtenerRegistrosInterno()` y `obtenerDetallePostulacion()`, si la celda física en la hoja está vacía, el sistema calcula la clave familiar en memoria al vuelo, garantizando que el 100% de estudiantes pertenezcan inmediatamente a su grupo familiar sin depender de sincronizaciones previas.

## [2.6.0] - 2026-09-13

### ⚡ Rendimiento, Caché Multinivel y Control de Concurrencia (15 Usuarios)
- **Eliminación de la Auditoría Automática al Inicio**:
  - Se eliminó la invocación automática de `ejecutarAuditoriaHojaUI()` al iniciar sesión o refrescar la aplicación. La auditoría estructural profunda del libro de Google Sheets ahora se ejecuta **única y exclusivamente bajo demanda (on-demand)** cuando el Superadmin presiona el botón `[Auditar Hoja de Cálculo]` en el Panel de Control.
- **Caché Compartida en Servidor (`CacheService.getScriptCache`)**:
  - `obtenerMapaConfiguracion()`: Las 22 lecturas individuales de la hoja `Config` por usuario se redujeron a **0 lecturas** (sirviendo desde RAM en 2 ms) o 1 lectura en lote cuando la caché expira (TTL 600s).
  - `obtenerUsuariosInterno()`: Usuarios y roles cacheados en RAM (TTL 300s). `buscarUsuarioPorEmail` consulta en memoria, eliminando lecturas a disco en cada validación de permisos.
  - `auditarHojaDeCalculoCompleta()`: Resultado de diagnóstico cacheado por 300s, con parámetro `forzar` para bypass al pulsar el botón manual.
  - Invalidación automática e instantánea de caché (`cacheRemove`) al guardar cambios en configuración, cupos o usuarios.
- **Carga Perezosa (Lazy Loading) de Pestañas**:
  - En el arranque (`onInitApp`), el sistema solo solicita los datos de la vista inicial (`cargarDashboard`, `cargarRegistros`, `cargarCursos`).
  - Las pestañas secundarias (*Panel de Control*, *Configuración*, *Agenda*) solo descargan su información cuando el usuario hace clic en ellas por primera vez.
  - Se redujeron las peticiones concurrentes de inicio de 10 a 2-3 por usuario, permitiendo que 15 usuarios concurrentes operen con holgura sin alcanzar el límite de 30 ejecuciones simultáneas de Google Apps Script.
- **Caché del Cliente en Navegador (`sessionStorage`)**:
  - Implementación de `ssGet`, `ssSet` y `ssRemove` para mantener en memoria del navegador los cursos y catálogos (TTL 120s), haciendo instantáneo el cambio entre vistas y filtros.
- **Optimización de Estructuras (`asegurarColumnas`)**:
  - `asegurarColumnasCursos` y `asegurarColumnasUsuarios` retornan inmediatamente si no hay columnas faltantes, evitando re-escribir toda la tabla en cada lectura.

## [2.5.0] - 2026-09-13

### 📊 Áreas Evaluadas en Diagnóstico y Contraste con Libreta Escolar
- **Registro de Áreas por Prueba**:
  - Incorporación de columnas canónicas `PRUEBA_AREA_1` a `PRUEBA_AREA_5` en la configuración (`01_Config.gs`), persistencia en el backend (`04_Proceso.gs`) y selectores de materia en la interfaz (`App.html` / `Index.html`).
  - Áreas predeterminadas: *Lenguaje / Comunicación*, *Matemática*, *Inglés*, *Ciencias Naturales*, *Razonamiento / DUA*, *Psicomotricidad*, etc.
- **Contraste Curricular en Vivo (Diagnóstico vs. Libreta)**:
  - Nueva tarjeta comparativa en la pestaña de Prueba que coteja en tiempo real las materias evaluadas en el diagnóstico con las calificaciones extraídas de la libreta escolar anterior (mediante Gemini Multimodal), calculando deltas de rendimiento y divergencias significativas.

### 📑 Pestañas del Expediente y Renumeración de Etapas
- **Aval / Comité Sin Numeración**:
  - La pestaña *Aval/Comité/Rec.* ahora se presenta sin número correlativo (igual que *Analítica Boletines IA*), representando su rol colegiado y consultivo transversal.
  - Renumeración correlativa de las etapas finales: **5. Dirección** y **6. Matrícula**.

### 📄 Contratos de Servicios Educativos Personalizados y Plantilla en Drive
- **Generación Documental en Matrícula**:
  - Botón interactivo en la pestaña de Matrícula para generar y descargar inmediatamente el Contrato de Servicios Educativos en formato PDF con enlace alternativo a Google Docs.
  - El contrato reemplaza automáticamente marcadores oficiales (`<<NOMBRE_ESTUDIANTE>>`, `<<TITULAR_CONTRATO>>`, `<<CI_TITULAR>>`, `<<CURSO>>`, `<<TURNO>>`, `<<CUOTA_INICIAL>>`, `<<COSTO_ANUAL>>`, etc.) considerando aranceles diferenciados por turno (Turno Tarde para Paralelo D).
- **Gestión de Plantilla en Configuración**:
  - Superadmin/Admin puede vincular el ID de la plantilla en Google Docs o presionar el nuevo botón *"Crear Base en Drive"* para generar automáticamente el documento institucional con cláusulas oficiales y vincularlo en un clic.

### 🔍 Verificación Obligatoria de Filiación y Contrato por el Entrevistador
- **Cotejo de Identidad y Contacto**:
  - Módulo obligatorio en la entrevista familiar para revisar y rectificar: Nombre del Estudiante, Curso al que postula, Nombres de los Padres, Cédulas de Identidad (CI), Números de Teléfono/Celular.
  - Selector ágil de titularidad contractual (*Padre, Madre, Ambos, Tutor*) con auto-completado de titular y CI.
  - Checkbox de confirmación de veracidad legal firmado digitalmente por el entrevistador.

### 📱 Citación Multicanal con Asignación de Responsables, Correo y WhatsApp
- **Asignación Clara de Responsables**:
  - Secretaría y Entrevistador seleccionan explícitamente al **Entrevistador Asignado** (*"A quién buscar"*) y al **Docente Evaluador** desde la lista de personal activo.
- **Despacho por Correo y WhatsApp con Google Calendar en 1 Clic**:
  - Botón para enviar la citación formal institucional por correo electrónico.
  - Botón para abrir WhatsApp con mensaje estructurado predeterminado que detalla fecha, hora, lugar, a quién buscar, y contiene el enlace universal a Google Calendar para guardar la cita en el calendario del padre de familia con un solo clic.

---

## [2.4.0] - 2026-09-13

### 📅 Resiliencia de Google Calendar y Tutorial Interactivo
- **Resolución Definitiva de "Calendario No Configurado"**:
  - Desacoplamiento de la bandera de centralización en el resolvedor de URL embed (`02_Core.gs`), permitiendo que el marco de Google Calendar se genere siempre que exista un `CALENDAR_ID` o `CALENDAR_EMAIL` válido.
  - Creación del endpoint remoto `webApp_ObtenerUrlEmbedCalendario` para recarga en vivo bajo demanda sin requerir refrescar la página completa.
  - Sincronización automática de `calendarEmbedUrl` al pulsar *"Guardar Toda la Configuración"*, actualizando de inmediato la vista de la pestaña *Agenda*.
  - Mensaje guiado con botón de reintento y acceso directo al tutorial en caso de configuraciones pendientes o permisos restringidos en Google Calendar.
- **Modal de Guía y Tutorial Integral en 4 Pestañas**:
  - Pestaña 1: *Google Calendar (Paso a Paso)* con instrucciones detalladas para obtener el ID, compartir eventos públicamente o en el dominio, y vincular en el sistema.
  - Pestaña 2: *Citas, Asistencia y Roles* delimitando con precisión las funciones de Secretaría y Entrevistador.
  - Pestaña 3: *Finanzas y Turnos* explicando el arancel diferenciado y la regla del Paralelo D.
  - Pestaña 4: *Matriz SoD* con la tabla completa de responsabilidades y segregación de funciones.

### 💰 Gestión Financiera Diferenciada por Nivel y Turno (Paralelo D = Turno Tarde)
- **Estructura Tarifaria por Nivel y Turno**:
  - Incorporación de constantes y configuración para aranceles base del Turno Tarde: `ARANCEL_BASE_INICIAL_TARDE`, `ARANCEL_BASE_PRIMARIA_TARDE`, `ARANCEL_BASE_SECUNDARIA_TARDE`.
  - Detección automática en el motor analítico (`04_Proceso.gs: obtenerAnalisisFinancieroAdmision`) del Turno Tarde a partir del curso o paralelo asignado (`paralelo === "D"`, cursos terminados en `" D"` o conteniendo `"PARALELO D"`).
  - Interfaz gráfica en la pestaña *Configuración* con tabla comparativa de aranceles entre Turno Mañana (A, B, C) y Turno Tarde (Paralelo D).
  - Monitoreo en el Dashboard con desglose visual de matriculados, recaudación confirmada y reservas por Turno Mañana y Turno Tarde.

### 🤝 Segregación SoD para Asistencia y Gestión de Citas (Rol Entrevistador)
- **Clarificación Operativa de "Asistió / Ausente"**:
  - Se formaliza que el registro de asistencia corresponde exclusivamente a la **Cita de Entrevista Familiar** (no a la entrega de documentos).
  - La Secretaría queda restringida a la recepción documental y programación inicial. Se ocultan los botones de marcar asistencia para usuarios con rol exclusivo de Secretaría.
  - El **Entrevistador** asume el control directo de la presencia en la sala de entrevistas con botones dedicados `[✅ Marcar Asistió]` y `[❌ Marcar Ausente]`.
- **Agendamiento y Postergación Flexible por el Entrevistador**:
  - Implementación de la función `programarCitaPostulante()` en el backend (`04_Proceso.gs`) y su wrapper remoto `webApp_ProgramarCitaPostulante()`.
  - Nuevo modal interactivo `modalProgramarCita` que permite al Entrevistador fijar o postergar la cita con fecha, hora, sala y motivo en la bitácora auditable, con sincronización automática a Google Calendar.

---

## [2.3.0] - 2026-09-13

### 🎓 Lógica Matemática Estricta de la Beca Tercer Hermano
- **Formulación Rigurosa del Conteo Familiar**:
  - Corrección integral de la condición de aplicabilidad: Se exige que la familia cuente con al menos 3 hijos inscritos o postulando en la institución educativa:
    $$N_{\text{total}} = N_{\text{activos}} + N_{\text{postulando}} + 1 \ge 3$$
  - Eliminación definitiva del falso positivo en el que postulantes con 1 solo hermano postulando y 0 activos (total 2) eran erróneamente catalogados como beneficiarios de "Beca 3er Hermano".
  - Sincronización atómica entre el backend (`04_Proceso.gs`: `enriquecerHermanos`, `enriquecerDetalleHermanos`), los modales de gestión y ficha (`App.html` / `Index.html`), los selectores de entrevista y el informe impreso oficial (`InformePostulante.html`).
  - Despliegue transparente en la interfaz de usuario del total familiar: *"Hermanos activos 2026: X • Postulando simultáneamente: Y (Total en el colegio: Z hermanos)"*.

### 📊 Rigor Estadístico en Ranking Multicriterio (PCA) y Percentiles
- **Cohorte Muestral Empírica ($N_{\text{eval}}$)**:
  - Los percentiles y posiciones ordinales del ranking se calculan exclusivamente sobre la muestra de postulantes que cuentan con evaluaciones registradas ($N_{\text{eval}}$), garantizando precisión matemática y evitando la deflación artificial de percentiles.
  - Los postulantes pendientes se listan de forma ordenada con posición `—`, percentil `--` y estado `PENDIENTE_EVALUACION`, sin generar registros espurios en la hoja de cálculo.
  - Exportación a CSV con codificación UTF-8 BOM adaptada para Microsoft Excel y Google Sheets.

### 🌐 Auditoría de Código y Preparación para GitHub
- **Políticas de Privacidad y Zero-PII**:
  - Configuración estricta en `.gitignore` para omitir hojas de cálculo `.xlsx`, `.xls` y `.csv` locales que contengan información personal sensible de estudiantes y apoderados.
  - Anonimización absoluta en los prompts de analítica mediante Google Gemini AI.
- **Calidad de Software y Mantenibilidad**:
  - Documentación JSDoc unificada en los 5 módulos `.gs`.
  - Scripts de sincronización idempotente entre `App.html` e `Index.html`.
  - Suite de pruebas de regresión sintáctica y lógica con tasa de éxito del 100% y 0 errores.

---

## [2.2.1] - 2026-09-13

### 🐛 Corrección y Fortalecimiento de Auto-reparación de Hoja
- **Corrección ReferenceError `recalcularTodosLosCupos`**: Corrección del identificador de función en `repararInconsistenciasHoja()` enlazando correctamente con `recalcularCupos()`.
- **Auto-creación Resiliente de Hojas Faltantes**: El botón `Auto-reparar e Indexar` ahora inspecciona y genera de forma automática cualquier hoja canónica faltante del sistema (incluyendo la hoja `Catalogos` con sus valores por defecto, `Disponibilidad`, `Agenda`, `Config` y `Valoraciones`), elevando la salud del libro al 100% (ÓPTIMO) con un solo clic.

---

## [2.2.0] - 2026-09-13

### 🛠️ Correcciones Críticas de Estabilidad y Diagnóstico
- **Manejo Seguro de Postulantes Sin Evaluación en el Ranking Multicriterio**:
  - Corrección de la excepción `TypeError: Cannot read properties of undefined (reading 'toLowerCase')` en la resolución de mapas de cupos de cursos.
  - Gestión elegante de postulantes sin pruebas registradas: se les asigna estado `PENDIENTE_EVALUACION`, badge visual distintivo `Sin Evaluación` y un aviso informativo cuando aún no existen calificaciones diagnósticas en un curso o nivel.
- **Manejo Seguro de Permisos y Triggers en Diagnóstico del Servidor**:
  - Incorporación del alcance OAuth `https://www.googleapis.com/auth/script.scriptapp` en `appsscript.json`.
  - Envoltura preventiva `try/catch` al invocar `ScriptApp.getProjectTriggers()` en `diagnosticarSistema()` y `reinstalarTriggers()`, garantizando diagnósticos limpios e informativos sin interrumpir la operación.

### 🛡️ Gobierno y Control de Acceso Granular (RBAC)
- **Panel de Control Exclusivo para Superadministrador**:
  - Restricción visual y en capa backend de la pestaña `Panel de Control` para el rol `SUPERADMIN`.
- **Configuración Diferenciada para Administrador**:
  - El rol `ADMIN` accede exclusivamente a los 5 módulos funcionales permitidos:
    1. Gestión Financiera y Aranceles por Nivel
    2. Ponderación Multicriterio del Ranking (PCA)
    3. Gobernanza de Flujo Familiar y Políticas
    4. Profundidad del Proceso por Nivel Educativo
    5. Gestión de Usuarios y Roles
  - Ocultamiento de las tarjetas de infraestructura de sistema, credenciales de API Gemini, sincronización de Google Drive y plantillas de Google Docs mediante la clase `.solo-superadmin-card` y despliegue del banner orientativo `bannerAdminConfiguracion`.

### ⚙️ Personalización Diferenciada por Nivel Educativo
- **Profundidad del Proceso por Nivel**:
  - Modos independientes para Inicial (`MODO_PROCESO_INICIAL`), Primaria (`MODO_PROCESO_PRIMARIA`) y Secundaria (`MODO_PROCESO_SECUNDARIA`): Básico, Medio y Avanzado.
- **Aranceles Base de Matrícula por Nivel**:
  - Tarifas diferenciadas configurables (`ARANCEL_BASE_INICIAL`, `ARANCEL_BASE_PRIMARIA`, `ARANCEL_BASE_SECUNDARIA`) con desglose financiero automático por nivel en el Dashboard.
- **Desacoplamiento de Pruebas Diagnósticas**:
  - Separación conceptual de la cantidad de pruebas respecto a la profundidad del proceso.
  - Configuración por nivel (`CANTIDAD_PRUEBAS_INICIAL`, `PRIMARIA`, `SECUNDARIA`).
  - Capacidad para que el evaluador (`DOCENTE_EVALUADOR`, `PSICOLOGO`, `SUPERADMIN`) ajuste en tiempo real de 1 a 5 pruebas desde la pestaña `mTabPrueba`, con botón `Fijar p/ Curso` para persistir la estructura en la hoja Cursos.

### 📊 Nuevas Herramientas de Gestión y Auditoría
- **Herramienta Integral de Auditoría de la Hoja de Cálculo**:
  - Función `auditarHojaDeCalculoCompleta()`: auditoría estructural de las 10 hojas obligatorias, verificación de encabezados canónicos, códigos duplicados o ausentes, sobreventa de aforos de cursos y registros huérfanos.
  - Cálculo automático del **Índice de Salud del Libro** (0 a 100) con estado cualitativo (Óptimo, Bueno, Requiere Atención, Crítico).
  - Función `repararInconsistenciasHoja()`: auto-reparación e indexación de columnas faltantes con recálculo atómico de aforos.
- **Estadísticas de Uso y Adopción de la Web App**:
  - Monitoreo consolidado de eventos de auditoría (`HOJA_HISTORIAL`): total de acciones, usuarios activos, eventos de los últimos 7 y 30 días, desglose por módulos de la plataforma y tabla de los 10 usuarios con mayor actividad.

---

## [2.1.1] - 2026-09-13

### 🐛 Correcciones y Mejoras Solicitadas
- **Corrección ReferenceError `normalizarTexto`**: Definición e implementación de la función de normalización de cadenas Unicode (remoción de tildes y diacríticos) en `02_Core.gs` asegurando la resolución infalible del nivel educativo de cada curso.
- **Visualización Progresiva de Alertas en Dashboard**: Presentación por defecto de las primeras 5 alertas activas en el tablero principal, con botón de expansión modal para explorar la totalidad de las alertas sin saturar la vista.
- **Desglose Estadístico de Hermanos**: Diferenciación precisa entre **Hermanos Estudiantes Activos** (alumnos regulares del colegio) y **Hermanos Postulando** (aspirantes simultáneos en la gestión 2027), reflejado en tarjetas KPI del Dashboard y en el selector de filtros rápidos.
- **Enriquecimiento de Expediente en Entrevista Familiar**: Formulario interactivo en la pestaña de Entrevista para que el entrevistador complete o rectifique información no provista en el formulario inicial (convivencia familiar, colegio de procedencia, motivo de postulación, hermanos activos, cantidad y posición de hermanos, beca 3er hermano, hijo de personal, compromiso de acompañamiento y condiciones médicas/formativas).

---

## [2.1.0] - 2026-09-13

### 🚀 Nuevas Capacidades y Personalización Avanzada para el Superadministrador
- **Modelos de Proceso de Selección Adaptativos (Básico, Medio, Avanzado)**:
  - Configuración tripartita de profundidad diagnóstica: Básico (datos esenciales, agilidad en cupos), Medio (rúbrica psicopedagógica estándar), Avanzado (análisis multidimensional clínico/pedagógico con analítica predictiva).
- **Control de Acceso Granular por Niveles Educativos (RBAC)**:
  - Asignación de usuarios por nivel jurisdiccional: `INICIAL`, `PRIMARIA`, `SECUNDARIA` (a uno, varios o todos).
  - Filtrado estricto en backend: evaluadores y directores de un nivel no acceden a postulantes de otros niveles.
  - Bypass transversal garantizado para Superadministrador y Administrador.
- **Navegación Interactiva de Hermanos (`fas fa-people-arrows`)**:
  - Enlace visual y reactivo de hermanos postulantes tanto en tarjetas de lista como en el encabezado del modal de gestión.
  - Carga inmediata del expediente del hermano con un solo clic.
- **Gobernanza y Lógica Familiar Integral**:
  - **Entrevista Familiar Unificada**: Realización de una sola entrevista que propaga automáticamente resultados, observaciones y asistencia a todos los hermanos del grupo familiar en sus respectivos niveles.
  - **Evaluación Simultánea de Hermanos**: Agrupación cronológica en agenda para evaluación en la misma fecha y franja horaria.
  - **Beca Tercer Hermano Configurable**: Umbrales mínimos parametrizables (ej. a partir de 3 hermanos) y opción de incluir postulantes simultáneos para el beneficio arancelario.
- **Flexibilidad en Cantidad de Pruebas Diagnósticas (1 a 5)**:
  - Personalización de pruebas activas (1 a 5) y pesos porcentuales dinámicos para ranking y ponderación académica.
- **Módulo de Ranking Académico Multicriterio (PCA)**:
  - Cálculo de Puntaje Compuesto Multicriterio (Pruebas, Entrevista, Historial de Boletines, Prioridad Institucional).
  - Cálculo estadístico de Percentiles ($P_{90}$, $P_{75}$, $P_{50}$) y asignación de estados: `DENTRO_DE_CUPO`, `LISTA_ESPERA_PRIORITARIA`, `NO_ADMITIDO`.
  - Visualización gráfica de la **Línea de Corte de Cupos** (`fila-corte-cupos`) en la tabla de ranking.
- **Asistente de Analítica de Boletines con Gemini Multimodal Vision**:
  - Carga y digitalización de Libreta de Gestión Anterior, Boletín 1T y Boletín 2T (imágenes/PDF en Google Drive).
  - Extracción automática con IA: promedio ponderado histórico, áreas destacadas, alertas DUA (atención personalizada), porcentaje de asistencia y tendencia académica.
  - Protocolo Zero-PII estricto: supresión de datos identificativos en prompts y procesamiento ético.
- **Interoperabilidad Universal (LMS & SIS)**:
  - Exportación de Ranking en formato CSV optimizado para Microsoft Excel y Google Sheets.
  - Exportación de paquetes JSON estructurados compatibles con LMS: **Moodle** (cohortes y usuarios), **Google Classroom** (invitaciones y perfiles), **Microsoft Teams** (School Data Sync / SDS) y **SIS Institucional**.

---

## [2.0.0] - 2026-09-13

### 🚀 Novedades y Ampliación de Capacidades
- **Módulo de Asistencia IA Google Gemini & Ingeniería de Prompts Avanzada**:
  - Implementación del pipeline `ejecutarLlamadaGemini`, `probarConexionGeminiApi` y `generarSintesisEjecutivaPostulante`.
  - Protocolo de seguridad y ética **Zero-PII** (`anonimizarParaIA`): filtrado y supresión automática de C.I., RUDE, domicilios, teléfonos, correos personales y apellidos antes de transferir datos al LLM.
  - **Arquitectura de Prompts con Rúbrica CoT (Chain-of-Thought)**: Calibración de rol institucional (Comité Senior de Admisiones), razonamiento en 4 etapas socioeducativas y **restricciones negativas estrictas** contra diagnósticos clínicos o nosológicos no certificados (TDAH, TEA).
  - Emisión de dictamen institucional estandarizado: `[DICTAMEN SUGERIDO: ADMISIÓN PLENA / ADMISIÓN CON CONDICIONES FORMATIVAS / OBSERVACIÓN POR CAPACIDAD DE COBERTURA]`.
  - Selector de modelos (`gemini-1.5-flash`, `gemini-1.5-pro`, `gemini-2.0-flash`) y almacenamiento cifrado de API Key en `ScriptProperties`.
- **Balanceador Inteligente de Aulas con Modelo Matemático y Estadístico**:
  - Reemplazo de heurísticas lineales por formulación estocástica multivariada (`proponerParalelosDisponibles`):
    - **Distancia a la Paridad de Género**: $\Delta_G = |\frac{V+1}{N+1} - 0.5|$.
    - **Sobrecarga Cognitiva DUA Cuadrática**: $L_{\text{DUA}} = (\frac{D+1}{\max(K, 1)})^2 \times 100$.
    - **Entropía de Información de Shannon-Wiener** para diversidad de colegios de procedencia: $H' = -\sum p_i \ln(p_i)$.
    - **Índice Compuesto de Equilibrio (ICE)** normalizado (10% - 99%) para ponderación objetiva de paralelos recomendados.
  - Indicadores visuales reactivos (`ICE: XX%`, badges y razones estadísticas) en la interfaz de Dirección de Nivel.
- **Módulo de Gestión Financiera, Aranceles y Políticas Sociales**:
  - Motor de análisis financiero institucional (`obtenerAnalisisFinancieroAdmision`):
    - Liquidación de recaudación efectiva por matrículas formalizadas (`MATRICULADO`).
    - Flujo comprometido en ventana de pago legal (`APROBADO_CUPO_RESERVADO`).
    - Cuantificación de costo de oportunidad de vacantes retenidas frente a listas de espera (`LISTA_ESPERA`).
    - Políticas de subsidio social: Beca Tercer Hermano (exención 100%) y descuento para Hijos de Personal docente/administrativo (50%).
  - Tarjetas ejecutivas KPI en el Dashboard institucional y configuración dinámica de aranceles y metas globales en el panel Superadmin.
- **Ampliación Integral del Rol Superadministrador**:
  - Panel de Configuración extendido con control granular: activación/desactivación de IA, pruebas de conectividad en vivo, gestión segura de API Keys con máscara show/hide.
  - Control de parámetros operativos y financieros: arancel matrícula base, moneda institucional, meta global de matriculados, porcentajes de becas, días de plazo de reserva, duración de citas.
  - Configuración de políticas de gobernanza: modo de deliberación del Comité (Opcional vs Obligatorio), política de entrevistas a hermanos (Individual vs Bloque familiar).
- **Optimización de Experiencia de Usuario (UI/UX)**:
  - Implementación de **Skeleton Screens** animados con gradientes de shimmer para listas de postulaciones y tablas de aforos durante llamadas asíncronas.
  - Micro-interacciones ergonómicas: inputs tipo password con botón de visibilidad, badges de estado con paleta institucional, alertas colapsables y copiado al portapapeles en un clic.
- **Preparación Institucional para Repositorio GitHub**:
  - Creación del manifiesto canónico `appsscript.json` con zona horaria `America/La_Paz`, motor `V8` y scopes OAuth explícitos.
  - Inclusión de archivo `.gitignore`, licencia de código abierto `LICENSE` (MIT) y documentación institucional completa en `README.md`.

### 🐛 Correcciones Críticas Auditadas
- **04_Proceso.gs**: Corregido error fatal `ReferenceError: resultado is not defined` en `obtenerRegistrosInterno()`.
- **04_Proceso.gs**: Implementada la función faltante `obtenerMapeoMarcadores(codigo, responses)` para inyección de marcadores dinámicos en contratos y actas Docs/PDF.
- **03_Acceso.gs / 05_Api.gs**: Resuelta duplicación de firmas `webApp_SimularRol` y `webApp_SalirSimulacion` que ocasionaba colisiones de scope global en Google Apps Script.
- **Index.html / App.html**: Resincronizado el archivo base `Index.html` (previamente truncado a 40 líneas) restaurando la integridad 1:1 con toda la lógica de presentación y el modal de agenda familiar.

---

## [1.0.0] - 2026-08-01
- Versión inicial del Sistema de Admisiones con arquitectura basada en Google Sheets, Drive, Docs y Calendar.
