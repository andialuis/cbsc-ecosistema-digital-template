/**
 * ============================================================================
 * SISTEMA DE SINCRONIZACIÓN Y AUDITORÍA LEGAL DE RETENCIÓN ESCOLAR - CBSC 2026
 * Archivo: SincronizadorYDiagnosticoHolistico.gs
 * 
 * PROPÓSITO:
 * 1. Traspasar las celdas corregidas (ortografía, redacción y materias en negrita)
 *    desde la hoja de trabajo corregida hacia la hoja original donde los maestros escriben.
 * 2. Diagnosticar con precisión qué materias y cursos de estudiantes con 2+ materias
 *    reprobadas en 1T y 2T carecen de "Apoyo Complementario Educativo" y "Estrategias
 *    de Comunicación (Con fecha)", requerimientos obligatorios por normativa (RM 0001 / Ley 070).
 * 3. Emitir el informe ejecutivo de estado y completitud de las bitácoras Mañana y Tarde.
 * 
 * NOTA: Este archivo es completamente independiente y no modifica Código.gs.
 * ============================================================================
 */

// ==========================================================
// 📌 CONSTANTES Y CONFIGURACIÓN INSTITUCIONAL
// ==========================================================
var CONFIG_SYNC = {
  // Hoja Origen (Nuestra hoja con correcciones y formato de materias):
  ID_HOJA_CORREGIDA: "TU_GOOGLE_ID_AQUI",
  
  // Hoja Destino (Hoja original donde escriben directamente los maestros):
  ID_HOJA_ORIGINAL_MAESTROS: "TU_GOOGLE_ID_AQUI",

  // Nombres posibles de pestañas (compatibilidad cruzada):
  PESTANAS_SYNC: [
    {
      nombreOrigen: "Holistico_Sec_MAÑANA",
      alternativasOrigen: ["Holistico_Sec_MAÑANA", "BD_Alertas_MAÑANA", "Holistico_Sec_MAANA"],
      nombreDestino: "BD_Alertas_MAÑANA",
      alternativasDestino: ["BD_Alertas_MAÑANA", "Holistico_Sec_MAÑANA", "BD_Alertas_MAANA"],
      turno: "MAÑANA"
    },
    {
      nombreOrigen: "Holistico_Sec_TARDE",
      alternativasOrigen: ["Holistico_Sec_TARDE", "BD_Alertas_TARDE"],
      nombreDestino: "BD_Alertas_TARDE",
      alternativasDestino: ["BD_Alertas_TARDE", "Holistico_Sec_TARDE"],
      turno: "TARDE"
    }
  ],

  // Nombres alternativos para pestañas maestras
  PESTANAS_ESTUDIANTES: ["Estudiantes", "ESTUDIANTES", "Alumnos", "ALUMNOS"],
  PESTANAS_NOTAS: ["Notas Completas", "NOTAS COMPLETAS", "Notas", "NOTAS", "NOTAS_COMPLETAS"]
};

// ==========================================================
// 🎯 MENÚ PERSONALIZADO EN GOOGLE SHEETS
// ==========================================================
// onOpen unificado en Código.js

// ==========================================================
// 🚨 1. DIAGNÓSTICO PEDAGÓGICO Y AUDITORÍA DE RIESGO LEGAL (RM 0001)
// ==========================================================
/**
 * Analiza todos los estudiantes con 2+ materias reprobadas en 1T y 2T (criterio crítico
 * para retención de año escolar), y verifica el cumplimiento de:
 * 1) Apoyo Complementario Educativo
 * 2) Estrategias de Comunicación (con fecha)
 * 
 * Crea o actualiza la pestaña ejecutiva 'AUDITORIA_RIESGO_RETENCION' en la hoja de cálculo.
 */
