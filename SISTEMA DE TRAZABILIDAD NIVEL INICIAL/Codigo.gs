function obtenerGestionInicial_() {
  return (typeof CBSC_ObtenerGestionActiva === 'function') ? CBSC_ObtenerGestionActiva() : '2027';
}

/**
 * ============================================================================
 * SISTEMA DE INFORMES HOLÍSTICOS - COLEGIO BRITÁNICO SANTA CRUZ 2026
 * Backend Oficial de Google Apps Script (GAS)
 * VERSIÓN CORREGIDA Y MEJORADA — PARTE 1 de 3
 * ============================================================================
 * Contenido de esta parte:
 *   Sección 1: Configuración, menú y autenticación
 *   Sección 2: Rutas y servicio web (doGet)
 *   Sección 3: Utilidades de campos y personal
 *   Sección 4: Lectura de datos holísticos
 * Mejoras aplicadas: [M1] caché de estructura, [M2] ALLOWALL en todo doGet,
 *                    [M3] alias asistenciaReal / asistenciaAdmin
 * ============================================================================
 */

// ============================================================================
// 1. CONFIGURACIÓN, MENÚ Y AUTENTICACIÓN
// ============================================================================
function onOpen() {
  SpreadsheetApp.getUi().createMenu('🏫 Sistema de Informes')
    .addItem('📊 Panel de Informes y PDFs', 'abrirPanelInteractivo')
    .addSeparator()
    .addItem('🔄 Sincronizar Asistencias Ahora', 'menuSincronizarAsistencias')
    .addItem('⏰ Activar Sincronización Diaria Automática (05:00 AM)', 'instalarTriggerSincronizacionDiaria')
    .addItem('⏸️ Desactivar Sincronización Diaria', 'desactivarTriggerSincronizacionDiaria')
    .addSeparator()
    .addItem('🛡️ Verificar y Actualizar Estructura de Hojas', 'menuActualizarEstructuraHojas')
    .addItem('🧹 Sanear y Reparar Validaciones de Hojas', 'menuSanearValidacionesHojas')
    .addItem('🤖 Configurar Gemini AI', 'mostrarDialogoConfiguracionIA')
    .addToUi();
}

/**
 * Detecta de forma inteligente y resiliente la columna donde comienza el Criterio de Evaluación.
 * En Nivel Inicial CBSC, las columnas anteriores (D a L) corresponden a Indicadores de Logro,
 * y a partir de critIdx inician los campos cualitativos (Criterio, Cosmos, Comunidad, Tierra, Ciencia...)
 * y posteriormente los campos booleanos (Checkboxes de seguimiento psicopedagógico).
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @return {number} Índice de columna 0-based (en hoja estándar es 12, correspondiente a Columna M)
 */
function detectarIndiceCriterio(sheet) {
  if (!sheet) return 12;
  var maxCols = sheet.getLastColumn();
  if (maxCols < 4) return 12;
  var row1 = sheet.getRange(1, 1, 1, maxCols).getValues()[0];
  var row2 = sheet.getRange(2, 1, 1, maxCols).getValues()[0];

  // 1. Búsqueda explícita de 'criterio' en fila 2
  for (var c2 = 3; c2 < maxCols; c2++) {
    var h2 = String(row2[c2] || '').toLowerCase().trim();
    if (h2.indexOf('criterio') !== -1) {
      return c2;
    }
  }

  // 2. Búsqueda explícita de 'criterio' en fila 1
  for (var c1 = 3; c1 < maxCols; c1++) {
    var h1 = String(row1[c1] || '').toLowerCase().trim();
    if (h1.indexOf('criterio') !== -1) {
      return c1;
    }
  }

  // 3. Búsqueda por la columna 'Cosmos' (en fila 2 o fila 1). La columna inmediata anterior es Criterio.
  for (var cc = 3; cc < maxCols; cc++) {
    var t2 = String(row2[cc] || '').toLowerCase().trim();
    var t1 = String(row1[cc] || '').toLowerCase().trim();
    if ((t2.indexOf('cosmos') !== -1 || t1.indexOf('cosmos') !== -1) && cc > 3) {
      return cc - 1;
    }
  }

  // 4. Búsqueda por la columna 'Comunidad' (en fila 2 o fila 1). Dos columnas antes es Criterio.
  for (var cm = 3; cm < maxCols; cm++) {
    var t2m = String(row2[cm] || '').toLowerCase().trim();
    var t1m = String(row1[cm] || '').toLowerCase().trim();
    if ((t2m.indexOf('comunidad') !== -1 || t1m.indexOf('comunidad') !== -1) && cm > 4) {
      return cm - 2;
    }
  }

  // 5. Fallback canónico de Nivel Inicial CBSC (Columna M = índice 12)
  return 12;
}

/**
 * Sanea y repara reglas de validación de datos que hayan sido arrastradas o pegadas por error
 * en columnas cualitativas y de checkboxes (a partir de critIdx).
 * Un error humano común en Sheets es arrastrar el dropdown de notas (ED, DA, DO, DP) hacia columnas
 * de texto o checkboxes (ej. celda AC15 correspondiente a chkValorado), lo que causa excepciones
 * al intentar guardar mediante la app web.
 * @param {GoogleAppsScript.Spreadsheet.Sheet} sheet
 * @param {number} critIdx
 * @return {number} Cantidad de celdas saneadas
 */
function sanitizarValidacionesCualitativas(sheet, critIdx) {
  if (!sheet) return 0;
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 3 || lastCol <= critIdx) return 0;

  var numCols = lastCol - critIdx;
  var numRows = lastRow - 2;
  var rangeQuali = sheet.getRange(3, critIdx + 1, numRows, numCols);
  var validations = rangeQuali.getDataValidations();
  var celdasCorregidas = 0;

  for (var r = 0; r < validations.length; r++) {
    for (var c = 0; c < validations[r].length; c++) {
      var rule = validations[r][c];
      if (rule) {
        var cType = rule.getCriteriaType();
        // Si hay regla de lista o rango en campos cualitativos o de checkboxes (ej. ED, DA, DO, DP)
        if (cType === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST ||
            cType === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE) {
          validations[r][c] = null;
          celdasCorregidas++;
        }
      }
    }
  }

  if (celdasCorregidas > 0) {
    rangeQuali.setDataValidations(validations);
    Logger.log('Se sanearon ' + celdasCorregidas + ' reglas de validación conflictivas en hoja: ' + sheet.getName());
  }
  return celdasCorregidas;
}

/**
 * Actualiza y valida de forma automática y NO destructiva la estructura de las hojas.
 * [M1] Se agregó caché de script para evitar re-verificar todas las hojas
 * en cada llamada silenciosa desde doGet / guardados.
 * PRINCIPIOS DE INTEGRIDAD:
 *  1. NUNCA borra ni sobreescribe datos de estudiantes (filas >= 3).
 *  2. NUNCA altera columnas de indicadores existentes (columnas < critIdx + 41).
 *  3. Solo inserta o completa encabezados ausentes en la fila 2 y remueve validaciones de datos corruptas en cualitativas.
 * @param {boolean} silencioso - Si es true, no muestra diálogos UI.
 * @return {Object} { success, hojasActualizadas, mensaje }
 */
function actualizarEstructuraHojas(silencioso) {
  var cache = CacheService.getScriptCache();
  // [M1] Salida rápida si la estructura ya fue verificada recientemente
  if (silencioso && cache && cache.get('cb_estructura_v2_ok') === '1') {
    return { success: true, hojasActualizadas: 0, mensaje: 'Estructura verificada previamente (Caché activo).' };
  }
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    // Doble comprobación dentro del lock
    if (silencioso && cache && cache.get('cb_estructura_v2_ok') === '1') {
      return { success: true, hojasActualizadas: 0, mensaje: 'Estructura verificada previamente (Caché activo).' };
    }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      try { ss = SpreadsheetApp.openById('TU_GOOGLE_ID_AQUI'); } catch(eOpen) {}
    }
    if (!ss) return { success: false, message: 'Spreadsheet no accesible' };

    var sheets = ss.getSheets();
    var actualizadas = 0;
    var totalVerificadas = 0;

    // 1. Verificación de Hojas de Cursos y saneamiento de validaciones
    for (var i = 0; i < sheets.length; i++) {
      var sheet = sheets[i];
      if (sheet.isSheetHidden()) continue;
      var sName = sheet.getName();
      var sUpper = sName.toUpperCase().trim();
      // Omitir hojas administrativas
      if (sUpper === 'ASISTENCIA' || sUpper === 'METADATADOCS' || sUpper === 'CONFIGURACION' || sUpper === 'PAGOS') {
        continue;
      }
      totalVerificadas++;
      var lastCol = sheet.getLastColumn();
      if (lastCol < 4) continue;

      // Detectar índice del Criterio de Evaluación de forma robusta
      var critIdx = detectarIndiceCriterio(sheet);

      // Saneamiento de validaciones conflictivas (ej. dropdowns ED/DA/DO/DP pegados en celdas cualitativas o checkboxes)
      var saneadas = sanitizarValidacionesCualitativas(sheet, critIdx);
      if (saneadas > 0) actualizadas++;

      // Para hojas 1T: Asegurar columna de Habilidades Palanca en critIdx + 41 (Columna 54 estándar)
      if (sUpper.indexOf('1T') !== -1 || sUpper.indexOf('T1') !== -1) {
        var targetColPalanca = critIdx + 41; // 0-indexed en array, en hoja es targetColPalanca + 1
        var colSheet = targetColPalanca + 1;
        if (sheet.getMaxColumns() < colSheet) {
          sheet.insertColumnsAfter(sheet.getMaxColumns(), colSheet - sheet.getMaxColumns());
        }
        var cellHeader = sheet.getRange(2, colSheet).getValue();
        if (!cellHeader || String(cellHeader).trim() === '' || String(cellHeader).indexOf('Habilidades Palanca') === -1) {
          var celda = sheet.getRange(2, colSheet);
          celda.setValue('Trazabilidad Habilidades Palanca');
          celda.setBackground('#0d9488');
          celda.setFontColor('#ffffff');
          celda.setFontWeight('bold');
          celda.setHorizontalAlignment('center');
          actualizadas++;
          Logger.log('Estructura actualizada en hoja: ' + sName + ' (Columna ' + colSheet + ')');
        }
      }
    }

    // 2. Verificación de Hoja Técnica MetadataDocs (Para expedientes digitales)
    var sheetMeta = ss.getSheetByName('MetadataDocs');
    if (!sheetMeta) {
      sheetMeta = ss.insertSheet('MetadataDocs');
      sheetMeta.appendRow(['ID', 'NombreArchivo', 'URL', 'CodigoEstudiante', 'NombreEstudiante', 'Curso', 'Fecha', 'Descripcion', 'Categoria']);
      sheetMeta.getRange(1, 1, 1, 9).setBackground('#4338ca').setFontColor('#ffffff').setFontWeight('bold');
      actualizadas++;
    }

    // 3. Verificación de Hoja Técnica Configuracion
    var sheetConfig = ss.getSheetByName('Configuracion');
    if (!sheetConfig) {
      sheetConfig = ss.insertSheet('Configuracion');
      sheetConfig.appendRow(['Parametro', 'Valor']);
      sheetConfig.appendRow(['GEMINI_API_KEY', '']);
      sheetConfig.getRange(1, 1, 1, 2).setBackground('#1e293b').setFontColor('#ffffff').setFontWeight('bold');
      actualizadas++;
    }

    var msg = 'Se verificaron ' + totalVerificadas + ' hojas. Hojas saneadas/actualizadas: ' + actualizadas + '. Todos los datos existentes se mantuvieron 100% intactos.';
    Logger.log(msg);
    // [M1] Marcar estructura como verificada por 6 horas
    if (cache) {
      try { cache.put('cb_estructura_v2_ok', '1', 21600); } catch (cErr) {}
    }
    if (!silencioso && typeof SpreadsheetApp.getUi === 'function') {
      try {
        SpreadsheetApp.getUi().alert('🛡️ Verificación y Saneamiento de Estructura', '✅ ' + msg, SpreadsheetApp.getUi().ButtonSet.OK);
      } catch (uiErr) { /* Contexto no interactivo */ }
    }
    return { success: true, hojasActualizadas: actualizadas, mensaje: msg };
  } catch (e) {
    Logger.log('Error en actualizarEstructuraHojas: ' + e.toString());
    if (!silencioso && typeof SpreadsheetApp.getUi === 'function') {
      try {
        SpreadsheetApp.getUi().alert('Error al verificar estructura', e.toString(), SpreadsheetApp.getUi().ButtonSet.OK);
      } catch (uiErr) { }
    }
    return { success: false, message: e.toString() };
  } finally {
    lock.releaseLock();
  }
}

// [M1] Invalida el caché antes de una verificación manual
function menuActualizarEstructuraHojas() {
  var cache = CacheService.getScriptCache();
  if (cache) {
    try { cache.remove('cb_estructura_ok'); } catch (cErr) {}
  }
  actualizarEstructuraHojas(false);
}

function getAppUrl() {
  return ScriptApp.getService().getUrl();
}

/**
 * Normaliza roles aceptando variaciones comunes de digitación.
 */
function normalizarRol(rol) {
  var r = String(rol || '').toUpperCase().trim();
  if (r.indexOf('ADMIN') !== -1) return 'ADMIN';
  if (r.indexOf('DIREC') !== -1 || r.indexOf('RECTOR') !== -1) return 'DIRECCION';
  if (r.indexOf('DOCENTE') !== -1 || r.indexOf('MAESTR') !== -1 || r.indexOf('PROFESOR') !== -1) return 'DOCENTE';
  if (r.indexOf('PADRE') !== -1 || r.indexOf('TUTOR') !== -1 || r.indexOf('FAMILIA') !== -1 || r.indexOf('MAMA') !== -1 || r.indexOf('PAPA') !== -1) return 'PADRES';
  return r || 'DESCONOCIDO';
}

/**
 * Valida si un usuario posee privilegios administrativos o directivos.
 */
function esAdminODireccion(userInfo) {
  return !!(userInfo && userInfo.autenticado && (userInfo.rol === 'ADMIN' || userInfo.rol === 'DIRECCION' || userInfo.esSuperAdmin));
}

// ============================================================================
// 1.1 GOBERNANZA DE TRIMESTRES Y CONSOLIDACIÓN OFICIAL (HITL)
// ============================================================================

/**
 * Obtiene el estado actual de consolidación de los tres trimestres desde ScriptProperties.
 * @return {Object} Mapa de trimestres con su estado de cierre, fecha, administrador y motivo.
 */
function obtenerEstadoConsolidacionTrimestres() {
  try {
    var props = PropertiesService.getScriptProperties();
    var estados = {
      '1': { cerrado: false, fecha: '', admin: '', motivo: '' },
      '2': { cerrado: false, fecha: '', admin: '', motivo: '' },
      '3': { cerrado: false, fecha: '', admin: '', motivo: '' }
    };
    for (var t = 1; t <= 3; t++) {
      var raw = props.getProperty('CIERRE_TRIMESTRE_' + t);
      if (raw) {
        try {
          var parsed = JSON.parse(raw);
          estados[String(t)] = {
            cerrado: !!parsed.cerrado,
            fecha: parsed.fecha || '',
            admin: parsed.admin || '',
            motivo: parsed.motivo || ''
          };
        } catch(eParse) {
          estados[String(t)] = { cerrado: (raw === 'true' || raw === '1'), fecha: '', admin: '', motivo: '' };
        }
      }
    }
    return estados;
  } catch(e) {
    Logger.log('Error en obtenerEstadoConsolidacionTrimestres: ' + e.toString());
    return {
      '1': { cerrado: false, fecha: '', admin: '', motivo: '' },
      '2': { cerrado: false, fecha: '', admin: '', motivo: '' },
      '3': { cerrado: false, fecha: '', admin: '', motivo: '' }
    };
  }
}

/**
 * Consulta rápida y segura del estado de cierre de un trimestre determinado.
 * @param {string|number} tri - Trimestre a verificar ('1', '2', '3')
 * @return {Object} { cerrado: boolean, fecha: string, admin: string, motivo: string }
 */
function verificarEstadoTrimestre(tri) {
  var tStr = String(tri || '').replace(/[^123]/g, '');
  if (!tStr) return { cerrado: false, fecha: '', admin: '', motivo: '' };
  var estados = obtenerEstadoConsolidacionTrimestres();
  return estados[tStr] || { cerrado: false, fecha: '', admin: '', motivo: '' };
}

/**
 * Alterna la consolidación de un trimestre (Cerrar / Reabrir).
 * Exclusivo para Super Administrador y Administradores / Dirección.
 * Principio de Humano en el Bucle (HITL) con registro de auditoría.
 * @param {string|number} tri - Trimestre ('1', '2', '3')
 * @param {boolean} cerrar - true para consolidar/bloquear, false para reabrir
 * @param {string} motivo - Justificación formal de la acción institucional
 * @return {Object} { success: boolean, estado: Object, message: string }
 */
function alternarConsolidacionTrimestre(tri, cerrar, motivo) {
  var userInfo = obtenerInfoUsuario();
  if (!userInfo.autenticado || (!esAdminODireccion(userInfo) && !userInfo.esSuperAdmin)) {
    return {
      success: false,
      message: 'Acceso denegado: Solo el Super Administrador o Dirección Académica pueden consolidar o reabrir trimestres.'
    };
  }

  var triInput = String(tri || '').trim().toLowerCase();
  var esTodos = (triInput === 'todos' || triInput === 'all');
  var trimestresAProcesar = esTodos ? ['1', '2', '3'] : [triInput.replace(/[^123]/g, '')];

  if (!esTodos && ['1', '2', '3'].indexOf(trimestresAProcesar[0]) === -1) {
    return { success: false, message: 'Trimestre inválido. Debe ser 1, 2, 3 o todos.' };
  }

  try {
    var props = PropertiesService.getScriptProperties();
    var fechaActual = Utilities.formatDate(new Date(), 'GMT-04:00', 'dd/MM/yyyy HH:mm');
    var adminEmail = userInfo.email || 'Super Administrador';
    var motivoSanitizado = String(motivo || '').trim() || (cerrar ? 'Consolidación oficial de calificaciones y cierre de período' : 'Habilitación autorizada por Administración para edición docente');

    var estadoObj = {
      cerrado: !!cerrar,
      fecha: fechaActual,
      admin: adminEmail,
      motivo: motivoSanitizado
    };

    trimestresAProcesar.forEach(function(t) {
      props.setProperty('CIERRE_TRIMESTRE_' + t, JSON.stringify(estadoObj));
      Logger.log('[AUDITORIA] ' + (cerrar ? 'CONSOLIDADO' : 'HABILITADO') + ' Trimestre ' + t + ' por ' + adminEmail + ' (' + motivoSanitizado + ')');
    });

    var estadosActualizados = obtenerEstadoConsolidacionTrimestres();

    var msg = '';
    if (esTodos) {
      msg = cerrar ? 
        '🔒 Todos los trimestres (1T, 2T y 3T) han sido CONSOLIDADOS. Los profesores están en modo solo lectura.' :
        '🔓 Todos los trimestres (1T, 2T y 3T) han sido HABILITADOS para edición docente.';
    } else {
      var tStr = trimestresAProcesar[0];
      msg = cerrar ? 
        ('🔒 El ' + (tStr === '1' ? '1er' : tStr === '2' ? '2do' : '3er') + ' Trimestre ha sido CONSOLIDADO oficialmente. Los profesores no podrán modificar notas ni observaciones.') :
        ('🔓 El ' + (tStr === '1' ? '1er' : tStr === '2' ? '2do' : '3er') + ' Trimestre ha sido HABILITADO. Los profesores autorizados pueden editar nuevamente.');
    }

    return {
      success: true,
      tri: esTodos ? 'todos' : trimestresAProcesar[0],
      cerrar: !!cerrar,
      estado: estadoObj,
      estados: estadosActualizados,
      mensaje: msg,
      message: msg
    };
  } catch(e) {
    Logger.log('Error en alternarConsolidacionTrimestre: ' + e.toString());
    return { success: false, message: 'Error interno al actualizar estado del trimestre: ' + e.message };
  }
}

/**
 * Normaliza nombres de cursos para comparación independiente de turno o espacios.
 */
function normalizarCurso(nombre) {
  return String(nombre || '').toUpperCase()
    .replace(/\b(TM|TT|MAÑANA|TARDE)\b/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Obtiene la lista de nombres base de cursos existentes en las pestañas activas del libro.
 */
function obtenerBasesCursos() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ss.getSheets();
  var cursosUnicos = [];
  var excluidos = ['ASISTENCIA', 'METADATADOCS', 'CONFIGURACION', 'PAGOS', 'HOJA 1', 'HOJA1'];
  for (var i = 0; i < sheets.length; i++) {
    if (!sheets[i].isSheetHidden()) {
      var sName = sheets[i].getName();
      var sUpper = sName.toUpperCase().trim();
      if (excluidos.indexOf(sUpper) === -1) {
        var base = sName.replace(/\s*(1T|2T|3T|T1|T2|T3)$/i, '').trim();
        if (base && cursosUnicos.indexOf(base) === -1) {
          cursosUnicos.push(base);
        }
      }
    }
  }
  return cursosUnicos.sort();
}

/**
 * Valida si un docente tiene permisos asignados para acceder a un curso determinado.
 */
function docentePuedeAcceder(userInfo, curso) {
  if (!userInfo) return false;
  if (esAdminODireccion(userInfo)) return true;
  if (userInfo.rol !== 'DOCENTE') return false;
  if (!userInfo.cursos) return false;
  var normCurso = normalizarCurso(curso);
  var lista = userInfo.cursos.split(',');
  for (var i = 0; i < lista.length; i++) {
    if (normalizarCurso(lista[i]) === normCurso) return true;
  }
  return false;
}

/**
 * Obtiene la información del usuario en sesión y consulta sus permisos en la hoja 'Configuracion'.
 * @param {string} [paramEmail] Email opcional recibido por parámetro de URL o llamada cliente
 */
function obtenerInfoUsuario(paramEmail) {
  try {
    var email = '';
    try {
      email = Session.getActiveUser().getEmail();
    } catch(eSes) {}
    if (!email && paramEmail) {
      email = paramEmail;
    }
    email = String(email || '').trim().toLowerCase();

    var esSuperAdmin = email.indexOf("rcrd.03") !== -1 || 
                       email.indexOf("admin.demo") !== -1 || 
                       email.indexOf("luis.andia.valverde") !== -1 || 
                       email.indexOf("directivo.demo") !== -1;
    var esDominioInstitucional = email.endsWith('@tu-colegio.edu.bo');

    // Validación de dominio institucional o superadmin
    if (!email || (!esDominioInstitucional && !esSuperAdmin)) {
      return {
        autenticado: false,
        email: email || 'Sin correo detectado',
        rol: 'DOMINIO_INVALIDO',
        cursos: '',
        estudiante: '',
        esSuperAdmin: false,
        mensajeError: 'Para acceder al Sistema de Trazabilidad de Nivel Inicial debes identificarte con tu correo oficial @tu-colegio.edu.bo.'
      };
    }
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Configuracion');
    // Si no existe la hoja Configuracion, se inicializa automáticamente
    if (!sheet) {
      sheet = ss.insertSheet('Configuracion');
      sheet.appendRow(['Correo', 'Rol', 'CursoAsignado', 'EstudianteAsignado']);
      sheet.appendRow([email, 'ADMIN', '', '']);
      return { autenticado: true, email: email, rol: 'ADMIN', cursos: '', estudiante: '', esSuperAdmin: esSuperAdmin };
    }
    var data = sheet.getDataRange().getValues();
    var emailBuscado = email.toLowerCase().trim();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toLowerCase() === emailBuscado) {
        return {
          autenticado: true,
          email: email,
          rol: normalizarRol(String(data[i][1])),
          cursos: String(data[i][2] || '').trim(),
          estudiante: String(data[i][3] || '').trim(),
          esSuperAdmin: esSuperAdmin
        };
      }
    }
    // SuperAdmin tiene acceso como ADMIN por defecto
    if (esSuperAdmin) {
      return { autenticado: true, email: email, rol: 'ADMIN', cursos: '', estudiante: '', esSuperAdmin: true };
    }
    // Cuentas de Dirección institucional tienen acceso como DIRECCION por defecto
    var esEmailDireccion = email.indexOf("direccion") !== -1 || email.indexOf("directora") !== -1 || email.indexOf("rector") !== -1;
    if (esEmailDireccion) {
      return { autenticado: true, email: email, rol: 'DIRECCION', cursos: '', estudiante: '', esSuperAdmin: esSuperAdmin };
    }
    return {
      autenticado: false,
      email: email,
      rol: 'NO_AUTORIZADO',
      cursos: '',
      estudiante: '',
      esSuperAdmin: false,
      mensajeError: 'Tu correo no está registrado en la base de usuarios autorizados. Contacta al administrador.'
    };
  } catch (e) {
    Logger.log('Error en obtenerInfoUsuario: ' + e.toString());
    return { autenticado: false, email: '', rol: 'ERROR', cursos: '', estudiante: '', esSuperAdmin: false, mensajeError: e.message };
  }
}

/**
 * Abre el panel modal de administración y generación de informes dentro de Google Sheets.
 */
