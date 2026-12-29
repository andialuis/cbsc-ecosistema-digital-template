# 🎨 Sistema de Trazabilidad y Portal de Informes — Nivel Inicial CBSC 2026

**Colegio Británico Santa Cruz — Santa Cruz de la Sierra, Bolivia**  
**Sede Oficial:** `America/La_Paz` (UTC-4) | **Gestión:** 2026  
**Enfoque:** Evaluación Cualitativa del Desarrollo Infantil (Campos de Saberes y Conocimientos)  

---

## 1. Alcance y Filosofía Pedagógica

Diseñado especialmente para la etapa preescolar (Pre-Kínder y Kínder), este sistema ofrece una evaluación cualitativa integral basada en cuatro dimensiones fundamentales:
- **Cosmos y Pensamiento** (Desarrollo Socioafectivo, Autonomía y Convivencia).
- **Comunidad y Sociedad** (Lenguaje, Comunicación, Expresión Plástica y Corporal).
- **Vida, Tierra y Territorio** (Exploración del Entorno Natural y Hábitos Saludables).
- **Ciencia, Tecnología y Producción** (Pensamiento Lógico-Matemático Temprano).

Las escalas de valoración registradas corresponden al marco oficial:
- **DP** (Desarrollo Pleno)
- **DO** (Desarrollo Óptimo)
- **DA** (Desarrollo Adecuado)
- **ED** (En Desarrollo)

---

## 2. Parámetros de Despliegue en Google Apps Script

- **Script ID:** `1wY7f654b7_x0M3p8Q1L5v7r9N2j4K` *(ver `.clasp.json`)*
- **Deployment ID Canónico:** `TU_DEPLOYMENT_ID_AQUI`
- **Versión Activa:** `@43`
- **Módulos Integrados:**
  - `CBSC_Account_Modal.html` (Selector multi-sesión de cuentas Google).
  - `CBSC_App_Launcher.html` (Waffle institucional de navegación entre apps).
  - `CBSC_Help_Tutorial.html` (Manual de uso y declaración pedagógica).
  - `CBSC_Design_Tokens.html` (Paleta CBSC British Modern y modo oscuro).

---

## 3. Portales y Roles de Acceso

1. **Portal Directivo y Docente:**
   Acceso completo para educadoras de nivel inicial, coordinadoras y gabinete psicopedagógico. Permite la edición de valoraciones cualitativas, registro de observaciones y generación masiva de boletines en PDF.
2. **Portal Familiar (Padres y Tutores):**
   Acceso seguro mediante autenticación de usuario y validación de estado de cuotas administrativas (`verificarEstadoPago`), permitiendo a las familias visualizar el informe de progreso de su hijo con gráficos de radar y recomendaciones pedagógicas.
