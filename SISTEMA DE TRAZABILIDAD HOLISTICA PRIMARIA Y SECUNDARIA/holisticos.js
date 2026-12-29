/**
 * ============================================================================
 * SISTEMA DE MAPEO DE INFORMES HOLÍSTICOS - CBSC 2026
 * Versión: 2.0 PRO - Sincronización Inteligente con Menú Personalizado
 * 
 * Características:
 *   ✅ Sincronización inteligente (detecta cambios, nuevos y eliminados)
 *   ✅ Deduplicación automática por ID de Drive
 *   ✅ Extracción de año del nombre del archivo
 *   ✅ Validación robusta de códigos de estudiante
 *   ✅ Búsqueda recursiva en subcarpetas (hasta 3 niveles)
 *   ✅ Columna de estado para auditoría (NUEVO, ACTUALIZADO, ELIMINADO)
 *   ✅ Funciones de mantenimiento y limpieza
 *   ✅ Menú personalizado en Google Sheets
 *   ✅ Escritura masiva para máximo rendimiento
 * ============================================================================
 */

// ==========================================================
// 🎯 MENÚ PERSONALIZADO (Se ejecuta al abrir la hoja)
// ==========================================================

/**
 * Crea un menú personalizado en la hoja de cálculo para facilitar
 * el uso de las funciones de mapeo y mantenimiento.
 * Se ejecuta automáticamente al abrir la hoja.
 */
// onOpen unificado en Código.js

// ==========================================================
// 🎯 FUNCIÓN PRINCIPAL: MAPEO COMPLETO
// ==========================================================

/**
 * Escanea las carpetas de Drive y mapea todos los informes holísticos.
 * Pregunta al usuario si desea reemplazar todo o sincronizar incrementalmente.
 */
function mapearInformesHolisticos() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const idCarpetaRaiz = 'TU_GOOGLE_ID_AQUI'; // ID de tu carpeta raíz

  // 1. Preparar la pestaña
  let hoja = ss.getSheetByName('ENLACES_HOLISTICOS');
  if (!hoja) {
    hoja = ss.insertSheet('ENLACES_HOLISTICOS');
  }

  // 2. Preguntar modo de operación
  const respuesta = ui.alert(
    '🔄 Modo de Actualización',
    'Selecciona cómo deseas actualizar los registros:\n\n' +
    '• SÍ (Reemplazar todo): Borrará todos los registros y creará un nuevo índice desde cero.\n' +
    '• NO (Sincronización inteligente): Detectará archivos nuevos, modificados y eliminados, actualizando solo lo necesario.\n' +
    '• CANCELAR: Aborta la operación.',
    ui.ButtonSet.YES_NO_CANCEL
  );

  if (respuesta === ui.Button.CANCEL) {
    ui.alert('❌ Operación cancelada por el usuario.');
    return;
  }

  const modoCompleto = (respuesta === ui.Button.YES);

  // 3. Limpiar si es modo completo
  if (modoCompleto) {
    hoja.clear();
  }

  // 4. Configurar encabezados si la hoja está vacía
  if (hoja.getLastRow() === 0) {
    const encabezado = [
      'TURNO', 'CURSO', 'AÑO', 'CÓDIGO ESTUDIANTE', 'NOMBRE ESTUDIANTE',
      'NOMBRE DEL ARCHIVO', 'ENLACE AL INFORME', 'ID DRIVE',
      'FECHA MAPEO', 'ESTADO'
    ];
    hoja.getRange(1, 1, 1, encabezado.length).setValues([encabezado])
      .setBackground('#0A2540').setFontColor('#ffffff').setFontWeight('bold');
    hoja.setFrozenRows(1);
    hoja.autoResizeColumns(1, encabezado.length);
  }

  ss.toast("🔍 Iniciando escaneo de carpetas de Drive...", "SISTEMA CBSC", 5);

  try {
    const carpetaRaiz = DriveApp.getFolderById(idCarpetaRaiz);
    const datosEscaneados = escanearCarpetasRecursivo(carpetaRaiz, ss);

    if (datosEscaneados.archivos.length === 0) {
      ui.alert("⚠️ No se encontraron archivos PDF válidos.\n\nVerifica:\n• Que la carpeta raíz es correcta\n• Que los archivos tienen el formato esperado\n• Que tienes permisos de lectura");
      return;
    }

    // 5. Procesar según el modo elegido
    let resultado;
    if (modoCompleto) {
      resultado = volcarDatosCompleto(hoja, datosEscaneados.archivos);
    } else {
      resultado = sincronizarInteligente(hoja, datosEscaneados.archivos);
    }

    // 6. Mostrar resumen
    mostrarResumen(ui, resultado, datosEscaneados.errores);

  } catch (e) {
    console.error('Error crítico en mapearInformesHolisticos:', e);
    ui.alert("❌ Error de acceso:\n\n" + e.message + "\n\nVerifica que tienes permisos sobre la carpeta de Drive.");
  }
}

