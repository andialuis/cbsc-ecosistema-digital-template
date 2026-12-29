# 📱 App de Asistencias Móvil y Retrasos Docente — CBSC 2026

**Colegio Británico Santa Cruz — Santa Cruz de la Sierra, Bolivia**  
**Sede Oficial:** `America/La_Paz` (UTC-4) | **Gestión:** 2026  
**Enfoque de Diseño:** Mobile First / Progressive Web App (PWA) / Ultra-Baja Latencia  

---

## 1. Misión y Experiencia de Usuario

La **App de Asistencias Móvil Docente** es la herramienta táctil de primera línea diseñada para que los profesores del Colegio Británico Santa Cruz registren la asistencia de sus estudiantes en menos de 10 segundos al iniciar cada período académico:
- **Botón "Marcar Todos Asistieron":** Registra presentes a todo el curso en 1 solo tap.
- **Selector de Estados:** Presente (**P**), Retraso (**R**), Falta Justificada (**FJ**), Falta Injustificada (**F**), Permiso Médico/Enfermería (**E**).
- **Modo Regencia / Retrasos en Puerta:** Buscador instantáneo con teclado predictivo para registrar a estudiantes rezagados en el portón de entrada o pasillo en 1 segundo.
- **Feedback Háptico y Visual:** Confirmación explícita con ventana modal de doble escritura asentada en la hoja del curso y en el **Master Ledger Central**.

---

## 2. Parámetros de Despliegue en Google Apps Script

- **Script ID:** `1w3qZ654_b7M1k9p8Q0L7v5r2N4j6K8x` *(ver `.clasp.json`)*
- **Deployment ID Canónico:** `TU_DEPLOYMENT_ID_AQUI`
- **Versión Activa:** `@46`
- **PWA Ready:** Compatible con instalación en pantalla de inicio en Android (Chrome) e iOS (Safari), manifest.json embebido y tema corporativo `#1a237e`.

---

## 3. Arquitectura de Escritura Atómica e Inmediata

1. **Destino 1 — Hoja Individual de Curso:**
   Resuelve el ID de la hoja del grado y escribe la columna de la fecha correspondiente.
2. **Destino 2 — Master Ledger Central (`CBSC_MASTER_ASISTENCIAS_2026`):**
   - ID: `TU_GOOGLE_ID_AQUI`
   - Pestaña `ASISTENCIA_DIARIA`: Registro atómico mediante `LockService` (15s).
   - Pestaña `VISTA_ACUMULADOS`: Actualización incremental en caliente mediante `CBSC_Asistencia_ActualizarAcumuladosLote_` en el mismo segundo del guardado.
3. **Resiliencia ante Fallos de Red:**
   Cola transaccional y reintentos automáticos para evitar duplicaciones o pérdidas de datos en horas pico de conectividad.
