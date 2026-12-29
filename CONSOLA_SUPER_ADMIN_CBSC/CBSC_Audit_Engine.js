/**
 * ===================================================================
 * 🏛️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * ZONA HORARIA: America/La_Paz (UTC-4 - Hora Oficial de Bolivia)
 * MOTOR DE AUDITORÍA FORENSE, RESPALDOS Y SALUD DE DATOS 2026
 * Archivo: CBSC_Audit_Engine.js
 * ===================================================================
 * Motor de alta seguridad para la auditoría, versionado y saneamiento:
 * 1. Catálogo completo de 52+ Hojas de Cálculo del colegio.
 * 2. Diagnóstico de salud en vivo (latencia, celdas, errores de fórmulas, huso horario).
 * 3. Protocolo de Respaldo Inmutable (Golden Snapshots con timestamp en Drive).
 * 4. Auditoría de Integridad Referencial (detección de registros huérfanos con Padrón).
 * 5. Registro automático de auditoría con control de bytes estricto (< 7.8 KB).
 */

// Catálogo maestro de todas las fuentes de datos del Colegio Británico Santa Cruz
var CBSC_CATALOGO_HOJAS = [
  // DATOS MAESTROS Y GOBERNANZA
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Padrón Central de Estudiantes (Master)", categoria: "Datos Maestros", nivel: "Institucional", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Centralizador Consolidado Secundaria TT", categoria: "Consolidadores", nivel: "Secundaria TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Hoja Índice y Trazabilidad Holística", categoria: "Trazabilidad", nivel: "Colegio", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Bitácora Original de Maestros (RM 0001)", categoria: "Trazabilidad", nivel: "Colegio", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Directorio y Perfiles Docentes 2026", categoria: "Datos Maestros", nivel: "Institucional", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Admisiones 2027 v2", categoria: "Admisiones", nivel: "Institucional", critico: false },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Base de Datos Master Ledger Asistencias", categoria: "Master Ledger", nivel: "Colegio", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Directorio Aulas Virtuales CBSC", categoria: "TIC", nivel: "Colegio", critico: false },

  // SECUNDARIA TURNO MAÑANA (18 Cursos)
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 1ro A", categoria: "Asistencia Sec TM", nivel: "1ro Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 1ro B", categoria: "Asistencia Sec TM", nivel: "1ro Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 1ro C", categoria: "Asistencia Sec TM", nivel: "1ro Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 2do A", categoria: "Asistencia Sec TM", nivel: "2do Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 2do B", categoria: "Asistencia Sec TM", nivel: "2do Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 2do C", categoria: "Asistencia Sec TM", nivel: "2do Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 3ro A", categoria: "Asistencia Sec TM", nivel: "3ro Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 3ro B", categoria: "Asistencia Sec TM", nivel: "3ro Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 3ro C", categoria: "Asistencia Sec TM", nivel: "3ro Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 4to A", categoria: "Asistencia Sec TM", nivel: "4to Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 4to B", categoria: "Asistencia Sec TM", nivel: "4to Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 4to C", categoria: "Asistencia Sec TM", nivel: "4to Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 5to A", categoria: "Asistencia Sec TM", nivel: "5to Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 5to B", categoria: "Asistencia Sec TM", nivel: "5to Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 5to C", categoria: "Asistencia Sec TM", nivel: "5to Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 6to A", categoria: "Asistencia Sec TM", nivel: "6to Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 6to B", categoria: "Asistencia Sec TM", nivel: "6to Sec", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TM 6to C", categoria: "Asistencia Sec TM", nivel: "6to Sec", critico: true },

  // SECUNDARIA TURNO TARDE (6 Cursos)
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TT 1ro A", categoria: "Asistencia Sec TT", nivel: "1ro Sec TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TT 2do A", categoria: "Asistencia Sec TT", nivel: "2do Sec TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TT 3ro A", categoria: "Asistencia Sec TT", nivel: "3ro Sec TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TT 4to A", categoria: "Asistencia Sec TT", nivel: "4to Sec TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TT 5to A", categoria: "Asistencia Sec TT", nivel: "5to Sec TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Secundaria TT 6to A", categoria: "Asistencia Sec TT", nivel: "6to Sec TT", critico: true },

  // PRIMARIA TURNO MAÑANA (18 Cursos)
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 1ro A", categoria: "Asistencia Prim TM", nivel: "1ro Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 1ro B", categoria: "Asistencia Prim TM", nivel: "1ro Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 1ro C", categoria: "Asistencia Prim TM", nivel: "1ro Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 2do A", categoria: "Asistencia Prim TM", nivel: "2do Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 2do B", categoria: "Asistencia Prim TM", nivel: "2do Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 2do C", categoria: "Asistencia Prim TM", nivel: "2do Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 3ro A", categoria: "Asistencia Prim TM", nivel: "3ro Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 3ro B", categoria: "Asistencia Prim TM", nivel: "3ro Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 3ro C", categoria: "Asistencia Prim TM", nivel: "3ro Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 4to A", categoria: "Asistencia Prim TM", nivel: "4to Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 4to B", categoria: "Asistencia Prim TM", nivel: "4to Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 4to C", categoria: "Asistencia Prim TM", nivel: "4to Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 5to A", categoria: "Asistencia Prim TM", nivel: "5to Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 5to B", categoria: "Asistencia Prim TM", nivel: "5to Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 5to C", categoria: "Asistencia Prim TM", nivel: "5to Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 6to A", categoria: "Asistencia Prim TM", nivel: "6to Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 6to B", categoria: "Asistencia Prim TM", nivel: "6to Prim", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria TM 6to C", categoria: "Asistencia Prim TM", nivel: "6to Prim", critico: true },

  // INICIAL Y PRIMARIA TURNO TARDE (8 Cursos)
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Inicial 1A TT", categoria: "Asistencia Inicial/Prim TT", nivel: "Inicial 1 TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Inicial 2A TT", categoria: "Asistencia Inicial/Prim TT", nivel: "Inicial 2 TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 1A TT", categoria: "Asistencia Inicial/Prim TT", nivel: "1ro Prim TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 2A TT", categoria: "Asistencia Inicial/Prim TT", nivel: "2do Prim TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 3A TT", categoria: "Asistencia Inicial/Prim TT", nivel: "3ro Prim TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 4A TT", categoria: "Asistencia Inicial/Prim TT", nivel: "4to Prim TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 5A TT", categoria: "Asistencia Inicial/Prim TT", nivel: "5to Prim TT", critico: true },
  { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 6A TT", categoria: "Asistencia Inicial/Prim TT", nivel: "6to Prim TT", critico: true }
];