// ==========================================================
// 🔄 SINCRONIZACIÓN INTELIGENTE
// ==========================================================

/**
 * Sincroniza la hoja con los archivos de Drive de forma inteligente:
 * - Detecta archivos nuevos (los añade)
 * - Detecta archivos modificados (los actualiza)
 * - Detecta archivos eliminados de Drive (los marca como "ELIMINADO")
 */
function sincronizarInteligente(hoja, archivosEscaneados) {
  const data = hoja.getDataRange().getValues();
  const headers = data[0];
  const idxIdDrive = headers.indexOf('ID DRIVE');
  const idxEstado = headers.indexOf('ESTADO');
  const idxFecha = headers.indexOf('FECHA MAPEO');

  if (idxIdDrive === -1) {
    throw new Error("No se encontró la columna 'ID DRIVE' en la hoja.");
  }

  // Crear mapa de archivos existentes en la hoja (por ID de Drive)
  const mapaExistentes = new Map();
  for (let i = 1; i < data.length; i++) {
    const idDrive = data[i][idxIdDrive];
    if (idDrive) {
      mapaExistentes.set(idDrive.toString(), { fila: i + 1, data: data[i] });
    }
  }

  // Crear mapa de archivos escaneados (por ID de Drive)
  const mapaEscaneados = new Map();
  archivosEscaneados.forEach(arr => {
    const idDrive = arr[7]; // Columna ID DRIVE
    mapaEscaneados.set(idDrive.toString(), arr);
  });

  let nuevos = 0, actualizados = 0, eliminados = 0, sinCambios = 0;
  const filasAAgregar = [];
  const filasAActualizar = [];
  const fechaActual = new Date();

  // Detectar nuevos y actualizados
  mapaEscaneados.forEach((arrEscaneado, idDrive) => {
    if (mapaExistentes.has(idDrive)) {
      // Existe: verificar si cambió
      const existente = mapaExistentes.get(idDrive);
      const nombreAnterior = existente.data[5]; // NOMBRE DEL ARCHIVO
      const nombreNuevo = arrEscaneado[5];

      if (nombreAnterior !== nombreNuevo || existente.data[idxEstado] === 'ELIMINADO') {
        // Modificado o recuperado: actualizar
        const filaActualizada = [...arrEscaneado];
        filaActualizada[idxFecha] = fechaActual;
        filaActualizada[idxEstado] = 'ACTUALIZADO';
        filasAActualizar.push({ fila: existente.fila, data: filaActualizada });
        actualizados++;
      } else {
        sinCambios++;
      }
    } else {
      // Nuevo: agregar
      const filaNueva = [...arrEscaneado];
      filaNueva[idxFecha] = fechaActual;
      filaNueva[idxEstado] = 'NUEVO';
      filasAAgregar.push(filaNueva);
      nuevos++;
    }
  });

  // Detectar eliminados (en la hoja pero no en Drive)
  mapaExistentes.forEach((existente, idDrive) => {
    if (!mapaEscaneados.has(idDrive)) {
      if (existente.data[idxEstado] !== 'ELIMINADO') {
        const filaMarcada = [...existente.data];
        filaMarcada[idxEstado] = 'ELIMINADO';
        filaMarcada[idxFecha] = fechaActual;
        filasAActualizar.push({ fila: existente.fila, data: filaMarcada });
        eliminados++;
      }
    }
  });

  // Ejecutar actualizaciones
  filasAActualizar.forEach(item => {
    hoja.getRange(item.fila, 1, 1, item.data.length).setValues([item.data]);
  });

  // Ejecutar inserciones
  if (filasAAgregar.length > 0) {
    const ultimaFila = hoja.getLastRow();
    hoja.getRange(ultimaFila + 1, 1, filasAAgregar.length, filasAAgregar[0].length)
      .setValues(filasAAgregar);
  }

  return { nuevos, actualizados, eliminados, sinCambios, total: archivosEscaneados.length };
}

