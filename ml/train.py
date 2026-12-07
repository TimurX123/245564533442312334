"""Обучение классификатора цифр на MNIST + синтетических цифрах из штрихов.

Пример:
  python -I ml/train.py --data-dir ml/data --epochs 20 --out ml/data/digitnet.pt

MNIST скачивается в --data-dir (mnist.npz), синтетические выборки
кэшируются там же (synth_*.npz). Скрипт печатает точность на:
  * MNIST test (10k),
  * synth-val: обучающие шаблоны, но новые случайные сиды,
  * synth-holdout: шаблоны с holdout=True (в обучении не участвуют),
  * holdout-hard: те же отложенные шаблоны, но искажения в 1.5 раза сильнее
    (шум контрольных точек, поворот, наклон, пропорции, дрожание).
"""
from __future__ import annotations

import argparse
import hashlib
import math
import os
import sys
import time
import urllib.request

import numpy as np
import torch
import torch.nn.functional as F

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from model import DigitNet  # noqa: E402
from synth import build_dataset  # noqa: E402
from templates import holdout_templates, train_templates  # noqa: E402

MNIST_URL = "https://storage.googleapis.com/tensorflow/tf-keras-datasets/mnist.npz"


def load_mnist(data_dir: str):
    path = os.path.join(data_dir, "mnist.npz")
    if not os.path.exists(path):
        os.makedirs(data_dir, exist_ok=True)
        print("downloading", MNIST_URL)
        urllib.request.urlretrieve(MNIST_URL, path)
    d = np.load(path, allow_pickle=False)
    return d["x_train"], d["y_train"].astype(np.int64), d["x_test"], d["y_test"].astype(np.int64)


def synth_cached(data_dir: str, name: str, templates, per_digit: int, seed: int, distort: float = 1.0):
    # имя кэша зависит от содержимого шаблонов и кода генератора/растеризатора
    h = hashlib.md5(repr(templates).encode())
    for mod in ("synth.py", "raster.py"):
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), mod), "rb") as f:
            h.update(f.read())
    path = os.path.join(data_dir, f"synth_{name}_{per_digit}_{seed}_{distort}_{h.hexdigest()[:8]}.npz")
    if os.path.exists(path):
        d = np.load(path, allow_pickle=False)
        return d["x"], d["y"]
    t0 = time.time()
    x, y = build_dataset(templates, per_digit, seed, distort=distort)
    np.savez_compressed(path, x=x, y=y)
    print(f"synth {name}: {len(x)} samples in {time.time() - t0:.1f}s")
    return x, y


# ------------------------------------------------- «перечёркнутые» 7 из MNIST

_JJ, _II = np.mgrid[0:28, 0:28].astype(np.float64)


def _draw_segment(img, a, b, radius, soft):
    dx, dy = b[0] - a[0], b[1] - a[1]
    l2 = dx * dx + dy * dy
    t = np.clip(((_II - a[0]) * dx + (_JJ - a[1]) * dy) / max(l2, 1e-12), 0, 1)
    d = np.hypot(_II - (a[0] + t * dx), _JJ - (a[1] + t * dy))
    v = np.clip((radius - d) / soft + 0.5, 0, 1)
    return np.maximum(img, v)


