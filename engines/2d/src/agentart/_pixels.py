"""Reduce premultiplied RGBA samples before converting to straight alpha."""

import numpy as np
from PIL import Image


def _sum_samples(rows, sampling):
    block = rows.sum(axis=1, dtype=np.float32)
    return sum(block[:, i::sampling] for i in range(sampling))


def _downsample(rows, sampling):
    # On small icons the uniformity check costs more than the sums it saves.
    if rows.shape[2] <= 64 * sampling:
        return _sum_samples(rows, sampling)

    # Group samples by output pixel. Compare all four F16 channels at once,
    # first down each column of a tile and then across its first row.
    tiles = rows.reshape(len(rows), sampling, -1, sampling, 4).swapaxes(1, 2)
    packed = tiles.view(np.uint64)[..., 0]
    changed = np.any(packed[..., 1:, :] != packed[..., :1, :], axis=2)
    mixed = changed[..., 0].copy()
    for i in range(1, sampling):
        mixed |= changed[..., i] | (packed[..., 0, i] != packed[..., 0, 0])

    # With dense detail, reducing the strip costs less than gathering tiles.
    if np.count_nonzero(mixed) > mixed.size // 4:
        return _sum_samples(rows, sampling)
    # A flat tile's F16 samples have an exact float32 sum.
    total = tiles[..., 0, 0, :].astype(np.float32)
    total *= sampling * sampling
    total[mixed] = _sum_samples(tiles[mixed], sampling)[:, 0]
    return total


def _to_rgba8(total, sampling):
    alpha = total[..., 3]
    rounded = np.rint(alpha * (255 / (sampling * sampling)))
    # Divide by the original alpha sum. An infinite divisor clears RGB
    # for zero output alpha, including values that rounded down to zero.
    divisor = np.where(rounded == 0, np.inf, alpha)
    for channel in range(3):
        total[..., channel] /= divisor
    total *= 255
    total[..., 3] = rounded
    np.rint(total, out=total)
    np.clip(total, 0, 255, out=total)
    return total


def to_image(samples: np.ndarray, sampling: int) -> Image.Image:
    size = len(samples) // sampling
    output = np.empty((size, size, 4), dtype=np.uint8)
    # Bound temporary arrays to 16K output pixels per strip. A small icon
    # fits in one pass, while a 1024 px drawing uses 16 rows at a time.
    height = 16 * 1024 // size
    rows = samples.reshape(size, sampling, size * sampling, 4)
    for first in range(0, size, height):
        total = _downsample(rows[first:first + height], sampling)
        output[first:first + height] = _to_rgba8(total, sampling)
    return Image.frombytes("RGBA", (size, size), output)
