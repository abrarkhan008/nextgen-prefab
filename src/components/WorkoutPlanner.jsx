import { round2 } from "../utils/calc";
import { getCompany } from "../utils/company";
import { newId } from "../utils/storage";
import watermarkImage from "../assets/watermark-logo.png";
import {
  WORKOUT_PRESETS,
  WORKOUT_UNITS,
  computeWorkout,
  emptyExtraItem,
  emptySizeRow,
  emptyWorkoutItem,
  fmtWorkoutNum,
  resolveWorkoutItems,
} from "../utils/estimationWorkout";

const CELL_INPUT =
  "w-full bg-transparent px-1.5 py-1 !text-[12px] text-slate-900 placeholder-slate-400 focus:bg-sky-50 focus:outline-none";

function Chips({ values, current, onPick, suffix = "" }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {values.map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => onPick(v)}
          className={`rounded-full border px-2.5 py-1 text-[11px] font-bold ${
            String(current) === String(v)
              ? "border-steel-800 bg-steel-800 text-white"
              : "border-steel-200 bg-white text-steel-600"
          }`}
        >
          {v}
          {suffix}
        </button>
      ))}
    </div>
  );
}

export default function WorkoutPlanner({
  value,
  onChange,
  clientName,
  date,
  onClientNameChange,
  onDateChange,
  gstPercent,
  onSend,
}) {
  const company = getCompany();
  const items = resolveWorkoutItems(value);
  const extraItems = value.extraItems || [];
  const calc = computeWorkout(value, gstPercent);

  const setItems = (nextItems) =>
    onChange({ ...value, items: nextItems, migrated: true });

  const patchItem = (id, patch) =>
    setItems(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const patchSize = (itemId, sizeId, patch) =>
    setItems(
      items.map((it) => {
        if (it.id !== itemId) return it;
        const sizes = it.sizes?.length ? it.sizes : [emptySizeRow()];
        return {
          ...it,
          sizes: sizes.map((s) => (s.id === sizeId ? { ...s, ...patch } : s)),
        };
      }),
    );

  const addSizeToItem = (itemId) =>
    setItems(
      items.map((it) => {
        if (it.id !== itemId) return it;
        const sizes = it.sizes?.length ? it.sizes : [emptySizeRow()];
        const lastUnit = sizes[sizes.length - 1]?.unit || "NO'S";
        return { ...it, sizes: [...sizes, emptySizeRow({ unit: lastUnit })] };
      }),
    );

  const removeSizeFromItem = (itemId, sizeId) =>
    setItems(
      items.map((it) => {
        if (it.id !== itemId) return it;
        const sizes = it.sizes || [];
        if (sizes.length <= 1) return it;
        return { ...it, sizes: sizes.filter((s) => s.id !== sizeId) };
      }),
    );

  const applyPresetToItem = (itemId, presetLabel) => {
    const preset = WORKOUT_PRESETS.find((p) => p.label === presetLabel);
    if (!preset) return;
    setItems(
      items.map((it) => {
        if (it.id !== itemId) return it;
        const sizes = it.sizes?.length ? it.sizes : [emptySizeRow()];
        const hasBlankSingleSize =
          sizes.length === 1 &&
          !sizes[0].size &&
          !sizes[0].qty &&
          !sizes[0].weightPerUnit &&
          !sizes[0].cost;

        if (preset.sizes && hasBlankSingleSize) {
          return {
            ...it,
            description: preset.description,
            combineTotals: !!preset.combineTotals,
            sizes: preset.sizes.map((s) => emptySizeRow(s)),
          };
        }

        return {
          ...it,
          description: preset.description,
          combineTotals: preset.combineTotals ?? it.combineTotals,
          sizes:
            hasBlankSingleSize && preset.unit
              ? [{ ...sizes[0], unit: preset.unit }]
              : sizes,
        };
      }),
    );
  };

  const moveItem = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setItems(copy);
  };

  const removeItem = (id) => setItems(items.filter((it) => it.id !== id));

  const addPresetRow = (preset) => {
    setItems([
      ...items,
      emptyWorkoutItem({
        description: preset.description,
        combineTotals: !!preset.combineTotals,
        unit: preset.unit,
        sizes: preset.sizes,
      }),
    ]);
  };

  const setExtras = (nextExtras) =>
    onChange({ ...value, extraItems: nextExtras });

  const patchExtra = (id, patch) =>
    setExtras(
      extraItems.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)),
    );

  const send = () => {
    const out = [];
    calc.items.forEach((it) => {
      if (it.isCombined) {
        if ((it.combinedTotalWeight || 0) <= 0) return;
        const sizeNote = it.sizes
          .map((s) =>
            s.size
              ? `${s.size} (${fmtWorkoutNum(s.effectiveQty)} ${s.unit || ""})`.trim()
              : "",
          )
          .filter(Boolean)
          .join(", ");
        const rate = round2(
          (Number(it.combinedCostValue) || 0) * (1 + calc.profitPercent / 100),
        );
        out.push({
          id: newId(),
          category: [it.description, sizeNote].filter(Boolean).join(" - "),
          qty: it.combinedTotalWeight,
          unit: "KGS",
          rate,
          amount: round2(it.combinedTotalWeight * rate),
        });
        return;
      }

      it.sizes.forEach((s) => {
        const qty = s.hasWeight ? s.totalWeight : s.effectiveQty;
        if (!qty || qty <= 0) return;
        const rate = round2(
          (Number(s.effectiveCost) || 0) * (1 + calc.profitPercent / 100),
        );
        const unit = s.hasWeight ? "KGS" : s.unit || "NO'S";
        out.push({
          id: newId(),
          category: [it.description, s.size].filter(Boolean).join(" "),
          qty,
          unit,
          rate,
          amount: round2(qty * rate),
        });
      });
    });

    onSend(out, !!value.gst);
  };

  const contactLine = [
    company.email,
    company.phone ? `Mob: ${company.phone}` : "",
  ]
    .filter(Boolean)
    .join("   ");

  return (
    <div className="space-y-3 p-3 pt-1">
      {/* Quick-add presets */}
      <div className="card p-3">
        <p className="mb-2 text-xs font-bold uppercase tracking-wider text-steel-500">
          Tap to add row to sheet
        </p>
        <div className="flex flex-wrap gap-1.5">
          {WORKOUT_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => addPresetRow(p)}
              className="rounded-full border border-steel-200 bg-steel-50 px-2.5 py-1 text-[11px] font-semibold text-steel-700 active:scale-95"
            >
              + {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* PDF-style Editable Bill Sheet */}
      <div className="rounded-2xl border border-steel-200 bg-white p-2 shadow-sm">
        <p className="mb-1.5 px-1 text-[11px] font-medium text-steel-400">
          Entry sheet matches output PDF — tap any cell to select or edit. Scroll
          sideways if needed →
        </p>

        <div className="overflow-x-auto rounded-lg border border-steel-200 bg-white">
          <div className="relative min-w-[820px] bg-white p-3.5">
            {/* Subtle Watermark behind sheet */}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden opacity-[0.06]">
              <img
                src={watermarkImage}
                alt=""
                className="max-h-[420px] max-w-[420px] object-contain"
              />
            </div>

            <div className="relative z-10">
              {/* Top Company Header (Logo + Details, same as PDF top side) */}
              <div className="relative mb-2.5 flex items-center justify-center border-b-2 border-slate-800 pb-2.5 pt-1">
                {company.logoDataUrl && (
                  <img
                    src={company.logoDataUrl}
                    alt="Company Logo"
                    className="absolute left-0 top-0 h-16 w-24 object-contain"
                  />
                )}
                <div className="px-28 text-center">
                  <p className="text-xl font-extrabold leading-tight text-red-700">
                    {company.name || "Company Name"}
                  </p>
                  {company.showUnitLine !== false && company.unitLineText && (
                    <p className="text-[11px] font-medium text-blue-700">
                      {company.unitLineText}
                    </p>
                  )}
                  {company.addressLine1 && (
                    <p className="text-[10px] text-slate-600">
                      {company.addressLine1}
                    </p>
                  )}
                  {company.addressLine2 && (
                    <p className="text-[10px] text-slate-600">
                      {company.addressLine2}
                    </p>
                  )}
                  {company.addressLine3 && (
                    <p className="text-[10px] text-slate-600">
                      {company.addressLine3}
                    </p>
                  )}
                  {contactLine && (
                    <p className="text-[10px] text-slate-600">{contactLine}</p>
                  )}
                </div>
              </div>

              {/* Main Estimation Sheet Table */}
              <table className="w-full table-fixed border-collapse border border-slate-800 text-[12px] text-slate-900">
                <colgroup>
                  <col className="w-[46px]" />
                  <col className="w-[172px]" />
                  <col className="w-[128px]" />
                  <col className="w-[64px]" />
                  <col className="w-[54px]" />
                  <col className="w-[74px]" />
                  <col className="w-[82px]" />
                  <col className="w-[72px]" />
                  <col className="w-[92px]" />
                  <col className="w-[58px]" />
                </colgroup>

                <thead>
                  {/* Row 1: Blue ESTIMATION Banner */}
                  <tr>
                    <th
                      colSpan={10}
                      className="border border-slate-800 bg-[#a9c8e4] py-1.5 text-center text-sm font-extrabold tracking-wide text-slate-900"
                    >
                      ESTIMATION
                    </th>
                  </tr>

                  {/* Row 2: TO + DATE */}
                  <tr>
                    <td
                      colSpan={10}
                      className="border border-slate-800 px-2 py-1"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <span className="font-bold">TO</span>
                        <label className="flex items-center gap-1.5 font-bold">
                          <span>DATE :</span>
                          <input
                            type="date"
                            value={date || ""}
                            onChange={(e) => onDateChange(e.target.value)}
                            className="rounded border border-slate-300 bg-white px-1.5 py-0.5 !text-[12px] font-bold text-slate-900 focus:border-slate-700 focus:outline-none"
                          />
                        </label>
                      </div>
                    </td>
                  </tr>

                  {/* Row 3: Client Name */}
                  <tr>
                    <td colSpan={10} className="border border-slate-800 p-0">
                      <input
                        type="text"
                        placeholder="ENTER CLIENT NAME (e.g. T GOWDRU (GTD))"
                        value={clientName || ""}
                        onChange={(e) => onClientNameChange(e.target.value)}
                        className="w-full bg-transparent px-2 py-1.5 !text-[12px] font-bold uppercase text-slate-900 placeholder-slate-400 focus:bg-sky-50 focus:outline-none"
                      />
                    </td>
                  </tr>

                  {/* Row 4: WORK */}
                  <tr>
                    <td colSpan={10} className="border border-slate-800 p-0">
                      <div className="flex items-center px-2 py-0.5">
                        <span className="shrink-0 font-bold">WORK :&nbsp;</span>
                        <input
                          type="text"
                          placeholder="e.g. ROOF WORK (STEEL WORK)"
                          value={value.work || ""}
                          onChange={(e) =>
                            onChange({ ...value, work: e.target.value })
                          }
                          className="w-full bg-transparent py-1 !text-[12px] font-bold uppercase text-slate-900 placeholder-slate-400 focus:bg-sky-50 focus:outline-none"
                        />
                      </div>
                    </td>
                  </tr>

                  {/* Row 5: Column Headers */}
                  <tr className="bg-slate-50 text-center text-[11px] font-bold text-slate-900">
                    <th className="border border-slate-800 px-1 py-1.5">
                      SL NO
                    </th>
                    <th className="border border-slate-800 px-1 py-1.5">
                      DESCRIPTION
                    </th>
                    <th className="border border-slate-800 px-1 py-1.5">
                      SIZES
                    </th>
                    <th
                      colSpan={2}
                      className="border border-slate-800 px-1 py-1.5"
                    >
                      QUANTITY
                    </th>
                    <th className="border border-slate-800 px-1 py-1.5 leading-tight">
                      WEIGHT
                      <br />
                      IN KG
                    </th>
                    <th className="border border-slate-800 px-1 py-1.5 leading-tight">
                      TOTAL
                      <br />
                      WEIGHT
                    </th>
                    <th className="border border-slate-800 px-1 py-1.5">
                      COST
                    </th>
                    <th className="border border-slate-800 px-1 py-1.5">
                      TOTAL COST
                    </th>
                    <th className="border border-slate-800 px-1 py-1.5 text-[10px]">
                      EDIT
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {items.length === 0 && (
                    <tr>
                      <td
                        colSpan={10}
                        className="border border-slate-800 py-6 text-center text-xs text-slate-400"
                      >
                        No items yet — tap a preset chip above or &quot;+ Add
                        Row&quot; below.
                      </td>
                    </tr>
                  )}

                  {items.map((item, idx) => {
                    const comp = calc.items[idx] || {};
                    const sizes = item.sizes?.length
                      ? item.sizes
                      : [emptySizeRow()];
                    const span = sizes.length;
                    const isCombined = !!item.combineTotals;

                    return sizes.map((s, si) => {
                      const cs = comp.sizes?.[si] || {};
                      const unitList = WORKOUT_UNITS.includes(s.unit)
                        ? WORKOUT_UNITS
                        : [s.unit, ...WORKOUT_UNITS].filter(Boolean);

                      return (
                        <tr key={s.id} className="align-middle">
                          {/* SL NO (merged across sizes) */}
                          {si === 0 && (
                            <td
                              rowSpan={span}
                              className="border border-slate-800 px-1 py-1 text-center align-middle"
                            >
                              <div className="font-bold">{idx + 1}</div>
                              <button
                                type="button"
                                title="Add another size sub-row under this item"
                                onClick={() => addSizeToItem(item.id)}
                                className="mt-1 rounded border border-slate-300 bg-slate-50 px-1 py-0.5 text-[10px] font-semibold text-slate-700 hover:bg-slate-200"
                              >
                                +Size
                              </button>
                            </td>
                          )}

                          {/* DESCRIPTION (merged across sizes; select or type freely) */}
                          {si === 0 && (
                            <td
                              rowSpan={span}
                              className="border border-slate-800 p-0 align-middle"
                            >
                              <div className="flex items-center">
                                <textarea
                                  rows={span > 1 ? 2 : 1}
                                  placeholder="TYPE OR PICK..."
                                  value={item.description}
                                  onChange={(e) =>
                                    patchItem(item.id, {
                                      description: e.target.value,
                                    })
                                  }
                                  className="w-full resize-none bg-transparent px-1.5 py-1 !text-[12px] font-semibold uppercase leading-tight text-slate-900 placeholder-slate-400 focus:bg-sky-50 focus:outline-none"
                                />
                                <select
                                  aria-label="Pick item description"
                                  title="Select standard description"
                                  value=""
                                  onChange={(e) => {
                                    if (e.target.value) {
                                      applyPresetToItem(
                                        item.id,
                                        e.target.value,
                                      );
                                    }
                                  }}
                                  className="w-5 shrink-0 cursor-pointer border-l border-slate-200 bg-slate-50 py-1 !text-[11px] text-slate-600 focus:outline-none"
                                >
                                  <option value="">▾</option>
                                  {WORKOUT_PRESETS.filter(
                                    (p) => p.description,
                                  ).map((p) => (
                                    <option key={p.label} value={p.label}>
                                      {p.description}
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </td>
                          )}

                          {/* SIZES */}
                          <td className="border border-slate-800 p-0 align-middle">
                            <div className="flex items-center">
                              <input
                                type="text"
                                placeholder={
                                  isCombined ? "NEW / OLD MAT." : "SIZE"
                                }
                                value={s.size}
                                onChange={(e) =>
                                  patchSize(item.id, s.id, {
                                    size: e.target.value,
                                  })
                                }
                                className={`${CELL_INPUT} uppercase`}
                              />
                              {span > 1 && (
                                <button
                                  type="button"
                                  title="Remove this size row"
                                  onClick={() =>
                                    removeSizeFromItem(item.id, s.id)
                                  }
                                  className="px-1 text-[11px] font-bold text-slate-400 hover:text-red-600"
                                >
                                  ×
                                </button>
                              )}
                            </div>
                            {isCombined && (
                              <label className="flex cursor-pointer items-center gap-1 border-t border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10px] font-medium text-slate-600">
                                <input
                                  type="checkbox"
                                  checked={!!s.autoNewWeight}
                                  onChange={(e) =>
                                    patchSize(item.id, s.id, {
                                      autoNewWeight: e.target.checked,
                                    })
                                  }
                                />
                                <span>
                                  Auto ({fmtWorkoutNum(calc.totalMaterialWeight)}
                                  )
                                </span>
                              </label>
                            )}
                          </td>

                          {/* QUANTITY (Numeric) */}
                          <td className="border border-slate-800 p-0 align-middle">
                            {isCombined && s.autoNewWeight ? (
                              <div className="bg-slate-50 px-1.5 py-1 text-right font-mono text-[12px] font-semibold text-slate-800">
                                {fmtWorkoutNum(calc.totalMaterialWeight)}
                              </div>
                            ) : (
                              <input
                                type="number"
                                inputMode="decimal"
                                placeholder="0"
                                value={s.qty}
                                onChange={(e) =>
                                  patchSize(item.id, s.id, {
                                    qty: e.target.value,
                                  })
                                }
                                className={`${CELL_INPUT} text-right font-mono`}
                              />
                            )}
                          </td>

                          {/* QUANTITY (Unit selector) */}
                          <td className="border border-slate-800 p-0 align-middle">
                            <select
                              value={s.unit}
                              onChange={(e) =>
                                patchSize(item.id, s.id, {
                                  unit: e.target.value,
                                })
                              }
                              className="w-full bg-transparent px-1 py-1 !text-[11px] font-semibold text-slate-800 focus:bg-sky-50 focus:outline-none"
                            >
                              {unitList.map((u) => (
                                <option key={u} value={u}>
                                  {u}
                                </option>
                              ))}
                            </select>
                          </td>

                          {/* WEIGHT IN KG */}
                          <td className="border border-slate-800 p-0 align-middle">
                            {!isCombined ? (
                              <input
                                type="number"
                                inputMode="decimal"
                                placeholder=""
                                value={s.weightPerUnit}
                                onChange={(e) =>
                                  patchSize(item.id, s.id, {
                                    weightPerUnit: e.target.value,
                                  })
                                }
                                className={`${CELL_INPUT} text-right font-mono`}
                              />
                            ) : (
                              <div className="px-1.5 py-1 text-right text-slate-300">
                                &nbsp;
                              </div>
                            )}
                          </td>

                          {/* TOTAL WEIGHT */}
                          {!isCombined ? (
                            <td className="border border-slate-800 bg-slate-50/50 px-1.5 py-1 text-right font-mono text-[12px] text-slate-900">
                              {cs.hasWeight
                                ? fmtWorkoutNum(cs.totalWeight)
                                : ""}
                            </td>
                          ) : (
                            si === 0 && (
                              <td
                                rowSpan={span}
                                className="border border-slate-800 bg-slate-50/50 px-1.5 py-1 text-right font-mono text-[12px] font-semibold text-slate-900"
                              >
                                {comp.combinedTotalWeight > 0
                                  ? fmtWorkoutNum(comp.combinedTotalWeight)
                                  : ""}
                              </td>
                            )
                          )}

                          {/* COST */}
                          {!isCombined ? (
                            <td className="border border-slate-800 p-0 align-middle">
                              <input
                                type="number"
                                inputMode="decimal"
                                placeholder="0"
                                value={s.cost}
                                onChange={(e) =>
                                  patchSize(item.id, s.id, {
                                    cost: e.target.value,
                                  })
                                }
                                className={`${CELL_INPUT} text-right font-mono`}
                              />
                            </td>
                          ) : (
                            si === 0 && (
                              <td
                                rowSpan={span}
                                className="border border-slate-800 p-0 align-middle"
                              >
                                <input
                                  type="number"
                                  inputMode="decimal"
                                  placeholder="0"
                                  value={item.combinedCost}
                                  onChange={(e) =>
                                    patchItem(item.id, {
                                      combinedCost: e.target.value,
                                    })
                                  }
                                  className={`${CELL_INPUT} text-right font-mono`}
                                />
                              </td>
                            )
                          )}

                          {/* TOTAL COST */}
                          {!isCombined ? (
                            <td className="border border-slate-800 bg-slate-50/50 px-1.5 py-1 text-right font-mono text-[12px] font-semibold text-slate-900">
                              {cs.totalCost > 0
                                ? fmtWorkoutNum(cs.totalCost)
                                : ""}
                            </td>
                          ) : (
                            si === 0 && (
                              <td
                                rowSpan={span}
                                className="border border-slate-800 bg-slate-50/50 px-1.5 py-1 text-right font-mono text-[12px] font-semibold text-slate-900"
                              >
                                {comp.combinedTotalCost > 0
                                  ? fmtWorkoutNum(comp.combinedTotalCost)
                                  : ""}
                              </td>
                            )
                          )}

                          {/* ROW ACTIONS */}
                          {si === 0 && (
                            <td
                              rowSpan={span}
                              className="border border-slate-800 bg-slate-50/60 px-0.5 py-1 text-center align-middle"
                            >
                              <div className="flex flex-col items-center gap-1">
                                <div className="flex gap-0.5">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    title="Move up"
                                    onClick={() => moveItem(idx, -1)}
                                    className="rounded border border-slate-300 bg-white px-1 text-[10px] font-bold text-slate-700 disabled:opacity-30"
                                  >
                                    ↑
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === items.length - 1}
                                    title="Move down"
                                    onClick={() => moveItem(idx, 1)}
                                    className="rounded border border-slate-300 bg-white px-1 text-[10px] font-bold text-slate-700 disabled:opacity-30"
                                  >
                                    ↓
                                  </button>
                                </div>
                                <button
                                  type="button"
                                  title="Combine sizes into 1 Total Weight & Cost (e.g. Fabrication)"
                                  onClick={() =>
                                    patchItem(item.id, {
                                      combineTotals: !isCombined,
                                    })
                                  }
                                  className={`rounded border px-1 py-0.5 text-[9px] font-bold ${
                                    isCombined
                                      ? "border-slate-800 bg-slate-800 text-white"
                                      : "border-slate-300 bg-white text-slate-600"
                                  }`}
                                >
                                  Comb
                                </button>
                                <button
                                  type="button"
                                  title="Delete row"
                                  onClick={() => removeItem(item.id)}
                                  className="text-[11px] font-bold text-red-500 hover:text-red-700"
                                >
                                  ✕
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    });
                  })}
                </tbody>

                <tfoot>
                  {/* SUB TOTAL COST */}
                  <tr className="font-bold">
                    <td className="border border-slate-800 px-1 py-1.5" />
                    <td
                      colSpan={7}
                      className="border border-slate-800 px-2 py-1.5 text-right"
                    >
                      SUB TOTAL COST
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 text-right font-mono">
                      {fmtWorkoutNum(calc.subTotalCost)}
                    </td>
                    <td className="border border-slate-800 bg-slate-50/60" />
                  </tr>

                  {/* PROFIT % */}
                  <tr className="font-bold">
                    <td className="border border-slate-800 px-1 py-1.5" />
                    <td
                      colSpan={7}
                      className="border border-slate-800 px-2 py-1 text-right"
                    >
                      <span className="inline-flex items-center gap-1">
                        <span>PROFIT</span>
                        <input
                          type="number"
                          inputMode="decimal"
                          value={value.profit ?? ""}
                          onChange={(e) =>
                            onChange({ ...value, profit: e.target.value })
                          }
                          className="w-12 rounded border border-slate-300 bg-white px-1 py-0.5 text-right font-mono !text-[12px] font-bold text-slate-900 focus:border-slate-700 focus:outline-none"
                        />
                        <span>%</span>
                      </span>
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 text-right font-mono">
                      {fmtWorkoutNum(calc.profitAmount)}
                    </td>
                    <td className="border border-slate-800 bg-slate-50/60" />
                  </tr>

                  {/* OPTIONAL GST ROW */}
                  {value.gst && (
                    <tr className="font-bold">
                      <td className="border border-slate-800 px-1 py-1.5" />
                      <td
                        colSpan={7}
                        className="border border-slate-800 px-2 py-1.5 text-right"
                      >
                        GST {gstPercent}%
                      </td>
                      <td className="border border-slate-800 px-1.5 py-1.5 text-right font-mono">
                        {fmtWorkoutNum(calc.gstAmount)}
                      </td>
                      <td className="border border-slate-800 bg-slate-50/60" />
                    </tr>
                  )}

                  {/* GRAND TOTAL */}
                  <tr className="bg-slate-50 font-extrabold">
                    <td className="border border-slate-800 px-1 py-1.5" />
                    <td
                      colSpan={7}
                      className="border border-slate-800 px-2 py-1.5 text-right"
                    >
                      GRAND TOTAL
                    </td>
                    <td className="border border-slate-800 px-1.5 py-1.5 text-right font-mono">
                      {fmtWorkoutNum(calc.grandTotal)}
                    </td>
                    <td className="border border-slate-800 bg-slate-50/60" />
                  </tr>
                </tfoot>
              </table>

              {/* Quick + Add Row right under the table */}
              <div className="mt-2 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    addPresetRow({
                      description: "",
                      unit: "NO'S",
                    })
                  }
                  className="rounded-lg border border-dashed border-slate-400 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  + Add Row
                </button>
                <span className="text-[11px] text-slate-500">
                  Total Material Weight:{" "}
                  <strong className="font-mono text-slate-800">
                    {fmtWorkoutNum(calc.totalMaterialWeight)} KG
                  </strong>
                </span>
              </div>

              {/* Extra Work / Below-Table Rows (matches "1 OLD STRUCTURE REMOVING 65000") */}
              <div className="mt-4 space-y-1.5 border-t border-dashed border-slate-200 pt-3">
                {extraItems.map((ex, i) => (
                  <div
                    key={ex.id}
                    className="flex items-center gap-2 text-[12px]"
                  >
                    <span className="w-8 text-center font-semibold text-slate-700">
                      {i + 1}
                    </span>
                    <input
                      type="text"
                      placeholder="e.g. OLD STRUCTURE REMOVING"
                      value={ex.description}
                      onChange={(e) =>
                        patchExtra(ex.id, { description: e.target.value })
                      }
                      className="w-64 rounded border border-slate-300 bg-white px-2 py-1 !text-[12px] uppercase text-slate-900 focus:border-slate-700 focus:outline-none"
                    />
                    <input
                      type="number"
                      inputMode="decimal"
                      placeholder="Amount"
                      value={ex.amount}
                      onChange={(e) =>
                        patchExtra(ex.id, { amount: e.target.value })
                      }
                      className="w-28 rounded border border-slate-300 bg-white px-2 py-1 text-right font-mono !text-[12px] text-slate-900 focus:border-slate-700 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setExtras(
                          extraItems.filter((item) => item.id !== ex.id),
                        )
                      }
                      className="px-1.5 text-xs font-bold text-slate-400 hover:text-red-600"
                    >
                      ✕
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={() => setExtras([...extraItems, emptyExtraItem()])}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
                >
                  + Add Extra Line Below Table
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Profit quick chips, GST toggle & Send to Estimate */}
      <div className="card space-y-3 p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs font-bold uppercase tracking-wider text-steel-500">
            Quick Profit %
          </span>
          <Chips
            values={[0, 10, 15, 20, 25]}
            current={calc.profitPercent}
            onPick={(v) => onChange({ ...value, profit: v })}
            suffix="%"
          />
        </div>

        <label className="flex items-center gap-2 text-xs font-semibold text-steel-600">
          <input
            type="checkbox"
            checked={!!value.gst}
            onChange={(e) => onChange({ ...value, gst: e.target.checked })}
          />
          Add GST ({gstPercent}%)
        </label>

        {items.length > 0 && (
          <>
            <button type="button" className="btn-primary w-full" onClick={send}>
              Send to Estimate →
            </button>
            <p className="text-[11px] text-steel-400">
              Profit is added into each rate, so the client only sees the final
              rate in the estimate.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
