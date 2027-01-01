"""Rasterize ordered drawing operations on a transparent Skia CPU surface."""

from itertools import pairwise
from math import isclose

import numpy as np
from PIL import Image
import skia

from .drawing import Canvas, Disc, Polygon
from ._pixels import to_image


SAMPLING = 4
PIXEL_FORMAT = "rgba_f16"


def _split_edges(points, vertices):
    # Skia rounds edge slopes during scan conversion. At a T-junction both
    # sides must use the same segments, even when the joint is fractional.
    result = []
    for start, end in pairwise((*points, points[0])):
        result.append(start)
        x, y = start
        dx, dy = end[0] - x, end[1] - y
        low, high = sorted((start, end))
        joints = [(u, v) for u, v in vertices if low < (u, v) < high
                  and isclose((u - x) * dy, (v - y) * dx, rel_tol=1e-12)]
        result.extend(sorted(joints, reverse=start > end))
    return result


def _polygons(shapes):
    bounds = {}
    for i, shape in enumerate(shapes):
        if isinstance(shape, Polygon) and shape.fill[3]:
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


def _rasterize(canvas, width):
    pixels, surface = _surface(width)
    target = surface.getCanvas()
    scale = width / canvas.size
    target.translate(0, width)
    target.scale(scale, -scale)

    paths, adjoining = _polygons(canvas.shapes)
    paint = skia.Paint(BlendMode=skia.BlendMode.kSrcOver)
    for i, shape in enumerate(canvas.shapes):
        if not shape.fill[3]:
            continue
        paint.setColor4f(skia.Color4f(*(channel / 255 for channel in shape.fill)))
        if isinstance(shape, Disc):
            paint.setAntiAlias(True)
            target.drawCircle(*shape.center, shape.radius, paint)
        elif isinstance(shape, Polygon):
            paint.setAntiAlias(i not in adjoining)
            target.drawPath(paths[i], paint)
        else:
            raise TypeError(f"Unknown drawing operation {type(shape).__name__}")
    return pixels


def render(canvas: Canvas, size: int) -> Image.Image:
    """Return a standalone straight-alpha RGBA8 image."""
    if not 1 <= size <= 1024:
        raise ValueError("Expected an output size between 1 and 1024 pixels")
    return to_image(_rasterize(canvas, size * SAMPLING), SAMPLING)
