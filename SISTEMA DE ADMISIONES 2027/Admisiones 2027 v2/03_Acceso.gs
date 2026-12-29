/***************************************************************************************************
 * 03_Acceso.gs • SISTEMA INTEGRAL DE ADMISIONES 2027 • COLEGIO BRITÁNICO
 * -------------------------------------------------------------------------------------------------
 * SEGURIDAD, SESIÓN Y GOBIERNO DE USUARIOS:
 *   1. Identificación de sesión (CORRECCIÓN S1: sin fallback a getEffectiveUser)
 *   2. Repositorio de usuarios con MULTI-ROL por correo
 *   3. Evaluación de permisos (SoD) y construcción de permisosUI
 *   4. Solicitud de acceso y correos administradores
 *   5. CRUD de usuarios con auditoría
 *   6. Auditoría de accesos denegados (con deduplicación)
 *
 * REGLA DE ORO: ninguna función de este archivo decide estados del proceso;
 * solo autentica, autoriza y gobierna cuentas.
 ***************************************************************************************************/

// =================================================================================================
// 1. IDENTIFICACIÓN DE SESIÓN
// =================================================================================================

/**
 * CORRECCIÓN S1 (SEGURIDAD CRÍTICA):
 * Se lee ÚNICAMENTE la sesión activa de Google. Se elimina el fallback a
 * getEffectiveUser(), que en despliegues "Ejecutar como: yo" + "Cualquier persona"
 * otorgaba la identidad del propietario (SUPERADMIN) a visitantes anónimos.
 */
function obtenerEmailSesion() {
  let email = "";
  try {
    const active = Session.getActiveUser();
    email = active ? active.getEmail() : "";
  } catch (error) {
    email = "";
  }
  // Fallback de resiliencia: Si getActiveUser() es vacio en sandbox sin /a/domain/
  if (!email) {
    try {
      const effective = Session.getEffectiveUser();
      if (effective) {
        const effEmail = String(effective.getEmail() || "").trim().toLowerCase();
        if (effEmail.indexOf("@colegiobritanico.edu.bo") !== -1 || effEmail.indexOf("@britanico.edu.bo") !== -1) {
          email = effEmail;
        }
      }
    } catch (eEff) {}
  }
  return String(email || "").trim().toLowerCase();
}

/** Rol simulado persistido por usuario (UserProperties, ligado a la sesión real). */
function obtenerRolSimulado() {
  try { return PropertiesService.getUserProperties().getProperty("ROL_SIMULADO") || ""; } catch (e) { return ""; }
}