function abrirPanelInteractivo() {
  actualizarEstructuraHojas(true);
  var userInfo = obtenerInfoUsuario();
  if (!userInfo.autenticado && userInfo.rol === 'DOMINIO_INVALIDO') {
    var html = HtmlService.createHtmlOutput(
      '<div style="font-family: sans-serif; text-align: center; padding: 25px; color: #1e293b;">' +
      '<div style="font-size: 48px; margin-bottom: 10px;">🔐</div>' +
      '<h2 style="color: #e11d48; margin-bottom: 15px;">Acceso Restringido</h2>' +
      '<div style="background: #fef3c7; border: 1px solid #f59e0b; padding: 15px; border-radius: 8px; margin: 15px 0;">' +
      '<p style="color: #92400e; font-size: 14px; margin-bottom: 8px;"><strong>Debes ingresar con tu correo institucional:</strong></p>' +
      '<p style="color: #92400e; font-size: 18px; font-weight: bold; margin: 5px 0;">@tu-colegio.edu.bo</p>' +
      '</div>' +
      '<p style="color: #64748b; font-size: 12px;">Cuenta actual: ' + (userInfo.email || 'No disponible') + '</p>' +
      '</div>'
    ).setWidth(520).setHeight(360);
    SpreadsheetApp.getUi().showModalDialog(html, 'Acceso Restringido - Dominio No Autorizado');
    return;
  }
  if (!userInfo.autenticado) {
    var html2 = HtmlService.createHtmlOutput(
      '<div style="font-family: sans-serif; text-align: center; padding: 30px; color: #1e293b;">' +
      '<div style="font-size: 48px; margin-bottom: 10px;">⚠️</div>' +
      '<h2 style="color: #e11d48; margin-bottom: 10px;">Acceso No Autorizado</h2>' +
      '<p style="color: #64748b; font-size: 14px;">' + (userInfo.mensajeError || 'No se pudo verificar tu cuenta.') + '</p>' +
      '<p style="color: #94a3b8; font-size: 12px; margin-top: 15px;">Correo: ' + userInfo.email + '</p>' +
      '</div>'
    ).setWidth(480).setHeight(280);
    SpreadsheetApp.getUi().showModalDialog(html2, 'Error de Autorización');
    return;
  }
  var template = HtmlService.createTemplateFromFile('PanelInteractivo');
  template.userInfo = userInfo;
  var htmlOutput = template.evaluate()
    .setWidth(950)
    .setHeight(720)
    .setTitle('Generador de Informes - ' + userInfo.rol);
  SpreadsheetApp.getUi().showModalDialog(htmlOutput, 'Generador de Informes (' + userInfo.rol + ')');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/**
 * Renderiza la pantalla institucional de acceso denegado con selector multi-cuenta.
 */
function CBSC_Auth_renderAccesoDenegado(tituloApp, mensajeMotivo, emailUsuario) {
  var template = HtmlService.createTemplateFromFile('CBSC_Acceso_Denegado');
  var scriptUrl = '';
  try {
    scriptUrl = ScriptApp.getService().getUrl();
  } catch(e) {
    console.warn("[CBSC Auth] Error al resolver URL: " + e.message);
  }
  if (!scriptUrl || scriptUrl.indexOf('https://script.google.com') !== 0) {
    scriptUrl = "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec";
  }
  template.tituloApp = tituloApp || 'Sistema de Trazabilidad Nivel Inicial';
  template.mensajeMotivo = mensajeMotivo || 'Debes acceder con tu correo institucional @tu-colegio.edu.bo.';
  template.emailUsuario = emailUsuario || '';
  template.appUrl = scriptUrl;
  return template.evaluate()
    .setTitle('Acceso no autorizado · ' + (tituloApp || 'Colegio Británico'))
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// ============================================================================
// 2. RUTAS Y SERVICIO WEB (doGet)  [M2: ALLOWALL en TODAS las respuestas]
// ============================================================================
function doGet(e) {
  try {
    actualizarEstructuraHojas(true);
    var p = (e && e.parameter) || {};
    var paramEmail = p.email || p.user || p.correo || "";
    var userInfo = obtenerInfoUsuario(paramEmail);

    // 1. Dominio no institucional o usuario no autenticado -> Renderizar pantalla con selector multi-cuenta
    if (!userInfo.autenticado) {
      if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
        return CBSC_Auth_renderAccesoDenegado(
          'Sistema de Trazabilidad Nivel Inicial',
          userInfo.mensajeError || 'Debes acceder con tu correo institucional @tu-colegio.edu.bo. Selecciona una de tus cuentas Google o escribe tu correo institucional.',
          userInfo.email !== 'Sin correo detectado' ? userInfo.email : ''
        );
      }
    }

    var curso = e && e.parameter ? e.parameter.curso : null;
    var fila = e && e.parameter ? parseInt(e.parameter.fila, 10) : NaN;
    var tri = e && e.parameter ? (e.parameter.tri || '1') : '1';
    var estadosConsolidacion = obtenerEstadoConsolidacionTrimestres();

    // 3. Flujo para rol PADRES
    if (userInfo.rol === 'PADRES') {
      if (!userInfo.estudiante) {
        return HtmlService.createHtmlOutput(
          '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Sin Estudiante Asignado</title>' +
          '<style>body{font-family:Segoe UI,sans-serif;background:#f8fafc;padding:30px;text-align:center;}' +
          '.box{background:#fff;border-radius:12px;padding:30px;max-width:500px;margin:40px auto;border:1px solid #e2e8f0;box-shadow:0 4px 6px rgba(0,0,0,0.05);}' +
          '</style></head><body><div class="box">' +
          '<div style="font-size:45px;">👨‍👩‍👧</div>' +
          '<h2 style="color:#e11d48;">Estudiante No Asignado</h2>' +
          '<p style="color:#64748b;">Tu usuario no tiene asociado un código de estudiante. Por favor comunícate con administración.</p>' +
          '</div></body></html>'
        ).setTitle('Estudiante No Asignado')
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL) // [M2]
          .addMetaTag('viewport', 'width=device-width, initial-scale=1');
      }
      var estadoPago = verificarEstadoPago(userInfo.estudiante);
      if (!estadoPago.alDia) {
        var mensajeBloqueo = '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Acceso Suspendido</title>' +
          '<style>body{font-family:Segoe UI,sans-serif;background:#0f172a;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px;}' +
          '.card{background:#fff;padding:35px;border-radius:16px;max-width:520px;text-align:center;border-top:6px solid #e11d48;box-shadow:0 20px 25px rgba(0,0,0,0.4);}' +
          'h2{color:#e11d48;margin:10px 0;}p{color:#334155;font-size:14px;}' +
          '.info-box{background:#fffbeb;border-left:4px solid #f59e0b;padding:12px;text-align:left;border-radius:6px;margin:15px 0;font-size:13px;color:#92400e;}' +
          '</style></head><body><div class="card">' +
          '<div style="font-size:50px;">🔒</div>' +
          '<h2>Acceso Suspendido</h2>' +
          '<p>El acceso al informe se encuentra temporalmente suspendido debido a cuotas pendientes de pago.</p>' +
          '<div class="info-box">' +
          '<p style="margin:0 0 4px 0;"><strong>📋 Estado de Pagos:</strong> ' + estadoPago.estado + '</p>' +
          '<p style="margin:0 0 4px 0;"><strong>Último Pago:</strong> ' + (estadoPago.ultimoPago || 'No registrado') + '</p>' +
          (estadoPago.observaciones ? '<p style="margin:0;"><strong>Obs:</strong> ' + estadoPago.observaciones + '</p>' : '') +
          '</div>' +
          '<p style="color:#64748b;font-size:12px;">Código Estudiante: <strong>' + userInfo.estudiante + '</strong></p>' +
          '</div></body></html>';
        return HtmlService.createHtmlOutput(mensajeBloqueo)
          .setTitle('Acceso Suspendido')
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL) // [M2]
          .addMetaTag('viewport', 'width=device-width, initial-scale=1');
      }
      var busqueda = buscarEstudiantePorCodigo(userInfo.estudiante);
      if (!busqueda.encontrado) {
        return HtmlService.createHtmlOutput(
          '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Estudiante No Encontrado</title></head><body style="font-family:Segoe UI,sans-serif;text-align:center;padding:40px;">' +
          '<h2 style="color:#e11d48;">⚠️ Estudiante No Encontrado</h2>' +
          '<p>No se encontró el código <strong>' + userInfo.estudiante + '</strong> en las listas del sistema.</p>' +
          '</body></html>'
        ).setTitle('Error')
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL) // [M2]
          .addMetaTag('viewport', 'width=device-width, initial-scale=1');
      }
      curso = busqueda.curso;
      fila = busqueda.fila;
    }

    // 4. Validación para DOCENTES
    if (userInfo.rol === 'DOCENTE' && curso && !docentePuedeAcceder(userInfo, curso)) {
      return HtmlService.createHtmlOutput(
        '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Acceso Restringido</title></head><body style="font-family:Segoe UI,sans-serif;text-align:center;padding:40px;">' +
        '<h2 style="color:#e11d48;">⚠️ Acceso Restringido</h2>' +
        '<p>Solo tienes autorización para visualizar tus cursos asignados: <strong>' + userInfo.cursos + '</strong></p>' +
        '</body></html>'
      ).setTitle('Acceso Restringido')
        .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL) // [M2]
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    }

    // 5. Carga de Informe Holístico Individual si se especifican curso y fila
    if (curso && !isNaN(fila)) {
      var datos = null;
      if (tri === 'anual') {
        datos = getDatosAnuales(curso, fila);
      } else {
        var triEval = (tri === 'traz' || tri === 'informes') ? '1' : tri;
        datos = getDatosHolisticos(curso, fila, triEval);
        if (datos) {
          datos.t1 = getDatosHolisticos(curso, fila, '1') || {};
          datos.t2 = getDatosHolisticos(curso, fila, '2') || {};
          datos.t3 = getDatosHolisticos(curso, fila, '3') || {};
          datos.analitica = calcularAnaliticaAprendizaje(datos.t1, datos.t2, datos.t3);
        }
      }
      if (datos && datos.nombre) {
        var template = HtmlService.createTemplateFromFile('InformeHolistico');
        template.datos = datos;
        template.triActivo = tri;
        template.userInfo = userInfo;
        template.estadosConsolidacion = estadosConsolidacion;
        var triNum = String(tri).replace(/[^123]/g, '');
        template.esConsolidadoActivo = !!(triNum && estadosConsolidacion[triNum] && estadosConsolidacion[triNum].cerrado);
        template.infoConsolidacionActivo = (triNum && estadosConsolidacion[triNum]) ? estadosConsolidacion[triNum] : { cerrado: false };
        if (tri !== 'anual' && tri !== 'traz' && tri !== 'informes') {
          if (datos.competencies && Array.isArray(datos.competencies)) {
            var competenciasOrdenadas = datos.competencies.slice().sort(function(a, b) {
              return (a.campo || '').localeCompare(b.campo || '');
            });
            var labelsGrafico = [], valoresGrafico = [], coloresPuntos = [], contadores = {};
            for (var i = 0; i < competenciasOrdenadas.length; i++) {
              var it = competenciasOrdenadas[i];
              var abr = abreviarCampo(it.campo);
              var colorIcono = obtenerColorCampo(it.campo);
              if (!contadores[abr]) contadores[abr] = 1;
              var codigoCompetencia = abr + contadores[abr];
              contadores[abr]++;
              labelsGrafico.push(codigoCompetencia);
              coloresPuntos.push(colorIcono);
              var val = it.nota === 'DP' ? 4 : it.nota === 'DO' ? 3 : it.nota === 'DA' ? 2 : it.nota === 'ED' ? 1 : 0;
              valoresGrafico.push(val);
            }
            template.labelsGrafico = labelsGrafico;
            template.valoresGrafico = valoresGrafico;
            template.coloresPuntos = coloresPuntos;
          } else {
            template.labelsGrafico = [];
            template.valoresGrafico = [];
            template.coloresPuntos = [];
          }
        }
        return template.evaluate()
          .setTitle('Informe Holístico - ' + datos.nombre)
          .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
          .addMetaTag('viewport', 'width=device-width, initial-scale=1');
      }
    }

    // 6. Por defecto: Portal de Selección (AppWeb)
    var templatePortal = HtmlService.createTemplateFromFile('AppWeb');
    templatePortal.userInfo = userInfo;
    templatePortal.estadosConsolidacion = estadosConsolidacion;
    var rawPage = (e && e.parameter && (e.parameter.page || e.parameter.view || e.parameter.tab || e.parameter.tri)) || "";
    var rawPageNorm = String(rawPage).toLowerCase().trim();
    var triInicial = "";
    if (rawPageNorm === "diario" || rawPageNorm === "registro" || rawPageNorm === "1") triInicial = "1";
    else if (rawPageNorm === "dimensiones" || rawPageNorm === "anual") triInicial = "anual";
    else if (rawPageNorm === "boletines" || rawPageNorm === "informes" || rawPageNorm === "reportes") triInicial = "informes";
    else if (rawPageNorm === "traz" || rawPageNorm === "trazabilidad") triInicial = "traz";
    else if (rawPageNorm === "2" || rawPageNorm === "3") triInicial = rawPageNorm;
    templatePortal.triInicial = triInicial;
    return templatePortal.evaluate()
      .setTitle('Portal de Informes - Colegio Británico')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover');
  } catch (error) {
    Logger.log('Error en doGet: ' + error.toString());
    var errorMsg = '<div style="font-family: Segoe UI, sans-serif; text-align: center; margin-top: 50px; padding: 20px; border: 2px solid #e11d48; border-radius: 8px; max-width: 600px; margin-left: auto; margin-right: auto;">' +
      '<h2 style="color: #e11d48;">⚠️ Error del Servidor</h2>' +
      '<p style="color: #334155; background: #f1f5f9; padding: 15px; border-radius: 6px; font-family: monospace; text-align: left;">' + error.toString() + '</p>' +
      '<a href="' + getAppUrl() + '" style="display: inline-block; margin-top: 15px; padding: 10px 20px; background: #3b82f6; color: white; text-decoration: none; border-radius: 6px; font-weight: bold;">Volver al Inicio</a>' +
      '</div>';
    return HtmlService.createHtmlOutput(errorMsg)
      .setTitle('Error')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL) // [M2]
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }
}

// ============================================================================
// 3. UTILIDADES DE CAMPOS Y PERSONAL
// ============================================================================
function abreviarCampo(campo) {
  var lowC = String(campo || '').toLowerCase();
  if (lowC.includes('cosmos') || lowC.includes('pensamiento')) return 'CyP';
  if (lowC.includes('comunidad') || lowC.includes('sociedad')) return 'CyS';
  if (lowC.includes('tierra') || lowC.includes('vida')) return 'VTT';
  if (lowC.includes('ciencia') || lowC.includes('tecnolog') || lowC.includes('producci')) return 'CTP';
  return String(campo || '').substring(0, 3).toUpperCase();
}

function obtenerColorCampo(campo) {
  var lowC = String(campo || '').toLowerCase();
  if (lowC.includes('cosmos') || lowC.includes('pensamiento')) return '#7c3aed'; // Violeta
  if (lowC.includes('comunidad') || lowC.includes('sociedad')) return '#db2777'; // Rosa intenso
  if (lowC.includes('tierra') || lowC.includes('vida')) return '#059669';       // Verde esmeralda
  if (lowC.includes('ciencia') || lowC.includes('tecnolog') || lowC.includes('producci')) return '#d97706'; // Ámbar
  return '#2563eb'; // Azul corporativo por defecto
}

function obtenerPersonalAsignado(cursoNombre) {
  var cursoUpper = String(cursoNombre || '').toUpperCase();
  var esTurnoTarde = cursoUpper.includes('TT') || cursoUpper.includes('TARDE');
  var directora = esTurnoTarde ? 'Lic. Directivo Demo 4' : 'Directivo Demo 3 G.';
  var maestra = 'Lic. Maria Luisa Romero Ovando';
  if (esTurnoTarde) {
    if (cursoUpper.includes('PREKINDER A') || cursoUpper.includes('PRE KINDER A')) maestra = 'Prof. Esperanza Villalobos';
    else if (cursoUpper.includes('KINDER A')) maestra = 'Prof. Marcela demo';
  } else {
    if (cursoUpper.includes('PREKINDER A') || cursoUpper.includes('PRE KINDER A')) maestra = 'Prof. Laura S. Jareño E.';
    else if (cursoUpper.includes('PREKINDER B') || cursoUpper.includes('PRE KINDER B')) maestra = 'Prof. Vivian Montero Cava';
    else if (cursoUpper.includes('KINDER A')) maestra = 'Prof. Marcela demo U.';
    else if (cursoUpper.includes('KINDER B')) maestra = 'Prof. Gladys Urape A.';
  }
  return { directora: directora, maestra: maestra };
}

function getCursosDisponibles() {
  var userInfo = obtenerInfoUsuario();
  if (!userInfo.autenticado) return [];
  if (esAdminODireccion(userInfo)) {
    return obtenerBasesCursos();
  }
  if (userInfo.rol === 'DOCENTE' && userInfo.cursos) {
    var bases = obtenerBasesCursos();
    var config = userInfo.cursos.split(',').map(function(c) { return c.trim(); }).filter(function(c) { return c !== ''; });
    var resultado = [];
    config.forEach(function(c) {
      var norm = normalizarCurso(c);
      var match = null;
      for (var i = 0; i < bases.length; i++) {
        if (normalizarCurso(bases[i]) === norm) { match = bases[i]; break; }
      }
      var final = match || c;
      if (resultado.indexOf(final) === -1) resultado.push(final);
    });
    return resultado;
  }
  return [];
}

// Alias utilizado por AppWeb.html y PanelInteractivo.html
function obtenerCursosDisponibles() {
  return getCursosDisponibles();
}

function obtenerHojaTri(cursoBase, tri) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    try { ss = SpreadsheetApp.openById('TU_GOOGLE_ID_AQUI'); } catch(eOpen) {}
  }
  if (!ss) return null;
  var triStr = String(tri || '1').replace(/[^123]/g, '') || '1';
  var sheets = ss.getSheets();
  var baseTrim = String(cursoBase || '').replace(/\s*(1T|2T|3T|T1|T2|T3)$/i, '').trim();
  // Pasada 1: coincidencia exacta del nombre base
  for (var i = 0; i < sheets.length; i++) {
    var sName = sheets[i].getName();
    var nombreLimpio = sName.replace(/\s*(1T|2T|3T|T1|T2|T3)$/i, '').trim();
    if (nombreLimpio.toUpperCase() === baseTrim.toUpperCase()) {
      if (sName.toUpperCase().includes(triStr + 'T') || sName.toUpperCase().includes('T' + triStr)) return sheets[i];
      if (triStr === '1' && !/[123]/.test(sName)) return sheets[i];
    }
  }
  // Pasada 2: coincidencia normalizada (sin TM / TT)
  var normBase = normalizarCurso(baseTrim);
  for (var j = 0; j < sheets.length; j++) {
    var sName2 = sheets[j].getName();
    var nombreLimpio2 = sName2.replace(/\s*(1T|2T|3T|T1|T2|T3)$/i, '').trim();
    if (normalizarCurso(nombreLimpio2) === normBase) {
      if (sName2.toUpperCase().includes(triStr + 'T') || sName2.toUpperCase().includes('T' + triStr)) return sheets[j];
      if (triStr === '1' && !/[123]/.test(sName2)) return sheets[j];
    }
  }
  return null;
}

function getEstudiantesPorCurso(cursoNombre, tri) {
  var userInfo = obtenerInfoUsuario();
  if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, cursoNombre)) {
    throw new Error('No tienes permisos para acceder a este curso');
  }
  if (userInfo.rol === 'PADRES') throw new Error('Los padres no pueden consultar listas de curso');
  var triStr = String(tri || '1').replace(/[^123]/g, '') || '1';
  var sheet = obtenerHojaTri(cursoNombre, triStr);
  if (!sheet) return [];
  var lastRow = sheet.getLastRow();
  var lastCol = sheet.getLastColumn();
  if (lastRow < 3) return [];
  var critIdx = detectarIndiceCriterio(sheet);
  var derIdxPsico = critIdx + 15;
  var derIdxPsi = critIdx + 27;
  var condIdx = critIdx + 14;
  var data = sheet.getRange(3, 1, lastRow - 2, lastCol).getValues();
  var estudiantes = [];
  for (var i = 0; i < data.length; i++) {
    var r = data[i];
    var nombre = String(r[1] || '').trim();
    if (!nombre) continue;
    var cod = String(r[0] || '').trim();
    var derPsico = (derIdxPsico < r.length) && (String(r[derIdxPsico]).toUpperCase() === 'VERDADERO' || r[derIdxPsico] === true);
    var derPsi = (derIdxPsi < r.length) && (String(r[derIdxPsi]).toUpperCase() === 'VERDADERO' || r[derIdxPsi] === true);
    var esDerivado = derPsico || derPsi;
    var condicion = (condIdx < r.length) ? String(r[condIdx] || '').trim() : '';
    var countED = 0;
    var countDA = 0;
    for (var c = 3; c < critIdx && c < r.length; c++) {
      var n = String(r[c] || '').trim().toUpperCase();
      if (n === 'ED') countED++;
      else if (n === 'DA') countDA++;
    }
    var nivelAlerta = 'VERDE';
    var motivoAlerta = 'Desarrollo Óptimo / Pleno';
    if (esDerivado || countED >= 2 || (condicion && condicion.length > 2)) {
      nivelAlerta = 'ROJO';
      motivoAlerta = esDerivado ? 'Derivación activa a Gabinete' : (countED >= 2 ? (countED + ' indicadores En Desarrollo') : ('Condición: ' + condicion));
    } else if (countED === 1 || countDA >= 3) {
      nivelAlerta = 'AMARILLO';
      motivoAlerta = countED === 1 ? '1 indicador En Desarrollo (Alerta preventiva)' : (countDA + ' indicadores en Desarrollo Aceptable');
    }
    estudiantes.push({
      fila: i + 3,
      cod: cod,
      nombre: nombre,
      derivado: esDerivado,
      condicion: condicion,
      countED: countED,
      countDA: countDA,
      nivelAlerta: nivelAlerta,
      motivoAlerta: motivoAlerta,
      tri: triStr
    });
  }
  return estudiantes;
}

function buscarEstudiantePorCodigo(codigoEstudiante) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheets = ss.getSheets();
  var codTarget = String(codigoEstudiante || '').trim().toLowerCase();
  for (var s = 0; s < sheets.length; s++) {
    var sheet = sheets[s];
    if (sheet.isSheetHidden()) continue;
    var sName = sheet.getName();
    var sNameUpper = sName.toUpperCase();
    if (sNameUpper === 'ASISTENCIA' || sNameUpper === 'METADATADOCS' || sNameUpper === 'CONFIGURACION' || sNameUpper === 'PAGOS') continue;
    var data = sheet.getDataRange().getValues();
    for (var r = 2; r < data.length; r++) {
      if (String(data[r][0] || '').trim().toLowerCase() === codTarget) {
        return {
          encontrado: true,
          curso: sName.replace(/\s*(1T|2T|3T|T1|T2|T3)$/i, '').trim(),
          fila: r + 1,
          tri: '1'
        };
      }
    }
  }
  return { encontrado: false };
}

// ============================================================================
// 4. LECTURA DE DATOS HOLÍSTICOS
// ============================================================================
function getDatosHolisticos(cursoNombre, fila, tri) {
  var triNorm = String(tri || '1').replace(/[^123]/g, '') || '1';
  var sheet = obtenerHojaTri(cursoNombre, triNorm);
  if (!sheet) return null;
  var lastCol = sheet.getLastColumn();
  if (lastCol < 4 || fila > sheet.getLastRow()) return null;
  var row1 = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var row2 = sheet.getRange(2, 1, 1, lastCol).getValues()[0];
  var data = sheet.getRange(fila, 1, 1, lastCol).getValues()[0];
  var personal = obtenerPersonalAsignado(cursoNombre);
  var critIdx = detectarIndiceCriterio(sheet);
  var competencies = [];
  var currentCampo = '';
  for (var i = 3; i < critIdx && i < lastCol; i++) {
    if (row1[i]) currentCampo = row1[i].toString().trim();
    var txt = row2[i] ? row2[i].toString() : '';
    var dim = '';
    var match = txt.match(/^(Ser|Hacer|Saber|Decidir)\b/i);
    if (match) {
      dim = match[1].toUpperCase();
      txt = txt.replace(match[0], '').replace(/^[\s:.-]+/, '');
    }
    competencies.push({
      campo: currentCampo || '',
      dimension: dim || 'General',
      texto: txt || '',
      nota: String(data[i] || '').trim().toUpperCase(),
      colIdx: i - 3,
      originalIndex: i - 3
    });
  }
  var pB = function(v) { return String(v).toUpperCase() === 'VERDADERO' || v === true; };
  var condicionActual = data[critIdx + 14] || '';
  // Búsqueda en trimestres anteriores si la condición está vacía
  if ((!condicionActual || String(condicionActual).trim() === '') && triNorm !== '1') {
    var ordenBusqueda = (triNorm === '3') ? ['2', '1'] : ['1'];
    for (var t = 0; t < ordenBusqueda.length; t++) {
      try {
        var sheetAnt = obtenerHojaTri(cursoNombre, ordenBusqueda[t]);
        if (sheetAnt) {
          var maxFilas = sheetAnt.getLastRow();
          if (fila <= maxFilas && maxFilas >= 2) {
            var colsAnt = sheetAnt.getLastColumn();
            var critIdxAnt = detectarIndiceCriterio(sheetAnt);
            if ((critIdxAnt + 14) < colsAnt) {
              var condAnt = sheetAnt.getRange(fila, 1, 1, colsAnt).getValues()[0][critIdxAnt + 14] || '';
              if (condAnt && String(condAnt).trim() !== '') { condicionActual = condAnt; break; }
            }
          }
        }
      } catch (e) { Logger.log('Error buscando historial de condición: ' + e.toString()); }
    }
  }
  var codEstudiante = String(data[0] || '').trim();
  var asistenciaInfo = obtenerDatosAsistencia(codEstudiante);
  var trimestreTexto = triNorm === '2' ? '2DO TRIMESTRE' : (triNorm === '3' ? '3ER TRIMESTRE' : '1ER TRIMESTRE');
  return {
    curso: cursoNombre,
    fila: fila,
    tri: triNorm,
    trimestre: trimestreTexto,
    maestra: personal.maestra,
    directora: personal.directora,
    cod: codEstudiante,
    nombre: String(data[1] || '').trim(),
    conductaNum: data[2] !== undefined && data[2] !== null ? String(data[2]) : '',
    competencies: competencies,
    asistenciaPct: asistenciaInfo.pct,
    asistenciaPctConLicencia: asistenciaInfo.pctConLicencia || asistenciaInfo.pct,
    asistenciaPctSinLicencia: asistenciaInfo.pctSinLicencia || asistenciaInfo.pct,
    // [M3] Alias para compatibilidad con todas las maquetas y la vista web
    asistenciaReal: asistenciaInfo.pctSinLicencia || asistenciaInfo.pct,
    asistenciaAdmin: asistenciaInfo.pctConLicencia || asistenciaInfo.pct,
    asistenciaFaltas: asistenciaInfo.faltas,
    asistenciaRetrasos: asistenciaInfo.retrasos,
    asistenciaLicencias: asistenciaInfo.licencias,
    fechasFaltas: asistenciaInfo.fFaltas,
    fechasLicencias: asistenciaInfo.fLicencias,
    fechasRetrasos: asistenciaInfo.fRetrasos,
    criterio: data[critIdx] || '',
    cosmos: data[critIdx + 1] || '',
    comunidad: data[critIdx + 2] || '',
    tierra: data[critIdx + 3] || '',
    ciencia: data[critIdx + 4] || '',
    conductaLit: data[critIdx + 5] || '',
    entrevista: data[critIdx + 6] || '',
    estrategias: data[critIdx + 7] || '',
    derivacion: data[critIdx + 8] || '',
    evaluacion: data[critIdx + 9] || '',
    devolucion: data[critIdx + 10] || '',
    intervencion: data[critIdx + 11] || '',
    conclusion: data[critIdx + 12] || '',
    direccionGral: data[critIdx + 13] || '',
    condicion: condicionActual,
    chkDerivado: pB(data[critIdx + 15]),
    chkValorado: pB(data[critIdx + 16]),
    chkDevolucion: pB(data[critIdx + 17]),
    chkIntegradora: pB(data[critIdx + 18]),
    chkAdaptaciones: pB(data[critIdx + 19]),
    chkInformeExt: pB(data[critIdx + 20]),
    chkIntervencionExt: pB(data[critIdx + 21]),
    chkAulaApoyo: pB(data[critIdx + 22]),
    psiDerivacion: data[critIdx + 23] || '',
    psiEvaluacion: data[critIdx + 24] || '',
    psiDevolucion: data[critIdx + 25] || '',
    psiIntervencion: data[critIdx + 26] || '',
    psiChkDerivado: pB(data[critIdx + 27]),
    psiChkValorado: pB(data[critIdx + 28]),
    psiChkDevolucion: pB(data[critIdx + 29]),
    psiChkAdaptaciones: pB(data[critIdx + 30]),
    psiChkInformeExt: pB(data[critIdx + 31]),
    psiChkIntervencionExt: pB(data[critIdx + 32]),
    psiChkPsicoeducativa: pB(data[critIdx + 33]),
    sucesos: data[critIdx + 34] || '',
    chkEP1: triNorm === '1' ? pB(data[critIdx + 35]) : false,
    chkRP1: triNorm === '1' ? pB(data[critIdx + 36]) : false,
    chkEP2: triNorm === '2' ? pB(data[critIdx + 35]) : false,
    chkEP3: triNorm === '2' ? pB(data[critIdx + 36]) : false,
    chkEP4: triNorm === '3' ? pB(data[critIdx + 35]) : false,
    chkRP2: triNorm === '3' ? pB(data[critIdx + 36]) : false,
    trazConclusiones: data[critIdx + 37] || '',
    trazGabinete: data[critIdx + 38] || '',
    trazProgreso: data[critIdx + 39] || '',
    trazAcuerdos: data[critIdx + 40] || '',
    trazPalanca: data[critIdx + 41] || ''
  };
}

function getDatosAnuales(cursoNombre, fila) {
  var t1 = getDatosHolisticos(cursoNombre, fila, '1') || {};
  var t2 = getDatosHolisticos(cursoNombre, fila, '2') || {};
  var t3 = getDatosHolisticos(cursoNombre, fila, '3') || {};
  if (!t1.nombre && !t2.nombre && !t3.nombre) return null;
  var analitica = calcularAnaliticaAprendizaje(t1, t2, t3);
  return {
    curso: cursoNombre,
    fila: fila,
    cod: t1.cod || t2.cod || t3.cod || '',
    nombre: t1.nombre || t2.nombre || t3.nombre || '',
    maestra: t1.maestra || t2.maestra || t3.maestra || '',
    directora: t1.directora || t2.directora || t3.directora || '',
    condicion: t1.condicion || t2.condicion || t3.condicion || '',
    asistenciaPct: t1.asistenciaPct || '99%',
    asistenciaPctConLicencia: t1.asistenciaPctConLicencia || t1.asistenciaPct || '99%',
    asistenciaPctSinLicencia: t1.asistenciaPctSinLicencia || t1.asistenciaPct || '99%',
    // [M3] Alias de compatibilidad
    asistenciaReal: t1.asistenciaPctSinLicencia || t1.asistenciaPct || '99%',
    asistenciaAdmin: t1.asistenciaPctConLicencia || t1.asistenciaPct || '99%',
    asistenciaFaltas: t1.asistenciaFaltas || 0,
    asistenciaRetrasos: t1.asistenciaRetrasos || 0,
    asistenciaLicencias: t1.asistenciaLicencias || 0,
    fechasFaltas: t1.fechasFaltas || [],
    fechasRetrasos: t1.fechasRetrasos || [],
    fechasLicencias: t1.fechasLicencias || [],
    t1: t1,
    t2: t2,
    t3: t3,
    analitica: analitica
  };
}

// >>> FIN DE LA PARTE 1 de 3 — Continúa en la siguiente respuesta con "PARTE 2"

