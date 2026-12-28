from pathlib import Path


INDEX_HTML = Path(__file__).parents[1] / "legacy" / "index.html"


def test_shared_file_input_stays_outside_responsive_dropzone():
    html = INDEX_HTML.read_text(encoding="utf-8")
    dropzone_markup = html.split('<div id="drop-zone">', 1)[1].split("</main>", 1)[0]
    footer_markup = html.split("<footer>", 1)[1].split("</footer>", 1)[0]

    assert 'for="file-input"' in dropzone_markup
    assert 'id="file-input"' not in dropzone_markup
    assert '<input type="file" id="file-input" multiple hidden />' in footer_markup
