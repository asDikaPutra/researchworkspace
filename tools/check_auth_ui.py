"""Run against local npm start with the development mailbox, no SMTP."""
import json
import os
import re
from pathlib import Path
from shutil import which
from uuid import uuid4

from playwright.sync_api import expect, sync_playwright
from check_workspace_ui import check_workspace

if os.environ.get("SMTP_HOST") or re.search(r"(?m)^\s*(?:export\s+)?SMTP_HOST\s*=", Path(".env.auth").read_text()):
    raise SystemExit("Uji ini khusus kotak surat lokal tanpa SMTP.")

base = "http://127.0.0.1:3000"
email = f"risetku-{uuid4().hex}@example.invalid"
password = uuid4().hex
updated = uuid4().hex
mailbox = Path("apps/api/.auth-mail")


def link(purpose):
    for path in mailbox.glob("*.json"):
        mail = json.loads(path.read_text())
        if mail["to"] == email and mail["purpose"] == purpose:
            assert mail["link"].startswith(base + "/")
            path.unlink()
            return mail["link"]
    raise AssertionError("Tautan latihan belum tersedia")


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page()
    page.set_default_timeout(7500)
    for width in [1440, 768, 360]:
        page.set_viewport_size({"width": width, "height": 920})
        page.goto(base + "/daftar", wait_until="networkidle")
        expect(page.locator("form button.primary")).to_be_enabled()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.fill("#name", "Rani Putri")
    page.fill("#email", email)
    page.fill("#password", password)
    page.fill("#confirm", "salah-" + password)
    page.click("form button.primary")
    expect(page.locator(".issue")).to_contain_text("belum sama")
    page.fill("#confirm", password)
    page.click("form button.primary")
    expect(page.locator("h1")).to_have_text("Periksa kotak masuk")
    alias = "http://localhost:3000"
    page.goto(link("verify").replace(base, alias))
    expect(page).to_have_url(base + "/verifikasi")
    expect(page.locator("form button.primary")).to_be_enabled()
    page.click("form button.primary")
    expect(page.get_by_role("status")).to_contain_text("diverifikasi")

    def login(secret):
        page.fill("#email", email)
        page.fill("#password", secret)
        page.click("form button.primary")
        expect(page).to_have_url(base + "/beranda")

    page.goto(alias + "/masuk?next=%2Fberanda")
    expect(page).to_have_url(base + "/masuk?next=%2Fberanda")
    login(password)
    check_workspace(page, base)
    page.goto(base + "/akun")
    expect(page.locator(".person")).to_contain_text(email)
    page.click(".account .primary")
    expect(page.get_by_role("status")).to_contain_text("keluar")
    page.click('a[href="/lupa-password"]')
    page.fill("#email", email)
    page.click("form button.primary")
    expect(page.locator("h1")).to_have_text("Periksa kotak masuk")
    page.goto(link("reset"))
    page.fill("#password", updated)
    page.fill("#confirm", updated)
    page.click("form button.primary")
    expect(page.get_by_role("status")).to_contain_text("diperbarui")
    login(updated)
    expect(page.locator(".switch")).to_contain_text("Literasi digital")
    expect(page.locator(".vista a")).to_have_attribute("href", re.compile("/pustaka$"))
    page.goto(base + "/akun")
    expect(page.locator(".person")).to_contain_text(email)
    page.click(".account .secondary")
    expect(page.get_by_role("status")).to_contain_text("keluar")
    page.goto(base + "/akun")
    expect(page).to_have_url(base + "/masuk")
    browser.close()
print("OK · UI 1440/768/360, daftar, verifikasi, masuk, pemulihan, keluar, sesi dicabut")
