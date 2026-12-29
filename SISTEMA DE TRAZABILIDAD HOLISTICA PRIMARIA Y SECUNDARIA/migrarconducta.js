/**
 * ============================================================================
 * 🔄 MIGRAR CONDUCTA 2DO TRIMESTRE (Secundaria)
 * Lee la columna "Conducta 2do T" de Holistico_Sec_MAÑANA y Holistico_Sec_TARDE
 * y la registra en SEGUIMIENTO_CONDUCTA con trimestre=2 y fecha de hoy.
 * 
 * ⚠️ Ejecutar UNA VEZ desde el editor (▶️). No afecta registros de otros trimestres.
 * Si ya existe un registro para el mismo alumno+trimestre, lo ACTUALIZA.
 * ============================================================================
 */
function migrarConductaSecundaria2T() {
  var ss = getSS();
  var hoy = new Date();
  var trimestre = 2;
  var hojas = ["Holistico_Sec_MAÑANA", "Holistico_Sec_TARDE"];
  var registros = []; // {id, curso, nombre, puntaje}

  // ─── PASO 1: Leer conducta de ambas hojas holísticas ───
  hojas.forEach(function(nombreHoja) {
    var sh = ss.getSheetByName(nombreHoja);
    if (!sh) { console.log("⚠️ No se encontró la hoja: " + nombreHoja); return; }

    var data = sh.getDataRange().getValues();
    var headerMap = null;
    var idxCodigo = -1, idxApellidos = -1, idxNombres = -1, idxConducta = -1, idxCurso = -1;

    for (var i = 0; i < data.length; i++) {
      var row = data[i];
      var keys = row.map(function(c) { return normKey(c); });

      // Detectar filas de encabezado (pueden repetirse dentro de la hoja)
      if (keys.indexOf("CODIGO") !== -1 && keys.indexOf("APELLIDOS") !== -1 &&
          (keys.indexOf("CONDUCTA2DOT") !== -1 || keys.indexOf("CONDUCTA2DOT") !== -1)) {
        idxCodigo = keys.indexOf("CODIGO");
        idxApellidos = keys.indexOf("APELLIDOS");
        idxNombres = keys.indexOf("NOMBRES") !== -1 ? keys.indexOf("NOMBRES") : keys.indexOf("NOMBRE");
        idxCurso = keys.indexOf("CURSO");
        // Buscar la columna de conducta con flexibilidad
        for (var k = 0; k < keys.length; k++) {
          if (keys[k].indexOf("CONDUCTA") !== -1 && keys[k].indexOf("2") !== -1) {
            idxConducta = k; break;
          }
        }
        continue; // Saltar la fila de encabezado
      }

      // Si no tenemos encabezados aún, saltar
      if (idxCodigo === -1 || idxConducta === -1) continue;

      // Saltar filas vacías
      var codigo = safeStr(row[idxCodigo]);
      if (!codigo || codigo.length < 3) continue;

      // Saltar si el código no es numérico (es otra fila de encabezado)
      if (!/^\d+$/.test(codigo.replace(/\s/g, ""))) continue;

      var apellidos = safeStr(row[idxApellidos]);
      var nombres = idxNombres !== -1 ? safeStr(row[idxNombres]) : "";
      var curso = idxCurso !== -1 ? safeStr(row[idxCurso]) : "";
      var puntaje = parseNum(row[idxConducta]);

      // Solo registrar si hay puntaje válido (número entre 30 y 100)
      if (isNaN(puntaje) || puntaje < 30 || puntaje > 100) continue;

      var nombreCompleto = (apellidos + " " + nombres).trim();

      registros.push({
        id: codigo.trim(),
        curso: curso,
        nombre: nombreCompleto,
        puntaje: puntaje
      });
    }

    console.log("✅ " + nombreHoja + ": " + registros.length + " registros acumulados.");
  });

  if (registros.length === 0) {
    console.log("❌ No se encontraron registros de conducta válidos.");
    return;
  }

  // ─── PASO 2: Preparar hoja SEGUIMIENTO_CONDUCTA ───
  var shCond = ss.getSheetByName(NOMBRE_PESTANA_CONDUCTA);
  var hdCond = ["ID_ALUMNO", "CURSO", "NOMBRE", "TRIMESTRE", "PUNTAJE", "ETIQUETAS", "FECHA_REGISTRO"];

  if (!shCond) {
    shCond = ss.insertSheet(NOMBRE_PESTANA_CONDUCTA);
    shCond.appendRow(hdCond);
    formatoEncabezado(shCond, hdCond.length);
    console.log("📋 Hoja SEGUIMIENTO_CONDUCTA creada.");
  }

  // ─── PASO 3: Leer registros existentes para detectar duplicados ───
  var dataCond = shCond.getDataRange().getValues();
  var existentes = {}; // "idAlumno_trimestre" → fila (1-based)

  for (var j = 1; j < dataCond.length; j++) {
    var idExist = safeStr(dataCond[j][0]);
    var trimExist = parseInt(dataCond[j][3], 10);
    if (idExist && !isNaN(trimExist)) {
      existentes[idExist + "_" + trimExist] = j + 1; // fila 1-based
    }
  }

  // ─── PASO 4: Escribir registros (actualizar existentes o agregar nuevos) ───
  var nuevos = 0, actualizados = 0, omitidos = 0;
  var filasNuevas = [];

  registros.forEach(function(r) {
    var clave = r.id + "_" + trimestre;
    var fila = [r.id, r.curso, r.nombre, trimestre, r.puntaje, "Migrado desde Holístico Sec.", hoy];

    if (existentes[clave]) {
      // Ya existe → actualizar en su lugar
      shCond.getRange(existentes[clave], 1, 1, fila.length).setValues([fila]);
      actualizados++;
    } else {
      // Nuevo → agregar al final
      filasNuevas.push(fila);
      nuevos++;
    }
  });

  // Escritura masiva de filas nuevas (más eficiente)
  if (filasNuevas.length > 0) {
    var ultima = shCond.getLastRow();
    shCond.getRange(ultima + 1, 1, filasNuevas.length, filasNuevas[0].length).setValues(filasNuevas);
  }

  // ─── PASO 5: Reporte final ───
  var resumen = [
    "═══════════════════════════════════════",
    "✅ MIGRACIÓN DE CONDUCTA 2do TRIMESTRE",
    "═══════════════════════════════════════",
    "📊 Total leídos:    " + registros.length,
    "🆕 Nuevos:          " + nuevos,
    "🔄 Actualizados:    " + actualizados,
    "📅 Fecha registro:  " + Utilities.formatDate(hoy, Session.getScriptTimeZone(), "dd/MM/yyyy HH:mm"),
    "═══════════════════════════════════════"
  ].join("\n");

  console.log(resumen);

  // Mostrar primeros 5 registros como verificación
  console.log("\n📋 Primeros 5 registros procesados:");
  registros.slice(0, 5).forEach(function(r, i) {
    console.log("  " + (i + 1) + ") " + r.id + " | " + r.nombre + " | " + r.curso + " | Conducta: " + r.puntaje);
  });
}