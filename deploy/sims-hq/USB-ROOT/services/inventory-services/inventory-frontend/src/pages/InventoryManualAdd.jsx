// services/inventory-services/inventory-frontend/src/pages/InventoryManualAdd.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, Plus, XCircle, CheckCircle2, Trash2 } from "lucide-react";
import {
  listProducts, getProduct, listVariants, mediaURL,
  listLocations as listInvLocations,
  getBreadcrumbs,
  createManualAdd,
  ensureOpeningExists as apiEnsureOpeningExists,
} from "../api.js";

/* ---------------- helpers ---------------- */
const pickArr = (r) =>
  Array.isArray(r) ? r :
  r?.data ?? r?.rows ?? r?.items ?? r?.results ?? [];

const round0 = (n) => Math.max(0, Math.floor(Number(n || 0))); // (kept for legacy uses elsewhere)

// decimal-safe qty (3dp)
const qty = (v) => {
  const only = String(v ?? '')
    .replace(/[^\d.]/g, '')
    .replace(/(\..*?)\..*/g, '$1');
  const n = parseFloat(only);
  return Number.isFinite(n) ? Math.max(0, Number(n.toFixed(3))) : 0;
};
const absImage = (src) => {
  if (!src || typeof src !== "string") return "";
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith("/product/media/")) {
    const key = src.slice("/product/media/".length);
    try { return mediaURL(decodeURIComponent(key)); } catch { return mediaURL(key); }
  }
  return mediaURL(src);
};

const uuid = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID)
    ? crypto.randomUUID()
    : ("idemp_" + Math.random().toString(36).slice(2) + Date.now());

const newSplitRow = () => ({
  _id: uuid(),
  location_id: null,
  floor: "",
  zone: "",
  rack: "",
  shelf: "",
  qty: "",
  status: "NORMAL",
});


/* ---------------- constants ---------------- */
const STATUS_OPTIONS = [
  { value: "NORMAL",  label: "Normal (sellable)" },
  { value: "DAMAGED", label: "Damaged" },
  { value: "DEAD",    label: "Dead" },        // add back
  // remove "REJECTED"
];

