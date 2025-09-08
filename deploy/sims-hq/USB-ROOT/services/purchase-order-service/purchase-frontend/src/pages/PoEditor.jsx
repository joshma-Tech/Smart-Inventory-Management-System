// src/pages/PoEditor.jsx
import React, { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  createPO, updatePO, getPO, confirmPO, cancelPO, recomputePO,
  addLine, updateLine, deleteLine,
  addCharge, updateCharge, deleteCharge,
  addAttachment,
  listProducts, listSuppliers, getSupplier, API_ROOT,
} from "../api.js";
import {
  ArrowLeft, Save, CheckCircle2, XCircle, Settings, Upload,
  Plus, Search, Barcode, Trash2, Building2, User, Calendar as CalendarIcon
} from "lucide-react";



const clamp = (n, min, max) => Math.min(Math.max(Number(n || 0), min), max);
const useLineAgg = (lines, isGST) => {
  return React.useMemo(() => {
    let discountTotal = 0;
    let taxableTotalLines = 0;
    let taxTotal = 0;
    let lineAmountTotal = 0;

    for (const L of lines || []) {
      const qty = Number(L.qty || 0);
      const unit = Number(L.unit_price || 0);
      const dtype = String(L.discount_type || 'NONE').toUpperCase();
      const dval = Number(L.discount_value || 0);
      const r = Number(L.tax_pct || 0);

      let perUnitDiscount = 0;
      if (dtype === 'PERCENT') perUnitDiscount = unit * clamp(dval, 0, 100) / 100;
      else if (dtype === 'AMOUNT') perUnitDiscount = clamp(dval, 0, unit);

      const effUnit = Math.max(0, unit - perUnitDiscount);
      const subtotal = Number(L.line_subtotal ?? qty * effUnit);
      const tax = isGST ? Number(L.line_tax ?? subtotal * r / 100) : 0;
      const total = Number(L.line_total ?? subtotal + tax);

      discountTotal += round2(qty * perUnitDiscount);
      taxableTotalLines += round2(subtotal);
      taxTotal += round2(tax);
      lineAmountTotal += round2(total);
    }

    return {
      discountTotal: round2(discountTotal),
      taxTotal: round2(taxTotal),
      lineTotal: round2(lineAmountTotal),
      taxableTotalLines: round2(taxableTotalLines),
    };
  }, [lines, isGST]);
};
/* ---------------- tiny utils ---------------- */
const round2 = (x) => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
const INR = (n) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(n || 0));
const todayISO = () => new Date().toISOString().slice(0, 10);
const pickArr = (r) =>
  Array.isArray(r) ? r :
  r?.data ?? r?.rows ?? r?.items ?? r?.results ?? r?.suppliers ?? [];


// ---------------- helper: format address from PO/snapshot ----------------
const fmtAddress = (obj, prefix = "ship_from") =>
  [obj?.[`${prefix}_street`], obj?.[`${prefix}_city`], obj?.[`${prefix}_state`], obj?.[`${prefix}_country`], obj?.[`${prefix}_postal_code`]]
    .filter(Boolean)
    .join(", ");


/* build a "safe" full-PO fetch using your getOne ?include=… convention */
const fetchPOWith = async (id, include = "lines,charges") => getPO(`${id}?include=${encodeURIComponent(include)}`);

/**
 * PoEditor – Create/Edit
 * - Matches the screenshot layout (header strip, lines grid with dashed row + scan, right-side totals panel,
 *   notes/terms block, signature placeholder).
 * - Fixes supplier picker fetching & visibility issues (debounced search + eager rendering of first page).
 * - Robust refetch after every mutating call (header + lines + charges).
 */
