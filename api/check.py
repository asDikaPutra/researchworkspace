"""Validasi statis OpenAPI dan contoh Risetku. Jalankan dengan python api/check.py."""
import json
import re
import subprocess
from pathlib import Path

import yaml
from jsonschema import Draft202012Validator, FormatChecker
from openapi_spec_validator import validate

ROOT = Path(__file__).resolve().parent
if not __debug__:
    raise RuntimeError("Jalankan tanpa opsi -O agar seluruh pemeriksaan aktif.")


class UniqueLoader(yaml.SafeLoader):
    def construct_mapping(self, node, deep=False):
        data = super().construct_mapping(node, deep)
        if len(data) != len(node.value):
            raise ValueError(f"Kunci YAML berulang di baris {node.start_mark.line + 1}")
        return data


def read(name):
    doc = yaml.load((ROOT / name).read_text(), Loader=UniqueLoader)
    validate(doc)
    return doc


def validator(spec, schema):
    # Use the document root for local references, without network resolution.
    return Draft202012Validator(
        {"components": spec["components"], **schema}, format_checker=FormatChecker()
    )


def check_examples(spec, internal):
    count = 0
    for path, methods in spec["paths"].items():
        for method, op in methods.items():
            oid = op["operationId"]
            assert oid not in operations, oid
            operations[oid] = op
            params = op.get("parameters", [])
            assert set(re.findall(r"{(\w+)}", path)) == {
                p["name"] for p in params if p.get("in") == "path" and p["required"]
            }, oid
            auth = op.get("security", spec["security"])
            if internal:
                assert auth == [{"WorkerTLS": [], "Lease": []}]
            elif oid in {"getAuthConfig", "finishGoogle"}:
                assert auth == [] and method == "get"
            elif oid in {"registerEmail","loginEmail","requestPasswordReset","resetPassword",
                         "resendVerification","verifyEmail","startGoogle"}:
                assert auth == [] and method == "post"
                assert {"$ref":"#/components/parameters/X-CSRF-Token"} in params
            else:
                assert auth == [{"Session": []}]
                if method != "get":
                    for key in ("Idempotency-Key", "X-CSRF-Token"):
                        assert {"$ref": "#/components/parameters/" + key} in params, oid
                        assert spec["components"]["parameters"][key]["required"]
            for item in [op.get("requestBody", {}), *op["responses"].values()]:
                media = item.get("content", {}).get("application/json")
                if media:
                    validator(spec, media["schema"]).validate(media["example"])
                    count += 1
    for error in spec["components"]["responses"].values():
        media = error["content"]["application/problem+json"]
        validator(spec, media["schema"]).validate(media["example"])
        count += 1
    return count


def example(oid, status=None):
    op = operations[oid]
    part = op["requestBody"] if not status else op["responses"][status]
    return part["content"]["application/json"]["example"]


def guard(schema, body, allowed=False, spec=None):
    valid = validator(spec or app, {"$ref": "#/components/schemas/" + schema}).is_valid(body)
    assert valid == allowed, (schema, body)
    checks.append(schema)


app = read("openapi.yaml")
internal = read("internal.yaml")
operations, checks = {}, []
n = check_examples(app, False)
assert not {"invokeTool", "reconcileJob"}.intersection(operations)
n += check_examples(internal, True)
assert app["servers"] == [{"url": "/api/v1"}]
assert internal["servers"] == [{"url": "/internal/v1"}]
assert app["components"]["securitySchemes"]["Session"]["name"] == "__Host-risetku"
preview = example("previewDecision", "200")
receipt = example("confirmDecision", "200")
assert preview["previewToken"] == example("confirmDecision")["previewToken"]
assert preview["before"] == dict(completed=5, required=8, percent=63)
assert preview["after"] == receipt["progress"] == dict(completed=4, required=8, percent=50)
assert receipt["decision"]["version"] == preview["baseVersion"] + 1
assert receipt["decision"]["value"] == preview["proposedValue"] == "UMKM"
assert receipt["reopenedTaskIds"] == preview["reopenTaskIds"]
assert example("resolveProposal")["previewToken"] != preview["previewToken"]
quota = example("getEntitlements", "200")["quota"]
assert quota["available"] == quota["allowance"] - quota["reserved"] - quota["used"]

job = example("startAI")
for field in ["tenantId", "projectId", "provider", "budget", "usage", "systemPrompt", "tools"]:
    guard("NewJob", {**job, field: "override"})
draft = {**job, "operation": "draft"}
guard("NewJob", draft)
evidence = {k: example("createEvidence")[k] for k in ("sourceId", "sourceVersion")}
evidence["evidenceId"] = example("createEvidence", "201")["id"]
guard("NewJob", {**draft, "evidence": [evidence]}, True)
guard("NewJob", {**draft, "evidence": [evidence, evidence]})
guard("SaveSection", {**example("saveSection"), "baseVersion": 0})
guard("SaveSection", {**example("saveSection"), "baseVersion": "2"})
guard("NewEvidence", {k: v for k, v in example("createEvidence").items() if k != "pdfPage"})
guard("Approval", {"action": "accept", "baseVersion": 1})
guard("Approval", {**example("resolveProposal"), "action": "reject"})
guard("Approval", {"action": "reject", "baseVersion": 1}, True)
guard("TaskChange", {"state": "done", "baseVersion": 1})
guard("Progress", {"required": 0, "completed": 0, "percent": 100})
guard("Progress", {"required": 0, "completed": 0}, True)
guard("ContextExtraction", {**example("extractResearchContext"), "consent": False})
guard("ContextExtraction", {**example("extractResearchContext"), "policyVersion": 1})
guard("DeleteProject", {"baseVersion": 1, "confirm": "yes"})
guard("FirstDecision", {**example("createDecision"), "origin": "admin"})
guard("Job", {**example("getJob", "200"), "state": "unknown", "usage": "charged"})
guard("Job", {**example("getJob", "200"), "state": "succeeded", "usage": "reserved"})
guard("Job", {**example("getJob", "200"), "state": "unknown"}, True)
guard("Settings", {**example("createTemplate")["config"], "instructions": "{{system}}"})
guard("Settings", {**example("createTemplate")["config"], "tools": ["save_section"]})
call = example("invokeTool")
for k, x in [("sequence", 7), ("attempt", 4), ("call", {"name": "fetch_url", "arguments": {}}),
             ("call", {"name": "read_section", "arguments": {"projectId": "other"}})]:
    guard("Invocation", {**call, k: x}, spec=internal)
guard("Recheck", {**example("reconcileJob"), "state": "succeeded"}, spec=internal)
guard("Settlement", {"state": "unknown", "usage": "released"}, spec=internal)

# Compare the two contracts with the actual TypeScript catalog.
catalog = json.loads(subprocess.check_output([
    "node", "--input-type=module", "-e",
    'import {keys,tools} from "./ai/workspace.ts"; console.log(JSON.stringify({keys,tools}))'
], cwd=ROOT.parent))
config = app["components"]["schemas"]["Settings"]["properties"]
assert catalog["keys"] == config["memory"]["items"]["enum"]
assert catalog["tools"] == config["tools"]["items"]["enum"]
for schema in ["ToolCall", "ToolResult"]:
    options = internal["components"]["schemas"][schema]["oneOf"]
    assert [i["properties"]["name"]["const"] for i in options] == catalog["tools"]
print(f"OK · 2 OpenAPI · {len(operations)} operasi · {n} contoh JSON · {len(checks)} kasus skema")
