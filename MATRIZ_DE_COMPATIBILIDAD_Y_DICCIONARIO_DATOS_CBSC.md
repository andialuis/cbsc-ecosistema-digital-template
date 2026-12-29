# 🏛️ MATRIZ DE COMPATIBILIDAD Y DICCIONARIO DE DATOS MAESTROS
## Colegio Británico Santa Cruz &middot; Santa Cruz de la Sierra, Bolivia
**Gestión Institucional:** Ciclo Lectivo 2026  
**Zona Horaria Oficial:** `America/La_Paz` (UTC-4 - Hora Oficial del Estado Plurinacional de Bolivia)  
**Documento Oficial:** Contrato de Interfaces, Esquema de Datos y Bitácora de Transformaciones

---

## 🎯 1. Propósito y Alcance

Este documento constituye el **Contrato Canónico de Integración** entre las **52+ Hojas de Cálculo de Google** y las **15 Herramientas y Aplicaciones de Google Apps Script** del Colegio Británico Santa Cruz (CBSC).

### Reglas de Oro de Gobernanza de Datos:
1. **Trazabilidad Total:** Todo cambio estructural en cualquier hoja de cálculo (agregar columnas, renombrar encabezados, modificar formatos o reordenar pestañas) **debe ser registrado previamente en este documento**.
2. **Adaptación Simultánea en Herramientas:** Ninguna hoja de cálculo optimizada o modificada pasará a producción hasta que las herramientas que la consumen hayan sido adaptadas, probadas y certificadas al **100% de compatibilidad**.
3. **Lectura Resiliente (Dynamic Header Mapping):** Todas las herramientas del ecosistema deben migrar progresivamente al consumo dinámico por nombre de encabezado en lugar de posiciones numéricas fijas (`row[0]`, `row[2]`), garantizando inmunidad ante futuras alteraciones.

---

## 📊 2. Catálogo Canónico de Hojas de Cálculo y Diccionario de Datos

### 2.1 Padrón Central de Estudiantes (Fuente de la Verdad)
* **ID Oficial:** `TU_GOOGLE_ID_AQUI` (gid: `161399527`)
* **Rol:** Alimenta de forma cruzada a la Consola Super Admin, Pase de Pasillo, Portería, Enfermería y al Hub Central.
* **Pestaña Principal:** `Hoja1` / `Estudiantes`

| Columna Canónica | Nombre Encabezado Alternativo | Tipo de Dato | Ejemplo / Valores Válidos | Obligatorio | Consumidores Principales |
| :--- | :--- | :--- | :--- | :---: | :--- |
| **A** | `ID_ESTUDIANTE` / `CODIGO` | Alfanumérico | `CBSC-2026-0421` | Sí | Trazabilidad, Pases, Asistencias |
| **B** | `NOMBRE_COMPLETO` / `ESTUDIANTE` | Texto | `Vargas Roca, Mateo` | Sí | Todas las 15 herramientas |
| **C** | `CURSO` / `GRADO` | Texto | `4to Secundaria` | Sí | Asistencias, Hub, Filtros |
| **D** | `TURNO` | Enum | `MAÑANA` / `TARDE` | Sí | Filtros TM / TT, Apps de Asistencia |
| **E** | `CORREO_INSTITUCIONAL` / `EMAIL` | Email | `personal.02@tu-colegio.edu.bo` | Opcional | Google Workspace Admin, Alertas |
| **F** | `ESTADO` | Enum | `ACTIVO` / `RETIRADO` / `SUSPENDIDO` | Sí | Control de acceso, Filtro Padrón |
| **G** | `TUTOR_NOMBRE` | Texto | `Dr. Roberto Vargas` | Opcional | Enfermería, Portería, Retiros |
| **H** | `TUTOR_TELEFONO` | Texto / Tel | `+591 70000000` | Opcional | Enfermería (Urgencias), Portería |

