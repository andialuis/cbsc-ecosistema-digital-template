/**
 * ===================================================================
 * 🛡️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * ZONA HORARIA: America/La_Paz (UTC-4 - Hora Oficial de Bolivia)
 * CONTROL DE INGRESO Y VISITAS DE TERCEROS — PORTERÍA CBSC 2026
 * Archivo: CBSC_Porteria_Codigo.js
 * ===================================================================
 * Sistema digital de garita, recepción y seguridad escolar.
 * Optimizado para alta concurrencia y límites estrictos de Google Apps Script:
 * - LockService transaccional contra condiciones de carrera entre garitas.
 * - CBSC_Storage anti-desbordamiento (límite 9,216 bytes de ScriptProperties).
 */

// Identificador del Padrón Central de Estudiantes CBSC
var ID_PADRON_NUBE = CBSC_ResolverIDRecurso("PADRON_CENTRAL", "TU_GOOGLE_ID_AQUI");

// Claves de almacenamiento persistente en ScriptProperties
var PROP_VISITAS_ACTIVAS = "CBSC_VISITAS_ACTIVAS";
var PROP_HISTORIAL_VISITAS = "CBSC_HISTORIAL_VISITAS";

/**
 * Punto de entrada HTTP GET para el sistema de control de visitas de portería.
 */
function doGet(e) {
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
        "Control de Ingreso y Visitas — Portería",
        "Para acceder al sistema de portería y visitas, debes conectar tu cuenta institucional @tu-colegio.edu.bo.",
        emailSesion
      );
    }
  }

  var template = HtmlService.createTemplateFromFile("CBSC_Porteria_Index");
  template.paramPage = p.page || p.view || p.tab || '';
  template.paramMotivo = p.motivo || '';
  template.paramEstudiante = p.estudiante || p.alumno || p.q || '';
  template.paramCurso = p.curso || '';
  return template.evaluate()
    .setTitle("CBSC — Control de Ingreso y Visitas (Santa Cruz)")
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Obtiene las puertas de acceso autorizadas leyendo la Hoja Maestra central
 * con aceleración por CacheService (15 minutos).
 */
/**
 * Puertas de acceso oficiales y estandarizadas del Colegio Británico Santa Cruz 2026.
 */
var PUERTAS_OFICIALES_PORTERIA = [
  "Puerta principal (Los cusis - estacionamiento)",
  "Puerta Secundaria (C/cupesi)",
  "Puerta Nivel Inicial",
  "Puerta peatonal primaria (C/Bibosi)",
  "Puerta polideportivo/ Cancha"
];

/**
 * Obtiene los catálogos transversales de portería (puertas, motivos, departamentos, documentos)
 * leyendo la Hoja Maestra central con aceleración por CacheService (15 minutos).
 */
function obtenerCatalogosPorteria() {
  var defecto = {
    puertas: PUERTAS_OFICIALES_PORTERIA.slice(),
    motivos: [
      "Reunión con Dirección / Coordinación",
      "Entrevista con Gabinete Psicológico",
      "Retiro de Estudiante",
      "Visita / Requerimiento a Estudiante",
      "Atención / Retiro en Enfermería CBSC Care",
      "Trámite Administrativo / Secretaría",
      "Proveedor / Entrega de Material",
      "Admisiones y Recorrido del Campus",
      "Mantenimiento / Servicios Externos",
      "Otro Motivo"
    ],
    departamentos: [
      "Dirección General",
      "Coordinación Secundaria TM",
      "Coordinación Secundaria TT",
      "Coordinación Primaria TM",
      "Coordinación Inicial y Primaria TT",
      "Gabinete Psicológico",
      "Enfermería CBSC Care",
      "Secretaría Académica",
      "Administración y Contabilidad",
      "Admisiones",
      "Biblioteca Central"
    ],
    tiposDocumento: [
      "CI - Cédula de Identidad (Bolivia)",
      "PASAPORTE - Pasaporte Internacional",
      "DNI - Documento Extranjero",
      "CN - Certificado de Nacimiento"
    ]
  };

  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get("CBSC_CATALOGOS_PORTERIA_V3");
    if (cached) {
      var parsed = JSON.parse(cached);
      parsed.puertas = PUERTAS_OFICIALES_PORTERIA.slice();
      return parsed;
    }

    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (!sh) return defecto;

    var data = sh.getDataRange().getValues();
    var res = {
      puertas: PUERTAS_OFICIALES_PORTERIA.slice(),
      motivos: defecto.motivos,
      departamentos: defecto.departamentos,
      tiposDocumento: defecto.tiposDocumento
    };

    for (var i = 1; i < data.length; i++) {
      var k = data[i][0];
      var v = data[i][1];
      if (k === "puertasAcceso" && v) {
        // Enforce las 5 puertas oficiales autorizadas CBSC 2026
        res.puertas = PUERTAS_OFICIALES_PORTERIA.slice();
      }
      if (k === "motivosVisita" && v) {
        try {
          var m = JSON.parse(v);
          if (Array.isArray(m) && m.length > 0) {
            var tieneRetiro = m.some(function(x) { return String(x).toLowerCase().indexOf("retiro") !== -1 && String(x).toLowerCase().indexOf("enfermer") === -1; });
            if (!tieneRetiro) m.splice(2, 0, "Retiro de Estudiante");
            var tieneVisitaEst = m.some(function(x) { return String(x).toLowerCase().indexOf("visita") !== -1 && (String(x).toLowerCase().indexOf("estudiant") !== -1 || String(x).toLowerCase().indexOf("alumno") !== -1); });
            if (!tieneVisitaEst) m.splice(3, 0, "Visita / Requerimiento a Estudiante");
            var tieneMotivoEnf = m.some(function(x) { return String(x).toLowerCase().indexOf("enfermer") !== -1; });
            if (!tieneMotivoEnf) m.splice(4, 0, "Atención / Retiro en Enfermería CBSC Care");
            res.motivos = m;
          }
        } catch(e2) {}
      }
      if (k === "departamentosDestino" && v) {
        try {
          var d = JSON.parse(v);
          if (Array.isArray(d) && d.length > 0) {
            var tieneDepEnf = d.some(function(x) { return String(x).toLowerCase().indexOf("enfermer") !== -1; });
            if (!tieneDepEnf) d.push("Enfermería CBSC Care");
            res.departamentos = d;
          }
        } catch(e3) {}
      }
      if (k === "tiposDocumento" && v) {
        try {
          var t = JSON.parse(v);
          if (Array.isArray(t) && t.length > 0) res.tiposDocumento = t;
        } catch(e4) {}
      }
      if ((k === "appsConfig_porteria" || k === "appsConfig") && v) {
        try {
          var cfg = JSON.parse(v);
          var portCfg = cfg.porteria ? cfg.porteria : cfg;
          if (portCfg.tiempoMaximoEstadiaMinutos) res.tiempoMaximoEstadia = Number(portCfg.tiempoMaximoEstadiaMinutos);
          if (portCfg.puertaPredeterminada) res.puertaPredeterminada = portCfg.puertaPredeterminada;
        } catch(eP) {}
      }
    }
    // Asegurar que las puertas oficiales siempre prevalezcan
    res.puertas = PUERTAS_OFICIALES_PORTERIA.slice();
    try {
      cache.put("CBSC_CATALOGOS_PORTERIA_V3", JSON.stringify(res), 900);
      cache.remove("CBSC_CATALOGOS_PORTERIA_V2");
    } catch(eC) {}
    return res;
  } catch(e) {
    console.warn("Fallo al leer catálogo de portería: " + e.message);
    return defecto;
  }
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
 * Registra en tiempo real en _CONFIG_PARAMETROS (colaTransitoEnfermeria) que un visitante
 * o estudiante ingresado por Portería va en camino hacia Enfermería CBSC Care.
 */
function notificarTransitoEnfermeriaDesdePorteria_(visita) {
  try {
    if (!visita || !esDestinoEnfermeria_(visita.destino, visita.motivo)) return false;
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
      if (!item || item.id === visita.id || item.estado !== "EN_CAMINO") return false;
      if (item.fechaIso && item.fechaIso !== hoyIso) return false;
      var diffMin = Math.floor((ahoraMs - new Date(item.horaSalidaIso || ahora).getTime()) / 60000);
      return diffMin <= 120;
    });

    var cursoRef = visita.cursoReferencia || "";
    var turnoRef = visita.turnoReferencia || (cursoRef.indexOf("TT") !== -1 ? "Tarde (TT)" : "Mañana (TM)");
    var nivelRef = visita.nivelReferencia || (
      cursoRef.toLowerCase().indexOf("inicial") !== -1 ? "Nivel Inicial" :
      (cursoRef.toLowerCase().indexOf("primaria") !== -1 ? "Primaria" : "Secundaria")
    );

    var nuevaAlerta = {
      id: visita.id,
      origen: "PORTERIA",
      etiquetaOrigen: "Portería · " + (visita.puerta || "Garita Principal"),
      estudiante: visita.estudianteReferencia || "",
      curso: cursoRef,
      turno: turnoRef,
      nivel: nivelRef,
      visitante: visita.nombre || "",
      ciVisitante: visita.ci || "",
      puerta: visita.puerta || "Puerta Principal",
      gafete: visita.gafete || "",
      fotoUrl: visita.fotoUrl || "",
      destino: visita.destino || "Enfermería CBSC Care",
      motivo: visita.motivo || "Ingreso por Portería a Enfermería",
      responsable: visita.operador || "Garita CBSC",
      horaSalidaIso: visita.horaIngreso || ahora.toISOString(),
      horaSalidaLegible: visita.horaIngresoLegible || Utilities.formatDate(ahora, "America/La_Paz", "HH:mm"),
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
    console.warn("Aviso notificarTransitoEnfermeriaDesdePorteria_: " + e.message);
    return false;
  }
}

/**
 * Remueve uno o varios IDs de la cola activa de tránsito de Enfermería cuando el visitante registra su salida.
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
 * Obtiene las puertas de acceso autorizadas (mantiene compatibilidad).
 */
function obtenerPuertasAcceso() {
  return obtenerCatalogosPorteria().puertas;
}

/**
 * Carga las visitas que se encuentran actualmente dentro del campus escolar.
 * 
 * @param {string} emailSolicitado Correo institucional opcional.
 */
