"""Workspace checks on a new, verified account created by check_auth_ui.py."""

import os
import re
from pathlib import Path

from playwright.sync_api import expect


def check_workspace(page, base):
    errors = []
    page.on("pageerror", lambda error: errors.append(error))

    def click(text):
        page.get_by_text(text, exact=True).filter(visible=True).first.click()

    def fill(name, value):
        page.locator(f'[name="{name}"]').fill(value)

    def saved():
        expect(page.get_by_role("status")).to_have_text("Perubahan tersimpan.")

    def layout(width, name):
        page.set_viewport_size({"width": width, "height": 960})
        page.evaluate("document.fonts.ready")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (
            width,
            name,
        )
        assert not re.search(
            r"\b(lokal|latihan|pengujian|simulasi|uji coba)\b",
            page.locator("body").inner_text(),
            re.I,
        )
        if output := os.getenv("WORKSPACE_SCREENSHOTS"):
            page.screenshot(path=Path(output) / f"{name}-{width}.png", full_page=True)

    page.goto(base + "/beranda")
    expect(page.locator("main h1")).to_contain_text("Halo")
    layout(1440, "beranda")
    click("Saya sudah punya draf")
    expect(page.locator('[name="stage"]')).to_have_value("proposal")
    fill("name", "Skripsi Rani")
    layout(360, "buat")
    click("Lanjutkan")
    click("Lanjutkan tanpa AI")
    expect(page.locator(".choice:has-text('Sudah punya draf') input")).to_be_checked()
    layout(360, "mulai")
    click("Mulai riset")
    expect(page).to_have_url(re.compile("/naskah$"))
    root = page.url.removesuffix("/naskah")
    fill("body", "Perpustakaan digital dan kebiasaan membaca mahasiswa.")
    click("Simpan naskah")
    saved()
    page.reload()
    expect(page.locator('[name="body"]')).to_have_value(
        re.compile("Perpustakaan digital")
    )
    page.click(".tick")
    fill("outcome", "Draf pendahuluan tersimpan.")
    click("Tandai selesai")
    expect(page.locator(".done")).to_have_count(1)
    page.click(".mobile")
    page.locator("dialog nav").get_by_text("Ikhtisar").click()
    expect(page.locator("progress")).to_have_attribute("value", "14")
    for width in (360, 390, 768, 1024, 1440):
        layout(width, "ikhtisar")
        assert page.locator(".desktop:visible, .mobile:visible").count() == 1
    click("Lanjutkan riset")
    fill("topic", "Literasi digital")
    fill("reason", "Akses data perpustakaan tersedia.")
    click("Simpan topik")
    saved()
    click("Ke Pustaka")
    fill("title", "Akses pengetahuan")
    fill("author", "Indah")
    fill("doi", "10.1234/abc")
    click("Simpan sumber")
    saved()
    click("Ke Rancangan")
    fill("question", "Bagaimana akses mahasiswa?")
    fill("objective", "Memetakan akses.")
    fill("method", "Survei")
    click("Simpan rancangan")
    saved()
    click("Tinjauan")
    fill("body", "Tinjau kembali jumlah responden.")
    click("Simpan catatan")
    saved()
    page.click(".add")
    fill("title", "Tinjau sampel")
    page.locator("dialog").get_by_role("button", name="Tambah tugas").click()
    expect(page.locator(".taskbox")).to_contain_text("Tinjau sampel")
    click("Seminar")
    expect(page.locator("main")).to_contain_text("Cetak naskah")
    page.emulate_media(media="print")
    expect(page.locator(".printout")).to_be_visible()
    page.emulate_media(media="screen")
    page.goto(base + "/beranda")
    click("Lanjutkan riset")
    expect(page).to_have_url(root)
    expect(page.locator("progress")).to_have_attribute("value", "13")
    click("Lihat semua")
    page.get_by_role("button", name="Prioritaskan Tinjau sampel", exact=True).click()
    expect(page.locator(".priority")).to_be_visible()
    page.goto(root)
    expect(page.locator(".vista a")).to_have_attribute("href", re.compile("/tinjauan$"))
    click("Pengaturan")
    click("Arsipkan proyek")
    click("Ya, arsipkan")
    click("Pulihkan")
    expect(page).to_have_url(root)
    expect(page.locator("progress")).to_have_attribute("value", "13")
    for entry, route in [
        ("Punya sumber bacaan", "pustaka"),
        ("Sudah punya topik", "eksplorasi"),
        ("Belum tahu topiknya", "eksplorasi"),
    ]:
        page.goto(base + "/proyek/baru")
        fill("name", entry)
        click("Lanjutkan")
        if route == "pustaka":
            click("Atur nanti")
            click("Lanjutkan persiapan")
            page.locator('input[type="checkbox"]').first.check()
            fill("origin", "Pedoman Fakultas")
            fill("rules", "Penulisan mandiri.")
            page.locator('input[type="checkbox"]').last.check()
            click("Konfirmasi pedoman")
        else:
            click("Lanjutkan tanpa AI")
        page.locator(".choice").get_by_text(entry, exact=True).click()
        click("Mulai riset")
        expect(page).to_have_url(re.compile("/" + route + "$"))
        expect(page.locator(".editor")).to_be_visible()
    assert not errors, errors
    print(
        "OK · proyek, persiapan, tujuh bagian, tugas, arsip, pemulihan dan empat titik awal"
    )
