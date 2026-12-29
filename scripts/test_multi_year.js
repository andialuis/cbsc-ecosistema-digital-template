/**
 * Suite de pruebas unitarias y de integración multi-gestión (2027+) para Apps Script.
 * Ejecuta los archivos reales del ecosistema en contextos `vm` aislados de Node.js
 * con mocks de PropertiesService, CacheService, DriveApp, SpreadsheetApp, Utilities, Logger y Session.
 *
 * Uso:
 *   node scripts/test_multi_year.js
 *   REPO_ROOT=/ruta/al/repo node scripts/test_multi_year.js
 */
"use strict";

const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const REPO_ROOT = process.env.REPO_ROOT
  ? path.resolve(process.env.REPO_ROOT)
  : path.resolve(__dirname, "..");

function createMockDriveAndSheets() {
  let seq = 1;
  const filesById = new Map();
  const foldersById = new Map();
  const spreadsheetsById = new Map();

  function makeIterator(arr) {
    let i = 0;
    return {
      hasNext: () => i < arr.length,
      next: () => arr[i++]
    };
  }

  function makeFile(id, name, content = "", mimeType = "application/json", parentId = "ROOT") {
    const file = {
      _id: id,
      _name: name,
      _content: content,
      _mimeType: mimeType,
      _parentId: parentId,
      getId: () => file._id,
      getName: () => file._name,
      getUrl: () => `https://drive.google.com/file/d/${file._id}/view`,
      setContent: (txt) => { file._content = String(txt); return file; },
      setDescription: () => file,
      getBlob: () => ({ getDataAsString: () => file._content }),
      moveTo: (folder) => { file._parentId = folder.getId(); return file; }
    };
    filesById.set(id, file);
    return file;
  }

  function makeFolder(id, name, parentId = "ROOT") {
    const folder = {
      _id: id,
      _name: name,
      _parentId: parentId,
      getId: () => folder._id,
      getName: () => folder._name,
      getUrl: () => `https://drive.google.com/drive/folders/${folder._id}`,
      setDescription: () => folder,
      getFoldersByName: (n) => makeIterator([...foldersById.values()].filter((f) => f._parentId === folder._id && f._name === n)),
      getFilesByName: (n) => makeIterator([...filesById.values()].filter((f) => f._parentId === folder._id && f._name === n)),
      createFolder: (n) => makeFolder(`FLD_${seq++}_${n}`, n, folder._id),
      createFile: (n, c, m) => makeFile(`FILE_${seq++}_${n}`, n, c, m, folder._id),
      addFile: (file) => { file._parentId = folder._id; },
      removeFile: () => {}
    };
    foldersById.set(id, folder);
    return folder;
  }

  const rootFolder = makeFolder("ROOT", "My Drive", null);

  function makeSheet(name) {
    const sh = {
      _name: name,
      _rows: [],
      getName: () => sh._name,
      setName: (n) => { sh._name = n; return sh; },
      getLastRow: () => sh._rows.length,
      appendRow: (r) => { sh._rows.push(r); return sh; },
      setFrozenRows: () => sh,
      getRange: () => {
        const range = {
          setValues: () => range,
          setValue: () => range,
          setBackground: () => range,
          setFontColor: () => range,
          setFontWeight: () => range,
          setHorizontalAlignment: () => range
        };
        return range;
      },
      getDataRange: () => ({ getValues: () => sh._rows })
    };
    return sh;
  }

  function makeSpreadsheet(name) {
    const id = `SS_${seq++}_${name.replace(/\s+/g, "_")}`;
    const sheets = [makeSheet("Sheet1")];
    const ss = {
      _id: id,
      _name: name,
      getId: () => id,
      getName: () => name,
      getUrl: () => `https://docs.google.com/spreadsheets/d/${id}/edit`,
      getSheets: () => sheets,
      getSheetByName: (n) => sheets.find((s) => s._name === n) || null,
      insertSheet: (n) => { const s = makeSheet(n); sheets.push(s); return s; }
    };
    spreadsheetsById.set(id, ss);
    makeFile(id, name, "", "application/vnd.google-apps.spreadsheet", "ROOT");
    return ss;
  }

  return {
    filesById,
    foldersById,
    spreadsheetsById,
    DriveApp: {
      getFileById: (id) => {
        if (!filesById.has(id)) throw new Error("File not found: " + id);
        return filesById.get(id);
      },
      getFilesByName: (n) => makeIterator([...filesById.values()].filter((f) => f._name === n)),
      getFolderById: (id) => {
        if (!foldersById.has(id)) throw new Error("Folder not found: " + id);
        return foldersById.get(id);
      },
      getFoldersByName: (n) => makeIterator([...foldersById.values()].filter((f) => f._name === n)),
      getRootFolder: () => rootFolder,
      createFolder: (n) => makeFolder(`FLD_${seq++}_${n}`, n, "ROOT"),
      createFile: (n, c, m) => makeFile(`FILE_${seq++}_${n}`, n, c, m, "ROOT")
    },
    SpreadsheetApp: {
      create: (n) => makeSpreadsheet(n),
      openById: (id) => {
        if (!spreadsheetsById.has(id)) throw new Error("Spreadsheet not found: " + id);
        return spreadsheetsById.get(id);
      }
    }
  };
}

