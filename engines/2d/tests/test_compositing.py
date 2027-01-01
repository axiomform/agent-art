"""Pixel contracts for local coordinates, paints and layer compositing."""

from pathlib import Path as FilePath
import sys
import unittest

sys.path.insert(0, str(FilePath(__file__).resolve().parents[1] / "src"))

from agentart.drawing import Canvas, LinearGradient, Path, RadialGradient, Shadow, Stroke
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


class CompositingTest(unittest.TestCase):
    def test_isolated_group_opacity_and_nested_layers(self):
        paper = Canvas(40)
        with paper.group(opacity=.5):
            paper.rect((2, 2), 25, 30, fill="#FF0000")
            paper.rect((12, 2), 25, 30, fill="#0000FF")
            with paper.group(opacity=.5):
                paper.rect((12, 33), 25, 5, fill="#0000FF")
        with paper.group(opacity=0):
            paper.disc((20, 20), 50, fill="#000000")
        paper.disc((5, 36), 2, fill="#FFFFFF")
        im = render(paper, 40)
        self.assertEqual(im.getpixel((5, 20)), (255, 0, 0, 128))
        self.assertEqual(im.getpixel((20, 20)), (0, 0, 255, 128))
        self.assertEqual(im.getpixel((20, 4)), (0, 0, 255, 64))
        self.assertEqual(im.getpixel((5, 4)), (255, 255, 255, 255))

    def test_mask_applies_once_in_local_space_and_preserves_background(self):
        mask = Canvas(10)
        mask.rect((0, 0), 8, 20, fill="#00000080")
        mask.rect((4, 0), 8, 20, fill="#FFFFFF80")
        paper = Canvas(40)
        paper.rect((0, 0), 40, 40, fill="#0000FF")
        with paper.transform(translate=(10, 10)):
            with paper.mask(mask):
                paper.rect((-5, -5), 30, 30, fill="#00FF00")
                paper.rect((-5, -5), 30, 30, fill="#FF0000")
        mask.rect((0, 0), 20, 20, fill="#FFFFFF")
        with paper.mask(Canvas()):
            paper.disc((20, 20), 50, fill="#FFFF00")
        im = render(paper, 40)
        self.assertEqual(paper.shape_count, 4)
        self.assertEqual(im.getpixel((11, 12)), (128, 0, 127, 255))
        self.assertEqual(im.getpixel((19, 12)), im.getpixel((11, 12)))
        self.assertEqual(im.getpixel((15, 12)), (192, 0, 63, 255))
        self.assertEqual(im.getpixel((25, 12)), (0, 0, 255, 255))

    def test_mask_fade_and_replay(self):
        source = Canvas(3)
        source.rect((-4, -4), 8, 8, fill="#FFBD42")
        fade = Canvas()
        fade.rect((0, 0), 40, 40, fill=LinearGradient(
            (0, 0), (40, 0), [(0, "#FF000000"), (1, "#00FF00")]))
        paper = Canvas(40)
        with paper.mask(fade):
            for x in (5, 35):
                with paper.transform(translate=(x, 20)):
                    paper.draw(source)
        source.disc((0, 0), 12, fill="#000000")
        im = render(paper, 40)
        self.assertEqual(im.getbbox(), (1, 16, 39, 24))
        for x in (2, 33):
            pixel = im.getpixel((x, 20))
            self.assertEqual(pixel[:3], (255, 189, 66))
            self.assertAlmostEqual(pixel[3], 255 * (x + .5) / 40, delta=1)

    def test_blend_modes(self):
        expected = {"normal": (192, 128, 64), "multiply": (48, 64, 48),
                    "screen": (208, 192, 208), "overlay": (96, 128, 160),
                    "darken": (64, 128, 64), "lighten": (192, 128, 192),
                    "plus": (255, 255, 255)}
        for blend, rgb in expected.items():
            with self.subTest(blend=blend):
                paper = Canvas(10)
                paper.rect((0, 0), 10, 10, fill="#4080C0")
                with paper.group(blend=blend):
                    paper.rect((0, 0), 5, 10, fill="#C08040")
                im = render(paper, 10)
                self.assertEqual(im.getpixel((8, 5)), (64, 128, 192, 255))
                for actual, target in zip(im.getpixel((2, 5)), (*rgb, 255)):
                    self.assertAlmostEqual(actual, target, delta=1)

    def test_shadow_offset_color_and_opacity(self):
        paper = Canvas(40)
        with paper.group(opacity=.5, shadow=Shadow((14, 8), 0, "#EE003380")):
            paper.rect((4, 6), 10, 10, fill="#5599FF")
        im = render(paper, 40)
        self.assertEqual(im.getpixel((9, 29)), (85, 153, 255, 128))
        for actual, expected in zip(im.getpixel((23, 21)), (238, 0, 51, 64)):
            self.assertAlmostEqual(actual, expected, delta=1)
        self.assertEqual(im.getpixel((23, 29))[3], 0)

    def test_layer_bounds_include_stroke_caps_and_transformed_shadow(self):
        paper = Canvas(80)
        with paper.transform(translate=(45, 25), rotate=90, scale=2):
            with paper.group(shadow=Shadow((12, 0), 0, "#00FF00")):
                paper.line((-2, 0), (2, 0), stroke=Stroke("#FF0000", 4, cap="round"))
        im = render(paper, 80)
        self.assertEqual(im.getchannel("R").getbbox(), (41, 47, 49, 63))
        self.assertEqual(im.getchannel("G").getbbox(), (41, 23, 49, 39))

    def test_blur_then_shadow_and_clip(self):
        paper = Canvas(48)
        with paper.clip(box(10, 0, 48, 48)):
            with paper.group(blur=1, shadow=Shadow((22, 0), 1, "#FF0000")):
                paper.rect((10, 18), 10, 12, fill="#0000FF")
        im = render(paper, 48)
        self.assertEqual(im.getpixel((9, 24))[3], 0)
        self.assertGreater(im.getpixel((14, 24))[3], 250)
        self.assertGreater(im.getpixel((20, 24))[3], 0)
        self.assertLess(im.getpixel((20, 24))[3], 128)
        self.assertGreater(im.getpixel((43, 24))[3], im.getpixel((21, 24))[3])

    def test_path_operations_and_combined_clip(self):
        a, b = box(0, 0, 20, 30), box(10, 0, 30, 30)
        for path, expected in [(a.union(b), (255, 255, 255)),
                               (a.intersection(b), (0, 255, 0)),
                               (a.difference(b), (255, 0, 0)),
                               (a.xor(b), (255, 0, 255))]:
            paper = Canvas(30)
            paper.path(path, fill="#FFFFFF")
            alpha = render(paper, 30).getchannel("A")
            self.assertEqual(tuple(alpha.getpixel((x, 15)) for x in (5, 15, 25)), expected)
        paper = Canvas(30)
        with paper.clip(a.union(b).difference(a.xor(b))):
            paper.rect((0, 0), 30, 30, fill="#FFFFFF")
        self.assertEqual(render(paper, 30).getbbox(), (10, 0, 20, 30))


if __name__ == "__main__":
    unittest.main()