function ejecutarDiagnosticoRiesgoRetencion() {
  var ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) {}

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    try {
      ss = SpreadsheetApp.openById(CONFIG_SYNC.ID_HOJA_CORREGIDA);
    } catch (eO) {
      ss = SpreadsheetApp.openById(CONFIG_SYNC.ID_HOJA_ORIGINAL_MAESTROS);
    }
  }

  // 1. Obtener datos de Estudiantes y Notas (busca tanto 'Notas Completas' como 'Notas')
  var shEst = _buscarHojaPorAlternativas(ss, CONFIG_SYNC.PESTANAS_ESTUDIANTES);
  var shNotas = _buscarHojaPorAlternativas(ss, CONFIG_SYNC.PESTANAS_NOTAS);

  if (!shEst || !shNotas) {
    var hojasExistentes = ss.getSheets().map(function(s) { return s.getName(); }).join(", ");
    var msg = "⚠️ No se encontraron las pestañas necesarias en esta hoja.\n\n" +
              "• Buscaba: Estudiantes y Notas Completas (o Notas).\n" +
              "• Pestañas presentes en el libro: " + hojasExistentes;
    if (ui) ui.alert("Verificación de Hojas", msg, ui.ButtonSet.OK);
    return { ok: false, mensaje: msg };
  }

  var dEst = shEst.getDataRange().getValues();
  var dNotas = shNotas.getDataRange().getValues();

  // Indexar estudiantes
  var hEst = dEst[0].map(_normalizarTexto);
  var idxCodE = _encontrarIndice(hEst, ['cod_alu', 'codigo', 'codalu', 'id']);
  var idxPatE = _encontrarIndice(hEst, ['paterno', 'apellidos']);
  var idxMatE = _encontrarIndice(hEst, ['materno']);
  var idxNomE = _encontrarIndice(hEst, ['nombre', 'nombres']);
  var idxCurE = _encontrarIndice(hEst, ['curso']);
  var idxTurE = _encontrarIndice(hEst, ['turno']);
  var idxCicE = _encontrarIndice(hEst, ['ciclo']);

  var mapaEst = {};
  for (var r = 1; r < dEst.length; r++) {
    var c = _normalizarCodigo(dEst[r][idxCodE]);
    if (!c) continue;
    mapaEst[c] = {
      cod: c,
      nombreCompleto: ((dEst[r][idxPatE] || '') + ' ' + (dEst[r][idxMatE] || '') + ' ' + (dEst[r][idxNomE] || '')).replace(/\s+/g, ' ').trim(),
      curso: String(dEst[r][idxCurE] || 'S/C').trim(),
      turno: String(dEst[r][idxTurE] || 'S/T').trim(),
      ciclo: String(dEst[r][idxCicE] || 'S/C').trim()
    };
  }

  // Indexar notas y detectar reprobadas (< 51) en 1T y 2T
  var hNotas = dNotas[0].map(_normalizarTexto);
  var idxCodN = _encontrarIndice(hNotas, ['cod_alu', 'codigo', 'codalu', 'id_alumno', 'id']);
  var idxMatN = _encontrarIndice(hNotas, ['cod_mat', 'materia', 'asignatura']);
  
  // N1 y N2: búsqueda estricta para evitar coincidir con SER1, SAB1, etc.
  var idxN1 = _encontrarIndice(hNotas, ['n1', 'nota_total 1', 'notatotal 1', 'total 1', 'promedio 1', 'nota 1']);
  var idxN2 = _encontrarIndice(hNotas, ['n2', 'nota_total 2', 'notatotal 2', 'total 2', 'promedio 2', 'nota 2']);

  if (idxCodN === -1 || idxMatN === -1 || idxN1 === -1 || idxN2 === -1) {
    var errCols = "⚠️ Columnas de notas no reconocidas en '" + shNotas.getName() + "'.\n" +
                  "Encabezados encontrados: " + dNotas[0].join(", ");
    if (ui) ui.alert(errCols);
    return { ok: false, mensaje: errCols };
  }

  var notasPorEst = {};
  for (var rN = 1; rN < dNotas.length; rN++) {
    var cN = _normalizarCodigo(dNotas[rN][idxCodN]);
    if (!cN) continue;
    if (!notasPorEst[cN]) notasPorEst[cN] = [];

    var n1 = parseFloat(dNotas[rN][idxN1]);
    var n2 = parseFloat(dNotas[rN][idxN2]);
    notasPorEst[cN].push({
      materia: String(dNotas[rN][idxMatN] || '').trim(),
      n1: isNaN(n1) ? null : n1,
      n2: isNaN(n2) ? null : n2
    });
  }

  // Indexar alertas existentes de Mañana y Tarde (busca en ambas hojas posibles)
  var alertasData = {};
  CONFIG_SYNC.PESTANAS_SYNC.forEach(function(cfg) {
    var posibles = cfg.alternativasOrigen.concat(cfg.alternativasDestino);
    var shA = _buscarHojaPorAlternativas(ss, posibles);
    if (!shA || shA.getLastRow() < 2) return;
    var vals = shA.getDataRange().getValues();
    var cols = _mapearColumnasPorClave(vals[0]);
    if (cols.CODIGO === undefined) return;

    for (var rA = 1; rA < vals.length; rA++) {
      var cA = _normalizarCodigo(vals[rA][cols.CODIGO]);
      if (!cA) continue;
      if (!alertasData[cA]) alertasData[cA] = [];

      var apoyoTxt = (cols.APOYO !== undefined && vals[rA][cols.APOYO]) ? String(vals[rA][cols.APOYO]).trim() : "";
      var comTxt = (cols.COMUNICACION !== undefined && vals[rA][cols.COMUNICACION]) ? String(vals[rA][cols.COMUNICACION]).trim() : "";

      alertasData[cA].push({
        pestaña: cfg.turno,
        fila: rA + 1,
        tieneApoyo: Boolean(apoyoTxt),
        tieneCom: Boolean(comTxt),
        apoyo: apoyoTxt,
        comunicacion: comTxt
      });
    }
  });

  // Filtrar estudiantes con >= 2 materias reprobadas en 1T Y >= 2 en 2T
  var criticos = [];
  var totalFaltanAmbos = 0;
  var totalFaltaSoloApoyo = 0;
  var totalFaltaSoloCom = 0;
  var totalCumplen = 0;

  for (var codId in notasPorEst) {
    var mats = notasPorEst[codId];
    var rep1 = mats.filter(function(m) { return m.n1 !== null && m.n1 < 51; });
    var rep2 = mats.filter(function(m) { return m.n2 !== null && m.n2 < 51; });

    if (rep1.length >= 2 && rep2.length >= 2) {
      var infoE = mapaEst[codId] || { cod: codId, nombreCompleto: "Sin Nombre Registrado", curso: "S/C", turno: "S/T", ciclo: "S/C" };
      var als = alertasData[codId] || [];

      var tieneApoyo = als.some(function(a) { return a.tieneApoyo; });
      var tieneCom = als.some(function(a) { return a.tieneCom; });

      var repAmbos = rep1.filter(function(m1) {
        return rep2.some(function(m2) { return m2.materia === m1.materia; });
      }).map(function(m) { return _nombreCompletoMateriaCorto(m.materia); });

      var todasRep = [];
      rep1.concat(rep2).forEach(function(m) {
        var nomM = _nombreCompletoMateriaCorto(m.materia);
        if (todasRep.indexOf(nomM) === -1) todasRep.push(nomM);
      });

      var estadoLegal = "🟢 PROTEGIDO (Cumple Apoyo y Comunicación)";
      var accionUrgente = "✓ Registros completos ante autoridades distritales.";

      if (!tieneApoyo && !tieneCom) {
        estadoLegal = "🔴 RIESGO CRÍTICO (Falta Apoyo Y Comunicación)";
        accionUrgente = "REGISTRAR URGENTE: 1) Plan de Apoyo Educativo y 2) Citación/Acta con fecha.";
        totalFaltanAmbos++;
      } else if (!tieneApoyo) {
        estadoLegal = "🟠 RIESGO ALTO (Falta Apoyo Complementario)";
        accionUrgente = "REGISTRAR URGENTE: Adaptaciones y actividades de refuerzo escolar.";
        totalFaltaSoloApoyo++;
      } else if (!tieneCom) {
        estadoLegal = "🟡 RIESGO MEDIO (Falta Estrategia de Comunicación)";
        accionUrgente = "REGISTRAR URGENTE: Acta o constancia de comunicación con fecha a padres.";
        totalFaltaSoloCom++;
      } else {
        totalCumplen++;
      }

      criticos.push({
        turno: infoE.turno,
        curso: infoE.curso,
        codigo: codId,
        estudiante: infoE.nombreCompleto,
        rep1Cnt: rep1.length,
        rep2Cnt: rep2.length,
        matsCriticas: repAmbos.length ? repAmbos.join(", ") : todasRep.slice(0, 4).join(", "),
        tieneApoyo: tieneApoyo ? "✓ REGISTRADO" : "🚨 FALTA",
        tieneCom: tieneCom ? "✓ REGISTRADO" : "⚠️ FALTA",
        estadoLegal: estadoLegal,
        accionUrgente: accionUrgente
      });
    }
  }

  // Ordenar por Curso y Estudiante
  criticos.sort(function(a, b) {
    if (a.curso !== b.curso) return a.curso.localeCompare(b.curso);
    return a.estudiante.localeCompare(b.estudiante);
  });

  // 4. Volcar en pestaña 'AUDITORIA_RIESGO_RETENCION'
  var nombreHojaAuditoria = "AUDITORIA_RIESGO_RETENCION";
  var shAud = ss.getSheetByName(nombreHojaAuditoria);
  if (!shAud) {
    shAud = ss.insertSheet(nombreHojaAuditoria);
  } else {
    shAud.clear();
  }

  var encabezados = [
    "Nº", "TURNO", "CURSO", "CÓDIGO", "ESTUDIANTE",
    "REP 1T", "REP 2T", "MATERIAS CRÍTICAS REPROBADAS",
    "¿APOYO COMPLEMENTARIO?", "¿COMUNICACIÓN CON FECHA?",
    "ESTADO LEGAL ANTE AUTORIDADES", "ACCIÓN URGENTE REQUERIDA DE MAESTROS"
  ];

  var matrixAuditoria = [encabezados];
  for (var i = 0; i < criticos.length; i++) {
    var cr = criticos[i];
    matrixAuditoria.push([
      String(i + 1),
      cr.turno,
      cr.curso,
      cr.codigo,
      cr.estudiante,
      cr.rep1Cnt,
      cr.rep2Cnt,
      cr.matsCriticas,
      cr.tieneApoyo,
      cr.tieneCom,
      cr.estadoLegal,
      cr.accionUrgente
    ]);
  }

  shAud.getRange(1, 1, matrixAuditoria.length, encabezados.length).setValues(matrixAuditoria);

  // Estilizar pestaña ejecutiva
  shAud.getRange(1, 1, 1, encabezados.length)
    .setBackground("#0A2540")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setHorizontalAlignment("center");
  shAud.setFrozenRows(1);

  // FIX PERF-005: construir matriz de colores en memoria y aplicar en 1 sola llamada RPC
  // (antes: N llamadas getRange().setBackground() individuales → ahora: 1 llamada setBackgrounds())
  var colorMatrix = [];
  for (var r = 1; r < matrixAuditoria.length; r++) {
    var estado = matrixAuditoria[r][10];
    var bg = '#FFFFFF';
    if (estado.indexOf('ROJO') !== -1 || estado.indexOf('CRÍTICO') !== -1) bg = '#FEE2E2';
    else if (estado.indexOf('ALTO') !== -1) bg = '#FFEDD5';
    else if (estado.indexOf('MEDIO') !== -1) bg = '#FEF3C7';
    else if (estado.indexOf('PROTEGIDO') !== -1) bg = '#ECFDF5';
    colorMatrix.push(Array(encabezados.length).fill(bg));
  }
  if (colorMatrix.length > 0) {
    shAud.getRange(2, 1, colorMatrix.length, encabezados.length).setBackgrounds(colorMatrix);
  }

  shAud.autoResizeColumns(1, encabezados.length);

  var totalRiesgo = totalFaltanAmbos + totalFaltaSoloApoyo + totalFaltaSoloCom;

  if (ui) {
    ui.alert(
      "⚖️ Diagnóstico Legal de Retención Escolar (RM 0001)",
      "Se ha generado con éxito la pestaña '" + nombreHojaAuditoria + "'.\n\n" +
      "📊 RESUMEN EJECUTIVO INSTITUCIONAL:\n" +
      "• Total estudiantes críticos (>= 2 materias en 1T y 2T): " + criticos.length + "\n" +
      "• 🚨 EN RIESGO LEGAL (Faltan respaldos obligatorios): " + totalRiesgo + " (" + ((totalRiesgo/criticos.length)*100).toFixed(1) + "%)\n" +
      "   - Falta AMBOS (Apoyo y Comunicación): " + totalFaltanAmbos + " estudiantes\n" +
      "   - Falta SOLO Apoyo Complementario: " + totalFaltaSoloApoyo + " estudiantes\n" +
      "   - Falta SOLO Comunicación con fecha: " + totalFaltaSoloCom + " estudiantes\n" +
      "• 🟢 PROTEGIDOS (Cumplen con ambos requisitos): " + totalCumplen + " estudiantes\n\n" +
      "⚠️ IMPORTANTE: Si la Dirección Distrital interviene un caso de retención escolar,\n" +
      "exige obligatoriamente estos dos respaldos para avalar la reprobación del año.",
      ui.ButtonSet.OK
    );
  }

  return {
    ok: true,
    totalCriticos: criticos.length,
    enRiesgo: totalRiesgo,
    faltanAmbos: totalFaltanAmbos,
    faltaApoyo: totalFaltaSoloApoyo,
    faltaCom: totalFaltaSoloCom,
    cumplen: totalCumplen
  };
}

