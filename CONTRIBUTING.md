# Guía de Contribución al Ecosistema Digital CBSC 2026
### Colegio Británico Santa Cruz · Santa Cruz de la Sierra, Bolivia

¡Gracias por tu interés en contribuir al Ecosistema Digital CBSC! Este proyecto monorepo contiene más de 20 aplicaciones web interconectadas construidas sobre **Google Apps Script (V8 Runtime)**, Google Workspace APIs, HTML5 y el Design System British Modern 2026.

Para mantener la estabilidad operativa del colegio y asegurar que los despliegues en producción nunca se interrumpan, sigue estrictamente esta guía.

---

## 🛠️ 1. Requisitos Previos del Entorno de Desarrollo

1. **Node.js** (v18.x o superior) y **npm** instalados.
2. **Google Clasp** instalado globalmente o utilizado vía `npx`:
   ```bash
   npm install -g @google/clasp
   ```
3. **PowerShell 7+** (en Windows) o Bash/Zsh (en macOS/Linux).
4. **Git** configurado con tu nombre y correo institucional o de desarrollador.
5. Acceso autorizado a la cuenta de Google Cloud / Google Workspace del proyecto con la API de Google Apps Script habilitada en [script.google.com/home/usersettings](https://script.google.com/home/usersettings).

---

## 🚀 2. Flujo de Trabajo y Autenticación con Clasp

### 2.1 Autenticación Local
```bash
clasp login
```
Esto abrirá tu navegador para autorizar a Clasp a sincronizar código con los proyectos de Apps Script en tu cuenta de Google Drive.

### 2.2 Estructura del Monorepo
Cada aplicación satélite cuenta con su propia carpeta independiente y su archivo `.clasp.json`:
```
mis app script/
├── CAJA_DE_HERRAMIENTAS_CBSC/      # Hub Central Unificado
├── CONSOLA_SUPER_ADMIN_CBSC/       # Consola de Administración y RBAC
├── GESTION_DE_AULAS_VIRTUALES/     # Classroom Analytics & Portales
├── SISTEMA_DE_ENFERMERIA_CBSC/     # Kardex y Atención Médica Escolar
├── CONTROL_DE_INGRESO_PORTERIA/    # Seguridad Perimetral y Accesos
├── PASE_DE_PASILLO_DIGITAL/        # Pases de Aula con QR
├── SISTEMA_CONVIVENCIA_FALTAS_CBSC/# Gestión Disciplinaria
├── SISTEMA_ENTREGA_DOCUMENTOS_.../ # Gestión Documental ISO
├── APP DE ASISTENCIAS MOVIL.../    # Asistencias Diarias
├── _SHARED/                        # Componentes Compartidos Canónicos
├── sync-shared.ps1                 # Script de sincronización transversal
└── README.md
```

---

## ⚡ 3. Reglas de Oro de Google Apps Script en Producción

### 3.1 🛑 Regla N° 1: Despliegues Canónicos In-Place
> **¡NUNCA EJECUTES `clasp deploy` PLANO SIN FLAGS!**  
> Si ejecutas `clasp deploy` plano, Google creará un nuevo Deployment ID aleatorio con una nueva URL web. Esto **rompe de inmediato** los enlaces del Hub Central, los accesos directos de los directivos, los códigos QR impresos y los iframes de todo el colegio.

**Forma correcta:**
```powershell
cd 'NOMBRE_DEL_PROYECTO'
npx @google/clasp push --force
npx @google/clasp deploy -i <DEPLOYMENT_ID_CANONICO> -d "vX - Descripcion concisa del cambio"
```
*(Consulta la tabla canónica de IDs en la Sección 2 de `README.md`).*

### 3.2 🛡️ Regla N° 2: Resiliencia Asíncrona en `google.script.run`
Toda llamada desde el cliente hacia el backend de Apps Script **DEBE** incluir obligatoriamente `.withFailureHandler(...)`:
```javascript
// ✅ CORRECTO:
setLoadingState(true);
google.script.run
  .withSuccessHandler(function(resp) {
    setLoadingState(false);
    if (resp && resp.exito) {
      mostrarToast("Operación completada con éxito", "success");
    } else {
      mostrarToast("Atención: " + (resp ? resp.error : "Error inesperado"), "warning");
    }
  })
  .withFailureHandler(function(err) {
    setLoadingState(false); // ⚡ CRÍTICO: Previene que la UI quede congelada
    console.error("Fallo de red o cuota en Apps Script:", err);
    mostrarToast("Error de conexión con el servidor: " + (err.message || err), "error");
  })
  .ejecutarOperacionServidor(parametros);
```

### 3.3 ⚡ Regla N° 3: Optimización de Cuotas y Límites de GAS
1. **Evitar I/O dentro de bucles:** Nunca llames a `SpreadsheetApp.openById()`, `sheet.getRange()` o `sheet.appendRow()` dentro de un bucle `for` o `while`. Lee todos los datos una sola vez con `sheet.getDataRange().getValues()`, procésalos en memoria como arrays u objetos, y escribe en una sola llamada atómica.
2. **Bloqueos de Concurrencia:** En operaciones de escritura crítica (como asignación de cupos, marcado de asistencias o registro de pases), envuelve el bloque en:
   ```javascript
   var lock = LockService.getScriptLock();
   try {
     lock.waitLock(10000); // Esperar hasta 10 segundos
     // ... operaciones atómicas de lectura/escritura ...
   } finally {
     lock.releaseLock();
   }
   ```
3. **Manejo de Zona Horaria:** La zona horaria canónica oficial es **`America/La_Paz`** (UTC-4). Todo formato de fechas debe usar:
   ```javascript
   Utilities.formatDate(new Date(), 'America/La_Paz', 'yyyy-MM-dd HH:mm:ss');
   ```

---

## 🧩 4. Componentes Compartidos (`_SHARED`)

Los archivos universales residen en la carpeta `_SHARED/`:
- `CBSC_Design_Tokens.html`: Tokens CSS, capas z-index, clases responsivas y estilos de impresión.
- `CBSC_Head_Meta.html`: Metadatos SEO, Open Graph, PWA y favicon institucional SVG.
- `CBSC_Copilot_Universal.html` & `CBSC_Copilot_Servicio.js`: Asistente de IA contextual.
- `CBSC_App_Launcher.html`: Menú Waffle de navegación inter-aplicaciones.
- `CBSC_Help_Tutorial.html`: Módulo universal de ayuda y declaración del ecosistema.
- `CBSC_Account_Modal.html`: Selector unificado de perfil institucional.
- `CBSC_Acceso_Denegado.html`: Pantalla elegante de control de acceso RBAC.
- `CBSC_School_Intelligence.js` & `CBSC_Utils.js`: Motores analíticos y funciones comunes.

> **Procedimiento de Modificación:**  
> 1. Modifica el archivo únicamente dentro de `_SHARED/`.  
> 2. Ejecuta en la raíz:
>    ```powershell
>    powershell -ExecutionPolicy Bypass -File .\sync-shared.ps1
>    ```
> 3. El script distribuirá los archivos modificados a los 18 proyectos del monorepo verificando hashes SHA-256.

---

## 📝 5. Estándar de Commits (Conventional Commits)

Los mensajes de commit deben seguir la convención estándar:
- `feat(modulo):` Nueva funcionalidad pedagógica o técnica.
- `fix(modulo):` Corrección de un error o bug reportado.
- `docs(modulo):` Cambios exclusivamente en documentación técnica o comentarios.
- `perf(modulo):` Mejoras de rendimiento o reducción de tiempos de respuesta en GAS.
- `refactor(modulo):` Reestructuración de código sin alterar su comportamiento funcional.
- `style(modulo):` Ajustes de espaciado, CSS o formato sin impacto en lógica.

**Ejemplo:**
```bash
git commit -m "fix(enfermeria): correccion de ReferenceError p en doGet y precarga automatica de kardex"
```

---

## 🔍 6. Proceso de Pull Request (PR)

1. Crea una rama descriptiva a partir de `master`:
   ```bash
   git checkout -b fix/enrutamiento-porteria-salidas
   ```
2. Realiza tus cambios y verifica sintaxis:
   ```bash
   node -e "new Function(require('fs').readFileSync('CAMINO_AL_ARCHIVO.js', 'utf8'))"
   ```
3. Si modificaste `_SHARED/`, corre `.\sync-shared.ps1`.
4. Abre un Pull Request utilizando la plantilla predeterminada y vincula el issue correspondiente.
5. El equipo de arquitectura revisará el PR antes del despliegue en producción.
