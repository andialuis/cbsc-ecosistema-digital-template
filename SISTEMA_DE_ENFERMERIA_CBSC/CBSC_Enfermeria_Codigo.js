function obtenerGestionEnf_() {
  return (typeof CBSC_ObtenerGestionActiva === 'function') ? CBSC_ObtenerGestionActiva() : '2027';
}
/**
 * ===================================================================
 * 🩺 COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * ZONA HORARIA: America/La_Paz (UTC-4 - Hora Oficial de Bolivia)
 * SISTEMA DE ENFERMERÍA Y SALUD ESCOLAR — CBSC CARE 2026
 * Archivo: CBSC_Enfermeria_Codigo.js
 * ===================================================================
 * Gestión integral de consultas clínicas, registro de primeros auxilios
 * y administración controlada de medicación en Santa Cruz de la Sierra.
 * Optimizado para alta concurrencia y límites estrictos de Google Apps Script:
 * - LockService transaccional contra sobreescritura de atenciones clínicas.
 * - CBSC_Storage anti-desbordamiento (límite 9,216 bytes de ScriptProperties).
 */

// Identificador del Padrón Central de Estudiantes CBSC
var ID_PADRON_NUBE = CBSC_ResolverIDRecurso("PADRON_CENTRAL", "TU_GOOGLE_ID_AQUI");

// Nombres de hojas permanentes en la Hoja Central CBSC
var HOJA_FICHAS_MEDICAS = "_FICHAS_MEDICAS_OFICIALES";
var HOJA_HISTORIAL_ATENCIONES = "_HISTORIAL_ENFERMERIA_ATENCIONES";

// Claves de almacenamiento persistente en ScriptProperties
var PROP_ATENCIONES_HOY = "CBSC_ENFERMERIA_ATENCIONES";
var PROP_FICHAS_MEDICAS = "CBSC_FICHAS_MEDICAS";

/**
 * Punto de entrada HTTP GET para el Sistema de Enfermería Escolar.
 * Soporta parámetros:
 * - ?view=enfermeria (predeterminado)
 * - ?view=ficha / ?view=tutor (Formulario obligatorio para padres)
 * - ?view=portal / ?view=familias (Portal web de consulta familiar)
 * - ?estudiante=Nombre o ?q=CI (búsqueda directa)
 */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var rawVista = p.view || p.page || p.tab || p.vista || "enfermeria";
  var vistaNorm = String(rawVista).toLowerCase().trim();

  // Mapeo canónico de alias a módulos reales
  var vista = "atencion";
  if (vistaNorm === "ficha" || vistaNorm === "fichas" || vistaNorm === "tutor" || vistaNorm === "formulario") {
    vista = "ficha";
  } else if (vistaNorm === "recoleccion" || vistaNorm === "estado" || vistaNorm === "cobertura" || vistaNorm === "kardex") {
    vista = "recoleccion";
  } else if (vistaNorm === "portal" || vistaNorm === "reportes" || vistaNorm === "familias") {
    vista = "portal";
  } else {
    vista = "atencion";
  }

  var estudianteParam = p.estudiante || p.q || "";
  var cursoParam = p.curso || "";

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

  if ((vista === "atencion" || vista === "recoleccion") && (!emailSesion || (!esDominioInstitucional && !esSuperAdmin))) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        "Enfermería y Salud Escolar",
        "El módulo de atención clínica y gestión de Enfermería requiere autenticación con tu cuenta institucional @tu-colegio.edu.bo (Ley 548).",
        emailSesion
      );
    }
  }

  var template = HtmlService.createTemplateFromFile("CBSC_Enfermeria_Index");
  template.vistaInicial = vista;
  template.estudianteParam = estudianteParam;
  template.cursoParam = cursoParam;

  return template.evaluate()
    .setTitle("CBSC — Enfermería y Salud Escolar (Santa Cruz)")
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Obtiene los motivos y destinos clínicos autorizados leyendo la Hoja Maestra central
 * con aceleración por CacheService (15 minutos).
 */
function obtenerCatalogosEnfermeria() {
  var defecto = {
    motivos: [
      "Cefalea / Dolor de cabeza",
      "Malestar estomacal / Náuseas",
      "Contusión / Golpe físico",
      "Fiebre / Temperatura elevada",
      "Alergia / Picadura",
      "Curación menor / Raspón",
      "Medicación programada",
      "Mareo / Hipotensión",
      "Evaluación general"
    ],
    destinos: [
      "Regresó al aula",
      "En reposo en camilla",
      "Retiro a domicilio (Padres)",
      "Traslado a centro médico"
    ],
    cursos: [
      "1ro Primaria A (TM)", "1ro Primaria B (TM)", "2do Primaria A (TM)", "2do Primaria B (TM)",
      "3ro Primaria A (TM)", "3ro Primaria B (TM)", "4to Primaria A (TM)", "4to Primaria B (TM)",
      "5to Primaria A (TM)", "5to Primaria B (TM)", "6to Primaria A (TM)", "6to Primaria B (TM)",
      "1ro Secundaria A (TM)", "1ro Secundaria B (TM)", "2do Secundaria A (TM)", "2do Secundaria B (TM)",
      "3ro Secundaria A (TM)", "3ro Secundaria B (TM)", "4to Secundaria A (TM)", "4to Secundaria B (TM)",
      "5to Secundaria A (TM)", "5to Secundaria B (TM)", "6to Secundaria A (TM)", "6to Secundaria B (TM)",
      "1ro Primaria (TT)", "2do Primaria (TT)", "3ro Primaria (TT)", "4to Primaria (TT)",
      "5to Primaria (TT)", "6to Primaria (TT)", "1ro Secundaria (TT)", "2do Secundaria (TT)",
      "3ro Secundaria (TT)", "4to Secundaria (TT)", "5to Secundaria (TT)", "6to Secundaria (TT)"
    ]
  };

  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get("CBSC_CATALOGOS_ENF");
    if (cached) return JSON.parse(cached);

    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (!sh) return defecto;

    var data = sh.getDataRange().getValues();
    var res = { motivos: defecto.motivos, destinos: defecto.destinos, cursos: defecto.cursos };
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] === "motivosEnfermeria" && data[i][1]) {
        try {
          var m = JSON.parse(data[i][1]);
          if (Array.isArray(m) && m.length > 0) res.motivos = m;
        } catch(eM) {}
      }
      if (data[i][0] === "destinosEnfermeria" && data[i][1]) {
        try {
          var d = JSON.parse(data[i][1]);
          if (Array.isArray(d) && d.length > 0) res.destinos = d;
        } catch(eD) {}
      }
      if (data[i][0] === "cursosEcosistema" && data[i][1]) {
        try {
          var c = JSON.parse(data[i][1]);
          if (Array.isArray(c) && c.length > 0) res.cursos = c;
        } catch(eC) {}
      }
      if ((data[i][0] === "appsConfig_enfermeria" || data[i][0] === "appsConfig") && data[i][1]) {
        try {
          var cfg = JSON.parse(data[i][1]);
          var enfCfg = cfg.enfermeria ? cfg.enfermeria : cfg;
          if (enfCfg.tiempoReposoMaximoMinutos) res.tiempoReposoMaximo = Number(enfCfg.tiempoReposoMaximoMinutos);
          if (enfCfg.notificarPadresUrgencia !== undefined) res.notificarPadresUrgencia = !!enfCfg.notificarPadresUrgencia;
        } catch(eE) {}
      }
    }
    try { cache.put("CBSC_CATALOGOS_ENF", JSON.stringify(res), 900); } catch(eCache) {}
    return res;
  } catch(e) {
    console.warn("Fallo al leer catálogo de enfermería desde hoja maestra: " + e.message);
    return defecto;
  }
}

var CLAVE_COLA_TRANSITO_ENFERMERIA = "colaTransitoEnfermeria";

/**
 * Lee en tiempo real la cola de pacientes y visitantes que van en camino a Enfermería
 * desde Pase de Pasillo Digital (Aula) o Control de Ingreso Portería (Garita).
 */
function obtenerColaTransitoEnfermeriaActiva_() {
  try {
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (!sh) return [];

    var data = sh.getDataRange().getValues();
    var colaRaw = [];
    var filaTarget = -1;

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0] || "").trim() === CLAVE_COLA_TRANSITO_ENFERMERIA) {
        filaTarget = i + 1;
        if (data[i][1]) {
          try {
            var parsed = JSON.parse(data[i][1]);
            if (Array.isArray(parsed)) colaRaw = parsed;
          } catch(eP) {}
        }
        break;
      }
    }

    if (colaRaw.length === 0) return [];

    var ahora = new Date();
    var ahoraMs = ahora.getTime();
    var hoyIso = Utilities.formatDate(ahora, "America/La_Paz", "yyyy-MM-dd");

    var activas = [];
    var huboExpiradas = false;

    colaRaw.forEach(function(item) {
      if (!item || item.estado !== "EN_CAMINO") {
        huboExpiradas = true;
        return;
      }
      if (item.fechaIso && item.fechaIso !== hoyIso) {
        huboExpiradas = true;
        return;
      }
      var salidaMs = new Date(item.horaSalidaIso || ahora).getTime();
      var diffMin = Math.max(0, Math.floor((ahoraMs - salidaMs) / 60000));
      if (diffMin > 120) {
        huboExpiradas = true;
        return;
      }
      item.minutosEnCamino = diffMin;
      activas.push(item);
    });

    if (huboExpiradas && filaTarget !== -1) {
      try {
        var tsBolivia = Utilities.formatDate(ahora, "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
        sh.getRange(filaTarget, 2, 1, 2).setValues([[JSON.stringify(activas), tsBolivia]]);
      } catch(eClean) {}
    }

    return activas;
  } catch(e) {
    console.warn("Aviso obtenerColaTransitoEnfermeriaActiva_: " + e.message);
    return [];
  }
}

/**
 * Endpoint ligero para consulta periódica (polling en vivo cada 15s) de alertas en camino a Enfermería.
 */
function obtenerAlertasTransitoEnfermeria() {
  try {
    var alertas = obtenerColaTransitoEnfermeriaActiva_();
    return {
      exito: true,
      alertasTransito: alertas,
      totalEnCamino: alertas.length,
      horaServidor: Utilities.formatDate(new Date(), "America/La_Paz", "HH:mm:ss")
    };
  } catch(e) {
    return { exito: false, error: e.toString(), alertasTransito: [] };
  }
}

/**
 * Confirma la llegada o descarta una alerta de tránsito en Enfermería (por ID o 'TODAS').
 */
function confirmarRecepcionTransitoEnfermeria(idAlerta, accion) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
      var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
      if (!sh) return { exito: true, alertasTransito: [] };

      var data = sh.getDataRange().getValues();
      var filaTarget = -1;
      var cola = [];

      for (var i = 1; i < data.length; i++) {
        if (String(data[i][0] || "").trim() === CLAVE_COLA_TRANSITO_ENFERMERIA) {
          filaTarget = i + 1;
          if (data[i][1]) {
            try {
              var parsed = JSON.parse(data[i][1]);
              if (Array.isArray(parsed)) cola = parsed;
            } catch(eP) {}
          }
          break;
        }
      }

      var ahora = new Date();
      var ahoraMs = ahora.getTime();
      var hoyIso = Utilities.formatDate(ahora, "America/La_Paz", "yyyy-MM-dd");

      var filtrada = [];
      if (idAlerta !== "TODAS") {
        cola.forEach(function(item) {
          if (!item || item.estado !== "EN_CAMINO") return;
          if (String(item.id) === String(idAlerta)) return;
          if (item.fechaIso && item.fechaIso !== hoyIso) return;
          var diffMin = Math.max(0, Math.floor((ahoraMs - new Date(item.horaSalidaIso || ahora).getTime()) / 60000));
          if (diffMin <= 120) {
            item.minutosEnCamino = diffMin;
            filtrada.push(item);
          }
        });
      }

      if (filaTarget !== -1) {
        var tsBolivia = Utilities.formatDate(ahora, "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
        sh.getRange(filaTarget, 2, 1, 2).setValues([[JSON.stringify(filtrada), tsBolivia]]);
      }

      return {
        exito: true,
        accion: accion || "RECIBIDO",
        alertasTransito: filtrada,
        mensaje: idAlerta === "TODAS" ? "Todas las alertas de tránsito fueron marcadas como recibidas." : "Llegada a Enfermería confirmada."
      };
    } catch(e) {
      return { exito: false, error: e.toString(), alertasTransito: [] };
    }
  });
}

/**
 * Limpia automáticamente cualquier alerta en camino que coincida con el estudiante recién atendido.
 */
function limpiarTransitoEnfermeriaPorEstudiante_(nombreEstudiante) {
  try {
    if (!nombreEstudiante) return;
    var normTarget = String(nombreEstudiante).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    if (!normTarget) return;

    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (!sh) return;

    var data = sh.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0] || "").trim() === CLAVE_COLA_TRANSITO_ENFERMERIA) {
        if (!data[i][1]) return;
        var cola = [];
        try { cola = JSON.parse(data[i][1]); } catch(eP) { return; }
        if (!Array.isArray(cola) || cola.length === 0) return;

        var filtrada = cola.filter(function(item) {
          if (!item) return false;
          var estItem = String(item.estudiante || item.visitante || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
          return estItem !== normTarget && estItem.indexOf(normTarget) === -1 && normTarget.indexOf(estItem || "___") === -1;
        });

        if (filtrada.length !== cola.length) {
          var tsBolivia = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
          sh.getRange(i + 1, 2, 1, 2).setValues([[JSON.stringify(filtrada), tsBolivia]]);
        }
        return;
      }
    }
  } catch(e) {
    console.warn("Aviso limpiarTransitoEnfermeriaPorEstudiante_: " + e.message);
  }
}