// ==========================================================
// 💾 VOLCADO COMPLETO (REEMPLAZAR TODO)
// ==========================================================

/**
 * Borra todo el contenido (excepto encabezados) y vuelca los datos escaneados.
 */
function volcarDatosCompleto(hoja, archivos) {
  const ultimaFila = hoja.getLastRow();
  if (ultimaFila > 1) {
    hoja.getRange(2, 1, ultimaFila - 1, hoja.getLastColumn()).clearContent();
  }

  const fechaActual = new Date();
  const idxEstado = hoja.getRange(1, 10).getValue() ? 9 : -1; // Columna ESTADO

  // Agregar fecha y estado a cada fila
  const filasConMeta = archivos.map(arr => {
    const fila = [...arr];
    fila[8] = fechaActual; // FECHA MAPEO
    fila[9] = 'NUEVO';     // ESTADO
    return fila;
  });

  if (filasConMeta.length > 0) {
    hoja.getRange(2, 1, filasConMeta.length, filasConMeta[0].length)
      .setValues(filasConMeta);
    hoja.autoResizeColumns(1, filasConMeta[0].length);
  }

  return {
    nuevos: filasConMeta.length,
    actualizados: 0,
    eliminados: 0,
    sinCambios: 0,
    total: filasConMeta.length
  };
}

// ==========================================================
// 🔍 ESCANEO RECURSIVO DE CARPETAS
// ==========================================================

/**
 * Escanea recursivamente las carpetas de Drive y extrae metadatos de los PDFs.
 * @param {Folder} carpeta - Carpeta raíz a escanear
 * @param {Spreadsheet} ss - Hoja de cálculo activa (para toasts)
 * @return {Object} { archivos: Array, errores: Array }
 */
function escanearCarpetasRecursivo(carpeta, ss) {
  const archivos = [];
  const errores = [];
  let totalProcesados = 0;

  function escanearNivel(carpetaActual, nivel, contexto) {
    const nombreCarpeta = carpetaActual.getName();

    // Mostrar progreso
    if (nivel <= 2) {
      const prefijo = nivel === 1 ? '📂 Turno' : '📁 Curso';
      ss.toast(`${prefijo}: ${nombreCarpeta}`, "SISTEMA CBSC", 2);
    }

    // Procesar archivos PDF de esta carpeta
    const pdfs = carpetaActual.getFilesByType(MimeType.PDF);
    while (pdfs.hasNext()) {
      const archivo = pdfs.next();
      totalProcesados++;
      const resultado = procesarArchivo(archivo, contexto, nivel);

      if (resultado.exito) {
        archivos.push(resultado.data);
      } else {
        errores.push(resultado.error);
      }
    }

    // Recursión a subcarpetas (solo hasta nivel 3 para evitar escaneos infinitos)
    if (nivel < 3) {
      const subcarpetas = carpetaActual.getFolders();
      while (subcarpetas.hasNext()) {
        const sub = subcarpetas.next();
        const nuevoContexto = { ...contexto };

        if (nivel === 1) {
          nuevoContexto.turno = nombreCarpeta;
          nuevoContexto.curso = sub.getName();
        } else if (nivel === 2) {
          nuevoContexto.curso = nombreCarpeta;
        }

        escanearNivel(sub, nivel + 1, nuevoContexto);
      }
    }
  }

  // Iniciar escaneo desde la raíz (nivel 0)
  const subcarpetas = carpeta.getFolders();
  while (subcarpetas.hasNext()) {
    const turno = subcarpetas.next();
    escanearNivel(turno, 1, { turno: turno.getName(), curso: '' });
  }

  console.log(`✅ Escaneo completado: ${totalProcesados} archivos procesados, ${archivos.length} válidos, ${errores.length} errores.`);
  return { archivos, errores };
}

