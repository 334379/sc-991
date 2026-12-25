import { CalcError, C, type Val } from "./types";

export function factorize(n0: number): string | null {
  if (!Number.isFinite(n0)) return null;
  const n = Math.round(n0);
  if (Math.abs(n - n0) > 1e-6 || n < 2 || n > 1e12) return null;
  let x = n;
  const parts: string[] = [];
  const tryP = (p: number) => {
    let c = 0;
    while (x % p === 0) {
      x = Math.floor(x / p);
      c += 1;
    }
    if (c === 1) parts.push(String(p));
    else if (c > 1) parts.push(`${p}^${c}`);
  };
  tryP(2);
  tryP(3);
  for (let p = 5; p * p <= x && p < 1e6; p += p % 6 === 5 ? 2 : 4) tryP(p);
  if (x > 1) parts.push(String(x));
  return parts.join("×");
}

export function formatDMS(deg0: number): string {
  const sign = deg0 < 0 ? "-" : "";
  let x = Math.abs(deg0);
  const d = Math.floor(x + 1e-10);
  x = (x - d) * 60;
  const m = Math.floor(x + 1e-8);
  let s = (x - m) * 60;
  if (s >= 59.9995) {
    s = 0;
    return formatDMS(deg0 < 0 ? -(d + (m + 1) / 60) : d + (m + 1) / 60);
  }
  const ss = Math.abs(s - Math.round(s)) < 1e-6 ? String(Math.round(s)) : String(Number(s.toPrecision(6)));
  return `${sign}${d}°${m}′${ss}″`;
}

export function solveQuad(a: number, b: number, c: number): Val[] {
  if (Math.abs(a) < 1e-12) {
    if (Math.abs(b) < 1e-12) throw new CalcError(Math.abs(c) < 1e-12 ? "Inf Solutions" : "No Solution");
    return [C(-c / b)];
  }
  const d = b * b - 4 * a * c;
  if (d >= -1e-12) {
    const s = Math.sqrt(Math.max(0, d));
    return [C((-b + s) / (2 * a)), C((-b - s) / (2 * a))];
  }
  const s = Math.sqrt(-d);
  return [C(-b / (2 * a), s / (2 * a)), C(-b / (2 * a), -s / (2 * a))];
}

export function solveCubic(a: number, b: number, c: number, d: number): Val[] {
  if (Math.abs(a) < 1e-12) return solveQuad(b, c, d);
  const p = (3 * a * c - b * b) / (3 * a * a);
  const q = (2 * b * b * b - 9 * a * b * c + 27 * a * a * d) / (27 * a * a * a);
  const shift = -b / (3 * a);
  const disc = (q * q) / 4 + (p * p * p) / 27;
  if (disc > 1e-10) {
    const s = Math.sqrt(disc);
    const u = Math.cbrt(-q / 2 + s);
    const v = Math.cbrt(-q / 2 - s);
    const re2 = -(u + v) / 2;
    const im2 = ((u - v) * Math.sqrt(3)) / 2;
    return [C(u + v + shift), C(re2 + shift, im2), C(re2 + shift, -im2)];
  }
  if (Math.abs(p) < 1e-12) return [C(shift), C(shift), C(shift)];
  const r = Math.sqrt(Math.max(0, -p / 3));
  const arg = Math.max(-1, Math.min(1, -q / 2 / (r * r * r)));
  const theta = Math.acos(arg);
  const y1 = 2 * r * Math.cos(theta / 3);
  const y2 = 2 * r * Math.cos((theta + 2 * Math.PI) / 3);
  const y3 = 2 * r * Math.cos((theta + 4 * Math.PI) / 3);
  return [C(y1 + shift), C(y2 + shift), C(y3 + shift)];
}

export function solveSystem(src: number[][]): number[] {
  const n = src.length;
  const m = src.map((row) => row.slice());
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[piv][col])) piv = r;
    if (Math.abs(m[piv][col]) < 1e-10) {
      const rest = m[piv].slice(col).some((v) => Math.abs(v) > 1e-8);
      throw new CalcError(rest ? "No Solution" : "Inf Solutions");
    }
    [m[col], m[piv]] = [m[piv], m[col]];
    const div = m[col][col];
    for (let j = col; j <= n; j++) m[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = m[r][col];
      if (f === 0) continue;
      for (let j = col; j <= n; j++) m[r][j] -= f * m[col][j];
    }
  }
  return m.map((row) => row[n]);
}

export function matDet(a: number[][]): number {
  const n = a.length;
  const m = a.map((r) => r.slice());
  let sign = 1;
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[piv][col])) piv = r;
    if (Math.abs(m[piv][col]) < 1e-12) return 0;
    if (piv !== col) {
      [m[col], m[piv]] = [m[piv], m[col]];
      sign *= -1;
    }
    for (let r = col + 1; r < n; r++) {
      const f = m[r][col] / m[col][col];
      for (let j = col; j < n; j++) m[r][j] -= f * m[col][j];
    }
  }
  let d = sign;
  for (let i = 0; i < n; i++) d *= m[i][i];
  return d;
}

