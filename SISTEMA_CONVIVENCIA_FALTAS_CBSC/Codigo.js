function obtenerGestionFaltas_() {
  return (typeof CBSC_ObtenerGestionActiva === 'function') ? CBSC_ObtenerGestionActiva() : '2027';
}
/**
 * ============================================================================
 * SISTEMA DE CONVIVENCIA Y REGISTRO DE FALTAS DISCIPLINARIAS - CBSC
 * Archivo: Codigo.js
 * 
 * Backend principal: enrutador HTTP, endpoints RPC y motor de datos.
 * Reglamento base: Régimen Disciplinario Estudiantil CBSC (Art. 3-9)
 * Protocolo: Prevención de Violencia Física, Psicológica y Sexual (MINEDU Bolivia)
 * ============================================================================
 */

// ============================================================================
// CONSTANTES GLOBALES
// ============================================================================
var NOMBRE_HOJA_MAESTRA   = 'CBSC_CONVIVENCIA_FALTAS_' + obtenerGestionFaltas_();
var HOJA_REGISTRO         = 'REGISTRO_FALTAS';
var HOJA_CATALOGO         = 'CATALOGO_CONDUCTAS';
var HOJA_AUDITORIA        = 'AUDITORIA_LOG';
var VERSION_APP           = '1.0.0';
var TIMEZONE              = 'America/La_Paz';

// SpreadsheetId de padron central y centralizador global con fallback seguro a PropertiesService (Fix SEC-001)
var PADRON_SPREADSHEET_ID     = CBSC_Config_get_('PADRON_SPREADSHEET_ID', 'TU_GOOGLE_ID_AQUI');
var HOJA_INDICE_GLOBAL        = CBSC_Config_get_('HOJA_INDICE_GLOBAL', 'TU_GOOGLE_ID_AQUI');
var PESTANA_DISCIPLINA_GLOBAL = 'BD_DISCIPLINA_CBSC';

// Roles supervisores excluidos de listas regulares
var SUPERVISORES = [
  'personal.06@tu-colegio.edu.bo',
  'personal.07@tu-colegio.edu.bo',
  'personal.05@tu-colegio.edu.bo',
  'direccion@tu-colegio.edu.bo',
  'admin@tu-colegio.edu.bo',
  'personal.08@tu-colegio.edu.bo',
  'personal.09@tu-colegio.edu.bo',
  'personal.10@tu-colegio.edu.bo',
  'personal.11@tu-colegio.edu.bo',
  'personal.12@tu-colegio.edu.bo',
  'personal.13@tu-colegio.edu.bo',
  'soporte@tu-colegio.edu.bo',
  'sistemas@tu-colegio.edu.bo'
];

// ============================================================================
// PUNTO DE ENTRADA WEB APP
// ============================================================================

/**
 * Punto de entrada HTTP GET.
 * Rutas: ?page=registro (default) | ?page=expedientes | ?page=reportes
 */
function doGet(e) {
  try {
    var p = (e && e.parameter) || {};
    var pagina = p.page || p.tab || p.view || 'registro';

    // Control de Acceso Institucional y Selector Multi-Cuenta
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
          "CBSC — Convivencia & Disciplina",
          "Para acceder al Sistema de Convivencia y Registro de Faltas, debes conectar tu cuenta institucional @tu-colegio.edu.bo.",
          emailSesion
        );
      }
    }

    // URL canónica del despliegue (funciona tanto directo como desde iframe Hub)
    var SCRIPT_URL = ScriptApp.getService().getUrl();

    var template = HtmlService.createTemplateFromFile('FaltasApp');
    template.pagina          = pagina;
    template.version         = VERSION_APP;
    template.usuarioEmail    = normalizarEmail_(Session.getActiveUser().getEmail());
    template.paramEstudiante = p.estudiante || p.alumno || p.q || '';
    template.paramCurso      = p.curso || '';

    // Inyectar CBSC_SCRIPT_URL para que la navegación funcione desde el Hub
    var rawHtml = template.evaluate().getContent();
    var patchedHtml = rawHtml.replace(
      '</head>',
      '<script>var CBSC_SCRIPT_URL = "' + SCRIPT_URL + '";<\/script></head>'
    );

    return HtmlService.createHtmlOutput(patchedHtml)
      .setTitle('CBSC — Convivencia y Acompañamiento Escolar')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  } catch (err) {
    return HtmlService.createHtmlOutput('<p style="font-family:sans-serif;color:red;">Error al cargar: ' + err.message + '</p>');
  }
}


/** Incluye archivos HTML parciales (CSS / JS inline) */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

// ============================================================================
// UTILIDADES PRIVADAS
// ============================================================================

// ============================================================================
// UTILIDADES PRIVADAS — Estandarizadas vía CBSC_Utils.js (ARQ-001)
// normalizarEmail_, ahoraEnSCZ_, etc. se consumen desde CBSC_Utils.js
// ============================================================================

/**
 * Obtiene o crea la hoja maestra de Google Sheets.
 * @return {GoogleAppsScript.Spreadsheet.Spreadsheet}
 */
function obtenerHojaMaestra_() {
  var props = PropertiesService.getScriptProperties();
  var ss;
  if (typeof CBSC_ResolverIDRecurso === 'function') {
    var idRes = CBSC_ResolverIDRecurso('CONVIVENCIA_FALTAS_DB', '');
    if (idRes && idRes !== 'TU_GOOGLE_ID_AQUI') {
      try {
        ss = SpreadsheetApp.openById(idRes);
        return ss;
      } catch (eRes) {}
    }
  }
  var ssId  = props.getProperty('FALTAS_SS_ID');

  if (ssId) {
    try { ss = SpreadsheetApp.openById(ssId); } catch (e) { ssId = null; }
  }

  if (!ssId) {
    ss = SpreadsheetApp.create(NOMBRE_HOJA_MAESTRA);
    props.setProperty('FALTAS_SS_ID', ss.getId());
    inicializarEstructura_(ss);
    registrarAuditoria_(ss, 'SISTEMA', 'CREACION_HOJA', 'Hoja maestra creada: ' + ss.getId());
  }

  return ss;
}

/**
 * Inicializa las pestañas y cabeceras de la hoja maestra la primera vez.
 */