#### 2.1.2 Pestaña `_NOVEDADES_HISTORIAL` (Bitácora Legal Inmutable de Movimientos)
* **Finalidad:** Auditoría judicial y ministerial de traspasos de paralelo, retiros, abandonos y reincorporaciones sin alteración de datos históricos.
* **Encabezados:**
  1. `FECHA_HORA_REGISTRO` (Timestamp oficial Bolivia `America/La_Paz`)
  2. `ID_ESTUDIANTE` (RUDE / Código institucional)
  3. `NOMBRE_ESTUDIANTE` (Apellidos y Nombres)
  4. `TIPO_NOVEDAD` (`CAMBIO_PARALELO`, `RETIRO_FORMAL`, `ABANDONO_ESCOLAR`, `REINCORPORACION`)
  5. `CURSO_ORIGEN` (Curso previo)
  6. `CURSO_DESTINO` (Nuevo paralelo o `N/A`)
  7. `FECHA_EFECTIVA` (Fecha en que rige la medida)
  8. `MOTIVO` (Causal pedagógica o administrativa)
  9. `ACTA_DOCUMENTO` (N° de Resolución / Acta de Dirección)
  10. `USUARIO_OPERADOR` (Email del usuario que ejecutó la acción)
  11. `OBSERVACIONES` (Detalle técnico de bloqueo o alta)

---

### 2.2 Hojas de Asistencias Diarias (50 Hojas de Cursos)
* **Secundaria Turno Mañana:** 18 Hojas (1ro A hasta 6to C)
* **Secundaria Turno Tarde:** 6 Hojas (1ro A hasta 6to A) + 1 Centralizador (`TU_GOOGLE_ID_AQUI`)
* **Primaria Turno Mañana:** 18 Hojas (1ro A hasta 6to C)
* **Inicial y Primaria Turno Tarde:** 8 Hojas (Inicial 1A hasta Primaria 6A)
* **Pestaña Requerida:** `Lista`

#### Estructura Canónica de la Pestaña `Lista`:
* **Filas 1 a 6:** Metadatos institucionales del curso (Nombre del curso, gestión 2026, tutor, fila de fechas).
* **Fila de Fechas (Fila 7 u 8):**
  * Columnas A a H: Encabezados fijos de estudiantes.
  * Columna I en adelante: Fechas de clases (formato `DD/MM/YYYY` o serial de fecha).
* **Columnas de Estudiantes (A-H):**
  * Col A: Número correlativo (`N°`)
  * Col B: Cédula de Identidad (`CI`)
  * Col C: Código institucional de estudiante (`CODIGO`)
  * Col D: Apellidos y Nombres (`ESTUDIANTE`)
  * Col E: Estado (`ACTIVO` / `RETIRADO`)
  * Col F: Total Faltas acumuladas
  * Col G: Total Retrasos acumulados
  * Col H: Total Licencias acumuladas
* **Valores Válidos en Celdas de Asistencia (Columna I en adelante):**
  * `P` o celda vacía: Presente
  * `F`: Falta injustificada (Alerta preventiva tras 3 consecutivas)
  * `R`: Retraso
  * `L`: Licencia justificada por Dirección / Tutor
  * `E`: Permiso de Enfermería / Salud

---

### 2.3 Sistema de Trazabilidad Holística y Bitácora Normativa (RM 0001)
* **IDs Oficiales:**
  * Hoja Índice y Corrección: `TU_GOOGLE_ID_AQUI`
  * Hoja de Bitácora Docente: `TU_GOOGLE_ID_AQUI`
* **Pestañas Requeridas:**
  * `Holistico_Sec_MAÑANA` / `BD_Alertas_MAÑANA`
  * `Holistico_Sec_TARDE` / `BD_Alertas_TARDE`
  * `Estudiantes` / `NOTAS_COMPLETAS`

| Campo Normativo | Tipo | Requisito Legal RM 0001 | Consumo en Apps |
| :--- | :--- | :--- | :--- |
| `ID_ALUMNO` | Alfanumérico | Unívoco | Cruce de bitácoras |
| `MATERIAS_REPROBADAS_1T` | Numérico / Texto | Detección de riesgo >= 2 materias | Ticket Gabinete Psicológico |
| `MATERIAS_REPROBADAS_2T` | Numérico / Texto | Detección de riesgo acumulado | Reportes Dossier Oficial |
| `APOYO_COMPLEMENTARIO` | Texto largo | Obligatorio por Ley 070 | Auditoría pedagógica |
| `ESTRATEGIAS_COMUNICACION`| Texto con fecha | Citaciones con fecha documentada | Defensa legal de retención |

