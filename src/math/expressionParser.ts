export class MathExpressionError extends Error {
  readonly position: number;

  constructor(message: string, position = 0) {
    super(message);
    this.name = 'MathExpressionError';
    this.position = position;
  }
}

type Token =
  | { type: 'number'; value: number; pos: number }
  | { type: 'ident'; value: string; pos: number }
  | { type: 'op'; value: '+' | '-' | '*' | '/' | '^'; pos: number }
  | { type: 'lparen'; pos: number }
  | { type: 'rparen'; pos: number }
  | { type: 'comma'; pos: number };

export type AstNode =
  | { type: 'number'; value: number }
  | { type: 'var'; name: string }
  | { type: 'unary'; op: '+' | '-'; arg: AstNode }
  | { type: 'binary'; op: '+' | '-' | '*' | '/' | '^'; left: AstNode; right: AstNode }
  | { type: 'call'; name: string; args: AstNode[] };

export type EvalVariables = Record<string, number>;

export interface CompiledExpression {
  source: string;
  ast: AstNode;
  evaluate: (vars: EvalVariables) => number;
}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

const FUNCTIONS: Record<string, { minArgs: number; maxArgs: number; fn: (...args: number[]) => number }> = {
  sin: { minArgs: 1, maxArgs: 1, fn: Math.sin },
  cos: { minArgs: 1, maxArgs: 1, fn: Math.cos },
  tan: { minArgs: 1, maxArgs: 1, fn: Math.tan },
  asin: { minArgs: 1, maxArgs: 1, fn: Math.asin },
  acos: { minArgs: 1, maxArgs: 1, fn: Math.acos },
  atan: { minArgs: 1, maxArgs: 1, fn: Math.atan },
  atan2: { minArgs: 2, maxArgs: 2, fn: Math.atan2 },
  sinh: { minArgs: 1, maxArgs: 1, fn: Math.sinh },
  cosh: { minArgs: 1, maxArgs: 1, fn: Math.cosh },
  tanh: { minArgs: 1, maxArgs: 1, fn: Math.tanh },
  sqrt: { minArgs: 1, maxArgs: 1, fn: Math.sqrt },
  abs: { minArgs: 1, maxArgs: 1, fn: Math.abs },
  exp: { minArgs: 1, maxArgs: 1, fn: Math.exp },
  log: { minArgs: 1, maxArgs: 1, fn: Math.log },
  ln: { minArgs: 1, maxArgs: 1, fn: Math.log },
  log10: { minArgs: 1, maxArgs: 1, fn: Math.log10 },
  floor: { minArgs: 1, maxArgs: 1, fn: Math.floor },
  ceil: { minArgs: 1, maxArgs: 1, fn: Math.ceil },
  round: { minArgs: 1, maxArgs: 1, fn: Math.round },
  sign: { minArgs: 1, maxArgs: 1, fn: Math.sign },
  min: { minArgs: 2, maxArgs: 8, fn: (...args) => Math.min(...args) },
  max: { minArgs: 2, maxArgs: 8, fn: (...args) => Math.max(...args) },
  hypot: { minArgs: 2, maxArgs: 3, fn: (...args) => Math.hypot(...args) },
  clamp: {
    minArgs: 3,
    maxArgs: 3,
    fn: (val, lo, hi) => Math.min(hi, Math.max(lo, val)),
  },
};