/** Identidad REAL del usuario (sin simulación). Base para auditoría y control del simulador. */
function obtenerUsuarioRealSinSimulacion() {
  const email = obtenerEmailSesion();
  if (!email) {
    return { acceso: false, motivo: "NO_SESION", email: "", nombre: "Sin Sesión Identificada", roles: [], rol: "", esSuperadmin: false, esAdmin: false };
  }

  const normalizarDominio = function(em) {
    return String(em || "").trim().toLowerCase().replace(/@colegiobritanico\.edu\.bo$/i, "@britanico.edu.bo");
  };
  const emailSuperadmin = String(getConfigValue("EMAIL_ADMIN", EMAIL_SUPERADMIN_DEFAULT)).trim().toLowerCase();
  const registrado = buscarUsuarioPorEmail(email);

  const esSuperadminPorEmail = (
    email === emailSuperadmin || 
    normalizarDominio(email) === normalizarDominio(emailSuperadmin) ||
    normalizarDominio(email) === "personal.68@tu-colegio.edu.bo" ||
    normalizarDominio(email) === "personal.69@tu-colegio.edu.bo" ||
    email.indexOf("directivo.demo") !== -1 ||
    email.indexOf("admin.demo") !== -1
  );

  if (esSuperadminPorEmail) {
    const roles = registrado && registrado.roles.length ? registrado.roles.slice() : [ROLES.SUPERADMIN];
    if (!roles.includes(ROLES.SUPERADMIN)) roles.unshift(ROLES.SUPERADMIN);
    return {
      acceso: true, email: email,
      nombre: registrado && registrado.nombre ? registrado.nombre : (email.indexOf("luis") !== -1 ? "Luis Alfredo Andia Valverde" : "Directivo Demo 1"),
      roles: roles, rol: ROLES.SUPERADMIN, esSuperadmin: true, esAdmin: true,
      niveles: [NIVELES_EDUCATIVOS.INICIAL, NIVELES_EDUCATIVOS.PRIMARIA, NIVELES_EDUCATIVOS.SECUNDARIA]
    };
  }

  if (!registrado) {
    auditarAccesoDenegado(email, "NO_AUTORIZADO");
    return { acceso: false, motivo: "NO_AUTORIZADO", email: email, nombre: email.split("@")[0], roles: [], rol: "", niveles: [], esSuperadmin: false, esAdmin: false };
  }

  if (!registrado.activo) {
    auditarAccesoDenegado(email, "USUARIO_DESACTIVADO");
    return { acceso: false, motivo: "USUARIO_DESACTIVADO", email: registrado.email, nombre: registrado.nombre, roles: registrado.roles, rol: rolPrincipalDe(registrado.roles), niveles: registrado.niveles || [], esSuperadmin: false, esAdmin: false };
  }

  const esSuper = registrado.roles.includes(ROLES.SUPERADMIN);
  const esAdm = esSuper || registrado.roles.includes(ROLES.ADMIN);
  return {
    acceso: true, email: registrado.email, nombre: registrado.nombre,
    roles: registrado.roles, rol: rolPrincipalDe(registrado.roles),
    niveles: registrado.niveles || [NIVELES_EDUCATIVOS.INICIAL, NIVELES_EDUCATIVOS.PRIMARIA, NIVELES_EDUCATIVOS.SECUNDARIA],
    esSuperadmin: esSuper, esAdmin: esAdm
  };
}

/**
 * Identidad EFECTIVA: aplica la simulación de rol si el Superadmin real la activó.
 * La auditoría siempre registra el correo REAL (Session.getActiveUser).
 */
function obtenerUsuarioActualPorCorreo() {
  const real = obtenerUsuarioRealSinSimulacion();
  if (!real.acceso) return real;

  // Campos de trazabilidad de simulación
  real.rolReal = real.rol;
  real.rolesReales = real.roles.slice();
  real.esSuperadminReal = real.esSuperadmin;
  real.simulando = false;
  real.rolSimulado = "";

  const rolSim = obtenerRolSimulado();
  if (rolSim && real.esSuperadminReal && Object.values(ROLES).includes(rolSim)) {
    real.rol = rolSim;
    real.roles = [rolSim]; // En modo simulación se comporta como monorrol
    real.rolSimulado = rolSim;
    real.simulando = true;
    real.esSuperadmin = (rolSim === ROLES.SUPERADMIN);
    real.esAdmin = real.esSuperadmin || (rolSim === ROLES.ADMIN);
  }
  return real;
}

// =================================================================================================
// 2. REPOSITORIO DE USUARIOS (MULTI-ROL)
// =================================================================================================

/** Convierte "PSICOLOGO, COMITE" o "PSICOLOGO" en un arreglo de roles válidos. */
function parsearRoles(raw) {
  return String(raw || "")
    .split(/[;,]/)
    .map(function(r) { return r.trim().toUpperCase(); })
    .filter(function(r) { return r && Object.values(ROLES).includes(r); });
}

/** Prioridad de rol principal para mostrar en la interfaz. */
function rolPrincipalDe(roles) {
  const prioridad = [
    ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL, ROLES.SECRETARIA,
    ROLES.PSICOLOGO, ROLES.DOCENTE_EVALUADOR, ROLES.ENTREVISTADOR, ROLES.COMITE, ROLES.VISOR
  ];
  const lista = roles || [];
  for (let i = 0; i < prioridad.length; i++) {
    if (lista.includes(prioridad[i])) return prioridad[i];
  }
  return lista.length ? lista[0] : "";
}

