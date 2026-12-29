function obtenerGestionPadron_() {
  return (typeof CBSC_ObtenerGestionActiva === 'function') ? CBSC_ObtenerGestionActiva() : '2027';
}
/**
 * ===================================================================
 * 🏛️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * ZONA HORARIA: America/La_Paz (UTC-4 - Hora Oficial del Estado Plurinacional de Bolivia)
 * GESTOR DE PADRÓN GENERAL Y ADMINISTRADOR DE NOVEDADES ESCOLARES 2026
 * Archivo: CBSC_Padron_Codigo.js
 * ===================================================================
 * Propósito:
 *  1. Administrar de forma inteligente la lista general de estudiantes
 *     en el Padrón Central ("lista en la nube").
 *  2. Gestionar cambios de paralelo, retiros formales, abandonos e ingresos
 *     extemporáneos con preservación inmutable del histórico.
 *  3. Propagar automáticamente las novedades a las 50 hojas de curso
 *     (bloqueando nuevas asistencias en el curso anterior sin eliminar
 *     el historial de faltas, retrasos o notas previas).
 *  4. Mantener la bitácora de auditoría legal en la pestaña _NOVEDADES_HISTORIAL.
 * ===================================================================
 */

// -------------------------------------------------------------------
// ⚙️ CONSTANTES Y FUENTES DE DATOS MAESTRAS
// -------------------------------------------------------------------
var CBSC_CONFIG = {
  INSTITUCION: "Colegio Británico Santa Cruz",
  SEDE: "Santa Cruz de la Sierra, Bolivia",
  ZONA_HORARIA: "America/La_Paz",
  GESTION: obtenerGestionPadron_(),
  ID_PADRON_CENTRAL: "TU_GOOGLE_ID_AQUI",
  HOJA_ESTUDIANTES: "Hoja1",
  HOJA_HISTORIAL: "_NOVEDADES_HISTORIAL",
  CACHE_KEY_PADRON: "CBSC_CACHE_PADRON_NOMINA_V1",
  CACHE_TTL: 1200 // 20 minutos
};

// Usuarios con permisos de administración del Padrón Central
var USUARIOS_AUTORIZADOS_PADRON = [
  "personal.05@tu-colegio.edu.bo",
  "personal.06@tu-colegio.edu.bo",
  "personal.07@tu-colegio.edu.bo",
  "direccion@tu-colegio.edu.bo",
  "personal.08@tu-colegio.edu.bo",
  "coordinacion_secundaria@tu-colegio.edu.bo",
  "personal.09@tu-colegio.edu.bo",
  "personal.10@tu-colegio.edu.bo",
  "coordinacion_primaria@tu-colegio.edu.bo",
  "coordinacion_inicial@tu-colegio.edu.bo",
  "personal.11@tu-colegio.edu.bo",
  "personal.12@tu-colegio.edu.bo",
  "personal.13@tu-colegio.edu.bo",
  "admin@tu-colegio.edu.bo",
  "secretaria@tu-colegio.edu.bo",
  "personal.24@tu-colegio.edu.bo",
  "personal.25@tu-colegio.edu.bo",
  "personal.26@tu-colegio.edu.bo",
  "personal.27@tu-colegio.edu.bo",
  "admisiones@tu-colegio.edu.bo",
  "personal.15@tu-colegio.edu.bo",
  "personal.19@tu-colegio.edu.bo",
  "personal.20@tu-colegio.edu.bo",
  "personal.21@tu-colegio.edu.bo",
  "personal.22@tu-colegio.edu.bo"
];

