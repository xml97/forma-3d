import { describe, expect, it } from 'vitest';
import { compileExpression, MathExpressionError } from '../src/math/expressionParser';

describe('compileExpression', () => {
  it('respects operator precedence and right-associative exponentiation', () => {
    expect(compileExpression('2 + 3 * 4').evaluate({})).toBe(14);
    expect(compileExpression('-2^2').evaluate({})).toBe(-4);
    expect(compileExpression('(-2)^2').evaluate({})).toBe(4);
    expect(compileExpression('2^3^2').evaluate({})).toBe(512);
  });

  it('supports implicit multiplication and constants', () => {
    expect(compileExpression('2x + 3y').evaluate({ x: 4, y: 5 })).toBe(23);
    expect(compileExpression('2(x + 1)').evaluate({ x: 3 })).toBe(8);
    expect(compileExpression('(x + 1)(x - 1)').evaluate({ x: 5 })).toBe(24);
    expect(compileExpression('2sin(pi / 2)').evaluate({})).toBeCloseTo(2, 6);
    expect(compileExpression('tau').evaluate({})).toBeCloseTo(Math.PI * 2, 6);
  });

  it('evaluates multi-argument mathematical functions', () => {
    expect(compileExpression('hypot(3, 4)').evaluate({})).toBe(5);
    expect(compileExpression('clamp(x, -1, 1)').evaluate({ x: 3.5 })).toBe(1);
    expect(compileExpression('max(x, y, 10)').evaluate({ x: 2, y: 15 })).toBe(15);
  });

  it('throws descriptive MathExpressionError on invalid syntax or unknown symbols', () => {
    expect(() => compileExpression('')).toThrow(MathExpressionError);
    expect(() => compileExpression('sin(x')).toThrow(MathExpressionError);
    expect(() => compileExpression('unknownVar + 1', ['x', 'y'])).toThrow(MathExpressionError);
    expect(() => compileExpression('sin(1, 2)')).toThrow(MathExpressionError);
    expect(() => compileExpression('sin + 1')).toThrow(MathExpressionError);
  });
});
