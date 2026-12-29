/**
 * ===================================================================
 * 🏛️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * ZONA HORARIA: America/La_Paz (UTC-4 - Hora Oficial de Bolivia)
 * GESTOR CENTRALIZADO: BANCO DE MEDIOS & CDN INSTITUCIONAL
 * Archivo: CBSC_Medios_Codigo.js
 * ===================================================================
 * Herramienta #16 de la Caja de Herramientas CBSC 2026.
 * Administra, almacena y sirve de forma segura y eficiente:
 * - Logos e Identidad Institucional (Escudo, Isotipo, Logos Horizontales).
 * - Iconos oficiales de las 15 herramientas del ecosistema escolar.
 * - Fotografías de perfil y credenciales de docentes, staff y alumnos.
 * - Sellos, membretes y firmas digitales autorizadas.
 * - Banners, encabezados y fondos institucionales.
 * 
 * Almacenamiento respaldado en Google Drive con URLs canónicas en alta
 * velocidad mediante Google Edge CDN (lh3.googleusercontent.com).
 */

// Constantes maestras del Banco de Medios CBSC
var CBSC_MEDIOS_CONFIG = {
  NOMBRE_SEDE: "Santa Cruz de la Sierra, Bolivia",
  ZONA_HORARIA: "America/La_Paz",
  CARPETA_RAIZ: "CBSC_BANCO_DE_MEDIOS_2026",
  SUBCARPETAS: {
    LOGOS: "01_LOGOS_IDENTIDAD",
    APPS: "02_ICONOS_APPS",
    PERFILES: "03_FOTOS_PERFILES",
    SELLOS: "04_SELLOS_FIRMAS",
    BANNERS: "05_BANNERS_FONDOS"
  },
  CATEGORIAS: [
    { id: "LOGOS", nombre: "Identidad & Logos", icono: "crown", color: "#D4AF37", desc: "Logotipos oficiales, escudo heráldico, favicons y variantes claro/oscuro." },
    { id: "APPS", nombre: "Iconos de Apps", icono: "cubes", color: "#0284C7", desc: "Iconos oficiales para las herramientas del Hub y accesos directos." },
    { id: "PERFILES", nombre: "Fotos de Perfil", icono: "users", color: "#10B981", desc: "Avatares oficiales de autoridades, docentes, administrativos y estudiantes." },
    { id: "SELLOS", nombre: "Sellos & Firmas", icono: "stamp", color: "#8B5CF6", desc: "Sellos de dirección, firmas digitales y membretes para boletines y actas." },
    { id: "BANNERS", nombre: "Banners & Fondos", icono: "image", color: "#F59E0B", desc: "Encabezados para circulares, portadas de formularios y fondos de carnets." }
  ],
  PROP_KEY_CATALOGO: "CBSC_BANCO_MEDIOS_CATALOGO",
  PROP_KEY_FOLDER_ID: "CBSC_BANCO_MEDIOS_FOLDER_ID"
};

function cbscObtenerDominioMedios_() {
  try {
    var d = PropertiesService.getScriptProperties().getProperty("INSTITUTION_DOMAIN");
    if (d && String(d).trim()) {
      return String(d).trim().toLowerCase().replace(/^@/, "");
    }
  } catch (errDom) {}
  return "tu-colegio.edu.bo";
}

function cbscVerificarSesionInstitucionalMedios_() {
  var emailSesion = "";
  try {
    emailSesion = Session.getActiveUser().getEmail();
  } catch (eSes) {
    emailSesion = "";
  }
  emailSesion = String(emailSesion || "").trim().toLowerCase();
  var dominioActivo = cbscObtenerDominioMedios_();
  var esDominioInstitucional = emailSesion && (
    emailSesion.slice(-(dominioActivo.length + 1)) === "@" + dominioActivo
  );
  if (!esDominioInstitucional) {
    return {
      ok: false,
      email: "",
      error: "Acceso denegado: requiere sesión institucional autenticada (@" + dominioActivo + ")."
    };
  }
  return { ok: true, email: emailSesion };
}

