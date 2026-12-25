import { cross, dot, factorize, formatDMS, mag, matAdd, matDet, matInv, matMul, solveCubic, solveQuad, solveSystem, stat1, statLin } from "./algebra";
import { constMap, CONSTANTS, CONVERSIONS } from "./catalog";
import { backspace, boxAt, endCur, insertNode, insertNum, moveH, moveV, overwriteAhead } from "./edit";
import { evaluate, freeVars, makeCtx } from "./eval";
import { decimalPretty, formatComplex, formatReal, numToString, prettyReal } from "./format";
import {
  C,
  CalcError,
  emptyCur,
  nid,
  type Angle,
  type Base,
  type Box,
  type CalcMode,
  type Cursor,
  type Fmt,
  type Pretty,
  type Val,
} from "./types";

export type KeyId =
  | "shift" | "alpha" | "left" | "up" | "right" | "down" | "mode" | "on"
  | "calc" | "int" | "inv" | "logb"
  | "frac" | "sqrt" | "sq" | "pow" | "log" | "ln"
  | "neg" | "dms" | "hyp" | "sin" | "cos" | "tan"
  | "rcl" | "eng" | "lpar" | "rpar" | "sd" | "mplus"
  | "del" | "ac"
  | "d0" | "d1" | "d2" | "d3" | "d4" | "d5" | "d6" | "d7" | "d8" | "d9"
  | "mul" | "div" | "add" | "sub"
  | "dot" | "exp" | "ans" | "eq";

export type MenuKind =
  | "mode" | "setup" | "clr" | "const" | "conv" | "logic"
  | "stat-type" | "stat-menu" | "stat-sum" | "stat-var" | "stat-reg" | "stat-mm"
  | "eqn" | "mat" | "vec";

export type Screen =
  | { id: "main" }
  | { id: "menu"; kind: MenuKind; page: number }
  | { id: "stat" }
  | { id: "list"; title: string; rows: { k: string; v: string }[]; back: "stat" | "main" | "mat" | "vec" | "eqn" }
  | { id: "ask"; kind: "calc" | "solve" | "yhat" | "xhat"; names: string[]; idx: number; buf: string }
  | { id: "eqn-in"; kind: "2" | "3" | "q" | "c"; labels: string[]; vals: number[]; i: number; buf: string }
  | { id: "table-fn" }
  | { id: "table-ask"; stage: "start" | "end" | "step"; start: string; end: string; buf: string }
  | { id: "table"; rows: { x: string; y: string }[]; top: number }
  | { id: "grid"; title: string; cells: string[]; cols: number; back: "mat" | "vec" }
  | { id: "edit-mat"; which: "A" | "B"; rows: number; cols: number; i: number; buf: string; draft: number[] }
  | { id: "edit-vec"; which: "A" | "B"; n: number; i: number; buf: string; draft: number[] };

export type State = {
  on: boolean;
  shift: boolean;
  alpha: "off" | "once" | "lock";
  hyp: boolean;
  sto: boolean;
  rcl: boolean;
  ins: boolean;
  angle: Angle;
  fmt: Fmt;
  mathIO: boolean;
  mixed: boolean;
  polar: boolean;
  freqOn: boolean;
  contrast: number;
  mode: CalcMode;
  base: Base;
  expr: Box;
  cur: Cursor;
  phase: "edit" | "result" | "error";
  ans: Val;
  pretty: Pretty | null;
  alt: Pretty | null;
  showAlt: boolean;
  eng: number;
  banner: string | null;
  vars: Record<string, Val>;
  hist: { box: Box; ans: Val; pretty: Pretty }[];
  screen: Screen;
  statKind: "1var" | "lin";
  statRows: { x: number; y: number; f: number }[];
  statRow: number;
  statCol: number;
  statBuf: string;
  statReplace: boolean;
  matA: number[][];
  matB: number[][];
  vecA: number[];
  vecB: number[];
  tableFn: Box;
  tableCur: Cursor;
};

const z = (): Val => C(0);

export function initialState(): State {
  return {
    on: true,
    shift: false,
    alpha: "off",
    hyp: false,
    sto: false,
    rcl: false,
    ins: true,
    angle: "deg",
    fmt: { k: "norm", n: 2 },
    mathIO: true,
    mixed: false,
    polar: false,
    freqOn: false,
    contrast: 2,
    mode: "comp",
    base: "DEC",
    expr: [],
    cur: emptyCur(),
    phase: "edit",
    ans: z(),
    pretty: null,
    alt: null,
    showAlt: false,
    eng: 0,
    banner: null,
    vars: { A: z(), B: z(), C: z(), D: z(), E: z(), F: z(), X: z(), Y: z(), M: z() },
    hist: [],
    screen: { id: "main" },
    statKind: "1var",
    statRows: [],
    statRow: 0,
    statCol: 0,
    statBuf: "",
    statReplace: true,
    matA: [
      [1, 0],
      [0, 1],
    ],
    matB: [
      [0, 0],
      [0, 0],
    ],
    vecA: [0, 0],
    vecB: [0, 0],
    tableFn: [],
    tableCur: emptyCur(),
  };
}

export function press(prev: State, key: KeyId): State {
  if (!prev.on) {
    if (key !== "on") return prev;
    const s = structuredClone(prev);
    s.on = true;
    return s;
  }
  const s = structuredClone(prev);
  apply(s, key);
  return s;
}

function apply(s: State, key: KeyId) {
  if (key === "shift") {
    s.shift = !s.shift;
    if (s.alpha === "once") s.alpha = "off";
    return;
  }
  if (key === "alpha") {
    s.shift = false;
    s.alpha = s.alpha === "off" ? "once" : s.alpha === "once" ? "lock" : "off";
    return;
  }
  if (key === "on") {
    s.on = true;
    allClear(s);
    return;
  }
  if (s.screen.id !== "main" && s.screen.id !== "table-fn") {
    screenKey(s, key);
    return;
  }
  mainKey(s, key);
}

function take(s: State): "shift" | "alpha" | "none" {
  if (s.shift) {
    s.shift = false;
    return "shift";
  }
  if (s.alpha === "lock") return "alpha";
  if (s.alpha === "once") {
    s.alpha = "off";
    return "alpha";
  }
  return "none";
}

function allClear(s: State) {
  s.expr = [];
  s.cur = emptyCur();
  s.phase = "edit";
  s.pretty = null;
  s.alt = null;
  s.showAlt = false;
  s.banner = null;
  s.eng = 0;
  s.sto = false;
  s.rcl = false;
  s.hyp = false;
  s.shift = false;
  if (s.alpha !== "lock") s.alpha = "off";
  if (s.mode === "stat") s.screen = { id: "stat" };
  else if (s.mode === "matrix") s.screen = { id: "menu", kind: "mat", page: 0 };
  else if (s.mode === "vector") s.screen = { id: "menu", kind: "vec", page: 0 };
  else if (s.mode === "eqn") s.screen = { id: "menu", kind: "eqn", page: 0 };
  else if (s.mode === "table") s.screen = { id: "table-fn" };
  else s.screen = { id: "main" };
}

function editor(s: State): { root: Box; cur: Cursor; set: (c: Cursor) => void } {
  if (s.screen.id === "table-fn") return { root: s.tableFn, cur: s.tableCur, set: (c) => (s.tableCur = c) };
  return { root: s.expr, cur: s.cur, set: (c) => (s.cur = c) };
}

function wake(s: State, how: "fresh" | "ans" | "keep") {
  if (s.screen.id === "table-fn") return;
  s.banner = null;
  if (s.phase === "edit") return;
  if (how === "fresh") {
    s.expr = [];
    s.cur = emptyCur();
  } else if (how === "ans") {
    s.expr = [{ id: nid(), kind: "name", name: "Ans" }];
    s.cur = endCur(s.expr);
  }
  s.phase = "edit";
  s.showAlt = false;
  s.eng = 0;
}

