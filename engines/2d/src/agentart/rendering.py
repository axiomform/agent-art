"""Rasterize ordered drawing operations on a transparent Skia CPU surface."""

from bisect import bisect_left, bisect_right
from itertools import pairwise
from math import isclose

import numpy as np
from PIL import Image
import skia

from .drawing import Canvas, Clip, Disc, Ellipse, PathShape, Polygon, Rectangle, Transform
from .paints import LinearGradient, RadialGradient
from ._pixels import to_image


SAMPLING = 4
PIXEL_FORMAT = "rgba_f16"

_CAPS = {"butt": skia.Paint.kButt_Cap, "round": skia.Paint.kRound_Cap,
         "square": skia.Paint.kSquare_Cap}
_JOINS = {"miter": skia.Paint.kMiter_Join, "round": skia.Paint.kRound_Join,
          "bevel": skia.Paint.kBevel_Join}


def _path(commands):
    path = skia.Path()
    path.setFillType(skia.PathFillType.kEvenOdd)
    verbs = {"M": path.moveTo, "L": path.lineTo, "Q": path.quadTo,
             "C": path.cubicTo, "Z": path.close}
    for verb, points in commands:
        verbs[verb](*points)
    return path


def _outline(shape):
    if isinstance(shape, PathShape):
        return _path(shape.commands)
    if isinstance(shape, Rectangle):
        bounds = skia.Rect.MakeXYWH(*shape.origin, shape.width, shape.height)
        return skia.Path.RRect(bounds, shape.radius, shape.radius)
    if isinstance(shape, Ellipse):
        x, y = shape.center
        return skia.Path.Oval(skia.Rect.MakeLTRB(x - shape.rx, y - shape.ry, x + shape.rx, y + shape.ry))
    if isinstance(shape, Polygon):
        return skia.Path.Polygon(shape.points, True, skia.PathFillType.kEvenOdd)
    raise TypeError(f"Unknown drawing operation {type(shape).__name__}")


def _visible(color):
    if isinstance(color, (LinearGradient, RadialGradient)):
        return any(rgba[3] for _, rgba in color.stops)
    return color is not None and color[3] != 0


def _argb(rgba):
    r, g, b, a = rgba
    return skia.ColorSetARGB(a, r, g, b)


def _shader(gradient):
    colors = [_argb(color) for _, color in gradient.stops]
    offsets = [offset for offset, _ in gradient.stops]
    # Keep the hue of a translucent fade independent of RGB at zero alpha.
    flags = int(skia.GradientShader.kInterpolateColorsInPremul_Flag)
    if isinstance(gradient, LinearGradient):
        return skia.GradientShader.MakeLinear([gradient.start, gradient.end], colors, offsets, flags=flags)
    return skia.GradientShader.MakeRadial(gradient.center, gradient.radius, colors, offsets, flags=flags)


def _paint(color, stroke=None):
    paint = skia.Paint(AntiAlias=True)
    if isinstance(color, (LinearGradient, RadialGradient)):
        paint.setShader(_shader(color))
    else:
        paint.setColor4f(skia.Color4f(*(channel / 255 for channel in color)))
    if stroke:
        paint.setStyle(skia.Paint.kStroke_Style)
        paint.setStrokeWidth(stroke.width)
        paint.setStrokeCap(_CAPS[stroke.cap])
        paint.setStrokeJoin(_JOINS[stroke.join])
        paint.setStrokeMiter(4)
    return paint


def _split_edges(points, vertices):
    # Skia rounds edge slopes during scan conversion. At a T-junction both
    # sides must use the same segments, even when the joint is fractional.
    vertices = sorted(vertices)
    result = []
    for start, end in pairwise((*points, points[0])):
        result.append(start)
        x, y = start
        dx, dy = end[0] - x, end[1] - y
        low, high = sorted((start, end))
        # Tuple order gives an open interval even on a vertical edge.
        first = bisect_right(vertices, low)
        last = bisect_left(vertices, high, first)
        candidates = vertices[first:last]
        if start > end:
            candidates.reverse()
        for u, v in candidates:
            if isclose((u - x) * dy, (v - y) * dx, rel_tol=1e-12):
                result.append((u, v))
    return result