// ============================================================================
// 5. GUARDADO DE DATOS (Concurrencia + Roles + Integridad)
// ============================================================================
function guardarDatosHolisticos(datosWeb) {
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo) && userInfo.rol !== 'DOCENTE') {
    return { success: false, message: 'No tienes permisos para guardar datos' };
  }
  if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, datosWeb.curso)) {
    return { success: false, message: 'Solo puedes editar datos de tus cursos asignados' };
  }

  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var f = parseInt(datosWeb.fila, 10);
    if (isNaN(f) || f < 3) return { success: false, message: 'Error: Fila de datos inválida.' };

    // ---- Caso A: Guardado desde pestaña de Trazabilidad ----
    if (datosWeb.isTraz) {
      var sheetTraz = obtenerHojaTri(datosWeb.curso, '1');
      if (!sheetTraz) return { success: false, message: 'Hoja 1T no encontrada.' };
      var lastCol = sheetTraz.getLastColumn();
      var critIdx = detectarIndiceCriterio(sheetTraz);

      // Garantiza columna de Habilidades Palanca (critIdx+41 → columna 54 estándar)
      var targetColPalanca = critIdx + 41;
      var colSheetPalanca = targetColPalanca + 1;
      if (sheetTraz.getMaxColumns() < colSheetPalanca) {
        sheetTraz.insertColumnsAfter(sheetTraz.getMaxColumns(), colSheetPalanca - sheetTraz.getMaxColumns());
      }
      var cellHeaderPalanca = sheetTraz.getRange(2, colSheetPalanca).getValue();
      if (!cellHeaderPalanca || String(cellHeaderPalanca).trim() === '' || String(cellHeaderPalanca).indexOf('Habilidades Palanca') === -1) {
        var celdaP = sheetTraz.getRange(2, colSheetPalanca);
        celdaP.setValue('Trazabilidad Habilidades Palanca');
        celdaP.setBackground('#0d9488'); celdaP.setFontColor('#ffffff');
        celdaP.setFontWeight('bold'); celdaP.setHorizontalAlignment('center');
      }
      lastCol = Math.max(sheetTraz.getLastColumn(), colSheetPalanca);

      var rowDataTraz = sheetTraz.getRange(f, 1, 1, lastCol).getValues()[0];
      rowDataTraz[critIdx + 14] = datosWeb.condicion || '';
      rowDataTraz[critIdx + 37] = datosWeb.trazConclusiones || '';
      rowDataTraz[critIdx + 38] = datosWeb.trazGabinete || '';
      rowDataTraz[critIdx + 39] = datosWeb.trazProgreso || '';
      rowDataTraz[critIdx + 40] = datosWeb.trazAcuerdos || '';
      rowDataTraz[critIdx + 41] = datosWeb.trazPalanca || '';

      // Sanitización de validaciones en fila de Trazabilidad
      var numColsTraz = lastCol - critIdx;
      if (numColsTraz > 0) {
        try {
          var rngTraz = sheetTraz.getRange(f, critIdx + 1, 1, numColsTraz);
          var valTraz = rngTraz.getDataValidations()[0];
          var chgTraz = false;
          for (var vt = 0; vt < valTraz.length; vt++) {
            if (valTraz[vt]) {
              var ctT = valTraz[vt].getCriteriaType();
              if (ctT === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST || ctT === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE) {
                valTraz[vt] = null; chgTraz = true;
              }
            }
          }
          if (chgTraz) rngTraz.setDataValidations([valTraz]);
        } catch(eSanTraz) {}
      }

      sheetTraz.getRange(f, 1, 1, lastCol).setValues([rowDataTraz]);
      return { success: true, message: 'Trazabilidad guardada correctamente.' };
    }

    // ---- Caso B: Guardado de Trimestre ----
    var estTri = verificarEstadoTrimestre(datosWeb.tri);
    if (estTri.cerrado && !esAdminODireccion(userInfo)) {
      return {
        success: false,
        consolidado: true,
        message: '🔒 El ' + (datosWeb.tri == '1' ? '1er' : datosWeb.tri == '2' ? '2do' : '3er') + ' Trimestre se encuentra CONSOLIDADO y cerrado oficialmente desde el ' + (estTri.fecha || '') + ' (' + (estTri.admin || 'Administración') + '). Está en modo SOLO LECTURA.'
      };
    }

    var sheet = obtenerHojaTri(datosWeb.curso, datosWeb.tri);
    if (!sheet) return { success: false, message: 'Hoja del trimestre no encontrada.' };
    var lastColT = sheet.getLastColumn();
    var critIdxT = detectarIndiceCriterio(sheet);

    var rowData = sheet.getRange(f, 1, 1, lastColT).getValues()[0];

    // Conducta numérica
    rowData[2] = (datosWeb.conductaNum === '' || datosWeb.conductaNum === undefined) ? '' : datosWeb.conductaNum;

    // Notas de competencias (columnas 3 en adelante, sin pisar el criterio)
    if (datosWeb.notas && datosWeb.notas.length > 0) {
      var notasLimpias = datosWeb.notas.map(function(n) { return (n === undefined || n === null) ? '' : String(n).trim().toUpperCase(); });
      for (var i = 0; i < notasLimpias.length; i++) {
        if ((3 + i) < critIdxT) rowData[3 + i] = notasLimpias[i];
      }
    }

    // Checkboxes dinámicos de Escuela/Reunión de Padres según trimestre
    var dyn1 = false, dyn2 = false;
    var triStr = String(datosWeb.tri);
    if (triStr === '1') { dyn1 = !!datosWeb.chkEP1; dyn2 = !!datosWeb.chkRP1; }
    else if (triStr === '2') { dyn1 = !!datosWeb.chkEP2; dyn2 = !!datosWeb.chkEP3; }
    else if (triStr === '3') { dyn1 = !!datosWeb.chkEP4; dyn2 = !!datosWeb.chkRP2; }

    var quali = [
      datosWeb.criterio, datosWeb.cosmos, datosWeb.comunidad, datosWeb.tierra, datosWeb.ciencia, datosWeb.conductaLit,
      datosWeb.entrevista, datosWeb.estrategias, datosWeb.derivacion, datosWeb.evaluacion, datosWeb.devolucion,
      datosWeb.intervencion, datosWeb.conclusion, datosWeb.direccionGral, datosWeb.condicion,
      datosWeb.chkDerivado, datosWeb.chkValorado, datosWeb.chkDevolucion, datosWeb.chkIntegradora,
      datosWeb.chkAdaptaciones, datosWeb.chkInformeExt, datosWeb.chkIntervencionExt, datosWeb.chkAulaApoyo,
      datosWeb.psiDerivacion, datosWeb.psiEvaluacion, datosWeb.psiDevolucion, datosWeb.psiIntervencion,
      datosWeb.psiChkDerivado, datosWeb.psiChkValorado, datosWeb.psiChkDevolucion,
      datosWeb.psiChkAdaptaciones, datosWeb.psiChkInformeExt, datosWeb.psiChkIntervencionExt, datosWeb.psiChkPsicoeducativa,
      datosWeb.sucesos, dyn1, dyn2
    ];
    // Blindaje: nunca sobrescribir con undefined/null (evita borrado accidental)
    for (var j = 0; j < quali.length; j++) {
      if ((critIdxT + j) < lastColT) {
        if (quali[j] !== undefined && quali[j] !== null) rowData[critIdxT + j] = quali[j];
      }
    }

    // Saneamiento proactivo de reglas de validación en la fila del estudiante (a partir de critIdxT)
    var numQualiCols = lastColT - critIdxT;
    var qualiRangeFila = null;
    if (numQualiCols > 0) {
      try {
        qualiRangeFila = sheet.getRange(f, critIdxT + 1, 1, numQualiCols);
        var rulesFila = qualiRangeFila.getDataValidations()[0];
        var huboCambio = false;
        for (var rk = 0; rk < rulesFila.length; rk++) {
          if (rulesFila[rk]) {
            var ct = rulesFila[rk].getCriteriaType();
            // Si la celda cualitativa o de checkbox tiene validación de lista (ej. ED, DA, DO, DP pegado por error como en AC15)
            if (ct === SpreadsheetApp.DataValidationCriteria.VALUE_IN_LIST ||
                ct === SpreadsheetApp.DataValidationCriteria.VALUE_IN_RANGE) {
              rulesFila[rk] = null;
              huboCambio = true;
            }
          }
        }
        if (huboCambio) {
          qualiRangeFila.setDataValidations([rulesFila]);
          Logger.log('Reglas de validación conflictivas eliminadas proactivamente en fila ' + f + ' de ' + sheet.getName());
        }
      } catch (eSan) {
        Logger.log('Aviso en saneamiento proactivo de fila: ' + eSan.toString());
      }
    }

    // Guardado resiliente con autorreparación ante excepciones de validación de Google Sheets
    try {
      sheet.getRange(f, 1, 1, lastColT).setValues([rowData]);
    } catch (errSet) {
      var msgErr = (errSet && errSet.message) ? errSet.message : errSet.toString();
      Logger.log('Conflicto detectado en setValues: ' + msgErr);
      if (msgErr.indexOf('validación de datos') !== -1 || msgErr.indexOf('validation') !== -1 || msgErr.indexOf('infringen') !== -1) {
        if (qualiRangeFila) {
          qualiRangeFila.clearDataValidations();
          Logger.log('clearDataValidations ejecutado de emergencia en fila ' + f + '. Reintentando guardado atómico...');
        }
        sheet.getRange(f, 1, 1, lastColT).setValues([rowData]);
        Logger.log('Guardado exitoso tras resolver conflicto de validación en celda.');
      } else {
        throw errSet;
      }
    }

    return { success: true, message: 'Datos guardados exitosamente.' };
  } catch (e) {
    Logger.log('Error en guardarDatosHolisticos: ' + e.toString());
    return { success: false, message: 'Error de guardado: ' + e.message };
  } finally {
    try { lock.releaseLock(); } catch (ignored) {}
  }
}

// ============================================================================
// 6. GENERACIÓN DE DOCUMENTOS PDF
// ============================================================================
function generarPDFIndividualPorTri(curso, fila, tri, tipo) {
  var triNorm = String(tri || '1').replace(/[^123]/g, '') || '1';
  var d = getDatosHolisticos(curso, fila, triNorm);
  if (!d) throw new Error('No se encontraron datos del estudiante para el trimestre ' + triNorm);
  d.tri = triNorm;
  d.trimestre = triNorm === '2' ? '2DO TRIMESTRE' : (triNorm === '3' ? '3ER TRIMESTRE' : '1ER TRIMESTRE');
  var url = generarPDFDesdeMaqueta(d, tipo);
  return {
    success: true,
    url: url,
    nombre: d.nombre,
    cod: d.cod,
    curso: d.curso,
    tri: triNorm,
    trimestre: d.trimestre,
    tipo: tipo || 'interno'
  };
}

function generarPDFDesdeMaqueta(datos, tipo) {
  var userInfo = obtenerInfoUsuario();
  if (!userInfo.autenticado) throw new Error('Usuario no autenticado');
  if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, datos.curso)) {
    throw new Error('Solo puedes generar PDFs de tus cursos asignados');
  }
  try {
    tipo = tipo || 'interno';
    var templateName = (tipo === 'padres') ? 'MaquetaPadres' : 'Maqueta';
    var fechaEmision = new Date();
    var anioGestion = datos.gestion || String(fechaEmision.getFullYear());
    var triNorm = String(datos.tri || '1').replace(/[^123]/g, '') || '1';
    var trimestreTexto = triNorm === '2' ? '2DO TRIMESTRE' : (triNorm === '3' ? '3ER TRIMESTRE' : '1ER TRIMESTRE');
    datos.tri = triNorm;
    datos.trimestre = trimestreTexto;

    var codDoc = generarCodigoDocumento(datos, anioGestion);

    var datosCompletos = {
      codDependencia: datos.codDependencia || 'CB-SCZ-001',
      nitInstitucion: datos.nitInstitucion || '1028374029',
      direccionInstitucion: datos.direccionInstitucion || 'Av. San Martín #450, Santa Cruz de la Sierra, Bolivia',
      telefonoInstitucion: datos.telefonoInstitucion || '(+591) 3-3428800',
      emailInstitucion: datos.emailInstitucion || 'personal.70@tu-colegio.edu.bo',
      docCodigo: codDoc,
      docVersion: datos.docVersion || '2.0',
      docFechaEmision: formatearFecha(fechaEmision),
      docFechaVigencia: '31/12/' + (parseInt(anioGestion, 10) + 1),
      docFolio: generarFolio(datos, anioGestion),
      gestion: anioGestion,
      tri: triNorm,
      trimestre: trimestreTexto,
      codSIS: datos.codSIS || datos.cod || 'N/A',
      fechaNacimiento: datos.fechaNacimiento || 'N/A',
      nombreTutor: datos.nombreTutor || 'No registrado',
      ciTutor: datos.ciTutor || '_______________',
      registroDirectora: datos.registroDirectora || 'N/A',
      registroMaestra: datos.registroMaestra || 'N/A'
    };
    for (var key in datos) { if (datos.hasOwnProperty(key)) datosCompletos[key] = datos[key]; }
    datosCompletos.tri = triNorm;
    datosCompletos.trimestre = trimestreTexto;

    var template = HtmlService.createTemplateFromFile(templateName);
    template.datos = datosCompletos;
    template.tipo = tipo;
    template.tri = triNorm;
    template.trimestre = trimestreTexto;

    var htmlContent = template.evaluate().getContent();
    var sufijo = (tipo === 'padres') ? '_PARA_PADRES' : '_INTERNO';
    var nombreArchivo = 'Informe_' + codDoc + '_T' + triNorm + '_' + limpiarNombre(datos.nombre) + sufijo + '.pdf';
    var blob = Utilities.newBlob(htmlContent, 'text/html').getAs('application/pdf').setName(nombreArchivo);
    var file = obtenerCarpetaInformes().createFile(blob);
    try {
      file.setDescription('Informe Holístico (' + tipo + ') | Est: ' + datos.nombre + ' | Curso: ' + datos.curso + ' | Tri: ' + triNorm + ' | Cód: ' + codDoc);
    } catch (e) {}
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eSh) {
      try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (eSh2) {}
    }
    return file.getUrl();
  } catch (error) {
    Logger.log('Error al generar PDF (' + tipo + '): ' + error.toString());
    throw new Error('No se pudo generar el PDF: ' + error.message);
  }
}

/**
 * Obtiene el código HTML puro del informe individual para impresión directa o previsualización.
 */
function obtenerHTMLInformeIndividual(curso, fila, tri, tipo) {
  var userInfo = obtenerInfoUsuario();
  if (!userInfo.autenticado) throw new Error('Usuario no autenticado');
  if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, curso)) {
    throw new Error('Solo puedes previsualizar informes de tus cursos asignados');
  }
  var triNorm = String(tri || '1').replace(/[^123]/g, '') || '1';
  var d = getDatosHolisticos(curso, fila, triNorm);
  if (!d) throw new Error('No se encontraron datos del estudiante para el trimestre ' + triNorm);
  tipo = tipo || 'interno';
  var templateName = (tipo === 'padres') ? 'MaquetaPadres' : 'Maqueta';
  var fechaEmision = new Date();
  var anioGestion = d.gestion || String(fechaEmision.getFullYear());
  var codDoc = generarCodigoDocumento(d, anioGestion);
  d.tri = triNorm;
  d.trimestre = triNorm === '2' ? '2DO TRIMESTRE' : (triNorm === '3' ? '3ER TRIMESTRE' : '1ER TRIMESTRE');
  d.docCodigo = codDoc;
  d.docVersion = '2.0';
  d.docFechaEmision = formatearFecha(fechaEmision);
  d.docFolio = generarFolio(d, anioGestion);
  d.gestion = anioGestion;

  var template = HtmlService.createTemplateFromFile(templateName);
  template.datos = d;
  template.tipo = tipo;
  template.tri = triNorm;
  template.trimestre = d.trimestre;
  return template.evaluate().getContent();
}

function generarPDFCursoCompleto(curso, tipo, tri) {
  var triNorm = String(tri || '1').replace(/[^123]/g, '') || '1';
  tri = triNorm;
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo) && userInfo.rol !== 'DOCENTE') {
    return { success: false, message: 'Solo administradores, dirección y docentes pueden generar PDFs masivos', cantidad: 0 };
  }
  if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, curso)) {
    return { success: false, message: 'Solo puedes generar PDFs de tus cursos asignados', cantidad: 0 };
  }
  try {
    tipo = tipo || 'interno';
    var templateName = (tipo === 'padres') ? 'MaquetaCursoPadres' : 'MaquetaCurso';
    var estudiantes = getEstudiantesPorCurso(curso, tri);
    if (!estudiantes || estudiantes.length === 0) return { success: false, message: 'No hay estudiantes en este curso para el trimestre ' + tri, cantidad: 0 };

    var trimestreTexto = tri === '2' ? '2DO TRIMESTRE' : (tri === '3' ? '3ER TRIMESTRE' : '1ER TRIMESTRE');
    var estudiantesConDatos = [];
    var gestion = obtenerGestionInicial_(), maestraCurso = '', directoraCurso = '';
    for (var i = 0; i < estudiantes.length; i++) {
      var datos = getDatosHolisticos(curso, estudiantes[i].fila, tri);
      if (datos) {
        datos.trimestre = trimestreTexto;
        datos.tri = tri;
        datos.fecha = new Date().toLocaleDateString('es-ES');
        if (datos.gestion) gestion = datos.gestion;
        if (i === 0) { maestraCurso = datos.maestra || 'No asignada'; directoraCurso = datos.directora || 'No asignada'; }
        estudiantesConDatos.push(datos);
      }
      if (i % 5 === 0) Utilities.sleep(300); // Pausa para no exceder cuotas de Drive
    }
    if (estudiantesConDatos.length === 0) return { success: false, message: 'No se pudieron cargar los datos de los estudiantes para el trimestre ' + tri, cantidad: 0 };

    var template = HtmlService.createTemplateFromFile(templateName);
    template.estudiantes = estudiantesConDatos;
    template.gestion = gestion;
    template.trimestre = trimestreTexto;
    template.tri = tri;
    template.curso = curso;
    template.maestra = maestraCurso;
    template.directora = directoraCurso;

    var htmlContent = template.evaluate().getContent();
    var sufijo = (tipo === 'padres') ? '_PARA_PADRES' : '_INTERNO';
    var nombreArchivo = 'Informes_' + String(curso).replace(/[^a-zA-Z0-9]+/g, '_') + '_T' + tri + '_' + new Date().toISOString().split('T')[0] + sufijo + '.pdf';
    var blob = Utilities.newBlob(htmlContent, 'text/html').getAs('application/pdf').setName(nombreArchivo);
    var file = obtenerCarpetaInformes().createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eSh) {
      try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (eSh2) {}
    }
    return { success: true, cantidad: estudiantesConDatos.length, url: file.getUrl(), curso: curso, tri: tri, tipo: tipo };
  } catch (e) {
    Logger.log('Error en generarPDFCursoCompleto: ' + e.toString());
    return { success: false, message: e.toString(), cantidad: 0 };
  }
}

// ============================================================================
// 7. REGISTRO CENTRALIZADOR + ANALÍTICA IELS
// ============================================================================
function generarRegistroCentralizador(curso, tri) {
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo) && userInfo.rol !== 'DOCENTE') {
    return { success: false, message: 'Solo administradores, dirección y docentes pueden generar el registro centralizador' };
  }
  if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, curso)) {
    return { success: false, message: 'Solo puedes generar el centralizador de tus cursos asignados' };
  }
  try {
    tri = String(tri || '1');
    var estudiantes = getEstudiantesPorCurso(curso, tri);
    if (!estudiantes || estudiantes.length === 0) return { success: false, message: 'No hay estudiantes en este curso/trimestre' };

    var filas = [];
    var maestraCurso = '', directoraCurso = '';
    for (var i = 0; i < estudiantes.length; i++) {
      var est = estudiantes[i];
      var datos = getDatosHolisticos(curso, est.fila, tri);
      if (!datos || !datos.competencies) continue;
      if (i === 0) { maestraCurso = datos.maestra || 'No asignada'; directoraCurso = datos.directora || 'No asignada'; }

      var acum = { CP: [], CS: [], VTT: [], CTP: [] };
      for (var c = 0; c < datos.competencies.length; c++) {
        var comp = datos.competencies[c];
        var nota = String(comp.nota || '').trim().toUpperCase();
        if (!nota) continue;
        var campoNorm = String(comp.campo || '').toUpperCase();
        var key = null;
        if (campoNorm.indexOf('COSMOS') !== -1 || campoNorm.indexOf('PENSAMIENTO') !== -1) key = 'CP';
        else if (campoNorm.indexOf('COMUNIDAD') !== -1 || campoNorm.indexOf('SOCIEDAD') !== -1) key = 'CS';
        else if (campoNorm.indexOf('TIERRA') !== -1 || campoNorm.indexOf('VIDA') !== -1) key = 'VTT';
        else if (campoNorm.indexOf('CIENCIA') !== -1 || campoNorm.indexOf('TECNOLOG') !== -1 || campoNorm.indexOf('PRODUCCI') !== -1) key = 'CTP';
        if (key) acum[key].push(nota);
      }
      filas.push({
        nro: 0, cod: est.cod, nombre: est.nombre,
        cp: calcularModa(acum.CP), cs: calcularModa(acum.CS),
        vtt: calcularModa(acum.VTT), ctp: calcularModa(acum.CTP),
        asistenciaPct: datos.asistenciaPct || '0%',
        asistenciaFaltas: datos.asistenciaFaltas || 0,
        conductaNum: datos.conductaNum || '-'
      });
    }
    filas.sort(function(a, b) { return String(a.nombre).localeCompare(String(b.nombre)); });
    for (var n = 0; n < filas.length; n++) filas[n].nro = n + 1;

    var template = HtmlService.createTemplateFromFile('RegistroCentralizador');
    template.curso = curso; template.tri = tri; template.gestion = obtenerGestionInicial_();
    template.filas = filas; template.maestra = maestraCurso; template.directora = directoraCurso;
    template.fechaEmision = formatearFecha(new Date());

    var htmlContent = template.evaluate().getContent();
    var nombreArchivo = 'Registro_Centralizador_' + String(curso).replace(/[^a-zA-Z0-9]+/g, '_') + '_T' + tri + '.pdf';
    var blob = Utilities.newBlob(htmlContent, 'text/html').getAs('application/pdf').setName(nombreArchivo);
    var file = obtenerCarpetaInformes().createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eSh) {
      try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (eSh2) {}
    }
    return { success: true, url: file.getUrl() };
  } catch (e) {
    Logger.log('Error en generarRegistroCentralizador: ' + e.toString());
    return { success: false, message: e.toString() };
  }
}

function obtenerDatosRegistroManual(cursoNombre, tri) {
  var userInfo = obtenerInfoUsuario();
  if (!userInfo.autenticado) throw new Error('Usuario no autenticado');
  if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, cursoNombre)) {
    throw new Error('Solo puedes acceder a tus cursos asignados');
  }
  var sheet = obtenerHojaTri(cursoNombre, tri);
  if (!sheet) throw new Error('Hoja no encontrada para el curso y trimestre especificado');
  var lastCol = sheet.getLastColumn();
  var lastRow = sheet.getLastRow();
  if (lastRow < 3) throw new Error('No hay estudiantes registrados en este curso');

  var row1 = sheet.getRange(1, 1, 1, lastCol).getValues()[0];
  var row2 = sheet.getRange(2, 1, 1, lastCol).getValues()[0];
  var personal = obtenerPersonalAsignado(cursoNombre);
  var critIdx = detectarIndiceCriterio(sheet);

  var indicadores = [];
  var contadoresCampo = {};
  var currentCampo = '';
  for (var c = 3; c < critIdx; c++) {
    if (row1[c]) currentCampo = row1[c].toString().trim();
    var rawText = row2[c] ? row2[c].toString().trim() : '';
    if (!rawText) continue;
    var dim = 'General';
    var cleanText = rawText;
    var matchDim = rawText.match(/^(Ser|Hacer|Saber|Decidir)\b/i);
    if (matchDim) { dim = matchDim[1].toUpperCase(); cleanText = rawText.replace(matchDim[0], '').replace(/^[\s:.-]+/, ''); }
    var abr = abreviarCampo(currentCampo);
    contadoresCampo[abr] = (contadoresCampo[abr] || 0) + 1;
    indicadores.push({
      campo: currentCampo || 'General',
      dimension: dim,
      codigo: abr + contadoresCampo[abr],
      colorCampo: obtenerColorCampo(currentCampo),
      textoCompleto: cleanText,
      colIndex: c
    });
  }

  // Agrupar campos para encabezados colspan
  var gruposCampos = [];
  var campoActualNombre = '', conteo = 0, colorActual = '';
  indicadores.forEach(function(ind) {
    if (ind.campo !== campoActualNombre) {
      if (campoActualNombre !== '') gruposCampos.push({ nombre: campoActualNombre, cantidad: conteo, color: colorActual });
      campoActualNombre = ind.campo; colorActual = ind.colorCampo; conteo = 1;
    } else { conteo++; }
  });
  if (campoActualNombre !== '') gruposCampos.push({ nombre: campoActualNombre, cantidad: conteo, color: colorActual });

  var dataEstudiantes = sheet.getRange(3, 1, lastRow - 2, 2).getValues();
  var estudiantes = [];
  for (var i = 0; i < dataEstudiantes.length; i++) {
    var cod = String(dataEstudiantes[i][0] || '').trim();
    var nom = String(dataEstudiantes[i][1] || '').trim();
    if (nom !== '') estudiantes.push({ cod: cod, nombre: nom });
  }

  return {
    curso: cursoNombre,
    tri: String(tri || '1'),
    gestion: obtenerGestionInicial_(),
    maestra: personal.maestra,
    directora: personal.directora,
    fechaEmision: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy'),
    indicadores: indicadores,
    gruposCampos: gruposCampos,
    estudiantes: estudiantes
  };
}

function generarPDFRegistroManual(cursoNombre, tri) {
  try {
    var datos = obtenerDatosRegistroManual(cursoNombre, tri);
    var template = HtmlService.createTemplateFromFile('RegistroManual');
    template.curso = datos.curso; template.tri = datos.tri; template.gestion = datos.gestion;
    template.maestra = datos.maestra; template.directora = datos.directora;
    template.fechaEmision = datos.fechaEmision;
    template.indicadores = datos.indicadores;
    template.gruposCampos = datos.gruposCampos;
    template.estudiantes = datos.estudiantes;
    var htmlContent = template.evaluate().getContent();
    var blob = Utilities.newBlob(htmlContent, 'text/html').getAs('application/pdf');
    blob.setName('Planilla_Manual_' + String(cursoNombre).replace(/[^a-zA-Z0-9]+/g, '_') + '_T' + datos.tri + '_' + obtenerGestionInicial_() + '.pdf');
    var file = obtenerCarpetaInformes().createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eSh) {
      try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (eSh2) {}
    }
    return { success: true, url: file.getUrl() };
  } catch (error) {
    Logger.log('Error en generarPDFRegistroManual: ' + error.toString());
    return { success: false, message: error.message };
  }
}

function calcularModa(notas) {
  if (!notas || notas.length === 0) return '-';
  var notasValidas = notas.filter(function(n) {
    return n && n.toString().trim() !== '' && ['DP', 'DO', 'DA', 'ED'].indexOf(n.toString().trim().toUpperCase()) !== -1;
  });
  if (notasValidas.length === 0) return '-';
  var counts = { DP: 0, DO: 0, DA: 0, ED: 0 };
  var weights = { ED: 1, DA: 2, DO: 3, DP: 4 };
  var sumWeight = 0;
  for (var i = 0; i < notasValidas.length; i++) {
    var nota = notasValidas[i].toString().trim().toUpperCase();
    counts[nota] = (counts[nota] || 0) + 1;
    sumWeight += weights[nota];
  }
  var maxCount = 0, topCandidatos = [];
  var orden = ['DP', 'DO', 'DA', 'ED'];
  for (var k = 0; k < orden.length; k++) {
    var c = counts[orden[k]];
    if (c > maxCount) { maxCount = c; topCandidatos = [orden[k]]; }
    else if (c === maxCount && maxCount > 0) { topCandidatos.push(orden[k]); }
  }
  if (topCandidatos.length === 1) return topCandidatos[0];
  // Desempate mediante Índice de Logro Ponderado (IL)
  var il = (sumWeight / (notasValidas.length * 4)) * 100;
  if (il >= 85) return 'DP';
  if (il >= 70) return 'DO';
  if (il >= 55) return 'DA';
  return 'ED';
}

/**
 * Clasifica si un indicador corresponde a una Habilidad Palanca (Keystone Skill)
 * según el marco IELS (OCDE) y modelos de cascada evolutiva.
 */