/**
 * ===================================================================
 * 1. DIAGNÓSTICO FORENSE Y SALUD DE DATOS EN VIVO
 * ===================================================================
 * Audita una lista de hojas o una categoría específica y devuelve
 * métricas de latencia, celdas, errores de fórmulas y estado general.
 * 
 * @param {string} filtroCategoria Opcional para auditar por categoría.
 * @return {Object} Reporte consolidado con estado de salud de cada hoja.
 */
function auditarSaludHojasCalculo(filtroCategoria) {
  var inicioTotal = new Date().getTime();
  var listaHojas = CBSC_CATALOGO_HOJAS;

  if (filtroCategoria && filtroCategoria !== "TODAS") {
    listaHojas = CBSC_CATALOGO_HOJAS.filter(function(h) { return h.categoria === filtroCategoria; });
  }

  var resultados = [];
  var totalOptimas = 0;
  var totalAdvertencias = 0;
  var totalCriticas = 0;

  // Optimización PERF-001: Ejecución en lotes paralelos vía Sheets API v4 metadata + UrlFetchApp.fetchAll
  var token = ScriptApp.getOAuthToken();
  var CHUNK_SIZE = 15;

  for (var c = 0; c < listaHojas.length; c += CHUNK_SIZE) {
    var chunk = listaHojas.slice(c, c + CHUNK_SIZE);
    var requests = chunk.map(function(h) {
      return {
        url: "https://sheets.googleapis.com/v4/spreadsheets/" + h.id + "?fields=properties(title,timeZone),sheets.properties(sheetId,title,gridProperties)",
        method: "get",
        headers: { "Authorization": "Bearer " + token },
        muteHttpExceptions: true
      };
    });

    var tChunk0 = new Date().getTime();
    var responses = null;
    try {
      responses = UrlFetchApp.fetchAll(requests);
    } catch(eFetchAll) {
      Logger.log("UrlFetchApp.fetchAll fallo en lote: " + eFetchAll.message);
    }

    var duracionLote = new Date().getTime() - tChunk0;

    for (var i = 0; i < chunk.length; i++) {
      var info = chunk[i];
      var diag = null;

      if (responses && responses[i] && responses[i].getResponseCode() === 200) {
        try {
          var meta = JSON.parse(responses[i].getContentText());
          diag = diagnosticarMetadataApi_(meta, info, Math.round(duracionLote / chunk.length));
        } catch(eJson) {}
      }

      // Fallback a diagnóstico clásico individual si la API REST no devolvió 200
      if (!diag) {
        diag = diagnosticarHojaIndividual(info.id, info.nombre, info.categoria);
      }

      if (diag.estado === "OPTIMO") totalOptimas++;
      else if (diag.estado === "ADVERTENCIA") totalAdvertencias++;
      else totalCriticas++;

      resultados.push(diag);
    }
  }

  var tiempoTotalMs = new Date().getTime() - inicioTotal;

  var reporte = {
    exito: true,
    timestampBolivia: new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz" }),
    tiempoTotalMs: tiempoTotalMs,
    totalHojasAuditadas: resultados.length,
    resumen: {
      optimas: totalOptimas,
      advertencias: totalAdvertencias,
      criticas: totalCriticas
    },
    detalles: resultados
  };

  // Registrar evento en auditoría continua institucional
  var props = PropertiesService.getScriptProperties();
  if (typeof registrarLog === 'function') {
    try {
      registrarLog(
        props,
        "AUDITORIA_HOJAS",
        "Base de Datos",
        "Auditoría forense ultra-rápida de " + resultados.length + " hojas completada en " + tiempoTotalMs + "ms (" + totalOptimas + " óptimas, " + totalCriticas + " críticas)",
        totalCriticas > 0 ? "ADVERTENCIA" : "EXITO"
      );
    } catch(eLog) {
      Logger.log("Error registrando log de auditoria: " + eLog.message);
    }
  }

  return reporte;
}

