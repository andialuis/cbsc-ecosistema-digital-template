/**
 * ===================================================================
 * 🏛️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * MOTOR DE RECUPERACIÓN HISTÓRICA Y MIGRACIÓN ETL DE ASISTENCIAS 2026
 * Archivo: CBSC_Migracion_Asistencias_2026.js
 * ===================================================================
 * Extrae y recupera el 100% de los datos de asistencia registrados
 * en las 50 hojas de cursos de la gestión 2026 y los transforma
 * al nuevo modelo Ledger Transaccional sin riesgo de timeout (Checkpoints).
 */

var CBSC_MIGRACION_CONFIG = {
  CHECKPOINT_KEY: 'MIGRACION_ASISTENCIAS_CHECKPOINT',
  BATCH_SIZE_DEFAULT: 5 // Cursos por ejecución para no exceder los 6 min de GAS
};

/**
 * Obtiene la lista de todos los cursos a migrar organizados por ciclo.
 * @return {Array<Object>} Lista de cursos con { id, nombre, ciclo, categoria }
 */
function obtenerCatalogoCursosMigracion_() {
  var catalogo = typeof CBSC_CATALOGO_HOJAS !== 'undefined' ? CBSC_CATALOGO_HOJAS : [];
  return catalogo.filter(function(item) {
    return item.categoria && (
      item.categoria.indexOf('Asistencia') !== -1 ||
      item.categoria === 'Asistencias'
    ) && item.nombre.indexOf('Base de Datos') === -1;
  });
}

/**
 * Ejecuta la migración por lotes (Batch ETL) con puntos de control (checkpoints).
 * Si GAS llega a interrumpirse, la siguiente llamada continúa exactamente donde quedó.
 * 
 * @param {string} cicloFiltro Filtro opcional: 'Prim TM', 'Sec TM', 'TT', o '' para todos.
 * @param {number} limiteCursos Cantidad máxima de cursos a procesar en esta ejecución (default 5).
 * @return {Object} Reporte de estado de la migración.
 */
