function obtenerGestionCirc_() {
  return (typeof CBSC_ObtenerGestionActiva === 'function') ? CBSC_ObtenerGestionActiva() : '2027';
}
/**
 * ============================================================================
 * COLEGIO BRITÁNICO SANTA CRUZ - SISTEMA DE CIRCULARES Y COMUNICACIONES INTERNAS
 * ============================================================================
 * Gestión Documental Oficial conforme a ISO 9001:2015 (Cláusula 7.5 Información
 * Documentada) e ISO 15489-1:2016 (Gestión de Documentos / Records Management).
 * 
 * Funcionalidades Principales:
 *  1. Codificación correlativa inalterable ISO:
 *     - CIR-CBSC-[EMISOR]-[NIVEL]-2026-NNN (Circulares Normativas)
 *     - MEM-CBSC-[DEPTO]-2026-NNN         (Memorándums Internos)
 *     - COM-CBSC-[EMISOR]-2026-NNN         (Comunicados Oficiales)
 *  2. Control de no-repudio y acuse de lectura con hash SHA-256.
 *  3. Muro digital segmentado (Inicial, Primaria, Secundaria, Personal General).
 *  4. Monitoreo de cumplimiento de lectura (% leídos en tiempo real).
 *  5. Archivo centralizado en Google Drive y Google Sheets.
 * ============================================================================
 */

const CONFIG_CIRCULARES = {
  INSTITUCION: "Colegio Británico Santa Cruz",
  GESTION_ACTUAL: obtenerGestionCirc_(),
  ZONA_HORARIA: "America/La_Paz",
  PREFIJO_ISO: "CBSC",
  CARPETA_RAIZ_DRIVE: "CBSC_CIRCULARES_COMUNICACIONES_" + obtenerGestionCirc_(),
  NOMBRE_HOJA_MAESTRA: "CBSC_CIRCULARES_COMUNICACIONES_" + obtenerGestionCirc_(),
  EMAIL_DOMINIO: "@tu-colegio.edu.bo",
  ROLES_EMISORES: [
    "DIRECCION_GENERAL",
    "SECRETARIA_ACADEMICA",
    "DIRECCION_INICIAL",
    "DIRECCION_PRIMARIA",
    "DIRECCION_SECUNDARIA",
    "ADMINISTRACION",
    "TALENTO_HUMANO"
  ]
};

/**
 * Servidor WebApp doGet
 */
function doGet(e) {
  const p = (e && e.parameter) || {};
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
        "Circulares & Comunicaciones Internas ISO",
        "Para acceder a las circulares y comunicaciones oficiales, debes conectar tu cuenta institucional @tu-colegio.edu.bo.",
        emailSesion
      );
    }
  }

  const template = HtmlService.createTemplateFromFile('CircularesApp');
  template.tabParam = p.tab || p.page || '';
  template.circularIdParam = p.circularId || p.id || '';
  template.scriptUrl = ScriptApp.getService().getUrl();

  return template.evaluate()
    .setTitle("CBSC - Circulares & Comunicaciones Internas ISO")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

/**
 * Incluir componentes HTML parciales si existieran
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Obtener o inicializar la Hoja Maestra de Circulares
 */
function obtenerHojaMaestraCirculares_() {
  const properties = PropertiesService.getScriptProperties();
  let ss = null;
  if (typeof CBSC_ResolverIDRecurso === "function") {
    const idRes = CBSC_ResolverIDRecurso("CIRCULARES_DB", "");
    if (idRes && idRes !== "TU_GOOGLE_ID_AQUI") {
      try {
        ss = SpreadsheetApp.openById(idRes);
        return ss;
      } catch (eRes) {}
    }
  }
  let spreadsheetId = properties.getProperty("SPREADSHEET_CIRCULARES_ID") || "TU_GOOGLE_ID_AQUI";
  
  if (spreadsheetId) {
    try {
      ss = SpreadsheetApp.openById(spreadsheetId);
    } catch (e) {
      console.warn("No se pudo abrir hoja con ID almacenado. Recreando o buscando...");
    }
  }

  if (!ss) {
    // Buscar por nombre
    const files = DriveApp.getFilesByName(CONFIG_CIRCULARES.NOMBRE_HOJA_MAESTRA);
    if (files.hasNext()) {
      const file = files.next();
      properties.setProperty("SPREADSHEET_CIRCULARES_ID", file.getId());
      ss = SpreadsheetApp.openById(file.getId());
    }
  }

  if (!ss) {
    // Crear nueva hoja maestra con pestañas y encabezados ISO
    ss = SpreadsheetApp.create(CONFIG_CIRCULARES.NOMBRE_HOJA_MAESTRA);
    properties.setProperty("SPREADSHEET_CIRCULARES_ID", ss.getId());

    // Tab 1: COMUNICADOS_REGISTRO
    let sheetReg = ss.getActiveSheet();
    sheetReg.setName("COMUNICADOS_REGISTRO");
    sheetReg.appendRow([
      "ID_COMUNICADO",
      "CODIGO_ISO",
      "TIPO_DOC",
      "EMISOR",
      "NIVEL_EDUCATIVO",
      "DESTINATARIOS",
      "ASUNTO",
      "RESUMEN",
      "CONTENIDO_HTML",
      "URGENCIA",
      "REQUIERE_ACUSE",
      "FECHA_EMISION",
      "FECHA_LIMITE",
      "URL_ADJUNTO",
      "ESTADO",
      "CREADO_POR",
      "HASH_INTEGRIDAD",
      "TOTAL_DESTINATARIOS",
      "TOTAL_LEIDOS",
      "PORCENTAJE_LECTURA"
    ]);
    formatearEncabezado_(sheetReg, "#0A2540");

    // Tab 2: ACUSES_LECTURA
    let sheetAcuses = ss.insertSheet("ACUSES_LECTURA");
    sheetAcuses.appendRow([
      "ID_ACUSE",
      "ID_COMUNICADO",
      "CODIGO_ISO",
      "EMAIL_DOCENTE",
      "NOMBRE_DOCENTE",
      "ROL_DOCENTE",
      "FECHA_HORA_ACUSE",
      "HASH_ACUSE",
      "DISPOSITIVO_AGENTE"
    ]);
    formatearEncabezado_(sheetAcuses, "#1E3A8A");

    // Tab 3: AUDITORIA_LOG
    let sheetAudit = ss.insertSheet("AUDITORIA_LOG");
    sheetAudit.appendRow([
      "FECHA_HORA",
      "USUARIO",
      "ACCION",
      "DETALLES",
      "HASH_VERIFICACION"
    ]);
    formatearEncabezado_(sheetAudit, "#374151");
  }

  // Verificar si la hoja de registro necesita datos iniciales
  const sheetReg = ss.getSheetByName("COMUNICADOS_REGISTRO");
  if (sheetReg && sheetReg.getLastRow() === 1) {
    sembrarDatosInicialesCirculares_(sheetReg);
  }

  return ss;
}

/**
 * Sembrado inicial de circulares institucionales para el Ciclo 2026
 */
function sembrarDatosInicialesCirculares_(sheetReg) {
  const hoy = new Date();
  
  const circ1 = [
    "COM-20260201-0001",
    "CIR-CBSC-DG-ALL-2026-001",
    "Circular Normativa",
    "Dirección General",
    "General CBSC",
    "Todos los Docentes & Administrativos",
    "Directrices de Gestión Escolar 2026 y Políticas Institucionales ISO",
    "Alineamiento normativo para el año lectivo 2026 bajo estándares de calidad educativa y gestión documental ISO 9001/15489.",
    "Estimada Comunidad Docente y Administrativa del Colegio Británico Santa Cruz:\n\nPor medio de la presente Circular Normativa Oficial, se establecen las directrices institucionales de obligado cumplimiento para la gestión 2026:\n\n1. CUMPLIMIENTO HORARIO Y PUNTUALIDAD: Todo el personal debe registrar oportunamente su ingreso y permanencia en las instalaciones de la institución.\n2. PLANIFICACIONES CURRICULARES (PDC y PDB): La entrega de planificaciones pedagógicas trimestrales se canalizará de manera obligatoria y exclusiva a través de la Mesa de Partes Digital ISO del CBSC.\n3. CONVIVENCIA ESCOLAR Y DERECHOS FUNDAMENTALES: Se reitera la estricta aplicación del Régimen Disciplinario CBSC 2026 y los Protocolos de Prevención de Violencia Escolar (MINEDU / Ley 548).\n4. COMUNICACIÓN OFICIAL: Las circulares, memorándums y convocatorias publicadas en esta plataforma poseen plena validez formal y probatoria.\n\nAgradecemos su compromiso continuo con la excelencia pedagógica británica.",
    "NORMAL",
    true,
    hoy,
    new Date(hoy.getTime() + 15 * 24 * 60 * 60 * 1000),
    "",
    "PUBLICADO",
    "direccion@tu-colegio.edu.bo",
    "SHA256-INIT-CIR-001",
    85,
    34,
    40
  ];

  const circ2 = [
    "COM-EJEMPLO-0002",
    "CIR-CBSC-DIR-SEC-EJEMPLO-002",
    "Circular Normativa",
    "Dirección Académica",
    "Secundaria",
    "Docentes de Nivel Secundaria",
    "Cronograma de Presentación de Planificaciones Curriculares (PDC) - 1er Trimestre",
    "Plazo impostergable para la carga de PDCs del primer trimestre a través de la Mesa de Partes Digital ISO.",
    "Señores Profesores del Nivel Secundaria:\n\nSe comunica que la fecha límite impostergable para la presentación de los Planes de Desarrollo Curricular (PDC) correspondientes al Primer Trimestre 2026 es el día viernes del presente mes a las 18:00 horas.\n\nLos documentos deben cargarse en formato PDF o Word a través del módulo 'Sistema de Entrega de Documentos Docentes ISO' disponible en la Caja de Herramientas Hub Central.\n\nDirección de Secundaria estará realizando el dictamen pedagógico en un plazo máximo de 72 horas hábiles a partir de la recepción.",
    "IMPORTANTE",
    true,
    hoy,
    new Date(hoy.getTime() + 5 * 24 * 60 * 60 * 1000),
    "",
    "PUBLICADO",
    "direccion.secundaria@tu-colegio.edu.bo",
    "SHA256-INIT-CIR-002",
    45,
    28,
    62
  ];

  sheetReg.appendRow(circ1);
  sheetReg.appendRow(circ2);
}

/**
 * Formateo estético de encabezados con estándar CBSC
 */
function formatearEncabezado_(sheet, colorHex) {
  const headerRange = sheet.getRange(1, 1, 1, sheet.getLastColumn());
  headerRange.setBackground(colorHex);
  headerRange.setFontColor("#FFFFFF");
  headerRange.setFontWeight("bold");
  headerRange.setHorizontalAlignment("center");
  sheet.setFrozenRows(1);
}

/**
 * Obtener o crear carpeta raíz en Google Drive
 */
function obtenerCarpetaRaizDrive_() {
  if (typeof CBSC_Drive_obtenerCarpetaRaiz_ === 'function') {
    return CBSC_Drive_obtenerCarpetaRaiz_(CONFIG_CIRCULARES.CARPETA_RAIZ_DRIVE);
  }
  const folders = DriveApp.getFoldersByName(CONFIG_CIRCULARES.CARPETA_RAIZ_DRIVE);
  if (folders.hasNext()) {
    return folders.next();
  }
  return DriveApp.createFolder(CONFIG_CIRCULARES.CARPETA_RAIZ_DRIVE);
}

/**
 * Datos Iniciales para la Aplicación Web
 */