// ==========================================================
// 📋 2. INFORME EJECUTIVO DE BITÁCORAS (MAÑANA Y TARDE)
// ==========================================================
/**
 * Emite el diagnóstico cuantitativo y de completitud de las pestañas
 * de alertas de Secundaria (Mañana y Tarde).
 */
function generarInformeBreveBitacoras() {
  var ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) {}

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    try {
      ss = SpreadsheetApp.openById(CONFIG_SYNC.ID_HOJA_CORREGIDA);
    } catch (eO) {
      ss = SpreadsheetApp.openById(CONFIG_SYNC.ID_HOJA_ORIGINAL_MAESTROS);
    }
  }

  var informe = "";

  CONFIG_SYNC.PESTANAS_SYNC.forEach(function(cfg) {
    var posibles = cfg.alternativasOrigen.concat(cfg.alternativasDestino);
    var sh = _buscarHojaPorAlternativas(ss, posibles);
    if (!sh || sh.getLastRow() < 2) {
      informe += "📌 TURNO " + cfg.turno + ": Pestaña no encontrada o vacía.\n\n";
      return;
    }

    var data = sh.getDataRange().getValues();
    var cols = _mapearColumnasPorClave(data[0]);
    var totalFilas = data.length - 1;
    var estudiantes = {};

    var cntDetalle = 0;
    var cntDisc = 0;
    var cntAcad = 0;
    var cntApoyo = 0;
    var cntCom = 0;

    for (var r = 1; r < data.length; r++) {
      var cod = cols.CODIGO !== undefined ? _normalizarCodigo(data[r][cols.CODIGO]) : "";
      if (cod) estudiantes[cod] = true;

      if (cols.DETALLE !== undefined && data[r][cols.DETALLE] && String(data[r][cols.DETALLE]).trim()) cntDetalle++;
      if (cols.OBS_DISC !== undefined && data[r][cols.OBS_DISC] && String(data[r][cols.OBS_DISC]).trim()) cntDisc++;
      if (cols.OBS_ACAD !== undefined && data[r][cols.OBS_ACAD] && String(data[r][cols.OBS_ACAD]).trim()) cntAcad++;
      if (cols.APOYO !== undefined && data[r][cols.APOYO] && String(data[r][cols.APOYO]).trim()) cntApoyo++;
      if (cols.COMUNICACION !== undefined && data[r][cols.COMUNICACION] && String(data[r][cols.COMUNICACION]).trim()) cntCom++;
    }

    var numEst = Object.keys(estudiantes).length;

    informe += "🏛️ TURNO " + cfg.turno + " (" + sh.getName() + "):\n" +
      "• Total de registros en bitácora: " + totalFilas + " filas\n" +
      "• Estudiantes únicos registrados: " + numEst + " alumnos\n" +
      "• Observación de Detalle pedagógico: " + cntDetalle + " (" + ((cntDetalle/totalFilas)*100).toFixed(1) + "%)\n" +
      "• Observaciones Disciplinarias: " + cntDisc + " (" + ((cntDisc/totalFilas)*100).toFixed(1) + "%)\n" +
      "• Observaciones Académicas: " + cntAcad + " (" + ((cntAcad/totalFilas)*100).toFixed(1) + "%)\n" +
      "• Apoyo Complementario Educativo: " + cntApoyo + " (" + ((cntApoyo/totalFilas)*100).toFixed(1) + "%)\n" +
      "• Estrategias de Comunicación (con fecha): " + cntCom + " (" + ((cntCom/totalFilas)*100).toFixed(1) + "%)\n\n";
  });

  if (ui) {
    ui.alert("📋 Informe de Estado de Bitácoras Secundarias", informe, ui.ButtonSet.OK);
  } else {
    console.log(informe);
  }

  return informe;
}

