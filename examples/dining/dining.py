"""Sunlit breakfast nook. The four recipe entries share a palette and use metres."""

from math import pi

from agentart.geometry import MeshBuilder
from agentart.materials import Surface
from agentart.model import Model
from agentart.profiles import chamfered_rectangle


def matte(*colors):
    return tuple(Surface(rgb, 0, .23) for rgb in colors)


ESPRESSO, WALNUT, TEAK, HONEY = matte((70, 42, 34), (118, 62, 41), (171, 92, 50), (206, 136, 78))
PINE, TEAL, SAGE, LEAF = matte((22, 65, 65), (29, 114, 109), (125, 164, 135), (95, 144, 67))
PEARL, LINEN, CLAY, GOLD = matte((255, 246, 210), (231, 201, 158), (196, 73, 42), (244, 161, 48))
BRASS = Surface((238, 170, 63), .62, .48)
WOODS = ESPRESSO, WALNUT, TEAK, HONEY


def table():
    mesh = MeshBuilder((*WOODS, BRASS, TEAL, LINEN, PEARL))
    mesh.stack([(0, .38), (.03, .38), (.07, .34), (.1, .19), (.15, .125), (.58, .125),
                (.64, .28), (.69, .55), (.70, .74), (.752, .76), (.77, .74)],
               [ESPRESSO, WALNUT, TEAK, BRASS, WALNUT, TEAK, WALNUT, ESPRESSO, TEAK, HONEY], sides=32)
    mesh.mount("TableTop", position=(0, .77, 0))
    # Place settings leave the middle clear for an independent lamp.
    for seat in mesh.radial(4):
        mat = seat.local((0, .77, .51))
        mat.stack([(0, .202), (.005, .202), (.008, .184)], [LINEN, TEAL], sides=24)
        mat.stack([(.008, .095), (.03, .145), (.036, .14), (.02, .092)], [LINEN, PEARL, PEARL], sides=24)
        for side in mat.mirrored():
            side.box((.167, .012, 0), (.017, .008, .19), BRASS)
        cup = mat.local((.21, 0, -.14))
        cup.stack([(0, .045), (.09, .055), (.094, .05), (.083, .048)], [PEARL, LINEN, ESPRESSO], sides=14)
        cup.torus((.055, .047, 0), .026, .008, PEARL, segments=10, sides=5)
    return Model.from_palette(mesh)


def chair():
    mesh = MeshBuilder((WALNUT, TEAK, BRASS, PINE, TEAL))
    for side in mesh.mirrored():
        for leg in side.mirrored("Z"):
            leg.loft_profile(chamfered_rectangle(), [
                ((.21, 0, .20), (.019, .019)), ((.205, .045, .195), (.021, .021)),
                ((.16, .405, .15), (.029, .029))], [BRASS, WALNUT])
        side.beam((.17, .385, -.175), (.19, .9, -.27), .046, .05, TEAK)
        side.cylinder((.19, .81, -.30), (.19, .81, -.24), .014, BRASS)
    mesh.loft_profile(chamfered_rectangle(chamfer=.28), [
        ((0, y, 0), (r, r - .02)) for y, r in
        [(.38, .219), (.423, .255), (.432, .255), (.48, .251), (.495, .227)]],
        [TEAK, PINE, TEAL, TEAL])
    # Bent plywood backrest with a contrasting upholstered insert.
    for z, width, height, depth, color in [
            (-.27, .284, .112, .026, WALNUT), (-.245, .255, .084, .012, TEAL)]:
        mesh.loft([[(width * u, .82 + height * v, z + .068 * u*u + depth * w)
                    for v, w in chamfered_rectangle(chamfer=.2)]
                   for u in (-1, -.92, -.5, 0, .5, .92, 1)], surface=color)
    return Model.from_palette(mesh)


def lamp():
    silk, light = matte((255, 147, 51), (255, 210, 107))
    mesh = MeshBuilder((PINE, TEAL, BRASS, silk, light))
    mesh.stack([(0, .105), (.022, .105), (.045, .081), (.105, .116),
                (.165, .106), (.236, .046), (.25, .046), (.49, .016)],
               [BRASS, PINE, TEAL, TEAL, TEAL, BRASS, BRASS], sides=16)
    mesh.stack([(.298, .207), (.31, .207), (.524, .114), (.538, .114)],
               [BRASS, light, BRASS], sides=24)
    for fold in mesh.radial(24):
        fold.beam((0, .31, .205), (0, .525, .113), .021, .009, silk)
    mesh.ellipsoid((0, .541, 0), (.029, .025, .029), BRASS)
    return Model.from_palette(mesh, emissive=(silk, light), diffuse_scale=.15)


SKY, SUN, MIST, PLASTER = matte((130, 203, 226), (255, 236, 158), (123, 171, 178), (255, 228, 180))
BOARDS = matte((205, 143, 92), (197, 129, 82), (220, 154, 99), (212, 145, 92))


def plant(pot, size):
    pot.stack([(0, .15*size), (.32*size, .2*size), (.36*size, .22*size),
               (.4*size, .22*size), (.4*size, .19*size)], [CLAY, HONEY, TEAK, ESPRESSO], sides=12)
    for i, stem in enumerate(pot.radial(9)):
        h = size * (1 + .24 * (i % 4))
        r = size * (.52 - .11 * (i % 4))
        stem.cylinder((0, .38*size, 0), (0, .72*h, r*.6), .014*size, PINE, sides=5)
        stem.loft_profile(chamfered_rectangle(chamfer=.42), [
            ((0, h*y, z*r), (size*w, size*d)) for y, z, w, d in
            [(.65, .52, .023, .018), (.82, .9, .128, .042), (1, 1, .015, .012)]],
            surface=(TEAL, LEAF, SAGE)[i % 3])