/**
 * Procesa un archivo individual y extrae sus metadatos.
 * @param {File} archivo - Archivo de Drive
 * @param {Object} contexto - { turno, curso }
 * @param {number} nivel - Nivel de profundidad en la estructura
 * @return {Object} { exito: boolean, data?: Array, error?: string }
 */
function procesarArchivo(archivo, contexto, nivel) {
  const nombreArchivo = archivo.getName();

  try {
    // Formato esperado: PRIM_1A_TM-26-EST-DEMO-01-INF_HOLISTICO-V1
    const partes = nombreArchivo.split('-');

    if (partes.length < 4) {
      return {
        exito: false,
        error: `⚠️ Formato inválido: ${nombreArchivo} (menos de 4 partes separadas por guiones)`
      };
    }

    // Extraer año (parte[1])
    const anioRaw = partes[1] ? partes[1].trim() : "";
    const anio = anioRaw.length === 2 ? '20' + anioRaw : anioRaw;

    // Extraer código (parte[2])
    const codigo = partes[2] ? partes[2].trim() : "";
    if (!codigo || codigo.length < 3) {
      return {
        exito: false,
        error: `⚠️ Código inválido o muy corto en: ${nombreArchivo}`
      };
    }

    // Validar que el código sea mayormente numérico
    if (!/^\d+$/.test(codigo) && !/^\d+[A-Z]?$/.test(codigo)) {
      return {
        exito: false,
        error: `⚠️ Código no numérico en: ${nombreArchivo} (código: ${codigo})`
      };
    }

    // Extraer nombre del estudiante (parte[3])
    const nombreEstRaw = partes[3] ? partes[3].trim() : "";
    const nombreEst = nombreEstRaw.replace(/_/g, " ").trim();

    if (!nombreEst || nombreEst.length < 3) {
      return {
        exito: false,
        error: `⚠️ Nombre de estudiante inválido en: ${nombreArchivo}`
      };
    }

    // Determinar turno y curso
    let turno = contexto.turno || 'SIN TURNO';
    let curso = contexto.curso || 'SIN CURSO';

    // Si el archivo está en la raíz (nivel 0), intentar extraer del nombre
    if (nivel === 0 && partes[0]) {
      const parte0 = partes[0].trim();
      const matchCurso = parte0.match(/([A-Z]+\s*\d+[A-Z]?)/i);
      if (matchCurso) curso = matchCurso[1];
      if (parte0.toUpperCase().includes('TM')) turno = 'MAÑANA';
      else if (parte0.toUpperCase().includes('TT')) turno = 'TARDE';
    }

    return {
      exito: true,
      data: [
        turno,
        curso,
        anio,
        codigo,
        nombreEst,
        nombreArchivo,
        archivo.getUrl(),
        archivo.getId()
        // Las columnas FECHA MAPEO y ESTADO se agregan en las funciones de volcado
      ]
    };

  } catch (e) {
    return {
      exito: false,
      error: `❌ Error procesando ${nombreArchivo}: ${e.message}`
    };
  }
}

// ==========================================================
// 📊 MOSTRAR RESUMEN
// ==========================================================

/**
 * Muestra un resumen visual de la operación al usuario.
 */
