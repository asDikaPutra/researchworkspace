"""Update committed JSON Schemas used by NestJS from the Pydantic models."""

import json
from pathlib import Path

from risetku_worker.extraction.contract import ExtractionMessage, ValidationReceipt

TARGET = Path(__file__).resolve().parents[2] / "packages/contracts/worker"


def schemas() -> dict[str, dict]:
    return {
        name + ".schema.json": {
            "$schema": "https://json-schema.org/draft/2020-12/schema",
            **model.model_json_schema(by_alias=True),
        }
        for name, model in (
            ("extraction-v1", ExtractionMessage),
            ("validation-v1", ValidationReceipt),
        )
    }


if __name__ == "__main__":
    TARGET.mkdir(parents=True, exist_ok=True)
    for name, schema in schemas().items():
        (TARGET / name).write_text(json.dumps(schema, indent=2) + "\n", encoding="utf-8")
