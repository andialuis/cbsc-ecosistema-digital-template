function obtenerGestionDocs_() {
  return (typeof CBSC_ObtenerGestionActiva === 'function') ? CBSC_ObtenerGestionActiva() : '2027';
}
/**
 * ============================================================================
 * SISTEMA DE GESTIÓN Y ENTREGA DOCUMENTAL DOCENTE - CBSC
 * Archivo: Codigo.js
 * 
 * Normas de Referencia: ISO 9001:2015 (Cláusula 7.5 Información Documentada)
 *                       ISO 15489-1:2016 (Gestión de Documentos / Records Management)
 * Sede: Colegio Británico Santa Cruz - Santa Cruz de la Sierra, Bolivia
 * Zona Horaria: America/La_Paz (UTC-4)
 * ============================================================================
 */

// ============================================================================
// CONSTANTES Y CONFIGURACIÓN GLOBAL
// ============================================================================
var NOMBRE_HOJA_MAESTRA      = 'CBSC_ENTREGA_DOCUMENTOS_' + obtenerGestionDocs_();
var HOJA_DOCUMENTOS          = 'DOCUMENTOS_ENTREGAS';
var HOJA_PLAZOS              = 'CATALOGO_PLAZOS';
var HOJA_AUDITORIA           = 'AUDITORIA_LOG';
var HOJA_CONVOCATORIAS       = 'CONVOCATORIAS_PROGRAMADAS';
var VERSION_APP              = '2.0.0 (ISO 9001/15489)';
var TIMEZONE                 = 'America/La_Paz';
var NOMBRE_CARPETA_DRIVE     = 'CBSC_ENTREGAS_DOCUMENTALES_' + obtenerGestionDocs_();

// Padrón Central CBSC (Single Source of Truth)
var PADRON_SPREADSHEET_ID    = 'TU_GOOGLE_ID_AQUI';

// Supervisores y Directores con rol de Revisión / Aprobación
var DIRECTIVOS_EMAILS = [
  'personal.05@tu-colegio.edu.bo',
  'personal.06@tu-colegio.edu.bo',
  'personal.07@tu-colegio.edu.bo',
  'direccion@tu-colegio.edu.bo',
  'direccion_academica@tu-colegio.edu.bo',
  'coordinacion_secundaria@tu-colegio.edu.bo',
  'coordinacion_primaria@tu-colegio.edu.bo',
  'coordinacion_inicial@tu-colegio.edu.bo',
  'personal.08@tu-colegio.edu.bo',
  'personal.09@tu-colegio.edu.bo',
  'personal.10@tu-colegio.edu.bo',
  'personal.11@tu-colegio.edu.bo',
  'personal.12@tu-colegio.edu.bo',
  'personal.13@tu-colegio.edu.bo',
  'admin@tu-colegio.edu.bo'
];

// ============================================================================
// ENRUTADOR WEB APP
// ============================================================================
function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    var emailSesion = "";
    try { emailSesion = Session.getActiveUser().getEmail(); } catch(eSes) {}
    if (!emailSesion && p) {
      emailSesion = p.email || p.user || p.correo || "";
    }
    emailSesion = String(emailSesion || "").trim().toLowerCase();
    var esDominioInstitucional = emailSesion.emailSesion.indexOf("@tu-colegio.edu.bo") !== -1;
    var esSuperAdmin = emailSesion === "personal.05@tu-colegio.edu.bo" || 
                       emailSesion === "personal.06@tu-colegio.edu.bo" || 
                       emailSesion === "direccion@tu-colegio.edu.bo";

    if (!emailSesion || (!esDominioInstitucional && !esSuperAdmin)) {
      if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
        return CBSC_Auth_renderAccesoDenegado(
          "CBSC — Gestión Documental Docente ISO",
          "Para acceder al Sistema de Gestión Documental Docente, debes conectar tu cuenta institucional @tu-colegio.edu.bo.",
          emailSesion
        );
      }
    }

    var template = HtmlService.createTemplateFromFile('DocumentosApp');
    template.pagina        = p.tab || p.page || p.view || 'entrega';
    template.version       = VERSION_APP;
    template.usuarioEmail  = normalizarEmail_(emailSesion || Session.getActiveUser().getEmail());

    var SCRIPT_URL = ScriptApp.getService().getUrl();
    var rawHtml = template.evaluate().getContent();
    var patchedHtml = rawHtml.replace(
      '</head>',
      '<script>var CBSC_SCRIPT_URL = "' + SCRIPT_URL + '";</script></head>'
    );

    return HtmlService.createHtmlOutput(patchedHtml)
      .setTitle('CBSC — Gestión Documental Docente ISO')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif;color:red;">Error al cargar: ' + err.message + '</p>');
  }
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ============================================================================
// UTILIDADES PRIVADAS — Estandarizadas vía CBSC_Utils.js (ARQ-001)
// normalizarEmail_, esDirectivo_, ahoraEnSCZ_, hoyFechaSCZ_ se consumen desde CBSC_Utils.js
// ============================================================================

/**
 * Control de acceso estricto a Convocatorias Oficiales:
 * Exclusivo para Administradores, Directores y Secretarias.
 */
function esAdminDirectorSecretaria_(email) {
  if (!email) return false;
  var norm = normalizarEmailInstitucional_(email);
  if (norm.indexOf('rcrd.03') !== -1 ||
      norm.indexOf('admin') !== -1 ||
      norm.indexOf('direccion') !== -1 ||
      norm.indexOf('director') !== -1 ||
      norm.indexOf('coordinacion') !== -1 ||
      norm.indexOf('secretaria') !== -1 ||
      norm.indexOf('secretario') !== -1) {
    return true;
  }
  if (typeof DIRECTIVOS_EMAILS_CANONICOS !== 'undefined') {
    if (DIRECTIVOS_EMAILS_CANONICOS.some(function(d) { return normalizarEmailInstitucional_(d) === norm; })) {
      return true;
    }
  }
  if (typeof DIRECTIVOS_EMAILS !== 'undefined') {
    if (DIRECTIVOS_EMAILS.some(function(d) { return normalizarEmailInstitucional_(d) === norm; })) {
      return true;
    }
  }
  return false;
}

/**
 * Control de acceso estricto al Panel de Revisión Directiva:
 * Exclusivo para: Directores, Administradores, Secretarías, Psicólogos y Psicopedagogos.
 */
function esAutorizadoRevisionDirectiva_(email) {
  if (!email) return false;
  var norm = normalizarEmailInstitucional_(email);
  if (norm.indexOf('rcrd.03') !== -1 ||
      norm.indexOf('admin') !== -1 ||
      norm.indexOf('direccion') !== -1 ||
      norm.indexOf('director') !== -1 ||
      norm.indexOf('coordinacion') !== -1 ||
      norm.indexOf('secretaria') !== -1 ||
      norm.indexOf('secretario') !== -1 ||
      norm.indexOf('psicolog') !== -1 ||     // psicologo, psicologa, psicologia
      norm.indexOf('psicopedagog') !== -1) { // psicopedagogo, psicopedagoga, psicopedagogia
    return true;
  }
  if (typeof DIRECTIVOS_EMAILS_CANONICOS !== 'undefined') {
    if (DIRECTIVOS_EMAILS_CANONICOS.some(function(d) { return normalizarEmailInstitucional_(d) === norm; })) {
      return true;
    }
  }
  if (typeof DIRECTIVOS_EMAILS !== 'undefined') {
    if (DIRECTIVOS_EMAILS.some(function(d) { return normalizarEmailInstitucional_(d) === norm; })) {
      return true;
    }
  }
  // Consultar padrón central por rol/cargo institucional
  try {
    var ssPadron = SpreadsheetApp.openById(PADRON_SPREADSHEET_ID);
    var shPadron = ssPadron.getSheets()[0];
    var dataPadron = shPadron.getDataRange().getValues();
    if (dataPadron.length > 1) {
      var hdrs = dataPadron[0].map(function(h) { return String(h).trim().toUpperCase(); });
      var iEmail = hdrs.indexOf('EMAIL') !== -1 ? hdrs.indexOf('EMAIL') : (hdrs.indexOf('CORREO') !== -1 ? hdrs.indexOf('CORREO') : -1);
      var iRol = hdrs.indexOf('ROL') !== -1 ? hdrs.indexOf('ROL') : (hdrs.indexOf('CARGO') !== -1 ? hdrs.indexOf('CARGO') : (hdrs.indexOf('AREA') !== -1 ? hdrs.indexOf('AREA') : -1));
      if (iEmail !== -1 && iRol !== -1) {
        for (var r = 1; r < dataPadron.length; r++) {
          if (normalizarEmailInstitucional_(String(dataPadron[r][iEmail] || '')) === norm) {
            var rolStr = String(dataPadron[r][iRol] || '').toLowerCase();
            if (rolStr.indexOf('director') !== -1 ||
                rolStr.indexOf('admin') !== -1 ||
                rolStr.indexOf('secretar') !== -1 ||
                rolStr.indexOf('psicol') !== -1 ||
                rolStr.indexOf('psicopedagog') !== -1 ||
                rolStr.indexOf('coordin') !== -1) {
              return true;
            }
          }
        }
      }
    }
  } catch(ePadron) {}

  return false;
}

/**
 * Obtiene o crea la Hoja de Cálculo Maestra de Entregas Documentales.
 */
function obtenerHojaMaestra_() {
  var props = PropertiesService.getScriptProperties();
  var ss;
  if (typeof CBSC_ResolverIDRecurso === 'function') {
    var idRes = CBSC_ResolverIDRecurso('ENTREGA_DOCUMENTOS_DB', '');
    if (idRes && idRes !== 'TU_GOOGLE_ID_AQUI') {
      try {
        ss = SpreadsheetApp.openById(idRes);
        return ss;
      } catch(eRes) {}
    }
  }
  var ssId  = props.getProperty('DOCS_SS_ID');

  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
      return ss;
    } catch(e) {
      // Recrear si fue borrada
    }
  }

  // Buscar si ya existe en Drive
  var archivos = DriveApp.getFilesByName(NOMBRE_HOJA_MAESTRA);
  if (archivos.hasNext()) {
    ss = SpreadsheetApp.open(archivos.next());
    props.setProperty('DOCS_SS_ID', ss.getId());
    return ss;
  }

  // Crear nueva hoja maestra
  ss = SpreadsheetApp.create(NOMBRE_HOJA_MAESTRA);
  props.setProperty('DOCS_SS_ID', ss.getId());
  inicializarEstructura_(ss);
  return ss;
}

/**
 * Inicializa las 3 pestañas requeridas con formato ejecutivo CBSC.
 */
function inicializarEstructura_(ss) {
  // 1. Pestaña de Entregas Documentales
  var hojaDocs = ss.getSheetByName(HOJA_DOCUMENTOS) || ss.insertSheet(HOJA_DOCUMENTOS);
  var cabecerasDocs = [
    'ID_ENTREGA',           // 1. Correlativo interno
    'CODIGO_ISO',           // 2. Codificación normalizada ISO
    'FECHA_ENTREGA',        // 3. Marca de tiempo SCZ
    'NIVEL',                // 4. Inicial, Primaria, Secundaria
    'TIPO_DOCUMENTO',       // 5. PDC, PDB, Informe, Registro, Examen, Diagnóstico, Acta
    'TITULO',               // 6. Título descriptivo
    'TRIMESTRE',            // 7. 1er Trimestre, 2do Trimestre, 3er Trimestre, Anual
    'MATERIA',              // 8. Área de conocimiento
    'CURSO',                // 9. Grado / Paralelo
    'DOCENTE_NOMBRE',       // 10. Nombre completo
    'DOCENTE_EMAIL',        // 11. Correo @tu-colegio.edu.bo
    'ARCHIVO_URL',          // 12. Enlace en Google Drive
    'ARCHIVO_NOMBRE',       // 13. Nombre físico del archivo
    'VERSION',              // 14. v1.0, v1.1, etc.
    'ESTADO',               // 15. ENTREGADO, EN_REVISION, OBSERVADO, APROBADO
    'FECHA_LIMITE',         // 16. Plazo oficial fijado por Dirección
    'CUMPLIMIENTO',         // 17. A_TIEMPO, CON_RETRASO, FUERA_DE_PLAZO
    'REVISOR_EMAIL',        // 18. Revisor directivo asignado
    'FECHA_REVISION',       // 19. Fecha de dictamen
    'FEEDBACK_OBSERVACION', // 20. Retroalimentación pedagógica
    'HASH_ACUSE',           // 21. Código de verificación digital (No repudio)
    'ACTIVO'                // 22. Estado lógico
  ];
  hojaDocs.clear();
  hojaDocs.appendRow(cabecerasDocs);
  hojaDocs.setFrozenRows(1);
  hojaDocs.getRange(1, 1, 1, cabecerasDocs.length)
    .setBackground('#0A2540')
    .setFontColor('#D4AF37')
    .setFontWeight('bold')
    .setFontFamily('Outfit');

  // Sembrar registros iniciales de demostración
  var hoyStr = ahoraEnSCZ_();
  hojaDocs.appendRow([
    'ENT-' + obtenerGestionDocs_() + '-0001',
    'CBSC-GD-SEC-PDC-' + obtenerGestionDocs_() + '-0001',
    hoyStr,
    'Secundaria',
    'PDC',
    'Plan de Desarrollo Curricular - Matemática 3ro de Secundaria',
    '1er Trimestre',
    'Matemática',
    '3ro Secundaria A y B',
    'Prof. Carlos Suárez Justiniano',
    'personal.72@tu-colegio.edu.bo',
    'https://drive.google.com',
    'CBSC_PDC_Matematica_3roSec_' + obtenerGestionDocs_() + '.pdf',
    'v1.0',
    'APROBADO',
    obtenerGestionDocs_() + '-03-10',
    'A_TIEMPO',
    'direccion.secundaria@tu-colegio.edu.bo',
    hoyStr,
    'Planificación validada y aprobada con excelencia pedagógica. Excelente articulación DUA.',
    'SHA256-DEMO-ACUSE-001',
    'SÍ'
  ]);
  hojaDocs.appendRow([
    'ENT-' + obtenerGestionDocs_() + '-0002',
    'CBSC-GD-PRI-REG-' + obtenerGestionDocs_() + '-0002',
    hoyStr,
    'Primaria',
    'REG',
    'Registro Pedagógico Inicial - Lenguaje 5to Primaria',
    '1er Trimestre',
    'Lenguaje y Comunicación',
    '5to Primaria A',
    'Lic. Andrea Morales Vaca',
    'personal.71@tu-colegio.edu.bo',
    'https://drive.google.com',
    'CBSC_Registro_Lenguaje_5toPri_' + obtenerGestionDocs_() + '.xlsx',
    'v1.0',
    'ENTREGADO',
    obtenerGestionDocs_() + '-05-05',
    'A_TIEMPO',
    '',
    '',
    '',
    'SHA256-DEMO-ACUSE-002',
    'SÍ'
  ]);

  // 2. Pestaña de Plazos y Convocatorias
  var hojaPlazos = ss.getSheetByName(HOJA_PLAZOS) || ss.insertSheet(HOJA_PLAZOS);
  var cabecerasPlazos = [
    'ID_PLAZO', 'TITULO_CONVOCATORIA', 'TIPO_DOCUMENTO', 'NIVEL', 'TRIMESTRE', 'FECHA_LIMITE', 'ACTIVO', 'DESCRIPCION'
  ];
  hojaPlazos.clear();
  hojaPlazos.appendRow(cabecerasPlazos);
  hojaPlazos.setFrozenRows(1);
  hojaPlazos.getRange(1, 1, 1, cabecerasPlazos.length)
    .setBackground('#0A2540')
    .setFontColor('#D4AF37')
    .setFontWeight('bold');

  // Pre-poblar plazos del Ciclo 2026 estándar
  var plazosIniciales = [
    ['PLZ-' + obtenerGestionDocs_() + '-01', 'Entrega de Evaluaciones Diagnósticas Iniciales', 'DIA', 'TODOS', '1er Trimestre', obtenerGestionDocs_() + '-02-28', 'SÍ', 'Diagnóstico pedagógico y de convivencia de inicio de gestión'],
    ['PLZ-' + obtenerGestionDocs_() + '-02', 'Planes de Desarrollo Curricular (PDC) - Trimestre 1', 'PDC', 'TODOS', '1er Trimestre', obtenerGestionDocs_() + '-03-10', 'SÍ', 'Planificación curricular con adaptaciones DUA'],
    ['PLZ-' + obtenerGestionDocs_() + '-03', 'Baterías de Exámenes y Rúbricas - Trimestre 1', 'EXA', 'SECUNDARIA', '1er Trimestre', obtenerGestionDocs_() + '-04-15', 'SÍ', 'Pruebas sumativas y criterios de evaluación'],
    ['PLZ-' + obtenerGestionDocs_() + '-04', 'Registros Pedagógicos y Notas Parciales T1', 'REG', 'TODOS', '1er Trimestre', obtenerGestionDocs_() + '-05-05', 'SÍ', 'Cuaderno pedagógico digital con dimensiones SER/SABER/HACER/DECIDIR'],
    ['PLZ-' + obtenerGestionDocs_() + '-05', 'Informes Pedagógicos y Actas de Trimestre 1', 'INF', 'TODOS', '1er Trimestre', obtenerGestionDocs_() + '-05-15', 'SÍ', 'Informe cuali-cuantitativo de avance y casos especiales']
  ];
  for (var p = 0; p < plazosIniciales.length; p++) {
    hojaPlazos.appendRow(plazosIniciales[p]);
  }

  // 3. Pestaña de Auditoría
  var hojaAudit = ss.getSheetByName(HOJA_AUDITORIA) || ss.insertSheet(HOJA_AUDITORIA);
  var cabecerasAudit = ['TIMESTAMP', 'USUARIO', 'ACCION', 'DETALLE'];
  hojaAudit.clear();
  hojaAudit.appendRow(cabecerasAudit);
  hojaAudit.setFrozenRows(1);
  hojaAudit.getRange(1, 1, 1, cabecerasAudit.length)
    .setBackground('#0A2540')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');

  // Eliminar Hoja1 genérica si existe
  var hojaDefecto = ss.getSheetByName('Hoja1');
  if (hojaDefecto && ss.getSheets().length > 1) {
    try { ss.deleteSheet(hojaDefecto); } catch(e) {}
  }
}

