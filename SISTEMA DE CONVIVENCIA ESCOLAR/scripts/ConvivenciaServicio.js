/**
 * ============================================================================
 * SISTEMA INTEGRADO DE CONVIVENCIA ESCOLAR Y SOCIOMETRÍA (ARS) - CBSC 2026
 * Archivo: ConvivenciaServicio.js
 * 
 * Responsabilidades:
 *  1. Escaneo inteligente de formularios y hojas en Google Drive.
 *  2. Motor Algorítmico Determinístico (ARS - Análisis de Redes Sociales).
 *  3. Clasificación psicométrica y matriz de riesgo clínico (Roja, Naranja, Amarilla, Bajo).
 *  4. Generador de Prompts Clínicos para Gemini API (NotebookLM/Gem Style).
 *  5. Integración con Gemini 2.5 Flash / Pro (Google AI Studio).
 *  6. Exportación formal a Google Docs institucional y PDF.
 *  7. Consolidación de Base de Datos para el Sistema de Trazabilidad Holística.
 * ============================================================================
 */

var CONFIG_CONVIVENCIA = {
  ID_CARPETA_DRIVE: 'TU_GOOGLE_ID_AQUI',
  ID_HOJA_TRAZABILIDAD_DEFAULT: 'TU_GOOGLE_ID_AQUI',
  MODELO_GEMINI_DEFAULT: 'gemini-3.5-flash-lite',
  MODELOS_FALLBACK: ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.5-flash', 'gemini-3.1-flash-lite'],
  NOMBRE_PESTANA_BD: 'BD_CONVIVENCIA_HOLISTICA',
  COLORES: {
    ROJO: '#DC3545',
    NARANJA: '#FD7E14',
    AMARILLO: '#FFC107',
    VERDE: '#28A745',
    NAVY: '#0A2540',
    DORADO: '#D4AF37'
  }
};

/**
 * Obtiene la API Key de Gemini desde ScriptProperties.
 */
function getGeminiApiKey() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('GEMINI_API_KEY');
  if (!key || key.trim() === '') {
    key = '';
    try { props.setProperty('GEMINI_API_KEY', key); } catch(e) {}
  }
  return key;
}

/**
 * Guarda la API Key y configuración en ScriptProperties.
 */
function guardarConfiguracionPropiedades(config) {
  var props = PropertiesService.getScriptProperties();
  if (config.apiKey !== undefined) props.setProperty('GEMINI_API_KEY', config.apiKey.trim());
  if (config.idCarpetaDrive) props.setProperty('ID_CARPETA_CONVIVENCIA', config.idCarpetaDrive.trim());
  if (config.idHojaTrazabilidad) props.setProperty('ID_HOJA_TRAZABILIDAD', config.idHojaTrazabilidad.trim());
  return { success: true, message: 'Configuración guardada correctamente.' };
}

/**
 * Obtiene la configuración actual.
 */
function obtenerConfiguracionActual() {
  var props = PropertiesService.getScriptProperties();
  return {
    apiKeyConfigurada: !!props.getProperty('GEMINI_API_KEY'),
    idCarpetaDrive: props.getProperty('ID_CARPETA_CONVIVENCIA') || CONFIG_CONVIVENCIA.ID_CARPETA_DRIVE,
    idHojaTrazabilidad: props.getProperty('ID_HOJA_TRAZABILIDAD') || CONFIG_CONVIVENCIA.ID_HOJA_TRAZABILIDAD_DEFAULT,
    modeloGemini: CONFIG_CONVIVENCIA.MODELO_GEMINI_DEFAULT
  };
}

var CLAVE_ESTADO_HITL = 'ESTADO_CURSOS_HITL';

/**
 * Obtiene el registro de estados HITL y versiones de informes de todos los cursos.
 */
function obtenerEstadoCursosHITL() {
  var props = PropertiesService.getScriptProperties();
  var raw = props.getProperty(CLAVE_ESTADO_HITL);
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (e) {
    return {};
  }
}

/**
 * Guarda o actualiza el avance de etapas HITL para un curso específico.
 */
function guardarEstadoCursoHITL(cursoId, datos) {
  var props = PropertiesService.getScriptProperties();
  var estados = obtenerEstadoCursosHITL();
  if (!estados[cursoId]) {
    estados[cursoId] = {
      etapasCompletadas: { 1: false, 2: false, 3: false, 4: false },
      etapaActual: 1,
      versiones: [],
      ultimoDoc: null
    };
  }

  for (var k in datos) {
    if (k === 'etapasCompletadas') {
      estados[cursoId].etapasCompletadas = Object.assign({}, estados[cursoId].etapasCompletadas || {}, datos.etapasCompletadas);
    } else {
      estados[cursoId][k] = datos[k];
    }
  }

  estados[cursoId].ultimaModificacion = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");
  props.setProperty(CLAVE_ESTADO_HITL, JSON.stringify(estados));
  return { success: true, estado: estados[cursoId] };
}

// ============================================================================
// 1. ESCANEO DE CARPETA DRIVE (FORMULARIOS Y HOJAS DE RESPUESTAS)
// ============================================================================

/**
 * Escanea recursivamente la carpeta designada de Google Drive para identificar
 * formularios sociométricos y sus correspondientes hojas de cálculo de respuestas.
 */
function escanearCarpetasConvivencia() {
  var config = obtenerConfiguracionActual();
  var folderId = config.idCarpetaDrive;
  
  if (!folderId) {
    throw new Error('No se ha configurado el ID de la carpeta de Google Drive.');
  }

  var folder = DriveApp.getFolderById(folderId);
  var formulariosMap = {}; // Clave normalizada de curso -> metadata
  var hojasMap = {};
  
  function escanearNivel(carpeta, nivel) {
    if (nivel > 4) return;
    
    try {
      var files = carpeta.getFiles();
      while (files.hasNext()) {
        var file = files.next();
        var mime = file.getMimeType();
        var name = file.getName();
        var id = file.getId();
        var url = file.getUrl();
        var lastUpdated = file.getLastUpdated();

        var esForm = (mime === MimeType.GOOGLE_FORMS || name.toLowerCase().indexOf('formulario') !== -1);
        var esSheet = (mime === MimeType.GOOGLE_SHEETS || 
                       mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' || 
                       name.toLowerCase().indexOf('respuestas') !== -1);

        if (esForm) {
          var cursoId = extraerIdentificadorCurso(name);
          var urlStr = String(url);
          var urlResp = 'https://docs.google.com/forms/d/' + String(id) + '/viewform';
          formulariosMap[cursoId] = {
            id: String(id),
            nombre: String(name),
            url: urlStr,
            urlResponder: urlResp,
            cursoIdentificado: String(cursoId),
            actualizado: lastUpdated ? lastUpdated.toISOString() : ''
          };
        }
        
        if (esSheet) {
          var cursoIdSheet = extraerIdentificadorCurso(name);
          hojasMap[cursoIdSheet] = {
            id: String(id),
            nombre: String(name),
            url: String(url),
            mime: String(mime),
            cursoIdentificado: String(cursoIdSheet),
            actualizado: lastUpdated ? lastUpdated.toISOString() : ''
          };
        }
      }

      var subcarpetas = carpeta.getFolders();
      while (subcarpetas.hasNext()) {
        escanearNivel(subcarpetas.next(), nivel + 1);
      }
    } catch (e) {
      // Continuar si alguna carpeta no tiene permisos
    }
  }

  escanearNivel(folder, 1);

  // Cruzar formularios y hojas con el estado HITL persistido y el mapa de tutores de curso
  var listaCursos = [];
  var todosLosCursos = Object.keys(Object.assign({}, formulariosMap, hojasMap));
  var estadosHITL = obtenerEstadoCursosHITL();
  var mapaTutores = obtenerMapaTutoresCursos_();

  for (var i = 0; i < todosLosCursos.length; i++) {
    var c = todosLosCursos[i];
    var formInfo = formulariosMap[c] || null;
    var sheetInfo = hojasMap[c] || null;

    var numRespuestas = 0;
    var estado = 'SIN_APLICAR';
    var urlResponderCurso = formInfo ? (formInfo.urlResponder || ('https://docs.google.com/forms/d/' + formInfo.id + '/viewform')) : '';
    
    if (sheetInfo) {
      try {
        if (sheetInfo.mime === MimeType.GOOGLE_SHEETS) {
          var ss = SpreadsheetApp.openById(sheetInfo.id);
          var sh = ss.getSheets()[0];
          numRespuestas = Math.max(0, sh.getLastRow() - 1);
          estado = numRespuestas > 0 ? 'CON_RESPUESTAS' : 'HOJA_VACIA';
          try {
            var linkedFormUrl = ss.getFormUrl();
            if (linkedFormUrl) {
              urlResponderCurso = String(linkedFormUrl);
              if (formInfo) formInfo.urlResponder = urlResponderCurso;
            }
          } catch (eFormUrl) {}
        } else {
          estado = 'ARCHIVO_EXCEL';
          numRespuestas = 'Descargado (XLSX)';
        }
      } catch (e) {
        estado = 'ERROR_LECTURA';
      }
    }

    var hitlCurso = estadosHITL[c] || {
      etapasCompletadas: { 1: numRespuestas > 0, 2: false, 3: false, 4: false },
      etapaActual: (numRespuestas > 0 ? 2 : 1),
      versiones: [],
      ultimoDoc: null
    };

    var tutorAsignado = mapaTutores[c] || (hitlCurso && hitlCurso.tutorCurso) || '';

    listaCursos.push({
      curso: c,
      nombreLegible: formatearNombreCursoLegible(c, formInfo || sheetInfo),
      tutorCurso: tutorAsignado,
      formulario: formInfo,
      urlResponder: urlResponderCurso,
      hojaRespuestas: sheetInfo,
      numRespuestas: numRespuestas,
      estado: estado,
      hitl: hitlCurso
    });
  }

  // Ordenar alfabéticamente por curso
  listaCursos.sort(function(a, b) {
    return a.nombreLegible.localeCompare(b.nombreLegible);
  });

  return {
    totalEncontrados: listaCursos.length,
    carpetaUrl: folder.getUrl(),
    cursos: listaCursos,
    estadosHITL: estadosHITL
  };
}

/**
 * Convierte descripciones libres de curso tutor (ej. 'Cuarto "B" de Secundaria', '1ro C de Secundaria Turno Mañana')
 * en códigos canónicos de curso sociométrico (ej. 'SEC_4B_TM').
 */
