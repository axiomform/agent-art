"""A compass rose with a ring of mirrored, rotating petals."""

from agentart.drawing import Canvas, LinearGradient, Path, RadialGradient, Stroke


def build():
    canvas = Canvas()
    spokes = 8
    midnight, light, gold = "#1D195C", "#ACFFFD", "#FFCD61"
    sky = RadialGradient((0, 0), 40, [(0, "#08AAB7"), (.72, "#164293"), (1, midnight)])
    petal = LinearGradient((0, 13), (0, 34), [(0, "#2676FA"), (1, light)])
    edge = (Path().move_to((0, 13)).quad_to((12, 20), (0, 34))
            .quad_to((5, 21), (0, 13)).close())

    with canvas.transform(translate=(50, 50), scale=.93):
        canvas.disc((0, 0), 42, fill=sky, stroke=Stroke(gold, 2))
        canvas.disc((0, 0), 37, stroke=Stroke("#66C7FF", 1))
        for index in range(spokes):
            with canvas.transform(rotate=index * 360 / spokes):
                # Each petal uses the same local gradient, from base to tip.
                for side in (-1, 1):
                    with canvas.transform(scale=(side, 1)):
                        canvas.path(edge, fill=petal)
                canvas.polygon([(0, 48), (4, 42), (0, 36), (-4, 42)],
                               fill=gold, stroke=Stroke(midnight, 1.5))
                canvas.disc((0, 42), 1.6, fill=midnight)
                with canvas.transform(rotate=180 / spokes):
                    canvas.line((0, 14), (0, 23), stroke=Stroke(light, 1.5))
                    canvas.disc((0, 27), 2, fill=gold)
                    canvas.disc((0, 33), 1, fill=light)

        canvas.disc((0, 0), 14, fill=midnight, stroke=Stroke(gold, 2))
        canvas.polygon([(0, 12), (3, 3), (11, 0), (3, -3),
                        (0, -12), (-3, -3), (-11, 0), (-3, 3)], fill=gold)
        canvas.disc((0, 0), 3, fill="#FFFFDB")
    return canvas