/**
 * Determina si un correo corresponde al personal autorizado de Enfermería o SuperAdmin.
 * Solo ellos pueden registrar pacientes, modificar diagnósticos o sellar altas.
 */
function esPersonalEnfermeria(email) {
  var em = String(email || "").trim().toLowerCase();
  if (!em) {
    try { em = (Session.getActiveUser().getEmail() || "").toLowerCase(); } catch(e) {}
  }
  if (!em) return false;
  if (esSuperAdminEnfermeria(em)) return true;
  if (em.indexOf("enfermer") !== -1) return true;
  if (em === "personal.81@tu-colegio.edu.bo" || em === "personal.82@tu-colegio.edu.bo") return true;

  try {
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (sh) {
      var data = sh.getDataRange().getValues();
      for (var i = 1; i < data.length; i++) {
        if (data[i][0] === "correosEnfermeria" && data[i][1]) {
          var arr = JSON.parse(data[i][1]);
          if (Array.isArray(arr)) {
            for (var k = 0; k < arr.length; k++) {
              if (String(arr[k]).trim().toLowerCase() === em) return true;
            }
          }
        }
      }
    }
  } catch(eCfg) {}
  return false;
}

/**
 * Determina si el correo corresponde a SuperAdmin CBSC.
 */
function esSuperAdminEnfermeria(email) {
  var em = String(email || "").trim().toLowerCase();
  return em === "personal.05@tu-colegio.edu.bo" || 
         em === "personal.06@tu-colegio.edu.bo" || 
         em === "direccion@tu-colegio.edu.bo";
}

/**
 * Determina si el correo tiene autorización para ver datos médicos confidenciales
 * (diagnóstico, temperatura, tratamiento, medicamentos administrados).
 * Reservado a docentes, directores, psicólogos y administrativos del CBSC (Ley 548).
 */
function tienePermisoDatosMedicos(email) {
  var em = String(email || "").trim().toLowerCase();
  if (!em) {
    try { em = (Session.getActiveUser().getEmail() || "").toLowerCase(); } catch(e) {}
  }
  if (!em) return false;
  if (esPersonalEnfermeria(em)) return true;
  // Personal institucional docente, directivo, psicopedagógico y administrativo
  var esDominio = em.em.indexOf("@tu-colegio.edu.bo") !== -1;
  return esDominio;
}

/**
 * Retorna las atenciones médicas del día con persistencia segura y alertas de tránsito en vivo.
 * Cualquier usuario puede consultar quién está y quién fue a enfermería.
 * Los datos clínicos confidenciales (motivo, temperatura, tratamiento, medicación)
 * se restringen estrictamente a docentes, directivos, psicólogos y administrativos (Ley 548).
 * 
 * @param {string} emailSolicitado Correo institucional opcional.
 */
function obtenerEstadoEnfermeria(emailSolicitado) {
  try {
    var props = PropertiesService.getScriptProperties();
    var atenciones = CBSC_Storage.leerArraySeguro(props, PROP_ATENCIONES_HOY, []);

    var emailUsuario = "";
    if (emailSolicitado && typeof emailSolicitado === "string" && emailSolicitado.trim().length > 3) {
      emailUsuario = emailSolicitado.trim().toLowerCase();
    } else {
      try { emailUsuario = (Session.getActiveUser().getEmail() || "").toLowerCase(); } catch(e) {}
    }

    var puedeRegistrar = esPersonalEnfermeria(emailUsuario);
    var puedeVerDatosMedicos = tienePermisoDatosMedicos(emailUsuario);

    // Sanitización bajo Ley 548 para usuarios sin permiso médico (padres, externos, portería)
    // Se muestra quién está y quién fue atendido, pero con protección estricta de la intimidad médica.
    var atencionesParaRetorno = atenciones.map(function(item) {
      if (!item) return item;
      if (puedeVerDatosMedicos) {
        return item;
      }
      return {
        id: item.id,
        estudiante: item.estudiante,
        ci: item.ci ? (String(item.ci).substring(0, 2) + "****") : "",
        turno: item.turno,
        curso: item.curso,
        // Datos confidenciales protegidos bajo Ley 548
        motivo: "Consulta / Atención de Enfermería",
        temperatura: "Protegido",
        tratamiento: "Atención clínica recibida",
        medicamento: "Protegido",
        destinoFinal: item.destinoFinal || "En enfermería",
        enfermero: item.enfermero || "Enfermería CBSC",
        horaIngresoLegible: item.horaIngresoLegible,
        salio: !!item.salio,
        horaSalidaLegible: item.horaSalidaLegible,
        fecha: item.fecha,
        fechaIso: item.fechaIso,
        fechaLegible: item.fechaLegible,
        duracionMinutos: item.duracionMinutos || 0,
        sede: item.sede || "Santa Cruz de la Sierra",
        datoProtegido: true
      };
    });

    return {
      exito: true,
      enfermero: emailUsuario || "Consulta Institucional",
      puedeRegistrar: puedeRegistrar,
      puedeVerDatosMedicos: puedeVerDatosMedicos,
      atenciones: atencionesParaRetorno,
      alertasTransito: obtenerColaTransitoEnfermeriaActiva_(),
      catalogos: obtenerCatalogosEnfermeria(),
      institucion: "Colegio Británico Santa Cruz",
      sede: "Santa Cruz de la Sierra, Bolivia"
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Consulta en tiempo real si un estudiante sigue en Enfermería o ya salió hoy.
 * Compatible con la consulta desde la App de Portería y visitas institucionales.
 * 
 * @param {string} nombreEstudiante Nombre o referencia del estudiante.
 * @param {string} [curso] Curso opcional para mayor precisión.
 * @return {Object} { exito: true, encontrado: boolean, sigueEnEnfermeria: boolean, ... }
 */
function consultarEstudianteSigueEnEnfermeria(nombreEstudiante, curso) {
  try {
    if (!nombreEstudiante) {
      return { exito: false, error: "Nombre de estudiante no proporcionado." };
    }

    var normTarget = _normTextoEnf_(nombreEstudiante);
    var hoyIso = Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM-dd");

    // 1. Revisar atenciones de hoy en ScriptProperties (en memoria inmediata)
    var props = PropertiesService.getScriptProperties();
    var atenciones = CBSC_Storage.leerArraySeguro(props, PROP_ATENCIONES_HOY, []);

    var match = null;
    for (var i = 0; i < atenciones.length; i++) {
      var a = atenciones[i];
      if (!a) continue;
      var fIso = a.fechaIso || Utilities.formatDate(new Date(a.fecha || new Date()), "America/La_Paz", "yyyy-MM-dd");
      if (fIso === hoyIso) {
        var nomA = _normTextoEnf_(a.estudiante);
        if (nomA && (nomA === normTarget || nomA.indexOf(normTarget) !== -1 || normTarget.indexOf(nomA) !== -1 || _coincideEstudiantePadronEnfermeria_(nombreEstudiante, "", "", a.estudiante, a.ci, ""))) {
          match = a;
          break;
        }
      }
    }

    // 2. Si no se encontró en memoria, revisar en la hoja central _HISTORIAL_ENFERMERIA_ATENCIONES
    if (!match) {
      var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
      var sh = ss.getSheetByName(HOJA_HISTORIAL_ATENCIONES);
      if (sh && sh.getLastRow() > 1) {
        var data = sh.getDataRange().getValues();
        for (var j = data.length - 1; j >= 1; j--) {
          var row = data[j];
          var fIsoRow = String(row[1] || "").trim();
          if (fIsoRow === hoyIso) {
            var estRow = String(row[6] || "").trim();
            var ciRow = String(row[7] || "").trim();
            var nomRowNorm = _normTextoEnf_(estRow);
            if (nomRowNorm && (nomRowNorm === normTarget || nomRowNorm.indexOf(normTarget) !== -1 || normTarget.indexOf(nomRowNorm) !== -1 || _coincideEstudiantePadronEnfermeria_(nombreEstudiante, "", "", estRow, ciRow, ""))) {
              var salioStr = String(row[13] || "").toUpperCase().trim();
              var salioBool = salioStr === "SÍ" || salioStr === "SI" || salioStr === "TRUE";
              match = {
                id: String(row[0] || ""),
                fechaIso: fIsoRow,
                horaIngresoLegible: String(row[3] || ""),
                turno: String(row[4] || ""),
                curso: String(row[5] || ""),
                estudiante: estRow,
                ci: ciRow,
                destinoFinal: String(row[12] || "En enfermería"),
                salio: salioBool,
                horaSalidaLegible: String(row[14] || ""),
                enfermero: String(row[16] || "Enfermería CBSC")
              };
              break;
            }
          }
        }
      }
    }

    if (!match) {
      return {
        exito: true,
        encontrado: false,
        sigueEnEnfermeria: false,
        mensaje: "El estudiante " + nombreEstudiante + " no tiene registro de ingreso a Enfermería el día de hoy."
      };
    }

    var sigue = !match.salio;
    var mensajeDetalle = "";
    if (sigue) {
      mensajeDetalle = "El estudiante " + match.estudiante + " SIGUE EN ENFERMERÍA (Ingresó a las " + (match.horaIngresoLegible || "--:--") + "). Destino actual: " + (match.destinoFinal || "En reposo en camilla") + ".";
    } else {
      mensajeDetalle = "El estudiante " + match.estudiante + " YA SALIÓ de Enfermería a las " + (match.horaSalidaLegible || "--:--") + ". Destino: " + (match.destinoFinal || "Regresó al aula") + ".";
    }

    return {
      exito: true,
      encontrado: true,
      sigueEnEnfermeria: sigue,
      salio: !!match.salio,
      estudiante: match.estudiante,
      curso: match.curso,
      horaIngreso: match.horaIngresoLegible,
      horaSalida: match.horaSalidaLegible,
      destinoFinal: match.destinoFinal,
      enfermero: match.enfermero,
      mensaje: mensajeDetalle
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  }
}

/**
 * Registra una consulta médica o incidente de primeros auxilios con atomicidad y sincronización permanente.
 * Exclusivo para personal de enfermería autorizado.
 */
function registrarAtencion(datos) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!datos || !datos.estudiante || !datos.motivo) {
        throw new Error("Debe ingresar el nombre del estudiante y el motivo de consulta.");
      }

      var emailResponsable = "";
      try { emailResponsable = Session.getActiveUser().getEmail() || ""; } catch(e) {}
      if (!emailResponsable && datos && datos.enfermero && typeof datos.enfermero === "string" && datos.enfermero.indexOf("@") !== -1) {
        emailResponsable = datos.enfermero;
      }
      if (!emailResponsable) emailResponsable = "Enfermería CBSC";
      if (!esPersonalEnfermeria(emailResponsable) && typeof CBSC_VerificarPermiso === 'function' && !CBSC_VerificarPermiso(emailResponsable, CBSC_ROLES.ENFERMERIA)) {
        throw new Error("Acceso denegado: Solo el personal de enfermería autorizado puede registrar atenciones clínicas.");
      }

      var props = PropertiesService.getScriptProperties();
      var atenciones = CBSC_Storage.leerArraySeguro(props, PROP_ATENCIONES_HOY, []);
      var ahora = new Date();

      var nueva = {
        id: "atencion_" + ahora.getTime() + "_" + Math.floor(Math.random() * 1000),
        estudiante: datos.estudiante.trim(),
        ci: datos.ci ? datos.ci.trim() : "",
        turno: datos.turno || "Mañana (TM)",
        curso: datos.curso || "Sin curso especificado",
        motivo: datos.motivo,
        temperatura: datos.temperatura || "Normal",
        tratamiento: datos.tratamiento || "Reposo",
        medicamento: datos.medicamento || "Ninguno",
        destinoFinal: datos.destinoFinal || "Regresó al aula",
        enfermero: emailResponsable,
        horaIngresoLegible: ahora.toLocaleTimeString("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit" }),
        salio: false,
        horaSalidaLegible: null,
        fecha: ahora.toISOString(),
        fechaIso: Utilities.formatDate(ahora, "America/La_Paz", "yyyy-MM-dd"),
        fechaLegible: Utilities.formatDate(ahora, "America/La_Paz", "dd/MM/yyyy"),
        duracionMinutos: 0,
        sede: "Santa Cruz de la Sierra"
      };

      atenciones.unshift(nueva);
      // Persistencia segura garantizando peso < 7.8 KB (evita Argument too large)
      CBSC_Storage.guardarArraySeguro(props, PROP_ATENCIONES_HOY, atenciones);

      // Sincronización permanente con Google Sheets (hoja histórica inmutable)
      guardarAtencionEnHoja_(nueva);

      // Limpiar alerta en tránsito si el estudiante venía en camino desde Aula o Portería
      limpiarTransitoEnfermeriaPorEstudiante_(nueva.estudiante);

      return {
        exito: true,
        mensaje: "Atención clínica registrada exitosamente para " + datos.estudiante,
        atenciones: atenciones,
        alertasTransito: obtenerColaTransitoEnfermeriaActiva_()
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Marca o revierte el estado de salida de un estudiante en la enfermería con sellado automático UTC-4 y persistencia permanente.
 * Exclusivo para personal de enfermería autorizado.
 */
function marcarSalidaEnfermeria(idAtencion, horaSalidaForzada, emailSolicitado) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var emailAccion = emailSolicitado || "";
      try { if (!emailAccion) emailAccion = Session.getActiveUser().getEmail() || ""; } catch(e) {}
      if (!esPersonalEnfermeria(emailAccion)) {
        throw new Error("Acceso denegado: Solo el personal de enfermería autorizado puede marcar o revertir salidas de pacientes.");
      }

      var props = PropertiesService.getScriptProperties();
      var atenciones = CBSC_Storage.leerArraySeguro(props, PROP_ATENCIONES_HOY, []);
      var ahora = new Date();
      var horaBolivia = ahora.toLocaleTimeString("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit" });
      
      var encontrada = null;
      for (var i = 0; i < atenciones.length; i++) {
        if (atenciones[i].id === idAtencion) {
          encontrada = atenciones[i];
          if (atenciones[i].salio) {
            atenciones[i].salio = false;
            atenciones[i].horaSalidaLegible = null;
            atenciones[i].horaSalidaISO = null;
            atenciones[i].duracionMinutos = 0;
          } else {
            atenciones[i].salio = true;
            atenciones[i].horaSalidaLegible = horaSalidaForzada || horaBolivia;
            atenciones[i].horaSalidaISO = ahora.toISOString();
            
            var diffMs = ahora.getTime() - new Date(encontrada.fecha).getTime();
            atenciones[i].duracionMinutos = Math.max(0, Math.floor(diffMs / 60000));
          }
          break;
        }
      }
      
      if (!encontrada) throw new Error("Atención médica no encontrada: " + idAtencion);
      
      CBSC_Storage.guardarArraySeguro(props, PROP_ATENCIONES_HOY, atenciones);
      
      // Actualizar en hoja de cálculo permanente
      actualizarSalidaEnHoja_(encontrada.id, encontrada.salio, encontrada.horaSalidaLegible, encontrada.duracionMinutos || 0);

      return {
        exito: true,
        atenciones: atenciones,
        atencionActualizada: encontrada,
        mensaje: encontrada.salio ? "Salida registrada a las " + encontrada.horaSalidaLegible : "Atención médica reabierta (en reposo)"
      };
    } catch(e) {
      return { exito: false, error: e.toString() };
    }
  });
}

