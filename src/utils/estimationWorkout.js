import { CATEGORY_MAP, MODE } from "./materials";
import { boltWeight, round2 } from "./calc";
import { newId } from "./storage";

export const WORKOUT_UNITS = [
  "NO'S",
  "LEN",
  "KG",
  "SFT",
  "RFT",
  "LIT",
  "TIME",
  "MTR",
  "DAYS",
  "SET",
  "TRIP",
  "LS",
];

export const WORKOUT_PRESETS = [
  { label: "MS Plate", description: "MS PLATE", unit: "NO'S" },
  { label: "Beam Truss", description: "BEAM TRUSS", unit: "LEN" },
  { label: "Purline", description: "PURLINE", unit: "LEN" },
  { label: "MS Flat", description: "MS FLAT", unit: "LEN" },
  { label: "Cleat Angle", description: "CLEAT ANGLE", unit: "LEN" },
  { label: "Deck Sheet", description: "DECK SHEET", unit: "SFT" },
  { label: "TMT Rod", description: "TMT ROD", unit: "KG" },
  { label: "Yellow Primer", description: "YELLOW PRIMER", unit: "LIT" },
  { label: "Thinner", description: "TINNER", unit: "LIT" },
  { label: "Crane", description: "CRANE", unit: "TIME" },
  { label: "Accessories", description: "ACCESSORIES", unit: "NO'S" },
  { label: "Transportation", description: "TRANSPORTATION", unit: "TIME" },
  {
    label: "Fabrication",
    description: "STEEL STRUCTURE FABRICATION",
    combineTotals: true,
    sizes: [
      { size: "NEW MATERIALS", unit: "KG", autoNewWeight: true },
      { size: "OLD MATERIALS", unit: "KG", autoNewWeight: false },
    ],
  },
  { label: "Custom Item", description: "", unit: "NO'S" },
];

export function emptySizeRow(overrides = {}) {
  return {
    id: newId(),
    size: "",
    qty: "",
    unit: "NO'S",
    weightPerUnit: "",
    cost: "",
    autoNewWeight: false,
    ...overrides,
  };
}

export function emptyWorkoutItem(overrides = {}) {
  const { sizes, unit, ...rest } = overrides;
  return {
    id: newId(),
    description: "",
    combineTotals: false,
    combinedCost: "",
    sizes: sizes
      ? sizes.map((s) => emptySizeRow(s))
      : [emptySizeRow({ unit: unit || "NO'S" })],
    ...rest,
  };
}

export function emptyExtraItem(overrides = {}) {
  return {
    id: newId(),
    description: "",
    amount: "",
    ...overrides,
  };
}

/**
 * Converts legacy `workout.rows` (steel-calculator format) into the new
 * `workout.items` format so previously saved documents open and render cleanly.
 */
export function migrateLegacyRows(rows = []) {
  return rows.map((r) => {
    const cat = CATEGORY_MAP[r.cat];
    let size = r.size || "";
    let unit = r.unit || cat?.unit || "NO'S";
    if (unit === "KGS") unit = "KG";
    if (unit === "LTR") unit = "LIT";

    let weightPerUnit = "";
    if (cat?.mode === MODE.SECTION) {
      const w = (Number(r.kgm) || 0) * (Number(r.len) || 0);
      weightPerUnit = w > 0 ? round2(w) : "";
    } else if (cat?.mode === MODE.PLATE) {
      size = `${r.L || 0}x${r.W || 0}x${r.T || 0} mm`;
      const w =
        (Number(r.L) || 0) *
        (Number(r.W) || 0) *
        (Number(r.T) || 0) *
        0.00000785;
      weightPerUnit = w > 0 ? round2(w) : "";
    } else if (cat?.mode === MODE.BOLT) {
      size = `M${r.dia || 0}x${r.len || 0} mm`;
      const w = boltWeight(r.dia, r.len);
      weightPerUnit = w > 0 ? round2(w) : "";
    }

    return emptyWorkoutItem({
      description: (cat?.label || r.cat || "").toUpperCase(),
      sizes: [
        emptySizeRow({
          size,
          qty: r.nos ?? "",
          unit,
          weightPerUnit,
          cost: r.rate ?? "",
        }),
      ],
    });
  });
}

