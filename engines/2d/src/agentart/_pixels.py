"""Reduce premultiplied RGBA samples before converting to straight alpha."""

import numpy as np
from PIL import Image


def _downsample(rows, sampling):
    block = rows.sum(axis=1, dtype=np.float32)
    return sum(block[:, i::sampling] for i in range(sampling))


def _to_rgba8(total, sampling):
    rgb, alpha = total[..., :3], total[..., 3:]
    # The area factor cancels in the ratio of premultiplied RGB to alpha.
    np.divide(rgb, alpha, out=rgb, where=alpha > 0)
    rgb *= 255
    alpha *= 255 / (sampling * sampling)
    np.rint(total, out=total)
    np.clip(total, 0, 255, out=total)
    total[alpha[..., 0] == 0] = 0
    return total


def to_image(samples: np.ndarray, sampling: int) -> Image.Image:
    size = len(samples) // sampling
    output = np.empty((size, size, 4), dtype=np.uint8)
    # Process short strips so only a few rows need float32 intermediates.
    rows = samples.reshape(size, sampling, size * sampling, 4)
    for first in range(0, size, 16):
        total = _downsample(rows[first:first + 16], sampling)
        output[first:first + 16] = _to_rgba8(total, sampling)
    return Image.frombytes("RGBA", (size, size), output.tobytes())
