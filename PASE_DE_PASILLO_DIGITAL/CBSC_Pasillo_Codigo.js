/**
 * ===================================================================
 * 🎟️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * ZONA HORARIA: America/La_Paz (UTC-4 - Hora Oficial de Bolivia)
 * PASE DE PASILLO DIGITAL — CBSC DIGITAL HALL PASS 2026
 * Archivo: CBSC_Pasillo_Codigo.js
 * ===================================================================
 * Sistema digital de autorización, aforo y cronometraje de salidas del aula.
 * Optimizado para alta concurrencia y límites estrictos de Google Apps Script:
 * - Concurrencia atómica con LockService (evita violación de aforo simultáneo).
 * - Persistencia segura anti-desbordamiento con CBSC_Storage (< 7.8 KB).
 * - Historial circular rotativo inmutable.
 */

// Identificador del Padrón Central de Estudiantes CBSC
var ID_PADRON_NUBE = CBSC_ResolverIDRecurso("PADRON_CENTRAL", "TU_GOOGLE_ID_AQUI");

// Constantes de almacenamiento persistente
var PROP_PASES_ACTIVOS = "CBSC_PASES_ACTIVOS";
var PROP_HISTORIAL_PASES = "CBSC_HISTORIAL_PASES";

// Hoja de historial permanente en el Padrón Central
var NOMBRE_HOJA_HISTORIAL_PASES = "_HISTORIAL_PASES_PASILLO";

// Políticas del Colegio Británico Santa Cruz
var TIEMPO_MAXIMO_MINUTOS = 7; // Tiempo estándar máximo de retorno
var LIMITE_AFORO_CURSO = 2;    // Máximo 2 alumnos del mismo curso simultáneamente fuera

/**
 * Punto de entrada HTTP GET para el Pase de Pasillo Digital.
 */
function doGet(e) {
  var emailSesion = "";
  try { emailSesion = Session.getActiveUser().getEmail(); } catch(eSes) {}
  if (!emailSesion && e && e.parameter) {
    emailSesion = e.parameter.email || e.parameter.user || e.parameter.correo || "";
  }
  emailSesion = String(emailSesion || "").trim().toLowerCase();
  var esDominioInstitucional = emailSesion.indexOf("@colegiobritanico.edu.bo") !== -1 || emailSesion.indexOf("@britanico.edu.bo") !== -1;
  var esSuperAdmin = emailSesion === "personal.05@tu-colegio.edu.bo" || 
                     emailSesion === "personal.06@tu-colegio.edu.bo" || 
                     emailSesion === "direccion@tu-colegio.edu.bo";

  if (!emailSesion || (!esDominioInstitucional && !esSuperAdmin)) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        "Pase de Pasillo Digital CBSC",
        "Para emitir o gestionar pases de pasillo, debes conectar tu cuenta institucional @colegiobritanico.edu.bo.",
        emailSesion
      );
    }
  }

  var template = HtmlService.createTemplateFromFile("CBSC_Pasillo_Index");
  var rawVista = (e && e.parameter && (e.parameter.view || e.parameter.page || e.parameter.tab || e.parameter.modulo)) || 'emision';
  var vista = String(rawVista).toLowerCase().trim();
  // Mapear sinónimos canónicos desde el Hub y enlaces inter-apps
  if (vista === 'activos' || vista === 'radar_pasillo' || vista === 'radar') {
    vista = 'radar';
  } else if (vista === 'historial' || vista === 'historial_pases' || vista === 'curso' || vista === 'hist') {
    vista = 'curso';
  } else if (vista === 'emitir' || vista === 'emitir_pase' || vista === 'emision') {
    vista = 'emision';
  } else if (vista === 'coordinacion' || vista === 'directivos' || vista === 'metricas') {
    vista = 'coordinacion';
  } else if (vista === 'estudiante' || vista === 'alumno') {
    vista = 'estudiante';
  }

  template.vistaInicial = vista;
  template.paramEstudiante = (e && e.parameter && (e.parameter.estudiante || e.parameter.alumno || e.parameter.q)) ? String(e.parameter.estudiante || e.parameter.alumno || e.parameter.q) : '';
  template.paramCurso = (e && e.parameter && e.parameter.curso) ? String(e.parameter.curso) : '';
  return template.evaluate()
    .setTitle("CBSC — Pase de Pasillo Digital (Santa Cruz)")
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Obtiene los catálogos de pase de pasillo (destinos autorizados y cursos del ecosistema)
 * leyendo la Hoja Maestra central con aceleración por CacheService (15 minutos).
 */
function asegurarDestinoCooldownEnLista_(listaDestinos) {
  var arr = Array.isArray(listaDestinos) ? listaDestinos.slice() : [];
  var tieneCooldown = arr.some(function(d) {
    var s = String(d || "").toLowerCase();
    return s.indexOf("cool-down") !== -1 || s.indexOf("cooldown") !== -1 || s.indexOf("regulaci") !== -1;
  });
  if (!tieneCooldown) {
    arr.splice(1, 0, "🧘 Pausa de Regulación (Cool-down)");
  }
  return arr;
}

/**
 * Clasifica si un pase corresponde a una Pausa de Regulación Emocional (Cool-down)
 * diferenciando entre:
 * - "PRE_DESBORDE": Preventivo / Antes del desborde (ventana fisiológica: 10 min)
 * - "POST_DESBORDE": Contención / Posterior al desborde (ventana fisiológica: 15 min)
 * - "": Pase ordinario
 */
function clasificarPaseCooldown_(destino, motivo) {
  var combinado = ((destino || "") + " " + (motivo || "")).toString().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  var esCooldown = combinado.indexOf("cool-down") !== -1 ||
                   combinado.indexOf("cooldown") !== -1 ||
                   combinado.indexOf("pausa de regulacion") !== -1 ||
                   combinado.indexOf("autorregulacion") !== -1 ||
                   combinado.indexOf("pre-desborde") !== -1 ||
                   combinado.indexOf("post-desborde") !== -1;
  if (!esCooldown) return "";

  if (combinado.indexOf("post-desborde") !== -1 ||
      combinado.indexOf("post desborde") !== -1 ||
      combinado.indexOf("posterior al desborde") !== -1 ||
      combinado.indexOf("contencion") !== -1 ||
      combinado.indexOf("desescalada") !== -1) {
    return "POST_DESBORDE";
  }
  return "PRE_DESBORDE";
}

