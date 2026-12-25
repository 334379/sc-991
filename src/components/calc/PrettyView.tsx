import type { NumOut, Pretty } from "@/lib/calc/types";

export function PrettyView({ pretty }: { pretty: Pretty | null }) {
  if (!pretty) return null;
  if (pretty.t === "err") return <span className="err">{pretty.s}</span>;
  if (pretty.t === "text") return <span className="res-text">{pretty.s}</span>;
  if (pretty.t === "complex") return <span className="res-text">{pretty.s}</span>;
  if (pretty.t === "num") return <Num n={pretty.n} />;
  if (pretty.t === "frac")
    return (
      <span className="res-line">
        {pretty.whole && <span className="whole">{pretty.whole}</span>}
        <span className="frac res-frac">
          <span className="slot">{pretty.n}</span>
          <span className="slot">{pretty.d}</span>
        </span>
      </span>
    );
  if (pretty.t === "sqrt") {
    const coeff = pretty.n === "1" && pretty.d === "1" ? null : pretty.d === "1" ? pretty.n : null;
    const frac = pretty.d !== "1" && pretty.n !== "1";
    const over = pretty.d !== "1" && pretty.n === "1";
    return (
      <span className="res-line">
        {pretty.sign && <span>{pretty.sign}</span>}
        {coeff && <span>{coeff}</span>}
        {frac && (
          <span className="frac res-frac">
            <span className="slot">{pretty.n}</span>
            <span className="slot">{pretty.d}</span>
          </span>
        )}
        {over ? (
          <span className="frac res-frac">
            <span className="slot">
              √<span className="rad-in">{pretty.rad}</span>
            </span>
            <span className="slot">{pretty.d}</span>
          </span>
        ) : (
          <span className="rad-out">
            √<span className="rad-in">{pretty.rad}</span>
          </span>
        )}
      </span>
    );
  }
  if (pretty.t === "pi") {
    const one = pretty.n === "1" && pretty.d === "1";
    const bare = pretty.n === "1";
    return (
      <span className="res-line">
        {pretty.sign && <span>{pretty.sign}</span>}
        {pretty.d === "1" ? (
          <span>
            {!one && !bare ? pretty.n : bare && !one ? "" : ""}π
          </span>
        ) : (
          <span className="frac res-frac">
            <span className="slot">
              {pretty.n === "1" ? "" : pretty.n}π
            </span>
            <span className="slot">{pretty.d}</span>
          </span>
        )}
      </span>
    );
  }
  if (pretty.t === "lines")
    return (
      <span className="lines">
        {pretty.rows.map((r) => (
          <span key={r.k + r.v} className="line">
            {r.k ? <span className="k">{r.k}=</span> : null}
            <span>{r.v}</span>
          </span>
        ))}
      </span>
    );
  if (pretty.t === "matrix")
    return (
      <span className="lines">
        {pretty.m.map((row, i) => (
          <span key={i} className="line">
            {row.join("  ")}
          </span>
        ))}
      </span>
    );
  return null;
}

function Num({ n }: { n: NumOut }) {
  if (n.t === "plain") return <span className="res-text">{n.s}</span>;
  return (
    <span className="res-text">
      {n.m}×10<sup>{n.e}</sup>
    </span>
  );
}
