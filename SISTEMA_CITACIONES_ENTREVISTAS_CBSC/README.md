# Sistema de Citaciones y Entrevistas Familiares CBSC 2026

**Colegio Británico Santa Cruz**  
*Santa Cruz de la Sierra, Bolivia · Gestión Educativa 2026*  
*Conformidad Legal: Ley 548 (Código Niña, Niño y Adolescente) & Sistema de Calidad ISO 9001:2015*

---

## 📌 Descripción General
Módulo oficial del Ecosistema Digital CBSC para la gestión, agendamiento formal y documentación legal de entrevistas entre docentes/directivos/psicología y las familias o tutores legales de los estudiantes.

## 🚀 Características Principales
1. **Agenda Interactiva de Citaciones:**
   - Visualización cronológica de citas programadas, pendientes y realizadas.
   - Generación automática de salas virtuales seguras de **Google Meet** para entrevistas a distancia.
   - Registro de datos de contacto de apoderados (teléfono, WhatsApp, correo).

2. **Autocompletado con Padrón Central:**
   - Búsqueda en tiempo real de estudiantes activos (`_ESTUDIANTES_ACTIVOS`).
   - Precarga automática de cursos, paralelos, números de CI/RUDE y tutores registrados.

3. **Actas de Minutas & Acuerdos Bilaterales (Ley 548):**
   - Formalización de acuerdos familiares y compromisos pedagógicos del colegio.
   - Sello digital de integridad inmutable con **Hash SHA-256** para validez legal y trazabilidad documental.
   - Fechas de seguimiento y estados de resolución (*Concluida*, *En Seguimiento*, *Derivado a Gabinete*).

4. **Expediente Socio-Familiar Unificado:**
   - Consulta rápida del historial íntegro de un alumno con todas sus citas y minutas históricas.

5. **Suite Universal CBSC Integrada:**
   - Incluye `CBSC_Design_Tokens`, `CBSC_Head_Meta`, `CBSC_App_Launcher`, `CBSC_Help_Tutorial`, `CBSC_Account_Modal` y `CBSC_Copilot_Universal`.

---

## 🛠️ Arquitectura de Datos
- **Base de Datos Central:** Spreadsheet `TU_GOOGLE_ID_AQUI`.
- **Hojas Utilizadas:**
  - `_CITACIONES_ENTREVISTAS_2026`: Registro de convocatorias, horarios, modalidades y estados.
  - `_MINUTAS_ACUERDOS_FAMILIAS_2026`: Actas de reunión, compromisos mutuos, firmas y hashes SHA-256.