/**
 * Obtiene la lista oficial completa y real de estudiantes para un curso específico en Enfermería.
 * Utiliza el motor transversal CBSC_ObtenerEstudiantesCursoCompleto_ garantizando:
 * - 100% de estudiantes reales desde la Hoja Oficial del Curso o Padrón Central.
 * - Información médica y kárdex vinculado al estudiante real.
 * - Cero estudiantes simulados ni truncados a 20.
 * - Aceleración por CacheService en memoria (< 100 ms).
 *
 * @param {string} curso Nombre o variación del curso seleccionado.
 * @return {Object} { exito: boolean, estudiantes: Array<Object>, total: number }
 */
function obtenerEstudiantesCurso(curso) {
  try {
    if (!curso) return { exito: true, estudiantes: [], total: 0 };
    var lista = CBSC_ObtenerEstudiantesCursoCompleto_(curso);
    return {
      exito: true,
      estudiantes: lista,
      total: lista.length
    };
  } catch (e) {
    Logger.log("Error en obtenerEstudiantesCurso (Enfermería): " + e.message);
    return { exito: false, error: e.toString(), estudiantes: [], total: 0 };
  }
}

function _normTextoEnf_(s) {
  return String(s || "")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/,/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function _coincideEstudiantePadronEnfermeria_(nomA, ciA, codA, nomB, ciB, codB) {
  var cA = String(ciA || "").replace(/\s+/g, "").toUpperCase();
  var cB = String(ciB || "").replace(/\s+/g, "").toUpperCase();
  if (cA && cB && cA.length >= 4 && cA === cB) return true;

  var idA = String(codA || "").replace(/\s+/g, "").toUpperCase();
  var idB = String(codB || "").replace(/\s+/g, "").toUpperCase();
  if (idA && idB && idA.length >= 3 && idA === idB) return true;

  var nA = _normTextoEnf_(nomA);
  var nB = _normTextoEnf_(nomB);
  if (!nA || !nB) return false;
  if (nA === nB || nA.indexOf(nB) !== -1 || nB.indexOf(nA) !== -1) return true;

  var tokA = nA.split(" ").filter(function(t) { return t.length > 2; });
  if (tokA.length < 2) return false;
  var hits = 0;
  for (var i = 0; i < tokA.length; i++) {
    if (nB.indexOf(tokA[i]) !== -1) hits++;
  }
  if (tokA.length >= 3 && hits >= 3) return true;
  if (tokA.length === 2 && hits === 2) return true;
  return false;
}

/**
 * Obtiene el Kárdex Clínico Escolar de un estudiante consultando la hoja oficial y PropertiesService.
 */
function obtenerKardexEstudiante(nombreEstudiante, curso) {
  try {
    if (!nombreEstudiante) throw new Error("Nombre de estudiante no especificado.");
    var clave = nombreEstudiante.trim().toLowerCase();
    
    // 1. Primero consultar si ya existe una Ficha Médica Oficial confirmada por los padres en Google Sheets
    try {
      asegurarHojasEnfermeria_();
      var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
      var sh = ss.getSheetByName(HOJA_FICHAS_MEDICAS);
      if (sh && sh.getLastRow() > 1) {
        var dataF = sh.getDataRange().getValues();
        for (var i = dataF.length - 1; i >= 1; i--) {
          var rF = dataF[i];
          if (_coincideEstudiantePadronEnfermeria_(nombreEstudiante, "", "", rF[2], rF[3], rF[25])) {
            var contra = String(rF[21] || "Ninguna contraindicación");
            var edFis = String(rF[22] || "Apto sin restricciones");
            var origen = String(rF[24] || "PORTAL_WEB_PADRES");
            var kardexOficial = {
              idFicha: String(rF[0] || ""),
              nombre: String(rF[2] || "").trim(),
              ci: String(rF[3] || "").trim(),
              codAlu: String(rF[25] || "").trim(),
              curso: String(rF[6] || curso || ""),
              alergias: String(rF[9] || "Ninguna conocida"),
              condicionesBase: String(rF[10] || "Ninguna reportada"),
              medicacionHabitual: String(rF[11] || "Ninguna"),
              medicamentosContraindicados: contra,
              restriccionEdFisica: edFis,
              seguroMedico: String(rF[12] || "Ninguno"),
              clinicaPreferida: String(rF[13] || "N/A"),
              telefonoEmergencia: String(rF[17] || "Sin registrar"),
              telefonoEmergencia2: String(rF[18] || ""),
              correoTutor: String(rF[23] || ""),
              tutor: String(rF[14] || "Padres de Familia") + (rF[15] ? " (" + rF[15] + ")" : ""),
              tipoSangre: String(rF[8] || "Por registrar"),
              origenRegistro: origen,
              observaciones: "Seguro: " + String(rF[12] || "Ninguno") +
                " | Clínica: " + String(rF[13] || "N/A") +
                " | Med. Habitual: " + String(rF[11] || "Ninguna") +
                (contra && !/ningun/i.test(contra) ? " | 🚫 Contraindicado: " + contra : "") +
                (edFis && !/apto sin/i.test(edFis) ? " | 🏃‍♂️ Ed. Física: " + edFis : ""),
              actualizadoEn: String(rF[1] || ""),
              esPersonalizada: true,
              confirmadaPorTutor: true,
              pendienteRegistro: false
            };
            return { exito: true, kardex: kardexOficial, fuente: "HOJA_OFICIAL_TUTORES" };
          }
        }
      }
    } catch(eSheet) {
      console.warn("Aviso al consultar ficha en hoja oficial: " + eSheet.message);
    }

    // 2. Consultar PropertiesService (fichas rápidas de enfermería)
    var props = PropertiesService.getScriptProperties();
    var rawFichas = props.getProperty(PROP_FICHAS_MEDICAS);
    var fichas = rawFichas ? JSON.parse(rawFichas) : {};
    
    if (fichas[clave]) {
      return { exito: true, kardex: fichas[clave], fuente: "PROPERTIES" };
    }
    
    var base = generarFichaBase_(nombreEstudiante, curso);
    return { exito: true, kardex: base, fuente: "BASE_POR_DEFECTO" };
  } catch(e) {
    return { exito: false, error: e.toString() };
  }
}

/**
 * Guarda o actualiza el Kárdex Clínico de un estudiante con LockService y sincronización en Google Sheets.
 */
function guardarKardexEstudiante(ficha) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var emailUsuario = "";
      try { emailUsuario = Session.getActiveUser().getEmail(); } catch(eSes) {}
      if (!esPersonalEnfermeria(emailUsuario) && typeof CBSC_VerificarPermiso === 'function' && !CBSC_VerificarPermiso(emailUsuario, CBSC_ROLES.ENFERMERIA)) {
        throw new Error("Acceso denegado: Se requieren credenciales de Personal de Salud / Enfermería para modificar el Kárdex Clínico.");
      }
      if (!ficha || !ficha.nombre) throw new Error("Nombre de estudiante requerido para el Kárdex.");
      var nomLimpio = ficha.nombre.trim();
      var clave = nomLimpio.toLowerCase();
      
      var props = PropertiesService.getScriptProperties();
      var rawFichas = props.getProperty(PROP_FICHAS_MEDICAS);
      var fichas = rawFichas ? JSON.parse(rawFichas) : {};
      
      var ahora = new Date();
      var fechaActual = Utilities.formatDate(ahora, "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
      
      fichas[clave] = {
        nombre: nomLimpio,
        curso: ficha.curso || "",
        alergias: ficha.alergias ? ficha.alergias.trim() : "Ninguna conocida",
        condicionesBase: ficha.condicionesBase ? ficha.condicionesBase.trim() : "Ninguna",
        medicacionHabitual: ficha.medicacionHabitual ? ficha.medicacionHabitual.trim() : "Ninguna",
        medicamentosContraindicados: ficha.medicamentosContraindicados ? ficha.medicamentosContraindicados.trim() : "Ninguna contraindicación",
        restriccionEdFisica: ficha.restriccionEdFisica ? ficha.restriccionEdFisica.trim() : "Apto sin restricciones",
        telefonoEmergencia: ficha.telefonoEmergencia ? ficha.telefonoEmergencia.trim() : "Sin registrar",
        tutor: ficha.tutor ? ficha.tutor.trim() : "Padres / Tutor",
        tipoSangre: ficha.tipoSangre ? ficha.tipoSangre.trim() : "O+",
        observaciones: ficha.observaciones ? ficha.observaciones.trim() : "",
        actualizadoEn: fechaActual,
        esPersonalizada: true,
        confirmadaPorTutor: !!ficha.confirmadaPorTutor,
        pendienteRegistro: false
      };
      
      var jsonStr = JSON.stringify(fichas);
      if (jsonStr.length < 8000) {
        props.setProperty(PROP_FICHAS_MEDICAS, jsonStr);
      }
      
      // Sincronizar también con la hoja oficial _FICHAS_MEDICAS_OFICIALES (actualiza o inserta)
      try {
        asegurarHojasEnfermeria_();
        var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
        var sh = ss.getSheetByName(HOJA_FICHAS_MEDICAS);
        if (sh) {
          var dataF = sh.getDataRange().getValues();
          var filaEncontrada = -1;
          for (var i = 1; i < dataF.length; i++) {
            if (_coincideEstudiantePadronEnfermeria_(nomLimpio, ficha.ci, ficha.codAlu, dataF[i][2], dataF[i][3], dataF[i][25])) {
              filaEncontrada = i + 1;
              break;
            }
          }
          if (filaEncontrada !== -1) {
            sh.getRange(filaEncontrada, 2).setValue(fechaActual);
            sh.getRange(filaEncontrada, 9).setValue(fichas[clave].tipoSangre);
            sh.getRange(filaEncontrada, 10).setValue(fichas[clave].alergias);
            sh.getRange(filaEncontrada, 11).setValue(fichas[clave].condicionesBase);
            if (ficha.medicacionHabitual !== undefined) sh.getRange(filaEncontrada, 12).setValue(fichas[clave].medicacionHabitual);
            if (ficha.tutor) sh.getRange(filaEncontrada, 15).setValue(fichas[clave].tutor);
            sh.getRange(filaEncontrada, 18).setValue(fichas[clave].telefonoEmergencia);
            if (ficha.medicamentosContraindicados !== undefined) sh.getRange(filaEncontrada, 22).setValue(fichas[clave].medicamentosContraindicados);
            if (ficha.restriccionEdFisica !== undefined) sh.getRange(filaEncontrada, 23).setValue(fichas[clave].restriccionEdFisica);
          } else {
            var infoPad = resolverEstudianteEnPadronEnf_(nomLimpio, ficha.ci || "", ficha.curso || "");
            sh.appendRow([
              "FICHA_ENF_" + ahora.getTime(),
              fechaActual,
              infoPad.nombre || nomLimpio,
              infoPad.ci || ficha.ci || "",
              infoPad.turno || "",
              infoPad.nivel || "",
              infoPad.curso || ficha.curso || "",
              infoPad.paralelo || "",
              fichas[clave].tipoSangre,
              fichas[clave].alergias,
              fichas[clave].condicionesBase,
              fichas[clave].medicacionHabitual,
              ficha.seguroMedico || "Por confirmar",
              ficha.clinicaPreferida || "Por confirmar",
              fichas[clave].tutor,
              "Tutor",
              "",
              fichas[clave].telefonoEmergencia,
              "",
              "REGISTRADO_ENFERMERIA",
              "OFICIAL_CONFIRMADA",
              fichas[clave].medicamentosContraindicados,
              fichas[clave].restriccionEdFisica,
              ficha.correoTutor || "",
              "ENFERMERIA_DIRECTO",
              infoPad.codigo || ""
            ]);
          }
        }
      } catch(eSh) {
        console.warn("Aviso sincronizando guardarKardexEstudiante en hoja: " + eSh.message);
      }

      return { exito: true, kardex: fichas[clave], mensaje: "Kárdex médico actualizado con éxito." };
    } catch(e) {
      return { exito: false, error: e.toString() };
    }
  });
}

