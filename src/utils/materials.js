import { STEEL_SERIES, STEEL_CATEGORIES } from "./steelTables"; // <-- change if your file name differs
import { boltWeight, round2 } from "./calc";

export const UNITS = [
  "KGS",
  "NO'S",
  "RFT",
  "SFT",
  "MTR",
  "LTR",
  "DAYS",
  "SET",
  "TRIP",
  "LS",
];
export const MODE = {
  SECTION: "section",
  PLATE: "plate",
  BOLT: "bolt",
  UNIT: "unit",
};

const D = 0.00785;
const r3 = (n) => Math.round(n * 1000) / 1000;
const sec = (label, kgm) => ({ label, kgm: r3(kgm) });
const lab = (arr) => arr.map((label) => ({ label }));
const one = (sizes) => [{ group: "", sizes }];

// ---- formula based size lists (kg per metre) ----
const angles = [
  [25, 25, 3],
  [30, 30, 3],
  [40, 40, 3],
  [40, 40, 5],
  [50, 50, 3],
  [50, 50, 5],
  [50, 50, 6],
  [65, 65, 5],
  [65, 65, 6],
  [75, 75, 6],
  [75, 75, 8],
  [100, 100, 8],
  [100, 100, 10],
].map(([a, b, t]) => sec(`L ${a}x${b}x${t} mm`, (a + b - t) * t * D));
const flats = [
  [25, 3],
  [25, 5],
  [32, 5],
  [40, 3],
  [40, 5],
  [40, 6],
  [50, 3],
  [50, 5],
  [50, 6],
  [65, 6],
  [75, 6],
  [100, 6],
  [100, 10],
].map(([w, t]) => sec(`Flat ${w}x${t} mm`, w * t * D));
const shs = [
  [20, 1.6],
  [25, 1.6],
  [25, 2],
  [40, 2],
  [40, 3],
  [50, 2],
  [50, 3],
  [60, 3],
  [75, 3],
  [75, 4],
  [100, 3],
  [100, 4],
  [100, 5],
].map(([a, t]) => sec(`SHS ${a}x${a}x${t} mm`, 4 * (a - t) * t * D));
const rhs = [
  [40, 20, 2],
  [50, 25, 2],
  [60, 40, 2],
  [75, 50, 3],
  [100, 50, 3],
  [100, 50, 4],
  [120, 60, 4],
  [150, 100, 4],
  [150, 100, 5],
].map(([a, b, t]) =>
  sec(`RHS ${a}x${b}x${t} mm`, (2 * (a + b) - 4 * t) * t * D),
);
const chs = [
  [21.3, 2.6],
  [26.9, 2.6],
  [33.7, 3.2],
  [42.4, 3.2],
  [48.3, 3.2],
  [60.3, 3.6],
  [76.1, 3.6],
  [88.9, 4],
  [114.3, 4.5],
].map(([d, t]) => sec(`CHS ${d} OD x ${t} mm`, (d - t) * t * 0.02466));
const roundRods = [6, 8, 10, 12, 16, 20, 25, 32].map((d) =>
  sec(`Round Rod ${d} mm`, d * d * 0.00617),
);
const squareRods = [10, 12, 16, 20, 25].map((a) =>
  sec(`Square Rod ${a}x${a} mm`, a * a * D),
);

const beamGroups = STEEL_CATEGORIES.flatMap((c) =>
  c.series.map((s) => ({
    group: `${c.title} - ${s}`,
    sizes: STEEL_SERIES[s].map((x) => ({ label: x.name, kgm: x.kgm })),
  })),
);

