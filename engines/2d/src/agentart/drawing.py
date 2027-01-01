"""A square design space. Record shapes in paint order without choosing an output size."""

from __future__ import annotations

from contextlib import contextmanager
from dataclasses import dataclass

from ._values import Point, _number, _point, _positive
from .paints import LinearGradient, Paint, RadialGradient, Stroke, _style


Command = tuple[str, tuple[Point, ...]]


@dataclass(frozen=True)
class Polygon:
    points: tuple[Point, ...]
    fill: Paint | None
    stroke: Stroke | None = None


@dataclass(frozen=True)
class Disc:
    center: Point
    radius: float
    fill: Paint | None
    stroke: Stroke | None = None


@dataclass(frozen=True)
class Rectangle:
    origin: Point
    width: float
    height: float
    radius: float
    fill: Paint | None
    stroke: Stroke | None


@dataclass(frozen=True)
class Ellipse:
    center: Point
    rx: float
    ry: float
    fill: Paint | None
    stroke: Stroke | None


@dataclass(frozen=True)
class PathShape:
    commands: tuple[Command, ...]
    fill: Paint | None
    stroke: Stroke | None


@dataclass(frozen=True)
class Transform:
    translate: Point
    rotate: float
    scale: Point
    children: tuple[Operation, ...]


@dataclass(frozen=True)
class Clip:
    commands: tuple[Command, ...]
    children: tuple[Operation, ...]


Scope = Transform | Clip
Operation = Polygon | Disc | Rectangle | Ellipse | PathShape | Scope


def _count(operations):
    return sum(_count(op.children) if isinstance(op, Scope) else 1 for op in operations)


class Path:
    """Build one or more contours. A canvas snapshots the path when it is drawn."""

    def __init__(self):
        self._commands: list[Command] = []
        self._open_contours = 0

    def move_to(self, point):
        if self._commands and self._commands[-1][0] == "M":
            raise ValueError("A contour needs at least one segment before move_to")
        self._commands.append(("M", (_point(point),)))
        self._open_contours += 1
        return self

    def _segment(self, verb, *points):
        if not self._commands or self._commands[-1][0] == "Z":
            raise ValueError("Start a contour with move_to before adding a segment")
        self._commands.append((verb, tuple(map(_point, points))))
        return self

    def line_to(self, point):
        return self._segment("L", point)

    def quad_to(self, control, end):
        return self._segment("Q", control, end)

    def cubic_to(self, control1, control2, end):
        return self._segment("C", control1, control2, end)

    def close(self):
        if not self._commands or self._commands[-1][0] in ("M", "Z"):
            raise ValueError("A contour needs at least one segment before close")
        self._commands.append(("Z", ()))
        self._open_contours -= 1
        return self

    def _snapshot(self, *, filled):
        if not self._commands or self._commands[-1][0] == "M":
            raise ValueError("A path needs at least one segment per contour")
        if filled and self._open_contours:
            raise ValueError("Use close() on every contour of a filled path")
        return tuple(self._commands)


class Canvas:
    """A transparent square with its origin at bottom left and positive Y pointing up."""

    def __init__(self, size=100):
        self.size = _positive(size)
        self.shapes: list[Operation] = []
        self._stack: list[list[Operation]] = []

    @property
    def shape_count(self):
        """Count submitted shapes, including those inside completed scopes."""
        return _count(self.shapes)

    @property
    def _target(self):
        return self._stack[-1] if self._stack else self.shapes

    @contextmanager
    def _scope(self, node, *args):
        children = []
        self._stack.append(children)
        try:
            yield self
        finally:
            self._stack.pop()
        # An exception discards the entire scope, including any nested operations.
        if children:
            self._target.append(node(*args, tuple(children)))

    def transform(self, *, translate=(0, 0), rotate=0, scale=1):
        """Scale locally, rotate counterclockwise in degrees and then translate."""
        if isinstance(scale, (int, float)):
            scale = (scale, scale)
        scale = _point(scale)
        if 0 in scale:
            raise ValueError("Both scale factors must be nonzero")
        return self._scope(Transform, _point(translate), _number(rotate), scale)

    def clip(self, path):
        """Intersect the current clip with the interior of a closed path."""
        if not isinstance(path, Path):
            raise TypeError("Expected a Path")
        return self._scope(Clip, path._snapshot(filled=True))

    def polygon(self, points, *, fill=None, stroke=None):
        vertices = tuple(map(_point, points))
        if len(vertices) < 3:
            raise ValueError("A polygon needs at least three points")
        self._target.append(Polygon(vertices, *_style(fill, stroke)))

    def disc(self, center, radius, *, fill=None, stroke=None):
        self._target.append(Disc(_point(center), _positive(radius), *_style(fill, stroke)))

    def rect(self, origin, width, height, *, radius=0, fill=None, stroke=None):
        width, height, radius = _positive(width), _positive(height), _number(radius)
        if not 0 <= radius <= min(width, height) / 2:
            raise ValueError("A corner radius must be between zero and half the shorter side")
        self._target.append(Rectangle(_point(origin), width, height, radius, *_style(fill, stroke)))

    def ellipse(self, center, rx, ry, *, fill=None, stroke=None):
        self._target.append(Ellipse(_point(center), _positive(rx), _positive(ry), *_style(fill, stroke)))

    def path(self, path, *, fill=None, stroke=None):
        if not isinstance(path, Path):
            raise TypeError("Expected a Path")
        commands = path._snapshot(filled=fill is not None)
        self._target.append(PathShape(commands, *_style(fill, stroke)))

    def line(self, start, end, *, stroke):
        self.path(Path().move_to(start).line_to(end), stroke=stroke)

    def polyline(self, points, *, stroke):
        vertices = tuple(points)
        if len(vertices) < 2:
            raise ValueError("A polyline needs at least two points")
        path = Path().move_to(vertices[0])
        for point in vertices[1:]:
            path.line_to(point)
        self.path(path, stroke=stroke)
