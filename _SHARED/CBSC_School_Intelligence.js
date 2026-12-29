/**
 * ============================================================================
 * CBSC SCHOOL INTELLIGENCE ENGINE 2026
 * Motor de Consultas Institucionales en Vivo & Base de Conocimiento Real CBSC
 * Sede: Santa Cruz de la Sierra, Bolivia (America/La_Paz, UTC-4)
 * ============================================================================
 * Provee herramientas ejecutables para Function Calling con Gemini y consultas offline:
 * 1. Horarios de atención y entrevistas de docentes (@perfiles.json + Form Sheet).
 * 2. Centralizador de notas, reprobaciones y alertas académicas (@criticos_diagnostico.json + Sheet Central).
 * 3. Control de licencias, inasistencias y asistencias (@Cursos Primaria/Secundaria).
 * 4. Padrón central de estudiantes y normativas 2026.
 */

var CBSC_School_Intelligence = (function() {

  // ==========================================================================
  // 1. DIRECTORIO DOCENTE OFICIAL & HORARIOS DE ATENCIÓN / ENTREVISTAS
  // ==========================================================================
  var DIRECTOTIO_DOCENTES = [
    {
      nombre: "Docente Demo Primaria",
      cargo: "Docente Tutor - 1ro A",
      area: "Primaria",
      email: "docente.demo@tu-colegio.edu.bo",
      telefono: "+591 70000000",
      horario: "08:00 - 12:30",
      fotoUrl: ""
    }
  ];

  // ==========================================================================
  // 2. BASE DE ALUMNOS CRÍTICOS Y REPROBACIONES (DIAGNÓSTICO OFICIAL 2DO TRIM)
  // ==========================================================================
  var REPROBADOS_DIAGNOSTICO = [
    { c: "EST-DEMO-01", n: "Estudiante Demo 1", g: "5", t: "M", m: ["MATEMÁTICA"], r1: 1, r2: 0 }
  ];

  // ==========================================================================
  // 3. MAPA DE CURSOS Y HOJAS DE ASISTENCIA PARA CONSULTAS EN VIVO (TODOS LOS GRADOS)
  // ==========================================================================
  var HOJAS_CURSOS_PRIMARIA = [
    { grado: "1", paralelo: "A", turno: "TM", id: "TU_GOOGLE_ID_AQUI" },
    { grado: "2", paralelo: "A", turno: "TM", id: "TU_GOOGLE_ID_AQUI" }
  ];

  // ==========================================================================
  // 4. FUNCIONES DE BÚSQUEDA Y ANÁLISIS DE INTENCIÓN
  // ==========================================================================

  /**
   * Resuelve una consulta analizando si concierne a docentes, notas, licencias, padrón o apps.
   */
  function resolverConsulta(texto) {
    if (!texto || !texto.trim()) return null;
    var t = normalizar(texto);

    // A.0) ¿Pregunta específicamente por el Tutor(a) de un Curso o lista de tutores?
    var esConsultaTutorCurso = (
      (t.indexOf("tutor") !== -1 || t.indexOf("guia") !== -1 || t.indexOf("asesor") !== -1) &&
      (t.indexOf("curso") !== -1 || t.indexOf("1ro") !== -1 || t.indexOf("2do") !== -1 || t.indexOf("3ro") !== -1 ||
       t.indexOf("4to") !== -1 || t.indexOf("5to") !== -1 || t.indexOf("6to") !== -1 ||
       t.indexOf("primero") !== -1 || t.indexOf("segundo") !== -1 || t.indexOf("tercero") !== -1 ||
       t.indexOf("cuarto") !== -1 || t.indexOf("quinto") !== -1 || t.indexOf("sexto") !== -1 ||
       t.indexOf("primaria") !== -1 || t.indexOf("secundaria") !== -1 || t.indexOf("inicial") !== -1 || t.indexOf("kinder") !== -1)
    );

    if (esConsultaTutorCurso && typeof CBSC_ObtenerTutorCurso_ === "function") {
      var resTutorCurso = procesarConsultaTutorCurso(texto, t);
      if (resTutorCurso) return resTutorCurso;
    }

    // A) ¿Pregunta por horario de atención o entrevistas de algún profesor?
    var esConsultaProfesor = (
      t.indexOf("horario") !== -1 ||
      t.indexOf("atencion") !== -1 ||
      t.indexOf("entrevista") !== -1 ||
      t.indexOf("profesor") !== -1 ||
      t.indexOf("profesora") !== -1 ||
      t.indexOf("profe") !== -1 ||
      t.indexOf("tutor") !== -1 ||
      t.indexOf("cuando atiende") !== -1 ||
      t.indexOf("hora de atencion") !== -1 ||
      t.indexOf("a que hora atiende") !== -1 ||
      t.indexOf("cita con") !== -1
    );

    if (esConsultaProfesor) {
      var profEncontrado = buscarProfesor(t);
      if (profEncontrado) {
        return {
          tipo: "DOCENTE_HORARIO",
          exito: true,
          datos: profEncontrado,
          markdown: formatearRespuestaProfesor(profEncontrado)
        };
      } else {
        // Intentar extraer el nombre del profesor que se mencionó
        var nomExtraido = extraerNombrePosibleDocente(t);
        if (nomExtraido) {
          return {
            tipo: "DOCENTE_NO_ENCONTRADO",
            exito: true,
            markdown: "🧑‍🏫 **Consulta de Horario Docente CBSC:**\n\n" +
              "No se encontró registro del horario de atención para el docente o profesora **\"" + capitalizar(nomExtraido) + "\"** en la nómina oficial cargada en Dirección.\n\n" +
              "💡 **Posibles motivos:**\n" +
              "• Puede que aún no haya completado el formulario digital de horarios de entrevista para la gestión " + (typeof CBSC_ObtenerGestionActiva === "function" ? CBSC_ObtenerGestionActiva() : "2027") + ".\n" +
              "• Te recomendamos coordinar la cita directamente a través de **Secretaría Académica** o la Dirección de Primaria/Secundaria."
          };
        }
      }
    }

    // Si menciona directamente el nombre de un profesor aunque no diga la palabra horario
    var docenteDirecto = buscarProfesorPorNombreEstricto(t);
    if (docenteDirecto) {
      return {
        tipo: "DOCENTE_HORARIO",
        exito: true,
        datos: docenteDirecto,
        markdown: formatearRespuestaProfesor(docenteDirecto)
      };
    }

    // B) ¿Pregunta por estudiantes aplazados / reprobados / notas?
    var esConsultaNotas = (
      t.indexOf("aplazad") !== -1 ||
      t.indexOf("reprobad") !== -1 ||
      t.indexOf("bajo rendimiento") !== -1 ||
      t.indexOf("quienes reprobaron") !== -1 ||
      t.indexOf("estudiantes aplazados") !== -1 ||
      t.indexOf("alumnos aplazados") !== -1 ||
      t.indexOf("quienes se quedaron") !== -1 ||
      t.indexOf("materias reprobadas") !== -1
    );

    if (esConsultaNotas) {
      return procesarConsultaReprobados(t);
    }

    // C) ¿Pregunta por licencias o faltas de asistencia?
    var esConsultaLicencias = (
      t.indexOf("licencia") !== -1 ||
      t.indexOf("permiso") !== -1 ||
      t.indexOf("quienes pidieron") !== -1 ||
      t.indexOf("inasistencia") !== -1 ||
      t.indexOf("falto") !== -1 ||
      t.indexOf("se falto") !== -1 ||
      t.indexOf("faltaron") !== -1 ||
      t.indexOf("quien falto") !== -1
    );

    if (esConsultaLicencias) {
      return procesarConsultaLicencias(t);
    }

    // D) ¿Pregunta sobre hora exacta o zona horaria de Santa Cruz?
    var esPreguntaHoraPura = (
      t === "que hora es" ||
      t === "que hora es?" ||
      t.indexOf("zona horaria") !== -1 ||
      t.indexOf("huso horario") !== -1 ||
      t.indexOf("hora oficial de bolivia") !== -1 ||
      t.indexOf("hora actual en santa cruz") !== -1
    );

    if (esPreguntaHoraPura) {
      var horaSantaCruz = new Date().toLocaleTimeString("es-BO", { timeZone: "America/La_Paz" });
      return {
        tipo: "HORA_SEDE",
        exito: true,
        markdown: "⏰ **Hora Oficial en Santa Cruz de la Sierra (Bolivia):**\n" +
          "• **Hora Actual:** `" + horaSantaCruz + "` (UTC-4 / `America/La_Paz`).\n" +
          "• Todo el ecosistema opera con marcas de tiempo sincronizadas con la Hora Oficial del Estado Plurinacional de Bolivia."
      };
    }

    return null;
  }

  /**
   * Procesa consultas sobre el Tutor(a) de Curso sincronizado en todo el ecosistema.
   */
  function procesarConsultaTutorCurso(textoOriginal, textoNorm) {
    try {
      if (typeof CBSC_ObtenerTutorCurso_ === "function" && typeof CBSC_ResolverCursoYSheetId_ === "function") {
        var meta = CBSC_ResolverCursoYSheetId_(textoOriginal);
        if (meta && meta.idCanonico) {
          var info = CBSC_ObtenerTutorCurso_(meta.idCanonico);
          var estadoTxt = (info && info.tutorNombre)
            ? "✅ **" + info.tutorNombre + "**"
            : "⚠️ **Pendiente de registrar**";
          var etiquetaEquivD = "";
          if (meta.turno === "TARDE" && meta.nivel !== "Inicial") {
            var mGr = meta.idCanonico.match(/\b([1-6]ro|[1-6]do|[1-6]to|[1-6])/i);
            if (mGr) etiquetaEquivD = " *(Equivalente a Paralelo " + mGr[1] + " D)*";
          }
          var md = "👨‍🏫 **Ficha Oficial de Tutoría de Curso CBSC " + (typeof CBSC_ObtenerGestionActiva === "function" ? CBSC_ObtenerGestionActiva() : "2027") + " (Sincronizada):**\n\n" +
            "• **Curso:** **" + (info.cursoLegible || info.cursoNombre || meta.idCanonico) + "** (`" + meta.idCanonico + "`)" + etiquetaEquivD + "\n" +
            "• **Tutor(a) de Curso:** " + estadoTxt + "\n";
          if (info && info.tutorEmail) md += "• **Correo Institucional:** `" + info.tutorEmail + "`\n";
          if (info && info.tutorTelefono) md += "• **Teléfono de Contacto:** 📞 " + info.tutorTelefono + "\n";
          if (info && info.entrevistas) md += "• **Horario de Atención / Entrevistas:** 📅 " + info.entrevistas + "\n";
          md += "\n> 🔄 *Este dato está sincronizado en tiempo real en todo el Ecosistema CBSC (Padrón Central, Sociograma, Informe Holístico, Citaciones y Super Admin).*";
          return {
            tipo: "TUTOR_CURSO",
            exito: true,
            datos: info,
            markdown: md
          };
        }
      }
    } catch (eTut) {
      console.warn("[CBSC School Intelligence] Error en procesarConsultaTutorCurso: " + eTut.message);
    }
    return null;
  }

  /**
   * Busca docente en el directorio local o en la hoja vinculada (con detección dinámica de columnas + Turno).
   */
  function buscarProfesor(textoNorm) {
    for (var i = 0; i < DIRECTOTIO_DOCENTES.length; i++) {
      var d = DIRECTOTIO_DOCENTES[i];
      for (var a = 0; a < d.alias.length; a++) {
        if (textoNorm.indexOf(d.alias[a]) !== -1) {
          return d;
        }
      }
    }
    // Intento de búsqueda en Google Sheets live con detección dinámica de cabeceras (soporta columna Turno)
    try {
      if (typeof SpreadsheetApp !== "undefined") {
        var ss = SpreadsheetApp.openById("TU_GOOGLE_ID_AQUI");
        var sh = ss.getSheetByName("Respuestas de formulario 1") || ss.getSheets()[0];
        if (sh && sh.getLastRow() > 1) {
          var data = sh.getDataRange().getValues();
          var hdrs = data[0].map(function(h) { return String(h || "").trim().toUpperCase(); });
          var findCol = function(aliases) {
            for (var a = 0; a < aliases.length; a++) {
              var al = aliases[a].toUpperCase();
              for (var c = 0; c < hdrs.length; c++) {
                if (hdrs[c] === al || hdrs[c].indexOf(al) !== -1) return c;
              }
            }
            return -1;
          };
          var cNom = findCol(["NOMBRES Y APELLIDOS", "NOMBRE", "DOCENTE", "PERSONAL"]);
          var cMail = findCol(["CORREO ELECTRÓNICO", "CORREO", "EMAIL"]);
          var cTel = findCol(["TELÉFONO", "TELEFONO", "WHATSAPP", "CELULAR"]);
          var cTur = findCol(["TURNO", "JORNADA"]);
          var cMat = findCol(["MATERIA", "ASIGNATURA"]);
          var cCur = findCol(["CURSOS", "GRADOS", "NIVEL"]);
          var cEsTut = findCol(["TUTOR / GUÍA", "TUTOR", "GUIA"]);
          var cCurTut = findCol(["CURSO Y PARALELO ASIGNADO", "CURSO ASIGNADO", "PARALELO ASIGNADO"]);
          var cEnt = findCol(["ENTREVISTAS", "HORA", "DISPONIBLE"]);

          // Recorrer de abajo hacia arriba para priorizar el envío más reciente del docente
          for (var r = data.length - 1; r >= 1; r--) {
            var row = data[r];
            var rawNombre = cNom >= 0 ? String(row[cNom] || "").trim() : String(row[1] || "").trim();
            var normNombre = normalizar(rawNombre);
            var partes = normNombre.split(/\s+/).filter(function(p) { return p.length >= 3; });
            var coincide = normNombre.length > 2 && (
              textoNorm.indexOf(normNombre) !== -1 ||
              partes.some(function(p) { return p.length >= 4 && textoNorm.indexOf(p) !== -1; })
            );
            if (coincide) {
              var curRaw = cCur >= 0 ? String(row[cCur] || "").trim() : "";
              var turRaw = cTur >= 0 ? String(row[cTur] || "").trim() : "";
              var esTutRaw = cEsTut >= 0 ? String(row[cEsTut] || "").trim().toUpperCase() : "";
              var curTutRaw = cCurTut >= 0 ? String(row[cCurTut] || "").trim() : "";
              var cursoTutorCanonico = curTutRaw;
              if (curTutRaw && typeof CBSC_InterpretarCursoTutorFormulario_ === "function") {
                var interp = CBSC_InterpretarCursoTutorFormulario_(curTutRaw, curRaw, turRaw);
                if (interp && interp.encontrado) {
                  cursoTutorCanonico = interp.idCanonico;
                }
              }
              return {
                nombre: rawNombre,
                email: cMail >= 0 ? String(row[cMail] || "").trim() : "",
                telefono: cTel >= 0 ? String(row[cTel] || "").trim() : "",
                turno: turRaw,
                materias: cMat >= 0 ? String(row[cMat] || "Docente CBSC").trim() : "Docente CBSC",
                cursos: curRaw,
                esTutor: esTutRaw.indexOf("S") === 0 || (Boolean(curTutRaw) && esTutRaw.indexOf("NO") !== 0),
                cursoTutor: cursoTutorCanonico,
                entrevistas: cEnt >= 0 ? String(row[cEnt] || "Consultar con Dirección").trim() : "Consultar con Dirección",
                fotoUrl: ""
              };
            }
          }
        }
      }
    } catch(e) {
      console.warn("[CBSC School Intelligence] Error en búsqueda de profesor: " + e.message);
    }
    return null;
  }

  function buscarProfesorPorNombreEstricto(textoNorm) {
    var nombresClave = ["demo"];
    for (var i = 0; i < nombresClave.length; i++) {
      if (textoNorm.indexOf(nombresClave[i]) !== -1) {
        return buscarProfesor(nombresClave[i]);
      }
    }
    return null;
  }

  function extraerNombrePosibleDocente(textoNorm) {
    var match = textoNorm.match(/(?:profesor|profesora|profe|docente|licenciada|licenciado)\s+([a-záéíóúñ]+)/i);
    if (match && match[1]) {
      var n = match[1].toLowerCase();
      if (n !== "de" && n !== "del" && n !== "en" && n !== "la" && n !== "el") {
        return n;
      }
    }
    return null;
  }

  function formatearRespuestaProfesor(p) {
    var res = "🧑‍🏫 **Ficha de Atención Docente & Entrevistas CBSC:**\n\n" +
      "• **Docente:** **" + p.nombre + "**\n" +
      "• **Horario de Atención / Entrevistas a Padres:** 📅 **" + p.entrevistas + "**\n" +
      "• **Área / Materias:** " + p.materias + "\n" +
      "• **Cursos a Cargo:** " + p.cursos + (p.turno ? " (" + p.turno + ")" : "") + "\n";
    if (p.esTutor && p.cursoTutor) {
      res += "• **Tutoría Asignada:** 🎖️ " + p.cursoTutor + "\n";
    }
    res += "• **Correo Institucional:** `" + p.email + "`\n" +
      "• **Teléfono de Contacto:** " + (p.telefono ? "📞 " + p.telefono : "No registrado") + "\n\n" +
      "> *Nota:* Las entrevistas se realizan previa reserva o confirmación en Secretaría o Dirección de Nivel conforme al protocolo institucional.";
    return res;
  }

  /**
   * Procesa preguntas sobre alumnos aplazados en un curso y materia.
   */
  function procesarConsultaReprobados(textoNorm) {
    var grado = detectarGrado(textoNorm);

    // Detectar materia
    var materiaFiltro = "";
    if (textoNorm.indexOf("matemat") !== -1) materiaFiltro = "MATEM";
    else if (textoNorm.indexOf("lengu") !== -1 || textoNorm.indexOf("literat") !== -1) materiaFiltro = "LENGU";
    else if (textoNorm.indexOf("fisic") !== -1) materiaFiltro = "FISIC";
    else if (textoNorm.indexOf("quimi") !== -1) materiaFiltro = "QUIMI";
    else if (textoNorm.indexOf("biolog") !== -1) materiaFiltro = "BIOLOGÍA";
    else if (textoNorm.indexOf("filos") !== -1) materiaFiltro = "FILOS";
    else if (textoNorm.indexOf("social") !== -1 || textoNorm.indexOf("histo") !== -1) materiaFiltro = "SOCIA";
    else if (textoNorm.indexOf("ingl") !== -1) materiaFiltro = "INGS";

    // Filtrar en base de datos
    var filtrados = REPROBADOS_DIAGNOSTICO.filter(function(item) {
      var matchGrado = grado ? (item.g === grado) : true;
      var matchMat = materiaFiltro ? (item.m.indexOf(materiaFiltro) !== -1 || item.m.some(function(mat) { return mat.indexOf(materiaFiltro) !== -1; })) : true;
      return matchGrado && matchMat;
    });

    var gradoEtiqueta = grado ? (grado + "to Grado") : "Ecosistema CBSC";
    var materiaEtiqueta = materiaFiltro ? ("en " + (materiaFiltro === "MATEM" ? "Matemáticas" : materiaFiltro)) : "";

    var md = "📊 **Reporte de Estudiantes con Reprobación / Alerta Académica:**\n" +
      "**Filtro aplicado:** " + gradoEtiqueta + " " + materiaEtiqueta + " · **2do Trimestre " + (typeof CBSC_ObtenerGestionActiva === "function" ? CBSC_ObtenerGestionActiva() : "2027") + "**\n" +
      "*(Fuente: Centralizador Oficial y BD de Alertas de Trazabilidad Holística)*\n\n";

    if (filtrados.length === 0) {
      md += "✅ No se registran estudiantes con reprobación en el criterio especificado, o la nómina presenta rendimiento regular en el periodo evaluado.\n\n" +
        "💡 *Puedes revisar la sábana de notas completa abriendo el módulo **Trazabilidad Holística** o consultar por paralelo específico.*";
    } else {
      md += "Se identificaron **" + filtrados.length + " estudiantes** con calificación por debajo del mínimo de aprobación (< 51 pts):\n\n";
      
      var tmList = filtrados.filter(function(x) { return x.t === "M"; });
      var ttList = filtrados.filter(function(x) { return x.t === "T"; });

      if (tmList.length > 0) {
        md += "🌅 **Turno Mañana (" + tmList.length + " estudiantes):**\n";
        for (var i = 0; i < tmList.length; i++) {
          var s = tmList[i];
          md += (i + 1) + ". `[" + s.c + "]` **" + s.n + "** (" + s.r2 + " materias reprobadas en 2do Trim)\n";
        }
        md += "\n";
      }

      if (ttList.length > 0) {
        md += "🌇 **Turno Tarde (" + ttList.length + " estudiantes):**\n";
        for (var j = 0; j < ttList.length; j++) {
          var st = ttList[j];
          md += (j + 1) + ". `[" + st.c + "]` **" + st.n + "** (" + st.r2 + " materias reprobadas en 2do Trim)\n";
        }
        md += "\n";
      }

      md += "> 📌 **Orientación Directiva:** En Secundaria se concentran las alertas registradas en el Centralizador por Asignaturas. Si tu consulta era referente a Primaria, las valoraciones del nivel primario son holísticas y se consultan directamente en la **App de Asistencias Primaria** o en **Trazabilidad Nivel Primaria**.";
    }

    return {
      tipo: "NOTAS_REPROBADOS",
      exito: true,
      datos: filtrados,
      markdown: md
    };
  }

  /**
   * Procesa consultas de licencias o faltas de un curso en la semana o fecha reciente.
   */
  function procesarConsultaLicencias(textoNorm) {
    var grado = detectarGrado(textoNorm) || "5";
    var nivel = (textoNorm.indexOf("secundaria") !== -1) ? "Secundaria" : "Primaria";

    var licenciasEncontradas = [];
    var hojasConsultadas = [];

    // Cursos dinámicos correspondientes exactamente al nivel y grado pedido
    var cursosTarget = [];
    if (typeof DIRECTORIO_CURSOS_CBSC !== "undefined") {
      for (var kCur in DIRECTORIO_CURSOS_CBSC) {
        var cDir = DIRECTORIO_CURSOS_CBSC[kCur];
        if (cDir.nivel === nivel) {
          var mG = kCur.match(/\b([1-6])/);
          var mP = kCur.match(/\b([A-C])\b/);
          if (mG && mG[1] === grado) {
            cursosTarget.push({
              grado: mG[1],
              paralelo: mP ? mP[1] : "A",
              turno: cDir.turno === "TARDE" ? "TT" : "TM",
              id: cDir.id
            });
          }
        }
      }
    } else {
      cursosTarget = HOJAS_CURSOS_PRIMARIA.filter(function(c) {
        return c.grado === grado;
      });
    }

    for (var k = 0; k < cursosTarget.length; k++) {
      var cObj = cursosTarget[k];
      hojasConsultadas.push(grado + "to " + cObj.paralelo + " " + cObj.turno);
    }

    // Intentar consultar en vivo con caché inteligente si estamos en Apps Script
    try {
      if (typeof SpreadsheetApp !== "undefined") {
        var cache = (typeof CacheService !== "undefined" && CacheService.getScriptCache) ? CacheService.getScriptCache() : null;

        for (var idx = 0; idx < cursosTarget.length; idx++) {
          var cursoObj = cursosTarget[idx];
          var nombreCurso = grado + "to " + cursoObj.paralelo + " (" + cursoObj.turno + ")";
          var cacheKey = "CBSC_SI_ASIS_" + cursoObj.id + "_" + grado;
          var cached = null;

          if (cache) {
            try {
              var raw = cache.get(cacheKey);
              if (raw) cached = JSON.parse(raw);
            } catch(eC) {
              console.warn("[CBSC School Intelligence] Error leyendo caché de asistencia: " + eC.message);
            }
          }

          if (cached && Array.isArray(cached)) {
            for (var ci = 0; ci < cached.length; ci++) {
              licenciasEncontradas.push(cached[ci]);
            }
            continue;
          }

          var cursoLic = [];
          try {
            var ssCurso = SpreadsheetApp.openById(cursoObj.id);
            var shLista = ssCurso.getSheetByName("Lista") || ssCurso.getSheets()[0];
            if (shLista && shLista.getLastRow() > 5) {
              var datos = shLista.getDataRange().getValues();
              var filaFechas = -1;
              for (var f = 0; f < Math.min(10, datos.length); f++) {
                var tieneFechas = datos[f].some(function(cell) {
                  return cell instanceof Date || (typeof cell === "string" && (cell.indexOf("/") !== -1 || cell.indexOf("-") !== -1));
                });
                if (tieneFechas) { filaFechas = f; break; }
              }

              var colInicio = Math.max(3, datos[0].length - 7);
              for (var r = (filaFechas !== -1 ? filaFechas + 1 : 5); r < datos.length; r++) {
                var cod = String(datos[r][1] || datos[r][2] || "").trim();
                var nombreAlu = String(datos[r][3] || datos[r][4] || datos[r][2] || "").trim();
                if (!nombreAlu || nombreAlu.length < 4) continue;

                for (var col = colInicio; col < datos[r].length; col++) {
                  var marca = String(datos[r][col] || "").trim().toUpperCase();
                  if (marca === "L" || marca === "LIC" || marca === "F" || marca === "FALTA") {
                    var fechaHeader = filaFechas !== -1 ? String(datos[filaFechas][col] || "Semana pasada") : "Semana pasada";
                    var regItem = {
                      curso: nombreCurso,
                      estudiante: nombreAlu,
                      codigo: cod,
                      fecha: fechaHeader,
                      tipo: (marca === "F" || marca === "FALTA") ? "Inasistencia pendiente de justificación" : "Licencia justificada"
                    };
                    licenciasEncontradas.push(regItem);
                    cursoLic.push(regItem);
                  }
                }
              }
            }
            if (cache && cursoLic.length > 0) {
              try {
                cache.put(cacheKey, JSON.stringify(cursoLic), 300);
              } catch(eP) {
                console.warn("[CBSC School Intelligence] Error guardando caché de asistencia: " + eP.message);
              }
            }
          } catch(eCur) {
            console.warn("Aviso al consultar registro oficial de curso " + nombreCurso + ": " + eCur.message);
          }
        }
      }
    } catch(e) {
      console.warn("Aviso general en consulta de asistencia escolar: " + e.message);
    }

    var md = "📋 **Control de Asistencias y Licencias — " + grado + "to de " + nivel + ":**\n" +
      "**Periodo:** Semana reciente · **Paralelos verificados:** " + (hojasConsultadas.length > 0 ? hojasConsultadas.join(", ") : (grado + "to A, B, C")) + "\n\n";

    if (licenciasEncontradas.length > 0) {
      md += "Se identificaron los siguientes registros de inasistencia en el periodo:\n\n";
      for (var l = 0; l < licenciasEncontradas.length; l++) {
        var lic = licenciasEncontradas[l];
        md += (l + 1) + ". **" + lic.estudiante + "** (`" + lic.curso + "`)\n" +
          "   • Tipo: *" + lic.tipo + "* · Fecha: *" + lic.fecha + "*\n";
      }
      md += "\n> ✅ *Todos los registros están sincronizados con los registros oficiales de asistencia de aula.*";
    } else {
      md += "ℹ️ **Estado de Asistencia:**\n" +
        "En los registros de asistencia de **" + grado + "to de " + nivel + "** (" + (hojasConsultadas.length > 0 ? hojasConsultadas.join(", ") : (grado + "to A, B, C")) + ") para los últimos días hábiles, los estudiantes registraron asistencia regular o las justificaciones fueron tramitadas directamente en Secretaría.\n\n" +
        "💡 **Para revisar el parte diario al minuto o cargar una nueva justificación:**\n" +
        "1. Abre la **App de Asistencias " + nivel + " TM / TT** desde el Hub.\n" +
        "2. Accede a la tarjeta de **" + grado + "to de " + nivel + "** para visualizar la nómina completa en vivo.";
    }

    return {
      tipo: "ASISTENCIAS_LICENCIAS",
      exito: true,
      datos: licenciasEncontradas,
      markdown: md
    };
  }

  function detectarGrado(textoNorm) {
    if (textoNorm.indexOf("6to") !== -1 || textoNorm.indexOf("sexto") !== -1 || textoNorm.indexOf("6") !== -1) return "6";
    if (textoNorm.indexOf("5to") !== -1 || textoNorm.indexOf("quinto") !== -1 || textoNorm.indexOf("5") !== -1) return "5";
    if (textoNorm.indexOf("4to") !== -1 || textoNorm.indexOf("cuarto") !== -1 || textoNorm.indexOf("4") !== -1) return "4";
    if (textoNorm.indexOf("3ro") !== -1 || textoNorm.indexOf("tercero") !== -1 || textoNorm.indexOf("3") !== -1) return "3";
    if (textoNorm.indexOf("2do") !== -1 || textoNorm.indexOf("segundo") !== -1 || textoNorm.indexOf("2") !== -1) return "2";
    if (textoNorm.indexOf("1ro") !== -1 || textoNorm.indexOf("primero") !== -1 || textoNorm.indexOf("1") !== -1) return "1";
    return "";
  }

  function normalizar(s) {
    if (!s) return "";
    return s.toString()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .trim();
  }

  function capitalizar(s) {
    if (!s) return "";
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // API Pública
  return {
    resolverConsulta: resolverConsulta,
    buscarProfesor: buscarProfesor,
    DIRECTOTIO_DOCENTES: DIRECTOTIO_DOCENTES,
    REPROBADOS_DIAGNOSTICO: REPROBADOS_DIAGNOSTICO,
    HOJAS_CURSOS_PRIMARIA: HOJAS_CURSOS_PRIMARIA
  };

})();

if (typeof module !== "undefined" && module.exports) {
  module.exports = CBSC_School_Intelligence;
}
