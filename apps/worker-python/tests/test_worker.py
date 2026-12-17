import json
from io import BytesIO, StringIO

import pytest

from export_schemas import TARGET, schemas
from risetku_worker.__main__ import run
from risetku_worker.extraction.contract import MAX_BYTES, validate_message

JOB_ID = "d33602a4-f649-47c1-a8a0-16563761ae54"
MESSAGE = {"schemaVersion": 1, "jobId": JOB_ID}
VALID = json.dumps(MESSAGE).encode()


def test_receipt_is_deterministic_and_never_marks_extraction_complete():
    for _ in range(2):
        output = StringIO()
        assert run(BytesIO(VALID), output) == 0
        assert json.loads(output.getvalue()) == {**MESSAGE, "status": "validated"}


@pytest.mark.parametrize("field", ["tenantId", "projectId", "url", "content", "token", "path"])
def test_context_never_comes_from_message(field):
    raw = json.dumps({**MESSAGE, field: "private text"}).encode()
    with pytest.raises(ValueError):
        validate_message(raw)


@pytest.mark.parametrize(
    "bad",
    [
        b"",
        b"[]",
        b"null",
        b"{",
        b"\xff",
        b'{"schemaVersion":1,"schemaVersion":1,"jobId":"' + JOB_ID.encode() + b'"}',
        VALID + b"\n" + VALID,
        VALID + b" " * MAX_BYTES,
        *[json.dumps({**MESSAGE, "schemaVersion": v}).encode() for v in [True, 1.0, "1", 2]],
        *[
            json.dumps({**MESSAGE, "jobId": i}).encode()
            for i in [0, None, "../file", JOB_ID + "\n"]
        ],
        json.dumps({"schemaVersion": 1}).encode(),
        json.dumps({"jobId": JOB_ID}).encode(),
        json.dumps({**MESSAGE, "content": "do-not-leak"}).encode(),
    ],
)
def test_fail_closed(bad, capsys):
    output = StringIO()
    assert run(BytesIO(bad), output) == 2
    assert output.getvalue() == '{"error":"invalid_message"}\n'
    assert capsys.readouterr() == ("", "")


def test_input_read_limit():
    source = BytesIO(VALID + b" " * (2 * MAX_BYTES))
    assert run(source, StringIO()) == 2
    assert source.tell() == MAX_BYTES + 1
    assert validate_message(VALID.ljust(MAX_BYTES)).job_id == JOB_ID


def test_nest_contract_is_current():
    for name, expected in schemas().items():
        assert json.loads((TARGET / name).read_text()) == expected
