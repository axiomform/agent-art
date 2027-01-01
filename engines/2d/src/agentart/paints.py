"""Immutable colors, gradients and strokes in local design coordinates."""

from dataclasses import dataclass
import re

from ._values import Point, _number, _point, _positive


Color = tuple[int, int, int, int]
Stops = tuple[tuple[float, Color], ...]


def _color(fill):
    if not isinstance(fill, str) or not re.fullmatch(r"#[a-fA-F0-9]{6}([a-fA-F0-9]{2})?", fill):
        raise ValueError(f"Expected #RRGGBB or #RRGGBBAA, got {fill!r}")
    return tuple(bytes.fromhex(fill[1:] if len(fill) == 9 else fill[1:] + "ff"))


def _stops(stops):
    try:
        pairs = iter(stops)
    except TypeError as exc:
        raise ValueError("Expected an iterable of gradient stops") from exc
    result = []
    for pair in pairs:
        try:
            position, color = pair
        except (TypeError, ValueError) as exc:
            raise ValueError(f"Expected a (position, color) stop, got {pair!r}") from exc
        position = _number(position)
        if result and position <= result[-1][0]:
            raise ValueError("Gradient positions must be strictly increasing")
        result.append((position, _color(color)))
    if len(result) < 2 or result[0][0] != 0 or result[-1][0] != 1:
        raise ValueError("Gradient positions must start at 0 and end at 1")
    return tuple(result)


@dataclass(frozen=True)
class LinearGradient:
    start: Point
    end: Point
    stops: Stops

    def __init__(self, start, end, stops):
        start, end = _point(start), _point(end)
        if start == end:
            raise ValueError("A linear gradient needs distinct start and end points")
        object.__setattr__(self, "start", start)
        object.__setattr__(self, "end", end)
        object.__setattr__(self, "stops", _stops(stops))


@dataclass(frozen=True)
class RadialGradient:
    center: Point
    radius: float
    stops: Stops

    def __init__(self, center, radius, stops):
        object.__setattr__(self, "center", _point(center))
        object.__setattr__(self, "radius", _positive(radius))
        object.__setattr__(self, "stops", _stops(stops))


Paint = Color | LinearGradient | RadialGradient


def _visible(color):
    if isinstance(color, (LinearGradient, RadialGradient)):
        return any(rgba[3] for _, rgba in color.stops)
    return color is not None and color[3] != 0


def _paint(value):
    if isinstance(value, (LinearGradient, RadialGradient)):
        return value
    return _color(value)


@dataclass(frozen=True)
class Stroke:
    """A centered stroke in design units."""

    color: Paint
    width: float
    cap: str
    join: str

    def __init__(self, color, width, *, cap="butt", join="miter"):
        if cap not in ("butt", "round", "square"):
            raise ValueError(f"Expected a butt, round or square cap, got {cap!r}")
        if join not in ("miter", "round", "bevel"):
            raise ValueError(f"Expected a miter, round or bevel join, got {join!r}")
        object.__setattr__(self, "color", _paint(color))
        object.__setattr__(self, "width", _positive(width))
        object.__setattr__(self, "cap", cap)
        object.__setattr__(self, "join", join)


def _blur(value):
    sigma = _number(value)
    if sigma < 0:
        raise ValueError("Blur must be nonnegative")
    return sigma


@dataclass(frozen=True)
class Shadow:
    """A solid color cast from group alpha at a local offset and blur sigma."""

    offset: Point
    blur: float
    color: Color

    def __init__(self, offset, blur, color):
        object.__setattr__(self, "offset", _point(offset))
        object.__setattr__(self, "blur", _blur(blur))
        object.__setattr__(self, "color", _color(color))


def _style(fill, stroke):
    if fill is None and stroke is None:
        raise ValueError("A shape needs a fill or stroke")
    if stroke is not None and not isinstance(stroke, Stroke):
        raise TypeError("Expected a Stroke")
    return None if fill is None else _paint(fill), stroke
