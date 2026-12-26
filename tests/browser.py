"""Test the three generated pages, standalone by default. Only the document may load."""
import argparse
import json
import os
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
APPS = ("builds", "queries", "archive")
WIDTHS = (320, 390, 768, 1024, 1440)


def inspect(page, target, axe):
    assert page.locator("main h1").count() == 1
    assert page.locator("nav [aria-current=page]").count() == 1
    for width in WIDTHS:
        page.set_viewport_size({"width": width, "height": 920})
        assert page.evaluate(
            "document.documentElement.scrollWidth <= document.documentElement.clientWidth"
        ), (target, width)
        if axe and width in (WIDTHS[0], WIDTHS[-1]):
            if not page.evaluate("Boolean(window.axe)"):
                page.add_script_tag(path=axe)
            issues = page.evaluate("""async () => (await axe.run(document, {
              runOnly: {type:'tag', values:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}
            })).violations.map(v=>[v.id,v.nodes.map(n=>[n.target,n.failureSummary])])""")
            assert not issues, (target, width, issues)


def exercise(page, name, axe):
    def select(target):
        page.locator("#" + target).press("Enter")
        assert page.evaluate("document.activeElement.id") == target
        assert page.inner_text("#live")
        if target not in ("back", "next"):
            assert page.get_attribute("#" + target, "aria-pressed") == "true"
        return json.loads(page.text_content("#json"))

    page.evaluate("document.fonts.ready")
    inspect(page, name, axe)
    page.locator("summary").first.press("Space")
    assert page.locator("#json").is_visible()
    if name == "builds":
        assert page.inner_text("#confirmed") == "Pending"
        assert select("next")["answer"]["confirmedCount"] == 2
        assert "IDs pending" in page.inner_text("#grid")
        assert page.locator(".failed").count() == 1
        assert select("next")["answer"]["ids"] == [["linux", 1], ["mac", 2]]
        assert select("next")["answer"]["ids"] == [["mac", 2]]
        changed = select("next")["answer"]
        assert changed["ids"] == [["linux", 0], ["mac", 2]]
        assert select("memo-1")["answer"] == changed
        assert "ids" not in select("detail-1")["answer"]
        assert page.locator(".unknown").count() == 9
        select("detail-0")
        assert "No history" in (select("step-5") and page.inner_text("#grid"))
        assert select("step-6")["answer"]["gaps"] == [["linux", "disputed"]]
        assert select("next")["step"] == 1
        assert select("back")["step"] == 7
    elif name == "queries":
        for index, action in enumerate(("abstain", "abstain", "recommend", "abort", "abstain")):
            trace = select(f"step-{index}")
            assert trace["action"] == action and trace["generation"] == 0
            if index == 2:
                assert trace["proposal"]["kind"] == "narrow"
            if index == 3:
                assert trace["reason"] == "parity" and "380 → 340" in page.inner_text("#trial")
        assert "41 ms" in page.inner_text("#trial")
        assert select("view-1")["shape"]["order"] == [{"field": "elapsed", "direction": "ASC"}]
        assert "private-finisher" not in page.content()
    else:
        for player, expected in enumerate(((0, 182, 0, 75441, 182, 0, 0), (0, 181, 0, 465, 181, 0, 0))):
            select(f"player-{player}")
            for i, value in enumerate(expected):
                trace = select(f"step-{i}")
                assert trace["key"]["pk"] == player
                assert trace["revision"] == 1 and trace["read"]["bytes"] == value
                assert page.inner_text("#bytes") == f"{value:,} B"
                if i == 5:
                    assert page.inner_text("#source") == "SQL fallback"
        assert "Archived training notes." not in page.content()
    inspect(page, name + " after interaction", axe)
    page.locator("summary").last.press("Enter")
    assert "npm ci --ignore-scripts" in page.inner_text("main")


def check(engine, base, axe):
    errors, requests = [], []
    executable = os.getenv("FJELL_BROWSER_" + engine.name.upper())
    browser = engine.launch(executable_path=executable)
    try:
        for scripting in (True, False):
            page = browser.new_page(java_script_enabled=scripting, reduced_motion="reduce")
            page.on("pageerror", lambda error: errors.append(str(error)))
            page.on("request", lambda req: requests.append(req.url))
            for name in APPS:
                url = urljoin(base, name + "/index.html")
                page.goto(url)
                if scripting:
                    exercise(page, name, axe)
                else:
                    assert "Static example" in page.inner_text("main")
                    assert page.locator("main h1").is_visible()
                    assert page.locator("main h2").first.is_visible()
                    assert page.locator("#stage button:visible").count() == 0
                assert not errors, errors
                assert all(item == url or item.startswith("data:") for item in requests), requests
                requests.clear()
            page.close()
        print(engine.name, browser.version, "passed: 3 apps, keyboard, no script, no data requests, 30 layouts", flush=True)
    finally:
        browser.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default=(ROOT / "apps").as_uri() + "/")
    parser.add_argument("--engines", default="chromium,firefox,webkit")
    parser.add_argument("--axe", help="Path to the local axe.min.js")
    args = parser.parse_args()
    with sync_playwright() as pw:
        for engine_name in args.engines.split(","):
            assert engine_name in ("chromium", "firefox", "webkit")
            check(getattr(pw, engine_name), args.base, args.axe)