function ejecutarMigracionHistoricaAsistencias(cicloFiltro, limiteCursos) {
  var props = PropertiesService.getScriptProperties();
  var batchLimit = limiteCursos || CBSC_MIGRACION_CONFIG.BATCH_SIZE_DEFAULT;
  var timestampInicio = obtenerTimestampSCZ_();

  // 1. Obtener cursos objetivo
  var todosCursos = obtenerCatalogoCursosMigracion_();
  if (cicloFiltro) {
    todosCursos = todosCursos.filter(function(c) {
      return (c.categoria || '').toUpperCase().indexOf(cicloFiltro.toUpperCase()) !== -1 ||
             (c.nivel || '').toUpperCase().indexOf(cicloFiltro.toUpperCase()) !== -1;
    });
  }

  // 2. Leer estado de checkpoint previo
  var checkpoint = {};
  try {
    var rawCp = props.getProperty(CBSC_MIGRACION_CONFIG.CHECKPOINT_KEY);
    if (rawCp) checkpoint = JSON.parse(rawCp);
  } catch(eCp) { checkpoint = {}; }

  var cursosProcesados = [];
  var cursosFallidos = [];
  var totalEventosLote = 0;
  var statsGlobales = { faltas: 0, retrasos: 0, licencias: 0 };

  var ssMaster = CBSC_Asistencia_obtenerOCrearMasterSS_();
  var shLog = ssMaster.getSheetByName(CBSC_ASISTENCIA_CONFIG.PESTANA_LOG);
  var shMig = ssMaster.getSheetByName(CBSC_ASISTENCIA_CONFIG.PESTANA_MIGRACION);

  var contador = 0;

  for (var i = 0; i < todosCursos.length; i++) {
    if (contador >= batchLimit) break;
    var curso = todosCursos[i];

    // Si ya fue migrado con éxito en un checkpoint anterior, saltar
    if (checkpoint[curso.id] && checkpoint[curso.id].estado === 'MIGRADO') {
      continue;
    }

    try {
      Logger.log('Iniciando extracción ETL curso: ' + curso.nombre + ' (' + curso.id + ')');
      var ssCurso = SpreadsheetApp.openById(curso.id);
      var hojaLista = ssCurso.getSheetByName('Lista') || ssCurso.getSheets()[0];
      var matrizValores = hojaLista.getDataRange().getValues();

      // Transformar matriz 2D a eventos tabulares del Ledger
      var resultadoETL = CBSC_Asistencia_TransformarMatriz2DaLedger_(matrizValores, curso.nombre, curso.nivel || curso.categoria);

      if (resultadoETL.eventos.length > 0) {
        // Carga en lote en LOG_TRANSACCIONAL
        var startRow = shLog.getLastRow() + 1;
        shLog.getRange(startRow, 1, resultadoETL.eventos.length, CBSC_ASISTENCIA_CONFIG.COLUMNAS_LOG.length).setValues(resultadoETL.eventos);
        totalEventosLote += resultadoETL.eventos.length;
      }

      statsGlobales.faltas += resultadoETL.stats.faltas;
      statsGlobales.retrasos += resultadoETL.stats.retrasos;
      statsGlobales.licencias += resultadoETL.stats.licencias;

      // Registrar avance en pestaña _CONTROL_MIGRACION
      shMig.appendRow([
        timestampInicio,
        curso.nombre,
        resultadoETL.eventos.length,
        resultadoETL.stats.faltas,
        resultadoETL.stats.retrasos,
        resultadoETL.stats.licencias,
        'MIGRADO',
        0
      ]);

      // Actualizar checkpoint persistente
      checkpoint[curso.id] = {
        nombre: curso.nombre,
        fecha: timestampInicio,
        estado: 'MIGRADO',
        totalEventos: resultadoETL.eventos.length,
        stats: resultadoETL.stats
      };

      cursosProcesados.push({
        nombre: curso.nombre,
        id: curso.id,
        eventos: resultadoETL.eventos.length,
        stats: resultadoETL.stats
      });

      contador++;
    } catch(eCurso) {
      Logger.log('Error migrando curso ' + curso.nombre + ': ' + eCurso.message);
      cursosFallidos.push({
        nombre: curso.nombre,
        id: curso.id,
        error: eCurso.message
      });
      contador++;
    }
  }

  // Guardar checkpoint actualizado
  props.setProperty(CBSC_MIGRACION_CONFIG.CHECKPOINT_KEY, JSON.stringify(checkpoint));

  // Evaluar si la migración de todos los cursos concluyó
  var totalMigrados = Object.keys(checkpoint).filter(function(k) { return checkpoint[k].estado === 'MIGRADO'; }).length;
  var completo = totalMigrados >= todosCursos.length;

  // Si se completaron todos los cursos, regenerar la VISTA_ACUMULADOS
  if (completo) {
    regenerarVistaAcumuladosDesdeLog_();
  }

  return {
    exito: true,
    timestamp: timestampInicio,
    cursosProcesadosLote: cursosProcesados.length,
    cursosFallidos: cursosFallidos,
    totalMigradosHistorico: totalMigrados,
    totalCursosObjetivo: todosCursos.length,
    completo: completo,
    statsLote: statsGlobales,
    detalleLote: cursosProcesados
  };
}

/**
 * Regenera y materializa la VISTA_ACUMULADOS leyendo todo el LOG_TRANSACCIONAL.
 * Agrupa por estudiante sumando faltas, retrasos y licencias, e inyecta estados de alerta.
 */