function obtenerEstadoVisitas(emailSolicitado) {
  try {
    var props = PropertiesService.getScriptProperties();
    var activas = CBSC_Storage.leerArraySeguro(props, PROP_VISITAS_ACTIVAS, []);
    var ahora = new Date().getTime();

    var catalogos = obtenerCatalogosPorteria();
    var tiempoMaxVisita = catalogos.tiempoMaximoEstadia || 60;

    activas.forEach(function(v) {
      var diffMs = ahora - new Date(v.horaIngreso).getTime();
      v.minutosEstadia = Math.floor(diffMs / 60000);
      v.alertaExceso = v.minutosEstadia > tiempoMaxVisita;
      v.vaAEnfermeria = esDestinoEnfermeria_(v.destino, v.motivo);
    });

    var emailOperador = "";
    if (emailSolicitado && typeof emailSolicitado === "string" && emailSolicitado.trim().length > 3) {
      emailOperador = emailSolicitado.trim();
    } else {
      try { emailOperador = Session.getActiveUser().getEmail() || ""; } catch(e) {}
    }
    if (!emailOperador) emailOperador = "porteria@tu-colegio.edu.bo";

    var hoyIso = Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM-dd");
    var hoyLegible = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy");

    return {
      exito: true,
      operador: emailOperador,
      visitasActivas: activas,
      historialSalidasHoy: obtenerHistorialSalidasHoy_(props),
      fechaHoy: hoyIso,
      fechaHoyLegible: hoyLegible,
      puertas: catalogos.puertas,
      motivos: catalogos.motivos,
      departamentos: catalogos.departamentos,
      tiposDocumento: catalogos.tiposDocumento,
      tiempoMaximoEstadia: tiempoMaxVisita,
      puertaPredeterminada: catalogos.puertaPredeterminada || "",
      sede: "Santa Cruz de la Sierra, Bolivia"
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Registra el ingreso de una visita externa con protección atómica y captura fotográfica de respaldo en Drive.
 */
function registrarIngreso(datos) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!datos || !datos.nombre || !datos.ci) {
        throw new Error("El nombre completo y el número de CI son obligatorios para el ingreso.");
      }

      var props = PropertiesService.getScriptProperties();
      var activas = CBSC_Storage.leerArraySeguro(props, PROP_VISITAS_ACTIVAS, []);
      var ahora = new Date();

      var operador = "Garita CBSC";
      try { operador = Session.getActiveUser().getEmail() || operador; } catch(e) {}
      if (operador && operador !== "Garita CBSC" && typeof CBSC_VerificarPermiso === 'function') {
        if (!CBSC_VerificarPermiso(operador, CBSC_ROLES.ADMINISTRATIVO)) {
          throw new Error("Acceso denegado: Se requieren credenciales de Portería o Administración para emitir pases.");
        }
      }

      // Validación de Idempotencia: prevenir pases duplicados activos en los últimos 20 minutos
      var ciLimpio = datos.ci.trim();
      var yaActiva = activas.find(function(v) {
        if (v.ci !== ciLimpio) return false;
        var tIngreso = v.horaIngresoISO ? new Date(v.horaIngresoISO).getTime() : 0;
        return (ahora.getTime() - tIngreso < 1200000); // 20 min
      });
      if (yaActiva) {
        throw new Error("El visitante con CI " + ciLimpio + " ya cuenta con un pase activo emitido a las " + (yaActiva.horaIngreso || "") + ". Registra su salida antes de emitir un nuevo pase.");
      }

      // Procesar fotografía de respaldo del visitante en Google Drive si fue capturada
      var fotoUrl = "";
      var fotoFileId = "";
      if (datos.fotoBase64) {
        var resFoto = guardarFotoVisitanteDrive(datos.fotoBase64, datos.nombre, datos.ci);
        if (resFoto && resFoto.exito) {
          fotoUrl = resFoto.url;
          fotoFileId = resFoto.fileId;
        }
      } else if (datos.fotoUrl) {
        fotoUrl = datos.fotoUrl;
      }

      var motivoNorm = datos.motivo || "Reunión institucional";
      var mNorm = motivoNorm.toLowerCase();
      var esRetiroOVisita = mNorm.indexOf("retiro") !== -1 ||
                            mNorm.indexOf("visita a estudiante") !== -1 ||
                            mNorm.indexOf("visita al estudiante") !== -1 ||
                            mNorm.indexOf("requerimiento a estudiante") !== -1 ||
                            (mNorm.indexOf("visita") !== -1 && (mNorm.indexOf("estudiant") !== -1 || mNorm.indexOf("alumno") !== -1));

      if (esRetiroOVisita && (!datos.estudianteReferencia || !datos.estudianteReferencia.trim())) {
        throw new Error("Para motivos de retiro o visita a un estudiante, es estrictamente obligatorio registrar el nombre y curso del alumno.");
      }

      var destinoNorm = datos.destino || (esDestinoEnfermeria_(motivoNorm, "") ? "Enfermería CBSC Care" : "Dirección / Secretaría");
      var vaAEnfermeria = esDestinoEnfermeria_(destinoNorm, motivoNorm);

      var nueva = {
        id: "visita_" + ahora.getTime() + "_" + Math.floor(Math.random() * 1000),
        nombre: datos.nombre.trim(),
        ci: datos.ci.trim(),
        motivo: motivoNorm,
        destino: destinoNorm,
        puerta: datos.puerta || "Puerta principal (Los cusis - estacionamiento)",
        estudianteReferencia: datos.estudianteReferencia ? datos.estudianteReferencia.trim() : "",
        cursoReferencia: datos.cursoReferencia ? datos.cursoReferencia.trim() : "",
        nivelReferencia: datos.nivelReferencia ? datos.nivelReferencia.trim() : "",
        turnoReferencia: datos.turnoReferencia ? datos.turnoReferencia.trim() : "",
        autorizacionDireccion: Boolean(datos.autorizacionDireccion),
        gafete: datos.gafete || "G-" + Math.floor(Math.random() * 50 + 1),
        placa: datos.placa ? datos.placa.trim().toUpperCase() : "Peatonal",
        operador: operador,
        fotoUrl: fotoUrl,
        fotoFileId: fotoFileId,
        horaIngreso: ahora.toISOString(),
        horaIngresoLegible: ahora.toLocaleTimeString("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit" }),
        vaAEnfermeria: vaAEnfermeria,
        sede: "Santa Cruz de la Sierra"
      };

      activas.unshift(nueva);
      // Persistencia segura garantizando peso < 7.8 KB (evita Argument too large)
      CBSC_Storage.guardarArraySeguro(props, PROP_VISITAS_ACTIVAS, activas);

      // Si el visitante o padre se dirige a Enfermería CBSC Care, enviar alerta en vivo a Enfermería
      var alertaEnfermeriaEnviada = false;
      if (vaAEnfermeria) {
        alertaEnfermeriaEnviada = notificarTransitoEnfermeriaDesdePorteria_(nueva);
      }

      return {
        exito: true,
        mensaje: "Ingreso autorizado y registrado para " + datos.nombre + (fotoUrl ? " (Foto respaldada en Google Drive)" : "") + (alertaEnfermeriaEnviada ? " · 🩺 Alerta enviada a Enfermería" : ""),
        alertaEnfermeriaEnviada: alertaEnfermeriaEnviada,
        visitasActivas: activas,
        fotoUrl: fotoUrl
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

var NOMBRE_HOJA_HISTORIAL_VISITAS = "_HISTORIAL_VISITAS_PORTERIA";

/**
 * Asegura la existencia de la hoja maestra de historial de visitas en Google Sheets.
 */
function asegurarHojaHistorialPorteria_() {
  try {
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName(NOMBRE_HOJA_HISTORIAL_VISITAS);
    if (!sh) {
      sh = ss.insertSheet(NOMBRE_HOJA_HISTORIAL_VISITAS);
      var cabeceras = [
        "ID_VISITA", "FECHA_ISO", "FECHA_LEGIBLE", "HORA_INGRESO", "HORA_SALIDA", "DURACION_MIN",
        "VISITANTE", "CI", "MOTIVO", "DESTINO", "PUERTA",
        "ESTUDIANTE_REFERENCIA", "CURSO_REFERENCIA", "GAFETE", "PLACA", "OPERADOR", "FOTO_URL", "ESTADO"
      ];
      sh.appendRow(cabeceras);
      sh.getRange(1, 1, 1, cabeceras.length)
        .setBackground("#0A2540")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");
      sh.setFrozenRows(1);
    }
    return sh;
  } catch(e) {
    console.warn("No se pudo acceder a la hoja de historial de visitas: " + e.message);
    return null;
  }
}

/**
 * Obtiene el historial de salidas registradas hoy desde ScriptProperties y Google Sheets.
 */
function obtenerHistorialSalidasHoy_(props) {
  var p = props || PropertiesService.getScriptProperties();
  var histProps = CBSC_Storage.leerArraySeguro(p, PROP_HISTORIAL_VISITAS, []);
  var hoyIso = Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM-dd");
  var hoyLegible = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy");

  var listaHoy = [];
  histProps.forEach(function(item) {
    var f = item.fecha || (item.horaSalida ? Utilities.formatDate(new Date(item.horaSalida), "America/La_Paz", "yyyy-MM-dd") : hoyIso);
    if (f === hoyIso) {
      item.fecha = hoyIso;
      item.fechaLegible = item.fechaLegible || hoyLegible;
      listaHoy.push(item);
    }
  });

  return listaHoy;
}

/**
 * Registra la salida física del visitante con atomicidad, archivo en Google Sheets e historial rotativo.
 */
function registrarSalida(visitaId) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var props = PropertiesService.getScriptProperties();
      var activas = CBSC_Storage.leerArraySeguro(props, PROP_VISITAS_ACTIVAS, []);

      var idx = activas.findIndex(function(v) { return v.id === visitaId; });
      if (idx === -1) throw new Error("Visita no encontrada o ya cerrada previamente.");

      var cerrada = activas.splice(idx, 1)[0];
      var ahora = new Date();
      var hoyIso = Utilities.formatDate(ahora, "America/La_Paz", "yyyy-MM-dd");
      var hoyLegible = Utilities.formatDate(ahora, "America/La_Paz", "dd/MM/yyyy");

      cerrada.horaSalida = ahora.toISOString();
      cerrada.horaSalidaLegible = ahora.toLocaleTimeString("es-BO", { timeZone: "America/La_Paz", hour: "2-digit", minute: "2-digit" });
      cerrada.fecha = hoyIso;
      cerrada.fechaLegible = hoyLegible;

      var diffMs = ahora.getTime() - new Date(cerrada.horaIngreso).getTime();
      cerrada.duracionMinutos = Math.max(1, Math.round(diffMs / 60000));

      // Guardar visitas activas actualizadas
      CBSC_Storage.guardarArraySeguro(props, PROP_VISITAS_ACTIVAS, activas);

      // Si iba a Enfermería, limpiar la alerta en vivo de la cola de tránsito
      if (esDestinoEnfermeria_(cerrada.destino, cerrada.motivo) || cerrada.vaAEnfermeria) {
        limpiarTransitoEnfermeriaPorId_([cerrada.id]);
      }

      // Archivar en historial rotativo seguro (anti-desbordamiento)
      var historial = CBSC_Storage.leerArraySeguro(props, PROP_HISTORIAL_VISITAS, []);
      historial.unshift(cerrada);
      CBSC_Storage.guardarArraySeguro(props, PROP_HISTORIAL_VISITAS, historial);

      // Guardar permanentemente en Google Sheets (_HISTORIAL_VISITAS_PORTERIA)
      try {
        var sh = asegurarHojaHistorialPorteria_();
        if (sh) {
          sh.appendRow(CBSC_SanitizarFilaParaSheets([
            cerrada.id,
            hoyIso,
            hoyLegible,
            cerrada.horaIngresoLegible,
            cerrada.horaSalidaLegible,
            cerrada.duracionMinutos,
            cerrada.nombre,
            cerrada.ci,
            cerrada.motivo,
            cerrada.destino,
            cerrada.puerta,
            cerrada.estudianteReferencia || "No aplica",
            cerrada.cursoReferencia || "",
            cerrada.gafete,
            cerrada.placa,
            cerrada.operador,
            cerrada.fotoUrl || "Sin foto",
            cerrada.autorizacionDireccion ? "SALIDA_COMPLETADA (Aut. Dirección)" : "SALIDA_COMPLETADA"
          ]));
        }
      } catch(eSheet) {
        console.warn("Fallo al escribir en hoja de historial: " + eSheet.message);
      }

      return {
        exito: true,
        mensaje: "Salida registrada para " + cerrada.nombre + " (Estadía: " + cerrada.duracionMinutos + " min)",
        visitasActivas: activas,
        historial: obtenerHistorialSalidasHoy_(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Consulta el historial de visitas/salidas filtrado por fecha específica (YYYY-MM-DD) o 'TODAS'.
 */
function obtenerHistorialVisitas(filtroFecha) {
  try {
    var ahora = new Date();
    var hoyIso = Utilities.formatDate(ahora, "America/La_Paz", "yyyy-MM-dd");
    var hoyLegible = Utilities.formatDate(ahora, "America/La_Paz", "dd/MM/yyyy");
    var fechaFiltro = (filtroFecha || "").trim();
    if (!fechaFiltro) fechaFiltro = hoyIso;

    var registros = [];

    // 1. Leer de la Hoja Maestra de Google Sheets si existe
    try {
      var sh = asegurarHojaHistorialPorteria_();
      if (sh) {
        var data = sh.getDataRange().getValues();
        if (data.length > 1) {
          for (var i = data.length - 1; i >= 1; i--) {
            var row = data[i];
            var fIso = String(row[1] || "").trim();
            var fLeg = String(row[2] || "").trim();

            if (row[1] instanceof Date) {
              fIso = Utilities.formatDate(row[1], "America/La_Paz", "yyyy-MM-dd");
            }

            var coincide = false;
            if (fechaFiltro === "TODAS") {
              coincide = true;
            } else if (fIso === fechaFiltro || fLeg === fechaFiltro) {
              coincide = true;
            } else {
              var partes = fechaFiltro.split("-");
              if (partes.length === 3) {
                var ddmmyyyy = partes[2] + "/" + partes[1] + "/" + partes[0];
                if (fLeg === ddmmyyyy || fIso === ddmmyyyy) coincide = true;
              }
            }

            if (coincide) {
              registros.push({
                id: String(row[0] || ""),
                fecha: fIso,
                fechaLegible: fLeg || fIso,
                horaIngresoLegible: String(row[3] || ""),
                horaSalidaLegible: String(row[4] || ""),
                duracionMinutos: Number(row[5] || 0),
                nombre: String(row[6] || ""),
                ci: String(row[7] || ""),
                motivo: String(row[8] || ""),
                destino: String(row[9] || ""),
                puerta: String(row[10] || ""),
                estudianteReferencia: String(row[11] || ""),
                cursoReferencia: String(row[12] || ""),
                gafete: String(row[13] || ""),
                placa: String(row[14] || ""),
                operador: String(row[15] || ""),
                fotoUrl: String(row[16] || ""),
                estado: String(row[17] || "SALIDA_COMPLETADA"),
                autorizacionDireccion: String(row[17] || "").indexOf("Aut. Dirección") !== -1
              });
              if (registros.length >= 150) break;
            }
          }
        }
      }
    } catch(eSheet) {
      console.warn("Fallo lectura hoja historial: " + eSheet.message);
    }

    // 2. Complementar con historial reciente de ScriptProperties si faltasen registros
    try {
      var props = PropertiesService.getScriptProperties();
      var histProps = CBSC_Storage.leerArraySeguro(props, PROP_HISTORIAL_VISITAS, []);
      histProps.forEach(function(item) {
        var yaExiste = registros.some(function(r) { return r.id === item.id; });
        if (!yaExiste) {
          var itemFecha = item.fecha || (item.horaSalida ? Utilities.formatDate(new Date(item.horaSalida), "America/La_Paz", "yyyy-MM-dd") : hoyIso);
          var coincide = false;
          if (fechaFiltro === "TODAS") {
            coincide = true;
          } else if (itemFecha === fechaFiltro) {
            coincide = true;
          }
          if (coincide) {
            registros.unshift({
              id: item.id,
              fecha: itemFecha,
              fechaLegible: item.fechaLegible || itemFecha,
              horaIngresoLegible: item.horaIngresoLegible,
              horaSalidaLegible: item.horaSalidaLegible,
              duracionMinutos: item.duracionMinutos || 0,
              nombre: item.nombre,
              ci: item.ci,
              motivo: item.motivo,
              destino: item.destino,
              puerta: item.puerta,
              estudianteReferencia: item.estudianteReferencia || "",
              cursoReferencia: item.cursoReferencia || "",
              gafete: item.gafete,
              placa: item.placa,
              operador: item.operador,
              fotoUrl: item.fotoUrl || "",
              estado: item.autorizacionDireccion ? "SALIDA_COMPLETADA (Aut. Dirección)" : (item.estado || "SALIDA_COMPLETADA"),
              autorizacionDireccion: Boolean(item.autorizacionDireccion)
            });
          }
        }
      });
    } catch(eProps) {}

    return {
      exito: true,
      fechaConsultada: fechaFiltro,
      historial: registros
    };
  } catch(e) {
    return { exito: false, error: e.toString(), historial: [] };
  }
}

/**
 * Obtiene la lista de estudiantes para un curso dado, leyendo el Padrón Central con caché y fallback.
 */
function obtenerEstudiantesCurso(curso) {
  try {
    if (!curso) return { exito: true, estudiantes: [] };
    var lista = CBSC_ObtenerEstudiantesCursoCompleto_(curso);
    return {
      exito: true,
      estudiantes: lista,
      total: lista.length
    };
  } catch (e) {
    Logger.log("Error en obtenerEstudiantesCurso (Portería): " + e.message);
    return { exito: false, error: e.toString(), estudiantes: [] };
  }
}

function simplificarCursoPorteria_(c) {
  if (!c) return "";
  return c.toString().toUpperCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Z0-9]/g, "");
}

function coincideCursoPorteria_(target, targetSimple, curEst, parEst, turEst, completo) {
  var sCur = simplificarCursoPorteria_(curEst);
  var sPar = simplificarCursoPorteria_(parEst);
  var sTur = simplificarCursoPorteria_(turEst);
  var sComp = simplificarCursoPorteria_(completo);

  if (sComp === targetSimple) return true;
  if (targetSimple.indexOf(sCur) !== -1 && (!sPar || targetSimple.indexOf(sPar) !== -1)) return true;
  return false;
}

function generarNominaEjemploPorteria_(curso) {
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
 * 🛡️ CBSC_Storage & 🔒 CBSC_Lock NATIVOS PARA PORTERÍA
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
        throw new Error("El sistema de garita se encuentra ocupado procesando otra solicitud. Por favor reintente.");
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
 * 🤖 ESCANEO MULTIMODELO DE CÉDULA DE IDENTIDAD DE BOLIVIA (SEGIP)
 * ===================================================================
 * Arquitectura Híbrida de 3 Motores Reales (Cero Datos Simulados):
 * 1. Google Drive Cloud Vision OCR nativo (vía OAuth del proyecto, sin requerir API Key externa).
 * 2. Gemini Vision Multimodal (gemini-2.5-flash / gemini-2.0-flash / gemini-1.5-flash + autodescubrimiento).
 * 3. Parser Determinístico Multimodelo SEGIP Bolivia + Lector QR / MRZ / Fusión Anverso-Reverso:
 *    - MODELO 1 (Nuevo Bicentenario 2023+ Policarbonato con MRZ y QR):
 *      Anverso con NOMBRES:, APELLIDOS:, N° 1234567; Reverso con QR, LUGAR DE NACIMIENTO y zona MRZ (IDBOL...).
 *    - MODELO 2 (Clásico con Código de Barras Lineal 1D):
 *      Anverso con "No 9924387 de LA PAZ" y código de barras; Reverso con "CERTIFICA... pertenece",
 *      CI rojo a la izquierda, talón a la derecha, "A: MAX MARCOS CASTRO RAMOS", "Nacido el...", "En LA PAZ...".
 *    - MODELO 3 (Intermedio 2019-2023 con Código QR en el Anverso):
 *      Anverso con "No. 7020272", QR debajo del número, "Emitida el / Expira el"; Reverso con "A: KAREN RODRIGUEZ CARDOZO".
 *    - MODELO 4 (Cédula de Extranjero CIE / Pasaporte / DNI Mercosur).
 */

/**
 * Extrae el texto literal de una imagen utilizando el motor Google Cloud Vision OCR
 * integrado en Google Drive REST API (convirtiendo temporalmente a Google Doc con ocr=true).
 */
function extraerTextoConGoogleDriveOCR_(cleanBase64, mimeType) {
  var token = "";
  try {
    token = ScriptApp.getOAuthToken();
  } catch (eTok) {
    console.warn("No se pudo obtener OAuthToken para Drive OCR: " + eTok.message);
    return "";
  }
  if (!token) return "";

  var docId = "";
  var imgId = "";
  var mime = mimeType || "image/jpeg";
  var bytesImagen = [];
  try {
    bytesImagen = Utilities.base64Decode(cleanBase64);
  } catch (eB64) {
    return "";
  }

  try {
    // Intento 1: Subida directa Multipart a Drive v3 con conversión OCR en 1 paso
    var boundary = "cbsc_segip_ocr_" + new Date().getTime();
    var metaObj = {
      name: "TEMP_CBSC_CI_OCR_" + new Date().getTime(),
      mimeType: "application/vnd.google-apps.document"
    };
    var preambulo = "--" + boundary + "\r\n" +
      "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
      JSON.stringify(metaObj) + "\r\n" +
      "--" + boundary + "\r\n" +
      "Content-Type: " + mime + "\r\n\r\n";
    var cierre = "\r\n--" + boundary + "--";

    var payloadBytes = Utilities.newBlob(preambulo).getBytes()
      .concat(bytesImagen)
      .concat(Utilities.newBlob(cierre).getBytes());

    var urlUpload = "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&ocrLanguage=es";
    var resUpload = UrlFetchApp.fetch(urlUpload, {
      method: "post",
      contentType: "multipart/related; boundary=" + boundary,
      headers: { Authorization: "Bearer " + token },
      payload: payloadBytes,
      muteHttpExceptions: true
    });

    if (resUpload.getResponseCode() === 200) {
      var jsonDoc = JSON.parse(resUpload.getContentText());
      docId = jsonDoc.id || "";
    } else {
      // Intento 2: Subida simple media + copia con conversión OCR
      var resMedia = UrlFetchApp.fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=media", {
        method: "post",
        contentType: mime,
        headers: { Authorization: "Bearer " + token },
        payload: bytesImagen,
        muteHttpExceptions: true
      });
      if (resMedia.getResponseCode() === 200) {
        var jsonMedia = JSON.parse(resMedia.getContentText());
        imgId = jsonMedia.id || "";
        if (imgId) {
          var resCopy = UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(imgId) + "/copy?ocrLanguage=es", {
            method: "post",
            contentType: "application/json",
            headers: { Authorization: "Bearer " + token },
            payload: JSON.stringify({
              name: "TEMP_CBSC_CI_DOC_" + new Date().getTime(),
              mimeType: "application/vnd.google-apps.document"
            }),
            muteHttpExceptions: true
          });
          if (resCopy.getResponseCode() === 200) {
            var jsonCopy = JSON.parse(resCopy.getContentText());
            docId = jsonCopy.id || "";
          }
        }
      }
    }

    if (!docId) return "";

    // Exportar el texto plano extraído por el OCR de Google Drive
    var urlExport = "https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(docId) + "/export?mimeType=text/plain";
    var resExport = UrlFetchApp.fetch(urlExport, {
      method: "get",
      headers: { Authorization: "Bearer " + token },
      muteHttpExceptions: true
    });

    if (resExport.getResponseCode() === 200) {
      return String(resExport.getContentText("UTF-8") || "").replace(/^\uFEFF/, "").trim();
    }
    return "";
  } catch (eOcr) {
    console.warn("Aviso en extraerTextoConGoogleDriveOCR_: " + eOcr.message);
    return "";
  } finally {
    // Limpieza inmediata de archivos temporales en Drive
    if (docId) {
      try {
        UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(docId), {
          method: "delete",
          headers: { Authorization: "Bearer " + token },
          muteHttpExceptions: true
        });
      } catch (eDel1) {}
    }
    if (imgId) {
      try {
        UrlFetchApp.fetch("https://www.googleapis.com/drive/v3/files/" + encodeURIComponent(imgId), {
          method: "delete",
          headers: { Authorization: "Bearer " + token },
          muteHttpExceptions: true
        });
      } catch (eDel2) {}
    }
  }
}

