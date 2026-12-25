import { ExprView } from "@/components/calc/ExprView";
import { PrettyView } from "@/components/calc/PrettyView";
import { menuItems, shownPretty, statView, type State } from "@/lib/calc/machine";

export function Screen({ state }: { state: State }) {
  if (!state.on) return <div className="lcd-off" />;
  return (
    <div className="lcd-in">
      <div className="status">
        <span className="st-left">
          {state.shift && <i>S</i>}
          {state.alpha !== "off" && <i>A</i>}
          {(state.vars.M.re !== 0 || state.vars.M.im !== 0) && <i>M</i>}
          {state.sto && <i>STO</i>}
          {state.rcl && <i>RCL</i>}
          {state.hyp && <i>hyp</i>}
          {!state.ins && <i>OVR</i>}
        </span>
        <span className="st-right">
          {state.mode === "base" && <i>{state.base}</i>}
          {state.mode !== "comp" && state.mode !== "base" && <i>{state.mode.toUpperCase()}</i>}
          {state.mathIO && state.mode !== "base" && <i>Math</i>}
          <i>{state.angle === "deg" ? "D" : state.angle === "rad" ? "R" : "G"}</i>
          {state.fmt.k === "fix" && <i>FIX</i>}
          {state.fmt.k === "sci" && <i>SCI</i>}
        </span>
      </div>
      <div className="lcd-body">
        <Body state={state} />
      </div>
    </div>
  );
}

function Body({ state }: { state: State }) {
  const scr = state.screen;
  if (scr.id === "menu") {
    const m = menuItems(scr.kind, scr.page);
    return (
      <div className="menu">
        <div className="menu-title">
          {m.title}
          {m.pages > 1 ? `  ${scr.page + 1}/${m.pages}` : ""}
          {scr.kind === "setup" ? "  ◀▶对比度" : ""}
        </div>
        <div className="menu-grid">
          {m.items.map((it) => (
            <div key={it.n + it.label}>
              <b>{it.n}</b>:{it.label}
            </div>
          ))}
        </div>
      </div>
    );
  }
  if (scr.id === "stat") {
    const v = statView(state);
    return (
      <div className="sheet">
        <div className="menu-title">{state.statKind === "lin" ? "A+BX" : "1-VAR"}</div>
        <div className="sheet-row head">
          <span />
          {v.cols.map((c) => (
            <span key={c}>{c.toUpperCase()}</span>
          ))}
        </div>
        {v.rows.map((row, r) => (
          <div className="sheet-row" key={r}>
            <span className="idx">{r + 1}</span>
            {row.map((cell, c) => {
              const on = v.cursor[0] === r && v.cursor[1] === c;
              return (
                <span key={c} className={on ? "cell on" : "cell"}>
                  {on ? v.buf || "_" : cell || "·"}
                </span>
              );
            })}
          </div>
        ))}
      </div>
    );
  }
  if (scr.id === "list") {
    return (
      <div className="sheet">
        <div className="menu-title">{scr.title}</div>
        {scr.rows.map((r, i) => (
          <div className="sheet-line" key={i}>
            {r.k ? <span>{r.k}=</span> : null}
            <span>{r.v}</span>
          </div>
        ))}
      </div>
    );
  }
  if (scr.id === "grid") {
    const rows: string[][] = [];
    for (let i = 0; i < scr.cells.length; i += scr.cols) rows.push(scr.cells.slice(i, i + scr.cols));
    return (
      <div className="sheet">
        <div className="menu-title">{scr.title}</div>
        {rows.map((r, i) => (
          <div className="sheet-line" key={i}>
            {r.join("   ")}
          </div>
        ))}
      </div>
    );
  }
  if (scr.id === "ask") {
    const name = scr.names[scr.idx] ?? "";
    const prompt = scr.kind === "solve" ? `${name}?` : scr.kind === "yhat" ? "x?" : scr.kind === "xhat" ? "y?" : `${name}?`;
    return (
      <div className="ask">
        <div className="expr-wrap">
          <ExprView box={state.expr} cursor={state.cur} active={false} />
        </div>
        <div className="ask-line">
          <span>{prompt}</span>
          <span className="ask-buf">
            {scr.buf}
            <span className="caret" />
          </span>
        </div>
      </div>
    );
  }
  if (scr.id === "eqn-in") {
    return (
      <div className="ask">
        <div className="menu-title">{scr.labels.join(" ")}</div>
        <div className="ask-line">
          <span>{scr.labels[scr.i]}=</span>
          <span className="ask-buf">
            {scr.buf}
            <span className="caret" />
          </span>
        </div>
      </div>
    );
  }
  if (scr.id === "table-fn") {
    return (
      <div className="expr-wrap tall">
        <div className="fx">f(x)=</div>
        <ExprView box={state.tableFn} cursor={state.tableCur} active />
      </div>
    );
  }
  if (scr.id === "table-ask") {
    const label = scr.stage === "start" ? "Start?" : scr.stage === "end" ? "End?" : "Step?";
    return (
      <div className="ask">
        <div className="fx">f(x) ready</div>
        <div className="ask-line">
          <span>{label}</span>
          <span className="ask-buf">
            {scr.buf}
            <span className="caret" />
          </span>
        </div>
      </div>
    );
  }
  if (scr.id === "table") {
    const slice = scr.rows.slice(scr.top, scr.top + 5);
    return (
      <div className="sheet">
        <div className="sheet-row head">
          <span>X</span>
          <span>f(X)</span>
        </div>
        {slice.map((r, i) => (
          <div className="sheet-row" key={scr.top + i}>
            <span>{r.x}</span>
            <span>{r.y}</span>
          </div>
        ))}
      </div>
    );
  }
  if (scr.id === "edit-mat" || scr.id === "edit-vec") {
    const total = scr.id === "edit-mat" ? scr.rows * scr.cols : scr.n;
    const label = scr.id === "edit-mat" ? `Mat${scr.which} ${scr.i + 1}/${total}` : `Vct${scr.which} ${scr.i + 1}/${total}`;
    return (
      <div className="ask">
        <div className="menu-title">{label}</div>
        <div className="ask-line">
          <span className="ask-buf">
            {scr.buf}
            <span className="caret" />
          </span>
        </div>
        {scr.id === "edit-mat" && scr.i === 0 && <div className="hint-in">▲3×3  ▼2×2 然后输入</div>}
      </div>
    );
  }
  const pretty = shownPretty(state);
  const showResult = state.phase !== "edit" && pretty;
  return (
    <div className={showResult ? "main-lcd result" : "main-lcd"}>
      {state.banner && <div className="banner">{state.banner}</div>}
      <div className="expr-wrap">
        <ExprView box={state.expr} cursor={state.cur} active={state.phase === "edit" && !state.banner} />
      </div>
      {showResult && (
        <div className="result-wrap">
          <PrettyView pretty={pretty} />
        </div>
      )}
    </div>
  );
}