#### 2.3.1 Protocolo Oficial de Estudiantes Retirados y Nomenclatura en Google Drive
* **Detección Automática:** Cruce en tiempo real entre la columna `ESTADO` (`RETIRADO`) de la nómina central y la bitácora legal inmutable `_NOVEDADES_HISTORIAL`.
* **Nomenclatura Canónica de Documentos en Drive:**
  * Formato: `[RETIRO]_[NIVEL]_[CURSO]_[TURNO]-26-[COD]-[NOMBRE]-INF_HOLISTICO-RETIRO-V1`
  * Distintivo unívoco: El prefijo `[RETIRO]_` y el sufijo `-RETIRO-V1` identifican de inmediato el archivo como expediente congelado.
* **Renombrado Atómico y Banner en Google Docs:**
  * Al consultar o sincronizar el expediente de un alumno retirado, el sistema renombra el documento existente en Drive.
  * Se inserta al inicio del cuerpo del Google Doc un banner institucional de advertencia: `⛔ EXPEDIENTE CONGELADO POR RETIRO FORMAL DEL ESTUDIANTE · GESTIÓN 2026`.
* **Semáforo y Bloqueo en Asistencias:**
  * En Trazabilidad Holística, el estudiante se clasifica como `RETIRADO` (Gris `#6B7280`, icono `⛔`).
  * En las aplicaciones de asistencia móvil y web, se bloquea el marcado diario con la etiqueta `RETIRADO`, protegiendo el historial histórico sin permitir nuevos registros.

---

### 2.4 Módulos Nuevos: Pase de Pasillo, Enfermería y Portería
Estos módulos almacenan su estado transaccional en `ScriptProperties` con control de bytes estricto (`< 7,800 bytes`), pero tienen capacidad de exportar e inicializar desde Google Sheets:

* **Pase de Pasillo Digital:** Valida contra el Padrón Central; genera eventos con: `id_pase`, `id_estudiante`, `nombre`, `curso`, `aula_origen`, `destino`, `hora_salida`, `duracion_minutos`, `estado` (`EN_PASILLO`, `DEVUELTO`, `EXCEDIDO`).
* **Enfermería CBSC Care:** Registra: `id_atencion`, `fecha_hora`, `estudiante`, `curso`, `motivo_consulta`, `sintomas`, `temperatura`, `presion`, `medicamento_administrado`, `notificar_padres`, `derivado_a`.
* **Control de Ingreso en Portería:** Registra: `id_visita`, `fecha_hora_ingreso`, `nombre_visitante`, `ci`, `telefono`, `motivo`, `personal_a_visitar`, `nro_gafete`, `placa_vehiculo`, `fecha_hora_salida`, `duracion_estancia`.

---

### 2.5 Catálogos Transversales y Parámetros Globales (`_CONFIG_PARAMETROS`)
* **Hoja Central:** Padrón Central CBSC (`TU_GOOGLE_ID_AQUI`)
* **Pestaña Canónica:** `_CONFIG_PARAMETROS` (Oculta por seguridad institucional)
* **Esquema de Columnas:** `CLAVE` (Col A) &middot; `VALOR_JSON` (Col B) &middot; `FECHA_ACTUALIZACION_BOLIVIA` (Col C) &middot; `DESCRIPCION` (Col D)
* **Protocolo de Alta Eficiencia:** Almacenado con `LockService` desde Super Admin y leído por las aplicaciones infantiles con aceleración RAM en `CacheService.getScriptCache()` por **900 segundos (15 minutos)**, eliminando la cuota de lectura de Sheets y garantizando latencia 0 ms.

