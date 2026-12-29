/***************************************************************************************************
 * 01_Config.gs • SISTEMA INTEGRAL DE ADMISIONES 2027 • COLEGIO BRITÁNICO • v3
 * -------------------------------------------------------------------------------------------------
 * ÚNICO archivo que declara constantes globales.
 * v3 incorpora: multi-rol por usuario, modo de Comité (oculta/opcional/obligatoria),
 * política de entrevistas para hermanos multi-nivel, visibilidad restringida de recomendaciones,
 * prerrogativas de Gerencia sobre decisiones, disponibilidad horaria y agenda paralela familiar.
 ***************************************************************************************************/

// =================================================================================================
// 1. IDENTIFICADORES DE DRIVE, CORREOS, PERIODO Y TIEMPOS
// =================================================================================================

const DEFAULT_TEMPLATE_DOC_ID = "TU_GOOGLE_ID_AQUI";
const DEFAULT_FOLDER_DOCS_ID  = "TU_GOOGLE_ID_AQUI";
const DEFAULT_FOLDER_PDF_ID   = "TU_GOOGLE_ID_AQUI";

const EMAIL_SUPERADMIN_DEFAULT = "personal.06@tu-colegio.edu.bo";
const EMAIL_SISTEMA_DEFAULT    = "info@tu-colegio.edu.bo";

const DEFAULT_PERIODO_ETIQUETA = "ADM27";
const DEFAULT_ANIO_PROCESO     = "2027";

function getAdmisionesAnioProceso_() {
  try {
    var p = PropertiesService.getScriptProperties().getProperty("ADMISIONES_ANIO_PROCESO");
    if (p && /^20\d{2}$/.test(String(p).trim())) return String(p).trim();
  } catch (e) {}
  return DEFAULT_ANIO_PROCESO;
}

function getAdmisionesPeriodoEtiqueta_() {
  try {
    var p = PropertiesService.getScriptProperties().getProperty("ADMISIONES_PERIODO_ETIQUETA");
    if (p && String(p).trim()) return String(p).trim();
  } catch (e) {}
  var anio = getAdmisionesAnioProceso_();
  if (anio === DEFAULT_ANIO_PROCESO) return DEFAULT_PERIODO_ETIQUETA;
  return "ADM" + anio.slice(-2);
}

const ZONA_HORARIA = "America/La_Paz";

/** Duraciones estándar de bloques de agenda (minutos) */
const DURACION_CITA_MIN  = 30;   // Entrevista familiar (padres)
const DURACION_PRUEBA_MIN = 60;  // Aplicación de prueba (hijos) — corre en paralelo

// =================================================================================================
// 2. NOMBRES CANÓNICOS DE HOJAS
// =================================================================================================

const HOJA_POSTULACIONES  = "Respuestas de formulario 1";
const HOJA_CURSOS         = "Cursos";
const HOJA_USUARIOS       = "Usuarios";
const HOJA_HISTORIAL      = "Historial";
const HOJA_ERRORES        = "Errores";
const HOJA_CONFIG         = "Config";
const HOJA_VALORACIONES   = "Valoraciones_Confidenciales";
const HOJA_CATALOGOS      = "Catalogos";
const HOJA_DISPONIBILIDAD = "Disponibilidad_Horarios";
const HOJA_AGENDA         = "Agenda_Citas";

// =================================================================================================
// 3. COLUMNAS CANÓNICAS DE LA HOJA DE POSTULACIONES
// =================================================================================================