export const CATEGORIES = [
  {
    key: "plate",
    label: "MS Plate",
    mode: MODE.PLATE,
    thk: [3, 4, 5, 6, 8, 10, 12, 16, 20, 25],
    groups: [],
  },
  {
    key: "foundationBolt",
    label: "Foundation Bolt",
    mode: MODE.BOLT,
    dias: [16, 20, 24, 30, 36],
    groups: [],
  },
  {
    key: "anchorBolt",
    label: "Anchor Bolt",
    mode: MODE.BOLT,
    dias: [10, 12, 16, 20],
    groups: [],
  },
  {
    key: "shs",
    label: "Square Hollow (SHS)",
    mode: MODE.SECTION,
    groups: one(shs),
  },
  {
    key: "rhs",
    label: "Rectangular Hollow (RHS)",
    mode: MODE.SECTION,
    groups: one(rhs),
  },
  {
    key: "chs",
    label: "Circular Hollow (CHS)",
    mode: MODE.SECTION,
    groups: one(chs),
  },
  {
    key: "beam",
    label: "Beam / Channel (MB, LB, WB, HB, MC...)",
    mode: MODE.SECTION,
    groups: beamGroups,
  },
  { key: "angle", label: "L Angle", mode: MODE.SECTION, groups: one(angles) },
  { key: "flat", label: "MS Flat", mode: MODE.SECTION, groups: one(flats) },
  {
    key: "roundRod",
    label: "Round Rod",
    mode: MODE.SECTION,
    groups: one(roundRods),
  },
  {
    key: "squareRod",
    label: "Square Rod",
    mode: MODE.SECTION,
    groups: one(squareRods),
  },
  {
    key: "chainlink",
    label: "Chainlink Mesh",
    mode: MODE.UNIT,
    unit: "SFT",
    groups: one(
      lab([
        "50x50 mm / 10 G",
        "50x50 mm / 12 G",
        "75x75 mm / 10 G",
        "75x75 mm / 12 G",
      ]),
    ),
  },
  {
    key: "weldmesh",
    label: "Weld Mesh",
    mode: MODE.UNIT,
    unit: "SFT",
    groups: one(
      lab([
        "50x50 mm / 8 G",
        "50x50 mm / 10 G",
        "75x75 mm / 8 G",
        "100x100 mm / 8 G",
      ]),
    ),
  },
  {
    key: "primer",
    label: "Yellow Primer",
    mode: MODE.UNIT,
    unit: "LTR",
    groups: one(lab(["1 Ltr", "4 Ltr", "10 Ltr", "20 Ltr"])),
  },
  {
    key: "thinner",
    label: "Thinner",
    mode: MODE.UNIT,
    unit: "LTR",
    groups: one(lab(["1 Ltr", "5 Ltr", "10 Ltr", "20 Ltr"])),
  },
  {
    key: "ppgl",
    label: "PPGL Sheet",
    mode: MODE.UNIT,
    unit: "RFT",
    groups: one(lab(["0.40 mm", "0.45 mm", "0.50 mm", "0.60 mm"])),
  },
  {
    key: "screw",
    label: "Self Screw",
    mode: MODE.UNIT,
    unit: "NO'S",
    groups: one(lab(["12x25 mm", "12x35 mm", "14x50 mm", "14x75 mm"])),
  },
  {
    key: "lockfix",
    label: "Lock Fix Chemical",
    mode: MODE.UNIT,
    unit: "NO'S",
    groups: [],
  },
  {
    key: "accessories",
    label: "Accessories",
    mode: MODE.UNIT,
    unit: "NO'S",
    groups: [],
  },
  { key: "crane", label: "Crane", mode: MODE.UNIT, unit: "DAYS", groups: [] },
  {
    key: "fabrication",
    label: "Fabrication",
    mode: MODE.UNIT,
    unit: "KGS",
    groups: [],
  },
  {
    key: "transport",
    label: "Transportation",
    mode: MODE.UNIT,
    unit: "TRIP",
    groups: [],
  },
];

export const CATEGORY_MAP = Object.fromEntries(
  CATEGORIES.map((c) => [c.key, c]),
);
export const flatSizes = (cat) => (cat?.groups || []).flatMap((g) => g.sizes);

export function emptyRow(catKey) {
  const cat = CATEGORY_MAP[catKey];
  return {
    id: `row_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    cat: catKey,
    size: "",
    custom: false,
    kgm: "",
    nos: "",
    len: "",
    L: "",
    W: "",
    T: "",
    dia: "",
    unit: cat?.unit || "NO'S",
    rate: "",
  };
}

export function rowCalc(row) {
  const cat = CATEGORY_MAP[row.cat];
  if (!cat) return { qty: 0, unit: "NO'S", amount: 0, weight: 0 };
  const rate = Number(row.rate) || 0;
  const nos = Number(row.nos) || 0;
  let qty = 0,
    weight = 0,
    unit = row.unit || cat.unit || "NO'S";

  if (cat.mode === MODE.SECTION) {
    weight = (Number(row.kgm) || 0) * nos * (Number(row.len) || 0);
  } else if (cat.mode === MODE.PLATE) {
    weight =
      (Number(row.L) || 0) *
      (Number(row.W) || 0) *
      (Number(row.T) || 0) *
      0.00000785 *
      nos;
  } else if (cat.mode === MODE.BOLT) {
    weight = boltWeight(row.dia, row.len) * nos;
  }
  if (cat.mode === MODE.UNIT) qty = nos;
  else {
    qty = weight;
    unit = "KGS";
  }

  qty = round2(qty);
  return { qty, unit, weight: round2(weight), amount: round2(qty * rate) };
}

export function rowLabel(row) {
  const cat = CATEGORY_MAP[row.cat];
  if (!cat) return "";
  let d = "";
  if (cat.mode === MODE.PLATE)
    d = `${row.L || 0}x${row.W || 0}x${row.T || 0} mm`;
  else if (cat.mode === MODE.BOLT) d = `M${row.dia || 0} x ${row.len || 0} mm`;
  else d = row.size || "";
  return `${cat.label} ${d}`.trim();
}