| # | Clave Maestra (`CLAVE`) | Propósito y Módulos Consumidores | Formato JSON (`VALOR_JSON`) | Cantidad Inicial |
| :-: | :--- | :--- | :--- | :-: |
| **1** | `destinosPasillo` | Destinos de salida permitidos en **Pase de Pasillo Digital** | `["🚻 Baño", "📚 Biblioteca", "🧠 Gabinete Psicológico", ...]` | 10 |
| **2** | `puertasAcceso` | Garitas y portones autorizados en **Control de Portería** | `["🚪 Garita Principal (Av. Beni)", "🚗 Puerta Secundaria...", ...]` | 5 |
| **3** | `motivosVisita` | Razones institucionales válidas de ingreso en **Control de Portería** | `["Reunión con Dirección / Coordinación", "Proveedor...", ...]` | 7 |
| **4** | `departamentosDestino` | Oficinas y dependencias escolares para visitas y pases | `["Dirección General", "Coordinación Secundaria TM", ...]` | 11 |
| **5** | `motivosEnfermeria` | Síntomas y causas frecuentes para consultas en **Enfermería CBSC Care** | `["Cefalea / Dolor de cabeza", "Malestar estomacal...", ...]` | 9 |
| **6** | `destinosEnfermeria` | Disposiciones médicas finales tras atención en **Enfermería CBSC Care** | `["Regresó al aula", "En reposo en camilla", ...]` | 4 |
| **7** | `cursosEcosistema` | Nómina canónica de grados para **Asistencias, Pases, Convivencia y Enfermería** | `["Nido (TM)", "Pre-Kínder (TM)", ..., "6to Secundaria (TT)"]` | 40 |
| **8** | `estadosAsistencia` | Códigos normativos de asistencia diaria para registro docente | `["P - Presente", "F - Falta Injustificada", "FJ", "R", "L", "E"]` | 6 |
| **9** | `tiposDocumento` | Documentos de identidad admisibles en admisión y garita escolar | `["CI - Cédula de Identidad", "PASAPORTE", "DNI", "CN"]` | 4 |

---

## 🔄 3. Matriz de Trazabilidad Cruzada: Código vs Fuentes de Datos

| Archivo de Código | Módulo | Hoja que Consume / Modifica | Funciones Dependientes de la Estructura |
| :--- | :--- | :--- | :--- |
| `CBSC_Hub_Bridge.js` | Hub Central | Padrón Central (`TU_GOOGLE_ID_AQUI`) | `obtenerNominaEstudiantes()`, `verificarIntegridadPadron()` |
| `CBSC_Admin_Codigo.js` | Super Admin | Padrón Central & `_CONFIG_PARAMETROS` | `publicarCatalogosEnHojaMaestra()`, `guardarCatalogosTransversales()`, `verificarConexionPadron()` |
| `CBSC_Pasillo_Codigo.js` | Pase de Pasillo | `_CONFIG_PARAMETROS` & Padrón Central | `obtenerCatalogosPasillo()`, `obtenerDestinosPasillo()`, `obtenerEstadoPasillos()` |
| `CBSC_Porteria_Codigo.js` | Portería | `_CONFIG_PARAMETROS` & Padrón Central | `obtenerCatalogosPorteria()`, `obtenerPuertasAcceso()`, `obtenerEstadoVisitas()` |
| `CBSC_Enfermeria_Codigo.js` | Enfermería | `_CONFIG_PARAMETROS` & Padrón Central | `obtenerCatalogosEnfermeria()`, `obtenerEstadoEnfermeria()` |
| `APP DE ASISTENCIAS SECUNDARIA TM/Code.js` | Asistencia TM | 18 Hojas de Cursos Secundaria TM | `leerDatosCurso()`, `buscarInicioEstudiantes()`, `marcarAsistencia()` |
| `APP DE ASISTENCIAS SECUNDARIA TT/Code.js` | Asistencia TT | 6 Hojas de Cursos + Centralizador | `getSpreadsheet()`, `getHojaConsolidado()`, `leerDatosCurso()` |
| `APP DE ASISTENCIAS PRIMARIA TM/Code.js` | Asistencia Prim TM | 18 Hojas de Cursos Primaria TM | `leerDatosCurso()`, `actualizarTotales()` |
| `APP DE ASISTENCIAS PRIMARIA E INICIAL TT/Code.js` | Asistencia TT | 8 Hojas Inicial/Primaria TT | `leerDatosCurso()`, `guardarRegistro()` |
| `SincronizadorYDiagnosticoHolistico.js` | Trazabilidad | Hoja Índice + Bitácora Maestros | `sincronizarBitacoras()`, `diagnosticarAlumnosEnRiesgo()` |

