"""A pendant cut from moonlit glass."""

from agentart.drawing import Canvas


def build():
    canvas = Canvas()
    top, tip = (56, 93), (42, 7)
    left, right = (22, 55), (78, 45)
    crown, base = (47, 64), (53, 36)

    def facet(color, *points):
        canvas.polygon(points, fill=color)

    canvas.disc((50, 50), 43, fill="#53B7FF18")
    canvas.disc((50, 50), 37, fill="#2AC6FF22")
    facet("#CAFCFF", left, top, crown)
    facet("#4DD4FE", crown, top, right)
    facet("#15A2F7", left, crown, base)
    facet("#0972DA", crown, right, base)
    facet("#2054CD", left, base, tip)
    facet("#352A91", right, tip, base)
    facet("#FFFFFF", left, crown, (48, 62))
    facet("#9DEBFF", crown, right, (48, 62))
    facet("#67F6FF", tip, left, (25, 54))
    facet("#46A4FF", tip, (74, 44), right)
    facet("#B8F6FF", top, (71, 54), right)

    for x, y, r in [(23, 80, 6), (78, 23, 8), (88, 33, 3)]:
        d = r / 4
        facet("#FFEBAD", (x, y + r), (x + d, y + d), (x + r, y), (x + d, y - d),
              (x, y - r), (x - d, y - d), (x - r, y), (x - d, y + d))
    return canvas