/**
 * Convierte un nombre de departamento o ciudad boliviana en su sigla oficial de expedición C.I.
 */
function mapearSiglaDepartamentoBolivia_(texto) {
  if (!texto) return "";
  var t = String(texto).toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  if (/\b(SANTA\s*CRUZ|STA\.?\s*CRUZ|ANDRES\s*IBANEZ|SCZ)\b/.test(t) || t === "SC") return "SC";
  if (/\b(LA\s*PAZ|MURILLO|EL\s*ALTO|NUESTRA\s*SENORA\s*DE\s*LA\s*PAZ|LPZ)\b/.test(t) || t === "LP") return "LP";
  if (/\b(COCHABAMBA|CBBA|CERCADO\s*CBBA|QUILLACOLLO|SACABA|CBB)\b/.test(t) || t === "CB") return "CB";
  if (/\b(ORURO|ORU)\b/.test(t) || t === "OR") return "OR";
  if (/\b(POTOSI|TOMAS\s*FRIAS|VILLAZON|UYUNI|PTS)\b/.test(t) || t === "PT") return "PT";
  if (/\b(TARIJA|YACUIBA|BERMEJO|TJA)\b/.test(t) || t === "TJ") return "TJ";
  if (/\b(CHUQUISACA|SUCRE|OROPEZA|CHQ)\b/.test(t) || t === "CH") return "CH";
  if (/\b(BENI|TRINIDAD|RIBERALTA|GUAYARAMERIN|BNI)\b/.test(t) || t === "BE") return "BE";
  if (/\b(PANDO|COBIJA|PND)\b/.test(t) || t === "PA") return "PA";
  return "";
}