/**
 * Devuelve el tiempo máximo permitido (en minutos) según el tipo de pase:
 * - Cool-down Preventivo (Antes del desborde): 10 min
 * - Cool-down Contención (Posterior al desborde): 15 min
 * - Pase ordinario: tiempoBase (7 min por defecto)
 */
function obtenerTiempoMaximoPase_(destino, motivo, tiempoBase) {
  var tipo = clasificarPaseCooldown_(destino, motivo);
  if (tipo === "POST_DESBORDE") return 15;
  if (tipo === "PRE_DESBORDE") return 10;
  return Number(tiempoBase) || TIEMPO_MAXIMO_MINUTOS;
}

function obtenerCatalogosPasillo() {
  var defecto = {
    destinos: [
      "🚻 Baño",
      "🧘 Pausa de Regulación (Cool-down)",
      "📚 Biblioteca",
      "🧠 Gabinete Psicológico",
      "🩺 Enfermería CBSC Care",
      "🏛️ Dirección / Coordinación",
      "🎒 Casillero / Locker",
      "🏟️ Cancha / Polideportivo",
      "📋 Secretaría Académica",
      "💻 Sala de Cómputo / Robótica",
      "🔬 Laboratorio de Ciencias"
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
    var cached = cache.get("CBSC_CATALOGOS_PASILLO");
    if (cached) {
      var parsedCache = JSON.parse(cached);
      parsedCache.destinos = asegurarDestinoCooldownEnLista_(parsedCache.destinos || defecto.destinos);
      return parsedCache;
    }

    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (!sh) return defecto;

    var data = sh.getDataRange().getValues();
    var res = { 
      destinos: defecto.destinos, 
      cursos: defecto.cursos,
      tiempoMaximo: TIEMPO_MAXIMO_MINUTOS,
      limiteAforo: LIMITE_AFORO_CURSO
    };
    for (var i = 1; i < data.length; i++) {
      if (data[i][0] === "destinosPasillo" && data[i][1]) {
        try {
          var dest = JSON.parse(data[i][1]);
          if (Array.isArray(dest) && dest.length > 0) res.destinos = asegurarDestinoCooldownEnLista_(dest);
        } catch(eD) {}
      }
      if (data[i][0] === "cursosEcosistema" && data[i][1]) {
        try {
          var cur = JSON.parse(data[i][1]);
          if (Array.isArray(cur) && cur.length > 0) res.cursos = cur;
        } catch(eC) {}
      }
      if ((data[i][0] === "appsConfig_pasillo" || data[i][0] === "appsConfig") && data[i][1]) {
        try {
          var cfg = JSON.parse(data[i][1]);
          var pCfg = cfg.pasillo ? cfg.pasillo : cfg;
          if (pCfg.tiempoMaximoMinutos) res.tiempoMaximo = Number(pCfg.tiempoMaximoMinutos);
          if (pCfg.aforoMaximoPorCurso) res.limiteAforo = Number(pCfg.aforoMaximoPorCurso);
        } catch(eP) {}
      }
    }
    res.destinos = asegurarDestinoCooldownEnLista_(res.destinos);
    try { cache.put("CBSC_CATALOGOS_PASILLO", JSON.stringify(res), 900); } catch(ePut) {}
    return res;
  } catch(e) {
    console.warn("Fallo al leer catálogos transversales desde hoja maestra: " + e.message);
    return defecto;
  }
}

/**
 * Obtiene los destinos de salida autorizados (mantiene compatibilidad hacia atrás).
 */
function obtenerDestinosPasillo() {
  return obtenerCatalogosPasillo().destinos;
}

/**
 * Cierra automáticamente pases de pasillo huérfanos (de días anteriores o con más de 120 minutos sin retorno).
 * Esto evita el bloqueo permanente del aforo de un curso por olvido docente o cierre de ventana.
 */
function cerrarPasesHuerfanosAutomatico_(props, activos) {
  if (!activos || activos.length === 0) return activos;
  var ahora = new Date();
  var hoyIso = Utilities.formatDate(ahora, "America/La_Paz", "yyyy-MM-dd");
  var pasesValidos = [];
  var pasesHuerfanos = [];

  activos.forEach(function(p) {
    var fechaPase = "";
    try {
      fechaPase = Utilities.formatDate(new Date(p.horaSalida), "America/La_Paz", "yyyy-MM-dd");
    } catch(eF) { fechaPase = hoyIso; }

    var diffMin = Math.floor((ahora.getTime() - new Date(p.horaSalida).getTime()) / 60000);
    // Si es de un día anterior o supera los 120 minutos (2 horas) en pasillo
    if (fechaPase !== hoyIso || diffMin > 120) {
      p.horaRetorno = ahora.toISOString();
      p.horaRetornoLegible = ahora.toLocaleTimeString("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit" });
      p.duracionMinutos = Math.min(diffMin, 120);
      p.estado = "Cierre Automático (Expirado)";
      pasesHuerfanos.push(p);
    } else {
      pasesValidos.push(p);
    }
  });

  if (pasesHuerfanos.length > 0) {
    CBSC_Storage.guardarArraySeguro(props, PROP_PASES_ACTIVOS, pasesValidos);
    var historialProp = CBSC_Storage.leerArraySeguro(props, PROP_HISTORIAL_PASES, []);
    pasesHuerfanos.forEach(function(ph) {
      historialProp.unshift(ph);
    });
    CBSC_Storage.guardarArraySeguro(props, PROP_HISTORIAL_PASES, historialProp);

    try {
      asegurarHojaHistorialPases_();
      var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
      var sh = ss.getSheetByName(NOMBRE_HOJA_HISTORIAL_PASES);
      if (sh) {
        var filasSheet = pasesHuerfanos.map(function(ph) {
          var fIso = Utilities.formatDate(new Date(ph.horaSalida), "America/La_Paz", "yyyy-MM-dd");
          var fLeg = Utilities.formatDate(new Date(ph.horaSalida), "America/La_Paz", "dd/MM/yyyy");
          return [
            ph.id,
            fIso,
            fLeg,
            ph.turno || ((ph.curso || "").indexOf("TT") !== -1 ? "Tarde (TT)" : "Mañana (TM)"),
            ph.curso || "",
            ph.estudiante || "",
            ph.horaSalidaLegible || "",
            ph.horaRetornoLegible || "",
            ph.duracionMinutos || 0,
            ph.destino || "",
            ph.motivo || "",
            ph.profesor || "",
            "Cierre Automático"
          ];
        });
        if (filasSheet.length > 0) {
          sh.getRange(sh.getLastRow() + 1, 1, filasSheet.length, filasSheet[0].length).setValues(filasSheet);
        }
      }
    } catch(eSheet) {
      console.warn("Error archivando pases huérfanos en Sheets: " + eSheet.message);
    }

    // Limpiar alertas de tránsito en Enfermería si alguno de los pases expirados iba hacia Enfermería
    try {
      var idsHuerfanosEnf = pasesHuerfanos.filter(function(ph) {
        return esDestinoEnfermeria_(ph.destino, ph.motivo);
      }).map(function(ph) { return ph.id; });
      if (idsHuerfanosEnf.length > 0) {
        limpiarTransitoEnfermeriaPorId_(idsHuerfanosEnf);
      }
    } catch(eLimpiarH) {}
  }

  return pasesValidos;
}

