"""Exercise the built app and a seeded, isolated API without third-party services."""
import os
import re
import secrets
import sys
from urllib.parse import urlsplit

from playwright.sync_api import Browser, expect, sync_playwright

ORIGIN = os.environ.get("LATTICE_TEST_URL", "")
if not re.fullmatch(r"http://127\.0\.0\.1:\d{1,5}", ORIGIN) or os.environ.get("LATTICE_TEST_DB") != "disposable":
    sys.exit("Use a loopback preview and explicitly identify the disposable test DB.")
expect.set_options(timeout=45000)


def exercise(browser: Browser, width: int) -> None:
    context = browser.new_context(viewport={"width": width, "height": 820})
    page = context.new_page()
    page.set_default_timeout(45000)
    errors: list[str] = []
    page.on("pageerror", lambda _: errors.append("javascript"))
    # Only record HTTP status classes. URLs and response bodies may be sensitive.
    page.on("response", lambda r: print("API status", r.status, flush=True)
            if r.status >= 400 and "/api/" in r.url else None)
    page.on("dialog", lambda dialog: dialog.accept())
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(ORIGIN + "/") else route.abort())

    def stage(name: str):
        print(width, name, flush=True)
        assert not errors, "Uncaught browser error"
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1"), "Page overflows"

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def account():
        page.get_by_role("button", name=re.compile("^Account menu")).first.click()

    def dashboard():
        page.wait_for_url(ORIGIN + "/app/dashboard")
        expect(page.get_by_role("button", name=re.compile("^Account menu")).first).to_be_visible()

    def lesson():
        expect(button("Complete and continue")).to_be_visible()

    page.goto(ORIGIN)
    expect(button("Start first lesson")).to_be_visible()
    if button("Got it").is_visible():
        button("Got it").click()
    stage("home")
    button("Start first lesson").click()
    page.wait_for_url(ORIGIN + "/app/curriculum/intro-programming")
    lesson()
    stage("guest practice")
    button("Practice this lesson").click()
    expect(page.get_by_role("region", name="Study help")).to_be_visible()
    button("Check with the lesson").click()
    button("Complete and continue").click()
    expect(page.get_by_text("Shell Scripting and Automation", exact=True).first).to_be_visible()
    stage("guest offline resume")
    page.wait_for_function("!!navigator.serviceWorker.controller")
    context.set_offline(True)
    page.reload(wait_until="domcontentloaded")
    lesson()
    expect(page.get_by_text("Shell Scripting and Automation", exact=True).first).to_be_visible()
    context.set_offline(False)
    page.goto(ORIGIN + "/app/dashboard")
    dashboard()
    stage("guest controls")
    account()
    button("Clear guest progress").click()
    if not button("Exit guest session").is_visible():
        account()
    button("Exit guest session").click()
    page.wait_for_url(ORIGIN + "/login")
    stage("Google setup message")
    button("Continue with Google").click()
    expect(page.get_by_text(re.compile("Google sign-in isn.t set up"))).to_be_visible()
    page.goto(ORIGIN + "/signup")
    button("Sign up with Google").click()
    expect(page.get_by_text(re.compile("Google sign-in isn.t set up"))).to_be_visible()
    stage("email registration")
    email = "learner-" + secrets.token_hex(6) + "@example.org"
    password = secrets.token_urlsafe(22) + "X4!"
    page.get_by_label("Email", exact=True).fill(email)
    page.locator('input[type="password"]').fill(password)
    button("Create account").click()
    dashboard()
    stage("account refresh")
    page.reload()
    dashboard()
    page.goto(ORIGIN + "/app/curriculum")
    page.wait_for_url(ORIGIN + "/app/curriculum")
    page.get_by_role("button", name=re.compile("Introduction to Programming")).first.click()
    lesson()
    stage("tutor failure and recovery")
    button("Ask the AI tutor").click()
    panel = page.get_by_role("region", name="Study help")
    field = panel.get_by_role("textbox")
    field.fill("How can I check the result of a command?")
    button("Send to AI").click()
    expect(button("Try again")).to_be_visible()
    button("Clear chat").click()
    expect(field).to_have_value("")
    stage("offline account write")
    context.set_offline(True)
    button("Complete and continue").click()
    expect(page.get_by_text("Shell Scripting and Automation", exact=True).first).to_be_visible()
    with page.expect_response(lambda r: urlsplit(r.url).path.endswith("/progress/me") and r.request.method in ("PATCH", "POST") and r.ok):
        context.set_offline(False)
    stage("logout and sign-in")
    page.goto(ORIGIN + "/app/dashboard")
    dashboard()
    account()
    button("Log out").click()
    page.wait_for_url(ORIGIN + "/login")
    page.get_by_label("Email", exact=True).fill(email)
    page.locator('input[type="password"]').fill(password)
    button("Sign in").click()
    dashboard()
    page.goto(ORIGIN + "/app/curriculum/intro-programming")
    lesson()
    expect(page.get_by_text("Shell Scripting and Automation", exact=True).first).to_be_visible()
    assert page.evaluate("""async () => {
      for (const key of await caches.keys()) {
        const entries = await (await caches.open(key)).keys()
        if (entries.some(r => new URL(r.url).pathname.startsWith('/api/'))) return false
      }
      return true
    }""")
    stage("restored account progress")
    context.close()