function tokenize(input: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if ((ch >= '0' && ch <= '9') || (ch === '.' && i + 1 < input.length && input[i + 1] >= '0' && input[i + 1] <= '9')) {
      const start = i;
      let hasDot = false;
      while (i < input.length) {
        const c = input[i];
        if (c >= '0' && c <= '9') {
          i++;
        } else if (c === '.' && !hasDot) {
          hasDot = true;
          i++;
        } else {
          break;
        }
      }
      if (i < input.length && (input[i] === 'e' || input[i] === 'E')) {
        const expStart = i;
        i++;
        if (i < input.length && (input[i] === '+' || input[i] === '-')) {
          i++;
        }
        const digitsStart = i;
        while (i < input.length && input[i] >= '0' && input[i] <= '9') {
          i++;
        }
        if (i === digitsStart) {
          throw new MathExpressionError(`Invalid scientific notation at position ${expStart}`, expStart);
        }
      }
      const num = Number(input.slice(start, i));
      if (!Number.isFinite(num)) {
        throw new MathExpressionError(`Invalid number at position ${start}`, start);
      }
      tokens.push({ type: 'number', value: num, pos: start });
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      const start = i;
      i++;
      while (i < input.length && /[a-zA-Z0-9_]/.test(input[i])) {
        i++;
      }
      tokens.push({ type: 'ident', value: input.slice(start, i).toLowerCase(), pos: start });
      continue;
    }

    if (ch === '+' || ch === '-' || ch === '*' || ch === '/' || ch === '^') {
      tokens.push({ type: 'op', value: ch, pos: i });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', pos: i });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen', pos: i });
      i++;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'comma', pos: i });
      i++;
      continue;
    }

    throw new MathExpressionError(`Unexpected character "${ch}" at position ${i}`, i);
  }

  return insertImplicitMultiplication(tokens);
}

function insertImplicitMultiplication(tokens: Token[]): Token[] {
  const result: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const curr = tokens[i];
    if (i > 0) {
      const prev = tokens[i - 1];
      const prevIsValue =
        prev.type === 'number' ||
        prev.type === 'rparen' ||
        (prev.type === 'ident' && !(curr.type === 'lparen' && prev.value in FUNCTIONS));
      const currStartsValue = curr.type === 'number' || curr.type === 'ident' || curr.type === 'lparen';
      if (prevIsValue && currStartsValue) {
        result.push({ type: 'op', value: '*', pos: curr.pos });
      }
    }
    result.push(curr);
  }
  return result;
}

class Parser {
  private readonly tokens: Token[];
  private readonly allowedVars: Set<string>;
  private index = 0;

  constructor(tokens: Token[], allowedVars: Iterable<string>) {
    this.tokens = tokens;
    this.allowedVars = new Set(Array.from(allowedVars, (v) => v.toLowerCase()));
  }

  private peek(): Token | undefined {
    return this.tokens[this.index];
  }

  private consume(): Token {
    return this.tokens[this.index++];
  }

  parse(): AstNode {
    if (this.tokens.length === 0) {
      throw new MathExpressionError('Expression cannot be empty', 0);
    }
    const expr = this.parseAddSub();
    if (this.index < this.tokens.length) {
      const extra = this.tokens[this.index];
      throw new MathExpressionError(`Unexpected token at position ${extra.pos}`, extra.pos);
    }
    return expr;
  }