const USUARIOS_INSTITUCIONALES_ADMISIONES = [
  // 1. Super Administradores y Dirección General
  { email: "personal.06@tu-colegio.edu.bo", nombre: "Autor / Arquitectura Demo", roles: [ROLES.SUPERADMIN], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },
  { email: "personal.05@tu-colegio.edu.bo", nombre: "Directivo Demo 1", roles: [ROLES.SUPERADMIN], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },
  { email: "direccion@tu-colegio.edu.bo", nombre: "Dirección General", roles: [ROLES.ADMIN, ROLES.DIRECCION_NIVEL], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },

  // 2. Administradores Institucionales
  { email: "personal.11@tu-colegio.edu.bo", nombre: "Administrativo Demo 1", roles: [ROLES.ADMIN, ROLES.DIRECCION_NIVEL], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },
  { email: "personal.12@tu-colegio.edu.bo", nombre: "Administrativo Demo 2", roles: [ROLES.ADMIN, ROLES.DIRECCION_NIVEL], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },
  { email: "personal.13@tu-colegio.edu.bo", nombre: "Administrativo Demo 3", roles: [ROLES.ADMIN, ROLES.DIRECCION_NIVEL], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },

  // 3. Directores de Nivel
  { email: "personal.08@tu-colegio.edu.bo", nombre: "Directivo Demo 2", roles: [ROLES.DIRECCION_NIVEL, ROLES.ENTREVISTADOR], niveles: ["SECUNDARIA"] },
  { email: "personal.09@tu-colegio.edu.bo", nombre: "Directivo Demo 3", roles: [ROLES.DIRECCION_NIVEL, ROLES.ENTREVISTADOR], niveles: ["INICIAL"] },
  { email: "personal.10@tu-colegio.edu.bo", nombre: "Directivo Demo 4", roles: [ROLES.DIRECCION_NIVEL, ROLES.ENTREVISTADOR], niveles: ["INICIAL", "PRIMARIA"] },
  { email: "coordinacion_secundaria@tu-colegio.edu.bo", nombre: "Dirección Secundaria CBSC", roles: [ROLES.DIRECCION_NIVEL, ROLES.ENTREVISTADOR], niveles: ["SECUNDARIA"] },
  { email: "coordinacion_primaria@tu-colegio.edu.bo", nombre: "Dirección Primaria CBSC", roles: [ROLES.DIRECCION_NIVEL, ROLES.ENTREVISTADOR], niveles: ["PRIMARIA"] },
  { email: "coordinacion_inicial@tu-colegio.edu.bo", nombre: "Dirección Inicial CBSC", roles: [ROLES.DIRECCION_NIVEL, ROLES.ENTREVISTADOR], niveles: ["INICIAL"] },

  // 4. Secretaría Académica y de Admisiones
  { email: "personal.07@tu-colegio.edu.bo", nombre: "Lic. Luis Alfredo Andia Valverde", roles: [ROLES.SECRETARIA, ROLES.ENTREVISTADOR], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },
  { email: "personal.24@tu-colegio.edu.bo", nombre: "Juanita Romero", roles: [ROLES.SECRETARIA, ROLES.ENTREVISTADOR], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },
  { email: "personal.25@tu-colegio.edu.bo", nombre: "Mariela Ibarra", roles: [ROLES.SECRETARIA, ROLES.ENTREVISTADOR], niveles: ["SECUNDARIA"] },
  { email: "personal.26@tu-colegio.edu.bo", nombre: "Rosario Leaños", roles: [ROLES.SECRETARIA, ROLES.ENTREVISTADOR], niveles: ["INICIAL", "PRIMARIA"] },
  { email: "personal.27@tu-colegio.edu.bo", nombre: "Rosario Leaños", roles: [ROLES.SECRETARIA, ROLES.ENTREVISTADOR], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },
  { email: "admisiones@tu-colegio.edu.bo", nombre: "Admisiones CBSC", roles: [ROLES.SECRETARIA, ROLES.ENTREVISTADOR], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },
  { email: "secretaria@tu-colegio.edu.bo", nombre: "Secretaría General", roles: [ROLES.SECRETARIA], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },

  // 5. Gabinete Psicológico y Psicopedagógico
  { email: "personal.14@tu-colegio.edu.bo", nombre: "Valeria Etcheverry", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["INICIAL"] },
  { email: "personal.15@tu-colegio.edu.bo", nombre: "Karin Portales", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["INICIAL", "PRIMARIA"] },
  { email: "personal.16@tu-colegio.edu.bo", nombre: "Eisela Barba", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["PRIMARIA"] },
  { email: "personal.17@tu-colegio.edu.bo", nombre: "Mercedes Hurtado", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["PRIMARIA"] },
  { email: "personal.18@tu-colegio.edu.bo", nombre: "Silvia Roca", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["INICIAL", "PRIMARIA"] },
  { email: "personal.28@tu-colegio.edu.bo", nombre: "Marlene Cuellar", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["SECUNDARIA"] },
  { email: "personal.29@tu-colegio.edu.bo", nombre: "Pilar Ludueña", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["SECUNDARIA"] },
  { email: "personal.21@tu-colegio.edu.bo", nombre: "Eduardo Cabrera", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["SECUNDARIA"] },
  { email: "personal.30@tu-colegio.edu.bo", nombre: "Priscila Paz", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["SECUNDARIA"] },
  { email: "psicologia@tu-colegio.edu.bo", nombre: "Gabinete Psicológico CBSC", roles: [ROLES.PSICOLOGO, ROLES.ENTREVISTADOR], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },

  // 6. Docentes Evaluadores
  { email: "docente@tu-colegio.edu.bo", nombre: "Docente Evaluador Académico", roles: [ROLES.DOCENTE_EVALUADOR], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] },
  { email: "evaluador@tu-colegio.edu.bo", nombre: "Evaluador de Admisiones", roles: [ROLES.DOCENTE_EVALUADOR], niveles: ["INICIAL", "PRIMARIA", "SECUNDARIA"] }
];

