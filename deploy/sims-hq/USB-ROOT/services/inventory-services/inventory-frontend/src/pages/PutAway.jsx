// src/pages/PutAway.jsx
 import React, { useEffect, useMemo, useRef, useState, Suspense } from "react";

import { useNavigate } from "react-router-dom";
import {
  Search, Plus, XCircle, CheckCircle2, ArrowLeft, Settings, Trash2
} from "lucide-react";
 import {
    listProducts, getProduct, listVariants, mediaURL,
   listLocations as listInvLocations,
   getBreadcrumbs,
   commitPutawayOpening,
   checkOpeningExists as apiCheckOpeningExists,
 } from "../api.js";
// Helper to check if opening stock exists (goes via API gateway path)
async function checkVariantAlreadyOpened(productId, variantId) {
  try {
    const data = await apiCheckOpeningExists({ product_id: productId, variant_id: variantId });
    return !!data?.exists;
  } catch { return false; }
}

/* ---------------- tiny utils ---------------- */
const pickArr = (r) =>
  Array.isArray(r) ? r :
  r?.data ?? r?.rows ?? r?.items ?? r?.results ?? [];

const round0 = (n) => Math.max(0, Math.floor(Number(n || 0)));

const absImage = (src) => {
  if (!src || typeof src !== "string") return "";
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith("/product/media/")) {
    const key = src.slice("/product/media/".length);
    try { return mediaURL(decodeURIComponent(key)); } catch { return mediaURL(key); }
  }
  return mediaURL(src);
};


const PutAwayReceiving = React.lazy(() => import("./PutAwayReceiving.jsx"));
const uuid = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID)
    ? crypto.randomUUID()
    : ("idemp_" + Math.random().toString(36).slice(2) + Date.now());

/* ---------------- constants ---------------- */
const STATUS_OPTIONS = [
  { value: "NORMAL",  label: "Normal (sellable)" },
  { value: "DAMAGED", label: "Damaged" },
  { value: "REJECTED",label: "Rejected" },
  // removed DEAD
];

