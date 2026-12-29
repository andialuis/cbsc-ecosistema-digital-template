# 🤖 AGENTS.md — Instrucciones para Agentes de IA en este Repositorio

> Este archivo es leído automáticamente por Agentes de Inteligencia Artificial (Antigravity, Cursor, Claude Code, GitHub Copilot, Roo Code, Windsurf, Devin, etc.) al abrir este espacio de trabajo.

---

## 🏛️ Contexto del Repositorio
Este proyecto es el **Ecosistema Digital y Suite Institucional CBSC 2026** (Google Apps Script Runtime V8 + HTML5/CSS).  
Contiene más de 20 aplicaciones web desacopladas orquestadas por un **Hub Central** (`CAJA_DE_HERRAMIENTAS_CBSC`).

---

## 🎯 Si tu misión es: **ADAPTAR EL ECOSISTEMA A OTRA ESCUELA / COLEGIO**
Por favor, **NO hagas cambios sin antes leer la guía maestra oficial**:
👉 **Consulta y sigue paso a paso:** [`GUIA_ADAPTACION_AGENTE_IA.md`](GUIA_ADAPTACION_AGENTE_IA.md)

### Resumen de las 6 Fases de Adaptación:
1. **Fase 0 (Auditoría):** Entender la arquitectura federada y la capa `_SHARED/`.
2. **Fase 1 (Relevamiento):** Obtener nombre del nuevo colegio, siglas, dominio `@...`, zona horaria IANA y colores corporativos.
3. **Fase 2 (Infraestructura de Datos):** Crear las Google Sheets requeridas según [`MATRIZ_DE_COMPATIBILIDAD_Y_DICCIONARIO_DATOS_CBSC.md`](MATRIZ_DE_COMPATIBILIDAD_Y_DICCIONARIO_DATOS_CBSC.md) y configurar [`.env.example`](.env.example).
4. **Fase 3 (Refactorización):** Actualizar `_SHARED/CBSC_Design_Tokens.html`, sincronizar con `sync-shared.ps1`, y cambiar constantes en los archivos `Codigo.js` (IDs, `DIRECTIVOS_EMAILS`, `TIMEZONE`).
5. **Fase 4 (Curricular & Legal):** Adecuar períodos (trimestres vs bimestres/semestres) y normativas locales de menores en `CBSC_Help_Tutorial.html`.
6. **Fase 5 (Despliegue Clasp):** Autenticar con `clasp login`, desplegar aplicaciones con `clasp push` y `clasp deploy`, y registrar las nuevas URLs en `CAJA_DE_HERRAMIENTAS_CBSC/CBSC_Hub_Config.js`.

---

## ⚠️ Reglas Críticas de Desarrollo para el Agente:
1. **Propagación Transversal:** Todo cambio de diseño, tutorial, selector de cuenta o utilidades comunes debe editarse en `_SHARED/` y propagarse con:
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\sync-shared.ps1
   ```
2. **Resiliencia en Llamadas Remotas:** Toda llamada a `google.script.run` debe incluir obligatoriamente `.withFailureHandler(...)` para evitar congelamiento de la interfaz.
3. **Validación Sintáctica:** Antes de desplegar cualquier script en Google Apps Script, valida la sintaxis con Node.js:
   ```powershell
   node -c Codigo.js
   ```
4. **Preservación de Despliegues en Producción:** Si estás actualizando un sistema ya desplegado, usa siempre `clasp deploy -i <DEPLOYMENT_ID> -d "..."` para no generar URLs huérfanas.
5. **Principio Absoluto de Humano en el Bucle (Human-in-the-Loop - HITL):**
   - **Cero envíos automáticos sin consentimiento humano explícito:** Queda terminantemente prohibido que cualquier proceso, script o agente programe o ejecute envíos automáticos de correos (`GmailApp.sendEmail`, `MailApp.sendEmail`), WhatsApp o notificaciones externas a familias, postulantes o estudiantes como efecto secundario implícito al guardar un estado, cambiar una decisión o registrar una revisión en base de datos.
   - **Desacoplamiento Estricto (Guardado ≠ Envío):** Las funciones backend que guardan estados (ej. `APROBADO`, `NO_APROBADO`, `LISTA_ESPERA`) deben limitarse estrictamente a persistir los datos en Google Sheets. El despacho de correos debe realizarse a través de endpoints dedicados y requerir siempre confirmación humana deliberada (mediante modales interactivos con vista previa de destinatarios y mensaje).
   - **Irreversibilidad de la Comunicación Externa:** Una notificación enviada a un padre de familia o estudiante no puede retractarse. Por tanto, la autorización humana previa es una barrera de seguridad crítica e inviolable en todo el ecosistema CBSC.