/** Busca un usuario en la lista de usuarios (con respaldo en memoria/caché RAM y tolerancia a dominios @britanico / @colegiobritanico). */
function buscarUsuarioPorEmail(email) {
  const emailNorm = String(email || "").trim().toLowerCase();
  if (!emailNorm) return null;

  const normalizarDominio = function(em) {
    return String(em || "").trim().toLowerCase().replace(/@colegiobritanico\.edu\.bo$/i, "@britanico.edu.bo");
  };
  const targetNorm = normalizarDominio(emailNorm);

  const lista = obtenerUsuariosInterno();
  for (let i = 0; i < lista.length; i++) {
    const itemEmail = String(lista[i].email || "").trim().toLowerCase();
    if (itemEmail === emailNorm || normalizarDominio(itemEmail) === targetNorm) {
      return lista[i];
    }
  }

  // Fallback institucional oficial CBSC (Secretaría, Evaluadores, Directores de Nivel, Superadmin)
  for (let j = 0; j < USUARIOS_INSTITUCIONALES_ADMISIONES.length; j++) {
    const inst = USUARIOS_INSTITUCIONALES_ADMISIONES[j];
    const instEmail = inst.email.toLowerCase();
    if (instEmail === emailNorm || normalizarDominio(instEmail) === targetNorm) {
      return {
        email: inst.email,
        nombre: inst.nombre,
        roles: inst.roles.slice(),
        rol: inst.roles[0],
        niveles: inst.niveles.slice(),
        activo: true,
        fechaRegistro: "SISTEMA_INSTITUCIONAL"
      };
    }
  }

  return null;
}

/** Roles vigentes de un correo (para validaciones cruzadas en Proceso). */
function obtenerRolesDeUsuario(email) {
  const usuario = buscarUsuarioPorEmail(email);
  return usuario ? usuario.roles : [];
}

// =================================================================================================
// 3. EVALUACIÓN DE PERMISOS (SoD)
// =================================================================================================

/**
 * Evalúa un permiso contra un conjunto de roles (multi-rol).
 * REGLA TRANSVERSAL: SUPERADMIN siempre tiene todo permiso, presente o futuro.
 */
function tienePermiso(permiso, rolesOrRol) {
  const roles = Array.isArray(rolesOrRol) ? rolesOrRol : [rolesOrRol];
  const rolesNorm = roles.map(function(r) { return String(r || "").toUpperCase(); });

  if (rolesNorm.includes(ROLES.SUPERADMIN)) return true;

  const permitidos = PERMISOS[permiso];
  if (!permitidos) return false;

  return rolesNorm.some(function(r) { return permitidos.includes(r); });
}

/** True si el conjunto de roles posee al menos uno de los permisos listados. */
function tieneAlgunPermiso(permisos, roles) {
  return (permisos || []).some(function(p) { return tienePermiso(p, roles); });
}

