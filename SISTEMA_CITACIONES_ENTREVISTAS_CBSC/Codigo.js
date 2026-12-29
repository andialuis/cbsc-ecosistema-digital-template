function obtenerGestionCit_() {
  return (typeof CBSC_ObtenerGestionActiva === 'function') ? CBSC_ObtenerGestionActiva() : '2027';
}
/**
 * ============================================================================
 * COLEGIO BRITÁNICO SANTA CRUZ - SISTEMA DE CITACIONES Y ENTREVISTAS FAMILIARES
 * ============================================================================
 * Gestión Integral de Entrevistas a Padres de Familia, Tutorías y Gabinete
 * Sede Santa Cruz de la Sierra, Bolivia &middot; Zona Horaria: America/La_Paz (UTC-4)
 * Marco Legal: Ley 548 (Código Niña, Niño y Adolescente) & ISO 9001:2015
 * ============================================================================
 */

var CONFIG_CITACIONES = {
  INSTITUCION: "Colegio Británico Santa Cruz",
  GESTION: obtenerGestionCit_(),
  TIMEZONE: "America/La_Paz",
  PADRON_ID: "TU_GOOGLE_ID_AQUI",
  HOJA_CITACIONES: "_CITACIONES_ENTREVISTAS_" + obtenerGestionCit_(),
  HOJA_MINUTAS: "_MINUTAS_ACUERDOS_FAMILIAS_" + obtenerGestionCit_(),
  HOJA_ARCHIVO_DOCENTE: "_ARCHIVO_DOCENTE_AGENDA_" + obtenerGestionCit_(),
  HOJA_FILE_ESTUDIANTE: "_FILE_ESTUDIANTE_AGENDA_" + obtenerGestionCit_(),
  CARPETA_RAIZ_DRIVE: "CBSC_CITACIONES_AGENDA_ESCOLAR_" + obtenerGestionCit_()
};

/**
 * Servidor WebApp principal
 */
function doGet(e) {
  var p = (e && e.parameter) || {};
  var modoPantalla = (p.modo === "pantalla" || p.tab === "pantalla" || p.page === "pantalla" || p.view === "tv" || p.tv === "1");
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

  // Si NO está en modo Pantalla TV (Kiosco de Sala de Espera), validar dominio institucional
  if (!modoPantalla && (!emailSesion || (!esDominioInstitucional && !esSuperAdmin))) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        "Portal de Citaciones & Entrevistas Familiares",
        "Para acceder a la gestión de citaciones y entrevistas familiares, debes conectar tu cuenta institucional @tu-colegio.edu.bo.",
        emailSesion
      );
    }
  }

  var template = HtmlService.createTemplateFromFile("CitacionesApp");
  template.tabParam = modoPantalla ? "pantalla" : (p.tab || p.page || p.view || "agenda");
  template.modoPantalla = modoPantalla ? "1" : "";
  return template.evaluate()
    .setTitle(modoPantalla ? "CBSC — Pantalla de Turnos · Sala de Espera" : "CBSC — Portal de Citaciones & Entrevistas Familiares")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover");
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Genera un código de turno corto estilo banco según el área y orden (ej. A-01, G-02, D-03)
 */
function generarCodigoTurnoBanco_(area, motivo, indice) {
  var texto = (String(area || "") + " " + String(motivo || "")).toUpperCase();
  var prefijo = "C"; // Citación General
  if (texto.indexOf("GABINETE") !== -1 || texto.indexOf("PSICOL") !== -1) prefijo = "G";
  else if (texto.indexOf("DIRECC") !== -1) prefijo = "D";
  else if (texto.indexOf("CONVIVENCIA") !== -1 || texto.indexOf("548") !== -1) prefijo = "B";
  else if (texto.indexOf("ACAD") !== -1 || texto.indexOf("DOCENCIA") !== -1) prefijo = "A";
  var num = (indice < 10 ? "0" : "") + indice;
  return prefijo + "-" + num;
}

/**
 * Asegura la existencia de las hojas maestras con encabezados institucionales
 */
function asegurarHojasCitaciones_() {
  try {
    var ss = SpreadsheetApp.openById(CONFIG_CITACIONES.PADRON_ID);
    
    // 1. Hoja de Citaciones Programadas
    var shCit = ss.getSheetByName(CONFIG_CITACIONES.HOJA_CITACIONES);
    if (!shCit) {
      shCit = ss.insertSheet(CONFIG_CITACIONES.HOJA_CITACIONES);
      var cabecerasCit = [
        "ID_CITACION", "FECHA_CITA", "HORA_INICIO", "HORA_FIN", "MODALIDAD",
        "ESTUDIANTE", "CURSO", "CI_ESTUDIANTE", "TUTOR_NOMBRE", "TUTOR_TELEFONO", "TUTOR_EMAIL",
        "DOCENTE_NOMBRE", "DOCENTE_EMAIL", "AREA_SOLICITANTE", "MOTIVO_CATEGORIA",
        "DESCRIPCION_OBJETIVO", "ENLACE_MEET", "ESTADO", "FECHA_CREACION", "CREADO_POR",
        "CODIGO_TURNO", "SALA_VENTANILLA",
        "ORIGEN_REGISTRO", "TRANSCRIPCION_AGENDA", "URL_EVIDENCIA_DRIVE", "HASH_EVIDENCIA_SHA256"
      ];
      shCit.appendRow(cabecerasCit);
      shCit.getRange(1, 1, 1, cabecerasCit.length)
        .setBackground("#0A2540")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");
      shCit.setFrozenRows(1);
    } else {
      var lastCol = shCit.getLastColumn();
      if (lastCol >= 20 && lastCol < 22) {
        shCit.getRange(1, 21, 1, 2).setValues([["CODIGO_TURNO", "SALA_VENTANILLA"]])
          .setBackground("#0A2540")
          .setFontColor("#FFFFFF")
          .setFontWeight("bold");
        lastCol = 22;
      }
      if (lastCol >= 22 && lastCol < 26) {
        shCit.getRange(1, 23, 1, 4).setValues([["ORIGEN_REGISTRO", "TRANSCRIPCION_AGENDA", "URL_EVIDENCIA_DRIVE", "HASH_EVIDENCIA_SHA256"]])
          .setBackground("#0A2540")
          .setFontColor("#FFFFFF")
          .setFontWeight("bold");
      }
    }

    // 2. Hoja de Minutas y Acuerdos
    var shMin = ss.getSheetByName(CONFIG_CITACIONES.HOJA_MINUTAS);
    if (!shMin) {
      shMin = ss.insertSheet(CONFIG_CITACIONES.HOJA_MINUTAS);
      var cabecerasMin = [
        "ID_MINUTA", "ID_CITACION", "FECHA_REUNION", "ESTUDIANTE", "CURSO",
        "ASISTIERON_TUTORES", "DOCENTES_PRESENTES", "TEMAS_TRATADOS",
        "ACUERDOS_FAMILIA", "COMPROMISOS_COLEGIO", "FECHA_SEGUIMIENTO",
        "ESTADO_CASO", "REGISTRADO_POR", "FECHA_REGISTRO", "HASH_SHA256"
      ];
      shMin.appendRow(cabecerasMin);
      shMin.getRange(1, 1, 1, cabecerasMin.length)
        .setBackground("#0A2540")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");
      shMin.setFrozenRows(1);
    }

    // 3. Hoja de Archivo Personal del Maestro (Citaciones Escaneadas de Agenda Impresa)
    var shArcDoc = ss.getSheetByName(CONFIG_CITACIONES.HOJA_ARCHIVO_DOCENTE);
    if (!shArcDoc) {
      shArcDoc = ss.insertSheet(CONFIG_CITACIONES.HOJA_ARCHIVO_DOCENTE);
      var cabecerasArcDoc = [
        "ID_ARCHIVO_DOCENTE", "ID_CITACION", "FECHA_ESCANEO", "DOCENTE_EMAIL", "DOCENTE_NOMBRE",
        "ESTUDIANTE", "CURSO", "CI_ESTUDIANTE", "TUTOR_NOMBRE", "FECHA_CITA", "HORA_CITA",
        "MOTIVO_CATEGORIA", "TRANSCRIPCION_MANUSCRITO", "ESTADO_FIRMA_PADRES",
        "URL_IMAGEN_DRIVE", "URL_CARPETA_DOCENTE", "MINIATURA_BASE64", "HASH_SHA256"
      ];
      shArcDoc.appendRow(cabecerasArcDoc);
      shArcDoc.getRange(1, 1, 1, cabecerasArcDoc.length)
        .setBackground("#0A2540")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");
      shArcDoc.setFrozenRows(1);
    }

    // 4. Hoja de File Digital del Estudiante (Evidencias de Citaciones en Agenda Escolar)
    var shFileEst = ss.getSheetByName(CONFIG_CITACIONES.HOJA_FILE_ESTUDIANTE);
    if (!shFileEst) {
      shFileEst = ss.insertSheet(CONFIG_CITACIONES.HOJA_FILE_ESTUDIANTE);
      var cabecerasFileEst = [
        "ID_REGISTRO_FILE", "ID_CITACION", "FECHA_REGISTRO", "ESTUDIANTE", "CURSO", "CI_ESTUDIANTE",
        "DOCENTE_EMISOR", "DOCENTE_EMAIL", "TIPO_DOCUMENTO", "FECHA_CITACION", "HORA_CITACION",
        "MOTIVO_CATEGORIA", "TRANSCRIPCION_MANUSCRITO", "ESTADO_FIRMA_PADRES",
        "URL_EVIDENCIA_DRIVE", "URL_CARPETA_ESTUDIANTE", "MINIATURA_BASE64", "HASH_SHA256"
      ];
      shFileEst.appendRow(cabecerasFileEst);
      shFileEst.getRange(1, 1, 1, cabecerasFileEst.length)
        .setBackground("#0A2540")
        .setFontColor("#FFFFFF")
        .setFontWeight("bold");
      shFileEst.setFrozenRows(1);
    }

    return { ss: ss, shCit: shCit, shMin: shMin, shArcDoc: shArcDoc, shFileEst: shFileEst };
  } catch(e) {
    console.warn("Error asegurando hojas de citaciones: " + e.message);
    return null;
  }
}