const C = {
  MARCA_TEMPORAL: "Marca temporal",
  CODIGO: "Código",
  ID: "ID Postulación",

  NOMBRES: "Nombres del postulante",
  APELLIDO_PATERNO: "Apellido paterno del postulante",
  APELLIDO_MATERNO: "Apellido materno del postulante",
  FECHA_NACIMIENTO: "Fecha de cuándo nació",
  CI_ESTUDIANTE: "Carnet de identidad del estudiante",
  FOTO: "Foto del Estudiante",

  // El formulario NO solicita paralelo (competencia exclusiva de Dirección)
  CURSO_INICIAL: "Grado al que postula en nivel inicial",
  CURSO_PRIMARIA: "Grado al que postula en nivel primario",
  CURSO_SECUNDARIA: "Grado al que postula en nivel secundario",
  TURNO: "Turno al que postula",

  CORREO_GENERAL: "Dirección de correo electrónico",
  CORREO_PADRE: "Correo electrónico",
  CORREO_MADRE: "Correo electrónico de la Madre",
  TELEFONO_DOMICILIO: "Teléfono Domicilio",
  CELULAR_PADRE: "Teléfono Celular",
  CELULAR_MADRE: "Teléfono Celular de la Madre",

  HERMANOS_COLEGIO: "Hermano (s) que estudian en el Colegio",
  PADRE_EXALUMNO: "¿Es Ex alumno Bachiller del colegio?",
  MADRE_EXALUMNA: "¿Es una Ex alumna Bachiller del colegio?",
  COLEGIO_PROCEDENCIA: "Nombre del Colegio del que procede",

  // Grupo familiar (clave para hermanos postulantes y agenda paralela)
  GRUPO_FAMILIAR: "Grupo Familiar",

  ESTADO: "Estado Proceso",
  DECISION_FINAL: "Decisión Final",
  MOTIVO_DECISION: "Motivo Decisión",
  CURSO_ASIGNADO: "Curso Asignado",

  PARALELO_ASIGNADO: "Paralelo Asignado",
  PARALELO_FECHA: "Fecha Asignación Paralelo",
  PARALELO_USUARIO: "Usuario Asignación Paralelo",

  URL_DOC: "URL Doc",
  URL_PDF: "URL PDF",
  ESTADO_CORREO: "Estado Correo",

  DOCUMENTOS_ENTREGADOS: "Documentos Entregados",
  DOCUMENTOS_FECHA: "Fecha Entrega Documentos",
  DOCUMENTOS_FALTANTES: "Documentos Faltantes",
  DOCUMENTOS_OBS: "Observación Documentos",
  DOCUMENTOS_USUARIO: "Documentos Usuario",

  CITA_FECHA: "Fecha Cita Entrevista",
  CITA_HORA: "Hora Cita Entrevista",
  CITA_LUGAR: "Lugar Cita Entrevista",
  CITA_ESTADO: "Estado Cita",
  CITA_OBS: "Observación Cita",
  CITA_USUARIO: "Cita Agendada Por",
  CITA_ID: "ID Cita Agenda",
  CITA_ENTREVISTADOR: "Entrevistador Asignado",
  CITA_EVALUADOR: "Evaluador Asignado",

  ENTREVISTA_RESULTADO: "Entrevista Resultado",
  ENTREVISTA_PUNTAJE: "Entrevista Puntaje",
  ENTREVISTA_FECHA: "Entrevista Fecha",
  ENTREVISTA_OBS: "Entrevista Observación",
  ENTREVISTA_USUARIO: "Entrevista Usuario",

  PRUEBA_RESULTADO: "Prueba Resultado",
  PRUEBA_CANTIDAD: "Prueba Cantidad",
  PRUEBA_PUNTAJE_1: "Prueba Puntaje 1",
  PRUEBA_PUNTAJE_2: "Prueba Puntaje 2",
  PRUEBA_PUNTAJE_3: "Prueba Puntaje 3",
  PRUEBA_PUNTAJE_4: "Prueba Puntaje 4",
  PRUEBA_PUNTAJE_5: "Prueba Puntaje 5",
  PRUEBA_AREA_1: "Prueba Área 1",
  PRUEBA_AREA_2: "Prueba Área 2",
  PRUEBA_AREA_3: "Prueba Área 3",
  PRUEBA_AREA_4: "Prueba Área 4",
  PRUEBA_AREA_5: "Prueba Área 5",
  PRUEBA_FECHA: "Prueba Fecha",
  PRUEBA_OBS: "Prueba Observación",
  PRUEBA_USUARIO: "Prueba Usuario",

  // Pruebas y entrevista psicológica (Paso 3)
  PSICOLOGIA_RESULTADO: "Psicología Resultado",
  PSICOLOGIA_COMENTARIO: "Psicología Comentario",
  PSICOLOGIA_CONDUCTA: "Psicología Observaciones Conducta",

  VALORACION_CONCLUSION: "Valoración Conclusión",
  VALORACION_COMPROMISO: "Valoración Compromiso Formativo",
  VALORACION_PSICOLOGICA: "Valoración Psicológica",
  VALORACION_PSICOPEDAGOGICA: "Valoración Psicopedagógica",
  VALORACION_FECHA: "Valoración Fecha",
  VALORACION_USUARIO: "Valoración Usuario",

  // Comité (pre-recomendación, según COMITE_MODO)
  SOLICITUD_COMITE: "Solicitud Comité",
  PRE_RECOMENDACION_COMITE: "Pre-Recomendación Comité",
  PRE_RECOMENDACION_FECHA: "Pre-Recomendación Fecha",
  PRE_RECOMENDACION_USUARIO: "Pre-Recomendación Usuario",

  // Recomendación OFICIAL (solo Administración / Dirección)
  RECOMENDACION: "Recomendación",
  RECOMENDACION_DETALLE: "Recomendación Detalle",
  RECOMENDACION_FECHA: "Recomendación Fecha",
  RECOMENDACION_USUARIO: "Recomendación Usuario",

  DIRECCION_DECISION: "Dirección Decisión",
  DIRECCION_FECHA: "Dirección Fecha",
  DIRECCION_OBS: "Dirección Observación",
  DIRECCION_USUARIO: "Decisión Usuario",

  MATRICULA_FECHA: "Fecha Matrícula",
  MATRICULA_RECIBO: "Nro Recibo Matrícula",
  MATRICULA_OBS: "Observación Matrícula",
  URL_CONTRATO_DOC: "URL Contrato Doc",
  URL_CONTRATO_PDF: "URL Contrato PDF",
  URL_COMPROMISO_DOC: "URL Compromiso Doc",
  URL_COMPROMISO_PDF: "URL Compromiso PDF",
  ACTA_FIRMADA: "Acta Firmada",
  URL_ACTA_FIRMADA: "URL Foto Acta Firmada",
  FECHA_ACTA_FIRMADA: "Fecha Acta Firmada",
  USUARIO_ACTA_FIRMADA: "Usuario Acta Firmada",
  RENUNCIA_FECHA: "Fecha Renuncia",
  RENUNCIA_MOTIVO: "Motivo Renuncia",

  // Prioridades y beneficios institucionales
  CANTIDAD_HERMANOS: "Cantidad de Hermanos",
  POSICION_HERMANO: "Posición Hermano",
  ES_TERCER_HERMANO: "Es Tercer Hermano / Beca",
  BECA_TERCER_HERMANO: "Beca Tercer Hermano",
  HIJO_TRABAJADOR: "Hijo de Trabajador Colegio",
  DETALLE_TRABAJADOR: "Detalle Trabajador Colegio",
  ES_RECOMENDADO: "Es Recomendado",
  RECOMENDADO_POR: "Recomendado Por",
  PRIORIDAD_AVAL: "Prioridad Aval",
  FECHA_AVAL: "Fecha Aval",

  // Analítica académica y multimodal de boletines
  URL_BOLETIN_PREVIO: "URL Boletín Gestión Anterior",
  URL_BOLETIN_T1: "URL Boletín Trimestre 1",
  URL_BOLETIN_T2: "URL Boletín Trimestre 2",
  ANALISIS_BOLETINES_JSON: "Análisis Boletines IA JSON",
  PUNTAJE_COMPUESTO: "Puntaje Compuesto Total",
  RANKING_POSICION: "Posición Ranking",

  // Datos ampliados en entrevista familiar (enriquecimiento de postulación)
  ENTREVISTA_VIVE_CON: "Entrevista Convivencia Familiar",
  ENTREVISTA_COMPROMISO_FAMILIAR: "Entrevista Nivel Compromiso",
  ENTREVISTA_MOTIVO_CAMBIO: "Entrevista Motivo Postulación",
  OBS_MEDICAS_FORMATIVAS: "Condiciones Médicas y Apoyo Terapéutico",

  // Verificación de filiación y titularidad de contrato (entrevistador)
  TITULAR_CONTRATO: "Titular del Contrato",
  CI_TITULAR_CONTRATO: "CI Titular del Contrato",
  DATOS_VERIFICADOS_ENTREVISTA: "Datos Verificados Entrevista",

  // Herramienta Psicométrica Opcional IPDE (Personalidad / Secundaria)
  URL_IPDE_DOC: "URL Cuestionario IPDE",
  ANALISIS_IPDE_JSON: "Análisis IPDE IA JSON",

  // Aval Institucional opcional con activación explícita en Dirección
  REQUIERE_AVAL: "Requiere Aval Institucional"
};

// =================================================================================================
// 4. HOJA DE CURSOS (CUPO POR CURSO + PARALELO) Y POLÍTICA DE CUPOS
// =================================================================================================

const COLUMNAS_CURSOS = [
  "Curso", "Paralelo", "Nivel", "Cupo máximo",
  "Confirmados Actuales", "Aprobados Postulantes", "Vacantes",
  "Activo", "Aplica DUA", "Cantidad Pruebas"
];

