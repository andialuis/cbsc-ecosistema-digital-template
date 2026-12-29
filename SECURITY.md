# Política de Seguridad y Protección de Datos CBSC 2026
### Colegio Británico Santa Cruz · Santa Cruz de la Sierra, Bolivia

El Ecosistema Digital CBSC procesa información sensible relacionada con la comunidad escolar, incluyendo registros académicos, asistencias, historial convivencial y atenciones médicas escolares. La seguridad de la información y la privacidad de los menores de edad constituyen una prioridad de nivel institucional.

---

## 🛡️ 1. Versiones con Soporte de Seguridad

| Versión | Ciclo Lectivo | Soporte de Seguridad |
|---|---|---|
| **2026.x (Actual)** | **2026** | ✅ **Activo (Parches inmediatos)** |
| 2025.x | 2025 | ⚠️ Solo parches críticos de autenticación |
| < 2025 | 2024 o anterior | ❌ Fin de soporte (Migración requerida) |

---

## 🚨 2. Divulgación Responsable de Vulnerabilidades

Si descubres una vulnerabilidad de seguridad en cualquiera de los sistemas o aplicaciones del ecosistema:

> 🛑 **POR FAVOR NO ABRAS UN ISSUE PÚBLICO EN GITHUB.**  
> Los issues públicos son indexados y pueden exponer información confidencial de estudiantes o de la infraestructura del colegio.

### Procedimiento de Reporte Seguro:
1. Envía un correo electrónico cifrado o confidencial a:
   **`tecnologia@tu-colegio.edu.bo`** con copia a **`seguridad@tu-colegio.edu.bo`**.
2. Incluye en el asunto: `[SEGURIDAD CBSC] Reporte de Vulnerabilidad en <Nombre del Módulo>`.
3. Detalla en el cuerpo:
   - Descripción técnica de la vulnerabilidad (ej. Broken Access Control, XSS, Exposición de PII, Bypass de RBAC).
   - Pasos exactos para reproducir el hallazgo (PoC responsable).
   - Impacto potencial estimado sobre datos de estudiantes o personal.
   - Recomendación técnica de mitigación (si aplica).

### Nuestro Compromiso:
- **Respuesta inicial:** En menos de 24 horas hábiles.
- **Evaluación y contención:** En menos de 72 horas para vulnerabilidades críticas o altas.
- **Despliegue de parche in-place:** Una vez validado en el entorno de pruebas, se desplegará sin interrumpir la operación escolar y se otorgará el reconocimiento correspondiente en el informe de auditoría.

---

## 🔒 3. Directrices de Privacidad y Protección de Datos Escolares

1. **Protección de Menores (NNA):** Todo dato de salud (kardex clínico), convivencial (faltas) o disciplinario debe estar protegido bajo roles estrictos (`SUPER_ADMIN`, `DIRECTIVOS`, `ENFERMERIA`, `PSICOLOGIA`).
2. **Metaetiqueta de No-Indexación:** Todos los módulos que requieran autenticación interna deben contar con:
   ```html
   <meta name="robots" content="noindex, nofollow, noarchive, nosnippet">
   ```
   para evitar que motores de búsqueda indexen nombres de estudiantes o registros privados.
3. **Mínimo Privilegio OAuth:** Los archivos `appsscript.json` deben solicitar únicamente los scopes estrictamente necesarios para su operación (ej. `spreadsheets`, `script.send_mail`, etc.), evitando permisos amplios innecesarios.
4. **Almacenamiento de Secretos:** Ninguna clave de API, contraseña o ID de recurso confidencial debe estar hardcodeada en el código fuente. Utiliza siempre:
   ```javascript
   PropertiesService.getScriptProperties().getProperty('CLAVE_SECRETA');
   ```
5. **Auditoría de Acciones Privilegiadas:** Las acciones de eliminación, modificación de roles o alteración de registros disciplinarios deben registrar una entrada inmutable con `registrarAuditoria_()` indicando timestamp SCZ, correo del ejecutor y detalle de la operación.