function maybeOverwrite(s: State) {
  if (s.ins) return;
  const ed = editor(s);
  overwriteAhead(ed.root, ed.cur);
}

function putNode(s: State, node: Parameters<typeof insertNode>[2], into?: Parameters<typeof insertNode>[3]) {
  wake(s, "fresh");
  maybeOverwrite(s);
  const ed = editor(s);
  ed.set(insertNode(ed.root, ed.cur, node, into));
}

function putNum(s: State, ch: string) {
  wake(s, "fresh");
  const ed = editor(s);
  if (!s.ins) overwriteAhead(ed.root, ed.cur);
  ed.set(insertNum(ed.root, ed.cur, ch, s.mode === "base" && s.base === "HEX"));
}

function putOp(s: State, op: "+" | "-" | "×" | "÷" | "P" | "C" | "AND" | "OR" | "XOR" | "XNOR" | "∠") {
  if (s.screen.id !== "table-fn" && s.phase !== "edit") wake(s, "ans");
  else wake(s, "keep");
  maybeOverwrite(s);
  const ed = editor(s);
  ed.set(insertNode(ed.root, ed.cur, { id: nid(), kind: "op", op }));
}

function mainKey(s: State, key: KeyId) {
  if (s.phase === "error" && s.screen.id === "main") {
    if (key === "ac") allClear(s);
    return;
  }
  const arrow = key === "left" || key === "right" || key === "up" || key === "down";
  if (arrow) {
    if (s.alpha === "once") s.alpha = "off";
    move(s, key);
    return;
  }
  if (s.sto || s.rcl) {
    const v = varOf(key, "alpha");
    if (v) {
      if (s.sto) storeVar(s, v);
      else recallVar(s, v);
      s.sto = false;
      s.rcl = false;
      s.shift = false;
      return;
    }
    s.sto = false;
    s.rcl = false;
  }

  if (s.mode === "base" && !s.shift && s.alpha === "off") {
    const hex: Partial<Record<KeyId, string>> = { neg: "A", dms: "B", hyp: "C", sin: "D", cos: "E", tan: "F" };
    if (hex[key]) {
      putNum(s, hex[key]!);
      return;
    }
    if (key === "sq" || key === "pow" || key === "log" || key === "ln") {
      const map: Partial<Record<KeyId, Base>> = { sq: "DEC", pow: "HEX", log: "BIN", ln: "OCT" };
      setBase(s, map[key]!);
      return;
    }
  }

  const mod = take(s);
  if (s.hyp && !["sin", "cos", "tan"].includes(key)) s.hyp = false;

  if (mod === "alpha") {
    const v = varOf(key, "alpha");
    if (v) {
      wake(s, "fresh");
      putNode(s, { id: nid(), kind: "name", name: v });
      return;
    }
    if (key === "eng") return insertName(s, "i");
    if (key === "lpar") return insertSym(s, ",");
    if (key === "exp") return insertName(s, "pi");
    if (key === "ans") return insertName(s, "e");
    if (key === "dot") return insertName(s, "Ran");
    return;
  }

  if (mod === "shift") {
    if (shiftKey(s, key)) return;
  }

  switch (key) {
    case "mode":
      s.screen = { id: "menu", kind: "mode", page: 0 };
      return;
    case "ac":
      allClear(s);
      return;
    case "del": {
      const ed = editor(s);
      if (s.screen.id !== "table-fn" && s.phase !== "edit") {
        wake(s, "keep");
        return;
      }
      ed.set(backspace(ed.root, ed.cur));
      return;
    }
    case "eq":
      if (s.screen.id === "table-fn") {
        if (!s.tableFn.length) return;
        s.screen = { id: "table-ask", stage: "start", start: "", end: "", buf: "" };
        return;
      }
      equals(s);
      return;
    case "calc":
      doCalc(s, false);
      return;
    case "int":
      template(s, "intg");
      return;
    case "inv":
      powFilled(s, "-1");
      return;
    case "logb":
      template(s, "logb");
      return;
    case "frac":
      template(s, "frac");
      return;
    case "sqrt":
      template(s, "sqrt");
      return;
    case "sq":
      powFilled(s, "2");
      return;
    case "pow":
      template(s, "pow");
      return;
    case "log":
      fnCall(s, "log");
      return;
    case "ln":
      fnCall(s, "ln");
      return;
    case "neg":
      putOp(s, "-");
      return;
    case "dms":
      insertDms(s);
      return;
    case "hyp":
      s.hyp = true;
      return;
    case "sin":
    case "cos":
    case "tan":
      trig(s, key, false);
      return;
    case "rcl":
      s.rcl = true;
      s.sto = false;
      return;
    case "eng":
      if (s.phase === "result" && Math.abs(s.ans.im) < 1e-9) {
        s.eng += 1;
        s.pretty = decimalPretty(s.ans.re, s.fmt, s.eng);
        s.showAlt = false;
      }
      return;
    case "lpar":
      insertSym(s, "(");
      return;
    case "rpar":
      insertSym(s, ")");
      return;
    case "sd":
      toggleSD(s);
      return;
    case "mplus":
      memAdd(s, 1);
      return;
    case "dot":
      if (s.mode === "base" && s.base !== "DEC") return;
      putNum(s, ".");
      return;
    case "exp":
      template(s, "sci");
      return;
    case "ans":
      insertName(s, "Ans");
      return;
    case "add":
      putOp(s, "+");
      return;
    case "sub":
      putOp(s, "-");
      return;
    case "mul":
      putOp(s, "×");
      return;
    case "div":
      putOp(s, "÷");
      return;
    default:
      if (/^d\d$/.test(key)) putNum(s, key.slice(1));
  }
}

function shiftKey(s: State, key: KeyId): boolean {
  switch (key) {
    case "mode":
      s.screen = { id: "menu", kind: "setup", page: 0 };
      return true;
    case "ac":
      s.on = false;
      return true;
    case "del":
      s.ins = !s.ins;
      return true;
    case "calc":
      doCalc(s, true);
      return true;
    case "int":
      template(s, "deriv");
      return true;
    case "inv":
      insertPost(s, "!");
      return true;
    case "sq":
      if (s.mode === "base") return setBase(s, "DEC"), true;
      powFilled(s, "3");
      return true;
    case "pow":
      if (s.mode === "base") return setBase(s, "HEX"), true;
      template(s, "nroot");
      return true;
    case "log":
      if (s.mode === "base") return setBase(s, "BIN"), true;
      tenPow(s);
      return true;
    case "ln":
      if (s.mode === "base") return setBase(s, "OCT"), true;
      ePow(s);
      return true;
    case "neg":
      putOp(s, "∠");
      return true;
    case "dms":
      doFact(s);
      return true;
    case "hyp":
      template(s, "abs");
      return true;
    case "sin":
    case "cos":
    case "tan":
      trig(s, key, true);
      return true;
    case "rcl":
      s.sto = true;
      s.rcl = false;
      return true;
    case "eng":
      if (s.phase === "result" && Math.abs(s.ans.im) < 1e-9) {
        s.eng -= 1;
        s.pretty = decimalPretty(s.ans.re, s.fmt, s.eng);
        s.showAlt = false;
      }
      return true;
    case "lpar":
      if (s.mode === "base") {
        s.screen = { id: "menu", kind: "logic", page: 0 };
        return true;
      }
      insertPost(s, "%");
      return true;
    case "sd":
      s.mixed = !s.mixed;
      if (s.phase === "result") {
        s.pretty = present(s, s.ans);
        s.alt = null;
        s.showAlt = false;
      }
      return true;
    case "mplus":
      memAdd(s, -1);
      return true;
    case "d7":
      s.screen = { id: "menu", kind: "const", page: 0 };
      return true;
    case "d8":
      s.screen = { id: "menu", kind: "conv", page: 0 };
      return true;
    case "d9":
      s.screen = { id: "menu", kind: "clr", page: 0 };
      return true;
    case "d4":
      enterMode(s, "matrix");
      return true;
    case "d5":
      enterMode(s, "vector");
      return true;
    case "d1":
      if (s.mode === "stat") s.screen = { id: "menu", kind: "stat-menu", page: 0 };
      else enterMode(s, "stat");
      return true;
    case "d2":
      enterMode(s, "cmplx");
      return true;
    case "d3":
      enterMode(s, "base");
      return true;
    case "mul":
      putOp(s, "P");
      return true;
    case "div":
      putOp(s, "C");
      return true;
    case "add":
      fnCall(s, "Pol");
      return true;
    case "sub":
      fnCall(s, "Rec");
      return true;
    case "d0":
      doRnd(s);
      return true;
    case "dot":
      insertName(s, "Ran");
      return true;
    case "exp":
      fnCall(s, "RanInt");
      return true;
    case "ans":
      doDrg(s);
      return true;
    default:
      return false;
  }
}

