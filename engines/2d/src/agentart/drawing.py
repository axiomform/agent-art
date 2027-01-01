"""A square design space. Record shapes in paint order without choosing an output size."""

from dataclasses import dataclass
import math
import re


def _number(value):
    if isinstance(value, bool) or not isinstance(value, (float, int)) or not math.isfinite(value):
        raise ValueError(f"Expected a finite coordinate, got {value!r}")
    return float(value)


def _positive(value):
    if _number(value) <= 0:
        raise ValueError(f"Expected a positive length, got {value!r}")
    return float(value)


def _point(point):
    x, y = point
    return _number(x), _number(y)


def _color(fill):
    if not isinstance(fill, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}([a-fA-F0-9]{2})?", fill):
        raise ValueError(f"Expected #RRGGBB or #RRGGBBAA, got {fill!r}")
    return tuple(bytes.fromhex(fill[1:] if len(fill) == 9 else fill[1:] + "ff"))


@dataclass(frozen=True)
class Polygon:
    points: tuple[tuple[float, float], ...]
    fill: tuple[int, ...]


@dataclass(frozen=True)
class Disc:
    center: tuple[float, float]
    radius: float
    fill: tuple[int, ...]


class Canvas:
    """A transparent square with its origin at bottom left and positive Y pointing up."""

    def __init__(self, size=100):
        self.size = _positive(size)
        self.shapes: list[Polygon | Disc] = []

    def polygon(self, points, *, fill):
        vertices = tuple(map(_point, points))
        if len(vertices) < 3:
            raise ValueError("A polygon needs at least three points")
        self.shapes.append(Polygon(vertices, _color(fill)))

    def disc(self, center, radius, *, fill):
        self.shapes.append(Disc(_point(center), _positive(radius), _color(fill)))
