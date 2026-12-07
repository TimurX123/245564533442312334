"""Растеризация штрихов в изображение 28x28 в стиле MNIST.

ВАЖНО: это точное зеркало `src/recognition/rasterize.ts`. Любое изменение
алгоритма или констант нужно делать в обоих файлах одновременно, а затем
перегенерировать фикстуру `src/recognition/__tests__/fixtures/raster.json`
(скрипт `ml/export.py`) — Jest-тест сверяет результаты двух реализаций.

Алгоритм:
  1. bbox всех точек; масштаб так, чтобы длинная сторона осевой линии стала
     FIT = 17 px (с учётом толщины пера чернила занимают ~20 px, как в MNIST).
     Пропорции сохраняются, поэтому тонкая «1» остаётся тонкой.
  2. Центр bbox ставится в (14, 14); полилинии рисуются «пером» с
     антиалиасингом: яркость пикселя = clamp((r - d)/soft + 0.5, 0, 1), где d —
     расстояние от центра пикселя (i, j) до ближайшего отрезка.
  3. Считается центр масс яркости, изображение перерисовывается со сдвигом так,
     чтобы центр масс оказался в (14, 14) (так центрировался MNIST).
Пиксель (строка j, столбец i) имеет центр в точке (i, j).
"""
from __future__ import annotations

import numpy as np

SIZE = 28
FIT = 17.0
CENTER = 14.0
DEFAULT_RADIUS = 1.3
DEFAULT_SOFT = 1.0

_JJ, _II = np.mgrid[0:SIZE, 0:SIZE]
_PX = _II.reshape(-1).astype(np.float64)  # x координаты центров пикселей
_PY = _JJ.reshape(-1).astype(np.float64)


def _segments(strokes):
    """Список отрезков (ax, ay, bx, by). Одиночная точка -> вырожденный отрезок."""
    segs = []
    for s in strokes:
        if len(s) == 0:
            continue
        if len(s) == 1:
            segs.append((s[0][0], s[0][1], s[0][0], s[0][1]))
            continue
        for k in range(len(s) - 1):
            segs.append((s[k][0], s[k][1], s[k + 1][0], s[k + 1][1]))
    return np.asarray(segs, dtype=np.float64).reshape(-1, 4)


def _render(segs, ox, oy, radius, soft):
    """Возвращает float64[784]. segs уже в пиксельных координатах (без сдвига ox, oy)."""
    if segs.shape[0] == 0:
        return np.zeros(SIZE * SIZE)
    ax = segs[:, 0] + ox
    ay = segs[:, 1] + oy
    bx = segs[:, 2] + ox
    by = segs[:, 3] + oy
    dx = bx - ax
    dy = by - ay
    l2 = dx * dx + dy * dy
    # (P, S)
    px = _PX[:, None]
    py = _PY[:, None]
    wx = px - ax[None, :]
    wy = py - ay[None, :]
    with np.errstate(divide="ignore", invalid="ignore"):
        t = (wx * dx[None, :] + wy * dy[None, :]) / l2[None, :]
    t = np.where(l2[None, :] < 1e-12, 0.0, t)
    t = np.clip(t, 0.0, 1.0)
    qx = px - (ax[None, :] + t * dx[None, :])
    qy = py - (ay[None, :] + t * dy[None, :])
    d = np.sqrt(qx * qx + qy * qy).min(axis=1)
    v = (radius - d) / soft + 0.5
    return np.clip(v, 0.0, 1.0)


def transform_segments(strokes):
    """Сегменты, отмасштабированные в пиксели 28x28 с центром bbox в (14, 14)."""
    segs = _segments(strokes)
    if segs.shape[0] == 0:
        return segs
    xs = np.concatenate([segs[:, 0], segs[:, 2]])
    ys = np.concatenate([segs[:, 1], segs[:, 3]])
    min_x, max_x = xs.min(), xs.max()
    min_y, max_y = ys.min(), ys.max()
    ext = max(max_x - min_x, max_y - min_y)
    scale = 1.0 if ext < 1e-6 else FIT / ext
    cx = (min_x + max_x) / 2.0
    cy = (min_y + max_y) / 2.0
    out = np.empty_like(segs)
    out[:, 0] = (segs[:, 0] - cx) * scale + CENTER
    out[:, 1] = (segs[:, 1] - cy) * scale + CENTER
    out[:, 2] = (segs[:, 2] - cx) * scale + CENTER
    out[:, 3] = (segs[:, 3] - cy) * scale + CENTER
    return out


def rasterize(strokes, radius: float = DEFAULT_RADIUS, soft: float = DEFAULT_SOFT) -> np.ndarray:
    """strokes: список штрихов, каждый — список точек (x, y), y растёт вниз.
    Возвращает float32 массив формы (28, 28) со значениями 0..1."""
    segs = transform_segments(strokes)
    if segs.shape[0] == 0:
        return np.zeros((SIZE, SIZE), dtype=np.float32)
    img = _render(segs, 0.0, 0.0, radius, soft)
    mass = img.sum()
    if mass > 1e-9:
        mx = (img * _PX).sum() / mass
        my = (img * _PY).sum() / mass
        img = _render(segs, CENTER - mx, CENTER - my, radius, soft)
    return img.astype(np.float32).reshape(SIZE, SIZE)
