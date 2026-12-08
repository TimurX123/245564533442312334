import { mathToPlain, parseMath } from '../mathParse';

const plain = (s: string) => mathToPlain(parseMath(s));

describe('parseMath', () => {
  it('keeps simple fractions as before', () => {
    expect(parseMath('3/4')).toEqual([{ kind: 'frac', num: [{ kind: 'text', text: '3' }], den: [{ kind: 'text', text: '4' }] }]);
    expect(plain('−3/4 + x/2')).toBe('−3/4 + x/2');
    expect(plain('(p/2)²')).toBe('(p/2)²');
    expect(plain('2 1/3')).toBe('2 1/3');
  });

  it('builds multi-storey fractions from braces', () => {
    expect(plain('{1 + 1/2}/{3 − 1/4}')).toBe('(1 + 1/2)/(3 − 1/4)');
    expect(plain('1 + 1/{1 + 1/{1 + 1/2}}')).toBe('1 + 1/(1 + 1/(1 + 1/2))');
    const [f] = parseMath('{a + b}/{c}');
    expect(f.kind).toBe('frac');
  });

  it('drops braces that only group', () => {
    expect(plain('{x + 1} · 2')).toBe('x + 1 · 2');
  });

  it('reads powers and roots', () => {
    expect(plain('2^5 · 2^{−3}')).toBe('2^5 · 2^(−3)');
    expect(plain('x^−2')).toBe('x^(−2)');
    expect(plain('√{x + 1} = 3')).toBe('√(x + 1) = 3');
    expect(plain('2√{3}')).toBe('2√(3)');
    expect(plain('√2/2')).toBe('√2/2');
    expect(plain('√{3}/{2}')).toBe('(√(3))/2');
  });

  it('leaves odd input alone', () => {
    expect(plain('a / b')).toBe('a / b');
    expect(plain('{1 + 2')).toBe('{1 + 2');
    expect(plain('3/')).toBe('3/');
  });
});
