"""A square design space. Record shapes in paint order without choosing an output size."""

from dataclasses import dataclass
import math
import re


Point = tuple[float, float]
Color = tuple[int, int, int, int]
Command = tuple[str, tuple[Point, ...]]


def _number(value):
    if isinstance(value, (float, int)) and not isinstance(value, bool):
        try:
            if math.isfinite(value):
                return float(value)
        except OverflowError:
            pass
    raise ValueError(f"Expected a finite number, got {value!r}")


def _positive(value):
    value = _number(value)
    if value <= 0:
        raise ValueError(f"Expected a positive length, got {value!r}")
    return value


def _point(point):
    try:
        x, y = point
    except (TypeError, ValueError) as exc:
        raise ValueError(f"Expected a coordinate pair, got {point!r}") from exc
    return _number(x), _number(y)


def _color(fill):
    if not isinstance(fill, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}([a-fA-F0-9]{2})?", fill):
        raise ValueError(f"Expected #RRGGBB or #RRGGBBAA, got {fill!r}")
    return tuple(bytes.fromhex(fill[1:] if len(fill) == 9 else fill[1:] + "ff"))


@dataclass(frozen=True)
class Stroke:
    """A centered, solid stroke in design units."""

    color: Color
    width: float
    cap: str
    join: str

    def __init__(self, color, width, *, cap="butt", join="miter"):
        if cap not in ("butt", "round", "square"):
            raise ValueError(f"Expected a butt, round or square cap, got {cap!r}")
        if join not in ("miter", "round", "bevel"):
            raise ValueError(f"Expected a miter, round or bevel join, got {join!r}")
        object.__setattr__(self, "color", _color(color))
        object.__setattr__(self, "width", _positive(width))
        object.__setattr__(self, "cap", cap)
        object.__setattr__(self, "join", join)


def _style(fill, stroke):
    if fill is None and stroke is None:
        raise ValueError("A shape needs a fill or stroke")
    if stroke is not None and not isinstance(stroke, Stroke):
        raise TypeError("Expected a Stroke")
    return None if fill is None else _color(fill), stroke


@dataclass(frozen=True)
class Polygon:
    points: tuple[Point, ...]
    fill: Color | None
    stroke: Stroke | None = None


@dataclass(frozen=True)
class Disc:
    center: Point
    radius: float
    fill: Color | None
    stroke: Stroke | None = None


@dataclass(frozen=True)
class Rectangle:
    origin: Point
    width: float
    height: float
    radius: float
    fill: Color | None
    stroke: Stroke | None


@dataclass(frozen=True)
class Ellipse:
    center: Point
    rx: float
    ry: float
    fill: Color | None
    stroke: Stroke | None


@dataclass(frozen=True)
class PathShape:
    commands: tuple[Command, ...]
    fill: Color | None
    stroke: Stroke | None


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
        self.shapes: list[Polygon | Disc | Rectangle | Ellipse | PathShape] = []

    def polygon(self, points, *, fill=None, stroke=None):
        vertices = tuple(map(_point, points))
        if len(vertices) < 3:
            raise ValueError("A polygon needs at least three points")
        self.shapes.append(Polygon(vertices, *_style(fill, stroke)))

    def disc(self, center, radius, *, fill=None, stroke=None):
        self.shapes.append(Disc(_point(center), _positive(radius), *_style(fill, stroke)))

    def rect(self, origin, width, height, *, radius=0, fill=None, stroke=None):
        width, height, radius = _positive(width), _positive(height), _number(radius)
        if not 0 <= radius <= min(width, height) / 2:
            raise ValueError("A corner radius must be between zero and half the shorter side")
        self.shapes.append(Rectangle(_point(origin), width, height, radius, *_style(fill, stroke)))

    def ellipse(self, center, rx, ry, *, fill=None, stroke=None):
        self.shapes.append(Ellipse(_point(center), _positive(rx), _positive(ry), *_style(fill, stroke)))

    def path(self, path, *, fill=None, stroke=None):
        if not isinstance(path, Path):
            raise TypeError("Expected a Path")
        commands = path._snapshot(filled=fill is not None)
        self.shapes.append(PathShape(commands, *_style(fill, stroke)))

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