/**
 * Normaliza una celda de fecha o hora de Google Sheets a string limpio
 */
function normalizarFechaCeldaCit_(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, CONFIG_CITACIONES.TIMEZONE, "yyyy-MM-dd");
  }
  var s = String(val).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.substring(0, 10);
  return s;
}

function normalizarHoraCeldaCit_(val) {
  if (!val) return "";
  if (Object.prototype.toString.call(val) === "[object Date]" && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, CONFIG_CITACIONES.TIMEZONE, "HH:mm");
  }
  var s = String(val).trim();
  if (/^\d{1,2}:\d{2}/.test(s)) return s.substring(0, 5);
  return s;
}

/**
 * Calcula un hash SHA-256 institucional en formato hexadecimal mayúsculas
 */
function calcularSha256HexCit_(cadena) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(cadena || ""), Utilities.Charset.UTF_8);
  return digest.map(function(b) {
    var h = (b < 0 ? b + 256 : b).toString(16);
    return h.length === 1 ? "0" + h : h;
  }).join("").toUpperCase();
}

/**
 * Carga los datos iniciales para la aplicación web
 */
function obtenerDatosIniciales() {
  try {
    var email = "";
    try { email = Session.getActiveUser().getEmail(); } catch(eS) {}
    email = email || "docente@tu-colegio.edu.bo";
    var hojas = asegurarHojasCitaciones_();
    if (!hojas) throw new Error("No se pudo conectar con la base de datos central.");

    var ahora = new Date();
    var hoyIso = Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyy-MM-dd");
    var urlApp = "";
    try { urlApp = ScriptApp.getService().getUrl(); } catch(eUrl) {}

    // 1. Leer Citaciones
    var citaciones = [];
    var contadoresPorFecha = {};
    var dataCit = hojas.shCit.getDataRange().getValues();
    if (dataCit.length > 1) {
      for (var i = 1; i < dataCit.length; i++) {
        var r = dataCit[i];
        if (!r[0]) continue;
        var fCita = normalizarFechaCeldaCit_(r[1]);
        var hIni = normalizarHoraCeldaCit_(r[2]);
        var hFin = normalizarHoraCeldaCit_(r[3]);
        contadoresPorFecha[fCita] = (contadoresPorFecha[fCita] || 0) + 1;
        var codTurno = String(r[20] || "").trim();
        if (!codTurno) {
          codTurno = generarCodigoTurnoBanco_(r[13], r[14], contadoresPorFecha[fCita]);
        }
        var salaVent = String(r[21] || "").trim();
        if (!salaVent) {
          var modStr = String(r[4] || "").toLowerCase();
          if (modStr.indexOf("virtual") !== -1) salaVent = "Sala Virtual Meet";
          else if (String(r[14] || "").toLowerCase().indexOf("gabinete") !== -1) salaVent = "Gabinete Psicológico";
          else salaVent = "Sala de Entrevistas 1";
        }
        citaciones.push({
          id: String(r[0]),
          fechaCita: fCita,
          horaInicio: hIni,
          horaFin: hFin,
          modalidad: String(r[4] || ""),
          estudiante: String(r[5] || ""),
          curso: String(r[6] || ""),
          ci: String(r[7] || ""),
          tutorNombre: String(r[8] || ""),
          tutorTelefono: String(r[9] || ""),
          tutorEmail: String(r[10] || ""),
          docente: String(r[11] || ""),
          docenteEmail: String(r[12] || ""),
          area: String(r[13] || ""),
          motivo: String(r[14] || ""),
          descripcion: String(r[15] || ""),
          enlaceMeet: String(r[16] || ""),
          estado: String(r[17] || "PROGRAMADA"),
          fechaCreacion: String(r[18] || ""),
          codigoTurno: codTurno,
          salaAtencion: salaVent,
          origenRegistro: String(r[22] || "REGISTRO_DIGITAL"),
          transcripcionAgenda: String(r[23] || ""),
          urlEvidenciaDrive: String(r[24] || ""),
          hashEvidencia: String(r[25] || "")
        });
      }
    }

    // 2. Leer nómina completa de estudiantes desde Hoja1 del Padrón Central para autocompletado
    var estudiantes = [];
    var cursosSet = {};
    try {
      var shAlumnos = hojas.ss.getSheetByName("ESTUDIANTES_ACTIVOS") || hojas.ss.getSheetByName("Hoja1") || hojas.ss.getSheets()[0];
      var dataAlumnos = shAlumnos.getDataRange().getValues();
      if (dataAlumnos.length > 1) {
        var colsPad = (typeof CBSC_DetectarColumnasPadronHoja1_ === "function")
          ? CBSC_DetectarColumnasPadronHoja1_(dataAlumnos[0])
          : null;

        for (var a = 1; a < dataAlumnos.length; a++) {
          var fa = dataAlumnos[a];
          var infoAlu = (colsPad && typeof CBSC_ExtraerFilaPadronHoja1_ === "function")
            ? CBSC_ExtraerFilaPadronHoja1_(fa, colsPad)
            : {
                codigo: String(fa[1] || "").trim(),
                ci: String(fa[6] || fa[1] || "").trim(),
                nombreCompleto: (String(fa[2] || "") + " " + String(fa[3] || "") + " " + String(fa[4] || "")).replace(/\s+/g, " ").trim(),
                curso: String(fa[0] || "").trim(),
                tutor: "",
                telefono: ""
              };
          if (!infoAlu.nombreCompleto) continue;
          var cur = infoAlu.curso || "";
          if (cur) cursosSet[cur] = true;
          var tutCur = (typeof CBSC_ObtenerTutorCursoTexto_ === "function" && cur)
            ? CBSC_ObtenerTutorCursoTexto_(cur)
            : "Pendiente de registrar";
          estudiantes.push({
            nombre: infoAlu.nombreCompleto,
            curso: cur,
            ci: infoAlu.ci || infoAlu.codigo || "",
            tutor: infoAlu.tutor || "",
            tutorCurso: tutCur,
            telefono: infoAlu.telefono || ""
          });
        }
      }
    } catch(eEst) {
      console.warn("Lectura de estudiantes para autocompletado: " + eEst.message);
    }

    // 3. Leer Archivo Personal del Docente (Citaciones Escaneadas de Agenda)
    var archivoDocente = [];
    try {
      var resArc = obtenerArchivoPersonalDocente("");
      if (resArc && resArc.exito && resArc.registros) {
        archivoDocente = resArc.registros;
      }
    } catch(eArc) {}

    var ultimoLlamado = null;
    try {
      var rawLlamado = PropertiesService.getScriptProperties().getProperty("CBSC_ULTIMO_LLAMADO_TV");
      if (rawLlamado) ultimoLlamado = JSON.parse(rawLlamado);
    } catch(eLl) {}

    var esAdmin = (email.indexOf("admin") !== -1 || email.indexOf("rcrd") !== -1 || email.indexOf("directivo.demo") !== -1 || email.indexOf("admin.demo") !== -1 || email.indexOf("direccion") !== -1);

    var tutoresPorCurso = {};
    try {
      if (typeof CBSC_ObtenerResumenTutoresSimple_ === "function") {
        tutoresPorCurso = CBSC_ObtenerResumenTutoresSimple_(false);
      }
    } catch (eTutMap) {}

    return {
      exito: true,
      urlApp: urlApp,
      usuario: {
        email: email,
        nombre: email.split("@")[0].replace(/[._]/g, " ").toUpperCase(),
        rol: esAdmin ? "SUPER_ADMIN" : "DOCENTE"
      },
      fechaHoy: hoyIso,
      ultimoLlamado: ultimoLlamado,
      citaciones: citaciones.reverse(),
      archivoDocente: archivoDocente,
      estudiantes: estudiantes,
      cursos: Object.keys(cursosSet).sort(),
      tutoresPorCurso: tutoresPorCurso,
      salasDisponibles: [
        "Sala de Entrevistas 1",
        "Sala de Entrevistas 2",
        "Gabinete Psicológico",
        "Dirección General",
        "Coordinación Primaria",
        "Coordinación Secundaria",
        "Recepción / Secretaría",
        "Aula de Tutoría",
        "Sala Virtual Meet"
      ],
      motivos: [
        "Acompañamiento Académico & Avance",
        "Compromiso de Convivencia (Ley 548)",
        "Orientación Gabinete Psicológico",
        "Felicitación & Destacada Participación",
        "Seguimiento de Asistencia / Puntualidad",
        "Entrevista a Solicitud de la Familia"
      ],
      modalidades: [
        "Presencial en Campus Escolar",
        "Virtual por Google Meet",
        "Llamada Telefónica Formal"
      ]
    };
  } catch(error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Obtiene o crea una subcarpeta dentro de un Folder de Google Drive
 */
function obtenerOCrearSubcarpetaCit_(parentFolder, nombreCarpeta) {
  var nombreLimpio = String(nombreCarpeta || "SIN_CLASIFICAR").replace(/[\\/:*?"<>|]/g, "_").trim();
  var iter = parentFolder.getFoldersByName(nombreLimpio);
  if (iter.hasNext()) return iter.next();
  return parentFolder.createFolder(nombreLimpio);
}

/**
 * Guarda la imagen escaneada de la agenda impresa tanto en la carpeta del Archivo Personal del Docente
 * como en la carpeta del File Digital del Estudiante en Google Drive.
 */
function guardarEvidenciaAgendaEnDriveDoble_(imagenBase64, mimeType, infoMeta) {
  try {
    if (!imagenBase64) return { exito: false };
    var cleanB64 = String(imagenBase64).replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
    var bytes = Utilities.base64Decode(cleanB64);
    var mime = mimeType || "image/jpeg";
    var ext = mime.indexOf("png") !== -1 ? ".png" : ".jpg";

    var nombreArchivo = "AGENDA_" + (infoMeta.fechaCita || CONFIG_CITACIONES.GESTION) + "_" +
      String(infoMeta.curso || "CURSO").replace(/[^a-zA-Z0-9]/g, "_") + "_" +
      String(infoMeta.estudiante || "ESTUDIANTE").replace(/[^a-zA-Z0-9]/g, "_").substring(0, 28) + "_" +
      (infoMeta.idCitacion || "CIT") + ext;

    var blob = Utilities.newBlob(bytes, mime, nombreArchivo);

    // 1. Carpeta Raíz del Sistema de Citaciones en Agenda Escolar
    var rootIter = DriveApp.getFoldersByName(CONFIG_CITACIONES.CARPETA_RAIZ_DRIVE);
    var rootFolder = rootIter.hasNext() ? rootIter.next() : DriveApp.createFolder(CONFIG_CITACIONES.CARPETA_RAIZ_DRIVE);

    // 2. Rama A: ARCHIVO PERSONAL DEL MAESTRO (ARCHIVO_PERSONAL_DOCENTES / [DOCENTE])
    var folderRaizDocentes = obtenerOCrearSubcarpetaCit_(rootFolder, "01_ARCHIVO_PERSONAL_DOCENTES");
    var etiquetaDocente = String(infoMeta.docenteNombre || infoMeta.docenteEmail || "DOCENTE_CBSC") + " (" + String(infoMeta.docenteEmail || "cbsc") + ")";
    var folderDocente = obtenerOCrearSubcarpetaCit_(folderRaizDocentes, etiquetaDocente);
    var fileDocente = folderDocente.createFile(blob);

    // 3. Rama B: FILE DIGITAL DEL ESTUDIANTE (FILE_DIGITAL_ESTUDIANTES / [CURSO] / [ESTUDIANTE_CI])
    var folderRaizEstudiantes = obtenerOCrearSubcarpetaCit_(rootFolder, "02_FILE_DIGITAL_ESTUDIANTES");
    var folderCurso = obtenerOCrearSubcarpetaCit_(folderRaizEstudiantes, infoMeta.curso || "CURSO_GENERAL");
    var etiquetaEstudiante = String(infoMeta.estudiante || "ESTUDIANTE").trim() + (infoMeta.ci ? " - CI " + infoMeta.ci : "");
    var folderEstudiante = obtenerOCrearSubcarpetaCit_(folderCurso, etiquetaEstudiante);
    var fileEstudiante = fileDocente.makeCopy(nombreArchivo, folderEstudiante);

    return {
      exito: true,
      urlImagenDocente: fileDocente.getUrl(),
      urlCarpetaDocente: folderDocente.getUrl(),
      urlImagenEstudiante: fileEstudiante.getUrl(),
      urlCarpetaEstudiante: folderEstudiante.getUrl()
    };
  } catch(eDrv) {
    console.warn("Aviso guardando imagen de agenda en Drive: " + eDrv.message);
    return {
      exito: false,
      error: eDrv.message,
      urlImagenDocente: "",
      urlCarpetaDocente: "",
      urlImagenEstudiante: "",
      urlCarpetaEstudiante: ""
    };
  }
}

/**
 * Registra una nueva citación a entrevista familiar con atomicidad.
 * Si proviene de un escaneo de Agenda Escolar Impresa, la archiva simultáneamente en:
 *   1) El Archivo Personal del Maestro (_ARCHIVO_DOCENTE_AGENDA_2026 + Carpeta Drive Docente)
 *   2) El File Digital del Estudiante (_FILE_ESTUDIANTE_AGENDA_2026 + Carpeta Drive Estudiante)
 */
function agendarCitacion(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(12000);
    if (!payload || !payload.estudiante || !payload.fechaCita || !payload.horaInicio) {
      throw new Error("Estudiante, fecha y hora de inicio son campos obligatorios.");
    }

    var hojas = asegurarHojasCitaciones_();
    if (!hojas) throw new Error("No se pudo acceder a la base de datos.");

    var ahora = new Date();
    var fechaHoraRegistro = Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyy-MM-dd HH:mm:ss");
    var email = "";
    try { email = Session.getActiveUser().getEmail(); } catch(eS) {}
    email = email || "docente@tu-colegio.edu.bo";
    var nombreDocente = payload.docente || email.split("@")[0].replace(/[._]/g, " ").toUpperCase();
    var idCitacion = "CIT-" + Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyyMMdd-HHmmss-") + Math.floor(100 + Math.random() * 900);

    // Calcular correlativo de turno del día para asignar código de turno tipo Banco
    var dataCit = hojas.shCit.getDataRange().getValues();
    var correlativoDia = 1;
    for (var i = 1; i < dataCit.length; i++) {
      if (normalizarFechaCeldaCit_(dataCit[i][1]) === String(payload.fechaCita).trim()) {
        correlativoDia++;
      }
    }
    var codigoTurno = payload.codigoTurno || generarCodigoTurnoBanco_(payload.area, payload.motivo, correlativoDia);
    var salaAtencion = payload.salaAtencion || (payload.modalidad && payload.modalidad.toLowerCase().indexOf("virtual") !== -1 ? "Sala Virtual Meet" : "Sala de Entrevistas 1");

    // Generar enlace Meet si es virtual
    var meetUrl = "";
    if (payload.modalidad && payload.modalidad.toLowerCase().indexOf("virtual") !== -1) {
      meetUrl = "https://meet.google.com/lookup/cbsc-" + idCitacion.toLowerCase().replace(/[^a-z0-9]/g, "");
    }

    // Verificar si viene de Escaneo de Agenda Impresa
    var esAgendaImpresa = !!(payload.esDeAgendaImpresa || payload.imagenAgendaBase64 || payload.miniaturaAgendaBase64 || payload.transcripcionAgenda);
    var origenRegistro = esAgendaImpresa ? "AGENDA_IMPRESA_ESCANEADA" : "REGISTRO_DIGITAL";
    var transcripcionAgenda = String(payload.transcripcionAgenda || payload.descripcion || "").trim();
    var estadoFirmaPadres = String(payload.estadoFirmaPadres || "SELLO_O_FIRMA_DOCENTE").trim();
    var miniaturaB64 = String(payload.miniaturaAgendaBase64 || "").trim();
    var imagenCompletaB64 = String(payload.imagenAgendaBase64 || miniaturaB64 || "").trim();

    var hashEvidencia = "";
    var urlEvidenciaDrive = "";
    var urlCarpetaDocente = "";
    var urlCarpetaEstudiante = "";

    if (esAgendaImpresa) {
      hashEvidencia = calcularSha256HexCit_(idCitacion + "|" + email + "|" + payload.estudiante + "|" + payload.fechaCita + "|" + transcripcionAgenda + "|" + fechaHoraRegistro);
      if (imagenCompletaB64) {
        var resDrive = guardarEvidenciaAgendaEnDriveDoble_(imagenCompletaB64, payload.mimeTypeAgenda || "image/jpeg", {
          idCitacion: idCitacion,
          fechaCita: payload.fechaCita,
          estudiante: payload.estudiante.trim(),
          curso: payload.curso || "",
          ci: payload.ci || "",
          docenteEmail: email,
          docenteNombre: nombreDocente
        });
        if (resDrive && resDrive.exito) {
          urlEvidenciaDrive = resDrive.urlImagenEstudiante || resDrive.urlImagenDocente || "";
          urlCarpetaDocente = resDrive.urlCarpetaDocente || "";
          urlCarpetaEstudiante = resDrive.urlCarpetaEstudiante || "";
        }
      }
    }

    // 1. Guardar en Hoja Central de Citaciones (_CITACIONES_ENTREVISTAS_2026)
    hojas.shCit.appendRow([
      idCitacion,
      payload.fechaCita,
      payload.horaInicio,
      payload.horaFin || "",
      payload.modalidad || "Presencial en Campus Escolar",
      payload.estudiante.trim(),
      payload.curso || "",
      payload.ci || "",
      payload.tutorNombre || "Padres / Tutores Legales",
      payload.tutorTelefono || "",
      payload.tutorEmail || "",
      nombreDocente,
      email,
      payload.area || "Docencia de Aula",
      payload.motivo || "Acompañamiento Académico",
      payload.descripcion || transcripcionAgenda || "",
      meetUrl,
      "PROGRAMADA",
      fechaHoraRegistro,
      email,
      codigoTurno,
      salaAtencion,
      origenRegistro,
      transcripcionAgenda,
      urlEvidenciaDrive,
      hashEvidencia
    ]);

    // 2. Si es de Agenda Impresa (o si el maestro solicitó guardarla en su archivo y en el File del Estudiante), registrar en ambas hojas
    if (esAgendaImpresa || payload.archivarEnFileYDocente) {
      var hashFinal = hashEvidencia || calcularSha256HexCit_(idCitacion + "|" + email + "|" + payload.estudiante + "|" + fechaHoraRegistro);

      // 2A. Archivo Personal del Maestro (_ARCHIVO_DOCENTE_AGENDA_2026)
      if (hojas.shArcDoc) {
        var idArcDoc = "ARCDOC-" + Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyyMMdd-HHmmss");
        hojas.shArcDoc.appendRow([
          idArcDoc,
          idCitacion,
          fechaHoraRegistro,
          email,
          nombreDocente,
          payload.estudiante.trim(),
          payload.curso || "",
          payload.ci || "",
          payload.tutorNombre || "Padres / Tutores Legales",
          payload.fechaCita,
          payload.horaInicio,
          payload.motivo || "Acompañamiento Académico",
          transcripcionAgenda,
          estadoFirmaPadres,
          urlEvidenciaDrive,
          urlCarpetaDocente,
          miniaturaB64,
          hashFinal
        ]);
      }

      // 2B. File Digital del Estudiante (_FILE_ESTUDIANTE_AGENDA_2026)
      if (hojas.shFileEst) {
        var idFileEst = "FILE-" + Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyyMMdd-HHmmss");
        hojas.shFileEst.appendRow([
          idFileEst,
          idCitacion,
          fechaHoraRegistro,
          payload.estudiante.trim(),
          payload.curso || "",
          payload.ci || "",
          nombreDocente,
          email,
          esAgendaImpresa ? "CITACION_AGENDA_IMPRESA_MANUSCRITA" : "CITACION_DIGITAL_DOCENTE",
          payload.fechaCita,
          payload.horaInicio,
          payload.motivo || "Acompañamiento Académico",
          transcripcionAgenda,
          estadoFirmaPadres,
          urlEvidenciaDrive,
          urlCarpetaEstudiante,
          miniaturaB64,
          hashFinal
        ]);
      }
    }

    return {
      exito: true,
      idCitacion: idCitacion,
      codigoTurno: codigoTurno,
      salaAtencion: salaAtencion,
      archivadoDoble: esAgendaImpresa,
      urlEvidenciaDrive: urlEvidenciaDrive,
      urlCarpetaDocente: urlCarpetaDocente,
      urlCarpetaEstudiante: urlCarpetaEstudiante,
      hashEvidencia: hashEvidencia,
      mensaje: esAgendaImpresa
        ? ("✅ Citación (" + codigoTurno + ") agendada y archivada en tu Archivo Docente + File de " + payload.estudiante)
        : ("Citación agendada (" + codigoTurno + ") para " + payload.estudiante),
      enlaceMeet: meetUrl
    };
  } catch(error) {
    return { exito: false, error: error.toString() };
  } finally {
    try { lock.releaseLock(); } catch(eL) {}
  }
}

/**
 * ============================================================================
 * ESCÁNER OCR + IA MULTIMODAL DE CITACIONES EN AGENDA ESCOLAR IMPRESA (MANUSCRITO)
 * ============================================================================
 * Lee la foto de la citación escrita a mano por el docente en la agenda del alumno,
 * extrae los campos estructurados y vincula automáticamente al estudiante con el Padrón CBSC.
 */
function escanearCitacionAgendaImpresa(payload) {
  try {
    if (!payload || (!payload.imagenBase64 && !payload.textoOcrLocal)) {
      throw new Error("No se recibió la imagen de la agenda escolar para analizar.");
    }

    var ahora = new Date();
    var hoyIso = Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyy-MM-dd");
    var diaSemanaHoy = Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "EEEE");

    var extraido = null;
    var fuenteMotor = "Heurístico Local CBSC";

    // 1. Intentar análisis multimodal de alta precisión con Gemini Vision (especializado en manuscritos en español)
    var apiKey = "";
    try {
      if (typeof obtenerGeminiApiKeyCBSC_ === "function") {
        apiKey = obtenerGeminiApiKeyCBSC_();
      } else {
        apiKey = PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY") || "";
      }
    } catch(eKey) {}

    if (apiKey && payload.imagenBase64) {
      var cleanB64 = String(payload.imagenBase64).replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "");
      var mimeType = payload.mimeType || "image/jpeg";

      var promptAgenda = [
        "Eres un experto calígrafo y asistente administrativo del Colegio Británico Santa Cruz (Bolivia).",
        "Analiza esta fotografía de una PÁGINA DE AGENDA ESCOLAR IMPRESA donde un maestro o docente ha escrito a mano (manuscrito/cursiva/imprenta) o con sello una CITACIÓN A PADRES DE FAMILIA.",
        "Fecha actual de referencia en Santa Cruz, Bolivia: " + hoyIso + " (" + diaSemanaHoy + ").",
        (payload.cursoPista ? "Pista del curso seleccionado por el docente: " + payload.cursoPista : ""),
        "",
        "Extrae con máxima precisión todos los datos posibles y devuelve ÚNICAMENTE un objeto JSON válido (sin bloques markdown) con esta estructura exacta:",
        "{",
        '  "estudiante": "Nombre y apellidos del alumno si aparecen escritos en el encabezado o cuerpo de la nota (o cadena vacía si no figura)",',
        '  "curso": "Curso o grado mencionado (ej. 3ro Secundaria A, 5to Primaria B, o vacío)",',
        '  "tutorNombre": "Nombre del padre, madre o tutor si se menciona en el saludo (ej. Sres. Padres de Familia, Sra. María..., o vacío)",',
        '  "fechaCita": "Fecha para la cual se cita a la reunión en formato YYYY-MM-DD (si dice ej. mañana, lunes, viernes o 15 de octubre, calcúlalo respecto a ' + hoyIso + ')",',
        '  "horaInicio": "Hora de la cita en formato 24h HH:mm (ej. 08:30, 10:00, 14:30; si no se especifica pon 08:00)",',
        '  "horaFin": "Hora estimada de finalización en formato HH:mm (+30 minutos después de horaInicio)",',
        '  "modalidad": "Presencial en Campus Escolar | Virtual por Google Meet | Llamada Telefónica Formal",',
        '  "salaAtencion": "Sala de Entrevistas 1 | Gabinete Psicológico | Dirección General | Coordinación Primaria | Coordinación Secundaria | Aula de Tutoría",',
        '  "motivoCategoria": "Elige UNA de estas 6 opciones exactas según el texto: Acompañamiento Académico & Avance | Compromiso de Convivencia (Ley 548) | Orientación Gabinete Psicológico | Felicitación & Destacada Participación | Seguimiento de Asistencia / Puntualidad | Entrevista a Solicitud de la Familia",',
        '  "transcripcionManuscrito": "Transcripción completa, textual y fiel de todo lo escrito a mano y sellos en la página de la agenda escolar",',
        '  "resumenObjetivo": "Resumen claro en 1 oración del motivo de la citación",',
        '  "estadoFirmaPadres": "FIRMADO_ACUSE_PADRES (si se observa firma de padre/tutor acusando recibo) | SELLO_O_FIRMA_DOCENTE (si solo tiene firma/sello del profesor) | PENDIENTE_FIRMA",',
        '  "confianza": 95',
        "}"
      ].join("\n");

      var modelosVision = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"];
      for (var m = 0; m < modelosVision.length; m++) {
        try {
          var url = "https://generativelanguage.googleapis.com/v1beta/models/" + modelosVision[m] + ":generateContent?key=" + encodeURIComponent(apiKey);
          var reqBody = {
            contents: [{
              parts: [
                { text: promptAgenda },
                { inline_data: { mime_type: mimeType, data: cleanB64 } }
              ]
            }],
            generationConfig: {
              temperature: 0.1,
              responseMimeType: "application/json"
            }
          };
          var resp = UrlFetchApp.fetch(url, {
            method: "post",
            contentType: "application/json",
            payload: JSON.stringify(reqBody),
            muteHttpExceptions: true
          });
          if (resp.getResponseCode() === 200) {
            var jsonResp = JSON.parse(resp.getContentText());
            var txtOut = jsonResp.candidates && jsonResp.candidates[0] &&
                         jsonResp.candidates[0].content && jsonResp.candidates[0].content.parts &&
                         jsonResp.candidates[0].content.parts[0].text;
            if (txtOut) {
              var cleanJson = String(txtOut).replace(/```json/gi, "").replace(/```/g, "").trim();
              extraido = JSON.parse(cleanJson);
              fuenteMotor = "Gemini Vision IA (" + modelosVision[m] + ")";
              break;
            }
          }
        } catch(eMod) {
          console.warn("Intento Vision con " + modelosVision[m] + ": " + eMod.message);
        }
      }
    }

    // 2. Fallback / complemento heurístico si no hubo respuesta de Gemini Vision o si vino texto OCR local
    if (!extraido) {
      extraido = parsearTextoAgendaHeuristico_(payload.textoOcrLocal || "", hoyIso, payload.cursoPista || "");
    }

    // Asegurar valores por defecto limpios
    if (!extraido.fechaCita || !/^\d{4}-\d{2}-\d{2}$/.test(String(extraido.fechaCita))) {
      extraido.fechaCita = hoyIso;
    }
    if (!extraido.horaInicio || !/^\d{2}:\d{2}$/.test(String(extraido.horaInicio))) {
      extraido.horaInicio = "08:30";
    }
    if (!extraido.horaFin || !/^\d{2}:\d{2}$/.test(String(extraido.horaFin))) {
      var partesH = String(extraido.horaInicio).split(":");
      var minTot = (parseInt(partesH[0], 10) * 60) + parseInt(partesH[1], 10) + 30;
      var hF = Math.floor(minTot / 60) % 24;
      var mF = minTot % 60;
      extraido.horaFin = (hF < 10 ? "0" : "") + hF + ":" + (mF < 10 ? "0" : "") + mF;
    }

    // 3. Vincular con el Padrón Central CBSC si se detectó nombre de estudiante
    var vinculoPadron = vincularEstudiantePadronCitaciones_(extraido.estudiante, extraido.curso || payload.cursoPista || "");

    return {
      exito: true,
      fuenteMotor: fuenteMotor,
      datosExtraidos: extraido,
      estudianteVinculado: vinculoPadron
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  }
}

/**
 * Parser heurístico de respaldo para notas de citación en agenda escolar
 */
function parsearTextoAgendaHeuristico_(texto, hoyIso, cursoPista) {
  var raw = String(texto || "").trim();
  var lower = raw.toLowerCase();

  // Detectar hora (ej. 08:30, 8:30, 10:00)
  var horaInicio = "08:30";
  var mHora = raw.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)\b/);
  if (mHora) {
    var hh = parseInt(mHora[1], 10);
    if (hh >= 1 && hh <= 6 && lower.indexOf("tarde") !== -1) hh += 12;
    horaInicio = (hh < 10 ? "0" : "") + hh + ":" + mHora[2];
  }

  // Detectar fecha explícita dd/mm/yyyy o dd-mm-yyyy
  var fechaCita = hoyIso;
  var mFecha = raw.match(/\b(\d{1,2})[\/\-](\d{1,2})(?:[\/\-](\d{2,4}))?\b/);
  if (mFecha) {
    var d = parseInt(mFecha[1], 10);
    var m = parseInt(mFecha[2], 10);
    var y = mFecha[3] ? parseInt(mFecha[3], 10) : parseInt(CONFIG_CITACIONES.GESTION, 10);
    if (y < 100) y += 2000;
    if (d >= 1 && d <= 31 && m >= 1 && m <= 12) {
      fechaCita = y + "-" + (m < 10 ? "0" : "") + m + "-" + (d < 10 ? "0" : "") + d;
    }
  }

  // Detectar motivo según palabras clave
  var motivo = "Acompañamiento Académico & Avance";
  if (/conducta|convivencia|disciplina|respeto|falta|comportamiento/i.test(raw)) {
    motivo = "Compromiso de Convivencia (Ley 548)";
  } else if (/psicol|gabinete|emocional|orientaci/i.test(raw)) {
    motivo = "Orientación Gabinete Psicológico";
  } else if (/atraso|asistencia|puntualidad|inasistencia/i.test(raw)) {
    motivo = "Seguimiento de Asistencia / Puntualidad";
  } else if (/felicit|destacad|reconocimiento/i.test(raw)) {
    motivo = "Felicitación & Destacada Participación";
  }

  // Intentar extraer nombre de alumno si dice "Alumno:", "Estudiante:", "de su hijo(a)"
  var est = "";
  var mEst = raw.match(/(?:estudiante|alumno|alumna|hijo|hija|menor)\s*[:\-]?\s*([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+){1,3})/i);
  if (mEst) est = mEst[1].trim();

  return {
    estudiante: est,
    curso: cursoPista || "",
    tutorNombre: "",
    fechaCita: fechaCita,
    horaInicio: horaInicio,
    horaFin: "09:00",
    modalidad: "Presencial en Campus Escolar",
    salaAtencion: motivo.indexOf("Gabinete") !== -1 ? "Gabinete Psicológico" : "Sala de Entrevistas 1",
    motivoCategoria: motivo,
    transcripcionManuscrito: raw || "Citación registrada mediante captura fotográfica de Agenda Escolar Impresa.",
    resumenObjetivo: raw ? raw.substring(0, 140) : "Entrevista de seguimiento registrada en agenda escolar.",
    estadoFirmaPadres: "SELLO_O_FIRMA_DOCENTE",
    confianza: raw ? 75 : 50
  };
}

