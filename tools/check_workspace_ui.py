"""Workspace checks on a new, verified account created by check_auth_ui.py."""

import os
import re
from pathlib import Path
from uuid import uuid4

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
            page.screenshot(
                path=Path(output) / f"{name}-{width}.png",
                full_page=not page.locator("dialog[open]").count(),
            )

    expect(page.locator(".vista")).to_contain_text("Buat proyek")
    expect(page.locator("main h1")).to_contain_text("Halo")
    nav = page.locator(".rail nav[aria-label='Navigasi utama']")
    panel = page.locator("dialog.project-panel")
    expect(nav.locator("a,button")).to_have_count(7)
    layout(1440, "beranda")
    nav.get_by_text("Naskah").click()
    expect(panel).to_contain_text("untuk membuka Naskah")
    expect(panel).to_contain_text("Belum ada proyek aktif")
    page.keyboard.press("Escape")
    expect(panel).to_be_hidden()
    create = page.get_by_role("dialog", name="Buat proyek penelitian")
    start = page.get_by_role("button", name="Buat proyek", exact=True)
    start.click()
    expect(create).to_be_visible()
    expect(page).to_have_url(base + "/beranda")
    expect(create.locator('[name="name"]')).to_be_focused()
    expect(create.locator('[name="stage"]')).to_have_value("explore")
    fill("name", "   ")
    click("Buat dan lanjutkan")
    expect(create).to_be_visible()
    # A rejected save keeps the fields available for correction and retry.
    fill("name", "Riset mandiri")
    page.route(
        "**/api/v1/projects",
        lambda route: route.fulfill(
            status=422, json={"code": "invalid_input", "title": "Periksa isian."}
        ),
        times=1,
    )
    click("Buat dan lanjutkan")
    expect(create.get_by_role("alert")).to_contain_text("Periksa isian.")
    expect(create.locator('[name="name"]')).to_have_value("Riset mandiri")
    page.keyboard.press("Escape")
    expect(create).to_be_hidden()
    expect(start).to_be_focused()
    page.goto(base + "/proyek/baru?jalur=draft")
    expect(create).to_be_visible()
    expect(page).to_have_url(base + "/beranda")
    expect(create.locator('[name="stage"]')).to_have_value("proposal")
    create.get_by_role("button", name="Tutup").click()
    page.reload()
    expect(start).to_be_visible()
    expect(create).to_have_count(0)
    click("Saya sudah punya draf")
    expect(page).to_have_url(base + "/beranda")
    expect(page.locator('[name="stage"]')).to_have_value("proposal")
    fill("name", "Skripsi Rani")
    layout(360, "buat")
    click("Buat dan lanjutkan")
    click("Lanjutkan tanpa AI")
    expect(page.locator(".choice:has-text('Sudah punya draf') input")).to_be_checked()
    layout(360, "mulai")
    click("Mulai riset")
    expect(page).to_have_url(re.compile("/naskah$"))
    root = page.url.removesuffix("/naskah")
    fill("body", "Perpustakaan digital dan kebiasaan membaca mahasiswa.")
    # Cancelling a new project must leave the current editor and its text intact.
    page.click(".mini-project")
    click("Buat proyek baru")
    expect(create).to_be_visible()
    expect(page.locator("dialog[open]")).to_have_count(1)
    expect(page).to_have_url(root + "/naskah")
    click("Batal")
    expect(page.locator('[name="body"]')).to_have_value(
        re.compile("Perpustakaan digital")
    )
    page.click(".mini-project")
    click("Kelola semua proyek")
    expect(panel.locator(".project-results .pick")).to_have_count(1)
    expect(page).to_have_url(root + "/naskah")
    panel.get_by_text("Arsip", exact=True).click()
    expect(panel).to_contain_text("Arsip masih kosong")
    page.keyboard.press("Escape")
    expect(page.locator('[name="body"]')).to_have_value(
        re.compile("Perpustakaan digital")
    )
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
    page.locator("dialog nav").get_by_text("Beranda").click()
    expect(page.locator("progress")).to_have_attribute("value", "14")
    for width in (360, 390, 768, 1024, 1440):
        layout(width, "beranda-proyek")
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
    expect(page.locator(".top h2")).to_have_text("Beranda")
    expect(page.locator(".rail nav a[aria-current]")).to_have_text("Beranda")
    expect(page.locator(".switch")).to_contain_text("Skripsi Rani")
    expect(page.locator(".journey")).to_be_visible()
    expect(page.locator(".vista a")).to_have_attribute(
        "href", re.compile("/eksplorasi$")
    )
    expect(page.locator("progress")).to_have_attribute("value", "13")
    click("Lihat semua")
    page.get_by_role("button", name="Prioritaskan Tinjau sampel", exact=True).click()
    expect(page.locator(".priority")).to_be_visible()
    page.goto(root)
    expect(page.locator(".vista a")).to_have_attribute("href", re.compile("/tinjauan$"))
    click("Pengaturan")
    click("Arsipkan proyek")
    click("Ya, arsipkan")
    expect(page.get_by_text("Pulihkan", exact=True)).to_be_visible()
    page.goto(base + "/beranda")
    expect(page.locator(".vista")).to_contain_text("Buat proyek")
    page.click(".switch")
    panel.get_by_text("Arsip", exact=True).click()
    click("Pulihkan")
    expect(page).to_have_url(root)
    expect(page.locator("progress")).to_have_attribute("value", "13")
    for entry, route, title in [
        ("Punya sumber bacaan", "pustaka", "Literasi digital"),
        ("Sudah punya topik", "eksplorasi", "Minat baca mahasiswa"),
        ("Belum tahu topiknya", "eksplorasi", "Media belajar"),
    ]:
        if route == "pustaka":
            page.click(".switch")
            click("Buat proyek baru")
            expect(page).to_have_url(root)
        elif entry == "Sudah punya topik":
            page.goto(base + "/proyek")
            expect(panel).to_be_visible()
            expect(page).to_have_url(base + "/beranda")
            expect(nav.locator("a")).to_have_count(7)
            panel.get_by_role("button", name="Buat proyek", exact=True).click()
        else:
            page.goto(base + "/proyek/baru")
            expect(page).to_have_url(base + "/beranda")
        expect(create).to_be_visible()
        fill("name", title)
        click("Buat dan lanjutkan")
        if route == "pustaka":
            click("Atur nanti")
            expect(page.locator(".vista")).to_contain_text("Lanjutkan persiapan")
            page.goto(base + "/beranda")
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
    # A stale ID must not expose an inaccessible project or force manual selection.
    page.evaluate("""() => {
      const key=Object.keys(localStorage).find(k=>k.startsWith("risetku:last:"));
      localStorage.setItem(key,crypto.randomUUID());
    }""")
    # Reopen an older project and verify the chosen one wins over creation order.
    page.goto(base + "/beranda")
    expect(page.locator(".switch")).to_contain_text("Media belajar")
    page.click(".switch")
    menu = page.get_by_role("dialog", name="Proyek saya")
    expect(menu.locator(".pick")).to_have_count(4)
    expect(menu.locator(".pick[aria-current]")).to_contain_text("Media belajar")
    expect(menu.get_by_role("button", name="Buat proyek baru")).to_be_visible()
    layout(1440, "pilih-proyek")
    page.set_viewport_size({"width": 1024, "height": 620})
    assert menu.evaluate("el=>el.getBoundingClientRect().bottom <= innerHeight")
    page.keyboard.press("Escape")
    expect(menu).to_be_hidden()
    page.set_viewport_size({"width": 1440, "height": 960})
    page.click(".switch")
    menu.get_by_text("Skripsi Rani").click()
    expect(page).to_have_url(root)
    expect(page.locator("progress")).to_have_attribute("value", "13")
    page.goto(base + "/beranda")
    expect(page.locator(".switch")).to_contain_text("Skripsi Rani")
    expect(page.locator(".vista a")).to_have_attribute("href", re.compile("/tinjauan$"))
    page.click(".switch")
    click("Buat proyek baru")
    expect(create).to_be_visible()
    expect(create.locator('[name="name"]')).to_have_value("")
    for width in (1440, 768, 390, 360):
        layout(width, "modal-proyek")
        assert create.evaluate("el=>el.scrollWidth <= el.clientWidth")
    click("Batal")
    expect(page).to_have_url(base + "/beranda")
    expect(page.locator("progress")).to_have_attribute("value", "13")
    page.set_viewport_size({"width": 390, "height": 844})
    page.click(".mini-project")
    expect(menu.locator(".pick")).to_have_count(4)
    layout(390, "pilih-proyek")
    menu.get_by_text("Kelola semua proyek").click()
    expect(page).to_have_url(base + "/beranda")
    expect(panel.locator(".project-results .pick")).to_have_count(4)
    layout(390, "kelola-proyek")
    expect(panel.locator(".pick[aria-current]")).to_contain_text("Skripsi Rani")
    page.fill('input[name="q"]', "Skripsi Rani")
    click("Cari")
    expect(panel.locator(".pick")).to_have_count(1)
    panel.get_by_role("button", name="Buat proyek", exact=True).click()
    expect(create).to_be_visible()
    click("Batal")
    expect(panel.locator("input[name=q]")).to_have_value("Skripsi Rani")
    expect(panel.locator(".pick")).to_have_count(1)
    panel.locator(".pick").click()
    expect(panel).to_be_hidden()
    expect(page.locator("progress")).to_have_attribute("value", "13")
    page.set_viewport_size({"width": 1440, "height": 960})
    page.click(".account")
    page.locator("dialog").get_by_text("Proyek saya", exact=True).click()
    expect(panel.locator(".pick")).to_have_count(4)
    expect(nav.locator("a")).to_have_count(7)
    layout(1440, "kelola-proyek")
    panel.get_by_text("Media belajar").click()
    expect(page.locator(".switch")).to_contain_text("Media belajar")
    page.goto(base + "/proyek?q=Skripsi%20Rani")
    expect(panel.locator(".pick")).to_have_count(1)
    panel.locator(".pick").click()
    expect(page).to_have_url(root)
    expect(page.locator("progress")).to_have_attribute("value", "13")
    click("Pengaturan")
    click("Arsipkan proyek")
    click("Ya, arsipkan")
    expect(page.get_by_text("Pulihkan", exact=True)).to_be_visible()
    expect(page).to_have_url(base + "/beranda")
    expect(nav.locator("a")).to_have_count(7)
    expect(panel.locator(".pick")).to_contain_text("Skripsi Rani")
    layout(1440, "arsip")
    page.keyboard.press("Escape")
    page.goto(root)
    expect(panel.get_by_text("Pulihkan")).to_be_visible()
    expect(page).to_have_url(base + "/beranda")
    page.goto(base + "/proyek/" + str(uuid4()))
    expect(panel.get_by_role("alert")).to_contain_text("Proyek tidak tersedia")
    expect(page).to_have_url(base + "/beranda")
    expect(nav.locator("a")).to_have_count(7)
    page.goto(base + "/proyek?arsip=1")
    expect(panel.get_by_text("Pulihkan")).to_be_visible()
    page.keyboard.press("Escape")
    expect(page.locator(".switch")).to_contain_text("Media belajar")
    expect(page.locator("progress")).to_have_attribute("value", "0")
    page.click(".switch")
    expect(menu.locator(".pick")).to_have_count(3)
    menu.get_by_text("Literasi digital").click()
    expect(page.locator(".switch")).to_contain_text("Literasi digital")
    expect(page.locator(".vista a")).to_have_attribute("href", re.compile("/pustaka$"))
    assert not errors, errors
    print(
        "OK · proyek, persiapan, tujuh bagian, tugas, arsip, pemulihan dan empat titik awal"
    )
