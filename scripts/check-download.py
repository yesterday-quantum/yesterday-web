"""Verify the download endpoints of a deployed Yesterday Web instance."""
import hashlib
import re
import sys
from urllib.error import HTTPError
from urllib.request import urlopen

base = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8088").rstrip("/")
name = "yesterday-mobile-release.apk"
url = base + "/downloads/" + name

with urlopen(url + ".sha256", timeout=15) as response:
    checksum = response.read(1024).decode("ascii").strip()
match = re.fullmatch(r"([0-9a-fA-F]{64})\s+[ *]?" + re.escape(name), checksum)
if not match:
    raise SystemExit("Invalid checksum file")

digest = hashlib.sha256()
size = 0
with urlopen(url, timeout=30) as response:
    if response.headers.get_content_type() != "application/vnd.android.package-archive":
        raise SystemExit("Incorrect APK content type")
    if "attachment" not in response.headers.get("Content-Disposition", "").lower():
        raise SystemExit("APK response does not request attachment download")
    while chunk := response.read(1024 * 1024):
        digest.update(chunk)
        size += len(chunk)
if size == 0 or digest.hexdigest() != match.group(1).lower():
    raise SystemExit("APK checksum mismatch")

try:
    with urlopen(base + "/downloads/not-published.txt", timeout=10):
        raise SystemExit("Unexpected download fallback, expected 404")
except HTTPError as error:
    if error.code != 404:
        raise

print(f"OK: {name}, {size:,} bytes, SHA-256 {digest.hexdigest()}, missing file = 404")