function simplificarCurso_(c) {
  if (!c) return "";
  return c.toString().toUpperCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

function coincideCurso_(target, targetSimple, curEst, parEst, turEst, completo) {
  var sCur = simplificarCurso_(curEst);
  var sPar = simplificarCurso_(parEst);
  var sTur = simplificarCurso_(turEst);
  var sComp = simplificarCurso_(completo);

  if (sComp === targetSimple) return true;
  if (targetSimple.indexOf(sCur) !== -1 && (!sPar || targetSimple.indexOf(sPar) !== -1)) return true;
  return false;
}

function generarNominaEjemploPorCurso_(curso) {
  var cSimple = curso || "General";
  var nombresBase = [
    "Alvarado Justiniano Mateo", "Banegas Aguilera Luciana", "Camacho Suarez Leonardo",
    "Duran Mercado Valentina", "Escalante Terrazas Sebastian", "Flores Roca Camila",
    "Guzman Justiniano Santiago", "Heredia Vaca Isabella", "Justiniano Melgar Matias",
    "Llanos Ortiz Sofia", "Mendez Antelo Nicolas", "Nogales Cuellar Victoria",
    "Ortiz Chavez Joaquin", "Paz Saucedo Mariana", "Quinteros Ribera Gabriel",
    "Rios Baldivieso Daniela", "Salvatierra Pinto Lucas", "Torrico Vaca Renata",
    "Ugarte Barba Alejandro", "Vaca Diez Hurtado Martina"
  ];

  return nombresBase.map(function(nom, idx) {
    return {
      nombre: nom,
      ci: String(8900000 + idx * 37),
      curso: cSimple
    };
  });
}

function generarFichaBase_(nombreEstudiante, curso) {
  var apellidoTutor = "";
  if (nombreEstudiante) {
    var partes = nombreEstudiante.trim().split(" ");
    apellidoTutor = partes.length > 1 ? partes[0] : "Familia";
  }

  return {
    nombre: nombreEstudiante,
    curso: curso || "",
    alergias: "Ninguna conocida",
    condicionesBase: "Ninguna reportada",
    telefonoEmergencia: "Sin registrar",
    tutor: "Padres de Familia" + (apellidoTutor ? " (" + apellidoTutor + ")" : ""),
    tipoSangre: "Por registrar",
    observaciones: "Ficha médica sin antecedentes registrados. Utilice el botón 'Actualizar Ficha Médica' para guardar las alergias o diagnósticos clínicos del estudiante.",
    esPersonalizada: false,
    pendienteRegistro: true
  };
}

/**
 * ===================================================================
 * 🛡️ CBSC_Storage & 🔒 CBSC_Lock NATIVOS PARA ENFERMERÍA
 * ===================================================================
 */
var CBSC_Storage = {
  MAX_BYTES_SEGUROS: 7800,

  guardarArraySeguro: function(props, key, arrayData) {
    if (!Array.isArray(arrayData)) arrayData = [];
    var copia = arrayData.slice(0);
    var jsonStr = JSON.stringify(copia);

    while (this.calcularBytes(jsonStr) > this.MAX_BYTES_SEGUROS && copia.length > 5) {
      copia.pop();
      jsonStr = JSON.stringify(copia);
    }

    try {
      props.setProperty(key, jsonStr);
      return true;
    } catch(e) {
      props.setProperty(key, JSON.stringify(copia.slice(0, 5)));
      return false;
    }
  },

  leerArraySeguro: function(props, key, defecto) {
    var raw = props.getProperty(key);
    if (!raw) return defecto || [];
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : (defecto || []);
    } catch(e) {
      return defecto || [];
    }
  },

  calcularBytes: function(str) {
    if (!str) return 0;
    var s = str.length;
    for (var i = str.length - 1; i >= 0; i--) {
      var code = str.charCodeAt(i);
      if (code > 0x7f && code <= 0x7ff) s++;
      else if (code > 0x7ff && code <= 0xffff) s += 2;
      if (code >= 0xDC00 && code <= 0xDFFF) i--;
    }
    return s;
  }
};

var CBSC_Lock = {
  ejecutarConBloqueo: function(timeoutMs, callback) {
    var lock = LockService.getScriptLock();
    var tieneBloqueo = false;
    try {
      tieneBloqueo = lock.tryLock(timeoutMs || 8000);
      if (!tieneBloqueo) {
        throw new Error("El sistema de enfermería se encuentra ocupado procesando otra solicitud. Por favor reintente.");
      }
      return callback();
    } finally {
      if (tieneBloqueo) {
        try { lock.releaseLock(); } catch(eLock) {}
      }
    }
  }
};

/**
 * ===================================================================
 * 📋 GESTIÓN DE HOJAS PERMANENTES & SINCRONIZACIÓN WEB CBSC 2026
 * ===================================================================
 */

var CLAVE_CONFIG_GOOGLE_FORM_ENF = "googleFormEnfermeriaPadres";
var URL_WEBAPP_ENFERMERIA_CANONICA = "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec";
var URL_WEBAPP_HOLISTICOS_CANONICA = "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec";

/**
 * Asegura la existencia de las hojas oficiales de Enfermería en el Padrón Central
 * con las 26 columnas del Kárdex Médico Oficial (incluyendo campos de Google Forms).
 */
function asegurarHojasEnfermeria_() {
  try {
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);

    var cabecerasF = [
      "ID_FICHA", "FECHA_REGISTRO", "ESTUDIANTE", "CI_ESTUDIANTE", "TURNO", "NIVEL", "CURSO", "PARALELO",
      "TIPO_SANGRE", "ALERGIAS", "CONDICIONES_BASE", "MEDICACION_HABITUAL", "SEGURO_MEDICO", "CLINICA_PREFERIDA",
      "NOMBRE_TUTOR", "PARENTESCO_TUTOR", "CI_TUTOR", "TEL_EMERGENCIA_1", "TEL_EMERGENCIA_2", "CONFIRMACION_LEGAL", "ESTADO",
      "MEDICAMENTOS_CONTRAINDICADOS", "RESTRICCION_ED_FISICA", "CORREO_TUTOR", "ORIGEN_REGISTRO", "COD_ALU"
    ];

    // 1. Hoja Fichas Médicas Oficiales (Confirmadas por Padres vía Google Forms, Web o Enfermería)
    var shFichas = ss.getSheetByName(HOJA_FICHAS_MEDICAS);
    if (!shFichas) {
      shFichas = ss.insertSheet(HOJA_FICHAS_MEDICAS);
      shFichas.appendRow(cabecerasF);
      shFichas.getRange(1, 1, 1, cabecerasF.length).setFontWeight("bold").setBackground("#0A2540").setFontColor("#FFFFFF");
      shFichas.setFrozenRows(1);
    } else if (shFichas.getLastColumn() < cabecerasF.length) {
      shFichas.getRange(1, 1, 1, cabecerasF.length).setValues([cabecerasF]);
      shFichas.getRange(1, 1, 1, cabecerasF.length).setFontWeight("bold").setBackground("#0A2540").setFontColor("#FFFFFF");
    }

    // 2. Hoja Historial de Atenciones Clínicas (Persistencia infinita de consultas)
    var shAtenciones = ss.getSheetByName(HOJA_HISTORIAL_ATENCIONES);
    if (!shAtenciones) {
      shAtenciones = ss.insertSheet(HOJA_HISTORIAL_ATENCIONES);
      var cabecerasA = [
        "ID_ATENCION", "FECHA_ISO", "FECHA_LEGIBLE", "HORA_INGRESO", "TURNO", "CURSO", "ESTUDIANTE", "CI_ESTUDIANTE",
        "MOTIVO", "TEMPERATURA", "TRATAMIENTO", "MEDICAMENTO", "DESTINO_FINAL", "SALIO", "HORA_SALIDA", "DURACION_MINUTOS", "ENFERMERO"
      ];
      shAtenciones.appendRow(cabecerasA);
      shAtenciones.getRange(1, 1, 1, cabecerasA.length).setFontWeight("bold").setBackground("#0A2540").setFontColor("#FFFFFF");
      shAtenciones.setFrozenRows(1);
    }
  } catch(e) {
    console.warn("Aviso asegurarHojasEnfermeria_: " + e.message);
  }
}

/**
 * Obtiene el padrón completo de estudiantes activos desde ID_PADRON_NUBE (con caché en memoria).
 */
var _CACHE_PADRON_ENF = null;
function obtenerPadronCompletoEnfermeria_() {
  if (_CACHE_PADRON_ENF) return _CACHE_PADRON_ENF;
  var lista = [];
  try {
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("Lista_Nube") || ss.getSheetByName("PADRON_CENTRAL") || ss.getSheets()[0];
    if (!sh || sh.getLastRow() < 2) return lista;

    var data = sh.getDataRange().getValues();
    var headers = data[0].map(function(h) { return _normTextoEnf_(h).toUpperCase(); });
    var colEstado = -1;
    for (var c = 0; c < headers.length; c++) {
      if (headers[c] === "ESTADO" || headers[c] === "CONDICION" || headers[c] === "SITUACION") {
        colEstado = c;
        break;
      }
    }

    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      var cursoRaw = String(r[0] || "").trim();
      var codAlu = String(r[1] || "").replace(/\s+/g, "");
      if (!cursoRaw || !codAlu) continue;

      if (colEstado >= 0) {
        var estTxt = _normTextoEnf_(r[colEstado]);
        if (estTxt.indexOf("retirad") !== -1 || estTxt.indexOf("abandon") !== -1) continue;
      }

      var pat = String(r[2] || "").trim();
      var mat = String(r[3] || "").trim();
      var full = String(r[4] || "").trim();
      var apellidosStr = (pat + " " + mat).replace(/\s+/g, " ").trim();
      var nombreCompleto = "";
      if (apellidosStr && full && full.toUpperCase().indexOf(pat.toUpperCase()) === 0) {
        nombreCompleto = full;
      } else {
        nombreCompleto = (apellidosStr + " " + full).replace(/\s+/g, " ").trim();
      }
      if (!nombreCompleto) continue;

      var ciEst = String(r[6] || "").trim();
      var turnoEst = String(r[9] || "").toUpperCase().indexOf("T") !== -1 || /\bTT\b/i.test(cursoRaw) ? "Tarde (TT)" : "Mañana (TM)";
      var nivelEst = /inicial/i.test(cursoRaw) ? "Nivel Inicial" : (/primaria/i.test(cursoRaw) ? "Primaria" : "Secundaria");
      var paraleloEst = String(r[8] || "").trim();

      lista.push({
        codigo: codAlu,
        nombre: nombreCompleto,
        apellidos: (pat + " " + mat).trim(),
        ci: ciEst,
        curso: cursoRaw,
        turno: turnoEst,
        nivel: nivelEst,
        paralelo: paraleloEst
      });
    }
  } catch(e) {
    console.warn("Aviso obtenerPadronCompletoEnfermeria_: " + e.message);
  }
  _CACHE_PADRON_ENF = lista;
  return lista;
}

/**
 * Resuelve los datos canónicos de un estudiante en el Padrón Central (Código, CI, Curso, Turno, Nivel).
 */
function resolverEstudianteEnPadronEnf_(nombre, ci, curso) {
  var padron = obtenerPadronCompletoEnfermeria_();
  for (var i = 0; i < padron.length; i++) {
    var p = padron[i];
    if (_coincideEstudiantePadronEnfermeria_(nombre, ci, "", p.nombre, p.ci, p.codigo)) {
      return p;
    }
  }
  var cStr = String(curso || "").trim();
  return {
    codigo: "",
    nombre: String(nombre || "").trim(),
    ci: String(ci || "").trim(),
    curso: cStr,
    turno: /\bTT\b|tarde/i.test(cStr) ? "Tarde (TT)" : "Mañana (TM)",
    nivel: /inicial/i.test(cStr) ? "Nivel Inicial" : (/primaria/i.test(cStr) ? "Primaria" : "Secundaria"),
    paralelo: ""
  };
}

function _esValorClinicoSignificativoEnf_(val) {
  var t = _normTextoEnf_(val);
  if (!t) return false;
  if (t === "ninguna" || t === "ninguno" || t === "ninguna conocida" || t === "ninguna reportada" ||
      t === "ninguna contraindicacion" || t === "apto sin restricciones" || t === "normal" ||
      t === "no" || t === "s/d" || t === "sin datos" || t === "por registrar" || t === "por confirmar" || t === "-") {
    return false;
  }
  return true;
}

/**
 * Guarda una nueva atención clínica en la hoja central inmutable.
 */
function guardarAtencionEnHoja_(atencion) {
  try {
    asegurarHojasEnfermeria_();
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName(HOJA_HISTORIAL_ATENCIONES);
    if (!sh) return;

    var infoPad = resolverEstudianteEnPadronEnf_(atencion.estudiante, atencion.ci, atencion.curso);
    sh.appendRow([
      atencion.id,
      atencion.fechaIso || Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM-dd"),
      atencion.fechaLegible || Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy"),
      atencion.horaIngresoLegible || "",
      atencion.turno || infoPad.turno || "",
      atencion.curso || infoPad.curso || "",
      infoPad.nombre || atencion.estudiante || "",
      atencion.ci || infoPad.ci || "",
      atencion.motivo || "",
      atencion.temperatura || "Normal",
      atencion.tratamiento || "",
      atencion.medicamento || "Ninguno",
      atencion.destinoFinal || "Regresó al aula",
      atencion.salio ? "SÍ" : "NO",
      atencion.horaSalidaLegible || "",
      atencion.duracionMinutos || 0,
      atencion.enfermero || "Enfermería CBSC"
    ]);
  } catch(e) {
    console.warn("Aviso guardarAtencionEnHoja_: " + e.message);
  }
}