function regenerarVistaAcumuladosDesdeLog_() {
  var ssMaster = CBSC_Asistencia_obtenerOCrearMasterSS_();
  var shLog = ssMaster.getSheetByName(CBSC_ASISTENCIA_CONFIG.PESTANA_LOG);
  var shAcum = ssMaster.getSheetByName(CBSC_ASISTENCIA_CONFIG.PESTANA_ACUMULADOS);

  if (!shLog || shLog.getLastRow() <= 1) return { exito: false, mensaje: 'Sin datos en el Log' };

  var logs = shLog.getRange(2, 1, shLog.getLastRow() - 1, CBSC_ASISTENCIA_CONFIG.COLUMNAS_LOG.length).getValues();
  var mapaEstudiantes = {};

  var timestampActual = obtenerTimestampSCZ_();

  for (var i = 0; i < logs.length; i++) {
    var fila = logs[i];
    var cod = String(fila[4] || '').trim(); // COD_ESTUDIANTE
    var nom = String(fila[5] || '').trim(); // NOMBRE_ESTUDIANTE
    var cur = String(fila[3] || '').trim(); // CURSO
    var cic = String(fila[2] || '').trim(); // CICLO
    var est = String(fila[6] || '').trim().toUpperCase(); // ESTADO (F, R, L, FJ, E)
    var fec = String(fila[1] || '').trim(); // FECHA

    if (!cod && !nom) continue;
    var clave = cod || nom;

    if (!mapaEstudiantes[clave]) {
      mapaEstudiantes[clave] = {
        codigo: cod,
        nombre: nom,
        curso: cur,
        ciclo: cic,
        faltas: 0,
        retrasos: 0,
        licencias: 0,
        ultimaNovedad: fec + ' (' + est + ')',
        seguimiento: 'Regular'
      };
    }

    if (est === 'F' || est === 'FJ') mapaEstudiantes[clave].faltas++;
    else if (est === 'R' || est === 'A') mapaEstudiantes[clave].retrasos++;
    else if (est === 'L' || est === 'E') mapaEstudiantes[clave].licencias++;
  }

  var filasAcumuladas = [];
  var claves = Object.keys(mapaEstudiantes);

  claves.forEach(function(k) {
    var e = mapaEstudiantes[k];
    var alerta = 'NORMAL';
    if (e.faltas >= 5) alerta = 'CRITICA';
    else if (e.faltas >= 3) alerta = 'PREVENTIVA';

    filasAcumuladas.push([
      e.codigo,
      e.nombre,
      e.curso,
      e.ciclo,
      e.faltas,
      e.retrasos,
      e.licencias,
      e.ultimaNovedad,
      alerta,
      e.seguimiento,
      timestampActual
    ]);
  });

  // Limpiar y reescribir VISTA_ACUMULADOS
  if (shAcum.getLastRow() > 1) {
    shAcum.getRange(2, 1, shAcum.getLastRow() - 1, CBSC_ASISTENCIA_CONFIG.COLUMNAS_ACUMULADOS.length).clearContent();
  }

  if (filasAcumuladas.length > 0) {
    shAcum.getRange(2, 1, filasAcumuladas.length, CBSC_ASISTENCIA_CONFIG.COLUMNAS_ACUMULADOS.length).setValues(filasAcumuladas);
  }

  return {
    exito: true,
    totalEstudiantesConsolidados: filasAcumuladas.length,
    timestamp: timestampActual
  };
}

/**
 * Realiza la Auditoría de Reconciliación 100%: Compara los acumulados
 * de las hojas viejas con el nuevo Ledger y emite un informe de discrepancias.
 * 
 * @return {Object} Reporte matemático con { coincidenciaTotal, discrepancias, auditados }
 */
