/**
 * ============================================================================
 * SISTEMA INTEGRADO DE CONVIVENCIA ESCOLAR Y SOCIOMETRÍA (ARS) - CBSC 2026
 * Archivo: Código.js
 * 
 * Controlador Web App, Enrutador y Endpoints RPC para la Interfaz Humana.
 * ============================================================================
 */

/**
 * Punto de entrada para la Web App.
 */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var emailSesion = "";
  try { emailSesion = Session.getActiveUser().getEmail(); } catch(eSes) {}
  if (!emailSesion && p) {
    emailSesion = p.email || p.user || p.correo || "";
  }
  emailSesion = String(emailSesion || "").trim().toLowerCase();
  var esDominioInstitucional = emailSesion.indexOf("@colegiobritanico.edu.bo") !== -1 || emailSesion.indexOf("@britanico.edu.bo") !== -1;
  var esSuperAdmin = emailSesion === "personal.05@tu-colegio.edu.bo" ||
                     emailSesion === "personal.06@tu-colegio.edu.bo" ||
                     emailSesion === "direccion@tu-colegio.edu.bo";

  if (!emailSesion || (!esDominioInstitucional && !esSuperAdmin)) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        "Convivencia Escolar y Sociometría ARS",
        "Para acceder al sistema de gestión de convivencia y sociometría escolar, debes conectar tu cuenta institucional @colegiobritanico.edu.bo.",
        emailSesion
      );
    }
  }

  var template = HtmlService.createTemplateFromFile('Index');
  template.etapaInicial = (p.etapa || p.tab || p.page) || "";
  template.vistaInicial = p.view || "";
  return template.evaluate()
    .setTitle('CBSC — Convivencia Escolar y Sociometría ARS')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=1')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Función auxiliar para incluir archivos HTML parciales (CSS, JS).
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Menú contextual en Google Sheets cuando el script corre vinculado a una hoja.
 */
function onOpen() {
  var ui = SpreadsheetApp.getUi();
  ui.createMenu('🤝 Convivencia y Sociometría')
    .addItem('🌐 Abrir Panel Web App', 'abrirModalWebApp')
    .addSeparator()
    .addItem('📥 Escanear Formularios en Drive', 'menuEscanearDrive')
    .addItem('📊 Consolidar Datos en Hoja Actual', 'menuConsolidarHoja')
    .addSeparator()
    .addItem('⚙️ Configuración del Sistema', 'menuConfiguracion')
    .addToUi();
}

function abrirModalWebApp() {
  var html = HtmlService.createTemplateFromFile('Index').evaluate()
    .setWidth(1200)
    .setHeight(800);
  SpreadsheetApp.getUi().showModalDialog(html, 'Panel de Control - Convivencia Escolar');
}

function menuEscanearDrive() {
  var ui = SpreadsheetApp.getUi();
  try {
    var res = escanearCarpetasConvivencia();
    ui.alert('Escaneo Completado', 'Se encontraron ' + res.totalEncontrados + ' cursos/formularios en la carpeta de Drive.', ui.ButtonSet.OK);
  } catch (e) {
    ui.alert('Error', e.message, ui.ButtonSet.OK);
  }
}

function menuConfiguracion() {
  var ui = SpreadsheetApp.getUi();
  var actual = obtenerConfiguracionActual();
  var resp = ui.prompt(
    'Configuración de Gemini API Key',
    'Estado actual: ' + (actual.apiKeyConfigurada ? '✅ Configurada' : '❌ No configurada') + '\n\nIntroduce tu nueva API Key de Google AI Studio (o deja vacío para mantener):',
    ui.ButtonSet.OK_CANCEL
  );

  if (resp.getSelectedButton() === ui.Button.OK && resp.getResponseText().trim() !== '') {
    guardarConfiguracionPropiedades({ apiKey: resp.getResponseText().trim() });
    ui.alert('Configuración', 'API Key guardada exitosamente.', ui.ButtonSet.OK);
  }
}

// ============================================================================
// API ENDPOINTS INVOCABLES DESDE EL FRONTEND (google.script.run)
// ============================================================================