function identificarHabilidadPalanca(texto, campo) {
  var t = String(texto || '').toLowerCase();
  // 1. Autorregulación y Función Ejecutiva (IELS OCDE)
  if (t.indexOf('autorregula') !== -1 || t.indexOf('impulsos') !== -1 || t.indexOf('espera') !== -1 ||
      t.indexOf('turnos') !== -1 || t.indexOf('frustraci') !== -1 || t.indexOf('perseverancia') !== -1 ||
      t.indexOf('planifica') !== -1 || t.indexOf('gestiona su tiempo') !== -1 || t.indexOf('persiste') !== -1 ||
      t.indexOf('resiliencia') !== -1 || t.indexOf('errores') !== -1 || t.indexOf('concentraci') !== -1 ||
      t.indexOf('decisiones justificando') !== -1 || t.indexOf('reflexiona sobre su proceso') !== -1) {
    return { esPalanca: true, categoria: 'AUTORREGULACION', etiqueta: 'Autorregulación y Función Ejecutiva', icono: '🧠',
      justificacion: 'Control inhibitorio, persistencia y tolerancia al error; soporte atencional para todos los campos.' };
  }
  // 2. Alfabetización y Conciencia Fonológica
  if (t.indexOf('fonol') !== -1 || t.indexOf('sonidos iniciales') !== -1 || t.indexOf('conteo de s') !== -1 ||
      t.indexOf('nombre completo') !== -1 || t.indexOf('nombre de su mam') !== -1 || t.indexOf('escritura comunica') !== -1 ||
      t.indexOf('grafia de las letras') !== -1 || t.indexOf('grafemas de las vocales') !== -1 ||
      t.indexOf('auditiva y visualmente las vocales') !== -1 || t.indexOf('trazo de las vocales') !== -1 ||
      t.indexOf('rimas') !== -1 || t.indexOf('adivinanzas') !== -1 || t.indexOf('antónimos') !== -1 ||
      t.indexOf('trabalenguas') !== -1 || t.indexOf('expresan sus ideas') !== -1 || t.indexOf('sonidos finales') !== -1 ||
      t.indexOf('palabras complejas') !== -1) {
    return { esPalanca: true, categoria: 'FONOLOGIA_LENGUAJE', etiqueta: 'Alfabetización y Conciencia Fonológica', icono: '📖',
      justificacion: 'Aislamiento fonético y principio alfabético; base para la decodificación y expresión oral.' };
  }
  // 3. Matemática Emergente y Razonamiento Lógico
  if (t.indexOf('relaciona n') !== -1 || t.indexOf('meros del 1 al 5') !== -1 || t.indexOf('cantidad secuencial') !== -1 ||
      t.indexOf('cuenta elementos hasta el tres') !== -1 || t.indexOf('contamos hasta el 50') !== -1 ||
      t.indexOf('sumas y restas') !== -1 || t.indexOf('serie y secuencias') !== -1 || t.indexOf('series l') !== -1 ||
      t.indexOf('cuantificadores') !== -1 || t.indexOf('números 8') !== -1 || t.indexOf('número 0') !== -1 ||
      t.indexOf('ordinales') !== -1 || t.indexOf('seriaciones') !== -1 || t.indexOf('rompecabezas') !== -1 ||
      t.indexOf('figuras geom') !== -1 || t.indexOf('reloj') !== -1 || t.indexOf('series num') !== -1 ||
      t.indexOf('más y menos') !== -1 || t.indexOf('mas y menos') !== -1 || t.indexOf('derecha/izquierda') !== -1 ||
      t.indexOf('cerca/lejos') !== -1 || t.indexOf('razonamiento') !== -1 || t.indexOf('problemas lógicos') !== -1 ||
      t.indexOf('óvalo') !== -1 || t.indexOf('ovalo') !== -1 || t.indexOf('rombo') !== -1 ||
      t.indexOf('ancho/estrecho') !== -1 || t.indexOf('número y cantidad') !== -1) {
    return { esPalanca: true, categoria: 'MATEMATICA_LOGICA', etiqueta: 'Matemática Emergente y Razonamiento Lógico', icono: '🔢',
      justificacion: 'Correspondencia biunívoca, seriación y cardinalidad; estructura el razonamiento causal.' };
  }
  // 4. Desarrollo Socioemocional y Prosocial
  if (t.indexOf('resuelve conflictos') !== -1 || t.indexOf('estrategias restaurativas') !== -1 ||
      t.indexOf('buen trato y la inclusi') !== -1 || t.indexOf('espacio personal y materiales de pares') !== -1 ||
      t.indexOf('normas de convivencia') !== -1 || t.indexOf('acuerdos') !== -1 || t.indexOf('colabora') !== -1 ||
      t.indexOf('empatía') !== -1 || t.indexOf('empatia') !== -1 || t.indexOf('comentarios hirientes') !== -1 ||
      t.indexOf('lenguaje positivo') !== -1 || t.indexOf('compromisos') !== -1 || t.indexOf('cuidado del agua') !== -1 ||
      t.indexOf('seres vivos') !== -1 || t.indexOf('acciones que promueven la armonía') !== -1) {
    return { esPalanca: true, categoria: 'PROSOCIAL_EMOCIONAL', etiqueta: 'Desarrollo Socioemocional y Prosocial', icono: '🤝',
      justificacion: 'Resolución pacífica de conflictos y empatía; disminuye el estrés y promueve la colaboración.' };
  }
  // 5. Control Visomotor y Pinza Trípode
  if (t.indexOf('pinza tr') !== -1 || t.indexOf('pinza motora') !== -1 ||
      t.indexOf('controlando la direccionalidad') !== -1 || t.indexOf('trazos preescritores') !== -1 ||
      t.indexOf('trazos complejos') !== -1 || t.indexOf('punzon') !== -1 || t.indexOf('punzón') !== -1 ||
      t.indexOf('tijeras') !== -1 || t.indexOf('tijera') !== -1 || t.indexOf('recorta') !== -1 ||
      t.indexOf('bucles') !== -1 || t.indexOf('bucle') !== -1 || t.indexOf('espiral') !== -1 ||
      t.indexOf('esquema corporal') !== -1 || t.indexOf('trozado y rasgado') !== -1 || t.indexOf('precisión digital') !== -1) {
    return { esPalanca: true, categoria: 'CONTROL_VISOMOTOR', etiqueta: 'Control Visomotor y Pinza Trípode', icono: '✍️',
      justificacion: 'Disociación digital y prensión trípode; previene la fatiga neuromuscular y el rechazo gráfico.' };
  }
  return { esPalanca: false, categoria: 'REGULAR', etiqueta: 'General', icono: '📌', justificacion: '' };
}

/**
 * Analítica de aprendizaje longitudinal (3 trimestres) con Habilidades Palanca IELS,
 * Maestría Decreciente (Mastery Learning), ZPD y correlación asistencia-logro.
 */
