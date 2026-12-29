/**
 * ============================================================================
 * CBSC DATA GATEWAY & INTEROPERABILITY HUB — 2026
 * Colegio Británico Santa Cruz
 * ============================================================================
 * Proporciona la capa de abstracción de datos (Data Access Layer), exportación
 * canónica (JSON/CSV) y endpoints REST para conectar el ecosistema con:
 * - Google BigQuery (Data Warehouse gratuito para consultas SQL masivas)
 * - Google Looker Studio (Cuadros de mando directivos)
 * - Moodle LMS / Google Classroom (Aulas virtuales y DUA)
 * - Sistemas contables / ERP escolar externos (Webhooks)
 */

var CBSC_DATA_GATEWAY_CONFIG = {
  VERSION: '1.0.0',
  DEFAULT_API_KEY_PROPERTY: 'CBSC_API_GATEWAY_KEY',
  API_KEY_DEFAULT_FALLBACK: 'cbsc_secret_gateway_2026_live',
  DEFAULT_PAGE_SIZE: 1000
};

/**
 * Obtiene la API Key autorizada desde ScriptProperties.
 */
function cbscObtenerApiKeyAutorizada_() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty(CBSC_DATA_GATEWAY_CONFIG.DEFAULT_API_KEY_PROPERTY);
  if (!key) {
    key = CBSC_DATA_GATEWAY_CONFIG.API_KEY_DEFAULT_FALLBACK;
    props.setProperty(CBSC_DATA_GATEWAY_CONFIG.DEFAULT_API_KEY_PROPERTY, key);
  }
  return key;
}

/**
 * Valida si la petición HTTP porta una clave de API válida o sesión directiva activa.
 */
function cbscValidarAutenticacionGateway_(e) {
  var apiKeyAutorizada = cbscObtenerApiKeyAutorizada_();
  var paramKey = (e && e.parameter && (e.parameter.key || e.parameter.api_key || e.parameter.token)) || '';
  
  // 1. Validar por parámetro o header
  if (paramKey && paramKey === apiKeyAutorizada) {
    return { ok: true, origen: 'API_KEY' };
  }

  // 2. Validar por sesión activa en Workspace
  try {
    var emailActivo = Session.getActiveUser().getEmail();
    if (emailActivo && typeof esDirectivoCBSC_ === 'function' && esDirectivoCBSC_(emailActivo)) {
      return { ok: true, origen: 'SESSION_DIRECTIVA', email: emailActivo };
    }
  } catch(eSession) {
    console.warn("[CBSC Data Gateway] Aviso al verificar sesión activa: " + eSession.message);
  }

  return { ok: false, error: 'Acceso no autorizado al Gateway de Datos CBSC. Proporcione un parámetro ?key= válido.' };
}

/**
 * Diccionario de Datos Canónico (Common Data Model) en formato JSON Schema.
 * Describe los tipos y entidades para que cualquier sistema externo mapee los datos.
 */
