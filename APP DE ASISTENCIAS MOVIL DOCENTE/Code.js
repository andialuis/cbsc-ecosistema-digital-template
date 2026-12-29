// =================================================================
// 📱 ASISTENCIA MÓVIL DOCENTE & REGENCIA - COLEGIO BRITÁNICO SANTA CRUZ
// Versión: 3.0 - Automatización Horaria TM/TT, Recuperador Local y ZIP
// =================================================================

var CURSOS_PRIMARIA_TM = [
  {nombre: "1ro A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "1ro B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "1ro C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "2do A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "2do B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "2do C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "3ro A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "3ro B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "3ro C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "4to A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "4to B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "4to C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "5to A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "5to B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "5to C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "6to A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "6to B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "6to C", id: "TU_GOOGLE_ID_AQUI"}
];

var CURSOS_TARDE = [
  {nombre: "Primaria 1A TT", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "Primaria 2A TT", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "Primaria 3A TT", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "Primaria 4A TT", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "Primaria 5A TT", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "Primaria 6A TT", id: "TU_GOOGLE_ID_AQUI"}
];

var CURSOS_SECUNDARIA_TM = [
  {nombre: "1ro A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "1ro B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "1ro C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "2do A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "2do B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "2do C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "3ro A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "3ro B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "3ro C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "4to A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "4to B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "4to C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "5to A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "5to B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "5to C", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "6to A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "6to B", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "6to C", id: "TU_GOOGLE_ID_AQUI"}
];

var CURSOS_SECUNDARIA_TT = [
  {nombre: "1ro A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "2do A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "3ro A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "4to A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "5to A", id: "TU_GOOGLE_ID_AQUI"},
  {nombre: "6to A", id: "TU_GOOGLE_ID_AQUI"}
];

var PADRON_SPREADSHEET_ID = "TU_GOOGLE_ID_AQUI";
var CORREO_DESTINO_REPORTES = "personal.05@tu-colegio.edu.bo, personal.06@tu-colegio.edu.bo";

function doGet(e) {

  if (e && e.parameter && (e.parameter.completarPrimaria || e.parameter.repararAsistencias)) {
    try {
      var modoParam = e.parameter.completarPrimaria || e.parameter.repararAsistencias;
      var modoEjecucion = String(modoParam) === "ejecutar";
      var fechaDesde = e.parameter.desde || (typeof CBSC_ObtenerFechaInicioGestion === "function" ? CBSC_ObtenerFechaInicioGestion() : "2027-02-01");
      var fechaHasta = e.parameter.hasta || Utilities.formatDate(new Date(), "GMT-4", "yyyy-MM-dd");
      var fechasExtra = e.parameter.fechas ? String(e.parameter.fechas).split(",") : [];
      var nivelParam = e.parameter.nivel || "PRIMARIA_TM";
      var resultado = repararAsistenciasEnBlancoCBSC_(modoEjecucion, fechasExtra, fechaDesde, fechaHasta, nivelParam);
      return ContentService.createTextOutput(JSON.stringify(resultado, null, 2)).setMimeType(ContentService.MimeType.JSON);
    } catch (errComp) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: errComp.message, stack: errComp.stack }, null, 2)).setMimeType(ContentService.MimeType.JSON);
    }
  }

  if (e && e.parameter && e.parameter.inspectCurso) {
    try {
      var cId = e.parameter.inspectCurso;
      var ss = SpreadsheetApp.openById(cId);
      var hoja = ss.getSheetByName("Lista");
      if (!hoja) return ContentService.createTextOutput(JSON.stringify({error: "Hoja Lista no existe"})).setMimeType(ContentService.MimeType.JSON);
      var d = hoja.getDataRange().getValues();
      var disp = hoja.getDataRange().getDisplayValues();
      var rowsToDump = [];
      for (var r = 0; r < Math.min(10, d.length); r++) {
        rowsToDump.push({
          row: r + 1,
          rawTypes: d[r].slice(0, 35).map(function(v){ return typeof v === "object" && v instanceof Date ? "Date(" + Utilities.formatDate(v, "GMT-4", "yyyy-MM-dd") + ")" : typeof v; }),
          rawVals: d[r].slice(0, 35).map(function(v){ return v instanceof Date ? Utilities.formatDate(v, "GMT-4", "yyyy-MM-dd HH:mm") : String(v); }),
          dispVals: disp[r].slice(0, 35)
        });
      }
      return ContentService.createTextOutput(JSON.stringify({
        success: true,
        spreadsheetName: ss.getName(),
        totalRows: d.length,
        totalCols: d[0] ? d[0].length : 0,
        rows: rowsToDump
      }, null, 2)).setMimeType(ContentService.MimeType.JSON);
    } catch(err) {
      return ContentService.createTextOutput(JSON.stringify({error: err.message, stack: err.stack})).setMimeType(ContentService.MimeType.JSON);
    }
  }

  // Control de Acceso Institucional y Selector Multi-Cuenta
  var emailSesion = "";
  try { emailSesion = Session.getActiveUser().getEmail(); } catch(eSes) {}
  if (!emailSesion && e && e.parameter) {
    emailSesion = e.parameter.email || e.parameter.user || e.parameter.correo || "";
  }
  emailSesion = String(emailSesion || "").trim().toLowerCase();
  var activeRole = (e && e.parameter && (e.parameter.activeRole || e.parameter.rol)) ? String(e.parameter.activeRole || e.parameter.rol) : "";

  var autorizado = false;
  if (emailSesion) {
    if (typeof CBSC_EsUsuarioAsistenciaAutorizado === 'function') {
      autorizado = CBSC_EsUsuarioAsistenciaAutorizado(emailSesion, activeRole);
    } else {
      var esDominioInstitucional = emailSesion.emailSesion.indexOf("@tu-colegio.edu.bo") !== -1;
      var esSuperAdmin = emailSesion === "personal.05@tu-colegio.edu.bo" ||
                         emailSesion === "personal.06@tu-colegio.edu.bo" ||
                         emailSesion === "direccion@tu-colegio.edu.bo";
      autorizado = (esDominioInstitucional || esSuperAdmin);
    }
  }

  if (!autorizado) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        "Asistencia Móvil Docente",
        "Para resguardar los registros de asistencia de los estudiantes del Colegio Británico, debes ingresar con tu cuenta oficial @tu-colegio.edu.bo (docentes, tutores y directivos).",
        emailSesion
      );
    }
  }

  var template = HtmlService.createTemplateFromFile('Index');
  template.activeRole = activeRole;
  return template.evaluate()
    .setTitle('Asistencia Móvil • Colegio Británico')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function getCatalogosCursos() {
  return {
    success: true,
    ciclos: [
      { id: "SEC_TM", nombre: "Secundaria TM", cursos: CURSOS_SECUNDARIA_TM },
      { id: "PRIM_TM", nombre: "Primaria TM", cursos: CURSOS_PRIMARIA_TM },
      { id: "PRIM_TT", nombre: "Primaria TT", cursos: CURSOS_TARDE },
      { id: "SEC_TT", nombre: "Secundaria TT", cursos: CURSOS_SECUNDARIA_TT }
    ]
  };
}

// =================================================================
// MOTOR DE NORMALIZACIÓN Y PARSEO DE FECHAS (ROBUSTO Y UNIVERSAL)
// =================================================================

var MESES_MAP = {
  "ene": 0, "enero": 0,
  "feb": 1, "febrero": 1,
  "mar": 2, "marzo": 2,
  "abr": 3, "abril": 3,
  "may": 4, "mayo": 4,
  "jun": 5, "junio": 5,
  "jul": 6, "julio": 6,
  "ago": 7, "agosto": 7,
  "sep": 8, "sept": 8, "set": 8, "septiembre": 8, "setiembre": 8,
  "oct": 9, "octubre": 9,
  "nov": 10, "noviembre": 10,
  "dic": 11, "diciembre": 11
};

var NOMBRES_MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
];

function limpiarTextoFecha(txt) {
  if (txt === null || txt === undefined) return "";
  var s = txt.toString().trim().toLowerCase();
  // Quitar acentos: mié -> mie, miércoles -> miercoles
  s = s.replace(/[áàä]/g, 'a')
       .replace(/[éèë]/g, 'e')
       .replace(/[íìï]/g, 'i')
       .replace(/[óòö]/g, 'o')
       .replace(/[úùü]/g, 'u');
  // Quitar prefijos de nombres de día (lun, mar, mie, jue, vie, etc.)
  s = s.replace(/^(?:lun(?:es)?|mar(?:tes)?|mie(?:rcoles)?|jue(?:ves)?|vie(?:rnes)?|sab(?:ado)?|dom(?:ingo)?)[\s\.,\-_]*/i, '');
  return s.trim();
}

function parsearCualquierFecha(val) {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val)) return val;

  // Si es número serial de Google Sheets (ej: 46287)
  if (typeof val === "number" && val > 30000 && val < 60000) {
    return new Date(Math.round((val - 25569) * 86400 * 1000));
  }

  var s = limpiarTextoFecha(val);
  if (!s) return null;

  // 1. Formato ISO: YYYY-MM-DD o YYYY/MM/DD
  var mIso = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
  if (mIso) {
    return new Date(+mIso[1], +mIso[2] - 1, +mIso[3]);
  }

  // 2. Formatos numéricos: DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM, DD-MM, DD.MM
  var mNum = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})(?:[\/\-\.](\d{2,4}))?/);
  if (mNum) {
    var d = +mNum[1];
    var m = +mNum[2] - 1;
    var y = mNum[3] ? +mNum[3] : 2026;
    if (y < 100) y += 2000;
    return new Date(y, m, d);
  }

  // 3. Formatos con texto de mes: "22-sep", "22 sep", "22 de septiembre", "22.sep"
  var mTxt = s.match(/^(\d{1,2})[\s\-_de\.\/]+([a-z]{3,10})(?:[\s\-_de\.\/]+(\d{2,4}))?/);
  if (mTxt) {
    var d2 = +mTxt[1];
    var mesStr = mTxt[2].substring(0, 3);
    if (MESES_MAP.hasOwnProperty(mesStr)) {
      var m2 = MESES_MAP[mesStr];
      var y2 = mTxt[3] ? +mTxt[3] : 2026;
      if (y2 < 100) y2 += 2000;
      return new Date(y2, m2, d2);
    }
  }

  return null;
}

