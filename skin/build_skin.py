"""Builds skin.js from skin.src.js by embedding logomark.svg and wordmark.svg as data URIs.
Run after changing the skin or the logos: python skin/build_skin.py"""
import base64, pathlib

here = pathlib.Path(__file__).parent


def data_uri(name):
    return "data:image/svg+xml;base64," + base64.b64encode((here / name).read_bytes()).decode()


src = (here / "skin.src.js").read_text(encoding="utf-8")
out = src.replace("__LOGO__", data_uri("logomark.svg")).replace("__WORD__", data_uri("wordmark.svg"))
(here / "skin.js").write_text(out, encoding="utf-8", newline="\n")
print("wrote", here / "skin.js", len(out), "bytes")
