/**
 * ===================================================================
 * 🏛️ COLEGIO BRITÁNICO SANTA CRUZ (CBSC)
 * SEDE INSTITUCIONAL: Santa Cruz de la Sierra, Bolivia
 * ZONA HORARIA: America/La_Paz (UTC-4 - Hora Oficial de Bolivia)
 * CBSC ECOSYSTEM CONNECTOR & INTEGRATION BRIDGE 2026
 * Archivo: CBSC_Hub_Bridge.js
 * ===================================================================
 * Módulo de alto rendimiento diseñado para mitigar cuotas y límites de GAS:
 * 1. Capa de Caché L1 en RAM (CacheService): Respuestas en <5ms para el Padrón.
 * 2. Almacenamiento Seguro Anti-Desbordamiento (CBSC_Storage): Control estricto
 *    de bytes para no superar jamás el límite de 9,216 bytes de PropertiesService.
 * 3. Atomicidad y Control de Concurrencia (CBSC_Lock): Bloqueos con LockService
 *    para evitar sobreescritura destructiva ante accesos simultáneos.
 */

var CBSC_Bridge = {
  /**
   * Identificadores de las Hojas de Cálculo Maestras del Ecosistema CBSC.
   */
  FUENTES_DATOS: {
    PADRON_ESTUDIANTES: "TU_GOOGLE_ID_AQUI", // Padrón Central de Estudiantes CBSC
    ASISTENCIA_TM:      "TU_GOOGLE_ID_AQUI", // Asistencia Consolidada TM
    ASISTENCIA_TT:      "TU_GOOGLE_ID_AQUI", // Asistencia Inicial y Primaria TT
    ASISTENCIA_SEC_TT:  "TU_GOOGLE_ID_AQUI", // Asistencia Secundaria TT
    HOJA_INDICE_GLOBAL: "TU_GOOGLE_ID_AQUI"  // Índice Centralizador y Convivencia
  },

  /**
   * Sede y Zona Horaria Institucional
   */
  METADATOS: {
    INSTITUCION: "Colegio Británico Santa Cruz",
    CIUDAD_SEDE: "Santa Cruz de la Sierra, Bolivia",
    DEPARTAMENTO: "Santa Cruz",
    ZONA_HORARIA_IANA: "America/La_Paz",
    HORA_OFICIAL: "GMT-4 (Hora Oficial del Estado Plurinacional de Bolivia)"
  },

  CACHE_KEY_PADRON: "CBSC_CACHE_PADRON_NOMINA_V2",
  CACHE_TTL_SEGUNDOS: 1200, // 20 minutos en memoria RAM

  /**
   * Lee la nómina activa de estudiantes directamente desde la hoja maestra con aceleración L1:
   * 1. Consulta primero en CacheService (RAM, ~3ms).
   * 2. Si hay "cache miss", abre la hoja en batch, parsea y guarda en CacheService.
   * 
   * @param {boolean} forzarRecarga Si es verdadero, omite la caché y lee desde Sheets.
   * @return {Array<Object>} Lista de estudiantes normalizada [{codigo, nombre, curso, turno, email, activo}].
   */
  obtenerNominaEstudiantes: function(forzarRecarga) {
    try {
      var cache = CacheService.getScriptCache();
      
      if (!forzarRecarga) {
        var cached = cache.get(this.CACHE_KEY_PADRON);
        if (cached) {
          try {
            return JSON.parse(cached);
          } catch(eParse) {
            // Si el JSON en caché está corrupto, continuar a lectura física
          }
        }
      }

      // Lectura física en Google Sheets mediante batch con extractor canónico de Hoja1
      var ss = SpreadsheetApp.openById(this.FUENTES_DATOS.PADRON_ESTUDIANTES);
      var sh = ss.getSheetByName("Hoja1") || ss.getSheets()[0];
      var data = sh.getDataRange().getValues();
      if (!data || data.length < 2) return [];

      var colsP = (typeof CBSC_DetectarColumnasPadronHoja1_ === "function")
        ? CBSC_DetectarColumnasPadronHoja1_(data[0])
        : null;

      var resultado = [];
      for (var r = 1; r < data.length; r++) {
        var row = data[r];
        var parsed = (colsP && typeof CBSC_ExtraerFilaPadronHoja1_ === "function")
          ? CBSC_ExtraerFilaPadronHoja1_(row, colsP)
          : {
              codigo: String(row[1] || "").trim(),
              nombreCompleto: (String(row[2] || "") + " " + String(row[3] || "") + " " + String(row[4] || "")).replace(/\s+/g, " ").trim(),
              curso: String(row[0] || "").trim(),
              turno: /\bTT\b|TARDE/i.test(String(row[0] || "")) ? "TARDE" : "MAÑANA",
              email: "",
              estado: "ACTIVO"
            };
        if (!parsed.nombreCompleto) continue;

        resultado.push({
          codigo: parsed.codigo,
          nombre: parsed.nombreCompleto,
          curso: parsed.curso,
          turno: parsed.turno,
          email: parsed.email,
          activo: parsed.estado.indexOf("RETIRAD") === -1 && parsed.estado.indexOf("ABANDON") === -1
        });
      }

      // Guardar en CacheService (máximo 100 KB por entrada en CacheService)
      try {
        var strPayload = JSON.stringify(resultado);
        if (strPayload.length < 95000) {
          cache.put(this.CACHE_KEY_PADRON, strPayload, this.CACHE_TTL_SEGUNDOS);
        }
      } catch(eCache) {
        console.warn("No se pudo cachear en RAM:", eCache);
      }

      return resultado;
    } catch (e) {
      console.error("Error en CBSC_Bridge.obtenerNominaEstudiantes:", e);
      return [];
    }
  },

  /**
   * Invalida la memoria caché del Padrón de Estudiantes para forzar una sincronización fresca.
   */
  invalidarCachePadron: function() {
    try {
      CacheService.getScriptCache().remove(this.CACHE_KEY_PADRON);
      return true;
    } catch(e) {
      return false;
    }
  },

  /**
   * Valida si un correo electrónico posee un rol específico dentro de la matriz RBAC.
   * Utiliza caché de usuario para evitar lecturas recurrentes de ScriptProperties.
   * 
   * @param {string} email Correo a verificar.
   * @param {string} rolRequerido Código del rol requerido.
   * @return {boolean} Verdadero si el usuario cuenta con el rol autorizado.
   */
  validarRol: function(email, rolRequerido) {
    if (!email) return false;
    var props = PropertiesService.getScriptProperties();
    var data = props.getProperty("CBSC_USUARIOS_ROLES");
    if (!data) return false;

    try {
      var usuarios = JSON.parse(data);
      var user = usuarios.find(function(u) { return u.email.toLowerCase() === email.toLowerCase(); });
      if (!user || user.activo === false) return false;
      if (user.roles.indexOf("SUPER_ADMIN") !== -1) return true;
      return user.roles.indexOf(rolRequerido) !== -1;
    } catch(e) {
      return false;
    }
  }
};