function normalizarCodigosCursoTutor_(textoCurso) {
  if (!textoCurso) return [];
  if (typeof CBSC_ExtraerCodigosCursosDesdeTexto_ === 'function') {
    return CBSC_ExtraerCodigosCursosDesdeTexto_(textoCurso);
  }
  var raw = String(textoCurso).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();
  if (raw.indexOf('PRIM') !== -1 || raw.indexOf('KINDER') !== -1 || raw.indexOf('INICIAL') !== -1) {
    return [];
  }

  var grado = '';
  if (/\b(1RO|1ER|PRIMERO|1)\b/.test(raw)) grado = '1';
  else if (/\b(2DO|SEGUNDO|2)\b/.test(raw)) grado = '2';
  else if (/\b(3RO|3ER|TERCERO|3)\b/.test(raw)) grado = '3';
  else if (/\b(4TO|CUARTO|4)\b/.test(raw)) grado = '4';
  else if (/\b(5TO|QUINTO|5)\b/.test(raw)) grado = '5';
  else if (/\b(6TO|SEXTO|6)\b/.test(raw)) grado = '6';

  if (!grado) return [];

  var mPar = raw.match(/["'«»\s-]([A-D])(?:["'«»\s-]|$)/) || raw.match(/\b([A-D])\b/);
  var paralelo = mPar ? mPar[1] : '';

  var tieneTM = (raw.indexOf('TM') !== -1 || raw.indexOf('MANANA') !== -1);
  var tieneTT = (raw.indexOf('TT') !== -1 || raw.indexOf('TARDE') !== -1);

  var codigos = [];
  if (paralelo) {
    if (tieneTM) codigos.push('SEC_' + grado + paralelo + '_TM');
    else if (tieneTT) codigos.push('SEC_' + grado + paralelo + '_TT');
    else codigos.push('SEC_' + grado + paralelo + '_TM');
  } else if (tieneTT) {
    codigos.push('SEC_' + grado + 'A_TT');
    codigos.push('SEC_' + grado + 'B_TT');
  }
  return codigos;
}

/**
 * Obtiene el mapa consolidado de Tutores de Curso sincronizado en todo el Ecosistema CBSC 2026:
 * 1) Motor Universal CBSC_ObtenerResumenTutoresSimple_() (_TUTORES_CURSOS_2026 en Padrón Central + Hoja Perfiles Docentes + Directorio)
 * 2) Respaldo local en Propiedades del Script (TUTORES_CURSOS_PERSONALIZADOS)
 */
function obtenerMapaTutoresCursos_() {
  var mapa = {
    'SEC_1C_TM': 'Prof. Samuel Jesús Ilizarbe De La Cruz',
    'SEC_2A_TM': 'Prof. Alexander Vigabriel Lijerón',
    'SEC_4B_TM': 'Prof. Jorge Blanco Espinoza',
    'SEC_5A_TM': 'Prof. Martha Yubanera Cuellar',
    'SEC_5A_TT': 'Prof. Cristina Julia Gonzales Villarroel',
    'SEC_6C_TM': 'Prof. Miguelina Nova Tapia'
  };

  // 1. Motor Universal Sincronizado CBSC (_SHARED/CBSC_Utils.js -> _TUTORES_CURSOS_2026)
  try {
    if (typeof CBSC_ObtenerResumenTutoresSimple_ === 'function') {
      var mapaGlobal = CBSC_ObtenerResumenTutoresSimple_(false);
      if (mapaGlobal) {
        for (var kG in mapaGlobal) {
          if (Object.prototype.hasOwnProperty.call(mapaGlobal, kG)) {
            mapa[kG] = mapaGlobal[kG] || '';
          }
        }
        return mapa;
      }
    }
  } catch (eGlob) {
    Logger.log('Aviso consultando CBSC_ObtenerResumenTutoresSimple_: ' + eGlob.message);
  }

  // 2. Fallback: Sobrescribir con registros manuales guardados en ScriptProperties
  try {
    var rawCustom = PropertiesService.getScriptProperties().getProperty('TUTORES_CURSOS_PERSONALIZADOS');
    if (rawCustom) {
      var customMap = JSON.parse(rawCustom);
      for (var kC in customMap) {
        if (customMap[kC] !== undefined) {
          mapa[kC] = customMap[kC];
        }
      }
    }
  } catch (eProp) {}

  return mapa;
}

/**
 * Registra o actualiza el nombre del tutor de un curso sincronizándolo en todo el Ecosistema CBSC
 * (_TUTORES_CURSOS_2026 en el Padrón Central + ScriptProperties + Estado HITL).
 */
function guardarTutorCurso(cursoId, nombreTutor) {
  if (!cursoId) throw new Error('ID de curso no especificado.');
  var limpio = String(nombreTutor || '').trim();
  if (limpio.toUpperCase() === 'PENDIENTE DE REGISTRAR') {
    limpio = '';
  }

  // 1. Guardar en el Registro Universal Sincronizado CBSC (_TUTORES_CURSOS_2026 en Padrón Central)
  var resUniversal = null;
  try {
    if (typeof CBSC_GuardarTutorCurso_ === 'function') {
      resUniversal = CBSC_GuardarTutorCurso_(cursoId, limpio, {
        origenApp: 'CONVIVENCIA_SOCIOGRAMA'
      });
      if (resUniversal && resUniversal.tutorNombre !== undefined) {
        limpio = resUniversal.tutorNombre;
      }
    }
  } catch (eUni) {
    Logger.log('Aviso guardando en CBSC_GuardarTutorCurso_: ' + eUni.message);
  }

  // 2. Guardar respaldo local en ScriptProperties
  try {
    var props = PropertiesService.getScriptProperties();
    var customMap = {};
    var raw = props.getProperty('TUTORES_CURSOS_PERSONALIZADOS');
    if (raw) customMap = JSON.parse(raw);
    customMap[cursoId] = limpio;
    props.setProperty('TUTORES_CURSOS_PERSONALIZADOS', JSON.stringify(customMap));
  } catch (eP) {}

  // 3. También sincronizar en el estado HITL del curso
  try {
    guardarEstadoCursoHITL(cursoId, { tutorCurso: limpio });
  } catch (eH) {}

  return {
    success: true,
    cursoId: cursoId,
    tutorCurso: limpio,
    sincronizadoEcosistema: !!(resUniversal && resUniversal.exito)
  };
}

/**
 * Normaliza y extrae un identificador de curso a partir del nombre del archivo.
 */
function extraerIdentificadorCurso(nombre) {
  if (nombre === null || nombre === undefined) return 'CURSO_DESCONOCIDO';
  var norm = String(nombre).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase();
  
  var turno = 'TM';
  if (norm.indexOf('TT') !== -1 || norm.indexOf('TARDE') !== -1) turno = 'TT';
  else if (norm.indexOf('TM') !== -1 || norm.indexOf('MANANA') !== -1) turno = 'TM';

  var matchGrado = norm.match(/(1RO|2DO|3RO|4TO|5TO|6TO|1|2|3|4|5|6)\s*(?:DE\s*SECUNDARIA|SECUNDARIA|\xB0)?\s*([A-D])/);
  if (matchGrado) {
    var g = matchGrado[1].replace('RO','').replace('DO','').replace('TO','');
    var p = matchGrado[2];
    if (p === 'D') {
      p = 'A';
      turno = 'TT';
    } else if (p === 'B' || p === 'C') {
      turno = 'TM';
    }
    return 'SEC_' + g + p + '_' + turno;
  }
  
  // Limpiar caracteres y devolver clave legible
  var limpio = norm.replace(/RESPUESTAS\s*DE\s*FORMULARIO\s*\d*/g, '')
                   .replace(/RESPUESTAS/g, '')
                   .replace(/FORMULARIO\s*SOCIOMETRICO\s*[-–]?\s*/g, '')
                   .replace(/[^A-Z0-9]/g, '_')
                   .replace(/_+/g, '_')
                   .replace(/^_|_$/g, '')
                   .trim();
  return limpio || ('CURSO_' + Math.abs(nombre.split('').reduce(function(a,b){a=((a<<5)-a)+b.charCodeAt(0);return a&a},0)));
}

function formatearNombreCursoLegible(codigo, fileInfo) {
  var match = codigo.match(/SEC_(\d)([A-D])_(TM|TT)/);
  if (match) {
    var ord = { '1': '1ro', '2': '2do', '3': '3ro', '4': '4to', '5': '5to', '6': '6to' }[match[1]] || match[1];
    var turno = match[3] === 'TM' ? 'Turno Mañana' : 'Turno Tarde';
    return ord + ' ' + match[2] + ' de Secundaria (' + turno + ')';
  }
  if (fileInfo && fileInfo.nombre) {
    return fileInfo.nombre.replace(/\(respuestas\)/i, '').replace(/formulario\s*sociom[eé]trico\s*[-–]?\s*/i, '').trim();
  }
  return codigo.replace(/_/g, ' ');
}

// ============================================================================
// 2. MOTOR ALGORÍTMICO DETERMINÍSTICO (ARS Y SOCIOMETRÍA)
// ============================================================================

/**
 * Detecta dinámicamente la estructura de columnas del formulario sociométrico
 * inspeccionando los encabezados reales de la hoja de cálculo de Google.
 * Evita desfasajes causados por la activación de "recopilar correos" o preguntas adicionales.
 */
function detectarEstructuraColumnasSociometricas_(encabezados) {
  var numCols = encabezados ? encabezados.length : 0;
  var cols = {
    colEmail: -1,
    colNombre: -1,
    colSexo: -1,
    colEdad: -1,
    colAnimo: -1,
    colsTarea: [],
    colsSocial: [],
    colsAfinidad: [],
    colRechazo: -1,
    colsExpectativa: [],
    colGruposMal: -1,
    colPorQueGruposMal: -1,
    colPsicologia: -1,
    colsDocente: [],
    colsTutoria: [],
    colAutoEval: -1,
    colRecomendabilidad: -1,
    colRecDocente: -1
  };

  if (!encabezados || numCols === 0) return cols;

  for (var c = 0; c < numCols; c++) {
    var h = (encabezados[c] || '').toString().trim();
    var hl = h.toLowerCase();

    if (/^(direcci[oó]n de correo|correo electr[oó]nico|email|e-mail)$/i.test(hl)) {
      if (cols.colEmail === -1) cols.colEmail = c;
    } else if (cols.colNombre === -1 && /nombre|estudiante|alumno|selecciona tu nombre|tu nombre/i.test(hl) && !/profesor|docente|tutor|padre|madre|recomend/i.test(hl)) {
      cols.colNombre = c;
    } else if (cols.colSexo === -1 && /sexo|g[eé]nero/i.test(hl)) {
      cols.colSexo = c;
    } else if (cols.colEdad === -1 && /edad|cu[aá]ntos a[ñn]os/i.test(hl)) {
      cols.colEdad = c;
    } else if (cols.colAnimo === -1 && /[áa]nimo|energ[íi]a|califica con estrellas|estado de [áa]nimo/i.test(hl)) {
      cols.colAnimo = c;
    } else if (cols.colRechazo === -1 && /no trabajar|no prefieres|dif[íi]cil trabajar|menos afinidad|rechazo|prefieres no hacer|elige solo una opci[oó]n/i.test(hl)) {
      cols.colRechazo = c;
    } else if (cols.colGruposMal === -1 && /grupos.*no se llevan|no se llevan bien/i.test(hl)) {
      cols.colGruposMal = c;
    } else if (cols.colPorQueGruposMal === -1 && /porqu[eé]|por que/i.test(hl) && !/materia|profesor/i.test(hl)) {
      cols.colPorQueGruposMal = c;
    } else if (cols.colPsicologia === -1 && /psicolog[íi]a|convivencia actual|equipo de psicolog/i.test(hl)) {
      cols.colPsicologia = c;
    } else if (cols.colAutoEval === -1 && /autoevaluaci[oó]n|qu[eé] nota me asignar/i.test(hl)) {
      cols.colAutoEval = c;
    } else if (cols.colRecomendabilidad === -1 && /qu[eé] tan recomendable|recomendar a este docente/i.test(hl)) {
      cols.colRecomendabilidad = c;
    } else if (cols.colRecDocente === -1 && /recomendar[íi]as al profesor|que le recomendarias/i.test(hl)) {
      cols.colRecDocente = c;
    }
  }

  // Fallbacks seguros si algún encabezado varió
  if (cols.colNombre === -1) {
    cols.colNombre = cols.colEmail === 1 ? 2 : 1;
  }
  if (cols.colAnimo === -1) {
    for (var ca = 2; ca < Math.min(8, numCols); ca++) {
      var hA = (encabezados[ca] || '').toString().toLowerCase();
      if (hA.indexOf('estrella') !== -1 || hA.indexOf('animo') !== -1 || hA.indexOf('ánimo') !== -1) {
        cols.colAnimo = ca;
        break;
      }
    }
    if (cols.colAnimo === -1) {
      cols.colAnimo = cols.colNombre === 2 ? 5 : 4;
    }
  }

  // Segmentación determinística de preguntas relacionales a partir de colAnimo
  var inicioNom = cols.colAnimo + 1;
  cols.colsTarea = [inicioNom, inicioNom + 1, inicioNom + 2].filter(function(i){ return i < numCols; });
  cols.colsSocial = [inicioNom + 3].filter(function(i){ return i < numCols; });
  cols.colsAfinidad = [inicioNom + 4, inicioNom + 5, inicioNom + 6].filter(function(i){ return i < numCols; });

  if (cols.colRechazo === -1) {
    cols.colRechazo = inicioNom + 7;
  }

  var postRechazo = cols.colRechazo + 1;
  cols.colsExpectativa = [postRechazo, postRechazo + 1, postRechazo + 2].filter(function(i){ return i < numCols; });

  if (cols.colGruposMal === -1) cols.colGruposMal = postRechazo + 3;
  if (cols.colPorQueGruposMal === -1) cols.colPorQueGruposMal = postRechazo + 4;
  if (cols.colPsicologia === -1) cols.colPsicologia = postRechazo + 5;

  var inicioDoc = cols.colPsicologia + 1;
  for (var cd = inicioDoc; cd < inicioDoc + 8 && cd < numCols; cd++) {
    cols.colsDocente.push(cd);
  }
  var inicioTut = inicioDoc + 8;
  for (var ct = inicioTut; ct < inicioTut + 4 && ct < numCols; ct++) {
    cols.colsTutoria.push(ct);
  }
  if (cols.colAutoEval === -1) cols.colAutoEval = inicioTut + 4;
  if (cols.colRecomendabilidad === -1) cols.colRecomendabilidad = inicioTut + 5;
  if (cols.colRecDocente === -1) cols.colRecDocente = inicioTut + 6;

  return cols;
}

/**
 * Normaliza y valida estrictamente el puntaje de estado de ánimo para que
 * permanezca siempre en la escala psicométrica oficial de 1.0 a 5.0 estrellas.
 * Evita que edades (ej. 13 años) o índices de columna desfasados corrompan el ánimo.
 */
function normalizarPuntajeAnimo_(valRaw) {
  if (valRaw === null || valRaw === undefined || valRaw === '') return null;
  var num = parseFloat(valRaw);
  if (!isNaN(num) && num >= 1 && num <= 5) {
    return Math.round(num * 10) / 10;
  }
  var str = String(valRaw).trim();
  var match = str.match(/\b([1-5])(\.[0-9]+)?\b/);
  if (match) {
    var p = parseFloat(match[0]);
    if (p >= 1 && p <= 5) return Math.round(p * 10) / 10;
  }
  if (!isNaN(num)) {
    if (num > 5 && num <= 10) {
      return Math.round((num / 2) * 10) / 10;
    }
    // Si excede 10 (ej. 13 por confusión de columna edad), jamás permitir que se filtre
    return null;
  }
  return null;
}

/**
 * Valida si un string representa un nombre legítimo de estudiante.
 * Descarta valores puramente numéricos (ej. "4"), respuestas de descarte ("Ninguno", "Nadie")
 * y entradas residuales de formularios para evitar estudiantes fantasmas.
 */
function esNombreEstudianteValido(nomRaw) {
  if (nomRaw === null || nomRaw === undefined) return false;
  var s = String(nomRaw).trim();
  if (s.length < 3) return false;
  if (/^[\d\s\-_.,/]+$/.test(s)) return false;

  var norm = normalizarNombre(s);
  if (!norm || norm.length < 3) return false;
  if (/^\d+$/.test(norm)) return false;

  var descartes = /^(NINGUNO|NINGUNA|NADIE|NO SE|NO SE SABE|NO TENGO|NINGUN|NINGUN COMPANERO|NINGUNA DE ELLAS|NINGUNO DE ELLOS|TODOS|TODAS|NO|SI|YO|N\/A|NA|N A|SIN COMENTARIOS|ME LLEVO BIEN CON TODOS|A NADIE|CON NADIE|NINGUNO EN ESPECIFICO|NINGUNO DE MIS COMPANEROS|NO QUIERO RESPONDER|PREFIERO NO DECIRLO|PASO|NINGUNO POR EL MOMENTO)$/i;
  if (descartes.test(norm)) return false;

  return true;
}

function normalizarNombre(str) {
  if (str === null || str === undefined) return '';
  return String(str).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
}

function asegurarEstudiante(mapa, nombreOriginal, permitirCrear) {
  if (!esNombreEstudianteValido(nombreOriginal)) return null;
  var norm = normalizarNombre(nombreOriginal);
  if (!norm) return null;

  if (mapa[norm]) return norm;

  // 1. Coincidencia difusa por tokens de nombre para vincular variantes (ej. sin segundo apellido)
  var toksCand = norm.split(/\s+/).filter(function(t) { return t.length >= 3; });
  if (toksCand.length >= 2) {
    for (var k in mapa) {
      var toksReg = k.split(/\s+/).filter(function(t) { return t.length >= 3; });
      var comun = 0;
      for (var ti = 0; ti < toksCand.length; ti++) {
        if (toksReg.indexOf(toksCand[ti]) !== -1) comun++;
      }
      if (comun >= 2 && comun >= Math.min(toksCand.length, toksReg.length) - 1) {
        return k;
      }
    }
  }

  // 2. Coincidencia por token único si solo escribieron un nombre de pila (ej. "MATEO", "VALENTINA")
  if (toksCand.length === 1 && toksCand[0].length >= 3) {
    var tokenBuscado = toksCand[0];
    var coincidencias = [];
    for (var kReg in mapa) {
      var toksR = kReg.split(/\s+/).filter(function(t) { return t.length >= 3; });
      if (toksR.indexOf(tokenBuscado) !== -1) {
        coincidencias.push(kReg);
      }
    }
    // Si hay un solo estudiante en el aula con ese nombre de pila, resolver sin ambigüedad
    if (coincidencias.length === 1) {
      return coincidencias[0];
    }
  }

  // 3. Si no coincidió con ningún estudiante existente y la creación de nuevos está restringida (nominaciones externas/fantasmas)
  if (permitirCrear === false) {
    return null;
  }

  // 4. Si se permite crear (ej. respondiente en Paso 1): evitar nombres de una sola palabra corta no registrada
  if (norm.split(/\s+/).length < 2 && norm.length < 5) {
    return null;
  }

  mapa[norm] = {
    nombre: (typeof CBSC_formatearNombreEstudianteMayusculas === 'function') ? CBSC_formatearNombreEstudianteMayusculas(nombreOriginal || norm) : (nombreOriginal || norm).toString().trim().toUpperCase(),
    norm: norm,
    esOficial: false,
    sexo: '',
    edad: '',
    animo: null,
    respondio: false,
    votosTarea: 0,
    votosSocial: 0,
    votosAfinidad: 0,
    votosRechazo: 0,
    votosExpectativa: 0,
    emisionesTarea: [],
    emisionesSocial: [],
    emisionesAfinidad: [],
    emisionRechazo: '',
    emisionesExpectativa: [],
    gruposMal: '',
    porQueGruposMal: '',
    comentarioPsicologia: '',
    recomendacionDocente: ''
  };
  return norm;
}

function calcularPromedioCols(fila, arrayCols) {
  if (!arrayCols || arrayCols.length === 0) return null;
  var sum = 0, count = 0;
  for (var i = 0; i < arrayCols.length; i++) {
    var c = arrayCols[i];
    var val = parseFloat(fila[c]);
    if (!isNaN(val)) {
      sum += val;
      count++;
    }
  }
  return count > 0 ? (Math.round((sum / count) * 100) / 100) : null;
}

function calcularPromedioRango(fila, colInicio, colFin) {
  var sum = 0, count = 0;
  for (var c = colInicio; c <= colFin; c++) {
    var val = parseFloat(fila[c]);
    if (!isNaN(val)) {
      sum += val;
      count++;
    }
  }
  return count > 0 ? (Math.round((sum / count) * 100) / 100) : null;
}

function calcularPromediosDocenteYTutoria(filas, cols) {
  var sumDoc = 0, countDoc = 0;
  var sumTut = 0, countTut = 0;
  var sumRec = 0, countRec = 0;

  var colsDoc = (cols && cols.colsDocente && cols.colsDocente.length > 0) ? cols.colsDocente : [19, 20, 21, 22, 23, 24, 25, 26];
  var colsTut = (cols && cols.colsTutoria && cols.colsTutoria.length > 0) ? cols.colsTutoria : [27, 28, 29, 30];
  var colRec = (cols && cols.colRecomendabilidad >= 0) ? cols.colRecomendabilidad : 32;

  for (var i = 0; i < filas.length; i++) {
    var f = filas[i];
    var pD = calcularPromedioCols(f, colsDoc);
    if (pD !== null) { sumDoc += pD; countDoc++; }
    var pT = calcularPromedioCols(f, colsTut);
    if (pT !== null) { sumTut += pT; countTut++; }
    var rec = parseFloat(f[colRec]);
    if (!isNaN(rec)) { sumRec += rec; countRec++; }
  }

  return {
    promedioDocenteGlobal: countDoc > 0 ? (Math.round((sumDoc / countDoc) * 100) / 100) : 0,
    promedioTutoriaGlobal: countTut > 0 ? (Math.round((sumTut / countTut) * 100) / 100) : 0,
    recomendabilidadGlobal: countRec > 0 ? (Math.round((sumRec / countRec) * 100) / 100) : 0
  };
}

/**
 * Procesa la matriz bruta de respuestas de una hoja de cálculo y genera
 * todas las estadísticas sociométricas exactas sin alucinación.
 */
function procesarDatasetSociometrico(valoresFilas, cursoInfo) {
  if (!valoresFilas || valoresFilas.length < 2) {
    throw new Error('El conjunto de datos no contiene suficientes filas.');
  }

  var encabezados = valoresFilas[0];
  var filas = valoresFilas.slice(1);

  // Mapeo dinámico e inteligente de columnas basado en encabezados reales
  var cols = detectarEstructuraColumnasSociometricas_(encabezados);

  var mapaEstudiantes = {}; // nombreNormalizado -> objeto estudiante
  var hayOficiales = false;

  // Paso 0: Precarga opcional desde Padrón Oficial CBSC para identificar el universo del curso
  try {
    if (cursoInfo && typeof CBSC_ObtenerEstudiantesCursoCompleto_ === 'function') {
      var meta = extraerMetaCursoSociometria_(cursoInfo, cursoInfo);
      if (meta && meta.gradoOrd && meta.paralelo) {
        var turnoCod = (meta.turno === 'MAÑANA') ? 'TM' : 'TT';
        var prefNivel = (meta.nivel === 'PRIMARIA') ? 'Primaria ' : 'Secundaria ';
        var descriptorCurso = prefNivel + meta.gradoOrd + ' ' + meta.paralelo + ' ' + turnoCod;
        var listaPadron = CBSC_ObtenerEstudiantesCursoCompleto_(descriptorCurso, true);
        if (Array.isArray(listaPadron) && listaPadron.length > 0) {
          for (var p = 0; p < listaPadron.length; p++) {
            var ep = listaPadron[p];
            if (ep.bloqueado || ep.situacion === 'RETIRADO' || ep.situacion === 'CAMBIO DE PARALELO' || ep.situacion === 'ABANDONO') continue;
            var nomPad = (ep.nombre || ep.nombreCompleto || ((ep.apellidos || '') + ' ' + (ep.nombres || ''))).trim();
            if (esNombreEstudianteValido(nomPad)) {
              var normPad = normalizarNombre(nomPad);
              mapaEstudiantes[normPad] = {
                nombre: (typeof CBSC_formatearNombreEstudianteMayusculas === 'function') ? CBSC_formatearNombreEstudianteMayusculas(nomPad) : nomPad.toUpperCase(),
                norm: normPad,
                esOficial: true,
                codigo: ep.codigo || ep.ci || '',
                sexo: ep.sexo || ep.genero || '',
                edad: ep.edad ? String(ep.edad) : '',
                animo: null,
                respondio: false,
                votosTarea: 0,
                votosSocial: 0,
                votosAfinidad: 0,
                votosRechazo: 0,
                votosExpectativa: 0,
                emisionesTarea: [],
                emisionesSocial: [],
                emisionesAfinidad: [],
                emisionRechazo: '',
                emisionesExpectativa: [],
                gruposMal: '',
                porQueGruposMal: '',
                comentarioPsicologia: '',
                recomendacionDocente: ''
              };
              hayOficiales = true;
            }
          }
        }
      }
    }
  } catch (ePad) {
    Logger.log("Aviso precargando padrón en sociometría: " + ePad.toString());
  }

  // Paso 1: Registrar a todos los respondientes
  for (var i = 0; i < filas.length; i++) {
    var fila = filas[i];
    var nombreRaw = (fila[cols.colNombre] || '').toString().trim();
    if (!esNombreEstudianteValido(nombreRaw)) continue;

    var norm = normalizarNombre(nombreRaw);
    var keyEst = asegurarEstudiante(mapaEstudiantes, nombreRaw, true) || norm;
    var estObj = mapaEstudiantes[keyEst];
    if (!estObj) {
      asegurarEstudiante(mapaEstudiantes, nombreRaw, true);
      estObj = mapaEstudiantes[keyEst];
    }
    if (!estObj) continue;

    estObj.nombre = (typeof CBSC_formatearNombreEstudianteMayusculas === 'function') ? CBSC_formatearNombreEstudianteMayusculas(nombreRaw) : nombreRaw.toUpperCase();
    estObj.respondio = true;
    if (cols.colSexo >= 0 && fila[cols.colSexo]) estObj.sexo = String(fila[cols.colSexo]).trim();
    if (cols.colEdad >= 0 && fila[cols.colEdad]) estObj.edad = String(fila[cols.colEdad]).trim();

    // Normalizar Ánimo a rango estricto 1.0 - 5.0 (sin sesgo de edad)
    var animoParseado = (cols.colAnimo >= 0) ? normalizarPuntajeAnimo_(fila[cols.colAnimo]) : null;
    estObj.animo = animoParseado;

    // Cualitativos emitidos
    if (cols.colGruposMal >= 0) estObj.gruposMal = (fila[cols.colGruposMal] || '').toString().trim();
    if (cols.colPorQueGruposMal >= 0) estObj.porQueGruposMal = (fila[cols.colPorQueGruposMal] || '').toString().trim();
    if (cols.colPsicologia >= 0) estObj.comentarioPsicologia = (fila[cols.colPsicologia] || '').toString().trim();
    if (cols.colRecDocente >= 0) estObj.recomendacionDocente = (fila[cols.colRecDocente] || '').toString().trim();

    // Escalas evaluativas emitidas
    estObj.evalDocentePromedio = calcularPromedioCols(fila, cols.colsDocente);
    estObj.evalTutoriaPromedio = calcularPromedioCols(fila, cols.colsTutoria);
    estObj.autoEvaluacion = cols.colAutoEval >= 0 ? (parseFloat(fila[cols.colAutoEval]) || null) : null;
    estObj.recomendabilidad = cols.colRecomendabilidad >= 0 ? (parseFloat(fila[cols.colRecomendabilidad]) || null) : null;
  }

  // Paso 2: Conteo determinístico de votos recibidos y recolección de vínculos
  for (var j = 0; j < filas.length; j++) {
    var f = filas[j];
    var votanteRaw = (f[cols.colNombre] || '').toString().trim();
    if (!esNombreEstudianteValido(votanteRaw)) continue;

    var votanteNorm = normalizarNombre(votanteRaw);
    var votanteKey = mapaEstudiantes[votanteNorm] ? votanteNorm : asegurarEstudiante(mapaEstudiantes, votanteRaw, true);
    var votanteObj = votanteKey ? mapaEstudiantes[votanteKey] : null;
    if (!votanteObj) continue;

    // P1: Tarea / Proyectos
    for (var it = 0; it < cols.colsTarea.length; it++) {
      var colT = cols.colsTarea[it];
      var rawT = (f[colT] || '').toString().trim();
      if (esNombreEstudianteValido(rawT)) {
        var keyT = asegurarEstudiante(mapaEstudiantes, rawT, hayOficiales ? false : true);
        if (keyT && mapaEstudiantes[keyT]) {
          votanteObj.emisionesTarea.push(keyT);
          mapaEstudiantes[keyT].votosTarea++;
        }
      }
    }

    // P2: Liderazgo Social / Representación
    for (var is = 0; is < cols.colsSocial.length; is++) {
      var colS = cols.colsSocial[is];
      var rawS = (f[colS] || '').toString().trim();
      if (esNombreEstudianteValido(rawS)) {
        var keyS = asegurarEstudiante(mapaEstudiantes, rawS, hayOficiales ? false : true);
        if (keyS && mapaEstudiantes[keyS]) {
          votanteObj.emisionesSocial.push(keyS);
          mapaEstudiantes[keyS].votosSocial++;
        }
      }
    }

    // P3: Afinidad Social / Amistad
    for (var ia = 0; ia < cols.colsAfinidad.length; ia++) {
      var colA = cols.colsAfinidad[ia];
      var rawA = (f[colA] || '').toString().trim();
      if (esNombreEstudianteValido(rawA)) {
        var keyA = asegurarEstudiante(mapaEstudiantes, rawA, hayOficiales ? false : true);
        if (keyA && mapaEstudiantes[keyA]) {
          votanteObj.emisionesAfinidad.push(keyA);
          mapaEstudiantes[keyA].votosAfinidad++;
        }
      }
    }

    // P4: Rechazo ("Con quién prefieres NO trabajar")
    if (cols.colRechazo >= 0) {
      var rawR = (f[cols.colRechazo] || '').toString().trim();
      if (esNombreEstudianteValido(rawR)) {
        var keyR = asegurarEstudiante(mapaEstudiantes, rawR, hayOficiales ? false : true);
        if (keyR && mapaEstudiantes[keyR]) {
          votanteObj.emisionRechazo = keyR;
          mapaEstudiantes[keyR].votosRechazo++;
        }
      }
    }

    // P5: Expectativa de Reciprocidad
    for (var ie = 0; ie < cols.colsExpectativa.length; ie++) {
      var colE = cols.colsExpectativa[ie];
      var rawE = (f[colE] || '').toString().trim();
      if (esNombreEstudianteValido(rawE)) {
        var keyE = asegurarEstudiante(mapaEstudiantes, rawE, hayOficiales ? false : true);
        if (keyE && mapaEstudiantes[keyE]) {
          votanteObj.emisionesExpectativa.push(keyE);
          mapaEstudiantes[keyE].votosExpectativa++;
        }
      }
    }
  }

  // Limpieza preventiva: purgar cualquier candidato estrictamente numérico o inválido
  for (var kCheck in mapaEstudiantes) {
    if (!esNombreEstudianteValido(mapaEstudiantes[kCheck].nombre) || /^\d+$/.test(kCheck)) {
      delete mapaEstudiantes[kCheck];
    }
  }

  // Paso 3: Cálculo de índices globales, ARS y Estandarización Z (Coie, Dodge & Coppotelli 1982)
  var totalAlumnos = 0;
  for (var kTot in mapaEstudiantes) {
    var eTot = mapaEstudiantes[kTot];
    if (eTot.esOficial || eTot.respondio) {
      totalAlumnos++;
    }
  }
  if (totalAlumnos === 0) totalAlumnos = Object.keys(mapaEstudiantes).length;
  var sumaAnimo = 0;
  var conteoAnimo = 0;
  var casosAnimoBajo = []; // 1 o 2 estrellas
  var estudiantesLista = [];

  // Paso 3.1: Estadística descriptiva de elecciones positivas y de rechazo
  var sumaPos = 0;
  var sumaNeg = 0;
  for (var k0 in mapaEstudiantes) {
    var e0 = mapaEstudiantes[k0];
    e0.totalEleccionesPositivas = e0.votosTarea + e0.votosSocial + e0.votosAfinidad;
    sumaPos += e0.totalEleccionesPositivas;
    sumaNeg += e0.votosRechazo;
  }

  var mediaPos = totalAlumnos > 0 ? (sumaPos / totalAlumnos) : 0;
  var mediaNeg = totalAlumnos > 0 ? (sumaNeg / totalAlumnos) : 0;

  var varPos = 0;
  var varNeg = 0;
  for (var kVar in mapaEstudiantes) {
    var eVar = mapaEstudiantes[kVar];
    varPos += Math.pow(eVar.totalEleccionesPositivas - mediaPos, 2);
    varNeg += Math.pow(eVar.votosRechazo - mediaNeg, 2);
  }

  var desvPos = totalAlumnos > 1 ? Math.sqrt(varPos / totalAlumnos) : 1;
  var desvNeg = totalAlumnos > 1 ? Math.sqrt(varNeg / totalAlumnos) : 1;
  if (desvPos === 0) desvPos = 1;
  if (desvNeg === 0) desvNeg = 1;

  // Paso 3.2: Reciprocidad Diádica y Acierto de Percepción Relacional
  var totalAristasPositivas = 0;
  var paresMutuosGlobales = 0;

  for (var kRec in mapaEstudiantes) {
    var eOrig = mapaEstudiantes[kRec];
    var emitidasPos = [].concat(eOrig.emisionesTarea || [], eOrig.emisionesSocial || [], eOrig.emisionesAfinidad || []);
    var unicosEmitidos = Array.from(new Set(emitidasPos.map(normalizarNombre))).filter(function(n) { return n && n !== eOrig.norm; });
    
    var mutuosIndiv = 0;
    unicosEmitidos.forEach(function(destNorm) {
      totalAristasPositivas++;
      var eDest = mapaEstudiantes[destNorm];
      if (eDest) {
        var emitidasDest = [].concat(eDest.emisionesTarea || [], eDest.emisionesSocial || [], eDest.emisionesAfinidad || []);
        var destEligeOrig = emitidasDest.some(function(nom) { return normalizarNombre(nom) === eOrig.norm; });
        if (destEligeOrig) {
          mutuosIndiv++;
          paresMutuosGlobales++;
        }
      }
    });

    eOrig.reciprocidadVotos = mutuosIndiv;
    eOrig.tasaReciprocidad = unicosEmitidos.length > 0 ? Math.round((mutuosIndiv / unicosEmitidos.length) * 100) : 0;

    // Acierto de Percepción Relacional (Expectativa P5 vs Realidad)
    var expectativas = Array.from(new Set((eOrig.emisionesExpectativa || []).map(normalizarNombre))).filter(function(n) { return n && n !== eOrig.norm; });
    var aciertosPercepcion = 0;
    expectativas.forEach(function(expNorm) {
      var eExp = mapaEstudiantes[expNorm];
      if (eExp) {
        var emitidasExp = [].concat(eExp.emisionesTarea || [], eExp.emisionesSocial || [], eExp.emisionesAfinidad || []);
        if (emitidasExp.some(function(nom) { return normalizarNombre(nom) === eOrig.norm; })) {
          aciertosPercepcion++;
        }
      }
    });
    eOrig.aciertoPercepcion = expectativas.length > 0 ? Math.round((aciertosPercepcion / expectativas.length) * 100) : null;
  }

  // Tasa de reciprocidad global y Densidad Global del Grafo Dirigido
  var tasaReciprocidadGlobal = totalAristasPositivas > 0 ? Math.round((paresMutuosGlobales / totalAristasPositivas) * 100) : 0;
  var aristasPosibles = totalAlumnos > 1 ? (totalAlumnos * (totalAlumnos - 1)) : 1;
  var densidadRed = Math.round((totalAristasPositivas / aristasPosibles) * 100);

  // Paso 3.3: Clasificación Clínica y Modelo Coie & Dodge (1982)
  for (var k in mapaEstudiantes) {
    var est = mapaEstudiantes[k];
    if (est.respondio && est.animo) {
      sumaAnimo += est.animo;
      conteoAnimo++;
      if (est.animo <= 2) {
        casosAnimoBajo.push(est);
      }
    }

    // Puntuaciones Z estandarizadas
    var zPos = (est.totalEleccionesPositivas - mediaPos) / desvPos;
    var zNeg = (est.votosRechazo - mediaNeg) / desvNeg;
    var preferenciaSocial = zPos - zNeg; // SP (Social Preference)
    var impactoSocial = zPos + zNeg;     // SI (Social Impact)

    est.zPos = Math.round(zPos * 100) / 100;
    est.zNeg = Math.round(zNeg * 100) / 100;
    est.preferenciaSocial = Math.round(preferenciaSocial * 100) / 100;
    est.impactoSocial = Math.round(impactoSocial * 100) / 100;

    // Modelo Canónico de Coie, Dodge & Coppotelli (1982)
    var statusCoie = 'Promedio';
    if (preferenciaSocial > 1.0 && zPos > 0 && zNeg < 0) {
      statusCoie = 'Popular / Prestigio';
    } else if (preferenciaSocial < -1.0 && zPos < 0 && zNeg > 0) {
      statusCoie = 'Rechazado';
    } else if (impactoSocial < -1.0 && zPos < 0 && zNeg < 0) {
      statusCoie = 'Ignorado / Aislado';
    } else if (impactoSocial > 1.0 && zPos > 0 && zNeg > 0) {
      statusCoie = 'Controvertido';
    }
    est.statusCoieDodge = statusCoie;
    
    // Clasificación de Rol Sociométrico (Enfoque Relacional y Centrado en Soluciones)
    var rol = 'Conectado Social';
    var estatus = 'Central';
    var nivelRiesgo = 'Bajo';
    var motivoRiesgo = 'Adaptación favorable al entorno relacional del curso';

    // 1. Detección de Fricción / Necesidad de Protección y Mediación
    if (est.votosRechazo >= 4 || (statusCoie === 'Rechazado' && est.votosRechazo >= 3)) {
      rol = 'Foco de Mediación y Protección';
      estatus = 'Atención Prioritaria en Convivencia';
      nivelRiesgo = 'Roja'; // Interno para semáforo: Acompañamiento Prioritario
      motivoRiesgo = 'Concentración de fricción relacional (' + est.votosRechazo + ' votos, SP=' + est.preferenciaSocial + '). Requiere mediación activa y protección formativa en aula.';
    } else if (est.votosRechazo >= 2) {
      rol = 'Fricción Focalizada';
      estatus = 'Oportunidad de Mediación';
      nivelRiesgo = 'Amarilla'; // Interno para semáforo: Acompañamiento Focalizado
      motivoRiesgo = 'Fricción relacional acotada (' + est.votosRechazo + ' votos, SP=' + est.preferenciaSocial + '). Oportunidad para acuerdos guiados de convivencia.';
    }

    // 2. Detección de Baja Visibilidad / Oportunidad de Vinculación
    if (est.totalEleccionesPositivas === 0 || statusCoie === 'Ignorado / Aislado') {
      rol = 'Estudiante Periférico (Requiere Vinculación)';
      estatus = 'Baja Visibilidad Relacional';
      if (est.animo <= 2) {
        nivelRiesgo = 'Roja';
        motivoRiesgo = 'Baja visibilidad vincular combinada con ánimo bajo (' + est.animo + '★, SI=' + est.impactoSocial + '). Requiere acogida y vinculación activa.';
      } else {
        nivelRiesgo = 'Naranja';
        motivoRiesgo = 'Baja visibilidad vincular en esta muestra (0 elecciones positivas). Oportunidad para tutoría de pares e inclusión grupal.';
      }
    }

    // 3. Detección de Líderes y Nodos Puente
    if (est.votosSocial >= 8 || est.totalEleccionesPositivas >= 15 || statusCoie === 'Popular / Prestigio') {
      rol = 'Líder Prosocial de Referencia';
      estatus = 'Referente Positivo del Grupo';
      if (est.animo <= 2) {
        nivelRiesgo = 'Naranja';
        motivoRiesgo = 'Liderazgo con sobrecarga o desgaste emocional (SP=' + est.preferenciaSocial + '). Requiere apoyo y balance formativo.';
      }
    } else if (est.votosTarea >= 5) {
      rol = 'Líder Académico / Guía de Tareas';
      estatus = 'Facilitador de Aprendizaje';
    } else if (est.votosAfinidad >= 4 && est.votosTarea >= 2 && est.votosRechazo === 0) {
      rol = 'Nodo Puente / Articulador Positivo';
      estatus = 'Integrador Relacional';
    }

    // Alerta cualitativa formativa si el comentario menciona palabras sensibles
    var textoComentario = (est.comentarioPsicologia + ' ' + est.porQueGruposMal).toLowerCase();
    if (textoComentario.match(/(acoso|bullying|pegan|insultan|excluyen|llorar|solo|miedo|amenazan)/)) {
      if (nivelRiesgo === 'Bajo' || nivelRiesgo === 'Amarilla') {
        nivelRiesgo = 'Naranja';
        motivoRiesgo = 'Mención cualitativa de vulnerabilidad o conflicto relacional que amerita seguimiento tutorial';
      }
    }

    est.rolSociometrico = rol;
    est.estatusRed = estatus;
    est.nivelRiesgo = nivelRiesgo;
    est.motivoRiesgo = motivoRiesgo;

    estudiantesLista.push(est);
  }

  var promedioAnimoGeneral = conteoAnimo > 0 ? (Math.round((sumaAnimo / conteoAnimo) * 100) / 100) : 0;

  // Ordenar lista de estudiantes para anexos (por riesgo: Rojo, Naranja, Amarillo, Bajo)
  var ordenRiesgo = { 'Roja': 1, 'Naranja': 2, 'Amarilla': 3, 'Bajo': 4 };
  estudiantesLista.sort(function(a, b) {
    var diff = (ordenRiesgo[a.nivelRiesgo] || 5) - (ordenRiesgo[b.nivelRiesgo] || 5);
    if (diff !== 0) return diff;
    return a.nombre.localeCompare(b.nombre);
  });

  // Top Líderes y Top Rechazados
  var topLideresTarea = estudiantesLista.slice().sort(function(a, b) { return b.votosTarea - a.votosTarea; }).slice(0, 3);
  var topLideresSocial = estudiantesLista.slice().sort(function(a, b) { return b.votosSocial - a.votosSocial; }).slice(0, 3);
  var topRechazados = estudiantesLista.filter(function(e) { return e.votosRechazo > 0; }).sort(function(a, b) { return b.votosRechazo - a.votosRechazo; });
  var aisladosTotales = estudiantesLista.filter(function(e) { return e.totalEleccionesPositivas === 0; });
  var nodosPuente = estudiantesLista.filter(function(e) { return e.rolSociometrico.indexOf('Puente') !== -1; });

  // Compilación de Evidencia Cualitativa Profunda y Detección Temática
  var tensionesGrupalesCitas = [];
  var alertasPsicologiaCitas = [];
  var recomendacionesDocentesCitas = [];
  var respuestasDivisionSi = 0;
  var respuestasDivisionTotal = 0;

  var categoriasCualitativas = {
    acosoYBullying: [],
    cliquesYDivision: [],
    sobrecargaYTension: []
  };

  for (var m = 0; m < estudiantesLista.length; m++) {
    var item = estudiantesLista[m];
    
    // Percepción de fractura (Col 16 -> gruposMal)
    if (item.gruposMal) {
      respuestasDivisionTotal++;
      var gNorm = item.gruposMal.toLowerCase().trim();
      if (gNorm === 'si' || gNorm === 'sí' || gNorm.indexOf('si') !== -1) {
        respuestasDivisionSi++;
      }
    }

    // Tensiones grupales (Col 17 -> porQueGruposMal)
    if (item.porQueGruposMal && item.porQueGruposMal.length > 3 && item.porQueGruposMal.toLowerCase() !== 'no') {
      var citaTension = {
        estudiante: item.nombre,
        texto: item.porQueGruposMal.replace(/[\r\n]+/g, ' ').trim()
      };
      tensionesGrupalesCitas.push('"' + citaTension.texto + '" (' + item.nombre + ')');

      var txtT = item.porQueGruposMal.toLowerCase();
      if (txtT.match(/(acoso|burl|insult|pegan|molestan|odio|chismes|critican)/)) {
        categoriasCualitativas.acosoYBullying.push(citaTension);
      } else {
        categoriasCualitativas.cliquesYDivision.push(citaTension);
      }
    }

    // Alertas de Psicología (Col 18 -> comentarioPsicologia)
    if (item.comentarioPsicologia && item.comentarioPsicologia.length > 3 && item.comentarioPsicologia.toLowerCase() !== 'nada' && item.comentarioPsicologia.toLowerCase() !== 'no') {
      var citaPsico = {
        estudiante: item.nombre,
        texto: item.comentarioPsicologia.replace(/[\r\n]+/g, ' ').trim()
      };
      alertasPsicologiaCitas.push('"' + citaPsico.texto + '" (' + item.nombre + ')');

      var txtP = item.comentarioPsicologia.toLowerCase();
      if (txtP.match(/(acoso|burl|llorar|miedo|exclu|aisla|sol[oa]|amenaz|golpe)/)) {
        categoriasCualitativas.acosoYBullying.push(citaPsico);
      } else {
        categoriasCualitativas.cliquesYDivision.push(citaPsico);
      }
    }

    // Recomendación al Docente (Col 33 -> recomendacionDocente)
    if (item.recomendacionDocente && item.recomendacionDocente.length > 3 && item.recomendacionDocente.toLowerCase() !== 'nada') {
      var citaDoc = {
        estudiante: item.nombre,
        texto: item.recomendacionDocente.replace(/[\r\n]+/g, ' ').trim()
      };
      recomendacionesDocentesCitas.push('"' + citaDoc.texto + '"');
      categoriasCualitativas.sobrecargaYTension.push(citaDoc);
    }
  }

  var porcentajeFractura = respuestasDivisionTotal > 0 ? Math.round((respuestasDivisionSi / respuestasDivisionTotal) * 100) : 0;

  // Métricas Docente y Tutoría
  var promediosDocente = calcularPromediosDocenteYTutoria(filas, cols);

  var distribucionCoieDodge = {
    populares: estudiantesLista.filter(function(e){ return e.statusCoieDodge.indexOf('Popular') !== -1; }),
    rechazados: estudiantesLista.filter(function(e){ return e.statusCoieDodge === 'Rechazado'; }),
    ignorados: estudiantesLista.filter(function(e){ return e.statusCoieDodge.indexOf('Ignorado') !== -1; }),
    controvertidos: estudiantesLista.filter(function(e){ return e.statusCoieDodge === 'Controvertido'; }),
    promedio: estudiantesLista.filter(function(e){ return e.statusCoieDodge === 'Promedio'; })
  };

  // Compilación de Alertas Sociométricas Críticas (Nivel Rojo)
  var alertasSociometricasCriticas = [];
  for (var a = 0; a < estudiantesLista.length; a++) {
    var eCrit = estudiantesLista[a];
    if (eCrit.nivelRiesgo === 'Roja') {
      alertasSociometricasCriticas.push({
        estudiante: eCrit.nombre,
        norm: eCrit.norm,
        nivelRiesgo: 'Roja',
        tipoAlerta: eCrit.votosRechazo >= 3 ? 'RECHAZO_CONCENTRADO' : 'AISLAMIENTO_CRITICO',
        titulo: eCrit.votosRechazo >= 3 
          ? ('Concentración de Fricción / Rechazo (' + eCrit.votosRechazo + ' votos recibidos)')
          : ('Aislamiento Extremo con Ánimo Vulnerable (' + (eCrit.animo ? eCrit.animo + '★' : 'Sin reporte') + ')'),
        descripcion: eCrit.motivoRiesgo,
        votosRechazo: eCrit.votosRechazo,
        preferenciaSocial: eCrit.preferenciaSocial,
        impactoSocial: eCrit.impactoSocial,
        animo: eCrit.animo,
        statusCoieDodge: eCrit.statusCoieDodge
      });
    }
  }

  return {
    poblacionN: totalAlumnos,
    respondientesN: filas.length,
    tasaRespuesta: totalAlumnos > 0 ? Math.round((filas.length / totalAlumnos) * 100) : 100,
    promedioAnimo: promedioAnimoGeneral,
    porcentajeFractura: porcentajeFractura,
    densidadRed: densidadRed,
    tasaReciprocidadGlobal: tasaReciprocidadGlobal,
    mediaPos: Math.round(mediaPos * 100) / 100,
    desvPos: Math.round(desvPos * 100) / 100,
    mediaNeg: Math.round(mediaNeg * 100) / 100,
    desvNeg: Math.round(desvNeg * 100) / 100,
    distribucionCoieDodge: distribucionCoieDodge,
    casosAnimoBajo: casosAnimoBajo,
    topLideresTarea: topLideresTarea,
    topLideresSocial: topLideresSocial,
    topRechazados: topRechazados,
    aisladosTotales: aisladosTotales,
    nodosPuente: nodosPuente,
    tensionesGrupalesCitas: tensionesGrupalesCitas,
    alertasPsicologiaCitas: alertasPsicologiaCitas,
    alertasSociometricasCriticas: alertasSociometricasCriticas,
    criteriosMetodologicos: {
      alertasCriticas: "Se activan por dos vías independientes: 1) Sociométrica: estudiantes en Nivel Rojo por alta fricción/rechazo (>=3-4 votos y SP <= -1.0) o aislamiento total (0 elecciones) con ánimo bajo (<=2 estrellas); 2) Cualitativa: menciones textuales de estudiantes que reportan acoso (bullying), agresión o exclusión activa.",
      nivelRojo: {
        nombre: "Acompañamiento Prioritario (Rojo)",
        criterios: "Concentración de rechazo (>=4 votos o estatus Rechazado con SP <= -1.0 y >=3 rechazos), o Aislamiento severo (0 elecciones positivas) con ánimo vulnerable (<=2 estrellas).",
        significado: "Riesgo socioemocional agudo. Requiere mediación y protección activa por Psicología y Tutoría."
      },
      nivelNaranja: {
        nombre: "Acompañamiento Cercano (Naranja)",
        criterios: "Fricción focalizada (2 votos de rechazo), baja visibilidad (0 elecciones con ánimo > 2), o líderes con sobrecarga/desgaste (ánimo <= 2 estrellas).",
        significado: "Alerta preventiva. Oportunidad para reorganización estratégica de equipos cooperativos en aula (DUA/CBL) y tutoría de pares."
      },
      nivelAmarillo: {
        nombre: "Seguimiento Focalizado (Amarillo)",
        criterios: "Fricciones relacionales menores o asimetría leve en reciprocidad de vínculos.",
        significado: "Observación y seguimiento tutorial en aula."
      },
      nivelVerde: {
        nombre: "Convivencia Favorable (Verde / Bajo)",
        criterios: "Integración socioemocional armónica, reciprocidad positiva, sin rechazos y ánimo favorable.",
        significado: "Dinámica relacional adaptada favorablemente."
      }
    },
    recomendacionesDocentesCitas: recomendacionesDocentesCitas,
    categoriasCualitativas: categoriasCualitativas,
    promediosDocente: promediosDocente,
    estudiantesLista: estudiantesLista,
    mapaEstudiantes: mapaEstudiantes
  };
}

// ============================================================================
// 3. CONSTRUCTOR DEL PROMPT PSICOPEDAGÓGICO PARA GEMINI API
// ============================================================================

/**
 * Genera el System Prompt y User Prompt estricto basado en las instrucciones
 * del NotebookLM y Gem compartidas por la institución educativa, enriquecido
 * con las observaciones y directrices del evaluador humano (HITL).
 */
function construirPromptDiagnosticoSociometrico(nombreCurso, metricas, observacionesHumanas) {
  var prompt = [];

  prompt.push("**Actúa como un Especialista Senior en Psicología Educativa, Gestión de la Convivencia Escolar y Terapia Breve Centrada en Soluciones (SFBT).**");
  prompt.push("");
  prompt.push("Tu objetivo es procesar la matriz analítica sociométrica ya calculada y redactar un **\"Informe Psicoeducativo de Convivencia Escolar y Mapeo Relacional\"** para el curso: **" + nombreCurso + "**.");
  prompt.push("");

  if (observacionesHumanas && observacionesHumanas.trim() !== '') {
    prompt.push("================================================================================");
    prompt.push("### 🛡️ DIRECTRICES Y OBSERVACIONES PEDAGÓGICAS DEL EQUIPO DOCENTE / TUTORÍA (HITL):");
    prompt.push("El Equipo de Tutoría y Convivencia Escolar ha supervisado los datos y emitió las siguientes prioridades formativas:");
    prompt.push(">>> " + observacionesHumanas.trim() + " <<<");
    prompt.push("REGLA MANDATORIA: DEBES considerar e integrar constructivamente estas observaciones en las recomendaciones didácticas y de tutoría.");
    prompt.push("================================================================================");
    prompt.push("");
  }

  prompt.push("**PRINCIPIOS ÉTICOS Y FORMATIVOS (ENFOQUE CENTRADO EN SOLUCIONES):**");
  prompt.push("1. **Deslinde Ético y No Patologización:** Este informe es un instrumento preventivo de aula, NO un diagnóstico clínico ni psicopatológico. PROHIBIDO usar etiquetas estigmatizantes o fatalistas como 'chivo expiatorio', 'trastornado', 'patología' o 'víctima indefensa'. Todo comportamiento es relacional, contextual y susceptible de cambio positivo.");
  prompt.push("2. **Identificación de Recursos Protectores y Excepciones Positivas:** Analiza qué dinámicas sí están funcionando bien, quiénes actúan como articuladores positivos y qué lazos recíprocos de amistad o trabajo pueden apalancarse.");
  prompt.push("3. **Utilidad Inmediata para el Maestro de Aula:** Formula estrategias viables para la clase: cómo armar equipos cooperativos equilibrados, cómo sentar a los estudiantes para favorecer la acogida y qué preguntas de tutoría ayudan a reflexionar sin juzgar.");
  prompt.push("4. **Evidencia Cualitativa Respetuosa:** Cita las opiniones de los estudiantes de manera pedagógica para sensibilizar sobre el respeto mutuo, sin alimentar el morbo ni la confrontación.");
  prompt.push("5. **Exhaustividad:** Procesa y lista a TODOS los estudiantes de la muestra en la tabla final de Anexo 2.");
  prompt.push("");
  prompt.push("---");
  prompt.push("### DATOS COMPUTADOS EXACTOS (FASE 1 - DETERMINÍSTICA Y ARS):");
  prompt.push("* Población Total (N): " + metricas.poblacionN + " estudiantes (" + metricas.respondientesN + " respondientes, " + metricas.tasaRespuesta + "% de cobertura).");
  prompt.push("* Densidad Global de la Red: " + metricas.densidadRed + "% de interacciones activas posibles.");
  prompt.push("* Tasa Global de Reciprocidad Diádica: " + metricas.tasaReciprocidadGlobal + "% de elecciones mutuas en el aula.");
  prompt.push("* Estado de Ánimo Promedio del Curso: " + metricas.promedioAnimo + " / 5.0 estrellas.");
  prompt.push("* Parámetros Estandarizados: Elecciones Positivas μ=" + metricas.mediaPos + " (σ=" + metricas.desvPos + "); Fricción μ=" + metricas.mediaNeg + " (σ=" + metricas.desvNeg + ").");
  
  // Alumnos con ánimo bajo
  var listaBajoAnimo = metricas.casosAnimoBajo.map(function(e) {
    return e.nombre + " (" + e.animo + "★, Fricción=" + e.votosRechazo + ", Tarea=" + e.votosTarea + ", Social=" + e.votosSocial + ", SP=" + e.preferenciaSocial + ")";
  }).join("; ");
  prompt.push("* Estudiantes con Ánimo Vulnerable (1-2★): " + (listaBajoAnimo || "Ninguno reportado con ánimo bajo"));

  // Nodos Puente
  var listaPuente = metricas.nodosPuente.map(function(e) { return e.nombre; }).join(", ");
  prompt.push("* Estudiantes Articuladores / Nodos Puente: " + (listaPuente || "No se detectaron nodos puente marcados"));

  // Líderes
  var listaLidTarea = metricas.topLideresTarea.map(function(e) { return e.nombre + " (" + e.votosTarea + " votos)"; }).join(", ");
  prompt.push("* Referentes Académicos / Guías de Tarea: " + listaLidTarea);
  var listaLidSocial = metricas.topLideresSocial.map(function(e) { return e.nombre + " (" + e.votosSocial + " votos)"; }).join(", ");
  prompt.push("* Líderes Prosociales y de Cohesión: " + listaLidSocial);

  // Focos de Fricción
  var listaRechazo = metricas.topRechazados.map(function(e) { return e.nombre + " (" + e.votosRechazo + " menciones de fricción, SP=" + e.preferenciaSocial + ")"; }).join(", ");
  prompt.push("* Estudiantes con Focos de Fricción (Requieren Mediación y Protección): " + (listaRechazo || "Sin focos significativos de fricción"));

  // Periféricos
  var listaAislados = metricas.aisladosTotales.map(function(e) { return e.nombre + " (SI=" + e.impactoSocial + ")"; }).join(", ");
  prompt.push("* Estudiantes Periféricos (Oportunidad de Vinculación y Acogida): " + (listaAislados || "Ninguno con 0 elecciones"));

  // Modelo Coie, Dodge & Coppotelli (1982)
  var distCoie = metricas.distribucionCoieDodge;
  prompt.push("");
  prompt.push("### MODELO SOCIOMÉTRICO ESTANDARIZADO (COIE, DODGE & COPPOTELLI 1982):");
  prompt.push("* Preferencia Social Alta (SP > 1.0): " + (distCoie.populares.map(function(e){ return e.nombre + " (SP=+" + e.preferenciaSocial + ")"; }).join(", ") || "Ninguno"));
  prompt.push("* Foco de Mediación y Protección (SP < -1.0): " + (distCoie.rechazados.map(function(e){ return e.nombre + " (SP=" + e.preferenciaSocial + ", Zfriccion=+" + e.zNeg + ")"; }).join(", ") || "Ninguno"));
  prompt.push("* Baja Visibilidad / Periféricos (SI < -1.0): " + (distCoie.ignorados.map(function(e){ return e.nombre + " (SI=" + e.impactoSocial + ")"; }).join(", ") || "Ninguno"));
  prompt.push("* Controvertidos / Perfil Dual (SI > 1.0): " + (distCoie.controvertidos.map(function(e){ return e.nombre + " (SI=" + e.impactoSocial + ")"; }).join(", ") || "Ninguno"));

  // Desempeño Docente
  prompt.push("");
  prompt.push("### VALORACIÓN DE LA PRÁCTICA DOCENTE Y TUTORÍA:");
  prompt.push("* Percepción de Apoyo Docente: " + metricas.promediosDocente.promedioDocenteGlobal + " / 5.0.");
  prompt.push("* Percepción de Tutoría y Acompañamiento: " + metricas.promediosDocente.promedioTutoriaGlobal + " / 5.0.");
  prompt.push("* Recomendabilidad del Docente: " + metricas.promediosDocente.recomendabilidadGlobal + " / 5.0.");

  // Citas cualitativas
  prompt.push("");
  prompt.push("### PERCEPCIONES EXPRESADAS POR LOS ESTUDIANTES:");
  prompt.push("* Percepción de cohesión y dinámicas de subgrupos: " + (metricas.tensionesGrupalesCitas.slice(0, 10).join(" | ") || "Sin observaciones de división"));
  prompt.push("* Sugerencias de apoyo y cuidado relacional: " + (metricas.alertasPsicologiaCitas.slice(0, 10).join(" | ") || "Sin reportes de vulnerabilidad"));
  prompt.push("* Sugerencias pedagógicas para la clase: " + (metricas.recomendacionesDocentesCitas.slice(0, 10).join(" | ") || "Sin observaciones específicas"));

  // Tabla completa de estudiantes pre-clasificados
  prompt.push("");
  prompt.push("### CLASIFICACIÓN SOCIOMÉTRICA COMPLETA DE TODOS LOS ESTUDIANTES (N=" + metricas.estudiantesLista.length + "):");
  for (var i = 0; i < metricas.estudiantesLista.length; i++) {
    var al = metricas.estudiantesLista[i];
    prompt.push("- " + al.nombre + " | Rol: " + al.rolSociometrico + " | Coie-Dodge: " + al.statusCoieDodge + " | SP: " + al.preferenciaSocial + " | SI: " + al.impactoSocial + " | Reciprocidad: " + al.tasaReciprocidad + "% | Nivel: " + al.nivelRiesgo + " | Orientación: " + al.motivoRiesgo);
  }

  prompt.push("");
  prompt.push("---");
  prompt.push("### FORMATO Y ESTRUCTURA OBLIGATORIA DEL INFORME:");
  prompt.push("Debes responder redactando el informe EXACTAMENTE con esta estructura Markdown:");
  prompt.push("");
  prompt.push("# Informe Psicoeducativo de Convivencia Escolar y Mapeo Relacional - " + nombreCurso);
  prompt.push("");
  prompt.push("## 1. Aviso Institucional y Delimitación Ético-Pedagógica");
  prompt.push("[Redacta una declaración clara indicando que este informe es un screening preventivo de aula para orientar la labor de tutoría y el aprendizaje colaborativo. Aclara explícitamente que NO es un diagnóstico clínico, individual ni psiquiátrico. Resume la muestra evaluada: N=" + metricas.poblacionN + " estudiantes, cobertura del " + metricas.tasaRespuesta + "%, densidad relacional del " + metricas.densidadRed + "% y reciprocidad mutua del " + metricas.tasaReciprocidadGlobal + "%].");
  prompt.push("");
  prompt.push("## 2. Radiografía del Clima Relacional y Bienestar Colectivo");
  prompt.push("[Promedio de ánimo " + metricas.promedioAnimo + "/5. Análisis sereno y empático de los factores que inciden en el bienestar colectivo y en los casos de ánimo vulnerable (1-2★), identificando si obedece a timidez, sobrecarga de demandas o necesidad de mayor integración].");
  prompt.push("");
  prompt.push("## 3. Dinámica Relacional: Redes de Apoyo y Modelo Coie & Dodge");
  prompt.push("Presenta la siguiente tabla formativa y desarrolla el análisis de cada categoría con enfoque positivo:");
  prompt.push("| Categoría Relacional (ARS / Coie & Dodge) | Estudiantes Identificados | Significado Pedagógico y Oportunidad de Cuidado |");
  prompt.push("| :--- | :--- | :--- |");
  prompt.push("| **Articuladores / Nodos Puente** | [Nombres] | [Rol integrador y facilitador de cohesión] |");
  prompt.push("| **Referentes Prosociales y Académicos** | [Nombres] | [Potencial de tutoría entre pares y modelado positivo] |");
  prompt.push("| **Subgrupos de Afinidad (Subredes)** | [Nombres] | [Nivel de apertura hacia el resto del grupo] |");
  prompt.push("| **Foco de Mediación y Protección (SP < -1.0)** | [Nombres] | [Necesidad de intervención docente para desarticular dinámicas de exclusión] |");
  prompt.push("| **Estudiantes Periféricos (SI < -1.0)** | [Nombres] | [Oportunidad formativa para visibilizarlos e integrarlos activamente] |");
  prompt.push("");
  prompt.push("## 4. Voces de la Convivencia: Análisis Formativo de Percepciones Cualitativas");
  prompt.push("[Análisis respetuoso de las opiniones estudiantiles sobre el clima grupal, sentido de pertenencia y desafíos de trato cotidiano. Cita fragmentos reales suministrados con propósito reflexivo y pedagógico].");
  prompt.push("");
  prompt.push("## 5. Práctica Docente y Tutoría de Aula");
  prompt.push("[Sintetiza la valoración de la práctica pedagógica y tutoría. Señala fortalezas reconocidas por los alumnos y recomendaciones didácticas constructivas (ritmo de tareas, claridad en pautas de trabajo cooperativo y espacios de escucha)].");
  prompt.push("");
  prompt.push("## 6. Semáforo de Acompañamiento Socioemocional y Cuidado de Aula");
  prompt.push("| Nivel de Acompañamiento | Estudiante(s) | Justificación Pedagógica y Foco de Apoyo |");
  prompt.push("| :--- | :--- | :--- |");
  prompt.push("| 🔴 **Acompañamiento Prioritario** (Foco de Protección y Mediación) | [Nombres] | [Foco de apoyo tutorial y mediación activa] |");
  prompt.push("| 🟠 **Acompañamiento Cercano** (Baja Visibilidad / Desgaste) | [Nombres] | [Pautas de inclusión y seguimiento cercano] |");
  prompt.push("| 🟡 **Acompañamiento Focalizado** (Fricción Acotada) | [Nombres] | [Acuerdos guiados de convivencia] |");
  prompt.push("");
  prompt.push("## 7. Estrategias Didácticas de Aula y Tutoría Centrada en Soluciones");
  prompt.push("* **A. Estrategias de Agrupamiento Formativo en Clase:** [Instrucciones concretas para el profesor sobre cómo conformar parejas y tríos de trabajo escolar, vinculando a alumnos con menor integración junto a referentes prosociales y pares puente con afinidad].");
  prompt.push("* **B. Guía para la Charla de Tutoría Positiva:** [3 preguntas reflexivas y amables que el tutor o psicólogo puede plantear en una conversación cercana de 5 minutos, orientadas a recursos personales y metas de mejora].");
  prompt.push("* **C. Pautas Constructivas para el Diálogo con Familias:** [Cómo comunicar la situación relacional a los padres de familia con lenguaje positivo, sin alarmismos, enfocado en el crecimiento social del estudiante].");
  prompt.push("");
  prompt.push("## ANEXOS");
  prompt.push("");
  prompt.push("**Anexo 1. Mapeo de Redes Sociométricas: Diana Concéntrica (ARS)**");
  prompt.push("*(Estructuración concéntrica de centralidad: Núcleo = Referentes Prosociales y Articuladores; Anillo Medio = Conectados; Anillo Periférico = Menor visibilidad o demanda de apoyo).*");
  prompt.push("");
  prompt.push("**Anexo 2. Tabla de Clasificación Sociométrica y Semáforo de Acompañamiento (N=" + metricas.estudiantesLista.length + ")**");
  prompt.push("| Estudiante | Rol Sociométrico | Estatus Coie-Dodge | Pref. Social (SP) | Imp. Social (SI) | Reciprocidad | Semáforo de Acompañamiento |");
  prompt.push("| :--- | :--- | :--- | :--- | :--- | :--- | :--- |");
  for (var k = 0; k < metricas.estudiantesLista.length; k++) {
    var estItem = metricas.estudiantesLista[k];
    var semaforoTxt = estItem.nivelRiesgo === 'Roja' ? '🔴 Prioritario' : (estItem.nivelRiesgo === 'Naranja' ? '🟠 Cercano' : (estItem.nivelRiesgo === 'Amarilla' ? '🟡 Focalizado' : '🟢 Favorable'));
    prompt.push("| " + estItem.nombre + " | " + estItem.rolSociometrico + " | " + estItem.statusCoieDodge + " | " + estItem.preferenciaSocial + " | " + estItem.impactoSocial + " | " + estItem.tasaReciprocidad + "% | " + semaforoTxt + " |");
  }

  return prompt.join("\n");
}

// ============================================================================
// 4. CONECTOR CON GOOGLE GEMINI API (HTTP URLFETCHAPP)
// ============================================================================

/**
 * Descubre dinámicamente qué modelos de texto soportan generateContent en la cuenta/clave del usuario.
 */
function descubrirModelosGeminiDisponibles(apiKey) {
  var url = 'https://generativelanguage.googleapis.com/v1beta/models?key=' + apiKey;
  try {
    var resp = UrlFetchApp.fetch(url, { method: 'get', muteHttpExceptions: true });
    if (resp.getResponseCode() === 200) {
      var data = JSON.parse(resp.getContentText());
      if (data.models && data.models.length) {
        var compatibles = data.models
          .filter(function(m) {
            var methods = m.supportedGenerationMethods || [];
            return methods.indexOf('generateContent') !== -1;
          })
          .map(function(m) {
            return m.name.replace(/^models\//, '');
          })
          .filter(function(name) {
            return !name.match(/(image|video|tts|audio|embedding|bison|gecko|aqa)/i);
          });
        if (compatibles.length > 0) {
          Logger.log('Modelos descubiertos dinámicamente en la cuenta: ' + compatibles.join(', '));
          return compatibles;
        }
      }
    }
  } catch (e) {
    Logger.log('Error descubriendo modelos: ' + e.message);
  }
  return null;
}

/**
 * Invoca la API de Gemini vía UrlFetchApp con fallback de modelos, descubrimiento dinámico y control de errores.
 */
function ejecutarLlamadaGemini(promptText, apiKeyOpcional) {
  var apiKey = apiKeyOpcional || getGeminiApiKey();
  if (!apiKey) {
    throw new Error('No se encontró una API Key de Gemini. Por favor configúrala en el panel de Ajustes.');
  }

  // Descubrir modelos activos en tiempo real desde la API de Google
  var descubiertos = descubrirModelosGeminiDisponibles(apiKey);

  var modelosPrioritarios = [
    'gemini-3.5-flash-lite',
    'gemini-3.8-flash',
    'gemini-3.5-flash',
    'gemini-3.1-flash-lite',
    'gemini-flash'
  ];

  var listaModelos = [];
  if (descubiertos && descubiertos.length > 0) {
    // Si la API devolvió la lista oficial de la cuenta, usarla priorizando flash
    var flashDescubiertos = descubiertos.filter(function(m) { return m.indexOf('flash') !== -1; });
    var proDescubiertos = descubiertos.filter(function(m) { return m.indexOf('flash') === -1; });
    listaModelos = flashDescubiertos.concat(proDescubiertos);
  } else {
    listaModelos = modelosPrioritarios;
  }

  // Asegurar que no haya duplicados
  var modelos = Array.from(new Set(listaModelos));
  var historialErrores = [];

  for (var m = 0; m < modelos.length; m++) {
    var modelo = modelos[m];
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent?key=' + apiKey;

    var payload = {
      contents: [
        {
          role: 'user',
          parts: [
            { text: promptText }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        topP: 0.95,
        maxOutputTokens: 8192
      }
    };

    var options = {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };

    // Intentar hasta 2 veces por modelo ante picos de demanda 503 o 429
    var maxIntentos = 2;
    for (var intento = 1; intento <= maxIntentos; intento++) {
      try {
        var response = UrlFetchApp.fetch(url, options);
        var statusCode = response.getResponseCode();
        var responseText = response.getContentText();

        if (statusCode === 200) {
          var resObj = JSON.parse(responseText);
          if (resObj.candidates && resObj.candidates.length && resObj.candidates[0].content) {
            Logger.log('✅ Informe generado exitosamente con el modelo: ' + modelo);
            return resObj.candidates[0].content.parts.map(function(p) { return p.text; }).join('\n');
          }
        }

        var errDetalle = '';
        try {
          var jErr = JSON.parse(responseText);
          errDetalle = (jErr.error && jErr.error.message) ? jErr.error.message : responseText;
        } catch (e) {
          errDetalle = responseText;
        }

        if (statusCode === 503 || statusCode === 429) {
          Logger.log('Aviso: Modelo ' + modelo + ' devolvió HTTP ' + statusCode + ' (intento ' + intento + '). Reintentando...');
          if (intento < maxIntentos) {
            // Espera de backoff antes de reintentar
            Utilities.sleep(3000 * intento);
            continue;
          } else {
            historialErrores.push(modelo + ' (HTTP ' + statusCode + ': ' + errDetalle + ')');
            break;
          }
        } else if (statusCode === 404) {
          Logger.log('Aviso: Modelo ' + modelo + ' no disponible (404). Pasando al siguiente modelo.');
          historialErrores.push(modelo + ' (HTTP 404 no disponible)');
          break;
        } else {
          Logger.log('Error en ' + modelo + ' (HTTP ' + statusCode + '): ' + errDetalle);
          historialErrores.push(modelo + ' (HTTP ' + statusCode + ': ' + errDetalle + ')');
          break;
        }
      } catch (ex) {
        Logger.log('Excepción en ' + modelo + ': ' + ex.message);
        if (intento < maxIntentos) {
          Utilities.sleep(2000);
          continue;
        } else {
          historialErrores.push(modelo + ' (Excepción: ' + ex.message + ')');
          break;
        }
      }
    }
  }

  throw new Error('Todos los modelos de Gemini evaluados fallaron. Detalle por modelo:\n' + historialErrores.join('\n'));
}

// ============================================================================
// 5. EXPORTACIÓN A GOOGLE DOCS INSTITUCIONAL (CBSC)
// ============================================================================

/**
 * Convierte el informe Markdown en un documento oficial de Google Docs
 * con membrete institucional, ficha técnica, tablas formateadas y el Sociograma visual incrustado en Anexo 1.
 */
function generarInformeGoogleDoc(nombreCurso, markdownText, folderIdOpcional, imagenSociogramaBase64, cursoIdOpcional, versionManual) {
  var folderId = folderIdOpcional || obtenerConfiguracionActual().idCarpetaDrive;
  var folder = DriveApp.getFolderById(folderId);

  var cursoId = cursoIdOpcional || extraerIdentificadorCurso(nombreCurso);
  var estados = obtenerEstadoCursosHITL();
  var estadoCurso = estados[cursoId] || { versiones: [], etapasCompletadas: {} };
  var versionNum = versionManual || ((estadoCurso.versiones && estadoCurso.versiones.length > 0) ? (estadoCurso.versiones.length + 1) : 1);

  var fechaStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "yyyyMMdd");
  var tituloDoc = "CBSC - Informe de Diagnóstico Sociométrico - " + nombreCurso + " - " + fechaStr + " (v" + versionNum + ")";

  var doc = DocumentApp.create(tituloDoc);
  var body = doc.getBody();

  // Márgenes estándar de informe institucional (2 cm = 56.7 puntos)
  body.setMarginTop(56.7);
  body.setMarginBottom(56.7);
  body.setMarginLeft(56.7);
  body.setMarginRight(56.7);

  // Mover archivo a la carpeta destino de Drive
  var file = DriveApp.getFileById(doc.getId());
  folder.addFile(file);
  DriveApp.getRootFolder().removeFile(file);

  // Encabezado Superior de Página
  var header = doc.addHeader();
  var headP = header.appendParagraph("COLEGIO BRITÁNICO SANTA CRUZ | DEPARTAMENTO DE PSICOLOGÍA Y CONVIVENCIA ESCOLAR");
  headP.setFontFamily("Arial").setFontSize(8.5).setForegroundColor("#64748B").setAlignment(DocumentApp.HorizontalAlignment.RIGHT);

  // Título Principal
  var titP = body.appendParagraph("INFORME DE DIAGNÓSTICO SOCIOMÉTRICO INTEGRAL (v" + versionNum + ")");
  titP.setFontFamily("Arial").setFontSize(18).setBold(true).setForegroundColor(CONFIG_CONVIVENCIA.COLORES.NAVY);
  titP.setSpacingAfter(3);

  var subP = body.appendParagraph("Dinámicas de Convivencia, Clima de Aula y Análisis de Redes Sociales (ARS) — " + nombreCurso);
  subP.setFontFamily("Arial").setFontSize(11.5).setBold(true).setForegroundColor(CONFIG_CONVIVENCIA.COLORES.DORADO);
  subP.setSpacingAfter(10);

  // Ficha Técnica Institucional (Metadatos)
  var fechaLegible = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");
  var fichaData = [
    ["INSTITUCIÓN", "Colegio Británico Santa Cruz (CBSC)", "GESTIÓN", cbscConvAnioActivo_()],
    ["CURSO EVALUADO", nombreCurso, "FECHA EMISIÓN", fechaLegible],
    ["MARCO METODOLÓGICO", "Análisis de Redes Sociales (ARS) + Modelo Coie & Dodge (1982)", "VERSIÓN INFORME", "v" + versionNum + " (Oficial)"]
  ];
  var fichaTable = body.appendTable(fichaData);
  fichaTable.setBorderColor("#CBD5E1");
  fichaTable.setBorderWidth(1);
  for (var fr = 0; fr < fichaTable.getNumRows(); fr++) {
    var fRow = fichaTable.getRow(fr);
    for (var fc = 0; fc < fRow.getNumCells(); fc++) {
      var fCell = fRow.getCell(fc);
      fCell.setPaddingTop(3);
      fCell.setPaddingBottom(3);
      fCell.setPaddingLeft(6);
      fCell.setPaddingRight(6);
      var fP = fCell.getChild(0).asParagraph();
      fP.setFontFamily("Arial").setFontSize(8);
      if (fc % 2 === 0) {
        fCell.setBackgroundColor("#F1F5F9");
        fP.setBold(true).setForegroundColor(CONFIG_CONVIVENCIA.COLORES.NAVY);
      } else {
        fCell.setBackgroundColor("#FFFFFF");
        fP.setForegroundColor("#334155");
      }
    }
  }
  body.appendParagraph("").setSpacingAfter(4);

  // Recuadro Institucional de Deslinde Ético-Pedagógico
  var avisoData = [[
    "🛡️ AVISO ÉTICO Y DELIMITACIÓN PEDAGÓGICA INSTITUCIONAL:\n" +
    "El presente informe es un screening psicoeducativo de aula para el mapeo preventivo de dinámicas relacionales y cohesión grupal. NO constituye un diagnóstico clínico, individual ni médico. Sus métricas y orientaciones están destinadas exclusivamente al equipo directivo, docentes tutores y departamento de psicología escolar para orientar la labor de tutoría, la conformación formativa de grupos de aprendizaje y el cuidado de la convivencia."
  ]];
  var avisoTable = body.appendTable(avisoData);
  avisoTable.setBorderColor("#BAE6FD");
  avisoTable.setBorderWidth(1.2);
  var avCell = avisoTable.getRow(0).getCell(0);
  avCell.setBackgroundColor("#F0F9FF");
  avCell.setPaddingTop(5);
  avCell.setPaddingBottom(5);
  avCell.setPaddingLeft(8);
  avCell.setPaddingRight(8);
  var avP = avCell.getChild(0).asParagraph();
  avP.setFontFamily("Arial").setFontSize(8).setForegroundColor("#0369A1");
  avP.setLineSpacing(1.15);
  body.appendParagraph("").setSpacingAfter(8);

  // Procesar bloques de Markdown
  var lineas = markdownText.split("\n");
  var inTable = false;
  var tableRows = [];
  var imagenSociogramaInsertada = false;

  for (var i = 0; i < lineas.length; i++) {
    var linea = lineas[i].trim();

    // Detección de tablas markdown
    if (linea.indexOf("|") === 0 && linea.lastIndexOf("|") === linea.length - 1) {
      if (linea.indexOf("---") !== -1) {
        continue;
      }
      inTable = true;
      var celdas = linea.split("|").slice(1, -1).map(function(c) { return c.trim(); });
      tableRows.push(celdas);
      continue;
    } else {
      if (inTable && tableRows.length > 0) {
        insertarTablaDoc(body, tableRows);
        tableRows = [];
        inTable = false;
      }
    }

    if (!linea) {
      continue;
    }

    // Encabezados
    if (linea.indexOf("# ") === 0 && linea.indexOf("## ") !== 0) {
      continue;
    } else if (linea.indexOf("## ") === 0) {
      var h2Text = linea.replace(/^##\s+/, "");
      var p2 = body.appendParagraph(h2Text);
      p2.setFontFamily("Arial").setFontSize(13).setBold(true).setForegroundColor(CONFIG_CONVIVENCIA.COLORES.NAVY);
      p2.setSpacingBefore(14);
      p2.setSpacingAfter(6);
    } else if (linea.indexOf("### ") === 0) {
      var h3Text = linea.replace(/^###\s+/, "");
      var p3 = body.appendParagraph(h3Text);
      p3.setFontFamily("Arial").setFontSize(11).setBold(true).setForegroundColor("#1E293B");
      p3.setSpacingBefore(9);
      p3.setSpacingAfter(4);
    } else if (linea.indexOf("* ") === 0 || linea.indexOf("- ") === 0) {
      var liText = linea.replace(/^[\*\-]\s+/, "");
      var pLi = body.appendListItem("");
      aplicarFormatoMarkdownAParrafo(pLi, liText);
      pLi.setGlyphType(DocumentApp.GlyphType.BULLET);
      pLi.setSpacingAfter(3);
    } else {
      // Detección del bloque Anexo 1 para incrustar el Sociograma
      var esAnexo1 = (linea.toLowerCase().indexOf("anexo 1") !== -1 && linea.toLowerCase().indexOf("sociograma") !== -1);
      
      var pNorm = body.appendParagraph("");
      aplicarFormatoMarkdownAParrafo(pNorm, linea);
      pNorm.setSpacingAfter(5);

      if (esAnexo1 && imagenSociogramaBase64 && !imagenSociogramaInsertada) {
        insertarImagenSociograma(body, imagenSociogramaBase64);
        imagenSociogramaInsertada = true;
      }
    }
  }

  // Si quedó una tabla pendiente al final
  if (inTable && tableRows.length > 0) {
    insertarTablaDoc(body, tableRows);
  }

  // Si el sociograma no fue insertado porque no se encontró el texto exacto de Anexo 1, se adjunta al final
  if (imagenSociogramaBase64 && !imagenSociogramaInsertada) {
    var pAnexoFinal = body.appendParagraph("Anexo 1. Mapeo de Redes Sociométricas: Diana Concéntrica (ARS)");
    pAnexoFinal.setFontFamily("Arial").setFontSize(12).setBold(true).setForegroundColor(CONFIG_CONVIVENCIA.COLORES.NAVY);
    pAnexoFinal.setSpacingBefore(14).setSpacingAfter(6);
    insertarImagenSociograma(body, imagenSociogramaBase64);
  }

  doc.saveAndClose();

  var versionInfo = {
    version: versionNum,
    docId: doc.getId(),
    docUrl: doc.getUrl(),
    fecha: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm"),
    nombre: tituloDoc
  };

  if (!estadoCurso.versiones) estadoCurso.versiones = [];
  estadoCurso.versiones.push(versionInfo);
  estadoCurso.ultimoDoc = versionInfo;
  if (!estadoCurso.etapasCompletadas) estadoCurso.etapasCompletadas = {};
  estadoCurso.etapasCompletadas[1] = true;
  estadoCurso.etapasCompletadas[2] = true;
  estadoCurso.etapasCompletadas[3] = true;
  estadoCurso.etapasCompletadas[4] = true;
  estadoCurso.etapaActual = 4;
  estadoCurso.ultimaModificacion = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm");
  estados[cursoId] = estadoCurso;
  
  var props = PropertiesService.getScriptProperties();
  props.setProperty(CLAVE_ESTADO_HITL, JSON.stringify(estados));

  return {
    docId: doc.getId(),
    docUrl: doc.getUrl(),
    nombre: tituloDoc,
    version: versionNum,
    versiones: estadoCurso.versiones
  };
}

/**
 * Inserta la imagen del Sociograma en el documento con formato centrado,
 * pie de figura e interpretación de la diana concéntrica.
 */
function insertarImagenSociograma(body, imagenSociogramaBase64) {
  try {
    var bytes = Utilities.base64Decode(imagenSociogramaBase64);
    var blob = Utilities.newBlob(bytes, 'image/png', 'Sociograma_Diana_ARS.png');
    var img = body.appendImage(blob);
    img.setWidth(490);
    img.setHeight(455);
    img.getParent().asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);

    var caption = body.appendParagraph("Figura 1. Diana Sociométrica de Posiciones Coie & Dodge (1982) y Mapeo Estructural ARS — Generado por el Sistema de Convivencia Escolar CBSC.");
    caption.setFontFamily("Arial").setFontSize(8.5).setItalic(true).setForegroundColor("#64748B")
           .setAlignment(DocumentApp.HorizontalAlignment.CENTER).setSpacingAfter(10);

    // Guía de Lectura Pedagógica y de Acompañamiento
    var guiaData = [
       ["ZONA CONCÉNTRICA", "CRITERIO DE RED (ARS) Y MODELO FORMATIVO", "ORIENTACIÓN PEDAGÓGICA Y TUTORÍA"],
       ["⭐ Núcleo Central", "Referentes Prosociales (SP alto) y Nodos Puente de alta articulación.", "Potenciar como promotores de convivencia y tutores de aprendizaje entre pares."],
       ["🤝 Anillo Medio", "Alumnado integrado con reciprocidad activa y lazos fluidos.", "Fortalecer la cohesión general y promover dinámicas de aula heterogéneas."],
       ["🌱 Anillo Periférico", "Estudiantes con baja visibilidad o foco de fricción relacional.", "Acompañamiento prioritario en aula, dinámicas de acogida y conformación guiada de equipos."]
     ];
    var guiaTable = body.appendTable(guiaData);
    guiaTable.setBorderColor("#E2E8F0");
    guiaTable.setBorderWidth(1);
    for (var gr = 0; gr < guiaTable.getNumRows(); gr++) {
      var gRow = guiaTable.getRow(gr);
      for (var gc = 0; gc < gRow.getNumCells(); gc++) {
        var gCell = gRow.getCell(gc);
        gCell.setPaddingTop(3);
        gCell.setPaddingBottom(3);
        gCell.setPaddingLeft(5);
        gCell.setPaddingRight(5);
        var gP = gCell.getChild(0).asParagraph();
        gP.setFontFamily("Arial").setFontSize(8);
        if (gr === 0) {
          gCell.setBackgroundColor(CONFIG_CONVIVENCIA.COLORES.NAVY);
          gP.setBold(true).setForegroundColor("#FFFFFF");
        } else {
          gCell.setBackgroundColor(gr % 2 === 0 ? "#F8FAFC" : "#FFFFFF");
          gP.setForegroundColor("#334155");
          if (gc === 0) gP.setBold(true);
        }
      }
    }
    body.appendParagraph("").setSpacingAfter(8);
  } catch (e) {
    Logger.log("Error al insertar imagen del sociograma: " + e.toString());
  }
}

/**
 * Aplica estilos y resalta texto en negrita dentro de un párrafo o elemento de lista.
 */
function aplicarFormatoMarkdownAParrafo(p, textoOriginal) {
  if (!textoOriginal) return;

  // Citas o testimonios (> texto)
  if (textoOriginal.indexOf("> ") === 0 || textoOriginal.indexOf(">") === 0) {
    var cita = textoOriginal.replace(/^>\s*/, "");
    p.setText(cita);
    p.setFontFamily("Arial").setFontSize(9).setItalic(true).setForegroundColor("#475569");
    p.setIndentStart(20);
    p.setSpacingBefore(2);
    p.setSpacingAfter(4);
    return;
  }

  // Parseo de negritas **texto**
  var textoLimpio = "";
  var rangosBold = [];
  var regex = /\*\*(.*?)\*\*/g;
  var lastIdx = 0;
  var match;

  while ((match = regex.exec(textoOriginal)) !== null) {
    textoLimpio += textoOriginal.substring(lastIdx, match.index);
    var startBold = textoLimpio.length;
    textoLimpio += match[1];
    var endBold = textoLimpio.length - 1;
    rangosBold.push({ start: startBold, end: endBold });
    lastIdx = regex.lastIndex;
  }
  textoLimpio += textoOriginal.substring(lastIdx);

  p.setText(textoLimpio);
  p.setFontFamily("Arial").setFontSize(10).setForegroundColor("#1E293B");
  p.setSpacingAfter(4);
  p.setLineSpacing(1.15);

  var tObj = p.editAsText();
  for (var b = 0; b < rangosBold.length; b++) {
    if (rangosBold[b].start <= rangosBold[b].end) {
      tObj.setBold(rangosBold[b].start, rangosBold[b].end, true);
    }
  }
}

function insertarTablaDoc(body, rows) {
  if (!rows || !rows.length) return;

  var docTable = body.appendTable(rows);
  docTable.setBorderColor("#CBD5E1");
  docTable.setBorderWidth(1);

  // Formato a la fila de cabecera
  var headerRow = docTable.getRow(0);
  for (var c = 0; c < headerRow.getNumCells(); c++) {
    var cell = headerRow.getCell(c);
    cell.setBackgroundColor(CONFIG_CONVIVENCIA.COLORES.NAVY);
    cell.setPaddingTop(5);
    cell.setPaddingBottom(5);
    cell.setPaddingLeft(6);
    cell.setPaddingRight(6);
    var par = cell.getChild(0).asParagraph();
    par.setFontFamily("Arial").setFontSize(8.5).setBold(true).setForegroundColor("#FFFFFF");
    par.setText(par.getText().replace(/\*\*/g, ''));
  }

  // Formato a las filas de datos
  for (var r = 1; r < docTable.getNumRows(); r++) {
    var row = docTable.getRow(r);
    var bg = (r % 2 === 0) ? "#F8FAFC" : "#FFFFFF";
    for (var col = 0; col < row.getNumCells(); col++) {
      var cData = row.getCell(col);
      cData.setBackgroundColor(bg);
      cData.setPaddingTop(4);
      cData.setPaddingBottom(4);
      cData.setPaddingLeft(6);
      cData.setPaddingRight(6);
      var pData = cData.getChild(0).asParagraph();
      var rawTxt = pData.getText();
      
      aplicarFormatoMarkdownAParrafo(pData, rawTxt);
      pData.setFontSize(8);

      // Resaltado de riesgo visual
      if (rawTxt.indexOf("🔴") !== -1 || rawTxt.indexOf("ALERTA ROJA") !== -1 || rawTxt.trim() === "Roja") {
        cData.setBackgroundColor("#FEE2E2");
      } else if (rawTxt.indexOf("🟠") !== -1 || rawTxt.indexOf("ALERTA NARANJA") !== -1 || rawTxt.trim() === "Naranja") {
        cData.setBackgroundColor("#FFEDD5");
      } else if (rawTxt.indexOf("🟡") !== -1 || rawTxt.indexOf("ALERTA AMARILLA") !== -1 || rawTxt.trim() === "Amarilla") {
        cData.setBackgroundColor("#FEF9C3");
      } else if (rawTxt.indexOf("🟢") !== -1 || rawTxt.trim() === "Bajo") {
        cData.setBackgroundColor("#ECFDF5");
      }
    }
  }

  body.appendParagraph("").setSpacingAfter(4);
}

// ============================================================================
// 6. INTEGRACIÓN EN LA BASE DE DATOS DE TRAZABILIDAD HOLÍSTICA
// ============================================================================

/**
 * Vuelca los indicadores sociométricos de cada estudiante en la hoja maestra
 * para cruzarlos con el Sistema de Trazabilidad Holística.
 */
function integrarEnBaseDatosHolistica(cursoId, nombreCurso, metricas, idHojaDestinoOpcional) {
  var config = obtenerConfiguracionActual();
  var ssId = (typeof idHojaDestinoOpcional === 'string' && idHojaDestinoOpcional.trim()) ? idHojaDestinoOpcional.trim() : (config.idHojaTrazabilidad || '');

  var ss;
  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (errOpen) {
      Logger.log("Aviso: no se pudo abrir por ssId '" + ssId + "': " + errOpen.toString() + ". Usando hoja activa.");
      ss = SpreadsheetApp.getActiveSpreadsheet();
    }
  } else {
    // Si no está configurada, usar la hoja activa actual
    ss = SpreadsheetApp.getActiveSpreadsheet();
  }

  var nombrePestana = CONFIG_CONVIVENCIA.NOMBRE_PESTANA_BD;
  var hoja = ss.getSheetByName(nombrePestana);
  if (!hoja) {
    hoja = ss.insertSheet(nombrePestana);
  }

  // Encabezados enriquecidos con topología relacional y versionado
  var encabezados = [
    'ID_CURSO', 'CURSO', 'NOMBRE_ESTUDIANTE', 'SEXO', 'EDAD', 'ANIMO_ESTRELLAS',
    'VOTOS_TAREA', 'VOTOS_SOCIAL', 'VOTOS_AFINIDAD', 'VOTOS_RECHAZO',
    'Z_POS', 'Z_NEG', 'PREFERENCIA_SP', 'IMPACTO_SI', 'STATUS_COIE_DODGE',
    'TASA_RECIPROCIDAD', 'ACIERTO_PERCEPCION',
    'ROL_SOCIOMETRICO', 'ESTATUS_RED', 'NIVEL_RIESGO', 'JUSTIFICACION_CLINICA',
    'FECHA_EVALUACION', 'ESTADO_INFORME',
    'VERSION_INFORME', 'URL_INFORME_DOC',
    'NOMINACIONES_TAREA_STR', 'NOMINACIONES_SOCIAL_STR', 'RECHAZOS_RECIBIDOS_STR',
    'PARES_RECIPROCOS_STR', 'DETALLE_RED_JSON'
  ];

  if (hoja.getMaxColumns() < encabezados.length) {
    hoja.insertColumnsAfter(hoja.getMaxColumns(), encabezados.length - hoja.getMaxColumns());
  }
  hoja.getRange(1, 1, 1, encabezados.length).setValues([encabezados])
    .setBackground(CONFIG_CONVIVENCIA.COLORES.NAVY)
    .setFontColor('#FFFFFF')
    .setFontWeight('bold');
  hoja.setFrozenRows(1);

  // Pre-computar mapa de nominaciones recibidas y reciprocidad diádica
  var mapaEst = metricas.mapaEstudiantes || {};
  if (Object.keys(mapaEst).length === 0 && metricas.estudiantesLista) {
    metricas.estudiantesLista.forEach(function(e) {
      if (e && e.norm) mapaEst[e.norm] = e;
    });
  }

  var nominacionesRecibidas = {};
  var reciprocosMapa = {};

  for (var kNorm in mapaEst) {
    nominacionesRecibidas[kNorm] = { tarea: [], social: [], afinidad: [], rechazo: [] };
    reciprocosMapa[kNorm] = [];
  }

  for (var kNormVotante in mapaEst) {
    var vObj = mapaEst[kNormVotante];
    var vNombre = vObj.nombre;

    (vObj.emisionesTarea || []).forEach(function(dest) {
      if (!nominacionesRecibidas[dest]) nominacionesRecibidas[dest] = { tarea: [], social: [], afinidad: [], rechazo: [] };
      if (nominacionesRecibidas[dest].tarea.indexOf(vNombre) === -1) {
        nominacionesRecibidas[dest].tarea.push(vNombre);
      }
    });
    (vObj.emisionesSocial || []).forEach(function(dest) {
      if (!nominacionesRecibidas[dest]) nominacionesRecibidas[dest] = { tarea: [], social: [], afinidad: [], rechazo: [] };
      if (nominacionesRecibidas[dest].social.indexOf(vNombre) === -1) {
        nominacionesRecibidas[dest].social.push(vNombre);
      }
    });
    (vObj.emisionesAfinidad || []).forEach(function(dest) {
      if (!nominacionesRecibidas[dest]) nominacionesRecibidas[dest] = { tarea: [], social: [], afinidad: [], rechazo: [] };
      if (nominacionesRecibidas[dest].afinidad.indexOf(vNombre) === -1) {
        nominacionesRecibidas[dest].afinidad.push(vNombre);
      }
    });
    if (vObj.emisionRechazo) {
      var destR = vObj.emisionRechazo;
      if (!nominacionesRecibidas[destR]) nominacionesRecibidas[destR] = { tarea: [], social: [], afinidad: [], rechazo: [] };
      if (nominacionesRecibidas[destR].rechazo.indexOf(vNombre) === -1) {
        nominacionesRecibidas[destR].rechazo.push(vNombre);
      }
    }
  }

  for (var kNormA in mapaEst) {
    var objA = mapaEst[kNormA];
    var emitidasA = [].concat(objA.emisionesTarea || [], objA.emisionesSocial || [], objA.emisionesAfinidad || []);
    for (var a = 0; a < emitidasA.length; a++) {
      var destB = emitidasA[a];
      var objB = mapaEst[destB];
      if (objB) {
        var emitidasB = [].concat(objB.emisionesTarea || [], objB.emisionesSocial || [], objB.emisionesAfinidad || []);
        if (emitidasB.indexOf(kNormA) !== -1) {
          if (!reciprocosMapa[kNormA]) reciprocosMapa[kNormA] = [];
          if (reciprocosMapa[kNormA].indexOf(objB.nombre) === -1) {
            reciprocosMapa[kNormA].push(objB.nombre);
          }
        }
      }
    }
  }

  // Leer estado HITL del curso para vincular el documento vigente
  var estadosHITL = obtenerEstadoCursosHITL();
  var hitlCurso = estadosHITL[cursoId] || {};
  var docVigente = hitlCurso.ultimoDoc || null;
  var versionDocStr = docVigente ? ('v' + docVigente.version) : 'v1';
  var urlDocStr = docVigente ? docVigente.docUrl : '';

  // Leer registros existentes para actualizar o insertar
  var datosExistentes = hoja.getDataRange().getValues();
  var fechaActual = new Date();
  var nuevasFilas = [];

  // Mapear por clave: CURSO + NOMBRE_ESTUDIANTE
  var mapaFilas = {};
  for (var r = 1; r < datosExistentes.length; r++) {
    var k = datosExistentes[r][0] + '___' + normalizarNombre(datosExistentes[r][2]);
    mapaFilas[k] = r + 1; // Fila 1-indexed
  }

  for (var i = 0; i < metricas.estudiantesLista.length; i++) {
    var est = metricas.estudiantesLista[i];
    var clave = cursoId + '___' + est.norm;
    var nomRec = nominacionesRecibidas[est.norm] || { tarea: [], social: [], afinidad: [], rechazo: [] };
    var recList = reciprocosMapa[est.norm] || [];

    var nomTareaStr = (nomRec.tarea || []).join(', ');
    var nomSocialStr = [].concat(nomRec.social || [], nomRec.afinidad || []).filter(Boolean).join(', ');
    var rechazosStr = (nomRec.rechazo || []).join(', ');
    var reciprocosStr = recList.join(', ');

    var detalleRedObj = {
      elegidoPor: {
        tarea: nomRec.tarea || [],
        social: [].concat(nomRec.social || [], nomRec.afinidad || []).filter(Boolean)
      },
      rechazadoPor: nomRec.rechazo || [],
      eligioA: {
        tarea: (est.emisionesTarea || []).map(function(t) { return (mapaEst[t] ? mapaEst[t].nombre : t); }),
        social: [].concat(
          (est.emisionesSocial || []).map(function(s) { return (mapaEst[s] ? mapaEst[s].nombre : s); }),
          (est.emisionesAfinidad || []).map(function(a) { return (mapaEst[a] ? mapaEst[a].nombre : a); })
        )
      },
      reciprocos: recList,
      metricas: {
        votosTarea: est.votosTarea,
        votosSocial: est.votosSocial,
        votosRechazo: est.votosRechazo,
        sp: est.preferenciaSocial,
        si: est.impactoSocial,
        tasaReciprocidad: est.tasaReciprocidad,
        rol: est.rolSociometrico,
        statusCoie: est.statusCoieDodge,
        estatusRed: est.estatusRed,
        nivelRiesgo: est.nivelRiesgo
      }
    };

    var filaDatos = [
      cursoId,
      nombreCurso,
      est.nombre,
      est.sexo || '',
      est.edad || '',
      est.animo || '',
      est.votosTarea,
      est.votosSocial,
      est.votosAfinidad,
      est.votosRechazo,
      est.zPos,
      est.zNeg,
      est.preferenciaSocial,
      est.impactoSocial,
      est.statusCoieDodge,
      (est.tasaReciprocidad !== undefined ? est.tasaReciprocidad + '%' : '-'),
      (est.aciertoPercepcion !== null && est.aciertoPercepcion !== undefined ? est.aciertoPercepcion + '%' : 'Sin datos'),
      est.rolSociometrico,
      est.estatusRed,
      est.nivelRiesgo,
      est.motivoRiesgo,
      fechaActual,
      'APROBADO_INTEGRADO',
      versionDocStr,
      urlDocStr,
      nomTareaStr,
      nomSocialStr,
      rechazosStr,
      reciprocosStr,
      JSON.stringify(detalleRedObj)
    ];

    if (mapaFilas[clave]) {
      hoja.getRange(mapaFilas[clave], 1, 1, filaDatos.length).setValues([filaDatos]);
    } else {
      nuevasFilas.push(filaDatos);
    }
  }

  if (nuevasFilas.length > 0) {
    hoja.getRange(hoja.getLastRow() + 1, 1, nuevasFilas.length, nuevasFilas[0].length).setValues(nuevasFilas);
  }

  // Marcar etapa 4 como completada en el estado persistido
  guardarEstadoCursoHITL(cursoId, {
    etapasCompletadas: { 1: true, 2: true, 3: true, 4: true },
    etapaActual: 4
  });

  hoja.autoResizeColumns(1, encabezados.length);

  return {
    success: true,
    totalProcesados: metricas.estudiantesLista.length,
    nuevos: nuevasFilas.length,
    actualizados: metricas.estudiantesLista.length - nuevasFilas.length,
    hojaUrl: ss.getUrl()
  };
}

/**
 * Endpoint para obtener el directorio consolidado de estudiantes de Secundaria
 * desde la pestaña BD_CONVIVENCIA_HOLISTICA para el nuevo módulo de búsqueda.
 */
function apiObtenerDirectorioEstudiantes() {
  try {
    var config = obtenerConfiguracionActual();
    var ssId = config.idHojaTrazabilidad;
    var ss = ssId ? SpreadsheetApp.openById(ssId) : SpreadsheetApp.getActiveSpreadsheet();
    var sh = null;
    var sheets = ss.getSheets();
    for (var s = 0; s < sheets.length; s++) {
      if (sheets[s].getName().trim().toUpperCase().replace(/[^A-Z0-9]/g, "") === "BDCONVIVENCIAHOLISTICA") {
        sh = sheets[s];
        break;
      }
    }
    if (!sh) return { success: true, estudiantes: [] };

    var valores = sh.getDataRange().getValues();
    if (!valores || valores.length < 2) return { success: true, estudiantes: [] };

    var headers = valores[0];
    var hMap = {};
    for (var h = 0; h < headers.length; h++) {
      var k = String(headers[h]).trim().toUpperCase().replace(/[^A-Z0-9_]/g, "");
      hMap[k] = h;
    }

    // Auto-detección: Si existen registros que tienen votos pero carecen de nombres de pares o de detalle relacional
    var requiereEnriquecimiento = false;
    for (var chk = 1; chk < valores.length; chk++) {
      var rChk = valores[chk];
      var vr = Number(rChk[hMap['VOTOS_RECHAZO'] !== undefined ? hMap['VOTOS_RECHAZO'] : 9]) || 0;
      var vt = Number(rChk[hMap['VOTOS_TAREA'] !== undefined ? hMap['VOTOS_TAREA'] : 6]) || 0;
      var vs = Number(rChk[hMap['VOTOS_SOCIAL'] !== undefined ? hMap['VOTOS_SOCIAL'] : 7]) || 0;
      var nomT = String(rChk[hMap['NOMINACIONES_TAREA_STR'] !== undefined ? hMap['NOMINACIONES_TAREA_STR'] : 25] || '').trim();
      var nomR = String(rChk[hMap['RECHAZOS_RECIBIDOS_STR'] !== undefined ? hMap['RECHAZOS_RECIBIDOS_STR'] : 27] || '').trim();
      var rawDet = String(rChk[hMap['DETALLE_RED_JSON'] !== undefined ? hMap['DETALLE_RED_JSON'] : 29] || '').trim();

      if ((vr > 0 || vt > 0 || vs > 0) && (!rawDet || (!nomT && !nomR))) {
        requiereEnriquecimiento = true;
        break;
      }
    }

    if (requiereEnriquecimiento) {
      Logger.log("Auto-enriqueciendo lazos y nombres de compañeros en BD_CONVIVENCIA_HOLISTICA...");
      sincronizarTodosLosCursosEnLote();
      valores = sh.getDataRange().getValues();
    }

    var estudiantes = [];
    for (var r = 1; r < valores.length; r++) {
      var row = valores[r];
      var nombre = row[hMap['NOMBRE_ESTUDIANTE'] !== undefined ? hMap['NOMBRE_ESTUDIANTE'] : 2];
      if (!nombre) continue;

      var detalleRed = null;
      var rawDetalle = row[hMap['DETALLE_RED_JSON'] !== undefined ? hMap['DETALLE_RED_JSON'] : 29];
      if (rawDetalle) {
        try { detalleRed = JSON.parse(rawDetalle); } catch (e) {}
      }

      estudiantes.push({
        idCurso: row[hMap['ID_CURSO'] !== undefined ? hMap['ID_CURSO'] : 0],
        curso: row[hMap['CURSO'] !== undefined ? hMap['CURSO'] : 1],
        nombre: String(nombre),
        sexo: row[hMap['SEXO'] !== undefined ? hMap['SEXO'] : 3] || '',
        edad: row[hMap['EDAD'] !== undefined ? hMap['EDAD'] : 4] || '',
        animo: row[hMap['ANIMO_ESTRELLAS'] !== undefined ? hMap['ANIMO_ESTRELLAS'] : 5],
        votosTarea: row[hMap['VOTOS_TAREA'] !== undefined ? hMap['VOTOS_TAREA'] : 6] || 0,
        votosSocial: row[hMap['VOTOS_SOCIAL'] !== undefined ? hMap['VOTOS_SOCIAL'] : 7] || 0,
        votosAfinidad: row[hMap['VOTOS_AFINIDAD'] !== undefined ? hMap['VOTOS_AFINIDAD'] : 8] || 0,
        votosRechazo: row[hMap['VOTOS_RECHAZO'] !== undefined ? hMap['VOTOS_RECHAZO'] : 9] || 0,
        zPos: row[hMap['Z_POS'] !== undefined ? hMap['Z_POS'] : 10] || 0,
        zNeg: row[hMap['Z_NEG'] !== undefined ? hMap['Z_NEG'] : 11] || 0,
        sp: row[hMap['PREFERENCIA_SP'] !== undefined ? hMap['PREFERENCIA_SP'] : 12] || 0,
        si: row[hMap['IMPACTO_SI'] !== undefined ? hMap['IMPACTO_SI'] : 13] || 0,
        statusCoieDodge: row[hMap['STATUS_COIE_DODGE'] !== undefined ? hMap['STATUS_COIE_DODGE'] : 14] || 'Promedio',
        tasaReciprocidad: row[hMap['TASA_RECIPROCIDAD'] !== undefined ? hMap['TASA_RECIPROCIDAD'] : 15] || '-',
        aciertoPercepcion: row[hMap['ACIERTO_PERCEPCION'] !== undefined ? hMap['ACIERTO_PERCEPCION'] : 16] || '-',
        rolSociometrico: row[hMap['ROL_SOCIOMETRICO'] !== undefined ? hMap['ROL_SOCIOMETRICO'] : 17] || 'Conectado Social',
        estatusRed: row[hMap['ESTATUS_RED'] !== undefined ? hMap['ESTATUS_RED'] : 18] || 'Medio',
        nivelRiesgo: row[hMap['NIVEL_RIESGO'] !== undefined ? hMap['NIVEL_RIESGO'] : 19] || 'Bajo',
        justificacionClinica: row[hMap['JUSTIFICACION_CLINICA'] !== undefined ? hMap['JUSTIFICACION_CLINICA'] : 20] || '',
        versionInforme: row[hMap['VERSION_INFORME'] !== undefined ? hMap['VERSION_INFORME'] : 23] || 'v1',
        urlDoc: row[hMap['URL_INFORME_DOC'] !== undefined ? hMap['URL_INFORME_DOC'] : 24] || '',
        nominacionesTarea: row[hMap['NOMINACIONES_TAREA_STR'] !== undefined ? hMap['NOMINACIONES_TAREA_STR'] : 25] || '',
        nominacionesSocial: row[hMap['NOMINACIONES_SOCIAL_STR'] !== undefined ? hMap['NOMINACIONES_SOCIAL_STR'] : 26] || '',
        rechazosRecibidos: row[hMap['RECHAZOS_RECIBIDOS_STR'] !== undefined ? hMap['RECHAZOS_RECIBIDOS_STR'] : 27] || '',
        paresReciprocos: row[hMap['PARES_RECIPROCOS_STR'] !== undefined ? hMap['PARES_RECIPROCOS_STR'] : 28] || '',
        detalleRed: detalleRed
      });
    }

    var payload = { success: true, estudiantes: estudiantes };
    return JSON.parse(JSON.stringify(payload));
  } catch (e) {
    Logger.log("Error en apiObtenerDirectorioEstudiantes: " + e.toString());
    return { success: false, error: e.toString() };
  }
}

/**
 * Sincroniza en lote todos los cursos que tienen respuestas en Drive hacia BD_CONVIVENCIA_HOLISTICA.
 */
function sincronizarTodosLosCursosEnLote() {
  var scan = escanearCarpetasConvivencia();
  var cursos = scan.cursos || [];
  var procesados = 0;
  var totalNuevos = 0;
  var totalActualizados = 0;
  var cursosProcesadosNombres = [];

  for (var i = 0; i < cursos.length; i++) {
    var c = cursos[i];
    if (c.hojaRespuestas && typeof c.numRespuestas === 'number' && c.numRespuestas > 0) {
      try {
        var ssRespSync = SpreadsheetApp.openById(c.hojaRespuestas.id);
        var valsSync = ssRespSync.getSheets()[0].getDataRange().getValues();
        var metricas = procesarDatasetSociometrico(valsSync, c.curso || c.nombreLegible);
        var res = integrarEnBaseDatosHolistica(c.curso, c.nombreLegible, metricas, null);
        totalNuevos += res.nuevos;
        totalActualizados += res.actualizados;
        procesados++;
        cursosProcesadosNombres.push(c.nombreLegible);
      } catch (e) {
        Logger.log("Error sincronizando curso " + c.curso + ": " + e.toString());
      }
    }
  }

  return {
    success: true,
    cursosProcesados: procesados,
    cursosNombres: cursosProcesadosNombres,
    nuevos: totalNuevos,
    actualizados: totalActualizados
  };
}

// ============================================================================
// 7. DIFUSIÓN MULTICANAL DE CUESTIONARIOS (WHATSAPP, CORREO GRUPAL Y CLASSROOM)
// ============================================================================

var CBSC_BRIDGE_CLASSROOM_URL_ = 'https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec';
var CBSC_SS_ID_CLASSROOM_ = 'TU_GOOGLE_ID_AQUI';
var CBSC_SS_ID_PADRON_ = 'TU_GOOGLE_ID_AQUI';

/**
 * Extrae metadatos normalizados (grado, paralelo, turno, nivel) de un curso sociométrico.
 */
function extraerMetaCursoSociometria_(cursoId, nombreCurso) {
  var raw = (String(cursoId || '') + ' ' + String(nombreCurso || ''))
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

  var grado = '';
  var paralelo = '';
  var turno = '';
  var nivel = 'SECUNDARIA';

  if (raw.indexOf('PRIM') !== -1) nivel = 'PRIMARIA';
  else if (raw.indexOf('INI') !== -1 || raw.indexOf('KINDER') !== -1) nivel = 'INICIAL';

  if (raw.indexOf('TM') !== -1 || raw.indexOf('MANANA') !== -1) turno = 'MAÑANA';
  else if (raw.indexOf('TT') !== -1 || raw.indexOf('TARDE') !== -1) turno = 'TARDE';

  var mCod = String(cursoId || '').toUpperCase().match(/SEC_([1-6])([A-D])_(TM|TT)/);
  if (mCod) {
    grado = mCod[1];
    paralelo = mCod[2];
    turno = (mCod[3] === 'TM') ? 'MAÑANA' : 'TARDE';
  } else {
    var mGrado = raw.match(/\b([1-6])\s*(?:RO|DO|ER|TO|MO|VO|º|°)?\s*([A-D])\b/);
    if (mGrado) {
      grado = mGrado[1];
      paralelo = mGrado[2];
    } else {
      var mG = raw.match(/\b([1-6])\s*(?:RO|DO|ER|TO|MO|VO|º|°)\b/);
      if (mG) grado = mG[1];
      var mP = raw.match(/\bPARALELO\s*([A-D])\b/) || raw.match(/\s([A-D])(?:\s|$)/);
      if (mP) paralelo = mP[1];
    }
  }
  if (paralelo === 'D') {
    paralelo = 'A';
    turno = 'TARDE';
  }

  var ordMap = { '1': '1ro', '2': '2do', '3': '3ro', '4': '4to', '5': '5to', '6': '6to' };
  var gradoOrd = ordMap[grado] || (grado ? grado + 'º' : '');

  return {
    grado: grado,
    gradoOrd: gradoOrd,
    paralelo: paralelo,
    turno: turno,
    nivel: nivel,
    etiqueta: (gradoOrd && paralelo) ? (gradoOrd + ' ' + paralelo) : (nombreCurso || cursoId)
  };
}

/**
 * Verifica estrictamente si un aula de Google Classroom fue creada en la presente gestión 2026
 * (desde febrero de 2026 en adelante), descartando aulas de gestiones pasadas (2020-2025).
 */
function cbscConvAnioActivo_() {
  return (typeof CBSC_ObtenerGestionActiva === 'function') ? CBSC_ObtenerGestionActiva() : '2027';
}

function esAulaGestionActiva_(fechaCreacion, nombreAula, seccionAula) {
  var anioStr = cbscConvAnioActivo_();
  var anioNum = parseInt(anioStr, 10) || 2027;
  var textoCurso = (String(nombreAula || '') + ' ' + String(seccionAula || '')).toUpperCase();
  var aniosCurso = textoCurso.match(/\b(20\d{2})\b/g);
  if (aniosCurso) {
    for (var i = 0; i < aniosCurso.length; i++) {
      if (parseInt(aniosCurso[i], 10) !== anioNum) return false;
    }
  }
  if (fechaCreacion) {
    if (typeof CBSC_EsFechaEnGestionActiva === 'function') {
      return CBSC_EsFechaEnGestionActiva(fechaCreacion, anioStr);
    }
    if (fechaCreacion instanceof Date) {
      if (isNaN(fechaCreacion.getTime())) return false;
      var esUtcMid = (fechaCreacion.getUTCHours() === 0 && fechaCreacion.getUTCMinutes() === 0 && fechaCreacion.getUTCSeconds() === 0);
      var aD = esUtcMid ? fechaCreacion.getUTCFullYear() : fechaCreacion.getFullYear();
      var mD = (esUtcMid ? fechaCreacion.getUTCMonth() : fechaCreacion.getMonth()) + 1;
      return aD === anioNum && mD >= 2 && mD <= 12;
    }
    var s = String(fechaCreacion).trim();
    var mIso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    if (mIso) return parseInt(mIso[1], 10) === anioNum && parseInt(mIso[2], 10) >= 2 && parseInt(mIso[2], 10) <= 12;
    var mLat = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (mLat) return parseInt(mLat[3], 10) === anioNum && parseInt(mLat[2], 10) >= 2 && parseInt(mLat[2], 10) <= 12;
    return s.indexOf(anioStr) !== -1;
  }
  return textoCurso.indexOf(anioStr) !== -1;
}

function esAulaGestion2026_(fechaCreacion, nombreAula, seccionAula) {
  return esAulaGestionActiva_(fechaCreacion, nombreAula, seccionAula);
}

/**
 * Compara si una fila de Classroom corresponde al curso sociométrico objetivo.
 */
function coincideAulaConCursoSociometria_(meta, nombreAula, seccionAula, cursoCol, paraleloCol, nivelCol, turnoCol) {
  if (!meta.grado || !meta.paralelo) return false;

  var combo = (String(nombreAula || '') + ' ' + String(seccionAula || '') + ' ' + String(cursoCol || '') + ' ' + String(paraleloCol || '') + ' ' + String(nivelCol || '') + ' ' + String(turnoCol || ''))
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase();

  // Verificar nivel (si el aula especifica PRIMARIA o INICIAL y buscamos SECUNDARIA, descartar)
  if (meta.nivel === 'SECUNDARIA' && (combo.indexOf('PRIMARIA') !== -1 || combo.indexOf('PRIM ') !== -1 || combo.indexOf('INICIAL') !== -1)) {
    return false;
  }

  // Verificar turno solo si el aula especifica explícitamente el turno opuesto
  if (meta.turno === 'TARDE' && (combo.indexOf('MANANA') !== -1 || /\bTM\b/.test(combo)) && combo.indexOf('TARDE') === -1 && !/\bTT\b/.test(combo)) {
    return false;
  }
  if (meta.turno === 'MAÑANA' && (combo.indexOf('TARDE') !== -1 || /\bTT\b/.test(combo)) && combo.indexOf('MANANA') === -1 && !/\bTM\b/.test(combo)) {
    return false;
  }

  // Si tiene columnas estructuradas de CURSOS_ACTIVOS
  var cLimpio = String(cursoCol || '').replace(/[^1-6]/g, '');
  var pLimpio = String(paraleloCol || '').trim().toUpperCase();
  if (cLimpio && pLimpio && pLimpio !== '-') {
    return (cLimpio === meta.grado && pLimpio === meta.paralelo);
  }

  // Matching léxico sobre nombre + sección del aula
  var regexDirecto = new RegExp('\\b' + meta.grado + '\\s*(?:RO|DO|ER|TO|MO|VO|º|°)?\\s*(?:DE\\s*SECUNDARIA\\s*)?[-–]?\\s*' + meta.paralelo + '\\b', 'i');
  if (regexDirecto.test(combo)) return true;

  var regexGrado = new RegExp('\\b' + meta.grado + '\\s*(?:RO|DO|ER|TO|MO|VO|º|°)\\b', 'i');
  var regexParalelo = new RegExp('(?:\\s|[-–]|PARALELO\\s*)' + meta.paralelo + '(?:\\s|$|[-–])', 'i');
  return (regexGrado.test(combo) && regexParalelo.test(combo));
}

/**
 * Empareja un nombre de estudiante contra el diccionario de cuentas Workspace.
 */
function buscarEmailEnDirectorioWorkspace_(nombreCompleto, directorioWorkspace) {
  if (!nombreCompleto || !directorioWorkspace || directorioWorkspace.length === 0) return '';
  var norm = normalizarNombre(nombreCompleto);
  if (!norm) return '';

  var tokens = norm.split(/\s+/).filter(function(t) { return t.length >= 2; });
  if (tokens.length === 0) return '';

  var mejorEmail = '';
  var mejorPuntaje = 0;

  for (var i = 0; i < directorioWorkspace.length; i++) {
    var u = directorioWorkspace[i];
    if (u.norm === norm) return u.email;

    var coincidencias = 0;
    for (var t = 0; t < tokens.length; t++) {
      if (u.tokens.indexOf(tokens[t]) !== -1) coincidencias++;
    }

    if (coincidencias >= 2) {
      var ratio = coincidencias / Math.max(tokens.length, u.tokens.length);
      if (coincidencias > mejorPuntaje || (coincidencias === mejorPuntaje && ratio > 0.7)) {
        mejorPuntaje = coincidencias;
        mejorEmail = u.email;
      }
    }
  }

  return (mejorPuntaje >= 2) ? mejorEmail : '';
}

/**
 * Formatea de manera legible el nombre del docente de un aula de Classroom.
 */
function formatearDocenteAulaSociometria_(docenteEmailONombre) {
  var raw = String(docenteEmailONombre || '').trim();
  if (!raw || raw === 'personal.64@tu-colegio.edu.bo' || raw === 'personal.65@tu-colegio.edu.bo') {
    return 'Docente CBSC ' + cbscConvAnioActivo_();
  }
  var primerCorreo = raw.split(',')[0].trim();
  if (typeof CBSC_formatearNombreMayusculas === 'function') {
    var nomMayus = CBSC_formatearNombreMayusculas(primerCorreo, primerCorreo);
    if (nomMayus && nomMayus !== 'DOCENTE CBSC') {
      return nomMayus + (primerCorreo.indexOf('@') !== -1 ? (' (' + primerCorreo + ')') : '');
    }
  }
  return primerCorreo;
}

/**
 * Obtiene para un curso sociométrico:
 * 1) El enlace público de respuesta del formulario (/viewform)
 * 2) Las aulas activas de Google Classroom de ese curso CREADAS EN LA GESTIÓN 2026
 * 3) La nómina de estudiantes del curso con sus correos institucionales y estado de respuesta (yaRespondio)
 */
function obtenerDatosDifusionCurso(cursoId, nombreCurso, sheetRespuestasId) {
  var meta = extraerMetaCursoSociometria_(cursoId, nombreCurso);

  // 1. Determinar quiénes ya respondieron en la hoja de respuestas del curso
  var mapaRespondieron = {};
  var totalRespuestas = 0;
  var urlFormVinculado = '';

  if (sheetRespuestasId) {
    try {
      var ssResp = SpreadsheetApp.openById(sheetRespuestasId);
      try {
        var fUrl = ssResp.getFormUrl();
        if (fUrl) urlFormVinculado = String(fUrl);
      } catch (eF) {}
      var shResp = ssResp.getSheets()[0];
      if (shResp && shResp.getLastRow() > 1) {
        var valsResp = shResp.getDataRange().getValues();
        for (var r = 1; r < valsResp.length; r++) {
          var nomResp = String(valsResp[r][1] || '').trim();
          if (nomResp) {
            mapaRespondieron[normalizarNombre(nomResp)] = nomResp;
            totalRespuestas++;
          }
        }
      }
    } catch (eResp) {
      Logger.log('Aviso leyendo hoja de respuestas en obtenerDatosDifusionCurso: ' + eResp.message);
    }
  }

  // 2. Leer Aulas de Google Classroom (SOLO GESTIÓN 2026) y Directorio Workspace desde CBSC_SS_ID_CLASSROOM_
  var aulasCurso = [];
  var otrasAulasSecundaria = [];
  var mapaAulasVistas = {};
  var directorioWorkspace = [];

  try {
    var ssCla = SpreadsheetApp.openById(CBSC_SS_ID_CLASSROOM_);

    // 2.A Leer DASHBOARD_GLOBAL (contiene exclusivamente aulas auditadas de la gestión 2026)
    var mapaDashboard = {};
    var shDash = ssCla.getSheetByName('DASHBOARD_GLOBAL');
    if (shDash && shDash.getLastRow() > 1) {
      var valsDash = shDash.getDataRange().getDisplayValues();
      for (var d = 1; d < valsDash.length; d++) {
        var rowD = valsDash[d];
        var idC = String(rowD[3] || '').trim();
        var estadoD = String(rowD[4] || 'ACTIVE').trim().toUpperCase();
        var fechaD = String(rowD[5] || '').trim();
        var nomD = String(rowD[0] || '').trim();
        var secD = String(rowD[1] || '').trim();
        if (!idC || (estadoD && estadoD !== 'ACTIVE' && estadoD !== 'ACTIVO')) continue;
        // Filtro estricto de gestión 2026
        if (!esAulaGestion2026_(fechaD, nomD, secD)) continue;

        mapaDashboard[idC] = {
          id: idC,
          nombre: nomD,
          seccion: secD,
          aula: String(rowD[2] || '').trim(),
          estado: estadoD,
          fechaCreacion: fechaD,
          alumnos: Number(rowD[6] || 0) || 0,
          docente: String(rowD[11] || '').trim(),
          enlace: String(rowD[12] || '').trim()
        };
      }
    }

    // 2.B Leer CURSOS_ACTIVOS filtrando estrictamente por fecha de creación en la gestión activa
    var shAct = ssCla.getSheetByName('CURSOS_ACTIVOS');
    if (shAct && shAct.getLastRow() > 1) {
      var valsAct = shAct.getDataRange().getDisplayValues();
      for (var a = 1; a < valsAct.length; a++) {
        var rowA = valsAct[a];
        var cid = String(rowA[9] || '').trim();
        var estadoA = String(rowA[8] || '').trim().toUpperCase();
        if (!cid || (estadoA && estadoA !== 'ACTIVO' && estadoA !== 'ACTIVE')) continue;

        var infoDash = mapaDashboard[cid] || null;
        var nomA = String(rowA[0] || (infoDash ? infoDash.nombre : '') || '').trim();
        var secA = String(rowA[1] || (infoDash ? infoDash.seccion : '') || '').trim();
        var fechaCreacionA = String(rowA[7] || (infoDash ? infoDash.fechaCreacion : '') || '').trim();

        // FILTRO ESTRICTO GESTIÓN 2026: Solo mostrar aulas creadas en la presente gestión 2026
        if (!esAulaGestion2026_(fechaCreacionA, nomA, secA)) continue;

        var areaA = String(rowA[2] || '').trim();
        var curA = String(rowA[3] || '').trim();
        var parA = String(rowA[4] || '').trim();
        var nivA = String(rowA[5] || '').trim();
        var turA = String(rowA[6] || '').trim();
        var codMat = String(rowA[10] || '').trim();
        var linkProfe = String(rowA[12] || (infoDash ? infoDash.enlace : '') || '').trim();

        var coincide = coincideAulaConCursoSociometria_(meta, nomA, secA, curA, parA, nivA, turA);
        var itemAula = {
          id: cid,
          nombre: nomA,
          seccion: secA,
          area: areaA || 'General',
          curso: curA,
          paralelo: parA,
          nivel: nivA,
          turno: turA,
          fechaCreacion: fechaCreacionA,
          codigoMatricula: codMat,
          docente: formatearDocenteAulaSociometria_(infoDash ? infoDash.docente : ''),
          alumnos: infoDash ? (infoDash.alumnos || 0) : 0,
          enlace: linkProfe,
          coincideCurso: coincide
        };

        mapaAulasVistas[cid] = true;
        if (coincide) {
          aulasCurso.push(itemAula);
        } else if (nivA.indexOf('SEC') !== -1 || (nomA + ' ' + secA).toUpperCase().indexOf('SEC') !== -1) {
          otrasAulasSecundaria.push(itemAula);
        }
      }
    }

    // 2.C Agregar aulas 2026 de DASHBOARD_GLOBAL que no estuvieran en CURSOS_ACTIVOS
    for (var idDash in mapaDashboard) {
      if (mapaAulasVistas[idDash]) continue;
      var dItem = mapaDashboard[idDash];
      var esCoincidente = coincideAulaConCursoSociometria_(meta, dItem.nombre, dItem.seccion, '', '', '', '');
      var objAula = {
        id: dItem.id,
        nombre: dItem.nombre,
        seccion: dItem.seccion,
        area: 'Aula Virtual ' + cbscConvAnioActivo_(),
        curso: meta.gradoOrd,
        paralelo: meta.paralelo,
        nivel: 'SECUNDARIA',
        turno: meta.turno,
        fechaCreacion: dItem.fechaCreacion || cbscConvAnioActivo_(),
        codigoMatricula: '',
        docente: formatearDocenteAulaSociometria_(dItem.docente),
        alumnos: dItem.alumnos || 0,
        enlace: dItem.enlace,
        coincideCurso: esCoincidente
      };
      if (esCoincidente) {
        aulasCurso.push(objAula);
      } else if ((dItem.nombre + ' ' + dItem.seccion).toUpperCase().indexOf('PRIM') === -1) {
        otrasAulasSecundaria.push(objAula);
      }
    }

    // 2.D Leer hoja User (Directorio de cuentas Google Workspace @tu-colegio.edu.bo)
    var shUsers = ssCla.getSheetByName('User') || ssCla.getSheetByName('USERS') || ssCla.getSheetByName('Usuarios');
    if (shUsers && shUsers.getLastRow() > 1) {
      var valsU = shUsers.getDataRange().getDisplayValues();
      var hdrU = valsU[0].map(function(h) { return String(h || '').toUpperCase().trim(); });
      var idxFirst = -1, idxLast = -1, idxEmail = -1, idxFull = -1;
      for (var hu = 0; hu < hdrU.length; hu++) {
        if (hdrU[hu].indexOf('FIRST') !== -1 || hdrU[hu] === 'NOMBRES' || hdrU[hu] === 'NOMBRE') idxFirst = hu;
        else if (hdrU[hu].indexOf('LAST') !== -1 || hdrU[hu].indexOf('APELLIDO') !== -1) idxLast = hu;
        else if (hdrU[hu].indexOf('EMAIL') !== -1 || hdrU[hu].indexOf('CORREO') !== -1) {
          if (idxEmail === -1) idxEmail = hu;
        }
        else if (hdrU[hu].indexOf('FULL') !== -1 || hdrU[hu].indexOf('NOMBRE COMPLETO') !== -1) idxFull = hu;
      }
      if (idxFirst === -1) idxFirst = 0;
      if (idxLast === -1) idxLast = 1;
      if (idxEmail === -1) idxEmail = 2;

      for (var u = 1; u < valsU.length; u++) {
        var rU = valsU[u];
        var emU = String(rU[idxEmail] || '').trim().toLowerCase();
        if (!emU || emU.indexOf('@') === -1) continue;
        var nomCompU = idxFull !== -1 ? String(rU[idxFull] || '').trim() : (String(rU[idxFirst] || '').trim() + ' ' + String(rU[idxLast] || '').trim()).trim();
        var normU = normalizarNombre(nomCompU);
        if (!normU) continue;
        directorioWorkspace.push({
          nombre: nomCompU,
          norm: normU,
          tokens: normU.split(/\s+/).filter(Boolean),
          email: emU
        });
      }
    }
  } catch (eCla) {
    Logger.log('Aviso leyendo libro Classroom en obtenerDatosDifusionCurso: ' + eCla.message);
  }

  // Ordenar aulas del curso 2026 por mayor número de alumnos inscritos primero
  aulasCurso.sort(function(a, b) {
    return (b.alumnos || 0) - (a.alumnos || 0) || a.nombre.localeCompare(b.nombre);
  });

  // 3. Consultar alumnos en vivo desde Classroom vía Bridge (usando las primeras aulas 2026 con más alumnos)
  var mapaEstudiantesFinal = {}; // clave normNombre o email -> { nombre, email, yaRespondio, origen }

  function registrarEstudianteCurso_(nombreRaw, emailRaw, origenStr) {
    var nomLimpio = String(nombreRaw || '').trim();
    var emLimpio = String(emailRaw || '').trim().toLowerCase();
    if (!nomLimpio && !emLimpio) return;

    var normKey = normalizarNombre(nomLimpio || emLimpio);
    if (!emLimpio && nomLimpio) {
      emLimpio = buscarEmailEnDirectorioWorkspace_(nomLimpio, directorioWorkspace);
    }

    // Verificar si ya respondió (exacto o por coincidencia de tokens)
    var respondio = Boolean(mapaRespondieron[normKey]);
    if (!respondio && nomLimpio) {
      var toksEst = normKey.split(/\s+/).filter(function(t) { return t.length >= 2; });
      for (var kResp in mapaRespondieron) {
        var toksR = kResp.split(/\s+/).filter(function(t) { return t.length >= 2; });
        var comun = 0;
        for (var ti = 0; ti < toksEst.length; ti++) {
          if (toksR.indexOf(toksEst[ti]) !== -1) comun++;
        }
        if (comun >= 2 && comun >= Math.min(toksEst.length, toksR.length) - 1) {
          respondio = true;
          break;
        }
      }
    }

    // Buscar si ya existe en mapaEstudiantesFinal por email o por tokens de nombre
    var claveExistente = mapaEstudiantesFinal[normKey] ? normKey : null;
    if (!claveExistente && emLimpio) {
      for (var kEx in mapaEstudiantesFinal) {
        if (mapaEstudiantesFinal[kEx].email && mapaEstudiantesFinal[kEx].email === emLimpio) {
          claveExistente = kEx;
          break;
        }
      }
    }

    if (claveExistente) {
      if (!mapaEstudiantesFinal[claveExistente].email && emLimpio) {
        mapaEstudiantesFinal[claveExistente].email = emLimpio;
      }
      if (respondio) mapaEstudiantesFinal[claveExistente].yaRespondio = true;
    } else {
      mapaEstudiantesFinal[normKey] = {
        nombre: nomLimpio || emLimpio,
        email: emLimpio || '',
        yaRespondio: respondio,
        origen: origenStr || 'Padrón CBSC'
      };
    }
  }

  if (aulasCurso.length > 0) {
    try {
      var idsConsulta = aulasCurso.slice(0, 4).map(function(a) { return a.id; });
      var respBridge = invocarBridgeClassroomSociometria_({
        op: 'obtener_alumnos_curso',
        courseIds: idsConsulta
      });
      if (respBridge && respBridge.success && Array.isArray(respBridge.estudiantes)) {
        for (var b = 0; b < respBridge.estudiantes.length; b++) {
          var estB = respBridge.estudiantes[b];
          registrarEstudianteCurso_(estB.nombre, estB.email, 'Google Classroom ' + cbscConvAnioActivo_());
        }
      }
    } catch (eBr) {
      Logger.log('Aviso invocando bridge obtener_alumnos_curso: ' + eBr.message);
    }
  }

  // 4. Complementar con Padrón Oficial CBSC (pasando el descriptor completo "5to Secundaria C TM")
  try {
    if (typeof CBSC_ObtenerEstudiantesCursoCompleto_ === 'function' && meta.gradoOrd && meta.paralelo) {
      var turnoCod = (meta.turno === 'MAÑANA') ? 'TM' : 'TT';
      var prefNiv = (meta.nivel === 'PRIMARIA') ? 'Primaria ' : 'Secundaria ';
      var descriptorCurso = prefNiv + meta.gradoOrd + ' ' + meta.paralelo + ' ' + turnoCod;
      var listaPadron = CBSC_ObtenerEstudiantesCursoCompleto_(descriptorCurso, true);
      if (Array.isArray(listaPadron)) {
        for (var p = 0; p < listaPadron.length; p++) {
          var ep = listaPadron[p];
          if (ep.bloqueado || ep.situacion === 'RETIRADO') continue;
          var nomPad = ep.nombre || ep.nombreCompleto || ((ep.apellidos || '') + ' ' + (ep.nombres || '')).trim();
          var mailPad = ep.correo || ep.email || ep.correoEstudiante || '';
          registrarEstudianteCurso_(nomPad, mailPad, 'Padrón Oficial ' + cbscConvAnioActivo_());
        }
      }
    }
  } catch (ePad) {
    Logger.log('Aviso complementando desde Padrón Oficial: ' + ePad.message);
  }

  // 5. Asegurar que todos los que ya respondieron el formulario estén también en la lista
  for (var normResp in mapaRespondieron) {
    var nombreOriginalResp = mapaRespondieron[normResp];
    registrarEstudianteCurso_(nombreOriginalResp, '', 'Formulario Respondido');
  }

  var listaEstudiantes = Object.keys(mapaEstudiantesFinal).map(function(k) {
    return mapaEstudiantesFinal[k];
  });

  listaEstudiantes.sort(function(a, b) {
    return String(a.nombre || '').localeCompare(String(b.nombre || ''));
  });

  var conCorreo = listaEstudiantes.filter(function(e) { return Boolean(e.email); }).length;
  var pendientes = listaEstudiantes.filter(function(e) { return !e.yaRespondio; }).length;
  var mapaTutoresDifusion = obtenerMapaTutoresCursos_();
  var tutorDifusion = mapaTutoresDifusion[cursoId] || '';

  return {
    cursoId: cursoId,
    nombreCurso: nombreCurso,
    tutorCurso: tutorDifusion,
    meta: meta,
    urlFormVinculado: urlFormVinculado,
    resumen: {
      totalEstudiantes: listaEstudiantes.length,
      conCorreo: conCorreo,
      yaRespondieron: listaEstudiantes.length - pendientes,
      pendientes: pendientes,
      totalAulasCurso: aulasCurso.length
    },
    estudiantes: listaEstudiantes,
    aulasCurso: aulasCurso,
    otrasAulasSecundaria: otrasAulasSecundaria.slice(0, 80)
  };
}

/**
 * Invoca el Bridge de GESTION_DE_AULAS_VIRTUALES mediante UrlFetchApp.fetch con soporte de autenticación OAuth.
 */
function invocarBridgeClassroomSociometria_(payloadObj) {
  var bridgeSecret = String(PropertiesService.getScriptProperties().getProperty('CBSC_BRIDGE_SECRET') || '').trim();
  if (!bridgeSecret) {
    throw new Error('Falta configurar CBSC_BRIDGE_SECRET en Script Properties de Convivencia Escolar para invocar el Classroom Bridge.');
  }
  var body = Object.assign({ action: 'cbsc_bridge_sociometria', bridgeSecret: bridgeSecret }, payloadObj || {});
  var headers = {};
  try {
    var token = ScriptApp.getOAuthToken();
    if (token) headers['Authorization'] = 'Bearer ' + token;
  } catch(eTok) {}

  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: headers,
    payload: JSON.stringify(body),
    muteHttpExceptions: true,
    followRedirects: true
  };
  var response = UrlFetchApp.fetch(CBSC_BRIDGE_CLASSROOM_URL_, options);
  var txt = response.getContentText();
  try {
    return JSON.parse(txt);
  } catch (eJson) {
    if (txt && (txt.indexOf('<!DOCTYPE') !== -1 || txt.indexOf('<html') !== -1)) {
      throw new Error('El servicio Classroom Bridge respondió con una página de redirección de Google. Intente nuevamente o use el selector oficial.');
    }
    throw new Error('Respuesta no válida del servicio Classroom Bridge: ' + txt.substring(0, 180));
  }
}

/**
 * Publica el cuestionario sociométrico directamente en las aulas de Google Classroom seleccionadas.
 * Utiliza el microservicio Bridge oficial de Gestión de Aulas Virtuales CBSC, garantizando
 * ejecución inmediata y autorizada sin requerir permisos OAuth especiales en la app de Convivencia.
 */
function publicarCuestionarioClassroom(payload) {
  if (!payload || !payload.cursoIds || payload.cursoIds.length === 0) {
    throw new Error('Selecciona al menos un aula de Google Classroom para publicar.');
  }
  if (!payload.urlFormulario) {
    throw new Error('No se encontró el enlace del formulario sociométrico.');
  }

  var rawCursoIds = payload.cursoIds || [];
  var cursoIds = Array.isArray(rawCursoIds) ? rawCursoIds : String(rawCursoIds).split(',').map(function(s) { return s.trim(); }).filter(Boolean);
  var tipo = String(payload.tipo || 'ANUNCIO').toUpperCase().trim();
  var titulo = String(payload.titulo || ('📋 Cuestionario de Convivencia y Sociometría — ' + (payload.nombreCurso || 'CBSC ' + cbscConvAnioActivo_()))).trim();
  var mensaje = String(payload.mensaje || '').trim();
  var urlFormulario = String(payload.urlFormulario || '').trim();

  return invocarBridgeClassroomSociometria_({
    op: 'publicar_classroom',
    cursoIds: cursoIds,
    tipo: tipo,
    titulo: titulo,
    mensaje: mensaje,
    urlFormulario: urlFormulario
  });
}

/**
 * Construye una plantilla HTML institucional para el correo grupal y lo envía a los estudiantes seleccionados.
 */
function enviarCuestionarioCorreoGrupo(payload) {
  if (!payload || !payload.correos || payload.correos.length === 0) {
    throw new Error('Selecciona al menos un correo de destinatario.');
  }
  var urlForm = String(payload.urlFormulario || '').trim();
  var nombreCurso = String(payload.nombreCurso || 'Secundaria CBSC').trim();
  var tutorCurso = String(payload.tutorCurso || 'Pendiente de registrar').trim() || 'Pendiente de registrar';
  var asunto = String(payload.asunto || ('📋 Cuestionario de Convivencia Escolar — ' + nombreCurso)).trim();
  var mensajeTexto = String(payload.mensaje || '').trim();

  var parrafosHtml = mensajeTexto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\n/g, '<br>');

  var htmlBody = '' +
    '<div style="font-family:\'Segoe UI\',Roboto,Arial,sans-serif;max-width:620px;margin:0 auto;background:#F8FAFC;padding:24px;border-radius:16px;border:1px solid #E2E8F0;">' +
      '<div style="background:linear-gradient(135deg,#0A192F 0%,#1E3A8A 100%);color:#FFFFFF;padding:22px 24px;border-radius:12px 12px 0 0;border-bottom:4px solid #C5A059;">' +
        '<div style="font-size:11px;font-weight:700;letter-spacing:1.2px;text-transform:uppercase;color:#FDE68A;margin-bottom:4px;">COLEGIO BRITÁNICO SANTA CRUZ • DPTO. PSICOPEDAGOGÍA</div>' +
        '<h2 style="margin:0;font-size:20px;font-weight:800;color:#FFFFFF;">🤝 Cuestionario de Convivencia y Sociometría</h2>' +
        '<div style="margin-top:6px;font-size:13px;color:#CBD5E1;">Curso: <strong style="color:#FFFFFF;">' + nombreCurso + '</strong> &nbsp;•&nbsp; 👨‍🏫 Tutor(a) de Curso: <strong style="color:#FDE68A;">' + tutorCurso + '</strong></div>' +
      '</div>' +
      '<div style="background:#FFFFFF;padding:24px;border-radius:0 0 12px 12px;color:#1E293B;line-height:1.6;font-size:14px;">' +
        '<p style="margin-top:0;">' + parrafosHtml + '</p>' +
        (urlForm ? (
          '<div style="text-align:center;margin:28px 0;">' +
            '<a href="' + urlForm + '" target="_blank" style="display:inline-block;background:linear-gradient(135deg,#1D4ED8 0%,#1E40AF 100%);color:#FFFFFF;text-decoration:none;font-weight:700;font-size:15px;padding:14px 28px;border-radius:10px;box-shadow:0 4px 12px rgba(29,78,216,0.25);">' +
              '📝 Responder Cuestionario Sociométrico Ahora' +
            '</a>' +
          '</div>' +
          '<div style="font-size:12px;color:#64748B;background:#F1F5F9;padding:10px 12px;border-radius:8px;word-break:break-all;">' +
            '<strong>Enlace directo:</strong> <a href="' + urlForm + '" style="color:#2563EB;">' + urlForm + '</a>' +
          '</div>'
        ) : '') +
        '<hr style="border:none;border-top:1px solid #E2E8F0;margin:20px 0 12px 0;">' +
        '<div style="font-size:11px;color:#94A3B8;text-align:center;">' +
          'Tus respuestas son confidenciales y nos ayudan a fortalecer la convivencia armónica y el bienestar de tu curso.<br>' +
          '<strong>Colegio Británico Santa Cruz — Gestión ' + cbscConvAnioActivo_() + '</strong>' +
        '</div>' +
      '</div>' +
    '</div>';

  return invocarBridgeClassroomSociometria_({
    op: 'enviar_correo_grupo',
    correos: payload.correos,
    asunto: asunto,
    mensajeTexto: mensajeTexto + (urlForm ? ('\n\nEnlace al cuestionario: ' + urlForm) : ''),
    mensajeHtml: htmlBody
  });
}