/* ---------------- styles ---------------- */
const S = {
  page: { padding: 16, fontFamily: `Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial`, color: "#111827" },
  top: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  titleWrap: { display: "flex", alignItems: "center", gap: 10 },
  backBtn: { display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #E6E9EE", background: "#fff", borderRadius: 8, padding: "8px 12px", cursor: "pointer" },
  title: { fontSize: 22, fontWeight: 800 },
  actions: { display: "flex", gap: 8, alignItems: "center" },
  btn: { padding: "10px 14px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, height: 40 },
  btnSm: { padding: "6px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, height: 32, fontWeight: 700 },
  btnPrimary: { padding: "10px 14px", borderRadius: 8, border: "none", background: "#5B21B6", color: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, height: 40 },
  tabs: { display: "flex", gap: 8, marginBottom: 12 },
  tab: (active)=>({ padding: "8px 12px", borderRadius: 999, border: "1px solid #E6E9EE", background: active ? "#EEF2FF" : "#fff", fontWeight: 700, cursor: "pointer" }),
  card: { border: "1px solid #E6E9EE", borderRadius: 8, background: "#fff" },
  cardHead: { padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 8 },
  cardBody: { padding: 12 },
  small: { fontSize: 12, color: "#6B7280" },
  input: { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff" },
  select: { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff" },
  grid2: { display: "grid", gridTemplateColumns: "1.2fr 1fr", gap: 12 },
  pickerMask: { position: "fixed", inset: 0, background: "rgba(17,24,39,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 },
  modal: { width: 960, maxWidth: "95vw", maxHeight: "80vh", overflow: "auto", background: "#fff", borderRadius: 10, border: "1px solid #E6E9EE", boxShadow: "0 10px 30px rgba(2,6,23,0.15)" },

  // table
  headRow: { display: "grid", gridTemplateColumns: "64px 1fr 1fr 1fr 1fr 200px 140px 60px", gap: 8, background: "#F3F4F6", padding: "8px 10px", border: "1px solid #E6E9EE", borderRadius: 8, fontWeight: 700 },
  dataRow: { display: "grid", gridTemplateColumns: "64px 1fr 1fr 1fr 1fr 200px 140px 60px", gap: 8, padding: "8px 0", alignItems: "center", borderBottom: "1px solid #F3F4F6" },
};

/* ---------------- component ---------------- */
export default function PutAway() {
  const navigate = useNavigate();

  // Tabs
  const [tab, setTab] = useState("OPENING");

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

  // Qty total for this batch
  const [totalQty, setTotalQty] = useState(""); // keep as string for better typing UX

  // Splits rows (now: location details + qty + status; no notes)
  const [splits, setSplits] = useState([]); // { location_id, floor, zone, rack, shelf, qty, status }

  // Location Picker
  const [locPickerOpen, setLocPickerOpen] = useState(false);
  const [locPickerQ, setLocPickerQ] = useState("");
  const [locResults, setLocResults] = useState([]);
  const [locLoading, setLocLoading] = useState(false);
  const [targetRow, setTargetRow] = useState(null);

  // Idempotency
  const [idempKey, setIdempKey] = useState(uuid());

  const [pickerMode, setPickerMode] = useState('RACK'); // 'RACK' | 'SHELF'
  const [selectedRack, setSelectedRack] = useState(null);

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
    const id = (typeof productOrId === "object")
      ? (productOrId.id ?? productOrId.product_id ?? productOrId.productId)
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
        full = { ...(full || {}), variants: (pickArr(vr) || []) };
      } catch {}
    }
    if (full) {
      full.image_url = absImage(full.image_url || full.thumbnail || full.image_key);
      if (Array.isArray(full.variants)) {
        full.variants = full.variants.map(v => ({ ...v, image_url: absImage(v.image_url || v.image_key) }));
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
  const totalQtyNum = round0(totalQty);
  const sumSplits = useMemo(
    () => splits.reduce((s, r) => s + round0(r.qty), 0),
    [splits]
  );
  const remaining = Math.max(0, totalQtyNum - sumSplits);

  const canCommit = Boolean(
    selectorProduct && selectedVariantId != null && totalQtyNum > 0 &&
    sumSplits === totalQtyNum &&
    splits.length > 0 &&
    splits.every(r => r.location_id != null && round0(r.qty) > 0)
  );

  /* -------- split helpers -------- */
  function addSplitRow() {
    setLocPickerQ("");
    setTargetRow(splits.length);
    setSelectedRack(null);
    setPickerMode('RACK');
    setLocPickerOpen(true);
  }

  function removeSplit(i) {
    setSplits(rows => rows.filter((_, idx) => idx !== i));
  }

  function equalize() {
    if (splits.length < 2) return;
    const T = totalQtyNum;
    if (T === 0) return;
    const m = splits.length;
    const base = Math.floor(T / m);
    let rem = T % m;
    setSplits(rows =>
      rows.map(r => ({ ...r, qty: base + (rem-- > 0 ? 1 : 0) }))
    );
  }

  function onQtyChange(i, val) {
    const onlyDigits = String(val || "").replace(/\D+/g, "");
    setSplits(rows => rows.map((r, idx) => idx === i ? { ...r, qty: onlyDigits } : r));
  }

  function chooseRack(rack) {
   setSelectedRack(rack);
   setLocPickerQ("");
   setPickerMode('SHELF');
 }



  /* -------- commit -------- */

  
  async function doCommit() {
    if (!canCommit) {
      alert("Please complete all details. Remaining must be 0 and each row must have a location and qty > 0.");
      return;
    }

    // Check for any already opened product+variant
    // Only need to check selectorProduct.id + selectedVariantId
    // But if there were multiple, check all splits (in case of future extension)
    const toCheck = splits.map(r => ({
      product_id: selectorProduct.id,
      variant_id: selectedVariantId ?? null,
    }));
    // Remove duplicates
    const seen = new Set();
    const uniqueChecks = toCheck.filter(({product_id, variant_id}) => {
      const key = `${product_id}__${variant_id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    for (const {product_id, variant_id} of uniqueChecks) {
      // eslint-disable-next-line no-await-in-loop
      const exists = await checkVariantAlreadyOpened(product_id, variant_id);
      if (exists) {
        alert("Opening stock already added. Use Adjustments page.");
        return;
      }
    }

  // payload matches your previous shape (no notes)
const payload = {
  idempotency_key: idempKey,
  entries: splits.map(r => ({
    product_id: selectorProduct.id,
    variant_id: selectedVariantId ?? null,
    to_location_id: r.location_id,
    qty_nos: round0(r.qty),
    status: r.status || "NORMAL",
  })),
};

try {
  const r = await commitPutawayOpening(payload);
  if (!r?.ok) throw new Error(r?.error || r?.message || "Commit failed");
  alert(`Opening stock committed${r.batch_id ? ` (batch #${r.batch_id})` : ""}.`);
  resetAll();
} catch (e) {
  // ⬇️ Open the Change Product modal on duplicate-opening error
  if (e?.status === 409 || /Opening stock already added/i.test(e?.message)) {
    alert("Opening stock already added. Use Adjustments page.");
    setItemOpen(true);      // open product picker
    setVariantModal(false); // ensure variant modal is closed
    return;
  }
  alert(e?.message || "Failed to commit opening stock.");
}
  }

  function resetAll() {
    setSelectorProduct(null);
    setProductDetail(null);
    setSelectedVariantId(null);
    setVariantModal(false);
    setTotalQty("");
    setSplits([]);
    setIdempKey(uuid());
  }

  /* -------- Location Picker (search shelves) -------- */
  useEffect(() => {
    if (!locPickerOpen) return;
    let cancelled = false;
    const run = async () => {
      setLocLoading(true);
      try {
          const params =
         pickerMode === 'RACK'
           ? { type: "RACK", q: locPickerQ, active: "true", limit: 50 }
           : { type: "SHELF", parent_id: selectedRack?.id, q: locPickerQ, active: "true", limit: 100 };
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
    return () => { cancelled = true; clearTimeout(t); };
  }, [locPickerQ, locPickerOpen, pickerMode, selectedRack]);

  async function chooseShelfForRow(rowIndex, shelf) {
    try {
      // pull breadcrumb to extract floor/zone/rack/shelf names
      const bcRes = await getBreadcrumbs(shelf.id);
      const bc = pickArr(bcRes) || [];
      const find = (type) => bc.find(x => String(x.type).toUpperCase() === type);
      const floor = find("FLOOR")?.name || "";
      const zone  = find("ZONE")?.name || "";
      const rack  = find("RACK")?.name || "";
      const shelfName = find("SHELF")?.name || shelf.name || "";

      setSplits(rows => {
        const next = [...rows];
        next[rowIndex] = {
          ...(next[rowIndex] || {}),
          location_id: shelf.id,
          floor, zone, rack, shelf: shelfName,
          qty: next[rowIndex]?.qty || "",
          status: next[rowIndex]?.status || "NORMAL",
        };
        return next;
      });
      setLocPickerOpen(false);
    } catch {
      alert("Could not read location path. Try another shelf.");
    }
  }

  /* -------- UI Blocks -------- */

  const ProductCard = () => {
    if (!selectorProduct) {
      return (
        <div style={S.card}>
          <div style={S.cardHead}>
            <strong>Opening Stock</strong>
            <div style={{ flex: 1 }} />
            <button style={S.btnSm} onClick={() => setItemOpen(true)}>
              <Search size={16}/> Find Product
            </button>
          </div>
          <div style={S.cardBody}>
            <div style={S.small}>Search for a product to begin.</div>
          </div>
        </div>
      );
    }

    const v = (productDetail?.variants || []).find(x => Number(x.id) === Number(selectedVariantId));
    const thumb = absImage(v?.image_url || selectorProduct.image_url || productDetail?.image_url);

    
    return (
      <div style={S.card}>
        <div style={S.cardHead}>
          <strong>Opening Stock</strong>
          <div style={{ flex: 1 }} />
          <button style={S.btnSm} onClick={() => setItemOpen(true)}><Search size={16}/> Change Product</button>
        </div>
        <div style={{ ...S.cardBody, display: "grid", gridTemplateColumns: "80px 1fr auto", gap: 12, alignItems: "center" }}>
          <div>
            {thumb ? <img src={thumb} alt="" style={{ width: 80, height: 60, objectFit: "cover", borderRadius: 8 }} /> : null}
          </div>
          <div>
            <div style={{ fontWeight: 800 }}>{selectorProduct.name || selectorProduct.title || "Product"}</div>
            <div style={S.small}>
              SKU: {selectorProduct.sku || selectorProduct.barcode || "—"}
            </div>
            <div style={{ marginTop: 6, display: "flex", gap: 8 }}>
              <span style={S.small}><strong>Variant:</strong> {v ? (v.colour || v.color || v.description || `#${v.id}`) : "—"}</span>
              <button
                style={S.btnSm}
                onClick={() => setVariantModal(true)}
                title="Change variant"
              >
                Change Variant
              </button>
            </div>
          </div>
          <div style={{ minWidth: 220 }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <label style={S.small}>Total Qty (NOS)</label>
              {/* numeric text input to avoid step/focus glitches */}
              <input
                type="text"
                inputMode="numeric"
                pattern="[0-9]*"
                style={S.input}
                value={totalQty}
                onChange={(e)=> setTotalQty(e.target.value.replace(/\D+/g, ""))}
                placeholder="Enter total qty"
              />
              <div style={{ ...S.small, textAlign: "right" }}>
                Remaining to allocate: <strong style={{ color: remaining === 0 ? "#065F46" : "#B91C1C" }}>{remaining}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const SplitsCard = () => {
    if (!selectorProduct) return null;
    return (
      <div style={S.card}>
        <div style={S.cardHead}>
          <strong>Distribute to Locations</strong>
          <div style={{ flex: 1 }} />
          {/* show Auto Split only if it makes sense */}
          {splits.length > 1 && (
            <button style={S.btnSm} onClick={equalize} disabled={totalQtyNum === 0}>
              Auto Split Equally
            </button>
          )}
          <button style={S.btnSm} onClick={addSplitRow}><Plus size={16}/> Add Row</button>
        </div>

        <div style={{ padding: 12 }}>
          {/* Table head */}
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

          {/* Rows */}
          <div style={{ border: "1px solid #F3F4F6", borderTop: "none", borderRadius: "0 0 8px 8px" }}>
            {splits.map((r, i) => (
              <div key={i} style={S.dataRow}>
                <div>{i + 1}</div>

                {/* Floor / Zone / Rack / Shelf (click shelf to change) */}
                <div>{r.floor || "-"}</div>
                <div>{r.zone  || "-"}</div>
                <div>{r.rack  || "-"}</div>
                <div>
                  {r.shelf ? (
                   <button style={S.btnSm} onClick={() => { setTargetRow(i); setSelectedRack(null); setPickerMode('RACK'); setLocPickerOpen(true); }}>
                      {r.shelf}
                    </button>
                  ) : (
                   <button style={S.btnSm} onClick={() => { setTargetRow(i); setSelectedRack(null); setPickerMode('RACK'); setLocPickerOpen(true); }}>
                      Pick shelf
                    </button>
                  )}
                </div>

                {/* Status */}
                <div>
                  <select
                    style={S.select}
                    value={r.status || "NORMAL"}
                    onChange={(e)=> setSplits(rows => rows.map((row, idx) => idx === i ? { ...row, status: e.target.value } : row))}
                  >
                    {STATUS_OPTIONS.map(o => (
                      <option key={o.value} value={o.value}>{o.label}</option>
                    ))}
                  </select>
                </div>

                {/* Qty */}
                <div>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    style={{ ...S.input, textAlign: "right" }}
                    value={r.qty || ""}
                    onChange={(e) => onQtyChange(i, e.target.value)}
                    placeholder="0"
                  />
                </div>

                {/* Remove */}
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <button
                    title="Remove row"
                    onClick={() => removeSplit(i)}
                    style={{ ...S.btnSm, justifyContent: "center", width: 40 }}
                  >
                    <Trash2 size={16}/>
                  </button>
                </div>
              </div>
            ))}

            {splits.length === 0 && (
              <div style={{ padding: 12, textAlign: "center", color: "#6B7280" }}>
                Click <strong>Add Row</strong> to choose a shelf and quantity.
              </div>
            )}
          </div>

          {/* Footer: remaining + commit */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
            <div style={S.small}>
              Remaining: <strong style={{ color: remaining === 0 ? "#065F46" : "#B91C1C" }}>{remaining}</strong> •
              Idempotency Key: <span style={{ fontFamily: "monospace" }}>{idempKey}</span>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button style={S.btn} onClick={resetAll}><XCircle size={16}/> Reset</button>
              <button style={{ ...S.btnPrimary, opacity: canCommit ? 1 : 0.7 }} disabled={!canCommit} onClick={doCommit}>
                <CheckCircle2 size={16}/> Commit Opening
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  };

  /* -------- Location Picker Modal -------- */
  const LocationPicker = () => {
    if (!locPickerOpen) return null;
    return (
      <div style={S.pickerMask}>
        <div style={S.modal}>
          <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", gap: 8, alignItems: "center" }}>
            <Search size={16}/>
           <input
             autoFocus
             placeholder={pickerMode === 'RACK' ? "Search rack code/name…" : "Search shelves in this rack…"}
             value={locPickerQ}
             onChange={(e)=>setLocPickerQ(e.target.value)}
             style={S.input}
           />
            <div style={{ flex: 1 }} />
                       {pickerMode === 'SHELF' && (
             <button style={S.btn} onClick={()=>{ setPickerMode('RACK'); setSelectedRack(null); setLocPickerQ(''); }}>
               ← Change Rack
             </button>
           )}
            <button style={S.btn} onClick={()=>setLocPickerOpen(false)}><XCircle size={16}/> Close</button>
          </div>

          <div style={{ maxHeight: "60vh", overflow: "auto", padding: 12 }}>
            {locLoading && <div style={{ padding: 12, color: "#6B7280" }}>Loading…</div>}

                      {!locLoading && pickerMode === 'RACK' && locResults.map((R) => (
             <div key={R.id} style={{ border: "1px solid #E6E9EE", borderRadius: 8, padding: 10, marginBottom: 8, display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center" }}>
               <div>
                 <div style={{ fontWeight: 700 }}>{R.name || "Rack"}</div>
                 <div style={S.small}>Code: {R.full_code || "—"}</div>
               </div>
               <div>
                 <button style={S.btn} onClick={() => chooseRack(R)}>
                   Choose rack
                 </button>
              </div>
             </div>
           ))}

           {!locLoading && pickerMode === 'SHELF' && (
             <>
               <div style={{ padding: "4px 0 10px", color: "#374151" }}>
                 <strong>Rack:</strong> {selectedRack?.name || selectedRack?.full_code || '—'}
               </div>
               {locResults.map((L) => (
                 <div key={L.id} style={{ border: "1px solid #E6E9EE", borderRadius: 8, padding: 10, marginBottom: 8, display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center" }}>
                   <div>
                     <div style={{ fontWeight: 700 }}>{L.name || "Shelf"}</div>
                     <div style={S.small}>Code: {L.full_code || "—"}</div>
                   </div>
                   <div>
                     <button style={S.btn} onClick={() => chooseShelfForRow(targetRow, L)}>
                       Use this shelf
                     </button>
                   </div>
                 </div>
               ))}
             </>
           )}

            {!locLoading && locResults.length === 0 && (
                          <div style={{ padding: 12, color: "#6B7280" }}>
               {pickerMode === 'RACK' ? "No racks found." : "No shelves in this rack."}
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
      {/* top bar */}
      <div style={S.top}>
        <div style={S.titleWrap}>
          <button style={S.backBtn} onClick={() => navigate("/inventory/putaway")}>
            <ArrowLeft size={16}/> Back
          </button>
          <div style={S.title}>Put-Away</div>
        </div>
        <div style={S.actions}>
          <button style={S.btn} onClick={()=>window.location.reload()}><Settings size={16}/> Refresh</button>
        </div>
      </div>

      {/* tabs */}
      <div style={S.tabs}>
        <button style={S.tab(tab === "OPENING")} onClick={()=>setTab("OPENING")}>Opening Stock</button>
        <button style={S.tab(tab === "RETURN")}  onClick={()=>alert("Return – coming soon")}>Return (coming soon)</button>
         <button style={S.tab(tab === "RECEIVING")} onClick={()=>setTab("RECEIVING")}>Receiving</button>
      </div>

     {/* Opening page */}
 {tab === "OPENING" && (
   <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 12 }}>
     <ProductCard />
     <SplitsCard />
   </div>
 )}

 {/* Receiving page */}
 {tab === "RECEIVING" && (
   <Suspense fallback={<div style={{ padding: 16 }}>Loading Receiving…</div>}>
     <PutAwayReceiving />
   </Suspense>
)}

      {/* Product picker */}
      {itemOpen && (
        <div style={S.pickerMask}>
          <div style={S.modal}>
            <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", gap: 8, alignItems: "center" }}>
              <Search size={16}/>
              <input
                autoFocus
                placeholder="Search product / SKU / barcode…"
                value={itemQ}
                onChange={(e)=>setItemQ(e.target.value)}
                style={S.input}
              />
              <div style={{ flex: 1 }} />
              <button style={S.btn} onClick={()=>setItemOpen(false)}><XCircle size={16}/> Close</button>
            </div>

            <div style={{ maxHeight: "60vh", overflow: "auto", padding: 12 }}>
              {itemLoading && <div style={{ padding: 12, color: "#6B7280" }}>Loading…</div>}

              {!itemLoading && itemResults.map((p) => {
                const sku = p.sku || p.barcode || p.shortcut_code || "—";
                const hsn = p.hsn || p.hsn_code || p.hsn_sac || "—";
                const thumb = absImage(p.image_url || p.thumbnail || p.image_key);
                return (
                  <div
                    key={p.id}
                    style={{
                      border: "1px solid #E6E9EE",
                      borderRadius: 8,
                      padding: 10,
                      marginBottom: 8,
                      display: "grid",
                      gridTemplateColumns: "72px 1fr 160px 120px auto",
                      gap: 10,
                      alignItems: "center"
                    }}
                  >
                    <div>
                      {thumb ? <img src={thumb} alt="" style={{ width: 72, height: 54, objectFit: "cover", borderRadius: 6 }} /> : null}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700 }}>{p.name || p.title || "Untitled"}</div>
                      <div style={S.small}>SKU: {sku}</div>
                    </div>
                    <div style={{ fontSize: 13 }}>HSN: <strong>{hsn}</strong></div>
                    <div />
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <button style={S.btn} onClick={() => { chooseProduct(p); setItemOpen(false); }}>
                        <Plus size={14}/> Select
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
      )}

      {/* Variant picker (required) */}
      {variantModal && productDetail && (
        <div style={S.pickerMask}>
          <div style={{ ...S.modal, width: 720 }}>
            <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 8 }}>
              <strong>Choose Variant</strong>
              <div style={{ flex: 1 }} />
              <button style={S.btn} onClick={()=>setVariantModal(false)}><XCircle size={16}/> Close</button>
            </div>
            <div style={{ padding: 12 }}>
              {(productDetail.variants || []).map(v => (
                <VariantRow
                  key={v.id}
                  v={v}
                  productId={productDetail.id}
                  onSelect={async () => {
                    // Before allowing selection, check if already opened
                    const alreadyExists = await checkVariantAlreadyOpened(productDetail.id, v.id);
                    if (alreadyExists) {
                      alert("Opening stock already added. Use Adjustments page.");
                      return;
                    }
                    setSelectedVariantId(v.id);
                    setVariantModal(false);
                    setTotalQty("");
                    setSplits([]);
                  }}
                  absImage={absImage}
                  alreadyOpened={productDetail?.alreadyOpenedVariants?.includes(v.id)}
                />
              ))}
              {(productDetail.variants || []).length === 0 && (
                <div style={{ color: "#6B7280" }}>
                  This product has no variants. Opening Stock requires choosing a variant — please add a variant to this product first.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Location picker */}
      <LocationPicker />
    </div>
  );
}
// VariantRow: refactored row for variant picker with async select check
function VariantRow({ v, productId, onSelect, absImage, alreadyOpened }) {
  // Keep the UI red warning (alreadyOpened from productDetail)
  return (
    <div
      style={{
        padding: 8,
        border: "1px solid #EEE",
        borderRadius: 8,
        marginBottom: 8,
        display: "flex",
        alignItems: "center",
        gap: 12
      }}
    >
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: 700 }}>
          {v.colour || v.color || v.description || `Variant ${v.id}`}
        </div>
        {alreadyOpened && (
          <div style={{ fontSize: 12, color: "#B91C1C", marginTop: 4 }}>
            Opening stock already added. Use Adjustments page.
          </div>
        )}
        {v.description ? (
          <div style={{ fontSize: 12, color: "#6B7280" }}>{v.description}</div>
        ) : null}
      </div>
      <div style={{ minWidth: 120, textAlign: "right" }}>
        {v.image_url ? (
          <img
            src={absImage(v.image_url)}
            alt="variant"
            style={{ width: 80, height: 60, objectFit: "cover", borderRadius: 6, marginBottom: 6 }}
            onError={(e) => { e.currentTarget.style.display = "none"; }}
          />
        ) : null}
        <div style={{ marginTop: 6 }}>
          <button
            style={S.btn}
            onClick={onSelect}
            disabled={alreadyOpened}
          >
            Select
          </button>
        </div>
      </div>
    </div>
  );
}