/***************************************************************************************************
 * 02_Core.gs • SISTEMA INTEGRAL DE ADMISIONES 2027 • COLEGIO BRITÁNICO
 * -------------------------------------------------------------------------------------------------
 * INFRAESTRUCTURA TRANSVERSAL (sin lógica de negocio ni permisos):
 *   1.  Acceso al libro de trabajo y resolución de hojas
 *   2.  Migración estructural de hojas (Cursos v3, Usuarios multi-rol)
 *   3.  Mapeo de encabezados y lectura/escritura con batching
 *   4.  Configuración en hoja Config (con setConfigValueIfAbsent)
 *   5.  Correlativos de postulación
 *   6.  Historial de auditoría y log de errores
 *   7.  Caché institucional
 *   8.  Motor de correos con plantilla institucional y BCC
 *   9.  Calendario: .ics RFC 5545 con VTIMEZONE + enlace web
 *   10. Utilidades de fecha, texto, HTML y PDF/Drive
 *   11. Sanitización de payloads y composición de HTML (include)
 *   12. Calendario Institucional Centralizado (Plan A)
 *
 * REGLA: este archivo NO valida permisos ni decide estados del proceso.
 ***************************************************************************************************/

// =================================================================================================
// 1. ACCESO AL LIBRO DE TRABAJO Y RESOLUCIÓN DE HOJAS
// =================================================================================================

function getSpreadsheet() {
  let ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    try {
      const ssId = PropertiesService.getScriptProperties().getProperty("SPREADSHEET_ID") || "TU_GOOGLE_ID_AQUI";
      ss = SpreadsheetApp.openById(ssId);
    } catch (e) {
      Logger.log("getSpreadsheet fallback error: " + e.message);
    }
  }
  return ss;
}

function getSheet(nombre) {
  const ss = getSpreadsheet();
  return ss ? ss.getSheetByName(nombre) : null;
}