function varOf(key: KeyId, _mod: "alpha"): string | null {
  const map: Partial<Record<KeyId, string>> = {
    neg: "A",
    dms: "B",
    hyp: "C",
    sin: "D",
    cos: "E",
    tan: "F",
    rpar: "X",
    sd: "Y",
    mplus: "M",
  };
  return map[key] ?? null;
}

function move(s: State, key: KeyId) {
  const ed = editor(s);
  if ((key === "up" || key === "down") && s.screen.id === "main" && s.phase === "result" && !s.cur.stack.length) {
    if (!s.hist.length) return;
    const cur = s.hist.findIndex((h) => h.box === s.expr);
    let i = s.hist.indexOf(s.hist.find((h) => JSON.stringify(h.box) === JSON.stringify(s.expr))!);
    if (!Number.isFinite(i) || i < 0) i = 0;
    const n = key === "up" ? Math.min(s.hist.length - 1, i + 1) : Math.max(0, i - 1);
    const h = s.hist[n];
    s.expr = structuredClone(h.box);
    s.cur = endCur(s.expr);
    s.ans = h.ans;
    s.pretty = h.pretty;
    s.phase = "result";
    s.banner = null;
    void cur;
    return;
  }
  if ((key === "up" || key === "down") && s.phase !== "edit" && s.screen.id === "main") {
    s.phase = "edit";
  }
  if (key === "left") ed.set(moveH(ed.root, ed.cur, -1));
  else if (key === "right") ed.set(moveH(ed.root, ed.cur, 1));
  else {
    const v = moveV(ed.root, ed.cur, key === "up" ? -1 : 1);
    if (v) ed.set(v);
    else if (s.screen.id === "main" && s.hist.length && !ed.cur.stack.length && (ed.cur.index === 0 || ed.cur.index === ed.root.length)) {
      s.phase = "result";
      move(s, key);
    }
  }
}

function template(s: State, kind: "intg" | "deriv" | "logb" | "frac" | "sqrt" | "pow" | "abs" | "sci" | "nroot") {
  const id = nid();
  if (kind === "frac") {
    const node: Box[number] = { id, kind: "frac", num: [], den: [] };
    putNode(s, node, { k: "frac", id, p: "num" });
  } else if (kind === "sqrt") {
    const node: Box[number] = { id, kind: "sqrt", body: [], index: null };
    putNode(s, node, { k: "sqrt", id, p: "body" });
  } else if (kind === "nroot") {
    const node: Box[number] = { id, kind: "sqrt", body: [], index: [] };
    putNode(s, node, { k: "sqrt", id, p: "index" });
  } else if (kind === "pow") {
    const node: Box[number] = { id, kind: "pow", exp: [] };
    putNode(s, node, { k: "pow", id });
  } else if (kind === "abs") {
    const node: Box[number] = { id, kind: "abs", body: [] };
    putNode(s, node, { k: "abs", id });
  } else if (kind === "logb") {
    const node: Box[number] = { id, kind: "logb", base: [], arg: [] };
    putNode(s, node, { k: "logb", id, p: "base" });
  } else if (kind === "sci") {
    const node: Box[number] = { id, kind: "sci", exp: [] };
    putNode(s, node, { k: "sci", id });
  } else if (kind === "intg") {
    const node: Box[number] = { id, kind: "intg", fn: [], a: [], b: [] };
    putNode(s, node, { k: "intg", id, p: "fn" });
  } else {
    const node: Box[number] = { id, kind: "deriv", fn: [], at: [] };
    putNode(s, node, { k: "deriv", id, p: "fn" });
  }
}

function powFilled(s: State, text: string) {
  const id = nid();
  wake(s, s.phase === "edit" ? "keep" : "ans");
  const ed = editor(s);
  ed.set(insertNode(ed.root, ed.cur, { id, kind: "pow", exp: [{ id: nid(), kind: "num", text }] }));
}

function tenPow(s: State) {
  wake(s, "fresh");
  const ed = editor(s);
  ed.set(insertNode(ed.root, ed.cur, { id: nid(), kind: "num", text: "10" }));
  const ed2 = editor(s);
  const id = nid();
  ed2.set(insertNode(ed2.root, ed2.cur, { id, kind: "pow", exp: [] }, { k: "pow", id }));
}

function ePow(s: State) {
  wake(s, "fresh");
  const ed = editor(s);
  ed.set(insertNode(ed.root, ed.cur, { id: nid(), kind: "name", name: "e" }));
  const ed2 = editor(s);
  const id = nid();
  ed2.set(insertNode(ed2.root, ed2.cur, { id, kind: "pow", exp: [] }, { k: "pow", id }));
}

function fnCall(s: State, name: string) {
  wake(s, "fresh");
  const ed = editor(s);
  let cur = insertNode(ed.root, ed.cur, { id: nid(), kind: "fn", name });
  cur = insertNode(ed.root, cur, { id: nid(), kind: "sym", sym: "(" });
  ed.set(cur);
}

function insertSym(s: State, sym: "(" | ")" | "," | "°" | "′" | "″") {
  wake(s, "fresh");
  maybeOverwrite(s);
  const ed = editor(s);
  ed.set(insertNode(ed.root, ed.cur, { id: nid(), kind: "sym", sym }));
}

function insertName(s: State, name: string) {
  wake(s, "fresh");
  maybeOverwrite(s);
  const ed = editor(s);
  ed.set(insertNode(ed.root, ed.cur, { id: nid(), kind: "name", name }));
}

function insertPost(s: State, op: "!" | "%") {
  if (s.phase !== "edit") wake(s, "ans");
  const ed = editor(s);
  ed.set(insertNode(ed.root, ed.cur, { id: nid(), kind: "post", op }));
}

function insertDms(s: State) {
  if (s.screen.id === "main" && s.phase === "result" && Math.abs(s.ans.im) < 1e-9) {
    const deg = toDeg(s.ans.re, s.angle);
    s.banner = "▶DMS";
    s.pretty = { t: "text", s: formatDMS(deg) };
    s.phase = "result";
    return;
  }
  wake(s, "keep");
  const ed = editor(s);
  const box = boxAt(ed.root, ed.cur.stack);
  const prev = box[ed.cur.index - 1];
  const prev2 = box[ed.cur.index - 2];
  let sym: "°" | "′" | "″" = "°";
  if (prev?.kind === "num" && prev2?.kind === "sym" && prev2.sym === "°") sym = "′";
  if (prev?.kind === "num" && prev2?.kind === "sym" && prev2.sym === "′") sym = "″";
  ed.set(insertNode(ed.root, ed.cur, { id: nid(), kind: "sym", sym }));
}

