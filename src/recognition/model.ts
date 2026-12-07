/**
 * Pure-TS inference of the digit CNN (see ml/model.py), arch "stride":
 *
 *   conv3x3(1->C1) relu maxpool2            28 -> 14
 *   conv3x3/s2(C1->C2) relu                 14 -> 7
 *   conv3x3/s2(C2->C3) relu                  7 -> 4
 *   fc(C3*16 -> F) relu -> fc(F -> 10) -> softmax
 *
 * (arch "pool" — stride 1 + maxpool after every conv — is supported too.)
 *
 * Weights come from `weights.ts` (int8, one scale per output channel, float
 * biases; BatchNorm already folded in) and are decoded once, lazily.
 *
 * Activations are stored channel-last (HWC) and convolutions are computed in
 * "scatter" form: for every non-zero input value its contribution is added to
 * all outputs it affects. The input bitmap is ~80% zeros and ReLU outputs
 * 40-70% zeros, so most work is skipped, and the innermost loop is a
 * contiguous run over output channels (unrolled by 4), which keeps the
 * bytecode count per multiply-add low in an interpreter such as Hermes.
 */
import { WEIGHTS, type QuantTensor } from './weights';

const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const B64_LOOKUP = (() => {
  const t = new Int16Array(128).fill(-1);
  for (let i = 0; i < B64.length; i++) t[B64.charCodeAt(i)] = i;
  return t;
})();