/**
 * Actualiza el estado de salida y duración de una atención en la hoja central.
 */
function actualizarSalidaEnHoja_(idAtencion, salio, horaSalida, duracionMinutos) {
  try {
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName(HOJA_HISTORIAL_ATENCIONES);
    if (!sh || sh.getLastRow() < 2) return;

    var data = sh.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(idAtencion)) {
        sh.getRange(i + 1, 14).setValue(salio ? "SÍ" : "NO");
        sh.getRange(i + 1, 15).setValue(horaSalida || "");
        sh.getRange(i + 1, 16).setValue(duracionMinutos || 0);
        break;
      }
    }
  } catch(e) {
    console.warn("Aviso actualizarSalidaEnHoja_: " + e.message);
  }
}

/**
 * Inserta o actualiza una Ficha Médica Oficial en _FICHAS_MEDICAS_OFICIALES (sin duplicar estudiante).
 */
function upsertFichaMedicaEnHoja_(sh, datos, origenDefecto) {
  var ahora = new Date();
  var fechaActual = datos.fechaRegistro || Utilities.formatDate(ahora, "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
  var infoPad = resolverEstudianteEnPadronEnf_(datos.estudiante, datos.ciEstudiante, datos.curso);

  var nomEst = (infoPad.nombre || datos.estudiante || "").trim();
  var ciEst = (datos.ciEstudiante || infoPad.ci || "").trim();
  var codAlu = (datos.codAlu || infoPad.codigo || "").trim();
  var cursoEst = (datos.curso || infoPad.curso || "").trim();
  var turnoEst = (datos.turno || infoPad.turno || "Mañana (TM)").trim();
  var nivelEst = (datos.nivel || infoPad.nivel || "").trim();
  var paraleloEst = (datos.paralelo || infoPad.paralelo || "").trim();

  var idFicha = datos.idFicha || ("FICHA_" + ahora.getTime() + "_" + Math.floor(Math.random() * 1000));
  var origen = datos.origenRegistro || origenDefecto || "PORTAL_WEB_PADRES";

  var filaNueva = [
    idFicha,
    fechaActual,
    nomEst,
    ciEst,
    turnoEst,
    nivelEst,
    cursoEst,
    paraleloEst,
    datos.tipoSangre || "Por registrar",
    (datos.alergias || "Ninguna conocida").trim(),
    (datos.condicionesBase || "Ninguna reportada").trim(),
    (datos.medicacionHabitual || "Ninguna").trim(),
    (datos.seguroMedico || "Sin seguro privado").trim(),
    (datos.clinicaPreferida || "Centro de salud más cercano").trim(),
    (datos.nombreTutor || "Padre/Madre/Tutor").trim(),
    datos.parentescoTutor || "Padre/Madre",
    (datos.ciTutor || "").trim(),
    (datos.telefonoEmergencia1 || "").trim(),
    (datos.telefonoEmergencia2 || "").trim(),
    "CONFIRMADO_VINCULANTE",
    "OFICIAL_CONFIRMADA",
    (datos.medicamentosContraindicados || "Ninguna contraindicación").trim(),
    (datos.restriccionEdFisica || "Apto sin restricciones").trim(),
    (datos.correoTutor || "").trim(),
    origen,
    codAlu
  ];

  var encontradaFila = -1;
  if (sh && sh.getLastRow() > 1) {
    var data = sh.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (_coincideEstudiantePadronEnfermeria_(nomEst, ciEst, codAlu, data[i][2], data[i][3], data[i][25])) {
        encontradaFila = i + 1;
        break;
      }
    }
  }

  if (typeof CBSC_SanitizarFilaParaSheets === 'function') {
    filaNueva = CBSC_SanitizarFilaParaSheets(filaNueva);
  }
  if (encontradaFila !== -1) {
    sh.getRange(encontradaFila, 1, 1, filaNueva.length).setValues([filaNueva]);
  } else {
    sh.appendRow(filaNueva);
  }

  return {
    idFicha: idFicha,
    fechaConfirmacion: fechaActual,
    estudiante: nomEst,
    ci: ciEst,
    codAlu: codAlu,
    curso: cursoEst,
    origen: origen
  };
}

/**
 * 📋 FORMULARIO OBLIGATORIO DE FICHA MÉDICA CON CONFIRMACIÓN DE PADRES O TUTORES LEGALES
 * Valida de forma vinculante: Alergias, Condiciones de Base, Teléfonos de Emergencia y Consentimiento Legal.
 * Guarda en _FICHAS_MEDICAS_OFICIALES y actualiza la caché de ScriptProperties.
 */
function registrarFichaMedicaTutor(datos) {
  return CBSC_Lock.ejecutarConBloqueo(10000, function() {
    try {
      if (!datos) throw new Error("No se recibieron datos de la ficha médica.");

      if (!datos.estudiante || datos.estudiante.trim().length < 3) {
        throw new Error("El nombre completo del estudiante es obligatorio.");
      }
      if (!datos.curso || datos.curso.trim().length < 2) {
        throw new Error("El curso y paralelo del estudiante son obligatorios.");
      }
      if (!datos.alergias || datos.alergias.trim().length === 0) {
        throw new Error("El campo de Alergias es obligatorio. Escriba las alergias o 'Ninguna conocida'.");
      }
      if (!datos.condicionesBase || datos.condicionesBase.trim().length === 0) {
        throw new Error("El campo de Condiciones Médicas de Base es obligatorio. Si no tiene, especifique 'Ninguna'.");
      }
      if (!datos.nombreTutor || datos.nombreTutor.trim().length < 3) {
        throw new Error("El nombre completo del Padre, Madre o Tutor Legal es obligatorio.");
      }
      if (!datos.telefonoEmergencia1 || datos.telefonoEmergencia1.trim().length < 7) {
        throw new Error("El teléfono de emergencia principal es obligatorio (mínimo 7 dígitos).");
      }
      if (!datos.confirmacionLegal) {
        throw new Error("Debe aceptar la confirmación legal y consentimiento informado para validar la ficha médica.");
      }

      asegurarHojasEnfermeria_();
      var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
      var sh = ss.getSheetByName(HOJA_FICHAS_MEDICAS);

      var resUpsert = upsertFichaMedicaEnHoja_(sh, datos, datos.origenRegistro || "PORTAL_WEB_PADRES");
      var claveEst = resUpsert.estudiante.toLowerCase();

      // Sincronizar también con PropertiesService (kardex rápido)
      try {
        var props = PropertiesService.getScriptProperties();
        var rawFichas = props.getProperty(PROP_FICHAS_MEDICAS);
        var fichas = rawFichas ? JSON.parse(rawFichas) : {};
        fichas[claveEst] = {
          nombre: resUpsert.estudiante,
          curso: resUpsert.curso,
          alergias: datos.alergias.trim(),
          condicionesBase: datos.condicionesBase.trim(),
          medicacionHabitual: (datos.medicacionHabitual || "Ninguna").trim(),
          medicamentosContraindicados: (datos.medicamentosContraindicados || "Ninguna contraindicación").trim(),
          restriccionEdFisica: (datos.restriccionEdFisica || "Apto sin restricciones").trim(),
          telefonoEmergencia: datos.telefonoEmergencia1.trim(),
          telefonoEmergencia2: datos.telefonoEmergencia2 ? datos.telefonoEmergencia2.trim() : "",
          correoTutor: datos.correoTutor ? datos.correoTutor.trim() : "",
          tutor: datos.nombreTutor.trim() + " (" + (datos.parentescoTutor || "Tutor") + ")",
          tipoSangre: datos.tipoSangre || "Por registrar",
          observaciones: "Seguro: " + (datos.seguroMedico || "Ninguno") + " | Clínica: " + (datos.clinicaPreferida || "Ninguna"),
          actualizadoEn: resUpsert.fechaConfirmacion,
          esPersonalizada: true,
          confirmadaPorTutor: true,
          pendienteRegistro: false
        };
        var jsonStr = JSON.stringify(fichas);
        if (jsonStr.length < 8000) {
          props.setProperty(PROP_FICHAS_MEDICAS, jsonStr);
        }
      } catch(eProp) {}

      return {
        exito: true,
        mensaje: "Ficha médica oficial confirmada y registrada exitosamente para " + resUpsert.estudiante + ".",
        idFicha: resUpsert.idFicha,
        fechaConfirmacion: resUpsert.fechaConfirmacion,
        estudiante: resUpsert.estudiante
      };
    } catch(e) {
      return { exito: false, error: e.toString() };
    }
  });
}

/**
 * 🌐 CONSULTA PÚBLICA WEB / HISTORIAL DE ENFERMERÍA PARA FAMILIAS Y PERSONAL
 * Consulta el historial de atenciones del estudiante y el estado completo de su Ficha Médica Oficial.
 */
function consultarHistorialEnfermeriaEstudiante(query) {
  try {
    if (!query || query.toString().trim().length < 2) {
      throw new Error("Ingrese al menos 2 caracteres (Nombre, Código o C.I.) para consultar.");
    }
    var q = query.toString().toLowerCase().trim();

    asegurarHojasEnfermeria_();
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var shFichas = ss.getSheetByName(HOJA_FICHAS_MEDICAS);
    var shAtenciones = ss.getSheetByName(HOJA_HISTORIAL_ATENCIONES);

    var fichaOficial = null;
    var atenciones = [];
    var nombreOficial = "";
    var cursoOficial = "";
    var codigoOficial = "";

    // 1. Buscar Ficha Médica Oficial
    if (shFichas && shFichas.getLastRow() > 1) {
      var dataF = shFichas.getDataRange().getValues();
      for (var f = dataF.length - 1; f >= 1; f--) {
        var rF = dataF[f];
        if (!rF[0]) continue;
        var nomF = String(rF[2] || "").trim();
        var ciF = String(rF[3] || "").trim();
        var codF = String(rF[25] || "").trim();
        if (_normTextoEnf_(nomF).indexOf(_normTextoEnf_(q)) !== -1 ||
            (ciF && ciF.toLowerCase().indexOf(q) !== -1) ||
            (codF && codF.toLowerCase() === q) ||
            _coincideEstudiantePadronEnfermeria_(query, query, query, nomF, ciF, codF)) {
          nombreOficial = nomF;
          cursoOficial = String(rF[6] || "");
          codigoOficial = codF;
          fichaOficial = {
            idFicha: String(rF[0]),
            fechaConfirmacion: String(rF[1] || ""),
            estudiante: nomF,
            ci: ciF,
            codAlu: codF,
            turno: String(rF[4] || ""),
            nivel: String(rF[5] || ""),
            curso: cursoOficial,
            paralelo: String(rF[7] || ""),
            tipoSangre: String(rF[8] || "Por registrar"),
            alergias: String(rF[9] || "Ninguna conocida"),
            condicionesBase: String(rF[10] || "Ninguna reportada"),
            medicacionHabitual: String(rF[11] || "Ninguna"),
            seguroMedico: String(rF[12] || "Sin seguro"),
            clinicaPreferida: String(rF[13] || ""),
            tutor: String(rF[14] || ""),
            parentescoTutor: String(rF[15] || ""),
            ciTutor: String(rF[16] || ""),
            telefonoEmergencia: String(rF[17] || ""),
            telefonoEmergencia2: String(rF[18] || ""),
            confirmada: String(rF[19] || "").indexOf("CONFIRM") !== -1 || String(rF[20] || "").indexOf("OFICIAL") !== -1,
            estado: String(rF[20] || "OFICIAL_CONFIRMADA"),
            medicamentosContraindicados: String(rF[21] || "Ninguna contraindicación"),
            restriccionEdFisica: String(rF[22] || "Apto sin restricciones"),
            correoTutor: String(rF[23] || ""),
            origenRegistro: String(rF[24] || "PORTAL_WEB_PADRES")
          };
          break;
        }
      }
    }

    // Si no tiene ficha aún, buscar su nombre oficial en el Padrón Central
    if (!nombreOficial) {
      var pad = obtenerPadronCompletoEnfermeria_();
      for (var pIdx = 0; pIdx < pad.length; pIdx++) {
        var estP = pad[pIdx];
        if (_normTextoEnf_(estP.nombre).indexOf(_normTextoEnf_(q)) !== -1 ||
            (estP.ci && estP.ci.toLowerCase().indexOf(q) !== -1) ||
            (estP.codigo && estP.codigo.toLowerCase() === q)) {
          nombreOficial = estP.nombre;
          cursoOficial = estP.curso;
          codigoOficial = estP.codigo;
          break;
        }
      }
    }

    // 2. Buscar Historial de Atenciones
    if (shAtenciones && shAtenciones.getLastRow() > 1) {
      var dataA = shAtenciones.getDataRange().getValues();
      for (var a = 1; a < dataA.length; a++) {
        var rA = dataA[a];
        if (!rA[0]) continue;
        var estA = String(rA[6] || "").trim();
        var ciA = String(rA[7] || "").trim();
        if (_normTextoEnf_(estA).indexOf(_normTextoEnf_(q)) !== -1 ||
            (ciA && ciA.toLowerCase().indexOf(q) !== -1) ||
            (nombreOficial && _coincideEstudiantePadronEnfermeria_(nombreOficial, "", codigoOficial, estA, ciA, ""))) {
          if (!nombreOficial) nombreOficial = estA;
          if (!cursoOficial) cursoOficial = String(rA[5] || "");
          atenciones.push({
            id: String(rA[0]),
            fechaIso: String(rA[1] || ""),
            fechaLegible: String(rA[2] || ""),
            horaIngreso: String(rA[3] || ""),
            turno: String(rA[4] || ""),
            curso: String(rA[5] || ""),
            estudiante: estA,
            motivo: String(rA[8] || ""),
            temperatura: String(rA[9] || "Normal"),
            tratamiento: String(rA[10] || ""),
            medicamento: String(rA[11] || "Ninguno"),
            destino: String(rA[12] || "Regresó al aula"),
            salio: String(rA[13] || "").toUpperCase() === "SÍ" || String(rA[13] || "").toUpperCase() === "SI",
            horaSalida: String(rA[14] || ""),
            duracionMinutos: Number(rA[15] || 0),
            enfermero: String(rA[16] || "Enfermería CBSC")
          });
        }
      }
    }

    // 3. Revisar también atenciones del día en ScriptProperties si no están en hoja
    var props = PropertiesService.getScriptProperties();
    var atencionesHoy = CBSC_Storage.leerArraySeguro(props, PROP_ATENCIONES_HOY, []);
    var idsEnHoja = {};
    atenciones.forEach(function(item) { idsEnHoja[item.id] = true; });

    atencionesHoy.forEach(function(item) {
      var nomH = (item.estudiante || "").toLowerCase().trim();
      if ((nomH.indexOf(q) !== -1 || (nombreOficial && _coincideEstudiantePadronEnfermeria_(nombreOficial, "", "", item.estudiante, item.ci, ""))) && !idsEnHoja[item.id]) {
        if (!nombreOficial) nombreOficial = item.estudiante;
        if (!cursoOficial) cursoOficial = item.curso || "";
        atenciones.push({
          id: item.id,
          fechaIso: Utilities.formatDate(new Date(item.fecha || new Date()), "America/La_Paz", "yyyy-MM-dd"),
          fechaLegible: Utilities.formatDate(new Date(item.fecha || new Date()), "America/La_Paz", "dd/MM/yyyy"),
          horaIngreso: item.horaIngresoLegible || "",
          turno: item.turno || "",
          curso: item.curso || "",
          estudiante: item.estudiante,
          motivo: item.motivo,
          temperatura: item.temperatura || "Normal",
          tratamiento: item.tratamiento || "",
          medicamento: item.medicamento || "Ninguno",
          destino: item.destinoFinal || "Regresó al aula",
          salio: !!item.salio,
          horaSalida: item.horaSalidaLegible || "",
          duracionMinutos: item.duracionMinutos || 0,
          enfermero: item.enfermero || "Enfermería CBSC"
        });
      }
    });

    atenciones.sort(function(a, b) { return b.id.localeCompare(a.id); });

    return {
      exito: true,
      query: query,
      estudiante: nombreOficial || query,
      codAlu: codigoOficial,
      curso: cursoOficial,
      totalAtenciones: atenciones.length,
      fichaOficial: fichaOficial,
      atenciones: atenciones,
      urlHolisticoCruzado: URL_WEBAPP_HOLISTICOS_CANONICA + "?curso=" + encodeURIComponent(cursoOficial || "") + "&alumno=" + encodeURIComponent(codigoOficial || nombreOficial || "")
    };
  } catch(e) {
    return { exito: false, error: e.toString(), atenciones: [] };
  }
}

