import { useCallback, useEffect, useState } from "react";
import { Keypad } from "@/components/calc/Keypad";
import { Screen } from "@/components/calc/Screen";
import { initialState, lcdContrast, press, type KeyId, type State } from "@/lib/calc/machine";

const STORE = "sc991-v1";

function load(): State {
  const s = initialState();
  try {
    const raw = localStorage.getItem(STORE);
    if (!raw) return s;
    const p = JSON.parse(raw) as Partial<State>;
    if (p.angle) s.angle = p.angle;
    if (p.fmt) s.fmt = p.fmt;
    if (typeof p.mathIO === "boolean") s.mathIO = p.mathIO;
    if (typeof p.mixed === "boolean") s.mixed = p.mixed;
    if (typeof p.polar === "boolean") s.polar = p.polar;
    if (typeof p.freqOn === "boolean") s.freqOn = p.freqOn;
    if (typeof p.contrast === "number") s.contrast = p.contrast;
    if (p.vars) s.vars = { ...s.vars, ...p.vars };
    if (p.ans) s.ans = p.ans;
    if (typeof p.ins === "boolean") s.ins = p.ins;
  } catch {
    /* ignore broken storage */
  }
  return s;
}

export function Device() {
  const [state, setState] = useState<State>(initialState);
  const [ready, setReady] = useState(false);
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    setState(load());
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const slim = {
      angle: state.angle,
      fmt: state.fmt,
      mathIO: state.mathIO,
      mixed: state.mixed,
      polar: state.polar,
      freqOn: state.freqOn,
      contrast: state.contrast,
      vars: state.vars,
      ans: state.ans,
      ins: state.ins,
    };
    localStorage.setItem(STORE, JSON.stringify(slim));
  }, [state, ready]);

  const onKey = useCallback((id: KeyId) => {
    if (!muted) tick();
    setState((prev) => press(prev, id));
  }, [muted]);

  useEffect(() => {
    const map: Record<string, KeyId> = {
      Enter: "eq",
      "=": "eq",
      Backspace: "del",
      Escape: "ac",
      Delete: "del",
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "up",
      ArrowDown: "down",
      "+": "add",
      "-": "sub",
      "*": "mul",
      "/": "div",
      "(": "lpar",
      ")": "rpar",
      ".": "dot",
      "^": "pow",
    };
    const letters: Record<string, KeyId> = {
      a: "neg",
      b: "dms",
      c: "hyp",
      d: "sin",
      e: "cos",
      f: "tan",
      x: "rpar",
      y: "sd",
      m: "mplus",
    };
    const onDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA")) return;
      if (e.key >= "0" && e.key <= "9") {
        e.preventDefault();
        onKey(("d" + e.key) as KeyId);
        return;
      }
      if (e.altKey && letters[e.key.toLowerCase()]) {
        e.preventDefault();
        onKey("alpha");
        onKey(letters[e.key.toLowerCase()]);
        return;
      }
      const id = map[e.key];
      if (!id) return;
      e.preventDefault();
      onKey(id);
    };
    window.addEventListener("keydown", onDown);
    return () => window.removeEventListener("keydown", onDown);
  }, [onKey]);

  return (
    <div className="desk">
      <div className="device">
        <header className="bezel">
          <div className="brand">
            <div className="logo">SOLVA</div>
            <div className="model">CS-991 PLUS</div>
            <div className="tag">NATURAL DISPLAY</div>
          </div>
          <div className="solar" aria-hidden>
            <span />
            <span />
            <span />
            <span />
          </div>
        </header>
        <div className="lcd-well">
          <div className="lcd" style={{ background: state.on ? lcdContrast(state.contrast) : undefined }}>
            <Screen state={state} />
          </div>
        </div>
        <Keypad onKey={onKey} />
      </div>
      <p className="foot">
        MODE 选模式 · SHIFT 金色功能 · ALPHA 变量 · S⇔D 分数与小数
        <button type="button" className="mute" onClick={() => setMuted((m) => !m)}>
          {muted ? "按键音关" : "按键音开"}
        </button>
      </p>
    </div>
  );
}

let audio: AudioContext | null = null;
function tick() {
  try {
    const Ctx = window.AudioContext;
    if (!Ctx) return;
    audio ??= new Ctx();
    if (audio.state === "suspended") void audio.resume();
    const o = audio.createOscillator();
    const g = audio.createGain();
    o.type = "square";
    o.frequency.value = 1400;
    g.gain.value = 0.015;
    o.connect(g);
    g.connect(audio.destination);
    const t = audio.currentTime;
    g.gain.setValueAtTime(0.015, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
    o.start(t);
    o.stop(t + 0.035);
  } catch {
    /* autoplay or missing audio */
  }
}
