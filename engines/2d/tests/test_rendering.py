"""Check geometry and straight-alpha pixels at the render boundary."""

from io import BytesIO
from pathlib import Path
import sys
import unittest

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from agentart._pixels import to_image
from agentart.drawing import Canvas, Path as Outline, Stroke
from agentart.rendering import render


def rectangle(canvas, left, bottom, right, top, color):
    canvas.polygon([(left, bottom), (right, bottom), (right, top), (left, top)], fill=color)


class RenderingTest(unittest.TestCase):
    def test_fractional_stroke_coverage_and_scaling(self):
        for size, shift, width, expected in [(43, 0, 1, [255]), (44, 0, 1, [128, 128]),
                                             (43, .25, 1, [191, 64]), (43, 0, .1, [25])]:
            with self.subTest(size=size, shift=shift, width=width):
                canvas = Canvas(size * 2)
                x = size + 2 * shift
                canvas.line((x, -1), (x, 2 * size + 1), stroke=Stroke("#FFFFFF", 2 * width))
                row = np.asarray(render(canvas, size))[size // 2, :, 3]
                self.assertEqual(row[row != 0].tolist(), expected)

    def test_caps_and_continuous_joins(self):
        for cap, bounds in [("butt", (10, 16, 30, 24)), ("square", (6, 16, 34, 24)),
                            ("round", (6, 16, 34, 24))]:
            canvas = Canvas(40)
            canvas.line((10, 20), (30, 20), stroke=Stroke("#FFFF0080", 8, cap=cap))
            image = render(canvas, 40)
            self.assertEqual(image.getbbox(), bounds)
            self.assertEqual(image.getpixel((6, 16))[3], 128 if cap == "square" else 0)
        for join in ("round", "bevel", "miter"):
            canvas = Canvas(40)
            canvas.polyline([(4, 20), (20, 20), (20, 36)], stroke=Stroke("#FF000080", 16, join=join))
            alpha = render(canvas, 40).getchannel("A")
            self.assertEqual(alpha.getextrema(), (0, 128))
            self.assertEqual(alpha.getpixel((20, 20)), 128)
            self.assertEqual(alpha.getpixel((27, 27)), 128 if join == "miter" else 0)
            self.assertEqual(alpha.getpixel((25, 24)), 0 if join == "bevel" else 128)

    def test_compound_curves_and_snapshot(self):
        outer = (Outline().move_to((4, 6)).quad_to((20, 38), (36, 6))
                 .cubic_to((28, 2), (12, 2), (4, 6)).close())
        canvas = Canvas(40)
        canvas.path(outer, fill="#FF0000")
        # Same winding as the outer curve. Only the second draw has a hole.
        outer.move_to((18, 8)).line_to((20, 16)).line_to((22, 8)).close()
        canvas.path(outer, fill="#00FF00")
        image = render(canvas, 40)
        self.assertEqual(image.getpixel((20, 29)), (255, 0, 0, 255))
        self.assertEqual(image.getpixel((20, 20)), (0, 255, 0, 255))
        self.assertEqual(image.getpixel((20, 35)), (0, 255, 0, 255))
        self.assertEqual(image.getpixel((20, 16))[3], 0)

    def test_fill_before_centered_stroke(self):
        for kind in ("disc", "rect", "ellipse", "polygon"):
            with self.subTest(kind=kind):
                canvas = Canvas(40)
                options = dict(fill="#FF000080", stroke=Stroke("#0000FF80", 6))
                if kind == "disc":
                    canvas.disc((20, 20), 10, **options)
                elif kind == "ellipse":
                    canvas.ellipse((20, 20), 10, 13, **options)
                elif kind == "rect":
                    canvas.rect((10, 10), 20, 20, radius=6, **options)
                else:
                    canvas.polygon([(10, 10), (30, 10), (30, 30), (10, 30)], **options)
                image = render(canvas, 40)
                self.assertEqual(image.getpixel((20, 20)), (255, 0, 0, 128))
                self.assertEqual(image.getpixel((11, 20)), (85, 0, 170, 192))
                self.assertEqual(image.getpixel((8, 20)), (0, 0, 255, 128))
                self.assertEqual(image.getpixel((7, 7))[3], 128 if kind == "polygon" else 0)

    def test_stroke_only_and_transparent_fill(self):
        for fill in (None, "#11223300"):
            canvas = Canvas(40)
            canvas.polygon([(5, 5), (5, 35), (35, 35), (35, 5)], fill=fill,
                           stroke=Stroke("#AA5500", width=2))
            image = render(canvas, 40)
            self.assertEqual(image.getbbox(), (4, 4, 36, 36))
            self.assertEqual(image.getpixel((20, 20))[3], 0)

    def test_size_limits_and_clipping(self):
        canvas = Canvas(2)
        rectangle(canvas, -1, -1, 3, 3, "#ABCDEF")
        for size in (1, 1024):
            image = render(canvas, size)
            self.assertEqual(image.size, (size, size))
            self.assertEqual(image.getextrema(), ((171, 171), (205, 205), (239, 239), (255, 255)))
        for size in (0, 1025):
            with self.assertRaises(ValueError):
                render(canvas, size)

    def test_one_pixel_bar(self):
        for size, shift, expected in [(43, 0, [255]), (44, 0, [128, 128]), (43, .25, [191, 64])]:
            with self.subTest(size=size, shift=shift):
                left = (size - 1) / 2 + shift
                vertical = Canvas(size)
                rectangle(vertical, left, 0, left + 1, size, "#FFFFFF")
                alpha = render(vertical, size).getchannel("A")
                profile = [alpha.getpixel((x, size // 2)) for x in range(size)]
                start = int(left)
                self.assertEqual(profile[start:start + len(expected)], expected)
                self.assertAlmostEqual(sum(profile), 255, delta=1)

                horizontal = Canvas(size)
                rectangle(horizontal, 0, left, size, left + 1, "#FFFFFF")
                rotated = render(horizontal, size).getchannel("A").transpose(Image.Transpose.ROTATE_270)
                self.assertEqual(rotated.tobytes(), alpha.tobytes())

    def test_isolated_bar_narrower_than_one_sample(self):
        canvas = Canvas(43)
        rectangle(canvas, 21.45, 0, 21.55, 43, "#FFFFFF")
        rectangle(canvas, 0, 0, 4, 4, "#FF0000")
        image = render(canvas, 43)
        self.assertAlmostEqual(sum(image.getpixel((x, 21))[3] for x in range(43)), 25.5, delta=1)

    def test_background_does_not_change_isolated_edge_coverage(self):
        canvas = Canvas(43)
        rectangle(canvas, 0, 0, 43, 43, "#000000")
        rectangle(canvas, 21.45, 2, 21.55, 41, "#FFFFFF")
        image = render(canvas, 43)
        self.assertAlmostEqual(image.getpixel((21, 21))[0], 25.5, delta=1)

    def test_fractional_disc(self):
        canvas = Canvas(20)
        canvas.disc((10.1, 10), 4, fill="#FFFFFF")
        image = render(canvas, 20)
        # A shift smaller than half a sample survives rasterization.
        weights = [sum(image.getpixel((x, y))[3] for y in range(20)) for x in range(20)]
        centroid = sum((x + .5) * weight for x, weight in enumerate(weights)) / sum(weights)
        self.assertAlmostEqual(centroid, 10.1, delta=.05)

    def test_first_disc_matches_source_over_on_transparent_pixels(self):
        for color in ("#53B7FF01", "#D1658524", "#15A2F780", "#FFFFFF"):
            with self.subTest(color=color):
                first = Canvas(43)
                reference = Canvas(43)
                # A clipped polygon leaves the destination transparent but
                # forces ordinary source-over for the following disc.
                rectangle(reference, -5, -5, -1, -1, "#FFFFFF")
                for canvas in (first, reference):
                    canvas.disc((13.45, 22.375), 18.1, fill=color)
                    canvas.disc((21, 22), 3.5, fill="#EE003380")
                    rectangle(canvas, 3, 19, 10, 31, "#00FF0080")
                self.assertEqual(render(first, 43).tobytes(), render(reference, 43).tobytes())

    def test_self_intersection_uses_even_odd_fill(self):
        canvas = Canvas(10)
        canvas.polygon([(5, 10), (8, 0), (0, 6), (10, 6), (2, 0)], fill="#FFFFFF")
        image = render(canvas, 101)
        self.assertEqual(image.getpixel((50, 20))[3], 255)
        self.assertEqual(image.getpixel((50, 50))[3], 0)

    def test_shared_diagonal_is_covered_once(self):
        for alpha in (128, 255):
            with self.subTest(alpha=alpha):
                canvas = Canvas(10)
                canvas.polygon([(0, 0), (10, 0), (10, 10)], fill=f"#FF0000{alpha:02X}")
                canvas.polygon([(0, 0), (10, 10), (0, 10)], fill=f"#0000FF{alpha:02X}")
                image = render(canvas, 43)
                self.assertEqual(image.getchannel("A").getextrema(), (alpha, alpha))
                canvas.shapes.reverse()
                self.assertEqual(render(canvas, 43).tobytes(), image.tobytes())

    def test_translucent_t_junction_and_overlap(self):
        canvas = Canvas(10)
        rectangle(canvas, 0, 0, 5, 10, "#FF000080")
        rectangle(canvas, 5, 0, 10, 5, "#0000FF80")
        rectangle(canvas, 5, 5, 10, 10, "#00FF0080")
        image = render(canvas, 43)
        self.assertEqual(image.getchannel("A").getextrema(), (128, 128))
        self.assertEqual(image.getpixel((21, 21)), (128, 64, 64, 128))
        rectangle(canvas, 1, 1, 4, 4, "#0000FF80")
        self.assertEqual(render(canvas, 43).getpixel((10, 32)), (85, 0, 170, 192))

    def test_split_diagonal_at_a_fractional_vertex(self):
        canvas = Canvas(43)
        joint = (12.555, 12.555)
        canvas.polygon([(0, 0), (0, 43), (43, 43)], fill="#FF000080")
        canvas.polygon([(0, 0), (43, 0), joint], fill="#0000FF80")
        canvas.polygon([joint, (43, 0), (43, 43)], fill="#00FF0080")
        self.assertEqual(render(canvas, 43).getchannel("A").getextrema(), (128, 128))

    def test_multiple_joints_follow_the_edge_in_both_directions(self):
        joints = [(n, n) for n in (0, 5.8, 12.555, 27.32, 41.1, 43)]
        for reverse in (False, True):
            canvas = Canvas(43)
            face = [(0, 0), (0, 43), (43, 43)]
            canvas.polygon(face[::-1] if reverse else face, fill="#FF000080")
            for a, b in zip(joints, joints[1:]):
                canvas.polygon([a, (43, 0), b], fill="#0000FF80")
            self.assertEqual(render(canvas, 43).getchannel("A").getextrema(), (128, 128))

    def test_intentional_gap(self):
        canvas = Canvas(43)
        rectangle(canvas, 0, 0, 21.25, 43, "#FFFFFF")
        rectangle(canvas, 21.75, 0, 43, 43, "#FFFFFF")
        self.assertEqual(render(canvas, 43).getpixel((21, 21)), (255, 255, 255, 128))

    def test_average_before_unpremultiplying(self):
        canvas = Canvas(1)
        rectangle(canvas, 0, 0, .5, 1, "#FF0000")
        rectangle(canvas, .5, 0, 1, 1, "#0000FF55")
        self.assertEqual(render(canvas, 1).getpixel((0, 0)), (191, 0, 64, 170))

    def test_flat_and_mixed_samples_across_strips(self):
        # Each changed pixel differs at just one of its 16 sample positions.
        # Exercise both sparse edges and dense detail, including a partial strip.
        size = 129
        for dense in (False, True):
            samples = np.empty((4 * size, 4 * size, 4), dtype=np.float16)
            samples[:] = (.5, 0, 0, .5)
            expected = Image.new("RGBA", (size, size), (255, 0, 0, 128))
            for y in range(size):
                for x in range(size if dense else 2):
                    row, col = divmod(y % 16, 4)
                    if x % 2:
                        samples[4 * y + row, 4 * x + col] = (.5, 0, 0, 1)
                        expected.putpixel((x, y), (240, 0, 0, 135))
                    else:
                        samples[4 * y + row, 4 * x + col] = (0, 0, .5, .5)
                        expected.putpixel((x, y), (239, 0, 16, 128))
            self.assertEqual(to_image(samples, 4).tobytes(), expected.tobytes())

    def test_rounded_zero_alpha_clears_rgb(self):
        canvas = Canvas(1)
        rectangle(canvas, 0, 0, .25, 1, "#FF000001")
        self.assertEqual(render(canvas, 1).getpixel((0, 0)), (0, 0, 0, 0))

    def test_low_alpha_survives_another_render_and_png_encoding(self):
        alphas = (0, 1, 2, 4, 8, 16, 24, 34, 64, 127, 128, 192, 254, 255)
        size = len(alphas)
        canvas = Canvas(size)
        for x, alpha in enumerate(alphas):
            rectangle(canvas, x, 0, x + 1, size, f"#53B7FF{alpha:02X}")
        image = render(canvas, size)
        render(Canvas(), size)
        encoded = BytesIO()
        image.save(encoded, format="PNG")
        with Image.open(encoded) as decoded:
            for x, alpha in enumerate(alphas):
                r, g, b, a = decoded.getpixel((x, 0))
                self.assertEqual(a, alpha)
                expected = (83, 183, 255) if alpha else (0, 0, 0)
                for actual, target in zip((r, g, b), expected):
                    self.assertAlmostEqual(actual, target, delta=1)


if __name__ == "__main__":
    unittest.main()
