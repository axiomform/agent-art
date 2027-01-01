"""Contour construction and immutable combinations in local coordinates."""

from __future__ import annotations

from dataclasses import dataclass

from ._values import Point, _point


Command = tuple[str, tuple[Point, ...]]


class _PathOps:
    def _combine(self, op, other):
        return BooleanPath(op, _commands(self, filled=True), _commands(other, filled=True))

    def union(self, other):
        return self._combine("union", other)

    def intersection(self, other):
        return self._combine("intersection", other)

    def difference(self, other):
        return self._combine("difference", other)

    def xor(self, other):
        return self._combine("xor", other)


@dataclass(frozen=True)
class BooleanPath(_PathOps):
    op: str
    left: Commands
    right: Commands


Commands = tuple[Command, ...] | BooleanPath


def _commands(path, *, filled):
    if isinstance(path, BooleanPath):
        return path
    if not isinstance(path, Path):
        raise TypeError("Expected a Path or a boolean combination of paths")
    return path._snapshot(filled=filled)


class Path(_PathOps):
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
