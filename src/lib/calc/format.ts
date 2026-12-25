import { C, type Fmt, type NumOut, type Pretty, type Val } from "./types";

export function snap(x: number): number {
  if (!isFinite(x)) return x;
  if (Math.abs(x) < 1e-12) return 0;
  const s = Number(x.toPrecision(12));
  return Object.is(s, -0) ? 0 : s;
}

export function isNearInt(x: number): boolean {
  return Math.abs(x - Math.round(x)) < 1e-9 * (1 + Math.abs(x));
}

export function approxFrac(x: number, maxDen: number): { n: number; d: number } | null {
  if (!isFinite(x)) return null;
  const sign = x < 0 ? -1 : 1;
  const ax = Math.abs(x);
  let r = ax;
  let a = Math.floor(r);
  let h0 = 0;
  let h1 = 1;
  let k0 = 1;
  let k1 = 0;
  for (let i = 0; i < 20; i++) {
    const h = a * h1 + h0;
    const k = a * k1 + k0;
    if (k > maxDen) return null;
    h0 = h1;
    h1 = h;
    k0 = k1;
    k1 = k;
    if (Math.abs(h / k - ax) <= 1e-9 * (1 + ax)) return { n: sign * h, d: k };
    const frac = r - a;
    if (frac < 1e-12) return null;
    r = 1 / frac;
    if (!isFinite(r)) return null;
    a = Math.floor(r + 1e-12);
  }
  return null;
}

function digitsOf(x: number, sig: number): { digits: string; exp: number; sign: string } {
  const sign = x < 0 ? "-" : "";
  const ax = Math.abs(x);
  if (ax === 0) return { digits: "0", exp: 0, sign: "" };
  const exp = Math.floor(Math.log10(ax));
  let scaled = ax / 10 ** (exp - (sig - 1));
  let di = Math.round(scaled);
  let e = exp;
  const lim = 10 ** sig;
  if (di >= lim) {
    di = Math.round(di / 10);
    e += 1;
  }
  return { digits: String(di).padStart(sig, "0"), exp: e, sign };
}

function fromDigits(digits: string, exp: number, sign: string): NumOut {
  const sig = digits.length;
  if (exp >= -4 && exp < sig && exp > -sig) {
    if (exp >= sig - 1) {
      const int = digits + "0".repeat(exp - (sig - 1));
      return { t: "plain", s: sign + int.replace(/^0+(?=\d)/, "") };
    }
    if (exp >= 0) {
      const ip = digits.slice(0, exp + 1);
      let fp = digits.slice(exp + 1).replace(/0+$/, "");
      return { t: "plain", s: sign + ip + (fp ? "." + fp : "") };
    }
    const zeros = "0".repeat(-exp - 1);
    const fp = (zeros + digits).replace(/0+$/, "");
    return { t: "plain", s: sign + "0." + fp };
  }
  const m = digits[0] + (digits.length > 1 ? "." + digits.slice(1).replace(/0+$/, "") : "");
  const man = m.endsWith(".") ? m.slice(0, -1) : m;
  return { t: "sci", m: sign + (man || "0"), e: exp };
}

export function formatReal(x0: number, fmt: Fmt, eng = 0): NumOut {
  const x = snap(x0);
  if (!isFinite(x)) return { t: "plain", s: "Math ERROR" };
  if (x === 0) return { t: "plain", s: "0" };
  if (fmt.k === "fix") {
    const s = x.toFixed(fmt.d);
    return { t: "plain", s: s === "-0" || s === "-0." + "0".repeat(fmt.d) ? s.replace("-", "") || "0" : s.replace(/^-0$/, "0") };
  }
  if (fmt.k === "sci") {
    const sig = fmt.d === 0 ? 10 : fmt.d;
    const d = digitsOf(x, sig);
    const m = d.digits[0] + (sig > 1 ? "." + d.digits.slice(1) : "");
    return { t: "sci", m: d.sign + m, e: d.exp };
  }
  if (eng !== 0 || wantEng(x, fmt.n)) {
    return formatEng(x, eng, fmt.n);
  }
  const small = fmt.n === 1 ? 1e-2 : 1e-9;
  const ax = Math.abs(x);
  if (ax >= 1e10 || (ax > 0 && ax < small)) {
    const d = digitsOf(x, 10);
    return fromDigits(trimSig(d.digits), d.exp, d.sign);
  }
  const d = digitsOf(x, 10);
  return fromDigits(trimSig(d.digits), d.exp, d.sign);
}

function trimSig(digits: string): string {
  const t = digits.replace(/0+$/, "");
  return t.length ? t : "0";
}

function wantEng(x: number, _n: 1 | 2): boolean {
  return false && x === 0;
}