/**
 * Obtiene o crea la carpeta de Drive para almacenamiento ordenado.
 */
function obtenerCarpetaDestino_(nivel, docenteNombre, tipoDoc) {
  // Soporte Fase 2: Shared Drive institucional contra saturación de cuota del deployer
  var rootFolder = CBSC_Drive_obtenerCarpetaRaiz_(NOMBRE_CARPETA_DRIVE);

  // Subcarpeta Nivel
  var nivelClean = nivel || 'General';
  var subNivel = null;
  var itNivel = rootFolder.getFoldersByName(nivelClean);
  if (itNivel.hasNext()) subNivel = itNivel.next();
  else subNivel = rootFolder.createFolder(nivelClean);

  // Subcarpeta Docente
  var docClean = (docenteNombre || 'Docente').replace(/[\\/:*?"<>|]/g, '_');
  var subDoc = null;
  var itDoc = subNivel.getFoldersByName(docClean);
  if (itDoc.hasNext()) subDoc = itDoc.next();
  else subDoc = subNivel.createFolder(docClean);

  return subDoc;
}

/**
 * Genera un código de registro ISO único: CBSC-GD-[NIVEL]-[TIPO]-2026-NNNN
 */
function generarCodigoISO_(ss, nivel, tipoDoc) {
  var hoja = ss.getSheetByName(HOJA_DOCUMENTOS);
  var numFilas = hoja.getLastRow();
  var correlativo = 1;
  if (numFilas > 1) {
    correlativo = numFilas; // Fila 2 = 1, Fila 3 = 2, etc.
  }
  var correlativoStr = ('0000' + correlativo).slice(-4);
  var nCode = (nivel || 'GEN').substring(0, 3).toUpperCase();
  var tCode = (tipoDoc || 'DOC').toUpperCase();
  return 'CBSC-GD-' + nCode + '-' + tCode + '-' + obtenerGestionDocs_() + '-' + correlativoStr;
}

/**
 * Genera un hash criptográfico SHA-256 corto para el acuse de entrega (no repudio).
 */
function generarHashAcuse_(codigoISO, email, timestamp) {
  var raw = codigoISO + '|' + email + '|' + timestamp + '|CBSC' + obtenerGestionDocs_();
  var signature = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, raw);
  var hash = '';
  for (var i = 0; i < 8; i++) {
    var byteVal = signature[i];
    if (byteVal < 0) byteVal += 256;
    var byteHex = byteVal.toString(16);
    hash += (byteHex.length === 1 ? '0' : '') + byteHex;
  }
  return 'ACUSE-' + hash.toUpperCase();
}

function registrarAuditoria_(ss, email, accion, detalle) {
  try {
    var hoja = ss.getSheetByName(HOJA_AUDITORIA);
    if (!hoja) return;
    hoja.appendRow([ahoraEnSCZ_(), email, accion, detalle]);
  } catch(e) {}
}

// ============================================================================
// ENDPOINTS RPC PÚBLICOS
// ============================================================================

/**
 * Inicialización de la SPA: Retorna usuario, rol, convocatorias/plazos y métricas.
 */
function obtenerDatosIniciales(emailForzado) {
  try {
    var email = normalizarEmail_(emailForzado || Session.getActiveUser().getEmail());
    var puedeRevisar = esAutorizadoRevisionDirectiva_(email);
    var puedeProgramar = esAdminDirectorSecretaria_(email);
    var ss    = obtenerHojaMaestra_();
    
    // Obtener catálogo de plazos activos desde HOJA_PLAZOS
    var shPlazos = ss.getSheetByName(HOJA_PLAZOS);
    var dataPlazos = shPlazos ? shPlazos.getDataRange().getValues() : [[]];
    var plazos = [];
    for (var i = 1; i < dataPlazos.length; i++) {
      var r = dataPlazos[i];
      if (String(r[6]).toUpperCase() === 'SÍ' || String(r[6]).toUpperCase() === 'SI') {
        plazos.push({
          id: r[0],
          titulo: r[1],
          tipo: r[2],
          nivel: r[3],
          trimestre: r[4],
          fechaLimite: Utilities.formatDate(new Date(r[5]), TIMEZONE, 'yyyy-MM-dd'),
          descripcion: r[7],
          aceptaTardia: true,
          diasTolerancia: 3
        });
      }
    }

    // Agregar también convocatorias activas de HOJA_CONVOCATORIAS
    try {
      var shConv = ss.getSheetByName(HOJA_CONVOCATORIAS);
      if (shConv) {
        var dataConv = shConv.getDataRange().getValues();
        for (var c = 1; c < dataConv.length; c++) {
          var cr = dataConv[c];
          if (!cr[0]) continue;
          var activa = String(cr[12]).toUpperCase() === 'SÍ' || String(cr[12]).toUpperCase() === 'SI';
          if (!activa) continue;
          var fl = '';
          try { fl = Utilities.formatDate(new Date(cr[6]), TIMEZONE, 'yyyy-MM-dd'); } catch(eDate) { fl = String(cr[6]); }
          var cAcepta = cr[15] !== undefined ? (String(cr[15]).toUpperCase() === 'SÍ' || String(cr[15]).toUpperCase() === 'SI' || String(cr[15]).toUpperCase() === 'TRUE') : true;
          var cTol = cr[16] !== undefined ? (parseInt(cr[16]) || 0) : 3;
          plazos.push({
            id: cr[0],
            titulo: cr[1],
            tipo: cr[3],
            nivel: cr[4],
            trimestre: cr[5],
            fechaLimite: fl,
            descripcion: cr[2],
            aceptaTardia: cAcepta,
            diasTolerancia: cTol
          });
        }
      }
    } catch(eC) {}

    return {
      ok: true,
      email: email,
      esDirectivo: puedeRevisar,
      puedeRevisarDirectivo: puedeRevisar,
      puedeProgramarConvocatorias: puedeProgramar,
      esAdminDirectorSecretaria: puedeProgramar,
      plazosActivos: plazos,
      ahoraSCZ: ahoraEnSCZ_(),
      version: VERSION_APP
    };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Registra formalmente una entrega de documento con carga a Google Drive.
 * @param {Object} payload Metadatos del documento y contenido en Base64 o Drive URL
 */
function registrarEntregaDocumental(payload) {
  var lock = LockService.getScriptLock();
  var lockAdquirido = false;
  try {
    if (!payload) throw new Error('No se recibieron datos.');

    // Bloqueo atómico contra colisiones de código ISO y appendRow concurrentes
    lockAdquirido = lock.tryLock(20000);
    if (!lockAdquirido) {
      throw new Error('El sistema documental está registrando otra entrega en este momento. Por favor reintente en unos segundos.');
    }

    var ss = obtenerHojaMaestra_();
    var hoja = ss.getSheetByName(HOJA_DOCUMENTOS);
    // FIX SEC-003: ignorar payload.docenteEmail — siempre usar la sesion activa del servidor
    // para prevenir suplantacion de identidad entre docentes
    var email = normalizarEmail_(Session.getActiveUser().getEmail());
    var ahora = ahoraEnSCZ_();
    var hoy   = hoyFechaSCZ_();

    // Estandarización institucional CBSC: nombres en MAYÚSCULAS y no vacíos
    var nombreDocente = CBSC_formatearNombreMayusculas(payload.docenteNombre, email);
    payload.docenteNombre = nombreDocente;

    // Validaciones mínimas de integridad documental (ISO 9001)
    if (!payload.tipoDoc) throw new Error('El tipo de documento es obligatorio.');
    if (!payload.titulo) throw new Error('El título del documento es obligatorio.');
    if (!payload.nivel) throw new Error('El nivel educativo es obligatorio.');
    if (!payload.materia) throw new Error('La materia o área es obligatoria.');

    // Modalidad de entrega: DIGITAL, IMPRESO o MIXTO
    var modalidad = (payload.modalidad || 'DIGITAL').toUpperCase();
    if (modalidad !== 'IMPRESO' && modalidad !== 'MIXTO') modalidad = 'DIGITAL';

    // Procesar archivo adjunto
    var archivoUrl = payload.archivoUrl || '';
    var archivoNombre = payload.archivoNombre || (modalidad === 'IMPRESO' ? 'Ejemplar Impreso / Carpeta Física' : 'Documento_CBSC.pdf');

    if (payload.archivoBase64 && payload.archivoNombre) {
      try {
        var bytes = Utilities.base64Decode(payload.archivoBase64);
        var blob = Utilities.newBlob(bytes, payload.mimeType || 'application/pdf', payload.archivoNombre);
        var carpeta = obtenerCarpetaDestino_(payload.nivel, payload.docenteNombre, payload.tipoDoc);
        var file = carpeta.createFile(blob);
        file.setDescription('Entrega documental CBSC Ciclo ' + obtenerGestionDocs_() + '. Docente: ' + payload.docenteNombre + ' | Modalidad: ' + modalidad);
        archivoUrl = file.getUrl();
        archivoNombre = file.getName();
      } catch(eDrive) {
        console.warn('Error al guardar en Drive:', eDrive);
      }
    } else if (modalidad === 'IMPRESO' && !archivoUrl) {
      archivoUrl = 'ENTREGA_FISICA_SECRETARIA';
      archivoNombre = 'Ejemplar Impreso / Carpeta Física en Secretaría';
    }

    // Calcular cumplimiento de plazo vs fecha límite y validar política de tolerancia
    var cumplimiento = 'A_TIEMPO';
    if (payload.fechaLimite) {
      if (hoy > payload.fechaLimite) {
        var hoyDate = new Date(hoy);
        var limDate = new Date(payload.fechaLimite);
        var diffDias = Math.max(1, Math.ceil((hoyDate - limDate) / (1000 * 60 * 60 * 24)));

        // Buscar política de la convocatoria si existe
        var aceptaTardia = true;
        var diasTolerancia = 3;
        var tituloRef = payload.titulo;

        try {
          var shConvRef = ss.getSheetByName(HOJA_CONVOCATORIAS);
          if (shConvRef) {
            var dataCRef = shConvRef.getDataRange().getValues();
            for (var k = 1; k < dataCRef.length; k++) {
              var crf = dataCRef[k];
              if (!crf[0]) continue;
              var matchId = payload.idConvocatoria && String(crf[0]) === String(payload.idConvocatoria);
              var matchClave = (String(crf[3]) === String(payload.tipoDoc)) &&
                               (String(crf[4]) === String(payload.nivel) || String(crf[4]) === 'TODOS') &&
                               (String(crf[5]) === String(payload.trimestre));
              if (matchId || matchClave) {
                tituloRef = crf[1];
                if (crf[15] !== undefined) {
                  var sAcep = String(crf[15]).toUpperCase();
                  aceptaTardia = (sAcep === 'SÍ' || sAcep === 'SI' || sAcep === 'TRUE');
                }
                if (crf[16] !== undefined) {
                  diasTolerancia = parseInt(crf[16]) || 0;
                }
                break;
              }
            }
          }
        } catch(eBusq) {}

        if (!aceptaTardia) {
          throw new Error('La convocatoria "' + tituloRef + '" venció el ' + payload.fechaLimite + ' y la Dirección ha dispuesto que NO se admiten entregas fuera de fecha.');
        }

        if (diffDias > diasTolerancia) {
          throw new Error('El plazo de entrega para "' + tituloRef + '" venció el ' + payload.fechaLimite + '. Se otorgó una tolerancia máxima de ' + diasTolerancia + ' día(s) que expiró hace ' + (diffDias - diasTolerancia) + ' día(s). La entrega se encuentra cerrada definitivamente.');
        }

        cumplimiento = 'CON_RETRASO (Tolerancia: Día ' + diffDias + ' de ' + diasTolerancia + ')';
      }
    }

    var idEntrega   = 'DOC-' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd-HHmmss');
    var codigoISO   = generarCodigoISO_(ss, payload.nivel, payload.tipoDoc);
    var hashAcuse   = generarHashAcuse_(codigoISO, email, ahora);
    var versionDoc  = payload.version || 'v1.0';

    // Asegurar encabezado de modalidad en columna 23 si es necesario
    try {
      if (hoja.getLastColumn() < 23) {
        hoja.getRange(1, 23).setValue('MODALIDAD').setBackground('#0A2540').setFontColor('#D4AF37').setFontWeight('bold');
      }
    } catch(eHdr) {}

    var fila = [
      idEntrega,
      codigoISO,
      ahora,
      payload.nivel,
      payload.tipoDoc,
      payload.titulo,
      payload.trimestre || '1er Trimestre',
      payload.materia,
      payload.curso || 'Todos',
      payload.docenteNombre || 'Docente CBSC',
      email,
      archivoUrl,
      archivoNombre,
      versionDoc,
      'ENTREGADO',
      payload.fechaLimite || '',
      cumplimiento,
      '',              // Revisor (pendiente)
      '',              // Fecha revisión (pendiente)
      '',              // Observaciones (pendiente)
      hashAcuse,
      'SÍ',            // ACTIVO
      modalidad        // 23. MODALIDAD (DIGITAL, IMPRESO, MIXTO)
    ];

    hoja.appendRow(fila);
    SpreadsheetApp.flush();
    registrarAuditoria_(ss, email, 'ENTREGA_DOCUMENTO', codigoISO + ' | ' + payload.titulo + ' | ' + modalidad);

    // Color condicional por cumplimiento
    var filaNum = hoja.getLastRow();
    var colorFondo = (cumplimiento === 'FUERA_DE_PLAZO') ? '#FEF2F2' : '#F0FDF4';
    hoja.getRange(filaNum, 1, 1, fila.length).setBackground(colorFondo);

    return {
      ok: true,
      idEntrega: idEntrega,
      codigoISO: codigoISO,
      hashAcuse: hashAcuse,
      cumplimiento: cumplimiento,
      modalidad: modalidad,
      archivoUrl: archivoUrl,
      mensaje: 'Documento registrado (' + modalidad + ') y archivado conforme a norma ISO.'
    };
  } catch(e) {
    return { ok: false, error: e.message };
  } finally {
    if (lockAdquirido) {
      try { lock.releaseLock(); } catch(eLock) {}
    }
  }
}

/**
 * Consulta las entregas del docente activo con métricas ISO 9001 y estatus de reconocimiento de fin de año.
 */
function obtenerMisEntregas(emailSolicitado) {
  try {
    var email = normalizarEmail_(emailSolicitado || Session.getActiveUser().getEmail());
    var ss = obtenerHojaMaestra_();
    var hoja = ss.getSheetByName(HOJA_DOCUMENTOS);
    var data = hoja ? hoja.getDataRange().getValues() : [];
    
    if (data.length < 2) {
      return {
        ok: true,
        entregas: [],
        metricas: {
          total: 0,
          aprobados: 0,
          observados: 0,
          enRevision: 0,
          aTiempo: 0,
          conRetraso: 0,
          tasaPuntualidad: 100,
          tasaAprobacion: 100,
          distintivo: '🌟 Docente CBSC ' + obtenerGestionDocs_(),
          reconocimientoFinAno: {
            clasificadoCarta: false,
            clasificadoDiploma: false,
            tipoReconocimiento: 'EN_CAMINO',
            pct: 0,
            esDiciembre: false,
            faltanPuntosCarta: 90
          }
        }
      };
    }

    var entregas = [];
    var totalDocs = 0;
    var aprobados = 0;
    var observados = 0;
    var enRevision = 0;
    var aTiempo = 0;
    var conRetraso = 0;

    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      if (!r || !r[0]) continue;
      var docEmail = normalizarEmail_(r[10]);

      // "Mis Entregas" siempre filtra estrictamente por el email del docente
      if (email && docEmail !== email) continue;

      totalDocs++;
      var est = String(r[14] || '').toUpperCase();
      if (est === 'APROBADO') aprobados++;
      else if (est === 'OBSERVADO') observados++;
      else if (est === 'EN_REVISION') enRevision++;

      var comp = String(r[16] || '').toUpperCase();
      if (comp === 'A_TIEMPO') aTiempo++;
      else conRetraso++;

      var fechaStr = '';
      try {
        fechaStr = (r[2] instanceof Date) ? Utilities.formatDate(r[2], TIMEZONE, 'yyyy-MM-dd HH:mm:ss') : String(r[2] || '');
      } catch(eF) { fechaStr = String(r[2] || ''); }

      var fechaRevStr = '';
      try {
        fechaRevStr = (r[18] instanceof Date) ? Utilities.formatDate(r[18], TIMEZONE, 'yyyy-MM-dd HH:mm:ss') : String(r[18] || '');
      } catch(eFr) { fechaRevStr = String(r[18] || ''); }

      entregas.push({
        id: r[0],
        codigoISO: r[1],
        fechaEntrega: fechaStr,
        nivel: r[3],
        tipoDoc: r[4],
        titulo: r[5],
        trimestre: r[6],
        materia: r[7],
        curso: r[8],
        docenteNombre: CBSC_formatearNombreMayusculas(r[9], r[10]),
        docenteEmail: r[10],
        archivoUrl: r[11],
        archivoNombre: r[12],
        version: r[13],
        estado: r[14],
        fechaLimite: r[15],
        cumplimiento: r[16],
        revisorEmail: r[17],
        fechaRevision: fechaRevStr,
        observaciones: r[19],
        hashAcuse: r[20],
        modalidad: r[22] || 'DIGITAL'
      });
    }

    var tasaPuntualidad = totalDocs > 0 ? Math.round((aTiempo / totalDocs) * 100) : 100;
    var tasaAprobacion = totalDocs > 0 ? Math.round((aprobados / totalDocs) * 100) : 100;

    var hoy = new Date();
    var esDiciembre = (hoy.getMonth() === 11);
    var clasificadoDiploma = (tasaPuntualidad === 100 && totalDocs >= 1);
    var clasificadoCarta = (tasaPuntualidad >= 90 && !clasificadoDiploma && totalDocs >= 1);
    var tipoRecon = clasificadoDiploma ? 'DIPLOMA_EXCELENCIA' : (clasificadoCarta ? 'CARTA_CUMPLIMIENTO' : 'EN_CAMINO');

    var metricas = {
      total: totalDocs,
      aprobados: aprobados,
      observados: observados,
      enRevision: enRevision,
      aTiempo: aTiempo,
      conRetraso: conRetraso,
      tasaPuntualidad: tasaPuntualidad,
      tasaAprobacion: tasaAprobacion,
      distintivo: clasificadoDiploma ? '🌟 Docente de Honor CBSC (100% Puntualidad)' : (clasificadoCarta ? '⭐ Docente Destacado (Puntualidad ≥90%)' : '🚀 En Ruta de Excelencia'),
      reconocimientoFinAno: {
        clasificadoCarta: clasificadoCarta,
        clasificadoDiploma: clasificadoDiploma,
        tipoReconocimiento: tipoRecon,
        pct: tasaPuntualidad,
        esDiciembre: esDiciembre,
        faltanPuntosCarta: Math.max(0, 90 - tasaPuntualidad)
      }
    };

    return {
      ok: true,
      entregas: entregas.reverse(), // Más recientes primero
      metricas: metricas
    };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Dictamina la revisión de un documento (Dirección, Administración, Secretaría, Psicología, Psicopedagogía) y registra comentarios pedagógicos.
 * Estados posibles: APROBADO | OBSERVADO | EN_REVISION
 */
function revisarDocumento(idEntrega, nuevoEstado, observaciones, notificarDocente) {
  var lock = LockService.getScriptLock();
  var lockAdquirido = false;
  try {
    var emailRevisor = normalizarEmail_(Session.getActiveUser().getEmail());
    if (!esAutorizadoRevisionDirectiva_(emailRevisor)) {
      throw new Error('Acceso restringido: Solo Directores, Administradores, Secretarías, Psicólogos y Psicopedagogos pueden dictaminar revisiones.');
    }

    lockAdquirido = lock.tryLock(15000);
    if (!lockAdquirido) {
      throw new Error('El sistema documental está actualizando otra revisión. Intente de nuevo en segundos.');
    }

    var ss = obtenerHojaMaestra_();
    var hoja = ss.getSheetByName(HOJA_DOCUMENTOS);
    var data = hoja.getDataRange().getValues();
    var filaTarget = -1;
    var entregaData = null;

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(idEntrega) || String(data[i][1]) === String(idEntrega)) {
        filaTarget = i + 1; // 1-based row index
        entregaData = data[i];
        break;
      }
    }

    if (filaTarget === -1) throw new Error('No se encontró el documento especificado.');

    var ahora = ahoraEnSCZ_();
    // Columnas: 15=ESTADO, 18=REVISOR_EMAIL, 19=FECHA_REVISION, 20=FEEDBACK_OBSERVACION
    hoja.getRange(filaTarget, 15).setValue(nuevoEstado);
    hoja.getRange(filaTarget, 18).setValue(emailRevisor);
    hoja.getRange(filaTarget, 19).setValue(ahora);
    hoja.getRange(filaTarget, 20).setValue(observaciones || '');

    // Colorear fila según dictamen
    var color = '#FFFFFF';
    if (nuevoEstado === 'APROBADO') color = '#DCFCE7';      // Verde suave
    else if (nuevoEstado === 'OBSERVADO') color = '#FEE2E2'; // Rojo suave
    else if (nuevoEstado === 'EN_REVISION') color = '#FEF3C7'; // Amarillo suave
    hoja.getRange(filaTarget, 1, 1, 22).setBackground(color);
    SpreadsheetApp.flush();

    registrarAuditoria_(ss, emailRevisor, 'REVISION_DOCUMENTO', idEntrega + ' ➔ ' + nuevoEstado + (observaciones ? ' | Comentarios: ' + observaciones.substring(0, 60) : ''));

    // Notificar al docente por correo institucional si está habilitado
    if (notificarDocente && entregaData) {
      try {
        var docEmail = normalizarEmail_(entregaData[10]);
        var docNombre = entregaData[9] || docEmail.split('@')[0];
        var docTitulo = entregaData[5];
        var codIso    = entregaData[1];

        if (docEmail && docEmail.indexOf('@') !== -1) {
          var colorEstado = nuevoEstado === 'APROBADO' ? '#10B981' : (nuevoEstado === 'OBSERVADO' ? '#EF4444' : '#F59E0B');
          var asunto = '📋 Dictamen y Comentarios: ' + docTitulo + ' [' + nuevoEstado + ']';
          var cuerpoHtml = '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e7eb;border-radius:10px;overflow:hidden;">'
            + '<div style="background:linear-gradient(135deg,#0A2540 0%,#1e40af 100%);padding:20px;text-align:center;color:#fff;">'
            + '<h2 style="color:#D4AF37;margin:0;font-size:18px;">COLEGIO BRITÁNICO SANTA CRUZ</h2>'
            + '<p style="margin:4px 0 0 0;font-size:12px;color:#93c5fd;">Gestión Documental ISO 9001 · Retroalimentación y Comentarios</p>'
            + '</div>'
            + '<div style="padding:22px;">'
            + '<p style="margin-top:0;">Estimado(a) colega <strong>' + docNombre + '</strong>:</p>'
            + '<p>Se ha registrado la revisión y retroalimentación pedagógica sobre su entrega <strong>' + docTitulo + '</strong> (Código ISO: <code>' + codIso + '</code>):</p>'
            + '<div style="background:' + colorEstado + '15;border-left:5px solid ' + colorEstado + ';border-radius:6px;padding:12px;margin:16px 0;">'
            + '<strong style="color:' + colorEstado + ';font-size:14px;">ESTADO DE LA ENTREGA: ' + nuevoEstado + '</strong><br/>'
            + '<small style="color:#64748b;">Revisado por: ' + emailRevisor + ' &middot; ' + ahora + '</small>'
            + '</div>'
            + (observaciones ? '<div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:6px;padding:14px;margin:16px 0;font-size:13px;color:#92400e;"><strong>Comentarios / Observaciones de Dirección:</strong><br/>' + observaciones + '</div>' : '')
            + '<p style="font-size:11px;color:#9ca3af;margin-top:20px;text-align:center;">Sistema de Gestión Documental ISO 9001 · Ciclo ' + obtenerGestionDocs_() + '</p>'
            + '</div></div>';

          GmailApp.sendEmail(docEmail, asunto, 'Dictamen y comentarios de entrega: ' + nuevoEstado + ' - ' + observaciones, {
            htmlBody: cuerpoHtml,
            name: 'Dirección Académica CBSC'
          });
        }
      } catch(eEmail) {
        console.warn('Error enviando notificación al docente: ' + eEmail.message);
      }
    }

    return { ok: true, mensaje: 'Dictamen y comentarios pedagógicos registrados exitosamente (' + nuevoEstado + ').' };
  } catch(e) {
    return { ok: false, error: e.message };
  } finally {
    if (lockAdquirido) {
      try { lock.releaseLock(); } catch(eLock) {}
    }
  }
}

/**
 * Genera un comprobante oficial de entrega en Google Docs para el docente.
 */
function generarAcuseReciboDoc(idEntrega) {
  try {
    var ss = obtenerHojaMaestra_();
    var hoja = ss.getSheetByName(HOJA_DOCUMENTOS);
    var data = hoja.getDataRange().getValues();
    var doc = null;

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(idEntrega) || String(data[i][1]) === String(idEntrega)) {
        doc = data[i];
        break;
      }
    }
    if (!doc) throw new Error('Documento no encontrado.');

    var docTitle = 'CBSC_Acuse_' + doc[1] + '_' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd');
    var gdoc = DocumentApp.create(docTitle);
    var body = gdoc.getBody();

    body.setMarginTop(36);
    body.setMarginBottom(36);
    body.setMarginLeft(54);
    body.setMarginRight(54);

    // Encabezado institucional
    var pInst = body.appendParagraph('COLEGIO BRITÁNICO SANTA CRUZ');
    pInst.setHeading(DocumentApp.ParagraphHeading.HEADING1);
    pInst.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

    var pSub = body.appendParagraph('SISTEMA INTEGRAL DE GESTIÓN DOCUMENTAL (ISO 9001 / ISO 15489)\nCONSTANCIA OFICIAL DE ENTREGA PEDAGÓGICA');
    pSub.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

    body.appendHorizontalRule();

    // Tabla de metadatos
    var tableData = [
      ['Código Normalizado ISO:', doc[1]],
      ['Código de Acuse (Hash):', doc[20]],
      ['Fecha y Hora de Entrega:', doc[2] + ' (Hora Oficial SCZ)'],
      ['Docente Titular:', doc[9] + ' (' + doc[10] + ')'],
      ['Tipo de Documento:', doc[4] + ' — ' + doc[5]],
      ['Nivel y Área:', doc[3] + ' — ' + doc[7] + ' (' + doc[8] + ')'],
      ['Trimestre / Versión:', doc[6] + ' | ' + doc[13]],
      ['Estado Actual:', doc[14]],
      ['Cumplimiento de Plazo:', doc[16] === 'A_TIEMPO' ? '✅ En Plazo Establecido' : '⚠️ Fuera de Plazo Oficial']
    ];

    var table = body.appendTable(tableData);
    table.setBorderWidth(1);
    table.setBorderColor('#CBD5E1');

    body.appendParagraph('\nEste comprobante certifica la recepción digital formal en los repositorios seguros del Colegio Británico Santa Cruz con validez para auditoría pedagógica institucional.');
    body.appendParagraph('\n___________________________\nDirección Académica CBSC\nSanta Cruz de la Sierra, Bolivia');

    gdoc.saveAndClose();

    return { ok: true, docUrl: gdoc.getUrl(), docTitle: docTitle };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Genera el documento oficial de Reconocimiento de Fin de Año en Google Docs:
 * - Diploma de Honor a la Excelencia Curricular CBSC (100% puntualidad perfecta)
 * - Carta Oficial de Cumplimiento Curricular ISO 9001 (>= 90% puntualidad)
 * Diseñado para entrega y emisión oficial en Diciembre 2026 con seguimiento de avance en tiempo real.
 */
function generarReconocimientoFinDeAno(tipo, emailSolicitado) {
  try {
    var emailDoc = normalizarEmail_(emailSolicitado || Session.getActiveUser().getEmail());
    var ss = obtenerHojaMaestra_();
    var hoja = ss.getSheetByName(HOJA_DOCUMENTOS);
    var data = hoja ? hoja.getDataRange().getValues() : [];

    var misEntregas = [];
    var nombreDocente = '';
    var aTiempo = 0;
    var nivelDoc = '';

    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      if (!r || !r[0]) continue;
      if (normalizarEmail_(r[10]) === emailDoc) {
        if (!nombreDocente) nombreDocente = CBSC_formatearNombreMayusculas(r[9], r[10]);
        if (!nivelDoc && r[3]) nivelDoc = r[3];
        misEntregas.push(r);
        if (String(r[16]).toUpperCase() === 'A_TIEMPO') aTiempo++;
      }
    }

    if (!nombreDocente) nombreDocente = CBSC_formatearNombreMayusculas('', emailDoc);
    var totalEntregas = misEntregas.length;
    var pct = totalEntregas > 0 ? Math.round((aTiempo / totalEntregas) * 100) : 100;

    var esDiploma = (pct === 100);
    var esCarta = (pct >= 90);

    if (!esCarta && !esDiploma) {
      throw new Error('Para obtener la Carta o Diploma oficial se requiere un mínimo de 90% de puntualidad. Su tasa actual es del ' + pct + '%.');
    }

    var hoy = new Date();
    var mesActual = hoy.getMonth(); // 11 = Diciembre
    var esDiciembre = (mesActual === 11);
    var anio = hoy.getFullYear() || parseInt(obtenerGestionDocs_(), 10);

    var tituloDoc = esDiploma 
      ? 'CBSC_Diploma_Excelencia_' + anio + '_' + emailDoc.split('@')[0]
      : 'CBSC_Carta_Cumplimiento_' + anio + '_' + emailDoc.split('@')[0];
    
    var gdoc = DocumentApp.create(tituloDoc);
    var body = gdoc.getBody();

    body.setMarginTop(36);
    body.setMarginBottom(36);
    body.setMarginLeft(48);
    body.setMarginRight(48);

    var hashCert = generarHashAcuseCBSC_(emailDoc + '_' + pct + '_' + anio);

    if (esDiploma) {
      // --- DIPLOMA DE HONOR A LA EXCELENCIA CURRICULAR (100% PUNTUALIDAD) ---
      var pEnc = body.appendParagraph('COLEGIO BRITÁNICO SANTA CRUZ');
      pEnc.setHeading(DocumentApp.ParagraphHeading.HEADING1);
      pEnc.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

      var pSubEnc = body.appendParagraph('EXCELENCIA, RIGOR PEDAGÓGICO Y FORMACIÓN INTEGRAL · ISO 9001:2015');
      pSubEnc.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

      body.appendHorizontalRule();

      var pTitDip = body.appendParagraph('\nDIPLOMA DE HONOR\nA LA EXCELENCIA CURRICULAR Y PUNTUALIDAD PERFECTA\nGESTIÓN ACADÉMICA ' + anio + '\n');
      pTitDip.setHeading(DocumentApp.ParagraphHeading.HEADING2);
      pTitDip.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

      var pPre = body.appendParagraph('El Colegio Británico Santa Cruz confiere el presente galardón institucional a:\n');
      pPre.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

      var pNom = body.appendParagraph(nombreDocente);
      pNom.setHeading(DocumentApp.ParagraphHeading.TITLE);
      pNom.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

      var pDetalle = body.appendParagraph('\nEn testimonio de su impecable rigor pedagógico y solvencia profesional, habiendo registrado un récord invicto del 100% DE PUNTUALIDAD en la entrega de todas sus planificaciones, cuadernos de campo, registros y dossiers pedagógicos durante el Ciclo Académico ' + anio + ' (' + aTiempo + ' entregas en plazo reglamentario), constituyendo un referente institucional de calidad educativa.');
      pDetalle.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);

      body.appendParagraph('\n');
      var tDiploma = body.appendTable([
        ['Código Único de Certificación:', hashCert],
        ['Docente Titular:', nombreDocente + ' (' + emailDoc + ')'],
        ['Nivel Educativo:', nivelDoc || 'Plantel Docente CBSC'],
        ['Tasa de Puntualidad Auditada:', '100% (Puntualidad Perfecta / Cuadro de Honor)'],
        ['Total Entregas Verificadas:', aTiempo + ' de ' + totalEntregas + ' documentos cumplidos'],
        ['Carácter del Documento:', esDiciembre ? 'EMISIÓN OFICIAL DEFINITIVA (Diciembre ' + anio + ')' : 'CERTIFICACIÓN PRELIMINAR DE PROYECCIÓN (Cierre Diciembre ' + anio + ')']
      ]);
      tDiploma.setBorderWidth(1);
      tDiploma.setBorderColor('#D4AF37');

      body.appendParagraph('\n\n___________________________              ___________________________\nLic. Luis Alfredo Andia V.                     Dirección Académica CBSC\nRectoría & Dirección General                   Santa Cruz de la Sierra, Bolivia');

    } else {
      // --- CARTA OFICIAL DE CUMPLIMIENTO CURRICULAR (>= 90% PUNTUALIDAD) ---
      var pEnc = body.appendParagraph('COLEGIO BRITÁNICO SANTA CRUZ');
      pEnc.setHeading(DocumentApp.ParagraphHeading.HEADING1);
      pEnc.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

      var pSubEnc = body.appendParagraph('DIRECCIÓN ACADÉMICA & SISTEMA DE GESTIÓN DE CALIDAD ISO 9001');
      pSubEnc.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

      body.appendHorizontalRule();

      var pTitCarta = body.appendParagraph('\nCARTA OFICIAL DE CUMPLIMIENTO CURRICULAR Y PUNTUALIDAD\nGESTIÓN ACADÉMICA ' + anio + '\n');
      pTitCarta.setHeading(DocumentApp.ParagraphHeading.HEADING2);
      pTitCarta.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

      var fechaEmisionTexto = esDiciembre ? 'Diciembre de ' + anio : Utilities.formatDate(hoy, TIMEZONE, 'dd/MM/yyyy');
      var pPreCarta = body.appendParagraph('Santa Cruz de la Sierra, ' + fechaEmisionTexto + '\n\nDe nuestra mayor consideración:\n\nPor medio de la presente, la Dirección Académica del Colegio Británico Santa Cruz certifica formalmente que el/la profesional de la educación:');
      pPreCarta.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);

      var pNomCarta = body.appendParagraph('\n' + nombreDocente + '\n(' + emailDoc + ')\n');
      pNomCarta.setHeading(DocumentApp.ParagraphHeading.HEADING3);
      pNomCarta.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

      var pTextoCarta = body.appendParagraph('Ha culminado satisfactoriamente con la entrega y revisión formal de su documentación pedagógica oficial, habiendo registrado una TASA DE PUNTUALIDAD DEL ' + pct + '% (' + aTiempo + ' entregas en plazo sobre ' + totalEntregas + ' convocatorias requeridas), cumpliendo y superando con distinción el estándar institucional mínimo del 90% estipulado en las directrices de aseguramiento de calidad educativa ISO 9001.\n\nSe extiende la presente certificación a los efectos pedagógicos, curriculares y de auditoría institucional correspondientes.');
      pTextoCarta.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);

      body.appendParagraph('\n');
      var tCarta = body.appendTable([
        ['Código Único de Verificación:', hashCert],
        ['Docente Titular:', nombreDocente + ' (' + emailDoc + ')'],
        ['Nivel Educativo:', nivelDoc || 'Docente CBSC'],
        ['Tasa de Puntualidad Lograda:', pct + '% (Criterio Distinguido ≥ 90%)'],
        ['Entregas en Plazo:', aTiempo + ' de ' + totalEntregas + ' documentos'],
        ['Carácter del Documento:', esDiciembre ? 'EMISIÓN OFICIAL DEFINITIVA (Diciembre ' + anio + ')' : 'CERTIFICACIÓN PRELIMINAR DE PROYECCIÓN (Cierre Diciembre ' + anio + ')']
      ]);
      tCarta.setBorderWidth(1);
      tCarta.setBorderColor('#CBD5E1');

      body.appendParagraph('\n\n___________________________              ___________________________\nDirección Académica CBSC                 Secretaría General y Archivo\nColegio Británico Santa Cruz             Santa Cruz de la Sierra, Bolivia');
    }

    gdoc.saveAndClose();

    return {
      ok: true,
      docUrl: gdoc.getUrl(),
      docTitle: tituloDoc,
      tipo: esDiploma ? 'DIPLOMA_EXCELENCIA' : 'CARTA_CUMPLIMIENTO',
      pct: pct,
      esDiciembre: esDiciembre,
      mensaje: (esDiploma ? 'Diploma de Honor generado' : 'Carta Oficial de Cumplimiento generada') + (esDiciembre ? ' exitosamente.' : ' en modo preliminar (emisión oficial en Diciembre).')
    };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Métricas consolidadas y motivacionales para el Dashboard Directivo (ISO Compliance & Reconocimiento).
 */