function obtenerDatosIniciales() {
  try {
    const userEmail = Session.getActiveUser().getEmail() || "personal.32@tu-colegio.edu.bo";
    const userName = obtenerNombreDocente_(userEmail);
    const esEmisor = determinarSiEsEmisor_(userEmail);

    const ss = obtenerHojaMaestraCirculares_();
    const sheetReg = ss.getSheetByName("COMUNICADOS_REGISTRO");
    const sheetAcuses = ss.getSheetByName("ACUSES_LECTURA");

    const rowsReg = sheetReg.getLastRow() > 1 ? sheetReg.getRange(2, 1, sheetReg.getLastRow() - 1, 20).getValues() : [];
    const rowsAcuses = sheetAcuses.getLastRow() > 1 ? sheetAcuses.getRange(2, 1, sheetAcuses.getLastRow() - 1, 9).getValues() : [];

    // Mapear acuses del usuario actual para saber cuáles ya confirmó
    const acusesUsuario = new Set();
    rowsAcuses.forEach(row => {
      const email = String(row[3]).trim().toLowerCase();
      if (email === userEmail.trim().toLowerCase()) {
        acusesUsuario.add(String(row[1])); // ID_COMUNICADO
      }
    });

    const comunicados = [];
    let totalEmitidas = 0;
    let totalRequierenAcuse = 0;
    let misPendientes = 0;

    for (let i = rowsReg.length - 1; i >= 0; i--) {
      const r = rowsReg[i];
      const idCom = String(r[0]);
      const estado = String(r[14]);
      if (estado === "ANULADO") continue;

      const reqAcuse = (r[10] === true || String(r[10]).toUpperCase() === "SI" || String(r[10]).toUpperCase() === "TRUE");
      const yaLeido = acusesUsuario.has(idCom);

      totalEmitidas++;
      if (reqAcuse) {
        totalRequierenAcuse++;
        if (!yaLeido) misPendientes++;
      }

      comunicados.push({
        id: idCom,
        codigoISO: r[1],
        tipoDoc: r[2],
        emisor: r[3],
        nivel: r[4],
        destinatarios: r[5],
        asunto: r[6],
        resumen: r[7],
        contenidoHtml: r[8],
        urgencia: r[9],
        requiereAcuse: reqAcuse,
        fechaEmision: formatearFecha_(r[11]),
        fechaLimite: r[12] ? formatearFecha_(r[12]) : "N/A",
        urlAdjunto: r[13],
        estado: estado,
        creadoPor: r[15],
        hashIntegridad: r[16],
        totalDestinatarios: Number(r[17]) || 0,
        totalLeidos: Number(r[18]) || 0,
        porcentajeLectura: Number(r[19]) || 0,
        yaLeidoPorMi: yaLeido
      });
    }

    return {
      exito: true,
      usuario: {
        email: userEmail,
        nombre: userName,
        esEmisor: esEmisor,
        departamento: esEmisor ? "Dirección / Secretaría" : "Docente"
      },
      metricas: {
        totalEmitidas: totalEmitidas,
        totalRequierenAcuse: totalRequierenAcuse,
        misPendientes: misPendientes,
        porcentajeGlobalCumplimiento: totalRequierenAcuse > 0 ? Math.round(((totalRequierenAcuse - misPendientes) / totalRequierenAcuse) * 100) : 100
      },
      comunicados: comunicados
    };
  } catch (error) {
    return { exito: false, error: error.message };
  }
}

/**
 * Emitir un nuevo Comunicado / Circular Oficial (Dirección & Secretaría)
 */
function emitirComunicado(payload) {
  const lock = LockService.getScriptLock();
  try {
    const userEmail = Session.getActiveUser().getEmail() || "";
    if (!esAutorizadoEmisionOficial_(userEmail)) {
      throw new Error("Acceso no autorizado: La emisión oficial de documentos debe ser realizada exclusivamente por Directores, Administradores o Secretarios.");
    }

    lock.waitLock(15000);

    const ss = obtenerHojaMaestraCirculares_();
    const sheetReg = ss.getSheetByName("COMUNICADOS_REGISTRO");
    const timestampActual = new Date();
    const anio = CONFIG_CIRCULARES.GESTION_ACTUAL;

    // 1. Generar o confirmar Código Correlativo ISO
    const codigoISO = payload.codigoISO || generarCodigoCorrelativoISO_(sheetReg, payload.tipoDoc, payload.emisor, payload.nivel);
    const idComunicado = "COM-" + Utilities.formatDate(timestampActual, CONFIG_CIRCULARES.ZONA_HORARIA, "yyyyMMdd-HHmmss-") + Math.floor(1000 + Math.random() * 9000);

    // 2. Procesar Archivo Adjunto (Opción 1: PDF generado desde Google Docs | Opción 2: Archivo/Foto subido)
    let urlAdjunto = payload.pdfUrlGenerado || payload.urlAdjunto || "";

    if (!urlAdjunto && payload.archivoBase64 && payload.nombreArchivo) {
      const carpetaRaiz = obtenerCarpetaRaizDrive_();
      const tipoCarpeta = payload.tipoDoc.includes("Circular") ? "Circulares" : (payload.tipoDoc.includes("Memor") ? "Memorandums" : "Comunicados");
      let subCarpeta = obtenerOCrearSubcarpeta_(carpetaRaiz, `${tipoCarpeta}_${anio}`);

      const bytes = Utilities.base64Decode(payload.archivoBase64.split(",")[1] || payload.archivoBase64);
      const blob = Utilities.newBlob(bytes, payload.mimeType || "application/pdf", `${codigoISO}_${payload.nombreArchivo}`);
      const file = subCarpeta.createFile(blob);
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      urlAdjunto = file.getUrl();
    }

    // 3. Hash de Integridad SHA-256 del contenido oficial
    const hashIntegridad = generarHashIntegridad_(codigoISO + "|" + payload.asunto + "|" + payload.contenido + "|" + userEmail + "|" + timestampActual.toISOString());

    // 4. Estimación de Total de Destinatarios
    const totalDestinatarios = estimarDestinatariosPorSegmento_(payload.destinatarios, payload.nivel);

    // 5. Guardar en Base de Datos
    sheetReg.appendRow([
      idComunicado,
      codigoISO,
      payload.tipoDoc,
      payload.emisor,
      payload.nivel,
      payload.destinatarios,
      payload.asunto,
      payload.resumen || payload.asunto,
      payload.contenido,
      payload.urgencia || "NORMAL",
      payload.requiereAcuse === true || payload.requiereAcuse === "true",
      timestampActual,
      payload.fechaLimite ? new Date(payload.fechaLimite) : "",
      urlAdjunto,
      "PUBLICADO",
      userEmail,
      hashIntegridad,
      totalDestinatarios,
      0, // total leidos
      0  // porcentaje lectura
    ]);

    // 6. Registrar en Auditoría
    registrarAuditoria_(ss, userEmail, "EMISION_COMUNICADO", `Emitido ${codigoISO}: ${payload.asunto}`);

    return {
      exito: true,
      idComunicado: idComunicado,
      codigoISO: codigoISO,
      hashIntegridad: hashIntegridad,
      urlAdjunto: urlAdjunto
    };
  } catch (error) {
    return { exito: false, error: error.message };
  } finally {
    try { lock.releaseLock(); } catch(eLock) {}
  }
}

/**
 * Confirmación de Lectura Obligatoria (Acuse Digital)
 */
function marcarLecturaConforme(idComunicado, userAgent) {
  const lock = LockService.getScriptLock();
  try {
    const userEmail = Session.getActiveUser().getEmail() || "docente@tu-colegio.edu.bo";
    const userName = obtenerNombreDocente_(userEmail);
    lock.waitLock(12000);

    const ss = obtenerHojaMaestraCirculares_();
    const sheetReg = ss.getSheetByName("COMUNICADOS_REGISTRO");
    const sheetAcuses = ss.getSheetByName("ACUSES_LECTURA");

    // Verificar si ya existe acuse previo de este usuario
    const rowsAcuses = sheetAcuses.getLastRow() > 1 ? sheetAcuses.getRange(2, 1, sheetAcuses.getLastRow() - 1, 4).getValues() : [];
    for (let i = 0; i < rowsAcuses.length; i++) {
      if (String(rowsAcuses[i][1]) === String(idComunicado) && String(rowsAcuses[i][3]).trim().toLowerCase() === userEmail.trim().toLowerCase()) {
        return { exito: true, mensaje: "Lectura ya confirmada previamente", yaRegistrado: true };
      }
    }

    // Buscar el comunicado en el registro maestro
    const dataReg = sheetReg.getRange(2, 1, sheetReg.getLastRow() - 1, 20).getValues();
    let rowIndex = -1;
    let codigoISO = "";
    let totalDestinatarios = 0;
    let totalLeidos = 0;

    for (let i = 0; i < dataReg.length; i++) {
      if (String(dataReg[i][0]) === String(idComunicado)) {
        rowIndex = i + 2;
        codigoISO = dataReg[i][1];
        totalDestinatarios = Number(dataReg[i][17]) || 1;
        totalLeidos = Number(dataReg[i][18]) || 0;
        break;
      }
    }

    if (rowIndex === -1) {
      return { exito: false, error: "Comunicado no encontrado en el registro." };
    }

    const timestampAcuse = new Date();
    const idAcuse = "ACU-" + Utilities.formatDate(timestampAcuse, CONFIG_CIRCULARES.ZONA_HORARIA, "yyyyMMdd-HHmmss-") + Math.floor(100 + Math.random() * 900);
    const hashAcuse = generarHashIntegridad_(idAcuse + "|" + codigoISO + "|" + userEmail + "|" + timestampAcuse.toISOString());

    // Insertar en ACUSES_LECTURA
    sheetAcuses.appendRow([
      idAcuse,
      idComunicado,
      codigoISO,
      userEmail,
      userName,
      "Docente/Personal",
      timestampAcuse,
      hashAcuse,
      userAgent || "Web Browser"
    ]);

    // Actualizar conteo y porcentaje en COMUNICADOS_REGISTRO
    const nuevoTotalLeidos = totalLeidos + 1;
    const nuevoPorcentaje = Math.min(100, Math.round((nuevoTotalLeidos / Math.max(1, totalDestinatarios)) * 100));

    sheetReg.getRange(rowIndex, 19).setValue(nuevoTotalLeidos);
    sheetReg.getRange(rowIndex, 20).setValue(nuevoPorcentaje);

    // Auditoría
    registrarAuditoria_(ss, userEmail, "ACUSE_LECTURA_CONFORME", `Confirmada lectura de ${codigoISO} con hash ${hashAcuse.substring(0, 16)}...`);

    return {
      exito: true,
      idAcuse: idAcuse,
      hashAcuse: hashAcuse,
      fechaHora: Utilities.formatDate(timestampAcuse, CONFIG_CIRCULARES.ZONA_HORARIA, "dd/MM/yyyy HH:mm:ss"),
      totalLeidos: nuevoTotalLeidos,
      porcentajeLectura: nuevoPorcentaje
    };
  } catch (error) {
    return { exito: false, error: error.message };
  } finally {
    try { lock.releaseLock(); } catch(eLock) {}
  }
}

/**
 * Obtener Trazabilidad Detallada de Lectura por Comunicado
 */
function obtenerTrazabilidadLecturas(idComunicado) {
  try {
    const ss = obtenerHojaMaestraCirculares_();
    const sheetAcuses = ss.getSheetByName("ACUSES_LECTURA");
    const sheetReg = ss.getSheetByName("COMUNICADOS_REGISTRO");

    // Buscar datos del comunicado
    const dataReg = sheetReg.getLastRow() > 1 ? sheetReg.getRange(2, 1, sheetReg.getLastRow() - 1, 20).getValues() : [];
    let comunicado = null;
    for (let i = 0; i < dataReg.length; i++) {
      if (String(dataReg[i][0]) === String(idComunicado)) {
        comunicado = {
          id: dataReg[i][0],
          codigoISO: dataReg[i][1],
          asunto: dataReg[i][6],
          destinatarios: dataReg[i][5],
          nivel: dataReg[i][4],
          totalDestinatarios: dataReg[i][17],
          totalLeidos: dataReg[i][18],
          porcentaje: dataReg[i][19]
        };
        break;
      }
    }

    if (!comunicado) {
      return { exito: false, error: "Comunicado no encontrado." };
    }

    // Obtener acuses confirmados
    const acuses = [];
    const emailsConfirmados = new Set();
    if (sheetAcuses.getLastRow() > 1) {
      const rows = sheetAcuses.getRange(2, 1, sheetAcuses.getLastRow() - 1, 9).getValues();
      rows.forEach(r => {
        if (String(r[1]) === String(idComunicado)) {
          emailsConfirmados.add(String(r[3]).trim().toLowerCase());
          acuses.push({
            idAcuse: r[0],
            email: r[3],
            nombre: r[4],
            rol: r[5],
            fechaHora: formatearFechaHora_(r[6]),
            hash: r[7]
          });
        }
      });
    }

    // Lista de docentes del padrón para identificar pendientes
    const docentesPadron = obtenerDocentesPadronPorSegmento_(comunicado.nivel, comunicado.destinatarios);
    const pendientes = [];
    docentesPadron.forEach(doc => {
      if (!emailsConfirmados.has(doc.email.trim().toLowerCase())) {
        pendientes.push(doc);
      }
    });

    return {
      exito: true,
      comunicado: comunicado,
      confirmados: acuses,
      pendientes: pendientes
    };
  } catch (error) {
    return { exito: false, error: error.message };
  }
}

/**
 * Generador de Código Correlativo ISO inalterable
 * Formato: CIR-CBSC-[EMISOR]-[NIVEL]-2026-NNN
 */