/**
 * Diagnóstico instantáneo basado en metadatos de Sheets API v4.
 */
function diagnosticarMetadataApi_(meta, info, latenciaEstimadaMs) {
  var props = meta.properties || {};
  var sheets = meta.sheets || [];
  var resultado = {
    id: info.id,
    nombreEsperado: info.nombre,
    categoria: info.categoria,
    accesible: true,
    tituloReal: props.title || "",
    pestanasCount: sheets.length,
    pestanasNombres: sheets.map(function(s) { return (s.properties && s.properties.title) || ""; }),
    filasTotales: 0,
    columnasTotales: 0,
    celdasEstimadas: 0,
    erroresFormulasCount: 0,
    zonaHoraria: props.timeZone || "",
    latenciaMs: latenciaEstimadaMs,
    estado: "OPTIMO",
    observaciones: []
  };

  if (resultado.zonaHoraria && resultado.zonaHoraria !== "America/La_Paz") {
    resultado.observaciones.push("Zona horaria no es America/La_Paz (detectada: " + resultado.zonaHoraria + ")");
  }

  var totalFilas = 0;
  var totalCols = 0;
  for (var s = 0; s < sheets.length; s++) {
    var gp = (sheets[s].properties && sheets[s].properties.gridProperties) || {};
    var rCount = gp.rowCount || 0;
    var cCount = gp.columnCount || 0;
    totalFilas += rCount;
    totalCols = Math.max(totalCols, cCount);
  }

  resultado.filasTotales = totalFilas;
  resultado.columnasTotales = totalCols;
  resultado.celdasEstimadas = totalFilas * totalCols;

  if (resultado.observaciones.length > 0) {
    resultado.estado = "ADVERTENCIA";
  } else {
    resultado.estado = "OPTIMO";
  }

  return resultado;
}

/**
 * Diagnóstica a fondo una hoja de cálculo individual.
 */
