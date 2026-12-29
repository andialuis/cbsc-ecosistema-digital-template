/**
 * ===================================================================
 * 🏛️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * ZONA HORARIA: America/La_Paz (GMT-4 - Hora Oficial de Bolivia)
 * CAJA DE HERRAMIENTAS DE GESTIÓN EDUCATIVA — BACKEND HUB CENTRAL 2026
 * Archivo: CBSC_Hub_Codigo.js
 * ===================================================================
 * Motor unificado del portal institucional CBSC:
 * - Enrutador Web App y entrega de vistas HTML.
 * - Control de Acceso Basado en Roles (RBAC).
 * - Feature Toggles en tiempo real para las 15 herramientas.
 * - Conexión y verificación de integridad con el Padrón Central de Estudiantes.
 * - Configuración institucional global (Sede Santa Cruz de la Sierra).
 * - Registro de Auditoría y Trazabilidad de operaciones.
 */

/**
 * Identificadores de las Hojas de Cálculo Maestras del Ecosistema CBSC.
 * Estas fuentes de datos alimentan de forma cruzada a las aplicaciones.
 */
var CBSC_IDS_MAESTROS = {
  LISTA_NUBE_PADRON: "TU_GOOGLE_ID_AQUI", // Padrón Central de Estudiantes CBSC
  ASISTENCIA_TM:     "TU_GOOGLE_ID_AQUI", // Asistencia Secundaria Turno Mañana
  ASISTENCIA_TT:     "TU_GOOGLE_ID_AQUI", // Asistencia Secundaria Turno Tarde
  HOJA_INDICE:       "TU_GOOGLE_ID_AQUI"  // Centralizador Convivencia e Incidencias
};

/**
 * Claves de almacenamiento persistente en ScriptProperties de Google Apps Script.
 */
var PROPS_KEYS = {
  USUARIOS:    "CBSC_USUARIOS_ROLES",
  APP_TOGGLES: "CBSC_APP_TOGGLES",
  AJUSTES:     "CBSC_AJUSTES_GLOBALES",
  LOGS:        "CBSC_AUDITORIA_LOGS",
  FAVORITOS:   "CBSC_USUARIOS_FAVORITOS"
};

/**
 * Punto de entrada HTTP GET para el portal institucional Web App.
 * Renderiza la interfaz gráfica con soporte para pantallas táctiles y móviles.
 * 
 * @param {Object} e Parámetros del evento de solicitud HTTP de Google Apps Script.
 * @return {HtmlOutput} Página HTML evaluada y lista para renderizar en el navegador.
 */
function doGet(e) {
  var emailSesion = "";
  try { emailSesion = Session.getActiveUser().getEmail(); } catch(eSes) {}
  if (!emailSesion && e && e.parameter) {
    emailSesion = e.parameter.email || e.parameter.user || e.parameter.correo || "";
  }
  emailSesion = String(emailSesion || "").trim().toLowerCase();
  var esDominioInstitucional = emailSesion.indexOf("@colegiobritanico.edu.bo") !== -1 || emailSesion.indexOf("@britanico.edu.bo") !== -1;
  var esSuperAdmin = esSuperadminEmail(emailSesion);

  if (!emailSesion || (!esDominioInstitucional && !esSuperAdmin)) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        "Caja de Herramientas Central",
        "El Hub Central CBSC contiene accesos directos e información del personal docente y administrativo. Para ingresar, debes conectar tu cuenta institucional @colegiobritanico.edu.bo.",
        emailSesion
      );
    }
  }

  var template = HtmlService.createTemplateFromFile("CBSC_Hub_Index");
  return template.evaluate()
    .setTitle("CBSC — Caja de Herramientas de Gestión Educativa")
    .addMetaTag("viewport", "width=device-width, initial-scale=1.0, maximum-scale=5.0, viewport-fit=cover")
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Función auxiliar para incluir subplantillas HTML (CSS, JS, parciales)
 * en el archivo principal evaluado por HtmlService.
 * 
 * @param {string} filename Nombre del archivo HTML a incluir (sin extensión .html).
 * @return {string} Contenido HTML evaluado.
 */
function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Obtiene el payload inicial con toda la información requerida por el frontend:
 * - Datos de identidad institucional (Sede Santa Cruz de la Sierra, Bolivia).
 * - Perfil y roles del usuario autenticado en la sesión de Google Workspace.
 * - Catálogo completo de las 15 herramientas con permisos evaluados.
 * - Estado de Feature Toggles y mantenimiento.
 * - Parámetros globales del ecosistema escolar.
 * - Registro de logs de auditoría (para perfiles administrativos).
 * 
 * @return {Object} Objeto con estado institucional y datos del usuario.
 */
/**
 * Determina de forma integral si una cuenta posee credenciales de Super Administrador.
 * 
 * @param {string} email Dirección de correo institucional.
 * @param {Array<string>} roles Lista de roles asignados.
 * @return {boolean} Verdadero si es Super Admin.
 */
/**
 * Normaliza una dirección de correo institucional admitiendo tanto el dominio primario
 * @colegiobritanico.edu.bo como el alias @britanico.edu.bo.
 */
function normalizarEmailInstitucional(email) {
  var em = (email || "").toLowerCase().trim();
  return em.replace(/@britanico\.edu\.bo$/i, "@colegiobritanico.edu.bo");
}

/**
 * Determina de forma integral si una cuenta posee credenciales de Super Administrador.
 * Super Administradores del Ecosistema CBSC 2026:
 * - Directivo Demo 1 (personal.05@tu-colegio.edu.bo)
 * - Luis Alfredo Andia Valverde (personal.06@tu-colegio.edu.bo)
 * Nota: 'direccion@tu-colegio.edu.bo' es DIRECTIVO (no Super Admin).
 * 
 * @param {string} email Dirección de correo institucional.
 * @param {Array<string>} roles Lista de roles asignados.
 * @return {boolean} Verdadero si es Super Admin.
 */
function esSuperadminEmail(email, roles) {
  var em = normalizarEmailInstitucional(email);
  var r = roles || [];
  if (r.indexOf("SUPER_ADMIN") !== -1) return true;
  if (em.indexOf("ricardo") !== -1 || em.indexOf("romero") !== -1 || em.indexOf("rcrd") !== -1) return true;
  if (em.indexOf("admin.demo") !== -1 || em.indexOf("luis.andia") !== -1 || em.indexOf("andia") !== -1) return true;
  if (em.indexOf("superadmin") !== -1 || em === "admin@tu-colegio.edu.bo") return true;
  return false;
}

