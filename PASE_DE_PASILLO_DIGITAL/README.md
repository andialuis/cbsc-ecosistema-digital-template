# 🎟️ PASE DE PASILLO DIGITAL (HALL PASS) — CBSC 2026
## Sistema de Control de Aforo y Salidas de Aula en Tiempo Real
### Colegio Británico Santa Cruz &middot; Santa Cruz de la Sierra, Bolivia

Herramienta móvil y de escritorio diseñada para docentes de aula y coordinadores del **Colegio Británico Santa Cruz (CBSC)**. Automatiza el permiso de salida transitoria del aula (baños, casilleros, coordinación, enfermería, biblioteca), previene aglomeraciones en pasillos mediante control de aforo por curso y registra el tiempo exacto de permanencia fuera del aula.

---

## 📍 Parámetros del Sistema
* **Sede:** Santa Cruz de la Sierra, Bolivia
* **Zona Horaria:** `America/La_Paz` (UTC-4)
* **Tiempo Sugerido de Retorno:** 7 minutos
* **Aforo Máximo Simultáneo:** 2 alumnos por curso

---

## 🚀 Funcionalidades Principales

1. **Emisión Ágil en Aula:**
   * El docente selecciona el estudiante, curso y destino en 2 pasos desde su smartphone, tablet de aula o computadora.
2. **Cronómetro en Vivo:**
   * Contador visual del tiempo transcurrido por cada alumno. Si el estudiante excede los 7 minutos, el pase se resalta automáticamente en color rojo con estado de alerta.
3. **Control Inteligente de Aforo:**
   * Bloqueo preventivo de nuevas emisiones si ya hay 2 estudiantes del mismo curso fuera del aula.
4. **Confirmación de Retorno:**
   * Con un solo toque en "Regresó", el pase se cierra y se calcula la duración exacta de la salida.
5. **Historial de Salidas:**
   * Trazabilidad persistente de las últimas 150 salidas para detectar patrones de evasión o necesidades médicas reiteradas.

---

## 📁 Archivos del Proyecto

```
PASE_DE_PASILLO_DIGITAL/
├── .clasp.json               # Configuración de Clasp
├── appsscript.json           # Manifiesto GAS con zona horaria America/La_Paz
├── CBSC_Pasillo_Codigo.js    # Backend: Lógica de emisión, cronómetro, aforo y retorno
├── CBSC_Pasillo_Index.html   # Vista HTML responsiva para docentes y tablets
├── README.md                 # Documentación técnica y operacional
├── SUBIR_A_GOOGLE.bat        # Automatización de despliegue a Google
└── DESCARGAR_DE_GOOGLE.bat   # Automatización de descarga de Google
```

---

## 🛠️ Despliegue en Google Apps Script

```bash
# Sincronizar hacia Google
SUBIR_A_GOOGLE.bat
```
* **Tipo:** Aplicación Web.
* **Acceso:** Usuarios del dominio `@tu-colegio.edu.bo`.
