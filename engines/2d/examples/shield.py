"""A bronze shield with a moon inlay, enamel glaze and polished rivets."""

from agentart.drawing import Canvas, LinearGradient, Path, RadialGradient, Shadow, Stroke


def plate():
    # Both the rim and the inset use this outline centered on the local origin.
    return (Path().move_to((0, 44))
            .quad_to((-17, 33), (-38, 33))
            .cubic_to((-38, -8), (-33, -25), (0, -43))
            .cubic_to((33, -25), (38, -8), (38, 33))
            .quad_to((17, 33), (0, 44)).close())


def roundel(x, y):
    return (Path().move_to((x, y + 19))
            .cubic_to((x - 25, y + 19), (x - 25, y - 19), (x, y - 19))
            .cubic_to((x + 25, y - 19), (x + 25, y + 19), (x, y + 19)).close())


def build():
    canvas = Canvas()
    ink = "#1C1641"
    bronze = LinearGradient((-29, 32), (22, -25), [
        (0, "#FFECB7"), (.25, "#FAA635"), (.43, "#B54924"),
        (.64, "#FFDA76"), (1, "#D36A29"),
    ])
    enamel = RadialGradient((-13, 23), 58, [(0, "#138DDD"), (.62, "#2E3898"), (1, ink)])
    with canvas.transform(translate=(50, 50)):
        with canvas.group(shadow=Shadow((0, -1.25), .85, "#130C40A0")):
            canvas.path(plate(), fill=bronze, stroke=Stroke(ink, 3, join="round"))
        with canvas.transform(scale=.82):
            canvas.path(plate(), stroke=Stroke("#FFE997", 1.5, join="round"))
        with canvas.transform(scale=.76):
            canvas.path(plate(), fill=enamel, stroke=Stroke(ink, 3, join="round"))

        moon = roundel(0, 4).difference(roundel(9, 11))
        star = [(10, 21), (12, 13), (19, 11), (12, 9),
                (10, 1), (8, 9), (1, 11), (8, 13)]
        with canvas.group(blend="screen", opacity=.7, blur=3):
            canvas.path(moon, fill="#36C7FF")
            canvas.polygon(star, fill="#FFAD32")
        canvas.path(moon, fill="#C4FAFF")
        canvas.polygon(star, fill="#FFDB62")
        for x, y in [(-17, 20), (19, 18), (-1, -21)]:
            canvas.disc((x, y), 1.5, fill="#FFDE78")

    # The mask fades the reflection across the enamel without changing the rim.
    glaze = Canvas()
    with glaze.transform(translate=(50, 50), scale=.72):
        fade = LinearGradient((0, 38), (0, -28), [(0, "#FFFFFF80"), (1, "#FFFFFF00")])
        glaze.path(plate(), fill=fade)
    with canvas.mask(glaze):
        canvas.polygon([(0, 0), (11, 0), (75, 100), (50, 100)], fill="#B9FDFF")

    rivet = Canvas()
    polish = RadialGradient((-1, 1), 4, [(0, "#FFFFD2"), (1, "#B14617")])
    rivet.disc((0, 0), 2.5, fill=polish, stroke=Stroke("#67332A", 1))
    for center in [(17, 78), (83, 78), (50, 86), (50, 14), (20, 44), (80, 44)]:
        with canvas.transform(translate=center):
            canvas.draw(rivet)
    return canvas