var CLAVE_COLA_TRANSITO_ENFERMERIA = "colaTransitoEnfermeria";

/**
 * Detecta si el destino o motivo corresponde a Enfermería / CBSC Care / Salud Escolar.
 */
function esDestinoEnfermeria_(texto1, texto2) {
  var combinado = ((texto1 || "") + " " + (texto2 || "")).toString().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return combinado.indexOf("enfermer") !== -1 ||
         combinado.indexOf("cbsc care") !== -1 ||
         combinado.indexOf("salud") !== -1 ||
         combinado.indexOf("primeros auxilios") !== -1 ||
         combinado.indexOf("camilla") !== -1 ||
         combinado.indexOf("medic") !== -1 ||
         combinado.indexOf("topico") !== -1;
}

/**
 * Registra en tiempo real en _CONFIG_PARAMETROS (colaTransitoEnfermeria) que un estudiante
 * va en camino desde el Aula (Pase de Pasillo) hacia Enfermería CBSC Care.
 */
function notificarTransitoEnfermeriaDesdePasillo_(pase) {
  try {
    if (!pase || !esDestinoEnfermeria_(pase.destino, pase.motivo)) return false;
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (!sh) return false;

    var ahora = new Date();
    var hoyIso = Utilities.formatDate(ahora, "America/La_Paz", "yyyy-MM-dd");
    var tsBolivia = Utilities.formatDate(ahora, "America/La_Paz", "dd/MM/yyyy HH:mm:ss");

    var data = sh.getDataRange().getValues();
    var filaTarget = -1;
    var colaActual = [];

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0] || "").trim() === CLAVE_COLA_TRANSITO_ENFERMERIA) {
        filaTarget = i + 1;
        if (data[i][1]) {
          try {
            var parsed = JSON.parse(data[i][1]);
            if (Array.isArray(parsed)) colaActual = parsed;
          } catch(eP) {}
        }
        break;
      }
    }

    // Limpiar alertas expiradas (> 120 min o de días anteriores)
    var ahoraMs = ahora.getTime();
    colaActual = colaActual.filter(function(item) {
      if (!item || item.id === pase.id || item.estado !== "EN_CAMINO") return false;
      if (item.fechaIso && item.fechaIso !== hoyIso) return false;
      var diffMin = Math.floor((ahoraMs - new Date(item.horaSalidaIso || ahora).getTime()) / 60000);
      return diffMin <= 120;
    });

    var turnoInf = pase.turno || ((pase.curso || "").indexOf("TT") !== -1 ? "Tarde (TT)" : "Mañana (TM)");
    var nivelInf = (pase.curso || "").toLowerCase().indexOf("inicial") !== -1 ? "Nivel Inicial" :
                   ((pase.curso || "").toLowerCase().indexOf("primaria") !== -1 ? "Primaria" : "Secundaria");

    var nuevaAlerta = {
      id: pase.id,
      origen: "PASE_PASILLO",
      etiquetaOrigen: "Aula · Pase de Pasillo",
      estudiante: pase.estudiante || "",
      curso: pase.curso || "",
      turno: turnoInf,
      nivel: nivelInf,
      visitante: "",
      ciVisitante: "",
      puerta: "",
      destino: pase.destino || "🩺 Enfermería CBSC Care",
      motivo: pase.motivo || "Autorizado por docente desde aula",
      responsable: pase.profesor || "Docente CBSC",
      horaSalidaIso: pase.horaSalida || ahora.toISOString(),
      horaSalidaLegible: pase.horaSalidaLegible || Utilities.formatDate(ahora, "America/La_Paz", "HH:mm"),
      fechaIso: hoyIso,
      estado: "EN_CAMINO"
    };

    colaActual.unshift(nuevaAlerta);
    if (colaActual.length > 30) colaActual = colaActual.slice(0, 30);

    var jsonStr = JSON.stringify(colaActual);
    if (filaTarget !== -1) {
      sh.getRange(filaTarget, 2, 1, 3).setValues([[
        jsonStr,
        tsBolivia,
        "Cola en tiempo real de pacientes/visitas en camino a Enfermería (Pasillo + Portería)"
      ]]);
    } else {
      sh.appendRow([
        CLAVE_COLA_TRANSITO_ENFERMERIA,
        jsonStr,
        tsBolivia,
        "Cola en tiempo real de pacientes/visitas en camino a Enfermería (Pasillo + Portería)"
      ]);
    }
    return true;
  } catch(e) {
    console.warn("Aviso notificarTransitoEnfermeriaDesdePasillo_: " + e.message);
    return false;
  }
}

/**
 * Remueve uno o varios IDs de la cola activa de tránsito de Enfermería cuando el estudiante regresa al aula.
 */
function limpiarTransitoEnfermeriaPorId_(idsRemover) {
  try {
    if (!idsRemover || idsRemover.length === 0) return;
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

        var setIds = {};
        idsRemover.forEach(function(id) { setIds[String(id)] = true; });
        var filtrada = cola.filter(function(item) {
          return item && !setIds[String(item.id)];
        });

        if (filtrada.length !== cola.length) {
          var tsBolivia = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
          sh.getRange(i + 1, 2, 1, 2).setValues([[JSON.stringify(filtrada), tsBolivia]]);
        }
        return;
      }
    }
  } catch(e) {
    console.warn("Aviso limpiarTransitoEnfermeriaPorId_: " + e.message);
  }
}

