"""Wire format for the extraction queue. No data access is authorized by this ID."""

import json
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

MAX_BYTES = 1024
UUID_V4 = r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$"


class ExtractionMessage(BaseModel):
    model_config = ConfigDict(
        extra="forbid", strict=True, frozen=True, hide_input_in_errors=True
    )
    schema_version: Literal[1] = Field(alias="schemaVersion")
    job_id: str = Field(alias="jobId", pattern=UUID_V4, min_length=36, max_length=36)

    @field_validator("schema_version", mode="before")
    @classmethod
    def require_integer(cls, value: object) -> object:
        if type(value) is not int:
            raise ValueError("invalid_version")
        return value


class ValidationReceipt(ExtractionMessage):
    status: Literal["validated"]


def _unique_fields(pairs: list[tuple[str, object]]) -> dict[str, object]:
    values = dict(pairs)
    if len(values) != len(pairs):
        raise ValueError("duplicate_key")
    return values


def validate_message(raw: bytes) -> ValidationReceipt:
    if len(raw) > MAX_BYTES:
        raise ValueError("message_too_large")
    payload = json.loads(raw.decode("utf-8"), object_pairs_hook=_unique_fields)
    message = ExtractionMessage.model_validate(payload)
    return ValidationReceipt(
        schemaVersion=message.schema_version, jobId=message.job_id, status="validated"
    )