function createIsolatedGasProject(sharedDrive, filesToLoad, extraGlobals = {}) {
  const propsStore = {};
  const cacheStore = {};
  const ctx = {
    console,
    Date,
    Math,
    JSON,
    Object,
    Array,
    String,
    Number,
    Boolean,
    RegExp,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    setTimeout,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: (k) => (Object.prototype.hasOwnProperty.call(propsStore, k) ? propsStore[k] : null),
        setProperty: (k, v) => { propsStore[k] = String(v); },
        deleteProperty: (k) => { delete propsStore[k]; }
      }),
      getUserProperties: () => ({
        getProperty: () => null,
        setProperty: () => {}
      })
    },
    CacheService: {
      getScriptCache: () => ({
        get: (k) => (Object.prototype.hasOwnProperty.call(cacheStore, k) ? cacheStore[k] : null),
        put: (k, v) => { cacheStore[k] = String(v); },
        remove: (k) => { delete cacheStore[k]; }
      })
    },
    DriveApp: sharedDrive.DriveApp,
    SpreadsheetApp: sharedDrive.SpreadsheetApp,
    Logger: { log: () => {} },
    Session: { getActiveUser: () => ({ getEmail: () => "admin@example.edu.bo" }) },
    LockService: {
      getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} })
    },
    Utilities: {
      formatDate: (d) => d.toISOString(),
      DigestAlgorithm: { SHA_256: "SHA_256" },
      Charset: { UTF_8: "UTF_8" }
    },
    ...extraGlobals
  };
  vm.createContext(ctx);
  for (const rel of filesToLoad) {
    const full = path.join(REPO_ROOT, rel);
    const code = fs.readFileSync(full, "utf8");
    vm.runInContext(code, ctx, { filename: rel });
  }
  return { ctx, propsStore, cacheStore };
}

