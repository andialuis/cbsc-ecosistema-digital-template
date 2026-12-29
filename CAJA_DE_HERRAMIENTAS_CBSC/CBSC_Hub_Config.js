/**
 * ===================================================================
 * 🏛️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE: Santa Cruz de la Sierra, Bolivia
 * ===================================================================
 * ARCHIVO: CBSC_Hub_Config.js
 * MÓDULO: Caja de Herramientas de Gestión Educativa — Catálogo Maestro
 * ===================================================================
 * DESCRIPCIÓN:
 * Este archivo contiene la configuración maestra institucional para todo
 * el ecosistema del Colegio Británico Santa Cruz. Define los parámetros
 * corporativos de la sede en Santa Cruz de la Sierra, la zona horaria
 * oficial (Hora de Bolivia / Santa Cruz UTC-4), las categorías del portal
 * y el catálogo oficial de las 16 herramientas institucionales.
 * 
 * CONTROL DE PRECEDENCIA (OVERRIDE):
 * Las URLs y parámetros definidos en este archivo actúan como valores de
 * fábrica (fallback). Cuando el Super Administrador edita una URL o ajuste
 * desde la Web App, dichos cambios se almacenan en ScriptProperties de Google
 * Apps Script y adquieren prioridad automática e inmediata sin modificar
 * este archivo.
 * ===================================================================
 */

/**
 * Objeto global de configuración institucional CBSC.
 * Accesible desde cualquier script del proyecto.
 */
