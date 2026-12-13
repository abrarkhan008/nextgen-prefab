import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import TopBar from "../components/TopBar";
import ActionBar from "../components/ActionBar";
import WorkoutPlanner from "../components/WorkoutPlanner";
import PdfPreviewModal from "../components/PdfPreviewModal";
import { roundTotal, gstSummary, sumItems, round2 } from "../utils/calc";
import {
  getDocument,
  saveDocument,
  newId,
  getNextNumber,
} from "../utils/storage";
import { getCompany } from "../utils/company";
import { generateEstimationPdf } from "../utils/pdf/estimationPdf";
import { generateWorkoutPdf } from "../utils/pdf/workoutPdf";
import { downloadPdf, sharePdf } from "../utils/pdfActions";
import { UNITS } from "../utils/materials";

const emptyEstItem = () => ({
  id: newId(),
  category: "",
  qty: "",
  unit: "RFT",
  rate: "",
  amount: 0,
});

const DEFAULT_NOTES = [
  "The above estimate is an approximate and may vary according to design, gauge, weight, and number of square feet.",
  "All ordered work that is not specified will be charged on actuals.",
  "70% of the contract price shall be payable before receipt of materials at site, 25% during work progress, and 5% after completion of work.",
  "Carpenter, painting, concrete (masonry) work, and earthwork are under the client's scope.",
  "Our offer is valid for 4 days from the date of receipt of this estimate.",
  "The above estimation is prepared based on the client's requirements.",
  "18% GST extra.",
];
const toNote = (n) => (typeof n === "string" ? { text: n, hl: false } : n);

function blankDoc() {
  return {
    id: newId(),
    type: "estimation",
    docKind: "estimation", // "estimation" | "quotation"
    docNo: getNextNumber("estimation"),
    date: new Date().toISOString().slice(0, 10),
    client: { name: "", address: "", showGstin: false, gstin: "" },
    title: "",
    items: [emptyEstItem()],
    designNote: "",
    table2: {
      enabled: false,
      title: "",
      items: [emptyEstItem()],
      designNote: "",
    },
    materialUsed: "",
    applyGst: false,
    notes: DEFAULT_NOTES.map(toNote),
    workout: {
      work: "",
      items: [],
      extraItems: [],
      profit: 10,
      gst: false,
    },
  };
}

function normalize(existing) {
  const b = blankDoc();
  return {
    ...b,
    ...existing,
    client: { ...b.client, ...existing.client },
    table2: { ...b.table2, ...existing.table2 },
    workout: { ...b.workout, ...existing.workout },
    notes: (existing.notes || b.notes).map(toNote),
  };
}

const fmt = (n) =>
  Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2 });

