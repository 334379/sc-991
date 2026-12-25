export type Val = { re: number; im: number };

export type Angle = "deg" | "rad" | "gra";

export type Fmt =
  | { k: "norm"; n: 1 | 2 }
  | { k: "fix"; d: number }
  | { k: "sci"; d: number };

export type Base = "DEC" | "HEX" | "BIN" | "OCT";

export type CalcMode = "comp" | "cmplx" | "stat" | "base" | "eqn" | "matrix" | "table" | "vector";

export type Box = Node[];

export type Node =
  | { id: string; kind: "num"; text: string }
  | { id: string; kind: "op"; op: "+" | "-" | "×" | "÷" | "P" | "C" | "AND" | "OR" | "XOR" | "XNOR" | "∠" }
  | { id: string; kind: "sym"; sym: "(" | ")" | "," | "°" | "′" | "″" }
  | { id: string; kind: "name"; name: string }
  | { id: string; kind: "fn"; name: string }
  | { id: string; kind: "post"; op: "!" | "%" }
  | { id: string; kind: "frac"; num: Box; den: Box }
  | { id: string; kind: "sqrt"; body: Box; index: Box | null }
  | { id: string; kind: "pow"; exp: Box }
  | { id: string; kind: "abs"; body: Box }
  | { id: string; kind: "logb"; base: Box; arg: Box }
  | { id: string; kind: "intg"; fn: Box; a: Box; b: Box }
  | { id: string; kind: "deriv"; fn: Box; at: Box }
  | { id: string; kind: "sci"; exp: Box };

export type Slot =
  | { k: "frac"; id: string; p: "num" | "den" }
  | { k: "sqrt"; id: string; p: "body" | "index" }
  | { k: "pow"; id: string }
  | { k: "abs"; id: string }
  | { k: "logb"; id: string; p: "base" | "arg" }
  | { k: "intg"; id: string; p: "fn" | "a" | "b" }
  | { k: "deriv"; id: string; p: "fn" | "at" }
  | { k: "sci"; id: string };

export type Cursor = { stack: Slot[]; index: number };

export type NumOut = { t: "plain"; s: string } | { t: "sci"; m: string; e: number };

export type Pretty =
  | { t: "num"; n: NumOut }
  | { t: "frac"; whole: string | null; n: string; d: string }
  | { t: "sqrt"; sign: "-" | ""; n: string; d: string; rad: string }
  | { t: "pi"; sign: "-" | ""; n: string; d: string }
  | { t: "complex"; s: string }
  | { t: "lines"; title?: string; rows: { k: string; v: string }[] }
  | { t: "text"; s: string }
  | { t: "matrix"; title?: string; m: string[][] }
  | { t: "err"; s: string };

export class CalcError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CalcError";
  }
}

export const C = (re: number, im = 0): Val => ({ re, im });

export const VAR_KEYS = ["A", "B", "C", "D", "E", "F", "X", "Y", "M"] as const;
export type VarName = (typeof VAR_KEYS)[number];

let seq = 1;
export function nid(): string {
  seq += 1;
  return "n" + seq.toString(36);
}

export function emptyCur(): Cursor {
  return { stack: [], index: 0 };
}
