/***************************************************************************************************
 * 04_Proceso.gs • PARTE A — INGESTA, PIPELINE OPERATIVO Y GOBIERNO DE DECISIONES
 * -------------------------------------------------------------------------------------------------
 * CONTENIDO:
 *   1. Wrapper transaccional de etapa (permiso + lock + auditoría)
 *   2. Ingesta onFormSubmit, generación de documento/PDF y correo de confirmación personalizado
 *   3. Grupo familiar (clave para hermanos postulantes)
 *   4. Bloqueos de integridad (S3) y validación de etapas previas con modo Comité
 *   5. Etapas operativas con fecha + usuario + observación obligatoria (A1)
 *   6. Comité: solicitud y pre-recomendación (no autoriza)
 *   7. Aval institucional y prioridades familiares (etapa abierta)
 *   8. Decisión de Dirección, asignación de paralelo y prerrogativas de Gerencia
 *   9. Matrícula y renuncia (liberación de vacante)
 *  10. Consulta de hermanos postulantes
 *  11. Correos de etapa (citación con T1 corregido, .ics y Calendar)
 ***************************************************************************************************/

// =================================================================================================
// 1. WRAPPER TRANSACCIONAL DE ETAPA
// =================================================================================================

/**
 * Ejecuta una etapa con: validación de permiso, lock exclusivo, contexto de fila,
 * bloqueo por estado final y captura centralizada de errores.
 */
function _transaccionEtapa(codigo, permiso, fn) {
  let usuario;
  try {
    usuario = validarPermiso(permiso);
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return { ok: false, mensaje: "El sistema está procesando otra transacción. Intente de nuevo." };
  }
  try {
    const ctx = getFilaPorCodigo(codigo);
    ctx.lock = lock;
    bloquearSiDecisionFinal(ctx, usuario);

    // Validación de Nivel Educativo del postulante vs niveles asignados al usuario
    const cursoPostulado = obtenerCursoPostuladoDesdeRow(ctx.data, ctx.mapa) || ctx.get(C.CURSO_ASIGNADO) || "";
    const nivelPostulante = obtenerNivelDeCurso(cursoPostulado);
    if (nivelPostulante && !usuarioTieneAccesoANivel(usuario, nivelPostulante)) {
      throw new Error("Acceso denegado: Su usuario no tiene asignado el nivel educativo " + nivelPostulante + " para gestionar este postulante.");
    }

    return fn(ctx, usuario);
  } catch (error) {
    registrarError(codigo, "etapa:" + permiso, error);
    return { ok: false, mensaje: error.message };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/** CORRECCIÓN A1: observación literal obligatoria según regla de la etapa. */
function exigirObservacion(observacion, obligatoria, etiqueta) {
  const texto = String(observacion || "").trim();
  if (obligatoria && !texto) {
    throw new Error("La observación es OBLIGATORIA para " + etiqueta + ". El responsable debe escribirla.");
  }
  return texto;
}

// =================================================================================================
// 2. INGESTA DEL FORMULARIO Y GENERACIÓN DE DOCUMENTO
// =================================================================================================

function onFormSubmit(e) {
  if (!e || !e.namedValues || !e.range) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) {
    registrarError("", "onFormSubmit", "No se pudo obtener LockService tras 60 segundos.");
    return;
  }
  try {
    const sheet = e.range.getSheet();
    asegurarColumnasPostulaciones(sheet);
    const rowNum = e.range.getRow();
    const mapa = mapearHeaders(sheet);
    const responses = e.namedValues;

    let codigo = getCell(sheet, rowNum, mapa, C.CODIGO);
    if (!codigo) {
      codigo = obtenerProximoCodigoInterno();
      setCell(sheet, rowNum, mapa, C.CODIGO, codigo);
    }

    let id = getCell(sheet, rowNum, mapa, C.ID);
    if (!id) {
      id = Utilities.getUuid();
      setCell(sheet, rowNum, mapa, C.ID, id);
    }

    if (!getCell(sheet, rowNum, mapa, C.ESTADO)) {
      setCell(sheet, rowNum, mapa, C.ESTADO, ESTADOS.REGISTRADO);
    }

    // Grupo familiar para hermanos postulantes y agenda paralela
    const grupo = calcularGrupoFamiliar(
      getResponse(responses, C.CORREO_PADRE),
      getResponse(responses, C.CORREO_MADRE),
      getResponse(responses, C.CELULAR_PADRE),
      getResponse(responses, C.CELULAR_MADRE),
      getResponse(responses, C.CORREO_GENERAL)
    );
    if (grupo) setCell(sheet, rowNum, mapa, C.GRUPO_FAMILIAR, grupo);

    let docUrl = "", pdfUrl = "", estadoCorreo = "No generado";
    try {
      const resultadoDoc = generarDocumentoYCorreo(codigo, responses);
      docUrl = resultadoDoc.docUrl;
      pdfUrl = resultadoDoc.pdfUrl;
      estadoCorreo = resultadoDoc.estadoCorreo;
    } catch (error) {
      registrarError(codigo, "onFormSubmit_documento", error);
      estadoCorreo = "❌ Error: " + error.message;
    }

    setCell(sheet, rowNum, mapa, C.URL_DOC, docUrl);
    setCell(sheet, rowNum, mapa, C.URL_PDF, pdfUrl);
    setCell(sheet, rowNum, mapa, C.ESTADO_CORREO, estadoCorreo);

    registrarHistorial(
      codigo, "POSTULACION",
      "Solicitud de admisión registrada desde formulario web institucional." +
      (grupo ? " Grupo familiar: " + grupo : ""),
      "", ESTADOS.REGISTRADO
    );
  } catch (error) {
    registrarError("", "onFormSubmit", error);
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mapeo de marcadores para reemplazo en plantilla de Google Docs.
 * Mapea el código, fecha y todas las respuestas del formulario a marcadores <<Campo>>.
 */
/**
 * Mapea el código, fecha y todas las respuestas del formulario a marcadores <<Campo>>.
 * Soporta variaciones tipográficas, espacios y abreviaturas como << Cod. >>, <<Cod.>>, etc.
 */
function obtenerMapeoMarcadores(codigo, responses) {
  const codLimpio = String(codigo || "").trim();
  const fechaHoy = Utilities.formatDate(new Date(), ZONA_HORARIA, "dd/MM/yyyy");
  const mapa = {
    "<<Código>>": codLimpio,
    "<<Codigo>>": codLimpio,
    "<<CODIGO>>": codLimpio,
    "<<Cod.>>": codLimpio,
    "<< Cod. >>": codLimpio,
    "<<Cod>>": codLimpio,
    "<< Cod >>": codLimpio,
    "<<Cód.>>": codLimpio,
    "<< Cód. >>": codLimpio,
    "<<ID>>": codLimpio,
    "<<Fecha>>": fechaHoy,
    "<<FECHA>>": fechaHoy,
    "<<Fecha Actual>>": fechaHoy,
    "<< Fecha >>": fechaHoy
  };

  if (responses) {
    Object.keys(responses).forEach(function(key) {
      const valor = getResponse(responses, key);
      const valStr = valor !== undefined && valor !== null ? String(valor) : "";
      mapa["<<" + key + ">>"] = valStr;
      const keyTrimmed = key.trim();
      if (keyTrimmed !== key) {
        mapa["<<" + keyTrimmed + ">>"] = valStr;
      }
      mapa["<< " + keyTrimmed + " >>"] = valStr;
    });

    // Mapeos específicos de alta frecuencia y tolerancias
    const fnPadre = getResponse(responses, "Fecha de Nacimiento del Padre") || getResponse(responses, "Fecha de nacimiento del Padre") || getResponse(responses, "Fecha de Nacimiento") || "";
    if (fnPadre) {
      mapa["<<Fecha de Nacimiento>>"] = fnPadre;
      mapa["<< Fecha de Nacimiento >>"] = fnPadre;
    }
    const exAlumna = getResponse(responses, C.MADRE_EXALUMNA) || getResponse(responses, "¿Es una Ex alumna Bachiller del colegio?") || "No";
    mapa["<<¿Es una Ex alumna Bachiller del colegio?>>"] = exAlumna;
    mapa["<< ¿Es una Ex alumna Bachiller del colegio? >>"] = exAlumna;

    const exAlumno = getResponse(responses, C.PADRE_EXALUMNO) || getResponse(responses, "¿Es Ex alumno Bachiller del colegio?") || "No";
    mapa["<<¿Es Ex alumno Bachiller del colegio?>>"] = exAlumno;
    mapa["<< ¿Es Ex alumno Bachiller del colegio? >>"] = exAlumno;
  }
  return mapa;
}

function generarDocumentoYCorreo(codigo, responses) {
  const nombre = getResponse(responses, C.NOMBRES) || "POSTULANTE";
  const cfg = obtenerConfiguracionDinamica();
  const templateFile = DriveApp.getFileById(cfg.templateDocId);
  const folderDocs = DriveApp.getFolderById(cfg.folderDocsId);
  const folderPdf = DriveApp.getFolderById(cfg.folderPdfId);

  const copyFile = templateFile.makeCopy(codigo + "_" + nombre, folderDocs);
  const doc = DocumentApp.openById(copyFile.getId());
  const body = doc.getBody();
  const datos = obtenerMapeoMarcadores(codigo, responses);

  Object.keys(datos).forEach(function(marcador) {
    try {
      reemplazarTexto(body, marcador, datos[marcador]);
    } catch (error) {
      registrarError(codigo, "reemplazarTexto " + marcador, error);
    }
  });

  // Inserción resiliente de fotografía
  const fotoUrl = getResponse(responses, C.FOTO);
  let fotoInsertada = false;
  if (fotoUrl) {
    try {
      const fileId = extractFileIdFromUrl(fotoUrl);
      if (fileId) {
        const fotoBlob = DriveApp.getFileById(fileId).getBlob();
        const rangeSearch = body.findText("<<Foto del Estudiante\\s*>>");
        if (rangeSearch) {
          const p = rangeSearch.getElement().getParent().asParagraph();
          p.clear();
          const img = p.appendImage(fotoBlob);
          const w = img.getWidth();
          const h = img.getHeight();
          if (w > 130) {
            img.setWidth(130);
            img.setHeight(h * (130 / w));
          }
          fotoInsertada = true;
        }
      }
    } catch (error) {
      registrarError(codigo, "insertarFoto", error);
    }
  }

  // Limpieza de etiqueta de foto si no se insertó imagen
  if (!fotoInsertada) {
    try {
      body.replaceText("<<Foto del Estudiante\\s*>>", "");
    } catch (e) {}
  }

  // Sanitización final: Reemplazar cualquier marcador residual para que nunca salga código crudo en el PDF
  try {
    body.replaceText("<<[^>]+>>", "—");
  } catch (e) {
    registrarError(codigo, "sanitizarMarcadoresPdf", e);
  }

  doc.saveAndClose();

  const pdfBlob = copyFile.getAs("application/pdf");
  pdfBlob.setName("Formulario_" + codigo + ".pdf");
  const pdfFile = folderPdf.createFile(pdfBlob);

  // MEJORA A2: correo de confirmación personalizado con plantilla institucional
  const correo = construirCorreoConfirmacion(codigo, responses);
  const envio = enviarCorreosPrivados(
    obtenerCorreosDeRespuestas(responses),
    correo.asunto,
    correo.texto,
    [pdfBlob],
    correo.html
  );

  return {
    docUrl: copyFile.getUrl(),
    pdfUrl: pdfFile.getUrl(),
    estadoCorreo: envio.ok ? "✅ " + envio.mensaje : "❌ " + envio.mensaje
  };
}

/**
 * Regenera el documento y el PDF oficial de una postulación con los datos actuales de la hoja,
 * sin re-enviar correos de bienvenida a los padres. Actualiza las columnas URL Doc y URL PDF.
 */
function regenerarFormularioPdf(codigo) {
  return _transaccionEtapa(codigo, "REGENERAR_PDF", function(ctx, usuario) {
    const responses = {};
    const map = ctx.mapa;
    const row = ctx.data;
    Object.keys(map).forEach(function(colName) {
      responses[colName] = val(row, map, colName);
    });

    const nombre = getResponse(responses, C.NOMBRES) || "POSTULANTE";
    const cfg = obtenerConfiguracionDinamica();
    const templateFile = DriveApp.getFileById(cfg.templateDocId);
    const folderDocs = DriveApp.getFolderById(cfg.folderDocsId);
    const folderPdf = DriveApp.getFolderById(cfg.folderPdfId);

    const copyFile = templateFile.makeCopy(codigo + "_" + nombre, folderDocs);
    const doc = DocumentApp.openById(copyFile.getId());
    const body = doc.getBody();
    const datos = obtenerMapeoMarcadores(codigo, responses);

    Object.keys(datos).forEach(function(marcador) {
      try {
        reemplazarTexto(body, marcador, datos[marcador]);
      } catch (error) {
        registrarError(codigo, "reemplazarTexto_regenerar " + marcador, error);
      }
    });

    // Inserción de fotografía
    const fotoUrl = getResponse(responses, C.FOTO);
    let fotoInsertada = false;
    if (fotoUrl) {
      try {
        const fileId = extractFileIdFromUrl(fotoUrl);
        if (fileId) {
          const fotoBlob = DriveApp.getFileById(fileId).getBlob();
          const rangeSearch = body.findText("<<Foto del Estudiante\\s*>>");
          if (rangeSearch) {
            const p = rangeSearch.getElement().getParent().asParagraph();
            p.clear();
            const img = p.appendImage(fotoBlob);
            const w = img.getWidth();
            const h = img.getHeight();
            if (w > 130) {
              img.setWidth(130);
              img.setHeight(h * (130 / w));
            }
            fotoInsertada = true;
          }
        }
      } catch (error) {
        registrarError(codigo, "insertarFoto_regenerar", error);
      }
    }
    if (!fotoInsertada) {
      try { body.replaceText("<<Foto del Estudiante\\s*>>", ""); } catch (e) {}
    }

    // Sanitización final
    try {
      body.replaceText("<<[^>]+>>", "—");
    } catch (e) {}

    doc.saveAndClose();

    const pdfBlob = copyFile.getAs("application/pdf");
    pdfBlob.setName("Formulario_" + codigo + ".pdf");
    const pdfFile = folderPdf.createFile(pdfBlob);

    const updates = {};
    updates[C.URL_DOC] = copyFile.getUrl();
    updates[C.URL_PDF] = pdfFile.getUrl();
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "REGENERAR_PDF",
      "Formulario PDF regenerado con datos actualizados por " + usuario.email + ". Nuevo PDF: " + pdfFile.getUrl(),
      ctx.get(C.ESTADO), ctx.get(C.ESTADO)
    );

    return {
      ok: true,
      mensaje: "Formulario PDF regenerado exitosamente con los datos actualizados.",
      pdfUrl: pdfFile.getUrl(),
      docUrl: copyFile.getUrl()
    };
  });
}

/** Correo de confirmación personalizado (nombre, curso, turno, código y próximos pasos). */
function construirCorreoConfirmacion(codigo, responses) {
  const cfg = obtenerConfiguracionDinamica();
  const nombre = getResponse(responses, C.NOMBRES) || "el/la postulante";
  const apPat = getResponse(responses, C.APELLIDO_PATERNO);
  const apMat = getResponse(responses, C.APELLIDO_MATERNO);
  const nombreCompleto = [nombre, apPat, apMat].filter(Boolean).join(" ");
  const ini = String(getResponse(responses, C.CURSO_INICIAL) || "").trim();
  const pri = String(getResponse(responses, C.CURSO_PRIMARIA) || "").trim();
  const sec = String(getResponse(responses, C.CURSO_SECUNDARIA) || "").trim();
  let curso = "";
  if (ini) curso = /inicial/i.test(ini) ? ini : (ini + " (Inicial)");
  else if (pri) curso = /primaria/i.test(pri) ? pri : (pri + " de Primaria");
  else if (sec) curso = /secundaria/i.test(sec) ? sec : (sec + " de Secundaria");
  const turno = getResponse(responses, "Turno al que postula") || "";

  const asunto = "Postulación recibida ✅ " + nombreCompleto + " • " + codigo;
  const texto = [
    "Estimada familia del postulante " + nombreCompleto + ":",
    "",
    "Confirmamos la recepción formal de su solicitud de admisión para la Gestión " + cfg.anio + ".",
    "",
    "• Código asignado: " + codigo,
    curso ? "• Curso postulado: " + curso + (turno ? " (Turno " + turno + ")" : "") : "",
    "",
    "Adjuntamos el Formulario Oficial en PDF. Próximos pasos:",
    "1. Imprima el formulario y preséntelo en Secretaría.",
    "2. Secretaría verificará la documentación en un máximo de 24 horas.",
    "3. Recibirá la citación a Entrevista Familiar y Evaluación por este medio.",
    "",
    "Atentamente,",
    "Secretaría de Admisiones • Colegio Británico"
  ].join("\n");

  const cuerpoHtml = [
    "<p style='font-size:14px;'>Estimada familia de <strong>" + escaparHtml(nombreCompleto) + "</strong>:</p>",
    "<p style='font-size:14px;color:#334155;'>Confirmamos la recepción formal de su solicitud de admisión para la Gestión " + escaparHtml(cfg.anio) + ".</p>",
    "<div style='background:#EAF2FC;border:1px solid #1558A2;border-radius:10px;padding:14px;margin:16px 0;'>",
    "  <div style='font-size:12px;color:#11437F;'>Código de postulación</div>",
    "  <div style='font-size:22px;font-weight:bold;color:#C8102E;'>" + escaparHtml(codigo) + "</div>",
    (curso
      ? "<div style='font-size:13px;color:#334155;'>Curso postulado: <strong>" + escaparHtml(curso) + "</strong>" +
        (turno ? " • Turno " + escaparHtml(turno) : "") + "</div>"
      : ""),
    "</div>",
    "<p style='font-size:14px;font-weight:bold;color:#071F3F;'>Próximos pasos:</p>",
    "<ol style='font-size:14px;color:#334155;line-height:1.7;'>",
    "  <li>Imprima el formulario PDF adjunto y preséntelo en Secretaría.</li>",
    "  <li>Secretaría verificará la documentación en un máximo de <strong>24 horas</strong>.</li>",
    "  <li>Recibirá la <strong>citación a Entrevista Familiar y Evaluación</strong> por este medio.</li>",
    "</ol>"
  ].join("");

  return {
    asunto: asunto,
    texto: texto,
    html: plantillaHtmlInstitucional("Confirmación de postulación", cuerpoHtml)
  };
}

// =================================================================================================
// 3. GRUPO FAMILIAR (HERMANOS POSTULANTES)
// =================================================================================================

/**
 * Clave estable de familia: correos de padre/madre ordenados; si no existen,
 * teléfonos celulares normalizados. Permite agrupar hermanos y agendar en paralelo.
 */
function calcularGrupoFamiliar(correoPadre, correoMadre, telPadre, telMadre, correoGeneral) {
  const correos = correosUnicos([correoPadre, correoMadre, correoGeneral]);
  if (correos.length) return "FAM-" + correos.sort().join("+");
  const tels = [telPadre, telMadre]
    .map(function(t) { return String(t || "").replace(/\D/g, ""); })
    .filter(function(t) { return t.length >= 6; });
  if (tels.length) return "FAM-T-" + tels.sort().join("+");
  return "";
}

// =================================================================================================
// 4. BLOQUEOS DE INTEGRIDAD (S3) Y VALIDACIÓN DE ETAPAS PREVIAS
// =================================================================================================

/**
 * CORRECCIÓN S3: bloquea CUALQUIER estado final. La reapertura es una acción
 * controlada y auditada de Gerencia/Admin (reabrirProceso).
 */
function bloquearSiDecisionFinal(ctx, usuario) {
  if (usuario && (usuario.esSuperadmin || usuario.esAdmin)) return;
  const estado = String(ctx.get(C.ESTADO)).toUpperCase();
  if (ESTADOS_FINALES.includes(estado)) {
    throw new Error(
      "El proceso se encuentra en estado final: " + estado +
      ". Solo Gerencia/Administración puede reabrirlo con la acción 'Reabrir proceso'."
    );
  }
}

function obtenerModoComite() {
  return String(getConfigValue("COMITE_MODO", CONFIG_DEFAULT.COMITE_MODO)).toUpperCase();
}

/**
 * Valida el pipeline previo a la aprobación, respetando el modo de Comité:
 * OCULTA no exige nada; OPCIONAL exige pre-recomendación solo si fue solicitada;
 * OBLIGATORIA la exige siempre.
 */
function validarEtapasPrevias(ctx) {
  const faltantes = [];
  const entrevista = String(ctx.get(C.ENTREVISTA_RESULTADO)).toUpperCase();
  if (!entrevista || entrevista === "PENDIENTE") faltantes.push("Entrevista Familiar");

  const prueba = String(ctx.get(C.PRUEBA_RESULTADO)).toUpperCase();
  if (!prueba || prueba === "PENDIENTE") faltantes.push("Prueba / Evaluación (o marcar NO_APLICA/EXENTO)");

  const conclusion = String(ctx.get(C.VALORACION_CONCLUSION)).toUpperCase();
  if (!conclusion) faltantes.push("Valoración Psicopedagógica");

  const modo = obtenerModoComite();
  const preRec = String(ctx.get(C.PRE_RECOMENDACION_COMITE)).toUpperCase();
  const solicitada = String(ctx.get(C.SOLICITUD_COMITE)).toUpperCase() === "SI";

  if (modo === MODOS_COMITE.OBLIGATORIA && !preRec) {
    faltantes.push("Pre-Recomendación del Comité (modo OBLIGATORIA)");
  } else if (modo === MODOS_COMITE.OPCIONAL && solicitada && !preRec) {
    faltantes.push("Pre-Recomendación del Comité (fue solicitada por Dirección)");
  }

  // Aval Institucional y Recomendación Oficial: OPCIONALES por defecto.
  // Únicamente son obligatorios si Dirección o Administración activó explícitamente "Requiere Aval Institucional".
  const requiereAval = String(ctx.get(C.REQUIERE_AVAL) || "").trim().toUpperCase() === "SI";
  if (requiereAval) {
    const tieneAval = String(ctx.get(C.ES_RECOMENDADO) || "").trim().toUpperCase() === "SI" ||
                      String(ctx.get(C.RECOMENDADO_POR) || "").trim() !== "";
    const recomendacion = String(ctx.get(C.RECOMENDACION) || "").trim().toUpperCase();
    const tieneRecomendacion = Boolean(recomendacion && recomendacion !== "PENDIENTE");
    if (!tieneAval && !tieneRecomendacion) {
      faltantes.push("Aval Institucional o Recomendación Oficial (activado obligatoriamente por Dirección)");
    }
  }

  if (faltantes.length) {
    throw new Error("No se puede aprobar. Faltan etapas: " + faltantes.join(", ") + ".");
  }
}

/**
 * REAPERTURA CONTROLADA (Gerencia/Admin): devuelve el proceso a la última etapa
 * operativa válida y limpia la decisión final. Todo queda auditado.
 */
function reabrirProceso(codigo, motivo) {
  let usuario;
  try {
    usuario = validarPermiso("REABRIR_PROCESO");
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return { ok: false, mensaje: "El sistema está procesando otra transacción." };
  }
  try {
    const ctx = getFilaPorCodigo(codigo);
    const estadoActual = String(ctx.get(C.ESTADO)).toUpperCase();

    if (!ESTADOS_FINALES.includes(estadoActual)) {
      throw new Error("El proceso no está en estado final; no requiere reapertura.");
    }
    if (!String(motivo || "").trim()) {
      throw new Error("Debe indicar el motivo de la reapertura (quedará en el informe).");
    }

    // Determinar etapa operativa de retorno
    let estadoDestino = ESTADOS.REGISTRADO;
    if (ctx.get(C.RECOMENDACION)) estadoDestino = ESTADOS.RECOMENDACION_EMITIDA;
    else if (ctx.get(C.VALORACION_CONCLUSION)) estadoDestino = ESTADOS.VALORACION_COMPLETA;
    else if (ctx.get(C.PRUEBA_RESULTADO)) estadoDestino = ESTADOS.PRUEBA_COMPLETA;
    else if (ctx.get(C.ENTREVISTA_RESULTADO)) estadoDestino = ESTADOS.ENTREVISTA_COMPLETA;
    else if (String(ctx.get(C.DOCUMENTOS_ENTREGADOS)).toUpperCase() === "SI") estadoDestino = ESTADOS.DOCUMENTOS_COMPLETOS;

    const updates = {};
    updates[C.ESTADO] = estadoDestino;
    updates[C.DECISION_FINAL] = DECISIONES.PENDIENTE;
    updates[C.MOTIVO_DECISION] = "";
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "REAPERTURA_PROCESO",
      "Proceso reabierto por " + usuario.email + " desde " + estadoActual + " a " + estadoDestino +
      ". Motivo: " + motivo,
      estadoActual, estadoDestino
    );

    return {
      ok: true,
      mensaje: "Proceso reabierto a etapa " + estadoDestino + ". Decisión final restablecida a PENDIENTE.",
      estado: estadoDestino
    };
  } catch (error) {
    registrarError(codigo, "reabrirProceso", error);
    return { ok: false, mensaje: error.message };
  } finally {
    lock.releaseLock();
  }
}

// =================================================================================================
// 5. ETAPAS OPERATIVAS (FECHA + USUARIO + OBSERVACIÓN)
// =================================================================================================

/** Determina si una hora pertenece al turno MAÑANA (< 13:00) o TARDE (>= 13:00). */
function obtenerTurnoDeHora(horaStr) {
  if (!horaStr) return "MAÑANA";
  if (horaStr instanceof Date) {
    return horaStr.getHours() < 13 ? "MAÑANA" : "TARDE";
  }
  const match = String(horaStr).match(/(\d{1,2}):(\d{2})/);
  if (!match) return "MAÑANA";
  const h = parseInt(match[1], 10);
  return h < 13 ? "MAÑANA" : "TARDE";
}

/** Normaliza una fecha a string YYYY-MM-DD. */
function normalizarFechaCitaYMD(f) {
  if (!f) return "";
  if (f instanceof Date) {
    if (isNaN(f.getTime())) return "";
    return f.getFullYear() + "-" + String(f.getMonth() + 1).padStart(2, "0") + "-" + String(f.getDate()).padStart(2, "0");
  }
  const s = String(f).trim();
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) {
    return m[1] + "-" + String(m[2]).padStart(2, "0") + "-" + String(m[3]).padStart(2, "0");
  }
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  return s.substring(0, 10);
}

/**
 * Valida que el entrevistador no exceda el límite de 2 familias por turno por día.
 * No limita al docente evaluador (pueden rendir varios postulantes a la vez).
 */
function validarCupoTurnoEntrevistador(entrevistador, fecha, hora, codigoActual) {
  const ent = String(entrevistador || "").trim();
  if (!ent || !fecha || !hora) return true;

  const fechaNorm = normalizarFechaCitaYMD(fecha);
  if (!fechaNorm) return true;
  const turnoObjetivo = obtenerTurnoDeHora(hora);
  const maxPermitido = (LIMITES && LIMITES.MAX_CITAS_ENTREVISTADOR_POR_TURNO) || 5;
  const codActualNorm = String(codigoActual || "").trim().toUpperCase();

  // 1. Validar concordancia con franja de atención publicada (si el entrevistador la configuró)
  try {
    const diaSemana = DIAS_ES[fechaAEs(fechaNorm).getDay()];
    const disp = leerDisponibilidad();
    const franjasEnt = disp.filter(function(f) {
      return (f.nombre && f.nombre.toLowerCase().trim() === ent.toLowerCase()) ||
             (f.email && f.email.toLowerCase().trim() === ent.toLowerCase());
    });
    if (franjasEnt.length > 0) {
      const atiendeDia = franjasEnt.some(function(f) { return f.dia === diaSemana; });
      if (!atiendeDia) {
        throw new Error(
          "El entrevistador '" + ent + "' no tiene habilitada atención los días " + diaSemana +
          " según su franja registrada. Por favor seleccione otro entrevistador o fecha."
        );
      }
      const atiendeTurno = franjasEnt.some(function(f) {
        if (f.dia !== diaSemana) return false;
        return obtenerTurnoDeHora(f.horaInicio) === turnoObjetivo || obtenerTurnoDeHora(f.horaFin) === turnoObjetivo;
      });
      if (!atiendeTurno) {
        const nombreTurno = turnoObjetivo === "MAÑANA" ? "Mañana" : "Tarde";
        throw new Error(
          "El entrevistador '" + ent + "' no atiende en el turno " + nombreTurno +
          " los días " + diaSemana + " según su franja registrada. Por favor elija otro turno o entrevistador."
        );
      }
    }
  } catch (errDisp) {
    if (errDisp.message && errDisp.message.indexOf("El entrevistador '") === 0) {
      throw errDisp;
    }
  }

  // 2. Validar límite de 2 familias por turno por día
  const hoja = getSheetPostulaciones();
  const data = hoja.getDataRange().getValues();
  if (data.length < 2) return true;
  const headers = data.shift();
  const map = mapearHeadersArray(headers);

  let conteo = 0;
  for (let i = 0; i < data.length; i++) {
    const row = data[i];
    const cod = String(val(row, map, C.CODIGO) || "").trim().toUpperCase();
    if (cod && cod === codActualNorm) continue; // Excluir la misma postulación si se reprograma

    const entFila = String(map[C.CITA_ENTREVISTADOR] !== undefined ? val(row, map, C.CITA_ENTREVISTADOR) : "").trim();
    if (!entFila || entFila.toLowerCase() !== ent.toLowerCase()) continue;

    const fechaFila = normalizarFechaCitaYMD(val(row, map, C.CITA_FECHA));
    if (fechaFila !== fechaNorm) continue;

    // Verificar si la cita está activa (no ausente, no cancelada, no renunció)
    const estCita = String(val(row, map, C.CITA_ESTADO) || "").toUpperCase();
    if (estCita === "AUSENTE" || estCita === "CANCELADA" || estCita === "CANCELADO") continue;

    const estProc = String(val(row, map, C.ESTADO) || "").toUpperCase();
    if (estProc === ESTADOS.RENUNCIO || estProc === ESTADOS.CERRADO || estProc === ESTADOS.NO_APROBADO) continue;

    const horaFila = val(row, map, C.CITA_HORA);
    const turnoFila = obtenerTurnoDeHora(horaFila);
    if (turnoFila === turnoObjetivo) {
      conteo++;
    }
  }

  if (conteo >= maxPermitido) {
    const nombreTurno = turnoObjetivo === "MAÑANA" ? "Mañana" : "Tarde";
    throw new Error(
      "El entrevistador '" + ent + "' ya tiene el cupo máximo de " + maxPermitido +
      " familias agendadas en el turno " + nombreTurno + " para el día " + fechaNorm +
      ". Por favor elija otro entrevistador, turno o fecha."
    );
  }

  return true;
}

/** 5.1 Entrega de documentos y citación. Observación opcional; valida cupo de entrevistador. */
function registrarEntregaDocumentos(
  codigo, documentosEntregados, documentosFaltantes, observacion,
  fechaCita, horaCita, lugarCita, observacionCita, enviarCalendario,
  entrevistadorAsignado, evaluadorAsignado
) {
  return _transaccionEtapa(codigo, "REGISTRAR_ENTREGA_DOCUMENTOS", function(ctx, usuario) {
    const docs = String(documentosEntregados || "").toUpperCase();
    if (!["SI", "PARCIAL", "NO"].includes(docs)) {
      throw new Error("Estado de documentos inválido. Debe ser SI, PARCIAL o NO.");
    }
    if (fechaCita) validarFechaFutura(fechaCita);
    if (fechaCita && entrevistadorAsignado) {
      validarCupoTurnoEntrevistador(entrevistadorAsignado, fechaCita, horaCita, codigo);
    }

    // Observación no obligatoria
    const obs = String(observacion || "").trim();
    const estadoAnterior = ctx.get(C.ESTADO);
    const estadoNuevo = docs === "SI"
      ? (fechaCita ? ESTADOS.CITA_PROGRAMADA : ESTADOS.DOCUMENTOS_COMPLETOS)
      : (docs === "PARCIAL" ? ESTADOS.DOCUMENTOS_PARCIALES : ESTADOS.DOCUMENTOS_PENDIENTES);

    const updates = {};
    updates[C.DOCUMENTOS_ENTREGADOS] = docs;
    updates[C.DOCUMENTOS_FECHA] = docs === "SI" ? new Date() : "";
    updates[C.DOCUMENTOS_FALTANTES] = "";
    updates[C.DOCUMENTOS_OBS] = obs;
    updates[C.DOCUMENTOS_USUARIO] = usuario.email;
    updates[C.ESTADO] = estadoNuevo;

    if (fechaCita) {
      updates[C.CITA_FECHA] = fechaCita;
      updates[C.CITA_HORA] = horaCita || "";
      updates[C.CITA_LUGAR] = lugarCita || "";
      updates[C.CITA_ESTADO] = "PROGRAMADA";
      updates[C.CITA_OBS] = observacionCita || "";
      updates[C.CITA_USUARIO] = usuario.email;
      if (entrevistadorAsignado !== undefined && ctx.mapa[C.CITA_ENTREVISTADOR] !== undefined) {
        updates[C.CITA_ENTREVISTADOR] = String(entrevistadorAsignado).trim();
      }
      if (evaluadorAsignado !== undefined && ctx.mapa[C.CITA_EVALUADOR] !== undefined) {
        updates[C.CITA_EVALUADOR] = String(evaluadorAsignado).trim();
      }
    }

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "ENTREGA_DOCUMENTOS",
      "Docs: " + docs +
      (fechaCita ? " | Cita: " + fechaCita + " " + (horaCita || "") : "") +
      (entrevistadorAsignado ? " | Entrevistador: " + entrevistadorAsignado : "") +
      (evaluadorAsignado ? " | Evaluador: " + evaluadorAsignado : "") +
      (obs ? " | Obs: " + obs : "") + " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    // Liberar lock inmediatamente antes de invocar APIs lentas de Mail/Calendar
    if (ctx.lock) {
      try { ctx.lock.releaseLock(); } catch (e) {}
    }

    const correos = obtenerCorreosDeFila(ctx.data, ctx.mapa);
    const citarParcial = String(getConfigValue("CITAR_CON_DOCS_PARCIALES", "SI")).toUpperCase() === "SI";

    if (fechaCita && (docs === "SI" || (docs === "PARCIAL" && citarParcial))) {
      try {
        enviarCorreoCitacion(ctx, correos, fechaCita, horaCita, lugarCita, observacionCita, enviarCalendario !== false);
      } catch (errCita) {
        console.warn("Aviso: no se pudo enviar correo de citación: " + errCita.message);
      }
    }
    // HITL: El correo de documentos faltantes no debe enviarse automáticamente por el simple
    // hecho de registrar una observación interna. Requiere acción/botón expreso de secretaría.
    /*
    if (docs !== "SI" && obs) {
      try {
        enviarCorreoDocumentosFaltantes(ctx, correos, obs);
      } catch (errDocs) {
        console.warn("Aviso: no se pudo enviar correo de docs faltantes: " + errDocs.message);
      }
    }
    */

    return { ok: true, mensaje: "Documentación y citación actualizadas correctamente.", estado: estadoNuevo };
  });
}

/** 5.2 Asistencia a entrevista. */
function registrarAsistenciaEntrevista(codigo, asistio) {
  return _transaccionEtapa(codigo, "REGISTRAR_ASISTENCIA", function(ctx, usuario) {
    const estadoAnterior = ctx.get(C.ESTADO);
    const estadoNuevo = asistio ? ESTADOS.ENTREVISTA_EN_PROCESO : ESTADOS.AUSENTE_ENTREVISTA;

    const updates = {};
    updates[C.CITA_ESTADO] = asistio ? "COMPLETADA" : "AUSENTE";
    updates[C.ESTADO] = estadoNuevo;
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "ASISTENCIA_ENTREVISTA",
      (asistio ? "Familia asistió a la entrevista." : "Familia no asistió a la citación.") +
      " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    return { ok: true, mensaje: asistio ? "Asistencia registrada." : "Ausencia registrada.", estado: estadoNuevo };
  });
}

/** 5.3 Entrevista familiar. OBSERVACIÓN SIEMPRE OBLIGATORIA (regla A1). */
function registrarEntrevista(codigo, resultado, puntaje, observacion, datosAdicionales) {
  return _transaccionEtapa(codigo, "REGISTRAR_ENTREVISTA", function(ctx, usuario) {
    const resultadoUpper = String(resultado || "").toUpperCase();
    const obs = String(observacion || "").trim() || (resultadoUpper ? "Resultado de entrevista: " + resultadoUpper : "Datos de entrevista actualizados.");
    const estadoAnterior = ctx.get(C.ESTADO);
    let estadoNuevo = estadoAnterior;

    // Asegurar que las columnas canónicas y nuevas existan en la hoja
    if (ctx.mapa[C.TITULAR_CONTRATO] === undefined ||
        ctx.mapa[C.CI_TITULAR_CONTRATO] === undefined ||
        ctx.mapa[C.DATOS_VERIFICADOS_ENTREVISTA] === undefined ||
        ctx.mapa[C.REQUIERE_AVAL] === undefined) {
      asegurarColumnasPostulaciones(ctx.sheet);
      ctx.mapa = mapearHeaders(ctx.sheet);
    }

    const updates = {};
    updates[C.ENTREVISTA_RESULTADO] = resultadoUpper;
    updates[C.ENTREVISTA_PUNTAJE] = puntaje || "";
    updates[C.ENTREVISTA_FECHA] = new Date();
    updates[C.ENTREVISTA_OBS] = obs;
    updates[C.ENTREVISTA_USUARIO] = usuario.email;

    function setMulti(keys, val) {
      if (val === undefined || val === null || String(val).trim() === "") return;
      const vStr = String(val).trim();
      keys.forEach(function(k) {
        if (k && ctx.mapa[k] !== undefined) updates[k] = vStr;
      });
    }

    // Enriquecimiento de datos familiares y de contexto completados o rectificados en entrevista
    if (datosAdicionales && typeof datosAdicionales === "object") {
      if (datosAdicionales.hermanosColegio !== undefined) {
        updates[C.HERMANOS_COLEGIO] = datosAdicionales.hermanosColegio ? String(datosAdicionales.hermanosColegio).trim() : "NO";
      }
      if (datosAdicionales.cantidadHermanos !== undefined && datosAdicionales.cantidadHermanos !== "") {
        const ch = Number(datosAdicionales.cantidadHermanos) || 0;
        updates[C.CANTIDAD_HERMANOS] = ch;
        if (ch === 0) {
          if (!datosAdicionales.hermanosColegio) updates[C.HERMANOS_COLEGIO] = "NO";
          updates[C.POSICION_HERMANO] = 1;
          updates[C.ES_TERCER_HERMANO] = "NO";
          updates[C.BECA_TERCER_HERMANO] = "NO";
        }
      }
      if (datosAdicionales.posicionHermano !== undefined && datosAdicionales.posicionHermano !== "") {
        updates[C.POSICION_HERMANO] = Number(datosAdicionales.posicionHermano) || 1;
      }
      if (datosAdicionales.esTercerHermano !== undefined && datosAdicionales.esTercerHermano !== "") {
        const tVal = String(datosAdicionales.esTercerHermano).toUpperCase();
        updates[C.ES_TERCER_HERMANO] = tVal;
        updates[C.BECA_TERCER_HERMANO] = tVal;
      }
      if (datosAdicionales.esHijoTrabajador !== undefined && datosAdicionales.esHijoTrabajador !== "") updates[C.HIJO_TRABAJADOR] = String(datosAdicionales.esHijoTrabajador).toUpperCase();
      if (datosAdicionales.detalleTrabajador !== undefined) updates[C.DETALLE_TRABAJADOR] = String(datosAdicionales.detalleTrabajador).trim();
      if (datosAdicionales.colegioProcedencia !== undefined && datosAdicionales.colegioProcedencia !== "") updates[C.COLEGIO_PROCEDENCIA] = String(datosAdicionales.colegioProcedencia).trim();
      if (datosAdicionales.viveCon !== undefined && datosAdicionales.viveCon !== "") updates[C.ENTREVISTA_VIVE_CON] = String(datosAdicionales.viveCon).trim();
      if (datosAdicionales.compromisoFamiliar !== undefined && datosAdicionales.compromisoFamiliar !== "") updates[C.ENTREVISTA_COMPROMISO_FAMILIAR] = String(datosAdicionales.compromisoFamiliar).trim();
      if (datosAdicionales.motivoCambio !== undefined && datosAdicionales.motivoCambio !== "") updates[C.ENTREVISTA_MOTIVO_CAMBIO] = String(datosAdicionales.motivoCambio).trim();
      if (datosAdicionales.obsMedicas !== undefined && datosAdicionales.obsMedicas !== "") updates[C.OBS_MEDICAS_FORMATIVAS] = String(datosAdicionales.obsMedicas).trim();

      // Verificación y rectificación de datos de filiación y titular de contrato
      if (datosAdicionales.titularContrato !== undefined) {
        const titVal = String(datosAdicionales.titularContrato).trim().toUpperCase();
        updates[C.TITULAR_CONTRATO] = titVal;
        setMulti(["Titular Contrato", "Titular del Contrato"], titVal);
      }
      if (datosAdicionales.ciTitularContrato !== undefined) {
        const ciTitVal = String(datosAdicionales.ciTitularContrato).trim();
        updates[C.CI_TITULAR_CONTRATO] = ciTitVal;
        setMulti(["CI Titular Contrato", "CI Titular del Contrato"], ciTitVal);
      }
      if (datosAdicionales.datosVerificados) {
        const txtVerif = datosAdicionales.datosVerificados === "SI"
          ? "VERIFICADO (" + usuario.email + " - " + Utilities.formatDate(new Date(), ZONA_HORARIA, "dd/MM/yyyy HH:mm") + ")"
          : "PENDIENTE";
        updates[C.DATOS_VERIFICADOS_ENTREVISTA] = txtVerif;
        setMulti(["Datos Verificados en Entrevista", "Datos Verificados Entrevista"], txtVerif);
      }

      // Actualizaciones directas si el entrevistador corrigió errores tipográficos
      if (datosAdicionales.nombreEstudiante) {
        const nomEstTrim = String(datosAdicionales.nombreEstudiante).trim().toUpperCase();
        const hasPat = ctx.mapa[C.APELLIDO_PATERNO] !== undefined;
        const hasMat = ctx.mapa[C.APELLIDO_MATERNO] !== undefined;
        if (hasPat && hasMat) {
          const partes = nomEstTrim.split(/\s+/).filter(Boolean);
          if (partes.length === 1) {
            updates[C.NOMBRES] = partes[0];
            updates[C.APELLIDO_PATERNO] = "";
            updates[C.APELLIDO_MATERNO] = "";
          } else if (partes.length === 2) {
            updates[C.NOMBRES] = partes[0];
            updates[C.APELLIDO_PATERNO] = partes[1];
            updates[C.APELLIDO_MATERNO] = "";
          } else if (partes.length === 3) {
            updates[C.NOMBRES] = partes[0];
            updates[C.APELLIDO_PATERNO] = partes[1];
            updates[C.APELLIDO_MATERNO] = partes[2];
          } else {
            updates[C.NOMBRES] = partes.slice(0, partes.length - 2).join(" ");
            updates[C.APELLIDO_PATERNO] = partes[partes.length - 2];
            updates[C.APELLIDO_MATERNO] = partes[partes.length - 1];
          }
        } else if (ctx.mapa[C.NOMBRES] !== undefined) {
          updates[C.NOMBRES] = nomEstTrim;
        }
        setMulti(["Nombre Completo", "Nombre del Postulante", "Nombres y Apellidos del Postulante"], nomEstTrim);
      }

      if (datosAdicionales.ciEstudiante) {
        setMulti([
          "Carnet de identidad del estudiante",
          C.CI_ESTUDIANTE,
          "C.I. Estudiante",
          "Cédula de Identidad del Estudiante"
        ], datosAdicionales.ciEstudiante);
      }

      if (datosAdicionales.nombrePadre) {
        const nomPadTrim = String(datosAdicionales.nombrePadre).trim().toUpperCase();
        const hasPatP = ctx.mapa["Apellido Paterno del Padre"] !== undefined || ctx.mapa["Apellido paterno del Padre o Tutor"] !== undefined;
        const hasMatP = ctx.mapa["Apellido Materno del Padre"] !== undefined || ctx.mapa["Apellido materno del Padre o Tutor"] !== undefined;
        if (hasPatP && hasMatP) {
          const partesP = nomPadTrim.split(/\s+/).filter(Boolean);
          let nP = "", apP = "", amP = "";
          if (partesP.length === 1) { nP = partesP[0]; }
          else if (partesP.length === 2) { nP = partesP[0]; apP = partesP[1]; }
          else if (partesP.length === 3) { nP = partesP[0]; apP = partesP[1]; amP = partesP[2]; }
          else {
            nP = partesP.slice(0, partesP.length - 2).join(" ");
            apP = partesP[partesP.length - 2];
            amP = partesP[partesP.length - 1];
          }
          setMulti(["Nombres del Padre", "Nombres del Padre o Tutor", "Nombre del Padre"], nP);
          setMulti(["Apellido Paterno del Padre", "Apellido paterno del Padre o Tutor"], apP);
          setMulti(["Apellido Materno del Padre", "Apellido materno del Padre o Tutor"], amP);
        } else {
          setMulti(["Nombres del Padre", "Nombres del Padre o Tutor", "Nombre del Padre", "Nombre Completo del Padre"], nomPadTrim);
        }
        setMulti(["Nombre Completo del Padre"], nomPadTrim);
      }

      if (datosAdicionales.ciPadre) {
        setMulti([
          "Número de carnet de identidad",
          "Carnet de Identidad del Padre",
          "C.I. Padre",
          "Cédula de Identidad del Padre / Tutor",
          "Carnet del Padre",
          C.CI_PADRE
        ], datosAdicionales.ciPadre);
      }

      const telPadVal = datosAdicionales.telPadre || datosAdicionales.celularPadre;
      if (telPadVal) {
        setMulti([
          C.CELULAR_PADRE,
          "Teléfono Celular",
          "Número de Celular del Padre / Tutor",
          "Teléfono Celular del Padre",
          "Celular Padre"
        ], telPadVal);
      }

      if (datosAdicionales.nombreMadre) {
        const nomMadTrim = String(datosAdicionales.nombreMadre).trim().toUpperCase();
        const hasPatM = ctx.mapa["Apellido Paterno de la Madre"] !== undefined || ctx.mapa["Apellido paterno de la Madre"] !== undefined;
        const hasMatM = ctx.mapa["Apellido Materno de la Madre"] !== undefined || ctx.mapa["Apellido materno de la Madre"] !== undefined;
        if (hasPatM && hasMatM) {
          const partesM = nomMadTrim.split(/\s+/).filter(Boolean);
          let nM = "", apM = "", amM = "";
          if (partesM.length === 1) { nM = partesM[0]; }
          else if (partesM.length === 2) { nM = partesM[0]; apM = partesM[1]; }
          else if (partesM.length === 3) { nM = partesM[0]; apM = partesM[1]; amM = partesM[2]; }
          else {
            nM = partesM.slice(0, partesM.length - 2).join(" ");
            apM = partesM[partesM.length - 2];
            amM = partesM[partesM.length - 1];
          }
          setMulti(["Nombres de la Madre", "Nombre de la Madre"], nM);
          setMulti(["Apellido Paterno de la Madre", "Apellido paterno de la Madre"], apM);
          setMulti(["Apellido Materno de la Madre", "Apellido materno de la Madre"], amM);
        } else {
          setMulti(["Nombres de la Madre", "Nombre de la Madre", "Nombre Completo de la Madre"], nomMadTrim);
        }
        setMulti(["Nombre Completo de la Madre"], nomMadTrim);
      }

      if (datosAdicionales.ciMadre) {
        setMulti([
          "Número de carnet de identidad de la Madre",
          "Carnet de Identidad de la Madre",
          "C.I. Madre",
          "Cédula de Identidad de la Madre",
          "Carnet de la Madre",
          C.CI_MADRE
        ], datosAdicionales.ciMadre);
      }

      const telMadVal = datosAdicionales.telMadre || datosAdicionales.celularMadre;
      if (telMadVal) {
        setMulti([
          C.CELULAR_MADRE,
          "Teléfono Celular de la Madre",
          "Número de Celular de la Madre",
          "Celular Madre"
        ], telMadVal);
      }
    }

    if (resultadoUpper === "APROBADO") {
      estadoNuevo = ESTADOS.ENTREVISTA_COMPLETA;
    } else if (resultadoUpper === "NO_APROBADO") {
      estadoNuevo = ESTADOS.NO_APROBADO;
      updates[C.DECISION_FINAL] = DECISIONES.NO_APROBADO;
      updates[C.MOTIVO_DECISION] = "NO_APROBADO_EN_ENTREVISTA";
    }
    updates[C.ESTADO] = estadoNuevo;

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "ENTREVISTA_FAMILIAR",
      "Resultado: " + resultadoUpper + (puntaje ? " | Puntaje: " + puntaje : "") +
      " | Obs: " + obs + " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    // Replicación de entrevista familiar si la política es UNIFICADA
    const politicaHermanos = getConfigValue("POLITICA_ENTREVISTA_HERMANOS", POLITICAS_HERMANOS.UNIFICADA);
    const grupo = ctx.get(C.GRUPO_FAMILIAR);
    let hermanosAfectados = 0;
    if (politicaHermanos === POLITICAS_HERMANOS.UNIFICADA && grupo) {
      try {
        const data = ctx.sheet.getDataRange().getValues();
        const headers = data[0];
        const map = mapearHeadersArray(headers);
        for (let r = 1; r < data.length; r++) {
          const rowGrupo = String(val(data[r], map, C.GRUPO_FAMILIAR) || "").trim();
          const codHermano = String(val(data[r], map, C.CODIGO) || "").trim();
          if (rowGrupo === grupo && codHermano && codHermano !== codigo) {
            const rowNumber = r + 1;
            const estadoHAnt = String(val(data[r], map, C.ESTADO) || "");
            const updatesH = {};
            updatesH[C.ENTREVISTA_RESULTADO] = resultadoUpper;
            updatesH[C.ENTREVISTA_PUNTAJE] = puntaje || "";
            updatesH[C.ENTREVISTA_FECHA] = new Date();
            updatesH[C.ENTREVISTA_OBS] = obs + " [Replicado de entrevista familiar unificada: " + codigo + "]";
            updatesH[C.ENTREVISTA_USUARIO] = usuario.email;

            if (datosAdicionales && typeof datosAdicionales === "object") {
              if (datosAdicionales.hermanosColegio) updatesH[C.HERMANOS_COLEGIO] = String(datosAdicionales.hermanosColegio).trim();
              if (datosAdicionales.viveCon) updatesH[C.ENTREVISTA_VIVE_CON] = String(datosAdicionales.viveCon).trim();
              if (datosAdicionales.compromisoFamiliar) updatesH[C.ENTREVISTA_COMPROMISO_FAMILIAR] = String(datosAdicionales.compromisoFamiliar).trim();
            }

            let estadoHNuevo = estadoHAnt;
            if (resultadoUpper === "APROBADO") {
              if (estadoHAnt === ESTADOS.REGISTRADO || estadoHAnt === ESTADOS.EN_REVISION || estadoHAnt === ESTADOS.CITA_AGENDADA) {
                estadoHNuevo = ESTADOS.ENTREVISTA_COMPLETA;
              }
            } else if (resultadoUpper === "NO_APROBADO") {
              estadoHNuevo = ESTADOS.NO_APROBADO;
              updatesH[C.DECISION_FINAL] = DECISIONES.NO_APROBADO;
              updatesH[C.MOTIVO_DECISION] = "NO_APROBADO_EN_ENTREVISTA_FAMILIAR";
            }
            updatesH[C.ESTADO] = estadoHNuevo;
            actualizarFilaBatch(ctx.sheet, rowNumber, map, updatesH);
            registrarHistorial(
              codHermano, "ENTREVISTA_FAMILIAR_UNIFICADA",
              "Resultado unificado de " + codigo + ": " + resultadoUpper + (puntaje ? " (" + puntaje + " pts)" : "") + " | Por: " + usuario.email,
              estadoHAnt, estadoHNuevo
            );
            hermanosAfectados++;
          }
        }
      } catch (errH) {
        registrarError(codigo, "replicarEntrevistaHermanos", errH);
      }
    }

    const msgHermanos = hermanosAfectados > 0 ? " (Replicada a " + hermanosAfectados + " hermano(s) por política unificada)" : "";
    return { ok: true, mensaje: "Entrevista registrada correctamente." + msgHermanos, estado: estadoNuevo };
  });
}

/** 5.4 Evaluación / diagnóstico (DUA). OBSERVACIÓN SIEMPRE OBLIGATORIA (regla A1). */
function registrarPrueba(codigo, resultado, puntajes, observacion, areas, datosPsicologia, cantidadPruebas) {
  return _transaccionEtapa(codigo, "REGISTRAR_PRUEBA", function(ctx, usuario) {
    let resultadoUpper = String(resultado || "").toUpperCase();
    const obs = String(observacion || "").trim() || (resultadoUpper ? "Evaluación/diagnóstico: " + resultadoUpper : "Evaluación registrada.");
    const pts = Array.isArray(puntajes) ? puntajes : ["", "", "", "", ""];
    const ar = Array.isArray(areas) ? areas : ["", "", "", "", ""];
    const estadoAnterior = ctx.get(C.ESTADO);
    let estadoNuevo = estadoAnterior;

    let cantFinal = Number(cantidadPruebas) || (datosPsicologia && Number(datosPsicologia.cantidadPruebas)) || 0;
    if (!cantFinal) {
      for (let k = 0; k < pts.length; k++) {
        if (pts[k] !== "" && pts[k] !== null && pts[k] !== undefined) cantFinal = k + 1;
      }
    }

    const updates = {};
    updates[C.PRUEBA_RESULTADO] = resultadoUpper;
    if (cantFinal > 0 && ctx.mapa[C.PRUEBA_CANTIDAD] !== undefined) {
      updates[C.PRUEBA_CANTIDAD] = Math.max(1, Math.min(5, cantFinal));
    }
    updates[C.PRUEBA_PUNTAJE_1] = pts[0] || "";
    updates[C.PRUEBA_PUNTAJE_2] = pts[1] || "";
    updates[C.PRUEBA_PUNTAJE_3] = pts[2] || "";
    updates[C.PRUEBA_PUNTAJE_4] = pts[3] || "";
    updates[C.PRUEBA_PUNTAJE_5] = pts[4] || "";

    // Áreas o materias específicas evaluadas
    if (ctx.mapa[C.PRUEBA_AREA_1] !== undefined) updates[C.PRUEBA_AREA_1] = ar[0] || "";
    if (ctx.mapa[C.PRUEBA_AREA_2] !== undefined) updates[C.PRUEBA_AREA_2] = ar[1] || "";
    if (ctx.mapa[C.PRUEBA_AREA_3] !== undefined) updates[C.PRUEBA_AREA_3] = ar[2] || "";
    if (ctx.mapa[C.PRUEBA_AREA_4] !== undefined) updates[C.PRUEBA_AREA_4] = ar[3] || "";
    if (ctx.mapa[C.PRUEBA_AREA_5] !== undefined) updates[C.PRUEBA_AREA_5] = ar[4] || "";

    // Pruebas y entrevista psicológica (Paso 3)
    if (datosPsicologia && typeof datosPsicologia === "object") {
      if (datosPsicologia.psicologiaResultado !== undefined && ctx.mapa[C.PSICOLOGIA_RESULTADO] !== undefined) {
        updates[C.PSICOLOGIA_RESULTADO] = String(datosPsicologia.psicologiaResultado || "").trim();
      }
      if (datosPsicologia.psicologiaComentario !== undefined && ctx.mapa[C.PSICOLOGIA_COMENTARIO] !== undefined) {
        updates[C.PSICOLOGIA_COMENTARIO] = String(datosPsicologia.psicologiaComentario || "").trim();
      }
      if (datosPsicologia.psicologiaConducta !== undefined && ctx.mapa[C.PSICOLOGIA_CONDUCTA] !== undefined) {
        updates[C.PSICOLOGIA_CONDUCTA] = String(datosPsicologia.psicologiaConducta || "").trim();
      }

      // Hito final del Paso 3: Conclusión de Valoración
      if (datosPsicologia.conclusionValoracion) {
        const conc = String(datosPsicologia.conclusionValoracion).trim();
        updates[C.VALORACION_CONCLUSION] = conc;
        updates[C.VALORACION_COMPROMISO] = datosPsicologia.compromisosFormativos || "";
        updates[C.VALORACION_PSICOLOGICA] = datosPsicologia.psicologiaResultado || "EVALUADO";
        updates[C.VALORACION_PSICOPEDAGOGICA] = "EVALUADO";
        updates[C.VALORACION_FECHA] = new Date();
        updates[C.VALORACION_USUARIO] = usuario.email;

        if (conc === "NO_REUNE_CONDICIONES") {
          resultadoUpper = "NO_APROBADO";
          updates[C.PRUEBA_RESULTADO] = "NO_APROBADO";
          updates[C.DECISION_FINAL] = DECISIONES.NO_APROBADO;
          updates[C.MOTIVO_DECISION] = "NO_REUNE_CONDICIONES_PSICOPEDAGOGICAS";
        }

        if (datosPsicologia.observacionConfidencial) {
          registrarValoracionConfidencial(
            codigo, conc, datosPsicologia.compromisosFormativos || "",
            datosPsicologia.psicologiaResultado || "EVALUADO", "EVALUADO",
            datosPsicologia.observacionConfidencial, usuario.email
          );
        }
      }
    }

    updates[C.PRUEBA_FECHA] = new Date();
    updates[C.PRUEBA_OBS] = obs;
    updates[C.PRUEBA_USUARIO] = usuario.email;

    if (["APROBADO", "NO_APLICA", "EXENTO"].includes(resultadoUpper)) {
      estadoNuevo = (datosPsicologia && datosPsicologia.conclusionValoracion)
        ? ESTADOS.VALORACION_COMPLETA
        : ESTADOS.PRUEBA_COMPLETA;
    } else if (resultadoUpper === "NO_APROBADO") {
      estadoNuevo = ESTADOS.NO_APROBADO;
      updates[C.DECISION_FINAL] = DECISIONES.NO_APROBADO;
      updates[C.MOTIVO_DECISION] = "NO_APROBADO_EN_PRUEBA";
    }
    updates[C.ESTADO] = estadoNuevo;

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    const detallePruebas = [];
    for (let i = 0; i < 5; i++) {
      if (pts[i] !== "" && pts[i] !== undefined) {
        detallePruebas.push((ar[i] ? ar[i] + ": " : "Prueba " + (i + 1) + ": ") + pts[i]);
      }
    }
    const puntajesText = detallePruebas.join(", ");

    registrarHistorial(
      codigo, "PRUEBA_CONOCIMIENTO",
      (resultadoUpper === "NO_APLICA" || resultadoUpper === "EXENTO")
        ? "Exento de prueba (Enfoque DUA)"
        : "Resultado: " + resultadoUpper + (puntajesText ? " | " + puntajesText : ""),
      estadoAnterior, estadoNuevo
    );
    registrarHistorial(codigo, "PRUEBA_OBSERVACION", "Obs: " + obs + " | Usuario: " + usuario.email, "", "");

    return { ok: true, mensaje: "Evaluación integral y diagnóstico académico guardados correctamente.", estado: estadoNuevo };
  });
}

/**
 * 5.4.1 Guardado autónomo de notas y diagnóstico académico.
 * Permite a docentes evaluadores registrar calificaciones sin necesidad de consolidar la sección psicológica o dictamen.
 */
function registrarNotasDiagnostico(codigo, resultado, puntajes, observacion, areas, cantidadPruebas) {
  return _transaccionEtapa(codigo, "REGISTRAR_PRUEBA", function(ctx, usuario) {
    let resultadoUpper = String(resultado || "").toUpperCase().trim();
    if (!resultadoUpper) resultadoUpper = "APROBADO";
    const obs = String(observacion || "").trim() || "Calificaciones diagnósticas registradas por evaluador.";
    const pts = Array.isArray(puntajes) ? puntajes : ["", "", "", "", ""];
    const ar = Array.isArray(areas) ? areas : ["", "", "", "", ""];
    const estadoAnterior = ctx.get(C.ESTADO);
    let estadoNuevo = estadoAnterior;

    let cantFinal = Number(cantidadPruebas) || 0;
    if (!cantFinal) {
      for (let k = 0; k < pts.length; k++) {
        if (pts[k] !== "" && pts[k] !== null && pts[k] !== undefined) cantFinal = k + 1;
      }
    }

    const updates = {};
    updates[C.PRUEBA_RESULTADO] = resultadoUpper;
    if (cantFinal > 0 && ctx.mapa[C.PRUEBA_CANTIDAD] !== undefined) {
      updates[C.PRUEBA_CANTIDAD] = Math.max(1, Math.min(5, cantFinal));
    }
    updates[C.PRUEBA_PUNTAJE_1] = pts[0] !== undefined ? pts[0] : "";
    updates[C.PRUEBA_PUNTAJE_2] = pts[1] !== undefined ? pts[1] : "";
    updates[C.PRUEBA_PUNTAJE_3] = pts[2] !== undefined ? pts[2] : "";
    updates[C.PRUEBA_PUNTAJE_4] = pts[3] !== undefined ? pts[3] : "";
    updates[C.PRUEBA_PUNTAJE_5] = pts[4] !== undefined ? pts[4] : "";

    if (ctx.mapa[C.PRUEBA_AREA_1] !== undefined) updates[C.PRUEBA_AREA_1] = ar[0] || "";
    if (ctx.mapa[C.PRUEBA_AREA_2] !== undefined) updates[C.PRUEBA_AREA_2] = ar[1] || "";
    if (ctx.mapa[C.PRUEBA_AREA_3] !== undefined) updates[C.PRUEBA_AREA_3] = ar[2] || "";
    if (ctx.mapa[C.PRUEBA_AREA_4] !== undefined) updates[C.PRUEBA_AREA_4] = ar[3] || "";
    if (ctx.mapa[C.PRUEBA_AREA_5] !== undefined) updates[C.PRUEBA_AREA_5] = ar[4] || "";

    updates[C.PRUEBA_FECHA] = new Date();
    updates[C.PRUEBA_OBS] = obs;
    updates[C.PRUEBA_USUARIO] = usuario.email;

    if (["APROBADO", "NO_APLICA", "EXENTO"].includes(resultadoUpper)) {
      if (estadoAnterior !== ESTADOS.VALORACION_COMPLETA && estadoAnterior !== ESTADOS.AUTORIZADO_DIRECCION) {
        estadoNuevo = ESTADOS.PRUEBA_COMPLETA;
      }
    } else if (resultadoUpper === "NO_APROBADO") {
      estadoNuevo = ESTADOS.NO_APROBADO;
      updates[C.DECISION_FINAL] = DECISIONES.NO_APROBADO;
      updates[C.MOTIVO_DECISION] = "NO_APROBADO_EN_PRUEBA";
    }
    updates[C.ESTADO] = estadoNuevo;

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    const detallePruebas = [];
    for (let i = 0; i < 5; i++) {
      if (pts[i] !== "" && pts[i] !== undefined) {
        detallePruebas.push((ar[i] ? ar[i] + ": " : "Prueba " + (i + 1) + ": ") + pts[i]);
      }
    }
    const puntajesText = detallePruebas.join(", ");

    registrarHistorial(
      codigo, "PRUEBA_CALIFICACIONES",
      "Notas guardadas autónomamente: " + (puntajesText || resultadoUpper) + " | Obs: " + obs,
      estadoAnterior, estadoNuevo
    );

    return { ok: true, mensaje: "Calificaciones y diagnóstico académico guardados exitosamente.", estado: estadoNuevo };
  });
}

/**
 * 5.4.2 Guardado autónomo de pruebas y entrevista psicológica.
 * Permite a psicólogos registrar resultados, comentarios y observaciones de conducta de forma independiente.
 */
function registrarEvaluacionPsicologica(codigo, resultadoPsicologia, comentario, conducta) {
  return _transaccionEtapa(codigo, "REGISTRAR_VALORACION", function(ctx, usuario) {
    const resPsico = String(resultadoPsicologia || "").trim();
    const comPsico = String(comentario || "").trim();
    const conPsico = String(conducta || "").trim();

    const updates = {};
    if (ctx.mapa[C.PSICOLOGIA_RESULTADO] !== undefined) updates[C.PSICOLOGIA_RESULTADO] = resPsico;
    if (ctx.mapa[C.PSICOLOGIA_COMENTARIO] !== undefined) updates[C.PSICOLOGIA_COMENTARIO] = comPsico;
    if (ctx.mapa[C.PSICOLOGIA_CONDUCTA] !== undefined) updates[C.PSICOLOGIA_CONDUCTA] = conPsico;

    if (ctx.mapa[C.VALORACION_PSICOLOGICA] !== undefined && !ctx.get(C.VALORACION_PSICOLOGICA)) {
      updates[C.VALORACION_PSICOLOGICA] = resPsico || "EVALUADO";
    }

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "EVALUACION_PSICOLOGICA",
      "Resultado Psicológico: " + (resPsico || "Registrado") + " | Usuario: " + usuario.email,
      "", ""
    );

    return { ok: true, mensaje: "Pruebas y entrevista psicológica guardadas exitosamente." };
  });
}

/** 5.5 Valoración psicopedagógica (5 criterios oficiales). Obs. confidencial obligatoria al aprobar. */
function registrarValoracion(
  codigo, conclusionOficial, compromisosFormativos, psicologica, psicopedagogica, observacionConfidencial
) {
  return _transaccionEtapa(codigo, "REGISTRAR_VALORACION", function(ctx, usuario) {
    const conclusion = String(conclusionOficial || "").trim();
    if (!conclusion) {
      throw new Error("Debe seleccionar una de las 5 conclusiones oficiales de valoración.");
    }
    const aprueba = conclusion !== "NO_REUNE_CONDICIONES";
    const obs = String(observacionConfidencial || "").trim() || ("Conclusión: " + conclusion);

    const estadoAnterior = ctx.get(C.ESTADO);
    let estadoNuevo;
    let mensajeRespuesta = "Valoración psicopedagógica registrada bajo los estándares del gabinete.";

    const updates = {};
    updates[C.VALORACION_CONCLUSION] = conclusion;
    updates[C.VALORACION_COMPROMISO] = compromisosFormativos || "";
    updates[C.VALORACION_PSICOLOGICA] = psicologica || "EVALUADO";
    updates[C.VALORACION_PSICOPEDAGOGICA] = psicopedagogica || "EVALUADO";
    updates[C.VALORACION_FECHA] = new Date();
    updates[C.VALORACION_USUARIO] = usuario.email;

    if (conclusion === "NO_REUNE_CONDICIONES") {
      estadoNuevo = ESTADOS.NO_APROBADO;
      updates[C.DECISION_FINAL] = DECISIONES.NO_APROBADO;
      updates[C.MOTIVO_DECISION] = "NO_REUNE_CONDICIONES_PSICOPEDAGOGICAS";
    } else if (conclusion === "EVALUACION_COMPLEMENTARIA") {
      // Regla institucional:
      // Pasa a Lista de Espera automáticamente, a no ser que cuente con Recomendación Oficial
      // o que por Dirección/Evaluadores se le solicite un Acta de Compromiso Pedagógico.
      const tieneRec = String(ctx.get(C.RECOMENDACION) || "").trim() !== "" ||
                       String(ctx.get(C.ES_RECOMENDADO) || "").toUpperCase() === "SI" ||
                       String(ctx.get(C.PRE_RECOMENDACION_COMITE) || "").trim() !== "" ||
                       String(ctx.get(C.PRIORIDAD_AVAL) || "").toUpperCase() === "SI";
      const tieneComp = Boolean(compromisosFormativos && String(compromisosFormativos).trim()) ||
                        Boolean(String(ctx.get(C.VALORACION_COMPROMISO) || "").trim()) ||
                        Boolean(ctx.get(C.URL_COMPROMISO_DOC)) ||
                        Boolean(ctx.get(C.URL_COMPROMISO_PDF));

      if (tieneRec || tieneComp) {
        estadoNuevo = ESTADOS.VALORACION_COMPLETA;
        // Al reevaluar como complementaria, la decisión de Dirección vuelve a quedar PENDIENTE de definición
        updates[C.DECISION_FINAL] = DECISIONES.PENDIENTE;
        updates[C.DIRECCION_DECISION] = "PENDIENTE";
        updates[C.PARALELO_ASIGNADO] = "";
        try { CacheService.getScriptCache().remove("admisiones_cursos"); } catch (e) {}
        mensajeRespuesta = "Evaluación complementaria registrada con " + (tieneRec ? "Recomendación Oficial" : "Acta de Compromiso Pedagógico") + ". Postulación en consideración de Dirección.";
      } else {
        estadoNuevo = ESTADOS.LISTA_ESPERA;
        updates[C.DECISION_FINAL] = DECISIONES.LISTA_ESPERA;
        updates[C.DIRECCION_DECISION] = "LISTA_ESPERA";
        updates[C.PARALELO_ASIGNADO] = "";
        try { CacheService.getScriptCache().remove("admisiones_cursos"); } catch (e) {}
        updates[C.MOTIVO_DECISION] = "EVALUACION_COMPLEMENTARIA_LISTA_ESPERA";
        mensajeRespuesta = "Evaluación complementaria registrada. El estudiante ha sido asignado a Lista de Espera (a la espera de recomendación oficial o solicitud de Acta de Compromiso).";
      }
    } else {
      estadoNuevo = ESTADOS.VALORACION_COMPLETA;
      // Si el postulante estaba previamente en NO_APROBADO o APROBADO y se actualiza su conclusión, se resetea a PENDIENTE
      if (ctx.get(C.DECISION_FINAL) && ctx.get(C.DECISION_FINAL) !== DECISIONES.PENDIENTE) {
        updates[C.DECISION_FINAL] = DECISIONES.PENDIENTE;
        updates[C.DIRECCION_DECISION] = "PENDIENTE";
        updates[C.PARALELO_ASIGNADO] = "";
        try { CacheService.getScriptCache().remove("admisiones_cursos"); } catch (e) {}
      }
    }

    updates[C.ESTADO] = estadoNuevo;
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarValoracionConfidencial(
      codigo, conclusion, compromisosFormativos, psicologica, psicopedagogica, obs, usuario.email
    );

    registrarHistorial(
      codigo, "VALORACION_PSICOPEDAGOGICA",
      "Conclusión: " + conclusion +
      (compromisosFormativos ? " | Compromisos: " + compromisosFormativos : "") +
      " | Estado: " + estadoNuevo +
      " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    return { ok: true, mensaje: mensajeRespuesta, estado: estadoNuevo };
  });
}

function registrarValoracionConfidencial(
  codigo, conclusion, compromisos, psicologica, psicopedagogica, observacion, usuarioEmail
) {
  const hoja = getOrCreateSheet(HOJA_VALORACIONES, [
    "Fecha", "Usuario", "Código", "Conclusión Oficial",
    "Compromisos Formativos", "Valoración Psicológica", "Valoración Psicopedagógica", "Observación Confidencial"
  ]);

  let usuario = usuarioEmail || "";
  if (!usuario) {
    try {
      const active = Session.getActiveUser();
      usuario = active ? active.getEmail() : "gabinete";
    } catch (e) {
      usuario = "gabinete";
    }
  }

  hoja.appendRow([
    new Date(), usuario, codigo, conclusion || "", compromisos || "",
    psicologica || "", psicopedagogica || "", observacion || ""
  ]);
}

// =================================================================================================
// 6. COMITÉ: SOLICITUD Y PRE-RECOMENDACIÓN (NO AUTORIZA)
// =================================================================================================

/** Dirección solicita al Comité una pre-recomendación (modo OPCIONAL/OBLIGATORIA). */
function solicitarPreRecomendacion(codigo, motivo) {
  return _transaccionEtapa(codigo, "SOLICITAR_PRE_RECOMENDACION", function(ctx, usuario) {
    const modo = obtenerModoComite();
    if (modo === MODOS_COMITE.OCULTA) {
      throw new Error("El Comité está configurado como OCULTO para este proceso.");
    }

    const updates = {};
    updates[C.SOLICITUD_COMITE] = "SI";
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "SOLICITUD_COMITE",
      "Dirección solicita pre-recomendación al Comité. Motivo: " + (motivo || "No especificado") +
      " | Usuario: " + usuario.email,
      ctx.get(C.ESTADO), ctx.get(C.ESTADO)
    );

    enviarNotificacionComite(codigo, obtenerNombreCompletoDeFila(ctx.data, ctx.mapa), motivo);
    return { ok: true, mensaje: "Solicitud enviada al Comité de Admisiones." };
  });
}

/** El Comité emite su pre-recomendación (insumo para Dirección; no autoriza cupo). */
function registrarPreRecomendacion(codigo, valor, detalle) {
  return _transaccionEtapa(codigo, "REGISTRAR_PRE_RECOMENDACION", function(ctx, usuario) {
    const modo = obtenerModoComite();
    if (modo === MODOS_COMITE.OCULTA) {
      throw new Error("El Comité está configurado como OCULTO; no puede registrar pre-recomendaciones.");
    }

    const detalleObs = exigirObservacion(detalle, true, "la Pre-Recomendación del Comité");
    const estadoAnterior = ctx.get(C.ESTADO);

    const updates = {};
    updates[C.PRE_RECOMENDACION_COMITE] = String(valor || "").toUpperCase();
    updates[C.PRE_RECOMENDACION_FECHA] = new Date();
    updates[C.PRE_RECOMENDACION_USUARIO] = usuario.email;
    updates[C.RECOMENDACION_DETALLE] = detalleObs;

    if (estadoAnterior === ESTADOS.VALORACION_COMPLETA) {
      updates[C.ESTADO] = ESTADOS.PRE_RECOMENDACION_EMITIDA;
    }

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "PRE_RECOMENDACION_COMITE",
      "Pre-recomendación: " + valor + " | Detalle: " + detalleObs + " | Usuario: " + usuario.email,
      estadoAnterior, updates[C.ESTADO] || estadoAnterior
    );

    return { ok: true, mensaje: "Pre-recomendación del Comité registrada.", estado: updates[C.ESTADO] || estadoAnterior };
  });
}

/** Recomendación OFICIAL: solo Administración / Dirección (visible solo para ellos). */
function registrarRecomendacion(codigo, recomendacion, detalle) {
  return _transaccionEtapa(codigo, "REGISTRAR_RECOMENDACION", function(ctx, usuario) {
    if (!recomendacion) throw new Error("Debe indicar la recomendación oficial.");
    const obs = exigirObservacion(detalle, String(recomendacion).toUpperCase() === "RECOMENDADO", "recomendar al postulante");

    const estadoAnterior = ctx.get(C.ESTADO);
    const estadoNuevo = ESTADOS.RECOMENDACION_EMITIDA;

    const updates = {};
    updates[C.RECOMENDACION] = String(recomendacion).toUpperCase();
    updates[C.RECOMENDACION_DETALLE] = obs;
    updates[C.RECOMENDACION_FECHA] = new Date();
    updates[C.RECOMENDACION_USUARIO] = usuario.email;
    updates[C.ESTADO] = estadoNuevo;

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "RECOMENDACION_OFICIAL",
      "Recomendación: " + recomendacion + (obs ? " | Detalle: " + obs : "") + " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    return { ok: true, mensaje: "Recomendación oficial registrada.", estado: estadoNuevo };
  });
}

// =================================================================================================
// 7. AVAL INSTITUCIONAL Y PRIORIDADES FAMILIARES (ETAPA ABIERTA)
// =================================================================================================

function registrarAvalRecomendacion(codigo, esRecomendado, recomendadoPor, prioridadAval, detalleAval) {
  return _transaccionEtapa(codigo, "REGISTRAR_RECOMENDACION", function(ctx, usuario) {
    const esRec = (esRecomendado === true || String(esRecomendado).toUpperCase() === "SI") ? "SI" : "NO";

    const updates = {};
    updates[C.ES_RECOMENDADO] = esRec;
    updates[C.RECOMENDADO_POR] = recomendadoPor || "";
    updates[C.PRIORIDAD_AVAL] = prioridadAval || "ALTA";
    updates[C.FECHA_AVAL] = new Date();
    if (detalleAval) updates[C.RECOMENDACION_DETALLE] = detalleAval;
    if (esRec === "SI") updates[C.RECOMENDACION] = "RECOMENDADO";

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "AVAL_RECOMENDACION_ABIERTA",
      "Recomendado: " + esRec + (recomendadoPor ? " | Por: " + recomendadoPor : "") +
      (prioridadAval ? " | Prioridad: " + prioridadAval : "") + " | Usuario: " + usuario.email,
      ctx.get(C.ESTADO), ctx.get(C.ESTADO)
    );

    return { ok: true, mensaje: "Aval de Recomendación Institucional registrado (etapa abierta).", esRecomendado: esRec === "SI" };
  });
}

function guardarPrioridadesFamiliares(codigo, datos) {
  return _transaccionEtapa(codigo, "REGISTRAR_ENTREGA_DOCUMENTOS", function(ctx, usuario) {
    const updates = {};
    const rawHnos = datos.hermanosColegio !== undefined ? String(datos.hermanosColegio).trim() : "";
    const esNo = /^no\b/i.test(rawHnos) || rawHnos === "0";

    if (datos.hermanosColegio !== undefined) {
      updates[C.HERMANOS_COLEGIO] = rawHnos ? rawHnos : "NO";
    }

    const ch = (datos.cantidadHermanos !== undefined && datos.cantidadHermanos !== "") ? Number(datos.cantidadHermanos) : (esNo ? 0 : 0);
    updates[C.CANTIDAD_HERMANOS] = ch;

    if (esNo || ch === 0) {
      updates[C.HERMANOS_COLEGIO] = "NO";
      updates[C.CANTIDAD_HERMANOS] = 0;
      updates[C.POSICION_HERMANO] = (datos.posicionHermano !== undefined && datos.posicionHermano !== "") ? Number(datos.posicionHermano) : 1;
      updates[C.ES_TERCER_HERMANO] = "NO";
      updates[C.BECA_TERCER_HERMANO] = "NO";
    } else {
      updates[C.POSICION_HERMANO] = (datos.posicionHermano !== undefined && datos.posicionHermano !== "")
        ? (Number(datos.posicionHermano) || (ch + 1))
        : (ch + 1);
    }
    if (datos.esTercerHermano !== undefined) {
      const es3 = (datos.esTercerHermano === true || String(datos.esTercerHermano).toUpperCase() === "SI") ? "SI" : "NO";
      updates[C.ES_TERCER_HERMANO] = es3;
      updates[C.BECA_TERCER_HERMANO] = es3;
    }
    if (datos.esHijoTrabajador !== undefined) {
      updates[C.HIJO_TRABAJADOR] = (datos.esHijoTrabajador === true || String(datos.esHijoTrabajador).toUpperCase() === "SI") ? "SI" : "NO";
    }
    if (datos.detalleTrabajador !== undefined) {
      updates[C.DETALLE_TRABAJADOR] = datos.detalleTrabajador;
    }

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "ACTUALIZAR_PRIORIDADES_FAMILIARES",
      "Hermanos: " + (datos.cantidadHermanos !== undefined ? datos.cantidadHermanos : "") +
      " | Beca 3er hermano: " + (datos.esTercerHermano ? "SI" : "NO") +
      " | Hijo de personal: " + (datos.esHijoTrabajador ? "SI" : "NO") +
      " | Usuario: " + usuario.email,
      ctx.get(C.ESTADO), ctx.get(C.ESTADO)
    );

    return { ok: true, mensaje: "Prioridades familiares actualizadas correctamente." };
  });
}

/**
 * Permite a Dirección o Administración activar o desactivar el requisito de Aval Institucional.
 * Por defecto es OPCIONAL; únicamente si se activa pasa a ser OBLIGATORIO para esta postulación.
 */
function activarRequiereAval(codigo, requiereAval) {
  let usuario;
  try {
    usuario = validarPermiso("REGISTRAR_DECISION"); // Dirección o Superadmin/Admin
  } catch (e) {
    return { ok: false, mensaje: e.message };
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, mensaje: "El sistema está ocupado. Intente de nuevo." };
  try {
    const ctx = getFilaPorCodigo(codigo);
    if (ctx.mapa[C.REQUIERE_AVAL] === undefined) {
      asegurarColumnasPostulaciones(ctx.sheet);
      ctx.mapa = mapearHeaders(ctx.sheet);
    }
    const valUpper = (requiereAval === true || String(requiereAval).trim().toUpperCase() === "SI") ? "SI" : "NO";
    const anterior = String(ctx.get(C.REQUIERE_AVAL) || "NO").toUpperCase();

    const updates = {};
    updates[C.REQUIERE_AVAL] = valUpper;
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "CONFIGURACION_AVAL",
      "Requisito de Aval Institucional modificado a: " + valUpper + " | Usuario: " + usuario.email,
      anterior, valUpper
    );

    return {
      ok: true,
      mensaje: valUpper === "SI"
        ? "Aval Institucional activado como OBLIGATORIO para esta postulación."
        : "Aval Institucional establecido como OPCIONAL (por defecto).",
      requiereAval: valUpper === "SI"
    };
  } catch (err) {
    return { ok: false, mensaje: err.message };
  } finally {
    lock.releaseLock();
  }
}

// =================================================================================================
// 8. DECISIÓN DE DIRECCIÓN, PARALELO Y PRERROGATIVAS DE GERENCIA
// =================================================================================================

/** Núcleo de la decisión; usado por Dirección y por override de Gerencia. */
function aplicarDecisionDireccion(ctx, usuario, decision, observacion, cursoAsignado, paraleloAsignado, esOverride, actaFirmada, saltarEtapas) {
  const decisionUpper = String(decision || "").toUpperCase();
  const estadoAnterior = ctx.get(C.ESTADO);
  const esSinRegistroDigital = saltarEtapas === true;

  // Solo Administradores y Superadmins pueden saltarse las etapas
  if (esSinRegistroDigital && !usuario.esSuperadmin && !usuario.esAdmin) {
    throw new Error("Solo Administradores y Superadministradores pueden aprobar omitiendo el registro digital de etapas.");
  }

  const updates = {};
  updates[C.DIRECCION_DECISION] = decisionUpper;
  updates[C.DIRECCION_FECHA] = new Date();
  updates[C.DIRECCION_OBS] = observacion || "";
  updates[C.DIRECCION_USUARIO] = usuario.email;

  if (actaFirmada !== undefined && actaFirmada !== null && actaFirmada !== "") {
    const afVal = String(actaFirmada).toUpperCase() === "SI" ? "SI" : "NO";
    updates[C.ACTA_FIRMADA] = afVal;
    if (afVal === "SI" && !ctx.get(C.FECHA_ACTA_FIRMADA)) {
      updates[C.FECHA_ACTA_FIRMADA] = new Date();
      updates[C.USUARIO_ACTA_FIRMADA] = usuario.email;
    }
  }

  if (decisionUpper === "APROBADO") {
    // La observación es opcional para Dirección
    const obs = String(observacion || "").trim();
    updates[C.DIRECCION_OBS] = obs;

    // Validación de etapas previas: se omite solo si Admin/Superadmin lo autoriza explícitamente
    if (!esSinRegistroDigital) {
      validarEtapasPrevias(ctx);
    }

    let curso = String(cursoAsignado || obtenerCursoPostuladoPorCtx(ctx)).trim();
    if (!curso) throw new Error("No se pudo determinar el curso de ingreso. Asígnelo manualmente.");

    // Paralelo: deducir automáticamente si viene en el curso (ej: "Prekínder A" -> curso base "Prekínder", paralelo "A")
    let paralelo = String(paraleloAsignado || "").trim().toUpperCase();
    if (!paralelo) {
      const matchParalelo = curso.match(/^(.*?)\s+([A-Z])$/i);
      if (matchParalelo) {
        curso = matchParalelo[1].trim();
        paralelo = matchParalelo[2].toUpperCase();
      }
    }

    if (paralelo && !usuario.esSuperadmin && !usuario.esAdmin && !tienePermiso("ASIGNAR_PARALELO", usuario.roles)) {
      throw new Error("Su rol no tiene competencia para asignar paralelo.");
    }

    // Validación de vacante (curso + paralelo) — implementación en Parte B
    if (!hayCupo(curso, paralelo || null)) {
      const estadoNuevo = ESTADOS.LISTA_ESPERA;
      updates[C.CURSO_ASIGNADO] = curso;
      updates[C.DECISION_FINAL] = DECISIONES.LISTA_ESPERA;
      updates[C.MOTIVO_DECISION] = "SIN_CUPO_DISPONIBLE";
      updates[C.ESTADO] = estadoNuevo;

      actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

      registrarHistorial(
        ctx.codigo, esOverride ? "MODIFICACION_DECISION_GERENCIA" : "DIRECCION",
        "Aprobado con mérito pero sin vacante en " + curso +
        (paralelo ? "/" + paralelo : "") + ". Pasa a Lista de Espera. | Usuario: " + usuario.email,
        estadoAnterior, estadoNuevo
      );

      // HITL: El correo de lista de espera NUNCA se envía automáticamente al guardar.
      // Requiere confirmación y autorización humana explícita desde la interfaz.
      // enviarCorreoListaEspera(ctx, curso);

      return {
        ok: false,
        mensaje: "Reúne méritos pero no hay vacante en " + curso + (paralelo ? "/" + paralelo : "") + ". Quedó en Lista de Espera.",
        estado: estadoNuevo
      };
    }

    const estadoNuevo = ESTADOS.APROBADO_CUPO_RESERVADO;
    updates[C.CURSO_ASIGNADO] = curso;
    updates[C.DECISION_FINAL] = DECISIONES.APROBADO;
    updates[C.MOTIVO_DECISION] = esSinRegistroDigital ? "APROBADO_SIN_REGISTRO_DIGITAL" : "APROBADO_DIRECCION";
    updates[C.ESTADO] = estadoNuevo;

    if (paralelo) {
      updates[C.PARALELO_ASIGNADO] = paralelo;
      updates[C.PARALELO_FECHA] = new Date();
      updates[C.PARALELO_USUARIO] = usuario.email;
    }

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);
    try { CacheService.getScriptCache().remove("admisiones_cursos"); } catch (e) {}

    const motivoHistorial = esSinRegistroDigital
      ? "⚠️ APROBADO SIN REGISTRO DIGITAL: el proceso fue realizado en físico pero las etapas no fueron registradas digitalmente. Autorizado por: " + usuario.email
      : "APROBADO con vacante reservada";
    registrarHistorial(
      ctx.codigo, esOverride ? "MODIFICACION_DECISION_GERENCIA" : "DIRECCION",
      motivoHistorial + " en " + curso + (paralelo ? " paralelo " + paralelo : "") +
      ". | Obs: " + obs + " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    // NOTA HITL: El correo de aprobación NUNCA se envía automáticamente al guardar.
    // Solo se envía cuando un directivo hace clic explícito en el botón 'Enviar Correo de Aprobación' de la interfaz.
    const msgAprobacion = esSinRegistroDigital
      ? "Postulación aprobada (proceso físico sin registro digital) en " + curso + (paralelo ? "/" + paralelo : "") + "."
      : "Postulación aprobada con vacante reservada en " + curso + (paralelo ? "/" + paralelo : "") + ".";
    return { ok: true, mensaje: msgAprobacion, estado: estadoNuevo, cursoTexto: curso + (paralelo ? " – Paralelo " + paralelo : ""), sinRegistroDigital: esSinRegistroDigital };

  } else if (decisionUpper === "NO_APROBADO") {
    const estadoNuevo = ESTADOS.NO_APROBADO;
    updates[C.DECISION_FINAL] = DECISIONES.NO_APROBADO;
    updates[C.MOTIVO_DECISION] = "NO_APROBADO_DIRECCION";
    updates[C.ESTADO] = estadoNuevo;
    updates[C.PARALELO_ASIGNADO] = "";

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);
    try { CacheService.getScriptCache().remove("admisiones_cursos"); } catch (e) {}

    registrarHistorial(
      ctx.codigo, esOverride ? "MODIFICACION_DECISION_GERENCIA" : "DIRECCION",
      "NO APROBADO por Dirección. " + (observacion || "") + " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    // NOTA HITL: El correo de no aprobación NUNCA se envía automáticamente al guardar.
    // Requiere confirmación y autorización humana explícita.
    // enviarCorreoNoAprobacion(ctx, observacion);
    return { ok: true, mensaje: "Postulación dictaminada como No Aprobada.", estado: estadoNuevo };

  } else if (decisionUpper === "LISTA_ESPERA") {
    const estadoNuevo = ESTADOS.LISTA_ESPERA;
    let curso = String(cursoAsignado || obtenerCursoPostuladoPorCtx(ctx) || ctx.get(C.CURSO_ASIGNADO) || "").trim();
    if (curso) updates[C.CURSO_ASIGNADO] = curso;
    updates[C.DECISION_FINAL] = DECISIONES.LISTA_ESPERA;
    updates[C.MOTIVO_DECISION] = observacion ? ("LISTA_ESPERA_DIRECCION: " + observacion) : "LISTA_ESPERA_DIRECCION";
    updates[C.ESTADO] = estadoNuevo;
    updates[C.PARALELO_ASIGNADO] = "";

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);
    try { CacheService.getScriptCache().remove("admisiones_cursos"); } catch (e) {}

    registrarHistorial(
      ctx.codigo, esOverride ? "MODIFICACION_DECISION_GERENCIA" : "DIRECCION",
      "Pasa a LISTA DE ESPERA por determinación de Dirección." + (observacion ? " | Obs: " + observacion : "") + " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    // NOTA HITL: El correo de lista de espera NUNCA se envía automáticamente al guardar.
    // Requiere confirmación y autorización humana explícita.
    // try { enviarCorreoListaEspera(ctx, curso); } catch (e) { console.warn("Aviso correo lista espera:", e); }
    return { ok: true, mensaje: "Postulante fijado en Lista de Espera por Dirección. Se liberó cualquier cupo reservado.", estado: estadoNuevo };

  } else if (decisionUpper === "PENDIENTE") {
    const tieneVal = Boolean(ctx.get(C.VALORACION_CONCLUSION));
    const tienePru = Boolean(ctx.get(C.PRUEBA_RESULTADO) && ctx.get(C.PRUEBA_RESULTADO) !== "PENDIENTE");
    const tieneEnt = Boolean(ctx.get(C.ENTREVISTA_RESULTADO) && ctx.get(C.ENTREVISTA_RESULTADO) !== "PENDIENTE");

    let estadoNuevo = ESTADOS.VALORACION_COMPLETA;
    if (!tieneVal && tienePru) estadoNuevo = ESTADOS.PRUEBA_COMPLETA;
    else if (!tieneVal && !tienePru && tieneEnt) estadoNuevo = ESTADOS.ENTREVISTA_COMPLETA;
    else if (!tieneVal && !tienePru && !tieneEnt) estadoNuevo = ESTADOS.DOCUMENTOS_COMPLETOS;

    updates[C.DECISION_FINAL] = DECISIONES.PENDIENTE;
    updates[C.MOTIVO_DECISION] = observacion ? ("PENDIENTE_REEVALUACION: " + observacion) : "PENDIENTE_REEVALUACION";
    updates[C.ESTADO] = estadoNuevo;
    updates[C.PARALELO_ASIGNADO] = "";

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);
    try { CacheService.getScriptCache().remove("admisiones_cursos"); } catch (e) {}

    registrarHistorial(
      ctx.codigo, esOverride ? "MODIFICACION_DECISION_GERENCIA" : "DIRECCION",
      "Decisión de Dirección establecida como PENDIENTE (En reevaluación/consideración)." + (observacion ? " | Obs: " + observacion : "") + " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    return { ok: true, mensaje: "Postulación actualizada a estado Pendiente (En consideración / reevaluación). Se liberó la reserva de cupo.", estado: estadoNuevo };
  }

  throw new Error("Decisión inválida. Use APROBADO, NO_APROBADO, LISTA_ESPERA o PENDIENTE.");
}

/** Decisión estándar de Dirección (respeta bloqueos de estado final). */
function registrarDecisionDireccion(codigo, decision, observacion, cursoAsignado, paraleloAsignado, actaFirmada, saltarEtapas) {
  let usuario;
  try {
    usuario = validarPermiso("APROBAR_DIRECCION");
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, mensaje: "El sistema está procesando otra operación." };

  try {
    const ctx = getFilaPorCodigo(codigo);
    bloquearSiDecisionFinal(ctx, usuario);
    return aplicarDecisionDireccion(ctx, usuario, decision, observacion, cursoAsignado, paraleloAsignado, false, actaFirmada, saltarEtapas === true);
  } catch (error) {
    registrarError(codigo, "registrarDecisionDireccion", error);
    return { ok: false, mensaje: error.message };
  } finally {
    lock.releaseLock();
  }
}

/** GERENCIA: solicita a Dirección revisar/modificar su decisión (queda en el informe). */
function solicitarModificacionDecision(codigo, motivo) {
  let usuario;
  try {
    usuario = validarPermiso("SOLICITAR_MODIFICACION_DECISION");
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
  try {
    const ctx = getFilaPorCodigo(codigo);
    if (!String(motivo || "").trim()) throw new Error("Indique el motivo de la solicitud.");

    registrarHistorial(
      codigo, "SOLICITUD_MODIFICACION_DECISION",
      "Gerencia (" + usuario.email + ") solicita a Dirección revisar la decisión. Motivo: " + motivo,
      ctx.get(C.ESTADO), ctx.get(C.ESTADO)
    );

    enviarNotificacionDireccion(
      codigo,
      obtenerNombreCompletoDeFila(ctx.data, ctx.mapa),
      "Gerencia solicita revisión de la decisión",
      motivo,
      usuario.email
    );

    return { ok: true, mensaje: "Solicitud de revisión enviada a Dirección de Nivel." };
  } catch (error) {
    registrarError(codigo, "solicitarModificacionDecision", error);
    return { ok: false, mensaje: error.message };
  }
}

/** GERENCIA (última palabra): modifica directamente la determinación, aun en estado final. */
function modificarDecisionFinal(codigo, decision, observacion, cursoAsignado, paraleloAsignado) {
  let usuario;
  try {
    usuario = validarPermiso("MODIFICAR_DECISION_FINAL");
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, mensaje: "El sistema está procesando otra operación." };

  try {
    const ctx = getFilaPorCodigo(codigo);
    const decisionAnterior = ctx.get(C.DIRECCION_DECISION);
    const resultado = aplicarDecisionDireccion(ctx, usuario, decision, observacion, cursoAsignado, paraleloAsignado, true);

    // Notificación a Dirección de la modificación ejecutada por Gerencia
    enviarNotificacionDireccion(
      codigo,
      obtenerNombreCompletoDeFila(ctx.data, ctx.mapa),
      "Gerencia modificó la determinación",
      "Decisión anterior: " + (decisionAnterior || "PENDIENTE") + " → Nueva: " + decision +
      ". Observación: " + (observacion || ""),
      usuario.email
    );

    return resultado;
  } catch (error) {
    registrarError(codigo, "modificarDecisionFinal", error);
    return { ok: false, mensaje: error.message };
  } finally {
    lock.releaseLock();
  }
}

/**
 * Permite a Dirección o Administración subir la fotografía o escaneo del Acta de Compromiso firmada.
 * Guarda el archivo en Drive y registra la URL, estado y auditoría.
 */
function registrarFotoActaFirmada(codigo, base64Data, mimeType, fileName) {
  const usuario = validarPermiso("APROBAR_DIRECCION");
  if (!base64Data) throw new Error("No se proporcionó el archivo o fotografía del acta firmada.");

  const driveRes = guardarArchivoActaFirmadaEnDrive(codigo, base64Data, mimeType, fileName);
  if (!driveRes || !driveRes.ok) {
    throw new Error("Error al guardar archivo en Google Drive: " + ((driveRes && driveRes.mensaje) || "Error desconocido"));
  }

  return _transaccionEtapa(codigo, "REGISTRAR_FOTO_ACTA", function(ctx, u) {
    const updates = {};
    updates[C.URL_ACTA_FIRMADA] = driveRes.url;
    updates[C.ACTA_FIRMADA] = "SI";
    updates[C.FECHA_ACTA_FIRMADA] = new Date();
    updates[C.USUARIO_ACTA_FIRMADA] = usuario.email;

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "FOTO_ACTA_FIRMADA",
      "Fotografía/escaneo de Acta Firmada subida a Drive: " + driveRes.url + " | Usuario: " + usuario.email,
      ctx.get(C.ESTADO), ctx.get(C.ESTADO)
    );

    return {
      ok: true,
      mensaje: "Foto del Acta Firmada subida y registrada exitosamente.",
      url: driveRes.url,
      actaFirmada: "SI"
    };
  });
}

// =================================================================================================
// 9. MATRÍCULA Y RENUNCIA
// =================================================================================================

function registrarMatricula(codigo, fechaMatricula, nroRecibo, observacion) {
  return _transaccionEtapa(codigo, "REGISTRAR_MATRICULA", function(ctx, usuario) {
    const estadoAnterior = ctx.get(C.ESTADO);
    const estadoNuevo = ESTADOS.MATRICULADO;

    const updates = {};
    updates[C.MATRICULA_FECHA] = fechaMatricula || new Date();
    updates[C.MATRICULA_RECIBO] = nroRecibo || "";
    updates[C.MATRICULA_OBS] = observacion || "";
    updates[C.ESTADO] = estadoNuevo;

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "MATRICULACION",
      "Matrícula formalizada. Recibo: " + (nroRecibo || "S/N") + " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    return { ok: true, mensaje: "Estudiante formalmente matriculado.", estado: estadoNuevo };
  });
}

function registrarRenuncia(codigo, motivo, observacion) {
  return _transaccionEtapa(codigo, "REGISTRAR_RENUNCIA", function(ctx, usuario) {
    const estadoAnterior = ctx.get(C.ESTADO);
    const estadoNuevo = ESTADOS.RENUNCIO;
    const cursoLiberado = ctx.get(C.CURSO_ASIGNADO) || obtenerCursoPostuladoPorCtx(ctx);

    const updates = {};
    updates[C.RENUNCIA_FECHA] = new Date();
    updates[C.RENUNCIA_MOTIVO] = (motivo || "") + (observacion ? " - " + observacion : "");
    updates[C.ESTADO] = estadoNuevo;

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);
    try { CacheService.getScriptCache().remove("admisiones_cursos"); } catch (e) {}

    registrarHistorial(
      codigo, "RENUNCIA_CUPO",
      "Familia desiste de la vacante en " + cursoLiberado + ". Motivo: " + (motivo || "No especificado") +
      " | Usuario: " + usuario.email,
      estadoAnterior, estadoNuevo
    );

    return {
      ok: true,
      mensaje: "Renuncia registrada. Vacante liberada en " + cursoLiberado + " para reasignación.",
      estado: estadoNuevo,
      cursoLiberado: cursoLiberado
    };
  });
}

/**
 * Crea una plantilla oficial de Contrato de Servicios Educativos en Google Drive
 * si el Superadmin/Admin aún no ha vinculado una.
 */
function crearPlantillaContratoBase() {
  validarPermiso("CONFIGURAR_SISTEMA");
  const cfg = obtenerConfiguracionDinamica();
  const folderDocs = DriveApp.getFolderById(cfg.folderDocsId || DEFAULT_FOLDER_DOCS_ID);
  const anio = cfg.anio || DEFAULT_ANIO_PROCESO;

  const doc = DocumentApp.create("Plantilla Oficial Contrato de Admisiones - Gestión " + anio);
  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(folderDocs);

  const body = doc.getBody();
  body.clear();

  const pTitulo = body.appendParagraph("COLEGIO BRITÁNICO • GESTIÓN <<GESTION>>");
  pTitulo.setHeading(DocumentApp.ParagraphHeading.TITLE);
  pTitulo.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

  const pSub = body.appendParagraph("CONTRATO PRIVADO DE PRESTACIÓN DE SERVICIOS EDUCATIVOS");
  pSub.setHeading(DocumentApp.ParagraphHeading.SUBTITLE);
  pSub.setAlignment(DocumentApp.HorizontalAlignment.CENTER);

  body.appendParagraph("\nConste por el presente documento privado, el cual surtirá los efectos de instrumento público una vez reconocido conforme a ley, el Contrato de Prestación de Servicios Educativos que se celebra al tenor de las siguientes cláusulas:\n");

  body.appendParagraph("CLÁUSULA PRIMERA (DE LAS PARTES CONTRATANTES).-");
  body.appendParagraph("1.1. EL COLEGIO: COLEGIO BRITÁNICO, con personería jurídica y domicilio legal en la ciudad de Santa Cruz de la Sierra, Bolivia, legalmente representado para la suscripción del presente documento.");
  body.appendParagraph("1.2. EL/LA TITULAR DEL CONTRATO: Quien asume la titularidad civil y patrimonial del presente contrato ante la institución, señor(a) <<TITULAR_CONTRATO>>, mayor de edad, hábil por derecho, con C.I. <<CI_TITULAR>>, con domicilio en <<DOMICILIO>> y número de teléfono/celular de contacto <<TELEFONO>>.");
  body.appendParagraph("1.3. PADRES DE FAMILIA: Padre: <<PADRE_NOMBRE>>, con C.I. <<PADRE_CI>>, celular <<PADRE_CELULAR>>. Madre: <<MADRE_NOMBRE>>, con C.I. <<MADRE_CI>>, celular <<MADRE_CELULAR>>.");
  body.appendParagraph("1.4. EL/LA ESTUDIANTE (BENEFICIARIO): Postulante admitido(a) <<NOMBRE_ESTUDIANTE>>, con C.I. <<CI_ESTUDIANTE>>.\n");

  body.appendParagraph("CLÁUSULA SEGUNDA (DEL OBJETO Y UBICACIÓN ACADÉMICA).-");
  body.appendParagraph("EL COLEGIO se compromete a impartir formación académica, valórica e integral al/a la estudiante <<NOMBRE_ESTUDIANTE>> durante la Gestión Escolar <<GESTION>>, en el Curso <<CURSO>>, Paralelo <<PARALELO>>, correspondiente al Turno <<TURNO>>, de conformidad con los planes curriculares vigentes y el Proyecto Educativo Institucional.\n");

  body.appendParagraph("CLÁUSULA TERCERA (DE LAS OBLIGACIONES ECONÓMICAS).-");
  body.appendParagraph("EL/LA TITULAR DEL CONTRATO y los padres se comprometen al cumplimiento oportuno de las obligaciones económicas establecidas para la gestión escolar:");
  body.appendParagraph("• Arancel de Matrícula Institucional: Bs. <<ARANCEL_MATRICULA>>.-");
  body.appendParagraph("• Mensualidad Educativa Base: Bs. <<ARANCEL_MENSUAL>>.- pagadera en las fechas estipuladas en el calendario financiero del Colegio.\n");

  body.appendParagraph("CLÁUSULA CUARTA (DE LA CONVIVENCIA Y CORRESPONSABILIDAD FORMATIVA).-");
  body.appendParagraph("Las partes declaran conocer y aceptar el Reglamento Interno y los principios de corresponsabilidad formativa del Colegio Británico, comprometiéndose a brindar el acompañamiento necesario en el desarrollo pedagógico y disciplinario del estudiante.\n");

  body.appendParagraph("CLÁUSULA QUINTA (DE LA CONFORMIDAD).-");
  body.appendParagraph("En señal de plena conformidad con todas y cada una de las cláusulas precedentes, las partes suscriben el presente contrato en dos ejemplares de un mismo tenor y validez legal en la ciudad de Santa Cruz de la Sierra, a fecha <<FECHA_CONTRATO>>.\n\n");

  body.appendParagraph("_____________________________                 _____________________________");
  body.appendParagraph("         EL COLEGIO                                 TITULAR DEL CONTRATO");
  body.appendParagraph("    Dirección Administrativa                            C.I. <<CI_TITULAR>>");

  doc.saveAndClose();

  setConfigValue("TEMPLATE_CONTRATO_DOC_ID", doc.getId());
  cacheRemove("config");

  registrarHistorial("CONFIG", "PLANTILLA_CONTRATO", "Plantilla base de contrato creada en Drive (ID: " + doc.getId() + ")", "", "");

  return {
    ok: true,
    id: doc.getId(),
    url: doc.getUrl(),
    mensaje: "Plantilla base de contrato generada en Google Drive con éxito."
  };
}

/**
 * Genera el Contrato de Servicios Educativos personalizado para un postulante.
 * Clona la plantilla oficial, reemplaza marcadores con datos verificados y genera PDF.
 */
function generarContratoPersonalizado(codigo) {
  validarPermiso("REGISTRAR_MATRICULA");
  const ctx = getFilaPorCodigo(codigo);
  const cfg = obtenerConfiguracionDinamica();

  let templateId = String(getConfigValue("TEMPLATE_CONTRATO_DOC_ID", "")).trim();
  if (!templateId) {
    const resPlantilla = crearPlantillaContratoBase();
    templateId = resPlantilla.id;
  }

  const templateFile = DriveApp.getFileById(templateId);
  const folderDocs = DriveApp.getFolderById(cfg.folderDocsId || DEFAULT_FOLDER_DOCS_ID);
  const folderPdf = DriveApp.getFolderById(cfg.folderPdfId || DEFAULT_FOLDER_PDF_ID);

  const nombreEstudiante = obtenerNombreCompletoDeFila(ctx.data, ctx.mapa);
  const ciEstudiante = String(ctx.mapa["Carnet de identidad del estudiante"] !== undefined ? ctx.get("Carnet de identidad del estudiante") : "").trim();

  const cursoAsignado = ctx.get(C.CURSO_ASIGNADO) || obtenerCursoPostuladoPorCtx(ctx) || "Por asignar";
  const paraleloAsignado = ctx.get(C.PARALELO_ASIGNADO) || "A";

  // Detección de Turno (Paralelo D = Turno Tarde)
  const esTarde = paraleloAsignado.toUpperCase() === "D" ||
                  cursoAsignado.toUpperCase().endsWith(" D") ||
                  cursoAsignado.toUpperCase().indexOf("PARALELO D") !== -1 ||
                  String(ctx.get("Turno al que postula") || "").toUpperCase().indexOf("TARDE") !== -1;
  const turno = esTarde ? "Tarde" : "Mañana";

  // Datos de Padres
  const nombrePadre = String(ctx.get("Nombre Completo del Padre") || [
    ctx.get("Nombres del Padre") || ctx.get("Nombres del Padre o Tutor") || ctx.get("Nombre del Padre"),
    ctx.get("Apellido Paterno del Padre") || ctx.get("Apellido paterno del Padre o Tutor"),
    ctx.get("Apellido Materno del Padre") || ctx.get("Apellido materno del Padre o Tutor")
  ].filter(Boolean).join(" ")).trim();
  const ciPadre = String(ctx.get(C.CI_PADRE) || ctx.get("Carnet de Identidad del Padre") || ctx.get("C.I. Padre") || ctx.get("Número de carnet de identidad") || ctx.get("Cédula de Identidad del Padre / Tutor") || "").trim();
  const celPadre = String(ctx.get(C.CELULAR_PADRE) || ctx.get("Teléfono Celular") || ctx.get("Número de Celular del Padre / Tutor") || "").trim();

  const nombreMadre = String(ctx.get("Nombre Completo de la Madre") || [
    ctx.get("Nombres de la Madre") || ctx.get("Nombre de la Madre"),
    ctx.get("Apellido Paterno de la Madre") || ctx.get("Apellido paterno de la Madre"),
    ctx.get("Apellido Materno de la Madre") || ctx.get("Apellido materno de la Madre")
  ].filter(Boolean).join(" ")).trim();
  const ciMadre = String(ctx.get(C.CI_MADRE) || ctx.get("Carnet de Identidad de la Madre") || ctx.get("C.I. Madre") || ctx.get("Número de carnet de identidad de la Madre") || ctx.get("Cédula de Identidad de la Madre") || "").trim();
  const celMadre = String(ctx.get(C.CELULAR_MADRE) || ctx.get("Teléfono Celular de la Madre") || ctx.get("Número de Celular de la Madre") || "").trim();

  // Titular del contrato verificado o por defecto
  let titularContrato = String(ctx.get(C.TITULAR_CONTRATO) || ctx.get("Titular del Contrato") || ctx.get("Titular Contrato") || "").trim();
  let ciTitular = String(ctx.get(C.CI_TITULAR_CONTRATO) || ctx.get("CI Titular del Contrato") || ctx.get("CI Titular Contrato") || "").trim();
  if (!titularContrato) {
    titularContrato = nombrePadre || nombreMadre || nombreEstudiante;
    ciTitular = (titularContrato === nombreMadre ? ciMadre : ciPadre) || ciEstudiante;
  }

  const domicilio = String(ctx.get("Dirección del domicilio: Barrio, Calle, Nº") || ctx.get("Dirección domicilio: Barrio, Calle, Nº") || "").trim() || "No especificado";
  const telefono = String(ctx.get(C.TELEFONO_DOMICILIO) || celPadre || celMadre || "").trim() || "No especificado";

  // Aranceles
  const nivel = obtenerNivelDeCurso(cursoAsignado) || "PRIMARIA";
  let arancelMatricula = String(getConfigValue("ARANCEL_MATRICULA_BASE", "2100")).trim();
  let arancelMensual = "2100";
  if (nivel === "INICIAL") {
    arancelMensual = esTarde ? getConfigValue("ARANCEL_BASE_INICIAL_TARDE", "1500") : getConfigValue("ARANCEL_BASE_INICIAL", "1800");
  } else if (nivel === "SECUNDARIA") {
    arancelMensual = esTarde ? getConfigValue("ARANCEL_BASE_SECUNDARIA_TARDE", "2000") : getConfigValue("ARANCEL_BASE_SECUNDARIA", "2400");
  } else {
    arancelMensual = esTarde ? getConfigValue("ARANCEL_BASE_PRIMARIA_TARDE", "1800") : getConfigValue("ARANCEL_BASE_PRIMARIA", "2100");
  }

  const anio = cfg.anio || DEFAULT_ANIO_PROCESO;
  const fechaHoyStr = formatearFechaEspanolOficial(new Date());

  // Copiar plantilla
  const nombreCopia = "Contrato_" + codigo + "_" + nombreEstudiante.replace(/[^a-zA-Z0-9]/g, "_");
  const copiaDoc = templateFile.makeCopy(nombreCopia, folderDocs);
  const doc = DocumentApp.openById(copiaDoc.getId());
  const body = doc.getBody();

  // Mapeo exhaustivo de marcadores
  const tags = {
    "<<NOMBRE_ESTUDIANTE>>": nombreEstudiante,
    "<<CI_ESTUDIANTE>>": ciEstudiante || "S/CI",
    "<<CURSO>>": cursoAsignado,
    "<<PARALELO>>": paraleloAsignado,
    "<<TURNO>>": turno,
    "<<TITULAR_CONTRATO>>": titularContrato,
    "<<CI_TITULAR>>": ciTitular || "S/CI",
    "<<PADRE_NOMBRE>>": nombrePadre || "No registrado",
    "<<PADRE_CI>>": ciPadre || "S/CI",
    "<<PADRE_CELULAR>>": celPadre || "No registrado",
    "<<MADRE_NOMBRE>>": nombreMadre || "No registrada",
    "<<MADRE_CI>>": ciMadre || "S/CI",
    "<<MADRE_CELULAR>>": celMadre || "No registrada",
    "<<DOMICILIO>>": domicilio,
    "<<TELEFONO>>": telefono,
    "<<ARANCEL_MATRICULA>>": arancelMatricula,
    "<<ARANCEL_MENSUAL>>": arancelMensual,
    "<<FECHA_CONTRATO>>": fechaHoyStr,
    "<<GESTION>>": anio,
    "<<CODIGO>>": codigo
  };

  Object.keys(tags).forEach(function(marcador) {
    try {
      reemplazarTexto(body, marcador, tags[marcador]);
    } catch (e) {
      registrarError(codigo, "reemplazarTextoContrato." + marcador, e);
    }
  });

  doc.saveAndClose();

  // Convertir a PDF
  const pdfBlob = copiaDoc.getAs("application/pdf");
  pdfBlob.setName(nombreCopia + ".pdf");
  const pdfFile = folderPdf.createFile(pdfBlob);

  // Persistir en hoja de postulaciones
  const updates = {};
  if (ctx.mapa[C.URL_CONTRATO_DOC] !== undefined) updates[C.URL_CONTRATO_DOC] = copiaDoc.getUrl();
  if (ctx.mapa[C.URL_CONTRATO_PDF] !== undefined) updates[C.URL_CONTRATO_PDF] = pdfFile.getUrl();
  actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

  registrarHistorial(
    codigo, "CONTRATO_GENERADO",
    "Contrato personalizado generado. Titular: " + titularContrato + " (CI: " + ciTitular + ")",
    "", ""
  );

  return {
    ok: true,
    mensaje: "Contrato personalizado generado exitosamente.",
    docUrl: copiaDoc.getUrl(),
    pdfUrl: pdfFile.getUrl(),
    urlDoc: copiaDoc.getUrl(),
    urlPdf: pdfFile.getUrl(),
    pdfDownloadUrl: "https://drive.google.com/uc?export=download&id=" + pdfFile.getId(),
    docId: copiaDoc.getId(),
    pdfId: pdfFile.getId()
  };
}

/**
 * Formatea una fecha en español oficial (ej. '12 de octubre de 2026').
 */
function formatearFechaEspanolOficial(fecha) {
  const f = fecha ? new Date(fecha) : new Date();
  const meses = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"
  ];
  const tz = (typeof ZONA_HORARIA !== "undefined" && ZONA_HORARIA) ? ZONA_HORARIA : "America/La_Paz";
  const dia = Utilities.formatDate(f, tz, "d");
  const mesIndex = parseInt(Utilities.formatDate(f, tz, "M"), 10) - 1;
  const mes = meses[mesIndex] || "enero";
  const anio = Utilities.formatDate(f, tz, "yyyy");
  return dia + " de " + mes + " de " + anio;
}

/**
 * Asegura que cualquier usuario con cuenta del colegio (@tu-colegio.edu.bo)
 * tenga acceso directo de edición sobre el Google Doc del Acta.
 */
function asegurarPermisosEdicionColegio(file) {
  var compartido = false;
  try {
    file.setSharing(DriveApp.Access.DOMAIN, DriveApp.Permission.EDIT);
    compartido = true;
  } catch (e1) {
    Logger.log("Info setSharing DOMAIN: " + e1.message);
  }
  try {
    file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.EDIT);
    compartido = true;
  } catch (e2) {
    Logger.log("Info setSharing DOMAIN_WITH_LINK: " + e2.message);
  }
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.EDIT);
    compartido = true;
  } catch (e3) {
    // Restringido por política de dominio Workspace si no permite público
  }
  return compartido;
}

/**
 * Asegura permisos de lectura y descarga para el archivo PDF oficial.
 */
function asegurarPermisosLecturaColegio(file) {
  var compartido = false;
  try {
    file.setSharing(DriveApp.Access.DOMAIN, DriveApp.Permission.VIEW);
    compartido = true;
  } catch (e1) {}
  try {
    file.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW);
    compartido = true;
  } catch (e2) {}
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    compartido = true;
  } catch (e3) {}
  return compartido;
}

/**
 * Sanitiza el texto del cuerpo del documento para corregir la ciudad a Santa Cruz de la Sierra
 * y asegurar que cualquier mes en inglés sea traducido al español.
 */
function sanitizarYLocalizarActaDoc(body) {
  try {
    body.replaceText("En la ciudad de La Paz", "En la ciudad de Santa Cruz de la Sierra");
    body.replaceText("ciudad de La Paz", "ciudad de Santa Cruz de la Sierra");
    body.replaceText("La Paz,", "Santa Cruz de la Sierra,");
    body.replaceText("La Paz - Bolivia", "Santa Cruz de la Sierra - Bolivia");
    body.replaceText("La Paz", "Santa Cruz de la Sierra");
  } catch (eC) {}

  const mesesEn = {
    "January": "enero", "February": "febrero", "March": "marzo",
    "April": "abril", "May": "mayo", "June": "junio",
    "July": "julio", "August": "agosto", "September": "septiembre",
    "October": "octubre", "November": "noviembre", "December": "diciembre"
  };
  Object.keys(mesesEn).forEach(function(mEn) {
    try {
      body.replaceText("de " + mEn + " de", "de " + mesesEn[mEn] + " de");
      body.replaceText(mEn, mesesEn[mEn]);
    } catch (eM) {}
  });
}

/**
 * Crea el documento plantilla base oficial del Acta de Compromiso Pedagógico y Formativo en Drive
 * con diseño tipográfico y estético de alta fidelidad ejecutivo.
 */
function crearPlantillaCompromisoBase() {
  validarPermiso("CONFIGURAR_SISTEMA");
  const cfg = obtenerConfiguracionDinamica();
  const folderDocs = DriveApp.getFolderById(cfg.folderDocsId || DEFAULT_FOLDER_DOCS_ID);
  const anio = cfg.anio || DEFAULT_ANIO_PROCESO;

  const doc = DocumentApp.create("Plantilla Oficial Acta de Compromiso Formativo - Gestión " + anio);
  const file = DriveApp.getFileById(doc.getId());
  file.moveTo(folderDocs);

  asegurarPermisosEdicionColegio(file);

  const body = doc.getBody();
  body.clear();

  // Configuración de márgenes: Superior, Inferior, Derecho: 2.5 cm (71 pt); Izquierdo: 3.0 cm (85 pt)
  try {
    body.setMarginTop(71);
    body.setMarginBottom(71);
    body.setMarginLeft(85);
    body.setMarginRight(71);
  } catch (eMargen) {}

  // ENCABEZADO INSTITUCIONAL
  const pTit1 = body.appendParagraph("COLEGIO BRITÁNICO SANTA CRUZ");
  pTit1.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  pTit1.setFontFamily("Arial");
  pTit1.setFontSize(14);
  pTit1.setBold(true);
  pTit1.setForegroundColor("#071F3F");
  pTit1.setSpacingAfter(2);

  const pTit2 = body.appendParagraph("SISTEMA INTEGRAL DE ADMISIONES • GESTIÓN ESCOLAR <<GESTION>>");
  pTit2.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  pTit2.setFontFamily("Arial");
  pTit2.setFontSize(9);
  pTit2.setBold(true);
  pTit2.setForegroundColor("#C89B3C");
  pTit2.setSpacingAfter(6);

  const pTit3 = body.appendParagraph("ACTA DE COMPROMISO PEDAGÓGICO Y FORMATIVO INSTITUCIONAL");
  pTit3.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
  pTit3.setFontFamily("Arial");
  pTit3.setFontSize(11.5);
  pTit3.setBold(true);
  pTit3.setForegroundColor("#071F3F");
  pTit3.setSpacingAfter(14);

  // PÁRRAFO DE INTRODUCCIÓN / PREÁMBULO
  const pPreambulo = body.appendParagraph("En la ciudad de Santa Cruz de la Sierra, a fecha <<FECHA_COMPROMISO>>, en el marco del Proceso Oficial de Admisiones y Matrícula para la Gestión Escolar <<GESTION>>, se suscribe la presente ACTA DE COMPROMISO PEDAGÓGICO Y FORMATIVO entre el COLEGIO BRITÁNICO SANTA CRUZ y los representantes legales del/la estudiante admitido(a), al tenor de las siguientes cláusulas y estipulaciones obligatorias:");
  pPreambulo.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
  pPreambulo.setFontFamily("Arial");
  pPreambulo.setFontSize(9.5);
  pPreambulo.setLineSpacing(1.15);
  pPreambulo.setSpacingAfter(10);

  // CLÁUSULA PRIMERA
  const pC1 = body.appendParagraph("CLÁUSULA PRIMERA (DE LA IDENTIFICACIÓN Y REPRESENTACIÓN FAMILIAR).-");
  pC1.setFontFamily("Arial");
  pC1.setFontSize(10);
  pC1.setBold(true);
  pC1.setForegroundColor("#071F3F");
  pC1.setSpacingAfter(4);

  // TABLA DE IDENTIFICACIÓN RESUMIDA
  const tablaDatos = body.appendTable([
    ["ESTUDIANTE ADMITIDO(A):", "<<NOMBRE_ESTUDIANTE>> (C.I. <<CI_ESTUDIANTE>>)", "CURSO Y TURNO:", "<<CURSO>>, Paralelo <<PARALELO>> (Turno <<TURNO>>)"],
    ["TITULAR RESPONSABLE / CONTRATO:", "<<TITULAR_CONTRATO>> (C.I. <<CI_TITULAR>>)", "TELÉFONO DE CONTACTO:", "<<TELEFONO>>"],
    ["PADRES DE FAMILIA:", "Padre: <<PADRE_NOMBRE>> (CI: <<PADRE_CI>>)\nMadre: <<MADRE_NOMBRE>> (CI: <<MADRE_CI>>)", "DOMICILIO REGISTRADO:", "<<DOMICILIO>>"]
  ]);
  try {
    tablaDatos.setBorderColor("#CBD5E1");
    tablaDatos.setBorderWidth(0.75);
    for (var r = 0; r < tablaDatos.getNumRows(); r++) {
      var row = tablaDatos.getRow(r);
      for (var c = 0; c < row.getNumCells(); c++) {
        var cell = row.getCell(c);
        cell.setPaddingTop(3);
        cell.setPaddingBottom(3);
        cell.setPaddingLeft(5);
        cell.setPaddingRight(5);
        if (c % 2 === 0) {
          cell.setBackgroundColor("#F8FAFC");
          cell.editAsText().setFontSize(8.5).setBold(true).setForegroundColor("#071F3F");
        } else {
          cell.setBackgroundColor("#FFFFFF");
          cell.editAsText().setFontSize(8.5).setBold(false).setForegroundColor("#1E293B");
        }
      }
    }
  } catch (eT) {}

  const pSep1 = body.appendParagraph("");
  pSep1.setSpacingAfter(6);

  // CLÁUSULA SEGUNDA
  const pC2 = body.appendParagraph("CLÁUSULA SEGUNDA (DEL ANTECEDENTE DIAGNÓSTICO Y DICTAMEN DE ADMISIÓN).-");
  pC2.setFontFamily("Arial");
  pC2.setFontSize(10);
  pC2.setBold(true);
  pC2.setForegroundColor("#071F3F");
  pC2.setSpacingAfter(3);

  const pC2Txt = body.appendParagraph("Habiéndose llevado a cabo la valoración integral por el Gabinete Psicopedagógico y el Comité Evaluador Institucional, se determinó la incorporación del/la estudiante bajo la condición de dictamen: \"<<CONCLUSION_VALORACION>>\", haciéndose indispensable el acompañamiento formativo, pedagógico y terapéutico coordinado y corresponsable entre la familia y la unidad educativa.");
  pC2Txt.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
  pC2Txt.setFontFamily("Arial");
  pC2Txt.setFontSize(9.5);
  pC2Txt.setLineSpacing(1.15);
  pC2Txt.setSpacingAfter(10);

  // CLÁUSULA TERCERA
  const pC3 = body.appendParagraph("CLÁUSULA TERCERA (DE LOS COMPROMISOS ESPECÍFICOS REQUERIDOS A LA FAMILIA).-");
  pC3.setFontFamily("Arial");
  pC3.setFontSize(10);
  pC3.setBold(true);
  pC3.setForegroundColor("#071F3F");
  pC3.setSpacingAfter(3);

  const pC3Intro = body.appendParagraph("Los padres de familia y/o titulares legales asumen de forma voluntaria, expresa e indeclinable el cumplimiento puntual de los siguientes compromisos y apoyos formativos especializados:");
  pC3Intro.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
  pC3Intro.setFontFamily("Arial");
  pC3Intro.setFontSize(9.5);
  pC3Intro.setLineSpacing(1.15);
  pC3Intro.setSpacingAfter(4);

  // RECUADRO DE COMPROMISOS
  const tablaComp = body.appendTable([
    ["<<COMPROMISOS_DETALLE>>"]
  ]);
  try {
    tablaComp.setBorderColor("#071F3F");
    tablaComp.setBorderWidth(1);
    var cellComp = tablaComp.getRow(0).getCell(0);
    cellComp.setBackgroundColor("#F8FAFC");
    cellComp.setPaddingTop(5);
    cellComp.setPaddingBottom(5);
    cellComp.setPaddingLeft(8);
    cellComp.setPaddingRight(8);
    cellComp.editAsText().setFontSize(9).setFontFamily("Arial").setForegroundColor("#1E293B");
  } catch (eTC) {}

  const pSep2 = body.appendParagraph("");
  pSep2.setSpacingAfter(6);

  // CLÁUSULA CUARTA
  const pC4 = body.appendParagraph("CLÁUSULA CUARTA (DEL SEGUIMIENTO, ORIENTACIÓN Y CORRESPONSABILIDAD).-");
  pC4.setFontFamily("Arial");
  pC4.setFontSize(10);
  pC4.setBold(true);
  pC4.setForegroundColor("#071F3F");
  pC4.setSpacingAfter(3);

  const c4Items = [
    "4.1. La familia se compromete a presentar al Gabinete Psicopedagógico del Colegio los informes trimestrales de avance emitidos por los profesionales o centros externos tratantes.",
    "4.2. Asistir con puntualidad y constancia a todas las reuniones de evaluación, seguimiento y orientación convocadas por la Dirección de Nivel y el cuerpo docente.",
    "4.3. El Colegio Británico brindará los ajustes razonables curriculares y el acompañamiento formativo de acuerdo con el marco pedagógico institucional y el enfoque de Diseño Universal para el Aprendizaje (DUA).",
    "4.4. El incumplimiento sobreviniente de los compromisos asumidos en la presente acta facultará a la Dirección del Colegio a reevaluar las condiciones de permanencia escolar conforme al Reglamento Interno institucional y normativa educativa vigente."
  ];
  c4Items.forEach(function(item) {
    var p = body.appendParagraph(item);
    p.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
    p.setFontFamily("Arial");
    p.setFontSize(9.5);
    p.setLineSpacing(1.15);
    p.setSpacingAfter(3);
  });

  const pSep3 = body.appendParagraph("");
  pSep3.setSpacingAfter(6);

  // CLÁUSULA QUINTA
  const pC5 = body.appendParagraph("CLÁUSULA QUINTA (DE LA CONFORMIDAD Y RATIFICACIÓN).-");
  pC5.setFontFamily("Arial");
  pC5.setFontSize(10);
  pC5.setBold(true);
  pC5.setForegroundColor("#071F3F");
  pC5.setSpacingAfter(3);

  const pC5Txt = body.appendParagraph("En señal de aceptación, compromiso recíproco y pleno acuerdo con todas las obligaciones formativas aquí consignadas, firman las partes en dos ejemplares de igual validez legal en la ciudad de Santa Cruz de la Sierra, a fecha <<FECHA_COMPROMISO>>.");
  pC5Txt.setAlignment(DocumentApp.HorizontalAlignment.JUSTIFY);
  pC5Txt.setFontFamily("Arial");
  pC5Txt.setFontSize(9.5);
  pC5Txt.setLineSpacing(1.15);
  pC5Txt.setSpacingAfter(24);

  // TABLA DE FIRMAS (SIN BORDES)
  const tablaFirmas = body.appendTable([
    [
      "_________________________________________\nDIRECCIÓN ACADÉMICA / GABINETE\nCOLEGIO BRITÁNICO SANTA CRUZ",
      "_________________________________________\nTITULAR / PADRE O MADRE DE FAMILIA\n<<TITULAR_CONTRATO>>\nC.I. <<CI_TITULAR>>"
    ]
  ]);
  try {
    tablaFirmas.setBorderWidth(0);
    for (var rf = 0; rf < tablaFirmas.getNumRows(); rf++) {
      var rowF = tablaFirmas.getRow(rf);
      for (var cf = 0; cf < rowF.getNumCells(); cf++) {
        var cellF = rowF.getCell(cf);
        cellF.editAsText().setFontSize(8.5).setFontFamily("Arial").setForegroundColor("#071F3F");
        for (var pIdx = 0; pIdx < cellF.getNumChildren(); pIdx++) {
          var ch = cellF.getChild(pIdx);
          if (ch.getType() === DocumentApp.ElementType.PARAGRAPH) {
            ch.asParagraph().setAlignment(DocumentApp.HorizontalAlignment.CENTER);
          }
        }
      }
    }
  } catch (eF) {}

  // PIE DE PÁGINA
  try {
    var footer = doc.addFooter();
    var pFoot = footer.appendParagraph("Documento Oficial • Colegio Británico Santa Cruz • Admisiones <<GESTION>> • Código: <<CODIGO>>");
    pFoot.setAlignment(DocumentApp.HorizontalAlignment.CENTER);
    pFoot.setFontFamily("Arial");
    pFoot.setFontSize(8);
    pFoot.setForegroundColor("#64748B");
  } catch (eFoot) {}

  doc.saveAndClose();

  setConfigValue("TEMPLATE_COMPROMISO_DOC_ID", doc.getId());
  cacheRemove("config");

  registrarHistorial("CONFIG", "PLANTILLA_COMPROMISO", "Plantilla base oficial de acta de compromiso generada en Drive (ID: " + doc.getId() + ") con diseño ejecutivo", "", "");

  return {
    ok: true,
    id: doc.getId(),
    url: doc.getUrl(),
    templateDocId: doc.getId(),
    mensaje: "Plantilla base oficial de Acta de Compromiso generada en Google Drive con diseño ejecutivo."
  };
}

/**
 * Paso 1 del flujo de Acta: Prepara y/o abre el Google Doc del postulante para su revisión y edición.
 * Asigna permisos de edición para cualquier usuario del colegio y normaliza fechas y ubicación.
 */
function prepararActaCompromisoDoc(codigo) {
  validarPermiso("REGISTRAR_MATRICULA");
  const ctx = getFilaPorCodigo(codigo);
  const cfg = obtenerConfiguracionDinamica();

  // Verificar si ya existe un documento generado para este postulante
  const urlExistente = String(ctx.get(C.URL_COMPROMISO_DOC) || "").trim();
  if (urlExistente) {
    try {
      const idMatch = urlExistente.match(/[-\w]{25,}/);
      if (idMatch) {
        const docExistente = DriveApp.getFileById(idMatch[0]);
        if (docExistente && !docExistente.isTrashed()) {
          asegurarPermisosEdicionColegio(docExistente);

          try {
            const docD = DocumentApp.openById(docExistente.getId());
            sanitizarYLocalizarActaDoc(docD.getBody());
            docD.saveAndClose();
          } catch (eSan) {}

          const pdfUrlExistente = String(ctx.get(C.URL_COMPROMISO_PDF) || "").trim();
          return {
            ok: true,
            yaExistia: true,
            docUrl: docExistente.getUrl(),
            docId: docExistente.getId(),
            pdfUrl: pdfUrlExistente,
            mensaje: "Documento de Google Docs abierto para revisión. Todo el personal del colegio tiene acceso para editar."
          };
        }
      }
    } catch (eBusqueda) {
      Logger.log("No se pudo reabrir el documento existente, se generará uno nuevo: " + eBusqueda.message);
    }
  }

  // Si no existe, crear a partir de la plantilla oficial
  let templateId = String(getConfigValue("TEMPLATE_COMPROMISO_DOC_ID", "")).trim();
  let templateFile = null;
  if (templateId) {
    try {
      templateFile = DriveApp.getFileById(templateId);
      if (templateFile.isTrashed()) templateFile = null;
    } catch (eTf) {
      templateFile = null;
    }
  }

  if (!templateFile) {
    const resPlantilla = crearPlantillaCompromisoBase();
    templateId = resPlantilla.id;
    templateFile = DriveApp.getFileById(templateId);
  }

  const folderDocs = DriveApp.getFolderById(cfg.folderDocsId || DEFAULT_FOLDER_DOCS_ID);

  const nombreEstudiante = obtenerNombreCompletoDeFila(ctx.data, ctx.mapa);
  const ciEstudiante = String(ctx.mapa["Carnet de identidad del estudiante"] !== undefined ? ctx.get("Carnet de identidad del estudiante") : "").trim();
  const cursoAsignado = ctx.get(C.CURSO_ASIGNADO) || obtenerCursoPostuladoPorCtx(ctx) || "Por asignar";
  const paraleloAsignado = ctx.get(C.PARALELO_ASIGNADO) || "A";

  const esTarde = paraleloAsignado.toUpperCase() === "D" ||
                  cursoAsignado.toUpperCase().endsWith(" D") ||
                  cursoAsignado.toUpperCase().indexOf("PARALELO D") !== -1 ||
                  String(ctx.get("Turno al que postula") || "").toUpperCase().indexOf("TARDE") !== -1;
  const turno = esTarde ? "Tarde" : "Mañana";

  const nombrePadre = String(ctx.get("Nombre Completo del Padre") || [
    ctx.get("Nombres del Padre") || ctx.get("Nombres del Padre o Tutor") || ctx.get("Nombre del Padre"),
    ctx.get("Apellido Paterno del Padre") || ctx.get("Apellido paterno del Padre o Tutor"),
    ctx.get("Apellido Materno del Padre") || ctx.get("Apellido materno del Padre o Tutor")
  ].filter(Boolean).join(" ")).trim();
  const ciPadre = String(ctx.get(C.CI_PADRE) || ctx.get("Carnet de Identidad del Padre") || ctx.get("C.I. Padre") || ctx.get("Número de carnet de identidad") || ctx.get("Cédula de Identidad del Padre / Tutor") || "").trim();
  const celPadre = String(ctx.get(C.CELULAR_PADRE) || ctx.get("Teléfono Celular") || ctx.get("Número de Celular del Padre / Tutor") || "").trim();

  const nombreMadre = String(ctx.get("Nombre Completo de la Madre") || [
    ctx.get("Nombres de la Madre") || ctx.get("Nombre de la Madre"),
    ctx.get("Apellido Paterno de la Madre") || ctx.get("Apellido paterno de la Madre"),
    ctx.get("Apellido Materno de la Madre") || ctx.get("Apellido materno de la Madre")
  ].filter(Boolean).join(" ")).trim();
  const ciMadre = String(ctx.get(C.CI_MADRE) || ctx.get("Carnet de Identidad de la Madre") || ctx.get("C.I. Madre") || ctx.get("Número de carnet de identidad de la Madre") || ctx.get("Cédula de Identidad de la Madre") || "").trim();
  const celMadre = String(ctx.get(C.CELULAR_MADRE) || ctx.get("Teléfono Celular de la Madre") || ctx.get("Número de Celular de la Madre") || "").trim();

  let titularContrato = String(ctx.get(C.TITULAR_CONTRATO) || ctx.get("Titular del Contrato") || ctx.get("Titular Contrato") || "").trim();
  let ciTitular = String(ctx.get(C.CI_TITULAR_CONTRATO) || ctx.get("CI Titular del Contrato") || ctx.get("CI Titular Contrato") || "").trim();
  if (!titularContrato) {
    titularContrato = nombrePadre || nombreMadre || nombreEstudiante;
    ciTitular = (titularContrato === nombreMadre ? ciMadre : ciPadre) || ciEstudiante;
  }

  const domicilio = String(ctx.get("Dirección del domicilio: Barrio, Calle, Nº") || ctx.get("Dirección domicilio: Barrio, Calle, Nº") || "").trim() || "No especificado";
  const telefono = String(ctx.get(C.TELEFONO_DOMICILIO) || celPadre || celMadre || "").trim() || "No especificado";

  const conclusionRaw = String(ctx.get(C.VALORACION_CONCLUSION) || "").trim();
  let conclusionTexto = "Requiere fortalecimiento, se pone a consideración la incorporación (Acta de Compromiso Pedagógico)";
  if (CRITERIOS_VALORACION && CRITERIOS_VALORACION[conclusionRaw]) {
    conclusionTexto = CRITERIOS_VALORACION[conclusionRaw];
  } else if (conclusionRaw) {
    conclusionTexto = conclusionRaw;
  }

  const compromisosRaw = String(ctx.get(C.VALORACION_COMPROMISO) || "").trim();
  let compromisosDetalle = "• Compromiso general de acompañamiento pedagógico, apoyo académico en el hogar y asistencia a citaciones.";
  if (compromisosRaw) {
    const listComp = compromisosRaw.split(/\s*;\s*|\s*\|\s*/).map(function(c){ return c.trim(); }).filter(Boolean);
    if (listComp.length > 0) {
      compromisosDetalle = listComp.map(function(c){ return "• " + c; }).join("\n");
    }
  }

  const anio = cfg.anio || DEFAULT_ANIO_PROCESO;
  const fechaHoyStr = formatearFechaEspanolOficial(new Date());

  const nombreCopia = "Compromiso_" + codigo + "_" + nombreEstudiante.replace(/[^a-zA-Z0-9]/g, "_");
  const copiaDoc = templateFile.makeCopy(nombreCopia, folderDocs);
  asegurarPermisosEdicionColegio(copiaDoc);

  const doc = DocumentApp.openById(copiaDoc.getId());
  const body = doc.getBody();

  // Asegurar márgenes estándar en el documento generado
  try {
    body.setMarginTop(71);
    body.setMarginBottom(71);
    body.setMarginLeft(85);
    body.setMarginRight(71);
  } catch (eM) {}

  const tags = {
    "<<NOMBRE_ESTUDIANTE>>": nombreEstudiante,
    "<<CI_ESTUDIANTE>>": ciEstudiante || "S/CI",
    "<<CURSO>>": cursoAsignado,
    "<<PARALELO>>": paraleloAsignado,
    "<<TURNO>>": turno,
    "<<TITULAR_CONTRATO>>": titularContrato,
    "<<CI_TITULAR>>": ciTitular || "S/CI",
    "<<PADRE_NOMBRE>>": nombrePadre || "No registrado",
    "<<PADRE_CI>>": ciPadre || "S/CI",
    "<<MADRE_NOMBRE>>": nombreMadre || "No registrada",
    "<<MADRE_CI>>": ciMadre || "S/CI",
    "<<DOMICILIO>>": domicilio,
    "<<TELEFONO>>": telefono,
    "<<CONCLUSION_VALORACION>>": conclusionTexto,
    "<<COMPROMISOS_DETALLE>>": compromisosDetalle,
    "<<FECHA_COMPROMISO>>": fechaHoyStr,
    "<<GESTION>>": anio,
    "<<CODIGO>>": codigo
  };

  Object.keys(tags).forEach(function(marcador) {
    try {
      reemplazarTexto(body, marcador, tags[marcador]);
    } catch (e) {
      registrarError(codigo, "reemplazarTextoCompromiso." + marcador, e);
    }
  });

  // Asegurar corrección geográfica y de idioma en español
  sanitizarYLocalizarActaDoc(body);

  doc.saveAndClose();

  const updates = {};
  if (ctx.mapa[C.URL_COMPROMISO_DOC] !== undefined) updates[C.URL_COMPROMISO_DOC] = copiaDoc.getUrl();
  actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

  registrarHistorial(
    codigo, "COMPROMISO_DOC_CREADO",
    "Acta de compromiso preparada en Google Docs para revisión y edición. Titular: " + titularContrato,
    "", ""
  );

  return {
    ok: true,
    yaExistia: false,
    docUrl: copiaDoc.getUrl(),
    docId: copiaDoc.getId(),
    pdfUrl: "",
    mensaje: "Acta de compromiso generada en Google Docs con permisos de edición para todo el colegio."
  };
}

/**
 * Paso 2 del flujo de Acta: Sella y genera el PDF definitivo a partir del Google Doc
 * previamente revisado y editado por Dirección o Evaluadores.
 */
function generarPdfDesdeActaDoc(codigo) {
  validarPermiso("REGISTRAR_MATRICULA");
  const ctx = getFilaPorCodigo(codigo);
  const cfg = obtenerConfiguracionDinamica();

  let urlDoc = String(ctx.get(C.URL_COMPROMISO_DOC) || "").trim();
  let docId = "";
  if (urlDoc) {
    const idMatch = urlDoc.match(/[-\w]{25,}/);
    if (idMatch) docId = idMatch[0];
  }

  // Si aún no se había preparado el Google Doc, generarlo primero
  if (!docId) {
    const resPrep = prepararActaCompromisoDoc(codigo);
    if (!resPrep.ok) throw new Error(resPrep.mensaje || "No se pudo preparar el documento para PDF.");
    docId = resPrep.docId;
    urlDoc = resPrep.docUrl;
  }

  const docFile = DriveApp.getFileById(docId);
  const folderPdf = DriveApp.getFolderById(cfg.folderPdfId || DEFAULT_FOLDER_PDF_ID);

  const nombreEstudiante = obtenerNombreCompletoDeFila(ctx.data, ctx.mapa);
  const nombrePdf = "Compromiso_" + codigo + "_" + nombreEstudiante.replace(/[^a-zA-Z0-9]/g, "_") + ".pdf";

  const pdfBlob = docFile.getAs("application/pdf");
  pdfBlob.setName(nombrePdf);
  const pdfFile = folderPdf.createFile(pdfBlob);

  asegurarPermisosLecturaColegio(pdfFile);

  const updates = {};
  if (ctx.mapa[C.URL_COMPROMISO_PDF] !== undefined) updates[C.URL_COMPROMISO_PDF] = pdfFile.getUrl();
  actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

  registrarHistorial(
    codigo, "COMPROMISO_PDF_GENERADO",
    "Acta de Compromiso oficial sellada en PDF a partir del Google Doc revisado.",
    "", ""
  );

  return {
    ok: true,
    pdfUrl: pdfFile.getUrl(),
    pdfId: pdfFile.getId(),
    docUrl: docFile.getUrl(),
    docId: docFile.getId(),
    pdfDownloadUrl: "https://drive.google.com/uc?export=download&id=" + pdfFile.getId(),
    mensaje: "PDF oficial de Acta de Compromiso generado y sellado exitosamente."
  };
}

/**
 * Función integral compatible: Prepara el documento en Google Docs y genera el PDF oficial.
 */
function generarCompromisoPersonalizado(codigo) {
  const prep = prepararActaCompromisoDoc(codigo);
  const pdf = generarPdfDesdeActaDoc(codigo);
  return {
    ok: true,
    mensaje: "Acta de compromiso personalizada generada exitosamente.",
    docUrl: prep.docUrl,
    pdfUrl: pdf.pdfUrl,
    urlDoc: prep.docUrl,
    urlPdf: pdf.pdfUrl,
    pdfDownloadUrl: pdf.pdfDownloadUrl,
    docId: prep.docId,
    pdfId: pdf.pdfId
  };
}

// =================================================================================================
// 10. CONSULTA DE HERMANOS POSTULANTES (VISIBILIDAD DIRECCIÓN)
// =================================================================================================

/**
 * Devuelve las postulaciones del mismo grupo familiar para que Dirección de Nivel
 * verifique si un hermano ya fue autorizado antes de dictaminar.
 */
function obtenerHermanosDelPostulante(codigo) {
  try {
    validarPermiso("VER_DECISIONES_HERMANOS");
    const ctx = getFilaPorCodigo(codigo);
    const grupo = String(ctx.get(C.GRUPO_FAMILIAR) || "").trim();
    if (!grupo) return { ok: true, grupo: "", hermanos: [] };

    const sheet = ctx.sheet;
    const data = sheet.getDataRange().getValues();
    const headers = data.shift();
    const map = mapearHeadersArray(headers);
    const hermanos = [];

    data.forEach(function(row) {
      const g = String(val(row, map, C.GRUPO_FAMILIAR) || "").trim();
      const cod = String(val(row, map, C.CODIGO) || "").toUpperCase();
      if (g === grupo && cod && cod !== ctx.codigo) {
        hermanos.push({
          codigo: cod,
          nombre: obtenerNombreCompletoDesdeRow(row, map),
          cursoPostulado: obtenerCursoPostuladoDesdeRow(row, map),
          cursoAsignado: val(row, map, C.CURSO_ASIGNADO) || "",
          paraleloAsignado: val(row, map, C.PARALELO_ASIGNADO) || "",
          estado: val(row, map, C.ESTADO) || "",
          decisionFinal: val(row, map, C.DECISION_FINAL) || ""
        });
      }
    });

    return sanitizarParaCliente({ ok: true, grupo: grupo, hermanos: hermanos });
  } catch (error) {
    registrarError(codigo, "obtenerHermanosDelPostulante", error);
    return { ok: false, mensaje: error.message, hermanos: [] };
  }
}

/** Correos de usuarios activos que poseen alguno de los roles indicados. */
function obtenerCorreosPorRoles(roles) {
  const usuarios = obtenerUsuariosInterno();
  return correosUnicos(
    usuarios
      .filter(function(u) {
        return u.activo && u.roles.some(function(r) { return roles.includes(r); });
      })
      .map(function(u) { return u.email; })
  );
}

// =================================================================================================
// 11. CORREOS DE ETAPA (CORRECCIÓN T1 EN CITACIÓN)
// =================================================================================================

/**
 * Citación formal con .ics (VTIMEZONE), evento de Google Calendar y enlace web.
 * CORRECCIÓN T1: el curso se obtiene con obtenerCursoPostuladoPorCtx (antes C.CURSO_POSTULA, inexistente).
 * CORRECCIÓN CALENDARIO: usa obtenerCalendarioInstitucional() (Plan A centralizado).
 */
function enviarCorreoCitacion(ctx, correos, fechaCita, horaCita, lugarCita, observacion, enviarCalendario, entrevistadorParam, evaluadorParam) {
  const nombre = obtenerNombreCompletoDeFila(ctx.data, ctx.mapa);
  const curso = obtenerCursoPostuladoPorCtx(ctx); // <-- T1 CORREGIDO
  const fechaTexto = formatearFechaLarga(fechaCita);
  const lugar = lugarCita || "Colegio Británico - Secretaría y Gabinete Psicopedagógico";
  const obs = observacion || "Asistir puntualmente (10 minutos antes) con la documentación requerida.";
  const entrevistador = entrevistadorParam || (ctx.mapa[C.CITA_ENTREVISTADOR] !== undefined ? ctx.get(C.CITA_ENTREVISTADOR) : "") || "";
  const evaluador = evaluadorParam || (ctx.mapa[C.CITA_EVALUADOR] !== undefined ? ctx.get(C.CITA_EVALUADOR) : "") || "";
  const listaCorreos = correosUnicos(correos);

  let eventoCreadoEnGoogle = false;
  let calendarEventId = "";

  if (enviarCalendario !== false && fechaCita && horaCita) {
    try {
      const cal = obtenerCalendarioInstitucional(); // Plan A
      const inicio = parsearFechaHora(fechaCita, horaCita);
      if (cal && inicio) {
        const fin = new Date(inicio.getTime() + DURACION_CITA_MIN * 60000);
        const evento = cal.createEvent(
          "Cita Admisión: " + nombre + " • Colegio Británico",
          inicio, fin,
          {
            location: lugar,
            description: "Postulante: " + nombre + " (" + ctx.codigo + "). " +
              (curso ? "Curso: " + curso + ".\n" : "") +
              (entrevistador ? "Entrevistador a buscar: " + entrevistador + "\n" : "") +
              (evaluador ? "Evaluador asignado: " + evaluador + "\n" : "") +
              obs,
            sendInvites: true,
            guests: listaCorreos.join(",")
          }
        );
        calendarEventId = evento.getId();
        eventoCreadoEnGoogle = true;
      }
    } catch (calError) {
      registrarError(ctx.codigo, "CalendarApp.createEvent", calError);
    }
  }

  const attachments = [];
  let googleCalLink = "";
  if (fechaCita && horaCita) {
    try {
      const obsCal = obs + (entrevistador ? "\nEntrevistador a buscar: " + entrevistador : "") + (evaluador ? "\nEvaluador asignado: " + evaluador : "");
      const icsData = generarIcsContent(nombre, ctx.codigo, curso, fechaCita, horaCita, lugar, obsCal, DURACION_CITA_MIN);
      if (icsData) {
        attachments.push(Utilities.newBlob(icsData, "text/calendar; charset=utf-8; method=REQUEST", "cita_admision_" + ctx.codigo + ".ics"));
      }
      googleCalLink = generarGoogleCalendarWebLink(nombre, ctx.codigo, curso, fechaCita, horaCita, lugar, obsCal, DURACION_CITA_MIN);
    } catch (icsErr) {
      registrarError(ctx.codigo, "generarIcsContent", icsErr);
    }
  }

  const asunto = "Citación: Entrevista Familiar y Evaluación • " + ctx.codigo + " • Colegio Británico";
  const cuerpoTexto = [
    "Estimada familia:",
    "",
    "Les convocamos a la Entrevista Familiar y Evaluación del postulante:",
    nombre + (curso ? " (" + curso + ")" : ""),
    "",
    "• Código: " + ctx.codigo,
    "• Fecha: " + fechaTexto,
    "• Hora: " + (horaCita || "Por confirmar"),
    "• Lugar: " + lugar,
    entrevistador ? "• Entrevistador asignado (a quién buscar): " + entrevistador : "",
    evaluador ? "• Evaluador asignado (prueba académica): " + evaluador : "",
    "• Indicaciones: " + obs,
    "",
    googleCalLink ? "Enlace para agendar en Google Calendar: " + googleCalLink : "",
    "",
    "Atentamente,",
    "Comité de Admisiones • Colegio Británico"
  ].filter(Boolean).join("\n");

  const cuerpoHtml = [
    "<p style='font-size:14px;'>Estimada familia de <strong>" + escaparHtml(nombre) + "</strong>:</p>",
    "<div style='background:#f8fafc;border-left:4px solid #1558A2;padding:14px;border-radius:6px;margin:16px 0;font-size:14px;'>",
    "  <div><strong>Código:</strong> " + escaparHtml(ctx.codigo) + "</div>",
    "  <div><strong>📅 Fecha:</strong> " + escaparHtml(fechaTexto) + "</div>",
    "  <div><strong>⏰ Hora:</strong> " + escaparHtml(horaCita || "Por confirmar") + "</div>",
    "  <div><strong>📍 Lugar:</strong> " + escaparHtml(lugar) + "</div>",
    entrevistador ? "  <div><strong>👤 Entrevistador asignado (a quién buscar):</strong> " + escaparHtml(entrevistador) + "</div>" : "",
    evaluador ? "  <div><strong>📝 Evaluador asignado (prueba académica):</strong> " + escaparHtml(evaluador) + "</div>" : "",
    "  <div><strong>📋 Indicaciones:</strong> " + escaparHtml(obs) + "</div>",
    "</div>",
    googleCalLink
      ? "<div style='text-align:center;margin:18px 0;'><a href='" + googleCalLink + "' target='_blank' style='background:#1558A2;color:#fff;text-decoration:none;padding:10px 20px;border-radius:8px;font-weight:bold;font-size:14px;display:inline-block;'>📅 Agregar a mi Google Calendar</a></div>"
      : "",
    "<p style='font-size:12px;color:#64748b;'>Se adjunta archivo .ics para importación en cualquier calendario.</p>"
  ].filter(Boolean).join("");

  const envio = enviarCorreosPrivados(correos, asunto, cuerpoTexto, attachments, plantillaHtmlInstitucional("Invitación a Entrevista y Evaluación", cuerpoHtml));

  registrarHistorial(
    ctx.codigo, "CORREO_CITACION",
    (envio.ok ? "Citación enviada" : "Fallo envío citación") +
    (eventoCreadoEnGoogle ? " | Google Calendar ID: " + calendarEventId : "") +
    (attachments.length ? " | Adjunto .ics" : ""),
    "", ""
  );
}

/**
 * Envía la citación formal por correo electrónico a la familia a solicitud del usuario desde la interfaz.
 * Accesible para Secretaría, Entrevistador, Admin y Superadmin.
 */
function enviarCorreoCitacionOficial(codigo) {
  validarPermiso("PROGRAMAR_CITA");
  const ctx = getFilaPorCodigo(codigo);
  const fechaCita = ctx.get(C.CITA_FECHA);
  const horaCita = ctx.get(C.CITA_HORA);
  const lugarCita = ctx.get(C.CITA_LUGAR) || "Colegio Británico - Sala de Entrevistas";
  const obs = ctx.get(C.CITA_OBS) || "";
  const entrevistador = (ctx.mapa[C.CITA_ENTREVISTADOR] !== undefined ? ctx.get(C.CITA_ENTREVISTADOR) : "") || "";
  const evaluador = (ctx.mapa[C.CITA_EVALUADOR] !== undefined ? ctx.get(C.CITA_EVALUADOR) : "") || "";

  if (!fechaCita || !horaCita) {
    throw new Error("No hay fecha y hora de citación asignadas para este postulante.");
  }

  const correos = obtenerCorreosDeFila(ctx.data, ctx.mapa);
  if (!correos || correos.length === 0) {
    throw new Error("No se encontraron correos de contacto registrados para el postulante.");
  }

  enviarCorreoCitacion(ctx, correos, fechaCita, horaCita, lugarCita, obs, true, entrevistador, evaluador);

  return {
    ok: true,
    mensaje: "Citación formal enviada correctamente por correo a: " + correos.join(", ") + "."
  };
}

function enviarCorreoDocumentosFaltantes(ctx, correos, documentosFaltantes) {
  const nombre = obtenerNombreCompletoDeFila(ctx.data, ctx.mapa);
  enviarCorreosPrivados(correos,
    "Documentación pendiente • Admisiones • " + ctx.codigo,
    [
      "Estimada familia:",
      "",
      "La documentación del estudiante " + nombre + " se encuentra pendiente o parcial.",
      "",
      "Documentos faltantes:",
      documentosFaltantes || "Por especificar en Secretaría",
      "",
      "Atentamente,",
      "Secretaría de Admisiones • Colegio Británico"
    ].join("\n"),
    []
  );
}

function enviarCorreoAprobacion(ctx, cursoTexto) {
  const correos = obtenerCorreosDeFila(ctx.data, ctx.mapa);
  const nombre = obtenerNombreCompletoDeFila(ctx.data, ctx.mapa);
  enviarCorreosPrivados(correos,
    "¡Postulación Aprobada! • " + ctx.codigo + " • Colegio Británico",
    [
      "Estimada familia:",
      "",
      "Nos satisface comunicar que la postulación del estudiante " + nombre +
      " ha sido APROBADA para: " + cursoTexto + ".",
      "",
      "Disponen de cinco (5) días hábiles para formalizar la matrícula en Secretaría.",
      "",
      "¡Bienvenidos a la familia del Colegio Británico!",
      "",
      "Atentamente,",
      "Dirección Académica • Colegio Británico"
    ].join("\n"),
    []
  );
}

function enviarCorreoNoAprobacion(ctx, observacion) {
  const correos = obtenerCorreosDeFila(ctx.data, ctx.mapa);
  const nombre = obtenerNombreCompletoDeFila(ctx.data, ctx.mapa);
  enviarCorreosPrivados(correos,
    "Resultado del Proceso de Admisión • " + ctx.codigo,
    [
      "Estimada familia:",
      "",
      "Agradecemos su interés en el Colegio Británico.",
      "En el presente proceso no ha sido posible otorgar una vacante para " + nombre + ".",
      "",
      observacion ? "Observación institucional: " + observacion : "",
      "",
      "Atentamente,",
      "Comité de Admisiones • Colegio Británico"
    ].join("\n"),
    []
  );
}

function enviarCorreoListaEspera(ctx, curso) {
  const correos = obtenerCorreosDeFila(ctx.data, ctx.mapa);
  const nombre = obtenerNombreCompletoDeFila(ctx.data, ctx.mapa);
  enviarCorreosPrivados(correos,
    "Proceso de Admisión - Lista de Espera • " + ctx.codigo,
    [
      "Estimada familia:",
      "",
      "La evaluación de " + nombre + " ha sido favorable por méritos.",
      "Sin embargo, no contamos con vacantes disponibles para " + curso + ".",
      "",
      "El estudiante queda registrado en LISTA DE ESPERA con prioridad institucional.",
      "",
      "Atentamente,",
      "Dirección Académica • Colegio Británico"
    ].join("\n"),
    []
  );
}

function enviarNotificacionComite(codigo, nombre, motivo) {
  const correos = obtenerCorreosPorRoles([ROLES.COMITE]);
  if (!correos.length) return;
  enviarCorreosPrivados(correos,
    "Solicitud de Pre-Recomendación • " + codigo,
    [
      "Estimados miembros del Comité:",
      "",
      "Dirección de Nivel solicita pre-recomendación para el postulante " + nombre + " (" + codigo + ").",
      "Motivo: " + (motivo || "No especificado"),
      "",
      "Ingrese su pre-recomendación en el Sistema de Admisiones.",
      "",
      "Atentamente,",
      "Dirección Académica • Colegio Británico"
    ].join("\n"),
    []
  );
}

function enviarNotificacionDireccion(codigo, nombre, titulo, motivo, usuarioOrigen) {
  const correos = obtenerCorreosPorRoles([ROLES.DIRECCION_NIVEL]);
  if (!correos.length) return;
  enviarCorreosPrivados(correos,
    titulo + " • " + codigo,
    [
      "Estimada Dirección de Nivel:",
      "",
      titulo + " del postulante " + nombre + " (" + codigo + ").",
      "Detalle: " + motivo,
      "Emitido por: " + usuarioOrigen,
      "",
      "Este movimiento queda registrado en la bitácora para el informe de admisiones.",
      "",
      "Atentamente,",
      "Sistema Integral de Admisiones • Colegio Británico"
    ].join("\n"),
    []
  );
}

// =================================================================================================
// FIN DE 04_Proceso.gs — PARTE A
// =================================================================================================

/***************************************************************************************************
 * 04_Proceso.gs • PARTE B — CUPOS, PLAZOS, AGENDA, REPORTES, ANALÍTICA Y ADMINISTRACIÓN
 * -------------------------------------------------------------------------------------------------
 * 20. Cupos por curso + paralelo con confirmaciones de plaza (R1–R5)
 * 21. Plazos / SLA por etapa con responsables
 * 22. Disponibilidad horaria y agenda paralela familiar
 * 23. Reportes: registros con visibilidad restringida, detalle y semáforo de etapas
 * 24. Dashboard ejecutivo y analítica avanzada
 * 25. Auditoría, log de errores y diagnóstico
 * 26. Alertas por correo con responsables + trigger diario
 * 27. Migraciones, backups, catálogos y utilidades de cierre
 ***************************************************************************************************/

// =================================================================================================
// 20. CUPOS POR CURSO + PARALELO (POLÍTICA R1–R5)
// =================================================================================================

/** Ocupación real: por paralelo (con paralelo asignado) y flotante (aprobados sin paralelo). */
function obtenerOcupacionCupos() {
  const cacheado = cacheGet("ocupacion_cupos_v3");
  if (cacheado) return cacheado;

  const resultado = { porParalelo: {}, flotantes: {} };
  const sheet = getSheetPostulaciones();
  const data = sheet.getDataRange().getValues();

  if (data.length >= 2) {
    const headers = data.shift();
    const map = mapearHeadersArray(headers);
    data.forEach(function(row) {
      const estado = String(val(row, map, C.ESTADO) || "").toUpperCase();
      const decision = String(val(row, map, C.DECISION_FINAL) || "").toUpperCase();
      // R5: renuncias, rechazos y cierres NO ocupan vacante
      if (estado === ESTADOS.RENUNCIO || estado === ESTADOS.CERRADO ||
          estado === ESTADOS.NO_APROBADO || decision === DECISIONES.NO_APROBADO) return;
      const ocupa = decision === DECISIONES.APROBADO || ESTADOS_OCUPAN_CUPO.includes(estado);
      if (!ocupa) return;
      const curso = String(val(row, map, C.CURSO_ASIGNADO) || "").trim();
      if (!curso) return;
      const paralelo = String(val(row, map, C.PARALELO_ASIGNADO) || "").trim().toUpperCase();
      const cn = normalizarCurso(curso);
      if (paralelo) {
        const key = cn + "|" + normalizarCurso(paralelo);
        resultado.porParalelo[key] = (resultado.porParalelo[key] || 0) + 1;
      } else {
        resultado.flotantes[cn] = (resultado.flotantes[cn] || 0) + 1;
      }
    });
  }
  cacheSet("ocupacion_cupos_v3", resultado, 120);
  return resultado;
}

/** Cursos activos con vacantes calculadas: Cupo − Confirmados − Aprobados (R2, R4). */
function obtenerCursosInterno() {
  const cacheado = cacheGet("cursos_v3");
  if (cacheado) return cacheado;

  const hoja = asegurarColumnasCursos();
  const data = hoja.getDataRange().getValues();
  if (data.length < 2) return [];

  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  const ocup = obtenerOcupacionCupos();

  const lista = data
    .filter(function(row) {
      const activoRaw = val(row, map, "Activo");
      return activoRaw === undefined || activoRaw === "" || activoRaw === true || String(activoRaw).toUpperCase() === "TRUE";
    })
    .map(function(row) {
      const curso = String(val(row, map, "Curso") || "").trim();
      const paralelo = String(val(row, map, "Paralelo") || "A").trim().toUpperCase();
      const cupo = Number(val(row, map, "Cupo máximo")) || 0;
      const confirmados = Number(val(row, map, "Confirmados Actuales")) || 0;
      const aprobPar = ocup.porParalelo[normalizarCurso(curso) + "|" + normalizarCurso(paralelo)] || 0;
      const vacantes = Math.max(cupo - confirmados - aprobPar, 0);
      return {
        curso: curso,
        paralelo: paralelo,
        nivel: val(row, map, "Nivel") || "",
        cupoMaximo: cupo,
        confirmadosActuales: confirmados,
        aprobadosPostulantes: aprobPar,
        aprobados: aprobPar, // alias retrocompatible con la UI
        vacantes: vacantes,
        activo: true,
        aplicaDUA: String(val(row, map, "Aplica DUA") || "NO").toUpperCase(),
        cantidadPruebas: Number(val(row, map, "Cantidad Pruebas")) || 0
      };
    });

  cacheSet("cursos_v3", lista, 120);
  return lista;
}

/** Resumen agregado por curso (todos sus paralelos) para dashboard y dirección. */
function obtenerResumenCuposPorCurso() {
  const cursos = obtenerCursosInterno();
  const ocup = obtenerOcupacionCupos();
  const resumen = {};
  cursos.forEach(function(c) {
    const cn = normalizarCurso(c.curso);
    if (!resumen[cn]) {
      resumen[cn] = { curso: c.curso, nivel: c.nivel, cupoMaximo: 0, confirmados: 0, aprobados: 0, flotantes: 0, vacantes: 0, paralelos: [] };
    }
    const r = resumen[cn];
    r.cupoMaximo += c.cupoMaximo;
    r.confirmados += c.confirmadosActuales;
    r.aprobados += c.aprobadosPostulantes;
    r.vacantes += c.vacantes;
    r.paralelos.push(c);
  });
  Object.keys(resumen).forEach(function(cn) {
    resumen[cn].flotantes = ocup.flotantes[cn] || 0;
    resumen[cn].vacantes = Math.max(resumen[cn].vacantes - resumen[cn].flotantes, 0);
  });
  return Object.values(resumen);
}

/** R4: validación de vacante por paralelo o a nivel curso. */
function hayCupo(nombreCurso, paralelo) {
  const cursos = obtenerCursosInterno();
  const cn = normalizarCurso(nombreCurso);
  const filas = cursos.filter(function(c) { return normalizarCurso(c.curso) === cn; });
  if (!filas.length) throw new Error("Curso no registrado en el sistema: " + nombreCurso);

  if (paralelo) {
    const pn = normalizarCurso(paralelo);
    const fila = filas.find(function(c) { return normalizarCurso(c.paralelo) === pn; });
    if (!fila) throw new Error("Paralelo no registrado: " + nombreCurso + " " + paralelo);
    return fila.vacantes > 0;
  }
  const ocup = obtenerOcupacionCupos();
  const totalCupo = filas.reduce(function(a, c) { return a + c.cupoMaximo; }, 0);
  const totalConf = filas.reduce(function(a, c) { return a + c.confirmadosActuales; }, 0);
  const totalAprob = filas.reduce(function(a, c) { return a + c.aprobadosPostulantes; }, 0);
  const flot = ocup.flotantes[cn] || 0;
  return (totalCupo - totalConf - totalAprob - flot) > 0;
}

/**
 * Paralelos con vacante disponible y balanceo inteligente de aula.
 * Si el balanceador está habilitado en configuración, analiza la composición de cada
 * paralelo (género, inclusión DUA, procedencia) y sugiere el paralelo óptimo para Dirección.
 * 
 * @param {string} nombreCurso Nombre del curso a postular.
 * @param {string} [codigoPostulante] Código opcional del postulante para calcular afinidad de balance.
 * @return {Array<Object>} Lista de paralelos con vacantes, métricas y recomendación si aplica.
 */
function proponerParalelosDisponibles(nombreCurso, codigoPostulante) {
  const cn = normalizarCurso(nombreCurso);
  const cursos = obtenerCursosInterno()
    .filter(function(c) { return normalizarCurso(c.curso) === cn && c.vacantes > 0; });
  
  if (!cursos.length) return [];

  const balanceadorActivo = String(getConfigValue("BALANCEADOR_HABILITADO", "NO")).toUpperCase() === "SI";

  // Si el balanceador no está activo o no hay postulante especificado, devolvemos la lista estándar
  if (!balanceadorActivo) {
    return cursos.map(function(c) {
      return {
        paralelo: c.paralelo,
        vacantes: c.vacantes,
        cupoMaximo: c.cupoMaximo,
        balanceadorActivo: false,
        recomendado: false,
        razonRecomendacion: ""
      };
    });
  }

  // Criterios activos
  const critGenero = String(getConfigValue("BALANCEADOR_CRITERIO_GENERO", "SI")).toUpperCase() === "SI";
  const critDua = String(getConfigValue("BALANCEADOR_CRITERIO_DUA", "SI")).toUpperCase() === "SI";
  const critProcedencia = String(getConfigValue("BALANCEADOR_CRITERIO_PROCEDENCIA", "NO")).toUpperCase() === "SI";

  // Obtener datos del postulante si se proporcionó código
  let postulante = null;
  if (codigoPostulante) {
    try {
      postulante = obtenerPostulantePorCodigo(codigoPostulante);
    } catch(e) {}
  }

  // Leer todas las postulaciones aprobadas/matriculadas en este curso para analizar distribución actual
  const statsPorParalelo = {};
  cursos.forEach(function(c) {
    const pKey = c.paralelo.toUpperCase();
    statsPorParalelo[pKey] = {
      paralelo: c.paralelo,
      vacantes: c.vacantes,
      cupoMaximo: c.cupoMaximo,
      totalAsignados: 0,
      varones: 0,
      mujeres: 0,
      casosDua: 0,
      colegiosProcedencia: {}
    };
  });

  try {
    const sheet = getSheetPostulaciones();
    const data = sheet.getDataRange().getValues();
    if (data.length > 1) {
      const headers = data.shift();
      const map = mapearHeadersArray(headers);

      data.forEach(function(row) {
        const cursoRow = val(row, map, C.CURSO_ASIGNADO) || val(row, map, C.CURSO_POSTULA);
        if (normalizarCurso(cursoRow) !== cn) return;

        const parRow = String(val(row, map, C.PARALELO_ASIGNADO) || "").trim().toUpperCase();
        if (!parRow || !statsPorParalelo[parRow]) return;

        const estadoRow = val(row, map, C.ESTADO);
        if ([ESTADOS.APROBADO, ESTADOS.NOTIFICADO, ESTADOS.MATRICULADO].indexOf(estadoRow) !== -1) {
          const stats = statsPorParalelo[parRow];
          stats.totalAsignados++;

          // Género
          const gen = String(val(row, map, "Género") || val(row, map, "Sexo") || "").trim().toUpperCase();
          if (gen === "M" || gen === "MASCULINO" || gen === "VARON" || gen === "VARÓN") {
            stats.varones++;
          } else if (gen === "F" || gen === "FEMENINO" || gen === "MUJER") {
            stats.mujeres++;
          }

          // DUA / Necesidad educativa especial
          const reqApo = String(val(row, map, C.DOC_NEE) || val(row, map, "Requiere Apoyo") || "").toUpperCase();
          if (reqApo === "SI" || reqApo === "TRUE" || reqApo === "APROBADO") {
            stats.casosDua++;
          }

          // Procedencia
          const colOrig = String(val(row, map, C.COLEGIO_PROCEDENCIA) || "").trim().toUpperCase();
          if (colOrig) {
            stats.colegiosProcedencia[colOrig] = (stats.colegiosProcedencia[colOrig] || 0) + 1;
          }
        }
      });
    }
  } catch(errStats) {
    console.warn("Aviso en stats de paralelos:", errStats);
  }

  // Modelo Matemático y Estadístico Multicriterio (ICE: Índice Compuesto de Equilibrio)
  let mejorParalelo = null;
  let maxIce = -1;

  const listaResultados = cursos.map(function(c) {
    const pKey = c.paralelo.toUpperCase();
    const st = statsPorParalelo[pKey] || {
      paralelo: c.paralelo, vacantes: c.vacantes, totalAsignados: 0,
      varones: 0, mujeres: 0, casosDua: 0, colegiosProcedencia: {}
    };

    const razones = [];
    const nActual = st.totalAsignados;
    const nFuturo = nActual + 1;
    const cupoMax = Math.max(c.cupoMaximo || 30, 1);

    // 1. Dimensión de Género: Distancia a la Paridad Ideal (p = 0.5)
    let vFuturo = st.varones;
    let mFuturo = st.mujeres;
    let deltaGenero = 0;

    if (postulante) {
      const genPost = String(postulante["Género"] || postulante["Sexo"] || "").trim().toUpperCase();
      const esVaron = (genPost === "M" || genPost === "MASCULINO" || genPost === "VARON" || genPost === "VARÓN");
      const esMujer = (genPost === "F" || genPost === "FEMENINO" || genPost === "MUJER");
      if (esVaron) vFuturo++;
      else if (esMujer) mFuturo++;

      const pVaron = vFuturo / nFuturo;
      deltaGenero = Math.abs(pVaron - 0.5);

      if (deltaGenero <= 0.08) {
        razones.push("Paridad de género óptima (~50/50)");
      } else if (esVaron && st.varones <= st.mujeres) {
        razones.push("Equilibra la proporción varones/mujeres");
      } else if (esMujer && st.mujeres <= st.varones) {
        razones.push("Equilibra la proporción varones/mujeres");
      }
    }

    // 2. Dimensión DUA / Inclusión Curricular (Densidad Cuadrática de Sobrecarga Áulica)
    let duaFuturo = st.casosDua;
    let cargaDua = 0;
    if (postulante) {
      const postEsDua = (
        String(postulante[C.DOC_NEE] || "").toUpperCase() === "SI" ||
        String(postulante["Requiere Apoyo"] || "").toUpperCase() === "SI"
      );
      if (postEsDua) duaFuturo++;
      const densidadDua = duaFuturo / cupoMax;
      cargaDua = Math.pow(densidadDua, 2) * 100;

      if (postEsDua && duaFuturo <= 1) {
        razones.push("Baja densidad de adaptaciones curriculares DUA");
      }
    }

    // 3. Dimensión de Procedencia Escolar (Índice de Entropía de Shannon H')
    let entropiaShannon = 0;
    const colegios = Object.assign({}, st.colegiosProcedencia);
    if (postulante) {
      const colPost = String(postulante[C.COLEGIO_PROCEDENCIA] || "").trim().toUpperCase();
      if (colPost) colegios[colPost] = (colegios[colPost] || 0) + 1;
    }
    const totalColegios = Object.keys(colegios).reduce(function(acc, k) { return acc + colegios[k]; }, 0);
    if (totalColegios > 0) {
      Object.keys(colegios).forEach(function(k) {
        const p = colegios[k] / totalColegios;
        if (p > 0) entropiaShannon -= (p * Math.log(p));
      });
    }
    if (entropiaShannon > 1.2) {
      razones.push("Alta heterogeneidad de colegios de procedencia");
    }

    // 4. Cálculo del ICE (Índice Compuesto de Equilibrio: 0 a 100)
    let scoreGenero = Math.max(0, 100 - (deltaGenero * 200));
    let scoreDua = Math.max(0, 100 - (cargaDua * 8));
    let scoreEntropia = Math.min(100, Math.round(entropiaShannon * 50));
    let scoreVacantes = Math.min(100, Math.round((c.vacantes / cupoMax) * 100));

    let pesoG = critGenero ? 0.40 : 0;
    let pesoD = critDua ? 0.35 : 0;
    let pesoP = critProcedencia ? 0.15 : 0;
    let pesoV = 0.10;
    let sumaPesos = pesoG + pesoD + pesoP + pesoV;

    let iceRaw = (scoreGenero * pesoG + scoreDua * pesoD + scoreEntropia * pesoP + scoreVacantes * pesoV) / sumaPesos;
    let icePct = Math.round(Math.max(10, Math.min(99, iceRaw)));

    return {
      paralelo: c.paralelo,
      vacantes: c.vacantes,
      cupoMaximo: c.cupoMaximo,
      balanceadorActivo: true,
      icePct: icePct,
      recomendado: false,
      razonRecomendacion: razones.join(" | ") || "Distribución áulica homogénea",
      metricas: {
        varones: st.varones,
        mujeres: st.mujeres,
        casosDua: st.casosDua,
        totalAsignados: st.totalAsignados,
        entropiaProcedencia: Number(entropiaShannon.toFixed(2)),
        deltaGenero: Number(deltaGenero.toFixed(3))
      }
    };
  });

  // El paralelo óptimo maximiza el ICE (Índice Compuesto de Equilibrio)
  listaResultados.forEach(function(item) {
    if (item.icePct > maxIce) {
      maxIce = item.icePct;
      mejorParalelo = item;
    }
  });

  if (mejorParalelo) {
    mejorParalelo.recomendado = true;
  }

  return listaResultados;
}

/** R1/R2: registro de confirmaciones de plaza de estudiantes actuales (solo Admin/Super). */
function actualizarConfirmadosActuales(curso, paralelo, cantidad) {
  try {
    const usuario = validarPermiso("GESTIONAR_CONFIRMACIONES");
    const cantidadNum = parseInt(cantidad, 10);
    if (isNaN(cantidadNum) || cantidadNum < 0) throw new Error("Cantidad inválida de confirmados.");

    const hoja = asegurarColumnasCursos();
    const mapa = mapearHeaders(hoja);
    const cn = normalizarCurso(curso);
    const pn = normalizarCurso(paralelo || "A");

    for (let i = 2; i <= hoja.getLastRow(); i++) {
      if (normalizarCurso(getCell(hoja, i, mapa, "Curso")) === cn &&
          normalizarCurso(getCell(hoja, i, mapa, "Paralelo")) === pn) {
        setCell(hoja, i, mapa, "Confirmados Actuales", cantidadNum);
        cacheRemove("cursos_v3");
        cacheRemove("ocupacion_cupos_v3");
        registrarHistorial("CURSOS", "CONFIRMACION_PLAZAS",
          "Confirmados actuales de " + curso + " " + paralelo + " fijados en " + cantidadNum + " por " + usuario.email, "", "");
        return { ok: true, mensaje: "Confirmaciones de plaza actualizadas." };
      }
    }
    throw new Error("Curso/paralelo no encontrado: " + curso + " " + paralelo);
  } catch (error) {
    registrarError("", "actualizarConfirmadosActuales", error);
    return { ok: false, mensaje: error.message };
  }
}

/** R1: alta de nuevos paralelos (solo Admin/Super). */
function agregarCursoParalelo(datos) {
  try {
    const usuario = validarPermiso("GESTIONAR_CURSOS");
    const curso = String(datos.curso || "").trim();
    const paralelo = String(datos.paralelo || "A").trim().toUpperCase();
    if (!curso) throw new Error("Nombre de curso obligatorio.");

    const existe = obtenerCursosInterno().some(function(c) {
      return normalizarCurso(c.curso) === normalizarCurso(curso) && normalizarCurso(c.paralelo) === normalizarCurso(paralelo);
    });
    if (existe) throw new Error("El paralelo ya existe: " + curso + " " + paralelo);

    const hoja = asegurarColumnasCursos();
    hoja.appendRow([
      curso, paralelo, datos.nivel || "", Number(datos.cupoMaximo) || 0,
      0, 0, Number(datos.cupoMaximo) || 0, true,
      String(datos.aplicaDUA || "NO").toUpperCase(), Number(datos.cantidadPruebas) || 0
    ]);
    cacheRemove("cursos_v3");
    registrarHistorial("CURSOS", "ALTA_PARALELO",
      "Alta de " + curso + " " + paralelo + " con cupo " + (datos.cupoMaximo || 0) + " por " + usuario.email, "", "");
    return { ok: true, mensaje: "Paralelo creado correctamente." };
  } catch (error) {
    registrarError("", "agregarCursoParalelo", error);
    return { ok: false, mensaje: error.message };
  }
}

/** R1: modificación de cupo máximo (paralelo opcional: si se omite, aplica a todos los paralelos del curso). */
function actualizarCupoCurso(nombreCurso, nuevoCupo, paralelo) {
  try {
    const usuario = validarPermiso("GESTIONAR_CURSOS");
    const cupoNum = parseInt(nuevoCupo, 10);
    if (isNaN(cupoNum) || cupoNum < 0) throw new Error("El cupo debe ser un entero positivo.");

    const hoja = asegurarColumnasCursos();
    const mapa = mapearHeaders(hoja);
    const cn = normalizarCurso(nombreCurso);
    const pn = paralelo ? normalizarCurso(paralelo) : null;
    let tocados = 0;

    for (let i = 2; i <= hoja.getLastRow(); i++) {
      if (normalizarCurso(getCell(hoja, i, mapa, "Curso")) === cn &&
          (!pn || normalizarCurso(getCell(hoja, i, mapa, "Paralelo")) === pn)) {
        setCell(hoja, i, mapa, "Cupo máximo", cupoNum);
        tocados++;
      }
    }
    if (!tocados) throw new Error("Curso no encontrado: " + nombreCurso);

    cacheRemove("cursos_v3");
    registrarHistorial("CURSOS", "CUPO_ACTUALIZADO",
      "Cupo de " + nombreCurso + (paralelo ? " " + paralelo : " (todos los paralelos)") + " → " + cupoNum + " por " + usuario.email, "", "");
    return { ok: true, mensaje: "Cupo actualizado en " + tocados + " paralelo(s)." };
  } catch (error) {
    registrarError("", "actualizarCupoCurso", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Recálculo masivo de aprobados/vacantes en una sola escritura. */
function recalcularCupos() {
  try {
    validarPermiso("GESTIONAR_CURSOS");
    cacheRemove("ocupacion_cupos_v3");
    cacheRemove("cursos_v3");

    const hoja = asegurarColumnasCursos();
    const ultima = hoja.getLastRow();
    if (ultima < 2) return { ok: false, mensaje: "No hay cursos registrados." };

    const range = hoja.getRange(2, 1, ultima - 1, hoja.getLastColumn());
    const data = range.getValues();
    const mapa = mapearHeaders(hoja);
    const ocup = obtenerOcupacionCupos();

    data.forEach(function(row) {
      const curso = String(val(row, mapa, "Curso") || "").trim();
      if (!curso) return;
      const paralelo = String(val(row, mapa, "Paralelo") || "A").trim().toUpperCase();
      const aprob = ocup.porParalelo[normalizarCurso(curso) + "|" + normalizarCurso(paralelo)] || 0;
      const cupo = Number(val(row, mapa, "Cupo máximo")) || 0;
      const conf = Number(val(row, mapa, "Confirmados Actuales")) || 0;
      row[mapa["Aprobados Postulantes"]] = aprob;
      row[mapa["Vacantes"]] = Math.max(cupo - conf - aprob, 0);
    });
    range.setValues(data);

    registrarHistorial("SISTEMA", "RECALCULAR_CUPOS", "Auditoría masiva de aforos completada.", "", "");
    return { ok: true, mensaje: "Cupos y vacantes recalculados con exactitud." };
  } catch (error) {
    registrarError("", "recalcularCupos", error);
    return { ok: false, mensaje: error.message };
  }
}

function obtenerCursos() {
  validarPermiso("VER_CURSOS");
  return sanitizarParaCliente(obtenerCursosInterno());
}

// =================================================================================================
// 21. PLAZOS / SLA POR ETAPA CON RESPONSABLES
// =================================================================================================

/** Calcula el plazo vigente de la etapa actual de una postulación. */
function calcularPlazoActual(row, map, ahora) {
  const estado = String(val(row, map, C.ESTADO) || "").toUpperCase();
  if (esEstadoFinal(estado)) return null;

  let clave = "DOCUMENTOS";
  let inicio = val(row, map, C.MARCA_TEMPORAL);

  if (estado === ESTADOS.REGISTRADO || estado === ESTADOS.DOCUMENTOS_PARCIALES || estado === ESTADOS.DOCUMENTOS_PENDIENTES) {
    clave = "DOCUMENTOS"; inicio = val(row, map, C.MARCA_TEMPORAL);
  } else if (estado === ESTADOS.DOCUMENTOS_COMPLETOS || estado === ESTADOS.CITA_PROGRAMADA || estado === ESTADOS.CITA_REPROGRAMADA) {
    clave = "ENTREVISTA"; inicio = val(row, map, C.DOCUMENTOS_FECHA) || val(row, map, C.MARCA_TEMPORAL);
  } else if (estado === ESTADOS.ENTREVISTA_EN_PROCESO || estado === ESTADOS.AUSENTE_ENTREVISTA) {
    clave = "ENTREVISTA"; inicio = val(row, map, C.CITA_FECHA) || val(row, map, C.DOCUMENTOS_FECHA);
  } else if (estado === ESTADOS.ENTREVISTA_COMPLETA) {
    clave = "PRUEBA"; inicio = val(row, map, C.ENTREVISTA_FECHA);
  } else if (estado === ESTADOS.PRUEBA_COMPLETA) {
    clave = "VALORACION"; inicio = val(row, map, C.PRUEBA_FECHA);
  } else if (estado === ESTADOS.VALORACION_COMPLETA) {
    const modo = obtenerModoComite();
    const solicitada = String(val(row, map, C.SOLICITUD_COMITE)).toUpperCase() === "SI";
    const conPreRec = String(val(row, map, C.PRE_RECOMENDACION_COMITE)).toUpperCase() !== "";
    clave = (modo === MODOS_COMITE.OBLIGATORIA || (modo === MODOS_COMITE.OPCIONAL && solicitada)) && !conPreRec ? "COMITE" : "RECOMENDACION";
    inicio = val(row, map, C.VALORACION_FECHA);
  } else if (estado === ESTADOS.PRE_RECOMENDACION_EMITIDA) {
    clave = "RECOMENDACION"; inicio = val(row, map, C.PRE_RECOMENDACION_FECHA) || val(row, map, C.VALORACION_FECHA);
  } else if (estado === ESTADOS.RECOMENDACION_EMITIDA) {
    clave = "DECISION"; inicio = val(row, map, C.RECOMENDACION_FECHA);
  }

  const config = PLAZOS_ETAPA[clave];
  if (!config) return null;
  inicio = new Date(inicio);
  if (isNaN(inicio.getTime())) return null;

  const transcurridas = horasEntre(inicio, ahora);
  if (config.horas === null) {
    return { clave: clave, etapa: config.nombre, responsables: config.responsables, inicio: inicio, limite: null, horasRestantes: null, horasTranscurridas: Math.round(transcurridas), estadoPlazo: "SIN_PLAZO" };
  }
  const limite = config.horas === "MISMO_DIA" ? finDelDia(inicio) : new Date(inicio.getTime() + config.horas * 3600000);
  const horasRestantes = horasEntre(ahora, limite);
  const aviso = Number(getConfigValue("PLAZO_AVISO_HORAS", CONFIG_DEFAULT.PLAZO_AVISO_HORAS)) || 12;

  let estadoPlazo = "EN_TIEMPO";
  if (horasRestantes < 0) estadoPlazo = "VENCIDO";
  else if (horasRestantes <= aviso) estadoPlazo = "POR_VENCER";

  return { clave: clave, etapa: config.nombre, responsables: config.responsables, inicio: inicio, limite: limite, horasRestantes: Math.round(horasRestantes), horasTranscurridas: Math.round(transcurridas), estadoPlazo: estadoPlazo };
}

/** Plazo vigente de una postulación para mostrar en la interfaz. */
function obtenerPlazoDePostulacion(codigo) {
  try {
    validarPermiso("VER_POSTULACIONES");
    const ctx = getFilaPorCodigo(codigo);
    const plazo = calcularPlazoActual(ctx.data, ctx.mapa, new Date());
    return sanitizarParaCliente({ ok: true, plazo: plazo });
  } catch (error) {
    return { ok: false, mensaje: error.message, plazo: null };
  }
}

/** Alertas de plazos vencidos / por vencer con responsables. */
function generarAlertasDePlazos(data, map, ahora) {
  const alertas = [];
  data.forEach(function(row, index) {
    const plazo = calcularPlazoActual(row, map, ahora);
    if (!plazo || plazo.estadoPlazo === "EN_TIEMPO" || plazo.estadoPlazo === "SIN_PLAZO") return;
    const codigo = val(row, map, C.CODIGO) || formatearCodigo(index + 1);
    const nombre = obtenerNombreCompletoDesdeRow(row, map);
    alertas.push({
      tipo: plazo.estadoPlazo === "VENCIDO" ? "PLAZO_VENCIDO" : "PLAZO_POR_VENCER",
      nivel: plazo.estadoPlazo === "VENCIDO" ? "CRITICO" : "ADVERTENCIA",
      titulo: (plazo.estadoPlazo === "VENCIDO" ? "Plazo vencido: " : "Plazo por vencer: ") + plazo.etapa,
      mensaje: nombre + " (" + codigo + ") - " + (plazo.estadoPlazo === "VENCIDO" ? "vencido hace " + Math.abs(plazo.horasRestantes) + " h" : "quedan " + plazo.horasRestantes + " h"),
      fecha: plazo.limite, codigo: codigo,
      icono: plazo.estadoPlazo === "VENCIDO" ? "fas fa-clock" : "fas fa-hourglass-half",
      color: plazo.estadoPlazo === "VENCIDO" ? "danger" : "warning",
      responsables: plazo.responsables.join(", "),
      rolesResponsables: plazo.responsables
    });
  });
  return alertas;
}

// =================================================================================================
// 22. DISPONIBILIDAD HORARIA Y AGENDA PARALELA FAMILIAR
// =================================================================================================

const DIAS_ES = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

function horaAMinutos(hhmm) {
  const p = String(hhmm || "00:00").split(":");
  return (parseInt(p[0], 10) || 0) * 60 + (parseInt(p[1], 10) || 0);
}
function minutosAHora(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return String(h).padStart(2, "0") + ":" + String(m).padStart(2, "0");
}
function fechaAEs(fechaStr) {
  const p = String(fechaStr).split("-");
  return new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10), 12, 0, 0);
}

function leerDisponibilidad() {
  const hoja = getOrCreateSheet(HOJA_DISPONIBILIDAD, COLUMNAS_DISPONIBILIDAD);
  const data = hoja.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  return data
    .filter(function(row) {
      const activo = val(row, map, "Activo");
      return activo === true || String(activo).toUpperCase() === "TRUE";
    })
    .map(function(row) {
      return {
        email: String(val(row, map, "Email") || "").toLowerCase(),
        nombre: val(row, map, "Nombre") || "",
        rolFuncion: val(row, map, "Rol Función") || "",
        dia: val(row, map, "Día Semanal") || "",
        horaInicio: val(row, map, "Hora Inicio") || "",
        horaFin: val(row, map, "Hora Fin") || "",
        vigenciaDesde: val(row, map, "Fecha Vigencia Desde") || "",
        vigenciaHasta: val(row, map, "Fecha Vigencia Hasta") || "",
        actividades: String(val(row, map, "Actividades") || "").split(/[;,]/).map(function(a) { return a.trim().toUpperCase(); }).filter(Boolean)
      };
    });
}

/** Cada entrevistador/evaluador publica SUS franjas (reemplaza las propias). */
/** Permite al entrevistador/evaluador (o a un administrador) publicar sus franjas de atención de Lunes a Viernes. */
function guardarDisponibilidadUsuario(franjas, emailObjetivo, nombreObjetivo) {
  try {
    const usuario = validarPermiso("GESTIONAR_DISPONIBILIDAD_PROPIA");
    let targetEmail = usuario.email;
    let targetNombre = usuario.nombre || usuario.email;

    if (emailObjetivo && String(emailObjetivo).toLowerCase().trim() !== usuario.email.toLowerCase().trim()) {
      if (!usuario.roles.includes(ROLES.SUPERADMIN) && !usuario.roles.includes(ROLES.ADMIN)) {
        throw new Error("No tienes permisos de Administrador para modificar la disponibilidad de otro funcionario.");
      }
      targetEmail = String(emailObjetivo).toLowerCase().trim();
      targetNombre = nombreObjetivo || targetEmail;
    }

    const hoja = getOrCreateSheet(HOJA_DISPONIBILIDAD, COLUMNAS_DISPONIBILIDAD);
    const mapa = mapearHeaders(hoja);

    // Eliminar franjas previas del usuario objetivo
    for (let i = hoja.getLastRow(); i >= 2; i--) {
      if (String(getCell(hoja, i, mapa, "Email")).toLowerCase().trim() === targetEmail) {
        hoja.deleteRow(i);
      }
    }

    const franjasValidas = Array.isArray(franjas) ? franjas : [];
    franjasValidas.forEach(function(f) {
      if (!f.dia || !f.horaInicio || !f.horaFin) return;
      hoja.appendRow([
        targetEmail, targetNombre, f.rolFuncion || "ENTREVISTADOR",
        f.dia, f.horaInicio, f.horaFin,
        f.vigenciaDesde || "", f.vigenciaHasta || "",
        (f.actividades || ["ENTREVISTA_FAMILIAR", "AMBAS"]).join(", "), true
      ]);
    });

    registrarHistorial("SISTEMA", "DISPONIBILIDAD",
      usuario.email + " configuró " + franjasValidas.length + " franja(s) de atención para " + targetEmail + ".",
      "", ""
    );

    return {
      ok: true,
      mensaje: "Franjas de atención guardadas exitosamente (" + franjasValidas.length + " franjas registradas).",
      franjas: leerDisponibilidad().filter(function(f) { return f.email === targetEmail; })
    };
  } catch (error) {
    registrarError("", "guardarDisponibilidadUsuario", error);
    return { ok: false, mensaje: error.message };
  }
}

function guardarDisponibilidadPropia(franjas) {
  return guardarDisponibilidadUsuario(franjas);
}

function obtenerDisponibilidad(filtroEmail) {
  validarPermiso("VER_DISPONIBILIDAD");
  const lista = leerDisponibilidad();
  const filtro = String(filtroEmail || "").toLowerCase();
  return sanitizarParaCliente(filtro ? lista.filter(function(f) { return f.email === filtro; }) : lista);
}

/** Verifica que el responsable tenga una franja publicada que cubra fecha/hora/duración/actividad. */
function validarCoberturaDisponibilidad(email, fechaStr, horaStr, durMin, actividades) {
  const dia = DIAS_ES[fechaAEs(fechaStr).getDay()];
  const inicioReq = horaAMinutos(horaStr);
  const finReq = inicioReq + durMin;
  return leerDisponibilidad().some(function(f) {
    if (f.email !== String(email).toLowerCase()) return false;
    if (f.dia !== dia) return false;
    if (f.vigenciaDesde && fechaAEs(String(f.vigenciaDesde)) > fechaAEs(fechaStr)) return false;
    if (f.vigenciaHasta && fechaAEs(String(f.vigenciaHasta)) < fechaAEs(fechaStr)) return false;
    const cubreActividad = f.actividades.some(function(a) { return actividades.includes(a); });
    if (!cubreActividad) return false;
    return horaAMinutos(f.horaInicio) <= inicioReq && finReq <= horaAMinutos(f.horaFin);
  });
}

/** Franjas sugeridas (intersección entrevistador ∩ evaluador, sin traslapes en agenda). */
function obtenerFranjasSugeridas(responsableEntrevista, responsablePrueba, dias) {
  validarPermiso("AGENDAR_CITAS");
  const disp = leerDisponibilidad();
  const agenda = leerAgendaCruda();
  const sugeridas = [];
  const maxDias = Number(dias) || 10;
  const durBloque = Math.max(DURACION_CITA_MIN, DURACION_PRUEBA_MIN);

  for (let d = 0; d < maxDias && sugeridas.length < 20; d++) {
    const fecha = new Date();
    fecha.setDate(fecha.getDate() + d);
    const fechaStr = Utilities.formatDate(fecha, ZONA_HORARIA, "yyyy-MM-dd");
    const dia = DIAS_ES[fecha.getDay()];

    const slotsE = disp.filter(function(f) {
      return f.email === String(responsableEntrevista).toLowerCase() && f.dia === dia &&
        f.actividades.some(function(a) { return a === "ENTREVISTA_FAMILIAR" || a === "AMBAS"; });
    });
    const slotsP = disp.filter(function(f) {
      return f.email === String(responsablePrueba).toLowerCase() && f.dia === dia &&
        f.actividades.some(function(a) { return a.indexOf("PRUEBA") === 0 || a === "AMBAS"; });
    });

    slotsE.forEach(function(se) {
      slotsP.forEach(function(sp) {
        const inicio = Math.max(horaAMinutos(se.horaInicio), horaAMinutos(sp.horaInicio));
        const fin = Math.min(horaAMinutos(se.horaFin), horaAMinutos(sp.horaFin));
        if (fin - inicio < durBloque) return;
        const ocupado = agenda.some(function(b) {
          if (b.fecha !== fechaStr) return false;
          const bIni = horaAMinutos(b.horaInicio);
          const bFin = horaAMinutos(b.horaFin);
          const solapa = inicio < bFin && (inicio + durBloque) > bIni;
          return solapa && (b.responsableEntrevista === responsableEntrevista || b.responsablePrueba === responsablePrueba);
        });
        if (ocupado) return;
        sugeridas.push({ fecha: fechaStr, dia: dia, horaInicio: minutosAHora(inicio), horaFin: minutosAHora(inicio + durBloque) });
      });
    });
  }
  return sanitizarParaCliente(sugeridas);
}

function leerAgendaCruda() {
  const hoja = getOrCreateSheet(HOJA_AGENDA, COLUMNAS_AGENDA);
  const data = hoja.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  return data.map(function(row, i) {
    return {
      fila: i + 2,
      idCita: val(row, map, "ID Cita"),
      grupoFamiliar: val(row, map, "Grupo Familiar"),
      codigos: String(val(row, map, "Códigos Postulación") || "").split(/[;,]/).map(function(c) { return c.trim().toUpperCase(); }).filter(Boolean),
      tipoBloque: val(row, map, "Tipo Bloque"),
      fecha: String(val(row, map, "Fecha") || ""),
      horaInicio: val(row, map, "Hora Inicio"),
      horaFin: val(row, map, "Hora Fin"),
      lugarEntrevista: val(row, map, "Lugar Entrevista"),
      lugarPrueba: val(row, map, "Lugar Prueba"),
      responsableEntrevista: val(row, map, "Responsable Entrevista"),
      responsablePrueba: val(row, map, "Responsable Prueba"),
      nivelesPrueba: val(row, map, "Niveles Prueba"),
      estado: val(row, map, "Estado"),
      observacion: val(row, map, "Observación")
    };
  });
}

/**
 * Agenda un bloque familiar PARALELO: entrevista de padres + prueba de hijos.
 * Respeta la política de hermanos (POR_NIVEL / UNICA_DISPONIBLE) y las franjas publicadas.
 */
function agendarBloqueFamiliar(
  codigoPrincipal, codigosHermanos, fecha, hora,
  lugarEntrevista, lugarPrueba, responsableEntrevista, responsablePrueba, observacion
) {
  let usuario;
  try { usuario = validarPermiso("AGENDAR_CITAS"); }
  catch (error) { return { ok: false, mensaje: error.message }; }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, mensaje: "El sistema está procesando otra operación." };

  try {
    validarFechaFutura(fecha);
    const hoy = new Date();
    const fechaDate = fechaAEs(fecha);
    const diffDias = Math.floor((fechaDate - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate())) / 86400000);
    if (diffDias > LIMITES.DIAS_ANTICIPACION_AGENDA) {
      throw new Error("Solo se puede agendar hasta " + LIMITES.DIAS_ANTICIPACION_AGENDA + " días adelante.");
    }

    const codigos = [codigoPrincipal].concat(codigosHermanos || [])
      .map(function(c) { return String(c).trim().toUpperCase(); })
      .filter(function(c, i, arr) { return c && arr.indexOf(c) === i; });
    const ctxs = codigos.map(function(c) { return getFilaPorCodigo(c); });

    const citarParcial = String(getConfigValue("CITAR_CON_DOCS_PARCIALES", "SI")).toUpperCase() === "SI";
    ctxs.forEach(function(ctx) {
      const docs = String(ctx.get(C.DOCUMENTOS_ENTREGADOS)).toUpperCase();
      if (docs !== "SI" && !(docs === "PARCIAL" && citarParcial)) {
        throw new Error("El postulante " + ctx.codigo + " no tiene documentación apta para citación.");
      }
      bloquearSiDecisionFinal(ctx, usuario);
    });

    const durBloque = Math.max(DURACION_CITA_MIN, DURACION_PRUEBA_MIN);
    if (!validarCoberturaDisponibilidad(responsableEntrevista, fecha, hora, DURACION_CITA_MIN, ["ENTREVISTA_FAMILIAR", "AMBAS"])) {
      throw new Error("El entrevistador " + responsableEntrevista + " no tiene franja publicada que cubra ese horario.");
    }
    if (!validarCoberturaDisponibilidad(responsablePrueba, fecha, hora, DURACION_PRUEBA_MIN, ["PRUEBA_INICIAL", "PRUEBA_PRIMARIA", "PRUEBA_SECUNDARIA", "AMBAS"])) {
      throw new Error("El evaluador " + responsablePrueba + " no tiene franja publicada que cubra ese horario.");
    }

    const inicioReq = horaAMinutos(hora);
    const finReq = inicioReq + durBloque;
    const conflicto = leerAgendaCruda().some(function(b) {
      if (b.fecha !== fecha || b.estado === "CANCELADA") return false;
      return inicioReq < horaAMinutos(b.horaFin) && finReq > horaAMinutos(b.horaInicio) &&
        (b.responsableEntrevista === responsableEntrevista || b.responsablePrueba === responsablePrueba);
    });
    if (conflicto) throw new Error("Uno de los responsables ya tiene un bloque agendado que se traslapa.");

    const politica = String(getConfigValue("POLITICA_ENTREVISTA_HERMANOS", CONFIG_DEFAULT.POLITICA_ENTREVISTA_HERMANOS)).toUpperCase();
    const ordenNiveles = ["SECUNDARIA", "PRIMARIA", "INICIAL", "SIN_NIVEL"];
    const grupos = {};
    ctxs.forEach(function(ctx) {
      const cur = obtenerCursoPostuladoDesdeRow(ctx.data, ctx.mapa) || ctx.get(C.CURSO_ASIGNADO) || "";
      const nivel = (obtenerNivelPostulante(ctx.data, ctx.mapa, cur) || "SIN_NIVEL").toUpperCase();
      (grupos[nivel] = grupos[nivel] || []).push(ctx);
    });

    let bloques = [];
    if (politica === POLITICAS_HERMANOS.POR_NIVEL && Object.keys(grupos).length > 1) {
      // Ordenar estrictamente: primero Secundaria, luego Primaria, luego Inicial
      const nivelesPresentes = Object.keys(grupos).sort(function(a, b) {
        let ia = ordenNiveles.indexOf(a); if (ia < 0) ia = 99;
        let ib = ordenNiveles.indexOf(b); if (ib < 0) ib = 99;
        return ia - ib;
      });
      bloques = nivelesPresentes.map(function(nivel) {
        return { nivel: nivel, ctxs: grupos[nivel] };
      });
    } else {
      bloques = [{ nivel: Object.keys(grupos).join("+"), ctxs: ctxs }];
    }

    const hojaAgenda = getOrCreateSheet(HOJA_AGENDA, COLUMNAS_AGENDA);
    const grupoFamiliar = ctxs[0].get(C.GRUPO_FAMILIAR) || "";
    const idsCreados = [];
    const inicioBaseMinutos = horaAMinutos(hora);

    bloques.forEach(function(bloque, idx) {
      // En modo POR_NIVEL se agendan turnos consecutivos de 45 min
      const inicioBloque = (politica === POLITICAS_HERMANOS.POR_NIVEL)
        ? (inicioBaseMinutos + (idx * durBloque))
        : inicioBaseMinutos;
      const finBloque = inicioBloque + durBloque;
      const horaBloqueInicio = minutosAHora(inicioBloque);
      const horaBloqueFin = minutosAHora(finBloque);

      const idCita = "CIT-" + Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyyMMddHHmmss") + "-" + (idx + 1);
      idsCreados.push(idCita);
      hojaAgenda.appendRow([
        idCita, grupoFamiliar,
        bloque.ctxs.map(function(c) { return c.codigo; }).join(", "),
        TIPOS_BLOQUE_AGENDA.FAMILIAR_PARALELA,
        fecha, horaBloqueInicio, horaBloqueFin,
        lugarEntrevista || "Secretaría de Admisiones",
        lugarPrueba || "Aulas de evaluación",
        responsableEntrevista, responsablePrueba,
        bloque.nivel, "PROGRAMADA",
        (observacion || "") + (bloques.length > 1 ? " [Entrevista por nivel " + bloque.nivel + " (" + (idx + 1) + "/" + bloques.length + ")]" : ""),
        usuario.email, new Date()
      ]);

      bloque.ctxs.forEach(function(ctx) {
        const estadoAnterior = ctx.get(C.ESTADO);
        const updates = {};
        updates[C.CITA_ID] = idCita;
        updates[C.CITA_FECHA] = fecha;
        updates[C.CITA_HORA] = horaBloqueInicio;
        updates[C.CITA_LUGAR] = lugarEntrevista || "Secretaría de Admisiones";
        updates[C.CITA_ESTADO] = "PROGRAMADA";
        updates[C.CITA_USUARIO] = usuario.email;
        updates[C.ESTADO] = ESTADOS.CITA_PROGRAMADA;
        actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);
        registrarHistorial(ctx.codigo, "AGENDA_CITA",
          "Bloque familiar agendado " + fecha + " " + horaBloqueInicio + " (Nivel " + bloque.nivel + "). ID: " + idCita + " | Usuario: " + usuario.email,
          estadoAnterior, ESTADOS.CITA_PROGRAMADA);
        const obsCorreo = (observacion || "") + (bloques.length > 1 ? " [Entrevista por nivel " + bloque.nivel + " de " + horaBloqueInicio + " a " + horaBloqueFin + " (Cita consecutiva familiar " + (idx + 1) + "/" + bloques.length + ")]" : "");
        enviarCorreoCitacion(ctx, obtenerCorreosDeFila(ctx.data, ctx.mapa), fecha, horaBloqueInicio, lugarEntrevista || "Secretaría de Admisiones", obsCorreo, true);
      });
    });

    return { ok: true, mensaje: "Bloque familiar agendado (" + bloques.length + " cita(s) consecutiva(s)).", idsCita: idsCreados };
  } catch (error) {
    registrarError(codigoPrincipal, "agendarBloqueFamiliar", error);
    return { ok: false, mensaje: error.message };
  } finally {
    lock.releaseLock();
  }
}

/** Reprograma un bloque completo y notifica a las familias. */
function reprogramarBloque(idCita, nuevaFecha, nuevaHora, motivo) {
  try {
    const usuario = validarPermiso("AGENDAR_CITAS");
    validarFechaFutura(nuevaFecha);

    const hoja = getOrCreateSheet(HOJA_AGENDA, COLUMNAS_AGENDA);
    const mapa = mapearHeaders(hoja);
    let fila = 0;
    for (let i = 2; i <= hoja.getLastRow(); i++) {
      if (String(getCell(hoja, i, mapa, "ID Cita")) === String(idCita)) { fila = i; break; }
    }
    if (!fila) throw new Error("Bloque de agenda no encontrado: " + idCita);

    const durBloque = Math.max(DURACION_CITA_MIN, DURACION_PRUEBA_MIN);
    const respEnt = getCell(hoja, fila, mapa, "Responsable Entrevista");
    const respPrue = getCell(hoja, fila, mapa, "Responsable Prueba");
    if (!validarCoberturaDisponibilidad(respEnt, nuevaFecha, nuevaHora, DURACION_CITA_MIN, ["ENTREVISTA_FAMILIAR", "AMBAS"])) {
      throw new Error("El entrevistador no tiene franja publicada en el nuevo horario.");
    }
    if (!validarCoberturaDisponibilidad(respPrue, nuevaFecha, nuevaHora, DURACION_PRUEBA_MIN, ["PRUEBA_INICIAL", "PRUEBA_PRIMARIA", "PRUEBA_SECUNDARIA", "AMBAS"])) {
      throw new Error("El evaluador no tiene franja publicada en el nuevo horario.");
    }

    setCell(hoja, fila, mapa, "Fecha", nuevaFecha);
    setCell(hoja, fila, mapa, "Hora Inicio", nuevaHora);
    setCell(hoja, fila, mapa, "Hora Fin", minutosAHora(horaAMinutos(nuevaHora) + durBloque));
    setCell(hoja, fila, mapa, "Estado", "REPROGRAMADA");

    const codigos = String(getCell(hoja, fila, mapa, "Códigos Postulación") || "").split(/[;,]/).map(function(c) { return c.trim(); }).filter(Boolean);
    codigos.forEach(function(cod) {
      const ctx = getFilaPorCodigo(cod);
      const updates = {};
      updates[C.CITA_FECHA] = nuevaFecha;
      updates[C.CITA_HORA] = nuevaHora;
      updates[C.CITA_ESTADO] = "REPROGRAMADA";
      updates[C.ESTADO] = ESTADOS.CITA_REPROGRAMADA;
      actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);
      registrarHistorial(cod, "REPROGRAMACION_CITA",
        "Bloque " + idCita + " reprogramado a " + nuevaFecha + " " + nuevaHora + ". Motivo: " + (motivo || "") + " | Usuario: " + usuario.email,
        "", ESTADOS.CITA_REPROGRAMADA);
      enviarCorreoCitacion(ctx, obtenerCorreosDeFila(ctx.data, ctx.mapa), nuevaFecha, nuevaHora, ctx.get(C.CITA_LUGAR), "REPROGRAMACIÓN: " + (motivo || ""), true);
    });
    return { ok: true, mensaje: "Bloque reprogramado y familias notificadas." };
  } catch (error) {
    registrarError(idCita, "reprogramarBloque", error);
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Programa o posterga/reprograma la cita de un postulante.
 * Accesible tanto para Secretaría como para el Entrevistador (o Admin/Superadmin).
 */
function programarCitaPostulante(codigo, fecha, hora, lugar, observacion, enviarCalendario, entrevistadorAsignado, evaluadorAsignado) {
  return _transaccionEtapa(codigo, "PROGRAMAR_CITA", function(ctx, usuario) {
    if (!fecha || !hora) throw new Error("Debe especificar fecha y hora de la citación.");
    validarFechaFutura(fecha);
    if (entrevistadorAsignado) {
      validarCupoTurnoEntrevistador(entrevistadorAsignado, fecha, hora, codigo);
    }

    const estadoAnterior = ctx.get(C.ESTADO);
    const estadoNuevo = (estadoAnterior === ESTADOS.AUSENTE_ENTREVISTA || estadoAnterior === ESTADOS.CITA_PROGRAMADA)
      ? ESTADOS.CITA_REPROGRAMADA
      : ESTADOS.CITA_PROGRAMADA;

    const updates = {};
    updates[C.CITA_FECHA] = fecha;
    updates[C.CITA_HORA] = hora;
    updates[C.CITA_LUGAR] = lugar || "Colegio Británico - Sala de Entrevistas";
    updates[C.CITA_ESTADO] = "PROGRAMADA";
    updates[C.CITA_OBS] = observacion || "";
    updates[C.CITA_USUARIO] = usuario.email;
    if (entrevistadorAsignado !== undefined && ctx.mapa[C.CITA_ENTREVISTADOR] !== undefined) {
      updates[C.CITA_ENTREVISTADOR] = String(entrevistadorAsignado).trim();
    }
    if (evaluadorAsignado !== undefined && ctx.mapa[C.CITA_EVALUADOR] !== undefined) {
      updates[C.CITA_EVALUADOR] = String(evaluadorAsignado).trim();
    }
    updates[C.ESTADO] = estadoNuevo;

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    // Integración con Google Calendar institucional si se solicita
    if (enviarCalendario) {
      try {
        const cal = obtenerCalendarioInstitucional();
        if (cal) {
          const dtStart = fechaHoraAEs(fecha, hora);
          const duracion = Number(getConfigValue("DURACION_CITA_MIN", 45)) * 60000;
          const dtEnd = new Date(dtStart.getTime() + duracion);
          const postulanteNombre = (ctx.get(C.NOMBRES) || "") + " " + (ctx.get(C.APELLIDO_PATERNO) || "");
          const evento = cal.createEvent(
            "Entrevista Admisión 2027 • " + codigo + " (" + postulanteNombre.trim() + ")",
            dtStart, dtEnd,
            {
              location: lugar || "Colegio Británico",
              description: "Entrevista familiar y evaluación de admisión.\nCódigo: " + codigo +
                "\nPostulante: " + postulanteNombre.trim() +
                "\nEntrevistador a buscar: " + (entrevistadorAsignado || "Por asignar") +
                "\nEvaluador asignado: " + (evaluadorAsignado || "Por asignar") +
                "\nRegistrado por: " + usuario.email +
                "\nNotas: " + (observacion || "")
            }
          );
          if (evento && ctx.mapa[C.CITA_ID] !== undefined) {
            setCell(ctx.sheet, ctx.row, ctx.mapa, C.CITA_ID, evento.getId());
          }
        }
      } catch (e) {
        registrarError(codigo, "programarCitaPostulante.calendario", e);
      }
    }

    registrarHistorial(
      codigo, "CITA_PROGRAMADA",
      "Cita agendada/postergada para el " + fecha + " " + hora + " en " + (lugar || "Colegio Británico") +
      (entrevistadorAsignado ? " | Entrevistador: " + entrevistadorAsignado : "") +
      (evaluadorAsignado ? " | Evaluador: " + evaluadorAsignado : "") +
      " | Responsable: " + usuario.email + (observacion ? " | Obs: " + observacion : ""),
      estadoAnterior, estadoNuevo
    );

    return {
      ok: true,
      mensaje: "Cita programada exitosamente para el " + fecha + " a las " + hora + ".",
      estado: estadoNuevo
    };
  });
}

/** Agenda visible por rango de fechas con nombres de postulantes. */
function obtenerAgenda(fechaDesde, fechaHasta) {
  validarPermiso("VER_AGENDA");
  const bloques = leerAgendaCruda();
  const sheet = getSheetPostulaciones();
  const data = sheet.getDataRange().getValues();
  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  const nombres = {};
  data.forEach(function(row) {
    nombres[String(val(row, map, C.CODIGO) || "").toUpperCase()] = obtenerNombreCompletoDesdeRow(row, map);
  });

  const desde = fechaDesde ? String(fechaDesde) : "";
  const hasta = fechaHasta ? String(fechaHasta) : "9999-12-31";
  const filtrados = bloques
    .filter(function(b) { return b.fecha >= desde && b.fecha <= hasta; })
    .map(function(b) {
      b.postulantes = b.codigos.map(function(c) { return { codigo: c, nombre: nombres[c] || "" }; });
      return b;
    })
    .sort(function(a, b) { return a.fecha === b.fecha ? horaAMinutos(a.horaInicio) - horaAMinutos(b.horaInicio) : (a.fecha < b.fecha ? -1 : 1); });
  return sanitizarParaCliente(filtrados);
}

// =================================================================================================
// 23. REPORTES: REGISTROS CON VISIBILIDAD RESTRINGIDA
// =================================================================================================

/**
 * Analizador resiliente del campo de hermanos:
 * - Detecta frases negativas ("No", "Ninguno", "No tiene hermanos").
 * - Separa múltiples hermanos por coma, punto y coma, salto de línea, "y", o comillas ("MICHELLE" "LEONARDO").
 * - Limpia anotaciones de curso escolar entre paréntesis (ej: "Said JustinianoRoca Saat (1Ero C)").
 * - Excluye rigurosamente primos, tíos, sobrinos y familiares declarados (ej: "primos hermanos, mateo...", "HARRISON ..., PRIMO").
 * - Devuelve estructura con hermanos reales y parientes declarados informativos.
 */
function analizarHermanosTexto(raw) {
  if (!raw && raw !== 0) {
    return { tieneHermanos: false, cantidadHermanos: 0, nombresHermanos: [], parientesDeclarados: [], textoOriginal: "" };
  }
  const rawStr = String(raw).trim();
  if (!rawStr) {
    return { tieneHermanos: false, cantidadHermanos: 0, nombresHermanos: [], parientesDeclarados: [], textoOriginal: "" };
  }
  const rawLower = rawStr.toLowerCase();

  const negativos = ["no", "ninguno", "ninguna", "na", "n/a", "sin hermanos", "no cuenta", "ninguno aún", "ninguno aun", "no tiene", "ninguno."];
  if (negativos.includes(rawLower) || rawLower.startsWith("no tiene") || rawLower.startsWith("ningun")) {
    const matchTios = rawLower.match(/pero si tiene (?:tíos|tios|primos|familiares)[^:]*:\s*(.+)/i);
    let parientes = [];
    if (matchTios) {
      parientes = matchTios[1].split(/[,;]/).map(function(s) { return s.trim(); }).filter(Boolean);
    }
    return { tieneHermanos: false, cantidadHermanos: 0, nombresHermanos: [], parientesDeclarados: parientes, textoOriginal: rawStr };
  }

  // Si es un número puro
  const mNum = rawStr.match(/^(\d+)(\.0)?$/);
  if (mNum) {
    const c = parseInt(mNum[1], 10);
    return {
      tieneHermanos: c > 0,
      cantidadHermanos: c,
      nombresHermanos: c > 0 ? [c + " hermano(s)"] : [],
      parientesDeclarados: [],
      textoOriginal: rawStr
    };
  }

  // Manejo de caracteres extraños / símbolos numéricos
  const mNumClean = rawStr.replace(/[^\d]/g, "");
  if (mNumClean.length === 1 && rawStr.length <= 3) {
    const c = parseInt(mNumClean, 10);
    return {
      tieneHermanos: c > 0,
      cantidadHermanos: c,
      nombresHermanos: c > 0 ? [c + " hermano(s)"] : [],
      parientesDeclarados: [],
      textoOriginal: rawStr
    };
  }

  // Si toda la declaración inicia con 'primos', 'primo hermano', 'primos hermanos', etc.
  const esTodoPrimos = /^(primos?\s+hermanos?|prim[oa]s?|t[ií]os?|sobrin[oa]s?|parientes?)[:,\s]/i.test(rawLower);

  // Normalizar separadores cuando se usa coma antes de una palabra de relación:
  // ej: "JUAN PEREZ, PRIMO" -> "JUAN PEREZ (PRIMO)"
  const preproc = rawStr.replace(/,\s*(primos?\s+hermanos?|prim[oa]s?|t[ií]os?|sobrin[oa]s?)\b/gi, " ($1)");

  // Extraer si vienen entre comillas dobles, ej: ""MICHELLE FLAMBURY" "LEONARDO FLAMBURY""
  const quoted = [];
  const regexQuotes = /"([^"]+)"/g;
  let qm;
  while ((qm = regexQuotes.exec(preproc)) !== null) {
    if (qm[1].trim()) quoted.push(qm[1].trim());
  }

  let tokens = [];
  if (quoted.length >= 2) {
    tokens = quoted;
  } else {
    // Separar por coma, punto y coma, saltos de línea, o ' y '
    const s = preproc.replace(/\s+y\s+/gi, ", ");
    tokens = s.split(/[,;\n]/);
  }

  const hermanos = [];
  const parientes = [];
  const regexParientes = /\b(primos?\s+hermanos?|prim[oa]s?|t[ií]os?|sobrin[oa]s?|parientes?)\b/i;
  const palabrasFiltro = ["primos hermanos", "primo hermano", "primo", "prima", "primos", "primas", "tio", "tío", "tios", "tíos", "sobrino", "sobrina"];

  tokens.forEach(function(t) {
    const limpio = t.replace(/["'\t\r]/g, "").trim();
    if (!limpio) return;
    const limLower = limpio.toLowerCase();
    if (negativos.includes(limLower) || palabrasFiltro.includes(limLower)) return;

    const esPariente = esTodoPrimos || regexParientes.test(limLower);
    const sinParentesis = limpio.replace(/\s*\([^)]*\)/g, "").trim();

    if (esPariente) {
      const nombreLimpio = sinParentesis.replace(regexParientes, "").replace(/^[ ,:-]+|[ ,:-]+$/g, "").trim();
      if (nombreLimpio.length > 2) parientes.push(nombreLimpio);
      else if (sinParentesis.length > 2) parientes.push(sinParentesis);
    } else {
      if (sinParentesis.length > 2) hermanos.push(limpio);
    }
  });

  return {
    tieneHermanos: hermanos.length > 0,
    cantidadHermanos: hermanos.length,
    nombresHermanos: hermanos,
    parientesDeclarados: parientes,
    textoOriginal: rawStr
  };
}

/** Análisis de prioridades institucionales (hermanos, beca, personal, aval). */
function analizarPrioridadesPostulante(row, map) {
  const rawHermanos = String(val(row, map, C.HERMANOS_COLEGIO) || "").trim();
  const explicitCant = val(row, map, C.CANTIDAD_HERMANOS);
  const explicitPos = val(row, map, C.POSICION_HERMANO);
  const explicitTercero = String(val(row, map, C.ES_TERCER_HERMANO) || val(row, map, C.BECA_TERCER_HERMANO) || "").toUpperCase();

  const parsedHermanos = analizarHermanosTexto(rawHermanos);
  let tieneHermanos = parsedHermanos.tieneHermanos;
  let cantidadHermanos = parsedHermanos.cantidadHermanos;
  let nombresHermanos = parsedHermanos.nombresHermanos;
  const parientesDeclarados = parsedHermanos.parientesDeclarados;

  if (explicitCant !== "" && explicitCant !== undefined && !isNaN(explicitCant)) {
    cantidadHermanos = parseInt(explicitCant, 10);
    tieneHermanos = cantidadHermanos > 0;
  }

  let posicionHermano = 1;
  if (explicitPos !== "" && explicitPos !== undefined && !isNaN(explicitPos)) {
    posicionHermano = parseInt(explicitPos, 10);
  } else {
    posicionHermano = tieneHermanos ? cantidadHermanos + 1 : 1;
  }

  let esTercerHermano = false;
  if (cantidadHermanos < 2 && posicionHermano < 3) {
    esTercerHermano = false;
  } else if (explicitTercero === "SI" || explicitTercero === "TRUE") {
    esTercerHermano = true;
    tieneHermanos = true;
  } else if (explicitTercero === "NO" || explicitTercero === "FALSE") {
    esTercerHermano = false;
  } else {
    const rawLower = rawHermanos.toLowerCase();
    // Solo si explícitamente se especifica 'tercer' o '3er' y tiene 2 o más hermanos REALES (excluyendo primos)
    esTercerHermano = (rawLower.indexOf("tercer") >= 0 || rawLower.indexOf("3er") >= 0) && cantidadHermanos >= 2;
  }

  const explicitHijo = String(val(row, map, C.HIJO_TRABAJADOR) || "").toUpperCase();
  let detalleTrabajador = String(val(row, map, C.DETALLE_TRABAJADOR) || "").trim();
  let esHijoTrabajador = false;
  if (explicitHijo === "SI" || explicitHijo === "TRUE") esHijoTrabajador = true;
  else if (explicitHijo !== "NO" && explicitHijo !== "FALSE") {
    const texto = [
      val(row, map, "Empresa donde trabaja"), val(row, map, "Cargo que desempeña"),
      val(row, map, "Empresa donde trabaja la Madre"), val(row, map, "Cargo que desempeña la Madre")
    ].join(" ").toLowerCase();
    if (texto.indexOf("britanico") >= 0 || texto.indexOf("británico") >= 0) {
      esHijoTrabajador = true;
      if (!detalleTrabajador) detalleTrabajador = "Personal Colegio Británico";
    }
  }

  const explicitRec = String(val(row, map, C.ES_RECOMENDADO) || "").toUpperCase();
  const recComite = String(val(row, map, C.RECOMENDACION) || "").toUpperCase();
  const recomendadoPor = String(val(row, map, C.RECOMENDADO_POR) || "").trim();
  const prioridadAval = String(val(row, map, C.PRIORIDAD_AVAL) || "ALTA").toUpperCase();
  let esRecomendado = explicitRec === "SI" || explicitRec === "TRUE";
  if (!esRecomendado && explicitRec !== "NO" && explicitRec !== "FALSE") {
    esRecomendado = recComite === "RECOMENDADO" || Boolean(recomendadoPor);
  }

  let prioridadNivel = "REGULAR";
  if (cantidadHermanos >= 2 || esTercerHermano || esHijoTrabajador || (esRecomendado && prioridadAval === "ALTA")) prioridadNivel = "ALTA";
  else if (tieneHermanos || esRecomendado) prioridadNivel = "PREFERENCIAL";

  const esHermanoActivoFormulario = tieneHermanos && parsedHermanos.tieneHermanos;
  const hermanoActivoFormularioTexto = (tieneHermanos && nombresHermanos && nombresHermanos.length > 0)
    ? nombresHermanos.join(", ")
    : (esHermanoActivoFormulario ? rawHermanos : "");

  return {
    tieneHermanos: tieneHermanos,
    cantidadHermanos: cantidadHermanos,
    posicionHermano: posicionHermano,
    esTercerHermano: esTercerHermano,
    aplicaBecaTercerHermano: esTercerHermano,
    nombresHermanos: tieneHermanos ? nombresHermanos : [],
    parientesDeclarados: parientesDeclarados,
    textoHermanosOriginal: rawHermanos,
    esHermanoActivoFormulario: esHermanoActivoFormulario,
    hermanoActivoFormularioTexto: hermanoActivoFormularioTexto,
    hermanoActivoColegio: esHermanoActivoFormulario,
    hermanosActivosTexto: hermanoActivoFormularioTexto,
    esHijoTrabajador: esHijoTrabajador,
    detalleTrabajador: detalleTrabajador,
    esRecomendado: esRecomendado,
    recomendadoPor: recomendadoPor,
    prioridadAval: prioridadAval,
    fechaAval: val(row, map, C.FECHA_AVAL) || "",
    prioridadNivel: prioridadNivel
  };
}

function obtenerRegistrosInterno() {
  const sheet = getSheetPostulaciones();
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return [];
  const headers = data.shift();
  const map = mapearHeadersArray(headers);

  const resultado = data.map(function(row, index) {
    const codigo = val(row, map, C.CODIGO) || formatearCodigo(index + 1);
    const pdfUrls = obtenerUrlsPdf(val(row, map, C.URL_PDF) || "");
    const prioridades = analizarPrioridadesPostulante(row, map);
    const cursoPostulado = obtenerCursoPostuladoDesdeRow(row, map);
    const nivel = obtenerNivelPostulante(row, map, cursoPostulado);

    return {
      codigo: codigo,
      id: val(row, map, C.ID),
      fecha: val(row, map, C.MARCA_TEMPORAL),
      nombre: String(val(row, map, C.NOMBRES) || "Sin nombre").toUpperCase(),
      apellidoPat: String(val(row, map, C.APELLIDO_PATERNO) || "").toUpperCase(),
      apellidoMat: String(val(row, map, C.APELLIDO_MATERNO) || "").toUpperCase(),
      fechaNacimiento: val(row, map, C.FECHA_NACIMIENTO) || val(row, map, "Fecha de cuándo nació") || "",
      fotoUrl: convertirUrlVistaPrevia(val(row, map, C.FOTO)),
      pdfUrl: pdfUrls.driveUrl,
      pdfPreviewUrl: pdfUrls.previewUrl,
      pdfDownloadUrl: pdfUrls.downloadUrl,
      docUrl: val(row, map, C.URL_DOC) || "",
      estadoCorreo: val(row, map, C.ESTADO_CORREO) || "",
      estadoProceso: val(row, map, C.ESTADO) || ESTADOS.REGISTRADO,
      decisionFinal: val(row, map, C.DECISION_FINAL) || DECISIONES.PENDIENTE,
      motivoDecision: val(row, map, C.MOTIVO_DECISION) || "",
      cursoAsignado: val(row, map, C.CURSO_ASIGNADO) || "",
      paraleloAsignado: val(row, map, C.PARALELO_ASIGNADO) || "",
      cursoPostulado: cursoPostulado,
      nivel: nivel,
      turno: (map[C.TURNO] !== undefined ? val(row, map, C.TURNO) : "") || val(row, map, "Turno al que postula") || "Mañana",
      grupoFamiliar: String(val(row, map, C.GRUPO_FAMILIAR) || "").trim() ||
        calcularGrupoFamiliar(
          val(row, map, C.CORREO_PADRE),
          val(row, map, C.CORREO_MADRE),
          val(row, map, C.CELULAR_PADRE),
          val(row, map, C.CELULAR_MADRE),
          val(row, map, C.CORREO_GENERAL)
        ),
      parientesDeclarados: prioridades.parientesDeclarados || [],
      telefono: val(row, map, C.CELULAR_PADRE) || val(row, map, C.CELULAR_MADRE) || val(row, map, C.TELEFONO_DOMICILIO) || "",
      prioridades: prioridades,
      hermanoActivoColegio: prioridades.esHermanoActivoFormulario,
      hermanosActivosTexto: prioridades.hermanoActivoFormularioTexto || "",
      documentosEntregados: val(row, map, C.DOCUMENTOS_ENTREGADOS) || "NO",
      citaFecha: val(row, map, C.CITA_FECHA) || "",
      citaHora: val(row, map, C.CITA_HORA) || "",
      citaLugar: val(row, map, C.CITA_LUGAR) || "",
      citaObs: val(row, map, C.CITA_OBS) || "",
      citaEstado: val(row, map, C.CITA_ESTADO) || "PENDIENTE",
      citaEntrevistador: (map[C.CITA_ENTREVISTADOR] !== undefined ? val(row, map, C.CITA_ENTREVISTADOR) : "") || "",
      citaEvaluador: (map[C.CITA_EVALUADOR] !== undefined ? val(row, map, C.CITA_EVALUADOR) : "") || "",
      titularContrato: String((map[C.TITULAR_CONTRATO] !== undefined ? val(row, map, C.TITULAR_CONTRATO) : "") || "").toUpperCase(),
      ciTitularContrato: (map[C.CI_TITULAR_CONTRATO] !== undefined ? val(row, map, C.CI_TITULAR_CONTRATO) : "") || "",
      datosVerificados: (map[C.DATOS_VERIFICADOS_ENTREVISTA] !== undefined ? val(row, map, C.DATOS_VERIFICADOS_ENTREVISTA) : "") || "",
      requiereAval: (map[C.REQUIERE_AVAL] !== undefined ? String(val(row, map, C.REQUIERE_AVAL) || "").toUpperCase() === "SI" : false),
      entrevistaResultado: val(row, map, C.ENTREVISTA_RESULTADO) || "PENDIENTE",
      entrevistaPuntaje: val(row, map, C.ENTREVISTA_PUNTAJE) || "",
      entrevistaFecha: val(row, map, C.ENTREVISTA_FECHA) || "",
      procesoPersonalIniciado: (function() {
        const est = String(val(row, map, C.ESTADO) || ESTADOS.REGISTRADO).toUpperCase();
        const entRes = String(val(row, map, C.ENTREVISTA_RESULTADO) || "").toUpperCase();
        const pruRes = String(val(row, map, C.PRUEBA_RESULTADO) || "").toUpperCase();
        const valCon = String(val(row, map, C.VALORACION_CONCLUSION) || "").toUpperCase();
        const entFec = val(row, map, C.ENTREVISTA_FECHA);
        const estadosProc = [
          ESTADOS.ENTREVISTA_EN_PROCESO,
          ESTADOS.ENTREVISTA_COMPLETA,
          ESTADOS.PRUEBA_COMPLETA,
          ESTADOS.VALORACION_COMPLETA,
          ESTADOS.PRE_RECOMENDACION_EMITIDA,
          ESTADOS.RECOMENDACION_EMITIDA,
          ESTADOS.APROBADO_CUPO_RESERVADO,
          ESTADOS.MATRICULADO
        ];
        return estadosProc.indexOf(est) >= 0 ||
          (entRes && entRes !== "PENDIENTE") ||
          Boolean(entFec) ||
          (pruRes && pruRes !== "PENDIENTE") ||
          Boolean(valCon);
      })(),
      pruebaResultado: val(row, map, C.PRUEBA_RESULTADO) || "PENDIENTE",
      pruebaPuntajes: [
        val(row, map, C.PRUEBA_PUNTAJE_1) || "",
        val(row, map, C.PRUEBA_PUNTAJE_2) || "",
        val(row, map, C.PRUEBA_PUNTAJE_3) || "",
        val(row, map, C.PRUEBA_PUNTAJE_4) || "",
        val(row, map, C.PRUEBA_PUNTAJE_5) || ""
      ],
      pruebaAreas: [
        (map[C.PRUEBA_AREA_1] !== undefined ? val(row, map, C.PRUEBA_AREA_1) : "") || "",
        (map[C.PRUEBA_AREA_2] !== undefined ? val(row, map, C.PRUEBA_AREA_2) : "") || "",
        (map[C.PRUEBA_AREA_3] !== undefined ? val(row, map, C.PRUEBA_AREA_3) : "") || "",
        (map[C.PRUEBA_AREA_4] !== undefined ? val(row, map, C.PRUEBA_AREA_4) : "") || "",
        (map[C.PRUEBA_AREA_5] !== undefined ? val(row, map, C.PRUEBA_AREA_5) : "") || ""
      ],
      psicologiaResultado: (map[C.PSICOLOGIA_RESULTADO] !== undefined ? val(row, map, C.PSICOLOGIA_RESULTADO) : "") || "",
      psicologiaComentario: (map[C.PSICOLOGIA_COMENTARIO] !== undefined ? val(row, map, C.PSICOLOGIA_COMENTARIO) : "") || "",
      psicologiaConducta: (map[C.PSICOLOGIA_CONDUCTA] !== undefined ? val(row, map, C.PSICOLOGIA_CONDUCTA) : "") || "",
      urlContratoDoc: (map[C.URL_CONTRATO_DOC] !== undefined ? val(row, map, C.URL_CONTRATO_DOC) : "") || "",
      urlContratoPdf: (map[C.URL_CONTRATO_PDF] !== undefined ? val(row, map, C.URL_CONTRATO_PDF) : "") || "",
      puntajeCompuesto: val(row, map, C.PUNTAJE_COMPUESTO) || "",
      rankingPosicion: val(row, map, C.RANKING_POSICION) || "",
      urlBoletinPrevio: val(row, map, C.URL_BOLETIN_PREVIO) || "",
      urlBoletinT1: val(row, map, C.URL_BOLETIN_T1) || "",
      urlBoletinT2: val(row, map, C.URL_BOLETIN_T2) || "",
      analisisBoletinesJson: val(row, map, C.ANALISIS_BOLETINES_JSON) || "",
      urlIpdeDoc: (map[C.URL_IPDE_DOC] !== undefined ? val(row, map, C.URL_IPDE_DOC) : "") || "",
      analisisIpdeJson: (map[C.ANALISIS_IPDE_JSON] !== undefined ? val(row, map, C.ANALISIS_IPDE_JSON) : "") || "",
      valoracionConclusion: val(row, map, C.VALORACION_CONCLUSION) || "",
      valoracionCompromiso: (map[C.VALORACION_COMPROMISO] !== undefined ? val(row, map, C.VALORACION_COMPROMISO) : "") || "",
      urlCompromisoDoc: (map[C.URL_COMPROMISO_DOC] !== undefined ? val(row, map, C.URL_COMPROMISO_DOC) : "") || "",
      urlCompromisoPdf: (map[C.URL_COMPROMISO_PDF] !== undefined ? val(row, map, C.URL_COMPROMISO_PDF) : "") || "",
      recomendacion: val(row, map, C.RECOMENDACION) || "PENDIENTE",
      recomendacionDetalle: val(row, map, C.RECOMENDACION_DETALLE) || "",
      preRecomendacion: val(row, map, C.PRE_RECOMENDACION_COMITE) || "",
      actaFirmada: (map[C.ACTA_FIRMADA] !== undefined ? val(row, map, C.ACTA_FIRMADA) : "") || "",
      urlFotoActaFirmada: (map[C.URL_ACTA_FIRMADA] !== undefined ? val(row, map, C.URL_ACTA_FIRMADA) : "") || "",
      matriculaFecha: val(row, map, C.MATRICULA_FECHA) || "",
      renunciaFecha: val(row, map, C.RENUNCIA_FECHA) || ""
    };
  }).reverse();

  return enriquecerHermanos(resultado);
}

/** Registros con depuración de campos restringidos según rol y filtrados por nivel. */
function obtenerRegistros() {
  const usuario = validarPermiso("VER_POSTULACIONES");
  const puedeVerRec = tienePermiso("VER_RECOMENDACION", usuario.roles);
  const puedeVerPre = tienePermiso("VER_PRE_RECOMENDACION", usuario.roles);

  let regs = obtenerRegistrosInterno();

  // Filtrado RBAC por nivel educativo si no es Superadmin o Admin
  const roles = usuario.roles || [usuario.rol];
  const esSuperOAdmin = roles.indexOf(ROLES.SUPERADMIN) !== -1 || roles.indexOf(ROLES.ADMIN) !== -1;
  if (!esSuperOAdmin && Array.isArray(usuario.niveles) && usuario.niveles.length > 0) {
    regs = regs.filter(function(r) {
      return !r.nivel || usuarioTieneAccesoANivel(usuario, r.nivel);
    });
  }

  const resultado = regs.map(function(r) {
    const copia = Object.assign({}, r);
    if (!puedeVerRec) { delete copia.recomendacion; delete copia.recomendacionDetalle; }
    if (!puedeVerPre) { delete copia.preRecomendacion; }
    return copia;
  });
  return sanitizarParaCliente(resultado);
}

function obtenerDetallePostulacion(codigo) {
  const usuario = validarPermiso("VER_POSTULACIONES");
  const ctx = getFilaPorCodigo(codigo);

  // Validación de nivel para acceso al expediente detallado
  const cursoPostulado = obtenerCursoPostuladoDesdeRow(ctx.data, ctx.mapa) || ctx.get(C.CURSO_ASIGNADO) || "";
  const nivel = obtenerNivelPostulante(ctx.data, ctx.mapa, cursoPostulado);
  if (nivel && !usuarioTieneAccesoANivel(usuario, nivel)) {
    throw new Error("Acceso denegado: Su usuario no tiene permisos para ver expedientes del nivel " + nivel);
  }

  const detalle = {};
  Object.keys(C).forEach(function(key) {
    detalle[key] = ctx.get(C[key]);
    detalle[C[key]] = ctx.get(C[key]);
  });
  Object.keys(ctx.mapa).forEach(function(colNombre) {
    if (detalle[colNombre] === undefined) detalle[colNombre] = ctx.get(colNombre);
  });

  const pdfUrls = obtenerUrlsPdf(detalle[C.URL_PDF] || "");
  detalle.pdfPreviewUrl = pdfUrls.previewUrl;
  detalle.pdfDownloadUrl = pdfUrls.downloadUrl;
  detalle.drivePdfUrl = pdfUrls.driveUrl;
  detalle.nivel = nivel;
  detalle.cursoPostulado = cursoPostulado;
  detalle.turno = ctx.get(C.TURNO) || ctx.get("Turno al que postula") || "Mañana";
  detalle.prioridades = analizarPrioridadesPostulante(ctx.data, ctx.mapa);
  detalle.parientesDeclarados = (detalle.prioridades && detalle.prioridades.parientesDeclarados) || [];
  if (!detalle.grupoFamiliar || !String(detalle.grupoFamiliar).trim()) {
    detalle.grupoFamiliar = calcularGrupoFamiliar(
      ctx.get(C.CORREO_PADRE),
      ctx.get(C.CORREO_MADRE),
      ctx.get(C.CELULAR_PADRE),
      ctx.get(C.CELULAR_MADRE),
      ctx.get(C.CORREO_GENERAL)
    );
  }
  // Construcción de datos normalizados para verificación de filiación y contrato
  const nEst = [ctx.get(C.NOMBRES), ctx.get(C.APELLIDO_PATERNO), ctx.get(C.APELLIDO_MATERNO)].filter(Boolean).join(" ").trim() ||
               ctx.get("Nombre Completo") || ctx.get("Nombre del Postulante") || "";
  const nPadre = ctx.get("Nombre Completo del Padre") || [
    ctx.get("Nombres del Padre") || ctx.get("Nombres del Padre o Tutor") || ctx.get("Nombre del Padre"),
    ctx.get("Apellido Paterno del Padre") || ctx.get("Apellido paterno del Padre o Tutor"),
    ctx.get("Apellido Materno del Padre") || ctx.get("Apellido materno del Padre o Tutor")
  ].filter(Boolean).join(" ").trim();
  const ciPad = ctx.get(C.CI_PADRE) || ctx.get("Carnet de Identidad del Padre") || ctx.get("C.I. Padre") || ctx.get("Número de carnet de identidad") || ctx.get("Cédula de Identidad del Padre / Tutor") || "";
  const telPad = ctx.get(C.CELULAR_PADRE) || ctx.get("Teléfono Celular") || ctx.get("Número de Celular del Padre / Tutor") || ctx.get("Teléfono Celular del Padre") || "";

  const nMadre = ctx.get("Nombre Completo de la Madre") || [
    ctx.get("Nombres de la Madre") || ctx.get("Nombre de la Madre"),
    ctx.get("Apellido Paterno de la Madre") || ctx.get("Apellido paterno de la Madre"),
    ctx.get("Apellido Materno de la Madre") || ctx.get("Apellido materno de la Madre")
  ].filter(Boolean).join(" ").trim();
  const ciMad = ctx.get(C.CI_MADRE) || ctx.get("Carnet de Identidad de la Madre") || ctx.get("C.I. Madre") || ctx.get("Número de carnet de identidad de la Madre") || ctx.get("Cédula de Identidad de la Madre") || "";
  const telMad = ctx.get(C.CELULAR_MADRE) || ctx.get("Teléfono Celular de la Madre") || ctx.get("Número de Celular de la Madre") || "";

  detalle.nombreEstudianteCompleto = String(nEst || "").toUpperCase();
  detalle.nombrePadreCompleto = String(nPadre || "").toUpperCase();
  detalle.ciPadre = ciPad;
  detalle.celularPadre = telPad;
  detalle.nombreMadreCompleto = String(nMadre || "").toUpperCase();
  detalle.ciMadre = ciMad;
  detalle.celularMadre = telMad;

  detalle.hermanoActivoColegio = detalle.prioridades ? detalle.prioridades.esHermanoActivoFormulario : false;
  detalle.hermanosActivosTexto = detalle.prioridades ? (detalle.prioridades.hermanoActivoFormularioTexto || "") : "";

  detalle.psicologiaResultado = ctx.get(C.PSICOLOGIA_RESULTADO) || "";
  detalle.psicologiaComentario = ctx.get(C.PSICOLOGIA_COMENTARIO) || "";
  detalle.psicologiaConducta = ctx.get(C.PSICOLOGIA_CONDUCTA) || "";
  detalle.cantidadPruebas = (ctx.mapa[C.PRUEBA_CANTIDAD] !== undefined ? Number(ctx.get(C.PRUEBA_CANTIDAD)) : 0) || 0;
  detalle[C.PRUEBA_CANTIDAD] = detalle.cantidadPruebas;

  detalle.pruebaPuntajes = [
    detalle[C.PRUEBA_PUNTAJE_1] || "", detalle[C.PRUEBA_PUNTAJE_2] || "",
    detalle[C.PRUEBA_PUNTAJE_3] || "", detalle[C.PRUEBA_PUNTAJE_4] || "",
    detalle[C.PRUEBA_PUNTAJE_5] || ""
  ];
  detalle.pruebaAreas = [
    (ctx.mapa[C.PRUEBA_AREA_1] !== undefined ? detalle[C.PRUEBA_AREA_1] : "") || "",
    (ctx.mapa[C.PRUEBA_AREA_2] !== undefined ? detalle[C.PRUEBA_AREA_2] : "") || "",
    (ctx.mapa[C.PRUEBA_AREA_3] !== undefined ? detalle[C.PRUEBA_AREA_3] : "") || "",
    (ctx.mapa[C.PRUEBA_AREA_4] !== undefined ? detalle[C.PRUEBA_AREA_4] : "") || "",
    (ctx.mapa[C.PRUEBA_AREA_5] !== undefined ? detalle[C.PRUEBA_AREA_5] : "") || ""
  ];
  detalle.citaEntrevistador = (ctx.mapa[C.CITA_ENTREVISTADOR] !== undefined ? detalle[C.CITA_ENTREVISTADOR] : "") || "";
  detalle.citaEvaluador = (ctx.mapa[C.CITA_EVALUADOR] !== undefined ? detalle[C.CITA_EVALUADOR] : "") || "";
  detalle.titularContrato = String((ctx.mapa[C.TITULAR_CONTRATO] !== undefined ? detalle[C.TITULAR_CONTRATO] : "") || ctx.get("Titular del Contrato") || ctx.get("Titular Contrato") || nPadre || nMadre || "").toUpperCase();
  detalle.ciTitularContrato = (ctx.mapa[C.CI_TITULAR_CONTRATO] !== undefined ? detalle[C.CI_TITULAR_CONTRATO] : "") || ctx.get("CI Titular del Contrato") || ctx.get("CI Titular Contrato") || (detalle.titularContrato === nMadre ? ciMad : ciPad) || "";
  detalle.datosVerificados = (ctx.mapa[C.DATOS_VERIFICADOS_ENTREVISTA] !== undefined ? detalle[C.DATOS_VERIFICADOS_ENTREVISTA] : "") || ctx.get("Datos Verificados en Entrevista") || ctx.get("Datos Verificados Entrevista") || "";
  detalle.requiereAval = (ctx.mapa[C.REQUIERE_AVAL] !== undefined ? String(ctx.get(C.REQUIERE_AVAL) || "").toUpperCase() === "SI" : false);
  detalle[C.REQUIERE_AVAL] = detalle.requiereAval ? "SI" : "NO";
  detalle.actaFirmada = (ctx.mapa[C.ACTA_FIRMADA] !== undefined ? ctx.get(C.ACTA_FIRMADA) : "") || ctx.get("Acta Firmada") || "";
  detalle[C.ACTA_FIRMADA] = detalle.actaFirmada;
  detalle.urlFotoActaFirmada = (ctx.mapa[C.URL_ACTA_FIRMADA] !== undefined ? ctx.get(C.URL_ACTA_FIRMADA) : "") || ctx.get("URL Foto Acta Firmada") || "";
  detalle[C.URL_ACTA_FIRMADA] = detalle.urlFotoActaFirmada;
  detalle.fechaActaFirmada = (ctx.mapa[C.FECHA_ACTA_FIRMADA] !== undefined ? ctx.get(C.FECHA_ACTA_FIRMADA) : "") || ctx.get("Fecha Acta Firmada") || "";
  detalle[C.FECHA_ACTA_FIRMADA] = detalle.fechaActaFirmada;
  detalle.urlContratoDoc = (ctx.mapa[C.URL_CONTRATO_DOC] !== undefined ? detalle[C.URL_CONTRATO_DOC] : "") || "";
  detalle.urlContratoPdf = (ctx.mapa[C.URL_CONTRATO_PDF] !== undefined ? detalle[C.URL_CONTRATO_PDF] : "") || "";
  detalle.urlIpdeDoc = (ctx.mapa[C.URL_IPDE_DOC] !== undefined ? detalle[C.URL_IPDE_DOC] : "") || "";
  detalle.analisisIpdeJson = (ctx.mapa[C.ANALISIS_IPDE_JSON] !== undefined ? detalle[C.ANALISIS_IPDE_JSON] : "") || "";
  try {
    detalle.analisisIpde = detalle.analisisIpdeJson ? JSON.parse(detalle.analisisIpdeJson) : null;
  } catch (eIpde) {
    detalle.analisisIpde = null;
  }
  detalle.plazo = calcularPlazoActual(ctx.data, ctx.mapa, new Date());

  // Confidencialidad por rol (v3.1)
  if (!tienePermiso("VER_RECOMENDACION", usuario.roles)) {
    ["Recomendación", "Recomendación Detalle", "Recomendación Fecha", "recomendacion", "recomendacionDetalle", "preRecomendacion"].forEach(function(k) { delete detalle[k]; });
  }
  if (!tienePermiso("VER_PRE_RECOMENDACION", usuario.roles)) {
    ["Pre-Recomendación Comité", "Pre-Recomendación Fecha", "preRecomendacion"].forEach(function(k) { delete detalle[k]; });
  }
  enriquecerDetalleHermanos(detalle);
  return sanitizarParaCliente(detalle);
}

/** Pipeline semáforo para el tablero de seguimiento. */
function obtenerReporteEtapas() {
  validarPermiso("VER_POSTULACIONES");
  return sanitizarParaCliente({
    ok: true,
    total: obtenerRegistrosInterno().length,
    etapas: [
      { id: "registro", nombre: "1. Registro" },
      { id: "documentos", nombre: "2. Documentos" },
      { id: "cita", nombre: "3. Citación" },
      { id: "entrevista", nombre: "4. Entrevista" },
      { id: "prueba", nombre: "5. Prueba / DUA" },
      { id: "valoracion", nombre: "6. Gabinete Psicopedagógico" },
      { id: "comite", nombre: "7. Pre-Recomendación Comité" },
      { id: "recomendacion", nombre: "8. Recomendación oficial" },
      { id: "direccion", nombre: "9. Dirección y paralelo" },
      { id: "matricula", nombre: "10. Matrícula" }
    ],
    postulantes: obtenerRegistros()
  });
}

// =================================================================================================
// 24. DASHBOARD EJECUTIVO Y ANALÍTICA AVANZADA
// =================================================================================================

function obtenerDashboardData() {
  validarPermiso("VER_DASHBOARD");
  return sanitizarParaCliente(obtenerDashboardDataInterno());
}

function obtenerDashboardDataInterno() {
  const sheet = getSheetPostulaciones();
  const data = sheet.getDataRange().getValues();
  const cursos = obtenerCursosInterno();
  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());

  if (data.length < 2) {
    return {
      resumen: { total: 0, aprobados: 0, admitidos: 0, matriculados: 0, listaEspera: 0, noAprobados: 0, noAdmitidos: 0, enProceso: 0, tasaAprobacion: 0, tasaAdmision: 0 },
      embudo: { registrados: 0, documentosEntregados: 0, entrevistaCompletada: 0, pruebaCompletada: 0, valoracionCompletada: 0, aprobados: 0, admitidos: 0, matriculados: 0 },
      prioridades: { conHermanos: 0, hermanosActivos: 0, hermanosPostulando: 0, becaTercerHermano: 0, hijosPersonal: 0, procesoPersonal: 0, recomendados: 0 },
      estados: {}, decisiones: {}, cursosPostulados: {}, cursosAsignados: {},
      cursos: cursos, resumenCursos: obtenerResumenCuposPorCurso(),
      alertas: generarAlertasDesdeCursos(cursos), proximasEntrevistas: []
    };
  }

  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  const filas = data.slice();

  let total = 0, aprobados = 0, matriculados = 0, listaEspera = 0, noAprobados = 0, pCorreosFallidos = 0;
  let docs = 0, entrevistas = 0, pruebas = 0, valoraciones = 0;
  let pHermanos = 0, pHermanosActivos = 0, pHermanosPostulando = 0, pBeca = 0, pPersonal = 0, pProcesoPersonal = 0, pRecomendados = 0;
  const estados = {}, decisiones = {}, cursosPostulados = {}, cursosAsignados = {};
  const alertas = generarAlertasDesdeCursos(cursos).concat(generarAlertasDePlazos(filas, map, ahora));

  // Conteo de grupos familiares para detectar postulantes simultáneos
  const gruposCount = {};
  filas.forEach(function(r) {
    const g = String(val(r, map, C.GRUPO_FAMILIAR) || "").trim() ||
              calcularGrupoFamiliar(val(r, map, C.CORREO_PADRE), val(r, map, C.CORREO_MADRE), val(r, map, C.CELULAR_PADRE), val(r, map, C.CELULAR_MADRE), val(r, map, C.CORREO_GENERAL));
    if (g) gruposCount[g] = (gruposCount[g] || 0) + 1;
  });

  const activosColegio = obtenerEstudiantesActivos();

  // Enriquecer registros con orden de edad y asignación precisa de becas para métricas y alertas
  const listaEnriquecida = enriquecerHermanos(filas.map(function(row, index) {
    const cod = val(row, map, C.CODIGO) || formatearCodigo(index + 1);
    const cp = obtenerCursoPostuladoDesdeRow(row, map);
    const fn = val(row, map, C.FECHA_NACIMIENTO) || val(row, map, "Fecha de cuándo nació") || "";
    const gF = String(val(row, map, C.GRUPO_FAMILIAR) || "").trim() ||
              calcularGrupoFamiliar(val(row, map, C.CORREO_PADRE), val(row, map, C.CORREO_MADRE), val(row, map, C.CELULAR_PADRE), val(row, map, C.CELULAR_MADRE), val(row, map, C.CORREO_GENERAL));
    const prio = analizarPrioridadesPostulante(row, map);
    return {
      codigo: cod,
      cursoPostulado: cp,
      cursoAsignado: val(row, map, C.CURSO_ASIGNADO) || "",
      fechaNacimiento: fn,
      grupoFamiliar: gF,
      prioridades: prio,
      hermanoActivoColegio: prio.esHermanoActivoFormulario,
      hermanosActivosTexto: prio.hermanoActivoFormularioTexto || ""
    };
  }));
  const enrMap = {};
  listaEnriquecida.forEach(function(item) { enrMap[item.codigo] = item; });

  filas.forEach(function(row, index) {
    total++;
    const codigo = val(row, map, C.CODIGO) || formatearCodigo(index + 1);
    const nombre = obtenerNombreCompletoDesdeRow(row, map);
    const estado = String(val(row, map, C.ESTADO) || "SIN_ESTADO").toUpperCase();
    const decision = String(val(row, map, C.DECISION_FINAL) || DECISIONES.PENDIENTE).toUpperCase();
    const fechaRegistro = new Date(val(row, map, C.MARCA_TEMPORAL));

    // Detección diferenciada de fallos en envío de correo de confirmación
    const estadoCorreo = String(val(row, map, C.ESTADO_CORREO) || "").trim();
    const esCorreoFallido = estadoCorreo.indexOf("❌") >= 0 ||
                            estadoCorreo.toLowerCase().indexOf("error") >= 0 ||
                            estadoCorreo.toLowerCase().indexOf("invalid") >= 0 ||
                            estadoCorreo.toLowerCase().indexOf("fall") >= 0;
    if (esCorreoFallido) {
      pCorreosFallidos++;
      alertas.push({
        tipo: "CORREO_NO_ENVIADO",
        nivel: "CRITICO",
        titulo: "Fallo en correo de confirmación",
        mensaje: nombre + " (" + codigo + "): " + (estadoCorreo.replace(/^❌\s*/, "") || "No enviado"),
        fecha: fechaRegistro,
        codigo: codigo,
        icono: "fas fa-envelope-circle-xmark",
        color: "danger"
      });
    }

    estados[estado] = (estados[estado] || 0) + 1;
    decisiones[decision] = (decisiones[decision] || 0) + 1;

    if (estado === ESTADOS.MATRICULADO) { matriculados++; aprobados++; }
    else if (decision === DECISIONES.APROBADO || estado === ESTADOS.APROBADO_CUPO_RESERVADO) aprobados++;
    else if (decision === DECISIONES.NO_APROBADO || estado === ESTADOS.NO_APROBADO) noAprobados++;
    else if (decision === DECISIONES.LISTA_ESPERA || estado === ESTADOS.LISTA_ESPERA) listaEspera++;

    if (String(val(row, map, C.DOCUMENTOS_ENTREGADOS)).toUpperCase() === "SI") docs++;
    const ent = String(val(row, map, C.ENTREVISTA_RESULTADO)).toUpperCase();
    if (ent && ent !== "PENDIENTE") entrevistas++;
    const pru = String(val(row, map, C.PRUEBA_RESULTADO)).toUpperCase();
    if (pru && pru !== "PENDIENTE") pruebas++;
    const con = String(val(row, map, C.VALORACION_CONCLUSION)).toUpperCase();
    if (con) valoraciones++;

    const cp = obtenerCursoPostuladoDesdeRow(row, map);
    if (cp) cursosPostulados[cp] = (cursosPostulados[cp] || 0) + 1;
    const ca = String(val(row, map, C.CURSO_ASIGNADO) || "").trim();
    if (ca) cursosAsignados[ca] = (cursosAsignados[ca] || 0) + 1;

    const prio = analizarPrioridadesPostulante(row, map);
    if (prio.tieneHermanos) pHermanos++;
    const enr = enrMap[codigo];
    if (enr && (enr.esTercerHermanoReal || enr.esCuartoHermanoReal)) pBeca++;
    else if (!enr && prio.esTercerHermano) pBeca++;
    if (prio.esHijoTrabajador) pPersonal++;
    if (prio.esRecomendado) pRecomendados++;

    const entFecha = val(row, map, C.ENTREVISTA_FECHA);
    const estadosProcPersonal = [
      ESTADOS.ENTREVISTA_EN_PROCESO,
      ESTADOS.ENTREVISTA_COMPLETA,
      ESTADOS.PRUEBA_COMPLETA,
      ESTADOS.VALORACION_COMPLETA,
      ESTADOS.PRE_RECOMENDACION_EMITIDA,
      ESTADOS.RECOMENDACION_EMITIDA,
      ESTADOS.APROBADO_CUPO_RESERVADO,
      ESTADOS.MATRICULADO
    ];
    const inicioProcesoPersonal = estadosProcPersonal.indexOf(estado) >= 0 ||
      (ent && ent !== "PENDIENTE") ||
      Boolean(entFecha) ||
      (pru && pru !== "PENDIENTE") ||
      Boolean(con);
    if (inicioProcesoPersonal) pProcesoPersonal++;

    const gF = String(val(row, map, C.GRUPO_FAMILIAR) || "").trim() ||
              calcularGrupoFamiliar(val(row, map, C.CORREO_PADRE), val(row, map, C.CORREO_MADRE), val(row, map, C.CELULAR_PADRE), val(row, map, C.CELULAR_MADRE), val(row, map, C.CORREO_GENERAL));
    if (gF && gruposCount[gF] > 1) pHermanosPostulando++;

    const tieneActivos = prio.tieneHermanos || (gF && activosColegio.some(function(a) { return a.grupo === gF; }));
    if (tieneActivos) pHermanosActivos++;

    if ([ESTADOS.CITA_PROGRAMADA, ESTADOS.CITA_REPROGRAMADA].includes(estado)) {
      const fc = new Date(val(row, map, C.CITA_FECHA));
      if (!isNaN(fc.getTime())) {
        const fc0 = new Date(fc.getFullYear(), fc.getMonth(), fc.getDate());
        if (fc0.getTime() === hoy.getTime()) {
          alertas.push({
            tipo: "ENTREVISTA_HOY", nivel: "INFO", titulo: "Entrevista programada para hoy",
            mensaje: nombre + " • " + (val(row, map, C.CITA_HORA) || "Hora por confirmar"),
            fecha: fc, codigo: codigo, icono: "fas fa-calendar-day", color: "primary"
          });
        }
      }
    }
    const d = String(val(row, map, C.DOCUMENTOS_ENTREGADOS)).toUpperCase();
    if (d !== "SI" && !isNaN(fechaRegistro.getTime())) {
      const dias = Math.floor((hoy - fechaRegistro) / 86400000);
      if (dias >= LIMITES.DIAS_DOCUMENTOS_PENDIENTES) {
        alertas.push({
          tipo: "DOCUMENTOS_PENDIENTES", nivel: "ADVERTENCIA",
          titulo: "Documentos pendientes por " + dias + " días",
          mensaje: nombre + " (" + codigo + ")", fecha: fechaRegistro, codigo: codigo,
          icono: "fas fa-file-invoice", color: "warning"
        });
      }
    }
    if (estado === ESTADOS.AUSENTE_ENTREVISTA) {
      alertas.push({
        tipo: "ENTREVISTA_PERDIDA", nivel: "CRITICO", titulo: "Postulante ausente a entrevista",
        mensaje: nombre + " no asistió a su citación.", fecha: ahora, codigo: codigo,
        icono: "fas fa-user-clock", color: "danger"
      });
    }
    if (!esEstadoFinal(estado) && !isNaN(fechaRegistro.getTime())) {
      const dias = Math.floor((hoy - fechaRegistro) / 86400000);
      if (dias >= LIMITES.DIAS_PROCESO_ESTANCADO) {
        alertas.push({
          tipo: "PROCESO_ESTANCADO", nivel: "ADVERTENCIA", titulo: "Proceso estancado (" + dias + " días)",
          mensaje: nombre + " continúa en etapa " + estado, fecha: fechaRegistro, codigo: codigo,
          icono: "fas fa-hourglass-half", color: "warning"
        });
      }
    }
    if (enr ? (enr.esTercerHermanoReal || enr.esCuartoHermanoReal) : (prio.aplicaBecaTercerHermano || prio.esTercerHermano)) {
      const es4 = enr ? enr.esCuartoHermanoReal : false;
      alertas.push({
        tipo: es4 ? "BECA_CUARTO_HERMANO" : "BECA_TERCER_HERMANO",
        nivel: "ADVERTENCIA",
        titulo: es4 ? "Postulante es 4to+ hermano (Beca 100% aplicable)" : "Postulante es 3er hermano (Media Beca 50% aplicable)",
        mensaje: nombre + " (" + codigo + ")" + (enr ? " - posición " + enr.posicionHermano + " de " + enr.totalHermanosInstitucion + " hermanos." : "") + " - verificar exención en matrícula.",
        fecha: fechaRegistro, codigo: codigo, icono: "fas fa-graduation-cap", color: "warning"
      });
    }
  });

  const proximas = leerAgendaCruda()
    .filter(function(b) { return b.fecha >= Utilities.formatDate(hoy, ZONA_HORARIA, "yyyy-MM-dd") && b.estado !== "CANCELADA"; })
    .sort(function(a, b) { return a.fecha === b.fecha ? horaAMinutos(a.horaInicio) - horaAMinutos(b.horaInicio) : (a.fecha < b.fecha ? -1 : 1); })
    .slice(0, LIMITES.ENTREVISTAS_PROXIMAS);

  return {
    resumen: {
      total: total, aprobados: aprobados, admitidos: aprobados, matriculados: matriculados,
      listaEspera: listaEspera, noAprobados: noAprobados, noAdmitidos: noAprobados,
      enProceso: Math.max(total - aprobados - noAprobados - listaEspera, 0),
      procesoPersonal: pProcesoPersonal,
      tasaAprobacion: total ? Math.round((aprobados / total) * 100) : 0,
      tasaAdmision: total ? Math.round((aprobados / total) * 100) : 0,
      correosFallidos: pCorreosFallidos
    },
    embudo: {
      registrados: total, documentosEntregados: docs, entrevistaCompletada: entrevistas,
      pruebaCompletada: pruebas, valoracionCompletada: valoraciones,
      aprobados: aprobados, admitidos: aprobados, matriculados: matriculados
    },
    prioridades: {
      conHermanos: pHermanos,
      hermanosActivos: pHermanosActivos,
      hermanosPostulando: pHermanosPostulando,
      becaTercerHermano: pBeca,
      hijosPersonal: pPersonal,
      procesoPersonal: pProcesoPersonal,
      recomendados: pRecomendados
    },
    estados: estados, decisiones: decisiones,
    cursosPostulados: cursosPostulados, cursosAsignados: cursosAsignados,
    cursos: cursos,
    resumenCursos: obtenerResumenCuposPorCurso(),
    alertas: alertas,
    proximasEntrevistas: proximas
  };
}

function generarAlertasDesdeCursos(cursos) {
  const alertas = [];
  (cursos || []).forEach(function(curso) {
    if (curso.cupoMaximo > 0) {
      const pct = ((curso.confirmadosActuales + curso.aprobadosPostulantes) / curso.cupoMaximo) * 100;
      if (pct >= LIMITES.PORCENTAJE_CUPO_CRITICO) {
        alertas.push({
          tipo: "CUPO_CRITICO", nivel: "CRITICO",
          titulo: "Cupo crítico: " + curso.curso + " " + curso.paralelo,
          mensaje: (curso.confirmadosActuales + curso.aprobadosPostulantes) + "/" + curso.cupoMaximo + " plazas (" + Math.round(pct) + "%)",
          fecha: new Date(), curso: curso.curso, icono: "fas fa-exclamation-triangle", color: "danger"
        });
      } else if (pct >= LIMITES.PORCENTAJE_CUPO_ADVERTENCIA) {
        alertas.push({
          tipo: "CUPO_ADVERTENCIA", nivel: "ADVERTENCIA",
          titulo: "Vacantes por agotarse: " + curso.curso + " " + curso.paralelo,
          mensaje: (curso.confirmadosActuales + curso.aprobadosPostulantes) + "/" + curso.cupoMaximo + " plazas (" + Math.round(pct) + "%)",
          fecha: new Date(), curso: curso.curso, icono: "fas fa-exclamation-circle", color: "warning"
        });
      }
    }
  });
  return alertas;
}

/** Analítica avanzada: SLA por etapa, serie temporal, turnos, niveles y matriz curso×estado. */
function obtenerAnaliticaAvanzada() {
  validarPermiso("VER_ANALITICA");
  const sheet = getSheetPostulaciones();
  const data = sheet.getDataRange().getValues();
  const resultado = { kpis: {}, slaPorEtapa: [], serieTemporal: [], porTurno: {}, porNivel: {}, matrizCursoEstado: {} };
  if (data.length < 2) return sanitizarParaCliente(resultado);

  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  const etapas = [
    { nombre: "Documentos", inicio: C.MARCA_TEMPORAL, fin: C.DOCUMENTOS_FECHA, horas: 24, resp: "Secretaría" },
    { nombre: "Entrevista", inicio: C.DOCUMENTOS_FECHA, fin: C.ENTREVISTA_FECHA, horas: 24, resp: "Entrevistador/Psicología" },
    { nombre: "Evaluación", inicio: C.ENTREVISTA_FECHA, fin: C.PRUEBA_FECHA, horas: 24, resp: "Docente/Psicopedagogía" },
    { nombre: "Valoración", inicio: C.PRUEBA_FECHA, fin: C.VALORACION_FECHA, horas: 24, resp: "Gabinete" },
    { nombre: "Recomendación", inicio: C.VALORACION_FECHA, fin: C.RECOMENDACION_FECHA, horas: null, resp: "Admin/Dirección" },
    { nombre: "Decisión", inicio: C.RECOMENDACION_FECHA, fin: C.DIRECCION_FECHA, horas: 24, resp: "Dirección" }
  ];
  const duraciones = {};
  etapas.forEach(function(e) { duraciones[e.nombre] = []; });

  const porDia = {};
  let total = 0, aprobados = 0, decididos = 0, sumaDias = 0, cumplidas = 0, evaluadas = 0;
  let peorEtapa = null, peorRatio = -1;

  data.forEach(function(row) {
    total++;
    const decision = String(val(row, map, C.DECISION_FINAL) || "").toUpperCase();
    const estado = String(val(row, map, C.ESTADO) || "").toUpperCase();
    if (decision === DECISIONES.APROBADO || estado === ESTADOS.APROBADO_CUPO_RESERVADO || estado === ESTADOS.MATRICULADO) aprobados++;

    const reg = new Date(val(row, map, C.MARCA_TEMPORAL));
    if (!isNaN(reg.getTime())) {
      const clave = Utilities.formatDate(reg, ZONA_HORARIA, "yyyy-MM-dd");
      porDia[clave] = (porDia[clave] || 0) + 1;
    }
    const turno = String(val(row, map, "Turno al que postula") || "Sin turno").trim();
    resultado.porTurno[turno] = (resultado.porTurno[turno] || 0) + 1;
    const nivel = String(val(row, map, "Ciclo escolar al que postula") || "Sin nivel").trim();
    resultado.porNivel[nivel] = (resultado.porNivel[nivel] || 0) + 1;
    const curso = String(val(row, map, C.CURSO_ASIGNADO) || obtenerCursoPostuladoDesdeRow(row, map) || "Sin curso").trim();
    if (!resultado.matrizCursoEstado[curso]) resultado.matrizCursoEstado[curso] = {};
    resultado.matrizCursoEstado[curso][estado || "SIN_ESTADO"] = (resultado.matrizCursoEstado[curso][estado || "SIN_ESTADO"] || 0) + 1;

    etapas.forEach(function(e) {
      const fi = new Date(val(row, map, e.inicio));
      const ff = new Date(val(row, map, e.fin));
      if (isNaN(fi.getTime()) || isNaN(ff.getTime())) return;
      const horas = horasEntre(fi, ff);
      duraciones[e.nombre].push(horas);
      if (e.horas) {
        evaluadas++;
        if (horas <= e.horas) cumplidas++;
        const ratio = horas / e.horas;
        if (ratio > peorRatio) { peorRatio = ratio; peorEtapa = e.nombre; }
      }
    });
    const fd = new Date(val(row, map, C.DIRECCION_FECHA));
    if (!isNaN(reg.getTime()) && !isNaN(fd.getTime())) { decididos++; sumaDias += horasEntre(reg, fd) / 24; }
  });

  resultado.slaPorEtapa = etapas.map(function(e) {
    const arr = duraciones[e.nombre];
    const promedio = arr.length ? arr.reduce(function(a, b) { return a + b; }, 0) / arr.length : 0;
    let cumplimiento = null;
    if (e.horas && arr.length) {
      cumplimiento = Math.round(arr.filter(function(h) { return h <= e.horas; }).length / arr.length * 100);
    }
    return { etapa: e.nombre, responsables: e.resp, muestras: arr.length, promedioHoras: Math.round(promedio * 10) / 10, plazoHoras: e.horas, cumplimiento: cumplimiento };
  });

  for (let i = 29; i >= 0; i--) {
    const d = new Date(); d.setDate(d.getDate() - i);
    const clave = Utilities.formatDate(d, ZONA_HORARIA, "yyyy-MM-dd");
    resultado.serieTemporal.push({ fecha: clave, registros: porDia[clave] || 0 });
  }

  resultado.kpis = {
    total: total, aprobados: aprobados,
    conversion: total ? Math.round((aprobados / total) * 100) : 0,
    promedioDiasProceso: decididos ? Math.round((sumaDias / decididos) * 10) / 10 : 0,
    cumplimientoSLA: evaluadas ? Math.round((cumplidas / evaluadas) * 100) : 0,
    cuelloBotella: peorEtapa || "Sin datos"
  };
  return sanitizarParaCliente(resultado);
}

// =================================================================================================
// 25. AUDITORÍA, LOG DE ERRORES Y DIAGNÓSTICO
// =================================================================================================

function obtenerHistorialAuditoria(limite, filtroTexto) {
  validarPermiso("AUDITAR_SISTEMA");
  const hoja = getSheet(HOJA_HISTORIAL);
  if (!hoja || hoja.getLastRow() < 2) return { ok: true, registros: [] };
  const data = hoja.getDataRange().getValues();
  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  const filtro = String(filtroTexto || "").trim().toLowerCase();
  const max = Number(limite) || LIMITES.AUDITORIA_MAX_REGISTROS;

  let items = data.map(function(row) {
    return {
      fecha: val(row, map, "Fecha"), usuario: val(row, map, "Usuario"),
      codigo: val(row, map, "Código"), etapa: val(row, map, "Etapa"),
      estadoAnterior: val(row, map, "Estado anterior"), estadoNuevo: val(row, map, "Estado nuevo"),
      detalle: val(row, map, "Detalle")
    };
  });
  if (filtro) {
    items = items.filter(function(r) {
      return String(r.codigo || "").toLowerCase().indexOf(filtro) >= 0 ||
        String(r.usuario || "").toLowerCase().indexOf(filtro) >= 0 ||
        String(r.etapa || "").toLowerCase().indexOf(filtro) >= 0 ||
        String(r.detalle || "").toLowerCase().indexOf(filtro) >= 0;
    });
  }
  items.reverse();
  return sanitizarParaCliente({ ok: true, registros: items.slice(0, max) });
}

function obtenerLogErrores(limite) {
  validarPermiso("AUDITAR_SISTEMA");
  const hoja = getSheet(HOJA_ERRORES);
  if (!hoja || hoja.getLastRow() < 2) return { ok: true, errores: [] };
  const data = hoja.getDataRange().getValues();
  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  const max = Number(limite) || LIMITES.ERRORES_MAX_REGISTROS;
  const items = data.map(function(row) {
    return { fecha: val(row, map, "Fecha"), codigo: val(row, map, "Código"), funcion: val(row, map, "Función"), error: val(row, map, "Error") };
  }).reverse();
  return sanitizarParaCliente({ ok: true, errores: items.slice(0, max) });
}

function limpiarLogErrores() {
  try {
    validarPermiso("AUDITAR_SISTEMA");
    const hoja = getSheet(HOJA_ERRORES);
    if (hoja && hoja.getLastRow() > 1) hoja.deleteRows(2, hoja.getLastRow() - 1);
    return { ok: true, mensaje: "Registro de errores depurado." };
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

function diagnosticarSistema() {
  try {
    validarPermiso("AUDITAR_SISTEMA");
    const ss = getSpreadsheet();
    const requeridas = [
      HOJA_POSTULACIONES, HOJA_CURSOS, HOJA_USUARIOS, HOJA_HISTORIAL, HOJA_ERRORES,
      HOJA_CONFIG, HOJA_VALORACIONES, HOJA_CATALOGOS, HOJA_DISPONIBILIDAD, HOJA_AGENDA
    ];
    const hojas = {};
    requeridas.forEach(function(n) {
      const s = ss.getSheetByName(n);
      hojas[n] = { existe: !!s, filas: s ? s.getLastRow() : 0, columnas: s ? s.getLastColumn() : 0 };
    });
    let cuota = -1;
    try { cuota = MailApp.getRemainingDailyQuota(); } catch (e) {}

    let triggersList = [];
    try {
      triggersList = ScriptApp.getProjectTriggers().map(function(t) {
        return { handler: t.getHandlerFunction(), tipo: String(t.getEventType()) };
      });
    } catch (eTrig) {
      triggersList = [{ handler: "Gestión de Triggers: Requiere autorización (scope scriptapp)", tipo: "AVISO" }];
    }

    return sanitizarParaCliente({
      ok: true,
      diagnostico: {
        hojas: hojas,
        triggers: triggersList,
        cuotaCorreoDiaria: cuota,
        fechaServidor: new Date().toLocaleString("es-ES")
      }
    });
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

// =================================================================================================
// 26. ALERTAS POR CORREO CON RESPONSABLES + TRIGGER DIARIO
// =================================================================================================

function enviarAlertasPorCorreoInterno() {
  const alertas = obtenerDashboardDataInterno().alertas;
  const relevantes = alertas.filter(function(a) { return a.nivel === "CRITICO" || a.nivel === "ADVERTENCIA"; });
  if (!relevantes.length) return { ok: true, mensaje: "No hay alertas críticas ni advertencias." };

  let destinatarios = obtenerCorreosAdministradores();
  relevantes.forEach(function(a) {
    if (a.rolesResponsables && a.rolesResponsables.length) {
      destinatarios = destinatarios.concat(obtenerCorreosPorRoles(a.rolesResponsables));
    }
  });
  destinatarios = correosUnicos(destinatarios);
  if (!destinatarios.length) return { ok: false, mensaje: "Sin destinatarios configurados." };

  const criticas = relevantes.filter(function(a) { return a.nivel === "CRITICO"; });
  const advertencias = relevantes.filter(function(a) { return a.nivel === "ADVERTENCIA"; });

  let cuerpo = "RESUMEN DE ALERTAS • ADMISIONES " + obtenerConfiguracionDinamica().anio + "\n";
  cuerpo += "Generado: " + new Date().toLocaleString("es-ES") + "\n\n";
  if (criticas.length) {
    cuerpo += "ALERTAS CRÍTICAS (" + criticas.length + ")\n==============================\n";
    criticas.forEach(function(a) {
      cuerpo += "• " + a.titulo + "\n  " + a.mensaje + (a.responsables ? "\n  Responsable: " + a.responsables : "") + "\n\n";
    });
  }
  if (advertencias.length) {
    cuerpo += "\nADVERTENCIAS (" + advertencias.length + ")\n==============================\n";
    advertencias.forEach(function(a) {
      cuerpo += "• " + a.titulo + "\n  " + a.mensaje + (a.responsables ? "\n  Responsable: " + a.responsables : "") + "\n\n";
    });
  }

  const envio = enviarCorreosPrivados(destinatarios, "Alertas de Admisiones • " + new Date().toLocaleDateString("es-ES"), cuerpo, []);
  registrarHistorial("SISTEMA", "ALERTAS_CORREO", "Alertas enviadas: " + relevantes.length + " a " + destinatarios.length + " destinatarios.", "", "");
  return envio;
}

function triggerDiarioAlertas() {
  try {
    enviarAlertasPorCorreoInterno();
  } catch (error) {
    registrarError("", "triggerDiarioAlertas", error);
  }
}

/** CORRECCIÓN T3: reinstala triggers con lista blanca (no borra triggers de otros módulos). */
function reinstalarTriggers() {
  try {
    validarPermiso("AUDITAR_SISTEMA");
    const ss = getSpreadsheet();
    const blancos = ["onFormSubmit", "triggerDiarioAlertas"];
    try {
      ScriptApp.getProjectTriggers().forEach(function(t) {
        if (blancos.includes(t.getHandlerFunction())) ScriptApp.deleteTrigger(t);
      });
      ScriptApp.newTrigger("onFormSubmit").forSpreadsheet(ss).onFormSubmit().create();
      ScriptApp.newTrigger("triggerDiarioAlertas").timeBased().everyDays(1).atHour(7).create();
      return { ok: true, mensaje: "Triggers reinstalados exitosamente: onFormSubmit + alertas diarias 07:00." };
    } catch (eTrig) {
      return {
        ok: false,
        mensaje: "No se pudieron reinstalar los disparadores automáticos: " + eTrig.message + ". Verifica que el scope 'https://www.googleapis.com/auth/script.scriptapp' haya sido autorizado al subir el proyecto."
      };
    }
  } catch (error) {
    registrarError("", "reinstalarTriggers", error);
    return { ok: false, mensaje: error.message };
  }
}

// =================================================================================================
// 27. MIGRACIONES, BACKUPS, CATÁLOGOS Y CIERRE
// =================================================================================================

function parsearCSV(texto) {
  const filas = [];
  let fila = [], campo = "", enComillas = false;
  for (let i = 0; i < String(texto).length; i++) {
    const c = texto[i];
    if (enComillas) {
      if (c === '"') {
        if (texto[i + 1] === '"') { campo += '"'; i++; } else enComillas = false;
      } else campo += c;
    } else {
      if (c === '"') enComillas = true;
      else if (c === ",") { fila.push(campo); campo = ""; }
      else if (c === "\n") { fila.push(campo); filas.push(fila); fila = []; campo = ""; }
      else if (c !== "\r") campo += c;
    }
  }
  if (campo !== "" || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter(function(f) { return f.some(function(c) { return String(c).trim() !== ""; }); });
}

/** Migración masiva de postulaciones desde CSV (encabezados = nombres de columnas). */
function migrarPostulacionesCSV(csvTexto) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) return { ok: false, mensaje: "Sistema ocupado. Intente nuevamente." };
  try {
    validarPermiso("MIGRAR_DATOS");
    const filas = parsearCSV(csvTexto);
    if (filas.length < 2) return { ok: false, mensaje: "El CSV no contiene filas de datos." };

    const headersCSV = filas[0].map(function(h) { return String(h).trim(); });
    const sheet = asegurarColumnasPostulaciones();
    const mapa = mapearHeaders(sheet);
    const totalCols = sheet.getLastColumn();
    const nuevas = [];

    for (let i = 1; i < filas.length; i++) {
      const codigo = obtenerProximoCodigoInterno();
      const filaNueva = new Array(totalCols).fill("");
      filaNueva[mapa[C.CODIGO]] = codigo;
      filaNueva[mapa[C.ID]] = Utilities.getUuid();
      filaNueva[mapa[C.ESTADO]] = ESTADOS.REGISTRADO;
      filaNueva[mapa[C.MARCA_TEMPORAL]] = new Date();
      headersCSV.forEach(function(h, idx) {
        const col = mapa[h];
        if (col !== undefined && h !== C.CODIGO) filaNueva[col] = filas[i][idx] || "";
      });
      nuevas.push({ codigo: codigo, fila: filaNueva });
    }

    sheet.getRange(sheet.getLastRow() + 1, 1, nuevas.length, totalCols)
      .setValues(nuevas.map(function(n) { return n.fila; }));
    nuevas.forEach(function(n) {
      registrarHistorial(n.codigo, "MIGRACION", "Registro importado desde CSV.", "", ESTADOS.REGISTRADO);
    });
    return { ok: true, mensaje: nuevas.length + " postulaciones migradas correctamente." };
  } catch (error) {
    registrarError("", "migrarPostulacionesCSV", error);
    return { ok: false, mensaje: error.message };
  } finally {
    lock.releaseLock();
  }
}

/** Backup completo del libro en Drive (carpeta configurada o raíz). */
function crearBackupCompleto() {
  try {
    validarPermiso("CREAR_BACKUP");
    const ss = getSpreadsheet();
    const folderId = String(getConfigValue("FOLDER_BACKUP_ID", "")).trim();
    const nombre = "BACKUP_Admisiones_" + Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyyMMdd_HHmm");
    const copia = folderId
      ? DriveApp.getFileById(ss.getId()).makeCopy(nombre, DriveApp.getFolderById(folderId))
      : DriveApp.getFileById(ss.getId()).makeCopy(nombre);
    registrarHistorial("SISTEMA", "BACKUP", "Backup creado: " + copia.getName(), "", "");
    return { ok: true, mensaje: "Backup creado correctamente.", url: copia.getUrl() };
  } catch (error) {
    registrarError("", "crearBackupCompleto", error);
    return { ok: false, mensaje: error.message };
  }
}

function exportarHojaCSV(nombreHoja) {
  validarPermiso("AUDITAR_SISTEMA");
  const hoja = getSheet(nombreHoja);
  if (!hoja) throw new Error("No existe la hoja: " + nombreHoja);
  return hoja.getDataRange().getValues().map(function(f) {
    return f.map(function(c) {
      const s = String(c == null ? "" : c);
      return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(",");
  }).join("\n");
}

/** Catálogos dinámicos (el Admin añade/desactiva valores sin tocar código). */
function obtenerCatalogos() {
  const hoja = getOrCreateSheet(HOJA_CATALOGOS, ["Catalogo", "Valor", "Activo"]);
  if (hoja.getLastRow() === 1) {
    const filas = [];
    Object.keys(CATALOGOS_DEFAULT).forEach(function(cat) {
      CATALOGOS_DEFAULT[cat].forEach(function(v) { filas.push([cat, v, true]); });
    });
    hoja.getRange(2, 1, filas.length, 3).setValues(filas);
  }
  const data = hoja.getDataRange().getValues();
  data.shift();
  const map = {};
  data.forEach(function(r) {
    const cat = String(r[0]).trim();
    const activo = r[2] === true || String(r[2]).toUpperCase() === "TRUE";
    if (!cat || !activo) return;
    (map[cat] = map[cat] || []).push(String(r[1]));
  });
  return map;
}

function agregarValorCatalogo(catalogo, valor) {
  try {
    validarPermiso("GESTIONAR_CATALOGOS");
    catalogo = String(catalogo || "").trim().toUpperCase();
    valor = String(valor || "").trim();
    if (!catalogo || !valor) throw new Error("Catálogo y valor son obligatorios.");
    getOrCreateSheet(HOJA_CATALOGOS, ["Catalogo", "Valor", "Activo"]).appendRow([catalogo, valor, true]);
    registrarHistorial("SISTEMA", "CATALOGO", "Valor añadido: " + catalogo + " → " + valor, "", "");
    return { ok: true, mensaje: "Valor agregado al catálogo." };
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

function desactivarValorCatalogo(catalogo, valor) {
  try {
    validarPermiso("GESTIONAR_CATALOGOS");
    const hoja = getSheet(HOJA_CATALOGOS);
    if (!hoja) throw new Error("No existe la hoja Catalogos.");
    const data = hoja.getDataRange().getValues();
    for (let i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toUpperCase() === String(catalogo).trim().toUpperCase() &&
          String(data[i][1]).trim() === String(valor).trim()) {
        hoja.getRange(i + 1, 3).setValue(false);
        registrarHistorial("SISTEMA", "CATALOGO", "Valor desactivado: " + catalogo + " → " + valor, "", "");
        return { ok: true, mensaje: "Valor desactivado." };
      }
    }
    throw new Error("Valor no encontrado en el catálogo.");
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Poblado masivo de Grupo Familiar en Google Sheets (Columna DO / C.GRUPO_FAMILIAR).
 * Recorre todas las filas de la hoja de postulaciones y calcula la clave FAM-...
 * para los registros históricos que quedaron en blanco. Escribe en lote (setValues).
 */
function poblarGruposFamiliaresFaltantes() {
  try {
    validarPermiso("CONFIGURAR_SISTEMA");
    const sheet = getSheetPostulaciones();
    asegurarColumnasPostulaciones(sheet);
    const ultima = sheet.getLastRow();
    if (ultima < 2) return { ok: true, mensaje: "No hay postulaciones registradas.", actualizados: 0 };

    const map = mapearHeaders(sheet);
    if (map[C.GRUPO_FAMILIAR] === undefined) {
      throw new Error("No se encontró la columna '" + C.GRUPO_FAMILIAR + "' en la hoja.");
    }

    const range = sheet.getRange(2, 1, ultima - 1, sheet.getLastColumn());
    const data = range.getValues();
    let actualizados = 0;

    data.forEach(function(row) {
      const actual = String(row[map[C.GRUPO_FAMILIAR]] || "").trim();
      if (!actual) {
        const grupo = calcularGrupoFamiliar(
          row[map[C.CORREO_PADRE]],
          row[map[C.CORREO_MADRE]],
          row[map[C.CELULAR_PADRE]],
          row[map[C.CELULAR_MADRE]],
          row[map[C.CORREO_GENERAL]]
        );
        if (grupo) {
          row[map[C.GRUPO_FAMILIAR]] = grupo;
          actualizados++;
        }
      }
    });

    if (actualizados > 0) {
      range.setValues(data);
      registrarHistorial("SISTEMA", "POBLAR_GRUPOS_FAMILIARES", "Poblado masivo: " + actualizados + " postulaciones históricas asignadas a su Grupo Familiar.", "", "");
    }

    return {
      ok: true,
      mensaje: actualizados > 0
        ? "Se asignó Grupo Familiar con éxito a " + actualizados + " postulaciones históricas."
        : "Todas las postulaciones ya contaban con Grupo Familiar asignado.",
      actualizados: actualizados
    };
  } catch (error) {
    registrarError("", "poblarGruposFamiliaresFaltantes", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Alias de compatibilidad para backfill de grupo familiar */
function backfillGrupoFamiliar() {
  return poblarGruposFamiliaresFaltantes();
}

/**
 * Reintento controlado de envío de correo de confirmación a postulante.
 * Permite a Secretaría y Administradores reenviar el correo institucional con el PDF oficial
 * adjunto, opcionalmente a un nuevo correo corregido si el original tenía errores.
 */
function reintentarEnvioCorreoConfirmacion(codigo, nuevoCorreoOpcional) {
  try {
    validarPermiso("GESTIONAR_POSTULACIONES");
    if (!codigo) throw new Error("Código de postulante no especificado.");

    const ctx = getFilaPorCodigo(codigo);
    const row = ctx.data;
    const map = ctx.mapa;
    const sheet = ctx.sheet;
    const rowNum = ctx.row;

    // Determinar destinatarios limpios
    let destinatarios = [];
    if (nuevoCorreoOpcional && String(nuevoCorreoOpcional).trim()) {
      destinatarios = correosUnicos([nuevoCorreoOpcional]);
    }
    if (!destinatarios.length) {
      destinatarios = correosUnicos(obtenerCorreosDeFila(row, map));
    }

    if (!destinatarios.length) {
      throw new Error("No se encontró ninguna dirección de correo electrónico válida para " + codigo + ". Ingrese un correo de destino.");
    }

    // Si se especificó un nuevo correo, actualizar en la hoja si los campos estaban vacíos o erróneos
    if (nuevoCorreoOpcional && destinatarios.length) {
      const emailCorregido = destinatarios[0];
      if (!val(row, map, C.CORREO_GENERAL) || val(row, map, C.CORREO_GENERAL).indexOf("@") < 0) {
        setCell(sheet, rowNum, map, C.CORREO_GENERAL, emailCorregido);
      }
    }

    // Mapear respuestas para construir el correo personalizado
    const responses = {};
    Object.keys(map).forEach(function(col) {
      responses[col] = [row[map[col]]];
    });

    const correo = construirCorreoConfirmacion(codigo, responses);

    // Obtener blob del PDF si existe la URL
    let pdfBlob = null;
    const pdfUrl = String(val(row, map, C.URL_PDF) || "");
    if (pdfUrl) {
      const fileId = extractFileIdFromUrl(pdfUrl);
      if (fileId) {
        try {
          pdfBlob = DriveApp.getFileById(fileId).getBlob();
        } catch (errPdf) {
          registrarError(codigo, "reintentarCorreo_obtenerPdfBlob", errPdf);
        }
      }
    }

    const attachments = pdfBlob ? [pdfBlob] : [];
    const envio = enviarCorreosPrivados(destinatarios, correo.asunto, correo.texto, attachments, correo.html);

    const nuevoEstado = envio.ok ? "✅ " + envio.mensaje : "❌ " + envio.mensaje;
    setCell(sheet, rowNum, map, C.ESTADO_CORREO, nuevoEstado);

    registrarHistorial(
      codigo, "REENVIO_CORREO",
      "Reintento manual de confirmación a: " + destinatarios.join(", ") + ". Resultado: " + nuevoEstado,
      val(row, map, C.ESTADO_CORREO), nuevoEstado
    );

    return {
      ok: envio.ok,
      mensaje: envio.ok ? "Correo enviado con éxito a: " + destinatarios.join(", ") : envio.mensaje,
      estadoCorreo: nuevoEstado,
      destinatarios: destinatarios
    };
  } catch (error) {
    registrarError(codigo || "", "reintentarEnvioCorreoConfirmacion", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Crea las hojas nuevas de la arquitectura v3 (idempotente). */
function inicializarHojasNuevas() {
  try {
    validarPermiso("CONFIGURAR_SISTEMA");
    getOrCreateSheet(HOJA_CATALOGOS, ["Catalogo", "Valor", "Activo"]);
    getOrCreateSheet(HOJA_DISPONIBILIDAD, COLUMNAS_DISPONIBILIDAD);
    getOrCreateSheet(HOJA_AGENDA, COLUMNAS_AGENDA);
    asegurarColumnasCursos();
    asegurarColumnasUsuarios();
    asegurarColumnasPostulaciones();
    return { ok: true, mensaje: "Hojas v3 verificadas/creadas correctamente." };
  } catch (error) {
    return { ok: false, mensaje: error.message };
  }
}

// =================================================================================================
// 28. HERMANOS: ACTIVOS 2026 + POSTULACIONES SIMULTÁNEAS (PARTE B-EXT)
// =================================================================================================

/** Hoja de estudiantes activos que confirmaron plaza para la gestión vigente. */
function obtenerEstudiantesActivos() {
  const cacheado = cacheGet("activos_v3");
  if (cacheado) return cacheado;
  const anioAdm = (typeof getAdmisionesAnioProceso_ === "function") ? parseInt(getAdmisionesAnioProceso_(), 10) : 2027;
  const anioPrevio = String((isNaN(anioAdm) ? 2027 : anioAdm) - 1);
  const colCursoPrevio = "Curso " + anioPrevio;
  const nombre = String(getConfigValue("HOJA_ACTIVOS", "Estudiantes_Activos_" + anioPrevio)).trim();
  const hoja = getOrCreateSheet(nombre, [
    "Nombre", colCursoPrevio, "Paralelo", "Correo Padre", "Correo Madre", "Celular", "Confirmado"
  ]);
  const data = hoja.getDataRange().getValues();
  if (data.length < 2) { cacheSet("activos_v3", [], 300); return []; }
  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  const lista = data
    .filter(function(r) {
      const conf = val(r, map, "Confirmado");
      return conf === true || String(conf).toUpperCase() === "TRUE" || String(conf).toUpperCase() === "SI";
    })
    .map(function(r) {
      return {
        nombre: val(r, map, "Nombre") || "",
        curso: val(r, map, colCursoPrevio) || val(r, map, "Curso 2026") || "",
        paralelo: val(r, map, "Paralelo") || "",
        grupo: calcularGrupoFamiliar(val(r, map, "Correo Padre"), val(r, map, "Correo Madre"), val(r, map, "Celular"), "")
      };
    })
    .filter(function(a) { return a.grupo; });
  cacheSet("activos_v3", lista, 300);
  return lista;
}

/**
 * Enriquece un listado de registros con:
 *  - hermanosActivos: hermanos que SON estudiantes activos (confirmaron plaza).
 *  - hermanosPostulando: hermanos postulando simultáneamente (mismo grupo familiar).
 *  - hermanosDetalle: lista estructurada con datos clave para navegación interactiva directa.
 *  - esTercerHermanoReal: cálculo dinámico según umbral configurado por Superadmin.
 *  - aplicaBecaTercerHermano: indicador de beneficio de beca configurable.
 */
function enriquecerHermanos(lista) {
  if (!lista || !lista.length) return lista;
  const activos = obtenerEstudiantesActivos();
  const porGrupo = {};
  lista.forEach(function(r) {
    const g = r.grupoFamiliar || "";
    if (!g) return;
    (porGrupo[g] = porGrupo[g] || []).push(r);
  });

  const umbralBeca = Math.max(3, Number(getConfigValue("UMBRAL_MINIMO_HERMANOS_BECA", "3")) || 3);
  const incluyePostulantes = getConfigValue("BECA_INCLUYE_POSTULANTES", "SI") !== "NO" && getConfigValue("BECA_INCLUYE_POSTULANTES", true) !== false;
  const descBeca3Pct = Number(getConfigValue("DESCUENTO_BECA_TERCER_HERMANO_PCT", "50")) || 50;
  const descBeca4Pct = Number(getConfigValue("DESCUENTO_BECA_CUARTO_HERMANO_PCT", "100")) || 100;

  // Procesar postulantes agrupados por familia
  Object.keys(porGrupo).forEach(function(g) {
    const grupoPostulantes = porGrupo[g];
    let cantActivos = activos.filter(function(a) { return a.grupo === g; }).length;

    // Si la hoja de activos no contiene este grupo, revisar si declararon hermanos activos en el formulario
    if (cantActivos === 0) {
      grupoPostulantes.forEach(function(p) {
        if (p.prioridades && p.prioridades.esHermanoActivoFormulario && p.prioridades.tieneHermanos && p.prioridades.cantidadHermanos > 0) {
          const cantDecl = p.prioridades.cantidadHermanos || 0;
          cantActivos = Math.max(cantActivos, cantDecl);
        }
      });
    }

    // Ordenar postulantes del grupo de MAYOR a MENOR edad (los mayores primero, el menor al final)
    grupoPostulantes.sort(compararEdadPostulantes);

    const totalHermanosInstitucion = cantActivos + (incluyePostulantes ? grupoPostulantes.length : 0);

    grupoPostulantes.forEach(function(r, idx) {
      const hermanosMismoGrupo = grupoPostulantes.filter(function(h) { return h.codigo !== r.codigo; });

      r.hermanosActivos = cantActivos;
      r.hermanosPostulando = hermanosMismoGrupo.length;
      r.hermanosDetalle = hermanosMismoGrupo.map(function(h) {
        return {
          codigo: h.codigo,
          nombre: (h.apellidoPat ? h.apellidoPat + " " : "") + (h.apellidoMat ? h.apellidoMat + " " : "") + (h.nombre || ""),
          curso: h.cursoPostulado || h.cursoAsignado || "",
          nivel: h.nivel || obtenerNivelDeCurso(h.cursoPostulado || h.cursoAsignado || ""),
          estado: h.estadoProceso || "",
          decision: h.decisionFinal || ""
        };
      });

      // Posición del postulante en la familia:
      // Hermano mayor del grupo postula con posición anterior, hermano menor recibe la posición más alta.
      // Así se prioriza al hermano menor como beneficiario de la beca (3er hermano = 50%, 4to hermano = 100%).
      const posicionHermano = cantActivos + idx + 1;
      const esCuartoOMas = posicionHermano >= 4;
      const esTercero = posicionHermano === 3;
      const descuentoBecaPct = esCuartoOMas ? descBeca4Pct : (esTercero ? descBeca3Pct : 0);
      const tipoBeca = esCuartoOMas ? "BECA_COMPLETA" : (esTercero ? "MEDIA_BECA" : "NINGUNA");

      r.totalHermanosInstitucion = totalHermanosInstitucion;
      r.posicionHermano = posicionHermano;
      r.esTercerHermanoReal = esTercero;
      r.esCuartoHermanoReal = esCuartoOMas;
      r.aplicaBecaTercerHermano = esTercero;
      r.aplicaBecaCuartoHermano = esCuartoOMas;
      r.descuentoBecaPct = descuentoBecaPct;
      r.tipoBecaHermano = tipoBeca;
      r.esTercerHermano = esTercero;
      if (r.prioridades) {
        r.prioridades.esTercerHermano = esTercero;
        r.prioridades.esCuartoHermano = esCuartoOMas;
        r.prioridades.aplicaBecaTercerHermano = esTercero;
        r.prioridades.aplicaBecaCuartoHermano = esCuartoOMas;
        r.prioridades.descuentoBecaPct = descuentoBecaPct;
        r.prioridades.tipoBecaHermano = tipoBeca;
        r.prioridades.cantidadHermanos = totalHermanosInstitucion - 1;
        r.prioridades.posicionHermano = posicionHermano;
      }
      r.alertaHermanos = (r.hermanosActivos > 0 || r.hermanosPostulando > 0 || r.hermanoActivoColegio);
    });
  });

  // Postulantes aislados sin grupo familiar
  lista.forEach(function(r) {
    if (!r.grupoFamiliar) {
      let cantHnosFormulario = (r.prioridades && r.prioridades.tieneHermanos && r.prioridades.cantidadHermanos > 0) ? r.prioridades.cantidadHermanos : 0;
      let activosSinG = (r.prioridades && r.prioridades.esHermanoActivoFormulario && r.prioridades.tieneHermanos) ? cantHnosFormulario : 0;
      let posSinG = (r.prioridades && r.prioridades.posicionHermano) ? r.prioridades.posicionHermano : (activosSinG + 1);
      let totSinG = (activosSinG > 0 || (r.prioridades && r.prioridades.tieneHermanos)) ? Math.max(posSinG, activosSinG + 1) : 1;
      let es4SinG = posSinG >= 4;
      let es3SinG = posSinG === 3;
      let descSinG = es4SinG ? descBeca4Pct : (es3SinG ? descBeca3Pct : 0);

      r.hermanosActivos = activosSinG;
      r.hermanosPostulando = 0;
      r.hermanosDetalle = [];
      r.totalHermanosInstitucion = totSinG;
      r.posicionHermano = posSinG;
      r.esTercerHermanoReal = es3SinG;
      r.esCuartoHermanoReal = es4SinG;
      r.aplicaBecaTercerHermano = es3SinG;
      r.aplicaBecaCuartoHermano = es4SinG;
      r.descuentoBecaPct = descSinG;
      r.tipoBecaHermano = es4SinG ? "BECA_COMPLETA" : (es3SinG ? "MEDIA_BECA" : "NINGUNA");
      r.esTercerHermano = es3SinG;
      if (r.prioridades) {
        r.prioridades.esTercerHermano = es3SinG;
        r.prioridades.esCuartoHermano = es4SinG;
        r.prioridades.aplicaBecaTercerHermano = es3SinG;
        r.prioridades.aplicaBecaCuartoHermano = es4SinG;
        r.prioridades.descuentoBecaPct = descSinG;
        r.prioridades.tipoBecaHermano = r.tipoBecaHermano;
        r.prioridades.cantidadHermanos = totSinG > 1 ? (totSinG - 1) : 0;
        r.prioridades.posicionHermano = posSinG;
      }
      r.alertaHermanos = (activosSinG > 0 || r.hermanoActivoColegio);
    }
  });

  return lista;
}

/** Versión para un detalle único (ficha / modal). */
function enriquecerDetalleHermanos(detalle) {
  const g = detalle.grupoFamiliar || detalle[C.GRUPO_FAMILIAR] || "";
  const umbralBeca = Math.max(3, Number(getConfigValue("UMBRAL_MINIMO_HERMANOS_BECA", "3")) || 3);
  const incluyePostulantes = getConfigValue("BECA_INCLUYE_POSTULANTES", "SI") !== "NO" && getConfigValue("BECA_INCLUYE_POSTULANTES", true) !== false;
  const descBeca3Pct = Number(getConfigValue("DESCUENTO_BECA_TERCER_HERMANO_PCT", "50")) || 50;
  const descBeca4Pct = Number(getConfigValue("DESCUENTO_BECA_CUARTO_HERMANO_PCT", "100")) || 100;

  if (!g) {
    let cantHnosFormularioSinG = (detalle.prioridades && detalle.prioridades.tieneHermanos && detalle.prioridades.cantidadHermanos > 0) ? detalle.prioridades.cantidadHermanos : 0;
    let activosSinG = (detalle.prioridades && detalle.prioridades.esHermanoActivoFormulario && detalle.prioridades.tieneHermanos) ? cantHnosFormularioSinG : 0;
    let posSinG = (detalle.prioridades && detalle.prioridades.posicionHermano) ? detalle.prioridades.posicionHermano : (activosSinG + 1);
    let totSinG = (activosSinG > 0 || (detalle.prioridades && detalle.prioridades.tieneHermanos)) ? Math.max(posSinG, activosSinG + 1) : 1;
    let es4SinG = posSinG >= 4;
    let es3SinG = posSinG === 3;
    let descSinG = es4SinG ? descBeca4Pct : (es3SinG ? descBeca3Pct : 0);
    detalle.hermanosActivos = activosSinG;
    detalle.hermanosPostulando = 0;
    detalle.hermanosDetalle = [];
    detalle.totalHermanosInstitucion = totSinG;
    detalle.posicionHermano = posSinG;
    detalle.esTercerHermanoReal = es3SinG;
    detalle.esCuartoHermanoReal = es4SinG;
    detalle.aplicaBecaTercerHermano = es3SinG;
    detalle.aplicaBecaCuartoHermano = es4SinG;
    detalle.descuentoBecaPct = descSinG;
    detalle.tipoBecaHermano = es4SinG ? "BECA_COMPLETA" : (es3SinG ? "MEDIA_BECA" : "NINGUNA");
    detalle.esTercerHermano = es3SinG;
    if (detalle.prioridades) {
      detalle.prioridades.esTercerHermano = es3SinG;
      detalle.prioridades.esCuartoHermano = es4SinG;
      detalle.prioridades.aplicaBecaTercerHermano = es3SinG;
      detalle.prioridades.aplicaBecaCuartoHermano = es4SinG;
      detalle.prioridades.descuentoBecaPct = descSinG;
      detalle.prioridades.tipoBecaHermano = detalle.tipoBecaHermano;
      detalle.prioridades.cantidadHermanos = totSinG > 1 ? (totSinG - 1) : 0;
      detalle.prioridades.posicionHermano = posSinG;
    }
    detalle.alertaHermanos = (activosSinG > 0 || detalle.hermanoActivoColegio);
    return detalle;
  }

  const activos = obtenerEstudiantesActivos();
  let cantActivos = activos.filter(function(a) { return a.grupo === g; }).length;

  const sheet = getSheetPostulaciones();
  const data = sheet.getDataRange().getValues();
  const headers = data.shift();
  const map = mapearHeadersArray(headers);
  const todosPostulantesGrupo = [];
  const miCodigo = String(detalle[C.CODIGO] || detalle.codigo || "").toUpperCase();

  data.forEach(function(row) {
    const gg = String(val(row, map, C.GRUPO_FAMILIAR) || "").trim();
    const cod = String(val(row, map, C.CODIGO) || "").toUpperCase();
    if (gg === g && cod) {
      const nom = (val(row, map, C.APELLIDO_PATERNO) ? val(row, map, C.APELLIDO_PATERNO) + " " : "") +
                  (val(row, map, C.APELLIDO_MATERNO) ? val(row, map, C.APELLIDO_MATERNO) + " " : "") +
                  (val(row, map, C.NOMBRES) || "");
      const curso = obtenerCursoPostuladoDesdeRow(row, map) || val(row, map, C.CURSO_ASIGNADO) || "";
      const fn = val(row, map, C.FECHA_NACIMIENTO) || val(row, map, "Fecha de cuándo nació") || "";
      todosPostulantesGrupo.push({
        codigo: cod,
        nombre: nom.trim(),
        curso: curso,
        cursoPostulado: curso,
        cursoAsignado: val(row, map, C.CURSO_ASIGNADO) || "",
        nivel: obtenerNivelDeCurso(curso),
        fechaNacimiento: fn,
        estado: val(row, map, C.ESTADO) || "",
        decision: val(row, map, C.DECISION_FINAL) || ""
      });

      if (cantActivos === 0) {
        const rawHnos = String(val(row, map, C.HERMANOS_COLEGIO) || "").trim();
        const pParsed = analizarHermanosTexto(rawHnos);
        const explicitC = val(row, map, C.CANTIDAD_HERMANOS);
        const cantC = (explicitC !== "" && explicitC !== undefined && !isNaN(explicitC)) ? parseInt(explicitC, 10) : pParsed.cantidadHermanos;
        if (pParsed.tieneHermanos && cantC > 0) {
          cantActivos = Math.max(cantActivos, cantC);
        }
      }
    }
  });

  if (cantActivos === 0 && detalle.prioridades && detalle.prioridades.esHermanoActivoFormulario && detalle.prioridades.tieneHermanos) {
    let cantHnosForm = detalle.prioridades.cantidadHermanos || 0;
    cantActivos = cantHnosForm > 0 ? cantHnosForm : 0;
  }

  // Ordenar de MAYOR a MENOR edad
  todosPostulantesGrupo.sort(compararEdadPostulantes);

  let miIndice = todosPostulantesGrupo.findIndex(function(p) { return p.codigo === miCodigo; });
  if (miIndice < 0) {
    todosPostulantesGrupo.push({
      codigo: miCodigo,
      cursoPostulado: detalle.cursoPostulado || detalle[C.CURSO_ASIGNADO] || "",
      fechaNacimiento: detalle.fechaNacimiento || detalle["Fecha de cuándo nació"] || ""
    });
    todosPostulantesGrupo.sort(compararEdadPostulantes);
    miIndice = todosPostulantesGrupo.findIndex(function(p) { return p.codigo === miCodigo; });
    if (miIndice < 0) miIndice = 0;
  }

  const posicionHermanoCalculada = cantActivos + miIndice + 1;
  const totalHermanosInstitucionCalculado = cantActivos + (incluyePostulantes ? todosPostulantesGrupo.length : 0);
  
  // Filtrar otros postulantes: si tienen el mismo nombre del estudiante, es una postulación duplicada, no otro hermano
  const miNombreNorm = String(detalle.nombreEstudianteCompleto || detalle[C.NOMBRES] || "").trim().toLowerCase();
  const hermanosDetalle = todosPostulantesGrupo.filter(function(h) {
    if (h.codigo === miCodigo) return false;
    const nomH = String(h.nombre || "").trim().toLowerCase();
    return !(nomH && miNombreNorm && (nomH === miNombreNorm || nomH.indexOf(miNombreNorm) >= 0 || miNombreNorm.indexOf(nomH) >= 0));
  });

  // Si en la hoja de cálculo se corrigió manualmente la posición o cantidad de hermanos, RESPETAR EL VALOR GUARDADO
  const rawHnosCol = String(detalle[C.HERMANOS_COLEGIO] || (detalle.prioridades ? detalle.prioridades.textoHermanosOriginal : "") || "").trim();
  const esDeclaradoNo = /^no\b/i.test(rawHnosCol) || rawHnosCol === "0" || rawHnosCol === "";

  const rawPosManual = detalle[C.POSICION_HERMANO];
  const tienePosManual = rawPosManual !== undefined && rawPosManual !== "" && !isNaN(Number(rawPosManual)) && Number(rawPosManual) > 0;
  const posicionHermano = tienePosManual ? Number(rawPosManual) : (esDeclaradoNo ? 1 : posicionHermanoCalculada);

  const rawCantManual = detalle[C.CANTIDAD_HERMANOS];
  const tieneCantManual = rawCantManual !== undefined && rawCantManual !== "" && !isNaN(Number(rawCantManual));
  const cantidadHermanosEfectiva = tieneCantManual ? Number(rawCantManual) : (esDeclaradoNo ? 0 : (cantActivos + hermanosDetalle.length));

  detalle.hermanosActivos = (esDeclaradoNo && cantidadHermanosEfectiva === 0) ? 0 : cantActivos;
  detalle.hermanosDetalle = (esDeclaradoNo && cantidadHermanosEfectiva === 0) ? [] : hermanosDetalle;
  detalle.hermanosPostulando = (esDeclaradoNo && cantidadHermanosEfectiva === 0) ? 0 : hermanosDetalle.length;
  detalle.posicionHermano = posicionHermano;
  detalle.totalHermanosInstitucion = (esDeclaradoNo && cantidadHermanosEfectiva === 0) ? 1 : (cantidadHermanosEfectiva > 0 ? (cantidadHermanosEfectiva + 1) : totalHermanosInstitucionCalculado);

  const esCuartoOMas = posicionHermano >= 4;
  const esTercero = posicionHermano === 3;
  const descuentoBecaPct = esCuartoOMas ? descBeca4Pct : (esTercero ? descBeca3Pct : 0);
  const tipoBeca = esCuartoOMas ? "BECA_COMPLETA" : (esTercero ? "MEDIA_BECA" : "NINGUNA");

  detalle.esTercerHermanoReal = esTercero;
  detalle.esCuartoHermanoReal = esCuartoOMas;
  detalle.aplicaBecaTercerHermano = esTercero;
  detalle.aplicaBecaCuartoHermano = esCuartoOMas;
  detalle.descuentoBecaPct = descuentoBecaPct;
  detalle.tipoBecaHermano = tipoBeca;
  detalle.esTercerHermano = esTercero;
  if (detalle.prioridades) {
    detalle.prioridades.esTercerHermano = esTercero;
    detalle.prioridades.esCuartoHermano = esCuartoOMas;
    detalle.prioridades.aplicaBecaTercerHermano = esTercero;
    detalle.prioridades.aplicaBecaCuartoHermano = esCuartoOMas;
    detalle.prioridades.descuentoBecaPct = descuentoBecaPct;
    detalle.prioridades.tipoBecaHermano = tipoBeca;
    detalle.prioridades.cantidadHermanos = cantidadHermanosEfectiva;
    detalle.prioridades.posicionHermano = posicionHermano;
  }
  detalle.alertaHermanos = (detalle.hermanosActivos > 0 || detalle.hermanosPostulando > 0 || (detalle.hermanoActivoColegio && !esDeclaradoNo));
  return detalle;
}

// =================================================================================================
// 27. INTEGRACIÓN GOOGLE GEMINI AI (ASISTENCIA AL COMITÉ Y DIRECCIÓN)
// =================================================================================================

/**
 * Normaliza y valida el identificador de modelo de Google Gemini.
 * Corrige referencias obsoletas o ficticias mapeándolas al modelo oficial estándar.
 * 
 * @param {string} modelo
 * @return {string}
 */
function normalizarModeloGemini(modelo) {
  let mod = String(modelo || (typeof IA_CONFIG !== "undefined" && IA_CONFIG.MODELO_DEFAULT ? IA_CONFIG.MODELO_DEFAULT : "gemini-3.5-flash-lite")).trim();
  mod = mod.replace(/^models\//, "");
  // Mapear automáticamente modelos anteriores (2.0, 2.5, 1.5, legacy) a la generación actual Gemini 3
  if (mod.startsWith("gemini-2.") || mod.startsWith("gemini-1.") || mod === "gemini-pro" || mod === "gemini-flash") {
    return "gemini-3.5-flash-lite";
  }
  const validos = [
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite"
  ];
  if (validos.indexOf(mod) >= 0) {
    return mod;
  }
  // Modelo estándar oficial de visión multimodal
  return "gemini-3.5-flash-lite";
}

function obtenerCadenaModelosGemini(modeloInicial) {
  const principal = normalizarModeloGemini(modeloInicial);
  const candidatos = [
    principal,
    "gemini-3.5-flash-lite",
    "gemini-3.8-flash",
    "gemini-3.5-flash",
    "gemini-3.1-flash-lite"
  ];
  const lista = [];
  candidatos.forEach(function(m) {
    if (m && lista.indexOf(m) === -1) {
      lista.push(m);
    }
  });
  return lista;
}

/**
 * Extrae y parsea limpiamente un objeto JSON devuelto por Gemini,
 * manejando bloques markdown (```json ... ```) y texto circundante.
 */
function extraerJsonLimpioGemini_(texto) {
  if (!texto) throw new Error("Respuesta de Gemini vacía.");
  let t = String(texto).trim();

  // 1. Si viene envuelto en markdown
  const mdMatch = t.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  if (mdMatch && mdMatch[1]) {
    t = mdMatch[1].trim();
  }

  // 2. Extraer el objeto JSON delimitado por llaves
  const firstBrace = t.indexOf('{');
  const lastBrace = t.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    t = t.substring(firstBrace, lastBrace + 1);
  }

  return JSON.parse(t);
}

function normalizarPartesGemini(partsRaw) {
  if (!Array.isArray(partsRaw)) return [];
  return partsRaw.map(function(p) {
    if (!p) return { text: "" };
    if (p.inlineData || p.inline_data) {
      const rawInline = p.inlineData || p.inline_data;
      const mime = rawInline.mimeType || rawInline.mime_type || "application/pdf";
      const normMime = (mime === "image/jpg") ? "image/jpeg" : mime;
      let rawData = String(rawInline.data || "");
      rawData = rawData.replace(/^data:[^;]+;base64,/, "").replace(/\s/g, "");
      return {
        inlineData: {
          mimeType: normMime,
          data: rawData
        }
      };
    }
    if (p.text !== undefined) {
      return { text: String(p.text) };
    }
    return p;
  });
}

function ejecutarLlamadaGemini(promptOContents, modeloOpcional, apiKeyOpcional, opcionesAvanzadas) {
  const apiKey = String(apiKeyOpcional || obtenerApiKeyGemini() || "").trim();
  if (!apiKey) {
    throw new Error("No se ha configurado la API Key de Google Gemini en el Sistema. Un Superadministrador debe configurarla en la pestaña 'Configuración'.");
  }

  const opts = (typeof opcionesAvanzadas === "object" && opcionesAvanzadas !== null) ? opcionesAvanzadas : {};

  let contentsPayload;
  if (Array.isArray(promptOContents)) {
    contentsPayload = promptOContents.map(function(item) {
      if (item && item.parts && Array.isArray(item.parts)) {
        const role = (item.role === "model" || item.rol === "model" || item.rol === "asistente") ? "model" : "user";
        return {
          role: role,
          parts: normalizarPartesGemini(item.parts)
        };
      }
      const role = (item && (item.role === "model" || item.rol === "model" || item.rol === "asistente")) ? "model" : "user";
      const text = (item && (item.text || item.texto || item.content)) || "";
      return { role: role, parts: [{ text: String(text) }] };
    });
  } else {
    contentsPayload = [
      {
        role: "user",
        parts: [
          { text: String(promptOContents) }
        ]
      }
    ];
  }

  const generationConfig = {
    temperature: opts.temperature !== undefined ? opts.temperature : (IA_CONFIG.TEMPERATURE || 0.2)
  };
  if (opts.maxOutputTokens || opts.max_output_tokens) {
    generationConfig.maxOutputTokens = opts.maxOutputTokens || opts.max_output_tokens;
  }
  const targetRespMime = opts.responseMimeType || opts.response_mime_type;
  if (targetRespMime) {
    generationConfig.responseMimeType = targetRespMime;
  }

  const payload = {
    contents: contentsPayload,
    generationConfig: generationConfig
  };

  const targetSys = opts.systemInstruction || opts.system_instruction;
  if (targetSys) {
    payload.systemInstruction = {
      parts: [
        { text: String(targetSys) }
      ]
    };
  }

  const baseModel = modeloOpcional || getConfigValue("GEMINI_MODELO", IA_CONFIG.MODELO_DEFAULT);
  const modelosATratar = obtenerCadenaModelosGemini(baseModel);

  let ultimoError = null;
  let rawTextExitoso = null;
  let modeloExitoso = null;

  for (let mIdx = 0; mIdx < modelosATratar.length; mIdx++) {
    const mod = modelosATratar[mIdx];
    const url = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(mod) + ":generateContent?key=" + encodeURIComponent(apiKey);
    const options = {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    };

    const maxIntentos = 2;
    for (let intento = 1; intento <= maxIntentos; intento++) {
      try {
        const response = UrlFetchApp.fetch(url, options);
        const code = response.getResponseCode();
        const rawText = response.getContentText();

        if (code === 200) {
          rawTextExitoso = rawText;
          modeloExitoso = mod;
          break;
        }

        if (code === 404) {
          ultimoError = new Error("Modelo " + mod + " no encontrado (HTTP 404)");
          break;
        }

        if (code === 400 || code === 401 || code === 403) {
          let msg = "Error de API Gemini (HTTP " + code + ")";
          try {
            const errJ = JSON.parse(rawText);
            if (errJ && errJ.error && errJ.error.message) msg += ": " + errJ.error.message;
          } catch(e) { msg += ": " + rawText; }
          // Si la API Key es inválida (401), abortar de inmediato
          if (code === 401) {
            throw new Error(msg);
          }
          // Para 400 o 403 (modelo no habilitado o restringido para esta cuenta), registrar y probar siguiente modelo
          ultimoError = new Error("Modelo " + mod + " (" + msg + ")");
          break;
        }

        if (code === 503 || code === 429 || code === 500) {
          let msgDemand = (code === 503) ? "Alta demanda temporal" : ("HTTP " + code);
          ultimoError = new Error("Modelo " + mod + " saturado (" + msgDemand + ")");
          // En caso de alta demanda o saturación en servidores de Google, pasar inmediatamente al siguiente modelo de la cadena
          break;
        }

        let errMsg = "HTTP " + code;
        try {
          const errJ = JSON.parse(rawText);
          if (errJ && errJ.error && errJ.error.message) errMsg += " - " + errJ.error.message;
        } catch(e) {}
        ultimoError = new Error("Gemini (" + mod + ") no disponible (" + errMsg + ")");

        if (intento < maxIntentos) {
          const esperaMs = (intento * 800);
          Utilities.sleep(esperaMs);
        }
      } catch (errFetch) {
        if (errFetch.message && (errFetch.message.indexOf("HTTP 401") >= 0)) {
          throw errFetch;
        }
        ultimoError = errFetch;
        if (intento < maxIntentos) {
          Utilities.sleep(1000);
        }
      }
    }

    if (rawTextExitoso) {
      break;
    }
  }

  if (!rawTextExitoso) {
    throw new Error(ultimoError ? ultimoError.message : "No fue posible conectar con ningún modelo de Gemini.");
  }

  const data = JSON.parse(rawTextExitoso);
  if (!data.candidates || !data.candidates.length || !data.candidates[0].content || !data.candidates[0].content.parts || !data.candidates[0].content.parts.length) {
    throw new Error("Gemini (" + modeloExitoso + ") no generó ninguna respuesta válida.");
  }

  return data.candidates[0].content.parts[0].text;
}

function probarConexionGeminiApi(apiKey, modelo) {
  const inicio = new Date().getTime();
  try {
    let key = String(apiKey || "").trim();
    // Si viene vacía, con bullets de autofill (••••) o no parece token de Google (AIza...), usar la almacenada en ScriptProperties
    if (!key || /^[•\s\*\.]+$/.test(key) || !key.startsWith("AIza")) {
      key = obtenerApiKeyGemini();
    }
    if (!key) throw new Error("API Key vacía. Ingrese una clave de Google AI Studio (inicia con 'AIza...') antes de probar.");

    let modSolicitado = normalizarModeloGemini(modelo || getConfigValue("GEMINI_MODELO", IA_CONFIG.MODELO_DEFAULT));

    // 1. Probar llamada de prueba directa con el modelo solicitado
    let urlTest = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modSolicitado) + ":generateContent?key=" + encodeURIComponent(key);
    let options = {
      method: "post",
      contentType: "application/json",
      payload: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Responde exactamente con la palabra CONEXION_OK." }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 20 }
      }),
      muteHttpExceptions: true
    };

    let resp = UrlFetchApp.fetch(urlTest, options);
    let code = resp.getResponseCode();
    let text = resp.getContentText();

    if (code === 200) {
      let respTexto = "OK";
      try {
        let j = JSON.parse(text);
        if (j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) {
          respTexto = j.candidates[0].content.parts[0].text.trim();
        }
      } catch(e) {}
      const fin = new Date().getTime();
      return {
        ok: true,
        modeloUsado: modSolicitado,
        mensaje: "Conexión exitosa con Google Gemini (" + modSolicitado + "). Respuesta: " + respTexto,
        tiempoMs: (fin - inicio)
      };
    }

    let detalleError = "HTTP " + code;
    try {
      let j = JSON.parse(text);
      if (j && j.error && j.error.message) detalleError = j.error.message;
    } catch(e) {}

    // Si la API key es inválida (400 con API_KEY_INVALID o 401)
    if (detalleError.indexOf("API key not valid") >= 0 || code === 401) {
      return {
        ok: false,
        mensaje: "API Key de Google Gemini inválida o no reconocida por Google. Verifique la clave en Google AI Studio.",
        tiempoMs: (new Date().getTime() - inicio)
      };
    }

    // Si el modelo específico falló (404 modelo no habilitado/restringido o 403), probar modelos de respaldo globales
    let modelosRespaldo = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"].filter(function(m) { return m !== modSolicitado; });
    for (let i = 0; i < modelosRespaldo.length; i++) {
      let modAlt = modelosRespaldo[i];
      let urlAlt = "https://generativelanguage.googleapis.com/v1beta/models/" + encodeURIComponent(modAlt) + ":generateContent?key=" + encodeURIComponent(key);
      let rAlt = UrlFetchApp.fetch(urlAlt, options);
      if (rAlt.getResponseCode() === 200) {
        const fin = new Date().getTime();
        return {
          ok: true,
          modeloUsado: modAlt,
          mensaje: "Conexión exitosa con modelo estable '" + modAlt + "'. (Nota: El modelo '" + modSolicitado + "' no está disponible en su proyecto: " + detalleError + "). Le recomendamos seleccionar '" + modAlt + "' en el menú y guardar.",
          tiempoMs: (fin - inicio)
        };
      }
    }

    return {
      ok: false,
      mensaje: "Fallo en la prueba de conexión: Modelo '" + modSolicitado + "' no disponible (" + detalleError + ").",
      tiempoMs: (new Date().getTime() - inicio)
    };
  } catch(error) {
    return {
      ok: false,
      mensaje: "Fallo en la prueba de conexión: " + error.message,
      tiempoMs: (new Date().getTime() - inicio)
    };
  }
}

/**
 * Genera una versión del objeto postulante apta para ser enviada a la IA,
 * eliminando información de identificación personal (PII) bajo el principio Zero PII.
 * 
 * @param {Object} postulante Fila mapeada como objeto.
 * @return {Object} Postulante con campos PII suprimidos.
 */
function anonimizarParaIA(postulante) {
  const anonimo = Object.assign({}, postulante);
  
  // Reemplazar PII directa por identificadores abstractos
  anonimo[C.NOMBRES] = "[RESERVADO]";
  anonimo[C.APELLIDOS] = "[RESERVADO]";
  anonimo[C.CI] = "[RESERVADO]";
  anonimo[C.RUDE] = "[RESERVADO]";
  anonimo[C.EMAIL_PRINCIPAL] = "[RESERVADO]";
  anonimo[C.EMAIL_SECUNDARIO] = "[RESERVADO]";
  anonimo[C.TELEFONO_PADRE] = "[RESERVADO]";
  anonimo[C.TELEFONO_MADRE] = "[RESERVADO]";
  anonimo[C.DIRECCION] = "[RESERVADO]";
  anonimo[C.OBSERVACION_CONFIDENCIAL] = "[RESERVADO]";
  
  // Asignar identificador único no correlacionable externamente
  anonimo.identificadorAnonimo = "POSTULANTE-REF-" + Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, postulante[C.CODIGO_POSTULACION] || postulante.codigo || "ANON").slice(0, 8).map(function(b) { return (b < 0 ? b + 256 : b).toString(16).padStart(2, '0'); }).join('');
  anonimo.cursoPostulado = postulante.cursoPostulado || "";
  anonimo.nivel = postulante.nivel || "";

  return anonimo;
}

/**
 * Helper para obtener todos los campos de un postulante en un objeto clave-valor.
 */
function obtenerPostulantePorCodigo(codigo) {
  const ctx = getFilaPorCodigo(codigo);
  const det = {};
  Object.keys(ctx.mapa).forEach(function(col) {
    det[col] = ctx.get(col);
  });
  det.codigo = ctx.codigo;
  det.cursoPostulado = obtenerCursoPostuladoDesdeRow(ctx.data, ctx.mapa) || ctx.get(C.CURSO_ASIGNADO) || "";
  det.nivel = obtenerNivelPostulante(ctx.data, ctx.mapa, det.cursoPostulado);
  return det;
}

/**
 * Genera una síntesis ejecutiva psicopedagógica y analítica para el Comité y Dirección
 * asistida por Google Gemini, preservando la confidencialidad (Zero PII).
 * 
 * @param {string} codigo Código del postulante.
 * @return {Object} { ok: boolean, sintesis: string, modelo: string }
 */
function generarSintesisEjecutivaPostulante(codigo) {
  try {
    // 1. Validar permisos: Comité, Dirección o Superadmin
    const usuario = validarPermiso("VER_POSTULACIONES");
    if (!tienePermiso("REGISTRAR_RECOMENDACION", usuario.roles) && !tienePermiso("APROBAR_DIRECCION", usuario.roles)) {
      throw new Error("No tiene permisos para solicitar la síntesis ejecutiva por IA.");
    }

    // 2. Verificar que la IA esté habilitada en Config
    const iaHabilitada = String(getConfigValue("IA_HABILITADA", "NO")).toUpperCase() === "SI";
    if (!iaHabilitada) {
      throw new Error("El módulo de Asistencia IA Gemini está deshabilitado. Un Superadministrador debe activarlo en Configuración.");
    }

    // 3. Obtener postulante y aplicar Zero PII guardrail
    const postulante = obtenerPostulantePorCodigo(codigo);
    const anon = anonimizarParaIA(postulante);

    // 4. Preparar contexto educativo para el prompt institucional
    const cursoPostula = (anon.cursoPostulado || anon[C.CURSO_ASIGNADO] || "No especificado") + (anon.nivel ? (" (Nivel " + anon.nivel + ")") : "");
    const estadoActual = anon[C.ESTADO] || "En proceso";
    const colegioProcedencia = anon[C.COLEGIO_PROCEDENCIA] || "No indicado";
    const docNee = anon[C.DOC_NEE] || "NO";
    const entrevistaRes = anon[C.ENTREVISTA_RESULTADO] || "Pendiente";
    const entrevistaObs = anon[C.ENTREVISTA_OBS] || "Sin observaciones registradas";
    const pruebaRes = anon[C.PRUEBA_RESULTADO] || "Pendiente";
    const pruebaObs = anon[C.PRUEBA_OBS] || "Sin observaciones registradas";
    const valConclusion = anon[C.VALORACION_CONCLUSION] || "Pendiente";
    const valCompromisos = anon[C.VALORACION_COMPROMISO] || "Ninguno";
    const preRecComite = anon[C.PRE_RECOMENDACION] || "Sin pre-recomendación";
    const recomendacionOficial = anon[C.RECOMENDACION] || "Sin recomendación oficial";
    const prioridadFamiliar = anon[C.PRIORIDAD] || "ESTÁNDAR";

    // INGENIERÍA DE PROMPT AVANZADA: EVALUADOR SENIOR PSICOPEDAGÓGICO Y MULTI-CRITERIO
    const prompt = 
      "Eres un Consultor Senior Especialista en Psicopedagogía, Selección Escolar y Analítica de Admisiones Institucionales del prestigioso Colegio Británico.\n" +
      "Tu misión es emitir un Dictamen Técnico Ejecutivo de Admisión fundamentado, riguroso, ético y estrictamente confidencial para el Comité de Admisiones y la Dirección de Nivel.\n\n" +
      "=== PROTOCOLO ÉTICO ZERO-PII ===\n" +
      "- Toda información de identificación personal ha sido suprimida previamente.\n" +
      "- Identificador Institucional: " + anon.identificadorAnonimo + "\n\n" +
      "=== EXPEDIENTE FORMATIVO Y ANTECEDENTES ===\n" +
      "- Grado al que Postula: " + cursoPostula + "\n" +
      "- Unidad Educativa de Procedencia: " + colegioProcedencia + "\n" +
      "- Factor de Prioridad Institucional / Hermanos: " + prioridadFamiliar + "\n" +
      "- Requerimiento de Inclusión DUA / Necesidades Específicas: " + docNee + "\n" +
      "- Estado en Pipeline: " + estadoActual + "\n\n" +
      "=== EVIDENCIAS Y VALORACIONES DE ETAPAS ===\n" +
      "1. Entrevista Familiar: " + entrevistaRes + " | Observaciones registradas: \"" + entrevistaObs + "\"\n" +
      "2. Prueba Diagnóstica de Admisión: " + pruebaRes + " | Observaciones registradas: \"" + pruebaObs + "\"\n" +
      "3. Gabinete Psicopedagógico: Conclusión Oficial: " + valConclusion + " | Compromisos Formativos: \"" + valCompromisos + "\"\n" +
      "4. Pre-Recomendación del Comité Colegiado: " + preRecComite + "\n" +
      "5. Recomendación Oficial de Autoridad: " + recomendacionOficial + "\n\n" +
      "=== DIRECTIVAS Y GUARDARRAÍLES DE INFERENCIA (CHAIN-OF-THOUGHT) ===\n" +
      "- FIDELIDAD ESTRICTA A LA EVIDENCIA: Basa tus afirmaciones únicamente en los datos provistos. Si un campo figura como 'Pendiente' o 'Sin observaciones', indícalo con claridad sin inventar ni especular.\n" +
      "- RESTRICCIÓN CLÍNICA Y DEONTOLÓGICA: Prohibido emitir o sugerir diagnósticos médicos/nosológicos que no consten textualmente en el reporte del gabinete.\n" +
      "- ENFOQUE FORMATIVO DUA Y VYGOTSKY: Si se requieren adaptaciones DUA, evalúa la viabilidad del acompañamiento pedagógico condicionado a compromisos familiares firmes.\n\n" +
      "=== FORMATO DE SALIDA INSTITUCIONAL ===\n" +
      "Presenta la respuesta exactamente bajo los siguientes 4 encabezados en formato Markdown profesional:\n\n" +
      "### 1. Resumen de Perfil y Contexto Educativo\n" +
      "(Diagnóstico sintético del contexto escolar, perfil del postulante y grado de adaptación al nivel solicitado).\n\n" +
      "### 2. Fortalezas y Factores Favorables Detectados\n" +
      "- Compromiso familiar y valores formativos alineados al proyecto educativo.\n" +
      "- Evidencias destacadas en la evaluación académica o diagnóstica.\n" +
      "- Factores de arraigo institucional o vinculación de hermanos.\n\n" +
      "### 3. Puntos de Atención y Recomendaciones DUA / Inclusión\n" +
      "- Áreas de mejora pedagógica, desarrollo socioemocional o adaptaciones curriculares requeridas.\n" +
      "- Compromisos formativos específicos recomendados para suscripción de los padres en el contrato.\n\n" +
      "### 4. Orientación Estratégica para Comité y Dirección\n" +
      "**DICTAMEN SUGERIDO**: [Elige exactamente uno: ADMISIÓN PLENA | ADMISIÓN CON COMPROMISO FORMATIVO | PRIORIZAR EN LISTA DE ESPERA | NO ADMISIÓN TÉCNICA]\n" +
      "**NIVEL DE RIESGO EDUCATIVO**: [BAJO | MODERADO | ELEVADO]\n" +
      "**Sustentación Ejecutiva**: (Justificación rigurosa en 2 o 3 líneas basada en el balance de factores de éxito y de riesgo).\n" +
      "**Condicionamientos para Contrato**: (Si aplica, indicar compromisos concretos que la familia debe refrendar).";

    const modelo = getConfigValue("GEMINI_MODELO", IA_CONFIG.MODELO_DEFAULT);
    const sintesis = ejecutarLlamadaGemini(prompt, modelo);

    registrarHistorial(codigo, "IA_SINTESIS", "Generación de síntesis ejecutiva con Gemini (" + modelo + ") solicitada por " + usuario.email, "", "");

    return {
      ok: true,
      sintesis: sintesis,
      modelo: modelo,
      fecha: new Date().toISOString()
    };
  } catch(error) {
    registrarError(codigo, "generarSintesisEjecutivaPostulante", error);
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Asistente Virtual Inteligente (Chatbot) para el Sistema de Admisiones 2027.
 * Responde dudas operativas, normativas, de criterios y del estado general a los usuarios autorizados.
 * 
 * @param {string} mensaje Pregunta o mensaje del usuario.
 * @param {Array<Object>} [historial] Historial de conversación previo [{ rol: "user"|"model", texto: "..." }].
 * @param {Object} [contexto] Contexto adicional (código de postulante seleccionado, rol del usuario, etc.).
 * @return {Object} { ok: boolean, respuesta: string, modelo: string }
 */
function responderChatAsistente(mensaje, historial, contexto) {
  try {
    const usuario = obtenerUsuarioActualPorCorreo();
    if (!usuario.acceso) {
      throw new Error("Acceso no autorizado al Asistente Virtual.");
    }

    const msgLimpio = String(mensaje || "").trim();
    if (!msgLimpio) {
      throw new Error("El mensaje no puede estar vacío.");
    }

    const iaHabilitada = String(getConfigValue("IA_HABILITADA", "NO")).toUpperCase() === "SI";
    if (!iaHabilitada) {
      return {
        ok: true,
        respuesta: "ℹ️ El módulo de Inteligencia Artificial Gemini se encuentra inactivo. Un Superadministrador puede habilitarlo en la pestaña **Configuración** ingresando la API Key institucional.",
        modelo: "Sistema (Offline)"
      };
    }

    const apiKey = obtenerApiKeyGemini();
    if (!apiKey) {
      return {
        ok: true,
        respuesta: "⚠️ No se ha configurado la API Key de Google Gemini en el Sistema. Un Superadministrador debe registrarla en **Configuración > Asistente IA Google Gemini**.",
        modelo: "Sistema (Offline)"
      };
    }

    // Contexto institucional dinámico
    const dyn = obtenerConfiguracionDinamica();
    const infoAnio = dyn.anio || "2027";
    const infoPeriodo = dyn.periodo || "ADM27";
    const infoRol = formatearRol(usuario.rol || "COLABORADOR");

    // Si hay un postulante activo en el contexto, anonimizar y proveer datos básicos
    let contextoPostulante = "";
    if (contexto && contexto.codigoPostulante) {
      try {
        const post = obtenerPostulantePorCodigo(contexto.codigoPostulante);
        if (post) {
          const anon = anonimizarParaIA(post);
          contextoPostulante = 
            "\n=== CONTEXTO DEL POSTULANTE ACTIVO EN PANTALLA ===\n" +
            "- Identificador Anónimo: " + anon.identificadorAnonimo + "\n" +
            "- Grado al que postula: " + (anon.cursoPostulado || "No especificado") + (anon.nivel ? (" (Nivel " + anon.nivel + ")") : "") + "\n" +
            "- Estado Actual: " + (anon[C.ESTADO] || "Desconocido") + "\n" +
            "- Prioridad / Hermanos: " + (anon[C.PRIORIDAD] || "Ninguna") + "\n" +
            "- Entrevista Familiar: " + (anon[C.ENTREVISTA_RESULTADO] || "Pendiente") + "\n" +
            "- Prueba Diagnóstica: " + (anon[C.PRUEBA_RESULTADO] || "Pendiente") + "\n" +
            "- Valoración Gabinete: " + (anon[C.VALORACION_CONCLUSION] || "Pendiente") + "\n" +
            "- Decisión Dirección: " + (anon[C.DECISION_DIRECCION] || "Pendiente") + "\n";
        }
      } catch(e) {}
    }

    const systemPrompt = 
      "Eres el Asistente Virtual y Consultor Institucional de Admisiones " + infoAnio + " del Colegio Británico.\n" +
      "Tu rol es orientar con amabilidad, rigor técnico, solvencia normativa y pedagógica al personal del colegio. Estás interactuando con un usuario con rol: " + infoRol + ".\n\n" +
      "=== MANUAL OPERATIVO Y REGLAS CLAVE DEL SISTEMA ===\n" +
      "1. PIPELINE DE 9 ETAPAS:\n" +
      "   - Etapa 1 (Registro Inicial): Captura de datos básicos del postulante y familia.\n" +
      "   - Etapa 2 (Documentación): Recepción de documentos. El campo de observaciones es opcional.\n" +
      "   - Etapa 3 (Citación y Agenda):\n" +
      "     * Entrevista a padres y prueba diagnóstica al estudiante se realizan en simultáneo en la misma hora (los padres en entrevista mientras el postulante rinde pruebas).\n" +
      "     * Citas en intervalos de 45 minutos (selectores predefinidos: Turno Mañana 08:00 a 12:30, Turno Tarde 14:00 a 17:45).\n" +
      "     * Por defecto la fecha sugerida es mañana (el siguiente día hábil).\n" +
      "     * Límite estricto de calidad: máximo 2 familias por entrevistador por turno (mañana y tarde) por día.\n" +
      "     * Franja de atención semanal: Lunes a Viernes, con duración fija de 90 minutos y hora de inicio configurable por cada entrevistador.\n" +
      "   - Etapa 4 (Entrevista Familiar): Evaluación de valores, compromiso educativo familiar y alineación con la cultura institucional.\n" +
      "   - Etapa 5 (Prueba Diagnóstica): Evaluación diagnóstica de habilidades y competencias académicas según el nivel.\n" +
      "   - Etapa 6 (Valoración Psicopedagógica DUA): Gabinete emite informe de ajuste razonable, inclusión y compromisos formativos.\n" +
      "   - Etapa 7 (Comité de Admisiones): Deliberación colegiada que emite la Pre-Recomendación oficial.\n" +
      "   - Etapa 8 (Dirección de Nivel): Decisión final soberana (Aprobado, Lista de Espera, No Aprobado) y asignación exclusiva de paralelo.\n" +
      "   - Etapa 9 (Matrícula y Formalización): Registro de pago y suscripción del contrato de servicios educativos (plazo habitual de 5 días hábiles).\n\n" +
      "2. POLÍTICA DE HERMANOS Y PRIORIDADES:\n" +
      "   - Máxima prioridad institucional para mantener núcleos familiares unidos.\n" +
      "   - Beca tercer hermano: aplica a familias con 3 o más hijos según reglamento financiero.\n" +
      "   - Hermanos estudiantes activos y hermanos postulando simultáneamente tienen trato prioritario y agenda en bloque familiar.\n" +
      "   - Hijos de personal docente y administrativo y postulantes recomendados directivos.\n\n" +
      "3. RANKING ACADÉMICO MULTICRITERIO (PCA):\n" +
      "   - Ponderación activa: 50% Pruebas Diagnósticas + 20% Entrevista + 20% Boletines/Escolaridad Previa + 10% Prioridad / Hermanos.\n" +
      "   - Define puestos de corte: DENTRO DE CUPO (según aforos oficiales) y LISTA DE ESPERA.\n\n" +
      "4. PARALELOS Y BALANCEADOR:\n" +
      "   - Sugiere paridad de género (~50% F / ~50% M) y máximo 3 casos de inclusión DUA por paralelo.\n\n" +
      "=== ESTILO Y DIRECTIVAS DE RESPUESTA ===\n" +
      "- Comunica en español impecable, cálido, formal y resolutivo.\n" +
      "- Emplea formato Markdown elegante (negritas para términos clave, viñetas limpias, pasos numerados).\n" +
      "- Si te preguntan cómo hacer una acción en la app, explica la ruta visual de forma precisa (ej. 'Haz clic en el botón X de la pestaña Y').\n" +
      "- Respeta estrictamente el protocolo Zero-PII.\n" +
      contextoPostulante;

    // Preparar historial multi-turno
    const turnos = [];
    if (Array.isArray(historial)) {
      historial.slice(-8).forEach(function(h) {
        if (h && (h.texto || h.text)) {
          turnos.push({
            role: (h.rol === "model" || h.rol === "asistente" || h.role === "model") ? "model" : "user",
            text: String(h.texto || h.text)
          });
        }
      });
    }
    // Agregar el mensaje del usuario
    turnos.push({ role: "user", text: msgLimpio });

    const modelo = getConfigValue("GEMINI_MODELO", IA_CONFIG.MODELO_DEFAULT);
    const respuesta = ejecutarLlamadaGemini(turnos, modelo, apiKey, {
      systemInstruction: systemPrompt,
      temperature: 0.35,
      maxOutputTokens: 1800
    });

    return {
      ok: true,
      respuesta: respuesta,
      modelo: modelo
    };
  } catch (error) {
    registrarError("", "responderChatAsistente", error);
    return { ok: false, mensaje: error.message };
  }
}

// =================================================================================================
// 28. GESTIÓN ADMINISTRATIVA Y FINANCIERA (CONTROL DE MATRÍCULA Y PROYECCIÓN DE INGRESOS)
// =================================================================================================

/**
 * Análisis Administrativo y Financiero del Proceso de Admisión.
 * Calcula recaudación efectiva, proyección de caja, costo de oportunidad y becas.
 * 
 * @return {Object} Métricas financieras consolidadas para el Dashboard y Superadmin.
 */
function obtenerAnalisisFinancieroAdmision() {
  validarPermiso("VER_DASHBOARD");

  const arancelBaseGlobal = Number(getConfigValue("ARANCEL_MATRICULA_BASE", FINANZAS_CONFIG.ARANCEL_MATRICULA_DEFAULT)) || 2500;
  const arancelInicial = Number(getConfigValue("ARANCEL_BASE_INICIAL", CONFIG_DEFAULT.ARANCEL_BASE_INICIAL || 1800)) || arancelBaseGlobal;
  const arancelPrimaria = Number(getConfigValue("ARANCEL_BASE_PRIMARIA", CONFIG_DEFAULT.ARANCEL_BASE_PRIMARIA || 2100)) || arancelBaseGlobal;
  const arancelSecundaria = Number(getConfigValue("ARANCEL_BASE_SECUNDARIA", CONFIG_DEFAULT.ARANCEL_BASE_SECUNDARIA || 2400)) || arancelBaseGlobal;

  // Aranceles Turno Tarde (Paralelo D)
  const arancelInicialTarde = Number(getConfigValue("ARANCEL_BASE_INICIAL_TARDE", CONFIG_DEFAULT.ARANCEL_BASE_INICIAL_TARDE || 1500)) || arancelInicial;
  const arancelPrimariaTarde = Number(getConfigValue("ARANCEL_BASE_PRIMARIA_TARDE", CONFIG_DEFAULT.ARANCEL_BASE_PRIMARIA_TARDE || 1800)) || arancelPrimaria;
  const arancelSecundariaTarde = Number(getConfigValue("ARANCEL_BASE_SECUNDARIA_TARDE", CONFIG_DEFAULT.ARANCEL_BASE_SECUNDARIA_TARDE || 2000)) || arancelSecundaria;

  const moneda = String(getConfigValue("MONEDA_SIMBOLO", FINANZAS_CONFIG.MONEDA_DEFAULT));
  const descBeca3Pct = Number(getConfigValue("DESCUENTO_BECA_TERCER_HERMANO_PCT", 50)) / 100;
  const descBeca4Pct = Number(getConfigValue("DESCUENTO_BECA_CUARTO_HERMANO_PCT", 100)) / 100;
  const descPersonalPct = Number(getConfigValue("DESCUENTO_HIJO_PERSONAL_PCT", 50)) / 100;

  const postulaciones = obtenerRegistrosInterno();
  const cursos = obtenerCursosInterno();

  let totalCupos = 0;
  let totalConfirmados2026 = 0;
  cursos.forEach(function(c) {
    totalCupos += (c.cupoMaximo || 0);
    totalConfirmados2026 += (c.confirmadosActuales || 0);
  });
  const plazasDisponiblesPostulantes = Math.max(totalCupos - totalConfirmados2026, 0);

  let matriculadosCount = 0;
  let recaudacionMatriculaEfectiva = 0;
  let admitidosEnReservaCount = 0;
  let reservaIngresosComprometidos = 0;
  let listaEsperaCount = 0;
  let renunciasCount = 0;
  let becas3erHnoCount = 0;
  let becas4toHnoCount = 0;
  let hijosPersonalCount = 0;
  let descuentoTotalOtorgado = 0;

  const recaudacionPorNivel = {
    INICIAL: { matriculados: 0, recaudacion: 0, reservas: 0, montoReserva: 0 },
    PRIMARIA: { matriculados: 0, recaudacion: 0, reservas: 0, montoReserva: 0 },
    SECUNDARIA: { matriculados: 0, recaudacion: 0, reservas: 0, montoReserva: 0 }
  };

  const recaudacionPorTurno = {
    MANANA: { matriculados: 0, recaudacion: 0, reservas: 0, montoReserva: 0 },
    TARDE: { matriculados: 0, recaudacion: 0, reservas: 0, montoReserva: 0 }
  };

  postulaciones.forEach(function(r) {
    const est = String(r.estadoProceso || "").toUpperCase();
    const dec = String(r.decisionFinal || "").toUpperCase();
    const esBeca4 = Boolean(r.esCuartoHermanoReal);
    const esBeca3 = Boolean(r.esTercerHermanoReal || r.aplicaBecaTercerHermano || r.esTercerHermano);
    const esPersonal = Boolean(r.esHijoTrabajador);

    let niv = String(r.nivel || "").toUpperCase();
    if (!niv) {
      niv = String(obtenerNivelDeCurso(r.cursoPostulado || r.cursoAsignado) || "").toUpperCase();
    }

    // Identificación de Turno: Paralelo D = Turno Tarde
    const par = String(r.paraleloAsignado || r.paralelo || "").toUpperCase().trim();
    const cur = String(r.cursoAsignado || r.cursoPostulado || "").toUpperCase().trim();
    const tur = String(r.turno || "").toUpperCase().trim();
    const esTarde = (par === "D") || cur.endsWith(" D") || cur.includes("PARALELO D") || (tur === "TARDE");

    let arancelNivel = arancelBaseGlobal;
    if (niv === "INICIAL") arancelNivel = esTarde ? arancelInicialTarde : arancelInicial;
    else if (niv === "PRIMARIA") arancelNivel = esTarde ? arancelPrimariaTarde : arancelPrimaria;
    else if (niv === "SECUNDARIA") arancelNivel = esTarde ? arancelSecundariaTarde : arancelSecundaria;

    let arancelAplicable = arancelNivel;
    let descuentoPostulante = 0;

    const descBecaPct = (r.descuentoBecaPct !== undefined)
      ? (r.descuentoBecaPct / 100)
      : (esBeca4 ? descBeca4Pct : (esBeca3 ? descBeca3Pct : 0));

    if (descBecaPct > 0) {
      descuentoPostulante = arancelNivel * descBecaPct;
      arancelAplicable = Math.max(0, arancelNivel - descuentoPostulante);
      if (esBeca4 || descBecaPct >= 1) becas4toHnoCount++;
      else becas3erHnoCount++;
    } else if (esPersonal) {
      descuentoPostulante = arancelNivel * descPersonalPct;
      arancelAplicable = Math.max(0, arancelNivel - descuentoPostulante);
      hijosPersonalCount++;
    }

    const nKey = (niv === "INICIAL" || niv === "PRIMARIA" || niv === "SECUNDARIA") ? niv : "PRIMARIA";
    const tKey = esTarde ? "TARDE" : "MANANA";

    if (est === ESTADOS.MATRICULADO) {
      matriculadosCount++;
      recaudacionMatriculaEfectiva += arancelAplicable;
      descuentoTotalOtorgado += descuentoPostulante;
      recaudacionPorNivel[nKey].matriculados++;
      recaudacionPorNivel[nKey].recaudacion += arancelAplicable;
      recaudacionPorTurno[tKey].matriculados++;
      recaudacionPorTurno[tKey].recaudacion += arancelAplicable;
    } else if (dec === DECISIONES.APROBADO && est !== ESTADOS.RENUNCIO) {
      admitidosEnReservaCount++;
      reservaIngresosComprometidos += arancelAplicable;
      recaudacionPorNivel[nKey].reservas++;
      recaudacionPorNivel[nKey].montoReserva += arancelAplicable;
      recaudacionPorTurno[tKey].reservas++;
      recaudacionPorTurno[tKey].montoReserva += arancelAplicable;
    } else if (dec === DECISIONES.LISTA_ESPERA) {
      listaEsperaCount++;
    } else if (est === ESTADOS.RENUNCIO) {
      renunciasCount++;
    }
  });

  const totalProyectadoAdmision = recaudacionMatriculaEfectiva + reservaIngresosComprometidos;
  const tasaConversionMatricula = (admitidosEnReservaCount + matriculadosCount) > 0
    ? Math.round((matriculadosCount / (admitidosEnReservaCount + matriculadosCount)) * 100)
    : 0;

  const costoOportunidadListaEspera = listaEsperaCount * arancelBaseGlobal;

  return {
    ok: true,
    moneda: moneda,
    arancelBase: arancelBaseGlobal,
    arancelesPorNivel: {
      inicial: arancelInicial,
      inicialTarde: arancelInicialTarde,
      primaria: arancelPrimaria,
      primariaTarde: arancelPrimariaTarde,
      secundaria: arancelSecundaria,
      secundariaTarde: arancelSecundariaTarde
    },
    recaudacionPorNivel: recaudacionPorNivel,
    recaudacionPorTurno: recaudacionPorTurno,
    plazasDisponibles: plazasDisponiblesPostulantes,
    matriculados: {
      cantidad: matriculadosCount,
      recaudacion: recaudacionMatriculaEfectiva
    },
    reservasPendientes: {
      cantidad: admitidosEnReservaCount,
      montoComprometido: reservaIngresosComprometidos
    },
    proyeccionTotalCierre: totalProyectadoAdmision,
    tasaConversionCobranzaPct: tasaConversionMatricula,
    costoOportunidadListaEspera: costoOportunidadListaEspera,
    politicasSociales: {
      becasTercerHermano: becas3erHnoCount,
      becasCuartoHermano: becas4toHnoCount,
      hijosPersonal: hijosPersonalCount,
      descuentoTotalOtorgado: descuentoTotalOtorgado
    }
  };
}

// =================================================================================================
// 29. ASISTENTE EN ANALÍTICA PSICOPEDAGÓGICA Y MULTIMODAL CON GEMINI VISION
// =================================================================================================

/**
 * Escanea y analiza un boletín o libreta escolar usando Google Gemini Multimodal Vision.
 * Extrae calificaciones, asistencia, fortalezas, alertas DUA y calcula promedios sin PII.
 * 
 * @param {string} codigo Código del postulante.
 * @param {string} tipoBoletin "PREVIO" (gestión anterior) | "T1" (1er trim) | "T2" (2do trim).
 * @param {string} base64Data Archivo en Base64 (PDF o imagen escaneada).
 * @param {string} mimeType Tipo MIME (application/pdf, image/jpeg, image/png).
 * @param {string} fileName Nombre original del archivo.
 * @return {Object} { ok: boolean, analisis: Object, fileUrl: string, mensaje: string }
 */
function analizarBoletinesConGemini(codigo, tipoBoletin, base64Data, mimeType, fileName) {
  return _transaccionEtapa(codigo, "REGISTRAR_PRUEBA", function(ctx, usuario) {
    if (!["PREVIO", "T1", "T2"].includes(tipoBoletin)) {
      throw new Error("Tipo de boletín no válido. Debe ser PREVIO, T1 o T2.");
    }

    if (!base64Data) {
      throw new Error("No se recibió el archivo escaneado del boletín o libreta.");
    }

    const normMime = (function(m, fn, b64) {
      let t = String(m || "").toLowerCase().trim();
      if (t === "image/jpg") t = "image/jpeg";
      if (!t || t === "application/octet-stream") {
        const name = String(fn || "").toLowerCase();
        if (name.endsWith(".pdf")) t = "application/pdf";
        else if (name.endsWith(".jpg") || name.endsWith(".jpeg")) t = "image/jpeg";
        else if (name.endsWith(".png")) t = "image/png";
        else if (name.endsWith(".webp")) t = "image/webp";
        else t = "application/pdf";
      }
      return t;
    })(mimeType, fileName, base64Data);

    // 1. Guardar el archivo escaneado en Google Drive
    const cleanBase64 = String(base64Data).replace(/^data:[^;]+;base64,/, "").replace(/\s/g, "").trim();
    const driveRes = guardarArchivoBoletinEnDrive(codigo, tipoBoletin, cleanBase64, normMime, fileName);
    if (!driveRes.ok) {
      throw new Error("Error al guardar archivo en Drive: " + driveRes.mensaje);
    }

    // 1.1 Persistencia inmediata de la URL del boletín en la hoja de cálculo
    const updatesDrive = {};
    if (tipoBoletin === "PREVIO") updatesDrive[C.URL_BOLETIN_PREVIO] = driveRes.url;
    else if (tipoBoletin === "T1") updatesDrive[C.URL_BOLETIN_T1] = driveRes.url;
    else if (tipoBoletin === "T2") updatesDrive[C.URL_BOLETIN_T2] = driveRes.url;
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updatesDrive);

    // 2. Preparar llamada Multimodal a Gemini Vision
    const apiKey = obtenerApiKeyGemini();
    const promptVision = 
      "Eres un consultor psicopedagógico y estadístico de admisiones de alto nivel del prestigioso Colegio Británico.\n" +
      "Analiza minuciosamente este documento escolar (libreta o boletín de calificaciones).\n\n" +
      "=== PROTOCOLO ÉTICO ZERO-PII ===\n" +
      "- NO extraigas nombres de personas, RUT/CI, direcciones ni teléfonos.\n" +
      "- Enfócate exclusivamente en el perfil académico, rendimiento, asistencia y observaciones pedagógicas.\n\n" +
      "=== CRITERIOS DE EXTRACCIÓN Y NORMALIZACIÓN CURRICULAR ===\n" +
      "1. Extrae cada materia con su calificación normalizada en escala de 0 a 100 puntos.\n" +
      "2. Si las calificaciones son cualitativas o literales:\n" +
      "   - Sobresaliente / Excelente / AD / 4: 95\n" +
      "   - Muy Bueno / Notable / A / 3: 85\n" +
      "   - Bueno / Suficiente / Aprobado / B / 2: 70\n" +
      "   - En Desarrollo / Regular / C / 1: 55\n" +
      "   - Insuficiente / Necesita Apoyo / D: 40\n" +
      "   - En el Sistema Educativo Boliviano (Ser, Saber, Hacer, Decidir): promedia o normaliza las dimensiones al total 0-100.\n" +
      "3. Calcula el promedio general aritmético ponderado (0 a 100).\n" +
      "4. Asistencia escolar: porcentaje del 0 al 100 si figura; si no, null.\n" +
      "5. Identifica fortalezas académicas destacadas y áreas de apoyo DUA (Diseño Universal para el Aprendizaje).\n" +
      "6. Clasifica la tendencia de rendimiento en exactamente una de: MEJORA | ESTABLE | DESCENSO | ALERTA.\n" +
      "7. Redacta una síntesis técnica institucional objetiva, rigurosa y orientadora para el Comité de Admisiones (máx. 4 líneas).\n\n" +
      "Debes devolver EXCLUSIVAMENTE un objeto JSON válido con este esquema exacto:\n" +
      "{\n" +
      '  "materias": [ {"materia": "string", "nota": number, "observaciones": "string"} ],\n' +
      '  "promedioGeneral": number,\n' +
      '  "asistenciaPct": number,\n' +
      '  "fortalezasAcademicas": ["string"],\n' +
      '  "areasApoyoDUA": ["string"],\n' +
      '  "tendenciaRendimiento": "MEJORA" | "ESTABLE" | "DESCENSO" | "ALERTA",\n' +
      '  "observacionesGenerales": "string"\n' +
      "}";

    let analisisExtraido = null;
    let errorIA = null;

    if (apiKey) {
      try {
        const contentsVision = [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: normMime,
                  data: cleanBase64
                }
              },
              {
                text: promptVision
              }
            ]
          }
        ];
        const rawRes = ejecutarLlamadaGemini(contentsVision, null, apiKey, {
          temperature: 0.1,
          responseMimeType: "application/json"
        });
        analisisExtraido = extraerJsonLimpioGemini_(rawRes);
      } catch (eIA) {
        errorIA = eIA.message;
        analisisExtraido = {
          materias: [],
          promedioGeneral: 0,
          observacionesGenerales: "Análisis automático no disponible: " + errorIA
        };
      }
    } else {
      errorIA = "No se ha configurado la API Key de Google Gemini en el Sistema.";
      analisisExtraido = {
        materias: [],
        promedioGeneral: 0,
        observacionesGenerales: "Archivo guardado en Drive. Configure API Key de Gemini en Configuración para extracción automática."
      };
    }

    // 3. Integrar con el consolidado histórico del estudiante
    let analisisConsolidado = {};
    const rawAnterior = ctx.get(C.ANALISIS_BOLETINES_JSON);
    if (rawAnterior) {
      try { analisisConsolidado = JSON.parse(rawAnterior); } catch (e) { analisisConsolidado = {}; }
    }

    const claveBoletin = tipoBoletin === "PREVIO" ? "boletinPrevio" : (tipoBoletin === "T1" ? "boletinT1" : "boletinT2");
    analisisExtraido.fechaAnalisis = new Date().toISOString();
    analisisExtraido.urlDrive = driveRes.url;
    analisisConsolidado[claveBoletin] = analisisExtraido;

    // Calcular promedio histórico global ponderado
    const promedios = [];
    if (analisisConsolidado.boletinPrevio && Number(analisisConsolidado.boletinPrevio.promedioGeneral) > 0) {
      promedios.push(Number(analisisConsolidado.boletinPrevio.promedioGeneral));
    }
    if (analisisConsolidado.boletinT1 && Number(analisisConsolidado.boletinT1.promedioGeneral) > 0) {
      promedios.push(Number(analisisConsolidado.boletinT1.promedioGeneral));
    }
    if (analisisConsolidado.boletinT2 && Number(analisisConsolidado.boletinT2.promedioGeneral) > 0) {
      promedios.push(Number(analisisConsolidado.boletinT2.promedioGeneral));
    }
    if (promedios.length > 0) {
      const suma = promedios.reduce(function(a, b) { return a + b; }, 0);
      analisisConsolidado.promedioHistoricoGlobal = Math.round((suma / promedios.length) * 10) / 10;
    }

    // 4. Actualizar la fila en la Hoja de Cálculo
    const updates = {};
    updates[C.ANALISIS_BOLETINES_JSON] = JSON.stringify(analisisConsolidado);
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    if (errorIA) {
      registrarHistorial(
        codigo, "BOLETIN_SUBIDO_DRIVE",
        "Boletín " + tipoBoletin + " subido a Drive. IA no completada (" + errorIA + "). Por: " + usuario.email,
        "", ""
      );
      let motivoMsg = "Detalle: " + errorIA;
      if (errorIA.indexOf("API Key") >= 0) {
        motivoMsg = "Falta configurar la API Key de Google Gemini en Configuración.";
      }
      return {
        ok: true,
        iaCompletada: false,
        errorDetalle: errorIA,
        mensaje: "Boletín (" + tipoBoletin + ") guardado con éxito en Drive. (" + motivoMsg + "). Puede registrar las notas manualmente o reintentar.",
        analisis: analisisConsolidado,
        archivoUrl: driveRes.url
      };
    }

    registrarHistorial(
      codigo, "ANALISIS_BOLETINES_IA",
      "Extracción y análisis de " + tipoBoletin + " asistida por Gemini AI. Promedio detectado: " + (analisisExtraido.promedioGeneral || "N/A") + " pts. Por: " + usuario.email,
      "", ""
    );

    return {
      ok: true,
      iaCompletada: true,
      mensaje: "Boletín (" + tipoBoletin + ") procesado y analizado con éxito por IA.",
      analisis: analisisConsolidado,
      archivoUrl: driveRes.url
    };
  });
}

function obtenerAnalisisBoletines(codigo) {
  try {
    const usuario = validarPermiso("VER_POSTULACIONES");
    const ctx = getFilaPorCodigo(codigo);
    const cursoPostulado = obtenerCursoPostuladoDesdeRow(ctx.data, ctx.mapa) || ctx.get(C.CURSO_ASIGNADO) || "";
    const nivel = obtenerNivelDeCurso(cursoPostulado);
    if (nivel && !usuarioTieneAccesoANivel(usuario, nivel)) {
      throw new Error("Acceso denegado al expediente del nivel " + nivel);
    }

    const raw = ctx.get(C.ANALISIS_BOLETINES_JSON);
    let analisis = {};
    if (raw) {
      try { analisis = JSON.parse(raw); } catch (e) { analisis = {}; }
    }

    return {
      ok: true,
      codigo: codigo,
      urlBoletinPrevio: ctx.get(C.URL_BOLETIN_PREVIO) || "",
      urlBoletinT1: ctx.get(C.URL_BOLETIN_T1) || "",
      urlBoletinT2: ctx.get(C.URL_BOLETIN_T2) || "",
      analisis: analisis
    };
  } catch (error) {
    registrarError(codigo, "obtenerAnalisisBoletines", error);
    return { ok: false, mensaje: error.message };
  }
}




/**
 * Guarda o actualiza manualmente las calificaciones y observaciones de un boletín o libreta escolar.
 * 
 * @param {string} codigo Código del postulante.
 * @param {string} tipoBoletin "PREVIO" | "T1" | "T2".
 * @param {Object} datos { materias: Array, promedioGeneral: number, asistenciaPct: number, fortalezasAcademicas: Array, areasApoyoDUA: Array, observacionesGenerales: string }
 * @return {Object} { ok: boolean, mensaje: string, analisis: Object }
 */
function guardarAnalisisBoletinesManual(codigo, tipoBoletin, datos) {
  return _transaccionEtapa(codigo, "REGISTRAR_PRUEBA", function(ctx, usuario) {
    if (!["PREVIO", "T1", "T2"].includes(tipoBoletin)) {
      throw new Error("Tipo de boletín no válido. Debe ser PREVIO, T1 o T2.");
    }
    const d = (typeof datos === "object" && datos !== null) ? datos : {};

    // 1. Obtener consolidado actual
    let analisisConsolidado = {};
    const rawAnterior = ctx.get(C.ANALISIS_BOLETINES_JSON);
    if (rawAnterior) {
      try { analisisConsolidado = JSON.parse(rawAnterior); } catch(e) { analisisConsolidado = {}; }
    }

    const claveBoletin = tipoBoletin === "PREVIO" ? "boletinPrevio" : (tipoBoletin === "T1" ? "boletinT1" : "boletinT2");
    const previo = analisisConsolidado[claveBoletin] || {};

    // 2. Normalizar materias y notas
    const materiasNormalizadas = [];
    if (Array.isArray(d.materias)) {
      d.materias.forEach(function(m) {
        if (m && String(m.materia || "").trim()) {
          const notaNum = (m.nota !== undefined && m.nota !== null && String(m.nota).trim() !== "" && !isNaN(Number(m.nota))) ? Number(m.nota) : null;
          materiasNormalizadas.push({
            materia: String(m.materia).trim(),
            nota: notaNum !== null ? Math.max(0, Math.min(100, Math.round(notaNum * 10) / 10)) : "--",
            observaciones: String(m.observaciones || "").trim()
          });
        }
      });
    }

    // Calcular promedio general de este boletín si no fue especificado o recalcularlo
    let promGen = (d.promedioGeneral !== undefined && d.promedioGeneral !== null && String(d.promedioGeneral).trim() !== "" && !isNaN(Number(d.promedioGeneral))) ? Number(d.promedioGeneral) : null;
    if (promGen === null) {
      const notasValidas = materiasNormalizadas
        .map(function(m) { return Number(m.nota); })
        .filter(function(n) { return !isNaN(n); });
      if (notasValidas.length > 0) {
        promGen = Math.round((notasValidas.reduce(function(a, b) { return a + b; }, 0) / notasValidas.length) * 10) / 10;
      } else {
        promGen = 0;
      }
    } else {
      promGen = Math.max(0, Math.min(100, Math.round(promGen * 10) / 10));
    }

    // Normalizar fortalezas y DUA
    const fortalezas = Array.isArray(d.fortalezasAcademicas) 
      ? d.fortalezasAcademicas.map(function(f){ return String(f).trim(); }).filter(Boolean)
      : String(d.fortalezasAcademicas || "").split(",").map(function(f){ return f.trim(); }).filter(Boolean);

    const areasDua = Array.isArray(d.areasApoyoDUA)
      ? d.areasApoyoDUA.map(function(a){ return String(a).trim(); }).filter(Boolean)
      : String(d.areasApoyoDUA || "").split(",").map(function(a){ return a.trim(); }).filter(Boolean);

    const asistencia = (d.asistenciaPct !== undefined && d.asistenciaPct !== null && String(d.asistenciaPct).trim() !== "" && !isNaN(Number(d.asistenciaPct)))
      ? Math.max(0, Math.min(100, Number(d.asistenciaPct)))
      : (previo.asistenciaPct || null);

    // Armar objeto del boletín actualizado
    analisisConsolidado[claveBoletin] = {
      materias: materiasNormalizadas,
      promedioGeneral: promGen,
      asistenciaPct: asistencia,
      fortalezasAcademicas: fortalezas,
      areasApoyoDUA: areasDua,
      observacionesGenerales: String(d.observacionesGenerales || previo.observacionesGenerales || "").trim(),
      tendenciaRendimiento: promGen >= 85 ? "MEJORA" : (promGen >= 70 ? "ESTABLE" : (promGen >= 60 ? "DESCENSO" : "ALERTA")),
      urlDrive: previo.urlDrive || (tipoBoletin === "PREVIO" ? ctx.get(C.URL_BOLETIN_PREVIO) : (tipoBoletin === "T1" ? ctx.get(C.URL_BOLETIN_T1) : ctx.get(C.URL_BOLETIN_T2))) || "",
      fechaActualizacion: Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyy-MM-dd HH:mm:ss"),
      usuarioActualizo: usuario.email
    };

    // 3. Recalcular promedio histórico global
    const promedios = [];
    if (analisisConsolidado.boletinPrevio && Number(analisisConsolidado.boletinPrevio.promedioGeneral) > 0) {
      promedios.push(Number(analisisConsolidado.boletinPrevio.promedioGeneral));
    }
    if (analisisConsolidado.boletinT1 && Number(analisisConsolidado.boletinT1.promedioGeneral) > 0) {
      promedios.push(Number(analisisConsolidado.boletinT1.promedioGeneral));
    }
    if (analisisConsolidado.boletinT2 && Number(analisisConsolidado.boletinT2.promedioGeneral) > 0) {
      promedios.push(Number(analisisConsolidado.boletinT2.promedioGeneral));
    }
    if (promedios.length > 0) {
      analisisConsolidado.promedioHistoricoGlobal = Math.round((promedios.reduce(function(a, b) { return a + b; }, 0) / promedios.length) * 10) / 10;
    } else {
      delete analisisConsolidado.promedioHistoricoGlobal;
    }

    // 4. Persistir en la Hoja de Cálculo
    const updates = {};
    updates[C.ANALISIS_BOLETINES_JSON] = JSON.stringify(analisisConsolidado);
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "EDICION_MANUAL_BOLETIN",
      "Calificaciones del boletín (" + tipoBoletin + ") editadas manualmente. Promedio: " + promGen + " pts (" + materiasNormalizadas.length + " materias). Por: " + usuario.email,
      "", ""
    );

    return {
      ok: true,
      mensaje: "Calificaciones del boletín (" + tipoBoletin + ") guardadas y baremo recalculado con éxito.",
      analisis: analisisConsolidado
    };
  });
}

/**
 * Elimina un boletín específico o todo el consolidado de libretas de un postulante.
 * 
 * @param {string} codigo Código del postulante.
 * @param {string} tipoBoletin "PREVIO" | "T1" | "T2" | "TODO".
 * @return {Object} { ok: boolean, mensaje: string, analisis: Object }
 */
function eliminarBoletin(codigo, tipoBoletin) {
  return _transaccionEtapa(codigo, "REGISTRAR_PRUEBA", function(ctx, usuario) {
    if (!["PREVIO", "T1", "T2", "TODO"].includes(tipoBoletin)) {
      throw new Error("Opción de borrado no válida. Debe ser PREVIO, T1, T2 o TODO.");
    }

    let analisisConsolidado = {};
    const rawAnterior = ctx.get(C.ANALISIS_BOLETINES_JSON);
    if (rawAnterior) {
      try { analisisConsolidado = JSON.parse(rawAnterior); } catch(e) { analisisConsolidado = {}; }
    }

    const updates = {};
    if (tipoBoletin === "PREVIO") {
      updates[C.URL_BOLETIN_PREVIO] = "";
      delete analisisConsolidado.boletinPrevio;
    } else if (tipoBoletin === "T1") {
      updates[C.URL_BOLETIN_T1] = "";
      delete analisisConsolidado.boletinT1;
    } else if (tipoBoletin === "T2") {
      updates[C.URL_BOLETIN_T2] = "";
      delete analisisConsolidado.boletinT2;
    } else if (tipoBoletin === "TODO") {
      updates[C.URL_BOLETIN_PREVIO] = "";
      updates[C.URL_BOLETIN_T1] = "";
      updates[C.URL_BOLETIN_T2] = "";
      analisisConsolidado = {};
    }

    // Recalcular promedio histórico global
    if (tipoBoletin !== "TODO") {
      const promedios = [];
      if (analisisConsolidado.boletinPrevio && Number(analisisConsolidado.boletinPrevio.promedioGeneral) > 0) promedios.push(Number(analisisConsolidado.boletinPrevio.promedioGeneral));
      if (analisisConsolidado.boletinT1 && Number(analisisConsolidado.boletinT1.promedioGeneral) > 0) promedios.push(Number(analisisConsolidado.boletinT1.promedioGeneral));
      if (analisisConsolidado.boletinT2 && Number(analisisConsolidado.boletinT2.promedioGeneral) > 0) promedios.push(Number(analisisConsolidado.boletinT2.promedioGeneral));
      if (promedios.length > 0) {
        analisisConsolidado.promedioHistoricoGlobal = Math.round((promedios.reduce(function(a, b) { return a + b; }, 0) / promedios.length) * 10) / 10;
      } else {
        delete analisisConsolidado.promedioHistoricoGlobal;
      }
    }

    updates[C.ANALISIS_BOLETINES_JSON] = Object.keys(analisisConsolidado).length > 0 ? JSON.stringify(analisisConsolidado) : "";
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "ELIMINACION_BOLETIN",
      "Boletín (" + tipoBoletin + ") eliminado del expediente. Por: " + usuario.email,
      "", ""
    );

    return {
      ok: true,
      mensaje: tipoBoletin === "TODO" ? "Todo el historial de boletines ha sido eliminado." : "Boletín (" + tipoBoletin + ") eliminado con éxito.",
      analisis: analisisConsolidado
    };
  });
}

// =================================================================================================
// 29.B ASISTENTE PSICOMÉTRICO Y MULTIMODAL IPDE 2026 (PERSONALIDAD / SECUNDARIA)
// =================================================================================================

/**
 * Escanea y procesa el Cuestionario IPDE 2026 usando Gemini Vision Multimodal.
 * Extrae las 77 respuestas (V/F), calcula las 10 escalas y genera la síntesis psicológica.
 *
 * @param {string} codigo Código del postulante.
 * @param {string} base64Data Archivo en Base64 (PDF o imagen escaneada).
 * @param {string} mimeType Tipo MIME (application/pdf, image/jpeg, image/png).
 * @param {string} fileName Nombre original del archivo.
 * @return {Object} { ok: boolean, analisis: Object, fileUrl: string, mensaje: string }
 */
function analizarCuestionarioIpdeConGemini(codigo, base64Data, mimeType, fileName) {
  return _transaccionEtapa(codigo, "REGISTRAR_VALORACION", function(ctx, usuario) {
    if (!base64Data) {
      throw new Error("No se recibió el archivo escaneado o fotografía del cuestionario IPDE.");
    }

    const normMime = (function(m, fn, b64) {
      let t = String(m || "").toLowerCase().trim();
      if (t === "image/jpg") t = "image/jpeg";
      if (!t || t === "application/octet-stream") {
        const name = String(fn || "").toLowerCase();
        if (name.endsWith(".pdf")) t = "application/pdf";
        else if (name.endsWith(".jpg") || name.endsWith(".jpeg")) t = "image/jpeg";
        else if (name.endsWith(".png")) t = "image/png";
        else if (name.endsWith(".webp")) t = "image/webp";
        else t = "application/pdf";
      }
      return t;
    })(mimeType, fileName, base64Data);

    // 1. Guardar archivo en Google Drive
    const cleanBase64 = String(base64Data).replace(/^data:[^;]+;base64,/, "").replace(/\s/g, "").trim();
    const driveRes = guardarArchivoIpdeEnDrive(codigo, cleanBase64, normMime, fileName);
    if (!driveRes.ok) {
      throw new Error("Error al guardar archivo IPDE en Drive: " + driveRes.mensaje);
    }

    // 1.1 Persistir inmediatamente la URL de Drive en la base de datos
    const updatesDrive = {};
    if (ctx.mapa[C.URL_IPDE_DOC] !== undefined) {
      updatesDrive[C.URL_IPDE_DOC] = driveRes.url;
      actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updatesDrive);
    }

    // 2. Preparar llamada Multimodal a Gemini Vision
    const apiKey = obtenerApiKeyGemini();
    const promptVision =
      "Eres un psicólogo examinador y experto en psicometría clínica del prestigioso Colegio Británico.\n" +
      "Analiza minuciosamente este documento escaneado correspondiente al 'CUESTIONARIO DE PSICOLOGÍA' (Cuestionario IPDE 2026 de 77 ítems para Secundaria) resuelto a mano por un postulante.\n\n" +
      "=== ESTRUCTURA DEL INSTRUMENTO ===\n" +
      "- El cuestionario consta de 77 ítems numerados correlativamente del 1 al 77.\n" +
      "- La hoja contiene una tabla con 4 columnas principales: [Nº], [ITEM / Afirmación], [V] (Verdadero), [F] (Falso).\n" +
      "- Para cada ítem, el estudiante marcó una tilde/visto bueno (✓), cruz (✗), punto o trazo manuscrito en la columna 'V' o en la columna 'F'.\n\n" +
      "=== PROTOCOLO ÉTICO ZERO-PII ===\n" +
      "- NO extraigas nombres de personas, carnets ni datos de filiación familiar.\n" +
      "- Céntrate estrictamente en la extracción objetiva de las respuestas marcadas (V o F).\n\n" +
      "=== INSTRUCCIONES DE EXTRACCIÓN ===\n" +
      "1. Para cada uno de los 77 ítems (claves del 1 al 77 en formato string \"1\", \"2\", ..., \"77\"):\n" +
      "   - Si la marca manuscrita está en la casilla de la columna 'V', asigna \"V\".\n" +
      "   - Si la marca manuscrita está en la casilla de la columna 'F', asigna \"F\".\n" +
      "   - Si una casilla está vacía o ilegible, asigna null.\n" +
      "2. En 'itemsEnBlanco', incluye la lista de números que quedaron sin responder o nulos.\n" +
      "3. Genera una 'sintesisClinica' orientadora para el Gabinete Psicopedagógico orientada al nivel SECUNDARIA.\n" +
      "4. En 'recomendaciones', sugiere de 2 a 4 pautas formativas y de aula (enfoque DUA / socioemocional).\n" +
      "5. En 'sugerenciaDictamen', evalúa globalmente la adaptación: \"FAVORABLE\", \"EN_PROCESO\" o \"REQUIERE_FORTALECIMIENTO\".\n\n" +
      "Debes devolver EXCLUSIVAMENTE un objeto JSON válido con esta estructura exacta:\n" +
      "{\n" +
      '  "respuestas": {\n' +
      '    "1": "V" | "F" | null,\n' +
      '    "2": "V" | "F" | null,\n' +
      '    ...\n' +
      '    "77": "V" | "F" | null\n' +
      '  },\n' +
      '  "itemsEnBlanco": [números de ítems sin responder o ilegibles],\n' +
      '  "confianzaExtraccion": "ALTA" | "MEDIA" | "BAJA",\n' +
      '  "sintesisClinica": "Síntesis psicológica del perfil de personalidad para secundaria (3-5 líneas)",\n' +
      '  "recomendaciones": ["Recomendación 1...", "Recomendación 2..."],\n' +
      '  "sugerenciaDictamen": "FAVORABLE" | "EN_PROCESO" | "REQUIERE_FORTALECIMIENTO"\n' +
      "}";

    let extraccion = null;
    let errorIA = null;

    if (apiKey) {
      try {
        const contentsVision = [
          {
            role: "user",
            parts: [
              {
                inlineData: {
                  mimeType: normMime,
                  data: cleanBase64
                }
              },
              {
                text: promptVision
              }
            ]
          }
        ];
        const rawRes = ejecutarLlamadaGemini(contentsVision, null, apiKey, {
          temperature: 0.1,
          responseMimeType: "application/json"
        });
        extraccion = extraerJsonLimpioGemini_(rawRes);
      } catch (eIA) {
        errorIA = eIA.message;
        extraccion = { respuestas: {}, sintesisClinica: "Cuestionario guardado en Drive. Análisis IA no disponible: " + errorIA };
      }
    } else {
      errorIA = "No se ha configurado la API Key de Google Gemini en el Sistema.";
      extraccion = { respuestas: {}, sintesisClinica: "Archivo guardado en Drive. Configure API Key de Gemini en Configuración para extracción automática." };
    }

    // 3. Calificación determinística oficial de las 10 escalas
    const calculo = calcularResultadosIpde(extraccion.respuestas || {});

    const analisisCompleto = {
      fechaProcesamiento: Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyy-MM-dd HH:mm:ss"),
      usuarioProceso: usuario.email,
      archivoUrl: driveRes.url,
      archivoNombre: driveRes.name,
      confianzaExtraccion: extraccion.confianzaExtraccion || (errorIA ? "MANUAL" : "ALTA"),
      itemsEnBlanco: extraccion.itemsEnBlanco || [],
      sintesisClinica: extraccion.sintesisClinica || "Perfil psicométrico procesado.",
      recomendaciones: extraccion.recomendaciones || [],
      sugerenciaDictamen: extraccion.sugerenciaDictamen || (calculo.totalAlertas > 2 ? "REQUIERE_FORTALECIMIENTO" : (calculo.totalAlertas > 0 ? "EN_PROCESO" : "FAVORABLE")),
      respuestas: calculo.respuestas,
      escalas: calculo.escalas,
      totalAlertas: calculo.totalAlertas,
      alertasLista: calculo.alertasLista
    };

    // 4. Actualizar la Hoja de Admisiones
    const updates = {};
    if (ctx.mapa[C.ANALISIS_IPDE_JSON] !== undefined) {
      updates[C.ANALISIS_IPDE_JSON] = JSON.stringify(analisisCompleto);
    }
    if (ctx.mapa[C.URL_IPDE_DOC] !== undefined) {
      updates[C.URL_IPDE_DOC] = driveRes.url;
    }
    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    if (errorIA) {
      registrarHistorial(
        codigo, "IPDE_SUBIDO_DRIVE",
        "Cuestionario IPDE subido a Drive. IA no completada (" + errorIA + "). Por: " + usuario.email,
        "", ""
      );
      let motivoMsg = "Detalle: " + errorIA;
      if (errorIA.indexOf("API Key") >= 0) {
        motivoMsg = "Falta configurar la API Key de Google Gemini en Configuración.";
      }
      return {
        ok: true,
        iaCompletada: false,
        errorDetalle: errorIA,
        mensaje: "Cuestionario guardado con éxito en Drive. (" + motivoMsg + "). Puede revisar el archivo y marcar las respuestas directamente en la grilla.",
        analisis: analisisCompleto,
        archivoUrl: driveRes.url
      };
    }

    registrarHistorial(
      codigo, "ANALISIS_IPDE_IA",
      "Cuestionario IPDE analizado con Gemini IA. Alertas detectadas: " + calculo.totalAlertas + ". Por: " + usuario.email,
      "", ""
    );

    return {
      ok: true,
      iaCompletada: true,
      mensaje: "Cuestionario IPDE analizado con éxito con Gemini IA.",
      analisis: analisisCompleto,
      archivoUrl: driveRes.url
    };
  });
}

/**
 * Genera una síntesis clínica psicométrica sólida y recomendaciones para secundaria
 * a partir del cálculo de las 10 escalas del IPDE.
 * 
 * Marco teórico: DSM-5 / OMS IPDE Screening organizado en 3 Clusters:
 * - Cluster A (Paranoide, Esquizoide, Esquizotípico): Estilo relacional, desapego vs desconfianza.
 * - Cluster B (Antisocial, Límite, Histriónico, Narcisista): Regulación afectiva, impulsividad, normas y empatía.
 * - Cluster C (Evitación, Dependencia, Obsesivo-Compulsivo): Ansiedad de rendimiento, autonomía y rigidez.
 * 
 * @param {Object} calculo Resultado de calcularResultadosIpde(respuestas)
 * @return {Object} { sintesisClinica, recomendaciones, sugerenciaDictamen }
 */
function generarSintesisClinicaIpde(calculo) {
  if (!calculo || !calculo.escalas) {
    return {
      sintesisClinica: "Sin datos psicométricos suficientes para generar la síntesis.",
      recomendaciones: ["Completar el cuestionario de cribado IPDE."],
      sugerenciaDictamen: "EN_PROCESO"
    };
  }

  const escalas = calculo.escalas;
  const alertas = calculo.alertasLista || [];
  const totalAlertas = calculo.totalAlertas || 0;

  // Análisis por Clusters
  const clusterA = [escalas.PARANOIDE, escalas.ESQUIZOIDE, escalas.ESQUIZOTIPICO].filter(function(e){ return e && e.esAlerta; });
  const clusterB = [escalas.ANTISOCIAL, escalas.LIMITE, escalas.HISTRIONICO, escalas.NARCISISTA].filter(function(e){ return e && e.esAlerta; });
  const clusterC = [escalas.EVITACION, escalas.DEPENDENCIA, escalas.OBSESIVO_COMPULSIVO].filter(function(e){ return e && e.esAlerta; });

  const parrafos = [];
  const recomendaciones = [];

  // 1. Visión global del cribado
  if (totalAlertas === 0) {
    parrafos.push("Cribado IPDE dentro de parámetros evolutivos normativos. No se observan rasgos desadaptativos significativos ni reactividad socioemocional de riesgo en las 10 escalas evaluadas. El perfil sugiere adecuados recursos de afrontamiento, adaptabilidad interpersonal y estabilidad anímica para el ingreso a Secundaria.");
    recomendaciones.push("Fomentar la integración participativa en actividades grupales y proyectos extracurriculares.");
    recomendaciones.push("Monitoreo formativo rutinario durante el periodo de adaptación inicial.");
  } else {
    parrafos.push("El cribado IPDE identifica " + totalAlertas + " dimensión(es) en nivel de alerta clínica preventiva. En concordancia con los estándares de la OMS para población adolescente, estos indicadores señalan áreas de vulnerabilidad socioemocional y estilos de afrontamiento que requieren acompañamiento tutorial y psicopedagógico formativo, sin constituir diagnóstico nosológico definitivo.");
  }

  // 2. Análisis dimensional por Clusters
  if (clusterA.length > 0) {
    const nombresA = clusterA.map(function(e){ return e.nombre; }).join(", ");
    parrafos.push("• Esfera Social-Cognitiva (Cluster A - " + nombresA + "): Se observan tendencias hacia la reserva interpersonal, cautela defensiva o preferencia por el aislamiento. Puede presentar susceptibilidad ante la crítica de pares o dificultad inicial para establecer vínculos de confianza en el aula.");
    recomendaciones.push("Promover la inserción gradual en grupos pequeños de trabajo con pares tutores que brinden un entorno seguro y predecible.");
    recomendaciones.push("Evitar dinámicas de exposición verbal forzada; validar sus intervenciones sin juicios confrontativos.");
  }

  if (clusterB.length > 0) {
    const nombresB = clusterB.map(function(e){ return e.nombre; }).join(", ");
    parrafos.push("• Esfera Afectivo-Conductual (Cluster B - " + nombresB + "): Emergen patrones de reactividad emocional, sensibilidad a la frustración o dificultades en la modulación de impulsos y el acatamiento de límites institucionales. Requiere una estructura normativa clara, consistente y orientada al autocontrol.");
    recomendaciones.push("Establecer acuerdos de aula explícitos con consecuencias formativas inmediatas y contención reflexiva ante episodios de frustración.");
    recomendaciones.push("Coordinar entrevistas periódicas de orientación con el Gabinete Psicopedagógico para fortalecer estrategias de regulación emocional y empatía.");
  }

  if (clusterC.length > 0) {
    const nombresC = clusterC.map(function(e){ return e.nombre; }).join(", ");
    parrafos.push("• Esfera Ansiosa-Adaptativa (Cluster C - " + nombresC + "): Se evidencian indicadores de ansiedad de ejecución, autoexigencia perfeccionista o inseguridad en la toma de decisiones autónomas. Muestra susceptibilidad al temor al error o evaluación negativa.");
    recomendaciones.push("Implementar pautas DUA: dosificación de tareas extensas, feedback formativo centrado en el proceso y refuerzo de la autoeficacia académica.");
    recomendaciones.push("Brindar orientación a los padres de familia para equilibrar expectativas y fortalecer la autonomía responsable en el hogar.");
  }

  // 3. Determinación del dictamen sugerido
  let sugerenciaDictamen = "FAVORABLE";
  if (totalAlertas >= 4 || (clusterB.length >= 2)) {
    sugerenciaDictamen = "REQUIERE_FORTALECIMIENTO";
    recomendaciones.push("Sugerir a la familia seguimiento psicoterapéutico o psicopedagógico externo complementario como condición de apoyo al proceso educativo.");
  } else if (totalAlertas >= 1) {
    sugerenciaDictamen = "EN_PROCESO";
  }

  return {
    sintesisClinica: parrafos.join("\n\n"),
    recomendaciones: recomendaciones,
    sugerenciaDictamen: sugerenciaDictamen
  };
}

function guardarResultadosIpdeManual(codigo, respuestas, sintesisManual, dictamenSugerido) {
  return _transaccionEtapa(codigo, "REGISTRAR_VALORACION", function(ctx, usuario) {
    const calculo = calcularResultadosIpde(respuestas || {});

    // Leer previo si existe para preservar archivoUrl
    let previo = {};
    const rawPrevio = ctx.get(C.ANALISIS_IPDE_JSON);
    if (rawPrevio) {
      try { previo = JSON.parse(rawPrevio); } catch (e) { previo = {}; }
    }

    // Generar síntesis psicométrica robusta de referencia
    const sintesisAuto = generarSintesisClinicaIpde(calculo);
    const sintesisFinal = (sintesisManual && String(sintesisManual).trim()) ? String(sintesisManual).trim() : (previo.sintesisClinica || sintesisAuto.sintesisClinica);
    const recomendacionesFinales = (previo.recomendaciones && previo.recomendaciones.length > 0) ? previo.recomendaciones : sintesisAuto.recomendaciones;
    const dictamenFinal = dictamenSugerido || (sintesisAuto.sugerenciaDictamen || (calculo.totalAlertas > 2 ? "REQUIERE_FORTALECIMIENTO" : (calculo.totalAlertas > 0 ? "EN_PROCESO" : "FAVORABLE")));

    const analisisCompleto = {
      fechaProcesamiento: Utilities.formatDate(new Date(), ZONA_HORARIA, "yyyy-MM-dd HH:mm:ss"),
      usuarioProceso: usuario.email,
      archivoUrl: previo.archivoUrl || ctx.get(C.URL_IPDE_DOC) || "",
      archivoNombre: previo.archivoNombre || "manual_ipde",
      confianzaExtraccion: "MANUAL_ESPECIALISTA",
      itemsEnBlanco: [],
      sintesisClinica: sintesisFinal,
      recomendaciones: recomendacionesFinales,
      sugerenciaDictamen: dictamenFinal,
      respuestas: calculo.respuestas,
      escalas: calculo.escalas,
      totalAlertas: calculo.totalAlertas,
      alertasLista: calculo.alertasLista
    };

    const updates = {};
    if (ctx.mapa[C.ANALISIS_IPDE_JSON] !== undefined) {
      updates[C.ANALISIS_IPDE_JSON] = JSON.stringify(analisisCompleto);
    }

    actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

    registrarHistorial(
      codigo, "CALIFICACION_IPDE_MANUAL",
      "Resultados IPDE registrados/rectificados manualmente. Alertas: " + calculo.totalAlertas + " (" + dictamenFinal + "). Por: " + usuario.email,
      "", ""
    );

    return {
      ok: true,
      mensaje: "Resultados IPDE guardados y baremo recalculado exitosamente.",
      analisis: analisisCompleto
    };
  });
}

/** Obtiene el análisis psicométrico IPDE almacenado del postulante. */
function obtenerAnalisisIpde(codigo) {
  try {
    const usuario = validarPermiso("VER_POSTULACIONES");
    const ctx = getFilaPorCodigo(codigo);
    const raw = ctx.get(C.ANALISIS_IPDE_JSON);
    let analisis = null;
    if (raw) {
      try { analisis = JSON.parse(raw); } catch (e) { analisis = null; }
    }
    return {
      ok: true,
      codigo: codigo,
      urlIpdeDoc: ctx.get(C.URL_IPDE_DOC) || "",
      analisis: analisis
    };
  } catch (error) {
    registrarError(codigo, "obtenerAnalisisIpde", error);
    return { ok: false, mensaje: error.message };
  }
}

// =================================================================================================
// 30. RANKING ACADÉMICO MULTI-CRITERIO Y PUNTUACIÓN COMPUESTA (PCA)
// =================================================================================================

/**
 * Calcula el Ranking de Postulaciones por Nivel y Curso según pesos configurados.
 * Integra Pruebas diagnósticas, Entrevista, Historial de Boletines y Prioridades Institucionales.
 * 
 * @param {string} [nivelFiltro] "INICIAL" | "PRIMARIA" | "SECUNDARIA" | "TODOS".
 * @param {string} [cursoFiltro] Nombre del curso o "TODOS".
 * @param {Object} [opciones] { guardarEnHoja: boolean }.
 * @return {Object} { ok: boolean, ranking: Array, estadisticas: Object }
 */
function obtenerRankingPostulantes(nivelFiltro, cursoFiltro, opciones) {
  try {
    const usuario = validarPermiso("VER_POSTULACIONES");

    const wPruebas = Number(getConfigValue("PESO_PRUEBAS_RANKING_PCT", CONFIG_DEFAULT.PESO_PRUEBAS_RANKING_PCT)) || 50;
    const wEntrevista = Number(getConfigValue("PESO_ENTREVISTA_RANKING_PCT", CONFIG_DEFAULT.PESO_ENTREVISTA_RANKING_PCT)) || 20;
    const wBoletines = Number(getConfigValue("PESO_BOLETINES_RANKING_PCT", CONFIG_DEFAULT.PESO_BOLETINES_RANKING_PCT)) || 20;
    const wPrioridad = Number(getConfigValue("PESO_PRIORIDAD_RANKING_PCT", CONFIG_DEFAULT.PESO_PRIORIDAD_RANKING_PCT)) || 10;
    const sumaPesos = (wPruebas + wEntrevista + wBoletines + wPrioridad) || 100;
    const pruebasActivas = Number(getConfigValue("CANTIDAD_PRUEBAS_ACTIVAS", CONFIG_DEFAULT.CANTIDAD_PRUEBAS_ACTIVAS)) || 3;

    // Obtener postulaciones base
    let postulaciones = obtenerRegistrosInterno();

    // Filtrar por nivel y curso
    if (nivelFiltro && nivelFiltro !== "TODOS") {
      postulaciones = postulaciones.filter(function(p) { return String(p.nivel || "").toUpperCase() === String(nivelFiltro).toUpperCase(); });
    }
    if (cursoFiltro && cursoFiltro !== "TODOS") {
      postulaciones = postulaciones.filter(function(p) { return String(p.cursoPostulado || p.cursoAsignado || "").toLowerCase() === String(cursoFiltro).toLowerCase(); });
    }

    // Filtrar por RBAC si no es Superadmin o Admin
    const roles = usuario.roles || [usuario.rol];
    const esSuperOAdmin = roles.indexOf(ROLES.SUPERADMIN) !== -1 || roles.indexOf(ROLES.ADMIN) !== -1;
    if (!esSuperOAdmin && Array.isArray(usuario.niveles) && usuario.niveles.length > 0) {
      postulaciones = postulaciones.filter(function(p) {
        return !p.nivel || usuarioTieneAccesoANivel(usuario, p.nivel);
      });
    }

    // Obtener cupos disponibles por curso
    const cursos = obtenerCursosInterno();
    const mapaCupos = {};
    cursos.forEach(function(c) {
      const nombreCurso = String(c.curso || c.nombre || "").trim();
      if (nombreCurso) {
        const disponibles = Math.max((c.cupoMaximo || 0) - (c.confirmadosActuales || 0), 0);
        mapaCupos[nombreCurso.toLowerCase()] = (mapaCupos[nombreCurso.toLowerCase()] || 0) + disponibles;
      }
    });

    const postulantesEvaluados = postulaciones.map(function(p) {
      // 1. Sub-puntaje de Pruebas Diagnósticas (0 a 100)
      const pts = p.pruebaPuntajes || [];
      const validos = [];
      for (let i = 0; i < pruebasActivas; i++) {
        const num = parseFloat(pts[i]);
        if (!isNaN(num)) validos.push(num);
      }
      let tienePrueba = false;
      let scorePruebas = 0;
      if (validos.length > 0) {
        scorePruebas = validos.reduce(function(a, b) { return a + b; }, 0) / validos.length;
        tienePrueba = true;
      } else if (p.pruebaResultado === "APROBADO") {
        scorePruebas = 85;
        tienePrueba = true;
      } else if (p.pruebaResultado === "NO_APROBADO") {
        scorePruebas = 40;
        tienePrueba = true;
      }

      // 2. Sub-puntaje de Entrevista Familiar (0 a 100)
      let tieneEntrevista = false;
      let scoreEntrevista = 0;
      const numEnt = parseFloat(p.entrevistaPuntaje);
      if (!isNaN(numEnt)) {
        scoreEntrevista = numEnt;
        tieneEntrevista = true;
      } else if (p.entrevistaResultado === "APROBADO") {
        scoreEntrevista = 85;
        tieneEntrevista = true;
      } else if (p.entrevistaResultado === "NO_APROBADO") {
        scoreEntrevista = 40;
        tieneEntrevista = true;
      }

      // 3. Sub-puntaje de Historial de Boletines (0 a 100)
      let tieneBoletines = false;
      let scoreBoletines = 0;
      if (p.analisisBoletinesJson) {
        try {
          const ab = JSON.parse(p.analisisBoletinesJson);
          if (ab.promedioHistoricoGlobal) {
            scoreBoletines = Number(ab.promedioHistoricoGlobal);
            tieneBoletines = true;
          } else if (ab.boletinPrevio && ab.boletinPrevio.promedioGeneral) {
            scoreBoletines = Number(ab.boletinPrevio.promedioGeneral);
            tieneBoletines = true;
          }
        } catch (e) {}
      }

      // 4. Sub-puntaje de Prioridades y Vínculos Institucionales (0 a 100)
      let scorePrioridad = 50;
      if (p.hermanosActivos > 0 || p.hermanosPostulando > 0) scorePrioridad += 30;
      if (p.prioridades && p.prioridades.esHijoTrabajador) scorePrioridad += 30;
      if (p.prioridades && p.prioridades.prioridadAval) scorePrioridad += 20;
      scorePrioridad = Math.min(100, scorePrioridad);

      const tieneEvaluacion = tienePrueba || tieneEntrevista || tieneBoletines;

      // 5. Cálculo del Puntaje Compuesto Multicriterio (PCA) adaptativo
      // Si no se cuenta con boletines previos, no se castiga con 0 ni se inventan notas: se promedia equitativamente sobre lo evaluado
      let puntajeCompuesto = 0;
      if (tieneEvaluacion) {
        let sumaPonderada = 0;
        let sumaPesosEfectivos = 0;

        if (tienePrueba) {
          sumaPonderada += (scorePruebas * wPruebas);
          sumaPesosEfectivos += wPruebas;
        }
        if (tieneEntrevista) {
          sumaPonderada += (scoreEntrevista * wEntrevista);
          sumaPesosEfectivos += wEntrevista;
        }
        if (tieneBoletines) {
          sumaPonderada += (scoreBoletines * wBoletines);
          sumaPesosEfectivos += wBoletines;
        }

        if (sumaPesosEfectivos > 0) {
          sumaPonderada += (scorePrioridad * wPrioridad);
          sumaPesosEfectivos += wPrioridad;
          puntajeCompuesto = Math.round((sumaPonderada / sumaPesosEfectivos) * 10) / 10;
        }
      }

      return {
        codigo: p.codigo,
        nombre: (p.apellidoPat ? p.apellidoPat + " " : "") + (p.apellidoMat ? p.apellidoMat + " " : "") + p.nombre,
        curso: p.cursoPostulado || p.cursoAsignado || "",
        nivel: p.nivel || "",
        scorePruebas: tienePrueba ? Math.round(scorePruebas * 10) / 10 : null,
        scoreEntrevista: tieneEntrevista ? Math.round(scoreEntrevista * 10) / 10 : null,
        scoreBoletines: tieneBoletines ? Math.round(scoreBoletines * 10) / 10 : null,
        scorePrioridad: scorePrioridad,
        puntajeCompuesto: puntajeCompuesto,
        tieneEvaluacion: tieneEvaluacion,
        estadoProceso: p.estadoProceso,
        decisionFinal: p.decisionFinal,
        hermanosCount: (p.hermanosActivos || 0) + (p.hermanosPostulando || 0),
        esHijoPersonal: Boolean(p.prioridades && p.prioridades.esHijoTrabajador)
      };
    });

    // Separar cohorte evaluada de postulantes pendientes de evaluación
    const evaluados = postulantesEvaluados.filter(function(p) { return p.tieneEvaluacion; });
    const pendientes = postulantesEvaluados.filter(function(p) { return !p.tieneEvaluacion; });

    // Ordenar cohorte evaluada por PCA decreciente, desempatando por Pruebas y Entrevista
    evaluados.sort(function(a, b) {
      if (b.puntajeCompuesto !== a.puntajeCompuesto) return b.puntajeCompuesto - a.puntajeCompuesto;
      if ((b.scorePruebas || 0) !== (a.scorePruebas || 0)) return (b.scorePruebas || 0) - (a.scorePruebas || 0);
      return (b.scoreEntrevista || 0) - (a.scoreEntrevista || 0);
    });

    // Asignar posición de ranking empírico y percentil estrictamente sobre el tamaño muestral de evaluados (Neval)
    const Neval = evaluados.length;
    evaluados.forEach(function(item, idx) {
      const pos = idx + 1;
      item.posicion = pos;
      item.percentil = Neval > 0 ? Math.round(((Neval - pos + 1) / Neval) * 1000) / 10 : 100;

      const cursoKey = String(item.curso || "").toLowerCase();
      const cuposDisponibles = mapaCupos[cursoKey] !== undefined ? mapaCupos[cursoKey] : 25;

      if (pos <= cuposDisponibles) {
        item.estadoRanking = "DENTRO_DE_CUPO";
      } else if (pos <= cuposDisponibles + 5) {
        item.estadoRanking = "LISTA_ESPERA_PRIORITARIA";
      } else {
        item.estadoRanking = "FUERA_DE_CUPO";
      }
    });

    // Los postulantes pendientes no reciben percentil ni posición numérica hasta ser evaluados
    pendientes.forEach(function(item) {
      item.posicion = "—";
      item.percentil = null;
      item.estadoRanking = "PENDIENTE_EVALUACION";
    });

    const postulantesOrdenados = evaluados.concat(pendientes);

    // Si se solicita guardar en Google Sheets
    if (opciones && opciones.guardarEnHoja) {
      try {
        const sheet = getSheetPostulaciones();
        const map = mapearHeaders(sheet);
        const data = sheet.getDataRange().getValues();
        const posMap = {};
        postulantesOrdenados.forEach(function(p) { posMap[p.codigo] = p; });

        for (let r = 1; r < data.length; r++) {
          const cod = String(val(data[r], map, C.CODIGO) || "");
          if (posMap[cod]) {
            const rowNumber = r + 1;
            const up = {};
            up[C.PUNTAJE_COMPUESTO] = posMap[cod].tieneEvaluacion ? posMap[cod].puntajeCompuesto : "";
            up[C.RANKING_POSICION] = posMap[cod].tieneEvaluacion ? posMap[cod].posicion : "";
            actualizarFilaBatch(sheet, rowNumber, map, up);
          }
        }
      } catch (errSheet) {
        registrarError("", "guardarRankingEnHoja", errSheet);
      }
    }

    return {
      ok: true,
      total: postulantesOrdenados.length,
      ranking: postulantesOrdenados,
      pesos: {
        pruebas: wPruebas,
        entrevista: wEntrevista,
        boletines: wBoletines,
        prioridad: wPrioridad,
        pruebasActivas: pruebasActivas
      }
    };
  } catch (error) {
    registrarError("", "obtenerRankingPostulantes", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Exporta el ranking actual a un archivo CSV estructurado listo para Excel con UTF-8 BOM. */
function exportarRankingCSV(nivelFiltro, cursoFiltro) {
  try {
    const res = obtenerRankingPostulantes(nivelFiltro, cursoFiltro);
    if (!res.ok) throw new Error(res.mensaje);

    const headers = [
      "Posición", "Código", "Postulante", "Nivel", "Curso",
      "Puntaje Compuesto", "Percentil", "Pruebas Diagnósticas", "Entrevista Familiar",
      "Historial Boletines", "Prioridades", "Estado Ranking", "Decisión Final"
    ];

    const rows = res.ranking.map(function(p) {
      return [
        p.posicion != null ? p.posicion : "—",
        p.codigo,
        '"' + String(p.nombre || "").replace(/"/g, '""') + '"',
        p.nivel,
        '"' + String(p.curso || "").replace(/"/g, '""') + '"',
        p.tieneEvaluacion ? p.puntajeCompuesto : "--",
        p.percentil != null ? p.percentil + "%" : "--",
        p.scorePruebas != null ? p.scorePruebas : "--",
        p.scoreEntrevista != null ? p.scoreEntrevista : "--",
        p.scoreBoletines != null ? p.scoreBoletines : "--",
        p.scorePrioridad != null ? p.scorePrioridad : 0,
        p.estadoRanking,
        p.decisionFinal || "PENDIENTE"
      ].join(",");
    });

    // Incluir BOM UTF-8 (\uFEFF) para compatibilidad nativa con Excel
    const csvContent = "\uFEFF" + headers.join(",") + "\n" + rows.join("\n");
    const fileName = "Ranking_Admisiones_" + (nivelFiltro || "GENERAL") + "_" + Utilities.formatDate(new Date(), "GMT-4", "yyyyMMdd_HHmm") + ".csv";

    return {
      ok: true,
      fileName: fileName,
      csv: csvContent
    };
  } catch (error) {
    registrarError("", "exportarRankingCSV", error);
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Exporta los datos de los postulantes para integración con LMS y Sistemas de Información Escolar.
 * Soporta estándares de Moodle, Google Classroom, Microsoft Teams y ERP/SIS genérico.
 * 
 * @param {string} [nivelFiltro] Nivel a exportar.
 * @param {string} [cursoFiltro] Curso a exportar.
 * @param {string} [formatoLMS] "MOODLE" | "CLASSROOM" | "TEAMS" | "GENERICO".
 * @return {Object} { ok: boolean, formato: string, datos: Array }
 */
function exportarInteroperabilidadJSON(nivelFiltro, cursoFiltro, formatoLMS) {
  try {
    validarPermiso("VER_POSTULACIONES");
    const formato = String(formatoLMS || "MOODLE").toUpperCase();
    let regs = obtenerRegistrosInterno();

    if (nivelFiltro && nivelFiltro !== "TODOS") {
      regs = regs.filter(function(r) { return String(r.nivel || "").toUpperCase() === String(nivelFiltro).toUpperCase(); });
    }
    if (cursoFiltro && cursoFiltro !== "TODOS") {
      regs = regs.filter(function(r) { return String(r.cursoPostulado || r.cursoAsignado || "").toLowerCase() === String(cursoFiltro).toLowerCase(); });
    }

    let resultadoLMS = [];

    if (formato === "MOODLE") {
      resultadoLMS = regs.map(function(r) {
        return {
          username: String(r.codigo || "").toLowerCase(),
          firstname: r.nombre || "",
          lastname: (r.apellidoPat ? r.apellidoPat + " " : "") + (r.apellidoMat || ""),
          email: String(r.codigo || "").toLowerCase() + "@postulante.tu-colegio.edu.bo",
          course1: r.cursoAsignado || r.cursoPostulado || "",
          group1: r.paraleloAsignado || "A",
          role1: "student"
        };
      });
    } else if (formato === "CLASSROOM") {
      resultadoLMS = regs.map(function(r) {
        return {
          userId: String(r.codigo || "").toLowerCase() + "@postulante.tu-colegio.edu.bo",
          name: {
            givenName: r.nombre || "",
            familyName: (r.apellidoPat ? r.apellidoPat + " " : "") + (r.apellidoMat || "")
          },
          courseId: r.cursoAsignado || r.cursoPostulado || "",
          role: "STUDENT"
        };
      });
    } else if (formato === "TEAMS") {
      resultadoLMS = regs.map(function(r) {
        return {
          UserPrincipalName: String(r.codigo || "").toLowerCase() + "@postulante.tu-colegio.edu.bo",
          DisplayName: (r.apellidoPat ? r.apellidoPat + " " : "") + (r.apellidoMat ? r.apellidoMat + " " : "") + (r.nombre || ""),
          GivenName: r.nombre || "",
          Surname: r.apellidoPat || "",
          JobTitle: "Estudiante Postulante",
          Department: r.nivel || "Admisiones",
          MailNickname: String(r.codigo || "").toLowerCase()
        };
      });
    } else {
      resultadoLMS = regs.map(function(r) {
        return {
          codigo: r.codigo,
          nombreCompleto: (r.apellidoPat ? r.apellidoPat + " " : "") + (r.apellidoMat ? r.apellidoMat + " " : "") + (r.nombre || ""),
          nivel: r.nivel,
          curso: r.cursoAsignado || r.cursoPostulado,
          estado: r.estadoProceso,
          decisionFinal: r.decisionFinal,
          puntajeCompuesto: r.puntajeCompuesto || null,
          rankingPosicion: r.rankingPosicion || null
        };
      });
    }

    return {
      ok: true,
      formato: formato,
      total: resultadoLMS.length,
      datos: resultadoLMS
    };
  } catch (error) {
    registrarError("", "exportarInteroperabilidadJSON", error);
    return { ok: false, mensaje: error.message };
  }
}

/** Obtiene el expediente de un hermano postulante validando acceso por nivel. */
function obtenerDetalleHermano(codigoHermano) {
  return obtenerDetallePostulacion(codigoHermano);
}

// =================================================================================================
// 32. ESTADÍSTICAS DE USO Y ADOPCIÓN DE LA WEB APP
// =================================================================================================

/**
 * Agrega y analiza métricas operativas de uso de la Web App desde la hoja Historial y Usuarios.
 * Solo accesible para usuarios con permiso VER_PANEL_CONTROL (Superadmin).
 * 
 * @return {Object} Métricas de adopción, usuarios activos, actividad diaria y desglose funcional.
 */
function obtenerEstadisticasUsoWebAppInterno() {
  validarPermiso("VER_PANEL_CONTROL");
  try {
    const ss = getSpreadsheet();
    const sheet = ss.getSheetByName(HOJA_HISTORIAL);
    if (!sheet || sheet.getLastRow() < 2) {
      return {
        ok: true,
        totalEventos: 0,
        usuariosActivos: 0,
        eventosSemana: 0,
        eventosMes: 0,
        desgloseModulos: {},
        topUsuarios: [],
        actividadPorDia: {}
      };
    }
    const data = sheet.getDataRange().getValues();
    const headers = data.shift();
    const map = mapearHeadersArray(headers);

    const ahora = new Date();
    const hace7Dias = new Date(ahora.getTime() - 7 * 24 * 60 * 60 * 1000);
    const hace30Dias = new Date(ahora.getTime() - 30 * 24 * 60 * 60 * 1000);

    let eventosSemana = 0;
    let eventosMes = 0;
    const usuariosMap = {};
    const modulosMap = {};
    const actividadPorDia = {};

    data.forEach(function(row) {
      const fechaRaw = val(row, map, "Fecha");
      const usuarioRaw = String(val(row, map, "Usuario") || "sistema").trim().toLowerCase();
      const etapa = String(val(row, map, "Etapa") || "OTRO").trim().toUpperCase();
      const f = fechaRaw ? new Date(fechaRaw) : null;

      let modulo = "General";
      if (etapa.includes("PRUEBA")) modulo = "Evaluación Diagnóstica";
      else if (etapa.includes("ENTREVISTA")) modulo = "Entrevista Familiar";
      else if (etapa.includes("AGENDA") || etapa.includes("CITA")) modulo = "Agenda y Citas";
      else if (etapa.includes("DOC")) modulo = "Recepción Documentos";
      else if (etapa.includes("MATRICULA")) modulo = "Matrícula y Cobranza";
      else if (etapa.includes("VALORACION")) modulo = "Gabinete Psicopedagógico";
      else if (etapa.includes("COMITE") || etapa.includes("RECOMENDACION") || etapa.includes("DIRECCION")) modulo = "Decisión y Dirección";
      else if (etapa.includes("CONFIG") || etapa.includes("CATALOGO")) modulo = "Configuración";
      else if (etapa.includes("BOLETIN") || etapa.includes("IA")) modulo = "Analítica con IA";

      modulosMap[modulo] = (modulosMap[modulo] || 0) + 1;

      if (usuarioRaw && usuarioRaw !== "sistema") {
        if (!usuariosMap[usuarioRaw]) {
          usuariosMap[usuarioRaw] = { email: usuarioRaw, total: 0, ultimaFecha: f };
        }
        usuariosMap[usuarioRaw].total++;
        if (f && (!usuariosMap[usuarioRaw].ultimaFecha || f > usuariosMap[usuarioRaw].ultimaFecha)) {
          usuariosMap[usuarioRaw].ultimaFecha = f;
        }
      }

      if (f instanceof Date && !isNaN(f.getTime())) {
        if (f >= hace7Dias) eventosSemana++;
        if (f >= hace30Dias) eventosMes++;
        const diaClave = Utilities.formatDate(f, "GMT-4", "yyyy-MM-dd");
        actividadPorDia[diaClave] = (actividadPorDia[diaClave] || 0) + 1;
      }
    });

    const topUsuarios = Object.values(usuariosMap).sort(function(a, b) {
      return b.total - a.total;
    }).slice(0, 10).map(function(u) {
      return {
        email: u.email,
        total: u.total,
        ultimaActividad: u.ultimaFecha ? Utilities.formatDate(u.ultimaFecha, "GMT-4", "dd/MM/yyyy HH:mm") : "Reciente"
      };
    });

    return sanitizarParaCliente({
      ok: true,
      totalEventos: data.length,
      usuariosActivos: Object.keys(usuariosMap).length,
      eventosSemana: eventosSemana,
      eventosMes: eventosMes,
      desgloseModulos: modulosMap,
      topUsuarios: topUsuarios,
      actividadPorDia: actividadPorDia
    });
  } catch (err) {
    registrarError("", "obtenerEstadisticasUsoWebAppInterno", err);
    return { ok: false, mensaje: err.message };
  }
}

// =================================================================================================
// 33. HERRAMIENTA DE AUDITORÍA Y SALUD INTEGRAL DE LA HOJA DE CÁLCULO
// =================================================================================================

/**
 * Ejecuta una auditoría estructural, referencial y matemática profunda sobre todo el libro de cálculo.
 * Analiza estructura de hojas, integridad de postulaciones, consistencia de aforos y datos huérfanos.
 * 
 * @return {Object} Diagnóstico exhaustivo con score de salud (0-100), hallazgos y estado de hojas.
 */
function auditarHojaDeCalculoCompleta(forzar) {
  validarPermiso("AUDITAR_SISTEMA");
  if (!forzar) {
    const cacheado = cacheGet("salud_hoja_v3");
    if (cacheado && typeof cacheado === "object") return cacheado;
  }
  try {
    const ss = getSpreadsheet();
    const hallazgos = [];

    // 1. Auditoría de Hojas Requeridas
    const hojasRequeridas = [
      HOJA_POSTULACIONES, HOJA_CURSOS, HOJA_USUARIOS, HOJA_HISTORIAL, HOJA_ERRORES,
      HOJA_CONFIG, HOJA_VALORACIONES, HOJA_CATALOGOS, HOJA_DISPONIBILIDAD, HOJA_AGENDA
    ];
    const estadoHojas = {};

    hojasRequeridas.forEach(function(nombreHoja) {
      const h = ss.getSheetByName(nombreHoja);
      if (!h) {
        hallazgos.push({
          nivel: "ERROR",
          categoria: "ESTRUCTURA_HOJA",
          mensaje: "Falta la hoja requerida '" + nombreHoja + "'.",
          accionSugerida: "Ejecutar Inicializar Sistema para re-crear las hojas obligatorias."
        });
        estadoHojas[nombreHoja] = { existe: false, filas: 0, columnas: 0 };
      } else {
        estadoHojas[nombreHoja] = { existe: true, filas: h.getLastRow(), columnas: h.getLastColumn() };
      }
    });

    // 2. Auditoría de Columnas Canónicas en Hoja Postulaciones
    const hojaPost = ss.getSheetByName(HOJA_POSTULACIONES);
    let postulaciones = [];
    const codigosPostulacion = new Set();
    const codigosDuplicados = new Set();

    if (hojaPost && hojaPost.getLastRow() >= 1) {
      const mapPost = mapearHeaders(hojaPost);
      const columnasFaltantes = [];
      Object.keys(C).forEach(function(k) {
        const colNombre = C[k];
        if (mapPost[colNombre] === undefined) {
          columnasFaltantes.push(colNombre);
        }
      });
      if (columnasFaltantes.length > 0) {
        hallazgos.push({
          nivel: "WARN",
          categoria: "COLUMNAS_POSTULACIONES",
          mensaje: "Se detectaron " + columnasFaltantes.length + " columna(s) no indexadas en la hoja de postulaciones: " + columnasFaltantes.slice(0, 4).join(", ") + (columnasFaltantes.length > 4 ? "..." : "") + ".",
          accionSugerida: "Ejecutar Auto-reparar para migrar e insertar automáticamente las columnas faltantes."
        });
      }

      // 3. Auditoría de Registros de Postulantes
      postulaciones = obtenerRegistrosInterno();
      let postulantesSinCurso = 0;
      let postulantesSinCodigo = 0;

      postulaciones.forEach(function(p) {
        if (!p.codigo) {
          postulantesSinCodigo++;
        } else {
          if (codigosPostulacion.has(p.codigo)) {
            codigosDuplicados.add(p.codigo);
          }
          codigosPostulacion.add(p.codigo);
        }

        const estOcupaCupo = (p.estadoProceso === ESTADOS.APROBADO_CUPO_RESERVADO || p.estadoProceso === ESTADOS.MATRICULADO);
        if (estOcupaCupo && !p.cursoAsignado && !p.cursoPostulado) {
          postulantesSinCurso++;
        }
      });

      if (postulantesSinCodigo > 0) {
        hallazgos.push({
          nivel: "ERROR",
          categoria: "INTEGRIDAD_POSTULANTES",
          mensaje: "Existen " + postulantesSinCodigo + " postulante(s) sin código de seguimiento asignado.",
          accionSugerida: "Ejecutar Asignación de Códigos o verificar formulario."
        });
      }
      if (codigosDuplicados.size > 0) {
        hallazgos.push({
          nivel: "ERROR",
          categoria: "CODIGOS_DUPLICADOS",
          mensaje: "Se encontraron códigos duplicados en postulaciones: " + Array.from(codigosDuplicados).join(", ") + ".",
          accionSugerida: "Revisar manualmente las filas duplicadas en la hoja de postulaciones."
        });
      }
      if (postulantesSinCurso > 0) {
        hallazgos.push({
          nivel: "WARN",
          categoria: "POSTULANTES_SIN_CURSO",
          mensaje: postulantesSinCurso + " estudiante(s) con cupo aprobado o matriculado no tienen curso asignado.",
          accionSugerida: "Asignar curso definitivo desde el modal de Dirección."
        });
      }
    }

    // 4. Auditoría de Cursos y Balance de Aforos
    const hojaCursos = ss.getSheetByName(HOJA_CURSOS);
    if (hojaCursos && hojaCursos.getLastRow() >= 2) {
      const cursos = obtenerCursosInterno();
      const ocupacion = obtenerOcupacionCupos();
      let discrepanciasAforo = 0;
      let sobrecupos = 0;

      cursos.forEach(function(c) {
        const key = normalizarCurso(c.curso) + "|" + normalizarCurso(c.paralelo);
        const aprobadosCalculados = ocupacion.porParalelo[key] || 0;
        if (aprobadosCalculados !== (c.aprobadosPostulantes || 0)) {
          discrepanciasAforo++;
        }
        if ((c.confirmadosActuales + aprobadosCalculados) > c.cupoMaximo) {
          sobrecupos++;
        }
      });

      if (discrepanciasAforo > 0) {
        hallazgos.push({
          nivel: "WARN",
          categoria: "BALANCE_AFOROS",
          mensaje: "Se detectaron " + discrepanciasAforo + " paralelo(s) con desincronización entre la columna de vacantes y los postulantes reales.",
          accionSugerida: "Hacer clic en 'Auto-reparar e indexar aforos' para sincronizar atómicamente."
        });
      }
      if (sobrecupos > 0) {
        hallazgos.push({
          nivel: "ERROR",
          categoria: "SOBRECUPO_DETECTADO",
          mensaje: "Alerta crítica: " + sobrecupos + " aula(s) superan el cupo máximo institucional.",
          accionSugerida: "Revisar asignaciones o ampliar cupo máximo desde la gestión de cursos."
        });
      }
    }

    // 5. Auditoría de Hoja de Valoraciones (Datos Huérfanos)
    const hojaVal = ss.getSheetByName(HOJA_VALORACIONES);
    if (hojaVal && hojaVal.getLastRow() >= 2) {
      const dataVal = hojaVal.getDataRange().getValues();
      let valoracionesHuerfanas = 0;
      for (let v = 1; v < dataVal.length; v++) {
        const cVal = String(dataVal[v][0] || "").trim();
        if (cVal && !codigosPostulacion.has(cVal)) {
          valoracionesHuerfanas++;
        }
      }
      if (valoracionesHuerfanas > 0) {
        hallazgos.push({
          nivel: "INFO",
          categoria: "DATOS_HUERFANOS",
          mensaje: valoracionesHuerfanas + " valoración(es) psicológica(s) hacen referencia a códigos que no existen en postulaciones.",
          accionSugerida: "Verificar si corresponden a postulaciones eliminadas."
        });
      }
    }

    // 6. Auditoría de Usuarios
    const hojaUsers = ss.getSheetByName(HOJA_USUARIOS);
    if (hojaUsers && hojaUsers.getLastRow() >= 2) {
      const dataUsers = hojaUsers.getDataRange().getValues();
      const emailsVistos = new Set();
      let emailsDuplicados = 0;
      for (let u = 1; u < dataUsers.length; u++) {
        const em = String(dataUsers[u][0] || "").trim().toLowerCase();
        if (em) {
          if (emailsVistos.has(em)) emailsDuplicados++;
          emailsVistos.add(em);
        }
      }
      if (emailsDuplicados > 0) {
        hallazgos.push({
          nivel: "WARN",
          categoria: "USUARIOS_DUPLICADOS",
          mensaje: "Se encontraron " + emailsDuplicados + " cuenta(s) duplicada(s) en la hoja Usuarios.",
          accionSugerida: "Consolidar roles en una sola fila por correo desde Gestión de Usuarios."
        });
      }
    }

    // Cálculo del Índice de Salud del Libro (0 - 100)
    let score = 100;
    hallazgos.forEach(function(h) {
      if (h.nivel === "ERROR") score -= 25;
      else if (h.nivel === "WARN") score -= 10;
      else if (h.nivel === "INFO") score -= 2;
    });
    score = Math.max(0, Math.min(100, score));

    const resAuditoria = sanitizarParaCliente({
      ok: true,
      scoreSalud: score,
      estadoSalud: score >= 90 ? "ÓPTIMO" : (score >= 70 ? "BUENO" : (score >= 50 ? "REQUIERE_ATENCIÓN" : "CRÍTICO")),
      totalHallazgos: hallazgos.length,
      erroresCriticos: hallazgos.filter(function(h) { return h.nivel === "ERROR"; }).length,
      advertencias: hallazgos.filter(function(h) { return h.nivel === "WARN"; }).length,
      informativos: hallazgos.filter(function(h) { return h.nivel === "INFO"; }).length,
      hallazgos: hallazgos,
      estadoHojas: estadoHojas,
      fechaAuditoria: Utilities.formatDate(new Date(), "GMT-4", "dd/MM/yyyy HH:mm:ss")
    });
    cacheSet("salud_hoja_v3", resAuditoria, 300);
    return resAuditoria;
  } catch (error) {
    registrarError("", "auditarHojaDeCalculoCompleta", error);
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Repara automáticamente inconsistencias estructurales detectadas en la auditoría.
 * 
 * @return {Object} Resumen de acciones de saneamiento aplicadas.
 */
function repararInconsistenciasHoja() {
  validarPermiso("AUDITAR_SISTEMA");
  cacheRemove("salud_hoja_v3");
  try {
    const acciones = [];
    const ss = getSpreadsheet();

    // 1. Asegurar existencia de las 10 hojas canónicas del sistema
    const hojasRequeridas = [
      { nombre: HOJA_POSTULACIONES, fn: function() { asegurarColumnasPostulaciones(); } },
      { nombre: HOJA_CURSOS, fn: function() { asegurarColumnasCursos(); } },
      { nombre: HOJA_USUARIOS, fn: function() { asegurarColumnasUsuarios(); } },
      { nombre: HOJA_HISTORIAL, fn: function() { getOrCreateSheet(HOJA_HISTORIAL, ["Fecha", "Usuario", "Código", "Etapa", "Estado anterior", "Estado nuevo", "Detalle"]); } },
      { nombre: HOJA_ERRORES, fn: function() { getOrCreateSheet(HOJA_ERRORES, ["Fecha", "Usuario", "Código", "Función", "Mensaje", "Stack"]); } },
      { nombre: HOJA_CONFIG, fn: function() { getOrCreateSheet(HOJA_CONFIG, ["Clave", "Valor"]); } },
      { nombre: HOJA_VALORACIONES, fn: function() { getOrCreateSheet(HOJA_VALORACIONES, ["Fecha", "Usuario", "Código", "Conclusión Oficial", "Compromisos Formativos", "Valoración Psicológica", "Valoración Psicopedagógica", "Observación Confidencial"]); } },
      { nombre: HOJA_CATALOGOS, fn: function() { obtenerCatalogos(); } },
      { nombre: HOJA_DISPONIBILIDAD, fn: function() { getOrCreateSheet(HOJA_DISPONIBILIDAD, COLUMNAS_DISPONIBILIDAD); } },
      { nombre: HOJA_AGENDA, fn: function() { getOrCreateSheet(HOJA_AGENDA, COLUMNAS_AGENDA); } }
    ];

    hojasRequeridas.forEach(function(item) {
      const h = ss.getSheetByName(item.nombre);
      if (!h) {
        item.fn();
        acciones.push("Hoja requerida '" + item.nombre + "' creada e inicializada.");
      }
    });

    // 2. Asegurar columnas de postulaciones
    asegurarColumnasPostulaciones();
    acciones.push("Columnas canónicas de Postulaciones verificadas e indexadas.");

    // 3. Asegurar columnas de cursos
    asegurarColumnasCursos();
    acciones.push("Estructura de Cursos y Paralelos saneada.");

    // 4. Asegurar columnas de usuarios
    asegurarColumnasUsuarios();
    acciones.push("Columna de jurisdicción de Niveles en Usuarios asegurada.");

    // 5. Recálculo atómico de aforos y vacantes
    const resCupos = recalcularCupos();
    if (resCupos && resCupos.ok) {
      acciones.push("Aforos, confirmados y vacantes recalculados atómicamente en todos los cursos.");
    }

    // 6. Invalidar cachés
    cacheRemove("cursos_v3");
    cacheRemove("config");
    cacheRemove("usuarios");

    registrarHistorial("SISTEMA", "AUDITORIA_REPARACION", "Auto-reparación de hoja ejecutada con éxito: " + acciones.length + " operaciones.", "", "");

    return {
      ok: true,
      mensaje: "Saneamiento y auto-reparación completados exitosamente (" + acciones.length + " operaciones ejecutadas).",
      accionesAplicadas: acciones
    };
  } catch (error) {
    registrarError("", "repararInconsistenciasHoja", error);
    return { ok: false, mensaje: error.message };
  }
}

/**
 * Promueve a los postulantes seleccionados mediante el Sorteo de Lista de Espera.
 * Reserva cupo para cada postulante en su curso correspondiente y audita el sorteo.
 * 
 * @param {Array<string>} codigosSeleccionados Lista de códigos seleccionados (ganadores del sorteo).
 * @param {string} [curso] Curso filtrado o vacío si es multilingüe/multicurso.
 * @param {string} [motivo] Descripción o detalle del sorteo.
 * @return {Object} { ok: boolean, mensaje: string, promovidos: Array, errores: Array }
 */
function ejecutarSorteoListaEspera(codigosSeleccionados, curso, motivo) {
  let usuario;
  try {
    usuario = validarPermiso("REGISTRAR_DECISION"); // Dirección o Superadmin/Admin
  } catch (e) {
    return { ok: false, mensaje: e.message };
  }

  if (!Array.isArray(codigosSeleccionados) || codigosSeleccionados.length === 0) {
    return { ok: false, mensaje: "No se seleccionaron postulantes para adjudicar por sorteo." };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    return { ok: false, mensaje: "El sistema está ocupado procesando otra transacción. Por favor reintente." };
  }

  try {
    const promovidos = [];
    const errores = [];

    codigosSeleccionados.forEach(function(cod) {
      try {
        const codigo = String(cod).trim().toUpperCase();
        const ctx = getFilaPorCodigo(codigo);
        const estadoAnterior = ctx.get(C.ESTADO);
        const cursoPost = curso || ctx.get(C.CURSO_ASIGNADO) || obtenerCursoPostuladoPorCtx(ctx) || "";
        const estadoNuevo = ESTADOS.APROBADO_CUPO_RESERVADO;

        const updates = {};
        if (cursoPost) updates[C.CURSO_ASIGNADO] = cursoPost;
        updates[C.DECISION_FINAL] = DECISIONES.APROBADO;
        updates[C.MOTIVO_DECISION] = "SORTEO_LISTA_ESPERA";
        updates[C.DIRECCION_DECISION] = "APROBADO";
        updates[C.DIRECCION_FECHA] = new Date();
        updates[C.DIRECCION_OBS] = "Vacante adjudicada por sorteo aleatorio de Lista de Espera" + (motivo ? ": " + motivo : "");
        updates[C.DIRECCION_USUARIO] = usuario.email;
        updates[C.ESTADO] = estadoNuevo;

        actualizarFilaBatch(ctx.sheet, ctx.row, ctx.mapa, updates);

        registrarHistorial(
          codigo, "SORTEO_LISTA_ESPERA",
          "Adjudicado por sorteo de Lista de Espera en " + cursoPost + ". | " + (motivo || "Sorteo de vacantes") + " | Usuario: " + usuario.email,
          estadoAnterior, estadoNuevo
        );

        // NOTA: el correo de aprobación ya NO se envía automáticamente desde el sorteo.
        // El frontend preguntará al usuario antes de enviarlo.

        promovidos.push(codigo);
      } catch (err) {
        errores.push({ codigo: cod, error: err.message });
      }
    });

    try { CacheService.getScriptCache().remove("admisiones_cursos"); } catch (e) {}
    try { recalcularCupos(); } catch (e) {}
    SpreadsheetApp.flush();

    return {
      ok: true,
      mensaje: "Se promovieron exitosamente " + promovidos.length + " postulante(s) por sorteo." + (errores.length ? " (" + errores.length + " con error)" : ""),
      promovidos: promovidos,
      errores: errores
    };
  } catch (error) {
    registrarError("", "ejecutarSorteoListaEspera", error);
    return { ok: false, mensaje: error.message };
  } finally {
    lock.releaseLock();
  }
}

// =================================================================================================
// 31B. ENVÍO MANUAL DE CORREO DE APROBACIÓN (requiere confirmación explícita del usuario)
// =================================================================================================

/**
 * Envía el correo de aprobación a la familia de uno o varios postulantes.
 * Este endpoint NO se llama automáticamente: el frontend pregunta primero al usuario
 * antes de invocar esta función, evitando envíos accidentales.
 *
 * @param {string|string[]} codigosParam - Un código o un array de códigos de postulantes APROBADOS.
 * @returns {{ ok: boolean, enviados: number, errores: Array }}
 */
function webApp_EnviarCorreoAprobacionManual(codigosParam) {
  try {
    const usuario = obtenerUsuarioActualPorCorreo();
    if (!usuario || (!usuario.esSuperadmin && !usuario.esAdmin && !usuario.esDirection)) {
      return { ok: false, mensaje: "No tiene permiso para enviar correos de aprobación." };
    }

    const codigos = Array.isArray(codigosParam)
      ? codigosParam.map(function(c){ return String(c).trim().toUpperCase(); }).filter(Boolean)
      : [String(codigosParam).trim().toUpperCase()];

    if (!codigos.length) return { ok: false, mensaje: "No se especificó ningún postulante." };

    const enviados = [];
    const errores  = [];

    codigos.forEach(function(codigo) {
      try {
        const ctx = getFilaPorCodigo(codigo);
        const decision = String(ctx.get(C.DECISION_FINAL) || "").toUpperCase();
        if (decision !== DECISIONES.APROBADO) {
          errores.push({ codigo: codigo, error: "El postulante no tiene decisión APROBADO (actual: " + decision + ")." });
          return;
        }
        const cursoTexto = ctx.get(C.CURSO_ASIGNADO) || ctx.get(C.PARALELO_ASIGNADO) || "";
        enviarCorreoAprobacion(ctx, cursoTexto);
        registrarHistorial(codigo, "CORREO_APROBACION_MANUAL",
          "Correo de aprobación enviado manualmente por: " + usuario.email,
          null, null);
        enviados.push(codigo);
      } catch (err) {
        errores.push({ codigo: codigo, error: err.message });
      }
    });

    return {
      ok: enviados.length > 0,
      mensaje: enviados.length
        ? "Correo de aprobación enviado a " + enviados.length + " familia(s)." + (errores.length ? " (" + errores.length + " con error)" : "")
        : "No se pudo enviar ningún correo: " + (errores[0] ? errores[0].error : "error desconocido"),
      enviados: enviados,
      errores:  errores
    };
  } catch (error) {
    registrarError("", "webApp_EnviarCorreoAprobacionManual", error);
    return { ok: false, mensaje: error.message };
  }
}

// =================================================================================================
// 32. HERRAMIENTA INTELIGENTE DE DETECCIÓN Y COLOREADO DE DUPLICADOS EN GOOGLE SHEETS
// =================================================================================================

/**
 * Identifica inscripciones repetidas o muy similares (por CI, nombres/apellidos, teléfonos o correos familiares)
 * y las agrupa aplicando fondos de colores pastel distintivos por cada grupo de duplicados en una sola pasada en lote.
 */
function detectarYColorearDuplicadosHoja() {
  const ss = getSpreadsheet();
  if (!ss) throw new Error("No hay libro de cálculo vinculado.");
  const sheet = getOrCreateSheet(HOJA_POSTULACIONES, []);
  const data = sheet.getDataRange().getValues();
  if (data.length < 3) {
    return { ok: true, mensaje: "No hay suficientes postulaciones para analizar duplicados.", grupos: 0, duplicados: 0 };
  }

  const headers = data[0];
  const map = mapearHeadersArray(headers);

  // Paleta armónica de 10 colores pastel para distinguir grupos
  const PALETA_DUPLICADOS = [
    "#FFF2CC", // Amarillo suave
    "#D9EAD3", // Verde menta suave
    "#C9DAF8", // Azul cielo suave
    "#FCE5CD", // Melocotón suave
    "#D9D2E9", // Lavanda suave
    "#EAD1DC", // Rosa pastel suave
    "#D0E0E3", // Cian suave
    "#F4CCCC", // Coral suave
    "#E6B8AF", // Terracota suave
    "#B6D7A8"  // Pistacho suave
  ];

  function normTexto(t) {
    return String(t || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function limpiarSoloAlfanumerico(t) {
    return normTexto(t).replace(/[^a-z0-9]/g, "");
  }

  function limpiarSoloDigitos(t) {
    return String(t || "").replace(/[^\d]/g, "");
  }

  // Pre-procesar registros para comparación eficiente
  const registros = [];
  for (let r = 1; r < data.length; r++) {
    const row = data[r];
    const cod = String(val(row, map, C.CODIGO) || "").trim();
    const ciEstRaw = String(val(row, map, C.CI_ESTUDIANTE) || "").trim();
    const ciEst = limpiarSoloAlfanumerico(ciEstRaw);

    const nombres = String(val(row, map, C.NOMBRES) || "").trim();
    const apPat = String(val(row, map, C.APELLIDO_PATERNO) || "").trim();
    const apMat = String(val(row, map, C.APELLIDO_MATERNO) || "").trim();

    const nNorm = normTexto(nombres);
    const pNorm = normTexto(apPat);
    const mNorm = normTexto(apMat);
    const nombreCompletoNorm = limpiarSoloAlfanumerico(nombres + " " + apPat + " " + apMat);

    const fechaNac = String(val(row, map, C.FECHA_NACIMIENTO) || "").trim();
    const telP = limpiarSoloDigitos(val(row, map, C.CELULAR_PADRE));
    const telM = limpiarSoloDigitos(val(row, map, C.CELULAR_MADRE));
    const corGen = normTexto(val(row, map, C.CORREO_GENERAL));
    const corP = normTexto(val(row, map, C.CORREO_PADRE));
    const corM = normTexto(val(row, map, C.CORREO_MADRE));

    registros.push({
      rowIndex: r, // 0-based index en data (fila real en hoja = r + 1)
      codigo: cod,
      ci: ciEst,
      ciValido: ciEst.length >= 5 && !/^(0+|sn|sinci|s\/n)$/i.test(ciEst),
      nombres: nombres,
      apPat: apPat,
      apMat: apMat,
      nNorm: nNorm,
      pNorm: pNorm,
      mNorm: mNorm,
      nombreCompleto: [nombres, apPat, apMat].filter(Boolean).join(" "),
      nombreCompletoNorm: nombreCompletoNorm,
      fechaNac: fechaNac,
      telefonos: [telP, telM].filter(t => t.length >= 7),
      correos: [corGen, corP, corM].filter(c => c.includes("@"))
    });
  }

  // Estructura Disjoint Set (Union-Find) para agrupar postulantes conectados
  const parent = [];
  for (let i = 0; i < registros.length; i++) parent[i] = i;

  function find(i) {
    if (parent[i] === i) return i;
    parent[i] = find(parent[i]);
    return parent[i];
  }

  function union(i, j) {
    const rootI = find(i);
    const rootJ = find(j);
    if (rootI !== rootJ) {
      parent[rootI] = rootJ;
    }
  }

  for (let i = 0; i < registros.length; i++) {
    const a = registros[i];
    for (let j = i + 1; j < registros.length; j++) {
      const b = registros[j];
      let esDuplicado = false;

      // 1. Mismo CI no vacío
      if (a.ciValido && b.ciValido && a.ci === b.ci) {
        esDuplicado = true;
      }
      // 2. Mismo nombre completo idéntico (al menos 8 caracteres)
      else if (a.nombreCompletoNorm.length >= 8 && a.nombreCompletoNorm === b.nombreCompletoNorm) {
        esDuplicado = true;
      }
      // 3. Mismo primer nombre y apellido paterno + (mismo teléfono O mismo correo O misma fecha de nacimiento)
      else if (a.nNorm.length >= 3 && a.pNorm.length >= 3 && a.nNorm === b.nNorm && a.pNorm === b.pNorm) {
        const comparteTel = a.telefonos.some(t => b.telefonos.includes(t));
        const comparteCorreo = a.correos.some(c => b.correos.includes(c));
        const comparteFecha = a.fechaNac && b.fechaNac && a.fechaNac === b.fechaNac;

        if (comparteTel || comparteCorreo || comparteFecha) {
          esDuplicado = true;
        }
      }

      if (esDuplicado) {
        union(i, j);
      }
    }
  }

  // Agrupar por raíz
  const gruposMap = {};
  for (let i = 0; i < registros.length; i++) {
    const root = find(i);
    if (!gruposMap[root]) gruposMap[root] = [];
    gruposMap[root].push(registros[i]);
  }

  // Filtrar solo grupos con 2 o más registros
  const grupos = Object.values(gruposMap).filter(g => g.length >= 2);
  grupos.sort((g1, g2) => g1[0].rowIndex - g2[0].rowIndex);

  const lastRow = data.length;
  const lastCol = sheet.getLastColumn();
  const range = sheet.getRange(2, 1, lastRow - 1, lastCol);
  const backgrounds = range.getBackgrounds();
  const notes = range.getNotes();

  // Reset de colores de duplicados previos y notas
  for (let r = 0; r < backgrounds.length; r++) {
    for (let c = 0; c < backgrounds[r].length; c++) {
      if (backgrounds[r][c] && PALETA_DUPLICADOS.includes(String(backgrounds[r][c]).toUpperCase())) {
        backgrounds[r][c] = null;
      }
    }
    for (let c = 0; c < Math.min(notes[r].length, 3); c++) {
      if (notes[r][c] && notes[r][c].includes("[Duplicado Grupo")) {
        notes[r][c] = "";
      }
    }
  }

  let totalDuplicados = 0;
  const resumenGrupos = [];

  grupos.forEach(function(grupo, gIdx) {
    const color = PALETA_DUPLICADOS[gIdx % PALETA_DUPLICADOS.length];
    const filasTexto = grupo.map(item => "Fila " + (item.rowIndex + 1) + " (" + (item.codigo || item.nombreCompleto) + ")").join(", ");
    resumenGrupos.push({
      grupo: gIdx + 1,
      color: color,
      cantidad: grupo.length,
      postulantes: grupo.map(item => item.codigo || item.nombreCompleto),
      filas: grupo.map(item => item.rowIndex + 1)
    });

    grupo.forEach(function(item) {
      totalDuplicados++;
      const rowOffset = item.rowIndex - 1; // 0-based in range
      for (let c = 0; c < lastCol; c++) {
        backgrounds[rowOffset][c] = color;
      }
      const colCodIdx = map[C.CODIGO] !== undefined ? map[C.CODIGO] : 1;
      notes[rowOffset][colCodIdx] = "⚠️ [Duplicado Grupo " + (gIdx + 1) + "]\nCoincide con: " + filasTexto;
    });
  });

  range.setBackgrounds(backgrounds);
  range.setNotes(notes);

  const msj = grupos.length > 0
    ? "Se encontraron " + grupos.length + " grupos de duplicados (" + totalDuplicados + " registros en total). Filas coloreadas por grupo."
    : "¡Excelente! No se detectaron registros duplicados en la hoja de postulaciones.";

  return {
    ok: true,
    mensaje: msj,
    grupos: grupos.length,
    duplicados: totalDuplicados,
    detalle: resumenGrupos
  };
}

/**
 * Limpia todos los colores de duplicados y notas asociadas en la hoja de Postulaciones.
 */
function limpiarColoresDuplicadosHoja() {
  const ss = getSpreadsheet();
  if (!ss) throw new Error("No hay libro de cálculo vinculado.");
  const sheet = getOrCreateSheet(HOJA_POSTULACIONES, []);
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow > 1) {
    const range = sheet.getRange(2, 1, lastRow - 1, lastCol);
    const backgrounds = range.getBackgrounds();
    const notes = range.getNotes();

    const PALETA_DUPLICADOS = [
      "#FFF2CC", "#D9EAD3", "#C9DAF8", "#FCE5CD", "#D9D2E9",
      "#EAD1DC", "#D0E0E3", "#F4CCCC", "#E6B8AF", "#B6D7A8"
    ];

    for (let r = 0; r < backgrounds.length; r++) {
      for (let c = 0; c < backgrounds[r].length; c++) {
        if (backgrounds[r][c] && PALETA_DUPLICADOS.includes(String(backgrounds[r][c]).toUpperCase())) {
          backgrounds[r][c] = null;
        }
      }
      for (let c = 0; c < Math.min(notes[r].length, 3); c++) {
        if (notes[r][c] && notes[r][c].includes("[Duplicado Grupo")) {
          notes[r][c] = "";
        }
      }
    }
    range.setBackgrounds(backgrounds);
    range.setNotes(notes);
  }
  return { ok: true, mensaje: "Colores y notas de duplicados eliminados correctamente en la hoja de cálculo." };
}

// =================================================================================================
// FIN DE 04_Proceso.gs — PARTE B
// =================================================================================================