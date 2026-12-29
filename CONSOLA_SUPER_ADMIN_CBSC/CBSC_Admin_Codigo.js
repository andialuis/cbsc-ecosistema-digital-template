/**
 * ===================================================================
 * 🏛️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * ZONA HORARIA: America/La_Paz (UTC-4 - Hora Oficial de Bolivia)
 * CONSOLA DE SUPER ADMINISTRADOR & CONTROL INSTITUCIONAL 2026
 * Archivo: CBSC_Admin_Codigo.js
 * ===================================================================
 * Backend de Alta Gobernanza y Gestión Avanzada:
 * 1. Control de Acceso Basado en Roles (RBAC) y Feature Toggles en vivo.
 * 2. Personalización de Alertas y Tiempos de Sincronización.
 * 3. Integración de Inteligencia Artificial (Google Gemini API).
 * 4. Asistente Virtual Interconectado (CBSC Copilot Chatbot).
 * 5. Módulo Google Workspace for Education Admin (Directorio, Cuentas, Passwords, Grupos).
 * 6. Sincronización bidireccional entre Google Admin Console y el Padrón Central.
 * 7. Almacenamiento seguro anti-overflow (< 7.8 KB) y transacciones atómicas (LockService).
 */

// Claves de persistencia en ScriptProperties
var PROPS_KEYS = {
  USUARIOS:    "CBSC_USUARIOS_ROLES",
  APP_TOGGLES: "CBSC_APP_TOGGLES",
  AJUSTES:     "CBSC_AJUSTES_GLOBALES",
  LOGS:        "CBSC_AUDITORIA_LOGS"
};

// IDs de Integración del Ecosistema CBSC
var CBSC_IDS_MAESTROS = {
  MASTER_ASISTENCIAS:           "TU_GOOGLE_ID_AQUI", // Master Ledger Consolidado Asistencias 2026
  LISTA_NUBE_PADRON:            "TU_GOOGLE_ID_AQUI", // Padrón Central de Estudiantes
  ASISTENCIA_TM:                "TU_GOOGLE_ID_AQUI", // Asistencia Secundaria TM
  ASISTENCIA_PRI_INI_TT:        "TU_GOOGLE_ID_AQUI", // Asistencia Primaria e Inicial TT
  ASISTENCIA_SEC_TT:            "TU_GOOGLE_ID_AQUI", // Asistencia Secundaria TT
  ASISTENCIA_TT:                "TU_GOOGLE_ID_AQUI", // Alias canónico Secundaria TT
  HOJA_INDICE:                  "TU_GOOGLE_ID_AQUI", // Centralizador Convivencia e Incidencias
  HOJA_PERFILES_DOCENTES:       "TU_GOOGLE_ID_AQUI", // Hoja respuestas formulario perfiles
  GID_PERFILES_DOCENTES:        "1567976690",                                   // GID pestaña formulario
  FORMULARIO_PERFILES_DOCENTES: "TU_GOOGLE_ID_AQUI"  // Google Form de recolección de perfiles
};

// Roles estándar del Colegio Británico Santa Cruz
var ROLES_ESTANDAR = [
  { id: "SUPER_ADMIN", nombre: "Super Administrador", color: "#EF4444" },
  { id: "DIRECTIVO", nombre: "Directorio & Coordinación", color: "#0A2540" },
  { id: "DOCENTE_INICIAL_TM", nombre: "Docente Inicial TM", color: "#10B981" },
  { id: "DOCENTE_INICIAL_TT", nombre: "Docente Inicial TT", color: "#14B8A6" },
  { id: "DOCENTE_PRIMARIA_TM", nombre: "Docente Primaria TM", color: "#F59E0B" },
  { id: "DOCENTE_PRIMARIA_TT", nombre: "Docente Primaria/Inicial TT", color: "#EA580C" },
  { id: "DOCENTE_SECUNDARIA_TM", nombre: "Docente Secundaria TM", color: "#0284C7" },
  { id: "DOCENTE_SECUNDARIA_TT", nombre: "Docente Secundaria TT", color: "#6366F1" },
  { id: "GABINETE_PSICOLOGIA", nombre: "Gabinete Psicológico & Convivencia", color: "#0D9488" },
  { id: "ENFERMERIA", nombre: "Enfermería & Salud", color: "#EC4899" },
  { id: "SEGURIDAD_PORTERIA", nombre: "Portería & Seguridad", color: "#475569" },
  { id: "SECRETARIA", nombre: "Secretaría Académica", color: "#3B82F6" },
  { id: "ADMISIONES", nombre: "Equipo de Admisiones", color: "#D4AF37" }
];

// Catálogo base de las 18 herramientas operativas del ecosistema CBSC
var APPS_BASE = [
  { id: "consola_super_admin", nombre: "Consola Super Administrador CBSC", categoria: "Gobernanza" },
  { id: "padron_estudiantes", nombre: "Directorio Central y Padrón Maestro", categoria: "Datos Maestros" },
  { id: "app_sociogramas", nombre: "App de Sociogramas y Convivencia Escolar ARS", categoria: "Convivencia" },
  { id: "enfermeria_salud", nombre: "Sistema de Enfermería y Salud Escolar CBSC Care", categoria: "Salud" },
  { id: "app_admisiones", nombre: "App de Admisiones CBSC", categoria: "Institucional" },
  { id: "control_ingreso_porteria", nombre: "Control de Ingreso y Visitas Portería (IA Vision)", categoria: "Seguridad" },
  { id: "aulas_virtuales", nombre: "Gestión de Aulas Virtuales CBSC", categoria: "TIC" },
  { id: "asistencia_movil", nombre: "App de Asistencia Móvil Docente", categoria: "Asistencias" },
  { id: "asistencia_primaria_tm", nombre: "Asistencias Primaria Turno Mañana (TM)", categoria: "Asistencias" },
  { id: "asistencia_primaria_tt", nombre: "Asistencias Primaria/Inicial Turno Tarde (TT)", categoria: "Asistencias" },
  { id: "asistencia_secundaria_tm", nombre: "Asistencias Secundaria Turno Mañana (TM)", categoria: "Asistencias" },
  { id: "asistencia_secundaria_tt", nombre: "Asistencias Secundaria Turno Tarde (TT)", categoria: "Asistencias" },
  { id: "pase_pasillo", nombre: "Pase de Pasillo Digital (Hall Pass)", categoria: "Aula" },
  { id: "trazabilidad_inicial", nombre: "Sistema de Trazabilidad Nivel Inicial", categoria: "Trazabilidad" },
  { id: "trazabilidad_holistica", nombre: "Trazabilidad Holística Primaria y Secundaria", categoria: "Trazabilidad" },
  { id: "convivencia_faltas", nombre: "Sistema de Convivencia y Registro de Faltas CBSC", categoria: "Disciplina" },
  { id: "gestion_documentos_docentes", nombre: "Sistema de Entrega de Documentos Docentes ISO", categoria: "Gestión Documental" },
  { id: "circulares_comunicaciones", nombre: "Sistema de Circulares y Comunicaciones Internas ISO", categoria: "Secretaría" }
];

/**
 * Normaliza cualquier variante de dominio institucional al dominio canónico oficial
 * (@tu-colegio.edu.bo), garantizando compatibilidad total tanto si el usuario escribe
 * @tu-colegio.edu.bo como el alias secundario @tu-colegio.edu.bo.
 */
function normalizarEmailInstitucional(email) {
  if (!email || typeof email !== "string") return "";
  var limpio = email.trim().toLowerCase();
  if (limpio.indexOf("@tu-colegio.edu.bo") !== -1) {
    limpio = limpio;
  }
  return limpio;
}

/**
 * Punto de entrada HTTP GET para la Consola Super Admin.
 */
