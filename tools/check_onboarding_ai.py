"""S1-10. Local build, disposable Compose database and synthetic model only."""

import os
import re
import socket
import subprocess
from contextlib import contextmanager
from pathlib import Path
from shutil import which
from time import sleep
from uuid import uuid4

import psycopg
from local_mail import register
from playwright.sync_api import expect, sync_playwright

compose = ["docker", "compose", "exec", "-T", "db"]


def setting(key):
    return subprocess.check_output(compose + ["printenv", key], text=True).strip()


@contextmanager
def server(command, cwd, port, env):
    with socket.socket() as probe:
        probe.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        probe.bind(("127.0.0.1", port))
    process = subprocess.Popen(command, cwd=cwd, env=env, stdout=subprocess.DEVNULL)
    try:
        for _ in range(150):
            if process.poll() is not None:
                raise RuntimeError(f"Server {port} berhenti")
            with socket.socket() as probe:
                if not probe.connect_ex(("127.0.0.1", port)):
                    break
            sleep(0.1)
        else:
            raise TimeoutError(port)
        yield
    finally:
        if process.poll() is None:
            process.terminate()
        process.wait(timeout=15)


@contextmanager
def environment():
    name = "check_" + uuid4().hex
    subprocess.run(compose + ["createdb", "-U", "postgres", name], check=True)
    try:
        with psycopg.connect(
            host="127.0.0.1",
            port=55432,
            dbname=name,
            user="postgres",
            password=setting("POSTGRES_PASSWORD"),
            autocommit=True,
        ) as db:
            for path in [
                *sorted(Path("database/migrations").glob("*.sql")),
                Path("infra/auth-grants.sql"),
            ]:
                db.execute(path.read_text())
            db.execute(
                """INSERT INTO riset.plan_versions VALUES ('fixture',1,'{"review":true}')"""
            )
            env = {"PATH": os.environ["PATH"], "NEXT_TELEMETRY_DISABLED": "1"}
            api = dict(
                env,
                RISETKU_DB_NAME=name,
                RISETKU_DB_PASSWORD=setting("RISETKU_DB_PASSWORD"),
                RISETKU_AUTH_DB_PASSWORD=setting("RISETKU_AUTH_DB_PASSWORD"),
                BETTER_AUTH_SECRET=uuid4().hex + uuid4().hex,
                RISETKU_CONTEXT_OLLAMA_MODEL="fixture",
            )
            with (
                server(
                    ["node", "../../tools/fixture-context.mjs"], "apps/api", 4100, api
                ),
                server(
                    [
                        "node",
                        "../../node_modules/next/dist/bin/next",
                        "start",
                        "--hostname",
                        "127.0.0.1",
                    ],
                    "apps/web",
                    3000,
                    env,
                ),
            ):
                yield db
    finally:
        subprocess.run(compose + ["dropdb", "-U", "postgres", name], check=True)


def button(root, name):
    return root.get_by_role("button", name=name, exact=True)


