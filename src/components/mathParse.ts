/**
 * Tiny parser for formula lines.
 *
 *   "3/4 + x/2"                 simple fractions: a token, a slash, a token
 *   "{1 + 1/2}/{3 − 1/4}"       braces group a whole numerator / denominator (multi-storey fractions)
 *   "1 + 1/{1 + 1/{1 + 1/2}}"   groups nest
 *   "2^5 · 2^{−3}"              powers: ^ and a token or a {group}
 *   "√{x + 1}"                  a root over a group (a plain "√2" stays text)
 *
 * Braces that are not part of a fraction only group and are not drawn.
 */
export type MathNode =
  | { kind: 'text'; text: string }
  | { kind: 'frac'; num: MathNode[]; den: MathNode[] }
  | { kind: 'sup'; nodes: MathNode[] }
  | { kind: 'sqrt'; nodes: MathNode[] };

const TOKEN = /[\dA-Za-zА-Яа-яЁё²³?√π]/;

export function parseMath(src: string): MathNode[] {
  return parseRange(src, 0, src.length);
}

/** Index of the brace closing the one at `open`, or -1. */
function closing(src: string, open: number, end: number): number {
  let depth = 0;
  for (let k = open; k < end; k++) {
    if (src[k] === '{') depth++;
    else if (src[k] === '}' && --depth === 0) return k;
  }
  return -1;
}

type Operand = { nodes: MathNode[]; end: number };

/** An operand starting at i: a {group} or a run of token characters. */
function readOperand(src: string, i: number, end: number): Operand | null {
  if (src[i] === '{') {
    const c = closing(src, i, end);
    if (c < 0) return null;
    return { nodes: parseRange(src, i + 1, c), end: c + 1 };
  }
  let j = i;
  while (j < end && TOKEN.test(src[j]) && !(src[j] === '√' && src[j + 1] === '{')) j++;
  return j > i ? { nodes: [{ kind: 'text', text: src.slice(i, j) }], end: j } : null;
}

/** Exponent without braces: an optional minus and a run of digits or letters ("−2", "10", "n"). */
function readExponent(src: string, i: number, end: number): Operand | null {
  let j = i;
  if (src[j] === '−' || src[j] === '-') j++;
  while (j < end && /[\dA-Za-z]/.test(src[j])) j++;
  return j > i && /[\dA-Za-z]/.test(src[j - 1]) ? { nodes: [{ kind: 'text', text: src.slice(i, j) }], end: j } : null;
}

function parseRange(src: string, start: number, end: number): MathNode[] {
  const out: MathNode[] = [];
  const pushText = (text: string) => {
    const last = out[out.length - 1];
    if (last && last.kind === 'text') last.text += text;
    else out.push({ kind: 'text', text });
  };
  const pushAll = (nodes: MathNode[]) => {
    for (const n of nodes) {
      if (n.kind === 'text') pushText(n.text);
      else out.push(n);
    }
  };

  let i = start;
  while (i < end) {
    if (src[i] === '^' && i + 1 < end) {
      const exp = src[i + 1] === '{' ? readOperand(src, i + 1, end) : readExponent(src, i + 1, end);
      if (exp) {
        out.push({ kind: 'sup', nodes: exp.nodes });
        i = exp.end;
        continue;
      }
    }
    if (src[i] === '√' && src[i + 1] === '{') {
      const rad = readOperand(src, i + 1, end);
      if (rad) {
        const node: MathNode = { kind: 'sqrt', nodes: rad.nodes };
        if (src[rad.end] === '/' && rad.end + 1 < end) {
          const den = readOperand(src, rad.end + 1, end);
          if (den) {
            out.push({ kind: 'frac', num: [node], den: den.nodes });
            i = den.end;
            continue;
          }
        }
        out.push(node);
        i = rad.end;
        continue;
      }
    }
    const operand = src[i] === '{' || TOKEN.test(src[i]) ? readOperand(src, i, end) : null;
    if (!operand) {
      pushText(src[i]);
      i++;
      continue;
    }
    if (src[operand.end] === '/' && operand.end + 1 < end) {
      const den = readOperand(src, operand.end + 1, end);
      if (den) {
        out.push({ kind: 'frac', num: operand.nodes, den: den.nodes });
        i = den.end;
        continue;
      }
    }
    pushAll(operand.nodes);
    i = operand.end;
  }
  return out;
}

/** Plain-text rendering of a formula (for accessibility and tests): "(1 + 1/2)/(3 − 1/4)". */
export function mathToPlain(nodes: MathNode[]): string {
  const wrap = (ns: MathNode[]) => {
    const s = mathToPlain(ns);
    return ns.length === 1 && ns[0].kind === 'text' && /^[\w²³√π]+$/.test(s) ? s : `(${s})`;
  };
  return nodes
    .map((n) => {
      if (n.kind === 'text') return n.text;
      if (n.kind === 'sup') return `^${wrap(n.nodes)}`;
      if (n.kind === 'sqrt') return `√(${mathToPlain(n.nodes)})`;
      return `${wrap(n.num)}/${wrap(n.den)}`;
    })
    .join('');
}

/** Rough width of a formula in ems (bold sans): used to shrink long lines to fit the screen. */
export function estimateEm(nodes: MathNode[]): number {
  let em = 0;
  for (const n of nodes) {
    if (n.kind === 'text') {
      for (const ch of n.text) em += ch === ' ' ? 0.26 : /[·.,:;|()]/.test(ch) ? 0.36 : 0.6;
    } else if (n.kind === 'frac') {
      em += Math.max(estimateEm(n.num), estimateEm(n.den)) * 0.82 + 0.2;
    } else if (n.kind === 'sup') {
      em += estimateEm(n.nodes) * 0.62 + 0.05;
    } else {
      em += estimateEm(n.nodes) + 0.75;
    }
  }
  return em;
}