def window(w):
    # A shallow landscape behind the mullions, framed by gathered curtains.
    w.box((0, 1.56, .02), (2.54, 1.42, .04), SKY)
    w.cylinder((-.08, 1.96, .04), (-.08, 1.96, .05), .17, SUN, sides=24)
    for i, (heights, color) in enumerate([
            ((1.4, 1.75, 1.51, 1.68, 1.33, 1.55, 1.74), MIST),
            ((1.34, 1.23, 1.41, 1.15, 1.23, 1.44, 1.53), TEAL),
            ((1.07, 1.14, 1.11, 1.04, 1.12, 1.23, 1.25), PINE)]):
        skyline = [((j-3)*.42, y) for j, y in enumerate(heights)]
        w.local((0, 0, .055 + i*.01)).extrude([(-1.26, .86), *skyline, (1.26, .86)], .009, color)
    for x in (-1.25, -.42, .42, 1.25):
        w.box((x, 1.56, .105), (.052, 1.45, .076), PEARL)
    for y in (.86, 1.76, 2.26):
        w.box((0, y, .11), (2.55, .045, .078), PEARL)
    w.box((0, .81, .129), (2.94, .074, .27), HONEY)
    w.cylinder((-1.63, 2.38, .18), (1.63, 2.38, .18), .027, WALNUT)
    for side in w.mirrored():
        side.ellipsoid((1.65, 2.38, .18), (.06, .06, .06), BRASS)
        for i in range(5):
            side.loft_profile(chamfered_rectangle(), [
                ((1.27 + (i-2)*width, y, .18 + .055*(i % 2)), (width*.67, .045))
                for y, width in ((.48, .092), (1.23, .058), (1.31, .058), (2.39, .105))],
                [GOLD, TEAK, GOLD])


def sideboard(w):
    w.box((0, .44, .34), (2.27, .57, .49), WALNUT)
    w.box((0, .765, .34), (2.36, .08, .56), HONEY)
    for side in w.mirrored():
        for z in (.18, .51):
            side.cylinder((1.04, 0, z), (1.01, .17, z), .036, WALNUT)
    for i in range(4):
        x = (i-1.5)*.56
        w.box((x, .44, .599), (.54, .524, .044), TEAK)
        w.box((x, .44, .627), (.46, .444, .018), HONEY)
        w.cylinder((x, .54, .63), (x, .54, .67), .03, BRASS)
    plant(w.local((-.82, .805, .36)), .4)
    for i, color in enumerate((TEAL, CLAY, LINEN)):
        w.local((.74, .839 + i*.068, .35), yaw=i*.1).box((0, 0, 0), (.41, .068, .31), color)
    # A framed sunset print.
    w.box((0, 1.67, .058), (1.45, 1.13, .09), WALNUT)
    w.box((0, 1.67, .106), (1.36, 1.04, .025), PEARL)
    w.box((0, 1.67, .122), (1.185, .87, .015), LINEN)
    w.cylinder((-.14, 1.79, .13), (-.14, 1.79, .148), .224, CLAY, sides=24)
    for i, color in enumerate((SAGE, TEAL, PINE)):
        w.local((0, 1.24, .15 + .01*i)).extrude([
            (-.59, 0), (-.59, .5-.19*i), (-.22, .32-.11*i), (.34, .48-.1*i), (.59, .39-.08*i),
            (.59, 0)], .009, color)


def room():
    mesh = MeshBuilder((*WOODS, *BOARDS, SKY, SUN, MIST, PLASTER, PINE, TEAL, SAGE, LEAF,
                        PEARL, LINEN, CLAY, GOLD, BRASS))
    mesh.box((0, -.14, 0), (4.64, .18, 4.24), WALNUT)
    for i in range(21):
        ends = [-2.3] + [-2.18 + .3*(i % 4) + 1.23*j for j in range(3)] + [2.3]
        for j, (a, b) in enumerate(zip(ends, ends[1:])):
            mesh.box(((a+b)/2, -.025, (i-10)*.2), (b-a-.007, .05, .194), BOARDS[(3*i+j*j+i//2) % 4])
    back = mesh.local((0, 0, -2.1))
    side = mesh.local((-2.3, 0, 0), yaw=pi/2)
    for wall, width, paint in ((back, 4.6, PLASTER), (side, 4.2, SAGE)):
        wall.box((0, 1.3, -.07), (width, 2.6, .14), paint)
        wall.box((0, .36, .014), (width, .72, .028), TEAL)
        for x in range(1, 14):
            wall.box(((x/14-.5)*width, .36, .036), (.044, .72, .025), PINE)
        for y in (.06, .72, 2.6):
            wall.box((0, y, -.04), (width, .096, .226), WALNUT if y < .7 else HONEY)
        for end in wall.mirrored():
            end.box((width/2, 1.3, -.047), (.112, 2.6, .2), TEAK)
    window(back.local((-.31, 0, 0)))
    plant(mesh.local((1.65, 0, -1.46)), 1.04)
    sideboard(side)
    rug = mesh.local((.08, 0, .16))
    rug.stack([(0, 1.62), (.015, 1.62), (.015, 1.58), (.015, 1.55), (.015, 1.36), (.015, 1.33)],
              [WALNUT, CLAY, LINEN, TEAL, LINEN], sides=64)
    for spoke in rug.radial(36):
        spoke.local((0, .016, 1.45), yaw=pi/4).box((0, 0, 0), (.09, .002, .09), PEARL)
    return Model.from_palette(mesh, size=(64, 512), emissive=(SKY, SUN), diffuse_scale=.1)