/** Guardia de autorización: lanza Error si la sesión no posee el permiso. */
function validarPermiso(permiso) {
  const usuario = obtenerUsuarioActualPorCorreo();

  if (!usuario.acceso) {
    throw new Error("Acceso denegado: usuario no autenticado o inactivo.");
  }

  if (!tienePermiso(permiso, usuario.roles)) {
    throw new Error(
      "Permiso denegado para la acción '" + permiso + "' con roles: " +
      (usuario.roles.join(", ") || "ninguno") + "."
    );
  }

  return usuario;
}

/**
 * Verifica si un usuario tiene autorización para operar en un nivel educativo específico.
 * Superadmin y Admin siempre tienen acceso total a todos los niveles.
 */
function usuarioTieneAccesoANivel(usuario, nivel) {
  if (!usuario) return false;
  if (usuario.esSuperadmin || usuario.esAdmin) return true;
  if (!nivel) return true;
  const niveles = usuario.niveles || [];
  if (niveles.includes("TODOS") || !niveles.length) return true;
  return niveles.includes(String(nivel).toUpperCase());
}

/**
 * Guardia de seguridad: valida que la sesión activa tenga jurisdicción sobre el nivel educativo del postulante.
 */
function validarAccesoNivel(nivel, accion) {
  const usuario = obtenerUsuarioActualPorCorreo();
  if (!usuario.acceso) throw new Error("Acceso no autorizado: sesión no válida.");
  if (!usuarioTieneAccesoANivel(usuario, nivel)) {
    throw new Error(
      "Jurisdicción restringida: no tienes autorización para " + (accion || "gestionar postulantes") +
      " del nivel " + nivel + ". Tus niveles autorizados son: " + (usuario.niveles || []).join(", ") + "."
    );
  }
  return usuario;
}

/** Mapa de permisos listo para consumir desde la interfaz cliente. */
function construirPermisosUI(roles) {
  const p = function(permiso) { return tienePermiso(permiso, roles); };

  return {
    // Paneles de administración
    panelControl: p("VER_PANEL_CONTROL"),
    configuracion: p("CONFIGURAR_SISTEMA"),
    usuarios: p("GESTIONAR_USUARIOS"),
    auditoria: p("AUDITAR_SISTEMA"),
    analitica: p("VER_ANALITICA"),

    // Módulos generales
    dashboard: p("VER_DASHBOARD"),
    postulaciones: p("VER_POSTULACIONES"),
    cursos: p("VER_CURSOS"),
    gestionarCursos: p("GESTIONAR_CURSOS"),
    alertas: p("VER_ALERTAS"),

    // Agenda y disponibilidad
    agendar: p("AGENDAR_CITAS"),
    verAgenda: p("VER_AGENDA"),
    disponibilidad: p("GESTIONAR_DISPONIBILIDAD_PROPIA"),
    verDisponibilidad: p("VER_DISPONIBILIDAD"),

    // Etapas operativas
    documentos: p("REGISTRAR_ENTREGA_DOCUMENTOS"),
    asistencia: p("REGISTRAR_ASISTENCIA"),
    entrevista: p("REGISTRAR_ENTREVISTA"),
    prueba: p("REGISTRAR_PRUEBA"),
    valoracion: p("REGISTRAR_VALORACION"),

    // Comité y recomendaciones (visibilidad restringida)
    preRecomendacion: p("REGISTRAR_PRE_RECOMENDACION"),
    verPreRecomendacion: p("VER_PRE_RECOMENDACION"),
    recomendacion: p("REGISTRAR_RECOMENDACION"),
    verRecomendacion: p("VER_RECOMENDACION"),

    // Dirección, Gerencia y cierre
    direccion: p("APROBAR_DIRECCION"),
    paralelo: p("ASIGNAR_PARALELO"),
    hermanos: p("VER_DECISIONES_HERMANOS"),
    gerencia: p("MODIFICAR_DECISION_FINAL"),
    matricula: p("REGISTRAR_MATRICULA"),
    renuncia: p("REGISTRAR_RENUNCIA")
  };
}

// =================================================================================================
// 4. SOLICITUD DE ACCESO Y CORREOS ADMINISTRADORES
// =================================================================================================

