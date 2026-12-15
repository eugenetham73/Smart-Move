"""Bundle src/game.html + src/three.min.js + src/qr.js into one offline file: dist/index.html
Usage:  python build.py
"""
import pathlib
root = pathlib.Path(__file__).parent
html = (root / "src/game.html").read_text(encoding="utf-8")
out = html
for name in ("three.min.js", "qr.js"):
    tag = f'<script src="{name}"></script>'
    assert tag in out, f"missing {tag} in game.html"
    code = (root / "src" / name).read_text(encoding="utf-8").replace("</script", "<\\/script")
    out = out.replace(tag, "<script>" + code + "</script>")
(root / "dist").mkdir(exist_ok=True)
(root / "dist/index.html").write_text(out, encoding="utf-8")
print("Built dist/index.html", len(out) // 1024, "KB")
