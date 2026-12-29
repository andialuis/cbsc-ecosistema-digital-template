/**
 * ============================================================================
 * 🎓 MOTOR DE APERTURA DE NUEVA GESTIÓN ACADÉMICA CBSC
 * Consola de Super Administrador • Colegio Británico Santa Cruz
 * ============================================================================
 * Automatiza el aprovisionamiento de un nuevo año lectivo (ej. 2027):
 * 1. Crea la estructura completa de carpetas en Google Drive.
 * 2. Genera los 4 Libros Centralizadores Oficiales limpios con pestañas estándar.
 * 3. Genera las Hojas de Asistencia y Trazabilidad por cada curso (Inicial, Primaria, Secundaria).
 * 4. Genera el Padrón Central Oficial de Estudiantes y Matrícula.
 * 5. Registra el Mapa Centralizado de IDs en ScriptProperties ("MAPA_HOJAS_[Año]").
 * 6. Registra trazabilidad de auditoría forense con el operador responsable.
 */

var CBSC_ESQUEMA_CURSOS_DEFAULT = {
  INICIAL: [
    { nombre: "Prekinder A TM", nivel: "INICIAL", turno: "TM" },
    { nombre: "Prekinder B TM", nivel: "INICIAL", turno: "TM" },
    { nombre: "Kinder A TM", nivel: "INICIAL", turno: "TM" },
    { nombre: "Kinder B TM", nivel: "INICIAL", turno: "TM" },
    { nombre: "Prekinder A TT", nivel: "INICIAL", turno: "TT" },
    { nombre: "Kinder A TT", nivel: "INICIAL", turno: "TT" }
  ],
  PRIMARIA_TM: [
    { nombre: "1ro A", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "1ro B", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "1ro C", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "2do A", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "2do B", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "2do C", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "3ro A", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "3ro B", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "3ro C", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "4to A", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "4to B", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "4to C", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "5to A", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "5to B", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "5to C", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "6to A", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "6to B", nivel: "PRIMARIA", turno: "TM" },
    { nombre: "6to C", nivel: "PRIMARIA", turno: "TM" }
  ],
  PRIMARIA_TT: [
    { nombre: "Primaria 1A TT", nivel: "PRIMARIA", turno: "TT" },
    { nombre: "Primaria 2A TT", nivel: "PRIMARIA", turno: "TT" },
    { nombre: "Primaria 3A TT", nivel: "PRIMARIA", turno: "TT" },
    { nombre: "Primaria 4A TT", nivel: "PRIMARIA", turno: "TT" },
    { nombre: "Primaria 5A TT", nivel: "PRIMARIA", turno: "TT" },
    { nombre: "Primaria 6A TT", nivel: "PRIMARIA", turno: "TT" }
  ],
  SECUNDARIA_TM: [
    { nombre: "1ro A Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "1ro B Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "1ro C Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "2do A Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "2do B Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "2do C Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "3ro A Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "3ro B Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "3ro C Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "4to A Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "4to B Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "4to C Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "5to A Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "5to B Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "5to C Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "6to A Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "6to B Sec", nivel: "SECUNDARIA", turno: "TM" },
    { nombre: "6to C Sec", nivel: "SECUNDARIA", turno: "TM" }
  ],
  SECUNDARIA_TT: [
    { nombre: "1ro TT Sec", nivel: "SECUNDARIA", turno: "TT" },
    { nombre: "2do TT Sec", nivel: "SECUNDARIA", turno: "TT" },
    { nombre: "3ro TT Sec", nivel: "SECUNDARIA", turno: "TT" },
    { nombre: "4to TT Sec", nivel: "SECUNDARIA", turno: "TT" },
    { nombre: "5to TT Sec", nivel: "SECUNDARIA", turno: "TT" },
    { nombre: "6to TT Sec", nivel: "SECUNDARIA", turno: "TT" }
  ]
};

var CBSC_FASES_APERTURA_ORDEN = [
  "ESTRUCTURA_BASE",
  "INICIAL",
  "PRIMARIA_TM",
  "PRIMARIA_TT",
  "SECUNDARIA_TM",
  "SECUNDARIA_TT"
];

