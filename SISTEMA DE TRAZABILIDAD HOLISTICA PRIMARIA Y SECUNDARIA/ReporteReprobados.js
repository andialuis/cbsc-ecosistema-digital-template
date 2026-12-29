/**
 * ============================================================================
 * CBSC - MOTOR DE REPORTE: ESTUDIANTES CON NOTAS < 51 Y CONDUCTA
 * Trasmite notas 1T, 2T y Conducta directamente a una Hoja de Cálculo
 * Soporta filtros interactivos por Curso, Nivel y Turno
 * ============================================================================
 */

function esCurso5toO6to(c) {
  if (!c) return false;
  var s = c.toString().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (/\b(1RO|1ER|1°|PRIMERO|2DO|2°|SEGUNDO|3RO|3ER|3°|TERCERO|4TO|4°|CUARTO)\b/i.test(s)) return false;
  var tiene5 = /\b(5TO|5TO\.|5°|5RO|QUINTO)\b/i.test(s) || 
               /5\s*(DE|TO|°)?\s*(PRIMARIA|SECUNDARIA|PRI|SEC)/i.test(s) || 
               /(PRIMARIA|SECUNDARIA|PRI|SEC)\s*5/i.test(s) || 
               /\b(PRI|SEC)_5/i.test(s) || 
               /\b5[A-Z]?\b/i.test(s);
  var tiene6 = /\b(6TO|6TO\.|6°|SEXTO)\b/i.test(s) || 
               /6\s*(DE|TO|°)?\s*(PRIMARIA|SECUNDARIA|PRI|SEC)/i.test(s) || 
               /(PRIMARIA|SECUNDARIA|PRI|SEC)\s*6/i.test(s) || 
               /\b(PRI|SEC)_6/i.test(s) || 
               /\b6[A-Z]?\b/i.test(s);
  return tiene5 || tiene6;
}

function esCursoGradoEspecifico(cursoStr, grado) {
  if (!cursoStr || !grado) return false;
  var s = cursoStr.toString().toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  if (grado === "5TO") {
    return /\b(5TO|5TO\.|5°|5RO|QUINTO)\b/i.test(s) || /5\s*(DE|TO|°)?\s*(PRIMARIA|SECUNDARIA|PRI|SEC)/i.test(s) || /(PRIMARIA|SECUNDARIA|PRI|SEC)\s*5/i.test(s) || /\b(PRI|SEC)_5/i.test(s) || /\b5[A-Z]?\b/i.test(s);
  }
  if (grado === "6TO") {
    return /\b(6TO|6TO\.|6°|SEXTO)\b/i.test(s) || /6\s*(DE|TO|°)?\s*(PRIMARIA|SECUNDARIA|PRI|SEC)/i.test(s) || /(PRIMARIA|SECUNDARIA|PRI|SEC)\s*6/i.test(s) || /\b(PRI|SEC)_6/i.test(s) || /\b6[A-Z]?\b/i.test(s);
  }
  return true;
}

function resolverNivelYTurno(cursoStr) {
  var s = String(cursoStr || "").toUpperCase();
  var nivel = "SECUNDARIA";
  if (s.indexOf("PRIM") !== -1) nivel = "PRIMARIA";
  else if (s.indexOf("SEC") !== -1) nivel = "SECUNDARIA";
  else if (s.indexOf("INI") !== -1) nivel = "INICIAL";
  
  var turno = "—";
  if (s.indexOf("TM") !== -1 || s.indexOf("MANANA") !== -1 || s.indexOf("MAÑANA") !== -1) turno = "TM";
  else if (s.indexOf("TT") !== -1 || s.indexOf("TARDE") !== -1) turno = "TT";

  return { nivel: nivel, turno: turno };
}

/**
 * Obtiene el catálogo completo de todos los estudiantes desde múltiples fuentes locales y nube.
 */
