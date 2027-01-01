"""A sunlit brass key with a pierced bow and a turquoise cabochon."""

from agentart.drawing import Canvas, Path, Stroke


def build():
    canvas = Canvas()
    ink, gold, light = "#502238", "#FFAF36", "#FFF5AE"
    border = Stroke(ink, width=3, join="round")
    shine = Stroke(light, width=2.5, cap="round", join="round")

    # The shaft and both teeth have one continuous outline.
    canvas.polygon([
        (7, 14), (53, 60), (60, 53), (37, 30), (43, 24), (37, 18),
        (31, 24), (26, 19), (32, 13), (26, 7), (20, 13), (14, 7),
    ], fill=gold, stroke=border)
    canvas.line((11, 14), (43, 46), stroke=shine)
    copper = Stroke("#BC4D23", width=2)
    canvas.line((14, 11), (45, 42), stroke=copper)
    for x, y in [(26, 11), (37, 22)]:
        canvas.polyline([(x - 4, y + 4), (x, y), (x + 2, y + 2)], stroke=copper)

    # Close the outer contour before moving to the hole. Both use the same fill.
    bow = (Path().move_to((51, 53))
           .cubic_to((40, 57), (41, 74), (54, 77))
           .cubic_to((53, 92), (72, 99), (81, 86))
           .cubic_to((95, 88), (100, 67), (85, 61))
           .cubic_to((87, 46), (66, 39), (59, 51))
           .quad_to((54, 48), (51, 53)).close())
    hole_radius = 11
    bow.move_to((70, 70 + hole_radius)).line_to((70 - hole_radius, 70))
    bow.line_to((70, 70 - hole_radius)).line_to((70 + hole_radius, 70)).close()
    canvas.path(bow, fill=gold, stroke=border)
    canvas.path(Path().move_to((48, 63))
                .quad_to((47, 72), (58, 74))
                .quad_to((56, 87), (69, 89)), stroke=shine)
    canvas.path(Path().move_to((64, 52))
                .quad_to((74, 43), (82, 58)),
                stroke=Stroke("#C85026", width=3, cap="round"))
    span = hole_radius - 1
    canvas.polyline([(70 - span, 65), (70, 65 - span), (70 + span, 65)], stroke=shine)
    canvas.polygon([(85, 82), (86, 77), (90, 76), (86, 75),
                    (85, 70), (84, 75), (80, 76), (84, 77)], fill=light)

    # A rounded setting covers the joint between the bow and shaft.
    canvas.rect((39, 39), 18, 18, radius=5, fill="#FFE275", stroke=border)
    canvas.ellipse((48, 48), 5, 6, fill="#008BA4", stroke=Stroke(ink, width=2))
    canvas.ellipse((47, 50), 2.8, 2.2, fill="#77FFEA")
    return canvas