function obtenerMetricasDocumentales() {
  try {
    var ss = obtenerHojaMaestra_();
    var hoja = ss.getSheetByName(HOJA_DOCUMENTOS);
    var data = hoja.getDataRange().getValues();
    
    var stats = {
      total: 0,
      aprobados: 0,
      observados: 0,
      enRevision: 0,
      entregados: 0,
      aTiempo: 0,
      fueraDePlazo: 0,
      porTipo: {},
      porNivel: { 'Inicial': 0, 'Primaria': 0, 'Secundaria': 0 },
      // Estadísticas motivacionales CBSC
      tasaPuntualidad: 100,
      tasaAprobacion: 100,
      nivelMadurezISO: 'Nivel Diamante ISO (Excelencia y Rigor Institucional)',
      cuadroDeHonor: [],    // Docentes destacados con 100% de puntualidad
      rankingDocentes: []   // Desempeño consolidado
    };

    var docentesMap = {};

    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      if (!r || !r[0]) continue;
      stats.total++;
      var est = String(r[14] || '').toUpperCase();
      if (est === 'APROBADO') stats.aprobados++;
      else if (est === 'OBSERVADO') stats.observados++;
      else if (est === 'EN_REVISION') stats.enRevision++;
      else stats.entregados++;

      var comp = String(r[16] || '').toUpperCase();
      var esPuntual = comp === 'A_TIEMPO';
      if (esPuntual) stats.aTiempo++;
      else stats.fueraDePlazo++;

      var t = r[4] || 'OTRO';
      stats.porTipo[t] = (stats.porTipo[t] || 0) + 1;

      var n = r[3] || 'General';
      if (stats.porNivel[n] !== undefined) stats.porNivel[n]++;
      else stats.porNivel[n] = 1;

      var emailDoc = normalizarEmail_(String(r[10] || ''));
      var nomDoc = CBSC_formatearNombreMayusculas(r[9], emailDoc);
      if (emailDoc) {
        if (!docentesMap[emailDoc]) {
          docentesMap[emailDoc] = {
            email: emailDoc,
            nombre: nomDoc,
            nivel: r[3] || 'Docente',
            totalEntregas: 0,
            aTiempo: 0,
            conRetraso: 0,
            aprobadas: 0
          };
        }
        docentesMap[emailDoc].totalEntregas++;
        if (esPuntual) docentesMap[emailDoc].aTiempo++;
        else docentesMap[emailDoc].conRetraso++;
        if (est === 'APROBADO') docentesMap[emailDoc].aprobadas++;
      }
    }

    if (stats.total > 0) {
      stats.tasaPuntualidad = Math.round((stats.aTiempo / stats.total) * 100);
      stats.tasaAprobacion = Math.round((stats.aprobados / stats.total) * 100);

      if (stats.tasaPuntualidad >= 92) stats.nivelMadurezISO = '🏆 Nivel Diamante ISO (Excelencia y Rigor Institucional)';
      else if (stats.tasaPuntualidad >= 82) stats.nivelMadurezISO = '🥇 Nivel Oro ISO (Alto Desempeño y Cumplimiento)';
      else if (stats.tasaPuntualidad >= 72) stats.nivelMadurezISO = '🥈 Nivel Plata ISO (Conforme a Estándar Institucional)';
      else stats.nivelMadurezISO = '🚀 En Plan de Fortalecimiento Institucional';
    }

    var listaDocentes = Object.keys(docentesMap).map(function(k) {
      var d = docentesMap[k];
      d.pctPuntualidad = d.totalEntregas > 0 ? Math.round((d.aTiempo / d.totalEntregas) * 100) : 0;
      d.pctAprobacion = d.totalEntregas > 0 ? Math.round((d.aprobadas / d.totalEntregas) * 100) : 0;
      return d;
    });

    listaDocentes.sort(function(a, b) {
      if (b.pctPuntualidad !== a.pctPuntualidad) return b.pctPuntualidad - a.pctPuntualidad;
      return b.totalEntregas - a.totalEntregas;
    });

    stats.cuadroDeHonor = listaDocentes.filter(function(d) {
      return d.pctPuntualidad === 100 && d.totalEntregas >= 1;
    }).slice(0, 8);

    stats.rankingDocentes = listaDocentes.slice(0, 15);

    return { ok: true, stats: stats };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

// ============================================================================
// SISTEMA DE CONVOCATORIAS PROGRAMADAS (Directivos → Docentes)
// ============================================================================

/**
 * Asegura la existencia de la hoja CONVOCATORIAS_PROGRAMADAS con estructura correcta (incluye tolerancia).
 */
function asegurarHojaConvocatorias_(ss) {
  var sh = ss.getSheetByName(HOJA_CONVOCATORIAS);
  var cabeceras = [
    'ID_CONVOCATORIA',    // 1. Identificador único
    'TITULO',             // 2. Título de la convocatoria
    'DESCRIPCION',        // 3. Descripción detallada
    'TIPO_DOCUMENTO',     // 4. PDC, PDB, INF, REG, EXA, DIA, ACT, OTR
    'NIVEL',              // 5. Inicial / Primaria / Secundaria / TODOS
    'TRIMESTRE',          // 6. 1er Trimestre / 2do / 3er / Anual
    'FECHA_LIMITE',       // 7. YYYY-MM-DD
    'FECHA_PUBLICACION',  // 8. Cuándo se activa (ISO)
    'ASIGNACION_TIPO',    // 9. ROL / GRUPO / CORREO / TODOS
    'ASIGNACION_VALOR',   // 10. Correos, roles o grupos separados por coma
    'CREADO_POR',         // 11. Email del directivo creador
    'FECHA_CREACION',     // 12. Timestamp SCZ
    'ACTIVA',             // 13. SÍ / NO
    'ALERTA_DIAS',        // 14. Días antes del límite para alerta
    'NOTAS_ADICIONALES',  // 15. Observaciones para el docente
    'ACEPTA_TARDIA',      // 16. SÍ / NO (Acepta entregas después de la fecha límite)
    'DIAS_TOLERANCIA'     // 17. Número de días de tolerancia post-vencimiento
  ];

  if (!sh) {
    sh = ss.insertSheet(HOJA_CONVOCATORIAS);
    sh.appendRow(cabeceras);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, cabeceras.length)
      .setBackground('#0A2540')
      .setFontColor('#D4AF37')
      .setFontWeight('bold');
    sh.setColumnWidths(1, cabeceras.length, 160);
  } else {
    var lastCol = sh.getLastColumn();
    if (lastCol > 0) {
      var hdrsActuales = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(function(h) { return String(h).trim().toUpperCase(); });
      if (hdrsActuales.indexOf('ACEPTA_TARDIA') === -1) {
        sh.getRange(1, lastCol + 1).setValue('ACEPTA_TARDIA').setBackground('#0A2540').setFontColor('#D4AF37').setFontWeight('bold');
        sh.getRange(1, lastCol + 2).setValue('DIAS_TOLERANCIA').setBackground('#0A2540').setFontColor('#D4AF37').setFontWeight('bold');
      }
    }
  }
  return sh;
}