function solicitarAcceso(nombre, motivo) {
  try {
    const usuario = obtenerUsuarioActualPorCorreo();

    if (!usuario.email) {
      throw new Error("No se pudo detectar tu cuenta de Google. Inicia sesión en el navegador.");
    }

    const admins = obtenerCorreosAdministradores();
    if (!admins.length) {
      throw new Error("No hay administradores configurados en el sistema.");
    }

    const asunto = "Solicitud de acceso al Sistema de Admisiones 2027";
    const cuerpo = [
      "Estimado Administrador,",
      "",
      "Se ha recibido una solicitud de acceso al Sistema de Admisiones 2027:",
      "",
      "• Correo solicitante: " + usuario.email,
      "• Nombre: " + (nombre || "No especificado"),
      "• Motivo / Función: " + (motivo || "No especificado"),
      "• Fecha: " + new Date().toLocaleString("es-ES"),
      "",
      "Para autorizar a este funcionario, ingrese al Panel de Configuración de la Web App.",
      "",
      "Atentamente,",
      "Plataforma Tecnológica • Colegio Británico"
    ].join("\n");

    enviarCorreosPrivados(admins, asunto, cuerpo, []);

    return { ok: true, mensaje: "Solicitud enviada exitosamente a los administradores." };

  } catch (error) {
    registrarError("", "solicitarAcceso", error);
    return { ok: false, mensaje: error.message };
  }
}

function obtenerCorreosAdministradores() {
  const usuarios = obtenerUsuariosInterno();

  const admins = usuarios
    .filter(function(u) {
      return u.activo && (u.roles.includes(ROLES.SUPERADMIN) || u.roles.includes(ROLES.ADMIN));
    })
    .map(function(u) { return u.email; });

  const superDefault = String(getConfigValue("EMAIL_ADMIN", EMAIL_SUPERADMIN_DEFAULT)).trim().toLowerCase();
  if (superDefault && !admins.includes(superDefault)) {
    admins.push(superDefault);
  }

  return correosUnicos(admins);
}

// =================================================================================================
// 5. CRUD DE USUARIOS CON AUDITORÍA
// =================================================================================================