export default function PoEditor({ mode = "create", regime = "GST" }) {
  const navigate = useNavigate();
  const params = useParams();



  /* ------------ state ------------ */
  const [po, setPo] = useState(null);            // header
  const [lines, setLines] = useState([]);        // lines
  const [charges, setCharges] = useState([]);    // charges
  const [attachments, setAttachments] = useState([]); // notes/terms snapshots if you later show history

  // supplier picker (debounced search)
  const [pickOpen, setPickOpen] = useState(false);
  const [supplierQuery, setSupplierQuery] = useState("");
  const [supplierResults, setSupplierResults] = useState([]);
  const [supLoading, setSupLoading] = useState(false);
  const supDebounceRef = useRef(0);

  // item picker
  const [itemOpen, setItemOpen] = useState(false);
  const [itemQ, setItemQ] = useState("");
  const [barcode, setBarcode] = useState("");
  const [itemResults, setItemResults] = useState([]);
  const [itemLoading, setItemLoading] = useState(false);
  const itemDebounceRef = useRef(0);

  // right-panel UI toggles
  const [showAddCharge, setShowAddCharge] = useState(false);
  const [showBillDiscount, setShowBillDiscount] = useState(false);

  // forms
  const [chargeForm, setChargeForm] = useState({ label: "", amount: "", gst_rate: 0, tax_inclusive: false });

  // notes / terms
  const [showNotes, setShowNotes] = useState(false);
  const [showTerms, setShowTerms] = useState(false);
// PO number input + auto-next toggle
const [autoPoNext, setAutoPoNext] = useState(true);
const [poNumberInput, setPoNumberInput] = useState("");

// keep local input in sync when PO loads/refetches
useEffect(() => {
  if (!po) return;
  // populate input with existing server value (if any)
  const existing = po.po_number_code || po.local_purchase_po_number || "";
  setPoNumberInput(existing);
  // default auto = true when no existing number present
  setAutoPoNext(!existing);
}, [po?.id, po?.po_number_code, po?.local_purchase_po_number]);

  const isEditingExisting = mode === "edit" && params?.id;
  const isGST = (po?.tax_regime || regime) === "GST";
  const canEdit = !!po && po.status === "draft";
  const hasLines = lines.length > 0;
  const agg = useLineAgg(lines, isGST);
  /* ------------ styles (inline only) ------------ */
  const S = {
    page: { padding: 16, fontFamily: `Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial`, color: "#111827" },
    top: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
    titleWrap: { display: "flex", alignItems: "center", gap: 10 },
    backBtn: { display: "inline-flex", alignItems: "center", gap: 8, border: "1px solid #E6E9EE", background: "#fff", borderRadius: 8, padding: "8px 12px", cursor: "pointer" },
    title: { fontSize: 22, fontWeight: 800 },
    badge: { padding: "2px 8px", borderRadius: 999, fontSize: 12, fontWeight: 700, background: isGST ? "#ECFDF5" : "#F5F3FF", color: isGST ? "#065F46" : "#4C1D95" },
    actions: { display: "flex", gap: 8, alignItems: "center" },
    btn: { padding: "10px 14px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, height: 40 },
    btnPrimary: { padding: "10px 14px", borderRadius: 8, border: "none", background: "#5B21B6", color: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700, height: 40 },

    strip: { display: "grid", gridTemplateColumns: "1.2fr 1.2fr 0.9fr", gap: 12, marginBottom: 12 },
    card: { border: "1px solid #E6E9EE", borderRadius: 8, background: "#fff" },
    cardHead: { padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 8 },
    cardBody: { padding: 12 },
    small: { fontSize: 12, color: "#6B7280" },
    input: { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff" },
    smallInput: { width: 120, padding: "8px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff", textAlign: "left" },
    select: { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff" },

    grid: { display: "grid", gridTemplateColumns: "minmax(680px, 1fr) 380px", gap: 12 },

    tableCard: { border: "1px solid #E6E9EE", borderRadius: 8, overflow: "hidden", background: "#fff" },
    headCell: { padding: "10px 12px", background: "#F3F4F6", borderBottom: "1px solid #E6E9EE", borderRight: "1px solid #E6E9EE", fontWeight: 700, textAlign: "left" },
    rowGrid: (gst) => ({
      display: "grid",
      gridTemplateColumns: gst
        ? "60px 1.4fr 120px 90px 120px 110px 90px 130px"
        : "60px 1.7fr 90px 120px 130px 130px",
      alignItems: "center"
    }),
    dashedAdd: { border: "2px dashed #9CA3AF", borderRadius: 8, padding: 10, margin: 10, display: "flex", alignItems: "center", justifyContent: "center", color: "#374151", fontWeight: 700, cursor: "pointer" },
    scanBtn: { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, border: "1px solid #E6E9EE", height: 40, borderRadius: 8, background: "#fff", padding: "0 12px", cursor: "pointer", marginRight: 10 },

    rightCard: { border: "1px solid #E6E9EE", borderRadius: 8, background: "#fff", padding: 12 },
    sectionTitle: { fontWeight: 800, fontSize: 14, marginBottom: 8 },

    pickerMask: { position: "fixed", inset: 0, background: "rgba(17,24,39,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 },
    modal: { width: 780, maxHeight: "80vh", overflow: "auto", background: "#fff", borderRadius: 10, border: "1px solid #E6E9EE", boxShadow: "0 10px 30px rgba(2,6,23,0.15)" },

    signatureBox: { border: "2px dashed #9CA3AF", borderRadius: 8, minHeight: 96, display: "flex", alignItems: "center", justifyContent: "center", color: "#374151" },
  };

  /* ------------ bootstrap (edit mode) ------------ */
  useEffect(() => {
    let alive = true;
    async function loadExisting() {
      if (!isEditingExisting) return;
      try {
        const header = await getPO(params.id);
        const full = await fetchPOWith(params.id, "lines,charges,attachments,tax");
        if (!alive) return;
        setPo(header || full);
        setLines(full?.lines || []);
        setCharges(full?.charges || []);
        setAttachments(full?.attachments || []);
      } catch (e) {
        if (!alive) return;
        alert(e?.message || "Failed to load purchase order.");
      }
    }
    loadExisting();
    return () => { alive = false; };
  }, [isEditingExisting, params?.id]);

  /* ------------ supplier fetch (debounced, always fetch first page when open) ------------ */
  useEffect(() => {
    if (!pickOpen) return;
    setSupLoading(true);
    const token = ++supDebounceRef.current;
    const q = (supplierQuery || "").trim();

    const run = async () => {
      try {
        const res = await listSuppliers(q ? { q, limit: 20, status: 'active' } : { limit: 20, status: 'active' });
        if (supDebounceRef.current !== token) return; // stale
        setSupplierResults(pickArr(res));
      } catch {
        // fallback to /supplier/list
        try {
          const params = new URLSearchParams({
            q, page: "1", limit: "20", status: "active",
          }).toString();
          const r = await fetch(`${API_ROOT}/supplier/list?${params}`, { credentials: 'include' });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const j = await r.json();
          if (supDebounceRef.current !== token) return;
          setSupplierResults(pickArr(j));
        } catch {
          if (supDebounceRef.current !== token) return;
          setSupplierResults([]);
        }
      } finally {
        if (supDebounceRef.current === token) setSupLoading(false);
      }
    };

    // very light debounce so fast typing doesn't spam API
    const t = setTimeout(run, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [supplierQuery, pickOpen]);

  /* ------------ product fetch (debounced) ------------ */
  useEffect(() => {
    if (!itemOpen) return;
    setItemLoading(true);
    const token = ++itemDebounceRef.current;
    const q = (itemQ || barcode || "").trim();

    const run = async () => {
      try {
        const res = await listProducts(q ? { q, limit: 20 } : { limit: 20 });
        if (itemDebounceRef.current !== token) return; // stale
        setItemResults(pickArr(res));
      } catch {
        if (itemDebounceRef.current !== token) return;
        setItemResults([]);
      } finally {
        if (itemDebounceRef.current === token) setItemLoading(false);
      }
    };

    const t = setTimeout(run, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [itemQ, barcode, itemOpen]);

  /* ------------ helpers ------------ */
  async function refetchAll(id = po?.id) {
    if (!id) return;
    // One round-trip that returns header + children
    const full = await fetchPOWith(id, "lines,charges,attachments");
    setPo(full);
    setLines(full?.lines || []);
    setCharges(full?.charges || []);
    setAttachments(full?.attachments || []);
  }
async function startWithSupplier(supplier) {
  try {
    // grab full snapshot for safety — normalize gateway wrapper { ok, data }
    let snap = supplier;

    if (supplier?.id) {
      try {
        // try existing helper first
        snap = await getSupplier(supplier.id);
      } catch (err) {
        // fallback: call API gateway view route
        const snapRes = await fetch(`${API_ROOT}/supplier/view/${supplier.id}`, { credentials: 'include' });
        if (!snapRes.ok) throw new Error(`Failed to fetch supplier ${supplier.id}: ${snapRes.status}`);
        const snapJson = await snapRes.json();
        snap = snapJson;
      }
    }

    // normalize wrapper -> actual supplier object
    snap = snap?.data ?? snap;
const body = {
  tax_regime: regime,
  supplier_id: snap.id,
  supplier_name: snap.company_name || snap.name || snap.business_name || snap.display_name || "Supplier",
  supplier_tax_id: snap.tax_id || snap.gstin || snap.fein || null,
  supplier_contact_first_name: snap.contact_first_name || snap.contact_name?.split?.(' ')?.[0] || null,
  supplier_contact_last_name: snap.contact_last_name || (snap.contact_name ? snap.contact_name.split(' ').slice(1).join(' ') : null),
  supplier_email: snap.email || null,
  supplier_phone: snap.phone || snap.mobile || snap.contact_phone || null,

  // ship-from defaults (take from supplier snapshot if present)
  ship_from_street: snap.address?.street || snap.street || snap.address_line || null,
  ship_from_city:   snap.address?.city   || snap.city   || null,
  ship_from_state:  snap.address?.state  || snap.state  || null,
  ship_from_postal_code: snap.address?.postal_code || snap.postal_code || snap.zip || null,
  ship_from_country: snap.address?.country || snap.country || null,

  // ship-to defaults (your company values can be left null to fill later)
  ship_to_street: null,
  ship_to_city: null,
  ship_to_state: null,
  ship_to_postal_code: null,
  ship_to_country: null,

  po_date: todayISO(),
  valid_till: todayISO(),
};

    const created = await createPO(body);
    setPo(created);
    setPickOpen(false);
    await refetchAll(created?.id);
  } catch (e) {
    alert(e?.message || "Failed to create purchase order with this supplier.");
  }
}

  async function onHeaderChange(patch) {
    if (!po?.id) return;
    setPo({ ...po, ...patch });              // optimistic UI
    await updatePO(po.id, patch);             // server is source of truth
    await recomputePO(po.id);                 // keep right card totals snappy even if recompute is async elsewhere
    await refetchAll();
  }

  // ---------- address modal state & helpers ----------
const [showAddressModal, setShowAddressModal] = useState(false);
const [addressForm, setAddressForm] = useState({
  ship_from_street: "", ship_from_city: "", ship_from_state: "", ship_from_postal_code: "", ship_from_country: "",
  ship_to_street: "", ship_to_city: "", ship_to_state: "", ship_to_postal_code: "", ship_to_country: ""
});

function openAddressModal() {
  setAddressForm({
    ship_from_street: po?.ship_from_street || "",
    ship_from_city: po?.ship_from_city || "",
    ship_from_state: po?.ship_from_state || "",
    ship_from_postal_code: po?.ship_from_postal_code || "",
    ship_from_country: po?.ship_from_country || "",
    ship_to_street: po?.ship_to_street || "",
    ship_to_city: po?.ship_to_city || "",
    ship_to_state: po?.ship_to_state || "",
    ship_to_postal_code: po?.ship_to_postal_code || "",
    ship_to_country: po?.ship_to_country || ""
  });
  setShowAddressModal(true);
}
function closeAddressModal() { setShowAddressModal(false); }

async function saveAddressModal() {
  const patch = {
    ship_from_street: addressForm.ship_from_street || null,
    ship_from_city: addressForm.ship_from_city || null,
    ship_from_state: addressForm.ship_from_state || null,
    ship_from_postal_code: addressForm.ship_from_postal_code || null,
    ship_from_country: addressForm.ship_from_country || null,
    ship_to_street: addressForm.ship_to_street || null,
    ship_to_city: addressForm.ship_to_city || null,
    ship_to_state: addressForm.ship_to_state || null,
    ship_to_postal_code: addressForm.ship_to_postal_code || null,
    ship_to_country: addressForm.ship_to_country || null,
  };

  await onHeaderChange(patch);
  setShowAddressModal(false);
}

  async function onAddItem(product) {
    if (!po?.id) return;
    const body = {
      product_id: product.id,
      product_name: product.name || product.title || product.sku || "Item",
      product_sku: product.sku || product.barcode || product.code || null,
      image_url: product.image_url || product.thumbnail || null,
      hsn: product.hsn || product.hsn_sac || null,
      qty: 1,
      unit_price: Number(product.purchase_price ?? product.mrp ?? 0),
      discount_type: "NONE",
      discount_value: 0,
      tax_pct: isGST ? Number(product.gst_rate ?? product.tax_pct ?? 0) : 0,
    };
    await addLine(po.id, body);
    setItemOpen(false);
    setBarcode(""); setItemQ("");
    await refetchAll();
  }

  async function onUpdateLine(lineId, patch) { await updateLine(po.id, lineId, patch); await refetchAll(); }
  async function onDeleteLine(lineId) { if (confirm("Remove this line?")) { await deleteLine(po.id, lineId); await refetchAll(); } }

  async function onAddCharge() {
    if (!chargeForm.label || !chargeForm.amount) return;
    await addCharge(po.id, {
      label: chargeForm.label,
      amount: Number(chargeForm.amount),
      gst_rate: isGST ? Number(chargeForm.gst_rate || 0) : 0,
      tax_inclusive: !!chargeForm.tax_inclusive,
    });
    setChargeForm({ label: "", amount: "", gst_rate: 0, tax_inclusive: false });
    setShowAddCharge(false);
    await refetchAll();
  }
  async function onUpdateCharge(c, patch) { await updateCharge(po.id, c.id, patch); await refetchAll(); }
  async function onDeleteCharge(c) { if (confirm("Remove this charge?")) { await deleteCharge(po.id, c.id); await refetchAll(); } }

  async function saveNotesTerms({ note, terms }) {
    if (!po?.id) return;
    await addAttachment(po.id, { note: note || "", terms_and_conditions: terms || "" });
    await refetchAll();
    alert("Saved.");
  }

const doConfirm = async () => {
  if (!hasLines) { alert("Add at least one line before confirming."); return; }

  if (!po?.ship_from_state || !po?.ship_to_state) {
    alert("Both From (state) and To (state) are required before confirming.");
    return;
  }

  // If manual PO number is chosen, save it first
  if (!autoPoNext) {
    if (!poNumberInput?.trim()) {
      alert("Please enter a PO number or enable auto numbering.");
      return;
    }
    // save the manual number to the PO header before confirming
    await onHeaderChange({ local_purchase_po_number: poNumberInput.trim() });
  } else {
    // ensure server will assign the next number (clear manual override)
    await onHeaderChange({ local_purchase_po_number: null });
  }

  const res = await confirmPO(po.id);
  setPo(res);
  alert("Order confirmed.");
};

const goBack = () => navigate('/purchase/orders');

  /* ------------ header strip (looks like screenshot) ------------ */
  const HeaderStrip = (
    <div style={S.strip}>
      {/* Bill From */}
      <div style={S.card}>
        <div style={S.cardHead}><User size={16}/> <strong>Bill From</strong>
          <div style={{ flex: 1 }} />
          <button
            style={{ ...S.btn, height: 32, padding: "6px 10px" }}
            onClick={() => setPickOpen(true)}
          >
            {po ? "Change Party" : "Add Party"}
          </button>
        </div>
      <div style={S.cardBody}>
  {po ? (
    <>
      <div style={{ fontWeight: 700 }}>{po.supplier_name || "—"}</div>

      {/* one-line billing address */}
      <div style={{ ...S.small, marginTop: 6 }}>
        <strong>Address:</strong> {fmtAddress(po, "ship_from") || "—"}
      </div>

      {/* GST / tax id if present */}
      {po?.supplier_tax_id ? (
        <div style={S.small}><strong>GST/Tax ID:</strong> {po.supplier_tax_id}</div>
      ) : null}

      <div style={{ ...S.small, marginTop: 6 }}>Phone Number: <strong>{po.supplier_phone || "—"}</strong></div>
    </>
  ) : (
    <div style={S.small}>Pick a supplier to start…</div>
  )}
</div>
      </div>


{/* Ship Address (display-only, opens modal to edit) */}
<div style={S.card}>
  <div style={S.cardHead}>
    <Building2 size={16}/> <strong>Ship From</strong>
    <div style={{ flex: 1 }} />
    <button
      style={{ ...S.btn, height: 32, padding: "6px 10px" }}
      disabled={!canEdit}
      onClick={openAddressModal}
    >
      Change Shipping Address
    </button>
  </div>

  <div style={S.cardBody}>
    {/* Ship From address — on the next line after heading */}
    <div style={{ marginTop: 6, lineHeight: "1.35" }}>
      {fmtAddress(po, "ship_from") || "—"}
    </div>

    {/* two-line visual gap */}
    <div style={{ height: 18 }} />

    {/* Ship To heading (two-line gap above) */}
    <div style={{ fontWeight: 700, marginBottom: 6 }}>Ship To:</div>

    {/* Ship To address — one-line space then address */}
    <div style={{ marginTop: 6, lineHeight: "1.35" }}>
      {fmtAddress(po, "ship_to") || "—"}
    </div>
  </div>
</div>
     {/* PO meta */}
<div style={S.card}>
  <div style={S.cardHead}><CalendarIcon size={16}/> <strong>PO Details</strong></div>

  {/* compact 4-column layout: PO No | PO Date | Required By (required) | Valid Till */}
  <div style={{ ...S.cardBody, display: "grid", gridTemplateColumns: "160px 1fr 1fr 1fr", gap: 8, alignItems: "end" }}>

    {/* PO No + checkbox (compact) */}
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={S.small}>PO No.</label>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input
          disabled={!canEdit || autoPoNext}
          value={poNumberInput}
          onChange={(e) => setPoNumberInput(e.target.value)}
          placeholder={autoPoNext ? "(auto on save)" : "Enter PO number"}
          style={{ ...S.smallInput, flex: 1 }}
        />

<label style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
          <input
            type="checkbox"
            checked={autoPoNext}
            disabled={!canEdit}
            onChange={async (e) => {
              const v = e.target.checked;
              setAutoPoNext(v);
              if (po?.id) {
                if (v) {
                  setPoNumberInput("");
                  await onHeaderChange({ local_purchase_po_number: null });
                } else {
                  // keep current input value; we save on confirm
                }
              }
            }}
          />
        </label>
      </div>
    </div>

    {/* PO Date */}
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={S.small}>PO Date</label>
      <input
        type="date"
        disabled={!canEdit}
        value={po?.po_date || todayISO()}
        onChange={(e)=>onHeaderChange({ po_date: e.target.value })}
        style={S.smallInput}
      />
    </div>

    {/* Required By - REQUIRED field */}
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={S.small}>Required By <span style={{ color: "#B91C1C" }}>*</span></label>
      <input
        type="date"
        required
        disabled={!canEdit}
        value={po?.required_by_date || ""}
        onChange={(e)=>onHeaderChange({ required_by_date: e.target.value })}
        style={S.smallInput}
      />
    </div>

    {/* Valid Till */}
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label style={S.small}>Valid Till</label>
      <input
        type="date"
        disabled={!canEdit}
        value={po?.valid_till || todayISO()}
        onChange={(e)=>onHeaderChange({ valid_till: e.target.value })}
        style={S.smallInput}
      />
    </div>
  </div>
  </div>
</div>
  );

  /* ------------ lines table (screenshot-style) ------------ */
  const LinesTable = (
    <div style={S.tableCard}>
      {/* header row */}
      <div style={{ display: "grid", gridTemplateColumns: isGST
        ? "60px 1.4fr 120px 90px 120px 110px 90px 130px"
        : "60px 1.7fr 90px 120px 130px 130px" }}>
        <div style={S.headCell}>No</div>
        <div style={S.headCell}>Items / Services</div>
        {isGST && <div style={S.headCell}>HSN / SAC</div>}
        <div style={S.headCell}>QTY</div>
        <div style={S.headCell}>PRICE/ITEM (₹)</div>
        {isGST && <div style={S.headCell}>DISCOUNT</div>}
        {isGST && <div style={S.headCell}>TAX %</div>}
        <div style={{ ...S.headCell, textAlign: "right" }}>AMOUNT (₹)</div>
      </div>

      {/* add row + scan button (like screenshot) */}
      {canEdit && (
        <div style={{ padding: "6px 8px", borderBottom: "1px solid #F3F4F6", display: "flex", gap: 10, alignItems: "center" }}>
          <div onClick={() => setItemOpen(true)} style={{ ...S.dashedAdd, flex: 1 }}>
            <Plus size={16}/> Add Item
          </div>
          <button style={S.scanBtn} onClick={() => { setItemOpen(true); setBarcode(""); }}>
            <Barcode size={16}/> Scan Barcode
          </button>
        </div>
      )}

      {/* summary row: Discount, GST, Amount */}
<div style={{ ...S.rowGrid(isGST), padding: "8px 10px", borderBottom: "1px solid #E6E9EE", background: "#FAFAFA" }}>
  <div style={{ gridColumn: isGST ? "1 / 6" : "1 / 5", fontWeight: 700, color: "#374151" }}>SUBTOTAL</div>
  {isGST && <div style={{ fontWeight: 700 }}>{INR(agg.discountTotal)}</div>}
  {isGST && <div style={{ fontWeight: 700 }}>{INR(agg.taxTotal)}</div>}
  <div style={{ textAlign: "right", fontWeight: 800 }}>{INR(agg.lineTotal)}</div>
</div>




      {/* data rows */}
      {lines.map((L, idx) => {
        const amount = round2(Number(L.line_total ?? (L.qty * L.unit_price)));
        return (
          <div key={L.id} style={{ ...S.rowGrid(isGST), padding: "8px 10px", borderBottom: "1px solid #F8FAFC" }}>
            <div>{idx + 1}</div>

            <div style={{ fontWeight: 600 }}>
              {L.product_name}
              {L.description ? <div style={S.small}>{L.description}</div> : null}
            </div>

            {isGST && (
              <div>
                <input disabled={!canEdit} style={S.input} value={L.hsn || ""} onChange={(e)=>onUpdateLine(L.id, { hsn: e.target.value })}/>
              </div>
            )}

            <div>
              <input type="number" min="0" step="1" disabled={!canEdit} style={S.input}
                     value={L.qty} onChange={(e)=>onUpdateLine(L.id, { qty: Number(e.target.value || 0) })}/>
            </div>

            <div>
              <input type="number" min="0" step="0.01" disabled={!canEdit} style={S.input}
                     value={L.unit_price} onChange={(e)=>onUpdateLine(L.id, { unit_price: Number(e.target.value || 0) })}/>
            </div>

            {isGST && (
              <div style={{ display: "flex", gap: 6 }}>
                <select disabled={!canEdit} value={L.discount_type || "NONE"}
                        onChange={(e)=>onUpdateLine(L.id, { discount_type: e.target.value })}
                        style={{ ...S.select, width: 120 }}>
                  <option value="NONE">None</option>
                  <option value="PERCENT">Percent</option>
                  <option value="AMOUNT">Amount</option>
                </select>
                <input type="number" step="0.01" disabled={!canEdit || (L.discount_type || "NONE") === "NONE"}
                       style={{ ...S.input, width: 100 }} value={L.discount_value || 0}
                       onChange={(e)=>onUpdateLine(L.id, { discount_value: Number(e.target.value || 0) })}/>
              </div>
            )}

            {isGST && (
              <div>
                <input type="number" min="0" step="0.1" disabled={!canEdit} style={S.input}
                       value={L.tax_pct || 0} onChange={(e)=>onUpdateLine(L.id, { tax_pct: Number(e.target.value || 0) })}/>
              </div>
            )}

            <div style={{ textAlign: "right", fontWeight: 700 }}>{INR(amount)}</div>

            {canEdit && (
              <div style={{ gridColumn: "1 / -1", display: "flex", justifyContent: "flex-end", paddingTop: 6 }}>
                <button style={S.btn} onClick={() => onDeleteLine(L.id)}>
                  <Trash2 size={14}/> Remove
                </button>
              </div>
            )}
          </div>
        );
      })}

      {lines.length === 0 && (
        <div style={{ padding: 16, textAlign: "center", color: "#6B7280" }}>
          No items yet. Click <strong>Add Item</strong> to begin.
        </div>
      )}
    </div>
  );

  /* ------------ right totals/charges card (mirrors screenshot wording) ------------ */
  const TotalsCard = (
    <div style={S.rightCard}>
      <div style={S.sectionTitle}>Additional Charges / Discount / Totals</div>

      {/* existing charges */}
      {isGST && (charges || []).map((c) => (
        <div key={c.id} style={{ display: "grid", gridTemplateColumns: "1fr 90px 80px 30px", gap: 6, marginBottom: 6 }}>
          <input disabled={!canEdit} style={S.input} value={c.label} onChange={(e)=>onUpdateCharge(c, { label: e.target.value })}/>
          <input disabled={!canEdit} type="number" step="0.01" style={S.input} value={c.amount} onChange={(e)=>onUpdateCharge(c, { amount: Number(e.target.value || 0) })}/>
          <input disabled={!canEdit} type="number" step="0.1" style={S.input} value={c.gst_rate} onChange={(e)=>onUpdateCharge(c, { gst_rate: Number(e.target.value || 0) })}/>
          {canEdit && <button title="Delete" onClick={()=>onDeleteCharge(c)} style={{ ...S.btn, padding: 0, width: 30, height: 36, justifyContent: "center" }}><Trash2 size={14}/></button>}
          <label style={{ gridColumn: "1 / -1", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" disabled={!canEdit} checked={!!c.tax_inclusive}
                   onChange={(e)=>onUpdateCharge(c, { tax_inclusive: e.target.checked })}/>
            <span style={S.small}>Tax inclusive</span>
          </label>
        </div>
      ))}

      {/* add-charge link (GST only) */}
      {isGST && canEdit && !showAddCharge && (
        <button onClick={() => setShowAddCharge(true)} style={{ ...S.btn, width: "100%", marginBottom: 8 }}>
          <Plus size={14}/> Add Additional Charges
        </button>
      )}

      {/* inline add-charge form */}
      {isGST && canEdit && showAddCharge && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 90px 80px 90px", gap: 6, margin: "8px 0" }}>
          <input placeholder="Label (e.g. Freight)" style={S.input}
                 value={chargeForm.label} onChange={(e)=>setChargeForm(f=>({ ...f, label: e.target.value }))}/>
          <input placeholder="Amount" type="number" step="0.01" style={S.input}
                 value={chargeForm.amount} onChange={(e)=>setChargeForm(f=>({ ...f, amount: e.target.value }))}/>
          <input placeholder="GST %" type="number" step="0.1" style={S.input}
                 value={chargeForm.gst_rate} onChange={(e)=>setChargeForm(f=>({ ...f, gst_rate: e.target.value }))}/>
          <button style={S.btn} onClick={onAddCharge}><Plus size={14}/> Add</button>
          <label style={{ gridColumn: "1 / -1", display: "inline-flex", alignItems: "center", gap: 6 }}>
            <input type="checkbox" checked={chargeForm.tax_inclusive}
                   onChange={(e)=>setChargeForm(f=>({ ...f, tax_inclusive: e.target.checked }))}/>
            <span style={S.small}>Tax inclusive</span>
          </label>
        </div>
      )}

      {/* “Taxable Amount” row like screenshot */}
      <div style={{ margin: "10px 0 6px", borderTop: "1px solid #F3F4F6", paddingTop: 10, display: "grid", gridTemplateColumns: "1fr auto" }}>
        <div>Taxable Amount</div>
        <div style={{ textAlign: "right", fontWeight: 700 }}>{INR(po?.taxable_total)}</div>
      </div>

      {/* “Add Discount” toggle (bill-level) */}
      {!showBillDiscount && (
        <button onClick={() => setShowBillDiscount(true)} style={{ ...S.btn, width: "100%" }}>
          + Add Discount
        </button>
      )}

      {showBillDiscount && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 8 }}>
          <select disabled={!canEdit} value={po?.bill_discount_type || "NONE"} onChange={(e)=>onHeaderChange({ bill_discount_type: e.target.value })} style={S.select}>
            <option value="NONE">None</option>
            <option value="PERCENT">% Percent</option>
            <option value="AMOUNT">₹ Amount</option>
          </select>
          <input disabled={!canEdit || (po?.bill_discount_type || "NONE")==="NONE"} type="number" step="0.01" style={S.input}
                 value={po?.bill_discount_value || 0} onChange={(e)=>onHeaderChange({ bill_discount_value: Number(e.target.value || 0) })}/>
          <select disabled={!canEdit} value={po?.bill_discount_scope || "AFTER_TAX"} onChange={(e)=>onHeaderChange({ bill_discount_scope: e.target.value })} style={{ ...S.select, gridColumn: "1 / -1" }}>
            <option value="BEFORE_TAX">Before Tax</option>
            <option value="AFTER_TAX">After Tax</option>
          </select>
        </div>
      )}

      {/* auto round off toggle like screenshot */}
      <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8 }}>
        <input type="checkbox" disabled={!canEdit} checked={!!po?.auto_round_off} onChange={(e)=>onHeaderChange({ auto_round_off: e.target.checked })}/>
        <span style={S.small}>Auto Round Off</span>
      </div>

      {/* total amount big row */}
      <div style={{ marginTop: 10, borderTop: "1px solid #F3F4F6", paddingTop: 10, display: "grid", gridTemplateColumns: "1fr auto", gap: 6 }}>
        <div style={{ fontWeight: 800 }}>Total Amount</div>
        <div style={{ textAlign: "right", fontWeight: 800, fontSize: 16 }}>{INR(po?.grand_total)}</div>
      </div>

      {/* (optional visual only) payment amount field like screenshot */}
      <div style={{ marginTop: 8 }}>
        <input disabled placeholder="Enter Payment amount" style={{ ...S.input, textAlign: "right", opacity: 0.7 }}/>
      </div>

      {/* signature stub (visual parity) */}
      <div style={{ marginTop: 16 }}>
        <div style={S.small}>Authorized signatory for <strong>Business Name</strong></div>
        <div style={{ marginTop: 6, ...S.signatureBox }}>
          + Add Signature
        </div>
      </div>
    </div>
  );

  /* ------------ notes & terms block (collapsed links like screenshot) ------------ */
  const NotesTerms = (
    <div style={S.card}>
      <div style={S.cardBody}>
        <div style={{ display: "flex", gap: 16, alignItems: "center" }}>
          {!showNotes ? (
            <button style={S.btn} onClick={() => setShowNotes(true)}>+ Add Notes</button>
          ) : (
            <textarea id="__notes" placeholder="Add Notes…" style={{ ...S.input, height: 80, resize: "vertical" }} />
          )}
          {!showTerms ? (
            <button style={S.btn} onClick={() => setShowTerms(true)}>+ Add Terms and Conditions</button>
          ) : (
            <textarea id="__terms" placeholder="Add Terms & Conditions…" style={{ ...S.input, height: 80, resize: "vertical" }} />
          )}
        </div>

        {(showNotes || showTerms) && (
          <div style={{ display: "flex", gap: 8, marginTop: 8 }}>
            <button
              style={S.btn}
              onClick={() => {
                const note = document.getElementById("__notes")?.value || "";
                const terms = document.getElementById("__terms")?.value || "";
                saveNotesTerms({ note, terms });
              }}
            >
              <Save size={16}/> Save
            </button>
          </div>
        )}
      </div>
    </div>
  );

  /* ------------ render ------------ */
  return (
    <div style={S.page}>
      {/* top bar */}
      <div style={S.top}>
        <div style={S.titleWrap}>
          <button style={S.backBtn} onClick={goBack}><ArrowLeft size={16}/> Back</button>
          <div style={S.title}>Create Purchase Order</div>
          <span style={S.badge}>{isGST ? "GST" : "Local (NON_GST)"}</span>
        </div>
        <div style={S.actions}>
          <button style={S.btn} onClick={() => refetchAll()}><Settings size={16}/> Refresh</button>
          <button style={{ ...S.btnPrimary, opacity: hasLines ? 1 : 0.75 }} disabled={!hasLines || !canEdit} onClick={doConfirm}>
            <CheckCircle2 size={16}/> Save Purchase Order
          </button>
        </div>
      </div>

      {HeaderStrip}

      {showAddressModal && (
  <div style={S.pickerMask}>
    <div style={{ ...S.modal, width: 700 }}>
      <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 8 }}>
        <Building2 size={16}/> <strong>Edit Ship From / Ship To</strong>
        <div style={{ flex: 1 }} />
        <button style={S.btn} onClick={closeAddressModal}><XCircle size={16}/> Cancel</button>
      </div>

      <div style={{ padding: 12, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
        <div style={{ gridColumn: "1 / -1", fontWeight: 700 }}>Ship From (Supplier)</div>

        <input placeholder="Street / Address" style={S.input} value={addressForm.ship_from_street}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_from_street: e.target.value }))}/>
        <input placeholder="City" style={S.input} value={addressForm.ship_from_city}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_from_city: e.target.value }))}/>
        <input placeholder="State *" style={S.input} value={addressForm.ship_from_state}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_from_state: e.target.value }))}/>
        <input placeholder="Postal Code" style={S.input} value={addressForm.ship_from_postal_code}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_from_postal_code: e.target.value }))}/>
        <input placeholder="Country" style={S.input} value={addressForm.ship_from_country}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_from_country: e.target.value }))}/>

        <div style={{ gridColumn: "1 / -1", height: 8 }} />

        <div style={{ gridColumn: "1 / -1", fontWeight: 700 }}>Ship To (Your company / Destination)</div>

        <input placeholder="Street / Address" style={S.input} value={addressForm.ship_to_street}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_street: e.target.value }))}/>
        <input placeholder="City" style={S.input} value={addressForm.ship_to_city}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_city: e.target.value }))}/>
        <input placeholder="State *" style={S.input} value={addressForm.ship_to_state}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_state: e.target.value }))}/>
        <input placeholder="Postal Code" style={S.input} value={addressForm.ship_to_postal_code}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_postal_code: e.target.value }))}/>
        <input placeholder="Country" style={S.input} value={addressForm.ship_to_country}
               onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_country: e.target.value }))}/>
      </div>

      <div style={{ padding: 12, display: "flex", justifyContent: "flex-end", gap: 8, borderTop: "1px solid #F3F4F6" }}>
        <button style={S.btn} onClick={closeAddressModal}>Cancel</button>
        <button style={S.btnPrimary} onClick={async ()=>{
            if (!addressForm.ship_from_state || !addressForm.ship_to_state) {
              alert("Both From (state) and To (state) are required.");
              return;
            }
            await saveAddressModal();
        }}>Save</button>
      </div>
    </div>
  </div>
)}

           {/* make LinesTable span full width on top, notes (left) and totals (right) on the row below */}
      <div style={{ ...S.grid, gridTemplateRows: "auto 1fr" }}>
        {/* row 1: full width table */}
        <div style={{ gridColumn: "1 / -1" }}>
          {LinesTable}
        </div>

        {/* row 2, left: notes/terms */}
        <div>
          {NotesTerms}
        </div>

        {/* row 2, right: totals card */}
        <div>
          {TotalsCard}
        </div>
      </div>

      {/* Supplier picker */}
      {pickOpen && (
        <div style={S.pickerMask}>
          <div style={S.modal}>
            <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 8 }}>
              <Search size={16}/> <input autoFocus placeholder="Search supplier name / phone…" value={supplierQuery} onChange={(e)=>setSupplierQuery(e.target.value)} style={{ ...S.input }}/>
              <div style={{ flex: 1 }} />
              <button style={S.btn} onClick={() => setPickOpen(false)}><XCircle size={16}/> Close</button>
            </div>
            <div style={{ maxHeight: "60vh", overflow: "auto", padding: 12 }}>
              {supLoading && <div style={{ padding: 12, color: "#6B7280" }}>Loading…</div>}
              {!supLoading && supplierResults.map((s) => (
  <div key={s.id} style={{ border: "1px solid #E6E9EE", borderRadius: 8, padding: 10, marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
    <div>
      <div style={{ fontWeight: 700 }}>
        {s.company_name || s.name || s.business_name || s.display_name || "(No name)"}
      </div>
      <div style={S.small}>{s.phone || s.mobile || s.contact_number || "—"}</div>
    </div>
    <button style={S.btnPrimary} onClick={()=>startWithSupplier(s)}><CheckCircle2 size={14}/> Use Supplier</button>
  </div>
))}
              {!supLoading && supplierResults.length === 0 && <div style={{ padding: 12, color: "#6B7280" }}>No suppliers found.</div>}
            </div>
          </div>
        </div>
      )}

      {/* Item picker */}
      {itemOpen && (
        <div style={S.pickerMask}>
          <div style={{ ...S.modal, width: 860 }}>
            <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", gap: 8 }}>
              <Search size={16}/> <input autoFocus placeholder="Search item / SKU / barcode…" value={itemQ} onChange={(e)=>setItemQ(e.target.value)} style={{ ...S.input }}/>
              <div style={{ flex: 1 }} />
              <button style={S.btn} onClick={()=>setItemOpen(false)}><XCircle size={16}/> Close</button>
            </div>
            <div style={{ maxHeight: "60vh", overflow: "auto", padding: 12 }}>
              {itemLoading && <div style={{ padding: 12, color: "#6B7280" }}>Loading…</div>}
              {!itemLoading && itemResults.map((p) => (
                <div key={p.id} style={{ border: "1px solid #E6E9EE", borderRadius: 8, padding: 10, marginBottom: 8, display: "grid", gridTemplateColumns: "1fr 140px 120px 120px", gap: 8, alignItems: "center" }}>
                  <div>
                    <div style={{ fontWeight: 700 }}>{p.name || p.title}</div>
                    <div style={S.small}>SKU: {p.sku || "—"} • MRP: {INR(p.mrp || 0)} • Dept: {p.department || "—"}</div>
                  </div>
                  <div>HSN: <strong>{p.hsn || "—"}</strong></div>
                  {isGST ? <div>GST: <strong>{p.gst_rate ?? p.tax_pct ?? 0}%</strong></div> : <div />}
                  <button style={S.btnPrimary} onClick={()=>onAddItem(p)}><Plus size={14}/> Add</button>
                </div>
              ))}
              {!itemLoading && itemResults.length === 0 && <div style={{ padding: 12, color: "#6B7280" }}>No items found.</div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}