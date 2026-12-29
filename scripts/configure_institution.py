#!/usr/bin/env python3
"""Configura dominio institucional, zona horaria, nombre y gestión académica en toda la plantilla."""
import argparse
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEXT_EXTS = {".js", ".gs", ".html", ".md", ".example"}
OLD_DOMAIN = "tu-colegio.edu.bo"
RE_DOMAIN = re.compile(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$")
RE_TZ = re.compile(r"^[A-Za-z_]+/[A-Za-z0-9_+-]+(?:/[A-Za-z0-9_+-]+)?$")
RE_DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def main():
    parser = argparse.ArgumentParser(
        description="Adapta cbsc-ecosistema-digital-template a otra institución educativa o gestión lectiva."
    )
    parser.add_argument("--domain", help="Dominio institucional Google Workspace (ej. micolegio.edu.bo)")
    parser.add_argument("--timezone", help="Zona horaria IANA para todos los appsscript.json (ej. America/Lima)")
    parser.add_argument("--name", help="Nombre visible opcional de la institución para .env.example y README.md")
    parser.add_argument("--year", type=int, help="Gestión lectiva inicial por defecto (2025..2040, ej. 2027)")
    parser.add_argument("--start-date", help="Fecha ISO de inicio de gestión (YYYY-MM-DD, por defecto <year>-02-01)")
    parser.add_argument("--admissions-year", type=int, help="Año del ciclo de admisiones (ej. 2028)")
    parser.add_argument("--dry-run", action="store_true", help="Muestra los archivos que cambiarían sin escribir en disco")
    args = parser.parse_args()

    if not any([args.domain, args.timezone, args.name, args.year, args.start_date, args.admissions_year]):
        parser.error("Debes proporcionar al menos un parámetro (--domain, --timezone, --name, --year, --start-date o --admissions-year).")

    domain = None
    if args.domain:
        domain = args.domain.strip().lower().lstrip("@")
        if not RE_DOMAIN.match(domain):
            print(f"ERROR: dominio inválido '{args.domain}'. Ejemplo válido: micolegio.edu.bo", file=sys.stderr)
            return 1

    tz = args.timezone.strip() if args.timezone else None
    if tz and not RE_TZ.match(tz):
        print(f"ERROR: zona horaria IANA inválida '{tz}'. Ejemplo válido: America/Lima", file=sys.stderr)
        return 1

    year_str = None
    if args.year is not None:
        if args.year < 2025 or args.year > 2040:
            print(f"ERROR: --year fuera de rango (2025..2040): {args.year}", file=sys.stderr)
            return 1
        year_str = str(args.year)

    start_date = None
    if args.start_date:
        start_date = args.start_date.strip()
        if not RE_DATE.match(start_date):
            print(f"ERROR: --start-date inválido '{args.start_date}'. Formato requerido: YYYY-MM-DD", file=sys.stderr)
            return 1
    elif year_str:
        start_date = f"{year_str}-02-01"

    adm_year_str = None
    if args.admissions_year is not None:
        if args.admissions_year < 2025 or args.admissions_year > 2045:
            print(f"ERROR: --admissions-year fuera de rango (2025..2045): {args.admissions_year}", file=sys.stderr)
            return 1
        adm_year_str = str(args.admissions_year)

    changed_domain = []
    changed_tz = []
    changed_name = []
    changed_year = []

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
                if domain and OLD_DOMAIN in new_txt and domain != OLD_DOMAIN:
                    new_txt = new_txt.replace(OLD_DOMAIN, domain)
                    changed_domain.append(rel)
                if tz and rel == ".env.example":
                    t2, n = re.subn(r"(INSTITUTION_TIMEZONE=).+", rf"\g<1>{tz}", new_txt)
                    if n and t2 != new_txt:
                        new_txt = t2
                        changed_tz.append(rel)
                if args.name and rel in (".env.example", "README.md"):
                    dom_label = f" (`@{domain}`)" if domain else ""
                    marker = f"\n# Institución configurada: {args.name}\n" if rel == ".env.example" else f"\n> **Institución configurada:** {args.name}{dom_label}\n"
                    if args.name not in new_txt:
                        new_txt = marker + new_txt
                        changed_name.append(rel)
                if (year_str or start_date) and rel == os.path.join("_SHARED", "CBSC_Utils.js"):
                    t2 = new_txt
                    if year_str:
                        t2 = re.sub(r'(ANIO_DEFECTO:\s*")\d{4}(")', rf"\g<1>{year_str}\g<2>", t2, count=0)
                    if start_date:
                        t2 = re.sub(r'(FECHA_INICIO_DEFECTO:\s*")\d{4}-\d{2}-\d{2}(")', rf"\g<1>{start_date}\g<2>", t2, count=0)
                    if t2 != new_txt:
                        new_txt = t2
                        changed_year.append(rel)
                if (year_str or start_date) and rel == ".env.example":
                    t2 = new_txt
                    if year_str:
                        t2 = re.sub(r"(GESTION_ACTIVA=).+", rf"\g<1>{year_str}", t2)
                    if start_date:
                        t2 = re.sub(r"(FECHA_INICIO_GESTION=).+", rf"\g<1>{start_date}", t2)
                    if t2 != new_txt:
                        new_txt = t2
                        changed_year.append(rel)
                if adm_year_str and rel.endswith(os.path.join("Admisiones 2027 v2", "01_Config.gs")):
                    t2 = re.sub(r'(DEFAULT_ANIO_PROCESO\s*=\s*")\d{4}(")', rf"\g<1>{adm_year_str}\g<2>", new_txt, count=1)
                    t2 = re.sub(r'(DEFAULT_PERIODO_ETIQUETA\s*=\s*")ADM\d{2}(")', rf"\g<1>ADM{adm_year_str[-2:]}\g<2>", t2, count=1)
                    if t2 != new_txt:
                        new_txt = t2
                        changed_year.append(rel)

                if new_txt != txt and not args.dry_run:
                    with open(full, "w", encoding="utf-8", newline="\n") as f:
                        f.write(new_txt)

    mode = "[DRY-RUN] " if args.dry_run else ""
    if domain:
        print(f"{mode}Dominio -> {domain}: {len(changed_domain)} archivo(s)")
    if tz:
        print(f"{mode}Zona horaria -> {tz}: {len(changed_tz)} archivo(s)")
    if args.name:
        print(f"{mode}Nombre -> {args.name}: {len(changed_name)} archivo(s)")
    if year_str or start_date or adm_year_str:
        print(f"{mode}Gestión -> {year_str or '(sin cambio)'} (inicio={start_date or '-'}, admisiones={adm_year_str or '-'}): {len(changed_year)} archivo(s)")
        if args.dry_run and changed_year:
            print("Archivos gestión:", ", ".join(changed_year))
    if args.dry_run and changed_domain:
        print("Muestra dominio:", ", ".join(changed_domain[:10]))
    return 0


if __name__ == "__main__":
    sys.exit(main())