function trig(s: State, key: "sin" | "cos" | "tan", inv: boolean) {
  const h = s.hyp;
  s.hyp = false;
  const base = key;
  const name = h ? (inv ? "a" + base + "h" : base + "h") : inv ? "a" + base : base;
  fnCall(s, name);
}

function equals(s: State) {
  if (!s.expr.length) {
    s.pretty = present(s, s.ans);
    s.phase = "result";
    return;
  }
  const box = structuredClone(s.expr);
  const v = run(s, s.expr);
  if (v && s.phase === "result") {
    s.hist.unshift({ box, ans: s.ans, pretty: s.pretty! });
    s.hist = s.hist.slice(0, 30);
    s.cur = endCur(s.expr);
  }
}

function run(s: State, box: Box): Val | null {
  try {
    const ctx = makeCtx({
      angle: s.angle,
      complex: s.mode === "cmplx" || s.mode === "comp",
      base: s.mode === "base" ? s.base : null,
      vars: s.vars,
      ans: s.ans,
      consts: constMap(),
    });
    ctx.complex = s.mode === "cmplx";
    const v = evaluate(box, ctx);
    for (const [k, val] of Object.entries(ctx.assign)) s.vars[k] = val;
    s.ans = v;
    s.eng = 0;
    s.banner = null;
    s.alt = null;
    s.showAlt = false;
    if (ctx.pair) {
      s.pretty = {
        t: "lines",
        rows: ctx.pair.map((p) => ({ k: p.k, v: fmtVal(s, p.v) })),
      };
    } else s.pretty = present(s, v);
    s.phase = "result";
    return v;
  } catch (e) {
    const msg = e instanceof CalcError ? e.message : "Math ERROR";
    s.phase = "error";
    s.pretty = { t: "err", s: msg };
    return null;
  }
}

function present(s: State, v: Val): Pretty {
  if (s.mode === "base") return { t: "text", s: formatBase(v.re | 0, s.base) };
  if ((s.mode === "cmplx" || Math.abs(v.im) > 1e-8) && Math.abs(v.im) > 1e-8) {
    return { t: "complex", s: formatComplex(v, s.polar, s.angle, normish(s.fmt)) };
  }
  if (!s.mathIO) return decimalPretty(v.re, s.fmt, s.eng);
  return prettyReal(v.re, s.fmt, s.mixed);
}

function normish(fmt: Fmt): Fmt {
  return fmt;
}

function fmtVal(s: State, v: Val): string {
  if (Math.abs(v.im) > 1e-8) return formatComplex(v, false, s.angle, s.fmt);
  return numToString(formatReal(v.re, s.fmt, s.eng));
}

function fmtNum(s: State, n: number): string {
  return numToString(formatReal(n, s.fmt));
}

export function formatBase(n: number, base: Base): string {
  const s = n | 0;
  const u = s >>> 0;
  if (base === "DEC") return String(s);
  if (base === "HEX") {
    const h = u.toString(16).toUpperCase();
    return s < 0 ? h.padStart(8, "0") : h;
  }
  if (base === "OCT") {
    const o = u.toString(8);
    return s < 0 ? o.padStart(11, "0") : o;
  }
  const b = u.toString(2).padStart(s < 0 ? 32 : Math.ceil(u.toString(2).length / 4) * 4, "0");
  return b.replace(/(.{4})/g, "$1 ").trim();
}

function setBase(s: State, b: Base) {
  s.base = b;
  s.mode = "base";
  s.screen = { id: "main" };
  if (s.phase === "result") s.pretty = present(s, s.ans);
}

function enterMode(s: State, mode: CalcMode) {
  s.mode = mode;
  s.sto = false;
  s.rcl = false;
  s.hyp = false;
  if (mode === "comp" || mode === "cmplx" || mode === "base") {
    s.screen = { id: "main" };
    s.phase = "edit";
    if (mode === "base" && s.phase) s.pretty = s.ans ? present(s, s.ans) : null;
  } else if (mode === "stat") {
    s.screen = { id: "menu", kind: "stat-type", page: 0 };
  } else if (mode === "eqn") s.screen = { id: "menu", kind: "eqn", page: 0 };
  else if (mode === "matrix") s.screen = { id: "menu", kind: "mat", page: 0 };
  else if (mode === "vector") s.screen = { id: "menu", kind: "vec", page: 0 };
  else if (mode === "table") {
    s.screen = { id: "table-fn" };
    s.tableCur = endCur(s.tableFn);
  }
}

function valueForMem(s: State): Val | null {
  if (s.screen.id === "main" && s.phase === "edit" && s.expr.length) {
    const v = run(s, s.expr);
    return v;
  }
  return s.ans;
}

function memAdd(s: State, sign: number) {
  const v = valueForMem(s);
  if (!v || s.phase === "error") return;
  s.vars.M = C(s.vars.M.re + sign * v.re, s.vars.M.im + sign * v.im);
  s.banner = sign > 0 ? "M+" : "M−";
  s.pretty = present(s, s.vars.M);
  s.ans = v;
  s.phase = "result";
}

function storeVar(s: State, name: string) {
  const v = valueForMem(s);
  if (!v || s.phase === "error") return;
  s.vars[name] = v;
  s.banner = `→${name}`;
  s.pretty = present(s, v);
  s.phase = "result";
}

function recallVar(s: State, name: string) {
  insertName(s, name);
}

function toggleSD(s: State) {
  if (s.phase !== "result" || !s.pretty || s.mode === "base") return;
  if (Math.abs(s.ans.im) > 1e-8) return;
  if (!s.alt) {
    if (s.pretty.t === "num") s.alt = prettyReal(s.ans.re, { k: "norm", n: 2 }, s.mixed);
    else s.alt = decimalPretty(s.ans.re, s.fmt, 0);
  }
  s.showAlt = !s.showAlt;
}

function doFact(s: State) {
  let n = s.ans.re;
  if (s.phase === "edit" && s.expr.length) {
    const v = run(s, s.expr);
    if (!v) return;
    n = v.re;
  }
  const f = factorize(n);
  if (!f) {
    s.phase = "error";
    s.pretty = { t: "err", s: "Math ERROR" };
    return;
  }
  s.banner = "FACT";
  s.pretty = { t: "text", s: f };
  s.phase = "result";
}

function doRnd(s: State) {
  const n = formatReal(s.ans.re, s.fmt, 0);
  const v = n.t === "plain" ? Number(n.s) : Number(n.m) * 10 ** n.e;
  if (!Number.isFinite(v)) return;
  s.ans = C(v);
  s.pretty = decimalPretty(v, s.fmt, 0);
  s.phase = "result";
  s.banner = "Rnd";
}

function doDrg(s: State) {
  const order: Angle[] = ["deg", "rad", "gra"];
  const i = order.indexOf(s.angle);
  const next = order[(i + 1) % 3];
  if (s.phase === "result" && Math.abs(s.ans.im) < 1e-9) {
    s.ans = C(convertAngle(s.ans.re, s.angle, next));
    s.pretty = decimalPretty(s.ans.re, s.fmt, 0);
  }
  s.angle = next;
}

function convertAngle(x: number, from: Angle, to: Angle): number {
  const toRad = from === "deg" ? (x * Math.PI) / 180 : from === "gra" ? (x * Math.PI) / 200 : x;
  if (to === "deg") return (toRad * 180) / Math.PI;
  if (to === "gra") return (toRad * 200) / Math.PI;
  return toRad;
}
function toDeg(x: number, from: Angle): number {
  return convertAngle(x, from, "deg");
}

function doCalc(s: State, solve: boolean) {
  if (s.screen.id !== "main") return;
  const names = solve ? (freeVars(s.expr).includes("X") ? ["X"] : []) : freeVars(s.expr);
  if (solve && !names.length) {
    s.phase = "error";
    s.pretty = { t: "err", s: "No Variable" };
    return;
  }
  if (!names.length) {
    equals(s);
    return;
  }
  s.screen = { id: "ask", kind: solve ? "solve" : "calc", names, idx: 0, buf: solve ? "0" : String(s.vars[names[0]]?.re ?? 0) };
}

