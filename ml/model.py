"""Маленькая CNN для цифр 28x28.

Два варианта архитектуры (параметр arch):

  arch="stride" (по умолчанию, в приложении), CH=(c1,c2,c3), FC=f:
    conv3x3(1->c1, pad 1) + BN + ReLU + maxpool2           28 -> 14
    conv3x3(c1->c2, stride 2, pad 1) + BN + ReLU           14 -> 7
    conv3x3(c2->c3, stride 2, pad 1) + BN + ReLU            7 -> 4
    flatten (c3*4*4) -> dropout -> fc f + ReLU -> fc 10

  arch="pool": все три свёртки stride 1 + maxpool2 (28->14->7->3). Чуть
    точнее, но в ~3 раза дороже на телефоне (интерпретатор Hermes).

BatchNorm при экспорте сворачивается в веса свёрток (export.py), так что в
приложении остаются только conv/relu/maxpool/fc — это повторяет
src/recognition/model.ts.
"""
from __future__ import annotations

import torch
import torch.nn as nn
import torch.nn.functional as F


def _spatial(arch: str) -> int:
    return 4 if arch == "stride" else 3


class DigitNet(nn.Module):
    def __init__(self, ch=(8, 16, 32), fc=64, dropout=0.25, arch="stride"):
        super().__init__()
        self.ch = tuple(ch)
        self.fc_size = fc
        self.arch = arch
        c1, c2, c3 = ch
        s = 2 if arch == "stride" else 1
        self.conv1 = nn.Conv2d(1, c1, 3, padding=1)
        self.bn1 = nn.BatchNorm2d(c1)
        self.conv2 = nn.Conv2d(c1, c2, 3, stride=s, padding=1)
        self.bn2 = nn.BatchNorm2d(c2)
        self.conv3 = nn.Conv2d(c2, c3, 3, stride=s, padding=1)
        self.bn3 = nn.BatchNorm2d(c3)
        self.drop = nn.Dropout(dropout)
        k = _spatial(arch)
        self.fc1 = nn.Linear(c3 * k * k, fc)
        self.fc2 = nn.Linear(fc, 10)

    def forward(self, x):
        x = F.max_pool2d(F.relu(self.bn1(self.conv1(x))), 2)
        x = F.relu(self.bn2(self.conv2(x)))
        if self.arch == "pool":
            x = F.max_pool2d(x, 2)
        x = F.relu(self.bn3(self.conv3(x)))
        if self.arch == "pool":
            x = F.max_pool2d(x, 2)
        x = torch.flatten(x, 1)
        x = F.relu(self.fc1(self.drop(x)))
        return self.fc2(x)


class FoldedNet(nn.Module):
    """Та же сеть без BatchNorm (BN свёрнут в conv). Используется для проверки
    квантованных весов и для эталонных выходов фикстур."""

    def __init__(self, ch=(8, 16, 32), fc=64, arch="stride"):
        super().__init__()
        c1, c2, c3 = ch
        self.ch = tuple(ch)
        self.arch = arch
        s = 2 if arch == "stride" else 1
        self.conv1 = nn.Conv2d(1, c1, 3, padding=1)
        self.conv2 = nn.Conv2d(c1, c2, 3, stride=s, padding=1)
        self.conv3 = nn.Conv2d(c2, c3, 3, stride=s, padding=1)
        k = _spatial(arch)
        self.fc1 = nn.Linear(c3 * k * k, fc)
        self.fc2 = nn.Linear(fc, 10)

    def forward(self, x):
        x = F.max_pool2d(F.relu(self.conv1(x)), 2)
        x = F.relu(self.conv2(x))
        if self.arch == "pool":
            x = F.max_pool2d(x, 2)
        x = F.relu(self.conv3(x))
        if self.arch == "pool":
            x = F.max_pool2d(x, 2)
        x = torch.flatten(x, 1)
        x = F.relu(self.fc1(x))
        return self.fc2(x)


def fold_bn(model: DigitNet) -> FoldedNet:
    f = FoldedNet(model.ch, model.fc_size, model.arch)
    with torch.no_grad():
        for conv, bn, dst in ((model.conv1, model.bn1, f.conv1), (model.conv2, model.bn2, f.conv2),
                              (model.conv3, model.bn3, f.conv3)):
            g = bn.weight / torch.sqrt(bn.running_var + bn.eps)
            dst.weight.copy_(conv.weight * g[:, None, None, None])
            dst.bias.copy_((conv.bias - bn.running_mean) * g + bn.bias)
        f.fc1.load_state_dict(model.fc1.state_dict())
        f.fc2.load_state_dict(model.fc2.state_dict())
    return f.eval()