function obtenerCatalogoCompletoEstudiantes(ss) {
  var mapa = {}; // idAlu -> { idAlu, nombre, curso, nivel, turno }

  function agregar(id, nom, cur) {
    var cod = String(id || "").replace(/\s+/g, "").trim();
    if (!cod) return;
    var cStr = String(cur || "").trim();
    var nStr = String(nom || "").trim();
    if (!cStr) return;

    if (!mapa[cod]) {
      var nt = resolverNivelYTurno(cStr);
      mapa[cod] = {
        idAlu: cod,
        nombre: nStr,
        curso: cStr,
        nivel: nt.nivel,
        turno: nt.turno
      };
    } else {
      if (!mapa[cod].curso && cStr) {
        mapa[cod].curso = cStr;
        var nt2 = resolverNivelYTurno(cStr);
        mapa[cod].nivel = nt2.nivel;
        mapa[cod].turno = nt2.turno;
      }
      if ((!mapa[cod].nombre || mapa[cod].nombre.length < nStr.length) && nStr) {
        mapa[cod].nombre = nStr;
      }
    }
  }

  // 1. PROMEDIOS_CALCULADOS
  try {
    var shProm = ss.getSheetByName(NOMBRE_PESTANA_PROMEDIOS);
    if (shProm && shProm.getLastRow() > 1) {
      var dProm = shProm.getDataRange().getValues();
      var hProm = mapHeaders(dProm[0]);
      for (var p = 1; p < dProm.length; p++) {
        var rP = dProm[p];
        agregar(getVal(rP, hProm, ["COD_ALU","CODIGO","ID","CODALU"]), getVal(rP, hProm, ["NOMBRE","ESTUDIANTE","NOMBRES"]), getVal(rP, hProm, ["CURSO","GRADO"]));
      }
    }
  } catch (eP) {}

  // 2. SEGUIMIENTO_CONDUCTA
  try {
    var shCond = ss.getSheetByName(NOMBRE_PESTANA_CONDUCTA);
    if (shCond && shCond.getLastRow() > 1) {
      var dCond = shCond.getDataRange().getValues();
      var hCond = mapHeaders(dCond[0]);
      for (var c = 1; c < dCond.length; c++) {
        var rC = dCond[c];
        agregar(getVal(rC, hCond, ["ID_ALUMNO","COD_ALU","CODIGO","ID"]), getVal(rC, hCond, ["NOMBRE","ESTUDIANTE"]), getVal(rC, hCond, ["CURSO"]));
      }
    }
  } catch (eC) {}

  // 3. ENLACES_HOLISTICOS
  try {
    var shHoli = ss.getSheetByName("ENLACES_HOLISTICOS");
    if (shHoli && shHoli.getLastRow() > 1) {
      var dHoli = shHoli.getDataRange().getValues();
      var hHoli = mapHeaders(dHoli[0]);
      for (var h = 1; h < dHoli.length; h++) {
        var rH = dHoli[h];
        agregar(getVal(rH, hHoli, ["CODIGO ESTUDIANTE","COD_ALU","CODIGO","ID"]), getVal(rH, hHoli, ["NOMBRE ESTUDIANTE","NOMBRE","ESTUDIANTE"]), getVal(rH, hHoli, ["CURSO"]));
      }
    }
  } catch (eH) {}

  // 4. Cuotas / Estudiantes
  try {
    var shCuo = ss.getSheetByName("Cuotas") || ss.getSheetByName("Estudiantes");
    if (shCuo && shCuo.getLastRow() > 1) {
      var dCuo = shCuo.getDataRange().getValues();
      var hCuo = mapHeaders(dCuo[0]);
      for (var cu = 1; cu < dCuo.length; cu++) {
        var rCu = dCuo[cu];
        var cCu = getVal(rCu, hCuo, ["COD_ALU","CODALU","CODIGO","ID_ALUMNO","ID"]);
        var curCu = getVal(rCu, hCuo, ["CURSO","GRADO"]);
        var pat = safeStr(getVal(rCu, hCuo, ["PATERNO"])), mat = safeStr(getVal(rCu, hCuo, ["MATERNO"])), nom = safeStr(getVal(rCu, hCuo, ["NOMBRE","NOMBRES"]));
        var nomCu = (pat + " " + mat).trim();
        if (nom) nomCu = nomCu ? (nomCu + " " + nom) : nom;
        agregar(cCu, nomCu, curCu);
      }
    }
  } catch (eCu) {}

  // 5. Padrón Central Nube
  try {
    var dNube = getListaNubeCache();
    if (dNube && dNube.length > 1) {
      var colsNube = (typeof CBSC_DetectarColumnasPadronHoja1_ === "function") ? CBSC_DetectarColumnasPadronHoja1_(dNube[0]) : null;
      for (var i = 1; i < dNube.length; i++) {
        var r = dNube[i];
        if (colsNube) {
          var fExt = CBSC_ExtraerFilaPadronHoja1_(r, colsNube);
          agregar(fExt.codigo, fExt.nombreCompleto, fExt.curso);
        } else {
          agregar(r[1], r[4], r[0]);
        }
      }
    }
  } catch (eNube) {}

  return mapa;
}

