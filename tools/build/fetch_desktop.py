#!/usr/bin/env python3
"""Rebuild the x86-64 desktop engine cache without running npm or target binaries."""

import argparse
import hashlib
from pathlib import Path
import shutil
import tarfile
import tempfile
import urllib.request
import zipfile


CACHE = Path(tempfile.gettempdir()) / "tide-godot-build" / "desktop"
NODE = "v24.24.0"
CANVAS = "1.2.1"
NOTO = "https://raw.githubusercontent.com/notofonts/noto-cjk/main/Sans"
FONT = "NotoSansCJKsc-Regular.otf"
TARGETS = {
    "linux": ("linux-x64-gnu", "linux-x64", ".tar.xz", "bin/node"),
    "windows": ("win32-x64-msvc", "win-x64", ".zip", "node.exe"),
}
SHA256 = {
    "node-v24.24.0-linux-x64.tar.xz": "e18f625c59096773a08eabc889e41a9b44a265478ca3ad36441b66f8216dde17",
    "node-v24.24.0-win-x64.zip": "97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc",
    "canvas.tgz": "690a7d406086b2328c2c52d4b22209dffbfc9148e567e1be90977269cbb7231f",
    "canvas-linux-x64-gnu.tgz": "6c2a2799401f1eedf541403ddc0c3bb3b57120bda52c041b782750125fd29458",
    "canvas-win32-x64-msvc.tgz": "3e01a0ab4d330b8d934397f3704f5e50f8570b2aa6bef93c0826cf0af1cb12ab",
    FONT: "2c76254f6fc379fddfce0a7e84fb5385bb135d3e399294f6eeb6680d0365b74b",
    "Noto-LICENSE.txt": "6a73f9541c2de74158c0e7cf6b0a58ef774f5a780bf191f2d7ec9cc53efe2bf2",
}


def digest(path):
    sha = hashlib.sha256()
    with path.open("rb") as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b""):
            sha.update(chunk)
    return sha.hexdigest()


def fetch(cache, name, url):
    expected = SHA256[name]
    path = cache / name
    if path.is_file() and digest(path) == expected:
        return path
    print(f"Downloading {name}", flush=True)
    with tempfile.TemporaryDirectory(dir=cache) as work:
        partial = Path(work) / name
        with urllib.request.urlopen(url, timeout=120) as source, partial.open("wb") as out:
            shutil.copyfileobj(source, out)
        if digest(partial) != expected:
            raise SystemExit(f"SHA-256 mismatch for {url}")
        partial.replace(path)
    return path


def unpack(path, prefix, files, dest):
    # Only copy exact, pinned members. Never use archive paths or permissions on disk.
    dest.mkdir(parents=True, exist_ok=True)
    wanted = {f"{prefix}/{name}": dest / Path(name).name for name in files}
    if path.suffix == ".zip":
        with zipfile.ZipFile(path) as archive:
            for name, target in wanted.items():
                with archive.open(name) as source, target.open("wb") as out:
                    shutil.copyfileobj(source, out)
    else:
        with tarfile.open(path, "r|*") as archive:
            for member in archive:
                if member.name in wanted and member.isfile():
                    target = wanted.pop(member.name)
                    with archive.extractfile(member) as source, target.open("wb") as out:
                        shutil.copyfileobj(source, out)
                    if not wanted:
                        break
        if wanted:
            raise SystemExit(f"Missing files in {path.name}: {', '.join(wanted)}")


def build(cache, target):
    platform, node_platform, extension, binary = TARGETS[target]
    cache.mkdir(parents=True, exist_ok=True)
    prefix = f"node-{NODE}-{node_platform}"
    name = prefix + extension
    node = fetch(cache, name, f"https://nodejs.org/dist/{NODE}/{name}")
    packages = {
        "canvas": ["LICENSE", "package.json", "geometry.js", "index.js", "js-binding.js",
                   "load-image.js", "node-canvas.js"],
        f"canvas-{platform}": ["package.json", "sbom.cdx.json", f"skia.{platform}.node"],
    }
    engine = cache / platform / "engine"
    with tempfile.TemporaryDirectory(dir=cache) as work:
        stage = Path(work) / "engine"
        unpack(node, prefix, [binary, "LICENSE"], stage)
        if target == "linux":
            (stage / "node").chmod(0o755)
        for pkg, files in packages.items():
            url = f"https://registry.npmjs.org/@napi-rs/{pkg}/-/{pkg}-{CANVAS}.tgz"
            archive = fetch(cache, pkg + ".tgz", url)
            unpack(archive, "package", files, stage / "node_modules" / "@napi-rs" / pkg)
        for filename, suffix in [(FONT, f"OTF/SimplifiedChinese/{FONT}"), ("Noto-LICENSE.txt", "LICENSE")]:
            shutil.copyfile(fetch(cache, filename, f"{NOTO}/{suffix}"), stage / filename)
        # Publish only after all archives and licenses have passed validation.
        engine.parent.mkdir(exist_ok=True)
        if not engine.exists():
            stage.rename(engine)
        else:
            for path in stage.rglob("*"):
                if path.is_file():
                    dest = engine / path.relative_to(stage)
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    path.replace(dest)
    print(engine)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cache", type=Path, default=CACHE)
    parser.add_argument("--target", choices=TARGETS, required=True)
    args = parser.parse_args()
    build(args.cache.expanduser(), args.target)