/**
 * ===================================================================
 * 📝 GENERADOR Y RECOLECTOR DEL FORMULARIO DE GOOGLE PARA PADRES (CBSC CARE)
 * ===================================================================
 */

function obtenerConfigFormularioGoogleEnfermeria_() {
  var cfgDefecto = {
    existeGoogleForm: false,
    formId: "",
    publishedUrl: "",
    editUrl: "",
    webFormUrl: URL_WEBAPP_ENFERMERIA_CANONICA + "?view=ficha",
    titulo: "🩺 CBSC Care " + obtenerGestionEnf_() + " — Ficha Médica Oficial y Declaración Jurada (Padres de Familia)",
    fechaCreacion: "",
    ultimaSincronizacion: ""
  };
  try {
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (!sh || sh.getLastRow() < 2) return cfgDefecto;

    var data = sh.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0] || "").trim() === CLAVE_CONFIG_GOOGLE_FORM_ENF && data[i][1]) {
        var parsed = JSON.parse(data[i][1]);
        if (parsed && typeof parsed === "object") {
          parsed.webFormUrl = URL_WEBAPP_ENFERMERIA_CANONICA + "?view=ficha";
          parsed.existeGoogleForm = !!(parsed.formId && parsed.publishedUrl);
          return parsed;
        }
      }
    }
  } catch(e) {
    console.warn("Aviso obtenerConfigFormularioGoogleEnfermeria_: " + e.message);
  }
  return cfgDefecto;
}

function guardarConfigFormularioGoogleEnfermeria_(cfg) {
  try {
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (!sh) {
      sh = ss.insertSheet("_CONFIG_PARAMETROS");
      sh.appendRow(["CLAVE", "VALOR_JSON", "ACTUALIZADO_EN"]);
    }
    var ts = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
    var data = sh.getDataRange().getValues();
    var fila = -1;
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0] || "").trim() === CLAVE_CONFIG_GOOGLE_FORM_ENF) {
        fila = i + 1;
        break;
      }
    }
    if (fila !== -1) {
      sh.getRange(fila, 2, 1, 2).setValues([[JSON.stringify(cfg), ts]]);
    } else {
      sh.appendRow([CLAVE_CONFIG_GOOGLE_FORM_ENF, JSON.stringify(cfg), ts]);
    }
  } catch(e) {
    console.warn("Aviso guardarConfigFormularioGoogleEnfermeria_: " + e.message);
  }
}

/**
 * Crea (o recupera/actualiza) el Formulario de Google Oficial (Google Forms) para que los
 * Padres de Familia registren los datos médicos, alergias, medicación y teléfonos de emergencia
 * requeridos por Enfermería y los Informes Holísticos.
 */
function crearOActualizarFormularioGoogleEnfermeria(forzarNuevo) {
  return CBSC_Lock.ejecutarConBloqueo(10000, function() {
    try {
      var cfgActual = obtenerConfigFormularioGoogleEnfermeria_();
      if (!forzarNuevo && cfgActual.existeGoogleForm && cfgActual.formId) {
        try {
          var formExistente = FormApp.openById(cfgActual.formId);
          if (formExistente) {
            cfgActual.publishedUrl = formExistente.getPublishedUrl();
            cfgActual.editUrl = formExistente.getEditUrl();
            guardarConfigFormularioGoogleEnfermeria_(cfgActual);
            return {
              exito: true,
              yaExistia: true,
              configForm: cfgActual,
              mensaje: "El Formulario de Google Oficial para Padres de Familia ya está activo y vinculado."
            };
          }
        } catch(eOpen) {
          // Si el form anterior fue borrado o no es accesible, crear uno nuevo
        }
      }

      var tituloForm = "🩺 CBSC Care " + obtenerGestionEnf_() + " — Ficha Médica Oficial y Declaración Jurada de Salud Escolar (Padres de Familia)";
      var form = FormApp.create(tituloForm);

      form.setDescription(
        "COLEGIO BRITÁNICO SANTA CRUZ (CBSC) — SERVICIO DE ENFERMERÍA Y SALUD ESCOLAR\n" +
        "Estimados Padres de Familia y Tutores Legales:\n" +
        "Por favor completen esta Ficha Médica Oficial por cada hijo(a) matriculado(a) en la gestión " + obtenerGestionEnf_() + ". " +
        "Esta información es de carácter confidencial y de vital importancia para la atención inmediata en Enfermería, " +
        "la prevención de alergias medicamentosas/alimentarias, el cuidado en Educación Física y el acompañamiento integral del estudiante."
      );
      form.setConfirmationMessage(
        "✅ ¡Muchas gracias! La Ficha Médica Oficial y Declaración Jurada ha sido registrada exitosamente en el Sistema de Enfermería CBSC Care " + obtenerGestionEnf_() + "."
      );
      try { form.setRequiresLogin(false); } catch(eL) {}
      try { form.setCollectEmail(false); } catch(eE) {}
      try { form.setAllowResponseEdits(true); } catch(eR) {}

      // Vincular el Google Form directamente al Padrón Central CBSC
      try {
        form.setDestination(FormApp.DestinationType.SPREADSHEET, ID_PADRON_NUBE);
      } catch(eDest) {
        console.warn("Aviso vinculando destino del Google Form: " + eDest.message);
      }

      var cursosLista = [
        "Inicial 1A TT", "Inicial 2A TT",
        "1ro Primaria A", "1ro Primaria B", "1ro Primaria C", "1ro Primaria A TT",
        "2do Primaria A", "2do Primaria B", "2do Primaria C", "2do Primaria A TT",
        "3ro Primaria A", "3ro Primaria B", "3ro Primaria C", "3ro Primaria A TT",
        "4to Primaria A", "4to Primaria B", "4to Primaria C", "4to Primaria A TT",
        "5to Primaria A", "5to Primaria B", "5to Primaria C", "5to Primaria A TT",
        "6to Primaria A", "6to Primaria B", "6to Primaria C", "6to Primaria A TT",
        "1ro Secundaria A", "1ro Secundaria B", "1ro Secundaria C", "1ro Secundaria A TT",
        "2do Secundaria A", "2do Secundaria B", "2do Secundaria C", "2do Secundaria A TT",
        "3ro Secundaria A", "3ro Secundaria B", "3ro Secundaria C", "3ro Secundaria A TT",
        "4to Secundaria A", "4to Secundaria B", "4to Secundaria C", "4to Secundaria A TT",
        "5to Secundaria A", "5to Secundaria B", "5to Secundaria C", "5to Secundaria A TT",
        "6to Secundaria A", "6to Secundaria B", "6to Secundaria C", "6to Secundaria A TT"
      ];

      // SECCIÓN 1: IDENTIFICACIÓN DEL ESTUDIANTE
      form.addSectionHeaderItem()
        .setTitle("1. Identificación del Estudiante")
        .setHelpText("Seleccione el turno, nivel, curso e ingrese el nombre completo del estudiante tal como figura en su matrícula.");

      form.addMultipleChoiceItem()
        .setTitle("1. Turno del Estudiante")
        .setChoiceValues(["Mañana (TM)", "Tarde (TT)"])
        .setRequired(true);

      form.addMultipleChoiceItem()
        .setTitle("2. Nivel Escolar")
        .setChoiceValues(["Nivel Inicial", "Primaria", "Secundaria"])
        .setRequired(true);

      form.addListItem()
        .setTitle("3. Curso y Paralelo")
        .setChoiceValues(cursosLista)
        .setRequired(true);

      form.addTextItem()
        .setTitle("4. Nombre Completo del Estudiante (Apellidos y Nombres)")
        .setHelpText("Ejemplo: Alvarado Justiniano Mateo")
        .setRequired(true);

      form.addTextItem()
        .setTitle("5. Cédula de Identidad (C.I.) o Código del Estudiante")
        .setHelpText("Ejemplo: 8923456 SC")
        .setRequired(false);

      form.addListItem()
        .setTitle("6. Grupo y Factor Sanguíneo")
        .setChoiceValues(["O+", "A+", "B+", "AB+", "O-", "A-", "B-", "AB-", "Por determinar / En laboratorio"])
        .setRequired(true);

      // SECCIÓN 2: ANTECEDENTES CLÍNICOS, ALERGIAS Y MEDICACIÓN
      form.addSectionHeaderItem()
        .setTitle("2. Antecedentes Clínicos, Alergias y Medicación")
        .setHelpText("Esta información se cruza automáticamente con el Kárdex de Enfermería y con el perfil de Bienestar e Informes Holísticos.");

      form.addParagraphTextItem()
        .setTitle("7. Alergias Conocidas (Medicamentos, Alimentos, Picaduras, Ambientales)")
        .setHelpText("Especifique cualquier alergia (ej. Penicilina, Ibuprofeno, Maní, Lactosa, Picadura de abejas). Si no tiene ninguna, escriba: Ninguna conocida.")
        .setRequired(true);

      form.addParagraphTextItem()
        .setTitle("8. Enfermedades de Base o Condiciones Médicas Crónicas")
        .setHelpText("Ejemplo: Asma bronquial, Diabetes, Epilepsia, Cardiopatía, Rinitis alérgica severa, Migraña, Celiaquía. Si no presenta ninguna, escriba: Ninguna.")
        .setRequired(true);

      form.addParagraphTextItem()
        .setTitle("9. Medicación que consume regularmente o Protocolo en Caso de Crisis")
        .setHelpText("Indique nombre del medicamento, dosis y horario (ej. Inhalador Salbutamol 2 puffs ante broncoespasmo) o escriba: Ninguna.")
        .setRequired(false);

      form.addTextItem()
        .setTitle("10. Medicamentos Contraindicados o NO Autorizados en Enfermería")
        .setHelpText("Indique si existe algún medicamento que NO debe administrarse bajo ningún concepto, o escriba: Ninguna contraindicación.")
        .setRequired(false);

      form.addMultipleChoiceItem()
        .setTitle("11. Condición para Educación Física y Actividades Deportivas")
        .setChoiceValues([
          "Apto sin restricciones",
          "Apto con precaución / esfuerzo físico regulado",
          "Con restricción médica específica (presentar respaldo médico)"
        ])
        .setRequired(true);

      form.addTextItem()
        .setTitle("12. Seguro Médico Privado / Caja de Salud y N° de Póliza")
        .setHelpText("Ejemplo: Alianza Seguros, Bisa, Nacional Vida, Caja Petrolera, o Sin seguro privado.")
        .setRequired(false);

      form.addTextItem()
        .setTitle("13. Clínica o Centro Médico de Preferencia en Santa Cruz ante Urgencias")
        .setHelpText("Ejemplo: Clínica Foianini, Clínica Incor, Clínica Niño Jesús, Hospital Japonés, etc.")
        .setRequired(false);

      // SECCIÓN 3: DATOS DEL PADRE / MADRE / TUTOR Y CONTACTOS DE EMERGENCIA
      form.addSectionHeaderItem()
        .setTitle("3. Contactos de Emergencia y Declaración Jurada")
        .setHelpText("Teléfonos activos para comunicación inmediata desde Enfermería en horario escolar.");

      form.addTextItem()
        .setTitle("14. Nombre Completo del Padre, Madre o Tutor Legal Declarante")
        .setRequired(true);

      form.addListItem()
        .setTitle("15. Parentesco con el Estudiante")
        .setChoiceValues(["Padre", "Madre", "Tutor Legal / Apoderado", "Abuelo / Abuela", "Familiar Autorizado"])
        .setRequired(true);

      form.addTextItem()
        .setTitle("16. Cédula de Identidad (C.I.) del Padre / Tutor Legal")
        .setRequired(false);

      form.addTextItem()
        .setTitle("17. Teléfono de Emergencia 1 (Celular / WhatsApp Principal)")
        .setHelpText("Número de contacto inmediato (mínimo 7 dígitos). Ej: 77012345")
        .setRequired(true);

      form.addTextItem()
        .setTitle("18. Teléfono de Emergencia 2 (Alterno / Segundo Tutor / Trabajo)")
        .setRequired(false);

      form.addTextItem()
        .setTitle("19. Correo Electrónico del Padre / Tutor Legal")
        .setRequired(false);

      form.addCheckboxItem()
        .setTitle("20. Declaración Jurada de Salud Escolar y Consentimiento Informado")
        .setChoiceValues([
          "Declaro que los datos médicos registrados son veraces y autorizo al Servicio de Enfermería CBSC a brindar primeros auxilios, atención primaria y activar el protocolo de urgencias en caso necesario."
        ])
        .setRequired(true);

      var ahoraStr = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
      var nuevaCfg = {
        existeGoogleForm: true,
        formId: form.getId(),
        publishedUrl: form.getPublishedUrl(),
        editUrl: form.getEditUrl(),
        webFormUrl: URL_WEBAPP_ENFERMERIA_CANONICA + "?view=ficha",
        titulo: tituloForm,
        fechaCreacion: ahoraStr,
        ultimaSincronizacion: ahoraStr
      };

      guardarConfigFormularioGoogleEnfermeria_(nuevaCfg);

      return {
        exito: true,
        yaExistia: false,
        configForm: nuevaCfg,
        mensaje: "Formulario de Google Oficial creado y vinculado exitosamente con el Padrón Central CBSC."
      };
    } catch(e) {
      var cfgFallback = obtenerConfigFormularioGoogleEnfermeria_();
      return {
        exito: false,
        error: "No se pudo crear automáticamente con FormApp (" + e.message + "). Puede usar de inmediato el Formulario Web Oficial para Padres (?view=ficha) o autorizar el permiso de Google Forms en el editor.",
        configForm: cfgFallback
      };
    }
  });
}