function formatEng(x: number, shift: number, norm: 1 | 2): NumOut {
  const ax = Math.abs(x);
  let exp = Math.floor(Math.log10(ax));
  let eng = exp - ((((exp % 3) + 3) % 3));
  eng += shift * 3;
  const man = x / 10 ** eng;
  const small = norm === 1 ? 1e-2 : 1e-9;
  if (shift === 0 && Math.abs(x) < 1e10 && Math.abs(x) >= small) {
    return formatReal(x, { k: "norm", n: norm }, 0);
  }
  const d = digitsOf(man, 10);
  const plain = fromDigits(trimSig(d.digits), d.exp, d.sign);
  const m = plain.t === "plain" ? plain.s : plain.m;
  return { t: "sci", m, e: eng + (plain.t === "sci" ? plain.e : 0) };
}

export function numToString(n: NumOut): string {
  if (n.t === "plain") return n.s;
  return `${n.m}×10^${n.e}`;
}

export function prettyReal(x0: number, fmt: Fmt, mixed: boolean): Pretty {
  const x = snap(x0);
  if (!isFinite(x)) return { t: "err", s: "Math ERROR" };
  if (fmt.k !== "norm") return { t: "num", n: formatReal(x, fmt) };
  if (x === 0) return { t: "num", n: { t: "plain", s: "0" } };

  const pi = Math.PI;
  const over = x / pi;
  const fp = approxFrac(over, 60);
  if (fp && Math.abs(fp.n / fp.d - over) <= 1e-9 * (1 + Math.abs(over)) && Math.abs(fp.n) <= 120) {
    return { t: "pi", sign: fp.n < 0 ? "-" : "", n: String(Math.abs(fp.n)), d: String(fp.d) };
  }

  for (let rad = 2; rad <= 80; rad++) {
    const rt = Math.sqrt(rad);
    if (Math.abs(rt - Math.round(rt)) < 1e-9) continue;
    const c = x / rt;
    const f = approxFrac(c, 24);
    if (!f || f.d > 12 || Math.abs(f.n) > 48) continue;
    if (Math.abs(f.n / f.d - c) > 1e-9 * (1 + Math.abs(c))) continue;
    return {
      t: "sqrt",
      sign: f.n < 0 ? "-" : "",
      n: String(Math.abs(f.n)),
      d: String(f.d),
      rad: String(rad),
    };
  }

  if (isNearInt(x) && Math.abs(x) < 1e12) {
    return { t: "num", n: { t: "plain", s: String(Math.round(x)) } };
  }
  const fr = approxFrac(x, 4096);
  if (fr && fr.d > 1 && fr.d <= 4096 && Math.abs(fr.n) < 1e9 && Math.abs(fr.n / fr.d - x) <= 1e-9 * (1 + Math.abs(x))) {
    return fracPretty(fr.n, fr.d, mixed);
  }
  return { t: "num", n: formatReal(x, fmt) };
}

export function fracPretty(n: number, d: number, mixed: boolean): Pretty {
  const sign = n < 0 ? -1 : 1;
  let an = Math.abs(n);
  const ad = Math.abs(d);
  const g = gcd(an, ad);
  an /= g;
  const dd = ad / g;
  if (dd === 1) return { t: "num", n: { t: "plain", s: String(sign * an) } };
  if (mixed && an > dd) {
    const whole = Math.floor(an / dd);
    const rem = an % dd;
    return { t: "frac", whole: String(sign * whole), n: String(rem), d: String(dd) };
  }
  return { t: "frac", whole: null, n: String(sign < 0 ? -an : an), d: String(dd) };
}

function gcd(a: number, b: number): number {
  let x = Math.abs(a);
  let y = Math.abs(b);
  while (y) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x || 1;
}

export function realOf(v: Val, allow: boolean): number {
  if (!allow && Math.abs(v.im) > 1e-9 * (1 + Math.abs(v.re))) {
    throw new Error("Math ERROR");
  }
  return snap(v.re);
}

export function formatComplex(v: Val, polar: boolean, angle: "deg" | "rad" | "gra", fmt: Fmt): string {
  const re = snap(v.re);
  const im = snap(v.im);
  if (Math.abs(im) < 1e-10 * (1 + Math.abs(re))) return numToString(formatReal(re, fmt));
  if (polar) {
    const r = Math.hypot(re, im);
    let th = Math.atan2(im, re);
    if (angle === "deg") th *= 180 / Math.PI;
    else if (angle === "gra") th *= 200 / Math.PI;
    return `${numToString(formatReal(r, fmt))}∠${numToString(formatReal(th, fmt))}`;
  }
  if (Math.abs(re) < 1e-10 * (1 + Math.abs(im))) {
    const mag = numToString(formatReal(im, fmt));
    return mag === "1" ? "i" : mag === "-1" ? "-i" : mag + "i";
  }
  const left = numToString(formatReal(re, fmt));
  const sign = im < 0 ? "-" : "+";
  const av = Math.abs(im);
  const right = av === 1 ? "i" : numToString(formatReal(av, fmt)) + "i";
  return `${left}${sign}${right}`;
}

export function decimalPretty(x: number, fmt: Fmt, eng = 0): Pretty {
  return { t: "num", n: formatReal(x, fmt, eng) };
}

export function zeroVal(): Val {
  return C(0);
}
