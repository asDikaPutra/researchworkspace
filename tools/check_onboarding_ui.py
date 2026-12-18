"""Exercise every first-project path on fresh synthetic accounts."""

import re
from shutil import which

from local_mail import base, register
from playwright.sync_api import expect, sync_playwright


def check(browser, entry, destination, width):
    page = browser.new_page(viewport={"width": width, "height": 800})
    page.set_default_timeout(10000)
    errors = []
    page.on("pageerror", errors.append)
    register(page, "Rani Putri")
    modal = page.locator("dialog.first-project")
    expect(modal).to_contain_text("Hai, Rani!")
    expect(modal.locator(".start-card")).to_have_count(4)
    assert modal.evaluate("el => el.scrollWidth <= el.clientWidth")
    modal.locator(".start-card." + entry).press("Enter")
    expect(modal).to_contain_text("Langkah 2 dari 2")
    expect(modal.get_by_role("radio", name="S1 · Skripsi")).to_be_focused()
    assert modal.evaluate("el => el.scrollWidth <= el.clientWidth")
    name = modal.locator('input[name="name"]')
    submit = modal.get_by_role("button", name="Mulai riset")
    project = "Skripsi pertamaku"
    if entry == "idea":
        page.keyboard.press("ArrowRight")
        expect(modal.get_by_role("radio", name="S2 · Tesis")).to_be_checked()
        project = "Tesis pertamaku"
    elif entry == "topic":
        project = "Kebiasaan membaca"
        name.fill(project)
        modal.locator(".extra-options summary").click()
        modal.locator('[name="field"]').fill("Pendidikan")
        modal.get_by_role("button", name="Kembali").click()
        expect(modal.locator(".start-card.topic")).to_be_focused()
        modal.locator(".start-card.source").click()
        expect(name).to_have_value(project)
        expect(modal.locator('[name="field"]')).to_have_value("Pendidikan")
        modal.get_by_role("button", name="Kembali").click()
        modal.locator(".start-card.topic").click()
        page.route(
            "**/api/v1/projects",
            lambda route: route.fulfill(status=503, json={"title": "Coba lagi."}),
            times=1,
        )
        submit.click()
        expect(modal.get_by_role("alert")).to_have_text("Coba lagi.")
        expect(name).to_have_value(project)
    elif entry == "draft":
        modal.locator('input[type="file"]').set_input_files(
            {
                "name": "bacaan.txt",
                "mimeType": "text/plain",
                "buffer": b"Catatan bacaan Rani.",
            }
        )
        review = modal.locator(".review-context input")
        expect(review).to_be_visible()
        expect(submit).to_be_disabled()
        review.check()

    with page.expect_response(
        lambda r: r.url == base + "/api/v1/projects" and r.request.method == "POST"
    ) as creation:
        submit.click()
    assert creation.value.status == 201
    assert creation.value.request.post_data_json["entry"] == entry
    expect(page).to_have_url(re.compile("/" + destination + "$"))
    expect(page.locator(".editor")).to_be_visible()
    if entry == "idea":
        expect(page.locator("main")).to_contain_text("Mulai dari masalah")
    elif entry == "topic":
        expect(page.locator("main")).to_contain_text("Periksa apakah cakupan")
    elif entry == "draft":
        expect(page.locator('[name="body"]')).to_have_value("Catatan bacaan Rani.")
    page.goto(base + "/beranda")
    expect(page.locator(".switch")).to_contain_text(project)
    expect(page.locator(".vista a")).to_have_attribute(
        "href", re.compile("/" + destination + "$")
    )
    expect(page.locator("dialog[open]")).to_have_count(0)
    assert not errors
    page.close()
    print(f"PASS · {entry} → {destination} · {width}px")


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=which("chromium"))
        for case in [
            ("idea", "eksplorasi", 360),
            ("topic", "eksplorasi", 1440),
            ("source", "pustaka", 768),
            ("draft", "naskah", 360),
        ]:
            check(browser, *case)
        browser.close()
