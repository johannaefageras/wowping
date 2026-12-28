from html.parser import HTMLParser
from pathlib import Path


ROOT = Path(__file__).parents[1]


class ElementCollector(HTMLParser):
    def __init__(self):
        super().__init__()
        self.elements = []

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, dict(attrs)))


def load_settings_markup():
    parser = ElementCollector()
    parser.feed((ROOT / "legacy" / "index.html").read_text(encoding="utf-8"))
    return parser.elements


def element_by_id(elements, element_id):
    return next(attrs for _, attrs in elements if attrs.get("id") == element_id)


def test_settings_modal_uses_accessible_tabs_and_panels():
    elements = load_settings_markup()
    tabs = [attrs for _, attrs in elements if attrs.get("data-settings-tab")]
    panels = [attrs for _, attrs in elements if attrs.get("data-settings-panel")]

    assert element_by_id(elements, "settings-modal")["aria-labelledby"] == "settings-title"
    assert [tab["data-settings-tab"] for tab in tabs] == ["profile", "appearance", "security"]
    assert all(tab["role"] == "tab" and tab.get("type") == "button" for tab in tabs)
    assert [panel["data-settings-panel"] for panel in panels] == ["profile", "appearance", "security"]
    assert all(panel["role"] == "tabpanel" for panel in panels)


def test_settings_choices_and_feedback_expose_state():
    elements = load_settings_markup()
    choices = [attrs for _, attrs in elements if attrs.get("role") == "radio"]

    assert len(choices) == 13
    assert all("aria-checked" in choice for choice in choices)
    assert element_by_id(elements, "username-msg")["aria-live"] == "polite"
    assert element_by_id(elements, "password-msg")["aria-live"] == "polite"
    assert any(attrs.get("for") == "new-password-confirm" for _, attrs in elements)


def test_settings_asset_cache_versions_stay_aligned():
    html = (ROOT / "legacy" / "index.html").read_text(encoding="utf-8")
    service_worker = (ROOT / "static" / "sw.js").read_text(encoding="utf-8")

    assert 'href="/style.css?v=9"' in html
    assert 'src="/app.js?v=13"' in html
    assert '"/style.css?v=9"' in service_worker
    assert '"/app.js?v=13"' in service_worker
    assert 'href="/wow.css?v=1"' in html
    assert 'src="/wow.js?v=1"' in html
    assert '"/wow.css?v=1"' in service_worker
    assert '"/wow.js?v=1"' in service_worker
