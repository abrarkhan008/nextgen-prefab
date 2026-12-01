import {
  CATEGORIES,
  CATEGORY_MAP,
  MODE,
  UNITS,
  emptyRow,
  flatSizes,
  rowCalc,
  rowLabel,
} from "../utils/materials";
import { round2 } from "../utils/calc";
import { newId } from "../utils/storage";

const inr = (n) =>
  Number(n || 0).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

const Field = ({ label, children }) => (
  <div>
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

function RowCard({ row, idx, patch, remove }) {
  const cat = CATEGORY_MAP[row.cat];
  const calc = rowCalc(row);
  const sizes = flatSizes(cat);
  const perKg = cat.mode !== MODE.UNIT;

  const pickSize = (val) => {
    if (val === "__custom") return patch({ custom: true, size: "", kgm: "" });
    const f = sizes.find((s) => s.label === val);
    patch({ custom: false, size: val, kgm: f?.kgm ?? "" });
  };

  return (
    <div className="card space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-steel-800">
          {idx + 1}. {cat.label}
        </span>
        <button onClick={remove} className="text-steel-400 hover:text-red-500">
          ✕
        </button>
      </div>

      {/* size picker */}
      {(cat.mode === MODE.SECTION ||
        (cat.mode === MODE.UNIT && sizes.length > 0)) && (
        <Field label="Size">
          <select
            className="field-input"
            value={row.custom ? "__custom" : row.size}
            onChange={(e) => pickSize(e.target.value)}
          >
            <option value="">Select size…</option>
            {cat.groups.map((g) =>
              g.group ? (
                <optgroup key={g.group} label={g.group}>
                  {g.sizes.map((s) => (
                    <option key={s.label} value={s.label}>
                      {s.label}
                      {s.kgm ? ` — ${s.kgm} kg/m` : ""}
                    </option>
                  ))}
                </optgroup>
              ) : (
                g.sizes.map((s) => (
                  <option key={s.label} value={s.label}>
                    {s.label}
                    {s.kgm ? ` — ${s.kgm} kg/m` : ""}
                  </option>
                ))
              ),
            )}
            <option value="__custom">Custom…</option>
          </select>
          {row.custom && (
            <input
              className="field-input mt-2"
              placeholder="Type size name"
              value={row.size}
              onChange={(e) => patch({ size: e.target.value })}
            />
          )}
        </Field>
      )}
      {cat.mode === MODE.UNIT && sizes.length === 0 && (
        <Field label="Description">
          <input
            className="field-input"
            placeholder={`e.g. ${cat.label} details`}
            value={row.size}
            onChange={(e) => patch({ size: e.target.value })}
          />
        </Field>
      )}

      {/* inputs by type */}
      {cat.mode === MODE.SECTION && (
        <div className="grid grid-cols-3 gap-2">
          <Field label="kg / m">
            <Num value={row.kgm} onChange={(v) => patch({ kgm: v })} />
          </Field>
          <Field label="Nos">
            <Num value={row.nos} onChange={(v) => patch({ nos: v })} />
          </Field>
          <Field label="Length (m)">
            <Num value={row.len} onChange={(v) => patch({ len: v })} />
          </Field>
        </div>
      )}
      {cat.mode === MODE.PLATE && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <Field label="Length mm">
              <Num value={row.L} onChange={(v) => patch({ L: v })} />
            </Field>
            <Field label="Width mm">
              <Num value={row.W} onChange={(v) => patch({ W: v })} />
            </Field>
            <Field label="Thick mm">
              <Num value={row.T} onChange={(v) => patch({ T: v })} />
            </Field>
          </div>
          <Chips
            values={cat.thk}
            current={row.T}
            onPick={(v) => patch({ T: v })}
            suffix=" mm"
          />
          <Field label="Nos">
            <Num value={row.nos} onChange={(v) => patch({ nos: v })} />
          </Field>
        </>
      )}
      {cat.mode === MODE.BOLT && (
        <>
          <Field label="Diameter (mm)">
            <Num value={row.dia} onChange={(v) => patch({ dia: v })} />
            <Chips
              values={cat.dias}
              current={row.dia}
              onPick={(v) => patch({ dia: v })}
              suffix=" mm"
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label="Length (mm)">
              <Num value={row.len} onChange={(v) => patch({ len: v })} />
            </Field>
            <Field label="Nos">
              <Num value={row.nos} onChange={(v) => patch({ nos: v })} />
            </Field>
          </div>
        </>
      )}
      {cat.mode === MODE.UNIT && (
        <div className="grid grid-cols-2 gap-2">
          <Field label="Qty">
            <Num value={row.nos} onChange={(v) => patch({ nos: v })} />
          </Field>
          <Field label="Unit">
            <select
              className="field-input"
              value={row.unit}
              onChange={(e) => patch({ unit: e.target.value })}
            >
              {UNITS.map((u) => (
                <option key={u}>{u}</option>
              ))}
            </select>
          </Field>
        </div>
      )}

      <Field label={perKg ? "Cost (₹ per KG)" : `Cost (₹ per ${row.unit})`}>
        <Num value={row.rate} onChange={(v) => patch({ rate: v })} />
      </Field>

      <div className="flex items-center justify-between rounded-xl bg-steel-50 px-3 py-2">
        <span className="text-xs font-semibold text-steel-500">
          {perKg
            ? `WEIGHT ${inr(calc.weight)} KG`
            : `QTY ${calc.qty} ${row.unit}`}
        </span>
        <span className="font-mono text-sm font-bold text-steel-800">
          ₹ {inr(calc.amount)}
        </span>
      </div>
    </div>
  );
}

