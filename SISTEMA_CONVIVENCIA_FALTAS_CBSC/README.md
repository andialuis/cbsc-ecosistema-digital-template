# ⚖️ SISTEMA DE CONVIVENCIA Y REGISTRO DE FALTAS DISCIPLINARIAS — CBSC 2026

> Sistema oficial de registro, seguimiento y gestión de incidentes disciplinarios del **Colegio Británico Santa Cruz**.
> Base legal: **Régimen Disciplinario Estudiantil CBSC 2026, Art. 3-9** y **Protocolo de Prevención de Violencia — MINEDU Bolivia**.

---

## 📋 Jerarquía de Faltas (Art. 3, Reglamento CBSC 2026)

| Nivel | Tipo | Sanción | Norma |
|-------|------|---------|-------|
| 🟡 **Nivel I** | Faltas Leves | Amonestación verbal + acción restaurativa inmediata | Art. 4, Reg. CBSC 2026 |
| 🟠 **Nivel II** | Faltas Graves | Amonestación escrita + citación padres + Compromiso de Mejora Conductual | Art. 5, Reg. CBSC 2026 |
| 🔴 **Nivel III** | Faltas Muy Graves | Suspensión 1-5 días hábiles + acciones restaurativas integrales + notif. DNA | Art. 6, Reg. CBSC 2026 |
| ⚫ **Nivel IV** | Faltas Gravísimas / Tipo Penal | Retiro Definitivo + remisión a autoridades policiales/judiciales | Art. 7, Reg. CBSC 2026; Ley 548, CP Bolivia, Ley 1636 |

---

## 🏗️ Estructura del Proyecto

```
SISTEMA_CONVIVENCIA_FALTAS_CBSC/
├── appsscript.json          Manifiesto GAS (permisos OAuth)
├── .clasp.json              Configuración clasp (scriptId)
├── Codigo.js                Backend GAS — Backend, rutas HTTP, endpoints RPC
├── FaltasApp.html           Frontend SPA — 3 páginas: Registro / Expedientes / Reportes
├── SUBIR_A_GOOGLE.bat       Script automatizado de despliegue vía clasp
└── README.md                Este archivo
```

---

## 🌐 Páginas de la Aplicación Web

### `?page=registro` (por defecto)
**Formulario de Nuevo Incidente Disciplinario**
- Selección visual del nivel de falta (tarjetas con descripción del reglamento)
- Dropdown dinámico de conductas según nivel (38 conductas tipificadas del Reglamento CBSC 2026)
- Datos del estudiante: nombre, CI, curso, paralelo, nivel educativo, turno
- Descripción narrativa del incidente
- Testigos y adjuntos/evidencias (URL)
- Banner de alerta automático para Nivel III y IV (Protocolo de Violencia)
- Checkboxes de notificación: Protocolo de Violencia, Padres, DNA/Autoridades
- Generación automática de la medida formativa según nivel seleccionado
- Botón de guardar con validaciones completas

### `?page=expedientes`
**Historial Disciplinario por Estudiante**
- Búsqueda por nombre o CI
- Tarjeta resumen con contadores por nivel y semáforo de riesgo (🟢🟡🟠🔴)
- Timeline cronológico de todos los incidentes
- Botón para generar informe oficial en Google Docs

### `?page=reportes`
**Dashboard Estadístico Mensual**
- KPIs: Total, Leves, Graves, Muy Graves, Gravísimas
- Top 5 conductas más registradas (barras CSS)
- Top cursos con más incidencias (barras CSS)
- Alertas automáticas:
  - 🔴 CRÍTICO: Estudiantes con falta Muy Grave o Gravísima activa
  - 🟡 ATENCIÓN: Estudiantes con ≥2 faltas Graves (próximos a escalar)
- Exportar CSV del mes

---

## 🗃️ Estructura de Datos (Google Sheets)

### Hoja: `REGISTRO_FALTAS`
| Campo | Descripción |
|-------|-------------|
| ID_REGISTRO | Formato: FALTA-AAAA-NNNN (ej: FALTA-2026-0042) |
| FECHA_HORA | ISO 8601 en zona America/La_Paz (UTC-4) |
| NIVEL | LEVE / GRAVE / MUY GRAVE / GRAVÍSIMA |
| CODIGO_CONDUCTA | Código del catálogo (ej: G-04 para Bullying) |
| CONDUCTA_DESCRIPCION | Descripción completa de la conducta tipificada |
| DESCRIPCION_NARRATIVA | Descripción narrativa del incidente escrita por el docente |
| ESTUDIANTE_NOMBRE | Nombre completo del estudiante |
| ESTUDIANTE_CI | CI o código de estudiante |
| CURSO | Curso del estudiante |
| PARALELO | Paralelo (A, B, C, D) |
| NIVEL_EDUCATIVO | Inicial / Primaria / Secundaria |
| TURNO | Mañana (TM) / Tarde (TT) |
| DOCENTE_REPORTER | Email del docente que reporta |
| MEDIDA_APLICADA | Medida formativa o sanción aplicada |
| PROTOCOLO_VIOLENCIA | SÍ / NO |
| NOTIF_PADRES | SÍ / NO |
| NOTIF_DNA | SÍ / NO |
| TESTIGOS | Nombres de testigos |
| ADJUNTO_URL | URL de evidencia en Google Drive |
| ESTADO | ACTIVO / CERRADO / APELADO |
| APROBADO_POR | Email del directivo que aprueba (en faltas graves+) |
| FECHA_ACTUALIZACION | Última actualización |