/**
 * Busca y vincula un nombre de estudiante extraído del manuscrito contra el Padrón Central CBSC
 */
function vincularEstudiantePadronCitaciones_(nombreExtraido, cursoPista) {
  try {
    var q = String(nombreExtraido || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    if (!q || q.length < 3) return null;

    var tokens = q.split(/\s+/).filter(function(t) { return t.length >= 3; });
    if (tokens.length === 0) return null;

    var ss = SpreadsheetApp.openById(CONFIG_CITACIONES.PADRON_ID);
    var sh = ss.getSheetByName("ESTUDIANTES_ACTIVOS") || ss.getSheetByName("Hoja1") || ss.getSheets()[0];
    var data = sh.getDataRange().getValues();
    if (data.length <= 1) return null;

    var hdrs = data[0].map(function(h) { return String(h || "").trim().toUpperCase(); });
    var colsPad = (typeof CBSC_DetectarColumnasPadronHoja1_ === "function")
      ? CBSC_DetectarColumnasPadronHoja1_(data[0])
      : null;
    var idxTut = -1, idxTel = -1, idxEmail = -1;
    for (var h = 0; h < hdrs.length; h++) {
      if (idxTut === -1 && (hdrs[h].indexOf("TUTOR") !== -1 || hdrs[h].indexOf("APODERADO") !== -1 || hdrs[h].indexOf("PADRE") !== -1)) idxTut = h;
      if (idxTel === -1 && (hdrs[h].indexOf("TELEFONO") !== -1 || hdrs[h].indexOf("CELULAR") !== -1 || hdrs[h].indexOf("WHATSAPP") !== -1)) idxTel = h;
      if (idxEmail === -1 && (hdrs[h].indexOf("CORREO") !== -1 || hdrs[h].indexOf("EMAIL") !== -1)) idxEmail = h;
    }

    var mejorMatch = null;
    var mejorPuntaje = 0;
    var pistaCursoNorm = String(cursoPista || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    for (var i = 1; i < data.length; i++) {
      var info = (colsPad && typeof CBSC_ExtraerFilaPadronHoja1_ === "function")
        ? CBSC_ExtraerFilaPadronHoja1_(data[i], colsPad)
        : null;
      var nomOrig = info ? info.nombreCompleto : String(data[i][2] || "").trim() + " " + String(data[i][3] || "").trim() + " " + String(data[i][4] || "").trim();
      nomOrig = nomOrig.replace(/\s+/g, " ").trim();
      if (!nomOrig) continue;
      var nomNorm = nomOrig.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      var curOrig = info ? info.curso : String(data[i][0] || "").trim();
      var curNorm = curOrig.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

      var coincidencias = 0;
      for (var t = 0; t < tokens.length; t++) {
        if (nomNorm.indexOf(tokens[t]) !== -1) coincidencias++;
      }
      if (coincidencias === 0) continue;

      var puntaje = (coincidencias / tokens.length) * 100;
      if (nomNorm === q) puntaje += 50;
      else if (nomNorm.indexOf(q) !== -1) puntaje += 25;
      if (pistaCursoNorm && curNorm && curNorm.indexOf(pistaCursoNorm) !== -1) puntaje += 20;

      if (puntaje > mejorPuntaje && (coincidencias >= 2 || tokens.length === 1)) {
        mejorPuntaje = puntaje;
        var turnoInferido = (info && info.turno === "TT") || curOrig.toUpperCase().indexOf("TT") !== -1 ? "Tarde (TT)" : "Mañana (TM)";
        var nivelInferido = info ? info.nivel : "Secundaria";
        if (!info) {
          if (/inicial/i.test(curOrig)) nivelInferido = "Nivel Inicial";
          else if (/primaria/i.test(curOrig)) nivelInferido = "Primaria";
        }

        mejorMatch = {
          nombre: nomOrig,
          curso: curOrig,
          turno: turnoInferido,
          nivel: nivelInferido,
          ci: info ? (info.ci || info.codAlu) : String(data[i][1] || "").trim(),
          tutorNombre: (info && info.tutorPadre) ? info.tutorPadre : (idxTut !== -1 ? String(data[i][idxTut] || "").trim() : ""),
          tutorTelefono: (info && info.telefono) ? info.telefono : (idxTel !== -1 ? String(data[i][idxTel] || "").trim() : ""),
          tutorEmail: (info && info.email) ? info.email : (idxEmail !== -1 ? String(data[i][idxEmail] || "").trim() : ""),
          puntajeCoincidencia: Math.round(puntaje)
        };
      }
    }
    return mejorMatch;
  } catch(eV) {
    console.warn("Aviso vinculando estudiante en padrón: " + eV.message);
    return null;
  }
}

/**
 * Consulta el Archivo Personal del Maestro (todas las citaciones de agenda impresa escaneadas por el docente)
 */
function obtenerArchivoPersonalDocente(filtroEmailDocente) {
  try {
    var hojas = asegurarHojasCitaciones_();
    if (!hojas || !hojas.shArcDoc) return { exito: false, error: "Hoja de archivo docente no disponible" };

    var emailSesion = "";
    try { emailSesion = Session.getActiveUser().getEmail(); } catch(eS) {}
    emailSesion = String(emailSesion || "docente@tu-colegio.edu.bo").trim().toLowerCase();

    var esAdmin = (emailSesion.indexOf("admin") !== -1 || emailSesion.indexOf("rcrd") !== -1 || emailSesion.indexOf("directivo.demo") !== -1 || emailSesion.indexOf("admin.demo") !== -1 || emailSesion.indexOf("direccion") !== -1);
    var filtro = String(filtroEmailDocente || "").trim().toLowerCase();

    var data = hojas.shArcDoc.getDataRange().getValues();
    var registros = [];
    var urlCarpetaPersonal = "";

    for (var i = 1; i < data.length; i++) {
      var r = data[i];
      if (!r[0]) continue;
      var docEmail = String(r[3] || "").trim().toLowerCase();

      // Si no es SuperAdmin/Directivo, muestra su propio archivo; si es Admin puede ver todos o filtrar
      if (!esAdmin && docEmail && docEmail !== emailSesion) continue;
      if (filtro && filtro !== "todos" && docEmail.indexOf(filtro) === -1 && String(r[4] || "").toLowerCase().indexOf(filtro) === -1) continue;

      if (!urlCarpetaPersonal && r[15]) urlCarpetaPersonal = String(r[15]);

      registros.push({
        idArchivo: String(r[0]),
        idCitacion: String(r[1]),
        fechaEscaneo: String(r[2]),
        docenteEmail: String(r[3]),
        docenteNombre: String(r[4]),
        estudiante: String(r[5]),
        curso: String(r[6]),
        ci: String(r[7]),
        tutorNombre: String(r[8]),
        fechaCita: normalizarFechaCeldaCit_(r[9]),
        horaCita: normalizarHoraCeldaCit_(r[10]),
        motivo: String(r[11]),
        transcripcion: String(r[12]),
        estadoFirmaPadres: String(r[13] || "SELLO_O_FIRMA_DOCENTE"),
        urlImagenDrive: String(r[14] || ""),
        urlCarpetaDocente: String(r[15] || ""),
        miniaturaBase64: String(r[16] || ""),
        hashSha256: String(r[17] || "")
      });
    }

    return {
      exito: true,
      docenteEmail: emailSesion,
      esAdmin: esAdmin,
      urlCarpetaPersonal: urlCarpetaPersonal,
      registros: registros.reverse()
    };
  } catch(e) {
    return { exito: false, error: e.toString(), registros: [] };
  }
}

/**
 * Actualiza el estado del turno de una citación (EN_ESPERA, LLAMANDO, EN_ATENCION, REALIZADA, CANCELADA)
 * y emite la señal de llamado para la Pantalla TV de Sala de Espera (estilo Banco).
 */
function actualizarEstadoTurnoCitacion(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    if (!payload || !payload.idCitacion) {
      throw new Error("Se requiere el ID de la citación.");
    }
    var hojas = asegurarHojasCitaciones_();
    if (!hojas) throw new Error("No se pudo conectar con la base de datos.");

    var shCit = hojas.shCit;
    var data = shCit.getDataRange().getValues();
    var filaEncontrada = -1;
    var rowData = null;

    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(payload.idCitacion).trim()) {
        filaEncontrada = i + 1;
        rowData = data[i];
        break;
      }
    }

    if (filaEncontrada === -1) {
      throw new Error("No se encontró la citación " + payload.idCitacion);
    }

    var nuevoEstado = String(payload.nuevoEstado || rowData[17] || "PROGRAMADA").trim().toUpperCase();
    var codTurno = String(payload.codigoTurno || rowData[20] || "").trim();
    if (!codTurno) {
      codTurno = generarCodigoTurnoBanco_(rowData[13], rowData[14], filaEncontrada - 1);
    }
    var salaVent = String(payload.salaAtencion || rowData[21] || "Sala de Entrevistas 1").trim();

    shCit.getRange(filaEncontrada, 18).setValue(nuevoEstado);
    shCit.getRange(filaEncontrada, 21).setValue(codTurno);
    shCit.getRange(filaEncontrada, 22).setValue(salaVent);

    var ahora = new Date();
    var horaStr = Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "HH:mm:ss");
    var eventoLlamado = null;

    if (nuevoEstado === "LLAMANDO" || payload.repetirLlamado) {
      eventoLlamado = {
        timestamp: ahora.getTime(),
        idCitacion: String(rowData[0]),
        codigoTurno: codTurno,
        estudiante: String(rowData[5] || ""),
        curso: String(rowData[6] || ""),
        tutorNombre: String(rowData[8] || "Familia / Apoderado"),
        docente: String(rowData[11] || ""),
        motivo: String(rowData[14] || ""),
        salaAtencion: salaVent,
        horaLlamado: horaStr
      };
      PropertiesService.getScriptProperties().setProperty("CBSC_ULTIMO_LLAMADO_TV", JSON.stringify(eventoLlamado));
    }

    return {
      exito: true,
      idCitacion: String(rowData[0]),
      nuevoEstado: nuevoEstado,
      codigoTurno: codTurno,
      salaAtencion: salaVent,
      eventoLlamado: eventoLlamado,
      mensaje: nuevoEstado === "LLAMANDO"
        ? ("🔔 Llamando en pantalla a " + codTurno + " (" + rowData[5] + ") ➔ " + salaVent)
        : ("Estado actualizado a " + nuevoEstado + " (" + codTurno + ")")
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  } finally {
    try { lock.releaseLock(); } catch(eL) {}
  }
}

