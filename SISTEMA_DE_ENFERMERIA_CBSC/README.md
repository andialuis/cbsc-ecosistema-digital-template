# 🩺 SISTEMA DE ENFERMERÍA Y SALUD ESCOLAR (CBSC CARE) — 2026
## Gestión Clínica, Primeros Auxilios y Medicación Estudiantil
### Colegio Británico Santa Cruz &middot; Santa Cruz de la Sierra, Bolivia

Módulo de salud escolar y primeros auxilios del **Colegio Británico Santa Cruz (CBSC)**. Facilita el registro seguro e inmediato de atenciones clínicas diarias, signos vitales, administración autorizada de medicamentos y comunicación con tutores ante eventuales retiros médicos a domicilio.

---

## 📍 Parámetros del Sistema
* **Sede:** Santa Cruz de la Sierra, Bolivia
* **Zona Horaria:** `America/La_Paz` (UTC-4)
* **Padrón Central:** Conectado a Hoja Maestra `TU_GOOGLE_ID_AQUI`

---

## 🚀 Funcionalidades Principales

1. **Registro Clínico de Atenciones:**
   * Captura rápida del alumno, grado/paralelo, síntoma principal (cefalea, fiebre, golpe, contusión, alergia, etc.), temperatura y signos vitales.
2. **Medicamentos y Tratamientos:**
   * Registro obligatorio de tratamientos aplicados (hielo, reposo en camilla, curación) y fármacos administrados (con verificación de consentimiento de padres).
3. **Resolución y Destino Final:**
   * Clasificación del desenlace de la atención:
     - `Regresó al aula`
     - `En reposo en camilla`
     - `Retiro a domicilio (Padres)`
4. **Interoperabilidad con Pase de Pasillo:**
   * Validación del tiempo de llegada del estudiante remitido desde el aula hacia la enfermería.
5. **Historial Cronológico de Salud:**
   * Almacenamiento persistente de las atenciones clínicas del ciclo lectivo para el informe anual de salud escolar.

---

## 📁 Archivos del Proyecto

```
SISTEMA_DE_ENFERMERIA_CBSC/
├── .clasp.json                  # Configuración de Clasp
├── appsscript.json              # Manifiesto GAS con zona horaria America/La_Paz
├── CBSC_Enfermeria_Codigo.js    # Backend: Registro de atenciones, persistencia y consultas
├── CBSC_Enfermeria_Index.html   # Vista HTML para el personal médico escolar
├── README.md                    # Documentación técnica y operacional
├── SUBIR_A_GOOGLE.bat           # Automatización de subida a Google Apps Script
└── DESCARGAR_DE_GOOGLE.bat      # Automatización de descarga desde Google
```

---

## 🛠️ Despliegue en Google Apps Script

```bash
# Sincronizar hacia Google
SUBIR_A_GOOGLE.bat
```
* **Tipo:** Aplicación Web.
* **Acceso:** Personal de Enfermería, Dirección y Gabinete Psicológico.
