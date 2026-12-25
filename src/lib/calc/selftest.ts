import { C } from "./types";
import { evaluate, makeCtx } from "./eval";
import { nid, type Box } from "./types";
import { initialState, press } from "./machine";

function ctx() {
  return makeCtx({
    angle: "deg",
    complex: false,
    vars: { X: C(0), Y: C(0) },
    ans: C(0),
  });
}

function num(text: string): Box[number] {
  return { id: nid(), kind: "num", text };
}
function sym(s: "(" | ")"): Box[number] {
  return { id: nid(), kind: "sym", sym: s };
}
function op(o: "+" | "-" | "×" | "÷"): Box[number] {
  return { id: nid(), kind: "op", op: o };
}
function fn(name: string): Box[number] {
  return { id: nid(), kind: "fn", name };
}

function ev(box: Box, angle: "deg" | "rad" = "deg") {
  const c = ctx();
  c.angle = angle;
  return evaluate(box, c).re;
}

const near = (a: number, b: number, e = 1e-9) => Math.abs(a - b) < e;

const tests: [string, boolean][] = [];
function check(name: string, ok: boolean) {
  tests.push([name, ok]);
  if (!ok) console.error("FAIL", name);
}

check("1+2*3", near(ev([num("1"), op("+"), num("2"), op("×"), num("3")]), 7));
check("paren", near(ev([sym("("), num("1"), op("+"), num("2"), sym(")"), op("×"), num("3")]), 9));
check("(2+3)^2", near(ev([
  sym("("), num("2"), op("+"), num("3"), sym(")"),
  { id: nid(), kind: "pow", exp: [num("2")] },
]), 25));
check("neg square", near(ev([
  op("-"), num("3"), { id: nid(), kind: "pow", exp: [num("2")] },
]), -9));
check("sin30", near(ev([fn("sin"), sym("("), num("30"), sym(")")]), 0.5));
check("cos60", near(ev([fn("cos"), num("60")]), 0.5));
check("sin45", near(ev([fn("sin"), num("45")]), Math.SQRT2 / 2));
check("log100", near(ev([fn("log"), num("100")]), 2));
check("ln e", near(ev([fn("ln"), { id: nid(), kind: "name", name: "e" }]), 1));
check("sqrt9", near(ev([{ id: nid(), kind: "sqrt", body: [num("9")], index: null }]), 3));
check("frac", near(ev([{ id: nid(), kind: "frac", num: [num("1")], den: [num("2")] }]), 0.5));
check("5P2", near(ev([num("5"), { id: nid(), kind: "op", op: "P" }, num("2")]), 20));
check("5C2", near(ev([num("5"), { id: nid(), kind: "op", op: "C" }, num("2")]), 10));
check("fact", near(ev([num("5"), { id: nid(), kind: "post", op: "!" }]), 120));
check("percent", near(ev([num("150"), op("×"), num("20"), { id: nid(), kind: "post", op: "%" }]), 30));
check("pow10", near(ev([num("2"), { id: nid(), kind: "pow", exp: [num("10")] }]), 1024));
check("sci", near(ev([num("3"), { id: nid(), kind: "sci", exp: [num("2")] }]), 300));

const c = ctx();
c.vars.X = C(3);
const deriv = evaluate([
  { id: nid(), kind: "deriv", fn: [{ id: nid(), kind: "name", name: "X" }, { id: nid(), kind: "pow", exp: [num("2")] }], at: [num("3")] },
], c);
check("d/dx x^2 at 3", near(deriv.re, 6, 1e-4));

const integ = evaluate([
  { id: nid(), kind: "intg", fn: [{ id: nid(), kind: "name", name: "X" }], a: [num("0")], b: [num("1")] },
], ctx());
check("int x 0..1", near(integ.re, 0.5, 1e-6));

let s = initialState();
for (const k of ["d1", "add", "d2", "mul", "d3", "eq"] as const) s = press(s, k);
check("keys 1+2*3", s.phase === "result" && near(s.ans.re, 7));

s = initialState();
for (const k of ["sin", "d3", "d0", "eq"] as const) s = press(s, k);
check("keys sin30", s.phase === "result" && near(s.ans.re, 0.5));

s = initialState();
s = press(s, "mode");
s = press(s, "d3");
s = press(s, "d1");
s = press(s, "d2");
s = press(s, "eq");
s = press(s, "d4");
s = press(s, "eq");
s = press(s, "shift");
s = press(s, "d1");
s = press(s, "d4");
s = press(s, "d2");
check("stat mean", s.screen.id === "list" && near(s.ans.re, 3));

const bad = tests.filter((t) => !t[1]);
if (bad.length) {
  console.error(bad.map((b) => b[0]).join(", "));
  process.exit(1);
}
console.log("ok", tests.length);