/**
 * Permite vincular manualmente la URL o ID de un Google Form existente si el colegio ya creó uno.
 */
function vincularGoogleFormExistenteEnfermeria(urlOIdForm) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!urlOIdForm || String(urlOIdForm).trim().length < 10) {
        throw new Error("Ingrese la URL o el ID del Formulario de Google.");
      }
      var raw = String(urlOIdForm).trim();
      var m = raw.match(/\/d\/(?:e\/)?([a-zA-Z0-9_-]{20,})/);
      var extraidoId = m ? m[1] : raw;

      var pubUrl = raw.indexOf("http") === 0 ? raw : ("https://docs.google.com/forms/d/" + extraidoId + "/viewform");
      var edUrl = "https://docs.google.com/forms/d/" + extraidoId + "/edit";
      var titulo = "🩺 CBSC Care " + obtenerGestionEnf_() + " — Ficha Médica Oficial (Padres de Familia)";

      try {
        var f = FormApp.openById(extraidoId);
        if (f) {
          pubUrl = f.getPublishedUrl();
          edUrl = f.getEditUrl();
          titulo = f.getTitle() || titulo;
        }
      } catch(eF) {}

      var ahoraStr = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
      var cfg = {
        existeGoogleForm: true,
        formId: extraidoId,
        publishedUrl: pubUrl,
        editUrl: edUrl,
        webFormUrl: URL_WEBAPP_ENFERMERIA_CANONICA + "?view=ficha",
        titulo: titulo,
        fechaCreacion: ahoraStr,
        ultimaSincronizacion: ahoraStr
      };
      guardarConfigFormularioGoogleEnfermeria_(cfg);
      return { exito: true, configForm: cfg, mensaje: "Formulario de Google vinculado correctamente." };
    } catch(e) {
      return { exito: false, error: e.toString() };
    }
  });
}

/**
 * Extrae un objeto de ficha médica normalizado a partir de un mapa { pregunta: respuesta } de Google Forms.
 */
function _mapearRespuestaGoogleFormAFicha_(mapaPreguntas, timestampResp, idxSeed) {
  var buscarVal = function(palabrasClave) {
    var keys = Object.keys(mapaPreguntas);
    for (var i = 0; i < keys.length; i++) {
      var kNorm = _normTextoEnf_(keys[i]);
      for (var j = 0; j < palabrasClave.length; j++) {
        if (kNorm.indexOf(palabrasClave[j]) !== -1) {
          var v = mapaPreguntas[keys[i]];
          if (v !== null && v !== undefined && String(v).trim() !== "") {
            return String(v).trim();
          }
        }
      }
    }
    return "";
  };

  var est = buscarVal(["4. nombre", "nombre completo del estudiante", "estudiante", "alumno"]);
  if (!est) return null;

  var fechaStr = timestampResp
    ? (Object.prototype.toString.call(timestampResp) === "[object Date]"
        ? Utilities.formatDate(timestampResp, "America/La_Paz", "dd/MM/yyyy HH:mm:ss")
        : String(timestampResp))
    : Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss");

  return {
    idFicha: "GFORM_" + (idxSeed || new Date().getTime()),
    fechaRegistro: fechaStr,
    turno: buscarVal(["1. turno", "turno"]),
    nivel: buscarVal(["2. nivel", "nivel escolar"]),
    curso: buscarVal(["3. curso", "curso y paralelo", "curso"]),
    estudiante: est,
    ciEstudiante: buscarVal(["5. cedula", "c.i.", "ci del estudiante", "codigo del estudiante"]),
    tipoSangre: buscarVal(["6. grupo", "sanguineo", "tipo de sangre"]) || "Por registrar",
    alergias: buscarVal(["7. alergia", "alergias"]) || "Ninguna conocida",
    condicionesBase: buscarVal(["8. enfermedad", "condiciones medicas", "condicion de base"]) || "Ninguna reportada",
    medicacionHabitual: buscarVal(["9. medicacion", "consume regularmente", "protocolo en caso"]) || "Ninguna",
    medicamentosContraindicados: buscarVal(["10. medicamentos contraindicados", "no autorizados", "contraindicad"]) || "Ninguna contraindicación",
    restriccionEdFisica: buscarVal(["11. condicion para educacion fisica", "educacion fisica", "deportivas"]) || "Apto sin restricciones",
    seguroMedico: buscarVal(["12. seguro", "poliza", "caja de salud"]) || "Sin seguro privado",
    clinicaPreferida: buscarVal(["13. clinica", "centro medico de preferencia"]) || "Centro de salud más cercano",
    nombreTutor: buscarVal(["14. nombre completo del padre", "tutor legal declarante", "nombre del padre", "tutor"]) || "Padre/Madre de Familia",
    parentescoTutor: buscarVal(["15. parentesco", "parentesco"]) || "Padre/Madre",
    ciTutor: buscarVal(["16. cedula", "c.i. del padre", "ci del tutor"]),
    telefonoEmergencia1: buscarVal(["17. telefono de emergencia 1", "celular / whatsapp", "telefono de emergencia"]) || "Sin registrar",
    telefonoEmergencia2: buscarVal(["18. telefono de emergencia 2", "alterno"]),
    correoTutor: buscarVal(["19. correo", "email", "direccion de correo"]),
    confirmacionLegal: true,
    origenRegistro: "GOOGLE_FORM"
  };
}

/**
 * Recolecta y sincroniza todas las respuestas enviadas por los Padres de Familia en el Google Form
 * hacia la hoja canónica _FICHAS_MEDICAS_OFICIALES.
 */
function sincronizarRespuestasGoogleFormEnfermeria() {
  return CBSC_Lock.ejecutarConBloqueo(10000, function() {
    var procesadas = 0;
    try {
      asegurarHojasEnfermeria_();
      var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
      var shFichas = ss.getSheetByName(HOJA_FICHAS_MEDICAS);
      var cfg = obtenerConfigFormularioGoogleEnfermeria_();

      // 1. Leer desde hojas de respuestas de Google Forms vinculadas en el Spreadsheet
      var sheets = ss.getSheets();
      for (var s = 0; s < sheets.length; s++) {
        var sh = sheets[s];
        var sName = _normTextoEnf_(sh.getName());
        if (sName.indexOf("respuestas de formulario") !== -1 ||
            sName.indexOf("form responses") !== -1 ||
            sName.indexOf("respuestas_ficha_medica") !== -1) {
          if (sh.getLastRow() > 1) {
            var vals = sh.getDataRange().getValues();
            var headers = vals[0];
            for (var r = 1; r < vals.length; r++) {
              var row = vals[r];
              var mapa = {};
              for (var c = 1; c < headers.length; c++) {
                mapa[String(headers[c] || "")] = row[c];
              }
              var fichaObj = _mapearRespuestaGoogleFormAFicha_(mapa, row[0], "SH_" + r);
              if (fichaObj && fichaObj.estudiante) {
                upsertFichaMedicaEnHoja_(shFichas, fichaObj, "GOOGLE_FORM");
                procesadas++;
              }
            }
          }
        }
      }

      // 2. Leer directamente vía FormApp si existe un formId configurado
      if (cfg && cfg.formId) {
        try {
          var form = FormApp.openById(cfg.formId);
          var responses = form.getResponses();
          for (var i = 0; i < responses.length; i++) {
            var resp = responses[i];
            var itemResponses = resp.getItemResponses();
            var mapaF = {};
            for (var j = 0; j < itemResponses.length; j++) {
              var ir = itemResponses[j];
              var valResp = ir.getResponse();
              if (Array.isArray(valResp)) valResp = valResp.join(", ");
              mapaF[ir.getItem().getTitle()] = valResp;
            }
            var fichaForm = _mapearRespuestaGoogleFormAFicha_(mapaF, resp.getTimestamp(), resp.getId());
            if (fichaForm && fichaForm.estudiante) {
              upsertFichaMedicaEnHoja_(shFichas, fichaForm, "GOOGLE_FORM");
              procesadas++;
            }
          }
        } catch(eFormApi) {
          console.warn("Aviso leyendo respuestas directas de FormApp: " + eFormApi.message);
        }
      }

      if (cfg && cfg.existeGoogleForm) {
        cfg.ultimaSincronizacion = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
        guardarConfigFormularioGoogleEnfermeria_(cfg);
      }

      return {
        exito: true,
        procesadas: procesadas,
        configForm: cfg,
        mensaje: procesadas > 0
          ? ("Se recolectaron y sincronizaron " + procesadas + " respuesta(s) del Formulario de Google hacia el Kárdex Oficial.")
          : "Sincronización completada. Todas las fichas recibidas están al día."
      };
    } catch(e) {
      return { exito: false, error: e.toString(), procesadas: procesadas };
    }
  });
}

/**
 * 📊 ESTADO DE RECOLECCIÓN DE FICHAS MÉDICAS Y DIRECTORIO CLÍNICO POR ESTUDIANTE
 * Cruza el Padrón Oficial completo con _FICHAS_MEDICAS_OFICIALES y _HISTORIAL_ENFERMERIA_ATENCIONES
 * para mostrar:
 * 1. Estado de recolección global y por cada curso (% cobertura, recolectadas vs pendientes).
 * 2. Estadísticas de alertas clínicas (alergias, condiciones de base, medicación, restricción Ed. Física).
 * 3. Buscador y consulta detallada de la ficha médica de cada estudiante + cruce con Informes Holísticos.
 */