function inicializarEstructura_(ss) {
  // --- REGISTRO_FALTAS ---
  var hojaRegistro = ss.getSheetByName(HOJA_REGISTRO) || ss.insertSheet(HOJA_REGISTRO);
  if (hojaRegistro.getLastRow() === 0) {
    var encabezadosRegistro = [
      'ID_REGISTRO','FECHA_HORA','NIVEL','CODIGO_CONDUCTA','CONDUCTA_DESCRIPCION',
      'DESCRIPCION_NARRATIVA','ESTUDIANTE_NOMBRE','ESTUDIANTE_CI','CURSO','PARALELO',
      'NIVEL_EDUCATIVO','TURNO','DOCENTE_REPORTER','MEDIDA_APLICADA',
      'PROTOCOLO_VIOLENCIA','NOTIF_PADRES','NOTIF_DNA','TESTIGOS','ADJUNTO_URL',
      'ESTADO','APROBADO_POR','FECHA_ACTUALIZACION'
    ];
    hojaRegistro.appendRow(encabezadosRegistro);
    hojaRegistro.setFrozenRows(1);
    hojaRegistro.getRange(1, 1, 1, encabezadosRegistro.length)
      .setBackground('#0A2540').setFontColor('#FFFFFF').setFontWeight('bold');
  }

  // --- CATALOGO_CONDUCTAS ---
  var hojacat = ss.getSheetByName(HOJA_CATALOGO) || ss.insertSheet(HOJA_CATALOGO);
  if (hojacat.getLastRow() === 0) {
    var encCatalogo = ['NIVEL','NIVEL_NUM','CODIGO','DESCRIPCION','SANCION_DEFAULT','NORMA_APLICABLE'];
    hojacat.appendRow(encCatalogo);
    hojacat.setFrozenRows(1);
    hojacat.getRange(1, 1, 1, encCatalogo.length)
      .setBackground('#0A2540').setFontColor('#FFFFFF').setFontWeight('bold');

    // Poblar catálogo con todas las conductas del Reglamento CBSC
    var conductas = obtenerCatalogoConductas_();
    conductas.forEach(function(c) {
      hojacat.appendRow([c.nivel, c.nivelNum, c.codigo, c.descripcion, c.sancion, c.norma]);
    });
  }

  // --- AUDITORIA_LOG ---
  var hojaAudit = ss.getSheetByName(HOJA_AUDITORIA) || ss.insertSheet(HOJA_AUDITORIA);
  if (hojaAudit.getLastRow() === 0) {
    hojaAudit.appendRow(['TIMESTAMP','USUARIO','ACCION','DETALLE']);
    hojaAudit.setFrozenRows(1);
    hojaAudit.getRange(1, 1, 1, 4)
      .setBackground('#07121E').setFontColor('#D4AF37').setFontWeight('bold');
  }

  // Eliminar hoja por defecto "Hoja 1" si existe
  var hoja1 = ss.getSheetByName('Hoja 1') || ss.getSheetByName('Sheet1');
  if (hoja1) { try { ss.deleteSheet(hoja1); } catch(e) {} }
}

/** Registra una entrada en el log de auditoría */
function registrarAuditoria_(ss, usuario, accion, detalle) {
  try {
    var hojaAudit = ss.getSheetByName(HOJA_AUDITORIA);
    if (!hojaAudit) return;
    hojaAudit.appendRow([ahoraEnSCZ_(), usuario, accion, detalle]);
  } catch(e) { /* Silencioso */ }
}

/**
 * Genera un ID único para cada registro.
 * Formato: FALTA-YYYY-NNNN (ej: FALTA-2026-0042)
 */
function generarIdRegistro_(ss) {
  var hoja = ss.getSheetByName(HOJA_REGISTRO);
  var numRegistros = Math.max(0, hoja.getLastRow() - 1); // excluir encabezado
  var año = new Date().getFullYear();
  return 'FALTA-' + año + '-' + String(numRegistros + 1).padStart(4, '0');
}

// ============================================================================
// CATÁLOGO DE CONDUCTAS (Reglamento CBSC, Art. 4-7 o Personalizado)
// ============================================================================

