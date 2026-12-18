"""S1-09. Chromium, local development mailbox, synthetic data only."""

import re
from shutil import which

from local_mail import base, login, register
from playwright.sync_api import expect, sync_playwright


def button(page, label):
    return page.get_by_role("button", name=label, exact=True)


def logout(page):
    page.goto(base + "/akun")
    page.click(".account .primary")
    expect(page.get_by_role("status")).to_contain_text("keluar")


def resume(page):
    dialog = page.get_by_role("dialog", name="Mau lanjut dari tadi?")
    expect(dialog).to_be_visible()
    assert dialog.evaluate("el => el.scrollWidth <= el.clientWidth")
    button(dialog, "Lanjutkan").press("Enter")
    expect(page.locator(".first-project")).to_be_visible()


def check(browser):
    context = browser.new_context(viewport={"width": 360, "height": 800})
    errors = []
    context.on("page", lambda tab: tab.on("pageerror", errors.append))
    page = context.new_page()
    rani = register(page, "Rani")
    page.locator(".start-card.topic").click()
    page.get_by_role("radio", name="S2 · Tesis").check()
    page.fill('input[name="name"]', "Riset Rani")
    page.locator(".extra-options summary").click()
    page.fill('input[name="field"]', "Pendidikan")
    page.select_option('[name="language"]', "en")
    page.select_option('[name="stage"]', "revision")
    page.locator(".context-toggle").click()
    context.set_offline(True)
    page.fill('[name="topic"]', "Minat baca")
    button(page, "Mulai riset").click()
    expect(page.locator("dialog").get_by_role("alert")).to_contain_text(
        "Koneksi terputus"
    )
    expect(page.locator(".recovery-note")).to_contain_text("tersimpan")
    assert page.evaluate("""() => {
        const key = Object.keys(localStorage).find(k => k.startsWith("risetku:onboarding:"));
        return !!key && !/Riset Rani|Minat baca|Pendidikan/.test(localStorage.getItem(key));
    }""")
    page.close()
    context.set_offline(False)
    page = context.new_page()
    page.goto(base + "/beranda")
    resume(page)
    expect(page.locator('input[name="name"]')).to_have_value("Riset Rani")
    expect(page.get_by_role("radio", name="S2 · Tesis")).to_be_checked()
    expect(page.locator('input[name="field"]')).to_have_value("Pendidikan")
    expect(page.locator('[name="language"]')).to_have_value("en")
    expect(page.locator('[name="stage"]')).to_have_value("revision")
    expect(page.locator('[name="topic"]')).to_have_value("Minat baca")
    print("PASS · offline, tutup tab, pulihkan semua isian manual")

    # End this session normally in another tab before submitting.
    account = context.new_page()
    logout(account)
    account.close()
    if "/masuk" not in page.url:
        button(page, "Mulai riset").click()
    expect(page).to_have_url(re.compile("/masuk"))
    register(page, "Arif")
    page.locator(".start-card.draft").click()
    expect(page.locator('[name="name"]')).to_have_value("")
    expect(page.locator(".first-project")).not_to_contain_text("Rani")
    page.locator("input[type=file]").set_input_files(
        {
            "name": "bacaan.txt",
            "mimeType": "text/plain",
            "buffer": b"Topik: Pustaka Arif\nTujuan: Mengenali bacaan",
        }
    )
    page.fill('[name="topic"]', "Pustaka Arif hasil suntingan")
    page.fill('[name="question"]', "Apa yang dibaca?")
    button(page, "Lepas draf").click()
    page.reload()
    resume(page)
    expect(page.locator('[name="topic"]')).to_have_value("")
    expect(page.locator('[name="question"]')).to_have_value("Apa yang dibaca?")
    page.locator("input[type=file]").set_input_files(
        {
            "name": "bacaan.txt",
            "mimeType": "text/plain",
            "buffer": b"Topik: Pustaka Arif",
        }
    )
    page.locator(".review-context input").check()
    page.reload()
    resume(page)
    expect(page.locator(".first-project")).not_to_contain_text("Pustaka Arif")
    expect(page.locator(".review-context")).to_have_count(0)
    expect(button(page, "Mulai riset")).to_be_disabled()
    button(page, "Lanjut tanpa berkas").click()
    expect(button(page, "Mulai riset")).to_be_enabled()
    print("PASS · akun berbeda, berkas dan persetujuan tidak dipulihkan")

    page.reload()
    button(page, "Nanti saja").click()
    page.reload()
    expect(page.locator(".vista")).to_be_visible()
    expect(page.locator("dialog")).to_have_count(0)
    button(page, "Lanjutkan persiapan").click()
    button(page, "Mulai ulang").click()
    button(page, "Batal").click()
    button(page, "Mulai ulang").click()
    button(page, "Hapus dan mulai ulang").click()
    expect(page.locator(".start-grid")).to_be_visible()
    page.reload()
    expect(page.locator(".vista")).to_be_visible()
    expect(page.locator("dialog")).to_have_count(0)
    print("PASS · tunda, buka dari Beranda, konfirmasi mulai ulang")

    page.evaluate("""() => {
        const write = Storage.prototype.setItem;
        Storage.prototype.setItem = function(key, value) {
            if (key.startsWith("risetku:onboarding:"))
                throw new DOMException("Full", "QuotaExceededError");
            return write.call(this, key, value);
        };
    }""")
    button(page.locator(".vista"), "Buat proyek").click()
    page.locator(".start-card.idea").click()
    expect(page.locator("dialog").get_by_role("alert")).to_contain_text(
        "belum bisa disimpan"
    )
    button(page, "Mulai riset").click()
    expect(page).to_have_url(re.compile("/eksplorasi$"))
    print("PASS · penyimpanan penuh, peringatan muncul dan proyek tetap bisa dibuat")

    logout(page)
    login(page, rani)
    resume(page)
    expect(page.locator('[name="topic"]')).to_have_value("Minat baca")

    # The server processed creation but the client never received its reply.
    def lose_reply(route):
        response = route.fetch()
        assert response.status == 201
        route.abort()

    page.route("**/api/v1/projects", lose_reply, times=1)
    button(page, "Mulai riset").click()
    expect(page.locator("dialog").get_by_role("alert")).to_contain_text(
        "Koneksi terputus"
    )
    button(page, "Mulai riset").click()
    expect(page).to_have_url(re.compile("/eksplorasi$"))
    expect(page.locator('[name="topic"]')).to_have_value("Minat baca")
    assert page.evaluate(
        "!Object.keys(localStorage).some(k=>k.startsWith('risetku:onboarding:'))"
    )
    page.goto(base + "/proyek")
    expect(page.locator(".project-results b")).to_have_text(["Riset Rani"])
    assert not errors
    print("PASS · login ulang, respons hilang, satu proyek dan progres dibersihkan")
    context.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which("chromium"))
        check(browser)
        browser.close()