def transfer(browser: Browser) -> None:
    """A new shared profile has no guest data to overwrite or leak."""
    context = browser.new_context(viewport={"width": 1280, "height": 820})
    context.route("**/*", lambda route: route.continue_() if route.request.url.startswith(ORIGIN + "/") else route.abort())
    page = context.new_page()
    page.set_default_timeout(45000)
    writes = []
    page.on("request", lambda r: writes.append(r.method)
            if r.method in {"PATCH", "POST"} and "/progress/" in r.url else None)
    print("Shared guest and explicit transfer", flush=True)
    page.goto(ORIGIN)
    page.get_by_role("button", name="Got it").click()
    page.get_by_role("checkbox", name=re.compile("shared device")).check()
    page.get_by_role("button", name="Start first lesson").click()
    page.get_by_role("button", name="Complete and continue").click()
    next_lesson = page.get_by_role("heading", name="Shell Scripting and Automation", exact=True)
    expect(next_lesson).to_be_visible()
    page.reload()
    expect(next_lesson).to_be_visible()
    assert page.evaluate("!localStorage.getItem('lattice.session.v2') && sessionStorage.getItem('lattice.session.v2') === '0'")
    page.goto(ORIGIN + "/app/dashboard")
    page.get_by_role("button", name="Account menu: Guest").click()
    page.get_by_role("button", name="Create an account", exact=True).click()
    modal = page.get_by_role("dialog")
    modal.get_by_label("Email", exact=True).fill("transfer-" + secrets.token_hex(6) + "@example.org")
    modal.get_by_label("Password", exact=True).fill(secrets.token_urlsafe(22) + "X4!")
    submit = modal.get_by_role("button", name="Create account and sync")
    expect(submit).to_be_disabled()
    assert not writes
    modal.get_by_role("checkbox").check()
    with page.expect_response(lambda r: r.request.method == "POST" and urlsplit(r.url).path.endswith("/progress/me") and r.ok):
        submit.click()
    page.goto(ORIGIN + "/app/curriculum/intro-programming")
    expect(next_lesson).to_be_visible()
    assert page.evaluate("!localStorage.getItem('lattice.session.v2')")
    page.goto(ORIGIN + "/app/dashboard")
    page.get_by_role("button", name=re.compile("^Account menu")).first.click()
    page.get_by_role("button", name="Log out").click()
    page.wait_for_url(ORIGIN + "/login")
    assert page.evaluate("!sessionStorage.getItem('lattice.session.v2')")
    context.close()


if __name__ == "__main__":
    with sync_playwright() as runner:
        browser = runner.chromium.launch(executable_path=os.getenv("PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH"))
        try:
            for width in (360, 1280):
                exercise(browser, width)
            transfer(browser)
        except Exception as exc:
            # Playwright diagnostics can contain form values and page content.
            tb = exc.__traceback__
            while tb:
                if tb.tb_frame.f_code.co_filename == __file__:
                    print("Journey stopped at line", tb.tb_lineno, type(exc).__name__)
                tb = tb.tb_next
            sys.exit(1)
        finally:
            browser.close()