function cbscEscaparHtmlAtributo_(val) {
  return String(val || "")
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Punto de entrada HTTP GET para la aplicación web y API REST pública del CDN.
 * 
 * @param {Object} e Parámetros de la solicitud HTTP.
 * @return {HtmlOutput|TextOutput} Página web HTML o respuesta JSON del asset.
 */
function doGet(e) {
  var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : "";

  // Endpoint 1: Obtener catálogo completo de activos multimedia en JSON
  if (action === "getCatalog" || action === "getCatalogo") {
    var cat = obtenerCatalogoMedios(e.parameter.categoria);
    return ContentService.createTextOutput(JSON.stringify(cat, null, 2))
      .setMimeType(ContentService.MimeType.JSON);
  }

  // Endpoint 2: Obtener URL o redirección directa a un activo específico por clave
  if (action === "getAsset" || action === "getMedia") {
    var key = (e.parameter.key || e.parameter.id || "").trim().toUpperCase();
    var resAsset = buscarActivoPorClave(key);
    if (!resAsset) {
      return ContentService.createTextOutput(JSON.stringify({
        exito: false,
        error: "Activo multimedia no encontrado: " + key
      })).setMimeType(ContentService.MimeType.JSON);
    }

    // Si se solicita redirección directa (para usar en tags <img src="...">)
    if (e.parameter.redirect === "true" || e.parameter.raw === "true") {
      var targetUrl = String(resAsset.cdnUrl || resAsset.directUrl || "").trim();
      if (targetUrl.indexOf("https://") !== 0) {
        return ContentService.createTextOutput(JSON.stringify({
          exito: false,
          error: "URL de destino no permitida para redirección."
        })).setMimeType(ContentService.MimeType.JSON);
      }
      var safeTargetUrl = cbscEscaparHtmlAtributo_(targetUrl);
      return HtmlService.createHtmlOutput(
        '<!DOCTYPE html><html><head><meta http-equiv="refresh" content="0;url=' + safeTargetUrl + '"></head><body>Redirigiendo al activo CBSC...</body></html>'
      );
    }

    return ContentService.createTextOutput(JSON.stringify({
      exito: true,
      activo: resAsset,
      cdnUrl: resAsset.cdnUrl,
      directUrl: resAsset.directUrl,
      thumbnailUrl: resAsset.thumbnailUrl
    }, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  // Endpoint 3: Obtener el Logo Principal activo del Colegio
  if (action === "getMainLogo" || action === "getLogo") {
    var logoPrincipal = obtenerActivoPrincipal("LOGOS");
    return ContentService.createTextOutput(JSON.stringify({
      exito: true,
      activo: logoPrincipal,
      cdnUrl: logoPrincipal ? logoPrincipal.cdnUrl : "",
      directUrl: logoPrincipal ? logoPrincipal.directUrl : ""
    })).setMimeType(ContentService.MimeType.JSON);
  }

  // Endpoint 4: Obtener el Icono oficial de una app específica de la Caja de Herramientas
  if (action === "getAppIcon") {
    var appId = (e.parameter.appId || "").trim();
    var iconoApp = buscarIconoPorAppId(appId);
    return ContentService.createTextOutput(JSON.stringify({
      exito: !!iconoApp,
      appId: appId,
      activo: iconoApp,
      cdnUrl: iconoApp ? iconoApp.cdnUrl : ""
    })).setMimeType(ContentService.MimeType.JSON);
  }

  // Endpoint 5: Diagnóstico y Salud del Banco de Medios
  if (action === "health") {
    return ContentService.createTextOutput(JSON.stringify({
      status: "UP",
      modulo: "CBSC_BANCO_DE_MEDIOS_Y_CDN",
      sede: CBSC_MEDIOS_CONFIG.NOMBRE_SEDE,
      zonaHoraria: CBSC_MEDIOS_CONFIG.ZONA_HORARIA,
      timestamp: Utilities.formatDate(new Date(), CBSC_MEDIOS_CONFIG.ZONA_HORARIA, "yyyy-MM-dd HH:mm:ss")
    })).setMimeType(ContentService.MimeType.JSON);
  }

  // Control de Acceso Institucional para la Interfaz Gráfica (solo sesión verificada)
  var authMedios = cbscVerificarSesionInstitucionalMedios_();
  if (!authMedios.ok) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        "Banco de Medios & CDN Institucional",
        "Para administrar y explorar los activos multimedia del colegio, debes conectar tu cuenta institucional @" + cbscObtenerDominioMedios_() + ".",
        ""
      );
    }
    return HtmlService.createHtmlOutput("Acceso denegado: requiere sesión institucional autenticada.");
  }

  // Renderizar la interfaz gráfica de usuario
  var template = HtmlService.createTemplateFromFile("CBSC_Medios_Index");
  return template.evaluate()
    .setTitle("CBSC — Banco de Medios & CDN Institucional (Santa Cruz)")
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Función auxiliar para incluir archivos HTML parciales en la plantilla.
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Obtiene o crea la estructura de carpetas maestras en Google Drive.
 * 
 * @return {Object} Mapa de carpetas creadas o encontradas.
 */
function obtenerOCrearEstructuraCarpetasDrive() {
  try {
    var props = PropertiesService.getScriptProperties();
    var rootFolderId = props.getProperty(CBSC_MEDIOS_CONFIG.PROP_KEY_FOLDER_ID);
    var rootFolder = null;

    if (rootFolderId) {
      try {
        rootFolder = DriveApp.getFolderById(rootFolderId);
      } catch (err) {
        rootFolder = null;
      }
    }

    if (!rootFolder) {
      // Buscar por nombre en la raíz de Drive
      var existingFolders = DriveApp.getFoldersByName(CBSC_MEDIOS_CONFIG.CARPETA_RAIZ);
      if (existingFolders.hasNext()) {
        rootFolder = existingFolders.next();
      } else {
        rootFolder = DriveApp.createFolder(CBSC_MEDIOS_CONFIG.CARPETA_RAIZ);
        rootFolder.setDescription("Banco de Medios & CDN Institucional del Colegio Británico Santa Cruz (Ciclo 2026). Sede Santa Cruz de la Sierra, Bolivia.");
      }

      // Asegurar permisos de lectura para que las imágenes sean públicas en las webapps
      try {
        rootFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      } catch(eShare) {
        console.warn("Aviso al configurar compartir en carpeta raíz:", eShare);
      }

      props.setProperty(CBSC_MEDIOS_CONFIG.PROP_KEY_FOLDER_ID, rootFolder.getId());
    }

    // Verificar / Crear las 5 subcarpetas temáticas
    var subcarpetas = {};
    for (var key in CBSC_MEDIOS_CONFIG.SUBCARPETAS) {
      var subName = CBSC_MEDIOS_CONFIG.SUBCARPETAS[key];
      var subIter = rootFolder.getFoldersByName(subName);
      var subFolder = null;
      if (subIter.hasNext()) {
        subFolder = subIter.next();
      } else {
        subFolder = rootFolder.createFolder(subName);
        try {
          subFolder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        } catch(e) {}
      }
      subcarpetas[key] = {
        id: subFolder.getId(),
        nombre: subName,
        url: subFolder.getUrl()
      };
    }

    return {
      exito: true,
      rootFolderId: rootFolder.getId(),
      rootFolderUrl: rootFolder.getUrl(),
      subcarpetas: subcarpetas
    };
  } catch (e) {
    console.error("Error en obtenerOCrearEstructuraCarpetasDrive:", e);
    return { exito: false, error: e.message };
  }
}

/**
 * Consulta el estado consolidado del Banco de Medios: catálogo, métricas y enlaces.
 * 
 * @return {Object} Estado reactivo completo para el frontend.
 */
function obtenerEstadoBancoMedios() {
  try {
    var auth = cbscVerificarSesionInstitucionalMedios_();
    if (!auth.ok) {
      return { exito: false, error: auth.error };
    }
    var emailActivo = auth.email;

    var driveInfo = obtenerOCrearEstructuraCarpetasDrive();
    var catalogo = cargarCatalogoGuardado();

    // Si el catálogo está vacío, inicializar con los activos institucionales por defecto
    if (!catalogo || catalogo.length === 0) {
      catalogo = inicializarActivosPredeterminados();
      guardarCatalogoEnProperties(catalogo);
    }

    var metricas = calcularMetricasBanco(catalogo);

    return {
      exito: true,
      emailActivo: emailActivo,
      sede: CBSC_MEDIOS_CONFIG.NOMBRE_SEDE,
      zonaHoraria: CBSC_MEDIOS_CONFIG.ZONA_HORARIA,
      categorias: CBSC_MEDIOS_CONFIG.CATEGORIAS,
      driveInfo: driveInfo,
      metricas: metricas,
      activos: catalogo,
      scriptUrl: ScriptApp.getService().getUrl() || ""
    };
  } catch (e) {
    console.error("Error en obtenerEstadoBancoMedios:", e);
    return { exito: false, error: e.message };
  }
}

/**
 * Carga el catálogo guardado en ScriptProperties con caché L1.
 */
function cargarCatalogoGuardado() {
  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get("CBSC_MEDIA_CATALOG_CACHE");
    if (cached) {
      return JSON.parse(cached);
    }

    var props = PropertiesService.getScriptProperties();
    var raw = props.getProperty(CBSC_MEDIOS_CONFIG.PROP_KEY_CATALOGO);
    if (!raw) return [];

    var arr = JSON.parse(raw);
    cache.put("CBSC_MEDIA_CATALOG_CACHE", raw, 600); // 10 min caché
    return arr;
  } catch (e) {
    console.warn("Aviso al cargar catálogo:", e);
    return [];
  }
}

/**
 * Guarda el catálogo actualizado en ScriptProperties y actualiza la caché.
 */
function guardarCatalogoEnProperties(catalogo) {
  try {
    var raw = JSON.stringify(catalogo || []);
    var props = PropertiesService.getScriptProperties();
    props.setProperty(CBSC_MEDIOS_CONFIG.PROP_KEY_CATALOGO, raw);

    var cache = CacheService.getScriptCache();
    cache.put("CBSC_MEDIA_CATALOG_CACHE", raw, 600);
    return true;
  } catch (e) {
    console.error("Error al guardar catálogo:", e);
    return false;
  }
}

/**
 * Calcula las métricas e indicadores de salud del catálogo multimedia.
 */
function calcularMetricasBanco(catalogo) {
  var metricas = {
    total: catalogo.length,
    logos: 0,
    apps: 0,
    perfiles: 0,
    sellos: 0,
    banners: 0,
    tamanoTotalBytes: 0,
    conDriveFile: 0,
    principalesAsignados: 0
  };

  catalogo.forEach(function(item) {
    var cat = (item.categoria || "").toUpperCase();
    if (cat === "LOGOS") metricas.logos++;
    else if (cat === "APPS") metricas.apps++;
    else if (cat === "PERFILES") metricas.perfiles++;
    else if (cat === "SELLOS") metricas.sellos++;
    else if (cat === "BANNERS") metricas.banners++;

    if (item.tamanoBytes) metricas.tamanoTotalBytes += item.tamanoBytes;
    if (item.fileId) metricas.conDriveFile++;
    if (item.esPrincipal) metricas.principalesAsignados++;
  });

  metricas.tamanoTotalFormateado = formatearBytes(metricas.tamanoTotalBytes);
  return metricas;
}

/**
 * Formatea bytes en KB o MB legibles.
 */
function formatearBytes(bytes) {
  if (!bytes || bytes === 0) return "0 KB";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(2) + " MB";
}

/**
 * Sube un archivo multimedia a Google Drive y lo registra en el catálogo institucional.
 * 
 * @param {Object} payload Datos del archivo en base64 y metadatos.
 * @return {Object} Resultado con el activo registrado y sus enlaces CDN.
 */
function subirActivoMultimedia(payload) {
  try {
    var auth = cbscVerificarSesionInstitucionalMedios_();
    if (!auth.ok) {
      return { exito: false, error: auth.error };
    }
    if (!payload || !payload.base64Data || !payload.nombre) {
      return { exito: false, error: "Datos del archivo o nombre de activo no especificados." };
    }

    var categoria = (payload.categoria || "LOGOS").toUpperCase();
    var key = (payload.key || generarSlug(payload.nombre)).trim().toUpperCase();
    var mimeType = payload.mimeType || "image/png";
    var filename = payload.filename || (key.toLowerCase() + ".png");

    // Limpiar prefijo 'data:image/...;base64,' si está presente
    var base64Pure = payload.base64Data;
    var commaIdx = base64Pure.indexOf(",");
    if (commaIdx !== -1) {
      base64Pure = base64Pure.substring(commaIdx + 1);
    }

    var bytes = Utilities.base64Decode(base64Pure);
    var blob = Utilities.newBlob(bytes, mimeType, filename);
    var tamanoBytes = bytes.length;

    // Obtener la subcarpeta correspondiente
    var driveInfo = obtenerOCrearEstructuraCarpetasDrive();
    var targetFolder = null;

    if (driveInfo.exito && driveInfo.subcarpetas[categoria]) {
      var subId = driveInfo.subcarpetas[categoria].id;
      targetFolder = DriveApp.getFolderById(subId);
    } else if (driveInfo.exito && driveInfo.rootFolderId) {
      targetFolder = DriveApp.getFolderById(driveInfo.rootFolderId);
    } else {
      targetFolder = DriveApp.getRootFolder();
    }

    // Crear el archivo en Drive
    var file = targetFolder.createFile(blob);
    file.setDescription("Activo multimedia oficial CBSC: " + payload.nombre + " (" + key + ")");

    // Asegurar permisos públicos para carga en webapps
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eShare) {
      console.warn("Aviso al asignar permisos a archivo:", eShare);
    }

    var fileId = file.getId();
    var cdnUrl = "https://lh3.googleusercontent.com/d/" + fileId + "=s1200";
    var thumbnailUrl = "https://drive.google.com/thumbnail?id=" + fileId + "&sz=w400";
    var directUrl = "https://drive.google.com/uc?export=view&id=" + fileId;
    var driveUrl = "https://drive.google.com/file/d/" + fileId + "/view";

    var ahora = Utilities.formatDate(new Date(), CBSC_MEDIOS_CONFIG.ZONA_HORARIA, "dd/MM/yyyy HH:mm");
    var emailUser = "";
    try { emailUser = Session.getActiveUser().getEmail(); } catch(e) {}

    var nuevoActivo = {
      id: key,
      key: key,
      nombre: payload.nombre,
      categoria: categoria,
      categoriaNombre: (CBSC_MEDIOS_CONFIG.CATEGORIAS.find(function(c) { return c.id === categoria; }) || {}).nombre || categoria,
      fileId: fileId,
      filename: filename,
      mimeType: mimeType,
      tamanoBytes: tamanoBytes,
      tamanoFormateado: formatearBytes(tamanoBytes),
      dimensiones: payload.dimensiones || "Original",
      usoRecomendado: payload.usoRecomendado || "Uso institucional general",
      esPrincipal: !!payload.esPrincipal,
      appAsignada: payload.appAsignada || "",
      cdnUrl: cdnUrl,
      thumbnailUrl: thumbnailUrl,
      directUrl: directUrl,
      driveUrl: driveUrl,
      fechaCreacion: ahora,
      creadoPor: emailUser || "Super Admin"
    };

    // Actualizar catálogo en Properties
    var catalogo = cargarCatalogoGuardado();

    // Si es marcado como principal en su categoría, desmarcar otros anteriores
    if (nuevoActivo.esPrincipal) {
      catalogo.forEach(function(item) {
        if (item.categoria === categoria) item.esPrincipal = false;
      });
    }

    // Si ya existía un activo con esa clave, reemplazarlo
    var idxExistente = catalogo.findIndex(function(item) { return item.key === key; });
    if (idxExistente !== -1) {
      catalogo[idxExistente] = nuevoActivo;
    } else {
      catalogo.unshift(nuevoActivo);
    }

    guardarCatalogoEnProperties(catalogo);

    return {
      exito: true,
      mensaje: "Activo '" + payload.nombre + "' subido a Google Drive y registrado exitosamente.",
      activo: nuevoActivo,
      catalogo: catalogo,
      metricas: calcularMetricasBanco(catalogo)
    };
  } catch (e) {
    console.error("Error en subirActivoMultimedia:", e);
    return { exito: false, error: e.message };
  }
}

