"""Finite design coordinates and lengths shared by geometry and paints."""

import math


Point = tuple[float, float]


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