function cbscObtenerEsquemaDatosCanonico() {
  return {
    titulo: "CBSC Common Data Model (CDM) 2026",
    version: CBSC_DATA_GATEWAY_CONFIG.VERSION,
    colegio: "Colegio Británico Santa Cruz (Santa Cruz de la Sierra, Bolivia)",
    timezone: "America/La_Paz",
    entidades: {
      ESTUDIANTE_PADRON: {
        descripcion: "Registro maestro de estudiantes matriculados en el ciclo lectivo.",
        campos: [
          { nombre: "id_estudiante", tipo: "string", clavePrimaria: true, descripcion: "Código único de estudiante o RUDE" },
          { nombre: "apellidos", tipo: "string", descripcion: "Apellidos del estudiante" },
          { nombre: "nombres", tipo: "string", descripcion: "Nombres del estudiante" },
          { nombre: "turno", tipo: "enum", valores: ["MAÑANA", "TARDE"], descripcion: "Turno escolar" },
          { nombre: "nivel", tipo: "enum", valores: ["INICIAL", "PRIMARIA", "SECUNDARIA"], descripcion: "Nivel académico" },
          { nombre: "curso", tipo: "string", descripcion: "Grado y paralelo canónico (ej. 3ro A)" },
          { nombre: "tutor", tipo: "string", descripcion: "Nombre del docente tutor" },
          { nombre: "estado_matricula", tipo: "string", descripcion: "ACTIVO / RETIRADO / TRASLADO" }
        ]
      },
      EVENTO_ASISTENCIA: {
        descripcion: "Transacción inmutable de asistencia diaria registrada en el Master Ledger.",
        campos: [
          { nombre: "id_evento", tipo: "string", clavePrimaria: true, descripcion: "ID único universal del evento (ej. EVT-... / HIST-...)" },
          { nombre: "fecha", tipo: "date", formato: "YYYY-MM-DD", descripcion: "Fecha lectiva del evento" },
          { nombre: "ciclo", tipo: "string", descripcion: "Turno o ciclo (TM / TT)" },
          { nombre: "curso", tipo: "string", descripcion: "Curso correspondiente" },
          { nombre: "id_estudiante", tipo: "string", claveForanea: "ESTUDIANTE_PADRON.id_estudiante" },
          { nombre: "nombre_estudiante", tipo: "string", descripcion: "Nombre completo registrado" },
          { nombre: "estado", tipo: "enum", valores: ["P", "F", "R", "L", "FJ", "E"], descripcion: "P=Presente, F=Falta, R=Retraso, L=Licencia, FJ=Falta Justificada, E=Excusado" },
          { nombre: "docente_email", tipo: "string", formato: "email", descripcion: "Correo institucional del docente registrador" },
          { nombre: "timestamp_registro", tipo: "datetime", formato: "YYYY-MM-DD HH:mm:ss", descripcion: "Marca de tiempo oficial SCZ" },
          { nombre: "origen", tipo: "string", descripcion: "APP_MOVIL_DOCENTE / DASHBOARD / MIGRACION_HISTORICA" },
          { nombre: "observaciones", tipo: "string", descripcion: "Detalle adicional o justificativo" }
        ]
      },
      ACUMULADO_ASISTENCIA: {
        descripcion: "Resumen estadístico consolidado por estudiante.",
        campos: [
          { nombre: "id_estudiante", tipo: "string" },
          { nombre: "nombre_estudiante", tipo: "string" },
          { nombre: "curso", tipo: "string" },
          { nombre: "total_faltas", tipo: "integer" },
          { nombre: "total_retrasos", tipo: "integer" },
          { nombre: "total_licencias", tipo: "integer" },
          { nombre: "porcentaje_asistencia", tipo: "float", unidad: "%" }
        ]
      }
    }
  };
}

/**
 * Exporta datos canónicos para consumo de BigQuery, Looker Studio, Moodle o ERP.
 * 
 * @param {string} entidad 'padron' | 'asistencias' | 'acumulados' | 'schema'
 * @param {string} formato 'json' | 'csv'
 * @param {Object} filtros { desde, hasta, curso, nivel, limite }
 * @return {Object|string} Salida formateada
 */
function cbscExportarDatosGateway(entidad, formato, filtros) {
  entidad = (entidad || 'schema').toLowerCase();
  formato = (formato || 'json').toLowerCase();
  filtros = filtros || {};

  if (entidad === 'schema' || entidad === 'diccionario') {
    return cbscObtenerEsquemaDatosCanonico();
  }

  // 1. Entidad: Padrón Central
  if (entidad === 'padron' || entidad === 'estudiantes') {
    return _exportarPadronGateway_(formato, filtros);
  }

  // 2. Entidad: Transacciones de Asistencia (Master Ledger 2026)
  if (entidad === 'asistencias' || entidad === 'eventos') {
    return _exportarAsistenciasGateway_(formato, filtros);
  }

  // 3. Entidad: Acumulados
  if (entidad === 'acumulados' || entidad === 'resumen') {
    return _exportarAcumuladosGateway_(formato, filtros);
  }

  throw new Error("Entidad '" + entidad + "' no soportada. Entidades disponibles: padron, asistencias, acumulados, schema.");
}

/**
 * Extrae y normaliza el Padrón Central de Estudiantes.
 */
function _exportarPadronGateway_(formato, filtros) {
  var idPadron = (typeof CBSC_IDS_MAESTROS !== 'undefined' && CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON) || "TU_GOOGLE_ID_AQUI";
  var ss = SpreadsheetApp.openById(idPadron);
  var sh = ss.getSheetByName('Hoja1') || ss.getSheets()[0];
  var datos = sh.getDataRange().getValues();
  if (datos.length < 2) return formato === 'csv' ? '' : [];

  var colsP = (typeof CBSC_DetectarColumnasPadronHoja1_ === 'function')
    ? CBSC_DetectarColumnasPadronHoja1_(datos[0])
    : null;

  var estudiantes = [];
  for (var i = 1; i < datos.length; i++) {
    var r = datos[i];
    var parsed = (colsP && typeof CBSC_ExtraerFilaPadronHoja1_ === 'function')
      ? CBSC_ExtraerFilaPadronHoja1_(r, colsP)
      : {
          codigo: String(r[1] || ('EST-' + i)).trim(),
          nombreCompleto: (String(r[2] || '') + ' ' + String(r[3] || '') + ' ' + String(r[4] || '')).replace(/\s+/g, ' ').trim(),
          curso: String(r[0] || '').trim(),
          turno: /\bTT\b|TARDE/i.test(String(r[0] || '')) ? 'TARDE' : 'MAÑANA'
        };
    if (!parsed.nombreCompleto && !parsed.codigo) continue;
    var curso = parsed.curso;
    if (filtros.curso && curso.toUpperCase().indexOf(filtros.curso.toUpperCase()) === -1) continue;

    estudiantes.push({
      id_estudiante: parsed.codigo || ('EST-' + i),
      nombre_completo: parsed.nombreCompleto,
      curso: curso,
      turno: parsed.turno || 'MAÑANA',
      ciclo_lectivo: "2026",
      institucion: "Colegio Británico Santa Cruz"
    });

    if (filtros.limite && estudiantes.length >= parseInt(filtros.limite)) break;
  }

  if (formato === 'csv') {
    return _convertirArrayA_CSV_(estudiantes, ['id_estudiante', 'nombre_completo', 'curso', 'turno', 'ciclo_lectivo', 'institucion']);
  }

  return {
    entidad: 'padron',
    total_registros: estudiantes.length,
    fecha_extraccion: typeof obtenerTimestampSCZ_ === 'function' ? obtenerTimestampSCZ_() : new Date().toISOString(),
    datos: estudiantes
  };
}