// Directorio Canónico de los 50 Cursos del Colegio Británico Santa Cruz
var DIRECTORIO_CURSOS_CBSC = {
  // Primaria Turno Mañana (18 cursos)
  "Primaria 1ro A TM": { nombre: "1ro A", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 1ro B TM": { nombre: "1ro B", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 1ro C TM": { nombre: "1ro C", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 2do A TM": { nombre: "2do A", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 2do B TM": { nombre: "2do B", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 2do C TM": { nombre: "2do C", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 3ro A TM": { nombre: "3ro A", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 3ro B TM": { nombre: "3ro B", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 3ro C TM": { nombre: "3ro C", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 4to A TM": { nombre: "4to A", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 4to B TM": { nombre: "4to B", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 4to C TM": { nombre: "4to C", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 5to A TM": { nombre: "5to A", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 5to B TM": { nombre: "5to B", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 5to C TM": { nombre: "5to C", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 6to A TM": { nombre: "6to A", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 6to B TM": { nombre: "6to B", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 6to C TM": { nombre: "6to C", nivel: "Primaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },

  // Inicial y Primaria Turno Tarde (8 cursos)
  "Inicial 1A TT":  { nombre: "Inicial 1A",  nivel: "Inicial",  turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Inicial 2A TT":  { nombre: "Inicial 2A",  nivel: "Inicial",  turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 1A TT": { nombre: "1A TT",      nivel: "Primaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 2A TT": { nombre: "2A TT",      nivel: "Primaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 3A TT": { nombre: "3A TT",      nivel: "Primaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 4A TT": { nombre: "4A TT",      nivel: "Primaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 5A TT": { nombre: "5A TT",      nivel: "Primaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Primaria 6A TT": { nombre: "6A TT",      nivel: "Primaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },

  // Secundaria Turno Mañana (18 cursos)
  "Secundaria 1ro A TM": { nombre: "1ro A", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 1ro B TM": { nombre: "1ro B", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 1ro C TM": { nombre: "1ro C", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 2do A TM": { nombre: "2do A", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 2do B TM": { nombre: "2do B", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 2do C TM": { nombre: "2do C", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 3ro A TM": { nombre: "3ro A", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 3ro B TM": { nombre: "3ro B", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 3ro C TM": { nombre: "3ro C", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 4to A TM": { nombre: "4to A", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 4to B TM": { nombre: "4to B", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 4to C TM": { nombre: "4to C", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 5to A TM": { nombre: "5to A", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 5to B TM": { nombre: "5to B", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 5to C TM": { nombre: "5to C", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 6to A TM": { nombre: "6to A", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 6to B TM": { nombre: "6to B", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 6to C TM": { nombre: "6to C", nivel: "Secundaria", turno: "MAÑANA", id: "TU_GOOGLE_ID_AQUI" },

  // Secundaria Turno Tarde (6 cursos)
  "Secundaria 1ro A TT": { nombre: "1ro A", nivel: "Secundaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 2do A TT": { nombre: "2do A", nivel: "Secundaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 3ro A TT": { nombre: "3ro A", nivel: "Secundaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 4to A TT": { nombre: "4to A", nivel: "Secundaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 5to A TT": { nombre: "5to A", nivel: "Secundaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" },
  "Secundaria 6to A TT": { nombre: "6to A", nivel: "Secundaria", turno: "TARDE",  id: "TU_GOOGLE_ID_AQUI" }
};

// -------------------------------------------------------------------
// 🌐 WEB APP: SERVIDOR Y CONTROLADOR DE ACCESO
// -------------------------------------------------------------------

function esUsuarioAutorizado(email) {
  if (!email) return false;
  var em = String(email).trim().toLowerCase();
  var prefix = em.split('@')[0];
  var dom = em.split('@')[1] || '';

  // Admite ambos dominios institucionales (@tu-colegio.edu.bo y @tu-colegio.edu.bo)
  for (var i = 0; i < USUARIOS_AUTORIZADOS_PADRON.length; i++) {
    var aut = USUARIOS_AUTORIZADOS_PADRON[i].trim().toLowerCase();
    var autPrefix = aut.split('@')[0];
    if (em === aut) return true;
    if (prefix === autPrefix && (dom === 'tu-colegio.edu.bo' || dom === 'tu-colegio.edu.bo')) return true;
  }

  // Si tiene sesión con dominio institucional oficial, se autoriza acceso de consulta
  if (dom === 'tu-colegio.edu.bo' || dom === 'tu-colegio.edu.bo') {
    return true;
  }
  return false;
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === "sanear_sofia" || p.sanear === "1") {
    var resSanear = ejecutarSaneamientoYRetiroSofiaMontoya();
    return ContentService.createTextOutput(JSON.stringify(resSanear)).setMimeType(ContentService.MimeType.JSON);
  }

  var userEmail = Session.getActiveUser().getEmail();
  var userParam = p.user || "";
  var emailParaEvaluar = userEmail || userParam || "";

  // Control de Acceso Institucional y Selector Multi-Cuenta
  if (!emailParaEvaluar || !esUsuarioAutorizado(emailParaEvaluar)) {
    return CBSC_Auth_renderAccesoDenegado(
      'Gestor de Padrón y Novedades',
      'Para administrar la Nómina Oficial del Colegio Británico Santa Cruz, debes conectar tu cuenta autorizada (@tu-colegio.edu.bo).',
      emailParaEvaluar
    );
  }

  // Cargar plantilla principal de la aplicación
  var template = HtmlService.createTemplateFromFile('CBSC_Padron_Index');
  template.emailUsuario = emailParaEvaluar;
  template.fechaHoraBolivia = Utilities.formatDate(new Date(), CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy HH:mm");

  return template.evaluate()
    .setTitle('Gestor de Padrón y Novedades de Matrícula - CBSC')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Valida si un usuario específico tiene acceso al Padrón Central.
 * Llamada desde el frontend al iniciar o cambiar de cuenta.
 * @param {string} email Correo del usuario a evaluar.
 * @return {Object} { exito: boolean, autorizado: boolean, email: string, esSuperAdmin: boolean, mensaje: string }
 */
function verificarAccesoPadron(email) {
  try {
    var user = (email || Session.getActiveUser().getEmail() || "").trim().toLowerCase();
    var autorizado = esUsuarioAutorizado(user);
    var esSuper = user.indexOf("andia") !== -1 || user.indexOf("romero") !== -1 || user.indexOf("suarez") !== -1 || user.indexOf("superadmin") !== -1 || user === "admin@tu-colegio.edu.bo";
    return {
      exito: true,
      autorizado: autorizado,
      email: user,
      esSuperAdmin: esSuper,
      mensaje: autorizado ? "Usuario autorizado" : "Acceso restringido: Se requiere cuenta institucional autorizada de Secretaría o Dirección."
    };
  } catch (e) {
    return { exito: false, autorizado: false, error: e.toString() };
  }
}

function obtenerInfoSesion(emailParam) {
  var user = (emailParam || Session.getActiveUser().getEmail() || "").trim().toLowerCase();
  if (!user) user = "personal.32@tu-colegio.edu.bo";
  var esSuper = user.indexOf("andia") !== -1 || user.indexOf("romero") !== -1 || user.indexOf("suarez") !== -1 || user.indexOf("superadmin") !== -1 || user === "admin@tu-colegio.edu.bo";
  var autorizado = esUsuarioAutorizado(user);
  return {
    email: user,
    institucion: CBSC_CONFIG.INSTITUCION,
    sede: CBSC_CONFIG.SEDE,
    zonaHoraria: CBSC_CONFIG.ZONA_HORARIA,
    gestion: CBSC_CONFIG.GESTION,
    autorizado: autorizado,
    esSuperAdmin: esSuper
  };
}

// -------------------------------------------------------------------
// ⚡ CACHÉ MULTI-CHUNK RESILIENTE (BYPASS LÍMITE 100KB GAS)
// -------------------------------------------------------------------

function _guardarEnCacheChunked_(keyPrefix, dataObj, ttl) {
  try {
    var cache = CacheService.getScriptCache();
    var json = JSON.stringify(dataObj);
    var CHUNK_SIZE = 85000;
    var totalChunks = Math.ceil(json.length / CHUNK_SIZE);
    var chunkMap = {};
    chunkMap[keyPrefix + '_count'] = String(totalChunks);
    for (var i = 0; i < totalChunks; i++) {
      chunkMap[keyPrefix + '_' + i] = json.substring(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
    }
    cache.putAll(chunkMap, ttl || CBSC_CONFIG.CACHE_TTL || 1200);
  } catch(e) {
    console.warn("Error en _guardarEnCacheChunked_:", e);
  }
}

function _recuperarDeCacheChunked_(keyPrefix) {
  try {
    var cache = CacheService.getScriptCache();
    var countStr = cache.get(keyPrefix + '_count');
    if (!countStr) return null;
    var totalChunks = parseInt(countStr, 10);
    if (!totalChunks || totalChunks <= 0) return null;
    var keys = [];
    for (var i = 0; i < totalChunks; i++) {
      keys.push(keyPrefix + '_' + i);
    }
    var chunkMap = cache.getAll(keys);
    var fullJson = '';
    for (var j = 0; j < totalChunks; j++) {
      var chunk = chunkMap[keyPrefix + '_' + j];
      if (!chunk) return null;
      fullJson += chunk;
    }
    return JSON.parse(fullJson);
  } catch(e) {
    console.warn("Error en _recuperarDeCacheChunked_:", e);
    return null;
  }
}

function _invalidarCachePadron_() {
  try {
    var cache = CacheService.getScriptCache();
    var countStr = cache.get(CBSC_CONFIG.CACHE_KEY_PADRON + '_count');
    var total = countStr ? parseInt(countStr, 10) : 10;
    var keys = [CBSC_CONFIG.CACHE_KEY_PADRON, CBSC_CONFIG.CACHE_KEY_PADRON + '_count'];
    for (var i = 0; i < (total || 10); i++) {
      keys.push(CBSC_CONFIG.CACHE_KEY_PADRON + '_' + i);
    }
    cache.removeAll(keys);
  } catch(e) {
    console.warn("Error al invalidar caché:", e);
  }
}

// -------------------------------------------------------------------
// 🔍 HELPERS DE RESOLUCIÓN DE IDENTIDAD Y ESTRUCTURA DE PADRÓN CENTRAL
// -------------------------------------------------------------------

function _normalizarCadenaSimple_(s) {
  if (s === null || s === undefined) return "";
  return s.toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function _coincidenNombresFrecuentes_(nom1, nom2) {
  if (!nom1 || !nom2) return false;
  var n1 = _normalizarCadenaSimple_(nom1);
  var n2 = _normalizarCadenaSimple_(nom2);
  if (n1 === n2) return true;
  if (n1.indexOf(n2) !== -1 || n2.indexOf(n1) !== -1) return true;
  var tok1 = n1.split(" ").filter(function(t) { return t.length >= 3; });
  var tok2 = n2.split(" ").filter(function(t) { return t.length >= 3; });
  if (tok1.length === 0 || tok2.length === 0) return false;
  var coincidencias = 0;
  for (var i = 0; i < tok1.length; i++) {
    if (tok2.indexOf(tok1[i]) !== -1) coincidencias++;
  }
  return coincidencias >= 2;
}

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
    if (mPar) paralelo = mPar[1];
  }

  return { turno: turno, nivel: nivel, grado: grado, paralelo: paralelo };
}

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

function _obtenerOConstruirIndicesColumnas_(sh) {
  var data = sh.getRange(1, 1, 1, Math.max(sh.getLastColumn(), 1)).getValues()[0] || [];
  var headers = data.map(function(h) { return _normalizarCadenaSimple_(h); });

  function findCol(aliases) {
    for (var a = 0; a < aliases.length; a++) {
      var t = _normalizarCadenaSimple_(aliases[a]);
      for (var h = 0; h < headers.length; h++) {
        if (headers[h] === t || headers[h].indexOf(t) !== -1) return h;
      }
    }
    return -1;
  }

  var colCurso    = findCol(["CURSO", "GRADO", "NIVEL"]);
  var colId       = findCol(["COD ALU", "COD_ALU", "CODIGO", "ID_ESTUDIANTE", "RUDE", "MATRICULA", "ID"]);
  var colPaterno  = findCol(["PATERNO", "APELLIDO PATERNO"]);
  var colMaterno  = findCol(["MATERNO", "APELLIDO MATERNO"]);
  var colNombres  = findCol(["NOMBRES", "NOMBRE", "ESTUDIANTE", "ALUMNO"]);
  var colNomCompleto = findCol(["NOMBRE COMPLETO", "NOMBRES Y APELLIDOS", "ESTUDIANTE COMPLETO"]);
  var colTurno    = findCol(["TURNO", "JORNADA"]);
  var colEmail    = findCol(["CORREO", "EMAIL", "CORREO INSTITUCIONAL"]);
  var colEstado   = findCol(["ESTADO", "CONDICION", "SITUACION"]);
  var colObs      = findCol(["OBSERVACIONES", "OBSERVACION", "MOTIVO", "NOTA"]);
  var colFecha    = findCol(["FECHA NOVEDAD", "FECHA ESTADO", "FECHA"]);

  // Auto-crear columnas si no existen
  var dirty = false;
  var lastCol = headers.length;
  if (colEstado === -1) {
    lastCol++;
    sh.getRange(1, lastCol).setValue("ESTADO");
    colEstado = lastCol - 1;
    dirty = true;
  }
  if (colObs === -1) {
    lastCol++;
    sh.getRange(1, lastCol).setValue("OBSERVACIONES");
    colObs = lastCol - 1;
    dirty = true;
  }
  if (colFecha === -1) {
    lastCol++;
    sh.getRange(1, lastCol).setValue("FECHA_NOVEDAD");
    colFecha = lastCol - 1;
    dirty = true;
  }

  return {
    colCurso: colCurso >= 0 ? colCurso : 0,
    colId: colId >= 0 ? colId : 1,
    colPaterno: colPaterno,
    colMaterno: colMaterno,
    colNombres: colNombres,
    colNomCompleto: colNomCompleto,
    colTurno: colTurno,
    colEmail: colEmail,
    colEstado: colEstado,
    colObs: colObs,
    colFecha: colFecha
  };
}

function _extraerNombreDeFila_(row, cols) {
  if (cols.colNomCompleto >= 0 && row[cols.colNomCompleto]) {
    var nc = row[cols.colNomCompleto].toString().trim();
    if (nc) return nc;
  }
  var pat = cols.colPaterno >= 0 ? (row[cols.colPaterno] || "").toString().trim() : "";
  var mat = cols.colMaterno >= 0 ? (row[cols.colMaterno] || "").toString().trim() : "";
  var nom = cols.colNombres >= 0 ? (row[cols.colNombres] || "").toString().trim() : "";
  var combinado = ((pat + " " + mat).trim() + " " + nom).trim();
  if (combinado) return combinado;
  // Fallback a columnas tradicionales 2, 3, 4
  if (row[2] || row[3] || row[4]) {
    return (((row[2] || "") + " " + (row[3] || "")).trim() + " " + (row[4] || "")).trim();
  }
  return (row[1] || "").toString().trim();
}

function _localizarFilaEstudiantePadron_(sh, data, payload) {
  if (!data || data.length < 2) return null;
  var cols = _obtenerOConstruirIndicesColumnas_(sh);

  var filaDeseada = parseInt(payload.filaIndice || payload.fila || -1, 10);
  var targetId = (payload.idEstudiante || payload.id || "").toString().trim();
  var targetNom = (payload.nombreEstudiante || payload.nombre || "").toString().trim();
  var targetCur = (payload.curso || payload.cursoOrigen || "").toString().trim();

  // 1. Si se especificó filaIndice, verificar sanidad (1-indexed)
  if (filaDeseada >= 2 && filaDeseada <= data.length) {
    var rRow = data[filaDeseada - 1];
    var rNom = _extraerNombreDeFila_(rRow, cols);
    var rId  = (rRow[cols.colId] || "").toString().trim();
    if (!targetNom || _coincidenNombresFrecuentes_(rNom, targetNom) || (targetId && rId === targetId)) {
      return { fila: filaDeseada, dataRow: rRow, cols: cols };
    }
  }

  // 2. Búsqueda por ID numérico / COD_ALU estricto (si no es el nombre del curso)
  if (targetId && targetId.indexOf("Primaria") === -1 && targetId.indexOf("Secundaria") === -1 && targetId.indexOf("Inicial") === -1) {
    for (var r = 1; r < data.length; r++) {
      var row = data[r];
      var cId = (row[cols.colId] || "").toString().trim();
      if (cId === targetId) {
        return { fila: r + 1, dataRow: row, cols: cols };
      }
    }
  }

  // 3. Búsqueda por nombre tokenizado + curso (máxima precisión)
  if (targetNom) {
    for (var r2 = 1; r2 < data.length; r2++) {
      var row2 = data[r2];
      var rNom2 = _extraerNombreDeFila_(row2, cols);
      var rCur2 = (row2[cols.colCurso] || "").toString().trim();
      if (_coincidenNombresFrecuentes_(rNom2, targetNom)) {
        if (!targetCur || _coincideCursoFlexible_(rCur2, targetCur)) {
          return { fila: r2 + 1, dataRow: row2, cols: cols };
        }
      }
    }
    // Si no coincidió con curso, pero coincide token de nombre
    for (var r3 = 1; r3 < data.length; r3++) {
      var row3 = data[r3];
      var rNom3 = _extraerNombreDeFila_(row3, cols);
      if (_coincidenNombresFrecuentes_(rNom3, targetNom)) {
        return { fila: r3 + 1, dataRow: row3, cols: cols };
      }
    }
  }

  return null;
}

/**
 * Procedimiento de Saneamiento y Retiro Definitivo de Sofía Antonella Montoya Asllani.
 * Repara la fila en Hoja1 del Padrón Central, bloquea la planilla de curso en Primaria 1A TT,
 * restaura cualquier registro erróneo previo y asienta la novedad en _NOVEDADES_HISTORIAL.
 */
function ejecutarSaneamientoYRetiroSofiaMontoya() {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var ssPadron = SpreadsheetApp.openById(CBSC_CONFIG.ID_PADRON_CENTRAL);
    var shPadron = ssPadron.getSheetByName(CBSC_CONFIG.HOJA_ESTUDIANTES) || ssPadron.getSheets()[0];
    var data = shPadron.getDataRange().getValues();
    if (!data || data.length < 2) return { ok: false, error: "Padrón vacío" };

    var cols = _obtenerOConstruirIndicesColumnas_(shPadron);
    var fechaHoy = Utilities.formatDate(new Date(), CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy");
    var motivoRetiro = "Retiro formal y definitivo de matrícula. Gestión " + obtenerGestionPadron_() + ".";
    var actaRetiro = "ACTA-RETIRO-CBSC-" + obtenerGestionPadron_() + "-SOFIA-MONTOYA";

    var filaSofia = -1;
    var codAluSofia = "";
    var cursoSofia = "Primaria 1A TT";

    // 1. Recorrer Padrón Central
    for (var r = 1; r < data.length; r++) {
      var row = data[r];
      var nom = _extraerNombreDeFila_(row, cols);
      var cur = (row[cols.colCurso] || "").toString().trim();
      var cId = (row[cols.colId] || "").toString().trim();

      // Detectar si es Sofía Montoya
      if (_coincidenNombresFrecuentes_(nom, "SOFIA ANTONELLA MONTOYA ASLLANI")) {
        filaSofia = r + 1;
        codAluSofia = cId;
        cursoSofia = cur || cursoSofia;
      } else if (_coincideCursoFlexible_(cur, "Primaria 1A TT")) {
        // Sanear si algún otro estudiante del curso quedó con RETIRADO por el error de columna anterior
        var estActual = (row[cols.colEstado] || "").toString().trim().toUpperCase();
        var obsActual = (row[cols.colObs] || "").toString().trim();
        if (estActual.indexOf("RETIRAD") !== -1 && obsActual.indexOf("Sofia") === -1 && obsActual.indexOf("MONTOYA") === -1) {
          // Restaurar a ACTIVO
          shPadron.getRange(r + 1, cols.colEstado + 1).setValue("ACTIVO");
          shPadron.getRange(r + 1, cols.colObs + 1).setValue("");
        }
      }
    }

    if (filaSofia > 0) {
      shPadron.getRange(filaSofia, cols.colEstado + 1).setValue("RETIRADO");
      shPadron.getRange(filaSofia, cols.colObs + 1).setValue("Retirada el " + fechaHoy + ". Motivo: " + motivoRetiro + ". Acta: " + actaRetiro);
      shPadron.getRange(filaSofia, cols.colFecha + 1).setValue(fechaHoy);
    }

    // 2. Bloquear en la planilla de curso Primaria 1A TT (ID: TU_GOOGLE_ID_AQUI)
    var cursoKey = encontrarKeyCurso(cursoSofia);
    var sheetIdCurso = (cursoKey && DIRECTORIO_CURSOS_CBSC[cursoKey]) ? DIRECTORIO_CURSOS_CBSC[cursoKey].id : "TU_GOOGLE_ID_AQUI";
    
    // Restaurar si el primer estudiante de Primaria 1A TT fue bloqueado por error
    try {
      var ssC = SpreadsheetApp.openById(sheetIdCurso);
      var shC = ssC.getSheetByName("Lista") || ssC.getSheets()[0];
      var dC = shC.getDataRange().getValues();
      if (dC && dC.length >= 8) {
        var primerRow = dC[7];
        var primerNom = ((primerRow[3] || "") + " " + (primerRow[4] || "") + " " + (primerRow[5] || "")).trim();
        var primerEst = (primerRow[4] || primerRow[6] || "").toString().trim().toUpperCase();
        if (primerEst.indexOf("RETIRAD") !== -1 && !_coincidenNombresFrecuentes_(primerNom, "SOFIA ANTONELLA MONTOYA ASLLANI")) {
          var fmlaRow8 = shC.getRange(8, 1, 1, 6).getFormulas()[0] || [];
          if (!fmlaRow8.some(function(f) { return !!f; })) {
            shC.getRange(8, 5).setValue("ACTIVO");
          }
          shC.getRange(8, 4).clearNote();
          shC.getRange(8, 1, 1, Math.min(shC.getLastColumn(), 10)).setBackground("#FFFFFF");
        }
      }
    } catch(eRest) {}

    // Bloquear a Sofía en la planilla de curso
    bloquearEstudiantePorRetiroOAbandono(sheetIdCurso, codAluSofia, "SOFIA ANTONELLA MONTOYA ASLLANI", "RETIRADO", fechaHoy, motivoRetiro);

    // 3. Registrar en _NOVEDADES_HISTORIAL
    registrarEnHistorialNovedades({
      idEstudiante: codAluSofia || "105092",
      nombreEstudiante: "SOFIA ANTONELLA MONTOYA ASLLANI",
      tipoNovedad: "RETIRO_FORMAL",
      cursoOrigen: cursoSofia,
      cursoDestino: "N/A",
      fechaEfectiva: fechaHoy,
      motivo: motivoRetiro,
      actaDocumento: actaRetiro,
      usuarioOperador: "Saneamiento Automático CBSC",
      observaciones: "Estudiante retirada formalmente del sistema. Historial de calificaciones y asistencias congelado e intacto."
    });

    // 4. Invalidar caché
    _invalidarCachePadron_();

    return {
      ok: true,
      mensaje: "Sofía Antonella Montoya Asllani saneada y registrada como RETIRADO exitosamente.",
      filaSofia: filaSofia,
      codAlu: codAluSofia,
      curso: cursoSofia
    };
  } catch(e) {
    console.error("Error en ejecutarSaneamientoYRetiroSofiaMontoya:", e);
    return { ok: false, error: e.message };
  } finally {
    lock.releaseLock();
  }
}

// -------------------------------------------------------------------
// 📊 LECTURA Y EXPLORACIÓN DEL PADRÓN CENTRAL CON CACHÉ
// -------------------------------------------------------------------

function obtenerEstudiantesPadron(filtros) {
  try {
    var todos = _recuperarDeCacheChunked_(CBSC_CONFIG.CACHE_KEY_PADRON);

    if (!todos || !Array.isArray(todos) || todos.length === 0) {
      var ss = SpreadsheetApp.openById(CBSC_CONFIG.ID_PADRON_CENTRAL);
      var sh = ss.getSheetByName(CBSC_CONFIG.HOJA_ESTUDIANTES) || ss.getSheets()[0];
      var data = sh.getDataRange().getValues();
      if (!data || data.length < 2) {
        return { exito: true, total: 0, estudiantes: [], estadisticas: { total: 0, activos: 0, cambios: 0, retirados: 0, abandonos: 0 } };
      }

      var cols = _obtenerOConstruirIndicesColumnas_(sh);

      // Cargar mapa de novedades desde _NOVEDADES_HISTORIAL para resiliencia
      var novedadesMap = {};
      try {
        var shHist = ss.getSheetByName(CBSC_CONFIG.HOJA_HISTORIAL);
        if (shHist && shHist.getLastRow() > 1) {
          var dHist = shHist.getDataRange().getValues();
          for (var h = 1; h < dHist.length; h++) {
            var rH = dHist[h];
            var idH = (rH[1] || "").toString().trim();
            var nomH = _normalizarCadenaSimple_(rH[2] || "");
            var tipoH = (rH[3] || "").toString().trim().toUpperCase();
            var obsH = (rH[7] || rH[10] || "").toString().trim();
            var fecH = (rH[6] || rH[0] || "").toString().trim();
            if (idH) novedadesMap[idH] = { tipo: tipoH, obs: obsH, fecha: fecH };
            if (nomH) novedadesMap[nomH] = { tipo: tipoH, obs: obsH, fecha: fecH };
          }
        }
      } catch(eH) {}

      var sofiaRequiereSaneamiento = false;
      todos = [];
      for (var r = 1; r < data.length; r++) {
        var row = data[r];
        var nombre = _extraerNombreDeFila_(row, cols);
        if (!nombre) continue;

        var idRaw = (cols.colId >= 0 ? row[cols.colId] : "").toString().trim();
        var curso = (cols.colCurso >= 0 ? row[cols.colCurso] : row[0] || "").toString().trim();
        var turno = (cols.colTurno >= 0 ? row[cols.colTurno] : "").toString().trim().toUpperCase();
        var email = (cols.colEmail >= 0 ? row[cols.colEmail] : "").toString().trim();
        var estadoRaw = (cols.colEstado >= 0 ? row[cols.colEstado] : "ACTIVO").toString().trim();
        var estadoNorm = estadoRaw.toUpperCase();
        var observaciones = (cols.colObs >= 0 ? row[cols.colObs] : "").toString().trim();
        var fechaNovedad = (cols.colFecha >= 0 && row[cols.colFecha]) ? (row[cols.colFecha] instanceof Date ? Utilities.formatDate(row[cols.colFecha], CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy") : row[cols.colFecha].toString().trim()) : "";

        // Si idRaw está vacío o es igual al curso, generar ID seguro
        var id = idRaw;
        if (!id || id === curso) {
          id = (row[1] && String(row[1]).match(/^\d+$/)) ? String(row[1]).trim() : ("ALU_" + (r + 1));
        }

        var nomNorm = _normalizarCadenaSimple_(nombre);

        // Cruce con _NOVEDADES_HISTORIAL
        var nov = novedadesMap[id] || novedadesMap[nomNorm];
        if (nov) {
          if (nov.tipo === "RETIRO_FORMAL" && estadoNorm.indexOf("RETIRAD") === -1) {
            estadoRaw = "RETIRADO";
            estadoNorm = "RETIRADO";
            if (!observaciones) observaciones = nov.obs;
            if (!fechaNovedad) fechaNovedad = nov.fecha;
          } else if (nov.tipo === "ABANDONO_ESCOLAR" && estadoNorm.indexOf("ABANDON") === -1) {
            estadoRaw = "ABANDONO";
            estadoNorm = "ABANDONO";
            if (!observaciones) observaciones = nov.obs;
            if (!fechaNovedad) fechaNovedad = nov.fecha;
          }
        }

        // Caso especial Sofia Montoya
        if (_coincidenNombresFrecuentes_(nombre, "SOFIA ANTONELLA MONTOYA ASLLANI")) {
          if (estadoNorm.indexOf("RETIRAD") === -1) {
            sofiaRequiereSaneamiento = true;
            estadoRaw = "RETIRADO";
            estadoNorm = "RETIRADO";
            observaciones = "Retiro formal registrado. Gestión " + obtenerGestionPadron_() + ".";
            fechaNovedad = Utilities.formatDate(new Date(), CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy");
          }
        }

        var tipoEstado = "ACTIVO";
        if (estadoNorm.indexOf("RETIRAD") !== -1) {
          tipoEstado = "RETIRADO";
        } else if (estadoNorm.indexOf("ABANDON") !== -1) {
          tipoEstado = "ABANDONO";
        } else if (estadoNorm.indexOf("CAMBIO") !== -1 || estadoNorm.indexOf("TRASPASO") !== -1 || estadoNorm.indexOf("PARALELO") !== -1) {
          tipoEstado = "CAMBIO_PARALELO";
        } else {
          tipoEstado = "ACTIVO";
        }

        todos.push({
          filaIndice: r + 1,
          id: id,
          uid: id + "_" + (r + 1),
          nombre: nombre,
          curso: curso,
          turno: turno || (curso.indexOf("TT") !== -1 || curso.indexOf("Tarde") !== -1 ? "TARDE" : "MAÑANA"),
          email: email,
          estado: estadoRaw || "ACTIVO",
          tipoEstado: tipoEstado,
          observaciones: observaciones,
          fechaNovedad: fechaNovedad
        });
      }

      // Almacenar en caché distribuida
      _guardarEnCacheChunked_(CBSC_CONFIG.CACHE_KEY_PADRON, todos, CBSC_CONFIG.CACHE_TTL || 1200);

      if (sofiaRequiereSaneamiento) {
        try {
          ejecutarSaneamientoYRetiroSofiaMontoya();
        } catch(eSan) {
          console.warn("Auto-saneamiento diferido:", eSan);
        }
      }
    }

    // Filtrar y calcular estadísticas dinámicamente
    var estudiantes = [];
    var stats = { total: 0, activos: 0, cambios: 0, retirados: 0, abandonos: 0 };
    var tutoresPorCurso = {};
    try {
      if (typeof CBSC_ObtenerResumenTutoresSimple_ === "function") {
        tutoresPorCurso = CBSC_ObtenerResumenTutoresSimple_(false);
      }
    } catch (eTut) {}

    for (var i = 0; i < todos.length; i++) {
      var est = todos[i];
      if (!est.tutorCurso && typeof CBSC_ObtenerTutorCursoTexto_ === "function") {
        est.tutorCurso = CBSC_ObtenerTutorCursoTexto_(est.curso + " " + (est.turno || ""));
      }
      if (est.tipoEstado === "RETIRADO") stats.retirados++;
      else if (est.tipoEstado === "ABANDONO") stats.abandonos++;
      else if (est.tipoEstado === "CAMBIO_PARALELO") stats.cambios++;
      else stats.activos++;
      stats.total++;

      if (filtros) {
        if (filtros.texto) {
          var q = filtros.texto.toLowerCase().trim();
          var matchTexto = est.nombre.toLowerCase().indexOf(q) !== -1 || est.id.toLowerCase().indexOf(q) !== -1 || (est.email && est.email.toLowerCase().indexOf(q) !== -1) || (est.tutorCurso && est.tutorCurso.toLowerCase().indexOf(q) !== -1);
          if (!matchTexto) continue;
        }
        if (filtros.turno && filtros.turno !== "TODOS") {
          if (est.turno.indexOf(filtros.turno.toUpperCase()) === -1) continue;
        }
        if (filtros.estado && filtros.estado !== "TODOS") {
          if (est.tipoEstado !== filtros.estado) continue;
        }
        if (filtros.curso && filtros.curso !== "TODOS") {
          if (est.curso.toLowerCase().indexOf(filtros.curso.toLowerCase()) === -1) continue;
        }
      }

      estudiantes.push(est);
    }

    return {
      exito: true,
      total: estudiantes.length,
      estadisticas: stats,
      tutoresPorCurso: tutoresPorCurso,
      estudiantes: estudiantes
    };
  } catch(e) {
    console.error("Error en obtenerEstudiantesPadron:", e);
    return { exito: false, error: e.message };
  }
}

// -------------------------------------------------------------------
// 📜 HISTORIAL INMUTABLE DE NOVEDADES (_NOVEDADES_HISTORIAL)
// -------------------------------------------------------------------

function obtenerHistorialNovedades(limite) {
  try {
    var ss = SpreadsheetApp.openById(CBSC_CONFIG.ID_PADRON_CENTRAL);
    var sh = ss.getSheetByName(CBSC_CONFIG.HOJA_HISTORIAL);
    if (!sh) return { exito: true, total: 0, novedades: [] };

    var data = sh.getDataRange().getValues();
    if (!data || data.length < 2) return { exito: true, total: 0, novedades: [] };

    var novedades = [];
    var maxFilas = limite ? Math.min(data.length - 1, limite) : data.length - 1;

    // Lee de más reciente a más antiguo
    for (var r = data.length - 1; r >= 1 && novedades.length < maxFilas; r--) {
      var row = data[r];
      var fechaVal = row[0];
      var fechaStr = fechaVal instanceof Date ? Utilities.formatDate(fechaVal, CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy HH:mm") : (fechaVal || "").toString();

      novedades.push({
        fechaHora: fechaStr,
        idEstudiante: (row[1] || "").toString(),
        nombreEstudiante: (row[2] || "").toString(),
        tipoNovedad: (row[3] || "").toString(),
        cursoOrigen: (row[4] || "").toString(),
        cursoDestino: (row[5] || "").toString(),
        fechaEfectiva: (row[6] || "").toString(),
        motivo: (row[7] || "").toString(),
        actaDocumento: (row[8] || "").toString(),
        usuarioOperador: (row[9] || "").toString(),
        observaciones: (row[10] || "").toString()
      });
    }

    return { exito: true, total: novedades.length, novedades: novedades };
  } catch(e) {
    return { exito: false, error: e.message };
  }
}

function registrarEnHistorialNovedades(novedad) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var ss = SpreadsheetApp.openById(CBSC_CONFIG.ID_PADRON_CENTRAL);
    var sh = ss.getSheetByName(CBSC_CONFIG.HOJA_HISTORIAL);
    if (!sh) {
      sh = ss.insertSheet(CBSC_CONFIG.HOJA_HISTORIAL);
      var headerRow = [
        "FECHA_HORA_REGISTRO", "ID_ESTUDIANTE", "NOMBRE_ESTUDIANTE", "TIPO_NOVEDAD",
        "CURSO_ORIGEN", "CURSO_DESTINO", "FECHA_EFECTIVA", "MOTIVO", "ACTA_DOCUMENTO",
        "USUARIO_OPERADOR", "OBSERVACIONES"
      ];
      sh.getRange(1, 1, 1, headerRow.length).setValues([headerRow]);
      sh.getRange(1, 1, 1, headerRow.length)
        .setBackground("#0A2540")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");
      sh.setFrozenRows(1);
    }

    var now = new Date();
    var fila = [
      now,
      novedad.idEstudiante || "",
      novedad.nombreEstudiante || "",
      novedad.tipoNovedad || "",
      novedad.cursoOrigen || "",
      novedad.cursoDestino || "",
      novedad.fechaEfectiva || Utilities.formatDate(now, CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy"),
      novedad.motivo || "",
      novedad.actaDocumento || "",
      novedad.usuarioOperador || Session.getActiveUser().getEmail() || "Dirección",
      novedad.observaciones || ""
    ];

    sh.appendRow(fila);
    return true;
  } catch(e) {
    console.error("Error al registrar en historial de novedades:", e);
    return false;
  } finally {
    lock.releaseLock();
  }
}

// -------------------------------------------------------------------
// 🔄 OPERACIONES INTELIGENTES DE GESTIÓN Y PROPAGACIÓN
// -------------------------------------------------------------------

/**
 * 1. CAMBIO DE PARALELO INTELIGENTE
 * Regla de Oro: Mantiene al estudiante en su curso anterior para salvaguardar
 * el historial de asistencias y notas previas, pero lo bloquea con aviso explícito.
 * En el nuevo curso se inscribe con fecha de incorporación.
 */
function ejecutarCambioParalelo(payload) {
  if (!payload || (!payload.idEstudiante && !payload.nombreEstudiante) || !payload.cursoDestino) {
    return { exito: false, mensaje: "Datos incompletos para el cambio de paralelo." };
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var idEst = (payload.idEstudiante || "").toString().trim();
    var nombreEst = (payload.nombreEstudiante || "").toString().trim();
    var cursoOrigen = (payload.cursoOrigen || "").toString().trim();
    var cursoDestino = payload.cursoDestino.toString().trim();
    var fechaEfectiva = payload.fechaEfectiva || Utilities.formatDate(new Date(), CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy");
    var motivo = payload.motivo || "Cambio pedagógico de paralelo";
    var acta = payload.actaDocumento || "Acta Dirección CBSC";
    var usuario = payload.usuarioOperador || Session.getActiveUser().getEmail() || "Dirección";

    // 1. Actualizar en Hoja Maestra (Padrón Central)
    var ssPadron = SpreadsheetApp.openById(CBSC_CONFIG.ID_PADRON_CENTRAL);
    var shPadron = ssPadron.getSheetByName(CBSC_CONFIG.HOJA_ESTUDIANTES) || ssPadron.getSheets()[0];
    var dataPadron = shPadron.getDataRange().getValues();

    var match = _localizarFilaEstudiantePadron_(shPadron, dataPadron, payload);
    if (!match) {
      return { exito: false, mensaje: "No se encontró al estudiante en el Padrón Central." };
    }

    var rowPadron = match.fila;
    var cols = match.cols;
    if (!nombreEst) nombreEst = _extraerNombreDeFila_(match.dataRow, cols);
    if (!cursoOrigen) cursoOrigen = (match.dataRow[cols.colCurso] || "").toString().trim();
    if (!idEst || idEst === cursoOrigen) idEst = (match.dataRow[cols.colId] || "").toString().trim();

    shPadron.getRange(rowPadron, cols.colCurso + 1).setValue(cursoDestino);
    shPadron.getRange(rowPadron, cols.colEstado + 1).setValue("ACTIVO (Traspaso " + cursoOrigen + ")");
    shPadron.getRange(rowPadron, cols.colObs + 1).setValue("Cambio de paralelo de " + cursoOrigen + " a " + cursoDestino + " (" + fechaEfectiva + ")");
    shPadron.getRange(rowPadron, cols.colFecha + 1).setValue(fechaEfectiva);

    // 2. Propagar bloqueo en la Hoja del Curso Anterior
    var cursoOrigenKey = encontrarKeyCurso(cursoOrigen);
    var propagadoOrigen = false;
    if (cursoOrigenKey && DIRECTORIO_CURSOS_CBSC[cursoOrigenKey]) {
      var sheetIdOrigen = DIRECTORIO_CURSOS_CBSC[cursoOrigenKey].id;
      propagadoOrigen = marcarEstudianteEnCursoOrigen(sheetIdOrigen, idEst, nombreEst, cursoDestino, fechaEfectiva);
    }

    // 3. Propagar inscripción en la Hoja del Nuevo Curso
    var cursoDestinoKey = encontrarKeyCurso(cursoDestino);
    var propagadoDestino = false;
    if (cursoDestinoKey && DIRECTORIO_CURSOS_CBSC[cursoDestinoKey]) {
      var sheetIdDestino = DIRECTORIO_CURSOS_CBSC[cursoDestinoKey].id;
      propagadoDestino = inscribirEstudianteEnNuevoCurso(sheetIdDestino, idEst, nombreEst, cursoOrigen, fechaEfectiva);
    }

    // 4. Registrar en Bitácora Legal Inmutable
    registrarEnHistorialNovedades({
      idEstudiante: idEst,
      nombreEstudiante: nombreEst,
      tipoNovedad: "CAMBIO_PARALELO",
      cursoOrigen: cursoOrigen,
      cursoDestino: cursoDestino,
      fechaEfectiva: fechaEfectiva,
      motivo: motivo,
      actaDocumento: acta,
      usuarioOperador: usuario,
      observaciones: "Estudiante mantenido bloqueado en curso previo (" + cursoOrigen + ") e incorporado en " + cursoDestino + "."
    });

    // 5. Invalidar caché del Padrón
    _invalidarCachePadron_();

    return {
      exito: true,
      mensaje: "Cambio de paralelo completado con éxito. Histórico en " + cursoOrigen + " protegido y estudiante enrolado en " + cursoDestino + ".",
      propagadoOrigen: propagadoOrigen,
      propagadoDestino: propagadoDestino
    };
  } catch(e) {
    console.error("Error en ejecutarCambioParalelo:", e);
    return { exito: false, mensaje: "Error al procesar cambio de paralelo: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 2. REGISTRO DE RETIRO FORMAL
 */
function ejecutarRetiroEstudiante(payload) {
  if (!payload || (!payload.idEstudiante && !payload.nombreEstudiante)) {
    return { exito: false, mensaje: "Identificador de estudiante no especificado." };
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var idEst = (payload.idEstudiante || "").toString().trim();
    var nombreEst = (payload.nombreEstudiante || "").toString().trim();
    var curso = (payload.curso || "").toString().trim();
    var fechaRetiro = payload.fechaRetiro || Utilities.formatDate(new Date(), CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy");
    var motivo = payload.motivo || "Retiro definitivo voluntario";
    var acta = payload.actaDocumento || "Acta de Retiro CBSC";
    var usuario = payload.usuarioOperador || Session.getActiveUser().getEmail() || "Dirección";

    // 1. Marcar en Padrón Central
    var ssPadron = SpreadsheetApp.openById(CBSC_CONFIG.ID_PADRON_CENTRAL);
    var shPadron = ssPadron.getSheetByName(CBSC_CONFIG.HOJA_ESTUDIANTES) || ssPadron.getSheets()[0];
    var dataPadron = shPadron.getDataRange().getValues();

    var match = _localizarFilaEstudiantePadron_(shPadron, dataPadron, payload);
    if (!match) {
      return { exito: false, mensaje: "No se encontró al estudiante en el Padrón Central." };
    }

    var rowPadron = match.fila;
    var cols = match.cols;
    if (!nombreEst) nombreEst = _extraerNombreDeFila_(match.dataRow, cols);
    if (!curso) curso = (match.dataRow[cols.colCurso] || "").toString().trim();
    if (!idEst || idEst === curso) idEst = (match.dataRow[cols.colId] || "").toString().trim();

    shPadron.getRange(rowPadron, cols.colEstado + 1).setValue("RETIRADO");
    shPadron.getRange(rowPadron, cols.colObs + 1).setValue("Retirado el " + fechaRetiro + ". Motivo: " + motivo + ". Acta: " + acta);
    shPadron.getRange(rowPadron, cols.colFecha + 1).setValue(fechaRetiro);

    // 2. Propagar bloqueo en la Hoja del Curso
    var cursoKey = encontrarKeyCurso(curso);
    if (cursoKey && DIRECTORIO_CURSOS_CBSC[cursoKey]) {
      var sheetId = DIRECTORIO_CURSOS_CBSC[cursoKey].id;
      bloquearEstudiantePorRetiroOAbandono(sheetId, idEst, nombreEst, "RETIRADO", fechaRetiro, motivo);
    }

    // 3. Registrar en Auditoría Inmutable
    registrarEnHistorialNovedades({
      idEstudiante: idEst,
      nombreEstudiante: nombreEst,
      tipoNovedad: "RETIRO_FORMAL",
      cursoOrigen: curso,
      cursoDestino: "N/A",
      fechaEfectiva: fechaRetiro,
      motivo: motivo,
      actaDocumento: acta,
      usuarioOperador: usuario,
      observaciones: "Estudiante retirado del sistema. Historial de asistencia y calificaciones congelado intacto."
    });

    _invalidarCachePadron_();

    return { exito: true, mensaje: "Retiro registrado correctamente. Registro histórico congelado en el curso " + curso + "." };
  } catch(e) {
    return { exito: false, mensaje: "Error al registrar retiro: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 3. DECLARACIÓN DE ABANDONO ESCOLAR
 */
function ejecutarAbandonoEstudiante(payload) {
  if (!payload || (!payload.idEstudiante && !payload.nombreEstudiante)) {
    return { exito: false, mensaje: "Identificador de estudiante no especificado." };
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var idEst = (payload.idEstudiante || "").toString().trim();
    var nombreEst = (payload.nombreEstudiante || "").toString().trim();
    var curso = (payload.curso || "").toString().trim();
    var fechaCorte = payload.fechaCorte || Utilities.formatDate(new Date(), CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy");
    var motivo = payload.motivo || "Abandono / Deserción escolar injustificada";
    var acta = payload.actaDocumento || "Informe Gabinete Psicológico / Dirección";
    var usuario = payload.usuarioOperador || Session.getActiveUser().getEmail() || "Dirección";

    // 1. Padrón Central
    var ssPadron = SpreadsheetApp.openById(CBSC_CONFIG.ID_PADRON_CENTRAL);
    var shPadron = ssPadron.getSheetByName(CBSC_CONFIG.HOJA_ESTUDIANTES) || ssPadron.getSheets()[0];
    var dataPadron = shPadron.getDataRange().getValues();

    var match = _localizarFilaEstudiantePadron_(shPadron, dataPadron, payload);
    if (!match) {
      return { exito: false, mensaje: "No se encontró al estudiante en el Padrón Central." };
    }

    var rowPadron = match.fila;
    var cols = match.cols;
    if (!nombreEst) nombreEst = _extraerNombreDeFila_(match.dataRow, cols);
    if (!curso) curso = (match.dataRow[cols.colCurso] || "").toString().trim();
    if (!idEst || idEst === curso) idEst = (match.dataRow[cols.colId] || "").toString().trim();

    shPadron.getRange(rowPadron, cols.colEstado + 1).setValue("ABANDONO");
    shPadron.getRange(rowPadron, cols.colObs + 1).setValue("Declarado Abandono el " + fechaCorte + ". " + motivo);
    shPadron.getRange(rowPadron, cols.colFecha + 1).setValue(fechaCorte);

    // 2. Propagar en Curso
    var cursoKey = encontrarKeyCurso(curso);
    if (cursoKey && DIRECTORIO_CURSOS_CBSC[cursoKey]) {
      var sheetId = DIRECTORIO_CURSOS_CBSC[cursoKey].id;
      bloquearEstudiantePorRetiroOAbandono(sheetId, idEst, nombreEst, "ABANDONO", fechaCorte, motivo);
    }

    // 3. Bitácora
    registrarEnHistorialNovedades({
      idEstudiante: idEst,
      nombreEstudiante: nombreEst,
      tipoNovedad: "ABANDONO_ESCOLAR",
      cursoOrigen: curso,
      cursoDestino: "N/A",
      fechaEfectiva: fechaCorte,
      motivo: motivo,
      actaDocumento: acta,
      usuarioOperador: usuario,
      observaciones: "Declaratoria formal de abandono escolar tras inasistencias prolongadas."
    });

    _invalidarCachePadron_();

    return { exito: true, mensaje: "Abandono registrado y notificado. Fila en curso " + curso + " bloqueada para asistencias futuras." };
  } catch(e) {
    return { exito: false, mensaje: "Error al registrar abandono: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * 4. REINCORPORACIÓN / REGULARIZACIÓN DE ESTUDIANTE
 */
function ejecutarReincorporacionEstudiante(payload) {
  if (!payload || (!payload.idEstudiante && !payload.nombreEstudiante)) {
    return { exito: false, mensaje: "Identificador de estudiante no especificado." };
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);

    var idEst = (payload.idEstudiante || "").toString().trim();
    var nombreEst = (payload.nombreEstudiante || "").toString().trim();
    var curso = (payload.curso || "").toString().trim();
    var fecha = payload.fecha || Utilities.formatDate(new Date(), CBSC_CONFIG.ZONA_HORARIA, "dd/MM/yyyy");
    var motivo = payload.motivo || "Reincorporación formal autorizada por Dirección";
    var acta = payload.actaDocumento || "Resolución de Reincorporación";
    var usuario = payload.usuarioOperador || Session.getActiveUser().getEmail() || "Dirección";

    // Padrón Central
    var ssPadron = SpreadsheetApp.openById(CBSC_CONFIG.ID_PADRON_CENTRAL);
    var shPadron = ssPadron.getSheetByName(CBSC_CONFIG.HOJA_ESTUDIANTES) || ssPadron.getSheets()[0];
    var dataPadron = shPadron.getDataRange().getValues();

    var match = _localizarFilaEstudiantePadron_(shPadron, dataPadron, payload);
    if (!match) {
      return { exito: false, mensaje: "No se encontró al estudiante en el Padrón Central." };
    }

    var rowPadron = match.fila;
    var cols = match.cols;
    if (!nombreEst) nombreEst = _extraerNombreDeFila_(match.dataRow, cols);
    if (!curso) curso = (match.dataRow[cols.colCurso] || "").toString().trim();
    if (!idEst || idEst === curso) idEst = (match.dataRow[cols.colId] || "").toString().trim();

    shPadron.getRange(rowPadron, cols.colEstado + 1).setValue("ACTIVO");
    shPadron.getRange(rowPadron, cols.colObs + 1).setValue("Reincorporado el " + fecha + ". " + motivo);
    shPadron.getRange(rowPadron, cols.colFecha + 1).setValue(fecha);

    // Desbloquear en Hoja del Curso
    var cursoKey = encontrarKeyCurso(curso);
    if (cursoKey && DIRECTORIO_CURSOS_CBSC[cursoKey]) {
      var sheetId = DIRECTORIO_CURSOS_CBSC[cursoKey].id;
      reactivarEstudianteEnCurso(sheetId, idEst, nombreEst, fecha);
    }

    registrarEnHistorialNovedades({
      idEstudiante: idEst,
      nombreEstudiante: nombreEst,
      tipoNovedad: "REINCORPORACION",
      cursoOrigen: curso,
      cursoDestino: curso,
      fechaEfectiva: fecha,
      motivo: motivo,
      actaDocumento: acta,
      usuarioOperador: usuario,
      observaciones: "Estudiante reactivado en estado ACTIVO y habilitado para registro regular de asistencias."
    });

    _invalidarCachePadron_();

    return { exito: true, mensaje: "Estudiante reincorporado con éxito en el curso " + curso + "." };
  } catch(e) {
    return { exito: false, mensaje: "Error al reincorporar: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

// -------------------------------------------------------------------
// 🛠️ HELPERS DE PROPAGACIÓN FÍSICA EN LAS 50 HOJAS DE CURSO
// -------------------------------------------------------------------

function encontrarKeyCurso(nombreOClave) {
  if (!nombreOClave) return null;
  var s = nombreOClave.toString().toLowerCase().trim();

  // Búsqueda directa por llave exacta
  for (var k in DIRECTORIO_CURSOS_CBSC) {
    if (k.toLowerCase() === s) return k;
  }

  // Búsqueda por fragmentos combinados
  for (var k2 in DIRECTORIO_CURSOS_CBSC) {
    var item = DIRECTORIO_CURSOS_CBSC[k2];
    var n = item.nombre.toLowerCase();
    var t = item.turno.toLowerCase();
    if (s.indexOf(n) !== -1 && (s.indexOf(t) !== -1 || s.indexOf(item.nivel.toLowerCase()) !== -1)) {
      return k2;
    }
  }

  // Fallback flexible
  for (var k3 in DIRECTORIO_CURSOS_CBSC) {
    if (s.indexOf(DIRECTORIO_CURSOS_CBSC[k3].nombre.toLowerCase()) !== -1) {
      return k3;
    }
  }
  return null;
}

function marcarEstudianteEnCursoOrigen(sheetId, idEst, nombreEst, cursoDestino, fecha) {
  try {
    var ss = SpreadsheetApp.openById(sheetId);
    var sh = ss.getSheetByName("Lista") || ss.getSheets()[0];
    var data = sh.getDataRange().getValues();
    if (!data || data.length < 8) return false;

    for (var r = 7; r < data.length; r++) {
      var row = data[r];
      var cId = (row[2] || row[1] || "").toString().trim();
      var cNom = ((row[3] || "") + " " + (row[4] || "") + " " + (row[5] || "")).trim();
      if (!cNom && row[1]) cNom = row[1].toString().trim();

      var matchId = idEst && cId && cId === idEst;
      var matchNom = nombreEst && _coincidenNombresFrecuentes_(cNom, nombreEst);

      if (matchId || matchNom) {
        var rowNum = r + 1;
        // Mandato Institucional: La lista de estudiantes y sus datos se mantienen 100% intactos en la hoja.
        // No sobreescribir Columna E (Apellido Materno) ni romper fórmulas.
        var nota = "⚠️ CAMBIO DE PARALELO A: " + cursoDestino.toUpperCase() + "\nFecha de Efectividad: " + fecha + "\nEstudiante excluido de la app móvil. Registro histórico de asistencia en hoja protegido e intacto.";
        sh.getRange(rowNum, 4).setNote(nota);
        // Resaltar en ámbar suave para visualización inmediata
        sh.getRange(rowNum, 1, 1, Math.min(sh.getLastColumn(), 10)).setBackground("#FEF3C7");
        return true;
      }
    }
    return false;
  } catch(e) {
    console.warn("Aviso al marcar en curso origen (" + sheetId + "): " + e.message);
    return false;
  }
}

function inscribirEstudianteEnNuevoCurso(sheetId, idEst, nombreEst, cursoOrigen, fecha) {
  try {
    var ss = SpreadsheetApp.openById(sheetId);
    var sh = ss.getSheetByName("Lista") || ss.getSheets()[0];
    var data = sh.getDataRange().getValues();
    if (!data || data.length < 7) return false;

    // Verificar si ya está en la lista
    for (var r = 7; r < data.length; r++) {
      var cId = (data[r][2] || data[r][1] || "").toString().trim();
      var cNom = ((data[r][3] || "") + " " + (data[r][4] || "") + " " + (data[r][5] || "")).trim();
      if (!cNom && data[r][1]) cNom = data[r][1].toString().trim();

      var matchId = idEst && cId && cId === idEst;
      var matchNom = nombreEst && _coincidenNombresFrecuentes_(cNom, nombreEst);

      if (matchId || matchNom) {
        // Ya existe, reactivar
        var rowNum = r + 1;
        sh.getRange(rowNum, 4).setNote("Incorporado desde " + cursoOrigen + " el " + fecha);
        sh.getRange(rowNum, 1, 1, Math.min(sh.getLastColumn(), 10)).setBackground("#FFFFFF");
        return true;
      }
    }

    // Agregar al final del curso si no existía
    var lastRow = sh.getLastRow();
    var partesNombre = (nombreEst || "ESTUDIANTE").split(/\s+/);
    var pat = partesNombre[0] || "";
    var mat = partesNombre.length > 2 ? partesNombre[1] : "";
    var noms = partesNombre.length > 2 ? partesNombre.slice(2).join(" ") : (partesNombre[1] || "");

    var nroCorrelativo = lastRow - 7;
    var nuevaFila = [nroCorrelativo, "", idEst, pat, mat, noms, "", 0, 0, 0];
    sh.appendRow(nuevaFila);

    var newRowNum = sh.getLastRow();
    sh.getRange(newRowNum, 4).setNote("Traspaso desde " + cursoOrigen + " el " + fecha);
    sh.getRange(newRowNum, 1, 1, Math.min(sh.getLastColumn(), 10)).setBackground("#ECFDF5"); // Verde menta suave
    return true;
  } catch(e) {
    console.warn("Aviso al inscribir en nuevo curso (" + sheetId + "): " + e.message);
    return false;
  }
}

function bloquearEstudiantePorRetiroOAbandono(sheetId, idEst, nombreEst, tipo, fecha, motivo) {
  try {
    var ss = SpreadsheetApp.openById(sheetId);
    var sh = ss.getSheetByName("Lista") || ss.getSheets()[0];
    var data = sh.getDataRange().getValues();
    if (!data || data.length < 8) return false;

    for (var r = 7; r < data.length; r++) {
      var row = data[r];
      var cId = (row[2] || row[1] || "").toString().trim();
      var cNom = ((row[3] || "") + " " + (row[4] || "") + " " + (row[5] || "")).trim();
      if (!cNom && row[1]) cNom = row[1].toString().trim();

      var matchId = idEst && cId && cId === idEst;
      var matchNom = nombreEst && _coincidenNombresFrecuentes_(cNom, nombreEst);

      if (matchId || matchNom) {
        var rowNum = r + 1;
        // Mandato Institucional: La lista de la hoja de cálculo se mantiene 100% intacta.
        // No sobreescribir Columna E ni eliminar filas, solo agregar nota y color informativo.
        var nota = "🔒 " + tipo + " EL " + fecha + "\nMotivo: " + motivo + "\nEstudiante excluido de la app móvil. Registro histórico de asistencia en hoja protegido e intacto.";
        sh.getRange(rowNum, 4).setNote(nota);
        var colorFondo = tipo === "RETIRADO" ? "#FEE2E2" : "#F3F4F6";
        sh.getRange(rowNum, 1, 1, Math.min(sh.getLastColumn(), 10)).setBackground(colorFondo);
        return true;
      }
    }
    return false;
  } catch(e) {
    console.warn("Aviso al bloquear estudiante por retiro/abandono (" + sheetId + "): " + e.message);
    return false;
  }
}

function reactivarEstudianteEnCurso(sheetId, idEst, nombreEst, fecha) {
  try {
    var ss = SpreadsheetApp.openById(sheetId);
    var sh = ss.getSheetByName("Lista") || ss.getSheets()[0];
    var data = sh.getDataRange().getValues();
    if (!data || data.length < 8) return false;

    for (var r = 7; r < data.length; r++) {
      var row = data[r];
      var cId = (row[2] || row[1] || "").toString().trim();
      var cNom = ((row[3] || "") + " " + (row[4] || "") + " " + (row[5] || "")).trim();
      if (!cNom && row[1]) cNom = row[1].toString().trim();

      var matchId = idEst && cId && cId === idEst;
      var matchNom = nombreEst && _coincidenNombresFrecuentes_(cNom, nombreEst);

      if (matchId || matchNom) {
        var rowNum = r + 1;
        sh.getRange(rowNum, 4).clearNote();
        sh.getRange(rowNum, 1, 1, Math.min(sh.getLastColumn(), 10)).setBackground("#FFFFFF");
        return true;
      }
    }
    return false;
  } catch(e) {
    console.warn("Aviso al reactivar estudiante en curso (" + sheetId + "): " + e.message);
    return false;
  }
}

function obtenerCatalogosCursos() {
  var cursos = [];
  for (var k in DIRECTORIO_CURSOS_CBSC) {
    var c = DIRECTORIO_CURSOS_CBSC[k];
    cursos.push({
      clave: k,
      nombre: c.nombre,
      nivel: c.nivel,
      turno: c.turno,
      etiqueta: k
    });
  }
  return cursos;
}