const CURSOS_INICIALES = [
  ["Prekínder", "A", "Inicial", 25, 0, 0, 25, true, "NO", 0],
  ["Kínder", "A", "Inicial", 25, 0, 0, 25, true, "NO", 0],
  ["1ro Primaria", "A", "Primaria", 30, 0, 0, 30, true, "NO", 3],
  ["2do Primaria", "A", "Primaria", 30, 0, 0, 30, true, "NO", 3],
  ["3ro Primaria", "A", "Primaria", 30, 0, 0, 30, true, "NO", 3],
  ["4to Primaria", "A", "Primaria", 30, 0, 0, 30, true, "NO", 3],
  ["5to Primaria", "A", "Primaria", 30, 0, 0, 30, true, "NO", 3],
  ["6to Primaria", "A", "Primaria", 30, 0, 0, 30, true, "NO", 3],
  ["1ro Secundaria", "A", "Secundaria", 35, 0, 0, 35, true, "NO", 5],
  ["2do Secundaria", "A", "Secundaria", 35, 0, 0, 35, true, "NO", 5],
  ["3ro Secundaria", "A", "Secundaria", 35, 0, 0, 35, true, "NO", 5],
  ["4to Secundaria", "A", "Secundaria", 35, 0, 0, 35, true, "NO", 5],
  ["5to Secundaria", "A", "Secundaria", 35, 0, 0, 35, true, "NO", 5],
  ["6to Secundaria", "A", "Secundaria", 35, 0, 0, 35, true, "NO", 5]
];

/**
 * R1 Cupos: gestión exclusiva SUPERADMIN/ADMIN.
 * R2 Orden de llenado: confirmación de plaza actuales → postulantes nuevos.
 * R3 Paralelo: no lo elige la familia; lo asigna Dirección (ASIGNAR_PARALELO).
 * R4 Vacantes = Cupo máximo − Confirmados Actuales − Aprobados Postulantes.
 * R5 Renuncia libera la vacante del paralelo de inmediato.
 */
const POLITICA_CUPOS = {
  ORDEN_PRIORIDAD_LLENADO: ["CONFIRMACION_PLAZA_ACTUALES", "POSTULANTES_NUEVOS"],
  ROLES_GESTION_CUPOS: ["SUPERADMIN", "ADMIN"],
  ROLES_ASIGNACION_PARALELO: ["SUPERADMIN", "DIRECTOR_NIVEL"],
  FORMULARIO_SOLICITA_PARALELO: false,
  CALCULO_VACANTES: "Cupo máximo - Confirmados Actuales - Aprobados Postulantes",
  UNIDAD_CUPO: "CURSO_PARALELO"
};

// =================================================================================================
// 5. USUARIOS: MULTI-ROL POR CORREO
// =================================================================================================

/** Columna de la hoja Usuarios que admite varios roles separados por coma */
const COL_ROLES_USUARIO = "Roles";
const SEP_ROLES = ",";

const COLUMNAS_USUARIOS = ["Email", "Nombre", "Roles", "Niveles", "Activo", "Fecha Registro"];

// =================================================================================================
// 6. MODOS DE PROCESO, NIVELES EDUCATIVOS Y POLÍTICAS DE GOBERNANZA
// =================================================================================================

/**
 * Modelos de Proceso y Profundidad diseñados por especialistas en Administración y Selección:
 * - BASICO: Flujo ágil, datos esenciales, rúbrica global, dictamen directo.
 * - MEDIO: Estándar equilibrado institucional (diagnóstico 5 áreas, informe DUA estándar).
 * - AVANZADO: Exhaustivo, analítica DUA profunda, percentiles, matrices sociofamiliares y auditoría colegiada.
 */
const MODOS_PROCESO = {
  BASICO: "BASICO",
  MEDIO: "MEDIO",
  AVANZADO: "AVANZADO"
};

/**
 * Segmentación Jurisdiccional por Niveles Educativos:
 * Los funcionarios pueden tener asignado uno, varios o todos los niveles.
 */
const NIVELES_EDUCATIVOS = {
  INICIAL: "INICIAL",
  PRIMARIA: "PRIMARIA",
  SECUNDARIA: "SECUNDARIA"
};

const MODOS_COMITE = {
  OCULTA: "OCULTA",           // La etapa no existe en el flujo ni en la UI
  OPCIONAL: "OPCIONAL",       // Dirección la solicita cuando lo considera
  OBLIGATORIA: "OBLIGATORIA"  // Bloquea la decisión hasta tener pre-recomendación
};

const POLITICAS_HERMANOS = {
  UNIFICADA: "UNIFICADA",                 // Una sola entrevista familiar centralizada para todos los hermanos
  POR_NIVEL: "POR_NIVEL",                 // Cada hermano entrevista con su nivel/dirección
  INDIVIDUAL: "INDIVIDUAL",               // Entrevista separada para cada postulante
  UNICA_DISPONIBLE: "UNICA_DISPONIBLE"    // Alias retrocompatible
};

// =================================================================================================
// 7. ESTADOS, DECISIONES Y CRITERIOS OFICIALES
// =================================================================================================

const ESTADOS = {
  REGISTRADO: "REGISTRADO",
  DOCUMENTOS_COMPLETOS: "DOCUMENTOS_COMPLETOS",
  DOCUMENTOS_PARCIALES: "DOCUMENTOS_PARCIALES",
  DOCUMENTOS_PENDIENTES: "DOCUMENTOS_PENDIENTES",
  CITA_PROGRAMADA: "CITA_PROGRAMADA",
  CITA_REPROGRAMADA: "CITA_REPROGRAMADA",
  ENTREVISTA_EN_PROCESO: "ENTREVISTA_EN_PROCESO",
  AUSENTE_ENTREVISTA: "AUSENTE_ENTREVISTA",
  ENTREVISTA_COMPLETA: "ENTREVISTA_COMPLETA",
  PRUEBA_COMPLETA: "PRUEBA_COMPLETA",
  VALORACION_COMPLETA: "VALORACION_COMPLETA",
  PRE_RECOMENDACION_EMITIDA: "PRE_RECOMENDACION_EMITIDA",
  RECOMENDACION_EMITIDA: "RECOMENDACION_EMITIDA",
  APROBADO_CUPO_RESERVADO: "APROBADO_CUPO_RESERVADO",
  MATRICULADO: "MATRICULADO",
  LISTA_ESPERA: "LISTA_ESPERA",
  NO_APROBADO: "NO_APROBADO",
  RENUNCIO: "RENUNCIO",
  CERRADO: "CERRADO"
};

const DECISIONES = {
  PENDIENTE: "PENDIENTE",
  APROBADO: "APROBADO",
  NO_APROBADO: "NO_APROBADO",
  LISTA_ESPERA: "LISTA_ESPERA"
};

const CRITERIOS_VALORACION = {
  ACORDE_EDAD: "Acorde a lo esperado, se recomienda la incorporación.",
  EN_PROCESO: "Habilidades en proceso, no presenta datos que impidan la incorporación.",
  REQUIERE_FORTALECIMIENTO: "Requiere fortalecimiento, se pone a consideración la incorporación.",
  EVALUACION_COMPLEMENTARIA: "Evaluación complementaria, se pone a consideración la incorporación.",
  NO_REUNE_CONDICIONES: "No reúne condiciones, no se recomienda la incorporación."
};

const ESTADOS_OCUPAN_CUPO = [
  ESTADOS.APROBADO_CUPO_RESERVADO,
  ESTADOS.MATRICULADO
];

const ESTADOS_FINALES = [
  ESTADOS.MATRICULADO,
  ESTADOS.LISTA_ESPERA,
  ESTADOS.NO_APROBADO,
  ESTADOS.RENUNCIO,
  ESTADOS.CERRADO
];

