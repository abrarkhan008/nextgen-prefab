import { supabase } from "../lib/supabase";
import { getCompany, saveCompany, defaultCompany } from "./company";

const KEY = "ngpf_documents";
const PUSH_KEY = "ngpf_pending_push"; // saved on phone, not yet sent to Supabase
const DEL_KEY = "ngpf_pending_delete"; // deleted on phone, not yet sent
const SYNCED_KEY = "ngpf_first_sync_done";
const TABLE = "documents";

/* ---------------- small helpers ---------------- */

function readLocal() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
function writeLocal(list) {
  localStorage.setItem(KEY, JSON.stringify(list));
}
function getList(k) {
  try {
    return JSON.parse(localStorage.getItem(k)) || [];
  } catch {
    return [];
  }
}
function setList(k, v) {
  localStorage.setItem(k, JSON.stringify(v));
}
function addTo(k, id) {
  const l = getList(k);
  if (!l.includes(id)) setList(k, [...l, id]);
}
function removeFrom(k, id) {
  setList(
    k,
    getList(k).filter((x) => x !== id),
  );
}
function isNewer(a, b) {
  return new Date(a?.updatedAt || 0) > new Date(b?.updatedAt || 0);
}
// tells Home / History pages to reload their list
function notify() {
  window.dispatchEvent(new Event("ngpf-docs-changed"));
}

/* ---------------- same functions as before ---------------- */

export function getAllDocuments() {
  return readLocal();
}

export function getDocumentsByType(type) {
  return getAllDocuments().filter((d) => d.type === type);
}

export function getDocument(id) {
  return getAllDocuments().find((d) => d.id === id) || null;
}

export function saveDocument(doc) {
  const all = readLocal();
  const idx = all.findIndex((d) => d.id === doc.id);
  const updated = { ...doc, updatedAt: new Date().toISOString() };
  if (idx >= 0) all[idx] = updated;
  else all.unshift(updated);
  writeLocal(all);

  // send to Supabase
  addTo(PUSH_KEY, doc.id);
  removeFrom(DEL_KEY, doc.id);
  schedulePush(doc.id);
  return updated;
}

export function deleteDocument(id) {
  writeLocal(readLocal().filter((d) => d.id !== id));
  removeFrom(PUSH_KEY, id);
  addTo(DEL_KEY, id);
  pushDelete(id).catch(() => {});
}

/** Returns next running number for a doc type, e.g. next DC No, next Invoice No */
export function getNextNumber(type) {
  const docs = getDocumentsByType(type);
  const nums = docs
    .map((d) => parseInt((d.docNo || "").replace(/\D/g, ""), 10))
    .filter((n) => !isNaN(n));
  const max = nums.length ? Math.max(...nums) : 0;
  return String(max + 1);
}