// ==========================================================
// 🔄 3. TRASPASO DE CORRECCIONES A LA HOJA ORIGINAL DE MAESTROS
// ==========================================================
/**
 * Traspasa las celdas corregidas y con formato enriquecido (RichText con materias en negrita)
 * desde la hoja corregida hacia la hoja original de los maestros, mapeando dinámicamente
 * las columnas por encabezado y las filas por código de estudiante.
 */
function traspasarCorreccionesAHojaMaestros() {
  var ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch (e) {}

  if (ui) {
    var confirmacion = ui.alert(
      "🔄 Traspaso de Correcciones a Hoja de Maestros",
      "Esta operación actualizará la hoja original donde escriben los maestros con:\n\n" +
      "1. Corrección ortográfica y de redacción pedagógica.\n" +
      "2. Formato enriquecido: Nombres de materias en MAYÚSCULAS y NEGRITA.\n" +
      "3. Saltos de línea estructurados tras punto (▪ MATERIA: ...).\n\n" +
      "Hoja Origen (Corregida): " + CONFIG_SYNC.ID_HOJA_CORREGIDA + "\n" +
      "Hoja Destino (Maestros): " + CONFIG_SYNC.ID_HOJA_ORIGINAL_MAESTROS + "\n\n" +
      "¿Deseas proceder con la actualización masiva?",
      ui.ButtonSet.YES_NO
    );
    if (confirmacion !== ui.Button.YES) {
      ui.alert("Operación cancelada por el usuario.");
      return { ok: false, mensaje: "Cancelado" };
    }
  }

  var ssOrigen, ssDestino;
  try {
    ssOrigen = SpreadsheetApp.openById(CONFIG_SYNC.ID_HOJA_CORREGIDA);
  } catch (e) {
    throw new Error("No se pudo abrir la Hoja de Trabajo Corregida: " + e.message);
  }
  try {
    ssDestino = SpreadsheetApp.openById(CONFIG_SYNC.ID_HOJA_ORIGINAL_MAESTROS);
  } catch (e) {
    throw new Error("No se pudo abrir la Hoja Original de Maestros: " + e.message);
  }

  var resumen = {};
  var totalCeldasActualizadas = 0;

  CONFIG_SYNC.PESTANAS_SYNC.forEach(function(cfg) {
    console.log("Iniciando sincronización para turno: " + cfg.turno);
    
    // 1. Localizar pestañas
    var shOrigen = _buscarHojaPorAlternativas(ssOrigen, cfg.alternativasOrigen);
    var shDestino = _buscarHojaPorAlternativas(ssDestino, cfg.alternativasDestino);

    if (!shOrigen) {
      console.warn("⚠️ No se encontró pestaña de origen para " + cfg.turno);
      return;
    }
    if (!shDestino) {
      console.warn("⚠️ No se encontró pestaña de destino para " + cfg.turno);
      return;
    }

    var dataOri = shOrigen.getDataRange().getValues();
    var richOri = shOrigen.getDataRange().getRichTextValues();
    var dataDest = shDestino.getDataRange().getValues();
    var richDest = shDestino.getDataRange().getRichTextValues();

    if (dataOri.length < 2 || dataDest.length < 2) {
      console.warn("Pestañas con registros insuficientes en turno " + cfg.turno);
      return;
    }

    // 2. Mapear encabezados
    var mapaColsOri = _mapearColumnasPorClave(dataOri[0]);
    var mapaColsDest = _mapearColumnasPorClave(dataDest[0]);

    // Verificar que exista columna de código
    if (mapaColsOri.CODIGO === undefined || mapaColsDest.CODIGO === undefined) {
      console.error("Falta columna de Código en origen o destino para " + cfg.turno);
      return;
    }

    // Columnas de texto pedagógico a transferir si existen en ambas:
    var camposATransferir = [
      'DETALLE',
      'OBS_DISC',
      'OBS_ACAD',
      'APOYO',
      'COMUNICACION',
      'DETERMINACIONES'
    ];

    // 3. Crear índice de filas destino
    // Estrategia: Mapear por Código + Índice de ocurrencia (para alumnos con múltiples filas)
    var indexDestino = {};
    for (var rD = 1; rD < dataDest.length; rD++) {
      var codD = _normalizarCodigo(dataDest[rD][mapaColsDest.CODIGO]);
      if (!codD) continue;
      if (!indexDestino[codD]) indexDestino[codD] = [];
      indexDestino[codD].push(rD);
    }

    var celdasTurno = 0;
    var occurrencesOri = {};

    // 4. Recorrer origen y transferir a destino
    for (var rO = 1; rO < dataOri.length; rO++) {
      var codO = _normalizarCodigo(dataOri[rO][mapaColsOri.CODIGO]);
      if (!codO) continue;

      if (occurrencesOri[codO] === undefined) occurrencesOri[codO] = 0;
      else occurrencesOri[codO]++;

      var occ = occurrencesOri[codO];
      var destRows = indexDestino[codO];

      if (!destRows || occ >= destRows.length) {
        continue;
      }

      var rD = destRows[occ];

      // Transferir cada campo mapeado
      for (var k = 0; k < camposATransferir.length; k++) {
        var campo = camposATransferir[k];
        var cO = mapaColsOri[campo];
        var cD = mapaColsDest[campo];

        if (cO !== undefined && cD !== undefined) {
          var valO = dataOri[rO][cO];
          var valD = dataDest[rD][cD];

          var strO = (valO !== null && valO !== undefined) ? String(valO).trim() : "";
          var strD = (valD !== null && valD !== undefined) ? String(valD).trim() : "";

          // Si en origen hay contenido corregido diferente al destino
          if (strO && strO !== strD) {
            dataDest[rD][cD] = valO;
            if (richOri[rO][cO]) {
              richDest[rD][cD] = richOri[rO][cO];
            }
            celdasTurno++;
            totalCeldasActualizadas++;
          }
        }
      }
    }

    // 5. Guardar en bloque en la hoja destino
    if (celdasTurno > 0) {
      shDestino.getDataRange().setRichTextValues(richDest);
      console.log("✅ Turno " + cfg.turno + ": " + celdasTurno + " celdas traspasadas exitosamente.");
    } else {
      console.log("ℹ️ Turno " + cfg.turno + ": No se requirieron cambios (valores idénticos).");
    }

    resumen[cfg.turno] = celdasTurno;
  });

  if (ui) {
    ui.alert(
      "✅ Traspaso Completado con Éxito",
      "Se han sincronizado las correcciones en la Hoja Original de Maestros:\n\n" +
      "• Total de celdas enriquecidas y corregidas: " + totalCeldasActualizadas + "\n" +
      "• Turno Mañana: " + (resumen["MAÑANA"] || 0) + " celdas\n" +
      "• Turno Tarde: " + (resumen["TARDE"] || 0) + " celdas\n\n" +
      "Los maestros ya pueden visualizar los textos limpios, sin errores ortográficos,\n" +
      "con las materias en MAYÚSCULAS/NEGRITAS, y continuar completando el Apoyo y Comunicación.",
      ui.ButtonSet.OK
    );
  }

  return { ok: true, total: totalCeldasActualizadas, resumen: resumen };
}