function solveNewton(s: State, guess: number): number {
  const f = (x: number) => {
    const prev = s.vars.X;
    s.vars.X = C(x);
    try {
      const ctx = makeCtx({
        angle: s.angle,
        complex: false,
        base: null,
        vars: s.vars,
        ans: s.ans,
        consts: constMap(),
      });
      return evaluate(s.expr, ctx).re;
    } finally {
      s.vars.X = prev;
    }
  };
  let x = guess;
  for (let i = 0; i < 40; i++) {
    const y = f(x);
    const h = 1e-5 * (1 + Math.abs(x));
    const d = (f(x + h) - f(x - h)) / (2 * h);
    if (!Number.isFinite(y)) break;
    if (!Number.isFinite(d) || Math.abs(d) < 1e-14) break;
    const nx = x - y / d;
    if (!Number.isFinite(nx)) break;
    if (Math.abs(nx - x) <= 1e-9 * (1 + Math.abs(nx))) return nx;
    x = nx;
  }
  if (Number.isFinite(f(x)) && Math.abs(f(x)) < 1e-6) return x;
  throw new CalcError("Can't Solve");
}

function screenKey(s: State, key: KeyId) {
  const scr = s.screen;
  if (key === "mode") {
    const mod = take(s);
    s.screen = { id: "menu", kind: mod === "shift" ? "setup" : "mode", page: 0 };
    return;
  }
  if (key === "ac") {
    if (scr.id === "menu" && (scr.kind === "mode" || scr.kind === "setup" || scr.kind === "const" || scr.kind === "conv" || scr.kind === "clr" || scr.kind === "logic")) {
      s.screen = home(s);
      return;
    }
    if (scr.id === "menu") {
      s.screen = home(s);
      return;
    }
    if (scr.id === "stat") {
      s.statBuf = "";
      return;
    }
    s.screen = home(s);
    return;
  }
  if (scr.id === "menu") return menuKey(s, scr.kind, scr.page, key);
  if (scr.id === "stat") return statKey(s, key);
  if (scr.id === "list" || scr.id === "grid") {
    if (key === "up" || key === "down") return;
    return;
  }
  if (scr.id === "ask") return askKey(s, key);
  if (scr.id === "eqn-in") return eqnKey(s, key);
  if (scr.id === "table-ask") return tableAsk(s, key);
  if (scr.id === "table") return tableScroll(s, key);
  if (scr.id === "edit-mat" || scr.id === "edit-vec") return gridEdit(s, key);
}

function home(s: State): Screen {
  if (s.mode === "stat") return { id: "stat" };
  if (s.mode === "matrix") return { id: "menu", kind: "mat", page: 0 };
  if (s.mode === "vector") return { id: "menu", kind: "vec", page: 0 };
  if (s.mode === "eqn") return { id: "menu", kind: "eqn", page: 0 };
  if (s.mode === "table") return { id: "table-fn" };
  return { id: "main" };
}

export type MenuItem = { n: string; label: string };

export function menuItems(kind: MenuKind, page: number): { title: string; items: MenuItem[]; pages: number } {
  const pagesOf = (items: MenuItem[], title: string, size = 8) => ({
    title,
    items: items.slice(page * size, page * size + size),
    pages: Math.max(1, Math.ceil(items.length / size)),
  });
  switch (kind) {
    case "mode":
      return pagesOf(
        [
          ["1", "COMP"],
          ["2", "CMPLX"],
          ["3", "STAT"],
          ["4", "BASE-N"],
          ["5", "EQN"],
          ["6", "MATRIX"],
          ["7", "TABLE"],
          ["8", "VECTOR"],
        ].map(([n, label]) => ({ n, label })),
        "MODE",
      );
    case "setup":
      return pagesOf(
        [
          { n: "1", label: "Math / Line" },
          { n: "2", label: "Deg" },
          { n: "3", label: "Rad" },
          { n: "4", label: "Gra" },
          { n: "5", label: "Fix" },
          { n: "6", label: "Sci" },
          { n: "7", label: "Norm" },
          { n: "8", label: "a b/c" },
        ],
        "SETUP",
      );
    case "clr":
      return pagesOf(
        [
          { n: "1", label: "Setup" },
          { n: "2", label: "Memory" },
          { n: "3", label: "All" },
        ],
        "CLR",
      );
    case "logic":
      return pagesOf(
        ["AND", "OR", "XOR", "XNOR", "NOT", "NEG"].map((label, i) => ({ n: String(i + 1), label })),
        "LOGIC",
      );
    case "const":
      return pagesOf(
        CONSTANTS.map((c, i) => ({ n: String((i % 8) + 1), label: `${c.sym} ${c.name}` })),
        "CONST",
        8,
      );
    case "conv":
      return pagesOf(
        CONVERSIONS.map((c, i) => ({ n: String((i % 8) + 1), label: c.label })),
        "CONV",
        8,
      );
    case "stat-type":
      return pagesOf(
        [
          { n: "1", label: "1-VAR" },
          { n: "2", label: "A+BX" },
        ],
        "STAT",
      );
    case "stat-menu":
      return pagesOf(
        [
          { n: "1", label: "Type" },
          { n: "2", label: "Data" },
          { n: "3", label: "Sum" },
          { n: "4", label: "Var" },
          { n: "5", label: "MinMax" },
          { n: "6", label: "Reg" },
        ],
        "STAT",
      );
    case "stat-sum":
      return pagesOf(
        [
          { n: "1", label: "Σx" },
          { n: "2", label: "Σx²" },
          { n: "3", label: "Σy" },
          { n: "4", label: "Σxy" },
        ],
        "SUM",
      );
    case "stat-var":
      return pagesOf(
        [
          { n: "1", label: "n" },
          { n: "2", label: "x̄" },
          { n: "3", label: "σx" },
          { n: "4", label: "sx" },
        ],
        "VAR",
      );
    case "stat-mm":
      return pagesOf(
        [
          { n: "1", label: "minX" },
          { n: "2", label: "maxX" },
          { n: "3", label: "Q1" },
          { n: "4", label: "med" },
          { n: "5", label: "Q3" },
        ],
        "MINMAX",
      );
    case "stat-reg":
      return pagesOf(
        [
          { n: "1", label: "a" },
          { n: "2", label: "b" },
          { n: "3", label: "r" },
          { n: "4", label: "ŷ" },
          { n: "5", label: "x̂" },
        ],
        "REG",
      );
    case "eqn":
      return pagesOf(
        [
          { n: "1", label: "anX+bnY=cn" },
          { n: "2", label: "anX+bnY+cnZ=dn" },
          { n: "3", label: "aX²+bX+c=0" },
          { n: "4", label: "aX³+bX²+cX+d=0" },
        ],
        "EQN",
      );
    case "mat":
      return pagesOf(
        [
          { n: "1", label: "Edit A" },
          { n: "2", label: "Edit B" },
          { n: "3", label: "det A" },
          { n: "4", label: "A⁻¹" },
          { n: "5", label: "A+B" },
          { n: "6", label: "A−B" },
          { n: "7", label: "A×B" },
        ],
        "MATRIX",
      );
    case "vec":
      return pagesOf(
        [
          { n: "1", label: "Edit A" },
          { n: "2", label: "Edit B" },
          { n: "3", label: "A·B" },
          { n: "4", label: "A×B" },
          { n: "5", label: "|A|" },
          { n: "6", label: "∠A,B" },
        ],
        "VECTOR",
      );
    default:
      return { title: "", items: [], pages: 1 };
  }
}