function obtenerEstadoRecoleccionFichasMedicas(filtros) {
  try {
    filtros = filtros || {};
    asegurarHojasEnfermeria_();

    // Sincronización ligera automática de hojas de respuestas de Google Forms si existen en el libro
    try {
      var ssCheck = SpreadsheetApp.openById(ID_PADRON_NUBE);
      var allSh = ssCheck.getSheets();
      for (var sIdx = 0; sIdx < allSh.length; sIdx++) {
        var nmS = _normTextoEnf_(allSh[sIdx].getName());
        if ((nmS.indexOf("respuestas de formulario") !== -1 || nmS.indexOf("form responses") !== -1) && allSh[sIdx].getLastRow() > 1) {
          sincronizarRespuestasGoogleFormEnfermeria();
          break;
        }
      }
    } catch(eAutoSync) {}

    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var shFichas = ss.getSheetByName(HOJA_FICHAS_MEDICAS);
    var shAtenciones = ss.getSheetByName(HOJA_HISTORIAL_ATENCIONES);

    var padron = obtenerPadronCompletoEnfermeria_();
    var dataFichas = (shFichas && shFichas.getLastRow() > 1) ? shFichas.getDataRange().getValues() : [];
    var dataAtenciones = (shAtenciones && shAtenciones.getLastRow() > 1) ? shAtenciones.getDataRange().getValues() : [];

    // Indexar Fichas Médicas Oficiales
    var listaFichas = [];
    var porOrigen = { googleForm: 0, portalWeb: 0, enfermeria: 0 };

    for (var f = 1; f < dataFichas.length; f++) {
      var rF = dataFichas[f];
      if (!rF[0] && !rF[2]) continue;
      var origenRaw = String(rF[24] || "PORTAL_WEB_PADRES").toUpperCase();
      if (origenRaw.indexOf("GOOGLE") !== -1 || String(rF[0]).indexOf("GFORM_") === 0) porOrigen.googleForm++;
      else if (origenRaw.indexOf("ENFERMERIA") !== -1) porOrigen.enfermeria++;
      else porOrigen.portalWeb++;

      listaFichas.push({
        idFicha: String(rF[0] || ""),
        fechaConfirmacion: String(rF[1] || ""),
        estudiante: String(rF[2] || "").trim(),
        ci: String(rF[3] || "").trim(),
        turno: String(rF[4] || ""),
        nivel: String(rF[5] || ""),
        curso: String(rF[6] || ""),
        paralelo: String(rF[7] || ""),
        tipoSangre: String(rF[8] || "Por registrar"),
        alergias: String(rF[9] || "Ninguna conocida"),
        condicionesBase: String(rF[10] || "Ninguna reportada"),
        medicacionHabitual: String(rF[11] || "Ninguna"),
        seguroMedico: String(rF[12] || "Sin seguro privado"),
        clinicaPreferida: String(rF[13] || "Centro de salud más cercano"),
        tutor: String(rF[14] || ""),
        parentescoTutor: String(rF[15] || ""),
        ciTutor: String(rF[16] || ""),
        telefonoEmergencia: String(rF[17] || ""),
        telefonoEmergencia2: String(rF[18] || ""),
        confirmada: true,
        estado: String(rF[20] || "OFICIAL_CONFIRMADA"),
        medicamentosContraindicados: String(rF[21] || "Ninguna contraindicación"),
        restriccionEdFisica: String(rF[22] || "Apto sin restricciones"),
        correoTutor: String(rF[23] || ""),
        origenRegistro: origenRaw,
        codAlu: String(rF[25] || "").trim(),
        usadaEnPadron: false
      });
    }

    // Indexar conteo de atenciones y somatización por estudiante
    var mapaAtenciones = {};
    for (var a = 1; a < dataAtenciones.length; a++) {
      var rA = dataAtenciones[a];
      var estNomA = String(rA[6] || "").trim();
      if (!estNomA) continue;
      var kAt = _normTextoEnf_(estNomA);
      if (!mapaAtenciones[kAt]) {
        mapaAtenciones[kAt] = { total: 0, somatizacion: 0, retiros: 0, ultimaFecha: "", ultimoMotivo: "" };
      }
      mapaAtenciones[kAt].total++;
      mapaAtenciones[kAt].ultimaFecha = String(rA[2] || rA[1] || "");
      mapaAtenciones[kAt].ultimoMotivo = String(rA[8] || "");

      var motL = _normTextoEnf_(rA[8]);
      var tempL = _normTextoEnf_(rA[9] || "normal");
      var destL = _normTextoEnf_(rA[12] || "");
      var sinFiebre = tempL.indexOf("normal") !== -1 || (!isNaN(parseFloat(tempL)) && parseFloat(tempL) < 37.5);
      if (sinFiebre && (motL.indexOf("cefalea") !== -1 || motL.indexOf("cabeza") !== -1 || motL.indexOf("estomac") !== -1 || motL.indexOf("nausea") !== -1 || motL.indexOf("mareo") !== -1)) {
        mapaAtenciones[kAt].somatizacion++;
      }
      if (destL.indexOf("domicilio") !== -1 || destL.indexOf("retiro") !== -1 || destL.indexOf("traslado") !== -1) {
        mapaAtenciones[kAt].retiros++;
      }
    }

    var cursoFiltro = String(filtros.curso || "").trim();
    var turnoFiltro = String(filtros.turno || "").trim();
    var estadoFiltro = String(filtros.estadoFicha || "TODOS").toUpperCase();
    var qFiltro = _normTextoEnf_(filtros.busqueda || "");

    var resumenGlobal = {
      totalMatricula: 0,
      totalRecolectadas: 0,
      totalPendientes: 0,
      porcentajeCobertura: 0,
      conAlergias: 0,
      conCondicionBase: 0,
      conMedHabitual: 0,
      conContraindicaciones: 0,
      conRestriccionEdFisica: 0,
      conAlertaClinicaTotal: 0,
      porOrigen: porOrigen
    };

    var mapaCursos = {};
    var estudiantesFiltrados = [];

    // Procesar cada alumno del Padrón Central
    for (var i = 0; i < padron.length; i++) {
      var alu = padron[i];
      if (turnoFiltro && turnoFiltro !== "TODOS" && alu.turno !== turnoFiltro) continue;

      resumenGlobal.totalMatricula++;
      if (!mapaCursos[alu.curso]) {
        mapaCursos[alu.curso] = {
          curso: alu.curso,
          turno: alu.turno,
          nivel: alu.nivel,
          totalAlumnos: 0,
          recolectadas: 0,
          pendientes: 0,
          conAlertaMedica: 0,
          porcentaje: 0
        };
      }
      mapaCursos[alu.curso].totalAlumnos++;

      // Buscar su ficha médica oficial (la más reciente)
      var fichaMatch = null;
      for (var fIdx = listaFichas.length - 1; fIdx >= 0; fIdx--) {
        var candF = listaFichas[fIdx];
        if (_coincideEstudiantePadronEnfermeria_(alu.nombre, alu.ci, alu.codigo, candF.estudiante, candF.ci, candF.codAlu)) {
          fichaMatch = candF;
          candF.usadaEnPadron = true;
          break;
        }
      }

      var tieneFicha = !!fichaMatch;
      var tieneAlergia = tieneFicha && _esValorClinicoSignificativoEnf_(fichaMatch.alergias);
      var tieneCondicion = tieneFicha && _esValorClinicoSignificativoEnf_(fichaMatch.condicionesBase);
      var tieneMed = tieneFicha && _esValorClinicoSignificativoEnf_(fichaMatch.medicacionHabitual);
      var tieneContra = tieneFicha && _esValorClinicoSignificativoEnf_(fichaMatch.medicamentosContraindicados);
      var tieneRestEdFis = tieneFicha && _esValorClinicoSignificativoEnf_(fichaMatch.restriccionEdFisica);
      var tieneAlertaClinica = tieneAlergia || tieneCondicion || tieneMed || tieneContra || tieneRestEdFis;

      if (tieneFicha) {
        resumenGlobal.totalRecolectadas++;
        mapaCursos[alu.curso].recolectadas++;
        if (tieneAlergia) resumenGlobal.conAlergias++;
        if (tieneCondicion) resumenGlobal.conCondicionBase++;
        if (tieneMed) resumenGlobal.conMedHabitual++;
        if (tieneContra) resumenGlobal.conContraindicaciones++;
        if (tieneRestEdFis) resumenGlobal.conRestriccionEdFisica++;
        if (tieneAlertaClinica) {
          resumenGlobal.conAlertaClinicaTotal++;
          mapaCursos[alu.curso].conAlertaMedica++;
        }
      } else {
        resumenGlobal.totalPendientes++;
        mapaCursos[alu.curso].pendientes++;
      }

      // Verificar si pasa los filtros de vista para la tabla detallada
      var pasaCurso = !cursoFiltro || cursoFiltro === "TODOS" || simplificarCurso_(alu.curso) === simplificarCurso_(cursoFiltro) || coincideCurso_(cursoFiltro, simplificarCurso_(cursoFiltro), alu.curso, alu.paralelo, alu.turno, alu.curso);
      if (!pasaCurso) continue;

      if (estadoFiltro === "RECOLECTADAS" && !tieneFicha) continue;
      if (estadoFiltro === "PENDIENTES" && tieneFicha) continue;
      if (estadoFiltro === "CON_ALERTA" && !tieneAlertaClinica) continue;
      if (estadoFiltro === "ED_FISICA" && !tieneRestEdFis) continue;

      if (qFiltro) {
        var textoBusq = _normTextoEnf_(alu.nombre + " " + alu.ci + " " + alu.codigo + " " + alu.curso + (fichaMatch ? (" " + fichaMatch.alergias + " " + fichaMatch.condicionesBase + " " + fichaMatch.tutor) : ""));
        if (textoBusq.indexOf(qFiltro) === -1) continue;
      }

      var etiquetasAlerta = [];
      if (tieneAlergia) etiquetasAlerta.push("⚠️ Alergia: " + fichaMatch.alergias);
      if (tieneCondicion) etiquetasAlerta.push("🫀 Base: " + fichaMatch.condicionesBase);
      if (tieneMed) etiquetasAlerta.push("💊 Med: " + fichaMatch.medicacionHabitual);
      if (tieneContra) etiquetasAlerta.push("🚫 No dar: " + fichaMatch.medicamentosContraindicados);
      if (tieneRestEdFis) etiquetasAlerta.push("🏃‍♂️ Ed. Física: " + fichaMatch.restriccionEdFisica);

      var statsAt = mapaAtenciones[_normTextoEnf_(alu.nombre)] || { total: 0, somatizacion: 0, retiros: 0, ultimaFecha: "", ultimoMotivo: "" };

      estudiantesFiltrados.push({
        codigo: alu.codigo,
        nombre: alu.nombre,
        ci: alu.ci || (fichaMatch ? fichaMatch.ci : ""),
        curso: alu.curso,
        turno: alu.turno,
        nivel: alu.nivel,
        tieneFicha: tieneFicha,
        origenFicha: tieneFicha ? (fichaMatch.origenRegistro || "PORTAL_WEB_PADRES") : "PENDIENTE",
        tieneAlertaClinica: tieneAlertaClinica,
        etiquetasAlerta: etiquetasAlerta,
        ficha: fichaMatch || {
          tipoSangre: "Pendiente",
          alergias: "Sin declaración jurada",
          condicionesBase: "Sin declaración jurada",
          medicacionHabitual: "—",
          medicamentosContraindicados: "—",
          restriccionEdFisica: "—",
          seguroMedico: "—",
          clinicaPreferida: "—",
          tutor: "Pendiente de envío por Padres",
          telefonoEmergencia: "Sin registrar",
          telefonoEmergencia2: "",
          correoTutor: "",
          fechaConfirmacion: "Pendiente"
        },
        atencionesEnf: statsAt,
        urlHolisticoCruzado: URL_WEBAPP_HOLISTICOS_CANONICA + "?curso=" + encodeURIComponent(alu.curso) + "&alumno=" + encodeURIComponent(alu.codigo)
      });
    }

    // Incluir fichas registradas cuyos alumnos no estaban en el filtro de padrón o fueron ingresados manualmente
    for (var u = 0; u < listaFichas.length; u++) {
      var fNoPad = listaFichas[u];
      if (!fNoPad.usadaEnPadron && (!cursoFiltro || cursoFiltro === "TODOS" || simplificarCurso_(fNoPad.curso) === simplificarCurso_(cursoFiltro))) {
        if (estadoFiltro === "PENDIENTES") continue;
        if (qFiltro && _normTextoEnf_(fNoPad.estudiante + " " + fNoPad.ci + " " + fNoPad.curso).indexOf(qFiltro) === -1) continue;
        resumenGlobal.totalRecolectadas++;
        estudiantesFiltrados.unshift({
          codigo: fNoPad.codAlu || "EXT",
          nombre: fNoPad.estudiante,
          ci: fNoPad.ci,
          curso: fNoPad.curso || "Sin curso",
          turno: fNoPad.turno || "Mañana (TM)",
          nivel: fNoPad.nivel || "General",
          tieneFicha: true,
          origenFicha: fNoPad.origenRegistro || "PORTAL_WEB_PADRES",
          tieneAlertaClinica: _esValorClinicoSignificativoEnf_(fNoPad.alergias) || _esValorClinicoSignificativoEnf_(fNoPad.condicionesBase),
          etiquetasAlerta: [],
          ficha: fNoPad,
          atencionesEnf: mapaAtenciones[_normTextoEnf_(fNoPad.estudiante)] || { total: 0, somatizacion: 0, retiros: 0, ultimaFecha: "", ultimoMotivo: "" },
          urlHolisticoCruzado: URL_WEBAPP_HOLISTICOS_CANONICA + "?curso=" + encodeURIComponent(fNoPad.curso || "") + "&alumno=" + encodeURIComponent(fNoPad.codAlu || fNoPad.estudiante)
        });
      }
    }

    if (resumenGlobal.totalMatricula > 0) {
      resumenGlobal.porcentajeCobertura = Math.min(100, Math.round((resumenGlobal.totalRecolectadas / resumenGlobal.totalMatricula) * 100));
    }

    var coberturaPorCurso = Object.keys(mapaCursos).map(function(k) {
      var itemC = mapaCursos[k];
      itemC.porcentaje = itemC.totalAlumnos > 0 ? Math.min(100, Math.round((itemC.recolectadas / itemC.totalAlumnos) * 100)) : 0;
      return itemC;
    });

    // Limitar listado detallado a 250 registros cuando se consulta "TODOS" sin filtro para máxima velocidad de respuesta
    var totalCoincidencias = estudiantesFiltrados.length;
    var listaRetorno = (!cursoFiltro || cursoFiltro === "TODOS") && !qFiltro && estadoFiltro === "TODOS"
      ? estudiantesFiltrados.slice(0, 200)
      : estudiantesFiltrados;

    return {
      exito: true,
      configForm: obtenerConfigFormularioGoogleEnfermeria_(),
      resumenGlobal: resumenGlobal,
      coberturaPorCurso: coberturaPorCurso,
      totalCoincidencias: totalCoincidencias,
      estudiantes: listaRetorno
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  }
}


