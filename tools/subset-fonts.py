#!/usr/bin/env python3
import glob
import hashlib
import os
import re
import time
import urllib.parse
import urllib.request
from io import BytesIO
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "src", "fonts")
HASH_FILE = os.path.join(OUT_DIR, ".chars-hash")
os.makedirs(OUT_DIR, exist_ok=True)

CHROME_UA = (
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36"
)

SPECS = [
    ("Outfit:wght@400..700", "outfit-sub.woff2"),
    ("ZCOOL+KuaiLe", "kuaile-sub.woff2"),
    ("LXGW+WenKai+TC:wght@400", "wenkai-400-sub.woff2"),
    ("LXGW+WenKai+TC:wght@700", "wenkai-700-sub.woff2"),
    ("DM+Mono:wght@400;500", "dmmono-sub.woff2"),
]


def collect_site_characters() -> str:
    chars = set()
    for code in range(0x0021, 0x007F):
        chars.add(chr(code))
    chars.update("「」『』、。，；：？！…—·《》〈〉（）【】✓×→←↓↗⚡")

    patterns = [
        os.path.join(ROOT, "index.html"),
        os.path.join(ROOT, "src", "**", "*.ts"),
        os.path.join(ROOT, "src", "**", "*.css"),
    ]
    for pattern in patterns:
        for path in glob.glob(pattern, recursive=True):
            with open(path, "r", encoding="utf-8") as f:
                for ch in f.read():
                    if not ch.isspace():
                        chars.add(ch)
    return "".join(sorted(chars))


import subprocess

def fetch_with_retry(url: str) -> bytes:
    res = subprocess.run(
        ["curl", "-fsSL", "--retry", "3", "--retry-all-errors", "-A", CHROME_UA, url],
        capture_output=True,
        check=True,
    )
    return res.stdout


def fetch_subset_woff2(family_query: str, text: str, out_name: str) -> None:
    encoded_text = urllib.parse.quote(text, safe="")
    css_url = f"https://fonts.googleapis.com/css2?family={family_query}&text={encoded_text}"
    css = fetch_with_retry(css_url).decode("utf-8")

    urls = re.findall(r"url\((https://[^)]+)\)", css)
    if not urls:
        raise RuntimeError(f"No font URL found in CSS for {family_query}")

    woff2_bytes = fetch_with_retry(urls[0])
    tt = TTFont(BytesIO(woff2_bytes))
    glyph_count = len(tt.getGlyphOrder())
    tt.close()

    out_path = os.path.join(OUT_DIR, out_name)
    with open(out_path, "wb") as out_f:
        out_f.write(woff2_bytes)
    print(f"  ✓ {out_name}: {len(woff2_bytes)/1024:.1f} KB ({glyph_count} glyphs)", flush=True)


def main() -> None:
    text = collect_site_characters()
    digest = hashlib.sha256(text.encode("utf-8")).hexdigest()[:16]
    all_exist = all(os.path.exists(os.path.join(OUT_DIR, name)) for _, name in SPECS)
    if all_exist and os.path.exists(HASH_FILE):
        with open(HASH_FILE, "r", encoding="utf-8") as hf:
            if hf.read().strip() == digest:
                print(f"Font subsets up to date ({len(text)} chars, hash {digest}).")
                return

    print(f"Subsetting {len(text)} unique characters across shirohako-site...", flush=True)
    for family_query, out_name in SPECS:
        fetch_subset_woff2(family_query, text, out_name)
    with open(HASH_FILE, "w", encoding="utf-8") as hf:
        hf.write(digest)


if __name__ == "__main__":
    main()