function getOrCreateSheet(nombre, headers) {
  const ss = getSpreadsheet();
  if (!ss) {
    throw new Error(
      "No hay una hoja de cálculo vinculada al script. Abra Apps Script desde 'Extensiones > Apps Script' en la hoja de cálculo."
    );
  }
  let hoja = ss.getSheetByName(nombre);
  if (!hoja) hoja = ss.insertSheet(nombre);
  if (headers && headers.length && hoja.getLastRow() === 0) {
    hoja.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
  return hoja;
}

/**
 * Resuelve la hoja de postulaciones con detección resiliente.
 * CORRECCIÓN T4: se elimina el fallback ciego a la primera hoja del libro
 * para jamás operar sobre hojas sensibles (Usuarios, Config, etc.).
 */
function getSheetPostulaciones() {
  const ss = getSpreadsheet();
  if (!ss) {
    throw new Error("No hay una hoja de cálculo vinculada al script.");
  }

  // 1. Coincidencia exacta
  const exacta = ss.getSheetByName(HOJA_POSTULACIONES);
  if (exacta) return exacta;

  const hojas = ss.getSheets();

  // 2. Nombres comunes de respuestas de formulario
  for (let i = 0; i < hojas.length; i++) {
    const n = hojas[i].getName().trim().toLowerCase();
    if (
      n === "respuestas de formulario 1" ||
      n === "respuestas de formulario" ||
      n === "form responses 1" ||
      n === "postulaciones" ||
      n.includes("respuestas de formulario") ||
      n.includes("form responses")
    ) {
      return hojas[i];
    }
  }

  // 3. Detección por encabezados característicos
  for (let i = 0; i < hojas.length; i++) {
    const h = hojas[i];
    if (h.getLastColumn() > 0) {
      const headers = h.getRange(1, 1, 1, Math.min(h.getLastColumn(), 15)).getValues()[0].map(String);
      const coincide = headers.some(function(hdr) {
        const t = hdr.toLowerCase();
        return t.includes("postulante") || t.includes("marca temporal") || t.includes("timestamp");
      });
      if (coincide) return h;
    }
  }

  const error = new Error(
    "No se encontró la hoja de postulaciones. Hojas disponibles: " +
    hojas.map(function(h) { return h.getName(); }).join(", ")
  );
  registrarError("", "getSheetPostulaciones", error);
  throw error;
}

// =================================================================================================
// 2. MIGRACIÓN ESTRUCTURAL DE HOJAS (idempotente)
// =================================================================================================

/**
 * Asegura la estructura v3 de la hoja Cursos (cupo por curso + paralelo)
 * y migra datos legados: Aprobados → Aprobados Postulantes, Paralelo default "A".
 */
function asegurarColumnasCursos(hojaParam) {
  const hoja = hojaParam || getOrCreateSheet(HOJA_CURSOS, COLUMNAS_CURSOS);
  const mapaInicial = mapearHeaders(hoja);

  const faltantes = COLUMNAS_CURSOS.filter(function(c) {
    return mapaInicial[c] === undefined;
  });
  if (faltantes.length) {
    const start = hoja.getLastColumn() + 1;
    hoja.getRange(1, start, 1, faltantes.length).setValues([faltantes]);
  }

  if (!faltantes.length) return hoja;

  const mapa = mapearHeaders(hoja);
  const ultima = hoja.getLastRow();
  if (ultima < 2) return hoja;

  const range = hoja.getRange(2, 1, ultima - 1, hoja.getLastColumn());
  const data = range.getValues();
  let cambio = false;

  data.forEach(function(row) {
    if (mapa["Paralelo"] !== undefined && !row[mapa["Paralelo"]]) {
      row[mapa["Paralelo"]] = "A";
      cambio = true;
    }
    if (mapa["Confirmados Actuales"] !== undefined && row[mapa["Confirmados Actuales"]] === "") {
      row[mapa["Confirmados Actuales"]] = 0;
      cambio = true;
    }
    if (mapa["Aprobados Postulantes"] !== undefined && row[mapa["Aprobados Postulantes"]] === "") {
      row[mapa["Aprobados Postulantes"]] =
        mapa["Aprobados"] !== undefined ? (row[mapa["Aprobados"]] || 0) : 0;
      cambio = true;
    }
    if (mapa["Activo"] !== undefined && row[mapa["Activo"]] === "") {
      row[mapa["Activo"]] = true;
      cambio = true;
    }
    if (mapa["Aplica DUA"] !== undefined && !row[mapa["Aplica DUA"]]) {
      row[mapa["Aplica DUA"]] = "NO";
      cambio = true;
    }
    if (mapa["Cantidad Pruebas"] !== undefined && row[mapa["Cantidad Pruebas"]] === "") {
      row[mapa["Cantidad Pruebas"]] = 0;
      cambio = true;
    }
  });

  if (cambio) range.setValues(data);
  return hoja;
}

/**
 * Asegura la hoja Usuarios con soporte MULTI-ROL (columna Roles).
 * Migra la columna legada "Rol" copiando su contenido a "Roles".
 */
function asegurarColumnasUsuarios(hojaParam) {
  const hoja = hojaParam || getOrCreateSheet(HOJA_USUARIOS, COLUMNAS_USUARIOS);
  const mapaInicial = mapearHeaders(hoja);

  const faltantes = COLUMNAS_USUARIOS.filter(function(c) {
    return mapaInicial[c] === undefined;
  });
  if (faltantes.length) {
    const start = hoja.getLastColumn() + 1;
    hoja.getRange(1, start, 1, faltantes.length).setValues([faltantes]);
  }

  if (!faltantes.length) return hoja;

  const mapa = mapearHeaders(hoja);
  const ultima = hoja.getLastRow();
  if (ultima < 2) return hoja;

  // Migración Rol → Roles (una sola pasada batch)
  if (mapa["Rol"] !== undefined && mapa[COL_ROLES_USUARIO] !== undefined) {
    const range = hoja.getRange(2, 1, ultima - 1, hoja.getLastColumn());
    const data = range.getValues();
    let cambio = false;

    data.forEach(function(row) {
      if (!row[mapa[COL_ROLES_USUARIO]] && row[mapa["Rol"]]) {
        row[mapa[COL_ROLES_USUARIO]] = String(row[mapa["Rol"]]).toUpperCase();
        cambio = true;
      }
      if (mapa["Activo"] !== undefined && row[mapa["Activo"]] === "") {
        row[mapa["Activo"]] = true;
        cambio = true;
      }
      if (mapa["Niveles"] !== undefined && (!row[mapa["Niveles"]] || String(row[mapa["Niveles"]]).trim() === "")) {
        row[mapa["Niveles"]] = "INICIAL,PRIMARIA,SECUNDARIA";
        cambio = true;
      }
    });

    if (cambio) range.setValues(data);
  }

  return hoja;
}

/** Agrega las columnas canónicas faltantes a la hoja de postulaciones. */
function asegurarColumnasPostulaciones(sheetParam) {
  const sheet = sheetParam || getOrCreateSheet(HOJA_POSTULACIONES, []);
  const mapa = mapearHeaders(sheet);
  const faltantes = Object.values(C).filter(function(col) {
    return mapa[col] === undefined;
  });
  if (faltantes.length) {
    const start = sheet.getLastColumn() + 1;
    sheet.getRange(1, start, 1, faltantes.length).setValues([faltantes]);
  }
  return sheet;
}

// =================================================================================================
// 3. MAPEO DE ENCABEZADOS Y LECTURA/ESCRITURA CON BATCHING
// =================================================================================================

function mapearHeaders(sheet) {
  const lastCol = sheet.getLastColumn();
  if (!lastCol) return {};
  const headers = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  return mapearHeadersArray(headers);
}

function mapearHeadersArray(headers) {
  const map = {};
  headers.forEach(function(header, index) {
    const nombre = String(header || "").trim();
    if (nombre) map[nombre] = index;
  });
  return map;
}

function val(row, map, campo) {
  const index = map[campo];
  return index === undefined ? "" : row[index];
}

function getCell(sheet, row, map, campo) {
  const index = map[campo];
  if (index === undefined) return "";
  return sheet.getRange(row, index + 1).getValue();
}

function setCell(sheet, row, map, campo, valor) {
  const index = map[campo];
  if (index === undefined) return;
  sheet.getRange(row, index + 1).setValue(valor);
}

/** Actualiza múltiples celdas de una misma fila en UNA sola operación de escritura. Auto-crea columnas faltantes. */
function actualizarFilaBatch(sheet, rowNum, mapa, updatesObj) {
  if (!sheet || !rowNum || !updatesObj) return;

  // Auto-curación: si alguna columna de updatesObj no existe en mapa/hoja, se añade dinámicamente a la cabecera
  const faltantes = Object.keys(updatesObj).filter(function(campo) {
    return mapa[campo] === undefined;
  });
  if (faltantes.length > 0) {
    const startCol = sheet.getLastColumn() + 1;
    sheet.getRange(1, startCol, 1, faltantes.length).setValues([faltantes]);
    faltantes.forEach(function(col, idx) {
      mapa[col] = startCol - 1 + idx;
    });
  }

  const lastCol = sheet.getLastColumn();
  const range = sheet.getRange(rowNum, 1, 1, lastCol);
  const rowValues = range.getValues()[0];

  Object.keys(updatesObj).forEach(function(campo) {
    const colIndex = mapa[campo];
    if (colIndex !== undefined && colIndex < lastCol) {
      rowValues[colIndex] = updatesObj[campo];
    }
  });

  range.setValues([rowValues]);
  try { SpreadsheetApp.flush(); } catch(e) {}
}

/** Localiza una postulación por código y devuelve un contexto de trabajo en memoria. */
function getFilaPorCodigo(codigo) {
  const sheet = getSheetPostulaciones();
  const mapa = mapearHeaders(sheet);

  if (mapa[C.CODIGO] === undefined) {
    throw new Error("Falta la columna Código en la hoja. Ejecute inicializarSistemaCompleto.");
  }

  const ultimaFila = sheet.getLastRow();
  if (ultimaFila < 2) {
    throw new Error("No hay postulaciones registradas en el sistema.");
  }

  const colCodigo = mapa[C.CODIGO] + 1;
  const codigos = sheet.getRange(2, colCodigo, ultimaFila - 1, 1).getValues();
  const codigoBuscar = String(codigo).trim().toUpperCase();

  for (let i = 0; i < codigos.length; i++) {
    if (String(codigos[i][0]).trim().toUpperCase() === codigoBuscar) {
      const row = i + 2;
      const data = sheet.getRange(row, 1, 1, sheet.getLastColumn()).getValues()[0];
      const ctx = {
        sheet: sheet,
        row: row,
        mapa: mapa,
        data: data,
        codigo: codigoBuscar
      };
      ctx.get = function(campo) {
        const index = ctx.mapa[campo];
        return index === undefined ? "" : ctx.data[index];
      };
      return ctx;
    }
  }

  throw new Error("Postulación no encontrada en la base de datos: " + codigo);
}

// =================================================================================================
// 4. CONFIGURACIÓN EN HOJA 'Config' (OPTIMIZADA CON CACHÉ MULTINIVEL)
// =================================================================================================

/**
 * Mapa completo de configuración en caché RAM (CacheService) y memoria.
 * Evita lecturas repetitivas a la hoja Config en Google Sheets (de 22 lecturas a 0 o 1).
 */
function obtenerMapaConfiguracion() {
  const cacheado = cacheGet("config_mapa");
  if (cacheado && typeof cacheado === "object") return cacheado;

  const hoja = getSheet(HOJA_CONFIG);
  if (!hoja || hoja.getLastRow() < 2) return {};

  const data = hoja.getDataRange().getValues();
  if (!data || data.length < 2) return {};
  const headers = data.shift();
  const map = mapearHeadersArray(headers);

  const config = {};
  for (let i = 0; i < data.length; i++) {
    const k = String(val(data[i], map, "Clave")).trim().toUpperCase();
    if (k) {
      config[k] = val(data[i], map, "Valor");
    }
  }
  cacheSet("config_mapa", config, 600); // 10 minutos de caché compartida entre usuarios
  return config;
}

function getConfigValue(clave, valorDefault) {
  const mapa = obtenerMapaConfiguracion();
  const k = String(clave).trim().toUpperCase();
  if (mapa && mapa[k] !== undefined && mapa[k] !== "") {
    return mapa[k];
  }
  return valorDefault;
}

function setConfigValue(clave, valor) {
  const hoja = getOrCreateSheet(HOJA_CONFIG, ["Clave", "Valor"]);
  const mapa = mapearHeaders(hoja);
  const ultimaFila = hoja.getLastRow();
  let encontrado = false;

  if (ultimaFila >= 2) {
    for (let i = 2; i <= ultimaFila; i++) {
      const claveActual = String(getCell(hoja, i, mapa, "Clave")).trim().toUpperCase();
      if (claveActual === String(clave).trim().toUpperCase()) {
        setCell(hoja, i, mapa, "Valor", valor);
        encontrado = true;
        break;
      }
    }
  }
  if (!encontrado) {
    hoja.appendRow([clave, valor]);
  }
  // Invalida inmediatamente el caché de configuración
  cacheRemove("config_mapa");
  cacheRemove("config_dinamica");
  cacheRemove("config_publica");
}

/**
 * CORRECCIÓN S2: escribe la clave SOLO si aún no existe.
 * Protege la personalización del Superadmin ante re-ejecuciones del init.
 */
function setConfigValueIfAbsent(clave, valor) {
  const actual = getConfigValue(clave, null);
  if (actual === null || actual === "") {
    setConfigValue(clave, valor);
  }
}

/** Configuración operativa dinámica con caché RAM (IDs Drive, correos, periodo, BCC, Calendario). */
function obtenerConfiguracionDinamica() {
  const cacheado = cacheGet("config_dinamica");
  if (cacheado && typeof cacheado === "object") return cacheado;

  const res = {
    templateDocId: String(getConfigValue("TEMPLATE_DOC_ID", DEFAULT_TEMPLATE_DOC_ID)).trim(),
    folderDocsId:  String(getConfigValue("FOLDER_DOCS_ID", DEFAULT_FOLDER_DOCS_ID)).trim(),
    folderPdfId:   String(getConfigValue("FOLDER_PDF_ID", DEFAULT_FOLDER_PDF_ID)).trim(),
    emailSistema:  String(getConfigValue("EMAIL_SISTEMA", EMAIL_SISTEMA_DEFAULT)).trim(),
    emailAdmin:    String(getConfigValue("EMAIL_ADMIN", EMAIL_SUPERADMIN_DEFAULT)).trim(),
    periodo:       String(getConfigValue("PERIODO", DEFAULT_PERIODO_ETIQUETA)).trim(),
    anio:          String(getConfigValue("ANIO_PROCESO", DEFAULT_ANIO_PROCESO)).trim(),
    calendarCentralizado: String(getConfigValue("CALENDAR_CENTRALIZADO", "NO")).trim().toUpperCase(),
    calendarId:    String(getConfigValue("CALENDAR_ID", "")).trim(),
    calendarEmail: String(getConfigValue("CALENDAR_EMAIL", "")).trim(),
    templateContratoDocId: String(getConfigValue("TEMPLATE_CONTRATO_DOC_ID", "")).trim(),
    templateCompromisoDocId: String(getConfigValue("TEMPLATE_COMPROMISO_DOC_ID", "")).trim(),
    usarBcc:       String(getConfigValue("USAR_BCC", "true")).toLowerCase() === "true"
  };
  cacheSet("config_dinamica", res, 600);
  return res;
}

/** Configuración pública de marca y políticas para la interfaz y correos con caché RAM. */
function obtenerConfigPublica() {
  const cacheado = cacheGet("config_publica");
  if (cacheado && typeof cacheado === "object") return cacheado;

  const cfg = {};
  Object.keys(CONFIG_DEFAULT).forEach(function(k) {
    cfg[k] = getConfigValue(k, CONFIG_DEFAULT[k]);
  });
  cacheSet("config_publica", cfg, 600);
  return cfg;
}

// =================================================================================================
// 5. CORRELATIVOS DE POSTULACIÓN
// =================================================================================================

/**
 * Genera el siguiente código correlativo.
 * ADVERTENCIA: debe invocarse DENTRO de un LockService activo
 * (onFormSubmit y migraciones ya lo garantizan).
 */
function obtenerProximoCodigoInterno() {
  const seq = Number(getConfigValue("SEC_POSTULACION", 0)) + 1;
  setConfigValue("SEC_POSTULACION", seq);
  return formatearCodigo(seq);
}

function formatearCodigo(numero) {
  const prefijo = String(getConfigValue("PERIODO", DEFAULT_PERIODO_ETIQUETA)).trim();
  return prefijo + "-" + String(numero).padStart(3, "0");
}

// =================================================================================================
// 6. HISTORIAL DE AUDITORÍA Y LOG DE ERRORES
// =================================================================================================

function registrarHistorial(codigo, etapa, detalle, estadoAnterior, estadoNuevo) {
  try {
    const hoja = getOrCreateSheet(HOJA_HISTORIAL, [
      "Fecha", "Usuario", "Código", "Etapa", "Estado anterior", "Estado nuevo", "Detalle"
    ]);

    let usuario = "";
    try {
      const active = Session.getActiveUser();
      usuario = active ? active.getEmail() : "sistema";
    } catch (e) {
      usuario = "sistema";
    }

    hoja.appendRow([
      new Date(),
      usuario || "sistema",
      codigo || "",
      etapa || "",
      estadoAnterior || "",
      estadoNuevo || "",
      detalle || ""
    ]);
  } catch (error) {
    registrarError(codigo, "registrarHistorial", error);
  }
}

function registrarError(codigo, funcion, error) {
  try {
    const hoja = getOrCreateSheet(HOJA_ERRORES, ["Fecha", "Código", "Función", "Error"]);
    hoja.appendRow([
      new Date(),
      codigo || "",
      funcion || "",
      String(error && error.message ? error.message : error)
    ]);
    Logger.log("ERROR [" + funcion + "]: " + String(error));
  } catch (e) {
    Logger.log("No se pudo escribir en log de errores: " + String(e));
  }
}

// =================================================================================================
// 7. CACHÉ INSTITUCIONAL
// =================================================================================================

function cacheGet(clave) {
  try {
    const v = CacheService.getScriptCache().get("admisiones_" + clave);
    return v ? JSON.parse(v) : null;
  } catch (e) {
    return null;
  }
}

function cacheSet(clave, valor, segundos) {
  try {
    CacheService.getScriptCache().put(
      "admisiones_" + clave,
      JSON.stringify(valor),
      segundos || 300
    );
  } catch (e) {}
}

function cacheRemove(clave) {
  try {
    CacheService.getScriptCache().remove("admisiones_" + clave);
  } catch (e) {}
}

// =================================================================================================
// 8. MOTOR DE CORREOS (BCC + plantilla institucional automática)
// =================================================================================================

function correosUnicos(correos) {
  const result = [];
  const regexEmail = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
  const regexEmailStrict = /^[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}$/;

  (correos || []).forEach(function(c) {
    if (!c && c !== 0) return;
    const str = String(c).trim();
    if (!str) return;

    // 1. Si el texto completo es una dirección de correo con espacios accidentales
    // (ej: "luis contacto@tu-colegio.edu.bo"), sin palabras explicativas en prosa
    const sinEspacios = str.replace(/\s+/g, "");
    if (regexEmailStrict.test(sinEspacios) && !/\b(correo|también|tambien|enviar|favor|al|si|no)\b/i.test(str.replace(/@.*/, ""))) {
      const clean = sinEspacios.toLowerCase();
      if (!result.includes(clean)) result.push(clean);
      return;
    }

    // 2. Buscar coincidencias regex en el texto original (ej: "si y también al correo contacto@tu-colegio.edu.bo")
    let matches = str.match(regexEmail);

    if (matches && matches.length) {
      matches.forEach(function(m) {
        const clean = m.toLowerCase().trim();
        if (clean && !result.includes(clean)) {
          result.push(clean);
        }
      });
    }
  });
  return result;
}

function obtenerCorreosDeRespuestas(responses) {
  return [
    getResponse(responses, C.CORREO_GENERAL),
    getResponse(responses, C.CORREO_PADRE),
    getResponse(responses, C.CORREO_MADRE)
  ];
}

function obtenerCorreosDeFila(rowData, map) {
  return [
    val(rowData, map, C.CORREO_GENERAL),
    val(rowData, map, C.CORREO_PADRE),
    val(rowData, map, C.CORREO_MADRE)
  ];
}

/**
 * Envío privado de correos (destinatarios ocultos vía BCC al buzón institucional).
 * MEJORA: si no se provee htmlBody, el texto plano se envuelve automáticamente
 * en la plantilla institucional con los colores de marca configurados.
 * Resiliencia: Si GmailApp falla por permisos/triggers, utiliza MailApp automáticamente.
 */
function enviarCorreosPrivados(correos, asunto, cuerpo, attachments, htmlBody) {
  const lista = correosUnicos(correos);
  if (!lista.length) {
    return { ok: false, mensaje: "Sin destinatarios con correo válido" };
  }

  const cfg = obtenerConfiguracionDinamica();
  const optionsBase = { name: "Admisiones " + cfg.anio + " • " + (obtenerConfigPublica().NOMBRE_COLEGIO || "Colegio") };

  if (attachments && attachments.length) optionsBase.attachments = attachments;

  if (!htmlBody) {
    htmlBody = plantillaHtmlInstitucional(
      asunto,
      "<div style='white-space:pre-line;font-size:14px;color:#1e293b;'>" + escaparHtml(cuerpo) + "</div>"
    );
  }
  optionsBase.htmlBody = htmlBody;

  if (cfg.usarBcc && cfg.emailSistema) {
    try {
      const options = Object.assign({}, optionsBase, { bcc: lista.join(",") });
      MailApp.sendEmail(cfg.emailSistema, asunto, cuerpo, options);
      return { ok: true, mensaje: "Enviado vía BCC a " + lista.length + " correos" };
    } catch (error) {
      registrarError("", "enviarCorreosPrivados BCC", error);
    }
  }

  try {
    lista.forEach(function(email) {
      MailApp.sendEmail(email, asunto, cuerpo, Object.assign({}, optionsBase));
      Utilities.sleep(200);
    });
    return { ok: true, mensaje: "Enviado a " + lista.length + " destinatarios (" + lista.join(", ") + ")" };
  } catch (error) {
    registrarError("", "enviarCorreosPrivados", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Plantilla HTML institucional reutilizable (cabecera azul, acento rojo, pie de marca). */
function plantillaHtmlInstitucional(titulo, cuerpoHtml) {
  const cfg = obtenerConfigPublica();
  const primario = cfg.COLOR_PRIMARIO || "#11437F";
  const acento = cfg.COLOR_ACENTO || "#C8102E";
  const nombre = cfg.NOMBRE_COLEGIO || "Colegio Británico";

  return [
    "<div style='font-family:Arial,sans-serif;max-width:640px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;'>",
    "  <div style='background-color:" + primario + ";padding:22px;text-align:center;border-bottom:4px solid " + acento + ";'>",
    "    <h2 style='color:#ffffff;margin:0;font-size:20px;'>" + escaparHtml(nombre) + "</h2>",
    "    <p style='color:#e2e8f0;margin:5px 0 0 0;font-size:13px;'>" + escaparHtml(cfg.TEXTO_BIENVENIDA || "Sistema Integral de Admisiones") + "</p>",
    "  </div>",
    "  <div style='padding:24px;color:#1e293b;'>",
    "    <h3 style='color:" + primario + ";margin-top:0;font-size:16px;'>" + escaparHtml(titulo || "") + "</h3>",
    cuerpoHtml || "",
    "  </div>",
    "  <div style='background-color:#f1f5f9;padding:12px;text-align:center;font-size:11px;color:#94a3b8;'>",
    "    " + escaparHtml(cfg.FIRMA_CORREO || nombre),
    "  </div>",
    "</div>"
  ].join("\n");
}

// =================================================================================================
// 9. CALENDARIO: .ics RFC 5545 (CON VTIMEZONE) Y ENLACE WEB
// =================================================================================================

/** Convierte "yyyy-mm-dd" + "HH:mm" en un Date local sin errores de zona horaria. */
function parsearFechaHora(fechaStr, horaStr) {
  const pf = String(fechaStr || "").split("-");
  const ph = String(horaStr || "00:00").split(":");
  if (pf.length !== 3) return null;

  const y = parseInt(pf[0], 10);
  const m = parseInt(pf[1], 10) - 1;
  const d = parseInt(pf[2], 10);
  const h = parseInt(ph[0], 10) || 0;
  const mi = parseInt(ph[1], 10) || 0;

  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return new Date(y, m, d, h, mi, 0);
}

/**
 * CORRECCIÓN T5: contenido .ics con bloque VTIMEZONE explícito (Bolivia, UTC-4 sin DST).
 * Sin este bloque, varios clientes ignoran TZID y desplazan la hora de la cita.
 */
function generarIcsContent(nombre, codigo, curso, fechaStr, horaStr, lugar, obs, minutosDuracion) {
  const inicio = parsearFechaHora(fechaStr, horaStr);
  if (!inicio) return "";

  const dur = Number(minutosDuracion) || DURACION_CITA_MIN;
  const fin = new Date(inicio.getTime() + dur * 60000);

  const fmt = function(d) {
    return Utilities.formatDate(d, ZONA_HORARIA, "yyyyMMdd'T'HHmmss");
  };
  const stamp = Utilities.formatDate(new Date(), "UTC", "yyyyMMdd'T'HHmmss'Z'");
  const uid = "adm-" + codigo + "-" + inicio.getTime() + "@colegiobritanico.edu.bo";

  const escapeIcs = function(t) {
    return String(t || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  };

  const summary = escapeIcs("Cita Admisión " + (obtenerConfiguracionDinamica().anio) + ": " + nombre);
  const location = escapeIcs(lugar || obtenerConfigPublica().NOMBRE_COLEGIO);
  const desc = escapeIcs(
    "Cita de admisión para " + nombre + " (" + codigo + ")." +
    (curso ? " Curso: " + curso + "." : "") + " " + (obs || "")
  );

  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Colegio Britanico//Sistema Admisiones//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:REQUEST",
    "BEGIN:VTIMEZONE",
    "TZID:America/La_Paz",
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0400",
    "TZOFFSETTO:-0400",
    "TZNAME:BOT",
    "END:STANDARD",
    "END:VTIMEZONE",
    "BEGIN:VEVENT",
    "UID:" + uid,
    "DTSTAMP:" + stamp,
    "DTSTART;TZID=America/La_Paz:" + fmt(inicio),
    "DTEND;TZID=America/La_Paz:" + fmt(fin),
    "SUMMARY:" + summary,
    "DESCRIPTION:" + desc,
    "LOCATION:" + location,
    "STATUS:CONFIRMED",
    "SEQUENCE:0",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n");
}

/** Enlace directo a Google Calendar Web para agendar con un clic. */
function generarGoogleCalendarWebLink(nombre, codigo, curso, fechaStr, horaStr, lugar, obs, minutosDuracion) {
  try {
    const inicio = parsearFechaHora(fechaStr, horaStr);
    if (!inicio) return "";

    const dur = Number(minutosDuracion) || DURACION_CITA_MIN;
    const fin = new Date(inicio.getTime() + dur * 60000);
    const fmt = function(d) { return Utilities.formatDate(d, ZONA_HORARIA, "yyyyMMdd'T'HHmmss"); };

    const titulo = encodeURIComponent("Cita Admisión: " + nombre + " • " + codigo);
    const detalles = encodeURIComponent(
      "Proceso de Admisión.\nPostulante: " + nombre + " (" + codigo + ")." +
      (curso ? "\nCurso: " + curso + "." : "") + "\n" + (obs || "")
    );
    const loc = encodeURIComponent(lugar || "");

    return "https://calendar.google.com/calendar/render?action=TEMPLATE" +
      "&text=" + titulo +
      "&dates=" + fmt(inicio) + "/" + fmt(fin) +
      "&details=" + detalles +
      "&location=" + loc +
      "&ctz=America/La_Paz";
  } catch (e) {
    return "";
  }
}

// =================================================================================================
// 10. UTILIDADES DE FECHA, TEXTO, HTML, PDF Y DRIVE
// =================================================================================================

function finDelDia(fecha) {
  const f = new Date(fecha);
  f.setHours(23, 59, 59, 999);
  return f;
}

function horasEntre(a, b) {
  return (new Date(b) - new Date(a)) / 3600000;
}

function validarFechaFutura(fecha) {
  if (!fecha) return;
  const fechaCita = new Date(fecha);
  if (isNaN(fechaCita.getTime())) throw new Error("Fecha inválida.");
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  if (fechaCita < hoy) throw new Error("La fecha de citación no puede ser en el pasado.");
}

function formatearFechaLarga(fecha) {
  try {
    const d = new Date(fecha);
    if (isNaN(d.getTime())) return String(fecha);
    return d.toLocaleDateString("es-ES", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  } catch (error) {
    return String(fecha);
  }
}

function escaparRegex(texto) {
  return String(texto).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function escaparReemplazo(texto) {
  return String(texto).replace(/\$/g, "$$$$");
}

/**
 * BUG FIX: función inexistente en el monolito original (se usaba en el correo HTML
 * de citación y provocaría error en tiempo de ejecución).
 */
function escaparHtml(texto) {
  return String(texto == null ? "" : texto)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function reemplazarTexto(body, marcador, valor) {
  const texto = String(valor || "");
  if (typeof body.replaceAllText === "function") {
    body.replaceAllText(marcador, texto);
  } else {
    body.replaceText(escaparRegex(marcador), escaparReemplazo(texto));
  }
}

function getResponse(responses, questionName) {
  if (!responses || !questionName) return "";
  const val = responses[questionName];
  if (val === undefined || val === null) return "";
  if (Array.isArray(val)) {
    return val.length ? val[0] : "";
  }
  return String(val);
}

function obtenerNombreCompletoDeFila(rowData, map) {
  return [
    val(rowData, map, C.NOMBRES),
    val(rowData, map, C.APELLIDO_PATERNO),
    val(rowData, map, C.APELLIDO_MATERNO)
  ].filter(Boolean).join(" ").toUpperCase();
}

function obtenerNombreCompletoDesdeRow(row, map) {
  return obtenerNombreCompletoDeFila(row, map);
}

/** Normaliza un texto removiendo tildes, diacríticos y espacios sobrantes. */
function normalizarTexto(texto) {
  return String(texto || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}

function normalizarCurso(curso) {
  return normalizarTexto(curso).toLowerCase();
}

function esEstadoFinal(estado) {
  return ESTADOS_FINALES.includes(String(estado || "").toUpperCase());
}

function obtenerCursoPostuladoDesdeRow(row, map) {
  const inicial = String(val(row, map, C.CURSO_INICIAL) || "").trim();
  const primaria = String(val(row, map, C.CURSO_PRIMARIA) || "").trim();
  const secundaria = String(val(row, map, C.CURSO_SECUNDARIA) || "").trim();
  if (inicial) {
    return /inicial/i.test(inicial) ? inicial : (inicial + " (Inicial)");
  }
  if (primaria) {
    return /primaria/i.test(primaria) ? primaria : (primaria + " de Primaria");
  }
  if (secundaria) {
    return /secundaria/i.test(secundaria) ? secundaria : (secundaria + " de Secundaria");
  }
  return "";
}

function obtenerCursoPostuladoPorCtx(ctx) {
  return obtenerCursoPostuladoDesdeRow(ctx.data, ctx.mapa);
}

/** Resuelve el nivel educativo (INICIAL, PRIMARIA, SECUNDARIA) a partir del nombre del curso. */
function obtenerNivelDeCurso(nombreCurso) {
  const cNorm = normalizarTexto(String(nombreCurso || "")).toLowerCase();
  if (cNorm.includes("kinder") || cNorm.includes("kínder") || cNorm.includes("inicial") || cNorm.includes("prek")) {
    return NIVELES_EDUCATIVOS.INICIAL;
  }
  if (cNorm.includes("primaria")) {
    return NIVELES_EDUCATIVOS.PRIMARIA;
  }
  if (cNorm.includes("secundaria")) {
    return NIVELES_EDUCATIVOS.SECUNDARIA;
  }
  return "";
}

/**
 * Jerarquía numérica de curso para determinar progresión pedagógica y edad relativa.
 * Mayor valor = curso superior (estudiante de mayor edad).
 * Menor valor = curso inferior (estudiante de menor edad).
 */
function calcularJerarquiaCurso(nombreCurso) {
  if (!nombreCurso) return 0;
  const c = normalizarTexto(String(nombreCurso)).toLowerCase();
  
  // Nivel Inicial
  if (c.includes("prek") || c.includes("maternal")) return 1;
  if (c.includes("kinder") || c.includes("kínder")) return 2;
  
  // Secundaria (evaluar primero para evitar falsos positivos con 'primero' o 'primaria')
  if (c.includes("secundaria")) {
    if (c.includes("primer") || c.includes("1")) return 9;
    if (c.includes("segund") || c.includes("2")) return 10;
    if (c.includes("tercer") || c.includes("3")) return 11;
    if (c.includes("cuart")  || c.includes("4")) return 12;
    if (c.includes("quint")  || c.includes("5")) return 13;
    if (c.includes("sext")   || c.includes("6")) return 14;
    return 9;
  }

  // Primaria
  if (c.includes("primaria")) {
    if (c.includes("primer") || c.includes("1")) return 3;
    if (c.includes("segund") || c.includes("2")) return 4;
    if (c.includes("tercer") || c.includes("3")) return 5;
    if (c.includes("cuart")  || c.includes("4")) return 6;
    if (c.includes("quint")  || c.includes("5")) return 7;
    if (c.includes("sext")   || c.includes("6")) return 8;
    return 3;
  }
  
  // Fallbacks numéricos directos
  if (c.includes("primer") || c.includes("1")) return 3;
  if (c.includes("segund") || c.includes("2")) return 4;
  if (c.includes("tercer") || c.includes("3")) return 5;
  if (c.includes("cuart")  || c.includes("4")) return 6;
  if (c.includes("quint")  || c.includes("5")) return 7;
  if (c.includes("sext")   || c.includes("6")) return 8;

  return 0;
}

/** Obtiene timestamp numérico en milisegundos a partir de una fecha de nacimiento (Date o string). */
function obtenerFechaNacimientoMs(fn) {
  if (!fn) return null;
  if (fn instanceof Date) {
    const t = fn.getTime();
    return isNaN(t) ? null : t;
  }
  const str = String(fn).trim();
  if (!str) return null;
  const d1 = new Date(str);
  if (!isNaN(d1.getTime())) return d1.getTime();
  const parts = str.split(/[\/\-\.]/);
  if (parts.length === 3) {
    const d = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const y = parseInt(parts[2], 10);
    if (!isNaN(d) && !isNaN(m) && !isNaN(y)) {
      const fullY = y < 100 ? (y > 50 ? 1900 + y : 2000 + y) : y;
      const d2 = new Date(fullY, m, d);
      if (!isNaN(d2.getTime())) return d2.getTime();
    }
  }
  return null;
}

/**
 * Compara dos postulantes para ordenarlos de MAYOR a MENOR edad.
 * El hermano mayor queda al inicio del arreglo; el hermano menor queda al final.
 * Así, el hermano menor recibe la posición más alta en la familia (priorizado como beneficiario de beca).
 */
function compararEdadPostulantes(a, b) {
  // 1. Comparación por Fecha de Nacimiento (si está disponible y válida para ambos)
  const fnA = a.fechaNacimiento || a.fechaNac || (a.data && a.data["Fecha de cuándo nació"]) || (a.prioridades && a.prioridades.fechaNacimiento) || "";
  const fnB = b.fechaNacimiento || b.fechaNac || (b.data && b.data["Fecha de cuándo nació"]) || (b.prioridades && b.prioridades.fechaNacimiento) || "";
  const msA = obtenerFechaNacimientoMs(fnA);
  const msB = obtenerFechaNacimientoMs(fnB);
  if (msA !== null && msB !== null && msA !== msB) {
    // Menor ms = nació antes = HERMANO MAYOR -> debe ir primero (orden ascendente de tiempo)
    return msA - msB;
  }

  // 2. Comparación por Jerarquía de Curso / Grado Escolar
  const curA = a.cursoPostulado || a.cursoAsignado || (a.data && a.data[C.CURSO_ASIGNADO]) || "";
  const curB = b.cursoPostulado || b.cursoAsignado || (b.data && b.data[C.CURSO_ASIGNADO]) || "";
  const rA = calcularJerarquiaCurso(curA);
  const rB = calcularJerarquiaCurso(curB);
  if (rA !== rB) {
    // Mayor jerarquía (ej. 3ro Sec = 11) > (1ro Sec = 9) -> HERMANO MAYOR -> debe ir primero
    return rB - rA;
  }

  // 3. Desempate determinista por código
  const codA = String(a.codigo || "");
  const codB = String(b.codigo || "");
  return codA.localeCompare(codB);
}

/** Resuelve el nivel educativo de un postulante a partir de su fila o curso asignado. */
function obtenerNivelPostulante(row, map, curso) {
  if (map && row) {
    if (val(row, map, C.CURSO_INICIAL)) return NIVELES_EDUCATIVOS.INICIAL;
    if (val(row, map, C.CURSO_PRIMARIA)) return NIVELES_EDUCATIVOS.PRIMARIA;
    if (val(row, map, C.CURSO_SECUNDARIA)) return NIVELES_EDUCATIVOS.SECUNDARIA;
  }
  const c = curso || (map && row ? (val(row, map, C.CURSO_ASIGNADO) || obtenerCursoPostuladoDesdeRow(row, map)) : "");
  return obtenerNivelDeCurso(c);
}

/** Convierte una cadena de niveles en arreglo normalizado. Si está vacío o es 'TODOS', devuelve los 3 niveles. */
function parsearNiveles(raw) {
  if (!raw || String(raw).trim() === "" || String(raw).toUpperCase() === "TODOS") {
    return [NIVELES_EDUCATIVOS.INICIAL, NIVELES_EDUCATIVOS.PRIMARIA, NIVELES_EDUCATIVOS.SECUNDARIA];
  }
  const parts = String(raw).split(/[;,]/).map(function(s) { return s.trim().toUpperCase(); });
  const validos = parts.filter(function(p) { return Object.values(NIVELES_EDUCATIVOS).includes(p); });
  return validos.length ? validos : [NIVELES_EDUCATIVOS.INICIAL, NIVELES_EDUCATIVOS.PRIMARIA, NIVELES_EDUCATIVOS.SECUNDARIA];
}

/**
 * Guarda un archivo de boletín o libreta escolar escaneada en la carpeta Drive institucional.
 * Retorna URL de acceso y enlace descargable.
 */
function guardarArchivoBoletinEnDrive(codigo, tipoBoletin, base64Data, mimeType, fileName) {
  try {
    const cfg = obtenerConfiguracionDinamica();
    let folder;
    if (cfg.folderDocsId) {
      try { folder = DriveApp.getFolderById(cfg.folderDocsId); } catch (e) { folder = null; }
    }
    if (!folder) {
      folder = DriveApp.getRootFolder();
    }
    const cleanBase64 = String(base64Data || "").replace(/^data:[^;]+;base64,/, "");
    const decoded = Utilities.base64Decode(cleanBase64);
    const mType = mimeType || "application/pdf";
    const fName = (codigo || "BOLETIN") + "_" + (tipoBoletin || "DOC") + "_" + (fileName || "boletin.pdf");
    const blob = Utilities.newBlob(decoded, mType, fName);
    const file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      // Entorno de dominio restringido
    }
    return {
      ok: true,
      fileId: file.getId(),
      url: file.getUrl(),
      downloadUrl: file.getDownloadUrl(),
      name: file.getName()
    };
  } catch (error) {
    registrarError(codigo, "guardarArchivoBoletinEnDrive", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Guarda el archivo escaneado o foto del cuestionario IPDE en Google Drive. */
function guardarArchivoIpdeEnDrive(codigo, base64Data, mimeType, fileName) {
  try {
    const cfg = obtenerConfiguracionDinamica();
    let folder;
    if (cfg.folderDocsId) {
      try { folder = DriveApp.getFolderById(cfg.folderDocsId); } catch (e) { folder = null; }
    }
    if (!folder) {
      folder = DriveApp.getRootFolder();
    }
    const cleanBase64 = String(base64Data || "").replace(/^data:[^;]+;base64,/, "");
    const decoded = Utilities.base64Decode(cleanBase64);
    const mType = mimeType || "application/pdf";
    const fName = (codigo || "POSTULANTE") + "_IPDE_" + (fileName || "cuestionario_ipde.pdf");
    const blob = Utilities.newBlob(decoded, mType, fName);
    const file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      // Dominio restringido
    }
    return {
      ok: true,
      fileId: file.getId(),
      url: file.getUrl(),
      downloadUrl: file.getDownloadUrl(),
      name: file.getName()
    };
  } catch (error) {
    registrarError(codigo, "guardarArchivoIpdeEnDrive", error);
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Almacena fragmentos temporales en Google Drive durante la carga distribuida.
 * Al completarse el último chunk, reúne el contenido en memoria, elimina los archivos temporales y ejecuta la acción procesadora.
 * Esto evita el límite estricto de payload RPC de google.script.run (NetworkError HTTP 0) para archivos mayores a 2MB.
 *
 * @param {Object} params { uploadId, chunkIndex, totalChunks, chunkData }
 * @param {Function} procesadorFn Callback que recibe fullBase64 y retorna el resultado final.
 * @return {Object}
 */
function procesarUploadChunked_(params, procesadorFn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return { ok: false, mensaje: "El servidor está procesando otra transmisión. Por favor intente en unos segundos." };
  }
  try {
    const uploadId = String(params.uploadId || "").replace(/[^a-zA-Z0-9_-]/g, "");
    if (!uploadId) throw new Error("ID de transmisión de fragmento inválido.");
    const chunkIdx = parseInt(params.chunkIndex, 10);
    const totalChunks = parseInt(params.totalChunks, 10);

    const cfg = obtenerConfiguracionDinamica();
    let folder;
    if (cfg.folderDocsId) {
      try { folder = DriveApp.getFolderById(cfg.folderDocsId); } catch (e) { folder = null; }
    }
    if (!folder) folder = DriveApp.getRootFolder();

    const chunkFileName = "_tmp_chk_" + uploadId + "_" + ("000" + chunkIdx).slice(-3);
    folder.createFile(chunkFileName, String(params.chunkData || ""), "text/plain");

    if (chunkIdx < totalChunks - 1) {
      return { ok: true, recibido: chunkIdx + 1, total: totalChunks, completo: false };
    }

    // Último fragmento recibido: ensamblar en orden
    let fullData = "";
    const archivosBorrar = [];
    for (let i = 0; i < totalChunks; i++) {
      const cName = "_tmp_chk_" + uploadId + "_" + ("000" + i).slice(-3);
      const iter = folder.getFilesByName(cName);
      if (iter.hasNext()) {
        const f = iter.next();
        fullData += f.getBlob().getDataAsString();
        archivosBorrar.push(f);
      } else {
        throw new Error("Transmisión incompleta: se perdió el fragmento " + (i + 1) + " de " + totalChunks + ".");
      }
    }

    // Limpiar archivos temporales de inmediato
    archivosBorrar.forEach(function(f) {
      try { f.setTrashed(true); } catch(e) {}
    });

    return procesadorFn(fullData);
  } finally {
    lock.releaseLock();
  }
}

/** Guarda la fotografía o escaneo del Acta Firmada por los padres en Google Drive. */
function guardarArchivoActaFirmadaEnDrive(codigo, base64Data, mimeType, fileName) {
  try {
    const cfg = obtenerConfiguracionDinamica();
    let folder;
    if (cfg.folderDocsId) {
      try { folder = DriveApp.getFolderById(cfg.folderDocsId); } catch (e) { folder = null; }
    }
    if (!folder) {
      folder = DriveApp.getRootFolder();
    }
    const cleanBase64 = String(base64Data || "").replace(/^data:[^;]+;base64,/, "");
    const decoded = Utilities.base64Decode(cleanBase64);
    const mType = mimeType || "image/jpeg";
    const ext = mType.indexOf("pdf") >= 0 ? ".pdf" : ".jpg";
    const fName = (codigo || "POSTULANTE") + "_ACTA_FIRMADA_" + (fileName || ("acta_firmada" + ext));
    const blob = Utilities.newBlob(decoded, mType, fName);
    const file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (e) {
      // Dominio restringido
    }
    return {
      ok: true,
      fileId: file.getId(),
      url: file.getUrl(),
      downloadUrl: file.getDownloadUrl(),
      name: file.getName()
    };
  } catch (error) {
    registrarError(codigo, "guardarArchivoActaFirmadaEnDrive", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Convierte URL/ID de Drive en enlaces de previsualización, descarga y vista. */
function obtenerUrlsPdf(urlOriginal) {
  const fileId = extractFileIdFromUrl(urlOriginal);
  if (!fileId) {
    return { fileId: "", previewUrl: "", downloadUrl: "", driveUrl: urlOriginal || "" };
  }
  return {
    fileId: fileId,
    previewUrl: "https://drive.google.com/file/d/" + fileId + "/preview",
    downloadUrl: "https://drive.google.com/uc?export=download&id=" + fileId,
    driveUrl: "https://drive.google.com/file/d/" + fileId + "/view"
  };
}

function extractFileIdFromUrl(url) {
  if (!url) return null;
  url = String(url).trim();
  let match = url.match(/id=([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  match = url.match(/\/file\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  match = url.match(/\/d\/([a-zA-Z0-9-_]+)/);
  if (match) return match[1];
  if (/^[a-zA-Z0-9_-]{25,50}$/.test(url)) return url;
  return null;
}

function convertirUrlVistaPrevia(url) {
  const id = extractFileIdFromUrl(url);
  return id ? "https://drive.google.com/uc?export=view&id=" + id : "";
}

// =================================================================================================
// 11. SANITIZACIÓN DE PAYLOADS Y COMPOSICIÓN DE HTML
// =================================================================================================

/** Serializa el payload eliminando objetos Date y funciones antes de enviarlo al cliente. */
function sanitizarParaCliente(obj) {
  return JSON.parse(JSON.stringify(obj));
}

/** Incluye el contenido de un archivo HTML dentro de una plantilla (Styles, App, modales). */
function include(nombre) {
  return HtmlService.createHtmlOutputFromFile(nombre).getContent();
}

// =================================================================================================
// 12. CALENDARIO INSTITUCIONAL CENTRALIZADO (PLAN A)
// =================================================================================================

/**
 * Devuelve el calendario institucional configurado si está habilitado (Plan A),
 * o hace fallback al calendario personal del usuario activo.
 * Usado por enviarCorreoCitacion() y cualquier integración de agenda.
 */
function obtenerCalendarioInstitucional() {
  const cfg = obtenerConfiguracionDinamica();
  if (cfg.calendarCentralizado === "SI" && cfg.calendarId) {
    try {
      const cal = CalendarApp.getCalendarById(cfg.calendarId);
      if (cal) return cal;
      registrarError("", "obtenerCalendarioInstitucional", new Error("ID de calendario no accesible: " + cfg.calendarId));
    } catch (e) {
      registrarError("", "obtenerCalendarioInstitucional", e);
    }
  }
  return CalendarApp.getDefaultCalendar();
}

/**
 * URL pública de embebido para el iframe de la pestaña Agenda.
 * Resuelve el ID institucional o correo configurado para renderizar el calendario de Google.
 */
function obtenerUrlEmbedCalendario() {
  const cfg = obtenerConfiguracionDinamica();
  const calId = String(cfg.calendarId || getConfigValue("CALENDAR_ID", "") || getConfigValue("CALENDAR_EMAIL", "")).trim();
  if (!calId) return "";
  return "https://calendar.google.com/calendar/embed?src=" + encodeURIComponent(calId) + "&ctz=America%2FLa_Paz&mode=WEEK&height=620";
}

// =================================================================================================
// 13. SEGURIDAD Y GUARDARRAÍLES PARA IA (GEMINI)
// =================================================================================================

/**
 * Obtiene la API Key de Gemini buscando en ScriptProperties, Configuración local
 * y sincronizando automáticamente con el Padrón Central CBSC si no está definida localmente.
 */
function obtenerApiKeyGemini() {
  try {
    let key = "";
    try {
      key = PropertiesService.getScriptProperties().getProperty(IA_CONFIG.PROPIEDAD_API_KEY) || 
            PropertiesService.getScriptProperties().getProperty("GEMINI_API_KEY") || 
            PropertiesService.getScriptProperties().getProperty("API_KEY_GEMINI") || "";
    } catch(eProp) {}

    if (!key) {
      key = getConfigValue(IA_CONFIG.PROPIEDAD_API_KEY, "") || getConfigValue("GEMINI_API_KEY", "") || getConfigValue("API_KEY_GEMINI", "");
    }

    if (!key || String(key).trim().length < 10) {
      if (typeof IA_CONFIG !== "undefined" && IA_CONFIG.API_KEY_DEFAULT) {
        key = IA_CONFIG.API_KEY_DEFAULT;
        try {
          PropertiesService.getScriptProperties().setProperty(IA_CONFIG.PROPIEDAD_API_KEY, key);
        } catch(eSaveDef) {}
      }
    }

    // Fallback centralizado: Consultar el Padrón Central del Colegio Británico Santa Cruz
    if (!key || String(key).trim().length < 10) {
      try {
        const PADRON_ID = "TU_GOOGLE_ID_AQUI";
        const ssPadron = SpreadsheetApp.openById(PADRON_ID);
        const shParam = ssPadron.getSheetByName("_CONFIG_PARAMETROS");
        if (shParam) {
          const data = shParam.getDataRange().getValues();
          for (let i = 1; i < data.length; i++) {
            const claveFila = String(data[i][0] || "").trim();
            if (claveFila === "GEMINI_API_KEY" && data[i][1]) {
              key = String(data[i][1]).trim();
              break;
            }
            if (claveFila === "appsConfig" && data[i][1]) {
              try {
                const ac = JSON.parse(data[i][1]);
                if (ac && ac.geminiApiKey) {
                  key = String(ac.geminiApiKey).trim();
                  break;
                }
              } catch(eJson) {}
            }
          }
          if (key && key.length > 10) {
            try {
              PropertiesService.getScriptProperties().setProperty(IA_CONFIG.PROPIEDAD_API_KEY, key);
            } catch(eSave) {}
          }
        }
      } catch(ePadron) {
        // Silencioso si no hay acceso temporal al padrón
      }
    }

    return String(key || "").trim();
  } catch (e) {
    return "";
  }
}

/**
 * Guarda la API Key de Gemini en ScriptProperties y en la hoja de Configuración para máxima persistencia.
 */
function guardarApiKeyGemini(apiKey) {
  validarPermiso("CONFIGURAR_SISTEMA");
  const key = String(apiKey || "").trim();
  try {
    if (key) {
      PropertiesService.getScriptProperties().setProperty(IA_CONFIG.PROPIEDAD_API_KEY, key);
    } else {
      PropertiesService.getScriptProperties().deleteProperty(IA_CONFIG.PROPIEDAD_API_KEY);
    }
  } catch(eProp) {}
  try {
    setConfigValue(IA_CONFIG.PROPIEDAD_API_KEY, key);
  } catch(eCfg) {}
}

/**
 * Aplica guardarraíles de privacidad ética (Zero PII) antes de enviar datos a la IA de Gemini.
 * Suprime C.I., RUDE, domicilios, números telefónicos y datos identificativos sensibles.
 */
function anonimizarParaIA(postulante) {
  if (!postulante) return {};
  const copia = Object.assign({}, postulante);
  
  const camposSensibles = [
    "Carnet de identidad", "Carnet de identidad del estudiante", "Número de carnet de identidad",
    "RUDE", "Número de RUDE", "Dirección de domicilio", "Dirección domicilio: Barrio, Calle, Nº",
    "Teléfono Domicilio", "Teléfono Celular", "Teléfono Celular de la Madre", "telefono",
    "Dirección de correo electrónico", "Correo electrónico", "Correo electrónico de la Madre",
    "Valoraciones_Confidenciales", "Observación Confidencial"
  ];
  
  camposSensibles.forEach(function(c) {
    delete copia[c];
  });

  copia.identificadorAnonimo = "Postulante " + (copia.codigo || "S/C");
  delete copia.nombre;
  delete copia.apellidoPat;
  delete copia.apellidoMat;

  return copia;
}

// =================================================================================================
// FIN DE 02_Core.gs
// =================================================================================================