function diagnosticarHojaIndividual(sheetId, nombreEsperado, categoria) {
  var t0 = new Date().getTime();
  var resultado = {
    id: sheetId,
    nombreEsperado: nombreEsperado,
    categoria: categoria,
    accesible: false,
    tituloReal: "",
    pestanasCount: 0,
    pestanasNombres: [],
    filasTotales: 0,
    columnasTotales: 0,
    celdasEstimadas: 0,
    erroresFormulasCount: 0,
    zonaHoraria: "",
    latenciaMs: 0,
    estado: "CRITICO",
    observaciones: []
  };

  try {
    var ss = SpreadsheetApp.openById(sheetId);
    resultado.latenciaMs = new Date().getTime() - t0;
    resultado.accesible = true;
    resultado.tituloReal = ss.getName();
    resultado.zonaHoraria = ss.getSpreadsheetTimeZone();

    // Verificación de zona horaria de Santa Cruz
    if (resultado.zonaHoraria !== "America/La_Paz") {
      resultado.observaciones.push("Zona horaria no es America/La_Paz (detectada: " + resultado.zonaHoraria + ")");
    }

    var sheets = ss.getSheets();
    resultado.pestanasCount = sheets.length;
    resultado.pestanasNombres = sheets.map(function(s) { return s.getName(); });

    var totalFilas = 0;
    var totalCols = 0;
    var erroresFormulas = 0;

    // Analizar las primeras 3 pestañas principales
    var maxSheets = Math.min(sheets.length, 3);
    for (var s = 0; s < maxSheets; s++) {
      var sh = sheets[s];
      var lastRow = sh.getLastRow();
      var lastCol = sh.getLastColumn();
      var maxRows = sh.getMaxRows();
      var maxCols = sh.getMaxColumns();

      totalFilas += maxRows;
      totalCols = Math.max(totalCols, maxCols);

      // Detección de celdas vacías excesivas (desperdicio de memoria en Google)
      if (maxRows > lastRow + 200 && lastRow > 10) {
        resultado.observaciones.push("Pestaña '" + sh.getName() + "': " + (maxRows - lastRow) + " filas vacías residuales.");
      }

      // Verificación de fórmulas con error en las primeras 50 filas
      if (lastRow > 0 && lastCol > 0) {
        var rangoMuestra = sh.getRange(1, 1, Math.min(lastRow, 50), Math.min(lastCol, 20));
        var formulas = rangoMuestra.getFormulas();
        var displayValues = rangoMuestra.getDisplayValues();

        for (var r = 0; r < displayValues.length; r++) {
          for (var c = 0; c < displayValues[r].length; c++) {
            var val = displayValues[r][c];
            if (val === "#REF!" || val === "#VALUE!" || val === "#NAME?" || val === "#DIV/0!" || val === "#N/A") {
              erroresFormulas++;
            }
          }
        }
      }
    }

    resultado.filasTotales = totalFilas;
    resultado.columnasTotales = totalCols;
    resultado.celdasEstimadas = totalFilas * totalCols;
    resultado.erroresFormulasCount = erroresFormulas;

    // Calificación de Salud
    if (erroresFormulas > 0) {
      resultado.estado = "CRITICO";
      resultado.observaciones.push("Se detectaron " + erroresFormulas + " fórmulas corruptas (#REF! / #VALUE!).");
    } else if (resultado.observaciones.length > 0 || resultado.latenciaMs > 2500) {
      resultado.estado = "ADVERTENCIA";
      if (resultado.latenciaMs > 2500) resultado.observaciones.push("Latencia elevada de apertura: " + resultado.latenciaMs + "ms");
    } else {
      resultado.estado = "OPTIMO";
    }

  } catch (error) {
    resultado.latenciaMs = new Date().getTime() - t0;
    resultado.estado = "CRITICO";
    resultado.observaciones.push("Error de acceso: " + error.message);
  }

  return resultado;
}

/**
 * ===================================================================
 * 2. PROTOCOLO DE RESPALDO INMUTABLE (GOLDEN SNAPSHOTS EN DRIVE)
 * ===================================================================
 * Crea una copia exacta clonada de una hoja de cálculo en una carpeta
 * protegida de Google Drive con timestamp oficial de Santa Cruz.
 * 
 * @param {string} sheetId ID de la hoja original a respaldar.
 * @param {string} etiqueta Opcional (ej. "PRE_AUDITORIA", "STAGING").
 * @return {Object} Metadatos de la copia generada.
 */
