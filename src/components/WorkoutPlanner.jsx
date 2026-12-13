import { round2 } from "../utils/calc";
import { newId } from "../utils/storage";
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

const Field = ({ label, children, className = "" }) => (
  <div className={className}>
    <label className="field-label">{label}</label>
    {children}
  </div>
);

const Num = ({ value, onChange, ...p }) => (
  <input
    type="number"
    inputMode="decimal"
    className="field-input"
    value={value}
    onChange={(e) => onChange(e.target.value)}
    {...p}
  />
);

function Chips({ values, current, onPick, suffix = "" }) {
  return (
    <div className="mt-1 flex flex-wrap gap-1">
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

function ItemCard({
  item,
  computedItem,
  idx,
  totalItems,
  totalMaterialWeight,
  onPatch,
  onMove,
  onRemove,
}) {
  const sizes = item.sizes?.length ? item.sizes : [emptySizeRow()];
  const compSizes = computedItem?.sizes || [];
  const isCombined = !!item.combineTotals;

  const patchSize = (sizeId, patch) =>
    onPatch({
      sizes: sizes.map((s) => (s.id === sizeId ? { ...s, ...patch } : s)),
    });

  const addSize = () => {
    const lastUnit = sizes[sizes.length - 1]?.unit || "NO'S";
    onPatch({ sizes: [...sizes, emptySizeRow({ unit: lastUnit })] });
  };

  const removeSize = (sizeId) => {
    if (sizes.length <= 1) return;
    onPatch({ sizes: sizes.filter((s) => s.id !== sizeId) });
  };

  return (
    <div className="card space-y-3">
      {/* Item header: SL NO + Description + Move/Delete */}
      <div className="flex items-start gap-2">
        <span className="mt-6 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-steel-800 text-xs font-bold text-white">
          {idx + 1}
        </span>
        <Field label="Description" className="flex-1">
          <input
            className="field-input uppercase"
            placeholder="e.g. MS PLATE, BEAM TRUSS"
            value={item.description}
            onChange={(e) => onPatch({ description: e.target.value })}
          />
        </Field>
        <div className="mt-6 flex items-center gap-1">
          {idx > 0 && (
            <button
              type="button"
              title="Move up"
              onClick={() => onMove(-1)}
              className="rounded-lg border border-steel-200 px-2 py-1.5 text-xs font-bold text-steel-600 hover:bg-steel-100"
            >
              ↑
            </button>
          )}
          {idx < totalItems - 1 && (
            <button
              type="button"
              title="Move down"
              onClick={() => onMove(1)}
              className="rounded-lg border border-steel-200 px-2 py-1.5 text-xs font-bold text-steel-600 hover:bg-steel-100"
            >
              ↓
            </button>
          )}
          <button
            type="button"
            title="Remove item"
            onClick={onRemove}
            className="rounded-lg px-2 py-1.5 text-sm font-bold text-steel-400 hover:text-red-500"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Mode toggle for combined rows like Steel Structure Fabrication */}
      <label className="flex items-center gap-2 text-xs font-semibold text-steel-600">
        <input
          type="checkbox"
          checked={isCombined}
          onChange={(e) => onPatch({ combineTotals: e.target.checked })}
        />
        Combine sizes into 1 Total Weight &amp; Cost (e.g. Fabrication)
      </label>

      {/* Size sub-rows */}
      <div className="space-y-2.5">
        {sizes.map((s, si) => {
          const cs = compSizes[si] || {};
          const unitList = WORKOUT_UNITS.includes(s.unit)
            ? WORKOUT_UNITS
            : [s.unit, ...WORKOUT_UNITS].filter(Boolean);

          return (
            <div
              key={s.id}
              className="space-y-2 rounded-xl border border-steel-200 bg-steel-50/60 p-2.5"
            >
              <div className="flex items-start gap-2">
                <Field
                  label={sizes.length > 1 ? `Size ${si + 1}` : "Sizes"}
                  className="flex-1"
                >
                  <input
                    className="field-input uppercase"
                    placeholder={
                      isCombined
                        ? "e.g. NEW MATERIALS / OLD MATERIALS"
                        : 'e.g. 6"X6"X8 MM (optional)'
                    }
                    value={s.size}
                    onChange={(e) => patchSize(s.id, { size: e.target.value })}
                  />
                </Field>
                {sizes.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeSize(s.id)}
                    className="mt-6 px-1.5 py-1 text-xs font-bold text-steel-400 hover:text-red-500"
                  >
                    ✕
                  </button>
                )}
              </div>

              {isCombined && (
                <label className="flex items-center gap-2 text-[11px] font-semibold text-steel-700">
                  <input
                    type="checkbox"
                    checked={!!s.autoNewWeight}
                    onChange={(e) =>
                      patchSize(s.id, { autoNewWeight: e.target.checked })
                    }
                  />
                  Auto-use Total Material Weight (
                  {fmtWorkoutNum(totalMaterialWeight)} KG)
                </label>
              )}

              <div className="grid grid-cols-2 gap-2">
                <Field label="Quantity">
                  {isCombined && s.autoNewWeight ? (
                    <input
                      type="number"
                      className="field-input bg-steel-100 font-semibold text-steel-700"
                      value={totalMaterialWeight}
                      readOnly
                    />
                  ) : (
                    <Num
                      placeholder="0"
                      value={s.qty}
                      onChange={(v) => patchSize(s.id, { qty: v })}
                    />
                  )}
                </Field>
                <Field label="Unit">
                  <select
                    className="field-input"
                    value={s.unit}
                    onChange={(e) => patchSize(s.id, { unit: e.target.value })}
                  >
                    {unitList.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </Field>
              </div>

              {!isCombined && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Field label="Weight in KG (per unit)">
                      <Num
                        placeholder="Blank if no weight"
                        value={s.weightPerUnit}
                        onChange={(v) =>
                          patchSize(s.id, { weightPerUnit: v })
                        }
                      />
                    </Field>
                    <Field label="Cost (₹)">
                      <Num
                        placeholder="0"
                        value={s.cost}
                        onChange={(v) => patchSize(s.id, { cost: v })}
                      />
                    </Field>
                  </div>

                  <div className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-xs">
                    <span className="font-semibold text-steel-500">
                      {cs.hasWeight
                        ? `TOTAL WEIGHT: ${fmtWorkoutNum(cs.totalWeight)} KG`
                        : `QTY: ${fmtWorkoutNum(cs.effectiveQty)} ${s.unit || ""}`}
                    </span>
                    <span className="font-mono font-bold text-steel-900">
                      ₹ {fmtWorkoutNum(cs.totalCost || 0)}
                    </span>
                  </div>
                </>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={addSize}
        className="btn-secondary w-full py-2 text-xs"
      >
        + Add Size
      </button>

      {isCombined && (
        <div className="space-y-2 rounded-xl border border-steel-200 bg-steel-50 p-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label="Combined Total Weight">
              <div className="field-input bg-steel-100 font-mono font-bold text-steel-800">
                {fmtWorkoutNum(computedItem?.combinedTotalWeight || 0)} KG
              </div>
            </Field>
            <Field label="Cost (₹ per KG)">
              <Num
                placeholder="0"
                value={item.combinedCost}
                onChange={(v) => onPatch({ combinedCost: v })}
              />
            </Field>
          </div>
          <div className="flex items-center justify-between border-t border-steel-200 pt-2 text-xs">
            <span className="font-bold text-steel-600">TOTAL COST</span>
            <span className="font-mono text-sm font-bold text-steel-900">
              ₹ {fmtWorkoutNum(computedItem?.combinedTotalCost || 0)}
            </span>
          </div>
        </div>
      )}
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
  const items = resolveWorkoutItems(value);
  const extraItems = value.extraItems || [];
  const calc = computeWorkout(value, gstPercent);

  const setItems = (nextItems) =>
    onChange({ ...value, items: nextItems, migrated: true });

  const patchItem = (id, patch) =>
    setItems(items.map((it) => (it.id === id ? { ...it, ...patch } : it)));

  const moveItem = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(idx, 1);
    copy.splice(target, 0, moved);
    setItems(copy);
  };

  const removeItem = (id) => setItems(items.filter((it) => it.id !== id));

  const addPreset = (preset) => {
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
    setExtras(extraItems.map((ex) => (ex.id === id ? { ...ex, ...patch } : ex)));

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

  return (
    <div className="space-y-4 p-4 pt-1">
      {/* Header details matching TO / DATE / WORK in PDF */}
      <div className="card space-y-3">
        <p className="text-sm font-bold text-steel-800">
          Estimation Header Details
        </p>
        <div className="grid grid-cols-2 gap-3">
          <Field label="TO (Client Name)">
            <input
              className="field-input uppercase"
              placeholder="e.g. T GOWDRU (GTD)"
              value={clientName || ""}
              onChange={(e) => onClientNameChange(e.target.value)}
            />
          </Field>
          <Field label="Date">
            <input
              type="date"
              className="field-input"
              value={date || ""}
              onChange={(e) => onDateChange(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Work">
          <input
            className="field-input uppercase"
            placeholder="e.g. ROOF WORK (STEEL WORK)"
            value={value.work || ""}
            onChange={(e) => onChange({ ...value, work: e.target.value })}
          />
        </Field>
      </div>

      {/* Quick-add presets */}
      <div className="card">
        <p className="mb-2 text-sm font-bold text-steel-800">
          Tap to add item
        </p>
        <div className="flex flex-wrap gap-1.5">
          {WORKOUT_PRESETS.map((p) => (
            <button
              key={p.label}
              type="button"
              onClick={() => addPreset(p)}
              className="rounded-full border border-steel-200 bg-steel-50 px-3 py-1.5 text-xs font-semibold text-steel-700 active:scale-95"
            >
              + {p.label}
            </button>
          ))}
        </div>
      </div>

      {items.length === 0 && (
        <div className="card text-center text-sm text-steel-400">
          No items added yet. Tap a preset above to begin.
        </div>
      )}

      {items.map((it, idx) => (
        <ItemCard
          key={it.id}
          item={it}
          computedItem={calc.items[idx]}
          idx={idx}
          totalItems={items.length}
          totalMaterialWeight={calc.totalMaterialWeight}
          onPatch={(patch) => patchItem(it.id, patch)}
          onMove={(dir) => moveItem(idx, dir)}
          onRemove={() => removeItem(it.id)}
        />
      ))}

      {/* Profit, GST & Totals */}
      {items.length > 0 && (
        <div className="card space-y-3">
          <p className="text-sm font-bold text-steel-800">Profit &amp; Totals</p>
          <Field label="Profit %">
            <Chips
              values={[0, 10, 15, 20, 25]}
              current={calc.profitPercent}
              onPick={(v) => onChange({ ...value, profit: v })}
              suffix="%"
            />
            <input
              type="number"
              className="field-input mt-2"
              placeholder="Custom %"
              value={value.profit ?? ""}
              onChange={(e) => onChange({ ...value, profit: e.target.value })}
            />
          </Field>

          <label className="flex items-center gap-2 text-xs font-semibold text-steel-600">
            <input
              type="checkbox"
              checked={!!value.gst}
              onChange={(e) => onChange({ ...value, gst: e.target.checked })}
            />
            Add GST ({gstPercent}%)
          </label>

          <div className="space-y-1.5 rounded-xl bg-steel-50 p-3 text-sm">
            <div className="flex justify-between text-xs text-steel-600">
              <span>TOTAL MATERIAL WEIGHT</span>
              <span className="font-mono font-semibold">
                {fmtWorkoutNum(calc.totalMaterialWeight)} KG
              </span>
            </div>
            <div className="flex justify-between">
              <span>SUB TOTAL COST</span>
              <span className="font-mono font-semibold">
                ₹ {fmtWorkoutNum(calc.subTotalCost)}
              </span>
            </div>
            <div className="flex justify-between">
              <span>PROFIT {calc.profitPercent}%</span>
              <span className="font-mono font-semibold">
                ₹ {fmtWorkoutNum(calc.profitAmount)}
              </span>
            </div>
            {value.gst && (
              <div className="flex justify-between">
                <span>GST {gstPercent}%</span>
                <span className="font-mono font-semibold">
                  ₹ {fmtWorkoutNum(calc.gstAmount)}
                </span>
              </div>
            )}
            <div className="flex justify-between border-t border-steel-200 pt-1.5 font-bold text-steel-900">
              <span>GRAND TOTAL</span>
              <span className="font-mono">
                ₹ {fmtWorkoutNum(calc.grandTotal)}
              </span>
            </div>
          </div>

          <button type="button" className="btn-primary w-full" onClick={send}>
            Send to Estimate →
          </button>
          <p className="text-[11px] text-steel-400">
            Profit is added into each rate, so the client only sees the final
            rate in the estimate.
          </p>
        </div>
      )}

      {/* Additional / Extra lines shown below the table in PDF */}
      <div className="card space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-bold text-steel-800">
            Extra Work / Notes Below Table
          </p>
          <span className="text-[11px] text-steel-400">Optional</span>
        </div>
        {extraItems.map((ex, i) => (
          <div key={ex.id} className="flex items-start gap-2">
            <span className="mt-2.5 w-4 text-xs font-bold text-steel-500">
              {i + 1}
            </span>
            <input
              className="field-input flex-1 uppercase"
              placeholder="e.g. OLD STRUCTURE REMOVING"
              value={ex.description}
              onChange={(e) =>
                patchExtra(ex.id, { description: e.target.value })
              }
            />
            <input
              type="number"
              inputMode="decimal"
              className="field-input w-28"
              placeholder="Amount"
              value={ex.amount}
              onChange={(e) => patchExtra(ex.id, { amount: e.target.value })}
            />
            <button
              type="button"
              onClick={() =>
                setExtras(extraItems.filter((item) => item.id !== ex.id))
              }
              className="mt-2 px-1 text-steel-400 hover:text-red-500"
            >
              ✕
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setExtras([...extraItems, emptyExtraItem()])}
          className="btn-secondary w-full py-2 text-xs"
        >
          + Add Extra Line
        </button>
      </div>
    </div>
  );
}