/**
 * Directivo / Admin / Secretaría: Programa una nueva convocatoria de entrega documental.
 * Asignación por: ROL (Todos los docentes), GRUPO (nivel/turno), CORREO (lista específica), TODOS.
 */
function programarConvocatoria(payload) {
  var lock = LockService.getScriptLock();
  var lockAdquirido = false;
  try {
    var emailCreador = normalizarEmail_(Session.getActiveUser().getEmail());
    if (!esAdminDirectorSecretaria_(emailCreador)) {
      throw new Error('Solo Administradores, Directores y Secretarias tienen autorización para programar convocatorias.');
    }
    if (!payload.titulo) throw new Error('El título es obligatorio.');
    if (!payload.fechaLimite) throw new Error('La fecha límite es obligatoria.');
    if (!payload.tipoDoc) throw new Error('El tipo de documento es obligatorio.');

    lockAdquirido = lock.tryLock(15000);
    if (!lockAdquirido) {
      throw new Error('El sistema documental está ocupado programando otra convocatoria. Intente de nuevo en segundos.');
    }

    var ss = obtenerHojaMaestra_();
    var sh = asegurarHojaConvocatorias_(ss);

    var ahora = ahoraEnSCZ_();
    var idConv = 'CONV-' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd-HHmmss');
    var alertaDias = parseInt(payload.alertaDias) || 3;
    var aceptaTardia = (payload.aceptaTardia !== false && String(payload.aceptaTardia).toUpperCase() !== 'NO') ? 'SÍ' : 'NO';
    var diasTolerancia = parseInt(payload.diasTolerancia) || 0;

    sh.appendRow([
      idConv,
      payload.titulo,
      payload.descripcion || '',
      payload.tipoDoc,
      payload.nivel || 'TODOS',
      payload.trimestre || '1er Trimestre',
      payload.fechaLimite,
      payload.fechaPublicacion || ahora.split(' ')[0],
      payload.asignacionTipo || 'TODOS',
      payload.asignacionValor || '',
      emailCreador,
      ahora,
      'SÍ',
      alertaDias,
      payload.notasAdicionales || '',
      aceptaTardia,
      diasTolerancia
    ]);

    registrarAuditoria_(ss, emailCreador, 'PROGRAMAR_CONVOCATORIA', idConv + ' — ' + payload.titulo + ' [Tolerancia: ' + aceptaTardia + ' / ' + diasTolerancia + 'd]');

    return { ok: true, idConvocatoria: idConv, mensaje: 'Convocatoria programada exitosamente.' };
  } catch(e) {
    return { ok: false, error: e.message };
  } finally {
    if (lockAdquirido) {
      try { lock.releaseLock(); } catch(eLock) {}
    }
  }
}

/**
 * Directivo / Admin / Secretaría: Obtiene todas las convocatorias programadas.
 */