// =================================================================================================
// 8. ROLES Y MATRIZ SoD (un correo puede acumular varios roles)
// =================================================================================================

const ROLES = {
  SUPERADMIN: "SUPERADMIN",
  ADMIN: "ADMIN",                       // Administración / Gerencia: última palabra
  SECRETARIA: "SECRETARIA",
  ENTREVISTADOR: "ENTREVISTADOR",
  DOCENTE_EVALUADOR: "DOCENTE_EVALUADOR",
  PSICOLOGO: "PSICOLOGO",
  COMITE: "COMITE",                     // Rol acumulable; NO autoriza, pre-recomienda
  DIRECCION_NIVEL: "DIRECTOR_NIVEL",
  DIRECTOR_NIVEL: "DIRECTOR_NIVEL",
  VISOR: "VISOR"
};

const NOMBRES_ROL = {
  SUPERADMIN: "Superadministrador",
  ADMIN: "Administración / Gerencia",
  SECRETARIA: "Secretaría",
  ENTREVISTADOR: "Entrevistador",
  DOCENTE_EVALUADOR: "Docente Evaluador",
  PSICOLOGO: "Gabinete Psicopedagógico",
  COMITE: "Comité de Admisiones",
  DIRECTOR_NIVEL: "Dirección de Nivel",
  VISOR: "Solo lectura"
};

const PERMISOS = {
  // Superadmin y Administración
  CONFIGURAR_SISTEMA: [ROLES.SUPERADMIN, ROLES.ADMIN],
  MIGRAR_DATOS: [ROLES.SUPERADMIN],

  // Panel de Control exclusivo de Superadministrador
  VER_PANEL_CONTROL: [ROLES.SUPERADMIN],
  GESTIONAR_USUARIOS: [ROLES.SUPERADMIN, ROLES.ADMIN],
  AUDITAR_SISTEMA: [ROLES.SUPERADMIN, ROLES.ADMIN],
  CREAR_BACKUP: [ROLES.SUPERADMIN, ROLES.ADMIN],
  GESTIONAR_CATALOGOS: [ROLES.SUPERADMIN, ROLES.ADMIN],
  REABRIR_PROCESO: [ROLES.SUPERADMIN, ROLES.ADMIN],
  GESTIONAR_CURSOS: [ROLES.SUPERADMIN, ROLES.ADMIN],
  GESTIONAR_CONFIRMACIONES: [ROLES.SUPERADMIN, ROLES.ADMIN],
  VER_ANALITICA: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL],

  // Prerrogativas de Gerencia sobre decisiones (última palabra)
  SOLICITAR_MODIFICACION_DECISION: [ROLES.SUPERADMIN, ROLES.ADMIN],
  MODIFICAR_DECISION_FINAL: [ROLES.SUPERADMIN, ROLES.ADMIN],

  // Visibilidad restringida
  VER_RECOMENDACION: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL],
  VER_PRE_RECOMENDACION: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL, ROLES.COMITE],
  VER_DECISIONES_HERMANOS: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL],
  VER_VALORACION_CONFIDENCIAL: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.PSICOLOGO],

  // Vistas generales y gestión (Dashboard exclusivo para Administradores y Directores)
  VER_DASHBOARD: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL],
  VER_POSTULACIONES: [
    ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.ENTREVISTADOR,
    ROLES.DOCENTE_EVALUADOR, ROLES.PSICOLOGO, ROLES.COMITE,
    ROLES.DIRECCION_NIVEL, ROLES.VISOR
  ],
  GESTIONAR_POSTULACIONES: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.ENTREVISTADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL],
  REINTENTAR_CORREO: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.ENTREVISTADOR, ROLES.DIRECCION_NIVEL],
  VER_CURSOS: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.DIRECCION_NIVEL, ROLES.VISOR],
  VER_ALERTAS: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.ENTREVISTADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL],

  // Disponibilidad horaria y agenda
  GESTIONAR_DISPONIBILIDAD_PROPIA: [
    ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.ENTREVISTADOR, ROLES.DOCENTE_EVALUADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL
  ],
  VER_DISPONIBILIDAD: [
    ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA,
    ROLES.ENTREVISTADOR, ROLES.DOCENTE_EVALUADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL
  ],
  AGENDAR_CITAS: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.ENTREVISTADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL],
  VER_AGENDA: [
    ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA,
    ROLES.ENTREVISTADOR, ROLES.DOCENTE_EVALUADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL
  ],

  // Etapas operativas (Entrevistador y Psicólogo pueden entrevistar y evaluar; Director puede hacer secretaría, entrevista y pruebas)
  REGISTRAR_ENTREGA_DOCUMENTOS: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.ENTREVISTADOR, ROLES.DIRECCION_NIVEL],
  PROGRAMAR_CITA: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.ENTREVISTADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL],
  REGISTRAR_ASISTENCIA: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.ENTREVISTADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL],
  REGISTRAR_ENTREVISTA: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.ENTREVISTADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL],
  REGISTRAR_PRUEBA: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.DOCENTE_EVALUADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL],
  REGISTRAR_VALORACION: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.DOCENTE_EVALUADOR, ROLES.PSICOLOGO, ROLES.DIRECCION_NIVEL],

  // Comité: pre-recomendación (no autoriza)
  SOLICITAR_PRE_RECOMENDACION: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL],
  REGISTRAR_PRE_RECOMENDACION: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.COMITE],

  // Recomendación OFICIAL: solo Administración y Dirección
  REGISTRAR_RECOMENDACION: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL],

  APROBAR_DIRECCION: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL],
  ASIGNAR_PARALELO: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.DIRECCION_NIVEL],
  REGISTRAR_MATRICULA: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.DIRECCION_NIVEL],
  REGISTRAR_RENUNCIA: [ROLES.SUPERADMIN, ROLES.ADMIN, ROLES.SECRETARIA, ROLES.DIRECCION_NIVEL]
};

/** Matriz de visibilidad de datos sensibles (documentación y guía de UI) */
const MATRIZ_VISIBILIDAD = {
  RECOMENDACION_OFICIAL: PERMISOS.VER_RECOMENDACION,
  PRE_RECOMENDACION_COMITE: PERMISOS.VER_PRE_RECOMENDACION,
  VALORACION_CONFIDENCIAL: PERMISOS.VER_VALORACION_CONFIDENCIAL,
  DECISIONES_DE_HERMANOS: PERMISOS.VER_DECISIONES_HERMANOS,
  OCULTO_PARA: {
    RECOMENDACION_OFICIAL: [ROLES.SECRETARIA, ROLES.ENTREVISTADOR, ROLES.DOCENTE_EVALUADOR, ROLES.VISOR]
  }
};

// =================================================================================================
// 9. SLA: PLAZOS POR ETAPA Y RESPONSABLES
// =================================================================================================

const PLAZO_AVISO_HORAS_DEFAULT = 12;