/**
 * Actualiza los metadatos de un activo multimedia existente.
 * 
 * @param {string} key Clave identificadora del activo.
 * @param {Object} campos Campos a actualizar.
 */
function actualizarMetadatosActivo(key, campos) {
  try {
    var auth = cbscVerificarSesionInstitucionalMedios_();
    if (!auth.ok) {
      return { exito: false, error: auth.error };
    }
    if (!key || !campos) return { exito: false, error: "Parámetros incompletos." };
    var catalogo = cargarCatalogoGuardado();
    var idx = catalogo.findIndex(function(item) { return item.key.toUpperCase() === key.toUpperCase(); });
    if (idx === -1) return { exito: false, error: "Activo no encontrado: " + key };

    var item = catalogo[idx];
    if (campos.nombre) item.nombre = campos.nombre;
    if (campos.categoria) item.categoria = campos.categoria.toUpperCase();
    if (campos.usoRecomendado) item.usoRecomendado = campos.usoRecomendado;
    if (campos.appAsignada !== undefined) item.appAsignada = campos.appAsignada;

    if (campos.esPrincipal !== undefined) {
      item.esPrincipal = !!campos.esPrincipal;
      if (item.esPrincipal) {
        catalogo.forEach(function(other) {
          if (other.key !== item.key && other.categoria === item.categoria) {
            other.esPrincipal = false;
          }
        });
      }
    }

    item.fechaActualizacion = Utilities.formatDate(new Date(), CBSC_MEDIOS_CONFIG.ZONA_HORARIA, "dd/MM/yyyy HH:mm");

    guardarCatalogoEnProperties(catalogo);

    return {
      exito: true,
      mensaje: "Metadatos de '" + item.nombre + "' actualizados.",
      activo: item,
      catalogo: catalogo,
      metricas: calcularMetricasBanco(catalogo)
    };
  } catch (e) {
    console.error("Error en actualizarMetadatosActivo:", e);
    return { exito: false, error: e.message };
  }
}

