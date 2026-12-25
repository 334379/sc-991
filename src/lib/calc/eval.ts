import { CalcError, C, type Angle, type Base, type Box, type Node, type Val } from "./types";
import { snap } from "./format";

export type EvalCtx = {
  angle: Angle;
  complex: boolean;
  base: Base | null;
  vars: Record<string, Val>;
  consts: Record<string, number>;
  ans: Val;
  assign: Record<string, Val>;
  pair: { k: string; v: Val }[] | null;
};

type Tok =
  | { k: "val"; v: Val }
  | { k: "num"; text: string }
  | { k: "name"; name: string }
  | { k: "op"; op: string }
  | { k: "sym"; sym: string }
  | { k: "fn"; name: string }
  | { k: "post"; op: "!" | "%" }
  | { k: "pow"; exp: Val }
  | { k: "sci"; exp: Val };

const FN = new Set([
  "sin", "cos", "tan", "asin", "acos", "atan",
  "sinh", "cosh", "tanh", "asinh", "acosh", "atanh",
  "log", "ln", "abs", "arg", "sqrt", "RanInt", "Pol", "Rec", "NOT", "NEG",
]);

export function evaluate(box: Box, ctx: EvalCtx): Val {
  if (box.length === 0) throw new CalcError("Syntax ERROR");
  ctx.pair = null;
  const savedX = ctx.vars.X;
  try {
    return guard(parse(flatten(box, ctx), ctx), ctx);
  } finally {
    ctx.vars.X = savedX;
  }
}

function flatten(box: Box, ctx: EvalCtx): Tok[] {
  const out: Tok[] = [];
  for (const n of box) out.push(...nodeTok(n, ctx));
  return collapseDMS(out, ctx);
}

function nodeTok(n: Node, ctx: EvalCtx): Tok[] {
  switch (n.kind) {
    case "num":
      return [{ k: "num", text: n.text }];
    case "op":
      return [{ k: "op", op: n.op }];
    case "sym":
      return [{ k: "sym", sym: n.sym }];
    case "name":
      return [{ k: "name", name: n.name }];
    case "fn":
      return [{ k: "fn", name: n.name }];
    case "post":
      return [{ k: "post", op: n.op }];
    case "frac":
      return [{ k: "val", v: cdiv(evalBox(n.num, ctx), evalBox(n.den, ctx), ctx) }];
    case "sqrt": {
      const body = evalBox(n.body, ctx);
      if (n.index && n.index.length) {
        const idx = evalBox(n.index, ctx);
        return [{ k: "val", v: cpow(body, cdiv(C(1), idx, ctx), ctx) }];
      }
      return [{ k: "val", v: csqrt(body, ctx) }];
    }
    case "pow":
      return [{ k: "pow", exp: evalBox(n.exp, ctx) }];
    case "abs":
      return [{ k: "val", v: cabs(evalBox(n.body, ctx)) }];
    case "logb":
      return [{ k: "val", v: clogb(evalBox(n.arg, ctx), evalBox(n.base, ctx), ctx) }];
    case "sci":
      return [{ k: "sci", exp: evalBox(n.exp, ctx) }];
    case "intg":
      return [{ k: "val", v: integrate(n.fn, n.a, n.b, ctx) }];
    case "deriv":
      return [{ k: "val", v: derivative(n.fn, n.at, ctx) }];
    default:
      throw new CalcError("Syntax ERROR");
  }
}

function evalBox(box: Box, ctx: EvalCtx): Val {
  if (!box.length) throw new CalcError("Syntax ERROR");
  return parse(flatten(box, ctx), ctx);
}

function collapseDMS(toks: Tok[], ctx: EvalCtx): Tok[] {
  const out: Tok[] = [];
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.k === "num" && toks[i + 1]?.k === "sym" && (toks[i + 1] as { sym: string }).sym === "°") {
      let deg = parseNum(t.text, ctx);
      i += 2;
      if (toks[i]?.k === "num" && toks[i + 1]?.k === "sym" && (toks[i + 1] as { sym: string }).sym === "′") {
        deg += parseNum((toks[i] as { text: string }).text, ctx) / 60;
        i += 2;
        if (toks[i]?.k === "num" && toks[i + 1]?.k === "sym" && (toks[i + 1] as { sym: string }).sym === "″") {
          deg += parseNum((toks[i] as { text: string }).text, ctx) / 3600;
          i += 2;
        }
      }
      i -= 1;
      out.push({ k: "val", v: C(fromDeg(deg, ctx.angle)) });
    } else out.push(t);
  }
  return out;
}