const PLAZOS_ETAPA = {
  DOCUMENTOS: {
    nombre: "Documentos y programación de cita",
    horas: 24,
    responsables: [ROLES.SECRETARIA]
  },
  ENTREVISTA: {
    nombre: "Entrevista familiar",
    horas: 24,
    responsables: [ROLES.ENTREVISTADOR, ROLES.PSICOLOGO]
  },
  PRUEBA: {
    nombre: "Evaluación / diagnóstico (DUA)",
    horas: "MISMO_DIA",
    responsables: [ROLES.DOCENTE_EVALUADOR, ROLES.PSICOLOGO]
  },
  VALORACION: {
    nombre: "Valoración psicopedagógica",
    horas: 24,
    responsables: [ROLES.PSICOLOGO]
  },
  COMITE: {
    nombre: "Pre-Recomendación del Comité",
    horas: 24,
    responsables: [ROLES.COMITE],
    opcional: true   // rige solo si COMITE_MODO !== OCULTA y fue solicitada
  },
  RECOMENDACION: {
    nombre: "Recomendación oficial",
    horas: null,
    responsables: [ROLES.ADMIN, ROLES.DIRECCION_NIVEL]
  },
  DECISION: {
    nombre: "Decisión de Dirección y asignación de paralelo",
    horas: 24,
    responsables: [ROLES.DIRECCION_NIVEL]
  }
};

const ETAPAS_SEGUIMIENTO = [
  "REGISTRO", "DOCUMENTOS", "ENTREVISTA", "PRUEBA",
  "VALORACION", "COMITE", "RECOMENDACION", "DECISION"
];

// =================================================================================================
// 10. ESTRUCTURA DE DISPONIBILIDAD HORARIA Y AGENDA PARALELA
// =================================================================================================

/** Franjas que publican entrevistadores/evaluadores para que Secretaría agende */
const COLUMNAS_DISPONIBILIDAD = [
  "Email", "Nombre", "Rol Función", "Día Semanal",
  "Hora Inicio", "Hora Fin",
  "Fecha Vigencia Desde", "Fecha Vigencia Hasta",
  "Actividades", "Activo"
];

/** Un bloque familiar reserva EN PARALELO: entrevista de padres + prueba de hijos */
const COLUMNAS_AGENDA = [
  "ID Cita", "Grupo Familiar", "Códigos Postulación", "Tipo Bloque",
  "Fecha", "Hora Inicio", "Hora Fin", "Lugar Entrevista", "Lugar Prueba",
  "Responsable Entrevista", "Responsable Prueba", "Niveles Prueba",
  "Estado", "Observación", "Creado Por", "Fecha Creación"
];

const TIPOS_BLOQUE_AGENDA = {
  FAMILIAR_PARALELA: "FAMILIAR_PARALELA",   // entrevista + prueba simultáneas
  SOLO_ENTREVISTA: "SOLO_ENTREVISTA",
  SOLO_PRUEBA: "SOLO_PRUEBA",
  REPROGRAMACION: "REPROGRAMACION"
};

// =================================================================================================
// 11. CONFIGURACIÓN POR DEFECTO (hoja Config, editable por Superadmin)
// =================================================================================================

const CONFIG_DEFAULT = {
  NOMBRE_COLEGIO: "Colegio Británico",
  LOGO_URL: "",
  COLOR_PRIMARIO: "#11437F",
  COLOR_SECUNDARIO: "#1558A2",
  COLOR_ACENTO: "#C8102E",
  FIRMA_CORREO: "Dirección Académica • Colegio Británico",
  TEXTO_BIENVENIDA: "Sistema Integral de Admisiones",
  PLAZO_AVISO_HORAS: String(PLAZO_AVISO_HORAS_DEFAULT),
  CITAR_CON_DOCS_PARCIALES: "SI",
  FOLDER_BACKUP_ID: "",
  TEMPLATE_CONTRATO_DOC_ID: "",
  TEMPLATE_COMPROMISO_DOC_ID: "",
  // IA Google Gemini
  IA_HABILITADA: "NO",
  GEMINI_MODELO: "gemini-3.5-flash-lite",

  // Balanceador inteligente de aulas (Paralelos)
  BALANCEADOR_HABILITADO: "NO",
  BALANCEADOR_CRITERIO_GENERO: "SI",
  BALANCEADOR_CRITERIO_DUA: "SI",
  BALANCEADOR_CRITERIO_PROCEDENCIA: "SI",

  // Parámetros operativos y plazos SLA
  DIAS_PLAZO_MATRICULA: "5",
  EMAIL_SOPORTE: EMAIL_SUPERADMIN_DEFAULT,
  DURACION_CITA_MIN: String(DURACION_CITA_MIN),
  DURACION_PRUEBA_MIN: String(DURACION_PRUEBA_MIN),

  CALENDAR_CENTRALIZADO: "NO",
  CALENDAR_ID: "",
  CALENDAR_EMAIL: "",

  // Comité: OCULTA | OPCIONAL | OBLIGATORIA
  COMITE_MODO: MODOS_COMITE.OPCIONAL,

  // Hermanos postulantes a varios niveles: POR_NIVEL | UNICA_DISPONIBLE
  POLITICA_ENTREVISTA_HERMANOS: POLITICAS_HERMANOS.POR_NIVEL,

  // Agenda: entrevista de padres y prueba de hijos en el mismo bloque
  AGENDA_PARALELA_FAMILIA: "SI",

  // Parámetros de Gestión Financiera y Control de Matrícula (por Nivel y Turno: Paralelo D = Turno Tarde)
  MONEDA_SIMBOLO: "Bs.",
  ARANCEL_MATRICULA_BASE: "2100",
  ARANCEL_BASE_INICIAL: "1800",
  ARANCEL_BASE_INICIAL_TARDE: "1500",
  ARANCEL_BASE_PRIMARIA: "2100",
  ARANCEL_BASE_PRIMARIA_TARDE: "1800",
  ARANCEL_BASE_SECUNDARIA: "2400",
  ARANCEL_BASE_SECUNDARIA_TARDE: "2000",
  META_MATRICULADOS_GLOBAL: "180",
  DESCUENTO_BECA_TERCER_HERMANO_PCT: "50",
  DESCUENTO_BECA_CUARTO_HERMANO_PCT: "100",
  DESCUENTO_HIJO_PERSONAL_PCT: "50",
  MOSTRAR_MONITOREO_FINANCIERO: "NO",

  // Modelo de Proceso y Profundidad por Nivel: BASICO | MEDIO | AVANZADO
  MODO_PROCESO_SELECCION: "MEDIO",
  MODO_PROCESO_INICIAL: "BASICO",
  MODO_PROCESO_PRIMARIA: "MEDIO",
  MODO_PROCESO_SECUNDARIA: "AVANZADO",

  // Cantidad de Pruebas Diagnósticas por Nivel (Configurable por evaluadores y admin)
  CANTIDAD_PRUEBAS_ACTIVAS: "3",
  CANTIDAD_PRUEBAS_INICIAL: "1",
  CANTIDAD_PRUEBAS_PRIMARIA: "3",
  CANTIDAD_PRUEBAS_SECUNDARIA: "4",

  // Gobernanza Familiar y Evaluación Simultánea
  EVALUACION_SIMULTANEA_HERMANOS: "SI",
  UMBRAL_MINIMO_HERMANOS_BECA: "3",
  BECA_INCLUYE_POSTULANTES: "SI",

  // Ponderaciones de Ranking de Admisión (%)
  PESO_PRUEBAS_RANKING_PCT: "45",
  PESO_ENTREVISTA_RANKING_PCT: "30",
  PESO_BOLETINES_RANKING_PCT: "15",
  PESO_PRIORIDAD_RANKING_PCT: "10",

  // Asistente en Analítica Multimodal de Boletines con IA Gemini
  IA_ANALISIS_BOLETINES_HABILITADO: "SI",

  // Herramienta Psicométrica IPDE (Personalidad / Secundaria)
  IA_ANALISIS_IPDE_HABILITADO: "SI"
};