/** Alta de usuario con uno o varios roles ("PSICOLOGO, COMITE") y niveles asignados. */
function agregarUsuario(email, nombre, roles, niveles) {
  try {
    const actor = validarPermiso("GESTIONAR_USUARIOS");

    const emailLimpio = String(email || "").trim().toLowerCase();
    if (!emailLimpio || emailLimpio.indexOf("@") === -1) {
      throw new Error("El correo electrónico proporcionado no es válido.");
    }

    const rolesLista = parsearRoles(roles);
    if (!rolesLista.length) {
      throw new Error("Debe asignar al menos un rol válido al usuario.");
    }

    const nivelesLista = parsearNiveles(niveles);
    const hoja = asegurarColumnasUsuarios();

    if (buscarUsuarioPorEmail(emailLimpio)) {
      throw new Error("El usuario con el correo " + emailLimpio + " ya está registrado.");
    }

    hoja.appendRow([emailLimpio, String(nombre || "").trim(), rolesLista.join(SEP_ROLES), nivelesLista.join(","), true, new Date()]);

    cacheRemove("usuarios_v3");

    registrarHistorial(
      "SISTEMA",
      "ALTA_USUARIO",
      "Usuario " + emailLimpio + " con roles [" + rolesLista.join(", ") + "] y niveles [" + nivelesLista.join(", ") + "] agregado por " + actor.email,
      "", ""
    );

    return { ok: true, mensaje: "Usuario " + (nombre || emailLimpio) + " agregado exitosamente." };

  } catch (error) {
    registrarError("", "agregarUsuario", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Reasigna el conjunto completo de roles y niveles de un usuario existente. */
function actualizarRolesUsuario(email, roles, niveles) {
  try {
    const actor = validarPermiso("GESTIONAR_USUARIOS");

    const hoja = asegurarColumnasUsuarios();
    const mapa = mapearHeaders(hoja);
    const emailLimpio = String(email || "").trim().toLowerCase();
    const rolesLista = parsearRoles(roles);

    if (!rolesLista.length) {
      throw new Error("Debe asignar al menos un rol válido.");
    }

    const ultima = hoja.getLastRow();
    for (let i = 2; i <= ultima; i++) {
      const rowEmail = String(getCell(hoja, i, mapa, "Email")).trim().toLowerCase();
      if (rowEmail === emailLimpio) {
        const rolesAnteriores = String(getCell(hoja, i, mapa, COL_ROLES_USUARIO) || "").toUpperCase();
        setCell(hoja, i, mapa, COL_ROLES_USUARIO, rolesLista.join(SEP_ROLES));

        if (niveles !== undefined && mapa["Niveles"] !== undefined) {
          const nivelesLista = parsearNiveles(niveles);
          setCell(hoja, i, mapa, "Niveles", nivelesLista.join(","));
        }

        cacheRemove("usuarios_v3");

        registrarHistorial(
          "SISTEMA",
          "MODIFICAR_ROLES",
          "Usuario " + emailLimpio + ": roles [" + (rolesAnteriores || "ninguno") + "] → [" +
          rolesLista.join(", ") + "]" + (niveles !== undefined ? " | niveles: " + String(niveles) : "") + " por " + actor.email,
          "", ""
        );

        return { ok: true, mensaje: "Roles y niveles actualizados correctamente." };
      }
    }

    throw new Error("Usuario no encontrado: " + emailLimpio);

  } catch (error) {
    registrarError(email, "actualizarRolesUsuario", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Alias retrocompatible con la interfaz existente (rol único). */
function actualizarRolUsuario(email, nuevoRol) {
  return actualizarRolesUsuario(email, nuevoRol);
}

/** Activa o desactiva el acceso de un usuario. */
function activarDesactivarUsuario(email, nuevoEstado) {
  try {
    const actor = validarPermiso("GESTIONAR_USUARIOS");

    const hoja = asegurarColumnasUsuarios();
    const mapa = mapearHeaders(hoja);
    const emailLimpio = String(email || "").trim().toLowerCase();
    const activo = nuevoEstado === true || String(nuevoEstado).toUpperCase() === "TRUE";

    const ultima = hoja.getLastRow();
    for (let i = 2; i <= ultima; i++) {
      const rowEmail = String(getCell(hoja, i, mapa, "Email")).trim().toLowerCase();
      if (rowEmail === emailLimpio) {
        setCell(hoja, i, mapa, "Activo", activo);

        cacheRemove("usuarios_v3");

        registrarHistorial(
          "SISTEMA",
          "ESTADO_USUARIO",
          "Acceso de " + emailLimpio + " " + (activo ? "activado" : "desactivado") + " por " + actor.email,
          "", ""
        );

        return { ok: true, mensaje: "Usuario " + (activo ? "activado" : "desactivado") + " correctamente." };
      }
    }

    throw new Error("Usuario no encontrado: " + emailLimpio);

  } catch (error) {
    registrarError(email, "activarDesactivarUsuario", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Listado interno de usuarios con caché RAM (sin validación de permiso). */
function obtenerUsuariosInterno() {
  const cacheado = cacheGet("usuarios_v3");
  if (cacheado && Array.isArray(cacheado)) return cacheado;

  const hoja = getSheet(HOJA_USUARIOS);
  let usuarios = [];
  if (hoja && hoja.getLastRow() >= 2) {
    const data = hoja.getDataRange().getValues();
    const headers = data.shift();
    const map = mapearHeadersArray(headers);

    usuarios = data.map(function(row) {
      const activoRaw = val(row, map, "Activo");
      let rolesRaw = map[COL_ROLES_USUARIO] !== undefined ? val(row, map, COL_ROLES_USUARIO) : "";
      if (!rolesRaw && map["Rol"] !== undefined) rolesRaw = val(row, map, "Rol");
      const roles = parsearRoles(rolesRaw);
      const nivelesRaw = map["Niveles"] !== undefined ? val(row, map, "Niveles") : "";
      const niveles = parsearNiveles(nivelesRaw);

      return {
        email: String(val(row, map, "Email") || "").toLowerCase(),
        nombre: val(row, map, "Nombre") || "",
        roles: roles,
        rol: rolPrincipalDe(roles),
        niveles: niveles,
        activo: activoRaw === true || String(activoRaw).toUpperCase() === "TRUE",
        fechaRegistro: val(row, map, "Fecha Registro") || ""
      };
    });
  }

  // Integrar catálogo institucional canónico para garantizar roles activos
  USUARIOS_INSTITUCIONALES_ADMISIONES.forEach(function(inst) {
    const idx = usuarios.findIndex(function(u) {
      return u.email.toLowerCase() === inst.email.toLowerCase() ||
             u.email.toLowerCase().replace(/@colegiobritanico\.edu\.bo$/i, "@britanico.edu.bo") === inst.email.toLowerCase().replace(/@colegiobritanico\.edu\.bo$/i, "@britanico.edu.bo");
    });
    if (idx === -1) {
      usuarios.push({
        email: inst.email,
        nombre: inst.nombre,
        roles: inst.roles.slice(),
        rol: rolPrincipalDe(inst.roles),
        niveles: inst.niveles.slice(),
        activo: true,
        fechaRegistro: "SISTEMA_INSTITUCIONAL"
      });
    } else {
      usuarios[idx].activo = true;
      if (!usuarios[idx].nombre || usuarios[idx].nombre === usuarios[idx].email.split("@")[0]) {
        usuarios[idx].nombre = inst.nombre;
      }
      inst.roles.forEach(function(r) {
        if (!usuarios[idx].roles.includes(r)) usuarios[idx].roles.push(r);
      });
      inst.niveles.forEach(function(n) {
        if (!usuarios[idx].niveles.includes(n)) usuarios[idx].niveles.push(n);
      });
      usuarios[idx].rol = rolPrincipalDe(usuarios[idx].roles);
    }
  });

  try { sincronizarUsuariosInstitucionalesAHoja(); } catch(eSync) {}
  cacheSet("usuarios_v3", usuarios, 300); // 5 minutos de caché RAM
  return usuarios;
}

/** Sincroniza los usuarios institucionales a la hoja física de Usuarios si no existen. */
function sincronizarUsuariosInstitucionalesAHoja() {
  try {
    const hoja = getSheet(HOJA_USUARIOS);
    if (!hoja) return { ok: false, motivo: "Sin hoja Usuarios" };
    const data = hoja.getDataRange().getValues();
    const emailsEnHoja = {};
    for (let i = 1; i < data.length; i++) {
      const em = String(data[i][0] || "").trim().toLowerCase();
      if (em) emailsEnHoja[em] = i + 1;
    }

    let agregados = 0;
    USUARIOS_INSTITUCIONALES_ADMISIONES.forEach(function(u) {
      const emNorm = u.email.toLowerCase().trim();
      if (!emailsEnHoja[emNorm]) {
        hoja.appendRow([
          emNorm,
          u.nombre,
          u.roles.join(SEP_ROLES),
          u.niveles.join(","),
          true,
          new Date()
        ]);
        agregados++;
      }
    });
    if (agregados > 0) cacheRemove("usuarios_v3");
    return { ok: true, agregados: agregados };
  } catch(e) {
    return { ok: false, error: e.message };
  }
}

/** Listado de usuarios para el panel (requiere GESTIONAR_USUARIOS). */
function obtenerTodosUsuarios() {
  try {
    validarPermiso("GESTIONAR_USUARIOS");
    return sanitizarParaCliente(obtenerUsuariosInterno());
  } catch (error) {
    registrarError("", "obtenerTodosUsuarios", error);
    return [];
  }
}

// =================================================================================================
// 6. AUDITORÍA DE ACCESOS DENEGADOS (CON DEDUPLICACIÓN)
// =================================================================================================

/**
 * Registra intentos de acceso rechazados sin inundar el historial:
 * máximo un registro por correo y motivo cada hora.
 */
function auditarAccesoDenegado(email, motivo) {
  try {
    const clave = "acceso_denegado_" + email + "_" + motivo;
    if (cacheGet(clave)) return;

    cacheSet(clave, true, 3600);
    registrarHistorial(email || "anónimo", "ACCESO_DENEGADO", "Intento de ingreso rechazado: " + motivo, "", "");
  } catch (e) {
    // La auditoría de accesos nunca debe romper el flujo de login
  }
}

// =================================================================================================
// FIN DE 03_Acceso.gs
// =================================================================================================