function calcularAnaliticaAprendizaje(t1, t2, t3, filtroIndices) {
  var tieneFiltro = filtroIndices && Array.isArray(filtroIndices) && filtroIndices.length > 0;

  var calcIL = function(dp, doCount, da, ed, total) {
    return total > 0 ? Math.round(((4 * dp + 3 * doCount + 2 * da + 1 * ed) / (4 * total)) * 100) : 0;
  };
  var calcTCF = function(dp, doCount, total) {
    return total > 0 ? Math.round(((dp + doCount) / total) * 100) : 0;
  };

  var procesarTri = function(tObj) {
    if (!tObj || !tObj.competencies) {
      return {
        total: 0, dp: 0, do: 0, da: 0, ed: 0, pctDP: 0, pctDO: 0, pctDA: 0, pctED: 0,
        tcf: 0, tvl: 0, il: 0, modaCP: '-', modaCS: '-', modaVTT: '-', modaCTP: '-',
        ilCP: 0, ilCS: 0, ilVTT: 0, ilCTP: 0,
        tcfCP: 0, tcfCS: 0, tcfVTT: 0, tcfCTP: 0,
        ilSER: 0, ilSABER: 0, ilHACER: 0, ilDECIDIR: 0,
        tcfSER: 0, tcfSABER: 0, tcfHACER: 0, tcfDECIDIR: 0,
        dimensiones: {
          SER: { total: 0, dp: 0, do: 0, da: 0, ed: 0, il: 0, tcf: 0, pctDP: 0 },
          SABER: { total: 0, dp: 0, do: 0, da: 0, ed: 0, il: 0, tcf: 0, pctDP: 0 },
          HACER: { total: 0, dp: 0, do: 0, da: 0, ed: 0, il: 0, tcf: 0, pctDP: 0 },
          DECIDIR: { total: 0, dp: 0, do: 0, da: 0, ed: 0, il: 0, tcf: 0, pctDP: 0 }
        },
        campos: {
          CP: { total: 0, dp: 0, do: 0, da: 0, ed: 0, il: 0, tcf: 0, moda: '-' },
          CS: { total: 0, dp: 0, do: 0, da: 0, ed: 0, il: 0, tcf: 0, moda: '-' },
          VTT: { total: 0, dp: 0, do: 0, da: 0, ed: 0, il: 0, tcf: 0, moda: '-' },
          CTP: { total: 0, dp: 0, do: 0, da: 0, ed: 0, il: 0, tcf: 0, moda: '-' }
        },
        iade: 0, iac: 0,
        asistenciaPct: tObj ? (tObj.asistenciaPct || '0%') : '0%',
        asistenciaPctConLicencia: tObj ? (tObj.asistenciaPctConLicencia || tObj.asistenciaPct || '0%') : '0%',
        asistenciaPctSinLicencia: tObj ? (tObj.asistenciaPctSinLicencia || tObj.asistenciaPct || '0%') : '0%',
        conductaNum: tObj ? (tObj.conductaNum || '-') : '-',
        condicion: tObj ? (tObj.condicion || '') : '',
        palancas: [], totalPal: 0, dpPal: 0, doPal: 0, daPal: 0, edPal: 0,
        tcfPal: 0, edPctPal: 0, imcPal: 0,
        dominiosPal: { AUTORREGULACION: [], FONOLOGIA_LENGUAJE: [], MATEMATICA_LOGICA: [], PROSOCIAL_EMOCIONAL: [], CONTROL_VISOMOTOR: [] }
      };
    }
    var total = 0, dp = 0, doCount = 0, da = 0, ed = 0;
    var acum = { CP: [], CS: [], VTT: [], CTP: [] };
    var acumDim = {
      SER: { dp: 0, do: 0, da: 0, ed: 0, total: 0 },
      SABER: { dp: 0, do: 0, da: 0, ed: 0, total: 0 },
      HACER: { dp: 0, do: 0, da: 0, ed: 0, total: 0 },
      DECIDIR: { dp: 0, do: 0, da: 0, ed: 0, total: 0 }
    };
    var acumCampo = {
      CP: { dp: 0, do: 0, da: 0, ed: 0, total: 0 },
      CS: { dp: 0, do: 0, da: 0, ed: 0, total: 0 },
      VTT: { dp: 0, do: 0, da: 0, ed: 0, total: 0 },
      CTP: { dp: 0, do: 0, da: 0, ed: 0, total: 0 }
    };
    var palancas = [];
    var dpPal = 0, doPal = 0, daPal = 0, edPal = 0;
    var dominiosPal = { AUTORREGULACION: [], FONOLOGIA_LENGUAJE: [], MATEMATICA_LOGICA: [], PROSOCIAL_EMOCIONAL: [], CONTROL_VISOMOTOR: [] };

    tObj.competencies.forEach(function(c, cIdx) {
      var idxActual = (typeof c.originalIndex !== 'undefined') ? c.originalIndex : (typeof c.colIdx !== 'undefined' ? c.colIdx : cIdx);
      if (tieneFiltro && filtroIndices.indexOf(idxActual) === -1) return;
      var n = String(c.nota || '').trim().toUpperCase();
      if (['DP', 'DO', 'DA', 'ED'].indexOf(n) === -1) return;
      total++;
      if (n === 'DP') dp++; else if (n === 'DO') doCount++; else if (n === 'DA') da++; else if (n === 'ED') ed++;

      var campoNorm = String(c.campo || '').toUpperCase();
      var keyCampo = 'CP';
      if (campoNorm.indexOf('COSMOS') !== -1 || campoNorm.indexOf('PENSAMIENTO') !== -1) { keyCampo = 'CP'; acum.CP.push(n); }
      else if (campoNorm.indexOf('COMUNIDAD') !== -1 || campoNorm.indexOf('SOCIEDAD') !== -1) { keyCampo = 'CS'; acum.CS.push(n); }
      else if (campoNorm.indexOf('TIERRA') !== -1 || campoNorm.indexOf('VIDA') !== -1) { keyCampo = 'VTT'; acum.VTT.push(n); }
      else if (campoNorm.indexOf('CIENCIA') !== -1 || campoNorm.indexOf('TECNOLOG') !== -1 || campoNorm.indexOf('PRODUCCI') !== -1) { keyCampo = 'CTP'; acum.CTP.push(n); }

      if (acumCampo[keyCampo]) {
        acumCampo[keyCampo].total++;
        if (n === 'DP') acumCampo[keyCampo].dp++;
        else if (n === 'DO') acumCampo[keyCampo].do++;
        else if (n === 'DA') acumCampo[keyCampo].da++;
        else if (n === 'ED') acumCampo[keyCampo].ed++;
      }

      var dimNorm = String(c.dimension || '').toUpperCase().trim();
      var keyDim = 'SABER';
      if (dimNorm.indexOf('SER') !== -1) keyDim = 'SER';
      else if (dimNorm.indexOf('DECIDIR') !== -1) keyDim = 'DECIDIR';
      else if (dimNorm.indexOf('HACER') !== -1) keyDim = 'HACER';
      else if (dimNorm.indexOf('SABER') !== -1) keyDim = 'SABER';
      else {
        if (keyCampo === 'CP') keyDim = 'SER';
        else if (keyCampo === 'CS') keyDim = 'SABER';
        else if (keyCampo === 'CTP') keyDim = 'HACER';
        else if (keyCampo === 'VTT') keyDim = 'DECIDIR';
      }

      if (acumDim[keyDim]) {
        acumDim[keyDim].total++;
        if (n === 'DP') acumDim[keyDim].dp++;
        else if (n === 'DO') acumDim[keyDim].do++;
        else if (n === 'DA') acumDim[keyDim].da++;
        else if (n === 'ED') acumDim[keyDim].ed++;
      }

      var palInfo = identificarHabilidadPalanca(c.texto, c.campo);
      if (palInfo.esPalanca) {
        if (n === 'DP') dpPal++; else if (n === 'DO') doPal++; else if (n === 'DA') daPal++; else if (n === 'ED') edPal++;
        if (dominiosPal[palInfo.categoria]) dominiosPal[palInfo.categoria].push(n);
        palancas.push({ campo: c.campo, dimension: c.dimension, texto: c.texto, nota: n, categoria: palInfo.categoria, etiqueta: palInfo.etiqueta, icono: palInfo.icono, justificacion: palInfo.justificacion });
      }
    });

    var tcf = calcTCF(dp, doCount, total);
    var tvl = total > 0 ? Math.round((ed / total) * 100) : 0;
    var il = calcIL(dp, doCount, da, ed, total);
    var totalPal = dpPal + doPal + daPal + edPal;

    var dimRes = {
      SER: {
        total: acumDim.SER.total, dp: acumDim.SER.dp, do: acumDim.SER.do, da: acumDim.SER.da, ed: acumDim.SER.ed,
        il: calcIL(acumDim.SER.dp, acumDim.SER.do, acumDim.SER.da, acumDim.SER.ed, acumDim.SER.total),
        tcf: calcTCF(acumDim.SER.dp, acumDim.SER.do, acumDim.SER.total),
        pctDP: acumDim.SER.total > 0 ? Math.round((acumDim.SER.dp / acumDim.SER.total) * 100) : 0
      },
      SABER: {
        total: acumDim.SABER.total, dp: acumDim.SABER.dp, do: acumDim.SABER.do, da: acumDim.SABER.da, ed: acumDim.SABER.ed,
        il: calcIL(acumDim.SABER.dp, acumDim.SABER.do, acumDim.SABER.da, acumDim.SABER.ed, acumDim.SABER.total),
        tcf: calcTCF(acumDim.SABER.dp, acumDim.SABER.do, acumDim.SABER.total),
        pctDP: acumDim.SABER.total > 0 ? Math.round((acumDim.SABER.dp / acumDim.SABER.total) * 100) : 0
      },
      HACER: {
        total: acumDim.HACER.total, dp: acumDim.HACER.dp, do: acumDim.HACER.do, da: acumDim.HACER.da, ed: acumDim.HACER.ed,
        il: calcIL(acumDim.HACER.dp, acumDim.HACER.do, acumDim.HACER.da, acumDim.HACER.ed, acumDim.HACER.total),
        tcf: calcTCF(acumDim.HACER.dp, acumDim.HACER.do, acumDim.HACER.total),
        pctDP: acumDim.HACER.total > 0 ? Math.round((acumDim.HACER.dp / acumDim.HACER.total) * 100) : 0
      },
      DECIDIR: {
        total: acumDim.DECIDIR.total, dp: acumDim.DECIDIR.dp, do: acumDim.DECIDIR.do, da: acumDim.DECIDIR.da, ed: acumDim.DECIDIR.ed,
        il: calcIL(acumDim.DECIDIR.dp, acumDim.DECIDIR.do, acumDim.DECIDIR.da, acumDim.DECIDIR.ed, acumDim.DECIDIR.total),
        tcf: calcTCF(acumDim.DECIDIR.dp, acumDim.DECIDIR.do, acumDim.DECIDIR.total),
        pctDP: acumDim.DECIDIR.total > 0 ? Math.round((acumDim.DECIDIR.dp / acumDim.DECIDIR.total) * 100) : 0
      }
    };

    var camposRes = {
      CP: {
        total: acumCampo.CP.total, dp: acumCampo.CP.dp, do: acumCampo.CP.do, da: acumCampo.CP.da, ed: acumCampo.CP.ed,
        il: calcIL(acumCampo.CP.dp, acumCampo.CP.do, acumCampo.CP.da, acumCampo.CP.ed, acumCampo.CP.total),
        tcf: calcTCF(acumCampo.CP.dp, acumCampo.CP.do, acumCampo.CP.total),
        moda: calcularModa(acum.CP)
      },
      CS: {
        total: acumCampo.CS.total, dp: acumCampo.CS.dp, do: acumCampo.CS.do, da: acumCampo.CS.da, ed: acumCampo.CS.ed,
        il: calcIL(acumCampo.CS.dp, acumCampo.CS.do, acumCampo.CS.da, acumCampo.CS.ed, acumCampo.CS.total),
        tcf: calcTCF(acumCampo.CS.dp, acumCampo.CS.do, acumCampo.CS.total),
        moda: calcularModa(acum.CS)
      },
      VTT: {
        total: acumCampo.VTT.total, dp: acumCampo.VTT.dp, do: acumCampo.VTT.do, da: acumCampo.VTT.da, ed: acumCampo.VTT.ed,
        il: calcIL(acumCampo.VTT.dp, acumCampo.VTT.do, acumCampo.VTT.da, acumCampo.VTT.ed, acumCampo.VTT.total),
        tcf: calcTCF(acumCampo.VTT.dp, acumCampo.VTT.do, acumCampo.VTT.total),
        moda: calcularModa(acum.VTT)
      },
      CTP: {
        total: acumCampo.CTP.total, dp: acumCampo.CTP.dp, do: acumCampo.CTP.do, da: acumCampo.CTP.da, ed: acumCampo.CTP.ed,
        il: calcIL(acumCampo.CTP.dp, acumCampo.CTP.do, acumCampo.CTP.da, acumCampo.CTP.ed, acumCampo.CTP.total),
        tcf: calcTCF(acumCampo.CTP.dp, acumCampo.CTP.do, acumCampo.CTP.total),
        moda: calcularModa(acum.CTP)
      }
    };

    var valsDims = [dimRes.SER.il, dimRes.SABER.il, dimRes.HACER.il, dimRes.DECIDIR.il].filter(function(v) { return v > 0; });
    var iade = 100;
    if (valsDims.length >= 2) {
      var sD = 0; valsDims.forEach(function(v) { sD += v; });
      var mD = sD / valsDims.length;
      var sumVar = 0; valsDims.forEach(function(v) { sumVar += Math.pow(v - mD, 2); });
      var sdD = Math.sqrt(sumVar / valsDims.length);
      iade = Math.round(Math.max(0, 100 - (sdD * 2.2)));
    }

    var asisNum = parseInt(tObj.asistenciaPctSinLicencia || tObj.asistenciaPct || '90', 10) || 90;
    var totDecSer = dimRes.DECIDIR.total + dimRes.SER.total;
    var autPct = totDecSer > 0 ? Math.round(((dimRes.DECIDIR.dp + dimRes.SER.dp) / totDecSer) * 100) : tcf;
    var compPct = tcf;
    var prosocVal = (dominiosPal.PROSOCIAL_EMOCIONAL && dominiosPal.PROSOCIAL_EMOCIONAL.length > 0) ?
      Math.round((dominiosPal.PROSOCIAL_EMOCIONAL.filter(function(x){ return x==='DP'||x==='DO'; }).length / dominiosPal.PROSOCIAL_EMOCIONAL.length) * 100) : compPct;
    var vincPct = Math.round(prosocVal * 0.6 + asisNum * 0.4);
    var iac = Math.round(autPct * 0.35 + compPct * 0.35 + vincPct * 0.30);

    return {
      total: total, dp: dp, do: doCount, da: da, ed: ed,
      pctDP: total > 0 ? Math.round((dp / total) * 100) : 0,
      pctDO: total > 0 ? Math.round((doCount / total) * 100) : 0,
      pctDA: total > 0 ? Math.round((da / total) * 100) : 0,
      pctED: total > 0 ? Math.round((ed / total) * 100) : 0,
      tcf: tcf, tvl: tvl, il: il,
      modaCP: camposRes.CP.moda, modaCS: camposRes.CS.moda, modaVTT: camposRes.VTT.moda, modaCTP: camposRes.CTP.moda,
      ilCP: camposRes.CP.il, ilCS: camposRes.CS.il, ilVTT: camposRes.VTT.il, ilCTP: camposRes.CTP.il,
      tcfCP: camposRes.CP.tcf, tcfCS: camposRes.CS.tcf, tcfVTT: camposRes.VTT.tcf, tcfCTP: camposRes.CTP.tcf,
      ilSER: dimRes.SER.il, ilSABER: dimRes.SABER.il, ilHACER: dimRes.HACER.il, ilDECIDIR: dimRes.DECIDIR.il,
      tcfSER: dimRes.SER.tcf, tcfSABER: dimRes.SABER.tcf, tcfHACER: dimRes.HACER.tcf, tcfDECIDIR: dimRes.DECIDIR.tcf,
      dimensiones: dimRes,
      campos: camposRes,
      iade: iade,
      iac: iac,
      asistenciaPct: tObj.asistenciaPct || '0%',
      asistenciaPctConLicencia: tObj.asistenciaPctConLicencia || tObj.asistenciaPct || '0%',
      asistenciaPctSinLicencia: tObj.asistenciaPctSinLicencia || tObj.asistenciaPct || '0%',
      conductaNum: tObj.conductaNum || '-',
      condicion: tObj.condicion || '',
      palancas: palancas, totalPal: totalPal, dpPal: dpPal, doPal: doPal, daPal: daPal, edPal: edPal,
      tcfPal: totalPal > 0 ? Math.round(((dpPal + doPal) / totalPal) * 100) : 0,
      edPctPal: totalPal > 0 ? Math.round((edPal / totalPal) * 100) : 0,
      imcPal: totalPal > 0 ? Math.round(((4 * dpPal + 3 * doPal + 2 * daPal + 1 * edPal) / (4 * totalPal)) * 100) : 0,
      dominiosPal: dominiosPal
    };
  };

  var p1 = procesarTri(t1), p2 = procesarTri(t2), p3 = procesarTri(t3);
  var delta12 = (p1.total > 0 && p2.total > 0) ? (p2.il - p1.il) : 0;
  var delta23 = (p2.total > 0 && p3.total > 0) ? (p3.il - p2.il) : 0;
  var delta12Pal = (p1.totalPal > 0 && p2.totalPal > 0) ? (p2.imcPal - p1.imcPal) : 0;
  var delta23Pal = (p2.totalPal > 0 && p3.totalPal > 0) ? (p3.imcPal - p2.imcPal) : 0;

  var ilInicial = p1.total > 0 ? p1.il : (p2.total > 0 ? p2.il : (p3.il || 0));
  var ilFinal = (p3.total > 0) ? p3.il : ((p2.total > 0) ? p2.il : (p1.il || 0));
  var deltaTotal = (p3.total > 0 && p1.total > 0) ? (p3.il - p1.il) : ((p2.total > 0 && p1.total > 0) ? (p2.il - p1.il) : 0);

  // Clasificación de tendencia y ritmo formativo
  var tendencia = 'Consolidada';
  if (deltaTotal >= 6 || delta23 >= 5 || delta12 >= 6) {
    tendencia = 'Aceleración Positiva 🚀';
  } else if (deltaTotal >= 1 && deltaTotal <= 5) {
    tendencia = 'Crecimiento Progresivo 📈';
  } else if (deltaTotal <= -5 || delta23 <= -5) {
    tendencia = 'Requiere Acompañamiento ⚠️';
  } else {
    tendencia = 'Evolución Constante ➡️';
  }

  var totalEdPal = p1.edPal + p2.edPal + p3.edPal;
  var ultimoTriConDatos = (p3.totalPal > 0) ? p3 : ((p2.totalPal > 0) ? p2 : p1);
  var estadoPalanca = 'En Consolidación Andamiada 🔄';
  if (ultimoTriConDatos.edPal > 0) estadoPalanca = 'Alerta: Cuello de Botella Crítico ⚠️';
  else if (ultimoTriConDatos.tcfPal >= 80) estadoPalanca = 'Catalizador Activo y Expansivo 🚀';

  var resumenLineas = [];
  var domNombres = {
    AUTORREGULACION: '🧠 Autorregulación y Función Ejecutiva',
    FONOLOGIA_LENGUAJE: '📖 Alfabetización y Conciencia Fonológica',
    MATEMATICA_LOGICA: '🔢 Matemática y Pensamiento Lógico',
    PROSOCIAL_EMOCIONAL: '🤝 Conducta Prosocial y Empatía',
    CONTROL_VISOMOTOR: '✍️ Control Visomotor y Pinza Trípode'
  };
  Object.keys(domNombres).forEach(function(cat) {
    var n1 = (p1.dominiosPal && p1.dominiosPal[cat] && p1.dominiosPal[cat].length) ? p1.dominiosPal[cat].join('/') : '—';
    var n2 = (p2.dominiosPal && p2.dominiosPal[cat] && p2.dominiosPal[cat].length) ? p2.dominiosPal[cat].join('/') : '—';
    var n3 = (p3.dominiosPal && p3.dominiosPal[cat] && p3.dominiosPal[cat].length) ? p3.dominiosPal[cat].join('/') : '—';
    resumenLineas.push(domNombres[cat] + ': 1T[' + n1 + '] → 2T[' + n2 + '] → 3T[' + n3 + ']');
  });

  // Maestría Decreciente (Mastery Learning): mayor peso a evidencias recientes
  var decayingAverage = 0;
  if (p3.total > 0 && p2.total > 0 && p1.total > 0) decayingAverage = Math.round(p1.il * 0.20 + p2.il * 0.35 + p3.il * 0.45);
  else if (p2.total > 0 && p1.total > 0) decayingAverage = Math.round(p1.il * 0.35 + p2.il * 0.65);
  else if (p1.total > 0) decayingAverage = p1.il;

  var promedioTradicional = (p3.total > 0 && p2.total > 0 && p1.total > 0) ? Math.round((p1.il + p2.il + p3.il) / 3) : ((p2.total > 0 && p1.total > 0) ? Math.round((p1.il + p2.il) / 2) : p1.il);
  var diferenciaJusticia = decayingAverage - promedioTradicional;

  // ZPD (Vygotsky)
  var triZPD = (p3.total > 0) ? p3 : ((p2.total > 0) ? p2 : p1);
  var zpdReal = triZPD.total > 0 ? Math.round(((triZPD.dp + triZPD.do) / triZPD.total) * 100) : 0;
  var zpdProxima = triZPD.total > 0 ? Math.round((triZPD.da / triZPD.total) * 100) : 0;
  var zpdFrustracion = triZPD.total > 0 ? Math.round((triZPD.ed / triZPD.total) * 100) : 0;
  var destrezasAutonomas = (triZPD.dp + triZPD.do);
  var destrezasEnGuia = triZPD.da;
  var destrezasEnMaduracion = triZPD.ed;
  var totalDestrezas = triZPD.total;

  // Tasa de Emancipación del Andamiaje (TEA - Vygotsky)
  var calcularEmancipacion = function(tBase, tSig) {
    if (!tBase || !tBase.competencies || !tSig || !tSig.competencies) return { tasa: 0, totalAndamiadas: 0, emancipadas: 0 };
    var andamiadasBase = 0;
    var logradasSig = 0;
    var len = Math.min(tBase.competencies.length, tSig.competencies.length);
    for (var i = 0; i < len; i++) {
      var nBase = String(tBase.competencies[i].nota || '').toUpperCase();
      var nSig = String(tSig.competencies[i].nota || '').toUpperCase();
      if (nBase === 'DA' || nBase === 'ED') {
        andamiadasBase++;
        if (nSig === 'DP' || nSig === 'DO') logradasSig++;
      }
    }
    return {
      tasa: andamiadasBase > 0 ? Math.round((logradasSig / andamiadasBase) * 100) : 0,
      totalAndamiadas: andamiadasBase,
      emancipadas: logradasSig
    };
  };

  var tea12 = calcularEmancipacion(t1, t2);
  var tea23 = calcularEmancipacion(t2, t3);
  var teaGlobal = calcularEmancipacion(t1, (p3.total > 0 ? t3 : t2));

  // Personalización cualitativa basada en los resultados específicos del estudiante
  var nombreCompleto = (t1 && t1.nombre) || (t2 && t2.nombre) || (t3 && t3.nombre) || 'el estudiante';
  var partesNombre = String(nombreCompleto).trim().split(/\s+/);
  var nombreCorto = partesNombre.length > 0 ? partesNombre[0] : 'el estudiante';
  if (partesNombre.length > 1 && partesNombre[0].length <= 3) {
    nombreCorto = partesNombre[0] + ' ' + partesNombre[1];
  }

  // Análisis detallado de los 5 Dominios Palanca Fundacionales (IELS - OCDE)
  var domTotales = {
    AUTORREGULACION: { id: 'AUTORREGULACION', nombre: 'Autorregulación y Concentración', icono: '🧠', dp: 0, do: 0, da: 0, ed: 0, total: 0 },
    FONOLOGIA_LENGUAJE: { id: 'FONOLOGIA_LENGUAJE', nombre: 'Lenguaje y Comunicación', icono: '📖', dp: 0, do: 0, da: 0, ed: 0, total: 0 },
    MATEMATICA_LOGICA: { id: 'MATEMATICA_LOGICA', nombre: 'Pensamiento Lógico y Conteo', icono: '🔢', dp: 0, do: 0, da: 0, ed: 0, total: 0 },
    PROSOCIAL_EMOCIONAL: { id: 'PROSOCIAL_EMOCIONAL', nombre: 'Convivencia y Empatía', icono: '🤝', dp: 0, do: 0, da: 0, ed: 0, total: 0 },
    CONTROL_VISOMOTOR: { id: 'CONTROL_VISOMOTOR', nombre: 'Coordinación Manual y Pinza', icono: '✍️', dp: 0, do: 0, da: 0, ed: 0, total: 0 }
  };

  [p1, p2, p3].forEach(function(p) {
    if (p.palancas && p.palancas.length) {
      p.palancas.forEach(function(pal) {
        if (domTotales[pal.categoria]) {
          domTotales[pal.categoria].total++;
          if (pal.nota === 'DP') domTotales[pal.categoria].dp++;
          else if (pal.nota === 'DO') domTotales[pal.categoria].do++;
          else if (pal.nota === 'DA') domTotales[pal.categoria].da++;
          else if (pal.nota === 'ED') domTotales[pal.categoria].ed++;
        }
      });
    }
  });

  var mejorDominio = null, mejorTasa = -1;
  var dominioApoyo = null, mayorNecesidad = -1;
  Object.keys(domTotales).forEach(function(k) {
    var dt = domTotales[k];
    if (dt.total > 0) {
      var tasaConsol = (dt.dp + dt.do) / dt.total;
      if (tasaConsol > mejorTasa) {
        mejorTasa = tasaConsol;
        mejorDominio = dt;
      }
      var tasaNec = (dt.ed * 2 + dt.da) / dt.total;
      if (tasaNec > mayorNecesidad) {
        mayorNecesidad = tasaNec;
        dominioApoyo = dt;
      }
    }
  });

  var palancaFortaleza = mejorDominio ? (mejorDominio.icono + ' ' + mejorDominio.nombre) : 'Desarrollo Equilibrado en Todas las Áreas 🌱';
  var palancaOportunidad = (dominioApoyo && mayorNecesidad > 0) ? (dominioApoyo.icono + ' ' + dominioApoyo.nombre) : 'Acompañamiento General en Aula 🎨';

  var actividadLudicaRecomendada = '';
  if (dominioApoyo && dominioApoyo.id === 'CONTROL_VISOMOTOR') {
    actividadLudicaRecomendada = 'Juegos de rasgado de papel, amasar masa o plastilina, ensartar fideos en cordones y trasvasar semillas con pinzas para ropa. Fortalece la musculatura de los deditos antes de forzar el agarre del lápiz.';
  } else if (dominioApoyo && dominioApoyo.id === 'AUTORREGULACION') {
    actividadLudicaRecomendada = 'Juegos de estatua musical ("Semáforo rojo y verde"), respiración del osito con un peluche sobre la pancita y rutinas con dibujos visuales. Ayuda a practicar la espera y el control de impulsos con afecto.';
  } else if (dominioApoyo && dominioApoyo.id === 'FONOLOGIA_LENGUAJE') {
    actividadLudicaRecomendada = 'Lectura compartida de cuentos ilustrados haciendo preguntas abiertas ("¿Por qué crees que el conejito está alegre?"), juegos de buscar palabras que rimen y canciones de sonidos de animales.';
  } else if (dominioApoyo && dominioApoyo.id === 'MATEMATICA_LOGICA') {
    actividadLudicaRecomendada = 'Conteo divertido en casa ("¿Cuántas frutas hay en el frutero?"), clasificar juguetes o calcetines por color y tamaño, y armar secuencias de bloques con dos colores alternados.';
  } else if (dominioApoyo && dominioApoyo.id === 'PROSOCIAL_EMOCIONAL') {
    actividadLudicaRecomendada = 'Juego de roles con muñecos o títeres sobre cómo prestar juguetes, rondas de conversación sobre emociones ("¿Cómo te sentiste hoy?") y acuerdos claros con refuerzo positivo.';
  } else {
    actividadLudicaRecomendada = 'Exploración libre en rincones de juego simbólico, lectura diaria de cuentos y actividades sensoriales con agua, arena y bloques de madera.';
  }

  // 1. Diagnóstico de Trayectoria y Ritmo
  var diagTrayectoria = '';
  var diagTrayectoriaNivel = '';
  var consejoAulaTrayectoria = '';
  var consejoHogarTrayectoria = '';

  if (tendencia.indexOf('Aceleración') !== -1) {
    diagTrayectoriaNivel = 'Ritmo Rápido y Favorable 🚀';
    diagTrayectoria = nombreCorto + ' ha protagonizado un crecimiento dinámico y ascendente a lo largo del año. Comenzó con un índice del ' + ilInicial + '% en el primer trimestre y avanzó con firmeza hasta alcanzar ' + ilFinal + '% en el ciclo final (+ ' + Math.abs(deltaTotal) + ' puntos ganados). Esta aceleración demuestra que una vez superada la adaptación inicial, ' + nombreCorto + ' se integró con entusiasmo al grupo, asimilando rutinas y destrezas con gran rapidez.';
    consejoAulaTrayectoria = 'Proponerle retos de mayor iniciativa: roles de ayudante del aula, liderar pequeños juegos grupales y motivar su creatividad en proyectos de exploración libre.';
    consejoHogarTrayectoria = 'Celebrar abiertamente su entusiasmo por ir al colegio. Preguntarle en casa: "¿Qué descubriste hoy que te gustó mucho?" y escuchar sus relatos con atención.';
  } else if (tendencia.indexOf('Crecimiento Progresivo') !== -1) {
    diagTrayectoriaNivel = 'Crecimiento Progresivo y Seguro 📈';
    diagTrayectoria = nombreCorto + ' experimentó una maduración positiva y escalonada a lo largo del año (' + ilInicial + '% en 1T → ' + (p2.il || ilInicial) + '% en 2T → ' + ilFinal + '% en 3T). Avanzó con paso tranquilo y constante (+ ' + Math.abs(deltaTotal) + ' puntos), consolidando hábitos y seguridad emocional sin prisas ni retrocesos.';
    consejoAulaTrayectoria = 'Mantener la estructura de rutinas predecibles y brindar oportunidades para alternar momentos de concentración con juego libre de movimiento.';
    consejoHogarTrayectoria = 'Sostener hábitos de descanso regulares y reconocer el esfuerzo cotidiano en tareas como guardar sus juguetes y vestirse solo.';
  } else if (tendencia.indexOf('Requiere Acompañamiento') !== -1) {
    diagTrayectoriaNivel = 'Alerta Preventiva de Andamiaje 🛡️';
    diagTrayectoria = 'Se registra una variación de ' + deltaTotal + ' puntos entre trimestres (' + ilInicial + '% en 1T → ' + ilFinal + '% al cierre). En la primera infancia (4 a 5 años), las curvas de aprendizaje presentan oscilaciones naturales: los trimestres finales incorporan destrezas de mayor motricidad fina y concentración que pueden generar cansancio temporal. Esta alerta formativa invita a verificar si hubo ausencias por salud o cambios familiares, reforzando el modelado lúdico y afectuoso.';
    consejoAulaTrayectoria = 'Descomponer las actividades en pasos breves y muy visuales (DUA). Ofrecer modelado cercano ("lo hacemos primero juntos, luego tú") y reforzar su confianza con elogios descriptivos.';
    consejoHogarTrayectoria = 'Evitar cualquier tipo de presión o comparación. Practicar en casa juegos sin pantallas: amasar, pintar con dedos y compartir lecturas afectivas cortas.';
  } else {
    diagTrayectoriaNivel = 'Evolución Constante y Equilibrada ➡️';
    diagTrayectoria = nombreCorto + ' mantiene un ritmo formativo muy regular y predecible a lo largo de los tres trimestres (1T: ' + ilInicial + '% → 2T: ' + (p2.il || ilInicial) + '% → 3T: ' + ilFinal + '%). Esta notable constancia refleja una sólida seguridad afectiva en la escuela, buena integración con sus compañeros y hábitos de convivencia bien interiorizados.';
    consejoAulaTrayectoria = 'Continuar enriqueciendo las experiencias de aula con nuevas texturas, dramatizaciones y proyectos cooperativos sencillos.';
    consejoHogarTrayectoria = 'Continuar con el acompañamiento cálido en el hogar, reforzando la autonomía personal y la conversación sobre sus experiencias cotidianas.';
  }

  // 2. Diagnóstico de Maestría Final Ponderada (Bloom & Marzano)
  var diagMaestria = '';
  var nivelMaestria = '';
  var consejoAulaMaestria = '';
  var consejoHogarMaestria = '';
  var garantiaPedagogicaMaestria = '';

  if (decayingAverage >= 85) {
    nivelMaestria = 'Maestría Destacada 🌟';
    diagMaestria = 'Con un índice de madurez final del ' + decayingAverage + '%, ' + nombreCorto + ' concluye el ciclo con un desempeño sobresaliente en la gran mayoría de las experiencias propuestas. Demuestra iniciativa propia, excelente comprensión de consignas y un desarrollo socioemocional que le permite desenvolverse con seguridad.';
    consejoAulaMaestria = 'Alentar proyectos de descubrimiento donde pueda formular sus propias preguntas y proponer soluciones creativas.';
    consejoHogarMaestria = 'Fomentar la curiosidad científica y artística: visitas a parques, lectura de cuentos diversos y experimentos caseros sencillos.';
  } else if (decayingAverage >= 70) {
    nivelMaestria = 'Maestría Óptima en Consolidación 🎯';
    diagMaestria = 'Con un ' + decayingAverage + '% de maestría ponderada, ' + nombreCorto + ' evidencia una evolución saludable, firme y acorde a lo esperado para su grupo de edad. Participa con alegría en las actividades y responde con soltura a los proyectos diarios de aula.';
    consejoAulaMaestria = 'Afianzar la expresión oral espontánea en asambleas y seguir estimulando la coordinación visomotora mediante materiales manipulativos.';
    consejoHogarMaestria = 'Estimular que cuente anécdotas de su día con frases completas y promover que ayude en pequeñas tareas del hogar (poner servilletas, guardar zapatos).';
  } else if (decayingAverage >= 55) {
    nivelMaestria = 'Desarrollo Guiado en Proceso 🔄';
    diagMaestria = 'Con un ' + decayingAverage + '% de maestría, ' + nombreCorto + ' se encuentra en plena construcción de aprendizajes fundamentales. Su evolución es continua, mostrando que asimila mucho mejor los conceptos cuando se presentan a través del juego sensorial, canciones y material concreto.';
    consejoAulaMaestria = 'Priorizar el andamiaje afectivo y visual: consignas de un solo paso, materiales multisensoriales y refuerzo positivo inmediato.';
    consejoHogarMaestria = 'Reforzar la seguridad personal: permitir que intente vestirse solo, celebrar cada pequeño logro y mantener un clima de calma ante la frustración.';
  } else {
    nivelMaestria = 'En Exploración Inicial 🧩';
    diagMaestria = 'Con un ' + decayingAverage + '% de índice formativo, ' + nombreCorto + ' transita una etapa de maduración que requiere un acompañamiento más cercano y paciente. Su proceso avanza a un ritmo propio que se beneficiará de estímulos cotidianos consistentes.';
    consejoAulaMaestria = 'Diseñar adaptaciones DUA prioritarias y coordinar con el gabinete psicopedagógico para fortalecer la estimulación temprana en motricidad y lenguaje.';
    consejoHogarMaestria = 'Dedicar tiempo diario exclusivo de juego libre sin pantallas, dialogar mirándole a los ojos y mantener una estrecha comunicación con la maestra.';
  }

  if (diferenciaJusticia > 0) {
    garantiaPedagogicaMaestria = 'Garantía Formativa: Gracias a la ponderación por madurez, ' + nombreCorto + ' obtiene ' + decayingAverage + '% (superando en +' + diferenciaJusticia + ' pts al promedio tradicional), reconociendo con total justicia su progreso hacia el cierre del año sin penalizar la adaptación inicial de febrero.';
  } else {
    garantiaPedagogicaMaestria = 'Garantía Formativa: La ponderación formativa (' + decayingAverage + '%) refleja con exactitud la constancia y el trabajo sistemático demostrado por ' + nombreCorto + ' a lo largo de todo el ciclo escolar.';
  }

  // 3. Diagnóstico de ZPD (Lev Vygotsky)
  var perfilZPDNivel = '';
  var diagZPD = '';
  var consejoAulaZPD = '';
  var consejoHogarZPD = '';

  if (zpdReal >= 75) {
    perfilZPDNivel = 'Alta Autonomía Infantil (Independiente)';
    diagZPD = 'Radiografía de autonomía de ' + nombreCorto + ': un ' + zpdReal + '% de las destrezas evaluadas las ejecuta de forma completamente independiente (Desarrollo Pleno y Óptimo). Solo un ' + zpdProxima + '% requiere guía docente (ZPD), y un ' + zpdFrustracion + '% se encuentra en maduración inicial. Este perfil refleja a un niño con alta seguridad en sus capacidades, capaz de resolver retos cotidianos sin depender constantemente del adulto.';
    consejoAulaZPD = 'Estimular que comparta sus destrezas con compañeros que necesitan apoyo, fomentando habilidades prosociales y empatía.';
    consejoHogarZPD = 'Permitirle tomar pequeñas decisiones (elegir entre dos prendas de vestir, organizar sus lápices) para sostener su independencia.';
  } else if (zpdProxima >= 30) {
    perfilZPDNivel = 'Ventana de Oro en Eclosión (Andamiaje Activo)';
    diagZPD = 'Radiografía de ' + nombreCorto + ': ¡Se encuentra en su momento más fértil de aprendizaje! Un ' + zpdProxima + '% de sus destrezas se sitúa en la Zona de Desarrollo Próximo (DA). Esto significa que comprende las actividades y las logra con éxito cuando la maestra le da un pequeño modelo o pista. Su autonomía consolidada es del ' + zpdReal + '%, y un ' + zpdFrustracion + '% está en proceso inicial.';
    consejoAulaZPD = 'Aplicar la técnica "Yo hago una, ahora tú haces la otra": modelar el primer paso lúdicamente y luego dejar que ' + nombreCorto + ' continúe con el desafío.';
    consejoHogarZPD = 'Dar pistas en vez de resolver por él/ella: si le cuesta abrocharse o armar un rompecabezas, orientar con preguntas amables en lugar de terminar la tarea.';
  } else if (zpdFrustracion >= 25) {
    perfilZPDNivel = 'Maduración Progresiva con Acompañamiento Cercano';
    diagZPD = 'Radiografía de ' + nombreCorto + ': Cuenta con un ' + zpdReal + '% de autonomía consolidada y un ' + zpdProxima + '% en zona guiada. Un ' + zpdFrustracion + '% de competencias se encuentra en etapa inicial (En Desarrollo), lo cual es frecuente cuando ciertas habilidades motrices o de autorregulación requieren mayor tiempo biológico y vivencial.';
    consejoAulaZPD = 'Reducir la complejidad de las consignas, utilizar material concreto (bloques grandes, texturas suaves) y otorgar pausas activas para evitar fatiga.';
    consejoHogarZPD = 'Fortalecer la confianza y el juego libre corporal (saltar, trepar, correr) y evitar transmitir exigencia por metas académicas tempranas.';
  } else {
    perfilZPDNivel = 'Perfil Equilibrado y Saludable';
    diagZPD = 'Radiografía de ' + nombreCorto + ': Muestra una distribución armónica de destrezas: un ' + zpdReal + '% de autonomía conquistada (DP+DO), un ' + zpdProxima + '% en zona fértil de andamiaje guiado (DA), y solo un ' + zpdFrustracion + '% en maduración inicial (ED). Este equilibrio refleja un ritmo de crecimiento saludable acorde a los 4-5 años.';
    consejoAulaZPD = 'Mantener el equilibrio entre momentos de juego guiado en rincones y desafíos progresivos de motricidad y lenguaje.';
    consejoHogarZPD = 'Continuar reforzando hábitos cotidianos con afecto y fomentando la curiosidad natural mediante el juego compartido.';
  }

  // 4. Diagnóstico de Armonía Holística (IADE)
  var ultimoIADE = ultimoTriConDatos.iade || 100;
  var diagIADENivel = '';
  var diagIADE = '';
  if (ultimoIADE >= 85) {
    diagIADENivel = 'Desarrollo Armónico Equilibrado 🌱';
    diagIADE = nombreCorto + ' presenta una maduración sincrónica y homogénea entre sus distintas dimensiones (SER: ' + ultimoTriConDatos.ilSER + '%, SABER: ' + ultimoTriConDatos.ilSABER + '%, HACER: ' + ultimoTriConDatos.ilHACER + '%, DECIDIR: ' + ultimoTriConDatos.ilDECIDIR + '%). Esto indica que los estímulos pedagógicos están integrándose de manera armónica en su personalidad y corporalidad.';
  } else if (ultimoIADE >= 70) {
    diagIADENivel = 'Variabilidad Típica de la Edad 🎨';
    diagIADE = 'Se observan diferencias naturales entre áreas de desarrollo (SER: ' + ultimoTriConDatos.ilSER + '%, SABER: ' + ultimoTriConDatos.ilSABER + '%, HACER: ' + ultimoTriConDatos.ilHACER + '%, DECIDIR: ' + ultimoTriConDatos.ilDECIDIR + '%). En preescolar es completamente esperable que ciertas áreas (como el lenguaje o la motricidad) avancen más rápido que otras, nivelándose paulatinamente a través del juego.';
  } else {
    diagIADENivel = 'Desarrollo Asincrónico Foco DUA ⚡';
    diagIADE = 'Se detecta una asincronía marcada entre dimensiones formativas (SER: ' + ultimoTriConDatos.ilSER + '%, SABER: ' + ultimoTriConDatos.ilSABER + '%, HACER: ' + ultimoTriConDatos.ilHACER + '%, DECIDIR: ' + ultimoTriConDatos.ilDECIDIR + '%). Este patrón sugiere que mientras sus áreas más fuertes le brindan seguridad, requiere un andamiaje multimodal específico en la dimensión de menor logro, garantizando que la barrera no frene su entusiasmo.';
  }

  // 5. Diagnóstico de Autodeterminación y Compromiso DUA (IAC)
  var ultimoIAC = ultimoTriConDatos.iac || 0;
  var diagIACNivel = '';
  var diagIAC = '';
  if (ultimoIAC >= 80) {
    diagIACNivel = 'Florecimiento Autónomo y Prosocial 🌟';
    diagIAC = nombreCorto + ' despliega una sólida autodeterminación en el aula (IAC: ' + ultimoIAC + '%). Elige materiales con iniciativa, disfruta resolviendo pequeños retos por sí mismo y se relaciona con alegría y afecto con sus pares.';
  } else if (ultimoIAC >= 65) {
    diagIACNivel = 'Autonomía Activa en Construcción 🎯';
    diagIAC = nombreCorto + ' muestra un compromiso favorable en las experiencias de sala (IAC: ' + ultimoIAC + '%). Responde con entusiasmo al modelado y se siente progresivamente más seguro al intentar actividades sin pedir ayuda inmediata del adulto.';
  } else if (ultimoIAC >= 50) {
    diagIACNivel = 'Acompañamiento en Seguridad y Pertenencia 🤝';
    diagIAC = 'El índice de autodeterminación (IAC: ' + ultimoIAC + '%) sugiere que ' + nombreCorto + ' aún busca la aprobación constante del docente antes de actuar. Se beneficiará de opciones guiadas ("¿Prefieres pintar con esponja o con pincel?") para fortalecer su sentido de agencia.';
  } else {
    diagIACNivel = 'Prioridad de Vinculación y Andamiaje Afectivo 🛡️';
    diagIAC = 'Es prioritario reforzar el vínculo afectivo y la sensación de seguridad en el colegio (IAC: ' + ultimoIAC + '%). Antes de exigir autonomía en rutinas complejas, se debe propiciar el juego libre compartido y la validación afectuosa de cada intención comunicativa.';
  }

  // 6. Diagnóstico Inclusivo de Neurodivergencias (DUA)
  var condicionDetectada = String((t3 && t3.condicion) || (t2 && t2.condicion) || (t1 && t1.condicion) || (ultimoTriConDatos && ultimoTriConDatos.condicion) || '').trim();
  var tieneCondicion = condicionDetectada.length > 0;
  var diagNeurodivergencia = '';
  var pautasDUA = { representacion: '', expresion: '', implicacion: '' };

  if (tieneCondicion) {
    diagNeurodivergencia = '🌱 **Acompañamiento Inclusivo DUA · Condición Registrada: ' + condicionDetectada + '**\n'
      + 'Bajo el enfoque de Neurodiversidad y Diseño Universal para el Aprendizaje (DUA), el progreso de ' + nombreCorto + ' debe valorarse de manera ipsativa (en relación con su propio punto de partida y ritmo biológico). Las diferencias observadas en su perfil son manifestaciones genuinas de su desarrollo que responden favorablemente a apoyos visuales, anticipación de rutinas y modelado afectivo sin presiones.';
    pautasDUA.representacion = 'Presentar instrucciones acompañadas de imágenes o pictogramas visuales y modelar físicamente la acción antes de pedir su ejecución.';
    pautasDUA.expresion = 'Ofrecer alternativas al trazo con lápiz: ensartar, amasar, señalar, respuestas gestuales o construcción con bloques para validar su comprensión sin fatiga motriz.';
    pautasDUA.implicacion = 'Establecer rutinas predecibles, ofrecer pausas sensoriales activas entre actividades y celebrar cada pequeño avance con refuerzo positivo cálido.';
  } else {
    pautasDUA.representacion = 'Uso de rincones multisensoriales (texturas, sonidos, colores) para diversificar la entrada de información.';
    pautasDUA.expresion = 'Fomentar la expresión gráfica libre combinando tizas, témperas, recortes y juego dramático.';
    pautasDUA.implicacion = 'Fomentar la curiosidad natural mediante proyectos de aula que partan de sus preguntas y descubrimientos cotidianos.';
  }

  // 7. Correlación Asistencia Presencial Real vs Logro Formativo
  var asisPresencialStr = ultimoTriConDatos.asistenciaPctSinLicencia || ultimoTriConDatos.asistenciaPct || '0%';
  var asisPresencialNum = parseInt(asisPresencialStr, 10) || 0;
  var asisInstitucionalStr = ultimoTriConDatos.asistenciaPctConLicencia || ultimoTriConDatos.asistenciaPct || '0%';
  var correlacionAsistencia = { pctReal: asisPresencialStr, pctInstitucional: asisInstitucionalStr, tipo: 'NORMAL', diagnostico: '', orientacion: '', interpretacionClara: '' };

  if (asisPresencialNum < 85 && ultimoTriConDatos.tcf < 55) {
    correlacionAsistencia.tipo = 'BRECHA_PERMANENCIA';
    correlacionAsistencia.diagnostico = 'Impacto de Ausencias en el Desarrollo: ' + nombreCorto + ' registra una asistencia presencial en aula del ' + asisPresencialStr + ' (frente al ' + asisInstitucionalStr + ' administrativo). En Nivel Inicial, los aprendizajes no son teóricos: ocurren jugando, amasando y compartiendo con amigos. Las ausencias acumuladas redujeron las horas de vivencia en aula, lo que explica en gran parte las destrezas que aún están en desarrollo.';
    correlacionAsistencia.orientacion = 'Priorizar la asistencia diaria continua como principal estrategia pedagógica antes de plantear adecuaciones curriculares.';
    correlacionAsistencia.interpretacionClara = 'La solución principal es garantizar su presencia en el colegio para que no se pierda las experiencias diarias de juego.';
  } else if (asisPresencialNum >= 88 && totalEdPal > 0) {
    correlacionAsistencia.tipo = 'BARRERA_INTRINSECA';
    correlacionAsistencia.diagnostico = 'Presencia Óptima con Necesidad de Andamiaje Específico: ' + nombreCorto + ' asiste con admirable constancia (' + asisPresencialStr + '), descartando cualquier causa por absentismo. Las habilidades que aún están en maduración se deben a necesidades evolutivas propias que responderán muy bien a estrategias DUA focalizadas.';
    correlacionAsistencia.orientacion = 'Aplicar adaptaciones DUA con materiales multisensoriales y coordinar pautas específicas con el gabinete psicopedagógico.';
    correlacionAsistencia.interpretacionClara = 'Aprovechar que está en el colegio todos los días para brindarle apoyo específico en sus áreas de oportunidad.';
  } else if (asisPresencialNum >= 88 && ultimoTriConDatos.tcf >= 60) {
    correlacionAsistencia.tipo = 'SINERGIA_POSITIVA';
    correlacionAsistencia.diagnostico = 'Sinergia Favorable de Convivencia: Su excelente asistencia presencial en aula (' + asisPresencialStr + ') ha sido el motor fundamental de su autonomía y seguridad. Estar día a día con sus compañeritos fortaleció sus lazos afectivos y su confianza en el aprendizaje.';
    correlacionAsistencia.orientacion = 'Continuar enriqueciendo oportunidades de liderazgo infantil, juego compartido y resolución cooperativa de retos.';
    correlacionAsistencia.interpretacionClara = 'Su constancia en el colegio es un factor protector de gran valor para su desarrollo.';
  } else {
    correlacionAsistencia.tipo = 'PROCESO_ESTABLE';
    correlacionAsistencia.diagnostico = 'Asistencia Presencial Regular (' + asisPresencialStr + '): El tiempo compartido en el aula acompaña armónicamente el ritmo formativo esperado para su grupo.';
    correlacionAsistencia.orientacion = 'Mantener la regularidad de asistencia y la puntualidad matutina para asegurar la continuidad de los proyectos didácticos.';
    correlacionAsistencia.interpretacionClara = 'Ritmo de asistencia saludable que sostiene su progreso diario.';
  }

  // 8. Diagnóstico de Habilidades Palanca
  var diagPalancas = '';
  if (totalEdPal > 0) {
    diagPalancas = 'Se identifican competencias fundacionales en etapa de maduración inicial (ED). En la primera infancia, habilidades como la pinza de dedos, la autorregulación o la discriminación de sonidos son los cimientos que sostienen todo el aprendizaje posterior. El área que mayor beneficio obtendrá con andamiaje afectuoso es ' + palancaOportunidad + '.';
  } else if (estadoPalanca.indexOf('Activo') !== -1) {
    diagPalancas = 'Las competencias fundacionales (lenguaje, motricidad fina, autorregulación y convivencia) se encuentran firmemente consolidadas (' + ultimoTriConDatos.tcfPal + '% de logro palanca). Actúan como un motor catalizador que permite a ' + nombreCorto + ' asimilar nuevos desafíos con gran naturalidad y entusiasmo.';
  } else {
    diagPalancas = 'Las competencias catalizadoras basales avanzan a ritmo seguro (' + ultimoTriConDatos.tcfPal + '% de logro palanca), con buen soporte en el trabajo diario de aula. Su dominio más destacado es ' + palancaFortaleza + '.';
  }

  // 9. Síntesis y Resumen Ejecutivo Global
  var resumenGlobal = nombreCorto + ' concluye este ciclo con un índice de madurez formativa del ' + decayingAverage + '% (' + nivelMaestria + ') y una trayectoria de crecimiento clasificada como ' + diagTrayectoriaNivel + '. En el salón de clases demuestra un ' + zpdReal + '% de autonomía en sus rutinas diarias, manteniendo un ' + zpdProxima + '% de habilidades en plena zona fértil de andamiaje guiado (ZPD). Armonía holística: ' + ultimoIADE + '% (' + diagIADENivel + '). Autodeterminación DUA: ' + ultimoIAC + '% (' + diagIACNivel + '). Sus mayores fortalezas relucen en ' + palancaFortaleza + ', mientras que como semillero a nutrir con juego lúdico se recomienda acompañar ' + palancaOportunidad + '. ' + correlacionAsistencia.diagnostico;

  // Objeto de subtítulos claros y humanos para las KPI cards
  var kpiResumen = {
    ilSubtitulo: nombreCorto + ' consolidó el ' + ilFinal + '% de los objetivos planteados para su nivel.',
    tcfSubtitulo: nombreCorto + ' realiza de forma independiente ' + destrezasAutonomas + ' de ' + totalDestrezas + ' actividades de aula (' + zpdReal + '%).',
    zpdSubtitulo: destrezasEnGuia + ' destrezas (' + zpdProxima + '%) listas para florecer con modelado y juego guiado.',
    decayingSubtitulo: 'Ponderación justa: premia la madurez de cierre (' + decayingAverage + '%) sin castigar febrero.',
    trayectoriaSubtitulo: (deltaTotal >= 0 ? '+' : '') + deltaTotal + ' pts entre trimestres (' + diagTrayectoriaNivel + ').',
    asistenciaSubtitulo: asisPresencialStr + ' de presencia real en aula conviviendo y jugando con sus pares.',
    iadeSubtitulo: 'Armonía: ' + ultimoIADE + '% (' + diagIADENivel + ').',
    iacSubtitulo: 'Autodeterminación: ' + ultimoIAC + '% (' + diagIACNivel + ').',
    dimensionesSubtitulo: 'SER: ' + ultimoTriConDatos.ilSER + '% | SABER: ' + ultimoTriConDatos.ilSABER + '% | HACER: ' + ultimoTriConDatos.ilHACER + '% | DECIDIR: ' + ultimoTriConDatos.ilDECIDIR + '%'
  };

  return {
    t1: p1, t2: p2, t3: p3,
    delta12: delta12, delta23: delta23, delta12Pal: delta12Pal, delta23Pal: delta23Pal,
    deltaTotal: deltaTotal,
    tendencia: tendencia,
    estadoPalanca: estadoPalanca,
    cuellosBotellaCount: totalEdPal,
    palancasResumenTexto: resumenLineas.join('\n'),
    decayingAverage: decayingAverage,
    promedioTradicional: promedioTradicional,
    diferenciaJusticia: diferenciaJusticia,
    zpdReal: zpdReal,
    zpdProxima: zpdProxima,
    zpdFrustracion: zpdFrustracion,
    destrezasAutonomas: destrezasAutonomas,
    destrezasEnGuia: destrezasEnGuia,
    destrezasEnMaduracion: destrezasEnMaduracion,
    totalDestrezas: totalDestrezas,
    tea12: tea12, tea23: tea23, teaGlobal: teaGlobal,
    iade: ultimoIADE,
    diagIADENivel: diagIADENivel,
    diagIADE: diagIADE,
    iac: ultimoIAC,
    diagIACNivel: diagIACNivel,
    diagIAC: diagIAC,
    condicion: condicionDetectada,
    tieneCondicion: tieneCondicion,
    diagNeurodivergencia: diagNeurodivergencia,
    pautasDUA: pautasDUA,
    correlacionAsistencia: correlacionAsistencia,
    nombreEstudiante: nombreCompleto,
    nombreCorto: nombreCorto,
    diagTrayectoria: diagTrayectoria,
    diagTrayectoriaNivel: diagTrayectoriaNivel,
    consejoAulaTrayectoria: consejoAulaTrayectoria,
    consejoHogarTrayectoria: consejoHogarTrayectoria,
    diagMaestria: diagMaestria,
    nivelMaestria: nivelMaestria,
    consejoAulaMaestria: consejoAulaMaestria,
    consejoHogarMaestria: consejoHogarMaestria,
    garantiaPedagogicaMaestria: garantiaPedagogicaMaestria,
    diagZPD: diagZPD,
    perfilZPDNivel: perfilZPDNivel,
    consejoAulaZPD: consejoAulaZPD,
    consejoHogarZPD: consejoHogarZPD,
    diagPalancas: diagPalancas,
    palancaFortaleza: palancaFortaleza,
    palancaOportunidad: palancaOportunidad,
    actividadLúdicaRecomendada: actividadLudicaRecomendada,
    actividadLudicaRecomendada: actividadLudicaRecomendada,
    domTotales: domTotales,
    resumenGlobalPersonalizado: resumenGlobal,
    kpiResumen: kpiResumen
  };
}

