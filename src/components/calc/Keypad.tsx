import type { ReactNode } from "react";
import type { KeyId } from "@/lib/calc/machine";

type Tone = "fn" | "num" | "green" | "round";

type KeyDef = {
  id: KeyId;
  main: ReactNode;
  shift?: ReactNode;
  alpha?: ReactNode;
  base?: ReactNode;
  tone?: Tone;
  aria: string;
};

function K({
  def,
  onKey,
}: {
  def: KeyDef;
  onKey: (id: KeyId) => void;
}) {
  return (
    <button type="button" className={`ckey ${def.tone ?? "fn"}`} aria-label={def.aria} onClick={() => onKey(def.id)}>
      <span className="leg">
        {def.shift && <span className="leg-s">{def.shift}</span>}
        {def.alpha && <span className="leg-a">{def.alpha}</span>}
        {def.base && <span className="leg-b">{def.base}</span>}
      </span>
      <span className="face">{def.main}</span>
    </button>
  );
}

const sup = (t: string) => <sup>{t}</sup>;

export function Keypad({ onKey }: { onKey: (id: KeyId) => void }) {
  return (
    <div className="pad">
      <div className="row nav">
        <button type="button" className="ckey round" aria-label="SHIFT" onClick={() => onKey("shift")}>
          <span className="face gold">SHIFT</span>
        </button>
        <button type="button" className="ckey round" aria-label="ALPHA" onClick={() => onKey("alpha")}>
          <span className="face pink">ALPHA</span>
        </button>
        <div className="dpad" aria-label="方向键">
          <button type="button" className="d up" aria-label="上" onClick={() => onKey("up")} />
          <button type="button" className="d left" aria-label="左" onClick={() => onKey("left")} />
          <button type="button" className="d right" aria-label="右" onClick={() => onKey("right")} />
          <button type="button" className="d down" aria-label="下" onClick={() => onKey("down")} />
          <span className="replay">REPLAY</span>
        </div>
        <K def={{ id: "mode", main: "MODE", shift: "SETUP", tone: "round", aria: "MODE" }} onKey={onKey} />
        <K def={{ id: "on", main: "ON", tone: "round", aria: "ON" }} onKey={onKey} />
      </div>

      <div className="row r4">
        <K def={{ id: "calc", main: "CALC", shift: "SOLVE", aria: "CALC" }} onKey={onKey} />
        <K def={{ id: "int", main: "∫", shift: "d/dx", aria: "积分" }} onKey={onKey} />
        <K def={{ id: "inv", main: <>x{sup("−1")}</>, shift: "x!", aria: "倒数" }} onKey={onKey} />
        <K def={{ id: "logb", main: <>log{subBox()}</>, aria: "对数" }} onKey={onKey} />
      </div>

      <div className="row r6">
        <K def={{ id: "frac", main: <span className="mini-frac"><i /><i /></span>, aria: "分数" }} onKey={onKey} />
        <K def={{ id: "sqrt", main: "√", aria: "平方根" }} onKey={onKey} />
        <K def={{ id: "sq", main: <>x{sup("2")}</>, shift: <>x{sup("3")}</>, base: "DEC", aria: "平方" }} onKey={onKey} />
        <K def={{ id: "pow", main: <>x{sup("□")}</>, shift: <>{sup("n")}√</>, base: "HEX", aria: "乘方" }} onKey={onKey} />
        <K def={{ id: "log", main: "log", shift: <>10{sup("x")}</>, base: "BIN", aria: "log" }} onKey={onKey} />
        <K def={{ id: "ln", main: "ln", shift: <>e{sup("x")}</>, base: "OCT", aria: "ln" }} onKey={onKey} />
      </div>

      <div className="row r6">
        <K def={{ id: "neg", main: "(−)", shift: "∠", alpha: "A", aria: "负号" }} onKey={onKey} />
        <K def={{ id: "dms", main: "°′″", shift: "FACT", alpha: "B", aria: "度分秒" }} onKey={onKey} />
        <K def={{ id: "hyp", main: "hyp", shift: "Abs", alpha: "C", aria: "双曲" }} onKey={onKey} />
        <K def={{ id: "sin", main: "sin", shift: "sin⁻¹", alpha: "D", aria: "sin" }} onKey={onKey} />
        <K def={{ id: "cos", main: "cos", shift: "cos⁻¹", alpha: "E", aria: "cos" }} onKey={onKey} />
        <K def={{ id: "tan", main: "tan", shift: "tan⁻¹", alpha: "F", aria: "tan" }} onKey={onKey} />
      </div>

      <div className="row r6">
        <K def={{ id: "rcl", main: "RCL", shift: "STO", aria: "调用" }} onKey={onKey} />
        <K def={{ id: "eng", main: "ENG", shift: "←", alpha: "i", aria: "工程记数" }} onKey={onKey} />
        <K def={{ id: "lpar", main: "(", shift: "%", alpha: ",", aria: "左括号" }} onKey={onKey} />
        <K def={{ id: "rpar", main: ")", alpha: "X", aria: "右括号" }} onKey={onKey} />
        <K def={{ id: "sd", main: "S⇔D", shift: "a b/c", alpha: "Y", aria: "分数小数切换" }} onKey={onKey} />
        <K def={{ id: "mplus", main: "M+", shift: "M−", alpha: "M", aria: "记忆加" }} onKey={onKey} />
      </div>

      <div className="row r5">
        <K def={{ id: "d7", main: "7", shift: "CONST", tone: "num", aria: "7" }} onKey={onKey} />
        <K def={{ id: "d8", main: "8", shift: "CONV", tone: "num", aria: "8" }} onKey={onKey} />
        <K def={{ id: "d9", main: "9", shift: "CLR", tone: "num", aria: "9" }} onKey={onKey} />
        <K def={{ id: "del", main: "DEL", shift: "INS", tone: "green", aria: "删除" }} onKey={onKey} />
        <K def={{ id: "ac", main: "AC", shift: "OFF", tone: "green", aria: "清除" }} onKey={onKey} />
      </div>
      <div className="row r5">
        <K def={{ id: "d4", main: "4", shift: "MATRIX", tone: "num", aria: "4" }} onKey={onKey} />
        <K def={{ id: "d5", main: "5", shift: "VECTOR", tone: "num", aria: "5" }} onKey={onKey} />
        <K def={{ id: "d6", main: "6", tone: "num", aria: "6" }} onKey={onKey} />
        <K def={{ id: "mul", main: "×", shift: "nPr", tone: "num", aria: "乘" }} onKey={onKey} />
        <K def={{ id: "div", main: "÷", shift: "nCr", tone: "num", aria: "除" }} onKey={onKey} />
      </div>
      <div className="row r5">
        <K def={{ id: "d1", main: "1", shift: "STAT", tone: "num", aria: "1" }} onKey={onKey} />
        <K def={{ id: "d2", main: "2", shift: "CMPLX", tone: "num", aria: "2" }} onKey={onKey} />
        <K def={{ id: "d3", main: "3", shift: "BASE", tone: "num", aria: "3" }} onKey={onKey} />
        <K def={{ id: "add", main: "+", shift: "Pol", tone: "num", aria: "加" }} onKey={onKey} />
        <K def={{ id: "sub", main: "−", shift: "Rec", tone: "num", aria: "减" }} onKey={onKey} />
      </div>
      <div className="row r5">
        <K def={{ id: "d0", main: "0", shift: "Rnd", tone: "num", aria: "0" }} onKey={onKey} />
        <K def={{ id: "dot", main: "·", shift: "Ran#", tone: "num", aria: "小数点" }} onKey={onKey} />
        <K def={{ id: "exp", main: <>×10{sup("x")}</>, shift: "RanInt", alpha: "π", tone: "num", aria: "科学计数" }} onKey={onKey} />
        <K def={{ id: "ans", main: "Ans", shift: "DRG▶", alpha: "e", tone: "num", aria: "上一个答案" }} onKey={onKey} />
        <K def={{ id: "eq", main: "=", tone: "num", aria: "等于" }} onKey={onKey} />
      </div>
    </div>
  );
}

function subBox() {
  return <sub>□</sub>;
}
