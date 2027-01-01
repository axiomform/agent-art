"""A square design space. Record shapes in paint order without choosing an output size."""

from __future__ import annotations

from contextlib import contextmanager
from dataclasses import dataclass

from ._values import Point, _number, _point, _positive
from .paints import LinearGradient, Paint, RadialGradient, Shadow, Stroke, _blur, _style
from .paths import BooleanPath, Commands, Path, _commands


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
    commands: Commands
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
    commands: Commands
    children: tuple[Operation, ...]


@dataclass(frozen=True)
class Group:
    opacity: float
    blend: str
    blur: float
    shadow: Shadow | None
    children: tuple[Operation, ...]


@dataclass(frozen=True)
class Mask:
    source: tuple[Operation, ...]
    children: tuple[Operation, ...]


Scope = Transform | Clip | Group | Mask
Operation = Polygon | Disc | Rectangle | Ellipse | PathShape | Scope


def _count(operations):
    return sum(_count(op.children) if isinstance(op, Scope) else 1 for op in operations)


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
        return self._scope(Clip, _commands(path, filled=True))

    def group(self, *, opacity=1, blend="normal", blur=0, shadow=None):
        """Composite children as a single isolated layer."""
        opacity = _number(opacity)
        if not 0 <= opacity <= 1:
            raise ValueError("Group opacity must be between 0 and 1")
        if blend not in ("normal", "multiply", "screen", "overlay", "darken", "lighten", "plus"):
            raise ValueError(f"Unknown group blend mode {blend!r}")
        if shadow is not None and not isinstance(shadow, Shadow):
            raise TypeError("Expected a Shadow")
        return self._scope(Group, opacity, blend, _blur(blur), shadow)

    def _source(self, source):
        if not isinstance(source, Canvas):
            raise TypeError("Expected a source Canvas")
        if source is self or source._stack:
            raise ValueError("Use a different canvas with no open scopes as the source")
        return tuple(source.shapes)

    def mask(self, source):
        """Restrict the enclosed layer to the alpha of another canvas."""
        return self._scope(Mask, self._source(source))

    def draw(self, source):
        """Replay a snapshot of another canvas in the current local coordinates."""
        self._target.extend(self._source(source))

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
        commands = _commands(path, filled=fill is not None)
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