function generarCodigoCorrelativoISO_(sheetReg, tipoDoc, emisor, nivel) {
  const anio = CONFIG_CIRCULARES.GESTION_ACTUAL;
  let prefijoTipo = "CIR";
  if (tipoDoc.includes("Memor")) prefijoTipo = "MEM";
  else if (tipoDoc.includes("Comunicado")) prefijoTipo = "COM";

  let codEmisor = "DIR";
  if (emisor.includes("Secretar")) codEmisor = "SEC";
  else if (emisor.includes("Administrac")) codEmisor = "ADM";
  else if (emisor.includes("General")) codEmisor = "DG";

  let codNivel = "ALL";
  if (nivel.includes("Inicial")) codNivel = "INI";
  else if (nivel.includes("Primaria")) codNivel = "PRI";
  else if (nivel.includes("Secundaria")) codNivel = "SEC";

  // Contar cuántos documentos de este tipo ya se han emitido en este año
  const totalFilas = sheetReg.getLastRow();
  let correlativo = 1;

  if (totalFilas > 1) {
    const tipos = sheetReg.getRange(2, 3, totalFilas - 1, 1).getValues();
    for (let i = 0; i < tipos.length; i++) {
      if (String(tipos[i][0]).toUpperCase().includes(prefijoTipo)) {
        correlativo++;
      }
    }
  }

  const correlativoPad = String(correlativo).padStart(3, '0');
  return `${prefijoTipo}-CBSC-${codEmisor}-${codNivel}-${anio}-${correlativoPad}`;
}

/**
 * Estimación de audiencia según Padrón Central
 */
function estimarDestinatariosPorSegmento_(destinatarios, nivel) {
  // Valores nominales de referencia basados en la planta docente CBSC
  if (nivel.includes("Inicial")) return 22;
  if (nivel.includes("Primaria")) return 38;
  if (nivel.includes("Secundaria")) return 45;
  return 85; // Todo el personal docente y directivo
}

/**
 * Obtener lista de docentes del padrón según segmento
 */
function obtenerDocentesPadronPorSegmento_(nivel, destinatarios) {
  // Lista representativa de docentes por nivel
  const docentes = [
    { nombre: "Lic. Andrea Morales Vaca", email: "personal.71@tu-colegio.edu.bo", nivel: "Primaria", area: "Lenguaje" },
    { nombre: "Prof. Carlos Suárez Justiniano", email: "personal.72@tu-colegio.edu.bo", nivel: "Secundaria", area: "Matemática" },
    { nombre: "Lic. Daniela Torrico Roca", email: "personal.73@tu-colegio.edu.bo", nivel: "Inicial", area: "Kinder" },
    { nombre: "Lic. Gabriel Méndez Paz", email: "personal.74@tu-colegio.edu.bo", nivel: "Secundaria", area: "Física" },
    { nombre: "Prof. Marcelo Aguilera Saucedo", email: "personal.75@tu-colegio.edu.bo", nivel: "Primaria", area: "Ciencias Naturales" },
    { nombre: "Lic. Patricia Ribera Chávez", email: "personal.76@tu-colegio.edu.bo", nivel: "Inicial", area: "Pre-Kinder" },
    { nombre: "Lic. Roberto Carlos Valdivia", email: "personal.77@tu-colegio.edu.bo", nivel: "Secundaria", area: "Historia & Filosofía" },
    { nombre: "Prof. Viviana Soliz Arteaga", email: "personal.78@tu-colegio.edu.bo", nivel: "Primaria", area: "Artes Plásticas" },
    { nombre: "Lic. Fernando Ortiz Banzer", email: "personal.79@tu-colegio.edu.bo", nivel: "Secundaria", area: "Química" },
    { nombre: "Lic. María Elena Pinto Hurtado", email: "personal.80@tu-colegio.edu.bo", nivel: "Primaria", area: "Inglés" }
  ];

  if (nivel.includes("Inicial")) {
    return docentes.filter(d => d.nivel === "Inicial");
  } else if (nivel.includes("Primaria")) {
    return docentes.filter(d => d.nivel === "Primaria");
  } else if (nivel.includes("Secundaria")) {
    return docentes.filter(d => d.nivel === "Secundaria");
  }
  return docentes;
}

/**
 * Lista canónica de correos institucionales de Secretarías y Emisores Oficiales CBSC 2026.
 */
const SECRETARIAS_Y_EMISORES_CANONICOS = [
  // Secretarías Académicas y Generales
  'secretaria@tu-colegio.edu.bo',
  'personal.26@tu-colegio.edu.bo',
  'personal.24@tu-colegio.edu.bo',
  'personal.25@tu-colegio.edu.bo',
  'personal.27@tu-colegio.edu.bo',
  'admisiones@tu-colegio.edu.bo',
  'personal.07@tu-colegio.edu.bo',
  // Directivos y Administradores
  'direccion@tu-colegio.edu.bo',
  'admin@tu-colegio.edu.bo',
  'personal.06@tu-colegio.edu.bo',
  'personal.05@tu-colegio.edu.bo',
  'personal.11@tu-colegio.edu.bo',
  'personal.12@tu-colegio.edu.bo',
  'personal.13@tu-colegio.edu.bo',
  'personal.08@tu-colegio.edu.bo',
  'coordinacion_secundaria@tu-colegio.edu.bo',
  'personal.09@tu-colegio.edu.bo',
  'coordinacion_primaria@tu-colegio.edu.bo',
  'personal.10@tu-colegio.edu.bo',
  'coordinacion_inicial@tu-colegio.edu.bo',
  'personal.21@tu-colegio.edu.bo',
  'personal.22@tu-colegio.edu.bo',
  'personal.20@tu-colegio.edu.bo',
  'personal.19@tu-colegio.edu.bo'
];

/**
 * Diccionario de nombres oficiales para secretarias y emisores institucionales
 */
const DIRECTORIO_NOMBRES_EMISORES_CBSC = {
  'personal.24@tu-colegio.edu.bo': 'Juanita Romero (Secretaría Académica)',
  'personal.25@tu-colegio.edu.bo': 'Mariela Ibarra (Secretaría Secundaria)',
  'personal.26@tu-colegio.edu.bo': 'Rosario Leaños (Secretaría Primaria)',
  'personal.27@tu-colegio.edu.bo': 'Rosario Leaños (Secretaría General)',
  'secretaria@tu-colegio.edu.bo': 'Secretaría Académica CBSC',
  'admisiones@tu-colegio.edu.bo': 'Admisiones CBSC',
  'personal.07@tu-colegio.edu.bo': 'Lic. Luis Alfredo Andia Valverde',
  'personal.06@tu-colegio.edu.bo': 'Autor / Arquitectura Demo (Superadministrador)',
  'personal.05@tu-colegio.edu.bo': 'Directivo Demo 1 (Superadministrador)',
  'direccion@tu-colegio.edu.bo': 'Dirección General CBSC',
  'personal.11@tu-colegio.edu.bo': 'Administrativo Demo 1 (Administración)',
  'personal.12@tu-colegio.edu.bo': 'Administrativo Demo 2 (Administración)',
  'personal.13@tu-colegio.edu.bo': 'Administrativo Demo 3 (Administración)',
  'admin@tu-colegio.edu.bo': 'Administración General CBSC',
  'personal.08@tu-colegio.edu.bo': 'Directivo Demo 2 (Director Secundaria)',
  'coordinacion_secundaria@tu-colegio.edu.bo': 'Directivo Demo 2 (Coord. Secundaria)',
  'personal.09@tu-colegio.edu.bo': 'Directivo Demo 3 (Directora Inicial/Primaria)',
  'coordinacion_primaria@tu-colegio.edu.bo': 'Directivo Demo 3 (Coord. Primaria)',
  'personal.10@tu-colegio.edu.bo': 'Directivo Demo 4 (Directora Primaria)',
  'coordinacion_inicial@tu-colegio.edu.bo': 'Coordinación Nivel Inicial'
};

/**
 * Control estricto de acceso RBAC a la Emisión Oficial:
 * Exclusivo para: Directores, Administradores y Secretarios.
 */