// ============================================================================
// 8. GESTIÓN DE EXPEDIENTES Y TRAZABILIDAD
// ============================================================================
function obtenerCarpetaInformes() {
  var nombreCarpeta = 'Informes PDF Nivel Inicial - ' + obtenerGestionInicial_();
  var carpetas = DriveApp.getFoldersByName(nombreCarpeta);
  var folder = carpetas.hasNext() ? carpetas.next() : DriveApp.getRootFolder().createFolder(nombreCarpeta);
  try {
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {
    try { folder.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e2) {}
  }
  return folder;
}

function uploadTrazFile(fileData, fileName, curso, nombreEstudiante, codEstudiante, categoria, descripcion) {
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo) && userInfo.rol !== 'DOCENTE') {
    return { success: false, message: 'No tienes permisos para subir archivos' };
  }
  try {
    if (!fileData || !fileName || !curso) return { success: false, message: 'Datos incompletos para la carga' };
    if (!fileName.toLowerCase().endsWith('.pdf')) return { success: false, message: 'Solo se permiten archivos en formato .pdf' };
    var categoriaDoc = String(categoria || 'Acta de Compromiso').trim();
    var descDoc = String(descripcion || '').trim();
    var descFinal = categoriaDoc + (descDoc ? (' - ' + descDoc) : '');
    var splitData = fileData.split(',');
    var contentType = (splitData[0].match(/:(.*?);/) || [])[1] || 'application/pdf';
    var blob = Utilities.newBlob(Utilities.base64Decode(splitData[1]), contentType, fileName);

    var nombreCarpeta = 'Expedientes Trazabilidad - Inicial ' + obtenerGestionInicial_();
    var carpetas = DriveApp.getFoldersByName(nombreCarpeta);
    var carpeta = carpetas.hasNext() ? carpetas.next() : DriveApp.getRootFolder().createFolder(nombreCarpeta);
    var subCarpetas = carpeta.getFoldersByName(curso);
    var carpetaCurso = subCarpetas.hasNext() ? subCarpetas.next() : carpeta.createFolder(curso);
    var archivo = carpetaCurso.createFile(blob);
    var fileId = archivo.getId(), fileUrl = archivo.getUrl();
    var fecha = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy HH:mm');

    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MetadataDocs');
    if (!sheet) {
      sheet = ss.insertSheet('MetadataDocs');
      sheet.appendRow(['ID', 'NombreArchivo', 'URL', 'CodigoEstudiante', 'NombreEstudiante', 'Curso', 'Fecha', 'Descripcion', 'Categoria']);
    }
    sheet.appendRow([fileId, fileName, fileUrl, codEstudiante || '', nombreEstudiante || '', curso, fecha, descFinal, categoriaDoc]);
    return { success: true, url: fileUrl, name: fileName, id: fileId, categoria: categoriaDoc, descripcion: descFinal, date: fecha };
  } catch (e) {
    Logger.log('Error en uploadTrazFile: ' + e.toString());
    return { success: false, message: e.toString() };
  }
}

function obtenerArchivosTrazabilidad(curso, nombreEstudiante, codEstudiante) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MetadataDocs');
    if (!sheet || sheet.getLastRow() <= 1) return [];
    var data = sheet.getDataRange().getValues();
    var lista = [];
    var targetNombre = String(nombreEstudiante || '').trim().toLowerCase();
    var targetCod = String(codEstudiante || '').trim();
    for (var i = 1; i < data.length; i++) {
      var dbCurso = String(data[i][5] || '').trim();
      var dbNombre = String(data[i][4] || '').trim().toLowerCase();
      var dbCod = String(data[i][3] || '').trim();
      if (dbCurso === curso && ((targetNombre !== '' && dbNombre === targetNombre) || (targetCod !== '' && dbCod === targetCod))) {
        lista.push({
          id: data[i][0], name: data[i][1], url: data[i][2], date: data[i][6],
          descripcion: data[i][7] || 'Sin descripción', categoria: data[i][8] || 'Expediente'
        });
      }
    }
    return lista;
  } catch (e) {
    Logger.log('Error en obtenerArchivosTrazabilidad: ' + e.toString());
    return [];
  }
}

function obtenerContadorExpedientes(curso, codEstudiante, nombreEstudiante) {
  var archivos = obtenerArchivosTrazabilidad(curso, nombreEstudiante, codEstudiante);
  return { success: true, count: archivos.length };
}

function generarInformePuentePDF(curso, fila) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') return { success: false, message: 'Permiso denegado para generar informes puente.' };
    if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, curso)) return { success: false, message: 'Solo puedes generar informes de tus cursos asignados.' };
    var datos = getDatosHolisticos(curso, fila, '3') || getDatosHolisticos(curso, fila, '1');
    if (!datos) return { success: false, message: 'No se encontraron datos del estudiante.' };
    var acum = { CP: [], CS: [], VTT: [], CTP: [] };
    if (datos.competencies) {
      datos.competencies.forEach(function(c) {
        var nota = String(c.nota || '').trim().toUpperCase();
        if (!nota) return;
        var campoNorm = String(c.campo || '').toUpperCase();
        if (campoNorm.indexOf('COSMOS') !== -1 || campoNorm.indexOf('PENSAMIENTO') !== -1) acum.CP.push(nota);
        else if (campoNorm.indexOf('COMUNIDAD') !== -1 || campoNorm.indexOf('SOCIEDAD') !== -1) acum.CS.push(nota);
        else if (campoNorm.indexOf('TIERRA') !== -1 || campoNorm.indexOf('VIDA') !== -1) acum.VTT.push(nota);
        else if (campoNorm.indexOf('CIENCIA') !== -1 || campoNorm.indexOf('TECNOLOG') !== -1 || campoNorm.indexOf('PRODUCCI') !== -1) acum.CTP.push(nota);
      });
    }
    datos.modaCP = calcularModa(acum.CP); datos.modaCS = calcularModa(acum.CS);
    datos.modaVTT = calcularModa(acum.VTT); datos.modaCTP = calcularModa(acum.CTP);
    datos.fechaEmision = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd/MM/yyyy');
    var template = HtmlService.createTemplateFromFile('InformePuente');
    template.datos = datos;
    var htmlContent = template.evaluate().getContent();
    var blob = Utilities.newBlob(htmlContent, 'text/html').getAs('application/pdf');
    blob.setName('Informe_Puente_Transicion_' + String(datos.nombre).replace(/[^a-zA-Z0-9]+/g, '_') + '_' + obtenerGestionInicial_() + '.pdf');
    var file = obtenerCarpetaInformes().createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eSh) {
      try { file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (eSh2) {}
    }
    return { success: true, url: file.getUrl(), nombre: datos.nombre };
  } catch (e) {
    Logger.log('Error en generarInformePuentePDF: ' + e.toString());
    return { success: false, message: e.message };
  }
}

function updateFileMetadata(fileId, descripcion) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MetadataDocs');
    if (!sheet) return { success: false, message: 'Hoja MetadataDocs no encontrada' };
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === String(fileId).trim()) {
        sheet.getRange(i + 1, 8).setValue(descripcion);
        return { success: true };
      }
    }
    return { success: false, message: 'Archivo no encontrado en metadata' };
  } catch (e) { return { success: false, message: e.toString() }; }
}

function deleteTrazFile(fileId) {
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo)) return { success: false, message: 'Solo administradores y dirección pueden eliminar archivos' };
  try {
    var id = String(fileId).trim();
    if (!id || id === 'undefined' || id === 'null') throw new Error('ID de archivo inválido');
    DriveApp.getFileById(id).setTrashed(true);
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('MetadataDocs');
    if (sheet) {
      var data = sheet.getDataRange().getValues();
      for (var i = 1; i < data.length; i++) {
        if (String(data[i][0]).trim() === id) { sheet.deleteRow(i + 1); break; }
      }
    }
    return { success: true };
  } catch (e) { throw new Error('Error al eliminar archivo: ' + e.message); }
}

// ============================================================================
// 9. ASISTENCIA DUAL (Presencial Real vs Institucional) Y SINCRONIZACIÓN
// ============================================================================
var _asistenciaCache = null; // Caché en memoria (se invalida en cada sincronización)

function _construirCacheAsistencia() {
  var map = {};
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Asistencia');
  if (!sheet) return map;
  var rows = sheet.getDataRange().getValues();
  for (var i = 1; i < rows.length; i++) {
    var r = rows[i];
    var rowCod = r[0] ? String(r[0]).trim() : '';
    if (!rowCod) continue;
    var p = r[2];       // Col C: % Acumulado (Institucional, licencia = asistente)
    var pSin = r[10];   // Col K: % Efectivo (Presencial Real, licencia = falta)
    var pctConStr = (typeof p === 'number') ? Math.round(p * 100) + '%' : (p || '0%');
    var pctSinStr = (typeof pSin === 'number') ? Math.round(pSin * 100) + '%' : (pSin || pctConStr);
    map[rowCod] = {
      pct: pctConStr, pctConLicencia: pctConStr, pctSinLicencia: pctSinStr,
      faltas: rows[i][3] || 0, retrasos: rows[i][4] || 0, licencias: rows[i][5] || 0,
      fFaltas: rows[i][7] || 'Sin registros', fLicencias: rows[i][8] || 'Sin registros', fRetrasos: rows[i][9] || 'Sin registros'
    };
  }
  return map;
}

function obtenerDatosAsistencia(codigo) {
  if (!_asistenciaCache) _asistenciaCache = _construirCacheAsistencia();
  var codStr = String(codigo || '').trim();
  if (_asistenciaCache[codStr]) return _asistenciaCache[codStr];
  return { pct: '0%', pctConLicencia: '0%', pctSinLicencia: '0%', faltas: 0, retrasos: 0, licencias: 0, fFaltas: 'Sin registros', fLicencias: 'Sin registros', fRetrasos: 'Sin registros' };
}

function menuSincronizarAsistencias() { actualizarAsistenciaDesdeRegistros(); }

function instalarTriggerSincronizacionDiaria() {
  var fnName = 'actualizarAsistenciaDesdeRegistros';
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === fnName) ScriptApp.deleteTrigger(triggers[i]);
  }
  ScriptApp.newTrigger(fnName).timeBased().atHour(5).everyDays(1).create();
  if (typeof SpreadsheetApp.getUi === 'function') {
    try {
      SpreadsheetApp.getUi().alert('⏰ Sincronización Diaria Programada', '✅ Sincronización automática configurada con éxito.\nEl sistema actualizará las asistencias todos los días a las 05:00 AM de forma autónoma.', SpreadsheetApp.getUi().ButtonSet.OK);
    } catch (e) {}
  }
  return { success: true, message: 'Trigger diario instalado a las 05:00 AM' };
}

function desactivarTriggerSincronizacionDiaria() {
  var fnName = 'actualizarAsistenciaDesdeRegistros';
  var triggers = ScriptApp.getProjectTriggers();
  var eliminados = 0;
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === fnName) { ScriptApp.deleteTrigger(triggers[i]); eliminados++; }
  }
  if (typeof SpreadsheetApp.getUi === 'function') {
    try {
      SpreadsheetApp.getUi().alert('⏸️ Sincronización Diaria Desactivada', 'Se han cancelado las ejecuciones programadas automáticas de asistencia (' + eliminados + ' triggers removidos).', SpreadsheetApp.getUi().ButtonSet.OK);
    } catch (e) {}
  }
  return { success: true, message: 'Triggers removidos: ' + eliminados };
}

function actualizarAsistenciaDesdeRegistros() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var hojaDestino = ss.getSheetByName('Asistencia');
  if (!hojaDestino) hojaDestino = ss.insertSheet('Asistencia');
  var fechaHoy = new Date(); fechaHoy.setHours(0, 0, 0, 0);

  var enlaces = [
    'https://docs.google.com/spreadsheets/d/TU_GOOGLE_ID_AQUI/edit',
    'https://docs.google.com/spreadsheets/d/TU_GOOGLE_ID_AQUI/edit',
    'https://docs.google.com/spreadsheets/d/TU_GOOGLE_ID_AQUI/edit',
    'https://docs.google.com/spreadsheets/d/TU_GOOGLE_ID_AQUI/edit',
    'https://docs.google.com/spreadsheets/d/TU_GOOGLE_ID_AQUI/edit',
    'https://docs.google.com/spreadsheets/d/TU_GOOGLE_ID_AQUI/edit'
  ];
  var masterData = [['COD', 'Nombre', '% Acumulado', 'Cant Faltas', 'Cant Retrasos', 'Cant Licencias', 'Meses_JSON', 'Fechas_Faltas', 'Fechas_Licencias', 'Fechas_Retrasos', '% Efectivo (Sin Licencias)', 'Ultima_Sincronizacion']];
  var codigosProcesados = {};
  var mesesAbreviados = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  var timestampStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/La_Paz', 'yyyy-MM-dd HH:mm');

  enlaces.forEach(function(url) {
    try {
      var libro = SpreadsheetApp.openByUrl(url);
      var hInforme = libro.getSheetByName('Informe');
      var hLista = libro.getSheetByName('Lista');
      if (!hInforme || !hLista) return;
      var dataInf = hInforme.getDataRange().getValues();
      var dataList = hLista.getDataRange().getValues();
      var formatPct = function(val) {
        return (typeof val === 'number') ? Math.round(val * 100) + '%' : ((val && val.toString().indexOf('%') !== -1) ? val : (val === '' ? '' : '0%'));
      };
      var idxInicio = dataInf.findIndex(function(r) { return r[0] && r[0].toString().indexOf('II. PORCENTAJE') !== -1; });
      var idxFin = dataInf.findIndex(function(r) { return r[0] && r[0].toString().indexOf('III. FALTAS') !== -1; });
      if (idxInicio === -1 || idxFin === -1) return;

      for (var f = idxInicio + 3; f < idxFin; f++) {
        var codOriginal = dataInf[f][2];
        if (!codOriginal || isNaN(codOriginal) || codOriginal === '') continue;
        var codStr = codOriginal.toString().trim();
        if (codigosProcesados[codStr]) continue;
        var nombre = (dataInf[f][3] + ' ' + (dataInf[f][4] || '') + ' ' + (dataInf[f][5] || '')).trim();
        var fRow = -1;
        for (var i = 8; i < dataList.length; i++) {
          if (dataList[i][2] && dataList[i][2].toString().trim() === codStr) { fRow = i; break; }
        }
        var cFaltas = 0, cRetrasos = 0, cLicencias = 0, dFaltas = [], dLicencias = [], dRetrasos = [], totalDiasLectivos = 0;
        var totalAsistenciasReales = 0, totalAsistenciasConLicencias = 0;
        if (fRow !== -1) {
          for (var col = 8; col < dataList[3].length; col++) {
            if (dataList[4][col] !== true) continue;
            var fechaCelda = dataList[3][col];
            if (!(fechaCelda instanceof Date) || fechaCelda > fechaHoy) continue;
            var valor = dataList[fRow][col] ? dataList[fRow][col].toString().trim().toUpperCase() : '';
            if (['A', 'F', 'R', 'L', 'FJ', 'E'].indexOf(valor) === -1) continue;
            totalDiasLectivos++;
            var dia = fechaCelda.getDate(), mes = mesesAbreviados[fechaCelda.getMonth()];
            if (valor === 'A') { totalAsistenciasReales++; totalAsistenciasConLicencias++; }
            else if (valor === 'F') { cFaltas++; dFaltas.push(dia + '/' + mes); }
            else if (valor === 'R') { cRetrasos++; totalAsistenciasReales++; totalAsistenciasConLicencias++; dRetrasos.push(dia + '/' + mes); }
            else if (valor === 'L' || valor === 'FJ' || valor === 'E') { cLicencias++; totalAsistenciasConLicencias++; dLicencias.push(dia + '/' + mes); }
          }
        }
        var pctConLicencias = totalDiasLectivos > 0 ? Math.round((totalAsistenciasConLicencias / totalDiasLectivos) * 100) + '%' : '0%';
        var pctSinLicencias = totalDiasLectivos > 0 ? Math.round((totalAsistenciasReales / totalDiasLectivos) * 100) + '%' : '0%';
        masterData.push([
          codStr, nombre, pctConLicencias, cFaltas, cRetrasos, cLicencias,
          JSON.stringify({ 'Feb': formatPct(dataInf[f][6]), 'Mar': formatPct(dataInf[f][7]), 'Abr': formatPct(dataInf[f][8]), 'May': formatPct(dataInf[f][9]) }),
          dFaltas.join(', '), dLicencias.join(', '), dRetrasos.join(', '),
          pctSinLicencias, timestampStr
        ]);
        codigosProcesados[codStr] = true;
      }
    } catch (e) {
      Logger.log('Fallo procesando asistencia en: ' + url + ' - ' + e.message);
    }
  });

  if (masterData.length > 1) {
    hojaDestino.clearContents();
    hojaDestino.getRange(1, 1, masterData.length, masterData[0].length).setValues(masterData);
    _asistenciaCache = null; // Invalida caché para reflejar datos frescos
    Logger.log('✅ Asistencia sincronizada: ' + (masterData.length - 1) + ' estudiantes (cálculo dual presencial/institucional)');
    if (typeof SpreadsheetApp.getUi === 'function') {
      try {
        SpreadsheetApp.getActiveSpreadsheet().toast('✅ Asistencia sincronizada: ' + (masterData.length - 1) + ' estudiantes procesados con cálculo dual.', 'Sincronización Diaria', 6);
      } catch (uiErr) {}
    }
  }
}

// ============================================================================
// 10. EDICIÓN DE INDICADORES (Nivel Estudiante, Curso, Grado)
// ============================================================================

/**
 * Actualiza el texto de un indicador SOLO en la hoja del curso/trimestre indicado.
 * Los indicadores viven en la FILA 2 de la columna (colIdx + 4).
 */
function guardarIndicadorNivelEstudiante(curso, fila, tri, colIdx, nuevoTexto) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado para editar indicadores.' };
    }
    var estTri = verificarEstadoTrimestre(tri);
    if (estTri.cerrado && !esAdminODireccion(userInfo)) {
      return { success: false, message: '🔒 No se pueden modificar indicadores en un trimestre consolidado.' };
    }
    if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, curso)) {
      return { success: false, message: 'Solo puedes editar indicadores de tus cursos asignados.' };
    }
    var sheet = obtenerHojaTri(curso, tri);
    if (!sheet) return { success: false, message: 'Hoja no encontrada.' };
    sheet.getRange(2, colIdx + 4).setValue(nuevoTexto);
    return { success: true, nivel: 'estudiante / curso', nuevoTexto: nuevoTexto };
  } catch (e) {
    Logger.log('Error en guardarIndicadorNivelEstudiante: ' + e.toString());
    return { success: false, message: e.toString() };
  }
}

/**
 * Actualiza el indicador en toda la columna del curso (fila 2 = encabezado).
 * (Equivale a nivel curso porque el encabezado es compartido por todas las filas.)
 */
function guardarIndicadorNivelCurso(curso, fila, tri, colIdx, nuevoTexto) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado para editar indicadores.' };
    }
    var estTri = verificarEstadoTrimestre(tri);
    if (estTri.cerrado && !esAdminODireccion(userInfo)) {
      return { success: false, message: '🔒 No se pueden modificar indicadores en un trimestre consolidado.' };
    }
    if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, curso)) {
      return { success: false, message: 'Solo puedes editar indicadores de tus cursos asignados.' };
    }
    var sheet = obtenerHojaTri(curso, tri);
    if (!sheet) return { success: false, message: 'Hoja no encontrada.' };
    sheet.getRange(2, colIdx + 4).setValue(nuevoTexto);
    return { success: true, nivel: 'curso', nuevoTexto: nuevoTexto };
  } catch (e) {
    Logger.log('Error en guardarIndicadorNivelCurso: ' + e.toString());
    return { success: false, message: e.toString() };
  }
}

/**
 * Actualiza el indicador en TODAS las hojas paralelas del mismo grado
 * (ej: Kinder A TM y Kinder A TT), comparando por nombre normalizado sin turno.
 */
function guardarIndicadorNivelGrado(curso, fila, tri, colIdx, nuevoTexto) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado para editar indicadores.' };
    }
    var estTri = verificarEstadoTrimestre(tri);
    if (estTri.cerrado && !esAdminODireccion(userInfo)) {
      return { success: false, message: '🔒 No se pueden modificar indicadores en un trimestre consolidado.' };
    }
    var cursosDisponibles = getCursosDisponibles();
    var cursoBase = normalizarCurso(curso);
    var colReal = colIdx + 4;
    var hojasProcesadas = 0;
    cursosDisponibles.forEach(function(c) {
      if (normalizarCurso(c) === cursoBase) {
        var sheet = obtenerHojaTri(c, tri);
        if (sheet) {
          sheet.getRange(2, colReal).setValue(nuevoTexto);
          hojasProcesadas++;
        }
      }
    });
    return { success: true, nivel: 'grado (' + hojasProcesadas + ' cursos actualizados)', nuevoTexto: nuevoTexto };
  } catch (e) {
    Logger.log('Error en guardarIndicadorNivelGrado: ' + e.toString());
    return { success: false, message: e.toString() };
  }
}

// ============================================================================
// 11. UTILIDADES GENERALES
// ============================================================================

function generarCodigoDocumento(datos, gestion) {
  var prefijo = 'INF';
  var curso = String(datos.curso || 'XX').replace(/\s+/g, '');
  var cursoAbrev = curso.replace('Prekinder', 'P').replace('Kinder', 'K').substring(0, 3).toUpperCase();
  return prefijo + '-' + gestion + '-' + cursoAbrev + '-' + generarFolio(datos, gestion);
}

function generarFolio(datos, gestion) {
  var texto = (datos.curso || 'XX') + (datos.nombre || 'XX') + gestion;
  var hash = 0;
  for (var i = 0; i < texto.length; i++) {
    var char = texto.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return ('000' + Math.abs(hash % 1000)).slice(-3);
}

function formatearFecha(fecha) {
  if (!(fecha instanceof Date)) fecha = new Date();
  return ('0' + fecha.getDate()).slice(-2) + '/' + ('0' + (fecha.getMonth() + 1)).slice(-2) + '/' + fecha.getFullYear();
}

function limpiarNombre(nombre) {
  if (!nombre) return 'SinNombre';
  return String(nombre)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]/g, '_')
    .replace(/_+/g, '_')
    .substring(0, 30);
}

// ============================================================================
// 12. SISTEMA DE CONTROL DE PAGOS
// ============================================================================

function verificarEstadoPago(codigoEstudiante) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheetByName('Pagos');
    if (!sheet) {
      sheet = ss.insertSheet('Pagos');
      sheet.appendRow(['CodigoEstudiante', 'NombreEstudiante', 'Estado', 'UltimoPago', 'Observaciones']);
      return { estado: 'SIN_REGISTRO', mensaje: 'Estudiante no registrado en el sistema de pagos', alDia: false };
    }
    var data = sheet.getDataRange().getValues();
    var codigoStr = String(codigoEstudiante || '').trim();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim() === codigoStr) {
        var estado = String(data[i][2]).trim().toUpperCase();
        var ultimoPago = data[i][3] || '';
        var observaciones = data[i][4] || '';
        if (ultimoPago instanceof Date) ultimoPago = Utilities.formatDate(ultimoPago, Session.getScriptTimeZone(), 'dd/MM/yyyy');
        return { estado: estado, ultimoPago: ultimoPago, observaciones: observaciones, alDia: (estado === 'AL_DIA' || estado === 'EXENTO') };
      }
    }
    return { estado: 'SIN_REGISTRO', mensaje: 'Estudiante no encontrado en pagos.', alDia: false };
  } catch (e) {
    Logger.log('Error en verificarEstadoPago: ' + e.toString());
    return { estado: 'ERROR', mensaje: 'Error al verificar estado de pagos', alDia: false };
  }
}