/**
 * Obtiene lista única y ordenada de todos los cursos detectados en el sistema
 */
function obtenerOpcionesFiltroReporte() {
  var ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(ID_HOJA_INDICE);
  var catalogo = obtenerCatalogoCompletoEstudiantes(ss);
  var cursosSet = {};
  for (var k in catalogo) {
    var c = catalogo[k].curso;
    if (c) cursosSet[c] = true;
  }
  var cursosLista = Object.keys(cursosSet);
  cursosLista.sort(function(a, b) {
    return a.localeCompare(b);
  });
  return {
    cursos: cursosLista,
    niveles: ["TODOS", "PRIMARIA", "SECUNDARIA"],
    turnos: ["TODOS", "TM", "TT"]
  };
}

/**
 * Abre el modal interactivo de filtro en Google Sheets
 */
function mostrarModalFiltroReporte() {
  try {
    var html = HtmlService.createHtmlOutputFromFile('CBSC_Modal_Filtro_Reporte')
      .setWidth(530)
      .setHeight(490);
    SpreadsheetApp.getUi().showModalDialog(html, '📊 Filtrar Reporte de Notas y Conducta');
  } catch(eModal) {
    try {
      SpreadsheetApp.getUi().alert(
        "Aviso de Permisos de Ventana Emergente",
        "Google Apps Script requiere autorizar el nuevo permiso de ventanas emergentes (script.container.ui).\n\n" +
        "💡 Puedes usar directamente las opciones de filtrado en 1 clic desde el menú:\n" +
        "'🎓 CBSC - Gestión y Trazabilidad' ➔ '🎯 5. Filtrar Reportes por Nivel, Turno y Curso'.",
        SpreadsheetApp.getUi().ButtonSet.OK
      );
    } catch(eAl) {}
  }
}

// Funciones directas de 1-clic para el menú contextual
function generarReporteFiltro_5to6to() {
  generarHojaReportePersonalizado(null, { nivel: "TODOS", turno: "TODOS", curso: "5TO_6TO", soloReprobados: true }, true);
}
function generarReporteFiltro_5to6toSecundaria() {
  generarHojaReportePersonalizado(null, { nivel: "SECUNDARIA", turno: "TODOS", curso: "5TO_6TO", soloReprobados: true }, true);
}
function generarReporteFiltro_5toSecundaria() {
  generarHojaReportePersonalizado(null, { nivel: "SECUNDARIA", turno: "TODOS", curso: "5TO", soloReprobados: true }, true);
}
function generarReporteFiltro_6toSecundaria() {
  generarHojaReportePersonalizado(null, { nivel: "SECUNDARIA", turno: "TODOS", curso: "6TO", soloReprobados: true }, true);
}
function generarReporteFiltro_5to6toPrimaria() {
  generarHojaReportePersonalizado(null, { nivel: "PRIMARIA", turno: "TODOS", curso: "5TO_6TO", soloReprobados: true }, true);
}
function generarReporteFiltro_5toPrimaria() {
  generarHojaReportePersonalizado(null, { nivel: "PRIMARIA", turno: "TODOS", curso: "5TO", soloReprobados: true }, true);
}
function generarReporteFiltro_6toPrimaria() {
  generarHojaReportePersonalizado(null, { nivel: "PRIMARIA", turno: "TODOS", curso: "6TO", soloReprobados: true }, true);
}
function generarReporteFiltro_TM() {
  generarHojaReportePersonalizado(null, { nivel: "TODOS", turno: "TM", curso: "5TO_6TO", soloReprobados: true }, true);
}
function generarReporteFiltro_TT() {
  generarHojaReportePersonalizado(null, { nivel: "TODOS", turno: "TT", curso: "5TO_6TO", soloReprobados: true }, true);
}
function generarReporteFiltro_TodosLosAlumnos() {
  generarHojaReportePersonalizado(null, { nivel: "TODOS", turno: "TODOS", curso: "5TO_6TO", soloReprobados: false }, true);
}