function menuKey(s: State, kind: MenuKind, page: number, key: KeyId) {
  const meta = menuItems(kind, page);
  if (key === "up" || key === "down" || key === "left" || key === "right") {
    if (kind === "setup" && (key === "left" || key === "right")) {
      s.contrast = Math.max(0, Math.min(4, s.contrast + (key === "left" ? -1 : 1)));
      return;
    }
    const dir = key === "up" || key === "left" ? -1 : 1;
    const pages = menuItems(kind, 0).pages;
    s.screen = { id: "menu", kind, page: (page + dir + pages) % pages };
    return;
  }
  const digit = digitOf(key);
  if (!digit) return;
  if (kind === "setup" && (digit === "5" || digit === "6")) {
    s.screen = { id: "ask", kind: "calc", names: [digit === "5" ? "Fix" : "Sci"], idx: 0, buf: "" };
    return;
  }
  if (kind === "const" || kind === "conv") {
    const size = 8;
    const idx = page * size + Number(digit) - 1;
    if (kind === "const") {
      const c = CONSTANTS[idx];
      if (!c) return;
      s.screen = { id: "main" };
      s.phase = "edit";
      insertName(s, c.id);
      return;
    }
    const c = CONVERSIONS[idx];
    if (!c) return;
    applyConv(s, c.id);
    return;
  }
  pickMenu(s, kind, digit);
}

function pickMenu(s: State, kind: MenuKind, digit: string) {
  if (kind === "mode") {
    const modes: CalcMode[] = ["comp", "cmplx", "stat", "base", "eqn", "matrix", "table", "vector"];
    const m = modes[Number(digit) - 1];
    if (m) enterMode(s, m);
    return;
  }
  if (kind === "setup") {
    if (digit === "1") s.mathIO = !s.mathIO;
    if (digit === "2") s.angle = "deg";
    if (digit === "3") s.angle = "rad";
    if (digit === "4") s.angle = "gra";
    if (digit === "7") s.fmt = { k: "norm", n: s.fmt.k === "norm" && s.fmt.n === 2 ? 1 : 2 };
    if (digit === "8") s.mixed = !s.mixed;
    if (digit === "1" || digit === "8") s.polar = digit === "1" ? s.polar : !s.polar && s.mode === "cmplx" ? s.polar : s.polar;
    if (["1", "2", "3", "4", "7", "8"].includes(digit)) s.screen = home(s);
    return;
  }
  if (kind === "clr") {
    if (digit === "1") {
      s.angle = "deg";
      s.fmt = { k: "norm", n: 2 };
      s.mathIO = true;
      s.mixed = false;
      s.polar = false;
    }
    if (digit === "2" || digit === "3") {
      for (const k of Object.keys(s.vars)) s.vars[k] = z();
      s.ans = z();
    }
    if (digit === "3") {
      s.hist = [];
      s.statRows = [];
      s.expr = [];
      s.cur = emptyCur();
      s.matA = [
        [1, 0],
        [0, 1],
      ];
      s.matB = [
        [0, 0],
        [0, 0],
      ];
      s.vecA = [0, 0];
      s.vecB = [0, 0];
      s.mode = "comp";
    }
    s.screen = { id: "main" };
    s.phase = "edit";
    s.pretty = null;
    return;
  }
  if (kind === "logic") {
    const ops = ["AND", "OR", "XOR", "XNOR", "NOT", "NEG"] as const;
    const op = ops[Number(digit) - 1];
    s.screen = { id: "main" };
    s.mode = "base";
    if (!op) return;
    if (op === "NOT" || op === "NEG") fnCall(s, op);
    else putOp(s, op);
    return;
  }
  if (kind === "stat-type") {
    s.statKind = digit === "2" ? "lin" : "1var";
    s.statRows = [];
    s.statRow = 0;
    s.statCol = 0;
    s.statBuf = "";
    s.statReplace = true;
    s.mode = "stat";
    s.screen = { id: "stat" };
    return;
  }
  if (kind === "stat-menu") {
    if (digit === "1") s.screen = { id: "menu", kind: "stat-type", page: 0 };
    if (digit === "2") s.screen = { id: "stat" };
    if (digit === "3") s.screen = { id: "menu", kind: "stat-sum", page: 0 };
    if (digit === "4") s.screen = { id: "menu", kind: "stat-var", page: 0 };
    if (digit === "5") s.screen = { id: "menu", kind: "stat-mm", page: 0 };
    if (digit === "6") s.screen = { id: "menu", kind: "stat-reg", page: 0 };
    return;
  }
  if (kind === "stat-sum" || kind === "stat-var" || kind === "stat-mm" || kind === "stat-reg") {
    showStat(s, kind, digit);
    return;
  }
  if (kind === "eqn") {
    const spec = {
      "1": { kind: "2" as const, labels: ["a1", "b1", "c1", "a2", "b2", "c2"] },
      "2": { kind: "3" as const, labels: ["a1", "b1", "c1", "d1", "a2", "b2", "c2", "d2", "a3", "b3", "c3", "d3"] },
      "3": { kind: "q" as const, labels: ["a", "b", "c"] },
      "4": { kind: "c" as const, labels: ["a", "b", "c", "d"] },
    }[digit];
    if (!spec) return;
    s.screen = { id: "eqn-in", kind: spec.kind, labels: spec.labels, vals: [], i: 0, buf: "" };
    return;
  }
  if (kind === "mat") {
    if (digit === "1" || digit === "2") {
      const which = digit === "1" ? "A" : "B";
      const m = which === "A" ? s.matA : s.matB;
      s.screen = { id: "edit-mat", which, rows: m.length, cols: m[0].length, i: 0, buf: String(m[0][0]), draft: m.flat() };
      return;
    }
    try {
      if (digit === "3") {
        if (s.matA.length !== s.matA[0].length) throw new CalcError("Math ERROR");
        showNum(s, "det A", matDet(s.matA), "mat");
      } else if (digit === "4") {
        showMat(s, "A⁻¹", matInv(s.matA));
      } else if (digit === "5") showMat(s, "A+B", matAdd(s.matA, s.matB));
      else if (digit === "6") showMat(s, "A−B", matAdd(s.matA, s.matB, true));
      else if (digit === "7") showMat(s, "A×B", matMul(s.matA, s.matB));
    } catch (e) {
      s.screen = { id: "list", title: "MATRIX", rows: [{ k: "", v: e instanceof CalcError ? e.message : "Math ERROR" }], back: "mat" };
    }
    return;
  }
  if (kind === "vec") {
    if (digit === "1" || digit === "2") {
      const which = digit === "1" ? "A" : "B";
      const v = which === "A" ? s.vecA : s.vecB;
      s.screen = { id: "edit-vec", which, n: v.length, i: 0, buf: String(v[0] ?? 0), draft: v.slice() };
      return;
    }
    try {
      if (digit === "3") showNum(s, "A·B", dot(s.vecA, s.vecB), "vec");
      else if (digit === "4") {
        const c = cross(pad3(s.vecA), pad3(s.vecB));
        showMat(s, "A×B", c.map((n) => [n]));
      } else if (digit === "5") showNum(s, "|A|", mag(s.vecA), "vec");
      else if (digit === "6") {
        const d = dot(s.vecA, s.vecB);
        const ang = Math.acos(Math.max(-1, Math.min(1, d / (mag(s.vecA) * mag(s.vecB) || 1))));
        const shown = convertAngle(ang, "rad", s.angle);
        showNum(s, "θ", shown, "vec");
      }
    } catch (e) {
      s.screen = { id: "list", title: "VECTOR", rows: [{ k: "", v: e instanceof CalcError ? e.message : "Math ERROR" }], back: "vec" };
    }
  }
}

function pad3(v: number[]): number[] {
  return [v[0] ?? 0, v[1] ?? 0, v[2] ?? 0];
}

