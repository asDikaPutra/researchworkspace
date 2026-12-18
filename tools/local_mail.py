"""Synthetic account tests only, with the local development mailbox."""

import json
import os
import re
from pathlib import Path
from uuid import uuid4

from playwright.sync_api import expect

if os.environ.get("SMTP_HOST") or re.search(
    r"(?m)^\s*(?:export\s+)?SMTP_HOST\s*=", Path(".env.auth").read_text()
):
    raise SystemExit("Uji ini khusus kotak surat lokal tanpa SMTP.")

base = "http://127.0.0.1:3000"
mailbox = Path("apps/api/.auth-mail")


def link(email, purpose):
    for path in mailbox.glob("*.json"):
        mail = json.loads(path.read_text())
        if mail["to"] == email and mail["purpose"] == purpose:
            assert mail["link"].startswith(base + "/")
            path.unlink()
            return mail["link"]
    raise AssertionError("Tautan latihan belum tersedia")


def login(page, credentials):
    email, password = credentials
    page.goto(base + "/masuk")
    page.fill("#email", email)
    page.fill("#password", password)
    page.click("form button.primary")
    expect(page).to_have_url(base + "/beranda")


def register(page, name):
    email, password = f"risetku-{uuid4().hex}@example.invalid", uuid4().hex
    page.goto(base + "/daftar")
    for field, value in [
        ("name", name),
        ("email", email),
        ("password", password),
        ("confirm", password),
    ]:
        page.fill("#" + field, value)
    page.click("form button.primary")
    expect(page.locator("h1")).to_have_text("Periksa kotak masuk")
    page.goto(link(email, "verify"))
    page.click("form button.primary")
    expect(page.get_by_role("status")).to_contain_text("diverifikasi")
    login(page, (email, password))
    expect(page.get_by_role("dialog", name="Kamu sudah sampai mana?")).to_be_visible()
    return email, password
