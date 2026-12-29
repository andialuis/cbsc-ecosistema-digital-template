/***************************************************************************************************
 * 05_Api.gs • CAPA DE EXPOSICIÓN HTTP Y ORQUESTACIÓN DE INTERFAZ
 * -------------------------------------------------------------------------------------------------
 * CONTENIDO:
 *   28. doGet con rutas (Index / AccesoDenegado / expediente imprimible ?informe=)
 *   29. Datos iniciales de sesión (multi-rol + simulación) y configuración pública
 *   30. Menú de hoja, inicialización idempotente (S2) y triggers con lista blanca (T3)
 *   31. Wrappers webApp_* compatibles con la interfaz existente
 *   32. Wrappers de nuevos módulos (paralelos, agenda, gerencia, comité, migraciones)
 *   33. Calendario Institucional Centralizado (Plan A)
 *   34. Simulador de Roles (Solo Superadmin real)
 *
 * REGLA: este archivo NO contiene lógica de negocio; solo valida contexto HTTP,
 * enruta y delega en 03_Acceso.gs / 04_Proceso.gs.
 ***************************************************************************************************/

// =================================================================================================
// 28. ENRUTAMIENTO HTTP (doGet)
// =================================================================================================

/**
 * Punto de entrada de la Web App.
 * Rutas:
 *   /exec                 → Index (autorizados) o AccesoDenegado
 *   /exec?informe=CODIGO  → Expediente imprimible del postulante
 */
function doGet(e) {
  try {
    const usuario = obtenerUsuarioActualPorCorreo();

    if (!usuario.acceso) {
      if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
        return CBSC_Auth_renderAccesoDenegado(
          "Sistema de Admisiones 2027",
          "Para acceder al Sistema de Gestión de Admisiones 2027, debes conectar tu cuenta institucional autorizada (@colegiobritanico.edu.bo).",
          usuario.email || ""
        );
      }
      const tDenegado = HtmlService.createTemplateFromFile("AccesoDenegado");
      tDenegado.usuario = usuario;
      return tDenegado.evaluate()
        .setTitle("Acceso denegado • Admisiones " + obtenerConfiguracionDinamica().anio)
        .addMetaTag("viewport", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no")
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }

    const parametroInforme = e && e.parameter ? e.parameter.informe : null;

    if (parametroInforme) {
      if (!tienePermiso("VER_POSTULACIONES", usuario.roles)) {
        return HtmlService.createHtmlOutput(
          "<div style='font-family:sans-serif;padding:30px;color:#C8102E;'><h3>Acceso denegado al expediente.</h3></div>"
        );
      }
      const tInforme = HtmlService.createTemplateFromFile("InformePostulante");
      tInforme.codigo = String(parametroInforme);
      tInforme.usuario = usuario;
      tInforme.puedeVerRecomendacion = tienePermiso("VER_RECOMENDACION", usuario.roles);
      tInforme.puedeVerValoracion = tienePermiso("VER_VALORACION_CONFIDENCIAL", usuario.roles);
      return tInforme.evaluate()
        .setTitle("Expediente " + String(parametroInforme))
        .addMetaTag("viewport", "width=device-width, initial-scale=1")
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
    }

    const tIndex = HtmlService.createTemplateFromFile("Index");
    tIndex.usuario = usuario;
    tIndex.tabInicial = (e && e.parameter && (e.parameter.page || e.parameter.tab || e.parameter.view)) || "";
    return tIndex.evaluate()
      .setTitle("Sistema de Admisiones • " + (obtenerConfigPublica().NOMBRE_COLEGIO || "Colegio Británico"))
      .addMetaTag("viewport", "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no")
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);

  } catch (error) {
    registrarError("", "doGet", error);
    return HtmlService.createHtmlOutput(
      "<div style='font-family:sans-serif;padding:30px;text-align:center;color:#071F3F;'>" +
      "<h2>Sistema de Admisiones</h2>" +
      "<p style='color:#C8102E;'>Error al inicializar la plataforma: " + error.message + "</p>" +
      "<p>Contacta al Administrador de Sistemas.</p></div>"
    );
  }
}

// =================================================================================================
// 29. DATOS INICIALES DE SESIÓN (MULTI-ROL + SIMULACIÓN) Y CONFIGURACIÓN PÚBLICA
// =================================================================================================

function obtenerDatosIniciales() {
  try {
    const usuario = obtenerUsuarioActualPorCorreo();
    if (!usuario.acceso) return usuario;

    const dyn = obtenerConfiguracionDinamica();
    const web = obtenerConfigPublica();

    return {
      acceso: true,
      usuario: usuario,
      permisosUI: construirPermisosUI(usuario.roles),
      config: {
        periodo: dyn.periodo,
        anio: dyn.anio,
        emailSistema: dyn.emailSistema,
        emailAdmin: dyn.emailAdmin,
        // Marca y políticas institucionales (personalizables por Superadmin)
        nombreColegio: web.NOMBRE_COLEGIO,
        logoUrl: web.LOGO_URL,
        colorPrimario: web.COLOR_PRIMARIO,
        colorSecundario: web.COLOR_SECUNDARIO,
        colorAcento: web.COLOR_ACENTO,
        firmaCorreo: web.FIRMA_CORREO,
        textoBienvenida: web.TEXTO_BIENVENIDA,
        comiteModo: web.COMITE_MODO,
        politicaHermanos: web.POLITICA_ENTREVISTA_HERMANOS,
        plazoAvisoHoras: Number(web.PLAZO_AVISO_HORAS) || 12,
        mostrarMonitoreoFinanciero: web.MOSTRAR_MONITOREO_FINANCIERO || "NO",
        // --- Calendario institucional (Plan A) ---
        calendarCentralizado: dyn.calendarCentralizado,
        calendarId: dyn.calendarId,
        calendarEmail: dyn.calendarEmail,
        templateContratoDocId: dyn.templateContratoDocId,
        templateCompromisoDocId: dyn.templateCompromisoDocId
      },
      // --- Personal disponible para asignación de citaciones ---
      personalCitas: (function() {
        const todosUsuarios = obtenerUsuariosInterno();
        return {
          entrevistadores: todosUsuarios
            .filter(function(u) {
              return u.activo && (
                u.roles.includes(ROLES.ENTREVISTADOR) ||
                u.roles.includes(ROLES.PSICOLOGO) ||
                u.roles.includes(ROLES.SUPERADMIN) ||
                u.roles.includes(ROLES.ADMIN) ||
                u.roles.includes(ROLES.DIRECCION_NIVEL)
              );
            })
            .map(function(u) { return { email: u.email, nombre: u.nombre || u.email }; }),
          evaluadores: todosUsuarios
            .filter(function(u) {
              return u.activo && (
                u.roles.includes(ROLES.DOCENTE_EVALUADOR) ||
                u.roles.includes(ROLES.PSICOLOGO) ||
                u.roles.includes(ROLES.SUPERADMIN) ||
                u.roles.includes(ROLES.ADMIN)
              );
            })
            .map(function(u) { return { email: u.email, nombre: u.nombre || u.email }; })
        };
      })(),
      // --- Franjas de atención publicadas por entrevistadores (Lunes a Viernes) ---
      disponibilidades: leerDisponibilidad(),
      // --- Estado de simulación (solo Superadmin real) ---
      simulacion: {
        activa: !!usuario.simulando,
        rolSimulado: usuario.rolSimulado || "",
        rolReal: usuario.rolReal || usuario.rol,
        puedeSimular: !!usuario.esSuperadminReal
      },
      // --- URL embebible del calendario para iframe de Agenda ---
      calendarEmbed: obtenerUrlEmbedCalendario()
    };
  } catch (error) {
    registrarError("", "obtenerDatosIniciales", error);
    return { acceso: false, motivo: "ERROR_SERVIDOR", mensaje: error.message };
  }
}

function obtenerUrlWebApp() {
  return ScriptApp.getService().getUrl();
}