/**
 * Endpoint ligero de polling para la Pantalla TV de Sala de Espera (Modo Banco)
 */
function obtenerEstadoPantallaTurnos(fechaFiltro) {
  var cacheKey = "CBSC_TV_TURNOS_" + String(fechaFiltro || "HOY").replace(/[^a-zA-Z0-9]/g, "");
  try {
    var cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch(eC) {}

  try {
    var hojas = asegurarHojasCitaciones_();
    if (!hojas) throw new Error("Sin conexión a base de datos.");

    var ahora = new Date();
    var hoyIso = Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyy-MM-dd");
    var horaActual = Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "HH:mm:ss");
    var fechaObjetivo = (fechaFiltro && String(fechaFiltro).trim()) ? String(fechaFiltro).trim() : hoyIso;

    var dataCit = hojas.shCit.getDataRange().getValues();
    var todas = [];
    var contadoresPorFecha = {};

    for (var i = 1; i < dataCit.length; i++) {
      var r = dataCit[i];
      if (!r[0]) continue;
      var fCita = normalizarFechaCeldaCit_(r[1]);
      var hIni = normalizarHoraCeldaCit_(r[2]);
      var hFin = normalizarHoraCeldaCit_(r[3]);
      contadoresPorFecha[fCita] = (contadoresPorFecha[fCita] || 0) + 1;
      var codTurno = String(r[20] || "").trim() || generarCodigoTurnoBanco_(r[13], r[14], contadoresPorFecha[fCita]);
      var salaVent = String(r[21] || "").trim() || "Sala de Entrevistas 1";
      var est = String(r[17] || "PROGRAMADA").trim().toUpperCase();

      todas.push({
        id: String(r[0]),
        fechaCita: fCita,
        horaInicio: hIni,
        horaFin: hFin,
        modalidad: String(r[4] || ""),
        estudiante: String(r[5] || ""),
        curso: String(r[6] || ""),
        tutorNombre: String(r[8] || "Familia / Tutor"),
        docente: String(r[11] || ""),
        area: String(r[13] || ""),
        motivo: String(r[14] || ""),
        estado: est,
        codigoTurno: codTurno,
        salaAtencion: salaVent
      });
    }

    var delDia = todas.filter(function(c) {
      return c.fechaCita === fechaObjetivo || c.estado === "LLAMANDO" || c.estado === "EN_ATENCION" || c.estado === "EN_ESPERA";
    });

    var mostrandoProximas = false;
    if (delDia.length === 0 && todas.length > 0) {
      delDia = todas.filter(function(c) { return c.estado !== "CANCELADA"; }).slice(-12);
      mostrandoProximas = true;
    }

    delDia.sort(function(a, b) {
      return String(a.horaInicio || "99:99").localeCompare(String(b.horaInicio || "99:99"));
    });

    var ultimoLlamado = null;
    try {
      var rawLl = PropertiesService.getScriptProperties().getProperty("CBSC_ULTIMO_LLAMADO_TV");
      if (rawLl) ultimoLlamado = JSON.parse(rawLl);
    } catch(eP) {}

    return {
      exito: true,
      fechaHoy: hoyIso,
      fechaMostrada: fechaObjetivo,
      mostrandoProximas: mostrandoProximas,
      horaServidor: horaActual,
      ultimoLlamado: ultimoLlamado,
      turnos: delDia
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  }
}

/**
 * Registra la minuta oficial de la reunión y compromisos bilaterales (Ley 548)
 */
function registrarMinutaAcuerdos(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(12000);
    if (!payload || !payload.idCitacion || !payload.acuerdosFamilia) {
      throw new Error("Se requiere la citación vinculada y los acuerdos de la reunión.");
    }

    var hojas = asegurarHojasCitaciones_();
    if (!hojas) throw new Error("No se pudo acceder a la base de datos.");

    var ahora = new Date();
    var email = Session.getActiveUser().getEmail() || "docente@tu-colegio.edu.bo";
    var idMinuta = "MIN-" + Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyyMMdd-HHmmss");

    var cadenaHash = idMinuta + "|" + payload.idCitacion + "|" + payload.estudiante + "|" + payload.acuerdosFamilia + "|" + ahora.toISOString();
    var hashHex = calcularSha256HexCit_(cadenaHash);

    hojas.shMin.appendRow([
      idMinuta,
      payload.idCitacion,
      payload.fechaReunion || Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyy-MM-dd"),
      payload.estudiante || "",
      payload.curso || "",
      payload.asistieronTutores || "Madre / Padre / Tutor",
      payload.docentesPresentes || email,
      payload.temasTratados || "Avance pedagógico y desarrollo integral",
      payload.acuerdosFamilia,
      payload.compromisosColegio || "Acompañamiento docente y feedback formativo",
      payload.fechaSeguimiento || "",
      payload.estadoCaso || "CONCLUIDA_CON_ACUERDOS",
      email,
      Utilities.formatDate(ahora, CONFIG_CITACIONES.TIMEZONE, "yyyy-MM-dd HH:mm:ss"),
      hashHex
    ]);

    // Actualizar estado de la citación a "REALIZADA"
    try {
      var dataCit = hojas.shCit.getDataRange().getValues();
      for (var i = 1; i < dataCit.length; i++) {
        if (String(dataCit[i][0]) === String(payload.idCitacion)) {
          hojas.shCit.getRange(i + 1, 18).setValue("REALIZADA");
          break;
        }
      }
    } catch(eUpd) {}

    return {
      exito: true,
      idMinuta: idMinuta,
      hash: hashHex,
      mensaje: "Minuta y acuerdos formativos registrados con validez institucional."
    };
  } catch(error) {
    return { exito: false, error: error.toString() };
  } finally {
    try { lock.releaseLock(); } catch(eL) {}
  }
}

