"""Read schema metadata, never application data. Run from the repository root."""

import html
import subprocess
from pathlib import Path

import psycopg

out = Path("docs/database")
out.mkdir(parents=True, exist_ok=True)
groups = {
    "ownership": "accounts tenants projects workspace workspace_requests project_versions project_requests guidelines plan_versions subscriptions quota_periods billing_events",
    "research": "projects decisions decision_versions research_links tasks task_decisions supervision_notes note_tasks task_dependencies",
    "evidence": "projects sections section_versions sources source_versions citations claims claim_evidence evidence embeddings",
    "processing": "projects snapshots snapshot_sections section_versions jobs outbox usage_entries quota_periods ai_routes provider_attempts job_results conversations messages suggestions",
}
groups = {name: names.split() for name, names in groups.items()}
with psycopg.connect() as c:
    c.execute("SET LOCAL search_path=riset,public")
    tables = [
        row[0]
        for row in c.execute(
            "SELECT tablename FROM pg_tables WHERE schemaname='riset' ORDER BY 1"
        )
    ]
    columns = {}
    constraints = {}
    indexes = {}
    for table in tables:
        columns[table] = c.execute(
            """
          SELECT a.attname, format_type(a.atttypid,a.atttypmod), a.attnotnull,
                 pg_get_expr(d.adbin,d.adrelid),
                 EXISTS (SELECT FROM pg_index i WHERE i.indrelid=a.attrelid AND i.indisprimary AND a.attnum=ANY(i.indkey))
          FROM pg_attribute a LEFT JOIN pg_attrdef d ON a.attrelid=d.adrelid AND a.attnum=d.adnum
          WHERE a.attrelid=%s::regclass AND a.attnum>0 AND NOT a.attisdropped
          ORDER BY a.attnum""",
            (table,),
        ).fetchall()
        constraints[table] = c.execute(
            """SELECT pg_get_constraintdef(oid),confrelid::regclass::text
          FROM pg_constraint WHERE conrelid=%s::regclass ORDER BY contype,conname""",
            (table,),
        ).fetchall()
        indexes[table] = c.execute(
            """SELECT indexdef FROM pg_indexes WHERE schemaname='riset'
          AND tablename=%s ORDER BY indexname""",
            (table,),
        ).fetchall()

assert set(tables) == set().union(*groups.values()), "Update diagram groups"
md = [
    "# Kamus data Risetku",
    "",
    f"{len(tables)} tabel di skema `riset`. Dibentuk dari katalog PostgreSQL dengan `tools/database_docs.py`. Kunci, pemeriksaan, nilai bawaan dan indeks mengikuti hasil migrasi. Lihat migrasi 003 dan 005 untuk kebijakan akses.",
    "",
]
for t in tables:
    md.extend(
        [
            "## " + t,
            "",
            "| Kolom | Tipe | Wajib | Bawaan |",
            "| --- | --- | --- | --- |",
        ]
    )
    for name, kind, required, default, pk in columns[t]:
        if default and "\n" in default:
            default = " ".join(line.strip() for line in default.splitlines() if line.strip())
        md.append(
            f"| {name}{' · PK' if pk else ''} | {kind} | {'Ya' if required else 'Tidak'} | {default or '—'} |"
        )
    md.extend(
        ["", "~~~sql"]
        + [r[0] for r in constraints[t]]
        + [r[0] for r in indexes[t]]
        + ["~~~", ""]
    )
(out / "dictionary.md").write_text("\n".join(md))
for group, names in {**groups, "all": tables}.items():
    dot = [
        "digraph {",
        'graph [bgcolor="white" rankdir=BT nodesep=.24 ranksep=.46 pad=.12 splines=polyline]',
        'node [shape=plain fontname="DejaVu Sans" fontsize=11]',
        'edge [color="#537d89" arrowsize=.68]',
    ]
    for t in names:
        head = (
            "#126e5c"
            if t
            in ("projects", "jobs", "decisions", "sections", "sources", "subscriptions")
            else "#203c53"
        )
        fields = []
        for n, kind, req, default, pk in columns[t]:
            if group != "all" and not pk:
                continue
            prefix = "PK  " if pk else ""
            fields.append(
                f'<TR><TD ALIGN="LEFT"><FONT COLOR="#21404d">{prefix}{n}</FONT></TD></TR>'
            )
        dot.append(
            f'"{t}" [label=<<TABLE COLOR="#b3c6cc" CELLBORDER="0" CELLSPACING="0" CELLPADDING="5"><TR><TD BGCOLOR="{head}"><FONT COLOR="white"><B>{html.escape(t)}</B></FONT></TD></TR>{"".join(fields)}</TABLE>>]'
        )
        for sql, parent in constraints[t]:
            if parent in names:
                style = "dashed" if "DEFERRABLE" in sql else "solid"
                dot.append(f'"{t}" -> "{parent}" [style={style}]')
    dot.append("}")
    svg = subprocess.check_output(
        ["dot", "-Tsvg"], input="\n".join(dot).encode()
    ).decode()
    (out / (group + ".svg")).write_text(svg[svg.index("<svg") :].rstrip() + "\n")
print(
    len(tables),
    "tables",
    sum(len(x) for x in columns.values()),
    "columns",
    sum(1 for v in constraints.values() for t, _ in v if t.startswith("FOREIGN KEY")),
    "foreign keys",
)
