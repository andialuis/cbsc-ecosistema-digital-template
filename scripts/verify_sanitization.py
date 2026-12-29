"""Automated anti-leak and syntax verifier for cbsc-ecosistema-digital-template."""
import os
import re
import py_compile
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

FORBIDDEN_EXTS = {
    ".pdf", ".docx", ".doc", ".xlsx", ".xls", ".csv",
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".mp4", ".zip",
}
FORBIDDEN_DIRS = {
    "documentacion_institucional",
    "PRESENTACION_ECOSISTEMA_NOTEBOOKLM",
    "Admisiones 2027 v1",
}
FORBIDDEN_FILES = {
    ".clasp.json",
    ".clasprc.json",
    "ActualizarPagos.js",
    "ActualizarAulaApoyo.js",
    "Manual_Usuario_Admisiones_2027.html",
}
SHARED_FILES = {
    "CBSC_Copilot_Universal.html",
    "CBSC_Copilot_Servicio.js",
    "CBSC_School_Intelligence.js",
    "CBSC_Utils.js",
    "CBSC_Design_Tokens.html",
    "CBSC_App_Launcher.html",
    "CBSC_Help_Tutorial.html",
    "CBSC_Account_Modal.html",
    "CBSC_Acceso_Denegado.html",
    "CBSC_Head_Meta.html",
    "CBSC_PWA_Install.html",
    "CBSC_Padron_Client.html",
}

RE_FORBIDDEN_EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@(?:colegiobritanico\.edu\.bo|britanico\.edu\.bo|sanignacio\.edu\.pe)", re.I)
RE_DEPLOY_ID = re.compile(r"\bAKfycb[A-Za-z0-9_-]{20,}\b")
RE_REAL_GID = re.compile(r"\b1[A-Za-z0-9_-]{32,80}\b")
RE_API_KEY = re.compile(r"(?:AIza[0-9A-Za-z_-]{35}|AQ\.[A-Za-z0-9_-]{20,}|ya29\.[A-Za-z0-9_-]{20,}|GOCSPX-[A-Za-z0-9_-]{15,}|sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{30,}|gho_[A-Za-z0-9]{30,}|xox[baprs]-[A-Za-z0-9-]{10,}|-----BEGIN (?:RSA |EC )?PRIVATE KEY-----)")
RE_STUDENT_SIS = re.compile(r"\b1\d{5}-[A-Z0-9_]{3,}\b")
RE_PERSONAL_NAMES = re.compile(r"\b(?:Ricardo Romero|Rafael Basora|Isabella Paz|Leida Menacho|Carlota Bravo|Janine Parada|Alex Camacho|Maria Magdalena Molina|María Magdalena Molina)\b", re.I)

errors = []

for root, dirs, files in os.walk(ROOT):
    dirs[:] = [d for d in dirs if d != ".git"]
    rel_root = os.path.relpath(root, ROOT)

    for d in dirs:
        if d in FORBIDDEN_DIRS:
            errors.append(f"Forbidden directory present: {os.path.join(rel_root, d)}")

    for fn in files:
        rel_path = os.path.relpath(os.path.join(root, fn), ROOT)
        ext = os.path.splitext(fn)[1].lower()
        if fn in FORBIDDEN_FILES:
            errors.append(f"Forbidden file present: {rel_path}")
        if ext in FORBIDDEN_EXTS:
            errors.append(f"Forbidden extension present: {rel_path}")
        if rel_root != "_SHARED" and fn in SHARED_FILES:
            errors.append(f"Duplicated _SHARED file outside _SHARED/: {rel_path}")

        if rel_path == os.path.join("scripts", "verify_sanitization.py"):
            continue
        if ext in (".js", ".gs", ".html", ".json", ".md", ".txt", ".sh", ".ps1", ".bat", ".yml", ".yaml", ".example") or fn.startswith("."):
            full = os.path.join(root, fn)
            txt = open(full, encoding="utf-8", errors="replace").read()
            if RE_FORBIDDEN_EMAIL.search(txt):
                errors.append(f"Forbidden real domain email in: {rel_path}")
            if re.search(r"colegiobritanico\.edu\.bo|britanico\.edu\.bo", txt, re.I):
                errors.append(f"Hardcoded source school domain in: {rel_path}")
            if RE_DEPLOY_ID.search(txt):
                errors.append(f"Real Apps Script deployment ID in: {rel_path}")
            for gid in RE_REAL_GID.findall(txt):
                if not gid.startswith("TU_") and any(c.islower() for c in gid) and any(c.isupper() for c in gid):
                    errors.append(f"Possible real Google ID in: {rel_path} ({gid[:8]}...)")
                    break
            if RE_API_KEY.search(txt):
                errors.append(f"API key / private key pattern in: {rel_path}")
            if RE_STUDENT_SIS.search(txt):
                errors.append(f"Student SIS-NAME pattern in: {rel_path}")
            if RE_PERSONAL_NAMES.search(txt):
                errors.append(f"Residual staff personal name in: {rel_path}")

