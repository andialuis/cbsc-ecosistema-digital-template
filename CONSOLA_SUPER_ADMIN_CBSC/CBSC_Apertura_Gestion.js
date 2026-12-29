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

/**
 * Inicia la creación y aprovisionamiento automático de una nueva gestión lectiva.
 * Puede ejecutarse en modo Simulación (Dry Run) o Ejecución Real.
 * @param {Object} params { anioDestino: number|string, idCarpetaPadre?: string, esSimulacion?: boolean }
 * @return {Object} Resultado estructurado con IDs, enlaces y resumen de aprovisionamiento.
 */
function adminIniciarAperturaNuevaGestion(params) {
  return CBSC_Lock.ejecutarConBloqueo(30000, function() {
    var emailOperador = "";
    try { emailOperador = Session.getActiveUser().getEmail(); } catch(e) {}
    emailOperador = String(emailOperador || "").trim().toLowerCase();

    // Verificación estricta de Superadministrador
    if (!esSuperadminEmail(emailOperador)) {
      throw new Error("Acceso denegado: La apertura de gestión está reservada exclusivamente a Superadministradores.");
    }

    var anio = parseInt((params && params.anioDestino) || (new Date().getFullYear() + 1), 10);
    var esSimulacion = Boolean(params && params.esSimulacion);
    var idCarpetaPadre = (params && params.idCarpetaPadre) || "";

    Logger.log("[Apertura Gestión] Iniciando proceso para Gestión " + anio + " (Simulación: " + esSimulacion + ")");

    var resultado = {
      exito: true,
      anio: anio,
      esSimulacion: esSimulacion,
      operador: emailOperador,
      fechaHora: Utilities.formatDate(new Date(), "GMT-4", "dd/MM/yyyy HH:mm:ss"),
      carpetasCreadas: {},
      librosCentralizadores: {},
      hojasCursos: {},
      padronCentral: null,
      totalArchivos: 0,
      totalCarpetas: 0,
      mensajes: []
    };

    if (esSimulacion) {
      resultado.mensajes.push("Simulación ejecutada con éxito. Se crearían 7 carpetas en Drive, 4 Centralizadores, 1 Padrón y " + 
        (CBSC_ESQUEMA_CURSOS_DEFAULT.INICIAL.length + CBSC_ESQUEMA_CURSOS_DEFAULT.PRIMARIA_TM.length + CBSC_ESQUEMA_CURSOS_DEFAULT.PRIMARIA_TT.length + CBSC_ESQUEMA_CURSOS_DEFAULT.SECUNDARIA_TM.length + CBSC_ESQUEMA_CURSOS_DEFAULT.SECUNDARIA_TT.length) + 
        " hojas de curso.");
      return resultado;
    }

    // 1. Resolver Carpeta Raíz
    var carpetaRaiz;
    if (idCarpetaPadre) {
      try { carpetaRaiz = DriveApp.getFolderById(idCarpetaPadre); } catch(e) {}
    }
    if (!carpetaRaiz) {
      carpetaRaiz = DriveApp.createFolder("CBSC — Ecosistema Digital Gestión " + anio);
    }
    resultado.carpetasCreadas["RAIZ"] = { id: carpetaRaiz.getId(), url: carpetaRaiz.getUrl(), nombre: carpetaRaiz.getName() };
    resultado.totalCarpetas++;

    // 2. Crear Estructura de Subcarpetas
    var nombresSubcarpetas = [
      "01_Nivel_Inicial_" + anio,
      "02_Primaria_TM_" + anio,
      "03_Primaria_TT_" + anio,
      "04_Secundaria_TM_" + anio,
      "05_Secundaria_TT_" + anio,
      "06_Centralizadores_Directivos_" + anio,
      "07_Padron_Matricula_" + anio
    ];
    var subcarpetasMap = {};
    nombresSubcarpetas.forEach(function(nom) {
      var f = carpetaRaiz.createFolder(nom);
      subcarpetasMap[nom] = f;
      resultado.carpetasCreadas[nom] = { id: f.getId(), url: f.getUrl() };
      resultado.totalCarpetas++;
    });

    // 3. Crear los 4 Libros Centralizadores Oficiales
    var centralizadoresInfo = [
      { key: "CENTRALIZADOR_PRIMARIA_TM", nombre: "CENTRALIZADOR DIRECCION PRIMARIA TM " + anio, sub: "06_Centralizadores_Directivos_" + anio, hoja: "CONSOLIDADO PRIMARIA" },
      { key: "CENTRALIZADOR_PRIMARIA_TT", nombre: "CENTRALIZADOR DIRECCION PRIMARIA E INICIAL TT " + anio, sub: "06_Centralizadores_Directivos_" + anio, hoja: "CONSOLIDADO PRIMARIA TT" },
      { key: "CENTRALIZADOR_SECUNDARIA_TM", nombre: "CENTRALIZADOR DIRECCION SECUNDARIA TM " + anio, sub: "06_Centralizadores_Directivos_" + anio, hoja: "CONSOLIDADO SECUNDARIA" },
      { key: "CENTRALIZADOR_SECUNDARIA_TT", nombre: "CENTRALIZADOR DIRECCION SECUNDARIA TT " + anio, sub: "06_Centralizadores_Directivos_" + anio, hoja: "CONSOLIDADO SECUNDARIA TT" }
    ];

    centralizadoresInfo.forEach(function(cent) {
      var ss = SpreadsheetApp.create(cent.nombre);
      var folderDestino = subcarpetasMap[cent.sub];
      DriveApp.getFileById(ss.getId()).moveTo(folderDestino);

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

      resultado.librosCentralizadores[cent.key] = {
        id: ss.getId(),
        nombre: cent.nombre,
        url: ss.getUrl()
      };
      resultado.totalArchivos++;
    });

    // 4. Crear Padrón Central de Estudiantes y Familias
    var ssPadron = SpreadsheetApp.create("PADRON OFICIAL DE MATRICULA CBSC " + anio);
    DriveApp.getFileById(ssPadron.getId()).moveTo(subcarpetasMap["07_Padron_Matricula_" + anio]);
    var shPadron = ssPadron.getSheets()[0];
    shPadron.setName("PADRON_CENTRAL");
    var cabecerasPadron = [
      "ID_ESTUDIANTE", "APELLIDOS", "NOMBRES", "NOMBRE_COMPLETO", "NIVEL", "CURSO", "PARALELO", "TURNO", 
      "ESTADO_MATRICULA", "EMAIL_INSTITUCIONAL", "CODIGO_FAMILIA", "TUTOR_NOMBRE", "TUTOR_TELEFONO", "TUTOR_EMAIL"
    ];
    shPadron.getRange(1, 1, 1, cabecerasPadron.length).setValues([cabecerasPadron])
      .setBackground("#0A2540").setFontColor("white").setFontWeight("bold");
    shPadron.setFrozenRows(1);
    resultado.padronCentral = { id: ssPadron.getId(), url: ssPadron.getUrl() };
    resultado.totalArchivos++;

    // 5. Crear Hojas de Curso Limpias por Nivel
    var grupos = [
      { lista: CBSC_ESQUEMA_CURSOS_DEFAULT.INICIAL, sub: "01_Nivel_Inicial_" + anio, cat: "INICIAL" },
      { lista: CBSC_ESQUEMA_CURSOS_DEFAULT.PRIMARIA_TM, sub: "02_Primaria_TM_" + anio, cat: "PRIMARIA_TM" },
      { lista: CBSC_ESQUEMA_CURSOS_DEFAULT.PRIMARIA_TT, sub: "03_Primaria_TT_" + anio, cat: "PRIMARIA_TT" },
      { lista: CBSC_ESQUEMA_CURSOS_DEFAULT.SECUNDARIA_TM, sub: "04_Secundaria_TM_" + anio, cat: "SECUNDARIA_TM" },
      { lista: CBSC_ESQUEMA_CURSOS_DEFAULT.SECUNDARIA_TT, sub: "05_Secundaria_TT_" + anio, cat: "SECUNDARIA_TT" }
    ];

    resultado.hojasCursos = {};
    grupos.forEach(function(grp) {
      resultado.hojasCursos[grp.cat] = [];
      var fld = subcarpetasMap[grp.sub];
      grp.lista.forEach(function(cur) {
        var nomArchivo = "ASISTENCIA " + cur.nombre.toUpperCase() + " " + anio;
        var ssCur = SpreadsheetApp.create(nomArchivo);
        DriveApp.getFileById(ssCur.getId()).moveTo(fld);

        var shLista = ssCur.getSheets()[0];
        shLista.setName("Lista");
        shLista.getRange("A1:H1").setValues([["N°", "CÓDIGO", "CI", "APELLIDO PATERNO", "APELLIDO MATERNO", "NOMBRES", "TUTOR", "ESTADO"]])
          .setBackground("#1a237e").setFontColor("white").setFontWeight("bold");
        shLista.setFrozenRows(1);

        resultado.hojasCursos[grp.cat].push({
          nombre: cur.nombre,
          id: ssCur.getId(),
          url: ssCur.getUrl()
        });
        resultado.totalArchivos++;
      });
    });

    // 6. Persistir el Mapa de IDs en PropertiesService y Auditoría
    var props = PropertiesService.getScriptProperties();
    var claveMapa = "MAPA_GESTION_" + anio;
    props.setProperty(claveMapa, JSON.stringify(resultado));
    props.setProperty("ULTIMA_GESTION_CREADA", String(anio));

    registrarLog(props, "APERTURA_GESTION", "Aprovisionamiento", 
      "Se completó la apertura de la Gestión " + anio + " con " + resultado.totalCarpetas + " carpetas y " + resultado.totalArchivos + " hojas de cálculo.", 
      "EXITO");

    resultado.mensajes.push("Aprovisionamiento de Gestión " + anio + " completado exitosamente.");
    return resultado;
  });
}

/**
 * Consulta el estado y mapa de IDs de una gestión específica registrada en el sistema.
 * @param {number|string} anio Gestión a consultar.
 * @return {Object} Datos del mapa de la gestión o null.
 */
function adminConsultarMapaGestion(anio) {
  var props = PropertiesService.getScriptProperties();
  var claveMapa = "MAPA_GESTION_" + (anio || new Date().getFullYear());
  var val = props.getProperty(claveMapa);
  if (val) {
    try { return JSON.parse(val); } catch(e) {}
  }
  return null;
}
