import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { getAllDocuments, deleteDocument } from "../utils/storage";

const TYPE_META = {
  estimation: {
    label: "Estimation",
    color: "from-indigo-600 to-indigo-800",
    icon: "📝",
    path: "/estimation",
  },
  dc: {
    label: "DC Bill",
    color: "from-orange-500 to-orange-700",
    icon: "🚚",
    path: "/dc",
  },
  decking: {
    label: "Decking Sheet",
    color: "from-amber-600 to-orange-800",
    icon: "🏗️",
    path: "/decking",
  },
  invoice: {
    label: "Tax Invoice",
    color: "from-emerald-600 to-emerald-800",
    icon: "🧾",
    path: "/invoice",
  },
  quotation: {
    label: "Quotation",
    color: "from-slate-600 to-slate-900",
    icon: "📋",
    path: "/quotation",
  },
  drawing: {
    label: "PEB Drawing",
    color: "from-cyan-600 to-cyan-800",
    icon: "📐",
    path: "/drawing",
  },
};

const newestFirst = (a, b) =>
  String(b.date || "").localeCompare(String(a.date || "")) ||
  (Number(b.docNo) || 0) - (Number(a.docNo) || 0);

export default function Home() {
  const [docs, setDocs] = useState([]);

  useEffect(() => {
    const load = () => setDocs(getAllDocuments());
    load();
    window.addEventListener("ngpf-docs-changed", load);
    return () => window.removeEventListener("ngpf-docs-changed", load);
  }, []);

  const remove = (id) => {
    if (!confirm("Delete this document?")) return;
    deleteDocument(id);
    setDocs(getAllDocuments());
  };

  return (
    <div className="min-h-full bg-steel-50 pb-10">
      <div className="rounded-b-3xl bg-gradient-to-br from-steel-900 via-steel-800 to-steel-700 px-5 pb-10 pt-10 safe-top">
        <p className="text-xs font-semibold uppercase tracking-widest text-steel-400">
          NextGen Pre Fab
        </p>
        <h1 className="mt-1 text-2xl font-extrabold text-white">
          Billing &amp; Quotation
        </h1>
        <p className="mt-1 text-sm text-steel-300">
          Create quotations, DC bills &amp; tax invoices — offline.
        </p>
      </div>

      <div className="-mt-5 space-y-3 px-4">
        {Object.entries(TYPE_META).map(([key, meta]) => {
          // ONLY this type's documents, newest date on top
          const list = docs.filter((d) => d.type === key).sort(newestFirst);

          return (
            <div key={key} className="card flex gap-3 p-3">
              {/* LEFT: create new */}
              <Link
                to={`${meta.path}/new`}
                className={`flex w-28 shrink-0 flex-col items-center justify-center gap-1 rounded-xl bg-gradient-to-br ${meta.color} px-2 py-4 text-white shadow-lg transition active:scale-95`}
              >
                <span className="text-2xl">{meta.icon}</span>
                <span className="text-center text-xs font-bold leading-tight">
                  {meta.label}
                </span>
                <span className="mt-1 rounded-full bg-white/20 px-2 py-0.5 text-[10px] font-bold">
                  + NEW
                </span>
              </Link>

              {/* RIGHT: only this type's history */}
              <div className="min-w-0 flex-1">
                <p className="mb-1 text-[11px] font-bold uppercase tracking-wider text-steel-500">
                  {meta.label} history ({list.length})
                </p>

                {list.length === 0 && (
                  <p className="py-3 text-xs text-steel-400">
                    No {meta.label} yet.
                  </p>
                )}

                {list.slice(0, 3).map((d) => (
                  <div
                    key={d.id}
                    className="flex items-center justify-between gap-1 border-b border-steel-100 py-1.5 last:border-0"
                  >
                    <Link
                      to={`${meta.path}/${d.id}`}
                      className="min-w-0 flex-1"
                    >
                      <p className="truncate text-xs font-semibold text-steel-800">
                        #{d.docNo} — {d.client?.name || "No client"}
                      </p>
                      <p className="text-[10px] text-steel-400">{d.date}</p>
                    </Link>
                    <button
                      onClick={() => remove(d.id)}
                      className="p-1 text-steel-300 hover:text-red-500"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        fill="none"
                        className="h-3.5 w-3.5"
                      >
                        <path
                          d="M6 6l12 12M18 6L6 18"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </button>
                  </div>
                ))}

                {list.length > 0 && (
                  <Link
                    to={`/history?type=${key}`}
                    className="mt-1 inline-block text-[11px] font-semibold text-steel-500 underline"
                  >
                    View all {meta.label} history ({list.length}) →
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-6 flex justify-center px-4">
        <Link
          to="/history"
          className="text-xs font-semibold text-steel-500 underline"
        >
          View all documents
        </Link>
      </div>

      <div className="mt-4 px-4">
        <Link to="/settings" className="btn-secondary w-full">
          ⚙️ Company Settings (name, GST, bank details, logo)
        </Link>
      </div>
    </div>
  );
}
