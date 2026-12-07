"""Генерация синтетических рукописных цифр из шаблонов штрихов.

Цепочка: шаблон (templates.py) -> шум контрольных точек -> сплайн
Катмулла–Рома -> случайные «крючки» в начале/конце штриха -> аффинное
искажение (поворот, наклон, пропорции) -> дрожание руки (сглаженный шум)
-> экранные координаты (высота 25..160 px) -> передискретизация как у
тач-событий (шаг 1..7 px). Результат — список штрихов в экранных
координатах, ровно то, что приходит из приложения.

Затем штрихи растеризуются тем же алгоритмом, что и в приложении
(raster.py == src/recognition/rasterize.ts) со случайной толщиной пера.
"""
from __future__ import annotations

import math
import os
import sys
from multiprocessing import Pool

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from raster import rasterize  # noqa: E402
from templates import TEMPLATES, holdout_templates, train_templates  # noqa: E402


# ----------------------------------------------------------------- сплайны

def _catmull_rom(pts: np.ndarray, step: float = 0.012) -> np.ndarray:
    """Центростремительный сплайн Катмулла–Рома через все точки pts (N,2)."""
    n = len(pts)
    if n == 1:
        return pts.copy()
    if n == 2:
        length = float(np.linalg.norm(pts[1] - pts[0]))
        m = max(2, int(math.ceil(length / step)) + 1)
        t = np.linspace(0.0, 1.0, m)[:, None]
        return pts[0] * (1 - t) + pts[1] * t
    ext = np.vstack([2 * pts[0] - pts[1], pts, 2 * pts[-1] - pts[-2]])
    out = [pts[0][None, :]]
    for i in range(1, n):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]

        def tj(ti, a, b):
            return ti + max(float(np.linalg.norm(b - a)), 1e-6) ** 0.5

        t0 = 0.0
        t1 = tj(t0, p0, p1)
        t2 = tj(t1, p1, p2)
        t3 = tj(t2, p2, p3)
        seg_len = float(np.linalg.norm(p2 - p1))
        m = max(2, int(math.ceil(seg_len / step)) + 1)
        t = np.linspace(t1, t2, m)[1:, None]
        a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
        a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
        a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
        b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
        b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
        c = (t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2
        out.append(c)
    return np.vstack(out)


def _stroke_curve(ctrl, rng, noise: float) -> np.ndarray:
    """Контрольные точки (с метками углов) -> плотная полилиния."""
    pts = np.array([[p[0], p[1]] for p in ctrl], dtype=np.float64)
    pts = pts + rng.normal(0.0, noise, pts.shape)
    corners = [i for i, p in enumerate(ctrl) if len(p) > 2 and p[2] == "c"]
    cuts = [0] + corners + [len(pts) - 1]
    pieces = []
    for a, b in zip(cuts[:-1], cuts[1:]):
        if b <= a:
            continue
        piece = _catmull_rom(pts[a:b + 1])
        pieces.append(piece if not pieces else piece[1:])
    if not pieces:
        return pts[:1]
    return np.vstack(pieces)


def _add_hook(curve: np.ndarray, rng, at_start: bool) -> np.ndarray:
    length = rng.uniform(0.02, 0.07)
    ang = rng.uniform(0, 2 * math.pi)
    base = curve[0] if at_start else curve[-1]
    k = 4
    hook = np.array([base + (i / k) * length * np.array([math.cos(ang), math.sin(ang)]) for i in range(1, k + 1)])
    if at_start:
        return np.vstack([hook[::-1], curve])
    return np.vstack([curve, hook])


def _wobble(curve: np.ndarray, rng, sigma: float) -> np.ndarray:
    if len(curve) < 3 or sigma <= 0:
        return curve
    noise = rng.normal(0.0, sigma, curve.shape)
    w = 7
    kernel = np.ones(w) / w
    sm = np.stack([np.convolve(noise[:, d], kernel, mode="same") for d in range(2)], axis=1)
    return curve + sm * math.sqrt(w)


def _resample(poly: np.ndarray, spacing: float, rng) -> np.ndarray:
    """Равномерная (с небольшим разбросом) передискретизация вдоль длины."""
    if len(poly) < 2:
        return poly
    seg = np.linalg.norm(np.diff(poly, axis=0), axis=1)
    cum = np.concatenate([[0.0], np.cumsum(seg)])
    total = cum[-1]
    if total < 1e-9:
        return poly[:1]
    ds = []
    s = 0.0
    while s < total:
        ds.append(s)
        s += spacing * rng.uniform(0.6, 1.4)
    ds.append(total)
    ds = np.array(ds)
    x = np.interp(ds, cum, poly[:, 0])
    y = np.interp(ds, cum, poly[:, 1])
    return np.stack([x, y], axis=1)


def make_strokes(template, rng, *, distort: float = 1.0):
    """Шаблон -> список штрихов (np.ndarray (N,2)) в экранных координатах."""
    noise = rng.uniform(0.012, 0.04) * distort
    strokes = []
    multi = len(template["strokes"]) > 1
    for ctrl in template["strokes"]:
        c = _stroke_curve(ctrl, rng, noise)
        if multi:
            c = c + rng.normal(0.0, 0.018 * distort, (1, 2))
        if rng.random() < 0.15:
            c = _add_hook(c, rng, True)
        if rng.random() < 0.15:
            c = _add_hook(c, rng, False)
        strokes.append(c)

    # аффинное искажение вокруг центра
    allp = np.vstack(strokes)
    center = (allp.min(0) + allp.max(0)) / 2
    theta = math.radians(float(np.clip(rng.normal(0.0, 7.0), -15.0, 15.0))) * distort
    slant = rng.uniform(-0.15, 0.35) * distort
    aspect = math.exp(rng.uniform(math.log(0.72), math.log(1.3)) * distort)
    ct, st = math.cos(theta), math.sin(theta)
    out = []
    for c in strokes:
        p = c - center
        x = p[:, 0] * aspect
        y = p[:, 1]
        x = x - slant * y  # верх (y<0) сдвигается вправо при slant>0
        xr = ct * x - st * y
        yr = st * x + ct * y
        out.append(np.stack([xr, yr], axis=1))
    wob = rng.uniform(0.0, 0.006) * distort
    out = [_wobble(c, rng, wob) for c in out]

    # в экранные координаты
    h_px = rng.uniform(25.0, 160.0)
    allp = np.vstack(out)
    ext_y = max(allp[:, 1].max() - allp[:, 1].min(), 1e-3)
    scale = h_px / ext_y
    off = rng.uniform(0, 300, size=2)
    spacing = rng.uniform(1.0, 7.0)
    screen = []
    for c in out:
        p = (c - allp.min(0)) * scale + off
        screen.append(_resample(p, spacing, rng))
    return screen


def render_random(strokes, rng):
    return rasterize([s.tolist() for s in strokes], radius=rng.uniform(0.9, 2.0), soft=rng.uniform(0.7, 1.5))


# ------------------------------------------------------------ датасеты

def _worker(args):
    seed, items, distort = args
    rng = np.random.default_rng(seed)
    xs = np.empty((len(items), 28, 28), dtype=np.uint8)
    ys = np.empty(len(items), dtype=np.int64)
    for k, t in enumerate(items):
        strokes = make_strokes(t, rng, distort=distort)
        img = render_random(strokes, rng)
        xs[k] = np.clip(np.round(img * 255.0), 0, 255).astype(np.uint8)
        ys[k] = t["digit"]
    return xs, ys


def build_dataset(templates, per_digit: int, seed: int, workers: int = 4, distort: float = 1.0):
    """Сбалансированная выборка: per_digit примеров на цифру, шаблоны цифры
    выбираются равномерно."""
    rng = np.random.default_rng(seed)
    by_digit = {d: [t for t in templates if t["digit"] == d] for d in range(10)}
    items = []
    for d in range(10):
        ts = by_digit[d]
        if not ts:
            continue
        idx = rng.integers(0, len(ts), size=per_digit)
        items.extend(ts[i] for i in idx)
    order = rng.permutation(len(items))
    items = [items[i] for i in order]
    chunks = [items[i:i + 500] for i in range(0, len(items), 500)]
    seeds = rng.integers(0, 2**31 - 1, size=len(chunks))
    with Pool(workers) as pool:
        res = pool.map(_worker, [(sd, ch, distort) for sd, ch in zip(seeds.tolist(), chunks)])
    x = np.concatenate([r[0] for r in res])
    y = np.concatenate([r[1] for r in res])
    return x, y


# --------------------------------------------------------- отладка: PNG

def save_png(path: str, img: np.ndarray):
    """Минимальный PNG-энкодер для серых картинок (uint8 или 0..1)."""
    import struct
    import zlib

    a = img
    if a.dtype != np.uint8:
        a = np.clip(np.round(a * 255), 0, 255).astype(np.uint8)
    h, w = a.shape
    raw = b"".join(b"\x00" + a[r].tobytes() for r in range(h))

    def chunk(tag, data):
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 0, 0, 0, 0))
    png += chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    with open(path, "wb") as f:
        f.write(png)


def grid(images: np.ndarray, cols: int, scale: int = 2) -> np.ndarray:
    n = len(images)
    rows = (n + cols - 1) // cols
    g = np.zeros((rows * 29, cols * 29), dtype=np.float32)
    for k in range(n):
        r, c = divmod(k, cols)
        im = images[k].astype(np.float32)
        if im.max() > 1.5:
            im = im / 255.0
        g[r * 29:r * 29 + 28, c * 29:c * 29 + 28] = im
    return np.kron(g, np.ones((scale, scale), dtype=np.float32))


if __name__ == "__main__":
    import argparse

    ap = argparse.ArgumentParser(description="Превью синтетических цифр")
    ap.add_argument("--out", default="synth_preview.png")
    ap.add_argument("--holdout", action="store_true")
    args = ap.parse_args()
    ts = holdout_templates() if args.holdout else train_templates()
    rng = np.random.default_rng(0)
    imgs = []
    for t in ts:
        for _ in range(8):
            imgs.append(render_random(make_strokes(t, rng), rng))
    save_png(args.out, grid(np.array(imgs), 16, 3))
    print("templates:", len(ts), "of", len(TEMPLATES), "->", args.out)
