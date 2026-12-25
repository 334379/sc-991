import { useEffect, useRef } from "react";
import { NAME_LABEL } from "@/lib/calc/catalog";
import type { Box, Cursor, Node, Slot } from "@/lib/calc/types";

const FN_LABEL: Record<string, string> = {
  asin: "sin⁻¹",
  acos: "cos⁻¹",
  atan: "tan⁻¹",
  asinh: "sinh⁻¹",
  acosh: "cosh⁻¹",
  atanh: "tanh⁻¹",
  RanInt: "RanInt#",
  NOT: "Not",
  NEG: "Neg",
  log: "log",
  ln: "ln",
  Pol: "Pol",
  Rec: "Rec",
  sqrt: "√",
  abs: "Abs",
  arg: "arg",
};

function sameStack(a: Slot[], b: Slot[]) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function ExprView({ box, cursor, active }: { box: Box; cursor: Cursor; active: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    ref.current?.querySelector(".caret")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [cursor, box, active]);
  return (
    <span className="expr" ref={ref}>
      <BoxView box={box} cursor={cursor} path={[]} active={active} />
    </span>
  );
}

function BoxView({ box, cursor, path, active }: { box: Box; cursor: Cursor; path: Slot[]; active: boolean }) {
  const here = active && sameStack(cursor.stack, path);
  const parts = [];
  for (let i = 0; i <= box.length; i++) {
    if (here && cursor.index === i) parts.push(<Caret key={"c" + i + path.length} />);
    if (i === box.length) break;
    parts.push(<NodeView key={box[i].id} node={box[i]} cursor={cursor} path={path} active={active} />);
  }
  const empty = box.length === 0;
  return <span className={empty ? "slot empty" : "slot"}>{parts}</span>;
}

function Caret() {
  return <span className="caret" aria-hidden />;
}

function NodeView({ node, cursor, path, active }: { node: Node; cursor: Cursor; path: Slot[]; active: boolean }) {
  switch (node.kind) {
    case "num":
      return <span>{node.text}</span>;
    case "op":
      return <span className="op">{node.op === "-" ? "−" : node.op}</span>;
    case "sym":
      return <span>{node.sym}</span>;
    case "name":
      return <span className="nm">{NAME_LABEL[node.name] ?? node.name}</span>;
    case "fn":
      return <span className="fn">{FN_LABEL[node.name] ?? node.name}</span>;
    case "post":
      return <span>{node.op}</span>;
    case "frac":
      return (
        <span className="frac">
          <BoxView box={node.num} cursor={cursor} path={[...path, { k: "frac", id: node.id, p: "num" }]} active={active} />
          <BoxView box={node.den} cursor={cursor} path={[...path, { k: "frac", id: node.id, p: "den" }]} active={active} />
        </span>
      );
    case "sqrt":
      return (
        <span className="sqrt">
          {node.index && (
            <span className="sqrt-i">
              <BoxView box={node.index} cursor={cursor} path={[...path, { k: "sqrt", id: node.id, p: "index" }]} active={active} />
            </span>
          )}
          <span className="rad">√</span>
          <span className="radicand">
            <BoxView box={node.body} cursor={cursor} path={[...path, { k: "sqrt", id: node.id, p: "body" }]} active={active} />
          </span>
        </span>
      );
    case "pow":
      return (
        <sup className="pow">
          <BoxView box={node.exp} cursor={cursor} path={[...path, { k: "pow", id: node.id }]} active={active} />
        </sup>
      );
    case "abs":
      return (
        <span className="abs">
          <span>|</span>
          <BoxView box={node.body} cursor={cursor} path={[...path, { k: "abs", id: node.id }]} active={active} />
          <span>|</span>
        </span>
      );
    case "logb":
      return (
        <span className="logb">
          <span>log</span>
          <sub>
            <BoxView box={node.base} cursor={cursor} path={[...path, { k: "logb", id: node.id, p: "base" }]} active={active} />
          </sub>
          <span className="log-arg">
            <BoxView box={node.arg} cursor={cursor} path={[...path, { k: "logb", id: node.id, p: "arg" }]} active={active} />
          </span>
        </span>
      );
    case "sci":
      return (
        <span className="sci">
          <span>×10</span>
          <sup>
            <BoxView box={node.exp} cursor={cursor} path={[...path, { k: "sci", id: node.id }]} active={active} />
          </sup>
        </span>
      );
    case "intg":
      return (
        <span className="intg">
          <span className="intg-lim">
            <BoxView box={node.b} cursor={cursor} path={[...path, { k: "intg", id: node.id, p: "b" }]} active={active} />
            <span className="intg-sign">∫</span>
            <BoxView box={node.a} cursor={cursor} path={[...path, { k: "intg", id: node.id, p: "a" }]} active={active} />
          </span>
          <BoxView box={node.fn} cursor={cursor} path={[...path, { k: "intg", id: node.id, p: "fn" }]} active={active} />
          <span className="dx">dx</span>
        </span>
      );
    case "deriv":
      return (
        <span className="deriv">
          <span>d/dx</span>
          <span>(</span>
          <BoxView box={node.fn} cursor={cursor} path={[...path, { k: "deriv", id: node.id, p: "fn" }]} active={active} />
          <span>)</span>
          <span className="at">
            <span>x=</span>
            <BoxView box={node.at} cursor={cursor} path={[...path, { k: "deriv", id: node.id, p: "at" }]} active={active} />
          </span>
        </span>
      );
    default:
      return null;
  }
}