function obtenerCatalogoConductas_() {
  // 1. Intentar leer reglamento personalizado local desde ScriptProperties
  try {
    var props = PropertiesService.getScriptProperties();
    var custom = props.getProperty('CATALOGO_REGLAMENTO_CUSTOM');
    if (custom) {
      var parsed = JSON.parse(custom);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch(eCustom) {}

  // 2. Intentar leer desde _CONFIG_PARAMETROS del Padrón Central con caché
  try {
    var cache = CacheService.getScriptCache();
    var cacheReg = cache ? cache.get('CBSC_REGLAMENTO_CACHE') : null;
    if (cacheReg) {
      var pCache = JSON.parse(cacheReg);
      if (Array.isArray(pCache) && pCache.length > 0) return pCache;
    }

    if (PADRON_SPREADSHEET_ID) {
      var ss = SpreadsheetApp.openById(PADRON_SPREADSHEET_ID);
      var shConfig = ss.getSheetByName('_CONFIG_PARAMETROS');
      if (shConfig) {
        var data = shConfig.getDataRange().getValues();
        for (var r = 1; r < data.length; r++) {
          if (data[r][0] === 'reglamentoDisciplinario' && data[r][1]) {
            var parsedSheet = JSON.parse(data[r][1]);
            if (Array.isArray(parsedSheet) && parsedSheet.length > 0) {
              if (cache) try { cache.put('CBSC_REGLAMENTO_CACHE', String(data[r][1]), 1800); } catch(eC) {}
              return parsedSheet;
            }
          }
        }
      }
    }
  } catch(eParam) {}

  // 3. Catálogo Canónico Oficial CBSC (por defecto institucional)
  return [
    // NIVEL I - FALTAS LEVES (Art. 4)
    { nivel:'LEVE', nivelNum:1, codigo:'L-01', descripcion:'Retraso injustificado al ingreso o a periodos de clase (1-3 en el mes)', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4a, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-02', descripcion:'Llegar tarde al aula después de recreos o cambios de periodo', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4b, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-03', descripcion:'Desorden menor (gritos, ruidos, juegos bruscos) que afecten la enseñanza', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4c, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-04', descripcion:'Presentarse sin uniforme reglamentario o con prendas no autorizadas', sancion:'Amonestación verbal + registro en Agenda Estudiantil', norma:'Art. 4d, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-05', descripcion:'Asistir sin tareas, libros o materiales necesarios', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4e, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-06', descripcion:'No entregar circulares, comunicados o reportes del colegio a padres/tutores', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4f, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-07', descripcion:'Consumir alimentos o bebidas en clase/laboratorio/biblioteca sin permiso; masticar chicle', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4g, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-08', descripcion:'Correr, gritar o generar ruidos estridentes en pasillos, gradas o áreas de estudio', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4h, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-09', descripcion:'Depositar basura o desperdicios fuera del contenedor correspondiente', sancion:'Amonestación verbal + acción restaurativa (limpiar área)', norma:'Art. 4i, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-10', descripcion:'Permanecer en el aula durante los recreos sin autorización del docente', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4j, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-11', descripcion:'Uso de celular, audífonos, smartwatch o dispositivos personales durante la jornada escolar', sancion:'Retención temporal del dispositivo + amonestación verbal', norma:'Art. 4, RM 001/2026, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-12', descripcion:'Falta de Integridad Académica (Nivel A): Plagio en tareas, uso indebido de IA, copia en exámenes menores', sancion:'Amonestación verbal + reelaboración del trabajo', norma:'Art. 4, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-13', descripcion:'Negar u ocultar la agenda estudiantil o dispositivos solicitados por docente o autoridad', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-14', descripcion:'Salir del aula, laboratorio o área designada sin autorización', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-15', descripcion:'Desobediencia o falta de respeto a instrucciones de docentes o personal del colegio', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-16', descripcion:'Daño por descuido o mal uso a la propiedad del colegio (rayar bancos, maltrato de equipos)', sancion:'Amonestación verbal + reparación o resarcimiento', norma:'Art. 4, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-17', descripcion:'Ingresar a áreas restringidas (sala de profesores, oficinas, laboratorios) sin supervisión', sancion:'Amonestación verbal + acción restaurativa inmediata', norma:'Art. 4, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'LEVE', nivelNum:1, codigo:'L-18', descripcion:'Arrojar objetos (papeles, borradores) a compañeros o personal del colegio', sancion:'Amonestación verbal + disculpa formal', norma:'Art. 4, Reg. CBSC ' + obtenerGestionFaltas_() },
    // NIVEL II - FALTAS GRAVES (Art. 5)
    { nivel:'GRAVE', nivelNum:2, codigo:'G-01', descripcion:'Uso de lenguaje ofensivo, degradante o humillante (palabras soeces, burlas, apodos despectivos)', sancion:'Amonestación escrita + citación padres + disculpa formal', norma:'Art. 5a, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-02', descripcion:'Juegos bruscos o riñas que pongan en peligro la integridad física dentro o fuera del aula', sancion:'Amonestación escrita + citación padres + acciones restaurativas', norma:'Art. 5b, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-03', descripcion:'Reincidencia: más de 3 faltas de Nivel I en el mismo trimestre', sancion:'Amonestación escrita + citación padres + Compromiso de Mejora Conductual', norma:'Art. 5c, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-04', descripcion:'Acoso Escolar (Bullying): violencia, hostigamiento o exclusión sistemática contra un par', sancion:'Amonestación escrita + citación padres + plan de intervención psicopedagógico', norma:'Art. 5m, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 548' },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-05', descripcion:'Ciberacoso (Cyberbullying): uso de redes sociales o chats para denigrar, amenazar o exponer intimidad', sancion:'Amonestación escrita + citación padres + acciones restaurativas + posible denuncia', norma:'Art. 5n, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 1636' },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-06', descripcion:'Abandono del colegio durante el horario escolar sin autorización escrita de la Dirección y presencia del tutor', sancion:'Amonestación escrita + citación padres inmediata', norma:'Art. 5o, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 548' },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-07', descripcion:'Consumo o tenencia de tabaco, cigarrillos electrónicos (vapes), alcohol o inhalantes en el colegio', sancion:'Amonestación escrita + citación padres + confiscación + orientación psicológica', norma:'Art. 5, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 548 Art. 147' },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-08', descripcion:'Agresión Física: golpes, peleas que resulten en daño físico', sancion:'Amonestación escrita + citación padres + acciones restaurativas + posible denuncia', norma:'Art. 5, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 548; Cód. Penal' },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-09', descripcion:'Falta de Integridad Académica (Nivel B): fraude sistemático en exámenes trimestrales o suplantación de identidad', sancion:'Amonestación escrita + calificación 0 + citación padres + Compromiso de Mejora', norma:'Art. 5, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-10', descripcion:'Discriminación: actos de racismo, discriminación por género, religión o condición socioeconómica', sancion:'Amonestación escrita + citación padres + plan de intervención + posible denuncia', norma:'Art. 5, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 045' },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-11', descripcion:'Vulneración de la imagen institucional: actos inmorales o desórdenes públicos portando uniforme', sancion:'Amonestación escrita + citación padres + acciones restaurativas integrales', norma:'Art. 5, Reg. CBSC ' + obtenerGestionFaltas_() },
    { nivel:'GRAVE', nivelNum:2, codigo:'G-12', descripcion:'Reincidencia Grave: acumular dos o más faltas de Nivel II sancionadas en el mismo año escolar', sancion:'Amonestación escrita + citación padres + proceso disciplinario escalado a Nivel III', norma:'Art. 5, Reg. CBSC ' + obtenerGestionFaltas_() },
    // NIVEL III - FALTAS MUY GRAVES (Art. 6)
    { nivel:'MUY GRAVE', nivelNum:3, codigo:'MG-01', descripcion:'Tráfico y microtráfico: posesión con fines de distribución o suministro de narcóticos', sancion:'Suspensión 1-5 días + plan de intervención + notificación DNA + denuncia policial', norma:'Art. 6a, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 548; Cód. Penal' },
    { nivel:'MUY GRAVE', nivelNum:3, codigo:'MG-02', descripcion:'Portación de armas: armas de fuego, armas blancas (navajas, cuchillos) o artefactos explosivos', sancion:'Suspensión 1-5 días + notificación DNA + denuncia policial inmediata', norma:'Art. 6b, Reg. CBSC ' + obtenerGestionFaltas_() + '; Cód. Penal' },
    { nivel:'MUY GRAVE', nivelNum:3, codigo:'MG-03', descripcion:'Delitos contra la Libertad Sexual: toques impúdicos, exhibicionismo, acoso sexual', sancion:'Suspensión 1-5 días + protocolo de violencia activado + notificación DNA + denuncia', norma:'Art. 6c, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 1636; Ley 348' },
    { nivel:'MUY GRAVE', nivelNum:3, codigo:'MG-04', descripcion:'Difusión de material pornográfico (incluyendo deepfakes generados por IA de carácter sexual)', sancion:'Suspensión 1-5 días + protocolo de violencia + notificación DNA + denuncia', norma:'Art. 6c, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 1636' },
    { nivel:'MUY GRAVE', nivelNum:3, codigo:'MG-05', descripcion:'Agresiones gravísimas: actos de violencia que pongan en riesgo la vida o causen lesiones permanentes', sancion:'Suspensión 1-5 días + protocolo de violencia + notificación DNA + denuncia policial', norma:'Art. 6e, Reg. CBSC ' + obtenerGestionFaltas_() + '; Cód. Penal Art. 270-271' },
    { nivel:'MUY GRAVE', nivelNum:3, codigo:'MG-06', descripcion:'Robo y hurto: apoderarse de bienes ajenos con fuerza, intimidación o engaño', sancion:'Suspensión 1-5 días + restitución del bien + notificación DNA + posible denuncia', norma:'Art. 6f, Reg. CBSC ' + obtenerGestionFaltas_() + '; Cód. Penal' },
    { nivel:'MUY GRAVE', nivelNum:3, codigo:'MG-07', descripcion:'Pertenecer, fomentar o formar parte de pandillas con fines delictivos o de amedrentamiento', sancion:'Suspensión 1-5 días + plan de intervención especializado + notificación DNA', norma:'Art. 6h, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 548' },
    { nivel:'MUY GRAVE', nivelNum:3, codigo:'MG-08', descripcion:'Reincidencia Muy Grave: acumular dos faltas de Nivel III sancionadas en el mismo año escolar', sancion:'Suspensión 1-5 días + proceso de retiro definitivo iniciado', norma:'Art. 6i, Reg. CBSC ' + obtenerGestionFaltas_() },
    // NIVEL IV - FALTAS GRAVÍSIMAS / TIPO PENAL (Art. 7)
    { nivel:'GRAVÍSIMA', nivelNum:4, codigo:'GR-01', descripcion:'Delito tipificado en Ley 548 (Código Niña, Niño y Adolescente) cometido en el ámbito escolar', sancion:'Retiro Definitivo + remisión inmediata a autoridades policiales/judiciales + Dirección Distrital', norma:'Art. 7, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 548' },
    { nivel:'GRAVÍSIMA', nivelNum:4, codigo:'GR-02', descripcion:'Delito tipificado en el Código Penal Boliviano cometido en el ámbito escolar', sancion:'Retiro Definitivo + remisión inmediata a autoridades policiales/judiciales', norma:'Art. 7, Reg. CBSC ' + obtenerGestionFaltas_() + '; Cód. Penal Bolivia' },
    { nivel:'GRAVÍSIMA', nivelNum:4, codigo:'GR-03', descripcion:'Delito tipificado en Ley 1636 (libertad sexual) cometido en el ámbito escolar', sancion:'Retiro Definitivo + protocolo de violencia + remisión a autoridades policiales/judiciales', norma:'Art. 7, Reg. CBSC ' + obtenerGestionFaltas_() + '; Ley 1636' },
    { nivel:'GRAVÍSIMA', nivelNum:4, codigo:'GR-04', descripcion:'Violación o agresión sexual confirmada (Art. 308 CP y Art. 83 Ley 348)', sancion:'Retiro Definitivo + protocolo de violencia activado + denuncia penal inmediata', norma:'Art. 7, Reg. CBSC ' + obtenerGestionFaltas_() + '; Art. 308 CP; Ley 348' }
  ];
}