/**
 * Elimina un activo multimedia del catálogo y opcionalmente de Google Drive.
 * 
 * @param {string} key Clave del activo a eliminar.
 * @param {boolean} eliminarDeDrive Si es true, envía el archivo a la papelera de Drive.
 */
function eliminarActivoMultimedia(key, eliminarDeDrive) {
  try {
    var auth = cbscVerificarSesionInstitucionalMedios_();
    if (!auth.ok) {
      return { exito: false, error: auth.error };
    }
    if (!key) return { exito: false, error: "Clave de activo no especificada." };
    var catalogo = cargarCatalogoGuardado();
    var idx = catalogo.findIndex(function(item) { return item.key.toUpperCase() === key.toUpperCase(); });
    if (idx === -1) return { exito: false, error: "Activo no encontrado: " + key };

    var item = catalogo[idx];

    // Eliminar de Drive si se solicita y tiene fileId
    if (eliminarDeDrive && item.fileId) {
      try {
        var file = DriveApp.getFileById(item.fileId);
        file.setTrashed(true);
      } catch (errDrive) {
        console.warn("Aviso al enviar archivo a papelera en Drive:", errDrive);
      }
    }

    catalogo.splice(idx, 1);
    guardarCatalogoEnProperties(catalogo);

    return {
      exito: true,
      mensaje: "Activo '" + item.nombre + "' eliminado correctamente.",
      catalogo: catalogo,
      metricas: calcularMetricasBanco(catalogo)
    };
  } catch (e) {
    console.error("Error en eliminarActivoMultimedia:", e);
    return { exito: false, error: e.message };
  }
}