/**
 * Endpoint para obtener el listado de todos los cursos y el estado de sus formularios/hojas.
 */
function apiObtenerCursos() {
  try {
    var res = escanearCarpetasConvivencia();
    var payload = { success: true, data: res };
    return JSON.parse(JSON.stringify(payload));
  } catch (e) {
    Logger.log("Error en apiObtenerCursos: " + e.toString());
    return { success: false, error: e.toString() };
  }
}

/**
 * Endpoint para procesar los datos brutos de una hoja de respuestas de Google Sheets.
 */
function apiProcesarCursoDesdeSheet(sheetId, cursoId, nombreCurso) {
  try {
    var cacheKey = "CBSC_SOCIOMETRIA_" + Utilities.base64Encode(String(sheetId) + "_" + String(cursoId)).replace(/[^a-zA-Z0-9]/g, "");
    try {
      var cached = CacheService.getScriptCache().get(cacheKey);
      if (cached) return JSON.parse(cached);
    } catch(eC) {}

    var ss = SpreadsheetApp.openById(sheetId);
    var hoja = ss.getSheets()[0];
    var valores = hoja.getDataRange().getValues();

    var metricas = procesarDatasetSociometrico(valores, cursoId || nombreCurso);
    var payload = {
      success: true,
      cursoId: cursoId,
      nombreCurso: nombreCurso,
      metricas: metricas
    };
    var jsonRes = JSON.stringify(payload);
    try {
      if (jsonRes.length < 90000) {
        CacheService.getScriptCache().put(cacheKey, jsonRes, 900); // 15 min
      }
    } catch(ePut) {}

    return JSON.parse(jsonRes);
  } catch (e) {
    if (typeof CBSC_Logger !== 'undefined') CBSC_Logger.error("CONVIVENCIA", "PROCESAR_SHEET", e.message, e);
    return { success: false, error: e.toString() };
  }
}

/**
 * Endpoint para generar el borrador del informe mediante Gemini API (Etapa 3 HITL),
 * incorporando directrices y observaciones del evaluador humano.
 */
function apiGenerarBorradorGemini(nombreCurso, metricas, observacionesHumanas) {
  try {
    var prompt = construirPromptDiagnosticoSociometrico(nombreCurso, metricas, observacionesHumanas);
    var respuestaMarkdown = ejecutarLlamadaGemini(prompt);

    var payload = {
      success: true,
      nombreCurso: nombreCurso,
      informeMarkdown: respuestaMarkdown,
      promptUtilizado: prompt
    };
    return JSON.parse(JSON.stringify(payload));
  } catch (e) {
    Logger.log("Error en apiGenerarBorradorGemini: " + e.toString());
    return { success: false, error: e.toString() };
  }
}

/**
 * Endpoint para autorizar y exportar el informe final a Google Docs (Etapa 4 HITL),
 * soportando versionado secuencial de documentos.
 */
function apiExportarInformeADocs(nombreCurso, markdownAprobado, folderId, imagenSociogramaBase64, cursoId, versionNumero) {
  try {
    var resultado = generarInformeGoogleDoc(nombreCurso, markdownAprobado, folderId, imagenSociogramaBase64, cursoId, versionNumero);
    return {
      success: true,
      docId: resultado.docId,
      docUrl: resultado.docUrl,
      nombre: resultado.nombre,
      version: resultado.version,
      versiones: resultado.versiones
    };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Endpoint para integrar las métricas sociométricas a la Base de Datos Holística.
 */
function apiIntegrarBaseDatosTrazabilidad(cursoId, nombreCurso, metricas, idHojaDestino) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { success: false, error: "El sistema se encuentra sincronizando otra integración. Reintente en unos segundos." };
  }
  try {
    var email = "";
    try { email = Session.getActiveUser().getEmail(); } catch(eSes) {}
    if (email && typeof CBSC_VerificarPermiso === 'function') {
      if (!CBSC_VerificarPermiso(email, CBSC_ROLES.GABINETE_PSICOLOGIA) && !CBSC_VerificarPermiso(email, CBSC_ROLES.DIRECTIVO)) {
        return { success: false, error: "Acceso denegado: Se requieren privilegios de Gabinete Psicológico o Dirección." };
      }
    }
    var res = integrarEnBaseDatosHolistica(cursoId, nombreCurso, metricas, idHojaDestino);
    return { success: true, data: res };
  } catch (e) {
    if (typeof CBSC_Logger !== 'undefined') CBSC_Logger.error("CONVIVENCIA", "INTEGRACION_BD", e.message, e);
    return { success: false, error: e.message };
  } finally {
    try { lock.releaseLock(); } catch(eL) {}
  }
}