function showNum(s: State, k: string, n: number, back: "mat" | "vec" | "stat") {
  s.ans = C(n);
  s.screen = { id: "list", title: k, rows: [{ k, v: fmtNum(s, n) }], back: back === "stat" ? "stat" : back };
}

function showMat(s: State, title: string, m: number[][]) {
  s.screen = {
    id: "grid",
    title,
    cols: m[0]?.length ?? 1,
    cells: m.flat().map((n) => fmtNum(s, n)),
    back: s.mode === "vector" ? "vec" : "mat",
  };
}

function showStat(s: State, kind: MenuKind, digit: string) {
  try {
    const rows = s.statRows;
    if (!rows.length) throw new CalcError("No Data");
    const one = stat1(rows);
    const lin = s.statKind === "lin" ? statLin(rows) : null;
    let label = "";
    let value = 0;
    if (kind === "stat-sum") {
      const t = [
        ["Σx", one.sx],
        ["Σx²", one.sx2],
        ["Σy", lin?.sy ?? NaN],
        ["Σxy", lin?.sxy ?? NaN],
      ][Number(digit) - 1];
      if (!t || !Number.isFinite(t[1] as number)) throw new CalcError("Math ERROR");
      label = t[0] as string;
      value = t[1] as number;
    } else if (kind === "stat-var") {
      const t = [
        ["n", one.n],
        ["x̄", one.mean],
        ["σx", one.pop],
        ["sx", one.samp],
      ][Number(digit) - 1];
      if (!t || !Number.isFinite(t[1] as number)) throw new CalcError("Math ERROR");
      label = String(t[0]);
      value = t[1] as number;
    } else if (kind === "stat-mm") {
      const t = [
        ["minX", one.min],
        ["maxX", one.max],
        ["Q1", one.q1],
        ["med", one.med],
        ["Q3", one.q3],
      ][Number(digit) - 1];
      if (!t) return;
      label = String(t[0]);
      value = t[1] as number;
    } else if (kind === "stat-reg") {
      if (!lin) throw new CalcError("Math ERROR");
      if (digit === "4") {
        s.screen = { id: "ask", kind: "yhat", names: ["x"], idx: 0, buf: "" };
        return;
      }
      if (digit === "5") {
        s.screen = { id: "ask", kind: "xhat", names: ["y"], idx: 0, buf: "" };
        return;
      }
      const t = [
        ["a", lin.a],
        ["b", lin.b],
        ["r", lin.r],
      ][Number(digit) - 1];
      if (!t || !Number.isFinite(t[1] as number)) throw new CalcError("Math ERROR");
      label = String(t[0]);
      value = t[1] as number;
    }
    showNum(s, label, value, "stat");
  } catch (e) {
    s.screen = { id: "list", title: "STAT", rows: [{ k: "", v: e instanceof CalcError ? e.message : "Math ERROR" }], back: "stat" };
  }
}

function statCols(s: State): ("x" | "y" | "f")[] {
  if (s.statKind === "lin") return s.freqOn ? ["x", "y", "f"] : ["x", "y"];
  return s.freqOn ? ["x", "f"] : ["x"];
}

function statKey(s: State, key: KeyId) {
  if (s.shift && key === "d1") {
    s.shift = false;
    s.screen = { id: "menu", kind: "stat-menu", page: 0 };
    return;
  }
  const cols = statCols(s);
  if (/^d\d$/.test(key) || key === "dot" || key === "neg" || key === "del") {
    if (s.statReplace && /^d\d$/.test(key)) s.statBuf = "";
    if (s.statReplace && key === "dot") s.statBuf = "";
    if (s.statReplace && key === "neg") s.statBuf = "";
    const t = typeBuf(s.statBuf, key, true);
    if (t !== null) s.statBuf = t;
    s.statReplace = false;
    return;
  }
  if (key === "eq" || key === "right" || key === "down" || key === "left" || key === "up") {
    commitStat(s);
    if (key === "left") s.statCol = (s.statCol - 1 + cols.length) % cols.length;
    if (key === "right") s.statCol = (s.statCol + 1) % cols.length;
    if (key === "up") s.statRow = Math.max(0, s.statRow - 1);
    if (key === "down") s.statRow = Math.min(s.statRows.length, s.statRow + 1);
    if (key === "eq") {
      s.statCol += 1;
      if (s.statCol >= cols.length) {
        s.statCol = 0;
        s.statRow = Math.min(s.statRows.length, s.statRow + 1);
      }
    }
    loadStat(s);
  }
}

function typeBuf(buf: string, key: KeyId, _dot: boolean): string | null {
  if (/^d\d$/.test(key)) return buf + key.slice(1);
  if (key === "dot") return buf.includes(".") ? buf : (buf || "0") + ".";
  if (key === "neg") return buf.startsWith("-") ? buf.slice(1) : "-" + buf;
  if (key === "del") return buf.slice(0, -1);
  return null;
}

function commitStat(s: State) {
  const cols = statCols(s);
  const name = cols[s.statCol] ?? "x";
  if (s.statRow > s.statRows.length) s.statRow = s.statRows.length;
  if (!s.statBuf.trim()) return;
  const v = Number(s.statBuf);
  if (!Number.isFinite(v)) return;
  if (name === "f" && (!Number.isInteger(v) || v <= 0)) return;
  if (s.statRow === s.statRows.length) s.statRows.push({ x: 0, y: 0, f: 1 });
  s.statRows[s.statRow][name] = v;
}

function loadStat(s: State) {
  const cols = statCols(s);
  if (s.statCol >= cols.length) s.statCol = 0;
  if (s.statRow >= s.statRows.length) {
    s.statBuf = "";
    s.statReplace = true;
    return;
  }
  const name = cols[s.statCol];
  s.statBuf = String(s.statRows[s.statRow][name]);
  s.statReplace = true;
}

function askKey(s: State, key: KeyId) {
  const scr = s.screen;
  if (scr.id !== "ask") return;
  if (scr.names[0] === "Fix" || scr.names[0] === "Sci") {
    const d = digitOf(key);
    if (d !== null && d !== "") {
      const n = Number(d);
      s.fmt = scr.names[0] === "Fix" ? { k: "fix", d: n } : { k: "sci", d: n };
      s.screen = home(s);
    }
    return;
  }
  const t = typeBuf(scr.buf, key, true);
  if (t !== null) {
    scr.buf = t;
    return;
  }
  if (key !== "eq") return;
  const v = Number(scr.buf || "0");
  if (!Number.isFinite(v)) return;
  if (scr.kind === "yhat" || scr.kind === "xhat") {
    try {
      const lin = statLin(s.statRows);
      const out = scr.kind === "yhat" ? lin.a + lin.b * v : (v - lin.a) / lin.b;
      showNum(s, scr.kind === "yhat" ? "ŷ" : "x̂", out, "stat");
    } catch (e) {
      s.screen = { id: "list", title: "REG", rows: [{ k: "", v: e instanceof CalcError ? e.message : "Math ERROR" }], back: "stat" };
    }
    return;
  }
  const name = scr.names[scr.idx];
  s.vars[name] = C(v);
  if (scr.idx < scr.names.length - 1) {
    const next = scr.names[scr.idx + 1];
    s.screen = { ...scr, idx: scr.idx + 1, buf: String(s.vars[next]?.re ?? 0) };
    return;
  }
  s.screen = { id: "main" };
  if (scr.kind === "solve") {
    try {
      const x = solveNewton(s, v);
      s.vars.X = C(x);
      s.ans = C(x);
      s.banner = "X";
      s.pretty = prettyReal(x, s.fmt, s.mixed);
      s.phase = "result";
    } catch (e) {
      s.phase = "error";
      s.pretty = { t: "err", s: e instanceof CalcError ? e.message : "Can't Solve" };
    }
    return;
  }
  equals(s);
}