export function newId() {
  return `doc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

/* ---------------- Supabase sync ---------------- */

const timers = {};
function schedulePush(id) {
  clearTimeout(timers[id]);
  // wait a little so typing does not send 100 requests
  timers[id] = setTimeout(() => pushOne(id).catch(() => {}), 800);
}

async function pushOne(id) {
  const doc = readLocal().find((d) => d.id === id);
  if (!doc) {
    removeFrom(PUSH_KEY, id);
    return;
  }
  const { error } = await supabase.from(TABLE).upsert({
    id: doc.id,
    type: doc.type,
    data: doc,
    updated_at: doc.updatedAt || new Date().toISOString(),
  });
  if (!error) removeFrom(PUSH_KEY, id);
}

async function pushDelete(id) {
  const { error } = await supabase.from(TABLE).delete().eq("id", id);
  if (!error) removeFrom(DEL_KEY, id);
}

// send everything that failed earlier (for example when offline)
async function flushPending() {
  for (const id of getList(PUSH_KEY)) await pushOne(id).catch(() => {});
  for (const id of getList(DEL_KEY)) await pushDelete(id).catch(() => {});
}

// download everything from Supabase and merge with the phone
async function pullAll() {
  const { data: rows, error } = await supabase.from(TABLE).select("id, data");
  if (error || !rows) return;

  const deleting = getList(DEL_KEY);
  const map = new Map(readLocal().map((d) => [d.id, d]));
  const remoteIds = new Set();

  for (const r of rows) {
    remoteIds.add(r.id);
    if (deleting.includes(r.id)) continue;
    const local = map.get(r.id);
    if (!local || isNewer(r.data, local)) map.set(r.id, r.data);
    else if (isNewer(local, r.data)) addTo(PUSH_KEY, r.id);
  }

  // deleted on another phone -> remove here too
  const pushing = getList(PUSH_KEY);
  for (const id of [...map.keys()]) {
    if (!remoteIds.has(id) && !pushing.includes(id)) map.delete(id);
  }

  const merged = [...map.values()].sort(
    (a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0),
  );
  writeLocal(merged);
  notify();
  flushPending().catch(() => {});
  pullCompany().catch(() => {});
}

let started = false;
export async function startSync() {
  if (started) return;
  started = true;

  // first time on this phone: upload all old documents
  if (!localStorage.getItem(SYNCED_KEY)) {
    setList(
      PUSH_KEY,
      readLocal().map((d) => d.id),
    );
    localStorage.setItem(SYNCED_KEY, "1");
  }

  try {
    await flushPending();
    await pullAll();
  } catch (e) {
    console.warn("Sync failed (maybe offline):", e);
  }
  listenCompany();
  // live updates from other phones
  supabase
    .channel("documents-changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: TABLE },
      (payload) => {
        if (payload.eventType === "DELETE") {
          const id = payload.old?.id;
          writeLocal(readLocal().filter((d) => d.id !== id));
          notify();
          return;
        }
        const remote = payload.new?.data;
        if (!remote) return;
        const local = readLocal().find((d) => d.id === remote.id);
        if (local && !isNewer(remote, local)) return;
        writeLocal([remote, ...readLocal().filter((d) => d.id !== remote.id)]);
        notify();
      },
    )
    .subscribe();

  // sync again when internet comes back or app is opened again
  window.addEventListener("online", () => pullAll().catch(() => {}));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") pullAll().catch(() => {});
  });
}
/* ---------------- Company settings sync ---------------- */

const SET_TABLE = "app_settings";
const SET_ID = "company";
const SET_TS = "ngpf_settings_ts";
const SET_PENDING = "ngpf_settings_pending";

// call this from the Settings page after saving
export async function pushCompany(company) {
  const ts = new Date().toISOString();
  localStorage.setItem(SET_TS, ts);
  localStorage.setItem(SET_PENDING, "1");

  // do not upload the default big images, only upload if you changed them
  const slim = { ...company };
  if (slim.logoDataUrl === defaultCompany.logoDataUrl) delete slim.logoDataUrl;
  if (slim.signatureDataUrl === defaultCompany.signatureDataUrl)
    delete slim.signatureDataUrl;

  try {
    const { error } = await supabase
      .from(SET_TABLE)
      .upsert({ id: SET_ID, data: slim, updated_at: ts });
    if (!error) localStorage.removeItem(SET_PENDING);
  } catch {
    // offline: will retry later
  }
}

async function pullCompany() {
  const { data, error } = await supabase
    .from(SET_TABLE)
    .select("data, updated_at")
    .eq("id", SET_ID)
    .maybeSingle();
  if (error) return;

  // this phone has a change that was not sent yet
  if (localStorage.getItem(SET_PENDING)) {
    await pushCompany(getCompany());
    return;
  }
  // nothing in Supabase yet: upload this phone's settings
  if (!data) {
    await pushCompany(getCompany());
    return;
  }
  // Supabase has newer settings: use them on this phone
  const localTs = localStorage.getItem(SET_TS) || "";
  if (!localTs || new Date(data.updated_at) > new Date(localTs)) {
    saveCompany(data.data);
    localStorage.setItem(SET_TS, data.updated_at);
    notify();
  }
}

function listenCompany() {
  supabase
    .channel("settings-changes")
    .on(
      "postgres_changes",
      { event: "*", schema: "public", table: SET_TABLE },
      (payload) => {
        const row = payload.new;
        if (!row?.data) return;
        const localTs = localStorage.getItem(SET_TS) || "";
        if (localTs && new Date(row.updated_at) <= new Date(localTs)) return;
        saveCompany(row.data);
        localStorage.setItem(SET_TS, row.updated_at);
        notify();
      },
    )
    .subscribe();
}