/**
 * Endpoint para obtener el mapa de estados HITL y avance de etapas.
 */
function apiObtenerEstadoHITL() {
  try {
    return { success: true, data: obtenerEstadoCursosHITL() };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Endpoint para guardar el avance de etapas de un curso.
 */
function apiGuardarEstadoEtapa(cursoId, datosEtapa) {
  try {
    return guardarEstadoCursoHITL(cursoId, datosEtapa);
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Endpoint para obtener el directorio consolidado de estudiantes.
 */
function apiObtenerEstudiantesDirectorio() {
  return apiObtenerDirectorioEstudiantes();
}

/**
 * Endpoint para obtener la configuración del sistema.
 */
function apiObtenerConfiguracion() {
  try {
    return { success: true, data: obtenerConfiguracionActual() };
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Endpoint para guardar la configuración del sistema.
 */
function apiGuardarConfiguracion(config) {
  try {
    var res = guardarConfiguracionPropiedades(config);
    return res;
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Endpoint para sincronizar en lote todos los cursos con respuestas hacia BD_CONVIVENCIA_HOLISTICA.
 */
function apiSincronizarTodosLosCursos() {
  try {
    return sincronizarTodosLosCursosEnLote();
  } catch (e) {
    return { success: false, error: e.message };
  }
}

/**
 * Endpoint para obtener el correo del usuario activo en la sesión Google.
 */
function apiObtenerUsuarioActivo() {
  try {
    var email = Session.getActiveUser().getEmail() || "";
    return { success: true, email: email, esDirectivo: esDirectivoCBSC_(email) };
  } catch(e) {
    return { success: false, email: "", error: e.toString() };
  }
}

/**
 * Endpoint para obtener aulas de Google Classroom y correos de estudiantes de un curso sociométrico.
 */
function apiObtenerDatosDifusionCurso(cursoId, nombreCurso, sheetRespuestasId) {
  try {
    var data = obtenerDatosDifusionCurso(cursoId, nombreCurso, sheetRespuestasId);
    var payload = { success: true, data: data };
    return JSON.parse(JSON.stringify(payload));
  } catch (e) {
    Logger.log("Error en apiObtenerDatosDifusionCurso: " + e.toString());
    return { success: false, error: e.message || e.toString() };
  }
}

/**
 * Endpoint para publicar el cuestionario sociométrico directamente en Google Classroom.
 */
function apiPublicarCuestionarioClassroom(payload) {
  try {
    var res = publicarCuestionarioClassroom(payload);
    return JSON.parse(JSON.stringify(res));
  } catch (e) {
    Logger.log("Error en apiPublicarCuestionarioClassroom: " + e.toString());
    return { success: false, error: e.message || e.toString() };
  }
}

/**
 * Endpoint para enviar el cuestionario sociométrico por correo grupal a los estudiantes del curso.
 */
function apiEnviarCuestionarioCorreoGrupo(payload) {
  try {
    var res = enviarCuestionarioCorreoGrupo(payload);
    return JSON.parse(JSON.stringify(res));
  } catch (e) {
    Logger.log("Error en apiEnviarCuestionarioCorreoGrupo: " + e.toString());
    return { success: false, error: e.message || e.toString() };
  }
}

/**
 * Endpoint para registrar o editar el nombre del Tutor de Curso.
 */
function apiGuardarTutorCurso(cursoId, nombreTutor) {
  try {
    var res = guardarTutorCurso(cursoId, nombreTutor);
    return JSON.parse(JSON.stringify(res));
  } catch (e) {
    Logger.log("Error en apiGuardarTutorCurso: " + e.toString());
    return { success: false, error: e.message || e.toString() };
  }
}



