"""A blue potion whose changing waterline stays inside the glass."""

from agentart.drawing import Canvas, LinearGradient, Path, RadialGradient, Stroke


def sparkle(canvas, x, y, size, color):
    with canvas.transform(translate=(x, y), scale=size):
        canvas.path(Path().move_to((0, 1)).quad_to((.2, .2), (.8, 0))
                    .quad_to((.2, -.2), (0, -1)).quad_to((-.2, -.2), (-.8, 0))
                    .quad_to((-.2, .2), (0, 1)).close(), fill=color)


def build():
    canvas = Canvas()
    level = 43
    ink = "#172048"
    border = Stroke(ink, 3, join="round")
    sparkle(canvas, 17, 72, 8, "#E7A53D")
    sparkle(canvas, 78, 83, 6, "#29BDD4")
    canvas.disc((24, 82), 1.7, fill="#5ED3DC")

    cork = LinearGradient((38, 88), (62, 88), [(0, "#FFBE65"), (1, "#A53928")])
    canvas.rect((37, 78), 26, 16, radius=3, fill=cork, stroke=border)
    canvas.ellipse((50, 91), 11, 1.8, fill="#FFE499")
    canvas.disc((53, 86), 1.5, fill="#933849")

    bottle = (Path().move_to((38, 78)).line_to((62, 78)).line_to((62, 68))
              .cubic_to((62, 61), (84, 61), (82, 35))
              .cubic_to((78, -3), (22, -3), (18, 35))
              .cubic_to((16, 61), (38, 61), (38, 68)).close())
    glass = LinearGradient((25, 62), (72, 22), [
        (0, "#F5FFFA"), (.48, "#72DCFF"), (.8, "#535CF3"), (1, "#A9EBFC"),
    ])
    canvas.path(bottle, fill=glass, stroke=border)

    # Move the wave and its reflection together. Keep the inner wall fixed.
    wall = (Path().move_to((22, 36)).cubic_to((23, 3), (77, 3), (78, 36))
            .cubic_to((80, 69), (20, 69), (22, 36)).close())
    with canvas.clip(wall):
        with canvas.transform(translate=(0, level)):
            wave = Path().move_to((12, -5)).cubic_to((42, 20), (58, -20), (88, 6))
            liquid = LinearGradient((50, 5), (50, -30), [
                (0, "#2CEFED"), (.46, "#0971EA"), (1, "#451789"),
            ])
            canvas.path(wave.line_to((90, -60)).line_to((10, -60)).close(), fill=liquid)
            canvas.path(Path().move_to((15, -5)).cubic_to((39, 21), (61, -21), (85, 7)),
                        stroke=Stroke("#AEFFF7", 2))
        glow = RadialGradient((49, 32), 22, [(0, "#66F8FFA0"), (1, "#50ECFF00")])
        canvas.disc((49, 32), 22, fill=glow)
        sparkle(canvas, 49, 32, 12, "#FFF3B4")
        sparkle(canvas, 61, 24, 4, "#AAFFFF")
        for x, y, r in [(34, 34, 2.5), (40, 38, 1), (63, 31, 1.5), (57, 53, 2)]:
            canvas.disc((x, y), r, fill="#D8FFFC")

    canvas.path(Path().move_to((24, 47)).quad_to((27, 55), (36, 60)),
                stroke=Stroke("#FFFFFF", 3, cap="round"))
    canvas.path(Path().move_to((73, 50)).quad_to((82, 36), (72, 24)),
                stroke=Stroke("#ABE8FF99", 2, cap="round"))
    rim = LinearGradient((34, 81), (66, 81), [(0, "#BEFBFB"), (1, "#4664D0")])
    canvas.rect((33, 75), 34, 9, radius=3, fill=rim, stroke=border)
    canvas.line((37, 81), (51, 81), stroke=Stroke("#FFFFFF", 2, cap="round"))

    # A cord loops around the neck and suspends a hollow brass ring.
    cord = Path().move_to((37, 71)).quad_to((50, 68), (62, 71)).quad_to((75, 70), (84, 60))
    for color, width in [(ink, 5), ("#FFBD40", 2.5)]:
        canvas.path(cord, stroke=Stroke(color, width, cap="round"))
        canvas.disc((86, 55), 4.5, stroke=Stroke(color, width))
    canvas.disc((60, 70.5), 3, fill="#FFCC61", stroke=Stroke(ink, 1.5))
    canvas.disc((59.5, 71), 1, fill="#FFFBBD")
    return canvas