/**
 * Busca un activo multimedia por su clave canónica.
 * 
 * @param {string} key Clave a buscar (ej. 'LOGO_OFICIAL_PRINCIPAL').
 * @return {Object|null} Objeto del activo o null.
 */
function buscarActivoPorClave(key) {
  if (!key) return null;
  var catalogo = cargarCatalogoGuardado();
  var k = key.toUpperCase().trim();
  for (var i = 0; i < catalogo.length; i++) {
    if (catalogo[i].key.toUpperCase() === k || catalogo[i].id.toUpperCase() === k) {
      return catalogo[i];
    }
  }
  return null;
}

/**
 * Obtiene el activo marcado como principal para una categoría.
 */
function obtenerActivoPrincipal(categoria) {
  var catalogo = cargarCatalogoGuardado();
  var cat = (categoria || "LOGOS").toUpperCase();
  for (var i = 0; i < catalogo.length; i++) {
    if (catalogo[i].categoria === cat && catalogo[i].esPrincipal) {
      return catalogo[i];
    }
  }
  // Si ninguno está marcado como principal, devolver el primero de la categoría
  for (var j = 0; j < catalogo.length; j++) {
    if (catalogo[j].categoria === cat) return catalogo[j];
  }
  return null;
}

/**
 * Busca un icono de app asignado a una herramienta de la Caja de Herramientas.
 */
