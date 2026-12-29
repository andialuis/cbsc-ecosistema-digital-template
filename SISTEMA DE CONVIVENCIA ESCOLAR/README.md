# 🤝 SISTEMA DE CONVIVENCIA ESCOLAR Y SOCIOMETRÍA ARS — CBSC 2026

Sistema integral semiautomatizado con **Supervisión Humana en Bucle (Human-in-the-Loop - HITL)**, motor de **Análisis de Redes Sociales (ARS)**, generación de diagnósticos clínicos mediante **Google Gemini API** e integración con el **Sistema de Trazabilidad Holística**.

---

## 🏛️ Arquitectura del Sistema (Flujo HITL en 4 Etapas)

```
[ Formulario Google Drive (Por Curso) ]
                   │
                   ▼
  ┌─────────────────────────────────────────────────┐
  │ ETAPA 1: Ingesta y Auditoría de Muestra         │
  │ • Extracción automatizada de respuestas         │
  │ • Control de cobertura y respondientes          │
  │ 🛡️ PUNTO DE CONTROL 1: Aprobación de Muestra   │
  └─────────────────────────────────────────────────┘
                   │  (Aprobado)
                   ▼
  ┌─────────────────────────────────────────────────┐
  │ ETAPA 2: Motor ARS y Clasificación Clínica      │
  │ • Sociomatriz determinística (Tarea/Social)     │
  │ • Conteo exacto de votos de rechazo y aislados  │
  │ • Sociograma concéntrico en Diana (SVG)         │
  │ 🛡️ PUNTO DE CONTROL 2: Autorización de Métricas │
  └─────────────────────────────────────────────────┘
                   │  (Autorizado)
                   ▼
  ┌─────────────────────────────────────────────────┐
  │ ETAPA 3: Diagnóstico Cognitivo (Gemini API)     │
  │ • Prompt estructurado (Especialista ARS)        │
  │ • Análisis de violencia simbólica y disonancia │
  │ • Editor de texto interactivo para el psicólogo │
  │ 🛡️ PUNTO DE CONTROL 3: Aprobación del Informe   │
  └─────────────────────────────────────────────────┘
                   │  (Aprobado)
                   ▼
  ┌─────────────────────────────────────────────────┐
  │ ETAPA 4: Exportación Institucional y Datos      │
  │ • Generación de Google Doc oficial membretado   │
  │ • Inyección en BD_CONVIVENCIA_HOLISTICA         │
  │   (Cruce con notas SER/SABER/HACER/conducta)    │
  └─────────────────────────────────────────────────┘
```

---

## 📁 Estructura del Proyecto

```
SISTEMA DE CONVIVENCIA ESCOLAR/
├── ejemplos_informes/
│   ├── Formulario Sociométrico - 4to A...xlsx   (Dataset real de respuestas)
│   ├── Informe de Diagnóstico Sociométrico.pdf  (Informe oficial generado)
│   └── ...                                      (Informes de referencia)
├── scripts/
│   ├── appsscript.json                          (Manifiesto con permisos OAuth)
│   ├── Código.js                                (Backend Web App y Enrutador RPC)
│   ├── ConvivenciaServicio.js                   (Motor ARS, Gemini API, Docs & Sheets)
│   ├── Index.html                               (Dashboard y Modales HITL)
│   ├── JS.html                                  (Lógica frontend y Sociograma SVG)
│   └── CSS.html                                 (Diseño institucional CBSC)
└── README.md                                    (Manual técnico y operativo)
```

---

## 🚀 Guía de Instalación y Despliegue en Google Apps Script

### Opción A: Despliegue Manual en Apps Script
1. Abre tu hoja de cálculo o ve a [script.google.com](https://script.google.com) y crea un nuevo proyecto: `CBSC - Convivencia y Sociometría ARS`.
2. En el panel izquierdo de archivos, copia y pega el código de cada archivo de la carpeta `scripts/`:
   * `appsscript.json` (Activa la vista de manifiesto en *Configuración del proyecto -> Mostrar archivo de manifiesto*).
   * `Código.js`
   * `ConvivenciaServicio.js`
   * `Index.html`
   * `JS.html`
   * `CSS.html`
3. Haz clic en **Implementar** ➔ **Nueva implementación**:
   * Tipo: **Aplicación web**.
   * Ejecutar como: **Tu cuenta de Google**.
   * Quién tiene acceso: **Cualquier usuario con la cuenta institucional / organización**.
   * Haz clic en **Implementar** y abre el enlace resultante.

### Opción B: Despliegue Automatizado con Clasp
Si utilizas el CLI de clasp ya configurado en tu terminal:
```bash
cd "c:\Users\RcRd.03\Desktop\mis app script\SISTEMA DE CONVIVENCIA ESCOLAR\scripts"
clasp create --title "CBSC - Convivencia y Sociometría ARS" --type webapp
clasp push
clasp open --webapp
```

---

## ⚙️ Configuración Inicial
1. Al abrir la Web App, haz clic en el botón superior **⚙️ Configuración**.
2. **Google Gemini API Key:** Introduce tu clave de [Google AI Studio](https://aistudio.google.com/). La clave queda protegida en `ScriptProperties`.
3. **ID de Carpeta de Formularios:** Por defecto viene configurada la carpeta: `TU_GOOGLE_ID_AQUI`.
4. **ID de Hoja de Trazabilidad Holística:** Opcional. Si se deja en blanco, utiliza la hoja vinculada actual para crear la pestaña `BD_CONVIVENCIA_HOLISTICA`.

---

## 📊 Integración con el Sistema de Trazabilidad Holística
Los datos exportados en la Etapa 4 generan una tabla en la pestaña `BD_CONVIVENCIA_HOLISTICA` con las siguientes columnas:
* `ID_CURSO`
* `CURSO`
* `NOMBRE_ESTUDIANTE`
* `SEXO`
* `EDAD`
* `ANIMO_ESTRELLAS`
* `VOTOS_TAREA`
* `VOTOS_SOCIAL`
* `VOTOS_AFINIDAD`
* `VOTOS_RECHAZO`
* `ROL_SOCIOMETRICO` (Líder, Nodo Puente, Conectado, Chivo Expiatorio, Negligente)
* `ESTATUS_RED`
* `NIVEL_RIESGO` (🔴 Roja, 🟠 Naranja, 🟡 Amarilla, 🟢 Bajo)
* `JUSTIFICACION_CLINICA`
* `FECHA_EVALUACION`
* `ESTADO_INFORME`

Esta tabla se cruza directamente con el **Mapeador Holístico** y el módulo de informes para que cada estudiante cuente con su radiografía completa: **Rendimiento Académico (SER, SABER, HACER, DECIDIR) + Asistencias + Conducta + Estatus Sociométrico**.
