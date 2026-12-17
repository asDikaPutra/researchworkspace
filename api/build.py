"""Buat katalog HTML mandiri dari kedua kontrak OpenAPI."""
from pathlib import Path
import json
import yaml

root = Path(__file__).resolve().parent
docs = [yaml.safe_load((root / name).read_text()) for name in ("openapi.yaml", "internal.yaml")]
data = json.dumps(docs, ensure_ascii=False, separators=(",", ":")).replace("<", r"\u003c")
page = (root / "catalog.template.html").read_text().replace("SPEC_PLACEHOLDER", data)
(root.parent / "docs" / "api.html").write_text(page)
