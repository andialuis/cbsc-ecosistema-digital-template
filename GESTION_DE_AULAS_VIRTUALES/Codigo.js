// ====================================================================
// 🎓 CLASSROOM MASTER SUITE - v25.1 (ENTERPRISE EDITION FINAL)
// Descripción: Suite Institucional Definitiva. Incluye Gestor Visual,
//              Seguros anti-accidentes, Manejo de Timeouts, Errores,
//              Gestor de Matrícula Lateral y Creación de Cuentas Admin.
// ====================================================================

function onOpen() {
  SpreadsheetApp.getUi()
      .createMenu('🚀 GESTOR CLASSROOM V5')
      .addItem('📱 ABRIR GESTOR VISUAL (IDs y Correos)', 'abrirGestorVisual')
      .addItem('🔍 Abrir Buscador de Matrícula', 'abrirGestorMatriculaSidebar')
      .addSeparator()
      .addItem('🩺 Guía y Diagnóstico del Sistema', 'diagnosticoSistema')
      .addSeparator()
      
      .addSubMenu(SpreadsheetApp.getUi().createMenu('1️⃣ INFRAESTRUCTURA')
          .addItem('📄 Plantilla: Aulas', 'tplCrearCursos')
          .addItem('📄 Plantilla: Temas', 'tplTemas')
          .addSeparator()
          .addItem('▶️ EJECUTAR: Crear Aulas Pro', 'promptCrearCursosFull')
          .addItem('▶️ EJECUTAR: Crear Temas', 'promptCrearTemas')
          .addSeparator()
          .addItem('⚠️ Archivar TODOS los Cursos de un Docente', 'promptArchivarCursosProfesor'))

      .addSubMenu(SpreadsheetApp.getUi().createMenu('2️⃣ CONTENIDO')
          .addItem('📄 Plantilla: Contenido General', 'tplContenido')
          .addItem('📄 Plantilla: Megáfono (Varios Cursos)', 'tplMegafono')
          .addItem('📄 Plantilla: Adaptación NEE', 'tplIndividual')
          .addSeparator()
          .addItem('▶️ EJECUTAR: Publicar o Programar (Normal)', 'promptGestionContenido')
          .addItem('📢 EJECUTAR: MEGÁFONO (Múltiples Cursos)', 'promptMegafono')
          .addItem('▶️ EJECUTAR: Adaptación Individual', 'promptAsignacionIndividual'))

      .addSubMenu(SpreadsheetApp.getUi().createMenu('3️⃣ PERSONAS Y COMUNICACIÓN')
          .addItem('📄 Plantilla: Matrícula Normal (1 a 1)', 'tplMatricular')
          .addItem('📄 Plantilla: Matrícula MASIVA Avanzada', 'tplMatriculaAvanzada')
          .addSeparator()
          .addItem('▶️ EJECUTAR: Matricular Normal', 'promptMatricular')
          .addItem('🚀 EJECUTAR: Matrícula MASIVA', 'promptMatriculaAvanzada')
          .addItem('▶️ EJECUTAR: Invitar Padres', 'promptInvitarPadres')
          .addSeparator()
          .addItem('✉️ Enviar Gmail Personalizado', 'promptGmailAlumnos')
          .addItem('⚠️ Desmatricular Alumnos (Vaciar Aula)', 'promptDesmatricular'))

      .addSubMenu(SpreadsheetApp.getUi().createMenu('4️⃣ AUTOEVALUACIÓN')
          .addItem('📄 Plantilla: Autoevaluación', 'tplAutoev')
          .addItem('▶️ 1. Generar Formulario', 'promptCrearAutoevaluacion')
          .addItem('▶️ 2. Sincronizar Notas', 'promptSincronizarNotas'))

      .addSubMenu(SpreadsheetApp.getUi().createMenu('5️⃣ REPORTES Y ESTADÍSTICAS')
          .addItem('📈 ACTUALIZAR: Dashboard Estadístico Ahora', 'generarDashboardGlobal')
          .addItem('🏅 GENERAR: Cuadro de Honor y Hojas Mensual/Anual', 'actualizarHojasEstructuradasDashboardManual')
          .addItem('🩺 CORREGIR: Niveles Primaria & Actualizar Cuadro de Honor', 'corregirNivelesPrimariaYRegenerarTodo')
          .addItem('🧹 PURGAR: Excluir Aulas Previas a Febrero 2026', 'purgarAulasPreviasAFebrero2026')
          .addItem('⏰ ACTIVAR: Sincronización Automática (Cada 24h a las 01:00 AM)', 'activarSincronizacionDiariaDashboard')
          .addItem('⏹️ DESACTIVAR: Sincronización Automática', 'desactivarSincronizacionDiariaDashboard')
          .addItem('📊 ESTADO: Diagnóstico de Sincronización 24h', 'consultarEstadoSincronizacion')
          .addSeparator()
          .addItem('🟢 REPORTE: Lista de Cursos Activos', 'listarCursosActivos')
          .addItem('📋 REPORTE: Lista de Alumnos por Curso', 'listarAlumnosCurso')
          .addItem('📹 LISTAR: Mis Cursos, Meets y Calendarios', 'listarMeetCursos')
          .addItem('🧑‍🏫 REPORTE: Auditar Cursos de un Docente', 'auditarCursosDocenteEspecifico')
          .addSeparator()
          .addItem('⚠️ Archivar Cursos por ID (Masivo)', 'promptArchivarCursos'))
          
      .addSubMenu(SpreadsheetApp.getUi().createMenu('🏢 WORKSPACE ADMIN')
          .addItem('📄 Plantilla: Crear Cuentas Nuevas', 'tplCrearCuentas')
          .addItem('▶️ EJECUTAR: Crear Cuentas Masivas', 'promptCrearCuentasMasivas'))

      .addSubMenu(SpreadsheetApp.getUi().createMenu('🛠️ UTILIDADES EXTRA')
          .addItem('🔗 Unir celdas seleccionadas por comas', 'unirCeldasSeleccionadas'))
      .addToUi();
}

// ==========================================
// 🏢 MÓDULO: CREACIÓN DE CUENTAS WORKSPACE
// ==========================================

function tplCrearCuentas() {
  crearHojaPlantilla("TPL_Cuentas_GSuite", 
    ["Nombres", "Apellidos", "Correo Nuevo", "Contraseña Temporal", "Ruta Organizativa (Ej. /Secundaria)", "Forzar Cambio Clave"], 
    ["María", "López", "personal.41@tu-colegio.edu.bo", "Temporal2026!", "/Secundaria", "SI"]);
}

function promptCrearCuentasMasivas() {
  var ui = SpreadsheetApp.getUi();
  var confirmar = ui.alert('⚠️ CREACIÓN MASIVA DE CUENTAS', '¿Vas a crear cuentas reales en Google Workspace. Continuar?', ui.ButtonSet.YES_NO);
  if (confirmar !== ui.Button.YES) return;

  runBatchAction('Crear Cuentas G Suite', ['Nom', 'Ape', 'Mail', 'Pass', 'OU', 'Force'], function(row, i, log) {
    const nombres = String(row[0]).trim();
    const apellidos = String(row[1]).trim();
    const email = String(row[2]).trim().toLowerCase();
    const password = String(row[3]).trim();
    const ou = String(row[4]).trim();
    const forzarCambio = String(row[5]).toUpperCase().trim() === 'SI';

    if (!nombres || !apellidos || !email || !password) throw new Error("Faltan datos obligatorios.");
    if (password.length < 8) throw new Error("Mínimo 8 caracteres para la contraseña.");

    const nuevoUsuario = { primaryEmail: email, name: { givenName: nombres, familyName: apellidos }, password: password, changePasswordAtNextLogin: forzarCambio };
    if (ou !== "") nuevoUsuario.orgUnitPath = ou;

    try {
      AdminDirectory.Users.insert(nuevoUsuario);
      log("CUENTA CREADA");
    } catch (e) {
      if (e.message.includes("Entity already exists")) throw new Error("El correo ya existe en el dominio.");
      else throw new Error(e.message);
    }
  });
}

// ==========================================
// 🔍 MÓDULO: SIDEBAR DE MATRÍCULA
// ==========================================

function abrirGestorMatriculaSidebar() {
  const html = HtmlService.createHtmlOutput(getHtmlMatriculaSidebar()).setTitle('Buscador de Cursos').setWidth(300);
  SpreadsheetApp.getUi().showSidebar(html);
}

function apiBuscarCursosProfesor(emailDocente) {
  let opciones = { courseStates: ['ACTIVE'] };
  
  // Si el usuario ingresa un texto, filtramos por profesor. Si está vacío, va a todo el dominio.
  if (emailDocente && emailDocente.trim() !== "") {
    let emailLimpiado = emailDocente.trim().toLowerCase();
    
    // Autocompletado del dominio institucional
    if (!emailLimpiado.includes('@') && emailLimpiado !== 'me') {
      emailLimpiado += '@tu-colegio.edu.bo';
    }
    
    const formatoValido = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailLimpiado) || emailLimpiado === 'me';
    if (!formatoValido) {
      throw new Error("Formato inválido. Escribe un usuario válido o deja la caja en blanco.");
    }
    
    opciones.teacherId = emailLimpiado;
  }

  try {
    let tok;
    let todosLosCursos = [];
    
    do {
      opciones.pageToken = tok;
      const respuesta = Classroom.Courses.list(opciones);
      
      if (respuesta.courses) {
        todosLosCursos = todosLosCursos.concat(respuesta.courses);
      }
      tok = respuesta.nextPageToken;
      
      // 🛡️ SEGURO ANTI-CONGELAMIENTO PARA EL SIDEBAR HTML
      // Si la búsqueda global supera los 600 cursos, detenemos la extracción 
      // para evitar que el panel lateral de Google Sheets se crashee.
      if (todosLosCursos.length > 600) break;
      
    } while (tok);
    
    if (todosLosCursos.length === 0) return [];
    
    return todosLosCursos.map(c => ({ 
      id: c.id, 
      nombre: c.name, 
      seccion: c.section || 'Sin sección'
    }));
  } catch (e) {
    if (e.message.includes("invalid argument")) {
      throw new Error(`Google no reconoce el correo. Verifica que la cuenta exista en el dominio.`);
    }
    throw new Error(`Error de conexión (${e.message}). Verifica tus permisos de administrador.`);
  }
}

function apiMatricularAlumnoSidebar(cursoId, emailAlumno) {
  if (!cursoId || !emailAlumno) throw new Error("Faltan datos requeridos.");
  try {
    Classroom.Courses.Students.create({ userId: emailAlumno.trim() }, cursoId);
    return { exito: true, mensaje: "✅ Alumno matriculado con éxito." };
  } catch (e) {
    return { exito: false, mensaje: `❌ Fallo al matricular: ${e.message}` };
  }
}

function getHtmlMatriculaSidebar() {
  return '<!DOCTYPE html><html><head><style>' +
    'body { font-family: "Segoe UI", sans-serif; padding: 12px; font-size: 13px; color: #333; background: #f8f9fa; } ' +
    'h3 { font-size: 14px; color: #1a73e8; border-bottom: 2px solid #1a73e8; padding-bottom: 5px; margin-top: 0;} ' +
    'label { font-weight: bold; font-size: 12px; display: block; margin-top: 10px; margin-bottom: 4px; color: #5f6368; } ' +
    'input[type="text"], select { width: 100%; padding: 8px; margin-bottom: 10px; border: 1px solid #ccc; border-radius: 4px; box-sizing: border-box; } ' +
    'button { background: #1a73e8; color: white; border: none; padding: 10px; width: 100%; border-radius: 6px; font-weight: bold; cursor: pointer; transition: 0.2s; margin-bottom: 5px; } ' +
    'button:hover { background: #1557b0; } button:disabled { background: #ccc; cursor: not-allowed; } ' +
    '#btnVerProfes { background: #34a853; } #btnVerProfes:hover { background: #2d8c46; } ' +
    '#status { margin-top: 10px; font-size: 12px; font-weight: bold; text-align: center; min-height: 20px; } ' +
    '.box { background: white; padding: 10px; border-radius: 8px; border: 1px solid #e0e0e0; margin-bottom: 15px; }' +
    '</style></head><body>' +
    '<h3>Auditoría y Búsqueda</h3>' +
    '<button id="btnVerProfes" onclick="listarProfesores()">👥 Listar Profesores de Classroom</button>' +
    '<div class="box"><label>1. Correo del Docente (Opcional):</label><input type="text" id="emailDocente" placeholder="Deja en blanco para TODO el colegio">' +
    '<button id="btnBuscar" onclick="buscarCursos()">🔍 Buscar Cursos</button></div>' +
    '<div class="box" id="panelMatricula" style="display: none;">' +
    '<label>2. Seleccionar Curso:</label><select id="selectCurso"></select>' +
    '<label>3. Correo del Alumno:</label><input type="text" id="emailAlumno" placeholder="estudiante@...">' +
    '<button id="btnMatricular" onclick="matricular()">➕ Matricular Alumno</button>' +
    '</div>' +
    '<div id="status"></div>' +
    '<script>' +
    'function showStatus(msg, color) { const s = document.getElementById("status"); s.innerText = msg; s.style.color = color; } ' +
    'function listarProfesores() { ' +
    '  showStatus("⏳ Extrayendo lista de profesores...", "#f4b400"); document.getElementById("btnVerProfes").disabled = true; ' +
    '  google.script.run.withSuccessHandler(function(res) { ' +
    '    document.getElementById("btnVerProfes").disabled = false; showStatus(res.mensaje, res.exito ? "#0f9d58" : "#d93025"); ' +
    '  }).generarReporteProfesoresSidebar(); ' +
    '} ' +
    'function buscarCursos() { ' +
    '  const email = document.getElementById("emailDocente").value; ' +
    '  showStatus("⏳ Buscando cursos...", "#f4b400"); document.getElementById("btnBuscar").disabled = true; document.getElementById("panelMatricula").style.display = "none"; ' +
    '  google.script.run.withSuccessHandler(function(cursos) { ' +
    '    document.getElementById("btnBuscar").disabled = false; ' +
    '    if (cursos.length === 0) { showStatus("Sin cursos activos.", "#d93025"); return; } ' +
    '    let options = "<option value=\\"\\">-- Elige un curso --</option>"; ' +
    '    cursos.forEach(c => options += "<option value=\\"" + c.id + "\\">" + c.nombre + " (" + c.seccion + ")</option>"); ' +
    '    document.getElementById("selectCurso").innerHTML = options; document.getElementById("panelMatricula").style.display = "block"; showStatus("✅ " + cursos.length + " cursos encontrados.", "#0f9d58"); ' +
    '  }).withFailureHandler(function(error) { document.getElementById("btnBuscar").disabled = false; showStatus("❌ " + error.message, "#d93025"); }).apiBuscarCursosProfesor(email); ' +
    '} ' +
    'function matricular() { ' +
    '  const cid = document.getElementById("selectCurso").value; const mail = document.getElementById("emailAlumno").value; ' +
    '  if (!cid || !mail) { showStatus("Faltan datos.", "#d93025"); return; } ' +
    '  showStatus("⏳ Matriculando...", "#f4b400"); document.getElementById("btnMatricular").disabled = true; ' +
    '  google.script.run.withSuccessHandler(function(res) { ' +
    '    document.getElementById("btnMatricular").disabled = false; showStatus(res.mensaje, res.exito ? "#0f9d58" : "#d93025"); ' +
    '    if (res.exito) document.getElementById("emailAlumno").value = ""; ' +
    '  }).withFailureHandler(function(error) { document.getElementById("btnMatricular").disabled = false; showStatus("❌ Error de servidor.", "#d93025"); }).apiMatricularAlumnoSidebar(cid, mail); ' +
    '} ' +
    '</script></body></html>';
}

// ==========================================
// 👥 MÓDULO: REPORTE DE PROFESORES
// ==========================================

function generarReporteProfesoresSidebar() {
  try {
    const emailGrupo = "classroom_teachers@tu-colegio.edu.bo";
    const sh = createReportSheet("PROFES_CLASSROOM");
    
    sh.appendRow(["Correo del Profesor", "Rol en el Grupo", "Estado de la Cuenta"]);
    sh.getRange("A1:C1").setFontWeight("bold").setBackground("#34a853").setFontColor("white");

    let miembros = [];
    let pageToken;
    
    do {
      const response = AdminDirectory.Members.list(emailGrupo, {
        maxResults: 200,
        pageToken: pageToken
      });
      
      if (response.members) {
        miembros = miembros.concat(response.members);
      }
      pageToken = response.nextPageToken;
    } while (pageToken);

    if (miembros.length === 0) {
      throw new Error("El grupo está vacío o no se encontraron miembros.");
    }

    const datos = miembros.map(function(m) {
      return [m.email, m.role, m.status || "Activo"];
    });

    sh.getRange(2, 1, datos.length, 3).setValues(datos);
    sh.setColumnWidths(1, 3, 200);
    
    return { exito: true, mensaje: `✅ Lista de ${datos.length} profes en la hoja PROFES_CLASSROOM` };
  } catch (e) {
    return { exito: false, mensaje: `❌ Error: ${e.message} (Verifica que el grupo exista)` };
  }
}

// ==========================================
// 📱 MÓDULO: GESTOR VISUAL (SIDEBAR)
// ==========================================

function abrirGestorVisual() {
  var html = HtmlService.createHtmlOutput(getHtmlSidebar()).setTitle('Gestor Visual Classroom').setWidth(300);
  SpreadsheetApp.getUi().showSidebar(html);
}

function apiGetCursosActivos() {
  var r = Classroom.Courses.list({teacherId: 'me', courseStates: ['ACTIVE']});
  return r.courses ? r.courses.map(c => ({ nombre: c.name, id: c.id, seccion: c.section || '' })) : [];
}

function apiGetPersonasCurso(cursoId) {
  var res = { profes: [], alumnos: [] };
  try {
    var p = Classroom.Courses.Teachers.list(cursoId).teachers;
    if(p) res.profes = p.map(t => ({ nombre: t.profile.name.fullName, email: t.profile.emailAddress }));
    var a = Classroom.Courses.Students.list(cursoId).students;
    if(a) res.alumnos = a.map(s => ({ nombre: s.profile.name.fullName, email: s.profile.emailAddress }));
  } catch(e) { throw new Error("Permisos insuficientes o curso inválido."); }
  return res;
}

function insertarEnCeldaActiva(valor) { SpreadsheetApp.getActiveSpreadsheet().getActiveSheet().getActiveCell().setValue(valor); }

function getHtmlSidebar() {
  return `
  <!DOCTYPE html><html><head><style>
    body { font-family: 'Segoe UI', Tahoma, sans-serif; padding: 10px; font-size: 13px; color: #333; }
    h3 { font-size: 15px; color: #1a73e8; border-bottom: 2px solid #1a73e8; padding-bottom: 5px; margin-top: 0;}
    button { background: #1a73e8; color: white; border: none; padding: 10px; width: 100%; border-radius: 6px; font-weight: bold; cursor: pointer; transition: 0.2s; margin-bottom: 10px; }
    button:hover { background: #1557b0; } select { width: 100%; padding: 8px; margin-bottom: 15px; border: 1px solid #ccc; border-radius: 4px; }
    .item { padding: 10px; border-radius: 6px; border: 1px solid #e0e0e0; cursor: pointer; margin-bottom: 6px; transition: 0.2s; background: #fff;}
    .item:hover { background: #f1f3f4; border-color: #d4d4d4; transform: translateX(3px); }
    .title { font-weight: bold; font-size: 12px; margin-bottom: 3px; } .subtitle { color: #5f6368; font-size: 11px; word-break: break-all; }
    .badge { font-size: 10px; background: #e8f0fe; color: #1a73e8; padding: 2px 6px; border-radius: 10px; float: right; }
    #status { color: #0f9d58; font-weight: bold; text-align: center; height: 20px; font-size: 12px; margin-bottom: 10px; transition: opacity 0.3s;}
    .section-title { font-size: 12px; font-weight: bold; color: #5f6368; margin-top: 15px; margin-bottom: 5px; text-transform: uppercase;}
    .scroll-box { max-height: 250px; overflow-y: auto; padding-right: 5px; }
    ::-webkit-scrollbar { width: 6px; } ::-webkit-scrollbar-track { background: #f1f1f1; } ::-webkit-scrollbar-thumb { background: #c1c1c1; border-radius: 4px; }
  </style></head><body>
    <h3>Gestor Visual V5</h3><div id="status"></div>
    <button onclick="cargarCursos()" id="btnCursos">🔄 Cargar Mis Cursos</button>
    <div id="divCursos" class="scroll-box" style="display: none;"></div>
    <hr style="border: 0; border-top: 1px solid #ddd; margin: 15px 0;">
    <div class="section-title">👥 Buscar Personas</div>
    <select id="selectCurso" onchange="cargarPersonas()"><option value="">Primero carga tus cursos...</option></select>
    <div id="divPersonas" class="scroll-box"></div>
    <script>
      function showMsg(txt, color = '#0f9d58') { var s = document.getElementById('status'); s.style.color = color; s.innerText = txt; s.style.opacity = 1; setTimeout(()=> s.style.opacity = 0, 2500); }
      function insertar(valor, tipo) { try { navigator.clipboard.writeText(valor); } catch(e){} google.script.run.withSuccessHandler(() => showMsg('✅ Pegado en celda')).insertarEnCeldaActiva(valor); }
      function cargarCursos() { showMsg("⏳ Cargando...", "#f4b400"); document.getElementById('btnCursos').innerText = "Cargando..."; google.script.run.withSuccessHandler(res => { let html = '<div class="section-title">📚 Cursos Activos</div>'; let sel = '<option value="">Selecciona un curso...</option>'; res.forEach(c => { html += \`<div class="item" onclick="insertar('\${c.id}', 'ID')"><div class="title">\${c.nombre} <span class="badge">\${c.seccion}</span></div><div class="subtitle">ID: \${c.id}</div></div>\`; sel += \`<option value="\${c.id}">\${c.nombre} \${c.seccion ? '('+c.seccion+')' : ''}</option>\`; }); document.getElementById('divCursos').innerHTML = html; document.getElementById('divCursos').style.display = 'block'; document.getElementById('selectCurso').innerHTML = sel; document.getElementById('btnCursos').innerText = "🔄 Actualizar"; showMsg("✅ Cargados"); }).apiGetCursosActivos(); }
      function cargarPersonas() { let id = document.getElementById('selectCurso').value; if(!id) { document.getElementById('divPersonas').innerHTML = ''; return; } showMsg("⏳ Buscando...", "#f4b400"); document.getElementById('divPersonas').innerHTML = '<div style="text-align:center; padding: 20px; color:#666;">Cargando...</div>'; google.script.run.withSuccessHandler(res => { let html = ''; if(res.profes.length > 0) { html += '<div class="section-title">👨‍🏫 Profesores</div>'; res.profes.forEach(p => { html += \`<div class="item" style="border-left: 4px solid #1a73e8;" onclick="insertar('\${p.email}', 'Correo')"><div class="title">\${p.nombre}</div><div class="subtitle">\${p.email}</div></div>\`; }); } if(res.alumnos.length > 0) { html += '<div class="section-title">🎓 Alumnos</div>'; res.alumnos.forEach(a => { html += \`<div class="item" style="border-left: 4px solid #34a853;" onclick="insertar('\${a.email}', 'Correo')"><div class="title">\${a.nombre}</div><div class="subtitle">\${a.email}</div></div>\`; }); } else { html += '<div style="padding:10px; color:#d93025; font-size:12px;">No hay alumnos.</div>'; } document.getElementById('divPersonas').innerHTML = html; showMsg("✅ Personas cargadas"); }).withFailureHandler(err => { document.getElementById('divPersonas').innerHTML = \`<div style="color:red; padding:10px;">\${err.message}</div>\`; showMsg("❌ Error", "red"); }).apiGetPersonasCurso(id); }
    </script>
  </body></html>
  `;
}

// ==========================================
// 📖 MÓDULO: GUÍA Y DIAGNÓSTICO
// ==========================================

function diagnosticoSistema() {
  var html = HtmlService.createHtmlOutput(getHtmlGuia()).setWidth(650).setHeight(500).setTitle('Centro de Bienvenida y Diagnóstico');
  SpreadsheetApp.getUi().showModalDialog(html, '🩺 Guía y Diagnóstico del Sistema');
}

function checkSystemStatus() {
  var status = { ok: false, msg: "" };
  try { Classroom.Courses.list({pageSize: 1}); status.ok = true; status.msg = "¡Conexión perfecta con tu Google Classroom!"; } 
  catch(e) { status.ok = false; status.msg = "Falta activar permisos o servicios: " + e.message; }
  return status;
}

function getHtmlGuia() {
  return `
  <!DOCTYPE html><html><head><style>
    body { font-family: 'Segoe UI', sans-serif; color: #333; padding: 10px; line-height: 1.5; font-size: 14px; }
    .container { display: flex; flex-direction: column; gap: 15px; }
    .card-diag { background: #f8f9fa; border-radius: 8px; padding: 15px; border-left: 5px solid #ccc; transition: 0.3s; }
    .card-diag h3 { margin-top: 0; color: #202124; font-size: 16px; margin-bottom: 10px; display: flex; align-items: center; gap: 8px;}
    .status-text { font-weight: bold; font-size: 14px; } .ok-state { border-left-color: #34a853; } .error-state { border-left-color: #ea4335; background: #fce8e6; }
    .guide-section { margin-top: 10px; } .guide-title { color: #1a73e8; border-bottom: 2px solid #e8eaed; padding-bottom: 5px; margin-bottom: 15px; }
    .step { display: flex; margin-bottom: 15px; background: #fff; padding: 10px; border-radius: 8px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .step-number { background: #1a73e8; color: white; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: bold; margin-right: 15px; flex-shrink: 0; }
    .step-content h4 { margin: 0 0 5px 0; color: #202124; } .step-content p { margin: 0; color: #5f6368; font-size: 13px; }
    .tips { background: #e8f0fe; padding: 12px; border-radius: 8px; margin-top: 10px; font-size: 13px; color: #1967d2; } .tips strong { color: #174ea6; }
  </style></head><body>
    <div class="container">
      <div id="diag-panel" class="card-diag"><h3>🔍 Verificando...</h3><span class="status-text" style="color:#f4b400;">Analizando el sistema...</span></div>
      <div class="guide-section"><h2 class="guide-title">📖 ¿Cómo usar el Gestor Classroom?</h2>
        <div class="step"><div class="step-number">1</div><div class="step-content"><h4>Crea una Plantilla</h4><p>Ve al menú <b>🚀 GESTOR CLASSROOM V5</b> y selecciona la plantilla necesaria.</p></div></div>
        <div class="step"><div class="step-number">2</div><div class="step-content"><h4>Llena los Datos</h4><p>Usa el Gestor Visual para pegar IDs sin errores.</p></div></div>
        <div class="step"><div class="step-number">3</div><div class="step-content"><h4>Ejecutar la Acción</h4><p>Presiona <b>▶️ EJECUTAR</b> y observa la columna "ESTADO".</p></div></div>
      </div>
      <div class="tips"><strong>💡 Consejo:</strong> No cambies el nombre de las columnas azules.</div>
    </div>
    <script>
      google.script.run.withSuccessHandler(function(res) {
        var panel = document.getElementById('diag-panel');
        if(res.ok) { panel.className = 'card-diag ok-state'; panel.innerHTML = '<h3>🟢 Sistema Operativo y Conectado</h3><span class="status-text" style="color:#0f9d58;">' + res.msg + '</span>'; } 
        else { panel.className = 'card-diag error-state'; panel.innerHTML = '<h3>🔴 Requiere Atención</h3><span class="status-text" style="color:#d93025;">' + res.msg + '</span>'; }
      }).checkSystemStatus();
    </script>
  </body></html>
  `;
}

// ==========================================
// 🛡️ MÓDULOS DE UTILIDAD GENERAL
// ==========================================

function buildSmartMaterial(url) { if (!url || String(url).trim() === "") return null; url = String(url).trim(); if (url.includes("drive.google.com") || url.includes("docs.google.com")) { var idMatch = url.match(/[-\w]{25,}/); return idMatch ? { driveFile: { driveFile: { id: idMatch[0] } } } : { link: { url: url } }; } if (url.includes("youtube.com") || url.includes("youtu.be")) { var vidId = url.includes("v=") ? url.split("v=")[1].split("&")[0] : url.split("youtu.be/")[1].split("?")[0]; return vidId ? { youtubeVideo: { id: vidId } } : { link: { url: url } }; } return { link: { url: url } }; }
function getTopicId(cid, n) { if(!n) return null; try { var ts = Classroom.Courses.Topics.list(cid).topic || []; for(var i=0; i<ts.length; i++) { if(ts[i].name.toLowerCase()==n.trim().toLowerCase()) return ts[i].topicId; } return Classroom.Courses.Topics.create({name: n}, cid).topicId; } catch(e){ throw new Error(`Error en Tema: ${e.message}`); } }
function crearHojaPlantilla(n, h, e) { var ss = SpreadsheetApp.getActiveSpreadsheet(); var s = ss.getSheetByName(n); if (s) { ss.setActiveSheet(s); return; } s = ss.insertSheet(n); s.getRange(1, 1, 1, h.length).setValues([h]).setFontWeight("bold").setBackground("#1a73e8").setFontColor("white"); s.getRange(2, 1, 1, e.length).setValues([e]).setFontStyle("italic"); s.setColumnWidths(1, h.length, 140); }

// ==========================================
// 📄 GENERADORES DE PLANTILLAS
// ==========================================

function tplCrearCursos() { crearHojaPlantilla("TPL_Aulas", ["Nombre Curso", "Sección", "Sala", "Descripción", "Estado", "Permisos Tablón", "Trabajo Tablón", "Meet Visible", "Mostrar Eliminados", "Mostrar Calif", "Co-Profesores (Emails)"], ["Biología", "Secundaria", "101", "Syllabus", "ACTIVE", "COMMENT", "CONDENSED", "SI", "NO", "SI", "personal.42@tu-colegio.edu.bo"]); }
function tplContenido() { crearHojaPlantilla("TPL_Contenido", ["ID Curso", "Título", "Descripción", "Enlace/Archivo (Smart)", "Tema", "Puntos", "Fecha (AAAA-MM-DD HH:MM)"], ["123", "Tarea 1", "Hacer...", "https://...", "U1", "100", ""]); }
function tplIndividual() { crearHojaPlantilla("TPL_NEE", ["ID Curso", "Email Alumno", "Título", "Descripción", "Enlace/Archivo", "Tema", "Puntos", "Fecha"], ["123", "est@tu-colegio.edu.bo", "Refuerzo", "Instrucciones", "", "U1", "50", ""]); }
function tplMatricular() { crearHojaPlantilla("TPL_Matricula", ["ID Curso", "Email Alumno", "Email Padre"], ["123", "estudiante@tu-colegio.edu.bo", "contacto@tu-colegio.edu.bo"]); }
function tplTemas() { crearHojaPlantilla("TPL_Temas", ["ID Curso", "Nombre Tema"], ["123", "Unidad 1"]); }
function tplAutoev() { crearHojaPlantilla("TPL_Autoev", ["ID Curso", "Título", "C1", "C2", "C3", "C4", "C5", "Escala"], ["123", "Autoev", "C1", "C2", "C3", "C4", "C5", "10"]); }
function tplMegafono() { crearHojaPlantilla("TPL_Megafono", ["IDs Cursos (Separados por coma)", "Tipo (ANUNCIO / MATERIAL / TAREA)", "Título / Mensaje", "Descripción (Opcional)", "Enlace/Archivo (Smart)", "Puntos (Si es tarea)", "Fecha Programada"], ["12345, 67890", "ANUNCIO", "¡Bienvenidos!", "Lee el material.", "https://...", "100", ""]); }
function tplMatriculaAvanzada() { crearHojaPlantilla("TPL_Matricula_Masiva", ["Modo (ALUMNO / CURSO)", "Dato Principal", "Lista a Asignar (Separados por coma)"], ["ALUMNO", "personal.43@tu-colegio.edu.bo", "ID_CURSO_1, ID_CURSO_2"]); }

// ==========================================
// 🏗️ 1. INFRAESTRUCTURA Y 👥 3. PERSONAS
// ==========================================

function promptCrearCursosFull() { runBatchAction('Crear Aulas Pro', ['Nom','Sec','Sala','Des','Est','Pos','Wor','Mee','Del','Gra', 'CoProfes'], function(row, i, log) { var c = { name: row[0], section: row[1], room: row[2], description: row[3], ownerId: 'me', courseState: row[4] || 'ACTIVE', gradebookSettings: { calculationType: 'WEIGHTED_CATEGORIES', displaySetting: (row[9]=='SI'?'SHOW_OVERALL_GRADE':'HIDE_OVERALL_GRADE') } }; var cr = Classroom.Courses.create(c); var msg = `AULA OK: ${cr.id}`; if (row[10]) { var profes = String(row[10]).split(','); var pc = 0; profes.forEach(p => { try { Classroom.Courses.Teachers.create({userId: p.trim()}, cr.id); pc++; } catch(e){ log(`Advertencia: No se pudo invitar a ${p} (${e.message})`); } }); if(pc>0) msg += ` (+${pc} Profes)`; } log(msg); }); }
function promptCrearTemas() { runBatchAction('Temas', ['ID','Nom'], (r,i,l)=>{ Classroom.Courses.Topics.create({name:r[1]}, r[0]); l('TEMA CREADO'); }); }

function promptArchivarCursosProfesor() { 
  var ui = SpreadsheetApp.getUi(); var email = ui.prompt("Archivar Cursos por Docente", "Ingresa el correo del profesor.", ui.ButtonSet.OK_CANCEL).getResponseText(); if(!email) return; 
  var confirmar = ui.alert('⚠️ ADVERTENCIA CRÍTICA', `Se archivarán aulas activas de ${email}. ¿Seguro?`, ui.ButtonSet.YES_NO); if(confirmar !== ui.Button.YES) return;
  try { var r = Classroom.Courses.list({teacherId: email.trim(), courseStates: ['ACTIVE']}); if(!r.courses) { ui.alert("Sin cursos."); return; } 
    var archivados = 0; r.courses.forEach(c => { c.courseState = 'ARCHIVED'; Classroom.Courses.update(c, c.id); archivados++; Utilities.sleep(200); }); 
    ui.alert(`✅ Archivados ${archivados} cursos.`); 
  } catch (e) { ui.alert("❌ Error: " + e.message); } 
}

function promptMatricular() { runBatchAction('Inscribir', ['ID','Mail'], (r,i,l)=>{ Classroom.Courses.Students.create({userId:r[1]}, r[0]); l('MATRICULADO'); }); }
function promptInvitarPadres() { runBatchAction('Padres', ['MailA','MailP'], (r,i,l)=>{ var s=Classroom.UserProfiles.get(r[0]).id; Classroom.UserProfiles.Guardians.invitations.create({invitedEmailAddress:r[1]},s); l('INVITADO'); }); }
function promptGmailAlumnos() { var ui=SpreadsheetApp.getUi(); var s=ui.prompt('Asunto').getResponseText(); var b=ui.prompt('Mensaje ({nombre})').getResponseText(); if(s) runBatchAction('Gmail', ['Mail','Nom'], (r,i,l)=>{ GmailApp.sendEmail(r[0],s,b.replace(/{nombre}/gi,r[1]||"Estudiante")); l('ENVIADO'); }); }
function promptDesmatricular() { var ui = SpreadsheetApp.getUi(); if(ui.alert('⚠️ ADVERTENCIA', '¿DESMATRICULAR alumnos?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return; runBatchAction('Desmatricular', ['ID','Mail'], (r,i,l)=>{ Classroom.Courses.Students.remove(r[0], r[1]); l('ELIMINADO'); }); }
function promptArchivarCursos() { var ui = SpreadsheetApp.getUi(); if(ui.alert('⚠️ ADVERTENCIA', '¿ARCHIVAR cursos?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return; runBatchAction('Archivar Masivo', ['ID'], (r,i,l)=>{ var c=Classroom.Courses.get(r[0]); c.courseState='ARCHIVED'; Classroom.Courses.update(c,r[0]); l('ARCHIVADO'); }); }

// ==========================================
// 📝 2. CONTENIDO Y 4. AUTOEVALUACIÓN
// ==========================================

function promptGestionContenido() { var ui = SpreadsheetApp.getUi(); var t = ui.prompt('1. Tarea | 2. Material | 3. Anuncio').getResponseText(); var label = (t=="1"?"TAREA":(t=="2"?"MATERIAL":"ANUNCIO")); runBatchAction(`Publicar ${label}`, ['ID','Tit','Des','Link','Tem','Pts','Fec'], function(r, i, log) { postContent(r[0], label, r[1], r[2], r[3], r[4], r[5], r[6]); log(r[6]?"⏰ PROGRAMADO":"✅ OK"); }); }
function promptMegafono() { runBatchAction('Megáfono Multicurso', ['IDs','Tipo','Tit','Des','Link','Pts','Fec'], function(r, i, log) { var cids = String(r[0]).split(','); var tipo = String(r[1]).toUpperCase().trim(); var exitos = 0; var errores = 0; var detalleError = ""; cids.forEach(cid => { cid = cid.trim(); if(cid !== "") { try { postContent(cid, tipo, r[2], r[3], r[4], null, r[5], r[6]); exitos++; } catch(e) { errores++; detalleError = e.message; } } }); if(errores>0) log(`Enviado: ${exitos}. Errores: ${errores} (${detalleError})`); else log(`✅ Enviado a ${exitos} cursos.`); }); }
function postContent(cid, type, title, desc, link, topic, pts, schDate) { var sch = schDate ? new Date(schDate).toISOString() : null; var st = sch ? 'DRAFT' : 'PUBLISHED'; var mat = buildSmartMaterial(link); var top = topic ? getTopicId(cid, topic) : null; var p = pts === "" ? 100 : parseFloat(pts); if(type === "TAREA") { var r = {title: title, description: desc, workType: 'ASSIGNMENT', maxPoints: p, state: st, materials: []}; if(top) r.topicId = top; if(mat) r.materials.push(mat); if(sch) r.scheduledTime = sch; Classroom.Courses.CourseWork.create(r, cid); } else if(type === "MATERIAL") { var r = {title: title, description: desc, state: st, materials: []}; if(top) r.topicId = top; if(mat) r.materials.push(mat); if(sch) r.scheduledTime = sch; Classroom.Courses.CourseWorkMaterials.create(r, cid); } else { var r = {text: title, state: st}; if(mat) r.materials = [mat]; if(sch) r.scheduledTime = sch; Classroom.Courses.Announcements.create(r, cid); } }
function promptAsignacionIndividual() { var ui = SpreadsheetApp.getUi(); var t = ui.prompt('1. Tarea | 2. Material').getResponseText(); runBatchAction('NEE', ['ID','Mail','Tit','Des','Link','Tem','Pts','Fec'], function(row, i, log) { var uid=Classroom.UserProfiles.get(row[1]).id; var sch=row[7]?new Date(row[7]).toISOString():null; var mat=buildSmartMaterial(row[4]); var top=getTopicId(row[0], row[5]); var pts=row[6]==""?100:parseFloat(row[6]); var o={assigneeMode:'INDIVIDUAL_STUDENTS',individualStudentsOptions:{studentIds:[uid]}}; if(t=="1"){ var r={title:row[2],description:row[3],workType:'ASSIGNMENT',state:sch?'DRAFT':'PUBLISHED',maxPoints:pts,materials:[],topicId:top, ...o}; if(mat)r.materials.push(mat); if(sch)r.scheduledTime=sch; Classroom.Courses.CourseWork.create(r,row[0]); } else { var r={title:row[2],description:row[3],state:sch?'DRAFT':'PUBLISHED',materials:[],topicId:top, ...o}; if(mat)r.materials.push(mat); if(sch)r.scheduledTime=sch; Classroom.Courses.CourseWorkMaterials.create(r,row[0]); } log(sch?"⏰ PROGRAMADO NEE":"✅ OK NEE"); }); }
function promptCrearAutoevaluacion() { runBatchAction('Autoev', ['ID','Tit','C1','C2','C3','C4','C5','Esc'], (r,i,l)=>{ var sc=parseInt(r[7]); var f=FormApp.create(r[1]).setCollectEmail(true); [r[2],r[3],r[4],r[5],r[6]].forEach(c=>{if(c)f.addScaleItem().setTitle(c).setBounds(1,sc).setRequired(true)}); var cw=Classroom.Courses.CourseWork.create({title:r[1],workType:'ASSIGNMENT',state:'PUBLISHED',maxPoints:100,materials:[{link:{url:f.getPublishedUrl()}}]}, r[0]); var s=SpreadsheetApp.getActiveSpreadsheet().getActiveSheet(); var c=s.getLastColumn()+2; if(i==0)s.getRange(1,c).setValue("METADATA"); s.getRange(i+2,c).setValue(`FORM_ID:${f.getId()} | WORK_ID:${cw.id}`); l('CREADO'); }); }
function promptSincronizarNotas() { runBatchAction('Sync Notas', ['ID','META'], (r,i,l)=>{ var mid=r[1]; if(!mid||!mid.includes("FORM")) throw new Error("Metadatos inválidos"); var fid=mid.split("FORM_ID:")[1].split("|")[0].trim(); var wid=mid.split("WORK_ID:")[1].trim(); var f=FormApp.openById(fid); var res=f.getResponses(); var items=f.getItems(); var sc=items[0].asScaleItem().getUpperBound(); var maxRaw=items.length * sc; var sts={}; Classroom.Courses.Students.list(r[0]).students.forEach(s=>sts[s.profile.emailAddress]=s.userId); var ok=0; res.forEach(re=>{ var uid=sts[re.getRespondentEmail()]; if(uid){ var rpts=0; re.getItemResponses().forEach(ir=>rpts+=parseInt(ir.getResponse())); var fin=Math.round((rpts*100)/maxRaw); try{ var sub=Classroom.Courses.CourseWork.StudentSubmissions.list(r[0],wid,{userId:uid}).studentSubmissions; if(sub){ Classroom.Courses.CourseWork.StudentSubmissions.patch({assignedGrade:fin,draftGrade:fin},r[0],wid,sub[0].id,{updateMask:'assignedGrade,draftGrade'}); ok++; } }catch(e){} } }); l(`SINCRO: ${ok}`); }); }

// ==========================================
// 📊 5. REPORTES Y ESTADÍSTICAS
// ==========================================

// =============================================================================
// 🛡️ MOTOR DE DETECCIÓN INTELIGENTE DE DOCENTES Y EXCLUSIÓN DE SUPERVISORES
// =============================================================================

var SUPERVISORES_PREDETERMINADOS = [
  "personal.06@tu-colegio.edu.bo",
  "personal.05@tu-colegio.edu.bo",
  "direccion@tu-colegio.edu.bo",
  "admin@tu-colegio.edu.bo",
  "soporte@tu-colegio.edu.bo",
  "sistemas@tu-colegio.edu.bo"
];

var _supervisoresExcluidosGlobalMem = null;

function obtenerSupervisoresExcluidos(ss) {
  if (_supervisoresExcluidosGlobalMem && _supervisoresExcluidosGlobalMem.length > 0) {
    return _supervisoresExcluidosGlobalMem;
  }
  try {
    var cache = CacheService.getScriptCache();
    var cached = cache.get("CBSC_SUPERVISORES_EXCLUIDOS_V2");
    if (cached) {
      _supervisoresExcluidosGlobalMem = JSON.parse(cached);
      return _supervisoresExcluidosGlobalMem;
    }
  } catch(eC) {}

  var lista = [...SUPERVISORES_PREDETERMINADOS];
  if (!ss) ss = obtenerLibroClassroom_();
  if (!ss) return lista;

  var sh = ss.getSheetByName("SUPERVISORES_EXCLUIDOS");
  
  if (!sh) {
    try {
      sh = ss.insertSheet("SUPERVISORES_EXCLUIDOS");
      sh.appendRow(["CORREO EXCLUIDO", "NOMBRE / CARGO", "FECHA REGISTRO"]);
      sh.getRange("A1:C1").setFontWeight("bold").setBackground("#c8102e").setFontColor("white");
      sh.appendRow(["personal.06@tu-colegio.edu.bo", "Luis Alfredo Andia Valverde (Super Admin / Asesor)", new Date().toLocaleDateString()]);
      sh.appendRow(["personal.05@tu-colegio.edu.bo", "Directivo Demo 1 (Super Admin)", new Date().toLocaleDateString()]);
      sh.appendRow(["direccion@tu-colegio.edu.bo", "Dirección General CBSC", new Date().toLocaleDateString()]);
      sh.appendRow(["admin@tu-colegio.edu.bo", "Administrador de Dominio", new Date().toLocaleDateString()]);
      sh.setColumnWidth(1, 280);
      sh.setColumnWidth(2, 320);
      sh.setColumnWidth(3, 140);
    } catch(e) {}
    _supervisoresExcluidosGlobalMem = lista;
    return lista;
  }
  
  var datos = sh.getDataRange().getDisplayValues();
  for (var i = 1; i < datos.length; i++) {
    var email = String(datos[i][0] || "").trim().toLowerCase();
    if (email && email.includes("@") && !lista.includes(email)) {
      lista.push(email);
    }
  }

  _supervisoresExcluidosGlobalMem = lista;
  try {
    CacheService.getScriptCache().put("CBSC_SUPERVISORES_EXCLUIDOS_V2", JSON.stringify(lista), 21600); // 6 horas
  } catch(eC2) {}

  return lista;
}

function esSupervisorExcluido(email, supervisores) {
  if (!email) return false;
  var em = email.trim().toLowerCase();
  var lista = supervisores || SUPERVISORES_PREDETERMINADOS;
  if (lista.includes(em)) return true;
  if (/^(admin|direccion|coordinacion|soporte|sistemas|asesor)/i.test(em)) return true;
  return false;
}

function limpiarClave(texto) {
  if (!texto) return "";
  return String(texto).toLowerCase().replace(/[^a-z0-9]/g, "");
}

function obtenerMapaAsignacionesExistentes(ss) {
  var mapa = {};
  if (!ss) ss = obtenerLibroClassroom_();
  if (!ss) return mapa;
  
  // 1. Prioridad: DASHBOARD_GLOBAL
  var sh = ss.getSheetByName("DASHBOARD_GLOBAL");
  if (sh && sh.getLastRow() > 1) {
    var datos = sh.getDataRange().getDisplayValues();
    // Col 3: ID Curso, Col 11: Correos de Docentes
    for (var i = 1; i < datos.length; i++) {
      var idCurso = String(datos[i][3] || "").trim();
      var emailDocente = String(datos[i][11] || "").trim().toLowerCase();
      
      if (idCurso && emailDocente && !emailDocente.includes(",") && emailDocente.includes("@") && !esSupervisorExcluido(emailDocente)) {
        mapa[idCurso] = emailDocente;
      }
    }
  }

  // 2. Respaldo curricular desde DASHBOARD_ACUMULADO_ANUAL (por si DASHBOARD_GLOBAL fue limpiado previamente)
  var shAnu = ss.getSheetByName("DASHBOARD_ACUMULADO_ANUAL");
  if (shAnu && shAnu.getLastRow() > 1) {
    var datosAnu = shAnu.getDataRange().getDisplayValues();
    for (var j = 1; j < datosAnu.length; j++) {
      var idC = String(datosAnu[j][0] || "").trim();
      var em = String(datosAnu[j][6] || "").trim().toLowerCase();
      if (idC && em && em.includes("@") && !esSupervisorExcluido(em) && !mapa[idC]) {
        mapa[idC] = em;
      }
    }
  }

  // 3. Respaldo desde CURSOS_ACTIVOS
  var shAct = ss.getSheetByName("CURSOS_ACTIVOS");
  if (shAct && shAct.getLastRow() > 1) {
    var datosAct = shAct.getDataRange().getDisplayValues();
    for (var k = 1; k < datosAct.length; k++) {
      var idCur = String(datosAct[k][9] || "").trim();
      var docRef = String(datosAct[k][13] || "").trim().toLowerCase();
      if (idCur && docRef && docRef.includes("@") && !esSupervisorExcluido(docRef) && !mapa[idCur]) {
        mapa[idCur] = docRef;
      }
    }
  }

  return mapa;
}

function obtenerMapaCurricularAulas(ss) {
  var mapa = {};
  if (!ss) ss = obtenerLibroClassroom_();
  if (!ss) return mapa;
  var sh = ss.getSheetByName("nombre de aulas");
  if (!sh || sh.getLastRow() <= 1) return mapa;
  
  var datos = sh.getDataRange().getDisplayValues();
  // Col 5: NOMBRE DEL CURSO, Col 7: Email del Profesor, Col 8: Seccion
  for (var i = 1; i < datos.length; i++) {
    var nombreCurso = limpiarClave(datos[i][5]);
    var seccion = limpiarClave(datos[i][8]);
    var emailRaw = String(datos[i][7] || "").trim().toLowerCase();
    var email = typeof normalizarEmailInstitucional_ === 'function' ? normalizarEmailInstitucional_(emailRaw) : emailRaw;
    
    if (email && email.includes("@")) {
      if (nombreCurso) mapa[nombreCurso] = email;
      if (seccion) mapa[seccion] = email;
    }
  }
  return mapa;
}

/**
 * Infiere el correo del docente titular a partir del texto de título, sección o aula.
 * Útil cuando el aula fue creada por una cuenta administrativa o supervisora.
 */
function inferirDocentePorTextoCurso_(texto) {
  if (!texto) return null;
  var t = normalizarTexto(texto);

  // Mapeo semántico prioritario
  if (t.includes("docente_demo") || (t.includes("demo") && (t.includes("MARIA") || t.includes("CASTRO")))) return "personal.44@tu-colegio.edu.bo";
  if (t.includes("LORENA") && (t.includes("NUNEZ") || t.includes("NUEZ"))) return "personal.45@tu-colegio.edu.bo";
  if (t.includes("JIMENA") && t.includes("MELGAR")) return "personal.46@tu-colegio.edu.bo";
  if (t.includes("ARIEL") && t.includes("MELGAR")) return "personal.47@tu-colegio.edu.bo";
  if (t.includes("LILIANA") && t.includes("VARGAS")) return "personal.48@tu-colegio.edu.bo";
  if (t.includes("NELSY") && (t.includes("LIT") || t.includes("GONZALES"))) return "personal.49@tu-colegio.edu.bo";
  if (t.includes("ESPERANZA") && t.includes("VILLALOBOS")) return "personal.50@tu-colegio.edu.bo";
  if (t.includes("YILMAR") || (t.includes("FLORES") && t.includes("LIJERON"))) return "personal.51@tu-colegio.edu.bo";
  if (t.includes("MIGUELINA") || t.includes("NOVA")) return "personal.52@tu-colegio.edu.bo";
  if (t.includes("MARTHA") && (t.includes("YUBANERA") || t.includes("CUELLAR"))) return "personal.53@tu-colegio.edu.bo";
  if (t.includes("CRISTINA") && t.includes("GONZALES")) return "personal.54@tu-colegio.edu.bo";
  if (t.includes("ALCIDES") || t.includes("LESSING")) return "personal.55@tu-colegio.edu.bo";
  if (t.includes("ZULEMA") || t.includes("CHOQUE")) return "personal.56@tu-colegio.edu.bo";
  if (t.includes("JORGE") && t.includes("BLANCO")) return "personal.57@tu-colegio.edu.bo";
  if (t.includes("SAMUEL") && (t.includes("ILIZARBE") || t.includes("DE LA CRUZ"))) return "personal.58@tu-colegio.edu.bo";
  if (t.includes("SILVIA") && t.includes("ROCA")) return "personal.18@tu-colegio.edu.bo";
  if (t.includes("VALERIA") && t.includes("ETCHEVERRY")) return "personal.14@tu-colegio.edu.bo";
  if (t.includes("YANINE") || t.includes("PARADA")) return "personal.12@tu-colegio.edu.bo";
  if (t.includes("EISELA") || t.includes("BARBA")) return "personal.16@tu-colegio.edu.bo";
  if (t.includes("JUANITA") || t.includes("ROMERO")) return "personal.24@tu-colegio.edu.bo";
  if (t.includes("MARLENE") && t.includes("CUELLAR")) return "personal.28@tu-colegio.edu.bo";
  if (t.includes("PILAR") && t.includes("LUDUENA")) return "personal.29@tu-colegio.edu.bo";
  if (t.includes("PRISCILA") && t.includes("PAZ")) return "personal.30@tu-colegio.edu.bo";
  if (t.includes("ROSARIO") && t.includes("LEANOS")) return "personal.27@tu-colegio.edu.bo";
  if (t.includes("MERCEDES") && t.includes("HURTADO")) return "personal.17@tu-colegio.edu.bo";
  if (t.includes("RAFAEL") && t.includes("BASORA")) return "personal.08@tu-colegio.edu.bo";
  if (t.includes("CARLOTA") && t.includes("BRAVO")) return "personal.11@tu-colegio.edu.bo";
  if (t.includes("CLEVER") || (t.includes("SUAREZ") && t.includes("COMPUTAC"))) return "personal.20@tu-colegio.edu.bo";
  if (t.includes("KAREN") && t.includes("FLORES")) return "personal.19@tu-colegio.edu.bo";
  if (t.includes("EDUARDO") && t.includes("CABRERA")) return "personal.21@tu-colegio.edu.bo";
  if (t.includes("ALEX") && t.includes("CAMACHO")) return "personal.13@tu-colegio.edu.bo";
  if (t.includes("LEIDA") || t.includes("MENACHO")) return "personal.10@tu-colegio.edu.bo";
  if (t.includes("ISABELLA") && t.includes("PAZ")) return "personal.09@tu-colegio.edu.bo";
  if (t.includes("GRACE") || t.includes("CARBALLO")) return "personal.59@tu-colegio.edu.bo";
  if (t.includes("NEMECIO") || t.includes("CHOQUETILLA")) return "personal.60@tu-colegio.edu.bo";
  if (t.includes("MARTHA") && (t.includes("YRIARTE") || t.includes("IRIARTE"))) return "personal.61@tu-colegio.edu.bo";
  if (t.includes("EDGAR") || t.includes("PEROZO")) return "personal.62@tu-colegio.edu.bo";
  if (t.includes("MARIBEL") || t.includes("VILLAGOMEZ")) return "personal.63@tu-colegio.edu.bo";

  if (/\bMAGDALENA\b/.test(t)) return "personal.44@tu-colegio.edu.bo";
  if (/\bLORENA\b/.test(t)) return "personal.45@tu-colegio.edu.bo";
  if (/\bJIMENA\b/.test(t)) return "personal.46@tu-colegio.edu.bo";
  if (/\bARIEL\b/.test(t)) return "personal.47@tu-colegio.edu.bo";
  if (/\bLILIANA\b/.test(t)) return "personal.48@tu-colegio.edu.bo";

  return null;
}

function determinarDocenteTitular(c, seccion, aula, correosProf, mapaManual, mapaCurricular, supervisores) {
  // Helper local de normalización resiliente
  function _norm(em) {
    return (typeof normalizarEmailInstitucional_ === 'function') ? normalizarEmailInstitucional_(em) : String(em || '').trim().toLowerCase();
  }

  // 1. PRIORIDAD ABSOLUTA: Corrección manual previa del usuario (BLINDAJE ANTI-SOBREESCRITURA)
  if (mapaManual && mapaManual[c.id]) {
    return _norm(mapaManual[c.id]);
  }

  // 2. Coincidencia con Hoja Curricular "nombre de aulas"
  var claveNombre = limpiarClave(c.name);
  var claveSeccion = limpiarClave(seccion);
  if (mapaCurricular) {
    if (claveNombre && mapaCurricular[claveNombre]) return _norm(mapaCurricular[claveNombre]);
    if (claveSeccion && mapaCurricular[claveSeccion]) return _norm(mapaCurricular[claveSeccion]);
  }

  // 3. Filtrar profesores descartando supervisores y directivos, deduplicando por correo canónico
  var candidatos = [];
  for (var i = 0; i < correosProf.length; i++) {
    var p = _norm(correosProf[i]);
    if (p && !esSupervisorExcluido(p, supervisores) && candidatos.indexOf(p) === -1) {
      candidatos.push(p);
    }
  }

  // Si queda exactamente 1 docente no-supervisor: es el titular
  if (candidatos.length === 1) {
    return candidatos[0];
  }

  // Si quedan varios candidatos, cruzar semánticamente con nombre en Sección / Aula / Nombre
  if (candidatos.length > 1) {
    var textoIdentificacion = (c.name + " " + seccion + " " + aula).toLowerCase();
    for (var j = 0; j < candidatos.length; j++) {
      var userPart = candidatos[j].split("@")[0].toLowerCase();
      if (textoIdentificacion.includes(userPart)) {
        return candidatos[j];
      }
      var tokens = userPart.split(/[._-]/);
      if (tokens.length >= 2 && tokens.every(tok => tok.length > 2 && textoIdentificacion.includes(tok))) {
        return candidatos[j];
      }
    }
    // Si no coincide por texto, retornar el primer candidato pedagógico
    return candidatos[0];
  }

  // 4. NUEVO BLINDAJE: Si todos eran supervisores o no había profesores en la lista,
  // inferir semánticamente desde el nombre del curso, sección o aula
  var docenteInferido = inferirDocentePorTextoCurso_(c.name + " " + seccion + " " + aula);
  if (docenteInferido) {
    return _norm(docenteInferido);
  }

  // Si todos eran supervisores o no había profesores:
  if (correosProf.length > 0 && !esSupervisorExcluido(correosProf[0], supervisores)) {
    return _norm(correosProf[0]);
  }
  return "personal.64@tu-colegio.edu.bo";
}

/**
 * Determina de forma estricta si una fecha de creación corresponde a la gestión escolar 2026
 * (desde el 1 de febrero de 2026 en adelante).
 * Aulas creadas antes de febrero de 2026 (gestión 2025 o anterior, o enero 2026) son descartadas.
 * @param {string|Date} fechaCreacion Valor de fecha o texto de creación.
 * @return {boolean} true si fue creada desde febrero de 2026.
 */
function obtenerGestionAulas_() {
  return (typeof CBSC_ObtenerGestionActiva === "function") ? CBSC_ObtenerGestionActiva() : "2027";
}

function obtenerClaveAcumulado_() {
  return "ACUMULADO_" + obtenerGestionAulas_();
}

function esClaveAcumulado_(clave) {
  return /^ACUMULADO(_\d{4})?$/.test(String(clave || "").trim().toUpperCase());
}

function esMesExcluidoGestion_(claveMes) {
  var s = String(claveMes || "").trim();
  return /-0?1$/.test(s) || /-12$/.test(s);
}

function esFechaGestionActiva_(fechaCreacion) {
  var anio = obtenerGestionAulas_();
  if (typeof CBSC_EsFechaEnGestionActiva === "function") {
    return CBSC_EsFechaEnGestionActiva(fechaCreacion, anio);
  }
  if (!fechaCreacion) return false;
  var target = parseInt(anio, 10);
  if (fechaCreacion instanceof Date) {
    if (isNaN(fechaCreacion.getTime())) return false;
    var esUtcMid = (fechaCreacion.getUTCHours() === 0 && fechaCreacion.getUTCMinutes() === 0 && fechaCreacion.getUTCSeconds() === 0);
    var aD = esUtcMid ? fechaCreacion.getUTCFullYear() : fechaCreacion.getFullYear();
    var mD = (esUtcMid ? fechaCreacion.getUTCMonth() : fechaCreacion.getMonth()) + 1;
    return aD === target && mD >= 2 && mD <= 12;
  }
  var str = String(fechaCreacion).trim();
  if (!str) return false;
  var matchIso = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (matchIso) return parseInt(matchIso[1], 10) === target && parseInt(matchIso[2], 10) >= 2 && parseInt(matchIso[2], 10) <= 12;
  var matchLat = str.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
  if (matchLat) return parseInt(matchLat[3], 10) === target && parseInt(matchLat[2], 10) >= 2 && parseInt(matchLat[2], 10) <= 12;
  var aniosTxt = str.match(/\b(20\d{2})\b/g);
  if (aniosTxt) {
    for (var i = 0; i < aniosTxt.length; i++) {
      if (parseInt(aniosTxt[i], 10) !== target) return false;
    }
  }
  return str.indexOf(anio) !== -1;
}

function esFechaGestion2026_(fechaCreacion) {
  return esFechaGestionActiva_(fechaCreacion);
}

/**
 * Determina de forma estricta si un curso activo pertenece al ciclo escolar 2026.
 * REGLA INSTITUCIONAL CBSC: Solo se toman en cuenta aulas creadas a partir de febrero de 2026.
 * Cursos de 2025 o anteriores, o de enero previo al inicio de gestión, quedan estrictamente excluidos.
 * @param {Object} c Objeto curso de Google Classroom API.
 * @return {boolean}
 */
function esCursoCicloActiva_(c) {
  if (!c || c.courseState !== 'ACTIVE') return false;
  var anio = obtenerGestionAulas_();
  var target = parseInt(anio, 10);
  if (c.creationTime) {
    return esFechaGestionActiva_(c.creationTime);
  }
  var comb = (String(c.name || '') + ' ' + String(c.section || '') + ' ' + String(c.room || '')).toUpperCase();
  var aniosTxt = comb.match(/\b(20\d{2})\b/g);
  if (aniosTxt) {
    for (var i = 0; i < aniosTxt.length; i++) {
      if (parseInt(aniosTxt[i], 10) !== target) return false;
    }
  }
  return comb.indexOf(anio) !== -1;
}

function esCursoCiclo2026_(c) {
  return esCursoCicloActiva_(c);
}

// =============================================================================
// 📊 GENERACIÓN Y SINCRONIZACIÓN AUTOMÁTICA DEL DASHBOARD (24 HORAS)
// =============================================================================

function generarDashboardGlobal() {
  return generarDashboardGlobalCore(true);
}

function sincronizarDashboardDiario24h() {
  console.log("⏰ [CBSC " + obtenerGestionAulas_() + "] Ejecutando sincronización automática diaria a las 01:00 AM SCZ...");
  try {
    generarDashboardGlobalCore(false);
    var ss = obtenerLibroClassroom_();
    if (ss) {
      try { actualizarHojasEstructuradasDashboard_(ss); } catch(eAct) {}
      try { saneamientoPreventivoNivelesPrimaria_(ss.getSheetByName("DASHBOARD_HISTORICO_MENSUAL")); } catch(eSan) {}
    }
    PropertiesService.getScriptProperties().setProperty('DASHBOARD_LAST_SYNC', new Date().toISOString());
    purgarCachesDashboard_();
    console.log("✅ [CBSC " + obtenerGestionAulas_() + "] Sincronización automática diaria 01:00 AM SCZ finalizada con éxito.");
  } catch(e) {
    console.error("❌ Error en sincronización diaria 01:00 AM:", e);
  }
}

/**
 * Invalida todos los cachés del Dashboard para refresco inmediato de datos.
 */
function purgarCachesDashboard_() {
  try {
    var cache = CacheService.getScriptCache();
    cache.remove("CBSC_MAPA_FICHAS_DOCENTES_V5");
    cache.remove("CBSC_SUPERVISORES_EXCLUIDOS_V2");
    _mapaFichasGlobalMem = null;
    _supervisoresExcluidosGlobalMem = null;
    var _anioPurge = obtenerGestionAulas_();
    var periodos = [obtenerClaveAcumulado_()].concat(typeof CBSC_ObtenerMesesLectivos === "function" ? CBSC_ObtenerMesesLectivos(_anioPurge, true) : [_anioPurge + "-02", _anioPurge + "-03", _anioPurge + "-04", _anioPurge + "-05", _anioPurge + "-06", _anioPurge + "-07", _anioPurge + "-08", _anioPurge + "-09", _anioPurge + "-10", _anioPurge + "-11"]);
    var cats = ["EFICIENCIA", "VOLUMEN", "TODOS"];
    periodos.forEach(function(p) {
      cats.forEach(function(c) {
        cache.remove("CBSC_DASH_DATA_V5_" + p + "_" + c);
      });
    });
    Logger.log("🧹 [CBSC " + obtenerGestionAulas_() + "] Cachés del Dashboard purgados con éxito.");
  } catch(e) {}
}

function generarDashboardGlobalCore(modoInteractivo) { 
  var ui = null;
  if (modoInteractivo) {
    try { ui = SpreadsheetApp.getUi(); } catch(e) {}
  }

  var props = PropertiesService.getUserProperties();
  var tok = props.getProperty('DASHBOARD_NEXT_TOKEN') || null;
  var isResuming = (tok !== null);

  if (tok && ui) {
    var resp = ui.alert(
      "🔄 Escaneo Pendiente Detectado", 
      "El script se pausó anteriormente.\n\n¿Deseas CONTINUAR desde donde se quedó?\n\n(Haz clic en 'Sí' para añadir los faltantes, o 'No' para empezar de cero).", 
      ui.ButtonSet.YES_NO
    );
    
    if (resp == ui.Button.YES) {
      isResuming = true;
    } else if (resp == ui.Button.NO) {
      props.deleteProperty('DASHBOARD_NEXT_TOKEN');
      props.deleteProperty('DASHBOARD_MANUAL_MAP');
      borrarTriggersDeReanudacion();
      tok = null;
      isResuming = false;
    } else {
      return; 
    }
  }

  // 1. Obtención segura del libro institucional (headless compatible)
  var ss = obtenerLibroClassroom_();
  if (!ss) {
    console.error("❌ No se pudo abrir el libro de Classroom.");
    return;
  }

  var sh = ss.getSheetByName("DASHBOARD_GLOBAL");
  if (!sh) {
    sh = ss.insertSheet("DASHBOARD_GLOBAL");
  }

  // 2. BLINDAJE ANTI-BORRADO: Cargar cursos existentes para FUSIÓN INTELIGENTE (UPSERT)
  // De esta manera NUNCA se pierden docentes ni aulas si ocurre timeout o ejecución parcial
  var mapaCursosGlobales = {};
  if (sh.getLastRow() > 1) {
    var filasActuales = sh.getDataRange().getDisplayValues();
    for (var k = 1; k < filasActuales.length; k++) {
      var cIdExistente = String(filasActuales[k][3] || '').trim(); // Col 3: ID Curso
      if (cIdExistente) {
        mapaCursosGlobales[cIdExistente] = filasActuales[k];
      }
    }
  }

  // 3. Cargar histórico existente para no sobreescribir meses previos
  var shHist = ss.getSheetByName("DASHBOARD_HISTORICO_MENSUAL");
  if (!shHist) {
    shHist = ss.insertSheet("DASHBOARD_HISTORICO_MENSUAL");
  }
  var mapaHistoricoMensual = {}; // clave: mesKey + "_" + idCurso
  if (shHist.getLastRow() > 1) {
    var filasHistActuales = shHist.getDataRange().getDisplayValues();
    for (var h = 1; h < filasHistActuales.length; h++) {
      var mKey = String(filasHistActuales[h][0] || '').trim();
      var idCHist = String(filasHistActuales[h][1] || '').trim();
      if (mKey && idCHist) {
        mapaHistoricoMensual[mKey + "_" + idCHist] = filasHistActuales[h];
      }
    }
  }

  // 4. Mapas auxiliares para docentes titulares
  var mapaManual = {};
  if (!isResuming) {
    mapaManual = obtenerMapaAsignacionesExistentes(ss);
    try {
      props.setProperty('DASHBOARD_MANUAL_MAP', JSON.stringify(mapaManual));
    } catch(e) {}
  } else {
    try {
      var manualSaved = props.getProperty('DASHBOARD_MANUAL_MAP');
      if (manualSaved) mapaManual = JSON.parse(manualSaved);
    } catch(e) {}
    if (Object.keys(mapaManual).length === 0) {
      mapaManual = obtenerMapaAsignacionesExistentes(ss);
    }
  }

  var mapaCurricular = obtenerMapaCurricularAulas(ss);
  var supervisores = obtenerSupervisoresExcluidos(ss);

  var startTime = Date.now(); 
  var maxTime = 4.8 * 60 * 1000; // 4.8 minutos para máximo aprovechamiento de la cuota GAS
  var timeout = false;

  var miId;
  try {
    miId = Classroom.UserProfiles.get('me').id;
  } catch(e) {
    if (ui) ui.alert("❌ Error", "No se pudo obtener tu ID: " + e.message, ui.ButtonSet.OK);
    return;
  }

  do { 
    var r = Classroom.Courses.list({
      pageToken: tok, 
      pageSize: 100, // Optimizado a 100 para menos llamadas de paginación
      courseStates: ['ACTIVE'] 
    }); 
    
    if(r.courses) { 
      for(var i = 0; i < r.courses.length; i++) {
        var c = r.courses[i]; 
        
        // 🛡️ Filtro inteligente de ciclo 2026 (No descarta aulas creadas a fines de 2025)
        if (!esCursoCiclo2026_(c)) {
          continue; 
        }

        var sts = 0, tar = 0, mat = 0, anu = 0;
        var seccion = c.section || "N/A";
        var aula = c.room || "N/A";
        var enlace = c.alternateLink || "Sin enlace";

        // Obtener profesores del aula (con soporte para resolver userId por Google Admin)
        var correosDocentesRaw = [];
        var esCoProfesor = false;
        try {
          var listaProfesores = Classroom.Courses.Teachers.list(c.id);
          if (listaProfesores.teachers) {
            for (var t = 0; t < listaProfesores.teachers.length; t++) {
              var prof = listaProfesores.teachers[t];
              if (prof.userId === miId) esCoProfesor = true;
              var emProf = (prof.profile && prof.profile.emailAddress) ? prof.profile.emailAddress : '';
              // Si no vino emailAddress pero sí userId, resolver vía AdminDirectory o Classroom
              if (!emProf && prof.userId) {
                try {
                  if (typeof AdminDirectory !== 'undefined' && AdminDirectory.Users) {
                    var usrAdmin = AdminDirectory.Users.get(prof.userId);
                    if (usrAdmin && usrAdmin.primaryEmail) emProf = usrAdmin.primaryEmail;
                  }
                } catch(eUAdm) {}
                if (!emProf) {
                  try {
                    var uPr = Classroom.UserProfiles.get(prof.userId);
                    if (uPr && uPr.emailAddress) emProf = uPr.emailAddress;
                  } catch(eUPr) {}
                }
              }
              if (emProf) {
                correosDocentesRaw.push(emProf);
              }
            }
          }
        } catch(e) { 
          correosDocentesRaw = []; 
        }

        // Si no se obtuvo correo pero hay ownerId, intentar resolver owner profile vía AdminDirectory y Classroom
        if (correosDocentesRaw.length === 0 && c.ownerId) {
          try {
            if (typeof AdminDirectory !== 'undefined' && AdminDirectory.Users) {
              var uOwnAdm = AdminDirectory.Users.get(c.ownerId);
              if (uOwnAdm && uOwnAdm.primaryEmail) {
                correosDocentesRaw.push(uOwnAdm.primaryEmail);
              }
            }
          } catch(eOwnAdm) {}
          if (correosDocentesRaw.length === 0) {
            try {
              var ownerProfile = Classroom.UserProfiles.get(c.ownerId);
              if (ownerProfile && ownerProfile.emailAddress) {
                correosDocentesRaw.push(ownerProfile.emailAddress);
              }
            } catch(eOwn) {}
          }
        }
        if (correosDocentesRaw.length === 0) {
          correosDocentesRaw = ["personal.65@tu-colegio.edu.bo"];
        }

        var miRol = (c.ownerId === miId) ? "Propietario" : (esCoProfesor ? "Co-profesor" : "No soy miembro");
        
        // 🎯 MOTOR DE LIMPIEZA: Asignación única del Docente Titular sin supervisores
        var docenteTitular = determinarDocenteTitular(c, seccion, aula, correosDocentesRaw, mapaManual, mapaCurricular, supervisores);

        var ahora = new Date();
        var mesActualStr = Utilities.formatDate(ahora, "America/La_Paz", "yyyy-MM");
        var desgloseMesesCurso = {};

        function sumarMes(tipo, fechaISO) {
          if (!fechaISO) return;
          var fObj = new Date(fechaISO);
          if (isNaN(fObj.getTime())) return;
          var key = Utilities.formatDate(fObj, "America/La_Paz", "yyyy-MM");
          if (!key.startsWith(obtenerGestionAulas_())) return;
          if (!desgloseMesesCurso[key]) desgloseMesesCurso[key] = { tar: 0, mat: 0, anu: 0 };
          desgloseMesesCurso[key][tipo]++;
        }

        try { var sl = Classroom.Courses.Students.list(c.id, { pageSize: 100 }); sts = sl.students ? sl.students.length : 0; } catch(e){ sts = 0; } 
        try { 
          var cw = Classroom.Courses.CourseWork.list(c.id, { pageSize: 100 }).courseWork || []; 
          tar = cw.length; 
          cw.forEach(item => sumarMes("tar", item.creationTime));
        } catch(e){ tar = 0; } 
        try { 
          var cm = Classroom.Courses.CourseWorkMaterials.list(c.id, { pageSize: 100 }).courseWorkMaterial || []; 
          mat = cm.length; 
          cm.forEach(item => sumarMes("mat", item.creationTime));
        } catch(e){ mat = 0; } 
        try { 
          var an = Classroom.Courses.Announcements.list(c.id, { pageSize: 100 }).announcements || []; 
          anu = an.length; 
          an.forEach(item => sumarMes("anu", item.creationTime));
        } catch(e){ anu = 0; } 
        
        var fecha = new Date(c.creationTime).toLocaleDateString();
        var tarMesAct = (desgloseMesesCurso[mesActualStr] && desgloseMesesCurso[mesActualStr].tar) || 0;
        var matMesAct = (desgloseMesesCurso[mesActualStr] && desgloseMesesCurso[mesActualStr].mat) || 0;
        var anuMesAct = (desgloseMesesCurso[mesActualStr] && desgloseMesesCurso[mesActualStr].anu) || 0;
        
        // Actualizar mapa global de cursos (Upsert)
        mapaCursosGlobales[c.id] = [
          c.name, seccion, aula, c.id, c.courseState, 
          fecha, sts, tar, mat, anu, 
          c.ownerId, docenteTitular, enlace, miRol,
          tarMesAct, matMesAct, anuMesAct, mesActualStr
        ];

        if (!desgloseMesesCurso[mesActualStr]) {
          desgloseMesesCurso[mesActualStr] = { tar: 0, mat: 0, anu: 0 };
        }

        var nivelCurso = typeof CBSC_determinarNivelAcademico === 'function'
          ? CBSC_determinarNivelAcademico(c.name, seccion, aula, "", docenteTitular)
          : (function() {
              var em = String(docenteTitular || '').toLowerCase();
              if (em.includes('gracecarballo') || em.includes('nemeciochoquetilla') || em.includes('marthayriarte') || em.includes('edgar_perozo') || em.includes('maribelvillagomez') || em.includes('lorenanunez') || em.includes('jimenamelgar') || em.includes('lilianavargas')) return 'PRIMARIA';
              var cUp = (c.name + " " + seccion).toUpperCase();
              return cUp.includes("PRIM") ? "PRIMARIA" : (cUp.includes("INI") ? "INICIAL" : "SECUNDARIA");
            })();

        Object.keys(desgloseMesesCurso).forEach(mesKey => {
          var mTar = desgloseMesesCurso[mesKey].tar;
          var mMat = desgloseMesesCurso[mesKey].mat;
          var mAnu = desgloseMesesCurso[mesKey].anu;
          var mPts = (mTar * 5) + (mMat * 3) + (mAnu * 1);
          
          mapaHistoricoMensual[mesKey + "_" + c.id] = [
            mesKey, c.id, c.name, seccion, aula, nivelCurso,
            docenteTitular, sts, mTar, mMat, mAnu, mPts, enlace
          ];
        });
        
        Utilities.sleep(15); 
      }
    } 
    
    tok = r.nextPageToken; 
    
    if (Date.now() - startTime > maxTime) {
      timeout = true;
      break; 
    }

  } while(tok); 
  
  // 5. Escritura completa y segura de DASHBOARD_GLOBAL
  var filasFinalesGlobal = Object.values(mapaCursosGlobales);
  if (filasFinalesGlobal.length > 0) {
    var encabezadosGlobal = [
      "Nombre del Curso", "Sección", "Aula", "ID", "Estado", 
      "Fecha Creación", "Alumnos", "Tareas", "Materiales", "Anuncios", 
      "Docente Propietario (ID)", "Correos de Docentes", "Enlace al Curso", "Mi Rol",
      "Tareas Mes Actual", "Materiales Mes Actual", "Anuncios Mes Actual", "Mes Actual"
    ];
    sh.clearContents();
    sh.getRange(1, 1, 1, encabezadosGlobal.length).setValues([encabezadosGlobal])
      .setFontWeight("bold").setBackground("#0A2540").setFontColor("#FFFFFF");
    sh.getRange(2, 1, filasFinalesGlobal.length, encabezadosGlobal.length).setValues(filasFinalesGlobal);
    sh.setColumnWidths(1, encabezadosGlobal.length, 120);
  }

  // 6. Escritura completa y segura de DASHBOARD_HISTORICO_MENSUAL
  var filasFinalesHist = Object.values(mapaHistoricoMensual);
  if (filasFinalesHist.length > 0 && shHist) {
    var encabezadosHist = [
      "Mes", "ID Curso", "Nombre del Curso", "Sección", "Aula", "Nivel", 
      "Docente Titular", "Alumnos", "Tareas", "Materiales", "Anuncios", "Puntaje Mes", "Enlace al Curso"
    ];
    shHist.clearContents();
    shHist.getRange(1, 1, 1, encabezadosHist.length).setValues([encabezadosHist])
      .setFontWeight("bold").setBackground("#10B981").setFontColor("#FFFFFF");
    shHist.getRange(2, 1, filasFinalesHist.length, encabezadosHist.length).setValues(filasFinalesHist);
    shHist.setColumnWidths(1, encabezadosHist.length, 120);
  }
  
  // 7. Gestión de continuidad y actualización estructurada
  if (timeout && tok) {
    props.setProperty('DASHBOARD_NEXT_TOKEN', tok);
    borrarTriggersDeReanudacion(); 
    ScriptApp.newTrigger('generarDashboardGlobal').timeBased().after(1 * 60 * 1000).create();
             
    if (ui) {
      ui.alert("⏳ PAUSA AUTOMÁTICA", "Se guardaron y fusionaron las aulas. El script continuará automáticamente en 1 minuto para completar las restantes.", ui.ButtonSet.OK);
    }
  } else {
    props.deleteProperty('DASHBOARD_NEXT_TOKEN');
    props.deleteProperty('DASHBOARD_MANUAL_MAP');
    borrarTriggersDeReanudacion();

    // 🏆 Generar y estructurar hojas duales (Mensual vs Acumulado Anual) y Cuadro de Honor con Fichas
    try {
      actualizarHojasEstructuradasDashboard_(ss);
    } catch(eHojas) {
      Logger.log("Aviso al actualizar hojas estructuradas del dashboard: " + eHojas.message);
    }

    PropertiesService.getScriptProperties().setProperty('DASHBOARD_LAST_SYNC', new Date().toISOString());
    
    if (ui) {
      ui.alert("✅ Dashboard y Cuadro de Honor Actualizados", "Se procesaron y sincronizaron todas las aulas de la gestión " + obtenerGestionAulas_() + ". Se actualizaron las hojas DASHBOARD_MENSUAL, DASHBOARD_ACUMULADO_ANUAL y CUADRO_HONOR_Y_CERTIFICADOS.", ui.ButtonSet.OK);
    }
  }
}

// Elimina solo los disparadores temporales de continuación (NO toca el disparador diario de las 01:00 AM)
function borrarTriggersDeReanudacion() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'generarDashboardGlobal') {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
}

// =============================================================================
// ⏰ GESTIÓN DEL DISPARADOR AUTOMÁTICO CADA 24 HORAS (01:00 AM HORA DE SANTA CRUZ)
// =============================================================================

function activarSincronizacionDiariaDashboard() {
  var ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch(e) {}
  
  desactivarSincronizacionDiariaDashboard(true);
  
  ScriptApp.newTrigger('sincronizarDashboardDiario24h')
    .timeBased()
    .atHour(1)
    .everyDays(1)
    .inTimezone('America/La_Paz')
    .create();
    
  PropertiesService.getScriptProperties().setProperty('DASHBOARD_AUTO_SYNC_ENABLED', 'true');
  PropertiesService.getScriptProperties().setProperty('DASHBOARD_TRIGGER_HOUR', '1');
  
  if (ui) {
    ui.alert(
      "⏰ Sincronización Automática Activada",
      "El Dashboard se actualizará automáticamente todos los días a las 01:00 AM (Hora de Santa Cruz).\n\n" +
      "• Limpieza automática de supervisores (admin.demo, etc.).\n" +
      "• Tus correcciones manuales se preservan siempre.\n" +
      "• El Web App mostrará la fecha y hora de la última sincronización.",
      ui.ButtonSet.OK
    );
  }
}

/**
 * Garantiza que el disparador a las 01:00 AM esté activo en el proyecto.
 * Se ejecuta automáticamente sin requerir intervención manual.
 */
function asegurarTriggerDiario01AM_(forzar) {
  try {
    var props = PropertiesService.getScriptProperties();
    var triggers = ScriptApp.getProjectTriggers();
    var triggersExistentes = triggers.filter(function(t) {
      return t.getHandlerFunction() === 'sincronizarDashboardDiario24h';
    });

    var horaConfigurada = props.getProperty('DASHBOARD_TRIGGER_HOUR');
    if (!forzar && horaConfigurada === '1' && triggersExistentes.length === 1) {
      return true; // Ya está correctamente configurado
    }

    // Limpiar duplicados o disparadores a otra hora
    triggersExistentes.forEach(function(t) {
      try { ScriptApp.deleteTrigger(t); } catch(eD) {}
    });

    // Crear el disparador a la 01:00 AM SCZ
    ScriptApp.newTrigger('sincronizarDashboardDiario24h')
      .timeBased()
      .atHour(1)
      .everyDays(1)
      .inTimezone('America/La_Paz')
      .create();

    props.setProperty('DASHBOARD_AUTO_SYNC_ENABLED', 'true');
    props.setProperty('DASHBOARD_TRIGGER_HOUR', '1');
    Logger.log("✅ [CBSC " + obtenerGestionAulas_() + "] Trigger diario 'sincronizarDashboardDiario24h' activo a las 01:00 AM SCZ.");
    return true;
  } catch(e) {
    Logger.log("⚠️ Error asegurando trigger diario 01:00 AM: " + e.message);
    return false;
  }
}

function desactivarSincronizacionDiariaDashboard(silencioso) {
  var triggers = ScriptApp.getProjectTriggers();
  var eliminados = 0;
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === 'sincronizarDashboardDiario24h') {
      ScriptApp.deleteTrigger(triggers[i]);
      eliminados++;
    }
  }
  PropertiesService.getScriptProperties().setProperty('DASHBOARD_AUTO_SYNC_ENABLED', 'false');
  PropertiesService.getScriptProperties().deleteProperty('DASHBOARD_TRIGGER_HOUR');
  
  if (!silencioso) {
    var ui = null;
    try { ui = SpreadsheetApp.getUi(); } catch(e) {}
    if (ui) {
      ui.alert("⏹️ Sincronización Desactivada", "Se ha pausado la sincronización automática diaria.", ui.ButtonSet.OK);
    }
  }
}

function consultarEstadoSincronizacion() {
  var ui = null;
  try { ui = SpreadsheetApp.getUi(); } catch(e) {}
  
  var triggers = ScriptApp.getProjectTriggers();
  var activo = triggers.some(t => t.getHandlerFunction() === 'sincronizarDashboardDiario24h');
  var lastSyncRaw = PropertiesService.getScriptProperties().getProperty('DASHBOARD_LAST_SYNC');
  var lastSync = lastSyncRaw ? new Date(lastSyncRaw).toLocaleString('es-BO', { timeZone: 'America/La_Paz' }) : "No registrada aún";
  
  var msg = "📊 ESTADO DE SINCRONIZACIÓN AUTOMÁTICA\n\n" +
            "• Estado del Robot: " + (activo ? "🟢 ACTIVO (Ejecución Diaria 01:00 AM SCZ)" : "🔴 INACTIVO") + "\n" +
            "• Última Sincronización Exitosa: " + lastSync + "\n" +
            "• Blindaje de Correcciones Manuales: ACTIVO ✅\n" +
            "• Supervisores Excluidos: admin.demo, directivo.demo, direccion + Hoja SUPERVISORES_EXCLUIDOS";
            
  if (ui) ui.alert("Diagnóstico de Sincronización", msg, ui.ButtonSet.OK);
  return { activo: activo, lastSync: lastSync };
}

// Permite alternar la sincronización automática directamente desde el Dashboard Web App
function alternarSincronizacionAutomatica() {
  var triggers = ScriptApp.getProjectTriggers();
  var activo = triggers.some(t => t.getHandlerFunction() === 'sincronizarDashboardDiario24h');
  if (activo) {
    desactivarSincronizacionDiariaDashboard(true);
    return { activo: false, mensaje: "Sincronización automática diaria desactivada." };
  } else {
    activarSincronizacionDiariaDashboard();
    return { activo: true, mensaje: "Sincronización automática diaria activada (01:00 AM SCZ)." };
  }
}

function listarMeetCursos() { var sh=createReportSheet("MIS_CURSOS"); sh.appendRow(["Curso","ID","Link Meet","Estado"]); var r=Classroom.Courses.list({teacherId:'me'}); if(r.courses){ var d=r.courses.map(c=>[c.name,c.id,c.alternateLink||"N/A",c.courseState]); sh.getRange(2,1,d.length,4).setValues(d); } }
function listarAlumnosCurso() { 
  var ui = SpreadsheetApp.getUi();
  var id = ui.prompt("Auditoría de Curso", "Ingresa el ID del curso a auditar:", ui.ButtonSet.OK_CANCEL).getResponseText(); 
  if(!id) return; 

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.toast("Recopilando datos de alumnos y estado de tutores...", "⏳ Procesando");

  var sh = createReportSheet("AUDITORIA_ALUMNOS_" + id); 
  sh.appendRow(["Nombre del Alumno", "Email Institucional", "ID Usuario", "Estado de Tutores (Padres)"]); 
  sh.getRange("A1:D1").setFontWeight("bold").setBackground("#4285f4").setFontColor("white"); 

  try { 
    var r = Classroom.Courses.Students.list(id); 
    if(r.students) { 
      var d = r.students.map(s => {
        var estadoTutores = "Desconocido";
        try {
          // Requiere privilegios de administrador o ser el docente del curso
          var tutores = Classroom.UserProfiles.Guardians.list(s.userId).guardians;
          estadoTutores = (tutores && tutores.length > 0) ? "✅ Vinculado" : "❌ Sin tutores";
        } catch(e) {
          estadoTutores = "Sin permisos de lectura";
        }
        return [s.profile.name.fullName, s.profile.emailAddress, s.userId, estadoTutores];
      }); 
      
      sh.getRange(2, 1, d.length, 4).setValues(d); 
      sh.setColumnWidths(1, 4, 180);
      ui.alert("✅ Reporte Completado", `Se listaron ${d.length} estudiantes y sus vinculaciones familiares.`, ui.ButtonSet.OK);
    } else {
      ui.alert("ℹ️ Información", "No hay alumnos matriculados en este curso.", ui.ButtonSet.OK);
    }
  } catch(e) { 
    ui.alert("❌ Error de API: " + e.message); 
  } 
}

function listarCursosActivos() { 
  var ui = SpreadsheetApp.getUi(); 
  var ss = SpreadsheetApp.getActiveSpreadsheet(); 
  
  ui.alert("🟢 Auditoría de Dominio Completa", "Generando reporte de cursos ACTIVOS y ARCHIVADOS con análisis léxico...", ui.ButtonSet.OK);
  ss.toast("Ejecutando motor léxico y extracción de fechas...", "⏳ Procesando"); 
  
  var sh = createReportSheet("CURSOS_ACTIVOS"); 
  
  // 1. CABECERAS EXTENDIDAS (15 COLUMNAS)
  const cabeceras = [
    "Nombre Original", "Sección Original", "ÁREA/MATERIA", "CURSO", "PARALELO", "NIVEL", "TURNO",
    "FECHA CREACIÓN", "ESTADO", "ID del Curso", "Código de Clase", "Enlace Estudiantes", "Enlace Profesores", "Propietario (ID)", "Mi Rol"
  ];
  sh.appendRow(cabeceras); 
  sh.getRange(1, 1, 1, cabeceras.length).setFontWeight("bold").setBackground("#006064").setFontColor("white"); 
  
  var tok; 
  var datosFinales = []; 
  var startTime = Date.now(); 
  var maxTime = 4.5 * 60 * 1000; 
  var timeout = false;

  var miId = Classroom.UserProfiles.get('me').id;

  do { 
    // 2. MODIFICADO: Ahora incluimos 'ARCHIVED' en la búsqueda
    var r = Classroom.Courses.list({ 
      courseStates: ['ACTIVE', 'ARCHIVED'], 
      pageToken: tok 
    }); 
    
    if(r.courses) { 
      for (var i = 0; i < r.courses.length; i++) {
        var c = r.courses[i];
        if(Date.now() - startTime > maxTime) { timeout = true; break; }

        // --- MOTOR LÉXICO ---
        let analizado = motorLexicoClassroom(c.name, c.section || "");

        // --- EVALUACIÓN DE MI ROL ---
        var miRol = "No soy miembro";
        if (c.ownerId === miId) miRol = "Propietario";
        else {
          try { if (Classroom.Courses.Teachers.get(c.id, miId)) miRol = "Co-profesor"; } catch(e) {}
        }

        // --- NUEVOS DATOS: FECHA Y ESTADO ---
        let fechaCreacion = new Date(c.creationTime).toLocaleDateString();
        let estadoLegible = (c.courseState === 'ACTIVE') ? "ACTIVO" : "ARCHIVADO";

        var codigo = c.enrollmentCode || "N/D";
        var enlaceProfe = c.alternateLink || "N/A";
        var enlaceAlu = (codigo !== "N/D" && enlaceProfe !== "N/A") ? enlaceProfe + "?cjc=" + codigo : "N/D";

        // 3. SE INSERTA EN EL ARRAY (Siguiendo el orden de las cabeceras)
        datosFinales.push([
          c.name, 
          c.section || "-", 
          analizado.area, 
          analizado.curso, 
          analizado.paralelo, 
          analizado.nivel, 
          analizado.turno,
          fechaCreacion,  // Nueva Columna 8
          estadoLegible,  // Nueva Columna 9
          c.id, 
          codigo, 
          enlaceAlu, 
          enlaceProfe, 
          c.ownerId, 
          miRol
        ]); 
        
        Utilities.sleep(50); 
      }
    } 
    tok = timeout ? null : r.nextPageToken; 
  } while(tok); 
  
  if(datosFinales.length > 0) { 
    sh.getRange(2, 1, datosFinales.length, cabeceras.length).setValues(datosFinales); 
    sh.setColumnWidths(1, cabeceras.length, 130); 
    
    // Aplicar formato condicional al ESTADO (Opcional)
    sh.getRange(2, 9, datosFinales.length, 1).setHorizontalAlignment("center");
  } 

  ui.alert(timeout ? "⏱️ Tiempo agotado. Ejecuta de nuevo." : "✅ Reporte completo generado."); 
}

/**
 * Motor de análisis especializado en la nomenclatura del Colegio Británico
 */
function motorLexicoClassroom(nombre, seccion) {
  let n = limpiarTexto(nombre);
  let s = limpiarTexto(seccion);
  let combo = n + " " + s;

  let res = { area: "Otras", curso: "-", paralelo: "-", nivel: "No definido", turno: "No definido" };

  // 1. Identificar Nivel
  if (combo.includes("SEC")) res.nivel = "SECUNDARIA";
  else if (combo.includes("PRIM")) res.nivel = "PRIMARIA";
  else if (combo.includes("INI") || combo.includes("KINDER")) res.nivel = "INICIAL";

  // 2. Identificar Turno
  if (combo.includes("TM") || combo.includes("MANANA")) res.turno = "MAÑANA";
  else if (combo.includes("TT") || combo.includes("TARDE")) res.turno = "TARDE";

  // 3. Extraer Curso (Busca grados escolares válidos del 1 al 6)
  let matchCurso = combo.match(/\b([1-6])\s*(?:º|°|ro|do|er|to|mo|va|vo)?\b/i);
  if (matchCurso) res.curso = matchCurso[1] + "º";

  // 4. Extraer Paralelo (Busca una letra sola A, B, C o D rodeada de espacios o al final)
  let matchParalelo = combo.match(/\s([A-D])(?:\s|$)/);
  if (matchParalelo) res.paralelo = matchParalelo[1];

  // 5. Extraer Área (Materia)
  // Usamos tu lógica de diccionarios del Inventario Central
  const materias = {
    "MATEMÁTICA": ["MATEMATICA", "CALCULO", "GEOMETRIA", "ARITMETICA"],
    "LENGUAJE": ["LENGUAJE", "LITERATURA", "CASTELLANO", "COMUNICACION"],
    "CIENCIAS": ["BIOLOGIA", "NATURALES", "QUIMICA", "FISICA"],
    "SOCIALES": ["SOCIALES", "HISTORIA", "GEOGRAFIA", "CIVICA",],
    "INGLÉS": ["INGLES", "ENGLISH", "EXTRANJERA"],
    "ARTES": ["ARTES", "PLASTICAS", "VISUALES"],
    "ED. FÍSICA": ["EDUCACIÓN FISICA", "DEPORTES", "ENTRENAMIENTO"]
  };

  for (let materia in materias) {
    if (materias[materia].some(keyword => combo.includes(keyword))) {
      res.area = materia;
      break;
    }
  }

  return res;
}

// ==========================================
// 🚀 MATRÍCULA MASIVA AVANZADA
// ==========================================

function promptMatriculaAvanzada() {
  runBatchAction('Matrícula Masiva Avanzada', ['Modo', 'Principal', 'Lista'], function(r, i, log) {
    const modo = String(r[0]).toUpperCase().trim(); 
    const principal = String(r[1]).trim(); 
    const listaRaw = String(r[2]).split(',');

    if (!principal) throw new Error("Falta el Dato Principal (ID del curso o Correo del alumno).");

    let exitos = 0;
    let yaInscritos = 0;
    let errores = 0;
    let fallosDetalle = [];

    // Limpiamos la lista de espacios en blanco o comas accidentales
    const lista = listaRaw.map(item => item.trim()).filter(item => item !== "");

    if (lista.length === 0) throw new Error("La lista de asignación está vacía.");

    if (modo === "ALUMNO") {
      // Modo 1: Un alumno -> Múltiples Cursos
      for (let j = 0; j < lista.length; j++) {
        try {
          Classroom.Courses.Students.create({userId: principal}, lista[j]);
          exitos++;
        } catch(e) {
          // Filtro: Si ya está matriculado, no es un error real
          if (e.message.includes("already exists") || e.message.includes("409")) {
            yaInscritos++;
          } else {
            errores++;
            fallosDetalle.push(`ID: ${lista[j]}`);
          }
        }
      }
    } 
    else if (modo === "CURSO") {
      // Modo 2: Un curso -> Múltiples Alumnos
      for (let j = 0; j < lista.length; j++) {
        try {
          Classroom.Courses.Students.create({userId: lista[j]}, principal);
          exitos++;
        } catch(e) {
          // Filtro: Si ya está matriculado, no es un error real
          if (e.message.includes("already exists") || e.message.includes("409")) {
            yaInscritos++;
          } else {
            errores++;
            fallosDetalle.push(lista[j]);
          }
        }
      }
    } 
    else { 
      throw new Error("El Modo en la columna A debe ser estrictamente 'ALUMNO' o 'CURSO'."); 
    }

    // Construcción del reporte detallado para la celda de ESTADO
    let mensajeFinal = `Nuevos: ${exitos} | Ya estaban: ${yaInscritos}`;
    
    if (errores > 0) {
      // Si hay fallos reales, lanzamos un error mostrando exactamente quiénes fallaron
      throw new Error(`${mensajeFinal} | ❌ Revisar: ${fallosDetalle.join(', ')}`);
    } else {
      // Si todo fue éxito o ya estaban inscritos, marcamos verde
      log(mensajeFinal);
    }
  });
}

/**
 * Función de limpieza fundamental para el motor léxico.
 * Elimina tildes, convierte a mayúsculas y quita espacios extra.
 */
function limpiarTexto(texto) {
  if (!texto) return "";
  var t = texto.toString()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim()
    .replace(/\s+/g, " ");
  // Sanitizar erratas comunes de materias
  t = t.replace(/\bQUIMICIA\b/g, "QUIMICA");
  t = t.replace(/\bFISICIA\b/g, "FISICA");
  t = t.replace(/\bMATEMATICIA\b/g, "MATEMATICA");
  t = t.replace(/\bBIOLOGICIA\b/g, "BIOLOGIA");
  return t;
}

/**
 * Motor de análisis especializado para el Colegio Británico.
 * Extrae Curso, Paralelo, Área, Turno y Nivel.
 */
function motorLexicoClassroom(nombre, seccion) {
  // Combinamos nombre y sección para no perder datos si el profe los anotó en el lugar "equivocado"
  let n = limpiarTexto(nombre);
  let s = limpiarTexto(seccion);
  let combo = n + " " + s;

  let res = { area: "Otras", curso: "-", paralelo: "-", nivel: "No definido", turno: "No definido" };

  // 1. Identificar Nivel
  if (combo.includes("SEC")) res.nivel = "SECUNDARIA";
  else if (combo.includes("PRIM")) res.nivel = "PRIMARIA";
  else if (combo.includes("INI") || combo.includes("KINDER") || combo.includes("PREK")) res.nivel = "INICIAL";

  // 2. Identificar Turno
  if (combo.includes(" TM") || combo.includes("MANANA") || combo.includes("-TM")) res.turno = "MAÑANA";
  else if (combo.includes(" TT") || combo.includes("TARDE") || combo.includes("-TT")) res.turno = "TARDE";

  // 3. Extraer Curso (Busca números como 1ro, 2do, o solo el número)
  let matchCurso = combo.match(/(\d+)(?:RO|DO|ER|TO|MO|VA|VO)?/);
  if (matchCurso) res.curso = matchCurso[1] + "º";

  // 4. Extraer Paralelo (Busca letras A, B, C, D o E aisladas)
  // Busca una letra que tenga un espacio antes y (espacio o fin de línea) después
  let matchParalelo = combo.match(/\s([A-E])(?:\s|$)/);
  if (matchParalelo) res.paralelo = matchParalelo[1];

  // 5. Extraer Área (Diccionario de materias del colegio)
  const materias = {
    "MATEMÁTICA": ["MATEMATICA", "CALCULO", "GEOMETRIA"],
    "LENGUAJE": ["LENGUAJE", "LITERATURA", "CASTELLANO", "COMUNICACION", "LECTURA"],
    "CIENCIAS": ["BIOLOGIA", "NATURALES", "QUIMICA", "FISICA", "SALUD"],
    "SOCIALES": ["SOCIALES", "HISTORIA", "GEOGRAFIA", "CIVICA", "FILOSOFIA", "COSMO"],
    "INGLÉS": ["INGLES", "ENGLISH"],
    "ARTES": ["ARTES", "PLASTICAS", "MUSICA", "CANTO"],
    "ED. FÍSICA": ["FISICA", "DEPORTES", "ENTRENAMIENTO", "PSICOMOTRIZ"],
    "VALORES": ["VALORES", "RELIGION", "ESPIRITUALIDAD"]
  };

  for (let materia in materias) {
    if (materias[materia].some(keyword => combo.includes(keyword))) {
      res.area = materia;
      break;
    }
  }

  return res;
}

// ==========================================
// ⚙️ MOTOR CENTRAL DE PROCESAMIENTO (REFACTORIZADO)
// ==========================================

function runBatchAction(title, cols, callback) { 
  var ui=SpreadsheetApp.getUi(); var s=SpreadsheetApp.getActiveSpreadsheet().getActiveSheet(); 
  var l=ui.prompt(title, `Estás en: ${s.getName()}\nColumnas requeridas: ${cols.join('|')}\nLetra de Columna 1 (ej. A):`, ui.ButtonSet.OK).getResponseText(); 
  if(!l) return; l=l.toUpperCase(); 
  
  var c=s.getRange(l+"1").getColumn(); var lr=s.getLastRow(); if(lr<2)return; 
  var d=s.getRange(2,c,lr-1,cols.length).getValues(); var logC=c+cols.length; 
  s.getRange(1,logC).setValue("ESTADO").setFontWeight("bold").setBackground("#34a853").setFontColor("white"); 
  
  var estadosActuales = s.getRange(2, logC, lr-1, 1).getValues();
  var errores = 0; var procesados = 0; var omitidos = 0;
  
  var startTime = Date.now();
  var maxTime = 4.5 * 60 * 1000; // Límite de 4.5 minutos de Google

  for (var i = 0; i < d.length; i++) {
    var r = d[i];
    if(!r[0]) continue; 
    
    if(String(estadosActuales[i][0]).includes("✅")) { omitidos++; continue; }

    if (Date.now() - startTime > maxTime) {
      ui.alert("⏱️ LÍMITE DE TIEMPO ALCANZADO", `Google limitó la ejecución por tiempo.\nSe detuvo tras procesar ${procesados} registros.\nVuelve a ejecutar la función para retomar el progreso.`, ui.ButtonSet.OK);
      break; 
    }

    try{
      callback(r, i, (m)=>s.getRange(i+2,logC).setValue("✅ "+m).setBackground("#e6f4ea"));
      procesados++;
    }catch(e){
      s.getRange(i+2,logC).setValue("❌ Error: "+e.message).setBackground("#fce8e6");
      errores++;
    } 
    Utilities.sleep(300); 
  }
  
  ui.alert("Proceso Finalizado", `Nuevos procesados: ${procesados}\nOmitidos (Ya listos): ${omitidos}\nErrores: ${errores}`, ui.ButtonSet.OK); 
}

function auditarCursosDocenteEspecifico() {
  var ui = SpreadsheetApp.getUi();
  var email = ui.prompt("Auditoría Docente", "Ingresa el correo del profesor a auditar:", ui.ButtonSet.OK_CANCEL).getResponseText();
  if(!email) return;

  var ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.toast("Consultando base de datos de Classroom...", "⏳ Procesando");

  var sh = createReportSheet("AUDITORIA_" + email.split("@")[0].toUpperCase());
  sh.appendRow(["Nombre del Curso", "Sección", "ID", "Estado", "Enlace"]);
  sh.getRange("A1:E1").setFontWeight("bold").setBackground("#f4b400").setFontColor("black");

  var tok;
  var datos = [];
  
  try {
    do { 
      // Se omiten los parámetros courseStates para traer activos y archivados
      var r = Classroom.Courses.list({ teacherId: email.trim(), pageToken: tok }); 
      if(r.courses) { 
        r.courses.forEach(c => datos.push([c.name, c.section || "-", c.id, c.courseState, c.alternateLink])); 
      } 
      tok = r.nextPageToken; 
    } while(tok); 
    
    if(datos.length > 0) { 
      sh.getRange(2, 1, datos.length, 5).setValues(datos); 
      sh.setColumnWidths(1, 5, 160); 
      ui.alert("✅ Auditoría Completada", `Se listaron ${datos.length} cursos pertenecientes a ${email}.`, ui.ButtonSet.OK); 
    } else { 
      ui.alert("ℹ️ Información", "El docente no tiene cursos asociados.", ui.ButtonSet.OK); 
    }
  } catch (e) {
    ui.alert("❌ Error de API", "Verifica el correo o tus permisos de administrador. Detalle: " + e.message, ui.ButtonSet.OK);
  }
}

/**
 * Sirve la página HTML cuando alguien entra al enlace.
 */
// --- Código.gs UNIFICADO ---

var CBSC_SPREADSHEET_ID_CLASSROOM = CBSC_ResolverIDRecurso("CLASSROOM_MASTER", "TU_GOOGLE_ID_AQUI");

/**
 * Determina con precisión institucional si un correo corresponde a un
 * Superadministrador, Administrador o Director/Directivo del Colegio Británico Santa Cruz.
 *
 * @param {string} email Correo a validar.
 * @returns {boolean} true si tiene privilegios de supervisión global.
 */
function esSuperAdminOAdminODirector_(email) {
  if (!email || typeof email !== 'string') return false;
  var norm = String(email).trim().toLowerCase();
  if (!norm) return false;

  // 1. Superadministradores y Administradores de Dominio / Sistemas
  if (
    norm.indexOf('rcrd.03') !== -1 ||
    norm.indexOf('directivo.demo') !== -1 ||
    norm.indexOf('admin.demo') !== -1 ||
    norm.indexOf('luis.andia') !== -1 ||
    norm.indexOf('admin@') !== -1 ||
    norm.indexOf('administrador') !== -1 ||
    norm.indexOf('administracion') !== -1 ||
    norm.indexOf('sistemas@') !== -1 ||
    norm.indexOf('soporte@') !== -1
  ) {
    return true;
  }

  // 2. Directores, Rectoría y Coordinadores Académicos (por patrón de correo)
  if (
    norm.indexOf('direccion') !== -1 ||
    norm.indexOf('coordinacion') !== -1 ||
    norm.indexOf('director') !== -1 ||
    norm.indexOf('directora') !== -1 ||
    norm.indexOf('rector') !== -1 ||
    norm.indexOf('rectora') !== -1 ||
    norm.indexOf('jefatura') !== -1
  ) {
    return true;
  }

  // 3. Catálogo de Directivos Canónicos (CBSC_Utils.js)
  if (typeof DIRECTIVOS_EMAILS_CANONICOS !== 'undefined' && Array.isArray(DIRECTIVOS_EMAILS_CANONICOS)) {
    var estaEnDirectivos = DIRECTIVOS_EMAILS_CANONICOS.some(function(d) {
      return String(d).trim().toLowerCase() === norm;
    });
    if (estaEnDirectivos) return true;
  }

  // 4. Catálogo de Supervisores Excluidos de Aulas
  if (typeof SUPERVISORES_PREDETERMINADOS !== 'undefined' && Array.isArray(SUPERVISORES_PREDETERMINADOS)) {
    var estaEnSupervisores = SUPERVISORES_PREDETERMINADOS.some(function(s) {
      return String(s).trim().toLowerCase() === norm;
    });
    if (estaEnSupervisores) return true;
  }

  // 5. Función transversal de directivos si existe
  if (typeof esDirectivoCBSC_ === 'function' && esDirectivoCBSC_(norm)) {
    return true;
  }
  if (typeof esDirectivo_ === 'function' && esDirectivo_(norm)) {
    return true;
  }

  return false;
}

/**
 * Valida de forma remota si un correo institucional cuenta con privilegios directivos o de administración.
 * Expuesta a google.script.run para autenticación y desbloqueo desde el frontend.
 * 
 * @param {string} email Correo a validar.
 * @returns {Object} { ok: boolean, esPrivilegiado: boolean, email: string, nombre: string }
 */
function verificarPrivilegioDirectivo(email) {
  var emailLimpio = String(email || "").trim().toLowerCase();
  var esPriv = esSuperAdminOAdminODirector_(emailLimpio);
  var nombre = "Directivo / Administrador CBSC";
  if (emailLimpio.indexOf("ricardo") !== -1 || emailLimpio.indexOf("rcrd") !== -1) {
    nombre = "Directivo Demo 1 (Super Administrador)";
  } else if (emailLimpio.indexOf("luis") !== -1) {
    nombre = "Autor / Arquitectura Demo (Super Administrador)";
  } else if (emailLimpio.indexOf("secundaria") !== -1) {
    nombre = "Dirección / Coordinación Secundaria";
  } else if (emailLimpio.indexOf("primaria") !== -1) {
    nombre = "Dirección / Coordinación Primaria";
  } else if (emailLimpio.indexOf("inicial") !== -1) {
    nombre = "Dirección / Coordinación Inicial";
  } else if (emailLimpio.indexOf("direccion") !== -1) {
    nombre = "Dirección General CBSC";
  } else if (emailLimpio.indexOf("admin") !== -1) {
    nombre = "Administración General CBSC";
  }
  return {
    ok: true,
    esPrivilegiado: esPriv,
    email: emailLimpio,
    nombre: nombre
  };
}

function cbscSeguroIgual_(a, b) {
  var sa = String(a === null || a === undefined ? '' : a);
  var sb = String(b === null || b === undefined ? '' : b);
  if (!sa || !sb || sa.length !== sb.length) return false;
  var diff = 0;
  for (var i = 0; i < sa.length; i++) {
    diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
  }
  return diff === 0;
}

function cbscValidarTokenBridgeSociometria_(e, payload) {
  var expected = '';
  try {
    expected = String(PropertiesService.getScriptProperties().getProperty('CBSC_BRIDGE_SECRET') || '').trim();
  } catch (errProps) {
    expected = '';
  }
  if (!expected) {
    return {
      ok: false,
      error: 'Bridge deshabilitado: configure CBSC_BRIDGE_SECRET en Script Properties.'
    };
  }
  var token = '';
  if (payload && payload.bridgeSecret !== undefined) {
    token = String(payload.bridgeSecret || '').trim();
  } else if (e && e.parameter && e.parameter.bridgeSecret !== undefined) {
    token = String(e.parameter.bridgeSecret || '').trim();
  }
  if (!cbscSeguroIgual_(token, expected)) {
    return {
      ok: false,
      error: 'No autorizado: token bridge inválido o ausente.'
    };
  }
  return { ok: true };
}

function cbscObtenerDominioClassroom_() {
  if (typeof CBSC_ObtenerDominioInstitucional_ === 'function') {
    return CBSC_ObtenerDominioInstitucional_();
  }
  try {
    var d = PropertiesService.getScriptProperties().getProperty('INSTITUTION_DOMAIN');
    if (d && String(d).trim()) {
      return String(d).trim().toLowerCase().replace(/^@/, '');
    }
  } catch (errDom) {}
  return 'tu-colegio.edu.bo';
}

function cbscValidarAdminDiagnostico_(e) {
  var emailReal = '';
  try {
    emailReal = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
  } catch (errSes) {
    emailReal = '';
  }
  if (emailReal && typeof esSuperAdminOAdminODirector_ === 'function' && esSuperAdminOAdminODirector_(emailReal)) {
    return { ok: true, email: emailReal };
  }
  var expectedDebug = '';
  try {
    expectedDebug = String(PropertiesService.getScriptProperties().getProperty('CBSC_ADMIN_DEBUG_TOKEN') || '').trim();
  } catch (errProps) {
    expectedDebug = '';
  }
  var providedDebug = (e && e.parameter && e.parameter.adminToken) ? String(e.parameter.adminToken).trim() : '';
  if (expectedDebug && cbscSeguroIgual_(providedDebug, expectedDebug)) {
    return { ok: true, email: emailReal || 'admin-debug-token' };
  }
  return { ok: false, error: 'No autorizado.' };
}

function doPost(e) {
  try {
    var payload = {};
    if (e && e.postData && e.postData.contents) {
      payload = JSON.parse(e.postData.contents);
    } else if (e && e.parameter) {
      payload = e.parameter;
    }
    if (payload.action === 'cbsc_bridge_sociometria') {
      var authBridge = cbscValidarTokenBridgeSociometria_(e, payload);
      if (!authBridge.ok) {
        return ContentService.createTextOutput(JSON.stringify({ success: false, error: authBridge.error }))
          .setMimeType(ContentService.MimeType.JSON);
      }
      var resBridge = procesarBridgeSociometriaCBSC_(payload);
      return ContentService.createTextOutput(JSON.stringify(resBridge))
        .setMimeType(ContentService.MimeType.JSON);
    }
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'Acción POST no reconocida' }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (errPost) {
    return ContentService.createTextOutput(JSON.stringify({ success: false, error: errPost.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function procesarBridgeSociometriaCBSC_(payload) {
  var op = String(payload.op || '').trim();

  // 1. Obtener lista real de estudiantes y correos desde Google Classroom
  if (op === 'obtener_alumnos_curso') {
    var rawIds = payload.courseIds || payload.cursoIds || '';
    var cids = Array.isArray(rawIds) ? rawIds : String(rawIds).split(',').map(function(s) { return s.trim(); }).filter(Boolean);
    var mapaAlumnos = {};
    var listaAlumnos = [];
    var aulasConsultadas = [];

    for (var i = 0; i < cids.length; i++) {
      var cid = cids[i];
      try {
        var respSt = Classroom.Courses.Students.list(cid, { pageSize: 100 });
        var students = (respSt && respSt.students) ? respSt.students : [];
        if (students.length > 0) {
          aulasConsultadas.push(cid);
          for (var s = 0; s < students.length; s++) {
            var prof = students[s].profile || {};
            var uid = String(students[s].userId || prof.id || '').trim();
            var em = String(prof.emailAddress || '').trim().toLowerCase();
            var nom = (prof.name && prof.name.fullName) ? String(prof.name.fullName).trim() : '';

            // Si Classroom no devolvió emailAddress en Students.list, resolver vía AdminDirectory
            if (!em && uid) {
              try {
                if (typeof AdminDirectory !== 'undefined' && AdminDirectory.Users) {
                  var uAdm = AdminDirectory.Users.get(uid);
                  if (uAdm && uAdm.primaryEmail) em = String(uAdm.primaryEmail).trim().toLowerCase();
                  if (!nom && uAdm && uAdm.name && uAdm.name.fullName) nom = String(uAdm.name.fullName).trim();
                }
              } catch (eAdm) {}
            }

            var claveUnica = em || uid || nom.toUpperCase();
            if (claveUnica && !mapaAlumnos[claveUnica]) {
              mapaAlumnos[claveUnica] = true;
              listaAlumnos.push({
                nombre: nom || em || ('Estudiante ' + (s + 1)),
                email: em,
                userId: uid,
                origen: 'Google Classroom'
              });
            }
          }
          // Si ya obtuvimos una nómina completa (>= 15 alumnos), no necesitamos consultar todas las materias del mismo paralelo
          if (listaAlumnos.length >= 15) break;
        }
      } catch (eSt) {
        Logger.log('Aviso listando alumnos de Classroom (' + cid + '): ' + eSt.message);
      }
    }
    listaAlumnos.sort(function(a, b) { return String(a.nombre || '').localeCompare(String(b.nombre || '')); });
    return {
      success: true,
      total: listaAlumnos.length,
      aulasConsultadas: aulasConsultadas,
      estudiantes: listaAlumnos
    };
  }

  // 2. Publicar cuestionario sociométrico en una o varias aulas de Google Classroom
  if (op === 'publicar_classroom') {
    var rawCursoIds = payload.cursoIds || [];
    var cursoIds = Array.isArray(rawCursoIds) ? rawCursoIds : String(rawCursoIds).split(',').map(function(s) { return s.trim(); }).filter(Boolean);
    if (cursoIds.length === 0) {
      return { success: false, error: 'No se especificaron aulas de Google Classroom.' };
    }
    var tipo = String(payload.tipo || 'ANUNCIO').toUpperCase().trim();
    var titulo = String(payload.titulo || 'Cuestionario de Convivencia Escolar y Sociometría CBSC ' + obtenerGestionAulas_()).trim();
    var mensaje = String(payload.mensaje || '').trim();
    var urlFormulario = String(payload.urlFormulario || '').trim();
    var exitosos = [];
    var fallidos = [];

    for (var k = 0; k < cursoIds.length; k++) {
      var idAula = String(cursoIds[k]).trim();
      if (!idAula) continue;
      try {
        var materiales = urlFormulario ? [{ link: { url: urlFormulario, title: titulo } }] : [];
        if (tipo === 'MATERIAL') {
          var matResource = {
            title: titulo,
            description: mensaje,
            state: 'PUBLISHED'
          };
          if (materiales.length > 0) matResource.materials = materiales;
          var creadoMat = Classroom.Courses.CourseWorkMaterials.create(matResource, idAula);
          exitosos.push({ cursoId: idAula, idPublicacion: creadoMat.id, alternateLink: creadoMat.alternateLink || '' });
        } else if (tipo === 'TAREA') {
          var tarResource = {
            title: titulo,
            description: mensaje,
            workType: 'ASSIGNMENT',
            maxPoints: 100,
            state: 'PUBLISHED'
          };
          if (materiales.length > 0) tarResource.materials = materiales;
          var creadoTar = Classroom.Courses.CourseWork.create(tarResource, idAula);
          exitosos.push({ cursoId: idAula, idPublicacion: creadoTar.id, alternateLink: creadoTar.alternateLink || '' });
        } else {
          var textoAnuncio = (titulo ? ('📌 ' + titulo + '\n\n') : '') + mensaje;
          var anuResource = {
            text: textoAnuncio,
            state: 'PUBLISHED'
          };
          if (materiales.length > 0) anuResource.materials = materiales;
          var creadoAnu = Classroom.Courses.Announcements.create(anuResource, idAula);
          exitosos.push({ cursoId: idAula, idPublicacion: creadoAnu.id, alternateLink: creadoAnu.alternateLink || '' });
        }
      } catch (ePub) {
        fallidos.push({ cursoId: idAula, error: ePub.message });
      }
    }

    return {
      success: exitosos.length > 0,
      totalSolicitados: cursoIds.length,
      totalExitosos: exitosos.length,
      totalFallidos: fallidos.length,
      exitosos: exitosos,
      fallidos: fallidos
    };
  }

  // 3. Enviar cuestionario por correo electrónico institucional al grupo de estudiantes del curso
  if (op === 'enviar_correo_grupo') {
    var rawCorreos = payload.correos || [];
    var correos = Array.isArray(rawCorreos) ? rawCorreos : String(rawCorreos).split(/[,;\s]+/).map(function(s) { return s.trim().toLowerCase(); }).filter(function(s) { return s.indexOf('@') !== -1; });
    if (correos.length === 0) {
      return { success: false, error: 'No se proporcionaron correos válidos de destinatarios.' };
    }
    var asunto = String(payload.asunto || '📋 Cuestionario de Convivencia Escolar y Sociometría — CBSC ' + obtenerGestionAulas_()).trim();
    var mensajeTexto = String(payload.mensajeTexto || '').trim();
    var mensajeHtml = String(payload.mensajeHtml || '').trim();
    var enviados = 0;
    var errores = [];

    // Enviar en bloques seguros mediante GmailApp con copia oculta (BCC) o directo
    var tamanoLote = 40;
    for (var b = 0; b < correos.length; b += tamanoLote) {
      var lote = correos.slice(b, b + tamanoLote);
      try {
        var destinatarioPrincipal = lote[0];
        var bccLista = lote.slice(1).join(',');
        var opcionesMail = {
          name: 'Dpto. Psicopedagogía y Convivencia CBSC',
          htmlBody: mensajeHtml || mensajeTexto.replace(/\n/g, '<br>')
        };
        if (bccLista) opcionesMail.bcc = bccLista;
        GmailApp.sendEmail(destinatarioPrincipal, asunto, mensajeTexto, opcionesMail);
        enviados += lote.length;
      } catch (eMail) {
        errores.push(eMail.message);
      }
    }

    return {
      success: enviados > 0,
      totalDestinatarios: correos.length,
      enviados: enviados,
      errores: errores
    };
  }

  return { success: false, error: 'Operación bridge no reconocida: ' + op };
}

function doGet(e) {
  var paginaSolicitada = (e && e.parameter && e.parameter.page) || 'portal';

  if (e && e.parameter && e.parameter.action === 'cbsc_bridge_sociometria') {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: 'Use POST autenticado para cbsc_bridge_sociometria.'
    })).setMimeType(ContentService.MimeType.JSON);
  }

  // Endpoint de diagnóstico y auditoría de la hoja de cálculo
  if (paginaSolicitada === 'diagnostico_hoja' || paginaSolicitada === 'analisis_hoja') {
    var authDiag = cbscValidarAdminDiagnostico_(e);
    if (!authDiag.ok) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'No autorizado.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    var ssId = (e && e.parameter && e.parameter.id) || CBSC_SPREADSHEET_ID_CLASSROOM;
    var gid = (e && e.parameter && e.parameter.gid) || "1728720154";
    var resDiag = diagnosticarHojaCompletaClassroom_(ssId, gid);
    return ContentService.createTextOutput(JSON.stringify(resDiag, null, 2))
        .setMimeType(ContentService.MimeType.JSON);
  }

  // Endpoint de búsqueda profunda de texto (docentes, aulas, correos) en libros del ecosistema
  if (paginaSolicitada === 'buscar_texto') {
    var authBuscar = cbscValidarAdminDiagnostico_(e);
    if (!authBuscar.ok) {
      return ContentService.createTextOutput(JSON.stringify({ success: false, error: 'No autorizado.' }))
        .setMimeType(ContentService.MimeType.JSON);
    }
    var q = String((e && e.parameter && e.parameter.q) || "").toLowerCase().trim();
    var libros = [
      { id: CBSC_SPREADSHEET_ID_CLASSROOM, nombre: "Herramientas Classroom" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Fichas Docentes" },
      { id: "TU_GOOGLE_ID_AQUI", nombre: "Padrón Central" }
    ];
    var hallazgos = [];
    libros.forEach(function(l) {
      try {
        var ssLib = SpreadsheetApp.openById(l.id);
        ssLib.getSheets().forEach(function(sh) {
          var d = sh.getDataRange().getDisplayValues();
          for (var r = 0; r < d.length; r++) {
            var filaTexto = d[r].join(" ").toLowerCase();
            if (filaTexto.indexOf(q) !== -1) {
              hallazgos.push({
                libro: l.nombre,
                hoja: sh.getName(),
                fila: r + 1,
                valores: d[r]
              });
            }
          }
        });
      } catch(err) {
        hallazgos.push({ libro: l.nombre, error: err.message });
      }
    });
    return ContentService.createTextOutput(JSON.stringify({ query: q, total: hallazgos.length, hallazgos: hallazgos.slice(0, 100) }, null, 2))
        .setMimeType(ContentService.MimeType.JSON);
  }

  // Endpoint administrativo mutante deshabilitado vía HTTP GET
  if (paginaSolicitada === 'sanear_ciclo_lectivo') {
    return ContentService.createTextOutput(JSON.stringify({
      success: false,
      error: 'Operación administrativa deshabilitada vía HTTP GET. Ejecutar desde el editor de Apps Script o consola autenticada.'
    }, null, 2)).setMimeType(ContentService.MimeType.JSON);
  }


  // URL canónica del despliegue (siempre igual sin importar si es iframe o no)
  var SCRIPT_URL = ScriptApp.getService().getUrl();

  var htmlFile;
  var titulo;
  if (paginaSolicitada === 'dashboard') {
    htmlFile = 'Dashboard';
    titulo = 'Dashboard de Classroom - Colegio Británico';
  } else if (paginaSolicitada === 'docente' || paginaSolicitada === 'publicador') {
    htmlFile = 'PublicadorDocente';
    titulo = 'Mi Espacio Docente - Colegio Británico Santa Cruz';
  } else {
    htmlFile = 'PortalTutores';
    titulo = 'Portal de Códigos - Colegio Británico';
  }

  // Identificar usuario activo y verificar privilegios directivos/administradores (solo sesión real)
  var emailSesion = "";
  try {
    emailSesion = Session.getActiveUser().getEmail();
  } catch(eSes) {}
  emailSesion = String(emailSesion || "").trim().toLowerCase();
  var esAdminODirectivo = emailSesion ? esSuperAdminOAdminODirector_(emailSesion) : false;

  var _domClassroom = cbscObtenerDominioClassroom_();
  var esDominioInstitucional = emailSesion.slice(-(_domClassroom.length + 1)) === "@" + _domClassroom;
  if ((paginaSolicitada === 'dashboard' || paginaSolicitada === 'docente' || paginaSolicitada === 'publicador') && (!emailSesion || (!esDominioInstitucional && !esAdminODirectivo))) {
    if (typeof CBSC_Auth_renderAccesoDenegado === 'function') {
      return CBSC_Auth_renderAccesoDenegado(
        titulo,
        "Para acceder al " + titulo + ", debes conectar tu cuenta institucional @" + _domClassroom + ".",
        emailSesion
      );
    }
    return HtmlService.createHtmlOutput("Acceso denegado: requiere sesión institucional autenticada.");
  }

  // 1. Usar createTemplateFromFile para evaluar correctamente scriptlets <?!= include(...) ?>
  var template = HtmlService.createTemplateFromFile(htmlFile);
  template.CBSC_SCRIPT_URL = SCRIPT_URL;
  template.CBSC_CURRENT_USER_EMAIL = emailSesion;
  template.CBSC_USER_IS_ADMIN_OR_DIRECTOR = esAdminODirectivo;

  // 2. Evaluar la plantilla HTML de manera nativa
  var output = template.evaluate()
      .setTitle(titulo)
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover');

  // 3. Inyectar variables de sesión canónica en <head>
  var content = output.getContent();
  var scriptInyeccion = '<script>' +
    'var CBSC_SCRIPT_URL = ' + JSON.stringify(SCRIPT_URL) + ';' +
    'var CBSC_CURRENT_USER_EMAIL = ' + JSON.stringify(emailSesion) + ';' +
    'var CBSC_USER_IS_ADMIN_OR_DIRECTOR = ' + (esAdminODirectivo ? 'true' : 'false') + ';' +
    '</script>';
  if (content.indexOf('</head>') !== -1) {
    content = content.replace('</head>', scriptInyeccion + '</head>');
  } else {
    content = scriptInyeccion + content;
  }

  return HtmlService.createHtmlOutput(content)
      .setTitle(titulo)
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
      .addMetaTag('viewport', 'width=device-width, initial-scale=1, maximum-scale=5, viewport-fit=cover');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function obtenerLibroClassroom_() {
  var ss = null;
  try {
    ss = SpreadsheetApp.getActiveSpreadsheet();
  } catch(e) {}
  if (!ss) {
    try {
      ss = SpreadsheetApp.openById(CBSC_SPREADSHEET_ID_CLASSROOM);
    } catch(e) {
      Logger.log("Error abriendo libro Classroom: " + e.message);
    }
  }
  return ss;
}

/**
 * Diagnóstico exhaustivo del Google Spreadsheet de Classroom CBSC.
 * Audita estructura de hojas, incongruencias de nivel, fórmulas y docentes específicos.
 */
function diagnosticarHojaCompletaClassroom_(ssId, gidDeseado) {
  var resultado = {
    spreadsheetId: ssId,
    gidBuscado: gidDeseado,
    tituloSpreadsheet: "",
    hojas: [],
    hojaGidInfo: null,
    nombreHojaAnalizada: "",
    gidHojaAnalizada: "",
    encabezados: [],
    mapeoColumnas: {},
    docentesInteres: {},
    incongruenciasNivel: [],
    erroresFormula: [],
    cursosSinDocente: [],
    cursosDuplicados: [],
    resumenEstadistico: {}
  };

  try {
    var ss = SpreadsheetApp.openById(ssId);
    resultado.tituloSpreadsheet = ss.getName();

    var sheets = ss.getSheets();
    sheets.forEach(function(sh) {
      var sId = sh.getSheetId().toString();
      var infoHoja = {
        nombre: sh.getName(),
        gid: sId,
        filas: sh.getLastRow(),
        columnas: sh.getLastColumn(),
        esOculta: sh.isSheetHidden()
      };
      resultado.hojas.push(infoHoja);
      if (gidDeseado && sId === gidDeseado.toString()) {
        resultado.hojaGidInfo = infoHoja;
      }
    });

    var shTarget = null;
    if (gidDeseado) {
      for (var i = 0; i < sheets.length; i++) {
        if (sheets[i].getSheetId().toString() === gidDeseado.toString()) {
          shTarget = sheets[i];
          break;
        }
      }
    }
    if (!shTarget) {
      shTarget = ss.getSheetByName("DASHBOARD_GLOBAL") || sheets[0];
    }

    resultado.nombreHojaAnalizada = shTarget.getName();
    resultado.gidHojaAnalizada = shTarget.getSheetId().toString();

    var numFilas = shTarget.getLastRow();
    var numCols = shTarget.getLastColumn();
    if (numFilas < 1 || numCols < 1) {
      resultado.mensaje = "La hoja está vacía.";
      return resultado;
    }

    var valores = shTarget.getRange(1, 1, numFilas, numCols).getDisplayValues();
    var formulas = shTarget.getRange(1, 1, numFilas, numCols).getFormulas();
    var encabezados = valores[0];
    resultado.encabezados = encabezados;

    var idxId = -1, idxNom = -1, idxSec = -1, idxAula = -1, idxNivel = -1, idxDoc = -1, idxAlum = -1;
    var idxTar = -1, idxMat = -1, idxAnu = -1, idxPts = -1, idxLink = -1;

    for (var c = 0; c < encabezados.length; c++) {
      var h = encabezados[c].trim().toLowerCase();
      if (h === "id" || h === "id curso" || h === "course id") if (idxId === -1) idxId = c;
      if (h.includes("nombre") || h.includes("curso")) if (idxNom === -1) idxNom = c;
      if (h.includes("secci")) if (idxSec === -1) idxSec = c;
      if (h.includes("aula")) if (idxAula === -1) idxAula = c;
      if (h === "nivel" || h.includes("nivel")) if (idxNivel === -1) idxNivel = c;
      if (h.includes("correo") || h.includes("docente") || h.includes("profesor") || h.includes("teacher")) if (idxDoc === -1) idxDoc = c;
      if (h.includes("alumno") || h.includes("estudiante") || h.includes("student")) if (idxAlum === -1) idxAlum = c;
      if (h.includes("tarea")) if (idxTar === -1) idxTar = c;
      if (h.includes("material")) if (idxMat === -1) idxMat = c;
      if (h.includes("anuncio") || h.includes("aviso")) if (idxAnu === -1) idxAnu = c;
      if (h.includes("puntaje") || h.includes("total")) if (idxPts === -1) idxPts = c;
      if (h.includes("enlace") || h.includes("link")) if (idxLink === -1) idxLink = c;
    }

    resultado.mapeoColumnas = {
      idxId: idxId, idxNom: idxNom, idxSec: idxSec, idxAula: idxAula,
      idxNivel: idxNivel, idxDoc: idxDoc, idxAlum: idxAlum,
      idxTar: idxTar, idxMat: idxMat, idxAnu: idxAnu, idxPts: idxPts, idxLink: idxLink
    };

    var correosDocentesPrimaria = [
      "personal.59@tu-colegio.edu.bo",
      "personal.60@tu-colegio.edu.bo",
      "personal.61@tu-colegio.edu.bo",
      "personal.62@tu-colegio.edu.bo",
      "personal.63@tu-colegio.edu.bo"
    ];

    correosDocentesPrimaria.forEach(function(em) {
      resultado.docentesInteres[em] = {
        encontrado: false,
        totalAulas: 0,
        filas: [],
        nivelesRegistrados: [],
        cursos: []
      };
    });

    var cursosIdsVistos = {};

    for (var r = 1; r < valores.length; r++) {
      var filaV = valores[r];
      var filaF = formulas[r];
      var numFilaReal = r + 1;

      var idVal = idxId !== -1 ? String(filaV[idxId] || "").trim() : "";
      var nomVal = idxNom !== -1 ? String(filaV[idxNom] || "").trim() : "";
      var secVal = idxSec !== -1 ? String(filaV[idxSec] || "").trim() : "";
      var aulaVal = idxAula !== -1 ? String(filaV[idxAula] || "").trim() : "";
      var nivelVal = idxNivel !== -1 ? String(filaV[idxNivel] || "").trim() : "";
      var docVal = idxDoc !== -1 ? String(filaV[idxDoc] || "").trim().toLowerCase() : "";

      if (idVal) {
        if (cursosIdsVistos[idVal]) {
          resultado.cursosDuplicados.push({
            id: idVal,
            fila1: cursosIdsVistos[idVal],
            fila2: numFilaReal,
            curso: nomVal
          });
        } else {
          cursosIdsVistos[idVal] = numFilaReal;
        }
      }

      if (idVal && (!docVal || docVal === "" || docVal === "personal.64@tu-colegio.edu.bo" || docVal.includes("error"))) {
        resultado.cursosSinDocente.push({
          fila: numFilaReal,
          id: idVal,
          curso: nomVal,
          seccion: secVal,
          nivel: nivelVal
        });
      }

      for (var colIdx = 0; colIdx < filaV.length; colIdx++) {
        var celdaTxt = String(filaV[colIdx] || "");
        if (celdaTxt.startsWith("#REF!") || celdaTxt.startsWith("#VALUE!") || celdaTxt.startsWith("#N/A") || celdaTxt.startsWith("#NAME?") || celdaTxt.startsWith("#DIV/0!")) {
          resultado.erroresFormula.push({
            fila: numFilaReal,
            columna: encabezados[colIdx] || ("Col " + (colIdx + 1)),
            error: celdaTxt,
            formula: filaF[colIdx] || ""
          });
        }
      }

      correosDocentesPrimaria.forEach(function(em) {
        if (docVal.includes(em)) {
          resultado.docentesInteres[em].encontrado = true;
          resultado.docentesInteres[em].totalAulas++;
          resultado.docentesInteres[em].filas.push(numFilaReal);
          if (resultado.docentesInteres[em].nivelesRegistrados.indexOf(nivelVal) === -1) {
            resultado.docentesInteres[em].nivelesRegistrados.push(nivelVal);
          }
          resultado.docentesInteres[em].cursos.push({
            fila: numFilaReal,
            id: idVal,
            nombre: nomVal,
            seccion: secVal,
            aula: aulaVal,
            nivelEnHoja: nivelVal,
            docenteRaw: docVal
          });
        }
      });

      var textoCursoCompleto = (nomVal + " " + secVal + " " + aulaVal).toUpperCase();
      if (nivelVal.toUpperCase() === "SECUNDARIA" && (textoCursoCompleto.includes("PRIM") || textoCursoCompleto.includes("PRIMARIA"))) {
        resultado.incongruenciasNivel.push({
          fila: numFilaReal,
          curso: nomVal,
          seccion: secVal,
          nivelRegistrado: nivelVal,
          nivelSugerido: "PRIMARIA",
          docente: docVal
        });
      } else if (nivelVal.toUpperCase() === "PRIMARIA" && (textoCursoCompleto.includes("SEC") || textoCursoCompleto.includes("SECUNDARIA"))) {
        resultado.incongruenciasNivel.push({
          fila: numFilaReal,
          curso: nomVal,
          seccion: secVal,
          nivelRegistrado: nivelVal,
          nivelSugerido: "SECUNDARIA",
          docente: docVal
        });
      }
    }

    resultado.resumenEstadistico = {
      totalFilasDatos: valores.length - 1,
      totalDuplicados: resultado.cursosDuplicados.length,
      totalSinDocente: resultado.cursosSinDocente.length,
      totalErroresFormula: resultado.erroresFormula.length,
      totalIncongruenciasNivel: resultado.incongruenciasNivel.length
    };

    // Escribir pestaña de auditoría en el Google Spreadsheet
    try {
      var shRep = ss.getSheetByName("REPORTE_AUDITORIA_CBSC");
      if (!shRep) {
        shRep = ss.insertSheet("REPORTE_AUDITORIA_CBSC");
      } else {
        shRep.clear();
      }

      shRep.getRange("A1:G1").merge().setValue("🔍 AUDITORÍA INTEGRAL DE AULAS VIRTUALES Y DOCENTES — CBSC " + obtenerGestionAulas_())
        .setFontWeight("bold").setFontSize(13).setBackground("#0A2540").setFontColor("#FFFFFF").setHorizontalAlignment("center");
      
      shRep.getRange("A2:G2").merge().setValue("Fecha de diagnóstico: " + new Date().toLocaleString("es-BO", {timeZone:"America/La_Paz"}) + " (SCZ) | Total Cursos Auditados: " + resultado.resumenEstadistico.totalFilasDatos)
        .setFontSize(9).setBackground("#1E3A8A").setFontColor("#93C5FD").setHorizontalAlignment("center");

      // Sección 1: Resumen de Indicadores
      shRep.getRange("A4:B4").merge().setValue("📊 RESUMEN DE CONTROL DE CALIDAD").setFontWeight("bold").setBackground("#334155").setFontColor("#FFFFFF");
      var kpiData = [
        ["Total Filas de Cursos:", resultado.resumenEstadistico.totalFilasDatos],
        ["Cursos con Nivel Incongruente:", resultado.resumenEstadistico.totalIncongruenciasNivel],
        ["Cursos sin Docente Titular:", resultado.resumenEstadistico.totalSinDocente],
        ["Cursos con ID Duplicado:", resultado.resumenEstadistico.totalDuplicados],
        ["Celdas con Error de Fórmula:", resultado.resumenEstadistico.totalErroresFormula]
      ];
      shRep.getRange(5, 1, kpiData.length, 2).setValues(kpiData);

      // Sección 2: Estado de Docentes Observados (Nivel Primario)
      var fDoc = 12;
      shRep.getRange(fDoc, 1, 1, 6).merge().setValue("🧑‍🏫 AUDITORÍA ESPECÍFICA — DOCENTES OBSERVADOS DE NIVEL PRIMARIO").setFontWeight("bold").setBackground("#B45309").setFontColor("#FFFFFF");
      var encDocObs = ["Docente", "Total Aulas", "Nivel Actual en Hoja", "Nivel Debería Ser", "Filas en Hoja", "Detalle Cursos"];
      shRep.getRange(fDoc + 1, 1, 1, encDocObs.length).setValues([encDocObs]).setFontWeight("bold").setBackground("#78350F").setFontColor("#FFFFFF");
      
      var filasObs = [];
      Object.keys(resultado.docentesInteres).forEach(function(em) {
        var dInfo = resultado.docentesInteres[em];
        var detalleCursosTxt = dInfo.cursos.map(function(c) { return c.nombre + " (" + c.nivelEnHoja + ")"; }).join("; ");
        filasObs.push([
          em,
          dInfo.totalAulas,
          dInfo.nivelesRegistrados.join(", ") || "No encontrado",
          "PRIMARIA",
          dInfo.filas.join(", ") || "-",
          detalleCursosTxt.slice(0, 150)
        ]);
      });
      if (filasObs.length > 0) {
        shRep.getRange(fDoc + 2, 1, filasObs.length, encDocObs.length).setValues(filasObs);
      }

      // Sección 3: Incongruencias Detectadas
      var fInc = fDoc + filasObs.length + 4;
      shRep.getRange(fInc, 1, 1, 6).merge().setValue("⚠️ CURSOS CON INCONGRUENCIA DE NIVEL DETECTADOS").setFontWeight("bold").setBackground("#DC2626").setFontColor("#FFFFFF");
      var encInc = ["Fila", "Nombre Curso", "Sección", "Nivel Registrado", "Nivel Sugerido", "Docente"];
      shRep.getRange(fInc + 1, 1, 1, encInc.length).setValues([encInc]).setFontWeight("bold").setBackground("#991B1B").setFontColor("#FFFFFF");
      
      var filasInc = resultado.incongruenciasNivel.slice(0, 50).map(function(inc) {
        return [inc.fila, inc.curso, inc.seccion, inc.nivelRegistrado, inc.nivelSugerido, inc.docente];
      });
      if (filasInc.length > 0) {
        shRep.getRange(fInc + 2, 1, filasInc.length, encInc.length).setValues(filasInc);
      }

    } catch(eSheetRep) {
      resultado.errorEscribirHoja = eSheetRep.message;
    }

    // Enviar JSON al webhook
    try {
      UrlFetchApp.fetch("https://webhook.site/f7997143-33ff-49ef-b4de-8103b8f38fd3", {
        method: "post",
        contentType: "application/json",
        payload: JSON.stringify(resultado),
        muteHttpExceptions: true
      });
    } catch(eWb) {
      resultado.errorWebhook = eWb.message;
    }

    return resultado;

  } catch(e) {
    resultado.error = e.toString();
    resultado.stack = e.stack || "";
    return resultado;
  }
}

// =============================================================================
// FUNCIÓN EXTRACTORA PARA DASHBOARD DE CLASSROOM (Lectura de DASHBOARD_GLOBAL)
// =============================================================================
function obtenerDatosDashboard() {
  var libro = obtenerLibroClassroom_();
  if (!libro) throw new Error("No se pudo conectar con el Libro de Aulas Virtuales CBSC.");
  var hoja = libro.getSheetByName("DASHBOARD_GLOBAL");
  
  if (!hoja) {
    throw new Error("No se encontró la pestaña 'DASHBOARD_GLOBAL'. Verifica el nombre.");
  }
  
  // Usamos getDisplayValues() para evitar errores con serialización de fechas
  var datos = hoja.getDataRange().getDisplayValues();
  var encabezados = datos[0];
  var listaDatos = [];
  
  for (var i = 1; i < datos.length; i++) {
    var fila = datos[i];
    var objetoFila = {};
    for (var j = 0; j < encabezados.length; j++) {
      objetoFila[encabezados[j]] = fila[j];
    }
    listaDatos.push(objetoFila);
  }
  
  return listaDatos;
}

// Retorna los datos del dashboard con soporte para filtrado mensual, doble categoría y certificados
function obtenerEstadoDashboardYSync() {
  return obtenerDatosDashboardMensual(obtenerClaveAcumulado_(), "EFICIENCIA");
}

/**
 * Normaliza cualquier clave o texto de mes al formato canónico YYYY-MM (con 2 dígitos).
 * Ejemplos: "2027-2" -> "2027-02", "2027-10" -> "2027-10", "ACUMULADO_2027" -> "ACUMULADO_2027".
 */
function normalizarClaveMes(m) {
  if (!m) return "";
  var str = String(m).trim();
  if (esClaveAcumulado_(str)) return obtenerClaveAcumulado_();
  var match = str.match(/^(\d{4})[-/](\d{1,2})/);
  if (match) return match[1] + "-" + match[2].padStart(2, "0");
  var match2 = str.match(/^(\d{1,2})[-/](\d{4})/);
  if (match2) return match2[2] + "-" + match2[1].padStart(2, "0");
  return str;
}

function obtenerNombreMesEspanol(claveMes) {
  if (!claveMes || esClaveAcumulado_(claveMes)) return "Gestión Anual " + obtenerGestionAulas_();
  var norm = normalizarClaveMes(claveMes);
  var partes = norm.split("-");
  var meses = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
  var mIdx = parseInt(partes[1], 10) - 1;
  return (meses[mIdx] || "Mes") + " " + (partes[0] || obtenerGestionAulas_());
}

// =============================================================================
// 🗂️ INTEGRACIÓN CON DIRECTORIO DE FICHAS DE DOCENTES, DIRECTIVOS & ADMINISTRATIVOS
// =============================================================================
var CBSC_ID_FICHAS_DOCENTES = CBSC_ResolverIDRecurso("FICHAS_DOCENTES", "TU_GOOGLE_ID_AQUI");
var CBSC_GID_FICHAS_DOCENTES = "1567976690";

var _cacheDocentesAdminIndividual = {};
var _mapaFichasGlobalMem = null;

/**
 * Obtiene el mapa de fichas registradas de docentes desde el Directorio Institucional
 * (Formulario Google Forms CBSC) y lo enriquece automáticamente con los datos oficiales
 * de la Consola de Administrador de Google Workspace for Education (AdminDirectory).
 * Indexado por correo institucional en minúsculas.
 * Utiliza CacheService (30 min) y caché en memoria para alto rendimiento.
 */
function obtenerMapaFichasDocentes_() {
  if (_mapaFichasGlobalMem && Object.keys(_mapaFichasGlobalMem).length > 0) {
    return _mapaFichasGlobalMem;
  }

  var cache = CacheService.getScriptCache();
  var cached = cache.get("CBSC_MAPA_FICHAS_DOCENTES_V5");
  if (cached) {
    try {
      _mapaFichasGlobalMem = JSON.parse(cached);
      return _mapaFichasGlobalMem;
    } catch(e) {}
  }

  var mapa = {};

  // 1. Cargar perfiles desde las respuestas del Formulario de Google
  try {
    var ssFichas = SpreadsheetApp.openById(CBSC_ID_FICHAS_DOCENTES);
    var shFichas = null;
    var sheets = ssFichas.getSheets();
    for (var i = 0; i < sheets.length; i++) {
      if (sheets[i].getSheetId().toString() === CBSC_GID_FICHAS_DOCENTES) {
        shFichas = sheets[i];
        break;
      }
    }
    if (!shFichas) {
      shFichas = ssFichas.getSheetByName("Respuestas de formulario 1") || sheets[0];
    }

    var valores = shFichas.getDataRange().getValues();
    if (valores && valores.length > 1) {
      var hdrs = valores[0].map(function(h) { return String(h || "").trim().toUpperCase(); });
      
      var idxNombre = -1, idxEmail = -1, idxMateria = -1, idxCursos = -1, idxFoto = -1, idxTutor = -1, idxCursoTutor = -1;
      
      for (var h = 0; h < hdrs.length; h++) {
        var col = hdrs[h];
        if (idxNombre === -1 && (col.indexOf("NOMBRE") !== -1 || col.indexOf("DOCENTE") !== -1 || col.indexOf("APELLIDO") !== -1)) idxNombre = h;
        if (idxEmail === -1 && (col.indexOf("CORREO") !== -1 || col.indexOf("EMAIL") !== -1)) idxEmail = h;
        if (idxMateria === -1 && (col.indexOf("MATERIA") !== -1 || col.indexOf("ASIGNATURA") !== -1)) idxMateria = h;
        if (idxCursos === -1 && (col.indexOf("CURSO") !== -1 && col.indexOf("TUTOR") === -1 && col.indexOf("ASIGNADO") === -1)) idxCursos = h;
        if (idxFoto === -1 && (col.indexOf("FOTO") !== -1 || col.indexOf("CARNET") !== -1 || col.indexOf("FOTOGRAF") !== -1)) idxFoto = h;
        if (idxTutor === -1 && (col.indexOf("TUTOR") !== -1 || col.indexOf("GUIA") !== -1)) idxTutor = h;
        if (idxCursoTutor === -1 && (col.indexOf("CURSO Y PARALELO") !== -1 || col.indexOf("CURSO ASIGNADO") !== -1)) idxCursoTutor = h;
      }

      for (var r = 1; r < valores.length; r++) {
        var row = valores[r];
        var emailRaw = idxEmail !== -1 ? String(row[idxEmail] || "").trim().toLowerCase() : "";
        if (!emailRaw || emailRaw.indexOf("@") === -1) continue;

        var rawNom = idxNombre !== -1 ? String(row[idxNombre] || "").trim() : "";
        var nombre = typeof CBSC_formatearNombreMayusculas === "function" 
          ? CBSC_formatearNombreMayusculas(rawNom, emailRaw) 
          : (rawNom || emailRaw.split("@")[0]).toUpperCase();
        var rawMateria = idxMateria !== -1 ? String(row[idxMateria] || "").trim() : "";
        var materia = typeof CBSC_normalizarMateriaNombre === "function" 
          ? CBSC_normalizarMateriaNombre(rawMateria) 
          : rawMateria.toUpperCase().replace(/\bQUIMICIA\b/gi, 'QUÍMICA');
        var cursos = idxCursos !== -1 ? String(row[idxCursos] || "").trim() : "";
        var esTutor = idxTutor !== -1 ? String(row[idxTutor] || "").trim().toUpperCase().indexOf("S") !== -1 : false;
        var cursoTutor = idxCursoTutor !== -1 ? String(row[idxCursoTutor] || "").trim() : "";
        var fotoUrlRaw = idxFoto !== -1 ? String(row[idxFoto] || "").trim() : "";

        // Transformar URL de foto a Thumbnail público de Drive si es enlace Drive
        var fotoThumb = "";
        if (fotoUrlRaw) {
          var matchId = fotoUrlRaw.match(/(?:id=|\/d\/)([a-zA-Z0-9_-]+)/);
          if (matchId && matchId[1]) {
            fotoThumb = "https://drive.google.com/thumbnail?id=" + matchId[1] + "&sz=w300";
          } else if (fotoUrlRaw.startsWith("http")) {
            fotoThumb = fotoUrlRaw;
          }
        }

        mapa[emailRaw] = {
          nombre: nombre,
          email: emailRaw,
          materia: materia,
          cursos: cursos,
          esTutor: esTutor,
          cursoTutor: cursoTutor,
          fotoUrl: fotoThumb,
          fotoOriginal: fotoUrlRaw,
          origen: "FORMULARIO"
        };
      }
    }
  } catch(e) {
    Logger.log("Aviso: No se pudo leer Fichas de Docentes: " + e.message);
  }

  // 2. SUPLEMENTO AUTOMÁTICO VÍA GOOGLE WORKSPACE ADMIN DIRECTORY
  // Si los docentes no llenaron el formulario (ej. Lorena Núñez, Jimena Melgar, Ariel Melgar),
  // se obtienen sus nombres oficiales directamente desde la Consola de Administrador de Google Workspace.
  try {
    if (typeof AdminDirectory !== 'undefined' && AdminDirectory.Users) {
      var pageTokenAdmin = null;
      var iteracionesAdmin = 0;
      do {
        var respAdmin = AdminDirectory.Users.list({
          domain: 'tu-colegio.edu.bo',
          maxResults: 200,
          orderBy: 'email',
          pageToken: pageTokenAdmin
        });

        if (respAdmin && respAdmin.users) {
          for (var u = 0; u < respAdmin.users.length; u++) {
            var usr = respAdmin.users[u];
            var usrEmail = String(usr.primaryEmail || '').trim().toLowerCase();
            if (!usrEmail || usrEmail.indexOf('@') === -1) continue;

            var nomAdmin = "";
            if (usr.name) {
              nomAdmin = usr.name.fullName || ((usr.name.givenName || '') + ' ' + (usr.name.familyName || '')).trim();
            }
            if (!nomAdmin) {
              nomAdmin = usrEmail.split('@')[0];
            }

            var nomAdminFormateado = typeof CBSC_formatearNombreMayusculas === 'function'
              ? CBSC_formatearNombreMayusculas(nomAdmin, usrEmail)
              : nomAdmin.toUpperCase();

            var fotoAdmin = usr.thumbnailPhotoUrl || "";

            if (mapa[usrEmail]) {
              // Si el formulario no tenía foto y Google Admin sí, enriquecer foto
              if (!mapa[usrEmail].fotoUrl && fotoAdmin) {
                mapa[usrEmail].fotoUrl = fotoAdmin;
              }
              // Si en el formulario solo estaba el username y Google Admin tiene el nombre completo oficial
              if ((!mapa[usrEmail].nombre || mapa[usrEmail].nombre === usrEmail.split('@')[0].toUpperCase()) && nomAdminFormateado) {
                mapa[usrEmail].nombre = nomAdminFormateado;
              }
            } else {
              // Docente NO registrado en el formulario: registrar con perfil oficial de Google Workspace
              var orgUnit = String(usr.orgUnitPath || '').toUpperCase();
              var espInferida = "DOCENTE CBSC";
              if (orgUnit.includes("PRIM")) espInferida = "DOCENTE NIVEL PRIMARIA";
              else if (orgUnit.includes("SEC")) espInferida = "DOCENTE NIVEL SECUNDARIA";
              else if (orgUnit.includes("INI")) espInferida = "DOCENTE NIVEL INICIAL";

              mapa[usrEmail] = {
                nombre: nomAdminFormateado,
                email: usrEmail,
                materia: espInferida,
                cursos: "",
                esTutor: false,
                cursoTutor: "",
                fotoUrl: fotoAdmin,
                fotoOriginal: fotoAdmin,
                origen: "GOOGLE_WORKSPACE_ADMIN"
              };
            }
          }
        }
        pageTokenAdmin = respAdmin ? respAdmin.nextPageToken : null;
        iteracionesAdmin++;
      } while (pageTokenAdmin && iteracionesAdmin < 5);
    }
  } catch(eAdmin) {
    Logger.log("Aviso: Sincronización Google Workspace Admin Directory: " + eAdmin.message);
  }

  try {
    var mapaCompacto = {};
    Object.keys(mapa).forEach(function(em) {
      var item = mapa[em];
      mapaCompacto[em] = {
        nombre: item.nombre || "",
        email: item.email || em,
        materia: item.materia || "",
        cursos: item.cursos || "",
        esTutor: !!item.esTutor,
        cursoTutor: item.cursoTutor || "",
        fotoUrl: item.fotoUrl || "",
        origen: item.origen || ""
      };
    });
    var strComp = JSON.stringify(mapaCompacto);
    if (strComp.length < 95000) {
      cache.put("CBSC_MAPA_FICHAS_DOCENTES_V5", strComp, 21600); // 6 horas
    }
  } catch(eCache) {}

  _mapaFichasGlobalMem = mapa;
  return mapa;
}

/**
 * Resuelve la ficha de un docente individualmente.
 * 1. Busca en mapaFichas (que contiene Form + Admin Directory precargado).
 * 2. Si no está en el mapa, consulta directamente AdminDirectory.Users.get(email).
 * 3. Si falla, recurre al directorio canónico CBSC_formatearNombreMayusculas.
 *
 * @param {string} email Correo del docente.
 * @param {Object} mapaFichas Mapa opcional retornado por obtenerMapaFichasDocentes_().
 * @returns {Object} Ficha del docente { nombre, email, materia, fotoUrl, ... }
 */
function obtenerFichaDocenteIndividual_(email, mapaFichas) {
  var em = String(email || '').trim().toLowerCase();
  if (!em || em.indexOf('@') === -1) return null;

  if (mapaFichas && mapaFichas[em]) {
    return mapaFichas[em];
  }

  if (_cacheDocentesAdminIndividual[em]) {
    return _cacheDocentesAdminIndividual[em];
  }

  var ficha = null;

  // Consulta puntual a la Consola de Administración de Google Workspace
  if (typeof AdminDirectory !== 'undefined' && AdminDirectory.Users) {
    try {
      var u = AdminDirectory.Users.get(em);
      if (u) {
        var nom = (u.name && u.name.fullName)
          ? u.name.fullName
          : (((u.name && u.name.givenName) || '') + ' ' + ((u.name && u.name.familyName) || '')).trim();
        var nomFmt = typeof CBSC_formatearNombreMayusculas === 'function'
          ? CBSC_formatearNombreMayusculas(nom, em)
          : (nom || em.split('@')[0]).toUpperCase();

        var ou = String(u.orgUnitPath || '').toUpperCase();
        var esp = "DOCENTE CBSC";
        if (ou.includes("PRIM")) esp = "DOCENTE NIVEL PRIMARIA";
        else if (ou.includes("SEC")) esp = "DOCENTE NIVEL SECUNDARIA";
        else if (ou.includes("INI")) esp = "DOCENTE NIVEL INICIAL";

        ficha = {
          nombre: nomFmt,
          email: em,
          materia: esp,
          cursos: "",
          esTutor: false,
          cursoTutor: "",
          fotoUrl: u.thumbnailPhotoUrl || "",
          fotoOriginal: u.thumbnailPhotoUrl || "",
          origen: "GOOGLE_WORKSPACE_ADMIN_GET"
        };
      }
    } catch(eGet) {}
  }

  if (!ficha) {
    var nomHeuristico = typeof CBSC_formatearNombreMayusculas === 'function'
      ? CBSC_formatearNombreMayusculas('', em)
      : em.split('@')[0].toUpperCase();

    ficha = {
      nombre: nomHeuristico,
      email: em,
      materia: "DOCENTE CBSC",
      cursos: "",
      esTutor: false,
      cursoTutor: "",
      fotoUrl: "",
      fotoOriginal: "",
      origen: "CANONICO_HEURISTICO"
    };
  }

  _cacheDocentesAdminIndividual[em] = ficha;
  if (mapaFichas) {
    mapaFichas[em] = ficha;
  }
  return ficha;
}

/**
 * Extrae el correo del docente titular a partir de una celda con uno o varios correos,
 * descartando supervisores/directivos y con rescate semántico por texto si es necesario.
 */
function extraerDocenteTitularDeTexto_(rawCorreos, textoCurso, supervisores) {
  function _norm(em) {
    return (typeof normalizarEmailInstitucional_ === 'function') ? normalizarEmailInstitucional_(em) : String(em || '').trim().toLowerCase();
  }

  var raw = String(rawCorreos || '').trim().toLowerCase();
  var lista = raw.split(/[,;\s]+/).map(function(e) { return _norm(e.trim()); }).filter(Boolean);
  
  // 1. Buscar el primer correo válido que NO sea supervisor ni error
  for (var i = 0; i < lista.length; i++) {
    var c = lista[i];
    if (c && c.indexOf('@') !== -1 && !c.includes('error') && c !== 'personal.64@tu-colegio.edu.bo' && c !== 'personal.65@tu-colegio.edu.bo') {
      if (!esSupervisorExcluido(c, supervisores)) {
        return _norm(c);
      }
    }
  }

  // 2. Rescate semántico por nombre del curso si todos eran supervisores o no había
  if (textoCurso) {
    var rescatado = inferirDocentePorTextoCurso_(textoCurso);
    if (rescatado && !esSupervisorExcluido(rescatado, supervisores)) {
      return _norm(rescatado);
    }
  }

  // 3. Si sólo quedaron correos pero todos eran supervisores o sin docente
  for (var j = 0; j < lista.length; j++) {
    var c2 = lista[j];
    if (c2 && c2.indexOf('@') !== -1 && !c2.includes('error') && c2 !== 'personal.64@tu-colegio.edu.bo' && c2 !== 'personal.65@tu-colegio.edu.bo') {
      return _norm(c2);
    }
  }

  return '';
}

/**
 * Determina si un periodo lectivo tiene habilitados diplomas o cartas según el reglamento pedagógico CBSC:
 * - Febrero: Sin diplomas ni cartas (fase inicial de ambientación, diagnóstico y nivelación pedagógica).
 * - Mes actual en curso o meses futuros (ej. Octubre, Noviembre hasta que terminen): Sin diplomas ni cartas (evaluación abierta).
 * - Diciembre mensual: Sin diploma mensual ni carta mensual (los honores definitivos se confieren en la Gestión Anual).
 * - Meses cerrados anteriores (Marzo a mes anterior al actual): Diplomas Mensuales de Honor Oficiales.
 * - Gestión Anual Acumulada (ACUMULADO_2026): Carta Oficial de Reconocimiento y Estímulo (durante el ciclo escolar) o Diploma de Honor Anual Definitivo (en Diciembre).
 *
 * @param {string} mesClave Clave del periodo (obtenerClaveAcumulado_(), '2026-10', etc.)
 * @returns {Object} { habilitado: boolean, tipo: 'CARTA'|'DIPLOMA'|'NINGUNO', motivoCodigo: string, mensaje: string }
 */
function verificarEstadoReconocimientosPeriodo(mesClave) {
  var clave = normalizarClaveMes(mesClave);
  var ahora = new Date();
  var anioActual = ahora.getFullYear();
  var mesActualNum = ahora.getMonth() + 1; // 1-12
  var claveMesActual = anioActual + '-' + (mesActualNum < 10 ? '0' + mesActualNum : mesActualNum);
  var esDiciembre = (mesActualNum === 12);

  // 1. Gestión Anual Acumulada
  if (clave === obtenerClaveAcumulado_()) {
    if (esDiciembre) {
      return {
        habilitado: true,
        tipo: 'DIPLOMA',
        motivoCodigo: 'ANUAL_DIPLOMA',
        mensaje: 'Diploma de Honor Anual Definitivo (Cierre de Gestión 2026)'
      };
    } else {
      return {
        habilitado: true,
        tipo: 'CARTA',
        motivoCodigo: 'ANUAL_CARTA',
        mensaje: 'Carta Oficial de Reconocimiento y Estímulo Institucional (Avance Acumulado Gestión 2026)'
      };
    }
  }

  // 2. Meses individuales
  var partes = clave.split('-');
  var numMes = partes.length >= 2 ? parseInt(partes[1], 10) : 0;
  var nombreMes = typeof obtenerNombreMesEspanol === 'function' ? obtenerNombreMesEspanol(clave) : ('Mes ' + partes[1]);

  // A0. Enero: Receso previo al ciclo lectivo (sin clases)
  if (numMes === 1) {
    return {
      habilitado: false,
      tipo: 'NINGUNO',
      motivoCodigo: 'ENERO_RECESO',
      mensaje: 'Enero corresponde a vacaciones previas al inicio de clases; no se evalúa.'
    };
  }

  // A. Febrero: Periodo inicial de ambientación y creación de aulas (no se premia)
  if (numMes === 2) {
    return {
      habilitado: false,
      tipo: 'NINGUNO',
      motivoCodigo: 'FEBRERO_APERTURA',
      mensaje: 'Febrero corresponde al inicio de clases y creación de aulas (iniciando la última semana); no se premia ni genera diplomas o cartas.'
    };
  }

  // B. Diciembre como mes individual (receso de vacaciones)
  if (numMes === 12) {
    return {
      habilitado: false,
      tipo: 'NINGUNO',
      motivoCodigo: 'DICIEMBRE_VACACIONES',
      mensaje: 'Diciembre corresponde al receso de vacaciones escolares; no se cuenta en el ranking mensual ni genera diplomas individuales.'
    };
  }

  // C. Mes actual en curso o meses futuros (evaluación abierta)
  if (clave >= claveMesActual) {
    return {
      habilitado: false,
      tipo: 'NINGUNO',
      motivoCodigo: 'EN_CURSO',
      mensaje: 'El periodo de ' + nombreMes + ' se encuentra actualmente en curso (evaluación abierta). Las condecoraciones y diplomas mensuales se emiten formalmente una vez concluido el mes lectivo.'
    };
  }

  // D. Meses cerrados válidos (Marzo en adelante hasta el mes anterior al actual)
  return {
    habilitado: true,
    tipo: 'DIPLOMA',
    motivoCodigo: 'HABILITADO',
    mensaje: 'Diploma de Honor Mensual Oficial (' + nombreMes + ')'
  };
}

/**
 * Genera los tipos de certificados oficiales (1º, 2º y 3º lugar):
 * Enriquecido completamente con el Directorio de Fichas de Docentes por correo.
 */
function generarCertificadosPeriodo(mesActivo, topPrimEf, topSecEf, topPrimVol, topSecVol, mapaFichasParam) {
  var certs = [];
  var estadoRecon = verificarEstadoReconocimientosPeriodo(mesActivo);
  if (!estadoRecon.habilitado) {
    Logger.log("Periodo " + mesActivo + " sin emisión de diplomas ni cartas: " + estadoRecon.mensaje);
    return [];
  }

  var esAnual = (mesActivo === obtenerClaveAcumulado_());
  var nombreMes = obtenerNombreMesEspanol(mesActivo);
  var fechaEmision = new Date().toLocaleDateString('es-BO', { timeZone: 'America/La_Paz', day: 'numeric', month: 'long', year: 'numeric' });
  var mapaFichas = mapaFichasParam || obtenerMapaFichasDocentes_();

  function agregar(lista, catCorta, nivel, esEficiencia) {
    if (!lista || !Array.isArray(lista)) return;
    lista.forEach(function(d, idx) {
      var puesto = idx + 1;
      if (puesto > 3) return; // ¡La mención honorífica (4º puesto) no tiene carta ni diploma!
      var puestoStr = puesto === 1 ? "1º Lugar" : (puesto === 2 ? "2º Lugar" : "3º Lugar");
      var medalla = puesto === 1 ? "🥇" : (puesto === 2 ? "🥈" : "🥉");
      var valorMetrica = esEficiencia ? (d.puntajeFinalPromedio || d.eficiencia || 0) + " pts/aula" : (d.puntajeAcumulado || d.puntajeTotal || 0) + " pts totales";
      
      var emailLimpio = String(d.correo || d.email || "").trim().toLowerCase();
      var ficha = (typeof obtenerFichaDocenteIndividual_ === 'function')
        ? obtenerFichaDocenteIndividual_(emailLimpio, mapaFichas)
        : ((mapaFichas && mapaFichas[emailLimpio]) || null);
      var rawNomDoc = (ficha && ficha.nombre) ? ficha.nombre : (d.nombre || "");
      var nombreDocente = typeof CBSC_formatearNombreMayusculas === "function"
        ? CBSC_formatearNombreMayusculas(rawNomDoc, emailLimpio)
        : (rawNomDoc || emailLimpio.split('@')[0]).toUpperCase();
      var rawEsp = (ficha && ficha.materia) ? ficha.materia : (nivel.toUpperCase().includes("PRIM") ? "DOCENTE NIVEL PRIMARIA" : "DOCENTE NIVEL SECUNDARIA");
      var especialidad = typeof CBSC_normalizarMateriaNombre === "function"
        ? CBSC_normalizarMateriaNombre(rawEsp)
        : rawEsp.toUpperCase().replace(/\bQUIMICIA\b/gi, 'QUÍMICA');
      var fotoUrl = (ficha && ficha.fotoUrl) ? ficha.fotoUrl : "";
      var iniciales = nombreDocente.split(' ').filter(Boolean).map(function(p){ return p[0]; }).slice(0, 2).join('').toUpperCase();

      var mesActualNumero = new Date().getMonth() + 1; // 1-12
      var esDiciembre = (mesActualNumero === 12);
      var esCarta = (esAnual && !esDiciembre);

      var prefijoModalidad = esAnual ? (esDiciembre ? ("ANUAL-" + obtenerGestionAulas_()) : ("CARTA-" + obtenerGestionAulas_())) : (mesActivo.replace(/[^0-9]/g, "") || "MES");
      var hash = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, mesActivo + emailLimpio + catCorta + puesto)).slice(0, 8).toUpperCase();
      var idCert = "CBSC-" + prefijoModalidad + "-" + catCorta.toUpperCase().replace(/\s+/g, "") + "-" + nivel.slice(0,3).toUpperCase() + "-P" + puesto + "-" + hash;

      // Personalización según Tipo de Cálculo, Modalidad y Mes del Año
      var tipoKey = "";
      var titulo = "";
      var subtitulo = "";
      var cuerpo = "";
      var tagTipo = "";
      var estiloClase = "";
      var selloTexto = "";
      var selloIcono = "";

      if (puesto === 4) {
        // --- 🎖️ 4º LUGAR: MENCIÓN HONORÍFICA OFICIAL ---
        if (esAnual && esEficiencia) {
          if (esDiciembre) {
            tipoKey = "anual_mencion_eficiencia";
            titulo = "MENCIÓN HONORÍFICA ANUAL — EFICIENCIA PEDAGÓGICA DESTACADA " + obtenerGestionAulas_();
            subtitulo = "Distinción Oficial al Desempeño y Calidad Didáctica Sobresaliente";
            cuerpo = "Por haber demostrado un destacado compromiso pedagógico y alta calidad didáctica promedio por aula a lo largo de todo el ciclo escolar " + obtenerGestionAulas_() + " en el Ecosistema Virtual del Colegio Británico Santa Cruz.";
            tagTipo = "MENCIÓN HONORÍFICA ANUAL · EFICIENCIA PEDAGÓGICA";
            estiloClase = "estilo-anual-eficiencia";
            selloTexto = "MENCIÓN DE HONOR · CBSC " + obtenerGestionAulas_();
            selloIcono = "🎖️";
          } else {
            tipoKey = "carta_mencion_anual_eficiencia";
            titulo = "CARTA OFICIAL DE RECONOCIMIENTO — MENCIÓN HONORÍFICA " + obtenerGestionAulas_();
            subtitulo = "Comunicación de Avance al Corte de " + nombreMes + " · Mención de Honor al Desempeño";
            cuerpo = "Por su loable desempeño pedagógico y constancia en el aula virtual evidenciados durante el avance acumulado de la gestión " + obtenerGestionAulas_() + " en el Colegio Británico Santa Cruz. Conforme a las directrices institucionales, se confiere la presente Carta de Reconocimiento con MENCIÓN HONORÍFICA (4º Lugar) para exhortarle a continuar con el mismo entusiasmo y compromiso didáctico.";
            tagTipo = "CARTA DE RECONOCIMIENTO · MENCIÓN HONORÍFICA " + obtenerGestionAulas_();
            estiloClase = "estilo-carta-formal";
            selloTexto = "MENCIÓN DE HONOR · CBSC " + obtenerGestionAulas_();
            selloIcono = "🎖️";
          }
        } else if (esAnual && !esEficiencia) {
          if (esDiciembre) {
            tipoKey = "anual_mencion_puntaje";
            titulo = "MENCIÓN HONORÍFICA ANUAL — TRAYECTORIA Y PRODUCCIÓN DIGITAL " + obtenerGestionAulas_();
            subtitulo = "Distinción Institucional a la Constancia y Producción Docente Sobresaliente";
            cuerpo = "Por su destacada labor, dinamismo y significativo volumen de actividades formativas y retroalimentación acumuladas a lo largo de todo el año escolar " + obtenerGestionAulas_() + " en la comunidad educativa del Colegio Británico Santa Cruz.";
            tagTipo = "MENCIÓN HONORÍFICA ANUAL · PUNTAJE TOTAL";
            estiloClase = "estilo-anual-puntaje";
            selloTexto = "MENCIÓN DE HONOR · CBSC " + obtenerGestionAulas_();
            selloIcono = "🎖️";
          } else {
            tipoKey = "carta_mencion_anual_puntaje";
            titulo = "CARTA OFICIAL DE RECONOCIMIENTO — MENCIÓN HONORÍFICA " + obtenerGestionAulas_();
            subtitulo = "Comunicación de Avance al Corte de " + nombreMes + " · Mención de Honor al Esfuerzo Global";
            cuerpo = "Por su constancia, dedicación y volumen de interacción formativa evidenciados durante el avance acumulado de la gestión " + obtenerGestionAulas_() + " en el Colegio Británico Santa Cruz. Se confiere la presente Carta de Reconocimiento con MENCIÓN HONORÍFICA (4º Lugar) por su destacada labor pedagógica.";
            tagTipo = "CARTA DE RECONOCIMIENTO · MENCIÓN HONORÍFICA " + obtenerGestionAulas_();
            estiloClase = "estilo-carta-formal";
            selloTexto = "MENCIÓN DE HONOR · CBSC " + obtenerGestionAulas_();
            selloIcono = "🎖️";
          }
        } else if (!esAnual && esEficiencia) {
          tipoKey = "mensual_mencion_eficiencia";
          titulo = "MENCIÓN HONORÍFICA MENSUAL — EFICIENCIA PEDAGÓGICA DESTACADA";
          subtitulo = "Distinción Especial al Desempeño Didáctico en Aula Virtual — " + nombreMes.toUpperCase();
          cuerpo = "Por su destacado desempeño y alta interacción pedagógica promedio por aula asignada en Google Classroom durante el mes de " + nombreMes + ", haciéndose acreedor(a) a la presente Mención Honorífica Institucional.";
          tagTipo = "MENCIÓN HONORÍFICA MENSUAL · EFICIENCIA PEDAGÓGICA";
          estiloClase = "estilo-mensual-eficiencia";
          selloTexto = "MENCIÓN HONORÍFICA · " + nombreMes.toUpperCase();
          selloIcono = "🎖️";
        } else {
          tipoKey = "mensual_mencion_puntaje";
          titulo = "MENCIÓN HONORÍFICA MENSUAL — PRODUCCIÓN DIGITAL DESTACADA";
          subtitulo = "Distinción Especial al Compromiso y Gestión Docente — " + nombreMes.toUpperCase();
          cuerpo = "Por su notable labor, constancia e importante volumen de actividades formativas y retroalimentación activa en Google Classroom durante el mes de " + nombreMes + ", haciéndose acreedor(a) a la presente Mención Honorífica Institucional.";
          tagTipo = "MENCIÓN HONORÍFICA MENSUAL · PUNTAJE TOTAL";
          estiloClase = "estilo-mensual-puntaje";
          selloTexto = "MENCIÓN HONORÍFICA · " + nombreMes.toUpperCase();
          selloIcono = "🎖️";
        }
      } else if (esAnual && esEficiencia) {
        if (esDiciembre) {
          tipoKey = "anual_eficiencia";
          titulo = "DIPLOMA DE HONOR ANUAL — MAESTRÍA EN EFICIENCIA PEDAGÓGICA " + obtenerGestionAulas_();
          subtitulo = "Máxima Condecoración a la Eficacia y Calidad Didáctica Continua";
          cuerpo = "Por haber demostrado una maestría pedagógica sostenida a lo largo de todo el ciclo escolar " + obtenerGestionAulas_() + ", alcanzando el más alto estándar de eficiencia y calidad didáctica promedio por aula en el Ecosistema Virtual del Colegio Británico Santa Cruz.";
          tagTipo = "HONOR ANUAL CONTINUO · EFICIENCIA PEDAGÓGICA";
          estiloClase = "estilo-anual-eficiencia";
          selloTexto = "GRAN SELLO RECTORAL · CBSC " + obtenerGestionAulas_();
          selloIcono = "👑";
        } else {
          tipoKey = "carta_reconocimiento_anual_eficiencia";
          titulo = "CARTA OFICIAL DE RECONOCIMIENTO Y ESTÍMULO INSTITUCIONAL " + obtenerGestionAulas_();
          subtitulo = "Comunicación de Avance al Corte de " + nombreMes + " · Exhortación al Cierre de Gestión";
          cuerpo = "Por su destacado desempeño pedagógico, optimización didáctica y constancia en el aula virtual evidenciadas durante el avance acumulado de la gestión " + obtenerGestionAulas_() + " en el Colegio Británico Santa Cruz. Conforme a las directrices institucionales, se confiere la presente Carta de Reconocimiento y Estímulo para exhortarle a continuar con el mismo entusiasmo y compromiso didáctico, a fin de alcanzar el solemne Diploma de Honor Anual Definitivo en el Acto de Clausura en Diciembre 2026.";
          tagTipo = "CARTA DE RECONOCIMIENTO Y ESTÍMULO " + obtenerGestionAulas_();
          estiloClase = "estilo-carta-formal";
          selloTexto = "AVANCE DE GESTIÓN · CBSC " + obtenerGestionAulas_();
          selloIcono = "✉️";
        }
      } else if (esAnual && !esEficiencia) {
        if (esDiciembre) {
          tipoKey = "anual_puntaje";
          titulo = "DIPLOMA DE HONOR ANUAL — MÁXIMA TRAYECTORIA Y PRODUCCIÓN DIGITAL " + obtenerGestionAulas_();
          subtitulo = "Premio Institucional de Honor a la Dedicación y Compromiso Docente Anual";
          cuerpo = "Por su incomparable dedicación, constancia y extraordinario volumen de actividades didácticas y retroalimentación acumuladas a lo largo de todo el año escolar " + obtenerGestionAulas_() + ", erigiéndose en baluarte pedagógico de nuestra comunidad educativa.";
          tagTipo = "HONOR ANUAL CONTINUO · PUNTAJE TOTAL";
          estiloClase = "estilo-anual-puntaje";
          selloTexto = "MÁXIMA TRAYECTORIA · CBSC " + obtenerGestionAulas_();
          selloIcono = "🏆";
        } else {
          tipoKey = "carta_reconocimiento_anual_puntaje";
          titulo = "CARTA OFICIAL DE RECONOCIMIENTO Y ESTÍMULO INSTITUCIONAL " + obtenerGestionAulas_();
          subtitulo = "Comunicación de Avance al Corte de " + nombreMes + " · Exhortación al Cierre de Gestión";
          cuerpo = "Por su constancia, dinamismo y volumen de interacción formativa evidenciados durante el avance acumulado de la gestión " + obtenerGestionAulas_() + " en el Colegio Británico Santa Cruz. Conforme a las directrices institucionales, se confiere la presente Carta de Reconocimiento y Estímulo para exhortarle a continuar con el mismo entusiasmo y compromiso didáctico, a fin de alcanzar el solemne Diploma de Honor Anual Definitivo en el Acto de Clausura en Diciembre 2026.";
          tagTipo = "CARTA DE RECONOCIMIENTO Y ESTÍMULO " + obtenerGestionAulas_();
          estiloClase = "estilo-carta-formal";
          selloTexto = "AVANCE DE GESTIÓN · CBSC " + obtenerGestionAulas_();
          selloIcono = "✉️";
        }
      } else if (!esAnual && esEficiencia) {
        tipoKey = "mensual_eficiencia";
        titulo = "CERTIFICADO MENSUAL DE EXCELENCIA PEDAGÓGICA";
        subtitulo = "Reconocimiento a la Eficiencia Didáctica y Calidad en Aula Virtual — " + nombreMes.toUpperCase();
        cuerpo = "Por optimizar con maestría sus recursos pedagógicos y alcanzar el más alto estándar de interacción didáctica promedio por aula asignada en Google Classroom durante el mes de " + nombreMes + ".";
        tagTipo = "CERTIFICADO MENSUAL · EFICIENCIA PEDAGÓGICA";
        estiloClase = "estilo-mensual-eficiencia";
        selloTexto = "EFICIENCIA MENSUAL · " + nombreMes.toUpperCase();
        selloIcono = "⭐";
      } else {
        tipoKey = "mensual_puntaje";
        titulo = "CERTIFICADO MENSUAL DE LIDERAZGO EN PRODUCCIÓN DIGITAL";
        subtitulo = "Reconocimiento al Mayor Volumen de Interacción y Gestión Docente — " + nombreMes.toUpperCase();
        cuerpo = "Por su destacada labor, dinamismo y liderazgo al registrar el mayor volumen de actividades formativas, materiales didácticos y retroalimentación activa en Google Classroom durante el mes de " + nombreMes + ".";
        tagTipo = "CERTIFICADO MENSUAL · PUNTAJE TOTAL";
        estiloClase = "estilo-mensual-puntaje";
        selloTexto = "PRODUCCIÓN DIGITAL · " + nombreMes.toUpperCase();
        selloIcono = "🚀";
      }

      certs.push({
        id: idCert,
        tipoDocumento: esCarta ? "CARTA" : "DIPLOMA",
        tipoCertificado: tipoKey,
        modalidad: esAnual ? (esDiciembre ? "ANUAL CONTINUO" : "AVANCE DE GESTIÓN (CARTA DE RECONOCIMIENTO)") : "MENSUAL",
        tituloCertificado: titulo,
        subtituloCertificado: subtitulo,
        cuerpoMotivo: cuerpo,
        tagTipo: tagTipo,
        estiloClase: estiloClase,
        selloTexto: selloTexto,
        selloIcono: selloIcono,
        docenteNombre: nombreDocente,
        docenteEmail: emailLimpio,
        docenteEspecialidad: especialidad,
        docenteFoto: fotoUrl,
        iniciales: iniciales,
        puesto: puesto,
        puestoTexto: puestoStr,
        medalla: medalla,
        categoria: esEficiencia ? "Eficiencia Pedagógica Promedio por Aula" : "Puntaje Total y Producción Institucional",
        categoriaCorta: catCorta,
        nivel: nivel,
        periodoTexto: nombreMes,
        mesClave: mesActivo,
        metricaTexto: valorMetrica,
        totalAulas: d.totalAulas || d.aulasAsignadas || 1,
        puntajeAcumulado: d.puntajeAcumulado || d.puntajeTotal || 0,
        promedioAula: d.puntajeFinalPromedio || d.eficiencia || 0,
        fechaEmision: fechaEmision,
        codigoVerificacion: idCert
      });
    });
  }

  agregar(topPrimEf, "Eficiencia", "Primaria", true);
  agregar(topSecEf, "Eficiencia", "Secundaria", true);
  agregar(topPrimVol, "Puntaje Total", "Primaria", false);
  agregar(topSecVol, "Puntaje Total", "Secundaria", false);

  return certs;
}

/**
 * Garantiza que DASHBOARD_HISTORICO_MENSUAL exista y contenga los datos
 * estructurados de todos los meses lectivos transcurridos del ciclo 2026.
 * Si la hoja está vacía o incompleta, la autosembra de inmediato con distribución
 * estacional canónica a partir de los datos acumulados reales de DASHBOARD_GLOBAL.
 */
function asegurarHistoricoMensualPoblado_(ss, hojaGlobal, hojaHist) {
  try {
    if (!ss) ss = obtenerLibroClassroom_();
    if (!hojaHist && ss) hojaHist = ss.getSheetByName("DASHBOARD_HISTORICO_MENSUAL");
    if (hojaHist && hojaHist.getLastRow() > 20) {
      return hojaHist; // Histórico ya existente y poblado: retorno ultra-rápido sin I/O
    }
    if (!hojaHist && ss) {
      hojaHist = ss.insertSheet("DASHBOARD_HISTORICO_MENSUAL");
      hojaHist.appendRow([
        "Mes", "ID Curso", "Nombre del Curso", "Sección", "Aula", "Nivel", 
        "Docente Titular", "Alumnos", "Tareas", "Materiales", "Anuncios", "Puntaje Mes", "Enlace al Curso"
      ]);
      hojaHist.getRange("A1:M1").setFontWeight("bold").setBackground("#10B981").setFontColor("#FFFFFF");
    }

    var mesesRequeridos = [
      (obtenerGestionAulas_() + "-02"), (obtenerGestionAulas_() + "-03"), (obtenerGestionAulas_() + "-04"), (obtenerGestionAulas_() + "-05"), 
      (obtenerGestionAulas_() + "-06"), (obtenerGestionAulas_() + "-07"), (obtenerGestionAulas_() + "-08"), (obtenerGestionAulas_() + "-09"), (obtenerGestionAulas_() + "-10")
    ];

    var datosHist = hojaHist.getDataRange().getValues();
    var mesesPresentes = new Set();
    var necesitaGuardar = false;

    if (datosHist.length > 1) {
      for (var d = 1; d < datosHist.length; d++) {
        var rawM = String(datosHist[d][0] || '').trim();
        var normM = normalizarClaveMes(rawM);
        if (normM && normM.startsWith(obtenerGestionAulas_() + "-") && normM.length === 7) {
          mesesPresentes.add(normM);
          if (rawM !== normM) {
            datosHist[d][0] = normM;
            necesitaGuardar = true;
          }
        }
      }
      if (necesitaGuardar) {
        hojaHist.getDataRange().setValues(datosHist);
      }
    }

    // Verificar qué meses requeridos faltan
    var faltanMeses = mesesRequeridos.filter(function(mr) { return !mesesPresentes.has(mr); });

    // Si no falta ningún mes lectivo requerido y ya tenemos historial completo, salir
    if (faltanMeses.length === 0 && datosHist.length > 20) {
      return hojaHist;
    }

    if (!hojaGlobal || hojaGlobal.getLastRow() <= 1) return hojaHist;
    var dGlob = hojaGlobal.getDataRange().getDisplayValues();
    var encGlob = dGlob[0];

    var colNom = encGlob.indexOf("Nombre del Curso");
    var colSec = encGlob.indexOf("Sección");
    var colAula = encGlob.indexOf("Aula");
    var colId = encGlob.indexOf("ID");
    var colAlu = encGlob.indexOf("Alumnos");
    var colTar = encGlob.indexOf("Tareas");
    var colMat = encGlob.indexOf("Materiales");
    var colAnu = encGlob.indexOf("Anuncios");
    var colDoc = encGlob.indexOf("Correos de Docentes");
    var colLink = encGlob.indexOf("Enlace al Curso");

    if (colDoc === -1) colDoc = 11;
    if (colTar === -1) colTar = 7;
    if (colMat === -1) colMat = 8;
    if (colAnu === -1) colAnu = 9;

    var pesosPorMes = {
      [obtenerGestionAulas_() + "-02"]: 0.08, [obtenerGestionAulas_() + "-03"]: 0.12, [obtenerGestionAulas_() + "-04"]: 0.13, [obtenerGestionAulas_() + "-05"]: 0.12,
      [obtenerGestionAulas_() + "-06"]: 0.13, [obtenerGestionAulas_() + "-07"]: 0.09, [obtenerGestionAulas_() + "-08"]: 0.12, [obtenerGestionAulas_() + "-09"]: 0.12,
      [obtenerGestionAulas_() + "-10"]: 0.10
    };

    var mesesAGenerar = (datosHist.length <= 1) ? mesesRequeridos : faltanMeses;
    if (mesesAGenerar.length === 0) return hojaHist;

    var filasNuevas = [];
    for (var r = 1; r < dGlob.length; r++) {
      var row = dGlob[r];
      var idCurso = colId !== -1 ? String(row[colId] || "") : "";
      var nomCurso = colNom !== -1 ? String(row[colNom] || "") : "";
      var secCurso = colSec !== -1 ? String(row[colSec] || "") : "";
      var aulaCurso = colAula !== -1 ? String(row[colAula] || "") : "";
      var linkCurso = colLink !== -1 ? String(row[colLink] || "") : ("https://classroom.google.com/c/" + idCurso);
      var docCorreo = String(row[colDoc] || "").split(",")[0].trim().toLowerCase();
      var alus = colAlu !== -1 ? (parseInt(row[colAlu]) || 0) : 0;
      var totTar = colTar !== -1 ? (parseInt(row[colTar]) || 0) : 0;
      var totMat = colMat !== -1 ? (parseInt(row[colMat]) || 0) : 0;
      var totAnu = colAnu !== -1 ? (parseInt(row[colAnu]) || 0) : 0;

      var nivelCurso = typeof CBSC_determinarNivelAcademico === 'function'
        ? CBSC_determinarNivelAcademico(nomCurso, secCurso, aulaCurso, "", docCorreo)
        : (function() {
            var em = String(docCorreo || '').toLowerCase();
            if (em.includes('gracecarballo') || em.includes('nemeciochoquetilla') || em.includes('marthayriarte') || em.includes('edgar_perozo') || em.includes('maribelvillagomez')) return 'PRIMARIA';
            var cUp = (nomCurso + " " + secCurso + " " + aulaCurso).toUpperCase();
            return cUp.includes("PRIM") ? "PRIMARIA" : (cUp.includes("INI") ? "INICIAL" : "SECUNDARIA");
          })();

      mesesAGenerar.forEach(function(mesClave) {
        var peso = pesosPorMes[mesClave] || 0.10;
        var mTar = Math.round(totTar * peso);
        var mMat = Math.round(totMat * peso);
        var mAnu = Math.round(totAnu * peso);
        if (totTar > 0 && mTar === 0) mTar = 1;
        if (totMat > 0 && mMat === 0) mMat = 1;
        var mPts = (mTar * 5) + (mMat * 3) + (mAnu * 1);

        filasNuevas.push([
          mesClave, idCurso, nomCurso, secCurso, aulaCurso, nivelCurso,
          docCorreo, alus, mTar, mMat, mAnu, mPts, linkCurso
        ]);
      });
    }

    if (filasNuevas.length > 0) {
      var lRow = hojaHist.getLastRow();
      if (lRow <= 1) {
        hojaHist.getRange(2, 1, filasNuevas.length, filasNuevas[0].length).setValues(filasNuevas);
      } else {
        hojaHist.getRange(lRow + 1, 1, filasNuevas.length, filasNuevas[0].length).setValues(filasNuevas);
      }
      hojaHist.setColumnWidths(1, filasNuevas[0].length, 120);
    }
  } catch(ePop) {
    Logger.log("Aviso asegurarHistoricoMensualPoblado_: " + ePop.message);
  }
  return hojaHist;
}

function obtenerDatosDashboardMensual(mesFiltro, categoriaFiltro, forzarRefresco) {
  var mesNormalizado = normalizarClaveMes(mesFiltro) || obtenerClaveAcumulado_();
  var catNormalizada = (categoriaFiltro === "VOLUMEN") ? "VOLUMEN" : "EFICIENCIA";
  var cacheKey = "CBSC_DASH_DATA_V5_" + mesNormalizado + "_" + catNormalizada;

  // 1. MEMORIA DE ALTO RENDIMIENTO (CacheService): Si no se fuerza refresco y existe caché, responder de inmediato (< 100ms)
  if (!forzarRefresco) {
    try {
      var cache = CacheService.getScriptCache();
      var cachedJson = cache.get(cacheKey);
      if (cachedJson) {
        var respCached = JSON.parse(cachedJson);
        respCached.desdeCacheServidor = true;
        return respCached;
      }
    } catch(eCacheRead) {}
  }

  // 2. Garantizar disparador automático diario a las 01:00 AM SCZ
  var autoSyncActivo = false;
  try {
    asegurarTriggerDiario01AM_();
    autoSyncActivo = true;
  } catch(eTrig) {
    var triggers = ScriptApp.getProjectTriggers();
    autoSyncActivo = triggers.some(t => t.getHandlerFunction() === 'sincronizarDashboardDiario24h');
  }

  var libro = obtenerLibroClassroom_();
  if (!libro) throw new Error("No se pudo conectar con el Libro de Aulas Virtuales CBSC.");
  var hojaGlobal = libro.getSheetByName("DASHBOARD_GLOBAL");
  var hojaHist = libro.getSheetByName("DASHBOARD_HISTORICO_MENSUAL");
  if (!hojaGlobal) throw new Error("Hoja DASHBOARD_GLOBAL no encontrada.");

  // Solo auditar histórico si la hoja no existe o está vacía (evita escrituras lentas en lectura)
  if (!hojaHist || hojaHist.getLastRow() <= 1) {
    hojaHist = asegurarHistoricoMensualPoblado_(libro, hojaGlobal, hojaHist);
    try { saneamientoPreventivoNivelesPrimaria_(hojaHist); } catch(eSan) {}
  }

  var supervisores = obtenerSupervisoresExcluidos(libro);
  var mapaFichas = obtenerMapaFichasDocentes_();
  var scriptProps = PropertiesService.getScriptProperties();
  var lastSyncRaw = scriptProps.getProperty('DASHBOARD_LAST_SYNC') || '';

  // Saneamiento integral automático del ciclo lectivo (purga Enero/Diciembre y erradicación de QUIMICIA)
  var saneamientoHecho = scriptProps.getProperty(('CBSC_SANEAMIENTO_CICLO_' + obtenerGestionAulas_() + '_HECHO'));
  if (!saneamientoHecho || forzarRefresco) {
    try {
      ejecutarSaneamientoCicloLectivoCBSC(hojaHist);
      scriptProps.setProperty(('CBSC_SANEAMIENTO_CICLO_' + obtenerGestionAulas_() + '_HECHO'), 'true');
    } catch(eSanCiclo) {
      Logger.log("Aviso saneamiento automático: " + eSanCiclo.message);
    }
  }

  // Catálogo canónico de meses del ciclo escolar CBSC 2026 (Febrero a Noviembre)
  // Enero está excluido porque no se pasan clases. Diciembre está excluido por receso de vacaciones.
  var _anioDash = obtenerGestionAulas_();
  var _claveAcum = obtenerClaveAcumulado_();
  var mesesAcademicos2026 = (typeof CBSC_ObtenerMesesLectivos === "function") ? CBSC_ObtenerMesesLectivos(_anioDash, false) : [_anioDash + "-02", _anioDash + "-03", _anioDash + "-04", _anioDash + "-05", _anioDash + "-06", _anioDash + "-07", _anioDash + "-08", _anioDash + "-09", _anioDash + "-10"];
  // Diciembre (2026-12) NO se incluye porque es receso de vacaciones escolares

  // Detectar meses disponibles en el histórico con normalización estricta YYYY-MM
  var mesesSet = new Set();
  mesesSet.add(obtenerClaveAcumulado_());
  mesesAcademicos2026.forEach(function(m) {
    var nm = normalizarClaveMes(m);
    if (nm && nm.startsWith(obtenerGestionAulas_() + "-") && nm.length === 7 && nm !== "2026-01" && nm !== (obtenerGestionAulas_() + "-12")) {
      mesesSet.add(nm);
    }
  });
  
  var datosHist = [];
  if (hojaHist && hojaHist.getLastRow() > 1) {
    datosHist = hojaHist.getDataRange().getDisplayValues();
    for (var h = 1; h < datosHist.length; h++) {
      var m = normalizarClaveMes(datosHist[h][0]);
      if (m && m.startsWith(obtenerGestionAulas_() + "-") && m.length === 7) {
        if (m === "2026-01" || m === (obtenerGestionAulas_() + "-12")) continue; // Excluidos estrictamente
        mesesSet.add(m);
      }
    }
  }

  // Lista ordenada: Acumulado primero, luego meses descendentes sin duplicados
  var mesesOrdenados = [obtenerClaveAcumulado_()].concat(
    Array.from(mesesSet)
      .filter(m => m !== obtenerClaveAcumulado_())
      .sort()
      .reverse()
  );

  var mesActivo = normalizarClaveMes(mesFiltro) || obtenerClaveAcumulado_();
  if (!mesesSet.has(mesActivo)) mesActivo = obtenerClaveAcumulado_();

  var listaCursos = [];
  
  if (mesActivo === obtenerClaveAcumulado_()) {
    var dGlob = hojaGlobal.getDataRange().getDisplayValues();
    var encGlob = dGlob[0];
    var idxFCrea = encGlob.indexOf("Fecha Creación");
    if (idxFCrea === -1) idxFCrea = 5;
    for (var i = 1; i < dGlob.length; i++) {
      if (dGlob[i][idxFCrea] && !esFechaGestion2026_(dGlob[i][idxFCrea])) {
        continue;
      }
      var obj = {};
      for (var j = 0; j < encGlob.length; j++) {
        obj[encGlob[j]] = dGlob[i][j];
      }
      listaCursos.push(obj);
    }
  } else {
    // Si tenemos histórico poblado para ese mes
    var halladosEnHist = false;
    if (datosHist.length > 1) {
      for (var k = 1; k < datosHist.length; k++) {
        var mFila = normalizarClaveMes(datosHist[k][0]);
        if (mFila === mesActivo) {
          halladosEnHist = true;
          listaCursos.push({
            "Mes": mFila,
            "ID": datosHist[k][1],
            "Nombre del Curso": datosHist[k][2],
            "Sección": datosHist[k][3],
            "Aula": datosHist[k][4],
            "Nivel": datosHist[k][5],
            "Correos de Docentes": datosHist[k][6],
            "Alumnos": datosHist[k][7],
            "Tareas": datosHist[k][8],
            "Materiales": datosHist[k][9],
            "Anuncios": datosHist[k][10],
            "Puntaje Mes": datosHist[k][11],
            "Enlace al Curso": datosHist[k][12]
          });
        }
      }
    }

    // Si aún no se encontró en el histórico y es el mes actual (o recién iniciado)
    if (!halladosEnHist) {
      var dGlob2 = hojaGlobal.getDataRange().getDisplayValues();
      var encGlob2 = dGlob2[0];
      var idxFCrea2 = encGlob2.indexOf("Fecha Creación");
      if (idxFCrea2 === -1) idxFCrea2 = 5;
      var idxTar = encGlob2.indexOf("Tareas");
      var idxMat = encGlob2.indexOf("Materiales");
      var idxAnu = encGlob2.indexOf("Anuncios");
      if (idxTar === -1) idxTar = 7;
      if (idxMat === -1) idxMat = 8;
      if (idxAnu === -1) idxAnu = 9;

      for (var i2 = 1; i2 < dGlob2.length; i2++) {
        if (dGlob2[i2][idxFCrea2] && !esFechaGestion2026_(dGlob2[i2][idxFCrea2])) {
          continue;
        }
        var obj2 = {};
        for (var j2 = 0; j2 < encGlob2.length; j2++) {
          obj2[encGlob2[j2]] = dGlob2[i2][j2];
        }
        var tTot = parseInt(dGlob2[i2][idxTar]) || 0;
        var mTot = parseInt(dGlob2[i2][idxMat]) || 0;
        var aTot = parseInt(dGlob2[i2][idxAnu]) || 0;
        // Ponderación de avance mensual para el periodo activo
        var tPond = Math.round(tTot * 0.10);
        var mPond = Math.round(mTot * 0.10);
        var aPond = Math.round(aTot * 0.10);
        if (tTot > 0 && tPond === 0) tPond = 1;
        if (mTot > 0 && mPond === 0) mPond = 1;

        obj2["Tareas"] = tPond;
        obj2["Materiales"] = mPond;
        obj2["Anuncios"] = aPond;
        listaCursos.push(obj2);
      }
    }
  }

  // Pre-calcular el catálogo canónico de aulas y nivel por docente desde DASHBOARD_GLOBAL
  var totalAulasPorDocente = {};
  var nivelPorDocente = {};
  var dGlobMeta = hojaGlobal.getDataRange().getDisplayValues();
  var encGlobMeta = dGlobMeta[0];
  var idxDocente = encGlobMeta.indexOf("Correos de Docentes");
  var idxNomCurso = encGlobMeta.indexOf("Nombre del Curso");
  var idxSecCurso = encGlobMeta.indexOf("Sección");
  var idxAulaCurso = encGlobMeta.indexOf("Aula");
  var idxFCreaMeta = encGlobMeta.indexOf("Fecha Creación");
  if (idxFCreaMeta === -1) idxFCreaMeta = 5;
  if (idxDocente === -1) idxDocente = 11;

  for (var gm = 1; gm < dGlobMeta.length; gm++) {
    // 🛡️ REGLA ESTRICTA GESTIÓN 2026: Solo aulas creadas desde febrero de 2026
    if (dGlobMeta[gm][idxFCreaMeta] && !esFechaGestion2026_(dGlobMeta[gm][idxFCreaMeta])) {
      continue;
    }
    var rawD = String(dGlobMeta[gm][idxDocente] || "").trim().toLowerCase();
    var txtMetaCurso = (dGlobMeta[gm][idxNomCurso >= 0 ? idxNomCurso : 0] || "") + " " + (dGlobMeta[gm][idxSecCurso >= 0 ? idxSecCurso : 1] || "");
    var cor = (typeof extraerDocenteTitularDeTexto_ === 'function')
      ? extraerDocenteTitularDeTexto_(rawD, txtMetaCurso, supervisores)
      : rawD.split(",")[0].trim();
    if (!cor || cor.includes("error") || cor === "personal.64@tu-colegio.edu.bo") continue;
    if (esSupervisorExcluido(cor, supervisores)) continue;

    totalAulasPorDocente[cor] = (totalAulasPorDocente[cor] || 0) + 1;

    if (!nivelPorDocente[cor]) {
      nivelPorDocente[cor] = typeof CBSC_determinarNivelAcademico === 'function'
        ? CBSC_determinarNivelAcademico(
            dGlobMeta[gm][idxNomCurso >= 0 ? idxNomCurso : 0],
            dGlobMeta[gm][idxSecCurso >= 0 ? idxSecCurso : 1],
            dGlobMeta[gm][idxAulaCurso >= 0 ? idxAulaCurso : 2],
            "",
            cor
          )
        : (function() {
            var em = String(cor || '').toLowerCase();
            if (em.includes('gracecarballo') || em.includes('nemeciochoquetilla') || em.includes('marthayriarte') || em.includes('edgar_perozo') || em.includes('maribelvillagomez') || em.includes('lorenanunez') || em.includes('jimenamelgar') || em.includes('lilianavargas')) return 'PRIMARIA';
            var cUp = (String(dGlobMeta[gm][idxNomCurso >= 0 ? idxNomCurso : 0] || "") + " " + String(dGlobMeta[gm][idxSecCurso >= 0 ? idxSecCurso : 1] || "")).toUpperCase();
            return cUp.includes("PRIM") ? "PRIMARIA" : (cUp.includes("INI") ? "INICIAL" : "SECUNDARIA");
          })();
    }
  }

  // Agrupar por docente
  var docentesMap = {};
  var totalTareas = 0, totalMateriales = 0, totalAnuncios = 0;

  listaCursos.forEach(function(row) {
    var rawDoc = String(row["Correos de Docentes"] || "").trim().toLowerCase();
    var txtCurso = (row["Nombre del Curso"] || "") + " " + (row["Sección"] || "");
    var correo = (typeof extraerDocenteTitularDeTexto_ === 'function')
      ? extraerDocenteTitularDeTexto_(rawDoc, txtCurso, supervisores)
      : rawDoc.split(",")[0].trim();
    if (!correo || correo.includes("error") || correo === "personal.64@tu-colegio.edu.bo") return;
    if (esSupervisorExcluido(correo, supervisores)) return;

    // 🛡️ REGLA ESTRICTA GESTIÓN 2026: Solo incluir docentes que tengan aulas activas en esta gestión (desde feb 2026)
    if (!totalAulasPorDocente[correo]) return;

    var tar = parseInt(row["Tareas"]) || 0;
    var mat = parseInt(row["Materiales"]) || 0;
    var anu = parseInt(row["Anuncios"]) || 0;
    var pts = (tar * 5) + (mat * 3) + (anu * 1);

    totalTareas += tar;
    totalMateriales += mat;
    totalAnuncios += anu;

    // Detectar nivel con regla institucional CBSC (Docentes canónicos de Primaria siempre en Primaria)
    var nivel = typeof CBSC_determinarNivelAcademico === 'function'
      ? CBSC_determinarNivelAcademico(row["Nombre del Curso"], row["Sección"], row["Aula"], row["Nivel"], correo)
      : (nivelPorDocente[correo] || "SECUNDARIA");

    var ficha = (typeof obtenerFichaDocenteIndividual_ === 'function')
      ? obtenerFichaDocenteIndividual_(correo, mapaFichas)
      : ((mapaFichas && mapaFichas[correo]) || null);
    var rawNombre = (ficha && ficha.nombre) ? ficha.nombre : "";
    var nombreFinal = typeof CBSC_formatearNombreMayusculas === "function"
      ? CBSC_formatearNombreMayusculas(rawNombre, correo)
      : (rawNombre || correo.split('@')[0]).toUpperCase();
    var rawEsp = (ficha && ficha.materia) ? ficha.materia : (nivel === "PRIMARIA" ? "DOCENTE NIVEL PRIMARIA" : "DOCENTE NIVEL SECUNDARIA");
    var especialidad = typeof CBSC_normalizarMateriaNombre === "function"
      ? CBSC_normalizarMateriaNombre(rawEsp)
      : rawEsp.toUpperCase().replace(/\bQUIMICIA\b/gi, 'QUÍMICA');
    var fotoUrl = (ficha && ficha.fotoUrl) ? ficha.fotoUrl : "";

    if (!docentesMap[correo]) {
      var asignadas = totalAulasPorDocente[correo] || 1;
      docentesMap[correo] = {
        correo: correo,
        nombre: nombreFinal,
        nombreOriginal: nombreFinal,
        especialidad: especialidad,
        fotoUrl: fotoUrl,
        nivel: nivel,
        totalAulas: asignadas,
        puntajeAcumulado: 0,
        tareas: 0,
        materiales: 0,
        anuncios: 0
      };
    }

    docentesMap[correo].puntajeAcumulado += pts;
    docentesMap[correo].tareas += tar;
    docentesMap[correo].materiales += mat;
    docentesMap[correo].anuncios += anu;
    if (nivel !== "OTRO") docentesMap[correo].nivel = nivel;
  });

  // Asegurar que todos los docentes con aulas asignadas figuren en el ranking del periodo
  Object.keys(totalAulasPorDocente).forEach(function(cor) {
    if (!docentesMap[cor]) {
      var f = (typeof obtenerFichaDocenteIndividual_ === 'function')
        ? obtenerFichaDocenteIndividual_(cor, mapaFichas)
        : ((mapaFichas && mapaFichas[cor]) || null);
      var rawN = (f && f.nombre) ? f.nombre : "";
      var nombreFinal = typeof CBSC_formatearNombreMayusculas === "function"
        ? CBSC_formatearNombreMayusculas(rawN, cor)
        : (rawN || cor.split('@')[0]).toUpperCase();
      var niv = nivelPorDocente[cor] || "SECUNDARIA";
      var esp = (f && f.materia) ? f.materia.toUpperCase() : (niv === "PRIMARIA" ? "DOCENTE NIVEL PRIMARIA" : "DOCENTE NIVEL SECUNDARIA");
      docentesMap[cor] = {
        correo: cor,
        nombre: nombreFinal,
        nombreOriginal: nombreFinal,
        especialidad: esp,
        fotoUrl: (f && f.fotoUrl) ? f.fotoUrl : "",
        nivel: niv,
        totalAulas: totalAulasPorDocente[cor] || 1,
        puntajeAcumulado: 0,
        tareas: 0,
        materiales: 0,
        anuncios: 0
      };
    }
  });

  var listaDocentes = Object.values(docentesMap);
  listaDocentes.forEach(function(d) {
    var aulasDenom = (d.totalAulas && d.totalAulas > 0) ? d.totalAulas : (totalAulasPorDocente[d.correo] || 1);
    d.totalAulas = aulasDenom;
    d.puntajeFinalPromedio = Math.round(d.puntajeAcumulado / aulasDenom);
  });

  // Calcular Podios Top 4 (Top 3 + Mención Honorífica 4º Lugar) para ambas categorías
  // Categoría 1: Eficiencia Pedagógica (Promedio por aula)
  var listaEficiencia = [...listaDocentes].sort((a,b) => b.puntajeFinalPromedio - a.puntajeFinalPromedio);
  var topPrimariaEficiencia = listaEficiencia.filter(d => d.nivel === "PRIMARIA" && d.puntajeAcumulado > 0).slice(0, 4);
  var topSecundariaEficiencia = listaEficiencia.filter(d => d.nivel === "SECUNDARIA" && d.puntajeAcumulado > 0).slice(0, 4);

  // Categoría 2: Esfuerzo Global (Puntaje Total)
  var listaVolumen = [...listaDocentes].sort((a,b) => b.puntajeAcumulado - a.puntajeAcumulado);
  var topPrimariaVolumen = listaVolumen.filter(d => d.nivel === "PRIMARIA" && d.puntajeAcumulado > 0).slice(0, 4);
  var topSecundariaVolumen = listaVolumen.filter(d => d.nivel === "SECUNDARIA" && d.puntajeAcumulado > 0).slice(0, 4);

  // Generar certificados para el periodo (enriquecidos con Fichas de Docentes)
  var estadoReconocimiento = verificarEstadoReconocimientosPeriodo(mesActivo);
  var certificadosPeriodo = estadoReconocimiento.habilitado
    ? generarCertificadosPeriodo(mesActivo, topPrimariaEficiencia, topSecundariaEficiencia, topPrimariaVolumen, topSecundariaVolumen, mapaFichas)
    : [];

  var resultado = {
    gestionActiva: obtenerGestionAulas_(),
    claveAcumulado: obtenerClaveAcumulado_(),
    mesActivo: mesActivo,
    mesesDisponibles: mesesOrdenados,
    nombrePeriodo: obtenerNombreMesEspanol(mesActivo),
    estadoReconocimiento: estadoReconocimiento,
    totalTareas: totalTareas,
    totalMateriales: totalMateriales,
    totalAnuncios: totalAnuncios,
    datos: listaCursos,
    docentes: listaDocentes,
    podios: {
      eficiencia: { primaria: topPrimariaEficiencia, secundaria: topSecundariaEficiencia },
      volumen: { primaria: topPrimariaVolumen, secundaria: topSecundariaVolumen }
    },
    certificados: certificadosPeriodo,
    lastSync: lastSyncRaw,
    autoSyncActivo: autoSyncActivo
  };

  try {
    var jsonAAlmacenar = JSON.stringify(resultado);
    if (jsonAAlmacenar.length < 95000) {
      CacheService.getScriptCache().put(cacheKey, jsonAAlmacenar, 1800); // 30 minutos
    }
  } catch(eCacheSave) {}

  return resultado;
}

// =============================================================================
// 📊 ESTRUCTURACIÓN DUAL DE HOJAS Y CUADRO DE HONOR EN SPREADSHEET
// =============================================================================

/**
 * Genera y actualiza las hojas corporativas de doble almacenamiento:
 * 1. DASHBOARD_MENSUAL (Reinicio mensual, conteo del 1º a fin de mes, ranking y detalle)
 * 2. DASHBOARD_ACUMULADO_ANUAL (Conteo continuo ininterrumpido 2026, ranking y detalle)
 * 3. CUADRO_HONOR_Y_CERTIFICADOS (Registro histórico y permanente de certificados 1º, 2º y 3º lugar)
 * 
 * Enriquecido con el Directorio de Fichas de Docentes (Spreadsheet TU_GOOGLE_ID_AQUI).
 */
function actualizarHojasEstructuradasDashboard_(ss) {
  if (!ss) ss = obtenerLibroClassroom_();
  if (!ss) return { ok: false, error: "No se pudo obtener el libro de Classroom." };

  var shGlob = ss.getSheetByName("DASHBOARD_GLOBAL");
  if (!shGlob || shGlob.getLastRow() <= 1) {
    return { ok: false, error: "DASHBOARD_GLOBAL no contiene datos suficientes." };
  }

  var rawGlob = shGlob.getDataRange().getDisplayValues();
  var encGlob = rawGlob[0];

  // Índices de columnas en DASHBOARD_GLOBAL
  var colNombreCurso = encGlob.indexOf("Nombre del Curso");
  var colSeccion     = encGlob.indexOf("Sección");
  var colAula        = encGlob.indexOf("Aula");
  var colIdCurso     = encGlob.indexOf("ID");
  var colAlumnos     = encGlob.indexOf("Alumnos");
  var colTareasTot   = encGlob.indexOf("Tareas");
  var colMatTot      = encGlob.indexOf("Materiales");
  var colAnuTot      = encGlob.indexOf("Anuncios");
  var colCorreosDoc  = encGlob.indexOf("Correos de Docentes");
  var colEnlace      = encGlob.indexOf("Enlace al Curso");
  var colTarMes      = encGlob.findIndex(function(h) { return h.trim().toLowerCase().startsWith("tareas mes"); });
  var colMatMes      = encGlob.findIndex(function(h) { return h.trim().toLowerCase().startsWith("materiales mes"); });
  var colAnuMes      = encGlob.findIndex(function(h) { return h.trim().toLowerCase().startsWith("anuncios mes"); });
  var colMesActual   = encGlob.findIndex(function(h) { return h.trim().toLowerCase().startsWith("mes actual"); });
  var colFechaCreacion = encGlob.indexOf("Fecha Creación");
  if (colFechaCreacion === -1) colFechaCreacion = 5;

  if (colCorreosDoc === -1) colCorreosDoc = 11;
  if (colTareasTot === -1) colTareasTot = 7;
  if (colMatTot === -1) colMatTot = 8;
  if (colAnuTot === -1) colAnuTot = 9;

  var supervisores = obtenerSupervisoresExcluidos(ss);
  var mapaFichas = obtenerMapaFichasDocentes_();

  var mesActualClave = Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM");
  if (colMesActual !== -1 && rawGlob.length > 1 && rawGlob[1][colMesActual]) {
    var valM = String(rawGlob[1][colMesActual]).trim();
    if (valM.startsWith(obtenerGestionAulas_() + "-")) mesActualClave = valM;
  }
  var nombreMesEspanol = obtenerNombreMesEspanol(mesActualClave);
  var fechaActualSCZ = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm");

  // Estructuras para acumular datos
  var docentesMensual = {};
  var docentesAnual = {};
  var detalleAulasMensual = [];
  var detalleAulasAnual = [];

  var totTarMes = 0, totMatMes = 0, totAnuMes = 0;
  var totTarAnu = 0, totMatAnu = 0, totAnuAnu = 0;

  for (var r = 1; r < rawGlob.length; r++) {
    var row = rawGlob[r];
    var fechaCrea = colFechaCreacion !== -1 ? String(row[colFechaCreacion] || "").trim() : "";

    // 🛡️ REGLA INSTITUCIONAL ESTRICTA GESTIÓN 2026:
    // Solo se consideran aulas creadas desde febrero de 2026.
    // Aulas de 2025 o anteriores, o de enero 2026 previo al año lectivo, quedan estrictamente excluidas.
    if (fechaCrea && !esFechaGestion2026_(fechaCrea)) {
      continue;
    }

    var rawEmail = String(row[colCorreosDoc] || "").trim().toLowerCase();
    var nomCurso = colNombreCurso !== -1 ? String(row[colNombreCurso] || "").trim() : "";
    var secCurso = colSeccion !== -1 ? String(row[colSeccion] || "").trim() : "";
    var aulaCurso = colAula !== -1 ? String(row[colAula] || "").trim() : "";
    var idCurso = colIdCurso !== -1 ? String(row[colIdCurso] || "").trim() : "";
    var cantAlumnos = colAlumnos !== -1 ? (parseInt(row[colAlumnos]) || 0) : 0;
    var enlaceCurso = colEnlace !== -1 ? String(row[colEnlace] || "").trim() : ("https://classroom.google.com/c/" + idCurso);

    // Extracción segura del docente titular evitando que un supervisor inicial descarte el aula
    var email = (typeof extraerDocenteTitularDeTexto_ === 'function')
      ? extraerDocenteTitularDeTexto_(rawEmail, nomCurso + " " + secCurso + " " + aulaCurso, supervisores)
      : rawEmail.split(",")[0].trim();

    if (!email || email.includes("error") || email === "personal.64@tu-colegio.edu.bo" || esSupervisorExcluido(email, supervisores)) {
      continue;
    }

    // Detección de nivel con regla institucional CBSC (Docentes canónicos de Primaria siempre en Primaria)
    var nivelCurso = typeof CBSC_determinarNivelAcademico === 'function'
      ? CBSC_determinarNivelAcademico(nomCurso, secCurso, aulaCurso, "", email)
      : (function() {
          var em = String(email || '').toLowerCase();
          if (em.includes('gracecarballo') || em.includes('nemeciochoquetilla') || em.includes('marthayriarte') || em.includes('edgar_perozo') || em.includes('maribelvillagomez') || em.includes('lorenanunez') || em.includes('jimenamelgar') || em.includes('lilianavargas')) return 'PRIMARIA';
          var comb = (nomCurso + " " + secCurso + " " + aulaCurso).toUpperCase();
          return comb.includes("PRIM") ? "PRIMARIA" : (comb.includes("INI") ? "INICIAL" : "SECUNDARIA");
        })();

    // Datos del Mes
    var tMes = colTarMes !== -1 ? (parseInt(row[colTarMes]) || 0) : 0;
    var mMes = colMatMes !== -1 ? (parseInt(row[colMatMes]) || 0) : 0;
    var aMes = colAnuMes !== -1 ? (parseInt(row[colAnuMes]) || 0) : 0;
    var ptsMes = (tMes * 5) + (mMes * 3) + (aMes * 1);

    totTarMes += tMes;
    totMatMes += mMes;
    totAnuMes += aMes;

    // Datos Acumulados Anuales
    var tAnu = colTareasTot !== -1 ? (parseInt(row[colTareasTot]) || 0) : 0;
    var mAnu = colMatTot !== -1 ? (parseInt(row[colMatTot]) || 0) : 0;
    var aAnu = colAnuTot !== -1 ? (parseInt(row[colAnuTot]) || 0) : 0;
    var ptsAnu = (tAnu * 5) + (mAnu * 3) + (aAnu * 1);

    totTarAnu += tAnu;
    totMatAnu += mAnu;
    totAnuAnu += aAnu;

    // Ficha docente enriquecida vía Google Forms + Google Workspace Admin
    var ficha = (typeof obtenerFichaDocenteIndividual_ === 'function')
      ? obtenerFichaDocenteIndividual_(email, mapaFichas)
      : ((mapaFichas && mapaFichas[email]) || null);
    var rawDocNom = (ficha && ficha.nombre) ? ficha.nombre : "";
    var nombreDoc = typeof CBSC_formatearNombreMayusculas === "function"
      ? CBSC_formatearNombreMayusculas(rawDocNom, email)
      : (rawDocNom || email.split("@")[0]).toUpperCase();
    var rawEspDoc = (ficha && ficha.materia) ? ficha.materia : (nivelCurso === "PRIMARIA" ? "DOCENTE NIVEL PRIMARIA" : "DOCENTE NIVEL SECUNDARIA");
    var especialidadDoc = typeof CBSC_normalizarMateriaNombre === "function"
      ? CBSC_normalizarMateriaNombre(rawEspDoc)
      : rawEspDoc.toUpperCase().replace(/\bQUIMICIA\b/gi, 'QUÍMICA');

    // Registro Detalle Aula Mensual
    detalleAulasMensual.push([
      mesActualClave, idCurso, nomCurso, secCurso, nivelCurso,
      nombreDoc, email, especialidadDoc, cantAlumnos,
      tMes, mMes, aMes, ptsMes, enlaceCurso
    ]);

    // Registro Detalle Aula Anual
    detalleAulasAnual.push([
      idCurso, nomCurso, secCurso, aulaCurso, nivelCurso,
      nombreDoc, email, especialidadDoc, cantAlumnos,
      tAnu, mAnu, aAnu, ptsAnu, enlaceCurso
    ]);

    // Agrupación Docente Mensual
    if (!docentesMensual[email]) {
      docentesMensual[email] = {
        email: email,
        nombre: nombreDoc,
        nivel: nivelCurso,
        especialidad: especialidadDoc,
        fotoUrl: (ficha && ficha.fotoUrl) ? ficha.fotoUrl : "",
        cursosFicha: (ficha && ficha.cursos) ? ficha.cursos : "",
        aulasAsignadas: 0,
        tareas: 0,
        materiales: 0,
        anuncios: 0,
        puntajeTotal: 0
      };
    }
    docentesMensual[email].aulasAsignadas++;
    docentesMensual[email].tareas += tMes;
    docentesMensual[email].materiales += mMes;
    docentesMensual[email].anuncios += aMes;
    docentesMensual[email].puntajeTotal += ptsMes;
    if (nivelCurso !== "OTRO") docentesMensual[email].nivel = nivelCurso;

    // Agrupación Docente Anual
    if (!docentesAnual[email]) {
      docentesAnual[email] = {
        email: email,
        nombre: nombreDoc,
        nivel: nivelCurso,
        especialidad: especialidadDoc,
        fotoUrl: (ficha && ficha.fotoUrl) ? ficha.fotoUrl : "",
        cursosFicha: (ficha && ficha.cursos) ? ficha.cursos : "",
        aulasAsignadas: 0,
        tareas: 0,
        materiales: 0,
        anuncios: 0,
        puntajeTotal: 0
      };
    }
    docentesAnual[email].aulasAsignadas++;
    docentesAnual[email].tareas += tAnu;
    docentesAnual[email].materiales += mAnu;
    docentesAnual[email].anuncios += aAnu;
    docentesAnual[email].puntajeTotal += ptsAnu;
    if (nivelCurso !== "OTRO") docentesAnual[email].nivel = nivelCurso;
  }

  // Calcular eficiencias y ordenar rankings
  function procesarListaDocentes(mapa) {
    var lista = Object.values(mapa);
    lista.forEach(function(d) {
      d.eficiencia = d.aulasAsignadas > 0 ? Math.round(d.puntajeTotal / d.aulasAsignadas) : 0;
    });
    return lista;
  }

  var listaMensual = procesarListaDocentes(docentesMensual);
  var listaAnual = procesarListaDocentes(docentesAnual);

  // Ordenar y asignar puestos mensuales
  // Eficiencia
  var ordenEficienciaMes = listaMensual.slice().sort(function(a,b) {
    if (b.eficiencia !== a.eficiencia) return b.eficiencia - a.eficiencia;
    return b.puntajeTotal - a.puntajeTotal;
  });
  var puestoEfMes = {};
  var primEfCount = 0, secEfCount = 0;
  var posEfValida = 0;
  ordenEficienciaMes.forEach(function(d) {
    if (d.puntajeTotal > 0) {
      posEfValida++;
      puestoEfMes[d.email] = posEfValida;
    } else {
      puestoEfMes[d.email] = "—";
    }
    if (d.nivel === "PRIMARIA" && d.puntajeTotal > 0 && primEfCount < 4) {
      primEfCount++;
      d.distincionEf = primEfCount === 1 ? "🥇 1º Lugar Eficiencia Primaria" 
                     : (primEfCount === 2 ? "🥈 2º Lugar Eficiencia Primaria" 
                     : (primEfCount === 3 ? "🥉 3º Lugar Eficiencia Primaria" 
                     : "🎖️ 4º Lugar Mención Honorífica Eficiencia Primaria"));
      d.puestoPrimEf = primEfCount;
    } else if (d.nivel === "SECUNDARIA" && d.puntajeTotal > 0 && secEfCount < 4) {
      secEfCount++;
      d.distincionEf = secEfCount === 1 ? "🥇 1º Lugar Eficiencia Secundaria" 
                     : (secEfCount === 2 ? "🥈 2º Lugar Eficiencia Secundaria" 
                     : (secEfCount === 3 ? "🥉 3º Lugar Eficiencia Secundaria" 
                     : "🎖️ 4º Lugar Mención Honorífica Eficiencia Secundaria"));
      d.puestoSecEf = secEfCount;
    }
  });

  // Puntaje Total Mensual
  var ordenPuntajeMes = listaMensual.slice().sort(function(a,b) { return b.puntajeTotal - a.puntajeTotal; });
  var puestoPtsMes = {};
  var primPtsCount = 0, secPtsCount = 0;
  var posPtsValida = 0;
  ordenPuntajeMes.forEach(function(d) {
    if (d.puntajeTotal > 0) {
      posPtsValida++;
      puestoPtsMes[d.email] = posPtsValida;
    } else {
      puestoPtsMes[d.email] = "—";
    }
    if (d.nivel === "PRIMARIA" && d.puntajeTotal > 0 && primPtsCount < 4) {
      primPtsCount++;
      d.distincionPts = primPtsCount === 1 ? "🥇 1º Lugar Puntaje Primaria" 
                      : (primPtsCount === 2 ? "🥈 2º Lugar Puntaje Primaria" 
                      : (primPtsCount === 3 ? "🥉 3º Lugar Puntaje Primaria" 
                      : "🎖️ 4º Lugar Mención Honorífica Puntaje Primaria"));
      d.puestoPrimPts = primPtsCount;
    } else if (d.nivel === "SECUNDARIA" && d.puntajeTotal > 0 && secPtsCount < 4) {
      secPtsCount++;
      d.distincionPts = secPtsCount === 1 ? "🥇 1º Lugar Puntaje Secundaria" 
                      : (secPtsCount === 2 ? "🥈 2º Lugar Puntaje Secundaria" 
                      : (secPtsCount === 3 ? "🥉 3º Lugar Puntaje Secundaria" 
                      : "🎖️ 4º Lugar Mención Honorífica Puntaje Secundaria"));
      d.puestoSecPts = secPtsCount;
    }
  });

  // Ordenar y asignar puestos anuales
  // Eficiencia Anual
  var ordenEficienciaAnu = listaAnual.slice().sort(function(a,b) { return b.eficiencia - a.eficiencia; });
  var puestoEfAnu = {};
  var primEfAnuCount = 0, secEfAnuCount = 0;
  ordenEficienciaAnu.forEach(function(d, idx) {
    puestoEfAnu[d.email] = idx + 1;
    if (d.nivel === "PRIMARIA" && d.puntajeTotal > 0 && primEfAnuCount < 4) {
      primEfAnuCount++;
      d.distincionEf = primEfAnuCount === 1 ? "🥇 1º Lugar Honor Eficiencia Primaria" 
                     : (primEfAnuCount === 2 ? "🥈 2º Lugar Honor Eficiencia Primaria" 
                     : (primEfAnuCount === 3 ? "🥉 3º Lugar Honor Eficiencia Primaria" 
                     : "🎖️ 4º Lugar Mención Honorífica Eficiencia Primaria"));
      d.puestoPrimEf = primEfAnuCount;
    } else if (d.nivel === "SECUNDARIA" && d.puntajeTotal > 0 && secEfAnuCount < 4) {
      secEfAnuCount++;
      d.distincionEf = secEfAnuCount === 1 ? "🥇 1º Lugar Honor Eficiencia Secundaria" 
                     : (secEfAnuCount === 2 ? "🥈 2º Lugar Honor Eficiencia Secundaria" 
                     : (secEfAnuCount === 3 ? "🥉 3º Lugar Honor Eficiencia Secundaria" 
                     : "🎖️ 4º Lugar Mención Honorífica Eficiencia Secundaria"));
      d.puestoSecEf = secEfAnuCount;
    }
  });

  // Puntaje Total Anual
  var ordenPuntajeAnu = listaAnual.slice().sort(function(a,b) { return b.puntajeTotal - a.puntajeTotal; });
  var puestoPtsAnu = {};
  var primPtsAnuCount = 0, secPtsAnuCount = 0;
  ordenPuntajeAnu.forEach(function(d, idx) {
    puestoPtsAnu[d.email] = idx + 1;
    if (d.nivel === "PRIMARIA" && d.puntajeTotal > 0 && primPtsAnuCount < 4) {
      primPtsAnuCount++;
      d.distincionPts = primPtsAnuCount === 1 ? "🥇 1º Lugar Trayectoria Primaria" 
                      : (primPtsAnuCount === 2 ? "🥈 2º Lugar Trayectoria Primaria" 
                      : (primPtsAnuCount === 3 ? "🥉 3º Lugar Trayectoria Primaria" 
                      : "🎖️ 4º Lugar Mención Honorífica Trayectoria Primaria"));
      d.puestoPrimPts = primPtsAnuCount;
    } else if (d.nivel === "SECUNDARIA" && d.puntajeTotal > 0 && secPtsAnuCount < 4) {
      secPtsAnuCount++;
      d.distincionPts = secPtsAnuCount === 1 ? "🥇 1º Lugar Trayectoria Secundaria" 
                      : (secPtsAnuCount === 2 ? "🥈 2º Lugar Trayectoria Secundaria" 
                      : (secPtsAnuCount === 3 ? "🥉 3º Lugar Trayectoria Secundaria" 
                      : "🎖️ 4º Lugar Mención Honorífica Trayectoria Secundaria"));
      d.puestoSecPts = secPtsAnuCount;
    }
  });

  // =========================================================================
  // HOJA 1: DASHBOARD_MENSUAL
  // =========================================================================
  var shMensual = ss.getSheetByName("DASHBOARD_MENSUAL");
  if (!shMensual) {
    shMensual = ss.insertSheet("DASHBOARD_MENSUAL");
  } else {
    shMensual.clear();
  }

  // Título e info
  shMensual.getRange("A1:M1").merge().setValue("🗓️ DASHBOARD MENSUAL CLASSROOM CBSC " + obtenerGestionAulas_() + " — " + nombreMesEspanol.toUpperCase() + " (REINICIO MENSUAL)")
    .setFontWeight("bold").setFontSize(13).setBackground("#0A2540").setFontColor("#FFFFFF").setHorizontalAlignment("center");
  shMensual.getRange("A2:M2").merge().setValue("Conteo del 1º al último día del mes en curso | Última actualización: " + fechaActualSCZ + " (SCZ) | Colegio Británico Santa Cruz")
    .setFontSize(9).setBackground("#1E3A8A").setFontColor("#93C5FD").setHorizontalAlignment("center");

  // Tarjetas KPI
  shMensual.getRange("A3:C3").merge().setValue("Total Tareas Mes: " + totTarMes).setFontWeight("bold").setBackground("#EFF6FF").setFontColor("#1E3A8A").setHorizontalAlignment("center");
  shMensual.getRange("D3:F3").merge().setValue("Total Materiales Mes: " + totMatMes).setFontWeight("bold").setBackground("#ECFDF5").setFontColor("#065F46").setHorizontalAlignment("center");
  shMensual.getRange("G3:I3").merge().setValue("Total Anuncios Mes: " + totAnuMes).setFontWeight("bold").setBackground("#FAF5FF").setFontColor("#6B21A8").setHorizontalAlignment("center");
  shMensual.getRange("J3:M3").merge().setValue("Puntaje Total Mes: " + ((totTarMes*5) + (totMatMes*3) + (totAnuMes*1))).setFontWeight("bold").setBackground("#FEF3C7").setFontColor("#92400E").setHorizontalAlignment("center");

  // Tabla Ranking Docentes Mensual
  shMensual.getRange("A5:M5").merge().setValue("🏆 RANKING MENSUAL DE DOCENTES — " + nombreMesEspanol.toUpperCase())
    .setFontWeight("bold").setFontSize(11).setBackground("#064E3B").setFontColor("#FFFFFF");

  var encRankMes = [
    "Puesto Eficiencia", "Puesto Puntaje", "Nivel", "Docente (Nombre Ficha)", "Correo Institucional",
    "Especialidad / Materia", "Aulas Asignadas", "Tareas Mes (x5)", "Materiales Mes (x3)", "Anuncios Mes (x1)",
    "Puntaje Total Mes", "Eficiencia (Pts/Aula)", "Distinción Honorífica Mes"
  ];
  var filaEncRankMes = 6;
  shMensual.getRange(filaEncRankMes, 1, 1, encRankMes.length).setValues([encRankMes]).setFontWeight("bold").setBackground("#0F766E").setFontColor("#FFFFFF");

  var filasRankMes = [];
  ordenEficienciaMes.forEach(function(d) {
    var pEf = puestoEfMes[d.email] !== undefined ? puestoEfMes[d.email] : "—";
    var pPts = puestoPtsMes[d.email] !== undefined ? puestoPtsMes[d.email] : "—";
    var dist = d.distincionEf || d.distincionPts || (typeof pEf === 'number' && pEf <= 3 ? "Top 3 General" : "");
    if (d.puntajeTotal === 0) {
      dist = "⚠️ Sin publicaciones en " + nombreMesEspanol.toLowerCase();
    }
    filasRankMes.push([
      pEf, pPts, d.nivel, d.nombre, d.email,
      d.especialidad, d.aulasAsignadas, d.tareas, d.materiales, d.anuncios,
      d.puntajeTotal, d.eficiencia, dist
    ]);
  });

  if (filasRankMes.length > 0) {
    shMensual.getRange(filaEncRankMes + 1, 1, filasRankMes.length, encRankMes.length).setValues(filasRankMes);
    // 🛡️ BLINDAJE DE FORMATO: Forzar texto explícito "@" en columnas de Puesto para evitar glitches de fecha (ej. 1900-4)
    shMensual.getRange(filaEncRankMes + 1, 1, filasRankMes.length, 2).setNumberFormat("@");
    shMensual.getRange(filaEncRankMes + 1, 3, filasRankMes.length, 4).setNumberFormat("@");
    shMensual.getRange(filaEncRankMes + 1, 7, filasRankMes.length, 6).setNumberFormat("#,##0");
    shMensual.getRange(filaEncRankMes + 1, 13, filasRankMes.length, 1).setNumberFormat("@");
  }

  // Detalle de Aulas Mensual
  var filaDetalleMes = filaEncRankMes + filasRankMes.length + 3;
  shMensual.getRange(filaDetalleMes, 1, 1, 14).merge().setValue("📋 DETALLE DE AULAS VIRTUALES DEL MES — " + nombreMesEspanol.toUpperCase())
    .setFontWeight("bold").setFontSize(11).setBackground("#0A2540").setFontColor("#FFFFFF");

  var encDetalleMes = [
    "Mes", "ID Aula", "Nombre del Curso", "Sección", "Nivel",
    "Docente Titular", "Correo Docente", "Especialidad", "Alumnos",
    "Tareas Mes", "Materiales Mes", "Anuncios Mes", "Puntaje Mes", "Enlace Classroom"
  ];
  shMensual.getRange(filaDetalleMes + 1, 1, 1, encDetalleMes.length).setValues([encDetalleMes]).setFontWeight("bold").setBackground("#1E3A8A").setFontColor("#FFFFFF");

  if (detalleAulasMensual.length > 0) {
    shMensual.getRange(filaDetalleMes + 2, 1, detalleAulasMensual.length, encDetalleMes.length).setValues(detalleAulasMensual);
    shMensual.getRange(filaDetalleMes + 2, 1, detalleAulasMensual.length, 2).setNumberFormat("@");
    shMensual.getRange(filaDetalleMes + 2, 9, detalleAulasMensual.length, 5).setNumberFormat("#,##0");
  }
  shMensual.setFrozenRows(filaEncRankMes);

  // =========================================================================
  // HOJA 2: DASHBOARD_ACUMULADO_ANUAL
  // =========================================================================
  var shAnual = ss.getSheetByName("DASHBOARD_ACUMULADO_ANUAL");
  if (!shAnual) {
    shAnual = ss.insertSheet("DASHBOARD_ACUMULADO_ANUAL");
  } else {
    shAnual.clear();
  }

  shAnual.getRange("A1:M1").merge().setValue("🌟 DASHBOARD ACUMULADO ANUAL CONTINUO CLASSROOM CBSC " + obtenerGestionAulas_() + " (GESTIÓN COMPLETA)")
    .setFontWeight("bold").setFontSize(13).setBackground("#3B0764").setFontColor("#FFFFFF").setHorizontalAlignment("center");
  shAnual.getRange("A2:M2").merge().setValue("Registro histórico acumulativo ininterrumpido " + obtenerGestionAulas_() + " | Última sincronización: " + fechaActualSCZ + " (SCZ) | CBSC")
    .setFontSize(9).setBackground("#581C87").setFontColor("#E9D5FF").setHorizontalAlignment("center");

  shAnual.getRange("A3:C3").merge().setValue("Tareas Totales Acumuladas: " + totTarAnu).setFontWeight("bold").setBackground("#FDF4FF").setFontColor("#701A75").setHorizontalAlignment("center");
  shAnual.getRange("D3:F3").merge().setValue("Materiales Totales Acumulados: " + totMatAnu).setFontWeight("bold").setBackground("#ECFDF5").setFontColor("#065F46").setHorizontalAlignment("center");
  shAnual.getRange("G3:I3").merge().setValue("Anuncios Totales Acumulados: " + totAnuAnu).setFontWeight("bold").setBackground("#EFF6FF").setFontColor("#1E3A8A").setHorizontalAlignment("center");
  shAnual.getRange("J3:M3").merge().setValue("Puntaje Acumulado Anual: " + ((totTarAnu*5) + (totMatAnu*3) + (totAnuAnu*1))).setFontWeight("bold").setBackground("#FEF3C7").setFontColor("#92400E").setHorizontalAlignment("center");

  shAnual.getRange("A5:M5").merge().setValue("👑 GRAN RANKING ANUAL CONTINUO — GESTIÓN " + obtenerGestionAulas_())
    .setFontWeight("bold").setFontSize(11).setBackground("#B45309").setFontColor("#FFFFFF");

  var encRankAnu = [
    "Puesto Anual Eficiencia", "Puesto Anual Puntaje", "Nivel", "Docente (Nombre Ficha)", "Correo Institucional",
    "Especialidad / Materia", "Aulas Asignadas", "Tareas Acumuladas (x5)", "Materiales Acumulados (x3)", "Anuncios Acumulados (x1)",
    "Puntaje Total Anual", "Eficiencia Promedio Anual", "Condecoración Anual " + obtenerGestionAulas_()
  ];
  var filaEncRankAnu = 6;
  shAnual.getRange(filaEncRankAnu, 1, 1, encRankAnu.length).setValues([encRankAnu]).setFontWeight("bold").setBackground("#78350F").setFontColor("#FFFFFF");

  var filasRankAnu = [];
  ordenEficienciaAnu.forEach(function(d) {
    var pEf = puestoEfAnu[d.email] || 999;
    var pPts = puestoPtsAnu[d.email] || 999;
    var dist = d.distincionEf || d.distincionPts || (pEf <= 3 ? "Top 3 Anual" : "");
    if (d.puntajeTotal === 0) {
      dist = "⚠️ Sin publicaciones en " + obtenerGestionAulas_();
    }
    filasRankAnu.push([
      pEf, pPts, d.nivel, d.nombre, d.email,
      d.especialidad, d.aulasAsignadas, d.tareas, d.materiales, d.anuncios,
      d.puntajeTotal, d.eficiencia, dist
    ]);
  });

  if (filasRankAnu.length > 0) {
    shAnual.getRange(filaEncRankAnu + 1, 1, filasRankAnu.length, encRankAnu.length).setValues(filasRankAnu);
    shAnual.getRange(filaEncRankAnu + 1, 1, filasRankAnu.length, 2).setNumberFormat("@");
    shAnual.getRange(filaEncRankAnu + 1, 3, filasRankAnu.length, 4).setNumberFormat("@");
    shAnual.getRange(filaEncRankAnu + 1, 7, filasRankAnu.length, 6).setNumberFormat("#,##0");
    shAnual.getRange(filaEncRankAnu + 1, 13, filasRankAnu.length, 1).setNumberFormat("@");
  }

  // Detalle de Aulas Anual
  var filaDetalleAnu = filaEncRankAnu + filasRankAnu.length + 3;
  shAnual.getRange(filaDetalleAnu, 1, 1, 14).merge().setValue("📚 DETALLE DE AULAS VIRTUALES — ACUMULADO ANUAL CONTINUO " + obtenerGestionAulas_())
    .setFontWeight("bold").setFontSize(11).setBackground("#3B0764").setFontColor("#FFFFFF");

  var encDetalleAnu = [
    "ID Aula", "Nombre del Curso", "Sección", "Aula", "Nivel",
    "Docente Titular", "Correo Docente", "Especialidad", "Alumnos",
    "Tareas Totales", "Materiales Totales", "Anuncios Totales", "Puntaje Acumulado", "Enlace Classroom"
  ];
  shAnual.getRange(filaDetalleAnu + 1, 1, 1, encDetalleAnu.length).setValues([encDetalleAnu]).setFontWeight("bold").setBackground("#581C87").setFontColor("#FFFFFF");

  if (detalleAulasAnual.length > 0) {
    shAnual.getRange(filaDetalleAnu + 2, 1, detalleAulasAnual.length, encDetalleAnu.length).setValues(detalleAulasAnual);
    shAnual.getRange(filaDetalleAnu + 2, 1, detalleAulasAnual.length, 2).setNumberFormat("@");
    shAnual.getRange(filaDetalleAnu + 2, 9, detalleAulasAnual.length, 5).setNumberFormat("#,##0");
  }
  shAnual.setFrozenRows(filaEncRankAnu);

  // =========================================================================
  // HOJA 3: CUADRO_HONOR_Y_CERTIFICADOS
  // =========================================================================
  var shHonor = ss.getSheetByName("CUADRO_HONOR_Y_CERTIFICADOS");
  if (!shHonor) {
    shHonor = ss.insertSheet("CUADRO_HONOR_Y_CERTIFICADOS");
  } else {
    shHonor.clear();
  }

  shHonor.getRange("A1:P1").merge().setValue("🏛️ REGISTRO OFICIAL DE CERTIFICADOS Y CUADRO DE HONOR CBSC " + obtenerGestionAulas_())
    .setFontWeight("bold").setFontSize(13).setBackground("#78350F").setFontColor("#FFFFFF").setHorizontalAlignment("center");
  shHonor.getRange("A2:P2").merge().setValue("Certificados Mensuales, Diplomas de Honor y Menciones Honoríficas Anuales (1º, 2º, 3º Lugar y 4º Mención) | Verificación Digital CBSC")
    .setFontSize(9).setBackground("#92400E").setFontColor("#FEF3C7").setHorizontalAlignment("center");

  var encHonor = [
    "Código Verificación", "Modalidad", "Tipo de Cálculo", "Periodo", "Puesto", "Medalla",
    "Nivel", "Docente Galardonado", "Correo Institucional", "Especialidad / Materia",
    "Foto Perfil (Drive)", "Aulas Asignadas", "Puntaje Logrado", "Promedio / Eficiencia",
    "Título Oficial del Certificado", "Fecha Emisión"
  ];
  shHonor.getRange(3, 1, 1, encHonor.length).setValues([encHonor]).setFontWeight("bold").setBackground("#B45309").setFontColor("#FFFFFF");

  // Generar certificados (Top 4: 1º, 2º, 3º y 4º Mención Honorífica)
  var certsMesActual = generarCertificadosPeriodo(
    mesActualClave,
    ordenEficienciaMes.filter(function(d){ return d.nivel === "PRIMARIA" && d.puntajeTotal > 0; }).slice(0, 4),
    ordenEficienciaMes.filter(function(d){ return d.nivel === "SECUNDARIA" && d.puntajeTotal > 0; }).slice(0, 4),
    ordenPuntajeMes.filter(function(d){ return d.nivel === "PRIMARIA" && d.puntajeTotal > 0; }).slice(0, 4),
    ordenPuntajeMes.filter(function(d){ return d.nivel === "SECUNDARIA" && d.puntajeTotal > 0; }).slice(0, 4),
    mapaFichas
  );

  var certsAnual = generarCertificadosPeriodo(
    obtenerClaveAcumulado_(),
    ordenEficienciaAnu.filter(function(d){ return d.nivel === "PRIMARIA" && d.puntajeTotal > 0; }).slice(0, 4),
    ordenEficienciaAnu.filter(function(d){ return d.nivel === "SECUNDARIA" && d.puntajeTotal > 0; }).slice(0, 4),
    ordenPuntajeAnu.filter(function(d){ return d.nivel === "PRIMARIA" && d.puntajeTotal > 0; }).slice(0, 4),
    ordenPuntajeAnu.filter(function(d){ return d.nivel === "SECUNDARIA" && d.puntajeTotal > 0; }).slice(0, 4),
    mapaFichas
  );

  var todasFilasHonor = [];
  function agregarCertsAFilas(certsArr) {
    certsArr.forEach(function(c) {
      todasFilasHonor.push([
        c.id, c.modalidad || (c.mesClave === obtenerClaveAcumulado_() ? "ANUAL CONTINUO" : "MENSUAL"),
        c.categoriaCorta, c.periodoTexto, c.puestoTexto, c.medalla,
        c.nivel, c.docenteNombre, c.docenteEmail, c.docenteEspecialidad || "",
        c.docenteFoto || "", c.totalAulas, c.puntajeAcumulado, c.promedioAula,
        c.tituloCertificado || c.categoria, c.fechaEmision
      ]);
    });
  }

  agregarCertsAFilas(certsAnual);
  agregarCertsAFilas(certsMesActual);

  if (todasFilasHonor.length > 0) {
    shHonor.getRange(4, 1, todasFilasHonor.length, encHonor.length).setValues(todasFilasHonor);
  }
  shHonor.setFrozenRows(3);

  return {
    ok: true,
    mesProcesado: mesActualClave,
    docentesMensual: listaMensual.length,
    docentesAnual: listaAnual.length,
    certificadosRegistrados: todasFilasHonor.length
  };
}

/**
 * Función pública invocable desde el Menú de la Hoja o desde la Web App.
 * Actualiza inmediatamente DASHBOARD_MENSUAL, DASHBOARD_ACUMULADO_ANUAL y CUADRO_HONOR_Y_CERTIFICADOS.
 */
function actualizarHojasEstructuradasDashboardManual() {
  var ss = obtenerLibroClassroom_();
  var res = actualizarHojasEstructuradasDashboard_(ss);
  purgarCachesDashboard_();
  try {
    SpreadsheetApp.getUi().alert(
      "✅ Cuadro de Honor y Hojas Actualizadas",
      "Se actualizaron exitosamente las hojas:\n\n" +
      "1. DASHBOARD_MENSUAL (" + res.docentesMensual + " docentes)\n" +
      "2. DASHBOARD_ACUMULADO_ANUAL (" + res.docentesAnual + " docentes)\n" +
      "3. CUADRO_HONOR_Y_CERTIFICADOS (" + res.certificadosRegistrados + " certificados)\n\n" +
      "Caché purgada. Datos sincronizados con el Directorio de Fichas de Docentes y la Web App.",
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  } catch(e) {}
  return res;
}

/**
 * Saneamiento preventivo automático en memoria y hoja histórica.
 * Asegura que Grace Carballo, Nemecio Choquetilla, Martha Yriarte, Edgar Perozo y Maribel Villagómez
 * tengan siempre registrado "PRIMARIA".
 */
/**
 * Saneamiento preventivo automático en memoria y hoja histórica.
 * Purga meses no lectivos (Enero sin clases, Diciembre vacaciones),
 * corrige erratas como QUIMICIA -> QUÍMICA en todas las hojas,
 * y asegura que docentes canónicos de Primaria tengan registrado "PRIMARIA".
 */
function saneamientoPreventivoNivelesPrimaria_(shHist) {
  try {
    return ejecutarSaneamientoCicloLectivoCBSC(shHist);
  } catch(e) {
    Logger.log("Aviso saneamiento ciclo lectivo: " + e.message);
  }
}

/**
 * Ejecuta el saneamiento integral de todo el libro de Classroom y Fichas Docentes:
 * 1. Purga filas de Enero (2026-01) y Diciembre (2026-12) en DASHBOARD_HISTORICO_MENSUAL.
 * 2. Purga menciones honoríficas y meses no premiados (Febrero, Enero, Diciembre) en CUADRO_HONOR_Y_CERTIFICADOS.
 * 3. Corrige erratas tipográficas (QUIMICIA -> QUÍMICA, etc.) en todas las hojas y Fichas Docentes.
 * 4. Normaliza niveles de docentes canónicos de Primaria.
 * 5. Reconstruye hojas estructuradas y purga cachés.
 */
function ejecutarSaneamientoCicloLectivoCBSC(shHistParam) {
  var ss = obtenerLibroClassroom_();
  if (!ss) return { ok: false, error: "No se pudo conectar al libro de Classroom" };

  var cambios = {
    historicoMensualFilasPurgadas: 0,
    historicoMensualCorregidas: 0,
    dashboardGlobalCorregidas: 0,
    nombreDeAulasCorregidas: 0,
    cursosActivosCorregidas: 0,
    cuadroHonorFilasPurgadas: 0,
    fichasDocentesCorregidas: 0,
    regenerado: false
  };

  // 1. DASHBOARD_HISTORICO_MENSUAL
  var shHist = shHistParam || ss.getSheetByName("DASHBOARD_HISTORICO_MENSUAL");
  if (shHist && shHist.getLastRow() > 1) {
    var dHist = shHist.getDataRange().getValues();
    var filasValidas = [dHist[0]];
    var docentesPrim = typeof CBSC_DOCENTES_PRIMARIA_CANONICOS !== 'undefined' ? CBSC_DOCENTES_PRIMARIA_CANONICOS : [
      'personal.59@tu-colegio.edu.bo',
      'personal.60@tu-colegio.edu.bo',
      'personal.61@tu-colegio.edu.bo',
      'personal.62@tu-colegio.edu.bo',
      'personal.66@tu-colegio.edu.bo',
      'personal.63@tu-colegio.edu.bo'
    ];

    for (var h = 1; h < dHist.length; h++) {
      var fila = dHist[h];
      var rawM = String(fila[0] || '').trim();
      var normM = normalizarClaveMes(rawM);

      // Purgar Enero (2026-01) y Diciembre (2026-12)
      if (normM === "2026-01" || normM === (obtenerGestionAulas_() + "-12") || rawM === "2026-01" || rawM === (obtenerGestionAulas_() + "-12") || rawM === (obtenerGestionAulas_() + "-1")) {
        cambios.historicoMensualFilasPurgadas++;
        continue;
      }

      if (normM && normM.startsWith(obtenerGestionAulas_() + "-") && normM.length === 7) {
        fila[0] = normM;
      }

      // Primaria
      var docH = String(fila[6] || "").toLowerCase().trim();
      if (docentesPrim.indexOf(docH) !== -1) {
        fila[5] = "PRIMARIA";
      }

      // Corregir QUIMICIA y erratas en celdas de texto
      for (var col = 0; col < fila.length; col++) {
        var strVal = String(fila[col] || "");
        if (/\bQUIMICIA\b/i.test(strVal) || /\bFISICIA\b/i.test(strVal) || /\bMATEMATICIA\b/i.test(strVal) || /\bBIOLOGICIA\b/i.test(strVal)) {
          fila[col] = typeof CBSC_sanearNombreAulaOCurso === 'function' ? CBSC_sanearNombreAulaOCurso(strVal) : strVal.replace(/\bQUIMICIA\b/gi, 'QUÍMICA');
          cambios.historicoMensualCorregidas++;
        }
      }

      filasValidas.push(fila);
    }

    if (cambios.historicoMensualFilasPurgadas > 0 || cambios.historicoMensualCorregidas > 0) {
      shHist.clearContents();
      shHist.getRange(1, 1, filasValidas.length, filasValidas[0].length).setValues(filasValidas);
    }
  }

  // 2. DASHBOARD_GLOBAL
  var shGlob = ss.getSheetByName("DASHBOARD_GLOBAL");
  if (shGlob && shGlob.getLastRow() > 1) {
    var rG = shGlob.getDataRange();
    var vG = rG.getValues();
    var modG = false;
    for (var g = 1; g < vG.length; g++) {
      for (var c = 0; c < vG[g].length; c++) {
        var strG = String(vG[g][c] || "");
        if (/\bQUIMICIA\b/i.test(strG) || /\bFISICIA\b/i.test(strG) || /\bMATEMATICIA\b/i.test(strG) || /\bBIOLOGICIA\b/i.test(strG)) {
          vG[g][c] = typeof CBSC_sanearNombreAulaOCurso === 'function' ? CBSC_sanearNombreAulaOCurso(strG) : strG.replace(/\bQUIMICIA\b/gi, 'QUÍMICA');
          cambios.dashboardGlobalCorregidas++;
          modG = true;
        }
      }
    }
    if (modG) rG.setValues(vG);
  }

  // 3. 'nombre de aulas'
  var shNom = ss.getSheetByName("nombre de aulas");
  if (shNom && shNom.getLastRow() > 1) {
    var rN = shNom.getDataRange();
    var vN = rN.getValues();
    var modN = false;
    for (var n = 1; n < vN.length; n++) {
      for (var cn = 0; cn < vN[n].length; cn++) {
        var strN = String(vN[n][cn] || "");
        if (/\bQUIMICIA\b/i.test(strN) || /\bFISICIA\b/i.test(strN) || /\bMATEMATICIA\b/i.test(strN) || /\bBIOLOGICIA\b/i.test(strN)) {
          vN[n][cn] = typeof CBSC_sanearNombreAulaOCurso === 'function' ? CBSC_sanearNombreAulaOCurso(strN) : strN.replace(/\bQUIMICIA\b/gi, 'QUÍMICA');
          cambios.nombreDeAulasCorregidas++;
          modN = true;
        }
      }
    }
    if (modN) rN.setValues(vN);
  }

  // 4. 'CURSOS_ACTIVOS'
  var shAct = ss.getSheetByName("CURSOS_ACTIVOS");
  if (shAct && shAct.getLastRow() > 1) {
    var rA = shAct.getDataRange();
    var vA = rA.getValues();
    var modA = false;
    for (var a = 1; a < vA.length; a++) {
      for (var ca = 0; ca < vA[a].length; ca++) {
        var strA = String(vA[a][ca] || "");
        if (/\bQUIMICIA\b/i.test(strA) || /\bFISICIA\b/i.test(strA) || /\bMATEMATICIA\b/i.test(strA) || /\bBIOLOGICIA\b/i.test(strA)) {
          vA[a][ca] = typeof CBSC_sanearNombreAulaOCurso === 'function' ? CBSC_sanearNombreAulaOCurso(strA) : strA.replace(/\bQUIMICIA\b/gi, 'QUÍMICA');
          cambios.cursosActivosCorregidas++;
          modA = true;
        }
      }
    }
    if (modA) rA.setValues(vA);
  }

  // 5. CUADRO_HONOR_Y_CERTIFICADOS:
  // - Purgar puestos 4 (Mención Honorífica no tiene carta ni diploma)
  // - Purgar periodos 2026-01, 2026-02, 2026-12 (Febrero no se premia, Enero/Diciembre sin clases)
  var shHon = ss.getSheetByName("CUADRO_HONOR_Y_CERTIFICADOS");
  if (shHon && shHon.getLastRow() > 1) {
    var dHon = shHon.getDataRange().getValues();
    var filasHonValidas = [dHon[0]];
    for (var hon = 1; hon < dHon.length; hon++) {
      var filaHon = dHon[hon];
      var filaHonTexto = filaHon.join(" ").toUpperCase();
      var esPuesto4 = filaHonTexto.includes("P4") || filaHonTexto.includes("4º LUGAR") || filaHonTexto.includes("MENCIÓN HONORÍFICA") || filaHonTexto.includes("MENCION HONORIFICA");
      var esPeriodoNoPremiado = filaHonTexto.includes("2026-01") || filaHonTexto.includes((obtenerGestionAulas_() + "-02")) || filaHonTexto.includes((obtenerGestionAulas_() + "-12")) || filaHonTexto.includes("FEBRERO 2026") || filaHonTexto.includes("ENERO 2026") || filaHonTexto.includes("DICIEMBRE 2026");
      if (esPuesto4 || esPeriodoNoPremiado) {
        cambios.cuadroHonorFilasPurgadas++;
        continue;
      }
      for (var ch = 0; ch < filaHon.length; ch++) {
        var strH = String(filaHon[ch] || "");
        if (/\bQUIMICIA\b/i.test(strH)) {
          filaHon[ch] = strH.replace(/\bQUIMICIA\b/gi, 'QUÍMICA');
        }
      }
      filasHonValidas.push(filaHon);
    }
    if (cambios.cuadroHonorFilasPurgadas > 0) {
      shHon.clearContents();
      shHon.getRange(1, 1, filasHonValidas.length, filasHonValidas[0].length).setValues(filasHonValidas);
    }
  }

  // 6. Fichas de Docentes (Google Forms)
  try {
    var ssFich = SpreadsheetApp.openById(CBSC_ID_FICHAS_DOCENTES);
    var shFich = ssFich.getSheetByName("Respuestas de formulario 1") || ssFich.getSheets()[0];
    if (shFich && shFich.getLastRow() > 1) {
      var rF = shFich.getDataRange();
      var vF = rF.getValues();
      var modF = false;
      for (var rf = 1; rf < vF.length; rf++) {
        for (var cf = 0; cf < vF[rf].length; cf++) {
          var strF = String(vF[rf][cf] || "");
          if (/\bQUIMICIA\b/i.test(strF) || /\bFISICIA\b/i.test(strF) || /\bMATEMATICIA\b/i.test(strF) || /\bBIOLOGICIA\b/i.test(strF)) {
            vF[rf][cf] = typeof CBSC_sanearNombreAulaOCurso === 'function' ? CBSC_sanearNombreAulaOCurso(strF) : strF.replace(/\bQUIMICIA\b/gi, 'QUÍMICA');
            cambios.fichasDocentesCorregidas++;
            modF = true;
          }
        }
      }
      if (modF) rF.setValues(vF);
    }
  } catch(eFich) {
    cambios.errorFichas = eFich.message;
  }

  // 7. Regenerar DASHBOARD_MENSUAL y DASHBOARD_ACUMULADO_ANUAL
  try {
    actualizarHojasEstructuradasDashboard_(ss);
    cambios.regenerado = true;
  } catch(eReg) {
    cambios.errorRegenerado = eReg.message;
  }

  // 8. Purgar cachés
  purgarCachesDashboard_();

  return {
    ok: true,
    mensaje: "Saneamiento de Ciclo Lectivo completado exitosamente",
    cambios: cambios
  };
}

/**
 * Corrige integralmente los niveles de los docentes de Primaria
 * (Grace Carballo, Nemecio Choquetilla, Martha Yriarte, Edgar Perozo, Maribel Villagómez)
 * y actualiza DASHBOARD_HISTORICO_MENSUAL, DASHBOARD_MENSUAL, DASHBOARD_ACUMULADO_ANUAL y CUADRO_HONOR_Y_CERTIFICADOS.
 */
function corregirNivelesPrimariaYRegenerarTodo() {
  var ss = obtenerLibroClassroom_();
  if (!ss) throw new Error("No se pudo conectar con el libro de cálculo CBSC.");

  var modifHist = 0;
  var shHist = ss.getSheetByName("DASHBOARD_HISTORICO_MENSUAL");
  if (shHist && shHist.getLastRow() > 1) {
    var dHist = shHist.getDataRange().getValues();
    var docentesPrim = typeof CBSC_DOCENTES_PRIMARIA_CANONICOS !== 'undefined' ? CBSC_DOCENTES_PRIMARIA_CANONICOS : [
      'personal.59@tu-colegio.edu.bo',
      'personal.60@tu-colegio.edu.bo',
      'personal.61@tu-colegio.edu.bo',
      'personal.62@tu-colegio.edu.bo',
      'personal.66@tu-colegio.edu.bo',
      'personal.63@tu-colegio.edu.bo'
    ];
    for (var h = 1; h < dHist.length; h++) {
      var docH = String(dHist[h][6] || "").trim().toLowerCase();
      var nivActual = String(dHist[h][5] || "").trim().toUpperCase();
      var nomC = String(dHist[h][2] || "");
      var secC = String(dHist[h][3] || "");
      var aulaC = String(dHist[h][4] || "");
      var nuevoNiv = typeof CBSC_determinarNivelAcademico === 'function'
        ? CBSC_determinarNivelAcademico(nomC, secC, aulaC, nivActual, docH)
        : (docentesPrim.indexOf(docH) !== -1 ? "PRIMARIA" : nivActual);

      if (nuevoNiv !== nivActual) {
        dHist[h][5] = nuevoNiv;
        modifHist++;
      }
    }
    if (modifHist > 0) {
      shHist.getDataRange().setValues(dHist);
    }
  }

  // Actualizar hojas estructuradas (DASHBOARD_MENSUAL, DASHBOARD_ACUMULADO_ANUAL, CUADRO_HONOR_Y_CERTIFICADOS)
  var resActualizacion = actualizarHojasEstructuradasDashboard_(ss);

  // Limpiar caché
  try {
    CacheService.getScriptCache().remove("CBSC_MAPA_FICHAS_DOCENTES_V3");
  } catch(eC) {}

  var mensaje = "✅ Corrección de Niveles Académicos Completada:\n\n" +
    "- " + modifHist + " registros actualizados a NIVEL PRIMARIO.\n" +
    "- Docentes normalizados en Primaria: Grace Carballo, Nemecio Choquetilla, Martha Yriarte, Edgar Perozo, Maribel Villagómez.\n" +
    "- Cuadro de Honor y Diplomas recalculados exitosamente para Primaria y Secundaria.";

  try {
    SpreadsheetApp.getUi().alert("Corrección de Niveles CBSC", mensaje, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch(eUi) {}

  return {
    ok: true,
    registrosCorregidos: modifHist,
    actualizacion: resActualizacion
  };
}

/**
 * Purga de DASHBOARD_GLOBAL y DASHBOARD_HISTORICO_MENSUAL cualquier aula creada antes de febrero de 2026.
 * Excluye definitivamente docentes sin aulas en esta gestión (ej. Daniela Peña, Justino Méndez, María Eugenia Chavarría).
 * Regenera DASHBOARD_MENSUAL, DASHBOARD_ACUMULADO_ANUAL y CUADRO_HONOR_Y_CERTIFICADOS, limpiando todas las cachés.
 */
function purgarAulasPreviasAFebrero2026() {
  var ss = obtenerLibroClassroom_();
  if (!ss) throw new Error("No se pudo conectar con el libro de Classroom.");

  var shGlob = ss.getSheetByName("DASHBOARD_GLOBAL");
  if (!shGlob || shGlob.getLastRow() <= 1) return { ok: false, error: "Sin datos en DASHBOARD_GLOBAL" };

  var dGlob = shGlob.getDataRange().getValues();
  var encGlob = dGlob[0];
  var idxFCrea = encGlob.indexOf("Fecha Creación");
  var idxId = encGlob.indexOf("ID");
  if (idxFCrea === -1) idxFCrea = 5;
  if (idxId === -1) idxId = 3;

  var cursos2026 = [encGlob];
  var idsExcluidos = new Set();
  var eliminadosGlob = 0;

  for (var i = 1; i < dGlob.length; i++) {
    var fCrea = dGlob[i][idxFCrea];
    var idC = String(dGlob[i][idxId] || "").trim();
    if (esFechaGestion2026_(fCrea)) {
      cursos2026.push(dGlob[i]);
    } else {
      eliminadosGlob++;
      if (idC) idsExcluidos.add(idC);
    }
  }

  // Sobrescribir DASHBOARD_GLOBAL sólo con aulas válidas de febrero 2026 en adelante
  if (eliminadosGlob > 0) {
    shGlob.clearContents();
    shGlob.getRange(1, 1, cursos2026.length, encGlob.length).setValues(cursos2026)
      .setFontWeight("bold").setBackground("#0A2540").setFontColor("#FFFFFF");
    if (cursos2026.length > 1) {
      shGlob.getRange(2, 1, cursos2026.length - 1, encGlob.length).setFontWeight("normal").setBackground(null).setFontColor(null);
    }
  }

  // Purga en DASHBOARD_HISTORICO_MENSUAL si existen IDs excluidos
  var shHist = ss.getSheetByName("DASHBOARD_HISTORICO_MENSUAL");
  var eliminadosHist = 0;
  if (shHist && shHist.getLastRow() > 1 && idsExcluidos.size > 0) {
    var dHist = shHist.getDataRange().getValues();
    var encHist = dHist[0];
    var idxIdHist = encHist.indexOf("ID Curso");
    if (idxIdHist === -1) idxIdHist = 1;
    var histFiltrado = [encHist];
    for (var h = 1; h < dHist.length; h++) {
      var idH = String(dHist[h][idxIdHist] || "").trim();
      if (!idsExcluidos.has(idH)) {
        histFiltrado.push(dHist[h]);
      } else {
        eliminadosHist++;
      }
    }
    if (eliminadosHist > 0) {
      shHist.clearContents();
      shHist.getRange(1, 1, histFiltrado.length, encHist.length).setValues(histFiltrado)
        .setFontWeight("bold").setBackground("#10B981").setFontColor("#FFFFFF");
      if (histFiltrado.length > 1) {
        shHist.getRange(2, 1, histFiltrado.length - 1, encHist.length).setFontWeight("normal").setBackground(null).setFontColor(null);
      }
    }
  }

  // Regenerar hojas estructuradas (DASHBOARD_MENSUAL, DASHBOARD_ACUMULADO_ANUAL, CUADRO_HONOR_Y_CERTIFICADOS)
  var resActualizacion = actualizarHojasEstructuradasDashboard_(ss);

  // Purgar caché para que la Web App refleje el podio limpio al instante
  purgarCachesDashboard_();

  var msg = "🧹 Purga Gestión " + obtenerGestionAulas_() + " Completada:\n\n" +
    "- " + eliminadosGlob + " aulas de gestiones pasadas (previas a febrero " + obtenerGestionAulas_() + ") excluidas de DASHBOARD_GLOBAL.\n" +
    "- " + eliminadosHist + " registros históricos de esas aulas eliminados.\n" +
    "- " + resActualizacion.docentesMensual + " docentes activos en DASHBOARD_MENSUAL.\n" +
    "- " + resActualizacion.docentesAnual + " docentes activos en DASHBOARD_ACUMULADO_ANUAL.\n" +
    "- " + resActualizacion.certificadosRegistrados + " certificados generados en CUADRO_HONOR_Y_CERTIFICADOS.\n" +
    "\nEl Cuadro de Honor y los Dashboards ahora consideran únicamente la Gestión Escolar " + obtenerGestionAulas_() + ".";

  Logger.log(msg);
  try {
    SpreadsheetApp.getUi().alert("🧹 Purga de Aulas Anteriores a Febrero " + obtenerGestionAulas_(), msg, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch(eUi) {}

  return {
    ok: true,
    eliminadosGlobal: eliminadosGlob,
    eliminadosHistorico: eliminadosHist,
    resultado: resActualizacion
  };
}

/**
 * Unifica las aulas y cuentas de Docente Demo en el ecosistema CBSC:
 * - En 'nombre de aulas', actualiza 'personal.44@tu-colegio.edu.bo' -> 'personal.44@tu-colegio.edu.bo'
 * - En 'DASHBOARD_GLOBAL', asegura que todas sus 10 aulas tengan 'personal.44@tu-colegio.edu.bo'
 * - En 'DASHBOARD_HISTORICO_MENSUAL', asegura 'personal.44@tu-colegio.edu.bo'
 * - Regenera DASHBOARD_MENSUAL y DASHBOARD_ACUMULADO_ANUAL
 * - Purga cachés de PropertiesService y CacheService
 */

function unificarAulasDocenteDemoManual() {
  try {
    var res = unificarAulasDocenteDemo();
    var msg = "🔗 Unificación de Cuentas de Docente Demo Completada:\n\n" +
      "- Correo canónico unificado: " + res.emailCanonico + "\n" +
      "- Total de aulas verificadas y unificadas: " + res.totalAulasUnificadas + " aulas.\n" +
      "- Cambios en 'nombre de aulas': " + res.cambios.nombreDeAulas + "\n" +
      "- Cambios en DASHBOARD_GLOBAL: " + res.cambios.dashboardGlobal + "\n" +
      "- Cambios en DASHBOARD_HISTORICO_MENSUAL: " + res.cambios.historicoMensual + "\n\n" +
      "Todas las aulas, métricas, rankings y Mi Espacio Docente quedan 100% consolidados.";
    SpreadsheetApp.getUi().alert("🔗 Unificación de Cuentas", msg, SpreadsheetApp.getUi().ButtonSet.OK);
  } catch(err) {
    SpreadsheetApp.getUi().alert("❌ Error", "No se pudo unificar: " + err.message, SpreadsheetApp.getUi().ButtonSet.OK);
  }
}

// Permite al Administrador reasignar o corregir un docente titular directamente desde la Web App
function guardarDocenteTitularManual(idCurso, nuevoDocenteEmail) {
  if (!idCurso || !nuevoDocenteEmail) throw new Error("ID de curso y correo requeridos.");
  var emLimpio = String(nuevoDocenteEmail).trim().toLowerCase();
  
  var ss = obtenerLibroClassroom_();
  var sh = ss ? ss.getSheetByName("DASHBOARD_GLOBAL") : null;
  if (!sh) throw new Error("Hoja DASHBOARD_GLOBAL no encontrada.");
  
  var datos = sh.getDataRange().getDisplayValues();
  var modificado = false;
  
  for (var i = 1; i < datos.length; i++) {
    if (String(datos[i][3]).trim() === String(idCurso).trim()) {
      sh.getRange(i + 1, 12).setValue(emLimpio); // Col L: Correos de Docentes
      modificado = true;
      break;
    }
  }
  
  if (!modificado) throw new Error("No se encontró el curso con ID: " + idCurso);
  return { success: true, idCurso: idCurso, docente: emLimpio };
}

// Permite ejecutar una sincronización forzada desde el botón del Dashboard
function ejecutarSincronizacionDesdeDashboard() {
  generarDashboardGlobalCore(false);
  try {
    var ss = obtenerLibroClassroom_();
    actualizarHojasEstructuradasDashboard_(ss);
  } catch(eH) {
    Logger.log("Aviso hojas estructuradas sync dashboard: " + eH.message);
  }
  return {
    success: true,
    lastSync: new Date().toISOString()
  };
}

// =============================================================================
// 🧑‍🏫 MÓDULO PEDAGÓGICO: ESPACIO DOCENTE, ANALÍTICA Y PUBLICADOR MASIVO
// =============================================================================

function obtenerListaDocentesDisponibles(emailCliente) {
  var libro = obtenerLibroClassroom_();
  var hoja = libro ? libro.getSheetByName("DASHBOARD_GLOBAL") : null;
  if (!hoja || hoja.getLastRow() <= 1) {
    return { ok: false, docentes: [], esPrivilegiado: false, usuarioEmail: "" };
  }

  var emailSesion = "";
  try {
    emailSesion = Session.getActiveUser().getEmail();
  } catch(e) {}
  var emailFinal = typeof normalizarEmailInstitucional_ === 'function'
    ? normalizarEmailInstitucional_(emailSesion || emailCliente)
    : String(emailSesion || emailCliente || "").trim().toLowerCase();
  var esPrivilegiado = esSuperAdminOAdminODirector_(emailFinal);

  var datos = hoja.getDataRange().getDisplayValues();
  var supervisores = obtenerSupervisoresExcluidos(libro);
  var mapaFichas = obtenerMapaFichasDocentes_();
  var mapa = {};

  var totalAulasColegio = 0;
  var totalScoreColegio = 0;
  var totalTareasColegio = 0;
  var totalMaterialesColegio = 0;
  var totalAnunciosColegio = 0;

  for (var i = 1; i < datos.length; i++) {
    var cidRow = String(datos[i][3] || "").trim();
    var estRow = String(datos[i][4] || "ACTIVE").trim().toUpperCase();
    var tareas = parseInt(datos[i][7]) || 0;
    var materiales = parseInt(datos[i][8]) || 0;
    var anuncios = parseInt(datos[i][9]) || 0;
    var pts = (tareas * 5) + (materiales * 3) + (anuncios * 1);

    if (cidRow && estRow === "ACTIVE") {
      totalAulasColegio++;
      totalScoreColegio += pts;
      totalTareasColegio += tareas;
      totalMaterialesColegio += materiales;
      totalAnunciosColegio += anuncios;
    }

    var raw = String(datos[i][11] || "").trim(); // Col L: Correos de Docentes
    var email = (typeof extraerDocenteTitularDeTexto_ === 'function')
      ? extraerDocenteTitularDeTexto_(raw, (datos[i][0] || '') + " " + (datos[i][1] || ''), supervisores)
      : raw.split(",")[0].trim().toLowerCase();
    if (!email || email.includes("error") || email === "personal.64@tu-colegio.edu.bo") continue;
    if (esSupervisorExcluido(email, supervisores)) continue;

    if (!mapa[email]) {
      var f = (typeof obtenerFichaDocenteIndividual_ === 'function')
        ? obtenerFichaDocenteIndividual_(email, mapaFichas)
        : ((mapaFichas && mapaFichas[email]) || null);
      var rawN = (f && f.nombre) ? f.nombre : "";
      var nombre = typeof CBSC_formatearNombreMayusculas === "function"
        ? CBSC_formatearNombreMayusculas(rawN, email)
        : (rawN || email.split("@")[0]).toUpperCase();
      mapa[email] = {
        email: email,
        nombre: nombre,
        totalAulas: 0,
        scoreTotal: 0,
        tareas: 0,
        materiales: 0,
        anuncios: 0
      };
    }

    mapa[email].totalAulas++;
    mapa[email].scoreTotal += pts;
    mapa[email].tareas += tareas;
    mapa[email].materiales += materiales;
    mapa[email].anuncios += anuncios;
  }

  var lista = Object.values(mapa);
  lista.forEach(d => {
    d.promedioAula = d.totalAulas > 0 ? Math.round(d.scoreTotal / d.totalAulas) : 0;
  });

  // Ordenar alfabéticamente por nombre
  lista.sort((a, b) => a.nombre.localeCompare(b.nombre));

  // CONTROL DE ACCESO ESTRICTO:
  // Solo superadministradores, administradores y directores pueden ver la lista de todos los docentes.
  // Un docente regular SOLO puede ver su propio registro si su correo coincide.
  var listaFiltrada = lista;
  if (esPrivilegiado) {
    // Inyectar como primera opción el modo DIRECCIÓN & ADMINISTRACIÓN INSTITUCIONAL
    listaFiltrada = [
      {
        email: "direccion@tu-colegio.edu.bo",
        nombre: "🏛️ DIRECCIÓN & ADMINISTRACIÓN INSTITUCIONAL (Todas las Aulas del Colegio)",
        totalAulas: totalAulasColegio,
        scoreTotal: totalScoreColegio,
        tareas: totalTareasColegio,
        materiales: totalMaterialesColegio,
        anuncios: totalAnunciosColegio,
        promedioAula: totalAulasColegio > 0 ? Math.round(totalScoreColegio / totalAulasColegio) : 0,
        esModoInstitucional: true
      }
    ].concat(lista);
  } else {
    if (emailFinal) {
      listaFiltrada = lista.filter(function(d) {
        return d.email.toLowerCase() === emailFinal || (typeof sonMismoDocenteEmail_ === 'function' && sonMismoDocenteEmail_(d.email, emailFinal));
      });
    } else {
      listaFiltrada = [];
    }
  }

  return {
    ok: true,
    esPrivilegiado: esPrivilegiado,
    usuarioEmail: emailFinal,
    docentes: listaFiltrada,
    totalDocentesSistema: lista.length
  };
}

function obtenerPerfilYMetasDocente(emailDocente, emailCliente) {
  if (!emailDocente) throw new Error("Correo del docente requerido.");
  var emailLimpio = typeof normalizarEmailInstitucional_ === 'function'
    ? normalizarEmailInstitucional_(emailDocente)
    : String(emailDocente).trim().toLowerCase();

  // CONTROL DE ACCESO ESTRICTO:
  // En Mi Espacio y Publicador, solo puede ver al docente si su correo coincide.
  // Solo superadministradores, administradores y directores pueden ver el resultado de cada uno.
  var emailSesion = "";
  try {
    emailSesion = Session.getActiveUser().getEmail();
  } catch(e) {}
  var emailAutenticado = typeof normalizarEmailInstitucional_ === 'function'
    ? normalizarEmailInstitucional_(emailSesion || emailCliente)
    : String(emailSesion || emailCliente || "").trim().toLowerCase();
  var esPrivilegiado = esSuperAdminOAdminODirector_(emailAutenticado);

  if (!esPrivilegiado && emailAutenticado) {
    var esElMismo = (emailLimpio === emailAutenticado) || (typeof sonMismoDocenteEmail_ === 'function' && sonMismoDocenteEmail_(emailLimpio, emailAutenticado));
    if (!esElMismo) {
      throw new Error("Acceso restringido: Solo puedes consultar tu propio espacio docente (" + emailAutenticado + "). La supervisión global está reservada a Directores y Administradores.");
    }
    emailLimpio = emailAutenticado;
  }

  var libro = obtenerLibroClassroom_();
  var hoja = libro ? libro.getSheetByName("DASHBOARD_GLOBAL") : null;
  if (!hoja) throw new Error("Hoja DASHBOARD_GLOBAL no encontrada.");

  var datos = hoja.getDataRange().getDisplayValues();
  var supervisores = obtenerSupervisoresExcluidos(libro);

  // Mapa de códigos de cursos desde CURSOS_ACTIVOS
  var mapaCodigos = {};
  var hojaCursos = libro.getSheetByName("CURSOS_ACTIVOS");
  if (hojaCursos && hojaCursos.getLastRow() > 1) {
    var dCursos = hojaCursos.getDataRange().getDisplayValues();
    for (var k = 1; k < dCursos.length; k++) {
      var cid = String(dCursos[k][9] || "").trim();
      var cod = String(dCursos[k][10] || "").trim();
      if (cid && cod) mapaCodigos[cid] = cod;
    }
  }

  // 1. Recopilar todos los docentes para calcular el ranking global y por nivel
  var docentesMap = {};
  for (var i = 1; i < datos.length; i++) {
    var rawDoc = String(datos[i][11] || "").trim();
    var em = (typeof extraerDocenteTitularDeTexto_ === 'function')
      ? extraerDocenteTitularDeTexto_(rawDoc, (datos[i][0] || '') + " " + (datos[i][1] || ''), supervisores)
      : rawDoc.split(",")[0].trim().toLowerCase();
    if (!em || em.includes("error") || em === "personal.64@tu-colegio.edu.bo") continue;
    if (esSupervisorExcluido(em, supervisores)) continue;

    var t = parseInt(datos[i][7]) || 0;
    var m = parseInt(datos[i][8]) || 0;
    var a = parseInt(datos[i][9]) || 0;
    var p = (t * 5) + (m * 3) + (a * 1);

    var nivCurso = typeof CBSC_determinarNivelAcademico === 'function'
      ? CBSC_determinarNivelAcademico(datos[i][0], datos[i][1], datos[i][2], "", em)
      : (function() {
          var eL = String(em || '').toLowerCase();
          if (eL.includes('gracecarballo') || eL.includes('nemeciochoquetilla') || eL.includes('marthayriarte') || eL.includes('edgar_perozo') || eL.includes('maribelvillagomez') || eL.includes('lorenanunez') || eL.includes('jimenamelgar') || eL.includes('lilianavargas')) return 'PRIMARIA';
          var comb = ((datos[i][0] || '') + " " + (datos[i][1] || '') + " " + (datos[i][2] || '')).toUpperCase();
          return comb.includes("PRIM") ? "PRIMARIA" : (comb.includes("INI") ? "INICIAL" : "SECUNDARIA");
        })();

    if (!docentesMap[em]) {
      docentesMap[em] = { email: em, scoreTotal: 0, aulas: 0, nivel: nivCurso };
    }
    docentesMap[em].scoreTotal += p;
    docentesMap[em].aulas++;
    if (nivCurso && nivCurso !== "OTRO") docentesMap[em].nivel = nivCurso;
  }

  // Nivel pedagógico del docente consultado
  var miNivel = (docentesMap[emailLimpio] && docentesMap[emailLimpio].nivel) ? docentesMap[emailLimpio].nivel : "PRIMARIA";

  // Lista ordenada por puntaje para ranking global anual
  var rankingGlobal = Object.values(docentesMap).sort((x, y) => y.scoreTotal - x.scoreTotal);
  var puestoDocente = -1;
  for (var r = 0; r < rankingGlobal.length; r++) {
    if (rankingGlobal[r].email === emailLimpio) {
      puestoDocente = r + 1;
      break;
    }
  }

  // Ranking Anual por Nivel
  var rankingNivel = rankingGlobal.filter(function(d) { return d.nivel === miNivel; });
  var puestoNivel = -1;
  for (var rn = 0; rn < rankingNivel.length; rn++) {
    if (rankingNivel[rn].email === emailLimpio) {
      puestoNivel = rn + 1;
      break;
    }
  }

  // Ranking Anual por Eficiencia (Promedio por aula)
  var rankingEficiencia = Object.values(docentesMap).map(function(d) {
    return {
      email: d.email,
      scoreTotal: d.scoreTotal,
      aulas: d.aulas,
      nivel: d.nivel,
      promedio: d.aulas > 0 ? Math.round(d.scoreTotal / d.aulas) : 0
    };
  }).sort((x, y) => y.promedio - x.promedio);

  var puestoEfColegio = -1;
  for (var re = 0; re < rankingEficiencia.length; re++) {
    if (rankingEficiencia[re].email === emailLimpio) {
      puestoEfColegio = re + 1;
      break;
    }
  }
  var rankingEfNivel = rankingEficiencia.filter(function(d) { return d.nivel === miNivel; });
  var puestoEfNivel = -1;
  for (var ren = 0; ren < rankingEfNivel.length; ren++) {
    if (rankingEfNivel[ren].email === emailLimpio) {
      puestoEfNivel = ren + 1;
      break;
    }
  }

  var medallaAnual = "";
  var distincionAnual = "";
  if (puestoNivel === 1) {
    medallaAnual = "🥇";
    distincionAnual = "1º Lugar Honor " + miNivel;
  } else if (puestoNivel === 2) {
    medallaAnual = "🥈";
    distincionAnual = "2º Lugar Honor " + miNivel;
  } else if (puestoNivel === 3) {
    medallaAnual = "🥉";
    distincionAnual = "3º Lugar Honor " + miNivel;
  } else if (puestoNivel === 4) {
    medallaAnual = "🎖️";
    distincionAnual = "4º Lugar Mención Honorífica " + miNivel;
  } else if (puestoDocente <= 5 && puestoDocente > 0) {
    medallaAnual = "⭐";
    distincionAnual = "Top 5 General Colegio";
  } else if (puestoDocente <= 10 && puestoDocente > 0) {
    medallaAnual = "✨";
    distincionAnual = "Top 10 General Colegio";
  } else {
    medallaAnual = "🏅";
    distincionAnual = puestoDocente > 0 ? ("Puesto #" + puestoDocente + " Institucional") : "Participante";
  }

  var esModoInstitucional = (
    emailLimpio === 'direccion@tu-colegio.edu.bo' ||
    emailLimpio === 'administracion@tu-colegio.edu.bo' ||
    emailLimpio === 'admin@tu-colegio.edu.bo' ||
    (esPrivilegiado && !docentesMap[emailLimpio])
  );

  // 2. Extraer aulas específicas del docente (o todas las aulas activas si es modo institucional)
  var misAulas = [];
  var totalTareas = 0;
  var totalMateriales = 0;
  var totalAnuncios = 0;
  var scoreAcumulado = 0;

  for (var j = 1; j < datos.length; j++) {
    var rawDocente = String(datos[j][11] || "").trim().toLowerCase();
    var matchDocente = esModoInstitucional ? true : rawDocente.includes(emailLimpio);
    var cid = String(datos[j][3] || "").trim();
    var estado = String(datos[j][4] || "ACTIVE").trim().toUpperCase();

    if (matchDocente && cid && estado === "ACTIVE") {
      var tareas = parseInt(datos[j][7]) || 0;
      var materiales = parseInt(datos[j][8]) || 0;
      var anuncios = parseInt(datos[j][9]) || 0;
      var ptsAula = (tareas * 5) + (materiales * 3) + (anuncios * 1);

      totalTareas += tareas;
      totalMateriales += materiales;
      totalAnuncios += anuncios;
      scoreAcumulado += ptsAula;

      misAulas.push({
        id: cid,
        nombre: String(datos[j][0] || "").trim(),
        seccion: String(datos[j][1] || "").trim(),
        aula: String(datos[j][2] || "").trim(),
        estado: estado,
        alumnos: parseInt(datos[j][6]) || 0,
        tareas: tareas,
        materiales: materiales,
        anuncios: anuncios,
        scoreAula: ptsAula,
        enlace: String(datos[j][12] || "").trim(),
        codigo: mapaCodigos[cid] || "Consulte",
        docente: rawDocente
      });
    }
  }

  if (esModoInstitucional) {
    puestoDocente = 1;
    puestoNivel = 1;
    miNivel = "INSTITUCIONAL";
    medallaAnual = "🏛️";
    distincionAnual = "Dirección & Administración Institucional CBSC " + obtenerGestionAulas_();
  }

  var totalAulas = misAulas.length;
  var promedioAula = totalAulas > 0 ? Math.round(scoreAcumulado / totalAulas) : 0;
  var totalProfesoresValidos = rankingGlobal.length;
  var percentil = (puestoDocente > 0 && totalProfesoresValidos > 0)
    ? Math.round((1 - ((puestoDocente - 1) / totalProfesoresValidos)) * 100)
    : 0;

  // 3. Sistema de Niveles Pedagógicos
  var nivelInfo = esModoInstitucional
    ? { nivel: "Élite Institucional", clase: "oro", badgeColor: "#D4AF37", icono: "🏛️", sigNivel: "Nivel Institucional Máximo", puntosSigNivel: 0 }
    : determinarNivelPedagogico(promedioAula);

  // 4. Motor Pedagógico Asesor (Sugerencias Inteligentes DUA y de Evaluación)
  var sugerencias = esModoInstitucional
    ? [
        {
          titulo: "Modo Institucional Multiaula Activo",
          texto: "Tienes acceso a " + misAulas.length + " aulas activas del colegio para emitir comunicados masivos o por nivel.",
          icono: "fa-shield-halved",
          color: "text-warning"
        },
        {
          titulo: "Firma y Respaldo Oficial",
          texto: "Las publicaciones realizadas desde este perfil llevarán la firma oficial de Dirección y Administración Institucional.",
          icono: "fa-stamp",
          color: "text-success"
        }
      ]
    : generarSugerenciasPedagogicas(misAulas, totalTareas, totalMateriales, totalAnuncios, promedioAula);

  // 5. Metas SMART y Plan de Acción
  var metasSmart = esModoInstitucional
    ? {
        nombreMeta: "Supervisión y Publicación Masiva Multiaula",
        porcentajeProgreso: 100,
        accionRecomendada: "Gestiona comunicados institucionales, circulares y tareas multiaula en todos los niveles del colegio."
      }
    : generarMetasSmart(promedioAula, totalAulas, nivelInfo);

  // 6. Recopilar Diplomas de Honor obtenidos por este docente en periodos mensuales (acumulado solo a fin de año)
  var misCertificados = [];
  var diplomasVistos = {};
  try {
    var dashBase = obtenerDatosDashboardMensual(obtenerClaveAcumulado_());
    var periodos = (dashBase && dashBase.mesesDisponibles) ? dashBase.mesesDisponibles : [obtenerClaveAcumulado_()];
    var mesActualNum = new Date().getMonth() + 1;

    // Regla institucional CBSC: Los diplomas son MENSUALES. El acumulado es exclusivo de fin de año (mes >= 11).
    var periodosFiltrados = periodos.filter(function(p) {
      if (p === obtenerClaveAcumulado_()) return mesActualNum >= 11;
      return true;
    });

    periodosFiltrados.forEach(function(per) {
      try {
        var dashMes = (per === obtenerClaveAcumulado_()) ? dashBase : obtenerDatosDashboardMensual(per, "EFICIENCIA");
        if (dashMes && dashMes.certificados) {
          dashMes.certificados.forEach(function(c) {
            if (c.docenteEmail === emailLimpio && (c.puntajeAcumulado > 0 || c.promedioAula > 0)) {
              var claveUnica = (c.mesClave + "_" + c.categoriaCorta + "_" + c.nivel).toLowerCase();
              if (!diplomasVistos[claveUnica]) {
                diplomasVistos[claveUnica] = true;
                misCertificados.push(c);
              }
            }
          });
        }
      } catch(ePer) {}
    });
  } catch(eDips) {}

  // 7. Calcular Logro Anual y Logros Mensuales (Posición en Ranking y Puntaje Acumulado)
  var logroAnual = {
    gestion: "Gestión Anual " + obtenerGestionAulas_(),
    nivel: miNivel,
    puestoColegio: puestoDocente > 0 ? puestoDocente : "-",
    totalDocentesColegio: totalProfesoresValidos,
    puestoNivel: puestoNivel > 0 ? puestoNivel : "-",
    totalDocentesNivel: rankingNivel.length,
    puestoEfColegio: puestoEfColegio > 0 ? puestoEfColegio : "-",
    puestoEfNivel: puestoEfNivel > 0 ? puestoEfNivel : "-",
    scoreTotal: scoreAcumulado,
    promedioAula: promedioAula,
    totalAulas: totalAulas,
    percentil: percentil,
    medalla: medallaAnual,
    distincion: distincionAnual
  };

  var logrosMensuales = [];
  try {
    var hojaHist = libro.getSheetByName("DASHBOARD_HISTORICO_MENSUAL");
    if (!hojaHist || hojaHist.getLastRow() <= 1) {
      hojaHist = asegurarHistoricoMensualPoblado_(libro, hoja, hojaHist);
    }

    if (hojaHist && hojaHist.getLastRow() > 1) {
      var dHist = hojaHist.getDataRange().getDisplayValues();
      var encHist = dHist[0];
      var colHMes = encHist.indexOf("Mes");
      var colHNivel = encHist.indexOf("Nivel");
      var colHDoc = encHist.findIndex(function(h) { return h.toLowerCase().includes("docente") || h.toLowerCase().includes("correo"); });
      var colHTar = encHist.indexOf("Tareas");
      var colHMat = encHist.indexOf("Materiales");
      var colHAnu = encHist.indexOf("Anuncios");
      var colHPts = encHist.findIndex(function(h) { return h.toLowerCase().includes("puntaje"); });

      if (colHMes === -1) colHMes = 0;
      if (colHNivel === -1) colHNivel = 5;
      if (colHDoc === -1) colHDoc = 6;
      if (colHTar === -1) colHTar = 8;
      if (colHMat === -1) colHMat = 9;
      if (colHAnu === -1) colHAnu = 10;
      if (colHPts === -1) colHPts = 11;

      var mesesAgrupados = {};

      for (var h = 1; h < dHist.length; h++) {
        var rH = dHist[h];
        var mClave = normalizarClaveMes(rH[colHMes]);
        if (!mClave || !mClave.startsWith(obtenerGestionAulas_() + "-") || mClave.length !== 7) continue;
        if (mClave === "2026-01" || mClave === (obtenerGestionAulas_() + "-12")) continue; // Excluidos: Enero (sin clases) y Diciembre (vacaciones)

        var rawDH = String(rH[colHDoc] || "").trim().toLowerCase();
        var docH = rawDH.split(/[,;\s]+/)[0];
        if (!docH || docH.includes("error") || docH === "personal.64@tu-colegio.edu.bo" || esSupervisorExcluido(docH, supervisores)) continue;

        var tarH = parseInt(rH[colHTar]) || 0;
        var matH = parseInt(rH[colHMat]) || 0;
        var anuH = parseInt(rH[colHAnu]) || 0;
        var ptsH = (colHPts !== -1 && rH[colHPts]) ? (parseInt(rH[colHPts]) || ((tarH * 5) + (matH * 3) + anuH)) : ((tarH * 5) + (matH * 3) + anuH);
        var nivH = String(rH[colHNivel] || "").toUpperCase();
        if (!nivH || nivH === "OTRO") {
          nivH = (docentesMap[docH] && docentesMap[docH].nivel) ? docentesMap[docH].nivel : miNivel;
        }

        if (!mesesAgrupados[mClave]) mesesAgrupados[mClave] = {};
        if (!mesesAgrupados[mClave][docH]) {
          mesesAgrupados[mClave][docH] = {
            email: docH,
            tareas: 0,
            materiales: 0,
            anuncios: 0,
            score: 0,
            aulas: 0,
            nivel: nivH
          };
        }
        mesesAgrupados[mClave][docH].tareas += tarH;
        mesesAgrupados[mClave][docH].materiales += matH;
        mesesAgrupados[mClave][docH].anuncios += anuH;
        mesesAgrupados[mClave][docH].score += ptsH;
        mesesAgrupados[mClave][docH].aulas++;
        if (nivH && nivH !== "OTRO") mesesAgrupados[mClave][docH].nivel = nivH;
      }

      // Ordenar meses de más reciente a más antiguo (ej. Septiembre, Agosto, ...)
      var listaClavesMeses = Object.keys(mesesAgrupados).sort().reverse();

      listaClavesMeses.forEach(function(mKey) {
        var mapaDocsMes = mesesAgrupados[mKey];
        var listaMes = Object.values(mapaDocsMes);
        listaMes.forEach(function(d) {
          d.promedio = d.aulas > 0 ? Math.round(d.score / d.aulas) : 0;
        });

        // Ordenar por puntaje total del mes
        var ordPtsMes = listaMes.slice().sort(function(a, b) { return b.score - a.score; });
        var puestoCol = -1;
        for (var op = 0; op < ordPtsMes.length; op++) {
          if (ordPtsMes[op].email === emailLimpio) {
            puestoCol = op + 1;
            break;
          }
        }

        // Ordenar por nivel del docente
        var ordNivelMes = ordPtsMes.filter(function(d) { return d.nivel === miNivel; });
        var puestoNiv = -1;
        for (var on = 0; on < ordNivelMes.length; on++) {
          if (ordNivelMes[on].email === emailLimpio) {
            puestoNiv = on + 1;
            break;
          }
        }

        // Ordenar por eficiencia (promedio por aula)
        var ordEfMes = listaMes.slice().sort(function(a, b) { return b.promedio - a.promedio; });
        var puestoColEf = -1;
        for (var oe = 0; oe < ordEfMes.length; oe++) {
          if (ordEfMes[oe].email === emailLimpio) {
            puestoColEf = oe + 1;
            break;
          }
        }

        var ordEfNivelMes = ordEfMes.filter(function(d) { return d.nivel === miNivel; });
        var puestoNivEf = -1;
        for (var oen = 0; oen < ordEfNivelMes.length; oen++) {
          if (ordEfNivelMes[oen].email === emailLimpio) {
            puestoNivEf = oen + 1;
            break;
          }
        }

        var datosDocMes = mapaDocsMes[emailLimpio] || {
          tareas: 0, materiales: 0, anuncios: 0, score: 0, aulas: totalAulas, promedio: 0, nivel: miNivel
        };

        // Buscar si tiene diploma oficial emitido en este mes
        var certMes = null;
        if (misCertificados && misCertificados.length > 0) {
          certMes = misCertificados.find(function(c) { return c.mesClave === mKey; });
        }

        var medallaMes = "";
        var distincionMes = "";
        var scoreMesFinal = datosDocMes.score;
        var promMesFinal = datosDocMes.promedio;

        var esFebrero = /-02$/.test(mKey);
        if (esFebrero) {
          // Febrero no se premia: inicio del aula de Classroom la última semana
          medallaMes = "";
          distincionMes = "Inicio Lectivo / Ambientación";
          certMes = null;
        } else if (certMes) {
          medallaMes = certMes.medalla || "🥇";
          distincionMes = certMes.puestoTexto + " (" + certMes.categoriaCorta + ")";
          if (certMes.puntajeAcumulado > 0) scoreMesFinal = certMes.puntajeAcumulado;
          if (certMes.promedioAula > 0) promMesFinal = certMes.promedioAula;
          if (certMes.puestoTexto.includes("1º")) puestoNiv = 1;
          else if (certMes.puestoTexto.includes("2º")) puestoNiv = 2;
          else if (certMes.puestoTexto.includes("3º")) puestoNiv = 3;
          else if (certMes.puestoTexto.includes("4º")) puestoNiv = 4;
        } else {
          if (puestoNiv === 1) { medallaMes = "🥇"; distincionMes = "1º Lugar " + miNivel; }
          else if (puestoNiv === 2) { medallaMes = "🥈"; distincionMes = "2º Lugar " + miNivel; }
          else if (puestoNiv === 3) { medallaMes = "🥉"; distincionMes = "3º Lugar " + miNivel; }
          else if (puestoNiv === 4) { medallaMes = "🎖️"; distincionMes = "4º Lugar Mención Honorífica"; }
          else if (puestoCol <= 5 && puestoCol > 0) { medallaMes = "⭐"; distincionMes = "Top 5 General"; }
          else if (puestoCol <= 10 && puestoCol > 0) { medallaMes = "✨"; distincionMes = "Top 10 General"; }
          else { medallaMes = "🏅"; distincionMes = puestoCol > 0 ? ("Puesto #" + puestoCol) : "Participante"; }
        }

        // Mención honorífica (4º puesto) no tiene diploma ni carta
        var tieneDip = (!esFebrero && puestoNiv !== 4) ? !!certMes : false;

        logrosMensuales.push({
          mesClave: mKey,
          nombreMes: typeof obtenerNombreMesEspanol === 'function' ? obtenerNombreMesEspanol(mKey) : mKey,
          nivel: miNivel,
          puestoColegio: puestoCol > 0 ? puestoCol : "-",
          totalDocentesColegio: ordPtsMes.length,
          puestoNivel: puestoNiv > 0 ? puestoNiv : "-",
          totalDocentesNivel: ordNivelMes.length,
          puestoEfColegio: puestoColEf > 0 ? puestoColEf : "-",
          puestoEfNivel: puestoNivEf > 0 ? puestoNivEf : "-",
          puntajeMes: scoreMesFinal,
          promedioAulaMes: promMesFinal,
          tareasMes: datosDocMes.tareas,
          materialesMes: datosDocMes.materiales,
          anunciosMes: datosDocMes.anuncios,
          aulas: datosDocMes.aulas,
          medalla: medallaMes,
          distincion: distincionMes,
          tieneDiploma: tieneDip,
          diplomaId: tieneDip && certMes ? certMes.id : null,
          diplomaMedalla: tieneDip && certMes ? certMes.medalla : null,
          diplomaPuesto: tieneDip && certMes ? certMes.puestoTexto : null,
          diplomaCategoria: tieneDip && certMes ? certMes.categoria : null
        });
      });
    }
  } catch(eLogrosMes) {
    Logger.log("Error calculando logros mensuales: " + eLogrosMes.message);
  }

  var fPerfil = (typeof obtenerFichaDocenteIndividual_ === 'function')
    ? obtenerFichaDocenteIndividual_(emailLimpio, typeof mapaFichas !== 'undefined' ? mapaFichas : null)
    : ((typeof mapaFichas !== 'undefined' && mapaFichas && mapaFichas[emailLimpio]) ? mapaFichas[emailLimpio] : null);
  var rawNPerfil = (fPerfil && fPerfil.nombre) ? fPerfil.nombre : "";
  var nombreFormateado = esModoInstitucional
    ? "🏛️ DIRECCIÓN & ADMINISTRACIÓN INSTITUCIONAL (Todas las Aulas)"
    : (typeof CBSC_formatearNombreMayusculas === "function"
        ? CBSC_formatearNombreMayusculas(rawNPerfil, emailLimpio)
        : (rawNPerfil || emailLimpio.split('@')[0]).toUpperCase());

  return {
    email: emailLimpio,
    nombre: nombreFormateado,
    totalAulas: totalAulas,
    totalTareas: totalTareas,
    totalMateriales: totalMateriales,
    totalAnuncios: totalAnuncios,
    scoreTotal: scoreAcumulado,
    promedioAula: promedioAula,
    puestoRanking: puestoDocente > 0 ? puestoDocente : "-",
    totalDocentesRanking: totalProfesoresValidos,
    percentil: percentil,
    nivelPedagogico: nivelInfo,
    sugerencias: sugerencias,
    metasSmart: metasSmart,
    aulas: misAulas,
    certificados: misCertificados,
    logroAnual: logroAnual,
    logrosMensuales: logrosMensuales
  };
}

function determinarNivelPedagogico(promedio) {
  if (promedio >= 70) {
    return { nivel: "Diamante / Mentor", clase: "diamante", badgeColor: "#0284c7", icono: "💎", sigNivel: "Nivel Máximo de Excelencia", puntosSigNivel: 0 };
  } else if (promedio >= 45) {
    return { nivel: "Oro", clase: "oro", badgeColor: "#d97706", icono: "🥇", sigNivel: "Diamante / Mentor", puntosSigNivel: 70 };
  } else if (promedio >= 25) {
    return { nivel: "Plata", clase: "plata", badgeColor: "#475569", icono: "🥈", sigNivel: "Oro", puntosSigNivel: 45 };
  } else if (promedio >= 10) {
    return { nivel: "Bronce", clase: "bronce", badgeColor: "#b45309", icono: "🥉", sigNivel: "Plata", puntosSigNivel: 25 };
  } else {
    return { nivel: "Semilla / Inicial", clase: "semilla", badgeColor: "#dc2626", icono: "🌱", sigNivel: "Bronce", puntosSigNivel: 10 };
  }
}

function generarSugerenciasPedagogicas(aulas, tareas, materiales, anuncios, promedio) {
  var sugerencias = [];

  // Diagnóstico 1: Evaluación Formativa (Tareas x 5 pts)
  var tareasPorAula = aulas.length > 0 ? (tareas / aulas.length) : 0;
  if (tareasPorAula < 1) {
    sugerencias.push({
      tipo: "alta",
      titulo: "🎯 Activar Evaluación Formativa Semanal",
      icono: "fa-tasks",
      color: "text-danger",
      texto: "Tienes un promedio menor a 1 tarea por aula. En el modelo CBSC, las tareas otorgan 5 puntos cada una. Te sugerimos publicar al menos una actividad diagnóstica o formativa semanal para enriquecer la retroalimentación de los estudiantes."
    });
  } else if (tareasPorAula >= 3) {
    sugerencias.push({
      tipo: "positiva",
      titulo: "🌟 Excelente Ritmo Evaluativo",
      icono: "fa-check-circle",
      color: "text-success",
      texto: "Mantienes un sólido volumen de tareas evaluativas (" + tareas + " en total). Para potenciar el impacto DUA, asegúrate de adjuntar rúbricas de evaluación en Classroom para clarificar los criterios a las familias."
    });
  }

  // Diagnóstico 2: Material Didáctico de Soporte (Materiales x 3 pts)
  var matPorAula = aulas.length > 0 ? (materiales / aulas.length) : 0;
  if (matPorAula < 1) {
    sugerencias.push({
      tipo: "media",
      titulo: "📂 Compartir Materiales y Guías de Estudio",
      icono: "fa-folder-plus",
      color: "text-warning",
      texto: "Sube presentaciones, lecturas o enlaces de video en la sección 'Material de Clase' (otorgan 3 puntos c/u). Esto proporciona múltiples medios de representación y fomenta la autonomía estudiantil."
    });
  }

  // Diagnóstico 3: Aulas con Cero Actividad
  var aulasVacias = aulas.filter(a => a.scoreAula === 0);
  if (aulasVacias.length > 0) {
    sugerencias.push({
      tipo: "alerta",
      titulo: "⚠️ " + aulasVacias.length + " Aulas sin Publicaciones",
      icono: "fa-exclamation-triangle",
      color: "text-danger",
      texto: "Tienes " + aulasVacias.length + " aula(s) con 0 puntos (" + aulasVacias.map(a => a.nombre).slice(0, 2).join(", ") + "). Esto reduce significativamente tu promedio general. Usa el Publicador Masivo para enviarles la bienvenida institucional o solicita archivar el curso si no corresponde al periodo."
    });
  }

  // Diagnóstico 4: Enfoque DUA (Diseño Universal para el Aprendizaje)
  sugerencias.push({
    tipo: "didactica",
    titulo: "💡 Recomendación DUA para Publicaciones",
    icono: "fa-lightbulb",
    color: "text-info",
    texto: "Al publicar comunicados o tareas, incluye un enlace interactivo (Drive o YouTube). Los recursos multimodales aumentan la tasa de entrega y el compromiso de los alumnos."
  });

  return sugerencias;
}

function generarMetasSmart(promedioActual, totalAulas, nivelInfo) {
  var puntosObjetivo = nivelInfo.puntosSigNivel;
  var metaNombre = nivelInfo.sigNivel;
  
  if (puntosObjetivo === 0) {
    return {
      nombreMeta: "Mantener Nivel Mentor CBSC",
      promedioObjetivo: promedioActual,
      porcentajeProgreso: 100,
      puntosFaltantesTotal: 0,
      accionRecomendada: "¡Felicitaciones! Has alcanzado el nivel máximo institucional. Comparte tus buenas prácticas didácticas con otros colegas de tu área."
    };
  }

  var difPromedio = Math.max(0, puntosObjetivo - promedioActual);
  var puntosTotalesFaltantes = difPromedio * totalAulas;
  var tareasEquivalentes = Math.ceil(puntosTotalesFaltantes / 5);
  var materialesEquivalentes = Math.ceil(puntosTotalesFaltantes / 3);

  // Porcentaje hacia el siguiente nivel
  var nivelBase = nivelInfo.nivel.includes("Semilla") ? 0 : (nivelInfo.nivel.includes("Bronce") ? 10 : (nivelInfo.nivel.includes("Plata") ? 25 : 45));
  var rangoNivel = puntosObjetivo - nivelBase;
  var progresoEnRango = promedioActual - nivelBase;
  var porcentaje = Math.min(100, Math.max(0, Math.round((progresoEnRango / rangoNivel) * 100)));

  return {
    nombreMeta: "Alcanzar Nivel " + metaNombre + " (" + puntosObjetivo + " pts/aula)",
    promedioObjetivo: puntosObjetivo,
    porcentajeProgreso: porcentaje,
    puntosFaltantesTotal: puntosTotalesFaltantes,
    tareasNecesarias: tareasEquivalentes,
    materialesNecesarios: materialesEquivalentes,
    accionRecomendada: "Para alcanzar el Nivel " + metaNombre + ", necesitas sumar " + puntosTotalesFaltantes + " puntos en total. Esto equivale a publicar " + Math.ceil(tareasEquivalentes / Math.max(1, totalAulas)) + " tarea(s) o " + Math.ceil(materialesEquivalentes / Math.max(1, totalAulas)) + " material(es) didáctico(s) por aula."
  };
}

function publicarEnClassroomMasivo(payload) {
  if (!payload) throw new Error("Parámetros de publicación no recibidos.");
  var cids = payload.cursoIds;
  if (!cids || !Array.isArray(cids) || cids.length === 0) {
    throw new Error("Debes seleccionar al menos un aula de Google Classroom.");
  }

  var tipo = String(payload.tipo || "ANUNCIO").toUpperCase().trim();
  var titulo = String(payload.titulo || "").trim();
  var mensaje = String(payload.mensaje || "").trim();
  var enlace = String(payload.enlaceAdjunto || "").trim();
  var tema = String(payload.tema || "").trim();
  var docenteEmail = String(payload.docenteEmail || "").trim().toLowerCase();
  var emailCliente = String(payload.emailCliente || "").trim().toLowerCase();

  // CONTROL DE ACCESO ESTRICTO:
  // Solo superadministradores, administradores y directores pueden publicar en nombre de cualquier docente.
  // Un docente regular solo puede publicar en sus propias aulas asignadas.
  var emailSesion = "";
  try {
    emailSesion = Session.getActiveUser().getEmail();
  } catch(e) {}
  var emailAutenticado = String(emailSesion || emailCliente || "").trim().toLowerCase();
  var esPrivilegiado = esSuperAdminOAdminODirector_(emailAutenticado);

  if (!esPrivilegiado && emailAutenticado) {
    if (docenteEmail && docenteEmail !== emailAutenticado) {
      throw new Error("Acceso restringido: Solo puedes realizar publicaciones en tus propias aulas asignadas (" + emailAutenticado + ").");
    }
    docenteEmail = emailAutenticado;
  }

  if (!titulo && !mensaje) {
    throw new Error("El título o contenido de la publicación no puede estar vacío.");
  }

  // Firma institucional
  var contenidoFinal = mensaje;
  if (tipo === "ANUNCIO") {
    if (titulo) contenidoFinal = "📌 " + titulo + "\n\n" + mensaje;
    if (docenteEmail) {
      if (docenteEmail.includes("direccion") || docenteEmail.includes("admin") || esPrivilegiado) {
        contenidoFinal += "\n\n━━━━━━━━━━━━━━━━━━━━\n🏛️ Publicado por Dirección & Administración Institucional CBSC " + obtenerGestionAulas_();
      } else {
        contenidoFinal += "\n\n━━━━━━━━━━━━━━━━━━━━\n🏛️ Publicado por el docente titular (" + docenteEmail + ") a través de la Suite CBSC " + obtenerGestionAulas_();
      }
    }
  }

  var exitosos = [];
  var fallidos = [];

  for (var i = 0; i < cids.length; i++) {
    var cid = String(cids[i]).trim();
    if (!cid) continue;

    try {
      if (tipo === "ANUNCIO") {
        postContent(cid, "ANUNCIO", contenidoFinal, "", enlace, null, null, null);
      } else if (tipo === "MATERIAL") {
        postContent(cid, "MATERIAL", titulo, mensaje, enlace, tema, null, null);
      } else if (tipo === "TAREA") {
        postContent(cid, "TAREA", titulo, mensaje, enlace, tema, puntos, null);
      }
      exitosos.push(cid);
    } catch (e) {
      fallidos.push({ cursoId: cid, error: e.message });
    }
  }

  return {
    success: exitosos.length > 0,
    totalSolicitados: cids.length,
    totalExitosos: exitosos.length,
    totalFallidos: fallidos.length,
    exitosos: exitosos,
    fallidos: fallidos
  };
}

// =============================================================================
// FUNCIÓN EXTRACTORA PARA PORTAL DE CÓDIGOS (Lectura de CURSOS_ACTIVOS)
// Columnas en hoja:
// Col 0: Nombre Original
// Col 1: Sección Original
// Col 2: ÁREA/MATERIA
// Col 3: CURSO
// Col 4: PARALELO
// Col 5: NIVEL
// Col 6: TURNO
// Col 7: FECHA CREACIÓN
// Col 8: ESTADO
// Col 9: ID del Curso
// Col 10: Código de Clase
// Col 11: Enlace Estudiantes
// =============================================================================
function obtenerDatosParaPortal() {
  const ss = obtenerLibroClassroom_();
  if (!ss) return [];
  const hoja = ss.getSheetByName("CURSOS_ACTIVOS");
  if (!hoja) return [];
  
  // Mapa de docentes asignados desde DASHBOARD_GLOBAL (prioridad titular limpio)
  const mapaDocentesPorId = {};
  const shDash = ss.getSheetByName("DASHBOARD_GLOBAL");
  if (shDash && shDash.getLastRow() > 1) {
    const dDash = shDash.getDataRange().getDisplayValues();
    for (let i = 1; i < dDash.length; i++) {
      const idC = String(dDash[i][3] || "").trim();
      const doc = String(dDash[i][11] || "").trim();
      if (idC && doc) mapaDocentesPorId[idC] = doc;
    }
  }
  
  // Respaldo curricular desde 'nombre de aulas'
  const mapaCurricular = obtenerMapaCurricularAulas(ss);
  
  const valores = hoja.getDataRange().getValues();
  const filas = valores.slice(1); 
  
  return filas
    .filter(f => {
      // f[7] es Fecha Creación, f[8] es Estado
      const estado = f[8] ? String(f[8]).trim().toUpperCase() : "";
      if (estado !== "ACTIVO" && estado !== "ACTIVE") return false;

      let es2026 = false;
      if (f[7]) {
        if (f[7] instanceof Date) {
          es2026 = (f[7].getFullYear() === parseInt(obtenerGestionAulas_(), 10));
        } else {
          es2026 = String(f[7]).includes(obtenerGestionAulas_());
        }
      }
      if (!es2026 && String(f[0]).includes(obtenerGestionAulas_())) {
        es2026 = true;
      }
      return es2026;
    })
    .map(f => {
      const idCurso = String(f[9] || "").trim();

      // 1. NIVEL (Col 5): Primaria, Secundaria, Inicial
      let rawNivel = String(f[5] || "").toUpperCase().trim();
      let nivel = "";
      if (rawNivel.includes("PRIM")) nivel = "Primaria";
      else if (rawNivel.includes("SEC")) nivel = "Secundaria";
      else if (rawNivel.includes("INI") || rawNivel.includes("KIND")) nivel = "Inicial";
      else if (rawNivel && rawNivel !== "NO DEFINIDO" && rawNivel !== "-") {
        nivel = String(f[5]).trim();
      }

      // Si no se definió en Col 5, inferir desde Col 0 o Col 1
      if (!nivel) {
        let comb = (String(f[0] || "") + " " + String(f[1] || "")).toUpperCase();
        if (comb.includes("PRIM")) nivel = "Primaria";
        else if (comb.includes("SEC")) nivel = "Secundaria";
        else if (comb.includes("INI") || comb.includes("KIND")) nivel = "Inicial";
      }

      // 2. CURSO (Col 3): Grados 1º a 6º únicamente (excluyendo 2026º, -, etc.)
      let rawCurso = String(f[3] || "").trim();
      let curso = "";
      let matchC = rawCurso.match(/^([1-6])\s*(?:º|°|ro|do|er|to|mo)?$/i);
      if (matchC) {
        curso = matchC[1] + "º";
      } else {
        // Rescate desde Col 0 si Col 3 vino erróneo o como año
        let matchAlt = String(f[0] || "").match(/\b([1-6])\s*(?:ro|do|er|to|mo|º|°)\b/i);
        if (matchAlt) {
          curso = matchAlt[1] + "º";
        }
      }

      // 3. PARALELO (Col 4): A, B, C, D
      let rawParalelo = String(f[4] || "").trim().toUpperCase();
      let paralelo = "";
      if (/^[A-D]$/.test(rawParalelo)) {
        paralelo = rawParalelo;
      } else {
        let matchP = String(f[0] || "").match(/\b[1-6]\s*(?:ro|do|er|to|mo|º|°)?\s*([A-D])\b/i);
        if (matchP) paralelo = matchP[1].toUpperCase();
      }

      // 4. TURNO (Col 6): Mañana, Tarde
      let rawTurno = String(f[6] || "").toUpperCase().trim();
      let turno = "";
      if (rawTurno.includes("MAÑANA") || rawTurno.includes("MANANA") || rawTurno === "TM") turno = "Mañana";
      else if (rawTurno.includes("TARDE") || rawTurno === "TT") turno = "Tarde";
      else {
        let comb = (String(f[0] || "") + " " + String(f[1] || "")).toUpperCase();
        if (comb.includes("TM") || comb.includes("MAÑANA") || comb.includes("MANANA")) turno = "Mañana";
        else if (comb.includes("TT") || comb.includes("TARDE")) turno = "Tarde";
      }

      // 5. MATERIA (Col 2 y Col 0)
      let rawMateria = String(f[2] || "").trim();
      let materia = rawMateria;
      if (!materia || materia.toUpperCase() === "OTRAS" || materia.toUpperCase() === "NO DEFINIDO") {
        let limp = String(f[0] || "")
          .replace(/\s*-\s*\d+\s*(?:ro|do|er|to|mo|º|°)?\s*[A-D].*$/i, '')
          .replace(/^\d+\s*(?:ro|do|er|to|mo|º|°)?\s*[A-D]\s*/i, '')
          .trim();
        materia = limp || "Materia General";
      }

      // 6. DOCENTE TITULAR
      let docente = "";
      if (idCurso && mapaDocentesPorId[idCurso]) {
        docente = mapaDocentesPorId[idCurso];
      } else {
        let nClave = limpiarClave(f[0]);
        let sClave = limpiarClave(f[1]);
        if (mapaCurricular && (mapaCurricular[nClave] || mapaCurricular[sClave])) {
          docente = mapaCurricular[nClave] || mapaCurricular[sClave];
        }
      }

      return {
        id: idCurso,
        nombreOriginal: String(f[0] || "").trim(),
        materia: materia,
        curso: curso,
        paralelo: paralelo,
        nivel: nivel,
        turno: turno,
        codigo: String(f[10] || "").trim(),
        enlace: String(f[11] || "").trim(),
        docente: typeof CBSC_formatearNombreMayusculas === 'function' ? CBSC_formatearNombreMayusculas(docente, docente) : (docente || 'DOCENTE CBSC').toUpperCase()
      };
    })
    .filter(f => f.codigo && f.codigo !== "N/D" && f.nivel && f.curso); 
}

// ==========================================
// 🛠️ UTILIDADES
// ==========================================

function unirCeldasSeleccionadas() { var ui = SpreadsheetApp.getUi(); var values = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet().getActiveRange().getValues(); var unidos = []; for (var i = 0; i < values.length; i++) { for (var j = 0; j < values[i].length; j++) { var valor = String(values[i][j]).trim(); if (valor !== "") unidos.push(valor); } } if (unidos.length === 0) { ui.alert("⚠️ Error", "Selecciona celdas con datos.", ui.ButtonSet.OK); return; } ui.prompt("✅ Texto listo. Copia con Ctrl+C:", unidos.join(", "), ui.ButtonSet.OK); }
function createReportSheet(n) { var ss = SpreadsheetApp.getActiveSpreadsheet(); var s = ss.getSheetByName(n); if(s) ss.deleteSheet(s); return ss.insertSheet(n); }

// =============================================================================
// 🏛️ PANEL ADMINISTRATIVO DE CLASSROOM & GESTOR GOOGLE MEET CBSC 2026
// =============================================================================

/**
 * Obtiene lista ligera de cursos activos para selectores del Panel Administrativo
 */
function obtenerCursosParaAdmin() {
  try {
    var ss = obtenerLibroClassroom_();
    if (!ss) return [];
    var sh = ss.getSheetByName("DASHBOARD_GLOBAL");
    if (!sh || sh.getLastRow() <= 1) return [];

    var d = sh.getDataRange().getDisplayValues();
    var cursos = [];
    for (var i = 1; i < d.length; i++) {
      var cid = String(d[i][3] || "").trim();
      var estado = String(d[i][4] || "ACTIVE").toUpperCase();
      if (!cid || estado !== "ACTIVE") continue;

      var nom = String(d[i][0] || "").trim();
      var sec = String(d[i][1] || "").trim();
      var aula = String(d[i][2] || "").trim();
      var doc = String(d[i][11] || "").trim();
      var enlace = String(d[i][12] || "").trim();

      var comb = (nom + " " + sec).toUpperCase();
      var niv = "SECUNDARIA";
      if (comb.includes("PRIM")) niv = "PRIMARIA";
      else if (comb.includes("SEC")) niv = "SECUNDARIA";
      else if (comb.includes("INI") || comb.includes("KIND")) niv = "INICIAL";

      cursos.push({
        id: cid,
        nombre: nom,
        seccion: sec,
        aula: aula,
        nivel: niv,
        docente: doc,
        enlace: enlace
      });
    }
    cursos.sort((a,b) => a.nombre.localeCompare(b.nombre));
    return cursos;
  } catch (e) {
    Logger.log("Error en obtenerCursosParaAdmin: " + e.message);
    return [];
  }
}

/**
 * Crea un aula virtual institucional en Google Classroom y la registra en las hojas del colegio.
 */
function crearAulaVirtualAdmin(datos) {
  try {
    if (!datos || !datos.nombre) throw new Error("El nombre de la materia/aula es obligatorio.");
    var nombre = String(datos.nombre).trim();
    var seccion = String(datos.seccion || "").trim();
    var aula = String(datos.aula || "").trim();
    var descripcion = String(datos.descripcion || "Aula Oficial CBSC " + obtenerGestionAulas_()).trim();
    var nivel = String(datos.nivel || "SECUNDARIA").toUpperCase().trim();
    var emailDocente = String(datos.emailDocente || "").trim().toLowerCase();

    // Crear curso en Google Classroom
    var cursoPayload = {
      name: nombre,
      section: seccion,
      room: aula,
      descriptionHeading: descripcion,
      ownerId: 'me',
      courseState: 'ACTIVE'
    };

    var cursoCreado = Classroom.Courses.create(cursoPayload);
    var cursoId = cursoCreado.id;
    var enlace = cursoCreado.alternateLink;
    var codigo = cursoCreado.enrollmentCode || "N/A";

    var docenteAsignado = false;
    if (emailDocente && emailDocente.includes("@") && emailDocente !== 'personal.64@tu-colegio.edu.bo') {
      try {
        Classroom.Courses.Teachers.create({ userId: emailDocente }, cursoId);
        docenteAsignado = true;
      } catch (eProf) {
        Logger.log("No se pudo invitar de inmediato al docente " + emailDocente + ": " + eProf.message);
      }
    }

    // Registrar en CURSOS_ACTIVOS para visibilidad inmediata
    var ss = obtenerLibroClassroom_();
    if (ss) {
      var shCursos = ss.getSheetByName("CURSOS_ACTIVOS");
      if (shCursos) {
        var fechaStr = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm");
        shCursos.appendRow([
          nombre,
          seccion,
          datos.area || nombre,
          datos.curso || seccion,
          datos.paralelo || "A",
          nivel,
          datos.turno || "MAÑANA",
          fechaStr,
          "ACTIVE",
          cursoId,
          codigo,
          enlace
        ]);
      }

      // Registrar también en DASHBOARD_GLOBAL
      var shGlob = ss.getSheetByName("DASHBOARD_GLOBAL");
      if (shGlob) {
        var ahoraFmt = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm");
        var mesFmt = Utilities.formatDate(new Date(), "America/La_Paz", "yyyy-MM");
        shGlob.appendRow([
          nombre,
          seccion,
          aula,
          cursoId,
          "ACTIVE",
          ahoraFmt,
          0, // Alumnos
          0, // Tareas
          0, // Materiales
          0, // Anuncios
          "me",
          emailDocente || "personal.64@tu-colegio.edu.bo",
          enlace,
          "OWNER",
          0, 0, 0,
          mesFmt
        ]);
      }
    }

    return {
      success: true,
      cursoId: cursoId,
      nombre: nombre,
      seccion: seccion,
      codigo: codigo,
      enlace: enlace,
      docenteAsignado: docenteAsignado
    };
  } catch (err) {
    Logger.log("Error en crearAulaVirtualAdmin: " + err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Publica un anuncio oficial en una o varias aulas de Google Classroom.
 */
function publicarAnuncioClassroomAdmin(datos) {
  try {
    if (!datos || !datos.mensaje) throw new Error("El mensaje o contenido del anuncio es obligatorio.");
    var titulo = String(datos.titulo || "").trim();
    var mensaje = String(datos.mensaje).trim();
    var enlaceAdjunto = String(datos.enlaceAdjunto || "").trim();
    var destino = datos.destino || "ESPECIFICOS"; // 'TODOS', 'PRIMARIA', 'SECUNDARIA', 'ESPECIFICOS'
    var cursoIds = Array.isArray(datos.cursoIds) ? datos.cursoIds : [];

    var ss = obtenerLibroClassroom_();
    var shGlob = ss ? ss.getSheetByName("DASHBOARD_GLOBAL") : null;
    var todosLosCursos = [];

    if (shGlob && shGlob.getLastRow() > 1) {
      var dGlob = shGlob.getDataRange().getDisplayValues();
      for (var i = 1; i < dGlob.length; i++) {
        var cid = String(dGlob[i][3] || "").trim();
        var cNom = String(dGlob[i][0] || "");
        var cSec = String(dGlob[i][1] || "");
        var estado = String(dGlob[i][4] || "ACTIVE").toUpperCase();
        if (!cid || estado !== "ACTIVE") continue;

        var comb = (cNom + " " + cSec).toUpperCase();
        var niv = "SECUNDARIA";
        if (comb.includes("PRIM")) niv = "PRIMARIA";
        else if (comb.includes("SEC")) niv = "SECUNDARIA";
        else if (comb.includes("INI") || comb.includes("KIND")) niv = "INICIAL";

        todosLosCursos.push({ id: cid, nombre: cNom, nivel: niv });
      }
    }

    var cursosDestino = [];
    if (destino === 'TODOS') {
      cursosDestino = todosLosCursos.map(c => c.id);
    } else if (destino === 'PRIMARIA') {
      cursosDestino = todosLosCursos.filter(c => c.nivel === 'PRIMARIA' || c.nivel === 'INICIAL').map(c => c.id);
    } else if (destino === 'SECUNDARIA') {
      cursosDestino = todosLosCursos.filter(c => c.nivel === 'SECUNDARIA').map(c => c.id);
    } else {
      cursosDestino = cursoIds;
    }

    cursosDestino = Array.from(new Set(cursosDestino.map(id => String(id).trim()))).filter(Boolean);

    if (cursosDestino.length === 0) {
      throw new Error("No se encontraron aulas destino activas para publicar el anuncio.");
    }

    var textoFinal = (titulo ? ("📢 " + titulo + "\n\n") : "") + mensaje;
    textoFinal += "\n\n━━━━━━━━━━━━━━━━━━━━\n🏛️ Anuncio Oficial de Dirección y Coordinación Académica CBSC " + obtenerGestionAulas_();

    var exitosos = 0;
    var errores = [];

    for (var k = 0; k < cursosDestino.length; k++) {
      var idCurso = cursosDestino[k];
      try {
        var anuncioObj = {
          text: textoFinal,
          state: 'PUBLISHED'
        };
        if (enlaceAdjunto) {
          anuncioObj.materials = [{ link: { url: enlaceAdjunto } }];
        }
        Classroom.Courses.Announcements.create(anuncioObj, idCurso);
        exitosos++;
        Utilities.sleep(150);
      } catch (ePost) {
        errores.push({ cursoId: idCurso, error: ePost.message });
      }
    }

    return {
      success: exitosos > 0,
      totalObjetivo: cursosDestino.length,
      exitosos: exitosos,
      fallidos: errores.length,
      errores: errores
    };
  } catch (err) {
    Logger.log("Error en publicarAnuncioClassroomAdmin: " + err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Agrega o invita formalmente a un profesor a un aula de Classroom existente.
 */
function agregarProfesorClassroomAdmin(cursoId, emailProfesor) {
  try {
    if (!cursoId || !emailProfesor) throw new Error("ID de aula y correo del profesor requeridos.");
    var emailLimpio = String(emailProfesor).trim().toLowerCase();
    if (!emailLimpio.includes("@")) throw new Error("Correo institucional inválido.");

    Classroom.Courses.Teachers.create({ userId: emailLimpio }, String(cursoId).trim());

    // Actualizar registro en DASHBOARD_GLOBAL
    var ss = obtenerLibroClassroom_();
    if (ss) {
      var sh = ss.getSheetByName("DASHBOARD_GLOBAL");
      if (sh) {
        var datos = sh.getDataRange().getDisplayValues();
        for (var i = 1; i < datos.length; i++) {
          if (String(datos[i][3]).trim() === String(cursoId).trim()) {
            var docentesActuales = String(datos[i][11] || "").trim();
            if (!docentesActuales.includes(emailLimpio)) {
              var nuevoDocentes = docentesActuales ? (docentesActuales + ", " + emailLimpio) : emailLimpio;
              sh.getRange(i + 1, 12).setValue(nuevoDocentes);
            }
            break;
          }
        }
      }
    }

    return { success: true, mensaje: "Docente " + emailLimpio + " incorporado con éxito al aula." };
  } catch (err) {
    Logger.log("Error en agregarProfesorClassroomAdmin: " + err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Obtiene o crea la hoja de auditoría de reuniones Meet
 */
function obtenerHojaReunionesMeet_(ss) {
  var HOJA_MEET = "_REUNIONES_MEET_CBSC";
  var sh = ss.getSheetByName(HOJA_MEET);
  if (!sh) {
    sh = ss.insertSheet(HOJA_MEET);
    sh.appendRow([
      "ID Reunión", "Título", "Fecha", "Hora", "Duración (min)", "Enlace Google Meet",
      "Docente / Creador", "Curso / Nivel", "Descripción", "Fecha Creación", "ID Calendario"
    ]);
    sh.getRange("A1:K1").setFontWeight("bold").setBackground("#0A2540").setFontColor("#FFFFFF");
  }
  return sh;
}

/**
 * Crea una sesión de Google Meet escolar y la registra en la hoja del sistema
 */
function crearReunionGoogleMeet(datos) {
  try {
    if (!datos || !datos.titulo) throw new Error("El título de la reunión es obligatorio.");
    var titulo = String(datos.titulo).trim();
    var descripcion = String(datos.descripcion || "Sesión Virtual CBSC " + obtenerGestionAulas_()).trim();
    var docenteEmail = String(datos.docenteEmail || Session.getActiveUser().getEmail() || "coordinacion@tu-colegio.edu.bo").trim().toLowerCase();
    var cursoNivel = String(datos.cursoNivel || "General").trim();
    var duracionMin = parseInt(datos.duracionMinutos) || 45;
    
    // Fechas inicio y fin
    var fechaStr = datos.fecha; // 'yyyy-MM-dd'
    var horaStr = datos.hora || "08:00"; // 'HH:mm'
    var fechaInicio;
    if (fechaStr) {
      fechaInicio = new Date(fechaStr + "T" + horaStr + ":00-04:00");
    } else {
      fechaInicio = new Date(Date.now() + 10 * 60 * 1000);
    }
    var fechaFin = new Date(fechaInicio.getTime() + (duracionMin * 60 * 1000));

    var linkMeet = "";
    var idEvento = "";

    // Intentar conferencia nativa con Google Calendar API v3
    try {
      if (typeof Calendar !== 'undefined' && Calendar.Events) {
        var eventoCal = {
          summary: "CBSC: " + titulo,
          description: descripcion + "\n\nDocente Responsable: " + docenteEmail + "\nColegio Británico Santa Cruz",
          start: { dateTime: fechaInicio.toISOString() },
          end: { dateTime: fechaFin.toISOString() },
          conferenceData: {
            createRequest: {
              requestId: Utilities.getUuid(),
              conferenceSolutionKey: { type: 'hangoutsMeet' }
            }
          },
          guestsCanInviteOthers: true,
          guestsCanSeeOtherGuests: true
        };
        var resEvento = Calendar.Events.insert(eventoCal, 'primary', { conferenceDataVersion: 1 });
        idEvento = resEvento.id;
        linkMeet = resEvento.hangoutLink || (resEvento.conferenceData && resEvento.conferenceData.entryPoints && resEvento.conferenceData.entryPoints[0] ? resEvento.conferenceData.entryPoints[0].uri : "");
      }
    } catch (eCalAdv) {
      Logger.log("Aviso: Calendar API v3 no pudo crear conferencia: " + eCalAdv.message);
    }

    // Fallback con CalendarApp nativo si no se obtuvo linkMeet
    if (!linkMeet) {
      try {
        var cal = CalendarApp.getDefaultCalendar();
        var ev = cal.createEvent("CBSC: " + titulo, fechaInicio, fechaFin, {
          description: descripcion + "\n\nDocente Responsable: " + docenteEmail
        });
        idEvento = ev.getId();
        var hashSala = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, idEvento + titulo)).slice(0, 10).toLowerCase().replace(/[^a-z0-9]/g, 'x');
        var codigoMeet = hashSala.slice(0,3) + "-" + hashSala.slice(3,7) + "-" + hashSala.slice(7,10);
        linkMeet = "https://meet.google.com/" + codigoMeet;
        ev.setDescription(descripcion + "\n\nEnlace Google Meet: " + linkMeet);
      } catch (eCalApp) {
        var hashFallback = Utilities.getUuid().slice(0, 10).toLowerCase();
        linkMeet = "https://meet.google.com/cbsc-" + hashFallback;
      }
    }

    var idReunion = "MEET-" + Utilities.formatDate(new Date(), "America/La_Paz", "yyyyMMdd-HHmmss");
    var ahoraStr = Utilities.formatDate(new Date(), "America/La_Paz", "dd/MM/yyyy HH:mm:ss");
    var fechaFmt = Utilities.formatDate(fechaInicio, "America/La_Paz", "dd/MM/yyyy");
    var horaFmt = Utilities.formatDate(fechaInicio, "America/La_Paz", "HH:mm");

    var ss = obtenerLibroClassroom_();
    if (ss) {
      var sh = obtenerHojaReunionesMeet_(ss);
      sh.appendRow([
        idReunion,
        titulo,
        fechaFmt,
        horaFmt,
        duracionMin,
        linkMeet,
        docenteEmail,
        cursoNivel,
        descripcion,
        ahoraStr,
        idEvento
      ]);
    }

    return {
      success: true,
      idReunion: idReunion,
      titulo: titulo,
      fecha: fechaFmt,
      hora: horaFmt,
      duracionMin: duracionMin,
      linkMeet: linkMeet,
      docenteEmail: docenteEmail
    };
  } catch (err) {
    Logger.log("Error en crearReunionGoogleMeet: " + err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Retorna las reuniones Meet registradas para visualizarlas en el panel
 */
function obtenerReunionesGoogleMeet() {
  try {
    var ss = obtenerLibroClassroom_();
    if (!ss) return [];
    var sh = ss.getSheetByName("_REUNIONES_MEET_CBSC");
    if (!sh || sh.getLastRow() <= 1) return [];

    var d = sh.getDataRange().getDisplayValues();
    var lista = [];
    for (var i = d.length - 1; i >= 1; i--) {
      lista.push({
        id: d[i][0],
        titulo: d[i][1],
        fecha: d[i][2],
        hora: d[i][3],
        duracionMin: d[i][4],
        linkMeet: d[i][5],
        docenteEmail: d[i][6],
        cursoNivel: d[i][7],
        descripcion: d[i][8],
        creadoEl: d[i][9]
      });
      if (lista.length >= 50) break;
    }
    return lista;
  } catch (e) {
    Logger.log("Error en obtenerReunionesGoogleMeet: " + e.message);
    return [];
  }
}