function buscarIconoPorAppId(appId) {
  if (!appId) return null;
  var catalogo = cargarCatalogoGuardado();
  var aid = appId.toLowerCase().trim();
  for (var i = 0; i < catalogo.length; i++) {
    if (catalogo[i].categoria === "APPS" && catalogo[i].appAsignada && catalogo[i].appAsignada.toLowerCase() === aid) {
      return catalogo[i];
    }
  }
  return null;
}

/**
 * Genera snippets de código listos para copiar en 5 lenguajes/formatos.
 */
function generarSnippetsCodigo(key) {
  var asset = buscarActivoPorClave(key);
  if (!asset) return null;

  var cdn = asset.cdnUrl || asset.directUrl;
  var alt = asset.nombre || "Colegio Británico Santa Cruz";

  return {
    urlCdn: cdn,
    directUrl: asset.directUrl,
    htmlTag: '<img src="' + cdn + '" alt="' + alt + '" loading="lazy">',
    cssRule: 'background-image: url("' + cdn + '");\nbackground-size: contain;\nbackground-repeat: no-repeat;',
    markdown: '![' + alt + '](' + cdn + ')',
    gasScript: '// Llamada canónica en Google Apps Script:\nvar urlLogo = "' + cdn + '";'
  };
}

/**
 * Genera un slug identificador seguro a partir de un texto.
 */