var CBSC_CONFIG = {
  // Metadatos oficiales de la institución educativa en Santa Cruz de la Sierra
  INSTITUCION: {
    nombre: "Colegio Británico Santa Cruz",
    sigla: "CBSC",
    subtitulo: "Caja de Herramientas de Gestión Educativa",
    ciudadSede: "Santa Cruz de la Sierra",
    departamento: "Santa Cruz",
    pais: "Bolivia",
    lema: "Excelencia académica con tradición e innovación",
    añoLectivo: (typeof CBSC_ObtenerGestionActiva === "function" ? CBSC_ObtenerGestionActiva() : "2027"),
    zonaHoraria: "America/La_Paz", // IANA oficial para Bolivia (UTC-4)
    zonaHorariaEtiqueta: "Hora Oficial de Santa Cruz de la Sierra (UTC-4)",
    colores: {
      navy: "#0A2540",        // Azul marino institucional primario
      navyLight: "#16385C",   // Gradiente superior de cabeceras
      navyDark: "#06182B",    // Paneles de alta seguridad y pie de página
      gold: "#D4AF37",        // Dorado de honor y acentos destacados
      goldHover: "#B89726",   // Hover dorado
      blue: "#0070F3",        // Azul de enlaces y chips interactivos
      bg: "#F8FAFC"           // Fondo slate claro de alta legibilidad
    }
  },

  // Categorías transversales para navegación y filtrado en el Hub
  CATEGORIAS: [
    { id: "todas", nombre: "Todas las Aplicaciones", icono: "table-cells-large" },
    { id: "asistencias_aula", nombre: "Asistencias y Aula", icono: "calendar-check" },
    { id: "gestion_documental", nombre: "Documentos y Circulares ISO", icono: "file-signature" },
    { id: "convivencia_salud", nombre: "Convivencia y Bienestar Escolar", icono: "shield-heart" },
    { id: "trazabilidad_padron", nombre: "Padrón y Trazabilidad Estudiantil", icono: "users" },
    { id: "campus_recursos", nombre: "Campus, Portería y Tecnología", icono: "school" },
    { id: "gobernanza_admin", nombre: "Gobernanza y Super Admin", icono: "crown" }
  ],

  // Catálogo Oficial de los 22 Módulos del Ecosistema CBSC 2026
  CATALOGO: [
    // -------------------------------------------------------------
    // 1. GOBERNANZA & CONTROL MAESTRO (SUPER ADMIN)
    // -------------------------------------------------------------
    {
      id: "consola_super_admin",
      nombre: "Consola Super Administrador CBSC",
      categoria: "gobernanza_admin",
      categoriaNombre: "Gobernanza y Super Admin",
      descripcion: "Panel de control maestro para gestionar usuarios @tu-colegio.edu.bo, roles, interruptores de apps (toggles ON/OFF), organizador de carpetas Drive y pestañas de hojas maestras, y auditoría continua.",
      icono: "crown",
      badge: "Super Admin",
      badgeColor: "#DC2626",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "usuarios",
          etiqueta: "Usuarios & Roles",
          icono: "fa-users-gear",
          parametro: "?view=usuarios",
          descripcion: "Administración de cuentas y perfiles de acceso"
        },
        {
          id: "toggles",
          etiqueta: "Interruptores Apps",
          icono: "fa-toggle-on",
          parametro: "?view=apps",
          descripcion: "Activar o pausar herramientas institucionales"
        },
        {
          id: "salud_drive",
          etiqueta: "Ordenar Drive & Hojas",
          icono: "fa-folder-tree",
          parametro: "?view=salud",
          descripcion: "Organizador maestro de carpetas Drive y pestañas de Google Sheets"
        },
        {
          id: "auditoria",
          etiqueta: "Logs de Auditoría",
          icono: "fa-clock-rotate-left",
          parametro: "?view=logs",
          descripcion: "Historial de accesos y cambios del sistema"
        }
      ]
    },

    // -------------------------------------------------------------
    // 2. PADRÓN CENTRAL & DATOS MAESTROS (SINGLE SOURCE OF TRUTH)
    // -------------------------------------------------------------
    {
      id: "padron_estudiantes",
      nombre: "Gestor de Padrón y Novedades de Matrícula (Lista en la Nube)",
      categoria: "trazabilidad_padron",
      categoriaNombre: "Padrón y Trazabilidad Estudiantil",
      descripcion: "Gestión oficial de nóminas, cambios de paralelo, retiros y novedades de matrícula con respaldo legal.",
      icono: "users",
      badge: "En Producción",
      badgeColor: "#0D9488",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      spreadsheetId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DIRECTIVOS", "SECRETARIA"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "nomina",
          etiqueta: "Nómina Completa",
          icono: "fa-list-ol",
          parametro: "?view=nomina",
          descripcion: "Consultar nómina oficial de estudiantes"
        },
        {
          id: "cambios",
          etiqueta: "Cambios de Paralelo",
          icono: "fa-shuffle",
          parametro: "?view=cambios",
          descripcion: "Gestionar movilidad ordenada entre paralelos"
        },
        {
          id: "novedades",
          etiqueta: "Novedades de Matrícula",
          icono: "fa-user-pen",
          parametro: "?view=novedades",
          descripcion: "Actualización de matrícula y registro de retiros"
        }
      ]
    },
    {
      id: "padron_estudiantes_hoja",
      nombre: "Hoja de Cálculo Directa del Padrón Central",
      categoria: "trazabilidad_padron",
      categoriaNombre: "Padrón y Trazabilidad Estudiantil",
      descripcion: "Acceso directo a la hoja de cálculo Google Sheets maestra del Padrón Central CBSC.",
      icono: "table",
      badge: "Hoja Maestra",
      badgeColor: "#0070F3",
      tipo: "spreadsheet",
      scriptId: "",
      spreadsheetId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://docs.google.com/spreadsheets/d/TU_GOOGLE_ID_AQUI/edit?gid=161399527#gid=161399527",
      roles: ["SUPER_ADMIN", "DIRECTIVOS", "SECRETARIA"],
      permiteEmbebido: false,
      subacciones: [
        {
          id: "hoja_primaria",
          etiqueta: "Primaria",
          icono: "fa-sheet-plastic",
          parametro: "#gid=161399527",
          descripcion: "Padrón oficial Primaria"
        },
        {
          id: "hoja_secundaria",
          etiqueta: "Secundaria",
          icono: "fa-sheet-plastic",
          parametro: "#gid=0",
          descripcion: "Padrón oficial Secundaria"
        },
        {
          id: "hoja_inicial",
          etiqueta: "Nivel Inicial",
          icono: "fa-shapes",
          parametro: "#gid=161399527",
          descripcion: "Padrón oficial Nivel Inicial"
        }
      ]
    },

    // -------------------------------------------------------------
    // 3. SOCIOMETRÍA ARS & CONVIVENCIA ESCOLAR (GEMINI API)
    // -------------------------------------------------------------
    {
      id: "app_sociogramas",
      nombre: "App de Sociogramas y Convivencia Escolar ARS",
      categoria: "convivencia_salud",
      categoriaNombre: "Convivencia y Bienestar Escolar",
      descripcion: "Motor de análisis de redes sociales en aula, dianas concéntricas SVG, sociomatrices de tarea/social, detección de aislamiento y diagnósticos cognitivos asistidos por Google Gemini API.",
      icono: "handshake",
      badge: "En Producción",
      badgeColor: "#0D9488",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "PSICOLOGIA", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "cuestionarios",
          etiqueta: "Cuestionario Aula",
          icono: "fa-clipboard-question",
          parametro: "?etapa=1",
          descripcion: "Captura de respuestas sociométricas"
        },
        {
          id: "dianas",
          etiqueta: "Dianas & Grafos",
          icono: "fa-bullseye",
          parametro: "?etapa=2",
          descripcion: "Visualización ARS de cohesión y aislamiento"
        },
        {
          id: "diagnostico",
          etiqueta: "Diagnóstico Gemini IA",
          icono: "fa-brain",
          parametro: "?etapa=3",
          descripcion: "Informe psicopedagógico generado por IA"
        }
      ]
    },

    // -------------------------------------------------------------
    // 4. SISTEMA DE ADMISIONES CBSC
    // -------------------------------------------------------------
    {
      id: "app_admisiones",
      nombre: "App de Admisiones CBSC (Proceso 2027)",
      categoria: "campus_recursos",
      categoriaNombre: "Campus, Portería y Tecnología",
      descripcion: "Plataforma integral para gestión de nuevos postulantes, agenda digital de entrevistas con familias, fichas psicopedagógicas por rol y visor de informes oficiales en PDF.",
      icono: "address-card",
      badge: "En Producción",
      badgeColor: "#D4AF37",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "ADMISIONES", "DIRECTIVOS", "SECRETARIA"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "postulante",
          etiqueta: "Nuevo Postulante",
          icono: "fa-user-plus",
          parametro: "?page=registro",
          descripcion: "Formulario de postulación y registro familiar"
        },
        {
          id: "seguimiento",
          etiqueta: "Embudo de Admisión",
          icono: "fa-bars-progress",
          parametro: "?page=seguimiento",
          descripcion: "Estado de entrevistas y evaluaciones"
        },
        {
          id: "metricas",
          etiqueta: "Reportes & Cupos",
          icono: "fa-chart-pie",
          parametro: "?page=reportes",
          descripcion: "Métricas de cupos y consolidado 2027"
        }
      ]
    },

    // -------------------------------------------------------------
    // 5. ASISTENCIA MÓVIL DOCENTE EN AULA
    // -------------------------------------------------------------
    {
      id: "asistencia_movil",
      nombre: "App de Asistencia Móvil Docente",
      categoria: "asistencias_aula",
      categoriaNombre: "Asistencias y Aula",
      descripcion: "Pase de lista diario ágil y en tiempo real, optimizado para smartphones y tablets de profesores en el aula de clases.",
      icono: "mobile-screen-button",
      badge: "En Producción",
      badgeColor: "#10B981",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DOCENTES", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "pase_lista",
          etiqueta: "Llamar Asistencia",
          icono: "fa-clipboard-user",
          parametro: "?action=tomar",
          descripcion: "Pase de lista táctil en el aula"
        },
        {
          id: "historial_aula",
          etiqueta: "Historial de Clases",
          icono: "fa-clock",
          parametro: "?action=historial",
          descripcion: "Ver clases y asistencias previas"
        },
        {
          id: "resumen_curso",
          etiqueta: "Resumen de Curso",
          icono: "fa-chart-simple",
          parametro: "?action=resumen",
          descripcion: "Porcentajes de puntualidad y faltas"
        }
      ]
    },

    // -------------------------------------------------------------
    // 6. ASISTENCIAS PRIMARIA TURNO MAÑANA (TM)
    // -------------------------------------------------------------
    {
      id: "asistencia_primaria_tm",
      nombre: "App de Asistencias Primaria Turno Mañana (TM)",
      categoria: "asistencias_aula",
      categoriaNombre: "Asistencias y Aula",
      descripcion: "Panel de control directivo, justificaciones, atrasos y reportería matutina de asistencia para el nivel primario.",
      icono: "sun",
      badge: "En Producción",
      badgeColor: "#F59E0B",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DOCENTES", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "asistencia_hoy_ptm",
          etiqueta: "Llamar Asistencia TM",
          icono: "fa-check-double",
          parametro: "?turno=TM",
          descripcion: "Control matutino de Primaria"
        },
        {
          id: "reporte_diario_ptm",
          etiqueta: "Reporte Matutino",
          icono: "fa-file-lines",
          parametro: "?view=reporte",
          descripcion: "Consolidado de faltas y atrasos"
        },
        {
          id: "justificaciones_ptm",
          etiqueta: "Justificaciones & Licencias",
          icono: "fa-envelope-open-text",
          parametro: "?view=justificaciones",
          descripcion: "Registro y control de licencias justificadas"
        }
      ]
    },

    // -------------------------------------------------------------
    // 7. ASISTENCIAS PRIMARIA E INICIAL TURNO TARDE (TT)
    // -------------------------------------------------------------
    {
      id: "asistencia_primaria_tt",
      nombre: "App de Asistencias Primaria e Inicial Turno Tarde (TT)",
      categoria: "asistencias_aula",
      categoriaNombre: "Asistencias y Aula",
      descripcion: "Panel consolidado de métricas de asistencia, control de puntualidad y ausentismo vespertino para Inicial y Primaria.",
      icono: "cloud-sun",
      badge: "En Producción",
      badgeColor: "#EA580C",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DOCENTES", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "asistencia_hoy_ptt",
          etiqueta: "Llamar Asistencia TT",
          icono: "fa-check-double",
          parametro: "?turno=TT",
          descripcion: "Control vespertino de Inicial y Primaria"
        },
        {
          id: "reporte_diario_ptt",
          etiqueta: "Reporte Vespertino",
          icono: "fa-file-lines",
          parametro: "?view=reporte",
          descripcion: "Consolidado de faltas y atrasos"
        },
        {
          id: "justificaciones_ptt",
          etiqueta: "Justificaciones & Licencias",
          icono: "fa-envelope-open-text",
          parametro: "?view=justificaciones",
          descripcion: "Registro y control de licencias justificadas"
        }
      ]
    },

    // -------------------------------------------------------------
    // 8. ASISTENCIAS SECUNDARIA TURNO MAÑANA (TM)
    // -------------------------------------------------------------
    {
      id: "asistencia_secundaria_tm",
      nombre: "App de Asistencias Secundaria Turno Mañana (TM)",
      categoria: "asistencias_aula",
      categoriaNombre: "Asistencias y Aula",
      descripcion: "Seguimiento de puntualidad matutina, control de faltas justificadas y reportería analítica de secundaria.",
      icono: "clock",
      badge: "En Producción",
      badgeColor: "#0284C7",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DOCENTES", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "asistencia_hoy_stm",
          etiqueta: "Llamar Asistencia TM",
          icono: "fa-check-double",
          parametro: "?turno=TM",
          descripcion: "Control matutino de Secundaria"
        },
        {
          id: "reporte_diario_stm",
          etiqueta: "Reporte Matutino",
          icono: "fa-file-lines",
          parametro: "?view=reporte",
          descripcion: "Consolidado de faltas y atrasos"
        },
        {
          id: "justificaciones_stm",
          etiqueta: "Justificaciones & Licencias",
          icono: "fa-envelope-open-text",
          parametro: "?view=justificaciones",
          descripcion: "Registro y control de licencias justificadas"
        }
      ]
    },

    // -------------------------------------------------------------
    // 9. ASISTENCIAS SECUNDARIA TURNO TARDE (TT)
    // -------------------------------------------------------------
    {
      id: "asistencia_secundaria_tt",
      nombre: "App de Asistencias Secundaria Turno Tarde (TT)",
      categoria: "asistencias_aula",
      categoriaNombre: "Asistencias y Aula",
      descripcion: "Monitoreo pedagógico vespertino, control de asistencia por materia, atrasos y alertas formativas para secundaria.",
      icono: "moon",
      badge: "En Producción",
      badgeColor: "#6366F1",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DOCENTES", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "asistencia_hoy_stt",
          etiqueta: "Llamar Asistencia TT",
          icono: "fa-check-double",
          parametro: "?turno=TT",
          descripcion: "Control vespertino de Secundaria"
        },
        {
          id: "reporte_diario_stt",
          etiqueta: "Reporte Vespertino",
          icono: "fa-file-lines",
          parametro: "?view=reporte",
          descripcion: "Consolidado de faltas y atrasos"
        },
        {
          id: "justificaciones_stt",
          etiqueta: "Justificaciones & Licencias",
          icono: "fa-envelope-open-text",
          parametro: "?view=justificaciones",
          descripcion: "Registro y control de licencias justificadas"
        }
      ]
    },

    // -------------------------------------------------------------
    // 10. PASE DE PASILLO DIGITAL (TEMPORIZADOR Y CIRCULACIÓN)
    // -------------------------------------------------------------
    {
      id: "pase_pasillo",
      nombre: "Pase de Pasillo Digital (CBSC Digital Hall Pass)",
      categoria: "asistencias_aula",
      categoriaNombre: "Asistencias y Aula",
      descripcion: "Gestión ágil de circulación escolar, permisos transitorios de aula y cuidado del tiempo pedagógico.",
      icono: "person-walking-arrow-right",
      badge: "En Producción",
      badgeColor: "#8B5CF6",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DOCENTES", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "emitir_pase",
          etiqueta: "Emitir Pase",
          icono: "fa-person-walking-arrow-right",
          parametro: "?page=emitir",
          descripcion: "Autorizar circulación con temporizador de 7 min"
        },
        {
          id: "radar_pasillo",
          etiqueta: "Radar en Vivo",
          icono: "fa-users-line",
          parametro: "?page=activos",
          descripcion: "Estudiantes en circulación supervisada fuera del aula"
        },
        {
          id: "historial_pases",
          etiqueta: "Historial de Tránsito",
          icono: "fa-clock-rotate-left",
          parametro: "?page=historial",
          descripcion: "Registro de circulación y tiempos de retorno"
        }
      ]
    },

    // -------------------------------------------------------------
    // 11. TRAZABILIDAD NIVEL INICIAL
    // -------------------------------------------------------------
    {
      id: "trazabilidad_inicial",
      nombre: "Sistema de Trazabilidad Nivel Inicial",
      categoria: "trazabilidad_padron",
      categoriaNombre: "Padrón y Trazabilidad Estudiantil",
      descripcion: "Tablero de analíticas formativas de primera infancia, informes puente, libretas cualitativas y seguimiento adaptativo del desarrollo infantil.",
      icono: "shapes",
      badge: "En Producción",
      badgeColor: "#EC4899",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DOCENTES", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "registro_desarrollo",
          etiqueta: "Registro Diario",
          icono: "fa-pen-to-square",
          parametro: "?page=diario",
          descripcion: "Bitácora de desarrollo y destrezas"
        },
        {
          id: "dimensiones_inicial",
          etiqueta: "Dimensiones Ser/Decidir",
          icono: "fa-shapes",
          parametro: "?page=dimensiones",
          descripcion: "Evaluación holística formativa"
        },
        {
          id: "boletines_inicial",
          etiqueta: "Boletines de Avance",
          icono: "fa-file-invoice",
          parametro: "?page=boletines",
          descripcion: "Informes cualitativos de primera infancia"
        }
      ]
    },

    // -------------------------------------------------------------
    // 12. TRAZABILIDAD HOLÍSTICA PRIMARIA Y SECUNDARIA
    // -------------------------------------------------------------
    {
      id: "trazabilidad_holistica",
      nombre: "Sistema de Trazabilidad Holística Primaria y Secundaria",
      categoria: "trazabilidad_padron",
      categoriaNombre: "Padrón y Trazabilidad Estudiantil",
      descripcion: "Diagnósticos directivos, alertas tempranas, cruce de dimensiones SER/SABER/HACER/DECIDIR, ficha clínica de enfermería y conexión directa al File Personal del Estudiante (agenda escaneada, citaciones y minutas).",
      icono: "chart-line",
      badge: "En Producción",
      badgeColor: "#0A2540",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DOCENTES", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "ficha_estudiante",
          etiqueta: "Ficha & File Personal",
          icono: "fa-address-card",
          parametro: "?page=ficha",
          descripcion: "Expediente integral, File Personal (agenda/citaciones) y salud"
        },
        {
          id: "dimensiones_holistica",
          etiqueta: "Dimensiones SER / DECIDIR",
          icono: "fa-layer-group",
          parametro: "?page=dimensiones",
          descripcion: "Matriz formativa institucional"
        },
        {
          id: "alertas_tempranas",
          etiqueta: "Alertas Tempranas",
          icono: "fa-bell",
          parametro: "?page=alertas",
          descripcion: "Detección de rezago y apoyo escolar"
        }
      ]
    },

    // -------------------------------------------------------------
    // 13. ENFERMERÍA Y SALUD ESCOLAR (CBSC CARE)
    // -------------------------------------------------------------
    {
      id: "enfermeria_salud",
      nombre: "Sistema de Enfermería y Salud Escolar (CBSC Care)",
      categoria: "convivencia_salud",
      categoriaNombre: "Convivencia y Bienestar Escolar",
      descripcion: "Bitácora clínica escolar de primeros auxilios, ficha médica rápida de alergias y medicación, y alertas automáticas a padres de familia.",
      icono: "heart-pulse",
      badge: "En Producción",
      badgeColor: "#EF4444",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "ENFERMERIA", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "urgencia_enfermeria",
          etiqueta: "Atención de Urgencia",
          icono: "fa-kit-medical",
          parametro: "?page=urgencia",
          descripcion: "Registro rápido de atención médica"
        },
        {
          id: "fichas_medicas",
          etiqueta: "Fichas Médicas",
          icono: "fa-notes-medical",
          parametro: "?page=fichas",
          descripcion: "Alergias, medicación y condiciones especiales"
        },
        {
          id: "reportes_salud",
          etiqueta: "Estadísticas Clínicas",
          icono: "fa-chart-column",
          parametro: "?page=reportes",
          descripcion: "Reportes epidemiológicos y atenciones"
        }
      ]
    },

    // -------------------------------------------------------------
    // 14. CONTROL DE INGRESO Y PORTERÍA
    // -------------------------------------------------------------
    {
      id: "control_ingreso_porteria",
      nombre: "Control de Ingreso y Visitas de Terceros (Portería)",
      categoria: "campus_recursos",
      categoriaNombre: "Campus, Portería y Tecnología",
      descripcion: "Registro digital de garitas y recepción para padres, proveedores y visitantes externos, escaneo inteligente de Carnet de Identidad (C.I.) con IA Gemini Vision, control de gafetes y placas vehiculares.",
      icono: "shield-halved",
      badge: "IA Vision",
      badgeColor: "#6366F1",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "SEGURIDAD_PORTERIA", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "ingreso_retraso",
          etiqueta: "Registrar Retraso",
          icono: "fa-person-walking-arrow-right",
          parametro: "?page=retrasos",
          descripcion: "Ingreso de alumnos fuera de horario"
        },
        {
          id: "control_visitas",
          etiqueta: "Control de Visitas",
          icono: "fa-id-badge",
          parametro: "?page=visitas",
          descripcion: "Recepción de padres y proveedores"
        },
        {
          id: "vehiculos_gafetes",
          etiqueta: "Gafetes & Vehículos",
          icono: "fa-car",
          parametro: "?page=vehiculos",
          descripcion: "Acceso vehicular y gafetes de seguridad"
        }
      ]
    },

    // -------------------------------------------------------------
    // 15. GESTIÓN DE AULAS VIRTUALES
    // -------------------------------------------------------------
    {
      id: "aulas_virtuales",
      nombre: "Gestión de Aulas Virtuales CBSC",
      categoria: "campus_recursos",
      categoriaNombre: "Campus, Portería y Tecnología",
      descripcion: "Administración centralizada de Google Classroom, entornos virtuales, materias y docentes del Colegio Británico Santa Cruz.",
      icono: "laptop-code",
      badge: "En Producción",
      badgeColor: "#2563EB",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DOCENTES", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "codigos",
          etiqueta: "Códigos de Clase",
          icono: "fa-key",
          parametro: "?page=portal",
          descripcion: "Buscador de códigos de classroom por nivel y envío a tutores por WhatsApp"
        },
        {
          id: "dashboard",
          etiqueta: "Dashboard & Diplomas",
          icono: "fa-chart-line",
          parametro: "?page=dashboard",
          descripcion: "Ranking mensual, métricas de adopción por nivel y diplomas de honor Top 3"
        },
        {
          id: "docente",
          etiqueta: "Mi Espacio & Publicador",
          icono: "fa-chalkboard-user",
          parametro: "?page=docente",
          descripcion: "Publicador masivo multiaula, métricas personales y metas SMART de aula"
        }
      ]
    },

    // -------------------------------------------------------------
    // 16. BANCO DE MEDIOS & CDN INSTITUCIONAL
    // -------------------------------------------------------------
    {
      id: "banco_de_medios",
      nombre: "Banco de Medios & CDN Institucional CBSC",
      categoria: "campus_recursos",
      categoriaNombre: "Campus, Portería y Tecnología",
      descripcion: "Gestión centralizada de imágenes, escudos, logos vectoriales, firmas digitales, banners y fotos de perfil con CDN de alta velocidad para todas las aplicaciones CBSC.",
      icono: "photo-film",
      badge: "En Producción",
      badgeColor: "#10B981",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "ADMINISTRATIVOS", "DIRECTIVOS"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "escudos_logos",
          etiqueta: "Escudos & Logos",
          icono: "fa-shield",
          parametro: "?folder=logos",
          descripcion: "Identidad visual vectorizada CBSC"
        },
        {
          id: "firmas_banners",
          etiqueta: "Firmas & Banners",
          icono: "fa-signature",
          parametro: "?folder=firmas",
          descripcion: "Firmas de correo y banners oficiales"
        },
        {
          id: "subir_medio",
          etiqueta: "Subir Archivo",
          icono: "fa-cloud-arrow-up",
          parametro: "?action=upload",
          descripcion: "Cargar nuevo activo al CDN"
        }
      ]
    }
    // -------------------------------------------------------------
    // 17. SISTEMA DE CONVIVENCIA, DISCIPLINA Y REGISTRO DE FALTAS
    // -------------------------------------------------------------
    ,{
      id: "convivencia_faltas",
      nombre: "Sistema de Convivencia y Acompañamiento Escolar",
      categoria: "convivencia_salud",
      categoriaNombre: "Convivencia y Bienestar Escolar",
      descripcion: "Acompañamiento formativo, acuerdos de convivencia, protocolos de bienestar escolar y orientación a las familias según el Reglamento CBSC 2026.",
      icono: "scale-balanced",
      badge: "Nuevo",
      badgeColor: "#7C3AED",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DIRECTIVOS", "PSICOLOGIA", "DOCENTES"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "registro",
          etiqueta: "Registrar Acuerdo",
          icono: "fa-clipboard-check",
          parametro: "?page=registro",
          descripcion: "Registrar un acuerdo formativo o situación de convivencia"
        },
        {
          id: "expedientes",
          etiqueta: "Expedientes de Apoyo",
          icono: "fa-folder-open",
          parametro: "?page=expedientes",
          descripcion: "Consultar historial de acompañamiento por estudiante"
        },
        {
          id: "reportes",
          etiqueta: "Reportes y Bienestar",
          icono: "fa-chart-bar",
          parametro: "?page=reportes",
          descripcion: "Métricas de convivencia, acuerdos y alertas preventivas"
        }
      ]
    },
    // -------------------------------------------------------------
    // 18. SISTEMA DE ENTREGA DE DOCUMENTOS DOCENTES ISO
    // -------------------------------------------------------------
    {
      id: "gestion_documentos_docentes",
      nombre: "Sistema de Entrega de Documentos Docentes ISO",
      categoria: "gestion_documental",
      categoriaNombre: "Documentos y Circulares ISO",
      descripcion: "Mesa de partes digital para la entrega oficial de PDCs, PDBs, registros de notas, exámenes e informes con codificación ISO 9001/15489, hash de no-repudio y archivo en Drive.",
      icono: "file-circle-check",
      badge: "ISO 9001",
      badgeColor: "#0A2540",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DIRECTIVOS", "DOCENTES", "SECRETARIA"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "nueva_entrega",
          etiqueta: "Nueva Entrega",
          icono: "fa-cloud-arrow-up",
          parametro: "?tab=entrega",
          descripcion: "Cargar nuevo PDC, informe o registro"
        },
        {
          id: "mis_pendientes",
          etiqueta: "Mis Pendientes",
          icono: "fa-bell",
          parametro: "?tab=pendientes",
          descripcion: "Ver convocatorias pendientes y porcentaje de cumplimiento"
        },
        {
          id: "mis_entregas",
          etiqueta: "Mis Entregas & Acuses",
          icono: "fa-receipt",
          parametro: "?tab=historial",
          descripcion: "Consultar acuses digitales con hash SHA-256"
        },
        {
          id: "panel_directivo",
          etiqueta: "Panel Directivo",
          icono: "fa-clipboard-check",
          parametro: "?tab=directivo",
          descripcion: "Revisión, dictamen y semáforo de cumplimiento"
        },
        {
          id: "programar_convocatoria",
          etiqueta: "Programar Convocatoria",
          icono: "fa-calendar-plus",
          parametro: "?tab=convocatorias",
          descripcion: "Crear convocatoria de entrega con asignación por rol, grupo o correo"
        }
      ]
    },
    // -------------------------------------------------------------
    // 19. SISTEMA DE CIRCULARES Y COMUNICACIONES INTERNAS ISO
    // -------------------------------------------------------------
    {
      id: "circulares_comunicaciones",
      nombre: "Sistema de Circulares y Comunicaciones Internas ISO",
      categoria: "gestion_documental",
      categoriaNombre: "Documentos y Circulares ISO",
      descripcion: "Publicación oficial de circulares normativas, memorándums y comunicados con numeración correlativa inalterable ISO 9001/15489 y confirmación de lectura obligatoria (acuse digital).",
      icono: "scroll",
      badge: "ISO 15489",
      badgeColor: "#D4AF37",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DIRECTIVOS", "SECRETARIA", "DOCENTES"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "muro",
          etiqueta: "Muro Oficial",
          icono: "fa-newspaper",
          parametro: "?tab=muro",
          descripcion: "Ver circulares y comunicados activos"
        },
        {
          id: "emision",
          etiqueta: "Emitir Circular",
          icono: "fa-pen-nib",
          parametro: "?tab=emision",
          descripcion: "Redactar y publicar circular oficial correlativa"
        },
        {
          id: "trazabilidad",
          etiqueta: "Trazabilidad & Acuses",
          icono: "fa-chart-line",
          parametro: "?tab=control",
          descripcion: "Control de lectura y lista de confirmados vs pendientes"
        }
      ]
    },
    // -------------------------------------------------------------
    // 20. SISTEMA DE CITACIONES Y ENTREVISTAS FAMILIARES (LEY 548)
    // -------------------------------------------------------------
    {
      id: "citaciones_entrevistas",
      nombre: "Portal de Citaciones y Entrevistas Familiares CBSC",
      categoria: "convivencia_salud",
      categoriaNombre: "Convivencia y Bienestar Escolar",
      descripcion: "Agendamiento formal de entrevistas a familias, escáner IA de citaciones manuscritas en agenda con archivo dual (docente/estudiante), pantalla TV de turnos y actas Ley 548 con hash SHA-256.",
      icono: "handshake-angle",
      badge: "IA Agenda + TV",
      badgeColor: "#0A2540",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DIRECTIVOS", "PSICOLOGIA", "DOCENTES"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "agenda",
          etiqueta: "Agenda & Turnos",
          icono: "fa-calendar-check",
          parametro: "?tab=agenda",
          descripcion: "Ver citas programadas, llamar turnos y gestionar atención"
        },
        {
          id: "nueva",
          etiqueta: "Agendar / Escanear IA",
          icono: "fa-camera-retro",
          parametro: "?tab=nueva",
          descripcion: "Programar entrevista o escanear citación manuscrita de la agenda"
        },
        {
          id: "pantalla_tv",
          etiqueta: "Pantalla TV Turnos",
          icono: "fa-tv",
          parametro: "?view=tv",
          descripcion: "Monitor público tipo banco para proyectar llamados en sala de espera"
        },
        {
          id: "minuta",
          etiqueta: "Minutas & Acuerdos",
          icono: "fa-file-signature",
          parametro: "?tab=minuta",
          descripcion: "Registrar acta oficial de reunión y compromisos"
        },
        {
          id: "historial",
          etiqueta: "File Estudiante / Docente",
          icono: "fa-folder-open",
          parametro: "?tab=historial",
          descripcion: "Consultar expediente cronológico y archivo de agenda escaneada"
        }
      ]
    },
    // -------------------------------------------------------------
    // 21. MESA DE AYUDA DE INFRAESTRUCTURA Y AULA DIGITAL (HELPDESK)
    // -------------------------------------------------------------
    {
      id: "helpdesk_infraestructura",
      nombre: "Mesa de Ayuda de Infraestructura & Soporte TIC",
      categoria: "campus_recursos",
      categoriaNombre: "Campus, Portería y Tecnología",
      descripcion: "Canalización ágil de soporte técnico y mantenimiento escolar (Data Display, climatización, electricidad, pupitres, plomería) con reporte en 15s, foto de evidencia y SLA ISO 9001.",
      icono: "headset",
      badge: "SLA TIC",
      badgeColor: "#D97706",
      tipo: "webapp",
      scriptId: "TU_GOOGLE_ID_AQUI",
      urlPredeterminada: "https://script.google.com/macros/s/TU_DEPLOYMENT_ID_AQUI/exec",
      roles: ["SUPER_ADMIN", "DIRECTIVOS", "INTENDENCIA_TIC", "DOCENTES", "SECRETARIA"],
      permiteEmbebido: true,
      subacciones: [
        {
          id: "reportar",
          etiqueta: "Reportar Problema",
          icono: "fa-bolt-lightning",
          parametro: "?tab=reportar",
          descripcion: "Reporte rápido de avería o incidencia en aula"
        },
        {
          id: "tablero",
          etiqueta: "Tablero de Tickets",
          icono: "fa-table-list",
          parametro: "?tab=tablero",
          descripcion: "Seguimiento y atención de tickets de mantenimiento"
        },
        {
          id: "metricas",
          etiqueta: "Métricas SLA",
          icono: "fa-chart-pie",
          parametro: "?tab=metricas",
          descripcion: "Indicadores de servicio y aulas con más incidencias"
        }
      ]
    }
  ]
};

/**
 * Retorna el catálogo completo con las URLs personalizadas almacenadas en ScriptProperties
 * (si el usuario las editó en la Web App) sobreescribiendo las predeterminadas.
 * @return {Array<Object>} Lista de herramientas consolidadas con URLs activas.
 */
function obtenerCatalogoConsolidado() {
  var props = PropertiesService.getScriptProperties().getProperties();
  var catalogo = JSON.parse(JSON.stringify(CBSC_CONFIG.CATALOGO));

  for (var i = 0; i < catalogo.length; i++) {
    var item = catalogo[i];
    var propKey = "URL_" + item.id;
    if (props[propKey] && props[propKey].trim() !== "") {
      item.urlActiva = props[propKey].trim();
      item.esPersonalizada = true;
    } else {
      item.urlActiva = item.urlPredeterminada;
      item.esPersonalizada = false;
    }

    if (item.scriptId) {
      item.urlEditor = "https://script.google.com/d/" + item.scriptId + "/edit";
    }
  }

  return catalogo;
}