def cross_sevens(x: np.ndarray, rng) -> np.ndarray:
    """Добавляет поперечную черту к цифрам 7 (вход uint8, выход uint8)."""
    out = x.copy()
    for k in range(len(x)):
        img = x[k].astype(np.float64) / 255.0
        ys = []
        for row in range(12, 18):
            cols = np.nonzero(img[row] > 0.3)[0]
            if len(cols):
                ys.append((row, cols.mean()))
        if not ys:
            continue
        row, cx = ys[len(ys) // 2]
        cy = row + rng.uniform(-1.0, 1.5)
        cx = cx + rng.uniform(-0.5, 1.5)
        half = rng.uniform(3.0, 5.5)
        ang = math.radians(rng.uniform(-8, 5))
        a = (cx - half * math.cos(ang), cy - half * math.sin(ang))
        b = (cx + half * math.cos(ang), cy + half * math.sin(ang))
        img = _draw_segment(img, a, b, rng.uniform(1.0, 1.6), rng.uniform(0.8, 1.4))
        out[k] = np.clip(np.round(img * 255), 0, 255).astype(np.uint8)
    return out


# ------------------------------------------------------------ аугментации

def augment(xb: torch.Tensor, strength: torch.Tensor) -> torch.Tensor:
    """xb: (B,1,28,28) 0..1. strength: (B,) множитель силы аффинного искажения."""
    b = xb.shape[0]
    dev = xb.device
    rot = (torch.rand(b, device=dev) * 2 - 1) * math.radians(10) * strength
    scale = 1 + (torch.rand(b, device=dev) * 2 - 1) * 0.1 * strength
    shear = (torch.rand(b, device=dev) * 2 - 1) * 0.15 * strength
    tx = (torch.rand(b, device=dev) * 2 - 1) * (1.5 * 2 / 28)
    ty = (torch.rand(b, device=dev) * 2 - 1) * (1.5 * 2 / 28)
    c, s = torch.cos(rot), torch.sin(rot)
    # обратное отображение для affine_grid: выход -> вход
    a11 = c / scale
    a12 = (-s + shear * c) / scale
    a21 = s / scale
    a22 = (c + shear * s) / scale
    theta = torch.stack([torch.stack([a11, a12, tx], 1), torch.stack([a21, a22, ty], 1)], 1)
    grid = F.affine_grid(theta, xb.shape, align_corners=False)
    x = F.grid_sample(xb, grid, mode="bilinear", padding_mode="zeros", align_corners=False)

    # толщина: дилатация / эрозия с плавной примесью
    r = torch.rand(b, 1, 1, 1, device=dev)
    alpha = torch.rand(b, 1, 1, 1, device=dev)
    dil = F.max_pool2d(x, 3, 1, 1)
    ero = -F.max_pool2d(-x, 3, 1, 1)
    x = torch.where(r < 0.3, x + 0.7 * alpha * (dil - x), x)
    x = torch.where(r > 0.8, x + 0.6 * alpha * (ero - x), x)
    return x.clamp(0, 1)


# -------------------------------------------------------------- обучение

@torch.no_grad()
def predict(model, x_u8: np.ndarray, bs: int = 1000) -> np.ndarray:
    model.eval()
    out = []
    for i in range(0, len(x_u8), bs):
        xb = torch.from_numpy(x_u8[i:i + bs]).float().div_(255).unsqueeze(1)
        out.append(F.softmax(model(xb), 1).numpy())
    return np.concatenate(out)


def report(name: str, probs: np.ndarray, y: np.ndarray, top_confusions: int = 6) -> float:
    pred = probs.argmax(1)
    acc = (pred == y).mean()
    cm = np.zeros((10, 10), dtype=np.int64)
    np.add.at(cm, (y, pred), 1)
    off = [(cm[i, j], i, j) for i in range(10) for j in range(10) if i != j and cm[i, j] > 0]
    off.sort(reverse=True)
    conf = ", ".join(f"{i}->{j}:{n}" for n, i, j in off[:top_confusions])
    per = " ".join(f"{d}:{cm[d, d] / max(cm[d].sum(), 1):.3f}" for d in range(10))
    print(f"  {name:14s} acc={acc * 100:.2f}%  [{per}]  top confusions: {conf}")
    return float(acc)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--data-dir", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "data"))
    ap.add_argument("--out", default=None)
    ap.add_argument("--epochs", type=int, default=20)
    ap.add_argument("--batch", type=int, default=128)
    ap.add_argument("--lr", type=float, default=3e-3)
    ap.add_argument("--channels", default="8,16,32")
    ap.add_argument("--fc", type=int, default=64)
    ap.add_argument("--arch", default="stride", choices=["stride", "pool"])
    ap.add_argument("--synth-per-digit", type=int, default=8000)
    ap.add_argument("--seed", type=int, default=1)
    ap.add_argument("--threads", type=int, default=4)
    args = ap.parse_args()
    out = args.out or os.path.join(args.data_dir, "digitnet.pt")
    torch.set_num_threads(args.threads)
    torch.manual_seed(args.seed)
    rng = np.random.default_rng(args.seed)

    xtr, ytr, xte, yte = load_mnist(args.data_dir)
    if args.synth_per_digit > 0:
        sx, sy = synth_cached(args.data_dir, "train", train_templates(), args.synth_per_digit, 1000)
    else:  # только MNIST (для сравнения: насколько синтетика сокращает разрыв доменов)
        sx, sy = np.zeros((0, 28, 28), np.uint8), np.zeros(0, np.int64)
    vx, vy = synth_cached(args.data_dir, "val", train_templates(), 200, 2000)
    hx, hy = synth_cached(args.data_dir, "holdout", holdout_templates(), 200, 3000)
    hhx, hhy = synth_cached(args.data_dir, "holdout-hard", holdout_templates(), 200, 4000, distort=1.5)

    sevens = np.nonzero(ytr == 7)[0]
    crossed = cross_sevens(xtr[sevens], rng)
    # 35% семёрок MNIST получают поперечную черту (в каждой эпохе заново выбираются)
    x_all = np.concatenate([xtr, sx])
    y_all = np.concatenate([ytr, sy])
    is_synth = np.concatenate([np.zeros(len(xtr), bool), np.ones(len(sx), bool)])
    n = len(x_all)
    print(f"train: mnist {len(xtr)} + synth {len(sx)} = {n}")

    ch = tuple(int(c) for c in args.channels.split(","))
    model = DigitNet(ch, args.fc, arch=args.arch)
    nparams = sum(p.numel() for p in model.parameters())
    print(f"model {args.arch} {ch} fc{args.fc}: {nparams} params")
    opt = torch.optim.AdamW(model.parameters(), lr=args.lr, weight_decay=1e-4)
    steps = args.epochs * math.ceil(n / args.batch)
    sched = torch.optim.lr_scheduler.OneCycleLR(opt, max_lr=args.lr, total_steps=steps, pct_start=0.15)

    x_t = torch.from_numpy(x_all)
    y_t = torch.from_numpy(y_all)
    synth_t = torch.from_numpy(is_synth)
    for ep in range(args.epochs):
        t0 = time.time()
        model.train()
        swap = rng.random(len(sevens)) < 0.35
        x_t[torch.from_numpy(sevens[swap])] = torch.from_numpy(crossed[swap])
        x_t[torch.from_numpy(sevens[~swap])] = torch.from_numpy(xtr[sevens[~swap]])
        perm = torch.randperm(n)
        tot, correct, loss_sum = 0, 0, 0.0
        for i in range(0, n, args.batch):
            idx = perm[i:i + args.batch]
            xb = x_t[idx].float().div_(255).unsqueeze(1)
            yb = y_t[idx]
            strength = torch.where(synth_t[idx], 0.5, 1.0)
            xb = augment(xb, strength)
            logits = model(xb)
            loss = F.cross_entropy(logits, yb, label_smoothing=0.05)
            opt.zero_grad()
            loss.backward()
            opt.step()
            sched.step()
            loss_sum += loss.item() * len(idx)
            correct += (logits.argmax(1) == yb).sum().item()
            tot += len(idx)
        print(f"epoch {ep + 1}/{args.epochs} loss={loss_sum / tot:.4f} train_acc={correct / tot * 100:.2f}% "
              f"({time.time() - t0:.0f}s)")
        if ep == args.epochs - 1 or (ep + 1) % 4 == 0:
            report("mnist-test", predict(model, xte), yte)
            report("synth-val", predict(model, vx), vy)
            report("synth-holdout", predict(model, hx), hy)
            report("holdout-hard", predict(model, hhx), hhy)
    torch.save({"state_dict": model.state_dict(), "ch": ch, "fc": args.fc, "arch": args.arch}, out)
    print("saved", out)


if __name__ == "__main__":
    main()
