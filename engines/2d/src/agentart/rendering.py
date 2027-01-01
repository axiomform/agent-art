"""Rasterize ordered drawing operations on a transparent Skia CPU surface."""

import numpy as np
from PIL import Image
import skia

from .drawing import (Canvas, Clip, Disc, Ellipse, Group, Mask, PathShape,
                      Polygon, Rectangle, Scope, Transform)
from .paints import LinearGradient, RadialGradient, _visible
from .paths import BooleanPath
from ._edges import _polygons
from ._pixels import to_image


SAMPLING = 4
PIXEL_FORMAT = "rgba_f16"

_CAPS = {"butt": skia.Paint.kButt_Cap, "round": skia.Paint.kRound_Cap,
         "square": skia.Paint.kSquare_Cap}
_JOINS = {"miter": skia.Paint.kMiter_Join, "round": skia.Paint.kRound_Join,
          "bevel": skia.Paint.kBevel_Join}
_OPS = {"union": skia.kUnion_PathOp, "intersection": skia.kIntersect_PathOp,
        "difference": skia.kDifference_PathOp, "xor": skia.kXOR_PathOp}
_BLENDS = {
    "normal": skia.BlendMode.kSrcOver,
    "multiply": skia.BlendMode.kMultiply,
    "screen": skia.BlendMode.kScreen,
    "overlay": skia.BlendMode.kOverlay,
    "darken": skia.BlendMode.kDarken,
    "lighten": skia.BlendMode.kLighten,
    "plus": skia.BlendMode.kPlus,
}


def _path(commands):
    if isinstance(commands, BooleanPath):
        return skia.Op(_path(commands.left), _path(commands.right), _OPS[commands.op])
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


def _surface(width):
    pixels = np.zeros((width, width, 4), dtype=np.float16)
    info = skia.ImageInfo.Make(width, width, skia.kRGBA_F16_ColorType,
                               skia.kPremul_AlphaType, skia.ColorSpace.MakeSRGB())
    surface = skia.Surface.MakeRasterDirect(info, pixels)
    if surface is None:
        raise RuntimeError("Cannot create the 2D CPU surface")
    return pixels, surface


def _group_paint(group):
    paint = skia.Paint(BlendMode=_BLENDS[group.blend])
    paint.setAlphaf(group.opacity)
    effect = None
    if group.blur:
        effect = skia.ImageFilters.Blur(group.blur, group.blur)
    shadow = group.shadow
    if shadow and shadow.color[3]:
        effect = skia.ImageFilters.DropShadow(*shadow.offset, shadow.blur, shadow.blur,
                                              _argb(shadow.color), input=effect)
    if effect is not None:
        paint.setImageFilter(effect)
    return paint


def _layer_bounds(target, children):
    # Skia can restrict the offscreen layer and filter work to source bounds.
    # Nested transforms or effects require a different bounding calculation.
    scale = target.getTotalMatrix().getMinScale()
    if scale <= 0:
        return None
    bounds = skia.Rect.MakeEmpty()
    for shape in children:
        if isinstance(shape, Scope):
            return None
        if isinstance(shape, Disc):
            x, y = shape.center
            radius = shape.radius
            rect = skia.Rect.MakeLTRB(x - radius, y - radius, x + radius, y + radius)
        else:
            rect = _outline(shape).getBounds()
        if shape.stroke:
            stroke = _paint(shape.stroke.color, shape.stroke)
            if not stroke.canComputeFastBounds():
                return None
            rect = stroke.computeFastBounds(rect)
        bounds.join(rect)
    # Include one device sample for antialiasing and very thin strokes.
    return bounds.makeOutset(1 / scale, 1 / scale)


def _draw_scope(target, scope):
    saved = target.save()
    try:
        if isinstance(scope, Transform):
            target.translate(*scope.translate)
            target.rotate(scope.rotate)
            target.scale(*scope.scale)
        elif isinstance(scope, Clip):
            target.clipPath(_path(scope.commands), doAntiAlias=True)
        elif isinstance(scope, Group):
            if not scope.opacity:
                return
            target.saveLayer(_layer_bounds(target, scope.children), _group_paint(scope))
        elif isinstance(scope, Mask):
            target.saveLayer(_layer_bounds(target, scope.children), None)
        _draw(target, scope.children)
        if isinstance(scope, Mask):
            # Apply the entire mask once, including transparent pixels outside
            # its shapes. Only the isolated content can be erased by DstIn.
            target.saveLayer(None, skia.Paint(BlendMode=skia.BlendMode.kDstIn))
            _draw(target, scope.source)
    finally:
        target.restoreToCount(saved)


def _draw(target, shapes, *, transparent=False):
    paths, adjoining = _polygons(shapes)
    for i, shape in enumerate(shapes):
        if isinstance(shape, Scope):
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