/**
 * Función ejecutada desde el modal interactivo
 */
function ejecutarReporteConFiltrosUI(filtros) {
  return generarHojaReportePersonalizado(null, filtros, true);
}

/**
 * Motor central de generación de reportes con filtros
 */
function generarHojaReportePersonalizado(ssTarget, filtros, mostrarAlerta) {
  var f = filtros || { nivel: "TODOS", turno: "TODOS", curso: "5TO_6TO", soloReprobados: true };
  var fNivel = (f.nivel || "TODOS").toUpperCase();
  var fTurno = (f.turno || "TODOS").toUpperCase();
  var fCurso = (f.curso || "5TO_6TO").toUpperCase();
  var soloRep = f.soloReprobados !== false;

  var ss = ssTarget || SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(ID_HOJA_INDICE);
  if (!ss) throw new Error("No se pudo acceder a la hoja de cálculo.");

  // 1. Obtener catálogo completo de estudiantes
  var catalogo = obtenerCatalogoCompletoEstudiantes(ss);
  var todosIds = Object.keys(catalogo);

  // 2. Pre-indexación de retiros
  var retirosSet = {};
  try {
    if (typeof _obtenerSetRetirosNube_ === "function") {
      retirosSet = _obtenerSetRetirosNube_();
    }
  } catch (eR) {}

  // 3. Pre-indexación de Notas desde "Notas Completas"
  var shNotas = ss.getSheetByName(NOMBRE_PESTANA_NOTAS) || ss.getSheetByName("Notas Completas");
  var dbNotas = shNotas ? shNotas.getDataRange().getValues() : null;
  var idxN = dbNotas && dbNotas.length > 0 ? getIndicesNotas(dbNotas[0]) : null;
  var notasMap = {}; // codAlu -> { sum1, cnt1, sum2, cnt2, sum3, cnt3, rep1, rep2, rep3, mats1: [], mats2: [], mats3: [] }

  if (dbNotas && idxN && idxN.iA !== -1) {
    for (var i = 1; i < dbNotas.length; i++) {
      var r = dbNotas[i];
      var id = safeStr(r[idxN.iA]).replace(/\s+/g, "");
      if (!id) continue;

      if (!notasMap[id]) {
        notasMap[id] = { sum1: 0, cnt1: 0, sum2: 0, cnt2: 0, sum3: 0, cnt3: 0, rep1: 0, rep2: 0, rep3: 0, mats1: [], mats2: [], mats3: [] };
      }
      var v1 = idxN.iN1 !== -1 ? parseNum(r[idxN.iN1]) : NaN;
      var v2 = idxN.iN2 !== -1 ? parseNum(r[idxN.iN2]) : NaN;
      var v3 = idxN.iN3 !== -1 ? parseNum(r[idxN.iN3]) : NaN;
      var matCod = idxN.iM !== -1 ? safeStr(r[idxN.iM]) : "MAT";
      var matNom = typeof obtenerNombreMateria === "function" ? obtenerNombreMateria(matCod, "") : matCod;

      if (!isNaN(v1) && v1 > 0) {
        notasMap[id].sum1 += v1;
        notasMap[id].cnt1++;
        if (v1 < 51) {
          notasMap[id].rep1++;
          notasMap[id].mats1.push(matNom + " (" + Math.round(v1) + ")");
        }
      }
      if (!isNaN(v2) && v2 > 0) {
        notasMap[id].sum2 += v2;
        notasMap[id].cnt2++;
        if (v2 < 51) {
          notasMap[id].rep2++;
          notasMap[id].mats2.push(matNom + " (" + Math.round(v2) + ")");
        }
      }
      if (!isNaN(v3) && v3 > 0) {
        notasMap[id].sum3 += v3;
        notasMap[id].cnt3++;
        if (v3 < 51) {
          notasMap[id].rep3++;
          notasMap[id].mats3.push(matNom + " (" + Math.round(v3) + ")");
        }
      }
    }
  }

  // 4. Pre-indexación de Conducta desde "SEGUIMIENTO_CONDUCTA"
  var shCond = ss.getSheetByName(NOMBRE_PESTANA_CONDUCTA) || ss.getSheetByName("SEGUIMIENTO_CONDUCTA");
  var dbConducta = shCond ? shCond.getDataRange().getValues() : null;
  var conductaMap = {};

  if (dbConducta && dbConducta.length > 1) {
    var idxC = typeof getIndicesConducta === "function" ? getIndicesConducta(dbConducta[0]) : { iA: 0, iT: 3, iP: 4, iE: 5 };
    for (var c = 1; c < dbConducta.length; c++) {
      var rowC = dbConducta[c];
      var idC = safeStr(rowC[idxC.iA]).replace(/\s+/g, "");
      if (!idC) continue;
      if (!conductaMap[idC]) conductaMap[idC] = { c1: null, c2: null, c3: null, obs: [] };

      var trim = safeStr(rowC[idxC.iT]);
      var pVal = parseNum(rowC[idxC.iP]);
      var obs = safeStr(rowC[idxC.iE]);
      if (obs && !esTextoPlaceholder(obs) && conductaMap[idC].obs.indexOf(obs) === -1) {
        conductaMap[idC].obs.push(obs);
      }
      if (trim.indexOf("1") !== -1 || trim.toUpperCase().indexOf("PRIMER") !== -1) {
        if (!isNaN(pVal) && pVal > 0) conductaMap[idC].c1 = Math.round(pVal);
      } else if (trim.indexOf("2") !== -1 || trim.toUpperCase().indexOf("SEGUND") !== -1) {
        if (!isNaN(pVal) && pVal > 0) conductaMap[idC].c2 = Math.round(pVal);
      } else if (trim.indexOf("3") !== -1 || trim.toUpperCase().indexOf("TERCER") !== -1) {
        if (!isNaN(pVal) && pVal > 0) conductaMap[idC].c3 = Math.round(pVal);
      }
    }
  }

  // 5. Aplicar Filtros Dinámicos
  var filasReporte = [];
  var totalEvaluadosEnFiltro = 0;

  for (var k = 0; k < todosIds.length; k++) {
    var idAlu = todosIds[k];
    var est = catalogo[idAlu];
    if (!est) continue;

    // Descartar retirados
    var nomNorm = normText(est.nombre || "");
    if (retirosSet[idAlu] || retirosSet[nomNorm]) continue;

    var curEst = est.curso;
    var nivEst = est.nivel;
    var turEst = est.turno;

    // Filtro Nivel
    if (fNivel !== "TODOS" && nivEst !== fNivel) continue;

    // Filtro Turno
    if (fTurno !== "TODOS" && turEst !== fTurno) continue;

    // Filtro Curso
    if (fCurso === "5TO_6TO") {
      if (!esCurso5toO6to(curEst)) continue;
    } else if (fCurso === "5TO") {
      if (!esCursoGradoEspecifico(curEst, "5TO")) continue;
    } else if (fCurso === "6TO") {
      if (!esCursoGradoEspecifico(curEst, "6TO")) continue;
    } else if (fCurso !== "TODOS") {
      // Curso específico exacto o flexible
      if (typeof coincideCursoFlexible === "function") {
        if (!coincideCursoFlexible(curEst, f.curso)) continue;
      } else {
        if (normText(curEst) !== normText(f.curso)) continue;
      }
    }

    totalEvaluadosEnFiltro++;

    var nM = notasMap[idAlu] || { sum1: 0, cnt1: 0, sum2: 0, cnt2: 0, sum3: 0, cnt3: 0, rep1: 0, rep2: 0, rep3: 0, mats1: [], mats2: [], mats3: [] };
    var totalRep = nM.rep1 + nM.rep2 + nM.rep3;

    // Si el usuario eligió solo estudiantes con nota < 51
    if (soloRep && totalRep === 0) continue;

    var prom1 = nM.cnt1 > 0 ? Math.round((nM.sum1 / nM.cnt1) * 10) / 10 : "—";
    var prom2 = nM.cnt2 > 0 ? Math.round((nM.sum2 / nM.cnt2) * 10) / 10 : "—";
    var prom3 = nM.cnt3 > 0 ? Math.round((nM.sum3 / nM.cnt3) * 10) / 10 : "—";

    var condData = conductaMap[idAlu] || { c1: null, c2: null, c3: null, obs: [] };
    var cond1 = condData.c1 !== null ? condData.c1 : "Sin registro";
    var cond2 = condData.c2 !== null ? condData.c2 : "Sin registro";
    var cond3 = condData.c3 !== null ? condData.c3 : "Sin registro";

    var estadoRiesgo = "";
    if (totalRep === 0) {
      estadoRiesgo = "🟢 APROBADO (Sin reprobaciones)";
    } else if (nM.rep1 >= 3 || nM.rep2 >= 3 || nM.rep3 >= 3 || (nM.rep2 >= 2 && nM.rep3 >= 2) || (nM.rep1 >= 2 && nM.rep2 >= 2)) {
      estadoRiesgo = "🔴 RIESGO ALTO (≥3 reprobadas o recurrente)";
    } else if ((nM.rep1 > 0 && nM.rep2 > 0) || (nM.rep2 > 0 && nM.rep3 > 0)) {
      estadoRiesgo = "🟠 RIESGO MEDIO (Reprobación reiterada)";
    } else {
      estadoRiesgo = "🟡 ALERTA LEVE (Reprobó en 1 trimestre)";
    }
    if ((condData.c1 !== null && condData.c1 < 56) || (condData.c2 !== null && condData.c2 < 56) || (condData.c3 !== null && condData.c3 < 56)) {
      estadoRiesgo += " · ⚠️ CONDUCTA BAJA";
    }

    filasReporte.push({
      nivel: est.nivel,
      curso: est.curso,
      turno: est.turno,
      idAlu: idAlu,
      nombre: est.nombre || ("Estudiante " + idAlu),
      mats1: nM.mats1.join(", ") || "—",
      rep1: nM.rep1,
      prom1: prom1,
      cond1: cond1,
      mats2: nM.mats2.join(", ") || "—",
      rep2: nM.rep2,
      prom2: prom2,
      cond2: cond2,
      mats3: nM.mats3.join(", ") || "—",
      rep3: nM.rep3,
      prom3: prom3,
      cond3: cond3,
      totalRep: totalRep,
      estadoRiesgo: estadoRiesgo
    });
  }

  // Ordenar: Secundaria primero, luego Primaria; por Curso, totalRep desc, Nombre asc
  filasReporte.sort(function(a, b) {
    if (a.nivel !== b.nivel) return a.nivel === "SECUNDARIA" ? -1 : 1;
    if (a.curso !== b.curso) return a.curso.localeCompare(b.curso);
    if (b.totalRep !== a.totalRep) return b.totalRep - a.totalRep;
    return a.nombre.localeCompare(b.nombre);
  });

  // 6. Escribir en la pestaña de la Hoja
  var NOMBRE_HOJA = (fCurso === "5TO_6TO" && fNivel === "TODOS" && fTurno === "TODOS") 
    ? "REPORTE_5TO_Y_6TO_MENOR_51" 
    : "REPORTE_NOTAS_FILTRADO";

  var sh = ss.getSheetByName(NOMBRE_HOJA);
  if (sh) {
    sh.clear();
  } else {
    sh = ss.insertSheet(NOMBRE_HOJA);
  }

  sh.setHiddenGridlines(false);

  // A. Encabezado Institucional
  var fechaHoy = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || "America/La_Paz", "dd/MM/yyyy HH:mm");
  var tituloPrincipal = "COLEGIO BRITÁNICO SANTA CRUZ · REPORTE DE RENDIMIENTO (1T, 2T, 3T Y CONDUCTA)";
  if (fCurso === "5TO_6TO") tituloPrincipal = "COLEGIO BRITÁNICO SANTA CRUZ · REPORTE 5TO Y 6TO (1T, 2T, 3T Y CONDUCTA)";

  sh.getRange("A1:T1").merge()
    .setValue(tituloPrincipal)
    .setBackground("#0A2540")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setFontSize(13)
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");
  sh.setRowHeight(1, 40);

  var descFiltro = "Filtro activo: [Nivel: " + fNivel + "] · [Turno: " + fTurno + "] · [Curso: " + fCurso + "] · [Criterio: " + (soloRep ? "Solo notas < 51" : "Todos los alumnos") + "]";
  sh.getRange("A2:T2").merge()
    .setValue("📅 Generado: " + fechaHoy + " | " + descFiltro + " | Total evaluados: " + totalEvaluadosEnFiltro + " | En lista: " + filasReporte.length)
    .setBackground("#F8FAFC")
    .setFontColor("#475569")
    .setFontStyle("italic")
    .setFontSize(10)
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle");
  sh.setRowHeight(2, 25);

  // B. Cabeceras
  var headers = [
    "N°", "NIVEL", "CURSO", "TURNO", "CÓDIGO ALUMNO",
    "ESTUDIANTE (APELLIDOS Y NOMBRES)",
    "MATERIAS < 51 (1er TRIMESTRE)", "REP. 1T", "PROM. 1T", "CONDUCTA 1T",
    "MATERIAS < 51 (2do TRIMESTRE)", "REP. 2T", "PROM. 2T", "CONDUCTA 2T",
    "MATERIAS < 51 (3er TRIMESTRE)", "REP. 3T", "PROM. 3T", "CONDUCTA 3T",
    "TOTAL MATERIAS < 51", "DIAGNÓSTICO Y RIESGO"
  ];

  sh.getRange(3, 1, 1, headers.length)
    .setValues([headers])
    .setBackground("#0A2540")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setFontSize(10.5)
    .setHorizontalAlignment("center")
    .setVerticalAlignment("middle")
    .setWrap(true);
  sh.setRowHeight(3, 34);

  // C. Datos
  if (filasReporte.length > 0) {
    var matrixData = [];
    for (var rIdx = 0; rIdx < filasReporte.length; rIdx++) {
      var item = filasReporte[rIdx];
      matrixData.push([
        rIdx + 1, item.nivel, item.curso, item.turno, item.idAlu, item.nombre,
        item.mats1, item.rep1, item.prom1, item.cond1,
        item.mats2, item.rep2, item.prom2, item.cond2,
        item.mats3, item.rep3, item.prom3, item.cond3,
        item.totalRep, item.estadoRiesgo
      ]);
    }

    var rangeDatos = sh.getRange(4, 1, matrixData.length, headers.length);
    rangeDatos.setValues(matrixData).setFontSize(10).setVerticalAlignment("middle");

    sh.getRange(4, 1, matrixData.length, 1).setHorizontalAlignment("center");
    sh.getRange(4, 2, matrixData.length, 3).setHorizontalAlignment("center");
    sh.getRange(4, 5, matrixData.length, 1).setHorizontalAlignment("center");
    sh.getRange(4, 6, matrixData.length, 1).setHorizontalAlignment("left").setFontWeight("bold");
    sh.getRange(4, 7, matrixData.length, 1).setHorizontalAlignment("left");
    sh.getRange(4, 8, matrixData.length, 3).setHorizontalAlignment("center");
    sh.getRange(4, 11, matrixData.length, 1).setHorizontalAlignment("left");
    sh.getRange(4, 12, matrixData.length, 3).setHorizontalAlignment("center");
    sh.getRange(4, 15, matrixData.length, 1).setHorizontalAlignment("left");
    sh.getRange(4, 16, matrixData.length, 4).setHorizontalAlignment("center");
    sh.getRange(4, 20, matrixData.length, 1).setHorizontalAlignment("left");

    for (var fIdx = 0; fIdx < matrixData.length; fIdx++) {
      var rowNum = fIdx + 4;
      var bgRow = fIdx % 2 === 0 ? "#FFFFFF" : "#F8FAFC";
      sh.getRange(rowNum, 1, 1, headers.length).setBackground(bgRow);

      var rep1Val = matrixData[fIdx][7];
      if (rep1Val > 0) {
        sh.getRange(rowNum, 7, 1, 2).setBackground("#FEE2E2").setFontColor("#991B1B");
      }
      var rep2Val = matrixData[fIdx][11];
      if (rep2Val > 0) {
        sh.getRange(rowNum, 11, 1, 2).setBackground("#FEE2E2").setFontColor("#991B1B");
      }
      var rep3Val = matrixData[fIdx][15];
      if (rep3Val > 0) {
        sh.getRange(rowNum, 15, 1, 2).setBackground("#FEE2E2").setFontColor("#991B1B");
      }
      var c1Val = matrixData[fIdx][9];
      if (typeof c1Val === "number" && c1Val < 56) {
        sh.getRange(rowNum, 10).setBackground("#FEF3C7").setFontColor("#B45309").setFontWeight("bold");
      }
      var c2Val = matrixData[fIdx][13];
      if (typeof c2Val === "number" && c2Val < 56) {
        sh.getRange(rowNum, 14).setBackground("#FEF3C7").setFontColor("#B45309").setFontWeight("bold");
      }
      var c3Val = matrixData[fIdx][17];
      if (typeof c3Val === "number" && c3Val < 56) {
        sh.getRange(rowNum, 18).setBackground("#FEF3C7").setFontColor("#B45309").setFontWeight("bold");
      }
    }

    rangeDatos.setBorder(true, true, true, true, true, true, "#CBD5E1", SpreadsheetApp.BorderStyle.SOLID);
  } else {
    sh.getRange(4, 1, 1, headers.length).merge()
      .setValue("✅ Sin registros: No se encontraron estudiantes con los criterios y filtros seleccionados.")
      .setBackground("#ECFDF5")
      .setFontColor("#065F46")
      .setFontWeight("bold")
      .setHorizontalAlignment("center");
  }

  sh.setFrozenRows(3);
  try { sh.autoResizeColumns(1, headers.length); } catch (eAuto) {}
  sh.setColumnWidth(6, 260);
  sh.setColumnWidth(7, 240);
  sh.setColumnWidth(11, 240);
  sh.setColumnWidth(15, 240);
  sh.setColumnWidth(20, 260);

  ss.setActiveSheet(sh);

  if (mostrarAlerta) {
    try {
      SpreadsheetApp.getUi().alert(
        "✅ Reporte Generado con Éxito",
        "Filtros aplicados:\n" +
        "• Nivel: " + fNivel + "\n" +
        "• Turno: " + fTurno + "\n" +
        "• Curso: " + fCurso + "\n" +
        "• Criterio: " + (soloRep ? "Solo notas < 51" : "Todos los estudiantes") + "\n\n" +
        "Se listaron " + filasReporte.length + " estudiantes (de " + totalEvaluadosEnFiltro + " evaluados en el filtro).\n\n" +
        "Pestaña activada:\n📑 '" + NOMBRE_HOJA + "'.",
        SpreadsheetApp.getUi().ButtonSet.OK
      );
    } catch (eUi) {}
  }

  return {
    ok: true,
    total: filasReporte.length,
    totalEvaluados: totalEvaluadosEnFiltro,
    sheetName: NOMBRE_HOJA,
    spreadsheetUrl: ss.getUrl() + "#gid=" + sh.getSheetId()
  };
}

/**
 * Función por defecto de acceso rápido para 5to y 6to
 */
function generarHojaReporte5toy6toMenores51(ssTarget, mostrarAlerta) {
  return generarHojaReportePersonalizado(ssTarget, { nivel: "TODOS", turno: "TODOS", curso: "5TO_6TO", soloReprobados: true }, mostrarAlerta);
}

function generarHojaReporte5toy6toMenores51UI() {
  generarHojaReportePersonalizado(null, { nivel: "TODOS", turno: "TODOS", curso: "5TO_6TO", soloReprobados: true }, true);
}