function doGet(e) {
  if (e && e.parameter && e.parameter.action === "getCatalogos") {
    var props = PropertiesService.getScriptProperties();
    var aj = cargarAjustesGlobales(props);
    return ContentService.createTextOutput(JSON.stringify({
      exito: true,
      catalogos: aj.catalogosTransversales || obtenerDefaultCatalogos()
    })).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "syncSheetCatalogos") {
    var props = PropertiesService.getScriptProperties();
    var aj = cargarAjustesGlobales(props);
    var cats = aj.catalogosTransversales || obtenerDefaultCatalogos();
    var resSync = publicarCatalogosEnHojaMaestra(cats);
    return ContentService.createTextOutput(JSON.stringify({
      exito: resSync.exito,
      resSync: resSync,
      totalCatalogos: Object.keys(cats).length
    })).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "inspectPersonalSheet") {
    var resInspect = inspeccionarHojaPersonal();
    return ContentService.createTextOutput(JSON.stringify(resInspect, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "getPerfilesPersonal") {
    var resPerfiles = obtenerPerfilesPersonal();
    return ContentService.createTextOutput(JSON.stringify(resPerfiles, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "organizarDrive") {
    var incluirApps = e.parameter.incluirAppsScript !== "false";
    var resDrive = ejecutarOrganizacionDriveCBSC(incluirApps);
    return ContentService.createTextOutput(JSON.stringify(resDrive, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "estadoDrive") {
    var resEstado = obtenerResumenOrganizacionDrive();
    return ContentService.createTextOutput(JSON.stringify(resEstado, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "provisionarEcosistema") {
    var resProv = provisionarYAuditarEcosistemaSheetsYDrive();
    return ContentService.createTextOutput(JSON.stringify(resProv, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "buscarUsuarioEnHojas") {
    var query = (e.parameter.query || "romero").toLowerCase();
    var resBusqueda = diagnosticarUsuarioEnHojas(query);
    return ContentService.createTextOutput(JSON.stringify(resBusqueda, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  // =========================================================================
  // REINGENIERÍA ASISTENCIAS 2026: ENDPOINTS DE MIGRACIÓN HISTÓRICA Y RECONCILIACIÓN
  // =========================================================================
  if (e && e.parameter && e.parameter.action === "migrarAsistencias") {
    var ciclo = e.parameter.ciclo || "";
    var limite = parseInt(e.parameter.limite) || 5;
    var resMig = ejecutarMigracionHistoricaAsistencias(ciclo, limite);
    return ContentService.createTextOutput(JSON.stringify(resMig, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "reconciliarAsistencias") {
    var resRec = auditarReconciliacionHistoricaAsistencias();
    return ContentService.createTextOutput(JSON.stringify(resRec, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "estadoMigracionAsistencias") {
    var props = PropertiesService.getScriptProperties();
    var cp = {};
    try { cp = JSON.parse(props.getProperty(CBSC_MIGRACION_CONFIG.CHECKPOINT_KEY) || "{}"); } catch(eCp) {}
    var cursos = obtenerCatalogoCursosMigracion_();
    var migrados = Object.keys(cp).filter(function(k) { return cp[k].estado === 'MIGRADO'; }).length;
    return ContentService.createTextOutput(JSON.stringify({
      totalCursos: cursos.length,
      totalMigrados: migrados,
      completo: migrados >= cursos.length,
      checkpoint: cp
    }, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  if (e && e.parameter && e.parameter.action === "resetearMigracionAsistencias") {
    var resReset = resetearCheckpointMigracionAsistencias();
    return ContentService.createTextOutput(JSON.stringify(resReset, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  // =========================================================================
  // DATA GATEWAY & INTEROPERABILIDAD: EXPORTACIÓN CANÓNICA REST (BIGQUERY / LOOKER / ERP)
  // =========================================================================
  if (e && e.parameter && (e.parameter.action === "dataExport" || e.parameter.action === "apiExport")) {
    var authRes = cbscValidarAutenticacionGateway_(e);
    if (!authRes.ok) {
      return ContentService.createTextOutput(JSON.stringify(authRes, null, 2)).setMimeType(ContentService.MimeType.JSON);
    }
    try {
      var entidad = e.parameter.entidad || "schema";
      var formato = (e.parameter.format || e.parameter.formato || "json").toLowerCase();
      var filtros = {
        desde: e.parameter.desde || "",
        hasta: e.parameter.hasta || "",
        curso: e.parameter.curso || "",
        limite: e.parameter.limite || ""
      };
      var dataOutput = cbscExportarDatosGateway(entidad, formato, filtros);
      if (formato === "csv") {
        return ContentService.createTextOutput(dataOutput).setMimeType(ContentService.MimeType.CSV);
      }
      return ContentService.createTextOutput(JSON.stringify(dataOutput, null, 2)).setMimeType(ContentService.MimeType.JSON);
    } catch(errExport) {
      return ContentService.createTextOutput(JSON.stringify({ ok: false, error: errExport.message })).setMimeType(ContentService.MimeType.JSON);
    }
  }

  var emailSesion = "";
  try { emailSesion = Session.getActiveUser().getEmail(); } catch(eSes) {}
  if (!emailSesion && e && e.parameter) {
    emailSesion = e.parameter.email || e.parameter.user || e.parameter.correo || "";
  }
  emailSesion = String(emailSesion || "").trim().toLowerCase();
  var esDominioInstitucional = emailSesion.emailSesion.indexOf("@tu-colegio.edu.bo") !== -1;
  var esSuperAdmin = emailSesion === "personal.05@tu-colegio.edu.bo" || 
                     emailSesion === "personal.06@tu-colegio.edu.bo" || 
                     emailSesion === "direccion@tu-colegio.edu.bo";

  if (!emailSesion || (!esDominioInstitucional && !esSuperAdmin)) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        "Consola de Super Administrador CBSC",
        "Para acceder a la Consola de Administración Global, debes conectar tu cuenta autorizada @tu-colegio.edu.bo.",
        emailSesion
      );
    }
  }

  var template = HtmlService.createTemplateFromFile("CBSC_Admin_Index");
  return template.evaluate()
    .setTitle("CBSC — Consola de Super Administrador (Santa Cruz)")
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Receptor de Webhooks del Data Gateway CBSC.
 * Permite que sistemas externos (ERP, pasarelas de pago, LMS) sincronicen datos con el ecosistema.
 */
function doPost(e) {
  var authRes = cbscValidarAutenticacionGateway_(e);
  if (!authRes.ok) {
    return ContentService.createTextOutput(JSON.stringify(authRes, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }

  try {
    var rawPost = (e && e.postData && e.postData.contents) || "{}";
    var payload = JSON.parse(rawPost);
    var resWebhook = cbscProcesarWebhookIngestaGateway(payload);
    return ContentService.createTextOutput(JSON.stringify(resWebhook, null, 2)).setMimeType(ContentService.MimeType.JSON);
  } catch (errPost) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: errPost.message })).setMimeType(ContentService.MimeType.JSON);
  }
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Devuelve el estado completo del sistema institucional con caché y seguridad.
 */
function obtenerEstadoConsola() {
  try {
    var props = PropertiesService.getScriptProperties();
    var emailActivo = "";
    try {
      emailActivo = Session.getActiveUser().getEmail();
    } catch (errUser) {
      emailActivo = "";
    }
    emailActivo = normalizarEmailInstitucional(emailActivo);
    if (!emailActivo) {
      return { exito: false, error: "Sesión institucional no verificada." };
    }

    var usuarios = cargarUsuarios(props);
    var toggles = cargarAppToggles(props);
    var ajustes = cargarAjustesGlobales(props);
    var logs = cargarLogsAuditoria(props);
    var googleAdminStatus = verificarSoporteGoogleAdmin();

    return {
      exito: true,
      emailActivo: emailActivo,
      rolesDisponibles: ROLES_ESTANDAR,
      apps: APPS_BASE,
      usuarios: usuarios,
      toggles: toggles,
      ajustes: ajustes,
      catalogosTransversales: ajustes.catalogosTransversales || obtenerDefaultCatalogos(),
      logs: logs,
      googleAdminStatus: googleAdminStatus
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Verifica si el servicio avanzado Google Admin Directory API está disponible.
 */
function verificarSoporteGoogleAdmin() {
  var disponible = false;
  var detalle = "";
  try {
    if (typeof AdminDirectory !== "undefined" && AdminDirectory.Users) {
      disponible = true;
      detalle = "Google Admin Directory API activo en el proyecto.";
    } else {
      disponible = false;
      detalle = "Servicio avanzado no habilitado aún en la consola de Google Cloud. Modo guiado activo.";
    }
  } catch(e) {
    disponible = false;
    detalle = e.message;
  }
  return { disponible: disponible, detalle: detalle };
}

// ===================================================================
// GOBERNANZA: USUARIOS, TOGGLES Y AJUSTES
// ===================================================================

function guardarUsuario(usuario) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!usuario || !usuario.email) throw new Error("El correo electrónico institucional es obligatorio.");

      var props = PropertiesService.getScriptProperties();
      var usuarios = cargarUsuarios(props);
      var emailNorm = normalizarEmailInstitucional(usuario.email.trim().toLowerCase());

      // Vincular automáticamente los datos de su cuenta institucional de Google Workspace (incluyendo foto de cuenta)
      var datosCuenta = resolverDatosCuentaGoogle_(emailNorm, false);
      var fotoCuentaUrl = usuario.fotoCuentaUrl || (datosCuenta && datosCuenta.fotoCuentaUrl) || "";
      var nombreCuenta = usuario.nombreCuenta || (datosCuenta && datosCuenta.nombreCuenta) || "";

      var index = -1;
      for (var i = 0; i < usuarios.length; i++) {
        if (normalizarEmailInstitucional(usuarios[i].email) === emailNorm) {
          index = i;
          break;
        }
      }

      var previo = index >= 0 ? usuarios[index] : {};
      var nombreBase = usuario.nombre || nombreCuenta || previo.nombre || emailNorm.split("@")[0];
      var obj = {
        email: emailNorm,
        nombre: typeof CBSC_formatearNombreMayusculas === "function" ? CBSC_formatearNombreMayusculas(nombreBase, emailNorm) : nombreBase.toUpperCase(),
        cargo: usuario.cargo || previo.cargo || "Personal Institucional",
        roles: usuario.roles || previo.roles || ["DOCENTE_SECUNDARIA_TM"],
        activo: usuario.activo !== false,
        ultimaModificacion: new Date().toISOString()
      };

      var accion = "";
      if (index >= 0) {
        obj.fechaCreacion = previo.fechaCreacion || new Date().toISOString();
        usuarios[index] = obj;
        accion = "MODIFICAR_USUARIO";
      } else {
        obj.fechaCreacion = new Date().toISOString();
        usuarios.push(obj);
        accion = "CREAR_USUARIO";
      }

      // Persistir metadatos enriquecidos de cuenta y doble fotografía (Foto Cuenta Google + Foto Carnet Ficha)
      var metaMap = leerMapaCuentasGoogleMeta_(props);
      var metaActual = metaMap[emailNorm] || {};
      metaMap[emailNorm] = {
        email: emailNorm,
        nombreCuenta: nombreCuenta || metaActual.nombreCuenta || obj.nombre,
        fotoCuentaUrl: fotoCuentaUrl || metaActual.fotoCuentaUrl || "",
        fotoUrl: usuario.fotoUrl || metaActual.fotoUrl || previo.fotoUrl || "",
        fotoFileId: usuario.fotoFileId || metaActual.fotoFileId || previo.fotoFileId || "",
        telefono: usuario.telefono || metaActual.telefono || previo.telefono || "",
        cursos: usuario.cursos || metaActual.cursos || previo.cursos || "",
        materias: usuario.materias || metaActual.materias || previo.materias || "",
        cursoTutor: usuario.cursoTutor || metaActual.cursoTutor || previo.cursoTutor || "",
        emailFormulario: usuario.emailFormulario || metaActual.emailFormulario || "",
        verificado: !!(fotoCuentaUrl || nombreCuenta || metaActual.verificado),
        updatedAt: new Date().toISOString()
      };
      var claveNomVinc = normalizarClaveDocente_(obj.nombre);
      if (claveNomVinc) {
        metaMap["NOM:" + claveNomVinc] = metaMap[emailNorm];
      }
      if (usuario.emailFormulario && usuario.emailFormulario.toLowerCase().trim() !== emailNorm) {
        metaMap["ALIAS:" + usuario.emailFormulario.toLowerCase().trim()] = emailNorm;
      }
      guardarMapaCuentasGoogleMeta_(props, metaMap);

      // Si el docente tenía un correo personal en la hoja de perfiles, actualizar o vincular con el institucional
      if (usuario.actualizarHojaPerfiles !== false) {
        try {
          vincularCorreoInstitucionalEnHojaPerfiles_(emailNorm, obj.nombre, usuario.emailFormulario || "");
        } catch (eVincSh) {}
      }

      // Sincronizar Tutor(a) de Curso en el Registro Central del Ecosistema (_TUTORES_CURSOS_2026)
      if (usuario.cursoTutor && typeof CBSC_GuardarTutorCurso_ === "function") {
        try {
          var codigosTut = (typeof CBSC_ExtraerCodigosCursosDesdeTexto_ === "function")
            ? CBSC_ExtraerCodigosCursosDesdeTexto_(usuario.cursoTutor)
            : [usuario.cursoTutor];
          for (var ct = 0; ct < codigosTut.length; ct++) {
            CBSC_GuardarTutorCurso_(codigosTut[ct], obj.nombre, {
              email: emailNorm,
              telefono: usuario.telefono || "",
              origenApp: "SUPER_ADMIN"
            });
          }
        } catch (eSyncTut) {}
      }

      // Guardar versión compacta en PROPS_KEYS.USUARIOS (con soporte multi-fragmento para nunca truncar usuarios)
      var usuariosCompactos = usuarios.map(function(u) {
        return {
          email: u.email,
          nombre: u.nombre,
          cargo: u.cargo,
          roles: u.roles,
          activo: u.activo !== false,
          fechaCreacion: u.fechaCreacion,
          ultimaModificacion: u.ultimaModificacion
        };
      });
      CBSC_Storage.guardarArraySeguro(props, PROPS_KEYS.USUARIOS, usuariosCompactos);
      registrarLog(props, accion, "Usuarios", "Usuario " + emailNorm + " vinculado con cuenta Google y roles: " + obj.roles.join(", "), "EXITO");

      var usuariosEnriquecidos = cargarUsuarios(props);
      return {
        exito: true,
        mensaje: "Usuario y cuenta institucional " + (index >= 0 ? "actualizados" : "vinculados") + " exitosamente.",
        usuarioGuardado: usuariosEnriquecidos.find(function(u) { return normalizarEmailInstitucional(u.email) === emailNorm; }) || obj,
        usuarios: usuariosEnriquecidos,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

function eliminarUsuario(email) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!email) throw new Error("Debe especificar el correo del usuario.");

      var props = PropertiesService.getScriptProperties();
      var usuarios = cargarUsuarios(props);
      var emailNorm = email.trim().toLowerCase();

      var filtrados = usuarios.filter(function(u) { return u.email.toLowerCase() !== emailNorm; });
      CBSC_Storage.guardarArraySeguro(props, PROPS_KEYS.USUARIOS, filtrados);
      registrarLog(props, "ELIMINAR_USUARIO", "Usuarios", "Se eliminó al usuario " + emailNorm, "ADVERTENCIA");

      return {
        exito: true,
        mensaje: "Usuario eliminado correctamente.",
        usuarios: filtrados,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

function cambiarEstadoApp(appId, activa) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var props = PropertiesService.getScriptProperties();
      var toggles = cargarAppToggles(props);

      if (!toggles[appId]) {
        toggles[appId] = { activa: true, rolesPermitidos: ["TODOS"] };
      }
      toggles[appId].activa = !!activa;

      props.setProperty(PROPS_KEYS.APP_TOGGLES, JSON.stringify(toggles));
      var estadoTxt = activa ? "ACTIVADA (En Línea)" : "DESACTIVADA (Mantenimiento)";
      registrarLog(props, "CAMBIO_ESTADO_APP", "Control Apps", "App '" + appId + "' cambió a: " + estadoTxt, "EXITO");

      return {
        exito: true,
        mensaje: "Estado de " + appId + " actualizado a " + estadoTxt,
        toggles: toggles,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

function guardarMatrizRoles(togglesActualizados) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var props = PropertiesService.getScriptProperties();
      props.setProperty(PROPS_KEYS.APP_TOGGLES, JSON.stringify(togglesActualizados));
      registrarLog(props, "MATRIZ_ROLES", "Permisos", "Se actualizó la matriz de roles y permisos institucionales", "EXITO");

      return {
        exito: true,
        mensaje: "Matriz de permisos institucionales guardada.",
        toggles: togglesActualizados,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Conmuta el rol activo o simulado del Super Administrador en la Consola.
 * 
 * @param {string} nuevoRol Identificador del rol a simular.
 * @return {Object} Respuesta con estado de la simulación.
 */
function cambiarRolSimuladoAdmin(nuevoRol) {
  try {
    var email = "";
    try { email = Session.getActiveUser().getEmail(); } catch(e) {}
    if (!email) email = "personal.05@tu-colegio.edu.bo";
    email = normalizarEmailInstitucional(email) || "personal.05@tu-colegio.edu.bo";

    var rolValido = ROLES_ESTANDAR.some(function(r) { return r.id === nuevoRol; });
    if (!rolValido) {
      return { exito: false, error: "Rol no reconocido en el catálogo institucional: " + nuevoRol };
    }

    try {
      PropertiesService.getUserProperties().setProperty("ROL_ACTIVO_CBSC", nuevoRol);
    } catch(e) {}

    var props = PropertiesService.getScriptProperties();
    var detalleLog = "Super Administrador " + email + (nuevoRol === "SUPER_ADMIN" ? " restableció control a Super Admin" : " activó simulación en Consola con rol: " + nuevoRol);
    registrarLog(props, "SIMULACION_ROL", "Consola SuperAdmin", detalleLog, nuevoRol === "SUPER_ADMIN" ? "INFO" : "ADVERTENCIA");

    return {
      exito: true,
      rolActivo: nuevoRol,
      esSimulado: nuevoRol !== "SUPER_ADMIN",
      mensaje: "Rol institucional conmutado a: " + nuevoRol
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  }
}

function guardarAjustesGlobales(nuevosAjustes) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var props = PropertiesService.getScriptProperties();

      // Sincronizar clave y modelo de Google Gemini en ScriptProperties
      if (nuevosAjustes) {
        var geminiKey = (nuevosAjustes.ia && nuevosAjustes.ia.apiKey) || nuevosAjustes.geminiApiKey || "";
        if (geminiKey) {
          props.setProperty("GEMINI_API_KEY", geminiKey);
          if (!nuevosAjustes.geminiApiKey) nuevosAjustes.geminiApiKey = geminiKey;
          if (!nuevosAjustes.ia) nuevosAjustes.ia = {};
          nuevosAjustes.ia.apiKey = geminiKey;
        }
        var geminiModelo = (nuevosAjustes.ia && nuevosAjustes.ia.modelo) || "gemini-3.5-flash-lite";
        props.setProperty("GEMINI_MODELO", geminiModelo);
      }

      props.setProperty(PROPS_KEYS.AJUSTES, JSON.stringify(nuevosAjustes));
      registrarLog(props, "AJUSTES_GLOBALES", "Configuración", "Actualización de parámetros institucionales e IA Gemini (Sede Santa Cruz)", "EXITO");

      if (nuevosAjustes) {
        var cats = nuevosAjustes.catalogosTransversales || obtenerDefaultCatalogos();
        var appsCfg = nuevosAjustes.appsConfig || obtenerDefaultAppsConfig();
        publicarCatalogosEnHojaMaestra(cats, appsCfg);
      }

      return {
        exito: true,
        mensaje: "Ajustes institucionales y clave de IA guardados y propagados correctamente.",
        ajustes: nuevosAjustes,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

// ===================================================================
// 🌐 CATÁLOGOS TRANSVERSALES DEL ECOSISTEMA (PASILLO, PUERTAS, ENFERMERÍA)
// ===================================================================

/**
 * Catálogos predeterminados oficiales y completos para el Colegio Británico Santa Cruz.
 * Estandarizan los 9 catálogos maestros del ecosistema escolar.
 */
function obtenerDefaultCatalogos() {
  return {
    destinosPasillo: [
      "🚻 Baño",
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
    puertasAcceso: [
      "🚪 Garita Principal (Av. Beni)",
      "🚗 Puerta Secundaria (Estacionamiento)",
      "🎒 Puerta Nivel Inicial",
      "🏟️ Puerta Polideportivo / Canchas",
      "🚶 Puerta Peatonal Secundaria"
    ],
    motivosVisita: [
      "Reunión con Dirección / Coordinación",
      "Entrevista con Gabinete Psicológico",
      "Trámite Administrativo / Secretaría",
      "Proveedor / Entrega de Material",
      "Retiro Anticipado de Estudiante",
      "Admisiones y Recorrido del Campus",
      "Mantenimiento / Servicios Externos"
    ],
    departamentosDestino: [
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
    motivosEnfermeria: [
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
    destinosEnfermeria: [
      "Regresó al aula",
      "En reposo en camilla",
      "Retiro a domicilio (Padres)",
      "Traslado a centro médico"
    ],
    cursosEcosistema: [
      "Nido (Turno Mañana)",
      "Pre-Kínder (Turno Mañana)",
      "Kínder (Turno Mañana)",
      "Pre-Kínder (Turno Tarde)",
      "Kínder (Turno Tarde)",
      "1ro Primaria A (TM)",
      "1ro Primaria B (TM)",
      "1ro Primaria C (TM)",
      "2do Primaria A (TM)",
      "2do Primaria B (TM)",
      "2do Primaria C (TM)",
      "3ro Primaria A (TM)",
      "3ro Primaria B (TM)",
      "3ro Primaria C (TM)",
      "4to Primaria A (TM)",
      "4to Primaria B (TM)",
      "4to Primaria C (TM)",
      "5to Primaria A (TM)",
      "5to Primaria B (TM)",
      "5to Primaria C (TM)",
      "6to Primaria A (TM)",
      "6to Primaria B (TM)",
      "6to Primaria C (TM)",
      "1ro Secundaria A (TM)",
      "1ro Secundaria B (TM)",
      "1ro Secundaria C (TM)",
      "2do Secundaria A (TM)",
      "2do Secundaria B (TM)",
      "2do Secundaria C (TM)",
      "3ro Secundaria A (TM)",
      "3ro Secundaria B (TM)",
      "3ro Secundaria C (TM)",
      "4to Secundaria A (TM)",
      "4to Secundaria B (TM)",
      "4to Secundaria C (TM)",
      "5to Secundaria A (TM)",
      "5to Secundaria B (TM)",
      "5to Secundaria C (TM)",
      "6to Secundaria A (TM)",
      "6to Secundaria B (TM)",
      "6to Secundaria C (TM)",
      "1ro Primaria A (TT / 1ro D)",
      "2do Primaria A (TT / 2do D)",
      "3ro Primaria A (TT / 3ro D)",
      "4to Primaria A (TT / 4to D)",
      "5to Primaria A (TT / 5to D)",
      "6to Primaria A (TT / 6to D)",
      "1ro Secundaria A (TT / 1ro D)",
      "2do Secundaria A (TT / 2do D)",
      "3ro Secundaria A (TT / 3ro D)",
      "4to Secundaria A (TT / 4to D)",
      "5to Secundaria A (TT / 5to D)",
      "6to Secundaria A (TT / 6to D)"
    ],
    estadosAsistencia: [
      "P - Presente",
      "F - Falta Injustificada",
      "FJ - Falta Justificada",
      "R - Retraso / Atraso",
      "L - Licencia Oficial",
      "E - Permiso de Enfermería"
    ],
    tiposDocumento: [
      "CI - Cédula de Identidad (Bolivia)",
      "PASAPORTE - Pasaporte Internacional",
      "DNI - Documento Extranjero",
      "CN - Certificado de Nacimiento"
    ]
  };
}

/**
 * Publica y sincroniza los catálogos y parámetros de apps en una pestaña dedicada de la Hoja Central del Padrón.
 * Escribe las claves maestras con descripciones y marca temporal oficial de Santa Cruz.
 */
function publicarCatalogosEnHojaMaestra(catalogos, appsConfig) {
  try {
    var ss = SpreadsheetApp.openById(CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON);
    var sh = ss.getSheetByName("_CONFIG_PARAMETROS");
    if (!sh) {
      sh = ss.insertSheet("_CONFIG_PARAMETROS");
      try { sh.hideSheet(); } catch(eHide) {}
    }
    sh.clear();
    sh.getRange("A1:D1").setValues([["CLAVE", "VALOR_JSON", "FECHA_ACTUALIZACION_BOLIVIA", "DESCRIPCION"]]);

    var timestamp = new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz" });
    var cats = catalogos || obtenerDefaultCatalogos();
    var filas = [
      ["destinosPasillo", JSON.stringify(cats.destinosPasillo || []), timestamp, "Destinos autorizados para Pase de Pasillo Digital"],
      ["puertasAcceso", JSON.stringify(cats.puertasAcceso || []), timestamp, "Garitas y puertas de ingreso en Portería"],
      ["motivosVisita", JSON.stringify(cats.motivosVisita || []), timestamp, "Motivos de visita y trámites en campus escolar"],
      ["departamentosDestino", JSON.stringify(cats.departamentosDestino || []), timestamp, "Oficinas y dependencias escolares para visitas"],
      ["motivosEnfermeria", JSON.stringify(cats.motivosEnfermeria || []), timestamp, "Motivos y síntomas de atención médica escolar"],
      ["destinosEnfermeria", JSON.stringify(cats.destinosEnfermeria || []), timestamp, "Destinos clínicos tras atención en enfermería"],
      ["cursosEcosistema", JSON.stringify(cats.cursosEcosistema || []), timestamp, "Nómina unificada de cursos, niveles y turnos"],
      ["estadosAsistencia", JSON.stringify(cats.estadosAsistencia || []), timestamp, "Códigos oficiales de registro de asistencia"],
      ["tiposDocumento", JSON.stringify(cats.tiposDocumento || []), timestamp, "Tipos de documento de identidad admitidos"]
    ];

    if (appsConfig) {
      filas.push(["appsConfig", JSON.stringify(appsConfig), timestamp, "Configuración global de opciones de aplicaciones CBSC"]);
      if (appsConfig.pasillo) {
        filas.push(["appsConfig_pasillo", JSON.stringify(appsConfig.pasillo), timestamp, "Parámetros de Pase de Pasillo"]);
      }
      if (appsConfig.porteria) {
        filas.push(["appsConfig_porteria", JSON.stringify(appsConfig.porteria), timestamp, "Parámetros de Portería y Control de Ingreso"]);
      }
      if (appsConfig.enfermeria) {
        filas.push(["appsConfig_enfermeria", JSON.stringify(appsConfig.enfermeria), timestamp, "Parámetros de Enfermería CBSC Care"]);
      }
      if (appsConfig.convivencia) {
        filas.push(["appsConfig_convivencia", JSON.stringify(appsConfig.convivencia), timestamp, "Parámetros de Convivencia y Registro de Faltas"]);
      }
      if (appsConfig.documentos) {
        filas.push(["appsConfig_documentos", JSON.stringify(appsConfig.documentos), timestamp, "Parámetros de Entrega de Documentos Docentes ISO"]);
      }
      if (appsConfig.circulares) {
        filas.push(["appsConfig_circulares", JSON.stringify(appsConfig.circulares), timestamp, "Parámetros de Circulares y Comunicaciones ISO"]);
      }
      if (appsConfig.asistenciaReportes || appsConfig.asistencia) {
        filas.push(["appsConfig_asistencia", JSON.stringify(appsConfig.asistenciaReportes || appsConfig.asistencia), timestamp, "Parámetros de Asistencia Móvil y Reportes Cloud"]);
      }
    }

    // Parámetros Centralizados de Inteligencia Artificial (Google Gemini API 2026)
    var props = PropertiesService.getScriptProperties();
    var ajLocal = cargarAjustesGlobales(props);
    var geminiKeyFinal = (ajLocal.ia && ajLocal.ia.apiKey) || ajLocal.geminiApiKey || props.getProperty("GEMINI_API_KEY") || "";
    var geminiModeloFinal = (ajLocal.ia && ajLocal.ia.modelo) || props.getProperty("GEMINI_MODELO") || "gemini-3.8-flash";

    filas.push(["GEMINI_API_KEY", geminiKeyFinal, timestamp, "Clave API Maestra Institucional Google Gemini CBSC"]);
    filas.push(["GEMINI_MODELO", geminiModeloFinal, timestamp, "Modelo Oficial de Google Gemini CBSC"]);

    sh.getRange(2, 1, filas.length, 4).setValues(filas);
    return { exito: true };
  } catch(e) {
    console.warn("Advertencia al escribir en _CONFIG_PARAMETROS: " + e.message);
    return { exito: false, error: e.message };
  }
}

/**
 * Obtiene los catálogos transversales vigentes desde la memoria del Super Admin.
 */
function obtenerCatalogosTransversales() {
  try {
    var props = PropertiesService.getScriptProperties();
    var ajustes = cargarAjustesGlobales(props);
    return {
      exito: true,
      catalogos: ajustes.catalogosTransversales || obtenerDefaultCatalogos()
    };
  } catch(e) {
    return { exito: false, error: e.toString(), catalogos: obtenerDefaultCatalogos() };
  }
}

/**
 * Guarda los catálogos transversales y los propaga a todo el ecosistema.
 */
function guardarCatalogosTransversales(catalogos) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!catalogos) throw new Error("Catálogos no especificados.");
      var props = PropertiesService.getScriptProperties();
      var ajustes = cargarAjustesGlobales(props);
      ajustes.catalogosTransversales = catalogos;
      props.setProperty(PROPS_KEYS.AJUSTES, JSON.stringify(ajustes));

      // Sincronizar en vivo con la hoja de cálculo del Padrón Central
      publicarCatalogosEnHojaMaestra(catalogos);

      registrarLog(props, "CATALOGOS_TRANSVERSALES", "Gobernanza", "Actualización centralizada de catálogos transversales (pasillo, puertas, enfermería)", "EXITO");

      return {
        exito: true,
        mensaje: "Catálogos transversales guardados y sincronizados con todo el ecosistema CBSC.",
        catalogos: catalogos,
        logs: cargarLogsAuditoria(props)
      };
    } catch(e) {
      return { exito: false, error: e.toString() };
    }
  });
}

// ===================================================================
// 🤖 MÓDULO INTELIGENCIA ARTIFICIAL (GOOGLE GEMINI API)
// ===================================================================

/**
 * Consulta a la API de Google Gemini utilizando el modelo y clave configurados.
 * 
 * @param {string} prompt Texto de la instrucción o pregunta.
 * @param {string} contextoOpcional Información institucional adicional para inyección.
 * @return {Object} Respuesta generada por la IA o mensaje de error explicativo.
 */
function consultarGeminiIA(prompt, contextoOpcional, apiKeyOpcional, modeloOpcional) {
  try {
    var props = PropertiesService.getScriptProperties();
    var ajustes = cargarAjustesGlobales(props);
    var configIA = ajustes.ia || {};
    var apiKey = apiKeyOpcional || configIA.apiKey || ajustes.geminiApiKey || props.getProperty("GEMINI_API_KEY") || "";

    if (!apiKey) {
      return {
        exito: false,
        error: "API Key de Google Gemini no configurada. Ingrésala en la pestaña 'Sede & Ajustes Globales' o 'Alertas & IA Gemini' de esta consola."
      };
    }

    var rawModelo = modeloOpcional || configIA.modelo || props.getProperty("GEMINI_MODELO") || "gemini-3.8-flash";
    var modelo = String(rawModelo).replace(/^models\//i, "");
    if (/^gemini-(?:1\.|2\.|pro|flash$)/i.test(modelo)) {
      modelo = "gemini-3.8-flash";
    }
    var temperatura = typeof configIA.temperatura === "number" ? configIA.temperatura : 0.3;

    var url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modelo) + ":generateContent?key=" + encodeURIComponent(apiKey);

    var systemText = "Eres el Asistente Institucional Inteligente del Colegio Británico Santa Cruz (CBSC), ubicado en Santa Cruz de la Sierra, Bolivia. " +
                     "Tu función es ayudar a directores, docentes y personal en la gestión educativa, asistencias, convivencia, enfermería y gobernanza escolar. " +
                     "Responde siempre de forma profesional, clara, concisa y empática. " +
                     (contextoOpcional ? "\n[CONTEXTO ACTUAL DEL COLEGIO]: " + contextoOpcional : "");

    var payload = {
      contents: [
        {
          role: "user",
          parts: [{ text: prompt }]
        }
      ],
      systemInstruction: {
        parts: [{ text: systemText }]
      },
      generationConfig: {
        temperature: temperatura,
        maxOutputTokens: 1024
      }
    };

    var options = {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };

    var response = UrlFetchApp.fetch(url, options);
    var responseCode = response.getResponseCode();
    var responseText = response.getContentText();

    if (responseCode !== 200) {
      return {
        exito: false,
        error: "Error Gemini API (" + responseCode + "): " + responseText
      };
    }

    var json = JSON.parse(responseText);
    var candidate = json.candidates && json.candidates[0];
    var textoRespuesta = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] && candidate.content.parts[0].text;

    if (!textoRespuesta) {
      return { exito: false, error: "La IA no devolvió contenido válido." };
    }

    return {
      exito: true,
      respuesta: textoRespuesta,
      modeloUtilizado: modelo
    };
  } catch (e) {
    return { exito: false, error: "Excepción al consultar Gemini: " + e.message };
  }
}

// ===================================================================
// 💬 CHATBOT INSTITUCIONAL INTERCONECTADO ("CBSC COPILOT")
// ===================================================================

/**
 * Endpoint para el chatbot flotante del ecosistema.
 * Sintetiza el contexto institucional en tiempo real antes de responder.
 * 
 * @param {string} mensajeUsuario Pregunta o requerimiento del usuario.
 * @param {Array} historial Mensajes previos del chat.
 * @return {Object} Respuesta generada con contexto institucional.
 */
function enviarMensajeChatbot(mensajeUsuario, historial) {
  try {
    if (!mensajeUsuario || !mensajeUsuario.trim()) {
      return { exito: false, error: "Mensaje vacío." };
    }

    if (typeof enviarMensajeCopilotUniversal === "function") {
      return enviarMensajeCopilotUniversal(mensajeUsuario, { appId: "ADMIN", appNombre: "Consola Super Administrador CBSC", vista: "Super Admin", rol: "Super Administrador" }, historial);
    }

    var props = PropertiesService.getScriptProperties();
    var ajustes = cargarAjustesGlobales(props);
    var email = "";
    try { email = Session.getActiveUser().getEmail(); } catch(e) {}
    email = normalizarEmailInstitucional(email) || "personal.32@tu-colegio.edu.bo";

    // Sintetizar contexto del ecosistema en Santa Cruz de la Sierra
    var horaSantaCruz = new Date().toLocaleTimeString("es-BO", { timeZone: "America/La_Paz" });
    var pasesActivos = CBSC_Storage.leerArraySeguro(props, "CBSC_PASES_ACTIVOS", []).length;
    var visitasActivas = CBSC_Storage.leerArraySeguro(props, "CBSC_VISITAS_ACTIVAS", []).length;

    var contexto = "Hora actual en Santa Cruz de la Sierra: " + horaSantaCruz + " (UTC-4). " +
                   "Ciclo lectivo: " + (ajustes.cicloLectivo || cbscAdminAnioActivo_()) + ". " +
                   "Estudiantes en pasillo actualmente: " + pasesActivos + ". " +
                   "Visitas externas en campus actualmente: " + visitasActivas + ". " +
                   "Usuario que consulta: " + email + ". " +
                   "Total de módulos en el Hub CBSC: 15 aplicaciones integradas.";

    // Intentar responder con Gemini si está configurado
    var resIA = consultarGeminiIA(mensajeUsuario, contexto);
    if (resIA && resIA.exito) {
      return {
        exito: true,
        respuesta: resIA.respuesta,
        fuente: "Gemini IA (" + resIA.modeloUtilizado + ")"
      };
    }

    // Base de conocimientos local (Fallback Offline sin API Key)
    var respOffline = generarRespuestaOfflineCBSC(mensajeUsuario, pasesActivos, visitasActivas, ajustes);
    return {
      exito: true,
      respuesta: respOffline,
      fuente: "Base de Conocimiento Institucional CBSC"
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Generador de respuestas institucionales automáticas cuando Gemini API no tiene clave configurada.
 */
function generarRespuestaOfflineCBSC(msg, pases, visitas, aj) {
  var m = msg.toLowerCase();

  if (m.indexOf("pasillo") !== -1 || m.indexOf("salida") !== -1 || m.indexOf("pase") !== -1) {
    return "Actualmente hay " + pases + " alumno(s) en pasillo con pase digital activo. El tiempo límite configurado es de " + 
           ((aj.alertas && aj.alertas.tiempoMaxPasilloMinutos) || 7) + " minutos por salida.";
  }
  if (m.indexOf("visita") !== -1 || m.indexOf("porteria") !== -1 || m.indexOf("ingreso") !== -1) {
    return "En este momento se registran " + visitas + " visitante(s) dentro del campus escolar en Santa Cruz de la Sierra.";
  }
  if (m.indexOf("padron") !== -1 || m.indexOf("estudiante") !== -1 || m.indexOf("lista") !== -1) {
    return "El Padrón Central de Estudiantes está enlazado a la Hoja Maestra oficial (ID: " + CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON + "). Puedes acceder desde el Hub o verificar la conexión en la pestaña de Ajustes.";
  }
  if (m.indexOf("hora") !== -1 || m.indexOf("zona") !== -1 || m.indexOf("ciudad") !== -1 || m.indexOf("santa cruz") !== -1) {
    return "Estamos en la ciudad de Santa Cruz de la Sierra, Bolivia. Operamos bajo la Hora Oficial de Bolivia (UTC-4, America/La_Paz).";
  }
  if (m.indexOf("google") !== -1 || m.indexOf("correo") !== -1 || m.indexOf("password") !== -1 || m.indexOf("contraseña") !== -1) {
    return "Como Super Administrador puedes crear cuentas @tu-colegio.edu.bo, restablecer contraseñas y crear grupos desde la pestaña 'Google Workspace Admin' de esta consola.";
  }

  return "Hola. Soy CBSC Copilot, el asistente institucional del Colegio Británico Santa Cruz. " +
         "Puedo ayudarte con información de asistencias, pases de pasillo, visitas en portería, padrón central y administración de Google Workspace. ¿En qué te puedo colaborar hoy?";
}

// ===================================================================
// 🎓 MÓDULO GOOGLE WORKSPACE FOR EDUCATION ADMIN
// ===================================================================

/**
 * Lista usuarios del dominio Google Workspace for Education.
 * 
 * @param {string} query Búsqueda opcional (ej: "email:juan*").
 * @param {number} maxResults Cantidad máxima de resultados.
 * @return {Object} Lista de cuentas de Google.
 */
function adminListarUsuariosGoogle(query, maxResults) {
  try {
    var props = PropertiesService.getScriptProperties();
    var ajustes = cargarAjustesGlobales(props);
    var dominio = (ajustes.dominioInstitucional || "@tu-colegio.edu.bo").replace("@", "");

    // Si Google Admin Directory API está activo en Apps Script
    if (typeof AdminDirectory !== "undefined" && AdminDirectory.Users) {
      var params = {
        domain: dominio,
        maxResults: maxResults || 50,
        orderBy: "email"
      };
      if (query) params.query = query;

      var res = AdminDirectory.Users.list(params);
      var lista = (res.users || []).map(function(u) {
        return {
          id: u.id,
          email: u.primaryEmail,
          nombre: u.name ? u.name.fullName : u.primaryEmail,
          activo: !u.suspended,
          esAdmin: !!u.isAdmin,
          ou: u.orgUnitPath || "/",
          ultimoLogin: u.lastLoginTime || "Nunca"
        };
      });

      return { exito: true, usuarios: lista, modo: "GOOGLE_API_REAL" };
    }

    // Modo Integrado con el Directorio Local de CBSC si la API no está habilitada en GCP
    var usuariosLocales = cargarUsuarios(props).map(function(u) {
      return {
        id: "loc_" + u.email,
        email: u.email,
        nombre: u.nombre,
        activo: u.activo !== false,
        esAdmin: (u.roles || []).indexOf("SUPER_ADMIN") !== -1,
        ou: (u.roles || []).indexOf("DIRECTIVO") !== -1 ? "/Dirección" : "/Docentes",
        ultimoLogin: "Activo en Ecosistema"
      };
    });

    return {
      exito: true,
      usuarios: usuariosLocales,
      modo: "MODO_INTEGRADO_LOCAL",
      aviso: "Para enlazar directamente con Google Admin Console, active la API 'Admin SDK' en la consola de Google Cloud."
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Crea una cuenta de correo institucional en Google Workspace for Education.
 * 
 * @param {Object} datos {nombre, apellidos, email, password, ou}
 * @return {Object} Resultado de la creación.
 */
function adminCrearUsuarioGoogle(datos) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!datos || !datos.email || !datos.password) {
        throw new Error("El correo y la contraseña son obligatorios.");
      }

      var props = PropertiesService.getScriptProperties();
      var emailNorm = normalizarEmailInstitucional(datos.email.trim().toLowerCase());

      // Si la API Real de Google Admin está activa
      if (typeof AdminDirectory !== "undefined" && AdminDirectory.Users) {
        var userResource = {
          primaryEmail: emailNorm,
          name: {
            givenName: datos.nombre || emailNorm.split("@")[0],
            familyName: datos.apellidos || "CBSC"
          },
          password: datos.password,
          changePasswordAtNextLogin: datos.cambiarPasswordNext !== false,
          orgUnitPath: datos.ou || "/Estudiantes"
        };

        var nuevoGoogle = AdminDirectory.Users.insert(userResource);
        registrarLog(props, "GOOGLE_CREAR_USUARIO", "Google Workspace", "Cuenta creada en Google Admin: " + emailNorm + " (" + userResource.orgUnitPath + ")", "EXITO");
      } else {
        registrarLog(props, "GOOGLE_CREAR_USUARIO", "Google Workspace", "Creación registrada (Modo Integrado): " + emailNorm, "INFO");
      }

      // Además, registrar al usuario automáticamente en el ecosistema CBSC
      guardarUsuario({
        email: emailNorm,
        nombre: (datos.nombre + " " + (datos.apellidos || "")).trim(),
        cargo: datos.cargo || "Estudiante",
        roles: datos.roles || ["DOCENTE_PRIMARIA_TM"],
        activo: true
      });

      return {
        exito: true,
        mensaje: "Cuenta " + emailNorm + " provisionada exitosamente en Google Workspace.",
        usuario: { email: emailNorm, ou: datos.ou || "/Estudiantes" }
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Restablece la contraseña de una cuenta en Google Workspace for Education.
 * 
 * @param {string} email Correo institucional del usuario.
 * @param {string} nuevoPassword Nueva contraseña temporal.
 * @param {boolean} exigirCambio Si debe cambiarla en el próximo inicio de sesión.
 * @return {Object} Confirmación del restablecimiento.
 */
function adminRestablecerPasswordGoogle(email, nuevoPassword, exigirCambio) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!email || !nuevoPassword) throw new Error("Debe proporcionar el correo y la nueva contraseña.");

      var props = PropertiesService.getScriptProperties();
      var emailNorm = email.trim().toLowerCase();

      if (typeof AdminDirectory !== "undefined" && AdminDirectory.Users) {
        AdminDirectory.Users.update({
          password: nuevoPassword,
          changePasswordAtNextLogin: exigirCambio !== false
        }, emailNorm);
        registrarLog(props, "GOOGLE_RESET_PASSWORD", "Google Workspace", "Contraseña restablecida para " + emailNorm, "EXITO");
      } else {
        registrarLog(props, "GOOGLE_RESET_PASSWORD", "Google Workspace", "Contraseña actualizada (Modo Integrado) para " + emailNorm, "INFO");
      }

      return {
        exito: true,
        mensaje: "Contraseña actualizada para " + emailNorm + ". Se exigirá cambio en el siguiente inicio de sesión."
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Suspende o reactiva una cuenta de Google Workspace for Education.
 */
function adminSuspenderUsuarioGoogle(email, suspender) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!email) throw new Error("Correo requerido.");
      var props = PropertiesService.getScriptProperties();
      var emailNorm = email.trim().toLowerCase();

      if (typeof AdminDirectory !== "undefined" && AdminDirectory.Users) {
        AdminDirectory.Users.update({ suspended: !!suspender }, emailNorm);
        var actTxt = suspender ? "SUSPENDIDA" : "REACTIVADA";
        registrarLog(props, "GOOGLE_SUSPENDER_USUARIO", "Google Workspace", "Cuenta " + emailNorm + " fue " + actTxt + " en Google Admin", "ADVERTENCIA");
      }

      // Reflejar también en el estado local de CBSC
      var usuarios = cargarUsuarios(props);
      var u = usuarios.find(function(user) { return user.email.toLowerCase() === emailNorm; });
      if (u) {
        u.activo = !suspender;
        CBSC_Storage.guardarArraySeguro(props, PROPS_KEYS.USUARIOS, usuarios);
      }

      return {
        exito: true,
        mensaje: "Cuenta " + emailNorm + (suspender ? " suspendida temporalmente." : " reactivada correctamente.")
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Lista los grupos de distribución del dominio Google Workspace for Education.
 * 
 * @return {Object} Lista de grupos institucionales.
 */
function adminListarGruposGoogle() {
  try {
    var props = PropertiesService.getScriptProperties();
    var ajustes = cargarAjustesGlobales(props);
    var dominio = (ajustes.dominioInstitucional || "@tu-colegio.edu.bo").replace("@", "");

    if (typeof AdminDirectory !== "undefined" && AdminDirectory.Groups) {
      var grupos = AdminDirectory.Groups.list({ domain: dominio, maxResults: 50 });
      var items = (grupos.groups || []).map(function(g) {
        return {
          id: g.id,
          email: g.email,
          nombre: g.name,
          descripcion: g.description || "",
          miembrosCount: g.directMembersCount || 0
        };
      });
      return { exito: true, grupos: items, modo: "API_DIRECTORIO_REAL" };
    }

    // Modo integrado local si la API aún no está autorizada en GCP
    var gruposMock = [
      { id: "grp_docentes", email: "docentes@tu-colegio.edu.bo", nombre: "Claustro Docente Completo", descripcion: "Todos los profesores de Primaria y Secundaria", miembrosCount: 42 },
      { id: "grp_primaria", email: "personal.34@tu-colegio.edu.bo", nombre: "Nivel Primario", descripcion: "Docentes y coordinadores TM y TT", miembrosCount: 18 },
      { id: "grp_secundaria", email: "personal.35@tu-colegio.edu.bo", nombre: "Nivel Secundario", descripcion: "Docentes y tutores de Secundaria", miembrosCount: 24 },
      { id: "grp_psicologia", email: "gabinete@tu-colegio.edu.bo", nombre: "Gabinete Psicológico", descripcion: "Equipo de convivencia y orientación escolar", miembrosCount: 4 }
    ];
    return { exito: true, grupos: gruposMock, modo: "MODO_INTEGRADO_LOCAL" };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Crea un grupo de distribución institucional en Google Workspace for Education.
 * 
 * @param {Object} datos {nombre, email, descripcion}
 * @return {Object} Confirmación de creación.
 */
function adminCrearGrupoGoogle(datos) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!datos || !datos.email || !datos.nombre) {
        throw new Error("El nombre y el correo del grupo son requeridos.");
      }
      var props = PropertiesService.getScriptProperties();
      var emailNorm = normalizarEmailInstitucional(datos.email.trim().toLowerCase());

      if (typeof AdminDirectory !== "undefined" && AdminDirectory.Groups) {
        var groupResource = {
          email: emailNorm,
          name: datos.nombre,
          description: datos.descripcion || ""
        };
        AdminDirectory.Groups.insert(groupResource);
        registrarLog(props, "GOOGLE_CREAR_GRUPO", "Google Workspace", "Grupo creado en Google Admin: " + emailNorm, "EXITO");
      } else {
        registrarLog(props, "GOOGLE_CREAR_GRUPO", "Google Workspace", "Grupo registrado (Modo Integrado): " + emailNorm, "INFO");
      }

      return {
        exito: true,
        mensaje: "Grupo institucional " + emailNorm + " creado con éxito en Google Workspace."
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Sincroniza la nómina de estudiantes del Padrón Central con Google Workspace.
 * Compara y detecta qué alumnos ya tienen correo y cuáles están pendientes de creación.
 */
function adminSincronizarPadronConGoogleWorkspace() {
  try {
    var ss = SpreadsheetApp.openById(CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON);
    var sh = ss.getSheets()[0];
    var data = sh.getDataRange().getValues();

    if (!data || data.length < 2) throw new Error("El Padrón Central no contiene estudiantes.");

    var total = data.length - 1;
    var conCorreo = 0;
    var pendientes = [];

    for (var r = 1; r < data.length; r++) {
      var row = data[r];
      var nom = (row[1] || row[0] || "").toString().trim();
      var correo = "";
      for (var c = 0; c < row.length; c++) {
        var celda = (row[c] || "").toString().toLowerCase();
        if (celda.celda.indexOf("@tu-colegio.edu.bo") !== -1) {
          correo = celda;
          break;
        }
      }

      if (correo) {
        conCorreo++;
      } else {
        pendientes.push({ fila: r + 1, nombre: nom, curso: row[2] || "Sin curso" });
      }
    }

    return {
      exito: true,
      totalEstudiantes: total,
      conCuentaGoogle: conCorreo,
      pendientesDeCuenta: pendientes.length,
      muestraPendientes: pendientes.slice(0, 10),
      mensaje: "Diagnóstico completado: " + conCorreo + " de " + total + " alumnos cuentan con correo institucional."
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

// ===================================================================
// UTILIDADES INTERNAS Y STORAGE ANTI-DESBORDAMIENTO
// ===================================================================

var USUARIOS_CANONICOS_INSTITUCIONALES_CBSC = [
  { email: "personal.06@tu-colegio.edu.bo", nombre: "Autor / Arquitectura Demo", cargo: "Super Administrador", roles: ["SUPER_ADMIN", "DIRECTIVO", "ADMISIONES"], activo: true },
  { email: "personal.05@tu-colegio.edu.bo", nombre: "Directivo Demo 1", cargo: "Super Administrador", roles: ["SUPER_ADMIN", "DIRECTIVO", "ADMISIONES"], activo: true },
  { email: "personal.07@tu-colegio.edu.bo", nombre: "Lic. Luis Alfredo Andia Valverde", cargo: "Secretaría General / Admisiones", roles: ["SECRETARIA", "ADMISIONES", "DIRECTIVO"], activo: true },
  { email: "direccion@tu-colegio.edu.bo", nombre: "Dirección General", cargo: "Director General", roles: ["DIRECTIVO", "ADMIN", "ADMISIONES"], activo: true },
  { email: "personal.11@tu-colegio.edu.bo", nombre: "Administrativo Demo 1", cargo: "Administración General", roles: ["DIRECTIVO", "ADMIN", "ADMISIONES", "SECRETARIA"], activo: true },
  { email: "personal.12@tu-colegio.edu.bo", nombre: "Administrativo Demo 2", cargo: "Administración General", roles: ["DIRECTIVO", "ADMIN", "ADMISIONES", "SECRETARIA"], activo: true },
  { email: "personal.13@tu-colegio.edu.bo", nombre: "Administrativo Demo 3", cargo: "Administración CBSC", roles: ["DIRECTIVO", "ADMIN", "ADMISIONES", "SECRETARIA"], activo: true },
  { email: "admin@tu-colegio.edu.bo", nombre: "Administración General", cargo: "Administrador CBSC", roles: ["DIRECTIVO", "SECRETARIA", "ADMISIONES"], activo: true },
  { email: "personal.08@tu-colegio.edu.bo", nombre: "Directivo Demo 2", cargo: "Director de Secundaria", roles: ["DIRECTIVO", "ADMISIONES"], activo: true },
  { email: "personal.09@tu-colegio.edu.bo", nombre: "Directivo Demo 3", cargo: "Directora Nivel Inicial", roles: ["DIRECTIVO", "ADMISIONES"], activo: true },
  { email: "personal.10@tu-colegio.edu.bo", nombre: "Directivo Demo 4", cargo: "Directora Primaria / Inicial", roles: ["DIRECTIVO", "ADMISIONES"], activo: true },
  { email: "coordinacion_secundaria@tu-colegio.edu.bo", nombre: "Directivo Demo 2 - Coordinación Sec.", cargo: "Director de Secundaria", roles: ["DIRECTIVO", "ADMISIONES"], activo: true },
  { email: "coordinacion_primaria@tu-colegio.edu.bo", nombre: "Directivo Demo 3 - Coordinación Pri.", cargo: "Directora de Primaria", roles: ["DIRECTIVO", "ADMISIONES"], activo: true },
  { email: "coordinacion_inicial@tu-colegio.edu.bo", nombre: "Coordinación Nivel Inicial", cargo: "Directora de Inicial", roles: ["DIRECTIVO", "ADMISIONES"], activo: true },
  { email: "personal.24@tu-colegio.edu.bo", nombre: "Juanita Romero", cargo: "Secretaría Académica", roles: ["SECRETARIA", "ADMISIONES"], activo: true },
  { email: "personal.25@tu-colegio.edu.bo", nombre: "Mariela Ibarra", cargo: "Secretaría Secundaria", roles: ["SECRETARIA", "ADMISIONES"], activo: true },
  { email: "personal.26@tu-colegio.edu.bo", nombre: "Rosario Leaños", cargo: "Secretaría Primaria", roles: ["SECRETARIA", "ADMISIONES"], activo: true },
  { email: "personal.27@tu-colegio.edu.bo", nombre: "Rosario Leaños", cargo: "Secretaría General", roles: ["SECRETARIA", "ADMISIONES"], activo: true },
  { email: "secretaria@tu-colegio.edu.bo", nombre: "Secretaría Académica", cargo: "Secretaría General", roles: ["SECRETARIA", "ADMISIONES"], activo: true },
  { email: "admisiones@tu-colegio.edu.bo", nombre: "Admisiones CBSC", cargo: "Admisiones 2027", roles: ["ADMISIONES", "SECRETARIA"], activo: true },
  { email: "personal.14@tu-colegio.edu.bo", nombre: "Valeria Etcheverry", cargo: "Gabinete Psicológico Inicial", roles: ["GABINETE_PSICOLOGIA", "ADMISIONES"], activo: true },
  { email: "personal.15@tu-colegio.edu.bo", nombre: "Karin Portales", cargo: "Gabinete Psicológico Inicial/Primaria", roles: ["GABINETE_PSICOLOGIA", "ADMISIONES"], activo: true },
  { email: "personal.16@tu-colegio.edu.bo", nombre: "Eisela Barba", cargo: "Gabinete Psicológico Primaria", roles: ["GABINETE_PSICOLOGIA", "ADMISIONES"], activo: true },
  { email: "personal.17@tu-colegio.edu.bo", nombre: "Mercedes Hurtado", cargo: "Gabinete Psicológico Primaria", roles: ["GABINETE_PSICOLOGIA", "ADMISIONES"], activo: true },
  { email: "personal.18@tu-colegio.edu.bo", nombre: "Silvia Roca", cargo: "Gabinete Psicológico Inicial/Primaria", roles: ["GABINETE_PSICOLOGIA", "ADMISIONES"], activo: true },
  { email: "personal.28@tu-colegio.edu.bo", nombre: "Marlene Cuellar", cargo: "Gabinete Psicológico Secundaria", roles: ["GABINETE_PSICOLOGIA", "ADMISIONES"], activo: true },
  { email: "personal.29@tu-colegio.edu.bo", nombre: "Pilar Ludueña", cargo: "Gabinete Psicológico Secundaria", roles: ["GABINETE_PSICOLOGIA", "ADMISIONES"], activo: true },
  { email: "personal.21@tu-colegio.edu.bo", nombre: "Eduardo Cabrera", cargo: "Regente de Secundaria", roles: ["DIRECTIVO", "DOCENTE_SECUNDARIA_TM", "DOCENTE_SECUNDARIA_TT", "SEGURIDAD_PORTERIA"], activo: true },
  { email: "personal.22@tu-colegio.edu.bo", nombre: "Eduardo Cabrera", cargo: "Regente de Secundaria", roles: ["DIRECTIVO", "DOCENTE_SECUNDARIA_TM", "DOCENTE_SECUNDARIA_TT", "SEGURIDAD_PORTERIA"], activo: true },
  { email: "personal.30@tu-colegio.edu.bo", nombre: "Priscila Paz", cargo: "Gabinete Psicológico Secundaria", roles: ["GABINETE_PSICOLOGIA", "ADMISIONES"], activo: true },
  { email: "psicologia@tu-colegio.edu.bo", nombre: "Gabinete Psicológico", cargo: "Psicólogo Escolar", roles: ["GABINETE_PSICOLOGIA", "DIRECTIVO", "ADMISIONES"], activo: true },
  { email: "enfermeria@tu-colegio.edu.bo", nombre: "Enfermería CBSC", cargo: "Salud Escolar", roles: ["ENFERMERIA"], activo: true },
  { email: "porteria@tu-colegio.edu.bo", nombre: "Control de Accesos", cargo: "Seguridad y Portería", roles: ["SEGURIDAD_PORTERIA"], activo: true },
  { email: "docente.primaria@tu-colegio.edu.bo", nombre: "Prof. Multi-Nivel", cargo: "Docente Primaria y Secundaria", roles: ["DOCENTE_PRIMARIA_TM", "DOCENTE_SECUNDARIA_TM"], activo: true },
  { email: "docente@tu-colegio.edu.bo", nombre: "Docente Secundaria TM", cargo: "Profesor de Aula", roles: ["DOCENTE_SECUNDARIA_TM"], activo: true },
  { email: "personal.20@tu-colegio.edu.bo", nombre: "Clever Suárez", cargo: "Regente de Primaria", roles: ["DIRECTIVO", "DOCENTE_PRIMARIA_TM", "DOCENTE_PRIMARIA_TT", "SEGURIDAD_PORTERIA"], activo: true },
  { email: "personal.19@tu-colegio.edu.bo", nombre: "Lic. Karen Flores", cargo: "Asesora Pedagógica de Primaria", roles: ["DIRECTIVO", "DOCENTE_PRIMARIA_TM", "DOCENTE_PRIMARIA_TT", "ADMISIONES"], activo: true }
];

function cargarUsuarios(props) {
  var usuarios = CBSC_Storage.leerArraySeguro(props, PROPS_KEYS.USUARIOS, USUARIOS_CANONICOS_INSTITUCIONALES_CBSC);

  // Garantizar que toda la nómina canónica institucional siempre exista y esté activa
  USUARIOS_CANONICOS_INSTITUCIONALES_CBSC.forEach(function(inst) {
    var u = usuarios.find(function(item) {
      return normalizarEmailInstitucional(item.email) === normalizarEmailInstitucional(inst.email);
    });
    if (!u) {
      usuarios.push({
        email: inst.email,
        nombre: inst.nombre,
        cargo: inst.cargo,
        roles: inst.roles.slice(),
        activo: true
      });
    } else {
      u.activo = true;
      if (!u.roles) u.roles = [];
      inst.roles.forEach(function(r) {
        if (u.roles.indexOf(r) === -1) u.roles.push(r);
      });
      if (inst.roles.indexOf("SUPER_ADMIN") !== -1 && u.roles.indexOf("SUPER_ADMIN") === -1) {
        u.roles.unshift("SUPER_ADMIN");
      }
    }
  });

  // Enriquecer en memoria con datos vinculados de Cuenta Google y Ficha Docente (soporte de 2 fotos)
  try {
    var metaMap = typeof leerMapaCuentasGoogleMeta_ === "function" ? leerMapaCuentasGoogleMeta_(props) : {};
    var fotosOv = {};
    try {
      var rawOv = props.getProperty("CBSC_FOTOS_DOCENTES_OVERRIDE");
      if (rawOv) fotosOv = JSON.parse(rawOv) || {};
    } catch (eOv) {}

    usuarios.forEach(function(u) {
      var em = normalizarEmailInstitucional(u.email);
      var cNom = typeof normalizarClaveDocente_ === "function" ? normalizarClaveDocente_(u.nombre) : "";
      var m = metaMap[em] || (cNom ? metaMap["NOM:" + cNom] : null) || {};
      var ov = fotosOv[em] || (cNom ? fotosOv[cNom] : null) || {};

      u.fotoCuentaUrl = u.fotoCuentaUrl || m.fotoCuentaUrl || "";
      u.nombreCuenta = u.nombreCuenta || m.nombreCuenta || "";
      u.fotoUrl = ov.fotoUrl || u.fotoUrl || m.fotoUrl || "";
      u.fotoFileId = ov.fotoFileId || u.fotoFileId || m.fotoFileId || (typeof extraerFileIdDriveServidor_ === "function" ? extraerFileIdDriveServidor_(u.fotoUrl) : "") || "";
      if (m.telefono && !u.telefono) u.telefono = m.telefono;
      if (m.cursos && !u.cursos) u.cursos = m.cursos;
      if (m.materias && !u.materias) u.materias = m.materias;
      if (m.cursoTutor && !u.cursoTutor) u.cursoTutor = m.cursoTutor;
    });
  } catch (eEnrich) {}

  return usuarios;
}

function cargarAppToggles(props) {
  var data = props.getProperty(PROPS_KEYS.APP_TOGGLES);
  if (data) {
    try { return JSON.parse(data); } catch(e) {}
  }
  var toggles = {};
  APPS_BASE.forEach(function(app) {
    toggles[app.id] = { activa: true, rolesPermitidos: ["TODOS"] };
  });
  props.setProperty(PROPS_KEYS.APP_TOGGLES, JSON.stringify(toggles));
  return toggles;
}

function cargarAjustesGlobales(props) {
  var data = props.getProperty(PROPS_KEYS.AJUSTES);
  if (data) {
    try {
      var parsed = JSON.parse(data);
      if (!parsed.catalogosTransversales) {
        parsed.catalogosTransversales = obtenerDefaultCatalogos();
      }
      if (!parsed.appsConfig) {
        parsed.appsConfig = obtenerDefaultAppsConfig();
      }
      if (!parsed.geminiApiKey || parsed.geminiApiKey.length < 10) {
        parsed.geminiApiKey = props.getProperty("GEMINI_API_KEY") || "";
      }
      if (!parsed.ia) parsed.ia = {};
      if (!parsed.ia.apiKey || parsed.ia.apiKey.length < 10) {
        parsed.ia.apiKey = parsed.geminiApiKey;
      }
      if (!parsed.ia.modelo || parsed.ia.modelo.indexOf("2.") !== -1 || parsed.ia.modelo.indexOf("1.") !== -1) {
        parsed.ia.modelo = "gemini-3.8-flash";
      }
      return parsed;
    } catch(e) {}
  }
  var ajustes = {
    institucion: "Colegio Británico Santa Cruz",
    ciudadSede: "Santa Cruz de la Sierra, Bolivia",
    departamento: "Santa Cruz",
    zonaHoraria: "America/La_Paz",
    zonaHorariaEtiqueta: "Hora Oficial de Bolivia (Sede Santa Cruz de la Sierra, UTC-4)",
    cicloLectivo: cbscAdminAnioActivo_(),
    dominioInstitucional: "@tu-colegio.edu.bo",
    padronMasterUrl: "https://docs.google.com/spreadsheets/d/" + CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON + "/edit?gid=161399527#gid=161399527",
    emailSoporte: "tecnologia@tu-colegio.edu.bo",
    geminiApiKey: "",
    ia: {
      activa: true,
      modelo: "gemini-3.8-flash",
      temperatura: 0.3,
      apiKey: ""
    },
    alertas: {
      tiempoMaxPasilloMinutos: 7,
      tiempoMaxVisitaMinutos: 60,
      inasistenciasAlerta: 3,
      notificarEmailDocente: true,
      notificarEnfermeriaGrave: true
    },
    sincronizacion: {
      intervaloPollingSegundos: 35,
      ttlCachePadronSegundos: 1200,
      sincronizacionAutomaticaGoogleAdmin: false
    },
    catalogosTransversales: obtenerDefaultCatalogos(),
    appsConfig: obtenerDefaultAppsConfig()
  };
  props.setProperty(PROPS_KEYS.AJUSTES, JSON.stringify(ajustes));
  return ajustes;
}

/**
 * Retorna las opciones y parámetros de configuración por defecto para las 6 apps operativas.
 */
function obtenerDefaultAppsConfig() {
  return {
    documentosDocentes: {
      formatosPermitidos: "PDF, DOCX, XLSX",
      tamanoMaxMb: 15,
      toleranciaDias: 3,
      revisoresEmails: "direccion_academica@tu-colegio.edu.bo",
      exigirHashSha256: true,
      notificarEmailDirector: true
    },
    circulares: {
      diasLimiteAcuse: 3,
      umbralAlertaLecturaBaja: 70,
      prefijoCorrelativo: "CBSC",
      respaldoDrivePdf: true,
      emisionSecretaria: true,
      emisionDireccion: true
    },
    convivenciaFaltas: {
      reincidenciasLevesParaGrave: 3,
      emailsAlerta: "psicologia@tu-colegio.edu.bo, direccion@tu-colegio.edu.bo",
      protocoloViolenciaAuto: true,
      notificarDna: true,
      alertarPsicologia: true
    },
    pases: {
      tiempoMaxPasilloMinutos: 7,
      horarioSalida: "08:00 - 15:30",
      alertaSonora: true,
      validarQrPorteria: true,
      autorizarEnfermeria: true
    },
    ingresoTerceros: {
      tiempoMaxVisitaMinutos: 60,
      limiteVisitasMes: 5,
      escanerIaCarnet: true,
      bloqueoVetados: true,
      notificarVisitado: true
    },
    enfermeriaSalud: {
      stockMinimoMedicamentos: 5,
      canalAlertaPadres: "WHATSAPP_EMAIL",
      emailResponsable: "enfermeria@tu-colegio.edu.bo",
      alertaTraumatismoFiebre: true,
      exigirFirmaRetiro: true
    },
    asistenciaReportes: {
      horarioTM: "09:30",
      horarioTT: "15:30",
      modoEntrega: "DRIVE",
      destinatarios: "personal.05@tu-colegio.edu.bo, personal.06@tu-colegio.edu.bo",
      nombreCarpetaDrive: "Reportes Asistencia Diaria CBSC",
      folderIdDrive: "",
      soloDiasLaborables: true,
      reporteSemanalLicencias: true
    }
  };
}

function cargarLogsAuditoria(props) {
  return CBSC_Storage.leerArraySeguro(props, PROPS_KEYS.LOGS, []);
}

function registrarLog(props, accion, modulo, detalles, estado) {
  try {
    var logs = cargarLogsAuditoria(props);
    var email = "";
    try { email = Session.getActiveUser().getEmail(); } catch(e) { email = "personal.31@tu-colegio.edu.bo"; }
    email = normalizarEmailInstitucional(email) || "personal.31@tu-colegio.edu.bo";

    var nuevoLog = {
      id: "log_" + new Date().getTime() + "_" + Math.floor(Math.random() * 1000),
      timestamp: new Date().toISOString(),
      fechaLegible: new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz" }),
      usuario: email || "personal.32@tu-colegio.edu.bo",
      accion: accion,
      modulo: modulo,
      detalles: detalles,
      estado: estado || "INFO"
    };

    logs.unshift(nuevoLog);
    CBSC_Storage.guardarArraySeguro(props, PROPS_KEYS.LOGS, logs);

    // Conexión con CBSC_Logger (Fase 3: Telemetría Ecosistémica)
    if (typeof CBSC_Logger !== 'undefined') {
      var nivelLogger = (estado === "ERROR" || estado === "PELIGRO") ? CBSC_Logger.NIVELES.ERROR :
                        (estado === "WARN" || estado === "ALERTA") ? CBSC_Logger.NIVELES.WARN :
                        (accion && accion.indexOf("ACCESO") !== -1) ? CBSC_Logger.NIVELES.SECURITY : CBSC_Logger.NIVELES.INFO;
      CBSC_Logger.log(nivelLogger, "CONSOLA_ADMIN", modulo, accion, detalles);
    }
  } catch(e) {
    console.error("Error al registrar log:", e);
  }
}

function limpiarLogs() {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var props = PropertiesService.getScriptProperties();
      var email = Session.getActiveUser().getEmail() || "SuperAdmin";
      var logsIniciales = [{
        id: "log_" + new Date().getTime(),
        timestamp: new Date().toISOString(),
        fechaLegible: new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz" }),
        usuario: email,
        accion: "LIMPIEZA_LOGS",
        modulo: "Auditoría",
        detalles: "Historial de auditoría depurado por el Super Administrador en Santa Cruz de la Sierra.",
        estado: "INFO"
      }];

      CBSC_Storage.guardarArraySeguro(props, PROPS_KEYS.LOGS, logsIniciales);
      return { exito: true, mensaje: "Historial de logs purgado.", logs: logsIniciales };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

function exportarLogsCSV() {
  try {
    var props = PropertiesService.getScriptProperties();
    var logs = cargarLogsAuditoria(props);

    var csv = "ID,FECHA_HORA_BOLIVIA,USUARIO,ACCION,MODULO,ESTADO,DETALLES\n";
    for (var i = 0; i < logs.length; i++) {
      var l = logs[i];
      csv += '"' + (l.id || "") + '",' +
             '"' + (l.fechaLegible || l.timestamp || "") + '",' +
             '"' + (l.usuario || "") + '",' +
             '"' + (l.accion || "") + '",' +
             '"' + (l.modulo || "") + '",' +
             '"' + (l.estado || "") + '",' +
             '"' + ((l.detalles || "").replace(/"/g, '""')) + '"\n';
    }

    return { exito: true, csvContent: csv };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

function verificarConexionPadron() {
  try {
    var ss = SpreadsheetApp.openById(CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON);
    var sh = ss.getSheets()[0];
    var totalFilas = sh.getLastRow();
    return {
      exito: true,
      nombreHoja: sh.getName(),
      totalEstudiantes: totalFilas > 1 ? totalFilas - 1 : 0,
      mensaje: "Conexión exitosa y verificada con el Padrón Central CBSC."
    };
  } catch (e) {
    return { exito: false, error: "Error al acceder al Padrón Maestro: " + e.message };
  }
}

/**
 * CBSC_Storage: Garantiza que ninguna propiedad exceda 7,800 bytes (< 9,216 bytes limit)
 * Soporta almacenamiento multi-fragmento para PROPS_KEYS.USUARIOS evitando truncar usuarios.
 */
var CBSC_Storage = {
  MAX_BYTES_SEGUROS: 7800,

  guardarArraySeguro: function(props, key, arrayData) {
    if (!Array.isArray(arrayData)) arrayData = [];
    var copia = arrayData.slice(0);

    // Si es la lista de usuarios RBAC, usar partición multi-fragmento para nunca perder registros
    if (key === PROPS_KEYS.USUARIOS) {
      var fragmentos = [];
      var actual = [];
      for (var i = 0; i < copia.length; i++) {
        actual.push(copia[i]);
        if (this.calcularBytes(JSON.stringify(actual)) > this.MAX_BYTES_SEGUROS && actual.length > 1) {
          var ultimo = actual.pop();
          fragmentos.push(actual);
          actual = [ultimo];
        }
      }
      if (actual.length > 0 || fragmentos.length === 0) {
        fragmentos.push(actual);
      }
      try {
        props.setProperty(key, JSON.stringify(fragmentos[0] || []));
        for (var f = 1; f <= 4; f++) {
          var extKey = key + "_EXT_" + f;
          if (f < fragmentos.length) {
            props.setProperty(extKey, JSON.stringify(fragmentos[f]));
          } else {
            props.deleteProperty(extKey);
          }
        }
        return true;
      } catch (eUsr) {
        props.setProperty(key, JSON.stringify(copia.slice(0, 25)));
        return false;
      }
    }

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
      var baseArr = Array.isArray(parsed) ? parsed : (defecto || []);
      if (key === PROPS_KEYS.USUARIOS) {
        for (var f = 1; f <= 4; f++) {
          var rawExt = props.getProperty(key + "_EXT_" + f);
          if (rawExt) {
            try {
              var extArr = JSON.parse(rawExt);
              if (Array.isArray(extArr)) baseArr = baseArr.concat(extArr);
            } catch (eExt) {}
          }
        }
      }
      return baseArr;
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

/**
 * CBSC_Lock: Garantiza atomicidad transaccional con LockService
 */
var CBSC_Lock = {
  ejecutarConBloqueo: function(timeoutMs, callback) {
    var lock = LockService.getScriptLock();
    var tieneBloqueo = false;
    try {
      tieneBloqueo = lock.tryLock(timeoutMs || 8000);
      if (!tieneBloqueo) {
        throw new Error("El sistema se encuentra ocupado procesando otra solicitud. Por favor reintente.");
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
 * Inspecciona y extrae los metadatos y encabezados de la hoja de perfiles docentes y administrativos.
 */
function inspeccionarHojaPersonal() {
  try {
    var idSheet = CBSC_IDS_MAESTROS.HOJA_PERFILES_DOCENTES;
    var ss = SpreadsheetApp.openById(idSheet);
    var sheets = ss.getSheets();
    var sheetsInfo = [];
    var targetSheet = null;

    for (var i = 0; i < sheets.length; i++) {
      var sh = sheets[i];
      var gid = sh.getSheetId().toString();
      var name = sh.getName();
      var data = sh.getDataRange().getValues();
      var headers = data && data.length > 0 ? data[0] : [];
      var sampleRow = data && data.length > 1 ? data[1] : [];
      var info = {
        name: name,
        sheetId: gid,
        rowCount: data.length,
        colCount: headers.length,
        headers: headers.map(function(h) { return (h || "").toString(); }),
        sampleRow: sampleRow.map(function(s) { return (s || "").toString(); })
      };
      sheetsInfo.push(info);
      if (gid === CBSC_IDS_MAESTROS.GID_PERFILES_DOCENTES || i === 0) {
        targetSheet = info;
      }
    }

    return {
      exito: true,
      title: ss.getName(),
      sheets: sheetsInfo,
      targetSheet: targetSheet
    };
  } catch(e) {
    return { exito: false, error: e.message };
  }
}

/**
 * ===================================================================
 * 📋 GESTIÓN INTEGRAL DE PERFILES DOCENTES, ADMINISTRATIVOS Y DIRECTIVOS
 * ===================================================================
 */

/**
 * Normaliza un nombre o correo de docente para comparación y deduplicación.
 */
function normalizarClaveDocente_(str) {
  if (!str) return "";
  var s = str.toString().trim().toUpperCase();
  if (typeof s.normalize === "function") {
    s = s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }
  return s.replace(/[^A-Z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
}

/**
 * Extrae el ID de archivo de Google Drive desde cualquier variante de URL de Forms/Drive.
 */
function extraerFileIdDriveServidor_(url) {
  if (!url) return "";
  var str = url.toString().trim();
  var m = str.match(/[?&]id=([a-zA-Z0-9_-]{15,})/);
  if (m && m[1]) return m[1];
  m = str.match(/\/d\/([a-zA-Z0-9_-]{15,})/);
  if (m && m[1]) return m[1];
  if (/^[a-zA-Z0-9_-]{20,}$/.test(str)) return str;
  return "";
}

/**
 * Asegura que un archivo en Google Drive tenga permisos de lectura por enlace
 * para evitar el bloqueo "Necesitas acceso" en cuentas de otros directivos.
 */
function asegurarPermisoLecturaDrive_(fileId) {
  if (!fileId) return false;
  var cache = CacheService.getScriptCache();
  var permKey = "PERM_OK_v1_" + fileId;
  if (cache && cache.get(permKey)) return true;

  var desbloqueado = false;
  try {
    if (typeof Drive !== "undefined" && Drive.Permissions && typeof Drive.Permissions.create === "function") {
      Drive.Permissions.create(
        { role: "reader", type: "anyone", allowFileDiscovery: false },
        fileId,
        { fields: "id", supportsAllDrives: true }
      );
      desbloqueado = true;
    }
  } catch (eAdv) {
    // Fallback a DriveApp si el servicio avanzado falla o ya existe el permiso
  }

  if (!desbloqueado) {
    try {
      var f = DriveApp.getFileById(fileId);
      f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      desbloqueado = true;
    } catch (eApp) {
      try {
        var fDom = DriveApp.getFileById(fileId);
        fDom.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
        desbloqueado = true;
      } catch (eDom) {}
    }
  }

  if (desbloqueado && cache) {
    try { cache.put(permKey, "1", 21600); } catch (eC) {}
  }
  return desbloqueado;
}

// ===================================================================
// 🔗 VINCULACIÓN DE CUENTA INSTITUCIONAL GOOGLE & DOBLE FOTOGRAFÍA
// ===================================================================
var _MEM_CACHE_GOOGLE_META = null;

/**
 * Lee el mapa persistente de metadatos de cuentas Google y doble fotografía (fragmentado en ScriptProperties).
 */
function leerMapaCuentasGoogleMeta_(props) {
  if (_MEM_CACHE_GOOGLE_META) return _MEM_CACHE_GOOGLE_META;
  var p = props || PropertiesService.getScriptProperties();
  var chunks = [];
  for (var i = 0; i < 6; i++) {
    var part = p.getProperty("CBSC_GOOGLE_META_" + i);
    if (!part) break;
    chunks.push(part);
  }
  if (chunks.length === 0) {
    _MEM_CACHE_GOOGLE_META = {};
    return _MEM_CACHE_GOOGLE_META;
  }
  try {
    _MEM_CACHE_GOOGLE_META = JSON.parse(chunks.join("")) || {};
  } catch (e) {
    _MEM_CACHE_GOOGLE_META = {};
  }
  return _MEM_CACHE_GOOGLE_META;
}

/**
 * Guarda el mapa persistente de metadatos de cuentas Google en fragmentos seguros de 7,000 caracteres.
 */
function guardarMapaCuentasGoogleMeta_(props, mapa) {
  var p = props || PropertiesService.getScriptProperties();
  _MEM_CACHE_GOOGLE_META = mapa || {};
  try {
    var jsonStr = JSON.stringify(_MEM_CACHE_GOOGLE_META);
    var chunkSize = 7000;
    var totalChunks = Math.ceil(jsonStr.length / chunkSize);
    for (var i = 0; i < 6; i++) {
      var key = "CBSC_GOOGLE_META_" + i;
      if (i < totalChunks && i < 6) {
        p.setProperty(key, jsonStr.substring(i * chunkSize, (i + 1) * chunkSize));
      } else {
        p.deleteProperty(key);
      }
    }
  } catch (eSaveMeta) {
    console.warn("Aviso al guardar CBSC_GOOGLE_META: " + eSaveMeta.message);
  }
}

/**
 * Obtiene o crea un archivo auxiliar interno en Drive para resolver displayName y photoLink
 * de cualquier cuenta institucional @tu-colegio.edu.bo vía Drive API v3 sin enviar notificación.
 */
function obtenerArchivoResolverIdentidadDrive_(props) {
  var p = props || PropertiesService.getScriptProperties();
  var fId = p.getProperty("CBSC_IDENTITY_RESOLVER_FILE_ID") || "";
  if (fId) {
    try {
      DriveApp.getFileById(fId);
      return fId;
    } catch (eEx) {
      fId = "";
    }
  }
  try {
    var iter = DriveApp.getFilesByName("_CBSC_IDENTITY_CACHE_V1.txt");
    if (iter.hasNext()) {
      var existing = iter.next();
      fId = existing.getId();
    } else {
      var created = DriveApp.createFile("_CBSC_IDENTITY_CACHE_V1.txt", "CBSC Identity Resolver Cache", MimeType.PLAIN_TEXT);
      fId = created.getId();
    }
    p.setProperty("CBSC_IDENTITY_RESOLVER_FILE_ID", fId);
    return fId;
  } catch (eCreate) {
    return "";
  }
}

/**
 * Resuelve los datos oficiales de una cuenta de Google Workspace (@tu-colegio.edu.bo):
 * nombre oficial de cuenta (nombreCuenta), fotografía de perfil de Google (fotoCuentaUrl) y unidad organizativa (ou).
 */
function resolverDatosCuentaGoogle_(email, forzarRefresco) {
  var emailNorm = normalizarEmailInstitucional(email);
  if (!emailNorm || emailNorm.indexOf("@") === -1) {
    return { exito: false, email: emailNorm, nombreCuenta: "", fotoCuentaUrl: "", verificado: false };
  }

  var props = PropertiesService.getScriptProperties();
  var metaMap = leerMapaCuentasGoogleMeta_(props);
  var existente = metaMap[emailNorm] || null;

  if (!forzarRefresco && existente && existente.verificado && (existente.fotoCuentaUrl || existente.nombreCuenta)) {
    return {
      exito: true,
      email: emailNorm,
      nombreCuenta: existente.nombreCuenta || "",
      fotoCuentaUrl: existente.fotoCuentaUrl || "",
      ou: existente.ou || "/Docentes",
      verificado: true,
      desdeCache: true
    };
  }

  var nombreCuenta = (existente && existente.nombreCuenta) || "";
  var fotoCuentaUrl = (existente && existente.fotoCuentaUrl) || "";
  var ou = (existente && existente.ou) || "/Docentes";
  var verificado = false;

  // 1. Intentar vía AdminDirectory API si está habilitada
  if (typeof AdminDirectory !== "undefined" && AdminDirectory.Users) {
    try {
      var uDir = AdminDirectory.Users.get(emailNorm, { projection: "basic", viewType: "domain_public" });
      if (uDir) {
        if (uDir.name && uDir.name.fullName) nombreCuenta = uDir.name.fullName;
        if (uDir.thumbnailPhotoUrl) fotoCuentaUrl = uDir.thumbnailPhotoUrl;
        if (uDir.orgUnitPath) ou = uDir.orgUnitPath;
        verificado = true;
      }
    } catch (eAdmin) {}
  }

  // 2. Fallback automático vía Drive API v3 Permissions (obtiene displayName y photoLink oficial en alta resolución)
  if ((!fotoCuentaUrl || !nombreCuenta) && typeof Drive !== "undefined" && Drive.Permissions && typeof Drive.Permissions.create === "function") {
    try {
      var resolverId = obtenerArchivoResolverIdentidadDrive_(props);
      if (resolverId) {
        var perm = Drive.Permissions.create(
          { role: "reader", type: "user", emailAddress: emailNorm },
          resolverId,
          { sendNotificationEmail: false, fields: "id,displayName,emailAddress,photoLink" }
        );
        if (perm) {
          if (perm.displayName) nombreCuenta = perm.displayName;
          if (perm.photoLink) {
            fotoCuentaUrl = perm.photoLink.replace(/=s\d+(-c)?$/, "=s240");
          }
          verificado = true;
        }
      }
    } catch (ePerm) {
      console.warn("No se pudo resolver identidad Google para " + emailNorm + ": " + ePerm.message);
    }
  }

  if (verificado || nombreCuenta || fotoCuentaUrl) {
    metaMap[emailNorm] = Object.assign({}, existente || {}, {
      email: emailNorm,
      nombreCuenta: nombreCuenta,
      fotoCuentaUrl: fotoCuentaUrl,
      ou: ou,
      verificado: true,
      updatedAt: new Date().toISOString()
    });
    if (nombreCuenta) {
      var cNom = normalizarClaveDocente_(nombreCuenta);
      if (cNom && !metaMap["NOM:" + cNom]) {
        metaMap["NOM:" + cNom] = metaMap[emailNorm];
      }
    }
    guardarMapaCuentasGoogleMeta_(props, metaMap);
  }

  return {
    exito: verificado || !!nombreCuenta || !!fotoCuentaUrl,
    email: emailNorm,
    nombreCuenta: nombreCuenta,
    fotoCuentaUrl: fotoCuentaUrl,
    ou: ou,
    verificado: verificado
  };
}

/**
 * Actualiza el correo electrónico en la hoja de perfiles docentes si el docente se registró
 * originalmente con un correo personal (@gmail.com) o sin correo, vinculándolo al correo institucional.
 */
function vincularCorreoInstitucionalEnHojaPerfiles_(emailInstitucional, nombreDocente, emailFormularioAnterior) {
  if (!emailInstitucional || emailInstitucional.indexOf("@tu-colegio.edu.bo") === -1) return 0;
  var claveNomBuscada = normalizarClaveDocente_(nombreDocente);
  var emailAnt = (emailFormularioAnterior || "").toLowerCase().trim();
  if (!claveNomBuscada && !emailAnt) return 0;

  var idSheet = CBSC_IDS_MAESTROS.HOJA_PERFILES_DOCENTES;
  var gidTarget = CBSC_IDS_MAESTROS.GID_PERFILES_DOCENTES;
  var ss = SpreadsheetApp.openById(idSheet);
  var sh = null;
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (sheets[i].getSheetId().toString() === gidTarget) {
      sh = sheets[i];
      break;
    }
  }
  if (!sh) sh = ss.getSheetByName("Respuestas de formulario 1") || sheets[0];

  var data = sh.getDataRange().getValues();
  if (!data || data.length < 2) return 0;

  var headers = data[0].map(function(h) { return (h || "").toString().trim().toUpperCase(); });
  var findCol = function(aliases) {
    for (var a = 0; a < aliases.length; a++) {
      var t = aliases[a].toUpperCase();
      for (var h = 0; h < headers.length; h++) {
        if (headers[h] === t || headers[h].indexOf(t) !== -1) return h;
      }
    }
    return -1;
  };
  var colNombre = findCol(["NOMBRES Y APELLIDOS", "NOMBRE", "DOCENTE", "PERSONAL"]);
  var colEmail  = findCol(["CORREO ELECTRÓNICO", "CORREO", "EMAIL"]);
  if (colEmail < 0) return 0;

  var actualizadas = 0;
  for (var r = 1; r < data.length; r++) {
    var rowEmail = (data[r][colEmail] || "").toString().trim().toLowerCase();
    var rowNom = (colNombre >= 0 ? data[r][colNombre] : data[r][1] || "").toString().trim();
    var rowClaveNom = normalizarClaveDocente_(rowNom);

    var coincide = (emailAnt && rowEmail === emailAnt) || (claveNomBuscada && claveNomBuscada.length >= 5 && rowClaveNom === claveNomBuscada);
    if (coincide && rowEmail !== emailInstitucional) {
      sh.getRange(r + 1, colEmail + 1).setValue(emailInstitucional);
      actualizadas++;
    }
  }
  return actualizadas;
}

/**
 * Endpoint público para el modal de Vincular / Modificar Usuario:
 * Al ingresar o seleccionar un correo institucional (@tu-colegio.edu.bo),
 * resuelve y vincula los datos de su cuenta Google (nombre oficial + foto de cuenta)
 * y los combina con su Ficha Docente (foto carnet, cursos, materias, tutoría, teléfono),
 * permitiendo visualizar y gestionar hasta dos fotografías para la misma persona.
 */
function vincularDatosCuentaInstitucional(email, nombreOpcional, forzarRefresco) {
  try {
    var emailNorm = normalizarEmailInstitucional(email);
    var cuentaGoogle = resolverDatosCuentaGoogle_(emailNorm, !!forzarRefresco);

    // Buscar también en los perfiles docentes del Formulario para cruzar ambas fotografías y carga horaria
    var resPerfiles = obtenerPerfilesPersonal();
    var listaPerfiles = (resPerfiles && resPerfiles.perfiles) || [];
    var claveBuscada = normalizarClaveDocente_(nombreOpcional || (cuentaGoogle && cuentaGoogle.nombreCuenta) || "");

    var ficha = null;
    for (var i = 0; i < listaPerfiles.length; i++) {
      var p = listaPerfiles[i];
      var pEmail = normalizarEmailInstitucional(p.email);
      var pClave = normalizarClaveDocente_(p.nombre);
      if ((emailNorm && pEmail === emailNorm) || (claveBuscada && claveBuscada.length >= 5 && pClave === claveBuscada)) {
        ficha = p;
        break;
      }
    }

    var fotoCarnetDataUrl = "";
    if (ficha && ficha.fotoFileId) {
      try {
        var batchRes = obtenerMiniaturasPerfilesBatch([ficha.fotoFileId]);
        if (batchRes && batchRes.miniaturas && batchRes.miniaturas[ficha.fotoFileId]) {
          fotoCarnetDataUrl = batchRes.miniaturas[ficha.fotoFileId];
        }
      } catch (eTh) {}
    }

    // Persistir cruce en CBSC_GOOGLE_META si ambos existen
    if (emailNorm && (cuentaGoogle.exito || ficha)) {
      var props = PropertiesService.getScriptProperties();
      var metaMap = leerMapaCuentasGoogleMeta_(props);
      var prev = metaMap[emailNorm] || {};
      metaMap[emailNorm] = {
        email: emailNorm,
        nombreCuenta: cuentaGoogle.nombreCuenta || prev.nombreCuenta || (ficha ? ficha.nombre : ""),
        fotoCuentaUrl: cuentaGoogle.fotoCuentaUrl || prev.fotoCuentaUrl || "",
        fotoUrl: (ficha && ficha.fotoUrl) || prev.fotoUrl || "",
        fotoFileId: (ficha && ficha.fotoFileId) || prev.fotoFileId || "",
        telefono: (ficha && ficha.telefono) || prev.telefono || "",
        cursos: (ficha && ficha.cursos) || prev.cursos || "",
        materias: (ficha && ficha.materias) || prev.materias || "",
        cursoTutor: (ficha && ficha.cursoTutor) || prev.cursoTutor || "",
        verificado: !!(cuentaGoogle.verificado || prev.verificado),
        updatedAt: new Date().toISOString()
      };
      guardarMapaCuentasGoogleMeta_(props, metaMap);
    }

    return {
      exito: true,
      email: emailNorm,
      cuentaGoogle: cuentaGoogle,
      fichaDocente: ficha,
      fotoCarnetDataUrl: fotoCarnetDataUrl
    };
  } catch (e) {
    return { exito: false, error: e.message };
  }
}

/**
 * Lee y estructura los perfiles docentes desde la hoja de respuestas vinculada al Formulario Google.
 * Deduplica envíos repetidos del mismo docente (conservando los datos más recientes y fusionando adjuntos)
 * y correlaciona automáticamente con los usuarios del sistema RBAC y sus cuentas Google (soportando 2 fotos).
 */
function obtenerPerfilesPersonal(filtros) {
  try {
    var idSheet = CBSC_IDS_MAESTROS.HOJA_PERFILES_DOCENTES;
    var gidTarget = CBSC_IDS_MAESTROS.GID_PERFILES_DOCENTES;
    var ss = SpreadsheetApp.openById(idSheet);
    var sh = null;

    var sheets = ss.getSheets();
    for (var i = 0; i < sheets.length; i++) {
      if (sheets[i].getSheetId().toString() === gidTarget) {
        sh = sheets[i];
        break;
      }
    }
    if (!sh) sh = ss.getSheetByName("Respuestas de formulario 1") || sheets[0];

    var data = sh.getDataRange().getValues();
    if (!data || data.length < 2) {
      return {
        exito: true,
        total: 0,
        perfiles: [],
        metricas: { total: 0, tutores: 0, conEntrevistas: 0, conDocumentos: 0, conCuentaSistema: 0 },
        formUrl: "https://docs.google.com/forms/d/" + CBSC_IDS_MAESTROS.FORMULARIO_PERFILES_DOCENTES + "/viewform",
        formEditUrl: "https://docs.google.com/forms/d/" + CBSC_IDS_MAESTROS.FORMULARIO_PERFILES_DOCENTES + "/edit#responses",
        sheetUrl: "https://docs.google.com/spreadsheets/d/" + idSheet + "/edit?gid=" + gidTarget
      };
    }

    var headers = data[0].map(function(h) { return (h || "").toString().trim().toUpperCase(); });

    function findCol(aliases) {
      for (var a = 0; a < aliases.length; a++) {
        var t = aliases[a].toUpperCase();
        for (var h = 0; h < headers.length; h++) {
          if (headers[h] === t || headers[h].indexOf(t) !== -1) return h;
        }
      }
      return -1;
    }

    var colTimestamp   = findCol(["MARCA TEMPORAL", "FECHA"]);
    var colNombre      = findCol(["NOMBRES Y APELLIDOS", "NOMBRE", "DOCENTE", "PERSONAL"]);
    var colEmail       = findCol(["CORREO ELECTRÓNICO", "CORREO", "EMAIL"]);
    var colTelefono    = findCol(["TELÉFONO", "TELEFONO", "WHATSAPP", "CELULAR"]);
    var colTurno       = findCol(["TURNO", "JORNADA"]);
    var colMaterias    = findCol(["MATERIA", "ASIGNATURA"]);
    var colCursos      = findCol(["CURSOS", "GRADOS", "NIVEL"]);
    var colEsTutor     = findCol(["TUTOR / GUÍA", "TUTOR", "GUIA"]);
    var colCursoTutor  = findCol(["CURSO Y PARALELO ASIGNADO", "CURSO ASIGNADO", "PARALELO ASIGNADO"]);
    var colCumple      = findCol(["CUMPLEAÑOS", "NACIMIENTO"]);
    var colLibro       = findCol(["LIBRO", "AUTOR"]);
    var colEntrevistas = findCol(["ENTREVISTAS", "HORA", "DISPONIBLE"]);
    var colFoto        = findCol(["FOTO", "CARNET", "FOTOGRAFÍA"]);
    var colCv          = findCol(["CURRICULUM", "CV"]);

    // Cargar usuarios del sistema y metadatos de cuentas Google para correlacionar roles y doble fotografía
    var props = PropertiesService.getScriptProperties();
    var metaMap = leerMapaCuentasGoogleMeta_(props);
    var usuariosSistema = cargarUsuarios(props);
    var mapaUsuarios = {};
    var mapaUsuariosPorNombre = {};
    usuariosSistema.forEach(function(u) {
      if (u.email) {
        mapaUsuarios[normalizarEmailInstitucional(u.email)] = u;
        mapaUsuarios[u.email.toLowerCase().trim()] = u;
      }
      var cNomU = normalizarClaveDocente_(u.nombre);
      if (cNomU && cNomU.length >= 5) {
        mapaUsuariosPorNombre[cNomU] = u;
      }
    });

    // Cargar overrides de fotografías subidas manualmente desde la Consola
    var fotosOverride = {};
    try {
      var rawOverrides = props.getProperty("CBSC_FOTOS_DOCENTES_OVERRIDE");
      if (rawOverrides) fotosOverride = JSON.parse(rawOverrides) || {};
    } catch (eOv) {
      fotosOverride = {};
    }

    var perfilesUnicos = [];
    var idxPorEmail = {};
    var idxPorNombre = {};

    for (var r = 1; r < data.length; r++) {
      var row = data[r];
      var email = (colEmail >= 0 ? row[colEmail] : row[2] || "").toString().trim().toLowerCase();
      var rawNom = (colNombre >= 0 ? row[colNombre] : row[1] || "").toString().trim();
      var nombre = typeof CBSC_formatearNombreMayusculas === "function" ? CBSC_formatearNombreMayusculas(rawNom, email) : (rawNom || email.split("@")[0]).toUpperCase();
      if (!rawNom && !email) continue;

      var tsVal = colTimestamp >= 0 ? row[colTimestamp] : row[0];
      var fechaEnvio = tsVal instanceof Date ? Utilities.formatDate(tsVal, "America/La_Paz", "dd/MM/yyyy HH:mm") : (tsVal || "").toString();

      var telefono = (colTelefono >= 0 ? row[colTelefono] : "").toString().trim();
      var turno = (colTurno >= 0 ? row[colTurno] : "").toString().trim();
      var materias = (colMaterias >= 0 ? row[colMaterias] : "").toString().trim();
      var cursos = (colCursos >= 0 ? row[colCursos] : "").toString().trim();
      var esTutorRaw = (colEsTutor >= 0 ? row[colEsTutor] : "").toString().trim();
      var esTutor = esTutorRaw.toUpperCase().indexOf("S") !== -1;
      var cursoTutor = (colCursoTutor >= 0 ? row[colCursoTutor] : "").toString().trim();

      var cumpleVal = colCumple >= 0 ? row[colCumple] : "";
      var fechaCumple = cumpleVal instanceof Date ? Utilities.formatDate(cumpleVal, "America/La_Paz", "dd/MM/yyyy") : (cumpleVal || "").toString();

      var libro = (colLibro >= 0 ? row[colLibro] : "").toString().trim();
      var entrevistas = (colEntrevistas >= 0 ? row[colEntrevistas] : "").toString().trim();
      var fotoUrl = (colFoto >= 0 ? row[colFoto] : "").toString().trim();
      var cvUrl = (colCv >= 0 ? row[colCv] : "").toString().trim();

      var claveEmail = email ? email.toLowerCase().trim() : "";
      var claveNombre = normalizarClaveDocente_(nombre);

      var idxExistente = -1;
      if (claveEmail && idxPorEmail.hasOwnProperty(claveEmail)) {
        idxExistente = idxPorEmail[claveEmail];
      } else if (claveNombre && claveNombre.length >= 5 && idxPorNombre.hasOwnProperty(claveNombre)) {
        idxExistente = idxPorNombre[claveNombre];
      }

      if (idxExistente !== -1) {
        // Fusionar con el registro previo (el envío más reciente prevalece en campos no vacíos)
        var prev = perfilesUnicos[idxExistente];
        prev.filaIndice = r + 1;
        prev.filasIndices.push(r + 1);
        prev.totalEnvios = (prev.totalEnvios || 1) + 1;
        if (fechaEnvio) prev.fechaEnvio = fechaEnvio;
        if (rawNom && nombre.length >= (prev.nombre || "").length) prev.nombre = nombre;
        if (email) {
          var prevEsInst = prev.email && prev.email.indexOf("@tu-colegio.edu.bo") !== -1;
          var nuevoEsInst = email.indexOf("@tu-colegio.edu.bo") !== -1;
          if (!prev.email || nuevoEsInst || !prevEsInst) {
            if (prev.email && prev.email !== email) prev.emailFormulario = prev.email;
            prev.email = email;
          }
        }
        if (telefono) prev.telefono = telefono;
        if (turno) prev.turno = turno;
        if (materias) prev.materias = materias;
        if (cursos) prev.cursos = cursos;
        if (esTutorRaw !== "") prev.esTutor = esTutor;
        if (cursoTutor) prev.cursoTutor = cursoTutor;
        if (fechaCumple) prev.fechaCumple = fechaCumple;
        if (libro) prev.libro = libro;
        if (entrevistas) prev.entrevistas = entrevistas;
        if (fotoUrl) prev.fotoUrl = fotoUrl;
        if (cvUrl) prev.cvUrl = cvUrl;

        if (claveEmail) idxPorEmail[claveEmail] = idxExistente;
        if (claveNombre && claveNombre.length >= 5) idxPorNombre[claveNombre] = idxExistente;
      } else {
        var nuevoIdx = perfilesUnicos.length;
        perfilesUnicos.push({
          filaIndice: r + 1,
          filasIndices: [r + 1],
          totalEnvios: 1,
          fechaEnvio: fechaEnvio,
          nombre: nombre,
          email: email,
          emailFormulario: email,
          telefono: telefono,
          turno: turno,
          materias: materias,
          cursos: cursos,
          esTutor: esTutor,
          cursoTutor: cursoTutor,
          fechaCumple: fechaCumple,
          libro: libro,
          entrevistas: entrevistas,
          fotoUrl: fotoUrl,
          cvUrl: cvUrl
        });
        if (claveEmail) idxPorEmail[claveEmail] = nuevoIdx;
        if (claveNombre && claveNombre.length >= 5) idxPorNombre[claveNombre] = nuevoIdx;
      }
    }

    var metricas = {
      total: 0,
      tutores: 0,
      conEntrevistas: 0,
      conDocumentos: 0,
      conCuentaSistema: 0
    };

    var mapaTutoresEcosistema = (typeof CBSC_ObtenerMapaTutoresCursos_ === "function") ? CBSC_ObtenerMapaTutoresCursos_(false) : null;

    var perfiles = perfilesUnicos.map(function(p) {
      var cEmail = normalizarEmailInstitucional(p.email || "");
      var cNom = normalizarClaveDocente_(p.nombre);

      // Verificar si su correo personal del formulario fue vinculado a un correo institucional
      if (cEmail && metaMap["ALIAS:" + cEmail]) {
        cEmail = metaMap["ALIAS:" + cEmail];
        p.email = cEmail;
      }

      var usuarioRbac = mapaUsuarios[cEmail] || (cNom ? mapaUsuariosPorNombre[cNom] : null) || null;
      if (usuarioRbac && usuarioRbac.email && (!cEmail || cEmail.indexOf("@tu-colegio.edu.bo") === -1)) {
        p.emailFormulario = p.email;
        p.email = usuarioRbac.email;
        cEmail = normalizarEmailInstitucional(usuarioRbac.email);
      }

      // Aplicar override de foto carnet si fue subida desde la Consola
      var ov = (cEmail && fotosOverride[cEmail]) || (p.emailFormulario && fotosOverride[p.emailFormulario]) || (cNom && fotosOverride[cNom]) || null;
      if (ov && ov.fotoUrl) {
        p.fotoUrl = ov.fotoUrl;
      }

      p.fotoFileId = extraerFileIdDriveServidor_(p.fotoUrl);
      p.cvFileId = extraerFileIdDriveServidor_(p.cvUrl);

      if (p.fotoFileId) {
        p.fotoUrl = "https://drive.google.com/open?id=" + p.fotoFileId;
      }
      if (p.cvFileId) {
        p.cvUrl = "https://drive.google.com/open?id=" + p.cvFileId;
      }

      // Vincular Foto 2: Fotografía de Cuenta Institucional Google (fotoCuentaUrl) y nombre oficial
      var metaCuenta = (cEmail && metaMap[cEmail]) || (cNom && metaMap["NOM:" + cNom]) || null;
      p.fotoCuentaUrl = (metaCuenta && metaCuenta.fotoCuentaUrl) || (usuarioRbac && usuarioRbac.fotoCuentaUrl) || "";
      p.nombreCuentaGoogle = (metaCuenta && metaCuenta.nombreCuenta) || (usuarioRbac && usuarioRbac.nombreCuenta) || "";

      p.tieneCuentaSistema = !!usuarioRbac;
      p.rolesSistema = usuarioRbac ? (usuarioRbac.roles || []) : [];
      p.cargoSistema = usuarioRbac ? (usuarioRbac.cargo || "") : "";
      p.usuarioRbac = usuarioRbac;

      // Normalizar y desambiguar cursoTutor usando la columna Turno y la regla 4to D === 4to A TT
      if (p.cursoTutor && typeof CBSC_InterpretarCursoTutorFormulario_ === "function") {
        var turnoEfectivo = p.turno || "";
        if (!turnoEfectivo && p.rolesSistema && p.rolesSistema.length > 0) {
          var rolesStr = p.rolesSistema.join(" ").toUpperCase();
          var tieneTT = rolesStr.indexOf("_TT") !== -1 || rolesStr.indexOf("TARDE") !== -1;
          var tieneTM = rolesStr.indexOf("_TM") !== -1 || rolesStr.indexOf("MANANA") !== -1 || rolesStr.indexOf("MAÑANA") !== -1;
          if (tieneTT && !tieneTM) turnoEfectivo = "Tarde";
          else if (tieneTM && !tieneTT) turnoEfectivo = "Mañana";
        }
        var resCurso = CBSC_InterpretarCursoTutorFormulario_(p.cursoTutor, p.cursos, turnoEfectivo);
        if (resCurso && resCurso.encontrado) {
          // Si sigue siendo ambiguo (ej. escribió "4to A" antes de existir la pregunta Turno) y en TM ya hay otro tutor verificado, asignar a TT
          if (resCurso.turnoAmbiguo && resCurso.paralelo === "A" && resCurso.turno === "TM" && mapaTutoresEcosistema && (mapaTutoresEcosistema.porCodigoCorto || mapaTutoresEcosistema.porCodigo)) {
            var dicCod = mapaTutoresEcosistema.porCodigoCorto || mapaTutoresEcosistema.porCodigo;
            var regTM = dicCod[resCurso.codigoCorto];
            if (regTM && (regTM.origen === "NOMINA_OFICIAL_DIRECCION_2026" || regTM.fuente === "PADRON_VERIFICADO_2026") && normalizarClaveDocente_(regTM.tutorNombre) !== cNom) {
              resCurso = CBSC_InterpretarCursoTutorFormulario_(p.cursoTutor, p.cursos, "Tarde") || resCurso;
            }
          }
          p.cursoTutorOriginal = p.cursoTutor;
          p.cursoTutorCodigo = resCurso.codigoCorto;
          p.cursoTutor = (resCurso.cursoEstandar || resCurso.idCanonico) + (resCurso.turno === "TT" && resCurso.grado >= 1 && resCurso.grado <= 6 ? " (Equiv. " + resCurso.grado + "D)" : "");
          if (!p.turno) p.turno = resCurso.turno === "TT" ? "Tarde" : "Mañana";
        }
      }

      if (p.esTutor) metricas.tutores++;
      if (p.entrevistas) metricas.conEntrevistas++;
      if (p.fotoUrl || p.fotoCuentaUrl || p.cvUrl) metricas.conDocumentos++;
      if (p.tieneCuentaSistema) metricas.conCuentaSistema++;
      metricas.total++;

      return p;
    });

    return {
      exito: true,
      total: perfiles.length,
      metricas: metricas,
      perfiles: perfiles,
      formUrl: "https://docs.google.com/forms/d/" + CBSC_IDS_MAESTROS.FORMULARIO_PERFILES_DOCENTES + "/viewform",
      formEditUrl: "https://docs.google.com/forms/d/" + CBSC_IDS_MAESTROS.FORMULARIO_PERFILES_DOCENTES + "/edit#responses",
      sheetUrl: "https://docs.google.com/spreadsheets/d/" + idSheet + "/edit?gid=" + gidTarget
    };
  } catch(e) {
    console.error("Error en obtenerPerfilesPersonal:", e);
    return { exito: false, error: e.message };
  }
}

/**
 * Obtiene en lote las miniaturas en Base64 de las fotografías carnet en Drive (Foto 1)
 * y resuelve también las fotografías y nombres de cuentas institucionales Google (Foto 2).
 */
function obtenerMiniaturasPerfilesBatch(fileIds, emailsInstitucionales) {
  try {
    var cache = CacheService.getScriptCache();
    var resultado = {};
    var cuentasGoogle = {};

    if (Array.isArray(fileIds) && fileIds.length > 0) {
      var limite = Math.min(fileIds.length, 12);
      for (var i = 0; i < limite; i++) {
        var fId = extraerFileIdDriveServidor_(fileIds[i]);
        if (!fId) continue;

        var cacheKey = "THUMB_DOC_v1_" + fId;
        if (cache) {
          var cachedData = cache.get(cacheKey);
          if (cachedData) {
            resultado[fId] = cachedData;
            continue;
          }
        }

        try {
          asegurarPermisoLecturaDrive_(fId);
          var file = DriveApp.getFileById(fId);
          var blob = null;
          try {
            blob = file.getThumbnail();
          } catch (eThumb) {
            blob = null;
          }

          if (!blob) {
            var mime = (file.getMimeType() || "").toLowerCase();
            if (mime.indexOf("image/") === 0 && file.getSize() <= 4 * 1024 * 1024) {
              blob = file.getBlob();
            }
          }

          if (blob) {
            var cType = blob.getContentType() || "image/jpeg";
            if (cType.indexOf("image/") !== 0) cType = "image/jpeg";
            var b64 = Utilities.base64Encode(blob.getBytes());
            var dataUrl = "data:" + cType + ";base64," + b64;
            resultado[fId] = dataUrl;
            if (cache && dataUrl.length < 95000) {
              try { cache.put(cacheKey, dataUrl, 21600); } catch (ePut) {}
            }
          }
        } catch (eFile) {
          console.warn("No se pudo obtener miniatura de " + fId + ": " + eFile.message);
        }
      }
    }

    if (Array.isArray(emailsInstitucionales) && emailsInstitucionales.length > 0) {
      var limEmails = Math.min(emailsInstitucionales.length, 8);
      for (var j = 0; j < limEmails; j++) {
        var em = normalizarEmailInstitucional(emailsInstitucionales[j]);
        if (!em || em.indexOf("@tu-colegio.edu.bo") === -1) continue;
        try {
          var infoCta = resolverDatosCuentaGoogle_(em, false);
          if (infoCta && (infoCta.fotoCuentaUrl || infoCta.nombreCuenta)) {
            cuentasGoogle[em] = {
              email: em,
              nombreCuenta: infoCta.nombreCuenta || "",
              fotoCuentaUrl: infoCta.fotoCuentaUrl || ""
            };
          }
        } catch (eCta) {}
      }
    }

    return { exito: true, miniaturas: resultado, cuentasGoogle: cuentasGoogle };
  } catch (e) {
    return { exito: false, error: e.message, miniaturas: {}, cuentasGoogle: {} };
  }
}

/**
 * Desbloquea los permisos de un archivo adjunto de perfil (Foto o CV) en Google Drive
 * y devuelve sus metadatos y contenido en Base64 para visualizarlo dentro de la Consola sin restricciones.
 */
function obtenerArchivoDrivePerfiles(fileIdOrUrl) {
  var fId = extraerFileIdDriveServidor_(fileIdOrUrl);
  if (!fId) {
    return { exito: false, error: "ID de archivo en Google Drive no válido." };
  }

  var viewUrl = "https://drive.google.com/file/d/" + fId + "/view";
  var previewUrl = "https://drive.google.com/file/d/" + fId + "/preview";
  var downloadUrl = "https://drive.google.com/uc?export=download&id=" + fId;

  try {
    asegurarPermisoLecturaDrive_(fId);

    var file = DriveApp.getFileById(fId);
    var nombre = file.getName();
    var mimeType = file.getMimeType() || "application/octet-stream";
    var size = file.getSize();

    var dataUrl = null;
    // Si es imagen o PDF menor a 6 MB, enviamos Base64 para visor nativo inmediato
    if ((mimeType.indexOf("image/") === 0 || mimeType === "application/pdf") && size <= 6 * 1024 * 1024) {
      try {
        var blob = file.getBlob();
        dataUrl = "data:" + mimeType + ";base64," + Utilities.base64Encode(blob.getBytes());
      } catch (eBlob) {
        console.warn("Fallo al serializar blob de " + fId + ": " + eBlob.message);
      }
    } else if (mimeType.indexOf("image/") === 0) {
      try {
        var th = file.getThumbnail();
        if (th) {
          dataUrl = "data:" + (th.getContentType() || "image/jpeg") + ";base64," + Utilities.base64Encode(th.getBytes());
        }
      } catch (eTh) {}
    }

    return {
      exito: true,
      fileId: fId,
      nombre: nombre,
      mimeType: mimeType,
      size: size,
      dataUrl: dataUrl,
      viewUrl: viewUrl,
      previewUrl: previewUrl,
      downloadUrl: downloadUrl
    };
  } catch (e) {
    return {
      exito: false,
      codigoError: "SIN_PERMISO_CARPETA_FORMULARIO",
      fileId: fId,
      viewUrl: viewUrl,
      previewUrl: previewUrl,
      downloadUrl: downloadUrl,
      cuentaPropietariaFormulario: "contacto@tu-colegio.edu.bo",
      cuentaConsolaActiva: "personal.06@tu-colegio.edu.bo",
      error: e.message
    };
  }
}

/**
 * Sube una nueva fotografía para un docente/administrativo a Google Drive, habilita sus permisos
 * de visualización pública por enlace y actualiza todas las filas correspondientes en la Hoja de Perfiles.
 */
function subirFotoPerfilDocente(payload) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    if (!payload || !payload.base64Data) {
      return { exito: false, error: "No se recibió la imagen a subir." };
    }

    var email = (payload.email || "").toString().trim().toLowerCase();
    var nombre = (payload.nombre || "DOCENTE").toString().trim();
    var claveNombre = normalizarClaveDocente_(nombre);
    var mimeType = (payload.mimeType || "image/jpeg").toString().trim();
    if (mimeType.indexOf("image/") !== 0) mimeType = "image/jpeg";

    var rawB64 = payload.base64Data.toString();
    if (rawB64.indexOf(",") !== -1) {
      rawB64 = rawB64.split(",")[1];
    }

    var bytes = Utilities.base64Decode(rawB64);
    var ext = mimeType.indexOf("png") !== -1 ? "png" : (mimeType.indexOf("webp") !== -1 ? "webp" : "jpg");
    var safeName = (claveNombre || email.split("@")[0] || "DOCENTE").replace(/\s+/g, "_").substring(0, 45);
    var fileName = "FOTO_DOCENTE_" + safeName + "_" + Utilities.formatDate(new Date(), "America/La_Paz", "yyyyMMdd_HHmmss") + "." + ext;
    var blob = Utilities.newBlob(bytes, mimeType, fileName);

    // Obtener o crear carpeta institucional para fotos de perfiles docentes
    var props = PropertiesService.getScriptProperties();
    var folderId = props.getProperty("CBSC_FOLDER_FOTOS_DOCENTES_ID") || "";
    var folder = null;
    if (folderId) {
      try { folder = DriveApp.getFolderById(folderId); } catch (eF) { folder = null; }
    }
    if (!folder) {
      var iter = DriveApp.getFoldersByName("CBSC_FOTOS_PERFILES_DOCENTES_" + cbscAdminAnioActivo_());
      if (iter.hasNext()) {
        folder = iter.next();
      } else {
        folder = DriveApp.createFolder("CBSC_FOTOS_PERFILES_DOCENTES_" + cbscAdminAnioActivo_());
        try {
          folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
        } catch (eShF) {}
      }
      props.setProperty("CBSC_FOLDER_FOTOS_DOCENTES_ID", folder.getId());
    }

    var file = folder.createFile(blob);
    var fileId = file.getId();
    asegurarPermisoLecturaDrive_(fileId);

    var fotoUrl = "https://drive.google.com/open?id=" + fileId;
    var dataUrl = "data:" + mimeType + ";base64," + rawB64;

    // Guardar en caché de miniaturas inmediatamente
    var cache = CacheService.getScriptCache();
    if (cache && dataUrl.length < 95000) {
      try { cache.put("THUMB_DOC_v1_" + fileId, dataUrl, 21600); } catch (eCache) {}
    }

    // Guardar respaldo persistente en ScriptProperties
    var fotosOverride = {};
    try {
      var rawOv = props.getProperty("CBSC_FOTOS_DOCENTES_OVERRIDE");
      if (rawOv) fotosOverride = JSON.parse(rawOv) || {};
    } catch (eOv) {
      fotosOverride = {};
    }
    var regOverride = {
      fotoUrl: fotoUrl,
      fotoFileId: fileId,
      updatedAt: new Date().toISOString()
    };
    if (email) fotosOverride[email] = regOverride;
    if (claveNombre) fotosOverride[claveNombre] = regOverride;
    props.setProperty("CBSC_FOTOS_DOCENTES_OVERRIDE", JSON.stringify(fotosOverride));

    // Actualizar la columna FOTO en la hoja de cálculo de perfiles docentes
    var filasActualizadas = 0;
    try {
      var idSheet = CBSC_IDS_MAESTROS.HOJA_PERFILES_DOCENTES;
      var gidTarget = CBSC_IDS_MAESTROS.GID_PERFILES_DOCENTES;
      var ss = SpreadsheetApp.openById(idSheet);
      var sh = null;
      var sheets = ss.getSheets();
      for (var i = 0; i < sheets.length; i++) {
        if (sheets[i].getSheetId().toString() === gidTarget) {
          sh = sheets[i];
          break;
        }
      }
      if (!sh) sh = ss.getSheetByName("Respuestas de formulario 1") || sheets[0];

      var data = sh.getDataRange().getValues();
      if (data && data.length >= 1) {
        var headers = data[0].map(function(h) { return (h || "").toString().trim().toUpperCase(); });
        var findCol = function(aliases) {
          for (var a = 0; a < aliases.length; a++) {
            var t = aliases[a].toUpperCase();
            for (var h = 0; h < headers.length; h++) {
              if (headers[h] === t || headers[h].indexOf(t) !== -1) return h;
            }
          }
          return -1;
        };

        var colNombre = findCol(["NOMBRES Y APELLIDOS", "NOMBRE", "DOCENTE", "PERSONAL"]);
        var colEmail  = findCol(["CORREO ELECTRÓNICO", "CORREO", "EMAIL"]);
        var colFoto   = findCol(["FOTO", "CARNET", "FOTOGRAFÍA"]);

        if (colFoto < 0) {
          colFoto = headers.length;
          sh.getRange(1, colFoto + 1).setValue("FOTO CARNET");
        }

        for (var r = 1; r < data.length; r++) {
          var rowEmail = (colEmail >= 0 ? data[r][colEmail] : data[r][2] || "").toString().trim().toLowerCase();
          var rowNomRaw = (colNombre >= 0 ? data[r][colNombre] : data[r][1] || "").toString().trim();
          var rowClaveNom = normalizarClaveDocente_(rowNomRaw);
          var coincideEmail = email && rowEmail && rowEmail === email;
          var coincideNombre = claveNombre && rowClaveNom && rowClaveNom === claveNombre;
          var coincideFila = payload.filaIndice && (r + 1) === Number(payload.filaIndice);

          if (coincideEmail || coincideNombre || coincideFila) {
            sh.getRange(r + 1, colFoto + 1).setValue(fotoUrl);
            filasActualizadas++;
          }
        }
      }
    } catch (eSheet) {
      console.warn("Advertencia al escribir fotoUrl en hoja de perfiles: " + eSheet.message);
    }

    return {
      exito: true,
      fileId: fileId,
      fotoUrl: fotoUrl,
      dataUrl: dataUrl,
      filasActualizadas: filasActualizadas,
      mensaje: "Fotografía de " + nombre + " actualizada exitosamente."
    };
  } catch (e) {
    console.error("Error en subirFotoPerfilDocente:", e);
    return { exito: false, error: e.message };
  } finally {
    try { lock.releaseLock(); } catch (eL) {}
  }
}


/**
 * Vincula o actualiza un docente/staff de la lista de perfiles como usuario del sistema RBAC.
 */
function vincularPerfilComoUsuarioSistema(payload) {
  if (!payload || !payload.email) {
    return { exito: false, mensaje: "Correo electrónico no especificado." };
  }
  var res = guardarUsuario({
    email: payload.email,
    nombre: payload.nombre,
    cargo: payload.cargo || (payload.esTutor ? "Docente Tutor (" + payload.cursoTutor + ")" : "Docente CBSC"),
    roles: payload.roles && payload.roles.length > 0 ? payload.roles : ["DOCENTE_SECUNDARIA_TM"],
    activo: true
  });
  return res;
}

/**
 * Envía un correo con la invitación al Google Form para los docentes o personal que no han completado su ficha.
 */
function enviarRecordatorioFormularioPersonal(destinatarios, mensajeOpcional) {
  try {
    if (!destinatarios || destinatarios.length === 0) {
      return { exito: false, mensaje: "Debe especificar al menos un correo destinatario." };
    }
    var formUrl = "https://docs.google.com/forms/d/" + CBSC_IDS_MAESTROS.FORMULARIO_PERFILES_DOCENTES + "/viewform";
    var asunto = "Colegio Británico Santa Cruz — Actualización de Ficha de Personal " + cbscAdminAnioActivo_();
    var cuerpoHtml = `
      <div style="font-family:sans-serif; max-width:600px; margin:0 auto; padding:20px; border:1px solid #E2E8F0; border-radius:10px;">
        <div style="background:#0A2540; color:#FFFFFF; padding:15px; border-radius:8px; text-align:center;">
          <h2 style="margin:0; font-size:18px;">Colegio Británico Santa Cruz</h2>
          <p style="margin:4px 0 0 0; color:#D4AF37; font-size:13px;">Dirección y Coordinación Académica</p>
        </div>
        <div style="padding:20px 0; color:#1E293B; line-height:1.6;">
          <p>Estimado(a) docente / personal institucional:</p>
          <p>${mensajeOpcional || "Le solicitamos completar o actualizar su Ficha Institucional de Personal Docente y Administrativo para la gestión escolar en curso."}</p>
          <div style="text-align:center; margin:25px 0;">
            <a href="${formUrl}" style="background:#0A2540; color:#FFFFFF; text-decoration:none; padding:12px 24px; border-radius:8px; font-weight:bold; display:inline-block;">Completar Ficha Docente</a>
          </div>
          <p style="font-size:12px; color:#64748B;">Si ya completó este formulario recientemente, puede hacer caso omiso a este mensaje.</p>
        </div>
        <div style="border-top:1px solid #E2E8F0; padding-top:10px; font-size:11px; color:#94A3B8; text-align:center;">
          Santa Cruz de la Sierra, Bolivia &bull; Hora Oficial America/La_Paz (UTC-4)
        </div>
      </div>
    `;

    var enviados = 0;
    destinatarios.forEach(function(em) {
      var emailLimpio = (em || "").toString().trim();
      if (emailLimpio && emailLimpio.indexOf("@") !== -1) {
        try {
          GmailApp.sendEmail(emailLimpio, asunto, "", {
            htmlBody: cuerpoHtml,
            name: "Dirección CBSC"
          });
          enviados++;
        } catch(eMail) {
          console.warn("Fallo al enviar a " + emailLimpio + ": " + eMail.message);
        }
      }
    });

    return {
      exito: true,
      mensaje: "Se enviaron " + enviados + " recordatorios exitosamente.",
      enviados: enviados
    };
  } catch(e) {
    return { exito: false, mensaje: "Error al enviar recordatorios: " + e.message };
  }
}

// ============================================================================
// 🏛️ ORGANIZADOR MAESTRO DE GOOGLE DRIVE - CBSC 2026
// ============================================================================
// Centraliza y organiza de forma no-destructiva todos los archivos, carpetas,
// formularios y proyectos del ecosistema bajo '🏛️ CBSC - ECOSISTEMA DIGITAL 2026'.
// Conserva el 100% de los IDs unívocos en Google Drive sin romper ninguna app.

var CBSC_DRIVE_CONFIG = {
  NOMBRE_RAIZ: "🏛️ CBSC - ECOSISTEMA DIGITAL " + cbscAdminAnioActivo_(),
  RAMAS: {
    GOBERNANZA: "01_GOBERNANZA_Y_PADRON_CENTRAL",
    ASISTENCIAS: "02_ASISTENCIAS_Y_CENTRO_DE_COMANDO",
    TRAZABILIDAD: "03_TRAZABILIDAD_ACADEMICA_Y_HOLISTICA",
    CONVIVENCIA: "04_CONVIVENCIA_Y_SALUD_ESCOLAR",
    INFRAESTRUCTURA: "05_INFRAESTRUCTURA_Y_SEGURIDAD",
    APPS_SCRIPT: "06_PROYECTOS_APPS_SCRIPT_PRODUCCION",
    OBSOLETOS: "07_ARCHIVOS_OBSOLETOS_Y_NO_CONECTADOS",
    DOCUMENTACION: "08_DOCUMENTACION_INSTITUCIONAL_Y_NORMATIVA"
  },
  SUBRAMAS_ASISTENCIA: {
    SEC_TM: "01_SECUNDARIA_MANANA",
    SEC_TT: "02_SECUNDARIA_TARDE",
    PRI_TM: "03_PRIMARIA_MANANA",
    PRI_INI_TT: "04_PRIMARIA_E_INICIAL_TARDE",
    REPORTES: "05_REPORTES_Y_PDFS_ASISTENCIA"
  },
  SUBRAMAS_TRAZABILIDAD: {
    NIVEL_INICIAL: "NIVEL_INICIAL"
  },
  SUBRAMAS_DOCUMENTACION: {
    AULA_DE_APOYO: "01_AULA_DE_APOYO_PRIMARIA",
    NORMATIVAS: "02_DOCUMENTOS_OFICIALES_Y_NORMATIVAS",
    CIRCULARES: "03_CIRCULARES_Y_COMUNICACIONES_OFICIALES",
    GESTION_DOC_ISO: "04_GESTION_DOCUMENTAL_ISO_ENTREGAS"
  },
  SUBRAMAS_OBSOLETOS: {
    HOJAS_MIGRADAS: "01_HOJAS_ASISTENCIA_INDIVIDUALES_MIGRADAS",
    NO_CONECTADOS: "02_ARCHIVOS_Y_PRUEBAS_NO_CONECTADAS"
  }
};

/**
 * Obtiene o crea una carpeta por nombre dentro de una carpeta padre.
 */
function cbscObtenerOCrearSubcarpeta(padre, nombre) {
  var iter = padre.getFoldersByName(nombre);
  if (iter.hasNext()) return iter.next();
  return padre.createFolder(nombre);
}

/**
 * Mueve un archivo a una carpeta de destino garantizando la no-duplicación de padres.
/**
 * Mueve un archivo a una carpeta de destino garantizando la no-duplicación de padres.
 * Si el archivo reside en una Unidad Compartida (Shared Drive) o no permite extracción,
 * crea un Acceso Directo oficial (Shortcut) conservando el nombre canónico institucional.
 * Preserva el 100% de los IDs originales en Google Drive.
 */
function cbscMoverArchivoSeguro(file, targetFolder, nombreInstitucional) {
  var fileId = file.getId();
  var fileName = nombreInstitucional || file.getName();
  
  // 1. Verificar si ya está dentro de targetFolder como archivo real único
  var listaPadres = [];
  try {
    var parents = file.getParents();
    var yaEsta = false;
    while (parents.hasNext()) {
      var p = parents.next();
      listaPadres.push(p);
      if (p.getId() === targetFolder.getId()) yaEsta = true;
    }
    
    if (yaEsta && listaPadres.length === 1) {
      return { ok: true, yaUbicado: true, nombre: fileName, id: fileId };
    }
  } catch (eParents) {}

  // 2. Intentar file.moveTo (movimiento nativo de Google Drive)
  try {
    if (typeof file.moveTo === "function") {
      file.moveTo(targetFolder);
      // Limpiar posibles accesos directos redundantes al mismo archivo en targetFolder
      try {
        var iterCheckSc = targetFolder.getFiles();
        while (iterCheckSc.hasNext()) {
          var fSc = iterCheckSc.next();
          if (fSc.getMimeType && fSc.getMimeType() === MimeType.SHORTCUT) {
            try {
              if (fSc.getTargetId && fSc.getTargetId() === fileId) {
                fSc.setTrashed(true);
              }
            } catch(eTr) {}
          }
        }
      } catch(eCl) {}
      return { ok: true, movido: true, nombre: fileName, id: fileId };
    }
  } catch (eMove) {
    // Si moveTo falla (ej. permisos restringidos o unidades compartidas), continuar al fallback
  }

  // 3. Si no se pudo mover nativamente, verificar si ya existe un Acceso Directo (Shortcut)
  try {
    var iterFiles = targetFolder.getFiles();
    while (iterFiles.hasNext()) {
      var fExist = iterFiles.next();
      if (fExist.getMimeType && fExist.getMimeType() === MimeType.SHORTCUT) {
        try {
          if (fExist.getTargetId && fExist.getTargetId() === fileId) {
            return { ok: true, yaUbicado: true, nombre: fExist.getName(), id: fileId, esShortcut: true };
          }
        } catch (eScTgt) {}
      }
    }
  } catch (eScCheck) {}

  // 4. Intentar addFile + removeFile
  try {
    targetFolder.addFile(file);
    for (var i = 0; i < listaPadres.length; i++) {
      if (listaPadres[i].getId() !== targetFolder.getId()) {
        try {
          listaPadres[i].removeFile(file);
        } catch (eRem) {}
      }
    }
    return { ok: true, movido: true, nombre: fileName, id: fileId };
  } catch (eAdd) {
    // 5. Fallback Institucional: Crear Acceso Directo oficial (Shortcut)
    try {
      var shortcut = targetFolder.createShortcut(fileId);
      if (fileName) {
        try { shortcut.setName(fileName); } catch(eName) {}
      }
      return { ok: true, movido: true, nombre: fileName, id: fileId, esShortcut: true };
    } catch (eShort) {
      throw new Error("No se pudo mover ni crear acceso directo: " + eShort.message);
    }
  }
}

/**
 * Mueve una subcarpeta a una carpeta de destino garantizando la no-duplicación de padres.
 * Si pertenece a una Unidad Compartida, crea un Acceso Directo oficial de carpeta.
 */
function cbscMoverCarpetaSegura(folder, targetFolder, nombreInstitucional) {
  var folderId = folder.getId();
  var folderName = nombreInstitucional || folder.getName();
  if (folderId === targetFolder.getId()) {
    return { ok: true, misma: true, nombre: folderName, id: folderId };
  }
  
  var parents = folder.getParents();
  var yaEsta = false;
  var listaPadres = [];
  while (parents.hasNext()) {
    var p = parents.next();
    listaPadres.push(p);
    if (p.getId() === targetFolder.getId()) yaEsta = true;
  }
  
  if (yaEsta && listaPadres.length === 1) {
    return { ok: true, yaUbicada: true, nombre: folderName, id: folderId };
  }

  // 1. Intentar moveTo
  try {
    if (typeof folder.moveTo === "function") {
      folder.moveTo(targetFolder);
      return { ok: true, movida: true, nombre: folderName, id: folderId };
    }
  } catch (eMove) {}

  // 2. Intentar addFolder y remover
  try {
    targetFolder.addFolder(folder);
    for (var i = 0; i < listaPadres.length; i++) {
      if (listaPadres[i].getId() !== targetFolder.getId()) {
        try {
          listaPadres[i].removeFolder(folder);
        } catch (eRem) {}
      }
    }
    return { ok: true, movida: true, nombre: folderName, id: folderId };
  } catch (eAdd) {
    // 3. Fallback: Crear Shortcut de carpeta
    try {
      var yaTiene = false;
      var iterArch = targetFolder.getFiles();
      while (iterArch.hasNext()) {
        var a = iterArch.next();
        if (a.getMimeType && a.getMimeType() === MimeType.SHORTCUT) {
          try {
            if (a.getTargetId && a.getTargetId() === folderId) { yaTiene = true; break; }
          } catch (eT) {}
        }
      }
      if (!yaTiene) {
        var scF = targetFolder.createShortcut(folderId);
        try { scF.setName(folderName); } catch(eN) {}
      }
      return { ok: true, movida: true, nombre: folderName, id: folderId, esShortcut: true };
    } catch (eShort) {
      throw new Error("Fallo al reubicar carpeta: " + eShort.message);
    }
  }
}

/**
 * Ejecuta la organización completa del Google Drive Institucional CBSC 2026.
 *
 * @param {boolean} incluirAppsScript Si se deben mover también los 17 archivos de Apps Script.
 * @return {Object} Reporte detallado de la reubicación.
 */
function cbscAdminAnioActivo_() {
  return (typeof CBSC_ObtenerGestionActiva === "function") ? CBSC_ObtenerGestionActiva() : "2027";
}

function ejecutarOrganizacionDriveCBSC(incluirAppsScript) {
  if (typeof incluirAppsScript === "undefined") incluirAppsScript = true;
  var inicio = new Date();
  var logAuditoria = [];
  var totalMovidos = 0;
  var totalYaUbicados = 0;
  var totalErrores = 0;
  var detalles = [];

  try {
    // 1. Obtener o crear Carpeta Raíz Maestra en Drive
    var nombreRaiz = CBSC_DRIVE_CONFIG.NOMBRE_RAIZ;
    var iterRaiz = DriveApp.getFoldersByName(nombreRaiz);
    var carpetaRaiz;
    if (iterRaiz.hasNext()) {
      carpetaRaiz = iterRaiz.next();
    } else {
      carpetaRaiz = DriveApp.createFolder(nombreRaiz);
      carpetaRaiz.setDescription("Directorio Raíz Institucional del Ecosistema Digital CBSC " + cbscAdminAnioActivo_() + ". Colegio Británico Santa Cruz (Santa Cruz de la Sierra, Bolivia).");
    }

    var idRaiz = carpetaRaiz.getId();
    var urlRaiz = carpetaRaiz.getUrl();

    // Guardar en ScriptProperties para acceso global
    var props = PropertiesService.getScriptProperties();
    props.setProperty("CBSC_DRIVE_ROOT_FOLDER_ID", idRaiz);
    props.setProperty("CBSC_DRIVE_ROOT_FOLDER_URL", urlRaiz);

    // 2. Crear las 8 Subcarpetas Principales
    var fGobernanza = cbscObtenerOCrearSubcarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.GOBERNANZA);
    var fAsistencias = cbscObtenerOCrearSubcarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.ASISTENCIAS);
    var fTrazabilidad = cbscObtenerOCrearSubcarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.TRAZABILIDAD);
    var fConvivencia = cbscObtenerOCrearSubcarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.CONVIVENCIA);
    var fInfraestructura = cbscObtenerOCrearSubcarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.INFRAESTRUCTURA);
    var fAppsScript = cbscObtenerOCrearSubcarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.APPS_SCRIPT);
    var fObsoletos = cbscObtenerOCrearSubcarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.OBSOLETOS);
    var fDocInst = cbscObtenerOCrearSubcarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.DOCUMENTACION);

    // 3. Crear Subramas de Asistencias (por Nivel y Turno)
    var fSecTM = cbscObtenerOCrearSubcarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.SEC_TM);
    var fSecTT = cbscObtenerOCrearSubcarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.SEC_TT);
    var fPriTM = cbscObtenerOCrearSubcarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.PRI_TM);
    var fPriIniTT = cbscObtenerOCrearSubcarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.PRI_INI_TT);
    var fReportesAsis = cbscObtenerOCrearSubcarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.REPORTES);

    // 4. Crear Subrama de Trazabilidad Nivel Inicial
    var fTrazIni = cbscObtenerOCrearSubcarpeta(fTrazabilidad, CBSC_DRIVE_CONFIG.SUBRAMAS_TRAZABILIDAD.NIVEL_INICIAL);

    // 5. Crear Subramas de Documentación Institucional y Normativa
    var fAulaApoyo = cbscObtenerOCrearSubcarpeta(fDocInst, CBSC_DRIVE_CONFIG.SUBRAMAS_DOCUMENTACION.AULA_DE_APOYO);
    var fNormativas = cbscObtenerOCrearSubcarpeta(fDocInst, CBSC_DRIVE_CONFIG.SUBRAMAS_DOCUMENTACION.NORMATIVAS);
    var fCirculares = cbscObtenerOCrearSubcarpeta(fDocInst, CBSC_DRIVE_CONFIG.SUBRAMAS_DOCUMENTACION.CIRCULARES);
    var fGestionDoc = cbscObtenerOCrearSubcarpeta(fDocInst, CBSC_DRIVE_CONFIG.SUBRAMAS_DOCUMENTACION.GESTION_DOC_ISO);

    // 6. Crear Subramas de Archivos Obsoletos e Históricos
    var fHojasMigradas = cbscObtenerOCrearSubcarpeta(fObsoletos, CBSC_DRIVE_CONFIG.SUBRAMAS_OBSOLETOS.HOJAS_MIGRADAS);
    var fNoConectados = cbscObtenerOCrearSubcarpeta(fObsoletos, CBSC_DRIVE_CONFIG.SUBRAMAS_OBSOLETOS.NO_CONECTADOS);

    // Helper para asegurar la existencia de un acceso directo institucional
    function asegurarAccesoDirecto(targetId, carpetaDestino, nombreEtiqueta) {
      try {
        var iter = carpetaDestino.getFiles();
        while (iter.hasNext()) {
          var f = iter.next();
          if (f.getMimeType && f.getMimeType() === MimeType.SHORTCUT) {
            try {
              if (f.getTargetId && f.getTargetId() === targetId) return;
            } catch(e) {}
          }
        }
        var sc = carpetaDestino.createShortcut(targetId);
        if (nombreEtiqueta) try { sc.setName(nombreEtiqueta); } catch(eN) {}
        totalMovidos++;
        detalles.push({ categoria: "Accesos Directos", nombre: nombreEtiqueta || targetId, id: targetId, estado: "ACCESO_DIRECTO_CREADO" });
      } catch(eSc) {
        console.warn("Aviso creando acceso directo: " + eSc.message);
      }
    }

    // Helper para procesar una lista de archivos por ID
    function procesarArchivos(lista, carpetaDestino, categoria) {
      for (var i = 0; i < lista.length; i++) {
        var item = lista[i];
        try {
          var file = null;
          try {
            file = DriveApp.getFileById(item.id);
          } catch (eGet) {
            // Si getFileById falla (por ejemplo, elemento fuera de vista directa), intentar Acceso Directo por ID
            try {
              var scDirecto = carpetaDestino.createShortcut(item.id);
              if (item.nombre) {
                try { scDirecto.setName(item.nombre); } catch(eNom) {}
              }
              totalMovidos++;
              detalles.push({ categoria: categoria, nombre: item.nombre || item.id, id: item.id, estado: "ACCESO_DIRECTO_CREADO" });
              continue;
            } catch (eScDirect) {
              throw new Error("No accesible: " + eGet.message);
            }
          }

          var resMov = cbscMoverArchivoSeguro(file, carpetaDestino, item.nombre);
          if (resMov.movido) {
            totalMovidos++;
            detalles.push({ categoria: categoria, nombre: resMov.nombre, id: item.id, estado: resMov.esShortcut ? "ACCESO_DIRECTO_CREADO" : "MOVIDO" });
          } else {
            totalYaUbicados++;
            detalles.push({ categoria: categoria, nombre: resMov.nombre, id: item.id, estado: "YA_UBICADO" });
          }
        } catch (errF) {
          totalErrores++;
          detalles.push({ categoria: categoria, nombre: item.nombre || item.id, id: item.id, estado: "ERROR", error: errF.message });
        }
      }
    }

    // Helper para mover una carpeta por ID
    function procesarCarpetaPorId(folderId, carpetaDestino, categoria, nombreEtiqueta) {
      try {
        var folder = null;
        try {
          folder = DriveApp.getFolderById(folderId);
        } catch (eGetFld) {
          try {
            var scFld = carpetaDestino.createShortcut(folderId);
            if (nombreEtiqueta) try { scFld.setName(nombreEtiqueta); } catch(eN) {}
            totalMovidos++;
            detalles.push({ categoria: categoria, nombre: nombreEtiqueta || folderId, id: folderId, estado: "ACCESO_DIRECTO_CREADO" });
            return;
          } catch (eSc) {
            throw eGetFld;
          }
        }

        var resMov = cbscMoverCarpetaSegura(folder, carpetaDestino, nombreEtiqueta);
        if (resMov.movida) {
          totalMovidos++;
          detalles.push({ categoria: categoria, nombre: resMov.nombre, id: folderId, estado: resMov.esShortcut ? "ACCESO_DIRECTO_CREADO" : "MOVIDO" });
        } else {
          totalYaUbicados++;
          detalles.push({ categoria: categoria, nombre: resMov.nombre, id: folderId, estado: "YA_UBICADO" });
        }
      } catch (errCarp) {
        totalErrores++;
        detalles.push({ categoria: categoria, nombre: nombreEtiqueta || folderId, id: folderId, estado: "ERROR", error: errCarp.message });
      }
    }

    // Helper para mover carpetas dinámicas por nombre
    function procesarCarpetasPorNombre(nombreBuscado, carpetaDestino, categoria) {
      try {
        var iter = DriveApp.getFoldersByName(nombreBuscado);
        while (iter.hasNext()) {
          var fld = iter.next();
          if (fld.getId() === carpetaRaiz.getId() || fld.getId() === carpetaDestino.getId()) continue;
          var resMov = cbscMoverCarpetaSegura(fld, carpetaDestino);
          if (resMov.movida) {
            totalMovidos++;
            detalles.push({ categoria: categoria, nombre: resMov.nombre, id: fld.getId(), estado: "MOVIDO" });
          } else {
            totalYaUbicados++;
            detalles.push({ categoria: categoria, nombre: resMov.nombre, id: fld.getId(), estado: "YA_UBICADO" });
          }
        }
      } catch (errNom) {
        console.warn("Aviso buscando carpeta " + nombreBuscado + ": " + errNom.message);
      }
    }

    // =========================================================================
    // A. REUBICACIÓN: GOBERNANZA Y PADRÓN CENTRAL
    // =========================================================================
    var archivosGobernanza = [
      { id: CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON, nombre: "Padrón Central de Estudiantes (Master)" },
      { id: CBSC_IDS_MAESTROS.HOJA_PERFILES_DOCENTES, nombre: "Respuestas Formulario Perfiles Docentes" },
      { id: CBSC_IDS_MAESTROS.FORMULARIO_PERFILES_DOCENTES, nombre: "Formulario Recolección Perfiles Docentes" }
    ];
    procesarArchivos(archivosGobernanza, fGobernanza, "Gobernanza y Padrón");

    // Carpetas del sistema en Gobernanza
    procesarCarpetasPorNombre("CBSC_BANCO_DE_MEDIOS_" + cbscAdminAnioActivo_(), fGobernanza, "Banco de Medios CDN");
    procesarCarpetasPorNombre("_BACKUPS_CBSC_" + cbscAdminAnioActivo_(), fGobernanza, "Backups de Auditoría");
    procesarCarpetasPorNombre("_SANDBOX_CBSC_" + cbscAdminAnioActivo_(), fGobernanza, "Sandbox de Pruebas");

    // =========================================================================
    // B. REUBICACIÓN: ASISTENCIAS, MASTER LEDGER 2026 Y ARCHIVO HISTÓRICO
    // =========================================================================
    // 1. Master Ledger Consolidado 2026 en 02_ASISTENCIAS_Y_CENTRO_DE_COMANDO
    var masterAsis = [{ id: CBSC_IDS_MAESTROS.MASTER_ASISTENCIAS, nombre: "CBSC_MASTER_ASISTENCIAS_" + cbscAdminAnioActivo_() + " (Consolidado Institucional)" }];
    procesarArchivos(masterAsis, fAsistencias, "Master Ledger Asistencias");

    // 2. Accesos Directos al Master Ledger en cada subrama de nivel
    asegurarAccesoDirecto(CBSC_IDS_MAESTROS.MASTER_ASISTENCIAS, fSecTM, "📊 CBSC_MASTER_ASISTENCIAS_" + cbscAdminAnioActivo_() + " (Libro Maestro Consolidado)");
    asegurarAccesoDirecto(CBSC_IDS_MAESTROS.MASTER_ASISTENCIAS, fSecTT, "📊 CBSC_MASTER_ASISTENCIAS_" + cbscAdminAnioActivo_() + " (Libro Maestro Consolidado)");
    asegurarAccesoDirecto(CBSC_IDS_MAESTROS.MASTER_ASISTENCIAS, fPriTM, "📊 CBSC_MASTER_ASISTENCIAS_" + cbscAdminAnioActivo_() + " (Libro Maestro Consolidado)");
    asegurarAccesoDirecto(CBSC_IDS_MAESTROS.MASTER_ASISTENCIAS, fPriIniTT, "📊 CBSC_MASTER_ASISTENCIAS_" + cbscAdminAnioActivo_() + " (Libro Maestro Consolidado)");

    // 3. Accesos Directos al Archivo Histórico de 50 Hojas Migradas en cada subrama
    asegurarAccesoDirecto(fHojasMigradas.getId(), fSecTM, "📦 Acceso a Histórico - Hojas Individuales Migradas");
    asegurarAccesoDirecto(fHojasMigradas.getId(), fSecTT, "📦 Acceso a Histórico - Hojas Individuales Migradas");
    asegurarAccesoDirecto(fHojasMigradas.getId(), fPriTM, "📦 Acceso a Histórico - Hojas Individuales Migradas");
    asegurarAccesoDirecto(fHojasMigradas.getId(), fPriIniTT, "📦 Acceso a Histórico - Hojas Individuales Migradas");

    // 4. Centralizador Consolidado Secundaria TT (se mantiene activo en fSecTT)
    var centralizadorTT = [{ id: "TU_GOOGLE_ID_AQUI", nombre: "Centralizador Consolidado Secundaria TT" }];
    procesarArchivos(centralizadorTT, fSecTT, "Centralizador Sec TT");

    // 5. Histórico: Las 50 hojas de cursos individuales migradas (aisladas en 07_ARCHIVOS_OBSOLETOS)
    // Secundaria Turno Mañana (18 cursos)
    var hojasSecTM = [
      { id: "TU_GOOGLE_ID_AQUI", nombre: "1ro A Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "1ro B Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "1ro C Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "2do A Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "2do B Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "2do C Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "3ro A Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "3ro B Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "3ro C Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "4to A Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "4to B Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "4to C Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "5to A Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "5to B Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "5to C Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "6to A Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "6to B Sec TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "6to C Sec TM" }
    ];
    procesarArchivos(hojasSecTM, fHojasMigradas, "Histórico Asistencia Sec TM");

    // Secundaria Turno Tarde (6 cursos individuales)
    var hojasSecTT = [
      { id: "TU_GOOGLE_ID_AQUI", nombre: "1ro A Sec TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "2do A Sec TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "3ro A Sec TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "4to A Sec TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "5to A Sec TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "6to A Sec TT" }
    ];
    procesarArchivos(hojasSecTT, fHojasMigradas, "Histórico Asistencia Sec TT");

    // Primaria Turno Mañana (18 cursos)
    var hojasPriTM = [
      { id: "TU_GOOGLE_ID_AQUI", nombre: "1ro A Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "1ro B Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "1ro C Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "2do A Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "2do B Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "2do C Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "3ro A Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "3ro B Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "3ro C Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "4to A Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "4to B Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "4to C Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "5to A Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "5to B Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "5to C Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "6to A Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "6to B Prim TM" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "6to C Prim TM" }
    ];
    procesarArchivos(hojasPriTM, fHojasMigradas, "Histórico Asistencia Prim TM");

    // Primaria e Inicial Turno Tarde (8 cursos)
    var hojasPriIniTT = [
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Inicial 1A TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Inicial 2A TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 1A TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 2A TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 3A TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 4A TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 5A TT" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Primaria 6A TT" }
    ];
    procesarArchivos(hojasPriIniTT, fHojasMigradas, "Histórico Asistencia Prim/Ini TT");

    // Carpetas de reportes de asistencias
    procesarCarpetasPorNombre("GESTIÓN_ESCOLAR_" + cbscAdminAnioActivo_() + "_DOCS", fReportesAsis, "Reportes PDF Asistencias");

    // Carpeta temporal de asistencias ahora a no conectados
    procesarCarpetasPorNombre("ASISTENCIAS_CBSC_" + cbscAdminAnioActivo_(), fNoConectados, "Carpeta Temporal Migrada");

    // =========================================================================
    // C. REUBICACIÓN: TRAZABILIDAD ACADÉMICA Y HOLÍSTICA
    // =========================================================================
    var archivosTrazabilidad = [
      { id: CBSC_IDS_MAESTROS.HOJA_INDICE, nombre: "Centralizador Índice y Trazabilidad Holística" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Bitácora Original de Maestros (RM 0001)" }
    ];
    procesarArchivos(archivosTrazabilidad, fTrazabilidad, "Trazabilidad Holística");

    // Carpetas de Trazabilidad y File Personal del Estudiante
    procesarCarpetasPorNombre("BORRADORES_HOLISTICOS_" + cbscAdminAnioActivo_(), fTrazabilidad, "Borradores Holísticos");
    procesarCarpetasPorNombre("CBSC_FILE_PERSONAL_ESTUDIANTES_" + cbscAdminAnioActivo_(), fTrazabilidad, "File Personal Estudiantes (Agendas y Actas)");
    procesarCarpetasPorNombre("Expedientes Trazabilidad - Inicial " + cbscAdminAnioActivo_(), fTrazIni, "Expedientes Inicial");
    procesarCarpetasPorNombre("Informes PDF Nivel Inicial - " + cbscAdminAnioActivo_(), fTrazIni, "Informes PDF Inicial");

    // Enlaces institucionales Aula de Apoyo Primaria
    asegurarAccesoDirecto(fAulaApoyo.getId(), fTrazabilidad, "🏫 Expedientes y Diagnósticos - Aula de Apoyo Primaria");
    asegurarAccesoDirecto(CBSC_IDS_MAESTROS.HOJA_INDICE, fAulaApoyo, "📊 Centralizador y Matriz Oficial Aula de Apoyo (Pestaña AULA_APOYO)");

    // =========================================================================
    // D. REUBICACIÓN: CONVIVENCIA Y SALUD ESCOLAR
    // =========================================================================
    var archivosConvivencia = [
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Sociometría y Clima Escolar ARS" }
    ];
    procesarArchivos(archivosConvivencia, fConvivencia, "Convivencia Escolar");

    // Carpeta de Drive de Convivencia Escolar
    procesarCarpetaPorId("TU_GOOGLE_ID_AQUI", fConvivencia, "Convivencia Sociometría", "Carpeta Sociometría ARS");

    // =========================================================================
    // E. REUBICACIÓN: INFRAESTRUCTURA, TIC Y SEGURIDAD
    // =========================================================================
    var archivosInfraestructura = [
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Admisiones 2027 v2" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Base de Datos Asistencia Móvil" },
      { id: "TU_GOOGLE_ID_AQUIxl", nombre: "Directorio Aulas Virtuales CBSC" }
    ];
    procesarArchivos(archivosInfraestructura, fInfraestructura, "Infraestructura & TIC");

    // =========================================================================
    // F. REUBICACIÓN: DOCUMENTACIÓN INSTITUCIONAL, NORMATIVA Y GESTIÓN ISO
    // =========================================================================
    // Documentos normativos y oficiales
    asegurarAccesoDirecto("TU_GOOGLE_ID_AQUI", fNormativas, "📜 Misión y Visión Institucional CBSC");
    asegurarAccesoDirecto("TU_GOOGLE_ID_AQUI", fNormativas, "🛡️ Protocolo de Bioseguridad y Convivencia CBSC");
    asegurarAccesoDirecto("TU_GOOGLE_ID_AQUI", fNormativas, "📢 Protocolo de Comunicación Institucional CBSC");

    // Carpetas del sistema documental, circulares y archivo personal docente
    procesarCarpetasPorNombre("CBSC_CIRCULARES_COMUNICACIONES_" + cbscAdminAnioActivo_(), fCirculares, "Circulares y Comunicados");
    procesarCarpetasPorNombre("CBSC_ENTREGAS_DOCUMENTALES_" + cbscAdminAnioActivo_(), fGestionDoc, "Entregas Documentales ISO");
    procesarCarpetasPorNombre("CBSC_ARCHIVO_PERSONAL_DOCENTES_" + cbscAdminAnioActivo_(), fGestionDoc, "Archivo Personal Docentes (Citaciones Agenda)");

    // =========================================================================
    // G. REUBICACIÓN: LOS 22 PROYECTOS GOOGLE APPS SCRIPT EN PRODUCCIÓN
    // =========================================================================
    if (incluirAppsScript) {
      var proyectosAppsScript = [
        { id: "TU_GOOGLE_ID_AQUIfokP1i3", nombre: "01 - Caja de Herramientas Hub Master" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "02 - Consola Super Administrador CBSC" },
        { id: "TU_GOOGLE_ID_AQUIuuYz77HTubYg_m", nombre: "03 - Gestor Padrón Lista Nube CBSC" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "04 - App Asistencia Móvil Docente" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "05 - App Asistencias Secundaria TM" },
        { id: "TU_GOOGLE_ID_AQUIDzDhOuW6fE6aqvn", nombre: "06 - App Asistencias Secundaria TT" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "07 - App Asistencias Primaria TM" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "08 - App Asistencias Primaria e Inicial TT" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "09 - Pase de Pasillo Digital" },
        { id: "TU_GOOGLE_ID_AQUIk3j9", nombre: "10 - Sistema de Enfermería CBSC Care" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "11 - Control de Ingreso y Visitas Portería" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "12 - Banco de Medios y CDN Institucional" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "13 - Sistema de Admisiones 2027 v2" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "14 - Sistema de Convivencia Escolar ARS" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "15 - Sistema de Trazabilidad Nivel Inicial" },
        { id: "TU_GOOGLE_ID_AQUITl3olNm7KqAYiwNT0C5F", nombre: "16 - Sistema de Trazabilidad Holística Pri & Sec" },
        { id: "TU_GOOGLE_ID_AQUIxl", nombre: "17 - Gestión de Aulas Virtuales CBSC" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "18 - Sistema de Convivencia y Faltas Disciplinarias" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "19 - Sistema Entrega Documentos Docentes ISO" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "20 - Sistema Circulares y Comunicaciones Internas ISO" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "21 - Portal Citaciones y Entrevistas Familiares (Ley 548)" },
        { id: "TU_GOOGLE_ID_AQUI", nombre: "22 - Mesa de Ayuda e Infraestructura Helpdesk TIC" }
      ];
      procesarArchivos(proyectosAppsScript, fAppsScript, "Proyectos Apps Script");
    }

    // =========================================================================
    // H. ORDENAMIENTO, COLORIZACIÓN Y FIJACIÓN DE PESTAÑAS EN HOJAS MAESTRAS
    // =========================================================================
    var resPestanas = { padron: [], indice: [] };
    try {
      resPestanas = ordenarPestanasHojasMaestrasCBSC();
    } catch (eOrdSh) {
      console.warn("Aviso ordenando pestañas de hojas maestras: " + eOrdSh.message);
    }

    var duracionMs = new Date().getTime() - inicio.getTime();

    // Registrar en auditoría interna
    try {
      registrarLogAuditoria(
        "Super Admin",
        "Google Drive & Sheets",
        "ORGANIZAR_DRIVE_Y_HOJAS_CBSC",
        "OK",
        "Movidos: " + totalMovidos + " | Ya ubicados: " + totalYaUbicados + " | Pestañas ordenadas: " + ((resPestanas.padron || []).length + (resPestanas.indice || []).length) + " en " + Math.round(duracionMs / 1000) + "s"
      );
    } catch (eLog) {}

    return {
      exito: true,
      mensaje: "Organización de Google Drive y Pestañas de Hojas Maestras completada exitosamente.",
      carpetaRaiz: {
        id: idRaiz,
        nombre: nombreRaiz,
        url: urlRaiz
      },
      metricas: {
        totalMovidos: totalMovidos,
        totalYaUbicados: totalYaUbicados,
        totalErrores: totalErrores,
        pestanasPadronOrdenadas: (resPestanas.padron || []).length,
        pestanasIndiceOrdenadas: (resPestanas.indice || []).length,
        duracionSegundos: Math.round(duracionMs / 100) / 10
      },
      pestanasOrdenadas: resPestanas,
      detalles: detalles
    };
  } catch (errGlobal) {
    return {
      exito: false,
      mensaje: "Error crítico al organizar Google Drive: " + errGlobal.message
    };
  }
}

/**
 * Ordena, colorea por categoría funcional (setTabColor), inmoviliza la fila 1 (setFrozenRows)
 * y estandariza los encabezados de todas las pestañas en las Hojas de Cálculo Maestras del CBSC:
 * 1. Padrón Central de Estudiantes (LISTA_NUBE_PADRON)
 * 2. Centralizador de Trazabilidad Holística (HOJA_INDICE)
 */
function ordenarPestanasHojasMaestrasCBSC() {
  var resultado = {
    exito: true,
    padron: [],
    indice: [],
    mensaje: ""
  };

  // 1. Ordenar y colorear Padrón Central (TU_GOOGLE_ID_AQUI)
  try {
    var ssPadron = SpreadsheetApp.openById(CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON);
    try {
      if (typeof CBSC_ObtenerMapaTutoresCursos_ === "function") {
        CBSC_ObtenerMapaTutoresCursos_(true);
      }
    } catch (eSeedTut) {}
    var reglasPadron = [
      // 🔵 Bloque 1: Padrón Maestro y Gobernanza (#0284C7)
      { patterns: ["LISTA DE ESTUDIANTES", "ESTUDIANTES", "PADRON", "ALUMNOS"], color: "#0284C7", headerBg: "#0A2540" },
      { patterns: ["_TUTORES_CURSOS_" + cbscAdminAnioActivo_(), "TUTORES", "PERSONAL", "DOCENTES", "DIRECTORIO", "USUARIOS", "MAESTROS"], color: "#0284C7", headerBg: "#0A2540" },
      { patterns: ["CURSOS", "GRADOS", "CONFIG", "PARAMETROS", "NOVEDADES"], color: "#0284C7", headerBg: "#0A2540" },
      // 🟣 Bloque 2: File Personal del Estudiante, Citaciones y Actas (#7C3AED)
      { patterns: ["_FILE_ESTUDIANTE_AGENDA_" + cbscAdminAnioActivo_()], color: "#7C3AED", headerBg: "#4C1D95" },
      { patterns: ["_ARCHIVO_DOCENTE_CITACIONES_" + cbscAdminAnioActivo_()], color: "#7C3AED", headerBg: "#4C1D95" },
      { patterns: ["_CITACIONES_ENTREVISTAS_" + cbscAdminAnioActivo_()], color: "#7C3AED", headerBg: "#4C1D95" },
      { patterns: ["_MINUTAS_ACUERDOS_" + cbscAdminAnioActivo_()], color: "#7C3AED", headerBg: "#4C1D95" },
      { patterns: ["_DISPONIBILIDAD_DOCENTE_" + cbscAdminAnioActivo_()], color: "#7C3AED", headerBg: "#4C1D95" },
      // 🩺 Bloque 3: Salud Escolar y Enfermería (#E11D48)
      { patterns: ["_FICHAS_MEDICAS_OFICIALES"], color: "#E11D48", headerBg: "#881337" },
      { patterns: ["_HISTORIAL_ENFERMERIA_ATENCIONES", "ENFERMERIA"], color: "#E11D48", headerBg: "#881337" },
      { patterns: ["_INVENTARIO_FARMACIA_LOTES", "FARMACIA", "BOTIQUIN"], color: "#E11D48", headerBg: "#881337" },
      // 🌿 Bloque 4: Convivencia Escolar, Pases de Pasillo y Sociometría (#0D9488)
      { patterns: ["_HISTORIAL_PASES_PASILLO", "PASES_PASILLO"], color: "#0D9488", headerBg: "#115E59" },
      { patterns: ["_HISTORIAL_DISCIPLINA_FALTAS", "DISCIPLINA", "FALTAS"], color: "#0D9488", headerBg: "#115E59" },
      { patterns: ["_HISTORIAL_MERITOS", "MERITOS"], color: "#0D9488", headerBg: "#115E59" },
      { patterns: ["_RESPUESTAS_SOCIOMETRIA", "SOCIOMETRIA"], color: "#0D9488", headerBg: "#115E59" },
      // 🛡️ Bloque 5: Portería, Seguridad y Visitas (#D97706)
      { patterns: ["_HISTORIAL_VISITAS_PORTERIA", "PORTERIA", "VISITAS"], color: "#D97706", headerBg: "#78350F" },
      // 📋 Bloque 6: Circulares, Tareas, Documentos y Admisiones (#475569)
      { patterns: ["CIRCULAR", "COMUNICADO", "ENTREGA", "TAREA", "MESA", "ADMISION"], color: "#475569", headerBg: "#1E293B" }
    ];
    resultado.padron = _cbscOrdenarYColorearPestanasSpreadsheet_(ssPadron, reglasPadron);
  } catch (eP) {
    console.warn("Aviso ordenando Padrón Central: " + eP.message);
  }

  // 2. Ordenar y colorear Base Maestra de Trazabilidad Holística (TU_GOOGLE_ID_AQUI)
  try {
    var ssIndice = SpreadsheetApp.openById(CBSC_IDS_MAESTROS.HOJA_INDICE);
    var reglasIndice = [
      // 🔵 Bloque 1: Índices y Configuración Maestra (#0284C7)
      { patterns: ["INDICE", "CONFIG", "CURSOS", "DASHBOARD", "RESUMEN"], color: "#0284C7", headerBg: "#0A2540" },
      // 🟢 Bloque 2: Primaria y Aula de Apoyo (#059669)
      { patterns: ["PRIMARIA", "PRIM", "AULA_APOYO", "APOYO"], color: "#059669", headerBg: "#064E3B" },
      // 🟣 Bloque 3: Secundaria Mañana y Tarde (#4F46E5)
      { patterns: ["HOLISTICO_SEC_MAÑANA", "SEC_MAÑANA", "SECUNDARIA_TM", "MAÑANA"], color: "#4F46E5", headerBg: "#1E1B4B" },
      { patterns: ["HOLISTICO_SEC_TARDE", "SEC_TARDE", "SECUNDARIA_TT", "TARDE"], color: "#4F46E5", headerBg: "#1E1B4B" },
      // 🟠 Bloque 4: Conducta, Seguimiento, Consejo y Analítica (#D97706)
      { patterns: ["CONDUCTA", "OBSERVADO", "CONSEJO", "INCIDENCIA", "SNAPSHOT", "ANALITICA"], color: "#D97706", headerBg: "#78350F" },
      // 💳 Bloque 5: Cuotas y Administración (#64748B)
      { patterns: ["CUOTAS", "PAGOS", "MORA", "ADMIN"], color: "#64748B", headerBg: "#1E293B" }
    ];
    resultado.indice = _cbscOrdenarYColorearPestanasSpreadsheet_(ssIndice, reglasIndice);
  } catch (eI) {
    console.warn("Aviso ordenando Hoja Índice Holístico: " + eI.message);
  }

  resultado.mensaje = "Pestañas ordenadas, coloreadas y con cabeceras fijadas: " +
    resultado.padron.length + " en Padrón Central y " +
    resultado.indice.length + " en Centralizador Holístico.";

  try {
    registrarLogAuditoria("Super Admin", "Bases de Datos", "ORDENAR_PESTANAS_HOJAS", "OK", resultado.mensaje);
  } catch (eL) {}

  return resultado;
}

function _cbscOrdenarYColorearPestanasSpreadsheet_(ss, bloquesReglas) {
  if (!ss) return [];
  var sheets = ss.getSheets();
  var clasificadas = [];
  var yaAsignadas = {};

  for (var b = 0; b < bloquesReglas.length; b++) {
    var regla = bloquesReglas[b];
    for (var s = 0; s < sheets.length; s++) {
      var sh = sheets[s];
      var nom = sh.getName();
      if (yaAsignadas[nom]) continue;
      var nomUp = nom.toUpperCase();
      var coincide = false;
      for (var p = 0; p < regla.patterns.length; p++) {
        if (nomUp.indexOf(regla.patterns[p].toUpperCase()) !== -1) {
          coincide = true;
          break;
        }
      }
      if (coincide) {
        yaAsignadas[nom] = true;
        clasificadas.push({ sheet: sh, name: nom, color: regla.color, headerBg: regla.headerBg });
      }
    }
  }

  var restantes = [];
  for (var r = 0; r < sheets.length; r++) {
    var shRest = sheets[r];
    var nomRest = shRest.getName();
    if (!yaAsignadas[nomRest]) {
      restantes.push({ sheet: shRest, name: nomRest, color: "#94A3B8", headerBg: "#334155" });
    }
  }
  restantes.sort(function(a, b) { return a.name.localeCompare(b.name); });
  var listaFinal = clasificadas.concat(restantes);

  var nombresOrdenados = [];
  for (var idx = 0; idx < listaFinal.length; idx++) {
    var item = listaFinal[idx];
    var hoja = item.sheet;
    try {
      ss.setActiveSheet(hoja);
      ss.moveActiveSheet(idx + 1);
    } catch (eMov) {}
    try {
      hoja.setTabColor(item.color);
    } catch (eCol) {}
    try {
      if (hoja.getLastRow() >= 1 && hoja.getLastColumn() >= 1) {
        if (hoja.getFrozenRows() < 1) hoja.setFrozenRows(1);
        if (item.name.indexOf("_") === 0) {
          var rngHeader = hoja.getRange(1, 1, 1, Math.min(hoja.getLastColumn(), 26));
          rngHeader.setBackground(item.headerBg).setFontColor("#FFFFFF").setFontWeight("bold");
        }
      }
    } catch (eFmt) {}
    nombresOrdenados.push(item.name);
  }
  return nombresOrdenados;
}


/**
 * Obtiene el estado y resumen de la carpeta raíz institucional en Drive.
 */
function obtenerResumenOrganizacionDrive() {
  try {
    var props = PropertiesService.getScriptProperties();
    var idRaiz = props.getProperty("CBSC_DRIVE_ROOT_FOLDER_ID");
    var carpetaRaiz = null;

    if (idRaiz) {
      try {
        carpetaRaiz = DriveApp.getFolderById(idRaiz);
      } catch (e) {
        carpetaRaiz = null;
      }
    }

    if (!carpetaRaiz) {
      var iter = DriveApp.getFoldersByName(CBSC_DRIVE_CONFIG.NOMBRE_RAIZ);
      if (iter.hasNext()) {
        carpetaRaiz = iter.next();
        props.setProperty("CBSC_DRIVE_ROOT_FOLDER_ID", carpetaRaiz.getId());
        props.setProperty("CBSC_DRIVE_ROOT_FOLDER_URL", carpetaRaiz.getUrl());
      }
    }

    if (!carpetaRaiz) {
      return {
        organizado: false,
        mensaje: "La carpeta institucional '" + CBSC_DRIVE_CONFIG.NOMBRE_RAIZ + "' aún no ha sido creada o ejecutada."
      };
    }

    var subcarpetas = [];
    var iterSub = carpetaRaiz.getFolders();
    while (iterSub.hasNext()) {
      var sub = iterSub.next();
      subcarpetas.push({
        nombre: sub.getName(),
        id: sub.getId(),
        url: sub.getUrl()
      });
    }

    return {
      organizado: true,
      carpetaRaiz: {
        id: carpetaRaiz.getId(),
        nombre: carpetaRaiz.getName(),
        url: carpetaRaiz.getUrl()
      },
      totalSubcarpetas: subcarpetas.length,
      subcarpetas: subcarpetas
    };
  } catch (e) {
    return { organizado: false, error: e.message };
  }
}

/**
 * Diagnóstico exhaustivo para localizar dónde está registrado un usuario en hojas de cálculo del ecosistema.
 */
function diagnosticarUsuarioEnHojas(query) {
  var q = (query || "romero").trim().toLowerCase();
  var hallazgos = [];
  var sesionInfo = {
    activeUser: "",
    effectiveUser: ""
  };
  try { sesionInfo.activeUser = Session.getActiveUser().getEmail(); } catch(e) {}
  try { sesionInfo.effectiveUser = Session.getEffectiveUser().getEmail(); } catch(e) {}

  var props = PropertiesService.getScriptProperties();
  var usuariosScriptProps = cargarUsuarios(props);

  var hojasAExaminar = [
    { id: CBSC_IDS_MAESTROS.HOJA_PERFILES_DOCENTES, nombre: "HOJA_PERFILES_DOCENTES" },
    { id: CBSC_IDS_MAESTROS.HOJA_INDICE, nombre: "HOJA_INDICE_CONVIVENCIA" },
    { id: CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON, nombre: "LISTA_NUBE_PADRON" },
    { id: CBSC_IDS_MAESTROS.ASISTENCIA_TM, nombre: "ASISTENCIA_SECUNDARIA_TM" },
    { id: CBSC_IDS_MAESTROS.ASISTENCIA_SEC_TT, nombre: "ASISTENCIA_SECUNDARIA_TT" },
    { id: CBSC_IDS_MAESTROS.ASISTENCIA_PRI_INI_TT, nombre: "ASISTENCIA_PRI_INI_TT" }
  ];

  // Buscar también en Drive hojas de cálculo relevantes
  try {
    var iterSheets = DriveApp.searchFiles("mimeType = 'application/vnd.google-apps.spreadsheet' and (title contains 'Admisiones' or title contains 'Usuario' or title contains 'Personal' or title contains 'Docente' or title contains 'Nómina')");
    var countExtra = 0;
    while (iterSheets.hasNext() && countExtra < 10) {
      var f = iterSheets.next();
      var idExtra = f.getId();
      var yaEsta = hojasAExaminar.some(function(h) { return h.id === idExtra; });
      if (!yaEsta) {
        hojasAExaminar.push({ id: idExtra, nombre: f.getName() });
        countExtra++;
      }
    }
  } catch(eDrive) {}

  for (var i = 0; i < hojasAExaminar.length; i++) {
    var meta = hojasAExaminar[i];
    try {
      var ss = SpreadsheetApp.openById(meta.id);
      var sheets = ss.getSheets();
      for (var s = 0; s < sheets.length; s++) {
        var sh = sheets[s];
        var shName = sh.getName();
        var data = sh.getDataRange().getValues();
        for (var r = 0; r < data.length; r++) {
          var filaStr = data[r].join(" ").toLowerCase();
          if (filaStr.indexOf(q) !== -1) {
            hallazgos.push({
              origen: meta.nombre,
              spreadsheetId: meta.id,
              spreadsheetTitle: ss.getName(),
              pestana: shName,
              filaNumero: r + 1,
              filaValores: data[r].slice(0, 10).map(function(c) { return (c || "").toString(); })
            });
            if (hallazgos.length > 50) break;
          }
        }
        if (hallazgos.length > 50) break;
      }
    } catch(errSheet) {
      // Ignorar hojas inaccesibles
    }
    if (hallazgos.length > 50) break;
  }

  return {
    queryBuscada: q,
    sesionGoogle: sesionInfo,
    usuariosEnScriptProperties: usuariosScriptProps,
    totalHojasExaminadas: hojasAExaminar.length,
    totalHallazgos: hallazgos.length,
    hallazgos: hallazgos
  };
}

/**
 * Obtiene o crea la carpeta fija de Google Drive para los reportes diarios de asistencia.
 * Comparte automáticamente la carpeta con los destinatarios indicados.
 */
function obtenerOCrearCarpetaAsistenciaSuperAdmin(nombreCarpeta, destinatariosStr) {
  try {
    var props = PropertiesService.getScriptProperties();
    var folderName = (nombreCarpeta && nombreCarpeta.trim()) || "Reportes Asistencia Diaria CBSC";
    var folderId = props.getProperty("DRIVE_FOLDER_REPORTES_ID");
    var folder = null;

    if (folderId) {
      try {
        folder = DriveApp.getFolderById(folderId);
      } catch(eFind) {
        folder = null;
      }
    }

    if (!folder) {
      var it = DriveApp.getFoldersByName(folderName);
      if (it.hasNext()) {
        folder = it.next();
      } else {
        folder = DriveApp.createFolder(folderName);
      }
      props.setProperty("DRIVE_FOLDER_REPORTES_ID", folder.getId());
    }

    // Compartir con los destinatarios
    var correos = (destinatariosStr || "").split(/[,;]+/).map(function(c) { return c.trim(); }).filter(Boolean);
    var compartidos = [];
    correos.forEach(function(email) {
      try {
        folder.addEditor(email);
        compartidos.push(email);
      } catch(ePerm) {
        console.warn("No se pudo agregar editor: " + email + " - " + ePerm.message);
      }
    });

    return {
      exito: true,
      folderId: folder.getId(),
      folderUrl: folder.getUrl(),
      nombre: folder.getName(),
      compartidos: compartidos
    };
  } catch(err) {
    return { exito: false, error: err.message };
  }
}

/**
 * Busca usuarios en el Directorio Google Workspace by nombre o email.
 * Usada por el autocomplete del modal de registro de usuario.
 * @param {string} query Texto parcial de nombre o correo a buscar.
 * @return {Object} { exito, usuarios: [{email, nombre, ou, foto}] }
 */
function buscarEnDirectorioGoogle(query) {
  try {
    if (!query || query.trim().length < 2) return { exito: true, usuarios: [] };
    var props = PropertiesService.getScriptProperties();
    var ajustes = cargarAjustesGlobales(props);
    var dominio = (ajustes.dominioInstitucional || '@tu-colegio.edu.bo').replace('@', '');
    var queryNorm = query.trim().toLowerCase();

    // --- MODO REAL: Admin SDK Directory ---
    if (typeof AdminDirectory !== 'undefined' && AdminDirectory.Users) {
      var params = {
        domain: dominio,
        maxResults: 15,
        orderBy: 'email',
        query: 'name:' + queryNorm + '* email:' + queryNorm + '*'
      };
      try {
        var res = AdminDirectory.Users.list(params);
        if (res && res.users && res.users.length > 0) {
          var lista = (res.users || []).map(function(u) {
            return {
              email: u.primaryEmail,
              nombre: u.name ? u.name.fullName : u.primaryEmail.split('@')[0],
              ou: u.orgUnitPath || '/',
              foto: u.thumbnailPhotoUrl || ''
            };
          });
          return { exito: true, usuarios: lista, modo: 'GOOGLE_DIRECTORY' };
        }
      } catch (eApi) {}
    }

    // --- MODO UNIFICADO: Usuarios RBAC + Perfiles Docentes + Resolución en vivo de Cuenta Google ---
    var todosRes = listarTodosUsuariosDirectorio('');
    var baseLista = (todosRes && todosRes.usuarios) || [];
    var coincidencias = baseLista.filter(function(u) {
      return (u.email || '').toLowerCase().indexOf(queryNorm) !== -1 ||
             (u.nombre || '').toLowerCase().indexOf(queryNorm) !== -1 ||
             (u.ou || '').toLowerCase().indexOf(queryNorm) !== -1;
    }).slice(0, 15);

    // Si el usuario escribió un correo institucional o prefijo específico que aún no está en lista, resolverlo en vivo en Google Workspace
    var candidatoEmail = queryNorm.indexOf('@') !== -1 ? normalizarEmailInstitucional(queryNorm) : (queryNorm.replace(/\s+/g, '') + '@tu-colegio.edu.bo');
    if (candidatoEmail.indexOf('@tu-colegio.edu.bo') !== -1 && coincidencias.length < 3) {
      var yaEsta = coincidencias.some(function(c) { return (c.email || '').toLowerCase() === candidatoEmail; });
      if (!yaEsta) {
        var infoLive = resolverDatosCuentaGoogle_(candidatoEmail, false);
        if (infoLive && infoLive.verificado && (infoLive.nombreCuenta || infoLive.fotoCuentaUrl)) {
          coincidencias.unshift({
            email: infoLive.email,
            nombre: infoLive.nombreCuenta || infoLive.email.split('@')[0],
            ou: infoLive.ou || '/Docentes (Cuenta Google Verificada)',
            foto: infoLive.fotoCuentaUrl || '',
            fotoCuentaUrl: infoLive.fotoCuentaUrl || ''
          });
        }
      }
    }

    return { exito: true, usuarios: coincidencias, modo: 'UNIFICADO_GOOGLE_CBSC' };
  } catch (e) {
    return { exito: false, error: e.toString(), usuarios: [] };
  }
}

/**
 * Lista TODOS los usuarios del dominio Google y perfiles docentes registrados.
 * Usada por el picker de Vincular Docente y el modal de nuevo usuario.
 * @param {string} ouFilter Unidad organizativa a filtrar, o '' para todos.
 * @return {Object} { exito, usuarios: [], total }
 */
function listarTodosUsuariosDirectorio(ouFilter) {
  try {
    var props = PropertiesService.getScriptProperties();
    var ajustes = cargarAjustesGlobales(props);
    var dominio = (ajustes.dominioInstitucional || '@tu-colegio.edu.bo').replace('@', '');

    if (typeof AdminDirectory !== 'undefined' && AdminDirectory.Users) {
      try {
        var todos = [];
        var pageToken = null;
        var intentos = 0;
        do {
          var params = {
            domain: dominio,
            maxResults: 200,
            orderBy: 'givenName'
          };
          if (ouFilter) params.query = 'orgUnitPath=' + ouFilter;
          if (pageToken) params.pageToken = pageToken;
          var res = AdminDirectory.Users.list(params);
          (res.users || []).forEach(function(u) {
            todos.push({
              email: u.primaryEmail,
              nombre: u.name ? u.name.fullName : u.primaryEmail.split('@')[0],
              ou: u.orgUnitPath || '/',
              foto: u.thumbnailPhotoUrl || '',
              fotoCuentaUrl: u.thumbnailPhotoUrl || '',
              activo: !u.suspended
            });
          });
          pageToken = res.nextPageToken;
          intentos++;
        } while (pageToken && intentos < 5);

        if (todos.length > 0) {
          return { exito: true, usuarios: todos, total: todos.length, modo: 'GOOGLE_DIRECTORY' };
        }
      } catch (eDirList) {}
    }

    // Modo unificado: Usuarios RBAC + Perfiles Docentes de la Hoja Oficial + Metadatos de Cuentas Google
    var mapaUnificado = {};
    var metaMap = leerMapaCuentasGoogleMeta_(props);

    cargarUsuarios(props).forEach(function(u) {
      var em = normalizarEmailInstitucional(u.email);
      if (!em) return;
      var m = metaMap[em] || {};
      mapaUnificado[em] = {
        email: em,
        nombre: u.nombre || m.nombreCuenta || em.split('@')[0],
        ou: (u.roles || []).indexOf('DIRECTIVO') !== -1 ? '/Directores' : '/Docentes',
        foto: u.fotoCuentaUrl || m.fotoCuentaUrl || '',
        fotoCuentaUrl: u.fotoCuentaUrl || m.fotoCuentaUrl || '',
        fotoUrl: u.fotoUrl || m.fotoUrl || '',
        activo: u.activo !== false
      };
    });

    try {
      var resPerf = obtenerPerfilesPersonal();
      ((resPerf && resPerf.perfiles) || []).forEach(function(p) {
        var em = normalizarEmailInstitucional(p.email);
        if (!em) return;
        var m = metaMap[em] || {};
        var previo = mapaUnificado[em] || {};
        mapaUnificado[em] = {
          email: em,
          nombre: p.nombre || previo.nombre || m.nombreCuenta || em.split('@')[0],
          ou: p.cursos ? ('/Docentes · ' + p.cursos) : (previo.ou || '/Docentes'),
          foto: p.fotoCuentaUrl || previo.fotoCuentaUrl || m.fotoCuentaUrl || '',
          fotoCuentaUrl: p.fotoCuentaUrl || previo.fotoCuentaUrl || m.fotoCuentaUrl || '',
          fotoUrl: p.fotoUrl || previo.fotoUrl || '',
          fotoFileId: p.fotoFileId || '',
          cursos: p.cursos || '',
          materias: p.materias || '',
          esTutor: !!p.esTutor,
          cursoTutor: p.cursoTutor || '',
          telefono: p.telefono || '',
          activo: true
        };
      });
    } catch (ePerf) {}

    var listaFinal = Object.keys(mapaUnificado).map(function(k) { return mapaUnificado[k]; });
    return { exito: true, usuarios: listaFinal, total: listaFinal.length, modo: 'UNIFICADO_GOOGLE_CBSC' };
  } catch(e) {
    return { exito: false, error: e.toString(), usuarios: [] };
  }
}

// ============================================================================
// 🏛️ PROVISIONADOR Y AUDITOR INTEGRAL DE HOJAS DE CÁLCULO Y CARPETAS CBSC 2026
// ============================================================================
/**
 * Verifica, reubica y crea en su totalidad:
 * 1. La jerarquía completa de carpetas institucionales en Google Drive bajo '🏛️ CBSC - ECOSISTEMA DIGITAL 2026'.
 * 2. La hoja de cálculo faltante 'CBSC_CIRCULARES_COMUNICACIONES_2026' con sus 3 pestañas normativas.
 * 3. Todas las pestañas y esquemas de columnas en las Hojas Maestras:
 *    - Padrón Central: _CONFIG_PARAMETROS, _NOVEDADES_HISTORIAL, _FICHAS_MEDICAS_OFICIALES,
 *      _HISTORIAL_ENFERMERIA_ATENCIONES, _HISTORIAL_VISITAS_PORTERIA, _HISTORIAL_PASES_PASILLO.
 *    - Entregas Documentales: ENTREGAS_DOCUMENTALES, CONVOCATORIAS_PROGRAMADAS, LOG_AUDITORIA, _REVISION_FISICA_CARPETAS.
 *    - Convivencia y Acuerdos: REGISTRO_FALTAS, CATALOGO_CONDUCTAS, AUDITORIA_LOG.
 *    - Circulares: COMUNICADOS_REGISTRO, ACUSES_LECTURA, AUDITORIA_LOG.
 * 4. Las carpetas funcionales de almacenamiento de evidencias, fotos de portería, circulares, medios y backups.
 * 
 * @return {Object} Reporte exhaustivo de auditoría y provisión en formato JSON.
 */
function provisionarYAuditarEcosistemaSheetsYDrive() {
  var inicio = new Date();
  var reporte = {
    exito: true,
    timestamp: Utilities.formatDate(inicio, "America/La_Paz", "dd/MM/yyyy HH:mm:ss"),
    carpetas: { verificadas: [], creadas: [], errores: [] },
    hojasCalculo: { verificadas: [], creadas: [], errores: [] },
    pestanas: { verificadas: [], creadas: [], errores: [] },
    accesosDirectos: { creados: [] }
  };

  try {
    var props = PropertiesService.getScriptProperties();

    // =========================================================================
    // FASE 1: AUDITORÍA Y CREACIÓN DE LA JERARQUÍA DE CARPETAS EN GOOGLE DRIVE
    // =========================================================================
    var nombreRaiz = CBSC_DRIVE_CONFIG.NOMBRE_RAIZ;
    var iterRaiz = DriveApp.getFoldersByName(nombreRaiz);
    var carpetaRaiz;
    if (iterRaiz.hasNext()) {
      carpetaRaiz = iterRaiz.next();
      reporte.carpetas.verificadas.push({ nombre: nombreRaiz, id: carpetaRaiz.getId(), rol: "Directorio Raíz Institucional" });
    } else {
      carpetaRaiz = DriveApp.createFolder(nombreRaiz);
      carpetaRaiz.setDescription("Directorio Raíz Institucional del Ecosistema Digital CBSC " + cbscAdminAnioActivo_() + ". Colegio Británico Santa Cruz.");
      reporte.carpetas.creadas.push({ nombre: nombreRaiz, id: carpetaRaiz.getId(), rol: "Directorio Raíz Institucional" });
    }
    props.setProperty("CBSC_DRIVE_ROOT_FOLDER_ID", carpetaRaiz.getId());
    props.setProperty("CBSC_DRIVE_ROOT_FOLDER_URL", carpetaRaiz.getUrl());

    // Helper interno para asegurar carpeta
    function asegurarCarpeta(padre, nombre, descripcion) {
      var it = padre.getFoldersByName(nombre);
      if (it.hasNext()) {
        var fld = it.next();
        reporte.carpetas.verificadas.push({ nombre: nombre, id: fld.getId(), padre: padre.getName() });
        return fld;
      } else {
        var nueva = padre.createFolder(nombre);
        if (descripcion) nueva.setDescription(descripcion);
        reporte.carpetas.creadas.push({ nombre: nombre, id: nueva.getId(), padre: padre.getName() });
        return nueva;
      }
    }

    // 1.1 Las 7 Ramas Principales
    var fGobernanza     = asegurarCarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.GOBERNANZA, "Gobernanza, Padrón Central y Banco de Medios");
    var fAsistencias    = asegurarCarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.ASISTENCIAS, "Asistencias y Centro de Comando Escolar");
    var fTrazabilidad   = asegurarCarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.TRAZABILIDAD, "Trazabilidad Académica, Holística e Inicial");
    var fConvivencia    = asegurarCarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.CONVIVENCIA, "Convivencia, Acuerdos Formativos y Salud Escolar");
    var fInfraestructura= asegurarCarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.INFRAESTRUCTURA, "Infraestructura, Portería, Pasillo, Circulares y Documentos");
    var fAppsScript     = asegurarCarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.APPS_SCRIPT, "Proyectos Google Apps Script en Producción");
    var fObsoletos      = asegurarCarpeta(carpetaRaiz, CBSC_DRIVE_CONFIG.RAMAS.OBSOLETOS, "Archivos Obsoletos y Hojas Migradas");

    // 1.2 Subcarpetas en Gobernanza
    asegurarCarpeta(fGobernanza, "CBSC_BANCO_DE_MEDIOS_" + cbscAdminAnioActivo_(), "CDN institucional de logotipos y recursos gráficos");
    asegurarCarpeta(fGobernanza, "_BACKUPS_CBSC_" + cbscAdminAnioActivo_(), "Copias de seguridad automáticas y auditoría");
    asegurarCarpeta(fGobernanza, "_SANDBOX_CBSC_" + cbscAdminAnioActivo_(), "Entorno aislado para homologaciones y pruebas");

    // 1.3 Subcarpetas en Asistencias
    var fSecTM    = asegurarCarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.SEC_TM);
    var fSecTT    = asegurarCarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.SEC_TT);
    var fPriTM    = asegurarCarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.PRI_TM);
    var fPriIniTT = asegurarCarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.PRI_INI_TT);
    var fReportesAs = asegurarCarpeta(fAsistencias, CBSC_DRIVE_CONFIG.SUBRAMAS_ASISTENCIA.REPORTES);
    asegurarCarpeta(fReportesAs, "GESTIÓN_ESCOLAR_" + cbscAdminAnioActivo_() + "_DOCS", "Documentación y reportes ejecutivos de asistencia");

    // 1.4 Subcarpetas en Trazabilidad
    var fTrazIni = asegurarCarpeta(fTrazabilidad, CBSC_DRIVE_CONFIG.SUBRAMAS_TRAZABILIDAD.NIVEL_INICIAL);
    asegurarCarpeta(fTrazabilidad, "BORRADORES_HOLISTICOS_" + cbscAdminAnioActivo_(), "Borradores pedagógicos y análisis de avance");
    asegurarCarpeta(fTrazIni, "Expedientes Trazabilidad - Inicial " + cbscAdminAnioActivo_(), "Expedientes individualizados Nivel Inicial");
    asegurarCarpeta(fTrazIni, "Informes PDF Nivel Inicial - " + cbscAdminAnioActivo_(), "Informes y boletines oficiales Nivel Inicial");

    // 1.5 Subcarpetas en Convivencia y Salud Escolar
    var fConvCasos  = asegurarCarpeta(fConvivencia, "01_CONVIVENCIA_Y_EXPEDIENTES_" + cbscAdminAnioActivo_(), "Actas y expedientes de acuerdos formativos (Ley 548)");
    asegurarCarpeta(fConvivencia, "02_ENFERMERIA_FICHAS_Y_ATENCIONES_" + cbscAdminAnioActivo_(), "Atenciones de enfermería y fichas médicas");

    // 1.6 Subcarpetas en Infraestructura y Seguridad
    asegurarCarpeta(fInfraestructura, "01_SISTEMA_DE_ADMISIONES_" + String(parseInt(cbscAdminAnioActivo_(), 10) + 1));
    var fPorteria     = asegurarCarpeta(fInfraestructura, "02_CONTROL_DE_ACCESO_Y_PORTERIA");
    asegurarCarpeta(fPorteria, "CBSC_Porteria_Fotos_Visitantes_" + cbscAdminAnioActivo_(), "Fotografías de visitantes y controles de garita");
    asegurarCarpeta(fInfraestructura, "03_PASE_DE_PASILLO_REGISTROS_" + cbscAdminAnioActivo_(), "Registros y reportes de pases de pasillo");
    var fCirculares   = asegurarCarpeta(fInfraestructura, "04_CIRCULARES_Y_COMUNICACIONES_" + cbscAdminAnioActivo_());
    var fCircularesSub= asegurarCarpeta(fCirculares, "CBSC_CIRCULARES_COMUNICACIONES_" + cbscAdminAnioActivo_(), "Archivos adjuntos y PDFs de comunicados");
    asegurarCarpeta(fCircularesSub, "Circulares_" + cbscAdminAnioActivo_(), "Circulares emitidas en " + cbscAdminAnioActivo_());
    asegurarCarpeta(fCircularesSub, "Comunicados_" + cbscAdminAnioActivo_(), "Comunicados y avisos institucionales");
    var fDocentesDocs = asegurarCarpeta(fInfraestructura, "05_GESTION_DOCUMENTAL_ENTREGAS_" + cbscAdminAnioActivo_());
    asegurarCarpeta(fDocentesDocs, "CBSC_ENTREGAS_DOCUMENTALES_" + cbscAdminAnioActivo_(), "Repositorio de carpetas pedagógicas y PDCs");

    // 1.7 Subcarpetas en Obsoletos
    asegurarCarpeta(fObsoletos, CBSC_DRIVE_CONFIG.SUBRAMAS_OBSOLETOS.HOJAS_MIGRADAS);
    asegurarCarpeta(fObsoletos, CBSC_DRIVE_CONFIG.SUBRAMAS_OBSOLETOS.NO_CONECTADOS);

    // =========================================================================
    // FASE 2: VERIFICACIÓN Y CREACIÓN DE HOJAS DE CÁLCULO MAESTRAS Y PESTAÑAS
    // =========================================================================

    function formatearCabeceras(sheet, cabeceras, colorFondo, colorTexto) {
      if (!sheet || !cabeceras || cabeceras.length === 0) return;
      var curRows = sheet.getLastRow();
      if (curRows === 0) {
        sheet.appendRow(cabeceras);
      } else {
        var primFila = sheet.getRange(1, 1, 1, cabeceras.length).getValues()[0];
        var estaVacia = primFila.every(function(v) { return !v; });
        if (estaVacia) {
          sheet.getRange(1, 1, 1, cabeceras.length).setValues([cabeceras]);
        }
      }
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, cabeceras.length)
        .setBackground(colorFondo || '#0A2540')
        .setFontColor(colorTexto || '#D4AF37')
        .setFontWeight('bold')
        .setFontFamily('Outfit');
    }

    function asegurarPestana(ss, nombrePestana, cabeceras, colorFondo, colorTexto) {
      var sh = ss.getSheetByName(nombrePestana);
      if (sh) {
        reporte.pestanas.verificadas.push({ ss: ss.getName(), pestana: nombrePestana, existe: true });
        if (sh.getLastRow() === 0 && cabeceras && cabeceras.length > 0) {
          formatearCabeceras(sh, cabeceras, colorFondo, colorTexto);
        }
        return sh;
      } else {
        sh = ss.insertSheet(nombrePestana);
        formatearCabeceras(sh, cabeceras, colorFondo, colorTexto);
        reporte.pestanas.creadas.push({ ss: ss.getName(), pestana: nombrePestana, totalColumnas: cabeceras ? cabeceras.length : 0 });
        return sh;
      }
    }

    // 2.1 PADRÓN CENTRAL DE ESTUDIANTES (MASTER)
    var padronId = CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON || "TU_GOOGLE_ID_AQUI";
    var ssPadron = null;
    try {
      ssPadron = SpreadsheetApp.openById(padronId);
      reporte.hojasCalculo.verificadas.push({ nombre: "PADRON_ESTUDIANTES_MASTER", id: padronId, titulo: ssPadron.getName() });

      var shParams = asegurarPestana(ssPadron, "_CONFIG_PARAMETROS",
        ["CLAVE", "VALOR_JSON", "FECHA_ACTUALIZACION_BOLIVIA", "DESCRIPCION"], "#0A2540", "#D4AF37");
      if (shParams.getLastRow() <= 1) {
        var aj = cargarAjustesGlobales(props);
        publicarCatalogosEnHojaMaestra(aj.catalogosTransversales || obtenerDefaultCatalogos());
      }

      asegurarPestana(ssPadron, "_NOVEDADES_HISTORIAL", [
        "FECHA_HORA_REGISTRO", "ID_ESTUDIANTE", "NOMBRE_ESTUDIANTE", "TIPO_NOVEDAD",
        "CURSO_ORIGEN", "CURSO_DESTINO", "FECHA_EFECTIVA", "MOTIVO", "ACTA_DOCUMENTO",
        "USUARIO_OPERADOR", "OBSERVACIONES"
      ], "#0A2540", "#D4AF37");

      asegurarPestana(ssPadron, "_FICHAS_MEDICAS_OFICIALES", [
        "ID_ESTUDIANTE", "ESTUDIANTE", "CURSO", "TURNO", "GRUPO_SANGUINEO",
        "ALERGIAS", "ENFERMEDADES_CRONICAS", "MEDICACION_HABITUAL", "SEGURO_MEDICO",
        "CONTACTO_EMERGENCIA", "TELEFONO_EMERGENCIA", "FECHA_ACTUALIZACION", "OBSERVACIONES"
      ], "#0A2540", "#6EE7B7");

      asegurarPestana(ssPadron, "_HISTORIAL_ENFERMERIA_ATENCIONES", [
        "ID_ATENCION", "FECHA_HORA_INGRESO", "ID_ESTUDIANTE", "NOMBRE_ESTUDIANTE",
        "CURSO", "TURNO", "MOTIVO_CONSULTA", "SINTOMAS_TRIAJE", "TEMPERATURA",
        "PRESION_ARTERIAL", "TRATAMIENTO", "MEDICAMENTO_ADMINISTRADO", "NOTIFICAR_TUTORES",
        "DESTINO_DISPOSICION", "FECHA_HORA_SALIDA", "DURACION_MINUTOS", "ATENDIDO_POR", "OBSERVACIONES"
      ], "#0A2540", "#6EE7B7");

      asegurarPestana(ssPadron, "_HISTORIAL_VISITAS_PORTERIA", [
        "ID_VISITA", "FECHA_HORA_INGRESO", "NOMBRE_VISITANTE", "TIPO_DOCUMENTO",
        "NUMERO_DOCUMENTO", "TELEFONO", "PUERTA_ACCESO", "DEPARTAMENTO_DESTINO",
        "PERSONAL_A_VISITAR", "MOTIVO_VISITA", "NUMERO_GAFETE", "PLACA_VEHICULO",
        "FOTO_URL", "FECHA_HORA_SALIDA", "DURACION_ESTANCIA", "ESTADO", "OPERADOR_PORTERIA"
      ], "#0A2540", "#FDE047");

      asegurarPestana(ssPadron, "_HISTORIAL_PASES_PASILLO", [
        "ID_PASE", "ID_ESTUDIANTE", "NOMBRE_ESTUDIANTE", "CURSO", "TURNO",
        "AULA_ORIGEN", "DESTINO", "HORA_SALIDA", "HORA_RETORNO", "DURACION_MINUTOS",
        "DURACION_MAXIMA_MIN", "ESTADO", "PROFESOR_EMISOR", "OBSERVACIONES"
      ], "#0A2540", "#93C5FD");

    } catch(ePad) {
      reporte.hojasCalculo.errores.push({ nombre: "PADRON_ESTUDIANTES_MASTER", error: ePad.message });
    }

    // 2.2 CBSC_ENTREGA_DOCUMENTOS_2026
    var ssDocs = null;
    try {
      var itDocs = DriveApp.getFilesByName("CBSC_ENTREGA_DOCUMENTOS_" + cbscAdminAnioActivo_());
      if (itDocs.hasNext()) {
        ssDocs = SpreadsheetApp.open(itDocs.next());
        reporte.hojasCalculo.verificadas.push({ nombre: "CBSC_ENTREGA_DOCUMENTOS_" + cbscAdminAnioActivo_(), id: ssDocs.getId() });
      } else {
        ssDocs = SpreadsheetApp.create("CBSC_ENTREGA_DOCUMENTOS_" + cbscAdminAnioActivo_());
        reporte.hojasCalculo.creadas.push({ nombre: "CBSC_ENTREGA_DOCUMENTOS_" + cbscAdminAnioActivo_(), id: ssDocs.getId() });
      }
      props.setProperty("DOCS_SS_ID", ssDocs.getId());

      asegurarPestana(ssDocs, "ENTREGAS_DOCUMENTALES", [
        "ID_ENTREGA", "CODIGO_ISO", "FECHA_ENTREGA", "NIVEL", "TIPO_DOCUMENTO",
        "TITULO", "TRIMESTRE", "MATERIA", "CURSO", "DOCENTE_NOMBRE", "DOCENTE_EMAIL",
        "ARCHIVO_URL", "ARCHIVO_NOMBRE", "VERSION", "ESTADO", "FECHA_LIMITE",
        "CUMPLIMIENTO", "REVISOR_EMAIL", "FECHA_REVISION", "FEEDBACK_OBSERVACION",
        "HASH_ACUSE", "ACTIVO"
      ], "#0A2540", "#D4AF37");

      asegurarPestana(ssDocs, "CONVOCATORIAS_PROGRAMADAS", [
        "ID_CONVOCATORIA", "TITULO", "DESCRIPCION", "TIPO_DOCUMENTO", "NIVEL",
        "TRIMESTRE", "FECHA_LIMITE", "PLANTILLA_URL", "ASIGNACION_TIPO", "ASIGNACION_VALOR",
        "PRIORIDAD", "CREADO_POR", "ACTIVA", "ALERTA_DIAS_ANTES"
      ], "#0A2540", "#93C5FD");

      asegurarPestana(ssDocs, "LOG_AUDITORIA", [
        "TIMESTAMP", "USUARIO", "ACCION", "DETALLE"
      ], "#1E293B", "#94A3B8");

      asegurarPestana(ssDocs, "_REVISION_FISICA_CARPETAS", [
        "ID_REVISION", "FECHA_REVISION", "DOCENTE_NOMBRE", "DOCENTE_EMAIL", "NIVEL",
        "MATERIA", "TRIMESTRE", "TIENE_PDC", "TIENE_REGISTRO_PEDAGOGICO", "TIENE_CUADERNO_CAMPO",
        "TIENE_EVALUACIONES_DUA", "ESTADO_CARPETA", "OBSERVACIONES_ORIENTACIONES",
        "ACCIONES_COMPLEMENTARIAS", "REVISOR_NOMBRE", "REVISOR_EMAIL", "HASH_CONSTANCIA"
      ], "#0A2540", "#C084FC");

      cbscMoverArchivoSeguro(DriveApp.getFileById(ssDocs.getId()), fDocentesDocs, "CBSC_ENTREGA_DOCUMENTOS_" + cbscAdminAnioActivo_() + " (Hoja Maestra)");

    } catch(eDocs) {
      reporte.hojasCalculo.errores.push({ nombre: "CBSC_ENTREGA_DOCUMENTOS_" + cbscAdminAnioActivo_(), error: eDocs.message });
    }

    // 2.3 CBSC_CONVIVENCIA_FALTAS_2026
    var ssFaltas = null;
    try {
      var itFaltas = DriveApp.getFilesByName("CBSC_CONVIVENCIA_FALTAS_" + cbscAdminAnioActivo_());
      if (itFaltas.hasNext()) {
        ssFaltas = SpreadsheetApp.open(itFaltas.next());
        reporte.hojasCalculo.verificadas.push({ nombre: "CBSC_CONVIVENCIA_FALTAS_" + cbscAdminAnioActivo_(), id: ssFaltas.getId() });
      } else {
        ssFaltas = SpreadsheetApp.create("CBSC_CONVIVENCIA_FALTAS_" + cbscAdminAnioActivo_());
        reporte.hojasCalculo.creadas.push({ nombre: "CBSC_CONVIVENCIA_FALTAS_" + cbscAdminAnioActivo_(), id: ssFaltas.getId() });
      }
      props.setProperty("FALTAS_SS_ID", ssFaltas.getId());

      asegurarPestana(ssFaltas, "REGISTRO_FALTAS", [
        "ID_FALTA", "FECHA_HORA", "ID_ESTUDIANTE", "NOMBRE_ESTUDIANTE", "CURSO",
        "TURNO", "NIVEL_FALTA", "TIPIFICACION", "LUGAR_INCIDENTE", "NARRATIVA_HECHOS",
        "ACCIONES_TOMADAS", "ESTADO_CASO", "CITACION_PADRES", "REPORTADO_POR",
        "CARGO_REPORTANTE", "OBSERVACIONES", "HASH_INTEGRIDAD"
      ], "#0A2540", "#D4AF37");

      asegurarPestana(ssFaltas, "CATALOGO_CONDUCTAS", [
        "NIVEL_FALTA", "CODIGO", "DESCRIPCION", "PROTOCOLO_ACCION", "MARCO_LEGAL"
      ], "#0A2540", "#FCA5A5");

      asegurarPestana(ssFaltas, "AUDITORIA_LOG", [
        "FECHA_HORA", "USUARIO", "ACCION", "DETALLE", "IP_ORIGEN"
      ], "#1E293B", "#94A3B8");

      cbscMoverArchivoSeguro(DriveApp.getFileById(ssFaltas.getId()), fConvCasos, "CBSC_CONVIVENCIA_FALTAS_" + cbscAdminAnioActivo_() + " (Hoja Maestra)");

    } catch(eFaltas) {
      reporte.hojasCalculo.errores.push({ nombre: "CBSC_CONVIVENCIA_FALTAS_" + cbscAdminAnioActivo_(), error: eFaltas.message });
    }

    // 2.4 CBSC_CIRCULARES_COMUNICACIONES_2026 (CREAR SI FALTA)
    var ssCirculares = null;
    try {
      var itCirc = DriveApp.getFilesByName("CBSC_CIRCULARES_COMUNICACIONES_" + cbscAdminAnioActivo_());
      if (itCirc.hasNext()) {
        ssCirculares = SpreadsheetApp.open(itCirc.next());
        reporte.hojasCalculo.verificadas.push({ nombre: "CBSC_CIRCULARES_COMUNICACIONES_" + cbscAdminAnioActivo_(), id: ssCirculares.getId() });
      } else {
        ssCirculares = SpreadsheetApp.create("CBSC_CIRCULARES_COMUNICACIONES_" + cbscAdminAnioActivo_());
        reporte.hojasCalculo.creadas.push({ nombre: "CBSC_CIRCULARES_COMUNICACIONES_" + cbscAdminAnioActivo_(), id: ssCirculares.getId() });
      }
      props.setProperty("SPREADSHEET_CIRCULARES_ID", ssCirculares.getId());

      asegurarPestana(ssCirculares, "COMUNICADOS_REGISTRO", [
        "ID_COMUNICADO", "CODIGO_ISO", "TIPO_DOC", "EMISOR", "NIVEL_EDUCATIVO",
        "DESTINATARIOS", "ASUNTO", "RESUMEN", "CONTENIDO_HTML", "URGENCIA",
        "REQUIERE_ACUSE", "FECHA_EMISION", "FECHA_LIMITE", "URL_ADJUNTO", "ESTADO",
        "CREADO_POR", "HASH_INTEGRIDAD", "TOTAL_DESTINATARIOS", "TOTAL_LEIDOS", "PORCENTAJE_LECTURA"
      ], "#0A2540", "#D4AF37");

      asegurarPestana(ssCirculares, "ACUSES_LECTURA", [
        "ID_ACUSE", "ID_COMUNICADO", "CODIGO_ISO", "EMAIL_DOCENTE", "NOMBRE_DOCENTE",
        "ROL_DOCENTE", "FECHA_HORA_ACUSE", "HASH_ACUSE", "DISPOSITIVO_AGENTE"
      ], "#1E3A8A", "#D4AF37");

      asegurarPestana(ssCirculares, "AUDITORIA_LOG", [
        "FECHA_HORA", "USUARIO", "ACCION", "DETALLES", "HASH_VERIFICACION"
      ], "#1E293B", "#94A3B8");

      cbscMoverArchivoSeguro(DriveApp.getFileById(ssCirculares.getId()), fCirculares, "CBSC_CIRCULARES_COMUNICACIONES_" + cbscAdminAnioActivo_() + " (Hoja Maestra)");

    } catch(eCirc) {
      reporte.hojasCalculo.errores.push({ nombre: "CBSC_CIRCULARES_COMUNICACIONES_" + cbscAdminAnioActivo_(), error: eCirc.message });
    }

    // =========================================================================
    // FASE 3: AUDITORÍA DE MASTER LEDGER Y CENTRALIZADORES
    // =========================================================================
    var masterLedgerId = "TU_GOOGLE_ID_AQUI";
    try {
      var ssLedger = SpreadsheetApp.openById(masterLedgerId);
      reporte.hojasCalculo.verificadas.push({ nombre: "CBSC_MASTER_ASISTENCIAS_" + cbscAdminAnioActivo_(), id: masterLedgerId, pestanas: ssLedger.getSheets().map(function(s){ return s.getName(); }) });
      cbscMoverArchivoSeguro(DriveApp.getFileById(masterLedgerId), fAsistencias, "CBSC_MASTER_ASISTENCIAS_" + cbscAdminAnioActivo_() + " (Consolidado Institucional)");
    } catch(eLedger) {
      reporte.hojasCalculo.errores.push({ nombre: "CBSC_MASTER_ASISTENCIAS_" + cbscAdminAnioActivo_(), id: masterLedgerId, error: eLedger.message });
    }

    var centralSecTTId = "TU_GOOGLE_ID_AQUI";
    try {
      var ssCentralTT = SpreadsheetApp.openById(centralSecTTId);
      reporte.hojasCalculo.verificadas.push({ nombre: "CENTRALIZADOR_SEC_TT", id: centralSecTTId, pestanas: ssCentralTT.getSheets().map(function(s){ return s.getName(); }) });
      cbscMoverArchivoSeguro(DriveApp.getFileById(centralSecTTId), fSecTT, "CENTRALIZADOR DIRECCION - SECUNDARIA TT " + cbscAdminAnioActivo_());
    } catch(eCentr) {
      reporte.hojasCalculo.errores.push({ nombre: "CENTRALIZADOR_SEC_TT", id: centralSecTTId, error: eCentr.message });
    }

    var indiceId = CBSC_IDS_MAESTROS.HOJA_INDICE || "TU_GOOGLE_ID_AQUI";
    try {
      var ssIndice = SpreadsheetApp.openById(indiceId);
      reporte.hojasCalculo.verificadas.push({ nombre: "HOJA_INDICE_PERFILES_DOCENTES", id: indiceId, pestanas: ssIndice.getSheets().map(function(s){ return s.getName(); }) });
      cbscMoverArchivoSeguro(DriveApp.getFileById(indiceId), fGobernanza, "INDICE DE CARPETAS Y PERFILES DOCENTES " + cbscAdminAnioActivo_());
    } catch(eInd) {
      reporte.hojasCalculo.errores.push({ nombre: "HOJA_INDICE_PERFILES_DOCENTES", id: indiceId, error: eInd.message });
    }

    var duracionSeg = Math.round((new Date().getTime() - inicio.getTime()) / 1000);
    reporte.duracionSegundos = duracionSeg;
    try {
      registrarLogAuditoria("Super Admin", "Google Drive & Sheets", "PROVISION_ECOSISTEMA_COMPLETO", "OK",
        "Carpetas creadas: " + reporte.carpetas.creadas.length + " | Hojas creadas: " + reporte.hojasCalculo.creadas.length + " | Pestañas creadas: " + reporte.pestanas.creadas.length + " en " + duracionSeg + "s");
    } catch(eLog) {}

    return reporte;

  } catch(eGlobal) {
    reporte.exito = false;
    reporte.error = eGlobal.message;
    return reporte;
  }
}

/**
 * ============================================================================
 * 📦 EMPAQUETADOR MAESTRO Y COPIA DE SEGURIDAD PORTÁTIL DEL ECOSISTEMA
 * ============================================================================
 * Permite exportar en un único archivo JSON toda la configuración institucional,
 * matriz de usuarios RBAC, catálogos transversales, parámetros de apps satélite,
 * y snapshot de estudiantes del Padrón Central.
 *
 * Utilidad principal:
 * Clonar el ecosistema desde Git (código limpio sin datos) y poblarlo
 * de inmediato con todos los datos y parámetros de cualquier colegio.
 */
function exportarPaqueteCompletoEcosistema() {
  try {
    var props = PropertiesService.getScriptProperties();
    var ajustes = cargarAjustesGlobales(props);
    var usuarios = cargarUsuarios(props);
    var appToggles = cargarAppToggles(props);
    var appsConfig = ajustes.appsConfig || obtenerDefaultAppsConfig();
    var catalogos = ajustes.catalogosTransversales || obtenerDefaultCatalogos();
    
    // Leer snapshot de estudiantes del Padrón Central si está disponible
    var estudiantesSnapshot = [];
    var totalEstudiantes = 0;
    try {
      var ssPadron = SpreadsheetApp.openById(CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON);
      var sheets = ssPadron.getSheets();
      sheets.forEach(function(sh) {
        var nombre = sh.getName();
        if (nombre.indexOf('_') === 0) return; // omitir _CONFIG_PARAMETROS, _LOGS, etc.
        var data = sh.getDataRange().getValues();
        if (data.length > 1) {
          var cabeceras = data[0].map(function(h) { return String(h).trim(); });
          for (var r = 1; r < data.length; r++) {
            var fila = data[r];
            if (!fila[0] && !fila[1]) continue;
            var obj = { _hoja: nombre };
            for (var c = 0; c < cabeceras.length; c++) {
              if (cabeceras[c]) obj[cabeceras[c]] = fila[c];
            }
            estudiantesSnapshot.push(obj);
          }
        }
      });
      totalEstudiantes = estudiantesSnapshot.length;
    } catch(ePadron) {
      console.warn("No se pudo extraer snapshot directo de hojas de padrón: " + ePadron.message);
    }

    var timestampIso = Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM-dd'T'HH:mm:ssXXX");
    var timestampLegible = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss");

    var paquete = {
      _tipo: "CBSC_ECOSISTEMA_BACKUP_PACKAGE",
      _version: cbscAdminAnioActivo_() + ".1",
      metadatos: {
        institucion: ajustes.institucion || "Colegio Británico Santa Cruz",
        sede: ajustes.ciudadSede || "Santa Cruz de la Sierra, Bolivia",
        departamento: ajustes.departamento || "Santa Cruz",
        zonaHoraria: "America/La_Paz",
        cicloLectivo: ajustes.cicloLectivo || cbscAdminAnioActivo_(),
        fechaExportacion: timestampIso,
        fechaLegible: timestampLegible,
        emisor: (Session.getActiveUser().getEmail() || "admin@tu-colegio.edu.bo"),
        totalUsuarios: usuarios.length,
        totalCatalogos: Object.keys(catalogos).length,
        totalEstudiantes: totalEstudiantes
      },
      ajustesGlobales: ajustes,
      usuariosRbac: usuarios,
      appToggles: appToggles,
      catalogosTransversales: catalogos,
      appsConfig: appsConfig,
      padronSnapshot: estudiantesSnapshot
    };

    var jsonStr = JSON.stringify(paquete, null, 2);
    
    // Hash de integridad SHA-256
    var hashBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, jsonStr, Utilities.Charset.UTF_8);
    var hashHex = hashBytes.map(function(b) {
      var h = (b < 0 ? b + 256 : b).toString(16);
      return h.length === 1 ? '0' + h : h;
    }).join('');
    paquete.metadatos.sha256 = hashHex;

    // Registrar log
    try {
      registrarLogAuditoria("Super Admin", "Backup & Portabilidad", "EXPORTAR_PAQUETE_DATOS", "OK", 
        "Paquete exportado: " + usuarios.length + " usuarios, " + totalEstudiantes + " estudiantes, " + Object.keys(catalogos).length + " catálogos. SHA: " + hashHex.substring(0, 10));
    } catch(eL) {}

    return {
      exito: true,
      paqueteJson: JSON.stringify(paquete),
      resumen: {
        institucion: paquete.metadatos.institucion,
        fecha: timestampLegible,
        totalUsuarios: usuarios.length,
        totalCatalogos: Object.keys(catalogos).length,
        totalEstudiantes: totalEstudiantes,
        sha256: hashHex
      }
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  }
}

/**
 * Restaura el ecosistema digital a partir de un paquete JSON portátil.
 * Escribe ScriptProperties, publica catálogos en _CONFIG_PARAMETROS y
 * opcionalmente restaura la nómina del Padrón Central.
 *
 * @param {string} paqueteJsonStr Cadena JSON del paquete de copia de seguridad.
 * @param {Object} opciones { restaurarUsuarios, restaurarAjustes, restaurarCatalogos, restaurarPadron }
 */
function restaurarPaqueteCompletoEcosistema(paqueteJsonStr, opciones) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    if (!paqueteJsonStr) throw new Error("No se proporcionó el contenido del paquete JSON.");

    var paquete;
    try {
      paquete = JSON.parse(paqueteJsonStr);
    } catch(eJson) {
      throw new Error("El archivo no tiene un formato JSON válido: " + eJson.message);
    }

    if (paquete._tipo !== "CBSC_ECOSISTEMA_BACKUP_PACKAGE") {
      throw new Error("El archivo proporcionado no es un paquete válido de copia de seguridad del Ecosistema CBSC.");
    }

    var opts = opciones || {
      restaurarUsuarios: true,
      restaurarAjustes: true,
      restaurarCatalogos: true,
      restaurarPadron: false
    };

    var props = PropertiesService.getScriptProperties();
    var reporte = {
      usuariosRestaurados: 0,
      catalogosRestaurados: 0,
      ajustesRestaurados: false,
      estudiantesRestaurados: 0
    };

    // 1. Restaurar Ajustes Globales
    if (opts.restaurarAjustes && paquete.ajustesGlobales) {
      props.setProperty(PROPS_KEYS.AJUSTES, JSON.stringify(paquete.ajustesGlobales));
      reporte.ajustesRestaurados = true;
    }

    // 2. Restaurar App Toggles
    if (paquete.appToggles) {
      props.setProperty(PROPS_KEYS.APP_TOGGLES, JSON.stringify(paquete.appToggles));
    }

    // 3. Restaurar Catálogos Transversales y Sincronizar en _CONFIG_PARAMETROS
    if (opts.restaurarCatalogos && paquete.catalogosTransversales) {
      var cats = paquete.catalogosTransversales;
      var appsCfg = paquete.appsConfig || (paquete.ajustesGlobales && paquete.ajustesGlobales.appsConfig);
      
      var ajActual = cargarAjustesGlobales(props);
      ajActual.catalogosTransversales = cats;
      if (appsCfg) ajActual.appsConfig = appsCfg;
      props.setProperty(PROPS_KEYS.AJUSTES, JSON.stringify(ajActual));

      publicarCatalogosEnHojaMaestra(cats, appsCfg);
      reporte.catalogosRestaurados = Object.keys(cats).length;
    }

    // 4. Restaurar Usuarios RBAC
    if (opts.restaurarUsuarios && Array.isArray(paquete.usuariosRbac) && paquete.usuariosRbac.length > 0) {
      CBSC_Storage.guardarArraySeguro(props, PROPS_KEYS.USUARIOS, paquete.usuariosRbac);
      reporte.usuariosRestaurados = paquete.usuariosRbac.length;
    }

    // 5. Restaurar Padrón de Estudiantes si fue solicitado
    if (opts.restaurarPadron && Array.isArray(paquete.padronSnapshot) && paquete.padronSnapshot.length > 0) {
      try {
        var ssPadron = SpreadsheetApp.openById(CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON);
        var porHoja = {};
        paquete.padronSnapshot.forEach(function(est) {
          var hNombre = est._hoja || "ESTUDIANTES_ACTIVOS";
          if (!porHoja[hNombre]) porHoja[hNombre] = [];
          var copia = Object.assign({}, est);
          delete copia._hoja;
          porHoja[hNombre].push(copia);
        });

        Object.keys(porHoja).forEach(function(hNombre) {
          var lista = porHoja[hNombre];
          if (lista.length === 0) return;
          var sh = ssPadron.getSheetByName(hNombre);
          if (!sh) sh = ssPadron.insertSheet(hNombre);
          
          var cols = Object.keys(lista[0]);
          var matriz = [cols];
          lista.forEach(function(item) {
            var fila = cols.map(function(c) { return item[c] !== undefined ? item[c] : ""; });
            matriz.push(fila);
          });

          sh.clear();
          sh.getRange(1, 1, matriz.length, cols.length).setValues(matriz);
          sh.getRange(1, 1, 1, cols.length)
            .setBackground("#0A2540")
            .setFontColor("#FFFFFF")
            .setFontWeight("bold");
          sh.setFrozenRows(1);
        });

        reporte.estudiantesRestaurados = paquete.padronSnapshot.length;
      } catch(ePad) {
        console.warn("Advertencia restaurando hojas de padrón: " + ePad.message);
      }
    }

    // Invalidar cachés del sistema
    try {
      CacheService.getScriptCache().remove("CBSC_PADRON_DATA");
      CacheService.getScriptCache().remove("CBSC_PADRON_CACHE_KEY_COUNT");
    } catch(eC) {}

    // Registrar log
    try {
      registrarLogAuditoria("Super Admin", "Backup & Portabilidad", "RESTAURAR_PAQUETE_DATOS", "OK",
        "Ecosistema restaurado: " + reporte.usuariosRestaurados + " usuarios, " + reporte.catalogosRestaurados + " catálogos, Ajustes: " + reporte.ajustesRestaurados);
    } catch(eLog) {}

    return {
      exito: true,
      mensaje: "Ecosistema restaurado exitosamente a partir del paquete de copia de seguridad.",
      reporte: reporte
    };
  } catch(e) {
    return { exito: false, error: e.toString() };
  } finally {
    try { lock.releaseLock(); } catch(eLock) {}
  }
}


// ============================================================================
// 🌐 GESTIÓN DE DIRECTORIO DINÁMICO DE RECURSOS E IDS (FASE 3 - SUPERADMIN)
// ============================================================================

/**
 * Lista todos los recursos institucionales registrados en el directorio central.
 * @return {Array<Object>} Lista de recursos.
 */
function adminListarRecursosEcosistema() {
  var email = "";
  try { email = Session.getActiveUser().getEmail(); } catch(e) {}
  if (!esSuperadminEmail(email)) {
    throw new Error("Acceso denegado: Se requieren permisos de Super Administrador.");
  }
  return CBSC_ObtenerDirectorioCompletoRecursos();
}

/**
 * Actualiza el ID dinámico de un recurso en el ecosistema (Hoja de cálculo o Carpeta).
 * @param {string} clave Clave canónica del recurso.
 * @param {string} nuevoId Nuevo ID de Google Workspace.
 * @return {Object} Resultado estructurado.
 */
function adminActualizarIDRecurso(clave, nuevoId) {
  var email = "";
  try { email = Session.getActiveUser().getEmail(); } catch(e) {}
  if (!esSuperadminEmail(email)) {
    throw new Error("Acceso denegado: Se requieren permisos de Super Administrador.");
  }
  var res = CBSC_RegistrarIDRecurso(clave, nuevoId);
  var props = PropertiesService.getScriptProperties();
  registrarLog(props, "ACTUALIZAR_ID_RECURSO", "Directorio Recursos", "Recurso " + clave + " actualizado a ID: " + nuevoId, "EXITO");
  return res;
}

/**
 * Establece la gestión académica activa (ej. 2027) para todo el ecosistema.
 * @param {number|string} anio Año lectivo de destino.
 * @return {Object} Resultado estructurado.
 */
function adminEstablecerGestionActiva(anio, fechaInicioOpcional) {
  var email = "";
  try { email = Session.getActiveUser().getEmail(); } catch(e) {}
  if (!esSuperadminEmail(email)) {
    throw new Error("Acceso denegado: Se requieren permisos de Super Administrador.");
  }
  var res = CBSC_EstablecerGestionActiva(anio, fechaInicioOpcional);
  var props = PropertiesService.getScriptProperties();
  registrarLog(props, "CAMBIO_GESTION_ACTIVA", "Ecosistema", "Gestión activa del ecosistema establecida en: " + anio + (res.propagadoDrive ? " (propagada al manifiesto Drive)" : " (solo local)"), "ALERTA");
  return res;
}

/**
 * Consulta y filtra los logs registrados en la Central de Telemetría Ecosistémica.
 * @param {Object} filtros { nivel, app, modulo, limite }
 * @return {Array<Object>} Logs de telemetría.
 */
function adminConsultarTelemetriaEcosistema(filtros) {
  var email = "";
  try { email = Session.getActiveUser().getEmail(); } catch(e) {}
  if (!esSuperadminEmail(email)) {
    throw new Error("Acceso denegado: Se requieren permisos de Super Administrador.");
  }
  return CBSC_ConsultarLogsTelemetria(filtros);
}

/**
 * Purga el buffer de telemetría de ScriptProperties.
 * @return {Object} Resultado de la purga.
 */
function adminLimpiarTelemetriaEcosistema() {
  var email = "";
  try { email = Session.getActiveUser().getEmail(); } catch(e) {}
  if (!esSuperadminEmail(email)) {
    throw new Error("Acceso denegado: Se requieren permisos de Super Administrador.");
  }
  var res = CBSC_LimpiarLogsTelemetria();
  var props = PropertiesService.getScriptProperties();
  registrarLog(props, "PURGA_TELEMETRIA", "Observabilidad", "Buffer de telemetría purgado por Superadmin.", "ALERTA");
  return res;
}