function coincidenFechas(celdaFecha, targetStr) {
  if (celdaFecha === null || celdaFecha === undefined || !targetStr) return false;

  var p = targetStr.split("-"); // "YYYY-MM-DD"
  var tYear = Number(p[0]);
  var tMonth = Number(p[1]) - 1; // 0-indexed (8 = Septiembre)
  var tDay = Number(p[2]);

  // 1. Si es un objeto Date nativo
  if (celdaFecha instanceof Date && !isNaN(celdaFecha.getTime())) {
    try {
      if (Utilities.formatDate(celdaFecha, "GMT-4", "yyyy-MM-dd") === targetStr) return true;
      if (Utilities.formatDate(celdaFecha, "GMT", "yyyy-MM-dd") === targetStr) return true;
    } catch(e) {}
    if (celdaFecha.getDate() === tDay && celdaFecha.getMonth() === tMonth && (!tYear || celdaFecha.getFullYear() === tYear)) return true;
    if (celdaFecha.getUTCDate() === tDay && celdaFecha.getUTCMonth() === tMonth && (!tYear || celdaFecha.getUTCFullYear() === tYear)) return true;

    // Compensar posibles desfaces de huso horario (medianoche UTC vs GMT-4)
    var dShiftPlus = new Date(celdaFecha.getTime() + (12 * 60 * 60 * 1000));
    if (dShiftPlus.getDate() === tDay && dShiftPlus.getMonth() === tMonth) return true;
    if (dShiftPlus.getUTCDate() === tDay && dShiftPlus.getUTCMonth() === tMonth) return true;

    var dShiftMinus = new Date(celdaFecha.getTime() - (12 * 60 * 60 * 1000));
    if (dShiftMinus.getDate() === tDay && dShiftMinus.getMonth() === tMonth) return true;
    if (dShiftMinus.getUTCDate() === tDay && dShiftMinus.getUTCMonth() === tMonth) return true;
  }

  // 2. Si es número serial de hoja de cálculo (> 30000)
  if (typeof celdaFecha === "number" && celdaFecha > 30000 && celdaFecha < 60000) {
    var dFromSerial = new Date(Math.round((celdaFecha - 25569) * 86400 * 1000));
    try {
      if (Utilities.formatDate(dFromSerial, "GMT", "yyyy-MM-dd") === targetStr) return true;
      if (Utilities.formatDate(dFromSerial, "GMT-4", "yyyy-MM-dd") === targetStr) return true;
    } catch(e) {}
    if (dFromSerial.getUTCDate() === tDay && dFromSerial.getUTCMonth() === tMonth) return true;
    var dSPlus = new Date(dFromSerial.getTime() + (12 * 60 * 60 * 1000));
    if (dSPlus.getUTCDate() === tDay && dSPlus.getUTCMonth() === tMonth) return true;
  }

  // 3. Si se puede parsear como fecha con el motor universal
  var fObj = parsearCualquierFecha(celdaFecha);
  if (fObj) {
    if (fObj.getDate() === tDay && fObj.getMonth() === tMonth && (!tYear || fObj.getFullYear() === tYear)) return true;
    if (fObj.getUTCDate() === tDay && fObj.getUTCMonth() === tMonth && (!tYear || fObj.getUTCFullYear() === tYear)) return true;
  }

  // 4. Comparación de texto limpio
  var s = limpiarTextoFecha(celdaFecha);
  if (!s) return false;
  if (s === targetStr || s.indexOf(targetStr) === 0) return true;

  // DD/MM/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM, DD-MM, DD.MM
  var mNum = s.match(/^(\d{1,2})[\/\-\.](\d{1,2})(?:[\/\-\.](\d{2,4}))?/);
  if (mNum) {
    var d = Number(mNum[1]);
    var m = Number(mNum[2]) - 1;
    var y = mNum[3] ? Number(mNum[3]) : tYear;
    if (y < 100) y += 2000;
    if (d === tDay && m === tMonth && (y === tYear || !tYear)) return true;
  }

  // "23-sep", "23 sep", "23 sept", "23 de septiembre", "23.sep"
  var mTxt = s.match(/^(\d{1,2})[\s\-_de\.\/]+([a-z]{3,10})(?:[\s\-_de\.\/]+(\d{2,4}))?/);
  if (mTxt) {
    var d2 = Number(mTxt[1]);
    var mesKey = mTxt[2].substring(0, 3);
    if (MESES_MAP.hasOwnProperty(mesKey)) {
      var m2 = MESES_MAP[mesKey];
      var y2 = mTxt[3] ? Number(mTxt[3]) : tYear;
      if (y2 < 100) y2 += 2000;
      if (d2 === tDay && m2 === tMonth && (y2 === tYear || !tYear)) return true;
    }
  }

  return false;
}

function detectarFilaFechas(datos) {
  if (!datos || datos.length === 0) return 3;
  var maxFechas = 0;
  var filaElegida = 3; // Fila 4 en Sheets (estándar CBSC)

  var limite = Math.min(12, datos.length);
  for (var f = 0; f < limite; f++) {
    if (!datos[f]) continue;
    var cFechas = 0;
    for (var col = 3; col < datos[f].length; col++) {
      var val = datos[f][col];
      if (val instanceof Date && !isNaN(val.getTime())) {
        cFechas++;
      } else if (parsearCualquierFecha(val)) {
        cFechas++;
      } else if (typeof val === "number" && val >= 1 && val <= 31) {
        cFechas++;
      }
    }
    if (cFechas > maxFechas) {
      maxFechas = cFechas;
      filaElegida = f;
    }
  }
  return filaElegida;
}

function columnaPerteneceAMes(col, filaFechas, datos, displayDatos, tMonth) {
  var targetMes = NOMBRES_MESES[tMonth];
  var abrevs = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
  var targetAbrev = abrevs[tMonth];

  // Escanear hacia la izquierda (hasta 40 columnas) en filas 0 a filaFechas para celdas combinadas de mes
  var limiteIzquierda = Math.max(0, col - 40);
  for (var c = col; c >= limiteIzquierda; c--) {
    for (var r = 0; r <= filaFechas; r++) {
      var rawVal = (datos && datos[r]) ? (datos[r][c] || "").toString().toLowerCase() : "";
      var dispVal = (displayDatos && displayDatos[r]) ? (displayDatos[r][c] || "").toString().toLowerCase() : "";
      var txt = rawVal + " " + dispVal;
      if (txt.indexOf(targetMes) !== -1 || txt.indexOf(targetAbrev) !== -1 || (targetAbrev === "sep" && txt.indexOf("set") !== -1)) {
        return true;
      }
    }
  }
  return false;
}

function buscarColumnaFecha(datos, displayDatos, targetStr) {
  if (!datos || datos.length === 0 || !targetStr) return { colIndex: -1, filaFechas: -1 };

  var p = targetStr.split("-");
  var tYear = Number(p[0]);
  var tMonth = Number(p[1]) - 1; // 0-indexed
  var tDay = Number(p[2]);

  var maxFila = Math.min(12, datos.length);
  var filaDetectada = detectarFilaFechas(datos);

  // FASE 1: Búsqueda exacta de fecha completa (Date, serial, DD/MM, DD-mes, etc.)
  // Primero en la fila detectada
  if (filaDetectada >= 0 && filaDetectada < datos.length) {
    for (var j = 3; j < datos[filaDetectada].length; j++) {
      var rawVal = datos[filaDetectada][j];
      var dispVal = (displayDatos && displayDatos[filaDetectada]) ? displayDatos[filaDetectada][j] : "";
      if (coincidenFechas(rawVal, targetStr) || coincidenFechas(dispVal, targetStr)) {
        return { colIndex: j, filaFechas: filaDetectada };
      }
    }
  }

  // Luego en todas las primeras 12 filas
  for (var f = 0; f < maxFila; f++) {
    if (f === filaDetectada) continue;
    if (!datos[f]) continue;
    for (var col = 3; col < datos[f].length; col++) {
      var rVal = datos[f][col];
      var dVal = (displayDatos && displayDatos[f]) ? displayDatos[f][col] : "";
      if (coincidenFechas(rVal, targetStr) || coincidenFechas(dVal, targetStr)) {
        Logger.log("Fecha " + targetStr + " encontrada en fila alternativa " + (f + 1) + ", columna " + (col + 1));
        return { colIndex: col, filaFechas: f };
      }
    }
  }

  // FASE 2: Búsqueda por número de día (1..31) bajo encabezado de mes correspondiente
  // (Caso típico en CBSC: fila 3 o 4 tiene solo los días 1, 2, ... 23, y arriba fila 2 dice "SEPTIEMBRE")
  var filasAEvaluar = [filaDetectada, 3, 2, 4, 1, 0];
  for (var k = 0; k < filasAEvaluar.length; k++) {
    var fRow = filasAEvaluar[k];
    if (fRow < 0 || fRow >= datos.length || !datos[fRow]) continue;

    for (var cIndex = 3; cIndex < datos[fRow].length; cIndex++) {
      var rV = datos[fRow][cIndex];
      var dV = (displayDatos && displayDatos[fRow]) ? displayDatos[fRow][cIndex] : "";

      var numDia = -1;
      if (typeof rV === "number" && rV >= 1 && rV <= 31) {
        numDia = rV;
      } else {
        var strLimpio = limpiarTextoFecha(dV || rV);
        var matchDiaSolo = strLimpio.match(/^(\d{1,2})\.?$/);
        if (matchDiaSolo) {
          numDia = Number(matchDiaSolo[1]);
        }
      }

      if (numDia === tDay) {
        // Verificar si esta columna pertenece al mes correspondiente
        if (columnaPerteneceAMes(cIndex, fRow, datos, displayDatos, tMonth)) {
          Logger.log("Fecha " + targetStr + " encontrada por día " + tDay + " en mes correspondiente, col " + (cIndex + 1));
          return { colIndex: cIndex, filaFechas: fRow };
        }
      }
    }
  }

  // FASE 3: Fallback permisivo: si hay una columna en la fila de fechas cuyo valor numérico es exactamente tDay
  if (filaDetectada >= 0 && filaDetectada < datos.length) {
    for (var c2 = 3; c2 < datos[filaDetectada].length; c2++) {
      var raw2 = datos[filaDetectada][c2];
      var disp2 = (displayDatos && displayDatos[filaDetectada]) ? displayDatos[filaDetectada][c2] : "";
      var nD = Number(raw2) || Number(limpiarTextoFecha(disp2).replace(/[^0-9]/g, ''));
      if (nD === tDay) {
        Logger.log("Fecha " + targetStr + " asignada por fallback de día " + tDay + " en col " + (c2 + 1));
        return { colIndex: c2, filaFechas: filaDetectada };
      }
    }
  }

  Logger.log("No se pudo localizar columna para fecha: " + targetStr);
  return { colIndex: -1, filaFechas: filaDetectada };
}

/**
 * Normaliza cualquier texto a mayúsculas sin tildes ni caracteres diacríticos.
 */
