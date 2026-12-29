# 🧬 Sistema de Trazabilidad Holística Primaria y Secundaria — CBSC 2026

**Colegio Británico Santa Cruz — Santa Cruz de la Sierra, Bolivia**  
**Zona Horaria:** `America/La_Paz` (UTC-4) | **Gestión Escolar:** 2026  
**Marco Teórico y Normativo:** Evaluación Formativa CBL / DUA / Reglamentación SIE Bolivia  

---

## 1. Visión General

El **Sistema de Trazabilidad Holística** es el cerebro analítico del Colegio Británico Santa Cruz para los niveles de Primaria y Secundaria. Integra datos multidimensionales en una única **Ficha Holística del Estudiante**:
1. **Rendimiento Académico y Curricular:** Notas por materia, promedios trimestrales, desvíos estándar respecto al curso y materias críticas.
2. **Asistencia y Puntualidad:** Porcentaje de asistencia, faltas justificadas, retrasos y ausencias injustificadas leídas en tiempo real desde el Master Ledger.
3. **Convivencia y Disciplina:** Historial de faltas leves, graves y gravísimas, mediaciones y protocolos de violencia escolar.
4. **Pases de Pasillo y Movilidad de Aula:** Total de permisos solicitados, minutos acumulados fuera de clase y semáforo de ausentismo intermitente.
5. **Salud y Casos Especiales:** Alergias, diagnósticos médicos y seguimiento con gabinete psicopedagógico.
6. **Índice de Riesgo Compuesto (0 a 100):** Algoritmo predictivo que calibra el semáforo institucional (`BAJO`, `MEDIO`, `ALTO`, `CRITICO`) penalizando simultáneamente reprobaciones académicas, inasistencia severa y transgresiones disciplinarias.

---

## 2. Parámetros de Despliegue en Google Apps Script

- **Script ID:** `1r7s796d19_Wb4v7n5_k1L6q8x4j9p0` *(ver `.clasp.json`)*
- **Deployment ID Canónico:** `TU_DEPLOYMENT_ID_AQUI`
- **Versión Activa:** `@162`
- **Acceso:** Restringido por cuenta Google `@colegiobritanico.edu.bo` y roles RBAC (Directivos, Psicología, Docentes).

---

## 3. Integración con Bases de Datos y Hojas Maestras

- **Master Ledger Asistencias:** `TU_GOOGLE_ID_AQUI`
- **Padrón Central de Estudiantes:** `TU_GOOGLE_ID_AQUI`
- **Centralizador de Convivencia y Disciplina:** `TU_GOOGLE_ID_AQUI`
- **Libros de Calificaciones Primaria y Secundaria:** Enlazados por curso y paralelo en Drive.

---

## 4. Funciones Principales

- `obtenerFichaEstudiante(curso, nombre, idAlu)`: Consolidador 360 del estudiante.
- `calcularIndiceRiesgoCompuesto(...)`: Motor ponderado de detección temprana de estudiantes en situación de vulnerabilidad o rezago.
- `_obtenerHistorialDisciplinarioEstudiante(idAlu, nombre)`: Consulta reactiva a la base de disciplina.
- `_obtenerResumenPasesPasilloEstudiante(idAlu, nombre)`: Detección analítica de evasión o fuga de clases.
