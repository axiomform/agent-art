"""Pixel contracts for local coordinates, paints and layer compositing."""

from pathlib import Path as FilePath
import sys
import unittest

sys.path.insert(0, str(FilePath(__file__).resolve().parents[1] / "src"))

from agentart.drawing import Canvas, LinearGradient, Path, RadialGradient, Stroke
from agentart.rendering import render


def box(left, bottom, right, top, path=None):
    return ((path or Path()).move_to((left, bottom)).line_to((right, bottom))
            .line_to((right, top)).line_to((left, top)).close())


class LocalDrawingTest(unittest.TestCase):
    def test_transform_order_mirroring_and_restore(self):
        paper = Canvas(40)
        with paper.transform(translate=(24, 10), rotate=90, scale=(2, -1)):
            with paper.transform(translate=(1, 2)):
                paper.rect((0, 0), 4, 6, fill="#123456")
        self.assertEqual(render(paper, 40).getbbox(), (26, 20, 32, 28))
        paper.rect((1, 1), 2, 2, fill="#FFFFFF")
        self.assertEqual(render(paper, 40).getpixel((1, 38)), (255, 255, 255, 255))

    def test_nested_clips_and_hole(self):
        paper = Canvas(40)
        aperture = box(15, 15, 25, 25, box(5, 5, 35, 35))
        with paper.clip(aperture):
            with paper.transform(translate=(10, 0)):
                with paper.clip(box(0, 0, 20, 40)):
                    paper.rect((-10, 0), 40, 40, fill="#0088FF")
        im = render(paper, 40)
        self.assertEqual(im.getbbox(), (10, 5, 30, 35))
        self.assertEqual(im.getpixel((20, 20)), (0, 0, 0, 0))
        self.assertEqual(im.getpixel((14, 20)), (0, 136, 255, 255))
        paper.rect((0, 0), 40, 40, fill="#FFFF0080")
        self.assertEqual(render(paper, 40).getpixel((0, 0)), (255, 255, 0, 128))

    def test_first_disc_in_scope_blends_with_existing_paint(self):
        paper = Canvas(20)
        paper.rect((0, 0), 20, 20, fill="#0000FF")
        with paper.transform(translate=(10, 10)):
            paper.disc((0, 0), 6, fill="#FF000080")
        self.assertEqual(render(paper, 20).getpixel((10, 10)), (128, 0, 127, 255))

    def test_premultiplied_gradient_on_fill_and_stroke(self):
        fade = LinearGradient((5, 0), (38, 0), [(0, "#00BFFF"), (1, "#00000000")])
        paper = Canvas(43)
        paper.rect((0, 0), 43, 20, fill=fade)
        paper.line((0, 30), (43, 30), stroke=Stroke(fade, 8))
        im = render(paper, 43)
        for y in (12, 35):
            self.assertEqual(im.getpixel((0, y)), (0, 191, 255, 255))
            self.assertEqual(im.getpixel((42, y)), (0, 0, 0, 0))
            r, g, b, a = im.getpixel((21, y))
            self.assertEqual((r, g, b), (0, 191, 255))
            self.assertAlmostEqual(a, 128, delta=1)

    def test_gradient_follows_local_axes(self):
        paper = Canvas(40)
        with paper.transform(translate=(30, 5), rotate=90, scale=2):
            paint = LinearGradient((2, 0), (12, 0), [(0, "#FF0000"), (.5, "#00FF00"), (1, "#0000FF")])
            paper.rect((0, 0), 15, 10, fill=paint)
        im = render(paper, 40)
        self.assertEqual(im.getpixel((19, 33)), (255, 0, 0, 255))
        self.assertGreater(im.getpixel((19, 21))[1], 235)
        self.assertEqual(im.getpixel((19, 6)), (0, 0, 255, 255))

    def test_radial_and_shared_polygon_edges(self):
        paper = Canvas(43)
        radial = RadialGradient((21.5, 21.5), 16, [(0, "#FF000080"), (1, "#0000FF80")])
        with paper.transform(scale=1):
            paper.polygon([(0, 0), (43, 43), (0, 43)], fill=radial)
            paper.polygon([(0, 0), (43, 43), (43, 0)], fill=radial)
        im = render(paper, 43)
        self.assertEqual(im.getchannel("A").getextrema(), (128, 128))
        self.assertGreater(im.getpixel((21, 21))[0], 245)
        self.assertEqual(im.getpixel((0, 0)), (0, 0, 255, 128))


if __name__ == "__main__":
    unittest.main()