function generarSlug(texto) {
  if (!texto) return "ACTIVO_" + Date.now();
  return texto
    .toString()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "") // Quitar tildes
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .substring(0, 40);
}

/**
 * Inicializa el catálogo con activos canónicos predeterminados del Colegio Británico Santa Cruz.
 */
function inicializarActivosPredeterminados() {
  var auth = cbscVerificarSesionInstitucionalMedios_();
  if (!auth.ok) {
    return { exito: false, error: auth.error };
  }
  return [
    {
      id: "LOGO_OFICIAL_PRINCIPAL",
      key: "LOGO_OFICIAL_PRINCIPAL",
      nombre: "Logo Oficial CBSC (Escudo Principal)",
      categoria: "LOGOS",
      categoriaNombre: "Identidad & Logos",
      fileId: "",
      filename: "logo_oficial_cbsc.png",
      mimeType: "image/png",
      tamanoBytes: 45200,
      tamanoFormateado: "44.1 KB",
      dimensiones: "512 x 512 px",
      usoRecomendado: "Encabezado de todas las aplicaciones web y documentos oficiales.",
      esPrincipal: true,
      appAsignada: "",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_logo=s800",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_logo&sz=w400",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_logo",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    },
    {
      id: "LOGO_HORIZONTAL_BANNER",
      key: "LOGO_HORIZONTAL_BANNER",
      nombre: "Logo Horizontal CBSC con Tipografía",
      categoria: "LOGOS",
      categoriaNombre: "Identidad & Logos",
      fileId: "",
      filename: "logo_horizontal_cbsc.png",
      mimeType: "image/png",
      tamanoBytes: 68400,
      tamanoFormateado: "66.8 KB",
      dimensiones: "1200 x 300 px",
      usoRecomendado: "Banners web, encabezados de correos institucionales y diplomas.",
      esPrincipal: false,
      appAsignada: "",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_banner=s1200",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_banner&sz=w400",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_banner",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    },
    {
      id: "FAVICON_OFICIAL_CBSC",
      key: "FAVICON_OFICIAL_CBSC",
      nombre: "Favicon Institucional 32x32",
      categoria: "LOGOS",
      categoriaNombre: "Identidad & Logos",
      fileId: "",
      filename: "favicon_cbsc.ico",
      mimeType: "image/x-icon",
      tamanoBytes: 8200,
      tamanoFormateado: "8.0 KB",
      dimensiones: "32 x 32 px",
      usoRecomendado: "Icono de pestaña de navegador para todas las aplicaciones web.",
      esPrincipal: false,
      appAsignada: "",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_favicon=s128",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_favicon&sz=w128",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_favicon",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    },
    // Iconos de las Apps de la Caja de Herramientas
    {
      id: "ICONO_CONSOLA_SUPER_ADMIN",
      key: "ICONO_CONSOLA_SUPER_ADMIN",
      nombre: "Icono: Consola Super Administrador",
      categoria: "APPS",
      categoriaNombre: "Iconos de Apps",
      fileId: "",
      filename: "app_super_admin.png",
      mimeType: "image/png",
      tamanoBytes: 24500,
      tamanoFormateado: "23.9 KB",
      dimensiones: "256 x 256 px",
      usoRecomendado: "Lanzador Waffle y tarjetas del Hub.",
      esPrincipal: true,
      appAsignada: "consola_super_admin",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_app_admin=s400",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_app_admin&sz=w200",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_app_admin",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    },
    {
      id: "ICONO_PADRON_CENTRAL",
      key: "ICONO_PADRON_CENTRAL",
      nombre: "Icono: Gestor de Padrón y Novedades",
      categoria: "APPS",
      categoriaNombre: "Iconos de Apps",
      fileId: "",
      filename: "app_padron_central.png",
      mimeType: "image/png",
      tamanoBytes: 26100,
      tamanoFormateado: "25.5 KB",
      dimensiones: "256 x 256 px",
      usoRecomendado: "Lanzador Waffle y tarjetas del Hub.",
      esPrincipal: false,
      appAsignada: "padron_estudiantes",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_app_padron=s400",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_app_padron&sz=w200",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_app_padron",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    },
    {
      id: "ICONO_PASE_PASILLO",
      key: "ICONO_PASE_PASILLO",
      nombre: "Icono: Pase de Pasillo Digital",
      categoria: "APPS",
      categoriaNombre: "Iconos de Apps",
      fileId: "",
      filename: "app_pase_pasillo.png",
      mimeType: "image/png",
      tamanoBytes: 23800,
      tamanoFormateado: "23.2 KB",
      dimensiones: "256 x 256 px",
      usoRecomendado: "Lanzador Waffle y tarjetas del Hub.",
      esPrincipal: false,
      appAsignada: "pase_pasillo",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_app_pasillo=s400",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_app_pasillo&sz=w200",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_app_pasillo",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    },
    {
      id: "ICONO_ENFERMERIA_CBSC",
      key: "ICONO_ENFERMERIA_CBSC",
      nombre: "Icono: Sistema de Enfermería CBSC Care",
      categoria: "APPS",
      categoriaNombre: "Iconos de Apps",
      fileId: "",
      filename: "app_enfermeria.png",
      mimeType: "image/png",
      tamanoBytes: 25400,
      tamanoFormateado: "24.8 KB",
      dimensiones: "256 x 256 px",
      usoRecomendado: "Lanzador Waffle y tarjetas del Hub.",
      esPrincipal: false,
      appAsignada: "enfermeria_salud",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_app_enf=s400",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_app_enf&sz=w200",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_app_enf",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    },
    {
      id: "ICONO_PORTERIA_SEGURIDAD",
      key: "ICONO_PORTERIA_SEGURIDAD",
      nombre: "Icono: Portería y Control de Ingreso",
      categoria: "APPS",
      categoriaNombre: "Iconos de Apps",
      fileId: "",
      filename: "app_porteria.png",
      mimeType: "image/png",
      tamanoBytes: 27100,
      tamanoFormateado: "26.5 KB",
      dimensiones: "256 x 256 px",
      usoRecomendado: "Lanzador Waffle y tarjetas del Hub.",
      esPrincipal: false,
      appAsignada: "porteria_visitas",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_app_port=s400",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_app_port&sz=w200",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_app_port",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    },
    // Sellos y Firmas Oficiales
    {
      id: "SELLO_OFICIAL_DIRECCION",
      key: "SELLO_OFICIAL_DIRECCION",
      nombre: "Sello Oficial Dirección General CBSC",
      categoria: "SELLOS",
      categoriaNombre: "Sellos & Firmas",
      fileId: "",
      filename: "sello_direccion_cbsc.png",
      mimeType: "image/png",
      tamanoBytes: 38200,
      tamanoFormateado: "37.3 KB",
      dimensiones: "350 x 350 px",
      usoRecomendado: "Certificados de estudios, boletines oficiales y trámites legales.",
      esPrincipal: true,
      appAsignada: "",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_sello=s400",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_sello&sz=w200",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_sello",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    },
    {
      id: "BANNER_ENCABEZADO_CIRCULARES",
      key: "BANNER_ENCABEZADO_CIRCULARES",
      nombre: "Membrete Encabezado Oficial CBSC 2026",
      categoria: "BANNERS",
      categoriaNombre: "Banners & Fondos",
      fileId: "",
      filename: "membrete_oficial_2026.png",
      mimeType: "image/png",
      tamanoBytes: 74200,
      tamanoFormateado: "72.5 KB",
      dimensiones: "1600 x 250 px",
      usoRecomendado: "Plantillas de Google Docs, reportes de notas y circulares.",
      esPrincipal: true,
      appAsignada: "",
      cdnUrl: "https://lh3.googleusercontent.com/d/1e5r_example_membrete=s1600",
      thumbnailUrl: "https://drive.google.com/thumbnail?id=1e5r_example_membrete&sz=w400",
      directUrl: "https://drive.google.com/uc?export=view&id=1e5r_example_membrete",
      driveUrl: "",
      fechaCreacion: "24/09/2026 08:00",
      creadoPor: "Sistema CBSC"
    }
  ];
}