export function resolveWorkoutItems(workout = {}) {
  if (Array.isArray(workout.items) && workout.items.length > 0) {
    return workout.items;
  }
  if (workout.migrated) {
    return workout.items || [];
  }
  if (Array.isArray(workout.rows) && workout.rows.length > 0) {
    return migrateLegacyRows(workout.rows);
  }
  return [];
}

/**
 * Computes line weights, line costs, material weight sum, profit, GST, and grand total
 * for the estimation workout sheet.
 */
export function computeWorkout(workout = {}, gstPercent = 18) {
  const rawItems = resolveWorkoutItems(workout);

  // First pass: calculate regular (non-combined) items and sum material weights
  let totalMaterialWeight = 0;
  const firstPass = rawItems.map((item) => {
    const sizes = item.sizes?.length ? item.sizes : [emptySizeRow()];
    if (item.combineTotals) {
      return { item, sizes, isCombined: true };
    }

    const computedSizes = sizes.map((s) => {
      const qty = Number(s.qty) || 0;
      const wRaw = Number(s.weightPerUnit);
      const hasWeight =
        s.weightPerUnit !== "" &&
        s.weightPerUnit != null &&
        !isNaN(wRaw) &&
        wRaw > 0;
      const weightPerUnit = hasWeight ? wRaw : null;
      const totalWeight = hasWeight ? round2(qty * wRaw) : null;
      if (totalWeight != null) {
        totalMaterialWeight = round2(totalMaterialWeight + totalWeight);
      }
      const cost = Number(s.cost) || 0;
      const basis = hasWeight ? totalWeight : qty;
      const totalCost = round2(basis * cost);

      return {
        ...s,
        effectiveQty: qty,
        hasWeight,
        weightPerUnit,
        totalWeight,
        effectiveCost: cost,
        totalCost,
      };
    });

    const itemTotalCost = round2(
      computedSizes.reduce((sum, s) => sum + s.totalCost, 0),
    );

    return {
      ...item,
      isCombined: false,
      sizes: computedSizes,
      combinedTotalWeight: null,
      combinedTotalCost: itemTotalCost,
    };
  });

  // Second pass: resolve combined-total items (e.g. Steel Structure Fabrication)
  const items = firstPass.map((entry) => {
    if (!entry.isCombined) return entry;
    const { item, sizes } = entry;

    let combinedTotalWeight = 0;
    const computedSizes = sizes.map((s) => {
      const qty = s.autoNewWeight
        ? round2(totalMaterialWeight)
        : Number(s.qty) || 0;
      const wRaw = Number(s.weightPerUnit);
      const hasWeight =
        s.weightPerUnit !== "" &&
        s.weightPerUnit != null &&
        !isNaN(wRaw) &&
        wRaw > 0;
      const subW = hasWeight ? round2(qty * wRaw) : qty;
      combinedTotalWeight = round2(combinedTotalWeight + subW);

      return {
        ...s,
        effectiveQty: qty,
        hasWeight,
        weightPerUnit: hasWeight ? wRaw : null,
        totalWeight: null,
        effectiveCost: null,
        totalCost: null,
      };
    });

    const cost = Number(item.combinedCost) || 0;
    const combinedTotalCost = round2(combinedTotalWeight * cost);

    return {
      ...item,
      isCombined: true,
      sizes: computedSizes,
      combinedTotalWeight,
      combinedCostValue: cost,
      combinedTotalCost,
    };
  });

  const subTotalCost = round2(
    items.reduce((sum, it) => sum + (it.combinedTotalCost || 0), 0),
  );
  const profitPercent = Number(workout.profit) || 0;
  const profitAmount = round2((subTotalCost * profitPercent) / 100);
  const afterProfit = round2(subTotalCost + profitAmount);
  const gstAmount = workout.gst
    ? round2((afterProfit * (Number(gstPercent) || 0)) / 100)
    : 0;
  const grandTotal = round2(afterProfit + gstAmount);

  return {
    items,
    totalMaterialWeight: round2(totalMaterialWeight),
    subTotalCost,
    profitPercent,
    profitAmount,
    gstAmount,
    grandTotal,
  };
}

export function fmtWorkoutNum(n) {
  if (n === "" || n === null || n === undefined) return "";
  return Number(n || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
}
