"""Create a static Vercel candidate from the allowlisted production build."""
import json
from pathlib import Path
import sys
from zipfile import ZipFile, ZipInfo, ZIP_DEFLATED

from study_package import collect, digest, DIST, ROOT


def package(path):
    config = json.loads((ROOT / "vercel.json").read_text())
    config.update(buildCommand="", installCommand="", outputDirectory="public")
    files = {"public/" + name.removeprefix("dist/"): contents
             for name, contents in collect(DIST).items()}
    files["vercel.json"] = json.dumps(config, indent=2).encode()
    with ZipFile(path, "x") as archive:
        for name, data in sorted(files.items()):
            info = ZipInfo(name)
            info.external_attr = 0o100644 << 16
            archive.writestr(info, data, compress_type=ZIP_DEFLATED)
    print(digest(path.read_bytes()), path.name)


if __name__ == "__main__":
    package(Path(sys.argv[1]))