// =================================================================================================
// 30. MENÚ, INICIALIZACIÓN IDEMPOTENTE (S2) Y TRIGGERS (T3)
// =================================================================================================

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("Admisiones " + obtenerConfiguracionDinamica().anio)
      .addItem("Inicializar sistema completo", "inicializarSistemaCompleto")
      .addItem("Recalcular cupos", "recalcularCupos")
      .addItem("🔍 Detectar y Colorear Duplicados / Similares", "marcarDuplicadosEnHojaUI")
      .addItem("🧹 Limpiar Colores de Duplicados", "limpiarColoresDuplicadosEnHojaUI")
      .addItem("Reinstalar triggers (lista blanca)", "crearTriggers")
      .addItem("Crear backup ahora", "crearBackupCompleto")
      .addItem("Enviar alertas ahora", "enviarAlertasPorCorreoInterno")
      .addToUi();
  } catch (e) {}
}

/** Ejecuta la detección y coloreado de duplicados desde el menú de Google Sheets con alerta interactiva */
function marcarDuplicadosEnHojaUI() {
  try {
    const res = detectarYColorearDuplicadosHoja();
    SpreadsheetApp.getUi().alert("Detección de Duplicados", res.mensaje, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {
    SpreadsheetApp.getUi().alert("Error", e.message, SpreadsheetApp.getUi().ButtonSet.OK);
  }
}

/** Limpia los colores de duplicados desde el menú de Google Sheets */
function limpiarColoresDuplicadosEnHojaUI() {
  try {
    const res = limpiarColoresDuplicadosHoja();
    SpreadsheetApp.getUi().alert("Limpieza de Colores", res.mensaje, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch (e) {
    SpreadsheetApp.getUi().alert("Error", e.message, SpreadsheetApp.getUi().ButtonSet.OK);
  }
}

/**
 * CORRECCIÓN S2: inicialización idempotente.
 * Usa setConfigValueIfAbsent para NO pisar la personalización del Superadmin
 * en re-ejecuciones, y crea/verifica todas las hojas de la arquitectura v3.
 */
function inicializarSistemaCompleto() {
  try {
    const ss = getSpreadsheet();
    if (!ss) throw new Error("No hay hoja de cálculo vinculada al script.");

    // 1. Configuración dinámica y de marca (solo si ausencia)
    setConfigValueIfAbsent("TEMPLATE_DOC_ID", DEFAULT_TEMPLATE_DOC_ID);
    setConfigValueIfAbsent("FOLDER_DOCS_ID", DEFAULT_FOLDER_DOCS_ID);
    setConfigValueIfAbsent("FOLDER_PDF_ID", DEFAULT_FOLDER_PDF_ID);
    setConfigValueIfAbsent("EMAIL_ADMIN", EMAIL_SUPERADMIN_DEFAULT);
    setConfigValueIfAbsent("EMAIL_SISTEMA", EMAIL_SISTEMA_DEFAULT);
    setConfigValueIfAbsent("PERIODO", DEFAULT_PERIODO_ETIQUETA);
    setConfigValueIfAbsent("ANIO_PROCESO", DEFAULT_ANIO_PROCESO);
    setConfigValueIfAbsent("USAR_BCC", "true");

    // --- Siembra de claves de calendario institucional (Plan A) ---
    setConfigValueIfAbsent("CALENDAR_CENTRALIZADO", "NO");
    setConfigValueIfAbsent("CALENDAR_ID", "");
    setConfigValueIfAbsent("CALENDAR_EMAIL", "");

    Object.keys(CONFIG_DEFAULT).forEach(function(clave) {
      setConfigValueIfAbsent(clave, CONFIG_DEFAULT[clave]);
    });

    // 2. Usuarios (multi-rol) con superadmin inicial
    const hojaUser = asegurarColumnasUsuarios();
    if (hojaUser.getLastRow() === 1) {
      hojaUser.appendRow([
        EMAIL_SUPERADMIN_DEFAULT.toLowerCase(),
        "Superadministrador Inicial",
        ROLES.SUPERADMIN,
        true,
        new Date()
      ]);
    }

    // 3. Cursos v3 (curso + paralelo + confirmados)
    const hojaCursos = asegurarColumnasCursos();
    if (hojaCursos.getLastRow() === 1) {
      hojaCursos.getRange(2, 1, CURSOS_INICIALES.length, CURSOS_INICIALES[0].length).setValues(CURSOS_INICIALES);
    }

    // 4. Columnas canónicas de postulaciones
    const hojaPost = ss.getSheetByName(HOJA_POSTULACIONES);
    if (hojaPost) asegurarColumnasPostulaciones(hojaPost);

    // 5. Hojas operativas y de auditoría
    getOrCreateSheet(HOJA_HISTORIAL, ["Fecha", "Usuario", "Código", "Etapa", "Estado anterior", "Estado nuevo", "Detalle"]);
    getOrCreateSheet(HOJA_ERRORES, ["Fecha", "Código", "Función", "Error"]);
    getOrCreateSheet(HOJA_VALORACIONES, [
      "Fecha", "Usuario", "Código", "Conclusión Oficial",
      "Compromisos Formativos", "Valoración Psicológica", "Valoración Psicopedagógica", "Observación Confidencial"
    ]);
    getOrCreateSheet(HOJA_DISPONIBILIDAD, COLUMNAS_DISPONIBILIDAD);
    getOrCreateSheet(HOJA_AGENDA, COLUMNAS_AGENDA);
    obtenerCatalogos(); // siembra catálogos por defecto si está vacía

    // 6. Recálculo de aforos
    recalcularCupos();

    try {
      SpreadsheetApp.getUi().alert("Sistema de Admisiones inicializado/verificado correctamente (arquitectura v3).");
    } catch (e) {}

    return { ok: true, mensaje: "Inicialización completada." };
  } catch (error) {
    registrarError("", "inicializarSistemaCompleto", error);
    try { SpreadsheetApp.getUi().alert("Error en inicialización: " + error.message); } catch (e) {}
    return { ok: false, mensaje: error.message };
  }
}

/** CORRECCIÓN T3: delega en reinstalarTriggers (lista blanca onFormSubmit + alertas diarias). */
function crearTriggers() {
  const resultado = reinstalarTriggers();
  try {
    SpreadsheetApp.getUi().alert(resultado.mensaje);
  } catch (e) {}
  return resultado;
}

// =================================================================================================
// 31. WRAPPERS webApp_* COMPATIBLES CON LA INTERFAZ EXISTENTE
// =================================================================================================

// --- Panel Superadmin ---
function webApp_ObtenerConfiguracionCompleta() {
  try {
    validarPermiso("CONFIGURAR_SISTEMA");
    return {
      ok: true,
      config: obtenerConfiguracionDinamica(),
      web: obtenerConfigPublica(),
      rolesDisponibles: Object.keys(ROLES),
      modosComite: Object.values(MODOS_COMITE),
      politicasHermanos: Object.values(POLITICAS_HERMANOS),
      tieneApiKeyGemini: Boolean(obtenerApiKeyGemini()),
      modelosGeminiDisponibles: (typeof IA_CONFIG !== "undefined" && IA_CONFIG.MODELOS_DISPONIBLES) ? IA_CONFIG.MODELOS_DISPONIBLES : ["gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.5-flash-lite", "gemini-3.1-flash-lite"]
    };
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

/** Guarda configuración dinámica + marca + políticas + calendario + IA + Balanceador. */
function webApp_GuardarConfiguracion(nuevaCfg) {
  try {
    const usuario = validarPermiso("CONFIGURAR_SISTEMA");
    if (!nuevaCfg) throw new Error("Datos de configuración no proporcionados.");

    // Dinámica (Drive / correos / periodo)
    if (nuevaCfg.templateDocId) setConfigValue("TEMPLATE_DOC_ID", String(nuevaCfg.templateDocId).trim());
    if (nuevaCfg.templateContratoDocId !== undefined) setConfigValue("TEMPLATE_CONTRATO_DOC_ID", String(nuevaCfg.templateContratoDocId).trim());
    if (nuevaCfg.templateCompromisoDocId !== undefined) setConfigValue("TEMPLATE_COMPROMISO_DOC_ID", String(nuevaCfg.templateCompromisoDocId).trim());
    if (nuevaCfg.folderDocsId)  setConfigValue("FOLDER_DOCS_ID", String(nuevaCfg.folderDocsId).trim());
    if (nuevaCfg.folderPdfId)   setConfigValue("FOLDER_PDF_ID", String(nuevaCfg.folderPdfId).trim());
    if (nuevaCfg.emailSistema)  setConfigValue("EMAIL_SISTEMA", String(nuevaCfg.emailSistema).trim());
    if (nuevaCfg.emailAdmin)    setConfigValue("EMAIL_ADMIN", String(nuevaCfg.emailAdmin).trim());
    if (nuevaCfg.periodo)       setConfigValue("PERIODO", String(nuevaCfg.periodo).trim());
    if (nuevaCfg.anio)          setConfigValue("ANIO_PROCESO", String(nuevaCfg.anio).trim());
    if (nuevaCfg.usarBcc !== undefined) setConfigValue("USAR_BCC", String(nuevaCfg.usarBcc));

    // Marca y experiencia de usuario
    if (nuevaCfg.nombreColegio)   setConfigValue("NOMBRE_COLEGIO", String(nuevaCfg.nombreColegio).trim());
    if (nuevaCfg.logoUrl !== undefined)     setConfigValue("LOGO_URL", String(nuevaCfg.logoUrl).trim());
    if (nuevaCfg.colorPrimario)   setConfigValue("COLOR_PRIMARIO", String(nuevaCfg.colorPrimario).trim());
    if (nuevaCfg.colorSecundario) setConfigValue("COLOR_SECUNDARIO", String(nuevaCfg.colorSecundario).trim());
    if (nuevaCfg.colorAcento)     setConfigValue("COLOR_ACENTO", String(nuevaCfg.colorAcento).trim());
    if (nuevaCfg.firmaCorreo)     setConfigValue("FIRMA_CORREO", String(nuevaCfg.firmaCorreo).trim());
    if (nuevaCfg.textoBienvenida) setConfigValue("TEXTO_BIENVENIDA", String(nuevaCfg.textoBienvenida).trim());
    if (nuevaCfg.folderBackupId !== undefined) setConfigValue("FOLDER_BACKUP_ID", String(nuevaCfg.folderBackupId).trim());

    // Políticas con dominio validado
    if (nuevaCfg.comiteModo) {
      const modo = String(nuevaCfg.comiteModo).toUpperCase();
      if (!Object.values(MODOS_COMITE).includes(modo)) throw new Error("Modo de Comité inválido.");
      setConfigValue("COMITE_MODO", modo);
    }
    if (nuevaCfg.politicaHermanos) {
      const pol = String(nuevaCfg.politicaHermanos).toUpperCase();
      if (!Object.values(POLITICAS_HERMANOS).includes(pol)) throw new Error("Política de hermanos inválida.");
      setConfigValue("POLITICA_ENTREVISTA_HERMANOS", pol);
    }
    if (nuevaCfg.citarConDocsParciales !== undefined) {
      setConfigValue("CITAR_CON_DOCS_PARCIALES", String(nuevaCfg.citarConDocsParciales).toUpperCase());
    }
    if (nuevaCfg.plazoAvisoHoras !== undefined) {
      setConfigValue("PLAZO_AVISO_HORAS", String(Number(nuevaCfg.plazoAvisoHoras) || 12));
    }

    // --- Inteligencia Artificial Google Gemini ---
    if (nuevaCfg.iaHabilitada !== undefined) {
      setConfigValue("IA_HABILITADA", String(nuevaCfg.iaHabilitada).toUpperCase());
    }
    if (nuevaCfg.geminiModelo !== undefined && String(nuevaCfg.geminiModelo).trim()) {
      const modeloNorm = (typeof normalizarModeloGemini === "function") ? normalizarModeloGemini(nuevaCfg.geminiModelo) : String(nuevaCfg.geminiModelo).trim();
      setConfigValue("GEMINI_MODELO", modeloNorm);
    }
    if (nuevaCfg.apiKeyGemini !== undefined && String(nuevaCfg.apiKeyGemini).trim()) {
      guardarApiKeyGemini(String(nuevaCfg.apiKeyGemini).trim());
    }

    // --- Balanceador Inteligente de Aulas (Paralelos) ---
    if (nuevaCfg.balanceadorHabilitado !== undefined) {
      setConfigValue("BALANCEADOR_HABILITADO", String(nuevaCfg.balanceadorHabilitado).toUpperCase());
    }
    if (nuevaCfg.balanceadorGenero !== undefined) {
      setConfigValue("BALANCEADOR_CRITERIO_GENERO", String(nuevaCfg.balanceadorGenero).toUpperCase());
    }
    if (nuevaCfg.balanceadorDua !== undefined) {
      setConfigValue("BALANCEADOR_CRITERIO_DUA", String(nuevaCfg.balanceadorDua).toUpperCase());
    }
    if (nuevaCfg.balanceadorProcedencia !== undefined) {
      setConfigValue("BALANCEADOR_CRITERIO_PROCEDENCIA", String(nuevaCfg.balanceadorProcedencia).toUpperCase());
    }

    // --- Parámetros Operativos Ampliados ---
    if (nuevaCfg.diasPlazoMatricula !== undefined) {
      setConfigValue("DIAS_PLAZO_MATRICULA", String(Number(nuevaCfg.diasPlazoMatricula) || 5));
    }
    if (nuevaCfg.emailSoporte !== undefined && String(nuevaCfg.emailSoporte).trim()) {
      setConfigValue("EMAIL_SOPORTE", String(nuevaCfg.emailSoporte).trim());
    }
    if (nuevaCfg.duracionCitaMin !== undefined) {
      setConfigValue("DURACION_CITA_MIN", String(Number(nuevaCfg.duracionCitaMin) || 30));
    }

    // --- Parámetros de Gestión Financiera y Control de Matrícula ---
    if (nuevaCfg.arancelMatriculaBase !== undefined) {
      setConfigValue("ARANCEL_MATRICULA_BASE", String(Number(nuevaCfg.arancelMatriculaBase) || 2500));
    }
    if (nuevaCfg.monedaSimbolo !== undefined && String(nuevaCfg.monedaSimbolo).trim()) {
      setConfigValue("MONEDA_SIMBOLO", String(nuevaCfg.monedaSimbolo).trim());
    }
    if (nuevaCfg.metaMatriculadosGlobal !== undefined) {
      setConfigValue("META_MATRICULADOS_GLOBAL", String(Number(nuevaCfg.metaMatriculadosGlobal) || 180));
    }
    if (nuevaCfg.descuentoBecaTercerHermanoPct !== undefined) {
      setConfigValue("DESCUENTO_BECA_TERCER_HERMANO_PCT", String(Number(nuevaCfg.descuentoBecaTercerHermanoPct) || 50));
    }
    if (nuevaCfg.descuentoBecaCuartoHermanoPct !== undefined) {
      setConfigValue("DESCUENTO_BECA_CUARTO_HERMANO_PCT", String(Number(nuevaCfg.descuentoBecaCuartoHermanoPct) || 100));
    }
    if (nuevaCfg.descuentoHijoPersonalPct !== undefined) {
      setConfigValue("DESCUENTO_HIJO_PERSONAL_PCT", String(Number(nuevaCfg.descuentoHijoPersonalPct) || 50));
    }
    if (nuevaCfg.mostrarMonitoreoFinanciero !== undefined) {
      setConfigValue("MOSTRAR_MONITOREO_FINANCIERO", String(nuevaCfg.mostrarMonitoreoFinanciero).toUpperCase());
    }

    // --- Calendario institucional (Plan A) ---
    if (nuevaCfg.calendarCentralizado !== undefined) {
      setConfigValue("CALENDAR_CENTRALIZADO", String(nuevaCfg.calendarCentralizado).toUpperCase());
    }
    if (nuevaCfg.calendarId !== undefined && String(nuevaCfg.calendarId).trim()) {
      setConfigValue("CALENDAR_ID", String(nuevaCfg.calendarId).trim());
    }
    if (nuevaCfg.calendarEmail !== undefined && String(nuevaCfg.calendarEmail).trim()) {
      setConfigValue("CALENDAR_EMAIL", String(nuevaCfg.calendarEmail).trim());
    }

    // --- Profundidad de Proceso y Pruebas Diagnósticas ---
    if (nuevaCfg.modoProcesoSeleccion) {
      const modoProc = String(nuevaCfg.modoProcesoSeleccion).toUpperCase();
      if (!Object.values(MODOS_PROCESO).includes(modoProc)) throw new Error("Modo de proceso de selección inválido.");
      setConfigValue("MODO_PROCESO_SELECCION", modoProc);
    }
    if (nuevaCfg.modoProcesoInicial) {
      const modoIni = String(nuevaCfg.modoProcesoInicial).toUpperCase();
      if (Object.values(MODOS_PROCESO).includes(modoIni)) setConfigValue("MODO_PROCESO_INICIAL", modoIni);
    }
    if (nuevaCfg.modoProcesoPrimaria) {
      const modoPri = String(nuevaCfg.modoProcesoPrimaria).toUpperCase();
      if (Object.values(MODOS_PROCESO).includes(modoPri)) setConfigValue("MODO_PROCESO_PRIMARIA", modoPri);
    }
    if (nuevaCfg.modoProcesoSecundaria) {
      const modoSec = String(nuevaCfg.modoProcesoSecundaria).toUpperCase();
      if (Object.values(MODOS_PROCESO).includes(modoSec)) setConfigValue("MODO_PROCESO_SECUNDARIA", modoSec);
    }

    if (nuevaCfg.cantidadPruebasActivas !== undefined) {
      const cantPruebas = Math.max(1, Math.min(5, Number(nuevaCfg.cantidadPruebasActivas) || 3));
      setConfigValue("CANTIDAD_PRUEBAS_ACTIVAS", String(cantPruebas));
    }
    if (nuevaCfg.cantidadPruebasInicial !== undefined) {
      setConfigValue("CANTIDAD_PRUEBAS_INICIAL", String(Math.max(1, Math.min(5, Number(nuevaCfg.cantidadPruebasInicial) || 1))));
    }
    if (nuevaCfg.cantidadPruebasPrimaria !== undefined) {
      setConfigValue("CANTIDAD_PRUEBAS_PRIMARIA", String(Math.max(1, Math.min(5, Number(nuevaCfg.cantidadPruebasPrimaria) || 3))));
    }
    if (nuevaCfg.cantidadPruebasSecundaria !== undefined) {
      setConfigValue("CANTIDAD_PRUEBAS_SECUNDARIA", String(Math.max(1, Math.min(5, Number(nuevaCfg.cantidadPruebasSecundaria) || 4))));
    }

    // --- Aranceles Base por Nivel Educativo y Turno (Paralelo D = Tarde) ---
    if (nuevaCfg.arancelBaseInicial !== undefined) {
      setConfigValue("ARANCEL_BASE_INICIAL", String(Number(nuevaCfg.arancelBaseInicial) || 1800));
    }
    if (nuevaCfg.arancelBaseInicialTarde !== undefined) {
      setConfigValue("ARANCEL_BASE_INICIAL_TARDE", String(Number(nuevaCfg.arancelBaseInicialTarde) || 1500));
    }
    if (nuevaCfg.arancelBasePrimaria !== undefined) {
      setConfigValue("ARANCEL_BASE_PRIMARIA", String(Number(nuevaCfg.arancelBasePrimaria) || 2100));
    }
    if (nuevaCfg.arancelBasePrimariaTarde !== undefined) {
      setConfigValue("ARANCEL_BASE_PRIMARIA_TARDE", String(Number(nuevaCfg.arancelBasePrimariaTarde) || 1800));
    }
    if (nuevaCfg.arancelBaseSecundaria !== undefined) {
      setConfigValue("ARANCEL_BASE_SECUNDARIA", String(Number(nuevaCfg.arancelBaseSecundaria) || 2400));
    }
    if (nuevaCfg.arancelBaseSecundariaTarde !== undefined) {
      setConfigValue("ARANCEL_BASE_SECUNDARIA_TARDE", String(Number(nuevaCfg.arancelBaseSecundariaTarde) || 2000));
    }

    // --- Flujo Familiar y Política de Becas ---
    if (nuevaCfg.evaluacionSimultaneaHermanos !== undefined) {
      setConfigValue("EVALUACION_SIMULTANEA_HERMANOS", String(nuevaCfg.evaluacionSimultaneaHermanos).toUpperCase());
    }
    if (nuevaCfg.umbralMinimoHermanosBeca !== undefined) {
      setConfigValue("UMBRAL_MINIMO_HERMANOS_BECA", String(Number(nuevaCfg.umbralMinimoHermanosBeca) || 2));
    }
    if (nuevaCfg.becaIncluyePostulantes !== undefined) {
      setConfigValue("BECA_INCLUYE_POSTULANTES", String(nuevaCfg.becaIncluyePostulantes === true || String(nuevaCfg.becaIncluyePostulantes).toUpperCase() === "TRUE"));
    }

    // --- Ponderaciones del Ranking Compuesto (PCA) ---
    if (nuevaCfg.pesoPruebasRankingPct !== undefined) {
      setConfigValue("PESO_PRUEBAS_RANKING_PCT", String(Number(nuevaCfg.pesoPruebasRankingPct) || 50));
    }
    if (nuevaCfg.pesoEntrevistaRankingPct !== undefined) {
      setConfigValue("PESO_ENTREVISTA_RANKING_PCT", String(Number(nuevaCfg.pesoEntrevistaRankingPct) || 20));
    }
    if (nuevaCfg.pesoBoletinesRankingPct !== undefined) {
      setConfigValue("PESO_BOLETINES_RANKING_PCT", String(Number(nuevaCfg.pesoBoletinesRankingPct) || 20));
    }
    if (nuevaCfg.pesoPrioridadRankingPct !== undefined) {
      setConfigValue("PESO_PRIORIDAD_RANKING_PCT", String(Number(nuevaCfg.pesoPrioridadRankingPct) || 10));
    }

    // --- Asistente de Analítica de Boletines con Gemini Multimodal ---
    if (nuevaCfg.iaAnalisisBoletinesHabilitado !== undefined) {
      setConfigValue("IA_ANALISIS_BOLETINES_HABILITADO", String(nuevaCfg.iaAnalisisBoletinesHabilitado).toUpperCase());
    }

    cacheRemove("config");
    registrarHistorial("CONFIG", "SISTEMA", "Configuración institucional actualizada por " + usuario.email, "", "");
    return { ok: true, mensaje: "Configuración actualizada correctamente." };
  } catch (error) {
    registrarError("", "webApp_GuardarConfiguracion", error);
    return { ok: false, mensaje: error.message };
  }
}

function webApp_ProbarConexionDrive(templateDocId, folderDocsId, folderPdfId, templateContratoDocId, templateCompromisoDocId) {
  try {
    validarPermiso("CONFIGURAR_SISTEMA");
    const tId = templateDocId || getConfigValue("TEMPLATE_DOC_ID", DEFAULT_TEMPLATE_DOC_ID);
    const dId = folderDocsId  || getConfigValue("FOLDER_DOCS_ID", DEFAULT_FOLDER_DOCS_ID);
    const pId = folderPdfId   || getConfigValue("FOLDER_PDF_ID", DEFAULT_FOLDER_PDF_ID);
    const tcId = templateContratoDocId || getConfigValue("TEMPLATE_CONTRATO_DOC_ID", "");
    const tcpId = templateCompromisoDocId || getConfigValue("TEMPLATE_COMPROMISO_DOC_ID", "");

    const probar = function(fn, id) {
      try {
        const obj = fn(id);
        return { ok: true, nombre: obj.getName(), mensaje: "Conexión exitosa" };
      } catch (e) {
        return { ok: false, nombre: "", mensaje: "No accesible: " + e.message };
      }
    };

    return {
      ok: true,
      resultado: {
        templateDoc: probar(DriveApp.getFileById, tId),
        folderDocs:  probar(DriveApp.getFolderById, dId),
        folderPdf:   probar(DriveApp.getFolderById, pId),
        templateContratoDoc: tcId ? probar(DriveApp.getFileById, tcId) : { ok: true, nombre: "(Opcional / Se autogenerará al solicitar)", mensaje: "No configurada aún" },
        templateCompromisoDoc: tcpId ? probar(DriveApp.getFileById, tcpId) : { ok: true, nombre: "(Opcional / Se autogenerará al solicitar)", mensaje: "No configurada aún" }
      }
    };
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

// --- Panel de Control / Auditoría ---
function webApp_ObtenerHistorialAuditoria(limite, filtroTexto) { return obtenerHistorialAuditoria(limite, filtroTexto); }
function webApp_ObtenerLogErrores(limite) { return obtenerLogErrores(limite); }
function webApp_LimpiarLogErrores() { return limpiarLogErrores(); }
function webApp_DiagnosticoSistema() { return diagnosticarSistema(); }
function webApp_ReinstalarTriggers() { return reinstalarTriggers(); }
function webApp_EnviarAlertasAhora() {
  try {
    validarPermiso("VER_ALERTAS");
    return enviarAlertasPorCorreoInterno();
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

// --- Etapas operativas (nombres compatibles con la UI actual) ---
function webApp_RegistrarEntregaDocumentos(codigo, documentosEntregados, documentosFaltantes, observacion, fechaCita, horaCita, lugarCita, observacionCita, enviarCalendario, entrevistador, evaluador) {
  return registrarEntregaDocumentos(codigo, documentosEntregados, documentosFaltantes, observacion, fechaCita, horaCita, lugarCita, observacionCita, enviarCalendario, entrevistador, evaluador);
}
function webApp_RegistrarAsistenciaEntrevista(codigo, asistio) { return registrarAsistenciaEntrevista(codigo, asistio); }
function webApp_ProgramarCitaPostulante(codigo, fecha, hora, lugar, observacion, enviarCalendario, entrevistador, evaluador) {
  return programarCitaPostulante(codigo, fecha, hora, lugar, observacion, enviarCalendario, entrevistador, evaluador);
}
function webApp_RegistrarEntrevista(codigo, resultado, puntaje, observacion, datosAdicionales) { return registrarEntrevista(codigo, resultado, puntaje, observacion, datosAdicionales); }
function webApp_RegistrarPrueba(codigo, resultado, puntajes, observacion, areas, datosPsicologia, cantidadPruebas) {
  return registrarPrueba(codigo, resultado, puntajes, observacion, areas, datosPsicologia, cantidadPruebas);
}
function webApp_GuardarEvaluacionIntegral(codigo, resultado, puntajes, observacion, areas, datosPsicologia, cantidadPruebas) {
  return registrarPrueba(codigo, resultado, puntajes, observacion, areas, datosPsicologia, cantidadPruebas);
}
/** Guardado autónomo: Calificaciones y diagnóstico académico */
function webApp_RegistrarNotasDiagnostico(codigo, resultado, puntajes, observacion, areas, cantidadPruebas) {
  return registrarNotasDiagnostico(codigo, resultado, puntajes, observacion, areas, cantidadPruebas);
}
/** Guardado autónomo: Pruebas y entrevista psicológica */
function webApp_RegistrarEvaluacionPsicologica(codigo, resultadoPsicologia, comentario, conducta) {
  return registrarEvaluacionPsicologica(codigo, resultadoPsicologia, comentario, conducta);
}
/** Guardado autónomo: Dictamen de valoración y compromisos */
function webApp_RegistrarDictamenValoracion(codigo, conclusionOficial, compromisosFormativos, observacionConfidencial) {
  return registrarValoracion(codigo, conclusionOficial, compromisosFormativos, "", "EVALUADO", observacionConfidencial);
}
function webApp_RegistrarValoracion(codigo, conclusionOficial, compromisosFormativos, psicologica, psicopedagogica, observacionConfidencial) {
  return registrarValoracion(codigo, conclusionOficial, compromisosFormativos, psicologica, psicopedagogica, observacionConfidencial);
}
function webApp_RegistrarRecomendacion(codigo, recomendacion, detalle) { return registrarRecomendacion(codigo, recomendacion, detalle); }

// --- Disponibilidad y Franjas Horarias (Lunes a Viernes) ---
function webApp_GuardarDisponibilidad(franjas, emailObjetivo, nombreObjetivo) {
  return guardarDisponibilidadUsuario(franjas, emailObjetivo, nombreObjetivo);
}
function webApp_ObtenerDisponibilidad(email) {
  return { ok: true, franjas: obtenerDisponibilidad(email) };
}
function webApp_ObtenerTodasDisponibilidades() {
  return { ok: true, franjas: leerDisponibilidad() };
}

/** Envío manual de citación formal por correo institucional con Google Calendar link */
function webApp_EnviarCorreoCitacion(codigo) {
  try {
    return enviarCorreoCitacionOficial(codigo);
  } catch (e) {
    return { ok: false, mensaje: e.message };
  }
}
function webApp_EnviarCorreoCitacionOficial(codigo) {
  return webApp_EnviarCorreoCitacion(codigo);
}

/** Generación y descarga de Contrato de Servicios Educativos Personalizado */
function webApp_GenerarContratoPersonalizado(codigo) {
  try {
    return generarContratoPersonalizado(codigo);
  } catch (e) {
    return { ok: false, mensaje: e.message };
  }
}

/** Generación de plantilla base de contrato en Google Drive */
function webApp_CrearPlantillaContratoBase() {
  try {
    return crearPlantillaContratoBase();
  } catch (e) {
    return { ok: false, mensaje: e.message };
  }
}

/** Generación y descarga de Acta de Compromiso Pedagógico y Formativo Personalizada */
function webApp_GenerarCompromisoPersonalizado(codigo) {
  try {
    return generarCompromisoPersonalizado(codigo);
  } catch (e) {
    registrarError(codigo, "webApp_GenerarCompromisoPersonalizado", e);
    return { ok: false, mensaje: e.message };
  }
}

/** Prepara y abre el Acta de Compromiso en Google Docs para revisión y edición por cualquier usuario del colegio */
function webApp_AbrirOEditarActaGoogleDoc(codigo) {
  try {
    return prepararActaCompromisoDoc(codigo);
  } catch (e) {
    registrarError(codigo, "webApp_AbrirOEditarActaGoogleDoc", e);
    return { ok: false, mensaje: e.message };
  }
}

/** Genera y descarga el PDF definitivo a partir del Google Doc previamente revisado y editado */
function webApp_GenerarPdfDesdeActaDoc(codigo) {
  try {
    return generarPdfDesdeActaDoc(codigo);
  } catch (e) {
    registrarError(codigo, "webApp_GenerarPdfDesdeActaDoc", e);
    return { ok: false, mensaje: e.message };
  }
}

/** Generación de plantilla base de acta de compromiso en Google Drive */
function webApp_CrearPlantillaCompromisoBase() {
  try {
    return crearPlantillaCompromisoBase();
  } catch (e) {
    return { ok: false, mensaje: e.message };
  }
}
function webApp_GuardarAvalRecomendacion(codigo, esRecomendado, recomendadoPor, prioridadAval, detalleAval) {
  return registrarAvalRecomendacion(codigo, esRecomendado, recomendadoPor, prioridadAval, detalleAval);
}
function webApp_ToggleRequiereAval(codigo, requiereAval) {
  return sanitizarParaCliente(activarRequiereAval(codigo, requiereAval));
}
function webApp_GuardarPrioridadesFamiliares(codigo, datos) { return guardarPrioridadesFamiliares(codigo, datos); }
function webApp_RegenerarFormularioPdf(codigo) {
  try {
    return sanitizarParaCliente(regenerarFormularioPdf(codigo));
  } catch (e) {
    return { ok: false, mensaje: e.message || String(e) };
  }
}

/**
 * WRAPPER AMPLIADO: Decisión de Dirección con Paralelo asignado y Acta Firmada
 * Firma: (codigo, decision, observacion, cursoAsignado, paraleloAsignado, actaFirmada)
 */
function webApp_RegistrarDecisionDireccion(codigo, decision, observacion, cursoAsignado, paraleloAsignado, actaFirmada, saltarEtapas) {
  return registrarDecisionDireccion(codigo, decision, observacion, cursoAsignado, paraleloAsignado, actaFirmada, saltarEtapas === true);
}

/**
 * Permite a Dirección o Administración subir la fotografía o escaneo del Acta de Compromiso firmada.
 */
function webApp_SubirFotoActaFirmada(codigo, base64Data, mimeType, fileName) {
  try {
    return registrarFotoActaFirmada(codigo, base64Data, mimeType, fileName);
  } catch (err) {
    return { ok: false, mensaje: err.message || String(err) };
  }
}

/** Endpoint WebApp: Sube fragmentos de fotografía o escaneo del acta firmada. */
function webApp_SubirChunkFotoActaFirmada(codigo, uploadId, chunkIndex, totalChunks, chunkData, mimeType, fileName) {
  try {
    return procesarUploadChunked_({
      uploadId: uploadId,
      chunkIndex: chunkIndex,
      totalChunks: totalChunks,
      chunkData: chunkData
    }, function(fullBase64) {
      return registrarFotoActaFirmada(codigo, fullBase64, mimeType, fileName);
    });
  } catch (error) {
    registrarError(codigo, "webApp_SubirChunkFotoActaFirmada", error);
    return { ok: false, mensaje: error.message };
  }
}

function webApp_RegistrarMatricula(codigo, fechaMatricula, nroRecibo, observacion) { return registrarMatricula(codigo, fechaMatricula, nroRecibo, observacion); }
function webApp_RegistrarRenuncia(codigo, motivo, observacion) { return registrarRenuncia(codigo, motivo, observacion); }
function webApp_ObtenerReporteEtapas() { return obtenerReporteEtapas(); }

// --- Comité, Gerencia y reaperturas (nuevos) ---
function webApp_SolicitarPreRecomendacion(codigo, motivo) { return solicitarPreRecomendacion(codigo, motivo); }

/**
 * WRAPPER NUEVO: Pre-Recomendación del Comité
 * Firma: (codigo, valor, detalle)
 * Permisos: REGISTRAR_PRE_RECOMENDACION (COMITE / ADMIN / SUPERADMIN)
 */
function webApp_RegistrarPreRecomendacion(codigo, valor, detalle) {
  return registrarPreRecomendacion(codigo, valor, detalle);
}

/** Alias para compatibilidad con la interfaz web */
function webApp_GuardarPreRecomendacion(codigo, valor, detalle) {
  return registrarPreRecomendacion(codigo, valor, detalle);
}

function webApp_ReabrirProceso(codigo, motivo) { return reabrirProceso(codigo, motivo); }
function webApp_SolicitarModificacionDecision(codigo, motivo) { return solicitarModificacionDecision(codigo, motivo); }
function webApp_ModificarDecisionFinal(codigo, decision, observacion, cursoAsignado, paraleloAsignado) {
  return modificarDecisionFinal(codigo, decision, observacion, cursoAsignado, paraleloAsignado);
}
function webApp_ObtenerHermanos(codigo) { return obtenerHermanosDelPostulante(codigo); }
function webApp_ObtenerPlazo(codigo) { return obtenerPlazoDePostulacion(codigo); }

// --- Cupos y paralelos (nuevos) ---
function webApp_ObtenerResumenCupos() {
  try {
    validarPermiso("VER_CURSOS");
    return sanitizarParaCliente(obtenerResumenCuposPorCurso());
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

/**
 * WRAPPER: Actualiza confirmaciones de plaza 2026 para un curso+paralelo
 * Solo Admin/Super pueden ejecutarlo.
 */
function webApp_ActualizarConfirmados(curso, paralelo, cantidad) {
  return actualizarConfirmadosActuales(curso, paralelo, cantidad);
}
function webApp_ActualizarConfirmadosCurso(curso, cantidad, paralelo) {
  return actualizarConfirmadosActuales(curso, paralelo, cantidad);
}

function webApp_AgregarCursoParalelo(datos) { return agregarCursoParalelo(datos); }
function webApp_ActualizarCupoCurso(curso, nuevoCupo, paralelo) { return actualizarCupoCurso(curso, nuevoCupo, paralelo); }

/**
 * WRAPPER: Propone paralelos con vacante para un curso.
 * Si el balanceador está habilitado y se provee código de postulante, calcula afinidad multidimensional.
 * Usado por Dirección al asignar paralelo tras aprobar.
 */
function webApp_ProponeParalelos(curso, codigo) {
  try {
    validarPermiso("APROBAR_DIRECCION");
    return sanitizarParaCliente(proponerParalelosDisponibles(curso, codigo));
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

/**
 * WRAPPER NUEVO: Prueba de conectividad con la API de Google Gemini.
 * Solo Superadmin.
 */
function webApp_ProbarConexionGemini(apiKey, modelo) {
  try {
    validarPermiso("CONFIGURAR_SISTEMA");
    return probarConexionGeminiApi(apiKey, modelo);
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

/**
 * WRAPPER NUEVO: Generación de síntesis ejecutiva del postulante asistida por Gemini AI.
 * Comité / Dirección / Superadmin.
 */
function webApp_GenerarSintesisGemini(codigo) {
  try {
    return generarSintesisEjecutivaPostulante(codigo);
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}
function webApp_GenerarSintesisIA(codigo) {
  return webApp_GenerarSintesisGemini(codigo);
}

/**
 * WRAPPER NUEVO: Asistente Virtual Inteligente (Chatbot Gemini) para Admisiones 2027.
 * Permite a cualquier usuario autenticado consultar normativas, procesos y orientaciones operativas.
 */
function webApp_ChatAsistente(mensaje, historial, contexto) {
  try {
    return responderChatAsistente(mensaje, historial, contexto);
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

/**
 * WRAPPER NUEVO: Análisis financiero y de cobranza de matrícula para el Dashboard.
 * Acceso condicional: Reservado para Administradores o cuando está activado por política.
 */
function webApp_ObtenerAnalisisFinanciero() {
  try {
    const usuario = obtenerUsuarioActualPorCorreo();
    const esAdmin = usuario && usuario.roles && (
      usuario.roles.includes(ROLES.ADMIN) || 
      usuario.roles.includes(ROLES.SUPERADMIN) || 
      usuario.roles.includes(ROLES.DIRECCION_GENERAL)
    );
    const configMostrar = String(getConfigValue("MOSTRAR_MONITOREO_FINANCIERO", "NO")).toUpperCase() === "SI";

    if (!esAdmin && !configMostrar) {
      return { ok: false, oculto: true, mensaje: "El Monitoreo de Gestión Financiera y Aranceles está reservado a la Administración." };
    }
    return sanitizarParaCliente(obtenerAnalisisFinancieroAdmision());
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Permite a un Administrador activar u ocultar el monitoreo financiero de manera ágil.
 */
function webApp_ToggleMonitoreoFinanciero(activar) {
  try {
    const usuario = validarPermiso("CONFIGURAR_SISTEMA");
    const val = (activar === true || String(activar).toUpperCase() === "SI") ? "SI" : "NO";
    setConfigValue("MOSTRAR_MONITOREO_FINANCIERO", val);
    cacheRemove("config_publica");
    registrarHistorial("SISTEMA", "CONFIGURACION_FINANCIERA", "Monitoreo financiero en dashboard configurado como: " + val + " por " + usuario.email, "", "");
    return { ok: true, estado: val, mensaje: "Monitoreo financiero " + (val === "SI" ? "activado" : "ocultado") + " correctamente." };
  } catch (e) {
    return { ok: false, mensaje: e.message };
  }
}

function webApp_RecalcularCupos() { return recalcularCupos(); }

/**
 * WRAPPER NUEVO: Lista todos los calendarios accesibles por la cuenta del proyecto
 * Usado por el Superadmin en Configuración → Detectar mis calendarios
 */
function webApp_ListarCalendariosAccesibles() {
  try {
    validarPermiso("CONFIGURAR_SISTEMA");
    const ejecutor = Session.getEffectiveUser().getEmail();
    const todos = CalendarApp.getAllCalendars();
    return {
      ok: true,
      ejecutor: ejecutor,
      calendarios: todos.map(function(c) {
        return {
          id: c.getId(),
          nombre: c.getName(),
          primario: c.isMyPrimaryCalendar()
        };
      })
    };
  } catch (error) {
    registrarError("", "webApp_ListarCalendariosAccesibles", error);
    return { ok: false, mensaje: error.message };
  }
}

// --- Disponibilidad y agenda paralela (nuevos) ---
function webApp_GuardarDisponibilidad(franjas) { return guardarDisponibilidadPropia(franjas); }
function webApp_ObtenerDisponibilidad(filtroEmail) { return obtenerDisponibilidad(filtroEmail); }
function webApp_ObtenerFranjasSugeridas(responsableEntrevista, responsablePrueba, dias) {
  return obtenerFranjasSugeridas(responsableEntrevista, responsablePrueba, dias);
}
function webApp_AgendarBloqueFamiliar(codigoPrincipal, codigosHermanos, fecha, hora, lugarEntrevista, lugarPrueba, responsableEntrevista, responsablePrueba, observacion) {
  return agendarBloqueFamiliar(codigoPrincipal, codigosHermanos, fecha, hora, lugarEntrevista, lugarPrueba, responsableEntrevista, responsablePrueba, observacion);
}
function webApp_ReprogramarBloque(idCita, nuevaFecha, nuevaHora, motivo) { return reprogramarBloque(idCita, nuevaFecha, nuevaHora, motivo); }
function webApp_ObtenerAgenda(fechaDesde, fechaHasta) { return obtenerAgenda(fechaDesde, fechaHasta); }

// --- Migraciones, backups y catálogos (nuevos) ---
function webApp_MigrarCSV(csvTexto) { return migrarPostulacionesCSV(csvTexto); }
function webApp_CrearBackup() { return crearBackupCompleto(); }
function webApp_ExportarCSV(nombreHoja) {
  try {
    return { ok: true, csv: exportarHojaCSV(nombreHoja) };
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}
function webApp_BackfillGrupoFamiliar() { return backfillGrupoFamiliar(); }
function webApp_PoblarGruposFamiliares() { return poblarGruposFamiliaresFaltantes(); }
function webApp_ReintentarEnvioCorreo(codigo, nuevoCorreoOpcional) { return reintentarEnvioCorreoConfirmacion(codigo, nuevoCorreoOpcional); }
function webApp_InicializarHojas() { return inicializarHojasNuevas(); }
function webApp_ObtenerCatalogos() { return obtenerCatalogos(); }
function webApp_AgregarValorCatalogo(catalogo, valor) { return agregarValorCatalogo(catalogo, valor); }
function webApp_DesactivarValorCatalogo(catalogo, valor) { return desactivarValorCatalogo(catalogo, valor); }

// =================================================================================================
// 33. CALENDARIO INSTITUCIONAL CENTRALIZADO (PLAN A)
// =================================================================================================

/**
 * Prueba la conexión con el calendario institucional configurado.
 * Solo accesible para Superadmin (permiso CONFIGURAR_SISTEMA).
 */
function webApp_ProbarConexionCalendario(calendarId) {
  try {
    validarPermiso("CONFIGURAR_SISTEMA");
    const id = String(calendarId || getConfigValue("CALENDAR_ID", "")).trim();
    if (!id) {
      return { ok: false, mensaje: "No se proporcionó ID de calendario." };
    }
    const cal = CalendarApp.getCalendarById(id);
    if (!cal) {
      return {
        ok: false,
        mensaje: "Google no devolvió el calendario. Verifica que el ID sea correcto y que el correo del proyecto tenga permiso 'Hacer cambios en eventos' sobre ese calendario."
      };
    }
    // Verificar permisos de escritura creando un evento temporal y eliminándolo
    let puedeEscribir = false;
    try {
      const testEvent = cal.createEvent(
        "Test de permisos Admisiones",
        new Date(new Date().getTime() + 86400000 * 365),
        new Date(new Date().getTime() + 86400000 * 365 + 3600000),
        { description: "Test automático - se eliminará" }
      );
      testEvent.deleteEvent();
      puedeEscribir = true;
    } catch (e) {
      // Solo lectura
    }
    return {
      ok: true,
      nombre: cal.getName(),
      mensaje: puedeEscribir
        ? "Conexión exitosa. El sistema puede leer y escribir eventos en este calendario."
        : "Conexión de lectura exitosa, pero el sistema NO tiene permiso para crear eventos. Comparte el calendario con el correo del proyecto como 'Hacer cambios en eventos'.",
      puedeEscribir: puedeEscribir,
      idSugerido: cal.getId()
    };
  } catch (error) {
    registrarError("", "webApp_ProbarConexionCalendario", error);
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Devuelve la URL de embebido en vivo del calendario de Google para el iframe de la Agenda.
 * Accesible para todos los usuarios con permiso de ver agenda.
 */
function webApp_ObtenerUrlEmbedCalendario() {
  try {
    validarPermiso("VER_AGENDA");
    return obtenerUrlEmbedCalendario();
  } catch (e) {
    return "";
  }
}

// =================================================================================================
// 34. SIMULADOR DE ROLES (Solo Superadmin real)
// =================================================================================================

/**
 * Activa la simulación de un rol para el Superadministrador real.
 * Persiste el rol simulado en UserProperties (ligado a la sesión real del usuario).
 */
function webApp_SimularRol(rol) {
  try {
    const real = obtenerUsuarioRealSinSimulacion();
    if (!real.acceso || !real.esSuperadmin) {
      return { ok: false, mensaje: "Solo el Superadministrador real puede simular roles." };
    }
    const rolUpper = String(rol || "").toUpperCase();
    if (!Object.values(ROLES).includes(rolUpper)) {
      return { ok: false, mensaje: "Rol inválido para simulación: " + rolUpper };
    }
    PropertiesService.getUserProperties().setProperty("ROL_SIMULADO", rolUpper);
    registrarHistorial(
      "SISTEMA",
      "SIMULACION_ROL",
      real.email + " inició simulación de interfaz y permisos como " + rolUpper,
      "",
      ""
    );
    return { ok: true, mensaje: "Simulación activada como " + rolUpper + ".", rol: rolUpper };
  } catch (error) {
    registrarError("", "webApp_SimularRol", error);
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Finaliza la simulación y restaura el rol real del Superadmin.
 */
function webApp_SalirSimulacion() {
  try {
    const real = obtenerUsuarioRealSinSimulacion();
    PropertiesService.getUserProperties().deleteProperty("ROL_SIMULADO");
    if (real.acceso) {
      registrarHistorial(
        "SISTEMA",
        "SIMULACION_ROL",
        real.email + " finalizó la simulación de rol.",
        "",
        ""
      );
    }
    return { ok: true, mensaje: "Simulación finalizada. Operando con tu rol real." };
  } catch (error) {
    registrarError("", "webApp_SalirSimulacion", error);
    return { ok: false, mensaje: error.message };
  }
}

// =================================================================================================
// 35. ENDPOINTS ANALÍTICA MULTIMODAL, RANKING Y NIVELES (V3.2)
// =================================================================================================

/** Endpoint WebApp: Guarda o actualiza manualmente calificaciones y observaciones de boletín. */
function webApp_GuardarAnalisisBoletinesManual(codigo, tipoBoletin, datos) {
  try {
    return guardarAnalisisBoletinesManual(codigo, tipoBoletin, datos);
  } catch (error) {
    registrarError(codigo, "webApp_GuardarAnalisisBoletinesManual", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Elimina un boletín específico o todo el consolidado del expediente. */
function webApp_EliminarBoletin(codigo, tipoBoletin) {
  try {
    return eliminarBoletin(codigo, tipoBoletin);
  } catch (error) {
    registrarError(codigo, "webApp_EliminarBoletin", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Recalcula en el servidor la síntesis clínica y baremo de IPDE. */
function webApp_RecalcularAnalisisIpde(respuestas) {
  try {
    const calculo = calcularResultadosIpde(respuestas || {});
    const analisisSintesis = generarSintesisClinicaIpde(calculo);
    return {
      ok: true,
      calculo: calculo,
      sintesisClinica: analisisSintesis.sintesisClinica,
      recomendaciones: analisisSintesis.recomendaciones,
      sugerenciaDictamen: analisisSintesis.sugerenciaDictamen
    };
  } catch (error) {
    registrarError("", "webApp_RecalcularAnalisisIpde", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Sube y analiza un boletín/libreta con Gemini Vision. */
function webApp_SubirYAnalizarBoletin(codigo, tipoBoletin, base64Data, mimeType, fileName) {
  try {
    return analizarBoletinesConGemini(codigo, tipoBoletin, base64Data, mimeType, fileName);
  } catch (error) {
    registrarError(codigo, "webApp_SubirYAnalizarBoletin", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Sube fragmentos (chunks) de boletines escolares para evitar NetworkError HTTP 0 en archivos grandes. */
function webApp_SubirChunkBoletin(codigo, tipoBoletin, uploadId, chunkIndex, totalChunks, chunkData, mimeType, fileName) {
  try {
    return procesarUploadChunked_({
      uploadId: uploadId,
      chunkIndex: chunkIndex,
      totalChunks: totalChunks,
      chunkData: chunkData
    }, function(fullBase64) {
      return analizarBoletinesConGemini(codigo, tipoBoletin, fullBase64, mimeType, fileName);
    });
  } catch (error) {
    registrarError(codigo, "webApp_SubirChunkBoletin", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Obtiene el análisis psicopedagógico consolidado de boletines. */
function webApp_ObtenerAnalisisBoletines(codigo) {
  try {
    return obtenerAnalisisBoletines(codigo);
  } catch (error) {
    registrarError(codigo, "webApp_ObtenerAnalisisBoletines", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Sube y procesa el cuestionario IPDE con Gemini Vision. */
function webApp_SubirYAnalizarIpde(codigo, base64Data, mimeType, fileName) {
  try {
    return analizarCuestionarioIpdeConGemini(codigo, base64Data, mimeType, fileName);
  } catch (error) {
    registrarError(codigo, "webApp_SubirYAnalizarIpde", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Sube fragmentos (chunks) de archivo IPDE para evitar NetworkError HTTP 0 en archivos grandes. */
function webApp_SubirChunkIpde(codigo, uploadId, chunkIndex, totalChunks, chunkData, mimeType, fileName) {
  try {
    return procesarUploadChunked_({
      uploadId: uploadId,
      chunkIndex: chunkIndex,
      totalChunks: totalChunks,
      chunkData: chunkData
    }, function(fullBase64) {
      return analizarCuestionarioIpdeConGemini(codigo, fullBase64, mimeType, fileName);
    });
  } catch (error) {
    registrarError(codigo, "webApp_SubirChunkIpde", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Guarda o actualiza manualmente las respuestas del IPDE. */
function webApp_GuardarResultadosIpdeManual(codigo, respuestas, sintesisManual, dictamenSugerido) {
  try {
    return guardarResultadosIpdeManual(codigo, respuestas, sintesisManual, dictamenSugerido);
  } catch (error) {
    registrarError(codigo, "webApp_GuardarResultadosIpdeManual", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Obtiene el análisis IPDE almacenado del postulante. */
function webApp_ObtenerAnalisisIpde(codigo) {
  try {
    return obtenerAnalisisIpde(codigo);
  } catch (error) {
    registrarError(codigo, "webApp_ObtenerAnalisisIpde", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Obtiene el ranking de postulantes por nivel/curso con corte de cupos. */
function webApp_ObtenerRankingPostulantes(nivelFiltro, cursoFiltro, opciones) {
  try {
    return obtenerRankingPostulantes(nivelFiltro, cursoFiltro, opciones);
  } catch (error) {
    registrarError("", "webApp_ObtenerRankingPostulantes", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Exporta ranking actual en CSV compatible con Excel. */
function webApp_ExportarRankingCSV(nivelFiltro, cursoFiltro) {
  try {
    return exportarRankingCSV(nivelFiltro, cursoFiltro);
  } catch (error) {
    registrarError("", "webApp_ExportarRankingCSV", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Exporta datos limpios en JSON para Moodle, Classroom, Teams o SIS. */
function webApp_ExportarInteroperabilidadJSON(nivelFiltro, cursoFiltro, formatoLMS) {
  try {
    return exportarInteroperabilidadJSON(nivelFiltro, cursoFiltro, formatoLMS);
  } catch (error) {
    registrarError("", "webApp_ExportarInteroperabilidadJSON", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Obtiene el expediente de un hermano postulante validando permisos de nivel. */
function webApp_ObtenerDetalleHermano(codigoHermano) {
  try {
    return obtenerDetalleHermano(codigoHermano);
  } catch (error) {
    registrarError(codigoHermano, "webApp_ObtenerDetalleHermano", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Agrega usuario con asignación de roles y niveles educativos. */
function webApp_AgregarUsuarioConNiveles(email, nombre, roles, niveles) {
  try {
    return agregarUsuario(email, nombre, roles, niveles);
  } catch (error) {
    registrarError(email, "webApp_AgregarUsuarioConNiveles", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Actualiza roles y niveles educativos de un usuario. */
function webApp_ActualizarRolesYNivelesUsuario(email, roles, niveles) {
  try {
    return actualizarRolesUsuario(email, roles, niveles);
  } catch (error) {
    registrarError(email, "webApp_ActualizarRolesYNivelesUsuario", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Obtiene estadísticas consolidadas de uso y adopción de la Web App. */
function webApp_ObtenerEstadisticasUso() {
  try {
    return obtenerEstadisticasUsoWebAppInterno();
  } catch (error) {
    registrarError("", "webApp_ObtenerEstadisticasUso", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Ejecuta auditoría estructural, referencial y de aforos sobre el libro Google Sheets. */
function webApp_AuditarHojaCalculo(forzar) {
  try {
    return auditarHojaDeCalculoCompleta(forzar);
  } catch (error) {
    registrarError("", "webApp_AuditarHojaCalculo", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Repara automáticamente inconsistencias estructurales e indexa aforos de cursos. */
function webApp_RepararInconsistenciasHoja() {
  try {
    return repararInconsistenciasHoja();
  } catch (error) {
    registrarError("", "webApp_RepararInconsistenciasHoja", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Permite al Evaluador o Superadmin configurar la cantidad de pruebas diagnósticas para un curso. */
function webApp_ConfigurarCantidadPruebasCurso(curso, cantidad) {
  try {
    const usuario = validarPermiso("REGISTRAR_PRUEBA");
    if (!curso) throw new Error("Nombre del curso no proporcionado.");
    const hoja = asegurarColumnasCursos();
    const data = hoja.getDataRange().getValues();
    const map = mapearHeadersArray(data[0]);
    const cant = Math.max(1, Math.min(5, Number(cantidad) || 1));
    let actualizado = false;

    for (let r = 1; r < data.length; r++) {
      const cNombre = String(val(data[r], map, "Curso") || "").trim();
      if (cNombre.toLowerCase() === String(curso).trim().toLowerCase()) {
        hoja.getRange(r + 1, map["Cantidad Pruebas"] + 1).setValue(cant);
        actualizado = true;
      }
    }
    cacheRemove("cursos_v3");
    registrarHistorial("CURSOS", "CONFIG_PRUEBAS", "Cantidad de pruebas para " + curso + " ajustada a " + cant + " por " + usuario.email, "", "");
    return { ok: true, mensaje: "Cantidad de pruebas para " + curso + " ajustada a " + cant + "." };
  } catch (err) {
    registrarError("", "webApp_ConfigurarCantidadPruebasCurso", err);
    return { ok: false, mensaje: err.message };
  }
}

/** Endpoint WebApp: Ejecuta la promoción de postulantes seleccionados en el sorteo de lista de espera. */
function webApp_EjecutarSorteoListaEspera(codigosSeleccionados, curso, motivo) {
  try {
    return ejecutarSorteoListaEspera(codigosSeleccionados, curso, motivo);
  } catch (error) {
    registrarError("", "webApp_EjecutarSorteoListaEspera", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Identifica y colorea registros duplicados/similares en Google Sheets */
function webApp_DetectarDuplicadosHoja() {
  try {
    return detectarYColorearDuplicadosHoja();
  } catch (error) {
    registrarError("", "webApp_DetectarDuplicadosHoja", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Endpoint WebApp: Limpia los colores de duplicados en la hoja de Postulaciones */
function webApp_LimpiarColoresDuplicadosHoja() {
  try {
    return limpiarColoresDuplicadosHoja();
  } catch (error) {
    registrarError("", "webApp_LimpiarColoresDuplicadosHoja", error);
    return { ok: false, mensaje: error.message };
  }
}

// =================================================================================================
// FIN DE 05_Api.gs — NÚCLEO .gs COMPLETO
// =================================================================================================