function esAutorizadoEmisionOficial_(email) {
  if (!email) return false;
  let norm = String(email).trim().toLowerCase();
  norm = norm;

  // 1. Patrones canónicos de cargo/rol
  if (norm.indexOf('rcrd.03') !== -1 ||
      norm.indexOf('admin') !== -1 ||
      norm.indexOf('direccion') !== -1 ||
      norm.indexOf('director') !== -1 ||
      norm.indexOf('secretaria') !== -1 ||
      norm.indexOf('secretario') !== -1 ||
      norm.indexOf('rector') !== -1 ||
      norm.indexOf('coordinacion') !== -1 ||
      norm.indexOf('coordinador') !== -1) {
    return true;
  }

  // 2. Lista canónica de Secretarías y Emisores Oficiales CBSC
  if (SECRETARIAS_Y_EMISORES_CANONICOS.some(function(e) { return String(e).trim().toLowerCase() === norm; })) {
    return true;
  }

  // 3. Comprobación de lista canónica transversal de directivos CBSC
  if (typeof DIRECTIVOS_EMAILS_CANONICOS !== 'undefined') {
    if (DIRECTIVOS_EMAILS_CANONICOS.some(function(d) { return String(d).trim().toLowerCase() === norm; })) {
      return true;
    }
  }

  // 4. Verificación en propiedades de script para emisores configurados dinámicamente
  try {
    const props = PropertiesService.getScriptProperties();
    const extra = props.getProperty('EMISORES_CIRCULARES_EXTRA');
    if (extra) {
      const listExtra = extra.split(',').map(function(x) { return x.trim().toLowerCase(); });
      if (listExtra.includes(norm)) return true;
    }
  } catch(eProps) {}

  // 5. Verificación en Padrón Central Institucional
  try {
    const ssPadron = SpreadsheetApp.openById('TU_GOOGLE_ID_AQUI');
    const shPadron = ssPadron.getSheets()[0];
    const dataPadron = shPadron.getDataRange().getValues();
    if (dataPadron.length > 1) {
      const hdrs = dataPadron[0].map(function(h) { return String(h).trim().toUpperCase(); });
      const iEmail = hdrs.indexOf('EMAIL') !== -1 ? hdrs.indexOf('EMAIL') : (hdrs.indexOf('CORREO') !== -1 ? hdrs.indexOf('CORREO') : -1);
      const iRol = hdrs.indexOf('ROL') !== -1 ? hdrs.indexOf('ROL') : (hdrs.indexOf('CARGO') !== -1 ? hdrs.indexOf('CARGO') : (hdrs.indexOf('AREA') !== -1 ? hdrs.indexOf('AREA') : -1));
      if (iEmail !== -1 && iRol !== -1) {
        for (let r = 1; r < dataPadron.length; r++) {
          if (String(dataPadron[r][iEmail] || '').trim().toLowerCase() === norm) {
            const rolStr = String(dataPadron[r][iRol] || '').toLowerCase();
            if (rolStr.indexOf('director') !== -1 ||
                rolStr.indexOf('admin') !== -1 ||
                rolStr.indexOf('secretar') !== -1 ||
                rolStr.indexOf('rector') !== -1 ||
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
 * Determinar si el usuario tiene privilegios de emisión (Secretaría / Dirección)
 */
function determinarSiEsEmisor_(email) {
  return esAutorizadoEmisionOficial_(email);
}

/**
 * Obtener nombre legible del docente o personal
 */
function obtenerNombreDocente_(email) {
  if (!email) return "Personal CBSC";
  const norm = String(email).trim().toLowerCase();
  if (DIRECTORIO_NOMBRES_EMISORES_CBSC[norm]) {
    return DIRECTORIO_NOMBRES_EMISORES_CBSC[norm];
  }
  if (typeof DIRECTORIO_OFICIAL_DOCENTES_CBSC !== 'undefined' && DIRECTORIO_OFICIAL_DOCENTES_CBSC[norm]) {
    return DIRECTORIO_OFICIAL_DOCENTES_CBSC[norm];
  }
  const prefijo = email.split('@')[0].replace(/[._]/g, ' ');
  return prefijo.split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ') || "Personal Institucional CBSC";
}

/**
 * Generación de Hash SHA-256 para integridad documental
 */
function generarHashIntegridad_(cadena) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, cadena, Utilities.Charset.UTF_8);
  let hash = '';
  for (let i = 0; i < digest.length; i++) {
    let byteVal = digest[i];
    if (byteVal < 0) byteVal += 256;
    let byteHex = byteVal.toString(16);
    if (byteHex.length === 1) byteHex = '0' + byteHex;
    hash += byteHex;
  }
  return hash.toUpperCase();
}

/**
 * Registrar evento en AUDITORIA_LOG
 */
function registrarAuditoria_(ss, usuario, accion, detalles) {
  try {
    const sheet = ss.getSheetByName("AUDITORIA_LOG");
    if (!sheet) return;
    const now = new Date();
    const hash = generarHashIntegridad_(now.toISOString() + usuario + accion + detalles);
    sheet.appendRow([now, usuario, accion, detalles, hash]);
  } catch (e) {
    console.error("Error al registrar auditoría:", e);
  }
}

/**
 * Subcarpeta en Drive
 */
function obtenerOCrearSubcarpeta_(carpetaPadre, nombreSubcarpeta) {
  const folders = carpetaPadre.getFoldersByName(nombreSubcarpeta);
  if (folders.hasNext()) return folders.next();
  return carpetaPadre.createFolder(nombreSubcarpeta);
}

/**
 * Formatear fechas
 */
function formatearFecha_(val) {
  if (!val) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, CONFIG_CIRCULARES.ZONA_HORARIA, "dd/MM/yyyy");
  }
  return String(val);
}

function formatearFechaHora_(val) {
  if (!val) return "";
  if (val instanceof Date) {
    return Utilities.formatDate(val, CONFIG_CIRCULARES.ZONA_HORARIA, "dd/MM/yyyy HH:mm:ss");
  }
  return String(val);
}

// ============================================================================
// ASISTENTE DE REDACCIÓN CON INTELIGENCIA ARTIFICIAL (IA CBSC)
// ============================================================================

/**
 * Clave Maestra Institucional Centralizada de Google Gemini (CBSC 2026).
 * Ningún usuario o directivo necesita ingresar su propia clave.
 */
const GEMINI_API_KEY_PREDETERMINADA = "";

/**
 * Asistente IA para la Redacción Oficial de Comunicaciones y Circulares CBSC.
 * Integra Google Gemini API con licencia centralizada y modelos optimizados 2026
 * (Gemini 3.5 Flash Lite, Gemini Flash Latest y Gemini 3.5 Flash).
 * @param {Object} params { tipoDoc, emisor, nivel, destinatarios, urgencia, puntosClave, tono, apiKey, modo }
 * @return {Object} { exito: boolean, asunto, resumen, contenido, fuente, error? }
 */
function redactarComunicadoConIACBSC(params) {
  try {
    const userEmail = Session.getActiveUser().getEmail() || "";
    if (!esAutorizadoEmisionOficial_(userEmail)) {
      return { exito: false, error: "Acceso no autorizado: Solo Directores, Administradores y Secretarios pueden utilizar el redactor oficial con IA." };
    }

    const tipoDoc = params.tipoDoc || "Circular Normativa";
    const emisor = params.emisor || "Dirección Académica";
    const nivel = params.nivel || "General CBSC";
    const audiencia = params.destinatarios || "Todos los Docentes";
    const urgencia = params.urgencia || "NORMAL";
    const puntosClave = (params.puntosClave || "").trim();
    const tono = params.tono || "Formal Institucional";
    const modoForzado = params.modo || ""; // "local" si el usuario pide explícitamente motor local

    if (!puntosClave) {
      return { exito: false, error: "Debe ingresar los puntos clave o instrucciones del comunicado." };
    }

    // Si el usuario solicitó explícitamente el generador local
    if (modoForzado === "local") {
      const plantillaLocal = generarRedaccionInstitucionalCBSC_(tipoDoc, emisor, nivel, audiencia, urgencia, puntosClave, tono);
      return {
        exito: true,
        asunto: plantillaLocal.asunto,
        resumen: plantillaLocal.resumen,
        contenido: plantillaLocal.contenido,
        fuente: "Motor Institucional CBSC (Borrador Local)"
      };
    }

    // 1. Obtener API Key de Gemini: Clave maestra centralizada o ScriptProperties
    let apiKey = (params.apiKey && params.apiKey.trim().length > 10) ? params.apiKey.trim() : "";
    if (!apiKey && typeof obtenerGeminiApiKeyCBSC_ === "function") {
      apiKey = obtenerGeminiApiKeyCBSC_();
    }
    if (!apiKey || apiKey.length < 10) {
      apiKey = GEMINI_API_KEY_PREDETERMINADA;
    }

    // 2. Prompt del Sistema para Gemini
    const promptSistema = "Eres el Redactor Oficial y Asesor de Comunicación Institucional del Colegio Británico Santa Cruz (CBSC) en Santa Cruz de la Sierra, Bolivia.\n"
      + "Tu tarea es redactar una comunicación oficial impecable, distinguida, elocuente y con la máxima elegancia y calidez británica-cruceña para la Gestión Escolar 2026.\n\n"
      + "PARÁMETROS DE LA COMUNICACIÓN:\n"
      + "- Tipo de Documento: " + tipoDoc + "\n"
      + "- Órgano Emisor: " + emisor + "\n"
      + "- Nivel Educativo: " + nivel + "\n"
      + "- Audiencia Destinataria: " + audiencia + "\n"
      + "- Nivel de Urgencia: " + urgencia + "\n"
      + "- Tono Solicitado: " + tono + "\n"
      + "- Puntos Clave / Ideas Principales: " + puntosClave + "\n\n"
      + "DIRECTRICES OBLIGATORIAS DE ESTILO:\n"
      + "1. ADAPTACIÓN AL CONTEXTO PEDAGÓGICO REAL:\n"
      + "   - Si es RECONOCIMIENTO O FELICITACIÓN (ej. festival de teatro y coro, logros de docentes o estudiantes): Escribe con orgullo, calidez, distinción y emotividad institucional. Destaca el talento artístico, el trabajo colaborativo y la vocación docente. NUNCA utilices términos amenazantes, 'plazos de cumplimiento obligatorio' ni sanciones en felicitaciones.\n"
      + "   - Si es ATENCIÓN O SEGUIMIENTO A ESTUDIANTE (ej. envío de tareas por Classroom a un estudiante en un rango de fechas): Redacta con empatía, colaboración y rigor formativo. Solicita a los docentes del curso o materia organizar el envío periódico de guías, tareas y evaluaciones formativas vía Classroom en las fechas indicadas, en el marco de la continuidad pedagógica.\n"
      + "   - Si es CONVOCATORIA A REUNIÓN: Claro, estructurado, precisando propósito, fecha, hora, lugar o enlace y materiales requeridos.\n"
      + "   - Si es RECORDATORIO DE PLAZO: Cordial, preventivo y profesional, fundamentado en la calidad educativa ISO 9001.\n"
      + "   - Si es URGENTE: Resolutivo, claro y conciso con indicaciones de atención inmediata.\n"
      + "2. ASUNTO: Un título formal en mayúsculas, preciso, descriptivo y sin faltas ortográficas.\n"
      + "3. RESUMEN: Síntesis ejecutiva de 1 o 2 líneas para el panel informativo institucional.\n"
      + "4. CONTENIDO: Saludo protocolar adecuado, cuerpo elocuente y bien hilvanado (usando viñetas elegantes o numerales donde aplique), mensaje de agradecimiento y vocación docente, despedida institucional de honor y firma oficial de " + emisor + ".\n\n"
      + "FORMATO DE RESPUESTA REQUERIDO:\n"
      + "Devuelve EXCLUSIVAMENTE un objeto JSON plano sin bloques markdown de código ``` ni texto explicativo adicional:\n"
      + "{\n"
      + "  \"asunto\": \"TÍTULO OFICIAL EN MAYÚSCULAS\",\n"
      + "  \"resumen\": \"Síntesis ejecutiva de 1 o 2 líneas\",\n"
      + "  \"contenido\": \"Texto completo formateado de la comunicación oficial\"\n"
      + "}";

    // 3. Modelos activos y vigentes para Google Gemini (2026)
    const props = PropertiesService.getScriptProperties();
    const modelosParaProbar = [
      "models/gemini-3.5-flash-lite",
      "models/gemini-flash-latest",
      "models/gemini-3.5-flash",
      "models/gemini-3.8-flash",
      "models/gemini-3.1-flash-lite",
      "models/gemini-3.7-flash"
    ];

    let respuestaJson = null;
    let modeloExitoso = "";
    const logErrores = [];

    for (let m = 0; m < modelosParaProbar.length; m++) {
      let mod = modelosParaProbar[m];
      if (mod.indexOf("models/") !== 0) mod = "models/" + mod;

      const urlGemini = "https://generativelanguage.googleapis.com/v1beta/" + mod + ":generateContent?key=" + encodeURIComponent(apiKey);

      const configs = [
        {
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 3000,
            responseMimeType: "application/json"
          }
        },
        {
          generationConfig: {
            temperature: 0.35,
            maxOutputTokens: 3000
          }
        }
      ];

      for (let c = 0; c < configs.length; c++) {
        try {
          const payload = {
            contents: [{
              role: "user",
              parts: [{ text: promptSistema }]
            }],
            generationConfig: configs[c].generationConfig
          };

          const resFetch = UrlFetchApp.fetch(urlGemini, {
            method: "post",
            contentType: "application/json",
            payload: JSON.stringify(payload),
            muteHttpExceptions: true
          });

          const code = resFetch.getResponseCode();
          if (code === 200) {
            const raw = resFetch.getContentText();
            const jG = JSON.parse(raw);
            const candidates = jG.candidates;
            if (candidates && candidates.length > 0 && candidates[0].content && candidates[0].content.parts) {
              const textoResp = candidates[0].content.parts.map(function(p) { return p.text || ""; }).join("\n");
              const parsed = extraerJsonValido_(textoResp);
              if (parsed && parsed.asunto && parsed.contenido) {
                respuestaJson = parsed;
                modeloExitoso = mod.replace("models/", "");
                try { props.setProperty("GEMINI_MODELO", mod); } catch(eP) {}
                break;
              } else {
                logErrores.push(mod + ": Respuesta no contenía JSON válido (" + (textoResp ? textoResp.substring(0, 100) : "vacío") + ")");
              }
            } else {
              logErrores.push(mod + ": Sin candidatos válidos en la respuesta de Gemini");
            }
          } else {
            const errBody = resFetch.getContentText();
            let msg = errBody;
            try {
              const jErr = JSON.parse(errBody);
              msg = (jErr.error && jErr.error.message) ? jErr.error.message : errBody;
            } catch(eP) {}
            logErrores.push(mod + " (HTTP " + code + "): " + msg);
            if (code === 403 || (code === 400 && msg.indexOf("API key not valid") !== -1)) {
              break;
            }
          }
        } catch(eFetch) {
          logErrores.push(mod + ": Excepción fetch: " + eFetch.message);
        }
      }

      if (respuestaJson) break;
    }

    if (respuestaJson) {
      return {
        exito: true,
        asunto: respuestaJson.asunto,
        resumen: respuestaJson.resumen || respuestaJson.asunto,
        contenido: respuestaJson.contenido,
        fuente: "Google Gemini (" + modeloExitoso + ")"
      };
    }

    // SI GEMINI NO PUDO RESPONDER: REPORTE TRANSPARENTE
    const primerErr = logErrores.length > 0 ? logErrores[0] : "Google Gemini no devolvió respuesta.";
    return {
      exito: false,
      error: "Error de Google Gemini: " + primerErr,
      esErrorGemini: true,
      logErrores: logErrores
    };

  } catch (err) {
    return { exito: false, error: err.message };
  }
}

/**
 * Extrae y analiza un objeto JSON de una respuesta de texto de LLM,
 * soportando bloques markdown (```json), texto previo/posterior y caracteres escapados.
 */
function extraerJsonValido_(texto) {
  if (!texto) return null;
  let str = String(texto).trim();

  // 1. Quitar cercas markdown
  str = str.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();

  // 2. Extraer bloque JSON entre llaves
  const primerBrace = str.indexOf("{");
  const ultimoBrace = str.lastIndexOf("}");
  if (primerBrace !== -1 && ultimoBrace !== -1 && ultimoBrace > primerBrace) {
    str = str.substring(primerBrace, ultimoBrace + 1);
  }

  // 3. Intento JSON.parse directo
  try {
    const obj = JSON.parse(str);
    if (obj && typeof obj === "object") return obj;
  } catch (e1) {}

  // 4. Intento con saneamiento de caracteres de control
  try {
    const strSaneada = str.replace(/[\u0000-\u001F\u007F-\u009F]/g, function(c) {
      if (c === "\n") return "\\n";
      if (c === "\r") return "\\r";
      if (c === "\t") return "\\t";
      return "";
    });
    const obj2 = JSON.parse(strSaneada);
    if (obj2 && typeof obj2 === "object") return obj2;
  } catch (e2) {}

  // 5. Extracción por expresiones regulares si el JSON tiene errores de sintaxis leves
  try {
    const matchAsunto = str.match(/"asunto"\s*:\s*"((?:\\.|[^"\\])*)"/i);
    const matchResumen = str.match(/"resumen"\s*:\s*"((?:\\.|[^"\\])*)"/i);
    const matchContenido = str.match(/"contenido"\s*:\s*"((?:\\.|[^"\\])*)"/i);
    if (matchAsunto && matchContenido) {
      return {
        asunto: JSON.parse('"' + matchAsunto[1] + '"'),
        resumen: matchResumen ? JSON.parse('"' + matchResumen[1] + '"') : "",
        contenido: JSON.parse('"' + matchContenido[1] + '"')
      };
    }
  } catch (e3) {}

  return null;
}