export default function WorkoutPlanner({
  value,
  onChange,
  gstPercent,
  onSend,
}) {
  const rows = value.rows || [];
  const profit = Number(value.profit) || 0;

  const patchRow = (id, p) =>
    onChange({
      ...value,
      rows: rows.map((r) => (r.id === id ? { ...r, ...p } : r)),
    });
  const addRow = (key) =>
    onChange({ ...value, rows: [...rows, emptyRow(key)] });
  const removeRow = (id) =>
    onChange({ ...value, rows: rows.filter((r) => r.id !== id) });

  const cost = rows.reduce((s, r) => s + rowCalc(r).amount, 0);
  const profitAmt = (cost * profit) / 100;
  const sub = cost + profitAmt;
  const gstAmt = value.gst ? (sub * gstPercent) / 100 : 0;
  const total = sub + gstAmt;

  const send = () => {
    const items = rows
      .map((r) => ({ r, c: rowCalc(r) }))
      .filter(({ c }) => c.qty > 0)
      .map(({ r, c }) => {
        const rate = round2((Number(r.rate) || 0) * (1 + profit / 100));
        return {
          id: newId(),
          category: rowLabel(r),
          qty: c.qty,
          unit: c.unit,
          rate,
          amount: round2(c.qty * rate),
        };
      });
    onSend(items, !!value.gst);
  };

  return (
    <div className="space-y-4 p-4">
      <div className="card">
        <p className="mb-2 text-sm font-bold text-steel-800">
          Tap to add material
        </p>
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => addRow(c.key)}
              className="rounded-full border border-steel-200 bg-steel-50 px-3 py-1.5 text-xs font-semibold text-steel-700 active:scale-95"
            >
              + {c.label.split(" (")[0]}
            </button>
          ))}
        </div>
      </div>

      {rows.length === 0 && (
        <div className="card text-center text-sm text-steel-400">
          No material added yet.
        </div>
      )}
      {rows.map((r, i) => (
        <RowCard
          key={r.id}
          row={r}
          idx={i}
          patch={(p) => patchRow(r.id, p)}
          remove={() => removeRow(r.id)}
        />
      ))}

      {rows.length > 0 && (
        <div className="card space-y-3">
          <p className="text-sm font-bold text-steel-800">Profit & GST</p>
          <Field label="Profit %">
            <Chips
              values={[0, 10, 15, 20, 25]}
              current={profit}
              onPick={(v) => onChange({ ...value, profit: v })}
              suffix="%"
            />
            <input
              type="number"
              className="field-input mt-2"
              placeholder="Custom %"
              value={value.profit}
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

          <div className="space-y-1 rounded-xl bg-steel-50 p-3 text-sm">
            <div className="flex justify-between">
              <span>Material cost</span>
              <span className="font-mono">₹ {inr(cost)}</span>
            </div>
            <div className="flex justify-between">
              <span>Profit {profit}%</span>
              <span className="font-mono">₹ {inr(profitAmt)}</span>
            </div>
            {value.gst && (
              <div className="flex justify-between">
                <span>GST {gstPercent}%</span>
                <span className="font-mono">₹ {inr(gstAmt)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-steel-200 pt-1 font-bold">
              <span>TOTAL</span>
              <span className="font-mono">₹ {inr(total)}</span>
            </div>
          </div>

          <button className="btn-primary w-full" onClick={send}>
            Send to Estimate →
          </button>
          <p className="text-[11px] text-steel-400">
            Profit is added into each rate, so the client only sees the final
            rate in the estimate.
          </p>
        </div>
      )}
    </div>
  );
}