function obtenerListaPagos() {
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo)) return { success: false, message: 'Solo administradores y dirección pueden ver esta lista' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Pagos');
  if (!sheet || sheet.getLastRow() <= 1) return { success: true, data: [] };
  var data = sheet.getDataRange().getValues();
  var lista = [];
  for (var i = 1; i < data.length; i++) {
    var ultimoPago = data[i][3];
    if (ultimoPago instanceof Date) ultimoPago = Utilities.formatDate(ultimoPago, Session.getScriptTimeZone(), 'dd/MM/yyyy');
    lista.push({
      fila: i + 1,
      codigo: String(data[i][0] || ''),
      nombre: String(data[i][1] || ''),
      estado: String(data[i][2] || 'SIN_REGISTRO').toUpperCase(),
      ultimoPago: ultimoPago || '-',
      observaciones: String(data[i][4] || '')
    });
  }
  return { success: true, data: lista };
}

function actualizarEstadoPago(codigoEstudiante, nuevoEstado, observaciones) {
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo)) return { success: false, message: 'Solo administradores y dirección pueden actualizar estados de pago' };
  var estadosValidos = ['AL_DIA', 'MOROSO', 'BLOQUEADO', 'EXENTO'];
  var estadoNorm = String(nuevoEstado || '').trim().toUpperCase();
  if (estadosValidos.indexOf(estadoNorm) === -1) return { success: false, message: 'Estado no válido. Use: AL_DIA, MOROSO, BLOQUEADO o EXENTO' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Pagos');
  if (!sheet) return { success: false, message: 'Hoja Pagos no encontrada' };
  var data = sheet.getDataRange().getValues();
  var codigoStr = String(codigoEstudiante || '').trim();
  for (var i = 1; i < data.length; i++) {
    if (String(data[i][0]).trim() === codigoStr) {
      sheet.getRange(i + 1, 3).setValue(estadoNorm);
      if (observaciones !== undefined && observaciones !== null && observaciones !== '') {
        sheet.getRange(i + 1, 5).setValue(observaciones);
      }
      if (estadoNorm === 'AL_DIA') {
        sheet.getRange(i + 1, 4).setValue(new Date());
      }
      return { success: true, message: 'Estado actualizado correctamente' };
    }
  }
  return { success: false, message: 'Estudiante no encontrado en la hoja de pagos' };
}

function agregarEstudiantePagos(codigo, nombre, estado, observaciones) {
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo)) return { success: false, message: 'Solo administradores y dirección pueden agregar estudiantes a pagos' };
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName('Pagos');
  if (!sheet) {
    sheet = ss.insertSheet('Pagos');
    sheet.appendRow(['CodigoEstudiante', 'NombreEstudiante', 'Estado', 'UltimoPago', 'Observaciones']);
  }
  var estadoNorm = String(estado || 'AL_DIA').trim().toUpperCase();
  sheet.appendRow([String(codigo).trim(), String(nombre).trim(), estadoNorm, '', observaciones || '']);
  return { success: true, message: 'Estudiante agregado correctamente a pagos' };
}

// ============================================================================
// 13. MÓDULO DE INTELIGENCIA ARTIFICIAL CON GOOGLE GEMINI (NIVEL INICIAL)
// ============================================================================

// ⚠️ Clave por defecto. Recomendado: moverla a Properties > Properties del script.
var CLAVE_GEMINI_POR_DEFECTO = '';

// ✅ MODELOS ACTUALIZADOS (2026): Gemini 3 Flagship y familia Flash.
// Orden de fallback: del más reciente al más compatible.
var MODELOS_GEMINI = [
  'gemini-3.5-flash-lite',
  'gemini-3.8-flash',
  'gemini-3.5-flash',
  'gemini-3.1-flash-lite'
];

function obtenerApiKeyGemini() {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('GEMINI_API_KEY');
  if (!key || key.trim() === '') {
    key = CLAVE_GEMINI_POR_DEFECTO;
    props.setProperty('GEMINI_API_KEY', key);
  }
  return key;
}

function guardarApiKeyGemini(nuevaKey) {
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo)) {
    return { success: false, message: 'Solo administradores y dirección pueden configurar la clave de IA.' };
  }
  if (!nuevaKey || nuevaKey.trim() === '') {
    return { success: false, message: 'La clave no puede estar vacía.' };
  }
  PropertiesService.getScriptProperties().setProperty('GEMINI_API_KEY', nuevaKey.trim());
  return { success: true, message: 'Clave API de Gemini guardada correctamente.' };
}

function mostrarDialogoConfiguracionIA() {
  var ui = SpreadsheetApp.getUi();
  var currentKey = obtenerApiKeyGemini();
  var mask = currentKey ? currentKey.substring(0, 8) + '...' + currentKey.substring(currentKey.length - 6) : 'No configurada';
  var mensaje = 'Clave actual: ' + mask +
    '\nIngresa tu clave de Google AI Studio (o deja en blanco para mantener la actual):';
  var resp = ui.prompt('🤖 Configuración de Google Gemini AI', mensaje, ui.ButtonSet.OK_CANCEL);
  if (resp.getSelectedButton() === ui.Button.OK) {
    var text = resp.getResponseText();
    if (text && text.trim() !== '') {
      guardarApiKeyGemini(text.trim());
      ui.alert('✅ Clave configurada exitosamente.');
    }
  }
}

/**
 * Llamada segura y optimizada a la API de Google Gemini.
 * ✅ Recorre MODELOS_GEMINI con fallback automático (evita el 404 de modelos retirados).
 * ✅ Reintentos con retroceso ante 429/503.
 * ✅ SafetySettings educativos y parser JSON resiliente.
 */