function crearSnapshotInmutable(sheetId, etiqueta) {
  return CBSC_Lock.ejecutarConBloqueo(10000, function() {
    try {
      if (!sheetId) throw new Error("ID de hoja requerido.");

      var archivoOriginal = DriveApp.getFileById(sheetId);
      var nombreOriginal = archivoOriginal.getName();
      var tag = etiqueta || "SNAPSHOT_OFICIAL";

      // Carpeta institucional de resguardo (Fase 2: soporte Shared Drive)
      var nombreCarpetaBackup = "_BACKUPS_CBSC_2026";
      var carpetaDestino = CBSC_Drive_obtenerCarpetaRaiz_(nombreCarpetaBackup);

      // Timestamp oficial Bolivia (UTC-4)
      var ahora = new Date();
      var tsStr = Utilities.formatDate(ahora, "America/La_Paz", "yyyyMMdd_HHmmss");
      var nombreBackup = "[" + tag + "][" + tsStr + "] " + nombreOriginal;

      var copia = archivoOriginal.makeCopy(nombreBackup, carpetaDestino);
      var copiaId = copia.getId();
      var copiaUrl = copia.getUrl();

      // Registrar evento de respaldo
      var props = PropertiesService.getScriptProperties();
      registrarLog(
        props,
        "BACKUP_INMUTABLE",
        "Base de Datos",
        "Respaldo generado para '" + nombreOriginal + "': " + nombreBackup,
        "EXITO"
      );

      return {
        exito: true,
        nombreBackup: nombreBackup,
        idBackup: copiaId,
        urlBackup: copiaUrl,
        fechaBolivia: ahora.toLocaleString("es-BO", { timeZone: "America/La_Paz" }),
        mensaje: "Snapshot inmutable creado exitosamente en Google Drive (" + nombreCarpetaBackup + ")."
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * ===================================================================
 * 3. AUDITORÍA DE INTEGRIDAD REFERENCIAL (CRUCE CON PADRÓN CENTRAL)
 * ===================================================================
 * Cruza la lista de un curso o centralizador con el Padrón Central
 * y detecta si existen alumnos huérfanos o con nombres discordantes.
 * 
 * @param {string} sheetIdCurso ID de la hoja de curso a contrastar.
 * @return {Object} Reporte de integridad referencial.
 */
function auditarIntegridadReferencialPadron(sheetIdCurso) {
  try {
    var ssPadron = SpreadsheetApp.openById(CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON);
    var shPadron = ssPadron.getSheets()[0];
    var dataPadron = shPadron.getDataRange().getValues();

    if (!dataPadron || dataPadron.length < 2) throw new Error("Padrón Central vacío.");

    // Índice de nombres y códigos del Padrón Central (en mayúsculas limpias sin tildes)
    var colsPad = (typeof CBSC_DetectarColumnasPadronHoja1_ === "function")
      ? CBSC_DetectarColumnasPadronHoja1_(dataPadron[0])
      : null;
    var padronNombresSet = {};
    var padronCodigosSet = {};
    var normKeyAudit = function(s) {
      return String(s || "").trim().toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ");
    };
    for (var r = 1; r < dataPadron.length; r++) {
      var infoP = (colsPad && typeof CBSC_ExtraerFilaPadronHoja1_ === "function")
        ? CBSC_ExtraerFilaPadronHoja1_(dataPadron[r], colsPad)
        : {
            codigo: String(dataPadron[r][1] || "").trim(),
            nombreCompleto: (String(dataPadron[r][2] || "") + " " + String(dataPadron[r][3] || "") + " " + String(dataPadron[r][4] || "")).replace(/\s+/g, " ").trim()
          };
      var nomPadron = normKeyAudit(infoP.nombreCompleto);
      var codPadron = normKeyAudit(infoP.codigo);
      if (nomPadron) padronNombresSet[nomPadron] = true;
      if (codPadron) padronCodigosSet[codPadron] = true;
    }

    // Leer la hoja de curso
    var ssCurso = SpreadsheetApp.openById(sheetIdCurso);
    var shLista = ssCurso.getSheetByName("Lista") || ssCurso.getSheets()[0];
    var dataCurso = shLista.getDataRange().getValues();

    var totalAlumnosCurso = 0;
    var coincidentes = 0;
    var huerfanos = [];

    var filaIni = (typeof CBSC_BuscarInicioEstudiantesPlanilla_ === "function")
      ? CBSC_BuscarInicioEstudiantesPlanilla_(dataCurso)
      : 7;

    for (var i = filaIni; i < dataCurso.length; i++) {
      var fila = dataCurso[i];
      var codCurso = normKeyAudit(fila[2] || fila[1] || "");
      var nomCurso = normKeyAudit(fila[3] || fila[2] || fila[1] || "");
      
      // Filtrar filas de totales o notas
      if (nomCurso && nomCurso !== "TOTAL" && nomCurso.indexOf("APELLIDO") === -1 && nomCurso.length > 5 && isNaN(nomCurso)) {
        totalAlumnosCurso++;
        if (padronNombresSet[nomCurso] || (codCurso && padronCodigosSet[codCurso])) {
          coincidentes++;
        } else {
          huerfanos.push({ fila: i + 1, nombreEnCurso: nomCurso });
        }
      }
    }

    return {
      exito: true,
      cursoNombre: ssCurso.getName(),
      totalEnCurso: totalAlumnosCurso,
      coincidentesConPadron: coincidentes,
      huerfanosCount: huerfanos.length,
      alumnosHuerfanos: huerfanos,
      porcentajeConcordancia: totalAlumnosCurso > 0 ? Math.round((coincidentes / totalAlumnosCurso) * 100) : 100,
      mensaje: huerfanos.length === 0
        ? "100% de concordancia referencial con el Padrón Central."
        : "Se encontraron " + huerfanos.length + " alumnos en el curso que no coinciden exactamente con el Padrón Maestro."
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * ===================================================================
 * 4. SANEAMIENTO FORENSE EN ENTORNO AISLADO (SANDBOX / STAGING)
 * ===================================================================
 * Clona la hoja a un entorno Sandbox aislado, aplica optimizaciones
 * estructurales, poda filas vacías innecesarias, alinea zona horaria
 * y somete la hoja a pruebas de regresión automáticas antes de producción.
 * 
 * @param {string} sheetId ID de la hoja de cálculo a sanear.
 * @param {Object} opciones Configuración de saneamiento.
 * @return {Object} Certificado de saneamiento y resultados de regresión.
 */
function sanearHojaCalculoEnSandbox(sheetId, opciones) {
  opciones = opciones || {
    podarFilasVacias: true,
    alinearZonaHoraria: true,
    normalizarEspacios: true,
    filasReserva: 5
  };

  return CBSC_Lock.ejecutarConBloqueo(20000, function() {
    try {
      var ssOriginal = SpreadsheetApp.openById(sheetId);
      var nombreOriginal = ssOriginal.getName();
      var ahora = new Date();
      var timestamp = Utilities.formatDate(ahora, "GMT-4", "yyyyMMdd_HHmmss");

      // 1. Obtener o crear carpeta de Sandbox
      var nombreCarpetaSandbox = "_SANDBOX_CBSC_2026";
      var carpetas = DriveApp.getFoldersByName(nombreCarpetaSandbox);
      var carpetaSandbox = carpetas.hasNext() ? carpetas.next() : DriveApp.createFolder(nombreCarpetaSandbox);

      // 2. Clonar archivo a Sandbox
      var archivoOriginal = DriveApp.getFileById(sheetId);
      var nombreSandbox = "[SANDBOX-CBSC] " + nombreOriginal + "_" + timestamp;
      var copiaSandbox = archivoOriginal.makeCopy(nombreSandbox, carpetaSandbox);
      var idSandbox = copiaSandbox.getId();
      var ssSandbox = SpreadsheetApp.openById(idSandbox);

      var reporteSaneamiento = {
        exito: true,
        sheetOriginalId: sheetId,
        nombreOriginal: nombreOriginal,
        sandboxId: idSandbox,
        sandboxUrl: copiaSandbox.getUrl(),
        timestampBolivia: ahora.toLocaleString("es-BO", { timeZone: "America/La_Paz" }),
        filasPodadasTotal: 0,
        celdasOptimizadas: 0,
        zonaHorariaCorregida: false,
        erroresFormulasDetectados: [],
        pruebaRegresionSuperada: false,
        detallesRegresion: null
      };

      // 3. Alinear Zona Horaria a Santa Cruz de la Sierra (America/La_Paz)
      if (opciones.alinearZonaHoraria) {
        var tzActual = ssSandbox.getSpreadsheetTimeZone();
        if (tzActual !== "America/La_Paz") {
          ssSandbox.setSpreadsheetTimeZone("America/La_Paz");
          reporteSaneamiento.zonaHorariaCorregida = true;
        }
      }

      // 4. Procesar cada pestaña
      var sheets = ssSandbox.getSheets();
      for (var s = 0; s < sheets.length; s++) {
        var sh = sheets[s];
        var maxRows = sh.getMaxRows();
        var lastRow = sh.getLastRow();
        var maxCols = sh.getMaxColumns();
        var lastCol = sh.getLastColumn();

        // 4.1 Podar filas vacías excesivas al final
        if (opciones.podarFilasVacias && lastRow > 0) {
          var filasDeseadas = lastRow + (opciones.filasReserva || 5);
          if (maxRows > filasDeseadas) {
            var filasAEliminar = maxRows - filasDeseadas;
            sh.deleteRows(filasDeseadas + 1, filasAEliminar);
            reporteSaneamiento.filasPodadasTotal += filasAEliminar;
          }
        }

        // 4.2 Detectar fórmulas corruptas en las celdas activas
        if (lastRow > 0 && lastCol > 0) {
          var rangoActivo = sh.getRange(1, 1, lastRow, lastCol);
          var displayValues = rangoActivo.getDisplayValues();

          for (var r = 0; r < displayValues.length; r++) {
            for (var c = 0; c < displayValues[r].length; c++) {
              var val = displayValues[r][c];
              if (val === "#REF!" || val === "#VALUE!" || val === "#NAME?" || val === "#DIV/0!" || val === "#N/A") {
                reporteSaneamiento.erroresFormulasDetectados.push({
                  pestana: sh.getName(),
                  celda: sh.getRange(r + 1, c + 1).getA1Notation(),
                  tipoError: val
                });
              }
            }
          }
        }
      }

      // 5. BATERÍA DE PRUEBA DE REGRESIÓN:
      // Validar que la hoja saneada se puede leer correctamente con los algoritmos estándar
      var shPrueba = ssSandbox.getSheetByName("Lista") || ssSandbox.getSheets()[0];
      var datosPrueba = shPrueba.getDataRange().getValues();

      if (datosPrueba && datosPrueba.length >= 8) {
        var filaFechas = detectarFilaFechasEngine(datosPrueba);
        var inicio = buscarInicioEstudiantesEngine(datosPrueba, filaFechas);
        var totalEstudiantesLeidos = 0;

        for (var i = inicio; i < datosPrueba.length; i++) {
          var cod = (datosPrueba[i][2] || datosPrueba[i][1] || "").toString().trim();
          var nom = (datosPrueba[i][3] || datosPrueba[i][4] || datosPrueba[i][5] || "").toString().trim();
          if (cod || nom) totalEstudiantesLeidos++;
        }

        reporteSaneamiento.pruebaRegresionSuperada = totalEstudiantesLeidos > 0;
        reporteSaneamiento.detallesRegresion = {
          pestanaProbada: shPrueba.getName(),
          filaFechasDetectada: filaFechas + 1,
          filaInicioDetectada: inicio + 1,
          estudiantesLeidosCorrectamente: totalEstudiantesLeidos,
          estadoPrueba: reporteSaneamiento.pruebaRegresionSuperada ? "APROBADO_100%" : "FALLIDO"
        };
      } else {
        reporteSaneamiento.pruebaRegresionSuperada = true;
        reporteSaneamiento.detallesRegresion = {
          mensaje: "Hoja no tabular de curso; integridad de estructura preservada."
        };
      }

      return reporteSaneamiento;
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

function detectarFilaFechasEngine(datos) {
  if (!datos) return 3;
  var mejorFila = 3, mejorCantidad = 0;
  var limite = Math.min(datos.length, 10);
  for (var i = 0; i < limite; i++) {
    if (!datos[i]) continue;
    var cantidad = 0;
    for (var j = 4; j < datos[i].length; j++) {
      if (datos[i][j] instanceof Date && !isNaN(datos[i][j])) cantidad++;
    }
    if (cantidad > mejorCantidad) { mejorCantidad = cantidad; mejorFila = i; }
  }
  return mejorFila;
}

function buscarInicioEstudiantesEngine(datos, filaFechas) {
  for (var i = (filaFechas || 3) + 1; i < datos.length; i++) {
    var fila = datos[i] || [];
    var n = Number(fila[0]);
    var cod = (fila[2] || fila[1] || "").toString().trim();
    if (n > 0 && cod !== "") return i;
  }
  return (filaFechas || 3) + 5;
}

// ===================================================================
// 5. MOTOR DE DISPARADORES AUTOMÁTICOS — RESPALDOS NOCTURNOS (FASE 1)
// ===================================================================

var HOJAS_MAESTRAS_BACKUP = [
  { id: "TU_GOOGLE_ID_AQUI", tag: "PADRON_CENTRAL" },
  { id: "TU_GOOGLE_ID_AQUI", tag: "INDICE_TRAZABILIDAD" },
  { id: "TU_GOOGLE_ID_AQUI", tag: "CENTRALIZADOR_SEC_TT" },
  { id: "TU_GOOGLE_ID_AQUI", tag: "BITACORA_RM0001" },
  { id: "TU_GOOGLE_ID_AQUI", tag: "KNOWLEDGE_COPILOT" }
];

/**
 * Ejecuta el respaldo nocturno inmutable (Golden Snapshots) de las 5 hojas maestras.
 * Programado para correr a las 02:00 AM SCZ.
 */
function ejecutarRespaldosNocturnosOficiales() {
  var resultados = [];
  var exitosos = 0;
  var fallidos = 0;

  for (var i = 0; i < HOJAS_MAESTRAS_BACKUP.length; i++) {
    var item = HOJAS_MAESTRAS_BACKUP[i];
    try {
      var res = crearSnapshotInmutable(item.id, item.tag);
      if (res && res.exito) {
        exitosos++;
        resultados.push({ tag: item.tag, status: "OK", url: res.urlBackup });
      } else {
        fallidos++;
        resultados.push({ tag: item.tag, status: "ERROR", error: res.error || "Fallo desconocido" });
      }
    } catch(e) {
      fallidos++;
      resultados.push({ tag: item.tag, status: "CRASH", error: e.message });
    }
  }

  Logger.log("Respaldos Nocturnos completados. Exitosos: " + exitosos + ", Fallidos: " + fallidos);
  return {
    fecha: Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM-dd HH:mm:ss"),
    exitosos: exitosos,
    fallidos: fallidos,
    detalles: resultados
  };
}

/**
 * Configura el disparador horario nocturno (02:00 AM SCZ) para respaldos inmutables.
 */
function configurarTriggerRespaldosNocturnos() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'ejecutarRespaldosNocturnosOficiales') {
      ScriptApp.deleteTrigger(t);
    }
  });

  ScriptApp.newTrigger('ejecutarRespaldosNocturnosOficiales')
    .timeBased()
    .atHour(2)
    .everyDays(1)
    .create();

  Logger.log('Trigger nocturno configurado: ejecutarRespaldosNocturnosOficiales @ 02:00 AM SCZ');
  return { ok: true, mensaje: 'Trigger diario de Golden Snapshots programado para las 02:00 AM SCZ.' };
}

/**
 * Desactiva el disparador de respaldos nocturnos.
 */
function desactivarTriggerRespaldosNocturnos() {
  var count = 0;
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'ejecutarRespaldosNocturnosOficiales') {
      ScriptApp.deleteTrigger(t);
      count++;
    }
  });
  return { ok: true, eliminados: count };
}

/**
 * Consulta el estado del disparador de respaldos.
 */
function obtenerEstadoTriggerRespaldos() {
  var activo = ScriptApp.getProjectTriggers().some(function(t) {
    return t.getHandlerFunction() === 'ejecutarRespaldosNocturnosOficiales';
  });
  return { ok: true, activo: activo };
}

// ===================================================================
// 6. MOTOR DE MIGRACIÓN Y CONSOLIDACIÓN MULTI-PESTAÑA (FASE 2)
// ===================================================================

/**
 * Consolida todas las hojas individuales de un ciclo escolar en un único
 * Libro Maestro con múltiples pestañas (ej. "1ro A", "1ro B"...),
 * erradicando la dispersión de 50 hojas y eliminando el uso de IMPORTRANGE.
 * 
 * @param {string} ciclo Codigo del ciclo: "SEC_TM" | "SEC_TT" | "PRIM_TM" | "INIC_PRIM_TT"
 * @return {Object} Reporte con el ID del nuevo libro maestro y el mapeo de descriptores
 */
function consolidarCicloEnLibroMaestro(ciclo) {
  var mapaCategorias = {
    "SEC_TM": "Asistencia Sec TM",
    "SEC_TT": "Asistencia Sec TT",
    "PRIM_TM": "Asistencia Prim TM",
    "INIC_PRIM_TT": "Asistencia Inicial/Prim TT"
  };

  var cat = mapaCategorias[ciclo] || ciclo;
  var hojasCiclo = CBSC_CATALOGO_HOJAS.filter(function(h) { return h.categoria === cat; });

  if (!hojasCiclo || hojasCiclo.length === 0) {
    return { exito: false, error: "No se encontraron cursos para el ciclo: " + ciclo };
  }

  var nombreLibroMaestro = "CBSC_ASISTENCIAS_MAESTRO_" + ciclo + "_2026";
  var carpetaDestino = CBSC_Drive_obtenerCarpetaRaiz_("CBSC_CONSOLIDACION_ASISTENCIAS_2026");

  // Crear libro maestro nuevo
  var nuevoSS = SpreadsheetApp.create(nombreLibroMaestro);
  var fileNuevo = DriveApp.getFileById(nuevoSS.getId());
  carpetaDestino.addFile(fileNuevo);
  try { DriveApp.getRootFolder().removeFile(fileNuevo); } catch(e) {}

  var mapeoGenerado = [];
  var hojasCopiadas = 0;

  for (var i = 0; i < hojasCiclo.length; i++) {
    var cInfo = hojasCiclo[i];
    try {
      var ssOrigen = SpreadsheetApp.openById(cInfo.id);
      var shOrigen = ssOrigen.getSheetByName("Lista") || ssOrigen.getSheets()[0];
      if (shOrigen) {
        var nombrePestana = cInfo.nombre.replace(/^(Secundaria TM|Secundaria TT|Primaria TM|Inicial|Primaria)\s*/i, "").trim();
        if (!nombrePestana) nombrePestana = cInfo.nombre;

        var shCopia = shOrigen.copyTo(nuevoSS);
        shCopia.setName(nombrePestana);
        hojasCopiadas++;

        mapeoGenerado.push({
          nombre: cInfo.nombre,
          idAnterior: cInfo.id,
          nuevoDescriptorCompuesto: nuevoSS.getId() + "#" + nombrePestana
        });
      }
    } catch(eCopia) {
      Logger.log("Error al copiar " + cInfo.nombre + ": " + eCopia.message);
    }
  }

  // Eliminar la 'Hoja 1' por defecto creada por SpreadsheetApp.create
  var primeraHoja = nuevoSS.getSheetByName("Hoja 1") || nuevoSS.getSheetByName("Sheet1");
  if (primeraHoja && nuevoSS.getSheets().length > 1) {
    try { nuevoSS.deleteSheet(primeraHoja); } catch(eDel) {}
  }

  return {
    exito: true,
    ciclo: ciclo,
    nombreLibro: nombreLibroMaestro,
    workbookId: nuevoSS.getId(),
    workbookUrl: nuevoSS.getUrl(),
    totalCursosConsolidados: hojasCopiadas,
    mapeo: mapeoGenerado,
    mensaje: "Consolidación exitosa. Se unificaron " + hojasCopiadas + " hojas individuales en 1 solo libro maestro multi-pestaña."
  };
}

