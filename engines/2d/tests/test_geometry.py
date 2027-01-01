"""Validate drawing operations without loading the renderer."""

from pathlib import Path as FilePath
import sys
import unittest

sys.path.insert(0, str(FilePath(__file__).resolve().parents[1] / "src"))

from agentart.drawing import Canvas, LinearGradient, Path, RadialGradient, Shadow, Stroke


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


class PaintAndScopeTest(unittest.TestCase):
    def test_freeze_stops_for_strokes_and_fills(self):
        start = [1, 2]
        stops = [[0, "#12345678"], [.75, "#ABCDEF"], [1, "#55443300"]]
        linear = LinearGradient(start, (3, 4), iter(stops))
        radial = RadialGradient(start, 5, stops)
        canvas = Canvas()
        canvas.disc((0, 0), 10, fill=linear, stroke=Stroke(radial, 1))
        start[0] = 0
        stops[0][1] = "#FFFFFF"
        shape, = canvas.shapes
        self.assertEqual(shape.fill.start, (1, 2))
        self.assertEqual(shape.stroke.color.center, (1, 2))
        self.assertEqual(shape.fill.stops, shape.stroke.color.stops)
        self.assertEqual(linear.stops[0], (0, (18, 52, 86, 120)))
        with self.assertRaises(AttributeError):
            radial.radius = 3

    def test_invalid_gradients(self):
        valid = [(0, "#000000"), (1, "#FFFFFF")]
        for offsets in ([], [0], [0, .5], [.1, 1], [0, 1.1], [0, 0, 1], [0, .7, .6, 1],
                        [0, float("nan"), 1], [False, 1]):
            with self.subTest(offsets=offsets), self.assertRaises(ValueError):
                LinearGradient((0, 0), (1, 1), [(x, "#FFFFFF") for x in offsets])
        for stops in (None, ["bad"], [(0, "bad"), valid[1]]):
            with self.subTest(stops=stops), self.assertRaises(ValueError):
                RadialGradient((0, 0), 1, stops)
        with self.assertRaises(ValueError):
            RadialGradient((1, 2), 0, valid)
        with self.assertRaises(ValueError):
            LinearGradient((0, 1), (0, 1), valid)

    def test_nested_scopes(self):
        canvas = Canvas()
        edge = Path().move_to((0, 0)).line_to((1, 1)).line_to((0, 1)).close()
        with canvas.transform(translate=(5, 6), rotate=30, scale=(1, -1)) as local:
            self.assertIs(local, canvas)
            with local.clip(edge):
                edge.move_to((2, 2))
                local.disc((1, 1), 2, stroke=INK)
            local.line((0, 0), (1, 1), stroke=INK)
        canvas.rect((0, 0), 1, 1, fill="#000000")
        self.assertEqual(canvas.shape_count, 3)
        transform, rect = canvas.shapes
        self.assertEqual((transform.translate, transform.rotate, transform.scale), ((5, 6), 30, (1, -1)))
        self.assertIsInstance(transform.children, tuple)
        clip, line = transform.children
        self.assertEqual(len(clip.commands), 4)
        self.assertEqual(clip.children[0].center, (1, 1))
        self.assertEqual(line.stroke, INK)
        self.assertEqual(rect.width, 1)

    def test_invalid_or_failed_scopes_keep_paint_order(self):
        canvas = Canvas()
        for options in (dict(scale=0), dict(scale=(1, 0)), dict(translate=(1,)),
                        dict(scale=True), dict(rotate=float("inf"))):
            with self.subTest(options=options), self.assertRaises(ValueError):
                canvas.transform(**options)
        with self.assertRaises(ValueError):
            canvas.clip(Path().move_to((0, 0)).line_to((1, 1)))
        with self.assertRaises(TypeError):
            canvas.clip(False)
        with canvas.transform(scale=-2):
            with self.assertRaisesRegex(ValueError, "radius"):
                with canvas.transform(scale=1):
                    canvas.disc((0, 0), 1, stroke=INK)
                    canvas.rect((0, 0), 2, 2, radius=3, stroke=INK)
            canvas.disc((2, 2), 2, stroke=INK)
        transform, = canvas.shapes
        self.assertEqual(transform.scale, (-2, -2))
        disc, = transform.children
        self.assertEqual(disc.radius, 2)
        self.assertEqual(canvas.shape_count, 1)