/**
 * Extrae transacciones del Master Ledger 2026 con filtros de fecha y curso.
 */
function _exportarAsistenciasGateway_(formato, filtros) {
  var idMaster = (typeof CBSC_IDS_MAESTROS !== 'undefined' && CBSC_IDS_MAESTROS.MASTER_ASISTENCIAS) || "TU_GOOGLE_ID_AQUI";
  var ss = SpreadsheetApp.openById(idMaster);
  var shLog = ss.getSheetByName('LOG_TRANSACCIONAL');
  if (!shLog) throw new Error("No se encontró la hoja LOG_TRANSACCIONAL en el Master Ledger.");

  var data = shLog.getDataRange().getValues();
  if (data.length < 2) return formato === 'csv' ? '' : [];

  var eventos = [];
  var desde = filtros.desde || '';
  var hasta = filtros.hasta || '';
  var cursoFiltro = (filtros.curso || '').toUpperCase();

  // Empezar desde la última fila hacia arriba si se pide límite, o cronológico
  var limite = parseInt(filtros.limite) || 5000;

  for (var i = 1; i < data.length; i++) {
    var r = data[i];
    if (!r[0]) continue;
    var fechaStr = String(r[1] || '').substring(0, 10);
    var curso = String(r[3] || '');

    if (desde && fechaStr < desde) continue;
    if (hasta && fechaStr > hasta) continue;
    if (cursoFiltro && curso.toUpperCase().indexOf(cursoFiltro) === -1) continue;

    eventos.push({
      id_evento: String(r[0]),
      fecha: fechaStr,
      ciclo: String(r[2] || ''),
      curso: curso,
      id_estudiante: String(r[4] || ''),
      nombre_estudiante: String(r[5] || ''),
      estado: String(r[6] || ''),
      docente_email: String(r[7] || ''),
      timestamp_registro: String(r[8] || ''),
      origen: String(r[9] || ''),
      observaciones: String(r[10] || '')
    });

    if (eventos.length >= limite) break;
  }

  if (formato === 'csv') {
    return _convertirArrayA_CSV_(eventos, [
      'id_evento', 'fecha', 'ciclo', 'curso', 'id_estudiante', 'nombre_estudiante', 'estado', 'docente_email', 'timestamp_registro', 'origen'
    ]);
  }

  return {
    entidad: 'asistencias',
    total_registros: eventos.length,
    filtros_aplicados: { desde: desde, hasta: hasta, curso: cursoFiltro, limite: limite },
    fecha_extraccion: typeof obtenerTimestampSCZ_ === 'function' ? obtenerTimestampSCZ_() : new Date().toISOString(),
    datos: eventos
  };
}

/**
 * Extrae la vista consolidada de acumulados del Master Ledger.
 * Esquema VISTA_ACUMULADOS: [0]COD_ESTUDIANTE, [1]NOMBRE_COMPLETO, [2]CURSO, [3]CICLO,
 * [4]TOTAL_FALTAS, [5]TOTAL_RETRASOS, [6]TOTAL_LICENCIAS, [7]ULTIMA_NOVEDAD,
 * [8]NIVEL_ALERTA, [9]ESTADO_SEGUIMIENTO, [10]ULTIMA_ACTUALIZACION
 */