function mostrarResumen(ui, resultado, errores) {
  let mensaje = `✅ Operación Completada\n\n`;
  mensaje += `📊 Resumen:\n`;
  mensaje += `   • Nuevos: ${resultado.nuevos}\n`;
  mensaje += `   • Actualizados: ${resultado.actualizados}\n`;
  mensaje += `   • Eliminados de Drive: ${resultado.eliminados}\n`;
  mensaje += `   • Sin cambios: ${resultado.sinCambios}\n`;
  mensaje += `   • Total procesados: ${resultado.total}\n`;

  if (errores && errores.length > 0) {
    mensaje += `\n⚠️ Errores detectados (${errores.length}):\n`;
    errores.slice(0, 5).forEach(err => mensaje += `   • ${err}\n`);
    if (errores.length > 5) {
      mensaje += `   • ... y ${errores.length - 5} más (ver consola de Apps Script)`;
    }
    console.warn('=== ERRORES DETECTADOS ===');
    errores.forEach(err => console.warn(err));
  }

  ui.alert(mensaje);
}

// ==========================================================
// 🧹 FUNCIONES DE MANTENIMIENTO
// ==========================================================

/**
 * Limpia completamente la hoja de enlaces holísticos, dejando solo los encabezados.
 */
function limpiarEnlacesHolisticos() {
  const ui = SpreadsheetApp.getUi();
  const respuesta = ui.alert(
    '⚠️ Confirmar Limpieza Total',
    '¿Estás seguro de que deseas borrar TODOS los registros de informes holísticos?\n\nEsta acción NO se puede deshacer.',
    ui.ButtonSet.YES_NO
  );

  if (respuesta !== ui.Button.YES) return;

  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const hoja = ss.getSheetByName('ENLACES_HOLISTICOS');

  if (!hoja) {
    ui.alert('⚠️ No se encontró la hoja ENLACES_HOLISTICOS.');
    return;
  }

  hoja.clear();
  const encabezado = [
    'TURNO', 'CURSO', 'AÑO', 'CÓDIGO ESTUDIANTE', 'NOMBRE ESTUDIANTE',
    'NOMBRE DEL ARCHIVO', 'ENLACE AL INFORME', 'ID DRIVE',
    'FECHA MAPEO', 'ESTADO'
  ];
  hoja.getRange(1, 1, 1, encabezado.length).setValues([encabezado])
    .setBackground('#0A2540').setFontColor('#ffffff').setFontWeight('bold');
  hoja.setFrozenRows(1);
  hoja.autoResizeColumns(1, encabezado.length);

  ui.alert('✅ Hoja limpiada correctamente. Lista para un nuevo mapeo.');
}

/**
 * Elimina las filas marcadas como "ELIMINADO" (archivos que ya no existen en Drive).
 */
function eliminarFilasEliminadas() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const hoja = ss.getSheetByName('ENLACES_HOLISTICOS');

  if (!hoja) {
    ui.alert('⚠️ No se encontró la hoja ENLACES_HOLISTICOS.');
    return;
  }

  const data = hoja.getDataRange().getValues();
  const headers = data[0];
  const idxEstado = headers.indexOf('ESTADO');

  if (idxEstado === -1) {
    ui.alert('⚠️ No se encontró la columna ESTADO en la hoja.');
    return;
  }

  // Filtrar filas a eliminar (de abajo hacia arriba para no afectar índices)
  const filasAEliminar = [];
  for (let i = data.length - 1; i >= 1; i--) {
    if (data[i][idxEstado] === 'ELIMINADO') {
      filasAEliminar.push(i + 1);
    }
  }

  if (filasAEliminar.length === 0) {
    ui.alert('✅ No hay filas marcadas como ELIMINADO.');
    return;
  }

  const confirmacion = ui.alert(
    'Confirmar eliminación',
    `Se eliminarán ${filasAEliminar.length} filas marcadas como ELIMINADO.\n\n¿Deseas continuar?`,
    ui.ButtonSet.YES_NO
  );

  if (confirmacion !== ui.Button.YES) return;

  filasAEliminar.forEach(fila => {
    hoja.deleteRow(fila);
  });

  ui.alert(`✅ ${filasAEliminar.length} filas eliminadas correctamente.`);
}

