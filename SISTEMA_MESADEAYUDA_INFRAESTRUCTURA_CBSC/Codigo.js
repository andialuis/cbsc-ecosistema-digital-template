function obtenerGestionHelpdesk_() {
  return (typeof CBSC_ObtenerGestionActiva === 'function') ? CBSC_ObtenerGestionActiva() : '2027';
}
/**
 * ============================================================================
 * COLEGIO BRITÁNICO SANTA CRUZ - MESA DE AYUDA DE INFRAESTRUCTURA Y AULA DIGITAL
 * ============================================================================
 * Gestión de Tickets para Intendencia, Mantenimiento y Soporte Técnico TIC
 * Sede Santa Cruz de la Sierra, Bolivia · Zona Horaria: America/La_Paz (UTC-4)
 * Estándar de Gestión de Calidad ISO 9001:2015 & Seguridad Escolar
 * ============================================================================
 */

var CONFIG_HELPDESK = {
  INSTITUCION: "Colegio Británico Santa Cruz",
  GESTION: obtenerGestionHelpdesk_(),
  TIMEZONE: "America/La_Paz",
  PADRON_ID: "TU_GOOGLE_ID_AQUI",
  HOJA_TICKETS: "_HELPDESK_TICKETS_" + obtenerGestionHelpdesk_(),
  DRIVE_FOLDER_NAME: "CBSC_Evidencias_Helpdesk_" + obtenerGestionHelpdesk_(),
  NOTIF_EMAILS: [
    "personal.85@tu-colegio.edu.bo",
    "sistemas@tu-colegio.edu.bo",
    "personal.05@tu-colegio.edu.bo"
  ]
};

/**
 * Servidor WebApp principal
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
        "Mesa de Ayuda & Infraestructura CBSC",
        "Para reportar tickets o consultar soporte técnico, debes conectar tu cuenta institucional @tu-colegio.edu.bo.",
        emailSesion
      );
    }
  }

  var template = HtmlService.createTemplateFromFile("HelpdeskApp");
  template.tabParam = p.tab || p.page || "reportar";
  return template.evaluate()
    .setTitle("CBSC — Mesa de Ayuda de Infraestructura & Soporte TIC")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0");
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Obtiene o crea la carpeta de Drive para almacenar fotos de evidencias de tickets
 */
function obtenerCarpetaEvidencias_() {
  try {
    var folders = DriveApp.getFoldersByName(CONFIG_HELPDESK.DRIVE_FOLDER_NAME);
    if (folders.hasNext()) {
      return folders.next();
    }
    var newFolder = DriveApp.createFolder(CONFIG_HELPDESK.DRIVE_FOLDER_NAME);
    newFolder.setDescription("Almacenamiento de fotos de incidencias de infraestructura y tecnología CBSC " + obtenerGestionHelpdesk_());
    return newFolder;
  } catch(e) {
    console.warn("No se pudo obtener/crear carpeta Drive: " + e.message);
    return null;
  }
}

/**
 * Asegura la existencia de la hoja maestra de Tickets con sus encabezados oficiales
 */
function asegurarHojasHelpdesk_() {
  try {
    var ss = SpreadsheetApp.openById(CONFIG_HELPDESK.PADRON_ID);
    var shTickets = ss.getSheetByName(CONFIG_HELPDESK.HOJA_TICKETS);
    
    if (!shTickets) {
      shTickets = ss.insertSheet(CONFIG_HELPDESK.HOJA_TICKETS);
      var cabeceras = [
        "ID_TICKET", "FECHA_REPORTE", "HORA_REPORTE", "UBICACION_AULA", "CATEGORIA",
        "PRIORIDAD", "DESCRIPCION_PROBLEMA", "FOTO_EVIDENCIA_URL", "REPORTADO_POR_NOMBRE",
        "REPORTADO_POR_EMAIL", "ESTADO", "TECNICO_ASIGNADO", "FECHA_SOLUCION",
        "OBSERVACIONES_SOLUCION", "TIEMPO_RESOLUCION_HORAS", "FECHA_CREACION"
      ];
      shTickets.appendRow(cabeceras);
      shTickets.getRange(1, 1, 1, cabeceras.length)
        .setBackground("#0A2540")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");
      shTickets.setFrozenRows(1);
    }

    return { ss: ss, shTickets: shTickets };
  } catch(e) {
    console.warn("Error asegurando hoja Helpdesk: " + e.message);
    return null;
  }
}

