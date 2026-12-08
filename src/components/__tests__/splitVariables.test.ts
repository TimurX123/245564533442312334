import { splitVariables } from '../ui';

const italic = (text: string) => splitVariables(text).filter((p) => p.variable).map((p) => p.text);

describe('splitVariables', () => {
  it('italicises single variables and products of variables', () => {
    expect(italic('2x + y²')).toEqual(['x', 'y']);
    expect(italic('D = b² − 4ac')).toEqual(['D', 'b', 'ac']);
    expect(italic('(a + b)² = a² + 2ab + b²')).toEqual(['a', 'b', 'a', 'ab', 'b']);
  });

  it('keeps function names upright', () => {
    expect(italic('sin x + log y')).toEqual(['x', 'y']);
  });

  it('round-trips the text', () => {
    const s = '(x + 5)² = x² + ?x + 25 · sin α';
    expect(splitVariables(s).map((p) => p.text).join('')).toBe(s);
  });
});
