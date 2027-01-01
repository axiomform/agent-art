"""A kingfisher quill with a curved shaft and split vanes."""

from agentart.drawing import Canvas, Path, Stroke


def build():
    canvas = Canvas()
    ink = "#192759"
    tip, base = (89, 93), (18, 24)

    # The two vanes share a spine. Leave slits open to the background.
    left = (Path().move_to(base)
            .quad_to((10, 33), (14, 51))
            .quad_to((15, 45), (19, 42))
            .cubic_to((15, 55), (22, 67), (35, 75))
            .quad_to((31, 69), (31, 63))
            .quad_to((36, 76), (46, 81))
            .cubic_to((60, 89), (78, 88), tip)
            .cubic_to((60, 73), (31, 49), base).close())
    right = (Path().move_to(base)
             .cubic_to((31, 49), (60, 73), tip)
             .quad_to((87, 72), (74, 57))
             .quad_to((67, 54), (59, 54))
             .line_to((70, 52))
             .quad_to((56, 35), (35, 34))
             .quad_to((41, 31), (49, 32))
             .quad_to((33, 21), base).close())
    border = Stroke(ink, width=3, join="round")
    canvas.path(left, fill="#1DBFB6", stroke=border)
    canvas.path(right, fill="#3655CF", stroke=border)

    # Long highlights follow the sweep of the barbs.
    canvas.path(Path().move_to((39, 60))
                .quad_to((43, 80), (68, 84))
                .line_to((75, 85.5))
                .quad_to((56, 76), (39, 60)).close(), fill="#8BFDDD")
    canvas.path(Path().move_to((47, 56))
                .quad_to((70, 73), (85, 87))
                .quad_to((75, 58), (47, 56)).close(), fill="#14CEE6")
    canvas.path(Path().move_to((29, 36))
                .quad_to((40, 50), (60, 49))
                .quad_to((50, 40), (29, 36)).close(), fill="#2698FF")
    for start, bend, end in [
        ((22, 49), (22, 59), (28, 65)),
        ((42, 64), (46, 75), (58, 79)),
        ((65, 62), (75, 68), (79, 78)),
        ((46, 42), (51, 44), (54, 47)),
    ]:
        canvas.path(Path().move_to(start).quad_to(bend, end),
                    stroke=Stroke("#D9FFF6", width=1.8, cap="round"))

    # Taper the shaft to a point instead of changing the stroke width.
    shaft = (Path().move_to((8, 9))
             .cubic_to((22, 44), (54, 72), (78, 84))
             .cubic_to((55, 67), (29, 45), (13, 7))
             .quad_to((10, 5), (8, 9)).close())
    canvas.path(shaft, fill="#FFCF64", stroke=Stroke(ink, width=1.6, join="round"))
    canvas.line((12, 11), (18, 23), stroke=Stroke("#FFF8D7", width=1.6, cap="round"))

    # Two flecks of gold.
    for x, y, r in [(17, 78, 7), (78, 39, 9)]:
        d = r / 5
        canvas.polygon([(x, y + r), (x + d, y + d), (x + r * .7, y), (x + d, y - d),
                        (x, y - r), (x - d, y - d), (x - r * .7, y), (x - d, y + d)],
                       fill="#FFCF64")
    return canvas
