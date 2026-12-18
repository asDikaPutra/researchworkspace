"""S1-07. Run against local npm start and a disposable development mailbox."""

from dataclasses import dataclass
from shutil import which

from local_mail import base, login, register
from playwright.sync_api import expect, sync_playwright


@dataclass(frozen=True)
class Project:
    name: str
    root: str

    @property
    def draft(self):
        return "Catatan bacaan " + self.name

    @property
    def task(self):
        return "Tinjau rujukan " + self.name


def editor(page, project):
    expect(page.locator(".switch")).to_contain_text(project.name)
    expect(page.locator('[name="body"]')).to_have_value(project.draft)
    expect(page.locator(".taskbox .task b")).to_contain_text([project.task])


def create(page, name, *, first=False):
    if first:
        page.get_by_text("Sudah punya draf", exact=True).click()
    else:
        page.click(".switch")
        page.get_by_text("Buat proyek baru", exact=True).click()
    page.fill('dialog [name="name"]', name)
    if not first:
        page.get_by_role("button", name="Buat dan lanjutkan").click()
        page.locator(".choice").get_by_text("Sudah punya draf", exact=True).click()
    page.get_by_role("button", name="Mulai riset").click()
    expect(page.locator(".editor")).to_be_visible()
    assert page.url.endswith("/naskah")
    project = Project(name, page.url.removesuffix("/naskah"))
    page.fill('[name="body"]', project.draft)
    page.get_by_text("Simpan naskah", exact=True).click()
    expect(page.get_by_role("status")).to_have_text("Perubahan tersimpan.")
    page.click(".add")
    page.fill('dialog [name="title"]', project.task)
    page.locator("dialog").get_by_role("button", name="Tambah tugas").click()
    editor(page, project)
    return project


def check_lists(page, own, other, other_owner):
    page.goto(base + "/beranda")
    expect(page.locator(".switch")).to_contain_text(own[1].name)
    page.click(".switch")
    page.get_by_text("Kelola semua proyek").click()
    panel = page.locator("dialog.project-panel")
    rows = panel.locator(".project-results b")
    expect(rows).to_have_count(2)
    assert set(rows.all_text_contents()) == {p.name for p in own}
    search = panel.get_by_role("searchbox")
    search.fill(other[0].name)
    search.press("Enter")
    expect(panel).to_contain_text("Proyek tidak ditemukan")
    search.fill(own[0].name)
    search.press("Enter")
    expect(rows).to_have_text([own[0].name])
    rows.click()
    expect(page.locator(".switch")).to_contain_text(own[0].name)
    page.goto(base + "/beranda")
    expect(page.locator(".switch")).to_contain_text(own[0].name)
    # An unavailable project link must return to the viewer's own workspace.
    page.goto(other[0].root)
    expect(panel.get_by_role("alert")).to_contain_text("Proyek tidak tersedia")
    expect(page).to_have_url(base + "/beranda")
    expect(page.locator(".switch")).to_contain_text(own[0].name)
    expect(rows).to_have_count(2)
    assert set(rows.all_text_contents()) == {p.name for p in own}
    body = page.locator("body")
    expect(body).not_to_contain_text(other_owner)
    for project in other:
        expect(body).not_to_contain_text(project.name)


def archive(page, project, fallback):
    page.goto(project.root + "/pengaturan")
    page.get_by_text("Arsipkan proyek", exact=True).click()
    page.get_by_text("Ya, arsipkan", exact=True).click()
    expect(page.locator(".project-results b")).to_have_text([project.name])
    page.reload()
    expect(page.locator(".switch")).to_contain_text(fallback.name)
    expect(page.locator(".rail nav[aria-label='Navigasi utama'] a")).to_have_count(7)


def restore(page, project):
    page.goto(base + "/proyek?arsip=1")
    expect(page.locator(".project-results b")).to_have_text([project.name])
    page.get_by_text("Pulihkan", exact=True).click()
    expect(page).to_have_url(project.root)
    page.locator(".rail").get_by_text("Naskah", exact=True).click()
    editor(page, project)


def hold_workspace(page, project):
    # Hold the real read after HTTP completes, without timers or mocked data.
    slow = page.context.new_page()
    slow.add_init_script("""
        const read = window.fetch;
        window.fetch = async (...args) => {
          const response = await read(...args);
          if (location.pathname.endsWith('/naskah') && response.ok && response.url.endsWith('/workspace')) {
            await new Promise(resolve => { window.releaseWorkspace = resolve; });
          }
          return response;
        };
    """)
    slow.goto(project.root + "/naskah")
    slow.wait_for_function("typeof window.releaseWorkspace === 'function'")
    expect(slow.locator(".waiting")).to_be_visible()
    page.bring_to_front()
    return slow


def delayed_reads(page, r1, r2, arif, a2):
    slow = hold_workspace(page, r1)
    page.click(".switch")
    page.locator("dialog .pick").filter(has_text=r2.name).click()
    page.locator(".rail").get_by_text("Naskah", exact=True).click()
    editor(page, r2)
    slow.evaluate("window.releaseWorkspace()")
    editor(slow, r1)
    editor(page, r2)
    slow.close()
    page.goto(base + "/beranda")
    expect(page.locator(".switch")).to_contain_text(r2.name)
    print("PASS · Respons R1 terlambat, R2 tetap terpilih")

    slow = hold_workspace(page, r1)
    page.goto(base + "/akun")
    page.click(".account .primary")
    expect(page.get_by_role("status")).to_contain_text("keluar")
    login(page, arif)
    expect(page.locator(".switch")).to_contain_text(a2.name)
    page.locator(".rail").get_by_text("Naskah", exact=True).click()
    editor(page, a2)
    # Any editor mounted in the old document before redirect is a failure.
    slow.evaluate("""() => {
        new MutationObserver(() => {
            if (document.querySelector('.editor, .taskbox, .switch'))
                sessionStorage.setItem('stale-render', 'yes');
        }).observe(document.body, {subtree: true, childList: true});
        window.releaseWorkspace();
    }""")
    expect(slow).to_have_url(base + "/beranda")
    expect(slow.locator(".switch")).to_contain_text(a2.name)
    expect(slow.locator("body")).not_to_contain_text(r1.name)
    assert slow.evaluate("sessionStorage.getItem('stale-render')") is None
    editor(page, a2)
    slow.close()
    page.reload()
    editor(page, a2)
    print("PASS · respons lama setelah berganti akun")


def run(browser):
    rani, arif = browser.new_context(), browser.new_context()
    errors = []
    for context in (rani, arif):
        context.set_default_timeout(10000)
        context.on("page", lambda tab: tab.on("pageerror", errors.append))
    r, a = rani.new_page(), arif.new_page()
    register(r, "Rani")
    credentials = register(a, "Arif")
    r1, r2 = create(r, "Pustaka R1", first=True), create(r, "Minat baca R2")
    a1, a2 = create(a, "Pustaka A1", first=True), create(a, "Minat baca A2")
    check_lists(r, (r1, r2), (a1, a2), "Arif")
    check_lists(a, (a1, a2), (r1, r2), "Rani")
    print(
        "PASS · dua akun, empat proyek, daftar, pencarian, tautan dan pilihan terakhir"
    )
    archive(r, r1, r2)
    archive(a, a1, a2)
    restore(r, r1)
    restore(a, a1)
    print("PASS · arsip, navigasi dan pemulihan naskah serta tugas")
    delayed_reads(r, r1, r2, credentials, a2)
    assert not errors, "Kesalahan JavaScript pada alur isolasi"


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(executable_path=which("chromium"))
        run(chromium)
        chromium.close()
