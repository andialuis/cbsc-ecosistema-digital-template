# 🛡️ CONTROL DE INGRESO Y VISITAS DE TERCEROS — PORTERÍA CBSC 2026
## Registro Digital de Garita, Recepción y Control de Accesos
### Colegio Británico Santa Cruz &middot; Santa Cruz de la Sierra, Bolivia

Módulo de seguridad perimetral y control de accesos del **Colegio Británico Santa Cruz (CBSC)**. Diseñado para el personal de portería y recepción, permitiendo digitalizar el libro de ingresos, asignar gafetes de visitante, registrar vehículos y monitorear el tiempo de permanencia dentro del campus escolar en Santa Cruz de la Sierra.

---

## 📍 Parámetros del Sistema
* **Sede:** Santa Cruz de la Sierra, Bolivia
* **Zona Horaria:** `America/La_Paz` (UTC-4)
* **Tiempo Límite Estándar de Visita:** 60 minutos (con alerta de estadía prolongada)

---

## 🚀 Funcionalidades Principales

1. **Registro Rápido de Visitantes:**
   * Captura ágil de Nombre y Apellidos, Cédula de Identidad (CI), motivo de visita (reunión dirección, entrevista psicología, secretaría, proveedores, etc.) y persona u oficina de destino.
2. **Control de Gafetes y Vehículos:**
   * Asignación numérica del gafete físico entregado y placa del automóvil/motocicleta (o indicación de ingreso peatonal).
3. **Monitoreo en Tiempo Real:**
   * Panel visual con el listado de personas que se encuentran actualmente dentro del colegio, con cálculo continuo de minutos de estadía.
4. **Registro de Egreso y Cierre:**
   * Con un clic en "Salida", se registra la hora exacta de salida, liberando el gafete institucional para reutilización.
5. **Historial de Seguridad:**
   * Bitácora persistente de las visitas atendidas para trazabilidad y cumplimiento de protocolos de protección a menores.

---

## 📁 Archivos del Proyecto

```
CONTROL_DE_INGRESO_PORTERIA/
├── .clasp.json                # Configuración de Clasp
├── appsscript.json            # Manifiesto GAS con zona horaria America/La_Paz
├── CBSC_Porteria_Codigo.js    # Backend: Lógica de ingreso, estadía, gafetes y egreso
├── CBSC_Porteria_Index.html   # Vista HTML para garita de seguridad y recepción
├── README.md                  # Documentación técnica y operacional
├── SUBIR_A_GOOGLE.bat         # Automatización de subida a Google Apps Script
└── DESCARGAR_DE_GOOGLE.bat    # Automatización de descarga desde Google
```

---

## 🛠️ Despliegue en Google Apps Script

```bash
# Sincronizar hacia Google
SUBIR_A_GOOGLE.bat
```
* **Tipo:** Aplicación Web.
* **Acceso:** Personal de Portería, Seguridad y Dirección.