class CompositionTest(unittest.TestCase):
    def test_draw_and_mask_take_independent_snapshots(self):
        stamp = Canvas(size=20)
        with stamp.group(opacity=.75):
            stamp.disc((2, 3), 4, stroke=INK)
            stamp.disc((5, 6), 7, stroke=INK)
        canvas = Canvas(size=100)
        with canvas.transform(translate=(10, 10)):
            canvas.draw(stamp)
        stamp.line((0, 0), (1, 1), stroke=INK)
        with canvas.mask(stamp):
            stamp.shapes.clear()
            canvas.rect((0, 0), 20, 20, fill="#123456")
        placement, mask = canvas.shapes
        group, = placement.children
        self.assertEqual(group.opacity, .75)
        self.assertEqual(group.children[0].radius, 4)
        self.assertEqual(len(mask.source), 2)
        self.assertEqual(canvas.shape_count, 3)

    def test_invalid_sources(self):
        source = Canvas()
        canvas = Canvas()
        for operation in (canvas.draw, canvas.mask):
            with self.assertRaises(TypeError):
                operation(False)
            with self.assertRaises(ValueError):
                operation(canvas)
            with source.group():
                with self.assertRaises(ValueError):
                    operation(source)
        self.assertFalse(canvas.shapes)

    def test_group_rollback_and_shadow_snapshot(self):
        offset = [2, -3]
        shadow = Shadow(offset, 1, "#22222280")
        offset[0] = 5
        canvas = Canvas()
        with self.assertRaises(RuntimeError):
            with canvas.group():
                with canvas.group(opacity=.3):
                    canvas.disc((0, 0), 1, stroke=INK)
                raise RuntimeError("discard")
        with canvas.group(blend="overlay", blur=.5, shadow=shadow):
            canvas.disc((0, 0), 2, stroke=INK)
        group, = canvas.shapes
        self.assertEqual((group.blend, group.blur), ("overlay", .5))
        self.assertEqual(group.shadow.offset, (2, -3))
        self.assertEqual(group.shadow.color, (34, 34, 34, 128))
        self.assertEqual(group.children[0].radius, 2)

    def test_invalid_layers(self):
        canvas = Canvas()
        for options in (dict(opacity=1.1), dict(opacity=-.5), dict(opacity=True),
                        dict(blur=float("inf")), dict(blur=-1), dict(blend="unknown")):
            with self.subTest(options=options), self.assertRaises(ValueError):
                canvas.group(**options)
        with self.assertRaises(TypeError):
            canvas.group(shadow=True)
        with self.assertRaises(ValueError):
            Shadow((1, 2), -1, "#123456")
        with self.assertRaises(ValueError):
            Shadow((1, 2), 1, INK)
        with self.assertRaises(ValueError):
            Shadow((float("nan"), 2), 0, "#123456")

    def test_combined_paths_snapshot_both_operands(self):
        first = Path().move_to((0, 0)).line_to((3, 0)).line_to((0, 3)).close()
        second = Path().move_to((1, 1)).line_to((4, 1)).line_to((1, 4))
        with self.assertRaises(ValueError):
            first.union(second)
        with self.assertRaises(TypeError):
            first.xor(None)
        second.close()
        combined = first.difference(second)
        border = first.union(second).xor(combined).intersection(first)
        first.move_to((0, 0))
        second.move_to((1, 1))
        canvas = Canvas()
        with canvas.clip(border):
            canvas.path(combined, stroke=INK)
        clip, = canvas.shapes
        self.assertEqual(clip.commands.op, "intersection")
        self.assertEqual(clip.commands.left.op, "xor")
        self.assertEqual(clip.commands.left.left.op, "union")
        self.assertEqual(clip.children[0].commands.op, "difference")
        self.assertEqual((len(combined.left), len(combined.right)), (4, 4))
        with self.assertRaises(AttributeError):
            combined.left = ()


if __name__ == "__main__":
    unittest.main()