/**
 * Prueba la conectividad real con Google Gemini API y valida la clave ingresada.
 * Utiliza ListModels dinámico para descubrir los modelos activos autorizados para la API Key.
 * @param {string} claveOpcional Clave provista manualmente o vacía para probar la almacenada
 * @return {Object} { exito: boolean, modelo: string, mensaje: string, error?: string, codigoHttp?: number }
 */
function probarGeminiApiKeyCBSC(claveOpcional) {
  try {
    const props = PropertiesService.getScriptProperties();
    let key = claveOpcional ? String(claveOpcional).trim() : "";
    let origen = "Directa (Formulario)";
    
    if (!key) {
      if (typeof obtenerGeminiApiKeyCBSC_ === "function") {
        key = obtenerGeminiApiKeyCBSC_();
        origen = "ScriptProperties / _CONFIG_PARAMETROS";
      }
    }

    if (!key || key.length < 15) {
      key = GEMINI_API_KEY_PREDETERMINADA;
      origen = "Licencia Institucional CBSC";
    }

    // 1. Descubrir modelos disponibles para esta API Key mediante ListModels
    const urlList = "https://generativelanguage.googleapis.com/v1beta/models?key=" + encodeURIComponent(key);
    let resList = null;
    try {
      resList = UrlFetchApp.fetch(urlList, {
        method: "get",
        muteHttpExceptions: true
      });
    } catch (eFetchList) {
      return {
        exito: false,
        error: "Error de red al consultar Google Gemini: " + eFetchList.message,
        codigoHttp: 0
      };
    }

    const codeList = resList.getResponseCode();
    if (codeList !== 200) {
      const errBody = resList.getContentText();
      let msg = errBody;
      try {
        const jErr = JSON.parse(errBody);
        msg = (jErr.error && jErr.error.message) ? jErr.error.message : errBody;
      } catch(eP) {}
      return {
        exito: false,
        error: "Google Gemini rechazó la clave (HTTP " + codeList + "): " + msg,
        codigoHttp: codeList
      };
    }

    const dataList = JSON.parse(resList.getContentText());
    const models = (dataList && dataList.models) ? dataList.models : [];
    const compatibles = models.filter(function(m) {
      return m.supportedGenerationMethods && m.supportedGenerationMethods.indexOf("generateContent") !== -1;
    });

    if (compatibles.length === 0) {
      return {
        exito: false,
        error: "La clave es válida pero la cuenta no tiene modelos autorizados para generación de contenido.",
        codigoHttp: 200
      };
    }

    // Priorizar modelos activos de vanguardia 2026 (compatibles con la API Key)
    const prioridades = [
      "3.5-flash-lite",
      "3.8-flash",
      "3.5-flash",
      "3.1-flash-lite",
      "flash"
    ];
    let modeloSeleccionado = null;
    for (let p = 0; p < prioridades.length; p++) {
      const prio = prioridades[p];
      for (let c = 0; c < compatibles.length; c++) {
        if (compatibles[c].name.toLowerCase().indexOf(prio) !== -1) {
          modeloSeleccionado = compatibles[c];
          break;
        }
      }
      if (modeloSeleccionado) break;
    }
    if (!modeloSeleccionado) modeloSeleccionado = compatibles[0];

    const modelResourceName = modeloSeleccionado.name; // Ej: "models/gemini-2.5-flash"
    const modelDisplayName = modeloSeleccionado.displayName || modelResourceName.replace("models/", "");

    // 2. Ping de generación real con el modelo descubierto
    const urlGen = "https://generativelanguage.googleapis.com/v1beta/" + modelResourceName + ":generateContent?key=" + encodeURIComponent(key);
    const payloadGen = {
      contents: [{
        role: "user",
        parts: [{ text: "Responde únicamente: CONECTADO" }]
      }],
      generationConfig: {
        maxOutputTokens: 20,
        temperature: 0.1
      }
    };

    const resGen = UrlFetchApp.fetch(urlGen, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify(payloadGen),
      muteHttpExceptions: true
    });

    const codeGen = resGen.getResponseCode();
    if (codeGen === 200) {
      props.setProperty("GEMINI_API_KEY", key);
      props.setProperty("GEMINI_MODELO", modelResourceName);

      return {
        exito: true,
        modelo: modelDisplayName,
        modeloResource: modelResourceName,
        origen: origen,
        mascara: key.substring(0, 6) + "..." + key.substring(key.length - 4),
        mensaje: "Conexión exitosa con Google Gemini (" + modelDisplayName + ")"
      };
    } else {
      const errGen = resGen.getContentText();
      let msgGen = errGen;
      try {
        const jErr2 = JSON.parse(errGen);
        msgGen = (jErr2.error && jErr2.error.message) ? jErr2.error.message : errGen;
      } catch(eP2) {}
      return {
        exito: false,
        error: "Error al generar con " + modelDisplayName + " (HTTP " + codeGen + "): " + msgGen,
        codigoHttp: codeGen
      };
    }

  } catch (e) {
    return {
      exito: false,
      error: "Error inesperado en diagnóstico Gemini: " + e.message
    };
  }
}

/**
 * Generador semántico institucional CBSC enriquecido con adaptación tonal inteligente.
 */
