## 📋 Descripción del Cambio
<!-- Resume de manera clara los cambios introducidos por este Pull Request. -->

### 🔗 Issue Vinculado
Closes #<!-- Número de issue -->

---

## 🛠️ Tipo de Cambio
- [ ] 🐛 Corrección de bug (`fix`)
- [ ] ✨ Nueva funcionalidad (`feat`)
- [ ] ⚡ Optimización de rendimiento o cuotas de GAS (`perf`)
- [ ] 🎨 Ajuste visual, responsive o accesibilidad (`style`)
- [ ] 📝 Documentación técnica o comentarios (`docs`)
- [ ] ♻️ Refactorización de código sin alterar lógica (`refactor`)

---

## 🛡️ Lista de Verificación (Checklist del Desarrollador)
Antes de solicitar revisión, confirma que cumpliste con los siguientes puntos:

- [ ] **Sintaxis y Ejecución:** El código JavaScript fue validado con `node -e "new Function(...)"` sin errores.
- [ ] **Resiliencia Asíncrona:** Todas las llamadas a `google.script.run` tienen `.withFailureHandler(...)` encadenado.
- [ ] **Componentes Compartidos:** Si se modificó un archivo transversal, se editó en `_SHARED/` y se ejecutó `.\sync-shared.ps1`.
- [ ] **Regla de Despliegue In-Place:** Si se requiere despliegue en producción, se utilizó `clasp deploy -i <DEPLOYMENT_ID> -d "..."` preservando la URL canónica existente.
- [ ] **Responsive & Mobile:** Se verificó la visualización en viewport móvil (< 768px) y no hay desbordes horizontales ni modales bloqueados.
- [ ] **Zona Horaria Oficial:** Se respetó la zona horaria `America/La_Paz` (UTC-4) para el formateo de fechas y horas.
- [ ] **Privacidad de Datos (PII):** No se incluyeron credenciales, tokens, ni IDs privados hardcodeados en el código fuente.