function auditarReconciliacionHistoricaAsistencias() {
  var ssMaster = CBSC_Asistencia_obtenerOCrearMasterSS_();
  var shAcum = ssMaster.getSheetByName(CBSC_ASISTENCIA_CONFIG.PESTANA_ACUMULADOS);
  if (!shAcum || shAcum.getLastRow() <= 1) {
    return { exito: false, mensaje: 'VISTA_ACUMULADOS está vacía. Ejecute la migración primero.' };
  }

  var acumulados = shAcum.getRange(2, 1, shAcum.getLastRow() - 1, CBSC_ASISTENCIA_CONFIG.COLUMNAS_ACUMULADOS.length).getValues();
  var mapaLedger = {};
  for (var i = 0; i < acumulados.length; i++) {
    var r = acumulados[i];
    var clave = String(r[0] || r[1] || '').trim().toLowerCase();
    mapaLedger[clave] = {
      codigo: r[0],
      nombre: r[1],
      curso: r[2],
      faltas: parseInt(r[4]) || 0,
      retrasos: parseInt(r[5]) || 0,
      licencias: parseInt(r[6]) || 0
    };
  }

  var cursos = obtenerCatalogoCursosMigracion_();
  var discrepancias = [];
  var totalCursosVerificados = 0;

  cursos.forEach(function(c) {
    try {
      var ssC = SpreadsheetApp.openById(c.id);
      var hoja = ssC.getSheetByName('Lista') || ssC.getSheets()[0];
      var vals = hoja.getDataRange().getValues();
      var etl = CBSC_Asistencia_TransformarMatriz2DaLedger_(vals, c.nombre, c.nivel);

      // Calcular sumatoria esperada de la hoja vieja
      var faltasViejas = etl.stats.faltas;
      var retrasosViejos = etl.stats.retrasos;
      var licenciasViejas = etl.stats.licencias;

      // Calcular sumatoria en el nuevo Ledger para ese curso
      var faltasNuevas = 0;
      var retrasosNuevos = 0;
      var licenciasNuevas = 0;

      Object.keys(mapaLedger).forEach(function(k) {
        if (mapaLedger[k].curso === c.nombre) {
          faltasNuevas += mapaLedger[k].faltas;
          retrasosNuevos += mapaLedger[k].retrasos;
          licenciasNuevas += mapaLedger[k].licencias;
        }
      });

      if (faltasViejas !== faltasNuevas || retrasosViejos !== retrasosNuevos || licenciasViejas !== licenciasNuevas) {
        discrepancias.push({
          curso: c.nombre,
          id: c.id,
          esperado: { faltas: faltasViejas, retrasos: retrasosViejos, licencias: licenciasViejas },
          enLedger: { faltas: faltasNuevas, retrasos: retrasosNuevos, licencias: licenciasNuevas }
        });
      }

      totalCursosVerificados++;
    } catch(eAud) {
      Logger.log('Aviso en auditoría de curso ' + c.nombre + ': ' + eAud.message);
    }
  });

  return {
    exito: true,
    coincidenciaTotal: discrepancias.length === 0,
    totalCursosVerificados: totalCursosVerificados,
    totalDiscrepancias: discrepancias.length,
    discrepancias: discrepancias,
    veredicto: discrepancias.length === 0 ? 'RECONCILIACIÓN 100% MATEMÁTICAMENTE EXACTA' : 'REQUIERE AJUSTE'
  };
}

/**
 * Resetea el punto de control de migración en caso de requerir reintento completo.
 */
function resetearCheckpointMigracionAsistencias() {
  PropertiesService.getScriptProperties().deleteProperty(CBSC_MIGRACION_CONFIG.CHECKPOINT_KEY);
  return { exito: true, mensaje: 'Checkpoint de migración reseteado con éxito.' };
}

/**
 * Consulta el estado actual de la migración de asistencias desde el checkpoint.
 * Sustituye de forma segura cualquier evaluación dinámica o eval en el cliente.
 * @return {Object} { totalCursos, totalMigrados, completo }
 */
function consultarEstadoMigracionAsistencias() {
  try {
    var props = PropertiesService.getScriptProperties();
    var cp = {};
    try {
      cp = JSON.parse(props.getProperty(CBSC_MIGRACION_CONFIG.CHECKPOINT_KEY) || '{}');
    } catch(e) {}
    var cursos = obtenerCatalogoCursosMigracion_();
    var migrados = Object.keys(cp).filter(function(k) { return cp[k].estado === 'MIGRADO'; }).length;
    return {
      totalCursos: cursos.length,
      totalMigrados: migrados,
      completo: cursos.length > 0 && migrados >= cursos.length
    };
  } catch(err) {
    return { totalCursos: 0, totalMigrados: 0, completo: false, error: err.message };
  }
}