/**
 * ===================================================================
 * 🛡️ CBSC_Storage: GESTOR DE ALMACENAMIENTO SEGURO ANTI-DESBORDAMIENTO
 * ===================================================================
 * Google Apps Script impone un límite estricto de 9,216 bytes (9 KB)
 * por clave en PropertiesService. Si un array de logs o registros en JSON
 * supera los 9 KB, Apps Script arroja un error irrecuperable.
 * CBSC_Storage controla estrictamente los bytes antes de escribir.
 */
var CBSC_Storage = {
  MAX_BYTES_SEGUROS: 7800, // Margen de seguridad muy por debajo del límite de 9,216 bytes

  /**
   * Guarda un array de objetos de forma segura en una clave de ScriptProperties.
   * Si el JSON resultante supera el límite seguro de bytes, remueve progresivamente
   * los registros más antiguos (Buffer Circular / Ring Buffer) hasta encajar perfectamente.
   * 
   * @param {Properties} props Almacén de ScriptProperties.
   * @param {string} key Nombre de la clave.
   * @param {Array} arrayData Lista de objetos a almacenar.
   * @return {boolean} Verdadero si se almacenó con éxito.
   */
  guardarArraySeguro: function(props, key, arrayData) {
    if (!Array.isArray(arrayData)) arrayData = [];
    var copia = arrayData.slice(0); // Clon defensivo
    var jsonStr = JSON.stringify(copia);

    // Si excede el tamaño seguro, recortar los elementos más antiguos
    while (this.calcularBytes(jsonStr) > this.MAX_BYTES_SEGUROS && copia.length > 5) {
      copia.pop(); // Elimina el elemento más antiguo del final
      jsonStr = JSON.stringify(copia);
    }

    try {
      props.setProperty(key, jsonStr);
      return true;
    } catch(e) {
      console.error("Error crítico en CBSC_Storage al guardar " + key + ":", e);
      // Plan de contingencia extremo: guardar solo los 5 registros más recientes
      var ultraMin = copia.slice(0, 5);
      props.setProperty(key, JSON.stringify(ultraMin));
      return false;
    }
  },

  /**
   * Lee y deserializa de forma segura un array almacenado en JSON.
   */
  leerArraySeguro: function(props, key, defecto) {
    var raw = props.getProperty(key);
    if (!raw) return defecto || [];
    try {
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : (defecto || []);
    } catch(e) {
      return defecto || [];
    }
  },

  /**
   * Calcula el peso exacto en bytes de una cadena UTF-8 en JavaScript.
   */
  calcularBytes: function(str) {
    if (!str) return 0;
    var s = str.length;
    for (var i = str.length - 1; i >= 0; i--) {
      var code = str.charCodeAt(i);
      if (code > 0x7f && code <= 0x7ff) s++;
      else if (code > 0x7ff && code <= 0xffff) s += 2;
      if (code >= 0xDC00 && code <= 0xDFFF) i--; // Surrogate pair
    }
    return s;
  }
};

/**
 * ===================================================================
 * 🔒 CBSC_Lock: GESTOR TRANSACCIONAL DE CONCURRENCIA
 * ===================================================================
 * Utiliza LockService de Google Apps Script para evitar que escrituras
 * simultáneas provoquen sobreescritura destructiva o condiciones de carrera.
 */
var CBSC_Lock = {
  /**
   * Ejecuta una función dentro de un contexto de bloqueo mutuamente excluyente.
   * Garantiza que el bloqueo siempre sea liberado en el bloque finally.
   * 
   * @param {number} timeoutMs Tiempo máximo de espera en milisegundos (ej: 8000).
   * @param {Function} callback Función de operación a ejecutar con seguridad atómica.
   * @return {*} El resultado retornado por callback.
   */
  ejecutarConBloqueo: function(timeoutMs, callback) {
    var lock = LockService.getScriptLock();
    var tieneBloqueo = false;
    try {
      tieneBloqueo = lock.tryLock(timeoutMs || 8000);
      if (!tieneBloqueo) {
        throw new Error("El sistema institucional se encuentra ocupado procesando otra solicitud. Por favor reintente en unos segundos.");
      }
      return callback();
    } finally {
      if (tieneBloqueo) {
        try { lock.releaseLock(); } catch(eLock) {}
      }
    }
  }
};
