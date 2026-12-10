"""Builds skin.js from skin.src.js (embedding logomark.svg and wordmark.svg as data URIs) plus party.src.js.
Run after changing the skin or the logos: python skin/build_skin.py"""
import base64, pathlib

here = pathlib.Path(__file__).parent


def data_uri(name):
    return "data:image/svg+xml;base64," + base64.b64encode((here / name).read_bytes()).decode()


src = (here / "skin.src.js").read_text(encoding="utf-8")
out = src.replace("__LOGO__", data_uri("logomark.svg")).replace("__WORD__", data_uri("wordmark.svg"))
# The watch party rides along in the same file, so both apps load it with the skin.
out += "\n" + (here / "party.src.js").read_text(encoding="utf-8")
(here / "skin.js").write_text(out, encoding="utf-8", newline="\n")
print("wrote", here / "skin.js", len(out), "bytes")