# Validate Python configurator compiles cleanly
cfg_py = os.path.join(ROOT, "scripts", "configure_institution.py")
if os.path.exists(cfg_py):
    try:
        py_compile.compile(cfg_py, doraise=True)
    except py_compile.PyCompileError as exc:
        errors.append(f"Python syntax error in scripts/configure_institution.py: {exc}")

# Validate JS/GS syntax on ALL .js and .gs files in repository
import tempfile
js_targets = []
gs_targets = []
for r_js, d_js, f_js in os.walk(ROOT):
    d_js[:] = sorted([d for d in d_js if d != ".git"])
    for fn_js in sorted(f_js):
        rel_p = os.path.relpath(os.path.join(r_js, fn_js), ROOT)
        if fn_js.endswith(".js"):
            js_targets.append(rel_p)
        elif fn_js.endswith(".gs"):
            gs_targets.append(rel_p)

for rel_js in js_targets:
    full_js = os.path.join(ROOT, rel_js)
    if os.path.exists(full_js):
        proc = subprocess.run(["node", "--check", full_js], capture_output=True, text=True)
        if proc.returncode != 0:
            errors.append(f"JS syntax error in {rel_js}: {proc.stderr.strip()[:200]}")

for rel_gs in gs_targets:
    full_gs = os.path.join(ROOT, rel_gs)
    if os.path.exists(full_gs):
        with tempfile.NamedTemporaryFile(suffix=".js", mode="w", encoding="utf-8", delete=False) as tf:
            tf.write(open(full_gs, encoding="utf-8", errors="replace").read())
            tmp_name = tf.name
        try:
            proc = subprocess.run(["node", "--check", tmp_name], capture_output=True, text=True)
            if proc.returncode != 0:
                errors.append(f"GS syntax error in {rel_gs}: {proc.stderr.strip()[:200]}")
        finally:
            if os.path.exists(tmp_name):
                os.unlink(tmp_name)

# Multi-year anti-regression check on functional .js/.gs code (ignoring comments)
RE_2026_BLOCKER = re.compile(
    r"new\s+Date\s*\(\s*2026\s*,|2026-09-22|startsWith\s*\(\s*['\"]2026-|getFullYear\s*\(\s*\)\s*===\s*2026|\banioD\s*>\s*2026\b|\ba\s*>\s*2026\b|\ba2\s*>\s*2026\b|'2026-'\s*\+\s*meses\["
)
for rel_code in js_targets + gs_targets:
    if rel_code == os.path.join("scripts", "test_multi_year.js"):
        continue
    full_code = os.path.join(ROOT, rel_code)
    for ln_no, ln in enumerate(open(full_code, encoding="utf-8", errors="replace"), 1):
        st = ln.strip()
        if st.startswith("//") or st.startswith("*") or st.startswith("/*"):
            continue
        if RE_2026_BLOCKER.search(st):
            errors.append(f"Hardcoded 2026 blocker in {rel_code}:{ln_no}: {st[:100]}")

if errors:
    print(f"FAIL: {len(errors)} sanitization/syntax issue(s) found:")
    for e in errors[:50]:
        print("  -", e)
    sys.exit(1)

print(f"OK: Template passed all anti-leak, multi-year, and syntax checks ({len(js_targets)} JS + {len(gs_targets)} GS files checked).")