function parseNum(text: string, ctx: EvalCtx): number {
  if (ctx.base) {
    const b = ctx.base === "HEX" ? 16 : ctx.base === "BIN" ? 2 : ctx.base === "OCT" ? 8 : 10;
    if (!text || !/^[0-9A-F]+$/i.test(text)) throw new CalcError("Syntax ERROR");
    const max = ctx.base === "HEX" ? 8 : ctx.base === "BIN" ? 32 : ctx.base === "OCT" ? 11 : 10;
    if (text.length > max) throw new CalcError("Range ERROR");
    const u = parseInt(text, b);
    if (!Number.isFinite(u)) throw new CalcError("Syntax ERROR");
    if (ctx.base === "DEC" && u > 2147483648) throw new CalcError("Range ERROR");
    return u | 0;
  }
  if (!/^(?:\d+\.?\d*|\.\d+)$/.test(text)) throw new CalcError("Syntax ERROR");
  const v = Number(text);
  if (!Number.isFinite(v)) throw new CalcError("Syntax ERROR");
  return v;
}

function parse(toks: Tok[], ctx: EvalCtx): Val {
  let i = 0;
  const peek = () => toks[i];
  const eat = () => toks[i++];

  const parseOr = (): Val => {
    let v = parseXor();
    while (peek()?.k === "op" && (peek() as { op: string }).op === "OR") {
      eat();
      v = bit(v, parseXor(), (a, b) => (a | b) | 0, ctx);
    }
    return v;
  };
  const parseXor = (): Val => {
    let v = parseAnd();
    while (peek()?.k === "op" && ((peek() as { op: string }).op === "XOR" || (peek() as { op: string }).op === "XNOR")) {
      const op = (eat() as { op: string }).op;
      const r = parseAnd();
      v = bit(v, r, (a, b) => (op === "XOR" ? a ^ b : ~(a ^ b)) | 0, ctx);
    }
    return v;
  };
  const parseAnd = (): Val => {
    let v = parseAdd();
    while (peek()?.k === "op" && (peek() as { op: string }).op === "AND") {
      eat();
      v = bit(v, parseAdd(), (a, b) => (a & b) | 0, ctx);
    }
    return v;
  };
  const parseAdd = (): Val => {
    let v = parseMul();
    while (peek()?.k === "op" && ((peek() as { op: string }).op === "+" || (peek() as { op: string }).op === "-")) {
      const op = (eat() as { op: string }).op;
      const r = parseMul();
      v = ctx.base ? C((op === "+" ? asInt(v) + asInt(r) : asInt(v) - asInt(r)) | 0) : op === "+" ? cadd(v, r) : csub(v, r);
    }
    return v;
  };
  const parseMul = (): Val => {
    let v = parseUnary();
    while (true) {
      const p = peek();
      if (p?.k === "op" && (p.op === "×" || p.op === "÷" || p.op === "P" || p.op === "C" || p.op === "∠")) {
        eat();
        const r = parseUnary();
        if (ctx.base && (p.op === "×" || p.op === "÷")) {
          const a = asInt(v);
          const b = asInt(r);
          if (p.op === "÷") {
            if (b === 0) throw new CalcError("Math ERROR");
            v = C((a / b) | 0);
          } else v = C(Math.imul(a, b));
        } else if (p.op === "×") v = cmul(v, r);
        else if (p.op === "÷") v = cdiv(v, r, ctx);
        else if (p.op === "P") v = C(npr(mustReal(v), mustReal(r)));
        else if (p.op === "C") v = C(ncr(mustReal(v), mustReal(r)));
        else v = fromPolar(v, r, ctx);
      } else if (p && startsPrimary(p)) {
        v = cmul(v, parseUnary());
      } else break;
    }
    return v;
  };
  const parseUnary = (): Val => {
    const p = peek();
    if (p?.k === "op" && p.op === "-") {
      eat();
      const v = parseUnary();
      return ctx.base ? C((-asInt(v)) | 0) : cneg(v);
    }
    if (p?.k === "fn" && (p.name === "NOT" || p.name === "NEG")) {
      eat();
      const v = parseUnary();
      if (p.name === "NEG") return ctx.base ? C((-asInt(v)) | 0) : cneg(v);
      return C((~asInt(v)) | 0);
    }
    return postfix();
  };
  const postfix = (): Val => {
    let v = primary();
    while (true) {
      const p = peek();
      if (p?.k === "pow") {
        eat();
        v = ctx.base ? C((asInt(v) ** asInt(p.exp)) | 0) : cpow(v, p.exp, ctx);
      } else if (p?.k === "post" && p.op === "!") {
        eat();
        v = C(factorial(mustReal(v)));
      } else if (p?.k === "post" && p.op === "%") {
        eat();
        v = cdiv(v, C(100), ctx);
      } else if (p?.k === "sci") {
        eat();
        v = cmul(v, cpow(C(10), p.exp, ctx));
      } else break;
    }
    return v;
  };
  const primary = (): Val => {
    const p = peek();
    if (!p) throw new CalcError("Syntax ERROR");
    if (p.k === "val") {
      eat();
      return p.v;
    }
    if (p.k === "num") {
      eat();
      return C(parseNum(p.text, ctx));
    }
    if (p.k === "name") {
      eat();
      return lookup(p.name, ctx);
    }
    if (p.k === "sci") {
      eat();
      return cpow(C(10), p.exp, ctx);
    }
    if (p.k === "fn") {
      eat();
      const args: Val[] = [];
      if (peek()?.k === "sym" && (peek() as { sym: string }).sym === "(") {
        eat();
        if (!(peek()?.k === "sym" && (peek() as { sym: string }).sym === ")")) {
          args.push(parseOr());
          while (peek()?.k === "sym" && (peek() as { sym: string }).sym === ",") {
            eat();
            args.push(parseOr());
          }
        }
        if (peek()?.k === "sym" && (peek() as { sym: string }).sym === ")") eat();
      } else if (peek() && startsPrimary(peek())) {
        args.push(parseUnary());
      } else throw new CalcError("Syntax ERROR");
      return callFn(p.name, args, ctx);
    }
    if (p.k === "sym" && p.sym === "(") {
      eat();
      const v = parseOr();
      if (peek()?.k === "sym" && (peek() as { sym: string }).sym === ")") eat();
      return v;
    }
    throw new CalcError("Syntax ERROR");
  };

  const v = parseOr();
  if (i < toks.length) throw new CalcError("Syntax ERROR");
  return ctx.base ? C(asInt(v)) : v;
}