export function matInv(a: number[][]): number[][] {
  const n = a.length;
  const m = a.map((r, i) => {
    const row = r.slice();
    for (let j = 0; j < n; j++) row.push(i === j ? 1 : 0);
    return row;
  });
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r][col]) > Math.abs(m[piv][col])) piv = r;
    if (Math.abs(m[piv][col]) < 1e-10) throw new CalcError("Math ERROR");
    [m[col], m[piv]] = [m[piv], m[col]];
    const div = m[col][col];
    for (let j = col; j < 2 * n; j++) m[col][j] /= div;
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = m[r][col];
      for (let j = col; j < 2 * n; j++) m[r][j] -= f * m[col][j];
    }
  }
  return m.map((r) => r.slice(n));
}

export function matMul(a: number[][], b: number[][]): number[][] {
  if (a[0].length !== b.length) throw new CalcError("Dimension ERROR");
  const out = a.map(() => b[0].map(() => 0));
  for (let i = 0; i < a.length; i++) {
    for (let k = 0; k < b.length; k++) {
      for (let j = 0; j < b[0].length; j++) out[i][j] += a[i][k] * b[k][j];
    }
  }
  return out;
}

export function matAdd(a: number[][], b: number[][], sub = false): number[][] {
  if (a.length !== b.length || a[0].length !== b[0].length) throw new CalcError("Dimension ERROR");
  return a.map((row, i) => row.map((v, j) => v + (sub ? -b[i][j] : b[i][j])));
}

export type StatPoint = { x: number; y: number; f: number };

export type Stat1 = {
  n: number;
  sx: number;
  sx2: number;
  mean: number;
  pop: number;
  samp: number;
  min: number;
  max: number;
  q1: number;
  med: number;
  q3: number;
};

export function stat1(rows: { x: number; f: number }[]): Stat1 {
  let n = 0;
  let sx = 0;
  let sx2 = 0;
  const xs: number[] = [];
  for (const r of rows) {
    if (!(r.f > 0)) continue;
    n += r.f;
    sx += r.x * r.f;
    sx2 += r.x * r.x * r.f;
    const c = Math.min(Math.round(r.f), 5000);
    for (let i = 0; i < c; i++) xs.push(r.x);
  }
  if (n <= 0 || xs.length === 0) throw new CalcError("No Data");
  const mean = sx / n;
  const pop = Math.sqrt(Math.max(0, (sx2 - (sx * sx) / n) / n));
  const samp = n > 1 ? Math.sqrt(Math.max(0, (sx2 - (sx * sx) / n) / (n - 1))) : Number.NaN;
  xs.sort((a, b) => a - b);
  return { n, sx, sx2, mean, pop, samp, min: xs[0], max: xs[xs.length - 1], q1: quantile(xs, 0.25), med: quantile(xs, 0.5), q3: quantile(xs, 0.75) };
}

export type StatLin = Stat1 & { sy: number; sy2: number; sxy: number; a: number; b: number; r: number; yMean: number };

export function statLin(rows: { x: number; y: number; f: number }[]): StatLin {
  let n = 0;
  let sx = 0;
  let sy = 0;
  let sx2 = 0;
  let sy2 = 0;
  let sxy = 0;
  const xs: number[] = [];
  for (const r of rows) {
    if (!(r.f > 0)) continue;
    n += r.f;
    sx += r.x * r.f;
    sy += r.y * r.f;
    sx2 += r.x * r.x * r.f;
    sy2 += r.y * r.y * r.f;
    sxy += r.x * r.y * r.f;
    const c = Math.min(Math.round(r.f), 5000);
    for (let i = 0; i < c; i++) xs.push(r.x);
  }
  if (n <= 0) throw new CalcError("No Data");
  const base = stat1(rows.map((r) => ({ x: r.x, f: r.f })));
  const den = n * sx2 - sx * sx;
  if (Math.abs(den) < 1e-12) throw new CalcError("Math ERROR");
  const b = (n * sxy - sx * sy) / den;
  const a = (sy - b * sx) / n;
  const rden = Math.sqrt(Math.max(0, (n * sx2 - sx * sx) * (n * sy2 - sy * sy)));
  const r = rden < 1e-12 ? Number.NaN : (n * sxy - sx * sy) / rden;
  return { ...base, sy, sy2, sxy, a, b, r, yMean: sy / n };
}

function quantile(sorted: number[], p: number): number {
  if (sorted.length === 1) return sorted[0];
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  const t = idx - lo;
  return sorted[lo] * (1 - t) + sorted[hi] * t;
}

export function dot(a: number[], b: number[]): number {
  if (a.length !== b.length) throw new CalcError("Dimension ERROR");
  return a.reduce((s, v, i) => s + v * b[i], 0);
}

export function cross(a: number[], b: number[]): number[] {
  if (a.length !== 3 || b.length !== 3) throw new CalcError("Dimension ERROR");
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function mag(a: number[]): number {
  return Math.hypot(...a);
}