  private parseAddSub(): AstNode {
    let left = this.parseMulDiv();
    while (true) {
      const tok = this.peek();
      if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
        this.consume();
        const right = this.parseMulDiv();
        left = { type: 'binary', op: tok.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseMulDiv(): AstNode {
    let left = this.parseUnary();
    while (true) {
      const tok = this.peek();
      if (tok?.type === 'op' && (tok.value === '*' || tok.value === '/')) {
        this.consume();
        const right = this.parseUnary();
        left = { type: 'binary', op: tok.value, left, right };
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(): AstNode {
    const tok = this.peek();
    if (tok?.type === 'op' && (tok.value === '+' || tok.value === '-')) {
      this.consume();
      return { type: 'unary', op: tok.value, arg: this.parseUnary() };
    }
    return this.parsePower();
  }

  private parsePower(): AstNode {
    const base = this.parsePrimary();
    const tok = this.peek();
    if (tok?.type === 'op' && tok.value === '^') {
      this.consume();
      const exponent = this.parseUnary();
      return { type: 'binary', op: '^', left: base, right: exponent };
    }
    return base;
  }

  private parsePrimary(): AstNode {
    const tok = this.peek();
    if (!tok) {
      throw new MathExpressionError('Unexpected end of expression', 0);
    }

    if (tok.type === 'number') {
      this.consume();
      return { type: 'number', value: tok.value };
    }

    if (tok.type === 'lparen') {
      this.consume();
      const inner = this.parseAddSub();
      const close = this.peek();
      if (close?.type !== 'rparen') {
        throw new MathExpressionError(`Missing closing parenthesis for "(" at position ${tok.pos}`, tok.pos);
      }
      this.consume();
      return inner;
    }

    if (tok.type === 'ident') {
      this.consume();
      const next = this.peek();

      if (next?.type === 'lparen') {
        const fnSpec = FUNCTIONS[tok.value];
        if (!fnSpec) {
          throw new MathExpressionError(`Unknown function "${tok.value}" at position ${tok.pos}`, tok.pos);
        }
        this.consume(); // consume '('
        const args: AstNode[] = [];
        if (this.peek()?.type !== 'rparen') {
          args.push(this.parseAddSub());
          while (this.peek()?.type === 'comma') {
            this.consume();
            args.push(this.parseAddSub());
          }
        }
        const close = this.peek();
        if (close?.type !== 'rparen') {
          throw new MathExpressionError(`Expected ")" after arguments to "${tok.value}"`, tok.pos);
        }
        this.consume();
        if (args.length < fnSpec.minArgs || args.length > fnSpec.maxArgs) {
          throw new MathExpressionError(
            `Function "${tok.value}" expects ${fnSpec.minArgs === fnSpec.maxArgs ? fnSpec.minArgs : `${fnSpec.minArgs}–${fnSpec.maxArgs}`} arguments, got ${args.length}`,
            tok.pos,
          );
        }
        return { type: 'call', name: tok.value, args };
      }

      if (tok.value in CONSTANTS) {
        return { type: 'number', value: CONSTANTS[tok.value] };
      }

      if (this.allowedVars.has(tok.value)) {
        return { type: 'var', name: tok.value };
      }

      if (tok.value in FUNCTIONS) {
        throw new MathExpressionError(`Function "${tok.value}" must be called with parentheses`, tok.pos);
      }

      throw new MathExpressionError(`Unknown variable "${tok.value}" at position ${tok.pos}`, tok.pos);
    }

    throw new MathExpressionError(`Unexpected token at position ${tok.pos}`, tok.pos);
  }
}

function evaluateAst(node: AstNode, vars: EvalVariables): number {
  switch (node.type) {
    case 'number':
      return node.value;
    case 'var':
      return vars[node.name] ?? Number.NaN;
    case 'unary': {
      const v = evaluateAst(node.arg, vars);
      return node.op === '-' ? -v : v;
    }
    case 'binary': {
      const l = evaluateAst(node.left, vars);
      const r = evaluateAst(node.right, vars);
      switch (node.op) {
        case '+':
          return l + r;
        case '-':
          return l - r;
        case '*':
          return l * r;
        case '/':
          return l / r;
        case '^':
          return Math.pow(l, r);
      }
    }
    case 'call': {
      const fnSpec = FUNCTIONS[node.name];
      const args = node.args.map((arg) => evaluateAst(arg, vars));
      return fnSpec.fn(...args);
    }
  }
}

export function compileExpression(
  source: string,
  allowedVars: Iterable<string> = ['x', 'y', 'u', 'v', 'r', 'theta', 't'],
): CompiledExpression {
  const trimmed = source.trim();
  const tokens = tokenize(trimmed);
  const parser = new Parser(tokens, allowedVars);
  const ast = parser.parse();
  return {
    source: trimmed,
    ast,
    evaluate: (vars: EvalVariables) => evaluateAst(ast, vars),
  };
}