function startsPrimary(t: Tok): boolean {
  if (t.k === "num" || t.k === "name" || t.k === "val" || t.k === "fn" || t.k === "sci") return true;
  return t.k === "sym" && t.sym === "(";
}

function lookup(name: string, ctx: EvalCtx): Val {
  if (name === "pi") return C(Math.PI);
  if (name === "e") return C(Math.E);
  if (name === "i") {
    if (!ctx.complex && !ctx.base) {
      /* still allow i; machine decides mode. value is i */
    }
    return C(0, 1);
  }
  if (name === "Ans") return ctx.ans;
  if (name === "Ran") return C(Math.random());
  if (name in ctx.consts) return C(ctx.consts[name]);
  if (name in ctx.vars) return ctx.vars[name];
  throw new CalcError("Syntax ERROR");
}

function callFn(name: string, args: Val[], ctx: EvalCtx): Val {
  const need = (n: number) => {
    if (args.length !== n) throw new CalcError("Argument ERROR");
  };
  if (ctx.base && name !== "NOT" && name !== "NEG") throw new CalcError("Math ERROR");
  switch (name) {
    case "sin":
      need(1);
      return csin(toRadV(args[0], ctx));
    case "cos":
      need(1);
      return ccos(toRadV(args[0], ctx));
    case "tan": {
      need(1);
      const z = toRadV(args[0], ctx);
      return cdiv(csin(z), ccos(z), ctx);
    }
    case "asin":
      need(1);
      return fromRadV(casin(args[0], ctx), ctx);
    case "acos":
      need(1);
      return fromRadV(cacos(args[0], ctx), ctx);
    case "atan":
      need(1);
      return fromRadV(catan(args[0], ctx), ctx);
    case "sinh":
      need(1);
      return csinh(args[0]);
    case "cosh":
      need(1);
      return ccosh(args[0]);
    case "tanh":
      need(1);
      return cdiv(csinh(args[0]), ccosh(args[0]), ctx);
    case "asinh":
      need(1);
      return casinh(args[0]);
    case "acosh":
      need(1);
      return cacosh(args[0], ctx);
    case "atanh":
      need(1);
      return catanh(args[0], ctx);
    case "log": {
      need(1);
      const z = clog(args[0], ctx);
      return cdiv(z, C(Math.LN10), ctx);
    }
    case "ln":
      need(1);
      return clog(args[0], ctx);
    case "abs":
      need(1);
      return cabs(args[0]);
    case "arg":
      need(1);
      return fromRadV(C(Math.atan2(args[0].im, args[0].re)), ctx);
    case "sqrt":
      need(1);
      return csqrt(args[0], ctx);
    case "RanInt": {
      need(2);
      const a = Math.ceil(mustReal(args[0]));
      const b = Math.floor(mustReal(args[1]));
      if (b < a) throw new CalcError("Argument ERROR");
      return C(a + Math.floor(Math.random() * (b - a + 1)));
    }
    case "Pol": {
      need(2);
      const x = mustReal(args[0]);
      const y = mustReal(args[1]);
      const r = Math.hypot(x, y);
      const th = fromRad(Math.atan2(y, x), ctx.angle);
      const rv = C(r);
      const tv = C(th);
      ctx.vars.X = rv;
      ctx.vars.Y = tv;
      ctx.assign.X = rv;
      ctx.assign.Y = tv;
      ctx.pair = [
        { k: "r", v: rv },
        { k: "θ", v: tv },
      ];
      return rv;
    }
    case "Rec": {
      need(2);
      const r = mustReal(args[0]);
      const th = toRad(mustReal(args[1]), ctx.angle);
      const xv = C(r * Math.cos(th));
      const yv = C(r * Math.sin(th));
      ctx.vars.X = xv;
      ctx.vars.Y = yv;
      ctx.assign.X = xv;
      ctx.assign.Y = yv;
      ctx.pair = [
        { k: "X", v: xv },
        { k: "Y", v: yv },
      ];
      return xv;
    }
    default:
      if (!FN.has(name)) throw new CalcError("Syntax ERROR");
      throw new CalcError("Syntax ERROR");
  }
}