/** Decode base64 into signed bytes (no atob/Buffer dependency). */
export function decodeBase64Int8(s: string): Int8Array {
  let len = s.length;
  while (len > 0 && s[len - 1] === '=') len--;
  const out = new Int8Array(Math.floor((len * 3) / 4));
  let o = 0;
  let buf = 0;
  let bits = 0;
  for (let i = 0; i < len; i++) {
    const c = s.charCodeAt(i);
    const v = c < 128 ? B64_LOOKUP[c] : -1;
    if (v < 0) throw new Error('bad base64');
    buf = ((buf << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out[o++] = (buf >> bits) & 0xff;
    }
  }
  return out;
}

function dequant(t: QuantTensor): { w: Float32Array; outCh: number; perOut: number } {
  const q = decodeBase64Int8(t.q);
  const outCh = t.shape[0];
  const perOut = q.length / outCh;
  if (perOut !== t.shape.slice(1).reduce((a, b) => a * b, 1)) throw new Error('bad weight shape');
  const w = new Float32Array(q.length);
  for (let o = 0; o < outCh; o++) {
    const s = t.scale[o];
    for (let k = 0; k < perOut; k++) w[o * perOut + k] = q[o * perOut + k] * s;
  }
  return { w, outCh, perOut };
}

/** Conv layer; w is laid out [ky][kx][ci][co]. */
type Conv = {
  cin: number;
  cout: number;
  stride: number;
  inSize: number;
  outSize: number;
  w: Float32Array;
  b: Float32Array;
  /** for input coordinate y: flat list of (k, o) pairs it contributes to */
  taps: Int32Array[];
};
/** Dense layer; w is laid out [in][out]. */
type Dense = { nin: number; nout: number; w: Float32Array; b: Float32Array };

function makeConv(t: QuantTensor, stride: number, inSize: number): Conv {
  const { w: src, outCh } = dequant(t);
  const cin = t.shape[1];
  if (outCh % 4 !== 0) throw new Error('output channels must be a multiple of 4');
  const w = new Float32Array(src.length);
  for (let co = 0; co < outCh; co++)
    for (let ci = 0; ci < cin; ci++)
      for (let k = 0; k < 9; k++) w[(k * cin + ci) * outCh + co] = src[(co * cin + ci) * 9 + k];
  const outSize = Math.floor((inSize - 1) / stride) + 1; // kernel 3, pad 1
  const taps: Int32Array[] = [];
  for (let y = 0; y < inSize; y++) {
    const pairs: number[] = [];
    for (let k = 0; k < 3; k++) {
      // out(o) += in(o * stride + k - 1)
      const t2 = y - k + 1;
      if (t2 < 0 || t2 % stride !== 0) continue;
      const o = t2 / stride;
      if (o < outSize) pairs.push(k, o);
    }
    taps.push(Int32Array.from(pairs));
  }
  return { cin, cout: outCh, stride, inSize, outSize, w, b: Float32Array.from(t.bias), taps };
}

/**
 * Dense layer, transposed to [in][out]. If `chw` is given, the input is the
 * flattened HWC activation of shape [C, H, W] whereas PyTorch flattened it as
 * CHW, so input indices are permuted accordingly.
 */
function makeDense(t: QuantTensor, chw?: [number, number, number]): Dense {
  const { w: src, outCh, perOut } = dequant(t);
  const w = new Float32Array(src.length);
  for (let o = 0; o < outCh; o++) {
    for (let i = 0; i < perOut; i++) {
      let dst = i;
      if (chw) {
        const hw = chw[1] * chw[2];
        dst = (i % hw) * chw[0] + Math.floor(i / hw);
      }
      w[dst * outCh + o] = src[o * perOut + i];
    }
  }
  return { nin: perOut, nout: outCh, w, b: Float32Array.from(t.bias) };
}

type Net = {
  pool: boolean;
  conv: [Conv, Conv, Conv];
  fc1: Dense;
  fc2: Dense;
  bufs: Float32Array[]; // conv outputs (pre-pool) and pooled outputs
  h: Float32Array;
  logits: Float32Array;
};

let net: Net | null = null;

function getNet(): Net {
  if (net) return net;
  const pool = WEIGHTS.arch === 'pool';
  const s = pool ? 1 : 2;
  const c1 = makeConv(WEIGHTS.conv1, 1, 28);
  const c2 = makeConv(WEIGHTS.conv2, s, 14);
  const c3 = makeConv(WEIGHTS.conv3, s, c2.outSize >> (pool ? 1 : 0));
  const finalSize = pool ? c3.outSize >> 1 : c3.outSize;
  const fc1 = makeDense(WEIGHTS.fc1, [c3.cout, finalSize, finalSize]);
  if (fc1.nin !== c3.cout * finalSize * finalSize) throw new Error('fc1 size mismatch');
  const fc2 = makeDense(WEIGHTS.fc2);
  const sq = (n: number) => n * n;
  net = {
    pool,
    conv: [c1, c2, c3],
    fc1,
    fc2,
    bufs: [
      new Float32Array(sq(28) * c1.cout),
      new Float32Array(sq(14) * c1.cout),
      new Float32Array(sq(c2.outSize) * c2.cout),
      new Float32Array(sq(c2.outSize >> 1) * c2.cout),
      new Float32Array(sq(c3.outSize) * c3.cout),
      new Float32Array(sq(c3.outSize >> 1) * c3.cout),
    ],
    h: new Float32Array(fc1.nout),
    logits: new Float32Array(fc2.nout),
  };
  return net;
}

/** 3x3 conv (pad 1), HWC in/out, scatter form skipping zero inputs. No ReLU. */
function conv3x3(input: Float32Array, L: Conv, out: Float32Array): void {
  const { cin, cout, w, b, taps, inSize, outSize } = L;
  const n = outSize * outSize;
  for (let p = 0, o = 0; p < n; p++) for (let co = 0; co < cout; co++) out[o++] = b[co];
  for (let y = 0; y < inSize; y++) {
    const ty = taps[y];
    for (let x = 0; x < inSize; x++) {
      const tx = taps[x];
      const ib = (y * inSize + x) * cin;
      for (let ci = 0; ci < cin; ci++) {
        const v = input[ib + ci];
        if (v === 0) continue;
        for (let a = 0; a < ty.length; a += 2) {
          const ky = ty[a];
          const rowOut = ty[a + 1] * outSize;
          for (let c = 0; c < tx.length; c += 2) {
            let o = (rowOut + tx[c + 1]) * cout;
            let k = ((ky * 3 + tx[c]) * cin + ci) * cout;
            const end = o + cout;
            while (o < end) {
              out[o] += v * w[k];
              out[o + 1] += v * w[k + 1];
              out[o + 2] += v * w[k + 2];
              out[o + 3] += v * w[k + 3];
              o += 4;
              k += 4;
            }
          }
        }
      }
    }
  }
}

function relu(a: Float32Array): void {
  for (let i = 0; i < a.length; i++) if (a[i] < 0) a[i] = 0;
}

/** ReLU + 2x2 max-pool (floor), HWC. */
function reluPool(input: Float32Array, size: number, ch: number, out: Float32Array): void {
  const ps = size >> 1;
  for (let py = 0; py < ps; py++) {
    for (let px = 0; px < ps; px++) {
      const i00 = (2 * py * size + 2 * px) * ch;
      const i01 = i00 + ch;
      const i10 = i00 + size * ch;
      const i11 = i10 + ch;
      const ob = (py * ps + px) * ch;
      for (let c = 0; c < ch; c++) {
        let m = input[i00 + c];
        const b1 = input[i01 + c];
        const b2 = input[i10 + c];
        const b3 = input[i11 + c];
        if (b1 > m) m = b1;
        if (b2 > m) m = b2;
        if (b3 > m) m = b3;
        out[ob + c] = m > 0 ? m : 0;
      }
    }
  }
}

function dense(input: Float32Array, L: Dense, out: Float32Array, doRelu: boolean): void {
  const { nin, nout, w, b } = L;
  for (let o = 0; o < nout; o++) out[o] = b[o];
  const fast = nout % 4 === 0;
  for (let i = 0; i < nin; i++) {
    const v = input[i];
    if (v === 0) continue;
    let k = i * nout;
    if (fast) {
      for (let o = 0; o < nout; o += 4, k += 4) {
        out[o] += v * w[k];
        out[o + 1] += v * w[k + 1];
        out[o + 2] += v * w[k + 2];
        out[o + 3] += v * w[k + 3];
      }
    } else {
      for (let o = 0; o < nout; o++) out[o] += v * w[k++];
    }
  }
  if (doRelu) relu(out);
}

/** Raw logits for a 28x28 image (row-major, values 0..1). */
export function digitLogits(image: Float32Array): Float32Array {
  if (image.length !== 784) throw new Error('expected a 28x28 image');
  const N = getNet();
  const [c1, c2, c3] = N.conv;
  const [a1, p1, a2, p2, a3, p3] = N.bufs;
  conv3x3(image, c1, a1);
  reluPool(a1, 28, c1.cout, p1);
  conv3x3(p1, c2, a2);
  let x2 = a2;
  if (N.pool) {
    reluPool(a2, c2.outSize, c2.cout, p2);
    x2 = p2;
  } else relu(a2);
  conv3x3(x2, c3, a3);
  let x3 = a3;
  if (N.pool) {
    reluPool(a3, c3.outSize, c3.cout, p3);
    x3 = p3;
  } else relu(a3);
  dense(x3, N.fc1, N.h, true);
  dense(N.h, N.fc2, N.logits, false);
  return N.logits;
}

/** Class probabilities (softmax) for a 28x28 image. */
export function digitProbs(image: Float32Array): number[] {
  const logits = digitLogits(image);
  let m = -Infinity;
  for (let i = 0; i < logits.length; i++) if (logits[i] > m) m = logits[i];
  const probs = new Array<number>(logits.length);
  let sum = 0;
  for (let i = 0; i < logits.length; i++) {
    probs[i] = Math.exp(logits[i] - m);
    sum += probs[i];
  }
  for (let i = 0; i < probs.length; i++) probs[i] /= sum;
  return probs;
}

/** Architecture summary (diagnostics). */
export function modelInfo(): { arch: string; ch: number[]; fc: number; params: number } {
  const N = getNet();
  const params =
    N.conv.reduce((s, c) => s + c.w.length + c.b.length, 0) +
    N.fc1.w.length +
    N.fc1.b.length +
    N.fc2.w.length +
    N.fc2.b.length;
  return { arch: WEIGHTS.arch, ch: N.conv.map((c) => c.cout), fc: N.fc1.nout, params };
}
