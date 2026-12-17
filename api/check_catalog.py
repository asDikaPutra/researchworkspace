"""Periksa katalog mandiri dengan Chromium lokal dan data sintetis."""
from pathlib import Path
from shutil import which

from playwright.sync_api import sync_playwright

html = (Path(__file__).resolve().parents[1] / "docs/api.html").read_text()
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=which("chromium"))
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.route("**/*", lambda route: route.fulfill(content_type="text/html", body=html))
    page.goto("https://catalog.test/")
    for width in [360, 768, 1440]:
        page.set_viewport_size({"width": width, "height": 900})
        page.fill("#search", "")
        page.select_option("#filter", "")
        assert page.locator("nav button").count() == 77
        count = page.evaluate("""() => {
          let n = 0
          for (const button of document.querySelectorAll("nav button")) {
            button.click()
            for (const status of document.querySelectorAll(".row button")) {
              status.click()
              for (const section of document.querySelectorAll("details")) section.open = true
              if (document.documentElement.scrollWidth > innerWidth) throw Error(button.textContent)
              n++
            }
          }
          return n
        }""")
        page.fill("#search", "saveSection")
        assert page.locator("nav button").count() == 1
        page.locator(".row button", has_text="409").click()
        assert "stale_version" in page.locator("article").inner_text()
        page.fill("#search", "")
        page.select_option("#filter", "Alat")
        assert "propose_decision" in page.locator("article").inner_text()
        print(f"OK · {width}px · {count} pilihan respons")
    assert not errors, errors[:2]
    browser.close()