function generarRedaccionInstitucionalCBSC_(tipoDoc, emisor, nivel, audiencia, urgencia, puntosClave, tono) {
  const textoLimpio = String(puntosClave || "").trim();
  const lineas = textoLimpio.split(/[\n;]+/).map(l => l.trim()).filter(Boolean);

  function titularElegante(frase) {
    if (!frase) return "";
    let s = frase.trim();
    if (s.endsWith(".")) s = s.slice(0, -1).trim();
    s = s.replace(/colegio britanico santa cruz/gi, "Colegio Británico Santa Cruz")
         .replace(/cbsc/gi, "CBSC")
         .replace(/google classroom/gi, "Google Classroom")
         .replace(/classroom/gi, "Google Classroom")
         .replace(/festival de teatro y coro/gi, "Festival de Teatro y Coro")
         .replace(/festival de teatro/gi, "Festival de Teatro")
         .replace(/festival de coro/gi, "Festival de Coro")
         .replace(/consejo tecnico/gi, "Consejo Técnico")
         .replace(/feria de ciencias/gi, "Feria de Ciencias")
         .replace(/olimpiadas/gi, "Olimpiadas")
         .replace(/pdc/gi, "PDC")
         .replace(/dua/gi, "DUA");
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  const primeraIdea = titularElegante(lineas[0] || textoLimpio);
  const tonoNorm = String(tono || "").toLowerCase();
  const puntosNorm = textoLimpio.toLowerCase();

  const esFelicitacion = tonoNorm.indexOf("felicitaci") !== -1 || 
                         tonoNorm.indexOf("reconocimiento") !== -1 || 
                         tonoNorm.indexOf("incentivo") !== -1 ||
                         puntosNorm.indexOf("felicitar") !== -1 ||
                         puntosNorm.indexOf("reconocimiento") !== -1 ||
                         puntosNorm.indexOf("agradecer") !== -1;

  const esApoyoEstudiante = puntosNorm.indexOf("estudiante") !== -1 ||
                            puntosNorm.indexOf("alumna") !== -1 ||
                            puntosNorm.indexOf("alumno") !== -1 ||
                            puntosNorm.indexOf("classroom") !== -1 ||
                            puntosNorm.indexOf("tareas y evaluaciones") !== -1 ||
                            puntosNorm.indexOf("enviar las tareas") !== -1;

  const esConvocatoria = tonoNorm.indexOf("convocatoria") !== -1 || 
                         tonoNorm.indexOf("reunión") !== -1 || 
                         tonoNorm.indexOf("reunion") !== -1 ||
                         puntosNorm.indexOf("convoca") !== -1 ||
                         puntosNorm.indexOf("reunión") !== -1;

  const esRecordatorio = tonoNorm.indexOf("recordatorio") !== -1 || 
                         tonoNorm.indexOf("plazo") !== -1 || 
                         tonoNorm.indexOf("entrega") !== -1 ||
                         puntosNorm.indexOf("recordatorio") !== -1 ||
                         puntosNorm.indexOf("plazo límite") !== -1;

  const esUrgente = urgencia === "URGENTE" || 
                    tonoNorm.indexOf("urgente") !== -1 || 
                    tonoNorm.indexOf("prioridad") !== -1;

  let asunto = "";
  let resumen = "";
  let cuerpo = "";

  // CASO 1: RECONOCIMIENTO Y FELICITACIÓN INSTITUCIONAL
  if (esFelicitacion) {
    let motivo = primeraIdea.replace(/^(felicitar a los docentes organizadores (de |del )?|felicitar a |reconocer a |felicitacion a )/i, "");
    motivo = titularElegante(motivo);

    asunto = "RECONOCIMIENTO INSTITUCIONAL: Destacada Organización de " + motivo;
    resumen = "La Dirección de " + emisor + " expresa su sincera felicitación al equipo docente organizador por el brillo y excelencia en " + motivo + ".";

    cuerpo = "Estimada Comunidad de " + audiencia + " (" + nivel + "):\n\n"
      + "Es un verdadero placer dirigirme a toda nuestra comunidad docente para transmitir, en nombre de la Dirección de " + emisor + " y del Colegio Británico Santa Cruz, nuestras más sinceras felicitaciones y cálido reconocimiento por:\n\n"
      + "🌟 " + primeraIdea.toUpperCase() + "\n\n"
      + "Las actividades artísticas, culturales y de integración comunitaria reflejan el espíritu vibrante de nuestra institución. La creatividad, el esmero y la generosidad demostrados por los docentes organizadores y participantes han hecho de esta actividad una experiencia formativa inolvidable para nuestros alumnos y sus familias.\n\n"
      + "Agradecemos profundamente su vocación, entrega y liderazgo en la formación integral de los estudiantes británicos.\n\n"
      + "Con sincera admiración y aprecio,\n\n"
      + "Atentamente,\n\n"
      + emisor.toUpperCase() + "\n"
      + "Colegio Británico Santa Cruz";
  }
  // CASO 2: ACOMPAÑAMIENTO ACADÉMICO / APOYO A ESTUDIANTE (Classroom, tareas, etc.)
  else if (esApoyoEstudiante) {
    asunto = "ACOMPAÑAMIENTO PEDAGÓGICO: " + primeraIdea;
    resumen = "Coordinación docente para el seguimiento y envío de actividades académicas mediante Google Classroom.";

    cuerpo = "Estimada Comunidad de " + audiencia + " (" + nivel + "):\n\n"
      + "Reciban un cordial saludo de parte de la Dirección de " + emisor + " del Colegio Británico Santa Cruz.\n\n"
      + "En el marco de nuestro compromiso con el acompañamiento pedagógico continuo y la atención oportuna a nuestros alumnos, solicitamos su valiosa colaboración y coordinación docente para atender la siguiente disposición:\n\n"
      + "📋 DETALLE DE LA INSTRUCCIÓN PEDAGÓGICA:\n" + textoLimpio + "\n\n"
      + "📌 PAUTAS DE COORDINACIÓN:\n"
      + "1. Carga Oportuna: Compartir las actividades, materiales y evaluaciones formativas a través de Google Classroom de manera coordinada.\n"
      + "2. Retroalimentación: Brindar la orientación pertinente a fin de asegurar el avance académico fluido del estudiante.\n"
      + "3. Comunicación: Mantener informada a la coordinación académica ante cualquier consulta o requerimiento específico.\n\n"
      + "Agradecemos de antemano su habitual predisposición, empatía y profesionalismo docente.\n\n"
      + "Atentamente,\n\n"
      + emisor.toUpperCase() + "\n"
      + "Colegio Británico Santa Cruz";
  }
  // CASO 3: CONVOCATORIA A REUNIÓN / CONSEJO TÉCNICO
  else if (esConvocatoria) {
    asunto = "CONVOCATORIA INSTITUCIONAL: " + primeraIdea;
    resumen = "Convocatoria formal emitida por la Dirección de " + emisor + " para " + audiencia + " (" + nivel + ").";

    cuerpo = "Estimada Comunidad de " + audiencia + " (" + nivel + "):\n\n"
      + "Por medio de la presente comunicación, la Dirección de " + emisor + " convoca a los docentes correspondientes a participar en la siguiente reunión institucional:\n\n"
      + "📌 OBJETIVO:\n" + textoLimpio + "\n\n"
      + "📋 RECOMENDACIONES:\n"
      + "1. Asistencia puntual para dar inicio estricto en el horario establecido.\n"
      + "2. Disponer de sus apuntes y registros pedagógicos pertinentes.\n\n"
      + "Agradecemos su compromiso constante con la mejora continua de nuestra labor educativa.\n\n"
      + "Atentamente,\n\n"
      + emisor.toUpperCase() + "\n"
      + "Colegio Británico Santa Cruz";
  }
  // CASO 4: RECORDATORIO DE PLAZO
  else if (esRecordatorio) {
    asunto = "RECORDATORIO: Cumplimiento de Cronograma — " + primeraIdea;
    resumen = "Recordatorio de entrega y registro documental de " + emisor + " para " + audiencia + " (" + nivel + ").";

    cuerpo = "Estimada Comunidad de " + audiencia + " (" + nivel + "):\n\n"
      + "La Dirección de " + emisor + " les recuerda cordialmente los plazos previstos en el cronograma escolar vigente:\n\n"
      + "📅 DETALLE:\n" + textoLimpio + "\n\n"
      + "📌 INDICACIONES:\n"
      + "1. Registrar las entregas mediante la plataforma oficial del Ecosistema CBSC para su debida trazabilidad ISO 9001.\n"
      + "2. Ante cualquier dificultad técnica o metodológica, favor acudir a coordinación.\n\n"
      + "Agradecemos de antemano su constante profesionalismo y puntualidad.\n\n"
      + "Atentamente,\n\n"
      + emisor.toUpperCase() + "\n"
      + "Colegio Británico Santa Cruz";
  }
  // CASO 5: URGENTE
  else if (esUrgente) {
    asunto = "COMUNICADO PRIORITARIO: " + primeraIdea;
    resumen = "Comunicación de atención prioritaria emitida por la Dirección de " + emisor + ".";

    cuerpo = "Estimada Comunidad de " + audiencia + " (" + nivel + "):\n\n"
      + "Por medio del presente comunicado, la Dirección de " + emisor + " del Colegio Británico Santa Cruz pone en su conocimiento la siguiente disposición de atención prioritaria:\n\n"
      + "⚡ INSTRUCCIÓN OPERATIVA:\n" + textoLimpio + "\n\n"
      + "Agradecemos su pronta coordinación y diligencia profesional.\n\n"
      + "Atentamente,\n\n"
      + emisor.toUpperCase() + "\n"
      + "Colegio Británico Santa Cruz";
  }
  // CASO 6: INSTITUCIONAL FORMAL
  else {
    asunto = tipoDoc.toUpperCase() + ": " + primeraIdea;
    resumen = "Comunicación oficial de " + emisor + " para " + audiencia + " (" + nivel + ") respecto a: " + primeraIdea + ".";

    cuerpo = "Estimada Comunidad de " + audiencia + " (" + nivel + "):\n\n"
      + "Por medio de la presente comunicación, la Dirección de " + emisor + " del Colegio Británico Santa Cruz pone en conocimiento las siguientes orientaciones institucionales para la Gestión Escolar 2026:\n\n";

    if (lineas.length > 1) {
      lineas.forEach((lin, idx) => {
        cuerpo += (idx + 1) + ". " + titularElegante(lin) + "\n\n";
      });
    } else {
      cuerpo += "• " + titularElegante(textoLimpio) + "\n\n";
    }

    cuerpo += "Reiteramos nuestro compromiso con el bienestar y la excelencia educativa de nuestra comunidad escolar.\n\n"
      + "Atentamente,\n\n"
      + emisor.toUpperCase() + "\n"
      + "Colegio Británico Santa Cruz";
  }

  return {
    asunto: asunto,
    resumen: resumen,
    contenido: cuerpo
  };
}

/**
 * Guarda o actualiza la clave API de Google Gemini tras validación estricta con Google.
 */
function guardarGeminiApiKeyCBSC(apiKey) {
  try {
    const userEmail = Session.getActiveUser().getEmail() || "";
    if (!esAutorizadoEmisionOficial_(userEmail)) {
      return { exito: false, error: "Solo directores y administradores pueden configurar la clave de IA." };
    }

    const keyLimpia = String(apiKey || "").trim();
    if (!keyLimpia || keyLimpia.length < 15) {
      return { exito: false, error: "La clave debe ser una API Key válida de Google AI Studio (mínimo 15 caracteres)." };
    }

    // 1. Probar la clave antes de guardarla
    const prueba = probarGeminiApiKeyCBSC(keyLimpia);
    if (!prueba.exito) {
      return {
        exito: false,
        error: "La clave no pudo ser validada con Google: " + prueba.error
      };
    }

    // 2. Guardar en ScriptProperties
    const props = PropertiesService.getScriptProperties();
    props.setProperty("GEMINI_API_KEY", keyLimpia);
    if (prueba.modeloResource) {
      props.setProperty("GEMINI_MODELO", prueba.modeloResource);
    }

    // 3. Sincronizar en _CONFIG_PARAMETROS del padrón central
    try {
      const ssPadron = SpreadsheetApp.openById("TU_GOOGLE_ID_AQUI");
      let shConfig = ssPadron.getSheetByName("_CONFIG_PARAMETROS");
      if (!shConfig) {
        shConfig = ssPadron.insertSheet("_CONFIG_PARAMETROS");
        shConfig.appendRow(["PARAMETRO", "VALOR", "DESCRIPCION"]);
      }
      const dataConfig = shConfig.getDataRange().getValues();
      let filaEncontrada = -1;
      for (let c = 1; c < dataConfig.length; c++) {
        if (String(dataConfig[c][0]).trim() === "GEMINI_API_KEY") {
          filaEncontrada = c + 1;
          break;
        }
      }
      if (filaEncontrada > 0) {
        shConfig.getRange(filaEncontrada, 2).setValue(keyLimpia);
      } else {
        shConfig.appendRow(["GEMINI_API_KEY", keyLimpia, "Clave API Google Gemini CBSC"]);
      }
    } catch(eSheet) {}

    return {
      exito: true,
      mensaje: "Clave verificada y conectada con éxito (" + prueba.modelo + ").",
      modelo: prueba.modelo
    };
  } catch(e) {
    return { exito: false, error: e.message };
  }
}

/**
 * Consulta el estado actual de la conexión con Google Gemini.
 */
function obtenerEstadoIACBSC() {
  try {
    const props = PropertiesService.getScriptProperties();
    let key = "";
    if (typeof obtenerGeminiApiKeyCBSC_ === "function") {
      key = obtenerGeminiApiKeyCBSC_();
    }
    if (!key || key.length < 15) {
      key = GEMINI_API_KEY_PREDETERMINADA;
    }
    let modeloGuardado = props.getProperty("GEMINI_MODELO") || "models/gemini-3.8-flash";
    if (/gemini-(?:1\.|2\.|pro)/i.test(modeloGuardado)) {
      modeloGuardado = "models/gemini-3.8-flash";
    }
    const modeloNombre = modeloGuardado.replace("models/", "");
    const tieneKey = Boolean(key && key.length > 15);
    const mascara = tieneKey ? (key.substring(0, 6) + "..." + key.substring(key.length - 4)) : "";

    return {
      exito: true,
      conectada: tieneKey,
      modelo: modeloNombre,
      modeloResource: modeloGuardado,
      mascara: mascara,
      fuente: "Google Gemini (" + modeloNombre + " - Licencia Centralizada CBSC)"
    };
  } catch(e) {
    return { exito: false, conectada: false, error: e.message };
  }
}

// ============================================================================
// GENERACIÓN DE DOCUMENTO GOOGLE (PASO 1) Y EXPORTACIÓN A PDF (PASO 2)
// ============================================================================

/**
 * PASO 1: Genera un Google Doc oficial con membrete CBSC y codificación ISO.
 * Aplica diseño ejecutivo compacto optimizado para una sola página.
 * @param {Object} payload Datos de la circular para maquetar el documento oficial.
 * @return {Object} { exito: true, docId, docUrl, codigoISO, nombreDoc }
 */
function generarGoogleDocCircular(payload) {
  try {
    const userEmail = Session.getActiveUser().getEmail() || "";
    if (!esAutorizadoEmisionOficial_(userEmail)) {
      throw new Error("Acceso no autorizado: Solo Directores, Administradores y Secretarios pueden generar documentos oficiales.");
    }

    const ss = obtenerHojaMaestraCirculares_();
    const sheetReg = ss.getSheetByName("COMUNICADOS_REGISTRO");
    const ahora = new Date();
    const fechaStr = Utilities.formatDate(ahora, CONFIG_CIRCULARES.ZONA_HORARIA, "dd 'de' MMMM 'de' yyyy");

    const tipoDoc = payload.tipoDoc || "Circular Normativa";
    const emisor = payload.emisor || "Dirección Académica";
    const nivel = payload.nivel || "General CBSC";
    const audiencia = payload.destinatarios || "Todos los Docentes";
    const asunto = (payload.asunto || "Comunicado Institucional").trim();
    const contenido = payload.contenido || "";
    const urgencia = payload.urgencia || "NORMAL";
    const codigoISO = payload.codigoISO || generarCodigoCorrelativoISO_(sheetReg, tipoDoc, emisor, nivel);

    // Crear Documento de Google con membrete institucional
    const nombreDoc = `${codigoISO} — ${asunto.substring(0, 60)}`;
    const doc = DocumentApp.create(nombreDoc);

    // Aplicar la maquetación compacta oficial con logo y nota de no-repudio al pie
    aplicarMaquetacionCompactaGoogleDoc_(doc, {
      codigoISO: codigoISO,
      tipoDoc: tipoDoc,
      emisor: emisor,
      nivel: nivel,
      audiencia: audiencia,
      asunto: asunto,
      contenido: contenido,
      urgencia: urgencia,
      fechaStr: fechaStr
    });

    const docId = doc.getId();
    let docUrl = doc.getUrl();

    // Mover archivo a carpeta designada en Drive de forma segura y tolerante
    try {
      const carpetaRaiz = obtenerCarpetaRaizDrive_();
      const subDocs = obtenerOCrearSubcarpeta_(carpetaRaiz, "Documentos_Google_" + obtenerGestionCirc_());
      const docFile = DriveApp.getFileById(docId);
      try {
        docFile.moveTo(subDocs);
      } catch (eMove) {
        try { subDocs.addFile(docFile); } catch (eAdd) {}
      }
      try {
        docFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (eShare) {
        try { docFile.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (eDom) {}
      }
      docUrl = docFile.getUrl();
    } catch (eDrive) {
      console.warn("Organización en carpeta Drive omitida por permisos de DriveApp: " + eDrive.message);
    }

    return {
      exito: true,
      docId: docId,
      docUrl: docUrl,
      codigoISO: codigoISO,
      nombreDoc: nombreDoc
    };
  } catch (e) {
    return { exito: false, error: e.message };
  }
}

/**
 * Aplica la maquetación compacta oficial ejecutiva CBSC en un Google Doc:
 * - Márgenes reducidos (top: 36pt, bottom: 36pt, left: 42pt, right: 42pt)
 * - Encabezado en tabla sin bordes con logotipo oficial y membrete institucional
 * - Tabla de metadatos ISO con anchos fijos proporcionales para evitar quiebre de código
 * - Espaciados y tipografía condensados para ajuste óptimo en una sola página
 * - Firma institucional previa a la nota legal
 * - Nota de no-repudio al pie debajo de la firma, en tamaño 6.5pt cursiva, alineada a la izquierda
 * 
 * @param {DocumentApp.Document} doc Documento de Google abierto.
 * @param {Object} data Datos con campos de la circular/comunicado.
 */
function aplicarMaquetacionCompactaGoogleDoc_(doc, data) {
  const body = doc.getBody();

  // 1. Configurar márgenes compactos (36 pt = 0.5 pulg. superior/inferior, 42 pt laterales)
  body.setMarginTop(36);
  body.setMarginBottom(36);
  body.setMarginLeft(42);
  body.setMarginRight(42);

  const codigoISO = data.codigoISO || "CIR-CBSC-" + obtenerGestionCirc_();
  const tipoDoc   = data.tipoDoc || "Circular Normativa";
  const emisor    = data.emisor || "Dirección Académica";
  const nivel     = data.nivel || "General CBSC";
  const audiencia = data.audiencia || data.destinatarios || "Todos los Docentes";
  const asunto    = (data.asunto || "Comunicado Institucional").trim();
  const contenido = data.contenido || "";
  const urgencia  = data.urgencia || "NORMAL";
  const fechaStr  = data.fechaStr || Utilities.formatDate(new Date(), CONFIG_CIRCULARES.ZONA_HORARIA, "dd 'de' MMMM 'de' yyyy");

  // 2. Encabezado Institucional con Logo Oficial del Colegio (Tabla 1 fila, 2 celdas sin bordes)
  // Ancho imprimible disponible: 612 pt (carta) - 84 pt (márgenes laterales) = 528 pt
  const headerTable = body.appendTable([["", ""]]);
  headerTable.setBorderColor("#FFFFFF");
  headerTable.setBorderWidth(0);
  headerTable.setColumnWidth(0, 52);
  headerTable.setColumnWidth(1, 476);

  // Celda 0: Logotipo del colegio
  const cellLogo = headerTable.getCell(0, 0);
  cellLogo.setPaddingTop(1);
  cellLogo.setPaddingBottom(0);
  cellLogo.setPaddingLeft(0);
  cellLogo.setPaddingRight(6);
  cellLogo.setVerticalAlignment(DocumentApp.VerticalAlignment.CENTER);

  const pLogo = cellLogo.getChild(0).asParagraph();
  pLogo.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  pLogo.setSpacingBefore(0);
  pLogo.setSpacingAfter(0);

  try {
    const LOGO_URL = "https://tu-colegio.edu.bo/wp-content/uploads/2024/08/cropped-britanico-logo.png";
    const respLogo = UrlFetchApp.fetch(LOGO_URL, { muteHttpExceptions: true });
    if (respLogo.getResponseCode() === 200) {
      const blobLogo = respLogo.getBlob();
      const inlineImg = pLogo.appendInlineImage(blobLogo);
      // Proporción original: 85 ancho x 115 alto (ratio ~0.739)
      inlineImg.setHeight(46);
      inlineImg.setWidth(34);
    }
  } catch (eLogo) {
    console.warn("Aviso: No se pudo incrustar el logo en el encabezado: " + eLogo.message);
  }

  // Celda 1: Membrete textual institucional
  const cellTexto = headerTable.getCell(0, 1);
  cellTexto.setPaddingTop(1);
  cellTexto.setPaddingBottom(0);
  cellTexto.setPaddingLeft(4);
  cellTexto.setPaddingRight(0);
  cellTexto.setVerticalAlignment(DocumentApp.VerticalAlignment.CENTER);

  const pInst = cellTexto.getChild(0).asParagraph();
  pInst.setText("COLEGIO BRITÁNICO SANTA CRUZ");
  pInst.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
  pInst.setFontFamily("Arial");
  pInst.setFontSize(13);
  pInst.setForegroundColor("#0A2540");
  pInst.setBold(true);
  pInst.setSpacingBefore(0);
  pInst.setSpacingAfter(1);

  const pSub = cellTexto.appendParagraph("SISTEMA DE GESTIÓN DE CALIDAD ISO 9001:2015 / ISO 15489-1:2016");
  pSub.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
  pSub.setFontFamily("Arial");
  pSub.setFontSize(7.5);
  pSub.setForegroundColor("#B8860B");
  pSub.setBold(true);
  pSub.setSpacingBefore(0);
  pSub.setSpacingAfter(1);

  const pCiudad = cellTexto.appendParagraph("Santa Cruz de la Sierra, Bolivia • Gestión Escolar " + obtenerGestionCirc_());
  pCiudad.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
  pCiudad.setFontFamily("Arial");
  pCiudad.setFontSize(7);
  pCiudad.setForegroundColor("#6B7280");
  pCiudad.setSpacingBefore(0);
  pCiudad.setSpacingAfter(0);

  // Línea divisoria horizontal institucional (inmediatamente debajo del membrete)
  const hr = body.appendHorizontalRule();

  // Limpiar cualquier párrafo en blanco residual entre el inicio, la tabla de encabezado y la línea divisoria
  // para que NO exista ningún salto de línea entre el escudo y la línea horizontal
  for (let i = 0; i < body.getNumChildren(); i++) {
    const elem = body.getChild(i);
    if (elem === hr) break;
    if (elem.getType() === DocumentApp.ElementType.PARAGRAPH) {
      const p = elem.asParagraph();
      if (p.getText().trim() === "") {
        try {
          p.removeFromParent();
          i--;
        } catch (eRemove) {
          p.setFontSize(1);
          p.setLineSpacing(0.5);
          p.setSpacingBefore(0);
          p.setSpacingAfter(0);
        }
      }
    }
  }

  // 3. Tabla de Metadatos ISO con anchos fijos
  // Evita el corte en 2 líneas del código oficial (ej. CIR-CBSC-DIR-PRI-2026-003)
  const metaTable = body.appendTable([
    ["CÓDIGO OFICIAL:", codigoISO, "FECHA EMISIÓN:", fechaStr],
    ["TIPO DOCUMENTO:", tipoDoc, "ÓRGANO EMISOR:", emisor],
    ["NIVEL EDUCATIVO:", nivel, "AUDIENCIA:", audiencia],
    ["PRIORIDAD:", urgencia, "VALIDEZ:", "Inalterable ISO 9001/15489"]
  ]);
  metaTable.setBorderColor("#D1D5DB");
  metaTable.setBorderWidth(0.75);

  metaTable.setColumnWidth(0, 92);
  metaTable.setColumnWidth(1, 172);
  metaTable.setColumnWidth(2, 92);
  metaTable.setColumnWidth(3, 172);

  for (let rowIdx = 0; rowIdx < metaTable.getNumRows(); rowIdx++) {
    const row = metaTable.getRow(rowIdx);
    for (let colIdx = 0; colIdx < row.getNumCells(); colIdx++) {
      const cell = row.getCell(colIdx);
      cell.setPaddingTop(2.5);
      cell.setPaddingBottom(2.5);
      cell.setPaddingLeft(5);
      cell.setPaddingRight(5);
      const pCell = cell.getChild(0).asParagraph();
      pCell.setFontFamily("Arial");
      pCell.setFontSize(8);
      pCell.setSpacingBefore(0);
      pCell.setSpacingAfter(0);
      if (colIdx % 2 === 0) {
        pCell.setBold(true);
        pCell.setForegroundColor("#0A2540");
        cell.setBackgroundColor("#F8FAFC");
      } else {
        pCell.setBold(false);
        try { pCell.editAsText().setBold(false); } catch(eTxt) {}
        pCell.setForegroundColor("#1F2937");
      }
    }
  }

  // 4. Asunto Oficial (Asegurar que SOLO haya un único ":" en la línea de asunto)
  let asuntoLimpio = (asunto || "Comunicado Institucional").trim();
  // Quitar prefijo "ASUNTO:" redundante si el usuario ya lo escribió en el campo
  asuntoLimpio = asuntoLimpio.replace(/^ASUNTO\s*:\s*/i, "");
  // Reemplazar dos puntos internos (ej. "RECORDATORIO: ...") por guión para evitar doble veces ":"
  asuntoLimpio = asuntoLimpio.replace(/:\s*/g, " - ");

  const parAsunto = body.appendParagraph(`ASUNTO: ${asuntoLimpio.toUpperCase()}`);
  parAsunto.setFontFamily("Arial");
  parAsunto.setFontSize(10.5);
  parAsunto.setForegroundColor("#0A2540");
  parAsunto.setBold(true);
  parAsunto.setSpacingBefore(8);
  parAsunto.setSpacingAfter(6);

  // 5. Cuerpo / Contenido de la circular (TEXTO NORMAL - ESTRICTAMENTE SIN NEGRILLA)
  const parrafos = contenido.split("\n");
  parrafos.forEach(p => {
    const pLimpio = p.trim();
    if (pLimpio) {
      const parElem = body.appendParagraph(pLimpio);
      parElem.setFontFamily("Arial");
      parElem.setFontSize(9.5);
      parElem.setBold(false);
      try { parElem.editAsText().setBold(false); } catch(eTxt) {}
      parElem.setItalic(false);
      parElem.setForegroundColor("#1F2937");
      parElem.setLineSpacing(1.15);
      parElem.setSpacingBefore(0);
      parElem.setSpacingAfter(4.5);
    }
  });

  // Salto de línea explícito arriba de la firma institucional
  const pSaltoFirma = body.appendParagraph("");
  pSaltoFirma.setFontSize(10);
  pSaltoFirma.setSpacingBefore(0);
  pSaltoFirma.setSpacingAfter(8);

  // 6. Bloque de Firmas Institucionales (antes de la nota legal)
  const parFirma = body.appendParagraph(
    "_______________________________________\n" +
    emisor.toUpperCase() + "\n" +
    "Colegio Británico Santa Cruz (CBSC)"
  );
  parFirma.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  parFirma.setFontFamily("Arial");
  parFirma.setFontSize(9);
  parFirma.setBold(true);
  parFirma.setForegroundColor("#0A2540");
  parFirma.setSpacingBefore(8);
  parFirma.setSpacingAfter(12);

  // 7. Certificación de No-Repudio (debajo de la firma, alineada a la izquierda, letra muy pequeña y cursiva)
  const parClausulaTit = body.appendParagraph("CERTIFICACIÓN DE NO-REPUDIO (ISO 9001:2015 Cláusula 7.5):");
  parClausulaTit.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
  parClausulaTit.setFontFamily("Arial");
  parClausulaTit.setFontSize(6.5);
  parClausulaTit.setForegroundColor("#6B7280");
  parClausulaTit.setBold(true);
  parClausulaTit.setItalic(true);
  parClausulaTit.setSpacingBefore(6);
  parClausulaTit.setSpacingAfter(2);

  const parClausulaCpo = body.appendParagraph(
    "La presente comunicación adquiere plena fuerza formal y probatoria legal a partir de su publicación en la plataforma institucional CBSC. " +
    "Todo el personal destinatario debe confirmar la recepción mediante acuse de lectura."
  );
  parClausulaCpo.setAlignment(DocumentApp.HorizontalAlignment.LEFT);
  parClausulaCpo.setFontFamily("Arial");
  parClausulaCpo.setFontSize(6.5);
  parClausulaCpo.setForegroundColor("#6B7280");
  parClausulaCpo.setBold(false);
  try { parClausulaCpo.editAsText().setBold(false); } catch(eTxt) {}
  parClausulaCpo.setItalic(true);
  parClausulaCpo.setLineSpacing(1.1);
  parClausulaCpo.setSpacingBefore(0);
  parClausulaCpo.setSpacingAfter(0);

  doc.saveAndClose();
}

/**
 * Corrige el formato en cualquier Google Doc existente:
 * - Quita el salto de línea sobrante entre el escudo y la línea horizontal
 * - Corrige los dos puntos en el ASUNTO para que solo haya uno
 * - Añade el salto de línea arriba de la firma
 * - Asegura que el texto normal no esté en negrilla
 * 
 * @param {string} docIdOcodigo ID o código ISO del documento.
 * @return {Object} { exito: true, docId }
 */
function corregirFormatoGoogleDocExistente(docIdOcodigo) {
  try {
    let docId = docIdOcodigo;
    if (!docId || docId.startsWith("CIR-") || docId.startsWith("COM-") || docId.startsWith("MEM-")) {
      const files = DriveApp.searchFiles("title contains '" + (docIdOcodigo || "") + "' and mimeType = 'application/vnd.google-apps.document'");
      if (files.hasNext()) {
        docId = files.next().getId();
      }
    }
    if (!docId) throw new Error("Documento no encontrado con identificador: " + docIdOcodigo);

    const doc = DocumentApp.openById(docId);
    const body = doc.getBody();

    // 1. Quitar párrafos vacíos entre el inicio y la línea horizontal
    let encontroHR = false;
    for (let i = 0; i < body.getNumChildren(); i++) {
      const el = body.getChild(i);
      if (el.getType() === DocumentApp.ElementType.HORIZONTAL_RULE) {
        encontroHR = true;
        break;
      }
      if (el.getType() === DocumentApp.ElementType.PARAGRAPH) {
        const p = el.asParagraph();
        if (p.getText().trim() === "") {
          try { p.removeFromParent(); i--; } catch(e) { p.setFontSize(1); }
        }
      }
    }

    // 2. Corregir Asunto, Negrillas y Firma
    let despuesDeAsunto = false;
    let antesDeFirma = true;

    for (let i = 0; i < body.getNumChildren(); i++) {
      const child = body.getChild(i);
      if (child.getType() === DocumentApp.ElementType.PARAGRAPH) {
        const p = child.asParagraph();
        const texto = p.getText().trim();

        // Corregir doble dos puntos en Asunto
        if (texto.startsWith("ASUNTO:")) {
          despuesDeAsunto = true;
          let txtAsunto = texto.substring(7).trim(); // Quitar "ASUNTO:"
          txtAsunto = txtAsunto.replace(/:\s*/g, " - "); // Reemplazar ":" por " - "
          p.setText("ASUNTO: " + txtAsunto);
          p.setBold(true);
          continue;
        }

        // Detectar firma
        if (texto.startsWith("_____")) {
          antesDeFirma = false;
          // Verificar si antes de la firma hay un párrafo vacío, si no, insertarlo
          if (i > 0 && body.getChild(i - 1).getType() === DocumentApp.ElementType.PARAGRAPH) {
            const pPrev = body.getChild(i - 1).asParagraph();
            if (pPrev.getText().trim() !== "") {
              const pEspacio = body.insertParagraph(i, "");
              pEspacio.setFontSize(10);
              i++; // Saltear el párrafo insertado
            }
          }
        }

        if (texto.indexOf("Colegio Británico") !== -1 || texto.startsWith("CERTIFICACIÓN DE NO-REPUDIO")) {
          antesDeFirma = false;
        }

        // Quitar negrilla a párrafos normales de cuerpo
        if (despuesDeAsunto && antesDeFirma && texto.length > 0) {
          p.setBold(false);
          try { p.editAsText().setBold(false); } catch(eTxt) {}
        }

        // Si es el texto de la cláusula de no repudio (no el título)
        if (texto.startsWith("La presente comunicación adquiere plena fuerza")) {
          p.setBold(false);
          try { p.editAsText().setBold(false); } catch(eTxt) {}
          p.setItalic(true);
        }
      }
    }

    doc.saveAndClose();
    return { exito: true, docId: docId };
  } catch (e) {
    return { exito: false, error: e.message };
  }
}

/**
 * Actualiza o re-maqueta un Google Doc existente aplicando el formato compacto oficial con logo y nota de no-repudio.
 * @param {string} identificador ID del Google Doc o Código ISO (ej. 'CIR-CBSC-DIR-PRI-2026-003').
 * @param {Object} [payloadCustom] Datos opcionales para complementar o sobreescribir.
 * @return {Object} { exito: true, docId, docUrl, codigoISO }
 */
function actualizarDocumentoGoogleDocExistente(identificador, payloadCustom) {
  try {
    const userEmail = Session.getActiveUser().getEmail() || "";
    if (!esAutorizadoEmisionOficial_(userEmail)) {
      throw new Error("Acceso no autorizado.");
    }

    let docId = identificador;
    let dataDoc = payloadCustom || {};

    // Si el identificador parece un código ISO o ID de comunicado, buscar en COMUNICADOS_REGISTRO
    if (!docId || docId.length < 25 || docId.startsWith("CIR-") || docId.startsWith("MEM-") || docId.startsWith("COM-")) {
      const ss = obtenerHojaMaestraCirculares_();
      const sheetReg = ss.getSheetByName("COMUNICADOS_REGISTRO");
      const rows = sheetReg.getLastRow() > 1 ? sheetReg.getRange(2, 1, sheetReg.getLastRow() - 1, 14).getValues() : [];
      let filaEncontrada = null;

      for (let i = 0; i < rows.length; i++) {
        if (String(rows[i][1]).trim() === String(identificador).trim() || String(rows[i][0]).trim() === String(identificador).trim()) {
          filaEncontrada = rows[i];
          break;
        }
      }

      if (filaEncontrada) {
        dataDoc = Object.assign({
          codigoISO: filaEncontrada[1],
          tipoDoc: filaEncontrada[2],
          emisor: filaEncontrada[3],
          nivel: filaEncontrada[4],
          audiencia: filaEncontrada[5],
          asunto: filaEncontrada[6],
          contenido: filaEncontrada[8],
          urgencia: filaEncontrada[9],
          fechaStr: Utilities.formatDate(new Date(filaEncontrada[11] || new Date()), CONFIG_CIRCULARES.ZONA_HORARIA, "dd 'de' MMMM 'de' yyyy")
        }, payloadCustom || {});

        const urlAdjunto = String(filaEncontrada[13] || "");
        const matchId = urlAdjunto.match(/[-\w]{25,}/);
        if (matchId) docId = matchId[0];
      }
    }

    if (!docId || docId.length < 20) {
      throw new Error("No se pudo determinar el ID del Documento de Google a actualizar para: " + identificador);
    }

    const doc = DocumentApp.openById(docId);
    doc.getBody().clear(); // Vacía el contenido previo para re-maquetar
    aplicarMaquetacionCompactaGoogleDoc_(doc, dataDoc);

    return {
      exito: true,
      docId: docId,
      docUrl: doc.getUrl(),
      codigoISO: dataDoc.codigoISO || identificador
    };
  } catch (e) {
    return { exito: false, error: e.message };
  }
}

/**
 * PASO 2: Convierte el Documento de Google generado a PDF oficial institucional.
 * @param {Object} payload { docId, codigoISO, asunto }
 * @return {Object} { exito: true, pdfId, pdfUrl, nombrePdf }
 */
function exportarDocAPdfOficial(payload) {
  try {
    const userEmail = Session.getActiveUser().getEmail() || "";
    if (!esAutorizadoEmisionOficial_(userEmail)) {
      throw new Error("Acceso no autorizado.");
    }

    const docId = payload.docId;
    if (!docId) throw new Error("Debe proporcionar el ID del Google Doc generado en el Paso 1.");

    const codigoISO = payload.codigoISO || "CIR-CBSC-" + obtenerGestionCirc_();
    const asunto = payload.asunto || "Comunicado Oficial";

    // 1. Obtener blob PDF directamente desde DocumentApp o DriveApp
    let pdfBlob = null;
    try {
      const doc = DocumentApp.openById(docId);
      pdfBlob = doc.getAs("application/pdf");
    } catch (eDoc) {
      const docFile = DriveApp.getFileById(docId);
      pdfBlob = docFile.getAs("application/pdf");
    }

    const nombrePdf = `${codigoISO} — ${asunto.substring(0, 50)}.pdf`;
    pdfBlob.setName(nombrePdf);

    // 2. Guardar en carpeta oficial en Drive
    const carpetaRaiz = obtenerCarpetaRaizDrive_();
    const subPdfs = obtenerOCrearSubcarpeta_(carpetaRaiz, "PDFs_Oficiales_" + obtenerGestionCirc_());
    const pdfFile = subPdfs.createFile(pdfBlob);
    try {
      pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eShare) {
      try { pdfFile.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (eDom) {}
    }

    return {
      exito: true,
      pdfId: pdfFile.getId(),
      pdfUrl: pdfFile.getUrl(),
      nombrePdf: nombrePdf
    };
  } catch (e) {
    if (String(e.message).indexOf("DriveApp") !== -1 || String(e.message).indexOf("Access denied") !== -1 || String(e.message).indexOf("Acceso denegado") !== -1) {
      return {
        exito: false,
        error: "Acceso denegado a Google Drive: Se requiere autorizar el servicio una sola vez abriendo el editor de Apps Script y haciendo clic en 'Ejecutar' en la función autorizarPermisosDriveYDocumentosCBSC."
      };
    }
    return { exito: false, error: e.message };
  }
}

/**
 * Obtiene la URL del PDF oficial de una circular o lo genera automáticamente si aún no existe,
 * aplicando la maquetación compacta ejecutiva con membrete, logo y nota de no-repudio legal.
 * Accesible para todos los usuarios autorizados a visualizar el muro institucional.
 * 
 * @param {string} idComunicado ID del comunicado (ej. 'COM-20260201-0001') o Código ISO (ej. 'CIR-CBSC-DG-ALL-2026-001').
 * @return {Object} { exito: true, pdfUrl: string, pdfId: string, codigoISO: string, yaExistia: boolean, generadoNuevo: boolean }
 */
function obtenerOGenerarPdfCircular(idComunicado) {
  try {
    if (!idComunicado) throw new Error("Identificador de circular no proporcionado.");

    const ss = obtenerHojaMaestraCirculares_();
    const sheetReg = ss.getSheetByName("COMUNICADOS_REGISTRO");
    const lastRow = sheetReg.getLastRow();
    if (lastRow < 2) throw new Error("No existen circulares registradas.");

    const rows = sheetReg.getRange(2, 1, lastRow - 1, 20).getValues();
    let rowIndex = -1;
    let fila = null;

    for (let i = 0; i < rows.length; i++) {
      if (String(rows[i][0]).trim() === String(idComunicado).trim() ||
          String(rows[i][1]).trim() === String(idComunicado).trim()) {
        rowIndex = i + 2;
        fila = rows[i];
        break;
      }
    }

    if (!fila) throw new Error("No se encontró la circular con ID o Código: " + idComunicado);

    let urlAdjunto = String(fila[13] || "").trim();

    // Si ya tiene un PDF o adjunto válido en Drive o URL externa, devolver de inmediato
    if (urlAdjunto && (urlAdjunto.startsWith("http://") || urlAdjunto.startsWith("https://"))) {
      return {
        exito: true,
        pdfUrl: urlAdjunto,
        codigoISO: fila[1],
        yaExistia: true
      };
    }

    // Si no tiene URL de PDF, generarlo automáticamente con la maquetación compacta oficial
    const payload = {
      codigoISO: fila[1],
      tipoDoc: fila[2] || "Circular Normativa",
      emisor: fila[3] || "Dirección Académica",
      nivel: fila[4] || "General CBSC",
      audiencia: fila[5] || "Todos los Docentes",
      asunto: fila[6] || "Comunicado Oficial",
      contenido: fila[8] || "",
      urgencia: fila[9] || "NORMAL",
      fechaStr: Utilities.formatDate(new Date(fila[11] || new Date()), CONFIG_CIRCULARES.ZONA_HORARIA, "dd 'de' MMMM 'de' yyyy")
    };

    // 1. Crear Documento de Google con formato compacto oficial
    const nombreDoc = `${payload.codigoISO} — ${payload.asunto.substring(0, 60)}`;
    const doc = DocumentApp.create(nombreDoc);
    aplicarMaquetacionCompactaGoogleDoc_(doc, payload);
    const docId = doc.getId();

    // 2. Exportar a PDF oficial institucional
    let pdfBlob = null;
    try {
      pdfBlob = doc.getAs("application/pdf");
    } catch (eDoc) {
      const docFile = DriveApp.getFileById(docId);
      pdfBlob = docFile.getAs("application/pdf");
    }

    const nombrePdf = `${payload.codigoISO} — ${payload.asunto.substring(0, 50)}.pdf`;
    pdfBlob.setName(nombrePdf);

    // 3. Guardar en carpeta oficial en Drive
    const carpetaRaiz = obtenerCarpetaRaizDrive_();
    const subPdfs = obtenerOCrearSubcarpeta_(carpetaRaiz, "PDFs_Oficiales_" + obtenerGestionCirc_());
    const pdfFile = subPdfs.createFile(pdfBlob);
    try {
      pdfFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eShare) {
      try { pdfFile.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (eDom) {}
    }

    const nuevoPdfUrl = pdfFile.getUrl();

    // 4. Guardar en la hoja COMUNICADOS_REGISTRO (columna 14: URL_ADJUNTO)
    sheetReg.getRange(rowIndex, 14).setValue(nuevoPdfUrl);

    // Mover Google Doc a carpeta Documentos_Google_2026
    try {
      const subDocs = obtenerOCrearSubcarpeta_(carpetaRaiz, "Documentos_Google_" + obtenerGestionCirc_());
      const docFile = DriveApp.getFileById(docId);
      try { docFile.moveTo(subDocs); } catch(eM) { try { subDocs.addFile(docFile); } catch(eA) {} }
    } catch (eMoveDoc) {}

    return {
      exito: true,
      pdfUrl: nuevoPdfUrl,
      pdfId: pdfFile.getId(),
      codigoISO: payload.codigoISO,
      generadoNuevo: true
    };
  } catch (e) {
    return { exito: false, error: e.message };
  }
}

/**
 * EJECUTAR UNA SOLA VEZ DESDE EL EDITOR DE APPS SCRIPT:
 * Autoriza los alcances de DriveApp y DocumentApp requeridos para la generación
 * oficial de documentos y exportación de PDFs.
 */
function autorizarPermisosDriveYDocumentosCBSC() {
  const ahora = Utilities.formatDate(new Date(), CONFIG_CIRCULARES.ZONA_HORARIA, "yyyyMMdd-HHmmss");
  const doc = DocumentApp.create("TEST_AUTORIZACION_CBSC_" + ahora);
  const docId = doc.getId();
  const file = DriveApp.getFileById(docId);
  file.setTrashed(true);
  Logger.log("✅ Permisos de DriveApp y DocumentApp autorizados exitosamente para el Ecosistema CBSC.");
  return "AUTORIZADO";
}

/**
 * Obtener previsualización exacta del código correlativo ISO antes de guardar.
 */
function obtenerPrevisualizacionCodigoISO(tipoDoc, emisor, nivel) {
  try {
    const ss = obtenerHojaMaestraCirculares_();
    const sheetReg = ss.getSheetByName("COMUNICADOS_REGISTRO");
    const codigo = generarCodigoCorrelativoISO_(sheetReg, tipoDoc || "Circular", emisor || "Dirección", nivel || "General");
    return { exito: true, codigoISO: codigo };
  } catch (e) {
    return { exito: false, error: e.message };
  }
}