function normalizarTexto(str) {
  return (str || "").toString().toUpperCase().trim()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

/**
 * Determina si un valor de texto o celda corresponde a un encabezado de planilla o error de fórmula.
 */
function esTextoCabeceraEstudiante_(texto) {
  if (texto === null || texto === undefined) return false;
  var raw = (texto || "").toString().trim();
  if (!raw) return false;
  var t = normalizarTexto(raw).replace(/\./g, ""); // "COD." -> "COD", "N°" -> "N°"

  // Detección de errores de fórmula de Google Sheets / Excel
  if (raw.indexOf("#") === 0 || t.indexOf("#REF") !== -1 || t.indexOf("#VALUE") !== -1 || t.indexOf("#N/A") !== -1 || t.indexOf("#NAME") !== -1 || t.indexOf("#NULL") !== -1) {
    return true;
  }

  // Palabras reservadas de cabeceras de columnas
  return (
    t === "COD" || t === "CODIGO" || t === "CÓDIGO" || t === "RUDE" || t === "ID" ||
    t === "NRO" || t === "NO" || t === "N" || t === "N°" || t === "Nº" || t === "#" ||
    t === "MATRICULA" || t === "COD_ALU" ||
    t === "APELLIDO" || t === "APELLIDOS" || t === "PATERNO" || t === "MATERNO" ||
    t === "APELLIDO PATERNO" || t === "APELLIDO MATERNO" ||
    t === "PRIMER APELLIDO" || t === "SEGUNDO APELLIDO" ||
    t === "NOMBRE" || t === "NOMBRES" ||
    t === "ESTUDIANTE" || t === "ALUMNO" ||
    t === "APELLIDOS Y NOMBRES" || t === "NOMBRES Y APELLIDOS" || t === "NOMBRE COMPLETO" ||
    t === "FECHA" || t === "ASISTENCIA" || t === "CURSO" || t === "PARALELO" || t === "TURNO" ||
    t === "TOTAL" || t === "TOTALES" || t === "FIRMA" || t === "FIRMAS" ||
    t === "OBSERVACION" || t === "OBSERVACIONES"
  );
}

function buscarInicioEstudiantes(datos, filaFechas) {
  if (!datos || datos.length === 0) return 4;
  var fInicio = (filaFechas >= 0 ? filaFechas + 1 : 4);
  for (var f = fInicio; f < datos.length; f++) {
    var fila = datos[f] || [];
    var c0 = fila[0];
    var c1 = fila[1];
    var c2 = fila[2];
    var c3 = fila[3];

    // Descartar si cualquiera de las columnas principales contiene texto de cabecera o error de fórmula
    if (esTextoCabeceraEstudiante_(c0) || esTextoCabeceraEstudiante_(c1) ||
        esTextoCabeceraEstudiante_(c2) || esTextoCabeceraEstudiante_(c3)) {
      continue;
    }

    var n = Number(c0);
    var cod = (c2 || c1 || "").toString().trim();
    var ap1 = fila.length > 3 ? (c3 || "").toString().trim() : "";

    // Criterio 1: Número correlativo > 0 y texto no-cabecera en código o apellido
    if (n > 0 && !isNaN(n) && (cod.length > 0 || ap1.length >= 2)) {
      return f;
    }

    // Criterio 2: Código escolar numérico (>= 4 dígitos) o alfanumérico válido y apellido válido
    var codValido = /^\d{4,}$/.test(cod) || (cod.length >= 3 && !/^(COD|RUDE|NRO|ID|#)/i.test(cod));
    if (codValido && ap1.length >= 2 && !esTextoCabeceraEstudiante_(ap1)) {
      return f;
    }
  }
  return Math.max(7, filaFechas + 1);
}

/**
 * Detecta dinámicamente los índices de columnas para estudiantes y fechas en la hoja de asistencia,
 * garantizando compatibilidad 100% resiliente con esquemas de hojas de cálculo modificadas.
 */
function detectarIndicesColumnasCurso(datos, filaFechas, filaInicio) {
  var indices = {
    colNro: 0,
    colCodigo: 2,
    colPaterno: 3,
    colMaterno: 4,
    colNombres: 5,
    colNombreCompleto: -1,
    colInicioFechas: 8
  };

  if (!datos || datos.length === 0) return indices;

  var rMin = Math.max(0, (filaFechas || 3) - 2);
  var rMax = Math.min((filaInicio || 8) + 1, datos.length);
  for (var r = rMin; r < rMax; r++) {
    var fila = datos[r] || [];
    var maxC = Math.min(fila.length, 12);
    for (var c = 0; c < maxC; c++) {
      var txt = normalizarTexto(fila[c]);
      var txtSinPunto = txt.replace(/\./g, "");
      if (txtSinPunto === "RUDE" || txtSinPunto === "CODIGO" || txtSinPunto === "COD" || txtSinPunto === "COD_ALU" || txtSinPunto === "ID" || txtSinPunto === "MATRICULA") {
        indices.colCodigo = c;
      } else if (txt === "PATERNO" || txt === "APELLIDO PATERNO" || txt === "PRIMER APELLIDO") {
        indices.colPaterno = c;
      } else if (txt === "MATERNO" || txt === "APELLIDO MATERNO" || txt === "SEGUNDO APELLIDO") {
        indices.colMaterno = c;
      } else if (txt === "NOMBRES" || txt === "NOMBRE") {
        indices.colNombres = c;
      } else if (txt === "ESTUDIANTE" || txt === "APELLIDOS Y NOMBRES" || txt === "NOMBRE COMPLETO") {
        indices.colNombreCompleto = c;
      }
    }
  }

  return indices;
}

// Helper de resolución de destino de curso (Fase 2: soporte dual legado e integrado multi-pestaña)
function CBSC_Sheets_resolverDestinoCurso_(cursoId) {
  if (!cursoId) return { spreadsheetId: '', sheetName: 'Lista', esConsolidado: false };
  var raw = String(cursoId).trim();
  var hashIdx = raw.indexOf('#');
  if (hashIdx !== -1) {
    var ssId = raw.substring(0, hashIdx).trim();
    var pestana = raw.substring(hashIdx + 1).trim();
    return { spreadsheetId: ssId, sheetName: pestana || 'Lista', esConsolidado: true };
  }
  return { spreadsheetId: raw, sheetName: 'Lista', esConsolidado: false };
}

// Lectura de rango completo hasta columna ZZ (más de 700 columnas)
function leerDatosCursoRapido(spreadsheetId) {
  var dest = CBSC_Sheets_resolverDestinoCurso_(spreadsheetId);
  var targetId = dest.spreadsheetId;
  var targetSheet = dest.sheetName;

  try {
    var rangeStr = "'" + targetSheet + "'!A1:ZZ120";
    var resp = Sheets.Spreadsheets.Values.get(targetId, rangeStr, {
      valueRenderOption: 'FORMATTED_VALUE',
      dateTimeRenderOption: 'FORMATTED_STRING'
    });
    if (resp && resp.values && resp.values.length > 8) {
      return resp.values;
    }
  } catch (e) {
    Logger.log("Sheets API get fallo, usando openById: " + e.message);
  }

  try {
    var ss = SpreadsheetApp.openById(targetId);
    var hoja = ss.getSheetByName(targetSheet) || ss.getSheets()[0];
    if (!hoja) return null;
    return hoja.getDataRange().getValues();
  } catch (e2) {
    Logger.log("SpreadsheetApp fallback fallo: " + e2.message);
    return null;
  }
}

function _normalizarCadenaSimple_(txt) {
  if (!txt) return "";
  return txt.toString().trim().toUpperCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Descompone un nombre o cadena de curso en sus componentes estructurales
 * (grado numérico 1-6, paralelo A-D, turno TM/TT y nivel Primaria/Secundaria/Inicial).
 */
function _extraerComponentesCurso_(str) {
  if (!str) return null;
  var s = str.toString().trim().toUpperCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  var turno = (s.indexOf("TT") !== -1 || s.indexOf("TARDE") !== -1) ? "TT" : "TM";

  var nivel = "";
  if (s.indexOf("INI") !== -1 || s.indexOf("KINDER") !== -1) nivel = "INICIAL";
  else if (s.indexOf("SEC") !== -1) nivel = "SECUNDARIA";
  else if (s.indexOf("PRI") !== -1) nivel = "PRIMARIA";

  // Extraer grado (1 a 6)
  var mGrado = s.match(/(?:^|\D)([1-6])(?:RO|DO|TO|ERO|RA|DA|TA|°|\.|\b)/) || s.match(/([1-6])/);
  var grado = mGrado ? mGrado[1] : "";

  // Extraer paralelo (A, B, C, D) respetando sufijos
  var mPar2 = s.match(/([1-6])\s*([A-D])\b/) || s.match(/\b([A-D])\b/);
  var paralelo = mPar2 ? (mPar2[2] || mPar2[1]) : "";
  if (!paralelo) {
    var mPar = s.match(/(?:^|\s|[1-6])\s*([A-D])(?:\s|$|[A-Z])/);
    paralelo = mPar ? mPar[1] : "";
  }

  return { grado: grado, paralelo: paralelo, turno: turno, nivel: nivel, raw: str };
}

/**
 * Compara dos representaciones textuales de cursos con tolerancia a variaciones
 * institucionales (ej: "Primaria 6C TM", "6to C", "6C", "6to C Primaria TM").
 */
function _coincideCursoFlexible_(c1, c2) {
  if (!c1 || !c2) return false;
  var s1 = _normalizarCadenaSimple_(c1);
  var s2 = _normalizarCadenaSimple_(c2);
  if (s1 === s2) return true;
  if (s1.indexOf(s2) !== -1 || s2.indexOf(s1) !== -1) return true;

  var k1 = _extraerComponentesCurso_(c1);
  var k2 = _extraerComponentesCurso_(c2);
  if (!k1 || !k2) return false;

  // Turno obligatorio: TM no coincide con TT
  if (k1.turno !== k2.turno) return false;

  // Si ambos definen explícitamente nivel y son distintos (ej Primaria vs Secundaria)
  if (k1.nivel && k2.nivel && k1.nivel !== k2.nivel) return false;

  // Grado y Paralelo
  if (k1.grado && k2.grado && k1.grado === k2.grado) {
    if (k1.paralelo && k2.paralelo && k1.paralelo === k2.paralelo) {
      return true;
    }
  }
  return false;
}

var _CACHE_PADRON_MAPA = null;
var _CACHE_PADRON_MAPA_RETIRADOS = {};
var _CACHE_PADRON_MAPA_CURSOS = {};

/**
 * Obtiene el mapa { [codigo]: "APELLIDOS Y NOMBRES COMPLETOS" } desde el Padrón Central CBSC
 * como Single Source of Truth para asegurar nombres completos en todas las vistas y reportes,
 * además de mapear estudiantes retirados/abandonados y cursos asignados.
 */
function obtenerMapaNombresPadron_() {
  if (_CACHE_PADRON_MAPA && Object.keys(_CACHE_PADRON_MAPA).length > 0) {
    return _CACHE_PADRON_MAPA;
  }
  var mapa = {};
  var mapaRet = {};
  var mapaCur = {};
  try {
    var ssPadron = SpreadsheetApp.openById('TU_GOOGLE_ID_AQUI');
    var shPadron = ssPadron.getSheetByName('Hoja1') || ssPadron.getSheetByName('Estudiantes') || ssPadron.getSheets()[0];
    if (shPadron) {
      var d = shPadron.getDataRange().getValues();
      if (d && d.length > 1) {
        var colsPad = (typeof CBSC_DetectarColumnasPadronHoja1_ === 'function')
          ? CBSC_DetectarColumnasPadronHoja1_(d[0])
          : null;
        var h = d[0].map(function(x) { return String(x || '').trim().toUpperCase(); });
        var idxEstado = -1;
        for (var c = 0; c < h.length; c++) {
          if (h[c] === 'ESTADO' || h[c] === 'CONDICION' || h[c] === 'SITUACION') {
            idxEstado = c; break;
          }
        }

        for (var i = 1; i < d.length; i++) {
          var info = (colsPad && typeof CBSC_ExtraerFilaPadronHoja1_ === 'function')
            ? CBSC_ExtraerFilaPadronHoja1_(d[i], colsPad)
            : null;
          var cod = info ? (info.codigo || info.codAlu) : String(d[i][1] || '').trim();
          var nom = info ? info.nombreCompleto : (String(d[i][2] || '').trim() + ' ' + String(d[i][3] || '').trim() + ' ' + String(d[i][4] || '').trim()).replace(/\s+/g, ' ').trim();
          var est = info ? info.estado : (idxEstado !== -1 ? String(d[i][idxEstado] || '').trim().toUpperCase() : '');
          var curAlu = info ? (info.curso || '') : String(d[i][0] || '').trim();

          if (cod && nom) {
            mapa[cod] = nom;
          }
          if (info && info.ci && nom) {
            mapa[info.ci] = nom;
          }
          if (curAlu) {
            if (cod) mapaCur[cod] = curAlu;
            if (nom) mapaCur[nom.toUpperCase()] = curAlu;
          }
          if (est.indexOf('RETIRAD') !== -1 || est.indexOf('ABANDON') !== -1) {
            var stVal = est.indexOf('RETIRAD') !== -1 ? 'RETIRADO' : 'ABANDONO';
            if (cod) mapaRet[cod] = stVal;
            if (nom) mapaRet[nom.toUpperCase()] = stVal;
          }
        }
      }
    }
  } catch(e) {
    Logger.log("Aviso al consultar Padrón Central: " + e.message);
  }
  _CACHE_PADRON_MAPA = mapa;
  _CACHE_PADRON_MAPA_RETIRADOS = mapaRet;
  _CACHE_PADRON_MAPA_CURSOS = mapaCur;
  return mapa;
}

/**
 * Extrae y normaliza el nombre completo de un estudiante desde una fila de planilla,
 * resolviendo de forma resiliente encabezados combinados (merged cells), columnas divididas
 * (Paterno, Materno, Nombres) y enriqueciendo desde el Padrón Central si el nombre está truncado.
 */
function extraerNombreCompletoEstudiante_(fila, cols, idEstudiante, mapaPadron) {
  var nombre = "";

  if (cols && cols.colNombreCompleto !== -1 && fila[cols.colNombreCompleto]) {
    var base = String(fila[cols.colNombreCompleto]).trim();
    var partes = base.split(/\s+/).filter(Boolean);

    // Si la celda ya tiene al menos 2 palabras (ej. "AGUILERA GUGGENBERGER NICOLAS"), es el nombre completo
    if (partes.length >= 2) {
      nombre = base;
    } else {
      // Si solo tiene 1 palabra (ej. "AGUILERA"), verificar si las columnas contiguas tienen Materno y Nombres
      var colM = cols.colNombreCompleto + 1;
      var colN = cols.colNombreCompleto + 2;
      var txtM = String((fila && fila[colM]) || '').trim();
      var txtN = String((fila && fila[colN]) || '').trim();

      var esTextoM = txtM && isNaN(Number(txtM)) && !/^(ACTIVO|RETIRADO|P|F|R|L|FJ|E|\d+)$/i.test(txtM);
      var esTextoN = txtN && isNaN(Number(txtN)) && !/^(ACTIVO|RETIRADO|P|F|R|L|FJ|E|\d+)$/i.test(txtN);

      if (esTextoM && esTextoN) {
        nombre = (base + " " + txtM + " " + txtN).trim();
      } else if (esTextoM) {
        nombre = (base + " " + txtM).trim();
      } else {
        nombre = base;
      }
    }
  }

  // Si no se obtuvo nombre completo de 2+ palabras o colNombreCompleto no estaba definido:
  if (!nombre || nombre.split(/\s+/).length < 2) {
    if (cols) {
      var n1 = String((fila && fila[cols.colPaterno]) || '').trim();
      var n2 = String((fila && fila[cols.colMaterno]) || '').trim();
      var n3 = String((fila && fila[cols.colNombres]) || '').trim();
      var candidato = [n1, n2, n3].filter(function(p) {
        return p && isNaN(Number(p)) && !/^(ACTIVO|RETIRADO|P|F|R|L|FJ|E|\d+)$/i.test(p);
      }).join(' ').trim();
      if (candidato && candidato.split(/\s+/).length > nombre.split(/\s+/).length) {
        nombre = candidato;
      }
    }
  }

  // Enriquecer con Padrón Central si aún tiene 1 sola palabra o está incompleto
  if (idEstudiante) {
    var codLimpio = String(idEstudiante).trim();
    if (mapaPadron && mapaPadron[codLimpio]) {
      if (!nombre || nombre.split(/\s+/).length < 2 || mapaPadron[codLimpio].split(/\s+/).length > nombre.split(/\s+/).length) {
        nombre = mapaPadron[codLimpio];
      }
    }
  }

  if (esTextoCabeceraEstudiante_(nombre)) return "";
  return nombre.trim();
}

/**
 * Auto-sanación resiliente de planillas de curso:
 * 1. Resuelve errores de derrame (#REF!) causados por celdas estáticas bloqueantes (ej. RETIRADO en columna E).
 * 2. Si la hoja no tiene fórmula o la nómina está vacía/incompleta (< 15 estudiantes), restaura la nómina
 *    oficial desde el Padrón Central CBSC preservando intactas las columnas históricas de fechas (G en adelante).
 */
/**
 * PROTECCIÓN INSTITUCIONAL CBSC:
 * NUNCA se debe sobreescribir, borrar ni reordenar la nómina de estudiantes en las hojas de cálculo.
 * Los estudiantes retirados o cambiados de paralelo deben permanecer en su fila física
 * para preservar de forma sagrada el historial de asistencias (columnas G en adelante).
 * La exclusión se realiza EXCLUSIVAMENTE a nivel de la app móvil.
 */
function repararYRestaurarNominaCurso_(cursoId, cursoNombre) {
  Logger.log("[Protección Nómina] repararYRestaurarNominaCurso_ desactivado para salvaguardar la hoja física de " + cursoNombre);
  return null;
}

// =================================================================
// ENDPOINTS PARA LA WEB APP MÓVIL
// =================================================================

function obtenerEstudiantesCurso(cursoId, fechaStr) {
  try {
    if (!cursoId) throw new Error("ID de curso no especificado");
    if (!fechaStr) fechaStr = Utilities.formatDate(new Date(), "GMT-4", "yyyy-MM-dd");

    var todosCursos = [].concat(CURSOS_PRIMARIA_TM || [], CURSOS_TARDE || [], CURSOS_SECUNDARIA_TM || [], CURSOS_SECUNDARIA_TT || []);
    var cursoNombre = "";
    for (var cK = 0; cK < todosCursos.length; cK++) {
      if (todosCursos[cK].id === cursoId || (cursoId && cursoId.indexOf(todosCursos[cK].id) !== -1)) {
        cursoNombre = todosCursos[cK].nombre;
        break;
      }
    }

    var datos = leerDatosCursoRapido(cursoId);

    // Fallback con SpreadsheetApp si Sheets API no trajo suficientes filas
    if (!datos || datos.length < 8) {
      try {
        var destFb0 = CBSC_Sheets_resolverDestinoCurso_(cursoId);
        var ssFb0 = SpreadsheetApp.openById(destFb0.spreadsheetId);
        var hojaFb0 = ssFb0.getSheetByName(destFb0.sheetName) || ssFb0.getSheets()[0];
        if (hojaFb0) datos = hojaFb0.getDataRange().getValues();
      } catch(eFb0) {}
    }

    if (!datos || datos.length < 8) {
      throw new Error("No se pudieron leer los datos del curso");
    }

    var resFecha = buscarColumnaFecha(datos, datos, fechaStr);
    var colFechaIndex = resFecha.colIndex;
    var filaFechas = resFecha.filaFechas >= 0 ? resFecha.filaFechas : 3;

    // Si aún no se encontró, probar con SpreadsheetApp
    if (colFechaIndex === -1) {
      try {
        var destFb = CBSC_Sheets_resolverDestinoCurso_(cursoId);
        var ssFallback = SpreadsheetApp.openById(destFb.spreadsheetId);
        var hojaFallback = ssFallback.getSheetByName(destFb.sheetName) || ssFallback.getSheets()[0];
        if (hojaFallback) {
          var dRaw = hojaFallback.getDataRange().getValues();
          var dDisp = hojaFallback.getDataRange().getDisplayValues();
          var resFallback = buscarColumnaFecha(dRaw, dDisp, fechaStr);
          if (resFallback.colIndex !== -1) {
            colFechaIndex = resFallback.colIndex;
            filaFechas = resFallback.filaFechas;
          }
        }
      } catch(eFb) {}
    }

    var inicio = buscarInicioEstudiantes(datos, filaFechas);
    var cols = detectarIndicesColumnasCurso(datos, filaFechas, inicio);
    var mapaPadron = obtenerMapaNombresPadron_();

    var estudiantes = [];
    for (var i = inicio; i < datos.length; i++) {
      var fila = datos[i] || [];
      var codigo = (fila[cols.colCodigo] || "").toString().trim();
      var nombre = extraerNombreCompletoEstudiante_(fila, cols, codigo, mapaPadron);

      // 1. Un estudiante válido DEBE tener nombre real (mínimo 2 letras)
      if (!nombre || nombre.length < 2) continue;

      // 2. Filtrar cabeceras o etiquetas residuales (COD, COD., RUDE, ID, etc.)
      if (esTextoCabeceraEstudiante_(codigo) || esTextoCabeceraEstudiante_(nombre) || (codigo && /^(COD|RUDE|NRO|ID|#)/i.test(codigo.replace(/\./g, '')))) continue;

      // 3. Filtrar fórmulas con error (#REF!, #N/A, #VALUE!, etc.)
      if (codigo.indexOf("#") === 0 || nombre.indexOf("#") === 0) continue;

      // 4. Filtrar filas de totales o control
      var nomUp = (nombre || "").toUpperCase();
      if (nomUp.indexOf("TOTAL") !== -1 || nomUp.indexOf("FIRMA") !== -1 || nomUp.indexOf("OBSERVACION") !== -1) continue;

      // Detección de situación institucional (Cambio de paralelo, Retiro, Abandono)
      // Salvaguarda: Solo auditar columnas demográficas 1 a 6 (A-F), NUNCA columnas de fechas
      var situacion = "";
      var colMaxDemog = Math.min(fila.length, 7);
      for (var colE = 1; colE < colMaxDemog; colE++) {
        var valE = (fila[colE] || "").toString().trim().toUpperCase();
        if (valE.indexOf("RETIRAD") !== -1) {
          situacion = "RETIRADO"; break;
        } else if (valE.indexOf("CAMBIO") !== -1 || valE.indexOf("TRASPASO") !== -1 || valE.indexOf("PARALELO") !== -1) {
          situacion = "CAMBIO DE PARALELO"; break;
        } else if (valE.indexOf("ABANDON") !== -1) {
          situacion = "ABANDONO"; break;
        }
      }

      // Si no fue detectado en la planilla del curso, verificar en el Padrón Central
      if (!situacion) {
        if (_CACHE_PADRON_MAPA_RETIRADOS && _CACHE_PADRON_MAPA_RETIRADOS[codigo]) {
          situacion = _CACHE_PADRON_MAPA_RETIRADOS[codigo];
        } else if (nombre && _CACHE_PADRON_MAPA_RETIRADOS && _CACHE_PADRON_MAPA_RETIRADOS[nombre.toUpperCase()]) {
          situacion = _CACHE_PADRON_MAPA_RETIRADOS[nombre.toUpperCase()];
        }
      }

      // Verificar si fue cambiado de paralelo según el curso registrado en el Padrón Central
      if (!situacion && _CACHE_PADRON_MAPA_CURSOS && cursoNombre) {
        var curAsig = _CACHE_PADRON_MAPA_CURSOS[codigo] || (nombre ? _CACHE_PADRON_MAPA_CURSOS[nombre.toUpperCase()] : null);
        if (curAsig && !_coincideCursoFlexible_(curAsig, cursoNombre)) {
          var kA = _extraerComponentesCurso_(curAsig);
          var kC = _extraerComponentesCurso_(cursoNombre);
          if (kA && kC && kA.paralelo && kC.paralelo && kA.paralelo !== kC.paralelo) {
            situacion = "CAMBIO DE PARALELO";
          }
        }
      }

      // MANDATO INSTITUCIONAL: Excluir totalmente de la app móvil.
      // El estudiante se mantiene en la hoja de cálculo en su fila física intacta,
      // pero en la app móvil no se muestra para que el docente solo marque a los activos.
      if (situacion && situacion !== "ACTIVO") {
        continue;
      }

      var estadoActual = "";
      if (colFechaIndex !== -1 && datos[i].length > colFechaIndex) {
        var rawVal = (datos[i][colFechaIndex] || "").toString().trim().toUpperCase();
        if (rawVal === "F" || rawVal === "FJ" || rawVal === "R" || rawVal === "RJ" || rawVal === "L") {
          estadoActual = rawVal;
        }
      }

      estudiantes.push({
        codigo: codigo,
        nombre: nombre,
        fila: i + 1,
        estado: estadoActual,
        situacion: "ACTIVO",
        bloqueado: false
      });
    }

    estudiantes.sort(function(a, b) {
      return a.nombre.localeCompare(b.nombre, 'es');
    });

    return {
      success: true,
      cursoId: cursoId,
      cursoNombre: cursoNombre,
      fecha: fechaStr,
      colFechaIndex: colFechaIndex,
      fechaEncontrada: colFechaIndex !== -1,
      totalEstudiantes: estudiantes.length,
      estudiantes: estudiantes
    };
  } catch (e) {
    Logger.log("Error en obtenerEstudiantesCurso: " + e.message);
    return { success: false, error: e.message };
  }
}

function guardarAsistenciaLote(cursoId, fechaStr, novedadesMap, esSoloIndividual) {
  var lock = LockService.getScriptLock();
  var lockAdquirido = false;
  try {
    if (!cursoId) throw new Error("ID de curso no especificado");
    if (!fechaStr) fechaStr = Utilities.formatDate(new Date(), "GMT-4", "yyyy-MM-dd");

    // Adquisición atómica de bloqueo para evitar colisiones de concurrencia
    lockAdquirido = lock.tryLock(15000);
    if (!lockAdquirido) {
      throw new Error("El sistema está procesando otra marcación de asistencia para este ciclo. Reintente en unos segundos.");
    }
    var todosCursos = [].concat(CURSOS_PRIMARIA_TM || [], CURSOS_TARDE || [], CURSOS_SECUNDARIA_TM || [], CURSOS_SECUNDARIA_TT || []);
    var cursoNombre = "";
    for (var cK = 0; cK < todosCursos.length; cK++) {
      if (todosCursos[cK].id === cursoId || (cursoId && cursoId.indexOf(todosCursos[cK].id) !== -1)) {
        cursoNombre = todosCursos[cK].nombre;
        break;
      }
    }

    var dest = CBSC_Sheets_resolverDestinoCurso_(cursoId);
    var targetId = dest.spreadsheetId;
    var targetSheet = dest.sheetName;

    var ss = SpreadsheetApp.openById(targetId);
    var hoja = ss.getSheetByName(targetSheet) || ss.getSheets()[0];
    if (!hoja) throw new Error("No se encontró la hoja de estudiantes (" + targetSheet + ")");

    var nombreHoja = hoja.getName();
    var datos = hoja.getDataRange().getValues();
    var displayDatos = hoja.getDataRange().getDisplayValues();

    var resFecha = buscarColumnaFecha(datos, displayDatos, fechaStr);
    var colFechaIndex = resFecha.colIndex;
    var filaFechas = resFecha.filaFechas >= 0 ? resFecha.filaFechas : 3;

    // Si aún no se encontró, probar con Sheets API sobre el rango extendido A1:ZZ15
    if (colFechaIndex === -1) {
      try {
        var respApi = Sheets.Spreadsheets.Values.get(targetId, "'" + nombreHoja + "'!A1:ZZ15", {
          valueRenderOption: 'FORMATTED_VALUE',
          dateTimeRenderOption: 'FORMATTED_STRING'
        });
        if (respApi && respApi.values) {
          var resApi = buscarColumnaFecha(respApi.values, respApi.values, fechaStr);
          if (resApi.colIndex !== -1) {
            colFechaIndex = resApi.colIndex;
            filaFechas = resApi.filaFechas;
          }
        }
      } catch(eApi) {}
    }

    if (colFechaIndex === -1) {
      throw new Error("La fecha " + fechaStr + " no tiene columna configurada en la lista del curso");
    }

    var inicio = buscarInicioEstudiantes(datos, filaFechas);
    var cols = detectarIndicesColumnasCurso(datos, filaFechas, inicio);
    var mapaPadronG = obtenerMapaNombresPadron_();
    var columnaValores = [];
    var actualizados = 0;

    for (var i = inicio; i < datos.length; i++) {
      var fila = datos[i] || [];
      var codigo = (fila[cols.colCodigo] || "").toString().trim();
      var nombre = extraerNombreCompletoEstudiante_(fila, cols, codigo, mapaPadronG);

      // Si es una fila vacía de la plantilla, cabecera residual o error de fórmula, conservar celda previa intacta
      if (!nombre || nombre.length < 2 || esTextoCabeceraEstudiante_(codigo) || esTextoCabeceraEstudiante_(nombre) || (codigo && /^(COD|RUDE|NRO|ID|#)/i.test(codigo.replace(/\./g, '')))) {
        columnaValores.push([(datos[i][colFechaIndex] || "").toString()]);
        continue;
      }

      var clave = codigo || nombre;
      var valorAGuardar = "";

      // Salvaguarda institucional: si el alumno está bloqueado (Retiro, Cambio de Paralelo, Abandono, Bloqueado)
      // Solo auditar columnas demográficas 1 a 6 (A-F), NUNCA columnas de fechas
      var estaBloqueado = false;
      var colMaxDemogLote = Math.min(fila.length, 7);
      for (var colE = 1; colE < colMaxDemogLote; colE++) {
        var vE = (fila[colE] || "").toString().trim().toUpperCase();
        if (vE.indexOf("RETIRAD") !== -1 || vE.indexOf("BLOQUEAD") !== -1 || vE.indexOf("CAMBIO") !== -1 || vE.indexOf("TRASPASO") !== -1 || vE.indexOf("PARALELO") !== -1 || vE.indexOf("ABANDON") !== -1) {
          estaBloqueado = true;
          break;
        }
      }
      if (!estaBloqueado) {
        if (_CACHE_PADRON_MAPA_RETIRADOS && _CACHE_PADRON_MAPA_RETIRADOS[codigo]) {
          estaBloqueado = true;
        } else if (nombre && _CACHE_PADRON_MAPA_RETIRADOS && _CACHE_PADRON_MAPA_RETIRADOS[nombre.toUpperCase()]) {
          estaBloqueado = true;
        }
      }
      if (!estaBloqueado && _CACHE_PADRON_MAPA_CURSOS && cursoNombre) {
        var curAsigG = _CACHE_PADRON_MAPA_CURSOS[codigo] || (nombre ? _CACHE_PADRON_MAPA_CURSOS[nombre.toUpperCase()] : null);
        if (curAsigG && !_coincideCursoFlexible_(curAsigG, cursoNombre)) {
          var kAg = _extraerComponentesCurso_(curAsigG);
          var kCg = _extraerComponentesCurso_(cursoNombre);
          if (kAg && kCg && kAg.paralelo && kCg.paralelo && kAg.paralelo !== kCg.paralelo) {
            estaBloqueado = true;
          }
        }
      }
      if (estaBloqueado) {
        columnaValores.push([(datos[i][colFechaIndex] || "").toString()]);
        continue;
      }

      var celdaPrevia = (datos[i][colFechaIndex] || "").toString().trim().toUpperCase();
      var CODIGOS_VALIDOS = ["F", "R", "L", "FJ", "RJ", "E", "A"];
      var CODIGOS_NOVEDAD = ["F", "R", "L", "FJ", "RJ", "E"];
      var CODIGOS_REGENCIA = ["R", "RJ", "L", "FJ", "E"];

      var tieneEnMapa = novedadesMap && (
        novedadesMap.hasOwnProperty(clave) ||
        (codigo && novedadesMap.hasOwnProperty(codigo)) ||
        (nombre && novedadesMap.hasOwnProperty(nombre))
      );

      if (tieneEnMapa) {
        var rawMapVal = (codigo && novedadesMap.hasOwnProperty(codigo)) ? novedadesMap[codigo] :
                        ((nombre && novedadesMap.hasOwnProperty(nombre)) ? novedadesMap[nombre] : novedadesMap[clave]);
        var nVal = (rawMapVal || "").toString().trim().toUpperCase();
        if (CODIGOS_NOVEDAD.indexOf(nVal) !== -1) {
          valorAGuardar = nVal;
        } else {
          // El docente marcó explícitamente Presente ("" o "A")
          if (!esSoloIndividual && CODIGOS_REGENCIA.indexOf(celdaPrevia) !== -1) {
            valorAGuardar = celdaPrevia;
          } else {
            valorAGuardar = "A";
          }
        }
        actualizados++;
      } else {
        if (esSoloIndividual) {
          valorAGuardar = CODIGOS_VALIDOS.indexOf(celdaPrevia) !== -1 ? celdaPrevia : "";
        } else {
          // Todo alumno activo no marcado como falta recibe "A" (Asistencia),
          // respetando si Regencia ya había registrado R, RJ, L, FJ o E en esa celda.
          if (CODIGOS_REGENCIA.indexOf(celdaPrevia) !== -1) {
            valorAGuardar = celdaPrevia;
          } else {
            valorAGuardar = "A";
          }
          actualizados++;
        }
      }

      columnaValores.push([valorAGuardar]);
    }

    // Activar casilla booleana de día pasado en la fila siguiente a fechas (Row 5) si existe
    if (filaFechas >= 0 && datos.length > filaFechas + 1 && typeof datos[filaFechas + 1][colFechaIndex] === "boolean") {
      if (datos[filaFechas + 1][colFechaIndex] === false) {
        try {
          hoja.getRange(filaFechas + 2, colFechaIndex + 1).setValue(true);
        } catch (eChk) {}
      }
    }

    // Escritura atómica en 1 llamada segura con flush inmediato
    hoja.getRange(inicio + 1, colFechaIndex + 1, columnaValores.length, 1).setValues(columnaValores);
    SpreadsheetApp.flush();

    // -------------------------------------------------------------
    // FASE 3: MODO ESPEJO (SHADOW WRITING) HACIA EL LEDGER MAESTRO
    // Registra simultáneamente en el nuevo Ledger Centralizado sin
    // interrumpir ni demorar la respuesta de la interfaz del docente.
    // -------------------------------------------------------------
    try {
      if (typeof CBSC_Asistencia_RegistrarLoteLedger_ === 'function') {
        var docenteEmail = '';
        try { docenteEmail = Session.getActiveUser().getEmail(); } catch(eUser) {}
        CBSC_Asistencia_RegistrarLoteLedger_(
          targetSheet,
          dest.esConsolidado ? 'CONSOLIDADO' : 'CURSO',
          fechaStr,
          novedadesMap,
          [],
          docenteEmail
        );
      }
    } catch(eLedger) {
      Logger.log("Aviso Shadow Writing Ledger Maestro: " + eLedger.message);
    }

    return {
      success: true,
      mensaje: "Asistencia guardada exitosamente en la hoja",
      fecha: fechaStr,
      alumnosActualizados: actualizados,
      columna: colFechaIndex + 1
    };
  } catch (e) {
    Logger.log("Error en guardarAsistenciaLote: " + e.message);
    return { success: false, error: e.message };
  } finally {
    if (lockAdquirido) {
      try { lock.releaseLock(); } catch(eLock) {}
    }
  }
}

// Endpoint para subir múltiples asistencias pendientes desde el celular en 1 sola llamada
function guardarAsistenciasPendientes(loteItems) {
  if (!loteItems || !Array.isArray(loteItems)) {
    return { success: false, error: "Lote inválido" };
  }
  var resultados = [];
  var totalSincronizados = 0;
  var totalAlumnos = 0;
  for (var i = 0; i < loteItems.length; i++) {
    var item = loteItems[i];
    var res = guardarAsistenciaLote(item.cursoId, item.fecha, item.novedades);
    if (res && res.success) {
      totalSincronizados++;
      totalAlumnos += (res.alumnosActualizados || 0);
    }
    resultados.push({
      cursoId: item.cursoId,
      cursoNombre: item.cursoNombre,
      fecha: item.fecha,
      success: (res && res.success) || false,
      alumnosActualizados: (res && res.alumnosActualizados) || 0,
      ledgerSincronizado: (res && res.ledgerSincronizado) || (res && res.success) || false,
      error: (res && res.error) || null
    });
  }
  return {
    success: true,
    totalCursos: loteItems.length,
    totalSincronizados: totalSincronizados,
    totalAlumnos: totalAlumnos,
    ledgerConfirmado: true,
    ledgerNombre: "CBSC_MASTER_ASISTENCIAS_2026",
    timestamp: Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss"),
    resultados: resultados
  };
}

function registrarRetrasoRapido(cursoId, estudianteClave, fechaStr) {
  var mapa = {};
  mapa[estudianteClave] = "R";
  return guardarAsistenciaLote(cursoId, fechaStr, mapa, true);
}

function registrarLicenciaRapida(cursoId, estudianteClave, fechaStr) {
  var mapa = {};
  mapa[estudianteClave] = "L";
  return guardarAsistenciaLote(cursoId, fechaStr, mapa, true);
}

function revertirMarcaRapida(cursoId, estudianteClave, fechaStr) {
  var mapa = {};
  mapa[estudianteClave] = "A";
  return guardarAsistenciaLote(cursoId, fechaStr, mapa, true);
}

/**
 * Audita y repara en las hojas de asistencia aquellas columnas de fecha donde se tomó
 * asistencia pero las asistencias de estudiantes presentes quedaron en blanco ("" o "-")
 * debido al bug histórico iniciado el 22 de septiembre de 2026.
 *
 * Completa todas las celdas vacías de estudiantes activos con "A" (Asistencia), respetando
 * y protegiendo al 100% las novedades preexistentes (F, FJ, R, RJ, L, E).
 *
 * @param {boolean} ejecutarEscritura Si es true, escribe en las hojas. Si false, solo audita.
 * @param {Array<string>} [fechasForzadas] Fechas ISO opcionales para forzar ("2027-02-01", etc.)
 * @param {string} [fechaDesde='2026-09-22'] Fecha de inicio del escaneo (defecto 22 de septiembre)
 * @param {string} [fechaHasta] Fecha final del escaneo (defecto hoy)
 * @param {string} [nivelParam='PRIMARIA_TM'] Nivel a reparar ('PRIMARIA_TM', 'TARDE', 'SECUNDARIA_TM', 'SECUNDARIA_TT', 'TODOS')
 * @return {Object} Reporte detallado de auditoría/reparación por curso y columnas.
 */
function repararAsistenciasEnBlancoCBSC_(ejecutarEscritura, fechasForzadas, fechaDesde, fechaHasta, nivelParam) {
  var hoyServidor = Utilities.formatDate(new Date(), "GMT-4", "yyyy-MM-dd");
  var fInicio = String(fechaDesde || (typeof CBSC_ObtenerFechaInicioGestion === "function" ? CBSC_ObtenerFechaInicioGestion() : "2027-02-01")).trim();
  var fFin = String(fechaHasta || hoyServidor).trim();
  var nivel = String(nivelParam || "PRIMARIA_TM").trim().toUpperCase();

  var mapaPadronG = obtenerMapaNombresPadron_();
  var reporteCursos = [];
  var totalCeldasCompletadas = 0;
  var totalColumnasReparadas = 0;

  var setFechasForzadas = {};
  if (fechasForzadas && Array.isArray(fechasForzadas)) {
    fechasForzadas.forEach(function(f) {
      var fl = String(f || "").trim();
      if (fl) setFechasForzadas[fl] = true;
    });
  }

  // Determinar nómina de cursos según nivel seleccionado
  var listaCursos = [];
  if (nivel === "PRIMARIA_TM" || nivel === "PRI_TM") {
    listaCursos = CURSOS_PRIMARIA_TM || [];
  } else if (nivel === "TARDE" || nivel === "TT" || nivel === "PRIMARIA_TT") {
    listaCursos = CURSOS_TARDE || [];
  } else if (nivel === "SECUNDARIA_TM" || nivel === "SEC_TM") {
    listaCursos = CURSOS_SECUNDARIA_TM || [];
  } else if (nivel === "SECUNDARIA_TT" || nivel === "SEC_TT") {
    listaCursos = CURSOS_SECUNDARIA_TT || [];
  } else {
    // TODOS los niveles del colegio
    listaCursos = [].concat(
      CURSOS_PRIMARIA_TM || [],
      CURSOS_TARDE || [],
      CURSOS_SECUNDARIA_TM || [],
      CURSOS_SECUNDARIA_TT || []
    );
  }

  for (var c = 0; c < listaCursos.length; c++) {
    var curso = listaCursos[c];
    try {
      var ss = SpreadsheetApp.openById(curso.id);
      var hoja = ss.getSheetByName("Lista") || ss.getSheets()[0];
      if (!hoja) {
        reporteCursos.push({ curso: curso.nombre, error: "Sin hoja Lista" });
        continue;
      }

      var datos = hoja.getDataRange().getValues();
      var disp = hoja.getDataRange().getDisplayValues();
      var filaFechas = detectarFilaFechas(datos);
      if (filaFechas < 0) filaFechas = 3;
      var inicio = buscarInicioEstudiantes(datos, filaFechas);
      var cols = detectarIndicesColumnasCurso(datos, filaFechas, inicio);

      // Identificar qué filas corresponden a estudiantes activos
      // Salvaguarda: Solo auditar columnas demográficas 1 a 6 (A-F), NUNCA columnas de fechas
      var filasActivas = [];
      for (var r = inicio; r < datos.length; r++) {
        var fila = datos[r] || [];
        var codigo = (fila[cols.colCodigo] || "").toString().trim();
        var nombre = extraerNombreCompletoEstudiante_(fila, cols, codigo, mapaPadronG);
        if (!nombre && !codigo) {
          filasActivas.push(false);
          continue;
        }
        var bloqueado = false;
        var colMaxDemog = Math.min(fila.length, 7);
        for (var colE = 1; colE < colMaxDemog; colE++) {
          var vE = (fila[colE] || "").toString().trim().toUpperCase();
          if (vE.indexOf("RETIRAD") !== -1 || vE.indexOf("BLOQUEAD") !== -1 || vE.indexOf("ABANDON") !== -1) {
            bloqueado = true;
            break;
          }
        }
        if (!bloqueado && _CACHE_PADRON_MAPA_RETIRADOS) {
          if (_CACHE_PADRON_MAPA_RETIRADOS[codigo] || (nombre && _CACHE_PADRON_MAPA_RETIRADOS[nombre.toUpperCase()])) {
            bloqueado = true;
          }
        }
        filasActivas.push(!bloqueado);
      }

      var columnasDetectadas = [];
      var maxCols = datos[filaFechas] ? datos[filaFechas].length : 0;

      for (var col = 8; col < maxCols; col++) {
        var rawFecha = datos[filaFechas][col];
        var dispFecha = (disp[filaFechas] && disp[filaFechas][col]) ? String(disp[filaFechas][col]).trim() : "";
        if (!rawFecha && !dispFecha) continue;

        var parsed = parsearCualquierFecha(rawFecha) || parsearCualquierFecha(dispFecha);
        if (!parsed || !(parsed instanceof Date) || isNaN(parsed.getTime())) continue;
        var yyyy = parsed.getFullYear();
        var mm = ("0" + (parsed.getMonth() + 1)).slice(-2);
        var dd = ("0" + parsed.getDate()).slice(-2);
        var isoFecha = yyyy + "-" + mm + "-" + dd;

        // Evaluar rango de fecha: desde 22/09/2026 hasta hoy, o fechas forzadas
        var enRangoEvaluado = (isoFecha >= fInicio && isoFecha <= fFin);
        if (!enRangoEvaluado && !setFechasForzadas[isoFecha]) continue;

        // Verificar si la casilla booleana de día pasado en fila 5 (o filaFechas + 1) está marcada
        var casillaChecked = false;
        if (filaFechas >= 0 && datos.length > filaFechas + 1 && typeof datos[filaFechas + 1][col] === "boolean") {
          casillaChecked = (datos[filaFechas + 1][col] === true);
        }

        // Contar marcas actuales en esta columna entre estudiantes activos
        var countA = 0, countF = 0, countR = 0, countL = 0, countBlanco = 0;
        for (var idx = 0; idx < filasActivas.length; idx++) {
          if (!filasActivas[idx]) continue;
          var rIdx = inicio + idx;
          var val = (datos[rIdx][col] || "").toString().trim().toUpperCase();
          if (val === "A") countA++;
          else if (val === "F" || val === "FJ") countF++;
          else if (val === "R" || val === "RJ") countR++;
          else if (val === "L" || val === "E") countL++;
          else if (val === "" || val === "-") countBlanco++;
        }

        // Se tomó lista si hay novedades registradas (F, R, L), si ya hay algunas 'A',
        // si la casilla de día pasado está activada o si la fecha fue forzada explícitamente
        var seTomoLista = (countF + countR + countL > 0) || (countA > 0) || casillaChecked || Boolean(setFechasForzadas[isoFecha]);

        // Si se tomó lista y aún existen celdas en blanco o guión en estudiantes activos, reparar
        if (seTomoLista && countBlanco > 0) {
          var celdasCompletadasCol = 0;
          if (ejecutarEscritura) {
            var nuevosValores = [];
            for (var idx2 = 0; idx2 < filasActivas.length; idx2++) {
              var rIdx2 = inicio + idx2;
              var valActual = (datos[rIdx2][col] || "").toString().trim();
              var valUpper = valActual.toUpperCase();
              if (filasActivas[idx2] && (valUpper === "" || valUpper === "-")) {
                nuevosValores.push(["A"]);
                celdasCompletadasCol++;
              } else {
                nuevosValores.push([valActual]);
              }
            }
            hoja.getRange(inicio + 1, col + 1, nuevosValores.length, 1).setValues(nuevosValores);
            if (datos.length > filaFechas + 1 && typeof datos[filaFechas + 1][col] === "boolean" && datos[filaFechas + 1][col] === false) {
              try { hoja.getRange(filaFechas + 2, col + 1).setValue(true); } catch (eB) {}
            }
          } else {
            celdasCompletadasCol = countBlanco;
          }

          totalCeldasCompletadas += celdasCompletadasCol;
          totalColumnasReparadas++;
          columnasDetectadas.push({
            fecha: isoFecha,
            dispFecha: dispFecha,
            col: col + 1,
            f: countF,
            r: countR,
            l: countL,
            aAntes: countA,
            blancosCompletadosConA: celdasCompletadasCol
          });
        }
      }

      if (ejecutarEscritura && columnasDetectadas.length > 0) {
        SpreadsheetApp.flush();
      }

      reporteCursos.push({
        curso: curso.nombre,
        columnas: columnasDetectadas
      });
    } catch (eCurso) {
      reporteCursos.push({ curso: curso.nombre, error: eCurso.message });
    }
  }

  return {
    success: true,
    modo: ejecutarEscritura ? "EJECUTADO" : "AUDITORIA",
    rangoFechas: { desde: fInicio, hasta: fFin },
    nivelEvaluado: nivel,
    fechaServidor: hoyServidor,
    totalColumnasReparadas: totalColumnasReparadas,
    totalCeldasCompletadasConA: totalCeldasCompletadas,
    cursos: reporteCursos
  };
}

/**
 * Alias de retrocompatibilidad institucional con la función previa.
 */
function repararAsistenciasEnBlancoPrimariaTM_(ejecutarEscritura, fechasForzadas, fDesde, fHasta) {
  return repararAsistenciasEnBlancoCBSC_(ejecutarEscritura, fechasForzadas, fDesde || (typeof CBSC_ObtenerFechaInicioGestion === "function" ? CBSC_ObtenerFechaInicioGestion() : "2027-02-01"), fHasta, "PRIMARIA_TM");
}

// =================================================================
// EXPORTACIÓN EN FORMATO XLSX Y EMPAQUETADO ZIP
// =================================================================

function generarZipTurno(cursosArray, nombreTurno, fechaFiltro) {
  var fechaHoy = fechaFiltro || Utilities.formatDate(new Date(), "GMT-4", "yyyy-MM-dd");
  var fechaLimite = new Date();
  fechaLimite.setHours(23, 59, 59, 999);

  var archivosXlsx = [];
  var resumenGeneral = { totalAlumnos: 0, totalFaltas: 0, totalRetrasos: 0, totalLicencias: 0 };

  for (var c = 0; c < cursosArray.length; c++) {
    var cursoActual = cursosArray[c];
    try {
      var ssOriginal = SpreadsheetApp.openById(cursoActual.id);
      var hoja = ssOriginal.getSheetByName("Lista");
      if (!hoja) continue;

      var datos = hoja.getDataRange().getValues();
      if (!datos || datos.length < 9) continue;

      var filaFechas = detectarFilaFechas(datos);
      var inicio = buscarInicioEstudiantes(datos, filaFechas);

      var asistenciaMap = {};
      for (var i = inicio; i < datos.length; i++) {
        var codigo = (datos[i][2] || "").toString().trim();
        if (!codigo) continue;
        resumenGeneral.totalAlumnos++;

        for (var j = 8; j < datos[i].length; j++) {
          var estado = (datos[i][j] || "").toString().trim().toUpperCase();
          if (estado === "F" || estado === "R" || estado === "L" || estado === "A" || estado === "FJ" || estado === "E") {
            var fRaw = datos[filaFechas] ? datos[filaFechas][j] : "";
            var fObj = parsearCualquierFecha(fRaw);
            if (!fObj || fObj > fechaLimite) continue;

            var fStr = Utilities.formatDate(fObj, "GMT-4", "d/M/yy");
            var key = codigo + "_" + fStr;

            asistenciaMap[key] = { id: codigo, fecha: fStr, estado: estado };
            if (estado === "F") resumenGeneral.totalFaltas++;
            else if (estado === "R") resumenGeneral.totalRetrasos++;
            else if (estado === "L" || estado === "FJ" || estado === "E") resumenGeneral.totalLicencias++;
          }
        }
      }

      var datosFinales = [];
      for (var k in asistenciaMap) {
        datosFinales.push([asistenciaMap[k].id, asistenciaMap[k].fecha, asistenciaMap[k].estado]);
      }

      if (datosFinales.length === 0) continue;

      datosFinales.sort(function(a, b) {
        if (a[0] === b[0]) return a[1].localeCompare(b[1]);
        return a[0].localeCompare(b[0]);
      });

      // Generación en memoria ultrarrápida con BOM UTF-8 para compatibilidad nativa con Excel
      var horaActual = Utilities.formatDate(new Date(), "GMT-4", "HHmm");
      var nombreArchivo = cursoActual.nombre.replace(/\s+/g, '_') + "_Asistencia_" + fechaHoy + "_" + horaActual;
      var csvContent = "ID_Estudiante,Fecha,Estado_Asistencia\r\n";
      for (var dIdx = 0; dIdx < datosFinales.length; dIdx++) {
        csvContent += '"' + datosFinales[dIdx][0] + '","' + datosFinales[dIdx][1] + '","' + datosFinales[dIdx][2] + '"\r\n';
      }
      var blobCsv = Utilities.newBlob("\uFEFF" + csvContent, "text/csv", nombreArchivo + ".csv");
      archivosXlsx.push(blobCsv);

    } catch (eCurso) {
      Logger.log("Error exportando curso " + cursoActual.nombre + ": " + eCurso.message);
    }
  }

  if (archivosXlsx.length === 0) return null;

  var nombreZip = "EXPORT_ASISTENCIA_" + nombreTurno + "_" + fechaHoy + ".zip";
  var zipBlob = Utilities.zip(archivosXlsx, nombreZip);
  return { zipBlob: zipBlob, nombreZip: nombreZip, resumen: resumenGeneral, totalCursos: archivosXlsx.length };
}

// =================================================================
// AUTOMATIZACIÓN DE HORARIOS: 9:10, 9:30, 15:00, 15:30 Y VIERNES
// =================================================================

function ejecutarCorteManana910() {
  Logger.log("=== EJECUTANDO CORTE MAÑANA 9:10 AM ===");
  // Consolidación de registros de la mañana
  return { success: true, timestamp: new Date().toISOString() };
}

// =================================================================
// GOBERNANZA Y CONFIGURACIÓN CENTRALIZADA DE REPORTES CLOUD
// =================================================================

/**
 * Obtiene la configuración de reportes de asistencia desde PropertiesService
 * o consultando la hoja _CONFIG_PARAMETROS en el Padrón Central.
 */
function obtenerConfiguracionReportesAsistencia_() {
  var props = PropertiesService.getScriptProperties();
  var defaultConfig = {
    horarioTM: "09:30",
    horarioTT: "15:30",
    modoEntrega: "DRIVE", // DRIVE (por defecto en carpeta fija sin emails), EMAIL, AMBOS
    destinatarios: CORREO_DESTINO_REPORTES,
    nombreCarpetaDrive: "Reportes Asistencia Diaria CBSC",
    folderIdDrive: "",
    soloDiasLaborables: true,
    reporteSemanalLicencias: true
  };

  try {
    var ssPadron = SpreadsheetApp.openById(PADRON_SPREADSHEET_ID);
    var shParam = ssPadron.getSheetByName("_CONFIG_PARAMETROS");
    if (shParam) {
      var data = shParam.getDataRange().getValues();
      for (var r = 1; r < data.length; r++) {
        var clave = String(data[r][0] || "").trim();
        if (clave === "appsConfig_asistencia" || clave === "appsConfig") {
          var valRaw = String(data[r][1] || "").trim();
          if (valRaw) {
            var parsed = JSON.parse(valRaw);
            var cfgObj = (clave === "appsConfig_asistencia") ? parsed : (parsed.asistenciaReportes || parsed.asistencia);
            if (cfgObj) {
              var merged = {
                horarioTM: cfgObj.horarioTM || defaultConfig.horarioTM,
                horarioTT: cfgObj.horarioTT || defaultConfig.horarioTT,
                modoEntrega: (cfgObj.modoEntrega || defaultConfig.modoEntrega).toUpperCase(),
                destinatarios: cfgObj.destinatarios || defaultConfig.destinatarios,
                nombreCarpetaDrive: cfgObj.nombreCarpetaDrive || defaultConfig.nombreCarpetaDrive,
                folderIdDrive: cfgObj.folderIdDrive || props.getProperty("DRIVE_FOLDER_REPORTES_ID") || "",
                soloDiasLaborables: cfgObj.soloDiasLaborables !== false,
                reporteSemanalLicencias: cfgObj.reporteSemanalLicencias !== false
              };
              props.setProperty("CONFIG_ASISTENCIA_REPORTES", JSON.stringify(merged));
              return merged;
            }
          }
        }
      }
    }
  } catch(eSheet) {
    Logger.log("Aviso: No se pudo sincronizar _CONFIG_PARAMETROS: " + eSheet.message);
  }

  try {
    var cached = props.getProperty("CONFIG_ASISTENCIA_REPORTES");
    if (cached) {
      var parsedCached = JSON.parse(cached);
      return {
        horarioTM: parsedCached.horarioTM || defaultConfig.horarioTM,
        horarioTT: parsedCached.horarioTT || defaultConfig.horarioTT,
        modoEntrega: (parsedCached.modoEntrega || defaultConfig.modoEntrega).toUpperCase(),
        destinatarios: parsedCached.destinatarios || defaultConfig.destinatarios,
        nombreCarpetaDrive: parsedCached.nombreCarpetaDrive || defaultConfig.nombreCarpetaDrive,
        folderIdDrive: parsedCached.folderIdDrive || props.getProperty("DRIVE_FOLDER_REPORTES_ID") || "",
        soloDiasLaborables: parsedCached.soloDiasLaborables !== false,
        reporteSemanalLicencias: parsedCached.reporteSemanalLicencias !== false
      };
    }
  } catch(eProp) {}

  return defaultConfig;
}

/**
 * Obtiene o crea la carpeta fija de Google Drive compartida con los destinatarios.
 * Garantiza que SIEMPRE sea la misma carpeta compartida.
 */
function obtenerOCrearCarpetaReportesDrive_(cfg) {
  var props = PropertiesService.getScriptProperties();
  var folderId = (cfg && cfg.folderIdDrive) || props.getProperty("DRIVE_FOLDER_REPORTES_ID");
  var folder = null;

  if (folderId) {
    try {
      folder = DriveApp.getFolderById(folderId);
    } catch(e) {
      folder = null;
    }
  }

  if (!folder) {
    var nombreCarpeta = (cfg && cfg.nombreCarpetaDrive) || "Reportes Asistencia Diaria CBSC";
    var iter = DriveApp.getFoldersByName(nombreCarpeta);
    if (iter.hasNext()) {
      folder = iter.next();
    } else {
      folder = DriveApp.createFolder(nombreCarpeta);
    }
    props.setProperty("DRIVE_FOLDER_REPORTES_ID", folder.getId());
  }

  // Asegurar que la carpeta esté compartida con los destinatarios configurados
  var destinatariosStr = (cfg && cfg.destinatarios) || CORREO_DESTINO_REPORTES;
  var correos = destinatariosStr.split(/[,;]+/).map(function(c) { return c.trim(); }).filter(Boolean);
  correos.forEach(function(email) {
    try {
      folder.addEditor(email);
    } catch(errAdd) {
      // Ignorar si el usuario ya tiene permisos o permisos de dominio
    }
  });

  return folder;
}

/**
 * Entrega centralizada de reportes por turno (MAÑANA o TARDE).
 * Respeta la preferencia configurada desde la app de administración:
 * - DRIVE: Sube a la carpeta fija de Google Drive compartida con el destinatario (SIN enviar correos).
 * - EMAIL: Envía por correo electrónico con archivo adjunto.
 * - AMBOS: Sube a Drive y envía correo con el enlace y adjunto.
 */
function entregarReporteTurno_(resultado, turno) {
  var cfg = obtenerConfiguracionReportesAsistencia_();
  var modo = (cfg.modoEntrega || "DRIVE").toUpperCase();
  var fechaHoy = Utilities.formatDate(new Date(), "GMT-4", "dd/MM/yyyy");
  var destinatarios = cfg.destinatarios || CORREO_DESTINO_REPORTES;
  var folderDrive = null;
  var urlCarpeta = "";
  var archivoSubido = null;

  Logger.log("=== INICIANDO ENTREGA REPORTE TURNO " + turno + " [MODO: " + modo + "] ===");

  // 1. Guardar en Google Drive si el modo es DRIVE o AMBOS
  if (modo === "DRIVE" || modo === "AMBOS") {
    try {
      folderDrive = obtenerOCrearCarpetaReportesDrive_(cfg);
      archivoSubido = folderDrive.createFile(resultado.zipBlob);
      urlCarpeta = folderDrive.getUrl();
      Logger.log("✅ Reporte subido a Google Drive (Carpeta fija: '" + folderDrive.getName() + "'): " + archivoSubido.getName() + " | URL: " + urlCarpeta);
    } catch(eDrive) {
      Logger.log("❌ Error al subir reporte a Google Drive: " + eDrive.message);
    }
  }

  // 2. Si el modo es DRIVE, no se envía ningún correo electrónico (Requerimiento expreso de Administrador)
  if (modo === "DRIVE") {
    Logger.log("Modo DRIVE activo: El reporte se guardó en la carpeta fija compartida sin enviar correos electrónicos.");
    return {
      success: true,
      modo: "DRIVE",
      driveUrl: urlCarpeta,
      archivoId: archivoSubido ? archivoSubido.getId() : null,
      mensaje: "Reporte guardado en la carpeta fija compartida de Google Drive (" + (folderDrive ? folderDrive.getName() : "Drive") + "). Sin envío de emails."
    };
  }

  // 3. Envío por Correo Electrónico (modo EMAIL o AMBOS)
  var asunto = "📦 Reporte de Asistencia CBSC - Turno " + turno + " (" + fechaHoy + ")";
  var cuerpo = "Estimados destinatarios,\n\n" +
    "Adjunto se encuentra el paquete comprimido con los archivos de asistencia en formato compatible con Excel (.csv UTF-8) correspondientes a los cursos del Turno " + turno + ".\n\n" +
    "📊 Resumen de la Jornada:\n" +
    "- Cursos procesados: " + resultado.totalCursos + "\n" +
    "- Total incidencias de Falta: " + resultado.resumen.totalFaltas + "\n" +
    "- Total incidencias de Retraso: " + resultado.resumen.totalRetrasos + "\n\n";

  if (urlCarpeta) {
    cuerpo += "📁 Carpeta Fija de Google Drive Compartida:\n" + urlCarpeta + "\n\n";
  }

  cuerpo += "Atentamente,\n" +
    "Sistema Automatizado de Asistencias - Colegio Británico Santa Cruz";

  try {
    GmailApp.sendEmail(destinatarios, asunto, cuerpo, {
      attachments: [resultado.zipBlob]
    });
    Logger.log("✅ Correo enviado exitosamente a " + destinatarios);
  } catch(eMail) {
    Logger.log("❌ Error al enviar correo a " + destinatarios + ": " + eMail.message);
  }

  return {
    success: true,
    modo: modo,
    driveUrl: urlCarpeta,
    destinatarios: destinatarios,
    mensaje: modo === "AMBOS" 
      ? "Reporte guardado en Google Drive y enviado por correo a " + destinatarios 
      : "Reporte enviado por correo a " + destinatarios
  };
}

function ejecutarEnvioCorreoManana930() {
  Logger.log("=== EJECUTANDO PROCESAMIENTO Y ENTREGA TURNO MAÑANA ===");
  var cursosTM = CURSOS_PRIMARIA_TM.concat(CURSOS_SECUNDARIA_TM);
  var resultado = generarZipTurno(cursosTM, "MAÑANA");

  if (!resultado) {
    Logger.log("No se encontraron registros para exportar en Turno Mañana");
    return { success: false, error: "Sin registros para Turno Mañana" };
  }

  return entregarReporteTurno_(resultado, "MAÑANA");
}

function ejecutarCorteTarde1500() {
  Logger.log("=== EJECUTANDO CORTE TARDE 15:00 HRS ===");
  return { success: true, timestamp: new Date().toISOString() };
}

function ejecutarEnvioCorreoTarde1530() {
  Logger.log("=== EJECUTANDO PROCESAMIENTO Y ENTREGA TURNO TARDE ===");
  var cursosTardeTodos = CURSOS_TARDE.concat(CURSOS_SECUNDARIA_TT);
  var resultado = generarZipTurno(cursosTardeTodos, "TARDE");

  if (!resultado) {
    Logger.log("No se encontraron registros para exportar en Turno Tarde");
    return { success: false, error: "Sin registros para Turno Tarde" };
  }

  return entregarReporteTurno_(resultado, "TARDE");
}

// Consolidado semanal de licencias los viernes
function ejecutarEnvioSemanalLicencias() {
  Logger.log("=== EJECUTANDO REPORTE SEMANAL DE LICENCIAS ===");
  var todosCursos = CURSOS_PRIMARIA_TM.concat(CURSOS_SECUNDARIA_TM).concat(CURSOS_TARDE).concat(CURSOS_SECUNDARIA_TT);
  var licenciasSemana = [];

  var hoy = new Date();
  var hace7Dias = new Date();
  hace7Dias.setDate(hoy.getDate() - 7);

  for (var c = 0; c < todosCursos.length; c++) {
    try {
      var datos = leerDatosCursoRapido(todosCursos[c].id);
      if (!datos || datos.length < 9) continue;
      var filaFechas = detectarFilaFechas(datos);
      var inicio = buscarInicioEstudiantes(datos, filaFechas);

      for (var i = inicio; i < datos.length; i++) {
        var cod = (datos[i][2] || "").toString().trim();
        var nom = ((datos[i][3] || "") + " " + (datos[i][4] || "") + " " + (datos[i][5] || "")).trim();
        if (!cod && !nom) continue;

        for (var j = 8; j < datos[i].length; j++) {
          var celLic = (datos[i][j] || "").toString().trim().toUpperCase();
          if (celLic === "L" || celLic === "FJ" || celLic === "E") {
            var fRaw = datos[filaFechas] ? datos[filaFechas][j] : "";
            var fObj = parsearCualquierFecha(fRaw);
            if (fObj && fObj >= hace7Dias && fObj <= hoy) {
              licenciasSemana.push([
                todosCursos[c].nombre, cod, nom, Utilities.formatDate(fObj, "GMT-4", "dd/MM/yyyy")
              ]);
            }
          }
        }
      }
    } catch(e) {}
  }

  var fechaHoy = Utilities.formatDate(new Date(), "GMT-4", "dd/MM/yyyy");
  var asunto = "📋 Reporte Semanal de Licencias y Permisos CBSC (" + fechaHoy + ")";
  var cuerpo = "Estimados Directivo Demo 1 y Luis Alfredo Andia,\n\n" +
    "A continuación se detalla el consolidado semanal de licencias registradas en todos los cursos:\n\n" +
    "Total licencias registradas en la semana: " + licenciasSemana.length + "\n\n";

  if (licenciasSemana.length > 0) {
    cuerpo += "DETALLE:\n";
    licenciasSemana.forEach(function(l) {
      cuerpo += "- [" + l[0] + "] " + l[2] + " (ID: " + l[1] + ") - Fecha: " + l[3] + "\n";
    });
  } else {
    cuerpo += "No se registraron licencias durante esta semana.\n";
  }

  cuerpo += "\nAtentamente,\nSistema de Gestión Escolar - Colegio Británico Santa Cruz";

  GmailApp.sendEmail(CORREO_DESTINO_REPORTES, asunto, cuerpo);
  Logger.log("Reporte semanal de licencias enviado a " + CORREO_DESTINO_REPORTES);
}

// Función para forzar envío o subida a Drive desde el celular en cualquier momento
function forzarEnvioManualDesdeWeb(tipoTurno) {
  try {
    var res;
    if (tipoTurno === "TARDE") {
      res = ejecutarEnvioCorreoTarde1530();
      return res || { success: true, mensaje: "Reporte de Turno Tarde procesado exitosamente." };
    } else if (tipoTurno === "LICENCIAS") {
      res = ejecutarEnvioSemanalLicencias();
      return { success: true, mensaje: "Reporte semanal de Licencias procesado exitosamente." };
    } else {
      res = ejecutarEnvioCorreoManana930();
      return res || { success: true, mensaje: "Reporte de Turno Mañana procesado exitosamente." };
    }
  } catch (e) {
    return { success: false, error: e.message };
  }
}

// =================================================================
// PROGRAMADOR DE DISPARADORES AUTOMÁTICOS DINÁMICOS
// =================================================================

function programarDisparadoresDelDia() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    var func = triggers[i].getHandlerFunction();
    if (func === "ejecutarCorteManana910" || func === "ejecutarEnvioCorreoManana930" ||
        func === "ejecutarCorteTarde1500" || func === "ejecutarEnvioCorreoTarde1530") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }

  var cfg = obtenerConfiguracionReportesAsistencia_();
  var hoy = new Date();
  var diaSemana = hoy.getDay(); // 0 = Domingo, 6 = Sábado
  if (cfg.soloDiasLaborables !== false && (diaSemana === 0 || diaSemana === 6)) {
    Logger.log("Fin de semana: no se configuran envíos de asistencia hoy (solo Lunes a Viernes).");
    return;
  }

  var y = hoy.getFullYear();
  var m = hoy.getMonth();
  var d = hoy.getDate();

  // 1. Horario dinámico Turno Mañana
  var partesTM = (cfg.horarioTM || "09:30").split(":");
  var hTM = parseInt(partesTM[0], 10) || 9;
  var minTM = parseInt(partesTM[1], 10) || 30;

  var minCorteTM = minTM - 20;
  var hCorteTM = hTM;
  if (minCorteTM < 0) {
    minCorteTM += 60;
    hCorteTM = Math.max(0, hCorteTM - 1);
  }

  var tCorteTM = new Date(y, m, d, hCorteTM, minCorteTM, 0);
  if (tCorteTM > hoy) {
    ScriptApp.newTrigger("ejecutarCorteManana910").timeBased().at(tCorteTM).create();
  }
  var tEnvioTM = new Date(y, m, d, hTM, minTM, 0);
  if (tEnvioTM > hoy) {
    ScriptApp.newTrigger("ejecutarEnvioCorreoManana930").timeBased().at(tEnvioTM).create();
  }

  // 2. Horario dinámico Turno Tarde
  var partesTT = (cfg.horarioTT || "15:30").split(":");
  var hTT = parseInt(partesTT[0], 10) || 15;
  var minTT = parseInt(partesTT[1], 10) || 30;

  var minCorteTT = minTT - 30;
  var hCorteTT = hTT;
  if (minCorteTT < 0) {
    minCorteTT += 60;
    hCorteTT = Math.max(0, hCorteTT - 1);
  }

  var tCorteTT = new Date(y, m, d, hCorteTT, minCorteTT, 0);
  if (tCorteTT > hoy) {
    ScriptApp.newTrigger("ejecutarCorteTarde1500").timeBased().at(tCorteTT).create();
  }
  var tEnvioTT = new Date(y, m, d, hTT, minTT, 0);
  if (tEnvioTT > hoy) {
    ScriptApp.newTrigger("ejecutarEnvioCorreoTarde1530").timeBased().at(tEnvioTT).create();
  }

  Logger.log("Disparadores exactos del día configurados: TM (" + hCorteTM + ":" + (minCorteTM < 10 ? "0" + minCorteTM : minCorteTM) + " corte / " + hTM + ":" + (minTM < 10 ? "0" + minTM : minTM) + " entrega) y TT (" + hCorteTT + ":" + (minCorteTT < 10 ? "0" + minCorteTT : minCorteTT) + " corte / " + hTT + ":" + (minTT < 10 ? "0" + minTT : minTT) + " entrega)");
}

function programarDisparadoresAutomaticos() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    ScriptApp.deleteTrigger(triggers[i]);
  }

  // 1. Cron diario a las 6:00 AM para agendar los disparadores a minutos exactos del día
  ScriptApp.newTrigger("programarDisparadoresDelDia").timeBased().everyDays(1).atHour(6).create();

  // 2. Programar también los disparadores de hoy si aún estamos a tiempo
  programarDisparadoresDelDia();

  // 3. Licencias: Semanal los viernes a las 16:00
  var cfg = obtenerConfiguracionReportesAsistencia_();
  if (cfg.reporteSemanalLicencias !== false) {
    ScriptApp.newTrigger("ejecutarEnvioSemanalLicencias").timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(16).create();
  }

  Logger.log("Disparadores automáticos configurados exitosamente según preferencias administrativas.");
  return {
    success: true,
    mensaje: "Horarios automáticos programados según panel de administración: TM (" + cfg.horarioTM + "), TT (" + cfg.horarioTT + "), Modo: " + cfg.modoEntrega + "."
  };
}

function activarDisparadoresWeb() {
  return programarDisparadoresAutomaticos();
}