def _polygons(shapes):
    bounds = {}
    for i, shape in enumerate(shapes):
        if isinstance(shape, Polygon) and _visible(shape.fill):
            xs, ys = zip(*shape.points)
            bounds[i] = min(xs), min(ys), max(xs), max(ys)

    # Bounds narrow the search for joints. An overlapping background alone
    # must not turn off antialiasing on an unrelated thin foreground shape.
    paths = {}
    owner = {}
    adjoining = set()
    for i, (left, bottom, right, top) in bounds.items():
        vertices = {point for j, (x0, y0, x1, y1) in bounds.items()
                    if j != i and x0 <= right and x1 >= left and y0 <= top and y1 >= bottom
                    for point in shapes[j].points}
        points = shapes[i].points
        if vertices:
            points = _split_edges(points, vertices)
            for a, b in pairwise((*points, points[0])):
                if a == b:
                    continue
                edge = (a, b) if a < b else (b, a)
                other = owner.setdefault(edge, i)
                if other != i:
                    adjoining.update((i, other))
        paths[i] = skia.Path.Polygon(points, True, skia.PathFillType.kEvenOdd)
    return paths, adjoining


def _surface(width):
    pixels = np.zeros((width, width, 4), dtype=np.float16)
    info = skia.ImageInfo.Make(width, width, skia.kRGBA_F16_ColorType,
                               skia.kPremul_AlphaType, skia.ColorSpace.MakeSRGB())
    surface = skia.Surface.MakeRasterDirect(info, pixels)
    if surface is None:
        raise RuntimeError("Cannot create the 2D CPU surface")
    return pixels, surface


def _draw_scope(target, scope):
    saved = target.save()
    try:
        if isinstance(scope, Transform):
            target.translate(*scope.translate)
            target.rotate(scope.rotate)
            target.scale(*scope.scale)
        elif isinstance(scope, Clip):
            target.clipPath(_path(scope.commands), doAntiAlias=True)
        _draw(target, scope.children)
    finally:
        target.restoreToCount(saved)


def _draw(target, shapes, *, transparent=False):
    paths, adjoining = _polygons(shapes)
    for i, shape in enumerate(shapes):
        if isinstance(shape, (Transform, Clip)):
            _draw_scope(target, shape)
            continue
        fill, stroke = shape.fill, shape.stroke
        visible_fill = _visible(fill)
        visible_stroke = stroke and _visible(stroke.color)
        if not visible_fill and not visible_stroke:
            continue
        disc = isinstance(shape, Disc)
        path = paths.get(i)
        if not disc and path is None:
            path = _outline(shape)
        if visible_fill:
            paint = _paint(fill)
            if disc:
                # The first disc covers transparent black.
                if transparent and i == 0:
                    paint.setBlendMode(skia.BlendMode.kSrc)
                target.drawCircle(*shape.center, shape.radius, paint)
            else:
                paint.setAntiAlias(i not in adjoining)
                target.drawPath(path, paint)
        if visible_stroke:
            paint = _paint(stroke.color, stroke)
            if disc:
                target.drawCircle(*shape.center, shape.radius, paint)
            else:
                # T-junctions affect fill coverage only. Keep original joins.
                target.drawPath(_outline(shape) if i in paths else path, paint)


def _rasterize(canvas, width):
    pixels, surface = _surface(width)
    target = surface.getCanvas()
    scale = width / canvas.size
    target.translate(0, width)
    target.scale(scale, -scale)
    _draw(target, canvas.shapes, transparent=True)
    return pixels


def render(canvas: Canvas, size: int) -> Image.Image:
    """Return a standalone straight-alpha RGBA8 image."""
    if not 1 <= size <= 1024:
        raise ValueError("Expected an output size between 1 and 1024 pixels")
    return to_image(_rasterize(canvas, size * SAMPLING), SAMPLING)