function run() {
  console.log(`Running multi-year tests against: ${REPO_ROOT}`);
  const sharedDrive = createMockDriveAndSheets();

  // Proyecto 1: CONSOLA_SUPER_ADMIN_CBSC
  const adminProj = createIsolatedGasProject(
    sharedDrive,
    ["_SHARED/CBSC_Utils.js", "CONSOLA_SUPER_ADMIN_CBSC/CBSC_Apertura_Gestion.js"],
    {
      esSuperadminEmail: () => true,
      registrarLog: () => {},
      CBSC_Lock: { ejecutarConBloqueo: (_ms, fn) => fn() }
    }
  );

  // Proyecto 2: GESTION_DE_AULAS_VIRTUALES (ScriptProperties y ScriptCache totalmente aislados)
  const aulasProj = createIsolatedGasProject(
    sharedDrive,
    ["_SHARED/CBSC_Utils.js", "GESTION_DE_AULAS_VIRTUALES/Codigo.js"]
  );

  // Proyecto 3: SISTEMA DE CONVIVENCIA ESCOLAR (ScriptProperties y ScriptCache totalmente aislados)
  const convProj = createIsolatedGasProject(
    sharedDrive,
    ["_SHARED/CBSC_Utils.js", "SISTEMA DE CONVIVENCIA ESCOLAR/scripts/ConvivenciaServicio.js"]
  );

  // 1. Gestión por defecto 2027 e inicio 2027-02-01
  assert.strictEqual(adminProj.ctx.CBSC_ObtenerGestionActiva(), "2027", "Default active year must be 2027");
  assert.strictEqual(adminProj.ctx.CBSC_ObtenerFechaInicioGestion(), "2027-02-01", "Default start date must be 2027-02-01");
  assert.strictEqual(aulasProj.ctx.CBSC_ObtenerGestionActiva(), "2027", "Satellite project default must be 2027");
  console.log("  PASS 1: Default year 2027 & start date 2027-02-01");

  // 2. Propagación cross-project via manifiesto compartido en Drive
  const resSet27 = adminProj.ctx.CBSC_EstablecerGestionActiva("2027", "2027-02-03");
  assert.strictEqual(resSet27.propagadoDrive, true, "Setting active year must write shared Drive manifest");
  const resReg = adminProj.ctx.CBSC_RegistrarIDRecurso("MASTER_ASISTENCIAS", "ID_MASTER_2027_OK_XYZ");
  assert.strictEqual(resReg.propagadoDrive, true, "Registering resource ID must update shared Drive manifest");

  aulasProj.ctx.CBSC_InvalidarCacheRecursos();
  assert.strictEqual(aulasProj.ctx.CBSC_ObtenerFechaInicioGestion(), "2027-02-03", "Project 2 must read updated start date from Drive manifest");
  assert.strictEqual(aulasProj.ctx.CBSC_ResolverIDRecurso("MASTER_ASISTENCIAS", "FALLBACK"), "ID_MASTER_2027_OK_XYZ", "Project 2 must resolve ID from Drive manifest");
  console.log("  PASS 2: Cross-project propagation via CBSC_ECOSISTEMA_MANIFIESTO.json");

  // 3. Cambio dinámico a 2028 propagado al segundo proyecto aislado
  adminProj.ctx.CBSC_EstablecerGestionActiva("2028", "2028-02-07");
  convProj.ctx.CBSC_InvalidarCacheRecursos();
  assert.strictEqual(convProj.ctx.CBSC_ObtenerGestionActiva(), "2028", "Project 3 must switch to 2028 via shared Drive manifest");
  assert.strictEqual(convProj.ctx.CBSC_ObtenerFechaInicioGestion(), "2028-02-07", "Project 3 must see 2028-02-07");
  assert.strictEqual(convProj.ctx._normalizarFechaHistoricaCBSC_("15-mar"), "2028-03-15", "Short date parser must follow 2028");
  // Restaurar a 2027 para las pruebas de filtros
  adminProj.ctx.CBSC_EstablecerGestionActiva("2027", "2027-02-01");
  aulasProj.ctx.CBSC_InvalidarCacheRecursos();
  convProj.ctx.CBSC_InvalidarCacheRecursos();
  assert.strictEqual(aulasProj.ctx._normalizarFechaHistoricaCBSC_("15-mar"), "2027-03-15", "Short date parser must follow 2027");
  console.log("  PASS 3: Dynamic switch to 2028 & back to 2027 + short date parser");

  // 4. Filtros estrictos de aulas en gestión 2027 (no mezclar 2026 ni 2028 ni enero 2027)
  assert.strictEqual(aulasProj.ctx.esFechaGestion2026_("2026-05-10"), false, "Must reject 2026-05-10");
  assert.strictEqual(aulasProj.ctx.esFechaGestion2026_("2027-01-15"), false, "Must reject 2027-01-15 (pre-school)");
  assert.strictEqual(aulasProj.ctx.esFechaGestion2026_("2028-02-10"), false, "Must reject 2028-02-10");
  assert.strictEqual(aulasProj.ctx.esFechaGestion2026_("2027-02-01"), true, "Must accept 2027-02-01");
  assert.strictEqual(aulasProj.ctx.esFechaGestion2026_("2027-06-15"), true, "Must accept 2027-06-15");
  assert.strictEqual(aulasProj.ctx.esFechaGestion2026_("15/03/2027"), true, "Must accept 15/03/2027");
  assert.strictEqual(aulasProj.ctx.esFechaGestion2026_(new Date(2027, 1, 1)), true, "Must accept local Date 2027-02-01");
  assert.strictEqual(aulasProj.ctx.esFechaGestion2026_(new Date(2026, 5, 10)), false, "Must reject local Date 2026-06-10");

  assert.strictEqual(convProj.ctx.esAulaGestion2026_("", "Aula 2026", ""), false, "Convivencia must reject Aula 2026");
  assert.strictEqual(convProj.ctx.esAulaGestion2026_("", "Aula 2027", ""), true, "Convivencia must accept Aula 2027");
  assert.strictEqual(convProj.ctx.esAulaGestion2026_("2026-09-01", "Matemática", ""), false, "Convivencia must reject 2026 date");
  assert.strictEqual(convProj.ctx.esAulaGestion2026_("2027-03-10", "Matemática", ""), true, "Convivencia must accept 2027 date");
  assert.strictEqual(convProj.ctx.esAulaGestion2026_("2028-03-10", "Matemática", ""), false, "Convivencia must reject 2028 date");
  console.log("  PASS 4: Strict 2027 filtering in Utils, Aulas Virtuales, and Convivencia");

  // 5. Apertura de Gestión idempotente y por fases
  const r1 = adminProj.ctx.adminIniciarAperturaNuevaGestion({ anioDestino: 2027, fase: "ESTRUCTURA_BASE" });
  const foldersAfter1 = sharedDrive.foldersById.size;
  const filesAfter1 = sharedDrive.filesById.size;
  assert.strictEqual(r1.exito, true, "First ESTRUCTURA_BASE must succeed");
  assert.ok(r1.padronCentral && r1.padronCentral.id, "Must create PADRON_CENTRAL");
  assert.ok(r1.librosCentralizadores.CENTRALIZADOR_PRIMARIA_TM, "Must create CENTRALIZADOR_PRIMARIA_TM");
  assert.ok(r1.recursos.MASTER_ASISTENCIAS, "Must create MASTER_ASISTENCIAS");
  assert.ok(r1.recursos.CLASSROOM_MASTER, "Must create CLASSROOM_MASTER");
  assert.ok(r1.recursos.CONVIVENCIA_FALTAS_DB, "Must create CONVIVENCIA_FALTAS_DB");
  assert.ok(r1.recursos.CIRCULARES_DB, "Must create CIRCULARES_DB");
  assert.ok(r1.recursos.ENTREGA_DOCUMENTOS_DB, "Must create ENTREGA_DOCUMENTOS_DB");
  assert.ok(r1.recursos.CITACIONES_DB, "Must create CITACIONES_DB");
  assert.ok(r1.recursos.MESA_AYUDA_DB, "Must create MESA_AYUDA_DB");

  const r2 = adminProj.ctx.adminIniciarAperturaNuevaGestion({ anioDestino: 2027, fase: "ESTRUCTURA_BASE" });
  assert.strictEqual(sharedDrive.foldersById.size, foldersAfter1, "Re-running ESTRUCTURA_BASE must not duplicate folders");
  assert.strictEqual(sharedDrive.filesById.size, filesAfter1, "Re-running ESTRUCTURA_BASE must not duplicate spreadsheets");
  assert.strictEqual(r2.padronCentral.id, r1.padronCentral.id, "Re-running must preserve PADRON_CENTRAL ID");

  // Also test satellite project resolves newly provisioned IDs after invalidating cache
  const r3 = adminProj.ctx.adminIniciarAperturaNuevaGestion({ anioDestino: 2029, fase: "ESTRUCTURA_BASE", activarInmediatamente: true });
  assert.strictEqual(r3.exito, true);
  aulasProj.ctx.CBSC_InvalidarCacheRecursos();
  assert.strictEqual(aulasProj.ctx.CBSC_ObtenerGestionActiva(), "2029", "activarInmediatamente must propagate 2029");
  assert.strictEqual(aulasProj.ctx.CBSC_ResolverIDRecurso("PADRON_CENTRAL", "X"), r3.padronCentral.id, "Satellite must resolve 2029 PADRON_CENTRAL");
  assert.strictEqual(aulasProj.ctx.CBSC_ResolverIDRecurso("CLASSROOM_MASTER", "X"), r3.recursos.CLASSROOM_MASTER.id, "Satellite must resolve 2029 CLASSROOM_MASTER");
  console.log("  PASS 5: Idempotent phased Apertura Gestion & full satellite manifest propagation");

  // 6. Inmunidad al orden de carga alfabético en Google Apps Script
  const reversedCirc = createIsolatedGasProject(
    sharedDrive,
    ["SISTEMA_CIRCULARES_COMUNICACIONES_CBSC/Codigo.js", "_SHARED/CBSC_Utils.js"]
  );
  const cfgCirc = vm.runInContext("CONFIG_CIRCULARES", reversedCirc.ctx);
  assert.strictEqual(cfgCirc.GESTION_ACTUAL, "2027", "CONFIG_CIRCULARES.GESTION_ACTUAL must evaluate to 2027 even when loaded before CBSC_Utils.js");
  assert.strictEqual(reversedCirc.ctx.CBSC_ObtenerGestionActiva(), "2029", "After full load, shared Drive manifest (2029) must take effect");

  const reversedPadron = createIsolatedGasProject(
    sharedDrive,
    ["GESTOR_PADRON_LISTA_NUBE_CBSC/CBSC_Padron_Codigo.js", "_SHARED/CBSC_Utils.js"]
  );
  const cfgPad = vm.runInContext("CBSC_CONFIG", reversedPadron.ctx);
  assert.strictEqual(cfgPad.GESTION, "2027", "CBSC_CONFIG.GESTION must evaluate to 2027 without throwing when loaded before CBSC_Utils.js");
  console.log("  PASS 6: GAS alphabetical load-order safety (no TypeError before CBSC_Utils.js evaluates)");

  console.log("ALL MULTI-YEAR TESTS PASSED.");
}

run();
