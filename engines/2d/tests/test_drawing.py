"""Pixel checks and end-to-end invocation of the local 2D CLI."""

import json
from pathlib import Path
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
                self.assertEqual(image.getpixel((21, 21))[3], 255)
            with Image.open(preview["preview"]) as image:
                self.assertEqual(image.getpixel((0, 0)), (16, 34, 60))
            report = json.loads(Path(preview["report"]).read_bytes())
            self.assertEqual(report["size"], 43)
            self.assertEqual(report["artifacts"]["drawing"], "Drawing.png")

    def test_recipe_entry_and_diagnostics(self):
        with TemporaryDirectory() as temp:
            source = Path(temp) / "sample.py"
            source.write_text(
                "from agentart.drawing import Canvas\n"
                "print('recipe output')\n"
                "def build(): return 1\n"
                "def badge():\n"
                "    c = Canvas()\n"
                "    c.disc((50,50), 40, fill='#ABCDE0')\n"
                "    return c\n"
            )
            args = ["export", source, "-OutputDirectory", Path(temp) / "out"]
            result = self.cli(*args, "-Entry", "badge")
            report = Path(result["artifacts"]["report"])
            before = report.read_bytes()
            self.assertEqual(json.loads(before)["entry"], "badge")
            self.assertIn("Expected Canvas", self.cli(*args, success=False)["error"])
            self.assertEqual(report.read_bytes(), before)
            self.assertEqual(self.cli(*args, "-PythonPath", "unused", success=False)["code"], "invalid_argument")


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1].lower().endswith("pwsh.exe"):
        SHELL = sys.argv.pop(1)
    unittest.main()
