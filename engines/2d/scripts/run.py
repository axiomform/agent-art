"""Run one trusted recipe in the checkout's isolated 2D process."""

import argparse
from contextlib import redirect_stdout
from io import BytesIO
import json
from pathlib import Path
import runpy
import sys
from tempfile import TemporaryDirectory


ENGINE = Path(__file__).resolve().parents[1]
REPO = ENGINE.parents[1]
BUILD = REPO / "Build" / "2d"
sys.path.insert(0, str(ENGINE / "src"))


def probe():
    from importlib.metadata import PackageNotFoundError, version
    import sysconfig

    if (sys.implementation.name != "cpython" or sys.version_info[:2] != (3, 13)
            or sysconfig.get_platform() != "win-amd64"):
        raise RuntimeError("Expected CPython 3.13 for Windows x64. Run 2d setup.")
    dependencies = {}
    for line in (ENGINE / "requirements.lock").read_text(encoding="utf-8").splitlines():
        name, expected = line.split()[0].split("==")
        try:
            installed = version(name)
        except PackageNotFoundError as exc:
            raise RuntimeError(f"Missing {name}. Run 2d setup.") from exc
        if installed != expected:
            raise RuntimeError(f"Expected {name} {expected}, found {installed}. Run 2d setup.")
        dependencies[name.lower()] = installed

    from PIL import Image
    from agentart.drawing import Canvas
    from agentart.rendering import PIXEL_FORMAT, SAMPLING, render

    sample = Canvas(size=16)
    sample.polygon([(0, 8), (16, 8), (16, 16), (0, 16)], fill="#0000FF")
    sample.disc((8, 8), 4, fill="#C0402080")
    image = render(sample, 16)
    encoded = BytesIO()
    image.save(encoded, format="PNG")
    # Check orientation, source-over and straight alpha after the surface is gone.
    expected_pixels = {(0, 0): (0, 0, 255, 255), (0, 15): (0, 0, 0, 0),
                       (8, 6): (96, 32, 143, 255), (8, 10): (192, 64, 32, 128)}
    with Image.open(encoded) as decoded:
        if decoded.mode != "RGBA" or any(decoded.getpixel(p) != rgba for p, rgba in expected_pixels.items()):
            raise RuntimeError("Incorrect 2D probe pixels")
    return dict(python=dict(path=sys.executable, version=sys.version.split()[0]),
                pillow=dependencies["pillow"], dependencies=dependencies,
                renderer=dict(backend="skia", device="cpu", sampling=SAMPLING, pixel_format=PIXEL_FORMAT))


def build(args):
    from PIL import Image
    from agentart.drawing import Canvas
    from agentart.rendering import render

    source = args.recipe.resolve()
    if not source.is_file() or not args.entry.isidentifier():
        raise ValueError(f"Expected a recipe file and entry name, got '{source}:{args.entry}'")
    sys.path.insert(1, str(source.parent))
    sys.argv = [str(source)]
    recipe = runpy.run_path(str(source)).get(args.entry)
    if not callable(recipe):
        raise ValueError(f"No callable '{args.entry}' in '{source}'")
    canvas = recipe()
    if not isinstance(canvas, Canvas):
        raise TypeError(f"Expected Canvas from '{source}:{args.entry}', got {type(canvas).__name__}")
    drawing = render(canvas, args.size)
    if not drawing.getbbox():
        raise ValueError("The rendered drawing is fully transparent")

    name = source.stem if args.entry == "build" else f"{source.stem}-{args.entry}"
    output = (args.output or BUILD / args.command.title() / name).resolve()
    output.mkdir(parents=True, exist_ok=True)
    files = dict(drawing="Drawing.png")
    with TemporaryDirectory(dir=output) as tmp:
        stage = Path(tmp)
        drawing.save(stage / files["drawing"])
        if args.command == "preview":
            files["preview"] = "Preview.png"
            background = Image.new("RGBA", drawing.size, "#10223C")
            background.alpha_composite(drawing)
            background.convert("RGB").save(stage / files["preview"])
        report = dict(engine="2d", schema_version=1, name=name, entry=args.entry, canvas_size=canvas.size,
                      shape_count=canvas.shape_count, size=args.size, artifacts=files)
        (stage / "Report.json").write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        for filename in [*files.values(), "Report.json"]:
            (stage / filename).replace(output / filename)
    return dict(artifacts={key: str(output / value) for key, value in dict(files, report="Report.json").items()})


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["setup", "doctor", "export", "preview"])
    parser.add_argument("recipe", nargs="?", type=Path)
    parser.add_argument("--entry")
    parser.add_argument("--size", type=int)
    parser.add_argument("--output", type=Path)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    result = dict(engine="2d", command=args.command, ok=True)
    checking = args.command in ("doctor", "setup")
    if checking:
        result["agentart"] = dict(repository=str(REPO), engine_root=str(ENGINE),
                                  entry=str(REPO / "scripts/agent-art.ps1"),
                                  skill=str(REPO / ".agents/skills/agent-art/SKILL.md"))
    try:
        # Keep recipe diagnostics out of the machine-readable result.
        with redirect_stdout(sys.stderr):
            result.update(probe() if checking else build(args))
    except Exception as exc:
        if not args.json:
            raise
        result.update(ok=False, code="probe_failed" if checking else "drawing_failed",
                      error=f"{type(exc).__name__}: {exc}")
    if args.json:
        print(json.dumps(result))
    elif "artifacts" in result:
        print(*result["artifacts"].values(), sep="\n")
    else:
        print(f"Verified 2D with Python {result['python']['version']}, "
              f"Skia {result['dependencies']['skia-python']} and Pillow {result['pillow']}.")
    return 0 if result["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