function llamarGeminiAPI(systemPrompt, userPrompt, jsonSchema, configOptions) {
  var apiKey = obtenerApiKeyGemini();
  if (!apiKey) {
    throw new Error('No se ha configurado la API Key de Google Gemini.');
  }
  var optionsCfg = configOptions || {};
  var ultimoError = null;

  var safetySettings = [
    { category: 'HARM_CATEGORY_HARASSMENT', threshold: 'BLOCK_ONLY_HIGH' },
    { category: 'HARM_CATEGORY_HATE_SPEECH', threshold: 'BLOCK_ONLY_HIGH' },
    { category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT', threshold: 'BLOCK_ONLY_HIGH' },
    { category: 'HARM_CATEGORY_DANGEROUS_CONTENT', threshold: 'BLOCK_ONLY_HIGH' }
  ];

  for (var m = 0; m < MODELOS_GEMINI.length; m++) {
    var modelo = MODELOS_GEMINI[m];
    var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + modelo + ':generateContent?key=' + encodeURIComponent(apiKey);

    var genConfig = {
      temperature: typeof optionsCfg.temperature === 'number' ? optionsCfg.temperature : 0.65,
      maxOutputTokens: optionsCfg.maxOutputTokens || 8192,
      topP: 0.95
    };
    if (jsonSchema) {
      genConfig.responseMimeType = 'application/json';
      genConfig.responseSchema = jsonSchema;
    }

    var payload = {
      contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
      systemInstruction: { parts: [{ text: systemPrompt }] },
      generationConfig: genConfig,
      safetySettings: safetySettings
    };

    var fetchOptions = {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };

    // Reintentos ante saturación temporal o rate limit
    for (var intento = 0; intento < 2; intento++) {
      try {
        var response = UrlFetchApp.fetch(url, fetchOptions);
        var code = response.getResponseCode();
        var respText = response.getContentText();

        if (code === 200) {
          var json = JSON.parse(respText);
          if (json.candidates && json.candidates.length > 0 && json.candidates[0].content && json.candidates[0].content.parts) {
            var rawContent = json.candidates[0].content.parts[0].text;
            if (jsonSchema) {
              return sanitizarYParsearJSON(rawContent);
            }
            return rawContent;
          }
          ultimoError = 'El modelo ' + modelo + ' no devolvió candidatos válidos.';
        } else if (code === 429 || code === 503) {
          ultimoError = 'Servicio saturado (Código ' + code + ') en ' + modelo + '. Reintentando...';
          Utilities.sleep(1500 * (intento + 1));
          continue;
        } else {
          // 404 u otro error definitivo: registrar y probar el siguiente modelo
          ultimoError = 'Error ' + code + ' (' + modelo + '): ' + respText;
          break;
        }
      } catch (err) {
        ultimoError = err.toString();
        Utilities.sleep(1000);
      }
    }
  }
  throw new Error('No se pudo conectar con Gemini AI tras consultar los modelos disponibles. Detalle: ' + (ultimoError || 'Desconocido'));
}

/**
 * Parser y sanitizador resiliente para salidas JSON de modelos de lenguaje.
 */
function sanitizarYParsearJSON(rawText) {
  if (!rawText) throw new Error('Respuesta vacía del modelo.');
  var str = rawText.trim();
  // 1. Quitar delimitadores markdown ```json ... ```
  str = str.replace(/```json\s*/gi, '').replace(/```\s*$/gi, '').replace(/```/g, '').trim();
  // 2. Intentar parseo directo
  try {
    return JSON.parse(str);
  } catch (e1) {
    // 3. Extraer el bloque JSON más externo (objeto {...} o arreglo [...])
    var firstBrace = str.indexOf('{');
    var lastBrace = str.lastIndexOf('}');
    var firstBracket = str.indexOf('[');
    var lastBracket = str.lastIndexOf(']');
    var start = -1;
    var end = -1;
    if (firstBrace !== -1 && (firstBracket === -1 || firstBrace < firstBracket)) {
      start = firstBrace; end = lastBrace;
    } else if (firstBracket !== -1) {
      start = firstBracket; end = lastBracket;
    }
    if (start !== -1 && end !== -1 && end > start) {
      var candidate = str.substring(start, end + 1);
      try {
        return JSON.parse(candidate);
      } catch (e2) {
        // 4. Limpieza de comas finales (trailing commas)
        var cleaned = candidate.replace(/,\s*([\}\]])/g, '$1');
        return JSON.parse(cleaned);
      }
    }
    throw new Error('No se pudo interpretar la respuesta estructurada de la IA: ' + e1.message);
  }
}

function probarConexionGemini() {
  try {
    var respuesta = llamarGeminiAPI(
      'Eres un evaluador del sistema escolar.',
      'Responde exactamente la palabra: CONECTADO',
      null,
      { temperature: 0.1 }
    );
    return { success: true, message: 'Conexión exitosa con Gemini AI', respuesta: respuesta };
  } catch (e) {
    return { success: false, message: e.message };
  }
}

/**
 * Genera sugerencias cualitativas para Criterios Generales o Campos de Saberes.
 */
/**
 * Genera sugerencias cualitativas pulidas para el Criterio General y cada Campo de Saberes.
 * NUEVO: incluye la PROPUESTA 4 específica para la LIBRETA ESCOLAR de Nivel Inicial
 * (máximo 300 caracteres, tono claro, objetivo e institucional).
 */
function generarSugerenciaCriterioIA(params) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado para generar sugerencias.' };
    }
    var nombre = params.nombre || 'El/La estudiante';
    var curso = params.curso || 'Nivel Inicial';
    var campo = params.campo || 'Criterio General';
    var trimestre = params.trimestre || '1';
    var moda = params.moda || 'DO';
    var condicion = params.condicion || 'Sin alertas registradas';
    var indicadores = params.indicadores || [];
    var esCriterioGeneral = (campo === 'Criterio General' || campo === 'Criterio General Integral');

    var resumenIndicadores = '';
    if (indicadores.length > 0) {
      resumenIndicadores = indicadores.map(function(ind) {
        return '• [' + (ind.nota || 'S/E') + '] ' + ind.texto;
      }).join('\n');
    } else {
      resumenIndicadores = 'Sin indicadores cargados. Redacta en coherencia con la tendencia modal: ' + moda + '.';
    }

    var systemPrompt = [
      '<rol_institucional>',
      'Eres la Asistente Pedagógica Senior del Nivel Inicial (3 a 5 años) del Colegio Británico Santa Cruz, Gestión ' + obtenerGestionInicial_() + '.',
      'Redactas valoraciones cualitativas formativas para informes holísticos trimestrales, bajo el Modelo Sociocomunitario Productivo (Ley 070) y el Diseño Universal para el Aprendizaje (DUA).',
      '</rol_institucional>',
      '<marco_pedagogico>',
      '- Dimensiones Ley 070: Ser (valores y socioafectividad), Saber (nociones y conocimientos), Hacer (destrezas motrices, grafomotricidad y expresión), Decidir (autonomía, iniciativa y convivencia).',
      '- Escala oficial de logro: DP = Desarrollo Pleno, DO = Desarrollo Óptimo, DA = Desarrollo Aceptable, ED = En Desarrollo.',
      '- Campos de Saberes: Cosmos y Pensamiento; Comunidad y Sociedad; Vida, Tierra y Territorio; Ciencia, Tecnología y Producción.',
      '</marco_pedagogico>',
      '<guardrails_estilo>',
      '1. CERO PATOLOGIZACIÓN: prohibido diagnósticos, etiquetas clínicas o juicios de valor. Usa lenguaje de proceso madurativo ("se encuentra en proceso de...", "consolida progresivamente...").',
      '2. TONO FORMATIVO Y APRECIATIVO: abre con fortalezas observables y cierra con los aspectos a fortalecer presentados como oportunidades de crecimiento.',
      '3. EVIDENCIA CONCRETA: menciona desempeños observables (trazos, conteo, vocabulario, juego, rutinas de higiene, interacción) coherentes con las notas DP/DO/DA/ED recibidas.',
      '4. TERCERA PERSONA con género correcto según el nombre del estudiante ("El estudiante...", "La estudiante...").',
      '5. SIN EMOJIS y sin viñetas dentro del texto corrido. Cada propuesta debe tener estructura y léxico propios: prohibido repetir frases entre opciones.',
      '6. CORRESPONSABILIDAD: las propuestas 1, 2 y 3 cierran con una recomendación práctica y lúdica para el hogar.',
      '</guardrails_estilo>',
      '<formato_salida>',
      'Devuelve un objeto JSON con:',
      '- "campo": nombre del campo o criterio evaluado.',
      '- "sugerencias": arreglo con EXACTAMENTE 4 objetos, en este orden:',
      '   1) titulo "Enfoque Socioemocional y de Autonomía": texto de 550 a 800 caracteres centrado en autonomía, autorregulación, convivencia y dimensiones Ser/Decidir.',
      '   2) titulo "Enfoque Cognitivo, Motriz y Exploratorio": texto de 550 a 800 caracteres centrado en dimensiones Saber/Hacer (pensamiento lógico, lenguaje, grafomotricidad, exploración).',
      '   3) titulo "Síntesis Integradora Equilibrada": texto de 550 a 800 caracteres que articule Ser, Saber, Hacer y Decidir de forma balanceada.',
      '   4) titulo "Libreta Escolar · Nivel Inicial": texto de MÁXIMO 300 caracteres (ver reglas_libreta_escolar).',
      '   Cada objeto incluye "recomendacion_hogar" (actividad lúdica para la familia); en la propuesta 4 déjala vacía ("").',
      '- "libreta_escolar": repite aquí el texto de la propuesta 4 (máximo 300 caracteres).',
      '</formato_salida>',
      '<reglas_libreta_escolar>',
      '- Destino: libreta escolar oficial de Nivel Inicial que leen las familias.',
      '- Extensión: MÁXIMO 300 caracteres incluidos espacios. Cuenta los caracteres antes de responder.',
      '- Estilo: una o dos oraciones en tercera persona, claras, objetivas e institucionales; sin emojis, sin tecnicismos clínicos, sin recomendaciones al hogar.',
      '- Contenido: resume el desempeño global en tres tiempos: 1) fortaleza principal consolidada, 2) nivel de logro general, 3) un aspecto a continuar fortaleciendo.',
      '- Ejemplo de formato (no copiar): "Consolida con seguridad las nociones trabajadas y participa con autonomía en las actividades del aula. Muestra avances claros en trazos y conteo; se continuará fortaleciendo la expresión oral de sus ideas."',
      '</reglas_libreta_escolar>'
    ].join('\n');

    var userPrompt = [
      '<perfil_estudiante>',
      'Nombre: ' + nombre,
      'Curso: ' + curso + ' · Nivel Inicial',
      'Trimestre evaluado: ' + trimestre + 'º Trimestre',
      'Campo / Criterio a redactar: ' + campo,
      'Tendencia modal del campo: ' + moda,
      'Condición / atención específica: ' + condicion,
      '</perfil_estudiante>',
      '<evidencias_evaluativas_indicadores>',
      resumenIndicadores,
      '</evidencias_evaluativas_indicadores>',
      '<instrucciones>',
      'Redacta las 4 propuestas solicitadas' + (esCriterioGeneral
        ? ' para el CRITERIO GENERAL del informe holístico, integrando de forma equilibrada los cuatro campos de saberes.'
        : ' exclusivamente para el campo indicado, usando únicamente las evidencias de ese campo.'),
      'Ajusta el nivel de logro descrito a la tendencia modal ' + moda + ' y a la nota de cada indicador.',
      'Recuerda: la propuesta 4 (Libreta Escolar) no debe superar los 300 caracteres incluidos espacios.',
      '</instrucciones>'
    ].join('\n');

    var schema = {
      type: 'OBJECT',
      properties: {
        campo: { type: 'STRING', description: 'Nombre del campo o criterio evaluado' },
        sugerencias: {
          type: 'ARRAY',
          description: 'Exactamente 4 propuestas en el orden indicado',
          items: {
            type: 'OBJECT',
            properties: {
              titulo: { type: 'STRING', description: 'Enfoque de la redacción' },
              texto: { type: 'STRING', description: 'Propuestas 1-3: 550 a 800 caracteres. Propuesta 4 (Libreta Escolar): máximo 300 caracteres.' },
              recomendacion_hogar: { type: 'STRING', description: 'Actividad lúdica para la familia. Vacía ("") en la propuesta 4.' }
            },
            required: ['titulo', 'texto']
          }
        },
        libreta_escolar: {
          type: 'STRING',
          description: 'CUARTA PROPUESTA: síntesis objetiva para la libreta escolar oficial de Nivel Inicial. MÁXIMO 300 caracteres incluidos espacios; tercera persona; sin emojis ni recomendaciones al hogar.'
        }
      },
      required: ['campo', 'sugerencias']
    };

    var resultado = llamarGeminiAPI(systemPrompt, userPrompt, schema, { temperature: 0.7, maxOutputTokens: 4096 });

    // ---- Blindaje defensivo de la Propuesta 4 (Libreta Escolar) ----
    if (resultado && resultado.sugerencias) {
      // Si el modelo devolvió la libreta como campo aparte y faltó la 4.ª sugerencia, se integra
      if (resultado.sugerencias.length === 3 && resultado.libreta_escolar) {
        resultado.sugerencias.push({
          titulo: 'Libreta Escolar · Nivel Inicial',
          texto: String(resultado.libreta_escolar),
          recomendacion_hogar: ''
        });
      }
      // Recorte seguro a 300 caracteres sin partir palabras
      if (resultado.sugerencias.length > 3 && resultado.sugerencias[3] && resultado.sugerencias[3].texto) {
        var t = String(resultado.sugerencias[3].texto).trim();
        if (t.length > 300) {
          var corte = t.substring(0, 300);
          var ultimoEspacio = corte.lastIndexOf(' ');
          if (ultimoEspacio > 240) corte = corte.substring(0, ultimoEspacio);
          resultado.sugerencias[3].texto = corte + '…';
        }
        resultado.sugerencias[3].titulo = resultado.sugerencias[3].titulo || 'Libreta Escolar · Nivel Inicial';
      }
    }
    return { success: true, data: resultado };
  } catch (error) {
    return { success: false, message: 'Error generando sugerencias IA: ' + error.message };
  }
}

/**
 * Genera estrategias de aula y pautas DUA personalizadas para el Gabinete / Docente.
 */
function generarSugerenciaDuaIA(params) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado.' };
    }
    var nombre = params.nombre || 'El/La estudiante';
    var curso = params.curso || 'Nivel Inicial';
    var condicion = params.condicion || 'En proceso de acompañamiento';
    var necesidades = params.necesidades || 'Fortalecer atención, autorregulación y lenguaje expresivo';

    var systemPrompt = [
      '<rol_institucional>',
      'Eres la Especialista en Psicopedagogía, Neuroeducación e Inclusión Escolar de Nivel Inicial del Colegio Británico Santa Cruz.',
      'Experta en el marco del Diseño Universal para el Aprendizaje (DUA - CAST) adaptado a la primera infancia (3 a 5 años).',
      '</rol_institucional>',
      '<guardrails_inclusivos>',
      '1. NEURODIVERSIDAD AFIRMATIVA: Toda pauta debe partir del potencial del estudiante, evitando el déficit y la exclusión.',
      '2. FACTIBILIDAD EN EL AULA: Las estrategias deben ser aplicables en un aula regular de Nivel Inicial mediante rincones, material multisensorial y juego guiado.',
      '3. ACOMPAÑAMIENTO RESPETUOSO EN EL HOGAR: Pautas sencillas, sin saturar a los padres, basadas en rutinas de apego y juego afectivo.',
      '</guardrails_inclusivos>'
    ].join('\n');

    var userPrompt = [
      '<caso_estudiante>',
      'Estudiante: ' + nombre + ' (' + curso + ')',
      'Condición / Perfil de Apoyo: ' + condicion,
      'Observaciones y Necesidades: ' + necesidades,
      '</caso_estudiante>',
      '<instrucciones_dua>',
      'Estructura pautas concretas para los 3 principios del DUA y una guía para la familia:',
      '1. Representación: Materiales visuales, auditivos y táctiles (pictogramas, modelado, rincones temáticos).',
      '2. Expresión y Acción: Modalidades lúdicas de respuesta, uso de material concreto y expresión corporal.',
      '3. Motivación y Compromiso: Anticipación de actividades, pausas activas sensoriales y refuerzo positivo afectivo.',
      '4. Orientación Familiar: Juegos prácticos y rutinas predecibles en el hogar.',
      '</instrucciones_dua>'
    ].join('\n');

    var schema = {
      type: 'OBJECT',
      properties: {
        pauta_aula_representacion: { type: 'STRING', description: 'Pautas de representación multisensorial en aula' },
        pauta_aula_expresion: { type: 'STRING', description: 'Pautas de acción y expresión motriz/oral en aula' },
        pauta_aula_compromiso: { type: 'STRING', description: 'Estrategias de motivación y autorregulación afectiva' },
        orientacion_familia: { type: 'STRING', description: 'Orientaciones y juegos para realizar en casa' }
      },
      required: ['pauta_aula_representacion', 'pauta_aula_expresion', 'pauta_aula_compromiso', 'orientacion_familia']
    };

    var resultado = llamarGeminiAPI(systemPrompt, userPrompt, schema, { temperature: 0.35 });
    return { success: true, data: resultado };
  } catch (error) {
    return { success: false, message: 'Error generando adaptaciones DUA: ' + error.message };
  }
}

/**
 * Genera devolución empática a padres de familia a partir de observaciones técnicas.
 */
function generarDevolucionPadresIA(params) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado.' };
    }
    var nombre = params.nombre || 'El/La estudiante';
    var informeTecnico = params.informeTecnico || '';
    var curso = params.curso || 'Nivel Inicial';

    var systemPrompt = [
      '<rol_institucional>',
      'Eres la Psicóloga y Coordinadora de Nivel Inicial del Colegio Británico Santa Cruz.',
      'Tu responsabilidad es redactar la devolución oficial a los padres de familia a partir de los informes técnicos de gabinete y observaciones de aula.',
      '</rol_institucional>',
      '<guardrails_comunicacionales>',
      '1. ALIANZA ESCUELA-FAMILIA: Comunica con calidez humana, empatía sincera y respeto absoluto a la dinámica familiar.',
      '2. PROHIBIDO LENGUAJE ALARMISTA: Traduce términos técnicos complejos a observaciones formativas amables y comprensibles.',
      '3. ESTRUCTURA CONSTRUCTIVA: Inicia reconociendo los talentos y avances del niño/a antes de plantear los compromisos conjuntos.',
      '</guardrails_comunicacionales>'
    ].join('\n');

    var userPrompt = [
      '<datos_estudiante>',
      'Estudiante: ' + nombre + ' (' + curso + ')',
      'Antecedentes y Observaciones Técnicas:',
      (informeTecnico || 'Desarrollo favorable con necesidad de afianzar rutinas de juego compartido y lenguaje expresivo.'),
      '</datos_estudiante>',
      '<instrucciones_redaccion>',
      'Redacta la devolución en 4 bloques claramente articulados:',
      '1. Saludo cordial y valoración general del ciclo.',
      '2. Logros más significativos observados en el colegio.',
      '3. Aspectos formativos que continuaremos acompañando con amor y paciencia.',
      '4. Acuerdos y compromisos conjuntos para la escuela y el hogar.',
      '</instrucciones_redaccion>'
    ].join('\n');

    var schema = {
      type: 'OBJECT',
      properties: {
        saludo_apreciacion: { type: 'STRING', description: 'Saludo cálido y reconocimiento al esfuerzo del estudiante' },
        logros_observados: { type: 'STRING', description: 'Principales fortalezas y avances consolidados' },
        aspectos_a_acompanar: { type: 'STRING', description: 'Áreas formativas en proceso con enfoque constructivo' },
        compromisos_conjuntos: { type: 'STRING', description: 'Acuerdos coordinados entre familia y colegio' }
      },
      required: ['saludo_apreciacion', 'logros_observados', 'aspectos_a_acompanar', 'compromisos_conjuntos']
    };

    var resultado = llamarGeminiAPI(systemPrompt, userPrompt, schema, { temperature: 0.65 });
    return { success: true, data: resultado };
  } catch (error) {
    return { success: false, message: 'Error generando devolución a padres: ' + error.message };
  }
}

/**
 * Genera Conclusión Pedagógica de Nivel con Gemini AI.
 */
function generarConclusionNivelIA(params) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado.' };
    }
    var nombre = params.nombre || 'El/La estudiante';
    var curso = params.curso || 'Nivel Inicial';
    var tri = params.tri || '1';
    var condicion = params.condicion || 'Sin alertas registradas';
    var criterio = params.criterio || '';
    var conducta = params.conducta || '90/100';

    var systemPrompt = [
      '<rol_institucional>',
      'Eres la Coordinadora Pedagógica General del Nivel Inicial del Colegio Británico Santa Cruz (Gestión ' + obtenerGestionInicial_() + ').',
      'Tu función es redactar el dictamen institucional de "Conclusión Pedagógica de Nivel" para el informe trimestral oficial.',
      '</rol_institucional>',
      '<guardrails_institucionales>',
      '1. DICTAMEN OFICIAL: Redacción ejecutiva, de alto estándar pedagógico y formalidad institucional.',
      '2. ARTICULACIÓN NORMATIVA: Integración de la Ley 070 (dimensiones Ser, Saber, Hacer, Decidir) y principios de inclusión DUA.',
      '3. PROYECCIÓN EVOLUTIVA: Sintetizar la madurez integral del estudiante y proyectar las metas del próximo ciclo.',
      '</guardrails_institucionales>'
    ].join('\n');

    var userPrompt = [
      '<expediente_trimestral>',
      'Estudiante: ' + nombre + ' (' + curso + ')',
      'Período: ' + tri + 'º Trimestre ' + obtenerGestionInicial_(),
      'Alerta o Condición: ' + condicion,
      'Criterio General Evaluado: ' + criterio,
      'Conducta Formativa: ' + conducta,
      '</expediente_trimestral>',
      '<instrucciones_redaccion>',
      'Genera 3 opciones de Conclusión Pedagógica de Nivel:',
      'Opción 1: Énfasis en Desarrollo Pleno, Excelencia y Consolidación de Competencias.',
      'Opción 2: Énfasis en Madurez Socioemocional, Autonomía y Superación de Desafíos.',
      'Opción 3: Síntesis Pedagógica Integral con Proyección y Metas para el Próximo Trimestre.',
      '</instrucciones_redaccion>'
    ].join('\n');

    var schema = {
      type: 'OBJECT',
      properties: {
        sugerencias: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              titulo: { type: 'STRING', description: 'Enfoque de la conclusión institucional' },
              texto: { type: 'STRING', description: 'Texto del dictamen pedagógico institucional' }
            },
            required: ['titulo', 'texto']
          }
        }
      },
      required: ['sugerencias']
    };

    var resultado = llamarGeminiAPI(systemPrompt, userPrompt, schema, { temperature: 0.6 });
    return { success: true, data: resultado };
  } catch (e) {
    return { success: false, message: 'Error generando conclusión de nivel: ' + e.message };
  }
}

/**
 * Genera Observaciones y Revisiones de Dirección General con Gemini AI.
 */
function generarComentarioDireccionIA(params) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado.' };
    }
    var nombre = params.nombre || 'El/La estudiante';
    var curso = params.curso || 'Nivel Inicial';
    var tri = params.tri || '1';
    var criterio = params.criterio || '';
    var conclusion = params.conclusion || '';

    var systemPrompt = [
      '<rol_institucional>',
      'Eres la Dirección General del Colegio Británico Santa Cruz.',
      'Redactas las "Revisiones y Observaciones de Dirección General" para los informes oficiales de los estudiantes de Nivel Inicial.',
      '</rol_institucional>',
      '<guardrails_directivos>',
      '1. LIDERAZGO EDUCATIVO: Tono inspirador, cálido, motivador y representativo de la excelencia del colegio.',
      '2. RECONOCIMIENTO DIRECTO: Felicita el esfuerzo del estudiante y agradece la alianza indispensable de la familia.',
      '3. VALORES INSTITUCIONALES: Destaca la empatía, el compañerismo y el amor por el descubrimiento.',
      '</guardrails_directivos>'
    ].join('\n');

    var userPrompt = [
      '<resumen_pedagogico>',
      'Estudiante: ' + nombre + ' (' + curso + ')',
      'Trimestre: ' + tri + 'º Trimestre ' + obtenerGestionInicial_(),
      'Síntesis del Criterio y Avances: ' + criterio + ' ' + conclusion,
      '</resumen_pedagogico>',
      '<instrucciones_redaccion>',
      'Genera 3 opciones de Observaciones de Dirección General:',
      'Opción 1: Felicitación Institucional y Reconocimiento al Compromiso Estudiantil y Familiar.',
      'Opción 2: Respaldo Directivo y Motivación al Acompañamiento Formativo Continuo.',
      'Opción 3: Mensaje Institucional de Liderazgo, Valores y Proyección Formativa.',
      '</instrucciones_redaccion>'
    ].join('\n');

    var schema = {
      type: 'OBJECT',
      properties: {
        sugerencias: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: {
              titulo: { type: 'STRING', description: 'Enfoque de la observación directiva' },
              texto: { type: 'STRING', description: 'Texto del comentario oficial de Dirección' }
            },
            required: ['titulo', 'texto']
          }
        }
      },
      required: ['sugerencias']
    };

    var resultado = llamarGeminiAPI(systemPrompt, userPrompt, schema, { temperature: 0.7 });
    return { success: true, data: resultado };
  } catch (e) {
    return { success: false, message: 'Error generando comentarios de dirección: ' + e.message };
  }
}

/**
 * Genera la síntesis longitudinal completa del expediente de trazabilidad anual con Gemini AI.
 */
function generarSintesisTrazabilidadIA(params) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado.' };
    }
    var nombre = params.nombre || 'El/La estudiante';
    var curso = params.curso || 'Nivel Inicial';
    var condicion = params.condicion || 'Sin alertas registradas';
    var t1Data = params.t1 || {};
    var t2Data = params.t2 || {};
    var t3Data = params.t3 || {};
    var analitica = params.analitica || {};
    var asisCorr = analitica.correlacionAsistencia || {};

    var systemPrompt = [
      '<rol_institucional>',
      'Eres la Especialista Pedagógica y de Gabinete del Nivel Inicial del Colegio Británico Santa Cruz (Gestión ' + obtenerGestionInicial_() + ').',
      'Tu misión es sintetizar el expediente anual de trazabilidad del estudiante a partir del historial longitudinal de los 3 trimestres (1T, 2T, 3T) y de la analítica adaptativa de Habilidades Palanca (IELS - OCDE).',
      '</rol_institucional>',
      '<guardrails_longitudinales>',
      '1. COHERENCIA TEMPORAL: Describe el proceso evolutivo evidenciando cómo el niño/a maduró desde su ingreso al aula hasta el cierre lectivo.',
      '2. ANÁLISIS DE INTERVENCIONES: Articula los apoyos brindados (DUA, entrevistas, gabinete) con los resultados alcanzados.',
      '3. ENFOQUE IELS (HABILIDADES PALANCA): Analiza cómo la autorregulación, conciencia fonológica, matemática temprana, conducta prosocial y pinza motriz empujaron ("efecto palanca") o frenaron ("cuello de botella/sinkhole") el desarrollo global.',
      '4. LENGUAJE PROFESIONAL RESPETUOSO: Rigor pedagógico, sensibilidad preescolar y proyección positiva hacia el siguiente ciclo.',
      '5. LEY 070: Considera armónicamente el Ser, Saber, Hacer y Decidir.',
      '6. ANÁLISIS DE ASISTENCIA PRESENCIAL REAL: Cruza obligatoriamente la asistencia presencial efectiva (sin licencias) con el logro formativo, distinguiendo si los rezagos se deben a ausencias prolongadas (brecha de permanencia) o si corresponden a retos neurocognitivos que demandan andamiaje DUA específico.',
      '</guardrails_longitudinales>'
    ].join('\n');

    var userPrompt = [
      '<historial_longitudinal_1T_2T_3T>',
      'Estudiante: ' + nombre + ' (' + curso + ')',
      'Condición / Alerta Neurodivergente: ' + condicion,
      'DATOS DE PERMANENCIA Y ASISTENCIA:',
      '• % Asistencia Presencial Real (en aula, sin licencias): ' + (asisCorr.pctReal || t1Data.asistenciaPctSinLicencia || 'N/A'),
      '• % Asistencia Institucional (con licencias): ' + (asisCorr.pctInstitucional || t1Data.asistenciaPctConLicencia || 'N/A'),
      '• Diagnóstico de Permanencia: ' + (asisCorr.diagnostico || 'Sin particularidades'),
      'HISTORIAL FORMATIVO POR TRIMESTRE:',
      '• 1T: Asis Real: ' + (t1Data.asistenciaPctSinLicencia || t1Data.asistenciaPct || 'N/A') + ' (Inst: ' + (t1Data.asistenciaPctConLicencia || t1Data.asistenciaPct || 'N/A') + ') | Conducta: ' + (t1Data.conductaNum || 'N/A') + '/100 | Criterio: ' + (t1Data.criterio || 'Sin registro') + ' | Bitácora/Entrevistas: ' + (t1Data.sucesos || '') + ' ' + (t1Data.entrevista || '') + ' | Gabinete: ' + (t1Data.intervencion || ''),
      '• 2T: Asis Real: ' + (t2Data.asistenciaPctSinLicencia || t2Data.asistenciaPct || 'N/A') + ' (Inst: ' + (t2Data.asistenciaPctConLicencia || t2Data.asistenciaPct || 'N/A') + ') | Conducta: ' + (t2Data.conductaNum || 'N/A') + '/100 | Criterio: ' + (t2Data.criterio || 'Sin registro') + ' | Bitácora/Entrevistas: ' + (t2Data.sucesos || '') + ' ' + (t2Data.entrevista || '') + ' | Gabinete: ' + (t2Data.intervencion || ''),
      '• 3T: Asis Real: ' + (t3Data.asistenciaPctSinLicencia || t3Data.asistenciaPct || 'N/A') + ' (Inst: ' + (t3Data.asistenciaPctConLicencia || t3Data.asistenciaPct || 'N/A') + ') | Conducta: ' + (t3Data.conductaNum || 'N/A') + '/100 | Criterio: ' + (t3Data.criterio || 'Sin registro') + ' | Bitácora/Entrevistas: ' + (t3Data.sucesos || '') + ' ' + (t3Data.entrevista || '') + ' | Gabinete: ' + (t3Data.intervencion || ''),
      'Métricas Cuantitativas de Analítica Global: TCF T1: ' + (analitica.t1 ? analitica.t1.tcf + '%' : 'N/A') + ' | TCF T2: ' + (analitica.t2 ? analitica.t2.tcf + '%' : 'N/A') + ' | TCF T3: ' + (analitica.t3 ? analitica.t3.tcf + '%' : 'N/A') + ' | Tendencia: ' + (analitica.tendencia || 'Consolidada') + ' | Maestría Decreciente (Mastery Learning): ' + (analitica.decayingAverage ? analitica.decayingAverage + '%' : 'N/A') + ' | ZPD (Andamiaje): ' + (analitica.zpdProxima ? analitica.zpdProxima + '%' : 'N/A'),
      'ANALÍTICA DE HABILIDADES PALANCA (IELS - OCDE):',
      '• TCF Palanca: 1T: ' + (analitica.t1 ? analitica.t1.tcfPal + '%' : 'N/A') + ' | 2T: ' + (analitica.t2 ? analitica.t2.tcfPal + '%' : 'N/A') + ' | 3T: ' + (analitica.t3 ? analitica.t3.tcfPal + '%' : 'N/A'),
      '• Estado Sistémico de Palancas: ' + (analitica.estadoPalanca || 'En Consolidación'),
      '• Cuellos de Botella (Habilidades Palanca en ED): ' + (analitica.cuellosBotellaCount || 0) + ' detectados',
      '• Progresión por Dominios Catalizadores:',
      (analitica.palancasResumenTexto || 'Sin datos de palancas'),
      '</historial_longitudinal_1T_2T_3T>',
      '<instrucciones_sintesis>',
      'Genera una redacción longitudinal para las 5 secciones clave del expediente anual:',
      '1. conclusionesGenerales: Balance anual del desarrollo cognitivo, emocional y social, integrando el impacto de la asistencia presencial real.',
      '2. intervencionesGabinete: Resumen longitudinal de intervenciones pedagógicas, derivaciones y adaptaciones DUA.',
      '3. progresoAnual: Narrativa de evolución y maduración observada desde 1T hasta 3T vinculada a la regularidad de asistencia en aula.',
      '4. acuerdosFamilia: Recomendaciones concretas y pactos escuela-familia para la siguiente gestión escolar.',
      '5. analisisHabilidadesPalanca: Análisis pedagógico de cómo las habilidades palanca (autorregulación, conciencia fonológica, matemática temprana, prosocial y pinza motriz) empujaron o condicionaron el aprendizaje general, detallando andamiajes sugeridos.',
      '</instrucciones_sintesis>'
    ].join('\n');

    var schema = {
      type: 'OBJECT',
      properties: {
        conclusionesGenerales: { type: 'STRING', description: 'Balance anual general del desarrollo del estudiante' },
        intervencionesGabinete: { type: 'STRING', description: 'Síntesis de adaptaciones DUA, derivaciones y apoyos' },
        progresoAnual: { type: 'STRING', description: 'Narrativa de evolución cronológica de 1T a 3T' },
        acuerdosFamilia: { type: 'STRING', description: 'Pactos de continuidad formativa con los padres para la próxima gestión' },
        analisisHabilidadesPalanca: { type: 'STRING', description: 'Análisis pedagógico de las habilidades palanca IELS y su impacto sistémico en el aprendizaje' }
      },
      required: ['conclusionesGenerales', 'intervencionesGabinete', 'progresoAnual', 'acuerdosFamilia', 'analisisHabilidadesPalanca']
    };

    var resultado = llamarGeminiAPI(systemPrompt, userPrompt, schema, { temperature: 0.45, maxOutputTokens: 8192 });
    return { success: true, data: resultado };
  } catch (e) {
    return { success: false, message: 'Error en síntesis de trazabilidad: ' + e.message };
  }
}

/**
 * Genera la síntesis de articulación preescolar a 1° de Primaria (Informe Puente de Kinder) con Gemini AI.
 */
function generarSintesisPuenteIA(params) {
  try {
    var userInfo = obtenerInfoUsuario();
    if (!userInfo.autenticado || userInfo.rol === 'PADRES') {
      return { success: false, message: 'Permiso denegado.' };
    }
    var nombre = params.nombre || 'El/La estudiante';
    var curso = params.curso || 'Kinder';
    var condicion = params.condicion || 'Sin alertas registradas';
    var ctp = params.ctp || '';
    var cys = params.cys || '';
    var cyp = params.cyp || '';

    var systemPrompt = [
      '<rol_institucional>',
      'Eres la Especialista en Articulación de Nivel Inicial y Primaria del Colegio Británico Santa Cruz.',
      'Tu responsabilidad es elaborar el informe puente de transición a 1° de Primaria, transmitiendo al equipo docente receptor las fortalezas madurativas y las pautas pedagógicas singulares del niño/a.',
      '</rol_institucional>',
      '<guardrails_articulacion>',
      '1. ENFOQUE EVOLUTIVO: Describe las competencias motrices finas, fonológicas y de autonomía como un continuo de desarrollo.',
      '2. RECOMENDACIONES ACCIONABLES: Sugerencias específicas para el maestro receptor de 1° de Primaria (disposición de aula, tipo de consignas, apoyos visuales).',
      '3. PERSPECTIVA ESTIMULANTE: Celebrar el paso a la escuela primaria con entusiasmo y confianza.',
      '</guardrails_articulacion>'
    ].join('\n');

    var userPrompt = [
      '<perfil_transicion>',
      'Estudiante: ' + nombre + ' (' + curso + ')',
      'Condición / Alerta: ' + condicion,
      'Observaciones de Madurez Gráfica y Lógica (CTP): ' + (ctp || 'Trazo adecuado, nociones espaciales en consolidación'),
      'Observaciones de Lenguaje y Conciencia Fonológica (CyS): ' + (cys || 'Expresión verbal fluida, discriminación auditiva favorable'),
      'Observaciones de Autonomía y Convivencia (CyP): ' + (cyp || 'Sigue normas de convivencia, comparte con sus pares'),
      '</perfil_transicion>',
      '<instrucciones_informe_puente>',
      'Genera una redacción para la transición escolar en 4 áreas:',
      '1. madurezGrafomotriz: Nociones espaciales, pinza trípode, prensión del lápiz y orientación en hoja.',
      '2. concienciaFonologica: Reconocimiento de sonidos, vocabulario expresivo y escucha atenta.',
      '3. autonomiaSocioafectiva: Autorregulación de emociones, seguimiento de consignas y trabajo en grupo.',
      '4. pautasDocentePrimaria: 3 pautas prioritarias para el maestro de 1° de Primaria que faciliten su adaptación.',
      '</instrucciones_informe_puente>'
    ].join('\n');

    var schema = {
      type: 'OBJECT',
      properties: {
        madurezGrafomotriz: { type: 'STRING', description: 'Síntesis de madurez grafomotriz y prenumérica' },
        concienciaFonologica: { type: 'STRING', description: 'Síntesis de conciencia fonológica y comunicación' },
        autonomiaSocioafectiva: { type: 'STRING', description: 'Síntesis de autonomía, autorregulación y hábitos' },
        pautasDocentePrimaria: { type: 'STRING', description: 'Estrategias DUA recomendadas para el maestro receptor' }
      },
      required: ['madurezGrafomotriz', 'concienciaFonologica', 'autonomiaSocioafectiva', 'pautasDocentePrimaria']
    };

    var resultado = llamarGeminiAPI(systemPrompt, userPrompt, schema, { temperature: 0.4 });
    return { success: true, data: resultado };
  } catch (e) {
    return { success: false, message: 'Error generando síntesis del informe puente: ' + e.message };
  }
}

// ============================================================================
// 13. LOTE DE LIBRETAS ESCOLARES DEL MINISTERIO (4.ª PROPUESTA, MÁX 300 CAR.)
// ============================================================================

/** Limpia etiquetas HTML y normaliza espacios para textos de libreta. */
function _stripHtmlLibretas(s) {
  return String(s || '')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/p>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Elimina prefijos como "La estudiante Nombre..." para pasar directo al criterio y capitaliza. */
function _limpiarPrefijoLibreta(texto, nombre) {
  var t = String(texto || '').replace(/\s+/g, ' ').trim();
  if (!t) return '';
  var nomEsc = String(nombre || '').trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // 1) Quitar "El/La estudiante <Nombre>" o "El/La alumno/a <Nombre>"
  if (nomEsc) {
    var reNomFull = new RegExp('^(?:el|la)\\s+(?:estudiante|alumn[oa]|niñ[oa])\\s+' + nomEsc + '[,:\\s-]+', 'i');
    t = t.replace(reNomFull, '');
    var reNomSolo = new RegExp('^' + nomEsc + '[,:\\s-]+', 'i');
    t = t.replace(reNomSolo, '');
    // También probar con el primer nombre + primer apellido o solo primer nombre si es largo
    var partes = String(nombre || '').trim().split(/\s+/);
    if (partes.length >= 2) {
      var nomCorto = partes.slice(0, 2).join(' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      var reCorto = new RegExp('^(?:el|la)\\s+(?:estudiante|alumn[oa]|niñ[oa])\\s+' + nomCorto + '[,:\\s-]+', 'i');
      t = t.replace(reCorto, '');
    }
  }
  // 2) Quitar prefijo genérico "El/La estudiante ..." si quedó al inicio
  t = t.replace(/^(?:el|la)\s+(?:estudiante|alumn[oa]|niñ[oa])\s+/i, '');
  t = t.trim();
  if (t.length > 0) {
    t = t.charAt(0).toUpperCase() + t.slice(1);
  }
  return t;
}

/** Recorta a máximo 300 caracteres priorizando oraciones completas terminadas en punto. */
function _truncar300(t) {
  t = String(t || '').replace(/\s+/g, ' ').trim();
  if (t.length <= 300) return t;
  var corte = t.substring(0, 300);
  // Priorizar cierre en oración completa (último punto)
  var idxPunto = corte.lastIndexOf('.');
  if (idxPunto >= 120) {
    return corte.substring(0, idxPunto + 1).trim();
  }
  // Si no hay punto, intentar punto y coma o coma (quitando conector final) y cerrar con punto
  var limite = 299;
  var sub = t.substring(0, limite);
  var idxEsp = sub.lastIndexOf(' ');
  if (idxEsp > 150) sub = sub.substring(0, idxEsp);
  // Eliminar preposiciones/artículos/conjunciones colgadas al final (ej: "y la", "en el", "de", "con")
  sub = sub.replace(/(?:,|\s+(?:y|e|o|u|la|el|los|las|de|del|en|con|para|por|a|su|sus|un|una))+\s*$/i, '').trim();
  if (!/[.!?]$/.test(sub)) sub += '.';
  return sub;
}

/** Genera por lotes (6 estudiantes por llamada IA) la 4.ª propuesta de libreta. */
function _generarLoteLibretasIA(filas, tri) {
  var triStr = String(tri || '1').replace(/[^123]/g, '') || '1';
  var triNombre = triStr === '2' ? '2do Trimestre' : (triStr === '3' ? '3er Trimestre (Evaluación Final de Gestión)' : '1er Trimestre');
  var mapa = {};
  var TAM = 6;
  for (var s = 0; s < filas.length; s += TAM) {
    var chunk = filas.slice(s, s + TAM);
    var sistema =
      'Eres redactor oficial del Colegio Británico Santa Cruz (Nivel Inicial). ' +
      'Redactas el texto de LIBRETA ESCOLAR para el Sistema de Libretas Escolares del Ministerio de Educación de Bolivia correspondiente al ' + triNombre + '. ' +
      'REGLAS ESTRICTAS: ' +
      '1) Máximo 280 caracteres incluidos espacios (NUNCA superar 300). Redacta oraciones completas cerradas en punto final. ' +
      '2) Tercera persona, tono objetivo y formativo, empezando DIRECTO por el verbo o desempeño (ej: "Demuestra un sólido desarrollo...", "Evidencia avances..."). ' +
      '3) PROHIBIDO incluir el nombre del estudiante o prefijos como "El estudiante", "La estudiante", "El alumno", "La alumna". ' +
      '4) Prohibido diagnósticos, etiquetas clínicas o juicios de valor. ' +
      '5) Estructura: una fortaleza principal + un aspecto a continuar fortaleciendo. ' +
      '6) Sin emojis, sin saltos de línea, sin comillas exteriores. ' +
      (triStr === '3' ? '7) Al ser 3er Trimestre (Cierre de Gestión), destaca los logros consolidados del año preescolar y su disposición positiva para la transición al siguiente nivel.' : '');
    var lineas = chunk.map(function(d) {
      return '- ID ' + d.uid + ' | Conducta ' + (d.conducta || '-') + '/100 | Criterio (' + triNombre + '): ' + (d.criterio || 'Buen desenvolvimiento formativo y participación en aula');
    });
    var user = 'Genera el texto de libreta para el ' + triNombre + ' (máx 280 caracteres, oración completa, SIN nombre del estudiante ni "El/La estudiante") para cada registro del lote. ' +
      'Devuelve JSON con el arreglo "libretas"; cada elemento con "id" (idéntico al ID recibido) y "texto".\nLOTE:\n' + lineas.join('\n');
    var schema = {
      type: 'OBJECT',
      properties: {
        libretas: {
          type: 'ARRAY',
          items: {
            type: 'OBJECT',
            properties: { id: { type: 'STRING' }, texto: { type: 'STRING' } },
            required: ['id', 'texto']
          }
        }
      },
      required: ['libretas']
    };
    try {
      var res = llamarGeminiAPI(sistema, user, schema, { temperature: 0.35, maxOutputTokens: 4096 });
      if (res && res.libretas) {
        res.libretas.forEach(function(r) {
          if (r && r.id) mapa[String(r.id).trim()] = String(r.texto || '');
        });
      }
    } catch (e) {
      Logger.log('Lote libretas falló en chunk ' + s + ' (' + triNombre + '): ' + e.message);
    }
  }
  return mapa;
}

/** Genera PDF + TXT con la 4.ª propuesta de libreta de todos los estudiantes del curso. */
function generarPDFLibretasMinisterio(curso, tri) {
  tri = String(tri || '1').replace(/[^123]/g, '') || '1';
  var userInfo = obtenerInfoUsuario();
  if (!userInfo.autenticado || userInfo.rol === 'PADRES') return { success: false, message: 'Permiso denegado.' };
  if (userInfo.rol === 'DOCENTE' && !docentePuedeAcceder(userInfo, curso)) return { success: false, message: 'Curso no autorizado.' };
  try {
    var estudiantes = getEstudiantesPorCurso(curso, tri);
    if (!estudiantes || !estudiantes.length) {
      // Si la hoja específica del trimestre no tiene lista propia, recuperar estudiantes de la nómina base (1T)
      var estBase = getEstudiantesPorCurso(curso, '1');
      if (estBase && estBase.length) {
        estudiantes = estBase;
      } else {
        var triNombreErr = tri === '2' ? '2do Trimestre' : (tri === '3' ? '3er Trimestre' : '1er Trimestre');
        return { success: false, message: 'No hay estudiantes registrados en el curso para el ' + triNombreErr + '.' };
      }
    }

    var filas = [];
    for (var i = 0; i < estudiantes.length; i++) {
      var d = getDatosHolisticos(curso, estudiantes[i].fila, tri);
      var nombreEst = (d && d.nombre) ? d.nombre : (estudiantes[i].nombre || '');
      var codEst = (d && d.cod) ? String(d.cod).trim() : (String(estudiantes[i].cod || '').trim());
      if (!nombreEst) continue;

      var critTexto = (d && d.criterio) ? _stripHtmlLibretas(d.criterio) : '';
      if (!critTexto && d && (d.conclusion || d.cosmos || d.comunidad || d.tierra || d.ciencia)) {
        critTexto = _stripHtmlLibretas(d.conclusion || [d.cosmos, d.comunidad, d.tierra, d.ciencia].filter(Boolean).join('. '));
      }
      critTexto = _limpiarPrefijoLibreta(critTexto, nombreEst);

      var uid = codEst ? codEst : ('EST_' + (i + 1) + '_F' + estudiantes[i].fila);
      filas.push({
        uid: uid,
        cod: codEst,
        nombre: nombreEst,
        conducta: (d && d.conductaNum) ? d.conductaNum : '',
        criterio: critTexto
      });
    }
    if (!filas.length) return { success: false, message: 'Sin datos de estudiantes en este trimestre.' };

    var mapaIA = _generarLoteLibretasIA(filas, tri);
    var triTextoLargo = tri === '2' ? '2DO TRIMESTRE' : (tri === '3' ? '3ER TRIMESTRE' : '1ER TRIMESTRE');
    var filasFinales = filas.map(function(f) {
      var t = mapaIA[f.uid] || '';
      var origen = 'IA';
      if (!t) {
        t = f.criterio;
        origen = 'RESPALDO';
      }
      t = _limpiarPrefijoLibreta(t, f.nombre);
      if (!t || t.trim() === '') {
        t = tri === '3'
          ? 'Demuestra un desarrollo armónico y consolidado al cierre de gestión, participando con entusiasmo en actividades pedagógicas y fortaleciendo su autonomía con excelente disposición para el siguiente nivel.'
          : (tri === '2'
            ? 'Evidencia avances formativos significativos en este 2do Trimestre, expresando sus ideas con claridad y fortaleciendo sus habilidades socioafectivas y de trabajo cooperativo en aula.'
            : 'Muestra una adaptación favorable y activa en el aula durante el 1er Trimestre, integrándose armónicamente con sus pares y desarrollando con entusiasmo sus capacidades iniciales.');
        origen = 'INSTITUCIONAL';
      }
      t = _truncar300(t);
      return { cod: f.cod, nombre: f.nombre, conducta: f.conducta, texto: t, chars: t.length, origen: origen };
    });

    var template = HtmlService.createTemplateFromFile('MaquetaLibretas');
    template.filas = filasFinales;
    template.curso = curso;
    template.tri = tri;
    template.trimestreTexto = triTextoLargo;
    template.fecha = formatearFecha(new Date());
    var html = template.evaluate().getContent();

    var base = 'Libretas_Ministerio_' + String(curso).replace(/[^a-zA-Z0-9]+/g, '_') + '_T' + tri;
    var carpeta = obtenerCarpetaInformes();
    var filePdf = carpeta.createFile(Utilities.newBlob(html, 'text/html').getAs('application/pdf').setName(base + '.pdf'));
    var txt = filasFinales.map(function(f) { return f.cod + ' | ' + f.nombre + '\n' + f.texto; }).join('\n\n');
    var fileTxt = carpeta.createFile(Utilities.newBlob(txt, 'text/plain').setName(base + '.txt'));
    try {
      filePdf.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      fileTxt.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (eSh) {
      try {
        filePdf.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
        fileTxt.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
      } catch (eSh2) {}
    }

    return {
      success: true,
      urlPdf: filePdf.getUrl(),
      urlTxt: fileTxt.getUrl(),
      cantidad: filasFinales.length,
      curso: curso,
      tri: tri,
      trimestreTexto: triTextoLargo
    };
  } catch (e) {
    Logger.log('Error libretas: ' + e.toString());
    return { success: false, message: e.toString() };
  }
}

// ============================================================================
// FIN DEL ARCHIVO Código.gs (PARTE 3 de 3)
// ============================================================================

// ============================================================================
// 14. ENDPOINTS DE PERSONALIZACIÓN DE INDICADORES EN ANALÍTICA (DIRECCIÓN / ADMIN)
// ============================================================================

/**
 * Guarda la selección predeterminada de indicadores para estadísticas de un curso/trimestre.
 * Exclusivo para ADMIN y DIRECCION.
 */
function guardarPresetAnaliticaInstitucional(curso, tri, indices) {
  var userInfo = obtenerInfoUsuario();
  if (!esAdminODireccion(userInfo)) {
    return { success: false, message: 'Solo Administradores y Dirección pueden guardar presets de analítica.' };
  }
  try {
    var key = 'PRESET_ANALYTICS_' + normalizarCurso(curso).replace(/\s+/g, '_') + '_' + String(tri || 'anual').toUpperCase();
    var val = JSON.stringify(indices || []);
    PropertiesService.getScriptProperties().setProperty(key, val);
    return { success: true, message: 'Configuración predeterminada guardada exitosamente.', key: key, count: (indices || []).length };
  } catch(e) {
    return { success: false, message: 'Error guardando configuración: ' + e.toString() };
  }
}

/**
 * Obtiene la selección predeterminada institucional de indicadores para un curso/trimestre.
 */
function obtenerPresetAnaliticaInstitucional(curso, tri) {
  try {
    var key = 'PRESET_ANALYTICS_' + normalizarCurso(curso).replace(/\s+/g, '_') + '_' + String(tri || 'anual').toUpperCase();
    var val = PropertiesService.getScriptProperties().getProperty(key);
    if (!val) return { success: true, indices: null };
    return { success: true, indices: JSON.parse(val) };
  } catch(e) {
    return { success: true, indices: null };
  }
}

/**
 * Menú manual para que Directivos/Admins puedan sanear validaciones en todas las hojas.
 */
function menuSanearValidacionesHojas() {
  var cache = CacheService.getScriptCache();
  if (cache) cache.remove('cb_estructura_v2_ok');
  return actualizarEstructuraHojas(false);
}