var CBSC_LIBROS_SATELITE_APERTURA = [
  { key: "MASTER_ASISTENCIAS", prefix: "CBSC_MASTER_ASISTENCIAS", hoja: "LOG_TRANSACCIONAL", headers: ["ID_REGISTRO", "FECHA", "CICLO", "CURSO", "COD_ESTUDIANTE", "NOMBRE_ESTUDIANTE", "ESTADO", "DOCENTE_EMAIL", "TIMESTAMP_MODIF", "ORIGEN", "OBSERVACIONES"] },
  { key: "CLASSROOM_MASTER", prefix: "CBSC_CLASSROOM_MASTER", hoja: "DASHBOARD_GLOBAL", headers: ["ID_CURSO", "NOMBRE", "SECCION", "DOCENTE", "EMAIL", "ESTADO", "ALUMNOS", "FECHA_CREACION"] },
  { key: "FICHAS_DOCENTES", prefix: "CBSC_FICHAS_DOCENTES", hoja: "RESPUESTAS", headers: ["TIMESTAMP", "DOCENTE", "EMAIL", "NIVEL", "TURNO", "ES_TUTOR", "CURSO_TUTOR", "HORARIO_ENTREVISTAS"] },
  { key: "TRAZABILIDAD_INDICE", prefix: "CBSC_INDICE_TRAZABILIDAD", hoja: "INDICE_CURSOS", headers: ["CURSO", "URL", "GESTION", "ACTUALIZADO"] },
  { key: "CONVIVENCIA_FALTAS_DB", prefix: "CBSC_CONVIVENCIA_FALTAS", hoja: "REGISTROS_FALTAS", headers: ["ID_CASO", "FECHA", "ESTUDIANTE", "CURSO", "NIVEL_FALTA", "CODIGO", "ESTADO"] },
  { key: "CIRCULARES_DB", prefix: "CBSC_CIRCULARES_COMUNICACIONES", hoja: "COMUNICADOS_REGISTRO", headers: ["ID_COMUNICADO", "CODIGO_ISO", "TIPO", "EMISOR", "DESTINATARIO", "ASUNTO", "FECHA", "ESTADO"] },
  { key: "ENTREGA_DOCUMENTOS_DB", prefix: "CBSC_ENTREGA_DOCUMENTOS", hoja: "DOCUMENTOS_ENTREGAS", headers: ["ID_ENTREGA", "CODIGO_ISO", "TIMESTAMP", "NIVEL", "TIPO", "TITULO", "TRIMESTRE", "MATERIA", "CURSO", "DOCENTE", "EMAIL", "ESTADO"] },
  { key: "CITACIONES_DB", prefix: "CBSC_CITACIONES_ENTREVISTAS", hoja: "REGISTROS", headers: ["ID_CITA", "FECHA", "ESTUDIANTE", "CURSO", "TUTOR", "MOTIVO", "ESTADO"] },
  { key: "MESA_AYUDA_DB", prefix: "CBSC_MESA_AYUDA", hoja: "TICKETS", headers: ["ID_TICKET", "FECHA", "SOLICITANTE", "AREA", "CATEGORIA", "PRIORIDAD", "ESTADO"] }
];

function obtenerOCrearCarpetaIdempotente_(parentFolder, nombre) {
  var it = parentFolder.getFoldersByName(nombre);
  if (it && it.hasNext()) {
    return { folder: it.next(), creada: false };
  }
  return { folder: parentFolder.createFolder(nombre), creada: true };
}

function obtenerOCrearSpreadsheetIdempotente_(parentFolder, nombre, fnInicializar) {
  var it = parentFolder.getFilesByName(nombre);
  if (it && it.hasNext()) {
    var f = it.next();
    return { ss: SpreadsheetApp.openById(f.getId()), creada: false };
  }
  var ss = SpreadsheetApp.create(nombre);
  DriveApp.getFileById(ss.getId()).moveTo(parentFolder);
  if (typeof fnInicializar === "function") {
    fnInicializar(ss);
  }
  return { ss: ss, creada: true };
}