/* ---------------- styles ---------------- */
const S = {
  page: { padding: 16, fontFamily: `Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial`, color: "#111827", height: "100%", display: "grid", gridTemplateRows: "1fr" },

  grid: { display: "grid", gridTemplateColumns: "1fr", gap: 14, overflow: "auto" },

  card: { border: "1px solid #E6E9EE", borderRadius: 12, background: "#fff" },
  cardHead: { padding: 14, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 10, fontSize: 16, fontWeight: 800 },
  cardBody: { padding: 14 },

  small: { fontSize: 13, color: "#6B7280" },      // ↑ slightly larger
 labelL: { fontSize: 16, fontWeight: 800, color: "#374151" },

input: { width: "100%", padding: "14px 14px", borderRadius: 10, border: "1px solid #E6E9EE", background: "#fff", fontSize: 18 },
textarea: { width: "100%", minHeight: 140, padding: "14px 14px", borderRadius: 10, border: "1px solid #E6E9EE", background: "#fff", fontFamily: "inherit", fontSize: 18, resize: "vertical" },
select: { width: "100%", padding: "12px 12px", borderRadius: 10, border: "1px solid #E6E9EE", background: "#fff", fontSize: 16 },
  btn: { padding: "10px 14px", borderRadius: 10, border: "1px solid #E6E9EE", background: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 800, height: 40 },
  btnSm: { padding: "8px 12px", borderRadius: 10, border: "1px solid #E6E9EE", background: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 800, height: 36 },
  btnPrimary: { padding: "12px 16px", borderRadius: 12, border: "none", background: "#5B21B6", color: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 10, fontWeight: 900, height: 46, fontSize: 16 },

// Square primary CTA (no shine)
btnPinkLg: {
  padding: "12px 16px",
  borderRadius: 10,
  border: "1px solid #E6E9EE",
  background: "#8B5CF6",
  color: "#fff",
  cursor: "pointer",
  display: "inline-flex",
  alignItems: "center",
  gap: 10,
  fontWeight: 900,
  fontSize: 16,
},

  // picker modal
  pickerMask: { position: "fixed", inset: 0, background: "rgba(17,24,39,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 },
  modal: { width: 960, maxWidth: "95vw", maxHeight: "80vh", overflow: "auto", background: "#fff", borderRadius: 12, border: "1px solid #E6E9EE", boxShadow: "0 10px 30px rgba(2,6,23,0.15)" },

  // table
  headRow: { display: "grid", gridTemplateColumns: "64px 1fr 1fr 1fr 1fr 220px 160px 60px", gap: 10, background: "#F3F4F6", padding: "10px 12px", border: "1px solid #E6E9EE", borderRadius: 10, fontWeight: 800, fontSize: 14 },
  dataRow: { display: "grid", gridTemplateColumns: "64px 1fr 1fr 1fr 1fr 220px 160px 60px", gap: 10, padding: "10px 0", alignItems: "center", borderBottom: "1px solid #F3F4F6" },

  // hero (when nothing is selected)
  hero: { display: "grid", placeItems: "center", minHeight: "48vh" },

  // Qty & Reason modal
  miniMask: { position: "fixed", inset: 0, background: "rgba(17,24,39,0.40)", display: "grid", placeItems: "center", zIndex: 1100 },
  miniCard: { width: "min(520px, 94vw)", background: "#fff", border: "1px solid #E6E9EE", borderRadius: 14, boxShadow: "0 14px 40px rgba(2,6,23,.25)", overflow: "hidden", display: "grid", gridTemplateRows: "auto 1fr auto" },
  miniHead: { padding: 14, borderBottom: "1px solid #F3F4F6", fontWeight: 900 },
  miniBody: { padding: 14, display: "grid", gap: 12 },
  miniFoot: { padding: 12, borderTop: "1px solid #F3F4F6", display: "flex", gap: 10, justifyContent: "flex-end" },
};

/* ---------------- component ---------------- */
export default function InventoryManualAdd({ onClose, onCommitted }) {
  const navigate = useNavigate();

  // Product search modal
  const [itemOpen, setItemOpen] = useState(false);
  const [itemQ, setItemQ] = useState("");
  const [itemResults, setItemResults] = useState([]);
  const [itemLoading, setItemLoading] = useState(false);
  const itemDebounceRef = useRef(0);

  // Product & variant selection
  const [productDetail, setProductDetail] = useState(null);
  const [selectorProduct, setSelectorProduct] = useState(null);
  const [variantModal, setVariantModal] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState(null);

  // Qty + reason (both mandatory)
  const [note, setNote] = useState("");
  const [totalQty, setTotalQty] = useState("");

  // Splits rows (location details + qty + status)
  const [splits, setSplits] = useState([]); // { location_id, floor, zone, rack, shelf, qty, status }

  // Location Picker
  const [locPickerOpen, setLocPickerOpen] = useState(false);
  const [locPickerQ, setLocPickerQ] = useState("");
  const [locResults, setLocResults] = useState([]);
  const [locLoading, setLocLoading] = useState(false);
  const [targetRow, setTargetRow] = useState(null);

  // Two-step rack → shelf picker
  const [pickerMode, setPickerMode] = useState("RACK"); // 'RACK' | 'SHELF'
  const [selectedRack, setSelectedRack] = useState(null);

  // Idempotency
  const [idempKey, setIdempKey] = useState(uuid());

  // UI state
  const [busy, setBusy] = useState(false);

  // Qty & Reason popup
  const [qtyReasonOpen, setQtyReasonOpen] = useState(false);

  // helper to clear partial selection and reopen product search
  function resetAndReopenSearch() {
    setSelectedVariantId(null);
    setProductDetail(null);
    setSelectorProduct(null);
    setVariantModal(false);
    setTotalQty("");
    setSplits([]);
    setNote("");
    setItemOpen(true);
  }

  /* -------- Product search (debounced) -------- */
  useEffect(() => {
    if (!itemOpen) return;
    setItemLoading(true);
    const token = ++itemDebounceRef.current;
    const q = (itemQ || "").trim();

    const run = async () => {
      try {
        const res = await listProducts(q ? { q, limit: 20 } : { limit: 20 });
        if (itemDebounceRef.current !== token) return;
        setItemResults(pickArr(res) || []);
      } catch {
        if (itemDebounceRef.current !== token) return;
        setItemResults([]);
      } finally {
        if (itemDebounceRef.current === token) setItemLoading(false);
      }
    };
    const t = setTimeout(run, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [itemQ, itemOpen]);

  async function fetchProductDetail(productOrId) {
    const id =
      typeof productOrId === "object"
        ? productOrId.id ?? productOrId.product_id ?? productOrId.productId
        : productOrId;
    if (!id) return null;

    let full = null;
    try {
      full = await getProduct(`${id}?include=variants`);
    } catch {
      full = await getProduct(id);
    }
    full = full?.data ?? full;

    if (!Array.isArray(full?.variants)) {
      try {
        const vr = await listVariants(id);
        full = { ...(full || {}), variants: pickArr(vr) || [] };
      } catch {}
    }
    if (full) {
      full.image_url = absImage(full.image_url || full.thumbnail || full.image_key);
      if (Array.isArray(full.variants)) {
        full.variants = full.variants.map((v) => ({
          ...v,
          image_url: absImage(v.image_url || v.image_key),
        }));
      }
    }
    setProductDetail(full);
    return full;
  }

  async function chooseProduct(p) {
    setSelectorProduct(p);
    await fetchProductDetail(p.id);
    setSelectedVariantId(null);
    setVariantModal(true);
  }

  /* -------- totals and validation -------- */
 const totalQtyNum = qty(totalQty);
const sumSplits = useMemo(
  () => splits.reduce((s, r) => s + qty(r.qty), 0),
  [splits]
);
const remaining = Math.max(0, Number((totalQtyNum - sumSplits).toFixed(3)));
 const canCommit = Boolean(
  selectorProduct &&
  selectedVariantId != null &&
  totalQtyNum > 0 &&
  Math.abs(totalQtyNum - sumSplits) < 0.0005 &&
  splits.length > 0 &&
  splits.every((r) => r.location_id != null && qty(r.qty) > 0) &&
  String(note || "").trim().length > 0
);
  /* -------- split helpers -------- */
function addSplitRow() {
  setSplits((rows) => {
    const arr = [...rows, newSplitRow()];
    setTargetRow(arr.length - 1);
    return arr;
  });
  setSelectedRack(null);
  setPickerMode("RACK");
  setLocPickerOpen(true);
}

function handleCancel() {
  if (typeof onClose === "function") onClose();
  else navigate(-1);
}

  function removeSplit(i) {
    setSplits((rows) => rows.filter((_, idx) => idx !== i));
  }

function equalize() {
  if (splits.length < 2) return;
  const T = totalQtyNum;
  if (!T) return;
  const m = splits.length;
  const share = Number((T / m).toFixed(3));
  let used = 0;
  const next = splits.map((r, i) => {
    const q = (i === m - 1) ? Number((T - used).toFixed(3)) : share;
    used = Number((used + q).toFixed(3));
    return { ...r, qty: String(q) };
  });
  setSplits(next);
}
function onQtyChange(i, val) {
  const onlyNum = String(val ?? '')
    .replace(/[^\d.]/g, '')
    .replace(/(\..*?)\..*/g, '$1'); // keep only first dot
  setSplits((rows) => rows.map((r, idx) => (idx === i ? { ...r, qty: onlyNum } : r)));
}
  function chooseRack(rack) {
    setSelectedRack(rack);
    setLocPickerQ("");
    setPickerMode("SHELF");
  }

  /* -------- Location Picker (search shelves) -------- */
  useEffect(() => {
    if (!locPickerOpen) return;
    let cancelled = false;
    const run = async () => {
      setLocLoading(true);
      try {
        const params =
          pickerMode === "RACK"
            ? { type: "RACK", q: locPickerQ, active: "true", limit: 50 }
            : {
                type: "SHELF",
                parent_id: selectedRack?.id,
                q: locPickerQ,
                active: "true",
                limit: 100,
              };
        const res = await listInvLocations(params);
        const arr = pickArr(res) || [];
        if (!cancelled) setLocResults(arr);
      } catch {
        if (!cancelled) setLocResults([]);
      } finally {
        if (!cancelled) setLocLoading(false);
      }
    };
    const t = setTimeout(run, 200);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [locPickerQ, locPickerOpen, pickerMode, selectedRack]);

  async function chooseShelfForRow(rowIndex, shelf) {
    try {
      const bcRes = await getBreadcrumbs(shelf.id);
      const bc = pickArr(bcRes) || [];
      const find = (type) => bc.find((x) => String(x.type).toUpperCase() === type);
      const floor = find("FLOOR")?.name || "";
      const zone = find("ZONE")?.name || "";
      const rack = find("RACK")?.name || "";
      const shelfName = find("SHELF")?.name || shelf.name || "";
setSplits((rows) => {
  const next = [...rows];
  const existing = next[rowIndex] || newSplitRow();
  next[rowIndex] = {
    ...existing,                         // keep stable _id
    location_id: shelf.id,
    floor,
    zone,
    rack,
    shelf: shelfName,
    qty: existing.qty || "",
    status: existing.status || "NORMAL",
  };
  return next;
});
      setLocPickerOpen(false);
    } catch {
      alert("Could not read location path. Try another shelf.");
    }
  }

  /* -------- ensure opening done (gate Manual Add) -------- */
  async function ensureOpeningExists(productId, variantId) {
    try {
      const ok = await apiEnsureOpeningExists(productId, variantId);
      return !!ok;
    } catch {
      return false;
    }
  }

  /* -------- commit -------- */
  async function doCommit() {
    if (!canCommit) {
      alert(
        "Fill all details. Remaining must be 0; each row needs a shelf & qty > 0; and Reason is required."
      );
      return;
    }

    // HARD GATE: variant must already have Opening Stock committed
    const exists = await ensureOpeningExists(
      selectorProduct.id,
      selectedVariantId ?? null
    );
    if (!exists) {
      alert(
        "Opening Stock is not done for this product/variant. Please do Opening first in Put-Away > Opening Stock."
      );
      resetAndReopenSearch();
      return;
    }

    const payload = {
  idempotency_key: idempKey,
  note: String(note || "").trim(),   // <— add this (top-level)
  entries: splits.map((r) => ({
    product_id: selectorProduct.id,
    variant_id: selectedVariantId ?? null,
    to_location_id: r.location_id,
    qty_nos: qty(r.qty),
    status: r.status || "NORMAL",
    reason_code: "ADJUST",
  })),
};

    setBusy(true);
    try {
      const r = await createManualAdd(payload);
      if (!r?.ok) throw new Error(r?.error || r?.message || "Manual Add failed");
           alert(`Manual Add committed${r.batch_id ? ` (batch #${r.batch_id})` : ""}.`);
      // soft-close + let parent refresh
      if (typeof onCommitted === "function") {
        onCommitted();
      } else if (typeof onClose === "function") {
        onClose();
      } else {
        navigate(-1); // fallback: just go back, no full reload
      }
    } catch (e) {
      const msg = e?.message || "Failed to commit Manual Add";
      if (/opening stock.*not.*done/i.test(msg)) {
        alert(
          "Opening Stock is not done for this product/variant. Please do Opening first."
        );
        resetAndReopenSearch();
        return;
      }
      alert(msg);
    } finally {
      setBusy(false);
    }
  }

  function resetAll() {
    setSelectorProduct(null);
    setProductDetail(null);
    setSelectedVariantId(null);
    setVariantModal(false);
    setTotalQty("");
    setSplits([]);
    setNote("");
    setIdempKey(uuid());
  }

  /* -------- UI Blocks -------- */

  const ProductCard = () => {
    const v = (productDetail?.variants || []).find(
      (x) => Number(x.id) === Number(selectedVariantId)
    );
    const thumb = absImage(
      v?.image_url || selectorProduct?.image_url || productDetail?.image_url
    );

    return (
      <div style={S.card}>
      <div style={S.cardHead}>
  <span>Select Product</span>
  <div style={{ flex: 1 }} />

  <button
    style={S.btnPinkLg}
    onClick={() => setItemOpen(true)}
    title={selectedVariantId != null ? "Change Product" : "Find Product"}
  >
    <Search size={18} />
    {selectedVariantId != null ? "Change Product" : "Find Product"}
  </button>

  <button
    style={{ ...S.btn, marginLeft: 8 }}
    onClick={handleCancel}
    title="Cancel and close"
  >
    <XCircle size={16} /> Cancel
  </button>
</div>


        {/* No product selected → hero CTA */}
       {!selectorProduct ? (
  <div style={{ ...S.cardBody, ...S.hero, color: "#6B7280" }}>
    Select a product to begin.
  </div>
) : (
      <div
  style={{
    ...S.cardBody,
    display: "grid",
    gridTemplateColumns: "480px 1fr 520px",
    gap: 14,
    alignItems: "start",
  }}
>
  {/* Thumb */}
  <div>
    {thumb ? (
      <img
  src={thumb}
  alt=""
  style={{
    width: 480,
    height: 360,
    objectFit: "cover",
    borderRadius: 10,
    border: "1px solid #E6E9EE",
  }}
/>
    ) : null}
  </div>

  {/* Title + Variant */}
  <div>
    <div style={{ fontWeight: 900, fontSize: 32 }}>
      {selectorProduct.name || selectorProduct.title || "Product"}
    </div>
    <div style={{ ...S.small, marginTop: 4 }}>
      SKU: {selectorProduct.sku || selectorProduct.barcode || "—"}
    </div>
    <div style={{ marginTop: 10, display: "flex", gap: 10, alignItems: "center" }}>
      <span style={S.small}>
        <strong>Variant:</strong>{" "}
        {v ? v.colour || v.color || v.description || `#${v.id}` : "—"}
      </span>
      <button style={S.btnSm} onClick={() => setVariantModal(true)}>
        Choose Variant
      </button>
    </div>

    {selectedVariantId == null && (
      <div style={{ ...S.small, marginTop: 10 }}>
        Choose a variant to enter Quantity & Reason.
      </div>
    )}
  </div>

  {/* Qty & Reason (visible only when a variant is chosen) */}
  {selectedVariantId != null && (
    <div style={{ display: "grid", gap: 10 }}>
      <label>
        <div style={S.labelL}>Total Qty (NOS)</div>
        <input
  type="number"
  min="0"
  step="0.001"
  value={totalQty}
  onChange={(e) => setTotalQty(e.target.value)}
  placeholder="Enter total quantity"
  onKeyDown={(e) => e.stopPropagation()}
  style={S.input}
/>
      </label>

      <div style={{ ...S.small, textAlign: "right" }}>
        Remaining to allocate:{" "}
        <strong style={{ color: remaining === 0 ? "#065F46" : "#B91C1C" }}>
  {remaining}
</strong>
      </div>

      <label>
        <div style={S.labelL}>Reason (required)</div>
<input
  style={S.input}
  placeholder="Short reason"
  value={note}
  onChange={(e) => setNote(e.target.value)}
  onKeyDown={(e) => e.stopPropagation()}
/>
      </label>
    </div>
  )}
</div>
        )}
      </div>
    );
  };

  const SplitsCard = () => {
    if (!selectorProduct || selectedVariantId == null) return null;
    return (
      <div style={S.card}>
        <div style={S.cardHead}>
          <strong>Distribute to Locations</strong>
          <div style={{ flex: 1 }} />
          {splits.length > 1 && (
            <button style={S.btnSm} onClick={equalize} disabled={totalQtyNum === 0}>
              Auto Split Equally
            </button>
          )}
          <button style={S.btnSm} onClick={addSplitRow}>
            <Plus size={16} /> Add Row
          </button>
        </div>

        <div style={{ padding: 12 }}>
          <div style={S.headRow}>
            <div>SNo</div>
            <div>Floor</div>
            <div>Zone</div>
            <div>Rack</div>
            <div>Shelf</div>
            <div>Status</div>
            <div style={{ textAlign: "right" }}>Qty (NOS)</div>
            <div></div>
          </div>

          <div
            style={{
              border: "1px solid #F3F4F6",
              borderTop: "none",
              borderRadius: "0 0 10px 10px",
            }}
          >
            {splits.map((r, i) => (
              <div key={r._id || i} style={S.dataRow}>
                <div>{i + 1}</div>
                <div>{r.floor || "-"}</div>
                <div>{r.zone || "-"}</div>
                <div>{r.rack || "-"}</div>
                <div>
                  {r.shelf ? (
                    <button
                      style={S.btnSm}
                      onClick={() => {
                        setTargetRow(i);
                        setSelectedRack(null);
                        setPickerMode("RACK");
                        setLocPickerOpen(true);
                      }}
                    >
                      {r.shelf}
                    </button>
                  ) : (
                    <button
                      style={S.btnSm}
                      onClick={() => {
                        setTargetRow(i);
                        setSelectedRack(null);
                        setPickerMode("RACK");
                        setLocPickerOpen(true);
                      }}
                    >
                      Pick shelf
                    </button>
                  )}
                </div>

                <div>
                  <select
                    style={S.select}
                    value={r.status || "NORMAL"}
                    onChange={(e) =>
                      setSplits((rows) =>
                        rows.map((row, idx) =>
                          idx === i ? { ...row, status: e.target.value } : row
                        )
                      )
                    }
                  >
                    {STATUS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
              <input
  type="number"
  min="0"
  step="0.001"
  style={{ ...S.input, textAlign: "right" }}
  value={r.qty ?? ""}
  onChange={(e) => onQtyChange(i, e.target.value)}
  onKeyDown={(e) => e.stopPropagation()}
  placeholder="0"
/>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    title="Remove row"
                    onClick={() => removeSplit(i)}
                    style={{ ...S.btnSm, justifyContent: "center", width: 44 }}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
            ))}

            {splits.length === 0 && (
              <div style={{ padding: 14, textAlign: "center", color: "#6B7280" }}>
                Click <strong>Add Row</strong> to choose a shelf and quantity.
              </div>
            )}
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              marginTop: 12,
            }}
          >
            <div style={S.small}>
              Remaining:{" "}
              <strong style={{ color: remaining === 0 ? "#065F46" : "#B91C1C" }}>
                {remaining}
              </strong>{" "}
              • Idempotency Key:{" "}
              <span style={{ fontFamily: "monospace" }}>{idempKey}</span>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
  <button style={S.btn} onClick={handleCancel}>
    <XCircle size={16} /> Cancel
  </button>
  <button style={S.btn} onClick={resetAll}>
    <XCircle size={16} /> Reset
  </button>
  <button
    style={{ ...S.btnPrimary, opacity: canCommit ? 1 : 0.7 }}
    disabled={!canCommit || busy}
    onClick={doCommit}
  >
    <CheckCircle2 size={18} /> {busy ? "Saving…" : "Commit Manual Add"}
  </button>
</div>
          </div>
        </div>
      </div>
    );
  };

  /* -------- Product picker -------- */
  const ProductPicker = () => {
    if (!itemOpen) return null;
    return (
      <div style={S.pickerMask}>
        <div style={S.modal}>
          <div
            style={{
              padding: 12,
              borderBottom: "1px solid #F3F4F6",
              display: "flex",
              gap: 10,
              alignItems: "center",
            }}
          >
            <Search size={16} />
            <input
              autoFocus
              placeholder="Search product / SKU / barcode…"
              value={itemQ}
              onChange={(e) => setItemQ(e.target.value)}
              style={S.input}
            />
            <div style={{ flex: 1 }} />
            <button style={S.btn} onClick={() => setItemOpen(false)}>
              <XCircle size={16} /> Close
            </button>
          </div>

          <div style={{ maxHeight: "60vh", overflow: "auto", padding: 12 }}>
            {itemLoading && (
              <div style={{ padding: 12, color: "#6B7280" }}>Loading…</div>
            )}

            {!itemLoading &&
              itemResults.map((p) => {
                const sku = p.sku || p.barcode || p.shortcut_code || "—";
                const hsn = p.hsn || p.hsn_code || p.hsn_sac || "—";
                const thumb = absImage(p.image_url || p.thumbnail || p.image_key);
                return (
                  <div
                    key={p.id}
                    style={{
                      border: "1px solid #E6E9EE",
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 10,
                      display: "grid",
                      gridTemplateColumns: "80px 1fr 160px 120px auto",
                      gap: 12,
                      alignItems: "center",
                    }}
                  >
                    <div>
                      {thumb ? (
                        <img
                          src={thumb}
                          alt=""
                          style={{
                            width: 80,
                            height: 60,
                            objectFit: "cover",
                            borderRadius: 8,
                          }}
                        />
                      ) : null}
                    </div>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: 16 }}>
                        {p.name || p.title || "Untitled"}
                      </div>
                      <div style={S.small}>SKU: {sku}</div>
                    </div>
                    <div style={{ fontSize: 14 }}>
                      HSN: <strong>{hsn}</strong>
                    </div>
                    <div />
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <button
                        style={S.btn}
                        onClick={() => {
                          chooseProduct(p);
                          setItemOpen(false);
                        }}
                      >
                        <Plus size={16} /> Select
                      </button>
                    </div>
                  </div>
                );
              })}

            {!itemLoading && itemResults.length === 0 && (
              <div style={{ padding: 12, color: "#6B7280" }}>No products found.</div>
            )}
          </div>
        </div>
      </div>
    );
  };

  /* -------- Variant picker (must be already opened) -------- */
  const VariantPicker = () => {
    if (!variantModal || !productDetail) return null;

   const onPick = async (v) => {
  const ok = await ensureOpeningExists(productDetail.id, v.id);
  if (!ok) {
    alert("Opening Stock is not done for this variant. Please complete Opening first.");
    resetAndReopenSearch();
    return;
  }
  setSelectedVariantId(v.id);
  setVariantModal(false);
  setTotalQty("");
  setSplits([]);
  setNote("");
  // No popup anymore — fields stay inline on the page
};

    return (
      <div style={S.pickerMask}>
        <div style={{ ...S.modal, width: 720 }}>
          <div
            style={{
              padding: 12,
              borderBottom: "1px solid #F3F4F6",
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            <strong>Choose Variant</strong>
            <div style={{ flex: 1 }} />
            <button style={S.btn} onClick={() => setVariantModal(false)}>
              <XCircle size={16} /> Close
            </button>
          </div>
          <div style={{ padding: 12 }}>
            {(productDetail.variants || []).map((v) => (
              <div
                key={v.id}
                style={{
                  padding: 10,
                  border: "1px solid #EEE",
                  borderRadius: 10,
                  marginBottom: 10,
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 800 }}>
                    {v.colour || v.color || v.description || `Variant ${v.id}`}
                  </div>
                  {v.description ? (
                    <div style={{ fontSize: 13, color: "#6B7280" }}>
                      {v.description}
                    </div>
                  ) : null}
                </div>
                <div style={{ minWidth: 120, textAlign: "right" }}>
                  {v.image_url ? (
                    <img
                      src={absImage(v.image_url)}
                      alt="variant"
                      style={{
                        width: 90,
                        height: 70,
                        objectFit: "cover",
                        borderRadius: 8,
                        marginBottom: 6,
                      }}
                      onError={(e) => {
                        e.currentTarget.style.display = "none";
                      }}
                    />
                  ) : null}
                  <div style={{ marginTop: 6 }}>
                    <button style={S.btn} onClick={() => onPick(v)}>
                      Select
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {(productDetail.variants || []).length === 0 && (
              <div style={{ color: "#6B7280" }}>
                This product has no variants. Manual Add requires choosing a variant.
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  /* -------- Qty & Reason popup -------- */
  const QtyReasonModal = () => {
    const [qTmp, setQTmp] = useState(totalQty || "");
    const [noteTmp, setNoteTmp] = useState(note || "");
    const [err, setErr] = useState("");

    if (!qtyReasonOpen) return null;
    return (
      <div style={S.miniMask} onMouseDown={() => setQtyReasonOpen(false)}>
        <div style={S.miniCard} onMouseDown={(e) => e.stopPropagation()}>
          <div style={S.miniHead}>Enter Quantity & Reason</div>
          <div style={S.miniBody}>
            <label>
              <div style={S.labelL}>Total Qty (NOS)</div>
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                value={qTmp}
                onChange={(e) => setQTmp(e.target.value.replace(/\D+/g, ""))}
                placeholder="Enter total quantity"
                style={S.input}
                autoFocus
              />
            </label>
            <label>
              <div style={S.labelL}>Reason (required)</div>
              <textarea
                style={S.textarea}
                placeholder="Explain why this Manual Add is needed"
                value={noteTmp}
                onChange={(e) => setNoteTmp(e.target.value)}
                maxLength={500}
              />
            </label>
            {err && <div style={{ color: "#B91C1C" }}>{err}</div>}
          </div>
          <div style={S.miniFoot}>
            <button style={S.btn} onClick={() => setQtyReasonOpen(false)}>
              Cancel
            </button>
            <button
              style={S.btnPrimary}
              onClick={() => {
                const n = round0(qTmp);
                if (!n) return setErr("Enter a quantity > 0");
                if (!String(noteTmp).trim()) return setErr("Reason is required");
                setErr("");
                setTotalQty(String(n));
                setNote(noteTmp);
                setQtyReasonOpen(false);
              }}
            >
              Save
            </button>
          </div>
        </div>
      </div>
    );
  };

  /* -------- Location picker modal -------- */
  const LocationPicker = () => {
    if (!locPickerOpen) return null;
    return (
      <div style={S.pickerMask}>
        <div style={S.modal}>
          <div
            style={{
              padding: 12,
              borderBottom: "1px solid #F3F4F6",
              display: "flex",
              gap: 10,
              alignItems: "center",
            }}
          >
            <Search size={16} />
            <input
              autoFocus
              placeholder={
                pickerMode === "RACK"
                  ? "Search rack code/name…"
                  : "Search shelves in this rack…"
              }
              value={locPickerQ}
              onChange={(e) => setLocPickerQ(e.target.value)}
              style={S.input}
            />
            <div style={{ flex: 1 }} />
            {pickerMode === "SHELF" && (
              <button
                style={S.btn}
                onClick={() => {
                  setPickerMode("RACK");
                  setSelectedRack(null);
                  setLocPickerQ("");
                }}
              >
                ← Change Rack
              </button>
            )}
            <button style={S.btn} onClick={() => setLocPickerOpen(false)}>
              <XCircle size={16} /> Close
            </button>
          </div>

          <div style={{ maxHeight: "60vh", overflow: "auto", padding: 12 }}>
            {locLoading && (
              <div style={{ padding: 12, color: "#6B7280" }}>Loading…</div>
            )}

            {!locLoading &&
              pickerMode === "RACK" &&
              locResults.map((R) => (
                <div
                  key={R.id}
                  style={{
                    border: "1px solid #E6E9EE",
                    borderRadius: 10,
                    padding: 10,
                    marginBottom: 10,
                    display: "grid",
                    gridTemplateColumns: "1fr auto",
                    gap: 10,
                    alignItems: "center",
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 800 }}>{R.name || "Rack"}</div>
                    <div style={S.small}>Code: {R.full_code || "—"}</div>
                  </div>
                  <div>
                    <button style={S.btn} onClick={() => chooseRack(R)}>
                      Choose rack
                    </button>
                  </div>
                </div>
              ))}

            {!locLoading && pickerMode === "SHELF" && (
              <>
                <div style={{ padding: "4px 0 10px", color: "#374151" }}>
                  <strong>Rack:</strong>{" "}
                  {selectedRack?.name || selectedRack?.full_code || "—"}
                </div>
                {locResults.map((L) => (
                  <div
                    key={L.id}
                    style={{
                      border: "1px solid #E6E9EE",
                      borderRadius: 10,
                      padding: 10,
                      marginBottom: 10,
                      display: "grid",
                      gridTemplateColumns: "1fr auto",
                      gap: 10,
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800 }}>{L.name || "Shelf"}</div>
                      <div style={S.small}>Code: {L.full_code || "—"}</div>
                    </div>
                    <div>
                      <button
                        style={S.btn}
                        onClick={() => chooseShelfForRow(targetRow, L)}
                      >
                        Use this shelf
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}

            {!locLoading && locResults.length === 0 && (
              <div style={{ padding: 12, color: "#6B7280" }}>
                {pickerMode === "RACK"
                  ? "No racks found."
                  : "No shelves in this rack."}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  /* -------- Render -------- */
  return (
    <div style={S.page}>
      <div style={S.grid}>
        <ProductCard />
        <SplitsCard />
      </div>

      {/* pickers & modals */}
      <ProductPicker />
      <VariantPicker />
      <LocationPicker />
    </div>
  );
}