function integrate(fn: Box, aBox: Box, bBox: Box, ctx: EvalCtx): Val {
  const a = mustReal(evalBox(aBox, ctx));
  const b = mustReal(evalBox(bBox, ctx));
  if (a === b) return C(0);
  const saved = ctx.vars.X;
  const f = (x: number) => {
    ctx.vars.X = C(x);
    return mustReal(evalBox(fn, ctx));
  };
  try {
    const fa = f(a);
    const fb = f(b);
    const fm = f((a + b) / 2);
    return C(simpson(f, a, b, fa, fm, fb, 0));
  } finally {
    ctx.vars.X = saved;
  }
}

function simpson(f: (x: number) => number, a: number, b: number, fa: number, fm: number, fb: number, depth: number): number {
  const m = (a + b) / 2;
  const h = (b - a) / 2;
  const m1 = (a + m) / 2;
  const m2 = (m + b) / 2;
  const f1 = f(m1);
  const f2 = f(m2);
  if (![fa, fb, fm, f1, f2].every(Number.isFinite)) throw new CalcError("Math ERROR");
  const left = (h / 6) * (fa + 4 * f1 + fm);
  const right = (h / 6) * (fm + 4 * f2 + fb);
  const whole = (h / 3) * (fa + 4 * fm + fb);
  if (depth > 10 || Math.abs(left + right - whole) <= 1e-8 * (1 + Math.abs(left + right))) return left + right;
  return simpson(f, a, m, fa, f1, fm, depth + 1) + simpson(f, m, b, fm, f2, fb, depth + 1);
}