function ItemCards({ items, onChange }) {
  const patch = (id, p) =>
    onChange(
      items.map((it) => {
        if (it.id !== id) return it;
        const m = { ...it, ...p };
        m.amount = round2((Number(m.qty) || 0) * (Number(m.rate) || 0));
        return m;
      }),
    );
  return (
    <div className="space-y-3">
      {items.map((it, idx) => (
        <div key={it.id} className="card space-y-2">
          <div className="flex items-start gap-2">
            <span className="mt-2 text-xs font-bold text-steel-400">
              {idx + 1}
            </span>
            <div className="flex-1">
              <label className="field-label">Category (with material)</label>
              <textarea
                className="field-input resize-none"
                rows={2}
                placeholder="e.g. SS RAILING (304 GRADE)"
                value={it.category}
                onChange={(e) => patch(it.id, { category: e.target.value })}
              />
            </div>
            <button
              className="mt-6 text-steel-400 hover:text-red-500"
              onClick={() => onChange(items.filter((x) => x.id !== it.id))}
            >
              ✕
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="field-label">Qty</label>
              <input
                type="number"
                className="field-input"
                value={it.qty}
                onChange={(e) => patch(it.id, { qty: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Unit</label>
              <select
                className="field-input"
                value={it.unit}
                onChange={(e) => patch(it.id, { unit: e.target.value })}
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="field-label">Rate (₹)</label>
              <input
                type="number"
                className="field-input"
                value={it.rate}
                onChange={(e) => patch(it.id, { rate: e.target.value })}
              />
            </div>
          </div>
          <div className="flex items-center justify-between rounded-lg bg-steel-50 px-3 py-2">
            <span className="text-xs font-semibold text-steel-500">AMOUNT</span>
            <span className="font-mono text-sm font-bold text-steel-800">
              ₹ {fmt(it.amount)}
            </span>
          </div>
        </div>
      ))}
      <button
        className="btn-secondary w-full"
        onClick={() => onChange([...items, emptyEstItem()])}
      >
        + Add Item
      </button>
    </div>
  );
}

export default function EstimationEditor() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [doc_, setDoc] = useState(blankDoc);
  const [tab, setTab] = useState("workout");
  const [previewPdf, setPreviewPdf] = useState(null);
  const company = getCompany();

  useEffect(() => {
    if (id && id !== "new") {
      const existing = getDocument(id);
      if (existing) {
        setDoc(normalize(existing));
        setTab("estimate");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const update = (patch) => setDoc((d) => ({ ...d, ...patch }));
  const updateClient = (patch) =>
    setDoc((d) => ({ ...d, client: { ...d.client, ...patch } }));
  const updateTable2 = (patch) =>
    setDoc((d) => ({ ...d, table2: { ...d.table2, ...patch } }));

  const isQuote = doc_.docKind === "quotation";
  const noLabel = isQuote ? "QUT No" : "EST No";
  const gstPercent =
    (Number(company.cgstPercent) || 0) + (Number(company.sgstPercent) || 0);

  const totalOf = (items) =>
    doc_.applyGst
      ? gstSummary(items, company.cgstPercent, company.sgstPercent).grandTotal
      : roundTotal(sumItems(items));

  // Tick = GST below total (remove GST line from notes). Untick = add it back.
  const toggleGst = (checked) =>
    setDoc((d) => {
      const rest = (d.notes || []).filter((n) => !/gst/i.test(n.text || ""));
      return {
        ...d,
        applyGst: checked,
        notes: checked
          ? rest
          : [...rest, { text: `${gstPercent}% GST extra.`, hl: false }],
      };
    });

  const sendToEstimate = (newItems, gstOn) => {
    setDoc((d) => {
      const kept = d.items.filter(
        (it) => Number(it.qty) || 0 || (it.category || "").trim(),
      );
      return { ...d, items: [...kept, ...newItems] };
    });
    if (gstOn && !doc_.applyGst) toggleGst(true);
    setTab("estimate");
    window.scrollTo(0, 0);
  };

  // notes helpers
  const setNote = (i, p) =>
    update({ notes: doc_.notes.map((n, j) => (j === i ? { ...n, ...p } : n)) });
  const addNote = () =>
    update({ notes: [...doc_.notes, { text: "", hl: false }] });
  const delNote = (i) =>
    update({ notes: doc_.notes.filter((_, j) => j !== i) });

  const buildPdf = () =>
    tab === "workout"
      ? generateWorkoutPdf(doc_, getCompany(), gstPercent)
      : generateEstimationPdf(doc_, getCompany());
  const filename = () =>
    `${tab === "workout" ? "Workout" : isQuote ? "Quotation" : "Estimation"}_${
      doc_.docNo
    }_${(doc_.client.name || "client").replace(/\s+/g, "_")}.pdf`;

  const handleSave = () => {
    saveDocument(doc_);
    if (id === "new") navigate(`/estimation/${doc_.id}`, { replace: true });
    else alert("Saved successfully");
  };
  const handlePreview = () => {
    saveDocument(doc_);
    setPreviewPdf(buildPdf());
  };
  const handleDownload = async () => {
    saveDocument(doc_);
    await downloadPdf(buildPdf(), filename());
  };
  const handleShare = async () => {
    saveDocument(doc_);
    await sharePdf(buildPdf(), filename());
  };

  return (
    <div className="min-h-full bg-steel-50 pb-28">
      <TopBar
        title={isQuote ? "Quotation" : "Estimation"}
        subtitle={`${noLabel}. ${doc_.docNo}`}
      />

      {/* page tabs */}
      <div className="sticky top-0 z-10 grid grid-cols-2 gap-2 bg-steel-50 p-3">
        <button
          className={tab === "workout" ? "btn-primary" : "btn-secondary"}
          onClick={() => setTab("workout")}
        >
          1. Workout
        </button>
        <button
          className={tab === "estimate" ? "btn-primary" : "btn-secondary"}
          onClick={() => setTab("estimate")}
        >
          2. {isQuote ? "Quotation" : "Estimate"}
        </button>
      </div>

      {tab === "workout" && (
        <WorkoutPlanner
          value={doc_.workout}
          onChange={(workout) => update({ workout })}
          clientName={doc_.client.name}
          date={doc_.date}
          onClientNameChange={(name) => updateClient({ name })}
          onDateChange={(date) => update({ date })}
          gstPercent={gstPercent}
          onSend={sendToEstimate}
        />
      )}

      {tab === "estimate" && (
        <div className="space-y-4 p-4 pt-1">
          <div className="card space-y-3">
            <div>
              <label className="field-label">Document Name</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  className={!isQuote ? "btn-primary" : "btn-secondary"}
                  onClick={() => update({ docKind: "estimation" })}
                >
                  Estimation
                </button>
                <button
                  className={isQuote ? "btn-primary" : "btn-secondary"}
                  onClick={() => update({ docKind: "quotation" })}
                >
                  Quotation
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="field-label">{noLabel}</label>
                <input
                  className="field-input"
                  value={doc_.docNo}
                  onChange={(e) => update({ docNo: e.target.value })}
                />
              </div>
              <div>
                <label className="field-label">Date</label>
                <input
                  type="date"
                  className="field-input"
                  value={doc_.date}
                  onChange={(e) => update({ date: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="card space-y-3">
            <p className="text-sm font-bold text-steel-800">Client</p>
            <div>
              <label className="field-label">Client Name</label>
              <input
                className="field-input"
                value={doc_.client.name}
                onChange={(e) => updateClient({ name: e.target.value })}
              />
            </div>
            <div>
              <label className="field-label">Address (Enter = new line)</label>
              <textarea
                rows={3}
                className="field-input resize-none"
                value={doc_.client.address}
                onChange={(e) => updateClient({ address: e.target.value })}
              />
            </div>
            <div>
              <label className="flex items-center gap-2 text-xs font-semibold text-steel-600">
                <input
                  type="checkbox"
                  checked={!!doc_.client.showGstin}
                  onChange={(e) =>
                    updateClient({ showGstin: e.target.checked })
                  }
                />
                Add Client GST Number (printed after address)
              </label>
              {doc_.client.showGstin && (
                <input
                  className="field-input mt-2 uppercase"
                  placeholder="e.g. 29ABCDE1234F1Z5"
                  maxLength={15}
                  value={doc_.client.gstin || ""}
                  onChange={(e) =>
                    updateClient({ gstin: e.target.value.toUpperCase() })
                  }
                />
              )}
            </div>
          </div>

          {/* TABLE 1 */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-bold text-steel-800">
                Table 1 - Items
              </p>
              <label className="flex items-center gap-2 text-xs font-semibold text-steel-600">
                <input
                  type="checkbox"
                  checked={!!doc_.applyGst}
                  onChange={(e) => toggleGst(e.target.checked)}
                />
                Apply GST below total
              </label>
            </div>
            <input
              className="field-input mb-3"
              placeholder="Table heading (optional)"
              value={doc_.title}
              onChange={(e) => update({ title: e.target.value })}
            />
            <ItemCards
              items={doc_.items}
              onChange={(items) => update({ items })}
            />
          </div>

          <div className="card">
            <label className="field-label">
              Design Note (plain text next to total)
            </label>
            <input
              className="field-input"
              placeholder="e.g. Design : inner to inner design"
              value={doc_.designNote}
              onChange={(e) => update({ designNote: e.target.value })}
            />
          </div>

          <div className="card flex items-center justify-between">
            <span className="text-sm font-bold text-steel-800">
              {doc_.applyGst
                ? "TABLE 1 GRAND TOTAL (incl. GST)"
                : "TABLE 1 TOTAL"}
            </span>
            <span className="font-mono text-base font-bold text-steel-900">
              ₹ {fmt(totalOf(doc_.items))}
            </span>
          </div>

          {/* TABLE 2 (optional) */}
          <div className="card">
            <label className="flex items-center gap-2 text-sm font-bold text-steel-800">
              <input
                type="checkbox"
                checked={!!doc_.table2.enabled}
                onChange={(e) => updateTable2({ enabled: e.target.checked })}
              />
              Add a second table
            </label>
          </div>

          {doc_.table2.enabled && (
            <>
              <p className="text-sm font-bold text-steel-800">
                Table 2 - Items
              </p>
              <input
                className="field-input"
                placeholder="Table 2 heading (optional)"
                value={doc_.table2.title}
                onChange={(e) => updateTable2({ title: e.target.value })}
              />
              <ItemCards
                items={doc_.table2.items}
                onChange={(items) => updateTable2({ items })}
              />
              <div className="card">
                <label className="field-label">Design Note (Table 2)</label>
                <input
                  className="field-input"
                  value={doc_.table2.designNote}
                  onChange={(e) => updateTable2({ designNote: e.target.value })}
                />
              </div>
              <div className="card flex items-center justify-between">
                <span className="text-sm font-bold text-steel-800">
                  TABLE 2 TOTAL
                </span>
                <span className="font-mono text-base font-bold text-steel-900">
                  ₹ {fmt(totalOf(doc_.table2.items))}
                </span>
              </div>
            </>
          )}

          <div className="card">
            <label className="field-label">Material Used</label>
            <textarea
              rows={3}
              className="field-input resize-none"
              value={doc_.materialUsed}
              onChange={(e) => update({ materialUsed: e.target.value })}
            />
          </div>

          <div className="card space-y-2">
            <p className="text-sm font-bold text-steel-800">
              Notes (⭐ = highlight in PDF)
            </p>
            {doc_.notes.map((n, i) => (
              <div key={i} className="flex items-start gap-2">
                <span className="mt-2 w-4 text-xs font-bold text-steel-400">
                  {i + 1}
                </span>
                <textarea
                  rows={2}
                  className={`field-input resize-none ${
                    n.hl ? "bg-yellow-50 border-yellow-300" : ""
                  }`}
                  value={n.text}
                  onChange={(e) => setNote(i, { text: e.target.value })}
                />
                <button
                  className={`mt-1 text-lg ${n.hl ? "" : "opacity-30"}`}
                  onClick={() => setNote(i, { hl: !n.hl })}
                >
                  ⭐
                </button>
                <button
                  className="mt-1 text-steel-400 hover:text-red-500"
                  onClick={() => delNote(i)}
                >
                  ✕
                </button>
              </div>
            ))}
            <button className="btn-secondary w-full" onClick={addNote}>
              + Add Note
            </button>
          </div>
        </div>
      )}

      <ActionBar
        onSave={handleSave}
        onPreview={handlePreview}
        onDownload={handleDownload}
        onShare={handleShare}
      />

      <PdfPreviewModal
        pdf={previewPdf}
        filename={filename()}
        onClose={() => setPreviewPdf(null)}
      />
    </div>
  );
}