/**
 * Consulta el File Integral del Estudiante:
 *  1) Citaciones programadas / realizadas
 *  2) Minutas y Acuerdos (Ley 548)
 *  3) Evidencias Digitalizadas de Agenda Escolar Impresa (_FILE_ESTUDIANTE_AGENDA_2026)
 */
function consultarHistorialEstudiante(nombreOci) {
  try {
    var hojas = asegurarHojasCitaciones_();
    if (!hojas) return { exito: false, error: "Base de datos no disponible" };

    var q = (nombreOci || "").toLowerCase().trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    var citas = [];
    var minutas = [];
    var evidenciasAgenda = [];
    var urlCarpetaEstudiante = "";

    var dCit = hojas.shCit.getDataRange().getValues();
    for (var i = 1; i < dCit.length; i++) {
      var est = String(dCit[i][5] || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      var ci = String(dCit[i][7] || "").toLowerCase();
      if (est.indexOf(q) !== -1 || (ci && ci.indexOf(q) !== -1)) {
        citas.push({
          id: String(dCit[i][0]),
          fecha: normalizarFechaCeldaCit_(dCit[i][1]),
          hora: normalizarHoraCeldaCit_(dCit[i][2]),
          modalidad: String(dCit[i][4] || ""),
          estudiante: String(dCit[i][5] || ""),
          curso: String(dCit[i][6] || ""),
          motivo: String(dCit[i][14] || ""),
          estado: String(dCit[i][17] || ""),
          origen: String(dCit[i][22] || "REGISTRO_DIGITAL"),
          urlEvidencia: String(dCit[i][24] || "")
        });
      }
    }

    var dMin = hojas.shMin.getDataRange().getValues();
    for (var j = 1; j < dMin.length; j++) {
      var estM = String(dMin[j][3] || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
      if (estM.indexOf(q) !== -1) {
        minutas.push({
          idMinuta: String(dMin[j][0]),
          fecha: normalizarFechaCeldaCit_(dMin[j][2]),
          asistieron: String(dMin[j][5] || ""),
          acuerdos: String(dMin[j][8] || ""),
          compromisos: String(dMin[j][9] || ""),
          seguimiento: normalizarFechaCeldaCit_(dMin[j][10]),
          estado: String(dMin[j][11] || "")
        });
      }
    }

    if (hojas.shFileEst) {
      var dFile = hojas.shFileEst.getDataRange().getValues();
      for (var k = 1; k < dFile.length; k++) {
        var estF = String(dFile[k][3] || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        var ciF = String(dFile[k][5] || "").toLowerCase();
        if (estF.indexOf(q) !== -1 || (ciF && ciF.indexOf(q) !== -1)) {
          if (!urlCarpetaEstudiante && dFile[k][15]) urlCarpetaEstudiante = String(dFile[k][15]);
          evidenciasAgenda.push({
            idRegistroFile: String(dFile[k][0]),
            idCitacion: String(dFile[k][1]),
            fechaRegistro: String(dFile[k][2]),
            estudiante: String(dFile[k][3]),
            curso: String(dFile[k][4]),
            ci: String(dFile[k][5]),
            docenteNombre: String(dFile[k][6]),
            docenteEmail: String(dFile[k][7]),
            tipoDocumento: String(dFile[k][8]),
            fechaCitacion: normalizarFechaCeldaCit_(dFile[k][9]),
            horaCitacion: normalizarHoraCeldaCit_(dFile[k][10]),
            motivo: String(dFile[k][11]),
            transcripcion: String(dFile[k][12]),
            estadoFirmaPadres: String(dFile[k][13]),
            urlEvidenciaDrive: String(dFile[k][14] || ""),
            urlCarpetaEstudiante: String(dFile[k][15] || ""),
            miniaturaBase64: String(dFile[k][16] || ""),
            hashSha256: String(dFile[k][17] || "")
          });
        }
      }
    }

    return {
      exito: true,
      urlCarpetaEstudiante: urlCarpetaEstudiante,
      citas: citas.reverse(),
      minutas: minutas.reverse(),
      evidenciasAgenda: evidenciasAgenda.reverse()
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  }
}

/**
 * Obtiene los estudiantes de un curso específico enriquecidos con datos del Padrón Central (tutores, teléfonos, emails).
 * @param {string} curso Nombre canónico del curso (ej. "3ro Secundaria A").
 * @return {Object} { exito: true, estudiantes: [...], total: number }
 */
function obtenerEstudiantesCurso(curso) {
  try {
    if (!curso) return { exito: true, estudiantes: [] };
    
    var lista = [];
    if (typeof CBSC_ObtenerEstudiantesCursoCompleto_ === 'function') {
      lista = CBSC_ObtenerEstudiantesCursoCompleto_(curso);
    }

    try {
      var ssPadron = SpreadsheetApp.openById(CONFIG_CITACIONES.PADRON_ID);
      var shPadron = ssPadron.getSheetByName("Hoja1") || ssPadron.getSheets()[0];
      var dataP = shPadron.getDataRange().getValues();
      if (dataP.length > 1) {
        var colsPad = (typeof CBSC_DetectarColumnasPadronHoja1_ === 'function')
          ? CBSC_DetectarColumnasPadronHoja1_(dataP[0])
          : null;

        var mapaTutores = {};
        for (var r = 1; r < dataP.length; r++) {
          var parsedP = (colsPad && typeof CBSC_ExtraerFilaPadronHoja1_ === 'function')
            ? CBSC_ExtraerFilaPadronHoja1_(dataP[r], colsPad)
            : {
                codigo: String(dataP[r][1] || '').trim(),
                ci: String(dataP[r][6] || dataP[r][1] || '').trim(),
                nombreCompleto: (String(dataP[r][2] || '') + ' ' + String(dataP[r][3] || '') + ' ' + String(dataP[r][4] || '')).replace(/\s+/g, ' ').trim(),
                tutor: '',
                telefono: '',
                email: ''
              };
          var nomK = parsedP.nombreCompleto.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (!nomK) continue;
          mapaTutores[nomK] = {
            tutor: parsedP.tutor,
            telefono: parsedP.telefono,
            email: parsedP.email,
            ci: parsedP.ci || parsedP.codigo
          };
        }

        lista.forEach(function(est) {
          var k = (est.nombre || '').toLowerCase().trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
          if (mapaTutores[k]) {
            est.tutorNombre = est.tutorNombre || mapaTutores[k].tutor;
            est.tutorTelefono = est.tutorTelefono || mapaTutores[k].telefono;
            est.tutorEmail = est.tutorEmail || mapaTutores[k].email;
            if (!est.ci && mapaTutores[k].ci) est.ci = mapaTutores[k].ci;
          }
        });
      }
    } catch(eTut) {
      console.warn("Aviso enriqueciendo datos de tutor: " + eTut.message);
    }

    return {
      exito: true,
      curso: curso,
      estudiantes: lista,
      total: lista.length
    };
  } catch(e) {
    console.warn("Error en obtenerEstudiantesCurso (Citaciones): " + e.message);
    return { exito: false, error: e.toString(), estudiantes: [] };
  }
}