/**
 * Verifica si una cadena de texto corresponde a encabezados institucionales, etiquetas del carnet
 * o nombres de Directores Ejecutivos/Departamentales del SEGIP (que NO son el titular del carnet).
 */
function esTextoInstitucionalODirectorSegip_(linea) {
  if (!linea) return true;
  var u = String(linea).toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
  if (u.length < 3) return true;

  var patronesExcluidos = [
    /ESTADO\s*PLURINACIONAL/,
    /REPUBLICA\s*DE\s*BOLIVIA/,
    /SERVICIO\s*GENERAL/,
    /IDENTIFICACION\s*PERSONAL/,
    /CEDULA\s*DE\s*IDENTIDAD/,
    /CERTIFICA\s*[:\.]?\s*QUE/,
    /FIRMA\s*DEL\s*(TITULAR|INTERESADO)/,
    /IMPRESION\s*PERTENECE/,
    /FOTOGRAFIA\s*E\s*IMPRESION/,
    /DOCUMENTOS\s*REGISTRADOS/,
    /DIRECTOR(A)?\s*(GENERAL|DEPARTAMENTAL|EJECUTIV)/,
    /EJECUTIV[OA]\s*(A\.?I\.?)?\s*[-·]?\s*SEGIP/,
    /PATRICIA\s*PAMELA\s*HERMOSA/,
    /HERMOSA\s*GUTIERREZ/,
    /FEDERICO\s*ALEJANDRO\s*ORTEGA/,
    /ORTEGA\s*ZEBALLOS/,
    /MARCO\s*ANTONIO\s*CUBA/,
    /ALPACINO\s*MOJICA/,
    /ANTONIO\s*COSTAS/,
    /LUGAR\s*DE\s*NACIMIENTO/,
    /FECHA\s*DE\s*(NACIMIENTO|EMISION|EXPIRACION)/,
    /ESTADO\s*CIVIL/,
    /GRUPO\s*SANGUINEO/,
    /PROFESION\s*(\/\s*OCUPACION)?/,
    /DOMICILIO/,
    /VALIDA\s*HASTA/,
    /EMITIDA\s*EL/,
    /EXPIRA\s*EL/,
    /NACIDO\s*EL/,
    /CAMSCANNER/,
    /ESCANEADO\s*CON/,
    /^SERIE\b/,
    /^SECCION\b/,
    /^NOMBRES?\s*[:\.]?$/,
    /^APELLIDOS?\s*[:\.]?$/
  ];

  for (var i = 0; i < patronesExcluidos.length; i++) {
    if (patronesExcluidos[i].test(u)) return true;
  }
  return false;
}

/**
 * Limpia un nombre extraído quitando basura lateral de OCR ("DOCUMENTOS REGISTRADOS", "CN", "LM", "A:", números, etc.)
 */