function derivative(fn: Box, at: Box, ctx: EvalCtx): Val {
  const x = mustReal(evalBox(at, ctx));
  const saved = ctx.vars.X;
  const h = 1e-5 * (1 + Math.abs(x));
  const f = (z: number) => {
    ctx.vars.X = C(z);
    return mustReal(evalBox(fn, ctx));
  };
  try {
    const d = (f(x + h) - f(x - h)) / (2 * h);
    if (!Number.isFinite(d)) throw new CalcError("Math ERROR");
    return C(d);
  } finally {
    ctx.vars.X = saved;
  }
}

function mustReal(v: Val): number {
  if (Math.abs(v.im) > 1e-8 * (1 + Math.hypot(v.re, v.im))) throw new CalcError("Math ERROR");
  if (!Number.isFinite(v.re)) throw new CalcError("Math ERROR");
  return v.re;
}

function asInt(v: Val): number {
  const n = mustReal(v);
  if (!Number.isFinite(n)) throw new CalcError("Math ERROR");
  return n | 0;
}

function bit(a: Val, b: Val, op: (x: number, y: number) => number, ctx: EvalCtx): Val {
  if (!ctx.base) throw new CalcError("Math ERROR");
  return C(op(asInt(a), asInt(b)));
}

function toRad(x: number, angle: Angle): number {
  if (angle === "deg") return (x * Math.PI) / 180;
  if (angle === "gra") return (x * Math.PI) / 200;
  return x;
}
function fromRad(x: number, angle: Angle): number {
  if (angle === "deg") return (x * 180) / Math.PI;
  if (angle === "gra") return (x * 200) / Math.PI;
  return x;
}
function fromDeg(deg: number, angle: Angle): number {
  if (angle === "rad") return (deg * Math.PI) / 180;
  if (angle === "gra") return deg * (10 / 9);
  return deg;
}
function toRadV(v: Val, ctx: EvalCtx): Val {
  const f = ctx.angle === "deg" ? Math.PI / 180 : ctx.angle === "gra" ? Math.PI / 200 : 1;
  return cmul(v, C(f));
}
function fromRadV(v: Val, ctx: EvalCtx): Val {
  const f = ctx.angle === "deg" ? 180 / Math.PI : ctx.angle === "gra" ? 200 / Math.PI : 1;
  return cmul(v, C(f));
}
function fromPolar(mag: Val, ang: Val, ctx: EvalCtx): Val {
  const r = mustReal(mag);
  const th = toRad(mustReal(ang), ctx.angle);
  return guard(C(r * Math.cos(th), r * Math.sin(th)), ctx);
}

