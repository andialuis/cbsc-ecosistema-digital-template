# 📢 Sistema de Circulares y Comunicaciones Oficiales ISO — CBSC 2026

**Colegio Británico Santa Cruz — Santa Cruz de la Sierra, Bolivia**  
**Normas de Referencia:** ISO 9001:2015 (Cláusula 7.5 Información Documentada) | ISO 15489-1:2016 (Records Management)  
**Zona Horaria:** `America/La_Paz` (UTC-4) | **Gestión:** 2026  

---

## 1. Propósito del Sistema

Canal oficial e inalterable para la emisión, distribución, lectura y acuse de recibo conforme de:
- **Circulares Normativas Institucionales** (`CIR-CBSC-[EMISOR]-[NIVEL]-2026-NNN`).
- **Memorándums Internos** (`MEM-CBSC-[DEPTO]-2026-NNN`).
- **Comunicados Oficiales a Familias y Tutores** (`COM-CBSC-[EMISOR]-2026-NNN`).

---

## 2. Parámetros de Despliegue en Google Apps Script

- **Script ID:** `1cE7sF47a_Wq5_e9n8mQzK2p6X1r_7m` *(ver `.clasp.json`)*
- **Deployment ID Canónico:** `TU_DEPLOYMENT_ID_AQUI`
- **Versión Activa:** `@11`
- **Modo:** WebApp corporativa multi-sesión con selector universal de cuenta Google.

---

## 3. Modelo de Datos y Registro Maestro

- **Hoja Maestra:** `CBSC_CIRCULARES_COMUNICACIONES_2026`
- **Pestaña 1 — `COMUNICADOS_REGISTRO`:**
  - Control de comunicados emitidos, nivel educativo, destinatarios, nivel de urgencia (`NORMAL`, `ALTA`, `CRITICA`), fecha límite, hash de integridad, `TOTAL_DESTINATARIOS`, `TOTAL_LEIDOS` y `PORCENTAJE_LECTURA`.
- **Pestaña 2 — `ACUSES_LECTURA`:**
  - Registro conforme de cada lectura con `ID_ACUSE`, `EMAIL_DOCENTE`, `FECHA_HORA_ACUSE`, `HASH_ACUSE` (SHA-256) y `DISPOSITIVO_AGENTE`.
- **Pestaña 3 — `AUDITORIA_LOG`:**
  - Trazabilidad forense de todas las acciones del sistema.

---

## 4. Trazabilidad y Reactividad en Tiempo Real

1. **Acuse Digital Inalterable:**
   La función `marcarLecturaConforme(idComunicado, userAgent)` utiliza `LockService` atómico para evitar colisiones.
2. **Cómputo en Vivo de Cobertura:**
   Actualiza de inmediato el porcentaje de lectura en la hoja de registro y en el panel directivo sin requerir recargas ni tareas diferidas.
3. **Selector Universal de Cuenta Google:**
   Integrado con `CBSC_Account_Modal.html` para resolver de forma instantánea el cambio entre perfiles de navegador personales e institucionales.