function limpiarNombreExtraidoSegip_(raw) {
  if (!raw) return "";
  var s = String(raw).toUpperCase()
    .replace(/\bDOCUMENTOS\s+REGISTRADOS\b/gi, " ")
    .replace(/\bESTADO\s+PLURINACIONAL(\s+DE\s+BOLIVIA)?\b/gi, " ")
    .replace(/\bCEDULA\s+DE\s+IDENTIDAD\b/gi, " ")
    .replace(/\bSERVICIO\s+GENERAL(\s+DE\s+IDENTIFICACION\s+PERSONAL)?\b/gi, " ")
    .replace(/\bFIRMA\s+DEL\s+(TITULAR|INTERESADO)\b/gi, " ")
    .replace(/^\s*A\s*[:\.\-;]\s*/i, "")
    .replace(/\b(NOMBRES?|APELLIDOS?)\s*[:\.]?\s*/gi, "")
    .replace(/\b(CN|LM|BIO)\b/g, " ")
    .replace(/[0-9@#$%^&*()_+=\[\]{};:"\\|<>\/?~`]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  // Quitar guiones o puntos sueltos en los extremos
  s = s.replace(/^[\-\.\s]+|[\-\.\s]+$/g, "").trim();
  if (esTextoInstitucionalODirectorSegip_(s)) return "";
  return s;
}

/**
 * Parser Determinístico Multimodelo para Cédulas de Identidad de Bolivia (SEGIP).
 * Reconoce los 3 modelos oficiales mostrados por el usuario + QR + MRZ.
 */
function parsearTextoCarnetBolivia_(textoCrudo, textoQr) {
  var texto = String(textoCrudo || "") + (textoQr ? "\n" + String(textoQr) : "");
  var textoSinAcentos = texto.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  var lineasRaw = texto.split(/\r?\n/);
  var lineas = [];
  for (var i = 0; i < lineasRaw.length; i++) {
    var l = lineasRaw[i].replace(/\s+/g, " ").trim();
    if (l) lineas.push(l);
  }

  var resultado = {
    nombres: "",
    apellidos: "",
    nombreCompleto: "",
    numeroCarnet: "",
    complemento: "",
    expedido: "",
    carnetCompleto: "",
    fechaNacimiento: "",
    fechaEmision: "",
    fechaExpiracion: "",
    estadoCivil: "",
    profesion: "",
    grupoSanguineo: "",
    formato: "",
    etiquetaFormato: "",
    caraDetectada: "",
    requiereReversoParaNombre: false,
    requiereAnversoParaCI: false,
    nacionalidad: "BOLIVIANA",
    confianza: "MEDIA"
  };

  // =========================================================================
  // 1. IDENTIFICAR Y EXCLUIR NÚMEROS QUE NO SON EL C.I. (TALÓN, SERIE, SECCIÓN, BARCODE, CONTROL)
  // =========================================================================
  var numerosExcluidos = {};
  function excluirNumero(numStr) {
    if (!numStr) return;
    var limpio = String(numStr).replace(/\D/g, "");
    if (!limpio) return;
    numerosExcluidos[limpio] = true;
    var sinCeros = limpio.replace(/^0+/, "");
    if (sinCeros) numerosExcluidos[sinCeros] = true;
  }

  // 1.1. Serie y Sección (ej. "serie 44333", "sección 42222", "SERIE: 21333 SECCIÓN: 11222")
  var regexSerieSeccion = /\b(?:SERIE|SECCI[OÓ]N)\s*[:\.]?\s*(\d{4,6})\b/gi;
  var mSS;
  while ((mSS = regexSerieSeccion.exec(textoSinAcentos)) !== null) {
    excluirNumero(mSS[1]);
  }
  for (var idxL = 0; idxL < lineas.length - 1; idxL++) {
    var lUp = lineas[idxL].toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (/^(SERIE|SECCION)\s*[:\.]?$/.test(lUp)) {
      var mNextNum = lineas[idxL + 1].match(/^(\d{4,6})\b/);
      if (mNextNum) excluirNumero(mNextNum[1]);
    }
  }

  // 1.2. Número vertical rojo de talón/imprenta en modelos clásico e intermedio:
  //      Ej: "0899703 2E-84" (el talón en el reverso es "899703") o "2664732 08-L3" (talón "2664732")
  var regexTalonVertical = /\b0?(\d{5,8})\s+[0-9A-Z]{2}\s*-\s*[0-9A-Z]{2}\b/gi;
  var mTal;
  while ((mTal = regexTalonVertical.exec(textoSinAcentos)) !== null) {
    excluirNumero(mTal[1]);
  }

  // 1.3. Serial vertical en modelo nuevo: Ej. "0000001-LA"
  var regexSerialNuevo = /\b(0{2,}\d{1,6})\s*-\s*[A-Z]{2}\b/gi;
  var mSerN;
  while ((mSerN = regexSerialNuevo.exec(textoSinAcentos)) !== null) {
    excluirNumero(mSerN[1]);
  }

  // 1.4. Código alfanumérico bajo código de barras 1D (Modelo 2): Ej. "Jk4qdAsl-1507118"
  var regexBarcode1D = /\b[A-Za-z0-9]{6,12}-(\d{5,8})\b/g;
  var mBar;
  while ((mBar = regexBarcode1D.exec(texto)) !== null) {
    excluirNumero(mBar[1]);
  }

  // 1.5. Número de control inferior izquierdo en el reverso: Ej. "0 033 594 55-94" o "0 719 955 08-L3"
  var regexControlInf = /\b\d\s+(\d{3})\s+(\d{3})\s+[0-9A-Z]{2}\s*-\s*[0-9A-Z]{2}\b/gi;
  var mCtrl;
  while ((mCtrl = regexControlInf.exec(textoSinAcentos)) !== null) {
    excluirNumero(mCtrl[1] + mCtrl[2]);
  }

  // =========================================================================
  // 2. DETECTAR ZONA MRZ (MODELO 1 NUEVO BICENTENARIO REVERSO: 3 LÍNEAS ICAO TD1)
  // =========================================================================
  var tieneMRZ = false;
  var ciDesdeMRZ = "";
  var nombresDesdeMRZ = "";
  var apellidosDesdeMRZ = "";

  for (var mIdx = 0; mIdx < lineas.length; mIdx++) {
    var linMrz = lineas[mIdx].toUpperCase().replace(/\s+/g, "");
    // Línea 1 MRZ: IDBOL8942507<<9<<<<<<<<<<<<<<<
    var matchMrz1 = linMrz.match(/I[D0O]B[O0]L([0-9O]{5,9})([<‹«]+([0-9A-Z]{1,2}))?/);
    if (matchMrz1) {
      tieneMRZ = true;
      ciDesdeMRZ = matchMrz1[1].replace(/O/g, "0");
      // En ICAO 9303, si después de << hay 1 dígito + 1 letra (ej. 1A), es complemento; si es 1 solo dígito (ej. <<9<<<), es dígito verificador ICAO
      if (matchMrz1[3] && /^[0-9][A-Z]$/.test(matchMrz1[3])) {
        ciDesdeMRZ += "-" + matchMrz1[3];
      }
    }
    // Línea 3 MRZ: RODRIGUEZ<GONZALEZ<<MARIA<<<<R
    if ((linMrz.indexOf("<<") !== -1 || linMrz.indexOf("‹‹") !== -1) && !/I[D0O]B[O0]L/.test(linMrz) && !/^[0-9O]{6}[0-9][MF<]/.test(linMrz)) {
      var normalMrz3 = linMrz.replace(/[‹«]/g, "<");
      if (/^[A-ZÑ<]{12,34}$/.test(normalMrz3)) {
        var partesMrz = normalMrz3.split("<<");
        if (partesMrz.length >= 2) {
          var apMrz = partesMrz[0].replace(/<+/g, " ").trim();
          var nomMrz = partesMrz.slice(1).join(" ").replace(/<+/g, " ").trim();
          // Si la línea de 30 caracteres truncó la última palabra dejando 1 sola letra suelta al final tras múltiples '<' (ej. MARIA<<<<R), conservar limpio
          var tokensNomMrz = nomMrz.split(/\s+/);
          if (tokensNomMrz.length > 1 && tokensNomMrz[tokensNomMrz.length - 1].length === 1 && normalMrz3.indexOf("<<<") !== -1) {
            tokensNomMrz.pop();
            nomMrz = tokensNomMrz.join(" ");
          }
          if (apMrz.length >= 2 && nomMrz.length >= 2) {
            tieneMRZ = true;
            apellidosDesdeMRZ = apMrz;
            nombresDesdeMRZ = nomMrz;
          }
        }
      }
    }
  }

  // =========================================================================
  // 3. EXTRACCIÓN DE NOMBRES Y APELLIDOS SEGÚN EL MODELO DE CARNET
  // =========================================================================
  var tieneEtiquetasNuevoAnverso = false;
  var tieneCertificaReverso = /CERTIFICA\s*[:\.]?\s*QUE\s*LA\s*FIRMA|IMPRESION\s*PERTENECE/i.test(textoSinAcentos);

  // 3.1. MODELO 1 (NUEVO 2023+ ANVERSO): Campos "NOMBRES:" y "APELLIDOS:"
  var nombresNuevo = "";
  var apellidosNuevo = "";
  for (var nIdx = 0; nIdx < lineas.length; nIdx++) {
    var lNorm = lineas[nIdx].toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    // Buscar NOMBRES:
    var mNomLabel = lNorm.match(/(?:^|\b)NOMBRES?\s*[:\.]\s*(.*)$/);
    if (mNomLabel || /^NOMBRES?\s*[:\.]?$/.test(lNorm)) {
      tieneEtiquetasNuevoAnverso = true;
      var restoNom = "";
      if (mNomLabel && mNomLabel[1]) {
        // Tomar de la línea original para preservar tildes (ej. MARÍA RENEÉ)
        var posDosPuntos = lineas[nIdx].indexOf(":");
        restoNom = posDosPuntos !== -1 ? lineas[nIdx].substring(posDosPuntos + 1).trim() : mNomLabel[1].trim();
      }
      restoNom = limpiarNombreExtraidoSegip_(restoNom);
      if (restoNom && !/^APELLIDOS?/i.test(restoNom)) {
        nombresNuevo = restoNom;
      } else if (nIdx + 1 < lineas.length) {
        var sigLineaNom = limpiarNombreExtraidoSegip_(lineas[nIdx + 1]);
        if (sigLineaNom && !/^APELLIDOS?/i.test(sigLineaNom)) {
          nombresNuevo = sigLineaNom;
        }
      }
    }

    // Buscar APELLIDOS:
    var mApLabel = lNorm.match(/(?:^|\b)APELLIDOS?\s*[:\.]\s*(.*)$/);
    if (mApLabel || /^APELLIDOS?\s*[:\.]?$/.test(lNorm)) {
      tieneEtiquetasNuevoAnverso = true;
      var restoAp = "";
      if (mApLabel && mApLabel[1]) {
        var posDosPuntosAp = lineas[nIdx].indexOf(":");
        restoAp = posDosPuntosAp !== -1 ? lineas[nIdx].substring(posDosPuntosAp + 1).trim() : mApLabel[1].trim();
      }
      restoAp = limpiarNombreExtraidoSegip_(restoAp);
      if (restoAp && !/^FECHA/i.test(restoAp)) {
        apellidosNuevo = restoAp;
      } else if (nIdx + 1 < lineas.length) {
        var sigLineaAp = limpiarNombreExtraidoSegip_(lineas[nIdx + 1]);
        if (sigLineaAp && !/^FECHA/i.test(sigLineaAp)) {
          apellidosNuevo = sigLineaAp;
        }
      }
    }
  }

  if (nombresNuevo || apellidosNuevo) {
    resultado.nombres = nombresNuevo;
    resultado.apellidos = apellidosNuevo;
    resultado.nombreCompleto = (nombresNuevo + " " + apellidosNuevo).replace(/\s+/g, " ").trim();
  }

  // 3.2. MODELOS 2 Y 3 (CLÁSICO E INTERMEDIO REVERSO): "A: MAX MARCOS CASTRO RAMOS" o línea entre "pertenece" y "Nacido el"
  if (!resultado.nombreCompleto) {
    var nombreReverso = "";

    // Regla A: Buscar explícitamente "A: <NOMBRE COMPLETO>"
    for (var rIdx = 0; rIdx < lineas.length; rIdx++) {
      var linR = lineas[rIdx];
      var mA = linR.match(/^\s*A\s*[:\.;]\s*(.*)$/i);
      if (mA) {
        var candA = limpiarNombreExtraidoSegip_(mA[1]);
        if (candA && candA.split(/\s+/).length >= 2) {
          nombreReverso = candA;
          break;
        } else if (rIdx + 1 < lineas.length) {
          var candNext = limpiarNombreExtraidoSegip_(lineas[rIdx + 1]);
          if (candNext && candNext.split(/\s+/).length >= 2) {
            nombreReverso = candNext;
            break;
          }
        }
      }
    }

    // Regla B: Si el OCR omitió "A:", buscar la línea en mayúsculas ubicada después de "pertenece"/"CERTIFICA" y justo antes de "Nacido el"
    if (!nombreReverso) {
      var idxPertenece = -1;
      var idxNacido = -1;
      for (var k = 0; k < lineas.length; k++) {
        var lk = lineas[k].toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        if (/IMPRESION\s*PERTENECE|FOTOGRAFIA\s*E\s*IMPRESION|CERTIFICA/.test(lk)) {
          idxPertenece = k;
        }
        if (/^NACIDO\s+EL\b/.test(lk)) {
          idxNacido = k;
          break;
        }
      }

      if (idxNacido > 0) {
        var inicioBusqueda = idxPertenece !== -1 ? idxPertenece + 1 : Math.max(0, idxNacido - 3);
        for (var b = inicioBusqueda; b < idxNacido; b++) {
          var candEntre = limpiarNombreExtraidoSegip_(lineas[b]);
          if (candEntre && candEntre.split(/\s+/).length >= 2) {
            nombreReverso = candEntre;
            break;
          }
        }
      }
    }

    if (nombreReverso) {
      resultado.nombreCompleto = nombreReverso;
      var partesNomRev = nombreReverso.split(/\s+/);
      if (partesNomRev.length >= 4) {
        resultado.nombres = partesNomRev.slice(0, partesNomRev.length - 2).join(" ");
        resultado.apellidos = partesNomRev.slice(partesNomRev.length - 2).join(" ");
      } else if (partesNomRev.length === 3) {
        resultado.nombres = partesNomRev[0];
        resultado.apellidos = partesNomRev.slice(1).join(" ");
      } else {
        resultado.nombres = partesNomRev[0] || "";
        resultado.apellidos = partesNomRev.slice(1).join(" ");
      }
    }
  }

  // 3.3. Respaldo desde MRZ (si solo se escaneó el reverso del Modelo 1 Nuevo)
  if (!resultado.nombreCompleto && (nombresDesdeMRZ || apellidosDesdeMRZ)) {
    resultado.nombres = nombresDesdeMRZ;
    resultado.apellidos = apellidosDesdeMRZ;
    resultado.nombreCompleto = (nombresDesdeMRZ + " " + apellidosDesdeMRZ).replace(/\s+/g, " ").trim();
  }

  // =========================================================================
  // 4. EXTRACCIÓN DEL NÚMERO DE CÉDULA DE IDENTIDAD (C.I.) Y EXPEDICIÓN
  // =========================================================================
  var ciEncontrado = "";
  var expEncontrado = "";

  // Prioridad 1: Etiqueta explícita "No 9924387 de LA PAZ", "No. 7020272", "N° 1234567" (fuera de líneas de Domicilio)
  for (var cIdx = 0; cIdx < lineas.length; cIdx++) {
    var linCi = lineas[cIdx];
    var linCiNorm = linCi.toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    // Ignorar líneas de domicilio ("C. SANCHEZ LIMA NO.2520", "C/ UNION N° 100")
    if (/\b(DOMICILIO|CALLE|AVENIDA|ZONA|VILLA|BARRIO|URB|C\/|C\.\s*[A-Z])\b/.test(linCiNorm)) {
      continue;
    }

    var mExplicit = linCiNorm.match(/(?:^|\b)(?:N\s*[°ºO\.\*]?|NO\.?|NRO\.?|NUMERO)\s*[:\.]?\s*(\d{6,9}(?:\s*-\s*[0-9A-Z]{1,2})?)\b(?:\s*DE\s+([A-Z\s]{2,20}))?/);
    if (mExplicit) {
      var candNum = mExplicit[1].replace(/\s+/g, "");
      var soloDig = candNum.split("-")[0];
      if (!numerosExcluidos[soloDig]) {
        ciEncontrado = candNum;
        if (mExplicit[2]) {
          expEncontrado = mapearSiglaDepartamentoBolivia_(mExplicit[2]);
        }
        break;
      }
    }

    // Caso donde "9924387 de LA PAZ" aparece aunque el "No" haya quedado separado
    var mDeDepto = linCiNorm.match(/\b(\d{6,9}(?:-[0-9A-Z]{1,2})?)\s+DE\s+(LA\s+PAZ|SANTA\s+CRUZ|COCHABAMBA|CBBA|ORURO|POTOSI|TARIJA|CHUQUISACA|SUCRE|BENI|PANDO)\b/);
    if (mDeDepto) {
      var candNum2 = mDeDepto[1];
      if (!numerosExcluidos[candNum2.split("-")[0]]) {
        ciEncontrado = candNum2;
        expEncontrado = mapearSiglaDepartamentoBolivia_(mDeDepto[2]);
        break;
      }
    }
  }

  // Prioridad 2: Zona MRZ del Modelo 1 Nuevo (IDBOL8942507) si no se encontró "N°" en el anverso
  if (!ciEncontrado && ciDesdeMRZ) {
    ciEncontrado = ciDesdeMRZ;
  }

  // Prioridad 3: Números rojos superiores en el Reverso de los Modelos 2 y 3 (arriba de "A: <NOMBRE>")
  // En el reverso de los Modelos 2 y 3 hay dos números rojos: el izquierdo es el C.I. y el derecho es el talón.
  if (!ciEncontrado && tieneCertificaReverso) {
    var candidatosReverso = [];
    for (var r2 = 0; r2 < lineas.length; r2++) {
      var lr2 = lineas[r2].toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (/^NACIDO\s+EL\b|^ESTADO\s+CIVIL\b|^DOMICILIO\b/.test(lr2)) break;
      var matchesNums = lr2.match(/\b(\d{6,9})\b/g);
      if (matchesNums) {
        for (var mn = 0; mn < matchesNums.length; mn++) {
          var nCand = matchesNums[mn];
          if (!numerosExcluidos[nCand] && !numerosExcluidos[nCand.replace(/^0+/, "")]) {
            candidatosReverso.push(nCand);
          }
        }
      }
    }
    if (candidatosReverso.length > 0) {
      // El primer número (izquierdo) antes de "Nacido el" es siempre el C.I.
      ciEncontrado = candidatosReverso[0];
    }
  }

  // Prioridad 4: Cualquier número de 6 a 8 dígitos válido que no esté excluido ni en líneas de domicilio/fechas
  if (!ciEncontrado) {
    for (var gIdx = 0; gIdx < lineas.length; gIdx++) {
      var lg = lineas[gIdx].toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (/\b(DOMICILIO|CALLE|AVENIDA|ZONA|VILLA|NACIDO|EMITIDA|EXPIRA|VALIDA|FECHA)\b/.test(lg)) continue;
      var mGen = lg.match(/\b(\d{6,8}(?:-[0-9][A-Z])?)\b/);
      if (mGen) {
        var baseGen = mGen[1].split("-")[0];
        if (!numerosExcluidos[baseGen] && !numerosExcluidos[baseGen.replace(/^0+/, "")]) {
          ciEncontrado = mGen[1];
          break;
        }
      }
    }
  }

  // =========================================================================
  // 5. EXTRACCIÓN DE DEPARTAMENTO / LUGAR DE NACIMIENTO Y METADATOS ADICIONALES
  // =========================================================================
  if (!expEncontrado) {
    // Modelo 1 Reverso: "LUGAR DE NACIMIENTO:\nSANTA CRUZ-ANDRÉS IBAÑEZ..."
    for (var lIdx = 0; lIdx < lineas.length; lIdx++) {
      var ll = lineas[lIdx].toUpperCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (/LUGAR\s+DE\s+NACIMIENTO/.test(ll)) {
        var textoLugar = ll.replace(/.*LUGAR\s+DE\s+NACIMIENTO\s*[:\.]?\s*/, "").trim();
        if (!textoLugar && lIdx + 1 < lineas.length) {
          textoLugar = lineas[lIdx + 1];
        }
        expEncontrado = mapearSiglaDepartamentoBolivia_(textoLugar);
        if (expEncontrado) break;
      }
      // Modelos 2 y 3 Reverso: "En LA PAZ - MURILLO - NUESTRA SEÑORA DE LA PAZ"
      var mEnLugar = ll.match(/^EN\s+([A-Z\s]+?)(?:\s*-\s*|$)/);
      if (mEnLugar) {
        expEncontrado = mapearSiglaDepartamentoBolivia_(mEnLugar[1]);
        if (expEncontrado) break;
      }
    }
  }

  // Fechas, Profesión, Estado Civil y Grupo Sanguíneo
  var mFechaNac = textoSinAcentos.match(/(?:FECHA\s+DE\s+NACIMIENTO\s*[:\.]?\s*|NACIDO\s+EL\s+)(\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\s+DE\s+[A-Z]+\s+DE\s+\d{4})/);
  if (mFechaNac) resultado.fechaNacimiento = mFechaNac[1].trim();

  var mFechaExp = textoSinAcentos.match(/(?:FECHA\s+DE\s+EXPIRACION\s*[:\.]?\s*|EXPIRA\s+EL\s+|VALIDA\s+HASTA\s+EL\s+)(\d{1,2}\/\d{1,2}\/\d{4}|\d{1,2}\s+DE\s+[A-Z]+\s+DE\s+\d{4})/);
  if (mFechaExp) resultado.fechaExpiracion = mFechaExp[1].trim();

  var mGrupoSang = textoSinAcentos.match(/GRUPO\s+SANGUINEO\s*[:\.]?\s*([ABO]{1,2}\s*(?:RH)?\s*[\+\-])/);
  if (mGrupoSang) resultado.grupoSanguineo = mGrupoSang[1].trim();

  // =========================================================================
  // 6. CLASIFICACIÓN DEL MODELO DE CARNET Y CARA(S) ESCANEADA(S)
  // =========================================================================
  var tieneAnverso = tieneEtiquetasNuevoAnverso || /\b(CEDULA\s+DE\s+IDENTIDAD|VALIDA\s+HASTA\s+EL|EMITIDA\s+EL|EXPIRA\s+EL|FIRMA\s+DEL\s+INTERESADO|FIRMA\s+DEL\s+TITULAR)\b/.test(textoSinAcentos);
  var tieneReverso = tieneMRZ || tieneCertificaReverso || /\b(LUGAR\s+DE\s+NACIMIENTO|NACIDO\s+EL|DOMICILIO)\b/.test(textoSinAcentos);

  if (tieneEtiquetasNuevoAnverso || tieneMRZ || /GRUPO\s+SANGUINEO/.test(textoSinAcentos)) {
    resultado.formato = "SEGIP_NUEVO_MRZ_QR";
    resultado.etiquetaFormato = "SEGIP Nuevo Formato (Policarbonato / MRZ / QR)";
  } else if (/EMITIDA\s+EL|EXPIRA\s+EL/.test(textoSinAcentos) || textoQr) {
    resultado.formato = "SEGIP_INTERMEDIO_QR";
    resultado.etiquetaFormato = "SEGIP Modelo Intermedio (QR en Anverso)";
  } else {
    resultado.formato = "SEGIP_CLASICO_BARRAS";
    resultado.etiquetaFormato = "SEGIP Modelo Clásico (Código de Barras)";
  }

  if (tieneAnverso && tieneReverso) {
    resultado.caraDetectada = "AMBAS_CARAS";
  } else if (tieneReverso) {
    resultado.caraDetectada = "SOLO_REVERSO";
  } else {
    resultado.caraDetectada = "SOLO_ANVERSO";
  }

  resultado.numeroCarnet = ciEncontrado;
  resultado.expedido = expEncontrado;
  resultado.carnetCompleto = ciEncontrado ? (ciEncontrado + (expEncontrado ? " " + expEncontrado : "")) : "";

  // En los Modelos 2 y 3 (Clásico e Intermedio), el nombre del ciudadano está impreso en el REVERSO ("A: ..."),
  // mientras que en el ANVERSO solo está el número de C.I. ("No. 7020272" o "No 9924387 de LA PAZ").
  if (resultado.numeroCarnet && !resultado.nombreCompleto && resultado.formato !== "SEGIP_NUEVO_MRZ_QR") {
    resultado.requiereReversoParaNombre = true;
  }
  if (resultado.nombreCompleto && !resultado.numeroCarnet) {
    resultado.requiereAnversoParaCI = true;
  }

  if (resultado.nombreCompleto && resultado.numeroCarnet) {
    resultado.confianza = "ALTA";
  }

  return resultado;
}

/**
 * Fusiona inteligentemente los datos extraídos de dos lecturas (ej. Anverso + Reverso)
 * o entre el parser determinístico y Gemini Vision IA.
 */
function fusionarDatosCarnetBolivia_(base, complemento) {
  if (!base) return complemento;
  if (!complemento) return base;

  var res = {};
  var claves = [
    "nombres", "apellidos", "nombreCompleto", "numeroCarnet", "complemento",
    "expedido", "carnetCompleto", "fechaNacimiento", "fechaEmision",
    "fechaExpiracion", "estadoCivil", "profesion", "grupoSanguineo",
    "formato", "etiquetaFormato", "caraDetectada", "nacionalidad", "confianza"
  ];
  for (var i = 0; i < claves.length; i++) {
    var k = claves[i];
    res[k] = base[k] || complemento[k] || "";
  }

  // Preferir el nombre más completo y libre de textos institucionales
  var nomBase = limpiarNombreExtraidoSegip_(base.nombreCompleto || "");
  var nomComp = limpiarNombreExtraidoSegip_(complemento.nombreCompleto || "");
  if (nomBase && nomComp) {
    // Si uno tiene acentos o más palabras válidas (ej. Anverso vs MRZ truncado), preferir el más largo
    res.nombreCompleto = nomComp.length > nomBase.length ? nomComp : nomBase;
  } else {
    res.nombreCompleto = nomBase || nomComp || "";
  }

  // Preferir el C.I. más completo (ej. "7020272" de 7 dígitos del Anverso sobre "020272" de 6 dígitos recortado en el borde del Reverso)
  var ciBase = String(base.numeroCarnet || "").trim();
  var ciComp = String(complemento.numeroCarnet || "").trim();
  if (ciBase && ciComp) {
    if (ciBase.length >= 7 && ciComp.length < 7 && ciBase.indexOf(ciComp) !== -1) {
      res.numeroCarnet = ciBase;
    } else if (ciComp.length >= 7 && ciBase.length < 7 && ciComp.indexOf(ciBase) !== -1) {
      res.numeroCarnet = ciComp;
    } else {
      res.numeroCarnet = ciBase;
    }
  } else {
    res.numeroCarnet = ciBase || ciComp || "";
  }

  res.expedido = base.expedido || complemento.expedido || "";
  res.carnetCompleto = res.numeroCarnet ? (res.numeroCarnet + (res.expedido ? " " + res.expedido : "")) : "";

  if ((base.caraDetectada === "SOLO_ANVERSO" && complemento.caraDetectada === "SOLO_REVERSO") ||
      (base.caraDetectada === "SOLO_REVERSO" && complemento.caraDetectada === "SOLO_ANVERSO") ||
      base.caraDetectada === "AMBAS_CARAS" || complemento.caraDetectada === "AMBAS_CARAS") {
    res.caraDetectada = "AMBAS_CARAS";
  }

  res.requiereReversoParaNombre = !!(res.numeroCarnet && !res.nombreCompleto);
  res.requiereAnversoParaCI = !!(res.nombreCompleto && !res.numeroCarnet);
  res.confianza = (res.nombreCompleto && res.numeroCarnet) ? "ALTA" : "MEDIA";

  return res;
}

/**
 * Invoca a Gemini Vision Multimodal usando modelos reales de producción y el contexto OCR.
 */
function llamarGeminiVisionCarnet_(cleanBase64, mimeType, textoOcrPrevio, textoQrCliente) {
  var apiKey = "";
  try {
    if (typeof obtenerGeminiApiKeyCBSC_ === "function") {
      apiKey = obtenerGeminiApiKeyCBSC_();
    }
  } catch (eK) {}

  if (!apiKey || apiKey.indexOf("AQ.Ab8RN") === 0) {
    var props = PropertiesService.getScriptProperties();
    apiKey = props.getProperty("GEMINI_API_KEY") || props.getProperty("API_KEY_GEMINI") || "";
    if (!apiKey) {
      try {
        var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
        var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
        if (sh) {
          var data = sh.getDataRange().getValues();
          for (var i = 1; i < data.length; i++) {
            var k = String(data[i][0] || "").trim().toUpperCase();
            if ((k === "GEMINI_API_KEY" || k === "GEMINIAPIKEY" || k === "API_KEY_GEMINI") && data[i][1]) {
              var val = String(data[i][1]).trim();
              if (val.indexOf("AQ.Ab8RN") !== 0 && val.length > 15) {
                apiKey = val;
                break;
              }
            }
          }
        }
      } catch (eSheetKey) {}
    }
  }

  if (!apiKey || apiKey.indexOf("AQ.Ab8RN") === 0 || apiKey.length < 15) {
    return null;
  }

  var promptInstruccion =
    "Eres un experto en lectura OCR de Cédulas de Identidad de Bolivia (SEGIP).\n" +
    "Analiza la imagen del carnet (que puede mostrar el anverso, el reverso o ambas caras juntas) y extrae los datos exactos.\n\n" +
    "DISTINTOS MODELOS DE CARNET DE BOLIVIA A RECONOCER:\n" +
    "1. MODELO NUEVO BICENTENARIO / POLICARBONATO CON MRZ (2023+):\n" +
    "   - Anverso: Tiene etiquetas 'NOMBRES:' y 'APELLIDOS:' en líneas separadas, y abajo de la foto el número de carnet precedido por 'N°' (ej. 'N° 1234567').\n" +
    "   - Reverso: Tiene código QR, 'LUGAR DE NACIMIENTO:' (de donde se obtiene el departamento) y abajo 3 líneas MRZ ('IDBOL<CI><<...' y 'APELLIDO1<APELLIDO2<<NOMBRE1...').\n" +
    "   - TRAMPA A EVITAR: En el borde izquierdo vertical dice '0000001-LA' y arriba 'SERIE: 21333 SECCIÓN: 11222'. ¡ESOS NO SON EL C.I.!\n" +
    "2. MODELO CLÁSICO CON CÓDIGO DE BARRAS 1D:\n" +
    "   - Anverso: Debajo de la foto dice 'No 9924387 de LA PAZ' (ese es el C.I. y expedición). ¡En el anverso de este modelo NO está escrito el nombre de la persona!\n" +
    "   - Reverso: Dice 'EL SERVICIO GENERAL DE IDENTIFICACIÓN PERSONAL CERTIFICA: Que la firma, fotografía e impresión pertenece', tiene el número de C.I. en rojo a la izquierda ('9924387'), y debajo 'A: MAX MARCOS CASTRO RAMOS' seguido de 'Nacido el...' y 'En LA PAZ - ...'.\n" +
    "   - TRAMPAS A EVITAR: El número rojo vertical de la derecha (ej. '0899703 2E-84' y su repetición '899703' a la derecha en el reverso) es el número de talón, NO el C.I. El código bajo las barras ('Jk4qdAsl-1507118') y el número inferior izquierdo ('0 033 594 55-94') TAMPOCO son el C.I.\n" +
    "3. MODELO INTERMEDIO CON QR EN EL ANVERSO (2019-2023):\n" +
    "   - Anverso: Debajo de la foto dice 'No. 7020272' en rojo y debajo hay un código QR, junto a 'Emitida el...' y 'Expira el...'. ¡En el anverso NO está impreso el nombre!\n" +
    "   - Reverso: El nombre está después de 'A:' (ej. 'A: KAREN RODRIGUEZ CARDOZO'). Si en el reverso el número rojo izquierdo salió recortado (ej. '020272'), usa el número completo 'No. 7020272' del anverso.\n" +
    "   - TRAMPAS A EVITAR: No confundir 'N° 100' o 'NO.2520' de la línea 'Domicilio' con el C.I., ni confundir '2664732 08-L3' (talón) con el C.I.\n" +
    "4. REGLA CRÍTICA SOBRE DIRECTORES DEL SEGIP:\n" +
    "   - En la parte inferior del reverso aparece la firma de la autoridad del SEGIP ('PATRICIA PAMELA HERMOSA GUTIÉRREZ - DIRECTORA GENERAL EJECUTIVA' o 'FEDERICO ALEJANDRO ORTEGA ZEBALLOS - DIRECTOR DEPARTAMENTAL'). ¡NUNCA devuelvas el nombre del Director del SEGIP como nombre del ciudadano!\n\n" +
    (textoOcrPrevio ? "TEXTO OCR PRE-EXTRAÍDO DE APOYO:\n" + textoOcrPrevio + "\n\n" : "") +
    (textoQrCliente ? "DATOS LEÍDOS DEL CÓDIGO QR:\n" + textoQrCliente + "\n\n" : "") +
    "Devuelve EXCLUSIVAMENTE un objeto JSON válido con esta estructura:\n" +
    "{\n" +
    '  "nombres": "Nombres del titular (vacío si solo se ve el anverso de modelo clásico/intermedio)",\n' +
    '  "apellidos": "Apellidos del titular",\n' +
    '  "nombreCompleto": "NOMBRES Y APELLIDOS EN MAYÚSCULAS (en orden Nombres Apellidos)",\n' +
    '  "numeroCarnet": "Número de C.I. exacto (y complemento si tiene, ej: 7020272 o 8934521-1A)",\n' +
    '  "expedido": "SC, LP, CB, OR, PT, TJ, CH, BE, PA o vacío",\n' +
    '  "carnetCompleto": "Ej: 9924387 LP o 1234567 SC",\n' +
    '  "fechaNacimiento": "Fecha de nacimiento si es visible",\n' +
    '  "fechaExpiracion": "Fecha de expiración/validez si es visible",\n' +
    '  "formato": "SEGIP_NUEVO_MRZ_QR | SEGIP_INTERMEDIO_QR | SEGIP_CLASICO_BARRAS | EXTRANJERO",\n' +
    '  "caraDetectada": "AMBAS_CARAS | SOLO_ANVERSO | SOLO_REVERSO",\n' +
    '  "confianza": "ALTA"\n' +
    "}";

  var modelos = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite", "gemini-1.5-flash"];
  try {
    if (typeof obtenerModeloGeminiValido_ === "function") {
      var modDesc = obtenerModeloGeminiValido_(apiKey);
      if (modDesc) {
        var modLimpio = modDesc.replace(/^models\//, "");
        if (modelos.indexOf(modLimpio) === -1) modelos.unshift(modLimpio);
      }
    }
  } catch (eM) {}

  for (var m = 0; m < modelos.length; m++) {
    try {
      var url = "https://generativelanguage.googleapis.com/v1beta/models/" + modelos[m] + ":generateContent?key=" + encodeURIComponent(apiKey);
      var payload = {
        contents: [{
          parts: [
            { text: promptInstruccion },
            {
              inlineData: {
                mimeType: mimeType || "image/jpeg",
                data: cleanBase64
              }
            }
          ]
        }],
        generationConfig: {
          temperature: 0.0,
          responseMimeType: "application/json"
        }
      };

      var response = UrlFetchApp.fetch(url, {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });

      if (response.getResponseCode() === 200) {
        var respJson = JSON.parse(response.getContentText());
        var rawText = respJson.candidates && respJson.candidates[0] && respJson.candidates[0].content &&
                      respJson.candidates[0].content.parts && respJson.candidates[0].content.parts[0] &&
                      respJson.candidates[0].content.parts[0].text;
        if (rawText) {
          var cleanJson = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
          var parsed = JSON.parse(cleanJson);
          if (parsed) {
            parsed.nombreCompleto = limpiarNombreExtraidoSegip_(parsed.nombreCompleto || ((parsed.nombres || "") + " " + (parsed.apellidos || "")));
            parsed._modeloGemini = modelos[m];
            return parsed;
          }
        }
      }
    } catch (eGem) {
      console.warn("Aviso Gemini Vision (" + modelos[m] + "): " + eGem.message);
    }
  }
  return null;
}

/**
 * Endpoint principal invocado desde Portería para escanear una o dos caras del carnet boliviano.
 *
 * @param {string} imagenBase64 Imagen(es) en base64
 * @param {string} mimeType Tipo MIME (image/jpeg, image/png)
 * @param {Object} [opcionesCliente] { textoQr, textoOcrCliente, datosPrevios }
 */
function escanearCarnetIdentidadIA(imagenBase64, mimeType, opcionesCliente) {
  try {
    if (!imagenBase64) {
      return { exito: false, error: "No se proporcionó ninguna imagen del carnet." };
    }

    var opc = opcionesCliente || {};
    var textoQr = String(opc.textoQr || "").trim();
    var textoOcrCliente = String(opc.textoOcrCliente || "").trim();
    var datosPrevios = opc.datosPrevios || null;

    var cleanBase64 = imagenBase64;
    if (cleanBase64.indexOf(",") !== -1) {
      cleanBase64 = cleanBase64.split(",")[1];
    }

    // 1. Ejecutar Google Drive Cloud Vision OCR nativo sobre la imagen
    var textoDriveOcr = extraerTextoConGoogleDriveOCR_(cleanBase64, mimeType);
    var textoCombinadoOcr = [textoDriveOcr, textoOcrCliente].filter(Boolean).join("\n");

    // 2. Ejecutar el Parser Determinístico Multimodelo SEGIP sobre el texto OCR + QR
    var datosParser = null;
    if (textoCombinadoOcr || textoQr) {
      datosParser = parsearTextoCarnetBolivia_(textoCombinadoOcr, textoQr);
    }

    // 3. Si hay clave Gemini Vision disponible o si falta algún campo, consultar también a Gemini Vision Multimodal
    var datosGemini = null;
    if (!datosParser || !datosParser.nombreCompleto || !datosParser.numeroCarnet) {
      datosGemini = llamarGeminiVisionCarnet_(cleanBase64, mimeType, textoCombinadoOcr, textoQr);
    }

    // 4. Combinar y validar resultados (priorizando reglas determinísticas anti-trampas SEGIP)
    var datosFinales = null;
    var modoUsado = "";

    if (datosParser && (datosParser.nombreCompleto || datosParser.numeroCarnet)) {
      datosFinales = datosGemini ? fusionarDatosCarnetBolivia_(datosParser, datosGemini) : datosParser;
      modoUsado = datosGemini ? ("GOOGLE_VISION_OCR + GEMINI_AI (" + (datosGemini._modeloGemini || "Vision") + ")") : "GOOGLE_CLOUD_VISION_OCR_SEGIP";
    } else if (datosGemini && (datosGemini.nombreCompleto || datosGemini.numeroCarnet)) {
      datosFinales = datosParser ? fusionarDatosCarnetBolivia_(datosGemini, datosParser) : datosGemini;
      modoUsado = "GEMINI_VISION_AI (" + (datosGemini._modeloGemini || "Vision") + ")";
    }

    // 5. Si el guardia está escaneando la segunda cara del carnet (fusión Anverso + Reverso), fusionar con datosPrevios
    if (datosPrevios && (datosPrevios.nombreCompleto || datosPrevios.numeroCarnet)) {
      if (datosFinales) {
        datosFinales = fusionarDatosCarnetBolivia_(datosPrevios, datosFinales);
        modoUsado += " · FUSIÓN ANVERSO+REVERSO";
      } else {
        datosFinales = datosPrevios;
      }
    }

    if (datosFinales && (datosFinales.nombreCompleto || datosFinales.numeroCarnet)) {
      return {
        exito: true,
        modo: modoUsado || "OCR_SEGIP_BOLIVIA",
        textoOcrExtraido: textoCombinadoOcr,
        datos: datosFinales
      };
    }

    // Si los motores del servidor no lograron extraer texto (ej. falta de permisos o imagen borrosa),
    // solicitar al navegador que ejecute el motor OCR local (Tesseract.js + Parser SEGIP en cliente)
    return {
      exito: false,
      requiereOcrCliente: true,
      error: "No se pudo leer texto claro en el servidor. Ejecutando lector OCR local de respaldo..."
    };
  } catch (error) {
    return {
      exito: false,
      requiereOcrCliente: true,
      error: "Error durante el análisis del carnet: " + error.message
    };
  }
}


/**
 * ===================================================================
 * 📸 CAPTURA FOTOGRÁFICA DE RESPALDO DE VISITANTES EN GOOGLE DRIVE
 * ===================================================================
 * Guarda la fotografía de visitantes en la carpeta designada de Google Drive.
 * Retorna la URL del archivo para vinculación permanente con el registro.
 */
function guardarFotoVisitanteDrive(base64Data, nombreVisitante, ciVisitante) {
  try {
    if (!base64Data) throw new Error("No se proporcionó imagen para guardar.");

    var cleanBase64 = base64Data;
    var mime = "image/jpeg";
    if (cleanBase64.indexOf(",") !== -1) {
      var partes = cleanBase64.split(",");
      cleanBase64 = partes[1];
      var matchMime = partes[0].match(/:(.*?);/);
      if (matchMime) mime = matchMime[1];
    }

    var bytes = Utilities.base64Decode(cleanBase64);
    var blob = Utilities.newBlob(bytes, mime);

    // Carpeta en Google Drive institucional
    var _anioPort = (typeof CBSC_ObtenerGestionActiva === "function") ? CBSC_ObtenerGestionActiva() : "2027";
      var nombreCarpeta = "CBSC_Porteria_Fotos_Visitantes_" + _anioPort;
    var folders = DriveApp.getFoldersByName(nombreCarpeta);
    var folder = null;
    if (folders.hasNext()) {
      folder = folders.next();
    } else {
      folder = DriveApp.createFolder(nombreCarpeta);
      try {
        folder.setDescription("Fotos de respaldo de visitantes registrados en garitas y porterías del Colegio Británico Santa Cruz (Gestión " + _anioPort + ").");
      } catch(eDesc) {}
    }

    var ahora = new Date();
    var timestampStr = Utilities.formatDate(ahora, "America/La_Paz", "yyyyMMdd_HHmmss");
    var ciLimpio = (ciVisitante || "SIN_CI").replace(/[^a-zA-Z0-9]/g, "_");
    var nomLimpio = (nombreVisitante || "VISITANTE").replace(/[^a-zA-Z0-9]/g, "_").substring(0, 30);
    var nombreArchivo = "VISITA_" + timestampStr + "_" + ciLimpio + "_" + nomLimpio + ".jpg";

    blob.setName(nombreArchivo);
    var archivo = folder.createFile(blob);

    try {
      archivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch(eShare) {}

    var urlArchivo = archivo.getUrl();
    var fileId = archivo.getId();
    var viewUrl = "https://drive.google.com/uc?export=view&id=" + fileId;

    return {
      exito: true,
      fileId: fileId,
      nombreArchivo: nombreArchivo,
      url: urlArchivo,
      viewUrl: viewUrl
    };
  } catch(e) {
    console.warn("Aviso guardarFotoVisitanteDrive: " + e.message);
    return { exito: false, error: e.message };
  }
}

/**
 * Consulta en tiempo real las autorizaciones de retiro médico emitidas por
 * la Enfermería CBSC Care para verificación instantánea en Portería.
 * @param {string} [criterio] Nombre o CI opcional del estudiante a buscar
 * @return {Object} { exito: true, total: N, autorizaciones: [] }
 */
function consultarAutorizacionesRetiroHoy(criterio) {
  try {
    var hoyIso = Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM-dd");
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_HISTORIAL_ENFERMERIA_ATENCIONES") || ss.getSheetByName("_HISTORIAL_ATENCIONES_ENFERMERIA");
    if (!sh || sh.getLastRow() < 2) {
      return { exito: true, total: 0, autorizaciones: [] };
    }

    var data = sh.getDataRange().getValues();
    var critNorm = criterio ? normalizarTexto(criterio) : "";
    var resultados = [];

    for (var i = 1; i < data.length; i++) {
      var row = data[i];
      var fIso = String(row[1] || "").trim();
      var destino = String(row[12] || "").trim();

      // Debe ser de hoy y destino "Retiro a domicilio (Padres)"
      if (fIso === hoyIso && destino.toLowerCase().indexOf("retiro") !== -1) {
        var est = String(row[6] || "").trim();
        var ci = String(row[7] || "").trim();
        var coincide = true;

        if (critNorm) {
          var estNorm = normalizarTexto(est);
          var ciNorm = normalizarTexto(ci);
          coincide = estNorm.indexOf(critNorm) !== -1 || ciNorm.indexOf(critNorm) !== -1;
        }

        if (coincide) {
          resultados.push({
            idAtencion: String(row[0] || ""),
            horaIngreso: String(row[3] || ""),
            turno: String(row[4] || ""),
            curso: String(row[5] || ""),
            estudiante: est,
            ci: ci,
            motivo: String(row[8] || ""),
            temperatura: String(row[9] || ""),
            tratamiento: String(row[10] || ""),
            medicamento: String(row[11] || ""),
            destino: destino,
            salio: String(row[13] || ""),
            horaSalida: String(row[14] || ""),
            enfermero: String(row[16] || ""),
            autorizadoPor: "Enfermería CBSC Care",
            estadoSalida: String(row[13] || "").toUpperCase() === "SI" ? "RETIRADO" : "PENDIENTE_SALIDA"
          });
        }
      }
    }

    return {
      exito: true,
      total: resultados.length,
      fecha: hoyIso,
      autorizaciones: resultados
    };
  } catch(e) {
    console.warn("Aviso consultarAutorizacionesRetiroHoy: " + e.message);
    return { exito: false, error: e.message, autorizaciones: [] };
  }
}

/**
 * Consulta en tiempo real si un estudiante sigue en Enfermería o ya salió hoy.
 * Permite a la garita de Portería verificar si el alumno continúa en camilla o si ya se retiró.
 * Respeta la privacidad médica de la Ley 548 (no expone diagnósticos confidenciales ni medicación).
 * 
 * @param {string} nombreEstudiante Nombre o referencia del estudiante.
 * @param {string} [curso] Curso opcional para desambiguación.
 * @return {Object} { exito: true, encontrado: boolean, sigueEnEnfermeria: boolean, ... }
 */
function consultarEstudianteSigueEnEnfermeria(nombreEstudiante, curso) {
  try {
    if (!nombreEstudiante) {
      return { exito: false, error: "Nombre de estudiante no especificado." };
    }

    var hoyIso = Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM-dd");
    var ss = SpreadsheetApp.openById(ID_PADRON_NUBE);
    var sh = ss.getSheetByName("_HISTORIAL_ENFERMERIA_ATENCIONES") || ss.getSheetByName("_HISTORIAL_ATENCIONES_ENFERMERIA");
    if (!sh || sh.getLastRow() < 2) {
      return {
        exito: true,
        encontrado: false,
        sigueEnEnfermeria: false,
        mensaje: "No hay registros de atenciones médicas hoy en Enfermería."
      };
    }

    var data = sh.getDataRange().getValues();
    var critNorm = normalizarTexto(nombreEstudiante);
    var match = null;

    // Buscar de más reciente a más antiguo
    for (var i = data.length - 1; i >= 1; i--) {
      var row = data[i];
      var fIso = String(row[1] || "").trim();
      if (fIso === hoyIso) {
        var est = String(row[6] || "").trim();
        var ci = String(row[7] || "").trim();
        var estNorm = normalizarTexto(est);
        var ciNorm = normalizarTexto(ci);

        if (estNorm && (estNorm === critNorm || estNorm.indexOf(critNorm) !== -1 || critNorm.indexOf(estNorm) !== -1 || (ciNorm && ciNorm === critNorm))) {
          var salioRaw = String(row[13] || "").toUpperCase().trim();
          var salio = (salioRaw === "SÍ" || salioRaw === "SI" || salioRaw === "TRUE");
          match = {
            idAtencion: String(row[0] || ""),
            horaIngreso: String(row[3] || ""),
            turno: String(row[4] || ""),
            curso: String(row[5] || ""),
            estudiante: est,
            destinoFinal: String(row[12] || "En reposo en camilla"),
            salio: salio,
            horaSalida: String(row[14] || ""),
            enfermero: String(row[16] || "Enfermería CBSC")
          };
          break;
        }
      }
    }

    if (!match) {
      return {
        exito: true,
        encontrado: false,
        sigueEnEnfermeria: false,
        mensaje: "El estudiante " + nombreEstudiante + " no registra ingreso a Enfermería el día de hoy."
      };
    }

    var sigue = !match.salio;
    var mensajeDetalle = "";
    if (sigue) {
      mensajeDetalle = "El estudiante " + match.estudiante + " SIGUE EN ENFERMERÍA (Ingresó a las " + (match.horaIngreso || "--:--") + "). Destino actual: " + (match.destinoFinal || "En reposo en camilla") + ".";
    } else {
      mensajeDetalle = "El estudiante " + match.estudiante + " YA SALIÓ de Enfermería a las " + (match.horaSalida || "--:--") + ". Destino registrado: " + (match.destinoFinal || "Regresó al aula") + ".";
    }

    return {
      exito: true,
      encontrado: true,
      sigueEnEnfermeria: sigue,
      salio: match.salio,
      estudiante: match.estudiante,
      curso: match.curso,
      horaIngreso: match.horaIngreso,
      horaSalida: match.horaSalida,
      destinoFinal: match.destinoFinal,
      enfermero: match.enfermero,
      mensaje: mensajeDetalle
    };
  } catch(e) {
    console.warn("Aviso consultarEstudianteSigueEnEnfermeria: " + e.message);
    return { exito: false, error: e.message };
  }
}

