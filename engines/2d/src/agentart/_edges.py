"""Match visible polygon fills in one local coordinate system."""

from bisect import bisect_left, bisect_right
from itertools import pairwise
from math import isclose

import skia

from .drawing import Polygon
from .paints import _visible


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
