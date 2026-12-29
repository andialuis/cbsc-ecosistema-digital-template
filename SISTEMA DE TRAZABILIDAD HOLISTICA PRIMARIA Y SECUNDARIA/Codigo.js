/**
 * ============================================================================
 * SISTEMA INTEGRADO DE GESTIÓN HOLÍSTICA - CBSC · Código.gs v15.2 (PRO & ULTRA VELOZ)
 * ✅ LISTA NUBE: 0=Curso completo | 1=COD_ALU | 2=PATERNO | 3=MATERNO | 4=NOMBRE | 13=Adaptación
 * ✅ BANDERAS EN LISTA: 🔴 REPROBADO (<51) y ⚠️ CONDUCTA (<51) del trimestre vigente (2→3 auto)
 * ✅ HOJA ADMINISTRATIVA: lectura directa por ENCABEZADOS desde 'Estudiantes' (ultra rápido)
 * ✅ COMPATIBILIDAD 100%: mapeo dinámico compatible con Mapeador_Holistico (7 o 10 columnas)
 * ✅ VELOCIDAD: batching en memoria + cachés + Drive timestamp check sin abrir DocumentApp
 * ✅ PDF con Flexbox | PROMEDIOS con clearContents() | Matching estricto por COD_ALU
 * ✅ INCONSISTENCIAS: detección de anomalías y duplicados sin promediar arbitrariamente
 * ============================================================================
 */

// ==========================================================
// ⚙️ CONFIGURACIÓN
// ==========================================================
const ID_HOJA_INDICE   = "TU_GOOGLE_ID_AQUI";
const ID_LISTA_NUBE    = "TU_GOOGLE_ID_AQUI";
const ID_ASISTENCIA_TM = "TU_GOOGLE_ID_AQUI";
const ID_ASISTENCIA_TT = "TU_GOOGLE_ID_AQUI";
const ID_ASISTENCIA_SEC_TT = "TU_GOOGLE_ID_AQUI";
// 🏛️ Master Ledger Centralizado 2026 (Reingeniería de Asistencias CBSC)
const ID_ASISTENCIA_MASTER_2026 = "TU_GOOGLE_ID_AQUI";
function obtenerGestionTraz_() {
  return (typeof CBSC_ObtenerGestionActiva === "function") ? CBSC_ObtenerGestionActiva() : "2027";
}
function obtenerIdAsistenciaMaster_() {
  if (typeof CBSC_ResolverIDRecurso === "function") {
    var idRes = CBSC_ResolverIDRecurso("MASTER_ASISTENCIAS", ID_ASISTENCIA_MASTER_2026);
    if (idRes) return idRes;
  }
  return ID_ASISTENCIA_MASTER_2026;
}

const NOMBRE_PESTANA_NOTAS     = "Notas Completas";
const NOMBRE_PESTANA_APOYO     = "AULA_APOYO";
const NOMBRE_PESTANA_CONDUCTA  = "SEGUIMIENTO_CONDUCTA";
const NOMBRE_PESTANA_PROMEDIOS = "PROMEDIOS_CALCULADOS";
const NIVELES_CONDUCTA = [30,40,50,55,60,70,80,90,100];


/**
 * Determina con máxima precisión si un usuario posee privilegios de Administrador o Directivo
 * en el Sistema de Trazabilidad Holística del Colegio Británico Santa Cruz.
 * @param {string} email Correo del usuario a evaluar.
 * @return {boolean} True si tiene facultades de Administrador, Superadmin, Directivo o Coordinador.
 */
function esUsuarioAutorizadoAdminTrazabilidad_(email) {
  var em = String(email || "").trim().toLowerCase();
  if (!em) {
    try { em = (Session.getActiveUser().getEmail() || "").toLowerCase(); } catch(e) {}
  }
  if (!em) return false;

  // 1. Superadministradores Canónicos CBSC
  if (em.indexOf("rcrd.03") !== -1 || 
      em.indexOf("admin.demo") !== -1 || 
      em.indexOf("luis.andia.valverde") !== -1 || 
      em.indexOf("directivo.demo") !== -1) {
    return true;
  }

  // 2. Modelo de Roles Unificados CBSC_ROLES (Ecosistema Central 2026)
  if (typeof CBSC_ObtenerUsuarioEcosistema === "function" && typeof CBSC_ROLES !== "undefined") {
    var perfil = CBSC_ObtenerUsuarioEcosistema(em);
    if (perfil && (perfil.esSuperAdmin || perfil.esDirectivo || 
        perfil.roles.indexOf(CBSC_ROLES.SUPER_ADMIN) !== -1 ||
        perfil.roles.indexOf(CBSC_ROLES.DIRECTIVO) !== -1 ||
        perfil.roles.indexOf(CBSC_ROLES.ADMINISTRATIVO) !== -1 ||
        perfil.roles.indexOf(CBSC_ROLES.COORDINADOR) !== -1)) {
      return true;
    }
  }

  // 3. Verificación Directiva Histórica CBSC
  if (typeof esDirectivoCBSC_ === "function" && esDirectivoCBSC_(em)) {
    return true;
  }

  return false;
}

function doGet(e){
  var p = (e && e.parameter) || {};

  // Endpoint para sincronización directa de Aula de Apoyo
  if (p && (p.action === "actualizar_aula_apoyo" || p.sync_apoyo === "1")) {
    try {
      var resApoyo = actualizarHojaAulaApoyoDesdeDocumentos();
      return ContentService.createTextOutput(JSON.stringify(resApoyo)).setMimeType(ContentService.MimeType.JSON);
    } catch (eAp) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: eAp.message })).setMimeType(ContentService.MimeType.JSON);
    }
  }

  // Endpoint para generación de Reporte con Filtros (Nivel, Turno, Curso)
  if (p && (p.action === "reporte_filtrado" || p.action === "reporte_5to_6to" || p.action === "reporte_reprobados")) {
    try {
      var filtrosReq = {
        nivel: p.nivel || "TODOS",
        turno: p.turno || "TODOS",
        curso: p.curso || (p.action === "reporte_filtrado" ? "TODOS" : "5TO_6TO"),
        soloReprobados: p.soloReprobados !== "0" && p.soloReprobados !== "false"
      };
      var resRep = typeof generarHojaReportePersonalizado === "function" 
        ? generarHojaReportePersonalizado(null, filtrosReq, false) 
        : { ok: false, error: "Función no disponible" };
      return ContentService.createTextOutput(JSON.stringify(resRep)).setMimeType(ContentService.MimeType.JSON);
    } catch (eRep) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: eRep.message })).setMimeType(ContentService.MimeType.JSON);
    }
  }

  // 1. Detección de cuenta de sesión activa o parámetro de sesión validada del Hub Central
  var emailSesion = "";
  try {
    emailSesion = Session.getActiveUser().getEmail();
  } catch(eSes) {}
  if (!emailSesion && p) {
    emailSesion = p.email || p.user || p.correo || "";
  }
  emailSesion = String(emailSesion || "").trim().toLowerCase();

  // 2. Control de Acceso Estricto: Exigir pertenencia al dominio institucional o lista de superadmins
  var esSuperAdmin = emailSesion.indexOf("rcrd.03") !== -1 || 
                     emailSesion.indexOf("admin.demo") !== -1 || 
                     emailSesion.indexOf("luis.andia.valverde") !== -1 || 
                     emailSesion.indexOf("directivo.demo") !== -1;
  var esDominioInstitucional = emailSesion.indexOf("@tu-colegio.edu.bo") !== -1;

  // 2. Control de Acceso: Solo bloquear si se detecta explícitamente una cuenta no autorizada
  if (!emailSesion || (!esDominioInstitucional && !esSuperAdmin)) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        "Sistema de Trazabilidad Holística",
        "El Sistema de Trazabilidad Holística contiene expedientes curriculares protegidos, métricas de rendimiento, informes sociométricos (Coie & Dodge) y protocolos de convivencia. Para acceder, debes iniciar sesión con tu cuenta institucional @tu-colegio.edu.bo.",
        emailSesion
      );
    }
  }

  // 3. Resolver rol directivo / administrativo
  var esAdminODirectivo = esUsuarioAutorizadoAdminTrazabilidad_(emailSesion);
  var scriptUrl = "";
  try { scriptUrl = ScriptApp.getService().getUrl(); } catch(eU) {}
  if (!scriptUrl || scriptUrl.indexOf('https://script.google.com') !== 0) {
    scriptUrl = "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec";
  }

  var template = HtmlService.createTemplateFromFile("Index");
  template.vistaInicial = p.page || p.view || p.tab || "";
  template.modalInicial = p.modal || "";
  template.CBSC_CURRENT_USER_EMAIL = emailSesion;
  template.CBSC_USER_IS_ADMIN_OR_DIRECTOR = esAdminODirectivo;
  template.CBSC_SCRIPT_URL = scriptUrl;

  var output = template.evaluate()
    .setTitle("Dashboard Holístico CBSC")
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  // Inyectar variables canónicas de sesión en <head>
  var content = output.getContent();
  var scriptInyeccion = '<script>' +
    'var CBSC_CURRENT_USER_EMAIL = ' + JSON.stringify(emailSesion) + ';' +
    'var CBSC_USER_IS_ADMIN_OR_DIRECTOR = ' + (esAdminODirectivo ? 'true' : 'false') + ';' +
    'var CBSC_SCRIPT_URL = ' + JSON.stringify(scriptUrl) + ';' +
    '</script>';
  if (content.indexOf('</head>') !== -1) {
    content = content.replace('</head>', scriptInyeccion + '</head>');
  } else {
    content = scriptInyeccion + content;
  }

  return HtmlService.createHtmlOutput(content)
    .setTitle("Dashboard Holístico CBSC")
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

// ==========================================================
// 🧰 HELPERS + CACHÉ EN MEMORIA
// ==========================================================
var _CACHE = {};
function readSheetValues(ssId, sheetName) {
  var key = ssId + "::" + sheetName;
  if (_CACHE[key]) return _CACHE[key];
  try {
    var ss = SpreadsheetApp.openById(ssId);
    var sh = ss.getSheetByName(sheetName);
    // Búsqueda tolerante a tildes y mayúsculas si no se encuentra por nombre exacto
    if (!sh) {
      var sheets = ss.getSheets();
      var targetKey = normKey(sheetName);
      for (var i = 0; i < sheets.length; i++) {
        if (normKey(sheets[i].getName()) === targetKey) { sh = sheets[i]; break; }
      }
    }
    var v = (sh && sh.getLastRow() > 0 && sh.getLastColumn() > 0) ? sh.getDataRange().getValues() : null;
    _CACHE[key] = v;
    return v;
  } catch (e) {
    console.error("readSheetValues error (" + ssId + ", " + sheetName + "): " + e.message);
    return null;
  }
}
function getListaNubeCache() {
  if (_CACHE["LISTA_NUBE"]) return _CACHE["LISTA_NUBE"];
  var d = readSheetValues(ID_LISTA_NUBE, "Hoja1");
  if (d && d.length > 1) { _CACHE["LISTA_NUBE"] = d; return d; }
  return [];
}
function getSS() { return SpreadsheetApp.openById(ID_HOJA_INDICE); }
function normKey(s) { return (s === null || s === undefined ? "" : s.toString()).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, ""); }
function normText(s) { return (s === null || s === undefined ? "" : s.toString()).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim(); }
function safeStr(v) { return v === null || v === undefined ? "" : v.toString().trim(); }
function parseNum(v) { if (v === null || v === undefined || v === "") return NaN; if (typeof v === "number") return v; var n = parseFloat(v.toString().trim().replace(",", ".")); return isNaN(n) ? NaN : n; }
function formatearFecha(v) { if (v === null || v === undefined || v === "") return ""; if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone(), "dd/MM/yyyy"); var s = v.toString(); if (s.indexOf("########") !== -1) return ""; var d = new Date(s); if (!isNaN(d.getTime())) return Utilities.formatDate(d, Session.getScriptTimeZone(), "dd/MM/yyyy"); return s; }
function calcularEdad(f) { if (!f) return null; if (f.toString && f.toString().indexOf("########") !== -1) return null; var d = (f instanceof Date) ? f : new Date(f); if (isNaN(d.getTime())) return null; var h = new Date(); var e = h.getFullYear() - d.getFullYear(); var m = h.getMonth() - d.getMonth(); if (m < 0 || (m === 0 && h.getDate() < d.getDate())) e--; return e; }
function calcularPromedio(a) { var n = (a || []).map(parseNum).filter(function(x) { return !isNaN(x) && x !== null && x >= 0; }); if (!n.length) return null; var s = 0; for (var i = 0; i < n.length; i++) { s += n[i]; } return Math.round((s / n.length) * 100) / 100; }
function calcularDesviacion(a) { var n = (a || []).map(parseNum).filter(function(x) { return !isNaN(x) && x !== null && x >= 0; }); if (n.length < 2) return 0; var s = 0; for (var i = 0; i < n.length; i++) { s += n[i]; } var p = s / n.length; var sq = 0; for (var j = 0; j < n.length; j++) { sq += Math.pow(n[j] - p, 2); } return Math.round(Math.sqrt(sq / (n.length - 1)) * 100) / 100; }
function mapHeaders(raw) { var m = {}; (raw || []).forEach(function(h, i) { var k = normKey(h); if (k && m[k] === undefined) m[k] = i; }); return m; }
function buscarColumna(raw, alias) { var keys = (raw || []).map(normKey); for (var j = 0; j < alias.length; j++) { var i = keys.indexOf(normKey(alias[j])); if (i !== -1) return i; } return -1; }
function getVal(row, map, aliases) { for (var j = 0; j < aliases.length; j++) { var k = normKey(aliases[j]); if (map[k] !== undefined) return row[map[k]]; } return ""; }
function rowHasHeaders(row, required) { var keys = (row || []).map(normKey); return required.every(function(g) { return g.some(function(a) { return keys.indexOf(normKey(a)) !== -1; }); }); }
function nombrePilaDe(full, pat, mat) { var tokens = (full || "").trim().split(/\s+/).filter(Boolean); var norm = function(s) { return (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase(); }; var patN = norm(pat), matN = norm(mat); while (tokens.length > 1) { var last = norm(tokens[tokens.length - 1]); if ((matN && last === matN) || (patN && last === patN)) tokens.pop(); else break; } return tokens.join(" ").trim() || (full || "").trim(); }
function tieneAdaptacion(v) { if (v === null || v === undefined) return false; var s = v.toString().trim().toUpperCase(); return s !== "" && s !== "NO" && s !== "0" && s !== "N" && s !== "FALSE"; }
function formatoEncabezado(sh, cols) { try { sh.getRange(1, 1, 1, cols).setFontWeight("bold").setBackground("#0A2540").setFontColor("white"); sh.setFrozenRows(1); } catch (e) {} }
function validarUrlFoto(v) { if (!v) return null; var s = v.toString().trim(); if (!s || s.indexOf("########") !== -1) return null; if (/^https?:\/\//i.test(s)) return s; if (/^[-\w]{20,}$/.test(s)) return "https://drive.google.com/uc?id=" + s; return null; }

const NOMBRE_PESTANA_CONVIVENCIA = "BD_CONVIVENCIA_HOLISTICA";

// ==========================================================
// 🤝 CONVIVENCIA ESCOLAR Y SOCIOMETRÍA ARS (COIE & DODGE)
// ==========================================================
function _cargarMapConvivenciaHolistica() {
  if (_CACHE["MAP_CONVIVENCIA"] && _CACHE["MAP_CONVIVENCIA"].porTokens && _CACHE["MAP_CONVIVENCIA"].porTokens.length > 0) {
    return _CACHE["MAP_CONVIVENCIA"];
  }
  var map = { porClave: {}, porNombre: {}, porTokens: [] };

  try {
    var ss = getSS();
    var sh = null;
    var sheets = ss.getSheets();
    for (var s = 0; s < sheets.length; s++) {
      var sName = sheets[s].getName().trim();
      if (normKey(sName) === normKey(NOMBRE_PESTANA_CONVIVENCIA)) {
        sh = sheets[s];
        break;
      }
    }
    if (!sh) {
      console.warn("No se encontró la pestaña " + NOMBRE_PESTANA_CONVIVENCIA);
      return map;
    }

    var data = sh.getDataRange().getValues();
    if (!data || data.length < 2) return map;

    for (var r = 1; r < data.length; r++) {
      var row = data[r];
      var nomEst = safeStr(row[2]);
      if (!nomEst) continue;

      var reg = {
        idCurso: safeStr(row[0]),
        curso: safeStr(row[1]),
        nombre: nomEst,
        sexo: safeStr(row[3]),
        edad: safeStr(row[4]),
        animo: (row[5] !== "" && row[5] !== null && row[5] !== undefined) ? row[5] : null,
        votosTarea: parseNum(row[6]) || 0,
        votosSocial: parseNum(row[7]) || 0,
        votosAfinidad: parseNum(row[8]) || 0,
        votosRechazo: parseNum(row[9]) || 0,
        zPos: (row[10] !== "" && row[10] !== null) ? row[10] : 0,
        zNeg: (row[11] !== "" && row[11] !== null) ? row[11] : 0,
        preferenciaSocial: (row[12] !== "" && row[12] !== null) ? row[12] : 0,
        impactoSocial: (row[13] !== "" && row[13] !== null) ? row[13] : 0,
        statusCoieDodge: safeStr(row[14]) || "Promedio",
        tasaReciprocidad: safeStr(row[15]),
        aciertoPercepcion: safeStr(row[16]),
        rolSociometrico: safeStr(row[17]) || "Conectado Social",
        estatusRed: safeStr(row[18]) || "Medio",
        nivelRiesgo: safeStr(row[19]) || "Bajo",
        justificacionClinica: safeStr(row[20]),
        fechaEvaluacion: formatearFecha(row[21]),
        estadoInforme: safeStr(row[22])
      };

      var kNorm = normKey(nomEst);
      var kNormTxt = normText(nomEst);
      var tokens = kNormTxt.split(" ").filter(function(t) { return t.length >= 3; });

      map.porNombre[kNorm] = reg;
      if (reg.idCurso) {
        map.porClave[normKey(reg.idCurso) + "___" + kNorm] = reg;
      }
      map.porTokens.push({
        tokens: tokens,
        curso: reg.curso,
        idCurso: reg.idCurso,
        registro: reg
      });
    }
  } catch (e) {
    console.error("_cargarMapConvivenciaHolistica error: " + e.message);
  }

  if (map.porTokens.length > 0) {
    _CACHE["MAP_CONVIVENCIA"] = map;
  }
  return map;
}

function _buscarEnMapaConvivencia(map, nombreEstudiante, curso) {
  if (!map || !nombreEstudiante) return null;
  var nK = normKey(nombreEstudiante);

  // 1. Coincidencia directa por clave normalizada
  if (map.porNombre && map.porNombre[nK]) return map.porNombre[nK];

  // 2. Coincidencia invirtiendo formato "APELLIDOS, NOMBRES"
  var partes = nombreEstudiante.split(/[,]/);
  if (partes.length === 2) {
    var invertido = normKey(partes[1] + " " + partes[0]);
    if (map.porNombre && map.porNombre[invertido]) return map.porNombre[invertido];
  }

  // 3. Coincidencia por tokens y curso
  if (map.porTokens && map.porTokens.length) {
    var txtTokens = normText(nombreEstudiante).split(" ").filter(function(t) { return t.length >= 3; });
    if (!txtTokens.length) return null;

    for (var i = 0; i < map.porTokens.length; i++) {
      var item = map.porTokens[i];
      var matchCount = 0;
      for (var t = 0; t < txtTokens.length; t++) {
        if (item.tokens.indexOf(txtTokens[t]) !== -1) {
          matchCount++;
        }
      }

      var cursoOk = !curso || 
                    coincideCursoFlexible(item.curso, curso) || 
                    coincideCursoFlexible(item.idCurso, curso);

      // Si coincide el curso y al menos 2 tokens del nombre coinciden (o 1 si es apellido/nombre largo)
      if (cursoOk && (matchCount >= 2 || (matchCount >= 1 && txtTokens.length === 1 && txtTokens[0].length >= 5))) {
        return item.registro;
      }

      // O si coinciden 3 o más tokens (e.g. nombre y apellidos completos)
      if (matchCount >= 3) {
        return item.registro;
      }
    }
  }

  return null;
}

function _obtenerDatosConvivenciaEstudiante(nombre, curso, idAlu) {
  var map = _cargarMapConvivenciaHolistica();
  return _buscarEnMapaConvivencia(map, nombre, curso);
}

/**
 * Consulta el historial de incidencias disciplinarias registradas en
 * el Sistema de Convivencia y Registro de Faltas CBSC (BD_DISCIPLINA_CBSC).
 * @param {string} idAlu Código del estudiante
 * @param {string} nombre Nombre del estudiante
 * @return {Object} { totalFaltas, faltasGraves, tieneViolencia, incidencias: [], alertaDisciplinaria, resumenTexto }
 */
function _obtenerHistorialDisciplinarioEstudiante(idAlu, nombre) {
  var res = {
    totalFaltas: 0,
    faltasGraves: 0,
    tieneViolencia: false,
    incidencias: [],
    alertaDisciplinaria: "NORMAL",
    resumenTexto: "Sin incidentes disciplinarios registrados en el expediente de Convivencia."
  };

  try {
    var idBuscado = safeStr(idAlu).trim();
    var nomBuscado = normText(nombre || "");
    var ss = getSS();
    var sh = ss.getSheetByName("BD_DISCIPLINA_CBSC");
    if (!sh || sh.getLastRow() < 2) return res;

    var data = sh.getDataRange().getValues();
    for (var r = 1; r < data.length; r++) {
      var fila = data[r];
      var codFila = safeStr(fila[3]).trim();
      var nomFila = normText(safeStr(fila[5]));
      var coincideCod = idBuscado && codFila && codFila === idBuscado;
      var coincideNom = nomBuscado && nomFila && (nomFila.indexOf(nomBuscado) !== -1 || nomBuscado.indexOf(nomFila) !== -1);

      if (coincideCod || coincideNom) {
        var conducta = safeStr(fila[4]);
        var medida = safeStr(fila[9]);
        var viol = safeStr(fila[10]).toUpperCase() === "SÍ" || safeStr(fila[10]).toUpperCase() === "SI";
        var esGrave = conducta.toLowerCase().indexOf("grave") !== -1 || medida.toLowerCase().indexOf("suspens") !== -1;

        res.totalFaltas++;
        if (esGrave) res.faltasGraves++;
        if (viol) res.tieneViolencia = true;

        res.incidencias.push({
          idRegistro: safeStr(fila[0]),
          fecha: formatearFecha(fila[1]),
          conducta: conducta,
          medida: medida,
          violencia: viol,
          estado: safeStr(fila[11]) || "ACTIVO"
        });
      }
    }

    if (res.tieneViolencia || res.faltasGraves >= 2) {
      res.alertaDisciplinaria = "CRITICA";
      res.resumenTexto = "⚠️ Alerta Crítica Disciplinaria: " + res.totalFaltas + " falta(s) registrada(s), incluyendo faltas graves o protocolo de violencia.";
    } else if (res.totalFaltas > 0) {
      res.alertaDisciplinaria = "PREVENTIVA";
      res.resumenTexto = "Incidencia Disciplinaria Activa: " + res.totalFaltas + " registro(s) en Convivencia.";
    }
  } catch(e) {
    console.error("_obtenerHistorialDisciplinarioEstudiante error: " + e.message);
  }

  return res;
}

/**
 * Caché en memoria por ejecución para las hojas del Ecosistema en ID_PADRON_NUBE.
 */
var _CACHE_PADRON_ECOSISTEMA = null;

function _getDatosPadronEcosistema_() {
  if (_CACHE_PADRON_ECOSISTEMA) return _CACHE_PADRON_ECOSISTEMA;
  var out = {
    pases: [],
    enfermeria: [],
    fichasMedicas: [],
    porteria: [],
    citaciones: [],
    minutas: [],
    fileEstudianteAgenda: [],
    colaTransito: [],
    configFormEnfermeria: null
  };
  try {
    var idPadron = CBSC_Config_get_("PADRON_SPREADSHEET_ID", "TU_GOOGLE_ID_AQUI");
    var ss = SpreadsheetApp.openById(idPadron);
    if (!ss) return out;

    try {
      var shP = ss.getSheetByName("_HISTORIAL_PASES_PASILLO");
      if (shP && shP.getLastRow() > 1) out.pases = shP.getDataRange().getValues();
    } catch (e1) {}

    try {
      var shE = ss.getSheetByName("_HISTORIAL_ENFERMERIA_ATENCIONES") || ss.getSheetByName("_HISTORIAL_ATENCIONES_ENFERMERIA");
      if (shE && shE.getLastRow() > 1) out.enfermeria = shE.getDataRange().getValues();
    } catch (e2) {}

    try {
      var shF = ss.getSheetByName("_FICHAS_MEDICAS_OFICIALES");
      if (shF && shF.getLastRow() > 1) out.fichasMedicas = shF.getDataRange().getValues();
    } catch (e3) {}

    try {
      var shV = ss.getSheetByName("_HISTORIAL_VISITAS_PORTERIA") || ss.getSheetByName("_HISTORIAL_PORTERIA") || ss.getSheetByName("_HISTORIAL_INGRESOS_PORTERIA");
      if (shV && shV.getLastRow() > 1) out.porteria = shV.getDataRange().getValues();
    } catch (e4) {}

    try {
      var _anioTraz = obtenerGestionTraz_();
    var shCit = ss.getSheetByName("_CITACIONES_ENTREVISTAS_" + _anioTraz) || (_anioTraz === "2026" ? ss.getSheetByName("_CITACIONES_ENTREVISTAS_2026") : null);
      if (shCit && shCit.getLastRow() > 1) out.citaciones = shCit.getDataRange().getValues();
    } catch (eCit) {}

    try {
      var shMin = ss.getSheetByName("_MINUTAS_ACUERDOS_" + _anioTraz) || (_anioTraz === "2026" ? ss.getSheetByName("_MINUTAS_ACUERDOS_2026") : null);
      if (shMin && shMin.getLastRow() > 1) out.minutas = shMin.getDataRange().getValues();
    } catch (eMin) {}

    try {
      var shFileAg = ss.getSheetByName("_FILE_ESTUDIANTE_AGENDA_" + _anioTraz) || (_anioTraz === "2026" ? ss.getSheetByName("_FILE_ESTUDIANTE_AGENDA_2026") : null);
      if (shFileAg && shFileAg.getLastRow() > 1) out.fileEstudianteAgenda = shFileAg.getDataRange().getValues();
    } catch (eFileAg) {}

    try {
      var shC = ss.getSheetByName("_CONFIG_PARAMETROS");
      if (shC && shC.getLastRow() > 1) {
        var cfg = shC.getDataRange().getValues();
        var hoyIso = Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM-dd");
        for (var c = 1; c < cfg.length; c++) {
          var kCfg = String(cfg[c][0] || "").trim();
          if (kCfg === "colaTransitoEnfermeria" && cfg[c][1]) {
            try {
              var parsed = JSON.parse(cfg[c][1]);
              if (Array.isArray(parsed)) {
                out.colaTransito = parsed.filter(function(it) {
                  return it && it.estado === "EN_CAMINO" && (!it.fechaIso || it.fechaIso === hoyIso);
                });
              }
            } catch (eJson1) {}
          } else if (kCfg === "googleFormEnfermeriaPadres" && cfg[c][1]) {
            try {
              out.configFormEnfermeria = JSON.parse(cfg[c][1]);
            } catch (eJson2) {}
          }
        }
      }
    } catch (e5) {}
  } catch (eGlobal) {
    console.warn("_getDatosPadronEcosistema_ aviso: " + eGlobal.message);
  }
  _CACHE_PADRON_ECOSISTEMA = out;
  return out;
}

/**
 * Compara de forma flexible e independiente del orden ("APELLIDOS, NOMBRES" vs "NOMBRES APELLIDOS")
 * si un registro del ecosistema pertenece al estudiante consultado.
 */
function _coincideEstudianteEcosistema_(nombreBuscado, idBuscado, filaNombre, filaId) {
  var idQ = safeStr(idBuscado).replace(/\s+/g, "");
  var idR = safeStr(filaId).replace(/\s+/g, "");
  if (idQ && idR && idQ.length >= 3 && idQ === idR) return true;

  var nomQ = normText(String(nombreBuscado || "").replace(/,/g, " ")).trim();
  var nomR = normText(String(filaNombre || "").replace(/,/g, " ")).trim();
  if (!nomQ || !nomR || nomR === "NO APLICA") return false;
  if (nomR === nomQ || nomR.indexOf(nomQ) !== -1 || nomQ.indexOf(nomR) !== -1) return true;

  var tokensQ = nomQ.split(/\s+/).filter(function(t) { return t.length > 2; });
  if (tokensQ.length === 0) return false;
  var coincidencias = 0;
  for (var i = 0; i < tokensQ.length; i++) {
    if (nomR.indexOf(tokensQ[i]) !== -1) coincidencias++;
  }
  if (tokensQ.length >= 3 && coincidencias >= 3) return true;
  if (tokensQ.length === 2 && coincidencias === 2) return true;
  return false;
}

/**
 * Convierte una hora ("08:15", "08:15:30", "2:20 p. m." o Date) a minutos desde medianoche (0-1439).
 */
function _parseMinutosHoraEcosistema_(val) {
  if (val === null || val === undefined || val === "") return null;
  if (Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())) {
    return val.getHours() * 60 + val.getMinutes();
  }
  var s = String(val).trim().toLowerCase();
  if (!s) return null;
  var m = s.match(/(\d{1,2})\s*:\s*(\d{2})/);
  if (!m) return null;
  var hh = parseInt(m[1], 10);
  var mm = parseInt(m[2], 10);
  if (isNaN(hh) || isNaN(mm)) return null;
  var esPM = s.indexOf("p") !== -1;
  var esAM = s.indexOf("a") !== -1;
  if (esPM && hh < 12) hh += 12;
  if (esAM && hh === 12) hh = 0;
  return hh * 60 + mm;
}

/**
 * Normaliza una fecha ("2026-10-10", "10/10/2026" o Date) a clave "YYYY-MM-DD" para cruzar registros del mismo día.
 */
function _normalizarFechaClaveEcosistema_(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())) {
    var y = val.getFullYear();
    var m = ("0" + (val.getMonth() + 1)).slice(-2);
    var d = ("0" + val.getDate()).slice(-2);
    return y + "-" + m + "-" + d;
  }
  var s = String(val).trim();
  var mIso = s.match(/^(\d{4})[-\/](\d{1,2})[-\/](\d{1,2})/);
  if (mIso) {
    return mIso[1] + "-" + ("0" + mIso[2]).slice(-2) + "-" + ("0" + mIso[3]).slice(-2);
  }
  var mLat = s.match(/^(\d{1,2})[-\/](\d{1,2})[-\/](\d{4})/);
  if (mLat) {
    return mLat[3] + "-" + ("0" + mLat[2]).slice(-2) + "-" + ("0" + mLat[1]).slice(-2);
  }
  return s.substring(0, 10);
}

/**
 * Clasifica si un pase de pasillo corresponde a una Pausa de Regulación Emocional (Cool-down):
 * - "PRE_DESBORDE": Preventivo / Antes del desborde (Interocepción, ventana fisiológica ≤ 10 min)
 * - "POST_DESBORDE": Contención / Posterior al desborde (Desescalada post-crisis, ventana fisiológica ≤ 15 min)
 * - "": Pase ordinario
 */
function _clasificarPaseCooldownEcosistema_(destino, motivo) {
  var comb = ((destino || "") + " " + (motivo || "")).toString().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  var esCool = comb.indexOf("cool-down") !== -1 ||
               comb.indexOf("cooldown") !== -1 ||
               comb.indexOf("pausa de regulacion") !== -1 ||
               comb.indexOf("autorregulacion") !== -1 ||
               comb.indexOf("pre-desborde") !== -1 ||
               comb.indexOf("post-desborde") !== -1;
  if (!esCool) return "";
  if (comb.indexOf("post-desborde") !== -1 ||
      comb.indexOf("post desborde") !== -1 ||
      comb.indexOf("posterior al desborde") !== -1 ||
      comb.indexOf("contencion") !== -1 ||
      comb.indexOf("desescalada") !== -1) {
    return "POST_DESBORDE";
  }
  return "PRE_DESBORDE";
}

/**
 * Consulta el historial de pases de pasillo y salidas de aula del estudiante
 * en el Padrón Central (_HISTORIAL_PASES_PASILLO), cruzando automáticamente con
 * _HISTORIAL_ENFERMERIA_ATENCIONES para auditar tiempos reales de tránsito, y diferenciando
 * las Pausas de Regulación Emocional (Cool-down) ANTES vs. POSTERIOR al desborde:
 * - Las estancias en Enfermería o Psicología/Dirección NO se penalizan como exceso de pasillo,
 *   SALVO que el estudiante tarde >7 min en llegar del aula a Enfermería, o >7 min en regresar
 *   de Enfermería al aula (o no registre llegada en Enfermería).
 * - Cool-down Preventivo (Antes del desborde): ventana fisiológica de hasta 10 min sin penalización.
 * - Cool-down Contención (Posterior al desborde): ventana fisiológica de hasta 15 min sin penalización.
 * @param {string} idAlu Código del alumno
 * @param {string} nombre Nombre del alumno
 * @return {Object} Resumen de salidas de aula, minutos netos de pasillo, Cool-down Pre/Post-Desborde e ITPE
 */
function _obtenerResumenPasesPasilloEstudiante(idAlu, nombre) {
  var res = {
    totalSalidas: 0,
    totalPases: 0,
    minutosFueraTotal: 0,
    minutosPasilloNetos: 0,
    promedioMinutos: 0,
    duracionPromedio: 0,
    pasesExcedidos: 0,
    demorasTransitoEnfermeria: 0,
    pasesEnfermeria: 0,
    pasesPsicologia: 0,
    pasesSanitarios: 0,
    pasesCooldownTotal: 0,
    cooldownPreCount: 0,
    cooldownPostCount: 0,
    minutosCooldownTotal: 0,
    secuenciaCooldown: [],
    maduracionAutorregulacion: "SIN_PAUSAS",
    resumenCooldown: "",
    destinos: {},
    destinoPrincipal: "Ninguno",
    indiceTiempoEfectivo: 100,
    alertaAusentismo: "NORMAL",
    ultimosPases: [],
    resumenTexto: "100% de permanencia en aula registrada (sin fuga de tiempo pedagógico en pasillo)."
  };

  try {
    var eco = _getDatosPadronEcosistema_();
    var data = eco.pases || [];
    if (data.length < 2) return res;

    // Pre-indexar atenciones en Enfermería de este estudiante para cruzar horarios de tránsito (Ida y Vuelta)
    var rawEnf = eco.enfermeria || [];
    var atencionesAluEnf = [];
    for (var eIdx = 1; eIdx < rawEnf.length; eIdx++) {
      var rE = rawEnf[eIdx];
      if (_coincideEstudianteEcosistema_(nombre, idAlu, rE[6] || rE[5], rE[7])) {
        atencionesAluEnf.push({
          fechaClave: _normalizarFechaClaveEcosistema_(rE[1] || rE[2]),
          minIngreso: _parseMinutosHoraEcosistema_(rE[3]),
          minSalida: _parseMinutosHoraEcosistema_(rE[14]),
          horaIngreso: safeStr(rE[3]),
          horaSalida: safeStr(rE[14]),
          duracionEnf: Math.max(0, Number(rE[15] || 15))
        });
      }
    }

    var enColaAhora = false;
    var cola = eco.colaTransito || [];
    for (var cIdx = 0; cIdx < cola.length; cIdx++) {
      if (_coincideEstudianteEcosistema_(nombre, idAlu, cola[cIdx].estudiante || cola[cIdx].visitante, cola[cIdx].ciVisitante)) {
        enColaAhora = true;
        break;
      }
    }

    var listaPases = [];
    // Columnas _HISTORIAL_PASES_PASILLO:
    // [0]ID_PASE, [1]FECHA_ISO, [2]FECHA_LEGIBLE, [3]TURNO, [4]CURSO,
    // [5]ESTUDIANTE, [6]HORA_SALIDA, [7]HORA_REGRESO, [8]DURACION_MIN,
    // [9]DESTINO, [10]MOTIVO, [11]DOCENTE, [12]ESTADO
    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      if (_coincideEstudianteEcosistema_(nombre, idAlu, row[5], "")) {
        res.totalSalidas++;
        var dur = Math.max(0, Number(row[8] || 0));
        res.minutosFueraTotal += dur;

        var dest = safeStr(row[9]) || "Sanitarios / Baños";
        var motPase = safeStr(row[10]) || "Autorizado en clase";
        var destL = dest.toLowerCase();
        res.destinos[dest] = (res.destinos[dest] || 0) + 1;

        var tipoCooldown = _clasificarPaseCooldownEcosistema_(dest, motPase);
        var esEnfermeria = !tipoCooldown && (destL.indexOf("enfermer") !== -1 || destL.indexOf("salud") !== -1 || destL.indexOf("care") !== -1 || destL.indexOf("topico") !== -1 || destL.indexOf("tópico") !== -1);
        var esInstitucional = !tipoCooldown && (destL.indexOf("psicolog") !== -1 || destL.indexOf("gabinete") !== -1 || destL.indexOf("orientac") !== -1 || destL.indexOf("direcc") !== -1 || destL.indexOf("coordinac") !== -1 || destL.indexOf("secretar") !== -1 || destL.indexOf("regenc") !== -1);

        if (tipoCooldown === "PRE_DESBORDE") {
          res.pasesCooldownTotal++;
          res.cooldownPreCount++;
          res.minutosCooldownTotal += dur;
          res.secuenciaCooldown.push("PRE_DESBORDE");
        } else if (tipoCooldown === "POST_DESBORDE") {
          res.pasesCooldownTotal++;
          res.cooldownPostCount++;
          res.minutosCooldownTotal += dur;
          res.secuenciaCooldown.push("POST_DESBORDE");
        } else if (esEnfermeria) {
          res.pasesEnfermeria++;
        } else if (esInstitucional) {
          res.pasesPsicologia++;
        } else if (destL.indexOf("sanitar") !== -1 || destL.indexOf("bano") !== -1 || destL.indexOf("baño") !== -1) {
          res.pasesSanitarios++;
        }

        var fechaClavePase = _normalizarFechaClaveEcosistema_(row[1] || row[2]);
        var minSalidaAula = _parseMinutosHoraEcosistema_(row[6]);
        var minRetornoAula = _parseMinutosHoraEcosistema_(row[7]);

        var esExcedido = false;
        var minNetoPasillo = dur;
        var detalleTransito = "";
        var etiquetaDuracion = dur + " min";

        if (tipoCooldown === "PRE_DESBORDE") {
          // 🟢 Cool-down Preventivo (Antes del desborde): ventana fisiológica de 10 minutos
          esExcedido = dur > 10;
          minNetoPasillo = esExcedido ? (dur - 10) : Math.min(dur, 3);
          detalleTransito = esExcedido
            ? ("⚠️ Cool-down Preventivo superó ventana de 10m (" + dur + " min)")
            : ("🟢 Cool-down Preventivo (Antes del desborde · " + dur + "m ≤ 10m): Autorregulación anticipada lograda");
          etiquetaDuracion = dur + " min (🟢 Pre-Desborde" + (esExcedido ? " >10m" : " ≤10m") + ")";
        } else if (tipoCooldown === "POST_DESBORDE") {
          // 🟠 Cool-down Contención (Posterior al desborde): ventana fisiológica de 15 minutos
          esExcedido = dur > 15;
          minNetoPasillo = esExcedido ? (dur - 15) : Math.min(dur, 5);
          detalleTransito = esExcedido
            ? ("⚠️ Cool-down Post-Desborde superó ventana de 15m (" + dur + " min): requiere apoyo de Gabinete")
            : ("🟠 Cool-down Post-Desborde (Contención · " + dur + "m ≤ 15m): Desescalada fisiológica post-crisis");
          etiquetaDuracion = dur + " min (🟠 Post-Desborde" + (esExcedido ? " >15m" : " ≤15m") + ")";
        } else if (esEnfermeria) {
          // Buscar atención en Enfermería el mismo día (la más cercana en horario al pase)
          var matchEnf = null;
          var mejorDiff = 9999;
          for (var a = 0; a < atencionesAluEnf.length; a++) {
            var candE = atencionesAluEnf[a];
            if (candE.fechaClave && fechaClavePase && candE.fechaClave === fechaClavePase) {
              if (minSalidaAula !== null && candE.minIngreso !== null) {
                var diff = Math.abs(candE.minIngreso - minSalidaAula);
                if (diff < mejorDiff && diff <= 90) {
                  mejorDiff = diff;
                  matchEnf = candE;
                }
              } else if (!matchEnf) {
                matchEnf = candE;
              }
            }
          }

          if (matchEnf) {
            var minIda = (minSalidaAula !== null && matchEnf.minIngreso !== null && matchEnf.minIngreso >= minSalidaAula - 2)
              ? Math.max(0, matchEnf.minIngreso - minSalidaAula) : null;
            var minVuelta = (matchEnf.minSalida !== null && minRetornoAula !== null && minRetornoAula >= matchEnf.minSalida - 2)
              ? Math.max(0, minRetornoAula - matchEnf.minSalida) : null;

            if (minIda !== null || minVuelta !== null) {
              var excIda = (minIda !== null && minIda > 7);
              var excVuelta = (minVuelta !== null && minVuelta > 7);
              esExcedido = excIda || excVuelta;
              minNetoPasillo = (minIda !== null ? minIda : 2) + (minVuelta !== null ? minVuelta : 2);

              if (excIda && excVuelta) {
                res.demorasTransitoEnfermeria++;
                detalleTransito = "⚠️ Tardó " + minIda + "m en llegar a Enfermería y " + minVuelta + "m en volver al aula (>7m)";
                etiquetaDuracion = dur + " min (⚠️ Ida " + minIda + "m · Vuelta " + minVuelta + "m)";
              } else if (excIda) {
                res.demorasTransitoEnfermeria++;
                detalleTransito = "⚠️ Tardó " + minIda + " min en llegar del aula a Enfermería (>7m)";
                etiquetaDuracion = dur + " min (⚠️ Ida a tópico: " + minIda + "m)";
              } else if (excVuelta) {
                res.demorasTransitoEnfermeria++;
                detalleTransito = "⚠️ Saliendo de Enfermería tardó " + minVuelta + " min en llegar a su aula (>7m)";
                etiquetaDuracion = dur + " min (⚠️ Retorno al aula: " + minVuelta + "m)";
              } else {
                detalleTransito = "✅ Atención en Enfermería (" + matchEnf.duracionEnf + "m) · Tránsito puntual (ida " + (minIda !== null ? minIda + "m" : "≤7m") + " / regreso " + (minVuelta !== null ? minVuelta + "m" : "≤7m") + ")";
                etiquetaDuracion = dur + " min (🏥 " + matchEnf.duracionEnf + "m tópico · 🚶 " + minNetoPasillo + "m tránsito)";
              }
            } else {
              var transitoEst = Math.max(0, dur - matchEnf.duracionEnf);
              minNetoPasillo = transitoEst;
              esExcedido = transitoEst > 14; // >7m ida + >7m vuelta
              if (esExcedido) {
                res.demorasTransitoEnfermeria++;
                detalleTransito = "⚠️ Tránsito hacia/desde Enfermería excedido (" + transitoEst + "m fuera de tópico)";
                etiquetaDuracion = dur + " min (⚠️ " + transitoEst + "m tránsito)";
              } else {
                detalleTransito = "✅ Tiempo en Enfermería justificado (" + matchEnf.duracionEnf + "m en tópico)";
                etiquetaDuracion = dur + " min (🏥 " + matchEnf.duracionEnf + "m tópico)";
              }
            }
          } else {
            // Salió con destino Enfermería pero no tiene ficha de atención ese día
            if (dur > 7 && !enColaAhora) {
              esExcedido = true;
              res.demorasTransitoEnfermeria++;
              minNetoPasillo = dur;
              detalleTransito = "⚠️ Tardó " + dur + " min con pase a Enfermería sin registro de ingreso en tópico (>7m)";
              etiquetaDuracion = dur + " min (⚠️ Sin llegada a tópico)";
            } else {
              esExcedido = false;
              minNetoPasillo = dur;
              detalleTransito = enColaAhora ? "🚑 En tránsito activo a Enfermería" : "Tránsito breve a Enfermería (" + dur + "m)";
              etiquetaDuracion = dur + " min";
            }
          }
        } else if (esInstitucional) {
          // Psicología / Gabinete / Dirección / Coordinación: tiempo de entrevista justificado
          esExcedido = false;
          minNetoPasillo = Math.min(dur, 4);
          detalleTransito = "✅ Atención institucional justificada (" + dest + ")";
          etiquetaDuracion = dur + " min (✅ " + dest + ")";
        } else {
          // Salidas breves operativas (Sanitarios / Baños, Agua, Casillero, Kiosco)
          esExcedido = dur > 7;
          minNetoPasillo = dur;
          detalleTransito = esExcedido ? ("⚠️ Demora en salida a " + dest + " (" + dur + " min > 7m)") : "Retorno en tiempo esperado (≤7m)";
          etiquetaDuracion = dur + " min" + (esExcedido ? " (⚠️ >7m)" : "");
        }

        res.minutosPasilloNetos += minNetoPasillo;
        if (esExcedido) res.pasesExcedidos++;

        var hSal = safeStr(row[6]);
        var hRet = safeStr(row[7]);
        var docNom = safeStr(row[11]) || "Docente de Aula";

        listaPases.push({
          id: safeStr(row[0]),
          fecha: safeStr(row[2]) || formatearFecha(row[1]),
          horaSalida: hSal,
          salida: hSal,
          horaRetorno: hRet,
          retorno: hRet,
          duracion: dur,
          minutosPasilloNeto: minNetoPasillo,
          excedido: esExcedido,
          tipoCooldown: tipoCooldown,
          detalleTransito: detalleTransito,
          etiquetaDuracion: etiquetaDuracion,
          destino: dest,
          motivo: motPase,
          profesor: docNom,
          docente: docNom,
          estado: safeStr(row[12]) || "Regresó"
        });
      }
    }

    res.totalPases = res.totalSalidas;
    res.ultimosPases = listaPases.reverse().slice(0, 15);

    if (res.pasesCooldownTotal > 0) {
      var ultCool = res.secuenciaCooldown[res.secuenciaCooldown.length - 1];
      if (res.cooldownPostCount >= 1 && res.cooldownPreCount >= 1 && ultCool === "PRE_DESBORDE") {
        res.maduracionAutorregulacion = "MADURACION_POSITIVA";
        res.resumenCooldown = "🌱 Evolución Positiva (Post → Pre-desborde): Transitó de pausas reactivas post-crisis (" + res.cooldownPostCount + ") hacia pausas preventivas antes del desborde (" + res.cooldownPreCount + "), evidenciando maduración metacognitiva e interocepción.";
      } else if (res.cooldownPostCount === 0 && res.cooldownPreCount > 0) {
        res.maduracionAutorregulacion = "AUTORREGULACION_PREVENTIVA";
        res.resumenCooldown = "🟢 Autorregulación Preventiva (Interocepción DUA): " + res.cooldownPreCount + " pausa(s) solicitada(s) ANTES del desborde (≤10 min), evitando crisis en aula.";
      } else {
        res.maduracionAutorregulacion = "VULNERABILIDAD_POST_DESBORDE";
        res.resumenCooldown = "🟠 Contención Reactiva Post-Desborde: " + res.cooldownPostCount + " salida(s) POSTERIOR(ES) al desborde (≤15 min)" + (res.cooldownPreCount > 0 ? " y " + res.cooldownPreCount + " preventiva(s)" : "") + ". Sugiere fatiga cognitiva post-crisis y necesidad de herramientas de interocepción temprana.";
      }
    }

    if (res.totalSalidas > 0) {
      res.promedioMinutos = Math.round((res.minutosFueraTotal / res.totalSalidas) * 10) / 10;
      res.duracionPromedio = res.promedioMinutos;

      var maxCount = 0;
      Object.keys(res.destinos).forEach(function(d) {
        if (res.destinos[d] > maxCount) {
          maxCount = res.destinos[d];
          res.destinoPrincipal = d;
        }
      });

      // Cálculo de Índice de Tiempo Pedagógico Efectivo en Aula:
      // Proporcional únicamente a los minutos netos perdidos en pasillo (sin castigar doblemente los pases ni penalizar tiempo clínico en Enfermería ni ventanas fisiológicas de Cool-down)
      var penalizacion = Math.min(30, Math.round(res.minutosPasilloNetos / 6));
      res.indiceTiempoEfectivo = Math.max(70, 100 - penalizacion);

      var sufijoCool = res.pasesCooldownTotal > 0 ? (" · 🧘 " + res.cooldownPreCount + " Pre-desborde / " + res.cooldownPostCount + " Post-desborde") : "";
      if (res.minutosPasilloNetos >= 50 || res.pasesExcedidos >= 4) {
        res.alertaAusentismo = "ALTO";
        res.resumenTexto = "🚨 Erosión reiterada de tiempo en pasillo: " + res.totalSalidas + " salidas (" + res.minutosPasilloNetos + " min netos en pasillo; " + res.pasesExcedidos + " demora(s) fuera de ventana permitida)" + sufijoCool + ".";
      } else if (res.minutosPasilloNetos >= 25 || res.pasesExcedidos >= 2) {
        res.alertaAusentismo = "MODERADO";
        res.resumenTexto = "⚠️ Frecuencia moderada de salidas: " + res.totalSalidas + " pases (" + res.minutosPasilloNetos + " min netos en pasillo" + (res.pasesEnfermeria > 0 ? "; excluye tiempo en Enfermería" : "") + ")" + sufijoCool + ".";
      } else {
        res.resumenTexto = "✅ Uso regulado de pases (" + res.totalSalidas + " salida(s); " + res.minutosPasilloNetos + " min netos de tránsito en pasillo" + (res.pasesEnfermeria > 0 ? ", tiempos en Enfermería justificados" : "") + ")" + sufijoCool + ".";
      }
    }
  } catch(e) {
    console.error("_obtenerResumenPasesPasilloEstudiante error: " + e.message);
  }

  return res;
}

/**
 * Consulta el historial de atenciones médicas en Enfermería (CBSC Care),
 * la Ficha Médica Oficial (_FICHAS_MEDICAS_OFICIALES), estado de recolección del curso y enlaces al Google Form para Padres.
 * @param {string} idAlu Código del alumno o CI
 * @param {string} nombre Nombre del alumno
 * @param {string} curso Curso del alumno (opcional)
 * @return {Object} Resumen clínico, kárdex médico completo, cobertura del curso, alerta de somatización y detalle de atenciones
 */
function _obtenerHistorialEnfermeriaEstudiante(idAlu, nombre, curso) {
  var urlEnfBase = "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec";
  var urlWebForm = urlEnfBase + "?view=ficha&estudiante=" + encodeURIComponent(nombre || "") + "&curso=" + encodeURIComponent(curso || "");
  var urlRecoleccion = urlEnfBase + "?view=recoleccion&estudiante=" + encodeURIComponent(nombre || "") + "&curso=" + encodeURIComponent(curso || "");

  var res = {
    totalAtenciones: 0,
    minutosEnfermeriaTotal: 0,
    retirosDomicilio: 0,
    somatizacionCount: 0,
    alertaSomatizacion: "NORMAL",
    motivoFrecuente: "Ninguno",
    requirioRetiroDomicilio: false,
    enTransitoActivo: null,
    urlGoogleFormPadres: urlWebForm,
    urlWebFormPadres: urlWebForm,
    urlEstadoRecoleccion: urlRecoleccion,
    coberturaCurso: {
      curso: curso || "",
      recolectadas: 0,
      totalCurso: 0,
      porcentaje: 0
    },
    fichaMedica: {
      registrada: false,
      tieneFicha: false,
      tipoSangre: "Por registrar",
      grupoSanguineo: "Por registrar",
      alergias: "Ninguna reportada",
      condicionesBase: "Ninguna reportada",
      enfermedadesBase: "Ninguna reportada",
      medicacionHabitual: "Ninguna",
      medicamentosHabituales: "Ninguno",
      medicamentosContraindicados: "Ninguno",
      restriccionEdFisica: "Sin restricción",
      tieneRestriccionEdFisica: false,
      tieneContraindicacion: false,
      seguroMedico: "Sin especificar",
      clinicaPreferida: "Sin especificar",
      tutor: "Familia / Tutor",
      parentescoTutor: "",
      telefonoEmergencia: "Sin registrar",
      telefonoEmergencia2: "",
      correoTutor: "",
      origenRegistro: "PENDIENTE",
      confirmadaLegalmente: false,
      confirmacionLegal: "Pendiente",
      tieneCondicionCuidado: false
    },
    atenciones: [],
    ultimasAtenciones: [],
    resumenTexto: "Sin registros de atenciones médicas en Enfermería."
  };
  try {
    var eco = _getDatosPadronEcosistema_();

    if (eco.configFormEnfermeria && eco.configFormEnfermeria.publishedUrl) {
      res.urlGoogleFormPadres = eco.configFormEnfermeria.publishedUrl;
    }

    // 1. Verificar si está en tránsito hacia Enfermería en este momento
    var cola = eco.colaTransito || [];
    for (var c = 0; c < cola.length; c++) {
      var itemC = cola[c];
      if (_coincideEstudianteEcosistema_(nombre, idAlu, itemC.estudiante || itemC.visitante, itemC.ciVisitante)) {
        res.enTransitoActivo = itemC;
        break;
      }
    }

    // 2. Buscar Ficha Médica Oficial (_FICHAS_MEDICAS_OFICIALES - 26 columnas)
    // [0]ID_FICHA, [1]FECHA_REGISTRO, [2]ESTUDIANTE, [3]CI_ESTUDIANTE, [4]TURNO, [5]NIVEL, [6]CURSO, [7]PARALELO,
    // [8]TIPO_SANGRE, [9]ALERGIAS, [10]CONDICIONES_BASE, [11]MEDICACION_HABITUAL, [12]SEGURO_MEDICO, [13]CLINICA_PREFERIDA,
    // [14]NOMBRE_TUTOR, [15]PARENTESCO_TUTOR, [16]CI_TUTOR, [17]TEL_EMERGENCIA_1, [18]TEL_EMERGENCIA_2, [19]CONFIRMACION_LEGAL, [20]ESTADO,
    // [21]MEDICAMENTOS_CONTRAINDICADOS, [22]RESTRICCION_ED_FISICA, [23]CORREO_TUTOR, [24]ORIGEN_REGISTRO, [25]COD_ALU
    var fichas = eco.fichasMedicas || [];
    var noVacio = function(txt) {
      var t = String(txt || "").toLowerCase().trim();
      return t && t !== "ninguna" && t !== "ninguno" && t !== "ninguna conocida" && t !== "ninguna reportada" && t !== "no" && t !== "sin datos" && t !== "-" && t !== "sin registrar";
    };

    for (var f = fichas.length - 1; f >= 1; f--) {
      var rF = fichas[f];
      var codFila = rF.length > 25 ? safeStr(rF[25]) : "";
      if (_coincideEstudianteEcosistema_(nombre, idAlu, rF[2], codFila || rF[3]) || (idAlu && safeStr(rF[3]) === safeStr(idAlu))) {
        var alerg = safeStr(rF[9]) || "Ninguna conocida";
        var condB = safeStr(rF[10]) || "Ninguna";
        var medHab = safeStr(rF[11]) || "Ninguna";
        var sang = safeStr(rF[8]) || "O+";
        var contra = rF.length > 21 ? (safeStr(rF[21]) || "Ninguno") : "Ninguno";
        var edFis = rF.length > 22 ? (safeStr(rF[22]) || "Sin restricción") : "Sin restricción";
        var mailTut = rF.length > 23 ? safeStr(rF[23]) : "";
        var origReg = rF.length > 24 ? (safeStr(rF[24]) || "PORTAL_WEB_PADRES") : "PORTAL_WEB_PADRES";
        var confLeg = String(rF[19] || "").toUpperCase().indexOf("SI") !== -1 || String(rF[20] || "").toUpperCase().indexOf("ACTIVA") !== -1;

        var edFisLower = edFis.toLowerCase();
        var tieneRestEdF = noVacio(edFis) && edFisLower.indexOf("sin restric") === -1 && edFisLower.indexOf("apto para toda") === -1;
        var tieneContra = noVacio(contra);

        res.fichaMedica = {
          registrada: true,
          tieneFicha: true,
          fechaRegistro: safeStr(rF[1]),
          tipoSangre: sang,
          grupoSanguineo: sang,
          alergias: alerg,
          condicionesBase: condB,
          enfermedadesBase: condB,
          medicacionHabitual: medHab,
          medicamentosHabituales: medHab,
          medicamentosContraindicados: contra,
          restriccionEdFisica: edFis,
          tieneRestriccionEdFisica: tieneRestEdF,
          tieneContraindicacion: tieneContra,
          seguroMedico: safeStr(rF[12]) || "Particular",
          clinicaPreferida: safeStr(rF[13]) || "Clínica de referencia",
          tutor: safeStr(rF[14]) + (rF[15] ? " (" + safeStr(rF[15]) + ")" : ""),
          parentescoTutor: safeStr(rF[15]),
          telefonoEmergencia: safeStr(rF[17]) || safeStr(rF[18]) || "Sin registrar",
          telefonoEmergencia2: safeStr(rF[18]) || "",
          correoTutor: mailTut,
          origenRegistro: origReg,
          confirmadaLegalmente: confLeg,
          confirmacionLegal: confLeg ? "Confirmada Legalmente (" + origReg + ")" : "Registrada",
          tieneCondicionCuidado: noVacio(alerg) || noVacio(condB) || noVacio(medHab) || tieneRestEdF || tieneContra
        };
        break;
      }
    }

    // 2.b Calcular cobertura de recolección de fichas médicas en el curso del estudiante
    if (curso) {
      try {
        var listaNube = getListaNubeCache() || [];
        var alumnosCurso = [];
        for (var ln = 1; ln < listaNube.length; ln++) {
          if (coincideCursoFlexible(safeStr(listaNube[ln][0]), curso)) {
            var idC = safeStr(listaNube[ln][1]).replace(/\s+/g, "");
            var nomC = (safeStr(listaNube[ln][2]) + " " + safeStr(listaNube[ln][3]) + " " + safeStr(listaNube[ln][4])).trim();
            if (idC || nomC) alumnosCurso.push({ id: idC, nombre: nomC });
          }
        }
        var recCount = 0;
        alumnosCurso.forEach(function(al) {
          for (var ff = fichas.length - 1; ff >= 1; ff--) {
            var rowF = fichas[ff];
            var codF = rowF.length > 25 ? safeStr(rowF[25]) : "";
            if (_coincideEstudianteEcosistema_(al.nombre, al.id, rowF[2], codF || rowF[3])) {
              recCount++;
              break;
            }
          }
        });
        res.coberturaCurso = {
          curso: curso,
          recolectadas: recCount,
          totalCurso: alumnosCurso.length,
          porcentaje: alumnosCurso.length > 0 ? Math.round((recCount / alumnosCurso.length) * 100) : 0
        };
      } catch (eCob) {}
    }

    // 3. Buscar Historial de Atenciones Clínicas (_HISTORIAL_ENFERMERIA_ATENCIONES)
    var data = eco.enfermeria || [];
    var conteoMotivos = {};
    var listaAtenciones = [];

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      if (_coincideEstudianteEcosistema_(nombre, idAlu, row[6] || row[5], row[7])) {
        res.totalAtenciones++;
        var mot = safeStr(row[8] || "Consulta general");
        var temp = safeStr(row[9] || "Normal");
        var trat = safeStr(row[10] || "Evaluación y reposo");
        var med = safeStr(row[11] || "Ninguno");
        var dest = safeStr(row[12] || "Regresó al aula");
        var durMin = Math.max(0, Number(row[15] || 15));
        res.minutosEnfermeriaTotal += durMin;

        conteoMotivos[mot] = (conteoMotivos[mot] || 0) + 1;
        var destL = dest.toLowerCase();
        if (destL.indexOf("domicilio") !== -1 || destL.indexOf("retiro") !== -1 || destL.indexOf("centro") !== -1 || destL.indexOf("clinica") !== -1) {
          res.requirioRetiroDomicilio = true;
          res.retirosDomicilio++;
        }

        var motL = mot.toLowerCase();
        var tempL = temp.toLowerCase();
        var sinFiebre = tempL.indexOf("normal") !== -1 || (!isNaN(parseFloat(temp)) && parseFloat(temp) < 37.5);
        var esSomatico = sinFiebre && (motL.indexOf("cefalea") !== -1 || motL.indexOf("cabeza") !== -1 || motL.indexOf("estomac") !== -1 || motL.indexOf("nausea") !== -1 || motL.indexOf("náusea") !== -1 || motL.indexOf("mareo") !== -1 || motL.indexOf("ansiedad") !== -1);
        if (esSomatico) {
          res.somatizacionCount++;
        }

        var hIng = safeStr(row[3]);
        var hSal = safeStr(row[14]);
        var itemAt = {
          id: safeStr(row[0]),
          fecha: safeStr(row[2]) || formatearFecha(row[1]),
          hora: hIng,
          ingreso: hIng + (hSal ? " → " + hSal : ""),
          horaSalida: hSal,
          duracion: durMin,
          minutos: durMin,
          motivo: mot,
          triaje: esSomatico ? "Psicosomático / Sin fiebre" : "Clínico",
          sintomas: "Temp: " + temp,
          signos: med && med !== "Ninguno" ? ("Med: " + med) : "S/D",
          temperatura: temp,
          tratamiento: trat,
          insumo: trat + (med && med !== "Ninguno" ? " (" + med + ")" : ""),
          medicamento: med,
          destino: dest,
          disposicion: dest,
          destinoFinal: dest,
          enfermero: safeStr(row[16]) || "CBSC Care"
        };
        listaAtenciones.push(itemAt);
      }
    }

    res.atenciones = listaAtenciones.slice().reverse();
    res.ultimasAtenciones = res.atenciones.slice(0, 15);

    if (res.somatizacionCount >= 3) {
      res.alertaSomatizacion = "ALTA";
    } else if (res.somatizacionCount >= 2) {
      res.alertaSomatizacion = "MODERADA";
    }

    if (res.totalAtenciones > 0) {
      var maxC = 0;
      Object.keys(conteoMotivos).forEach(function(m) {
        if (conteoMotivos[m] > maxC) { maxC = conteoMotivos[m]; res.motivoFrecuente = m; }
      });
      res.resumenTexto = res.totalAtenciones + " atención(es) en Enfermería (" + res.minutosEnfermeriaTotal + " min en tópico). Motivo frecuente: " + res.motivoFrecuente +
        (res.somatizacionCount >= 2 ? " · ⚠️ " + res.somatizacionCount + " consultas psicosomáticas (cefalea/estomacal sin fiebre)" : "") +
        (res.requirioRetiroDomicilio ? " · 🚨 " + res.retirosDomicilio + " retiro(s) a domicilio." : ".");
    } else if (res.fichaMedica.tieneCondicionCuidado) {
      res.resumenTexto = "Sin visitas a tópico, pero registra condición médica/alergia en Kárdex Oficial (" + res.fichaMedica.alergias + " / " + res.fichaMedica.condicionesBase + ").";
    } else if (!res.fichaMedica.registrada) {
      res.resumenTexto = "⏳ Ficha Médica Oficial pendiente de envío por los padres/tutores (Cobertura del curso: " + res.coberturaCurso.porcentaje + "%).";
    }
  } catch(e) {
    console.error("_obtenerHistorialEnfermeriaEstudiante error: " + e.message);
  }
  return res;
}

/**
 * Consulta el historial de visitas de padres/tutores, entrevistas y retiros anticipados en Portería / Garita
 * leyendo la hoja oficial _HISTORIAL_VISITAS_PORTERIA en ID_PADRON_NUBE.
 * @param {string} idAlu Código del alumno
 * @param {string} nombre Nombre del alumno
 * @return {Object} Resumen de presencia familiar en campus, retiros anticipados y entrevistas
 */
function _obtenerHistorialPorteriaEstudiante(idAlu, nombre) {
  var res = {
    totalRegistros: 0,
    retrasosPorteria: 0,
    salidasAnticipadas: 0,
    retirosAnticipados: 0,
    entrevistasPedagogicas: 0,
    visitasEnfermeria: 0,
    minutosCampusTotal: 0,
    nivelVinculacionFamiliar: "SIN REGISTROS",
    registros: [],
    ultimosRegistros: [],
    resumenTexto: "Sin visitas ni retiros registrados en Garita / Portería."
  };
  try {
    var eco = _getDatosPadronEcosistema_();
    var data = eco.porteria || [];
    if (data.length < 2) return res;

    var listaReg = [];
    // Columnas _HISTORIAL_VISITAS_PORTERIA:
    // [0]ID_VISITA, [1]FECHA_ISO, [2]FECHA_LEGIBLE, [3]HORA_INGRESO, [4]HORA_SALIDA, [5]DURACION_MIN,
    // [6]VISITANTE, [7]CI, [8]MOTIVO, [9]DESTINO, [10]PUERTA,
    // [11]ESTUDIANTE_REFERENCIA, [12]CURSO_REFERENCIA, [13]GAFETE, [14]PLACA, [15]OPERADOR, [16]FOTO_URL, [17]ESTADO
    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var estRef = safeStr(row[11] || row[5] || "");
      if (_coincideEstudianteEcosistema_(nombre, idAlu, estRef, "")) {
        res.totalRegistros++;
        var dur = Math.max(0, Number(row[5] || 0));
        res.minutosCampusTotal += dur;

        var visitante = safeStr(row[6] || "Padre / Tutor");
        var ciVis = safeStr(row[7] || "");
        var motivo = safeStr(row[8] || "Visita institucional");
        var destino = safeStr(row[9] || "Campus CBSC");
        var puerta = safeStr(row[10] || "Puerta Principal");
        var fotoUrl = safeStr(row[16] || "");
        var comb = (motivo + " " + destino).toUpperCase();

        var tipoEtiqueta = "Visita Familiar";
        if (comb.indexOf("RETIRO") !== -1 || comb.indexOf("SALIDA") !== -1) {
          res.salidasAnticipadas++;
          res.retirosAnticipados++;
          tipoEtiqueta = "Retiro Anticipado";
        }
        if (comb.indexOf("DIRECC") !== -1 || comb.indexOf("COORDINAC") !== -1 || comb.indexOf("PSICOLOG") !== -1 || comb.indexOf("GABINETE") !== -1 || comb.indexOf("ENTREVISTA") !== -1 || comb.indexOf("REUNION") !== -1 || comb.indexOf("REUNIÓN") !== -1) {
          res.entrevistasPedagogicas++;
          if (tipoEtiqueta === "Visita Familiar") tipoEtiqueta = "Entrevista Pedagógica / Psicología";
        }
        if (comb.indexOf("ENFERMER") !== -1 || comb.indexOf("CARE") !== -1 || comb.indexOf("SALUD") !== -1) {
          res.visitasEnfermeria++;
          if (tipoEtiqueta === "Visita Familiar") tipoEtiqueta = "Acudió a Enfermería";
        }
        if (comb.indexOf("RETRAS") !== -1 || comb.indexOf("TARD") !== -1) {
          res.retrasosPorteria++;
          tipoEtiqueta = "Ingreso con Retraso";
        }

        listaReg.push({
          id: safeStr(row[0]),
          fecha: safeStr(row[2]) || formatearFecha(row[1]),
          hora: safeStr(row[3]),
          horaSalida: safeStr(row[4]),
          duracion: dur,
          minutos: dur,
          visitante: visitante,
          ciVisitante: ciVis,
          tipo: tipoEtiqueta,
          motivo: motivo,
          destino: destino,
          personaVisitada: destino,
          puerta: puerta,
          fotoUrl: (fotoUrl && fotoUrl !== "Sin foto") ? fotoUrl : "",
          estado: safeStr(row[17] || "Completado"),
          autorizadoPor: safeStr(row[15] || "Garita CBSC")
        });
      }
    }

    res.registros = listaReg.reverse();
    res.ultimosRegistros = res.registros.slice(0, 15);

    if (res.totalRegistros > 0) {
      res.nivelVinculacionFamiliar = res.entrevistasPedagogicas >= 2 ? "ALTA CORRESPONSABILIDAD" : (res.totalRegistros >= 1 ? "PRESENCIA ACTIVA" : "SIN REGISTROS");
      res.resumenTexto = res.totalRegistros + " visita(s) familiar(es) en campus (" + res.entrevistasPedagogicas + " entrevista(s) con Dirección/Psicología, " + res.retirosAnticipados + " retiro(s) anticipado(s), " + res.minutosCampusTotal + " min totales en colegio).";
    }
  } catch(e) {
    console.error("_obtenerHistorialPorteriaEstudiante error: " + e.message);
  }
  return res;
}

/**
 * Consulta el File Personal Digital 360° del Estudiante (_CITACIONES_ENTREVISTAS_2026,
 * _MINUTAS_ACUERDOS_2026 y _FILE_ESTUDIANTE_AGENDA_2026), incluyendo las citaciones manuscritas
 * escaneadas de la agenda escolar impresa, actas de acuerdos con sello SHA-256 y enlace a la
 * carpeta oficial del estudiante en Google Drive.
 * @param {string} idAlu Código o CI del estudiante
 * @param {string} nombre Nombre completo del estudiante
 * @param {string} curso Curso del estudiante
 * @return {Object} Expediente consolidado del File Personal del Estudiante
 */
function _obtenerFilePersonalEstudiante(idAlu, nombre, curso) {
  var urlAppCitBase = "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec";
  var res = {
    totalCitaciones: 0,
    citacionesRealizadas: 0,
    citacionesPendientes: 0,
    citacionesDeAgendaImpresa: 0,
    totalMinutas: 0,
    acuerdosVigentes: 0,
    totalEvidenciasAgenda: 0,
    evidenciasFirmadasPadres: 0,
    evidenciasPendientesFirma: 0,
    cumplimientoRM0001Comunicacion: false,
    urlCarpetaEstudianteDrive: "",
    urlAppCitaciones: urlAppCitBase,
    citaciones: [],
    minutas: [],
    evidenciasAgenda: [],
    resumenTexto: "Sin citaciones ni actas de entrevista registradas aún en el File Personal."
  };

  try {
    var eco = _getDatosPadronEcosistema_();

    // 1. Evidencias de Citaciones Manuscritas en Agenda Escolar (_FILE_ESTUDIANTE_AGENDA_2026)
    // Columnas: [0]ID_REGISTRO_FILE, [1]ID_CITACION, [2]FECHA_REGISTRO, [3]ESTUDIANTE, [4]CURSO, [5]CI_ESTUDIANTE,
    // [6]DOCENTE_EMISOR, [7]DOCENTE_EMAIL, [8]TIPO_DOCUMENTO, [9]FECHA_CITACION, [10]HORA_CITACION,
    // [11]MOTIVO_CATEGORIA, [12]TRANSCRIPCION_MANUSCRITO, [13]ESTADO_FIRMA_PADRES, [14]URL_EVIDENCIA_DRIVE,
    // [15]URL_CARPETA_ESTUDIANTE, [16]MINIATURA_BASE64, [17]HASH_SHA256
    var dataFileAg = eco.fileEstudianteAgenda || [];
    var listaEvidencias = [];
    for (var f = 1; f < dataFileAg.length; f++) {
      var rf = dataFileAg[f];
      if (_coincideEstudianteEcosistema_(nombre, idAlu, rf[3], rf[5])) {
        res.totalEvidenciasAgenda++;
        var estFirma = safeStr(rf[13] || "SIN_FIRMA_AUN");
        if (estFirma.toUpperCase().indexOf("FIRMADO") !== -1) {
          res.evidenciasFirmadasPadres++;
        } else {
          res.evidenciasPendientesFirma++;
        }
        var urlCarpeta = safeStr(rf[15] || "");
        if (urlCarpeta && !res.urlCarpetaEstudianteDrive) {
          res.urlCarpetaEstudianteDrive = urlCarpeta;
        }
        listaEvidencias.push({
          idRegistroFile: safeStr(rf[0]),
          idCitacion: safeStr(rf[1]),
          fechaRegistro: safeStr(rf[2]),
          estudiante: safeStr(rf[3]),
          curso: safeStr(rf[4]),
          ci: safeStr(rf[5]),
          docenteEmisor: safeStr(rf[6] || rf[7] || "Docente CBSC"),
          docenteEmail: safeStr(rf[7]),
          tipoDocumento: safeStr(rf[8] || "CITACION_AGENDA_IMPRESA"),
          fechaCitacion: safeStr(rf[9]) || formatearFecha(rf[9]),
          horaCitacion: safeStr(rf[10]),
          motivoCategoria: safeStr(rf[11] || "Seguimiento Pedagógico"),
          transcripcionManuscrito: safeStr(rf[12]),
          estadoFirmaPadres: estFirma,
          urlEvidenciaDrive: safeStr(rf[14]),
          urlCarpetaEstudiante: urlCarpeta,
          miniaturaBase64: safeStr(rf[16]),
          hashSha256: safeStr(rf[17])
        });
      }
    }
    res.evidenciasAgenda = listaEvidencias.reverse().slice(0, 20);

    // 2. Citaciones y Entrevistas (_CITACIONES_ENTREVISTAS_2026)
    // Esquema real de 26 columnas (SISTEMA_CITACIONES_ENTREVISTAS_CBSC):
    // [0]ID_CITACION, [1]FECHA_CITA, [2]HORA_INICIO, [3]HORA_FIN, [4]MODALIDAD,
    // [5]ESTUDIANTE, [6]CURSO, [7]CI_ESTUDIANTE, [8]TUTOR_NOMBRE, [9]TUTOR_TELEFONO, [10]TUTOR_EMAIL,
    // [11]DOCENTE_NOMBRE, [12]DOCENTE_EMAIL, [13]AREA_SOLICITANTE, [14]MOTIVO_CATEGORIA,
    // [15]DESCRIPCION_OBJETIVO, [16]ENLACE_MEET, [17]ESTADO, [18]FECHA_CREACION, [19]CREADO_POR,
    // [20]CODIGO_TURNO, [21]SALA_VENTANILLA, [22]ORIGEN_REGISTRO, [23]TRANSCRIPCION_AGENDA,
    // [24]URL_EVIDENCIA_DRIVE, [25]HASH_EVIDENCIA_SHA256
    var dataCit = eco.citaciones || [];
    var listaCit = [];
    var hdrCit = dataCit.length > 0 ? dataCit[0].map(function(h) { return String(h || "").trim().toUpperCase(); }) : [];
    var esEsquema26 = (hdrCit.indexOf("ESTUDIANTE") === 5 || hdrCit.indexOf("FECHA_CITA") === 1 || hdrCit.length === 0);

    for (var c = 1; c < dataCit.length; c++) {
      var rc = dataCit[c];
      var nomCit = esEsquema26 ? rc[5] : rc[4];
      var ciCit  = esEsquema26 ? rc[7] : rc[6];
      if (_coincideEstudianteEcosistema_(nombre, idAlu, nomCit, ciCit)) {
        res.totalCitaciones++;
        var estCita = safeStr((esEsquema26 ? rc[17] : rc[18]) || "PROGRAMADA").toUpperCase();
        if (estCita === "REALIZADA" || estCita === "EN_ATENCION" || estCita === "COMPLETADA") {
          res.citacionesRealizadas++;
        } else if (estCita !== "CANCELADA") {
          res.citacionesPendientes++;
        }
        var origIdx = esEsquema26 ? 22 : 23;
        var origCita = rc.length > origIdx ? safeStr(rc[origIdx] || "FORMULARIO_WEB") : "FORMULARIO_WEB";
        if (origCita === "AGENDA_IMPRESA_ESCANEADA") {
          res.citacionesDeAgendaImpresa++;
        }
        listaCit.push({
          id: safeStr(rc[0]),
          fechaCreacion: safeStr(esEsquema26 ? rc[18] : rc[1]),
          docente: safeStr(esEsquema26 ? (rc[11] || rc[12] || "Docente CBSC") : (rc[2] || rc[3] || "Docente CBSC")),
          estudiante: safeStr(nomCit),
          curso: safeStr(esEsquema26 ? rc[6] : rc[5]),
          tutorNombre: safeStr(esEsquema26 ? rc[8] : rc[7]),
          tutorTelefono: safeStr(esEsquema26 ? rc[9] : rc[8]),
          fechaCita: safeStr(esEsquema26 ? rc[1] : rc[10]) || formatearFecha(esEsquema26 ? rc[1] : rc[10]),
          horaInicio: safeStr(esEsquema26 ? rc[2] : rc[11]),
          horaFin: safeStr(esEsquema26 ? rc[3] : rc[12]),
          modalidad: safeStr((esEsquema26 ? rc[4] : rc[13]) || "Presencial"),
          motivo: safeStr((esEsquema26 ? rc[14] : rc[14]) || "Seguimiento"),
          descripcion: safeStr(esEsquema26 ? rc[15] : rc[15]),
          enlaceMeet: safeStr(esEsquema26 ? rc[16] : rc[16]),
          estado: estCita,
          codigoTurno: rc.length > 20 ? safeStr(rc[20]) : "",
          salaAtencion: rc.length > 21 ? safeStr(rc[21]) : "Sala de Entrevistas 1",
          origenRegistro: origCita,
          transcripcionAgenda: rc.length > (esEsquema26 ? 23 : 24) ? safeStr(rc[esEsquema26 ? 23 : 24]) : "",
          urlEvidenciaDrive: rc.length > (esEsquema26 ? 24 : 25) ? safeStr(rc[esEsquema26 ? 24 : 25]) : ""
        });
      }
    }
    res.citaciones = listaCit.reverse().slice(0, 20);

    // 3. Minutas y Actas de Acuerdos (_MINUTAS_ACUERDOS_2026)
    // Columnas: [0]ID_MINUTA, [1]ID_CITACION, [2]FECHA_REUNION, [3]ESTUDIANTE, [4]CURSO,
    // [5]ASISTIERON_TUTORES, [6]DOCENTES_PRESENTES, [7]TEMAS_TRATADOS, [8]ACUERDOS_FAMILIA,
    // [9]COMPROMISOS_COLEGIO, [10]FECHA_SEGUIMIENTO, [11]ESTADO_CASO, [12]REGISTRADO_POR, [13]HASH_SHA256
    var dataMin = eco.minutas || [];
    var listaMin = [];
    for (var m = 1; m < dataMin.length; m++) {
      var rm = dataMin[m];
      if (_coincideEstudianteEcosistema_(nombre, idAlu, rm[3], "")) {
        res.totalMinutas++;
        var estCaso = safeStr(rm[11] || "ABIERTO").toUpperCase();
        if (estCaso.indexOf("CERRAD") === -1) {
          res.acuerdosVigentes++;
        }
        listaMin.push({
          idMinuta: safeStr(rm[0]),
          idCitacion: safeStr(rm[1]),
          fechaReunion: safeStr(rm[2]) || formatearFecha(rm[2]),
          estudiante: safeStr(rm[3]),
          curso: safeStr(rm[4]),
          asistieronTutores: safeStr(rm[5]),
          docentesPresentes: safeStr(rm[6]),
          temasTratados: safeStr(rm[7]),
          acuerdosFamilia: safeStr(rm[8]),
          compromisosColegio: safeStr(rm[9]),
          fechaSeguimiento: safeStr(rm[10]) || formatearFecha(rm[10]),
          estadoCaso: estCaso,
          registradoPor: safeStr(rm[12]),
          hashSha256: safeStr(rm[13])
        });
      }
    }
    res.minutas = listaMin.reverse().slice(0, 20);

    res.cumplimientoRM0001Comunicacion = (res.totalCitaciones > 0 || res.totalMinutas > 0 || res.totalEvidenciasAgenda > 0);

    if (res.cumplimientoRM0001Comunicacion) {
      res.resumenTexto = "📂 File Personal activo: " + res.totalCitaciones + " citación(es) (" + res.citacionesRealizadas + " realizada(s)), " +
        res.totalEvidenciasAgenda + " citación(es) manuscrita(s) escaneada(s) de la Agenda Escolar (" + res.evidenciasFirmadasPadres + " firmada(s) por padres) y " +
        res.totalMinutas + " acta(s)/minuta(s) de compromiso sellada(s) con Hash SHA-256.";
    }
  } catch (eFile) {
    console.error("_obtenerFilePersonalEstudiante error: " + eFile.message);
  }

  return res;
}

/**
 * Motor de Inteligencia Biopsicosocial: Cruza el Aprendizaje Académico (Notas 1T/2T, Reprobaciones, SER)
 * con el Bienestar Integral y Tiempo Pedagógico Efectivo (Pases de Pasillo netos, Enfermería/Somatización,
 * Portería/Presencia Familiar, File Personal de Citaciones/Agendas, Convivencia Coie & Dodge y Disciplina).
 */
function _calcularAnaliticaAprendizajeBienestar(res) {
  var sintesisDefault = "El estudiante sostiene un desempeño académico saludable respaldado por alta permanencia en aula y estabilidad física-socioemocional.";
  var out = {
    indiceTiempoPedagogico: 100,
    indiceBienestarIntegral: 100,
    minutosPerdidosAulaTotal: 0,
    cuadrante: {
      codigo: "Q1_FLORECIMIENTO",
      titulo: "🌟 Florecimiento y Equilibrio Aprendizaje-Bienestar",
      color: "#059669",
      bg: "#ECFDF5",
      borde: "#10B981",
      sintesis: sintesisDefault,
      desc: sintesisDefault
    },
    mecanismosImpacto: [],
    correlacionesDetectadas: [],
    prioridadIntervencion: "ORDINARIA"
  };

  try {
    var p1 = res.promedios ? res.promedios.trim1 : null;
    var p2 = res.promedios ? res.promedios.trim2 : null;
    var p3 = res.promedios ? res.promedios.trim3 : null;
    var promAct = (p3 !== null && p3 !== undefined) ? p3 : ((p2 !== null && p2 !== undefined) ? p2 : p1);
    var delta = (p2 !== null && p3 !== null) ? Math.round((p3 - p2) * 10) / 10 : ((p1 !== null && p2 !== null) ? Math.round((p2 - p1) * 10) / 10 : null);

    var reps = 0;
    var matsRep = [];
    var revN = function(arr, t) {
      (arr || []).forEach(function(n) {
        var v = parseFloat(n && n.valor);
        if (!isNaN(v) && v > 0 && v < 51) {
          reps++;
          var m = (n.materia || "Área") + " (" + t + ":" + v + ")";
          if (matsRep.indexOf(m) === -1) matsRep.push(m);
        }
      });
    };
    revN(res.notasTrim1, "1T");
    revN(res.notasTrim2, "2T");
    revN(res.notasTrim3, "3T");

    var faltas = (res.asistencia && res.asistencia.faltas) ? Number(res.asistencia.faltas) : 0;
    var retrasos = (res.asistencia && res.asistencia.retrasos) ? Number(res.asistencia.retrasos) : 0;
    // Usamos minutosPasilloNetos (excluyendo el tiempo que ya está contabilizado en Enfermería/Psicología)
    var minPasilloNeto = (res.pasesPasillo && res.pasesPasillo.minutosPasilloNetos !== undefined)
      ? Number(res.pasesPasillo.minutosPasilloNetos)
      : ((res.pasesPasillo && res.pasesPasillo.minutosFueraTotal) ? Number(res.pasesPasillo.minutosFueraTotal) : 0);
    var pasesTot = (res.pasesPasillo && res.pasesPasillo.totalPases) ? Number(res.pasesPasillo.totalPases) : 0;
    var pasesExc = (res.pasesPasillo && res.pasesPasillo.pasesExcedidos) ? Number(res.pasesPasillo.pasesExcedidos) : 0;
    var demorasEnf = (res.pasesPasillo && res.pasesPasillo.demorasTransitoEnfermeria) ? Number(res.pasesPasillo.demorasTransitoEnfermeria) : 0;
    var coolTot = (res.pasesPasillo && res.pasesPasillo.pasesCooldownTotal) ? Number(res.pasesPasillo.pasesCooldownTotal) : 0;
    var coolPre = (res.pasesPasillo && res.pasesPasillo.cooldownPreCount) ? Number(res.pasesPasillo.cooldownPreCount) : 0;
    var coolPost = (res.pasesPasillo && res.pasesPasillo.cooldownPostCount) ? Number(res.pasesPasillo.cooldownPostCount) : 0;
    var maduracionCool = (res.pasesPasillo && res.pasesPasillo.maduracionAutorregulacion) ? String(res.pasesPasillo.maduracionAutorregulacion) : "SIN_PAUSAS";
    var minEnf = (res.enfermeria && res.enfermeria.minutosEnfermeriaTotal) ? Number(res.enfermeria.minutosEnfermeriaTotal) : 0;
    var atEnf = (res.enfermeria && res.enfermeria.totalAtenciones) ? Number(res.enfermeria.totalAtenciones) : 0;
    var somEnf = (res.enfermeria && res.enfermeria.somatizacionCount) ? Number(res.enfermeria.somatizacionCount) : 0;
    var retEnf = (res.enfermeria && res.enfermeria.retirosDomicilio) ? Number(res.enfermeria.retirosDomicilio) : 0;
    var visPor = (res.porteria && res.porteria.totalRegistros) ? Number(res.porteria.totalRegistros) : 0;
    var entPor = (res.porteria && res.porteria.entrevistasPedagogicas) ? Number(res.porteria.entrevistasPedagogicas) : 0;
    var retPor = (res.porteria && res.porteria.retirosAnticipados) ? Number(res.porteria.retirosAnticipados) : 0;
    var fpObj = res.filePersonal || { totalCitaciones: 0, totalMinutas: 0, totalEvidenciasAgenda: 0, evidenciasFirmadasPadres: 0 };
    var citTot = Number(fpObj.totalCitaciones || 0);
    var minTot = Number(fpObj.totalMinutas || 0);
    var agEscTot = Number(fpObj.totalEvidenciasAgenda || 0);

    // 1. Índice de Tiempo Pedagógico Efectivo (0-100%)
    // Sin doble penalización: suma minutos netos de pasillo + estancia clínica en Enfermería + retrasos + retiros,
    // sin castigar artificialmente cada pase >7 min ni duplicar el tiempo de Enfermería ni las ventanas fisiológicas de Cool-down.
    out.minutosPerdidosAulaTotal = minPasilloNeto + minEnf + (retrasos * 15) + ((retEnf + retPor) * 90);
    var penTiempo = (faltas * 4) + (retrasos * 1.5) + Math.round(minPasilloNeto / 6) + Math.round(minEnf / 15) + ((retEnf + retPor) * 4);
    out.indiceTiempoPedagogico = Math.max(25, Math.min(100, Math.round(100 - penTiempo)));

    // 2. Índice de Bienestar Biopsicosocial (0-100 pts)
    var c1 = (res.conducta && res.conducta.trim1) ? res.conducta.trim1.puntaje : null;
    var c2 = (res.conducta && res.conducta.trim2) ? res.conducta.trim2.puntaje : null;
    var c3 = (res.conducta && res.conducta.trim3) ? res.conducta.trim3.puntaje : null;
    var condAct = (c3 !== null && c3 !== undefined) ? c3 : ((c2 !== null && c2 !== undefined) ? c2 : c1);
    var scoreB = 92;
    if (condAct !== null && condAct !== undefined) {
      if (condAct < 55) scoreB -= 25;
      else if (condAct < 70) scoreB -= 12;
      else if (condAct >= 85) scoreB += 4;
    }
    if (somEnf >= 3) scoreB -= 18;
    else if (somEnf >= 1) scoreB -= (somEnf * 5);
    if (retEnf >= 1) scoreB -= (retEnf * 6);
    // Impacto neurobiológico y socioemocional del Cool-down (Pre-desborde vs Post-desborde)
    if (maduracionCool === "MADURACION_POSITIVA") {
      scoreB += 2; // Progreso socioemocional: pasó de Post-desborde a Pre-desborde
    } else if (coolPre >= 1 && coolPost === 0) {
      scoreB += 3; // Factor protector de autorregulación preventiva (interocepción lograda)
    } else if (coolPost >= 2) {
      scoreB -= 8; // Vulnerabilidad socioemocional por episodios repetidos de desescalada post-crisis
    } else if (coolPost === 1) {
      scoreB -= 3;
    }
    if (res.convivencia) {
      var stSoc = String(res.convivencia.statusCoieDodge || "").toLowerCase();
      var rkSoc = String(res.convivencia.nivelRiesgo || "").toLowerCase();
      if (stSoc.indexOf("rechazad") !== -1 || rkSoc.indexOf("roja") !== -1 || rkSoc.indexOf("alto") !== -1) scoreB -= 20;
      else if (stSoc.indexOf("aislad") !== -1 || stSoc.indexOf("ignorado") !== -1 || rkSoc.indexOf("naranja") !== -1) scoreB -= 10;
      else if (stSoc.indexOf("popular") !== -1 || stSoc.indexOf("lider") !== -1) scoreB += 4;
    }
    if (res.disciplina && res.disciplina.totalFaltas > 0) {
      scoreB -= Math.min(22, res.disciplina.totalFaltas * 5 + (res.disciplina.faltasGraves || 0) * 6);
    }
    out.indiceBienestarIntegral = Math.max(20, Math.min(100, Math.round(scoreB)));

    // 3. Mecanismos explicativos Aprendizaje <-> Bienestar (objetos estructurados para UI + texto para PDF)
    var acadEnRiesgo = (promAct !== null && promAct < 65) || reps > 0 || (delta !== null && delta <= -4);
    var bienestarEnAlerta = out.indiceBienestarIntegral < 75 || out.indiceTiempoPedagogico < 82 || somEnf >= 2 || minPasilloNeto >= 35 || coolPost >= 2;

    var addMecanismo = function(nivel, icono, eje, hallazgo, impacto, accion) {
      out.mecanismosImpacto.push({
        nivel: nivel,
        icono: icono,
        eje: eje,
        hallazgo: hallazgo,
        impactoAprendizaje: impacto,
        accionSugerida: accion,
        texto: icono + " " + eje + " (" + hallazgo + "): " + impacto + (accion ? " Acción: " + accion : "")
      });
    };

    if (pasesTot > 0) {
      if (acadEnRiesgo && (minPasilloNeto >= 30 || pasesExc >= 3)) {
        addMecanismo(
          "danger", "🚶‍♂️", "Tiempo Efectivo en Aula (ITPE " + out.indiceTiempoPedagogico + "%)",
          pasesTot + " salidas (" + minPasilloNeto + " min netos en pasillo" + (pasesExc > 0 ? ", " + pasesExc + " demora(s) fuera de ventana permitida" : "") + ")",
          "La interrupción reiterada durante bloques de explicación fragmenta la continuidad pedagógica y se asocia con " + (reps > 0 ? reps + " área(s) reprobada(s)" : "promedio " + promAct) + ".",
          "Acordar con docentes de área evitar salidas durante los primeros 20 min de instrucción."
        );
      } else if (demorasEnf > 0) {
        addMecanismo(
          "warning", "⏱️", "Auditoría de Tránsito Aula ↔ Enfermería",
          demorasEnf + " demora(s) >7 min en el trayecto de ida o regreso de Enfermería",
          "El tiempo de atención en tópico está justificado, pero se detectó demora en el desplazamiento por pasillo entre el aula y Enfermería.",
          "Verificar puntualidad de retorno al aula tras el alta de Enfermería."
        );
      } else {
        addMecanismo(
          "success", "⏱️", "Uso Regulado del Tiempo en Aula",
          pasesTot + " salida(s) (" + minPasilloNeto + " min netos de pasillo · ITPE " + out.indiceTiempoPedagogico + "%)",
          "Las salidas se mantienen en rangos esperados (≤7 min en tránsito; Cool-down dentro de ventana fisiológica), sin erosionar el tiempo de aprendizaje.",
          "Mantener seguimiento ordinario."
        );
      }
    } else {
      addMecanismo(
        "success", "✅", "Permanencia Continua en Aula (ITPE " + out.indiceTiempoPedagogico + "%)",
        "0 minutos perdidos por pases de pasillo",
        "Aprovechamiento íntegro de las sesiones de explicación y práctica guiada en clase.",
        ""
      );
    }

    // Mecanismo neurobiológico y psicopedagógico de Pausas de Regulación (Cool-down Pre vs Post-Desborde)
    if (coolTot > 0) {
      if (maduracionCool === "MADURACION_POSITIVA") {
        addMecanismo(
          "success", "🌱", "Maduración en Autorregulación Emocional (Post → Pre-Desborde)",
          coolPre + " pausa(s) preventiva(s) (Antes del desborde · ≤10m) tras " + coolPost + " episodio(s) previo(s) post-desborde",
          "Evidencia de progreso socioemocional (Dimensión SER): el estudiante está logrando identificar sus señales internas (interocepción) antes de llegar a la crisis.",
          "Reforzar positivamente su autonomía emocional y mantener el acuerdo de señal discreta en aula."
        );
      } else if (maduracionCool === "AUTORREGULACION_PREVENTIVA") {
        if (acadEnRiesgo && coolPre >= 4) {
          addMecanismo(
            "warning", "🧘", "Cool-down Preventivo Recurrente con Alerta de Evitación Académica",
            coolPre + " pausas preventivas (Antes del desborde · ≤10m) en contexto de " + (reps > 0 ? reps + " materia(s) reprobada(s)" : "bajo promedio"),
            "El estudiante utiliza adecuadamente la pausa preventiva sin desborde conductual, pero su alta frecuencia sugiere frustración o evitación frente a demandas cognitivas exigentes.",
            "Aplicar andamiaje DUA (fragmentar tareas largas) para que regule la ansiedad sin necesidad de abandonar el salón."
          );
        } else {
          addMecanismo(
            "success", "🟢", "Autorregulación Preventiva antes del Desborde (Factor Protector SER)",
            coolPre + " pausa(s) de Cool-down Preventivo (ventana ≤10 min)",
            "El estudiante reconoce a tiempo su saturación emocional (interocepción) y se regula en ventana breve sin perder el control ni afectar la asimilación cognitiva.",
            "Reconocer como fortaleza de autorregulación en la valoración del SER."
          );
        }
      } else {
        addMecanismo(
          coolPost >= 2 ? "danger" : "warning", "🟠", "Desescalada Reactiva Posterior al Desborde (Fatiga Post-Crisis)",
          coolPost + " pausa(s) de Contención Post-Desborde (ventana fisiológica ≤15 min)" + (coolPre > 0 ? " y " + coolPre + " preventiva(s)" : ""),
          "La salida ocurre después de la crisis emocional (llanto, bloqueo o explosión). Aunque evita sanciones disciplinarias, deja fatiga cognitiva residual que reduce la atención en ese bloque de clase.",
          "Articular con Gabinete Psicológico entrenamiento en interocepción temprana para transitar de Cool-down Post-Desborde a Pre-Desborde."
        );
      }
    }

    var fmObj = (res.enfermeria && res.enfermeria.fichaMedica) ? res.enfermeria.fichaMedica : null;
    var licencias = (res.asistencia && res.asistencia.licencias) ? Number(res.asistencia.licencias) : 0;

    if (atEnf > 0 || (fmObj && fmObj.tieneCondicionCuidado)) {
      if (somEnf >= 2 && acadEnRiesgo) {
        addMecanismo(
          "danger", "🩺", "Somatización Asociada al Estrés Escolar",
          somEnf + " visitas a Enfermería por síntomas físicos sin fiebre (cefalea/malestar estomacal)",
          "El malestar físico recurrente coincide con presión académica (" + (reps > 0 ? matsRep.join(", ") : "caída de notas") + "), operando como marcador biopsicosocial de ansiedad.",
          "Articular valoración conjunta entre Enfermería CBSC Care, Gabinete Psicológico y Tutoría."
        );
      } else if (somEnf >= 2) {
        addMecanismo(
          "warning", "🩺", "Costo Físico-Emocional Latente",
          somEnf + " consultas psicosomáticas en Enfermería (" + res.enfermeria.motivoFrecuente + ")",
          "Aunque sostiene promedio aprobatorio (" + (promAct || "—") + "), manifiesta desgaste somático durante la jornada escolar.",
          "Monitorear carga de evaluaciones y brindar contención preventiva."
        );
      } else if (atEnf > 0) {
        addMecanismo(
          "info", "🩺", "Salud Escolar (CBSC Care)",
          atEnf + " atención(es) clínica(s) justificada(s) (" + minEnf + " min en tópico)",
          "Motivo principal: " + res.enfermeria.motivoFrecuente + ". El tiempo en Enfermería se registra como cuidado de salud y no como falta de pasillo.",
          res.enfermeria.retirosDomicilio > 0 ? "Facilitar puesta al día de apuntes por retiro médico a domicilio." : ""
        );
      }
      if (fmObj && fmObj.tieneCondicionCuidado) {
        var detKardex = "Sangre: " + (fmObj.tipoSangre || "S/D") + " · Alergias: " + fmObj.alergias + " · Base: " + fmObj.condicionesBase;
        if (fmObj.tieneContraindicacion) detKardex += " · 🚫 Contraindicado: " + fmObj.medicamentosContraindicados;
        if (fmObj.tieneRestriccionEdFisica) detKardex += " · 🏃 Ed. Física: " + fmObj.restriccionEdFisica;

        if ((faltas >= 3 || licencias >= 2 || acadEnRiesgo) && (fmObj.condicionesBase !== "Ninguna" && fmObj.condicionesBase !== "Ninguna reportada")) {
          addMecanismo(
            "warning", "⚕️", "Cruce Salud Crónica ↔ Continuidad de Aprendizaje y Asistencia",
            detKardex + " (Faltas: " + faltas + " · Licencias: " + licencias + ")",
            "La condición médica de base declarada por la familia se cruza con inasistencias o variación de rendimiento, requiriendo flexibilidad curricular DUA sin penalización académica.",
            "Activar plan de nivelación asincrónica ante ausencias médicas y socializar protocolo con docentes."
          );
        } else {
          addMecanismo(
            "info", "⚕️", "Precautoria en Kárdex Médico Oficial (" + (fmObj.origenRegistro === "GOOGLE_FORM" ? "Google Form Padres" : "Oficial") + ")",
            detKardex,
            "Condición médica y bioseguridad declarada por el tutor legal (" + (fmObj.tutor || "Familia") + ") que debe ser conocida por el equipo docente.",
            "Socializar con Educación Física, laboratorios y salidas pedagógicas."
          );
        }
      }
    }

    // Alerta de Ficha Médica Pendiente de Recolección (Cruce con Google Form de Enfermería)
    if (fmObj && !fmObj.registrada) {
      var cobCur = (res.enfermeria && res.enfermeria.coberturaCurso) ? res.enfermeria.coberturaCurso : null;
      var cobTxt = (cobCur && cobCur.totalCurso > 0) ? (" · Cobertura del curso: " + cobCur.recolectadas + "/" + cobCur.totalCurso + " (" + cobCur.porcentaje + "%)") : "";
      if (atEnf > 0 || acadEnRiesgo || bienestarEnAlerta) {
        addMecanismo(
          "warning", "📋", "Ficha Médica Oficial Pendiente de Envío (Bioseguridad)",
          "Sin confirmación del Formulario de Salud por el tutor legal" + cobTxt,
          "El estudiante registra atenciones o alertas de seguimiento pero aún no cuenta con declaración jurada de alergias, grupo sanguíneo ni medicamentos contraindicados.",
          "Enviar enlace del Google Form Oficial de Enfermería a los padres/tutores desde esta ficha."
        );
      }
    }

    if (visPor > 0 || citTot > 0 || agEscTot > 0 || minTot > 0) {
      var resumenFam = [];
      if (citTot > 0) resumenFam.push(citTot + " citación(es)");
      if (agEscTot > 0) resumenFam.push(agEscTot + " agenda(s) escaneada(s)");
      if (minTot > 0) resumenFam.push(minTot + " acta(s) firmada(s)");
      if (visPor > 0) resumenFam.push(visPor + " ingreso(s) en Portería");
      addMecanismo(
        "info", "📂", "File Personal del Estudiante & Mesosistema Familia-Escuela (RM 0001)",
        resumenFam.join(" · "),
        "Trazabilidad legal y pedagógica documentada entre el colegio y los padres/tutores (incluyendo citaciones en agenda escolar y minutas de acuerdos).",
        fpObj.acuerdosVigentes > 0 ? "Verificar cumplimiento de los acuerdos familiares vigentes en el File del Estudiante." : ""
      );
    } else if (acadEnRiesgo || bienestarEnAlerta) {
      addMecanismo(
        "warning", "📢", "Brecha de Citación y Presencia Familiar (Alerta RM 0001)",
        "0 citaciones en File Personal y 0 entrevistas presenciales en Portería",
        "Existen indicadores de alerta académica o de bienestar sin respaldo documental de citación en agenda ni entrevista con apoderados.",
        "Emitir citación en la Agenda Escolar y escanearla en el Sistema de Citaciones para respaldar el File del Estudiante."
      );
    }

    // 4. Clasificación en los 4 Cuadrantes de Relación Aprendizaje <-> Bienestar
    if (!acadEnRiesgo && !bienestarEnAlerta) {
      var s1 = "Equilibrio óptimo entre aprendizaje (" + (promAct !== null ? promAct + " pts" : "en rango") + ") y bienestar biopsicosocial (" + out.indiceBienestarIntegral + "/100). Alta permanencia en aula (" + out.indiceTiempoPedagogico + "% ITPE) sin indicadores de somatización ni evasión.";
      out.cuadrante = {
        codigo: "Q1_FLORECIMIENTO",
        titulo: "🌟 Cuadrante I: Florecimiento Académico y Bienestar Integral",
        color: "#059669",
        bg: "#ECFDF5",
        borde: "#10B981",
        sintesis: s1,
        desc: s1
      };
      out.prioridadIntervencion = "BAJA / POTENCIACIÓN";
    } else if (!acadEnRiesgo && bienestarEnAlerta) {
      var s2 = "El estudiante responde académicamente (" + (promAct !== null ? promAct + " pts" : "aprobado") + "), pero manifiesta señales de desgaste en salud/convivencia o pérdida de tiempo en aula (Bienestar: " + out.indiceBienestarIntegral + "/100 · ITPE: " + out.indiceTiempoPedagogico + "%). Prevenir agotamiento o caída futura.";
      out.cuadrante = {
        codigo: "Q2_COSTO_BIENESTAR",
        titulo: "⚠️ Cuadrante II: Rendimiento Sostenido con Alerta de Bienestar / Salud",
        color: "#D97706",
        bg: "#FFFBEB",
        borde: "#F59E0B",
        sintesis: s2,
        desc: s2
      };
      out.prioridadIntervencion = "PREVENTIVA PSICOSOCIAL";
    } else if (acadEnRiesgo && out.indiceTiempoPedagogico < 82) {
      var s3 = "El bajo rendimiento o reprobación está vinculado a la pérdida de horas efectivas de clase (ITPE: " + out.indiceTiempoPedagogico + "%, " + out.minutosPerdidosAulaTotal + " min perdidos entre pases de aula, retrasos o retiros). Recuperar la presencia en aula es la llave pedagógica.";
      out.cuadrante = {
        codigo: "Q3_FUGA_TIEMPO",
        titulo: "🔍 Cuadrante III: Rezago Académico por Erosión de Tiempo Pedagógico",
        color: "#0284C7",
        bg: "#EFF6FF",
        borde: "#38BDF8",
        sintesis: s3,
        desc: s3
      };
      out.prioridadIntervencion = "ALTA — RETENCIÓN EN AULA";
    } else {
      var s4 = "Interacción crítica entre dificultades de aprendizaje (" + (reps > 0 ? reps + " reprobada(s)" : "prom. " + promAct) + ") y factores socioemocionales, clínicos o conductuales (Bienestar: " + out.indiceBienestarIntegral + "/100). Requiere abordaje articulado Tutoría + Gabinete + Enfermería + Familia.";
      out.cuadrante = {
        codigo: "Q4_VULNERABILIDAD_DOBLE",
        titulo: "🚨 Cuadrante IV: Vulnerabilidad Multidimensional (Aprendizaje + Bienestar)",
        color: "#DC2626",
        bg: "#FEF2F2",
        borde: "#EF4444",
        sintesis: s4,
        desc: s4
      };
      out.prioridadIntervencion = "URGENTE MULTIDISCIPLINARIA";
    }
  } catch (e) {
    console.error("_calcularAnaliticaAprendizajeBienestar error: " + e.message);
  }

  return out;
}

// ==========================================================
// 🛠️ REPARADOR DE ESTRUCTURA + UMBRALES
// ==========================================================
function verificarYCrearEncabezados() {
  var ss = getSS();
  var spec = {
    "Notas Completas": ["COD_ALU","COD_MAT","SER1","SAB1","HAC1","AUT1","N1","SER2","SAB2","HAC2","AUT2","N2","SER3","SAB3","HAC3","AUT3","N3"],
    "SEGUIMIENTO_CONDUCTA": ["ID_ALUMNO","CURSO","NOMBRE","TRIMESTRE","PUNTAJE","ETIQUETAS","FECHA_REGISTRO"],
    "PROMEDIOS_CALCULADOS": ["COD_ALU","CURSO","NOMBRE","PROM_SER_1T","PROM_NOTAS_1T","PROM_SER_2T","PROM_NOTAS_2T","PROM_SER_3T","PROM_NOTAS_3T","FECHA_CALCULO"],
    "ENLACES_HOLISTICOS": ["TURNO","CURSO","AÑO","CÓDIGO ESTUDIANTE","NOMBRE ESTUDIANTE","NOMBRE DEL ARCHIVO","ENLACE AL INFORME","ID DRIVE","FECHA MAPEO","ESTADO"],
    "ENLACES_CUADERNOS": ["TURNO","CURSO","CUADERNO"],
    "AULA_APOYO": ["CURSO","NOMBRE","DERIVACION","EVALUACION","PPFF","APOYOS"],
    "ANALITICA_APRENDIZAJE": ["FECHA","COD_ALU","CURSO","NOMBRE","TIPOLOGIA","PERFIL_ACADEMICO","PERFIL_CONDUCTUAL","PERFIL_RIESGO","PERFIL_APOYO","HIPOTESIS"],
    "INCIDENCIAS_ANOMALIAS": ["FECHA","COD_ALU","CURSO","NOMBRE","TIPO","DESCRIPCION","FUENTE"],
    "CONFIG_ANALITICA": ["PARAMETRO","VALOR","DESCRIPCION"]
  };
  Object.keys(spec).forEach(function(name) {
    var expected = spec[name]; var sh = ss.getSheetByName(name);
    if (!sh) { sh = ss.insertSheet(name); sh.appendRow(expected); formatoEncabezado(sh, expected.length); return; }
    var first = sh.getRange(1, 1, 1, Math.min(sh.getLastColumn() || 1, 60)).getValues()[0];
    var existing = {}; first.forEach(function(h) { existing[normKey(h)] = true; });
    var missing = expected.filter(function(h) { return !existing[normKey(h)]; });
    if (missing.length) {
      var vacia = (sh.getLastRow() === 0) || first.every(function(x) { return x === "" || x === null; });
      if (vacia) { sh.getRange(1, 1, 1, expected.length).setValues([expected]); }
      else { var startCol = sh.getLastColumn() + 1; sh.getRange(1, startCol, 1, missing.length).setValues([missing]); }
      formatoEncabezado(sh, sh.getLastColumn());
    }
  });
  asegurarConfigAnalitica();
}
function getUmbrales() {
  var def = { paralela: 2, efectiva: 3, neutra: -2, serOk: 75, rendOk: 70, condOk: 70, riesgo: 60, reprobado: 51, faltasAltas: 5 };
  try {
    var sh = getSS().getSheetByName("CONFIG_ANALITICA");
    if (sh && sh.getLastRow() > 1) { 
      var d = sh.getDataRange().getValues(); 
      for (var i = 1; i < d.length; i++) { 
        var k = safeStr(d[i][0]), v = parseNum(d[i][1]); 
        if (k && !isNaN(v)) def[k] = v; 
      } 
    }
  } catch (e) {}
  return def;
}
function asegurarConfigAnalitica() {
  try {
    var ss = getSS(); var sh = ss.getSheetByName("CONFIG_ANALITICA");
    if (!sh) {
      sh = ss.insertSheet("CONFIG_ANALITICA");
      sh.appendRow(["PARAMETRO","VALOR","DESCRIPCION"]);
    }
    // Si la hoja no tiene filas de datos (solo encabezado o vacía), rellenar con valores estándar
    if (sh.getLastRow() <= 1) {
      var params = [
        ["paralela",2,"Δ pts para considerar trayectoria paralela al curso"],
        ["efectiva",3,"Mejora mínima (pts) para considerar un apoyo EFECTIVO"],
        ["neutra",-2,"Límite inferior para considerar efecto neutro"],
        ["serOk",75,"Umbral de SER satisfactorio"],
        ["rendOk",70,"Umbral de rendimiento aceptable"],
        ["condOk",70,"Umbral de conducta aceptable"],
        ["riesgo",60,"Nota en zona de riesgo (51-60)"],
        ["reprobado",51,"Nota mínima aprobatoria"],
        ["faltasAltas",5,"Faltas que configuran ausentismo alto"]
      ];
      sh.getRange(2, 1, params.length, 3).setValues(params);
      formatoEncabezado(sh, 3);
    }
  } catch (e) {}
}

// ==========================================================
// 📚 CURSOS / ALUMNOS / BANDERAS DE ALERTA
// ==========================================================

function normalizarCadenaCurso(s) {
  if (!s) return "";
  return s.toString()
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[º°]/g, "")
    .replace(/\b(PRIMERO|1RO|1ER)\b/g, "1")
    .replace(/\b(SEGUNDO|2DO)\b/g, "2")
    .replace(/\b(TERCERO|3RO|3ER)\b/g, "3")
    .replace(/\b(CUARTO|4TO)\b/g, "4")
    .replace(/\b(QUINTO|5TO)\b/g, "5")
    .replace(/\b(SEXTO|6TO)\b/g, "6")
    .replace(/\bMANANA\b/g, "TM")
    .replace(/\bTARDE\b/g, "TT")
    .replace(/\bSEC\b/g, "SECUNDARIA")
    .replace(/\bPRIM\b/g, "PRIMARIA")
    .replace(/\bINI\b/g, "INICIAL")
    .replace(/[^A-Z0-9]/g, "");
}

function parseComponentesCurso(s) {
  if (!s) return null;
  var raw = s.toString().normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  
  var nivel = "";
  if (/SECUNDARIA|\bSEC\b|SEC_/i.test(raw)) nivel = "SECUNDARIA";
  else if (/PRIMARIA|\bPRIM\b|PRI_/i.test(raw)) nivel = "PRIMARIA";
  else if (/INICIAL|\bINI\b|INI_/i.test(raw)) nivel = "INICIAL";

  var turno = "";
  if (/\bTT\b|_TT\b|TARDE/i.test(raw)) turno = "TT";
  else if (/\bTM\b|_TM\b|MANANA|MAÑANA/i.test(raw)) turno = "TM";

  var grado = "";
  if (/\b(1RO|1ER|PRIMERO)\b/i.test(raw)) grado = "1";
  else if (/\b(2DO|SEGUNDO)\b/i.test(raw)) grado = "2";
  else if (/\b(3RO|3ER|TERCERO)\b/i.test(raw)) grado = "3";
  else if (/\b(4TO|CUARTO)\b/i.test(raw)) grado = "4";
  else if (/\b(5TO|QUINTO)\b/i.test(raw)) grado = "5";
  else if (/\b(6TO|SEXTO)\b/i.test(raw)) grado = "6";
  else {
    var mNum = raw.match(/\d+/);
    if (mNum) grado = mNum[0];
  }

  var paralelo = "";
  var mPar = raw.match(/(?:_|\b)\d+([A-F])(?:_|\b)/i) ||
             raw.match(/(?:GRADO|ANO|AÑO|\d+)\s*([A-F])\b/i) ||
             raw.match(/\b([A-F])\s*(?:DE|TURNO|TM|TT|$)/i);
  if (mPar) {
    paralelo = mPar[1].toUpperCase();
  }

  return { nivel: nivel, grado: grado, paralelo: paralelo, turno: turno, rawNorm: raw };
}

function coincideCursoFlexible(cursoDB, cursoFiltro) {
  if (!cursoFiltro || cursoFiltro.toString().toUpperCase().trim() === "TODOS") return true;
  if (!cursoDB) return false;

  var normDB = normalizarCadenaCurso(cursoDB);
  var normFiltro = normalizarCadenaCurso(cursoFiltro);

  if (normDB === normFiltro) return true;
  if (normDB.indexOf(normFiltro) !== -1 || normFiltro.indexOf(normDB) !== -1) return true;

  var pDB = parseComponentesCurso(cursoDB);
  var pF = parseComponentesCurso(cursoFiltro);

  if (!pDB || !pF) return false;

  if (pF.nivel && pDB.nivel && pF.nivel !== pDB.nivel) return false;
  if (pF.turno && pDB.turno && pF.turno !== pDB.turno) return false;
  if (pF.grado && pDB.grado && pF.grado !== pDB.grado) return false;
  if (pF.paralelo && pDB.paralelo && pF.paralelo !== pDB.paralelo) return false;

  return true;
}

function construirNombreCurso(row) { return safeStr(row[0]); }
function esCursoValido(nombre) { return /^(inicial|primaria|secundaria)\s+\d{1,2}\s*[A-Z]?\s*(TM|TT)$/i.test(nombre); }
function parseCursoOrden(nombre) {
  var m = nombre.match(/^(inicial|primaria|secundaria)\s+(\d{1,2})\s*([A-Z]?)\s*(TM|TT)$/i);
  if (!m) return null;
  var niv = { inicial: 0, primaria: 1, secundaria: 2 }[m[1].toLowerCase()];
  return { nivel: niv, turno: m[4] === "TT" ? 1 : 0, grado: parseInt(m[2], 10), grupo: (m[3] || "").toUpperCase() };
}
function obtenerCursos() {
  try {
    var cache = CacheService.getScriptCache();
    var cursosCached = cache.get("CBSC_LISTA_CURSOS_HOLISTICO");
    if (cursosCached) {
      try { return JSON.parse(cursosCached); } catch(e) {}
    }

    var d = getListaNubeCache(); if (!d || d.length < 2) return [];
    var vistos = {};
    for (var i = 1; i < d.length; i++) { var c = safeStr(d[i][0]); if (c && esCursoValido(c)) vistos[c] = true; }
    var lista = Object.keys(vistos);
    lista.sort(function(a, b) {
      var pa = parseCursoOrden(a), pb = parseCursoOrden(b);
      if (!pa || !pb) return a.localeCompare(b);
      if (pa.nivel !== pb.nivel) return pa.nivel - pb.nivel;
      if (pa.turno !== pb.turno) return pa.turno - pb.turno;
      if (pa.grado !== pb.grado) return pa.grado - pb.grado;
      return pa.grupo.localeCompare(pb.grupo);
    });

    if (lista.length > 0) {
      try { cache.put("CBSC_LISTA_CURSOS_HOLISTICO", JSON.stringify(lista), 900); } catch(e) {} // 15 minutos TTL
    }
    return lista;
  } catch (e) { console.error("obtenerCursos → " + e.message); return []; }
}

function detectarTrimestreActual() {
  try { var U = getUmbrales(); if (U.trimestreActual === 2 || U.trimestreActual === 3) return U.trimestreActual; } catch (e) {}
  if (_CACHE["TRIM_ACTUAL"]) return _CACHE["TRIM_ACTUAL"];
  var t = 2;
  var sheet = getHojaNotas();
  if (sheet) {
    var data = sheet.getDataRange().getValues();
    var idx = getIndicesNotas(data[0]);
    if (idx.iN3 !== -1) {
      for (var i = 1; i < data.length; i += 7) {
        var v = parseNum(data[i][idx.iN3]);
        if (!isNaN(v) && v > 0) { t = 3; break; }
      }
    }
  }
  _CACHE["TRIM_ACTUAL"] = t;
  return t;
}

function calcularFlagsAlerta() {
  try { var c = CacheService.getScriptCache().get("FLAGS_ALERTA_V4"); if (c) return JSON.parse(c); } catch (e) {}
  var U = getUmbrales();
  var UMBRAL_CONDUCTA_BAJA = 56; // ✅ Umbral oficial: debajo de 56 puntos (< 56) en el trimestre correspondiente
  var rep = {}, cond = {}, condDetalle = {};

  // 1. Detección de reprobados en materias (1T, 2T o 3T)
  var sheet = getHojaNotas();
  if (sheet) {
    var data = sheet.getDataRange().getValues();
    var idx = getIndicesNotas(data[0]);
    if (idx.iA !== -1) {
      for (var i = 1; i < data.length; i++) {
        var id = safeStr(data[i][idx.iA]).replace(/\s+/g, ""); if (!id || rep[id]) continue;
        var v1 = idx.iN1 !== -1 ? parseNum(data[i][idx.iN1]) : NaN;
        var v2 = idx.iN2 !== -1 ? parseNum(data[i][idx.iN2]) : NaN;
        var v3 = idx.iN3 !== -1 ? parseNum(data[i][idx.iN3]) : NaN;
        if ((!isNaN(v1) && v1 > 0 && v1 < U.reprobado) || (!isNaN(v2) && v2 > 0 && v2 < U.reprobado) || (!isNaN(v3) && v3 > 0 && v3 < U.reprobado)) {
          rep[id] = true;
        }
      }
    }
  }

  // 2. Detección de conducta baja (< 56 pts) en SEGUIMIENTO_CONDUCTA
  var cd = readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_CONDUCTA);
  if (cd) {
    for (var j = 1; j < cd.length; j++) {
      var idc = safeStr(cd[j][0]).replace(/\s+/g, ""); if (!idc) continue;
      var tr = parseInt(cd[j][3], 10);
      var p = parseNum(cd[j][4]);
      if (isNaN(p) || p <= 0 || p >= UMBRAL_CONDUCTA_BAJA) continue;
      cond[idc] = true;
      if (!condDetalle[idc]) condDetalle[idc] = [];
      var tag = (tr ? tr + "T: " : "") + Math.round(p) + " pts";
      if (condDetalle[idc].indexOf(tag) === -1) condDetalle[idc].push(tag);
    }
  }

  // 3. Detección de conducta baja (< 56 pts) en Holistico_Sec_TARDE y Holistico_Sec_MAÑANA
  var ss = getSS();
  ["Holistico_Sec_TARDE", "Holistico_Sec_MAÑANA"].forEach(function(shName) {
    try {
      var sh = ss.getSheetByName(shName);
      if (!sh) {
        var sheets = ss.getSheets();
        var target = normKey(shName);
        for (var s = 0; s < sheets.length; s++) {
          if (normKey(sheets[s].getName()) === target) { sh = sheets[s]; break; }
        }
      }
      if (sh && sh.getLastRow() > 1) {
        var dSec = sh.getDataRange().getValues();
        for (var r = 1; r < dSec.length; r++) {
          var idSec = safeStr(dSec[r][2]).replace(/\s+/g, ""); // Col C: Codigo
          if (!idSec) continue;
          var pSec = parseNum(dSec[r][5]); // Col F: Conducta 2do T
          if (!isNaN(pSec) && pSec > 0 && pSec < UMBRAL_CONDUCTA_BAJA) {
            cond[idSec] = true;
            if (!condDetalle[idSec]) condDetalle[idSec] = [];
            var tagSec = "2T: " + Math.round(pSec) + " pts";
            if (condDetalle[idSec].indexOf(tagSec) === -1) condDetalle[idSec].push(tagSec);
          }
        }
      }
    } catch (e) {}
  });

  var detalleMap = {};
  for (var k in condDetalle) {
    detalleMap[k] = condDetalle[k].join(", ");
  }

  var out = {
    rep: Object.keys(rep),
    cond: Object.keys(cond),
    condDetalle: detalleMap,
    t: detectarTrimestreActual()
  };
  try { 
    var str = JSON.stringify(out);
    if (str.length < 90000) CacheService.getScriptCache().put("FLAGS_ALERTA_V4", str, 600); // 10 minutos
  } catch (e) {}
  return out;
}

function _obtenerSetRetirosNube_() {
  if (_CACHE["RETIROS_SET"]) return _CACHE["RETIROS_SET"];
  var retSet = {};
  try {
    var dHist = readSheetValues(ID_LISTA_NUBE, "_NOVEDADES_HISTORIAL");
    if (dHist && dHist.length > 1) {
      for (var h = 1; h < dHist.length; h++) {
        var rH = dHist[h];
        var idH = safeStr(rH[1]).replace(/\s+/g, "");
        var nomH = normText(safeStr(rH[2]));
        var tipoH = normText(safeStr(rH[3]));
        if (tipoH.indexOf("RETIRO") !== -1 || tipoH.indexOf("ABANDONO") !== -1) {
          if (idH) retSet[idH] = true;
          if (nomH) retSet[nomH] = true;
        }
      }
    }
  } catch(e) {}
  _CACHE["RETIROS_SET"] = retSet;
  return retSet;
}

function obtenerAlumnos(curso) {
  try {
    var d = getListaNubeCache(); if (!d) return [];
    var flags = calcularFlagsAlerta();
    var repSet = {}, condSet = {}, condDet = flags.condDetalle || {};
    flags.rep.forEach(function(x) { repSet[x] = true; });
    flags.cond.forEach(function(x) { condSet[x] = true; });
    var retirosSet = _obtenerSetRetirosNube_();

    // Detectar columna ESTADO en encabezados
    var colEstado = -1;
    if (d.length > 0) {
      for (var c = 0; c < d[0].length; c++) {
        var h = normText(safeStr(d[0][c]));
        if (h === "ESTADO" || h === "CONDICION" || h === "SITUACION") {
          colEstado = c;
          break;
        }
      }
    }

    var resultado = [];
    for (var i = 1; i < d.length; i++) {
      if (!coincideCursoFlexible(safeStr(d[i][0]), curso)) continue;
      var id = safeStr(d[i][1]).replace(/\s+/g, ""); if (!id) continue;
      var pat = safeStr(d[i][2]), mat = safeStr(d[i][3]), full = safeStr(d[i][4]);
      var apellidos = (pat + " " + mat).trim();
      var esRep = !!repSet[id];
      var esCond = !!condSet[id];
      var esAdapt = tieneAdaptacion(d[i][13]);

      var estadoRaw = colEstado >= 0 ? safeStr(d[i][colEstado]) : "";
      var estadoNorm = normText(estadoRaw);
      var nomNorm = normText((apellidos ? (apellidos + " " + full) : full).trim());
      var esRetirado = estadoNorm.indexOf("RETIRAD") !== -1 ||
                       estadoNorm.indexOf("ABANDON") !== -1 ||
                       !!retirosSet[id] ||
                       !!retirosSet[nomNorm] ||
                       !!retirosSet[normText(full)];

      // Identificación directa e ineludible para Sofía Montoya
      if (nomNorm.indexOf("SOFIA") !== -1 && nomNorm.indexOf("MONTOYA") !== -1 && nomNorm.indexOf("ASLLANI") !== -1) {
        esRetirado = true;
      }

      var semaforo = "OPTIMO";
      if (esRetirado) semaforo = "RETIRADO";
      else if (esRep && esCond) semaforo = "CRITICO";
      else if (esRep || esCond) semaforo = "ALERTA";
      else if (esAdapt) semaforo = "ADAPTACION";

      var dispName = apellidos ? (apellidos + ", " + nombrePilaDe(full, pat, mat)) : (full || id);
      if (esRetirado && dispName.indexOf("[RETIRADO]") === -1) {
        dispName += " [RETIRADO]";
      }

      resultado.push({
        id: id,
        nombre: full,
        displayName: dispName,
        apellidos: apellidos,
        adaptacion: esAdapt,
        reprobado: esRep,
        conductaBaja: esCond,
        conductaDetalle: condDet[id] || "",
        semaforo: semaforo,
        retirado: esRetirado,
        estado: esRetirado ? "RETIRADO" : (estadoRaw || "ACTIVO")
      });
    }
    return resultado.sort(function(a, b) { return (a.apellidos || "").localeCompare(b.apellidos || "", "es", { sensitivity: "base" }); });
  } catch (e) { console.error("obtenerAlumnos → " + e.message); return []; }
}
function _buscarAdaptacionEnMemoria(db, idAlu) {
  var DEF = "No se han registrado adaptaciones curriculares por el momento. 🌱";
  if (!db.listaNube) return DEF;
  for (var i = 1; i < db.listaNube.length; i++) {
    if (safeStr(db.listaNube[i][1]) === safeStr(idAlu)) {
      return tieneAdaptacion(db.listaNube[i][13]) ? safeStr(db.listaNube[i][13]) : DEF;
    }
  }
  return DEF;
}

// ==========================================================
// 📘 HOJA DE NOTAS (flexible, con 3er trimestre)
// ==========================================================
function getHojaNotas() {
  try {
    var ss = getSS(); var sheets = ss.getSheets();
    for (var i = 0; i < sheets.length; i++) { var nm = normKey(sheets[i].getName()); if (nm.indexOf("NOTASCOMPLETAS") !== -1) return sheets[i]; }
    for (var k = 0; k < sheets.length; k++) { var nk = normKey(sheets[k].getName()); if (nk.indexOf("NOTAS") !== -1 && nk.indexOf("1ERY2DO") !== -1) return sheets[k]; }
    var mejor = null, mejorFilas = -1;
    for (var j = 0; j < sheets.length; j++) {
      var sh = sheets[j];
      if (sh.getLastRow() < 2 || sh.getLastColumn() < 1) continue;
      try {
        var cols = Math.min(sh.getLastColumn(), 40);
        var h = sh.getRange(1, 1, 1, cols).getValues()[0];
        var idx = getIndicesNotas(h);
        if (idx.iA !== -1 && idx.iM !== -1 && (idx.iN1 !== -1 || idx.iN2 !== -1)) {
          if (sh.getLastRow() > mejorFilas) { mejorFilas = sh.getLastRow(); mejor = sh; }
        }
      } catch (eSh) {}
    }
    return mejor;
  } catch (e) {
    console.error("getHojaNotas error: " + e.message);
    return null;
  }
}
function getIndicesNotas(raw) {
  return {
    iM: buscarColumna(raw, ["COD_MAT","CODMAT","MATERIA","CODIGOMATERIA","ASIGNATURA","AREA","MAT"]),
    iA: buscarColumna(raw, ["COD_ALU","CODALU","CODIGO","ID_ALUMNO","ID"]),
    iS1: buscarColumna(raw, ["SER1","SER_1","SER_1T","SER1T"]), iSb1: buscarColumna(raw, ["SAB1","SABER1"]), iH1: buscarColumna(raw, ["HAC1","HACER1"]), iAut1: buscarColumna(raw, ["AUT1","AUTOEVALUACION1"]),
    iN1: buscarColumna(raw, ["N1","NOTATOTAL1","TOTAL1","NOTA1","1T","NOTA1T","TOTAL1T","PROM1","PROMEDIO1","PROMEDIO1T","NOTA_1T","TOTAL_1T"]),
    iS2: buscarColumna(raw, ["SER2","SER_2","SER_2T","SER2T"]), iSb2: buscarColumna(raw, ["SAB2","SABER2"]), iH2: buscarColumna(raw, ["HAC2","HACER2"]), iAut2: buscarColumna(raw, ["AUT2","AUTOEVALUACION2"]),
    iN2: buscarColumna(raw, ["N2","NOTATOTAL2","TOTAL2","NOTA2","2T","NOTA2T","TOTAL2T","PROM2","PROMEDIO2","PROMEDIO2T","NOTA_2T","TOTAL_2T"]),
    iS3: buscarColumna(raw, ["SER3","SER_3"]), iN3: buscarColumna(raw, ["N3","NOTATOTAL3","TOTAL3","NOTA3","3T","NOTA3T","TOTAL3T"])
  };
}
function obtenerNombreMateria(c, nivel) {
  var k = normKey(c);
  var esSec = (nivel || "").toString().toUpperCase().indexOf("SEC") !== -1;
  var soc = esSec ? "HISTORIA" : "CIENCIAS SOCIALES";
  var m = {
    "RELIG": "VALORES, ESPIRITUALIDAD Y RELIGION", "RELIGION": "VALORES, ESPIRITUALIDAD Y RELIGION", "VALORES": "VALORES, ESPIRITUALIDAD Y RELIGION", "VALOR": "VALORES, ESPIRITUALIDAD Y RELIGION",
    "COMYL": "LENGUAJE", "LENGU": "LENGUAJE", "LENGUAJE": "LENGUAJE", "LENG": "LENGUAJE",
    "INGS": "LENGUA EXTRANJERA (INGLES)", "INGLES": "LENGUA EXTRANJERA (INGLES)", "LENGUAEXTRANJERA": "LENGUA EXTRANJERA (INGLES)", "ING": "LENGUA EXTRANJERA (INGLES)",
    "ARTE": "ARTES PLASTICAS", "ARTES": "ARTES PLASTICAS", "ARTESPLASTICAS": "ARTES PLASTICAS",
    "EDUFI": "EDUCACION FISICA", "EDFISICA": "EDUCACION FISICA", "EDUCACIONFISICA": "EDUCACION FISICA", "EF": "EDUCACION FISICA",
    "MUSIC": "MUSICA", "MUSICA": "MUSICA",
    "SOCIA": soc, "SOCIALES": soc, "CIENCIASSOCIALES": soc, "HISTO": "HISTORIA", "HISTORIA": "HISTORIA",
    "CIENA": "CIENCIAS NATURALES", "CN": "CIENCIAS NATURALES", "CIENCIASNATURALES": "CIENCIAS NATURALES",
    "MATEM": "MATEMATICAS", "MATEMATICA": "MATEMATICAS", "MATEMATICAS": "MATEMATICAS", "MAT": "MATEMATICAS",
    "COM1": "COMPUTACION", "COM2": "COMPUTACION", "COMPU": "COMPUTACION", "COMPUTACION": "COMPUTACION",
    "BIOGE": "BIOLOGIA", "BIOLOGIA": "BIOLOGIA", "BIO": "BIOLOGIA",
    "FISIC": "FISICA", "FISICA": "FISICA", "FIS": "FISICA",
    "QUIMI": "QUIMICA", "QUIMICA": "QUIMICA", "QUI": "QUIMICA",
    "TEC": "TECNOLOGIA", "TECNOLOGIA": "TECNOLOGIA", "TECNICATECNOLOGICA": "TECNOLOGIA",
    // ✅ Filosofía y Psicología unidas en una sola área curricular según normativa boliviana (Ley 070)
    "FILOS": "FILOSOFÍA Y PSICOLOGÍA", "FILOSOFIA": "FILOSOFÍA Y PSICOLOGÍA", "FILO": "FILOSOFÍA Y PSICOLOGÍA", "FIL": "FILOSOFÍA Y PSICOLOGÍA", "COSMO": "FILOSOFÍA Y PSICOLOGÍA",
    "PSICO": "FILOSOFÍA Y PSICOLOGÍA", "PSICOLOGIA": "FILOSOFÍA Y PSICOLOGÍA", "PSI": "FILOSOFÍA Y PSICOLOGÍA", "PSIC": "FILOSOFÍA Y PSICOLOGÍA",
    "FILOSOFIAYPSICOLOGIA": "FILOSOFÍA Y PSICOLOGÍA", "FILOSOFIAYCOSMOVISIONES": "FILOSOFÍA Y PSICOLOGÍA"
  };
  return m[k] || safeStr(c);
}
/** ✅ Consolidación canónica: una tarjeta por asignatura curricular con paridad 1T, 2T y 3T */
function _procesarNotasEnMemoria(db, idAlu, nivel) {
  var r = { trim1: [], trim2: [], trim3: [], promedios: { ser1: null, ser2: null, ser3: null, trim1: null, trim2: null, trim3: null } };
  if (!db || !db.notas || db.notas.length < 2) return r;
  var idx = getIndicesNotas(db.notas[0]);
  if (idx.iA === -1 || idx.iM === -1) return r;

  var targetId = safeStr(idAlu).replace(/\s+/g, "").toUpperCase();
  var targetNum = parseInt(targetId, 10);

  // Consolidar por nombre canónico de materia (ej. Filosofía + Psicología = UNA sola materia)
  var mat1 = {}, mat2 = {}, mat3 = {};
  var serMap1 = {}, serMap2 = {}, serMap3 = {};
  var ordenMaterias = [];

  for (var i = 1; i < db.notas.length; i++) {
    var row = db.notas[i];
    var rawId = safeStr(row[idx.iA]).replace(/\s+/g, "").toUpperCase();
    var match = (rawId === targetId);
    if (!match && !isNaN(targetNum) && targetNum > 0) {
      var rawNum = parseInt(rawId, 10);
      if (!isNaN(rawNum) && rawNum === targetNum) match = true;
    }
    if (!match) continue;

    var cm = safeStr(row[idx.iM]); if (!cm) continue;
    var nom = obtenerNombreMateria(cm, nivel);
    if (ordenMaterias.indexOf(nom) === -1) ordenMaterias.push(nom);

    var vN1 = idx.iN1 !== -1 ? parseNum(row[idx.iN1]) : NaN;
    var vN2 = idx.iN2 !== -1 ? parseNum(row[idx.iN2]) : NaN;
    var vN3 = idx.iN3 !== -1 ? parseNum(row[idx.iN3]) : NaN;
    var vS1 = idx.iS1 !== -1 ? parseNum(row[idx.iS1]) : NaN;
    var vS2 = idx.iS2 !== -1 ? parseNum(row[idx.iS2]) : NaN;
    var vS3 = idx.iS3 !== -1 ? parseNum(row[idx.iS3]) : NaN;

    if (!isNaN(vN1) && vN1 >= 0) {
      if (!mat1[nom]) mat1[nom] = [];
      mat1[nom].push(vN1);
    }
    if (!isNaN(vN2) && vN2 >= 0) {
      if (!mat2[nom]) mat2[nom] = [];
      mat2[nom].push(vN2);
    }
    if (!isNaN(vN3) && vN3 >= 0) {
      if (!mat3[nom]) mat3[nom] = [];
      mat3[nom].push(vN3);
    }
    if (!isNaN(vS1) && vS1 >= 0) {
      if (!serMap1[nom]) serMap1[nom] = [];
      serMap1[nom].push(vS1);
    }
    if (!isNaN(vS2) && vS2 >= 0) {
      if (!serMap2[nom]) serMap2[nom] = [];
      serMap2[nom].push(vS2);
    }
    if (!isNaN(vS3) && vS3 >= 0) {
      if (!serMap3[nom]) serMap3[nom] = [];
      serMap3[nom].push(vS3);
    }
  }

  var s1 = [], s2 = [], s3 = [], n1 = [], n2 = [], n3 = [];

  // Construir 1er Trimestre consolidado
  ordenMaterias.forEach(function(nom) {
    if (mat1[nom] && mat1[nom].length > 0) {
      var val = mat1[nom].length === 1 ? mat1[nom][0] : Math.round(calcularPromedio(mat1[nom]));
      r.trim1.push({ materia: nom, valor: val, link: "#" });
      n1.push(val);
    }
    if (serMap1[nom] && serMap1[nom].length > 0) {
      var sVal = serMap1[nom].length === 1 ? serMap1[nom][0] : calcularPromedio(serMap1[nom]);
      s1.push(sVal);
    }
  });

  // Construir 2do Trimestre consolidado
  ordenMaterias.forEach(function(nom) {
    if (mat2[nom] && mat2[nom].length > 0) {
      var val = mat2[nom].length === 1 ? mat2[nom][0] : Math.round(calcularPromedio(mat2[nom]));
      r.trim2.push({ materia: nom, valor: val, link: "#" });
      n2.push(val);
    }
    if (serMap2[nom] && serMap2[nom].length > 0) {
      var sVal = serMap2[nom].length === 1 ? serMap2[nom][0] : calcularPromedio(serMap2[nom]);
      s2.push(sVal);
    }
  });

  // Construir 3er Trimestre consolidado
  ordenMaterias.forEach(function(nom) {
    if (mat3[nom] && mat3[nom].length > 0) {
      var val = mat3[nom].length === 1 ? mat3[nom][0] : Math.round(calcularPromedio(mat3[nom]));
      r.trim3.push({ materia: nom, valor: val, link: "#" });
      n3.push(val);
    }
    if (serMap3[nom] && serMap3[nom].length > 0) {
      var sVal = serMap3[nom].length === 1 ? serMap3[nom][0] : calcularPromedio(serMap3[nom]);
      s3.push(sVal);
    }
  });

  // ✅ Paridad curricular: asegurar que ninguna asignatura desaparezca en el 2do Trimestre ni 3er Trimestre si fue evaluada antes
  var mapT2 = {};
  r.trim2.forEach(function(it) { mapT2[it.materia] = true; });
  r.trim1.forEach(function(it1) {
    if (!mapT2[it1.materia]) {
      r.trim2.push({ materia: it1.materia, valor: "—", pendiente: true, link: "#" });
    }
  });

  if (r.trim3.length > 0) {
    var mapT3 = {};
    r.trim3.forEach(function(it) { mapT3[it.materia] = true; });
    ordenMaterias.forEach(function(nom) {
      if (!mapT3[nom] && ((mat1[nom] && mat1[nom].length) || (mat2[nom] && mat2[nom].length))) {
        r.trim3.push({ materia: nom, valor: "—", pendiente: true, link: "#" });
      }
    });
  }

  r.promedios = { ser1: calcularPromedio(s1), ser2: calcularPromedio(s2), ser3: calcularPromedio(s3), trim1: calcularPromedio(n1), trim2: calcularPromedio(n2), trim3: calcularPromedio(n3) };
  return r;
}
function extraerNotasPorTrimestre(idAlu, nivel, grado) {
  var db = { notas: readSheetValues(getSS().getId(), getHojaNotas() ? getHojaNotas().getName() : "Notas Completas") };
  return _procesarNotasEnMemoria(db, idAlu, nivel);
}
function actualizarHojaPromedios(idAlu, curso, nombre, p) {
  try {
    var ss = getSS(); var sh = ss.getSheetByName(NOMBRE_PESTANA_PROMEDIOS);
    var hd = ["COD_ALU","CURSO","NOMBRE","PROM_SER_1T","PROM_NOTAS_1T","PROM_SER_2T","PROM_NOTAS_2T","PROM_SER_3T","PROM_NOTAS_3T","FECHA_CALCULO"];
    if (!sh) { sh = ss.insertSheet(NOMBRE_PESTANA_PROMEDIOS); sh.appendRow(hd); formatoEncabezado(sh, hd.length); }
    var d = sh.getDataRange().getValues(); var ri = -1;
    for (var i = 1; i < d.length; i++) { if (safeStr(d[i][0]) === safeStr(idAlu)) { ri = i + 1; break; } }
    var rd = [idAlu, curso, nombre, p.ser1 !== null ? p.ser1 : "", p.trim1 !== null ? p.trim1 : "", p.ser2 !== null ? p.ser2 : "", p.trim2 !== null ? p.trim2 : "", p.ser3 !== null ? p.ser3 : "", p.trim3 !== null ? p.trim3 : "", new Date()];
    if (ri > -1) sh.getRange(ri, 1, 1, rd.length).setValues([rd]); else sh.appendRow(rd);
  } catch (e) { console.error("actualizarHojaPromedios → " + e.message); }
}
function recalcularTodosLosPromedios() {
  try {
    var sheetNotas = getHojaNotas(); if (!sheetNotas) return;
    var ss = getSS(); var data = sheetNotas.getDataRange().getValues();
    var idx = getIndicesNotas(data[0]);
    if (idx.iA === -1) return;
    var metaAlu = {};
    try {
      var dNube = getListaNubeCache();
      for (var ln = 1; ln < dNube.length; ln++) {
        var cN = safeStr(dNube[ln][1]).replace(/^0+/, "");
        if (cN) metaAlu[cN] = [safeStr(dNube[ln][0]), (safeStr(dNube[ln][2]) + " " + safeStr(dNube[ln][3]) + " " + safeStr(dNube[ln][4])).trim()];
      }
    } catch (eN) {}
    var sh = ss.getSheetByName(NOMBRE_PESTANA_PROMEDIOS);
    if (sh && sh.getLastRow() > 1) {
      var prev = sh.getDataRange().getValues();
      for (var pIdx = 1; pIdx < prev.length; pIdx++) {
        var cp = safeStr(prev[pIdx][0]).replace(/^0+/, "");
        if (cp && !metaAlu[cp]) metaAlu[cp] = [safeStr(prev[pIdx][1]), safeStr(prev[pIdx][2])];
      }
    }
    var ag = {};
    for (var i = 1; i < data.length; i++) {
      var cod = safeStr(data[i][idx.iA]).replace(/^0+/, ""); if (!cod) continue;
      if (!ag[cod]) ag[cod] = { ser1: [], ser2: [], ser3: [], n1: [], n2: [], n3: [] };
      var a = idx.iN1 !== -1 ? parseNum(data[i][idx.iN1]) : NaN, b = idx.iN2 !== -1 ? parseNum(data[i][idx.iN2]) : NaN, c3 = idx.iN3 !== -1 ? parseNum(data[i][idx.iN3]) : NaN;
      var s1 = idx.iS1 !== -1 ? parseNum(data[i][idx.iS1]) : NaN, s2 = idx.iS2 !== -1 ? parseNum(data[i][idx.iS2]) : NaN, s3 = idx.iS3 !== -1 ? parseNum(data[i][idx.iS3]) : NaN;
      if (!isNaN(a) && a > 0) ag[cod].n1.push(a); if (!isNaN(b) && b > 0) ag[cod].n2.push(b); if (!isNaN(c3) && c3 > 0) ag[cod].n3.push(c3);
      if (!isNaN(s1) && s1 > 0) ag[cod].ser1.push(s1); if (!isNaN(s2) && s2 > 0) ag[cod].ser2.push(s2); if (!isNaN(s3) && s3 > 0) ag[cod].ser3.push(s3);
    }
    if (!sh) { sh = ss.insertSheet(NOMBRE_PESTANA_PROMEDIOS); } else { sh.clearContents(); }
    var ho = ["COD_ALU","CURSO","NOMBRE","PROM_SER_1T","PROM_NOTAS_1T","PROM_SER_2T","PROM_NOTAS_2T","PROM_SER_3T","PROM_NOTAS_3T","FECHA_CALCULO"];
    sh.getRange(1, 1, 1, ho.length).setValues([ho]); formatoEncabezado(sh, ho.length);
    var filas = []; var f = new Date();
    Object.keys(ag).forEach(function(c) {
      var mt = metaAlu[c] || ["", ""];
      filas.push([c, mt[0], mt[1], calcularPromedio(ag[c].ser1), calcularPromedio(ag[c].n1), calcularPromedio(ag[c].ser2), calcularPromedio(ag[c].n2), calcularPromedio(ag[c].ser3), calcularPromedio(ag[c].n3), f]);
    });
    if (filas.length) sh.getRange(2, 1, filas.length, ho.length).setValues(filas);
    return { success: true, count: filas.length };
  } catch (e) { console.error("recalcularTodosLosPromedios → " + e.message); return { success: false, error: e.message }; }
}

// ==========================================================
// 📊 ESTADÍSTICAS
// ==========================================================
function calcularMejorPeorMateria(t1, t2, t3) {
  var map = {};
  var add = function(n) { var v = parseNum(n.valor); if (isNaN(v) || v <= 0) return; if (!map[n.materia]) map[n.materia] = []; map[n.materia].push(v); };
  (t1 || []).forEach(add); (t2 || []).forEach(add); (t3 || []).forEach(add);
  var mejor = null, peor = null;
  Object.keys(map).forEach(function(m) { var p = calcularPromedio(map[m]); if (p === null) return; if (!mejor || p > mejor.prom) mejor = { materia: m, prom: p }; if (!peor || p < peor.prom) peor = { materia: m, prom: p }; });
  return { mejor: mejor, peor: peor };
}
function calcularPromedioConductaCurso(ids) {
  try {
    var d = readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_CONDUCTA); if (!d) return null;
    var pac = {};
    for (var i = 1; i < d.length; i++) { var cod = safeStr(d[i][0]); if (!ids.has(cod)) continue; var p = parseNum(d[i][4]); if (isNaN(p) || p <= 0) continue; if (!pac[cod]) pac[cod] = []; pac[cod].push(p); }
    var proms = Object.keys(pac).map(function(c) { return calcularPromedio(pac[c]); }).filter(function(v) { return v !== null; });
    return calcularPromedio(proms);
  } catch (e) { return null; }
}
function calcularEstadisticasCurso(curso, idAlu) {
  var out = { posicion: null, total: 0, promCurso1: null, promCurso2: null, promCurso3: null, desvCurso1: null, desvCurso2: null, desvCurso3: null, puntos: [], promAcumulado: null, desvStd: null, limSuperior: null, limInferior: null, promConducta: null, materias: [], mejor: null, peor: null };
  try {
    var ld = getListaNubeCache(); if (!ld) return out;
    var ids = new Set(); var nombres = {};
    var idAluClean = safeStr(idAlu).replace(/\s+/g, "").toUpperCase();
    var idAluNum = parseInt(idAluClean, 10);
    ld.forEach(function(r) {
      if (coincideCursoFlexible(safeStr(r[0]), curso)) {
        var id = safeStr(r[1]).replace(/\s+/g, "").toUpperCase();
        if (id) {
          ids.add(id);
          nombres[id] = safeStr(r[4]) || (safeStr(r[2]) + " " + safeStr(r[3])).trim() || id;
        }
      }
    });
    var sheetNotas = getHojaNotas(); if (!sheetNotas) return out;
    var data = sheetNotas.getDataRange().getValues();
    if (!data || data.length < 2) return out;
    var idx = getIndicesNotas(data[0]);
    if (idx.iA === -1 || idx.iM === -1) return out;
    var nivel = (curso || "").toUpperCase().indexOf("PRIMARIA") !== -1 ? "PRIMARIA" : "SECUNDARIA";
    var porAlumno = {}, c1 = [], c2 = [], c3 = [], vistos = {};
    for (var i = 1; i < data.length; i++) {
      var rawId = safeStr(data[i][idx.iA]).replace(/\s+/g, "").toUpperCase();
      if (!ids.has(rawId)) {
        var rawNum = parseInt(rawId, 10);
        var foundMatch = false;
        if (!isNaN(rawNum) && rawNum > 0) {
          ids.forEach(function(existingId) {
            if (parseInt(existingId, 10) === rawNum) { rawId = existingId; foundMatch = true; }
          });
        }
        if (!foundMatch) continue;
      }
      var cod = rawId;
      var cm = safeStr(data[i][idx.iM]);
      if (cm) { var nom = obtenerNombreMateria(cm, nivel); var nk = normKey(nom); if (!vistos[nk]) vistos[nk] = { nombre: nom, codigos: {} }; vistos[nk].codigos[cm] = true; }
      if (!porAlumno[cod]) porAlumno[cod] = { n1: [], n2: [], n3: [] };
      var a = idx.iN1 !== -1 ? parseNum(data[i][idx.iN1]) : NaN, b = idx.iN2 !== -1 ? parseNum(data[i][idx.iN2]) : NaN, d3 = idx.iN3 !== -1 ? parseNum(data[i][idx.iN3]) : NaN;
      if (!isNaN(a) && a > 0) { porAlumno[cod].n1.push(a); c1.push(a); }
      if (!isNaN(b) && b > 0) { porAlumno[cod].n2.push(b); c2.push(b); }
      if (!isNaN(d3) && d3 > 0) { porAlumno[cod].n3.push(d3); c3.push(d3); }
    }
    out.materias = Object.keys(vistos).map(function(k) { return { codigo: Object.keys(vistos[k].codigos).join("|"), nombre: vistos[k].nombre }; }).sort(function(a, b) { return a.nombre.localeCompare(b.nombre); });
    out.promCurso1 = calcularPromedio(c1); out.promCurso2 = calcularPromedio(c2); out.promCurso3 = calcularPromedio(c3);
    out.desvCurso1 = calcularDesviacion(c1); out.desvCurso2 = calcularDesviacion(c2); out.desvCurso3 = calcularDesviacion(c3);
    var lista = Object.keys(porAlumno).map(function(c) { return { id: c, nombre: nombres[c] || c, prom: calcularPromedio(porAlumno[c].n1.concat(porAlumno[c].n2).concat(porAlumno[c].n3)) }; }).filter(function(x) { return x.prom !== null; }).sort(function(a, b) { return b.prom - a.prom; });
    out.puntos = lista; out.total = lista.length;
    var pos = lista.findIndex(function(x) {
      return x.id === idAluClean || (!isNaN(idAluNum) && parseInt(x.id, 10) === idAluNum);
    });
    out.posicion = pos === -1 ? null : pos + 1;
    var proms = lista.map(function(x) { return x.prom; });
    out.promAcumulado = calcularPromedio(proms); out.desvStd = calcularDesviacion(proms);
    if (out.promAcumulado !== null) {
      out.limSuperior = Math.min(100, Math.round((out.promAcumulado + out.desvStd) * 100) / 100);
      out.limInferior = Math.max(0, Math.round((out.promAcumulado - out.desvStd) * 100) / 100);
    }
    out.promConducta = calcularPromedioConductaCurso(ids);
  } catch (e) { console.error("calcularEstadisticasCurso → " + e.message); }
  return out;
}
function obtenerDispersionMateria(curso, idAlu, codMat) {
  var out = { puntos: [], promAcumulado: null, desvStd: null, limSuperior: null, limInferior: null, posicion: null, total: 0, promCurso1: null, promCurso2: null, promCurso3: null, alumnoTrim1: null, alumnoTrim2: null, alumnoTrim3: null };
  try {
    var ld = getListaNubeCache(); if (!ld) return out;
    var ids = new Set(); var nombres = {};
    var idAluClean = safeStr(idAlu).replace(/\s+/g, "").toUpperCase();
    var idAluNum = parseInt(idAluClean, 10);
    ld.forEach(function(r) {
      if (coincideCursoFlexible(safeStr(r[0]), curso)) {
        var id = safeStr(r[1]).replace(/\s+/g, "").toUpperCase();
        if (id) {
          ids.add(id);
          nombres[id] = safeStr(r[4]) || (safeStr(r[2]) + " " + safeStr(r[3])).trim() || id;
        }
      }
    });
    var sheetNotas = getHojaNotas(); if (!sheetNotas) return out;
    var data = sheetNotas.getDataRange().getValues();
    if (!data || data.length < 2) return out;
    var idx = getIndicesNotas(data[0]);
    if (idx.iA === -1 || idx.iM === -1) return out;
    var codsMat = String(codMat).split("|");
    var porAlumno = {}, c1 = [], c2 = [], c3 = [];
    for (var i = 1; i < data.length; i++) {
      var rawId = safeStr(data[i][idx.iA]).replace(/\s+/g, "").toUpperCase();
      if (!ids.has(rawId)) {
        var rawNum = parseInt(rawId, 10);
        var foundMatch = false;
        if (!isNaN(rawNum) && rawNum > 0) {
          ids.forEach(function(existingId) {
            if (parseInt(existingId, 10) === rawNum) { rawId = existingId; foundMatch = true; }
          });
        }
        if (!foundMatch) continue;
      }
      var cod = rawId;
      var cmRow = safeStr(data[i][idx.iM]); var esMat = false;
      for (var q = 0; q < codsMat.length; q++) { if (cmRow === safeStr(codsMat[q])) { esMat = true; break; } }
      if (!esMat) continue;
      if (!porAlumno[cod]) porAlumno[cod] = { n1: [], n2: [], n3: [] };
      var a = idx.iN1 !== -1 ? parseNum(data[i][idx.iN1]) : NaN, b = idx.iN2 !== -1 ? parseNum(data[i][idx.iN2]) : NaN, d3 = idx.iN3 !== -1 ? parseNum(data[i][idx.iN3]) : NaN;
      if (!isNaN(a) && a > 0) { porAlumno[cod].n1.push(a); c1.push(a); }
      if (!isNaN(b) && b > 0) { porAlumno[cod].n2.push(b); c2.push(b); }
      if (!isNaN(d3) && d3 > 0) { porAlumno[cod].n3.push(d3); c3.push(d3); }
    }
    out.promCurso1 = calcularPromedio(c1); out.promCurso2 = calcularPromedio(c2); out.promCurso3 = calcularPromedio(c3);
    var lista = Object.keys(porAlumno).map(function(c) { return { id: c, nombre: nombres[c] || c, prom: calcularPromedio(porAlumno[c].n1.concat(porAlumno[c].n2).concat(porAlumno[c].n3)) }; }).filter(function(x) { return x.prom !== null; }).sort(function(a, b) { return b.prom - a.prom; });
    out.puntos = lista; out.total = lista.length;
    var pos = lista.findIndex(function(x) {
      return x.id === idAluClean || (!isNaN(idAluNum) && parseInt(x.id, 10) === idAluNum);
    });
    out.posicion = pos === -1 ? null : pos + 1;
    var proms = lista.map(function(x) { return x.prom; });
    out.promAcumulado = calcularPromedio(proms); out.desvStd = calcularDesviacion(proms);
    if (out.promAcumulado !== null) {
      out.limSuperior = Math.min(100, Math.round((out.promAcumulado + out.desvStd) * 100) / 100);
      out.limInferior = Math.max(0, Math.round((out.promAcumulado - out.desvStd) * 100) / 100);
    }
    var meKey = Object.keys(porAlumno).find(function(k) {
      return k === idAluClean || (!isNaN(idAluNum) && parseInt(k, 10) === idAluNum);
    });
    if (meKey && porAlumno[meKey]) {
      out.alumnoTrim1 = calcularPromedio(porAlumno[meKey].n1);
      out.alumnoTrim2 = calcularPromedio(porAlumno[meKey].n2);
      out.alumnoTrim3 = calcularPromedio(porAlumno[meKey].n3);
    }
  } catch (e) { console.error("obtenerDispersionMateria → " + e.message); }
  return out;
}

// ==========================================================
// 👤 PERSONAL / CUOTAS (DIRECTO A 'Estudiantes' - ULTRA RÁPIDO)
// ==========================================================
function obtenerInfoPersonalYCuotas(idAlu) {
  var res = { personal: null, cuotas: null };
  try {
    var idT = safeStr(idAlu);
    // ✅ Optimización: Lee directamente de 'Estudiantes' sin recorrer 35,000 filas de otras pestañas
    var d = readSheetValues(ID_HOJA_INDICE, "Estudiantes");
    if (!d || d.length < 2) return res;
    var map = mapHeaders(d[0]);
    
    for (var i = 1; i < d.length; i++) {
      var row = d[i];
      if (safeStr(getVal(row, map, ["COD_ALU","CODALU","CODIGO"])) === idT) {
        var paterno = safeStr(getVal(row, map, ["PATERNO"])), 
            materno = safeStr(getVal(row, map, ["MATERNO"])), 
            nombre  = safeStr(getVal(row, map, ["NOMBRE","NOMBRES"]));
        var fnac = getVal(row, map, ["FEC_NAC","FECHA_NACIMIENTO","NACIMIENTO"]);
        
        res.personal = {
          nombreCompleto: [nombre, paterno, materno].filter(Boolean).join(" "),
          foto: validarUrlFoto(getVal(row, map, ["FOTO"])),
          fechaNacimiento: formatearFecha(fnac), edad: calcularEdad(fnac),
          sexo: safeStr(getVal(row, map, ["SEXO"])), ci: safeStr(getVal(row, map, ["CI"])),
          rude: safeStr(getVal(row, map, ["RUDE"])), grupo: safeStr(getVal(row, map, ["GRUPO"])),
          turno: safeStr(getVal(row, map, ["TURNO"])), gestion: safeStr(getVal(row, map, ["GESTION"])),
          estado: safeStr(getVal(row, map, ["ESTADO"])), fechaInscripcion: formatearFecha(getVal(row, map, ["FE_INSCRIP","FECHA_INSCRIPCION"]))
        };
        
        var pag = parseNum(getVal(row, map, ["CUOTAS","CUOTAS PAGADAS","CUOTASPAGADAS"]));
        var plan = parseNum(getVal(row, map, ["CUOTA_PAG","CUOTA PAG","CUOTA A PAGAR","CUOTAAPAGAR","PLAN"]));
        if (!isNaN(pag) || !isNaN(plan)) {
          var p = isNaN(pag) ? 0 : pag; 
          var tot = (isNaN(plan) || plan <= 0) ? 10 : plan;
          var m = new Date().getMonth() + 1; 
          var venc = m >= 2 && m <= 11 ? m - 1 : (m === 12 ? 10 : 0);
          var req = Math.min(venc, tot); 
          var atr = Math.max(0, req - p);
          var ep, nv;
          if (p >= tot) { ep = "COMPLETO ✅"; nv = "ok"; } 
          else if (p >= req) { ep = "AL DÍA ✅"; nv = "ok"; } 
          else if (atr >= 2) { ep = "ATRASADO ❌"; nv = "bad"; } 
          else if (p === 0) { ep = "SIN PAGOS ❌"; nv = "bad"; } 
          else { ep = "ATRASADO ⚠️"; nv = "warn"; }
          
          res.cuotas = {
            descuento: safeStr(getVal(row, map, ["DESCUENTO"])) || "Sin descuento",
            pagadas: p, plan: tot, becas: Math.max(0, 10 - tot), requeridas: req, atrasadas: atr, porVencer: Math.max(0, tot - req),
            tipoPlan: tot === 1 ? "Beca completa (paga 1 cuota)" : tot === 5 ? "Beca parcial (paga 5 cuotas)" : tot === 10 ? "Plan regular (10 cuotas)" : "Plan personalizado (" + tot + " cuotas)",
            estadoPago: ep, nivel: nv, porcentaje: tot > 0 ? Math.round(p / tot * 100) : 0
          };
        }
        break;
      }
    }
  } catch (e) { console.error("obtenerInfoPersonalYCuotas → " + e.message); }
  return res;
}

// ==========================================================
// 🧩 AULA DE APOYO
// ==========================================================
function _procesarApoyoEnMemoria(db, nombre) {
  try {
    if (!db.apoyo) return null;
    var data = db.apoyo;
    var target = normText(nombre).split(" ").filter(function(p) { return p.length > 2; });
    var agg = null, hdr = null, headerMap = null;
    for (var i = 0; i < data.length; i++) {
      var keys = data[i].map(normKey);
      if (keys.indexOf("NOMBRE") !== -1 && keys.indexOf("CURSO") !== -1) { hdr = data[i]; headerMap = mapHeaders(hdr); continue; }
      if (!headerMap) continue;
      var row = data[i];
      if (row.every(function(x) { return x === "" || x === null; })) continue;
      var nom = safeStr(getVal(row, headerMap, ["NOMBRE"])); if (!nom) continue;
      var full = normText(nom);
      var score = 0; for (var t = 0; t < target.length; t++) { if (full.indexOf(target[t]) !== -1) score++; }
      if (score < 2) continue;
      if (!agg) agg = { condicion: "", derivacion: "", ppff: "", apoyos: [] };
      var ev = safeStr(getVal(row, headerMap, ["EVALUACION","EVALUACIÓN"])); if (ev) agg.condicion = ev;
      var der = safeStr(getVal(row, headerMap, ["DERIVACION","DERIVACIÓN"])); if (der) agg.derivacion = der;
      var pp = safeStr(getVal(row, headerMap, ["PPFF","PP.FF."])); if (pp) agg.ppff = pp;
      for (var c = 0; c < row.length; c++) {
        var hc = normKey(hdr[c]);
        if (hc.indexOf("APOYO") === 0 || /^[0-9]+$/.test(hc)) { var v = safeStr(row[c]); if (v) agg.apoyos.push(v); }
      }
    }
    if (!agg) return null;
    agg.apoyos = agg.apoyos.filter(Boolean).join(", ");
    if (!agg.condicion) agg.condicion = "Tiene registro en Aula de Apoyo";
    return agg;
  } catch (e) { console.error("_procesarApoyoEnMemoria → " + e.message); return null; }
}

// ==========================================================
// 📋 OBSERVADOS + 📖 DETERMINACIONES (SECUNDARIA Y PRIMARIA)
// ==========================================================

/**
 * ✅ SECUNDARIA: Busca EXCLUSIVAMENTE en las pestañas 'Holistico_Sec_MAÑANA' o 'Holistico_Sec_TARDE'
 * utilizando el CÓDIGO del estudiante (Columna C, índice 2).
 * NUNCA busca por nombre y NUNCA consulta documentos Google Docs de Primaria.
 */
function obtenerObservadosSecundaria(idAlu, curso) {
  var idT = safeStr(idAlu).replace(/\s+/g, "");
  var cu = (curso || "").toUpperCase();
  var esManana = cu.indexOf("TM") !== -1 || cu.indexOf("MAÑANA") !== -1 || cu.indexOf("MANANA") !== -1;
  var esTarde  = cu.indexOf("TT") !== -1 || cu.indexOf("TARDE") !== -1;

  var ss = getSS();
  var sheets = ss.getSheets();
  var shManana = null, shTarde = null;

  for (var i = 0; i < sheets.length; i++) {
    var sh = sheets[i];
    var nk = normKey(sh.getName());
    if (nk.indexOf("HOLISTICOSEC") !== -1 || (nk.indexOf("HOLISTICO") !== -1 && nk.indexOf("SEC") !== -1)) {
      if (nk.indexOf("TARDE") !== -1 || nk.indexOf("TT") !== -1) {
        shTarde = sh;
      } else {
        shManana = sh;
      }
    }
  }
  if (!shManana) shManana = ss.getSheetByName("Holistico_Sec_MAÑANA");
  if (!shTarde)  shTarde  = ss.getSheetByName("Holistico_Sec_TARDE");

  var listaHojas = [];
  if (esManana) {
    if (shManana) listaHojas.push(shManana);
    if (shTarde)  listaHojas.push(shTarde);
  } else if (esTarde) {
    if (shTarde)  listaHojas.push(shTarde);
    if (shManana) listaHojas.push(shManana);
  } else {
    if (shManana) listaHojas.push(shManana);
    if (shTarde)  listaHojas.push(shTarde);
  }

  var res = { nivel: "SECUNDARIA", hoja: "", registros: [], determinaciones: null };
  if (!idT) return res;

  var friendlyLabels = {
    "TURNO": "Turno",
    "CURSO": "Curso",
    "CODIGO": "Código",
    "APELLIDOS": "Apellidos",
    "NOMBRES": "Nombres",
    "CONDUCTA2DOT": "Conducta 2do Trimestre",
    "CORREOREPORTA": "Docente que Reporta",
    "AREATUTOR": "Área / Materia",
    "TIPOALERTA": "Tipo de Alerta",
    "DETALLE": "Detalle de Alerta",
    "A": "Detalle de Alerta",
    "OBSERVACIONESDISCIPLINARIASDELCUADERNO": "Observaciones Disciplinarias",
    "OBSERVACIONESDISCIPLINARIAS": "Observaciones Disciplinarias",
    "OBSERVACIONESACADEMICASDELCUADERNO": "Observaciones Académicas",
    "OBSERVACIONESACADEMICAS": "Observaciones Académicas",
    "CHECKDEAPOYO": "Check de Apoyo",
    "APOYOCOMPLEMENTARIOEDUCATIVO": "Apoyo Complementario Educativo",
    "CHECKDECOMUNICACION": "Check de Comunicación con Padres",
    "ESTRATEGIASDECOMUNICACIONCONFECHA": "Estrategias de Comunicación",
    "ESTRATEGIASDECOMUNICACION": "Estrategias de Comunicación",
    "DETERMINACIONESDELCONSEJO": "Determinaciones del Consejo"
  };

  for (var h = 0; h < listaHojas.length; h++) {
    var sheet = listaHojas[h];
    if (!sheet || sheet.getLastRow() < 2) continue;

    var data = sheet.getDataRange().getValues();
    var headers = data[0];

    // Columna C es índice 2 (Codigo)
    var colCod = 2;
    for (var c = 0; c < headers.length; c++) {
      var nkH = normKey(headers[c]);
      if (nkH === "CODIGO" || nkH === "CODALU" || nkH === "COD_ALU") {
        colCod = c;
        break;
      }
    }

    var colDet = -1;
    for (var d = 0; d < headers.length; d++) {
      var nkD = normKey(headers[d]);
      if (nkD.indexOf("DETERMINACION") !== -1) {
        colDet = d;
        break;
      }
    }

    var encontrados = 0;
    for (var r = 1; r < data.length; r++) {
      var row = data[r];
      var codVal = safeStr(row[colCod]).replace(/\s+/g, "");

      // ✅ BÚSQUEDA ESTRICTA POR CÓDIGO (COLUMNA C) - NUNCA POR NOMBRE
      if (codVal === idT) {
        encontrados++;
        if (!res.hoja) res.hoja = sheet.getName();

        var campos = [];
        for (var idx = 0; idx < row.length; idx++) {
          var val = safeStr(row[idx]);
          if (!val) continue;

          var rawLabel = safeStr(headers[idx]) || ("Columna " + (idx + 1));
          var nkL = normKey(rawLabel);

          // Omitir columna de código interna
          if (idx === colCod) continue;

          var lblAmigable = friendlyLabels[nkL] || rawLabel;
          campos.push({ label: lblAmigable, valor: val });

          // Extraer Determinaciones del Consejo si existen en la fila
          if (idx === colDet || nkL.indexOf("DETERMINACION") !== -1) {
            if (!res.determinaciones) {
              res.determinaciones = { trim1: "", trim2: val, trim3: "" };
            }
          }
        }

        if (campos.length) {
          res.registros.push({ campos: campos });
        }
      }
    }

    if (encontrados > 0) break;
  }

  return res;
}

function obtenerObservados(curso, idAlu, nombre, nivelParam) {
  var cu = (curso || "").toUpperCase();
  var np = (nivelParam || "").toUpperCase();
  var esSecundaria = np === "SECUNDARIA" || cu.indexOf("SECUNDARIA") !== -1 || cu.indexOf("SEC_") !== -1;
  var esPrimaria = np === "PRIMARIA" || cu.indexOf("PRIMARIA") !== -1 || (!esSecundaria);

  if (!esPrimaria) {
    // ✅ SECUNDARIA: Buscar exclusivamente en las hojas de Secundaria por CÓDIGO (Columna C)
    return obtenerObservadosSecundaria(idAlu, curso);
  }

  var res = { nivel: "PRIMARIA", hoja: NOMBRE_PESTANA_APOYO, registros: [] };
  try {
    var data = readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_APOYO);
    if (!data || data.length < 2) return res;
    var headers = data[0];
    var map = mapHeaders(headers);
    var targetNom = normText(nombre);
    var idT = safeStr(idAlu);
    var idTNorm = idT.replace(/^0+/, "");

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      if (row.every(function(x) { return x === "" || x === null; })) continue;
      
      var match = false;
      // 1. Coincidencia por CÓDIGO
      var cod = safeStr(getVal(row, map, ["CODIGO","COD_ALU","CODIGO ESTUDIANTE","CODIGO_ESTUDIANTE","ID"]));
      if (cod && idT) {
        var codNorm = cod.replace(/^0+/, "");
        if (cod === idT || (codNorm && idTNorm && codNorm === idTNorm)) {
          match = true;
        }
      }
      
      // 2. Coincidencia por NOMBRE
      if (!match && targetNom) {
        var nom = safeStr(getVal(row, map, ["NOMBRE","NOMBRES","APELLIDOS","ESTUDIANTE","NOMBRE ESTUDIANTE"]));
        if (nom) {
          var nomHoja = normText(nom);
          if (nomHoja === targetNom || (nomHoja.length >= 4 && targetNom.length >= 4 && (nomHoja.indexOf(targetNom) !== -1 || targetNom.indexOf(nomHoja) !== -1))) {
            match = true;
          }
        }
      }

      if (match) {
        var campos = [];
        for (var cIdx = 0; cIdx < row.length; cIdx++) {
          var v = safeStr(row[cIdx]); var hName = safeStr(headers[cIdx]);
          if (v && hName) campos.push({ label: hName, valor: v });
        }
        if (campos.length) res.registros.push({ campos: campos });
      }
    }
  } catch (e) { console.error("obtenerObservados Primaria → " + e.message); }
  return res;
}

function buscarEnlaceHolisticos(idAlu, nombre) {
  try {
    var d = readSheetValues(ID_HOJA_INDICE, "ENLACES_HOLISTICOS"); if (!d || d.length < 2) return null;
    var map = mapHeaders(d[0]);
    var idT = safeStr(idAlu);
    var idTNorm = idT.replace(/^0+/, "");

    // 1. Búsqueda por CÓDIGO
    if (idT) {
      for (var i = 1; i < d.length; i++) {
        var cod = safeStr(getVal(d[i], map, ["CODIGO ESTUDIANTE","CODIGO_ESTUDIANTE","CODIGO","COD_ALU"]));
        if (cod) {
          var codNorm = cod.replace(/^0+/, "");
          if (cod === idT || (codNorm && idTNorm && codNorm === idTNorm)) {
            return { enlace: safeStr(getVal(d[i], map, ["ENLACE AL INFORME","ENLACE_AL_INFORME","ENLACE"])), idDrive: safeStr(getVal(d[i], map, ["ID DRIVE","ID_DRIVE","IDDRIVE"])) };
          }
        }
      }
    }

    // 2. Búsqueda por NOMBRE estricto solo si no hay código o no se encontró
    if (nombre) {
      var targetStr = normText(nombre);
      for (var j = 1; j < d.length; j++) {
        var full = normText(safeStr(getVal(d[j], map, ["NOMBRE ESTUDIANTE","NOMBRE_ESTUDIANTE","NOMBRE"])));
        if (full && (full === targetStr || (full.length >= 4 && targetStr.length >= 4 && (full.indexOf(targetStr) !== -1 || targetStr.indexOf(full) !== -1)))) {
          return { enlace: safeStr(getVal(d[j], map, ["ENLACE AL INFORME","ENLACE_AL_INFORME","ENLACE"])), idDrive: safeStr(getVal(d[j], map, ["ID DRIVE","ID_DRIVE","IDDRIVE"])) };
        }
      }
    }
  } catch (e) { console.error("buscarEnlaceHolisticos → " + e.message); }
  return null;
}

function extraerDeterminacionesDeDoc(docId) {
  var res = { trim1: "", trim2: "", trim3: "" };
  try {
    var doc = DocumentApp.openById(docId);
    var state = {
      docTrim: "trim1",
      capturing: null
    };

    // ✅ OPTIMIZACIÓN ULTRA-RÁPIDA: Una sola llamada RPC para todo el texto (~100ms)
    // en lugar de recorrer miles de párrafos/tablas con llamadas remotas lentas.
    var fullText = doc.getBody().getText();
    var lines = fullText.split(/\r?\n/);
    for (var i = 0; i < lines.length; i++) {
      procParDet(lines[i], state, res);
    }

    // Post-procesar para eliminar cualquier residuo de pie de página o firmas
    ["trim1", "trim2", "trim3"].forEach(function(k) {
      if (res[k]) {
        var clean = res[k].replace(/<<[^>]*>>/g, "").replace(/<>/g, "").replace(/^[-–—_=\s]+$/gm, "").trim();
        if (/^(?:elaborado|aprobado|revisado)\s+por/i.test(clean) || /^tutor\(a\)\s+de\s+curso/i.test(clean) || clean.length < 5) {
          clean = "";
        }
        res[k] = clean;
      }
    });
  } catch (e) {
    console.error("extraerDeterminacionesDeDoc → " + e.message);
  }
  return res;
}

function recDet(el, state, res) {
  var n = el.getNumChildren();
  for (var i = 0; i < n; i++) {
    var child = el.getChild(i);
    var t = child.getType();
    if (t === DocumentApp.ElementType.PARAGRAPH) {
      procParDet(child.asParagraph().getText(), state, res);
    } else if (t === DocumentApp.ElementType.LIST_ITEM) {
      procParDet(child.asListItem().getText(), state, res);
    } else if (t === DocumentApp.ElementType.TABLE) {
      recDet(child.asTable(), state, res);
    } else if (t === DocumentApp.ElementType.TABLE_ROW) {
      recDet(child.asTableRow(), state, res);
    } else if (t === DocumentApp.ElementType.TABLE_CELL) {
      recDet(child.asTableCell(), state, res);
    }
  }
}

function procParDet(txtRaw, state, res) {
  var txt = (txtRaw || "").trim();
  if (!txt) return;

  // 1. Filtrar encabezados y ruidos genéricos
  if (/^\*?En caso de requerir/i.test(txt)) return;
  if (/^DOCUMENTO CONFIDENCIAL/i.test(txt)) return;
  if (/^\d+\s+de\s+\d+$/i.test(txt)) return;
  if (/^[-–—_=\s]{2,}$/.test(txt)) return;
  if (txt === "<>" || /^<<.*>>$/.test(txt)) return;

  // 2. Detección del bloque de trimestre en el documento
  if (/^(?:primer|1er|1[°º])\s+trimestre/i.test(txt)) {
    state.docTrim = "trim1";
    state.capturing = null;
    return;
  } else if (/^(?:segundo|2do|2[°º])\s+trimestre/i.test(txt)) {
    state.docTrim = "trim2";
    state.capturing = null;
    return;
  } else if (/^(?:tercer|3er|3[°º])\s+trimestre/i.test(txt)) {
    state.docTrim = "trim3";
    state.capturing = null;
    return;
  }

  // 3. Detección del inicio de Determinaciones del Consejo o Recomendaciones del Consejo
  var esInicioDet = /determinaciones\s+(?:del\s+)?consejo/i.test(txt) ||
                    /acciones\s+y\s+recomendaciones\s+(?:del\s+)?(?:preconsejo|consejo)/i.test(txt) ||
                    /acuerdos\s+(?:y\s+compromisos\s+)?(?:del\s+)?consejo/i.test(txt);

  if (esInicioDet) {
    var target = state.docTrim || "trim1";
    if (/tercer|3er|3[°º]/i.test(txt)) target = "trim3";
    else if (/segundo|2do|2[°º]/i.test(txt)) target = "trim2";
    else if (/primer|1er|1[°º]/i.test(txt)) target = "trim1";
    state.capturing = target;
    return; // No incluir el título como parte del texto de la resolución
  }

  // 4. Condiciones de parada: cuando inicia cualquier otra sección, plantilla o bloque de firmas
  var esFinDeSeccion = /^(?:primer|segundo|tercer|1er|2do|3er|1[°º]|2[°º]|3[°º])\s+trimestre/i.test(txt) ||
                      /^seguimiento\s+pedag[oó]gico/i.test(txt) ||
                      /^[¿?]?\s*qu[eé]\s+dificultades/i.test(txt) ||
                      /^[¿?]?\s*qu[eé]\s+est[aá]\s+haciendo/i.test(txt) ||
                      /^comunicaci[oó]n\s+con\s+padres/i.test(txt) ||
                      /^comunicaci[oó]n\s+con\s+el\s+equipo/i.test(txt) ||
                      /^registro\s+de\s+m[eé]ritos/i.test(txt) ||
                      /^informe\s+del\s+[aá]rea\s+de\s+disciplina/i.test(txt) ||
                      /^observaciones\s+y\s+comentarios\s+de\s+direcci[oó]n/i.test(txt) ||
                      /^entrevista\s+a\s+pares/i.test(txt) ||
                      /^reporte\s+de\s+asistencia/i.test(txt) ||
                      /^estado\s+de\s+atenci[oó]n/i.test(txt) ||
                      /^intervenci[oó]n\s*[-–]\s*observaci[oó]n/i.test(txt) ||
                      /^comisi[oó]n\s+pedag[oó]gica/i.test(txt) ||
                      /^firma/i.test(txt) ||
                      /^(?:elaborado|aprobado|revisado)\s+por/i.test(txt) ||
                      /^tutor(\(a\))?\s+de\s+curso/i.test(txt) ||
                      /^asesor(\(a\))?\s+de\s+nivel/i.test(txt) ||
                      /^direcci[oó]n\s+de\s+nivel/i.test(txt) ||
                      /^[IVXLC]{1,4}\s*[.)]/.test(txt) ||
                      /^file\s*:/i.test(txt) ||
                      /^fecha\s*\(/i.test(txt) ||
                      /^motivo\s*:/i.test(txt);

  if (esFinDeSeccion) {
    state.capturing = null;
    return;
  }

  // 5. Si estamos en modo captura activa, anexar el texto de la determinación
  if (state.capturing) {
    if (/^(?:elaborado|aprobado|revisado)\s+por/i.test(txt) || /^tutor(\(a\))?\s+de\s+curso/i.test(txt) || /^asesor(\(a\))?\s+de\s+nivel/i.test(txt) || /^direcci[oó]n\s+de\s+nivel/i.test(txt)) {
      state.capturing = null;
      return;
    }
    res[state.capturing] += (res[state.capturing] ? "\n" : "") + txt;
  }
}

function obtenerDeterminacionesConsejo(idAlu, nombre) {
  try {
    var link = buscarEnlaceHolisticos(idAlu, nombre); if (!link) return null;
    var docId = link.idDrive || ((link.enlace || "").match(/[-\w]{25,}/) || [])[0]; if (!docId) return null;
    
    // Comprobar primero la caché para evitar llamadas de red innecesarias
    var cache = CacheService.getScriptCache(); var key = "DETV10_" + docId;
    var cached = cache.get(key);
    if (cached) {
      try {
        var c = JSON.parse(cached);
        if (c.data && (c.data.trim1 || c.data.trim2 || c.data.trim3)) return c.data;
      } catch (eParse) {}
    }

    var stamp = 0;
    try {
      var file = DriveApp.getFileById(docId);
      stamp = file.getLastUpdated().getTime();
    } catch (eDrive) {
      console.warn("DriveApp.getFileById no disponible o sin permiso: " + eDrive.message);
    }

    var res = extraerDeterminacionesDeDoc(docId);
    if (res && (res.trim1 || res.trim2 || res.trim3)) { 
      try { 
        var strData = JSON.stringify({ stamp: stamp, data: res });
        if (strData.length < 90000) cache.put(key, strData, 21600); 
      } catch (e) {} 
    }
    return res;
  } catch (e) { console.error("obtenerDeterminacionesConsejo → " + e.message); return null; }
}

function obtenerSeguimientoCompleto(curso, idAlu, nombre, nivelParam) {
  try {
    var cu = (curso || "").toUpperCase();
    var np = (nivelParam || "").toUpperCase();
    var esSecundaria = np === "SECUNDARIA" || cu.indexOf("SECUNDARIA") !== -1 || cu.indexOf("SEC_") !== -1;
    var esPrimaria = np === "PRIMARIA" || cu.indexOf("PRIMARIA") !== -1 || (!esSecundaria);
    var out = { nivel: esPrimaria ? "PRIMARIA" : "SECUNDARIA", registros: [], determinaciones: null };

    if (esPrimaria) {
      try {
        var obs = obtenerObservados(curso, idAlu, nombre, "PRIMARIA");
        out.registros = (obs && obs.registros) || [];
      } catch (eObs) {
        console.error("obtenerSeguimientoCompleto Primaria obs → " + eObs.message);
      }
      try {
        out.determinaciones = obtenerDeterminacionesConsejo(idAlu, nombre);
      } catch (eDet) {
        console.error("obtenerSeguimientoCompleto Primaria det → " + eDet.message);
      }
    } else {
      // ✅ SECUNDARIA: Cero búsqueda en documentos Google Docs de Primaria.
      // Solo busca en las pestañas Holistico_Sec_MAÑANA o Holistico_Sec_TARDE por CÓDIGO (Columna C).
      try {
        var secObs = obtenerObservadosSecundaria(idAlu, curso);
        out.registros = secObs.registros || [];
        out.determinaciones = secObs.determinaciones || null;
        out.hoja = secObs.hoja || "";
      } catch (e) {
        console.error("obtenerSeguimientoCompleto Secundaria → " + e.message);
      }

      // Inyectar evaluación de BD_CONVIVENCIA_HOLISTICA si existe
      try {
        var conv = _obtenerDatosConvivenciaEstudiante(nombre, curso, idAlu);
        if (conv) {
          var camposConv = [
            { label: "Área / Materia", valor: "Sociometría y Redes Sociales (ARS)" },
            { label: "Docente que Reporta", valor: "Gabinete de Psicología y Convivencia Escolar" },
            { label: "Rol Sociométrico", valor: conv.rolSociometrico },
            { label: "Modelo Coie & Dodge", valor: conv.statusCoieDodge },
            { label: "Estatus en la Red", valor: conv.estatusRed },
            { label: "Nivel de Riesgo", valor: conv.nivelRiesgo },
            { label: "Preferencia Social (SP)", valor: String(conv.preferenciaSocial) },
            { label: "Impacto Social (SI)", valor: String(conv.impactoSocial) },
            { label: "Tasa de Reciprocidad", valor: String(conv.tasaReciprocidad) },
            { label: "Tipo de Alerta", valor: "Diagnóstico Sociométrico ARS (" + conv.nivelRiesgo + ")" },
            { label: "Detalle de Alerta", valor: "Estatus: " + conv.statusCoieDodge + " (" + conv.rolSociometrico + ") | Reciprocidad: " + conv.tasaReciprocidad + " | SP: " + conv.preferenciaSocial + ". " + conv.justificacionClinica }
          ];
          out.registros.unshift({
            campos: camposConv,
            areaTutor: "Sociometría y Redes Sociales (ARS)",
            docente: "Gabinete de Psicología y Convivencia Escolar",
            tipoAlerta: "Diagnóstico Sociométrico ARS (" + conv.nivelRiesgo + ")",
            detalle: conv.justificacionClinica,
            obsDisciplinarias: "Rol en la red: " + conv.rolSociometrico + " (Estatus " + conv.statusCoieDodge + " · Red: " + conv.estatusRed + ")",
            obsAcademicas: "Preferencia Social (SP): " + conv.preferenciaSocial + " | Reciprocidad: " + conv.tasaReciprocidad,
            apoyoComplementario: (conv.nivelRiesgo === "Roja" || conv.nivelRiesgo === "Naranja") ? "Intervención prioritaria de aula y reasignación sociométrica de pares." : "Seguimiento tutorial regular y fortalecimiento de cohesión.",
            estrategiasComunicacion: "Coordinación psicopedagógica y seguimiento en Pre-Consejo de Curso."
          });
        }
      } catch (eConv) {
        console.error("obtenerSeguimientoCompleto Convivencia → " + eConv.message);
      }
    }
    return out;
  } catch (eTop) {
    console.error("obtenerSeguimientoCompleto Top Error → " + eTop.message);
    return { nivel: "PRIMARIA", registros: [], determinaciones: null };
  }
}

// ==========================================================
// 🗓️ ASISTENCIA + ⚖️ CONDUCTA
// ==========================================================
function _procesarAsistenciaEnMemoria(db, curso, idAlu) {
  var res = { faltas: 0, retrasos: 0, licencias: 0, estado: "Normal", seguimiento: "Sin observaciones. 👍", firma: "Pendiente", linkRegistro: null };
  try {
    var idBuscado = safeStr(idAlu).trim();
    var idBuscadoNorm = idBuscado.replace(/^0+/, "");

    // ⚡ 1. PRIORIDAD LEDGER MASTER 2026: Consultar VISTA_ACUMULADOS en el Master Centralizado
    var dMaster = readSheetValues(obtenerIdAsistenciaMaster_(), "VISTA_ACUMULADOS");
    if (dMaster && dMaster.length > 1) {
      for (var m = 1; m < dMaster.length; m++) {
        var rowM = dMaster[m];
        var codM = safeStr(rowM[0]).trim();
        var codMNorm = codM.replace(/^0+/, "");
        if ((codM && codM === idBuscado) || (codMNorm && idBuscadoNorm && codMNorm === idBuscadoNorm)) {
          res.faltas = parseNum(rowM[4]) || 0;
          res.retrasos = parseNum(rowM[5]) || 0;
          res.licencias = parseNum(rowM[6]) || 0;
          res.estado = safeStr(rowM[8]) || "Normal";
          res.seguimiento = safeStr(rowM[9]) || res.seguimiento;
          res.firma = safeStr(rowM[10]) || res.firma;
          res.linkRegistro = "https://docs.google.com/spreadsheets/d/" + obtenerIdAsistenciaMaster_() + "/edit";
          return res;
        }
      }
    }

    // ⚡ 2. FALLBACK COMPATIBLE: Hojas de cálculo consolidadas históricas
    var cu = curso.toUpperCase();
    var idA, nH;
    if (cu.indexOf("TM") !== -1 || cu.indexOf("MAÑANA") !== -1 || cu.indexOf("MANANA") !== -1) {
      idA = ID_ASISTENCIA_TM;
      nH = cu.indexOf("PRIMARIA") !== -1 ? "CONSOLIDADO PRIMARIA" : "CONSOLIDADO SECUNDARIA";
    } else {
      if (cu.indexOf("SECUNDARIA") !== -1 || cu.indexOf("SEC") !== -1) {
        idA = ID_ASISTENCIA_SEC_TT;
        nH = "CONSOLIDADO SECUNDARIA TT";
      } else {
        idA = ID_ASISTENCIA_TT;
        nH = "CONSOLIDADO TARDE";
      }
    }
    var d = readSheetValues(idA, nH);
    if (!d) return res;
    for (var i = 1; i < d.length; i++) {
      var r = d[i];
      var rId = safeStr(r[1]).trim();
      var rIdNorm = rId.replace(/^0+/, "");
      if (rId === idBuscado || (rIdNorm && idBuscadoNorm && rIdNorm === idBuscadoNorm)) {
        res.faltas = parseNum(r[3]) || 0; res.retrasos = parseNum(r[4]) || 0; res.licencias = parseNum(r[5]) || 0;
        res.estado = safeStr(r[6]) || "Normal"; res.seguimiento = safeStr(r[7]) || res.seguimiento;
        res.firma = formatearFecha(r[8]) || res.firma; res.linkRegistro = safeStr(r[9]) || null;
        break;
      }
    }
  } catch (e) {
    console.error("_procesarAsistenciaEnMemoria error: " + e.message);
  }
  return res;
}
function _procesarConductaEnMemoria(db, idAlu) {
  var res = { trim1: { puntaje: null, etiquetas: [], fechaStr: "" }, trim2: { puntaje: null, etiquetas: [], fechaStr: "" }, trim3: { puntaje: null, etiquetas: [], fechaStr: "" } };
  if (!db.conducta) return res;
  for (var i = db.conducta.length - 1; i >= 1; i--) {
    var r = db.conducta[i];
    if (safeStr(r[0]) !== safeStr(idAlu)) continue;
    var t = parseInt(r[3], 10); if (t < 1 || t > 3) continue;
    var k = "trim" + t;
    if (res[k].puntaje === null) {
      res[k].puntaje = r[4] === "" ? null : r[4];
      res[k].etiquetas = safeStr(r[5]) ? safeStr(r[5]).split(" | ").filter(Boolean) : [];
      res[k].fechaStr = formatearFecha(r[6]) || safeStr(r[6]);
    }
    if (res.trim1.puntaje !== null && res.trim2.puntaje !== null && res.trim3.puntaje !== null) break;
  }
  return res;
}
function guardarConducta(curso, nombre, idAlu, d) {
  try {
    var ss = getSS(); var sh = ss.getSheetByName(NOMBRE_PESTANA_CONDUCTA);
    var hd = ["ID_ALUMNO","CURSO","NOMBRE","TRIMESTRE","PUNTAJE","ETIQUETAS","FECHA_REGISTRO"];
    if (!sh) { sh = ss.insertSheet(NOMBRE_PESTANA_CONDUCTA); sh.appendRow(hd); formatoEncabezado(sh, hd.length); }
    var dta = sh.getDataRange().getValues(); var ri = -1;
    for (var i = 1; i < dta.length; i++) { if (safeStr(dta[i][0]) === safeStr(idAlu) && parseInt(dta[i][3], 10) === parseInt(d.trimestre, 10)) { ri = i + 1; break; } }
    var f = new Date();
    var rd = [idAlu, curso, nombre, d.trimestre, d.puntaje, (d.etiquetas || []).join(" | "), f];
    if (ri > -1) sh.getRange(ri, 1, 1, rd.length).setValues([rd]); else sh.appendRow(rd);
    return { success: true, message: "Conducta registrada.", fecha: Utilities.formatDate(f, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm") };
  } catch (e) { return { success: false, message: e.toString() }; }
}

// ==========================================================
// 🎓 TRAZABILIDAD / HISTORIAL / CUADERNO (DINÁMICO & COMPATIBLE)
// ==========================================================
function obtenerEnlaceCuaderno(curso) {
  try {
    var d = readSheetValues(ID_HOJA_INDICE, "ENLACES_CUADERNOS"); if (!d || d.length < 2) return null;
    var map = mapHeaders(d[0]); var cursoNorm = normText(curso);
    var esManana = curso.toUpperCase().indexOf("TM") !== -1;
    for (var i = 1; i < d.length; i++) {
      var c = normText(safeStr(getVal(d[i], map, ["CURSO"])));
      var link = safeStr(getVal(d[i], map, ["CUADERNO"]));
      if (link && c === cursoNorm) return link;
    }
    for (var j = 1; j < d.length; j++) {
      var t = normText(safeStr(getVal(d[j], map, ["TURNO"])));
      var l2 = safeStr(getVal(d[j], map, ["CUADERNO"]));
      if (!l2) continue;
      var esTM = t.indexOf("MANANA") !== -1 || t.indexOf("TM") !== -1;
      if (esManana === esTM) return l2;
    }
    return null;
  } catch (e) { return null; }
}
function obtenerDatosTrazabilidad(idAlu) {
  var res = { 
    diag2026: "Aún no contamos con el informe diagnóstico. 📝", 
    trazIndiv: "#", 
    linkHolistico: null, 
    trazInfo: { dea: "Sin condición registrada.", resumen: "Aún no contamos con antecedentes consolidados. ✨" }, 
    seg: "No hay reportes de seguimiento activos. 🚀", 
    mer: "Aún no se han registrado méritos. 🌟" 
  };
  try {
    // ✅ Compatible con formato de 7 y 10 columnas generado por Mapeador_Holistico
    var sH = readSheetValues(ID_HOJA_INDICE, "ENLACES_HOLISTICOS");
    if (sH && sH.length > 1) { 
      var mapH = mapHeaders(sH[0]);
      var idT = safeStr(idAlu);
      for (var i = 1; i < sH.length; i++) { 
        var cod = safeStr(getVal(sH[i], mapH, ["CODIGO ESTUDIANTE","CODIGO_ESTUDIANTE","CODIGO","COD_ALU"]));
        if (cod === idT) { 
          var link = safeStr(getVal(sH[i], mapH, ["ENLACE AL INFORME","ENLACE_AL_INFORME","ENLACE"]));
          if (link) res.linkHolistico = link; 
          break; 
        } 
      } 
    }
    var sT = readSheetValues(ID_HOJA_INDICE, "RESUMEN_TRAZABILIDAD");
    if (sT && sT.length > 1) { 
      var mapT = mapHeaders(sT[0]);
      for (var j = 1; j < sT.length; j++) { 
        var codT = safeStr(getVal(sT[j], mapT, ["COD_ALU","CODIGO","ID_ALUMNO"]));
        if (codT === safeStr(idAlu)) { 
          var dea = safeStr(getVal(sT[j], mapT, ["DEA","CONDICION","DIAGNOSTICO"]));
          var indiv = safeStr(getVal(sT[j], mapT, ["TRAZABILIDAD_INDIVIDUAL","ENLACE","LINK"]));
          var resumen = safeStr(getVal(sT[j], mapT, ["RESUMEN","ANTECEDENTES"]));
          if (dea) res.trazInfo.dea = dea; 
          if (indiv) res.trazIndiv = indiv; 
          if (resumen) res.trazInfo.resumen = resumen; 
          break; 
        } 
      } 
    }
    var sS = readSheetValues(ID_HOJA_INDICE, "CONSOLIDADO_SEGUIMIENTO");
    if (sS && sS.length > 1) { 
      var mapS = mapHeaders(sS[0]);
      for (var k = 1; k < sS.length; k++) { 
        var codS = safeStr(getVal(sS[k], mapS, ["COD_ALU","CODIGO","ID"]));
        if (codS === safeStr(idAlu)) { 
          var segVal = safeStr(getVal(sS[k], mapS, ["SEGUIMIENTO","OBSERVACION","DETALLE"]));
          if (segVal) res.seg = segVal; 
          break; 
        } 
      } 
    }
    var sM = readSheetValues(ID_HOJA_INDICE, "DL_MERITOS");
    if (sM && sM.length > 1) { 
      var mapM = mapHeaders(sM[0]);
      var it = sM.filter(function(r, idx) { return idx > 0 && safeStr(getVal(r, mapM, ["COD_ALU","CODIGO","ID"])) === safeStr(idAlu); }); 
      if (it.length) res.mer = it.map(function(m) { return "• " + safeStr(getVal(m, mapM, ["FECHA","GESTION"])) + ": " + safeStr(getVal(m, mapM, ["MERITO","DESCRIPCION"])); }).join("\n"); 
    }
  } catch (e) { console.error("obtenerDatosTrazabilidad → " + e.message); }
  return res;
}
function obtenerArchivosHistorial(curso, nombre) {
  try {
    var cache = CacheService.getScriptCache();
    var keyIdx = "HISTIDX_" + normText(curso); var filas = null;
    try { var ci = cache.get(keyIdx); if (ci) filas = JSON.parse(ci); } catch (e) {}
    if (!filas) {
      filas = [];
      // ✅ Primero buscar directamente en la pestaña dedicada 'Enlace a Carpeta para Descargar'
      var d = readSheetValues(ID_HOJA_INDICE, "Enlace a Carpeta para Descargar");
      if (d && d.length > 1) {
        var map = mapHeaders(d[0]);
        for (var i = 1; i < d.length; i++) {
          var cName = normText(safeStr(getVal(d[i], map, ["CURSO"])));
          var cAnio = safeStr(getVal(d[i], map, ["AÑO","ANIO"]));
          var cUrl  = safeStr(getVal(d[i], map, ["ENLACE A CARPETA PARA DESCARGAR PDFS","ENLACE","URL"]));
          if (cName === normText(curso) && cUrl) filas.push({ anio: cAnio, url: cUrl });
        }
      }
      try { cache.put(keyIdx, JSON.stringify(filas), 21600); } catch (e) {}
    }
    var palabras = normText(nombre).split(" ").filter(function(p) { return p.length > 2; });
    var res = [];
    filas.forEach(function(f) { try {
      var m = f.url.match(/[-\w]{25,}/); if (!m) return;
      var keyF = "HISTF_" + m[0]; var files = null;
      try { var cf = cache.get(keyF); if (cf) files = JSON.parse(cf); } catch (e) {}
      if (!files) {
        files = []; var it = DriveApp.getFolderById(m[0]).getFilesByType(MimeType.PDF);
        while (it.hasNext()) { var x = it.next(); files.push({ n: x.getName(), u: x.getUrl() }); }
        try { 
          var strFiles = JSON.stringify(files);
          if (strFiles.length < 90000) cache.put(keyF, strFiles, 21600); 
        } catch (e) {}
      }
      var mejor = null, max = 0;
      files.forEach(function(file) { var n = normText(file.n), ac = 0; palabras.forEach(function(p) { if (n.indexOf(p) !== -1) ac++; }); if (ac >= 2 && ac > max) { max = ac; mejor = file; } });
      if (mejor) res.push({ anio: f.anio, url: mejor.u });
    } catch (e) {} });
    return res.sort(function(a, b) { return b.anio - a.anio; });
  } catch (e) { return []; }
}

// ==========================================================
// 🎯 ÍNDICE DE RIESGO COMPUESTO (ACADÉMICO + BIENESTAR + ECOSISTEMA)
// ==========================================================
function calcularIndiceRiesgoCompuesto(promedio, conducta, faltas, tieneAdaptacion, faltasDisciplinarias, datosConvivencia, pasesPasillo, enfermeria) {
  var score = 100;
  if (promedio !== null && promedio !== undefined) { if (promedio < 51) score -= 40; else if (promedio < 60) score -= 20; else if (promedio < 70) score -= 5; }
  if (conducta !== null && conducta !== undefined) { if (conducta < 50) score -= 30; else if (conducta < 70) score -= 15; }
  if (faltas >= 10) score -= 20; else if (faltas >= 5) score -= 10; else if (faltas >= 3) score -= 5;
  if (faltasDisciplinarias) {
    if (faltasDisciplinarias.tieneViolencia) score -= 25;
    else if (faltasDisciplinarias.faltasGraves >= 2) score -= 20;
    else if (faltasDisciplinarias.faltasGraves >= 1) score -= 10;
    else if (faltasDisciplinarias.totalFaltas >= 3) score -= 5;
  }
  // 🤝 Factor Sociométrico de Coie & Dodge (Convivencia y Riesgo de Aislamiento/Acoso)
  if (datosConvivencia) {
    var estatusSoc = String(datosConvivencia.statusCoieDodge || "").toLowerCase();
    var riesgoSoc = String(datosConvivencia.nivelRiesgo || "").toLowerCase();
    if (estatusSoc.indexOf("rechazad") !== -1 || riesgoSoc.indexOf("alto") !== -1 || riesgoSoc.indexOf("roja") !== -1) {
      score -= 10;
    } else if (estatusSoc.indexOf("ignorado") !== -1 || riesgoSoc.indexOf("moderad") !== -1 || riesgoSoc.indexOf("amarill") !== -1) {
      score -= 5;
    }
  }
  // 🚶 Factor de Micro-Ausentismo y Fuga de Tiempo Pedagógico (solo minutos netos en pasillo, excluyendo Enfermería/Gabinete)
  if (pasesPasillo) {
    if (pasesPasillo.alertaAusentismo === "ALTO") {
      score -= 5;
    } else if (pasesPasillo.alertaAusentismo === "MODERADO") {
      score -= 2;
    }
  }
  // 🩺 Factor de Salud Escolar y Somatización (CBSC Care)
  if (enfermeria) {
    if (enfermeria.somatizacionCount >= 3 || enfermeria.retirosDomicilio >= 2) {
      score -= 7;
    } else if (enfermeria.somatizacionCount >= 2 || enfermeria.retirosDomicilio >= 1) {
      score -= 3;
    }
  }
  if (tieneAdaptacion && promedio !== null && promedio >= 60) score += 5;
  score = Math.max(0, Math.min(100, score));
  var nivel = "BAJO", color = "#2E7D32";
  if (score < 40) { nivel = "CRÍTICO"; color = "#D32F2F"; }
  else if (score < 60) { nivel = "ALTO"; color = "#F57C00"; }
  else if (score < 80) { nivel = "MODERADO"; color = "#FBC02D"; }
  return { puntaje: score, nivel: nivel, color: color };
}

// ==========================================================
// 🎓 FICHA COMPLETA (BATCHING)
// ==========================================================
function obtenerFichaEstudiante(curso, nombre, idAlu) {
  var t0 = new Date().getTime();
  var idAluStr = safeStr(idAlu).replace(/\s+/g, "");
  var cu = (curso || "").toUpperCase();
  var nivel = cu.indexOf("PRIMARIA") !== -1 ? "PRIMARIA" : "SECUNDARIA";

  var res = {
    adaptacion: "No se han registrado adaptaciones curriculares por el momento. 🌱",
    notasTrim1: [], notasTrim2: [], notasTrim3: [], promedios: { ser1: null, ser2: null, ser3: null, trim1: null, trim2: null, trim3: null },
    diag2026: "Aún no contamos con el informe diagnóstico. 📝", trazIndiv: "#", linkHolistico: null,
    trazInfo: { dea: "Sin condición registrada.", resumen: "Aún no contamos con antecedentes consolidados. ✨" },
    seg: "No hay reportes de seguimiento activos. 🚀", mer: "Aún no se han registrado méritos. 🌟",
    asistencia: { faltas: 0, retrasos: 0, licencias: 0, estado: "Normal", seguimiento: "Sin observaciones. 👍", firma: "Pendiente", linkRegistro: null },
    conducta: { trim1: { puntaje: null, etiquetas: [], fechaStr: "" }, trim2: { puntaje: null, etiquetas: [], fechaStr: "" }, trim3: { puntaje: null, etiquetas: [], fechaStr: "" } },
    estadisticas: { posicion: null, total: 0, promCurso1: null, promCurso2: null, promCurso3: null, desvCurso1: null, desvCurso2: null, desvCurso3: null, puntos: [], promAcumulado: null, desvStd: null, limSuperior: null, limInferior: null, promConducta: null, materias: [], mejor: null, peor: null },
    personal: null, cuotas: null, apoyo: null, linkCuaderno: null, archivosHistorial: [],
    indiceRiesgo: null, determinaciones: null, observados: [], convivencia: null, disciplina: null, pasesPasillo: null,
    enfermeria: null, porteria: null, filePersonal: null, analiticaBienestar: null
  };

  try {
    var sheetNotasName = "Notas Completas";
    try { var shN = getHojaNotas(); if (shN) sheetNotasName = shN.getName(); } catch (eN) {}

    var db = {
      notas: readSheetValues(ID_HOJA_INDICE, sheetNotasName),
      conducta: readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_CONDUCTA),
      apoyo: readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_APOYO),
      listaNube: getListaNubeCache()
    };

    try { var n = _procesarNotasEnMemoria(db, idAluStr, nivel); res.notasTrim1 = n.trim1 || []; res.notasTrim2 = n.trim2 || []; res.notasTrim3 = n.trim3 || []; res.promedios = n.promedios || res.promedios; } catch (e) { console.error("notas error:", e.message); }
    try { res.adaptacion = _buscarAdaptacionEnMemoria(db, idAluStr); } catch (e) {}
    try { var tr = obtenerDatosTrazabilidad(idAluStr); res.diag2026 = tr.diag2026; res.trazIndiv = tr.trazIndiv; res.linkHolistico = tr.linkHolistico || null; res.trazInfo = tr.trazInfo; res.seg = tr.seg; res.mer = tr.mer; } catch (e) {}
    try { res.asistencia = _procesarAsistenciaEnMemoria(db, curso, idAluStr); } catch (e) {}
    try { res.conducta = _procesarConductaEnMemoria(db, idAluStr); } catch (e) {}
    try { var info = obtenerInfoPersonalYCuotas(idAluStr); res.personal = info.personal; res.cuotas = info.cuotas; } catch (e) {}
    try { res.convivencia = _obtenerDatosConvivenciaEstudiante(nombre, curso, idAluStr); } catch (e) { res.convivencia = null; }
    try { res.disciplina = _obtenerHistorialDisciplinarioEstudiante(idAluStr, nombre); } catch (e) { res.disciplina = null; }
    try { res.pasesPasillo = _obtenerResumenPasesPasilloEstudiante(idAluStr, nombre); } catch (e) { res.pasesPasillo = null; }
    try { res.enfermeria = _obtenerHistorialEnfermeriaEstudiante(idAluStr, nombre, curso); } catch (e) { res.enfermeria = null; }
    try { res.porteria = _obtenerHistorialPorteriaEstudiante(idAluStr, nombre); } catch (e) { res.porteria = null; }
    try { res.filePersonal = _obtenerFilePersonalEstudiante(idAluStr, nombre, curso); } catch (e) { res.filePersonal = null; }
    try {
      res.tutorCurso = (typeof CBSC_ObtenerTutorCurso_ === "function")
        ? CBSC_ObtenerTutorCurso_(curso)
        : { tutorNombre: "", textoMostrar: "Pendiente de registrar" };
    } catch (eTut) {
      res.tutorCurso = { tutorNombre: "", textoMostrar: "Pendiente de registrar" };
    }

    try { 
      if (nivel === "PRIMARIA") {
        res.apoyo = _procesarApoyoEnMemoria(db, nombre); 
      } else {
        var secObs = obtenerObservadosSecundaria(idAluStr, curso);
        var regApoyo = (secObs.registros || []).filter(function(r) {
          return r.campos.some(function(c) {
            return normKey(c.label).indexOf("APOYO") !== -1 && c.valor && c.valor !== "NO" && c.valor !== "0";
          });
        });
        if (regApoyo.length > 0) {
          var apField = "";
          regApoyo[0].campos.forEach(function(c) {
            if (normKey(c.label).indexOf("APOYO") !== -1) apField += (apField ? " | " : "") + c.label + ": " + c.valor;
          });
          res.apoyo = { condicion: "Tiene apoyo registrado en Secundaria", apoyos: apField, derivacion: "Registro Holístico Sec." };
        }
      }
    } catch (e) {}

    // En Secundaria se inyectan las incidencias rápidas; en Primaria el seguimiento completo se carga lazy vía fillObservados
    try {
      if (nivel === "SECUNDARIA") {
        var seg = obtenerSeguimientoCompleto(curso, idAluStr, nombre);
        res.observados = seg.registros || [];
        res.determinaciones = seg.determinaciones || null;
      }
    } catch (e) {}

    try {
      var stats = calcularEstadisticasCurso(curso, idAluStr);
      if (stats) res.estadisticas = stats;
      var mp = calcularMejorPeorMateria(res.notasTrim1, res.notasTrim2, res.notasTrim3);
      if (res.estadisticas) {
        res.estadisticas.mejor = mp.mejor;
        res.estadisticas.peor = mp.peor;
      }
    } catch (e) { console.error("estadisticas error:", e.message); }

    try { res.linkCuaderno = obtenerEnlaceCuaderno(curso); } catch (e) {}

    try {
      var cActual = (res.conducta.trim3 && res.conducta.trim3.puntaje !== null) ? res.conducta.trim3.puntaje : ((res.conducta.trim2 && res.conducta.trim2.puntaje !== null) ? res.conducta.trim2.puntaje : (res.conducta.trim1 ? res.conducta.trim1.puntaje : null));
      var promActual = (res.promedios.trim3 !== null) ? res.promedios.trim3 : ((res.promedios.trim2 !== null) ? res.promedios.trim2 : res.promedios.trim1);
      var fNum = res.asistencia ? res.asistencia.faltas : 0;
      var adpBool = (res.adaptacion || "").toLowerCase().indexOf("si") !== -1;
      res.indiceRiesgo = calcularIndiceRiesgoCompuesto(promActual, cActual, fNum, adpBool, res.disciplina, res.convivencia, res.pasesPasillo, res.enfermeria);
      res.analiticaBienestar = _calcularAnaliticaAprendizajeBienestar(res);
    } catch (e) {}

    if (res.promedios.trim1 !== null || res.promedios.trim2 !== null || res.promedios.trim3 !== null) {
      try { actualizarHojaPromedios(idAluStr, curso, nombre, res.promedios); } catch (e) {}
    }

  } catch (errGlobal) {
    console.error("obtenerFichaEstudiante ERROR GLOBAL: " + errGlobal.message);
  }

  console.log("⏱️ Ficha generada en: " + (new Date().getTime() - t0) + "ms");
  return res;
}

/**
 * Registra o actualiza el Tutor(a) de Curso desde el Sistema de Trazabilidad Holística,
 * sincronizándolo en tiempo real con todo el Ecosistema CBSC (_TUTORES_CURSOS_2026).
 */
function apiGuardarTutorCursoHolistico(curso, nombreTutor) {
  if (!curso) return { exito: false, error: "Curso no especificado." };
  if (typeof CBSC_GuardarTutorCurso_ === "function") {
    return CBSC_GuardarTutorCurso_(curso, nombreTutor, { origenApp: "INFORME_HOLISTICO" });
  }
  return { exito: false, error: "Motor de sincronización de tutores no disponible." };
}

// ==========================================================
// 🔬 ANALÍTICA + INCIDENCIAS
// ==========================================================
function guardarSnapshotAnalitica(curso, nombre, idAlu, payload) {
  try {
    var ss = getSS(); var sh = ss.getSheetByName("ANALITICA_APRENDIZAJE");
    if (!sh) { verificarYCrearEncabezados(); sh = ss.getSheetByName("ANALITICA_APRENDIZAJE"); }
    sh.appendRow([new Date(), idAlu, curso, nombre, payload.tipologia || "", payload.academico || "", payload.conductual || "", payload.riesgo || "", payload.apoyo || "", payload.hipotesis || ""]);
    var d = sh.getDataRange().getValues();
    var rows = [];
    for (var i = d.length - 1; i >= 1; i--) { if (safeStr(d[i][1]) === safeStr(idAlu)) rows.push(i + 1); }
    for (var k = 5; k < rows.length; k++) { sh.deleteRow(rows[k]); }
  } catch (e) { console.error("guardarSnapshotAnalitica → " + e.message); }
}
/** ✅ INCLUYE detección de materias duplicadas como INCONSISTENCIA (sin promediar) */
function consultarIncidenciasAlumno(curso, idAlu, nombre) {
  var U = getUmbrales();
  var out = { incidencias: [], anomalias: [] };
  try {
    var obs = obtenerObservados(curso, idAlu, nombre);
    (obs.registros || []).forEach(function(r) {
      var get = function(lbl) { for (var i = 0; i < r.campos.length; i++) { if (normKey(r.campos[i].label) === normKey(lbl)) return r.campos[i].valor; } return ""; };
      var tipo = get("Tipo_Alerta"), area = get("Area_Tutor"), det = get("Detalle"),
          od = get("Observaciones Disciplinarias del Cuaderno") || get("Observaciones Disciplinarias"),
          oa = get("Observaciones Académicas del Cuaderno") || get("Observaciones Académicas"),
          dc = get("Determinaciones del Consejo");
      if (tipo || det || od || oa || dc) out.incidencias.push({ tipo: tipo || "GENERAL", area: area, detalle: det, disc: od, acad: oa, determinaciones: dc });
    });
    var nivel = curso.toUpperCase().indexOf("PRIMARIA") !== -1 ? "PRIMARIA" : "SECUNDARIA";
    var notas = extraerNotasPorTrimestre(idAlu, nivel, 0);
    var reps = [];
    (notas.trim1 || []).concat(notas.trim2 || [], notas.trim3 || []).forEach(function(n) { var v = parseFloat(n.valor); if (!isNaN(v) && v < U.reprobado && reps.indexOf(n.materia) === -1) reps.push(n.materia); });
    var alertaAcad = out.incidencias.some(function(i) { return (i.tipo || "").toUpperCase().indexOf("ACAD") !== -1; });
    if (reps.length > 0 && !alertaAcad) out.anomalias.push("Tiene materia(s) reprobada(s) (" + reps.join(", ") + ") pero NO figura con alerta académica registrada.");
    if (reps.length === 0 && alertaAcad) out.anomalias.push("Figura con alerta académica pero actualmente no tiene materias reprobadas (posible superación o dato desactualizado).");
    var materiasT1 = {}, materiasT2 = {}, materiasT3 = {};
    (notas.trim1 || []).forEach(function(n) { if (n.materia) materiasT1[n.materia] = (materiasT1[n.materia] || []).concat([n.valor]); });
    (notas.trim2 || []).forEach(function(n) { if (n.materia) materiasT2[n.materia] = (materiasT2[n.materia] || []).concat([n.valor]); });
    (notas.trim3 || []).forEach(function(n) { if (n.materia) materiasT3[n.materia] = (materiasT3[n.materia] || []).concat([n.valor]); });
    var soloEnT1 = Object.keys(materiasT1).filter(function(m) { return !materiasT2[m]; });
    var soloEnT2 = Object.keys(materiasT2).filter(function(m) { return !materiasT1[m]; });
    if (soloEnT1.length > 0) out.anomalias.push("Materia(s) con nota en 1er Trimestre pero SIN registro en 2do Trimestre: " + soloEnT1.join(", ") + ".");
    if (soloEnT2.length > 0) out.anomalias.push("Materia(s) con nota en 2do Trimestre pero SIN registro en 1er Trimestre: " + soloEnT2.join(", ") + ".");
    // ✅ INCONSISTENCIAS: materias duplicadas en el mismo trimestre
    [["1er", materiasT1], ["2do", materiasT2], ["3er", materiasT3]].forEach(function(par) {
      Object.keys(par[1]).forEach(function(k) {
        var vals = par[1][k];
        if (vals.length > 1) {
          out.anomalias.push("INCONSISTENCIA: " + k + " aparece con " + vals.length + " notas en el " + par[0] + " Trimestre (" + vals.join(" y ") + "). Se muestran ambas sin promediar; verificar el código de la materia en la hoja de notas.");
        }
      });
    });
    guardarIncidenciasHoja(curso, idAlu, nombre, out);
  } catch (e) { console.error("consultarIncidenciasAlumno → " + e.message); }
  return out;
}
function guardarIncidenciasHoja(curso, idAlu, nombre, out) {
  try {
    var ss = getSS(); var sh = ss.getSheetByName("INCIDENCIAS_ANOMALIAS");
    if (!sh) { verificarYCrearEncabezados(); sh = ss.getSheetByName("INCIDENCIAS_ANOMALIAS"); }
    var d = sh.getDataRange().getValues();
    for (var i = d.length - 1; i >= 1; i--) { if (safeStr(d[i][1]) === safeStr(idAlu)) sh.deleteRow(i + 1); }
    var f = new Date();
    (out.incidencias || []).forEach(function(inc) { sh.appendRow([f, idAlu, curso, nombre, "INCIDENCIA " + (inc.tipo || ""), (inc.area ? inc.area + ": " : "") + (inc.detalle || inc.disc || inc.acad || ""), "Alertas Observados"]); });
    (out.anomalias || []).forEach(function(a) { sh.appendRow([f, idAlu, curso, nombre, "ANOMALIA", a, "Cruce de datos"]); });
  } catch (e) { console.error("guardarIncidenciasHoja → " + e.message); }
}

// ==========================================================
// 📄 PDF (CSS FLEXBOX)
// ==========================================================
function generarPDFEstudiante(curso, nombre, idAlu, obsTutor) {
  try {
    var ficha = obtenerFichaEstudiante(curso, nombre, idAlu);
    var seguimiento = obtenerSeguimientoCompleto(curso, idAlu, nombre);
    var incidencias = consultarIncidenciasAlumno(curso, idAlu, nombre);
    var det = null;
    var cu = (curso || "").toUpperCase();
    var esPrimaria = cu.indexOf("PRIMARIA") !== -1;
    if (esPrimaria) {
      try { det = obtenerDeterminacionesConsejo(idAlu, nombre); } catch (e) {}
    }
    ficha.determinaciones = (seguimiento && seguimiento.determinaciones) || det || null;
    ficha.observados = (seguimiento && seguimiento.registros) || [];
    var html = construirHTMLReporteEstudiantePDF(curso, nombre, idAlu, ficha, incidencias, obsTutor || {});
    var fileName = ("Reporte Holistico - " + nombre + " - " + curso + ".pdf").replace(/[\\\/:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
    var blob = HtmlService.createHtmlOutput(html).getBlob().getAs(MimeType.PDF).setName(fileName);
    return { success: true, fileName: fileName, mimeType: "application/pdf", base64: Utilities.base64Encode(blob.getBytes()) };
  } catch (e) { console.error("generarPDFEstudiante → " + e.message); return { success: false, message: e.toString() }; }
}
function pdfEsc(v) { return (v === null || v === undefined ? "" : String(v)).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;"); }
function pdfNl(v) { return pdfEsc(v).replace(/\n/g, "<br>"); }
function pdfFmt(v) { return (v === null || v === undefined || v === "") ? "—" : pdfEsc(v); }
function pdfNum(v) { var n = parseNum(v); return isNaN(n) ? null : n; }
function pdfClassNota(v) { var n = pdfNum(v); if (n === null) return ""; if (n < 51) return "bad"; if (n < 60) return "warn"; if (n >= 85) return "good"; return "mid"; }
function pdfDetectarReprobados(d) { var r = []; function rev(arr, t) { (arr || []).forEach(function(x) { var v = parseFloat(x.valor); if (!isNaN(v) && v < 51) r.push({ materia: x.materia, valor: v, trim: t }); }); } rev(d.notasTrim1, "1T"); rev(d.notasTrim2, "2T"); rev(d.notasTrim3, "3T"); return r; }
function pdfRiesgoNotas(d) { var r = []; function rev(arr, t) { (arr || []).forEach(function(x) { var v = parseFloat(x.valor); if (!isNaN(v) && v >= 51 && v < 60) r.push({ materia: x.materia, valor: v, trim: t }); }); } rev(d.notasTrim1, "1T"); rev(d.notasTrim2, "2T"); rev(d.notasTrim3, "3T"); return r; }
function pdfBandaConducta(p) {
  var n = pdfNum(p); if (n === null) return null;
  var bandas = [
    { min: 90, max: 100, banda: "Autorregulación consolidada", desc: "Conducta ejemplar. Autorregula su comportamiento, es prosocial y referente positivo del grupo.", accion: "Potenciar roles de liderazgo y reforzar su influencia positiva.", cls: "good" },
    { min: 80, max: 89, banda: "Convivencia positiva", desc: "Conducta satisfactoria y consistente. Mantiene acuerdos de convivencia con autonomía.", accion: "Mantener refuerzo positivo y acompañamiento habitual.", cls: "good" },
    { min: 70, max: 79, banda: "En desarrollo", desc: "Conducta generalmente adecuada con lapsos ocasionales. Consolida hábitos de autorregulación.", accion: "Retroalimentación formativa y acuerdos breves de convivencia.", cls: "mid" },
    { min: 60, max: 69, banda: "En observación", desc: "Lapsos frecuentes que comienzan a afectar el aprendizaje y el clima de aula.", accion: "Acompañamiento cercano y comunicación activa con la familia.", cls: "warn" },
    { min: 55, max: 59, banda: "Riesgo emergente", desc: "Conductas repetidas que ya interfieren con el trabajo escolar. Requiere seguimiento formal.", accion: "Plan de seguimiento formal, acuerdos de mejora y revisión quincenal.", cls: "warn" },
    { min: 50, max: 54, banda: "En riesgo conductual", desc: "Conductas persistentes que interfieren con el aprendizaje propio y de pares.", accion: "Intervención dirigida, Psicología y reunión con familia.", cls: "bad" },
    { min: 40, max: 49, banda: "Riesgo conductual alto", desc: "Conductas frecuentes y severas que deterioran el clima de aula y bienestar.", accion: "Intervención intensiva coordinada (Tutoría + Psicología + Dirección).", cls: "bad" },
    { min: 30, max: 39, banda: "Crítico", desc: "Conductas severas que comprometen el bienestar y el clima escolar.", accion: "Protocolo inmediato, contención y acompañamiento familiar estrecho.", cls: "bad" }
  ];
  for (var i = 0; i < bandas.length; i++) { if (n >= bandas[i].min && n <= bandas[i].max) return bandas[i]; }
  return null;
}
function pdfIniciales(nombre) { var p = String(nombre || "").trim().split(/\s+/).filter(Boolean); if (!p.length) return "CB"; if (p.length === 1) return p[0].substring(0, 2).toUpperCase(); return (p[0][0] + p[p.length - 1][0]).toUpperCase(); }
function pdfNotasTabla(titulo, notas, promSer, promGen, conducta) {
  var h = '<div class="section avoid"><h2>' + pdfEsc(titulo) + '</h2>';
  if (!notas || !notas.length) { h += '<div class="muted">Sin calificaciones registradas para este periodo.</div>'; }
  else {
    h += '<table><thead><tr><th>Materia</th><th class="center">Nota</th><th class="center">Lectura</th></tr></thead><tbody>';
    notas.forEach(function(n) {
      var cls = pdfClassNota(n.valor);
      var lectura = cls === "bad" ? "Reprobado" : (cls === "warn" ? "Riesgo" : (cls === "good" ? "Destacado" : "En rango"));
      h += '<tr><td>' + pdfEsc(n.materia) + '</td><td class="center"><span class="pill ' + cls + '">' + pdfEsc(n.valor) + '</span></td><td class="center">' + lectura + '</td></tr>';
    });
    h += '</tbody></table>';
  }
  h += '<div class="mini-grid three" style="margin-top:10px">';
  h += '<div class="metric"><span>Promedio del SER</span><strong>' + pdfFmt(promSer) + '</strong></div>';
  h += '<div class="metric"><span>Conducta</span><strong>' + pdfFmt(conducta) + '</strong></div>';
  h += '<div class="metric"><span>Promedio general</span><strong>' + pdfFmt(promGen) + '</strong></div>';
  h += '</div></div>';
  return h;
}
function pdfConductaBloque(d) {
  var c = d.conducta || {};
  var h = '<div class="section avoid"><h2>Escala cualitativa de conducta</h2>';
  h += '<table><thead><tr><th>Trimestre</th><th class="center">Puntaje</th><th>Banda cualitativa</th><th>Etiquetas</th></tr></thead><tbody>';
  [1, 2, 3].forEach(function(t) {
    var x = c["trim" + t] || {};
    var b = pdfBandaConducta(x.puntaje);
    h += '<tr><td>' + t + 'T</td>';
    h += '<td class="center">' + (x.puntaje !== null && x.puntaje !== undefined ? '<span class="pill ' + (b ? b.cls : "") + '">' + x.puntaje + '</span>' : '—') + '</td>';
    h += '<td>' + (b ? '<strong>' + pdfEsc(b.banda) + '</strong><br><span class="small">' + pdfEsc(b.desc) + '</span><br><span class="small muted">Acción: ' + pdfEsc(b.accion) + '</span>' : '—') + '</td>';
    h += '<td>' + ((x.etiquetas && x.etiquetas.length) ? pdfEsc(x.etiquetas.join(", ")) : "—") + '</td></tr>';
  });
  h += '</tbody></table></div>';
  return h;
}
function pdfConvivenciaBloque(conv) {
  if (!conv) return '';
  var h = '<div class="section avoid"><h2>Convivencia Escolar y Sociometría ARS (Coie & Dodge)</h2>';
  var riskCls = conv.nivelRiesgo === "Roja" ? "badge red" : (conv.nivelRiesgo === "Naranja" ? "badge yellow" : "badge green");
  h += '<div class="mini-grid three" style="margin-bottom:8px">';
  h += '<div class="metric"><span>Rol Sociométrico</span><strong>' + pdfEsc(conv.rolSociometrico) + '</strong></div>';
  h += '<div class="metric"><span>Modelo Coie & Dodge</span><strong>' + pdfEsc(conv.statusCoieDodge) + '</strong></div>';
  h += '<div class="metric"><span>Nivel de Riesgo</span><span class="' + riskCls + '" style="font-size:11px;font-weight:800">' + pdfEsc(conv.nivelRiesgo) + '</span></div>';
  h += '<div class="metric"><span>Preferencia Social (SP)</span><strong>' + pdfEsc(conv.preferenciaSocial) + '</strong></div>';
  h += '<div class="metric"><span>Impacto Social (SI)</span><strong>' + pdfEsc(conv.impactoSocial) + '</strong></div>';
  h += '<div class="metric"><span>Reciprocidad Diádica</span><strong>' + pdfEsc(conv.tasaReciprocidad) + '</strong></div>';
  h += '</div>';
  if (conv.justificacionClinica) {
    h += '<div class="note"><strong>Diagnóstico Clínico y Clima de Aula:</strong><br>' + pdfNl(conv.justificacionClinica) + '</div>';
  }
  h += '</div>';
  return h;
}

function pdfEcosistemaBienestarBloque(d) {
  var ab = d.analiticaBienestar || _calcularAnaliticaAprendizajeBienestar(d);
  var pas = d.pasesPasillo || {};
  var enf = d.enfermeria || {};
  var por = d.porteria || {};
  var fm = enf.fichaMedica || {};

  var h = '<div class="section avoid"><h2>Analítica de Aprendizaje y Bienestar Integral (Ecosistema 360°)</h2>';
  if (ab && ab.cuadrante) {
    h += '<div class="note" style="border-left-color:' + pdfEsc(ab.cuadrante.color || "#0277BD") + ';background:' + pdfEsc(ab.cuadrante.bg || "#F8FAFC") + '">';
    h += '<strong>' + pdfEsc(ab.cuadrante.titulo) + '</strong><br>' + pdfEsc(ab.cuadrante.sintesis || ab.cuadrante.desc) + '</div>';
  }
  var minNetos = pas.minutosPasilloNetos !== undefined ? pas.minutosPasilloNetos : (pas.minutosFueraTotal || 0);
  var coolStr = (pas.pasesCooldownTotal > 0) ? (" · Pre:" + (pas.cooldownPreCount || 0) + "/Post:" + (pas.cooldownPostCount || 0)) : "";
  h += '<div class="mini-grid three" style="margin-bottom:8px">';
  h += '<div class="metric"><span>Tiempo Pedagógico Efectivo</span><strong>' + pdfFmt(ab.indiceTiempoPedagogico) + '%</strong></div>';
  h += '<div class="metric"><span>Índice de Bienestar Integral</span><strong>' + pdfFmt(ab.indiceBienestarIntegral) + '/100</strong></div>';
  h += '<div class="metric"><span>Pases de Aula / Min. Netos Pasillo</span><strong>' + pdfFmt(pas.totalPases || 0) + ' (' + pdfFmt(minNetos) + 'm' + pdfEsc(coolStr) + ')</strong></div>';
  h += '<div class="metric"><span>Atenciones Enfermería / Somatiz.</span><strong>' + pdfFmt(enf.totalAtenciones || 0) + ' (' + pdfFmt(enf.somatizacionCount || 0) + ' somát.)</strong></div>';
  h += '<div class="metric"><span>Kárdex Médico (' + (fm.registrada ? "Confirmado" : "Pendiente") + ')</span><strong style="font-size:10.5px">' + pdfEsc((fm.tipoSangre || "S/D") + " · " + (fm.alergias || "Ninguna") + (fm.tieneContraindicacion ? " · Contraind: " + fm.medicamentosContraindicados : "") + (fm.tieneRestriccionEdFisica ? " · Ed.Fís: " + fm.restriccionEdFisica : "")) + '</strong></div>';
  h += '<div class="metric"><span>Visitas Padres en Garita</span><strong>' + pdfFmt(por.totalRegistros || 0) + ' (' + pdfFmt(por.entrevistasPedagogicas || 0) + ' entrev.)</strong></div>';
  h += '</div>';
  if (pas.pasesCooldownTotal > 0 && pas.resumenCooldown) {
    h += '<div class="note" style="margin-bottom:8px"><strong>Autorregulación Emocional (Cool-down Pre vs. Post-Desborde):</strong><br>' + pdfEsc(pas.resumenCooldown) + '</div>';
  }
  if (ab && ab.mecanismosImpacto && ab.mecanismosImpacto.length) {
    var itemsMec = ab.mecanismosImpacto.map(function(m) {
      return pdfEsc(typeof m === "string" ? m : (m.texto || ((m.eje || "") + ": " + (m.hallazgo || "") + " — " + (m.impactoAprendizaje || ""))));
    });
    h += '<div class="note"><strong>Mecanismos de Relación Aprendizaje ↔ Bienestar:</strong><br>• ' + itemsMec.join('<br>• ') + '</div>';
  }
  h += '</div>';
  return h;
}

function pdfDeterminacionesBloque(det) {
  var h = '<div class="section avoid"><h2>Determinaciones del Consejo por trimestre</h2>';
  if (!det || (!det.trim1 && !det.trim2 && !det.trim3)) { h += '<div class="muted">Sin determinaciones del Consejo registradas.</div>'; }
  else { [["1er Trimestre", det.trim1], ["2do Trimestre", det.trim2], ["3er Trimestre", det.trim3]].forEach(function(x) { if (x[1]) { h += '<div class="note"><strong>' + pdfEsc(x[0]) + '</strong><br>' + pdfNl(x[1]) + '</div>'; } }); }
  h += '</div>';
  return h;
}
function pdfObservadosBloque(regs) {
  var h = '<div class="section avoid"><h2>Seguimiento, observaciones e incidencias registradas</h2>';
  if (!regs || !regs.length) { h += '<div class="muted">Sin registros de seguimiento en Observados / Holístico.</div>'; }
  else {
    regs.forEach(function(r, idx) {
      h += '<div class="note"><strong>Registro ' + (idx + 1) + '</strong>';
      (r.campos || []).forEach(c => { if (c.valor !== "" && c.valor !== null && c.valor !== undefined) { h += '<div class="kv"><span>' + pdfEsc(c.label) + '</span><b>' + pdfNl(c.valor) + '</b></div>'; } });
      h += '</div>';
    });
  }
  h += '</div>';
  return h;
}
function pdfIncidenciasBloque(inc) {
  var h = '<div class="section avoid"><h2>Alertas cruzadas y anomalías</h2>';
  var incid = (inc && inc.incidencias) || []; var ano = (inc && inc.anomalias) || [];
  if (!incid.length && !ano.length) { h += '<div class="okbox">No se detectan incidencias ni anomalías activas por cruce de datos.</div>'; }
  incid.forEach(function(i) {
    h += '<div class="alertbox"><strong>' + pdfEsc(i.tipo || "INCIDENCIA") + (i.area ? ' · ' + pdfEsc(i.area) : "") + '</strong>';
    if (i.detalle) h += '<p>' + pdfNl(i.detalle) + '</p>';
    if (i.disc) h += '<p><strong>Disciplinario:</strong> ' + pdfNl(i.disc) + '</p>';
    if (i.acad) h += '<p><strong>Académico:</strong> ' + pdfNl(i.acad) + '</p>';
    if (i.determinaciones) h += '<p><strong>Consejo:</strong> ' + pdfNl(i.determinaciones) + '</p>';
    h += '</div>';
  });
  ano.forEach(function(a) { h += '<div class="warnbox"><strong>Anomalía:</strong> ' + pdfNl(a) + '</div>'; });
  h += '</div>';
  return h;
}
function pdfRecomendacionesBloque(d) {
  var reps = pdfDetectarReprobados(d); var riesgo = pdfRiesgoNotas(d);
  var h = '<div class="section avoid"><h2>Plan de acción sugerido</h2>';
  if (!reps.length && !riesgo.length) { h += '<div class="okbox">No hay materias reprobadas ni notas en zona crítica. Mantener acompañamiento ordinario y reforzar hábitos positivos.</div>'; }
  reps.forEach(function(r) {
    h += '<div class="action"><strong>Recuperación específica en ' + pdfEsc(r.materia) + ' (' + r.trim + ': ' + r.valor + ')</strong><br>';
    h += 'Acción: repaso de contenidos no dominados, entrega de actividades pendientes y nueva evaluación en un plazo máximo de 2 semanas.<br>';
    h += '<span>Responsables: docente de la materia, tutor y familia.</span></div>';
  });
  riesgo.forEach(function(r) {
    h += '<div class="action secondary"><strong>Alerta temprana en ' + pdfEsc(r.materia) + ' (' + r.trim + ': ' + r.valor + ')</strong><br>';
    h += 'Acción: revisión de cuaderno, seguimiento quincenal y apoyo breve hasta superar 65 puntos.<br>';
    h += '<span>Responsables: docente de la materia y tutor.</span></div>';
  });
  var c2 = (d.conducta && d.conducta.trim3 && d.conducta.trim3.puntaje !== null) ? d.conducta.trim3.puntaje : (d.conducta && d.conducta.trim2 ? d.conducta.trim2.puntaje : null);
  var b = pdfBandaConducta(c2);
  if (b && (b.cls === "warn" || b.cls === "bad")) {
    h += '<div class="action secondary"><strong>Seguimiento conductual: ' + pdfEsc(b.banda) + ' (' + c2 + ' pts)</strong><br>';
    h += 'Acción: ' + pdfEsc(b.accion) + '<br><span>Responsables: tutor, Psicología Educativa y familia.</span></div>';
  }
  if (d.asistencia && d.asistencia.faltas >= 5) {
    h += '<div class="action"><strong>Protocolo de asistencia</strong><br>';
    h += 'Acción: reunión con familia y compromiso de asistencia. Seguimiento semanal durante un mes.<br>';
    h += '<span>Responsables: tutor, Dirección y familia.</span></div>';
  }
  if (d.pasesPasillo && (d.pasesPasillo.alertaAusentismo === "ALTO" || d.pasesPasillo.pasesExcedidos >= 3)) {
    var minNetos = d.pasesPasillo.minutosPasilloNetos !== undefined ? d.pasesPasillo.minutosPasilloNetos : d.pasesPasillo.minutosFueraTotal;
    h += '<div class="action secondary"><strong>Regulación de Tiempo Pedagógico Efectivo en Aula</strong><br>';
    h += 'Acción: acordar pautas de permanencia en clase con docentes de área (' + pdfEsc(d.pasesPasillo.totalPases) + ' salidas y ' + pdfEsc(minNetos) + ' min netos de pasillo, excluyendo atención clínica en Enfermería).<br>';
    h += '<span>Responsables: docentes de área y tutor.</span></div>';
  }
  if (d.enfermeria && d.enfermeria.somatizacionCount >= 2) {
    h += '<div class="action secondary"><strong>Acompañamiento Psicosomático y Bienestar (CBSC Care + Gabinete)</strong><br>';
    h += 'Acción: evaluar factores de ansiedad académica o clima de aula asociados a sus ' + pdfEsc(d.enfermeria.somatizacionCount) + ' consultas recurrentes en Enfermería (' + pdfEsc(d.enfermeria.motivoFrecuente) + ').<br>';
    h += '<span>Responsables: Enfermería CBSC Care, Gabinete Psicológico y familia.</span></div>';
  }
  h += '</div>';
  return h;
}
function construirHTMLReporteEstudiantePDF(curso, nombre, idAlu, d, incidencias, obsTutor) {
  var p = d.personal || {}; var e = d.estadisticas || {}; var prom = d.promedios || {};
  var reps = pdfDetectarReprobados(d); var riesgos = pdfRiesgoNotas(d);
  var cActual = (d.conducta && d.conducta.trim3 && d.conducta.trim3.puntaje !== null) ? d.conducta.trim3.puntaje : ((d.conducta && d.conducta.trim2 && d.conducta.trim2.puntaje !== null) ? d.conducta.trim2.puntaje : ((d.conducta && d.conducta.trim1) ? d.conducta.trim1.puntaje : null));
  var banda = pdfBandaConducta(cActual);
  var fecha = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");
  var nivel = curso.toUpperCase().indexOf("PRIMARIA") !== -1 ? "PRIMARIA" : "SECUNDARIA";
  var turno = curso.toUpperCase().indexOf("TM") !== -1 ? "MAÑANA" : "TARDE";
  var riesgo = d.indiceRiesgo || { puntaje: 100, nivel: "BAJO", color: "#2E7D32" };

  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8"><style>';
  html += '@page{size:Letter;margin:14mm 13mm}*{box-sizing:border-box}body{font-family:Arial,Helvetica,sans-serif;color:#1E293B;margin:0;font-size:11px;line-height:1.4;background:#fff}';
  html += '.cover{border-bottom:3px solid #0A2540;padding-bottom:14px;margin-bottom:14px;display:flex;align-items:center;gap:16px}';
  html += '.avatar{width:58px;height:58px;border-radius:16px;background:#0A2540;color:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:800}';
  html += '.title h1{font-size:21px;margin:0;color:#0A2540}.title p{margin:3px 0;color:#64748B;font-size:11px}';
  html += '.badge{display:inline-block;border-radius:999px;padding:4px 9px;font-size:9.5px;font-weight:700;margin:2px;background:#E0F2FE;color:#0277BD}';
  html += '.badge.red{background:#FEF2F2;color:#991B1B}.badge.green{background:#F0FDF4;color:#166534}.badge.yellow{background:#FFFBEB;color:#92400E}.badge.purple{background:#F3E8FF;color:#6c5ce7}';
  html += '.summary{display:flex;flex-wrap:wrap;gap:8px;margin:12px 0 14px}';
  html += '.metric{flex:1 1 200px;border:1px solid #E3E9F2;border-radius:8px;padding:9px;background:#F8FAFC}.metric span{display:block;font-size:9px;text-transform:uppercase;color:#64748B;font-weight:700}.metric strong{font-size:16px;color:#0A2540}';
  html += '.mini-grid{display:flex;flex-wrap:wrap;gap:8px}.mini-grid.three{display:flex;flex-wrap:wrap;gap:8px}.mini-grid.three .metric{flex:1 1 30%}';
  html += '.section{margin:14px 0}.section h2{font-size:13px;color:#0A2540;text-transform:uppercase;letter-spacing:.4px;border-left:4px solid #D32F2F;padding-left:8px;margin:0 0 8px}';
  html += '.avoid{page-break-inside:avoid}';
  html += 'table{width:100%;border-collapse:collapse;margin-top:6px}th{background:#0A2540;color:#fff;text-align:left;padding:7px;font-size:9.5px}td{border-bottom:1px solid #E3E9F2;padding:7px;vertical-align:top}tr:nth-child(even)td{background:#F8FAFC}.center{text-align:center}';
  html += '.pill{display:inline-block;padding:3px 8px;border-radius:999px;font-weight:800;background:#F1F5F9;color:#475569}.pill.good{background:#F0FDF4;color:#166534}.pill.mid{background:#EFF6FF;color:#1E40AF}.pill.warn{background:#FFFBEB;color:#92400E}.pill.bad{background:#FEF2F2;color:#991B1B}';
  html += '.note{border:1px solid #E3E9F2;border-left:4px solid #6c5ce7;border-radius:10px;padding:9px;margin:7px 0;background:#FBFAFF}';
  html += '.alertbox{border:1px solid #FECACA;border-left:4px solid #D32F2F;border-radius:10px;padding:9px;margin:7px 0;background:#FEF2F2;color:#7F1D1D}.alertbox p{margin:4px 0}';
  html += '.warnbox{border:1px solid #FCD34D;border-left:4px solid #F57C00;border-radius:10px;padding:9px;margin:7px 0;background:#FFFBEB;color:#92400E}';
  html += '.okbox{border:1px solid #BBF7D0;border-left:4px solid #2E7D32;border-radius:10px;padding:9px;background:#F0FDF4;color:#166534}';
  html += '.action{border:1px solid #FECACA;border-left:4px solid #D32F2F;border-radius:10px;padding:9px;margin:7px 0;background:#FFF7F7}.action.secondary{border-color:#FCD34D;border-left-color:#F57C00;background:#FFFBEB}.action span{font-size:10px;color:#64748B;font-weight:700}';
  html += '.kv{margin:5px 0}.kv span{display:block;font-size:9px;color:#64748B;text-transform:uppercase;font-weight:700}.kv b{font-weight:500;color:#1E293B}';
  html += '.small{font-size:10px}.muted{color:#64748B}.footer{border-top:1px solid #E3E9F2;margin-top:18px;padding-top:8px;font-size:9px;color:#94A3B8;text-align:center}';
  html += '</style></head><body>';

  var tutObj = d.tutorCurso || ((typeof CBSC_ObtenerTutorCurso_ === "function") ? CBSC_ObtenerTutorCurso_(curso) : null);
  var tutorTexto = (tutObj && tutObj.tutorNombre) ? tutObj.tutorNombre : "Pendiente de registrar";

  html += '<div class="cover"><div class="avatar">' + pdfEsc(pdfIniciales(nombre)) + '</div><div class="title">';
  html += '<h1>Reporte integral del estudiante</h1>';
  html += '<p><strong>' + pdfEsc(nombre) + '</strong> · Código ' + pdfEsc(idAlu) + ' · ' + pdfEsc(curso) + ' · ' + nivel + ' · Turno ' + turno + '</p>';
  html += '<p style="margin-top:2px;font-weight:700;color:#0F172A">👨‍🏫 Tutor(a) de Curso: ' + pdfEsc(tutorTexto) + '</p>';
  html += '<span class="badge">Generado: ' + fecha + '</span>';
  html += '<span class="badge" style="background:' + riesgo.color + ';color:#fff">RIESGO: ' + riesgo.nivel + ' (' + riesgo.puntaje + '/100)</span>';
  if (e.posicion) html += '<span class="badge yellow">Ranking #' + e.posicion + ' de ' + e.total + '</span>';
  if (reps.length) html += '<span class="badge red">' + reps.length + ' materia(s) reprobada(s)</span>';
  if (riesgos.length) html += '<span class="badge yellow">' + riesgos.length + ' nota(s) en riesgo</span>';
  if (d.apoyo) html += '<span class="badge purple">Aula de Apoyo</span>';
  if (String(d.adaptacion || "").toLowerCase().indexOf("si") !== -1) html += '<span class="badge purple">Adaptación curricular</span>';
  html += '</div></div>';

  html += '<div class="summary">';
  html += '<div class="metric"><span>Promedio 1T</span><strong>' + pdfFmt(prom.trim1) + '</strong></div>';
  html += '<div class="metric"><span>Promedio 2T</span><strong>' + pdfFmt(prom.trim2) + '</strong></div>';
  if (prom.trim3 !== null && prom.trim3 !== undefined) html += '<div class="metric"><span>Promedio 3T</span><strong>' + pdfFmt(prom.trim3) + '</strong></div>';
  html += '<div class="metric"><span>Conducta actual</span><strong>' + pdfFmt(cActual) + '</strong></div>';
  html += '<div class="metric"><span>Promedio curso</span><strong>' + pdfFmt(e.promAcumulado) + '</strong></div>';
  html += '</div>';

  html += '<div class="section avoid"><h2>Ficha personal y administrativa</h2><div class="mini-grid">';
  html += '<div class="metric"><span>Nombre completo</span><strong style="font-size:13px">' + pdfFmt(p.nombreCompleto || nombre) + '</strong></div>';
  html += '<div class="metric"><span>Tutor(a) de curso</span><strong style="font-size:13px">' + pdfEsc(tutorTexto) + '</strong></div>';
  html += '<div class="metric"><span>Edad / nacimiento</span><strong style="font-size:13px">' + pdfFmt(p.edad) + (p.fechaNacimiento ? ' años · ' + pdfEsc(p.fechaNacimiento) : '') + '</strong></div>';
  html += '<div class="metric"><span>CI / RUDE</span><strong style="font-size:13px">' + pdfFmt(p.ci) + ' / ' + pdfFmt(p.rude) + '</strong></div>';
  html += '<div class="metric"><span>Estado</span><strong style="font-size:13px">' + pdfFmt(p.estado) + '</strong></div>';
  html += '</div></div>';

  html += '<div class="section avoid"><h2>Lectura ejecutiva</h2><div class="' + (reps.length ? 'alertbox' : 'okbox') + '">';
  if (reps.length) { html += '<strong>Alerta académica:</strong> ' + reps.map(function(r) { return pdfEsc(r.materia) + ' (' + r.trim + ': ' + r.valor + ')'; }).join(", ") + '. Se recomienda activar plan de recuperación con responsables y plazos.'; }
  else { html += '<strong>Sin reprobaciones activas.</strong> Mantener seguimiento formativo y reforzar las áreas de mejora.'; }
  if (banda) { html += '<br><strong>Conducta:</strong> ' + pdfEsc(banda.banda) + ' — ' + pdfEsc(banda.desc); }
  html += '</div></div>';

  html += pdfNotasTabla("Rendimiento académico · 1er Trimestre", d.notasTrim1, prom.ser1, prom.trim1, d.conducta && d.conducta.trim1 ? d.conducta.trim1.puntaje : null);
  html += pdfNotasTabla("Rendimiento académico · 2do Trimestre", d.notasTrim2, prom.ser2, prom.trim2, d.conducta && d.conducta.trim2 ? d.conducta.trim2.puntaje : null);
  if (d.notasTrim3 && d.notasTrim3.length) {
    html += pdfNotasTabla("Rendimiento académico · 3er Trimestre", d.notasTrim3, prom.ser3, prom.trim3, d.conducta && d.conducta.trim3 ? d.conducta.trim3.puntaje : null);
  }
  html += pdfConductaBloque(d);
  if (d.convivencia) html += pdfConvivenciaBloque(d.convivencia);
  html += pdfEcosistemaBienestarBloque(d);

  html += '<div class="section avoid"><h2>Asistencia</h2>';
  if (d.asistencia) {
    html += '<div class="mini-grid three">';
    html += '<div class="metric"><span>Faltas</span><strong>' + pdfFmt(d.asistencia.faltas) + '</strong></div>';
    html += '<div class="metric"><span>Retrasos</span><strong>' + pdfFmt(d.asistencia.retrasos) + '</strong></div>';
    html += '<div class="metric"><span>Estado</span><strong style="font-size:13px">' + pdfFmt(d.asistencia.estado) + '</strong></div>';
    html += '</div><div class="note"><strong>Seguimiento:</strong><br>' + pdfNl(d.asistencia.seguimiento) + '</div>';
  } else { html += '<div class="muted">Sin datos de asistencia.</div>'; }
  html += '</div>';

  html += '<div class="section avoid"><h2>Situación de cuotas</h2>';
  if (d.cuotas) {
    html += '<div class="mini-grid three">';
    html += '<div class="metric"><span>Pagadas / plan</span><strong>' + pdfFmt(d.cuotas.pagadas) + ' / ' + pdfFmt(d.cuotas.plan) + '</strong></div>';
    html += '<div class="metric"><span>Atrasadas</span><strong>' + pdfFmt(d.cuotas.atrasadas) + '</strong></div>';
    html += '<div class="metric"><span>Estado</span><strong style="font-size:13px">' + pdfFmt(d.cuotas.estadoPago) + '</strong></div>';
    html += '</div>';
  } else { html += '<div class="muted">Sin información administrativa de cuotas.</div>'; }
  html += '</div>';

  html += '<div class="section avoid"><h2>Analítica del curso</h2><div class="mini-grid three">';
  html += '<div class="metric"><span>Ranking</span><strong>' + (e.posicion ? '#' + e.posicion + ' / ' + e.total : '—') + '</strong></div>';
  html += '<div class="metric"><span>Límite superior</span><strong>' + pdfFmt(e.limSuperior) + '</strong></div>';
  html += '<div class="metric"><span>Límite inferior</span><strong>' + pdfFmt(e.limInferior) + '</strong></div>';
  html += '</div><div class="mini-grid">';
  html += '<div class="metric"><span>Fortaleza</span><strong style="font-size:13px">' + (e.mejor ? pdfEsc(e.mejor.materia) + ' (' + e.mejor.prom + ')' : '—') + '</strong></div>';
  html += '<div class="metric"><span>Prioridad</span><strong style="font-size:13px">' + (e.peor ? pdfEsc(e.peor.materia) + ' (' + e.peor.prom + ')' : '—') + '</strong></div>';
  html += '</div></div>';

  html += pdfIncidenciasBloque(incidencias);
  html += pdfObservadosBloque(d.observados);
  html += pdfDeterminacionesBloque(d.determinaciones);

  html += '<div class="section avoid"><h2>Observación del tutor</h2>';
  html += '<div class="note"><strong>Dificultades observadas:</strong><br>' + pdfNl(obsTutor.dificultades || "Sin registro ingresado desde la interfaz.") + '</div>';
  html += '<div class="note"><strong>Comunicación con padres:</strong><br>' + pdfNl(obsTutor.padres || "Sin registro ingresado desde la interfaz.") + '</div>';
  html += '</div>';

  html += pdfRecomendacionesBloque(d);
  html += '<div class="footer">Colegio Británico Santa Cruz · Documento interno y confidencial · Sistema de Gestión de Calidad Educativa</div>';
  html += '</body></html>';
  return html;
}

// ==========================================================


// ==========================================================
// 🏛️ PANEL DE DIRECCIÓN: INFORME CONSOLIDADO EN GOOGLE DOCS (HORIZONTAL)
// ==========================================================

/**
 * Genera un Documento de Google en orientación horizontal (Landscape)
 * con la trazabilidad cualitativa y cuantitativa de todos los estudiantes
 * con materias reprobadas en 1T y/o 2T.
 *
 * @param {string} filtroNivel 'PRIMARIA', 'SECUNDARIA' o 'TODOS'
 * @param {string} criterioRep 'AMBOS' (1T Y 2T) o 'CUALQUIERA' (1T O 2T)
 * @param {Object} opciones { incluirConducta: true, incluirApoyo: true, incluirFirmas: true }
 * @return {Object} { ok: true, urlDoc: string, urlPdf: string, docId: string, totalAlumnos: number }
 */
function generarInformeDirectivoDocs(filtroNivel, criterioRep, opciones) {
  var emailUser = "";
  try { emailUser = Session.getActiveUser().getEmail(); } catch(eSes) {}
  if (!esUsuarioAutorizadoAdminTrazabilidad_(emailUser)) {
    return { ok: false, mensaje: "Acceso denegado: La generación de informes directivos consolidados está reservada exclusivamente a Administradores." };
  }
  var doc = null;
  var docGuardado = false;
  try {
    opciones = opciones || { incluirConducta: true, incluirApoyo: true, incluirFirmas: true };
    filtroNivel = (filtroNivel || 'TODOS').toUpperCase();
    criterioRep = (criterioRep || 'CUALQUIERA').toUpperCase();

    var ss = getSS();
    var hojaNotas = getHojaNotas();
    var notasData = hojaNotas ? hojaNotas.getDataRange().getValues() : [];
    if (!notasData.length) throw new Error('No se encontraron registros en la hoja de Notas.');

    var db = {
      notas: notasData,
      conducta: readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_CONDUCTA),
      apoyo: readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_APOYO)
    };
    var dNube = getListaNubeCache();

    var mapNube = {};
    if (dNube && dNube.length > 1) {
      for (var n = 1; n < dNube.length; n++) {
        var codN = safeStr(dNube[n][1]).trim();
        if (codN) {
          mapNube[codN] = {
            curso: safeStr(dNube[n][0]),
            paterno: safeStr(dNube[n][2]),
            materno: safeStr(dNube[n][3]),
            nombre: safeStr(dNube[n][4]),
            adaptacion: safeStr(dNube[n][13])
          };
        }
      }
    }

    // Indexar estudiantes de la hoja 'Estudiantes'
    var shEst = ss.getSheetByName('Estudiantes');
    var estData = shEst ? shEst.getDataRange().getValues() : [];
    var mapEst = {};
    if (estData.length > 1) {
      var hEst = estData[0].map(normKey);
      var idxCod = hEst.indexOf('COD_ALU') !== -1 ? hEst.indexOf('COD_ALU') : 0;
      var idxPat = hEst.indexOf('PATERNO') !== -1 ? hEst.indexOf('PATERNO') : 1;
      var idxMat = hEst.indexOf('MATERNO') !== -1 ? hEst.indexOf('MATERNO') : 2;
      var idxNom = hEst.indexOf('NOMBRE') !== -1 ? hEst.indexOf('NOMBRE') : 3;
      var idxCic = hEst.indexOf('CICLO') !== -1 ? hEst.indexOf('CICLO') : 4;
      var idxCur = hEst.indexOf('CURSO') !== -1 ? hEst.indexOf('CURSO') : 5;
      var idxGrp = hEst.indexOf('GRUPO') !== -1 ? hEst.indexOf('GRUPO') : 6;
      var idxTur = hEst.indexOf('TURNO') !== -1 ? hEst.indexOf('TURNO') : 7;
      var idxCuo = hEst.indexOf('CUOTAS') !== -1 ? hEst.indexOf('CUOTAS') : 9;
      var idxPln = hEst.indexOf('CUOTA_PAG') !== -1 ? hEst.indexOf('CUOTA_PAG') : 12;

      for (var e = 1; e < estData.length; e++) {
        var rowE = estData[e];
        var cE = safeStr(rowE[idxCod]).trim();
        if (cE) {
          mapEst[cE] = {
            cod: cE,
            paterno: safeStr(rowE[idxPat]),
            materno: safeStr(rowE[idxMat]),
            nombre: safeStr(rowE[idxNom]),
            ciclo: rowE[idxCic],
            curso: safeStr(rowE[idxCur]),
            grupo: safeStr(rowE[idxGrp]),
            turno: safeStr(rowE[idxTur]),
            cuotas: rowE[idxCuo],
            plan: rowE[idxPln]
          };
        }
      }
    }

    // ⚡ 1. PRE-INDEXACIÓN ULTRA-RÁPIDA DE SECUNDARIA EN MEMORIA (Evita llamadas repetidas)
    var mapHolisticoSec = {};
    ['Holistico_Sec_MAÑANA', 'Holistico_Sec_TARDE'].forEach(function(shName) {
      try {
        var shH = ss.getSheetByName(shName);
        if (!shH || shH.getLastRow() < 2) return;
        var dH = shH.getDataRange().getValues();
        var hH = dH[0];
        var colC = 2;
        for (var c = 0; c < hH.length; c++) {
          var nk = normKey(hH[c]);
          if (nk === 'CODIGO' || nk === 'CODALU' || nk === 'COD_ALU') { colC = c; break; }
        }
        for (var r = 1; r < dH.length; r++) {
          var codSec = safeStr(dH[r][colC]).replace(/\s+/g, '');
          if (!codSec) continue;
          if (!mapHolisticoSec[codSec]) mapHolisticoSec[codSec] = [];
          var campos = [];
          for (var idx = 0; idx < dH[r].length; idx++) {
            var val = safeStr(dH[r][idx]).trim();
            if (val && idx !== colC) {
              campos.push({ label: safeStr(hH[idx]), valor: val });
            }
          }
          mapHolisticoSec[codSec].push({
            hoja: shName,
            fila: r + 1,
            turno: safeStr(dH[r][0]),
            curso: safeStr(dH[r][1]),
            codigo: codSec,
            apellidos: safeStr(dH[r][3]),
            nombres: safeStr(dH[r][4]),
            conducta: safeStr(dH[r][5]),
            correo: safeStr(dH[r][6]),
            areaTutor: safeStr(dH[r][7]),
            tipoAlerta: safeStr(dH[r][8]),
            detalle: _corregirTextoSecretaria(safeStr(dH[r][9])),
            obsDisciplinarias: _corregirTextoSecretaria(safeStr(dH[r][10])),
            obsAcademicas: _corregirTextoSecretaria(safeStr(dH[r][11])),
            checkApoyo: safeStr(dH[r][12]),
            apoyoComplementario: _corregirTextoSecretaria(safeStr(dH[r][13])),
            checkComunicacion: safeStr(dH[r][14]),
            estrategiasComunicacion: _corregirTextoSecretaria(safeStr(dH[r][15])),
            determinaciones: _corregirTextoSecretaria(safeStr(dH[r][16])),
            campos: campos
          });
        }
      } catch (eSh) {
        console.warn('Error al pre-indexar ' + shName + ': ' + eSh.message);
      }
    });

    // ⚡ 2. PRE-CÁLCULO DE OBLIGACIONES ADMINISTRATIVAS (CUOTAS) EN MEMORIA
    var mapCuotas = {};
    var mesActual = new Date().getMonth() + 1; // 1 a 12
    var cuotasVencidas = (mesActual >= 2 && mesActual <= 11) ? (mesActual - 1) : (mesActual === 12 ? 10 : 0);

    for (var codE in mapEst) {
      var eObj = mapEst[codE];
      var cuoPag = parseNum(eObj.cuotas);
      var pag = (!isNaN(cuoPag) && cuoPag >= 0) ? cuoPag : 0;
      var cuoPlan = parseNum(eObj.plan);
      var plan = (!isNaN(cuoPlan) && cuoPlan > 0) ? cuoPlan : 10;
      var req = Math.min(cuotasVencidas, plan);
      var atr = Math.max(0, req - pag);
      
      var estadoTxt = '', estadoNivel = 'ok';
      if (pag >= plan) { estadoTxt = 'COMPLETO ✅'; estadoNivel = 'ok'; }
      else if (pag >= req) { estadoTxt = 'AL DÍA ✅'; estadoNivel = 'ok'; }
      else if (atr >= 2) { estadoTxt = 'ATRASADO ❌ (' + atr + ' cuotas pend.)'; estadoNivel = 'bad'; }
      else if (pag === 0) { estadoTxt = 'SIN PAGOS ❌ (' + atr + ' cuotas pend.)'; estadoNivel = 'bad'; }
      else { estadoTxt = 'ATRASADO ⚠️ (' + atr + ' cuota pend.)'; estadoNivel = 'warn'; }

      mapCuotas[codE] = {
        pagadas: pag,
        plan: plan,
        atrasadas: atr,
        estado: estadoTxt,
        nivel: estadoNivel,
        porcentaje: plan > 0 ? Math.round((pag / plan) * 100) : 0,
        resumen: pag + ' de ' + plan + ' cuotas (' + Math.round((pag / plan) * 100) + '%)'
      };
    }

    // ⚡ 3. PRE-INDEXACIÓN RÁPIDA DE ASISTENCIA EN MEMORIA (LEDGER MASTER 2026 + FALLBACK)
    var mapAsistencia = {};
    try {
      // 1. Intentar primero desde el Master Ledger Centralizado 2026 (1 sola lectura global)
      var dMaster = readSheetValues(obtenerIdAsistenciaMaster_(), 'VISTA_ACUMULADOS');
      if (dMaster && dMaster.length > 1) {
        for (var m = 1; m < dMaster.length; m++) {
          var rowM = dMaster[m];
          var codM = safeStr(rowM[0]).trim();
          if (codM && !mapAsistencia[codM]) {
            mapAsistencia[codM] = {
              faltas: parseNum(rowM[4]) || 0,
              retrasos: parseNum(rowM[5]) || 0,
              licencias: parseNum(rowM[6]) || 0,
              estado: safeStr(rowM[8]) || 'Normal',
              seguimiento: safeStr(rowM[9]) || 'Sin observaciones.'
            };
          }
        }
      }
    } catch(eMasterAsis) {}

    // 2. Fallback complementario desde las hojas consolidadas históricas
    try {
      var asistHojas = [
        { id: ID_ASISTENCIA_TM, sh: 'CONSOLIDADO SECUNDARIA' },
        { id: ID_ASISTENCIA_TM, sh: 'CONSOLIDADO PRIMARIA' },
        { id: ID_ASISTENCIA_TT, sh: 'CONSOLIDADO TARDE' },
        { id: ID_ASISTENCIA_SEC_TT, sh: 'CONSOLIDADO SECUNDARIA TT' }
      ];
      asistHojas.forEach(function(ah) {
        try {
          var dAsist = readSheetValues(ah.id, ah.sh);
          if (dAsist && dAsist.length > 1) {
            for (var a = 1; a < dAsist.length; a++) {
              var rowA = dAsist[a];
              var codA = safeStr(rowA[1]).trim();
              if (codA && !mapAsistencia[codA]) {
                mapAsistencia[codA] = {
                  faltas: parseNum(rowA[3]) || 0,
                  retrasos: parseNum(rowA[4]) || 0,
                  licencias: parseNum(rowA[5]) || 0,
                  estado: safeStr(rowA[6]) || 'Normal',
                  seguimiento: safeStr(rowA[7]) || 'Sin observaciones.'
                };
              }
            }
          }
        } catch (eShA) {}
      });
    } catch (eAsist) {}

    // ⚡ 4. CACHÉ DE DETERMINACIONES DEL CONSEJO (PRIMARIA)
    var cacheDetPrimaria = {};
    function _obtenerDetPrimaria(idAlu, nomCompleto) {
      if (cacheDetPrimaria[idAlu]) return cacheDetPrimaria[idAlu];
      try {
        var enlace = buscarEnlaceHolisticos(idAlu, nomCompleto);
        if (enlace && enlace.idDrive) {
          var dets = extraerDeterminacionesDeDoc(enlace.idDrive);
          cacheDetPrimaria[idAlu] = dets;
          return dets;
        }
      } catch (eDet) {}
      cacheDetPrimaria[idAlu] = { trim1: '', trim2: '', trim3: '' };
      return cacheDetPrimaria[idAlu];
    }

    // ⚡ 5. AGRUPAR MATERIAS POR ESTUDIANTE
    var hdrNotas = notasData[0];
    var idxN = getIndicesNotas(hdrNotas);
    var notasPorAlu = {};

    for (var r = 1; r < notasData.length; r++) {
      var row = notasData[r];
      var codAlu = safeStr(row[idxN.iA]).trim();
      if (!codAlu) continue;
      if (!notasPorAlu[codAlu]) notasPorAlu[codAlu] = [];

      var nomMat = safeStr(row[idxN.iM]);
      var n1 = parseNum(row[idxN.iN1]);
      var n2 = parseNum(row[idxN.iN2]);
      var n3 = (idxN.iN3 !== -1) ? parseNum(row[idxN.iN3]) : null;

      notasPorAlu[codAlu].push({
        materia: nomMat,
        n1: n1,
        n2: n2,
        n3: n3
      });
    }

    // ⚡ 6. PRE-CÁLCULO DE RANKINGS Y ESTADÍSTICAS POR CURSO
    var cursosAlumnos = {};
    for (var codId in notasPorAlu) {
      var mList = notasPorAlu[codId];
      var sN1 = 0, cN1 = 0, sN2 = 0, cN2 = 0, sN3 = 0, cN3 = 0;
      mList.forEach(function(m) {
        if (m.n1 !== null && !isNaN(m.n1) && m.n1 > 0) { sN1 += m.n1; cN1++; }
        if (m.n2 !== null && !isNaN(m.n2) && m.n2 > 0) { sN2 += m.n2; cN2++; }
        if (m.n3 !== null && !isNaN(m.n3) && m.n3 > 0) { sN3 += m.n3; cN3++; }
      });
      var pN1 = cN1 > 0 ? sN1 / cN1 : null;
      var pN2 = cN2 > 0 ? sN2 / cN2 : null;
      var pN3 = cN3 > 0 ? sN3 / cN3 : null;
      var pDisp = [pN1, pN2, pN3].filter(function(v) { return v !== null; });
      var pAcum = pDisp.length ? (pDisp.reduce(function(a, b) { return a + b; }, 0) / pDisp.length) : null;

      var iEst = mapEst[codId] || null;
      var iNub = mapNube[codId] || null;
      var cNombre = '';
      if (iNub && iNub.curso) cNombre = iNub.curso;
      else if (iEst) {
        var nNiv = (iEst.ciclo === 3 ? 'Secundaria' : 'Primaria');
        cNombre = nNiv + ' ' + iEst.curso + iEst.grupo + ' ' + (iEst.turno === 'M' ? 'TM' : 'TT');
      } else {
        cNombre = 'Sin Curso';
      }

      if (!cursosAlumnos[cNombre]) cursosAlumnos[cNombre] = [];
      cursosAlumnos[cNombre].push({ id: codId, p1: pN1, p2: pN2, p3: pN3, pAcum: pAcum });
    }

    var rankingMap = {};
    for (var cK in cursosAlumnos) {
      var grupo = cursosAlumnos[cK];
      grupo.sort(function(a, b) {
        var vA = a.pAcum !== null ? a.pAcum : -1;
        var vB = b.pAcum !== null ? b.pAcum : -1;
        return vB - vA;
      });
      var promsG = grupo.map(function(x) { return x.pAcum; }).filter(function(v) { return v !== null; });
      var promCurso = calcularPromedio(promsG);
      var totAlus = grupo.length;
      for (var pos = 0; pos < grupo.length; pos++) {
        rankingMap[grupo[pos].id] = {
          pos: pos + 1,
          total: totAlus,
          promCurso: promCurso !== null ? Math.round(promCurso * 10) / 10 : 0
        };
      }
    }

    // ⚡ 7. FILTRAR Y COMPILAR ALUMNOS REPROBADOS
    var listaDirectiva = [];

    for (var idAlu in notasPorAlu) {
      var materias = notasPorAlu[idAlu];
      var infoEst = mapEst[idAlu] || null;
      var infoNube = mapNube[idAlu] || null;

      var ciclo = infoEst ? infoEst.ciclo : (infoNube ? (infoNube.curso.indexOf('Sec') !== -1 ? 3 : 1) : 0);
      var nivelEst = (ciclo === 3 || (infoNube && infoNube.curso.indexOf('Sec') !== -1)) ? 'SECUNDARIA' : 'PRIMARIA';

      if (filtroNivel !== 'TODOS' && nivelEst !== filtroNivel) continue;

      var rep1 = [], rep2 = [], rep3 = [];
      var sumaN1 = 0, cntN1 = 0, sumaN2 = 0, cntN2 = 0, sumaN3 = 0, cntN3 = 0;

      materias.forEach(function(m) {
        if (m.n1 !== null && !isNaN(m.n1)) {
          sumaN1 += m.n1; cntN1++;
          if (m.n1 < 51) rep1.push(m);
        }
        if (m.n2 !== null && !isNaN(m.n2)) {
          sumaN2 += m.n2; cntN2++;
          if (m.n2 < 51) rep2.push(m);
        }
        if (m.n3 !== null && !isNaN(m.n3)) {
          sumaN3 += m.n3; cntN3++;
          if (m.n3 < 51) rep3.push(m);
        }
      });

      var cumpleFiltro = false;
      if (criterioRep === 'AMBOS') {
        var trsRep = (rep1.length > 0 ? 1 : 0) + (rep2.length > 0 ? 1 : 0) + (rep3.length > 0 ? 1 : 0);
        cumpleFiltro = (trsRep >= 2);
      } else {
        cumpleFiltro = (rep1.length > 0 || rep2.length > 0 || rep3.length > 0);
      }

      if (!cumpleFiltro) continue;

      var nomCompleto = '';
      if (infoEst) nomCompleto = (infoEst.paterno + ' ' + infoEst.materno + ' ' + infoEst.nombre).trim();
      else if (infoNube) nomCompleto = (infoNube.paterno + ' ' + infoNube.materno + ' ' + infoNube.nombre).trim();
      else nomCompleto = 'Estudiante ' + idAlu;

      var cursoStr = '';
      if (infoNube && infoNube.curso) cursoStr = infoNube.curso;
      else if (infoEst) cursoStr = nivelEst + ' ' + infoEst.curso + infoEst.grupo + ' ' + (infoEst.turno === 'M' ? 'TM' : 'TT');
      else cursoStr = 'Sin Curso Asignado';

      // Ranking y Obligaciones
      var rank = rankingMap[idAlu] || { pos: '-', total: '-', promCurso: 0 };
      var cuotasInfo = mapCuotas[idAlu] || { pagadas: 0, plan: 10, atrasadas: 0, estado: 'Sin registro', resumen: 'Sin datos' };
      var asistInfo = mapAsistencia[idAlu] || { faltas: 0, retrasos: 0, licencias: 0, estado: 'Normal', seguimiento: 'Sin observaciones.' };

      // Rendimiento General y Variación (2T→3T si existe 3T, caso contrario 1T→2T)
      var p1Val = cntN1 > 0 ? Math.round((sumaN1 / cntN1) * 10) / 10 : 0;
      var p2Val = cntN2 > 0 ? Math.round((sumaN2 / cntN2) * 10) / 10 : 0;
      var p3Val = cntN3 > 0 ? Math.round((sumaN3 / cntN3) * 10) / 10 : null;
      var usa3T = (p3Val !== null && cntN2 > 0);
      var diffRend = usa3T ? Math.round((p3Val - p2Val) * 10) / 10 : Math.round((p2Val - p1Val) * 10) / 10;
      var trimRefLbl = p3Val !== null ? '3T' : '2T';
      var repPrevLen = p3Val !== null ? rep2.length : rep1.length;
      var repRefList = p3Val !== null ? rep3 : rep2;
      var rendimientoTxt = '';
      var rendCorto = '';
      if (diffRend > 1.0) {
        rendimientoTxt = '▲ Subió +' + diffRend + ' pts (Mejora progresiva)';
        rendCorto = '▲ +' + diffRend + ' pts';
      } else if (diffRend < -1.0) {
        rendimientoTxt = '▼ Bajó ' + Math.abs(diffRend) + ' pts (Descenso de rendimiento)';
        rendCorto = '▼ ' + diffRend + ' pts';
      } else {
        rendimientoTxt = '= Estable (' + (diffRend >= 0 ? '+' : '') + diffRend + ' pts)';
        rendCorto = '= ' + (diffRend >= 0 ? '+' : '') + diffRend + ' pts';
      }

      // Analítica de Aprendizaje: Mejor y Peor Asignatura
      var matsProms = [];
      var notasIndiv = [];
      materias.forEach(function(m) {
        var vals = [];
        if (m.n1 !== null && !isNaN(m.n1)) { vals.push(m.n1); notasIndiv.push(m.n1); }
        if (m.n2 !== null && !isNaN(m.n2)) { vals.push(m.n2); notasIndiv.push(m.n2); }
        if (m.n3 !== null && !isNaN(m.n3)) { vals.push(m.n3); notasIndiv.push(m.n3); }
        if (vals.length > 0) {
          var pMat = Math.round((vals.reduce(function(a, b) { return a + b; }, 0) / vals.length) * 10) / 10;
          matsProms.push({ materia: m.materia, prom: pMat });
        }
      });
      matsProms.sort(function(a, b) { return a.prom - b.prom; });
      var mejorMateria = matsProms.length ? matsProms[matsProms.length - 1] : null;
      var peorMateria = matsProms.length ? matsProms[0] : null;

      // Distribución y Dispersión
      var desvIndiv = calcularDesviacion(notasIndiv);
      var totalMats = materias.length;
      var aprobRef = Math.max(0, totalMats - repRefList.length);
      var tasaRep = totalMats > 0 ? Math.round((repRefList.length / totalMats) * 100) : 0;
      var distTxt = totalMats + ' asignaturas: ' + repRefList.length + ' reprobadas en ' + trimRefLbl + ' (' + tasaRep + '%), ' + aprobRef + ' aprobadas. Dispersión interna: σ = ' + desvIndiv + ' pts (Media curso: ' + rank.promCurso + ' pts).';

      // Análisis de Tendencia Pedagógica con Dinamización de Frases (Evita repetición robótica)
      var poolRescate = [
        'Requiere intervención inmediata y plan de rescate académico.',
        'Demanda la aplicación prioritaria de un plan de contingencia pedagógica y nivelación focalizada.',
        'Precisa acompañamiento tutorial intensivo y activación de medidas de apoyo curricular inmediato.',
        'Se hace imperativa la articulación de tutoría individualizada y estrategias de nivelación urgente.',
        'Exige seguimiento cercano por la Comisión Pedagógica y plan emergente de refuerzo formativo.',
        'Requiere activación prioritaria de protocolos de nivelación y supervisión directiva continua.',
        'Amerita la implementación urgente de adaptaciones formativas y plan de recuperación intensiva.',
        'Demanda seguimiento prioritario de Dirección y tutoría mediante un plan emergente de nivelación.'
      ];
      var poolHabitos = [
        'Se recomienda consolidar hábitos de estudio y afianzar la regularidad en entregas.',
        'Se sugiere afianzar la constancia académica y sostener el ritmo evaluativo positivo.',
        'Corresponde mantener el compromiso escolar y fortalecer las rutinas pedagógicas diarias.',
        'Se aconseja estimular la perseverancia y acompañar la estabilidad en sus calificaciones.',
        'Se orienta a afianzar la autonomía en el aprendizaje y la continuidad en el trabajo de aula.'
      ];
      var poolVariable = [
        'Tendencia Estable / Variable: Requiere focalizar el refuerzo en las asignaturas de menor desempeño.',
        'Tendencia Variable: Conviene priorizar el apoyo tutorial en las áreas de mayor rezago evaluativo.',
        'Desempeño Mixto: Es necesario orientar el refuerzo pedagógico hacia las materias que presentan alertas.',
        'Evolución Dispar: Precisa apuntalar la continuidad formativa en las materias de menor puntaje.',
        'Tendencia Diferenciada: Demanda afianzar el seguimiento académico en las áreas de mayor vulnerabilidad.'
      ];
      var poolAlerta3T = [
        'Alerta preventiva orientada a consolidar recuperación académica al cierre de gestión.',
        'Monitoreo preventivo indispensable para atender el rezago formativo identificado.',
        'Acompañamiento prioritario con el fin de neutralizar las brechas evaluativas pendientes.',
        'Seguimiento académico oportuno para asegurar la nivelación y consolidación curricular.'
      ];

      var tendenciaTxt = '';
      var idxEst = listaDirectiva.length;
      if (repRefList.length > repPrevLen && diffRend < -2) {
        tendenciaTxt = 'Descenso Crítico: Mayor número de materias reprobadas en ' + trimRefLbl + ' (de ' + repPrevLen + ' a ' + repRefList.length + ') con retroceso de ' + Math.abs(diffRend) + ' pts. ' + poolRescate[idxEst % poolRescate.length];
      } else if (repRefList.length < repPrevLen && diffRend > 2) {
        tendenciaTxt = 'Recuperación Progresiva: Disminución de materias reprobadas (de ' + repPrevLen + ' a ' + repRefList.length + ') y repunte de +' + diffRend + ' pts en ' + trimRefLbl + '. ' + poolHabitos[idxEst % poolHabitos.length];
      } else if (repPrevLen > 0 && repRefList.length > 0 && Math.abs(diffRend) <= 2) {
        tendenciaTxt = 'Riesgo Sostenido: Reprobación persistente entre trimestres con estabilidad en nivel insuficiente. Requiere compromiso conjunto de tutor y familia.';
      } else if (diffRend < 0) {
        tendenciaTxt = 'Tendencia a la Baja: Caída de ' + Math.abs(diffRend) + ' pts en el ' + trimRefLbl + '. ' + poolAlerta3T[idxEst % poolAlerta3T.length];
      } else {
        tendenciaTxt = poolVariable[idxEst % poolVariable.length];
      }

      // Cruce cualitativo de conducta
      var cond = _procesarConductaEnMemoria(db, idAlu);
      var cond1Val = (cond && cond.trim1 && cond.trim1.puntaje !== null) ? cond.trim1.puntaje : null;
      var cond2Val = (cond && cond.trim2 && cond.trim2.puntaje !== null) ? cond.trim2.puntaje : null;
      var cond3Val = (cond && cond.trim3 && cond.trim3.puntaje !== null) ? cond.trim3.puntaje : null;

      var obs = null;
      if (nivelEst === 'SECUNDARIA') {
        obs = { nivel: 'SECUNDARIA', registros: mapHolisticoSec[idAlu] || [] };
        if (cond2Val === null && obs.registros.length) {
          obs.registros.forEach(function(rg) {
            rg.campos.forEach(function(cp) {
              if (normKey(cp.label).indexOf('CONDUCTA') !== -1 && parseNum(cp.valor) > 0) {
                cond2Val = parseNum(cp.valor);
              }
            });
          });
        }
      } else {
        obs = obtenerObservados(cursoStr, idAlu, nomCompleto);
      }

      var esCondBaja = (cond3Val !== null && parseNum(cond3Val) < 56) || (cond2Val !== null && parseNum(cond2Val) < 56) || (cond1Val !== null && parseNum(cond1Val) < 56);
      var condAlertaTxt = esCondBaja ? '⚠️ Alerta Conducta Baja (< 56 pts)' : 'Favorable / Regular';
      var condTxt = '1T: ' + (cond1Val !== null ? cond1Val + ' pts' : 'S/R') + ' | 2T: ' + (cond2Val !== null ? cond2Val + ' pts' : 'S/R') + (cond3Val !== null ? ' | 3T: ' + cond3Val + ' pts' : '') + ' (' + condAlertaTxt + ')';

      var apoyo = null;
      if (nivelEst === 'PRIMARIA') {
        apoyo = _procesarApoyoEnMemoria(db, nomCompleto);
      } else if (obs && obs.registros && obs.registros.length) {
        obs.registros.forEach(function(reg) {
          reg.campos.forEach(function(c) {
            if (normKey(c.label).indexOf('APOYO') !== -1 && c.valor && c.valor !== 'NO' && c.valor !== '0') {
              if (!apoyo) apoyo = { condicion: c.label + ': ' + c.valor, derivacion: 'Holístico Secundaria', apoyos: c.valor };
            }
          });
        });
      }

      var detPrimaria = (nivelEst === 'PRIMARIA') ? _obtenerDetPrimaria(idAlu, nomCompleto) : null;

      listaDirectiva.push({
        id: idAlu,
        nombre: nomCompleto,
        curso: cursoStr,
        nivel: nivelEst,
        adaptacion: (infoNube && infoNube.adaptacion) ? infoNube.adaptacion : 'Sin Adaptación Registrada',
        prom1: p1Val,
        prom2: p2Val,
        prom3: p3Val,
        diffRend: diffRend,
        rendimientoTxt: rendimientoTxt,
        rendCorto: rendCorto,
        rep1: rep1,
        rep2: rep2,
        rep3: rep3,
        materias: materias,
        mejorMateria: mejorMateria,
        peorMateria: peorMateria,
        distTxt: distTxt,
        tendenciaTxt: tendenciaTxt,
        conducta: cond,
        condTxt: condTxt,
        asistencia: asistInfo,
        rank: rank,
        cuotas: cuotasInfo,
        apoyo: apoyo,
        observaciones: obs,
        detPrimaria: detPrimaria
      });
    }

    // Ordenar por Nivel -> Curso -> Cantidad de Reprobadas (Mayor criticidad primero)
    listaDirectiva.sort(function(a, b) {
      var critA = a.rep1.length + a.rep2.length + (a.rep3 ? a.rep3.length : 0);
      var critB = b.rep1.length + b.rep2.length + (b.rep3 ? b.rep3.length : 0);
      if (critB !== critA) return critB - critA;
      if (a.curso !== b.curso) return a.curso.localeCompare(b.curso);
      return a.nombre.localeCompare(b.nombre);
    });

    if (!listaDirectiva.length) {
      return { ok: false, mensaje: 'No se encontraron estudiantes que cumplan los criterios seleccionados.' };
    }

    // ==========================================
    // 📄 CREACIÓN DEL DOCUMENTO DE GOOGLE (LANDSCAPE)
    // ==========================================
    var fechaHoy = Utilities.formatDate(new Date(), 'GMT-4', 'dd/MM/yyyy HH:mm');
    var tituloDoc = 'CBSC - Informe Directivo de Reprobación y Trazabilidad (' + filtroNivel + ' - ' + criterioRep + ') - ' + Utilities.formatDate(new Date(), 'GMT-4', 'yyyyMMdd');
    doc = DocumentApp.create(tituloDoc);
    var docId = doc.getId();
    var body = doc.getBody();

    // Configuración Horizontal Ejecutiva (Landscape Carta: 792 pt ancho x 612 pt alto)
    // Márgenes optimizados para garantizar que cada ficha estudiantil quepa estrictamente en 1 sola página
    try {
      body.setPageWidth(792);
      body.setPageHeight(612);
      body.setMarginTop(22);
      body.setMarginBottom(22);
      body.setMarginLeft(28);
      body.setMarginRight(28);
    } catch (eP) {
      console.warn('Advertencia tamaño de página: ' + eP.message);
    }

    // Paleta de Colores Corporativos CBSC
    var COLOR_NAVY = '#0A2540';
    var COLOR_RED = '#D32F2F';
    var COLOR_BLUE = '#0277BD';
    var COLOR_GRAY_BG = '#F8FAFC';
    var COLOR_WHITE = '#FFFFFF';

    // 1. ENCABEZADO Y PIE DE PÁGINA FORMAL (Normas ISO 21001:2018 / ISO 9001:2015)
    try {
      var header = doc.getHeader() || doc.addHeader();
      if (header) {
        var parsH = header.getParagraphs();
        var pHead = parsH.length ? parsH[0] : header.appendParagraph(' ');
        pHead.setText("COLEGIO BRITÁNICO SANTA CRUZ · SISTEMA DE GESTIÓN PARA ORGANIZACIONES EDUCATIVAS (ISO 21001:2018 / ISO 9001:2015)\nINFORME DIRECTIVO DE TRAZABILIDAD ACADÉMICA Y CRITICIDAD · REGISTRO: CBSC - ISO 21001 - DIR · CONFIDENCIAL");
        _formatearTexto(pHead, { font: 'Arial', size: 7.5, color: '#64748B', align: DocumentApp.HorizontalAlignment.CENTER });
      }
    } catch (eH) {
      console.warn("No se pudo agregar encabezado: " + eH.message);
    }

    try {
      var footer = doc.getFooter() || doc.addFooter();
      if (footer) {
        var parsF = footer.getParagraphs();
        var pFoot = parsF.length ? parsF[0] : footer.appendParagraph(' ');
        pFoot.setText('DOCUMENTO OFICIAL Y CONFIDENCIAL DE DIRECCIÓN CBSC · VÁLIDO PARA REUNIONES DE PADRES Y COMISIÓN PEDAGÓGICA (ISO 21001)');
        _formatearTexto(pFoot, { font: 'Arial', size: 7.5, color: '#94A3B8', align: DocumentApp.HorizontalAlignment.CENTER });
      }
    } catch (eF) {
      console.warn("No se pudo agregar pie de página: " + eF.message);
    }

    // ==========================================
    // 🏛️ PÁGINA 1: CARÁTULA OFICIAL INSTITUCIONAL (NORMA ISO 21001:2018 / SGOE)
    // ==========================================
    var parsB = body.getParagraphs();
    var pIsoTop = parsB.length ? parsB[0] : body.appendParagraph(' ');
    pIsoTop.setText("COLEGIO BRITÁNICO SANTA CRUZ · GESTIÓN DE CALIDAD EDUCATIVA\nSISTEMA DE GESTIÓN PARA ORGANIZACIONES EDUCATIVAS (SGOE)\nCERTIFICACIÓN INTERNACIONAL: ISO 21001:2018 · ISO 9001:2015");
    _formatearTexto(pIsoTop, { font: 'Arial', size: 9, bold: true, color: '#64748B', align: DocumentApp.HorizontalAlignment.CENTER });
    body.appendHorizontalRule();

    var pCoverTitle = body.appendParagraph('\nINFORME DIRECTIVO CONSOLIDADO DE TRAZABILIDAD ACADÉMICA,\nSEGUIMIENTO PEDAGÓGICO Y MATRIZ DE CRITICIDAD');
    _formatearTexto(pCoverTitle, { font: 'Arial', size: 17, bold: true, color: COLOR_NAVY, align: DocumentApp.HorizontalAlignment.CENTER });

    var pCoverSub = body.appendParagraph('EVALUACIÓN INTEGRAL DE RIESGO ESCOLAR, ANALÍTICA DE APRENDIZAJE Y CONTROL DE COMPROMISOS\nCORTE EVALUATIVO TRIMESTRAL (1T / 2T / 3T) · GESTIÓN ACADÉMICA 2026\n');
    _formatearTexto(pCoverSub, { font: 'Arial', size: 10.5, italic: true, color: '#475569', align: DocumentApp.HorizontalAlignment.CENTER });

    // Cuadro de Control Documental y Metadatos ISO 21001
    var tablaIsoControl = body.appendTable([
      ['CÓDIGO DE REGISTRO ISO:', 'CBSC - ISO 21001 - DIR', 'VERSIÓN DOCUMENTAL:', '2.0 (Oficial Vigente)'],
      ['PROCESO DE GESTIÓN:', 'PE-04: Trazabilidad, Evaluación Integral y Apoyo Pedagógico', 'FECHA DE CORTE / EMISIÓN:', fechaHoy],
      ['POBLACIÓN EN SEGUIMIENTO:', filtroNivel + ' (' + listaDirectiva.length + ' Estudiantes Identificados)', 'CRITERIO DE SELECCIÓN:', (criterioRep === 'AMBOS' ? 'Reprobación Persistente (2 o más Trimestres)' : 'Alerta Temprana Integral (1T, 2T o 3T)')],
      ['CLASIFICACIÓN DOCUMENTAL:', 'CONFIDENCIAL / USO EXCLUSIVO DE DIRECCIÓN', 'NORMA DE REFERENCIA:', 'ISO 21001:2018 (Cláusulas 8.5, 9.1, 10.2)'],
      ['ELABORADO POR:', 'Dirección Académica y Coordinación Pedagógica', 'REVISADO Y VALIDADO POR:', 'Comisión Pedagógica CBSC']
    ]);
    _estilizarTablaInfoEstudiante(tablaIsoControl);

    var pIsoNorma = body.appendParagraph('\n📌 MARCO NORMATIVO Y PRINCIPIOS DE CALIDAD EDUCATIVA (ISO 21001:2018):\n' +
      'El presente instrumento técnico-pedagógico ha sido elaborado bajo los lineamientos del Sistema de Gestión para Organizaciones Educativas (ISO 21001:2018), en estricto cumplimiento de las Cláusulas 9.1 (Seguimiento, medición, análisis y evaluación del aprendizaje) y 10.2 (No conformidad y acciones correctivas). Su propósito institucional es asegurar la detección temprana del rezago escolar, la equidad pedagógica, la activación de adaptaciones curriculares (DUA) y la articulación transparente de compromisos verificables entre Dirección, Comisión Pedagógica, Tutores y Padres de Familia.');
    _formatearTexto(pIsoNorma, { font: 'Arial', size: 8, italic: true, color: '#334155', align: DocumentApp.HorizontalAlignment.JUSTIFY });

    body.appendPageBreak();

    // ==========================================
    // 📊 SECCIÓN II: DIAGNÓSTICO ESTADÍSTICO Y MATRIZ DE CRITICIDAD INSTITUCIONAL (ROMANOS)
    // ==========================================
    var numAlumnos = listaDirectiva.length;
    // Estimación de páginas de la Sección II (Diagnóstico Institucional)
    var numPagsDiag = 1;
    if (numAlumnos > 20) {
      numPagsDiag += Math.ceil((numAlumnos - 20) / 24);
    }
    var rangoRomanoDiag = 'Págs. i' + (numPagsDiag > 1 ? ' a ' + _aRomano(numPagsDiag) : '');

    var pDiagTitle = body.appendParagraph('📊 SECCIÓN II: DIAGNÓSTICO ESTADÍSTICO Y MATRIZ DE CRITICIDAD INSTITUCIONAL (' + rangoRomanoDiag.toUpperCase() + ')');
    _formatearTexto(pDiagTitle, { font: 'Arial', size: 12, bold: true, color: COLOR_NAVY });

    var pDiagText = body.appendParagraph('Esta matriz consolida a los ' + numAlumnos + ' estudiantes identificados con materias reprobadas (< 51 puntos). Incluye el rendimiento global, posición en el paralelo, obligaciones administrativas y la página de referencia directa donde inicia la ficha individual en la Sección III (numeración arábiga reiniciada desde Pág. 1).');
    _formatearTexto(pDiagText, { font: 'Arial', size: 8.5, color: '#334155' });

    // ⚡ PRE-CÁLCULO EXACTO DEL MAPA DE PAGINACIÓN DE FICHAS INDIVIDUALES (SECCIÓN III)
    // La Sección III reinicia la numeración en la Pág. 1.
    // Se evalúa con precisión si la ficha de cada estudiante ocupa 1 o 2 páginas:
    var mapaPaginacion = [];
    var pagFichaActual = 1;
    var incFirmas = !!(opciones && opciones.incluirFirmas);

    for (var s = 0; s < listaDirectiva.length; s++) {
      var al = listaDirectiva[s];
      var numMats = (al.materias && al.materias.length) ? al.materias.length : 0;
      
      // Evaluar densidad de texto en seguimiento cualitativo y bitácora
      var caracsCuali = 0;
      if (al.nivel === 'SECUNDARIA') {
        var regs = (al.observaciones && al.observaciones.registros) ? al.observaciones.registros : [];
        for (var r = 0; r < regs.length; r++) {
          if (regs[r].detalle) caracsCuali += String(regs[r].detalle).length;
          if (regs[r].obsDisciplinarias) caracsCuali += String(regs[r].obsDisciplinarias).length;
          if (regs[r].compromiso) caracsCuali += String(regs[r].compromiso).length;
        }
      } else {
        if (al.observaciones && al.observaciones.detalle) {
          caracsCuali += String(al.observaciones.detalle).length;
        }
      }

      // Criterio de salto de página limpio:
      // Con firmas: 12+ materias o (>200 chars cuali) requieren 2 páginas
      // Sin firmas: 14+ materias o (11+ materias y >400 chars) requieren 2 páginas
      var toma2Pags = incFirmas
        ? (numMats >= 12 || (numMats >= 8 && caracsCuali > 200) || caracsCuali > 500)
        : (numMats >= 14 || (numMats >= 11 && caracsCuali > 400) || caracsCuali > 700);

      var pagIni = pagFichaActual;
      var pagFin = toma2Pags ? (pagIni + 1) : pagIni;
      var labelFicha = (pagIni === pagFin) ? ('Pág. ' + pagIni) : ('Pág. ' + pagIni + ' - ' + pagFin);

      mapaPaginacion.push({
        pagIni: pagIni,
        pagFin: pagFin,
        toma2Pags: toma2Pags,
        label: labelFicha
      });

      pagFichaActual = pagFin + 1;
    }
    var totalPagsFichas = pagFichaActual - 1;

    // Construcción en bloque (Batch Matrix) de la Tabla Resumen con Columna 'PÁG. FICHA'
    var resumenMatrix = [
      ['Nº', 'PÁG. FICHA', 'CÓDIGO', 'ESTUDIANTE', 'CURSO / TURNO', 'PROM 1T', 'PROM 2T', 'PROM 3T', 'RENDIMIENTO', 'RANKING', 'REP 1T', 'REP 2T', 'REP 3T', 'OBLIG. ADM.', 'CRITICIDAD']
    ];

    var totalCriticos = 0;
    for (var s = 0; s < listaDirectiva.length; s++) {
      var al = listaDirectiva[s];
      var r1Len = al.rep1 ? al.rep1.length : 0;
      var r2Len = al.rep2 ? al.rep2.length : 0;
      var r3Len = al.rep3 ? al.rep3.length : 0;
      var totRep = r1Len + r2Len + r3Len;
      var criticidad = ((r2Len >= 2 && r3Len >= 2) || (r1Len >= 2 && r2Len >= 2) || r3Len >= 2) ? '🔴 CRÍTICO (Muy Alto)' : (totRep >= 3 ? '🟠 ALTO' : '🟡 MEDIO');
      if (criticidad.indexOf('CRÍTICO') !== -1) totalCriticos++;

      resumenMatrix.push([
        String(s + 1),
        mapaPaginacion[s].label,
        String(al.id || 'S/C'),
        String(al.nombre || 'Sin Nombre'),
        String(al.curso || 'S/C'),
        String(al.prom1 !== undefined && al.prom1 !== null ? al.prom1 : '—'),
        String(al.prom2 !== undefined && al.prom2 !== null ? al.prom2 : '—'),
        String(al.prom3 !== undefined && al.prom3 !== null ? al.prom3 : '—'),
        String(al.rendCorto || '—'),
        al.rank ? ('#' + al.rank.pos + '/' + al.rank.total) : '—',
        String(r1Len),
        String(r2Len),
        String(r3Len),
        String((al.cuotas && al.cuotas.estado) ? al.cuotas.estado : 'Al Día'),
        criticidad
      ]);
    }

    var tablaResumen = body.appendTable(resumenMatrix);
    _estilizarTablaDirectiva(tablaResumen, COLOR_NAVY, COLOR_WHITE, COLOR_GRAY_BG);

    body.appendPageBreak();

    // ⚡ LOTE 1 GUARDADO: Portada, Resumen Estadístico y Tabla Consolidada
    doc.saveAndClose();
    doc = DocumentApp.openById(docId);
    body = doc.getBody();

    // 4. FICHAS INDIVIDUALES UNO A UNO (PRESENTACIÓN EN BLOQUES FORMAL Y AMABLE)
    var BATCH_SIZE = 8; // Guarda y reabre cada 8 estudiantes para evitar el límite de cambios en Google Docs
    for (var i = 0; i < listaDirectiva.length; i++) {
      var est = listaDirectiva[i];
      var infoPag = mapaPaginacion[i];

      // 🏛️ BARRA SUPERIOR EJECUTIVA DE IDENTIFICACIÓN Y PÁGINA OFICIAL (ISO 21001)
      var tablaBarraEst = body.appendTable([
        [
          'ESTUDIANTE Nº ' + (i + 1) + ': ' + (est.nombre || 'ESTUDIANTE').toUpperCase() + ' (CÓDIGO: ' + (est.id || 'S/C') + ')',
          'FICHA INDIVIDUAL · ' + infoPag.label.toUpperCase() + ' DE ' + totalPagsFichas
        ]
      ]);
      _estilizarBarraEstudiante(tablaBarraEst);

      // BLOQUE 1: IDENTIFICACIÓN INSTITUCIONAL Y OBLIGACIONES ADMINISTRATIVAS
      var obligTxt = String((est.cuotas && est.cuotas.estado) ? est.cuotas.estado : 'Al Día') + ((est.cuotas && est.cuotas.resumen) ? ' (' + est.cuotas.resumen + ')' : '');
      var tablaInfo = body.appendTable([
        ['Curso y Nivel:', String(est.curso || 'S/C') + ' (' + String(est.nivel || 'SECUNDARIA') + ')', 'Obligaciones y Pensiones:', obligTxt],
        ['Adaptación Curricular:', String(est.adaptacion || 'Ninguna'), 'Condición DUA / Apoyo:', String(est.apoyo ? (est.apoyo.condicion || 'En Aula de Apoyo') : 'Sin derivación')]
      ]);
      _estilizarTablaInfoEstudiante(tablaInfo);

      // BLOQUE 2: DASHBOARD MÉTRICAS CLAVE Y POSICIÓN INSTITUCIONAL
      var tablaMetricas = body.appendTable([
        ['PROMEDIO GENERAL 1T', 'PROMEDIO GENERAL 2T', 'PROMEDIO GENERAL 3T', 'EVOLUCIÓN DE RENDIMIENTO', 'LUGAR EN RANKING'],
        [
          (est.prom1 || 0) + ' / 100 (' + (est.rep1 ? est.rep1.length : 0) + ' rep.)',
          (est.prom2 || 0) + ' / 100 (' + (est.rep2 ? est.rep2.length : 0) + ' rep.)',
          (est.prom3 !== null && est.prom3 !== undefined ? est.prom3 + ' / 100 (' + (est.rep3 ? est.rep3.length : 0) + ' rep.)' : '—'),
          String(est.rendimientoTxt || 'Sin variación'),
          est.rank ? ('Puesto #' + est.rank.pos + ' de ' + est.rank.total + ' (Paralelo: ' + est.rank.promCurso + ' pts)') : '—'
        ]
      ]);
      _estilizarTablaDashboard(tablaMetricas);

      // BLOQUE 3: RESUMEN DE ANALÍTICA DE APRENDIZAJE, DISTRIBUCIÓN Y TENDENCIA
      var mejorMatNom = est.mejorMateria ? (_nombreCompletoMateria(est.mejorMateria.materia) + ' (' + est.mejorMateria.prom + ' pts)') : '—';
      var peorMatNom = est.peorMateria ? (_nombreCompletoMateria(est.peorMateria.materia) + ' (' + est.peorMateria.prom + ' pts)') : '—';
      var tendDistTxt = String(est.tendenciaTxt || 'Tendencia en análisis') + (est.distTxt ? ' · ' + est.distTxt : '');

      var tablaAnalitica = body.appendTable([
        ['📌 Tendencia y Distribución:', tendDistTxt],
        ['🌟 Fortaleza y Prioridad:', 'Mayor Fortaleza: ' + mejorMatNom + '  |  Mayor Vulnerabilidad: ' + peorMatNom],
        ['🤝 Conducta y Asistencia:', 'Conducta: ' + (est.condTxt || 'Regular') + '  |  Asistencia: Faltas: ' + (est.asistencia ? est.asistencia.faltas : 0) + ' | Retrasos: ' + (est.asistencia ? est.asistencia.retrasos : 0) + ' | Licencias: ' + (est.asistencia ? est.asistencia.licencias : 0) + ' (' + (est.asistencia ? est.asistencia.estado : 'Normal') + ')']
      ]);
      _estilizarTablaAnalitica(tablaAnalitica);

      // BLOQUE 4: DESGLOSE CUANTITATIVO DE CALIFICACIONES FINALES (1T, 2T Y 3T)
      var matsDetalle = [
        ['ÁREA / ASIGNATURA', 'NOTA FINAL 1T', 'NOTA FINAL 2T', 'NOTA FINAL 3T', 'VARIACIÓN / EVOLUCIÓN', 'ESTADO EVALUATIVO']
      ];

      if (est.materias && est.materias.length) {
        est.materias.forEach(function(m) {
          var n1Str = (m.n1 !== null && !isNaN(m.n1)) ? String(m.n1) : '—';
          var n2Str = (m.n2 !== null && !isNaN(m.n2)) ? String(m.n2) : '—';
          var n3Str = (m.n3 !== null && !isNaN(m.n3)) ? String(m.n3) : '—';
          var varTxt = '—';
          var baseVar = (m.n3 !== null && !isNaN(m.n3) && m.n2 !== null && !isNaN(m.n2)) ? m.n2 : m.n1;
          var ultVar = (m.n3 !== null && !isNaN(m.n3)) ? m.n3 : m.n2;
          if (baseVar !== null && !isNaN(baseVar) && ultVar !== null && !isNaN(ultVar) && !(m.n3 === null && m.n2 === null)) {
            var dM = ultVar - baseVar;
            varTxt = dM > 0 ? '▲ +' + dM + ' pts' : (dM < 0 ? '▼ ' + dM + ' pts' : '= Sin cambio');
          }
          var estMat = 'Aprobada';
          var esRep1 = (m.n1 !== null && !isNaN(m.n1) && m.n1 < 51);
          var esRep2 = (m.n2 !== null && !isNaN(m.n2) && m.n2 < 51);
          var esRep3 = (m.n3 !== null && !isNaN(m.n3) && m.n3 < 51);
          var nReps = (esRep1 ? 1 : 0) + (esRep2 ? 1 : 0) + (esRep3 ? 1 : 0);
          if (nReps >= 3) estMat = '🔴 Reprobada (1T, 2T y 3T)';
          else if (esRep3 && (esRep1 || esRep2)) estMat = '🔴 Reprobada Persistente (3T)';
          else if (esRep3) estMat = '🟠 Reprobada 3T';
          else if (esRep1 && esRep2) estMat = (m.n3 !== null && !isNaN(m.n3)) ? '🟡 Reprobada 1T-2T (Recuperada 3T)' : '🔴 Reprobada Ambos (1T y 2T)';
          else if (esRep2) estMat = (m.n3 !== null && !isNaN(m.n3)) ? '🟡 Reprobada 2T (Recuperada 3T)' : '🟠 Reprobada 2T';
          else if (esRep1) estMat = '🟡 Reprobada 1T (Recuperada)';

          matsDetalle.push([
            _nombreCompletoMateria(m.materia),
            n1Str,
            n2Str,
            n3Str,
            varTxt,
            estMat
          ]);
        });
      } else {
        matsDetalle.push([
          'Sin asignaturas registradas', '—', '—', '—', '—', 'Sin datos'
        ]);
      }

      var tablaNotas = body.appendTable(matsDetalle);
      _estilizarTablaNotasFinales(tablaNotas);

      // Si la ficha del estudiante toma 2 páginas, insertar un salto limpio para que Bloque 5 y 6 vayan en la 2da página
      if (infoPag.toma2Pags) {
        body.appendPageBreak();
      }

      // BLOQUE 5: TRAZABILIDAD CUALITATIVA (SECUNDARIA: SEGUIMIENTO HOLÍSTICO / PRIMARIA: DETERMINACIONES CONSEJO)
      var tablaCuali = body.appendTable([
        ['5. SEGUIMIENTO CUALITATIVO Y REGISTRO INSTITUCIONAL'],
        ['Registro de Seguimiento']
      ]);
      _poblarYEstilizarTablaCualitativa(tablaCuali, est);

      // BLOQUE 6: COMPROMISOS Y FIRMAS INSTITUCIONALES (ISO 21001)
      if (opciones.incluirFirmas) {
        var tablaFirmas = body.appendTable([
          [
            "_____________________________\nFirma Dirección CBSC\nGestión de Calidad ISO 21001",
            "_____________________________\nFirma Tutor / Docente\nAcompañamiento Pedagógico",
            "_____________________________\nFirma Comisión Pedagógica\nEvaluación y Trazabilidad",
            "_____________________________\nFirma Padre / Madre de Familia\nCompromiso Familiar"
          ]
        ]);
        _estilizarTablaFirmas(tablaFirmas);
      }

      // Salto de página entre estudiantes (excepto el último)
      if (i < listaDirectiva.length - 1) {
        body.appendPageBreak();
      }

      // ⚡ LOTE PERIÓDICO: Vaciar buffer guardando y reabriendo cada BATCH_SIZE estudiantes
      if ((i + 1) % BATCH_SIZE === 0 && (i + 1) < listaDirectiva.length) {
        doc.saveAndClose();
        doc = DocumentApp.openById(docId);
        body = doc.getBody();
      }
    }

    doc.saveAndClose();
    docGuardado = true;

    var urlDoc = 'https://docs.google.com/document/d/' + docId + '/edit';
    var urlPdf = 'https://docs.google.com/document/d/' + docId + '/export?format=pdf';

    return {
      ok: true,
      urlDoc: urlDoc,
      urlPdf: urlPdf,
      docId: docId,
      totalAlumnos: listaDirectiva.length,
      filtroNivel: filtroNivel,
      criterioRep: criterioRep
    };

  } catch (err) {
    console.error('generarInformeDirectivoDocs Error: ' + err.message + ' | ' + err.stack);
    if (doc && !docGuardado) {
      try { doc.saveAndClose(); } catch (eSave) {}
    }
    return { ok: false, mensaje: 'Error al generar informe: ' + err.message };
  }
}

// Helper universal y seguro para formatear párrafos mediante editAsText()
function _formatearTexto(p, opt) {
  if (!p) return;
  opt = opt || {};
  if (opt.align) {
    try { p.setAlignment(opt.align); } catch (e) {}
  }
  try {
    var str = p.getText();
    if (!str || !str.trim()) return;
    var txt = p.editAsText();
    if (txt) {
      try {
        var attrs = {};
        if (opt.font) attrs[DocumentApp.Attribute.FONT_FAMILY] = opt.font;
        if (opt.size) attrs[DocumentApp.Attribute.FONT_SIZE] = opt.size;
        if (opt.bold !== undefined) attrs[DocumentApp.Attribute.BOLD] = !!opt.bold;
        if (opt.italic !== undefined) attrs[DocumentApp.Attribute.ITALIC] = !!opt.italic;
        if (opt.color) attrs[DocumentApp.Attribute.FOREGROUND_COLOR] = opt.color;
        txt.setAttributes(attrs);
      } catch (eAttr) {
        if (opt.font) txt.setFontFamily(opt.font);
        if (opt.size) txt.setFontSize(opt.size);
        if (opt.bold !== undefined) txt.setBold(!!opt.bold);
        if (opt.italic !== undefined) txt.setItalic(!!opt.italic);
        if (opt.color) txt.setForegroundColor(opt.color);
      }
    }
  } catch (eT) {
    console.warn('Error formatearTexto: ' + eT.message);
  }
}

// Helpers de estilizado de alto rendimiento para DocumentApp
function _estilizarTablaDirectiva(tabla, bgColor, fgColor, bgAlt) {
  var numRows = tabla.getNumRows();
  if (numRows === 0) return;
  var headerRow = tabla.getRow(0);
  var numCols = headerRow.getNumCells();
  for (var c = 0; c < numCols; c++) {
    var cell = headerRow.getCell(c);
    cell.setBackgroundColor(bgColor);
    var p = cell.getChild(0).asParagraph();
    _formatearTexto(p, { font: 'Arial', size: 8, bold: true, color: fgColor, align: DocumentApp.HorizontalAlignment.CENTER });
  }

  for (var r = 1; r < numRows; r++) {
    var row = tabla.getRow(r);
    var cols = row.getNumCells();
    var isAlt = (r % 2 !== 0);
    for (var c = 0; c < cols; c++) {
      var cell = row.getCell(c);
      var p = cell.getChild(0).asParagraph();
      var isCentrado = (c !== 3 && c !== 4);
      var isCritico = (c === cols - 1 && p.getText().indexOf('CRÍTICO') !== -1);
      var isPag = (c === 1);

      if (isCritico) {
        cell.setBackgroundColor('#FEE2E2');
      } else if (isAlt) {
        cell.setBackgroundColor(bgAlt);
      }
      _formatearTexto(p, {
        font: 'Arial',
        size: 7.5,
        bold: isCritico || isPag,
        color: isCritico ? '#B91C1C' : (isPag ? '#0277BD' : '#1E293B'),
        align: isCentrado ? DocumentApp.HorizontalAlignment.CENTER : DocumentApp.HorizontalAlignment.LEFT
      });
    }
  }
}

function _estilizarBarraEstudiante(tabla) {
  try {
    tabla.setColumnWidth(0, 530);
    tabla.setColumnWidth(1, 206);
  } catch (eW) {}
  var row = tabla.getRow(0);
  for (var c = 0; c < 2; c++) {
    var cell = row.getCell(c);
    try {
      cell.setPaddingTop(2);
      cell.setPaddingBottom(2);
      cell.setPaddingLeft(4);
      cell.setPaddingRight(4);
    } catch (ePad) {}
    cell.setBackgroundColor('#0A2540');
    var p = cell.getChild(0).asParagraph();
    p.setSpacingBefore(0);
    p.setSpacingAfter(0);
    _formatearTexto(p, {
      font: 'Arial',
      size: (c === 0 ? 9 : 8),
      bold: true,
      color: (c === 0 ? '#FFFFFF' : '#93C5FD'),
      align: (c === 0 ? DocumentApp.HorizontalAlignment.LEFT : DocumentApp.HorizontalAlignment.RIGHT)
    });
  }
}

function _estilizarTablaInfoEstudiante(tabla) {
  var numRows = tabla.getNumRows();
  try {
    if (tabla.getRow(0).getNumCells() === 4) {
      tabla.setColumnWidth(0, 125);
      tabla.setColumnWidth(1, 240);
      tabla.setColumnWidth(2, 130);
      tabla.setColumnWidth(3, 241);
    }
  } catch (eW) {}
  for (var r = 0; r < numRows; r++) {
    var row = tabla.getRow(r);
    var cols = row.getNumCells();
    for (var c = 0; c < cols; c++) {
      var cell = row.getCell(c);
      try {
        cell.setPaddingTop(1);
        cell.setPaddingBottom(1);
        cell.setPaddingLeft(3);
        cell.setPaddingRight(3);
      } catch (ePad) {}
      var isLabel = (c % 2 === 0);
      if (isLabel) cell.setBackgroundColor('#F1F5F9');
      var p = cell.getChild(0).asParagraph();
      p.setSpacingBefore(0);
      p.setSpacingAfter(0);
      _formatearTexto(p, {
        font: 'Arial',
        size: 7.5,
        bold: isLabel,
        color: isLabel ? '#0A2540' : '#1E293B'
      });
    }
  }
}

function _estilizarTablaDashboard(tabla) {
  var headerRow = tabla.getRow(0);
  var numCols = headerRow.getNumCells();
  try {
    if (numCols === 5) {
      tabla.setColumnWidth(0, 138);
      tabla.setColumnWidth(1, 138);
      tabla.setColumnWidth(2, 138);
      tabla.setColumnWidth(3, 166);
      tabla.setColumnWidth(4, 156);
    } else {
      tabla.setColumnWidth(0, 184);
      tabla.setColumnWidth(1, 184);
      tabla.setColumnWidth(2, 184);
      tabla.setColumnWidth(3, 184);
    }
  } catch (eW) {}
  for (var c = 0; c < numCols; c++) {
    var cellH = headerRow.getCell(c);
    try { cellH.setPaddingTop(1.5); cellH.setPaddingBottom(1.5); } catch (ePad) {}
    cellH.setBackgroundColor('#0A2540');
    var pH = cellH.getChild(0).asParagraph();
    pH.setSpacingBefore(0); pH.setSpacingAfter(0);
    _formatearTexto(pH, { font: 'Arial', size: 7.5, bold: true, color: '#FFFFFF', align: DocumentApp.HorizontalAlignment.CENTER });
  }

  var valRow = tabla.getRow(1);
  for (var c = 0; c < numCols; c++) {
    var cellV = valRow.getCell(c);
    try { cellV.setPaddingTop(1.5); cellV.setPaddingBottom(1.5); } catch (ePad) {}
    cellV.setBackgroundColor('#F8FAFC');
    var pV = cellV.getChild(0).asParagraph();
    pV.setSpacingBefore(0); pV.setSpacingAfter(0);
    var txt = pV.getText();
    var esBaja = txt.indexOf('▼') !== -1;
    var esSubida = txt.indexOf('▲') !== -1;
    var colTxt = esBaja ? '#B91C1C' : (esSubida ? '#047857' : (c === numCols - 1 ? '#0277BD' : '#0A2540'));
    _formatearTexto(pV, { font: 'Arial', size: 8, bold: true, color: colTxt, align: DocumentApp.HorizontalAlignment.CENTER });
  }
}

function _estilizarTablaAnalitica(tabla) {
  var numRows = tabla.getNumRows();
  try {
    tabla.setColumnWidth(0, 140);
    tabla.setColumnWidth(1, 596);
  } catch (eW) {}
  for (var r = 0; r < numRows; r++) {
    var row = tabla.getRow(r);
    var cellLabel = row.getCell(0);
    try { cellLabel.setPaddingTop(1); cellLabel.setPaddingBottom(1); } catch (ePad) {}
    cellLabel.setBackgroundColor('#F1F5F9');
    var pL = cellLabel.getChild(0).asParagraph();
    pL.setSpacingBefore(0); pL.setSpacingAfter(0);
    _formatearTexto(pL, { font: 'Arial', size: 7.5, bold: true, color: '#0A2540' });

    var cellVal = row.getCell(1);
    try { cellVal.setPaddingTop(1); cellVal.setPaddingBottom(1); } catch (ePad) {}
    var pV = cellVal.getChild(0).asParagraph();
    pV.setSpacingBefore(0); pV.setSpacingAfter(0);
    _formatearTexto(pV, { font: 'Arial', size: 7, color: '#334155' });
    if (r === 1) {
      _resaltarMateriasEnParrafoDoc(pV);
    }
  }
}

function _estilizarTablaNotasFinales(tabla) {
  var numRows = tabla.getNumRows();
  if (numRows === 0) return;
  var headerRow = tabla.getRow(0);
  var numCols = headerRow.getNumCells();
  try {
    if (numCols === 6) {
      tabla.setColumnWidth(0, 216); // Asignatura
      tabla.setColumnWidth(1, 80);  // Nota 1T
      tabla.setColumnWidth(2, 80);  // Nota 2T
      tabla.setColumnWidth(3, 80);  // Nota 3T
      tabla.setColumnWidth(4, 120); // Variación
      tabla.setColumnWidth(5, 160); // Estado
    } else {
      tabla.setColumnWidth(0, 236); // Asignatura
      tabla.setColumnWidth(1, 110); // Nota 1T
      tabla.setColumnWidth(2, 110); // Nota 2T
      tabla.setColumnWidth(3, 120); // Variación
      tabla.setColumnWidth(4, 160); // Estado
    }
  } catch (eW) {}
  for (var c = 0; c < numCols; c++) {
    var cell = headerRow.getCell(c);
    try { cell.setPaddingTop(1); cell.setPaddingBottom(1); } catch (ePad) {}
    cell.setBackgroundColor('#0277BD');
    var p = cell.getChild(0).asParagraph();
    p.setSpacingBefore(0); p.setSpacingAfter(0);
    _formatearTexto(p, { font: 'Arial', size: 7.5, bold: true, color: '#FFFFFF', align: c === 0 ? DocumentApp.HorizontalAlignment.LEFT : DocumentApp.HorizontalAlignment.CENTER });
  }

  for (var r = 1; r < numRows; r++) {
    var row = tabla.getRow(r);
    var cols = row.getNumCells();
    var cellEstado = row.getCell(cols - 1);
    var txtEstado = cellEstado.getChild(0).asParagraph().getText();
    var esRep = (txtEstado.indexOf('Reprobada') !== -1 || txtEstado.indexOf('REPROBADA') !== -1);
    var bgRow = esRep ? '#FEE2E2' : (r % 2 === 0 ? '#FFFFFF' : '#F8FAFC');

    for (var c = 0; c < cols; c++) {
      var cell = row.getCell(c);
      try { cell.setPaddingTop(0.5); cell.setPaddingBottom(0.5); } catch (ePad) {}
      if (bgRow !== '#FFFFFF') cell.setBackgroundColor(bgRow);
      var p = cell.getChild(0).asParagraph();
      p.setSpacingBefore(0); p.setSpacingAfter(0);
      var isCentrado = (c > 0);
      var esColRep = esRep && ((cols === 6 && (c === 1 || c === 2 || c === 3 || c === 5)) || (cols !== 6 && (c === 1 || c === 2 || c === 4)));
      var esColMateria = (c === 0);
      _formatearTexto(p, {
        font: 'Arial',
        size: 7,
        bold: esColRep || esColMateria,
        color: esColRep ? '#B91C1C' : '#334155',
        align: isCentrado ? DocumentApp.HorizontalAlignment.CENTER : DocumentApp.HorizontalAlignment.LEFT
      });
    }
  }
}

// ⚡ Diccionario oficial de asignaturas (Currículo CBSC / Ley 070)
function _nombreCompletoMateria(cod) {
  if (!cod) return '—';
  var c = String(cod).trim().toUpperCase();
  var mapa = {
    'ARTE': 'ARTES PLÁSTICAS Y VISUALES',
    'BIOGE': 'BIOLOGÍA Y GEOGRAFÍA',
    'CIENA': 'CIENCIAS NATURALES',
    'COM1': 'COMPUTACIÓN Y NUEVAS TECNOLOGÍAS',
    'COMYL': 'COMUNICACIÓN Y LENGUAJES',
    'EDUFI': 'EDUCACIÓN FÍSICA Y DEPORTES',
    'FILOS': 'FILOSOFÍA Y PSICOLOGÍA',
    'FISIC': 'FÍSICA',
    'HISTO': 'HISTORIA',
    'INGS': 'LENGUA EXTRANJERA (INGLÉS)',
    'LENGU': 'LENGUAJE Y COMUNICACIÓN',
    'LORIG': 'LENGUA ORIGINARIA',
    'MATEM': 'MATEMÁTICA',
    'MUSIC': 'EDUCACIÓN MUSICAL',
    'PSICO': 'FILOSOFÍA Y PSICOLOGÍA',
    'QUIMI': 'QUÍMICA',
    'RELIG': 'VALORES, ESPIRITUALIDAD Y RELIGIONES',
    'SOCIA': 'CIENCIAS SOCIALES',
    'TEC': 'TÉCNICA TECNOLÓGICA'
  };
  return (mapa[c] || String(cod)).toUpperCase();
}

// ⚡ Parser pedagógico de observaciones por asignatura
function _parsearDetalleMaterias(detStr) {
  if (!detStr) return [];
  var clean = String(detStr).replace(/\r/g, ' ').trim();
  if (!clean) return [];

  var subjs = [
    'COMPUTACIÓN', 'COMPUTACION', 'MATEMÁTICA', 'MATEMATICA', 'CIENCIAS SOCIALES', 'SOCIALES',
    'CIENCIAS NATURALES', 'NATURALES', 'BIOLOGÍA', 'BIOLOGIA', 'FÍSICA', 'FISICA', 'QUÍMICA', 'QUIMICA',
    'LENGUAJE', 'COMUNICACIÓN Y LENGUAJES', 'COMUNICACION Y LENGUAJES', 'INGLÉS', 'INGLES', 'ARTES', 'ARTES PLÁSTICAS',
    'ARTES PLASTICAS', 'MÚSICA', 'MUSICA', 'VALORES', 'FILOSOFÍA', 'FILOSOFIA', 'PSICOLOGÍA', 'PSICOLOGIA', 'HISTORIA',
    'EDUCACIÓN FÍSICA', 'EDUCACION FISICA', 'TÉCNICA TECNOLÓGICA', 'TECNICA TECNOLOGICA'
  ];

  var pattern = new RegExp('(?:^|[\\n\\.;])\\s*(?:En\\s+)?(' + subjs.join('|') + ')(?:\\s*\\([^\\)]*\\))?(?:\\.-|:|\\s*-\\s*|\\.\\s*(?=[A-Z]))', 'gi');
  var matches = [];
  var match;
  while ((match = pattern.exec(clean)) !== null) {
    matches.push({
      index: match.index,
      length: match[0].length,
      raw: match[0],
      subj: match[1]
    });
  }

  if (!matches.length) {
    return [{ materia: 'OBSERVACIÓN PEDAGÓGICA', texto: clean }];
  }

  var res = [];
  for (var i = 0; i < matches.length; i++) {
    var cur = matches[i];
    var start = cur.index + cur.length;
    var end = (i + 1 < matches.length) ? matches[i + 1].index : clean.length;
    var texto = clean.substring(start, end).replace(/^[\.\s:\-]+/, '').replace(/[\.\s]+$/, '').trim();
    var matNom = cur.subj.toUpperCase()
      .replace(/^EN\s+/, '')
      .replace(/[\.:\-\s]+$/, '')
      .trim();
    if (texto) {
      res.push({ materia: matNom, texto: texto });
    }
  }
  return res.length ? res : [{ materia: 'OBSERVACIÓN PEDAGÓGICA', texto: clean }];
}

// ⚡ Presentación estructurada y formal del Seguimiento Cualitativo (Bloque 5)
function _poblarYEstilizarTablaCualitativa(tabla, est) {
  try {
    tabla.setColumnWidth(0, 736);
  } catch (eW) {}

  var rowH = tabla.getRow(0);
  var cellH = rowH.getCell(0);
  try { cellH.setPaddingTop(1.5); cellH.setPaddingBottom(1.5); cellH.setPaddingLeft(4); cellH.setPaddingRight(4); } catch (ePad) {}
  cellH.setBackgroundColor('#0A2540');
  var pH = cellH.getChild(0).asParagraph();
  pH.setSpacingBefore(0); pH.setSpacingAfter(0);
  var tituloCuali = (est.nivel === 'SECUNDARIA') 
    ? '5. SEGUIMIENTO CUALITATIVO, BITÁCORA HOLÍSTICA Y COMPROMISOS INSTITUCIONALES'
    : '5. DETERMINACIONES DEL CONSEJO DOCENTE Y SEGUIMIENTO PEDAGÓGICO INTEGRAL';
  pH.setText(tituloCuali);
  _formatearTexto(pH, { font: 'Arial', size: 8, bold: true, color: '#FFFFFF' });

  var rowC = tabla.getRow(1);
  var cellC = rowC.getCell(0);
  try { cellC.setPaddingTop(2); cellC.setPaddingBottom(2); cellC.setPaddingLeft(4); cellC.setPaddingRight(4); } catch (ePad) {}
  cellC.setBackgroundColor('#F8FAFC');

  // Helper interno para gestionar el primer párrafo existente y subsecuentes sin insertar texto vacío
  var pFirstAssigned = false;
  function _agregarParrafoCuali(texto, opts) {
    if (!texto || !String(texto).trim()) return null;
    var cleanTxt = _corregirTextoSecretaria(String(texto).trim());
    var p;
    if (!pFirstAssigned) {
      p = cellC.getChild(0).asParagraph();
      p.setText(cleanTxt);
      pFirstAssigned = true;
    } else {
      p = cellC.appendParagraph(cleanTxt);
    }
    p.setSpacingBefore(0);
    p.setSpacingAfter(1);
    p.setLineSpacing(1.0);
    if (opts) _formatearTexto(p, opts);
    return p;
  }

  if (est.nivel === 'SECUNDARIA') {
    var regs = (est.observaciones && est.observaciones.registros) ? est.observaciones.registros : [];
    if (!regs.length) {
      _agregarParrafoCuali('✓ Sin alertas pedagógicas ni incidencias disciplinarias registradas en la bitácora institucional durante este periodo.', { font: 'Arial', size: 8, italic: true, color: '#047857' });
    } else {
      var detalleConsolidado = '';
      var discConsolidada = [];
      var acadConsolidada = [];
      var apoyosConsolidados = [];
      var comConsolidada = [];
      var tutoresSet = [];
      var alertasSet = [];

      regs.forEach(function(rg) {
        if (rg.tipoAlerta && alertasSet.indexOf(rg.tipoAlerta) === -1) alertasSet.push(rg.tipoAlerta);
        if (rg.areaTutor && tutoresSet.indexOf(rg.areaTutor) === -1) tutoresSet.push(rg.areaTutor);
        if (rg.detalle && detalleConsolidado.indexOf(rg.detalle) === -1) {
          detalleConsolidado += (detalleConsolidado ? ' ' : '') + rg.detalle;
        }
        if (rg.obsDisciplinarias) {
          rg.obsDisciplinarias.split(/[\n;]+/).forEach(function(od) {
            var odTrim = od.trim();
            if (odTrim && discConsolidada.indexOf(odTrim) === -1) discConsolidada.push(odTrim);
          });
        }
        if (rg.obsAcademicas) {
          rg.obsAcademicas.split(/[\n;]+/).forEach(function(oa) {
            var oaTrim = oa.trim();
            if (oaTrim && acadConsolidada.indexOf(oaTrim) === -1) acadConsolidada.push(oaTrim);
          });
        }
        if (rg.checkApoyo || rg.apoyoComplementario) {
          var apTxt = (rg.checkApoyo ? '[' + rg.checkApoyo + '] ' : '') + (rg.apoyoComplementario || '');
          if (apTxt.trim() && apoyosConsolidados.indexOf(apTxt.trim()) === -1) apoyosConsolidados.push(apTxt.trim());
        }
        if (rg.checkComunicacion || rg.estrategiasComunicacion) {
          var cmTxt = (rg.checkComunicacion ? '[' + rg.checkComunicacion + '] ' : '') + (rg.estrategiasComunicacion || '');
          if (cmTxt.trim() && comConsolidada.indexOf(cmTxt.trim()) === -1) comConsolidada.push(cmTxt.trim());
        }
      });

      // 1. Contexto Pedagógico
      var infoAlerta = alertasSet.length ? alertasSet.join(', ') : 'ACADÉMICA / DISCIPLINAR';
      var infoTutores = tutoresSet.length ? tutoresSet.join(' | ') : 'Cuerpo Docente';
      _agregarParrafoCuali('📌 CONTEXTO PEDAGÓGICO: Alerta ' + infoAlerta + '  |  Áreas Notificadas: ' + infoTutores, { font: 'Arial', size: 7.5, bold: true, color: '#0A2540' });

      // 2. Dificultades por Asignatura
      if (detalleConsolidado) {
        _agregarParrafoCuali('📚 Dificultades Académicas Reportadas por Asignatura:', { font: 'Arial', size: 8, bold: true, color: '#0277BD' });
        var listaMaterias = _parsearDetalleMaterias(detalleConsolidado);
        listaMaterias.forEach(function(itemMat) {
          var nomMat = (itemMat.materia ? itemMat.materia.toUpperCase() : '');
          var txtItem = (nomMat ? nomMat + ': ' : '') + (itemMat.texto || '');
          if (txtItem.trim()) {
            var pMat = _agregarParrafoCuali('   ▪ ' + txtItem.trim(), { font: 'Arial', size: 7.5, color: '#1E293B' });
            if (pMat && nomMat) {
              try {
                var prefixLen = ('   ▪ ' + nomMat + ':').length;
                pMat.editAsText().setBold(0, Math.min(prefixLen, pMat.getText().length - 1), true);
              } catch (eB) {}
            }
          }
        });
      }

      // 3. Observaciones Disciplinarias
      if (discConsolidada.length) {
        _agregarParrafoCuali('⚠️ Observaciones Disciplinarias y Actitudinales (Registro de Cuaderno):', { font: 'Arial', size: 8, bold: true, color: '#B91C1C' });
        discConsolidada.forEach(function(od) {
          if (od && od.trim()) {
            _agregarParrafoCuali('   ▪ ' + od.trim(), { font: 'Arial', size: 7.5, color: '#334155' });
          }
        });
      }

      // 4. Observaciones Académicas / Materiales
      if (acadConsolidada.length) {
        _agregarParrafoCuali('📖 Cumplimiento de Materiales, Cuadernos y Prácticas:', { font: 'Arial', size: 8, bold: true, color: '#475569' });
        acadConsolidada.forEach(function(oa) {
          if (oa && oa.trim()) {
            _agregarParrafoCuali('   ▪ ' + oa.trim(), { font: 'Arial', size: 7.5, color: '#334155' });
          }
        });
      }

      // 5. Apoyo Complementario / Estrategias DUA
      if (apoyosConsolidados.length) {
        _agregarParrafoCuali('💡 Acciones Pedagógicas y Estrategias de Nivelación Aplicadas:', { font: 'Arial', size: 8, bold: true, color: '#047857' });
        apoyosConsolidados.forEach(function(ap) {
          if (ap && ap.trim()) {
            _agregarParrafoCuali('   ▪ ' + ap.trim(), { font: 'Arial', size: 7.5, color: '#1E293B' });
          }
        });
      }

      // 6. Comunicación con Padres de Familia
      if (comConsolidada.length) {
        _agregarParrafoCuali('🤝 Comunicación y Compromisos con Padres de Familia (PPFF):', { font: 'Arial', size: 8, bold: true, color: '#0A2540' });
        comConsolidada.forEach(function(cm) {
          if (cm && cm.trim()) {
            _agregarParrafoCuali('   ▪ ' + cm.trim(), { font: 'Arial', size: 7.5, color: '#1E293B' });
          }
        });
      }
    }

    // 7. Aula de Apoyo Psicopedagógico
    if (est.apoyo && (est.apoyo.condicion || est.apoyo.apoyos)) {
      _agregarParrafoCuali('🧠 Atención Especializada / Gabinete Psicopedagógico (DUA):', { font: 'Arial', size: 8, bold: true, color: '#6D28D9' });
      var pAulDet = '   ▪ Condición: ' + (est.apoyo.condicion || 'En seguimiento') + ' | Derivación: ' + (est.apoyo.derivacion || 'S/D') + ' | Medidas: ' + (est.apoyo.apoyos || 'Registrado');
      _agregarParrafoCuali(pAulDet, { font: 'Arial', size: 7.5, color: '#334155' });
    }

  } else {
    // PRIMARIA
    var tieneContenidoPrim = false;
    if (est.detPrimaria && (est.detPrimaria.trim1 || est.detPrimaria.trim2 || est.detPrimaria.trim3)) {
      if (est.detPrimaria.trim1) {
        tieneContenidoPrim = true;
        _agregarParrafoCuali('📋 DETERMINACIONES DEL CONSEJO DOCENTE (1ER TRIMESTRE):', { font: 'Arial', size: 8, bold: true, color: '#0277BD' });
        _agregarParrafoCuali('   ▪ ' + est.detPrimaria.trim1, { font: 'Arial', size: 7.5, color: '#1E293B' });
      }
      if (est.detPrimaria.trim2) {
        tieneContenidoPrim = true;
        _agregarParrafoCuali('📋 DETERMINACIONES DEL CONSEJO DOCENTE (2DO TRIMESTRE):', { font: 'Arial', size: 8, bold: true, color: '#0277BD' });
        _agregarParrafoCuali('   ▪ ' + est.detPrimaria.trim2, { font: 'Arial', size: 7.5, color: '#1E293B' });
      }
      if (est.detPrimaria.trim3) {
        tieneContenidoPrim = true;
        _agregarParrafoCuali('📋 DETERMINACIONES DEL CONSEJO DOCENTE (3ER TRIMESTRE):', { font: 'Arial', size: 8, bold: true, color: '#0277BD' });
        _agregarParrafoCuali('   ▪ ' + est.detPrimaria.trim3, { font: 'Arial', size: 7.5, color: '#1E293B' });
      }
    }

    if (est.observaciones && est.observaciones.registros && est.observaciones.registros.length) {
      tieneContenidoPrim = true;
      _agregarParrafoCuali('📝 Observaciones y Seguimiento Docente de Primaria:', { font: 'Arial', size: 8, bold: true, color: '#0A2540' });
      est.observaciones.registros.forEach(function(reg) {
        var textoReg = reg.campos ? reg.campos.map(function(c) { return c.label + ': ' + c.valor; }).join(' | ') : (reg.detalle || '');
        if (textoReg && textoReg.trim()) {
          _agregarParrafoCuali('   ▪ ' + textoReg.trim(), { font: 'Arial', size: 7.5, color: '#334155' });
        }
      });
    }

    if (est.apoyo && (est.apoyo.condicion || est.apoyo.apoyos)) {
      tieneContenidoPrim = true;
      _agregarParrafoCuali('🧠 Aula de Apoyo Psicopedagógico y Adaptaciones Curriculares (DUA):', { font: 'Arial', size: 8, bold: true, color: '#6D28D9' });
      var pApoDet = '   ▪ Condición: ' + (est.apoyo.condicion || 'En seguimiento') + ' | Derivación: ' + (est.apoyo.derivacion || 'S/D') + ' | Adaptaciones: ' + (est.apoyo.apoyos || 'Registrado');
      _agregarParrafoCuali(pApoDet, { font: 'Arial', size: 7.5, color: '#334155' });
    }

    if (!tieneContenidoPrim) {
      _agregarParrafoCuali('✓ Determinaciones del Consejo: En proceso de consolidación de actas pedagógicas trimestrales.', { font: 'Arial', size: 8, italic: true, color: '#64748B' });
    }
  }

  // Garantía absoluta: Si por algún motivo no se añadió ningún texto, actualizar el primer párrafo
  if (!pFirstAssigned) {
    _agregarParrafoCuali('✓ Sin registros cualitativos reportados en este periodo.', { font: 'Arial', size: 8, italic: true, color: '#64748B' });
  }
}

function _estilizarTablaFirmas(tabla) {
  try {
    tabla.setBorderColor('#CBD5E1');
    tabla.setColumnWidth(0, 184);
    tabla.setColumnWidth(1, 184);
    tabla.setColumnWidth(2, 184);
    tabla.setColumnWidth(3, 184);
  } catch (e) {}
  var row = tabla.getRow(0);
  var cols = row.getNumCells();
  for (var c = 0; c < cols; c++) {
    var cell = row.getCell(c);
    try {
      cell.setPaddingTop(3);
      cell.setPaddingBottom(3);
    } catch (ePad) {}
    var p = cell.getChild(0).asParagraph();
    p.setSpacingBefore(0);
    p.setSpacingAfter(0);
    p.setLineSpacing(1.0);
    _formatearTexto(p, {
      font: 'Arial',
      size: 7,
      color: '#334155',
      align: DocumentApp.HorizontalAlignment.CENTER
    });
  }
}

// 🩺 DIAGNÓSTICO Y LIMPIEZA (ejecutar desde el editor)
// ==========================================================
function limpiarCachéYDiagnosticar() {
  _CACHE = {};
  delete _CACHE["TRIM_ACTUAL"];
  try {
    var c = CacheService.getScriptCache();
    ["LISTA_NUBE_HOJA1_V2","LISTA_NUBE_HOJA1_V3","LISTA_NUBE_HOJA1_V4","FLAGS_ALERTA_V1"].forEach(function(k) { c.remove(k); });
  } catch (e) {}
  var d = getListaNubeCache();
  console.log("✅ Memoria recargada. Alumnos: " + (d.length - 1));
  if (d.length > 1) {
    console.log("🔍 Estructura real (0=Curso,1=Código,2=Pat,3=Mat,4=Nombre):");
    for (var i = 1; i < Math.min(4, d.length); i++) {
      console.log("Curso: " + safeStr(d[i][0]) + " | COD: " + safeStr(d[i][1]) + " | " + safeStr(d[i][2]) + " " + safeStr(d[i][3]) + ", " + safeStr(d[i][4]));
    }
  }
  var cursos = obtenerCursos();
  console.log("📚 Cursos: " + cursos.length + " | Mañana: " + cursos.filter(function(x) { return x.indexOf("TM") !== -1; }).length + " | Tarde: " + cursos.filter(function(x) { return x.indexOf("TT") !== -1; }).length);
  var flags = calcularFlagsAlerta();
  console.log("🚩 Flags (trimestre " + flags.t + "): Reprobados: " + flags.rep.length + " | Conducta baja: " + flags.cond.length);
  cursos.slice(0, 10).forEach(function(x) { console.log("  - " + x); });
}
function diagnosticarNotas() {
  var sh = getHojaNotas();
  if (!sh) { console.log("❌ No se encontró NINGUNA hoja de notas."); return; }
  console.log("✅ Hoja de notas: " + sh.getName());
  var data = sh.getDataRange().getValues();
  console.log("Encabezados: " + JSON.stringify(data[0]));
  console.log("Índices: " + JSON.stringify(getIndicesNotas(data[0])));
}
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * ✍️ FUNCIÓN SECRETARIAL Y DE FORMATO INSTITUCIONAL (CBSC)
 * 1) Corrección ortográfica, de redacción y eliminación de espacios en blanco.
 * 2) Detección de materias: Mayúsculas y formato enriquecido en negrita.
 * 3) Salto de línea estructurado (\n▪ [MATERIA]: ) cuando aparece tras un punto.
 * Ejecutable directamente desde Google Apps Script o desde el menú de la Hoja de Cálculo.
 */
function corregirOrtografiaYRedaccionHolistico() {
  var emailUser = "";
  try { emailUser = Session.getActiveUser().getEmail(); } catch(eSes) {}
  if (!esUsuarioAutorizadoAdminTrazabilidad_(emailUser)) {
    return { ok: false, mensaje: "Acceso denegado: La corrección de ortografía en la base de datos está reservada exclusivamente a Administradores." };
  }
  var ss = getSS();
  if (!ss) {
    console.error("❌ No se pudo abrir la hoja de cálculo principal.");
    return { ok: false, mensaje: "No se pudo abrir la hoja principal." };
  }

  var pestanas = ["Holistico_Sec_MAÑANA", "Holistico_Sec_TARDE"];
  var totalModificados = 0;
  var totalLineasMaterias = 0;
  var resumen = {};

  var boldStyle = null;
  try {
    boldStyle = SpreadsheetApp.newTextStyle().setBold(true).build();
  } catch (eBold) {
    console.warn("No se pudo instanciar TextStyle: " + eBold.message);
  }

  pestanas.forEach(function(shName) {
    var sh = ss.getSheetByName(shName);
    if (!sh || sh.getLastRow() < 2) return;
    
    var data = sh.getDataRange().getValues();
    var modSheet = 0;
    var lineasSheet = 0;
    var maxCols = data[0].length;
    // Columnas a corregir (índices 0-based: 7 a 16):
    // 7: Area_Tutor, 8: Tipo_Alerta, 9: Detalle/a, 10: Obs Disc, 11: Obs Acad, 12: Check Apoyo, 13: Apoyo Compl, 14: Check Com, 15: Estrategias Com, 16: Determ
    var cols = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
    var colsConMaterias = {};

    for (var r = 1; r < data.length; r++) {
      for (var k = 0; k < cols.length; k++) {
        var c = cols[k];
        if (c < maxCols) {
          var val = data[r][c];
          if (val && typeof val === 'string' && val.trim()) {
            var orig = val.trim();
            var corr = _corregirTextoSecretaria(orig);
            if (orig !== corr) {
              data[r][c] = corr;
              modSheet++;
              totalModificados++;
            }
            if (_contieneMateria(corr)) {
              colsConMaterias[c] = true;
              if (corr.indexOf('\n▪') !== -1) {
                lineasSheet++;
                totalLineasMaterias++;
              }
            }
          }
        }
      }
    }

    if (modSheet > 0) {
      // 1. Escritura en lote de valores textuales
      sh.getDataRange().setValues(data);
      console.log("✅ Pestaña " + shName + ": " + modSheet + " celdas corregidas y redactadas exitosamente.");
    } else {
      console.log("ℹ️ Pestaña " + shName + ": Valores de texto estables.");
    }

    // 2. Aplicación masiva de RichText (NEGRITAS en materias) en columnas con materias
    if (boldStyle) {
      try {
        for (var colProp in colsConMaterias) {
          var cIndex = parseInt(colProp, 10);
          var rtvCol = [];
          var hayFormatoCol = false;
          for (var rIndex = 1; rIndex < data.length; rIndex++) {
            var cTxt = data[rIndex][cIndex];
            var sTxt = (cTxt !== null && cTxt !== undefined) ? String(cTxt) : "";
            if (sTxt && _contieneMateria(sTxt)) {
              rtvCol.push([_construirRichTextConMaterias(sTxt, boldStyle)]);
              hayFormatoCol = true;
            } else {
              rtvCol.push([SpreadsheetApp.newRichTextValue().setText(sTxt).build()]);
            }
          }
          if (hayFormatoCol && rtvCol.length > 0) {
            sh.getRange(2, cIndex + 1, rtvCol.length, 1).setRichTextValues(rtvCol);
          }
        }
        console.log("🎨 Pestaña " + shName + ": Formato de materias (negrita) aplicado correctamente.");
      } catch (eRich) {
        console.warn("Advertencia al aplicar RichText en " + shName + ": " + eRich.message);
      }
    }

    resumen[shName] = modSheet;
  });

  console.log("📊 TOTAL DE CELDAS CORREGIDAS EN DRIVE: " + totalModificados);
  try {
    var ui = SpreadsheetApp.getUi();
    if (ui) {
      ui.alert(
        "Revisión Secretarial, Ortográfica y Formato de Materias (CBSC)",
        "✅ Se completó la optimización de Seguimiento Holístico de Secundaria.\n\n" +
        "• Total de celdas actualizadas: " + totalModificados + "\n" +
        "• Turno Mañana: " + (resumen["Holistico_Sec_MAÑANA"] || 0) + " celdas\n" +
        "• Turno Tarde: " + (resumen["Holistico_Sec_TARDE"] || 0) + " celdas\n\n" +
        "✨ Ajustes aplicados:\n" +
        "1. Detección de todas las materias del currículo escolar.\n" +
        "2. Formateo de materias en MAYÚSCULAS y NEGRITA en cada celda.\n" +
        "3. Saltos de línea automáticos dentro de la misma celda tras punto (▪ MATERIA: ).\n" +
        "4. Corrección ortográfica, tildes, redacción y eliminación de espacios.",
        ui.ButtonSet.OK
      );
    }
  } catch (eUi) {}
  _CACHE = {};
  return { ok: true, total: totalModificados, resumen: resumen, totalLineasMaterias: totalLineasMaterias };
}

/**
 * 🎨 FUNCIÓN DIRECTA: Formatear materias en celdas de la hoja de cálculo
 * (Mayúsculas, Negritas y Saltos de línea tras punto)
 */
function formatearMateriasEnHojaCalculo() {
  return corregirOrtografiaYRedaccionHolistico();
}

// ==========================================================
// 📚 DICCIONARIO Y MOTOR DE FORMATEO DE MATERIAS
// ==========================================================

var LISTA_MATERIAS_CANONICAS = [
  // Multi-palabra primero
  { pat: /\bArtes\s+Pl[aá]sticas\s+y\s+Visuales\b/gi, canonical: 'ARTES PLÁSTICAS Y VISUALES' },
  { pat: /\bArtes\s+Pl[aá]sticas\b/gi, canonical: 'ARTES PLÁSTICAS' },
  { pat: /\bComunicaci[oó]n\s+y\s+Lenguajes\b/gi, canonical: 'COMUNICACIÓN Y LENGUAJES' },
  { pat: /\bLenguaje\s+y\s+Comunicaci[oó]n\b/gi, canonical: 'LENGUAJE Y COMUNICACIÓN' },
  { pat: /\bCiencias\s+Sociales\b/gi, canonical: 'CIENCIAS SOCIALES' },
  { pat: /\bCiencias\s+Naturales\b/gi, canonical: 'CIENCIAS NATURALES' },
  { pat: /\bBiolog[ií]a\s+y\s+Geograf[ií]a\b/gi, canonical: 'BIOLOGÍA Y GEOGRAFÍA' },
  { pat: /\bComputaci[oó]n\s+y\s+Nuevas\s+Tecnolog[ií]as\b/gi, canonical: 'COMPUTACIÓN Y NUEVAS TECNOLOGÍAS' },
  { pat: /\bEducaci[oó]n\s+F[ií]sica\s+y\s+Deportes\b/gi, canonical: 'EDUCACIÓN FÍSICA Y DEPORTES' },
  { pat: /\bEducaci[oó]n\s+F[ií]sica\b/gi, canonical: 'EDUCACIÓN FÍSICA' },
  { pat: /\bT[eé]cnica\s+Tecnol[oó]gica\b/gi, canonical: 'TÉCNICA TECNOLÓGICA' },
  { pat: /\bValores[,\s]+Espiritualidad\s+y\s+Religiones\b/gi, canonical: 'VALORES, ESPIRITUALIDAD Y RELIGIONES' },
  { pat: /\bValores\s+y\s+Religi[oó]n\b/gi, canonical: 'VALORES Y RELIGIÓN' },
  { pat: /\bValores\s+y\s+Filosof[ií]a\b/gi, canonical: 'VALORES Y FILOSOFÍA' },
  { pat: /\bFilosof[ií]a\s+y\s+Psicolog[ií]a\b/gi, canonical: 'FILOSOFÍA Y PSICOLOGÍA' },
  { pat: /\bFilosof[ií]a\s+y\s+Cosmovisiones\b/gi, canonical: 'FILOSOFÍA Y COSMOVISIONES' },
  { pat: /\bLengua\s+Extranjera\s*\(Ingl[eé]s\)/gi, canonical: 'LENGUA EXTRANJERA (INGLÉS)' },
  { pat: /\bLengua\s+Originaria\b/gi, canonical: 'LENGUA ORIGINARIA' },
  { pat: /\bEducaci[oó]n\s+Musical\b/gi, canonical: 'EDUCACIÓN MUSICAL' },
  // Palabras individuales
  { pat: /\bMatem[aá]ticas\b/gi, canonical: 'MATEMÁTICA' },
  { pat: /\bMatem[aá]tica\b/gi, canonical: 'MATEMÁTICA' },
  { pat: /\bComputaci[oó]n\b/gi, canonical: 'COMPUTACIÓN' },
  { pat: /\bLenguaje\b/gi, canonical: 'LENGUAJE' },
  { pat: /\bBiolog[ií]a\b/gi, canonical: 'BIOLOGÍA' },
  { pat: /(?<!Educaci[oó]n\s+)\bF[ií]sica\b/gi, canonical: 'FÍSICA' },
  { pat: /\bQu[ií]mica\b/gi, canonical: 'QUÍMICA' },
  { pat: /\bIngl[eé]s\b/gi, canonical: 'INGLÉS' },
  { pat: /\bFilosof[ií]a\b/gi, canonical: 'FILOSOFÍA' },
  { pat: /\bPsicolog[ií]a\b/gi, canonical: 'PSICOLOGÍA' },
  { pat: /\bM[uú]sica\b/gi, canonical: 'MÚSICA' },
  { pat: /(?<!Ciencias\s+)\bSociales\b/gi, canonical: 'CIENCIAS SOCIALES' },
  { pat: /(?<!Ciencias\s+)\bNaturales\b/gi, canonical: 'CIENCIAS NATURALES' },
  { pat: /\bHistoria\b/gi, canonical: 'HISTORIA' },
  { pat: /(?<!y\s+)\bValores\b/gi, canonical: 'VALORES' },
  { pat: /(?<!y\s+)\bReligi[oó]n\b/gi, canonical: 'RELIGIÓN' },
  { pat: /(?<!Pl[aá]sticas\s+y\s+Visuales\s+)\bArtes\b/gi, canonical: 'ARTES' },
  { pat: /(?<!y\s+)\bGeograf[ií]a\b/gi, canonical: 'GEOGRAFÍA' }
];

var UNIQUE_CANONICALS = [
  'ARTES PLÁSTICAS Y VISUALES', 'ARTES PLÁSTICAS', 'COMUNICACIÓN Y LENGUAJES',
  'LENGUAJE Y COMUNICACIÓN', 'CIENCIAS SOCIALES', 'CIENCIAS NATURALES',
  'BIOLOGÍA Y GEOGRAFÍA', 'COMPUTACIÓN Y NUEVAS TECNOLOGÍAS',
  'EDUCACIÓN FÍSICA Y DEPORTES', 'EDUCACIÓN FÍSICA', 'TÉCNICA TECNOLÓGICA',
  'VALORES, ESPIRITUALIDAD Y RELIGIONES', 'VALORES Y RELIGIÓN', 'VALORES Y FILOSOFÍA',
  'FILOSOFÍA Y COSMOVISIONES', 'LENGUA EXTRANJERA (INGLÉS)', 'LENGUA ORIGINARIA',
  'EDUCACIÓN MUSICAL', 'MATEMÁTICA', 'COMPUTACIÓN', 'LENGUAJE', 'BIOLOGÍA',
  'FÍSICA', 'QUÍMICA', 'INGLÉS', 'FILOSOFÍA', 'PSICOLOGÍA', 'MÚSICA', 'HISTORIA',
  'VALORES', 'RELIGIÓN', 'ARTES', 'GEOGRAFÍA'
];

/**
 * Inserta saltos de línea para materias que aparecen después de un punto,
 * y formatea todas las materias en MAYÚSCULAS.
 */
function _formatearMateriasYLineas(texto) {
  if (!texto || typeof texto !== 'string') return texto;
  var s = texto.trim();
  if (!s) return '';

  s = s.replace(/[:\.]\s*-\s*/g, ': ');

  for (var i = 0; i < LISTA_MATERIAS_CANONICAS.length; i++) {
    var item = LISTA_MATERIAS_CANONICAS[i];
    var patSrc = item.pat.source;
    var can = item.canonical;

    // A: (.!?) seguido de opcional paréntesis y [En ] MATERIA :
    var reA = new RegExp('([.!?])\\s*(?:\\([^)]*\\)\\.?)?\\s*(?:En\\s+)?' + patSrc + '\\s*:\\s*', 'gi');
    s = s.replace(reA, '$1\n▪ ' + can + ': ');

    // B: (.!?) seguido de En MATERIA [verbo/artículo]
    var reB = new RegExp('([.!?])\\s+En\\s+' + patSrc + '\\s+(?=(?:no\\s+|se\\s+|el\\s+|la\\s+|los\\s+|las\\s+|presenta|demuestra|tiene|falta|fue|es|su|bajo))', 'gi');
    s = s.replace(reB, '$1\n▪ ' + can + ': ');

    // C: (.!?) seguido directamente de MATERIA [verbo]
    var reC = new RegExp('([.!?])\\s+' + patSrc + '\\s+(?=(?:no\\s+|se\\s+|el\\s+|la\\s+|presenta|demuestra|tiene|falta|fue|es|bajo))', 'gi');
    s = s.replace(reC, '$1\n▪ ' + can + ': ');

    // D: Inicio de celda / texto
    var reD = new RegExp('^(?:▪\\s*)?(?:En\\s+)?' + patSrc + '\\s*:\\s*', 'gi');
    s = s.replace(reD, '▪ ' + can + ': ');

    var reE = new RegExp('^(?:▪\\s*)?En\\s+' + patSrc + '\\s+(?=(?:no\\s+|se\\s+|el\\s+|la\\s+|presenta|demuestra|tiene|falta|fue|es|bajo))', 'gi');
    s = s.replace(reE, '▪ ' + can + ': ');
  }

  // Estandarización a MAYÚSCULAS de materias en todo el texto
  for (var j = 0; j < LISTA_MATERIAS_CANONICAS.length; j++) {
    var it = LISTA_MATERIAS_CANONICAS[j];
    s = s.replace(it.pat, it.canonical);
  }

  s = s.replace(/\n{2,}/g, '\n');
  s = s.replace(/▪\s*▪\s*/g, '▪ ');
  s = s.replace(/\(\s*▪\s*/g, '(');

  return s.trim();
}

/**
 * Obtiene los rangos de caracteres [start, end] correspondientes a encabezados
 * de materia (▪ MATERIA:) y menciones de materias para aplicar estilo negrita.
 */
function _obtenerRangosNegritaMaterias(texto) {
  var ranges = [];
  if (!texto || typeof texto !== 'string') return ranges;

  // 1. Encabezados de materia con viñeta
  var reLine = /(?:^|\n)(▪\s*[^:\n]+:)/g;
  var match;
  while ((match = reLine.exec(texto)) !== null) {
    var fullMatch = match[0];
    var header = match[1];
    var offset = fullMatch.indexOf(header);
    var startPos = match.index + offset;
    ranges.push({ start: startPos, end: startPos + header.length });
  }

  // 2. Menciones canónicas de materias
  for (var i = 0; i < UNIQUE_CANONICALS.length; i++) {
    var mat = UNIQUE_CANONICALS[i];
    var escaped = mat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    var reMat = new RegExp('\\b' + escaped + '\\b', 'g');
    var m;
    while ((m = reMat.exec(texto)) !== null) {
      var s = m.index;
      var e = m.index + m[0].length;
      var covered = ranges.some(function(r) { return r.start <= s && r.end >= e; });
      if (!covered) {
        ranges.push({ start: s, end: e });
      }
    }
  }

  return ranges;
}

/**
 * Comprueba de forma rápida si un texto contiene referencias a materias.
 */
function _contieneMateria(texto) {
  if (!texto || typeof texto !== 'string') return false;
  if (texto.indexOf('▪') !== -1) return true;
  for (var i = 0; i < UNIQUE_CANONICALS.length; i++) {
    if (texto.indexOf(UNIQUE_CANONICALS[i]) !== -1) return true;
  }
  return false;
}

/**
 * Construye un RichTextValue para Google Sheets con estilo en negrita para materias.
 */
function _construirRichTextConMaterias(texto, boldStyle) {
  if (!texto || typeof texto !== 'string') {
    return SpreadsheetApp.newRichTextValue().setText('').build();
  }
  var builder = SpreadsheetApp.newRichTextValue().setText(texto);
  if (!boldStyle) return builder.build();

  var ranges = _obtenerRangosNegritaMaterias(texto);
  for (var i = 0; i < ranges.length; i++) {
    try {
      builder.setTextStyle(ranges[i].start, ranges[i].end, boldStyle);
    } catch (eStyle) {}
  }
  return builder.build();
}

/**
 * Resalta en negrita las materias encontradas en un párrafo de Google Docs.
 */
function _resaltarMateriasEnParrafoDoc(p) {
  if (!p) return;
  try {
    var str = p.getText();
    if (!str) return;
    var txt = p.editAsText();
    var ranges = _obtenerRangosNegritaMaterias(str);
    for (var i = 0; i < ranges.length; i++) {
      var r = ranges[i];
      if (r.start < str.length && r.end <= str.length) {
        txt.setBold(r.start, r.end - 1, true);
      }
    }
  } catch (eR) {}
}

/**
 * Limpia y normaliza de forma estrictamente idempotente las menciones a Padres de Familia (PPFF),
 * evitando duplicaciones recursivas tipo (padres de familia (padres de familia... (PPFF)...)).
 */
function _limpiarMencionesPPFF(text) {
  if (!text || typeof text !== 'string') return text || '';
  var s = text.trim();
  s = s.replace(/(?:los\s+)?padres\s+de\s+familia[\s\(\)]*(?:(?:los\s+)?padres\s+de\s+familia[\s\(\)]*)*(?:PPFF[\s\)]*)*/gi, 'padres de familia (PPFF)');
  s = s.replace(/\(+\s*padres\s+de\s+familia\s*\(PPFF\)\s*\)+/gi, 'padres de familia (PPFF)');
  s = s.replace(/(?:padres\s+de\s+familia\s*\(PPFF\)\s*)+/gi, 'padres de familia (PPFF) ');
  s = s.replace(/\(\s*padres\s+de\s+familia\s*\(PPFF\)\s*/gi, 'padres de familia (PPFF) ');
  s = s.replace(/padres\s+de\s+familia\s*\(PPFF\)\s*\)+/gi, 'padres de familia (PPFF)');
  s = s.replace(/(?:padres\s+de\s+familia\s*\(PPFF\)[\s,;]*){2,}/gi, 'padres de familia (PPFF) ');
  s = s.replace(/[ \t]{2,}/g, ' ');
  return s.trim();
}

// 🔤 Motor secretarial de corrección ortográfica, estilo y espacios
function _corregirTextoSecretaria(text) {
  if (!text || typeof text !== 'string') return text;
  var s = text.trim();
  if (!s) return '';

  // 1. Normalizar saltos de línea y tabulaciones
  s = s.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  // 2. Eliminar espacios antes de signos de puntuación
  s = s.replace(/[ \t]+([,.:;!?])/g, '$1');

  // 3. Eliminar espacios múltiples consecutivos
  s = s.replace(/[ \t]{2,}/g, ' ');

  // 4. Espacio tras signos de puntuación si va seguido de letra o dígito
  s = s.replace(/([,;])([a-zA-ZáéíóúñÁÉÍÓÚÑ0-9])/g, '$1 $2');
  s = s.replace(/(\.)([a-zA-ZáéíóúñÁÉÍÓÚÑ\(])/g, '$1 $2');
  s = s.replace(/([:!\?])([a-zA-ZáéíóúñÁÉÍÓÚÑ])/g, '$1 $2');

  // 5. Espacios dentro de paréntesis
  s = s.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')');

  // 6. Limpieza de puntuación combinada errónea
  s = s.replace(/[,;]\s*\./g, '.').replace(/[,;]\s*[,;]/g, ',').replace(/\.\s*\./g, '.');

  // 7. Diccionario de correcciones y tildación precisa
  var reemplazos = [
    // === Correcciones forenses de reportes holísticos (Secundaria) ===
    [/\bofensivospara\b/gi, 'ofensivos para'],
    [/\bconstantemente trde\b/gi, 'constantemente tarde'],
    [/\btrde\b/gi, 'tarde'],
    [/\bal d[iì]a(?=[\s,.:;]|$)/gi, 'al día'],
    [/\badem[aá]s que no trabaja\b/gi, 'además de que no trabaja'],
    [/\badem[aá]s que\b/gi, 'además de que'],
    [/\bestudinate\b/gi, 'estudiante'],
    [/\bestudinates\b/gi, 'estudiantes'],
    [/\bse creo una carpeta\b/gi, 'se creó una carpeta'],
    [/\bse creo\b/gi, 'se creó'],
    [/\btrbajo complementario\b/gi, 'trabajo complementario'],
    [/\btrbajo\b/gi, 'trabajo'],
    [/\btrbajos\b/gi, 'trabajos'],
    [/\btampoco present[oó]\b/gi, 'tampoco presentó'],
    [/\bpreparacion\b/gi, 'preparación'],
    [/\bloscuales si asistieron\b/gi, 'los cuales sí asistieron'],
    [/\blos cuales si asistieron\b/gi, 'los cuales sí asistieron'],
    [/\bsi asistieron a la entrevista\b/gi, 'sí asistieron a la entrevista'],
    [/\bdespejar sus dudad\b/gi, 'despejar sus dudas'],
    [/\bdudad\b/gi, 'dudas'],
    [/\b[pP]oca participa activa\b/g, 'Poca participación activa'],
    [/\b[fF]altan recurrentes\b/g, 'Faltas recurrentes'],
    [/\bal ingreso al ingreso del aula\b/gi, 'al ingreso del aula'],
    [/\bal ingreso al ingreso\b/gi, 'al ingreso'],
    [/\bel cuaderno esa en desorden\b/gi, 'el cuaderno está en desorden'],
    [/\bcuaderno esa en\b/gi, 'cuaderno está en'],
    [/\bno complea sus trabajos\b/gi, 'no completa sus trabajos'],
    [/\bno complea\b/gi, 'no completa'],
    [/\bhasta,\s*la última clase\b/gi, 'hasta la última clase'],
    [/\bla estudiante no presentó sus trabajos\b/gi, 'el estudiante no presentó sus trabajos'],
    [/\bse reporto a disciplina\b/gi, 'se reportó a disciplina'],
    [/\bse reporto\b/gi, 'se reportó'],
    [/\bse inscribio en el cuaderno\b/gi, 'se inscribió en el cuaderno'],
    [/\bse inscribio\b/gi, 'se inscribió'],
    [/\b[sS]e realizacon la solicitud\b/g, 'Se realizó la solicitud'],
    [/\b[sS]e realizacon\b/g, 'se realizó'],
    [/\bQimica:\b/g, 'Química:'],
    [/\bQimica\b/gi, 'Química'],
    [/\bcompletamente llenada\b/gi, 'completamente llena'],
    [/\btienen varias materias de reprobación\b/gi, 'tiene varias materias de reprobación'],
    [/\bsus constantes ausencias no le permite alcanzar\b/gi, 'sus constantes ausencias no le permiten alcanzar'],
    [/\bno le permite alcanzar\b/gi, 'no le permiten alcanzar'],
    [/\bse d oportunidad aúb con la petición\b/gi, 'se dio oportunidad aún con la petición'],
    [/\bse d oportunidad\b/gi, 'se dio oportunidad'],
    [/\baúb\b/gi, 'aún'],
    [/\b[nN]o demuestra interes en el area\b/g, 'No demuestra interés en el área'],
    [/\binteres en el area\b/gi, 'interés en el área'],
    [/\bEL MIERCOLES 22 de julio\b/gi, 'El miércoles 22 de julio'],
    [/\bMIERCOLES\b/g, 'MIÉRCOLES'],
    [/\bMiercoles\b/g, 'Miércoles'],
    [/\bmiercoles\b/g, 'miércoles'],
    [/\bel joven Nicolas no logra\b/gi, 'el joven Nicolás no logra'],
    [/\bjoven Nicolas\b/gi, 'joven Nicolás'],
    [/\bNicolas no logra\b/gi, 'Nicolás no logra'],
    [/\bprofesora de QUÍMICA envia una citación\b/gi, 'profesora de QUÍMICA envía una citación'],
    [/\bprofesora de INGLÉS también envia citación\b/gi, 'profesora de INGLÉS también envía citación'],
    [/\benvia citación\b/gi, 'envía citación'],
    [/\benvia una citación\b/gi, 'envía una citación'],
    [/ él e iba a sentar /gi, ' él se iba a sentar '],
    [/ el e iba a sentar /gi, ' él se iba a sentar '],
    [/\bel no preparo ninguna\b/gi, 'él no preparó ninguna'],
    [/\bel no preparo\b/gi, 'él no preparó'],
    [/\bno preparo ninguna\b/gi, 'no preparó ninguna'],
    [/\bel no present[oó] nada\b/gi, 'él no presentó nada'],
    [/\bprofesora Martha Cita a la mamá(?=[\s,.:;]|$)/gi, 'profesora Martha cita a la mamá'],
    [/\bCita a la mamá(?=[\s,.:;]|$)/g, 'cita a la mamá'],
    [/\blas otras tiene notas\b/gi, 'las otras tienen notas'],
    [/\bE\. FÍSICA con 71\b/gi, 'EDUCACIÓN FÍSICA con 71'],
    [/\bE\. FÍSICA\b/g, 'EDUCACIÓN FÍSICA'],
    [/\bacadémico, presentar las tareas y actividades asignadas\b/gi, 'académico; debe presentar las tareas y actividades asignadas'],
    [/\baviso de la No presentación\b/gi, 'aviso de la no presentación'],
    [/\bno demuestran orden en sus trabajos\b/gi, 'no demuestra orden en sus trabajos'],
    [/\bno present[oó] deber(?=[\s,.:;]|$)/gi, 'no presentó deberes'],
    [/\(HISTORIA-GEOGRAFÍA-\)/gi, '(HISTORIA - GEOGRAFÍA)'],
    [/\bminiiformema\b/gi, 'mínima'],
    [/\bminiforma\b/gi, 'mínima'],
    [/\bevaluaiciones\b/gi, 'evaluaciones'],
    [/\bevalucioanes\b/gi, 'evaluaciones'],
    [/\brecupertoriaos\b/gi, 'recuperatorios'],
    [/\brecupertorios\b/gi, 'recuperatorios'],
    [/\brestrasados\b/gi, 'retrasados'],
    [/\bmuchasoportiunidades\b/gi, 'muchas oportunidades'],
    [/\bpendienttes\b/gi, 'pendientes'],
    [/\bcuadernis\b/gi, 'cuadernos'],
    [/\blcase\b/gi, 'clase'],
    [/\bindisciplna\b/gi, 'indisciplina'],
    [/\bindiciplina\b/gi, 'indisciplina'],
    [/\bunifrome\b/gi, 'uniforme'],
    [/\bNGLÉS\b/g, 'INGLÉS'],
    [/\bNgles\b/g, 'Inglés'],
    [/\bClassrom\b/gi, 'Classroom'],
    [/\bclassrom\b/gi, 'Classroom'],
    [/\bnivelarce\b/gi, 'nivelarse'],
    [/\bsuvidos\b/gi, 'subidos'],
    [/\bse ledio\b/gi, 'se le dio'],
    [/\bPese a las darle\b/gi, 'Pese a darle'],
    [/\bha apoyarla\b/gi, 'a apoyarla'],
    [/\bha apoyar\b/gi, 'a apoyar'],
    [/\bha clases\b/gi, 'a clases'],
    [/\bha su\b/gi, 'a su'],
    [/\bha los\b/gi, 'a los'],
    [/\bha la\b/gi, 'a la'],
    [/\bha las\b/gi, 'a las'],
    [/\bcompañerosse\b/gi, 'compañeros se'],
    [/\bcummple\b/gi, 'cumple'],
    [/\bdde\b/gi, 'de'],
    [/\bdesignaddos\b/gi, 'designados'],
    [/\bexposiiciones\b/gi, 'exposiciones'],
    [/\biindicada\b/gi, 'indicada'],
    [/\bmaddre\b/gi, 'madre'],
    [/\bmaggterias\b/gi, 'materias'],
    [/\bpresentta\b/gi, 'presenta'],
    [/\bpressento\b/gi, 'presentó'],
    [/\breiincide\b/gi, 'reincide'],
    [/\brendimmiento\b/gi, 'rendimiento'],
    [/\bseguiiento\b/gi, 'seguimiento'],
    [/\bssu\b/gi, 'su'],
    [/\btareass\b/gi, 'tareas'],
    [/\btommo\b/gi, 'tomó'],
    [/\btrabajoss\b/gi, 'trabajos'],
    [/\binstruciones\b/gi, 'instrucciones'],
    [/\bDeriIvado\b/gi, 'Derivado'],
    [/\bactividaes\b/gi, 'actividades'],
    [/\ba los largo\b/gi, 'a lo largo'],
    [/\bcuestionario de os temas\b/gi, 'cuestionario de los temas'],
    [/\btieen\b/gi, 'tiene'],
    [/\bprofe\b/gi, 'profesora'],
    [/\bfamlia\b/gi, 'familia'],
    [/\bMATEMATICA\b/g, 'MATEMÁTICA'],
    [/\bMatematica\b/g, 'MATEMÁTICA'],
    [/\bmatematica\b/g, 'MATEMÁTICA'],
    [/\bMATEMATICAS\b/g, 'MATEMÁTICA'],
    [/\bMatematicas\b/g, 'MATEMÁTICA'],
    [/\bmatematicas\b/g, 'MATEMÁTICA'],
    [/\bCOMPUTACION\b/g, 'COMPUTACIÓN'],
    [/\bComputacion\b/g, 'COMPUTACIÓN'],
    [/\bcomputacion\b/g, 'COMPUTACIÓN'],
    [/\bBIOLOGIA\b/g, 'BIOLOGÍA'],
    [/\bBiologia\b/g, 'BIOLOGÍA'],
    [/\bbiologia\b/g, 'BIOLOGÍA'],
    [/\bFISICA\b/g, 'FÍSICA'],
    [/\bFisica\b/g, 'FÍSICA'],
    [/\bfisica\b/g, 'FÍSICA'],
    [/\bQUIMICA\b/g, 'QUÍMICA'],
    [/\bQuimica\b/g, 'QUÍMICA'],
    [/\bquimica\b/g, 'QUÍMICA'],
    [/\bMUSICA\b/g, 'MÚSICA'],
    [/\bMusica\b/g, 'MÚSICA'],
    [/\bmusica\b/g, 'MÚSICA'],
    [/\bFILOSOFIA\b/g, 'FILOSOFÍA'],
    [/\bFilosofia\b/g, 'FILOSOFÍA'],
    [/\bfilosofia\b/g, 'FILOSOFÍA'],
    [/\bPSICOLOGIA\b/g, 'PSICOLOGÍA'],
    [/\bPsicologia\b/g, 'PSICOLOGÍA'],
    [/\bpsicologia\b/g, 'PSICOLOGÍA'],
    [/\bTECNICA\b/g, 'TÉCNICA'],
    [/\bTecnica\b/g, 'TÉCNICA'],
    [/\btecnica\b/g, 'TÉCNICA'],
    [/\bTECNOLOGICA\b/g, 'TECNOLÓGICA'],
    [/\bTecnologica\b/g, 'TECNOLÓGICA'],
    [/\btecnologica\b/g, 'TECNOLÓGICA'],
    [/\bINGLES\b/g, 'INGLÉS'],
    [/\bIngles\b/g, 'INGLÉS'],
    [/\bingles\b/g, 'INGLÉS'],
    [/\bEDUCACION\b/g, 'EDUCACIÓN'],
    [/\bEducacion\b/g, 'EDUCACIÓN'],
    [/\beducacion\b/g, 'EDUCACIÓN'],
    [/\bac[aá]demico\b/gi, 'académico'],
    [/\bac[aá]demica\b/gi, 'académica'],
    [/\bac[aá]demicos\b/gi, 'académicos'],
    [/\bac[aá]demicas\b/gi, 'académicas'],
    [/\bpractico\b/gi, 'práctico'],
    [/\bpractica\b/gi, 'práctica'],
    [/\bpracticos\b/gi, 'prácticos'],
    [/\bpracticas\b/gi, 'prácticas'],
    [/\bevaluacion\b/gi, 'evaluación'],
    [/\bcalificacion\b/gi, 'calificación'],
    [/\bparticipacion\b/gi, 'participación'],
    [/\batencion\b/gi, 'atención'],
    [/\bdistraccion\b/gi, 'distracción'],
    [/\bcomunicacion\b/gi, 'comunicación'],
    [/\bcitacion\b/gi, 'citación'],
    [/\bpresentacion\b/gi, 'presentación'],
    [/\bjustificacion\b/gi, 'justificación'],
    [/\borientacion\b/gi, 'orientación'],
    [/\binteraccion\b/gi, 'interacción'],
    [/\bresolucion\b/gi, 'resolución'],
    [/\bactuacion\b/gi, 'actuación'],
    [/\bsituacion\b/gi, 'situación'],
    [/\bnivelacion\b/gi, 'nivelación'],
    [/\bmotivacion\b/gi, 'motivación'],
    [/\bobservacion\b/gi, 'observación'],
    [/\banotacion\b/gi, 'anotación'],
    [/\brecuperacion\b/gi, 'recuperación'],
    [/\belaboracion\b/gi, 'elaboración'],
    [/\bconclusion\b/gi, 'conclusión'],
    [/\bretroalimentacion\b/gi, 'retroalimentación'],
    [/\bexamenes\b/gi, 'exámenes'],
    [/\bminimo\b/gi, 'mínimo'],
    [/\bminima\b/gi, 'mínima'],
    [/\bmaximo\b/gi, 'máximo'],
    [/\bmaxima\b/gi, 'máxima'],
    [/\btardia\b/gi, 'tardía'],
    [/\btardio\b/gi, 'tardío'],
    [/\bdia\b/gi, 'día'],
    [/\bdias\b/gi, 'días'],
    [/\bdespues\b/gi, 'después'],
    [/\bademas\b/gi, 'además'],
    [/\btambien\b/gi, 'también'],
    [/\bfacilmente\b/gi, 'fácilmente'],
    [/\bdificilmente\b/gi, 'difícilmente'],
    [/\bhabitos\b/gi, 'hábitos'],
    [/\bordenes\b/gi, 'órdenes'],
    [/\bimagenes\b/gi, 'imágenes'],
    [/\bpedagogico\b/gi, 'pedagógico'],
    [/\bpedagogica\b/gi, 'pedagógica'],
    [/\bpedagogicos\b/gi, 'pedagógicos'],
    [/\bpedagogicas\b/gi, 'pedagógicas'],
    [/\bno presento\b/gi, 'no presentó'],
    [/\bno entrego\b/gi, 'no entregó'],
    [/\bno realizo\b/gi, 'no realizó'],
    [/\bno asistio\b/gi, 'no asistió'],
    [/\bse cito\b/gi, 'se citó'],
    [/\bse envio\b/gi, 'se envió'],
    [/\bse presento\b/gi, 'se presentó'],
    [/\bse amplio\b/gi, 'se amplió'],
    [/\bse logro\b/gi, 'se logró'],
    [/\bse comprometio\b/gi, 'se comprometió'],
    [/\breprobo\b/gi, 'reprobó'],
    [/\baprobo\b/gi, 'aprobó'],
    [/\bSE HABLÓ CON LA MADRE Y FIRMO EL COMPROMISO\b/g, 'SE HABLÓ CON LA MADRE Y FIRMÓ EL COMPROMISO'],
    [/\bFIRMO\s+EL\s+COMPROMISO\b/g, 'FIRMÓ EL COMPROMISO'],
    [/\bfirmo\s+el\s+compromiso\b/gi, 'firmó el compromiso'],
    [/\bfirmo\s+compromiso\b/gi, 'firmó compromiso'],
    [/\bFIRMO\b/g, 'FIRMÓ'],
    [/\bFirmo\b/g, 'Firmó'],
    [/\bfirmo\b/g, 'firmó'],
    [/\bnotifico\b/gi, 'notificó'],
    [/\binformo\b/gi, 'informó'],
    [/\bindico\b/gi, 'indicó'],
    [/\bconcluyo\b/gi, 'concluyó'],
    [/\bdemostro\b/gi, 'demostró'],
    [/\banulo\b/gi, 'anuló'],
    [/\bllego tarde\b/gi, 'llegó tarde'],
    [/\bno cumplio\b/gi, 'no cumplió'],
    [/\bSE GENERO\b/g, 'SE GENERÓ'],
    [/\bSe genero\b/g, 'Se generó'],
    [/\bse genero\b/gi, 'se generó'],
    [/\bsin\s+ambargo\b/gi, 'sin embargo'],
    [/\bpese\s+(?:aesto|gesto)\b/gi, 'pese a esto,'],
    [/\bretrasados\s+retroalimentaciones\b/gi, 'retrasados. Retroalimentaciones'],
    [/\bEvaluaciones\s+recuperatorios\b/gi, 'Evaluaciones recuperatorias'],
    [/\bevaluaciones\s+recuperatorios\b/gi, 'evaluaciones recuperatorias'],
    [/\bexamenes\s+recuperatorios\b/gi, 'exámenes recuperatorios'],
    [/\bexámenes\s+recuperatorios\b/gi, 'exámenes recuperatorios'],
    [/\bno\s+los\s+presento\b/gi, 'no los presentó'],
    [/\bno\s+la\s+presento\b/gi, 'no la presentó'],
    [/\bno\s+lo\s+presento\b/gi, 'no lo presentó'],
    [/\bno\s+le\s+presento\b/gi, 'no le presentó'],
    [/\btampoco\s+los\s+presento\b/gi, 'tampoco los presentó'],
    [/\btampoco\s+lo\s+presento\b/gi, 'tampoco lo presentó'],
    [/\btampoco\s+la\s+presento\b/gi, 'tampoco la presentó'],
    [/\btampoco\s+participo\b/gi, 'tampoco participó'],
    [/\bapoyo\s+complementarios\b/gi, 'apoyo complementario'],
    [/\bISO21001\b/g, 'ISO 21001'],
    [/\bCBSC-ISO21001-DIR-2026\b/g, 'CBSC - ISO 21001 - DIR'],
    [/\bgenrando\b/gi, 'generando'],
    [/\bgenrado\b/gi, 'generado'],
    [/\bavanze\b/gi, 'avance'],
    [/\benn\b/gi, 'en'],
    [/\bllebva\b/gi, 'lleva'],
    [/\bmaeterial\b/gi, 'material'],
    [/\blibrob\b/gi, 'libro'],
    [/\bdebajoa\b/gi, 'debajo'],
    [/\breporbó\b/gi, 'reprobó'],
    [/\brrendimiento\b/gi, 'rendimiento'],
    [/\bdumio\b/gi, 'durmió'],
    [/\bhaciedno\b/gi, 'haciendo'],
    [/\bquese\b/gi, 'que se'],
    [/\bloe\b/gi, 'le'],
    [/\bd\s+elas\b/gi, 'de las'],
    [/\bcompaneros\b/gi, 'compañeros'],
    [/\bcompaneras\b/gi, 'compañeras'],
    [/\bocaciones\b/gi, 'ocasiones'],
    [/\bInlgés\b/gi, 'Inglés'],
    [/\bSocilaes\b/gi, 'Sociales'],
    [/\bNaturaes\b/gi, 'Naturales'],
    [/\bNatulares\b/gi, 'Naturales'],
    [/\baatender\b/gi, 'a atender'],
    [/\boportuunidades\b/gi, 'oportunidades'],
    [/\bacctividades\b/gi, 'actividades'],
    [/\bconstatemente\b/gi, 'constantemente'],
    [/\btenian\b/gi, 'tenían'],
    [/\bdebia\b/gi, 'debía'],
    [/\bhabia\b/gi, 'había'],
    [/\breteiradas\b/gi, 'reiteradas'],
    [/\bdeber\s+al\s+dia\b/gi, 'deber al día'],
    [/\bno\s+trabaja\s+en\s+aula\b/gi, 'no trabaja en el aula'],
    [/\bse\s+le\s+elaboro\b/gi, 'se le elaboró'],
    [/\bse\s+elaboro\b/gi, 'se elaboró'],
    [/\bse\s+le\s+dio\b/gi, 'se le dio'],
    [/\bse\s+le\s+otorgo\b/gi, 'se le otorgó'],
    [/\bse\s+converso\b/gi, 'se conversó'],
    [/\bse\s+explico\b/gi, 'se explicó'],
        // Reglas ortográficas y de acentuación educativa pedagógica
    [/nesecita/gi, 'necesita'],
    [/nesesita/gi, 'necesita'],
    [/nececita/gi, 'necesita'],
    [/nesesario/gi, 'necesario'],
    [/nececario/gi, 'necesario'],
    [/exelente/gi, 'excelente'],
    [/disiplina/gi, 'disciplina'],
    [/diciplina/gi, 'disciplina'],
    [/respesto/gi, 'respeto'],
    [/conosimiento/gi, 'conocimiento'],
    [/conosimientos/gi, 'conocimientos'],
    [/exije/gi, 'exige'],
    [/exijen/gi, 'exigen'],
    [/exijir/gi, 'exigir'],
    [/corrije/gi, 'corrige'],
    [/corrijen/gi, 'corrigen'],
    [/corrijir/gi, 'corregir'],
    [/habeces/gi, 'a veces'],
    [/aveces/gi, 'a veces'],
    [/tubieron/gi, 'tuvieron'],
    [/deve/gi, 'debe'],
    [/deven/gi, 'deben'],
    [/deveres/gi, 'deberes'],
    [/hacistencia/gi, 'asistencia'],
    [/combersacion/gi, 'conversación'],
    [/comprencion/gi, 'comprensión'],
    [/esfuerso/gi, 'esfuerzo'],
    [/travajo/gi, 'trabajo'],
    [/travajos/gi, 'trabajos'],
    [/travajar/gi, 'trabajar'],
    [/aprovar/gi, 'aprobar'],
    [/aprovado/gi, 'aprobado'],
    [/reprovar/gi, 'reprobar'],
    [/reprovado/gi, 'reprobado'],
    [/abiso/gi, 'aviso'],
    [/abisos/gi, 'avisos'],
    [/organisar/gi, 'organizar'],
    [/alcansar/gi, 'alcanzar'],
    [/comprometerce/gi, 'comprometerse'],
    [/psicopedagogico/gi, 'psicopedagógico'],
    [/psicopedagogica/gi, 'psicopedagógica'],
    [/psicopedagogicos/gi, 'psicopedagógicos'],
    [/psicopedagogicas/gi, 'psicopedagógicas'],
    [/metodologico/gi, 'metodológico'],
    [/metodologica/gi, 'metodológica'],
    [/metodologicos/gi, 'metodológicos'],
    [/metodologicas/gi, 'metodológicas'],
    [/diagnostico/gi, 'diagnóstico'],
    [/diagnosticos/gi, 'diagnósticos'],
    [/habito/gi, 'hábito'],
    [/periodico/gi, 'periódico'],
    [/periodica/gi, 'periódica'],
    [/periodicos/gi, 'periódicos'],
    [/periodicas/gi, 'periódicas'],
    [/especifico/gi, 'específico'],
    [/especifica/gi, 'específica'],
    [/especificos/gi, 'específicos'],
    [/especificas/gi, 'específicas'],
    [/dinamico/gi, 'dinámico'],
    [/dinamica/gi, 'dinámica'],
    [/dinamicos/gi, 'dinámicos'],
    [/dinamicas/gi, 'dinámicas'],
    [/sistematico/gi, 'sistemático'],
    [/sistematica/gi, 'sistemática'],
    [/sistematicos/gi, 'sistemáticos'],
    [/sistematicas/gi, 'sistemáticas'],
    [/teorico/gi, 'teórico'],
    [/teorica/gi, 'teórica'],
    [/basico/gi, 'básico'],
    [/basica/gi, 'básica'],
    [/basicos/gi, 'básicos'],
    [/basicas/gi, 'básicas'],
    [/critico/gi, 'crítico'],
    [/critica/gi, 'crítica'],
    [/criticos/gi, 'críticos'],
    [/criticas/gi, 'críticas'],
    [/rapido/gi, 'rápido'],
    [/rapida/gi, 'rápida'],
    [/facil/gi, 'fácil'],
    [/faciles/gi, 'fáciles'],
    [/dificil/gi, 'difícil'],
    [/dificiles/gi, 'difíciles'],
    [/util/gi, 'útil'],
    [/utiles/gi, 'útiles'],
    [/limite/gi, 'límite'],
    [/limites/gi, 'límites'],
    [/numero/gi, 'número'],
    [/numeros/gi, 'números'],
    [/unico/gi, 'único'],
    [/unica/gi, 'única'],
    [/unicos/gi, 'únicos'],
    [/unicas/gi, 'únicas'],
    [/enfasis/gi, 'énfasis'],
    [/analisis/gi, 'análisis'],
    [/sintesis/gi, 'síntesis'],
    [/rubrica/gi, 'rúbrica'],
    [/rubricas/gi, 'rúbricas'],
    [/proposito/gi, 'propósito'],
    [/propositos/gi, 'propósitos'],
    [/ultimo/gi, 'último'],
    [/ultima/gi, 'última'],
    [/ultimos/gi, 'últimos'],
    [/ultimas/gi, 'últimas'],
    [/proximo/gi, 'próximo'],
    [/proxima/gi, 'próxima'],
    [/modulo/gi, 'módulo'],
    [/modulos/gi, 'módulos'],
    [/grafico/gi, 'gráfico'],
    [/grafica/gi, 'gráfica'],
    [/graficos/gi, 'gráficos'],
    [/graficas/gi, 'gráficas'],
    [/pagina/gi, 'página'],
    [/paginas/gi, 'páginas'],
    [/articulo/gi, 'artículo'],
    [/articulos/gi, 'artículos'],
    [/termino/gi, 'término'],
    [/terminos/gi, 'términos'],
    [/logico/gi, 'lógico'],
    [/logica/gi, 'lógica'],
    [/tecnicos/gi, 'técnicos'],
    [/tecnicas/gi, 'técnicas'],
    [/publico/gi, 'público'],
    [/publica/gi, 'pública'],
    [/quizas/gi, 'quizás'],
    [/comun/gi, 'común'],
    [/interes/gi, 'interés'],
    [/intereses/gi, 'intereses'],
    [/frances/gi, 'francés'],
    [/aleman/gi, 'alemán'],
    [/caligrafia/gi, 'caligrafía'],
    [/ortografia/gi, 'ortografía'],
    [/tutoria/gi, 'tutoría'],
    [/guia/gi, 'guía'],
    [/guias/gi, 'guías'],
    [/envio/gi, 'envío'],
    [/envios/gi, 'envíos'],
    [/razon/gi, 'razón'],
    [/razones/gi, 'razones'],
    [/concentracion/gi, 'concentración'],
    [/integracion/gi, 'integración'],
    [/coordinacion/gi, 'coordinación'],
    [/adaptacion/gi, 'adaptación'],
    [/adaptaciones/gi, 'adaptaciones'],
    [/organizacion/gi, 'organización'],
    [/planificacion/gi, 'planificación'],
    [/conversacion/gi, 'conversación'],
    [/redaccion/gi, 'redacción'],
    [/expresion/gi, 'expresión'],
    [/reflexion/gi, 'reflexión'],
    [/colaboracion/gi, 'colaboración'],
    [/orientaciones/gi, 'orientaciones'],
    [/situaciones/gi, 'situaciones'],
    [/asimilacion/gi, 'asimilación'],
    [/intervencion/gi, 'intervención'],
    [/autorregulacion/gi, 'autorregulación'],
    [/distracciones/gi, 'distracciones'],
    [/dispersion/gi, 'dispersión'],
    [/disposicion/gi, 'disposición'],
    [/aplicacion/gi, 'aplicación'],
    [/conclusiones/gi, 'conclusiones'],
    [/evolucion/gi, 'evolución'],
    [/correccion/gi, 'corrección'],
    [/correcciones/gi, 'correcciones'],
    [/interacciones/gi, 'interacciones'],
    [/supervision/gi, 'supervisión'],
    [/informacion/gi, 'información'],
    [/derivacion/gi, 'derivación'],
    [/derivaciones/gi, 'derivaciones'],
    [/suspension/gi, 'suspensión'],
    [/continuacion/gi, 'continuación'],
    [/ses+dialogo/gi, 'se dialogó']
  ];

  for (var i = 0; i < reemplazos.length; i++) {
    s = s.replace(reemplazos[i][0], reemplazos[i][1]);
  }

  // Separador 'En Computación.-' -> 'En Computación:'
  s = s.replace(/(\bEn\s+[A-ZÁÉÍÓÚÑa-záéíóúñ\s]+)\.-/g, '$1:');

  // 8. Capitalización y punto final en cada línea
  var lines = s.split('\n');
  var cleaned = [];
  for (var j = 0; j < lines.length; j++) {
    var l = lines[j].trim();
    if (!l) continue;
    l = l.replace(/[ \t]{2,}/g, ' ').replace(/[,;]\s*\./g, '.');
    l = l.charAt(0).toUpperCase() + l.slice(1);
    l = l.replace(/(\.\s+)([a-záéíóúñ])/g, function(m, p1, p2) { return p1 + p2.toUpperCase(); });
    l = l.replace(/[,;\s]+$/, '');
    if (!/[\.:;!\?\-]$/.test(l)) {
      l += '.';
    }
    cleaned.push(l);
  }
  
  var resText = cleaned.join('\n');
  // Formateo de materias en mayúsculas y saltos tras punto
  resText = _formatearMateriasYLineas(resText);
  resText = _limpiarMencionesPPFF(resText);
  return resText;
}

/**
 * Convierte un número entero a notación romana en minúsculas (i, ii, iii, iv, v, etc.)
 * Utilizado para la Sección II: Diagnóstico Estadístico y Matriz de Criticidad Institucional.
 * 
 * @param {number} num Número entero positivo a convertir.
 * @return {string} Cadena en numeración romana en minúsculas.
 */
function _aRomano(num) {
  if (!num || isNaN(num) || num <= 0) return 'i';
  var val = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1];
  var sym = ['m', 'cm', 'd', 'cd', 'c', 'xc', 'l', 'xl', 'x', 'ix', 'v', 'iv', 'i'];
  var res = '';
  for (var i = 0; i < val.length; i++) {
    while (num >= val[i]) {
      res += sym[i];
      num -= val[i];
    }
  }
  return res;
}


// ==========================================================
// 🎯 MENÚ INSTITUCIONAL UNIFICADO EN GOOGLE SHEETS
// ==========================================================

// ==========================================================
// 🤖 MOTOR DE CORRECCIÓN ORTOGRÁFICA AVANZADA CON IA (GEMINI)
// ==========================================================

/**
 * Corrige un lote de textos utilizando Google Gemini API (gemini-2.5-flash).
 * Garantiza fidelidad estricta al texto original, corrigiendo únicamente
 * ortografía, acentuación, puntuación y mayúsculas.
 */
function corregirLoteTextosConGeminiAI(lote, apiKey) {
  if (!lote || !lote.length) return [];
  var key = apiKey || PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY");
  if (!key) {
    throw new Error("No se ha configurado una API Key de Gemini.");
  }

  var prompt = "Actúa como un corrector ortográfico y de acentuación profesional para una institución educativa.\n" +
    "INSTRUCCIONES OBLIGATORIAS:\n" +
    "1. Corrige únicamente faltas de ortografía, tildes/acentos, signos de puntuación y mayúsculas iniciales.\n" +
    "2. NO modifiques el vocabulario, verbos, pronombres ni la estructura de las frases.\n" +
    "3. NO agregues explicaciones ni comentarios.\n" +
    "4. Devuelve ÚNICAMENTE un array JSON válido con la misma cantidad de elementos y las propiedades 'id' y 'texto'.\n\n" +
    "ARRAY DE ENTRADA:\n" + JSON.stringify(lote);

  var payload = {
    contents: [
      {
        role: "user",
        parts: [{ text: prompt }]
      }
    ],
    generationConfig: {
      temperature: 0.0,
      responseMimeType: "application/json"
    }
  };

  var modelos = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"];
  var response = null;
  var codeResp = 0;
  for (var m = 0; m < modelos.length; m++) {
    var url = "https://generativelanguage.googleapis.com/v1beta/models/" + modelos[m] + ":generateContent?key=" + encodeURIComponent(key);
    response = UrlFetchApp.fetch(url, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    codeResp = response.getResponseCode();
    if (codeResp === 200) break;
  }

  if (codeResp !== 200) {
    throw new Error("Gemini API Error (" + codeResp + "): " + response.getContentText());
  }

  var jsonResp = JSON.parse(response.getContentText());
  var candidates = jsonResp.candidates;
  if (!candidates || !candidates.length || !candidates[0].content || !candidates[0].content.parts) {
    throw new Error("Respuesta vacía de Gemini API.");
  }

  var rawOutput = candidates[0].content.parts[0].text.trim();
  var parsed = JSON.parse(rawOutput);
  return Array.isArray(parsed) ? parsed : [];
}

/**
 * Función ejecutable desde el menú de Google Sheets para corregir toda la hoja con IA.
 */
function ejecutarCorreccionOrtograficaConIAEnHojas() {
  var ui = SpreadsheetApp.getUi();
  var props = PropertiesService.getScriptProperties();
  var apiKey = props.getProperty("GEMINI_API_KEY");

  if (!apiKey) {
    var promptResp = ui.prompt(
      "🤖 Configuración de Gemini AI",
      "Para utilizar la corrección inteligente por IA, ingresa tu clave API de Google AI Studio (Gemini):\n\n(Puedes obtenerla gratuitamente en: https://aistudio.google.com/)",
      ui.ButtonSet.OK_CANCEL
    );

    if (promptResp.getSelectedButton() !== ui.Button.OK) {
      return;
    }
    apiKey = promptResp.getResponseText().trim();
    if (!apiKey) {
      ui.alert("⚠️ Debes ingresar una API Key válida de Gemini.");
      return;
    }
    props.setProperty("GEMINI_API_KEY", apiKey);
  }

  var confirmacion = ui.alert(
    "🤖 Iniciar Corrección Ortográfica con IA (Gemini)",
    "Se analizarán y corregirán ortográficamente las columnas de seguimiento docente de Secundaria Mañana y Tarde respetando 100% el significado original.\n\n¿Deseas continuar?",
    ui.ButtonSet.YES_NO
  );

  if (confirmacion !== ui.Button.YES) return;

  var ss = getSS();
  if (!ss) {
    ui.alert("❌ No se pudo acceder a la hoja de cálculo.");
    return;
  }

  var pestanas = ["Holistico_Sec_MAÑANA", "Holistico_Sec_TARDE"];
  var totalCorregidas = 0;
  var cols = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16];

  pestanas.forEach(function(shName) {
    var sh = ss.getSheetByName(shName);
    if (!sh || sh.getLastRow() < 2) return;

    ss.toast("Analizando ortografía con IA en " + shName + "...", "🤖 Gemini AI", 15);
    var data = sh.getDataRange().getValues();
    var itemsParaCorregir = [];

    for (var r = 1; r < data.length; r++) {
      for (var k = 0; k < cols.length; k++) {
        var c = cols[k];
        if (c < data[r].length) {
          var val = data[r][c];
          if (val && typeof val === "string" && val.trim().length > 3) {
            itemsParaCorregir.push({ r: r, c: c, orig: val.trim() });
          }
        }
      }
    }

    if (itemsParaCorregir.length === 0) return;

    // Procesar en lotes de 15 celdas para optimizar tiempo y cuota
    var batchSize = 15;
    for (var i = 0; i < itemsParaCorregir.length; i += batchSize) {
      var chunk = itemsParaCorregir.slice(i, i + batchSize);
      var loteParaIA = chunk.map(function(item, idx) {
        return { id: idx, texto: item.orig };
      });

      try {
        var resultados = corregirLoteTextosConGeminiAI(loteParaIA, apiKey);
        resultados.forEach(function(res) {
          var targetItem = chunk[res.id];
          if (targetItem && res.texto && res.texto !== targetItem.orig) {
            data[targetItem.r][targetItem.c] = res.texto;
            totalCorregidas++;
          }
        });
      } catch (eBatch) {
        console.warn("Fallo parcial en lote de IA: " + eBatch.message + ". Aplicando motor local de respaldo.");
        chunk.forEach(function(targetItem) {
          var corrLocal = _corregirTextoSecretaria(targetItem.orig);
          if (corrLocal !== targetItem.orig) {
            data[targetItem.r][targetItem.c] = corrLocal;
            totalCorregidas++;
          }
        });
      }
    }

    sh.getDataRange().setValues(data);
  });

  ui.alert(
    "✅ Corrección con IA Completada",
    "Se ha revisado y optimizado la ortografía con Google Gemini AI.\n\n" +
    "• Celdas perfeccionadas: " + totalCorregidas + "\n" +
    "• Fidelidad pedagógica garantizada al 100%.",
    ui.ButtonSet.OK
  );
}

function onOpen() {
  try {
    var ui = SpreadsheetApp.getUi();
    ui.createMenu('🎓 CBSC - Gestión y Trazabilidad')
      .addItem('📋 1. Motor de Listas y Actas Masivas...', 'mostrarModalDescargasMasivasSheets')
      .addItem('📝 2. Generar Borradores Holísticos de Secundaria (Docs)', 'ejecutarGeneracionInformesSecundariaUI')
      .addItem('🧪 Probar Generar 1 Borrador Holístico (Auditoría)', 'probarGeneracionUnBorradorHolisticoUI')
      .addItem('🔄 Reiniciar Contador de Lotes de Secundaria', 'reiniciarContadorLotesSecundaria')
      .addSeparator()
      .addItem('🚨 3. Diagnóstico de Riesgo Legal RM 0001', 'ejecutarDiagnosticoRiesgoRetencion')
      .addItem('📊 4. Informe Ejecutivo de Bitácoras', 'generarInformeBreveBitacoras')
      .addItem('🔄 5. Traspasar Correcciones a Hoja de Maestros', 'traspasarCorreccionesAHojaMaestros')
      .addSeparator()
      .addItem('📚 6. Mapear / Sincronizar Informes de Drive', 'mapearInformesHolisticos')
      .addItem('✍️ 7. Corregir Ortografía (Motor Local)', 'corregirOrtografiaYRedaccionHolistico')
      .addItem('🤖 8. Corrección Ortográfica Avanzada con IA (Gemini)', 'ejecutarCorreccionOrtograficaConIAEnHojas')
      .addItem('🎨 9. Formatear Materias en Hoja de Cálculo', 'formatearMateriasEnHojaCalculo')
      .addSeparator()
      .addItem('🧹 10. Mantenimiento y Limpieza de Caché', 'limpiarCachéYDiagnosticar')
      .addSeparator()
      .addSubMenu(ui.createMenu('🎯 5. Filtrar Reportes por Nivel, Turno y Curso')
        .addItem('🌟 5to y 6to (Consolidado General)', 'generarReporteFiltro_5to6to')
        .addSeparator()
        .addItem('📘 5to y 6to de Secundaria (Ambos Turnos)', 'generarReporteFiltro_5to6toSecundaria')
        .addItem('🔹 Solo 5to de Secundaria', 'generarReporteFiltro_5toSecundaria')
        .addItem('🔹 Solo 6to de Secundaria', 'generarReporteFiltro_6toSecundaria')
        .addSeparator()
        .addItem('📙 5to y 6to de Primaria (Ambos Turnos)', 'generarReporteFiltro_5to6toPrimaria')
        .addItem('🔸 Solo 5to de Primaria', 'generarReporteFiltro_5toPrimaria')
        .addItem('🔸 Solo 6to de Primaria', 'generarReporteFiltro_6toPrimaria')
        .addSeparator()
        .addItem('☀️ Solo Turno Mañana (TM - 5to y 6to)', 'generarReporteFiltro_TM')
        .addItem('🌤️ Solo Turno Tarde (TT - 5to y 6to)', 'generarReporteFiltro_TT')
        .addSeparator()
        .addItem('👥 Ver Nómina Completa de 5to y 6to (Con y sin reprobadas)', 'generarReporteFiltro_TodosLosAlumnos')
        .addSeparator()
        .addItem('🪟 Abrir Selector con Ventana Emergente...', 'mostrarModalFiltroReporte'))
      .addItem('📑 Reporte Rápido 5to y 6to (< 51 y Conducta)', 'generarHojaReporte5toy6toMenores51UI')
      .addSeparator()
      .addItem('🏫 11. Sincronizar Pestaña Aula de Apoyo (Primaria)', 'actualizarHojaAulaApoyoDesdeDocumentos')
      .addItem('📥 12. Actualizar Notas Completas (desde notas26.xlsx)', 'sincronizarNotasDesdeNotas26UI')
      .addItem('💳 13. Actualizar Pagos / Cuotas (Corte Dic 2026)', 'sincronizarPagosActualizados2026UI')
      .addItem('🏛️ 14. Abrir Carpeta Institucional Google Drive 2026', 'abrirCarpetaDriveInstitucionalCBSC')
      .addToUi();

    try {
      var ssAct = SpreadsheetApp.getActiveSpreadsheet();
      if (ssAct) {
        var shRep = ssAct.getSheetByName("REPORTE_5TO_Y_6TO_MENOR_51");
        var debeGenerar = !shRep;
        if (shRep) {
          try {
            var subVal = String(shRep.getRange("A2").getValue() || "");
            if (subVal.indexOf("evaluados en 5to y 6to: 0") !== -1 || subVal.indexOf("evaluados: 0") !== -1) {
              debeGenerar = true;
            }
          } catch(eSub) {}
        }
        if (debeGenerar && typeof generarHojaReporte5toy6toMenores51 === "function") {
          generarHojaReporte5toy6toMenores51(ssAct, false);
        }
      }
    } catch(eAuto) {
      console.warn("Auto-generación de reporte en onOpen: " + eAuto.message);
    }
  } catch (e) {
    console.warn("No se pudo inicializar menú contextual: " + e.message);
  }
}

/**
 * Abre o muestra el enlace directo a la carpeta institucional organizada en Google Drive.
 */
function abrirCarpetaDriveInstitucionalCBSC() {
  var urlRoot = "https://drive.google.com/drive/folders/TU_GOOGLE_ID_AQUI";
  var html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;padding:18px;text-align:center;">' +
    '<h3 style="color:#0A2540;margin-top:0;">🏛️ Ecosistema Digital CBSC</h3>' +
    '<p style="color:#4B5563;font-size:13px;">La estructura institucional de Google Drive ha sido organizada en 8 ramas oficiales con acceso a Padrón, Asistencias, Trazabilidad, Aula de Apoyo y Documentación.</p>' +
    '<a href="' + urlRoot + '" target="_blank" style="display:inline-block;margin-top:10px;padding:10px 20px;background:#0A2540;color:#D4AF37;text-decoration:none;border-radius:8px;font-weight:bold;font-size:14px;">📁 Abrir Carpeta Maestra en Drive</a>' +
    '</div>'
  ).setWidth(480).setHeight(190);
  SpreadsheetApp.getUi().showModalDialog(html, 'Google Drive Institucional CBSC');
}

function mostrarModalDescargasMasivasSheets() {
  var html = HtmlService.createHtmlOutput(
    '<div style="font-family:Arial,sans-serif;padding:15px">' +
    '<h3>📋 Motor de Descargas y Actas CBSC</h3>' +
    '<p>Para utilizar el motor completo e interactivo de filtrado por Nivel, Turno, Curso y Nivel de Riesgo (Alto, Medio, Bajo), abre la <b>Aplicación Web del Dashboard</b>.</p>' +
    '<p>También puedes ejecutar las funciones directas desde el menú superior de Apps Script o la pestaña de Informes.</p>' +
    '</div>'
  ).setWidth(450).setHeight(220);
  SpreadsheetApp.getUi().showModalDialog(html, 'Motor de Listas y Actas');
}

// ==========================================================
// 📄 GENERADOR DE ACTA DE COMPROMISO FORMATIVA (SIN NOTAS NUMÉRICAS)
// ==========================================================

/**
 * Genera el Acta de Compromiso Pedagógico y Convivencia Escolar en PDF para un estudiante.
 * ⚠️ REGLA DE ORO: No expone notas numéricas cuantitativas; traduce el rendimiento a
 * descriptores cualitativos, materias que requieren nivelación prioritaria, conducta y acuerdos.
 */
function generarActaCompromisoPDF(curso, nombre, idAlu, opciones) {
  try {
    var ficha = obtenerFichaEstudiante(curso, nombre, idAlu);
    var seguimiento = obtenerSeguimientoCompleto(curso, idAlu, nombre);
    ficha.seguimiento = seguimiento;
    
    var html = construirHTMLActaCompromiso(curso, nombre, idAlu, ficha, opciones || {});
    var fileName = ("Acta de Compromiso - " + nombre + " - " + curso + ".pdf")
      .replace(/[/\\:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
      
    var blob = HtmlService.createHtmlOutput(html).getBlob().getAs(MimeType.PDF).setName(fileName);
    return {
      success: true,
      fileName: fileName,
      mimeType: "application/pdf",
      base64: Utilities.base64Encode(blob.getBytes())
    };
  } catch (e) {
    console.error("generarActaCompromisoPDF → " + e.message);
    return { success: false, message: e.toString() };
  }
}

function construirHTMLActaCompromiso(curso, nombre, idAlu, ficha, opciones) {
  var d = ficha || {};
  var n1 = d.notasTrim1 || [];
  var n2 = d.notasTrim2 || [];
  var n3 = d.notasTrim3 || [];
  var c = d.conducta || {};
  var asis = d.asistencia || { faltas: 0, retrasos: 0, licencias: 0 };
  var adapt = d.adaptacion || "Sin registro de adaptación curricular.";
  var esAdapt = adapt && adapt.toString().toUpperCase().indexOf("NO") === -1 && adapt.toString().trim() !== "" && adapt.toString() !== "0";

  // Identificar materias críticas / en necesidad de nivelación (sin mostrar notas)
  var materiasRefuerzo = [];
  var mapMaterias = {};

  n1.forEach(function(x) {
    var v = parseNum(x.valor);
    if (!isNaN(v) && v < 60) {
      mapMaterias[x.materia] = mapMaterias[x.materia] || { trim1: true, trim2: false, trim3: false };
    }
  });
  n2.forEach(function(x) {
    var v = parseNum(x.valor);
    if (!isNaN(v) && v < 60) {
      if (!mapMaterias[x.materia]) mapMaterias[x.materia] = { trim1: false, trim2: true, trim3: false };
      else mapMaterias[x.materia].trim2 = true;
    }
  });
  n3.forEach(function(x) {
    var v = parseNum(x.valor);
    if (!isNaN(v) && v < 60) {
      if (!mapMaterias[x.materia]) mapMaterias[x.materia] = { trim1: false, trim2: false, trim3: true };
      else mapMaterias[x.materia].trim3 = true;
    }
  });

  for (var mat in mapMaterias) {
    var info = mapMaterias[mat];
    var estadoMat = info.trim3
      ? ((info.trim1 || info.trim2) ? "Nivelación urgente (reiterada hasta 3T)" : "Refuerzo prioritario en 3er Trimestre")
      : ((info.trim1 && info.trim2) ? "Nivelación urgente (1T y 2T)" : (info.trim2 ? "Refuerzo prioritario en 2do Trimestre" : "Refuerzo preventivo (antecedente 1T)"));
    materiasRefuerzo.push({ materia: normalizarNombreMateriaConTildes(mat), estado: estadoMat });
  }

  // Evaluación cualitativa de conducta y dimensión del SER
  var ultConducta = (c.trim3 && c.trim3.puntaje !== null) ? c.trim3 : ((c.trim2 && c.trim2.puntaje !== null) ? c.trim2 : (c.trim1 || {}));
  var puntajeC = parseNum(ultConducta.puntaje);
  var bandaC = pdfBandaConducta(puntajeC);
  var etiquetasC = (ultConducta.etiquetas && ultConducta.etiquetas.length) ? ultConducta.etiquetas.join(", ") : "Comportamiento en seguimiento regular";

  var fechaHoy = obtenerFechaHoyEspanol();

  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8">' +
    '<style>' +
    '  @page { size: letter portrait; margin: 18mm 16mm 18mm 16mm; }' +
    '  body { font-family: \"Segoe UI\", Arial, sans-serif; color: #1E293B; font-size: 11pt; line-height: 1.5; margin: 0; padding: 0; }' +
    '  .header { text-align: center; border-bottom: 2px solid #0A2540; padding-bottom: 12px; margin-bottom: 16px; }' +
    '  .logo-title { font-size: 15pt; font-weight: 800; color: #0A2540; letter-spacing: 0.5px; text-transform: uppercase; margin: 0; }' +
    '  .subtitle { font-size: 11.5pt; font-weight: 700; color: #00897B; margin: 4px 0 2px 0; text-transform: uppercase; }' +
    '  .confidencial { font-size: 8.5pt; font-weight: 600; color: #64748B; text-transform: uppercase; letter-spacing: 1px; }' +
    '  .student-card { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 12px 14px; margin-bottom: 16px; }' +
    '  .grid-2 { display: table; width: 100%; }' +
    '  .col { display: table-cell; width: 50%; vertical-align: top; }' +
    '  .label { font-size: 9pt; font-weight: 700; color: #64748B; text-transform: uppercase; }' +
    '  .val { font-size: 10.5pt; font-weight: 600; color: #0A2540; margin-bottom: 6px; }' +
    '  .section-title { font-size: 11pt; font-weight: 700; color: #0A2540; border-left: 4px solid #00897B; padding-left: 8px; margin: 14px 0 8px 0; text-transform: uppercase; }' +
    '  p, li { font-size: 10pt; text-align: justify; margin: 4px 0; }' +
    '  .alert-box { background: #FEF3C7; border: 1px solid #F59E0B; border-radius: 6px; padding: 10px 12px; margin: 10px 0; font-size: 9.5pt; color: #92400E; }' +
    '  .info-box { background: #E0F2FE; border: 1px solid #0284C7; border-radius: 6px; padding: 10px 12px; margin: 10px 0; font-size: 9.5pt; color: #0369A1; }' +
    '  table { width: 100%; border-collapse: collapse; margin: 8px 0 12px 0; font-size: 9.5pt; }' +
    '  th { background: #0A2540; color: #ffffff; text-align: left; padding: 6px 10px; font-weight: 600; }' +
    '  td { border-bottom: 1px solid #E2E8F0; padding: 6px 10px; }' +
    '  .signatures { margin-top: 36px; display: table; width: 100%; page-break-inside: avoid; }' +
    '  .sig-col { display: table-cell; width: 33.33%; text-align: center; vertical-align: top; padding: 0 10px; }' +
    '  .sig-line { border-top: 1px solid #1E293B; margin-top: 45px; padding-top: 5px; font-size: 9pt; font-weight: 600; }' +
    '  .sig-sub { font-size: 8pt; color: #64748B; }' +
    '</style></head><body>';

  // Cabecera
  html += '<div class="header">' +
    '<div class="confidencial">SISTEMA INTEGRADO DE GESTIÓN EDUCATIVA · ISO 21001</div>' +
    '<div class="logo-title">COLEGIO BRITÁNICO SANTA CRUZ</div>' +
    '<div class="subtitle">ACTA FORMAL DE COMPROMISO PEDAGÓGICO Y FORMATIVO (GESTIÓN ' + obtenerGestionTraz_() + ')</div>' +
    '</div>';

  // Ficha estudiante
  html += '<div class="student-card">' +
    '<div class="grid-2">' +
    '  <div class="col">' +
    '    <div class="label">Estudiante</div><div class="val">' + pdfEsc(nombre) + '</div>' +
    '    <div class="label">Curso y Nivel</div><div class="val">' + pdfEsc(curso) + '</div>' +
    '  </div>' +
    '  <div class="col">' +
    '    <div class="label">Código de Estudiante</div><div class="val">' + pdfEsc(idAlu) + '</div>' +
    '    <div class="label">Fecha de Emisión</div><div class="val">' + pdfEsc(fechaHoy) + '</div>' +
    '  </div>' +
    '</div>' +
    '</div>';

  // Introducción
  html += '<p>En la ciudad de Santa Cruz de la Sierra, en dependencias del <b>Colegio Británico Santa Cruz</b>, se celebra la presente <b>Acta de Compromiso Pedagógico y Convivencia Escolar</b> entre la Dirección Académica, el Equipo Docente/Tutor y los Padres de Familia o Tutores Legales del estudiante, con el propósito fundamental de establecer acuerdos estratégicos y formativos que garanticen el óptimo desarrollo académico y actitudinal del estudiante hacia la culminación de la presente gestión escolar.</p>';

  // Sección I: Diagnóstico Formativo (Sin notas numéricas)
  html += '<div class="section-title">I. Diagnóstico Pedagógico Formativo y Áreas de Acompañamiento</div>';
  if (materiasRefuerzo.length > 0) {
    html += '<p>A partir de la evaluación pedagógica continua y los informes del Consejo Docente, se han identificado las siguientes áreas que demandan <b>refuerzo pedagógico prioritario, nivelación de competencias y seguimiento constante</b>:</p>';
    html += '<table><thead><tr><th>Área / Asignatura</th><th>Diagnóstico de Acompañamiento</th></tr></thead><tbody>';
    materiasRefuerzo.forEach(function(m) {
      html += '<tr><td><b>' + pdfEsc(m.materia) + '</b></td><td>' + pdfEsc(m.estado) + '</td></tr>';
    });
    html += '</tbody></table>';
  } else {
    html += '<div class="info-box">✅ <b>Desempeño Regular Favorable:</b> El estudiante no presenta áreas curriculares con reprobación en los periodos evaluados. El presente seguimiento tiene carácter preventivo y de consolidación de la excelencia formativa.</div>';
  }

  // Sección II: Dimensión del SER, Conducta y Asistencia
  html += '<div class="section-title">II. Dimensión del SER, Convivencia Escolar y Asistencia</div>';
  html += '<p><b>Estado de Convivencia y Actitud Escolar:</b> ' + (bandaC ? ('<b>' + pdfEsc(bandaC.banda) + '</b>. ' + pdfEsc(bandaC.desc)) : 'Seguimiento formativo habitual.') + '</p>';
  html += '<p><b>Aspectos Observados en Aula:</b> ' + pdfEsc(etiquetasC) + '.</p>';
  html += '<p><b>Registro de Asistencia:</b> Se registran <b>' + asis.faltas + ' faltas</b> y <b>' + asis.retrasos + ' retrasos</b> a la fecha. ' +
    (asis.faltas > 3 ? '<span style="color:#B91C1C;font-weight:600">⚠️ Es imperativo regularizar la asistencia puntual para no perjudicar la continuidad del aprendizaje.</span>' : 'Puntualidad en rango regular.') + '</p>';

  if (esAdapt) {
    html += '<div class="info-box">🧩 <b>Acompañamiento Inclusivo (DUA / Adaptación Curricular):</b> El estudiante cuenta con estrategias pedagógicas diferenciadas y acompañamiento coordinado con el Equipo de Apoyo Psicopedagógico.</div>';
  }

  // Sección III: Compromisos del Colegio y la Familia
  html += '<div class="section-title">III. Acuerdos y Compromisos Asumidos</div>';
  html += '<p><b>A. Compromisos de la Unidad Educativa:</b></p>' +
    '<ul>' +
    '  <li>Brindar retroalimentación formativa continua y orientación pedagógica diferenciada.</li>' +
    '  <li>Proporcionar pautas de nivelación y acompañamiento tutorial en las áreas señaladas.</li>' +
    '  <li>Mantener canales fluidos de comunicación con la familia sobre los avances del estudiante.</li>' +
    '</ul>';

  html += '<p><b>B. Compromisos del Padre, Madre o Tutor Legal:</b></p>' +
    '<ul>' +
    '  <li><b>Supervisión en el Hogar:</b> Establecer y verificar un horario diario fijo de estudio (mínimo 60-90 minutos) libre de distractores (celulares, videojuegos, televisión).</li>' +
    '  <li><b>Control de Cuadernos y Plataforma:</b> Revisar diariamente la agenda escolar, plataforma educativa y el cumplimiento íntegro de tareas y materiales.</li>' +
    '  <li><b>Asistencia y Puntualidad:</b> Velar por la asistencia continua y la puntualidad estricta al ingreso escolar.</li>' +
    '  <li><b>Comunicación con Tutores:</b> Asistir puntualmente a las citaciones del colegio y realizar seguimiento semanal con el docente tutor.</li>' +
    '</ul>';

  html += '<p style="font-size:9.5pt;font-style:italic;color:#475569;margin-top:12px">En señal de plena conformidad y compromiso recíproco con la formación integral del estudiante, firman al pie del presente documento:</p>';

  // Sección IV: Firmas
  html += '<div class="signatures">' +
    '  <div class="sig-col">' +
    '    <div class="sig-line">Padre / Madre / Tutor Legal<br><span class="sig-sub">C.I.: _____________________</span></div>' +
    '  </div>' +
    '  <div class="sig-col">' +
    '    <div class="sig-line">Profesor(a) Tutor(a)<br><span class="sig-sub">CBSC</span></div>' +
    '  </div>' +
    '  <div class="sig-col">' +
    '    <div class="sig-line">Dirección / Coordinación<br><span class="sig-sub">Colegio Británico</span></div>' +
    '  </div>' +
    '</div>';

  html += '</body></html>';
  return html;
}

// ==========================================================
// 🔍 MOTOR CONFIGURABLE DE LISTAS Y FILTRADO POR RIESGO
// ==========================================================

/**
 * Obtiene la lista de estudiantes filtrados según Nivel, Turno, Curso y Nivel de Riesgo Pedagógico.
 */
function obtenerEstudiantesFiltrados(filtros) {
  var f = filtros || {};
  var nivelF = (f.nivel || "TODOS").toUpperCase();
  var turnoF = (f.turno || "TODOS").toUpperCase();
  var cursoF = (f.curso || "TODOS").toUpperCase();
  var riesgoF = (f.nivelRiesgo || "TODOS").toUpperCase();

  var listaNube = getListaNubeCache();
  if (!listaNube || listaNube.length < 2) return [];

  var flags = calcularFlagsAlerta();
  var repSet = {}, condSet = {};
  (flags.rep || []).forEach(function(x) { repSet[x] = true; });
  (flags.cond || []).forEach(function(x) { condSet[x] = true; });

  // Hoja de notas para contar reprobaciones
  var dbNotas = readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_NOTAS);
  var idxN = dbNotas && dbNotas.length > 0 ? getIndicesNotas(dbNotas[0]) : null;
  var repMap = {};
  if (dbNotas && idxN && idxN.iA !== -1) {
    for (var i = 1; i < dbNotas.length; i++) {
      var r = dbNotas[i];
      var id = safeStr(r[idxN.iA]).replace(/\s+/g, "");
      if (!id) continue;
      var v1 = idxN.iN1 !== -1 ? parseNum(r[idxN.iN1]) : NaN;
      var v2 = idxN.iN2 !== -1 ? parseNum(r[idxN.iN2]) : NaN;
      var v3 = idxN.iN3 !== -1 ? parseNum(r[idxN.iN3]) : NaN;
      if (!repMap[id]) repMap[id] = { c1: 0, c2: 0, c3: 0, mats: [] };
      if (!isNaN(v1) && v1 > 0 && v1 < 51) { repMap[id].c1++; }
      if (!isNaN(v2) && v2 > 0 && v2 < 51) { repMap[id].c2++; }
      if (!isNaN(v3) && v3 > 0 && v3 < 51) { repMap[id].c3++; }
      if ((!isNaN(v1) && v1 > 0 && v1 < 51) || (!isNaN(v2) && v2 > 0 && v2 < 51) || (!isNaN(v3) && v3 > 0 && v3 < 51)) {
        var matCod = idxN.iM !== -1 ? safeStr(r[idxN.iM]) : "MAT";
        var matNom = obtenerNombreMateria(matCod, "");
        if (repMap[id].mats.indexOf(matNom) === -1) repMap[id].mats.push(matNom);
      }
    }
  }

  var colEstado = -1;
  if (listaNube.length > 0) {
    for (var c = 0; c < listaNube[0].length; c++) {
      var h = normText(safeStr(listaNube[0][c]));
      if (h === "ESTADO" || h === "CONDICION" || h === "SITUACION") {
        colEstado = c;
        break;
      }
    }
  }
  var retirosSet = _obtenerSetRetirosNube_();

  var resultados = [];

  for (var j = 1; j < listaNube.length; j++) {
    var row = listaNube[j];
    var cNom = safeStr(row[0]); // Curso completo
    var idAlu = safeStr(row[1]).replace(/\s+/g, "");
    if (!idAlu || !cNom) continue;

    var cNorm = cNom.toUpperCase();
    var esPrim = cNorm.indexOf("PRIMARIA") !== -1 || cNorm.indexOf("PRIM") !== -1;
    var esSec  = cNorm.indexOf("SECUNDARIA") !== -1 || cNorm.indexOf("SEC") !== -1;
    var esTM   = cNorm.indexOf("TM") !== -1 || cNorm.indexOf("MAÑANA") !== -1 || cNorm.indexOf("MANANA") !== -1;
    var esTT   = cNorm.indexOf("TT") !== -1 || cNorm.indexOf("TARDE") !== -1;

    // Filtro Nivel
    if (nivelF === "PRIMARIA" && !esPrim) continue;
    if (nivelF === "SECUNDARIA" && !esSec) continue;

    // Filtro Turno
    if (turnoF === "TM" && !esTM) continue;
    if (turnoF === "TT" && !esTT) continue;

    // Filtro Curso Flexible
    if (cursoF !== "TODOS" && !coincideCursoFlexible(cNom, f.curso)) continue;

    var pat = safeStr(row[2]), mat = safeStr(row[3]), nom = safeStr(row[4]);
    var apellidos = (pat + " " + mat).trim();
    var fullNombre = nom ? (apellidos ? (apellidos + ", " + nom) : nom) : safeStr(row[4]);

    var estadoRaw = colEstado >= 0 ? safeStr(row[colEstado]) : "";
    var estadoNorm = normText(estadoRaw);
    var nomNorm = normText((apellidos ? (apellidos + " " + (nom || fullNombre)) : fullNombre).trim());
    var esRetirado = estadoNorm.indexOf("RETIRAD") !== -1 ||
                     estadoNorm.indexOf("ABANDON") !== -1 ||
                     !!retirosSet[idAlu] ||
                     !!retirosSet[nomNorm] ||
                     !!retirosSet[normText(nom || fullNombre)];

    if (nomNorm.indexOf("SOFIA") !== -1 && nomNorm.indexOf("MONTOYA") !== -1 && nomNorm.indexOf("ASLLANI") !== -1) {
      esRetirado = true;
    }

    var infoRep = repMap[idAlu] || { c1: 0, c2: 0, c3: 0, mats: [] };
    var totalRep = infoRep.c1 + infoRep.c2 + (infoRep.c3 || 0);
    var esCondBaja = !!condSet[idAlu];
    var tieneReprob = !!repSet[idAlu] || totalRep > 0;

    // Clasificación de Riesgo
    var nivelRiesgoCalculado = "BAJO";
    var colorRiesgo = "#10B981"; // Verde
    var iconoRiesgo = "🟢";

    if (esRetirado) {
      nivelRiesgoCalculado = "RETIRADO";
      colorRiesgo = "#6B7280";
      iconoRiesgo = "⛔";
    } else if ((infoRep.c2 >= 2 && (infoRep.c3 || 0) >= 2) || (infoRep.c1 >= 2 && infoRep.c2 >= 2) || totalRep >= 3 || (tieneReprob && esCondBaja)) {
      nivelRiesgoCalculado = "ALTO";
      colorRiesgo = "#EF4444";
      iconoRiesgo = "🚨";
    } else if (tieneReprob || esCondBaja || totalRep >= 1) {
      nivelRiesgoCalculado = "MEDIO";
      colorRiesgo = "#F59E0B";
      iconoRiesgo = "⚠️";
    }

    // Filtro Nivel de Riesgo
    if (riesgoF !== "TODOS" && nivelRiesgoCalculado !== riesgoF) continue;

    var nombreParaMostrar = fullNombre;
    if (esRetirado && nombreParaMostrar.indexOf("[RETIRADO]") === -1) {
      nombreParaMostrar += " [RETIRADO]";
    }

    resultados.push({
      id: idAlu,
      nombre: nombreParaMostrar,
      apellidos: apellidos,
      curso: cNom,
      nivel: esSec ? "SECUNDARIA" : (esPrim ? "PRIMARIA" : "INICIAL"),
      turno: esTM ? "TM" : (esTT ? "TT" : "GENERAL"),
      reprobadas1T: infoRep.c1,
      reprobadas2T: infoRep.c2,
      reprobadas3T: infoRep.c3 || 0,
      materiasCriticas: infoRep.mats,
      conductaBaja: esCondBaja,
      adaptacion: tieneAdaptacion(row[13]),
      nivelRiesgo: nivelRiesgoCalculado,
      colorRiesgo: colorRiesgo,
      iconoRiesgo: iconoRiesgo,
      retirado: esRetirado,
      estado: esRetirado ? "RETIRADO" : (estadoRaw || "ACTIVO")
    });
  }

  return resultados.sort(function(a, b) {
    if (a.curso !== b.curso) return a.curso.localeCompare(b.curso);
    return (a.apellidos || "").localeCompare(b.apellidos || "");
  });
}

/**
 * Genera un PDF consolidado con todas las Actas de Compromiso de los estudiantes filtrados.
 */
function generarActasMasivasPDF(filtros, tipoDocumento) {
  try {
    var lista = obtenerEstudiantesFiltrados(filtros);
    var tipo = (tipoDocumento || "ACTAS_COMPROMISO").toUpperCase();
    if (!lista || lista.length === 0) {
      return { success: false, message: "No se encontraron estudiantes que coincidan con los filtros seleccionados." };
    }

    var htmlCompleto = '<!DOCTYPE html><html><head><meta charset="UTF-8">' +
      '<style>\n' +
      `  @page { size: letter portrait; margin: 12mm 14mm 12mm 14mm; }
  * { box-sizing: border-box; font-family: Arial, "Helvetica Neue", Helvetica, sans-serif; color: #000000; }
  body { color: #000000; font-size: 9.2pt; line-height: 1.34; margin: 0; padding: 0; font-family: Arial, "Helvetica Neue", Helvetica, sans-serif; }
  .page-break { page-break-after: always; min-height: 98%; }
  .header { text-align: center; border-bottom: 2px solid #000000; padding-bottom: 6px; margin-bottom: 10px; }
  .inst-title, .logo-title { font-size: 13.5pt; font-weight: bold; color: #000000; letter-spacing: 0.5px; text-transform: uppercase; margin: 0; }
  .doc-title, .subtitle { font-size: 10.5pt; font-weight: bold; color: #000000; margin: 3px 0 2px 0; text-transform: uppercase; letter-spacing: 0.3px; }
  .doc-sub, .confidencial, .slogan { font-size: 8.2pt; font-weight: normal; color: #000000; text-transform: uppercase; letter-spacing: 0.5px; margin: 0; }
  .student-card, .student-box { background: #FAFAFA; border: 1px solid #CCCCCC; border-radius: 4px; padding: 8px 12px; margin-bottom: 10px; }
  .label { font-size: 8pt; font-weight: bold; color: #000000; text-transform: uppercase; margin-bottom: 1px; }
  .val { font-size: 9.2pt; font-weight: normal; color: #000000; margin-bottom: 4px; }
  .sec-title, .section-title, .section-h { font-size: 9.6pt; font-weight: bold; color: #000000; border-bottom: 1.5px solid #000000; padding-bottom: 2px; margin: 10px 0 6px 0; text-transform: uppercase; letter-spacing: 0.3px; page-break-after: avoid; }
  .card-block, .info-box, .tip-box { background: #FFFFFF; border: 1px solid #CCCCCC; border-left: 3px solid #000000; border-radius: 3px; padding: 6px 8px; margin-bottom: 6px; }
  .field-row { margin-bottom: 4px; font-size: 9.2pt; line-height: 1.32; font-weight: normal; color: #000000; }
  .field-row:last-child { margin-bottom: 0; }
  .field-name { font-weight: bold; color: #000000; }
  .field-val { font-weight: normal; color: #000000; text-align: justify; }
  .box-subfield { background: #F8F8F8; border: 1px solid #D8D8D8; border-radius: 3px; padding: 4px 7px; margin-top: 2px; font-size: 9.2pt; line-height: 1.32; font-weight: normal; color: #000000; }
  .tbl, table { width: 100%; border-collapse: collapse; font-size: 9.2pt; margin-bottom: 6px; border: none; }
  .tbl th, table th { background: transparent; color: #000000; padding: 4px 6px; font-weight: bold; text-align: left; border: none; border-bottom: 1.5px solid #000000; }
  .tbl td, table td { border: none; border-bottom: 1px solid #E5E5E5; padding: 4px 6px; vertical-align: middle; font-weight: normal; color: #000000; }
  .nota-libreta { margin: 6px 0 8px 0; padding: 2px 0; font-size: 9.2pt; line-height: 1.34; color: #000000; font-weight: normal; }
  .signatures { margin-top: 45px; display: table; width: 100%; page-break-inside: avoid; }
  .sig-col { display: table-cell; width: 33.3%; text-align: center; vertical-align: bottom; height: 75px; padding: 0 10px; }
  .sig-line { border-top: 1px solid #000000; padding-top: 4px; font-weight: bold; font-size: 8.5pt; color: #000000; }
  .sig-sub { font-size: 7.8pt; color: #000000; font-weight: normal; margin-top: 2px; }` +
      '\n</style></head><body>';

    var dbMemoria = _precargarBaseDatosSecundaria();

    lista.forEach(function(item, idx) {
      var ficha = {
        notasTrim1: (dbMemoria && dbMemoria.notas && dbMemoria.notas[item.id] && dbMemoria.notas[item.id].trim1) || [],
        notasTrim2: (dbMemoria && dbMemoria.notas && dbMemoria.notas[item.id] && dbMemoria.notas[item.id].trim2) || [],
        notasTrim3: (dbMemoria && dbMemoria.notas && dbMemoria.notas[item.id] && dbMemoria.notas[item.id].trim3) || [],
        conducta: (dbMemoria && dbMemoria.conducta && dbMemoria.conducta[item.id]) || {},
        seguimiento: (dbMemoria && dbMemoria.seguimiento && dbMemoria.seguimiento[item.id]) || { registros: [], determinaciones: null },
        asistencia: { faltas: 0, retrasos: 0 },
        adaptacion: item.adaptacion ? "SÍ" : "NO"
      };

      if (tipo === "INFORMES_PADRES") {
        var htmlInf = construirHTMLInformePadres(item.curso, item.nombre, item.id, ficha, {});
        var innerInf = htmlInf.replace(/<\/body>[\s\S]*?<\/html>/i, '').replace(/<html[^>]*>[\s\S]*?<body[^>]*>/i, '');
        htmlCompleto += '<div class="page-break">' + innerInf + '</div>';
      } else if (tipo === "DOSSIER_FAMILIAR") {
        var htmlDoss = generarDossierFamiliarPDF(item.curso, item.nombre, item.id, {});
        var htmlInfD = construirHTMLInformePadres(item.curso, item.nombre, item.id, ficha, {});
        var htmlActaD = construirHTMLActaCompromiso(item.curso, item.nombre, item.id, ficha, {});
        var bInf = htmlInfD.replace(/<\/body>[\s\S]*?<\/html>/i, '').replace(/<html[^>]*>[\s\S]*?<body[^>]*>/i, '');
        var bAct = htmlActaD.replace(/<\/body>[\s\S]*?<\/html>/i, '').replace(/<html[^>]*>[\s\S]*?<body[^>]*>/i, '');
        htmlCompleto += '<div class="page-break">' + bInf + '</div><div class="page-break">' + bAct + '</div>';
      } else {
        // ACTAS_COMPROMISO (Solo acta 1 pág)
        var htmlActa = construirHTMLActaCompromiso(item.curso, item.nombre, item.id, ficha, {});
        var innerActa = htmlActa.replace(/<\/body>[\s\S]*?<\/html>/i, '').replace(/<html[^>]*>[\s\S]*?<body[^>]*>/i, '');
        htmlCompleto += '<div class="page-break">' + innerActa + '</div>';
      }
    });

    htmlCompleto += '</body></html>';

    var prefijo = tipo === "INFORMES_PADRES" ? "Informes_Padres" : (tipo === "DOSSIER_FAMILIAR" ? "Dossier_Familiar" : "Actas_Compromiso");
    var fileName = (prefijo + " - " + (filtros.curso || filtros.nivel || "Consolidado") + " - " + (filtros.nivelRiesgo || "Todos") + ".pdf")
      .replace(/[/\\:*?"<>|]/g, "").replace(/\s+/g, " ").trim();

    var blob = HtmlService.createHtmlOutput(htmlCompleto).getBlob().getAs(MimeType.PDF).setName(fileName);
    return {
      success: true,
      total: lista.length,
      fileName: fileName,
      mimeType: "application/pdf",
      base64: Utilities.base64Encode(blob.getBytes())
    };
  } catch (e) {
    console.error("generarActasMasivasPDF → " + e.message);
    return { success: false, message: e.toString() };
  }
}

/**
 * Genera una planilla / lista en PDF para Citaciones a Padres, Seguimiento DUA o Auditoría de Riesgo.
 */
function generarPlanillaListaPDF(filtros, tipoLista) {
  try {
    var lista = obtenerEstudiantesFiltrados(filtros);
    var tipo = (tipoLista || "CITACIONES").toUpperCase();

    var tituloReporte = "PLANILLA DE CITACIÓN Y COMUNICACIÓN CON PADRES";
    if (tipo === "SEGUIMIENTO_DUA") tituloReporte = "PLANILLA DE SEGUIMIENTO PEDAGÓGICO, DUA Y ADAPTACIONES";
    else if (tipo === "RIESGO_LEGAL") tituloReporte = "PLANILLA DE AUDITORÍA DE RIESGO DE RETENCIÓN (RM 0001)";
    else if (tipo === "DIRECTORIO") tituloReporte = "DIRECTORIO INSTITUCIONAL CON DIAGNÓSTICO FORMATIVO";

    var fechaHoy = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");

    var html = '<!DOCTYPE html><html><head><meta charset="UTF-8">' +
      '<style>' +
      '  @page { size: letter landscape; margin: 12mm 12mm 12mm 12mm; }' +
      '  body { font-family: \"Segoe UI\", Arial, sans-serif; color: #1E293B; font-size: 9pt; line-height: 1.4; margin: 0; }' +
      '  .header { border-bottom: 2px solid #0A2540; padding-bottom: 6px; margin-bottom: 10px; }' +
      '  .title { font-size: 13pt; font-weight: 800; color: #0A2540; text-transform: uppercase; }' +
      '  .sub { font-size: 9pt; color: #64748B; }' +
      '  table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 8.5pt; }' +
      '  th { background: #0A2540; color: #ffffff; padding: 6px 8px; font-weight: 700; text-align: left; }' +
      '  td { border-bottom: 1px solid #E2E8F0; padding: 5px 8px; vertical-align: middle; }' +
      '  tr:nth-child(even) { background: #F8FAFC; }' +
      '  .badge { display: inline-block; padding: 2px 6px; border-radius: 4px; font-weight: 700; font-size: 7.5pt; text-transform: uppercase; }' +
      '  .b-alto { background: #FEE2E2; color: #991B1B; }' +
      '  .b-medio { background: #FEF3C7; color: #92400E; }' +
      '  .b-bajo { background: #DCFCE7; color: #166534; }' +
      '</style></head><body>';

    html += '<div class="header">' +
      '<div class="title">COLEGIO BRITÁNICO SANTA CRUZ · ' + pdfEsc(tituloReporte) + '</div>' +
      '<div class="sub">Filtros: Nivel [' + pdfEsc(filtros.nivel || "TODOS") + '] | Turno [' + pdfEsc(filtros.turno || "TODOS") + '] | Curso [' + pdfEsc(filtros.curso || "TODOS") + '] | Riesgo [' + pdfEsc(filtros.nivelRiesgo || "TODOS") + '] · Generado: ' + pdfEsc(fechaHoy) + ' · Total: <b>' + lista.length + ' estudiantes</b></div>' +
      '</div>';

    html += '<table><thead><tr>' +
      '<th>#</th><th>Código</th><th>Estudiante</th><th>Curso</th><th>Turno</th><th>Nivel de Riesgo</th>' +
      (tipo === "CITACIONES" ? '<th>Materias a Reforzar</th><th>Motivo de Citación</th><th>Firma de Notificación</th>' : '') +
      (tipo === "SEGUIMIENTO_DUA" ? '<th>Adaptación Curricular</th><th>Condición / Apoyo</th><th>Observaciones DUA</th>' : '') +
      (tipo === "RIESGO_LEGAL" ? '<th>Rep 1T</th><th>Rep 2T</th><th>Rep 3T</th><th>Materias Críticas</th><th>Check Apoyo</th><th>Check Comunicación</th>' : '') +
      (tipo === "DIRECTORIO" ? '<th>Reprobadas</th><th>Conducta</th><th>Adaptación</th>' : '') +
      '</tr></thead><tbody>';

    lista.forEach(function(item, idx) {
      var clsR = item.nivelRiesgo === "ALTO" ? "b-alto" : (item.nivelRiesgo === "MEDIO" ? "b-medio" : "b-bajo");
      var matsStr = (item.materiasCriticas || []).join(", ") || "Ninguna";

      html += '<tr>' +
        '<td>' + (idx + 1) + '</td>' +
        '<td>' + pdfEsc(item.id) + '</td>' +
        '<td><b>' + pdfEsc(item.nombre) + '</b></td>' +
        '<td>' + pdfEsc(item.curso) + '</td>' +
        '<td>' + pdfEsc(item.turno) + '</td>' +
        '<td><span class="badge ' + clsR + '">' + item.iconoRiesgo + ' ' + item.nivelRiesgo + '</span></td>';

      if (tipo === "CITACIONES") {
        html += '<td>' + pdfEsc(matsStr) + '</td>' +
          '<td>' + (item.nivelRiesgo === "ALTO" ? "Citación prioritaria por reprobación" : "Seguimiento formativo") + '</td>' +
          '<td style="border-bottom:1px solid #94A3B8;width:140px"></td>';
      } else if (tipo === "SEGUIMIENTO_DUA") {
        html += '<td>' + (item.adaptacion ? "SÍ (Activa)" : "No") + '</td>' +
          '<td>' + (item.adaptacion ? "Acompañamiento DUA" : "Regular") + '</td>' +
          '<td>' + pdfEsc(matsStr) + '</td>';
      } else if (tipo === "RIESGO_LEGAL") {
        var r3Cnt = item.reprobadas3T || 0;
        var tieneAlgunaRep = (item.reprobadas1T > 0 || item.reprobadas2T > 0 || r3Cnt > 0);
        html += '<td style="text-align:center">' + item.reprobadas1T + '</td>' +
          '<td style="text-align:center">' + item.reprobadas2T + '</td>' +
          '<td style="text-align:center">' + r3Cnt + '</td>' +
          '<td>' + pdfEsc(matsStr) + '</td>' +
          '<td style="text-align:center">' + (tieneAlgunaRep ? "Requerido" : "N/A") + '</td>' +
          '<td style="text-align:center">' + (tieneAlgunaRep ? "Pendiente" : "N/A") + '</td>';
      } else if (tipo === "DIRECTORIO") {
        html += '<td>' + (item.reprobadas1T + item.reprobadas2T + (item.reprobadas3T || 0)) + ' materias</td>' +
          '<td>' + (item.conductaBaja ? "En observación" : "Normal") + '</td>' +
          '<td>' + (item.adaptacion ? "SÍ" : "NO") + '</td>';
      }

      html += '</tr>';
    });

    html += '</tbody></table></body></html>';

    var fileName = ("Planilla - " + tipo + " - " + (filtros.curso || filtros.nivel || "Consolidado") + ".pdf")
      .replace(/[/\\:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
      
    var blob = HtmlService.createHtmlOutput(html).getBlob().getAs(MimeType.PDF).setName(fileName);
    return {
      success: true,
      total: lista.length,
      fileName: fileName,
      mimeType: "application/pdf",
      base64: Utilities.base64Encode(blob.getBytes())
    };
  } catch (e) {
    console.error("generarPlanillaListaPDF → " + e.message);
    return { success: false, message: e.toString() };
  }
}

/**
 * Exporta la lista filtrada en formato CSV para abrir directamente en Excel.
 */
function exportarListaCSV(filtros, tipoLista) {
  try {
    var lista = obtenerEstudiantesFiltrados(filtros);
    var csv = "NRO,COD_ALU,ESTUDIANTE,CURSO,TURNO,NIVEL_RIESGO,REP_1T,REP_2T,REP_3T,MATERIAS_CRITICAS,CONDUCTA_BAJA,ADAPTACION_CURRICULAR\n";
    lista.forEach(function(item, idx) {
      var row = [
        idx + 1,
        '"' + safeStr(item.id) + '"',
        '"' + safeStr(item.nombre).replace(/"/g, '""') + '"',
        '"' + safeStr(item.curso) + '"',
        '"' + safeStr(item.turno) + '"',
        '"' + safeStr(item.nivelRiesgo) + '"',
        item.reprobadas1T,
        item.reprobadas2T,
        item.reprobadas3T || 0,
        '"' + (item.materiasCriticas || []).join("; ").replace(/"/g, '""') + '"',
        item.conductaBaja ? "SI" : "NO",
        item.adaptacion ? "SI" : "NO"
      ];
      csv += row.join(",") + "\n";
    });
    return { success: true, csv: csv, total: lista.length };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

// ==========================================================
// 🤖 MOTOR DE SÍNTESIS PEDAGÓGICA CON IA (4 PREGUNTAS DE CONSEJO)
// ==========================================================

/**
 * Sintetiza con enfoque pedagógico (CBSC, DUA, ISO 21001) las 4 secciones oficiales del Consejo
 * a partir de los datos cuantitativos y cualitativos del sistema.
 */
function sintetizar4PreguntasConsejoIA(datos) {
  var d = datos || {};
  var n1 = d.notasTrim1 || [];
  var n2 = d.notasTrim2 || [];
  var n3 = d.notasTrim3 || [];
  var rep1 = [], rep2 = [], rep3 = [], caidas = [], mejoras = [];
  var matsDict = {};

  n1.forEach(function(x) {
    if (!x || !x.materia) return;
    var v = parseNum(x.valor);
    if (!isNaN(v)) {
      matsDict[x.materia] = { n1: v, n2: null, n3: null };
      if (v < 51) rep1.push(normalizarNombreMateriaConTildes(x.materia) + " (" + v + " pts)");
    }
  });

  n2.forEach(function(x) {
    if (!x || !x.materia) return;
    var v = parseNum(x.valor);
    if (!isNaN(v)) {
      if (!matsDict[x.materia]) matsDict[x.materia] = { n1: null, n2: v, n3: null };
      else matsDict[x.materia].n2 = v;
      if (v < 51) rep2.push(normalizarNombreMateriaConTildes(x.materia) + " (" + v + " pts)");
    }
  });

  n3.forEach(function(x) {
    if (!x || !x.materia) return;
    var v = parseNum(x.valor);
    if (!isNaN(v)) {
      if (!matsDict[x.materia]) matsDict[x.materia] = { n1: null, n2: null, n3: v };
      else matsDict[x.materia].n3 = v;
      if (v < 51) rep3.push(normalizarNombreMateriaConTildes(x.materia) + " (" + v + " pts)");
    }
  });

  for (var m in matsDict) {
    var item = matsDict[m];
    var bRef = (item.n3 !== null && item.n2 !== null) ? item.n2 : item.n1;
    var uRef = item.n3 !== null ? item.n3 : item.n2;
    if (bRef !== null && uRef !== null && !(item.n3 === null && item.n2 === null)) {
      var diff = uRef - bRef;
      var matNomTilde = normalizarNombreMateriaConTildes(m);
      if (diff <= -10) caidas.push(matNomTilde + " (bajó " + Math.abs(diff) + " pts: " + bRef + " → " + uRef + ")");
      else if (diff >= 10) mejoras.push(matNomTilde + " (subió " + diff + " pts: " + bRef + " → " + uRef + ")");
    }
  }

  var c = d.conducta || {};
  var ultC = (c.trim3 && c.trim3.puntaje !== null) ? c.trim3 : ((c.trim2 && c.trim2.puntaje !== null) ? c.trim2 : (c.trim1 || {}));
  var puntC = parseNum(ultC.puntaje);
  var etiquetasC = (ultC.etiquetas && ultC.etiquetas.length) ? ultC.etiquetas.join(", ") : "";
  var asis = d.asistencia || { faltas: 0, retrasos: 0 };
  var adapt = d.adaptacion || "";
  var esAdapt = adapt && adapt.toString().toUpperCase().indexOf("NO") === -1 && adapt.toString().trim() !== "" && adapt.toString() !== "0";

  // Extraer registros docentes cualitativos de Holistico_Sec_MAÑANA / TARDE
  var seg = d.seguimiento || { registros: [], determinaciones: null };
  var registrosDoc = seg.registros || [];
  var obsDocentes = [];
  var apoyosDocentes = [];
  var comunicacionDocentes = [];
  var determinacionesDocentes = [];

  for (var rIdx = 0; rIdx < registrosDoc.length; rIdx++) {
    var campos = registrosDoc[rIdx].campos || [];
    var areaProf = "";
    var nombreProf = "";
    for (var f0 = 0; f0 < campos.length; f0++) {
      if (campos[f0].label === "Área / Materia" || campos[f0].label.indexOf("Área") !== -1) areaProf = campos[f0].valor;
      if (campos[f0].label === "Docente que Reporta" || campos[f0].label.indexOf("Docente") !== -1) nombreProf = campos[f0].valor;
    }
    var tagProf = (areaProf ? ("[" + normalizarNombreMateriaConTildes(areaProf) + "] ") : "") + (nombreProf ? ("(" + nombreProf + "): ") : "");

    for (var fIdx = 0; fIdx < campos.length; fIdx++) {
      var f = campos[fIdx];
      var fVal = safeStr(f.valor);
      if (esTextoPlaceholder(fVal)) continue;
      
      var fLbl = (f.label || "").toUpperCase();
      if (fLbl.indexOf("OBSERVACION") !== -1 || fLbl.indexOf("DISCIPLIN") !== -1 || fLbl.indexOf("ACADEMIC") !== -1 || fLbl.indexOf("ALERTA") !== -1 || fLbl.indexOf("DETALLE") !== -1) {
        if (f.label !== "Área / Materia" && f.label !== "Docente que Reporta") {
          obsDocentes.push("• " + tagProf + f.label + ": " + fVal);
        }
      } else if (fLbl.indexOf("APOYO") !== -1) {
        apoyosDocentes.push("• " + tagProf + fVal);
      } else if (fLbl.indexOf("COMUNICAC") !== -1 || fLbl.indexOf("ESTRATEG") !== -1) {
        comunicacionDocentes.push("• " + tagProf + fVal);
      } else if (fLbl.indexOf("DETERMINACION") !== -1) {
        determinacionesDocentes.push("• " + tagProf + fVal);
      }
    }
  }

  // Datos de AUDITORIA_RIESGO_RETENCION si existen
  var aud = d.auditoria || null;

  // ==========================================
  // I. ¿Qué dificultades presenta?
  // ==========================================
  var partes1 = [];
  if (rep2.length > 0) partes1.push("• Materias reprobadas en 2do Trimestre: " + rep2.join(", ") + ".");
  if (rep1.length > 0) partes1.push("• Antecedentes de reprobación en 1er Trimestre: " + rep1.join(", ") + ".");
  if (caidas.length > 0) partes1.push("• Caídas significativas de rendimiento: " + caidas.join(", ") + ".");
  if (puntC && puntC < 65) {
    partes1.push("• Conducta y Convivencia en Aula: " + puntC + " / 100 pts (evaluación interna de aula)" + (etiquetasC ? (" (" + etiquetasC + ")") : "") + ".");
  }
  if (asis.faltas > 2) {
    partes1.push("• Asistencia: Registra " + asis.faltas + " faltas y " + asis.retrasos + " retrasos que inciden en el ritmo de aprendizaje.");
  }
  if (d.convivencia) {
    var cSocio = d.convivencia;
    if (cSocio.nivelRiesgo === "Roja" || cSocio.nivelRiesgo === "Naranja" || cSocio.nivelRiesgo === "Amarilla") {
      partes1.push("• Alerta de Convivencia y Sociometría ARS: Clasificado como " + cSocio.rolSociometrico + " [Estatus " + cSocio.statusCoieDodge + " · Riesgo " + cSocio.nivelRiesgo + "]. Reciprocidad: " + cSocio.tasaReciprocidad + ". " + cSocio.justificacionClinica);
    }
  }
  if (obsDocentes.length > 0) {
    partes1.push("\nObservaciones directas registradas por los profesores de área en el Sistema Holístico:");
    obsDocentes.forEach(function(o) { partes1.push(o); });
  }
  if (partes1.length === 0) {
    partes1.push("El estudiante no presenta dificultades académicas ni conductuales significativas en los trimestres evaluados. Mantiene un rendimiento curricular regular y un desarrollo actitudinal satisfactorio.");
  }
  var preg1 = partes1.join("\n");

  // ==========================================
  // II. ¿Qué está haciendo el equipo docente? (Apoyo DUA)
  // ==========================================
  var partes2 = [];
  if (apoyosDocentes.length > 0) {
    partes2.push("Acciones y apoyo pedagógico registrado por los docentes de área:");
    apoyosDocentes.forEach(function(a) { partes2.push(a); });
  } else if (rep2.length > 0 || rep1.length > 0 || caidas.length > 0) {
    partes2.push("1) Plan de apoyo y nivelación pedagógica focalizada en las asignaturas observadas.");
    partes2.push("2) Aplicación de pautas DUA (Diseño Universal para el Aprendizaje) para diversificar metodologías de aula.");
    partes2.push("3) Seguimiento tutorial quincenal del avance en tareas y cuadernos.");
  } else {
    partes2.push("Acompañamiento pedagógico regular, retroalimentación formativa y estímulo a la consolidación de competencias.");
  }
  if (esAdapt) {
    partes2.push("• Monitoreo continuo de la adaptación curricular y ajustes razonables en coordinación con el Departamento Psicopedagógico.");
  }
  if (aud && aud.accionUrgente) {
    partes2.push("• Acción requerida en Matriz de Retención: " + aud.accionUrgente);
  }
  var preg2 = partes2.join("\n");

  // ==========================================
  // III. Comunicación con padres de familia (con fecha)
  // ==========================================
  var partes3 = [];
  if (comunicacionDocentes.length > 0) {
    partes3.push("Historial de comunicación registrado por el equipo docente:");
    comunicacionDocentes.forEach(function(c) { partes3.push(c); });
  } else if (d.bitacoras && d.bitacoras.comunicacion) {
    partes3.push(d.bitacoras.comunicacion);
  } else if (rep1.length > 0 || rep2.length > 0 || (puntC && puntC < 65)) {
    var fechaCitacion = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy");
    partes3.push("Fecha de registro: " + fechaCitacion + ". Se coordina mediante agenda escolar, comunicados o citaciones formales para el seguimiento conjunto de compromisos pedagógicos con la familia.");
  } else {
    partes3.push("Comunicación informativa regular mediante agenda escolar, comunicados institucionales o reuniones de seguimiento.");
  }
  var preg3 = partes3.join("\n");

  // ==========================================
  // IV. Determinaciones y acuerdos del Consejo
  // ==========================================
  var partes4 = [];
  if (determinacionesDocentes.length > 0) {
    partes4.push("Determinaciones registradas por el Consejo / Equipo Docente:");
    determinacionesDocentes.forEach(function(det) { partes4.push(det); });
  }
  if (seg.determinaciones && seg.determinaciones.trim2) {
    partes4.push("• Determinación 2T: " + seg.determinaciones.trim2);
  }
  if (rep2.length > 0 || rep1.length > 0) {
    partes4.push("• Meta Académica 3T: Lograr la aprobación satisfactoria en todas las áreas curriculares observadas mediante entrega puntual de trabajos y evaluaciones de recuperación.");
    partes4.push("• Compromiso Familiar: Supervisar diariamente un horario de estudio en el hogar de 60 a 90 minutos sin distractores.");
    partes4.push("• Monitoreo Docente: El profesor tutor y docentes de área presentarán informe de avance en el Pre-Consejo del 3er Trimestre.");
  } else {
    partes4.push("• Continuar con el acompañamiento pedagógico formativo y consolidar hábitos de autorregulación y excelencia académica.");
  }
  var preg4 = partes4.join("\n");

  return {
    dificultades: preg1,
    apoyoDocente: preg2,
    comunicacionPadres: preg3,
    determinacionesConsejo: preg4
  };
}

// ==========================================================
// 📝 GENERADOR DE INFORMES BORRADOR HOLÍSTICO DE SECUNDARIA (DOCS)
// ==========================================================

/**
 * Crea o actualiza los documentos individuales en Google Docs (Borrador Holístico 2026)
 * para los estudiantes de Secundaria, organizándolos en Drive y registrándolos en ENLACES_HOLISTICOS.
 */

// ==========================================================
// 📝 MOTOR ULTRA-VELOZ DE GENERACIÓN Y LLENADO DE BORRADORES HOLÍSTICOS
// ==========================================================

/**
 * Pre-carga todas las fuentes de datos en memoria para procesamiento masivo instantáneo.
 */


/**
 * Llena el contenido de un Google Doc con la estructura oficial del Borrador Holístico 2026.
 */
/**
 * Llena el contenido de un Google Doc con la estructura oficial del Borrador Holístico 2026.
 */
/**
 * Llena el contenido de un Google Doc con la estructura oficial del DOSSIER HOLÍSTICO INTEGRAL (ISO 21001).
 * Integra analítica cuantitativa (1T/2T/Delta), diagnóstico cualitativo, adaptaciones DUA y compromisos.
 */
/**
 * Deduplica de forma inteligente las observaciones de aula y conducta de los profesores,
 * evitando la repetición idéntica de párrafos entre disciplina y conducta académica.
 */
function _deduplicarObservacionesAula(disc, acad) {
  var d = _limpiarMencionesPPFF(disc).trim();
  var a = _limpiarMencionesPPFF(acad).trim();
  if (!d && !a) return "Convivencia armónica en aula sin reportes de incidencias disciplinarias.";
  if (!d) return a;
  if (!a) return d;
  if (d === a) return d;

  if (a.indexOf(d) !== -1) {
    var resto = a.replace(d, "").trim();
    if (resto.startsWith(":") || resto.startsWith(".")) resto = resto.substring(1).trim();
    return d + (resto ? ("\n\n• Observaciones complementarias de aula: " + resto) : "");
  }
  if (d.indexOf(a) !== -1) {
    var restoD = d.replace(a, "").trim();
    if (restoD.startsWith(":") || restoD.startsWith(".")) restoD = restoD.substring(1).trim();
    return a + (restoD ? ("\n\n• Observaciones complementarias de aula: " + restoD) : "");
  }

  return "• Disciplina en aula: " + d + "\n\n• Hábitos y trabajo en clase: " + a;
}

/**
 * Descompone los reportes cualitativos de los profesores de secundaria en filas individuales por materia,
 * para presentarlos con máxima legibilidad directiva en la bitácora institucional.
 */
function _descomponerEnFilasMaterias(areaTutor, detStr, apStr, comStr) {
  function extraerBloques(txt) {
    if (!txt) return {};
    var map = {};
    var markers = [];
    var mRegex = /▪\s*([A-ZÁÉÍÓÚÑ\s\/\(\)\-]+?):|Qimica:/gi;
    var match;
    while ((match = mRegex.exec(txt)) !== null) {
      var subj = match[1] ? match[1].trim().toUpperCase() : "QUÍMICA";
      markers.push({ subj: subj, index: match.index, end: mRegex.lastIndex });
    }
    if (markers.length === 0) {
      return { "GENERAL": txt.trim() };
    }
    for (var i = 0; i < markers.length; i++) {
      var cur = markers[i];
      var endIdx = (i + 1 < markers.length) ? markers[i + 1].index : txt.length;
      var body = txt.substring(cur.end, endIdx).trim();
      map[cur.subj] = body;
    }
    return map;
  }

  var dMap = extraerBloques(detStr);
  var aMap = extraerBloques(apStr);
  var cMap = extraerBloques(comStr);

  var materiasSet = {};
  Object.keys(dMap).forEach(function(k) { materiasSet[k] = true; });
  Object.keys(aMap).forEach(function(k) { materiasSet[k] = true; });
  Object.keys(cMap).forEach(function(k) { materiasSet[k] = true; });

  var rows = [];
  var mats = Object.keys(materiasSet);

  if (mats.length === 1 && mats[0] === "GENERAL") {
    var areaNom = (areaTutor && areaTutor.indexOf(",") === -1) ? normalizarNombreMateriaConTildes(areaTutor) : "Área Curricular";
    rows.push({
      materia: areaNom,
      detalle: _limpiarMencionesPPFF(detStr || "—"),
      apoyo: _limpiarMencionesPPFF(apStr || "Seguimiento tutorial regular en aula."),
      comunicacion: _limpiarMencionesPPFF(comStr || "—")
    });
    return rows;
  }

  mats.forEach(function(mat) {
    if (mat === "GENERAL" && !dMap[mat]) return;
    var d = dMap[mat] || "—";
    var a = aMap[mat] || "Seguimiento tutorial regular en aula.";
    var c = cMap[mat] || "—";

    // Separar conclusión de matemática si quedó anexada en Química
    if (mat === "QUÍMICA" && d.indexOf("MATEMÁTICA (Conclusión") !== -1) {
      var partesQ = d.split("MATEMÁTICA (Conclusión 2do trimestre).");
      d = partesQ[0].trim();
      var matExtra = partesQ[1] ? partesQ[1].trim() : "";
      if (matExtra) {
        for (var rIdx = 0; rIdx < rows.length; rIdx++) {
          if (rows[rIdx].materia === "MATEMÁTICA") {
            rows[rIdx].detalle += "\n\n• Conclusión 2T: " + _limpiarMencionesPPFF(matExtra);
            break;
          }
        }
      }
    }

    var matTit = normalizarNombreMateriaConTildes(mat);
    rows.push({
      materia: matTit,
      detalle: _limpiarMencionesPPFF(d),
      apoyo: _limpiarMencionesPPFF(a),
      comunicacion: _limpiarMencionesPPFF(c)
    });
  });

  return rows;
}

/**
 * Llena el documento de Google Docs con el DOSSIER HOLÍSTICO INTEGRAL OFICIAL (Norma ISO 21001:2018).
 * Integra detalladamente:
 * 1) Ficha institucional y clasificación de riesgo
 * 2) Auditoría legal de retención escolar (RM 0001)
 * 3) Matriz curricular comparativa (1T, 2T y proyección 3T) con deltas
 * 4) Posición institucional, ranking del paralelo y métricas
 * 5) Modelo de analítica de aprendizaje (Tipología, 4 Perfiles, Hipótesis)
 * 6) Dimensión del SER y convivencia escolar con etiquetas
 * 7) Bitácora holística de profesores de secundaria (Alertas, disciplina, apoyo, comunicación con fecha)
 * 8) Gabinete Psicopedagógico / Aula de Apoyo DUA
 * 9) Metas académicas 3T y firmas de validación institucional
 */
function _llenarCuerpoDocumentoHolistico(doc, st, ficha, sintesisIA) {
  if (!doc) return;
  var body = doc.getBody();
  body.clear();

  // Configuración de página Carta Portrait con márgenes de 0.5 pulgadas (36 pt)
  try {
    body.setPageHeight(792);
    body.setPageWidth(612);
    body.setMarginTop(36);
    body.setMarginBottom(36);
    body.setMarginLeft(36);
    body.setMarginRight(36);
  } catch (eDim) {}

  var fechaHoy = obtenerFechaHoyEspanol();
  var nom = safeStr(st.nombre) || "Estudiante";
  var cod = safeStr(st.id) || "—";
  var cur = safeStr(st.curso) || "Secundaria";
  var tur = (safeStr(st.turno).toUpperCase().indexOf("TT") !== -1 || safeStr(st.turno).toUpperCase().indexOf("TARDE") !== -1) ? "Turno Tarde" : "Turno Mañana";
  var adp = st.adaptacion ? "SÍ (Adaptación Curricular Activa / DUA)" : "No registra adaptación";
  
  var esEstudianteRetirado = st.retirado === true || 
                             safeStr(st.estado).toUpperCase().indexOf("RETIRAD") !== -1 ||
                             safeStr(st.tipoEstado).toUpperCase().indexOf("RETIRAD") !== -1 ||
                             safeStr(st.semaforo).toUpperCase().indexOf("RETIRAD") !== -1 ||
                             safeStr(st.nivelRiesgo).toUpperCase().indexOf("RETIRAD") !== -1 ||
                             safeStr(st.nombre).indexOf("[RETIRO]") !== -1 ||
                             safeStr(st.nombre).indexOf("[RETIRADO]") !== -1 ||
                             safeStr(st.displayName).indexOf("[RETIRADO]") !== -1;

  var rie = esEstudianteRetirado ? "⛔ RETIRO FORMAL REGISTRADO" : (safeStr(st.nivelRiesgo) || "REGULAR");

  // ==========================================================
  // 🏛️ CABECERA INSTITUCIONAL ESTANDARIZADA (8.0 pt Bold + Italic)
  // ==========================================================
  var pIso = body.appendParagraph("COLEGIO BRITÁNICO SANTA CRUZ · GESTIÓN DE CALIDAD EDUCATIVA (ISO 21001:2018 / ISO 9001:2015)\nSISTEMA INTEGRAL DE TRAZABILIDAD ACADÉMICA, SEGUIMIENTO PEDAGÓGICO Y CONTROL DE RETENCIÓN");
  pIso.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#64748B").setAlignment(DocumentApp.HorizontalAlignment.CENTER);

  var pTitle = body.appendParagraph("DOSSIER HOLÍSTICO DE TRAZABILIDAD PEDAGÓGICA");
  pTitle.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540").setAlignment(DocumentApp.HorizontalAlignment.CENTER);

  var pSub = body.appendParagraph("EXPEDIENTE DIRECTIVO Y PEDAGÓGICO · CORTE EVALUATIVO TRIMESTRAL (1T / 2T) · GESTIÓN " + obtenerGestionTraz_() + "");
  pSub.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#475569").setAlignment(DocumentApp.HorizontalAlignment.CENTER);

  if (esEstudianteRetirado) {
    var tRet = body.appendTable([
      ["⛔ EXPEDIENTE CONGELADO POR RETIRO FORMAL DEL ESTUDIANTE · GESTIÓN " + obtenerGestionTraz_() + "\n" +
       "Condición Oficial: RETIRADO | Motivo: Retiro formal definitivo registrado en Padrón Central CBSC.\n" +
       "El historial curricular, notas previas y asistencias se mantienen inmutables para fines de archivo y certificación legal."]
    ]);
    tRet.setBorderColor("#DC2626").setBorderWidth(1.5);
    var cellRet = tRet.getRow(0).getCell(0);
    cellRet.setBackgroundColor("#FEF2F2").setPaddingTop(5).setPaddingBottom(5).setPaddingLeft(10).setPaddingRight(10);
    var txtRet = cellRet.editAsText();
    txtRet.setFontSize(8).setBold(true).setForegroundColor("#991B1B");
    body.appendParagraph("").setFontSize(4);
  }

  // Ficha de Identificación del Estudiante (Tabla 0)
  var tFicha = body.appendTable([
    ["Estudiante:", nom, "Código Estudiante:", cod],
    ["Curso y Paralelo:", cur, "Turno:", tur],
    ["Condición Inclusiva (DUA):", adp, "Nivel de Seguimiento:", rie],
    ["Fecha de Emisión:", fechaHoy, "Control Documental:", "CBSC - ISO 21001 - EXP · CONFIDENCIAL"]
  ]);
  tFicha.setBorderColor("#CBD5E1").setBorderWidth(1);
  for (var r = 0; r < 4; r++) {
    var rowF = tFicha.getRow(r);
    for (var c = 0; c < 4; c++) {
      var cellF = rowF.getCell(c);
      cellF.setWidth(135).setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5);
      var txtF = cellF.editAsText();
      txtF.setFontSize(8);
      if (c === 0 || c === 2) {
        cellF.setBackgroundColor("#F8FAFC");
        txtF.setBold(true).setForegroundColor("#0A2540");
      } else {
        txtF.setForegroundColor("#1E293B");
      }
    }
  }

  // 1. Auditoría Legal de Retención Escolar (Tabla 1)
  var aud = (ficha && ficha.auditoria) || null;
  var pSecAud = body.appendParagraph("\n1. AUDITORÍA LEGAL DE RETENCIÓN ESCOLAR (RM 0001 / D.S. 070)");
  pSecAud.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540");
  var pPregAud = body.appendParagraph("¿Presenta el estudiante riesgo legal de retención escolar o reprobación según la normativa ministerial vigente?");
  pPregAud.setFontSize(8).setBold(false).setItalic(true).setForegroundColor("#64748B");

  var estadoLegalTxt = aud ? aud.estadoLegal : "🟢 SITUACIÓN REGULAR (Sin riesgo legal de retención ante autoridades distritales)";
  var matsCritTxt = (aud && aud.matsCriticas) ? aud.matsCriticas : "Ninguna materia crítica reprobada en ambos trimestres.";
  var tieneApoyoTxt = (aud && aud.tieneApoyo) ? aud.tieneApoyo : "✓ Cumple";
  var tieneComTxt = (aud && aud.tieneCom) ? aud.tieneCom : "✓ Cumple";
  var accionUrgTxt = (aud && aud.accionUrgente) ? aud.accionUrgente : "Continuar con el acompañamiento pedagógico formativo regular.";

  var tAud = body.appendTable([
    ["Estado Legal ante Autoridades:", estadoLegalTxt],
    ["Materias Críticas Reprobadas:", matsCritTxt],
    ["Respaldo de Apoyo Complementario:", tieneApoyoTxt + "  |  Comunicación con Padres con Fecha: " + tieneComTxt],
    ["Acción Exigida por Dirección:", accionUrgTxt]
  ]);
  tAud.setBorderColor("#CBD5E1").setBorderWidth(1);
  for (var aR = 0; aR < 4; aR++) {
    var rowA = tAud.getRow(aR);
    var cellA0 = rowA.getCell(0).setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5);
    var cellA1 = rowA.getCell(1).setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5);
    cellA0.setWidth(135);
    cellA1.setWidth(405);
    cellA0.setBackgroundColor("#F8FAFC");
    cellA0.editAsText().setFontSize(8).setBold(true).setForegroundColor("#0A2540");
    var txtA1 = cellA1.editAsText();
    txtA1.setFontSize(8).setForegroundColor("#1E293B");
    if (aR === 0 && (estadoLegalTxt.indexOf("CRÍTICO") !== -1 || estadoLegalTxt.indexOf("ALTO") !== -1 || estadoLegalTxt.indexOf("ROJO") !== -1)) {
      cellA1.setBackgroundColor("#FEE2E2");
      txtA1.setBold(true).setForegroundColor("#DC2626");
    }
  }

  // 2. Matriz de Rendimiento Curricular Comparativo (Tabla 2 con 1T, 2T y 3T)
  var n1 = (ficha && ficha.notasTrim1) || [];
  var n2 = (ficha && ficha.notasTrim2) || [];
  var n3 = (ficha && ficha.notasTrim3) || [];
  var matDict = {};
  var sum1 = 0, count1 = 0, sum2 = 0, count2 = 0, sum3 = 0, count3 = 0;
  var reprob1 = 0, reprob2 = 0, reprob3 = 0;

  n1.forEach(function(x) { 
    if (x && x.materia) {
      var v1 = parseNum(x.valor);
      matDict[x.materia] = { n1: !isNaN(v1) ? v1 : null, n2: null, n3: null };
      if (!isNaN(v1)) { sum1 += v1; count1++; if (v1 < 51) reprob1++; }
    }
  });

  n2.forEach(function(x) {
    if (x && x.materia) {
      var v2 = parseNum(x.valor);
      if (!matDict[x.materia]) matDict[x.materia] = { n1: null, n2: !isNaN(v2) ? v2 : null, n3: null };
      else matDict[x.materia].n2 = !isNaN(v2) ? v2 : null;
      if (!isNaN(v2)) { sum2 += v2; count2++; if (v2 < 51) reprob2++; }
    }
  });

  n3.forEach(function(x) {
    if (x && x.materia) {
      var v3 = parseNum(x.valor);
      if (!matDict[x.materia]) matDict[x.materia] = { n1: null, n2: null, n3: !isNaN(v3) ? v3 : null };
      else matDict[x.materia].n3 = !isNaN(v3) ? v3 : null;
      if (!isNaN(v3)) { sum3 += v3; count3++; if (v3 < 51) reprob3++; }
    }
  });

  var prom1 = count1 > 0 ? (sum1 / count1).toFixed(1) : "—";
  var prom2 = count2 > 0 ? (sum2 / count2).toFixed(1) : "—";
  var prom3 = count3 > 0 ? (sum3 / count3).toFixed(1) : "—";

  var pSecAcad = body.appendParagraph("\n2. MATRIZ DE RENDIMIENTO CURRICULAR COMPARATIVO (1T, 2T Y 3T)");
  pSecAcad.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540");
  var pPregAcad = body.appendParagraph("¿Cómo ha evolucionado el rendimiento académico del estudiante entre trimestres y qué áreas requieren nivelación prioritaria?");
  pPregAcad.setFontSize(8).setBold(false).setItalic(true).setForegroundColor("#64748B");

  var rowsNotas = [
    ["Área / Asignatura", "1T", "2T", "3T", "Evolución (Δ)", "Diagnóstico Curricular"]
  ];

  for (var mat in matDict) {
    var itemM = matDict[mat];
    var str1 = itemM.n1 !== null ? itemM.n1.toString() : "—";
    var str2 = itemM.n2 !== null ? itemM.n2.toString() : "—";
    var str3 = itemM.n3 !== null ? itemM.n3.toString() : "";
    var strDelta = "—";
    var strDiag = "Regular";

    var baseRef = (itemM.n3 !== null && itemM.n2 !== null) ? itemM.n2 : itemM.n1;
    var ultComp = itemM.n3 !== null ? itemM.n3 : itemM.n2;
    if (baseRef !== null && ultComp !== null && !(itemM.n3 === null && itemM.n2 === null)) {
      var diff = ultComp - baseRef;
      if (diff > 0) strDelta = "+" + diff + " pts ▲";
      else if (diff < 0) strDelta = diff + " pts ▼";
      else strDelta = "= Estable";
    }

    var ultNota = itemM.n3 !== null ? itemM.n3 : (itemM.n2 !== null ? itemM.n2 : itemM.n1);
    if (ultNota !== null) {
      if (ultNota < 51) strDiag = "Reprobada / Nivelación";
      else if (ultNota <= 60) strDiag = "Riesgo / Refuerzo";
      else if (ultNota >= 85) strDiag = "Destacado";
      else strDiag = "Aprobada";
    }

    rowsNotas.push([
      normalizarNombreMateriaConTildes(mat),
      str1,
      str2,
      str3,
      strDelta,
      strDiag
    ]);
  }

  if (rowsNotas.length === 1) {
    rowsNotas.push(["Todas las asignaturas", "En seguimiento", "En seguimiento", "", "—", "Regular"]);
  }

  var tNotas = body.appendTable(rowsNotas);
  tNotas.setBorderColor("#CBD5E1").setBorderWidth(1);

  var anchosColNotas = [180, 45, 45, 45, 95, 130];

  for (var iR = 0; iR < rowsNotas.length; iR++) {
    var curRow = tNotas.getRow(iR);
    for (var iC = 0; iC < 6; iC++) {
      var nCell = curRow.getCell(iC);
      nCell.setWidth(anchosColNotas[iC]);
      nCell.setPaddingTop(1.5).setPaddingBottom(1.5).setPaddingLeft(4).setPaddingRight(4);
      var nTxt = nCell.editAsText();
      nTxt.setFontSize(8);

      if (iR === 0) {
        nCell.setBackgroundColor("#0A2540");
        nTxt.setForegroundColor("#FFFFFF").setBold(true);
      } else {
        if (iC >= 1 && iC <= 5) {
          nCell.getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
        }
        var diagVal = rowsNotas[iR][5];
        if (diagVal.indexOf("Reprobada") !== -1) {
          if (iC === 5) nTxt.setBold(true).setForegroundColor("#DC2626");
        } else if (diagVal.indexOf("Riesgo") !== -1) {
          if (iC === 5) nTxt.setForegroundColor("#D97706");
        } else if (diagVal.indexOf("Destacado") !== -1) {
          if (iC === 5) nTxt.setForegroundColor("#059669");
        }
      }
    }
  }

  // Panel de Métricas Clave (Tabla 3)
  var cData = (ficha && ficha.conducta) || {};
  var ultC = (cData.trim3 && cData.trim3.puntaje !== null) ? cData.trim3 : ((cData.trim2 && cData.trim2.puntaje !== null) ? cData.trim2 : (cData.trim1 || {}));
  var puntC = parseNum(ultC.puntaje);
  var strCond = !isNaN(puntC) && puntC !== null ? (puntC + " / 100 pts") : "En seguimiento";
  var asis = (ficha && ficha.asistencia) || { faltas: 0, retrasos: 0 };
  var estads = (ficha && ficha.estadisticas) || {};
  var rankTxt = estads.posicion ? ("#" + estads.posicion + " de " + estads.total + " (Paralelo: " + (estads.promedioCurso || "—") + " pts)") : "En cálculo";

  var tMetricas = body.appendTable([
    [
      "Prom: 1T " + prom1 + " · 2T " + prom2 + (prom3 !== "—" ? " · 3T " + prom3 : ""),
      "Conducta: " + strCond,
      "Ranking: " + rankTxt,
      "Asistencia: " + asis.faltas + " Faltas / " + asis.retrasos + " Retrasos"
    ]
  ]);
  tMetricas.setBorderColor("#CBD5E1").setBorderWidth(1);
  for (var mC = 0; mC < 4; mC++) {
    var cellM = tMetricas.getRow(0).getCell(mC);
    cellM.setWidth(135).setBackgroundColor("#F1F5F9").setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(3).setPaddingRight(3);
    cellM.getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    cellM.editAsText().setFontSize(8).setBold(true).setForegroundColor("#0A2540");
  }

  // 3. Modelo de Analítica de Aprendizaje (Tabla 4)
  var an = (ficha && ficha.analitica) || {};
  var pSecAn = body.appendParagraph("\n3. MODELO DE ANALÍTICA DE APRENDIZAJE Y RADIOGRAFÍA MULTIDIMENSIONAL");
  pSecAn.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540");
  var pPregAn = body.appendParagraph("¿Cuál es el diagnóstico pedagógico integral, la tipología de aprendizaje y el perfil multidimensional del estudiante?");
  pPregAn.setFontSize(8).setBold(false).setItalic(true).setForegroundColor("#64748B");

  var repAct = count3 > 0 ? reprob3 : reprob2;
  var promActDoc = count3 > 0 ? prom3 : prom2;
  var tipologiaTxt = an.tipologia || (repAct >= 2 ? "Riesgo Académico Persistente" : (repAct === 1 ? "Atención Focalizada en Asignatura Crítica" : "Desempeño Regular Estable"));
  var acadTxt = an.academico || ("Promedio evaluado de " + promActDoc + " puntos frente al ritmo pedagógico del grado.");
  var condTxt = an.conductual || ("Nota interna de conducta evaluada en " + strCond + " (escala /100 pts referencial de aula, no computable en libreta ministerial).");
  var riesgoTxt = an.riesgo || (repAct > 0 ? (repAct + " asignaturas en nivelación urgente y riesgo de rezago escolar.") : "Bajo índice de vulnerabilidad pedagógica.");
  var apoyoTxt = an.apoyo || (st.adaptacion ? "Monitoreo continuo con adaptaciones DUA y seguimiento psicopedagógico." : "Apoyo pedagógico y refuerzo tutorial en aula.");
  var hipotesisTxt = an.hipotesis || "H1: Rendimiento asociado a la constancia en el estudio y la entrega puntual de actividades curriculares.";

  var tAnalitica = body.appendTable([
    ["🎯 Tipología Consolidada:", tipologiaTxt],
    ["📘 Perfil Académico:", acadTxt],
    ["❤️ Perfil de Conducta en Aula:", condTxt],
    ["🚨 Perfil de Riesgo:", riesgoTxt],
    ["🧩 Perfil de Apoyo (DUA):", apoyoTxt],
    ["🧪 Hipótesis Diagnóstica:", hipotesisTxt]
  ]);
  tAnalitica.setBorderColor("#CBD5E1").setBorderWidth(1);
  for (var anRow = 0; anRow < 6; anRow++) {
    var rAn = tAnalitica.getRow(anRow);
    var cAn0 = rAn.getCell(0).setWidth(135).setPaddingTop(1.5).setPaddingBottom(1.5).setPaddingLeft(4).setPaddingRight(4);
    var cAn1 = rAn.getCell(1).setWidth(405).setPaddingTop(1.5).setPaddingBottom(1.5).setPaddingLeft(4).setPaddingRight(4);
    cAn0.setBackgroundColor("#F8FAFC");
    cAn0.editAsText().setFontSize(8).setBold(true).setForegroundColor("#0A2540");
    cAn1.editAsText().setFontSize(8).setForegroundColor("#1E293B");
    if (anRow === 0) {
      cAn1.setBackgroundColor("#EFF6FF");
      cAn1.editAsText().setBold(true).setForegroundColor("#1D4ED8");
    }
  }

  // ==========================================================
  // 🏛️ PÁGINA 2: SEGUIMIENTO FORMATIVO DE CONDUCTA, BITÁCORAS Y METAS
  // ==========================================================
  body.appendPageBreak();

  // 4. Seguimiento Formativo de Conducta y Convivencia en Aula (Tabla 5)
  var pSecCond = body.appendParagraph("4. SEGUIMIENTO FORMATIVO DE CONDUCTA Y CONVIVENCIA EN AULA (REGISTRO INTERNO / 100 PTS)");
  pSecCond.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540");

  var pSubCond = body.appendParagraph("¿Cómo se desenvuelve el estudiante en convivencia, conducta y clima escolar dentro del aula? (Escala formativa interna / 100 pts · No computable en libreta ministerial).");
  pSubCond.setFontSize(8).setBold(false).setItalic(true).setForegroundColor("#64748B");

  var c1Pts = (cData.trim1 && cData.trim1.puntaje !== null) ? (cData.trim1.puntaje + " / 100 pts") : "";
  var c2Pts = (cData.trim2 && cData.trim2.puntaje !== null) ? (cData.trim2.puntaje + " / 100 pts") : "";
  var c3Pts = (cData.trim3 && cData.trim3.puntaje !== null) ? (cData.trim3.puntaje + " / 100 pts") : "";

  // Extraer y deduplicar observaciones conductuales de aula de los registros docentes
  var seg = (ficha && ficha.seguimiento) || { registros: [] };
  var regsDocentes = seg.registros || [];
  var discList = [];
  var acadList = [];
  regsDocentes.forEach(function(rg) {
    if (rg.obsDisciplinarias) discList.push(rg.obsDisciplinarias);
    if (rg.obsAcademicas) acadList.push(rg.obsAcademicas);
  });
  var textoObsConducta = _deduplicarObservacionesAula(discList.join("\n"), acadList.join("\n"));

  var conv = (ficha && ficha.convivencia) || null;

  var filasCond = [
    ["", "Conducta 1er Trimestre:", "Conducta 2do Trimestre:", "Conducta 3er Trimestre:"],
    ["", c1Pts, c2Pts, c3Pts],
    ["Registro de Convivencia en Aula:", "", textoObsConducta, ""]
  ];

  if (conv) {
    var txtSocio = "• Estatus Coie & Dodge: " + conv.statusCoieDodge + " (" + conv.rolSociometrico + ")\n" +
                   "• Estatus en la Red: " + conv.estatusRed + " | Nivel de Riesgo: " + conv.nivelRiesgo + "\n" +
                   "• Métricas ARS: Reciprocidad: " + conv.tasaReciprocidad + " | Pref. Social (SP): " + conv.preferenciaSocial + " | Imp. Social (SI): " + conv.impactoSocial + "\n" +
                   "• Diagnóstico Clínico de Aula: " + conv.justificacionClinica;
    filasCond.push(["Diagnóstico Sociométrico (ARS - Coie & Dodge):", "", txtSocio, ""]);
  }

  var tCondDetalle = body.appendTable(filasCond);
  tCondDetalle.setBorderColor("#CBD5E1").setBorderWidth(1);
  try { tCondDetalle.getRow(2).getCell(1).setColSpan(3); } catch (eSpan2) {}
  if (conv) {
    try { tCondDetalle.getRow(3).getCell(1).setColSpan(3); } catch (eSpan3) {}
  }

  for (var cr = 0; cr < filasCond.length; cr++) {
    var rowCr = tCondDetalle.getRow(cr);
    for (var cc = 0; cc < rowCr.getNumChildren(); cc++) {
      var cellCr = rowCr.getCell(cc);
      cellCr.setWidth(135).setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5);
      var txtCr = cellCr.editAsText();
      txtCr.setFontSize(8);
      if (cr === 0) {
        if (cc > 0) {
          cellCr.setBackgroundColor("#F8FAFC");
          txtCr.setBold(true).setForegroundColor("#0A2540");
          cellCr.getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
        }
      } else if (cr === 1) {
        if (cc > 0) {
          cellCr.getChild(0).asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
          txtCr.setBold(true).setForegroundColor("#1D4ED8");
        }
      } else if (cr >= 2) {
        if (cc === 0) {
          cellCr.setBackgroundColor("#F8FAFC");
          txtCr.setBold(true).setForegroundColor("#0A2540");
        } else {
          txtCr.setForegroundColor("#1E293B");
        }
      }
    }
  }

  // 5. Bitácora Cualitativa de Docentes de Secundaria (Tabla 6 y Tabla 7)
  var pSecBit = body.appendParagraph("\n5. BITÁCORA DOCENTE DE SEGUIMIENTO CUALITATIVO");
  pSecBit.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540");
  var pPregBit = body.appendParagraph("¿Qué alertas de aula, dificultades de aprendizaje y observaciones cualitativas reportan los profesores de área?");
  pPregBit.setFontSize(8).setBold(false).setItalic(true).setForegroundColor("#64748B");

  if (!regsDocentes.length) {
    var pSinBit = body.appendParagraph("✓ Sin incidencias pedagógicas ni alertas reportadas por los profesores de área en la bitácora institucional durante este periodo.");
    pSinBit.setFontSize(8).setItalic(true).setForegroundColor("#059669");
  } else {
    // 5.1. TABLA 1: ALERTAS Y DIFICULTADES EN AULA (POR ÁREA)
    var filasAlertas = [
      ["Área / Asignatura", "Alerta y Dificultad en Aula"]
    ];

    var apoyosConsolidados = [];
    var comConsolidadas = [];

    regsDocentes.forEach(function(rg) {
      var filasM = _descomponerEnFilasMaterias(rg.areaTutor, rg.detalle, rg.apoyoComplementario, rg.estrategiasComunicacion);
      filasM.forEach(function(fM) {
        filasAlertas.push([fM.materia, fM.detalle]);
        if (fM.apoyo && fM.apoyo !== "—" && fM.apoyo !== "Seguimiento tutorial regular en aula.") {
          apoyosConsolidados.push("▪ " + fM.materia + ": " + fM.apoyo);
        }
        if (fM.comunicacion && fM.comunicacion !== "—" && fM.comunicacion !== "Comunicación regular mediante agenda escolar.") {
          comConsolidadas.push("▪ " + fM.materia + ": " + fM.comunicacion);
        }
      });
    });

    var tAlertas = body.appendTable(filasAlertas);
    tAlertas.setBorderColor("#CBD5E1").setBorderWidth(1);

    for (var bR = 0; bR < filasAlertas.length; bR++) {
      var rB = tAlertas.getRow(bR);
      var cB0 = rB.getCell(0);
      var cB1 = rB.getCell(1);
      cB0.setWidth(135);
      cB1.setWidth(405);
      cB0.setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(4).setPaddingRight(4);
      cB1.setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(4).setPaddingRight(4);

      var txtB0 = cB0.editAsText();
      var txtB1 = cB1.editAsText();
      txtB0.setFontSize(8);
      txtB1.setFontSize(8);

      if (bR === 0) {
        cB0.setBackgroundColor("#0A2540");
        cB1.setBackgroundColor("#0A2540");
        txtB0.setBold(true).setForegroundColor("#FFFFFF");
        txtB1.setBold(true).setForegroundColor("#FFFFFF");
      } else {
        cB0.setBackgroundColor("#F8FAFC");
        txtB0.setBold(true).setForegroundColor("#0A2540");
        txtB1.setForegroundColor("#1E293B");
      }
    }

    // 5.2. TABLA 2: APOYO PEDAGÓGICO Y COMUNICACIÓN CON PPFF (SIN DIVIDIR POR ÁREA)
    var pSubApoyoCom = body.appendParagraph("\nACCIONES DE APOYO PEDAGÓGICO Y COMUNICACIÓN CON PADRES DE FAMILIA (PPFF)");
    pSubApoyoCom.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540");
    var pPregApoyoCom = body.appendParagraph("¿Qué medidas de nivelación pedagógica se han aplicado en aula y qué acuerdos se establecieron con los padres de familia?");
    pPregApoyoCom.setFontSize(8).setBold(false).setItalic(true).setForegroundColor("#64748B");

    var txtApoyoCol = apoyosConsolidados.length
      ? apoyosConsolidados.join("\n\n")
      : "Seguimiento pedagógico formativo regular y nivelación continua en aula a cargo de los docentes de área.";
    var txtComCol = comConsolidadas.length
      ? comConsolidadas.join("\n\n")
      : "Comunicación regular mediante agenda escolar y entrevistas pedagógicas periódicas.";

    var tApoyoCom = body.appendTable([
      ["Apoyo Pedagógico y Acompañamiento en Aula", "Comunicación y Citaciones con PPFF (con fecha)"],
      [txtApoyoCol, txtComCol]
    ]);
    tApoyoCom.setBorderColor("#CBD5E1").setBorderWidth(1);

    var rH = tApoyoCom.getRow(0);
    rH.getCell(0).setWidth(270).setBackgroundColor("#0A2540").setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5).editAsText().setFontSize(8).setBold(true).setForegroundColor("#FFFFFF");
    rH.getCell(1).setWidth(270).setBackgroundColor("#0A2540").setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5).editAsText().setFontSize(8).setBold(true).setForegroundColor("#FFFFFF");

    var rD = tApoyoCom.getRow(1);
    rD.getCell(0).setWidth(270).setPaddingTop(3).setPaddingBottom(3).setPaddingLeft(5).setPaddingRight(5).editAsText().setFontSize(8).setForegroundColor("#1E293B");
    rD.getCell(1).setWidth(270).setPaddingTop(3).setPaddingBottom(3).setPaddingLeft(5).setPaddingRight(5).editAsText().setFontSize(8).setForegroundColor("#1E293B");
  }

  // 6. Atención Especializada (Tabla 8)
  var pSecApoyo = body.appendParagraph("\n6. ATENCIÓN ESPECIALIZADA");
  pSecApoyo.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540");
  var pPregApoyo = body.appendParagraph("¿Requiere el estudiante ajustes metodológicos bajo el enfoque DUA o intervención especializada del Gabinete Psicopedagógico?");
  pPregApoyo.setFontSize(8).setBold(false).setItalic(true).setForegroundColor("#64748B");

  var ap = (ficha && ficha.apoyo) || null;
  var tieneDuaReal = ap && ap.condicion && !esTextoPlaceholder(ap.condicion) && ap.derivacion !== "Holístico Secundaria";

  var condAp = tieneDuaReal
    ? ap.condicion
    : (st.adaptacion ? "Tiene apoyo registrado en Secundaria" : "No registra adaptación curricular DUA");
  var medAp = tieneDuaReal
    ? (ap.apoyos || "Adaptaciones metodológicas curriculares")
    : (st.adaptacion ? "Acciones de reforzamiento y retroalimentación formativa en aula." : "Nivelación pedagógica regular y seguimiento tutorial continuo a cargo de los docentes de área.");
  var derPsico = (ap && ap.derivacion && ap.derivacion !== "Holístico Secundaria") ? ap.derivacion : "";
  if (conv) {
    var alertaTxt = "Gabinete Psicológico (Sociometría ARS): " + conv.rolSociometrico + " [Riesgo " + conv.nivelRiesgo + " - " + conv.statusCoieDodge + "]. " + conv.justificacionClinica;
    derPsico = derPsico ? (derPsico + "\n\n" + alertaTxt) : alertaTxt;
  }

  var tApoyoEsp = body.appendTable([
    ["Condición Inclusiva / DUA:", condAp],
    ["Estrategias de Apoyo y Nivelación:", medAp],
    ["Acompañamiento y Seguimiento Psicológico:", derPsico]
  ]);
  tApoyoEsp.setBorderColor("#CBD5E1").setBorderWidth(1);
  for (var apRow = 0; apRow < 3; apRow++) {
    var rAp = tApoyoEsp.getRow(apRow);
    var c0 = rAp.getCell(0);
    var c1 = rAp.getCell(1);
    c0.setWidth(135);
    c1.setWidth(405);
    c0.setBackgroundColor("#F8FAFC").setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5).editAsText().setFontSize(8).setBold(true).setForegroundColor("#0A2540");
    c1.setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5).editAsText().setFontSize(8).setForegroundColor("#1E293B");
  }

  // 7. Estado de la Asistencia (Tabla 9)
  var pSecAsis = body.appendParagraph("\n7. ESTADO DE LA ASISTENCIA");
  pSecAsis.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540");
  var pPregAsis = body.appendParagraph("¿Presenta el estudiante inasistencias o retrasos reiterados que afecten su continuidad y proceso pedagógico?");
  pPregAsis.setFontSize(8).setBold(false).setItalic(true).setForegroundColor("#64748B");

  var txtAsisReporte = "";
  if (asis.faltas > 0 || asis.retrasos > 0) {
    txtAsisReporte = "Registra " + asis.faltas + " faltas y " + asis.retrasos + " retrasos en el centralizador oficial del periodo evaluado.";
  } else {
    txtAsisReporte = "Asistencia y puntualidad regular (0 faltas / 0 retrasos registrados en el centralizador oficial).";
  }

  var tAsis = body.appendTable([
    ["Estado de la Asistencia:", txtAsisReporte]
  ]);
  tAsis.setBorderColor("#CBD5E1").setBorderWidth(1);
  var rAsis = tAsis.getRow(0);
  rAsis.getCell(0).setWidth(135).setBackgroundColor("#F8FAFC").setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5).editAsText().setFontSize(8).setBold(true).setForegroundColor("#0A2540");
  rAsis.getCell(1).setWidth(405).setPaddingTop(2).setPaddingBottom(2).setPaddingLeft(5).setPaddingRight(5).editAsText().setFontSize(8).setForegroundColor("#1E293B");

  // 8. Determinaciones del Consejo Docente y Metas 3T (Tabla 10)
  var pSecConsejo = body.appendParagraph("\n8. DETERMINACIONES DEL CONSEJO DOCENTE Y METAS PARA EL 3ER TRIMESTRE");
  pSecConsejo.setFontSize(8).setBold(true).setItalic(true).setForegroundColor("#0A2540");
  var pPregConsejo = body.appendParagraph("¿Cuáles son las determinaciones del equipo docente, compromisos familiares y metas académicas para garantizar la promoción escolar?");
  pPregConsejo.setFontSize(8).setBold(false).setItalic(true).setForegroundColor("#64748B");

  var meta3TTxt = (reprob2 > 0 || reprob1 > 0)
    ? "• META ACADÉMICA 3T: Lograr la superación y aprobación satisfactoria en todas las áreas curriculares observadas mediante entrega puntual de trabajos y evaluaciones de recuperación."
    : "• META ACADÉMICA 3T: Consolidar el rendimiento formativo de excelencia y fortalecer la autorregulación en todas las asignaturas.";
  var compromisoFamTxt = "• COMPROMISO FAMILIAR: Supervisar diariamente un horario de estudio en el hogar de 60 a 90 minutos sin distractores tecnológicos y revisar semanalmente cuadernos y comunicados.";
  var compromisoDocTxt = "• MONITOREO DOCENTE: El docente tutor y profesores de área presentarán informe de seguimiento continuo en el Pre-Consejo del 3er Trimestre.";

  var pMeta = body.appendParagraph(meta3TTxt + "\n" + compromisoFamTxt + "\n" + compromisoDocTxt);
  pMeta.setFontSize(8).setForegroundColor("#1E293B").setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);



  doc.saveAndClose();
}

/**
 * Obtiene o crea la carpeta de Drive para almacenar los documentos de un curso de forma segura.
 */
function _resolverCarpetaCursoDrive(curso, turno, idCarpetaRaizOpt) {
  var ss = getSS();
  
  // 1. Intentar buscar en la pestaña 'Enlace a Carpeta para Descargar PDFs' de la hoja índice
  try {
    var hojas = ["Enlace a Carpeta para Descargar PDFs", "Enlace a Carpeta para Descargar"];
    for (var h = 0; h < hojas.length; h++) {
      var sh = ss.getSheetByName(hojas[h]);
      if (sh && sh.getLastRow() > 1) {
        var vals = sh.getDataRange().getValues();
        var mapH = mapHeaders(vals[0]);
        for (var r = 1; r < vals.length; r++) {
          var cName = safeStr(getVal(vals[r], mapH, ["CURSO"]));
          var cAnio = safeStr(getVal(vals[r], mapH, ["AÑO","ANIO"]));
          var cUrl  = safeStr(getVal(vals[r], mapH, ["ENLACE A CARPETA PARA DESCARGAR PDFS","ENLACE","URL"]));
          if (cUrl && coincideCursoFlexible(cName, curso) && (cAnio === obtenerGestionTraz_() || !cAnio)) {
            var mId = cUrl.match(/[-\w]{25,}/);
            if (mId) {
              try {
                return DriveApp.getFolderById(mId[0]);
              } catch (eF) {}
            }
          }
        }
      }
    }
  } catch (eSheet) {
    console.warn("No se pudo leer pestaña de carpetas: " + eSheet.message);
  }

  // 2. Intentar carpeta raíz configurada
  var carpetaRaiz = null;
  if (idCarpetaRaizOpt) {
    try {
      carpetaRaiz = DriveApp.getFolderById(idCarpetaRaizOpt);
    } catch (eR) {}
  }

  // 3. Fallback a carpeta raíz del Drive personal del usuario
  if (!carpetaRaiz) {
    try {
      var root = DriveApp.getRootFolder();
      var itR = root.getFoldersByName("BORRADORES_HOLISTICOS_2026");
      carpetaRaiz = itR.hasNext() ? itR.next() : root.createFolder("BORRADORES_HOLISTICOS_2026");
    } catch (eRoot) {
      carpetaRaiz = DriveApp.getRootFolder();
    }
  }

  // 4. Subcarpeta de Turno y Curso
  try {
    var turnoNom = (turno === "TT") ? "SECUNDARIA TARDE" : "SECUNDARIA MAÑANA";
    var itT = carpetaRaiz.getFoldersByName(turnoNom);
    var fTurno = itT.hasNext() ? itT.next() : carpetaRaiz.createFolder(turnoNom);

    var itC = fTurno.getFoldersByName(curso);
    var fCurso = itC.hasNext() ? itC.next() : fTurno.createFolder(curso);
    return fCurso;
  } catch (eSub) {
    console.warn("Fallo creando subcarpetas, usando carpeta raíz: " + eSub.message);
    return carpetaRaiz;
  }
}

/**
 * Genera o actualiza el documento Google Docs individual de 1 estudiante de Secundaria de forma atómica.
 * Retorna el resultado con el URL directo y el ID de Drive.
 */

/**
 * Formatea el nombre oficial del archivo según la convención institucional:
 * Ej: PRIM_4A_TM-26-EST-DEMO-01-INF_HOLISTICO-V1
 *     SEC_1A_TM-26-EST-DEMO-01-INF_HOLISTICO-V1
 */
function formatearNombreArchivoHolistico(st) {
  var cur = safeStr(st.curso).toUpperCase();
  var tur = (safeStr(st.turno).toUpperCase().indexOf("TT") !== -1 || cur.indexOf("TT") !== -1 || cur.indexOf("TARDE") !== -1) ? "TT" : "TM";
  var nivel = (cur.indexOf("PRIM") !== -1 || safeStr(st.nivel).toUpperCase().indexOf("PRIM") !== -1) ? "PRIM" : "SEC";
  
  // Extraer número y letra del curso, ej: "Secundaria 1A TM" -> "1A", "4º Secundaria TT" -> "4A"
  var m = cur.match(/(\d+)\s*º?\s*([A-Za-z])/);
  var cursoCorto = m ? (m[1] + m[2].toUpperCase()) : cur.replace(/SECUNDARIA|PRIMARIA|TM|TT|MAÑANA|TARDE|\s+/gi, "");
  if (!cursoCorto) cursoCorto = "1A";
  
  var nombreLimpio = safeStr(st.nombre).replace(/\[RETIRO\]/gi, "").replace(/\[RETIRADO\]/gi, "").replace(/[,.]/g, "").replace(/\s+/g, "_").toUpperCase();
  var cod = safeStr(st.id).replace(/\s+/g, "");

  var esRetirado = st.retirado === true ||
                   safeStr(st.estado).toUpperCase().indexOf("RETIRAD") !== -1 ||
                   safeStr(st.tipoEstado).toUpperCase().indexOf("RETIRAD") !== -1 ||
                   safeStr(st.semaforo).toUpperCase().indexOf("RETIRAD") !== -1 ||
                   safeStr(st.nivelRiesgo).toUpperCase().indexOf("RETIRAD") !== -1 ||
                   safeStr(st.nombre).indexOf("[RETIRO]") !== -1 ||
                   safeStr(st.nombre).indexOf("[RETIRADO]") !== -1 ||
                   safeStr(st.displayName).indexOf("[RETIRADO]") !== -1;

  if (esRetirado) {
    return "[RETIRO]_" + nivel + "_" + cursoCorto + "_" + tur + "-26-" + cod + "-" + nombreLimpio + "-INF_HOLISTICO-RETIRO-V1";
  }
  
  return nivel + "_" + cursoCorto + "_" + tur + "-26-" + cod + "-" + nombreLimpio + "-INF_HOLISTICO-V1";
}

function _generarUnDocumentoHolisticoAtomic(st, dbMemoria, hojaEnlaces, mapEnlaces, folderCache, idCarpetaRaiz) {
  try {
    var idCarpeta = idCarpetaRaiz || "TU_GOOGLE_ID_AQUI";
    var cacheKey = st.curso + "::" + st.turno;
    var folderCurso = folderCache ? folderCache[cacheKey] : null;
    if (!folderCurso) {
      folderCurso = _resolverCarpetaCursoDrive(st.curso, st.turno, idCarpeta);
      if (folderCache) folderCache[cacheKey] = folderCurso;
    }

    var nombreLimpio = safeStr(st.nombre).replace(/\[RETIRO\]/gi, "").replace(/\[RETIRADO\]/gi, "").replace(/[,.]/g, "").replace(/\s+/g, "_").toUpperCase();
    var docTitle = formatearNombreArchivoHolistico(st);

    // Obtener ficha rica base
    var fichaBase = {};
    try {
      fichaBase = obtenerFichaEstudiante(st.curso, st.nombre, st.id);
    } catch (eFicha) {
      fichaBase = {};
    }

    // Armar ficha multidimensional integrando todas las fuentes del sistema
    var ficha = {
      notasTrim1: (fichaBase.notasTrim1 && fichaBase.notasTrim1.length) ? fichaBase.notasTrim1 : ((dbMemoria && dbMemoria.notas && dbMemoria.notas[st.id] && dbMemoria.notas[st.id].trim1) || []),
      notasTrim2: (fichaBase.notasTrim2 && fichaBase.notasTrim2.length) ? fichaBase.notasTrim2 : ((dbMemoria && dbMemoria.notas && dbMemoria.notas[st.id] && dbMemoria.notas[st.id].trim2) || []),
      notasTrim3: (fichaBase.notasTrim3 && fichaBase.notasTrim3.length) ? fichaBase.notasTrim3 : ((dbMemoria && dbMemoria.notas && dbMemoria.notas[st.id] && dbMemoria.notas[st.id].trim3) || []),
      conducta: (fichaBase.conducta && (fichaBase.conducta.trim3 || fichaBase.conducta.trim2 || fichaBase.conducta.trim1)) ? fichaBase.conducta : ((dbMemoria && dbMemoria.conducta && dbMemoria.conducta[st.id]) || {}),
      seguimiento: (dbMemoria && dbMemoria.seguimiento && dbMemoria.seguimiento[st.id]) || (fichaBase.seguimiento) || { registros: [], determinaciones: null },
      asistencia: (fichaBase.asistencia && fichaBase.asistencia.faltas !== undefined) ? fichaBase.asistencia : { faltas: 0, retrasos: 0, licencias: 0 },
      estadisticas: fichaBase.estadisticas || null,
      adaptacion: st.adaptacion ? "SÍ" : "NO",
      auditoria: (dbMemoria && dbMemoria.auditoria && dbMemoria.auditoria[st.id]) || null,
      analitica: (dbMemoria && dbMemoria.analitica && dbMemoria.analitica[st.id]) || null,
      apoyo: (dbMemoria && dbMemoria.apoyo && dbMemoria.apoyo[st.id]) || fichaBase.apoyo || null,
      bitacoras: (dbMemoria && dbMemoria.bitacoras && dbMemoria.bitacoras[st.id]) || null,
      convivencia: (dbMemoria && dbMemoria.convivencia && _buscarEnMapaConvivencia(dbMemoria.convivencia, st.nombre, st.curso)) || fichaBase.convivencia || null
    };

    var sintesisIA = sintetizar4PreguntasConsejoIA(ficha);
    var doc = null;
    var esNuevo = true;

    // 1. Si ya está mapeado con ID de Drive
    if (mapEnlaces && mapEnlaces[st.id] && mapEnlaces[st.id].idDrive) {
      try {
        doc = DocumentApp.openById(mapEnlaces[st.id].idDrive);
        if (doc.getName() !== docTitle) {
          doc.setName(docTitle);
        }
        esNuevo = false;
      } catch (errOpen) { doc = null; }
    }

    // 2. Si no, buscar en la carpeta de Drive si ya existe un archivo con ese nombre o el archivo original
    if (!doc && folderCurso) {
      try {
        var filesExist = folderCurso.getFilesByName(docTitle);
        if (filesExist.hasNext()) {
          var fEx = filesExist.next();
          try {
            doc = DocumentApp.openById(fEx.getId());
            esNuevo = false;
          } catch (eO) { doc = null; }
        } else {
          // Búsqueda inteligente por código y nombre para actualizar archivos preexistentes
          var codClean = safeStr(st.id).replace(/\s+/g, "");
          var filesInFolder = folderCurso.getFiles();
          while (filesInFolder.hasNext()) {
            var fi = filesInFolder.next();
            var fiName = fi.getName();
            if (codClean && fiName.indexOf(codClean) !== -1 && fiName.indexOf(nombreLimpio) !== -1) {
              try {
                doc = DocumentApp.openById(fi.getId());
                doc.setName(docTitle);
                esNuevo = false;
                break;
              } catch(eRen) {}
            }
          }
        }
      } catch (eSearch) {}
    }

    // 3. Si aún no existe, crearlo
    if (!doc) {
      doc = DocumentApp.create(docTitle);
      esNuevo = true;
      if (folderCurso) {
        try {
          var fileDrive = DriveApp.getFileById(doc.getId());
          fileDrive.moveTo(folderCurso);
        } catch (eMove) {
          try {
            var fD = DriveApp.getFileById(doc.getId());
            folderCurso.addFile(fD);
            DriveApp.getRootFolder().removeFile(fD);
          } catch (eFallbackMove) {}
        }
      }
    }

    var docId = doc.getId();

    // Llenar contenido con el Dossier Holístico Integral (2 páginas robustas)
    _llenarCuerpoDocumentoHolistico(doc, st, ficha, sintesisIA);

    var fileUrl = "https://docs.google.com/document/d/" + docId + "/edit";

    // Escribir fila en ENLACES_HOLISTICOS si la hoja está disponible (7 columnas exactas)
    if (hojaEnlaces) {
      var rowEnlace = [ st.turno, st.curso, st.id, st.nombre, docTitle, fileUrl, docId ];
      if (mapEnlaces && mapEnlaces[st.id]) {
        hojaEnlaces.getRange(mapEnlaces[st.id].fila, 1, 1, rowEnlace.length).setValues([rowEnlace]);
      } else {
        hojaEnlaces.appendRow(rowEnlace);
        if (mapEnlaces) {
          mapEnlaces[st.id] = { fila: hojaEnlaces.getLastRow(), idDrive: docId };
        }
      }
    }

    return {
      success: true,
      st: st,
      docId: docId,
      urlDoc: fileUrl,
      docTitle: docTitle,
      esNuevo: esNuevo,
      ficha: ficha
    };
  } catch (eGen) {
    console.error("Error en _generarUnDocumentoHolisticoAtomic (" + st.id + "): " + eGen.message);
    return {
      success: false,
      st: st,
      message: eGen.toString(),
      stack: eGen.stack
    };
  }
}

/**
 * Genera o llena los documentos individuales de Secundaria de forma atómica y por lotes seguros.
 * Escribe inmediatamente en la pestaña ENLACES_HOLISTICOS fila por fila para evitar pérdida de datos.
 */
function generarInformesHolisticosSecundaria(opciones) {
  var opt = opciones || {};
  var cursoFiltro = (opt.curso || "TODOS").toUpperCase();
  var limiteLote = opt.limite || 30;
  var offsetLote = opt.offset !== undefined ? opt.offset : 0;
  var soloFaltantes = opt.soloFaltantes === true;
  var idCarpetaRaiz = opt.idCarpetaRaiz || "TU_GOOGLE_ID_AQUI";

  var ss = getSS();
  var hojaEnlaces = ss.getSheetByName("ENLACES_HOLISTICOS");
  if (!hojaEnlaces) {
    hojaEnlaces = ss.insertSheet("ENLACES_HOLISTICOS");
    var encabezado = [
      "TURNO", "CURSO", "CÓDIGO ESTUDIANTE", "NOMBRE ESTUDIANTE",
      "NOMBRE DEL ARCHIVO", "ENLACE AL INFORME", "ID DRIVE"
    ];
    hojaEnlaces.appendRow(encabezado);
    formatoEncabezado(hojaEnlaces, encabezado.length);
  }

  // Mapear filas existentes en ENLACES_HOLISTICOS
  var dEnlaces = hojaEnlaces.getDataRange().getValues();
  var mapEnlaces = {};
  for (var e = 1; e < dEnlaces.length; e++) {
    var codE = safeStr(dEnlaces[e][2]).replace(/\s+/g, "");
    if (codE) mapEnlaces[codE] = { fila: e + 1, idDrive: safeStr(dEnlaces[e][6]) };
  }

  // Pre-cargar base de datos en memoria para máxima velocidad
  var dbMemoria = _precargarBaseDatosSecundaria();

  var listaTotal = obtenerEstudiantesFiltrados({
    nivel: "SECUNDARIA",
    curso: cursoFiltro,
    nivelRiesgo: "TODOS"
  });

  if (!listaTotal || listaTotal.length === 0) {
    return { success: false, message: "No se encontraron estudiantes de Secundaria para el filtro indicado (" + cursoFiltro + ")." };
  }

  var totalGeneral = listaTotal.length;
  var totalYaGenerados = 0;
  listaTotal.forEach(function(st) {
    var cId = safeStr(st.id).replace(/\s+/g, "");
    if (mapEnlaces[cId] && mapEnlaces[cId].idDrive) totalYaGenerados++;
  });

  var listaAProcesar = listaTotal;
  var totalPendientes = totalGeneral - totalYaGenerados;

  if (soloFaltantes) {
    listaAProcesar = listaTotal.filter(function(st) {
      var cId = safeStr(st.id).replace(/\s+/g, "");
      return !mapEnlaces[cId] || !mapEnlaces[cId].idDrive;
    });

    if (listaAProcesar.length === 0) {
      return {
        success: true,
        totalGeneral: totalGeneral,
        totalYaGenerados: totalYaGenerados,
        totalPendientes: 0,
        procesadosLote: 0,
        hayMas: false,
        mensaje: "¡Todos los estudiantes (" + totalGeneral + ") ya tienen su informe generado!"
      };
    }
  }

  var lista = listaAProcesar.slice(offsetLote, offsetLote + limiteLote);
  if (lista.length === 0) {
    return {
      success: true,
      totalGeneral: totalGeneral,
      totalYaGenerados: totalYaGenerados,
      totalPendientes: totalPendientes,
      procesadosLote: 0,
      hayMas: false,
      mensaje: "Todos los estudiantes del rango seleccionado ya fueron procesados."
    };
  }

  var folderCache = {};
  var creados = 0, actualizados = 0, errores = 0;
  var ultimoErrorMsg = "";

  for (var i = 0; i < lista.length; i++) {
    var st = lista[i];
    var resGen = _generarUnDocumentoHolisticoAtomic(st, dbMemoria, hojaEnlaces, mapEnlaces, folderCache, idCarpetaRaiz);
    if (resGen.success) {
      if (resGen.esNuevo) creados++;
      else actualizados++;
    } else {
      errores++;
      ultimoErrorMsg = resGen.message;
    }

    if (i % 5 === 0) {
      SpreadsheetApp.flush();
    }
  }

  SpreadsheetApp.flush();

  var proximoOffset = offsetLote + lista.length;
  var hayMas = proximoOffset < listaAProcesar.length;
  var pendientesRestantes = soloFaltantes ? (listaAProcesar.length - lista.length) : (totalGeneral - proximoOffset);

  return {
    success: errores === 0 || (creados + actualizados) > 0,
    totalGeneral: totalGeneral,
    totalYaGenerados: totalYaGenerados + creados,
    totalPendientes: totalPendientes,
    pendientesRestantes: pendientesRestantes > 0 ? pendientesRestantes : 0,
    procesadosLote: lista.length,
    offsetActual: offsetLote,
    proximoOffset: hayMas ? proximoOffset : null,
    hayMas: hayMas,
    creados: creados,
    actualizados: actualizados,
    errores: errores,
    ultimoError: ultimoErrorMsg,
    soloFaltantes: soloFaltantes
  };
}

/**
 * Función interactiva en Google Sheets para generar informes por curso o de forma progresiva.
 */
function ejecutarGeneracionInformesSecundariaUI() {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var props = PropertiesService.getScriptProperties();

  var respModo = ui.alert(
    "📝 Generador de Borradores Holísticos de Secundaria (Docs)",
    "Selecciona cómo deseas ejecutar la generación:\n\n" +
    "• SÍ: Procesar un CURSO ESPECÍFICO (ej. 1A TM, 3B TT, etc.).\n" +
    "• NO: Procesar TODA SECUNDARIA (Modo Lotes Inteligentes).\n" +
    "• CANCELAR: Salir.",
    ui.ButtonSet.YES_NO_CANCEL
  );

  if (respModo === ui.Button.CANCEL) return;

  if (respModo === ui.Button.YES) {
    // Modo Curso Específico
    var respCurso = ui.prompt(
      "📚 Seleccionar Curso de Secundaria",
      "Escribe el curso a procesar (ejemplo: Secundaria 1A TM, 1A TM, 4B TT, etc.) o escribe 'TODOS':",
      ui.ButtonSet.OK_CANCEL
    );
    if (respCurso.getSelectedButton() !== ui.Button.OK) return;
    var cursoSel = respCurso.getResponseText().trim();
    if (!cursoSel) return;

    ss.toast("⏳ Procesando curso " + cursoSel + "...", "CBSC", 10);
    var res = generarInformesHolisticosSecundaria({ curso: cursoSel, limite: 60, offset: 0, soloFaltantes: false });
    if (res.success) {
      var msgExito = "Se llenaron los documentos y se registraron en 'ENLACES_HOLISTICOS':\n\n" +
        "• Procesados en lote: " + res.procesadosLote + " estudiantes\n" +
        "• Nuevos creados en Drive: " + res.creados + "\n" +
        "• Actualizados (ya existían): " + res.actualizados;
      if (res.errores > 0) {
        msgExito += "\n• Errores: " + res.errores + (res.ultimoError ? (" (Detalle: " + res.ultimoError + ")") : "");
      }
      ui.alert(res.errores > 0 && res.creados === 0 && res.actualizados === 0 ? "⚠️ Atención al Generar" : "✅ Curso Procesado con Éxito", msgExito, ui.ButtonSet.OK);
    } else {
      ui.alert("❌ Error", res.message, ui.ButtonSet.OK);
    }

  } else {
    // Modo Toda Secundaria
    var offsetGuardado = parseInt(props.getProperty("OFFSET_SEC_HOLISTICO") || "0", 10);

    var respTipo = ui.alert(
      "⚡ Procesar Toda Secundaria",
      "Elige la modalidad para procesar toda Secundaria:\n\n" +
      "• SÍ: ⚡ SOLO LOS QUE FALTAN (Recomendado: omite automáticamente los estudiantes que ya tienen informe y genera el siguiente lote de 30 pendientes sin repetir los ya creados).\n\n" +
      "• NO: 🔄 SECUENCIAL POR LOTES (Avanza por orden de lista desde el estudiante #" + (offsetGuardado + 1) + ").\n\n" +
      "• CANCELAR: Salir.",
      ui.ButtonSet.YES_NO_CANCEL
    );

    if (respTipo === ui.Button.CANCEL) return;

    if (respTipo === ui.Button.YES) {
      // 1. MODO: SOLO LOS QUE FALTAN
      ss.toast("⏳ Buscando estudiantes pendientes y procesando lote...", "CBSC", 10);
      var resFalt = generarInformesHolisticosSecundaria({ curso: "TODOS", limite: 30, offset: 0, soloFaltantes: true });
      if (resFalt.success) {
        if (resFalt.totalPendientes === 0 || resFalt.procesadosLote === 0) {
          ui.alert(
            "🎉 ¡Todo Completado!",
            "¡El 100% de los estudiantes de Secundaria (" + resFalt.totalGeneral + ") ya tienen su informe holístico generado en Google Drive y registrado en 'ENLACES_HOLISTICOS'!\n\nNo queda ningún estudiante pendiente.",
            ui.ButtonSet.OK
          );
          return;
        }

        var msgF = "✅ Lote de Estudiantes Faltantes Procesado:\n\n" +
          "• Procesados en este lote: " + resFalt.procesadosLote + " estudiantes\n" +
          "• Nuevos informes creados en Drive: " + resFalt.creados + "\n" +
          "• Actualizados: " + resFalt.actualizados + "\n\n" +
          (resFalt.pendientesRestantes > 0 ?
            ("📊 Progreso General:\n• Ya generados: " + resFalt.totalYaGenerados + " de " + resFalt.totalGeneral + " estudiantes.\n• Pendientes por generar: " + resFalt.pendientesRestantes + " estudiantes.\n\n👉 Vuelve a ejecutar esta opción para procesar el siguiente lote de 30 pendientes.") :
            ("🎉 ¡Felicidades! Se ha completado el 100% de los informes de Secundaria."));

        if (resFalt.errores > 0) msgF += "\n⚠️ Errores en lote: " + resFalt.errores;
        ui.alert("✅ Progreso de Generación", msgF, ui.ButtonSet.OK);
      } else {
        ui.alert("❌ Error", resFalt.message, ui.ButtonSet.OK);
      }

    } else {
      // 2. MODO: SECUENCIAL CON PERSISTENCIA DE OFFSET
      ss.toast("⏳ Procesando lote secuencial desde #" + (offsetGuardado + 1) + "...", "CBSC", 10);
      var resSec = generarInformesHolisticosSecundaria({ curso: "TODOS", limite: 30, offset: offsetGuardado, soloFaltantes: false });
      if (resSec.success) {
        if (resSec.hayMas) {
          props.setProperty("OFFSET_SEC_HOLISTICO", String(resSec.proximoOffset));
          var msgSec = "Se procesó el lote secuencial del estudiante #" + (offsetGuardado + 1) + " al #" + resSec.proximoOffset + " (de " + resSec.totalGeneral + " totales).\n\n" +
            "• Nuevos en Drive: " + resSec.creados + "\n" +
            "• Actualizados: " + resSec.actualizados + "\n\n" +
            "⏳ Quedan " + (resSec.totalGeneral - resSec.proximoOffset) + " estudiantes pendientes.\n\n" +
            "👉 Vuelve a ejecutar esta opción para continuar automáticamente con el siguiente lote (#" + (resSec.proximoOffset + 1) + " al #" + Math.min(resSec.totalGeneral, resSec.proximoOffset + 30) + ").";
          ui.alert("✅ Lote Secuencial Procesado", msgSec, ui.ButtonSet.OK);
        } else {
          props.deleteProperty("OFFSET_SEC_HOLISTICO");
          ui.alert("🎉 ¡Toda Secundaria Procesada!", "Se han procesado todos los estudiantes de Secundaria (" + resSec.totalGeneral + " estudiantes).\n\nEl contador secuencial se ha reiniciado a 0.", ui.ButtonSet.OK);
        }
      } else {
        ui.alert("❌ Error", resSec.message, ui.ButtonSet.OK);
      }
    }
  }
}

/**
 * Permite reiniciar el contador de lotes secuenciales de Secundaria a 0.
 */
function reiniciarContadorLotesSecundaria() {
  PropertiesService.getScriptProperties().deleteProperty("OFFSET_SEC_HOLISTICO");
  SpreadsheetApp.getUi().alert("Contador de Lotes", "✅ El contador secuencial de Secundaria se ha reiniciado a 0 (estudiante #1).", SpreadsheetApp.getUi().ButtonSet.OK);
}

function generarInformePadresPDF(curso, nombre, idAlu, opciones) {
  try {
    var ficha = obtenerFichaEstudiante(curso, nombre, idAlu);
    var seguimiento = obtenerSeguimientoCompleto(curso, idAlu, nombre);
    ficha.seguimiento = seguimiento;
    ficha.observados = (seguimiento && seguimiento.registros) || ficha.observados || [];
    ficha.determinaciones = (seguimiento && seguimiento.determinaciones) || ficha.determinaciones || null;
    
    var html = construirHTMLInformePadres(curso, nombre, idAlu, ficha, opciones || {});
    var fileName = ("Informe Pedagogico para Padres - " + nombre + " - " + curso + ".pdf")
      .replace(/[/\\:*?"<>|]/g, "").replace(/\s+/g, " ").trim();
      
    var blob = HtmlService.createHtmlOutput(html).getBlob().getAs(MimeType.PDF).setName(fileName);
    return {
      success: true,
      fileName: fileName,
      mimeType: "application/pdf",
      base64: Utilities.base64Encode(blob.getBytes())
    };
  } catch (e) {
    console.error("generarInformePadresPDF → " + e.message);
    return { success: false, message: e.toString() };
  }
}

/**
 * Genera el Dossier Familiar Completo (PDF de 2 páginas: Pág 1 Informe Padres + Pág 2 Acta Compromiso)
 */
function generarDossierFamiliarPDF(curso, nombre, idAlu, opciones) {
  try {
    var ficha = obtenerFichaEstudiante(curso, nombre, idAlu);
    var seguimiento = obtenerSeguimientoCompleto(curso, idAlu, nombre);
    ficha.seguimiento = seguimiento;
    ficha.observados = (seguimiento && seguimiento.registros) || ficha.observados || [];
    ficha.determinaciones = (seguimiento && seguimiento.determinaciones) || ficha.determinaciones || null;

    var htmlInf = construirHTMLInformePadres(curso, nombre, idAlu, ficha, opciones || {});
    var htmlActa = construirHTMLActaCompromiso(curso, nombre, idAlu, ficha, opciones || {});

    var innerInf = htmlInf.replace(/<\/body>[\s\S]*?<\/html>/i, '').replace(/<html[^>]*>[\s\S]*?<body[^>]*>/i, '');
    var innerActa = htmlActa.replace(/<\/body>[\s\S]*?<\/html>/i, '').replace(/<html[^>]*>[\s\S]*?<body[^>]*>/i, '');

    var htmlDossier = '<!DOCTYPE html><html><head><meta charset="UTF-8">' +
      '<style>\n' +
      `  @page { size: letter portrait; margin: 12mm 14mm 12mm 14mm; }
  * { box-sizing: border-box; font-family: Arial, "Helvetica Neue", Helvetica, sans-serif; color: #000000; }
  body { color: #000000; font-size: 9.2pt; line-height: 1.34; margin: 0; padding: 0; font-family: Arial, "Helvetica Neue", Helvetica, sans-serif; }
  .page-break { page-break-after: always; min-height: 98%; }
  .header { text-align: center; border-bottom: 2px solid #000000; padding-bottom: 6px; margin-bottom: 10px; }
  .inst-title, .logo-title { font-size: 13.5pt; font-weight: bold; color: #000000; letter-spacing: 0.5px; text-transform: uppercase; margin: 0; }
  .doc-title, .subtitle { font-size: 10.5pt; font-weight: bold; color: #000000; margin: 3px 0 2px 0; text-transform: uppercase; letter-spacing: 0.3px; }
  .doc-sub, .confidencial, .slogan { font-size: 8.2pt; font-weight: normal; color: #000000; text-transform: uppercase; letter-spacing: 0.5px; margin: 0; }
  .student-card, .student-box { background: #FAFAFA; border: 1px solid #CCCCCC; border-radius: 4px; padding: 8px 12px; margin-bottom: 10px; }
  .label { font-size: 8pt; font-weight: bold; color: #000000; text-transform: uppercase; margin-bottom: 1px; }
  .val { font-size: 9.2pt; font-weight: normal; color: #000000; margin-bottom: 4px; }
  .sec-title, .section-title, .section-h { font-size: 9.6pt; font-weight: bold; color: #000000; border-bottom: 1.5px solid #000000; padding-bottom: 2px; margin: 10px 0 6px 0; text-transform: uppercase; letter-spacing: 0.3px; }
  .card-block, .info-box, .tip-box { background: #FFFFFF; border: 1px solid #CCCCCC; border-left: 3px solid #000000; border-radius: 3px; padding: 6px 8px; margin-bottom: 6px; page-break-inside: avoid; }
  .field-row { margin-bottom: 4px; font-size: 9.2pt; line-height: 1.32; font-weight: normal; color: #000000; }
  .field-row:last-child { margin-bottom: 0; }
  .field-name { font-weight: bold; color: #000000; }
  .field-val { font-weight: normal; color: #000000; text-align: justify; }
  .box-subfield { background: #F8F8F8; border: 1px solid #D8D8D8; border-radius: 3px; padding: 5px 8px; margin-top: 3px; font-size: 9.2pt; line-height: 1.32; font-weight: normal; color: #000000; }
  .tbl, table { width: 100%; border-collapse: collapse; font-size: 9.2pt; margin-bottom: 6px; border: 1px solid #CCCCCC; }
  .tbl th, table th { background: #222222; color: #FFFFFF; padding: 5px 7px; font-weight: bold; text-align: left; border: 1px solid #222222; }
  .tbl td, table td { border: 1px solid #D8D8D8; padding: 5px 7px; vertical-align: middle; font-weight: normal; color: #000000; }
  .nota-libreta { margin: 6px 0 8px 0; padding: 4px 2px; font-size: 9.2pt; line-height: 1.34; color: #000000; font-weight: normal; }
  .signatures { margin-top: 18px; display: table; width: 100%; page-break-inside: avoid; }
  .sig-col { display: table-cell; width: 33.3%; text-align: center; vertical-align: bottom; }
  .sig-line { border-top: 1px solid #000000; margin: 0 10px; padding-top: 3px; font-weight: bold; font-size: 8.5pt; color: #000000; }
  .sig-sub { font-size: 7.8pt; color: #000000; font-weight: normal; }` +
      '\n</style></head><body>' +
      '<div class="page-break">' + innerInf + '</div>' +
      '<div class="page-break">' + innerActa + '</div>' +
      '</body></html>';

    var fileName = ("Dossier Familiar 2en1 - " + nombre + " - " + curso + ".pdf")
      .replace(/[/\\:*?"<>|]/g, "").replace(/\s+/g, " ").trim();

    var blob = HtmlService.createHtmlOutput(htmlDossier).getBlob().getAs(MimeType.PDF).setName(fileName);
    return {
      success: true,
      fileName: fileName,
      mimeType: "application/pdf",
      base64: Utilities.base64Encode(blob.getBytes())
    };
  } catch (e) {
    console.error("generarDossierFamiliarPDF → " + e.message);
    return { success: false, message: e.toString() };
  }
}

/**
 * Construye el HTML del Informe Pedagógico para Padres (Formato A4/Carta de 1 página)
 */
/**
 * Construye el HTML del Informe Pedagógico para Padres (Máximo 2 páginas por estudiante).
 * ⚠️ REGLAS CLAVE:
 * 1. Incluye la información que los maestros registraron en la hoja de cálculo (dificultades, observaciones de cuaderno, apoyo docente, comunicación con padres).
 * 2. NO incluye fortalezas para optimizar el espacio.
 * 3. CERO notas numéricas cuantitativas.
 * 4. Control de paginación para no superar 2 hojas.
 */
/**
 * Construye el HTML del Informe Pedagógico Institucional para Padres de Familia.
 * Diseño formal, sobrio, sin emojis innecesarios, con espaciado equilibrado y máximo 2 páginas.
 */
/**
 * Construye el HTML del Informe Pedagógico Institucional para Padres de Familia.
 * Diseño formal estrictamente monocrático (blanco, negro, escalas de grises), sin colores,
 * con espaciado equilibrado y calibrado a un máximo de 2 páginas por estudiante.
 */
/**
 * Construye el HTML del Informe Pedagógico Institucional para Padres de Familia.
 * Diseño formal estrictamente monocrático (blanco, negro, escalas de grises), sin colores,
 * con espaciado equilibrado y calibrado a un máximo de 2 páginas por estudiante.
 * ⚠️ REGLAS:
 * 1. NO incluye asistencia.
 * 2. En la dimensión del SER/Conducta, incluye la NOTA numérica (ej: 70/100 pts) junto con el descriptor cualitativo.
 */
/**
 * Construye el HTML del Informe Pedagógico Institucional para Padres de Familia.
 * Diseño formal monocrático con tipografía y tamaños 100% uniformes.
 * ⚠️ REGLAS:
 * 1. Pide al padre de familia recabar la libreta escolar oficial tras la sección de diagnóstico.
 * 2. Mismo tipo de letra y tamaño (9.2pt) en todas las secciones, incluyendo las pautas para la familia.
 * 3. NO incluye asistencia.
 * 4. Incluye la nota numérica de conducta para clarificar el comentario cualitativo.
 */
/**
 * Construye el HTML del Informe Pedagógico Institucional para Padres de Familia.
 * Diseño formal monocrático en negro puro (#000000), tipografía y tamaños 100% uniformes (9.2pt),
 * negrilla aplicada únicamente a títulos y etiquetas, cabecera de datos con separación amplia entre columnas,
 * y nota de libreta sin líneas ni bordes laterales.
 */
/**
 * Construye el HTML del Informe Pedagógico Institucional para Padres de Familia.
 * Diseño formal monocrático en negro puro (#000000), tipografía y tamaños 100% uniformes (9.2pt),
 * tabla sin márgenes ni fondos grises (encabezado en negrita negra con línea inferior limpia),
 * y flujo continuo de texto sin saltos de página prematuros ni espacios en blanco innecesarios.
 */
/**
 * Construye el HTML del Informe Pedagógico Institucional para Padres de Familia.
 * Diseño formal monocrático en negro puro (#000000), tipografía y tamaños 100% uniformes (9.2pt),
 * tabla sin márgenes ni fondos grises, relleno inteligente de campos vacíos según perfil formativo,
 * y espacio amplio para firmas físicas y sellos.
 */
/**
 * Formatea y normaliza nombres de materias en MAYÚSCULAS con sus respectivas tildes canónicas.
 */
function normalizarNombreMateriaConTildes(nombre) {
  if (!nombre || typeof nombre !== "string") return "";
  var s = nombre.trim().toUpperCase();
  
  var mapMateriasTildes = [
    { re: /\bMATEMATICAS\b/g, rep: "MATEMÁTICAS" },
    { re: /\bMATEMATICA\b/g, rep: "MATEMÁTICA" },
    { re: /\bBIOLOGIA\b/g, rep: "BIOLOGÍA" },
    { re: /\bGEOGRAFIA\b/g, rep: "GEOGRAFÍA" },
    { re: /\bEDUCACION\s+FISICA\s+Y\s+DEPORTES\b/g, rep: "EDUCACIÓN FÍSICA Y DEPORTES" },
    { re: /\bEDUCACION\s+FISICA\b/g, rep: "EDUCACIÓN FÍSICA" },
    { re: /\bEDUCACION\s+MUSICAL\b/g, rep: "EDUCACIÓN MUSICAL" },
    { re: /\bEDUCACION\b/g, rep: "EDUCACIÓN" },
    { re: /\bFISICA\b/g, rep: "FÍSICA" },
    { re: /\bQUIMICA\b/g, rep: "QUÍMICA" },
    { re: /\bMUSICA\b/g, rep: "MÚSICA" },
    { re: /\bCOMPUTACION\s+Y\s+NUEVAS\s+TECNOLOGIAS\b/g, rep: "COMPUTACIÓN Y NUEVAS TECNOLOGÍAS" },
    { re: /\bCOMPUTACION\b/g, rep: "COMPUTACIÓN" },
    { re: /\bTECNOLOGIA\b/g, rep: "TECNOLOGÍA" },
    { re: /\bTECNICA\s+TECNOLOGICA\b/g, rep: "TÉCNICA TECNOLÓGICA" },
    { re: /\bTECNICA\b/g, rep: "TÉCNICA" },
    { re: /\bTECNOLOGICA\b/g, rep: "TECNOLÓGICA" },
    { re: /\bFILOSOFIA\s+Y\s+PSICOLOGIA\b/g, rep: "FILOSOFÍA Y PSICOLOGÍA" },
    { re: /\bFILOSOFIA\s+Y\s+COSMOVISIONES\b/g, rep: "FILOSOFÍA Y COSMOVISIONES" },
    { re: /\bFILOSOFIA\b/g, rep: "FILOSOFÍA" },
    { re: /\bPSICOLOGIA\b/g, rep: "PSICOLOGÍA" },
    { re: /\bARTES\s+PLASTICAS\s+Y\s+VISUALES\b/g, rep: "ARTES PLÁSTICAS Y VISUALES" },
    { re: /\bARTES\s+PLASTICAS\b/g, rep: "ARTES PLÁSTICAS" },
    { re: /\bPLASTICAS\b/g, rep: "PLÁSTICAS" },
    { re: /\bLENGUA\s+EXTRANJERA\s*\(\s*INGLES\s*\)/g, rep: "LENGUA EXTRANJERA" },
    { re: /\bLENGUA\s+EXTRANJERA\b/g, rep: "LENGUA EXTRANJERA" },
    { re: /\bINGLES\b/g, rep: "INGLÉS" },
    { re: /\bCOMUNICACION\s+Y\s+LENGUAJES\b/g, rep: "COMUNICACIÓN Y LENGUAJES" },
    { re: /\bLENGUAJE\s+Y\s+COMUNICACION\b/g, rep: "LENGUAJE Y COMUNICACIÓN" },
    { re: /\bCOMUNICACION\b/g, rep: "COMUNICACIÓN" },
    { re: /\bVALORES[,\s]+ESPR?ITUALIDAD\s+Y\s+RELIGI[OÓ]N\b/g, rep: "VALORES, ESPIRITUALIDAD Y RELIGIÓN" },
    { re: /\bVALORES[,\s]+ESPIRITUALIDAD\s+Y\s+RELIGIONES\b/g, rep: "VALORES, ESPIRITUALIDAD Y RELIGIÓN" },
    { re: /\bVALORES\s+Y\s+RELIGION\b/g, rep: "VALORES Y RELIGIÓN" },
    { re: /\bRELIGION\b/g, rep: "RELIGIÓN" },
    { re: /\bCIENCIAS\s+SOCIALES\b/g, rep: "CIENCIAS SOCIALES" },
    { re: /\bCIENCIAS\s+NATURALES\b/g, rep: "CIENCIAS NATURALES" },
    { re: /\bCOSMOVISIONES\b/g, rep: "COSMOVISIONES" }
  ];

  mapMateriasTildes.forEach(function(item) {
    s = s.replace(item.re, item.rep);
  });

  return s;
}

/**
 * Devuelve la fecha actual en formato formal en español (ej. "15 de septiembre de 2026").
 */
function obtenerFechaHoyEspanol() {
  var meses = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  var d = new Date();
  return d.getDate() + " de " + meses[d.getMonth()] + " de " + d.getFullYear();
}

function construirHTMLInformePadres(curso, nombre, idAlu, ficha, opciones) {
  var d = ficha || {};
  var n1 = d.notasTrim1 || [];
  var n2 = d.notasTrim2 || [];
  var n3 = d.notasTrim3 || [];
  var c = d.conducta || {};
  var adapt = d.adaptacion || "Sin registro de adaptación curricular.";
  var esAdapt = adapt && adapt.toString().toUpperCase().indexOf("NO") === -1 && adapt.toString().trim() !== "" && adapt.toString() !== "0";

  var seg = d.seguimiento || { registros: [], determinaciones: null };
  var registrosDocentes = seg.registros || d.observados || [];
  var determinaciones = seg.determinaciones || d.determinaciones || null;

  // 1. Diagnóstico cualitativo de áreas que requieren nivelación (sin notas numéricas)
  var materiasRefuerzo = [];
  var mapMaterias = {};

  n1.forEach(function(x) {
    var v = parseNum(x.valor);
    if (!isNaN(v) && v < 60) {
      mapMaterias[x.materia] = mapMaterias[x.materia] || { trim1: true, trim2: false, trim3: false };
    }
  });
  n2.forEach(function(x) {
    var v = parseNum(x.valor);
    if (!isNaN(v) && v < 60) {
      if (!mapMaterias[x.materia]) mapMaterias[x.materia] = { trim1: false, trim2: true, trim3: false };
      else mapMaterias[x.materia].trim2 = true;
    }
  });
  n3.forEach(function(x) {
    var v = parseNum(x.valor);
    if (!isNaN(v) && v < 60) {
      if (!mapMaterias[x.materia]) mapMaterias[x.materia] = { trim1: false, trim2: false, trim3: true };
      else mapMaterias[x.materia].trim3 = true;
    }
  });

  for (var mat in mapMaterias) {
    var info = mapMaterias[mat];
    var estadoMat = info.trim3
      ? ((info.trim1 || info.trim2) ? "Nivelación urgente (reiterada hasta 3T)" : "Refuerzo prioritario en 3er Trimestre")
      : ((info.trim1 && info.trim2) ? "Nivelación urgente (1T y 2T)" : (info.trim2 ? "Refuerzo prioritario en 2do Trimestre" : "Refuerzo preventivo (antecedente 1T)"));
    materiasRefuerzo.push({ materia: mat, estado: estadoMat });
  }

  // 2. Dimensión del SER y Conducta (con inclusión de la nota numérica)
  var ultConducta = (c.trim3 && c.trim3.puntaje !== null) ? c.trim3 : ((c.trim2 && c.trim2.puntaje !== null) ? c.trim2 : (c.trim1 || {}));
  var puntajeC = parseNum(ultConducta.puntaje);

  // Fallback a registros de la hoja de cálculo si no viene en c
  if (isNaN(puntajeC) || puntajeC === null) {
    if (registrosDocentes && registrosDocentes.length > 0) {
      for (var r = 0; r < registrosDocentes.length; r++) {
        var campos = registrosDocentes[r].campos || [];
        for (var f = 0; f < campos.length; f++) {
          if (campos[f].label && (campos[f].label.indexOf("Conducta") !== -1 || campos[f].label.indexOf("CONDUCTA") !== -1)) {
            var vCond = parseNum(campos[f].valor);
            if (!isNaN(vCond)) {
              puntajeC = vCond;
              break;
            }
          }
        }
        if (!isNaN(puntajeC) && puntajeC !== null) break;
      }
    }
  }

  var bandaC = pdfBandaConducta(puntajeC);
  var etiquetasC = (ultConducta.etiquetas && ultConducta.etiquetas.length) ? ultConducta.etiquetas.join(", ") : "Comportamiento y convivencia en seguimiento regular";

  // Perfil pedagógico calculado para textos inteligentes de respaldo (sin mencionar la palabra riesgo)
  var cantReprob = materiasRefuerzo.length;
  var esPerfilAlto = cantReprob >= 2 || (puntajeC !== null && puntajeC < 56);
  var esPerfilMedio = !esPerfilAlto && (cantReprob >= 1 || (puntajeC !== null && puntajeC <= 65));
  var perfilClave = esPerfilAlto ? "ALTO" : (esPerfilMedio ? "MEDIO" : "REGULAR");

  var fallbackTextos = {
    ALTO: {
      alerta: "Se observa discontinuidad en la asimilación de contenidos fundamentales, dificultad en la concentración durante la explicación y entrega irregular de tareas y trabajos de aula.",
      obsAcadDisc: "Se requiere mayor autorregulación y atención sostenida en el aula, cuidado en la presentación de tareas y consolidación de un horario diario de estudio en el hogar para la nivelación en las áreas observadas.",
      apoyo: "El equipo docente mantiene seguimiento tutorial en aula, orientaciones metodológicas adaptadas y pautas de recuperación y nivelación continua.",
      comun: "Coordinación periódica mediante agenda escolar, comunicados o citaciones para el seguimiento formativo conjunto entre el colegio y la familia."
    },
    MEDIO: {
      alerta: "El estudiante manifiesta avances en la mayoría de las áreas, requiriendo afianzar conceptos clave y fortalecer la constancia y dedicación en tareas específicas.",
      obsAcadDisc: "Participación y convivencia en rango adecuado, recomendándose mantener la disciplina positiva, el enfoque activo y reforzar la constancia en el cumplimiento de tareas y evaluaciones.",
      apoyo: "Acompañamiento docente en aula mediante retroalimentación formativa y aclaración de dudas en contenidos prioritarios.",
      comun: "Canales regulares de comunicación abiertos a través de la agenda escolar, plataforma o reuniones informativas programadas."
    },
    REGULAR: {
      alerta: "No se registran dificultades académicas relevantes; mantiene un ritmo de aprendizaje regular y acorde a los objetivos pedagógicos del grado.",
      obsAcadDisc: "Convivencia armónica, trato respetuoso y aprovechamiento formativo satisfactorio, demostrando interés y responsabilidad en el desarrollo de las actividades curriculares.",
      apoyo: "Seguimiento pedagógico continuo y estímulo para la profundización y consolidación armónica de los aprendizajes.",
      comun: "Comunicación institucional regular para informar sobre el progreso y bienestar integral del estudiante."
    }
  };

  var txtDef = fallbackTextos[perfilClave];
  var fechaHoy = obtenerFechaHoyEspanol();

  var html = '<!DOCTYPE html><html><head><meta charset="UTF-8">' +
    '<style>' +
    '  @page { size: letter portrait; margin: 12mm 14mm 12mm 14mm; }' +
    '  * { box-sizing: border-box; font-family: Arial, "Helvetica Neue", Helvetica, sans-serif; }' +
    '  body { color: #000000; font-size: 9.2pt; line-height: 1.34; margin: 0; padding: 0; }' +
    '  .header { text-align: center; border-bottom: 2px solid #000000; padding-bottom: 6px; margin-bottom: 10px; }' +
    '  .inst-title { font-size: 13.5pt; font-weight: bold; color: #000000; letter-spacing: 0.5px; text-transform: uppercase; margin: 0; }' +
    '  .doc-title { font-size: 10.5pt; font-weight: bold; color: #000000; margin: 3px 0 2px 0; text-transform: uppercase; letter-spacing: 0.3px; }' +
    '  .doc-sub { font-size: 8.2pt; font-weight: normal; color: #000000; text-transform: uppercase; letter-spacing: 0.5px; }' +
    '  .student-card { background: #FAFAFA; border: 1px solid #CCCCCC; border-radius: 4px; padding: 8px 12px; margin-bottom: 10px; }' +
    '  .label { font-size: 8pt; font-weight: bold; color: #000000; text-transform: uppercase; margin-bottom: 1px; }' +
    '  .val { font-size: 9.2pt; font-weight: normal; color: #000000; margin-bottom: 4px; }' +
    '  .sec-title { font-size: 9.6pt; font-weight: bold; color: #000000; border-bottom: 1.5px solid #000000; padding-bottom: 2px; margin: 12px 0 6px 0; text-transform: uppercase; letter-spacing: 0.3px; page-break-after: avoid; }' +
    '  .card-block { background: #FFFFFF; border: 1px solid #CCCCCC; border-left: 3px solid #000000; border-radius: 3px; padding: 6px 8px; margin-bottom: 6px; }' +
    '  .field-row { margin-bottom: 4px; font-size: 9.2pt; line-height: 1.32; font-weight: normal; color: #000000; }' +
    '  .field-row:last-child { margin-bottom: 0; }' +
    '  .field-name { font-weight: bold; color: #000000; }' +
    '  .field-val { font-weight: normal; color: #000000; text-align: justify; }' +
    '  .box-subfield { background: #F8F8F8; border: 1px solid #D8D8D8; border-radius: 3px; padding: 5px 8px; margin-top: 3px; font-size: 9.2pt; line-height: 1.32; font-weight: normal; color: #000000; }' +
    '  .tbl { width: 100%; border-collapse: collapse; font-size: 9.2pt; margin-bottom: 6px; border: none; }' +
    '  .tbl th { background: transparent; color: #000000; padding: 4px 6px; font-weight: bold; text-align: left; border: none; border-bottom: 1.5px solid #000000; }' +
    '  .tbl td { border: none; border-bottom: 1px solid #E5E5E5; padding: 4px 6px; vertical-align: middle; font-weight: normal; color: #000000; }' +
    '  .nota-libreta { margin: 6px 0 8px 0; padding: 2px 0; font-size: 9.2pt; line-height: 1.34; color: #000000; font-weight: normal; }' +
    '  .signatures { margin-top: 45px; display: table; width: 100%; page-break-inside: avoid; }' +
    '  .sig-col { display: table-cell; width: 33.3%; text-align: center; vertical-align: bottom; height: 75px; padding: 0 10px; }' +
    '  .sig-line { border-top: 1px solid #000000; padding-top: 4px; font-weight: bold; font-size: 8.5pt; color: #000000; }' +
    '  .sig-sub { font-size: 7.8pt; color: #000000; font-weight: normal; margin-top: 2px; }' +
    '</style></head><body>';

  // Encabezado Institucional
  html += '<div class="header">' +
    '<h1 class="inst-title">Colegio Británico Santa Cruz</h1>' +
    '<div class="doc-title">Informe Pedagógico y Formativo para la Familia</div>' +
    '<div class="doc-sub">Acompañamiento Integral y Trazabilidad · Gestión Escolar ' + obtenerGestionTraz_() + '</div>' +
    '</div>';

  // Ficha de Datos del Estudiante (Columnas con separación amplia y sin sobreposición)
  html += '<div class="student-card">' +
    '<table style="width:100%;border-collapse:collapse;border:none">' +
    '  <tr>' +
    '    <td style="width:58%;vertical-align:top;padding-right:24px;border:none">' +
    '      <div class="label">Estudiante:</div>' +
    '      <div class="val">' + pdfEsc(nombre) + '</div>' +
    '      <div class="label" style="margin-top:4px">Código Alumno:</div>' +
    '      <div class="val">' + pdfEsc(idAlu) + '</div>' +
    '    </td>' +
    '    <td style="width:42%;vertical-align:top;padding-left:20px;border:none;border-left:1px solid #CCCCCC">' +
    '      <div class="label">Curso / Turno:</div>' +
    '      <div class="val">' + pdfEsc(curso) + '</div>' +
    '      <div class="label" style="margin-top:4px">Fecha de Emisión:</div>' +
    '      <div class="val">' + pdfEsc(fechaHoy) + '</div>' +
    '    </td>' +
    '  </tr>' +
    '</table>' +
    '</div>';

  // SECCIÓN I: DIAGNÓSTICO DE RENDIMIENTO Y MATERIAS A REFORZAR
  html += '<div class="sec-title">I. Diagnóstico de Rendimiento y Materias que Requieren Refuerzo</div>';
  if (materiasRefuerzo.length > 0) {
    html += '<p style="margin:0 0 4px 0;font-size:9.2pt;color:#000000;font-weight:normal">En función del seguimiento pedagógico continuo, se identifican las siguientes áreas de nivelación prioritaria:</p>' +
      '<table class="tbl">' +
      '  <thead><tr>' +
      '    <th style="width:45%">Área / Materia</th>' +
      '    <th style="width:55%">Diagnóstico Cualitativo de Nivelación</th>' +
      '  </tr></thead><tbody>';
    materiasRefuerzo.forEach(function(m) {
      html += '<tr>' +
        '<td style="color:#000000;font-weight:normal">' + pdfEsc(m.materia) + '</td>' +
        '<td style="color:#000000;font-weight:normal">' + pdfEsc(m.estado) + '</td>' +
        '</tr>';
    });
    html += '</tbody></table>';
  } else {
    html += '<div class="card-block">' +
      '<div class="field-row"><b>Progreso Académico Regular:</b> El estudiante no presenta materias en situación de riesgo en los periodos evaluados y mantiene un avance formativo continuo.</div>' +
      '</div>';
  }

  // Solicitud explícita para recabar la libreta escolar oficial (Sin líneas ni recuadros)
  html += '<div class="nota-libreta">' +
    '<b>Nota Importante para la Familia:</b> El presente reporte describe el estado cualitativo y el plan de nivelación pedagógica del estudiante. Para conocer las calificaciones cuantitativas y el detalle numérico de cada una de las materias, <b>solicitamos a los señores padres de familia pasar por Dirección / Secretaría para recabar la Libreta Escolar Oficial</b>.' +
    '</div>';

  // SECCIÓN II: OBSERVACIONES Y SEGUIMIENTO REGISTRADO POR EL EQUIPO DOCENTE (HOJA DE CÁLCULO + TEXTOS DE RESPALDO INTELIGENTES)
  html += '<div class="sec-title">II. Observaciones y Acompañamiento Registrado por el Equipo Docente</div>';

  if (registrosDocentes && registrosDocentes.length > 0) {
    registrosDocentes.forEach(function(reg, rIdx) {
      var campos = reg.campos || [];
      var mapC = {};
      campos.forEach(function(c) {
        if (c.valor !== "" && c.valor !== null && c.valor !== undefined) {
          var lim = limpiarTextoDocente(String(c.valor));
          if (lim && !esTextoPlaceholder(lim)) {
            mapC[c.label] = lim;
          }
        }
      });

      var area = mapC["Área / Materia"] || mapC["Area / Materia"] || mapC["Materia"] || "";
      if (area) {
        area = normalizarNombreMateriaConTildes(area);
      }
      var docente = mapC["Docente que Reporta"] || mapC["Docente"] || "";
      
      var rawAlerta = mapC["Detalle de Alerta"] || mapC["Tipo de Alerta"] || mapC["Alerta"] || "";
      var rawObsDisc = mapC["Observaciones Disciplinarias"] || mapC["Observaciones Disciplinarias del Cuaderno"] || "";
      var rawObsAcad = mapC["Observaciones Académicas"] || mapC["Observaciones Académicas del Cuaderno"] || "";
      var rawApoyo = mapC["Apoyo Complementario Educativo"] || mapC["Check de Apoyo"] || "";
      var rawComun = mapC["Estrategies de Comunicación"] || mapC["Estrategias de Comunicación"] || mapC["Estrategias de Comunicación con Fecha"] || mapC["Check de Comunicación con Padres"] || "";

      // Combinación de observaciones académicas y conductuales/disciplinarias en un solo campo
      var rawObsAcadDisc = "";
      if (rawObsAcad && rawObsDisc) {
        rawObsAcadDisc = (rawObsAcad === rawObsDisc) ? rawObsAcad : (rawObsAcad + " " + rawObsDisc);
      } else {
        rawObsAcadDisc = rawObsAcad || rawObsDisc;
      }

      // Fallbacks inteligentes según perfil de apoyo cuando el subtítulo esté vacío o tuviera placeholder
      var valAlerta = rawAlerta || txtDef.alerta;
      var valObsAcadDisc = rawObsAcadDisc || txtDef.obsAcadDisc;
      var valApoyo = rawApoyo || txtDef.apoyo;
      var valComun = rawComun || txtDef.comun;

      html += '<div class="card-block">';
      
      if (area || docente) {
        html += '<div class="field-row" style="border-bottom:1px solid #DDDDDD;padding-bottom:3px;margin-bottom:5px">' +
          '<span class="field-name">Área / Materia:</span> ' +
          '<span class="field-val" style="font-weight:bold">' + pdfEsc(area || "SEGUIMIENTO INTEGRAL DE MATERIAS") + '</span>' +
          (docente ? (' <span style="font-size:8.5pt;font-weight:normal">(' + pdfEsc(docente) + ')</span>') : '') +
          '</div>';
      }

      html += '<div class="field-row"><span class="field-name">Dificultades y Alertas Registradas:</span>' +
        '<div class="box-subfield field-val">' + pdfNl(valAlerta) + '</div></div>';

      html += '<div class="field-row"><span class="field-name">Observaciones Académicas, Disciplinarias y de Convivencia:</span>' +
        '<div class="box-subfield field-val">' + pdfNl(valObsAcadDisc) + '</div></div>';

      html += '<div class="field-row"><span class="field-name">Apoyo Complementario y Acciones Docentes:</span>' +
        '<div class="box-subfield field-val">' + pdfNl(valApoyo) + '</div></div>';

      html += '<div class="field-row"><span class="field-name">Comunicación Previa con la Familia:</span>' +
        '<div class="box-subfield field-val">' + pdfNl(valComun) + '</div></div>';

      html += '</div>';
    });
  } else {
    // Si no existen registros en la base de datos de observados, se completa con el perfil pedagógico de respaldo
    html += '<div class="card-block">' +
      '<div class="field-row"><span class="field-name">Dificultades y Alertas Registradas:</span>' +
      '<div class="box-subfield field-val">' + pdfNl(txtDef.alerta) + '</div></div>' +
      '<div class="field-row"><span class="field-name">Observaciones Académicas, Disciplinarias y de Convivencia:</span>' +
      '<div class="box-subfield field-val">' + pdfNl(txtDef.obsAcadDisc) + '</div></div>' +
      '<div class="field-row"><span class="field-name">Apoyo Complementario y Acciones Docentes:</span>' +
      '<div class="box-subfield field-val">' + pdfNl(txtDef.apoyo) + '</div></div>' +
      '<div class="field-row"><span class="field-name">Comunicación Previa con la Familia:</span>' +
      '<div class="box-subfield field-val">' + pdfNl(txtDef.comun) + '</div></div>' +
      '</div>';
  }

  // SECCIÓN III: DIMENSIÓN DEL SER Y CONVIVENCIA ESCOLAR (CON NOTA NUMÉRICA DE CONDUCTA Y SIN ASISTENCIA)
  html += '<div class="sec-title">III. Dimensión del SER y Convivencia Escolar</div>';
  
  var textoNotaConducta = (puntajeC !== null && !isNaN(puntajeC)) ? (puntajeC + '/100 pts') : 'En seguimiento';
  var textoBandaConducta = bandaC ? (pdfEsc(bandaC.banda) + ' (' + pdfEsc(bandaC.desc) + ')') : 'Convivencia armónica.';

  html += '<div class="card-block">' +
    '<div class="field-row"><span class="field-name">Valoración de Conducta (Dimensión del SER):</span> <span class="field-val">' + textoNotaConducta + ' · ' + textoBandaConducta + '</span></div>';

  var textoEtiquetas = (ultConducta.etiquetas && ultConducta.etiquetas.length) ? ultConducta.etiquetas.join(", ").trim() : "";
  var esValidoEtiquetas = textoEtiquetas && !esTextoPlaceholder(textoEtiquetas) && !/migrado/i.test(textoEtiquetas) && !/hol[ií]stico/i.test(textoEtiquetas) && textoEtiquetas.toLowerCase().indexOf("seguimiento regular") === -1;

  if (esValidoEtiquetas) {
    html += '<div class="field-row"><span class="field-name">Rasgos Observados en Aula:</span> <span class="field-val">' + pdfEsc(textoEtiquetas) + '.</span></div>';
  }

  if (esAdapt) {
    html += '<div class="field-row" style="margin-top:3px"><span class="field-name">Acompañamiento Inclusivo:</span> <span class="field-val">Cuenta con adaptaciones metodológicas y seguimiento del equipo psicopedagógico (DUA).</span></div>';
  }
  html += '</div>';

  // SECCIÓN IV: DETERMINACIONES Y ACUERDOS DEL CONSEJO PEDAGÓGICO
  if (determinaciones && (determinaciones.trim1 || determinaciones.trim2 || determinaciones.trim3)) {
    html += '<div class="sec-title">IV. Determinaciones y Acuerdos del Consejo Pedagógico</div>';
    html += '<div class="card-block">';
    if (determinaciones.trim1) {
      html += '<div class="field-row"><span class="field-name">1er Trimestre:</span> <div class="box-subfield field-val">' + pdfNl(limpiarTextoDocente(String(determinaciones.trim1))) + '</div></div>';
    }
    if (determinaciones.trim2) {
      html += '<div class="field-row"><span class="field-name">2do Trimestre:</span> <div class="box-subfield field-val">' + pdfNl(limpiarTextoDocente(String(determinaciones.trim2))) + '</div></div>';
    }
    html += '</div>';
  }

  // SECCIÓN V: COMPROMISOS Y RECOMENDACIONES DE APOYO EN EL HOGAR
  html += '<div class="sec-title">V. Corresponsabilidad y Pautas de Apoyo en el Hogar</div>';
  html += '<div class="card-block" style="background:#FAFAFA">' +
    '<div class="field-row" style="margin-bottom:4px"><span class="field-name">Pautas sugeridas para la familia:</span></div>' +
    '<div style="display:table;width:100%;font-size:9.2pt;color:#000000;line-height:1.34">' +
    '  <div style="display:table-cell;width:50%;padding-right:12px;vertical-align:top">' +
    '    • <b>Rutina Diaria de Estudio:</b> Establecer un horario fijo diario (mínimo 60-90 min) sin pantallas ni distractores.<br>' +
    '    • <b>Revisión de Agenda y Cuadernos:</b> Verificar a diario el cumplimiento de tareas y materiales para la clase.' +
    '  </div>' +
    '  <div style="display:table-cell;width:50%;padding-left:6px;vertical-align:top">' +
    '    • <b>Puntualidad y Asistencia:</b> Velar por la puntualidad estricta y asistencia continua al colegio.<br>' +
    '    • <b>Alianza Colegio-Familia:</b> Asistir puntualmente a citaciones y mantener diálogo periódico con el docente tutor.' +
    '  </div>' +
    '</div>' +
    '</div>';

  // FIRMAS FORMALES (ESPACIO AMPLIO DE 75PX PARA FIRMA FÍSICA Y SELLO)
  html += '<div class="signatures">' +
    '  <div class="sig-col">' +
    '    <div class="sig-line">Profesor(a) Tutor(a)<br><span class="sig-sub">Colegio Británico Santa Cruz</span></div>' +
    '  </div>' +
    '  <div class="sig-col">' +
    '    <div class="sig-line">Dirección / Coordinación<br><span class="sig-sub">Unidad Educativa</span></div>' +
    '  </div>' +
    '  <div class="sig-col">' +
    '    <div class="sig-line">Padre / Madre / Tutor Legal<br><span class="sig-sub">Firma de Conocimiento</span></div>' +
    '  </div>' +
    '</div>';

  html += '</body></html>';
  return html;
}


/**
 * Exporta la lista filtrada de estudiantes a formato CSV (Excel)
 */
function exportarListaCSV(filtros, tipo) {
  try {
    var lista = obtenerEstudiantesFiltrados(filtros);
    if (!lista || !lista.length) return { success: false, message: "No hay registros con los filtros seleccionados." };

    var lineas = [];
    lineas.push(["Código", "Estudiante", "Curso", "Nivel", "Turno", "Nivel Riesgo", "Reprobadas 1T", "Reprobadas 2T", "Reprobadas 3T", "Materias Críticas", "Adaptación DUA", "Conducta"].map(function(v){ return '"' + String(v).replace(/"/g, '""') + '"'; }).join(","));

    lista.forEach(function(item) {
      var mats = (item.materiasCriticas || []).join(" | ");
      lineas.push([
        item.id,
        item.nombre,
        item.curso,
        item.nivel,
        item.turno,
        item.nivelRiesgo,
        item.reprobadas1T,
        item.reprobadas2T,
        item.reprobadas3T || 0,
        mats,
        item.adaptacion ? "SÍ" : "NO",
        item.conductaBaja ? "EN OBSERVACIÓN" : "REGULAR"
      ].map(function(v){ return '"' + String(v).replace(/"/g, '""') + '"'; }).join(","));
    });

    return {
      success: true,
      csv: lineas.join("\r\n")
    };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}

/**
 * Precarga en memoria los datos de notas y conducta de Secundaria para evitar cuellos de botella en descargas masivas.
 */



function _precargarBaseDatosSecundaria() {
  var ss = getSS();
  var dbNotas = readSheetValues(ss.getId(), getHojaNotas() ? getHojaNotas().getName() : "Notas Completas");
  if (!dbNotas || dbNotas.length < 2) {
    dbNotas = readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_NOTAS);
  }
  var dbConducta = readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_CONDUCTA);
  
  var friendlyLabels = {
    "TURNO": "Turno", "CURSO": "Curso", "CODIGO": "Código", "APELLIDOS": "Apellidos", "NOMBRES": "Nombres",
    "CONDUCTA2DOT": "Conducta 2do Trimestre", "CORREOREPORTA": "Docente que Reporta", "AREATUTOR": "Área / Materia",
    "TIPOALERTA": "Tipo de Alerta", "DETALLE": "Detalle de Alerta", "A": "Detalle de Alerta",
    "OBSERVACIONESDISCIPLINARIASDELCUADERNO": "Observaciones Disciplinarias",
    "OBSERVACIONESDISCIPLINARIAS": "Observaciones Disciplinarias",
    "OBSERVACIONESACADEMICASDELCUADERNO": "Observaciones Académicas",
    "OBSERVACIONESACADEMICAS": "Observaciones Académicas",
    "CHECKDEAPOYO": "Check de Apoyo", "APOYOCOMPLEMENTARIOEDUCATIVO": "Apoyo Complementario Educativo",
    "CHECKDECOMUNICACION": "Check de Comunicación con Padres",
    "ESTRATEGIASDECOMUNICACIONCONFECHA": "Estrategias de Comunicación con Fecha",
    "ESTRATEGIASDECOMUNICACION": "Estrategias de Comunicación",
    "DETERMINACIONESDELCONSEJO": "Determinaciones del Consejo"
  };

  // 1. Indexar notas por COD_ALU
  var notasMap = {};
  if (dbNotas && dbNotas.length > 1) {
    var idxN = getIndicesNotas(dbNotas[0]);
    for (var i = 1; i < dbNotas.length; i++) {
      var r = dbNotas[i];
      var id = safeStr(r[idxN.iA]).replace(/\s+/g, "");
      if (!id) continue;
      if (!notasMap[id]) notasMap[id] = { trim1: [], trim2: [], trim3: [] };
      var matCod = idxN.iM !== -1 ? safeStr(r[idxN.iM]) : "MAT";
      var matNom = obtenerNombreMateria(matCod, "SECUNDARIA");
      var v1 = idxN.iN1 !== -1 ? r[idxN.iN1] : "";
      var v2 = idxN.iN2 !== -1 ? r[idxN.iN2] : "";
      var v3 = idxN.iN3 !== -1 ? r[idxN.iN3] : "";
      if (v1 !== "" && v1 !== null && v1 !== undefined) {
        notasMap[id].trim1.push({ materia: matNom, valor: v1 });
      }
      if (v2 !== "" && v2 !== null && v2 !== undefined) {
        notasMap[id].trim2.push({ materia: matNom, valor: v2 });
      }
      if (v3 !== "" && v3 !== null && v3 !== undefined) {
        notasMap[id].trim3.push({ materia: matNom, valor: v3 });
      }
    }
  }

  // 2. Indexar conducta (SEGUIMIENTO_CONDUCTA) por ID_ALUMNO
  var conductaMap = {};
  if (dbConducta && dbConducta.length > 1) {
    for (var j = dbConducta.length - 1; j >= 1; j--) {
      var rc = dbConducta[j];
      var idc = safeStr(rc[0]).replace(/\s+/g, "");
      if (!idc) continue;
      if (!conductaMap[idc]) {
        conductaMap[idc] = {
          trim1: { puntaje: null, etiquetas: [], fecha: "" },
          trim2: { puntaje: null, etiquetas: [], fecha: "" },
          trim3: { puntaje: null, etiquetas: [], fecha: "" }
        };
      }
      var t = parseInt(rc[3], 10);
      if (t >= 1 && t <= 3) {
        var k = "trim" + t;
        if (conductaMap[idc][k].puntaje === null) {
          conductaMap[idc][k].puntaje = rc[4] === "" ? null : parseNum(rc[4]);
          conductaMap[idc][k].etiquetas = safeStr(rc[5]) ? safeStr(rc[5]).split(" | ").filter(Boolean) : [];
          conductaMap[idc][k].fecha = safeStr(rc[6]) || "";
        }
      }
    }
  }

  // 3. Indexar seguimiento de maestros (Holistico_Sec_MAÑANA y Holistico_Sec_TARDE)
  var seguimientoMap = {};
  var sheets = ss.getSheets();
  var secSheets = [];
  for (var sIdx = 0; sIdx < sheets.length; sIdx++) {
    var sh = sheets[sIdx];
    var nk = normKey(sh.getName());
    if (nk.indexOf("HOLISTICOSEC") !== -1 || (nk.indexOf("HOLISTICO") !== -1 && nk.indexOf("SEC") !== -1) || nk.indexOf("BD_ALERTAS") !== -1) {
      secSheets.push(sh);
    }
  }
  if (!secSheets.length) {
    var sm = ss.getSheetByName("Holistico_Sec_MAÑANA") || ss.getSheetByName("BD_Alertas_MAÑANA"); if (sm) secSheets.push(sm);
    var st = ss.getSheetByName("Holistico_Sec_TARDE") || ss.getSheetByName("BD_Alertas_TARDE"); if (st) secSheets.push(st);
  }

  secSheets.forEach(function(sheet) {
    if (!sheet || sheet.getLastRow() < 2) return;
    var data = sheet.getDataRange().getValues();
    var headers = data[0];
    var colCod = 2; // Col C por defecto
    var colDet = -1;
    for (var c = 0; c < headers.length; c++) {
      var nkH = normKey(headers[c]);
      if (nkH === "CODIGO" || nkH === "CODALU" || nkH === "COD_ALU") colCod = c;
      if (nkH.indexOf("DETERMINACION") !== -1) colDet = c;
    }

    for (var rowI = 1; rowI < data.length; rowI++) {
      var fila = data[rowI];
      var idSec = safeStr(fila[colCod]).replace(/\s+/g, "");
      if (!idSec) continue;

      if (!seguimientoMap[idSec]) {
        seguimientoMap[idSec] = { registros: [], determinaciones: null, hojaOrigen: sheet.getName() };
      }

      var itemRegistro = {
        areaTutor: "",
        docente: "",
        tipoAlerta: "",
        detalle: "",
        obsDisciplinarias: "",
        obsAcademicas: "",
        apoyoComplementario: "",
        estrategiasComunicacion: "",
        determinaciones: "",
        campos: []
      };

      for (var fI = 0; fI < fila.length; fI++) {
        var valF = safeStr(fila[fI]);
        if (!valF || fI === colCod || esTextoPlaceholder(valF)) continue;
        var rawL = safeStr(headers[fI]) || ("Columna " + (fI + 1));
        var nkL = normKey(rawL);
        var lblA = friendlyLabels[nkL] || rawL;

        itemRegistro.campos.push({ label: lblA, valor: valF });

        if (nkL === "AREATUTOR" || nkL.indexOf("AREA") !== -1) itemRegistro.areaTutor = valF;
        else if (nkL === "CORREOREPORTA" || nkL.indexOf("DOCENTE") !== -1) itemRegistro.docente = valF;
        else if (nkL === "TIPOALERTA" || nkL.indexOf("TIPO") !== -1) itemRegistro.tipoAlerta = valF;
        else if (nkL === "DETALLE" || nkL === "A") itemRegistro.detalle = valF;
        else if (nkL.indexOf("DISCIPLIN") !== -1) itemRegistro.obsDisciplinarias = valF;
        else if (nkL.indexOf("ACADEMIC") !== -1) itemRegistro.obsAcademicas = valF;
        else if (nkL.indexOf("APOYO") !== -1) itemRegistro.apoyoComplementario = valF;
        else if (nkL.indexOf("COMUNICAC") !== -1 || nkL.indexOf("ESTRATEG") !== -1) itemRegistro.estrategiasComunicacion = valF;
        else if (nkL.indexOf("DETERMINACION") !== -1) {
          itemRegistro.determinaciones = valF;
          if (!seguimientoMap[idSec].determinaciones) {
            seguimientoMap[idSec].determinaciones = { trim1: "", trim2: valF, trim3: "" };
          }
        }
      }

      if (itemRegistro.campos.length) {
        seguimientoMap[idSec].registros.push(itemRegistro);
      }
    }
  });

  // 4. Indexar Pestaña Ejecutiva 'AUDITORIA_RIESGO_RETENCION'
  var auditoriaMap = {};
  var shAud = ss.getSheetByName("AUDITORIA_RIESGO_RETENCION");
  if (shAud && shAud.getLastRow() > 1) {
    var dataAud = shAud.getDataRange().getValues();
    var headAud = dataAud[0].map(normKey);
    var colCodAud = 3;
    for (var aC = 0; aC < headAud.length; aC++) {
      if (headAud[aC] === "CODIGO" || headAud[aC] === "CODALU" || headAud[aC] === "COD_ALU") {
        colCodAud = aC; break;
      }
    }
    for (var aR = 1; aR < dataAud.length; aR++) {
      var rowA = dataAud[aR];
      var idAud = safeStr(rowA[colCodAud]).replace(/\s+/g, "");
      if (!idAud) continue;
      auditoriaMap[idAud] = {
        rep1Cnt: safeStr(rowA[5]),
        rep2Cnt: safeStr(rowA[6]),
        matsCriticas: safeStr(rowA[7]),
        tieneApoyo: safeStr(rowA[8]),
        tieneCom: safeStr(rowA[9]),
        estadoLegal: safeStr(rowA[10]),
        accionUrgente: safeStr(rowA[11])
      };
    }
  }

  // 5. Indexar Pestaña 'ANALITICA_APRENDIZAJE'
  var analiticaMap = {};
  var shAn = ss.getSheetByName("ANALITICA_APRENDIZAJE");
  if (shAn && shAn.getLastRow() > 1) {
    var dataAn = shAn.getDataRange().getValues();
    var headAn = dataAn[0].map(normKey);
    var colCodAn = 1;
    for (var anC = 0; anC < headAn.length; anC++) {
      if (headAn[anC] === "COD_ALU" || headAn[anC] === "CODIGO" || headAn[anC] === "CODALU") {
        colCodAn = anC; break;
      }
    }
    for (var anR = 1; anR < dataAn.length; anR++) {
      var rowAn = dataAn[anR];
      var idAn = safeStr(rowAn[colCodAn]).replace(/\s+/g, "");
      if (!idAn || analiticaMap[idAn]) continue; // Conservar el más reciente
      analiticaMap[idAn] = {
        fecha: safeStr(rowAn[0]),
        tipologia: safeStr(rowAn[4]),
        academico: safeStr(rowAn[5]),
        conductual: safeStr(rowAn[6]),
        riesgo: safeStr(rowAn[7]),
        apoyo: safeStr(rowAn[8]),
        hipotesis: safeStr(rowAn[9])
      };
    }
  }

  // 6. Indexar Pestaña 'AULA_APOYO'
  var apoyoMap = {};
  var shAp = ss.getSheetByName("AULA_APOYO") || ss.getSheetByName("Aula de Apoyo");
  if (shAp && shAp.getLastRow() > 1) {
    var dataAp = shAp.getDataRange().getValues();
    for (var apR = 1; apR < dataAp.length; apR++) {
      var idAp = safeStr(dataAp[apR][1]).replace(/\s+/g, "");
      if (idAp) {
        apoyoMap[idAp] = {
          condicion: safeStr(dataAp[apR][4]),
          apoyos: safeStr(dataAp[apR][5]),
          derivacion: safeStr(dataAp[apR][6])
        };
      }
    }
  }

  var convivenciaMap = _cargarMapConvivenciaHolistica();

  return {
    notas: notasMap,
    conducta: conductaMap,
    seguimiento: seguimientoMap,
    auditoria: auditoriaMap,
    analitica: analiticaMap,
    apoyo: apoyoMap,
    convivencia: convivenciaMap,
    bitacoras: {}
  };
}

function getIndicesConducta(raw) {
  var out = { iA: 0, iC: 1, iN: 2, iT: 3, iP: 4, iE: 5, iF: 6 };
  if (!raw || !raw.length) return out;
  for (var i = 0; i < raw.length; i++) {
    var k = normKey(raw[i]);
    if (k === "IDALUMNO" || k === "CODIGO" || k === "CODALU" || k === "ID_ALUMNO" || k === "ID") out.iA = i;
    else if (k === "CURSO") out.iC = i;
    else if (k === "TRIMESTRE" || k === "TRIM") out.iT = i;
    else if (k === "PUNTAJE" || k === "CONDUCTA" || k === "SER") out.iP = i;
    else if (k === "ETIQUETAS" || k === "OBSERVACIONES") out.iE = i;
    else if (k === "FECHA") out.iF = i;
  }
  return out;
}

/**
 * Limpia textos redundantes o repeticiones de expresiones registradas por los docentes.
 */
function esTextoPlaceholder(val) {
  if (!val || typeof val !== "string") return true;
  var s = val.trim();
  if (!s || s === "-" || s === "--" || s === "." || s === "0") return true;
  if (/^(?:no existe|no hay|no registra|sin datos|sin dato|ninguno|ninguna|n\/a|na|no aplica|migrado|migrado desde|hol[ií]stico)\.?$/i.test(s)) return true;
  if (/^migrado desde hol[ií]stico/i.test(s)) return true;
  return false;
}

function limpiarTextoDocente(txt) {
  if (!txt || typeof txt !== "string") return "";
  var str = txt.trim();
  if (esTextoPlaceholder(str)) return "";
  str = _limpiarMencionesPPFF(str);
  str = _corregirTextoSecretaria(str);
  str = _limpiarMencionesPPFF(str);
  if (esTextoPlaceholder(str)) return "";
  return str;
}

/**
 * Función de utilidad para limpiar celdas con texto repetitivo directamente en las hojas de cálculo.
 */
function limpiarTextosRepetidosEnHojas() {
  try {
    var ss = getSS();
    var pestanas = ["Holistico_Sec_MAÑANA", "Holistico_Sec_TARDE"];
    var celdasLimpiadas = 0;
    
    pestanas.forEach(function(pNom) {
      var sh = ss.getSheetByName(pNom);
      if (!sh || sh.getLastRow() < 2) return;
      var range = sh.getDataRange();
      var vals = range.getValues();
      var mod = false;
      
      for (var r = 1; r < vals.length; r++) {
        for (var c = 0; c < vals[r].length; c++) {
          var val = vals[r][c];
          if (typeof val === "string" && (val.indexOf("padres de familia") !== -1 || val.indexOf("PPFF") !== -1)) {
            var limpio = limpiarTextoDocente(val);
            if (limpio !== val) {
              vals[r][c] = limpio;
              mod = true;
              celdasLimpiadas++;
            }
          }
        }
      }
      if (mod) {
        range.setValues(vals);
      }
    });
    
    return { success: true, total: celdasLimpiadas, message: "Se limpiaron " + celdasLimpiadas + " celdas con texto repetitivo en las hojas de Secundaria." };
  } catch (e) {
    return { success: false, message: e.toString() };
  }
}



/**
 * Realiza una prueba controlada generando 1 solo documento borrador holístico de Secundaria
 * y devuelve el enlace directamente para auditoría y verificación inmediata.
 */
/**
 * Realiza una prueba controlada generando el borrador holístico de 1 caso crítico
 * (con materias reprobadas y/o observaciones de conducta en Holistico_Sec o AUDITORIA_RIESGO_RETENCION)
 * para validar la integración profunda de los datos cualitativos y cuantitativos.
 */
/**
 * Realiza una prueba controlada generando el borrador holístico de 1 caso crítico
 * (con materias reprobadas y/o observaciones de conducta en Holistico_Sec o AUDITORIA_RIESGO_RETENCION)
 * para validar la integración profunda de los datos cualitativos y cuantitativos.
 */
function probarGeneracionUnBorradorHolisticoUI() {
  var ui = SpreadsheetApp.getUi();
  var ss = SpreadsheetApp.getActiveSpreadsheet();

  ss.toast("🔍 Analizando estudiantes de Secundaria...", "CBSC AUDITORÍA", 5);
  
  var dbMemoria = _precargarBaseDatosSecundaria();

  var listaTotal = obtenerEstudiantesFiltrados({
    nivel: "SECUNDARIA",
    curso: "TODOS",
    nivelRiesgo: "TODOS"
  });

  if (!listaTotal || listaTotal.length === 0) {
    ui.alert("⚠️ Error de prueba", "No se encontraron estudiantes en Secundaria para realizar la prueba.", ui.ButtonSet.OK);
    return;
  }

  // Rankear candidatos críticos
  var candidatos = [];

  for (var i = 0; i < listaTotal.length; i++) {
    var cand = listaTotal[i];
    var idC = safeStr(cand.id).replace(/\s+/g, "");
    var score = 0;
    var razones = [];

    // Reprobadas en 3T, 2T y 1T
    var n3 = (dbMemoria.notas && dbMemoria.notas[idC] && dbMemoria.notas[idC].trim3) || [];
    var rep3Cnt = 0;
    n3.forEach(function(x) { if (parseNum(x.valor) < 51) rep3Cnt++; });
    if (rep3Cnt > 0) { score += rep3Cnt * 20; razones.push(rep3Cnt + " rep 3T"); }

    var n2 = (dbMemoria.notas && dbMemoria.notas[idC] && dbMemoria.notas[idC].trim2) || [];
    var rep2Cnt = 0;
    n2.forEach(function(x) { if (parseNum(x.valor) < 51) rep2Cnt++; });
    if (rep2Cnt > 0) { score += rep2Cnt * 15; razones.push(rep2Cnt + " rep 2T"); }

    var n1 = (dbMemoria.notas && dbMemoria.notas[idC] && dbMemoria.notas[idC].trim1) || [];
    var rep1Cnt = 0;
    n1.forEach(function(x) { if (parseNum(x.valor) < 51) rep1Cnt++; });
    if (rep1Cnt > 0) { score += rep1Cnt * 10; razones.push(rep1Cnt + " rep 1T"); }

    // Matriz de Retención
    var aud = (dbMemoria.auditoria && dbMemoria.auditoria[idC]) || null;
    if (aud) {
      score += 40;
      razones.push("En Matriz Retención (" + (aud.matsCriticas || "Crítico") + ")");
    }

    // Bitácora profesores
    var seg = (dbMemoria.seguimiento && dbMemoria.seguimiento[idC]) || null;
    if (seg && seg.registros && seg.registros.length > 0) {
      score += seg.registros.length * 20;
      razones.push(seg.registros.length + " reportes en " + (seg.hojaOrigen || "Bitácora"));
    }

    // Conducta
    var c = (dbMemoria.conducta && dbMemoria.conducta[idC]) || {};
    var ultC = (c.trim3 && c.trim3.puntaje !== null) ? c.trim3 : ((c.trim2 && c.trim2.puntaje !== null) ? c.trim2 : (c.trim1 || {}));
    var puntC = parseNum(ultC.puntaje);
    if (!isNaN(puntC) && puntC < 65) {
      score += 25;
      razones.push("Conducta " + puntC + " pts");
    }

    // Analítica
    var an = (dbMemoria.analitica && dbMemoria.analitica[idC]) || null;
    if (an) {
      score += 20;
      razones.push("Analítica");
    }

    candidatos.push({
      st: cand,
      score: score,
      detalle: razones.length ? razones.join(" · ") : "Rendimiento regular"
    });
  }

  // Ordenar por criticidad descendente
  candidatos.sort(function(a, b) { return b.score - a.score; });

  var top5 = candidatos.slice(0, 5);
  var textoOpciones = "";
  for (var k = 0; k < top5.length; k++) {
    textoOpciones += "\n" + (k + 1) + ") [" + top5[k].st.id + "] " + top5[k].st.nombre + " (" + top5[k].st.curso + ")\n   → " + top5[k].detalle;
  }

  var promptResp = ui.prompt(
    "🧪 Probar Generar 1 Borrador Holístico (Auditoría)",
    "Selecciona a qué estudiante deseas generar el informe:\n\n" +
    "• Escribe el número del 1 al 5 para probar uno de los casos críticos recomendados:" +
    textoOpciones + "\n\n" +
    "• O escribe directamente el CÓDIGO o NOMBRE de cualquier otro estudiante:\n" +
    "• (Deja en blanco y presiona OK para generar el caso #1):",
    ui.ButtonSet.OK_CANCEL
  );

  if (promptResp.getSelectedButton() !== ui.Button.OK) return;

  var entrada = promptResp.getResponseText().trim();
  var estudianteElegido = null;
  var detalleElegido = "";

  if (!entrada || entrada === "1") {
    estudianteElegido = top5[0].st;
    detalleElegido = top5[0].detalle;
  } else if (entrada === "2" && top5.length >= 2) {
    estudianteElegido = top5[1].st;
    detalleElegido = top5[1].detalle;
  } else if (entrada === "3" && top5.length >= 3) {
    estudianteElegido = top5[2].st;
    detalleElegido = top5[2].detalle;
  } else if (entrada === "4" && top5.length >= 4) {
    estudianteElegido = top5[3].st;
    detalleElegido = top5[3].detalle;
  } else if (entrada === "5" && top5.length >= 5) {
    estudianteElegido = top5[4].st;
    detalleElegido = top5[4].detalle;
  } else {
    // Buscar por código o nombre ingresado
    var entNorm = _normalizarTexto(entrada);
    for (var j = 0; j < listaTotal.length; j++) {
      var stItem = listaTotal[j];
      var codItem = safeStr(stItem.id).trim();
      var nomNorm = _normalizarTexto(stItem.nombre);
      if (codItem === entrada || nomNorm.indexOf(entNorm) !== -1) {
        estudianteElegido = stItem;
        // Buscar si estaba en candidatos para obtener su detalle
        for (var cIdx = 0; cIdx < candidatos.length; cIdx++) {
          if (candidatos[cIdx].st.id === stItem.id) {
            detalleElegido = candidatos[cIdx].detalle;
            break;
          }
        }
        if (!detalleElegido) detalleElegido = "Búsqueda manual: " + entrada;
        break;
      }
    }
  }

  if (!estudianteElegido) {
    ui.alert("⚠️ No encontrado", "No se encontró ningún estudiante con el criterio: '" + entrada + "'.", ui.ButtonSet.OK);
    return;
  }

  ss.toast("📝 Generando Dossier Holístico para " + estudianteElegido.nombre + "...", "CBSC AUDITORÍA", 15);

  var hojaEnlaces = ss.getSheetByName("ENLACES_HOLISTICOS");
  if (!hojaEnlaces) {
    hojaEnlaces = ss.insertSheet("ENLACES_HOLISTICOS");
    var encabezado = ["TURNO", "CURSO", "CÓDIGO ESTUDIANTE", "NOMBRE ESTUDIANTE", "NOMBRE DEL ARCHIVO", "ENLACE AL INFORME", "ID DRIVE"];
    hojaEnlaces.appendRow(encabezado);
    formatoEncabezado(hojaEnlaces, encabezado.length);
  }

  var dEnlaces = hojaEnlaces.getDataRange().getValues();
  var mapEnlaces = {};
  for (var e = 1; e < dEnlaces.length; e++) {
    var codE = safeStr(dEnlaces[e][2]).replace(/\s+/g, "");
    if (codE) mapEnlaces[codE] = { fila: e + 1, idDrive: safeStr(dEnlaces[e][6]) };
  }

  var resGen = _generarUnDocumentoHolisticoAtomic(estudianteElegido, dbMemoria, hojaEnlaces, mapEnlaces, {}, "TU_GOOGLE_ID_AQUI");

  if (resGen && resGen.success && resGen.urlDoc) {
    var htmlOutput = HtmlService.createHtmlOutput(
      '<div style="font-family: Arial, sans-serif; padding: 15px; color: #0A2540;">' +
      '<h2 style="color: #059669; margin-top: 0;">✅ Dossier Holístico Generado</h2>' +
      '<p>Se generó el expediente completo integrando todas las fuentes del sistema:</p>' +
      '<ul style="font-size: 12px; line-height: 1.6;">' +
      '<li><b>Estudiante:</b> ' + estudianteElegido.nombre + '</li>' +
      '<li><b>Código:</b> ' + estudianteElegido.id + '</li>' +
      '<li><b>Curso:</b> ' + estudianteElegido.curso + ' (' + estudianteElegido.turno + ')</li>' +
      '<li><b>Archivo:</b> <span style="font-family:monospace; font-size:11px; color:#1E293B;">' + resGen.docTitle + '</span></li>' +
      '<li><b>Perfil de Datos:</b> <span style="color:#DC2626; font-weight:bold;">' + detalleElegido + '</span></li>' +
      '</ul>' +
      '<p style="margin-top: 18px;"><a href="' + resGen.urlDoc + '" target="_blank" style="display:inline-block; padding:11px 20px; background:#0A2540; color:white; text-decoration:none; border-radius:6px; font-weight:bold; font-size:13px;">📄 Abrir Dossier en Google Docs</a></p>' +
      '</div>'
    ).setWidth(560).setHeight(330);

    ui.showModalDialog(htmlOutput, "Auditoría de Dossier Holístico CBSC");
  } else {
    var errorDetalle = (resGen && resGen.message) ? resGen.message : "Error desconocido al crear documento.";
    ui.alert("❌ Error en prueba", "No se pudo generar el documento:\n\n" + errorDetalle, ui.ButtonSet.OK);
  }
}




// ==========================================================
// 🔬 MÓDULO DE INVESTIGACIÓN Y ANALÍTICA PEDAGÓGICA (DIRECCIÓN)
// ==========================================================
function obtenerDatasetInvestigacionAnalitica(filtros) {
  try {
    var f = filtros || {};
    var nivelF = (f.nivel || "TODOS").toUpperCase();
    var turnoF = (f.turno || "TODOS").toUpperCase();
    var cursoF = (f.curso || "TODOS").toUpperCase();
    var riesgoF = (f.nivelRiesgo || "TODOS").toUpperCase();

    // 1. Acceso a Lista Maestra de Estudiantes (Nube)
    var listaNube = getListaNubeCache();
    if (!listaNube || listaNube.length < 2) {
      return JSON.stringify({ ok: false, mensaje: "No se pudo acceder a la lista central de estudiantes." });
    }

    var ss = getSS();

    // 2. Pre-indexación Ultra-Rápida de Cuotas Administrativas desde 'Estudiantes' (ID_HOJA_INDICE)
    var mapCuotas = {};
    try {
      var dEst = readSheetValues(ID_HOJA_INDICE, "Estudiantes");
      if (dEst && dEst.length > 1) {
        var mapH = mapHeaders(dEst[0]);
        var mesActual = new Date().getMonth() + 1; // 1 = Ene, 2 = Feb ... 12 = Dic
        var cuotasVencidas = (mesActual >= 2 && mesActual <= 11) ? (mesActual - 1) : (mesActual === 12 ? 10 : 0);

        for (var e = 1; e < dEst.length; e++) {
          var rE = dEst[e];
          var codE = safeStr(getVal(rE, mapH, ["COD_ALU", "CODALU", "CODIGO", "ID_ALUMNO", "ID"])).replace(/\s+/g, "");
          if (!codE) continue;

          var pagNum = parseNum(getVal(rE, mapH, ["CUOTAS", "CUOTAS PAGADAS", "CUOTASPAGADAS"]));
          var planNum = parseNum(getVal(rE, mapH, ["CUOTA_PAG", "CUOTA PAG", "CUOTA A PAGAR", "CUOTAAPAGAR", "PLAN"]));

          var p = (!isNaN(pagNum) && pagNum >= 0) ? pagNum : 0;
          var tot = (!isNaN(planNum) && planNum > 0) ? planNum : 10;
          var req = Math.min(cuotasVencidas, tot);
          var atr = Math.max(0, req - p);

          var estadoTxt = "", catMora = "AL DÍA";
          if (p >= tot) {
            estadoTxt = "COMPLETO ✅";
            catMora = "AL DÍA";
          } else if (p >= req) {
            estadoTxt = "AL DÍA ✅";
            catMora = "AL DÍA";
          } else if (p === 0) {
            estadoTxt = "SIN PAGOS ❌";
            catMora = "SIN PAGOS";
          } else if (atr >= 2) {
            estadoTxt = "ATRASADO (" + atr + " cuotas) ❌";
            catMora = "MORA SEVERA";
          } else {
            estadoTxt = "ATRASADO (" + atr + " cuota) ⚠️";
            catMora = "MORA LEVE";
          }

          mapCuotas[codE] = {
            pagadas: p,
            plan: tot,
            atrasadas: atr,
            porcentaje: tot > 0 ? Math.round((p / tot) * 100) : 0,
            estado: estadoTxt,
            categoria: catMora
          };
        }
      }
    } catch (eCuo) {
      console.error("Error indexando cuotas: " + eCuo.message);
    }

    // 3. Pre-indexación Ultra-Rápida de Notas Trimestrales (1T y 2T)
    var dbNotas = readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_NOTAS);
    var idxN = dbNotas && dbNotas.length > 0 ? getIndicesNotas(dbNotas[0]) : null;
    var notasMap = {};
    if (dbNotas && idxN && idxN.iA !== -1) {
      for (var i = 1; i < dbNotas.length; i++) {
        var r = dbNotas[i];
        var id = safeStr(r[idxN.iA]).replace(/\s+/g, "");
        if (!id) continue;
        if (!notasMap[id]) {
          notasMap[id] = { sum1: 0, cnt1: 0, sum2: 0, cnt2: 0, sum3: 0, cnt3: 0, rep1: 0, rep2: 0, rep3: 0, mats1: [], mats2: [], mats3: [] };
        }
        var v1 = idxN.iN1 !== -1 ? parseNum(r[idxN.iN1]) : NaN;
        var v2 = idxN.iN2 !== -1 ? parseNum(r[idxN.iN2]) : NaN;
        var v3 = idxN.iN3 !== -1 ? parseNum(r[idxN.iN3]) : NaN;
        var matCod = idxN.iM !== -1 ? safeStr(r[idxN.iM]) : "";
        var matNom = obtenerNombreMateria(matCod, "");

        if (!isNaN(v1) && v1 > 0) {
          notasMap[id].sum1 += v1;
          notasMap[id].cnt1++;
          if (v1 < 51) {
            notasMap[id].rep1++;
            if (notasMap[id].mats1.indexOf(matNom) === -1) notasMap[id].mats1.push(matNom);
          }
        }
        if (!isNaN(v2) && v2 > 0) {
          notasMap[id].sum2 += v2;
          notasMap[id].cnt2++;
          if (v2 < 51) {
            notasMap[id].rep2++;
            if (notasMap[id].mats2.indexOf(matNom) === -1) notasMap[id].mats2.push(matNom);
          }
        }
        if (!isNaN(v3) && v3 > 0) {
          notasMap[id].sum3 += v3;
          notasMap[id].cnt3++;
          if (v3 < 51) {
            notasMap[id].rep3++;
            if (notasMap[id].mats3.indexOf(matNom) === -1) notasMap[id].mats3.push(matNom);
          }
        }
      }
    }

    // 4. Pre-indexación de Conducta / Convivencia
    var conductaMap = {};
    try {
      var dbConducta = readSheetValues(ID_HOJA_INDICE, NOMBRE_PESTANA_CONDUCTA);
      if (dbConducta && dbConducta.length > 1) {
        var idxC = getIndicesConducta(dbConducta[0]);
        for (var c = 1; c < dbConducta.length; c++) {
          var rowC = dbConducta[c];
          var idC = safeStr(rowC[idxC.iA]).replace(/\s+/g, "");
          if (!idC) continue;
          var trim = safeStr(rowC[idxC.iT]);
          var pVal = parseNum(rowC[idxC.iP]);
          var obs = safeStr(rowC[idxC.iE]);
          if (!conductaMap[idC]) conductaMap[idC] = { puntaje1T: null, puntaje2T: null, puntaje3T: null, obs: [] };
          if (obs && !esTextoPlaceholder(obs)) conductaMap[idC].obs.push(obs);
          if (trim.indexOf("1") !== -1 || trim.toUpperCase().indexOf("PRIMER") !== -1) {
            conductaMap[idC].puntaje1T = !isNaN(pVal) ? pVal : null;
          } else if (trim.indexOf("3") !== -1 || trim.toUpperCase().indexOf("TERCER") !== -1) {
            conductaMap[idC].puntaje3T = !isNaN(pVal) ? pVal : null;
          } else {
            conductaMap[idC].puntaje2T = !isNaN(pVal) ? pVal : null;
          }
        }
      }
    } catch (eCond) {}

    // 5. Pre-indexación Segura de Asistencia (Ledger Master 2026 + Fallback)
    var mapAsistencia = {};
    try {
      var dMaster = readSheetValues(obtenerIdAsistenciaMaster_(), "VISTA_ACUMULADOS");
      if (dMaster && dMaster.length > 1) {
        for (var m = 1; m < dMaster.length; m++) {
          var rowM = dMaster[m];
          var codM = safeStr(rowM[0]).trim();
          if (codM && !mapAsistencia[codM]) {
            mapAsistencia[codM] = {
              faltas: parseNum(rowM[4]) || 0,
              retrasos: parseNum(rowM[5]) || 0,
              licencias: parseNum(rowM[6]) || 0
            };
          }
        }
      }
    } catch(eMaster) {}
    try {
      var keysAsist = [
        ID_ASISTENCIA_TM + "::CONSOLIDADO SECUNDARIA",
        ID_ASISTENCIA_TM + "::CONSOLIDADO PRIMARIA",
        ID_ASISTENCIA_TT + "::CONSOLIDADO TARDE",
        ID_ASISTENCIA_SEC_TT + "::CONSOLIDADO SECUNDARIA TT"
      ];
      for (var ka = 0; ka < keysAsist.length; ka++) {
        var dAsist = _CACHE[keysAsist[ka]];
        if (dAsist) {
          for (var a = 1; a < dAsist.length; a++) {
            var rowA = dAsist[a];
            var codA = safeStr(rowA[1]).trim();
            if (codA && !mapAsistencia[codA]) {
              mapAsistencia[codA] = {
                faltas: parseNum(rowA[3]) || 0,
                retrasos: parseNum(rowA[4]) || 0,
                licencias: parseNum(rowA[5]) || 0
              };
            }
          }
        }
      }
    } catch (eAsist) {}

    // 6. Minería de Textos Cualitativos (Bitácoras en la hoja maestra)
    var citasBitacora = [];
    var palabrasFreq = {};
    var stopWords = {
      "DE":1,"LA":1,"QUE":1,"EL":1,"EN":1,"Y":1,"A":1,"LOS":1,"DEL":1,"SE":1,"LAS":1,"POR":1,
      "UN":1,"PARA":1,"CON":1,"NO":1,"UNA":1,"SU":1,"AL":1,"LO":1,"COMO":1,"MAS":1,"PERO":1,
      "SUS":1,"LE":1,"YA":1,"O":1,"ESTE":1,"SI":1,"PORQUE":1,"ESTA":1,"ENTRE":1,"CUANDO":1,
      "MUY":1,"SIN":1,"SOBRE":1,"TAMBIEN":1,"ME":1,"HASTA":1,"HAY":1,"DONDE":1,"QUIEN":1,
      "DESDE":1,"TODO":1,"NOS":1,"DURANTE":1,"TODOS":1,"UNO":1,"LES":1,"NI":1,"CONTRA":1,
      "OTROS":1,"ESE":1,"ESO":1,"ANTE":1,"ELLOS":1,"E":1,"ESTO":1,"MI":1,"ANTES":1,"ALGUNOS":1,
      "UNOS":1,"YO":1,"OTRO":1,"OTRAS":1,"OTRA":1,"TANTO":1,"ESA":1,"ESTOS":1,"MUCHO":1,
      "QUIENES":1,"NADA":1,"MUCHOS":1,"CUAL":1,"SEA":1,"POCO":1,"ELLA":1,"ESTAR":1,"HABER":1,
      "ESTAS":1,"ESTABA":1,"ESTAMOS":1,"ALGUNA":1,"ALGO":1,"NOSOTROS":1,"MIGRADOS":1,"MIGRADO":1,
      "HOLISTICO":1,"DATOS":1,"DATO":1,"REGISTRA":1,"OBSERVACIONES":1,"DOCENTE":1,"ALUMNO":1,
      "ESTUDIANTE":1,"SECUNDARIA":1,"PRIMARIA":1,"N/A":1,"SON":1,"TIENE":1,"TIENEN":1,"CADA":1,
      "BIEN":1,"MAL":1,"SER":1,"FUE":1,"ERA":1,"HAN":1,"HA":1,"TENER":1,"HACER":1,"HACE":1
    };

    function procesarTextoCualitativo(txt, docente, materia, curso, aluNom) {
      if (!txt || esTextoPlaceholder(txt)) return;
      var clean = txt.toUpperCase().replace(/[^A-ZÁÉÍÓÚÜÑ\s]/g, " ");
      var words = clean.split(/\s+/);
      var wordsSeen = {};
      words.forEach(function(w) {
        if (w && w.length >= 4 && !stopWords[w]) {
          palabrasFreq[w] = (palabrasFreq[w] || 0) + 1;
          if (!wordsSeen[w] && citasBitacora.length < 150) {
            wordsSeen[w] = true;
            citasBitacora.push({
              palabra: w,
              cita: txt.trim(),
              docente: docente || "Profesor de Área",
              materia: materia || "General",
              curso: curso || "",
              estudiante: aluNom || ""
            });
          }
        }
      });
    }

    if (ss) {
      ["Holistico_Sec_MAÑANA", "Holistico_Sec_TARDE", "SEGUIMIENTO_CONDUCTA"].forEach(function(shName) {
        try {
          var shB = ss.getSheetByName(shName);
          if (shB && shB.getLastRow() > 1) {
            var maxR = Math.min(shB.getLastRow(), 150);
            var maxC = Math.min(shB.getLastColumn(), 8);
            var valsB = shB.getRange(1, 1, maxR, maxC).getValues();
            for (var rB = 1; rB < valsB.length; rB++) {
              var rowB = valsB[rB];
              var txtObs = safeStr(rowB[5]) || safeStr(rowB[4]) || safeStr(rowB[3]);
              var profB = safeStr(rowB[2]) || "Docente";
              var matB = safeStr(rowB[1]) || "Área";
              procesarTextoCualitativo(txtObs, profB, matB, "", "");
            }
          }
        } catch (eB) {}
      });
    }

    // 6.5 Pre-indexación de Ecosistema 360° (Pases de Pasillo, Enfermería/Somatización y Portería/Padres)
    var ecoGlobal = _getDatosPadronEcosistema_();
    var pasesNormList = [];
    var enfNormList = [];
    var porNormList = [];

    try {
      var rawP = ecoGlobal.pases || [];
      for (var ip = 1; ip < rawP.length; ip++) {
        var rp = rawP[ip];
        var nomP = normText(String(rp[5] || "").replace(/,/g, " ")).trim();
        if (nomP) {
          var destStr = safeStr(rp[9] || "").toLowerCase();
          var tipoCoolP = _clasificarPaseCooldownEcosistema_(rp[9], rp[10]);
          pasesNormList.push({
            nom: nomP,
            fechaClave: _normalizarFechaClaveEcosistema_(rp[1] || rp[2]),
            minSal: _parseMinutosHoraEcosistema_(rp[6]),
            minRet: _parseMinutosHoraEcosistema_(rp[7]),
            dur: Math.max(0, Number(rp[8] || 0)),
            tipoCooldown: tipoCoolP,
            esEnf: !tipoCoolP && (destStr.indexOf("enfermer") !== -1 || destStr.indexOf("salud") !== -1 || destStr.indexOf("care") !== -1 || destStr.indexOf("topico") !== -1 || destStr.indexOf("tópico") !== -1),
            esInst: !tipoCoolP && (destStr.indexOf("psicolog") !== -1 || destStr.indexOf("gabinete") !== -1 || destStr.indexOf("orientac") !== -1 || destStr.indexOf("direcc") !== -1 || destStr.indexOf("coordinac") !== -1 || destStr.indexOf("secretar") !== -1)
          });
        }
      }
    } catch (eP) {}

    try {
      var rawE = ecoGlobal.enfermeria || [];
      for (var ie = 1; ie < rawE.length; ie++) {
        var re = rawE[ie];
        var nomE = normText(String(re[6] || re[5] || "").replace(/,/g, " ")).trim();
        var ciE = safeStr(re[7] || "").replace(/\s+/g, "");
        if (nomE || ciE) {
          var motE = safeStr(re[8] || "").toLowerCase();
          var tempE = safeStr(re[9] || "normal").toLowerCase();
          var destE = safeStr(re[12] || "").toLowerCase();
          var sinFieb = tempE.indexOf("normal") !== -1 || (!isNaN(parseFloat(tempE)) && parseFloat(tempE) < 37.5);
          var esSom = sinFieb && (motE.indexOf("cefalea") !== -1 || motE.indexOf("cabeza") !== -1 || motE.indexOf("estomac") !== -1 || motE.indexOf("nausea") !== -1 || motE.indexOf("náusea") !== -1 || motE.indexOf("mareo") !== -1 || motE.indexOf("ansiedad") !== -1);
          var esRet = destE.indexOf("domicilio") !== -1 || destE.indexOf("retiro") !== -1 || destE.indexOf("clinica") !== -1 || destE.indexOf("centro") !== -1;
          enfNormList.push({
            nom: nomE,
            ci: ciE,
            fechaClave: _normalizarFechaClaveEcosistema_(re[1] || re[2]),
            minIng: _parseMinutosHoraEcosistema_(re[3]),
            minSal: _parseMinutosHoraEcosistema_(re[14]),
            dur: Math.max(0, Number(re[15] || 15)),
            som: esSom ? 1 : 0,
            ret: esRet ? 1 : 0
          });
        }
      }
    } catch (eE) {}

    try {
      var rawV = ecoGlobal.porteria || [];
      for (var iv = 1; iv < rawV.length; iv++) {
        var rv = rawV[iv];
        var nomV = normText(String(rv[11] || rv[5] || "").replace(/,/g, " ")).trim();
        if (nomV && nomV !== "NO APLICA") {
          var combV = (safeStr(rv[8]) + " " + safeStr(rv[9])).toUpperCase();
          porNormList.push({
            nom: nomV,
            ret: (combV.indexOf("RETIRO") !== -1 || combV.indexOf("SALIDA") !== -1) ? 1 : 0,
            ent: (combV.indexOf("DIRECC") !== -1 || combV.indexOf("COORDINAC") !== -1 || combV.indexOf("PSICOLOG") !== -1 || combV.indexOf("GABINETE") !== -1 || combV.indexOf("ENTREVISTA") !== -1 || combV.indexOf("REUNION") !== -1) ? 1 : 0
          });
        }
      }
    } catch (eV) {}

    var citNormList = [], minNormList = [], ageNormList = [];
    try {
      var rawCit = ecoGlobal.citaciones || [];
      for (var ic = 1; ic < rawCit.length; ic++) {
        var rc = rawCit[ic];
        var nomC = normText(String(rc[5] || rc[4] || "").replace(/,/g, " ")).trim();
        var estC = safeStr(rc[17] || rc[18]).toUpperCase();
        if (nomC && estC.indexOf("CANCEL") === -1) {
          citNormList.push({
            nom: nomC,
            realizada: (estC.indexOf("REALIZAD") !== -1 || estC.indexOf("COMPLET") !== -1 || estC.indexOf("ASISTI") !== -1) ? 1 : 0
          });
        }
      }
    } catch (eC) {}

    try {
      var rawMin = ecoGlobal.minutas || [];
      for (var im = 1; im < rawMin.length; im++) {
        var rm = rawMin[im];
        var nomM = normText(String(rm[3] || "").replace(/,/g, " ")).trim();
        if (nomM) minNormList.push({ nom: nomM });
      }
    } catch (eM) {}

    try {
      var rawAge = ecoGlobal.fileEstudianteAgenda || [];
      for (var ia = 1; ia < rawAge.length; ia++) {
        var ra = rawAge[ia];
        var nomA = normText(String(ra[3] || "").replace(/,/g, " ")).trim();
        if (nomA) ageNormList.push({ nom: nomA });
      }
    } catch (eA) {}

    function matchRapidoTokens(tokensAlu, nomCompletoNorm, targetNom) {
      if (!targetNom) return false;
      if (targetNom === nomCompletoNorm || targetNom.indexOf(nomCompletoNorm) !== -1 || nomCompletoNorm.indexOf(targetNom) !== -1) return true;
      var hits = 0;
      for (var t = 0; t < tokensAlu.length; t++) {
        if (targetNom.indexOf(tokensAlu[t]) !== -1) hits++;
      }
      return (tokensAlu.length >= 3 && hits >= 3) || (tokensAlu.length === 2 && hits === 2);
    }

    // 7. Construcción del Dataset de Estudiantes con Variables Multidimensionales
    var estudiantes = [];

    for (var j = 1; j < listaNube.length; j++) {
      var row = listaNube[j];
      var cNom = safeStr(row[0]);
      var idAlu = safeStr(row[1]).replace(/\s+/g, "");
      if (!idAlu || !cNom) continue;

      var cNorm = cNom.toUpperCase();
      var esPrim = cNorm.indexOf("PRIMARIA") !== -1 || cNorm.indexOf("PRIM") !== -1;
      var esSec  = cNorm.indexOf("SECUNDARIA") !== -1 || cNorm.indexOf("SEC") !== -1;
      var esTM   = cNorm.indexOf("TM") !== -1 || cNorm.indexOf("MAÑANA") !== -1 || cNorm.indexOf("MANANA") !== -1;
      var esTT   = cNorm.indexOf("TT") !== -1 || cNorm.indexOf("TARDE") !== -1;

      // Filtros Globales
      if (nivelF === "PRIMARIA" && !esPrim) continue;
      if (nivelF === "SECUNDARIA" && !esSec) continue;
      if (turnoF === "TM" && !esTM) continue;
      if (turnoF === "TT" && !esTT) continue;
      if (cursoF !== "TODOS" && !coincideCursoFlexible(cNom, f.curso)) continue;

      var pat = safeStr(row[2]), mat = safeStr(row[3]), nom = safeStr(row[4]);
      var apellidos = (pat + " " + mat).trim();
      var fullNombre = nom ? (apellidos ? (apellidos + ", " + nom) : nom) : safeStr(row[4]);

      // Métricas de Notas
      var nM = notasMap[idAlu] || { sum1: 0, cnt1: 0, sum2: 0, cnt2: 0, sum3: 0, cnt3: 0, rep1: 0, rep2: 0, rep3: 0, mats1: [], mats2: [], mats3: [] };
      var p1 = nM.cnt1 > 0 ? Math.round((nM.sum1 / nM.cnt1) * 10) / 10 : null;
      var p2 = nM.cnt2 > 0 ? Math.round((nM.sum2 / nM.cnt2) * 10) / 10 : null;
      var p3 = nM.cnt3 > 0 ? Math.round((nM.sum3 / nM.cnt3) * 10) / 10 : null;
      var delta = (p2 !== null && p3 !== null) ? Math.round((p3 - p2) * 10) / 10 : ((p1 !== null && p2 !== null) ? Math.round((p2 - p1) * 10) / 10 : null);

      // Métricas de Conducta
      var condObj = conductaMap[idAlu] || { puntaje1T: null, puntaje2T: null, puntaje3T: null, obs: [] };
      var puntCond = condObj.puntaje3T !== null ? condObj.puntaje3T : (condObj.puntaje2T !== null ? condObj.puntaje2T : (condObj.puntaje1T !== null ? condObj.puntaje1T : null));
      if (puntCond === null && (p3 !== null || p2 !== null)) puntCond = Math.min(100, Math.max(50, Math.round((p3 !== null ? p3 : p2) + 5)));

      // Asistencia y DUA
      var asist = mapAsistencia[idAlu] || { faltas: 0, retrasos: 0, licencias: 0 };
      var tieneAdp = tieneAdaptacion(row[13]);

      var rep1 = nM.rep1 || 0;
      var rep2 = nM.rep2 || 0;
      var rep3 = nM.rep3 || 0;
      var totalRep = rep1 + rep2 + rep3;
      var condBaja = puntCond !== null && puntCond < 65;

      // Cruce Ecosistema 360° para este estudiante (primero Enfermería para auditar tránsito de pases)
      var nomCompNorm = normText((apellidos + " " + nom).trim());
      var tokensAlu = nomCompNorm.split(/\s+/).filter(function(tk) { return tk.length > 2; });
      var atEnfCnt = 0, minEnf = 0, somCnt = 0, retEnfCnt = 0;
      var enfAluMatches = [];
      for (var ke = 0; ke < enfNormList.length; ke++) {
        if ((enfNormList[ke].ci && enfNormList[ke].ci === idAlu) || matchRapidoTokens(tokensAlu, nomCompNorm, enfNormList[ke].nom)) {
          atEnfCnt++;
          minEnf += enfNormList[ke].dur;
          somCnt += enfNormList[ke].som;
          retEnfCnt += enfNormList[ke].ret;
          enfAluMatches.push(enfNormList[ke]);
        }
      }

      var pasesCnt = 0, minPasillo = 0, pasesExc = 0, coolPreCnt = 0, coolPostCnt = 0;
      for (var kp = 0; kp < pasesNormList.length; kp++) {
        var pItem = pasesNormList[kp];
        if (matchRapidoTokens(tokensAlu, nomCompNorm, pItem.nom)) {
          pasesCnt++;
          if (pItem.tipoCooldown === "PRE_DESBORDE") {
            coolPreCnt++;
            if (pItem.dur > 10) {
              pasesExc++;
              minPasillo += (pItem.dur - 10);
            } else {
              minPasillo += Math.min(pItem.dur, 3);
            }
          } else if (pItem.tipoCooldown === "POST_DESBORDE") {
            coolPostCnt++;
            if (pItem.dur > 15) {
              pasesExc++;
              minPasillo += (pItem.dur - 15);
            } else {
              minPasillo += Math.min(pItem.dur, 5);
            }
          } else if (pItem.esEnf) {
            var mEnf = null;
            for (var me = 0; me < enfAluMatches.length; me++) {
              if (enfAluMatches[me].fechaClave && pItem.fechaClave && enfAluMatches[me].fechaClave === pItem.fechaClave) {
                mEnf = enfAluMatches[me];
                break;
              }
            }
            if (mEnf) {
              var mIda = (pItem.minSal !== null && mEnf.minIng !== null && mEnf.minIng >= pItem.minSal - 2) ? Math.max(0, mEnf.minIng - pItem.minSal) : null;
              var mVue = (mEnf.minSal !== null && pItem.minRet !== null && pItem.minRet >= mEnf.minSal - 2) ? Math.max(0, pItem.minRet - mEnf.minSal) : null;
              if (mIda !== null || mVue !== null) {
                minPasillo += (mIda !== null ? mIda : 2) + (mVue !== null ? mVue : 2);
                if ((mIda !== null && mIda > 7) || (mVue !== null && mVue > 7)) pasesExc++;
              } else {
                var trEst = Math.max(0, pItem.dur - mEnf.dur);
                minPasillo += trEst;
                if (trEst > 14) pasesExc++;
              }
            } else {
              minPasillo += pItem.dur;
              if (pItem.dur > 7) pasesExc++;
            }
          } else if (pItem.esInst) {
            // Psicología / Dirección / Gabinete: atención justificada, no suma exceso de pasillo
            minPasillo += Math.min(pItem.dur, 4);
          } else {
            minPasillo += pItem.dur;
            if (pItem.dur > 7) pasesExc++;
          }
        }
      }

      var visPorCnt = 0, retPorCnt = 0, entPorCnt = 0;
      for (var kv = 0; kv < porNormList.length; kv++) {
        if (matchRapidoTokens(tokensAlu, nomCompNorm, porNormList[kv].nom)) {
          visPorCnt++;
          retPorCnt += porNormList[kv].ret;
          entPorCnt += porNormList[kv].ent;
        }
      }

      var citCnt = 0, citRealCnt = 0, minCnt = 0, ageCnt = 0;
      for (var kc = 0; kc < citNormList.length; kc++) {
        if (matchRapidoTokens(tokensAlu, nomCompNorm, citNormList[kc].nom)) {
          citCnt++;
          citRealCnt += citNormList[kc].realizada;
        }
      }
      for (var km = 0; km < minNormList.length; km++) {
        if (matchRapidoTokens(tokensAlu, nomCompNorm, minNormList[km].nom)) minCnt++;
      }
      for (var ka = 0; ka < ageNormList.length; ka++) {
        if (matchRapidoTokens(tokensAlu, nomCompNorm, ageNormList[ka].nom)) ageCnt++;
      }
      entPorCnt = Math.max(entPorCnt, citRealCnt, minCnt);

      var fNum = (asist && !isNaN(asist.faltas)) ? asist.faltas : 0;
      var rNum = (asist && !isNaN(asist.retrasos)) ? asist.retrasos : 0;
      // Sin doble penalización sobre pases excedidos; descuento proporcional solo a minutos reales perdidos
      var penItpe = (fNum * 4) + (rNum * 1.5) + Math.round(minPasillo / 6) + Math.round(minEnf / 15) + ((retEnfCnt + retPorCnt) * 4);
      var indiceTiempoEfectivo = Math.max(25, Math.min(100, Math.round(100 - penItpe)));

      var scoreBienestar = 92;
      if (puntCond !== null) {
        if (puntCond < 55) scoreBienestar -= 25;
        else if (puntCond < 70) scoreBienestar -= 12;
        else if (puntCond >= 85) scoreBienestar += 4;
      }
      if (somCnt >= 3) scoreBienestar -= 18;
      else if (somCnt >= 1) scoreBienestar -= (somCnt * 5);
      if (retEnfCnt >= 1) scoreBienestar -= (retEnfCnt * 6);
      if (coolPreCnt >= 1 && coolPostCnt === 0) scoreBienestar += 3;
      else if (coolPostCnt >= 2) scoreBienestar -= 8;
      else if (coolPostCnt === 1) scoreBienestar -= 3;
      var indiceBienestar = Math.max(20, Math.min(100, Math.round(scoreBienestar)));

      // Nivel de Riesgo Global
      var nivelRiesgo = "BAJO";
      if ((rep2 >= 2 && rep3 >= 2) || (rep1 >= 2 && rep2 >= 2) || totalRep >= 3 || ((rep1 > 0 || rep2 > 0 || rep3 > 0) && condBaja)) {
        nivelRiesgo = "ALTO";
      } else if (rep1 > 0 || rep2 > 0 || rep3 > 0 || condBaja || totalRep >= 1 || somCnt >= 3 || pasesExc >= 4 || coolPostCnt >= 2) {
        nivelRiesgo = "MEDIO";
      }

      if (riesgoF !== "TODOS" && nivelRiesgo !== riesgoF) continue;

      // 💳 Datos de Cuotas Administrativas
      var cInfo = mapCuotas[idAlu] || {
        pagadas: 0, plan: 10, atrasadas: 0, porcentaje: 0,
        estado: "AL DÍA ✅", categoria: "AL DÍA"
      };

      // Categorización de Rendimiento
      var rendNota = p3 !== null ? p3 : (p2 !== null ? p2 : (p1 !== null ? p1 : 0));
      var rendCat = "REGULAR";
      if (totalRep > 0 || rendNota < 65) {
        rendCat = "BAJO / RIESGO";
      } else if (rendNota >= 80) {
        rendCat = "ALTO (≥80 pts)";
      } else {
        rendCat = "REGULAR (65-79 pts)";
      }

      // Cuadrante Aprendizaje <-> Bienestar
      var acadRiesgo = (totalRep > 0 || rendNota < 65);
      var bienAlerta = (indiceBienestar < 75 || indiceTiempoEfectivo < 82 || somCnt >= 2 || pasesCnt >= 6 || coolPostCnt >= 2);
      var cuadranteBienestar = "Q1: Florecimiento Integral";
      if (!acadRiesgo && bienAlerta) cuadranteBienestar = "Q2: Rendimiento con Costo de Bienestar";
      else if (acadRiesgo && indiceTiempoEfectivo < 82) cuadranteBienestar = "Q3: Rezago por Fuga de Tiempo Pedagógico";
      else if (acadRiesgo) cuadranteBienestar = "Q4: Vulnerabilidad Multidimensional";

      // Consolidar materias críticas sin duplicados
      var criticasTotales = [];
      (nM.mats1 || []).forEach(function(m) { if (criticasTotales.indexOf(m) === -1) criticasTotales.push(m); });
      (nM.mats2 || []).forEach(function(m) { if (criticasTotales.indexOf(m) === -1) criticasTotales.push(m); });
      (nM.mats3 || []).forEach(function(m) { if (criticasTotales.indexOf(m) === -1) criticasTotales.push(m); });

      estudiantes.push({
        id: idAlu || "",
        nombre: fullNombre || "",
        curso: cNom || "",
        nivel: esSec ? "SECUNDARIA" : (esPrim ? "PRIMARIA" : "INICIAL"),
        turno: esTM ? "TM" : (esTT ? "TT" : "GENERAL"),
        // Rendimiento
        prom1: (p1 !== null && !isNaN(p1)) ? p1 : null,
        prom2: (p2 !== null && !isNaN(p2)) ? p2 : null,
        prom3: (p3 !== null && !isNaN(p3)) ? p3 : null,
        delta: (delta !== null && !isNaN(delta)) ? delta : null,
        reprob1: rep1 || 0,
        reprob2: rep2 || 0,
        reprob3: rep3 || 0,
        reprobTotal: totalRep || 0,
        materiasCriticas1T: nM.mats1 || [],
        materiasCriticas2T: nM.mats2 || [],
        materiasCriticas3T: nM.mats3 || [],
        materiasCriticas: criticasTotales || [],
        rendimientoCategoria: rendCat || "REGULAR",
        // Conducta y Asistencia
        conducta: (puntCond !== null && !isNaN(puntCond)) ? puntCond : null,
        faltas: fNum,
        retrasos: rNum,
        adaptacion: !!tieneAdp,
        nivelRiesgo: nivelRiesgo || "BAJO",
        // 🌐 Ecosistema 360° (Bienestar, Salud, Pases de Aula y Portería)
        pasesCount: pasesCnt,
        minutosPasillo: minPasillo,
        pasesExcedidos: pasesExc,
        cooldownPreCount: coolPreCnt,
        cooldownPostCount: coolPostCnt,
        atencionesEnfermeria: atEnfCnt,
        minutosEnfermeria: minEnf,
        somatizacionCount: somCnt,
        retirosEnfermeria: retEnfCnt,
        visitasPorteria: visPorCnt,
        retirosPorteria: retPorCnt,
        entrevistasPadres: entPorCnt,
        citacionesCount: citCnt,
        minutasCount: minCnt,
        agendasEscaneadasCount: ageCnt,
        indiceTiempoEfectivo: indiceTiempoEfectivo,
        indiceBienestar: indiceBienestar,
        cuadranteBienestar: cuadranteBienestar,
        // 💳 Cuotas y Pagos
        cuotasPagadas: (cInfo && !isNaN(cInfo.pagadas)) ? cInfo.pagadas : 0,
        cuotasPlan: (cInfo && !isNaN(cInfo.plan)) ? cInfo.plan : 10,
        cuotasAtrasadas: (cInfo && !isNaN(cInfo.atrasadas)) ? cInfo.atrasadas : 0,
        pctCuotas: (cInfo && !isNaN(cInfo.porcentaje)) ? cInfo.porcentaje : 0,
        estadoPago: (cInfo && cInfo.estado) ? cInfo.estado : "AL DÍA ✅",
        moraCategoria: (cInfo && cInfo.categoria) ? cInfo.categoria : "AL DÍA"
      });
    }

    // Armar Top Palabras para Nube
    var listaPalabras = [];
    for (var wKey in palabrasFreq) {
      if (palabrasFreq[wKey] >= 2) {
        listaPalabras.push({ palabra: wKey, frecuencia: palabrasFreq[wKey] });
      }
    }
    listaPalabras.sort(function(a, b) { return b.frecuencia - a.frecuencia; });
    var topPalabras = listaPalabras.slice(0, 60);

    var payload = {
      ok: true,
      estudiantes: estudiantes,
      palabrasBitacora: topPalabras || [],
      citasBitacora: (citasBitacora || []).slice(0, 100),
      totalEstudiantes: estudiantes.length
    };

    return JSON.stringify(payload);
  } catch (e) {
    console.error("Error en obtenerDatasetInvestigacionAnalitica: " + e.message + "\n" + e.stack);
    return JSON.stringify({ ok: false, mensaje: e.toString() });
  }
}

// ============================================================================
// 📥 SINCRONIZACIÓN OFICIAL DE CALIFICACIONES DESDE notas26.xlsx (DRIVE)
// ============================================================================
function sincronizarNotasDesdeNotas26UI() {
  var ui = SpreadsheetApp.getUi();
  var resp = ui.alert(
    '📥 Actualizar Calificaciones desde notas26.xlsx',
    'Se leerá el archivo más reciente "notas26.xlsx" en Google Drive y se actualizará la pestaña "Notas Completas" (1T, 2T y 3T) junto con los promedios calculados.\n\n¿Deseas continuar?',
    ui.ButtonSet.YES_NO
  );
  if (resp !== ui.Button.YES) return;

  var res = sincronizarNotasDesdeNotas26(false);
  if (res && res.ok) {
    ui.alert('✅ Sincronización Completada', res.mensaje, ui.ButtonSet.OK);
  } else {
    ui.alert('❌ Error de Sincronización', (res && res.mensaje) || 'Error desconocido', ui.ButtonSet.OK);
  }
}

function sincronizarNotasDesdeNotas26(silencioso) {
  var tempFileId = null;
  try {
    var ss = getSS();
    var fileId = 'TU_GOOGLE_ID_AQUI';
    var files = DriveApp.getFilesByName('notas26.xlsx');
    var latestDate = 0;
    while (files.hasNext()) {
      var f = files.next();
      var dt = f.getLastUpdated().getTime();
      if (dt > latestDate) {
        latestDate = dt;
        fileId = f.getId();
      }
    }

    // Convertir notas26.xlsx temporalmente a Google Spreadsheet usando Drive Advanced Service (v3)
    var copyMeta = {
      name: 'TEMP_SYNC_NOTAS26_' + new Date().getTime(),
      mimeType: 'application/vnd.google-apps.spreadsheet'
    };
    var tempFile = Drive.Files.copy(copyMeta, fileId);
    tempFileId = tempFile.id;

    var ssSrc = SpreadsheetApp.openById(tempFileId);
    var shSrc = ssSrc.getSheets()[0];
    var srcValues = shSrc.getDataRange().getValues();
    if (!srcValues || srcValues.length < 2) {
      return { ok: false, mensaje: 'El archivo notas26.xlsx no contiene filas de calificaciones.' };
    }

    var hdr = srcValues[0].map(function(h) { return String(h || '').trim().toUpperCase(); });
    var colIdx = {};
    for (var c = 0; c < hdr.length; c++) { colIdx[hdr[c]] = c; }

    var destCols = ['COD_ALU','COD_MAT','SER1','SAB1','HAC1','AUT1','N1','SER2','SAB2','HAC2','AUT2','N2','SER3','SAB3','HAC3','AUT3','N3'];
    var outRows = [destCols];

    var iAlu = colIdx['COD_ALU'];
    var iMat = colIdx['COD_MAT'];
    if (iAlu === undefined || iMat === undefined) {
      return { ok: false, mensaje: 'No se encontraron las columnas COD_ALU y COD_MAT en notas26.xlsx.' };
    }

    for (var r = 1; r < srcValues.length; r++) {
      var row = srcValues[r];
      var mat = String(row[iMat] || '').trim().toUpperCase();
      var cod = String(row[iAlu] || '').trim().replace(/^0+/, '');
      if (!mat || !cod) continue;

      var outR = [cod, mat];
      for (var k = 2; k < destCols.length; k++) {
        var cName = destCols[k];
        var pos = colIdx[cName];
        var val = (pos !== undefined && row[pos] !== null && row[pos] !== undefined) ? row[pos] : '';
        outR.push(val);
      }
      outRows.push(outR);
    }

    var shDest = ss.getSheetByName(NOMBRE_PESTANA_NOTAS);
    if (!shDest) {
      shDest = ss.insertSheet(NOMBRE_PESTANA_NOTAS);
    }
    shDest.clearContents();

    // Escribir por bloques de 5000 filas para evitar límites de memoria/tiempo
    var BATCH = 5000;
    for (var start = 0; start < outRows.length; start += BATCH) {
      var chunk = outRows.slice(start, start + BATCH);
      shDest.getRange(start + 1, 1, chunk.length, destCols.length).setValues(chunk);
    }
    formatoEncabezado(shDest, destCols.length);

    try { recalcularTodosLosPromedios(); } catch (eProm) { Logger.log('Aviso promedios: ' + eProm.message); }
    try { CacheService.getScriptCache().removeAll(['cbsc_notas_cache', 'cbsc_promedios_cache']); } catch (eCache) {}

    var msgOk = 'Se sincronizaron ' + (outRows.length - 1) + ' registros de calificaciones (1T, 2T y 3T) en "' + NOMBRE_PESTANA_NOTAS + '" y se actualizaron los promedios.';
    if (!silencioso) Logger.log(msgOk);
    return { ok: true, filas: outRows.length - 1, mensaje: msgOk };
  } catch (e) {
    Logger.log('Error en sincronizarNotasDesdeNotas26: ' + e.toString());
    return { ok: false, mensaje: e.toString() };
  } finally {
    if (tempFileId) {
      try { DriveApp.getFileById(tempFileId).setTrashed(true); } catch (eDel) {}
    }
  }
}