function guardarProgresoApertura_(props, anio, resultado, activarInmediatamente) {
  var claveMapa = "MAPA_GESTION_" + anio;
  props.setProperty(claveMapa, JSON.stringify(resultado));
  props.setProperty("ULTIMA_GESTION_CREADA", String(anio));

  if (typeof CBSC_GuardarManifiestoCompartido_ === "function") {
    var manif = (typeof CBSC_ObtenerManifiestoCompartido_ === "function" ? CBSC_ObtenerManifiestoCompartido_(true) : null) || {
      gestionActiva: activarInmediatamente ? String(anio) : (typeof CBSC_ObtenerGestionActiva === "function" ? CBSC_ObtenerGestionActiva() : String(anio)),
      fechaInicioGestion: resultado.fechaInicio || (String(anio) + "-02-01"),
      overrides: {},
      gestiones: {}
    };
    if (!manif.gestiones || typeof manif.gestiones !== "object") manif.gestiones = {};
    manif.gestiones[String(anio)] = {
      anio: anio,
      fechaInicio: resultado.fechaInicio || (String(anio) + "-02-01"),
      carpetasCreadas: resultado.carpetasCreadas || {},
      librosCentralizadores: resultado.librosCentralizadores || {},
      padronCentral: resultado.padronCentral || null,
      recursos: resultado.recursos || {},
      hojasCursos: resultado.hojasCursos || {},
      fasesCompletadas: resultado.fasesCompletadas || [],
      actualizadoEn: new Date().toISOString()
    };
    if (activarInmediatamente) {
      manif.gestionActiva = String(anio);
      manif.fechaInicioGestion = resultado.fechaInicio || (String(anio) + "-02-01");
    }
    var saveRes = CBSC_GuardarManifiestoCompartido_(manif);
    resultado.manifiestoActualizado = Boolean(saveRes && saveRes.exito);
    resultado.manifiestoFileId = saveRes && saveRes.fileId ? saveRes.fileId : "";
  }
}

/**
 * Inicia la creación y aprovisionamiento automático, idempotente y por fases de una nueva gestión lectiva.
 * Puede ejecutarse en modo Simulación (Dry Run), fase individual o Ejecución Completa (con guardia de 240s).
 * @param {Object} params { anioDestino, fechaInicio?, idCarpetaPadre?, esSimulacion?, fase?, activarInmediatamente?, limiteMs? }
 * @return {Object} Resultado estructurado con IDs, enlaces, estado parcial/completo y resumen.
 */