/**
 * Carga los datos iniciales para la aplicación web
 */
function obtenerDatosIniciales() {
  try {
    var email = Session.getActiveUser().getEmail() || "personal.32@tu-colegio.edu.bo";
    var hojas = asegurarHojasHelpdesk_();
    if (!hojas) throw new Error("No se pudo conectar con la base de datos central.");

    var ahora = new Date();
    var hoyIso = Utilities.formatDate(ahora, CONFIG_HELPDESK.TIMEZONE, "yyyy-MM-dd");

    // Determinar rol del usuario
    var rol = "DOCENTE";
    if (email.indexOf("admin") !== -1 || email.indexOf("rcrd") !== -1 || email.indexOf("admin.demo") !== -1) {
      rol = "SUPER_ADMIN";
    } else if (email.indexOf("intendencia") !== -1 || email.indexOf("mantenimiento") !== -1 || email.indexOf("sistemas") !== -1) {
      rol = "INTENDENCIA_TIC";
    }

    var tickets = [];
    var data = hojas.shTickets.getDataRange().getValues();
    if (data.length > 1) {
      for (var i = 1; i < data.length; i++) {
        var r = data[i];
        if (!r[0]) continue;
        tickets.push({
          id: String(r[0]),
          fecha: String(r[1]),
          hora: String(r[2]),
          ubicacion: String(r[3]),
          categoria: String(r[4]),
          prioridad: String(r[5]),
          descripcion: String(r[6]),
          fotoUrl: String(r[7] || ""),
          reportadoPor: String(r[8]),
          reportadoEmail: String(r[9]),
          estado: String(r[10]),
          tecnico: String(r[11] || "Sin asignar"),
          fechaSolucion: String(r[12] || ""),
          observaciones: String(r[13] || ""),
          horasResolucion: String(r[14] || "")
        });
      }
    }

    // Listas preconfiguradas institucionales
    var categorias = [
      { id: "TIC", nombre: "Tecnología / Data Display / Audio / Red Wi-Fi", icono: "fa-tv" },
      { id: "CLIMA", nombre: "Aire Acondicionado / Climatización", icono: "fa-snowflake" },
      { id: "ELECTRICO", nombre: "Electricidad, Focos & Tomas de Corriente", icono: "fa-bolt" },
      { id: "MOBILIARIO", nombre: "Pupitres, Pizarras & Mobiliario de Aula", icono: "fa-chair" },
      { id: "PLOMERIA", nombre: "Plomería, Baños & Grifos de Agua", icono: "fa-faucet" },
      { id: "CERRAJERIA", nombre: "Cerrajería, Puertas, Ventanas & Chapas", icono: "fa-key" },
      { id: "LIMPIEZA", nombre: "Limpieza Urgente / Aseo Especial", icono: "fa-broom" },
      { id: "INFRA", nombre: "Infraestructura General / Pintura / Goteras", icono: "fa-building" }
    ];

    var ubicaciones = [
      "Aula 101 - Primaria TM", "Aula 102 - Primaria TM", "Aula 103 - Primaria TM", "Aula 104 - Primaria TM",
      "Aula 201 - Secundaria", "Aula 202 - Secundaria", "Aula 203 - Secundaria", "Aula 204 - Secundaria",
      "Laboratorio de Ciencias", "Laboratorio de Computación / TIC", "Biblioteca Central",
      "Gimnasio & Polideportivo", "Canchas de Fútbol / Césped", "Comedor & Cafetería",
      "Baños de Primaria", "Baños de Secundaria", "Área Administrativa & Dirección",
      "Portería & Acceso Principal", "Patio Central & Pasillos"
    ];

    return {
      exito: true,
      usuario: {
        email: email,
        nombre: email.split("@")[0].replace(/[._]/g, " ").toUpperCase(),
        rol: rol
      },
      fechaHoy: hoyIso,
      tickets: tickets.reverse(),
      categorias: categorias,
      ubicaciones: ubicaciones
    };
  } catch(error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Registra un nuevo ticket de soporte con foto opcional en Drive
 */
function crearTicket(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(12000);
    if (!payload || !payload.ubicacion || !payload.categoria || !payload.descripcion) {
      throw new Error("Ubicación, categoría y descripción son campos obligatorios.");
    }

    var hojas = asegurarHojasHelpdesk_();
    if (!hojas) throw new Error("No se pudo conectar a la base de datos.");

    var ahora = new Date();
    var email = Session.getActiveUser().getEmail() || "personal.32@tu-colegio.edu.bo";
    var correlativo = Utilities.formatDate(ahora, CONFIG_HELPDESK.TIMEZONE, "yyyyMMdd-HHmmss");
    var idTicket = "TCK-" + correlativo;

    // Procesar foto de evidencia si existe
    var fotoUrl = "";
    if (payload.fotoBase64 && payload.fotoBase64.indexOf(",") !== -1) {
      try {
        var parts = payload.fotoBase64.split(",");
        var mimeMatch = parts[0].match(/:(.*?);/);
        var mimeType = (mimeMatch && mimeMatch[1]) || "image/jpeg";
        var bytes = Utilities.base64Decode(parts[1]);
        var blob = Utilities.newBlob(bytes, mimeType, idTicket + "_evidencia.jpg");
        var folder = obtenerCarpetaEvidencias_();
        if (folder) {
          var file = folder.createFile(blob);
          file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
          fotoUrl = file.getUrl();
        }
      } catch(eFoto) {
        console.warn("No se pudo guardar la fotografía: " + eFoto.message);
      }
    }

    var fechaHoy = Utilities.formatDate(ahora, CONFIG_HELPDESK.TIMEZONE, "yyyy-MM-dd");
    var horaActual = Utilities.formatDate(ahora, CONFIG_HELPDESK.TIMEZONE, "HH:mm");

    hojas.shTickets.appendRow([
      idTicket,
      fechaHoy,
      horaActual,
      payload.ubicacion,
      payload.categoria,
      payload.prioridad || "MEDIA",
      payload.descripcion.trim(),
      fotoUrl,
      payload.reportadoPor || email.split("@")[0].toUpperCase(),
      email,
      "PENDIENTE",
      "Por Asignar",
      "",
      "",
      "",
      Utilities.formatDate(ahora, CONFIG_HELPDESK.TIMEZONE, "yyyy-MM-dd HH:mm:ss")
    ]);

    // Enviar notificación por correo a intendencia si la prioridad es alta o crítica
    try {
      if (payload.prioridad === "CRÍTICA_AULA_PARALIZADA" || payload.prioridad === "ALTA") {
        var asunto = "🚨 [HELPDESK " + payload.prioridad + "] " + payload.ubicacion + " — " + payload.categoria;
        var cuerpoHtml = '<div style="font-family:Arial,sans-serif;max-width:600px;border:1px solid #E2E8F0;border-radius:12px;padding:20px;">' +
          '<h2 style="color:#0A2540;margin-top:0;">Colegio Británico Santa Cruz — Alerta de Helpdesk</h2>' +
          '<p>Se ha registrado un ticket de alta prioridad que requiere atención inmediata:</p>' +
          '<ul>' +
          '<li><strong>Ticket:</strong> ' + idTicket + '</li>' +
          '<li><strong>Ubicación:</strong> ' + payload.ubicacion + '</li>' +
          '<li><strong>Categoría:</strong> ' + payload.categoria + '</li>' +
          '<li><strong>Reportado por:</strong> ' + email + '</li>' +
          '<li><strong>Descripción:</strong> ' + payload.descripcion + '</li>' +
          '</ul>' +
          (fotoUrl ? '<p><a href="' + fotoUrl + '" style="background:#D4AF37;color:#0A2540;padding:8px 16px;text-decoration:none;border-radius:6px;font-weight:bold;">Ver Fotografía de Evidencia</a></p>' : '') +
          '</div>';
        
        CONFIG_HELPDESK.NOTIF_EMAILS.forEach(function(dest) {
          try {
            GmailApp.sendEmail(dest, asunto, payload.descripcion, { htmlBody: cuerpoHtml, name: "CBSC Mesa de Ayuda" });
          } catch(eEm) {}
        });
      }
    } catch(eNotif) {}

    return {
      exito: true,
      idTicket: idTicket,
      mensaje: "Ticket " + idTicket + " registrado y despachado al equipo de soporte.",
      fotoUrl: fotoUrl
    };
  } catch(error) {
    return { exito: false, error: error.toString() };
  } finally {
    try { lock.releaseLock(); } catch(eL) {}
  }
}

/**
 * Actualiza el estado y resolución de un ticket existente
 */
function actualizarEstadoTicket(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(12000);
    if (!payload || !payload.idTicket || !payload.nuevoEstado) {
      throw new Error("Se requiere el ID del ticket y el nuevo estado.");
    }

    var hojas = asegurarHojasHelpdesk_();
    if (!hojas) throw new Error("No se pudo conectar a la base de datos.");

    var ahora = new Date();
    var email = Session.getActiveUser().getEmail() || "personal.85@tu-colegio.edu.bo";
    var fechaHoy = Utilities.formatDate(ahora, CONFIG_HELPDESK.TIMEZONE, "yyyy-MM-dd HH:mm");

    var data = hojas.shTickets.getDataRange().getValues();
    var encontrado = false;
    var emailReportante = "";
    var ubicacion = "";
    var desc = "";

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(payload.idTicket)) {
        var fila = i + 1;
        emailReportante = String(data[i][9]);
        ubicacion = String(data[i][3]);
        desc = String(data[i][6]);

        hojas.shTickets.getRange(fila, 11).setValue(payload.nuevoEstado); // ESTADO
        if (payload.tecnico) hojas.shTickets.getRange(fila, 12).setValue(payload.tecnico);
        if (payload.nuevoEstado === "RESUELTO") {
          hojas.shTickets.getRange(fila, 13).setValue(fechaHoy); // FECHA_SOLUCION
          if (payload.observaciones) hojas.shTickets.getRange(fila, 14).setValue(payload.observaciones);
          if (payload.horasResolucion) hojas.shTickets.getRange(fila, 15).setValue(payload.horasResolucion);
        }
        encontrado = true;
        break;
      }
    }

    if (!encontrado) throw new Error("No se encontró el ticket " + payload.idTicket);

    // Si se resolvió, notificar al solicitante
    if (payload.nuevoEstado === "RESUELTO" && emailReportante && emailReportante.indexOf("@") !== -1) {
      try {
        var asuntoResuelto = "✅ [HELPDESK RESUELTO] Tu ticket " + payload.idTicket + " en " + ubicacion + " ha sido solucionado";
        var cuerpoHtmlSol = '<div style="font-family:Arial,sans-serif;max-width:600px;border:1px solid #E2E8F0;border-radius:12px;padding:20px;">' +
          '<h2 style="color:#0A2540;margin-top:0;">Colegio Británico Santa Cruz — Ticket Solucionado</h2>' +
          '<p>El equipo de Intendencia / Soporte TIC ha completado la atención de tu incidencia:</p>' +
          '<ul>' +
          '<li><strong>Ticket:</strong> ' + payload.idTicket + '</li>' +
          '<li><strong>Ubicación:</strong> ' + ubicacion + '</li>' +
          '<li><strong>Técnico / Responsable:</strong> ' + (payload.tecnico || email) + '</li>' +
          '<li><strong>Observaciones de Solución:</strong> ' + (payload.observaciones || "Incidencia atendida exitosamente.") + '</li>' +
          '</ul>' +
          '<p style="font-size:0.85rem;color:#64748B;">Gracias por contribuir al mantenimiento y excelencia de nuestro campus escolar.</p>' +
          '</div>';
        GmailApp.sendEmail(emailReportante, asuntoResuelto, "Ticket solucionado", { htmlBody: cuerpoHtmlSol, name: "CBSC Mesa de Ayuda" });
      } catch(eNotif) {}
    }

    return {
      exito: true,
      mensaje: "Ticket " + payload.idTicket + " actualizado a " + payload.nuevoEstado
    };
  } catch(error) {
    return { exito: false, error: error.toString() };
  } finally {
    try { lock.releaseLock(); } catch(eL) {}
  }
}
