# 🖼️ Banco de Medios & CDN Institucional CBSC 2026
## Colegio Británico Santa Cruz &middot; Santa Cruz de la Sierra, Bolivia
### Herramienta #16 de la Caja de Herramientas de Gestión Educativa

Sistema centralizado para la administración, almacenamiento seguro en Google Drive y distribución mediante CDN de alta velocidad de los activos visuales del ecosistema escolar CBSC:
* **Logos e Identidad Institucional:** Escudo oficial, variantes horizontales, favicons y versiones blanco/negro.
* **Iconos de Herramientas:** Iconos y badges representativos para las 15 aplicaciones del Hub.
* **Fotos de Perfil & Credenciales:** Directorio de avatares oficiales para docentes, directivos y alumnos.
* **Sellos & Firmas Digitales:** Sellos de dirección, sellos de enfermería y membretes oficiales para certificados y actas.
* **Banners & Portadas:** Encabezados para circulares, formularios y carnets.

---

## 📍 Parámetros Institucionales y de Sede
* **Institución:** Colegio Británico Santa Cruz (CBSC)
* **Sede:** Santa Cruz de la Sierra, Bolivia (UTC-4)
* **Zona Horaria IANA:** `America/La_Paz`
* **Almacenamiento:** Google Drive (Carpeta raíz `CBSC_BANCO_DE_MEDIOS_2026`)
* **Red de Distribución (CDN):** Google Edge CDN (`lh3.googleusercontent.com` / `drive.google.com/thumbnail`)

---

## 🗂️ Estructura del Proyecto
```
BANCO_DE_MEDIOS_Y_CDN_CBSC/
├── appsscript.json            # Manifiesto GAS con servicios de Drive y Sheets
├── CBSC_Medios_Codigo.js      # Backend: gestión de carpetas en Drive, API CDN y catálogo
├── CBSC_Medios_Index.html     # Frontend: panel de control, tarjetas KPI, vista en mosaico y tabla
├── CBSC_Medios_Styles.html    # Estilos visuales CBSC con fondo a cuadros para transparencias
├── CBSC_Medios_Scripts.html   # Controlador frontend, FileReader base64 y copia de snippets
├── SUBIR_A_GOOGLE.bat         # Sincronización push a Apps Script
├── DESCARGAR_DE_GOOGLE.bat     # Descarga pull desde Apps Script
└── README.md                  # Documentación oficial
```

---

## 🌐 Endpoints de la API CDN para las Apps de la Caja de Herramientas

Cualquier aplicación web del colegio puede consumir los activos visuales directamente:

1. **Obtener URL del Logo Oficial Activo:**
   ```
   GET https://script.google.com/macros/s/[DEPLOYMENT_ID]/exec?action=getMainLogo
   ```

2. **Redirección Directa a una Imagen por su Clave Canónica:**
   ```html
   <!-- En cualquier app del colegio: siempre muestra la última versión aprobada -->
   <img src="https://script.google.com/macros/s/[DEPLOYMENT_ID]/exec?action=getAsset&key=LOGO_OFICIAL_PRINCIPAL&raw=true" alt="Colegio Británico Santa Cruz">
   ```

3. **Obtener Icono de una App Específica:**
   ```
   GET https://script.google.com/macros/s/[DEPLOYMENT_ID]/exec?action=getAppIcon&appId=pase_pasillo
   ```

4. **Catálogo Completo en JSON:**
   ```
   GET https://script.google.com/macros/s/[DEPLOYMENT_ID]/exec?action=getCatalog
   ```

---

## 🚀 Despliegue y Sincronización
* **Script ID:** `TU_GOOGLE_ID_AQUI`
* Subir cambios: ejecutar `SUBIR_A_GOOGLE.bat` o `npx @google/clasp push -f`.
* Desplegar nueva versión: `npx @google/clasp deploy -d "v1: Banco de Medios y CDN Institucional CBSC"`.