/**
 * Obtiene la lista en vivo de los estudiantes que están actualmente en el pasillo.
 * 
 * @param {string} emailSolicitado Correo institucional opcional.
 */
function obtenerEstadoPasillos(emailSolicitado) {
  try {
    var props = PropertiesService.getScriptProperties();
    var activos = CBSC_Storage.leerArraySeguro(props, PROP_PASES_ACTIVOS, []);
    activos = cerrarPasesHuerfanosAutomatico_(props, activos);
    var ahora = new Date().getTime();

    var catalogos = obtenerCatalogosPasillo();
    var tiempoMax = catalogos.tiempoMaximo || TIEMPO_MAXIMO_MINUTOS;
    var aforoMax = catalogos.limiteAforo || LIMITE_AFORO_CURSO;

    // Calcular minutos transcurridos y verificar alertas por demora según tipo de pase (7m / 10m Pre-desborde / 15m Post-desborde)
    activos.forEach(function(p) {
      var diffMs = ahora - new Date(p.horaSalida).getTime();
      p.minutosTranscurridos = Math.floor(diffMs / 60000);
      p.tipoCooldown = clasificarPaseCooldown_(p.destino, p.motivo);
      p.tiempoMaximoPase = obtenerTiempoMaximoPase_(p.destino, p.motivo, tiempoMax);
      p.excedido = p.minutosTranscurridos > p.tiempoMaximoPase;
      p.vaAEnfermeria = esDestinoEnfermeria_(p.destino, p.motivo);
    });

    var emailDocente = "";
    if (emailSolicitado && typeof emailSolicitado === "string" && emailSolicitado.trim().length > 3) {
      emailDocente = emailSolicitado.trim();
    } else {
      try { emailDocente = Session.getActiveUser().getEmail() || ""; } catch(e) {}
    }
    if (!emailDocente) emailDocente = "docente@tu-colegio.edu.bo";

    return {
      exito: true,
      profesor: emailDocente,
      pasesActivos: activos,
      destinos: catalogos.destinos,
      cursos: catalogos.cursos,
      tiempoMaximo: tiempoMax,
      limiteAforo: aforoMax,
      sede: "Santa Cruz de la Sierra, Bolivia"
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Emite un nuevo pase de pasillo digital para un estudiante autorizado.
 * Protegido con LockService para evitar condiciones de carrera en el aforo simultáneo.
 */
function emitirPase(estudiante, curso, destino, motivo) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!estudiante || !destino) throw new Error("Debe especificar estudiante y destino.");

      var props = PropertiesService.getScriptProperties();
      var activos = CBSC_Storage.leerArraySeguro(props, PROP_PASES_ACTIVOS, []);
      activos = cerrarPasesHuerfanosAutomatico_(props, activos);

      // Validar aforo por curso de forma atómica y segura con límite dinámico
      var catalogos = obtenerCatalogosPasillo();
      var tiempoMax = catalogos.tiempoMaximo || TIEMPO_MAXIMO_MINUTOS;
      var aforoMax = catalogos.limiteAforo || LIMITE_AFORO_CURSO;
      var enPasilloMismoCurso = activos.filter(function(p) { return p.curso === curso; }).length;
      if (enPasilloMismoCurso >= aforoMax) {
        throw new Error("Límite de aforo alcanzado: ya hay " + enPasilloMismoCurso + " alumnos de " + curso + " en el pasillo (Máximo: " + aforoMax + ").");
      }

      var profesor = "Docente CBSC";
      try { profesor = Session.getActiveUser().getEmail() || profesor; } catch(e) {}
      var ahora = new Date();
      var vaAEnfermeria = esDestinoEnfermeria_(destino, motivo);
      var tipoCooldown = clasificarPaseCooldown_(destino, motivo);
      var tiempoMaxPase = obtenerTiempoMaximoPase_(destino, motivo, tiempoMax);

      var nuevoPase = {
        id: "pase_" + ahora.getTime() + "_" + Math.floor(Math.random() * 1000),
        estudiante: estudiante.trim(),
        curso: curso || "Secundaria",
        turno: (curso || "").indexOf("TT") !== -1 ? "Tarde (TT)" : "Mañana (TM)",
        destino: destino,
        motivo: motivo || "Autorizado por docente",
        profesor: profesor,
        horaSalida: ahora.toISOString(),
        horaSalidaLegible: ahora.toLocaleTimeString("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit" }),
        vaAEnfermeria: vaAEnfermeria,
        tipoCooldown: tipoCooldown,
        tiempoMaximoPase: tiempoMaxPase,
        minutosTranscurridos: 0,
        excedido: false
      };

      activos.unshift(nuevoPase);
      CBSC_Storage.guardarArraySeguro(props, PROP_PASES_ACTIVOS, activos);

      // Recalcular minutos para todos los activos antes de retornar a la UI
      var ahoraMs = ahora.getTime();
      activos.forEach(function(p) {
        var diffMs = ahoraMs - new Date(p.horaSalida).getTime();
        p.minutosTranscurridos = Math.max(0, Math.floor(diffMs / 60000));
        p.tipoCooldown = clasificarPaseCooldown_(p.destino, p.motivo);
        p.tiempoMaximoPase = obtenerTiempoMaximoPase_(p.destino, p.motivo, tiempoMax);
        p.excedido = p.minutosTranscurridos > p.tiempoMaximoPase;
        p.vaAEnfermeria = esDestinoEnfermeria_(p.destino, p.motivo);
      });

      // Si el destino es Enfermería CBSC Care, disparar alerta en vivo a Enfermería
      var alertaEnfermeriaEnviada = false;
      if (vaAEnfermeria) {
        alertaEnfermeriaEnviada = notificarTransitoEnfermeriaDesdePasillo_(nuevoPase);
      }

      return {
        exito: true,
        mensaje: "Pase emitido exitosamente para " + estudiante + (alertaEnfermeriaEnviada ? " (Alerta enviada en vivo a Enfermería CBSC Care)" : ""),
        alertaEnfermeriaEnviada: alertaEnfermeriaEnviada,
        pasesActivos: activos
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Registra el retorno del estudiante al aula, archiva el pase en Sheets y devuelve historial de hoy.
 */
function registrarRetorno(paseId) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var props = PropertiesService.getScriptProperties();
      var activos = CBSC_Storage.leerArraySeguro(props, PROP_PASES_ACTIVOS, []);
      var ahora = new Date();

      var paseIndex = activos.findIndex(function(p) { return p.id === paseId; });
      if (paseIndex === -1) throw new Error("Pase no encontrado o ya cerrado.");

      var paseCerrado = activos.splice(paseIndex, 1)[0];
      paseCerrado.horaRetorno = ahora.toISOString();
      paseCerrado.horaRetornoLegible = ahora.toLocaleTimeString("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit" });

      var diffMs = ahora.getTime() - new Date(paseCerrado.horaSalida).getTime();
      paseCerrado.duracionMinutos = Math.round(diffMs / 60000);
      paseCerrado.estado = "Regresó";

      // Determinar turno a partir del curso si no está en el pase
      if (!paseCerrado.turno) {
        paseCerrado.turno = (paseCerrado.curso || "").indexOf("TT") !== -1 ? "Tarde (TT)" : "Mañana (TM)";
      }

      // 1. Guardar pases activos actualizados
      CBSC_Storage.guardarArraySeguro(props, PROP_PASES_ACTIVOS, activos);

      // Si el pase iba a Enfermería, limpiar la alerta en tránsito
      if (esDestinoEnfermeria_(paseCerrado.destino, paseCerrado.motivo) || paseCerrado.vaAEnfermeria) {
        limpiarTransitoEnfermeriaPorId_([paseCerrado.id]);
      }

      // 2. Archivar en historial rotativo seguro (ScriptProperties, límite 7.8 KB)
      var historialProp = CBSC_Storage.leerArraySeguro(props, PROP_HISTORIAL_PASES, []);
      historialProp.unshift(paseCerrado);
      CBSC_Storage.guardarArraySeguro(props, PROP_HISTORIAL_PASES, historialProp);

      // 3. Escribir en Google Sheets para historial permanente y consultable por fecha
      try {
        asegurarHojaHistorialPases_();
        var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
        var sh = ss.getSheetByName(NOMBRE_HOJA_HISTORIAL_PASES);
        if (sh) {
          var fechaIso = ahora.toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
          var fechaLeg = ahora.toLocaleDateString("es-BO", { timeZone: "America/La_Paz", day: "2-digit", month: "2-digit", year: "numeric" });
          sh.appendRow([
            paseCerrado.id,
            fechaIso,
            fechaLeg,
            paseCerrado.turno || "",
            paseCerrado.curso || "",
            paseCerrado.estudiante || "",
            paseCerrado.horaSalidaLegible || "",
            paseCerrado.horaRetornoLegible || "",
            paseCerrado.duracionMinutos || 0,
            paseCerrado.destino || "",
            paseCerrado.motivo || "",
            paseCerrado.profesor || "",
            "Regresó"
          ]);
        }
      } catch(eSheet) {
        console.warn("No se pudo escribir historial en Sheets: " + eSheet.message);
      }

      // 4. Devolver historial de hoy para actualizar la UI sin recargar
      var historialHoy = obtenerHistorialPasesHoy_();
      var catalogosRet = obtenerCatalogosPasillo();
      var tiempoMaxRet = catalogosRet.tiempoMaximo || TIEMPO_MAXIMO_MINUTOS;
      var ahoraMsRet = ahora.getTime();
      activos.forEach(function(p) {
        var diffMsAct = ahoraMsRet - new Date(p.horaSalida).getTime();
        p.minutosTranscurridos = Math.max(0, Math.floor(diffMsAct / 60000));
        p.tipoCooldown = clasificarPaseCooldown_(p.destino, p.motivo);
        p.tiempoMaximoPase = obtenerTiempoMaximoPase_(p.destino, p.motivo, tiempoMaxRet);
        p.excedido = p.minutosTranscurridos > p.tiempoMaximoPase;
        p.vaAEnfermeria = esDestinoEnfermeria_(p.destino, p.motivo);
      });

      return {
        exito: true,
        mensaje: "Retorno confirmado para " + paseCerrado.estudiante + " (Duración: " + paseCerrado.duracionMinutos + " min)",
        pasesActivos: activos,
        historial: historialHoy
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Asegura que la hoja de historial de pases exista con encabezados formateados.
 */
function asegurarHojaHistorialPases_() {
  try {
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName(NOMBRE_HOJA_HISTORIAL_PASES);
    if (!sh) {
      sh = ss.insertSheet(NOMBRE_HOJA_HISTORIAL_PASES);
      var headers = [
        "ID_PASE", "FECHA_ISO", "FECHA_LEGIBLE", "TURNO", "CURSO",
        "ESTUDIANTE", "HORA_SALIDA", "HORA_REGRESO", "DURACION_MIN",
        "DESTINO", "MOTIVO", "DOCENTE", "ESTADO"
      ];
      sh.appendRow(headers);
      var headerRange = sh.getRange(1, 1, 1, headers.length);
      headerRange.setFontWeight("bold");
      headerRange.setBackground("#0A2540");
      headerRange.setFontColor("#FFFFFF");
      sh.setFrozenRows(1);
      sh.setColumnWidth(1, 180);
      sh.setColumnWidth(6, 220);
    }
  } catch(e) {
    console.warn("asegurarHojaHistorialPases_: " + e.message);
  }
}

/**
 * Obtiene el historial de pases de hoy desde ScriptProperties (rápido, en memoria).
 */
function obtenerHistorialPasesHoy_() {
  try {
    var props = PropertiesService.getScriptProperties();
    var historial = CBSC_Storage.leerArraySeguro(props, PROP_HISTORIAL_PASES, []);
    var hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
    return historial.filter(function(p) {
      if (!p.horaRetorno) return false;
      var fechaPase = new Date(p.horaRetorno).toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
      return fechaPase === hoy;
    });
  } catch(e) {
    return [];
  }
}

/**
 * Consulta el historial de pases por fecha y turno desde Google Sheets.
 * @param {string} filtroFecha  "YYYY-MM-DD" | "TODAS"
 * @param {string} filtroTurno  "Mañana (TM)" | "Tarde (TT)" | "TODOS"
 */
function obtenerHistorialPases(filtroFecha, filtroTurno) {
  try {
    asegurarHojaHistorialPases_();
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName(NOMBRE_HOJA_HISTORIAL_PASES);

    var resultados = [];

    if (sh && sh.getLastRow() > 1) {
      var data = sh.getDataRange().getValues();
      // headers: ID_PASE[0] FECHA_ISO[1] FECHA_LEGIBLE[2] TURNO[3] CURSO[4]
      //          ESTUDIANTE[5] HORA_SALIDA[6] HORA_REGRESO[7] DURACION_MIN[8]
      //          DESTINO[9] MOTIVO[10] DOCENTE[11] ESTADO[12]
      for (var i = 1; i < data.length; i++) {
        var fila = data[i];
        if (!fila[0]) continue;

        var fechaFila = String(fila[1] || "").trim();
        if (filtroFecha && filtroFecha !== "TODAS" && fechaFila !== filtroFecha) continue;

        var turnoFila = String(fila[3] || "").trim();
        if (filtroTurno && filtroTurno !== "TODOS" && turnoFila !== filtroTurno) continue;

        resultados.push({
          id: String(fila[0]),
          fechaIso: fechaFila,
          fechaLegible: String(fila[2] || ""),
          turno: turnoFila,
          curso: String(fila[4] || ""),
          estudiante: String(fila[5] || ""),
          horaSalidaLegible: String(fila[6] || ""),
          horaRetornoLegible: String(fila[7] || ""),
          duracionMinutos: Number(fila[8] || 0),
          destino: String(fila[9] || ""),
          motivo: String(fila[10] || ""),
          profesor: String(fila[11] || ""),
          estado: String(fila[12] || "Regresó")
        });
      }
      resultados.reverse(); // más recientes primero
    }

    // Fallback a ScriptProperties si la hoja está vacía
    if (resultados.length === 0) {
      var props = PropertiesService.getScriptProperties();
      var hist = CBSC_Storage.leerArraySeguro(props, PROP_HISTORIAL_PASES, []);
      hist.forEach(function(p) {
        if (!p.horaRetorno) return;
        var fechaPase = new Date(p.horaRetorno).toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
        if (filtroFecha && filtroFecha !== "TODAS" && fechaPase !== filtroFecha) return;
        var turnoP = p.turno || ((p.curso || "").indexOf("TT") !== -1 ? "Tarde (TT)" : "Mañana (TM)");
        if (filtroTurno && filtroTurno !== "TODOS" && turnoP !== filtroTurno) return;
        resultados.push({
          id: p.id || "",
          fechaIso: fechaPase,
          fechaLegible: new Date(p.horaRetorno).toLocaleDateString("es-BO", { timeZone: "America/La_Paz" }),
          turno: turnoP,
          curso: p.curso || "",
          estudiante: p.estudiante || "",
          horaSalidaLegible: p.horaSalidaLegible || "",
          horaRetornoLegible: p.horaRetornoLegible || "",
          duracionMinutos: p.duracionMinutos || 0,
          destino: p.destino || "",
          motivo: p.motivo || "",
          profesor: p.profesor || "",
          estado: "Regresó"
        });
      });
    }

    var hoy = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
    var hoyLeg = new Date().toLocaleDateString("es-BO", { timeZone: "America/La_Paz", day: "2-digit", month: "2-digit", year: "numeric" });
    return { exito: true, historial: resultados, fechaHoy: hoy, fechaHoyLegible: hoyLeg };
  } catch(e) {
    return { exito: false, error: e.toString(), historial: [] };
  }
}

/**
 * 📡 RADAR DE AULA & CONTROL DE AFORO EN VIVO
 * Cruza la nómina oficial del curso con los pases de pasillo activos en tiempo real.
 * Calcula exactamente:
 * - totalInscritos: número total de estudiantes del curso
 * - presentesEnAula: cuántos están físicamente en el salón
 * - fueraConPase: cuántos salieron con permiso
 * - estudiantesFuera: lista detallada con destino, minutos afuera y profesor emisor.
 * - estudiantesEnAula: lista de estudiantes presentes.
 */
function obtenerRadarAula(curso) {
  try {
    if (!curso) throw new Error("Debe seleccionar un curso para el radar de aula.");
    var nominaRes = obtenerEstudiantesCurso(curso);
    var estudiantes = nominaRes.estudiantes || [];

    var props = PropertiesService.getScriptProperties();
    var activos = CBSC_Storage.leerArraySeguro(props, PROP_PASES_ACTIVOS, []);
    var ahora = new Date().getTime();
    var catalogos = obtenerCatalogosPasillo();
    var tiempoMax = catalogos.tiempoMaximo || TIEMPO_MAXIMO_MINUTOS;

    var targetSimple = simplificarCurso_(curso);

    var fueraConPermiso = [];
    var nombresFueraSet = {};

    activos.forEach(function(p) {
      var curPaseSimple = simplificarCurso_(p.curso);
      if (curPaseSimple === targetSimple || (targetSimple.indexOf(curPaseSimple) !== -1 && curPaseSimple.length > 3)) {
        var diffMs = ahora - new Date(p.horaSalida).getTime();
        var mins = Math.floor(diffMs / 60000);
        var tipoCooldown = clasificarPaseCooldown_(p.destino, p.motivo);
        var tiempoMaxPase = obtenerTiempoMaximoPase_(p.destino, p.motivo, tiempoMax);
        var itemFuera = {
          id: p.id,
          estudiante: p.estudiante,
          curso: p.curso,
          destino: p.destino,
          motivo: p.motivo,
          profesor: p.profesor,
          horaSalidaLegible: p.horaSalidaLegible,
          minutosTranscurridos: mins,
          tipoCooldown: tipoCooldown,
          tiempoMaximoPase: tiempoMaxPase,
          excedido: mins > tiempoMaxPase
        };
        fueraConPermiso.push(itemFuera);
        nombresFueraSet[p.estudiante.toLowerCase().trim()] = true;
      }
    });

    var enAula = [];
    estudiantes.forEach(function(e) {
      var nomNorm = (e.nombre || '').toLowerCase().trim();
      if (!nombresFueraSet[nomNorm]) {
        enAula.push(e);
      }
    });

    var totalInscritos = estudiantes.length;
    var totalFuera = fueraConPermiso.length;
    var totalPresentes = Math.max(0, totalInscritos - totalFuera);

    return {
      exito: true,
      curso: curso,
      totalInscritos: totalInscritos,
      presentesEnAula: totalPresentes,
      fueraConPase: totalFuera,
      estudiantesFuera: fueraConPermiso,
      estudiantesEnAula: enAula,
      tiempoMaximo: tiempoMax,
      actualizadoA: new Date().toLocaleTimeString("es-BO", { timeZone: "America/La_Paz" })
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  }
}

/**
 * 📋 HISTORIAL DIARIO POR CURSO
 * Devuelve todos los pases del curso para hoy o la fecha solicitada.
 */
function obtenerHistorialDiarioCurso(curso, fechaIso, fechaFinIso) {
  try {
    if (!curso) throw new Error("Debe seleccionar un curso.");
    var hoyIso = new Date().toLocaleDateString("en-CA", { timeZone: "America/La_Paz" });
    var targetInicio = (fechaIso || hoyIso).trim();
    var targetFin = (fechaFinIso || targetInicio).trim();
    if (targetInicio > targetFin) {
      var tmp = targetInicio;
      targetInicio = targetFin;
      targetFin = tmp;
    }
    var targetSimple = simplificarCurso_(curso);

    asegurarHojaHistorialPases_();
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName(NOMBRE_HOJA_HISTORIAL_PASES);

    var lista = [];

    // 1. Pases cerrados en la hoja de cálculo
    if (sh && sh.getLastRow() > 1) {
      var data = sh.getDataRange().getValues();
      for (var i = 1; i < data.length; i++) {
        var fila = data[i];
        if (!fila[0]) continue;
        var fIso = String(fila[1] || "").trim();
        if (fIso < targetInicio || fIso > targetFin) continue;

        var cFila = String(fila[4] || "").trim();
        var cFilaSimple = simplificarCurso_(cFila);
        if (cFilaSimple === targetSimple || (targetSimple.indexOf(cFilaSimple) !== -1 && cFilaSimple.length > 3) || (cFilaSimple.indexOf(targetSimple) !== -1 && targetSimple.length > 3)) {
          lista.push({
            id: String(fila[0]),
            fechaIso: fIso,
            fechaLegible: String(fila[2] || ""),
            turno: String(fila[3] || ""),
            curso: cFila,
            estudiante: String(fila[5] || ""),
            horaSalidaLegible: String(fila[6] || ""),
            horaRetornoLegible: String(fila[7] || ""),
            duracionMinutos: Number(fila[8] || 0),
            destino: String(fila[9] || ""),
            motivo: String(fila[10] || ""),
            profesor: String(fila[11] || ""),
            estado: String(fila[12] || "Regresó")
          });
        }
      }
    }

    // 2. Si hoy cae dentro del rango seleccionado, añadir pases activos actualmente
    if (hoyIso >= targetInicio && hoyIso <= targetFin) {
      var props = PropertiesService.getScriptProperties();
      var activos = CBSC_Storage.leerArraySeguro(props, PROP_PASES_ACTIVOS, []);
      var ahora = new Date().getTime();
      activos.forEach(function(p) {
        var cPaseSimple = simplificarCurso_(p.curso);
        if (cPaseSimple === targetSimple || (targetSimple.indexOf(cPaseSimple) !== -1 && cPaseSimple.length > 3) || (cPaseSimple.indexOf(targetSimple) !== -1 && targetSimple.length > 3)) {
          var diffMs = ahora - new Date(p.horaSalida).getTime();
          lista.unshift({
            id: p.id,
            fechaIso: hoyIso,
            fechaLegible: new Date().toLocaleDateString("es-BO", { timeZone: "America/La_Paz" }),
            turno: p.turno || "",
            curso: p.curso,
            estudiante: p.estudiante,
            horaSalidaLegible: p.horaSalidaLegible,
            horaRetornoLegible: "En pasillo",
            duracionMinutos: Math.floor(diffMs / 60000),
            destino: p.destino,
            motivo: p.motivo,
            profesor: p.profesor,
            estado: "Activo en pasillo"
          });
        }
      });
    }

    var labelPeriodo = targetInicio === targetFin ? targetInicio : (targetInicio + ' al ' + targetFin);

    return {
      exito: true,
      curso: curso,
      fecha: labelPeriodo,
      fechaInicio: targetInicio,
      fechaFin: targetFin,
      totalPases: lista.length,
      pases: lista
    };
  } catch(e) {
    return { exito: false, error: e.toString(), pases: [] };
  }
}

/**
 * 👨‍🏫 HISTORIAL DE PASES POR DOCENTE
 * Permite a cualquier profesor consultar todos los pases que ha emitido.
 */
function obtenerHistorialPorProfesor(emailDocente) {
  try {
    var email = (emailDocente || "").toLowerCase().trim();
    if (!email) {
      try { email = (Session.getActiveUser().getEmail() || "").toLowerCase().trim(); } catch(e) {}
    }
    if (!email) email = "docente@tu-colegio.edu.bo";

    asegurarHojaHistorialPases_();
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName(NOMBRE_HOJA_HISTORIAL_PASES);

    var resultados = [];

    // 1. Pases cerrados en hoja
    if (sh && sh.getLastRow() > 1) {
      var data = sh.getDataRange().getValues();
      for (var i = 1; i < data.length; i++) {
        var fila = data[i];
        if (!fila[0]) continue;
        var profeFila = String(fila[11] || "").toLowerCase().trim();
        if (profeFila.indexOf(email) !== -1 || email.indexOf(profeFila) !== -1 || email === "todos") {
          resultados.push({
            id: String(fila[0]),
            fechaIso: String(fila[1] || ""),
            fechaLegible: String(fila[2] || ""),
            turno: String(fila[3] || ""),
            curso: String(fila[4] || ""),
            estudiante: String(fila[5] || ""),
            horaSalidaLegible: String(fila[6] || ""),
            horaRetornoLegible: String(fila[7] || ""),
            duracionMinutos: Number(fila[8] || 0),
            destino: String(fila[9] || ""),
            motivo: String(fila[10] || ""),
            profesor: String(fila[11] || ""),
            estado: String(fila[12] || "Regresó")
          });
        }
      }
    }

    // 2. Pases activos del profesor
    var props = PropertiesService.getScriptProperties();
    var activos = CBSC_Storage.leerArraySeguro(props, PROP_PASES_ACTIVOS, []);
    var ahora = new Date().getTime();
    activos.forEach(function(p) {
      var profeP = (p.profesor || "").toLowerCase().trim();
      if (profeP.indexOf(email) !== -1 || email.indexOf(profeP) !== -1 || email === "todos") {
        var diffMs = ahora - new Date(p.horaSalida).getTime();
        resultados.unshift({
          id: p.id,
          fechaIso: new Date(p.horaSalida).toLocaleDateString("en-CA", { timeZone: "America/La_Paz" }),
          fechaLegible: new Date(p.horaSalida).toLocaleDateString("es-BO", { timeZone: "America/La_Paz" }),
          turno: p.turno || "",
          curso: p.curso,
          estudiante: p.estudiante,
          horaSalidaLegible: p.horaSalidaLegible,
          horaRetornoLegible: "En pasillo",
          duracionMinutos: Math.floor(diffMs / 60000),
          destino: p.destino,
          motivo: p.motivo,
          profesor: p.profesor,
          estado: "Activo en pasillo"
        });
      }
    });

    resultados.sort(function(a, b) { return b.id.localeCompare(a.id); });

    return {
      exito: true,
      docente: email,
      totalEmitidos: resultados.length,
      pases: resultados
    };
  } catch(e) {
    return { exito: false, error: e.toString(), pases: [] };
  }
}

/**
 * 🌐 CONSULTA PÚBLICA / PADRES DE FAMILIA
 * Permite a los padres o al portal institucional consultar el historial de salidas del aula por estudiante.
 * Contabiliza cuántas veces ha salido el estudiante, los destinos y el tiempo transcurrido.
 */
function consultarPasesEstudiante(query) {
  try {
    if (!query || query.toString().trim().length < 2) {
      throw new Error("Ingrese al menos 2 caracteres para consultar el estudiante.");
    }
    var q = query.toString().toLowerCase().trim();

    asegurarHojaHistorialPases_();
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName(NOMBRE_HOJA_HISTORIAL_PASES);

    var historial = [];
    var nombreOficial = "";
    var cursoOficial = "";
    var totalMinutos = 0;

    // Buscar en hoja de historial
    if (sh && sh.getLastRow() > 1) {
      var data = sh.getDataRange().getValues();
      for (var i = 1; i < data.length; i++) {
        var fila = data[i];
        if (!fila[0]) continue;
        var est = String(fila[5] || "").toLowerCase().trim();
        if (est.indexOf(q) !== -1) {
          if (!nombreOficial) nombreOficial = String(fila[5] || "").trim();
          if (!cursoOficial) cursoOficial = String(fila[4] || "").trim();
          var dur = Number(fila[8] || 0);
          totalMinutos += dur;

          historial.push({
            id: String(fila[0]),
            fechaIso: String(fila[1] || ""),
            fechaLegible: String(fila[2] || ""),
            turno: String(fila[3] || ""),
            curso: String(fila[4] || ""),
            estudiante: String(fila[5] || ""),
            horaSalidaLegible: String(fila[6] || ""),
            horaRetornoLegible: String(fila[7] || ""),
            duracionMinutos: dur,
            destino: String(fila[9] || ""),
            motivo: String(fila[10] || ""),
            profesor: String(fila[11] || ""),
            estado: String(fila[12] || "Regresó")
          });
        }
      }
    }

    // Verificar si actualmente está fuera
    var props = PropertiesService.getScriptProperties();
    var activos = CBSC_Storage.leerArraySeguro(props, PROP_PASES_ACTIVOS, []);
    var paseActual = null;
    var ahora = new Date().getTime();

    activos.forEach(function(p) {
      if ((p.estudiante || "").toLowerCase().trim().indexOf(q) !== -1) {
        var diffMs = ahora - new Date(p.horaSalida).getTime();
        var mins = Math.floor(diffMs / 60000);
        paseActual = {
          id: p.id,
          estudiante: p.estudiante,
          curso: p.curso,
          destino: p.destino,
          horaSalida: p.horaSalidaLegible,
          minutosTranscurridos: mins,
          profesor: p.profesor
        };
        if (!nombreOficial) nombreOficial = p.estudiante;
        if (!cursoOficial) cursoOficial = p.curso;
      }
    });

    historial.sort(function(a, b) { return b.fechaIso.localeCompare(a.fechaIso); });

    var totalSalidas = historial.length + (paseActual ? 1 : 0);
    var promedio = totalSalidas > 0 ? Math.round(totalMinutos / (historial.length || 1)) : 0;

    return {
      exito: true,
      estudiante: nombreOficial || query,
      curso: cursoOficial || "No especificado",
      totalSalidas: totalSalidas,
      minutosTotalesFuera: totalMinutos,
      promedioMinutosPorSalida: promedio,
      estaFueraAhora: !!paseActual,
      paseActual: paseActual,
      historial: historial
    };
  } catch(e) {
    return { exito: false, error: e.toString(), historial: [] };
  }
}

/**
 * Obtiene la lista oficial completa y real de estudiantes para un curso específico en Pase de Pasillo.
 * Utiliza el motor transversal CBSC_ObtenerEstudiantesCursoCompleto_ garantizando:
 * - 100% de estudiantes reales desde la Hoja Oficial del Curso o Padrón Central.
 * - Registro preciso de pases de pasillo y control de aforo por aula.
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
    Logger.log("Error en obtenerEstudiantesCurso (Pase de Pasillo): " + e.message);
    return { exito: false, error: e.toString(), estudiantes: [], total: 0 };
  }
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

/**
 * ===================================================================
 * 🛡️ CBSC_Storage & 🔒 CBSC_Lock NATIVOS PARA PASES DE PASILLO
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
        throw new Error("El sistema de pasillo se encuentra ocupado procesando otra solicitud. Por favor reintente.");
      }
      return callback();
    } finally {
      if (tieneBloqueo) {
        try { lock.releaseLock(); } catch(eLock) {}
      }
    }
  }
};