function adminIniciarAperturaNuevaGestion(params) {
  return CBSC_Lock.ejecutarConBloqueo(30000, function() {
    var inicioMs = Date.now();
    var limiteMs = (params && params.limiteMs) ? parseInt(params.limiteMs, 10) : 240000;
    var emailOperador = "";
    try { emailOperador = Session.getActiveUser().getEmail(); } catch (e) {}
    emailOperador = String(emailOperador || "").trim().toLowerCase();

    if (!esSuperadminEmail(emailOperador)) {
      throw new Error("Acceso denegado: La apertura de gestión está reservada exclusivamente a Superadministradores.");
    }

    var anio = parseInt((params && params.anioDestino) || (new Date().getFullYear() + 1), 10);
    var esSimulacion = Boolean(params && params.esSimulacion);
    var idCarpetaPadre = (params && params.idCarpetaPadre) || "";
    var faseSolicitada = String((params && params.fase) || "COMPLETA").trim().toUpperCase();
    var activarInmediatamente = Boolean(params && params.activarInmediatamente);
    var fechaInicio = (params && params.fechaInicio && /^\d{4}-\d{2}-\d{2}$/.test(String(params.fechaInicio)))
      ? String(params.fechaInicio)
      : (String(anio) + "-02-01");

    Logger.log("[Apertura Gestión] Iniciando Gestión " + anio + " (Fase: " + faseSolicitada + ", Simulación: " + esSimulacion + ")");

    var totalCursos = (
      CBSC_ESQUEMA_CURSOS_DEFAULT.INICIAL.length +
      CBSC_ESQUEMA_CURSOS_DEFAULT.PRIMARIA_TM.length +
      CBSC_ESQUEMA_CURSOS_DEFAULT.PRIMARIA_TT.length +
      CBSC_ESQUEMA_CURSOS_DEFAULT.SECUNDARIA_TM.length +
      CBSC_ESQUEMA_CURSOS_DEFAULT.SECUNDARIA_TT.length
    );

    var props = PropertiesService.getScriptProperties();
    var claveMapa = "MAPA_GESTION_" + anio;
    var resultadoPrevio = null;
    try {
      var rawPrev = props.getProperty(claveMapa);
      if (rawPrev) resultadoPrevio = JSON.parse(rawPrev);
    } catch (ePrev) {}

    var resultado = resultadoPrevio || {
      exito: true,
      anio: anio,
      fechaInicio: fechaInicio,
      esSimulacion: esSimulacion,
      operador: emailOperador,
      fechaHora: Utilities.formatDate(new Date(), "GMT-4", "dd/MM/yyyy HH:mm:ss"),
      carpetasCreadas: {},
      librosCentralizadores: {},
      recursos: {},
      hojasCursos: {},
      padronCentral: null,
      fasesCompletadas: [],
      totalArchivos: 0,
      totalCarpetas: 0,
      mensajes: []
    };

    resultado.anio = anio;
    resultado.fechaInicio = fechaInicio;
    resultado.esSimulacion = esSimulacion;
    resultado.operador = emailOperador;
    resultado.parcial = false;
    resultado.siguienteFase = null;
    if (!resultado.carpetasCreadas) resultado.carpetasCreadas = {};
    if (!resultado.librosCentralizadores) resultado.librosCentralizadores = {};
    if (!resultado.recursos) resultado.recursos = {};
    if (!resultado.hojasCursos) resultado.hojasCursos = {};
    if (!Array.isArray(resultado.fasesCompletadas)) resultado.fasesCompletadas = [];
    if (!Array.isArray(resultado.mensajes)) resultado.mensajes = [];

    if (esSimulacion) {
      resultado.mensajes.push(
        "Simulación ejecutada con éxito. Se aprovisionarían de forma idempotente 8 subcarpetas en Drive, 4 Centralizadores, 1 Padrón, " +
        CBSC_LIBROS_SATELITE_APERTURA.length + " libros satélite y " + totalCursos + " hojas de curso para la Gestión " + anio + "."
      );
      return resultado;
    }

    var fasesAEjecutar = (faseSolicitada === "COMPLETA")
      ? CBSC_FASES_APERTURA_ORDEN.slice()
      : (faseSolicitada === "ESTRUCTURA_BASE" ? ["ESTRUCTURA_BASE"] : ["ESTRUCTURA_BASE", faseSolicitada]);

    // 1. Resolver Carpeta Raíz idempotente
    var carpetaRaiz = null;
    if (idCarpetaPadre) {
      try { carpetaRaiz = DriveApp.getFolderById(idCarpetaPadre); } catch (e) {}
    }
    if (!carpetaRaiz && resultado.carpetasCreadas.RAIZ && resultado.carpetasCreadas.RAIZ.id) {
      try { carpetaRaiz = DriveApp.getFolderById(resultado.carpetasCreadas.RAIZ.id); } catch (eR) {}
    }
    if (!carpetaRaiz) {
      var nomRaiz = "CBSC — Ecosistema Digital Gestión " + anio;
      var itRaiz = DriveApp.getFoldersByName(nomRaiz);
      if (itRaiz && itRaiz.hasNext()) {
        carpetaRaiz = itRaiz.next();
      } else {
        carpetaRaiz = DriveApp.createFolder(nomRaiz);
        resultado.totalCarpetas++;
      }
    }
    resultado.carpetasCreadas["RAIZ"] = { id: carpetaRaiz.getId(), url: carpetaRaiz.getUrl(), nombre: carpetaRaiz.getName() };

    // 2. Asegurar Estructura de Subcarpetas
    var nombresSubcarpetas = [
      "01_Nivel_Inicial_" + anio,
      "02_Primaria_TM_" + anio,
      "03_Primaria_TT_" + anio,
      "04_Secundaria_TM_" + anio,
      "05_Secundaria_TT_" + anio,
      "06_Centralizadores_Directivos_" + anio,
      "07_Padron_Matricula_" + anio,
      "08_Ecosistema_Modulos_" + anio
    ];
    var subcarpetasMap = {};
    nombresSubcarpetas.forEach(function(nom) {
      var resFld = obtenerOCrearCarpetaIdempotente_(carpetaRaiz, nom);
      subcarpetasMap[nom] = resFld.folder;
      resultado.carpetasCreadas[nom] = { id: resFld.folder.getId(), url: resFld.folder.getUrl() };
      if (resFld.creada) resultado.totalCarpetas++;
    });

    function marcarFase_(fName) {
      if (resultado.fasesCompletadas.indexOf(fName) === -1) {
        resultado.fasesCompletadas.push(fName);
      }
    }

    var centralizadoresInfo = [
      { key: "CENTRALIZADOR_PRIMARIA_TM", nombre: "CENTRALIZADOR DIRECCION PRIMARIA TM " + anio, sub: "06_Centralizadores_Directivos_" + anio, hoja: "CONSOLIDADO PRIMARIA" },
      { key: "CENTRALIZADOR_PRIMARIA_TT", nombre: "CENTRALIZADOR DIRECCION PRIMARIA E INICIAL TT " + anio, sub: "06_Centralizadores_Directivos_" + anio, hoja: "CONSOLIDADO PRIMARIA TT" },
      { key: "CENTRALIZADOR_SECUNDARIA_TM", nombre: "CENTRALIZADOR DIRECCION SECUNDARIA TM " + anio, sub: "06_Centralizadores_Directivos_" + anio, hoja: "CONSOLIDADO SECUNDARIA" },
      { key: "CENTRALIZADOR_SECUNDARIA_TT", nombre: "CENTRALIZADOR DIRECCION SECUNDARIA TT " + anio, sub: "06_Centralizadores_Directivos_" + anio, hoja: "CONSOLIDADO SECUNDARIA TT" }
    ];

    var grupos = [
      { cat: "INICIAL", lista: CBSC_ESQUEMA_CURSOS_DEFAULT.INICIAL, sub: "01_Nivel_Inicial_" + anio },
      { cat: "PRIMARIA_TM", lista: CBSC_ESQUEMA_CURSOS_DEFAULT.PRIMARIA_TM, sub: "02_Primaria_TM_" + anio },
      { cat: "PRIMARIA_TT", lista: CBSC_ESQUEMA_CURSOS_DEFAULT.PRIMARIA_TT, sub: "03_Primaria_TT_" + anio },
      { cat: "SECUNDARIA_TM", lista: CBSC_ESQUEMA_CURSOS_DEFAULT.SECUNDARIA_TM, sub: "04_Secundaria_TM_" + anio },
      { cat: "SECUNDARIA_TT", lista: CBSC_ESQUEMA_CURSOS_DEFAULT.SECUNDARIA_TT, sub: "05_Secundaria_TT_" + anio }
    ];

    for (var fi = 0; fi < fasesAEjecutar.length; fi++) {
      var faseActual = fasesAEjecutar[fi];

      if (Date.now() - inicioMs > limiteMs) {
        resultado.parcial = true;
        resultado.siguienteFase = faseActual;
        guardarProgresoApertura_(props, anio, resultado, false);
        resultado.mensajes.push("Progreso guardado de forma segura antes del límite de tiempo. Continúe con la fase: " + faseActual);
        return resultado;
      }

      if (faseActual === "ESTRUCTURA_BASE") {
        // 3. Libros Centralizadores Oficiales (idempotente)
        centralizadoresInfo.forEach(function(cent) {
          var resCent = obtenerOCrearSpreadsheetIdempotente_(subcarpetasMap[cent.sub], cent.nombre, function(ss) {
            var shCons = ss.getSheets()[0];
            shCons.setName(cent.hoja);
            shCons.getRange("A1:J1").setValues([["CURSO", "CÓDIGO", "ESTUDIANTE", "FALTAS", "RETRASOS", "LICENCIAS", "ESTADO", "SEGUIMIENTO", "FECHA MOD.", "LINK"]])
              .setBackground("#1a237e").setFontColor("white").setFontWeight("bold").setHorizontalAlignment("center");
            shCons.setFrozenRows(1);

            var shHist = ss.insertSheet("HISTORIAL");
            shHist.getRange("A1:E1").setValues([["Fecha", "Total Faltas", "Total Retrasos", "Faltas Día", "Retrasos Día"]])
              .setBackground("#1a237e").setFontColor("white").setFontWeight("bold").setHorizontalAlignment("center");
            shHist.setFrozenRows(1);

            var shPanel = ss.insertSheet("PANEL DIRECTIVO");
            shPanel.getRange("A1:D1").setValues([["Métrica", "Valor", "Actualizado", "Observaciones"]])
              .setBackground("#0A2540").setFontColor("white").setFontWeight("bold");
          });
          var entryCent = { id: resCent.ss.getId(), nombre: cent.nombre, url: resCent.ss.getUrl() };
          resultado.librosCentralizadores[cent.key] = entryCent;
          resultado.recursos[cent.key] = entryCent;
          if (resCent.creada) resultado.totalArchivos++;
        });

        // 4. Padrón Central Oficial (idempotente)
        var nomPadron = "PADRON OFICIAL DE MATRICULA CBSC " + anio;
        var resPad = obtenerOCrearSpreadsheetIdempotente_(subcarpetasMap["07_Padron_Matricula_" + anio], nomPadron, function(ssPadron) {
          var shPadron = ssPadron.getSheets()[0];
          shPadron.setName("PADRON_CENTRAL");
          var cabecerasPadron = [
            "ID_ESTUDIANTE", "APELLIDOS", "NOMBRES", "NOMBRE_COMPLETO", "NIVEL", "CURSO", "PARALELO", "TURNO",
            "ESTADO_MATRICULA", "EMAIL_INSTITUCIONAL", "CODIGO_FAMILIA", "TUTOR_NOMBRE", "TUTOR_TELEFONO", "TUTOR_EMAIL"
          ];
          shPadron.getRange(1, 1, 1, cabecerasPadron.length).setValues([cabecerasPadron])
            .setBackground("#0A2540").setFontColor("white").setFontWeight("bold");
          shPadron.setFrozenRows(1);
        });
        resultado.padronCentral = { id: resPad.ss.getId(), nombre: nomPadron, url: resPad.ss.getUrl() };
        resultado.recursos["PADRON_CENTRAL"] = resultado.padronCentral;
        if (resPad.creada) resultado.totalArchivos++;

        // 4.5 Libros Maestros Satélite en 08_Ecosistema_Modulos_<anio> (idempotente)
        var fldModulos = subcarpetasMap["08_Ecosistema_Modulos_" + anio];
        CBSC_LIBROS_SATELITE_APERTURA.forEach(function(lib) {
          var nomLib = lib.prefix + "_" + anio;
          var resLib = obtenerOCrearSpreadsheetIdempotente_(fldModulos, nomLib, function(ssLib) {
            var sh0 = ssLib.getSheets()[0];
            sh0.setName(lib.hoja);
            sh0.getRange(1, 1, 1, lib.headers.length).setValues([lib.headers])
              .setBackground("#0A2540").setFontColor("white").setFontWeight("bold");
            sh0.setFrozenRows(1);
          });
          resultado.recursos[lib.key] = { id: resLib.ss.getId(), nombre: nomLib, url: resLib.ss.getUrl() };
          if (resLib.creada) resultado.totalArchivos++;
        });

        marcarFase_("ESTRUCTURA_BASE");
        guardarProgresoApertura_(props, anio, resultado, false);
        continue;
      }

      // 5. Hojas de Curso Limpias por Nivel (idempotente y con guardia de tiempo)
      var grp = null;
      for (var gi = 0; gi < grupos.length; gi++) {
        if (grupos[gi].cat === faseActual) { grp = grupos[gi]; break; }
      }
      if (!grp) continue;

      if (!Array.isArray(resultado.hojasCursos[grp.cat])) resultado.hojasCursos[grp.cat] = [];
      var existentesPorNombre = {};
      resultado.hojasCursos[grp.cat].forEach(function(item) {
        if (item && item.nombre) existentesPorNombre[item.nombre] = item;
      });
      var fld = subcarpetasMap[grp.sub];
      var interrumpido = false;
      for (var ci = 0; ci < grp.lista.length; ci++) {
        if (Date.now() - inicioMs > limiteMs) {
          interrumpido = true;
          break;
        }
        var cur = grp.lista[ci];
        var nomArchivo = "ASISTENCIA " + cur.nombre.toUpperCase() + " " + anio;
        var resCur = obtenerOCrearSpreadsheetIdempotente_(fld, nomArchivo, function(ssCur) {
          var shLista = ssCur.getSheets()[0];
          shLista.setName("Lista");
          shLista.getRange("A1:H1").setValues([["N°", "CÓDIGO", "CI", "APELLIDO PATERNO", "APELLIDO MATERNO", "NOMBRES", "TUTOR", "ESTADO"]])
            .setBackground("#1a237e").setFontColor("white").setFontWeight("bold");
          shLista.setFrozenRows(1);
        });
        if (!existentesPorNombre[cur.nombre]) {
          resultado.hojasCursos[grp.cat].push({
            nombre: cur.nombre,
            id: resCur.ss.getId(),
            url: resCur.ss.getUrl()
          });
        }
        if (resCur.creada) resultado.totalArchivos++;
      }

      if (interrumpido) {
        resultado.parcial = true;
        resultado.siguienteFase = faseActual;
        guardarProgresoApertura_(props, anio, resultado, false);
        resultado.mensajes.push("Progreso guardado en fase " + faseActual + " antes del límite de tiempo.");
        return resultado;
      }

      marcarFase_(faseActual);
      guardarProgresoApertura_(props, anio, resultado, false);
    }

    // 6. Persistir estado final y propagar manifiesto compartido
    guardarProgresoApertura_(props, anio, resultado, activarInmediatamente);
    if (activarInmediatamente && typeof CBSC_EstablecerGestionActiva === "function") {
      CBSC_EstablecerGestionActiva(anio, fechaInicio);
    }

    registrarLog(props, "APERTURA_GESTION", "Aprovisionamiento",
      "Se completó fase '" + faseSolicitada + "' de Gestión " + anio + " (" + resultado.totalCarpetas + " carpetas nuevas, " + resultado.totalArchivos + " hojas nuevas).",
      "EXITO");

    resultado.mensajes.push("Aprovisionamiento de Gestión " + anio + " (fase " + faseSolicitada + ") completado exitosamente.");
    return resultado;
  });
}

/**
 * Consulta el estado y mapa de IDs de una gestión específica registrada en ScriptProperties o manifiesto Drive.
 * @param {number|string} anio Gestión a consultar.
 * @return {Object} Datos del mapa de la gestión o null.
 */
function adminConsultarMapaGestion(anio) {
  var target = String(anio || (typeof CBSC_ObtenerGestionActiva === "function" ? CBSC_ObtenerGestionActiva() : new Date().getFullYear())).trim();
  var props = PropertiesService.getScriptProperties();
  var val = props.getProperty("MAPA_GESTION_" + target);
  if (val) {
    try { return JSON.parse(val); } catch (e) {}
  }
  if (typeof CBSC_ObtenerManifiestoCompartido_ === "function") {
    var manif = CBSC_ObtenerManifiestoCompartido_(false);
    if (manif && manif.gestiones && manif.gestiones[target]) {
      return manif.gestiones[target];
    }
  }
  return null;
}
