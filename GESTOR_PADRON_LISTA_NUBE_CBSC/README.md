# 🏛️ Gestor Central de Padrón y Novedades de Matrícula — CBSC 2026

**Colegio Británico Santa Cruz — Santa Cruz de la Sierra, Bolivia**  
**Sede Oficial:** `America/La_Paz` (UTC-4) | **Ciclo Escolar:** 2026  

---

## 1. Misión del Sistema

El **Gestor Central de Padrón** es la fuente única de verdad (*Single Source of Truth - SSOT*) de la población estudiantil del Colegio Británico Santa Cruz. Administra:
- Altas y bajas oficiales de matrícula.
- Cambios de curso y paralelo en tiempo real.
- Registro de retiros voluntarios y abandonos de gestión.
- Reincorporaciones y resoluciones administrativas.
- Repositorio histórico para consultas de Enfermería, Portería, Asistencia y Trazabilidad Holística.

---

## 2. Parámetros de Despliegue en Google Apps Script

- **Script ID:** `1w994V7_z6b8a8j1K0l7q1m8v9n3p5r7` *(ver `.clasp.json`)*
- **Deployment ID Canónico:** `TU_DEPLOYMENT_ID_AQUI`
- **Versión Activa:** `@7`
- **Integraciones UI:** `CBSC_Account_Modal`, `CBSC_App_Launcher`, `CBSC_Help_Tutorial` y `CBSC_Design_Tokens`.

---

## 3. Hoja Maestra del Padrón Central

- **ID Canónico:** `TU_GOOGLE_ID_AQUI`
- **Pestañas Clave:**
  - `_PADRON_CENTRAL`: Nómina activa unificada (RUDE, ID Alumno, Apellidos, Nombres, Turno, Nivel, Curso, Paralelo, Tutor, Teléfono).
  - `_HISTORIAL_ATENCIONES_ENFERMERIA`: Registro clínico e incidencias de salud escolar con autorizaciones de salida médica a domicilio.
  - `_HISTORIAL_PASES_PASILLO`: Monitoreo en vivo de salidas del aula por motivos de baño, salud o trámites.
  - `_BITACORA_MATRICULA`: Historial inmutable de cambios de estado y traslados de paralelo.

---

## 4. Gobernanza y Seguridad RBAC

Solo personal directivo, secretaría y administración general tienen privilegios de modificación de matrículas. Los sistemas satélites consumen la información en modo de solo lectura o añaden registros a las bitácoras especializadas mediante contratos de datos protegidos por `LockService`.
