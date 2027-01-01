"""Validate drawing operations without loading the renderer."""

from pathlib import Path as FilePath
import sys
import unittest

sys.path.insert(0, str(FilePath(__file__).resolve().parents[1] / "src"))

from agentart.drawing import Canvas, Path, Stroke


INK = Stroke("#Ab34EC80", width=2.5)


class GeometryTest(unittest.TestCase):
    def test_path_snapshot_and_point_copies(self):
        canvas = Canvas()
        p = [1, 2]
        outline = (Path().move_to(p).line_to((3, 4))
                   .quad_to((5, 6), (7, 8)).cubic_to((9, 10), (11, 12), (13, 14)))
        canvas.path(outline, stroke=INK)
        p[0] = 99
        outline.close().move_to((0, 0)).line_to((0, 0)).close()
        canvas.path(outline, fill="#456789", stroke=INK)
        first, second = canvas.shapes
        self.assertEqual(first.commands, (
            ("M", ((1, 2),)), ("L", ((3, 4),)), ("Q", ((5, 6), (7, 8))),
            ("C", ((9, 10), (11, 12), (13, 14))),
        ))
        self.assertIsNone(first.fill)
        self.assertEqual(len(second.commands), 8)
        self.assertEqual(second.fill, (69, 103, 137, 255))
        self.assertEqual(second.stroke.color, (171, 52, 236, 128))
        self.assertEqual((INK.cap, INK.join), ("butt", "miter"))

    def test_open_lines_are_one_operation_each(self):
        canvas = Canvas()
        canvas.line((1, 2), (3, 4), stroke=INK)
        canvas.polyline(((n, n) for n in range(5)), stroke=INK)
        self.assertEqual([[verb for verb, _ in shape.commands] for shape in canvas.shapes],
                         [list("ML"), list("MLLLL")])

    def test_contour_state(self):
        canvas = Canvas()
        path = Path()
        with self.assertRaises(ValueError):
            canvas.path(path, stroke=INK)
        with self.assertRaises(ValueError):
            path.line_to((1, 1))
        path.move_to((0, 0))
        with self.assertRaises(ValueError):
            path.move_to((1, 1))
        with self.assertRaises(ValueError):
            path.close()
        with self.assertRaises(ValueError):
            canvas.path(path, stroke=INK)
        path.line_to((5, 5)).move_to((1, 1)).line_to((2, 2)).close()
        with self.assertRaises(ValueError):
            path.close()
        with self.assertRaises(ValueError):
            path.quad_to((3, 4), (5, 6))
        # Closing the last contour cannot close an earlier open one.
        with self.assertRaisesRegex(ValueError, "close"):
            canvas.path(path, fill="#FFFFFF")
        self.assertFalse(canvas.shapes)
        canvas.path(path, stroke=INK)

    def test_invalid_styles(self):
        canvas = Canvas()
        with self.assertRaises(ValueError):
            canvas.disc((0, 0), 1)
        with self.assertRaises(ValueError):
            canvas.polygon([(0, 0), (1, 1), (1, 0)])
        with self.assertRaises(TypeError):
            canvas.line((0, 0), (1, 1), stroke="#FFFFFF")
        for options in (dict(width=0), dict(width=-1), dict(width=True), dict(width=float("nan")),
                        dict(width=1, cap="flat"), dict(width=2, join="square")):
            with self.subTest(options=options), self.assertRaises(ValueError):
                Stroke("#FFFFFF", **options)
        with self.assertRaises(ValueError):
            Stroke("#abc", width=1)
        self.assertFalse(canvas.shapes)

    def test_invalid_geometry(self):
        canvas = Canvas()
        with self.assertRaises(TypeError):
            canvas.path([(1, 2), (0, 0)], stroke=INK)
        with self.assertRaises(ValueError):
            canvas.polyline([(0, 0)], stroke=INK)
        for invalid in ((1,), None, (True, 2), (0, float("inf")), (1, 10**500)):
            with self.subTest(point=invalid), self.assertRaises(ValueError):
                Path().move_to((0, 0)).cubic_to((1, 1), invalid, (2, 2))
        for width, height, radius in [(0, 2, 0), (1, -5, 0), (2, 3, -1), (3, 2, 1.1)]:
            with self.assertRaises(ValueError):
                canvas.rect((0, 0), width, height, radius=radius, stroke=INK)
        with self.assertRaises(ValueError):
            canvas.ellipse((1, 2), 3, 0, stroke=INK)
        self.assertFalse(canvas.shapes)
        canvas.rect((0, 0), 2, 3, radius=1, stroke=INK)


if __name__ == "__main__":
    unittest.main()
