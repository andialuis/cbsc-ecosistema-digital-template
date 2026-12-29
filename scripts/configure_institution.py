#!/usr/bin/env python3
"""Configura dominio institucional, zona horaria y nombre en toda la plantilla."""
import argparse
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEXT_EXTS = {".js", ".gs", ".html", ".md", ".example"}
OLD_DOMAIN = "tu-colegio.edu.bo"
OLD_TZ = "America/La_Paz"
RE_DOMAIN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$")
RE_TZ = re.compile(r"^[A-Za-z_]+/[A-Za-z0-9_+-]+(?:/[A-Za-z0-9_+-]+)?$")


def main():
    parser = argparse.ArgumentParser(
        description="Adapta cbsc-ecosistema-digital-template a otra institución educativa."
    )
    parser.add_argument("--domain", required=True, help="Dominio institucional Google Workspace (ej. micolegio.edu.bo)")
    parser.add_argument("--timezone", help="Zona horaria IANA para todos los appsscript.json (ej. America/Lima)")
    parser.add_argument("--name", help="Nombre visible opcional de la institución para .env.example y README.md")
    parser.add_argument("--dry-run", action="store_true", help="Muestra los archivos que cambiarían sin escribir en disco")
    args = parser.parse_args()

    domain = args.domain.strip().lower().lstrip("@")
    if not RE_DOMAIN.match(domain):
        print(f"ERROR: dominio inválido '{args.domain}'. Ejemplo válido: micolegio.edu.bo", file=sys.stderr)
        return 1

    tz = args.timezone.strip() if args.timezone else None
    if tz and not RE_TZ.match(tz):
        print(f"ERROR: zona horaria IANA inválida '{tz}'. Ejemplo válido: America/Lima", file=sys.stderr)
        return 1

    changed_domain = []
    changed_tz = []
    changed_name = []

    for root, dirs, files in os.walk(ROOT):
        dirs[:] = sorted([d for d in dirs if d != ".git"])
        for fn in sorted(files):
            full = os.path.join(root, fn)
            rel = os.path.relpath(full, ROOT)
            if rel in (os.path.join("scripts", "configure_institution.py"), os.path.join("scripts", "verify_sanitization.py")):
                continue
            ext = os.path.splitext(fn)[1].lower()

            if fn == "appsscript.json" and tz:
                with open(full, encoding="utf-8") as f:
                    txt = f.read()
                new_txt, n = re.subn(r'("timeZone"\s*:\s*")[^"]+(")', rf"\g<1>{tz}\g<2>", txt)
                if n and new_txt != txt:
                    changed_tz.append(rel)
                    if not args.dry_run:
                        with open(full, "w", encoding="utf-8", newline="\n") as f:
                            f.write(new_txt)
                continue

            if ext in TEXT_EXTS or fn == ".env.example":
                with open(full, encoding="utf-8", errors="replace") as f:
                    txt = f.read()
                new_txt = txt
                if OLD_DOMAIN in new_txt and domain != OLD_DOMAIN:
                    new_txt = new_txt.replace(OLD_DOMAIN, domain)
                    changed_domain.append(rel)
                if tz and rel == ".env.example":
                    t2, n = re.subn(r"(INSTITUTION_TIMEZONE=).+", rf"\g<1>{tz}", new_txt)
                    if n and t2 != new_txt:
                        new_txt = t2
                        changed_tz.append(rel)
                if args.name and rel in (".env.example", "README.md"):
                    marker = f"\n# Institución configurada: {args.name}\n" if rel == ".env.example" else f"\n> **Institución configurada:** {args.name} (`@{domain}`)\n"
                    if args.name not in new_txt:
                        new_txt = marker + new_txt
                        changed_name.append(rel)
                if new_txt != txt and not args.dry_run:
                    with open(full, "w", encoding="utf-8", newline="\n") as f:
                        f.write(new_txt)

    mode = "[DRY-RUN] " if args.dry_run else ""
    print(f"{mode}Dominio -> {domain}: {len(changed_domain)} archivo(s)")
    if tz:
        print(f"{mode}Zona horaria -> {tz}: {len(changed_tz)} archivo(s)")
    if args.name:
        print(f"{mode}Nombre -> {args.name}: {len(changed_name)} archivo(s)")
    if args.dry_run and changed_domain:
        print("Muestra:", ", ".join(changed_domain[:10]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