function eqnKey(s: State, key: KeyId) {
  const scr = s.screen;
  if (scr.id !== "eqn-in") return;
  const t = typeBuf(scr.buf, key, true);
  if (t !== null) {
    scr.buf = t;
    return;
  }
  if (key !== "eq") return;
  const v = scr.buf.trim() === "" ? 0 : Number(scr.buf);
  if (!Number.isFinite(v)) return;
  const vals = scr.vals.concat(v);
  if (vals.length < scr.labels.length) {
    s.screen = { ...scr, vals, i: vals.length, buf: "" };
    return;
  }
  try {
    let rows: { k: string; v: string }[] = [];
    if (scr.kind === "q") {
      const xs = solveQuad(vals[0], vals[1], vals[2]);
      rows = xs.map((x, i) => ({ k: "x" + (i + 1), v: fmtVal(s, x) }));
    } else if (scr.kind === "c") {
      const xs = solveCubic(vals[0], vals[1], vals[2], vals[3]);
      rows = xs.map((x, i) => ({ k: "x" + (i + 1), v: fmtVal(s, x) }));
    } else if (scr.kind === "2") {
      const [x, y] = solveSystem([
        [vals[0], vals[1], vals[2]],
        [vals[3], vals[4], vals[5]],
      ]);
      rows = [
        { k: "X", v: fmtNum(s, x) },
        { k: "Y", v: fmtNum(s, y) },
      ];
      s.vars.X = C(x);
      s.vars.Y = C(y);
    } else {
      const [x, y, z] = solveSystem([
        [vals[0], vals[1], vals[2], vals[3]],
        [vals[4], vals[5], vals[6], vals[7]],
        [vals[8], vals[9], vals[10], vals[11]],
      ]);
      rows = [
        { k: "X", v: fmtNum(s, x) },
        { k: "Y", v: fmtNum(s, y) },
        { k: "Z", v: fmtNum(s, z) },
      ];
    }
    s.screen = { id: "list", title: "EQN", rows, back: "eqn" };
  } catch (e) {
    s.screen = { id: "list", title: "EQN", rows: [{ k: "", v: e instanceof CalcError ? e.message : "Math ERROR" }], back: "eqn" };
  }
}

function tableAsk(s: State, key: KeyId) {
  const scr = s.screen;
  if (scr.id !== "table-ask") return;
  const t = typeBuf(scr.buf, key, true);
  if (t !== null) {
    scr.buf = t;
    return;
  }
  if (key !== "eq") return;
  const v = Number(scr.buf);
  if (!Number.isFinite(v)) return;
  if (scr.stage === "start") s.screen = { ...scr, stage: "end", start: scr.buf, buf: "" };
  else if (scr.stage === "end") s.screen = { ...scr, stage: "step", end: scr.buf, buf: "" };
  else {
    const start = Number(scr.start);
    const end = Number(scr.end);
    const step = v;
    if (step === 0 || !Number.isFinite(start) || !Number.isFinite(end)) return;
    const n = Math.floor((end - start) / step + 1e-8) + 1;
    if (n < 1 || n > 40) {
      s.screen = { id: "list", title: "TABLE", rows: [{ k: "", v: "Range ERROR" }], back: "main" };
      return;
    }
    const rows: { x: string; y: string }[] = [];
    for (let i = 0; i < n; i++) {
      const x = start + i * step;
      const prev = s.vars.X;
      s.vars.X = C(x);
      try {
        const ctx = makeCtx({ angle: s.angle, complex: false, vars: s.vars, ans: s.ans, consts: constMap() });
        const y = evaluate(s.tableFn, ctx);
        rows.push({ x: fmtNum(s, x), y: fmtVal(s, y) });
      } catch {
        rows.push({ x: fmtNum(s, x), y: "ERR" });
      }
      s.vars.X = prev;
    }
    s.screen = { id: "table", rows, top: 0 };
  }
}

function tableScroll(s: State, key: KeyId) {
  const scr = s.screen;
  if (scr.id !== "table") return;
  if (key === "down") scr.top = Math.min(Math.max(0, scr.rows.length - 4), scr.top + 1);
  if (key === "up") scr.top = Math.max(0, scr.top - 1);
}

function gridEdit(s: State, key: KeyId) {
  const scr = s.screen;
  if (scr.id !== "edit-mat" && scr.id !== "edit-vec") return;
  if (/^d[123]$/.test(key) && scr.i === 0 && scr.buf === String(scr.id === "edit-mat" ? (scr.which === "A" ? s.matA : s.matB)[0][0] : 0) && scr.draft.length && key === "d2") {
    /* dimension shortcut skipped */
  }
  const t = typeBuf(scr.buf, key, true);
  if (t !== null && key !== "eq") {
    scr.buf = t;
    return;
  }
  if ((key === "up" || key === "down") && scr.id === "edit-mat" && scr.i === 0) {
    const n = key === "up" ? 3 : 2;
    const blank = Array.from({ length: n * n }, () => 0);
    s.screen = { ...scr, rows: n, cols: n, draft: blank, i: 0, buf: "0" };
    return;
  }
  if ((key === "up" || key === "down") && scr.id === "edit-vec" && scr.i === 0) {
    const n = key === "up" ? 3 : 2;
    s.screen = { ...scr, n, draft: Array.from({ length: n }, () => 0), i: 0, buf: "0" };
    return;
  }
  if (key !== "eq") return;
  const v = scr.buf.trim() === "" ? 0 : Number(scr.buf);
  if (!Number.isFinite(v)) return;
  const total = scr.id === "edit-mat" ? scr.rows * scr.cols : scr.n;
  const draft = scr.draft.slice();
  draft[scr.i] = v;
  if (scr.i + 1 < total) {
    s.screen = { ...scr, draft, i: scr.i + 1, buf: String(draft[scr.i + 1] ?? 0) };
    return;
  }
  if (scr.id === "edit-mat") {
    const m: number[][] = [];
    for (let r = 0; r < scr.rows; r++) m.push(draft.slice(r * scr.cols, (r + 1) * scr.cols));
    if (scr.which === "A") s.matA = m;
    else s.matB = m;
    s.screen = { id: "menu", kind: "mat", page: 0 };
  } else {
    if (scr.which === "A") s.vecA = draft.slice(0, scr.n);
    else s.vecB = draft.slice(0, scr.n);
    s.screen = { id: "menu", kind: "vec", page: 0 };
  }
}

function applyConv(s: State, id: string) {
  const c = CONVERSIONS.find((x) => x.id === id);
  if (!c) return;
  let src = s.ans.re;
  if (s.screen.id === "main" || true) {
    if (s.phase === "edit" && s.expr.length) {
      const v = run(s, s.expr);
      if (!v) return;
      src = v.re;
    }
  }
  const out = c.map(src);
  s.screen = { id: "main" };
  s.mode = s.mode === "base" ? "comp" : s.mode;
  s.ans = C(out);
  s.banner = c.label;
  s.pretty = present(s, s.ans);
  s.phase = "result";
  s.expr = [];
  s.cur = emptyCur();
}

function digitOf(key: KeyId): string | null {
  return /^d\d$/.test(key) ? key.slice(1) : null;
}

export function shownPretty(s: State): Pretty | null {
  if (s.showAlt && s.alt) return s.alt;
  return s.pretty;
}

export function lcdContrast(level: number): string {
  return ["#e7f6f0", "#def0e8", "#d7ebe3", "#c5ddd4", "#b3cfc4"][Math.max(0, Math.min(4, level))] ?? "#d7ebe3";
}

export function statView(s: State): { cols: string[]; rows: string[][]; cursor: [number, number]; buf: string } {
  const cols = statCols(s);
  const rows = s.statRows.map((r) => cols.map((c) => String(r[c])));
  if (s.statRow >= s.statRows.length) rows.push(cols.map(() => ""));
  return { cols, rows, cursor: [s.statRow, s.statCol], buf: s.statBuf };
}
