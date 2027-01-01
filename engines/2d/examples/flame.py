"""A curling flame with translucent embers and a fading corona."""

from agentart.drawing import Canvas, LinearGradient, Path, RadialGradient, Stroke


def build():
    canvas = Canvas()
    halo = RadialGradient((50, 48), 46, [
        (0, "#FFAA40BC"), (.6, "#FF3C4150"), (1, "#FF275500"),
    ])
    canvas.disc((50, 48), 46, fill=halo)

    flame = (Path().move_to((51, 8))
             .cubic_to((24, 8), (12, 34), (25, 61))
             .quad_to((27, 49), (36, 47))
             .cubic_to((27, 64), (54, 71), (47, 95))
             .cubic_to((75, 78), (58, 61), (69, 53))
             .quad_to((75, 58), (74, 65))
             .cubic_to((93, 36), (79, 10), (51, 8)).close())
    heat = LinearGradient((38, 9), (63, 91), [
        (0, "#BE1541"), (.34, "#FF4131"), (.74, "#FF9228"), (1, "#FFE659"),
    ])
    canvas.path(flame, fill=heat)
    inner = (Path().move_to((50, 12))
             .cubic_to((34, 13), (28, 30), (32, 39))
             .quad_to((37, 33), (43, 33))
             .cubic_to((37, 51), (56, 55), (54, 72))
             .cubic_to((59, 54), (53, 51), (66, 40))
             .cubic_to((78, 29), (65, 13), (50, 12)).close())
    core = RadialGradient((50, 24), 41, [
        (0, "#FFFFEF"), (.42, "#FFF686"), (1, "#FFB123"),
    ])
    canvas.path(inner, fill=core)
    canvas.path(Path().move_to((50, 16))
                .cubic_to((34, 20), (51, 34), (51, 45))
                .cubic_to((55, 35), (70, 22), (50, 16)).close(), fill="#FFFFFFBF")
    canvas.path(Path().move_to((40, 57)).quad_to((41, 63), (47, 70)),
                stroke=Stroke("#FFD460", 2.6, cap="round"))
    canvas.disc((41, 50), 1.5, fill="#FFD460")
    for x, y, scale in [(27, 76, .85), (79, 75, .6), (13, 48, .45)]:
        with canvas.transform(translate=(x, y), rotate=-18, scale=scale):
            canvas.ellipse((0, 0), 3, 6, fill="#FFAD31E0")
    return canvas