const RANKING_CONFIG = {
  PESOS_DEFAULT: {
    pruebas: 0.45,
    entrevista: 0.30,
    boletines: 0.15,
    prioridad: 0.10
  }
};

const FINANZAS_CONFIG = {
  MONEDA_DEFAULT: "Bs.",
  ARANCEL_MATRICULA_DEFAULT: 2500,
  META_MATRICULADOS_DEFAULT: 180,
  ESTADOS_CONFIRMADOS: ["MATRICULADO"],
  ESTADOS_EN_RESERVA: ["APROBADO_CUPO_RESERVADO", "APROBADO"],
  ESTADOS_EN_RIESGO_PLAZA: ["LISTA_ESPERA", "RENUNCIO"]
};

// =================================================================================================
// 12. CATÁLOGOS DINÁMICOS POR DEFECTO
// =================================================================================================

const CATALOGOS_DEFAULT = {
  TURNOS: ["Mañana", "Tarde", "Completo"],
  NIVELES: ["Inicial", "Primaria", "Secundaria"],
  PARALELOS: ["A", "B", "C", "D"],
  DIAS_SEMANA: ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"],
  ACTIVIDADES_DISPONIBILIDAD: [
    "ENTREVISTA_FAMILIAR",
    "PRUEBA_INICIAL",
    "PRUEBA_PRIMARIA",
    "PRUEBA_SECUNDARIA",
    "AMBAS"
  ],
  VALORES_ENTREVISTA: ["APROBADO", "NO_APROBADO", "PENDIENTE"],
  VALORES_EVALUACION: ["APROBADO", "NO_APLICA", "EXENTO", "NO_APROBADO", "PENDIENTE"],
  CONCLUSIONES_VALORACION: [
    CRITERIOS_VALORACION.ACORDE_EDAD,
    CRITERIOS_VALORACION.EN_PROCESO,
    CRITERIOS_VALORACION.REQUIERE_FORTALECIMIENTO,
    CRITERIOS_VALORACION.EVALUACION_COMPLEMENTARIA,
    CRITERIOS_VALORACION.NO_REUNE_CONDICIONES
  ],
  VALORES_PRE_RECOMENDACION: ["FAVORABLE", "FAVORABLE_CON_OBSERVACIONES", "NO_FAVORABLE"],
  VALORES_RECOMENDACION: ["RECOMENDADO", "NO_RECOMENDADO", "CONDICIONAL"],
  PRIORIDADES_AVAL: ["ALTA", "PREFERENCIAL", "REGULAR"],
  MOTIVOS_NO_APROBACION: [
    "Cupo insuficiente", "Entrevista familiar", "Evaluación académica",
    "Valoración psicopedagógica", "Documentación incompleta", "Decisión de Dirección"
  ],
  TIPOS_DOCUMENTO: [
    "Certificado de nacimiento", "Carnet de identidad", "Libreta escolar",
    "RUDE", "Fotografía", "Formulario firmado"
  ]
};

// =================================================================================================
// 13. CAPA DE IA (GEMINI) CON GUARDARRAÍLES
// =================================================================================================

const IA_CONFIG = {
  CLAVE_HABILITADA: "IA_HABILITADA",
  PROPIEDAD_API_KEY: "GEMINI_API_KEY",
  API_KEY_DEFAULT: "",
  MODELO_DEFAULT: "gemini-3.5-flash-lite",
  MODELOS_DISPONIBLES: ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.5-flash", "gemini-3.1-flash-lite"],
  ENDPOINT_BASE: "https://generativelanguage.googleapis.com/v1beta/models/",
  DATOS_PROHIBIDOS: [
    "Carnet de identidad", "RUDE", "Observación Confidencial",
    "Valoración Psicopedagógica detallada", "Dirección de domicilio", "Teléfonos", "Celulares"
  ]
};

// =================================================================================================
// 14. BALANCEADOR INTELIGENTE DE AULAS (PARALELOS)
// =================================================================================================

const BALANCEADOR_CONFIG = {
  CLAVE_HABILITADA: "BALANCEADOR_HABILITADO",
  RATIO_GENERO_OBJETIVO: 0.5,
  MAX_CASOS_DUA_POR_AULA: 3
};

// =================================================================================================
// 14. LÍMITES OPERATIVOS Y UMBRALES
// =================================================================================================

const LIMITES = {
  AUDITORIA_MAX_REGISTROS: 500,
  ERRORES_MAX_REGISTROS: 200,
  ENTREVISTAS_PROXIMAS: 6,
  DIAS_DOCUMENTOS_PENDIENTES: 7,
  DIAS_PROCESO_ESTANCADO: 14,
  PORCENTAJE_CUPO_CRITICO: 90,
  PORCENTAJE_CUPO_ADVERTENCIA: 75,
  DIAS_PLAZO_MATRICULA: 5,
  DIAS_ANTICIPACION_AGENDA: 60,
  MAX_CITAS_ENTREVISTADOR_POR_TURNO: 5
};


// =================================================================================================
// 15. CUESTIONARIO IPDE 2026 (PERSONALIDAD / SECUNDARIA)
// =================================================================================================