### Hoja: `CATALOGO_CONDUCTAS`
Contiene las 38+ conductas tipificadas del Reglamento CBSC 2026 clasificadas por nivel, con código, descripción, sanción default y norma aplicable.

### Hoja: `AUDITORIA_LOG`
Registro de todas las acciones realizadas en el sistema (creaciones, modificaciones, generación de informes).

---

## 🚀 Instalación y Despliegue

### Paso 1: Crear proyecto en Google Apps Script
```bash
cd "c:\Users\RcRd.03\Desktop\mis app script\SISTEMA_CONVIVENCIA_FALTAS_CBSC"
& 'C:\Users\RcRd.03\AppData\Roaming\npm\clasp.cmd' create --title "CBSC - Convivencia y Faltas" --type webapp
```

### Paso 2: Copiar el scriptId al Hub Config
Después de `clasp create`, actualiza el campo `scriptId` en:
- `SISTEMA_CONVIVENCIA_FALTAS_CBSC\.clasp.json`
- `CAJA_DE_HERRAMIENTAS_CBSC\CBSC_Hub_Config.js` → tool id `convivencia_faltas`

### Paso 3: Subir archivos
```bash
& 'C:\Users\RcRd.03\AppData\Roaming\npm\clasp.cmd' push -f
```
O doble clic en `SUBIR_A_GOOGLE.bat`

### Paso 4: Desplegar Web App
```bash
& 'C:\Users\RcRd.03\AppData\Roaming\npm\clasp.cmd' deploy -d "CBSC Convivencia Faltas v1.0"
```

### Paso 5: Actualizar urlPredeterminada en Hub Config
Copia la URL del deployment y actualiza el campo `urlPredeterminada` de `convivencia_faltas` en `CBSC_Hub_Config.js`, luego redespliega el Hub.

---

## 🔗 Integración con el Ecosistema CBSC

| Sistema | Integración |
|---------|-------------|
| **CAJA_DE_HERRAMIENTAS_CBSC** | Herramienta #17 en el catálogo (categoría: Convivencia & Disciplina) |
| **GESTOR_PADRON_LISTA_NUBE_CBSC** | SpreadsheetId del padrón para búsqueda de estudiantes |
| **SISTEMA DE CONVIVENCIA ESCOLAR** | Datos de BD_CONVIVENCIA_HOLISTICA (sociometría ARS) |
| **SISTEMA DE TRAZABILIDAD HOLÍSTICA** | Cruce de faltas con conducta SER/DECIDIR en dimensiones |
| **SISTEMA_DE_ENFERMERIA_CBSC** | Alertas de casos con violencia física que requieren atención médica |
| **CONSOLA_SUPER_ADMIN_CBSC** | Administración de roles y permisos del sistema |

---

## 🔐 Roles y Permisos

| Rol | Puede Registrar | Ver Expedientes | Ver Reportes | Generar Informes |
|-----|:---:|:---:|:---:|:---:|
| SUPER_ADMIN | ✅ | ✅ | ✅ | ✅ |
| DIRECTIVOS | ✅ | ✅ | ✅ | ✅ |
| PSICOLOGIA | ✅ | ✅ | ✅ | ✅ |
| DOCENTES | ✅ (solo sus registros) | ✅ (solo sus cursos) | Vista limitada | ❌ |

---

## ⚖️ Marco Legal

- **Reglamento Disciplinario Estudiantil CBSC 2026, Art. 3-9**
- **Protocolo de Prevención, Actuación y Denuncia en casos de Violencia — MINEDU Bolivia**
- **Ley N° 548** — Código Niña, Niño y Adolescente
- **Ley N° 348** — Integral para Garantizar a las Mujeres una Vida Libre de Violencia
- **Ley N° 045** — Contra el Racismo y toda Forma de Discriminación
- **Ley N° 1636** — Delitos contra la Libertad Sexual
- **Código Penal Boliviano** — Art. 270-271 (Lesiones), Art. 308 (Violación)
- **Resolución Ministerial 001/2026** — Normas Generales para la Gestión Educativa (uso de celulares)

---

## 🎨 Diseño

- **Paleta**: Navy `#0A2540` | Gold `#D4AF37` | Dark Mode `#07121E`
- **Fuentes**: Cinzel (titulares) + Outfit (cuerpo)
- **Iconos**: Font Awesome 6.x
- **Accesibilidad**: WCAG 2.1 — Dark Mode, A+ selector de fuente, 44px touch targets
- **Responsive**: Mobile-first, compatible con smartphones y tablets

---

*Desarrollado para el Colegio Británico Santa Cruz — CBSC 2026*
*Sistema integrado al ecosistema CBSC via CAJA_DE_HERRAMIENTAS_CBSC (Hub Central)*