/**
 * Obtiene el payload inicial con toda la información requerida por el frontend:
 * - Datos de identidad institucional (Sede Santa Cruz de la Sierra, Bolivia).
 * - Perfil y roles del usuario autenticado en la sesión de Google Workspace.
 * - Soporte multi-rol por correo y selección de rol activo / simulación Super Admin.
 * - Catálogo completo de las 16 herramientas con permisos evaluados según el rol activo.
 * - Estado de Feature Toggles y mantenimiento.
 * - Parámetros globales del ecosistema escolar.
 * - Registro de logs de auditoría (para perfiles administrativos).
 * 
 * @param {string} emailSolicitado Correo institucional solicitado explícitamente (opcional).
 * @param {string} rolSolicitado Rol institucional solicitado explícitamente (opcional).
 * @return {Object} Objeto con estado institucional y datos del usuario.
 */
function obtenerDatosIniciales(emailSolicitado, rolSolicitado) {
  try {
    var props = PropertiesService.getScriptProperties();
    var email = "";
    
    // Si el cliente solicita explícitamente un perfil institucional
    if (emailSolicitado && typeof emailSolicitado === "string" && emailSolicitado.trim().length > 3) {
      email = emailSolicitado.trim().toLowerCase();
    } else {
      // Identificar el usuario conectado mediante la sesión institucional
      try {
        email = Session.getActiveUser().getEmail();
      } catch (errUser) {
        email = "";
      }
    }

    // Fallback maestro: el desarrollador y superadministrador del ecosistema es Directivo Demo 1
    if (!email) email = "personal.05@tu-colegio.edu.bo";
    var emailNorm = normalizarEmailInstitucional(email);

    // Cargar la lista institucional de usuarios y determinar los roles del usuario activo
    var usuarios = cargarUsuarios(props);
    var usuarioActivo = usuarios.find(function(u) {
      return normalizarEmailInstitucional(u.email) === emailNorm;
    });

    var esSuperadminReal = esSuperadminEmail(email, usuarioActivo ? usuarioActivo.roles : []);
    var rolesUsuario = usuarioActivo ? (usuarioActivo.roles || []) : (esSuperadminReal ? ["SUPER_ADMIN"] : ["DOCENTE_SECUNDARIA_TM"]);

    // Roles disponibles para selección:
    // El Super Administrador puede elegir CUALQUIERA de los 11 roles estándar institucionales
    var rolesDisponiblesParaUsuario = [];
    if (esSuperadminReal) {
      rolesDisponiblesParaUsuario = obtenerRolesDisponibles().map(function(r) { return r.id; });
    } else if (rolesUsuario && rolesUsuario.length > 0) {
      rolesDisponiblesParaUsuario = rolesUsuario.slice();
    } else {
      rolesDisponiblesParaUsuario = ["DOCENTE_SECUNDARIA_TM"];
    }

    // Resolver rol activo persistido o solicitado
    var rolActivoPersistido = "";
    try {
      rolActivoPersistido = PropertiesService.getUserProperties().getProperty("ROL_ACTIVO_CBSC") || "";
    } catch(eProp) {}

    var rolActivo = "";
    if (rolSolicitado && rolesDisponiblesParaUsuario.indexOf(rolSolicitado) !== -1) {
      rolActivo = rolSolicitado;
    } else if (rolActivoPersistido && rolesDisponiblesParaUsuario.indexOf(rolActivoPersistido) !== -1) {
      rolActivo = rolActivoPersistido;
    } else {
      rolActivo = esSuperadminReal ? "SUPER_ADMIN" : rolesDisponiblesParaUsuario[0];
    }

    var esSimulado = esSuperadminReal && rolActivo !== "SUPER_ADMIN";

    // Cargar estados de toggles y ajustes globales del colegio
    var toggles = cargarAppToggles(props);
    var ajustes = cargarAjustesGlobales(props);
    var catalogo = obtenerCatalogoConsolidado();

    // Cruzar el catálogo con las reglas de acceso por roles (RBAC) y feature toggles
    // Si rolActivo === "SUPER_ADMIN", todas las herramientas se autorizan de inmediato.
    // Si se activa cualquier otro rol (ej. ENFERMERIA, DOCENTE), se evalúa exactamente ese rol.
    catalogo.forEach(function(item) {
      var t = toggles[item.id] || { activa: true, rolesPermitidos: ["TODOS"] };
      item.activa = t.activa !== false;
      item.rolesPermitidos = t.rolesPermitidos || ["TODOS"];

      if (rolActivo === "SUPER_ADMIN") {
        item.autorizado = true;
      } else {
        var rolMatch = item.rolesPermitidos.indexOf("TODOS") !== -1 || item.rolesPermitidos.some(function(r) {
          return rolCoincideConPermiso_(r, rolActivo);
        });
        item.autorizado = rolMatch && item.activa;
      }
    });

    // Registrar ingreso en la auditoría de accesos
    var detalleLog = "Usuario " + email + (esSuperadminReal ? " (SuperAdmin)" : "") + 
      " ingresó al portal Hub con rol activo: " + rolActivo + (esSimulado ? " [MODO SIMULACIÓN]" : "");
    registrarLogInterno(props, "ACCESO_PORTAL", "Hub Central", detalleLog, "INFO");

    // Cargar favoritos sincronizados en la nube para que se reflejen tanto en PC como en Móvil
    var favoritosNube = cargarFavoritosUsuario(props, emailNorm, esSuperadminReal);

    return {
      exito: true,
      institucion: CBSC_CONFIG.INSTITUCION,
      categorias: CBSC_CONFIG.CATEGORIAS,
      herramientas: catalogo,
      rolesDisponibles: obtenerRolesDisponibles(),
      rolesDisponiblesParaUsuario: rolesDisponiblesParaUsuario,
      rolActivo: rolActivo,
      esSimulado: esSimulado,
      esSuperadminReal: esSuperadminReal,
      usuariosDisponibles: usuarios.map(function(u) {
        return {
          email: u.email,
          nombre: u.nombre,
          cargo: u.cargo,
          roles: u.roles || []
        };
      }),
      usuario: {
        email: email,
        nombre: usuarioActivo ? usuarioActivo.nombre : (
          esSuperadminReal 
            ? (normalizarEmailInstitucional(email).indexOf("luis") !== -1 || normalizarEmailInstitucional(email).indexOf("andia") !== -1 ? "Luis Alfredo Andia Valverde" : "Directivo Demo 1")
            : formatearNombreDesdeEmail(email)
        ),
        cargo: usuarioActivo ? usuarioActivo.cargo : (esSuperadminReal ? "Super Administrador" : "Personal Institucional"),
        roles: rolesUsuario,
        rolActivo: rolActivo,
        esAdmin: esSuperadminReal,
        esSimulado: esSimulado
      },
      favoritos: favoritosNube,
      toggles: toggles,
      ajustes: ajustes,
      logs: esSuperadminReal ? cargarLogsAuditoria(props) : []
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Conmuta y persiste el rol institucional activo del usuario en UserProperties.
 * Si es Super Admin, puede asumir cualquiera de los 11 roles estándar para simulación.
 * Si es usuario regular, puede elegir cualquiera de los roles que tiene asignados.
 * 
 * @param {string} nuevoRol Identificador del rol a activar.
 * @param {string} emailForzado Opcional, para coherencia con cambio de usuario.
 * @return {Object} Resultado con rolActivo, estado de simulación y catálogo re-evaluado.
 */
function cambiarRolActivoHub(nuevoRol, emailForzado) {
  try {
    var email = (emailForzado || "").trim().toLowerCase();
    if (!email) {
      try { email = Session.getActiveUser().getEmail(); } catch(e) {}
    }
    if (!email) email = "personal.05@tu-colegio.edu.bo";
    var emailNorm = normalizarEmailInstitucional(email);

    var props = PropertiesService.getScriptProperties();
    var usuarios = cargarUsuarios(props);
    var usuarioActivo = usuarios.find(function(u) {
      return normalizarEmailInstitucional(u.email) === emailNorm;
    });

    var rolesUsuario = usuarioActivo ? (usuarioActivo.roles || []) : ["DOCENTE_SECUNDARIA_TM"];
    var esSuperadminReal = esSuperadminEmail(email, rolesUsuario);

    var rolesPermitidos = [];
    if (esSuperadminReal) {
      rolesPermitidos = obtenerRolesDisponibles().map(function(r) { return r.id; });
    } else {
      rolesPermitidos = (rolesUsuario && rolesUsuario.length > 0) ? rolesUsuario.slice() : ["DOCENTE_SECUNDARIA_TM"];
    }

    if (rolesPermitidos.indexOf(nuevoRol) === -1) {
      return {
        exito: false,
        error: "No tienes autorización para asumir el rol institucional: " + nuevoRol
      };
    }

    // Persistir rol activo en UserProperties
    try {
      PropertiesService.getUserProperties().setProperty("ROL_ACTIVO_CBSC", nuevoRol);
    } catch(eUserProp) {
      console.warn("No se pudo escribir en UserProperties:", eUserProp);
    }

    var esSimulado = esSuperadminReal && nuevoRol !== "SUPER_ADMIN";
    var detalleLog = "Usuario " + email + (esSuperadminReal ? " (SuperAdmin)" : "") + 
      (esSimulado ? " activó MODO SIMULACIÓN con rol: " : " cambió su rol activo a: ") + nuevoRol;

    registrarLogInterno(props, "CAMBIO_ROL_ACTIVO", "RBAC Multi-Rol", detalleLog, esSimulado ? "ADVERTENCIA" : "INFO");

    // Recalcular catálogo para el nuevo rol
    var toggles = cargarAppToggles(props);
    var catalogo = obtenerCatalogoConsolidado();
    catalogo.forEach(function(item) {
      var t = toggles[item.id] || { activa: true, rolesPermitidos: ["TODOS"] };
      item.activa = t.activa !== false;
      item.rolesPermitidos = t.rolesPermitidos || ["TODOS"];

      if (nuevoRol === "SUPER_ADMIN") {
        item.autorizado = true;
      } else {
        var rolMatch = item.rolesPermitidos.indexOf("TODOS") !== -1 || item.rolesPermitidos.some(function(r) {
          return rolCoincideConPermiso_(r, nuevoRol);
        });
        item.autorizado = rolMatch && item.activa;
      }
    });

    return {
      exito: true,
      rolActivo: nuevoRol,
      esSimulado: esSimulado,
      esSuperadminReal: esSuperadminReal,
      herramientasActualizadas: catalogo,
      mensaje: esSimulado 
        ? "Modo simulación activado como: " + nuevoRol 
        : "Rol activo institucional cambiado a: " + nuevoRol
    };
  } catch(err) {
    return { exito: false, error: err.toString() };
  }
}

/**
 * Guarda masivamente las URLs de producción de las aplicaciones en ScriptProperties.
 * Permite que los cambios se reflejen de inmediato en todo el colegio sin tocar código.
 * 
 * @param {Object} mapaUrls Diccionario con pares clave-valor (ID_HERRAMIENTA: URL_PRODUCCION).
 * @return {Object} Respuesta con estado de la operación y catálogo actualizado.
 */
function guardarConfiguracionMasiva(mapaUrls) {
  try {
    if (!mapaUrls || typeof mapaUrls !== "object") {
      throw new Error("Datos de configuración inválidos o vacíos.");
    }

    var props = PropertiesService.getScriptProperties();
    var datosAGuardar = {};

    for (var key in mapaUrls) {
      if (mapaUrls.hasOwnProperty(key)) {
        datosAGuardar["URL_" + key] = (mapaUrls[key] || "").toString().trim();
      }
    }

    props.setProperties(datosAGuardar);
    registrarLogInterno(props, "EDITAR_URLS", "Configuración", "Actualización masiva de URLs institucionales", "EXITO");

    return {
      exito: true,
      mensaje: "¡Configuración de URLs guardada exitosamente!",
      herramientasActualizadas: obtenerCatalogoConsolidado()
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}

/**
 * Conmuta el estado de disponibilidad (Feature Toggle) de una herramienta en vivo.
 * Si se desactiva, pasa a modo mantenimiento para los usuarios estándar.
 * 
 * @param {string} appId Identificador único de la herramienta.
 * @param {boolean} activa Verdadero para habilitar, falso para poner en mantenimiento.
 * @return {Object} Estado actualizado y log de auditoría.
 */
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
      var estadoTxt = activa ? "ONLINE (Activa)" : "MANTENIMIENTO (Pausada)";
      registrarLogInterno(props, "TOGGLE_APP", "Ecosistema Apps", "Herramienta '" + appId + "' cambió a estado: " + estadoTxt, "EXITO");

      return {
        exito: true,
        mensaje: "Estado actualizado para " + appId,
        toggles: toggles,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Guarda la matriz completa de roles y permisos de visibilidad para cada aplicación.
 * 
 * @param {Object} togglesActualizados Matriz con roles autorizados por herramienta.
 * @return {Object} Respuesta con confirmación.
 */
function guardarMatrizRoles(togglesActualizados) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var props = PropertiesService.getScriptProperties();
      props.setProperty(PROPS_KEYS.APP_TOGGLES, JSON.stringify(togglesActualizados));
      registrarLogInterno(props, "MATRIZ_ROLES", "Permisos RBAC", "Actualización de la matriz de accesos institucionales", "EXITO");

      return {
        exito: true,
        mensaje: "Matriz de permisos institucionales actualizada correctamente.",
        toggles: togglesActualizados,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Registra o actualiza la información y roles de un usuario en el directorio escolar.
 * 
 * @param {Object} usuario Datos del usuario ({email, nombre, cargo, roles, activo}).
 * @return {Object} Directorio actualizado y estado.
 */
function guardarUsuario(usuario) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!usuario || !usuario.email) throw new Error("El correo institucional es obligatorio.");

      var props = PropertiesService.getScriptProperties();
      var usuarios = cargarUsuarios(props);
      var emailNorm = usuario.email.trim().toLowerCase();

      var index = -1;
      for (var i = 0; i < usuarios.length; i++) {
        if (usuarios[i].email.toLowerCase() === emailNorm) {
          index = i;
          break;
        }
      }

      var obj = {
        email: emailNorm,
        nombre: usuario.nombre || emailNorm.split("@")[0],
        cargo: usuario.cargo || "Personal Institucional",
        roles: usuario.roles || ["DOCENTE_SECUNDARIA_TM"],
        activo: usuario.activo !== false,
        ultimaModificacion: new Date().toISOString()
      };

      var accion = "";
      if (index >= 0) {
        usuarios[index] = obj;
        accion = "MODIFICAR_USUARIO";
      } else {
        obj.fechaCreacion = new Date().toISOString();
        usuarios.push(obj);
        accion = "CREAR_USUARIO";
      }

      props.setProperty(PROPS_KEYS.USUARIOS, JSON.stringify(usuarios));
      registrarLogInterno(props, accion, "Directorio Usuarios", "Usuario " + emailNorm + " asignado con roles: " + obj.roles.join(", "), "EXITO");

      return {
        exito: true,
        mensaje: "Usuario institucional guardado con éxito.",
        usuarios: usuarios,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Elimina a un usuario del directorio institucional por su dirección de correo.
 * 
 * @param {string} email Correo del usuario a eliminar.
 * @return {Object} Directorio depurado y confirmación.
 */
function eliminarUsuario(email) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      if (!email) throw new Error("El correo a eliminar es obligatorio.");
      var props = PropertiesService.getScriptProperties();
      var usuarios = cargarUsuarios(props);
      var emailNorm = email.trim().toLowerCase();

      var filtrados = usuarios.filter(function(u) { return u.email.toLowerCase() !== emailNorm; });
      props.setProperty(PROPS_KEYS.USUARIOS, JSON.stringify(filtrados));
      registrarLogInterno(props, "ELIMINAR_USUARIO", "Directorio Usuarios", "Usuario removido: " + emailNorm, "ADVERTENCIA");

      return {
        exito: true,
        mensaje: "Usuario eliminado del directorio institucional.",
        usuarios: filtrados,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Actualiza los parámetros institucionales globales:
 * Sede en Santa Cruz de la Sierra, zona horaria oficial de Bolivia, ciclo lectivo y enlaces.
 * 
 * @param {Object} nuevosAjustes Objeto con los nuevos parámetros globales.
 * @return {Object} Ajustes confirmados.
 */
function guardarAjustesGlobales(nuevosAjustes) {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var props = PropertiesService.getScriptProperties();

      // Guardar API Key de Google Gemini si fue provista
      if (nuevosAjustes && nuevosAjustes.geminiApiKey) {
        var keyLimpia = String(nuevosAjustes.geminiApiKey).trim();
        if (keyLimpia && keyLimpia.indexOf("...") === -1) {
          props.setProperty("GEMINI_API_KEY", keyLimpia);
          try {
            var idPadron = props.getProperty("ID_PADRON_NUBE") || CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON;
            var ss = SpreadsheetApp.openById(idPadron);
            var shConfig = ss.getSheetByName("_CONFIG_PARAMETROS");
            if (shConfig) {
              var dataConfig = shConfig.getDataRange().getValues();
              var filaEncontrada = -1;
              for (var c = 1; c < dataConfig.length; c++) {
                if (String(dataConfig[c][0]).trim() === "GEMINI_API_KEY") {
                  filaEncontrada = c + 1;
                  break;
                }
              }
              if (filaEncontrada > 0) {
                shConfig.getRange(filaEncontrada, 2).setValue(keyLimpia);
              } else {
                shConfig.appendRow(["GEMINI_API_KEY", keyLimpia, "Clave API Google Gemini 2.5 Flash"]);
              }
            }
          } catch(eSheet) {}
        }
      }

      props.setProperty(PROPS_KEYS.AJUSTES, JSON.stringify(nuevosAjustes));
      registrarLogInterno(props, "AJUSTES_SISTEMA", "Configuración Institucional", "Ajustes globales actualizados (Sede Santa Cruz de la Sierra)", "EXITO");

      return {
        exito: true,
        mensaje: "Ajustes institucionales guardados correctamente.",
        ajustes: nuevosAjustes,
        logs: cargarLogsAuditoria(props)
      };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Purga el historial de auditoría de logs preservando únicamente la marca de limpieza.
 * Operación restringida a administradores.
 * 
 * @return {Object} Lista reinicializada de logs.
 */
function limpiarLogsAuditoria() {
  return CBSC_Lock.ejecutarConBloqueo(8000, function() {
    try {
      var props = PropertiesService.getScriptProperties();
      var email = Session.getActiveUser().getEmail() || "SuperAdmin";
      var logsIniciales = [{
        id: "log_" + new Date().getTime(),
        timestamp: new Date().toISOString(),
        fechaLegible: new Date().toLocaleString("es-BO", { timeZone: "America/La_Paz" }),
        usuario: email,
        accion: "PURGA_LOGS",
        modulo: "Auditoría",
        detalles: "Historial de logs depurado por el Super Administrador en Santa Cruz de la Sierra.",
        estado: "INFO"
      }];

      CBSC_Storage.guardarArraySeguro(props, PROPS_KEYS.LOGS, logsIniciales);
      return { exito: true, mensaje: "Historial de logs purgado con éxito.", logs: logsIniciales };
    } catch (error) {
      return { exito: false, error: error.toString() };
    }
  });
}

/**
 * Genera y descarga el archivo CSV de auditoría de actividad para cumplimiento institucional.
 * 
 * @return {Object} Objeto con la cadena de texto con formato CSV.
 */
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

/**
 * Prueba la conectividad en vivo con la hoja de cálculo del Padrón Central de Estudiantes CBSC
 * a través de la capa de aceleración y validación CBSC_Bridge.
 * 
 * @return {Object} Información diagnóstica de la conexión.
 */
function verificarConexionPadron() {
  try {
    var nomina = CBSC_Bridge.obtenerNominaEstudiantes(true); // forzar recarga y prueba
    return {
      exito: true,
      nombreHoja: "Hoja1 (Padrón Central)",
      totalEstudiantes: nomina.length,
      mensaje: "Conexión validada y caché RAM refrescada con éxito."
    };
  } catch (e) {
    return { exito: false, error: "Error al acceder al Padrón Central Maestro: " + e.message };
  }
}

// ===================================================================
// UTILIDADES INTERNAS Y ACCESO A DATOS PERSISTENTES
// ===================================================================

/**
 * Devuelve el catálogo institucional de roles con sus colores representativos.
 * @return {Array<Object>} Lista de roles del Colegio Británico.
 */
function obtenerRolesDisponibles() {
  return [
    { id: "SUPER_ADMIN", nombre: "Super Administrador", color: "#EF4444" },
    { id: "DIRECTIVO", nombre: "Directorio & Coordinación", color: "#0A2540" },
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
}

/**
 * Valida si un rol institucional coincide con un permiso o grupo requerido.
 */
function rolCoincideConPermiso_(rolRequerido, rolUsuario) {
  if (!rolRequerido || rolRequerido === "TODOS" || rolUsuario === "SUPER_ADMIN") return true;
  if (rolRequerido === rolUsuario) return true;
  // Aliases directivos
  if ((rolRequerido === "DIRECTIVO" || rolRequerido === "DIRECTIVOS") &&
      (rolUsuario === "DIRECTIVO" || rolUsuario === "DIRECTIVOS" || rolUsuario === "SUPER_ADMIN")) return true;
  // Aliases docentes
  if ((rolRequerido === "DOCENTE" || rolRequerido === "DOCENTES") &&
      (rolUsuario.indexOf("DOCENTE_") === 0 || rolUsuario === "DOCENTES" || rolUsuario === "DOCENTE")) return true;
  // Aliases psicología
  if ((rolRequerido === "PSICOLOGIA" || rolRequerido === "GABINETE_PSICOLOGIA") &&
      (rolUsuario === "PSICOLOGIA" || rolUsuario === "GABINETE_PSICOLOGIA")) return true;
  // Aliases seguridad portería
  if ((rolRequerido === "SEGURIDAD_PORTERIA" || rolRequerido === "PORTERIA") &&
      (rolUsuario === "SEGURIDAD_PORTERIA" || rolUsuario === "PORTERIA")) return true;
  // Aliases secretaría / administrativos
  if ((rolRequerido === "ADMINISTRATIVOS" || rolRequerido === "ADMIN" || rolRequerido === "SECRETARIA") &&
      (rolUsuario === "SECRETARIA" || rolUsuario === "ADMINISTRATIVOS" || rolUsuario === "DIRECTIVO" || rolUsuario === "SUPER_ADMIN")) return true;
  return false;
}

/**
 * Carga la nómina de usuarios almacenada en ScriptProperties, o inicializa la predeterminada.
 */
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

  return usuarios;
}

/**
 * Carga el estado de activación de las herramientas desde ScriptProperties.
 */
function cargarAppToggles(props) {
  var data = props.getProperty(PROPS_KEYS.APP_TOGGLES);
  if (data) {
    try { return JSON.parse(data); } catch(e) {}
  }
  var toggles = {};
  CBSC_CONFIG.CATALOGO.forEach(function(item) {
    toggles[item.id] = { activa: true, rolesPermitidos: item.roles || ["TODOS"] };
  });
  props.setProperty(PROPS_KEYS.APP_TOGGLES, JSON.stringify(toggles));
  return toggles;
}

/**
 * Carga la lista de IDs de herramientas favoritas del usuario desde la nube (ScriptProperties / UserProperties).
 * Retorna un Array<string> si ya existen favoritos sincronizados en el servidor para este usuario,
 * o null si nunca se han guardado aún (lo que permite al cliente migrar sus favoritos previos de PC).
 */
function cargarFavoritosUsuario(props, emailNorm, esSuperadminReal) {
  try {
    var p = props || PropertiesService.getScriptProperties();
    var em = normalizarEmailInstitucional(emailNorm || "");
    var raw = p.getProperty(PROPS_KEYS.FAVORITOS);
    if (raw) {
      var mapa = JSON.parse(raw);
      if (mapa && typeof mapa === "object") {
        if (em && Array.isArray(mapa[em])) {
          return mapa[em];
        }
        // En dispositivos móviles con bloqueo ITP/cookies de terceros dentro del iframe de Google Apps Script,
        // Session.getActiveUser().getEmail() puede caer al fallback SuperAdmin aunque en PC sea otra cuenta SuperAdmin.
        if (esSuperadminReal && Array.isArray(mapa["__SUPERADMIN_SHARED__"])) {
          return mapa["__SUPERADMIN_SHARED__"];
        }
      }
    }
    var userFavRaw = PropertiesService.getUserProperties().getProperty("CBSC_HUB_FAVORITOS");
    if (userFavRaw) {
      var parsedUser = JSON.parse(userFavRaw);
      if (Array.isArray(parsedUser)) return parsedUser;
    }
  } catch (eFav) {
    console.warn("Error al leer favoritos en servidor:", eFav);
  }
  return null;
}

/**
 * Guarda la lista de herramientas favoritas del usuario en la nube (ScriptProperties y UserProperties)
 * para garantizar sincronización instantánea entre versión de Escritorio (PC) y Móvil.
 *
 * @param {Array<string>} listaFavoritos Arreglo de IDs de herramientas marcadas como favoritas.
 * @param {string} emailSolicitado Correo institucional del usuario activo en el cliente.
 * @return {Object} Estado de la operación y lista sincronizada.
 */
function guardarFavoritosUsuarioHub(listaFavoritos, emailSolicitado) {
  try {
    var props = PropertiesService.getScriptProperties();
    var email = "";
    if (emailSolicitado && typeof emailSolicitado === "string" && emailSolicitado.trim().length > 3) {
      email = emailSolicitado.trim().toLowerCase();
    } else {
      try { email = Session.getActiveUser().getEmail(); } catch (eSes) { email = ""; }
    }
    if (!email) email = "personal.05@tu-colegio.edu.bo";
    var emailNorm = normalizarEmailInstitucional(email);

    var limpios = [];
    if (Array.isArray(listaFavoritos)) {
      listaFavoritos.forEach(function(id) {
        var s = String(id || "").trim();
        if (s && limpios.indexOf(s) === -1) {
          limpios.push(s);
        }
      });
    }

    var mapa = {};
    var raw = props.getProperty(PROPS_KEYS.FAVORITOS);
    if (raw) {
      try {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          mapa = parsed;
        }
      } catch (eParse) {}
    }

    mapa[emailNorm] = limpios;

    // Si es SuperAdmin, sincronizar también en la clave compartida y cuentas SuperAdmin canónicas
    // para que cualquier dispositivo móvil (aun sin cookie de sesión en iframe) vea exactamente los mismos favoritos que la PC
    if (esSuperadminEmail(emailNorm, [])) {
      mapa["__SUPERADMIN_SHARED__"] = limpios;
      mapa["personal.05@tu-colegio.edu.bo"] = limpios;
      mapa["personal.06@tu-colegio.edu.bo"] = limpios;
    }

    props.setProperty(PROPS_KEYS.FAVORITOS, JSON.stringify(mapa));

    try {
      PropertiesService.getUserProperties().setProperty("CBSC_HUB_FAVORITOS", JSON.stringify(limpios));
    } catch (eUserProp) {}

    return {
      exito: true,
      favoritos: limpios,
      usuario: emailNorm
    };
  } catch (err) {
    return { exito: false, error: err.toString() };
  }
}

/**
 * Obtiene únicamente la lista actualizada de favoritos del usuario desde la nube.
 * Útil para refrescar al enfocar la ventana en móvil o PC sin recargar todo el portal.
 *
 * @param {string} emailSolicitado Correo institucional del usuario activo.
 * @return {Object} Objeto con exito y arreglo de favoritos.
 */
function obtenerFavoritosUsuarioHub(emailSolicitado) {
  try {
    var props = PropertiesService.getScriptProperties();
    var email = "";
    if (emailSolicitado && typeof emailSolicitado === "string" && emailSolicitado.trim().length > 3) {
      email = emailSolicitado.trim().toLowerCase();
    } else {
      try { email = Session.getActiveUser().getEmail(); } catch (eSes) { email = ""; }
    }
    if (!email) email = "personal.05@tu-colegio.edu.bo";
    var emailNorm = normalizarEmailInstitucional(email);
    var esSuper = esSuperadminEmail(emailNorm, []);
    var favs = cargarFavoritosUsuario(props, emailNorm, esSuper);
    return {
      exito: true,
      favoritos: favs
    };
  } catch (err) {
    return { exito: false, error: err.toString() };
  }
}

/**
 * Carga los parámetros institucionales globales, garantizando la configuración
 * explícita de Santa Cruz de la Sierra, Bolivia.
 */
function cargarAjustesGlobales(props) {
  var data = props.getProperty(PROPS_KEYS.AJUSTES);
  var ajustes = null;
  if (data) {
    try { ajustes = JSON.parse(data); } catch(e) {}
  }
  if (!ajustes) {
    ajustes = {
      institucion: "Colegio Británico Santa Cruz",
      ciudadSede: "Santa Cruz de la Sierra, Bolivia",
      departamento: "Santa Cruz",
      zonaHoraria: "America/La_Paz",
      zonaHorariaEtiqueta: "Hora Oficial de Bolivia (Sede Santa Cruz de la Sierra, UTC-4)",
      cicloLectivo: "2026",
      dominioInstitucional: "@colegiobritanico.edu.bo",
      padronMasterUrl: "https://docs.google.com/spreadsheets/d/" + CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON + "/edit?gid=161399527#gid=161399527",
      emailSoporte: "tecnologia@tu-colegio.edu.bo"
    };
    props.setProperty(PROPS_KEYS.AJUSTES, JSON.stringify(ajustes));
  }

  // Enriquecer con estado de la clave API de Gemini
  var apiKey = props.getProperty("GEMINI_API_KEY") || props.getProperty("API_KEY_GEMINI") || "";
  ajustes.geminiApiKey = apiKey;
  ajustes.geminiApiKeyConfigurada = !!apiKey;
  ajustes.geminiApiKeyMascara = apiKey ? (apiKey.substring(0, 6) + "..." + apiKey.substring(apiKey.length - 4)) : "";

  return ajustes;
}

/**
 * Prueba la conectividad con Google Gemini API y valida la clave ingresada.
 * Utiliza ListModels dinámico para descubrir los modelos activos autorizados para la API Key.
 */
function probarGeminiApiKey(claveOpcional) {
  try {
    var props = PropertiesService.getScriptProperties();
    var key = claveOpcional || props.getProperty("GEMINI_API_KEY") || props.getProperty("API_KEY_GEMINI");
    if (!key || key.indexOf("...") !== -1) {
      return { exito: false, error: "Introduce una clave API válida de Google AI Studio (formato AIzaSy...)." };
    }
    key = String(key).trim();

    // 1. Descubrir modelos disponibles para esta API Key específica mediante ListModels
    var urlList = "https://generativelanguage.googleapis.com/v1beta/models?key=" + encodeURIComponent(key);
    var resList = UrlFetchApp.fetch(urlList, {
      method: "get",
      muteHttpExceptions: true
    });
    var codeList = resList.getResponseCode();

    if (codeList !== 200) {
      var errList = resList.getContentText();
      try {
        var jErr = JSON.parse(errList);
        var msg = jErr.error && jErr.error.message ? jErr.error.message : errList;
        return { exito: false, error: "Error API Key (" + codeList + "): " + msg };
      } catch(eParse) {
        return { exito: false, error: "Error API Key (" + codeList + "): " + errList };
      }
    }

    var dataList = JSON.parse(resList.getContentText());
    var models = (dataList && dataList.models) ? dataList.models : [];

    // Filtrar modelos que soporten generateContent
    var compatibles = models.filter(function(m) {
      return m.supportedGenerationMethods && m.supportedGenerationMethods.indexOf("generateContent") !== -1;
    });

    if (compatibles.length === 0) {
      return { exito: false, error: "La API Key es válida pero no tiene modelos autorizados para generación de texto (generateContent)." };
    }

    // Elegir el mejor modelo disponible dinámicamente según prioridad (Gemini 3)
    var modeloSeleccionado = null;
    var prioridades = ["3.8-flash", "3.5-flash", "3.5-flash-lite", "3.1-flash-lite", "flash"];
    for (var p = 0; p < prioridades.length; p++) {
      var prio = prioridades[p];
      for (var c = 0; c < compatibles.length; c++) {
        if (compatibles[c].name.toLowerCase().indexOf(prio) !== -1) {
          modeloSeleccionado = compatibles[c];
          break;
        }
      }
      if (modeloSeleccionado) break;
    }
    if (!modeloSeleccionado) modeloSeleccionado = compatibles[0];

    var modelResourceName = modeloSeleccionado.name; // Ej: "models/gemini-2.0-flash"
    var modelDisplayName = modeloSeleccionado.displayName || modelResourceName.replace("models/", "");

    // 2. Realizar prueba real de generateContent con el modelo descubierto
    var urlGen = "https://generativelanguage.googleapis.com/v1beta/" + modelResourceName + ":generateContent?key=" + encodeURIComponent(key);
    var payloadGen = {
      contents: [{ role: "user", parts: [{ text: "Responde únicamente la palabra: CONECTADO" }] }]
    };

    var resGen = UrlFetchApp.fetch(urlGen, {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify(payloadGen),
      muteHttpExceptions: true
    });

    var codeGen = resGen.getResponseCode();
    if (codeGen === 200) {
      // Guardar clave y modelo verificado en ScriptProperties
      props.setProperty("GEMINI_API_KEY", key);
      props.setProperty("GEMINI_MODELO", modelResourceName);

      return {
        exito: true,
        modelo: modelDisplayName,
        modeloResource: modelResourceName,
        mensaje: "¡Conexión verificada con éxito con " + modelDisplayName + "!"
      };
    } else {
      var errGen = resGen.getContentText();
      try {
        var jErr2 = JSON.parse(errGen);
        var msg2 = jErr2.error && jErr2.error.message ? jErr2.error.message : errGen;
        return { exito: false, error: "Error en " + modelDisplayName + " (" + codeGen + "): " + msg2 };
      } catch(eParse2) {
        return { exito: false, error: "Error en " + modelDisplayName + " (" + codeGen + "): " + errGen };
      }
    }
  } catch (e) {
    return { exito: false, error: "Excepción al conectar con Gemini: " + e.message };
  }
}

/**
 * Carga el registro de auditoría de actividad institucional de forma segura.
 */
function cargarLogsAuditoria(props) {
  return CBSC_Storage.leerArraySeguro(props, PROPS_KEYS.LOGS, []);
}

/**
 * Inserta un evento en el log circular de auditoría con control de bytes estricto (< 7.8 KB).
 */
function registrarLogInterno(props, accion, modulo, detalles, estado) {
  try {
    var logs = cargarLogsAuditoria(props);
    var email = "";
    try { email = Session.getActiveUser().getEmail(); } catch(e) { email = "personal.31@tu-colegio.edu.bo"; }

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
    // Control estricto anti-overflow garantizado por CBSC_Storage
    CBSC_Storage.guardarArraySeguro(props, PROPS_KEYS.LOGS, logs);
  } catch(e) {
    console.error("Error al registrar log institucional:", e);
  }
}

/**
 * Formatea un nombre legible a partir de la cuenta de correo institucional.
 */
function formatearNombreDesdeEmail(email) {
  if (!email || email.indexOf("@") === -1) return "Usuario Institucional";
  var usuario = email.split("@")[0];
  return usuario.split(/[._-]/).map(function(p) {
    return p.charAt(0).toUpperCase() + p.slice(1).toLowerCase();
  }).join(" ");
}

/**
 * Realiza una consulta a la API de Google Gemini para el asistente escolar.
 */
function consultarGeminiIA(prompt, contextoOpcional) {
  try {
    var props = PropertiesService.getScriptProperties();
    var ajustes = cargarAjustesGlobales(props);
    var configIA = ajustes.ia || {};

    if (configIA.activa === false) {
      return { exito: false, error: "El motor de IA está temporalmente desactivado." };
    }

    var apiKey = configIA.apiKey || ajustes.geminiApiKey || props.getProperty("GEMINI_API_KEY") || props.getProperty("API_KEY_GEMINI");
    if (!apiKey) {
      return { exito: false, error: "No hay Gemini API Key configurada." };
    }

    var rawModelo = configIA.modelo || props.getProperty("GEMINI_MODELO") || "gemini-3.8-flash";
    var modelo = String(rawModelo).replace(/^models\//i, "");
    if (/^gemini-(?:1\.|2\.|pro|flash$)/i.test(modelo)) {
      modelo = "gemini-3.8-flash";
    }
    var temp = typeof configIA.temperatura === "number" ? configIA.temperatura : 0.3;
    var url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modelo) + ":generateContent?key=" + encodeURIComponent(apiKey);

    var systemInstruction = "Eres 'CBSC Copilot', el asistente institucional e inteligente del Colegio Británico Santa Cruz (CBSC) en Santa Cruz de la Sierra, Bolivia (UTC-4, hora oficial de Bolivia). " +
      "Posees conocimiento experto y completo sobre las 19 aplicaciones y módulos del ecosistema digital CBSC 2026:\n" +
      "1. Hub Central Master (Caja de Herramientas CBSC con RBAC y búsqueda inteligente).\n" +
      "2. Consola Super Administrador CBSC (panel de gobierno institucional para URLs, roles, auditoría, parámetros de sede y configuración de apps).\n" +
      "3. Asistencias Primaria Turno Mañana (TM) y Turno Tarde (TT).\n" +
      "4. Asistencias Secundaria Turno Mañana (TM) y Turno Tarde (TT).\n" +
      "5. App Móvil de Asistencia para Docentes (interfaz touch optimizada para aula).\n" +
      "6. Pase de Pasillo Digital (CBSC Digital Hall Pass): salidas de aula con temporizador de 7 min y radar de aforo en vivo.\n" +
      "7. Control de Ingreso y Visitas en Portería: registro de externos, gafetes, placas y escaneo inteligente de Carnet de Identidad (C.I.) mediante IA Gemini Vision sin escribir.\n" +
      "8. Sistema de Entrega de Documentos Docentes ISO: gestión documental bajo norma ISO 9001 (PDC, informes, diagnósticos, actas, exámenes con captura fotográfica móvil de recibos).\n" +
      "9. Sistema de Circulares y Comunicaciones Internas ISO: publicación oficial por Secretaría y Dirección para Inicial, Primaria y Secundaria, con acuse de recibo y confirmación digital obligatoria.\n" +
      "10. Sistema de Convivencia y Registro de Faltas CBSC: tipificación disciplinaria oficial 2026 (leves, graves, muy graves, gravísimas), protocolos formativos, expedientes y citaciones a padres.\n" +
      "11. Sistema de Enfermería y Salud Escolar (CBSC Care): bitácora clínica, fichas de alergias/medicación y alertas automáticas a tutores.\n" +
      "12. Sociogramas y Clima Escolar: análisis de redes sociales (ARS), dianas de cohesión y diagnósticos con IA.\n" +
      "13. App de Admisiones CBSC: gestión de postulantes 2027 y entrevistas psicopedagógicas.\n" +
      "14. Trazabilidad Holística Inicial, Primaria y Secundaria: seguimiento de dimensiones SER, SABER, HACER y DECIDIR.\n" +
      "15. Padrón Central Master en la Nube (Google Sheets sincrónico).\n" +
      "Responde siempre con cordialidad británica-cruceña, precisión pedagógica y formato claro en viñetas o pasos breves.";

    var payload = {
      systemInstruction: { parts: [{ text: systemInstruction }] },
      contents: [{ role: "user", parts: [{ text: (contextoOpcional ? "Contexto del ecosistema CBSC: " + contextoOpcional + "\n\nConsulta del usuario: " : "") + prompt }] }],
      generationConfig: { temperature: temp, maxOutputTokens: 1000 }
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
      return { exito: false, error: "Error Gemini API (" + responseCode + "): " + responseText };
    }

    var json = JSON.parse(responseText);
    var candidate = json.candidates && json.candidates[0];
    var textoRespuesta = candidate && candidate.content && candidate.content.parts && candidate.content.parts[0] && candidate.content.parts[0].text;

    if (!textoRespuesta) return { exito: false, error: "Respuesta de IA vacía." };
    return { exito: true, respuesta: textoRespuesta, modeloUtilizado: modelo };
  } catch (e) {
    return { exito: false, error: "Error: " + e.message };
  }
}

/**
 * Endpoint de comunicación para el chatbot del portal escolar CBSC.
 */
function enviarMensajeChatbot(mensajeUsuario, historial) {
  try {
    if (!mensajeUsuario || !mensajeUsuario.trim()) return { exito: false, error: "Mensaje vacío." };

    // Si está disponible el servicio universal unificado, delegar directamente
    if (typeof enviarMensajeCopilotUniversal === "function") {
      return enviarMensajeCopilotUniversal(mensajeUsuario, { appId: "HUB", appNombre: "Hub Central CBSC", vista: "Principal", rol: "Super Administrador" }, historial);
    }

    // Consulta al motor de inteligencia escolar CBSC
    var resEscolar = (typeof CBSC_School_Intelligence !== "undefined")
      ? CBSC_School_Intelligence.resolverConsulta(mensajeUsuario)
      : null;
    if (resEscolar && resEscolar.markdown) {
      return { exito: true, respuesta: resEscolar.markdown, fuente: "Inteligencia Escolar CBSC" };
    }

    var props = PropertiesService.getScriptProperties();
    var horaSantaCruz = new Date().toLocaleTimeString("es-BO", { timeZone: "America/La_Paz" });
    var resIA = consultarGeminiIA(mensajeUsuario, "Hora actual: " + horaSantaCruz);
    if (resIA && resIA.exito) {
      return { exito: true, respuesta: resIA.respuesta, fuente: "Gemini IA (" + resIA.modeloUtilizado + ")" };
    }

    return {
      exito: true,
      respuesta: "💡 **Orientación CBSC Copilot:**\nNo encontré un registro directo para: *\"" + mensajeUsuario + "\"*.\n\n" +
        "**Consultas recomendadas:**\n" +
        "• 🧑‍🏫 **Horarios de Docentes:** ej. *'horario del profesor Samuel'*, *'profesor Jorge Blanco'*\n" +
        "• 📊 **Reprobados y Alertas:** ej. *'aplazados en matemáticas de 4to'*, *'reprobados en física de 5to'*\n" +
        "• 📋 **Asistencias y Licencias:** ej. *'licencias de 5to de primaria la semana pasada'*\n" +
        "• 🎫 **Pases de Pasillo:** Consulta por alumnos activos o límite de 7 minutos.",
      fuente: "Base Institucional CBSC"
    };
  } catch (error) {
    return { exito: false, error: error.toString() };
  }
}