---

## 📝 4. Bitácora de Transformaciones y Control de Cambios (Changelog de Esquemas)

A partir de esta auditoría, cualquier cambio que se proponga en las hojas de cálculo se registrará en la siguiente tabla antes de su implementación:

| ID Cambio | Fecha (UTC-4) | Hoja Afectada | Estructura Anterior (Before) | Estructura Nueva (After) | Herramientas Impactadas | Adaptación en Código | Estado |
| :---: | :---: | :--- | :--- | :--- | :--- | :--- | :---: |
| **CHG-001** | *2026-09-24* | Padrón Central | Encabezados en fila 1 sin estandarizar mayúsculas (`Nombre`, `curso`, `Turno`). | Encabezados canónicos estandarizados (`NOMBRE_COMPLETO`, `CURSO`, `TURNO`, `ESTADO`). | `CBSC_Hub_Bridge.js`, `CBSC_Admin_Codigo.js` | Implementado Dynamic Header Mapping tolerante a mayúsculas y acentos. | ✅ **COMPATIBLE 100%** |
| **CHG-002** | *Pendiente* | Hojas de Asistencias | Celdas vacías innecesarias (filas 100 a 500 vacías en cada curso). | Poda de filas no utilizadas más allá de 5 filas de reserva. | Scripts de asistencia TM y TT | Ajuste de rangos dinámicos `getLastRow()`. | ⏳ *En Staging* |
| **CHG-003** | *Pendiente* | Trazabilidad Holística | Nombres de pestaña variables (`Holistico_Sec_MAÑANA` vs `BD_Alertas_MAÑANA`). | Estandarización unificada con alias de compatibilidad automática. | `SincronizadorYDiagnosticoHolistico.js` | Soporte de array de alias `PESTANAS_SYNC`. | ⏳ *En Staging* |
| **CHG-004** | *2026-09-24* | 50 Hojas de Cursos (Sec/Prim/Ini) | Índices de columnas fijos cableados en código (`col 2=RUDE`, `col 3=Paterno`, `col 8=Fecha`). | Detección dinámica y tolerante a fallos (`detectarIndicesColumnasCurso`). | Asistencia Sec TM, Sec TT, Prim TM, Prim/Ini TT | Integración de `detectarIndicesColumnasCurso()` y búsqueda dual `(fila[2] \|\| fila[1])`. | ✅ **COMPATIBLE 100%** |
| **CHG-005** | *2026-09-24* | Padrón Central (`_CONFIG_PARAMETROS`) | Catálogos dispersos y hardcodeados en HTML/JS de cada app infantil. | Centralización y sincronización de 9 catálogos transversales canónicos gobernados desde Super Admin. | Consola Super Admin, Pase de Pasillo, Portería, Enfermería | Implementado motor `CacheService` (15 min) y vinculación dinámica a inputs y selects en todas las apps. | ✅ **COMPATIBLE 100%** |
| **CHG-006** | *2026-09-24* | 50 Hojas de Cursos y Centralizadores | Códigos `FJ` (Falta Justificada) y `E` (Enfermería) ignorados en conteo y borrados en guardado móvil. | Reconocimiento universal de códigos `["F", "R", "L", "FJ", "E", "A"]` en todas las apps y blindaje de sobreescritura. | Asistencias Sec TM/TT, Prim TM/TT, Asistencia Móvil Docente, Inicial | Integración de `celdaNorm` con `FJ`/`E` en `construirRegistroEstudiantes` y array `CODIGOS_VALIDOS` en guardado. | ✅ **COMPATIBLE 100%** |
| **CHG-007** | *2026-09-24* | Centralizador Secundaria TT e Índice Holístico | Trazabilidad Holística apuntaba a Primaria TT para Secundaria TT (sin datos). Convivencia sin ID por defecto. | Enrutamiento cuádruple exacto (TM Sec/Prim, TT Sec/Prim) y default canonical `TU_GOOGLE_ID_AQUI`. | Trazabilidad Holística, Convivencia Escolar ARS | Constante `ID_ASISTENCIA_SEC_TT`, bifurcación `_procesarAsistenciaEnMemoria` y pre-indexación de 4 consolidados. | ✅ **COMPATIBLE 100%** |
| **CHG-008** | *2026-09-24* | Gobernanza de Cuentas y Accesos | Bloqueo "Acceso Restringido" a usuarios con dominio oficial `@britanico.edu.bo` (solo aceptaba `@colegiobritanico.edu.bo`). | Interoperabilidad dual 100% transparente para ambos dominios institucionales y fallbacks de sesión. | 4 Apps de Asistencias, Admisiones 2027 v2 | Implementado motor `esUsuarioAutorizado` y `normalizarDominio` en todas las comprobaciones de acceso. | ✅ **COMPATIBLE 100%** |
| **CHG-009** | *2026-09-24* | Padrón Central y 50 Cursos (`_NOVEDADES_HISTORIAL`) | Riesgo de destrucción de datos y pérdida de enlaces históricos de asistencia al cambiar de paralelo o retirar estudiantes. | Política de no-destrucción y continuidad histórica: bloqueo con nota en curso anterior, alta con fecha en nuevo curso y bitácora legal inmutable. | Padrón Central, 50 Hojas de Cursos, Caja de Herramientas Hub | Creada WebApp `GESTOR_PADRON_LISTA_NUBE_CBSC` con propagación celular, notas explicativas y pestaña `_NOVEDADES_HISTORIAL`. | ✅ **COMPATIBLE 100%** |

