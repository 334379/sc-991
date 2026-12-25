export type ConstItem = { id: string; sym: string; name: string; val: number };
export type ConvItem = { id: string; label: string; map: (x: number) => number };

export const CONSTANTS: ConstItem[] = [
  { id: "c0", sym: "c", name: "光速", val: 299792458 },
  { id: "G", sym: "G", name: "引力常数", val: 6.6743e-11 },
  { id: "gn", sym: "g", name: "标准重力", val: 9.80665 },
  { id: "h", sym: "h", name: "普朗克", val: 6.62607015e-34 },
  { id: "hbar", sym: "ℏ", name: "约化普朗克", val: 1.054571817e-34 },
  { id: "qe", sym: "qₑ", name: "元电荷", val: 1.602176634e-19 },
  { id: "me", sym: "mₑ", name: "电子质量", val: 9.1093837015e-31 },
  { id: "mp", sym: "mₚ", name: "质子质量", val: 1.67262192369e-27 },
  { id: "mn", sym: "mₙ", name: "中子质量", val: 1.67492749804e-27 },
  { id: "amu", sym: "u", name: "原子质量", val: 1.6605390666e-27 },
  { id: "kB", sym: "k", name: "玻尔兹曼", val: 1.380649e-23 },
  { id: "NA", sym: "Nₐ", name: "阿伏伽德罗", val: 6.02214076e23 },
  { id: "Rg", sym: "R", name: "气体常数", val: 8.314462618 },
  { id: "eps", sym: "ε₀", name: "真空介电", val: 8.8541878128e-12 },
  { id: "mu", sym: "μ₀", name: "真空磁导", val: 1.25663706212e-6 },
  { id: "sig", sym: "σ", name: "斯特藩", val: 5.670374419e-8 },
  { id: "a0", sym: "a₀", name: "玻尔半径", val: 5.29177210903e-11 },
  { id: "re", sym: "rₑ", name: "经典电子半径", val: 2.8179403262e-15 },
  { id: "al", sym: "α", name: "精细结构", val: 7.2973525693e-3 },
  { id: "phi0", sym: "Φ₀", name: "磁通量子", val: 2.067833848e-15 },
];

export const CONVERSIONS: ConvItem[] = [
  { id: "in-cm", label: "in▶cm", map: (x) => x * 2.54 },
  { id: "cm-in", label: "cm▶in", map: (x) => x / 2.54 },
  { id: "ft-m", label: "ft▶m", map: (x) => x * 0.3048 },
  { id: "m-ft", label: "m▶ft", map: (x) => x / 0.3048 },
  { id: "yd-m", label: "yd▶m", map: (x) => x * 0.9144 },
  { id: "m-yd", label: "m▶yd", map: (x) => x / 0.9144 },
  { id: "mi-km", label: "mile▶km", map: (x) => x * 1.609344 },
  { id: "km-mi", label: "km▶mile", map: (x) => x / 1.609344 },
  { id: "nmi-m", label: "nmi▶m", map: (x) => x * 1852 },
  { id: "m-nmi", label: "m▶nmi", map: (x) => x / 1852 },
  { id: "acre", label: "acre▶m²", map: (x) => x * 4046.8564224 },
  { id: "m2a", label: "m²▶acre", map: (x) => x / 4046.8564224 },
  { id: "gal-l", label: "gal▶L", map: (x) => x * 3.785411784 },
  { id: "l-gal", label: "L▶gal", map: (x) => x / 3.785411784 },
  { id: "lb-kg", label: "lb▶kg", map: (x) => x * 0.45359237 },
  { id: "kg-lb", label: "kg▶lb", map: (x) => x / 0.45359237 },
  { id: "oz-g", label: "oz▶g", map: (x) => x * 28.349523125 },
  { id: "g-oz", label: "g▶oz", map: (x) => x / 28.349523125 },
  { id: "kmh", label: "km/h▶m/s", map: (x) => x / 3.6 },
  { id: "ms", label: "m/s▶km/h", map: (x) => x * 3.6 },
  { id: "atm", label: "atm▶Pa", map: (x) => x * 101325 },
  { id: "pa", label: "Pa▶atm", map: (x) => x / 101325 },
  { id: "mmhg", label: "mmHg▶Pa", map: (x) => x * 133.322387415 },
  { id: "pamm", label: "Pa▶mmHg", map: (x) => x / 133.322387415 },
  { id: "cf", label: "°C▶°F", map: (x) => (x * 9) / 5 + 32 },
  { id: "fc", label: "°F▶°C", map: (x) => ((x - 32) * 5) / 9 },
  { id: "jcal", label: "J▶cal", map: (x) => x / 4.184 },
  { id: "calj", label: "cal▶J", map: (x) => x * 4.184 },
];

export function constMap(): Record<string, number> {
  return Object.fromEntries(CONSTANTS.map((c) => [c.id, c.val]));
}

export const NAME_LABEL: Record<string, string> = {
  pi: "π",
  e: "e",
  Ans: "Ans",
  i: "i",
  Ran: "Ran#",
  A: "A",
  B: "B",
  C: "C",
  D: "D",
  E: "E",
  F: "F",
  X: "X",
  Y: "Y",
  M: "M",
  ...Object.fromEntries(CONSTANTS.map((c) => [c.id, c.sym])),
};