// ============================================================================
// ENDPOINTS RPC (llamados desde el frontend via google.script.run)
// ============================================================================

/**
 * Devuelve información del usuario activo actual.
 * @return {Object} {email, nombre}
 */
function obtenerInfoUsuario() {
  try {
    var email = normalizarEmail_(Session.getActiveUser().getEmail());
    return { ok: true, email: email };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Devuelve el catálogo completo de conductas tipificadas por nivel.
 * @return {Object} {ok, datos: Array}
 */
function obtenerCatalogoFaltas() {
  try {
    return { ok: true, datos: obtenerCatalogoConductas_() };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Registra un nuevo incidente disciplinario en la hoja maestra.
 * @param {Object} payload Datos del formulario de registro
 * @return {Object} {ok, idRegistro}
 */
function registrarFaltaDisciplinaria(payload) {
  var lock = LockService.getScriptLock();
  try {
    if (!payload) throw new Error('No se recibieron datos del formulario.');
    lock.waitLock(10000); // Exclusión mutua para evitar colisiones de ID y sobreescrituras concurrentes

    var ss     = obtenerHojaMaestra_();
    var hoja   = ss.getSheetByName(HOJA_REGISTRO);
    var email  = normalizarEmail_(Session.getActiveUser().getEmail());
    var id     = generarIdRegistro_(ss);
    var ahora  = ahoraEnSCZ_();

    // Validaciones básicas
    if (!payload.nivel || !payload.codigoConducta) {
      throw new Error('Nivel y conducta son obligatorios.');
    }
    if (!payload.estudianteNombre || !payload.estudianteCurso) {
      throw new Error('Datos del estudiante son obligatorios.');
    }
    if ((payload.nivel === 'MUY GRAVE' || payload.nivel === 'GRAVÍSIMA') && !payload.protocoloViolencia) {
      throw new Error('Para faltas Muy Graves o Gravísimas se debe indicar si se activó el Protocolo de Prevención de Violencia.');
    }

    // Estandarización institucional CBSC: nombres en MAYÚSCULAS y no vacíos
    var nombreEstudiante = CBSC_formatearNombreEstudianteMayusculas(payload.estudianteNombre);
    var docenteReporter = CBSC_formatearNombreMayusculas(payload.docenteReporter || '', email);
    payload.estudianteNombre = nombreEstudiante;

    var fila = [
      id,
      ahora,
      payload.nivel || '',
      payload.codigoConducta || '',
      payload.conductaDescripcion || '',
      payload.descripcionNarrativa || '',
      nombreEstudiante,
      payload.estudianteCI || '',
      payload.estudianteCurso || '',
      payload.estudianteParalelo || '',
      payload.nivelEducativo || '',
      payload.turno || '',
      docenteReporter,
      payload.medidaAplicada || '',
      payload.protocoloViolencia ? 'SÍ' : 'NO',
      payload.notifPadres ? 'SÍ' : 'NO',
      payload.notifDNA ? 'SÍ' : 'NO',
      payload.testigos || '',
      payload.adjuntoUrl || '',
      'ACTIVO',
      '',
      ahora
    ];

    hoja.appendRow(fila);
    registrarAuditoria_(ss, email, 'REGISTRO_FALTA', id + ' | ' + payload.nivel + ' | ' + nombreEstudiante);

    // Colorear la fila según el nivel
    var ultimaFila = hoja.getLastRow();
    var colores = { 'LEVE': '#FEF9C3', 'GRAVE': '#FED7AA', 'MUY GRAVE': '#FCA5A5', 'GRAVÍSIMA': '#F3E8FF' };
    var color = colores[payload.nivel] || '#FFFFFF';
    hoja.getRange(ultimaFila, 1, 1, fila.length).setBackground(color);

    // Interconexión Global: Espejar en la Base Centralizadora de Trazabilidad
    espejarEnBaseCentral_(payload, id, ahora);

    return { ok: true, idRegistro: id, mensaje: 'Registro guardado exitosamente.' };

  } catch(e) {
    return { ok: false, error: e.message };
  } finally {
    try { lock.releaseLock(); } catch(eLock) {}
  }
}

/**
 * Espeja el incidente disciplinario a la Base Centralizadora Global
 * para interoperabilidad directa con Trazabilidad Holística y Sociometría.
 */
function espejarEnBaseCentral_(payload, id, ahora) {
  try {
    var ssCentral = SpreadsheetApp.openById(HOJA_INDICE_GLOBAL);
    var shCentral = ssCentral.getSheetByName(PESTANA_DISCIPLINA_GLOBAL);
    if (!shCentral) {
      shCentral = ssCentral.insertSheet(PESTANA_DISCIPLINA_GLOBAL);
      var cabeceras = ['ID_REGISTRO','FECHA','NIVEL','CODIGO','CONDUCTA','ESTUDIANTE','CI','CURSO','PARALELO','MEDIDA','PROTOCOLO_VIOLENCIA','ESTADO'];
      shCentral.appendRow(cabeceras);
      shCentral.setFrozenRows(1);
      shCentral.getRange(1, 1, 1, cabeceras.length).setBackground('#0A2540').setFontColor('#FFFFFF').setFontWeight('bold');
    }
    shCentral.appendRow([
      id,
      ahora,
      payload.nivel || '',
      payload.codigoConducta || '',
      payload.conductaDescripcion || '',
      payload.estudianteNombre || '',
      payload.estudianteCI || '',
      payload.estudianteCurso || '',
      payload.estudianteParalelo || '',
      payload.medidaAplicada || '',
      payload.protocoloViolencia ? 'SÍ' : 'NO',
      'ACTIVO'
    ]);
  } catch(errCentral) {
    console.warn('Interconexión con Hoja Centralizada diferida:', errCentral.message);
  }
}

/**
 * Helpers para detección de adaptaciones curriculares, NEE y neurodivergencia
 */
function findColAdaptacion_(headers) {
  var aliases = ['ADAPTACION', 'ADAPTACIÓN', 'NEE', 'NEURODIVERGENTE', 'CONDICION', 'CONDICIÓN', 'DUA', 'INCLUSION', 'OBSERVACION'];
  for (var a = 0; a < aliases.length; a++) {
    var t = aliases[a];
    for (var h = 0; h < headers.length; h++) {
      if (headers[h] === t || headers[h].indexOf(t) !== -1) return h;
    }
  }
  return headers.length > 13 ? 13 : -1;
}

function esNeurodivergenteOAdaptacion_(val) {
  if (val === null || val === undefined) return { esNeuro: false, detalle: '' };
  var s = String(val).trim();
  var upper = s.toUpperCase();
  if (!s || upper === 'NO' || upper === '0' || upper === 'N' || upper === 'FALSE' || upper === 'NINGUNA' || upper === 'NORMAL' || upper === 'REGULAR' || upper === '-' || upper === 'NINGUNO') {
    return { esNeuro: false, detalle: '' };
  }
  return { esNeuro: true, detalle: s };
}

function deducirNivelDeCurso_(curso) {
  var c = (curso || '').toUpperCase();
  if (c.indexOf('INICIAL') !== -1 || c.indexOf('KINDER') !== -1 || c.indexOf('PRE-KINDER') !== -1 || c.indexOf('NIDO') !== -1) return 'INICIAL';
  if (c.indexOf('SECUNDARIA') !== -1) return 'SECUNDARIA';
  if (c.indexOf('PRIMARIA') !== -1) return 'PRIMARIA';
  return 'PRIMARIA';
}

function deducirTurnoDeCurso_(curso) {
  var c = (curso || '').toUpperCase();
  if (c.indexOf('TT') !== -1 || c.indexOf('TARDE') !== -1) return 'Tarde';
  return 'Mañana';
}

function buscarInfoEstudianteEnPadron_(query) {
  try {
    var q = (query || '').toLowerCase().trim();
    if (!q) return { encontrado: false };

    var ss = SpreadsheetApp.openById(PADRON_SPREADSHEET_ID);
    var sh = ss.getSheetByName('Hoja1') || ss.getSheets()[0];
    var data = sh.getDataRange().getValues();
    if (!data || data.length < 2) return { encontrado: false };

    var headers = data[0].map(function(h) { return String(h || '').trim().toUpperCase(); });
    var colsPad = (typeof CBSC_DetectarColumnasPadronHoja1_ === 'function')
      ? CBSC_DetectarColumnasPadronHoja1_(data[0])
      : null;
    var idxAdapt = findColAdaptacion_(headers);

    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      var info = (colsPad && typeof CBSC_ExtraerFilaPadronHoja1_ === 'function')
        ? CBSC_ExtraerFilaPadronHoja1_(r, colsPad)
        : null;
      var rawNom = info ? info.nombreCompleto : (String(r[2] || '').trim() + ' ' + String(r[3] || '').trim() + ' ' + String(r[4] || '').trim()).replace(/\s+/g, ' ').trim();
      var nom = CBSC_formatearNombreEstudianteMayusculas(rawNom);
      var ci = info ? (info.ci || info.codAlu) : String(r[1] || '').trim();
      if (!nom && !ci) continue;

      if (nom.toLowerCase() === q || ci.toLowerCase() === q || nom.toLowerCase().indexOf(q) !== -1 || (ci && ci.indexOf(q) !== -1)) {
        var rawAdapt = info && info.adaptacion ? info.adaptacion : (idxAdapt !== -1 ? r[idxAdapt] : (r.length > 13 ? r[13] : ''));
        var neuroInfo = esNeurodivergenteOAdaptacion_(rawAdapt);
        var cur = info ? info.curso : String(r[0] || '').trim();
        var niv = (info && info.nivel) ? info.nivel : deducirNivelDeCurso_(cur);
        var tur = (info && info.turno) ? (info.turno === 'TT' ? 'Tarde' : 'Mañana') : deducirTurnoDeCurso_(cur);

        return {
          encontrado: true,
          nombre: nom,
          ci: ci,
          curso: cur,
          paralelo: (info && info.paralelo) ? info.paralelo : '',
          turno: tur || 'Mañana',
          nivel: niv || 'Primaria',
          esNeurodivergente: neuroInfo.esNeuro,
          detalleAdaptacion: neuroInfo.detalle
        };
      }
    }
  } catch(e) {
    console.warn('buscarInfoEstudianteEnPadron_ error: ' + e.message);
  }
  return { encontrado: false };
}

/**
 * Busca estudiantes en el Padrón Central CBSC con autocompletado en tiempo real.
 * Fuente Única de Verdad: PADRON_SPREADSHEET_ID (TU_GOOGLE_ID_AQUI)
 * @param {string} q Término de búsqueda (nombre o CI)
 * @return {Object} {ok: boolean, estudiantes: Array}
 */
function buscarEstudiantesPadron(q) {
  try {
    if (!q || q.trim().length < 2) return { ok: true, estudiantes: [] };
    var query = q.trim().toLowerCase();

    // FIX PERF-003: Usar chunking de CBSC_Utils para cachear el Padrón completo (>100KB)
    var nomina = CBSC_Cache_getLarge_('PADRON_CACHE_DISCIPLINA_V3');

    if (!nomina) {
      var ss = SpreadsheetApp.openById(PADRON_SPREADSHEET_ID);
      var sh = ss.getSheetByName('Hoja1') || ss.getSheets()[0];
      var data = sh.getDataRange().getValues();
      if (!data || data.length < 2) return { ok: true, estudiantes: [] };

      var headers = data[0].map(function(h) { return String(h || '').trim().toUpperCase(); });
      var colsPad = (typeof CBSC_DetectarColumnasPadronHoja1_ === 'function')
        ? CBSC_DetectarColumnasPadronHoja1_(data[0])
        : null;
      var idxAdapt = findColAdaptacion_(headers);

      nomina = [];
      for (var i = 1; i < data.length; i++) {
        var r = data[i];
        var info = (colsPad && typeof CBSC_ExtraerFilaPadronHoja1_ === 'function')
          ? CBSC_ExtraerFilaPadronHoja1_(r, colsPad)
          : null;
        var rawNom = info ? info.nombreCompleto : (String(r[2] || '').trim() + ' ' + String(r[3] || '').trim() + ' ' + String(r[4] || '').trim()).replace(/\s+/g, ' ').trim();
        var n = CBSC_formatearNombreEstudianteMayusculas(rawNom);
        if (!n) continue;
        var rawAdapt = info && info.adaptacion ? info.adaptacion : (idxAdapt !== -1 ? r[idxAdapt] : (r.length > 13 ? r[13] : ''));
        var neuroInfo = esNeurodivergenteOAdaptacion_(rawAdapt);
        var cur = info ? info.curso : String(r[0] || '').trim();
        var niv = (info && info.nivel) ? info.nivel : deducirNivelDeCurso_(cur);
        var tur = (info && info.turno) ? (info.turno === 'TT' ? 'Tarde' : 'Mañana') : deducirTurnoDeCurso_(cur);

        nomina.push({
          nombre: n,
          ci: info ? (info.ci || info.codAlu) : String(r[1] || '').trim(),
          curso: cur,
          paralelo: (info && info.paralelo) ? info.paralelo : '',
          turno: tur,
          nivel: niv,
          esNeurodivergente: neuroInfo.esNeuro,
          detalleAdaptacion: neuroInfo.detalle
        });
      }
      // FIX PERF-003: Almacenar la nómina particionada en CacheService (30 min)
      CBSC_Cache_putLarge_('PADRON_CACHE_DISCIPLINA_V3', nomina, 1800);
    }

    var resultados = [];
    for (var k = 0; k < nomina.length; k++) {
      var est = nomina[k];
      if (est.nombre.toLowerCase().indexOf(query) !== -1 || est.ci.toLowerCase().indexOf(query) !== -1) {
        resultados.push(est);
        if (resultados.length >= 8) break;
      }
    }

    return { ok: true, estudiantes: resultados };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Obtiene la lista oficial completa y real de estudiantes para un curso específico.
 * Utiliza el motor transversal CBSC_ObtenerEstudiantesCursoCompleto_ garantizando:
 * - 100% de estudiantes reales desde la Hoja Oficial del Curso o Padrón Central.
 * - Enriquecimiento con información neurodivergente (NEE / DUA) y CI.
 * - Cero estudiantes ficticios ni listas truncadas.
 * - Aceleración por CacheService en memoria (< 100 ms).
 *
 * @param {string} curso Nombre o variación del curso seleccionado.
 * @return {Object} { ok: boolean, estudiantes: Array<Object>, total: number }
 */
function obtenerEstudiantesCurso(curso) {
  try {
    if (!curso) return { ok: true, estudiantes: [], total: 0 };
    var lista = CBSC_ObtenerEstudiantesCursoCompleto_(curso);
    return {
      ok: true,
      estudiantes: lista,
      total: lista.length
    };
  } catch (e) {
    Logger.log('Error en obtenerEstudiantesCurso: ' + e.message);
    return { ok: false, error: e.message, estudiantes: [], total: 0 };
  }
}


/**
 * Obtiene el expediente disciplinario de un estudiante buscando por nombre o CI.
 * Incluye metadatos oficiales del Padrón Central: Turno, Nivel, Curso, Paralelo y Condición Neurodivergente/NEE.
 * @param {string} query Nombre o CI del estudiante
 * @return {Object} {ok, total, incidentes: Array, semaforo, estudiante: Object}
 */
function obtenerExpedienteEstudiante(query) {
  try {
    if (!query || query.trim().length < 2) {
      return { ok: false, error: 'Ingresa al menos 2 caracteres para buscar.' };
    }

    var q = query.toLowerCase().trim();

    // 1. Buscar metadatos oficiales en el Padrón Central
    var datosPadron = buscarInfoEstudianteEnPadron_(q);

    var ss    = obtenerHojaMaestra_();
    var hoja  = ss.getSheetByName(HOJA_REGISTRO);
    var datos = hoja.getDataRange().getValues();
    var encab = datos[0];

    // Índices de columnas
    var iNombre = encab.indexOf('ESTUDIANTE_NOMBRE');
    var iCI     = encab.indexOf('ESTUDIANTE_CI');
    var iNivel  = encab.indexOf('NIVEL');
    var iFecha  = encab.indexOf('FECHA_HORA');
    var iCodigo = encab.indexOf('CODIGO_CONDUCTA');
    var iDesc   = encab.indexOf('CONDUCTA_DESCRIPCION');
    var iNarr   = encab.indexOf('DESCRIPCION_NARRATIVA');
    var iMedida = encab.indexOf('MEDIDA_APLICADA');
    var iCurso  = encab.indexOf('CURSO');
    var iParal  = encab.indexOf('PARALELO');
    var iEst    = encab.indexOf('ESTADO');
    var iId     = encab.indexOf('ID_REGISTRO');
    var iDoc    = encab.indexOf('DOCENTE_REPORTER');

    var incidentes = [];
    var contadores = { 'LEVE': 0, 'GRAVE': 0, 'MUY GRAVE': 0, 'GRAVÍSIMA': 0 };

    for (var i = 1; i < datos.length; i++) {
      var fila = datos[i];
      if (!fila[iNombre]) continue;
      var nombre = String(fila[iNombre]).toLowerCase();
      var ci     = String(fila[iCI] || '').toLowerCase();

      var match = false;
      if (nombre.indexOf(q) >= 0 || (ci && ci.indexOf(q) >= 0)) {
        match = true;
      } else if (datosPadron.encontrado) {
        if (nombre.indexOf(datosPadron.nombre.toLowerCase()) >= 0 || (datosPadron.ci && ci.indexOf(datosPadron.ci.toLowerCase()) >= 0)) {
          match = true;
        }
      }

      if (match) {
        var nivel = fila[iNivel] || '';
        if (contadores.hasOwnProperty(nivel)) contadores[nivel]++;

        var fFecha = fila[iFecha];
        var fechaStr = '';
        if (fFecha instanceof Date) {
          fechaStr = Utilities.formatDate(fFecha, TIMEZONE, 'yyyy-MM-dd HH:mm');
        } else {
          fechaStr = String(fFecha || '');
        }

        incidentes.push({
          id: fila[iId],
          fecha: fechaStr,
          nivel: nivel,
          codigo: fila[iCodigo],
          conducta: fila[iDesc],
          narrativa: fila[iNarr],
          medida: fila[iMedida],
          curso: (fila[iCurso] || '') + ' ' + (fila[iParal] || ''),
          estado: fila[iEst],
          docente: CBSC_formatearNombreMayusculas(fila[iDoc])
        });

        // Respaldo de metadatos si no se hallaron en el padrón
        if (!datosPadron.encontrado) {
          datosPadron.nombre = CBSC_formatearNombreEstudianteMayusculas(fila[iNombre]);
          datosPadron.ci = fila[iCI] || '';
          datosPadron.curso = fila[iCurso] || '';
          datosPadron.paralelo = fila[iParal] || '';
          datosPadron.nivel = deducirNivelDeCurso_(fila[iCurso]);
          datosPadron.turno = deducirTurnoDeCurso_(fila[iCurso]);
        }
      }
    }

    if (!datosPadron.encontrado && incidentes.length === 0) {
      return { ok: true, total: 0, incidentes: [], contadores: contadores, semaforo: 'VERDE', estudiante: null };
    }

    // Semáforo de riesgo
    var semaforo = 'VERDE';
    if (contadores['MUY GRAVE'] >= 1 || contadores['GRAVÍSIMA'] >= 1) semaforo = 'ROJO';
    else if (contadores['GRAVE'] >= 2) semaforo = 'NARANJA';
    else if (contadores['GRAVE'] >= 1 || contadores['LEVE'] >= 3) semaforo = 'AMARILLO';

    // Ordenar por fecha desc
    incidentes.sort(function(a, b) { return b.fecha > a.fecha ? 1 : -1; });

    return {
      ok: true,
      total: incidentes.length,
      incidentes: incidentes,
      contadores: contadores,
      semaforo: semaforo,
      estudiante: {
        nombre: CBSC_formatearNombreEstudianteMayusculas(datosPadron.nombre || query),
        ci: datosPadron.ci || '',
        turno: datosPadron.turno || 'Mañana',
        nivel: datosPadron.nivel || 'Primaria',
        curso: datosPadron.curso || 'No especificado',
        paralelo: datosPadron.paralelo || '',
        esNeurodivergente: !!datosPadron.esNeurodivergente,
        detalleAdaptacion: datosPadron.detalleAdaptacion || ''
      }
    };

  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Obtiene datos estadísticos para el dashboard de reportes.
 * Soporta formateo robusto de objetos Date y strings ISO, además de filtro por 'TODOS'.
 * @param {string} mes Formato 'YYYY-MM' o 'TODOS' (opcional). Default: mes actual.
 * @return {Object} {ok, kpis, top5conductas, alertas, porNivel, porCurso}
 */
function obtenerDatosReporte(mes) {
  try {
    var ss    = obtenerHojaMaestra_();
    var hoja  = ss.getSheetByName(HOJA_REGISTRO);
    var datos = hoja.getDataRange().getValues();
    var encab = datos[0];

    var mesFiltro = (mes || '').toString().trim();
    if (!mesFiltro) {
      mesFiltro = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM');
    }

    var iNivel  = encab.indexOf('NIVEL');
    var iFecha  = encab.indexOf('FECHA_HORA');
    var iCodigo = encab.indexOf('CODIGO_CONDUCTA');
    var iDesc   = encab.indexOf('CONDUCTA_DESCRIPCION');
    var iCurso  = encab.indexOf('CURSO');
    var iParal  = encab.indexOf('PARALELO');
    var iNom    = encab.indexOf('ESTUDIANTE_NOMBRE');

    var totalMes = 0;
    var contNivel   = { 'LEVE': 0, 'GRAVE': 0, 'MUY GRAVE': 0, 'GRAVÍSIMA': 0 };
    var contCurso   = {};
    var contConducta= {};
    var estudiantesConFaltas = {};
    var alertas     = [];

    for (var i = 1; i < datos.length; i++) {
      var fila = datos[i];
      if (!fila[iNivel] && !fila[iNom]) continue;

      var fechaRaw = fila[iFecha];
      var fechaStr = '';
      if (fechaRaw instanceof Date) {
        fechaStr = Utilities.formatDate(fechaRaw, TIMEZONE, 'yyyy-MM-dd');
      } else if (fechaRaw) {
        var d = new Date(fechaRaw);
        if (!isNaN(d.getTime())) {
          fechaStr = Utilities.formatDate(d, TIMEZONE, 'yyyy-MM-dd');
        } else {
          fechaStr = String(fechaRaw).trim();
        }
      }

      if (mesFiltro !== 'TODOS' && mesFiltro !== 'ALL' && mesFiltro !== 'GESTION') {
        if (!fechaStr.startsWith(mesFiltro)) continue;
      }

      totalMes++;
      var nivel   = String(fila[iNivel] || '').trim().toUpperCase();
      var curso   = (fila[iCurso] || '') + ' ' + (fila[iParal] || '').trim();
      curso       = curso.trim() || 'Sin curso asignado';
      var conducta= fila[iDesc] || fila[iCodigo] || 'Sin clasificar';
      var nombre  = CBSC_formatearNombreEstudianteMayusculas(String(fila[iNom] || '').trim());

      if (contNivel.hasOwnProperty(nivel)) {
        contNivel[nivel]++;
      } else {
        if (nivel.indexOf('LEVE') !== -1) contNivel['LEVE']++;
        else if (nivel.indexOf('MUY') !== -1) contNivel['MUY GRAVE']++;
        else if (nivel.indexOf('GRAV') !== -1) contNivel['GRAVÍSIMA']++;
        else if (nivel.indexOf('GRAVE') !== -1) contNivel['GRAVE']++;
      }
      contCurso[curso]   = (contCurso[curso]   || 0) + 1;
      contConducta[conducta] = (contConducta[conducta] || 0) + 1;

      if (nombre) {
        if (!estudiantesConFaltas[nombre]) estudiantesConFaltas[nombre] = { leve:0, grave:0, muyGrave:0, gravisima:0, curso: curso };
        if (nivel === 'LEVE')      estudiantesConFaltas[nombre].leve++;
        if (nivel === 'GRAVE')     estudiantesConFaltas[nombre].grave++;
        if (nivel === 'MUY GRAVE') estudiantesConFaltas[nombre].muyGrave++;
        if (nivel === 'GRAVÍSIMA') estudiantesConFaltas[nombre].gravisima++;
      }
    }

    // Top 5 conductas
    var top5 = Object.entries(contConducta)
      .sort(function(a,b){ return b[1]-a[1]; })
      .slice(0,5)
      .map(function(e){ return { conducta: e[0], total: e[1] }; });

    // Top 5 cursos
    var topCursos = Object.entries(contCurso)
      .sort(function(a,b){ return b[1]-a[1]; })
      .slice(0,5)
      .map(function(e){ return { curso: e[0], total: e[1] }; });

    // Alertas: estudiantes con ≥2 faltas GRAVES (en riesgo de escalar a Nivel III)
    Object.entries(estudiantesConFaltas).forEach(function(entry) {
      var nom = entry[0]; var f = entry[1];
      if (f.muyGrave >= 1 || f.gravisima >= 1) {
        alertas.push({ nombre: nom, tipo: 'CRÍTICO', razon: 'Tiene falta(s) Muy Grave o Gravísima registrada(s).' });
      } else if (f.grave >= 2) {
        alertas.push({ nombre: nom, tipo: 'ATENCIÓN', razon: 'Acumula ' + f.grave + ' falta(s) Grave(s) — próximo a escalar a Nivel III.' });
      }
    });

    return {
      ok: true,
      mes: mesFiltro === 'TODOS' ? 'Gestión ' + obtenerGestionFaltas_() + ' Completa' : mesFiltro,
      total: totalMes,
      porNivel: contNivel,
      top5Conductas: top5,
      topCursos: topCursos,
      alertas: alertas
    };

  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Genera un Informe Oficial PDF (vía Google Doc) de un estudiante.
 * @param {string} nombreEstudiante Nombre del estudiante
 * @return {Object} {ok, url}
 */
function generarInformeExpediente(nombreEstudiante) {
  try {
    nombreEstudiante = CBSC_formatearNombreEstudianteMayusculas(nombreEstudiante);
    var ss      = obtenerHojaMaestra_();
    var email   = normalizarEmail_(Session.getActiveUser().getEmail());
    var result  = obtenerExpedienteEstudiante(nombreEstudiante);
    if (!result.ok) throw new Error(result.error);

    var incidentes  = result.incidentes;
    var contadores  = result.contadores;
    var semaforo    = result.semaforo;
    var fechaHoy    = Utilities.formatDate(new Date(), TIMEZONE, 'dd/MM/yyyy');

    // Crear Google Doc
    var titulo = 'CBSC — Informe Formativo de Convivencia Escolar — ' + nombreEstudiante + ' — ' + fechaHoy;
    var doc    = DocumentApp.create(titulo);
    var body   = doc.getBody();

    // Encabezado
    var encabezado = body.appendParagraph('COLEGIO BRITÁNICO SANTA CRUZ');
    encabezado.setHeading(DocumentApp.ParagraphHeading.HEADING1);
    encabezado.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

    body.appendParagraph('Informe Oficial de Convivencia y Acompañamiento Formativo — Gestión ' + obtenerGestionFaltas_())
      .setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    body.appendParagraph('Fecha de emisión: ' + fechaHoy + ' | Emitido por: ' + email)
      .setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    body.appendParagraph('Marco normativo: Reglamento de Convivencia CBSC ' + obtenerGestionFaltas_() + ' y Ley 548 (Código Niña, Niño y Adolescente)')
      .setAlignment(DocumentApp.HorizontalAlignment.CENTER);

    body.appendHorizontalRule();

    // Resumen del estudiante
    body.appendParagraph('Estudiante: ' + nombreEstudiante)
      .setHeading(DocumentApp.ParagraphHeading.HEADING2);
    body.appendParagraph('Total de situaciones y acuerdos formativos registrados: ' + incidentes.length);
    body.appendParagraph('• Situaciones Leves (Nivel I - Diálogo reflexivo): ' + contadores['LEVE']);
    body.appendParagraph('• Situaciones Graves (Nivel II - Compromiso de mejora): ' + contadores['GRAVE']);
    body.appendParagraph('• Situaciones Muy Graves (Nivel III - Acompañamiento integral): ' + contadores['MUY GRAVE']);
    body.appendParagraph('• Situaciones de Máxima Atención (Nivel IV): ' + contadores['GRAVÍSIMA']);
    body.appendParagraph('Estado de Acompañamiento Pedagógico: ' + semaforo);
    body.appendHorizontalRule();

    // Timeline de incidentes
    body.appendParagraph('Registro Cronológico de Situaciones y Acuerdos Formativos')
      .setHeading(DocumentApp.ParagraphHeading.HEADING2);

    incidentes.forEach(function(inc, idx) {
      body.appendParagraph((idx + 1) + '. [' + inc.nivel + '] — Código: ' + inc.codigo)
        .setHeading(DocumentApp.ParagraphHeading.HEADING3);
      body.appendParagraph('Fecha: ' + inc.fecha);
      body.appendParagraph('Conducta observada: ' + inc.conducta);
      if (inc.narrativa) body.appendParagraph('Descripción contextual: ' + inc.narrativa);
      body.appendParagraph('Acuerdo o medida pedagógica restaurativa: ' + inc.medida);
      body.appendParagraph('Curso: ' + inc.curso + ' | Registrado por: ' + inc.docente);
      body.appendParagraph('Estado del caso: ' + inc.estado);
      body.appendHorizontalRule();
    });

    // Marco de compromiso colaborativo
    body.appendParagraph('Compromiso Comunitario de Convivencia Armónica:')
      .setHeading(DocumentApp.ParagraphHeading.HEADING3);
    body.appendParagraph('El Colegio Británico Santa Cruz promueve la resolución pacífica de desacuerdos, la autorregulación y el acompañamiento formativo permanente con las familias, priorizando el interés superior de la niñez y adolescencia (Ley 548).');
    body.appendParagraph('\n');

    // Firmas bilaterales de colaboración
    body.appendParagraph('___________________________                           ___________________________');
    body.appendParagraph('Dirección / Coordinación de Convivencia                 Madre, Padre o Tutor Legal');
    body.appendParagraph('Colegio Británico Santa Cruz                           C.I.: _____________________');

    doc.saveAndClose();
    var fileId = doc.getId();

    // Habilitar acceso de lectura público mediante enlace para que cualquier usuario pueda ver e imprimir el informe
    try {
      var file = DriveApp.getFileById(fileId);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch(errShare) {
      Logger.log('Aviso al configurar permisos de informe: ' + errShare.message);
    }

    var pdfUrl = 'https://docs.google.com/document/d/' + fileId + '/export?format=pdf';

    registrarAuditoria_(ss, email, 'GENERAR_INFORME', 'Informe expediente de: ' + nombreEstudiante);

    return { ok: true, url: doc.getUrl(), pdfUrl: pdfUrl, id: fileId, titulo: titulo };

  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/**
 * Exporta el registro del mes actual como CSV.
 * @return {Object} {ok, csv}
 */
function exportarCSV(mes) {
  try {
    var ss    = obtenerHojaMaestra_();
    var hoja  = ss.getSheetByName(HOJA_REGISTRO);
    var datos = hoja.getDataRange().getValues();

    if (!mes) mes = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM');

    var iFecha = datos[0].indexOf('FECHA_HORA');
    var lineas = [datos[0].join(',')];

    for (var i = 1; i < datos.length; i++) {
      if (String(datos[i][iFecha]).startsWith(mes)) {
        lineas.push(datos[i].map(function(v) {
          return '"' + String(v).replace(/"/g,'""') + '"';
        }).join(','));
      }
    }

    return { ok: true, csv: lineas.join('\n'), total: lineas.length - 1 };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

// ============================================================================
// FUNCIONES DE MENÚ (vinculado a Google Sheets)
// ============================================================================

function onOpen() {
  try {
    var ui = SpreadsheetApp.getUi();
    ui.createMenu('⚖️ Convivencia & Disciplina')
      .addItem('🌐 Abrir Sistema Web', 'abrirWebApp')
      .addSeparator()
      .addItem('📊 Ver Reportes del Mes', 'menuVerReportes')
      .addItem('📁 Inicializar / Verificar Estructura', 'menuInicializarEstructura')
      .addToUi();
  } catch(e) { /* No vinculado a Sheets */ }
}

function abrirWebApp() {
  try {
    var props = PropertiesService.getScriptProperties();
    var deployUrl = props.getProperty('DEPLOY_URL') || 'URL no configurada';
    SpreadsheetApp.getUi().alert('URL del Sistema', deployUrl, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch(e) {}
}

function menuVerReportes() {
  var result = obtenerDatosReporte(null);
  if (result.ok) {
    SpreadsheetApp.getUi().alert(
      'Reporte del Mes',
      'Total incidentes: ' + result.total + '\n' +
      'Leves: ' + result.porNivel['LEVE'] + '\n' +
      'Graves: ' + result.porNivel['GRAVE'] + '\n' +
      'Muy Graves: ' + result.porNivel['MUY GRAVE'] + '\n' +
      'Gravísimas: ' + result.porNivel['GRAVÍSIMA'],
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  }
}

function menuInicializarEstructura() {
  var ss = obtenerHojaMaestra_();
  SpreadsheetApp.getUi().alert('Estructura OK', 'Hoja: ' + ss.getName() + '\nID: ' + ss.getId(), SpreadsheetApp.getUi().ButtonSet.OK);
}