export function cadd(a: Val, b: Val): Val {
  return C(a.re + b.re, a.im + b.im);
}
export function csub(a: Val, b: Val): Val {
  return C(a.re - b.re, a.im - b.im);
}
export function cmul(a: Val, b: Val): Val {
  return C(a.re * b.re - a.im * b.im, a.re * b.im + a.im * b.re);
}
export function cdiv(a: Val, b: Val, ctx?: EvalCtx): Val {
  const d = b.re * b.re + b.im * b.im;
  if (d === 0 || !Number.isFinite(d)) throw new CalcError("Math ERROR");
  const v = C((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
  return ctx ? guard(v, ctx) : v;
}
export function cneg(a: Val): Val {
  return C(-a.re, -a.im);
}
export function cabs(a: Val): Val {
  return C(Math.hypot(a.re, a.im));
}

function guard(v: Val, ctx: EvalCtx): Val {
  if (!Number.isFinite(v.re) || !Number.isFinite(v.im)) throw new CalcError("Math ERROR");
  if (!ctx.complex && Math.abs(v.im) > 1e-8 * (1 + Math.hypot(v.re, v.im))) throw new CalcError("Math ERROR");
  if (ctx.complex && Math.abs(v.im) < 1e-10 * (1 + Math.abs(v.re))) return C(snap(v.re), 0);
  return C(snap(v.re), snap(v.im));
}

export function cpow(a: Val, b: Val, ctx: EvalCtx): Val {
  if (Math.abs(a.im) < 1e-12 && Math.abs(b.im) < 1e-12) {
    const rp = realPow(a.re, b.re);
    if (rp !== null) return guard(C(rp), ctx);
    if (!ctx.complex) throw new CalcError("Math ERROR");
  }
  if (Math.abs(a.re) < 1e-15 && Math.abs(a.im) < 1e-15) {
    if (b.re > 0 && Math.abs(b.im) < 1e-12) return C(0);
    throw new CalcError("Math ERROR");
  }
  return guard(cexp(cmul(b, clog(a, ctx))), ctx);
}

function realPow(a: number, b: number): number | null {
  if (a === 0) {
    if (b > 0) return 0;
    return null;
  }
  if (Number.isInteger(b)) {
    const v = Math.pow(a, b);
    return Number.isFinite(v) ? v : null;
  }
  if (a < 0) {
    const f = rationalPow(b);
    if (!f) return null;
    if (f.d % 2 === 0) return null;
    const root = -Math.pow(-a, 1 / f.d);
    const v = f.n >= 0 ? Math.pow(root, f.n) : 1 / Math.pow(root, -f.n);
    return Number.isFinite(v) ? v : null;
  }
  const v = Math.pow(a, b);
  return Number.isFinite(v) ? v : null;
}

function rationalPow(b: number): { n: number; d: number } | null {
  for (let d = 1; d <= 12; d++) {
    const n = Math.round(b * d);
    if (Math.abs(n / d - b) < 1e-8) return { n, d };
  }
  return null;
}

function clog(z: Val, ctx: EvalCtx): Val {
  const r = Math.hypot(z.re, z.im);
  if (r === 0) throw new CalcError("Math ERROR");
  return guard(C(Math.log(r), Math.atan2(z.im, z.re)), { ...ctx, complex: true });
}
function cexp(z: Val): Val {
  const m = Math.exp(z.re);
  if (!Number.isFinite(m)) throw new CalcError("Math ERROR");
  return C(m * Math.cos(z.im), m * Math.sin(z.im));
}
function csqrt(z: Val, ctx: EvalCtx): Val {
  if (Math.abs(z.im) < 1e-12) {
    if (z.re < 0) {
      if (!ctx.complex) throw new CalcError("Math ERROR");
      return C(0, Math.sqrt(-z.re));
    }
    return C(Math.sqrt(z.re));
  }
  if (!ctx.complex) throw new CalcError("Math ERROR");
  const r = Math.hypot(z.re, z.im);
  const re = Math.sqrt((r + z.re) / 2);
  const im = Math.sqrt((r - z.re) / 2);
  return C(re, z.im < 0 ? -im : im);
}
function csin(z: Val): Val {
  return C(Math.sin(z.re) * Math.cosh(z.im), Math.cos(z.re) * Math.sinh(z.im));
}
function ccos(z: Val): Val {
  return C(Math.cos(z.re) * Math.cosh(z.im), -Math.sin(z.re) * Math.sinh(z.im));
}
function csinh(z: Val): Val {
  return C(Math.sinh(z.re) * Math.cos(z.im), Math.cosh(z.re) * Math.sin(z.im));
}
function ccosh(z: Val): Val {
  return C(Math.cosh(z.re) * Math.cos(z.im), Math.sinh(z.re) * Math.sin(z.im));
}
function casin(z: Val, ctx: EvalCtx): Val {
  if (Math.abs(z.im) < 1e-12 && z.re >= -1 && z.re <= 1) return C(Math.asin(z.re));
  if (!ctx.complex) throw new CalcError("Math ERROR");
  const i = C(0, 1);
  return cmul(cneg(i), clog(cadd(cmul(i, z), csqrt(csub(C(1), cmul(z, z)), { ...ctx, complex: true })), { ...ctx, complex: true }));
}
function cacos(z: Val, ctx: EvalCtx): Val {
  if (Math.abs(z.im) < 1e-12 && z.re >= -1 && z.re <= 1) return C(Math.acos(z.re));
  if (!ctx.complex) throw new CalcError("Math ERROR");
  return csub(C(Math.PI / 2), casin(z, ctx));
}
function catan(z: Val, ctx: EvalCtx): Val {
  if (Math.abs(z.im) < 1e-12) return C(Math.atan(z.re));
  if (!ctx.complex) throw new CalcError("Math ERROR");
  const i = C(0, 1);
  const a = clog(csub(C(1), cmul(i, z)), ctx);
  const b = clog(cadd(C(1), cmul(i, z)), ctx);
  return cmul(C(0, 0.5), csub(a, b));
}
function casinh(z: Val): Val {
  if (Math.abs(z.im) < 1e-12) return C(Math.asinh(z.re));
  return clog(cadd(z, csqrt(cadd(cmul(z, z), C(1)), { angle: "rad", complex: true, base: null, vars: {}, consts: {}, ans: C(0), assign: {}, pair: null })), {
    angle: "rad",
    complex: true,
    base: null,
    vars: {},
    consts: {},
    ans: C(0),
    assign: {},
    pair: null,
  });
}
function cacosh(z: Val, ctx: EvalCtx): Val {
  if (Math.abs(z.im) < 1e-12 && z.re >= 1) return C(Math.acosh(z.re));
  if (!ctx.complex && z.re < 1) throw new CalcError("Math ERROR");
  return clog(cadd(z, csqrt(csub(cmul(z, z), C(1)), ctx)), ctx);
}
function catanh(z: Val, ctx: EvalCtx): Val {
  if (Math.abs(z.im) < 1e-12 && Math.abs(z.re) < 1) return C(Math.atanh(z.re));
  if (!ctx.complex) throw new CalcError("Math ERROR");
  return cmul(C(0.5), csub(clog(cadd(C(1), z), ctx), clog(csub(C(1), z), ctx)));
}
function clogb(arg: Val, base: Val, ctx: EvalCtx): Val {
  return cdiv(clog(arg, ctx), clog(base, ctx), ctx);
}

function factorial(n: number): number {
  if (!Number.isFinite(n) || n < 0 || !Number.isInteger(n) || n > 170) throw new CalcError("Math ERROR");
  let v = 1;
  for (let i = 2; i <= n; i++) v *= i;
  return v;
}
function npr(n: number, r: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) throw new CalcError("Math ERROR");
  let v = 1;
  for (let i = 0; i < r; i++) v *= n - i;
  return v;
}
function ncr(n: number, r: number): number {
  if (!Number.isInteger(n) || !Number.isInteger(r) || n < 0 || r < 0 || r > n) throw new CalcError("Math ERROR");
  const k = Math.min(r, n - r);
  let v = 1;
  for (let i = 1; i <= k; i++) v = (v * (n - k + i)) / i;
  return v;
}

export function makeCtx(partial: Partial<EvalCtx> & Pick<EvalCtx, "vars" | "ans">): EvalCtx {
  return {
    angle: partial.angle ?? "deg",
    complex: partial.complex ?? false,
    base: partial.base ?? null,
    vars: partial.vars,
    consts: partial.consts ?? {},
    ans: partial.ans,
    assign: {},
    pair: null,
  };
}

export function freeVars(box: Box, bound = new Set<string>()): string[] {
  const found: string[] = [];
  const walk = (b: Box, boundNow: Set<string>) => {
    for (const n of b) {
      if (n.kind === "name" && /^[A-FXYM]$/.test(n.name) && !boundNow.has(n.name) && !found.includes(n.name)) found.push(n.name);
      if (n.kind === "frac") {
        walk(n.num, boundNow);
        walk(n.den, boundNow);
      } else if (n.kind === "sqrt") {
        if (n.index) walk(n.index, boundNow);
        walk(n.body, boundNow);
      } else if (n.kind === "pow") walk(n.exp, boundNow);
      else if (n.kind === "abs") walk(n.body, boundNow);
      else if (n.kind === "logb") {
        walk(n.base, boundNow);
        walk(n.arg, boundNow);
      } else if (n.kind === "sci") walk(n.exp, boundNow);
      else if (n.kind === "intg" || n.kind === "deriv") {
        const next = new Set(boundNow);
        next.add("X");
        walk(n.kind === "intg" ? n.fn : n.fn, next);
        if (n.kind === "intg") {
          walk(n.a, boundNow);
          walk(n.b, boundNow);
        } else walk(n.at, boundNow);
      }
    }
  };
  walk(box, bound);
  return found;
}