/**
 * Detecta y elimina duplicados en la hoja (archivos con el mismo ID de Drive).
 * Conserva la fila más reciente (por FECHA MAPEO).
 */
function eliminarDuplicados() {
  const ui = SpreadsheetApp.getUi();
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const hoja = ss.getSheetByName('ENLACES_HOLISTICOS');

  if (!hoja) {
    ui.alert('⚠️ No se encontró la hoja ENLACES_HOLISTICOS.');
    return;
  }

  const data = hoja.getDataRange().getValues();
  const headers = data[0];
  const idxIdDrive = headers.indexOf('ID DRIVE');
  const idxFecha = headers.indexOf('FECHA MAPEO');

  if (idxIdDrive === -1 || idxFecha === -1) {
    ui.alert('⚠️ Faltan columnas ID DRIVE o FECHA MAPEO.');
    return;
  }

  // Agrupar por ID de Drive
  const grupos = new Map();
  for (let i = 1; i < data.length; i++) {
    const idDrive = data[i][idxIdDrive].toString();
    if (!grupos.has(idDrive)) {
      grupos.set(idDrive, []);
    }
    grupos.get(idDrive).push({ fila: i + 1, fecha: data[i][idxFecha] });
  }

  // Identificar duplicados (conservar el más reciente)
  const filasAEliminar = [];
  grupos.forEach((filasGrupo) => {
    if (filasGrupo.length > 1) {
      // Ordenar por fecha descendente
      filasGrupo.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
      // Eliminar todos excepto el primero (el más reciente)
      for (let i = 1; i < filasGrupo.length; i++) {
        filasAEliminar.push(filasGrupo[i].fila);
      }
    }
  });

  if (filasAEliminar.length === 0) {
    ui.alert('✅ No se encontraron duplicados.');
    return;
  }

  // Ordenar de mayor a menor para eliminar sin afectar índices
  filasAEliminar.sort((a, b) => b - a);

  const confirmacion = ui.alert(
    'Confirmar eliminación de duplicados',
    `Se eliminarán ${filasAEliminar.length} filas duplicadas.\nSe conservará la versión más reciente de cada archivo.\n\n¿Deseas continuar?`,
    ui.ButtonSet.YES_NO
  );

  if (confirmacion !== ui.Button.YES) return;

  filasAEliminar.forEach(fila => {
    hoja.deleteRow(fila);
  });

  ui.alert(`✅ ${filasAEliminar.length} filas duplicadas eliminadas.`);
}

/**
 * ⚡ FUNCIÓN DE MANTENIMIENTO COMPLETO:
 * 1. Sincroniza con Drive (detecta nuevos, modificados, eliminados)
 * 2. Elimina filas marcadas como ELIMINADO
 * 3. Elimina duplicados
 *
 * Ideal para ejecutar al final de cada trimestre.
 */
function mantenimientoCompleto() {
  const ui = SpreadsheetApp.getUi();
  const confirmacion = ui.alert(
    '🛠️ Mantenimiento Completo',
    'Esta operación realizará:\n\n' +
    '1. Sincronización inteligente con Drive\n' +
    '2. Eliminación de archivos marcados como ELIMINADO\n' +
    '3. Eliminación de duplicados\n\n' +
    '¿Deseas continuar?',
    ui.ButtonSet.YES_NO
  );

  if (confirmacion !== ui.Button.YES) return;

  // Paso 1: Sincronizar
  mapearInformesHolisticos();

  // Paso 2: Eliminar filas eliminadas
  eliminarFilasEliminadas();

  // Paso 3: Eliminar duplicados
  eliminarDuplicados();

  ui.alert('✅ Mantenimiento completo finalizado.');
}
