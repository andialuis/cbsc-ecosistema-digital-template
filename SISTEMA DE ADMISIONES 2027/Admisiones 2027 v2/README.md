# 🎓 Sistema de Gestión Integral de Admisiones Escolares 2027

> **Plataforma cloud-native desarrollada sobre Google Apps Script (V8), Google Sheets, Drive API, Calendar API y Google Gemini AI para la gestión institucional del proceso de admisiones escolares.**

[![Google Apps Script](https://img.shields.io/badge/Google%20Apps%20Script-V8%20Engine-4285F4?logo=google&logoColor=white)](https://developers.google.com/apps-script)
[![Google Gemini](https://img.shields.io/badge/Google%20Gemini-AI%20Assisted-8E75B2?logo=google-gemini&logoColor=white)](https://ai.google.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Status](https://img.shields.io/badge/Status-Production%20Ready%20v2.3.0-success)](#)

---

## 🏛️ Visión y Enfoque Multidisciplinario

El **Sistema de Admisiones 2027 (v2.3.0)** fue diseñado y auditado por un equipo multidisciplinario de especialistas para satisfacer los estándares más exigentes de la gestión educativa moderna:

- 📊 **Administradores y Controllers:** Garantía de trazabilidad integral, aforos en tiempo real, recálculo atómico con `LockService` para evitar sobrecupos, control de confirmaciones y motor financiero de matrículas y becas con lógica estricta de hermanos.
- 🎓 **Gestores Educativos y Directores de Nivel:** Matriz de avance por etapas (semáforo 10 etapas), control exclusivo de asignación de vacantes/paralelos por nivel educativo (`INICIAL`, `PRIMARIA`, `SECUNDARIA`) y soporte en deliberaciones complejas.
- 🧠 **Especialistas en Selección y Psicopedagogía (DUA):** Formularios con rúbricas estandarizadas, modelos adaptativos de selección (**Básico**, **Medio** y **Avanzado**), protocolos de adaptaciones curriculares y confidencialidad absoluta en informes sensibles.
- ⚡ **Ingenieros Cloud y Google Apps Script:** Arquitectura modular desacoplada en capas (`01_Config` a `05_Api`), caché multinivel (`CacheService`), sincronización de templates 1:1 (`Index.html` y `App.html`), mitigación de cuotas de Gmail (`BCC`) e idempotencia en inicializaciones.
- 🤖 **Especialistas en Inteligencia Artificial (Gemini):** Módulo de síntesis ejecutiva asistida y **Asistente de Analítica de Boletines** multimodal con guardarraíles éticos estrictos **Zero-PII** (extracción OCR de libretas escolares anteriores y boletines 1T/2T sin datos personales).
- 📈 **Matemáticos y Estadísticos:** Formulación multivariada del Balanceador de Aulas (entropía de Shannon-Wiener, distancia paritaria, saturación DUA), motor de **Ranking Académico Multicriterio (PCA)** con percentiles empíricos sobre cohorte evaluada ($N_{\text{eval}}$) y validación matemática estricta de subsidios familiares ($N_{\text{total}} \ge 3$).
- 🎨 **Diseñadores Web y UX/UI:** Interfaz moderna y accesible, navegación interactiva entre expedientes de hermanos en 1 clic (`fas fa-people-arrows`), tiempos de respuesta visual optimizados con **Skeleton Loaders**, diseño responsivo móvil/desktop y controles ergonómicos.

---

## 🏗️ Arquitectura del Sistema

El backend sigue un diseño modular por capas dentro del entorno Google Apps Script:

```
├── 01_Config.gs     -> Variables de entorno, constantes de negocio, catálogos y diccionarios de cabeceras.
├── 02_Core.gs       -> Servicios base: Drive, Docs, PDFs, ScriptProperties (API Keys), Cache, Lock y Hash.
├── 03_Acceso.gs     -> Modelo RBAC (9 roles), matriz de permisos SoD, simulación de roles para Superadmin.
├── 04_Proceso.gs    -> Máquina de estados (10 etapas), transacciones atómicas, Balanceador de aulas e IA Gemini.
├── 05_Api.gs        -> Enrutador HTTP (doGet), controladores webApp_*, integración de Calendar y triggers.
├── Index.html       -> Plantilla principal de la interfaz web institucional (Sincronizada 1:1 con App.html).
├── InformePostulante.html -> Expediente imprimible y ficha curricular oficial.
├── AccesoDenegado.html    -> Pantalla de bloqueo institucional para correos no autorizados.
└── appsscript.json  -> Manifiesto oficial del proyecto con runtime V8 y scopes OAuth.
```

---

## 🛡️ Matriz de Roles y Segregación de Funciones (SoD)

El sistema implementa un modelo **RBAC (Role-Based Access Control)** estricto con 9 perfiles institucionales:

| Rol Institucional | Código Sistema | Responsabilidad Principal | Acceso a Datos Confidenciales |
| :--- | :--- | :--- | :---: |
| **Superadministrador** | `SUPERADMIN` | Configuración global, credenciales API, triggers, auditoría y simulación | Completo |
| **Administrador** | `ADMIN` | Gestión de usuarios, cupos globales y excepciones de matrícula | Operativo Alto |
| **Director de Nivel** | `DIRECTOR_NIVEL` | Decisión final de admisión (`APROBADO`, `LISTA_ESPERA`, `NO_APROBADO`) y asignación de paralelo | Expediente Integral |
| **Comité de Admisiones**| `COMITE` | Emisión de pre-recomendación técnica y análisis colegiado | Resultados de Etapas |
| **Psicólogo / Gabinete**| `PSICOLOGO` | Valoración psicopedagógica confidencial y compromisos formativos | Registros de Gabinete |
| **Docente Evaluador** | `DOCENTE_EVALUADOR` | Calificación de pruebas diagnósticas y registro de exenciones DUA | Ficha de Evaluación |
| **Entrevistador** | `ENTREVISTADOR` | Conducción de entrevistas familiares y reporte conductual | Ficha de Entrevista |
| **Secretaría / Caja** | `SECRETARIA` | Recepción de recaudos, citación de agendas y formalización de matrícula | Administrativo |
| **Visor Institucional**| `VISOR` | Consulta de dashboard, estadísticas consolidadas y avance de etapas | Solo Lectura |

---

## 🤖 Módulo Google Gemini AI (Ingeniería de Prompts y Síntesis Asistida)

El módulo de Inteligencia Artificial asiste al Comité de Admisiones y Dirección en la elaboración de **Síntesis Ejecutivas de Postulación** mediante un diseño de prompt de alta fidelidad:

### 🔒 Protocolo Ético Zero-PII (Privacidad Absoluta)
Antes de enviar cualquier dato al endpoint de Google Gemini (`generativelanguage.googleapis.com`), la función `anonimizarParaIA()` suprime de forma determinista:
- Nombres completos y apellidos del estudiante y de sus apoderados.
- Cédula de Identidad (C.I.), RUDE y códigos de registro nacional.
- Domicilios, direcciones residenciales y referencias geográficas.
- Teléfonos fijos y líneas celulares familiares.
- Correos electrónicos personales.
- Observaciones clínicas reservadas.

El postulante es procesado bajo el seudónimo seguro `Postulante <CODIGO>`.

### 🧠 Arquitectura de Prompts & Rúbrica CoT (Chain-of-Thought)
- **Calibración de Rol:** Calibrado como *Secretario Técnico Senior del Comité de Admisiones*, empleando un tono analítico, ecuánime, constructivo y desprovisto de adjetivos superlativos.
- **Rúbrica de Razonamiento en 4 Etapas:**
  1. *Dimensión Socioeducativa y Familiar:* Respaldo parental, coherencia con el ideario institucional y alertas de hermanos.
  2. *Desempeño Cognitivo y Académico:* Análisis de fortalezas por áreas y aptitudes evaluadas en pruebas diagnósticas.
  3. *Adaptabilidad Curricular y Factibilidad DUA:* Necesidades pedagógicas, apoyos formativos e infraestructura docente requerida.
  4. *Dictamen Institucional Estandarizado:* Emisión obligatoria del encabezado final:
     `[DICTAMEN SUGERIDO: ADMISIÓN PLENA / ADMISIÓN CON CONDICIONES FORMATIVAS / OBSERVACIÓN POR CAPACIDAD DE COBERTURA]`.
- **Restricciones Negativas Estrictas (Anti-Hallucination):** Prohibición explícita de formular diagnósticos nosológicos o etiquetas clínicas (e.g., TDAH, TEA, Trastorno Oposicionista) si no constan en diagnósticos médicos formales adjuntos al expediente, salvaguardando la ética psicopedagógica institucional.

### 🔑 Almacenamiento Seguro de API Key
La API Key de Gemini **nunca** se expone en hojas de cálculo ni viaja al navegador web. Se almacena en el enclave cifrado de `ScriptProperties` de Google Cloud, gestionable exclusivamente por el Superadministrador.

---

## ⚖️ Balanceador de Aulas: Modelo Matemático y Estadístico

El **Balanceador Inteligente de Aulas** (`proponerParalelosDisponibles`) implementa un modelo cuantitativo multivariado para recomendar la sección óptima de asignación:

1. **Paridad de Género (Distancia al Equilibrio Paritario):**
   $$\Delta_G = \left| \frac{V + 1}{N + 1} - 0.5 \right|$$
   Donde $V$ es el número acumulado de varones y $N$ el total de estudiantes del paralelo. El puntaje máximo de equidad se obtiene para desviaciones $\Delta_G \le 0.08$.

2. **Sobrecarga Cognitiva e Inclusión DUA (Saturación Cuadrática):**
   $$L_{\text{DUA}} = \left( \frac{D + 1}{\max(K, 1)} \right)^2 \times 100$$
   Donde $D$ es el número de estudiantes con adaptaciones curriculares DUA y $K$ el aforo máximo. La penalización cuadrática previene la saturación pedagógica y garantiza una atención personalizada equitativa.

3. **Diversidad Escolar (Entropía de Información de Shannon-Wiener):**
   $$H' = - \sum_{i=1}^{S} p_i \ln(p_i)$$
   Donde $p_i$ representa la proporción de estudiantes procedentes del colegio $i$. Se prioriza una distribución heterogénea que maximiza la integración sociocultural en el aula.

4. **Índice Compuesto de Equilibrio (ICE):**
   Ponderación multivariada normalizada entre $10\%$ y $99\%$:
   $$\text{ICE} = \frac{w_G \cdot S_G + w_D \cdot S_D + w_P \cdot S_P + w_V \cdot S_V}{\sum w}$$
   Presentado visualmente en la interfaz de Dirección con badge de recomendación (⭐) y desglose de métricas sin vulnerar la autonomía de la autoridad educativa.

---

## 💰 Gestión Financiera, Aranceles y Gobernanza de Matrículas

El sistema cuenta con un motor financiero integral (`obtenerAnalisisFinancieroAdmision`) expuesto en el Dashboard y en la Configuración Superadmin:

- **Recaudación Efectiva:** Aranceles de matrícula efectivamente cobrados de postulantes en estado `MATRICULADO`.
- **Flujo en Reserva Legal:** Montos comprometidos correspondientes a postulantes admitidos (`APROBADO_CUPO_RESERVADO`) dentro del plazo reglamentario de pago (ej. 5 días hábiles).
- **Políticas de Subsidio Social y Gobernanza Familiar:**
  - *Beca Tercer Hermano (Formulación Rigurosa):* Descuento configurable (100% por defecto) aplicable estrictamente cuando el conteo familiar en la institución satisface:
    $$N_{\text{total}} = N_{\text{activos}} + (incluyePostulantes \ ? \ N_{\text{postulando}} : 0) + 1 \ge 3$$
    Si la familia solo cuenta con 2 hermanos en el colegio, el sistema deniega matemáticamente la beca y previene falsos positivos.
  - *Hijo de Trabajador:* Subsidio corporativo para personal docente y administrativo (50% por defecto).
- **Costo de Oportunidad de Lista de Espera:** Valorización de cupos desiertos frente a postulantes calificados en `LISTA_ESPERA` para acelerar el llamamiento en caso de renuncia o vencimiento de plazo.
- **Tasa de Conversión Financiera:** Indicador porcentual entre postulantes admitidos vs matrículas efectivamente liquidadas.

---

## 📅 Agenda y Google Calendar Centralizado (Plan A)

El sistema soporta la integración con Google Calendar para citaciones:
- **Calendario Institucional Compartido:** Permite vincular un calendario corporativo (`calendario-institucional@group.calendar.google.com`) administrado por Secretaría.
- **Invitaciones .ics Automáticas:** Genera y despacha adjuntos de calendario interoperables con Google Calendar, Outlook y Apple Calendar al momento de agendar.
- **Bloques Familiares de Hermanos:** Permite coordinar en una sola fecha las entrevistas y pruebas de hermanos que postulan simultáneamente.

---

## 📊 Módulo de Ranking Académico Multicriterio (PCA) & Percentiles

El motor de **Ranking Académico** (`obtenerRankingPostulantes`) evalúa cuantitativamente a los aspirantes combinando dimensiones ponderables configuradas por el Superadministrador:

1. **Puntaje Compuesto Multicriterio:**
   $$\text{Score Compuesto} = \frac{w_{\text{pru}} \cdot P_{\text{pruebas}} + w_{\text{ent}} \cdot P_{\text{entrevista}} + w_{\text{bol}} \cdot P_{\text{boletines}} + w_{\text{prio}} \cdot P_{\text{prioridad}}}{\sum w}$$
   - **Pruebas Diagnósticas:** Promedio ponderado normalizado sobre la cantidad de pruebas activas (1 a 5).
   - **Entrevista Familiar:** Calificación porcentual de la evaluación de familia y estudiante.
   - **Boletines Históricos:** Promedio académico extraído de libretas escolares previas.
   - **Prioridad Institucional:** Bonificación para hermanos de alumnos regulares o hijos de personal docente/administrativo.

2. **Cálculo de Percentiles Empíricos sobre Cohorte Evaluada ($N_{\text{eval}}$):**
   - Asignación de rango percentil ordinal estrictamente sobre aspirantes con evaluación diagnóstica efectiva ($N_{\text{eval}}$):
     $$\text{Percentil} = \frac{N_{\text{eval}} - \text{Posición} + 1}{N_{\text{eval}}} \times 100$$
   - Los postulantes pendientes se preservan con estado `PENDIENTE_EVALUACION` sin alterar la curva estadística del grupo calificado.
   - **Línea de Corte de Cupos:** Visualizada en la interfaz interactiva (`fila-corte-cupos`) según la capacidad vacante de cada curso.
   - Clasificación automatizada: `DENTRO_DE_CUPO` (verde), `LISTA_ESPERA_PRIORITARIA` (amarillo/naranja) y `FUERA_DE_CUPO` (gris/neutro).

---

## 🔬 Asistente de Analítica de Boletines con Gemini Multimodal Vision

El módulo de **Analítica Predictiva de Boletines** (`analizarBoletinesConGemini`) digitaliza y analiza los antecedentes académicos del postulante:
- **Carga Multimodal (PDF e Imágenes):** Admite Libreta Escolar de la Gestión Anterior, Boletín del 1er Trimestre y Boletín del 2do Trimestre de la gestión en curso, almacenados de forma segura en Google Drive institucional.
- **Extracción OCR Inteligente con Guardarraíles Zero-PII:** Extrae promedios por área (Matemáticas, Lenguaje, Ciencias, etc.), porcentaje de asistencia y observaciones conductuales sin enviar identidades ni números de documento a los servidores del LLM.
- **Detección Temprana DUA & Tendencia Académica:** Clasifica la trayectoria del estudiante (`ASCENDENTE`, `ESTABLE`, `DESCENDENTE`) y formula recomendaciones pedagógicas tempranas para el equipo de psicopedagogía y apoyo curricular.

---

## 🌐 Interoperabilidad Universal con Plataformas Educativas (LMS & SIS)

El sistema facilita la exportación y sincronización bidireccional con los principales ecosistemas LMS:
- **Moodle:** Exportación de usuarios, contraseñas temporales y asignación automática a cohortes por nivel y paralelo institucional.
- **Google Classroom:** Generación de payloads estructurados para aprovisionamiento masivo de cuentas `Google Workspace for Education` y cursos.
- **Microsoft Teams (SDS):** Formato estandarizado compatible con School Data Sync para escuelas con Microsoft 365 Education.
- **Exportación CSV Excel:** Reporte tabular de ranking académico con codificación UTF-8 BOM para apertura nativa en Microsoft Excel sin problemas de tildes o caracteres especiales.

---

## 🔒 Control de Acceso Granular por Niveles Educativos (RBAC)

Los usuarios del sistema pueden tener jurisdicción delimitada por nivel educativo:
- **Niveles Disponibles:** `INICIAL`, `PRIMARIA`, `SECUNDARIA` (asignables de forma individual, combinada o transversal).
- **Segregación Estricta:** Un docente o director asignado exclusivamente a *Primaria* solo puede visualizar, calificar, agendar o deliberar sobre postulantes de cursos de Primaria.
- **Navegación Familiar Multi-Nivel:** Cuando una familia postula con hermanos en diferentes niveles (ej. Inicial y Secundaria), el botón interactivo de hermanos (`fas fa-people-arrows`) permite a los autorizados consultar el estado general de la familia respetando los permisos de cada usuario.

---

## 🚀 Despliegue e Instalación

### Opción 1: Despliegue con Google Clasp (Recomendado para Desarrolladores)
1. Clonar el repositorio:
   ```bash
   git clone https://github.com/tu-organizacion/admisiones-2027.git
   cd admisiones-2027
   ```
2. Iniciar sesión en clasp y vincular al Google Spreadsheet contenedor:
   ```bash
   clasp login
   clasp clone <SCRIPT_ID>
   ```
3. Empujar los archivos del proyecto:
   ```bash
   clasp push
   ```

### Opción 2: Despliegue Manual en Apps Script
1. Abrir la hoja de Google Sheets designada como base de datos.
2. Ir a **Extensiones > Apps Script**.
3. Copiar los archivos `*.gs` y `*.html` respetando la misma nomenclatura.
4. Reemplazar el archivo `appsscript.json` en la configuración del proyecto.
5. Ejecutar desde el editor la función `inicializarSistemaCompleto()`.
6. En el menú superior de la hoja, seleccionar **Admisiones 2027 > Reinstalar triggers**.
7. Publicar como Aplicación Web (**Implementar > Nueva implementación > Tipo: Aplicación web**):
   - **Ejecutar como:** Usuario que accede a la aplicación web (o Desarrollador según política de dominio).
   - **Quién tiene acceso:** Usuarios de la organización (o Cualquier usuario con cuenta de Google).

---

## 📜 Licencia

Distribuido bajo la Licencia **MIT**. Consulte el archivo [LICENSE](LICENSE) para más información.