// ==========================================================
// 🛠️ HELPERS INTERNOS DE NORMALIZACIÓN Y MAPEO
// ==========================================================

function _buscarHojaPorAlternativas(ss, nombres) {
  for (var i = 0; i < nombres.length; i++) {
    var sh = ss.getSheetByName(nombres[i]);
    if (sh) return sh;
  }
  return null;
}

function _normalizarTexto(txt) {
  if (!txt) return "";
  return String(txt)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function _normalizarCodigo(val) {
  if (val === null || val === undefined) return "";
  var s = String(val).trim();
  if (!s) return "";
  var n = parseFloat(s);
  if (!isNaN(n) && Number.isInteger(n)) return String(Math.floor(n));
  return s.replace(/\.0$/, "").trim();
}

function _encontrarIndice(headersNorm, variantes) {
  // 1. Coincidencia EXACTA estricta (Prioridad 1)
  for (var v = 0; v < variantes.length; v++) {
    var varNorm = _normalizarTexto(variantes[v]);
    for (var h = 0; h < headersNorm.length; h++) {
      if (headersNorm[h] === varNorm) {
        return h;
      }
    }
  }
  // 2. Coincidencia PARCIAL (Solo si no hubo exacta)
  for (var v = 0; v < variantes.length; v++) {
    var varNorm = _normalizarTexto(variantes[v]);
    for (var h = 0; h < headersNorm.length; h++) {
      if (headersNorm[h].indexOf(varNorm) !== -1) {
        return h;
      }
    }
  }
  return -1;
}

function _mapearColumnasPorClave(headerRow) {
  var map = {};
  var hNorm = headerRow.map(_normalizarTexto);

  var defs = {
    CODIGO: ['codigo', 'cod_alu', 'codalu', 'id_alumno', 'id'],
    DETALLE: ['detalle', 'a'],
    OBS_DISC: ['observaciones disciplinarias del cuaderno', 'observaciones disciplinarias', 'obs disciplinarias', 'disciplinarias'],
    OBS_ACAD: ['observaciones academicas del cuaderno', 'observaciones academicas', 'obs academicas', 'academicas'],
    APOYO: ['apoyo complementario educativo', 'apoyo complementario', 'check de apoyo', 'apoyo'],
    COMUNICACION: ['estrategias de comunicacion con fecha', 'estrategias de comunicacion', 'estrategias comunicacion', 'comunicacion'],
    DETERMINACIONES: ['determinaciones del consejo', 'determinacion final', 'determinaciones']
  };

  for (var key in defs) {
    var idx = _encontrarIndice(hNorm, defs[key]);
    if (idx !== -1) map[key] = idx;
  }
  return map;
}

function _nombreCompletoMateriaCorto(cod) {
  if (!cod) return "—";
  var c = String(cod).trim().toUpperCase();
  var mapa = {
    'MATEM': 'MATEMÁTICA',
    'SOCIA': 'CIENCIAS SOCIALES',
    'QUIMI': 'QUÍMICA',
    'ARTE': 'ARTES PLÁSTICAS',
    'FILOS': 'FILOSOFÍA Y PSICOLOGÍA',
    'BIOLOGÍA': 'BIOLOGÍA',
    'INGS': 'INGLÉS',
    'FISIC': 'FÍSICA',
    'RELIG': 'VALORES Y RELIGIÓN',
    'LENGU': 'LENGUAJE',
    'PSICO': 'FILOSOFÍA Y PSICOLOGÍA',
    'COMPUTACIÓN': 'COMPUTACIÓN',
    'EDUFI': 'EDUCACIÓN FÍSICA',
    'MUSIC': 'MÚSICA',
    'HISTO': 'HISTORIA',
    'COMYL': 'COMUNICACIÓN Y LENGUAJES',
    'CIENA': 'CIENCIAS NATURALES',
    'TEC': 'TÉCNICA TECNOLÓGICA'
  };
  return mapa[c] || c;
}