function obtenerConvocatorias() {
  try {
    var email = normalizarEmail_(Session.getActiveUser().getEmail());
    if (!esAdminDirectorSecretaria_(email)) throw new Error('Acceso restringido: Solo Administradores, Directores y Secretarias.');

    var ss = obtenerHojaMaestra_();
    var sh = asegurarHojaConvocatorias_(ss);
    var data = sh.getDataRange().getValues();
    if (data.length < 2) return { ok: true, convocatorias: [] };

    var lista = [];
    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      if (!r[0]) continue;
      var cAcepta = r[15] !== undefined ? (String(r[15]).toUpperCase() === 'SÍ' || String(r[15]).toUpperCase() === 'SI' || String(r[15]).toUpperCase() === 'TRUE') : true;
      var cTol = r[16] !== undefined ? (parseInt(r[16]) || 0) : 3;
      lista.push({
        id: r[0],
        titulo: r[1],
        descripcion: r[2],
        tipoDoc: r[3],
        nivel: r[4],
        trimestre: r[5],
        fechaLimite: r[6] ? Utilities.formatDate(new Date(r[6]), TIMEZONE, 'yyyy-MM-dd') : '',
        fechaPublicacion: r[7],
        asignacionTipo: r[8],
        asignacionValor: r[9],
        creadoPor: r[10],
        fechaCreacion: r[11],
        activa: String(r[12]).toUpperCase() === 'SÍ' || String(r[12]).toUpperCase() === 'SI',
        alertaDias: r[13] || 3,
        notasAdicionales: r[14],
        aceptaTardia: cAcepta,
        diasTolerancia: cTol
      });
    }
    return { ok: true, convocatorias: lista.reverse() };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Directivo / Admin / Secretaría: Activa o desactiva una convocatoria.
 */
function toggleConvocatoria(idConv, activar) {
  try {
    var email = normalizarEmail_(Session.getActiveUser().getEmail());
    if (!esAdminDirectorSecretaria_(email)) throw new Error('Acceso restringido: Solo Administradores, Directores y Secretarias.');

    var ss = obtenerHojaMaestra_();
    var sh = asegurarHojaConvocatorias_(ss);
    var data = sh.getDataRange().getValues();

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(idConv)) {
        sh.getRange(i + 1, 13).setValue(activar ? 'SÍ' : 'NO');
        registrarAuditoria_(ss, email, activar ? 'ACTIVAR_CONV' : 'DESACTIVAR_CONV', idConv);
        return { ok: true, mensaje: 'Convocatoria ' + (activar ? 'activada' : 'desactivada') + '.' };
      }
    }
    throw new Error('Convocatoria no encontrada: ' + idConv);
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Docente: Obtiene sus convocatorias pendientes con alertas y porcentaje de cumplimiento.
 * Verifica si el docente ya entregó para cada convocatoria activa.
 */
function obtenerPendientesDocente(emailForzado) {
  try {
    var email = normalizarEmail_(emailForzado || Session.getActiveUser().getEmail());
    var ss = obtenerHojaMaestra_();
    var shConv = asegurarHojaConvocatorias_(ss);
    var shDocs = ss.getSheetByName(HOJA_DOCUMENTOS);

    // Leer todas las convocatorias activas
    var dataConv = shConv.getDataRange().getValues();
    var hoy = hoyFechaSCZ_();

    // Leer entregas del docente
    var dataDocs = shDocs ? shDocs.getDataRange().getValues() : [[]];
    var entregasDocente = {};
    for (var d = 1; d < dataDocs.length; d++) {
      var dr = dataDocs[d];
      var docEmail = normalizarEmail_(String(dr[10]));
      if (docEmail !== email) continue;
      // Clave: tipo_nivel_trimestre
      var clave = dr[4] + '|' + dr[3] + '|' + dr[6];
      entregasDocente[clave] = {
        id: dr[0],
        codigoISO: dr[1],
        estado: dr[14],
        cumplimiento: dr[16],
        fechaEntrega: dr[2]
      };
    }

    var pendientes = [];
    var totalConvs = 0;
    var totalEntregadas = 0;

    for (var i = 1; i < dataConv.length; i++) {
      var r = dataConv[i];
      if (!r[0]) continue;
      var activa = String(r[12]).toUpperCase() === 'SÍ' || String(r[12]).toUpperCase() === 'SI';
      if (!activa) continue;

      // Verificar si aplica a este docente
      var asignTipo = String(r[8] || 'TODOS').toUpperCase();
      var asignValor = String(r[9] || '').toLowerCase();
      var aplica = false;

      if (asignTipo === 'TODOS') {
        aplica = true;
      } else if (asignTipo === 'ROL') {
        var roles = asignValor.split(',').map(function(s) { return s.trim(); });
        var emailLower = email.toLowerCase();
        aplica = roles.some(function(rol) {
          if (rol === 'docente' || rol === 'docentes') return true;
          if (rol === 'coordinacion' && emailLower.includes('coordinacion')) return true;
          if (rol === 'primaria' && emailLower.includes('primaria')) return true;
          if (rol === 'secundaria' && emailLower.includes('secundaria')) return true;
          if (rol === 'inicial' && emailLower.includes('inicial')) return true;
          return false;
        });
        if (!aplica && !esDirectivo_(email)) aplica = true;
      } else if (asignTipo === 'GRUPO') {
        var grupos = asignValor.split(',').map(function(s) { return s.trim().toLowerCase(); });
        var nivelConv = String(r[4] || '').toLowerCase();
        aplica = grupos.some(function(g) { return nivelConv.includes(g) || g === 'todos'; });
      } else if (asignTipo === 'CORREO') {
        var correos = asignValor.split(',').map(function(s) { return normalizarEmail_(s.trim()); });
        aplica = correos.indexOf(email) !== -1;
      }

      if (!aplica) continue;

      totalConvs++;

      var fechaLimite = '';
      try {
        fechaLimite = Utilities.formatDate(new Date(r[6]), TIMEZONE, 'yyyy-MM-dd');
      } catch(eDate) { fechaLimite = String(r[6]); }

      // Verificar entrega
      var claveConv = r[3] + '|' + r[4] + '|' + r[5];
      var entregaExistente = entregasDocente[claveConv] || null;

      if (entregaExistente) totalEntregadas++;

      // Calcular días restantes y política de tolerancia
      var diasRestantes = 0;
      var vencida = false;
      var diasVencido = 0;
      try {
        var hoyDate = new Date(hoy);
        var limDate = new Date(fechaLimite);
        diasRestantes = Math.ceil((limDate - hoyDate) / (1000 * 60 * 60 * 24));
        vencida = diasRestantes < 0;
        diasVencido = vencida ? Math.abs(diasRestantes) : 0;
      } catch(eFecha) {}

      var alertaDias = parseInt(r[13]) || 3;
      var aceptaTardia = r[15] !== undefined ? (String(r[15]).toUpperCase() === 'SÍ' || String(r[15]).toUpperCase() === 'SI' || String(r[15]).toUpperCase() === 'TRUE') : true;
      var diasTolerancia = r[16] !== undefined ? (parseInt(r[16]) || 0) : 3;

      var enPeriodoTolerancia = false;
      var diasToleranciaRestantes = 0;
      var bloqueoEntrega = false;
      var permiteEntregaTardia = true;

      if (vencida && !entregaExistente) {
        if (!aceptaTardia) {
          bloqueoEntrega = true;
          permiteEntregaTardia = false;
        } else {
          if (diasVencido <= diasTolerancia) {
            enPeriodoTolerancia = true;
            permiteEntregaTardia = true;
            diasToleranciaRestantes = Math.max(0, diasTolerancia - diasVencido);
          } else {
            bloqueoEntrega = true;
            permiteEntregaTardia = false;
          }
        }
      }

      var tieneAlerta = !entregaExistente && diasRestantes <= alertaDias && diasRestantes >= 0;
      var estado = entregaExistente ? entregaExistente.estado : (bloqueoEntrega ? 'EXPIRADO_CERRADO' : (enPeriodoTolerancia ? 'EN_TOLERANCIA' : (vencida ? 'VENCIDO' : 'PENDIENTE')));

      pendientes.push({
        id: r[0],
        titulo: r[1],
        descripcion: r[2],
        tipoDoc: r[3],
        nivel: r[4],
        trimestre: r[5],
        fechaLimite: fechaLimite,
        asignacionTipo: r[8],
        alertaDias: alertaDias,
        notasAdicionales: r[14],
        aceptaTardia: aceptaTardia,
        diasTolerancia: diasTolerancia,
        diasVencido: diasVencido,
        enPeriodoTolerancia: enPeriodoTolerancia,
        diasToleranciaRestantes: diasToleranciaRestantes,
        bloqueoEntrega: bloqueoEntrega,
        permiteEntregaTardia: permiteEntregaTardia,
        estado: estado,
        entregado: !!entregaExistente,
        entregaId: entregaExistente ? entregaExistente.id : null,
        entregaCodigoISO: entregaExistente ? entregaExistente.codigoISO : null,
        entregaEstadoRevision: entregaExistente ? entregaExistente.estado : null,
        diasRestantes: diasRestantes,
        vencida: vencida,
        tieneAlerta: tieneAlerta
      });
    }

    // Porcentaje de cumplimiento
    var pctCumplimiento = totalConvs > 0 ? Math.round((totalEntregadas / totalConvs) * 100) : 100;

    // Estadísticas individuales de motivación para el docente
    var misEntregasTotal = 0;
    var misEntregasPuntuales = 0;
    var misEntregasAprobadas = 0;

    for (var d = 1; d < dataDocs.length; d++) {
      var dr = dataDocs[d];
      if (normalizarEmail_(String(dr[10])) === email) {
        misEntregasTotal++;
        if (String(dr[16]).toUpperCase() === 'A_TIEMPO') misEntregasPuntuales++;
        if (String(dr[14]).toUpperCase() === 'APROBADO') misEntregasAprobadas++;
      }
    }

    var miPctPuntualidad = misEntregasTotal > 0 ? Math.round((misEntregasPuntuales / misEntregasTotal) * 100) : 100;
    var miDistintivo = '🌟 Docente de Honor CBSC (Puntualidad 100%)';
    if (miPctPuntualidad < 100 && miPctPuntualidad >= 80) miDistintivo = '⭐ Docente Destacado (Alto Desempeño)';
    else if (miPctPuntualidad < 80) miDistintivo = '🚀 En Ruta de Excelencia y Mejora Continua';

    var fraseMotivacional = '«La entrega puntual de tu planificación refleja tu compromiso pedagógico con la formación integral de nuestros estudiantes.»';
    if (miPctPuntualidad === 100 && misEntregasTotal > 0) {
      fraseMotivacional = '¡Felicitaciones! Mantienes un récord impecable del 100% de puntualidad. Eres un referente de excelencia profesional en el Colegio Británico.';
    }

    return {
      ok: true,
      pendientes: pendientes,
      totalConvocatorias: totalConvs,
      totalEntregadas: totalEntregadas,
      pctCumplimiento: pctCumplimiento,
      miEstadisticas: {
        totalEntregas: misEntregasTotal,
        entregasPuntuales: misEntregasPuntuales,
        entregasAprobadas: misEntregasAprobadas,
        pctPuntualidad: miPctPuntualidad,
        distintivo: miDistintivo,
        fraseMotivacional: fraseMotivacional
      }
    };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Directivo / Admin / Secretaría: Resumen de cumplimiento general por convocatoria.
 */
function obtenerResumenCumplimientoConvocatorias() {
  try {
    var email = normalizarEmail_(Session.getActiveUser().getEmail());
    if (!esAdminDirectorSecretaria_(email)) throw new Error('Acceso restringido: Solo Administradores, Directores y Secretarias.');

    var ss = obtenerHojaMaestra_();
    var shConv = asegurarHojaConvocatorias_(ss);
    var shDocs = ss.getSheetByName(HOJA_DOCUMENTOS);

    var dataConv = shConv.getDataRange().getValues();
    var dataDocs = shDocs ? shDocs.getDataRange().getValues() : [[]];

    // Indexar entregas por tipo|nivel|trimestre
    var entregasPorClave = {};
    for (var d = 1; d < dataDocs.length; d++) {
      var dr = dataDocs[d];
      var clave = dr[4] + '|' + dr[3] + '|' + dr[6];
      if (!entregasPorClave[clave]) entregasPorClave[clave] = 0;
      entregasPorClave[clave]++;
    }

    var resumen = [];
    for (var i = 1; i < dataConv.length; i++) {
      var r = dataConv[i];
      if (!r[0]) continue;
      var clave = r[3] + '|' + r[4] + '|' + r[5];
      var cantEntregadas = entregasPorClave[clave] || 0;

      var fechaLimite = '';
      try { fechaLimite = Utilities.formatDate(new Date(r[6]), TIMEZONE, 'yyyy-MM-dd'); } catch(e) { fechaLimite = String(r[6]); }
      var hoyStr = hoyFechaSCZ_();
      var vencida = fechaLimite < hoyStr;

      resumen.push({
        id: r[0],
        titulo: r[1],
        tipoDoc: r[3],
        nivel: r[4],
        trimestre: r[5],
        fechaLimite: fechaLimite,
        asignacionTipo: r[8],
        asignacionValor: r[9],
        activa: String(r[12]).toUpperCase() === 'SÍ' || String(r[12]).toUpperCase() === 'SI',
        cantEntregadas: cantEntregadas,
        vencida: vencida,
        creadoPor: r[10],
        fechaCreacion: r[11]
      });
    }

    return { ok: true, resumen: resumen.reverse() };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

// ============================================================================
// SISTEMA DE NOTIFICACIONES POR EMAIL — CONVOCATORIAS DOCUMENTALES
// ============================================================================

/**
 * Envía notificaciones por email a los docentes que tienen convocatorias
 * próximas a vencer o ya vencidas sin entregar.
 * Diseñado para ejecutarse desde un trigger diario (07:00 AM SCZ).
 */
function enviarNotificacionesVencimiento() {
  try {
    var ss = obtenerHojaMaestra_();
    var shConv = ss.getSheetByName(HOJA_CONVOCATORIAS);
    if (!shConv) { Logger.log('No existe hoja CONVOCATORIAS_PROGRAMADAS'); return; }

    var dataConv = shConv.getDataRange().getValues();
    if (dataConv.length < 2) { Logger.log('Sin convocatorias activas'); return; }

    var shDocs = ss.getSheetByName(HOJA_DOCUMENTOS);
    var dataDocs = shDocs ? shDocs.getDataRange().getValues() : [[]];
    var hoy = hoyFechaSCZ_();
    var ahora = ahoraEnSCZ_();

    // Obtener lista de emails de docentes del Padrón Central
    var todosEmails = [];
    try {
      var ssPadron = SpreadsheetApp.openById(PADRON_SPREADSHEET_ID);
      var shPadron = ssPadron.getSheets()[0];
      var dataPadron = shPadron.getDataRange().getValues();
      var hdrs = dataPadron[0].map(function(h) { return String(h).trim().toUpperCase(); });
      var iEmail = hdrs.indexOf('EMAIL') !== -1 ? hdrs.indexOf('EMAIL') : (hdrs.indexOf('CORREO') !== -1 ? hdrs.indexOf('CORREO') : -1);
      if (iEmail !== -1) {
        for (var r = 1; r < dataPadron.length; r++) {
          var em = normalizarEmail_(String(dataPadron[r][iEmail] || ''));
          if (em && em.indexOf('@') !== -1 && todosEmails.indexOf(em) === -1) todosEmails.push(em);
        }
      }
    } catch(ePadron) { Logger.log('No se pudo leer padron: ' + ePadron.message); }

    if (todosEmails.length === 0) {
      todosEmails = DIRECTIVOS_EMAILS.map(function(e) { return normalizarEmail_(e); });
    }

    var notifEnviadas = 0;
    var errores = [];

    for (var i = 1; i < dataConv.length; i++) {
      var r = dataConv[i];
      if (!r[0]) continue;
      var activa = String(r[12]).toUpperCase() === 'SÍ' || String(r[12]).toUpperCase() === 'SI';
      if (!activa) continue;

      var idConv     = r[0];
      var titulo     = r[1];
      var descripcion= r[2];
      var tipoDoc    = r[3];
      var nivel      = r[4];
      var trimestre  = r[5];
      var alertaDias = parseInt(r[13]) || 3;
      var fechaLimite= '';
      var diasRestantes = 0;
      var vencida = false;

      try {
        fechaLimite = Utilities.formatDate(new Date(r[6]), TIMEZONE, 'yyyy-MM-dd');
        var limDate = new Date(fechaLimite);
        var hoyDate = new Date(hoy);
        diasRestantes = Math.ceil((limDate - hoyDate) / (1000 * 60 * 60 * 24));
        vencida = diasRestantes < 0;
      } catch(eFecha) { continue; }

      var debeNotificar = (diasRestantes === 0) ||
                          (diasRestantes > 0 && diasRestantes <= alertaDias) ||
                          (diasRestantes === -1);
      if (!debeNotificar) continue;

      var asignTipo  = String(r[8]).toUpperCase();
      var asignValor = String(r[9] || '').trim();
      var destinatarios = [];

      if (asignTipo === 'TODOS') {
        destinatarios = todosEmails.slice();
      } else if (asignTipo === 'ROL') {
        if (asignValor.toUpperCase().indexOf('DIRECTOR') !== -1 || asignValor.toUpperCase().indexOf('ADMIN') !== -1) {
          destinatarios = DIRECTIVOS_EMAILS.map(function(e) { return normalizarEmail_(e); });
        } else {
          destinatarios = todosEmails.slice();
        }
      } else if (asignTipo === 'GRUPO') {
        destinatarios = todosEmails.filter(function(em) {
          return em.indexOf(asignValor.toLowerCase().replace(/\s+/g,'')) !== -1 || asignValor === '';
        });
        if (destinatarios.length === 0) destinatarios = todosEmails.slice();
      } else if (asignTipo === 'CORREO') {
        destinatarios = asignValor.split(/[,;]+/).map(function(e) { return normalizarEmail_(e.trim()); }).filter(Boolean);
      } else {
        destinatarios = todosEmails.slice();
      }

      var destUnicos = destinatarios.filter(function(e, idx, arr) { return e && arr.indexOf(e) === idx; });
      if (destUnicos.length === 0) continue;

      // Verificar quiénes ya entregaron
      var yaEntregaron = {};
      var claveConv = tipoDoc + '|' + nivel + '|' + trimestre;
      for (var d = 1; d < dataDocs.length; d++) {
        var dr = dataDocs[d];
        var clave = dr[4] + '|' + dr[3] + '|' + dr[6];
        if (clave === claveConv) {
          yaEntregaron[normalizarEmail_(String(dr[10] || ''))] = true;
        }
      }

      var aceptaTardia = r[15] !== undefined ? (String(r[15]).toUpperCase() === 'SÍ' || String(r[15]).toUpperCase() === 'SI' || String(r[15]).toUpperCase() === 'TRUE') : true;
      var diasTol = r[16] !== undefined ? (parseInt(r[16]) || 0) : 3;
      var diasVenc = Math.abs(diasRestantes);

      var asunto, colorEstado, textoEstado, iconoEstado;
      if (vencida) {
        if (!aceptaTardia) {
          asunto = '🔴 Convocatoria Concluida (Sin recepción extemporánea) — ' + titulo + ' [' + tipoDoc + ']';
          colorEstado = '#DC2626'; textoEstado = 'PLAZO CONCLUIDO · NO SE ADMITEN ENTREGAS FUERA DE FECHA'; iconoEstado = '🔴';
        } else if (diasVenc <= diasTol) {
          var diasTolRest = diasTol - diasVenc;
          asunto = '⚠️ Recepción en Periodo de Tolerancia (' + diasTolRest + 'd restantes) — ' + titulo + ' [' + tipoDoc + ']';
          colorEstado = '#D97706'; textoEstado = 'EN PERIODO DE TOLERANCIA (' + diasTolRest + ' DÍAS RESTANTES)'; iconoEstado = '⚠️';
        } else {
          asunto = '⛔ Convocatoria Cerrada Definitivamente — ' + titulo + ' [' + tipoDoc + ']';
          colorEstado = '#991B1B'; textoEstado = 'PLAZO Y TOLERANCIA AGOTADOS · RECEPCIÓN CERRADA'; iconoEstado = '⛔';
        }
      } else if (diasRestantes === 0) {
        asunto = '⏳ Cierre Programado para Hoy — ' + titulo + ' [' + tipoDoc + '] | Gestión Curricular CBSC';
        colorEstado = '#D97706'; textoEstado = 'CIERRA HOY EL PLAZO OFICIAL'; iconoEstado = '⏳';
      } else {
        asunto = '🗓️ Recordatorio de Entrega Oficial — Faltan ' + diasRestantes + ' día(s): ' + titulo;
        colorEstado = '#1E40AF'; textoEstado = 'CONVOCATORIA ACTIVA (' + diasRestantes + ' días para el registro)'; iconoEstado = '🗓️';
      }

      var cuerpoHtml = '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">'
        + '<div style="background:linear-gradient(135deg,#0A2540 0%,#1e40af 100%);padding:24px 28px;text-align:center;">'
        + '<h1 style="color:#D4AF37;font-size:20px;margin:0;letter-spacing:1px;">🏙️ COLEGIO BRITÁNICO SANTA CRUZ</h1>'
        + '<p style="color:#93c5fd;font-size:12px;margin:4px 0 0 0;letter-spacing:2px;">SISTEMA DE GESTIÓN DOCUMENTAL ISO 9001</p>'
        + '</div>'
        + '<div style="padding:28px;">'
        + '<div style="background:' + colorEstado + '15;border-left:5px solid ' + colorEstado + ';border-radius:8px;padding:14px 18px;margin-bottom:20px;">'
        + '<p style="margin:0;font-weight:900;color:' + colorEstado + ';font-size:14px;letter-spacing:1px;">' + iconoEstado + ' ' + textoEstado + '</p>'
        + '</div>'
        + '<h2 style="color:#0A2540;font-size:18px;margin:0 0 6px 0;">' + titulo + '</h2>'
        + '<p style="color:#4b5563;font-size:13px;margin:0 0 20px 0;">' + (descripcion || '') + '</p>'
        + '<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">'
        + '<tr style="background:#f3f4f6;"><td style="padding:8px 12px;font-weight:bold;color:#374151;">Tipo de Documento</td><td style="padding:8px 12px;color:#1f2937;">' + tipoDoc + '</td></tr>'
        + '<tr><td style="padding:8px 12px;font-weight:bold;color:#374151;">Nivel</td><td style="padding:8px 12px;color:#1f2937;">' + nivel + '</td></tr>'
        + '<tr style="background:#f3f4f6;"><td style="padding:8px 12px;font-weight:bold;color:#374151;">Trimestre</td><td style="padding:8px 12px;color:#1f2937;">' + trimestre + '</td></tr>'
        + '<tr><td style="padding:8px 12px;font-weight:bold;color:#374151;">Fecha Límite Oficial</td><td style="padding:8px 12px;color:' + colorEstado + ';font-weight:bold;">' + fechaLimite + '</td></tr>'
        + '<tr style="background:#f3f4f6;"><td style="padding:8px 12px;font-weight:bold;color:#374151;">Tolerancia Post-Vencimiento</td><td style="padding:8px 12px;color:#1f2937;">' + (aceptaTardia ? ('Sí (Hasta ' + diasTol + ' días de prórroga)') : 'No admitida') + '</td></tr>'
        + '</table>'
        + '<div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:14px;margin-bottom:20px;font-size:12px;color:#1e40af;">'
        + '💡 <strong>Acompañamiento pedagógico:</strong> Si ya registraste o subiste tu entrega en plataforma, muchas gracias por tu valiosa labor curricular. Si requieres orientación técnica o pedagógica para completar el registro, la Dirección y el equipo de coordinación están a tu entera disposición.'
        + '</div>'
        + '<p style="font-size:11px;color:#9ca3af;text-align:center;margin:0;">Mensaje automático del Sistema Documental CBSC · ' + ahora + ' (SCZ) · No responder.</p>'
        + '</div></div>';

      var destSinEntregar = destUnicos.filter(function(em) { return !yaEntregaron[em]; });

      // FIX PERF-002: usar for estándar para que break proteja la cuota real de Gmail
      var cuotaAgotada = false;
      for (var j = 0; j < destSinEntregar.length; j++) {
        if (cuotaAgotada) break;
        if (GmailApp.getRemainingDailyQuota() < 5) {
          Logger.log('Cuota Gmail casi agotada, deteniendo envios en convocatoria: ' + idConv);
          cuotaAgotada = true;
          break;
        }
        try {
          GmailApp.sendEmail(
            destSinEntregar[j],
            asunto,
            'Estimado(a) docente: ' + asunto + '. Por favor revise el Sistema Documental CBSC.',
            { htmlBody: cuerpoHtml, name: 'Sistema Documental CBSC' }
          );
          notifEnviadas++;
        } catch(eEmail) {
          errores.push(destSinEntregar[j] + ': ' + eEmail.message);
        }
      }

      if (vencida) {
        var resumenVencidos = Object.keys(yaEntregaron).length;
        var sinEntregar = destUnicos.length - resumenVencidos;
        var asuntoDirect = 'Reporte de Estado Curricular: ' + titulo + ' — ' + sinEntregar + ' entregas en seguimiento';
        var ccHtml = '<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #e5e7eb;border-radius:12px;">'
          + '<h2 style="color:#0A2540;">Reporte de Estado y Avance Curricular — ' + titulo + '</h2>'
          + '<p style="color:#374151;font-size:14px;">La convocatoria <strong>' + titulo + '</strong> concluyó su plazo preferente el <strong>' + fechaLimite + '</strong>.</p>'
          + '<ul style="font-size:13px;color:#4b5563;">'
          + '<li>Entregas completadas: <strong>' + resumenVencidos + '</strong></li>'
          + '<li>Entregas en proceso de acompañamiento: <strong>' + sinEntregar + '</strong></li>'
          + '<li>Total de docentes convocados: <strong>' + destUnicos.length + '</strong></li>'
          + '</ul>'
          + '<p style="font-size:11px;color:#9ca3af;margin-top:20px;">Reporte automático de acompañamiento curricular — ' + ahora + ' SCZ</p>'
          + '</div>';
        try {
          DIRECTIVOS_EMAILS.forEach(function(dir) {
            GmailApp.sendEmail(normalizarEmail_(dir), asuntoDirect, 'Ver reporte de avance curricular adjunto.', { htmlBody: ccHtml, name: 'Sistema Documental CBSC' });
          });
        } catch(eCc) { Logger.log('Error CC directivos: ' + eCc.message); }
      }
    }

    registrarAuditoria_(ss, 'TRIGGER_AUTOMATICO', 'NOTIFICACIONES_EMAIL', 'Enviadas: ' + notifEnviadas + ' | Errores: ' + errores.length);
    Logger.log('Notificaciones enviadas: ' + notifEnviadas + '. Errores: ' + errores.join('; '));
    return { ok: true, enviadas: notifEnviadas, errores: errores };

  } catch(e) {
    Logger.log('ERROR enviarNotificacionesVencimiento: ' + e.message);
    return { ok: false, error: e.message };
  }
}

/**
 * Configura (o reemplaza) el trigger diario de notificaciones.
 * Ejecutar manualmente UNA VEZ como directivo para activar las alertas automaticas.
 */
function configurarTriggerDiarioNotificaciones() {
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'enviarNotificacionesVencimiento') {
      ScriptApp.deleteTrigger(t);
    }
  });
  ScriptApp.newTrigger('enviarNotificacionesVencimiento')
    .timeBased()
    .atHour(7)
    .everyDays(1)
    .create();
  Logger.log('Trigger diario configurado: enviarNotificacionesVencimiento @ 07:00 AM SCZ');
  return { ok: true, mensaje: 'Trigger diario activado. Las notificaciones se enviarán a las 7:00 AM cada día.' };
}

/**
 * Desactiva el trigger de notificaciones automáticas.
 */
function desactivarTriggerNotificaciones() {
  var eliminados = 0;
  ScriptApp.getProjectTriggers().forEach(function(t) {
    if (t.getHandlerFunction() === 'enviarNotificacionesVencimiento') {
      ScriptApp.deleteTrigger(t);
      eliminados++;
    }
  });
  return { ok: true, eliminados: eliminados };
}

/**
 * Expone el estado del trigger de notificaciones a la UI.
 */
function obtenerEstadoTriggerNotificaciones() {
  try {
    var activo = ScriptApp.getProjectTriggers().some(function(t) {
      return t.getHandlerFunction() === 'enviarNotificacionesVencimiento';
    });
    return { ok: true, activo: activo };
  } catch(e) {
    return { ok: false, error: e.message, activo: false };
  }
}

// ============================================================================
// MÓDULO: REVISIÓN FÍSICA DE CARPETA PEDAGÓGICA OFICIAL (CBSC)
// ============================================================================
var HOJA_CARPETAS_FISICAS = '_REVISION_FISICA_CARPETAS';

/**
 * Inicializa la hoja de revisión física de carpetas pedagógicas si no existe.
 */
function inicializarHojaCarpetasFisicas_(ss) {
  var hoja = ss.getSheetByName(HOJA_CARPETAS_FISICAS);
  var headers = [
    'ID_REVISION',
    'FECHA_REVISION',
    'DOCENTE_EMAIL',
    'DOCENTE_NOMBRE',
    'NIVEL',
    'TURNO',
    'GESTION_TRIMESTRE',
    'ESTADO_CARPETA',
    // --- SECCIÓN 1: ORGANIZACIÓN PEDAGÓGICA GENERAL (7) ---
    'CHK_REGISTRO_DOCENTE',
    'CHK_CALENDARIO_ESCOLAR',
    'CHK_HORARIO_CLASES',
    'CHK_DOCUMENTACION_INTERNA',
    'CHK_FILIACION_ESTUDIANTES',
    'CHK_REGISTRO_NOTAS',
    'CHK_EVALUACION_DIAGNOSTICA',
    // --- SECCIÓN 2: DIFICULTADES COGNITIVAS (3) ---
    'CHK_COG_CARATULA_FOTO',
    'CHK_COG_DERIVACION_INFORMES',
    'CHK_COG_COMUNICACION_ACTAS',
    // --- SECCIÓN 3: DIFICULTADES CONDUCTUALES (3) ---
    'CHK_COND_CARATULA_FOTO',
    'CHK_COND_DERIVACION_DISCIPLINA',
    'CHK_COND_COMUNICACION_ACTAS',
    // --- DATOS ADMINISTRATIVOS ---
    'UBICACION_ESTANTE',
    'REVISOR_NOMBRE',
    'REVISOR_EMAIL',
    'OBSERVACIONES_DICTAMEN',
    'FECHA_SUBSANACION_LIMITE',
    'HASH_CONSTANCIA',
    'GRADO_AREAS'
  ];

  if (!hoja) {
    hoja = ss.insertSheet(HOJA_CARPETAS_FISICAS);
    hoja.appendRow(headers);
    hoja.setFrozenRows(1);
    hoja.getRange(1, 1, 1, headers.length)
      .setBackground('#0A2540')
      .setFontColor('#D4AF37')
      .setFontWeight('bold');
  } else {
    var actualCols = hoja.getLastColumn();
    if (actualCols > 0) {
      var currentHdrs = hoja.getRange(1, 1, 1, actualCols).getValues()[0].map(function(h) { return String(h).trim().toUpperCase(); });
      if (currentHdrs.indexOf('CHK_REGISTRO_DOCENTE') === -1) {
        if (hoja.getLastRow() <= 1) {
          hoja.clear();
          hoja.appendRow(headers);
          hoja.setFrozenRows(1);
          hoja.getRange(1, 1, 1, headers.length)
            .setBackground('#0A2540')
            .setFontColor('#D4AF37')
            .setFontWeight('bold');
        }
      } else if (currentHdrs.indexOf('GRADO_AREAS') === -1) {
        hoja.getRange(1, actualCols + 1).setValue('GRADO_AREAS')
          .setBackground('#0A2540')
          .setFontColor('#D4AF37')
          .setFontWeight('bold');
      }
    }
  }
  return hoja;
}

/**
 * Obtiene la lista consolidada de docentes para la selección en revisión física.
 * Exclusivo para: Directores, Administradores, Secretarías, Psicólogos y Psicopedagogos.
 */
function obtenerDocentesParaRevisionFisica() {
  try {
    var emailActivo = normalizarEmail_(Session.getActiveUser().getEmail());
    if (!esAutorizadoRevisionDirectiva_(emailActivo)) {
      return { ok: false, error: 'Acceso no autorizado. Exclusivo para Administradores, Directores, Secretarías, Psicólogos y Psicopedagogos.', docentes: [] };
    }

    var docentesMap = {};

    // 1. Intentar leer desde la hoja de perfiles de docentes si existe
    try {
      var ssPerfiles = SpreadsheetApp.openById("TU_GOOGLE_ID_AQUI");
      var sh = ssPerfiles.getSheets()[0];
      var data = sh.getDataRange().getValues();
      if (data.length > 1) {
        var hdrs = data[0].map(function(h) { return String(h).trim().toUpperCase(); });
        var iNom = -1, iEmail = -1, iNivel = -1;
        for (var c = 0; c < hdrs.length; c++) {
          if (hdrs[c].indexOf('NOMBRE') !== -1 || hdrs[c].indexOf('DOCENTE') !== -1) iNom = c;
          if (hdrs[c].indexOf('CORREO') !== -1 || hdrs[c].indexOf('EMAIL') !== -1) iEmail = c;
          if (hdrs[c].indexOf('NIVEL') !== -1) iNivel = c;
        }
        for (var r = 1; r < data.length; r++) {
          var em = normalizarEmail_(String(data[r][iEmail !== -1 ? iEmail : 1] || ''));
          var nom = String(data[r][iNom !== -1 ? iNom : 2] || '').trim();
          var niv = iNivel !== -1 ? String(data[r][iNivel] || '') : 'Primaria';
          if (em && nom) {
            docentesMap[em] = { email: em, nombre: nom, nivel: niv, turno: 'Mañana (TM)' };
          }
        }
      }
    } catch(ePerfiles) {
      console.warn("No se pudo leer hoja de perfiles: " + ePerfiles.message);
    }

    // 2. Extraer docentes que ya hayan entregado en DOCUMENTOS_ENTREGAS
    try {
      var ss = obtenerHojaMaestra_();
      var hoja = ss.getSheetByName(HOJA_DOCUMENTOS);
      if (hoja) {
        var dataDocs = hoja.getDataRange().getValues();
        for (var d = 1; d < dataDocs.length; d++) {
          var emDoc = normalizarEmail_(String(dataDocs[d][10] || ''));
          var nomDoc = String(dataDocs[d][9] || '').trim();
          var nivDoc = String(dataDocs[d][3] || 'Secundaria').trim();
          if (emDoc && !docentesMap[emDoc]) {
            docentesMap[emDoc] = { email: emDoc, nombre: nomDoc || emDoc.split('@')[0], nivel: nivDoc, turno: 'Mañana (TM)' };
          }
        }
      }
    } catch(eDocs) {}

    var lista = Object.keys(docentesMap).map(function(k) { return docentesMap[k]; });
    lista.sort(function(a, b) { return a.nombre.localeCompare(b.nombre); });

    return { ok: true, docentes: lista };
  } catch(e) {
    return { ok: false, error: e.message, docentes: [] };
  }
}

/**
 * Consulta las revisiones físicas registradas con los 13 indicadores del instrumento oficial.
 * CONTROL DE ACCESO ESTRICTO (RBAC):
 * - Bitácora Institucional completa y estadísticas globales de todos: Administradores, Directores y Secretaría.
 * - Docentes / Maestros: Únicamente su propia estadística individual y sus propias revisiones personales.
 */
function obtenerRevisionesCarpetasFisicas(emailDocenteOpcional) {
  try {
    var emailActivo = normalizarEmail_(Session.getActiveUser().getEmail());
    var esAdminSec = esAdminDirectorSecretaria_(emailActivo);
    var esDir = esAutorizadoRevisionDirectiva_(emailActivo);

    var ss = obtenerHojaMaestra_();
    var hoja = inicializarHojaCarpetasFisicas_(ss);
    var data = hoja.getDataRange().getValues();
    if (data.length < 2) {
      var statsVacias = esAdminSec ? calcularEstadisticasGlobalesCarpetasFisicas_([]) : calcularEstadisticasIndividualesCarpetasFisicas_([], emailActivo);
      return {
        ok: true,
        esAdminDirectorSecretaria: esAdminSec,
        esDirectivo: esDir,
        esDocente: !esAdminSec,
        revisiones: [],
        misRevisiones: [],
        estadisticas: statsVacias
      };
    }

    var headerRow = data[0].map(function(h) { return String(h).trim().toUpperCase(); });
    var colMap = {};
    headerRow.forEach(function(h, idx) { colMap[h] = idx; });
    var esNuevoFormato = colMap['CHK_REGISTRO_DOCENTE'] !== undefined;

    function isSi(val) {
      if (typeof val === 'boolean') return val;
      var s = String(val || '').trim().toUpperCase();
      return s === 'SÍ' || s === 'SI' || s === 'TRUE' || s === '1' || s === 'X';
    }

    var todasRevisiones = [];
    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      if (!r || !r[0]) continue;

      var emailColIdx = colMap['DOCENTE_EMAIL'] !== undefined ? colMap['DOCENTE_EMAIL'] : 2;
      var docEmail = normalizarEmail_(r[emailColIdx]);

      var chkRegDocente, chkCalendario, chkHorario, chkDocInterna, chkFiliacion, chkRegNotas, chkEvalDiagnostica;
      var chkCogCaratula, chkCogDerivacion, chkCogComunicacion;
      var chkCondCaratula, chkCondDerivacion, chkCondComunicacion;

      if (esNuevoFormato) {
        chkRegDocente       = isSi(r[colMap['CHK_REGISTRO_DOCENTE']]);
        chkCalendario       = isSi(r[colMap['CHK_CALENDARIO_ESCOLAR']]);
        chkHorario          = isSi(r[colMap['CHK_HORARIO_CLASES']]);
        chkDocInterna       = isSi(r[colMap['CHK_DOCUMENTACION_INTERNA']]);
        chkFiliacion        = isSi(r[colMap['CHK_FILIACION_ESTUDIANTES']]);
        chkRegNotas         = isSi(r[colMap['CHK_REGISTRO_NOTAS']]);
        chkEvalDiagnostica  = isSi(r[colMap['CHK_EVALUACION_DIAGNOSTICA']]);

        chkCogCaratula      = isSi(r[colMap['CHK_COG_CARATULA_FOTO']]);
        chkCogDerivacion    = isSi(r[colMap['CHK_COG_DERIVACION_INFORMES']]);
        chkCogComunicacion  = isSi(r[colMap['CHK_COG_COMUNICACION_ACTAS']]);

        chkCondCaratula     = isSi(r[colMap['CHK_COND_CARATULA_FOTO']]);
        chkCondDerivacion   = isSi(r[colMap['CHK_COND_DERIVACION_DISCIPLINA']]);
        chkCondComunicacion = isSi(r[colMap['CHK_COND_COMUNICACION_ACTAS']]);
      } else {
        chkRegDocente       = isSi(r[8]);
        chkCalendario       = isSi(r[9]);
        chkHorario          = isSi(r[9]);
        chkDocInterna       = isSi(r[9]);
        chkFiliacion        = isSi(r[10]);
        chkRegNotas         = isSi(r[10]);
        chkEvalDiagnostica  = isSi(r[11]);

        chkCogCaratula      = isSi(r[12]);
        chkCogDerivacion    = isSi(r[12]);
        chkCogComunicacion  = isSi(r[13]);

        chkCondCaratula     = isSi(r[8]);
        chkCondDerivacion   = isSi(r[13]);
        chkCondComunicacion = isSi(r[13]);
      }

      var totalCumplidos = [
        chkRegDocente, chkCalendario, chkHorario, chkDocInterna, chkFiliacion, chkRegNotas, chkEvalDiagnostica,
        chkCogCaratula, chkCogDerivacion, chkCogComunicacion,
        chkCondCaratula, chkCondDerivacion, chkCondComunicacion
      ].filter(Boolean).length;

      var getVal = function(colName, fallbackIdx) {
        var idx = colMap[colName];
        return (idx !== undefined && r[idx] !== undefined) ? r[idx] : (r[fallbackIdx] !== undefined ? r[fallbackIdx] : '');
      };

      var ubicacionIdx = esNuevoFormato ? (colMap['UBICACION_ESTANTE'] || 21) : 14;
      var revisorNomIdx = esNuevoFormato ? (colMap['REVISOR_NOMBRE'] || 22) : 15;
      var revisorEmailIdx = esNuevoFormato ? (colMap['REVISOR_EMAIL'] || 23) : 16;
      var obsIdx = esNuevoFormato ? (colMap['OBSERVACIONES_DICTAMEN'] || 24) : 17;
      var subsanacionIdx = esNuevoFormato ? (colMap['FECHA_SUBSANACION_LIMITE'] || 25) : 18;
      var hashIdx = esNuevoFormato ? (colMap['HASH_CONSTANCIA'] || 26) : 19;

      todasRevisiones.push({
        id: String(getVal('ID_REVISION', 0)),
        fechaRevision: String(getVal('FECHA_REVISION', 1)),
        docenteEmail: docEmail,
        docenteNombre: CBSC_formatearNombreMayusculas(getVal('DOCENTE_NOMBRE', 3), docEmail),
        nivel: String(getVal('NIVEL', 4)),
        turno: String(getVal('TURNO', 5)),
        trimestre: String(getVal('GESTION_TRIMESTRE', 6)),
        estado: String(getVal('ESTADO_CARPETA', 7)),

        // 13 Indicadores Oficiales CBSC
        chkRegDocente: chkRegDocente,
        chkCalendario: chkCalendario,
        chkHorario: chkHorario,
        chkDocInterna: chkDocInterna,
        chkFiliacion: chkFiliacion,
        chkRegNotas: chkRegNotas,
        chkEvalDiagnostica: chkEvalDiagnostica,

        chkCogCaratula: chkCogCaratula,
        chkCogDerivacion: chkCogDerivacion,
        chkCogComunicacion: chkCogComunicacion,

        chkCondCaratula: chkCondCaratula,
        chkCondDerivacion: chkCondDerivacion,
        chkCondComunicacion: chkCondComunicacion,

        totalCumplidos: totalCumplidos,
        totalIndicadores: 13,
        porcentajeCumplimiento: Math.round((totalCumplidos / 13) * 100),

        checkCaratula: chkRegDocente,
        checkPdc: chkCalendario,
        checkRegistro: chkRegNotas,
        checkInstrumentos: chkEvalDiagnostica,
        checkDuaNee: chkCogDerivacion,
        checkCitaciones: chkCondComunicacion,

        ubicacionEstante: String(r[ubicacionIdx] || 'Secretaría Académica'),
        revisorNombre: String(r[revisorNomIdx] || ''),
        revisorEmail: String(r[revisorEmailIdx] || ''),
        observaciones: String(r[obsIdx] || ''),
        fechaSubsanacion: String(r[subsanacionIdx] || ''),
        hashConstancia: String(r[hashIdx] || ''),
        gradoAreas: String(getVal('GRADO_AREAS', 27) || '')
      });
    }

    // Filtrar revisiones correspondientes al usuario activo (su expediente)
    var misRevisiones = todasRevisiones.filter(function(r) { return r.docenteEmail === emailActivo; });

    // CONTROL DE VISIBILIDAD & SEGURIDAD:
    if (esAdminSec) {
      // ADMINISTRADORES, DIRECTORES Y SECRETARÍA:
      // Ven la Bitácora Institucional de todos y las estadísticas de todos
      var revisionesRetornar = todasRevisiones;
      if (emailDocenteOpcional) {
        var optNorm = normalizarEmail_(emailDocenteOpcional);
        revisionesRetornar = todasRevisiones.filter(function(r) { return r.docenteEmail === optNorm; });
      }
      var statsGlobales = calcularEstadisticasGlobalesCarpetasFisicas_(todasRevisiones);

      return {
        ok: true,
        esAdminDirectorSecretaria: true,
        esDirectivo: true,
        esDocente: false,
        revisiones: revisionesRetornar.slice().reverse(), // Bitácora visible solo para admin, directores y secretaría
        misRevisiones: misRevisiones.slice().reverse(),
        estadisticas: statsGlobales // Estadísticas de TODOS
      };
    } else {
      // MAESTRO / DOCENTE REGULAR:
      // NO ve la bitácora institucional ajena. Solo su propia estadística individual y su expediente
      var statsIndividual = calcularEstadisticasIndividualesCarpetasFisicas_(misRevisiones, emailActivo);

      return {
        ok: true,
        esAdminDirectorSecretaria: false,
        esDirectivo: false,
        esDocente: true,
        revisiones: [], // NUNCA se transmiten expedientes de colegas
        misRevisiones: misRevisiones.slice().reverse(), // Solo sus revisiones
        estadisticas: statsIndividual // Su estadística personal
      };
    }
  } catch(e) {
    return { ok: false, error: e.message, revisiones: [], misRevisiones: [], estadisticas: null };
  }
}

/**
 * Calcula estadísticas consolidadas institucionales de todos los docentes evaluados.
 * Visible exclusivamente para Administradores, Directores y Secretaría.
 */
function calcularEstadisticasGlobalesCarpetasFisicas_(revisiones) {
  var total = (revisiones || []).length;
  if (total === 0) {
    return {
      tipo: 'GLOBAL',
      totalCarpetas: 0,
      docentesUnicos: 0,
      aprobadas: 0,
      observadas: 0,
      enProceso: 0,
      noPresentadas: 0,
      porcentajeAprobadas: 0,
      promedioCumplimiento: 0,
      promedioIndicadores: '0.0',
      porNivel: {
        'Inicial': { total: 0, aprobadas: 0, observadas: 0, pct: 0 },
        'Primaria': { total: 0, aprobadas: 0, observadas: 0, pct: 0 },
        'Secundaria': { total: 0, aprobadas: 0, observadas: 0, pct: 0 }
      },
      porTurno: {
        'Mañana (TM)': { total: 0, aprobadas: 0, observadas: 0 },
        'Tarde (TT)': { total: 0, aprobadas: 0, observadas: 0 }
      },
      porDimension: {
        orgPedagogica: { promCumplidos: '0.0', max: 7, pct: 0 },
        dificultadesCognitivas: { promCumplidos: '0.0', max: 3, pct: 0 },
        dificultadesConductuales: { promCumplidos: '0.0', max: 3, pct: 0 }
      },
      porTrimestre: {
        '1er Trimestre': { total: 0, aprobadas: 0, observadas: 0 },
        '2do Trimestre': { total: 0, aprobadas: 0, observadas: 0 },
        '3er Trimestre': { total: 0, aprobadas: 0, observadas: 0 }
      }
    };
  }

  var docentesSet = {};
  var aprobadas = 0, observadas = 0, enProceso = 0, noPresentadas = 0;
  var sumPct = 0, sumCumplidos = 0;
  var sumOrg = 0, sumCog = 0, sumCond = 0;

  var porNivel = {
    'Inicial': { total: 0, aprobadas: 0, observadas: 0, sumCumplidos: 0 },
    'Primaria': { total: 0, aprobadas: 0, observadas: 0, sumCumplidos: 0 },
    'Secundaria': { total: 0, aprobadas: 0, observadas: 0, sumCumplidos: 0 }
  };
  var porTurno = {
    'Mañana (TM)': { total: 0, aprobadas: 0, observadas: 0 },
    'Tarde (TT)': { total: 0, aprobadas: 0, observadas: 0 }
  };
  var porTrimestre = {
    '1er Trimestre': { total: 0, aprobadas: 0, observadas: 0 },
    '2do Trimestre': { total: 0, aprobadas: 0, observadas: 0 },
    '3er Trimestre': { total: 0, aprobadas: 0, observadas: 0 }
  };

  revisiones.forEach(function(r) {
    if (r.docenteEmail) docentesSet[r.docenteEmail.toLowerCase()] = true;
    if (r.estado === 'APROBADA_COMPLETA') aprobadas++;
    else if (r.estado === 'OBSERVADA') observadas++;
    else if (r.estado === 'EN_PROCESO') enProceso++;
    else if (r.estado === 'NO_PRESENTADA') noPresentadas++;

    sumPct += (r.porcentajeCumplimiento || 0);
    sumCumplidos += (r.totalCumplidos || 0);

    var org = [r.chkRegDocente, r.chkCalendario, r.chkHorario, r.chkDocInterna, r.chkFiliacion, r.chkRegNotas, r.chkEvalDiagnostica].filter(Boolean).length;
    var cog = [r.chkCogCaratula, r.chkCogDerivacion, r.chkCogComunicacion].filter(Boolean).length;
    var cond = [r.chkCondCaratula, r.chkCondDerivacion, r.chkCondComunicacion].filter(Boolean).length;
    sumOrg += org;
    sumCog += cog;
    sumCond += cond;

    var nivKey = 'Secundaria';
    var nivStr = (r.nivel || '').toLowerCase();
    if (nivStr.indexOf('ini') !== -1) nivKey = 'Inicial';
    else if (nivStr.indexOf('pri') !== -1) nivKey = 'Primaria';
    if (!porNivel[nivKey]) porNivel[nivKey] = { total: 0, aprobadas: 0, observadas: 0, sumCumplidos: 0 };
    porNivel[nivKey].total++;
    if (r.estado === 'APROBADA_COMPLETA') porNivel[nivKey].aprobadas++;
    if (r.estado === 'OBSERVADA') porNivel[nivKey].observadas++;
    porNivel[nivKey].sumCumplidos += (r.totalCumplidos || 0);

    var turKey = (r.turno && r.turno.indexOf('Tarde') !== -1) ? 'Tarde (TT)' : 'Mañana (TM)';
    if (!porTurno[turKey]) porTurno[turKey] = { total: 0, aprobadas: 0, observadas: 0 };
    porTurno[turKey].total++;
    if (r.estado === 'APROBADA_COMPLETA') porTurno[turKey].aprobadas++;
    if (r.estado === 'OBSERVADA') porTurno[turKey].observadas++;

    var trimKey = r.trimestre || '1er Trimestre';
    if (!porTrimestre[trimKey]) porTrimestre[trimKey] = { total: 0, aprobadas: 0, observadas: 0 };
    porTrimestre[trimKey].total++;
    if (r.estado === 'APROBADA_COMPLETA') porTrimestre[trimKey].aprobadas++;
    if (r.estado === 'OBSERVADA') porTrimestre[trimKey].observadas++;
  });

  Object.keys(porNivel).forEach(function(k) {
    var n = porNivel[k];
    n.pct = n.total > 0 ? Math.round((n.sumCumplidos / (n.total * 13)) * 100) : 0;
  });

  return {
    tipo: 'GLOBAL',
    totalCarpetas: total,
    docentesUnicos: Object.keys(docentesSet).length,
    aprobadas: aprobadas,
    observadas: observadas,
    enProceso: enProceso,
    noPresentadas: noPresentadas,
    porcentajeAprobadas: Math.round((aprobadas / total) * 100),
    promedioCumplimiento: Math.round(sumPct / total),
    promedioIndicadores: (sumCumplidos / total).toFixed(1),
    porNivel: porNivel,
    porTurno: porTurno,
    porDimension: {
      orgPedagogica: { promCumplidos: (sumOrg / total).toFixed(1), max: 7, pct: Math.round((sumOrg / (total * 7)) * 100) },
      dificultadesCognitivas: { promCumplidos: (sumCog / total).toFixed(1), max: 3, pct: Math.round((sumCog / (total * 3)) * 100) },
      dificultadesConductuales: { promCumplidos: (sumCond / total).toFixed(1), max: 3, pct: Math.round((sumCond / (total * 3)) * 100) }
    },
    porTrimestre: porTrimestre
  };
}

/**
 * Calcula estadísticas individuales para un maestro específico.
 * Visible exclusivamente para dicho maestro.
 */
function calcularEstadisticasIndividualesCarpetasFisicas_(misRevisiones, emailDocente) {
  var revs = misRevisiones || [];
  if (revs.length === 0) {
    return {
      tipo: 'INDIVIDUAL',
      docenteEmail: emailDocente,
      docenteNombre: emailDocente ? emailDocente.split('@')[0] : 'Docente',
      totalRevisiones: 0,
      ultimoEstado: 'PENDIENTE',
      ultimoTrimestre: '1er Trimestre',
      totalCumplidos: 0,
      totalIndicadores: 13,
      porcentajeCumplimiento: 0,
      orgPedagogica: { cumplidos: 0, total: 7, pct: 0 },
      dificultadesCognitivas: { cumplidos: 0, total: 3, pct: 0 },
      dificultadesConductuales: { cumplidos: 0, total: 3, pct: 0 },
      observaciones: '',
      fechaSubsanacion: '',
      ubicacionEstante: 'Pendiente de entrega en Secretaría',
      indicadoresPendientes: [],
      porTrimestre: {}
    };
  }

  var r = revs[revs.length - 1];
  var org = [r.chkRegDocente, r.chkCalendario, r.chkHorario, r.chkDocInterna, r.chkFiliacion, r.chkRegNotas, r.chkEvalDiagnostica].filter(Boolean).length;
  var cog = [r.chkCogCaratula, r.chkCogDerivacion, r.chkCogComunicacion].filter(Boolean).length;
  var cond = [r.chkCondCaratula, r.chkCondDerivacion, r.chkCondComunicacion].filter(Boolean).length;

  var indicadoresList = [
    { num: 1, nombre: 'Registro Docente', ok: r.chkRegDocente },
    { num: 2, nombre: 'Calendario Escolar', ok: r.chkCalendario },
    { num: 3, nombre: 'Horario de Clases', ok: r.chkHorario },
    { num: 4, nombre: 'Documentación Interna (Circulares)', ok: r.chkDocInterna },
    { num: 5, nombre: 'Filiación de Estudiantes', ok: r.chkFiliacion },
    { num: 6, nombre: 'Registro de Notas y Dimensiones', ok: r.chkRegNotas },
    { num: 7, nombre: 'Evaluación Diagnóstica Inicial', ok: r.chkEvalDiagnostica },
    { num: 8, nombre: 'Carátula y Ficha Cognitiva', ok: r.chkCogCaratula },
    { num: 9, nombre: 'Derivación / Informes Cognitivos', ok: r.chkCogDerivacion },
    { num: 10, nombre: 'Comunicación y Actas Cognitivas', ok: r.chkCogComunicacion },
    { num: 11, nombre: 'Carátula y Ficha Conductual', ok: r.chkCondCaratula },
    { num: 12, nombre: 'Derivación a Disciplina', ok: r.chkCondDerivacion },
    { num: 13, nombre: 'Comunicación a PPFF / Actas Conductuales', ok: r.chkCondComunicacion }
  ];
  var pendientes = indicadoresList.filter(function(i) { return !i.ok; });

  var porTrimestre = {};
  revs.forEach(function(rev) {
    if (rev.trimestre) porTrimestre[rev.trimestre] = rev;
  });

  return {
    tipo: 'INDIVIDUAL',
    docenteEmail: r.docenteEmail,
    docenteNombre: r.docenteNombre,
    nivel: r.nivel,
    turno: r.turno,
    gradoAreas: r.gradoAreas,
    totalRevisiones: revs.length,
    ultimoEstado: r.estado,
    ultimoTrimestre: r.trimestre,
    totalCumplidos: r.totalCumplidos,
    totalIndicadores: 13,
    porcentajeCumplimiento: r.porcentajeCumplimiento,
    orgPedagogica: { cumplidos: org, total: 7, pct: Math.round((org / 7) * 100) },
    dificultadesCognitivas: { cumplidos: cog, total: 3, pct: Math.round((cog / 3) * 100) },
    dificultadesConductuales: { cumplidos: cond, total: 3, pct: Math.round((cond / 3) * 100) },
    observaciones: r.observaciones || '',
    fechaSubsanacion: r.fechaSubsanacion || '',
    ubicacionEstante: r.ubicacionEstante || 'Secretaría Académica',
    indicadoresPendientes: pendientes,
    fechaRevision: r.fechaRevision,
    hashConstancia: r.hashConstancia,
    porTrimestre: porTrimestre
  };
}

/**
 * Registra o actualiza el dictamen de revisión física de una carpeta pedagógica con la matriz de 13 indicadores.
 */
function registrarRevisionCarpetaFisica(payload) {
  var lock = LockService.getScriptLock();
  var lockAdquirido = false;
  try {
    var emailRevisor = normalizarEmail_(Session.getActiveUser().getEmail());
    if (!esAutorizadoRevisionDirectiva_(emailRevisor)) {
      throw new Error('Solo Administradores, Directores, Secretarías, Psicólogos y Psicopedagogos pueden registrar o evaluar con la Matriz Oficial de Carpetas Pedagógicas CBSC (13 Indicadores).');
    }

    if (!payload || !payload.docenteEmail) {
      throw new Error('Debe especificar el docente evaluado.');
    }
    payload.docenteNombre = CBSC_formatearNombreMayusculas(payload.docenteNombre, payload.docenteEmail);

    lockAdquirido = lock.tryLock(15000);
    if (!lockAdquirido) {
      throw new Error('El sistema está ocupado procesando otra revisión física. Reintente en unos segundos.');
    }

    var ss = obtenerHojaMaestra_();
    var hoja = inicializarHojaCarpetasFisicas_(ss);
    var ahora = ahoraEnSCZ_();
    var idRevision = 'REV-FISICA-' + Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd-HHmmss');
    var hashConstancia = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idRevision + '|' + payload.docenteEmail + '|' + ahora)
      .map(function(b) { return ('0' + (b & 0xFF).toString(16)).slice(-2); }).join('').substring(0, 16).toUpperCase();

    var fila = [
      idRevision,
      ahora,
      normalizarEmail_(payload.docenteEmail),
      payload.docenteNombre,
      payload.nivel || 'Secundaria',
      payload.turno || 'Mañana (TM)',
      payload.trimestre || '1er Trimestre',
      payload.estado || 'APROBADA_COMPLETA',

      // --- SECCIÓN 1: ORGANIZACIÓN PEDAGÓGICA GENERAL (7) ---
      payload.chkRegDocente ? 'SÍ' : 'NO',
      payload.chkCalendario ? 'SÍ' : 'NO',
      payload.chkHorario ? 'SÍ' : 'NO',
      payload.chkDocInterna ? 'SÍ' : 'NO',
      payload.chkFiliacion ? 'SÍ' : 'NO',
      payload.chkRegNotas ? 'SÍ' : 'NO',
      payload.chkEvalDiagnostica ? 'SÍ' : 'NO',

      // --- SECCIÓN 2: DIFICULTADES COGNITIVAS (3) ---
      payload.chkCogCaratula ? 'SÍ' : 'NO',
      payload.chkCogDerivacion ? 'SÍ' : 'NO',
      payload.chkCogComunicacion ? 'SÍ' : 'NO',

      // --- SECCIÓN 3: DIFICULTADES CONDUCTUALES (3) ---
      payload.chkCondCaratula ? 'SÍ' : 'NO',
      payload.chkCondDerivacion ? 'SÍ' : 'NO',
      payload.chkCondComunicacion ? 'SÍ' : 'NO',

      // --- DATOS ADMINISTRATIVOS ---
      payload.ubicacionEstante || 'Secretaría Académica',
      payload.revisorNombre || emailRevisor.split('@')[0],
      emailRevisor,
      payload.observaciones || '',
      payload.fechaSubsanacion || '',
      hashConstancia,
      payload.gradoAreas || ''
    ];

    var dataRows = hoja.getDataRange().getValues();
    var filaTarget = -1;
    var targetTrimestre = String(payload.trimestre || '1er Trimestre').trim().toUpperCase();
    var targetEmail = normalizarEmail_(payload.docenteEmail);

    for (var i = 1; i < dataRows.length; i++) {
      var rowEmail = normalizarEmail_(String(dataRows[i][2] || ''));
      var rowTrim = String(dataRows[i][6] || '').trim().toUpperCase();
      if (rowEmail === targetEmail && rowTrim === targetTrimestre) {
        filaTarget = i + 1; // 1-based row index
        if (dataRows[i][0]) idRevision = String(dataRows[i][0]);
        fila[0] = idRevision;
        break;
      }
    }

    if (filaTarget > 0) {
      hoja.getRange(filaTarget, 1, 1, fila.length).setValues([fila]);
    } else {
      hoja.appendRow(fila);
      filaTarget = hoja.getLastRow();
    }

    // Color según estado
    var color = '#FFFFFF';
    if (payload.estado === 'APROBADA_COMPLETA') color = '#DCFCE7'; // Verde
    else if (payload.estado === 'OBSERVADA') color = '#FEE2E2';    // Rojo
    else if (payload.estado === 'EN_PROCESO') color = '#FEF3C7';   // Amarillo
    hoja.getRange(filaTarget, 1, 1, fila.length).setBackground(color);
    SpreadsheetApp.flush();

    registrarAuditoria_(ss, emailRevisor, 'REVISION_FISICA_CARPETA', payload.docenteNombre + ' ➔ ' + payload.estado + ' (' + idRevision + ')');

    // Enviar notificación formal por correo al docente
    try {
      if (payload.notificarDocente && payload.docenteEmail && payload.docenteEmail.indexOf('@') !== -1) {
        var estadoTxt = payload.estado === 'APROBADA_COMPLETA' ? 'APROBADA CON ÉXITO' : (payload.estado === 'OBSERVADA' ? 'EN PROCESO DE SUBSANACIÓN FORMATIVA' : payload.estado);
        var estadoColor = payload.estado === 'APROBADA_COMPLETA' ? '#10B981' : (payload.estado === 'OBSERVADA' ? '#EF4444' : '#F59E0B');

        var totalCumplidos = [
          payload.chkRegDocente, payload.chkCalendario, payload.chkHorario, payload.chkDocInterna, payload.chkFiliacion, payload.chkRegNotas, payload.chkEvalDiagnostica,
          payload.chkCogCaratula, payload.chkCogDerivacion, payload.chkCogComunicacion,
          payload.chkCondCaratula, payload.chkCondDerivacion, payload.chkCondComunicacion
        ].filter(Boolean).length;
        var pctCumplimiento = Math.round((totalCumplidos / 13) * 100);

        var makeRow = function(num, label, check) {
          var ico = check ? '<span style="color:#10B981;font-weight:bold;">&#10004; Cumple</span>' : '<span style="color:#EF4444;font-weight:bold;">&#10008; Pendiente</span>';
          return '<tr><td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;font-size:12px;">' + num + '. ' + label + '</td><td style="padding:6px 10px;border-bottom:1px solid #e2e8f0;text-align:right;font-size:12px;">' + ico + '</td></tr>';
        };

        var asunto = '📋 Dictamen Oficial: Carpeta Pedagógica Física CBSC ' + obtenerGestionDocs_() + ' — ' + estadoTxt;
        var cuerpoHtml = '<div style="font-family:Arial,sans-serif;max-width:650px;margin:0 auto;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">'
          + '<div style="background:linear-gradient(135deg,#0A2540 0%,#1e40af 100%);padding:22px 24px;text-align:center;color:#fff;">'
          + '<h1 style="color:#D4AF37;font-size:18px;margin:0 0 4px 0;letter-spacing:1px;">COLEGIO BRITÁNICO SANTA CRUZ</h1>'
          + '<p style="color:#93c5fd;font-size:12px;margin:0;letter-spacing:1px;">INSTRUMENTO OFICIAL DE EVALUACIÓN DE CARPETA PEDAGÓGICA FÍSICA</p>'
          + '</div>'
          + '<div style="padding:24px;">'
          + '<p style="font-size:14px;color:#1e293b;margin-top:0;">Estimado(a) colega <strong>' + payload.docenteNombre + '</strong>:</p>'
          + '<p style="font-size:13px;color:#475569;">Le notificamos el dictamen técnico emitido tras la verificación de su carpeta pedagógica en Secretaría Académica según la matriz oficial institucional CBSC:</p>'

          + '<div style="background:' + estadoColor + '15;border-left:5px solid ' + estadoColor + ';border-radius:8px;padding:12px 16px;margin:16px 0;">'
          + '<div style="display:flex;justify-content:space-between;align-items:center;">'
          + '<span style="font-weight:800;color:' + estadoColor + ';font-size:14px;">ESTADO: ' + estadoTxt + '</span>'
          + '<span style="background:' + estadoColor + ';color:#fff;font-size:12px;font-weight:bold;padding:2px 8px;border-radius:9999px;">' + totalCumplidos + ' / 13 (' + pctCumplimiento + '%)</span>'
          + '</div>'
          + '</div>'

          + '<table style="width:100%;border-collapse:collapse;margin:14px 0 18px 0;font-size:12px;background:#f8fafc;border-radius:6px;">'
          + '<tr><td style="padding:6px 10px;font-weight:bold;color:#475569;">Nivel y Turno:</td><td style="padding:6px 10px;">' + payload.nivel + ' · ' + payload.turno + '</td></tr>'
          + '<tr><td style="padding:6px 10px;font-weight:bold;color:#475569;">Grado(s) y Áreas:</td><td style="padding:6px 10px;">' + (payload.gradoAreas || 'Todas las áreas asignadas') + '</td></tr>'
          + '<tr><td style="padding:6px 10px;font-weight:bold;color:#475569;">Trimestre:</td><td style="padding:6px 10px;">' + payload.trimestre + '</td></tr>'
          + '<tr><td style="padding:6px 10px;font-weight:bold;color:#475569;">Ubicación en Archivo:</td><td style="padding:6px 10px;">' + (payload.ubicacionEstante || 'Secretaría Académica') + '</td></tr>'
          + '<tr><td style="padding:6px 10px;font-weight:bold;color:#475569;">Revisor(a):</td><td style="padding:6px 10px;">' + (payload.revisorNombre || emailRevisor) + ' (' + ahora + ')</td></tr>'
          + '</table>'

          // Tabla con las 3 secciones
          + '<h4 style="color:#0A2540;font-size:13px;margin:16px 0 6px 0;border-bottom:2px solid #D4AF37;padding-bottom:4px;">1. ORGANIZACIÓN PEDAGÓGICA GENERAL (7 Indicadores)</h4>'
          + '<table style="width:100%;border-collapse:collapse;margin-bottom:12px;">'
          + makeRow(1, 'Registro Docente', payload.chkRegDocente)
          + makeRow(2, 'Calendario Escolar Institucional', payload.chkCalendario)
          + makeRow(3, 'Horario de Clases', payload.chkHorario)
          + makeRow(4, 'Documentación Interna (Circulares)', payload.chkDocInterna)
          + makeRow(5, 'Filiación (Nómina y fichas de estudiantes)', payload.chkFiliacion)
          + makeRow(6, 'Registro de Notas y Dimensiones', payload.chkRegNotas)
          + makeRow(7, 'Informes de Evaluación Diagnóstica Inicial', payload.chkEvalDiagnostica)
          + '</table>'

          + '<h4 style="color:#0A2540;font-size:13px;margin:16px 0 6px 0;border-bottom:2px solid #D4AF37;padding-bottom:4px;">2. SEGUIMIENTO A DIFICULTADES COGNITIVAS (3 Indicadores)</h4>'
          + '<table style="width:100%;border-collapse:collapse;margin-bottom:12px;">'
          + makeRow(8, 'Carátula del Estudiante con foto y datos personales', payload.chkCogCaratula)
          + makeRow(9, 'Carta de Derivación aprobada por PPFF / Informes integrales', payload.chkCogDerivacion)
          + makeRow(10, 'Comunicación a PPFF: Citaciones, actas y exámenes firmados', payload.chkCogComunicacion)
          + '</table>'

          + '<h4 style="color:#0A2540;font-size:13px;margin:16px 0 6px 0;border-bottom:2px solid #D4AF37;padding-bottom:4px;">3. SEGUIMIENTO A DIFICULTADES CONDUCTUALES (3 Indicadores)</h4>'
          + '<table style="width:100%;border-collapse:collapse;margin-bottom:12px;">'
          + makeRow(11, 'Carátula del Estudiante con foto y datos personales', payload.chkCondCaratula)
          + makeRow(12, 'Derivación a Dirección de Disciplina', payload.chkCondDerivacion)
          + makeRow(13, 'Comunicación a PPFF: Citaciones, actas y notas en agenda', payload.chkCondComunicacion)
          + '</table>'

          + (payload.observaciones ? '<div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:6px;padding:12px;margin:14px 0;font-size:12px;color:#92400e;"><strong>Orientaciones / Observaciones:</strong> ' + payload.observaciones + '</div>' : '')
          + (payload.fechaSubsanacion ? '<p style="font-size:12px;color:#dc2626;font-weight:bold;">⚠️ Fecha Límite de Complementación / Subsanación: ' + payload.fechaSubsanacion + '</p>' : '')
          + '<p style="font-size:11px;color:#94a3b8;margin-top:20px;text-align:center;">Constancia Digital SHA-256: <code>' + hashConstancia + '</code><br/>Sistema de Gestión y Entrega Documental ISO 9001 · CBSC ' + obtenerGestionDocs_() + '</p>'
          + '</div></div>';

        GmailApp.sendEmail(payload.docenteEmail, asunto, 'Dictamen Oficial de Carpeta Pedagógica: ' + estadoTxt, {
          htmlBody: cuerpoHtml,
          name: 'Secretaría Académica CBSC'
        });
      }
    } catch(eMail) {
      console.warn('Error enviando notificación al docente: ' + eMail.message);
    }

    return {
      ok: true,
      idRevision: idRevision,
      hashConstancia: hashConstancia,
      mensaje: 'Dictamen oficial de carpeta pedagógica registrado exitosamente (Matriz CBSC 13 Indicadores).'
    };
  } catch(e) {
    return { ok: false, error: e.message };
  } finally {
    if (lockAdquirido) {
      try { lock.releaseLock(); } catch(eLock) {}
    }
  }
}

