"""Measure the first render and PNG encode in a fresh 2D interpreter."""

import argparse
from io import BytesIO
import json
import math
from pathlib import Path
import runpy
import sys
from time import perf_counter_ns


ENGINE = Path(__file__).resolve().parents[1]
EXAMPLES = ("crystal", "feather", "key", "magic_circle", "potion", "flame", "shield")
CASES = (*EXAMPLES, "solid", "linear", "radial", "isolated-discs", "overlapping-discs",
         "isolated-polygons", "overlapping-polygons")
SIZES = (43, 256, 1024)


def recipe(case):
    from agentart.drawing import Canvas, LinearGradient, RadialGradient

    if case in EXAMPLES:
        source = ENGINE / f"examples/{case}.py"
        sys.path.insert(1, str(source.parent))
        sys.argv = [str(source)]
        return runpy.run_path(str(source))["build"]()

    canvas = Canvas()
    if case in ("solid", "linear", "radial"):
        # Hold area and geometry fixed to expose shader and reduction costs.
        stops = [(0, "#70F5EE"), (.5, "#1788FFCC"), (1, "#4620DA44")]
        fill = stops[0][1]
        if case == "linear":
            fill = LinearGradient((0, 0), (100, 100), stops)
        elif case == "radial":
            fill = RadialGradient((50, 50), 71, stops)
        canvas.rect((0, 0), 100, 100, fill=fill)
        return canvas

    # Move the same shapes closer together without changing their areas.
    discs = case.endswith("discs")
    for k in range(256 if discs else 32):
        x, y = (k % 16) * 6 + 5, (k // 16) * 6 + 5
        if case.startswith("overlapping"):
            x, y = 50 + .01 * (x - 50), 50 + .01 * (y - 50)
        if discs:
            canvas.disc((x, y), 2.8, fill="#D1658524")
        else:
            angles = (math.tau * i / 64 for i in range(64))
            canvas.polygon([(x + 2.8 * math.cos(a), y + 2.8 * math.sin(a)) for a in angles],
                           fill="#C898DD40")
    return canvas


def peak_mib():
    import ctypes as ct

    class ProcessMemoryCounters(ct.Structure):
        _fields_ = [("cb", ct.c_ulong), ("page_faults", ct.c_ulong),
                    ("peak_working_set", ct.c_size_t), ("remaining", ct.c_size_t * 7)]

    kernel = ct.WinDLL("kernel32", use_last_error=True)
    info = ProcessMemoryCounters()
    current_process = ct.c_void_p(-1)
    if not kernel.K32GetProcessMemoryInfo(current_process, ct.byref(info), ct.sizeof(info)):
        raise ct.WinError(ct.get_last_error())
    return info.peak_working_set / 2**20


def sample(case, size, launched):
    # Match run.py's source path and import order before timing the recipe.
    runpy.run_path(str(ENGINE / "scripts/run.py"))
    from PIL import Image
    from agentart import drawing, rendering, _pixels

    startup = perf_counter_ns() - launched
    stages = {}

    def measure(module, name):
        original = getattr(module, name)
        stages[name] = 0

        def timed(*args, **kwargs):
            start = perf_counter_ns()
            result = original(*args, **kwargs)
            stages[name] += perf_counter_ns() - start
            return result

        setattr(module, name, timed)

    # Instrument just this worker. Accumulate both pixel stages across strips.
    for name in ("_surface", "_polygons", "_rasterize"):
        measure(rendering, name)
    for name in ("_downsample", "_to_rgba8"):
        measure(_pixels, name)

    start = perf_counter_ns()
    canvas = recipe(case)
    built = perf_counter_ns()
    image = rendering.render(canvas, size)
    rendered = perf_counter_ns()
    image.save(BytesIO(), format="PNG")
    encoded = perf_counter_ns()
    draw = stages["_rasterize"] - stages["_surface"] - stages["_polygons"]
    return dict(startup_ms=startup / 1e6, recipe_ms=(built - start) / 1e6,
                surface_ms=stages["_surface"] / 1e6, polygons_ms=stages["_polygons"] / 1e6,
                draw_ms=draw / 1e6, downsample_ms=stages["_downsample"] / 1e6,
                alpha_ms=stages["_to_rgba8"] / 1e6, render_ms=(rendered - built) / 1e6,
                png_ms=(encoded - rendered) / 1e6, peak_mib=peak_mib())


def main():
    from statistics import median
    import subprocess

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--runs", type=int, default=5)
    parser.add_argument("--cases", nargs="+", choices=CASES, default=CASES)
    parser.add_argument("--sizes", type=int, nargs="+", choices=SIZES, default=SIZES)
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args()
    if args.runs < 1:
        parser.error("--runs must be positive")

    rows = []
    for case in args.cases:
        for size in args.sizes:
            command = [sys.executable, "-I", "-B", "-X", "utf8", __file__, "--sample", case, str(size)]
            # Windows perf_counter_ns shares the same clock across processes.
            runs = [json.loads(subprocess.check_output([*command, str(perf_counter_ns())]))
                    for _ in range(args.runs)]
            values = {key: median(run[key] for run in runs) for key in runs[0]}
            if not args.json:
                if not rows:
                    print(f"Median of {args.runs} fresh processes. Times in ms, peak working set in MiB.")
                    print(f"{'case':20} {'px':>4}", *(f"{key.removesuffix('_ms'):>10}" for key in values))
                print(f"{case:20} {size:4}", *(f"{value:10.3f}" for value in values.values()), flush=True)
            rows.append(dict(case=case, size=size, **values))
    if args.json:
        print(json.dumps(dict(runs=args.runs, medians=rows), indent=2))


if __name__ == "__main__":
    if sys.argv[1:2] == ["--sample"]:
        print(json.dumps(sample(sys.argv[2], int(sys.argv[3]), int(sys.argv[4]))))
    else:
        main()