def check(browser, db, mode):
    page = browser.new_page(
        viewport={"width": 360 if mode == "success" else 1280, "height": 800}
    )
    errors = []
    page.on("pageerror", errors.append)
    page.set_default_timeout(10000)
    email, _ = register(page, "Rani")
    tenant = db.execute(
        'SELECT t.id FROM riset.tenants t JOIN authn."user" u ON t.owner_id=u.id WHERE u.email=%s',
        (email,),
    ).fetchone()[0]
    sub = uuid4()
    db.execute(
        """INSERT INTO riset.subscriptions VALUES (%s,%s,'fixture',1,'sandbox',%s,
              now()+interval '1 day','active')""",
        (tenant, sub, str(sub)),
    )
    db.execute(
        """INSERT INTO riset.quota_periods(tenant_id,subscription_id,starts_at,ends_at,allowance)
              VALUES (%s,%s,now()-interval '1 hour',now()+interval '1 day',%s)""",
        (tenant, sub, 0 if mode == "quota" else 1),
    )

    def balance():
        return db.execute(
            "SELECT reserved,used FROM riset.quota_periods WHERE tenant_id=%s",
            (tenant,),
        ).fetchone()

    def projects():
        return db.execute(
            "SELECT count(*) FROM riset.projects WHERE tenant_id=%s", (tenant,)
        ).fetchone()[0]

    modal = page.locator("dialog.first-project")
    entry = "topic" if mode == "failed" else "draft"
    modal.locator(".start-card." + entry).click()
    modal.locator(".context-toggle").click()
    modal.locator('[name="topic"]').fill("Topik manual")
    excerpt = "Kami meneliti minat membaca melalui survei kuantitatif di sekolah."
    if mode == "failed":
        excerpt += " Tanpa hasil."
    modal.locator("input[type=file]").set_input_files(
        {
            "name": "contoh.txt",
            "mimeType": "text/plain",
            "buffer": ("Hanya lokal. " + excerpt).encode(),
        }
    )
    review = modal.locator(".review-context input")
    review.check()
    if mode == "quota":
        expect(modal.locator(".ai-availability")).to_contain_text("Kuota AI habis")
        expect(modal.locator(".context-assistant")).to_have_count(0)
    else:
        button(modal, "Ya, bantu aku!").click()
        dialog = page.locator("dialog.extraction-dialog")
        consent = dialog.get_by_role("checkbox")
        submit = button(dialog, "Buat proyek dan ekstrak")
        expect(submit).to_be_disabled()
        assert dialog.evaluate("el=>el.scrollWidth<=el.clientWidth")
        page.keyboard.press("Escape")
        expect(dialog).to_have_count(0)
        expect(modal).to_be_visible()
        button(modal, "Isi sendiri").click()
        assert projects() == 0 and balance() == (0, 0)
        button(modal, "Ekstrak konteks dengan AI").click()
        consent.check()
        dialog.locator("textarea").fill(excerpt)
        expect(consent).not_to_be_checked()
        expect(submit).to_be_disabled()
        consent.check()
        if mode == "success":

            def lose_reply(route):
                response = route.fetch()
                assert response.status == 200
                route.abort()

            page.route("**/projects/*/context-extraction", lose_reply, times=1)
        with page.expect_response(
            lambda r: r.url.endswith("/projects") and r.request.method == "POST"
        ) as creation:
            submit.click()
        body = creation.value.request.post_data_json
        assert (
            "draftText" not in body
            and "entry" not in body
            and body["context"] == {"topic": "Topik manual"}
        )
        if mode == "later":
            expect(dialog.locator(".quote-choice")).to_have_count(2)
            button(dialog, "Tutup").last.click()
            expect(modal.locator('[name="topic"]')).to_have_value("Topik manual")
            button(modal, "Atur nanti").click()
            expect(page.locator(".vista")).to_contain_text("Lanjutkan persiapan")
            assert projects() == 1 and balance() == (0, 1)
            assert db.execute(
                """SELECT w.topic,w.method,w.entry FROM riset.workspace w
                JOIN riset.projects p ON p.id=w.project_id WHERE p.tenant_id=%s""",
                (tenant,),
            ).fetchone() == ("Topik manual", "", None)
            assert not errors
            page.close()
            print("PASS · onboarding AI · tolak kutipan dan atur nanti")
            return
        expect(dialog.get_by_role("alert")).to_be_visible()
        if mode == "success":
            expect(dialog.get_by_role("alert")).to_contain_text("Koneksi terputus")
            button(dialog, "Ekstrak konteks").click()
            expect(dialog.locator(".quote-choice")).to_have_count(2)
            expect(dialog).not_to_contain_text("karangan")
            assert dialog.evaluate("el=>el.scrollWidth<=el.clientWidth")
            dialog.locator(".quote-choice").filter(has_text="Metode").locator(
                "input"
            ).check()
            button(dialog, "Gunakan pilihan (1)").click()
            expect(review).not_to_be_checked()
            expect(modal.locator('[name="method"]')).to_have_value("survei kuantitatif")
            button(modal, "Lihat lagi usulan AI").click()
            button(dialog, "Tutup").last.click()
            assert balance() == (0, 1)
            assert db.execute(
                "SELECT count(*) FROM riset.jobs WHERE tenant_id=%s", (tenant,)
            ).fetchone() == (1,)
            modal.get_by_text("Simpan teks di Naskah").click()
            review.check()
        else:
            expect(dialog.get_by_role("alert")).to_contain_text("Tidak ada kutipan")
            button(dialog, "Batal").click()
            assert balance() == (0, 0)
        assert projects() == 1
    expect(modal.locator('[name="topic"]')).to_have_value("Topik manual")
    button(modal, "Mulai riset").click()
    expect(page).to_have_url(
        re.compile("/eksplorasi$" if entry == "topic" else "/naskah$")
    )
    assert projects() == 1
    row = db.execute(
        """SELECT w.topic,w.method,w.entry,(SELECT count(*) FROM riset.sections WHERE project_id=p.id)
    FROM riset.workspace w JOIN riset.projects p ON p.id=w.project_id WHERE p.tenant_id=%s""",
        (tenant,),
    ).fetchone()
    assert row == (
        "Topik manual",
        "survei kuantitatif" if mode == "success" else "",
        entry,
        0 if mode == "success" else 1,
    )
    assert not errors
    page.close()
    print(f"PASS · onboarding AI · {mode}")


if __name__ == "__main__":
    with environment() as database, sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=which("chromium"))
        for scenario in ("success", "failed", "quota", "later"):
            check(chromium, database, scenario)
        chromium.close()
