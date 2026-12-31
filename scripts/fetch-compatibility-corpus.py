#!/usr/bin/env python3
"""Fetch pinned public source archives for the UI compatibility tournament."""
import argparse
import concurrent.futures
import json
from pathlib import Path
import tempfile
import urllib.request
import zipfile

ROOT = Path(__file__).resolve().parents[1]
MANIFEST = ROOT / "docs/quality/compatibility-corpus.json"


def fetch(entry, destination):
    repo, sha = entry["repo"], entry["sha"]
    target = destination / (repo.replace("/", "--") + ".zip")
    if target.exists():
        return str(target)
    url = f"https://codeload.github.com/{repo}/zip/{sha}"
    with tempfile.TemporaryDirectory() as temporary:
        original = Path(temporary) / "source.zip"
        with urllib.request.urlopen(url, timeout=90) as response, original.open("wb") as output:
            while chunk := response.read(1024 * 1024):
                output.write(chunk)
        with zipfile.ZipFile(original) as source, zipfile.ZipFile(target.with_suffix(".tmp"), "w", zipfile.ZIP_DEFLATED) as archive:
            for item in source.infolist():
                parts = item.filename.split("/", 1)
                if len(parts) == 2 and parts[1] and not item.is_dir():
                    archive.writestr(parts[1], source.read(item))
        target.with_suffix(".tmp").replace(target)
    return str(target)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("destination", type=Path)
    parser.add_argument("--workers", type=int, default=4)
    args = parser.parse_args()
    args.destination.mkdir(parents=True, exist_ok=True)
    entries = json.loads(MANIFEST.read_text())
    with concurrent.futures.ThreadPoolExecutor(max_workers=args.workers) as pool:
        for path in pool.map(lambda entry: fetch(entry, args.destination), entries):
            print(path, flush=True)


if __name__ == "__main__":
    main()