const IPDE_ESCALAS = {
  PARANOIDE: {
    nombre: "Paranoide",
    descripcion: "Suspicacia, desconfianza hacia los demás, hipersensibilidad",
    items: [
      { num: 2, clave: "F" }, { num: 14, clave: "F" }, { num: 36, clave: "V" },
      { num: 38, clave: "V" }, { num: 58, clave: "V" }, { num: 66, clave: "V" }, { num: 72, clave: "V" }
    ],
    maxPuntaje: 7,
    umbralAlerta: 3
  },
  ESQUIZOIDE: {
    nombre: "Esquizoide",
    descripcion: "Aislamiento social, desapego afectivo, preferencia por la soledad",
    items: [
      { num: 1, clave: "F" }, { num: 12, clave: "V" }, { num: 21, clave: "F" },
      { num: 31, clave: "V" }, { num: 46, clave: "V" }, { num: 57, clave: "F" }, { num: 77, clave: "F" }
    ],
    maxPuntaje: 7,
    umbralAlerta: 3
  },
  ESQUIZOTIPICO: {
    nombre: "Esquizotípico",
    descripcion: "Pensamiento o conducta excéntrica, suspicacia, experiencias inusuales",
    items: [
      { num: 2, clave: "F" }, { num: 24, clave: "V" }, { num: 30, clave: "V" },
      { num: 52, clave: "V" }, { num: 64, clave: "V" }, { num: 67, clave: "V" },
      { num: 70, clave: "V" }, { num: 71, clave: "F" }, { num: 77, clave: "F" }
    ],
    maxPuntaje: 9,
    umbralAlerta: 4
  },
  HISTRIONICO: {
    nombre: "Histriónico",
    descripcion: "Búsqueda excesiva de atención, emocionalidad desbordada, teatralidad",
    items: [
      { num: 5, clave: "V" }, { num: 10, clave: "V" }, { num: 17, clave: "V" },
      { num: 26, clave: "V" }, { num: 28, clave: "V" }, { num: 35, clave: "F" },
      { num: 44, clave: "V" }, { num: 45, clave: "V" }
    ],
    maxPuntaje: 8,
    umbralAlerta: 3
  },
  ANTISOCIAL: {
    nombre: "Antisocial",
    descripcion: "Dificultad con normas y figuras de autoridad, impulsividad, escasa empatía",
    items: [
      { num: 11, clave: "F" }, { num: 18, clave: "F" }, { num: 20, clave: "V" },
      { num: 29, clave: "V" }, { num: 47, clave: "V" }, { num: 56, clave: "V" }, { num: 74, clave: "V" }
    ],
    maxPuntaje: 7,
    umbralAlerta: 3
  },
  NARCISISTA: {
    nombre: "Narcisista",
    descripcion: "Sentido de superioridad, necesidad de admiración, baja tolerancia a la crítica",
    items: [
      { num: 7, clave: "F" }, { num: 9, clave: "V" }, { num: 15, clave: "V" },
      { num: 22, clave: "V" }, { num: 37, clave: "V" }, { num: 55, clave: "V" },
      { num: 61, clave: "V" }, { num: 65, clave: "V" }, { num: 68, clave: "V" }
    ],
    maxPuntaje: 9,
    umbralAlerta: 4
  },
  LIMITE: {
    nombre: "Límite (Borderline)",
    descripcion: "Inestabilidad emocional, impulsividad, relaciones intensas y cambiantes",
    items: [
      { num: 4, clave: "V" }, { num: 8, clave: "V" }, { num: 13, clave: "V" },
      { num: 25, clave: "F" }, { num: 40, clave: "V" }, { num: 43, clave: "V" },
      { num: 53, clave: "V" }, { num: 60, clave: "V" }, { num: 75, clave: "V" }
    ],
    maxPuntaje: 9,
    umbralAlerta: 4
  },
  OBSESIVO_COMPULSIVO: {
    nombre: "Obsesivo-Compulsivo",
    descripcion: "Perfeccionismo excesivo, rigidez, preocupación por reglas y control",
    items: [
      { num: 3, clave: "F" }, { num: 19, clave: "V" }, { num: 23, clave: "V" },
      { num: 32, clave: "V" }, { num: 41, clave: "V" }, { num: 48, clave: "V" },
      { num: 54, clave: "V" }, { num: 59, clave: "V" }
    ],
    maxPuntaje: 8,
    umbralAlerta: 4
  },
  DEPENDENCIA: {
    nombre: "Dependencia",
    descripcion: "Sumisión, necesidad de aprobación constante, temor a la autonomía",
    items: [
      { num: 6, clave: "V" }, { num: 33, clave: "V" }, { num: 42, clave: "V" },
      { num: 49, clave: "V" }, { num: 50, clave: "V" }, { num: 62, clave: "V" },
      { num: 69, clave: "F" }, { num: 73, clave: "V" }
    ],
    maxPuntaje: 8,
    umbralAlerta: 3
  },
  EVITACION: {
    nombre: "Evitación",
    descripcion: "Inhibición social, temor al rechazo o evaluación negativa, timidez marcada",
    items: [
      { num: 16, clave: "V" }, { num: 27, clave: "V" }, { num: 34, clave: "V" },
      { num: 38, clave: "V" }, { num: 39, clave: "V" }, { num: 51, clave: "V" },
      { num: 63, clave: "V" }, { num: 76, clave: "V" }
    ],
    maxPuntaje: 8,
    umbralAlerta: 4
  }
};

