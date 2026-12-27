"""Bundle the six runtime assets as a single offline HTML file."""
from base64 import b64encode
from pathlib import Path

root = Path(__file__).parent
page = (root / "index.html").read_text(encoding="utf-8")
svg = b64encode((root / "courier.svg").read_bytes()).decode("ascii")
page = page.replace("courier.svg", "data:image/svg+xml;base64," + svg)
css = (root / "style.css").read_text(encoding="utf-8")
page = page.replace('<link rel="stylesheet" href="style.css">', f'<style>{css}</style>')
for name in ("course", "engine", "game"):
    code = (root / f"{name}.js").read_text(encoding="utf-8")
    page = page.replace(f'<script src="{name}.js"></script>', f'<script>{code}</script>')
assert '<script src=' not in page and 'href="style.css"' not in page and 'src="courier.svg"' not in page
Path("EchoGuard.html").write_text(page, encoding="utf-8")