function _exportarAcumuladosGateway_(formato, filtros) {
  var idMaster = (typeof CBSC_IDS_MAESTROS !== 'undefined' && CBSC_IDS_MAESTROS.MASTER_ASISTENCIAS) || "TU_GOOGLE_ID_AQUI";
  var ss = SpreadsheetApp.openById(idMaster);
  var shAcum = ss.getSheetByName('VISTA_ACUMULADOS');
  if (!shAcum) throw new Error("No se encontró la hoja VISTA_ACUMULADOS en el Master Ledger.");

  var data = shAcum.getDataRange().getValues();
  if (data.length < 2) return formato === 'csv' ? '' : [];

  var acumulados = [];
  var cursoFiltro = (filtros.curso || '').toUpperCase();

  for (var i = 1; i < data.length; i++) {
    var r = data[i];
    var idEst = String(r[0] || '').trim();
    var nomEst = String(r[1] || '').trim();
    var curso = String(r[2] || '').trim();
    if (!idEst && !nomEst) continue;
    if (cursoFiltro && curso.toUpperCase().indexOf(cursoFiltro) === -1) continue;

    var f = Number(r[4] || 0);
    var ret = Number(r[5] || 0);
    var lic = Number(r[6] || 0);

    acumulados.push({
      curso: curso,
      ciclo: String(r[3] || ''),
      id_estudiante: idEst,
      nombre_estudiante: nomEst,
      faltas: f,
      retrasos: ret,
      licencias: lic,
      total_incidencias: f + ret + lic,
      nivel_alerta: String(r[8] || 'NORMAL'),
      ultima_actualizacion: String(r[10] || r[7] || '')
    });
  }

  if (formato === 'csv') {
    return _convertirArrayA_CSV_(acumulados, [
      'curso', 'ciclo', 'id_estudiante', 'nombre_estudiante', 'faltas', 'retrasos', 'licencias', 'total_incidencias', 'nivel_alerta', 'ultima_actualizacion'
    ]);
  }

  return {
    entidad: 'acumulados',
    total_registros: acumulados.length,
    fecha_extraccion: typeof obtenerTimestampSCZ_ === 'function' ? obtenerTimestampSCZ_() : new Date().toISOString(),
    datos: acumulados
  };
}

/**
 * Convierte un arreglo de objetos planos a cadena CSV con delimitador estándar.
 */
function _convertirArrayA_CSV_(items, campos) {
  if (!items || items.length === 0) return '';
  var filas = [];
  filas.push(campos.join(','));

  for (var i = 0; i < items.length; i++) {
    var obj = items[i];
    var filaValores = campos.map(function(k) {
      var val = String(obj[k] || '').replace(/"/g, '""');
      if (val.indexOf(',') !== -1 || val.indexOf('\n') !== -1 || val.indexOf('"') !== -1) {
        val = '"' + val + '"';
      }
      return val;
    });
    filas.push(filaValores.join(','));
  }

  return filas.join('\r\n');
}

/**
 * Ingesta de actualizaciones externas vía Webhook seguro.
 * Permite que sistemas de cobro, contabilidad o ERP actualicen estados de matrícula.
 */
function cbscProcesarWebhookIngestaGateway(payload) {
  if (!payload || !payload.accion) {
    return { ok: false, error: 'Payload de webhook inválido. Se requiere campo "accion".' };
  }

  var idPadron = (typeof CBSC_IDS_MAESTROS !== 'undefined' && CBSC_IDS_MAESTROS.LISTA_NUBE_PADRON) || "TU_GOOGLE_ID_AQUI";
  var ss = SpreadsheetApp.openById(idPadron);

  if (payload.accion === 'ACTUALIZAR_ESTADO_ESTUDIANTE') {
    // Buscar estudiante por id_estudiante usando detección dinámica de columnas
    var sh = ss.getSheetByName('Hoja1') || ss.getSheets()[0];
    var data = sh.getDataRange().getValues();
    var colsP = (typeof CBSC_DetectarColumnasPadronHoja1_ === 'function' && data.length > 0)
      ? CBSC_DetectarColumnasPadronHoja1_(data[0])
      : { idxCod: 1, idxEst: 10 };
    var idxCod = colsP.idxCod !== -1 ? colsP.idxCod : 1;
    var colEstado1Based = (colsP.idxEst !== -1 ? colsP.idxEst : 10) + 1;
    var idTarget = String(payload.id_estudiante || '').trim().toLowerCase();
    var nuevoEstado = String(payload.nuevo_estado || 'ACTIVO').trim();
    var encontrado = false;

    for (var r = 1; r < data.length; r++) {
      var cod = String(data[r][idxCod] || data[r][0] || '').trim().toLowerCase();
      if (cod === idTarget) {
        sh.getRange(r + 1, colEstado1Based).setValue(nuevoEstado);
        encontrado = true;
        break;
      }
    }

    return {
      ok: true,
      mensaje: encontrado ? 'Estado actualizado correctamente en el Padrón Central.' : 'Estudiante no encontrado en el Padrón.',
      id_estudiante: payload.id_estudiante,
      nuevo_estado: nuevoEstado
    };
  }

  return { ok: false, error: 'Acción de webhook no reconocida: ' + payload.accion };
}
