"""Pixel checks and end-to-end invocation of the local 2D CLI."""

import json
import math
from pathlib import Path
import runpy
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from PIL import Image

ENGINE = Path(__file__).resolve().parents[1]
SHELL = "pwsh.exe"
sys.path.insert(0, str(ENGINE / "src"))

from agentart.drawing import Canvas
from agentart.rendering import render


def crystal_interior(size):
    # The crystal's four main corners in image coordinates. Keep pixel centers
    # more than one output pixel inside all four oriented half-planes.
    corners = [(22, 55), (56, 93), (78, 45), (42, 7)]
    outline = [(x * size / 100, (100 - y) * size / 100) for x, y in corners]
    edges = [(x, y, u - x, v - y) for (x, y), (u, v) in zip(outline, outline[1:] + outline[:1])]
    for row in range(size):
        for col in range(size):
            if all(dx * (row + .5 - y) - dy * (col + .5 - x) > math.hypot(dx, dy)
                   for x, y, dx, dy in edges):
                yield col, row


class DrawingTest(unittest.TestCase):
    def test_origin_paint_order_and_alpha(self):
        canvas = Canvas(size=10)
        canvas.polygon([(0, 0), (0, 6), (6, 6), (6, 0)], fill="#0000FF")
        canvas.disc((5, 3), 2, fill="#FF000080")
        image = render(canvas, 100)
        self.assertEqual(image.getpixel((15, 20)), (0, 0, 0, 0))
        self.assertEqual(image.getpixel((15, 80)), (0, 0, 255, 255))
        self.assertEqual(image.getpixel((50, 70)), (128, 0, 127, 255))
        self.assertEqual(image.getpixel((65, 70)), (255, 0, 0, 128))

    def test_invalid_geometry(self):
        with self.assertRaises(ValueError):
            Canvas(size=0)
        with self.assertRaises(ValueError):
            Canvas().disc((0, 0), -1, fill="#FFFFFF")
        with self.assertRaises(ValueError):
            Canvas().disc((0, float("inf")), 1, fill="#FFFFFF")
        with self.assertRaises(ValueError):
            Canvas().polygon([(0, 0), (1, 1)], fill="#123456")
        with self.assertRaises(ValueError):
            Canvas().disc((0, 0), float("nan"), fill="#123456")
        with self.assertRaises(ValueError):
            Canvas().disc((0, 0), 1, fill="blue")

    def cli(self, *args, success=True):
        call = subprocess.run(
            [SHELL, "-NoProfile", "-File", ENGINE / "scripts/cli.ps1", *args, "-Json"],
            capture_output=True, encoding="utf-8",
        )
        self.assertEqual(call.returncode, 0 if success else 1, call.stderr + call.stdout)
        data = json.loads(call.stdout)
        self.assertEqual(data["engine"], "2d")
        self.assertEqual(data["ok"], success)
        return data

    def test_export_matches_preview(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            recipe = ENGINE / "examples/crystal.py"
            args = [recipe, "-Size", "43", "-OutputDirectory"]
            preview = self.cli("preview", *args, root / "水晶 preview")["artifacts"]
            exported = self.cli("export", *args, root / "export")["artifacts"]
            self.assertNotIn("preview", exported)
            self.assertEqual(Path(preview["drawing"]).read_bytes(), Path(exported["drawing"]).read_bytes())
            with Image.open(preview["drawing"]) as image:
                self.assertEqual(image.mode, "RGBA")
                self.assertEqual(image.size, (43, 43))
                self.assertEqual(image.getpixel((0, 0))[3], 0)
                interior = list(crystal_interior(43))
                self.assertEqual(len(interior), 374)
                self.assertEqual([p for p in interior if image.getpixel(p)[3] != 255], [])
                review = Image.new("RGBA", image.size, "#10223C")
                review.alpha_composite(image)
            with Image.open(preview["preview"]) as image:
                self.assertEqual(image.mode, "RGB")
                self.assertEqual(image.size, (43, 43))
                self.assertEqual(image.tobytes(), review.convert("RGB").tobytes())
            for result, files in [(preview, {"drawing": "Drawing.png", "preview": "Preview.png"}),
                                  (exported, {"drawing": "Drawing.png"})]:
                self.assertEqual(json.loads(Path(result["report"]).read_bytes()), {
                    "engine": "2d", "schema_version": 1, "name": "crystal", "entry": "build",
                    "canvas_size": 100, "shape_count": 16, "size": 43, "artifacts": files,
                })

    def test_pierced_key_preview_and_export(self):
        with TemporaryDirectory() as temp:
            root = Path(temp)
            args = [ENGINE / "examples/key.py", "-Size", "43", "-OutputDirectory"]
            preview = self.cli("preview", *args, root / "preview")["artifacts"]
            exported = self.cli("export", *args, root / "export")["artifacts"]
            self.assertEqual(Path(preview["drawing"]).read_bytes(), Path(exported["drawing"]).read_bytes())
            with Image.open(exported["drawing"]) as image:
                self.assertEqual(image.getpixel((30, 12)), (0, 0, 0, 0))
                self.assertEqual(image.getpixel((30, 5))[3], 255)

    def test_example_silhouettes(self):
        for name in ("feather", "magic_circle", "flame", "potion", "shield"):
            with self.subTest(recipe=name):
                canvas = runpy.run_path(str(ENGINE / f"examples/{name}.py"))["build"]()
                image = render(canvas, 43)
                left, top, right, bottom = image.getbbox()
                self.assertGreater(min(left, top, 43 - right, 43 - bottom), 0)
                self.assertEqual(image.getchannel("A").getextrema(), (0, 255))
                if name == "potion":
                    self.assertEqual(image.getpixel((36, 19))[3], 0)

    def test_recipe_entry_and_diagnostics(self):
        with TemporaryDirectory() as temp:
            source = Path(temp) / "sample.py"
            source.write_text(
                "from agentart.drawing import Canvas\n"
                "print('recipe output')\n"
                "def build(): return 1\n"
                "def empty(): return Canvas()\n"
                "def badge():\n"
                "    c = Canvas()\n"
                "    with c.transform(translate=(50,50)):\n"
                "        c.disc((0,0), 40, fill='#ABCDE0')\n"
                "        c.disc((0,0), 10, fill='#112233')\n"
                "    return c\n"
            )
            args = ["export", source, "-OutputDirectory", Path(temp) / "out"]
            result = self.cli(*args, "-Entry", "badge")
            report = Path(result["artifacts"]["report"])
            drawing = Path(result["artifacts"]["drawing"])
            before = report.read_bytes(), drawing.read_bytes()
            self.assertEqual(json.loads(before[0])["entry"], "badge")
            self.assertEqual(json.loads(before[0])["shape_count"], 2)
            self.assertIn("Expected Canvas", self.cli(*args, success=False)["error"])
            empty = self.cli(*args, "-Entry", "empty", success=False)
            self.assertEqual(empty["code"], "drawing_failed")
            self.assertIn("fully transparent", empty["error"])
            self.assertEqual((report.read_bytes(), drawing.read_bytes()), before)
            self.assertEqual(self.cli(*args, "-PythonPath", "unused", success=False)["code"], "invalid_argument")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1].lower().endswith("pwsh.exe"):
        SHELL = sys.argv.pop(1)
    unittest.main()
