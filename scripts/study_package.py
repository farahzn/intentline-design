"""Pack only the built Studio and participant-facing tasks. Run after npm run check."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT / "apps/studio/dist"
REQUIRED = {"index.html", "Inter-LICENSE.txt", "IBM-Plex-Mono-LICENSE.txt", "THIRD-PARTY-NOTICES.txt"}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def collect(dist):
    files = {}
    if dist.is_symlink() or not dist.is_dir():
        raise ValueError("Build Studio first")
    for path in dist.rglob("*"):
        name = path.relative_to(dist).as_posix()
        if path.is_symlink():
            raise ValueError("Symlink in build")
        if path.is_dir() and name == "assets":
            continue
        if name not in REQUIRED and not re.fullmatch(
            r"assets/(analysis\.worker-[\w-]+\.js|index-[\w-]+\.(js|css)|(?:inter|ibm-plex-mono)-[\w-]+\.woff2)", name
        ):
            raise ValueError("Unexpected build entry: " + name)
        files[name] = path.read_bytes()
    if not REQUIRED.issubset(files) or not all(files.values()):
        raise ValueError("Missing or empty Studio file")
    for suffix in (".js", ".css"):
        matches = [name for name in files if name.startswith("assets/index-") and name.endswith(suffix)]
        if len(matches) != 1 or matches[0].encode() not in files["index.html"]:
            raise ValueError("Unexpected entry point " + suffix)
    main = next(data for name, data in files.items() if name.startswith("assets/index-") and name.endswith(".js"))
    workers = [name for name in files if name.startswith("assets/analysis.worker-")]
    if len(workers) != 1:
        raise ValueError("Missing or unexpected repository worker")
    # With a relative Vite base the worker resolves beside the entry module.
    sibling = re.escape(Path(workers[0]).name.encode())
    reference = rb"""new URL\(([`'"])""" + sibling + rb"""\1,\s*import\.meta\.url\)"""
    if workers[0].encode() not in main and not re.search(reference, main):
        raise ValueError("Missing or unexpected repository worker")
    return {"dist/" + name: data for name, data in files.items()}


def samples(directory, bundle):
    # The generated JSON is ignored by Git. Never package a substituted local report.
    result = {}
    for name in ("sample.json", "discovery-sample.json"):
        path = directory / name
        if path.is_symlink() or not path.is_file():
            raise ValueError("Missing generated sample")
        data = path.read_bytes()
        if not isinstance(json.loads(data), dict) or data not in bundle:
            raise ValueError("Generated sample differs from the built Studio fixture")
        result["samples/" + name] = data
    return result


def build(output):
    sha = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    if subprocess.check_output(["git", "status", "--porcelain"], cwd=ROOT):
        raise ValueError("Build the candidate from a clean checkout")
    files = collect(DIST)
    files.update(samples(DIST.parent, next(data for name, data in files.items() if name.startswith("dist/assets/index-") and name.endswith(".js"))))
    files["TASKS.md"] = (ROOT / "docs/study/TASKS.md").read_bytes()
    files["START.txt"] = (
        "Intentline Studio | Local evaluation only\n"
        "Extract the archive. From the extracted folder, run with Python 3:\n"
        "python3 -m http.server 4173 --bind 127.0.0.1 --directory dist\n"
        "Open http://127.0.0.1:4173 and follow TASKS.md. Stop the server with Ctrl+C.\n"
        "Use the built-in samples or import JSON from samples/. Keep downloads local. No account is needed.\n"
    ).encode()
    manifest = {"commit": sha, "sha256": {k: digest(v) for k, v in files.items()}}
    files["manifest.json"] = json.dumps(manifest, indent=2, sort_keys=True).encode()
    with ZipFile(output, "x") as archive:
        for name in sorted(files):
            archive.writestr(ZipInfo(name), files[name], compress_type=ZIP_DEFLATED)
    with ZipFile(output) as archive:
        if set(archive.namelist()) != files.keys() or any(
            archive.read(name) != data for name, data in files.items()
        ):
            raise ValueError("Package verification failed")
    print(sha, digest(output.read_bytes()), output.name)


if __name__ == "__main__":
    build(Path(sys.argv[1]))
