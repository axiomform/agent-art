"""Rasterize a drawing to straight-alpha RGBA pixels."""

from PIL import Image, ImageDraw

from .drawing import Canvas, Disc, Polygon


def render(canvas: Canvas, size: int) -> Image.Image:
    if not 1 <= size <= 1024:
        raise ValueError("Expected an output size between 1 and 1024 pixels")
    width = size * 4
    scale = width / canvas.size
    image = Image.new("RGBA", (width, width))

    def pixel(point):
        x, y = point
        return round(x * scale), round(width - y * scale)

    for shape in canvas.shapes:
        layer = image if shape.fill[3] == 255 else Image.new("RGBA", image.size)
        draw = ImageDraw.Draw(layer)
        if isinstance(shape, Polygon):
            draw.polygon(list(map(pixel, shape.points)), fill=shape.fill)
        elif isinstance(shape, Disc):
            x, y = pixel(shape.center)
            r = round(shape.radius * scale)
            if r:
                draw.ellipse((x - r, y - r, x + r - 1, y + r - 1), fill=shape.fill)
        else:
            raise TypeError(f"Unknown drawing operation {type(shape).__name__}")
        if layer is not image:
            image.alpha_composite(layer)

    return image.resize((size, size), Image.Resampling.BOX)