---

## 🛡️ 5. Guía Técnica para Ingenieros y Scripts: Patrón "Dynamic Header Mapping"

Para blindar las herramientas ante cualquier reordenamiento o agregado de columnas en Google Sheets, **todo código nuevo o modificado debe aplicar este patrón**:

```javascript
/**
 * Lee una hoja de cálculo y genera objetos dinámicos basados en sus encabezados.
 * Es 100% inmune a cambios de posición de columnas o agregado de nuevos campos.
 * 
 * @param {Sheet} hoja Hoja de Google Sheets.
 * @param {Array<string>} encabezadosObligatorios Lista de columnas indispensables.
 * @return {Array<Object>} Lista de registros indexados por nombre de columna.
 */
function leerHojaResilientePorEncabezados(hoja, encabezadosObligatorios) {
  var datos = hoja.getDataRange().getValues();
  if (!datos || datos.length < 2) return [];

  // Mapear encabezados de la fila 1 normalizados a MAYÚSCULAS
  var mapaIndices = {};
  var filaEncabezados = datos[0];
  for (var c = 0; c < filaEncabezados.length; c++) {
    var key = (filaEncabezados[c] || "").toString().trim().toUpperCase().replace(/\s+/g, "_");
    if (key) mapaIndices[key] = c;
  }

  // Verificar campos obligatorios
  if (encabezadosObligatorios) {
    for (var i = 0; i < encabezadosObligatorios.length; i++) {
      var req = encabezadosObligatorios[i].toUpperCase().replace(/\s+/g, "_");
      if (typeof mapaIndices[req] === "undefined") {
        console.warn("Columna esperada no encontrada en la hoja: " + req);
      }
    }
  }

  // Transformar filas de datos en objetos
  var registros = [];
  for (var r = 1; r < datos.length; r++) {
    var fila = datos[r];
    var obj = { _filaNumero: r + 1 };
    
    for (var prop in mapaIndices) {
      obj[prop] = fila[mapaIndices[prop]];
    }
    
    // Ignorar filas totalmente vacías
    var tieneDatos = Object.keys(obj).some(function(k) {
      return k !== "_filaNumero" && obj[k] !== "" && obj[k] !== null && typeof obj[k] !== "undefined";
    });
    
    if (tieneDatos) registros.push(obj);
  }

  return registros;
}
```

---

## 🔒 6. Aprobación y Certificación de Compatibilidad

* **Responsable Técnico:** Antigravity AI Engine & Gobernanza Digital CBSC.
* **Supervisión Institucional:** Super Administrador & Directorio CBSC (Santa Cruz de la Sierra).
* **Criterio de Despliegue:** Ninguna versión de hoja o script pasará a producción sin haber completado la verificación de compatibilidad documentada en la Sección 4.