const IPDE_PREGUNTAS = [
  { num: 1, texto: "Normalmente me divierto y disfruto de la vida" },
  { num: 2, texto: "Confió en la gente que conozco" },
  { num: 3, texto: "No soy minucioso con los detalles pequeños" },
  { num: 4, texto: "No puedo decir qué tipo de persona quiero ser" },
  { num: 5, texto: "Muestro mis sentimientos a todo el mundo" },
  { num: 6, texto: "Dejo que los demás tomen decisiones importantes por mí" },
  { num: 7, texto: "Me preocupo si oigo malas noticias sobre alguien que conozco" },
  { num: 8, texto: "Ceder a algunos de mis impulsos me causa problemas" },
  { num: 9, texto: "Mucha gente que conozco me envidia" },
  { num: 10, texto: "Doy mi opinión general sobre las cosas y no me preocupo por los detalles" },
  { num: 11, texto: "Nunca me han llevado a la dirección" },
  { num: 12, texto: "La gente cree que soy frio y distante" },
  { num: 13, texto: "Me meto en relaciones muy intensas, pero poco duraderas" },
  { num: 14, texto: "La mayoría de la gente es justa y honesta conmigo" },
  { num: 15, texto: "La gente tiene una gran opinión sobre mí" },
  { num: 16, texto: "Me siento molesto y fuera de lugar en situaciones sociales" },
  { num: 17, texto: "Me siento fácilmente influido por lo que me rodea" },
  { num: 18, texto: "Normalmente me siento mal cuando hago daño o molesto a alguien" },
  { num: 19, texto: "Me resulta muy difícil botar las cosas" },
  { num: 20, texto: "A veces he rechazado una oportunidad incluso aunque estuviera esperándola" },
  { num: 21, texto: "Cuando me alaban o critican demuestro mi reacción a los demás" },
  { num: 22, texto: "Uso a la gente para lograr lo que quiero" },
  { num: 23, texto: "Paso demasiado tiempo tratando de hacer las cosas perfectamente" },
  { num: 24, texto: "A menudo la gente se ríe de mí, a mis espaldas" },
  { num: 25, texto: "Nunca he amenazado con suicidarme, ni me he autolesionado a propósito" },
  { num: 26, texto: "Mis sentimientos son como el tiempo, siempre están cambiando" },
  { num: 27, texto: "Para evitar críticas prefiero trabajar solo" },
  { num: 28, texto: "Me gusta vestirme para destacar entre la gente" },
  { num: 29, texto: "Mentiría o haría trampa para lograr mis propósitos" },
  { num: 30, texto: "Soy más supersticioso que la mayoría de la gente" },
  { num: 31, texto: "Tengo poco o ningún deseo de relacionarme con la gente" },
  { num: 32, texto: "La gente cree que soy demasiado estricto con las reglas y normas" },
  { num: 33, texto: "Generalmente me siento incómodo o desvalido si estoy solo" },
  { num: 34, texto: "No me gusta relacionarme con la gente hasta que no estoy seguro de que les gusto" },
  { num: 35, texto: "No me gusta ser el centro de atención" },
  { num: 36, texto: "Creo que la persona que quiero me puede traicionar" },
  { num: 37, texto: "La gente piensa que tengo un alto concepto de mi mismo" },
  { num: 38, texto: "Cuido mucho lo que les digo a los demás sobre mi" },
  { num: 39, texto: "Me preocupa mucho no gustar a la gente" },
  { num: 40, texto: "A menudo siento un vacio por dentro" },
  { num: 41, texto: "Estudio tanto que no tengo tiempo para nada más" },
  { num: 42, texto: "Me da miedo que me dejen y tener que cuidar de mi" },
  { num: 43, texto: "Tengo ataques de ira o enfado" },
  { num: 44, texto: "Tengo fama de que me gusta coquetear" },
  { num: 45, texto: "Me siento muy unido a gente que acabo de conocer" },
  { num: 46, texto: "Prefiero las actividades que pueda hacer por mi mismo" },
  { num: 47, texto: "Pierdo el control y me meto en peleas" },
  { num: 48, texto: "La gente piensa que soy tacaño con mi dinero" },
  { num: 49, texto: "Con frecuencia busco consejos o recomendaciones sobre decisiones de la vida cotidiana" },
  { num: 50, texto: "Para caer bien a la gente me ofrezco a hacer cosas desagradables" },
  { num: 51, texto: "Tengo miedo a ponerme en ridículo ante gente conocida" },
  { num: 52, texto: "A menudo confundo objetos o sombras con gente" },
  { num: 53, texto: "Soy muy emocional y caprichoso" },
  { num: 54, texto: "Me resulta difícil acostumbrarme a hacer cosas nuevas" },
  { num: 55, texto: "Sueño con ser famoso" },
  { num: 56, texto: "Me arriesgo y hago cosas temerarias" },
  { num: 57, texto: "Todo el mundo necesita uno o dos amigos para ser feliz" },
  { num: 58, texto: "Descubro amenazas ocultas en lo que me dicen algunas personas" },
  { num: 59, texto: "Normalmente trato de que la gente haga las cosas a mi manera" },
  { num: 60, texto: "Cuando estoy estresado las cosas que me rodean no me parecen reales" },
  { num: 61, texto: "Me enojo cuando la gente no quiere hacer lo que le pido" },
  { num: 62, texto: "Cuando termino una relación tengo que empezar otra rápidamente" },
  { num: 63, texto: "Evito las actividades que no me resulten familiares para no sentirme molesto tratando de hacerlas" },
  { num: 64, texto: "Doy mi opinión general sobre las cosas y no me preocupo por los detalles" },
  { num: 65, texto: "Prefiero asociarme con gente de talento" },
  { num: 66, texto: "He sido víctima de ataques injustos sobre mi carácter o mi reputación" },
  { num: 67, texto: "No suelo mostrar mis emociones" },
  { num: 68, texto: "Hago cosas para que la gente me admire" },
  { num: 69, texto: "Suelo ser capaz de iniciar mis propios proyectos" },
  { num: 70, texto: "La gente piensa que soy extraño, raro o excéntrico" },
  { num: 71, texto: "Me siento cómodo en situaciones sociales" },
  { num: 72, texto: "Mantengo rencores contra la gente durante años" },
  { num: 73, texto: "Me resulta difícil no estar de acuerdo con las personas de las que dependo" },
  { num: 74, texto: "Me resulta difícil no meterme en líos" },
  { num: 75, texto: "Llego al extremo para evitar que la gente me deje" },
  { num: 76, texto: "Cuando conozco a alguien no hablo mucho" },
  { num: 77, texto: "Tengo amigos muy cercanos e íntimos" }
];

/**
 * Calcula determinísticamente los puntajes de las 10 escalas del IPDE
 * a partir de un mapa de respuestas { "1": "V", "2": "F", ... }.
 * @param {Object|Array} respuestas Mapa o arreglo de respuestas (1 a 77).
 * @return {Object} { respuestas, escalas, totalAlertas, alertasLista }
 */
function calcularResultadosIpde(respuestas) {
  const itemsMap = {};
  if (Array.isArray(respuestas)) {
    respuestas.forEach(function(r, idx) {
      if (typeof r === "object" && r !== null) {
        itemsMap[r.num || (idx + 1)] = String(r.val || r.valor || r.resp || "").toUpperCase();
      } else {
        itemsMap[idx + 1] = String(r || "").toUpperCase();
      }
    });
  } else if (typeof respuestas === "object" && respuestas !== null) {
    Object.keys(respuestas).forEach(function(k) {
      itemsMap[k] = String(respuestas[k] || "").toUpperCase();
    });
  }

  const escalasResultado = {};
  let totalAlertas = 0;
  const alertasLista = [];

  Object.keys(IPDE_ESCALAS).forEach(function(clave) {
    const esc = IPDE_ESCALAS[clave];
    let puntaje = 0;
    const itemsPositivos = [];

    esc.items.forEach(function(it) {
      const respPostulante = itemsMap[it.num] || "";
      if (respPostulante === it.clave) {
        puntaje++;
        itemsPositivos.push(it.num);
      }
    });

    const porcentaje = Math.round((puntaje / esc.maxPuntaje) * 100);
    const esAlerta = puntaje >= esc.umbralAlerta;
    let nivelRiesgo = "BAJO";
    if (puntaje >= esc.umbralAlerta) {
      nivelRiesgo = "ALTO";
      totalAlertas++;
      alertasLista.push({ escala: esc.nombre, puntaje: puntaje, max: esc.maxPuntaje, items: itemsPositivos });
    } else if (puntaje === esc.umbralAlerta - 1 && esc.umbralAlerta > 2) {
      nivelRiesgo = "MODERADO";
    }

    escalasResultado[clave] = {
      clave: clave,
      nombre: esc.nombre,
      descripcion: esc.descripcion,
      puntaje: puntaje,
      maxPuntaje: esc.maxPuntaje,
      umbralAlerta: esc.umbralAlerta,
      porcentaje: porcentaje,
      esAlerta: esAlerta,
      nivelRiesgo: nivelRiesgo,
      itemsPositivos: itemsPositivos
    };
  });

  return {
    respuestas: itemsMap,
    escalas: escalasResultado,
    totalAlertas: totalAlertas,
    alertasLista: alertasLista
  };
}

// =================================================================================================
// FIN DE 01_Config.gs v3
// =================================================================================================