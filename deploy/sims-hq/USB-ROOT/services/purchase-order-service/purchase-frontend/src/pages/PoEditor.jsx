  // src/pages/PoEditor.jsx
  import React, { useEffect, useMemo, useRef, useState } from "react";
  import { useNavigate, useParams } from "react-router-dom";
 import {
  createPO, updatePO, getPO, confirmPO, cancelPO, recomputePO,
  addLine, updateLine, deleteLine,
  addCharge, updateCharge, deleteCharge,
  addAttachment, listProducts, listSuppliers, getSupplier, getProduct,
  listVariants, listUoms, mediaURL, PRODUCT_BASE, SUPPLIER_BASE,exportPO , ensureApiRootReachable
} from "../api.js";

import { uploadPoFile, poMediaURL } from "../api.js";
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

  // show blank for 0 and trim trailing zeros
const prettyNum = (v) => {
  const n = Number(v);
  if (!isFinite(n) || n === 0) return "";
  return String(n).replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
};

// --- line-level discount helpers ---
const lineBase = (L) => Number(L.unit_price || 0) * Number(L.qty || 0);
const lineAmtFromPct = (pct, L) =>
  round2(lineBase(L) * clampPct(pct) / 100);
const linePctFromAmt = (amt, L) => {
  const base = lineBase(L);
  return base ? round2(clampAmt(Number(amt||0), base) / base * 100) : 0;
};



// clamps for discount inputs
const clampPct = (v) => Math.min(Math.max(Number(v || 0), 0), 100);
const clampAmt = (v, max) => Math.min(Math.max(Number(v || 0), 0), Number(max || 0));

// convert between % and ₹ (per-unit discount)
const toAmountFromPct = (pct, unit) =>
  round2(clampAmt((Number(unit) || 0) * clampPct(pct) / 100, unit));

const toPctFromAmount = (amt, unit) =>
  Number(unit) ? round2((clampAmt(amt, unit) / Number(unit)) * 100) : 0;
// ===== Bill-level discount conversions =====
// ===== Bill-level discount conversions (AFTER_TAX fixed) =====
const billBaseAmount = (po, charges) => {
  const scope = (po?.bill_discount_scope || "AFTER_TAX").toUpperCase();
  const taxable = Number(po?.taxable_total || 0);
  const tax     = Number(po?.tax_total || 0);
  const chargesInclTax = (charges || []).reduce((sum, c) => {
    const amt  = Number(c?.amount || 0);
    const rate = Number(c?.gst_rate || 0);
    return sum + amt + round2((amt * rate) / 100);
  }, 0);
  return scope === "BEFORE_TAX" ? taxable : taxable + tax + chargesInclTax;
};
const billAmountFromPct  = (pct, po, charges) => round2((billBaseAmount(po, charges) * clampPct(pct)) / 100);
const billPctFromAmount  = (amt, po, charges) => {
  const base = billBaseAmount(po, charges);
  return base > 0 ? round2((clampAmt(amt, base) / base) * 100) : 0;
};

// make any of: absolute URL | /product/media/<key> | bare key → absolute URL
const absImage = (src) => {
  if (!src) return '';
  if (typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith('/product/media/')) {
    const key = src.slice('/product/media/'.length);
   try { return mediaURL(decodeURIComponent(key)); } catch { return mediaURL(key); }
  }
  return mediaURL(src);
};
  // ---------------- helper: format address from PO/snapshot ----------------
  const fmtAddress = (obj, prefix = "ship_from") =>
    [obj?.[`${prefix}_street`], obj?.[`${prefix}_city`], obj?.[`${prefix}_state`], obj?.[`${prefix}_country`], obj?.[`${prefix}_postal_code`]]
      .filter(Boolean)
      .join(", ");


  /* build a "safe" full-PO fetch using your getOne ?include=… convention */
 const fetchPOWith = async (id) => {
  if (!id) throw new Error("Missing PO id");
  const r = await exportPO(id); // or getPO(`${id}?include=lines,charges,attachments`)
  return r?.data ?? r;
};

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

    // product detail + variant/uom picker flow
    const [productDetail, setProductDetail] = useState(null); // full /products/:id response
    const [selectorProduct, setSelectorProduct] = useState(null); // temporarily chosen product summary
    const [variantOpen, setVariantOpen] = useState(false); // show variant selection modal
    const [uomOpen, setUomOpen] = useState(false); // show uom selection modal
    const [selectedVariantId, setSelectedVariantId] = useState(null);
    const [selectedUomId, setSelectedUomId] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);


// show uploaded filenames/links in the UI
const [poUploads, setPoUploads] = useState([]);
const [transporterName, setTransporterName] = useState("");
const [lrNumber, setLrNumber] = useState("");

    // --- UOM cache so we can render "PCS" next to QTY ---
const uomCacheRef = useRef(new Map());
const uomLabel = (id) => uomCacheRef.current.get(Number(id)) || '';

function rememberUoms(rows = []) {
  rows.filter(Boolean).forEach(u => {
    if (u?.id != null) {
      const label = u.sell_uom || u.name || u.code || u.label || String(u.id);
      uomCacheRef.current.set(Number(u.id), String(label));
    }
  });
}
  // product summary modal
  const [productSummaryOpen, setProductSummaryOpen] = useState(false);
// ---- Departments cache (list once; no per-id calls) ----

// put this near the top of PoEditor.jsx, after the imports
const DEPT_ENDPOINTS = [
  `${PRODUCT_BASE}/departments`,
  `${PRODUCT_BASE}/departments/list`,
  `${PRODUCT_BASE}/department/list`,
];
const departmentsCacheRef = useRef(null);
async function ensureDepartmentsCache() {
  if (departmentsCacheRef.current) return departmentsCacheRef.current;

  const map = new Map();
  // try endpoints one by one; no console noise if they 404
  for (const url of DEPT_ENDPOINTS) {
    try {
      const r = await fetch(url, { credentials: 'include' });
      if (!r.ok) continue;
      const j = await r.json();
      const arr = Array.isArray(j) ? j : (j?.data ?? j?.rows ?? j?.items ?? j?.departments ?? []);
      arr.filter(Boolean).forEach(d => {
        map.set(Number(d.id), d.name || d.label || d.title || String(d.id));
      });
      if (map.size) break; // we got data, stop trying others
    } catch { /* ignore and try next */ }
  }

  departmentsCacheRef.current = map; // empty map is fine too
  return map;
}

const deptNameFromCache = (id) =>
  departmentsCacheRef.current?.get(Number(id)) || null;
    // fetch full product detail (variants, uoms, suppliers) when user clicks Add in list
// product-frontend/src/pages/PoEditor.jsx

async function fetchProductDetail(productOrId) {
  setDetailLoading(true);
  try {
    const id =
      (typeof productOrId === "object")
        ? (productOrId.id ?? productOrId.product_id ?? productOrId.productId)
        : productOrId;

    if (!id) return null;

    // Try include children; fallback to simple get
    let full = null;
    try {
      full = await getProduct(`${id}?include=variants,uoms`);
    } catch {
      full = await getProduct(id);
    }
  // unwrap gateway wrapper { ok, data }
   full = full?.data ?? full;
    // Fallback: fetch variants if not present
    if (!Array.isArray(full?.variants)) {
      try {
        const vr = await listVariants(id);
        full = { ...(full || {}), variants: (vr?.data || vr || []) };
      } catch {}
    }

    // Normalize images (product & each variant)
    if (full) {
      full.image_url = absImage(full.image_url || full.thumbnail || full.image_key);
      if (Array.isArray(full.variants)) {
        full.variants = full.variants.map(v => ({
          ...v,
          image_url: absImage(v.image_url || v.image_key),
        }));
      }
    }

    setProductDetail(full);
    // Product Summary modal reads selectorProduct — keep them in sync
    setSelectorProduct(sp => ({ ...(sp || {}), ...(full || {}) }));
    return full;
  } catch (e) {
    console.warn("fetchProductDetail error", e);
    return null;
  } finally {
    setDetailLoading(false);
  }
}

async function loadUomsForVariant(productId, variantId) {
  try {
    const res = await listUoms(productId);
    // normalize different back-end shapes
    const rows = (pickArr(res) || []).map(u => ({
      ...u,
      id: u.id ?? u.uom_id ?? u.sell_uom_id ?? u.unit_id,             // <- make sure we have an id
      sell_uom: u.sell_uom || u.name || u.code || u.label || "",      // <- a readable label
      variant_id: u.variant_id ?? u.variantId ?? null,
    }));

    rememberUoms(rows); // cache for the QTY chip

    // include product-level (null) + this variant's UOMs
    return rows.filter(u => u.variant_id == null || Number(u.variant_id) === Number(variantId));
  } catch (e) {
    console.warn("loadUomsForVariant error", e);
    return [];
  }
}



async function enrichProductsInList(products, setProducts) {
  if (!Array.isArray(products) || products.length === 0) return;

  await ensureDepartmentsCache();

  const getDeptId = (p) =>
    p.department_id ??
    (typeof p.department === 'number' ? p.department : p.department?.id) ??
    p.departmentId;

  const merged = products.map(p => {
    const id = getDeptId(p);
    const name = id ? deptNameFromCache(id) : null;
    return (name && !p.department_name)
      ? { ...p, department_id: id, department_name: name }
      : p;
  });

  setProducts(merged);
}
    // when user selects product row -> fetch detail and either open variant picker or uom picker or directly add
    async function handleProductSelect(summaryProduct) {
      // keep a copy in UI while fetching
      setSelectorProduct(summaryProduct);
      const full = await fetchProductDetail(summaryProduct.id);
      if (!full) return;

      // prefer explicit variants array (product may have variants)
      const variants = Array.isArray(full.variants) ? full.variants : [];
      const uoms = Array.isArray(full.uoms) ? full.uoms : [];

      if (variants.length > 1) {
        setSelectedVariantId(null);
        setVariantOpen(true);
        return;
      }

      // single/no variant -> choose null or first variant's id
      const chosenVariant = variants[0] ?? null;
      setSelectedVariantId(chosenVariant ? chosenVariant.id : null);

      // if multiple uoms -> let user pick
      if (uoms.length > 1) {
        setUomOpen(true);
        return;
      }

      // else pick first uom id (if any) or null, then add line
      const chosenUom = uoms[0] ?? null;
      await onAddItemWithOptions(full, chosenVariant ? chosenVariant.id : null, chosenUom ? chosenUom.id : null);
    }

    // final helper to add line using options (variantId and sell_uom_id optional)
// product-frontend/src/pages/PoEditor.jsx

async function onAddItemWithOptions(productFull, variantId = null, sellUomId = null) {
  if (!po?.id) return;

  const variants = Array.isArray(productFull?.variants) ? productFull.variants : [];
  const chosenVar = variants.find(v => v.id === variantId) || null;
  const variantImg =
    chosenVar?.image_url ||
    productFull?.image_url ||
    productFull?.thumbnail ||
    null;




    
  // Prefer any UOMs we already fetched (for label cache)
  if (Array.isArray(productFull?.uoms)) rememberUoms(productFull.uoms);

  const variantText =
    chosenVar?.colour || chosenVar?.color || chosenVar?.description || null;

  const body = {
    product_id: productFull.id,
    product_name: productFull.name || productFull.title || productFull.sku || "Item",
    product_sku: productFull.sku || productFull.barcode || productFull.shortcut_code || null,
    image_url: absImage(variantImg),
    hsn: productFull.hsn || productFull.hsn_code || productFull.hsn_sac || null,
    qty: 1,
    unit_price: Number(productFull.purchase_price ?? productFull.mrp_inclusive ?? productFull.mrp ?? 0),
    discount_type: "NONE",
    discount_value: 0,
    tax_pct: isGST ? Number(productFull.gst_rate ?? productFull.tax_pct ?? 0) : 0,
    variant_id: variantId ?? null,
    sell_uom_id: sellUomId ?? null,
    brand_id: productFull.brand_id ?? null,

    // show the chosen color/variant text beneath the name in the grid
    color: variantText,
    description: variantText || productFull.description || null,
  };

  await addLine(po.id, body);

  // Close pickers & reset selection
  //setItemOpen(false);
  setVariantOpen(false);
  setUomOpen(false);
  setSelectorProduct(null);
  setProductDetail(null);
  setBarcode("");
  setItemQ("");
  setSelectedVariantId(null);
  setSelectedUomId(null);

  await refetchAll();
}

async function onFilesPicked(files) {
  if (!po?.id || !files?.length) return;
  const poNum = po?.po_number_code || po?.local_purchase_po_number || `PO-${po?.id || ""}`;

  const newItems = [];
  for (const f of files) {
    try {
      const res = await uploadPoFile(poNum, f); // { ok, key, url }
      if (res?.ok && res?.key) {
        newItems.push({ name: f.name, key: res.key });
       // also create a DB row for this file so it’s listed server-side
      try {
         await addAttachment(po.id, { attachment_url: res.url || poMediaURL(res.key) });
       } catch {}
      }
    } catch (e) {
      alert(`Upload failed for ${f.name}: ${e?.message || "error"}`);
    }
  }
  if (newItems.length) setPoUploads(prev => [...prev, ...newItems]);
}


    // right-panel UI toggles
    const [showAddCharge, setShowAddCharge] = useState(false);
    const [showBillDiscount, setShowBillDiscount] = useState(false);

    // forms
    const [chargeForm, setChargeForm] = useState({ label: "", amount: "", gst_rate: 0 });
    const [draftChargeId, setDraftChargeId] = useState(null); 

    // notes / terms
    const [showNotes, setShowNotes] = useState(false);
    const [showTerms, setShowTerms] = useState(false);
      // logistics inline toggle + saving state
const [showLogistics, setShowLogistics] = useState(false);
const [savingLogistics, setSavingLogistics] = useState(false);
const logisticsSaveTimer = useRef(null);

  // PO number input + auto-next toggle
  const [autoPoNext, setAutoPoNext] = useState(true);
  const [poNumberInput, setPoNumberInput] = useState("");


// hydrate logistics from latest attachment (if backend returns it there)
useEffect(() => {
  const a = (attachments || []).slice().reverse().find(x => x?.transporter_name || x?.lr_number);
  if (a) {
    if (a.transporter_name && transporterName === "") setTransporterName(a.transporter_name);
    if (a.lr_number && lrNumber === "") setLrNumber(a.lr_number);
  }
}, [attachments?.length]);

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
    const canEdit = !!po && !["confirmed", "cancelled"].includes(String(po.status || "").toLowerCase());
    const hasLines = lines.length > 0;
    const agg = useLineAgg(lines, isGST);
    // --- table column widths (GST vs NON_GST) ---

//  No  Items/Services           HSN/SAC  QTY    PRICE   DISC    TAX     AMOUNT
const GRID_GST   = "40px minmax(140px,1fr) 180px 260px 140px 160px 120px 150px";
const GRID_LOCAL = "40px minmax(140px,1fr) 260px 150px 160px";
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

      grid: { display: "grid", gridTemplateColumns: "minmax(800px, 1fr) 980px", gap: 12 },

      tableCard: { border: "1px solid #E6E9EE", borderRadius: 8, overflow: "hidden", background: "#fff" },
      headCell: { padding: "10px 12px", background: "#F3F4F6", borderBottom: "1px solid #E6E9EE", borderRight: "1px solid #E6E9EE", fontWeight: 700, textAlign: "left" },
      rowGrid: (gst) => ({
  display: "grid",
  gridTemplateColumns: gst ? GRID_GST : GRID_LOCAL,
  alignItems: "center"
}),
      dashedAdd: { border: "2px dashed #9CA3AF", borderRadius: 8, padding: 10, margin: 10, display: "flex", alignItems: "center", justifyContent: "center", color: "#374151", fontWeight: 700, cursor: "pointer" },
      scanBtn: { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, border: "1px solid #E6E9EE", height: 40, borderRadius: 8, background: "#fff", padding: "0 12px", cursor: "pointer", marginRight: 10 },

      rightCard: { border: "1px solid #E6E9EE", borderRadius: 8, background: "#fff", padding: 12 },
      sectionTitle: { fontWeight: 800, fontSize: 14, marginBottom: 8 },

      pickerMask: { position: "fixed", inset: 0, background: "rgba(17,24,39,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 },
      modal: { width: 780, maxWidth: "95vw", maxHeight: "80vh", overflow: "auto", background: "#fff", borderRadius: 10, border: "1px solid #E6E9EE", boxShadow: "0 10px 30px rgba(2,6,23,0.15)" },
      
      signatureBox: { border: "2px dashed #9CA3AF", borderRadius: 8, minHeight: 96, display: "flex", alignItems: "center", justifyContent: "center", color: "#374151" },

headCellLast: { padding: "10px 12px", background: "#F3F4F6", borderBottom: "1px solid #E6E9EE", fontWeight: 700, textAlign: "left" },

bodyCell: { padding: "8px 12px", borderRight: "1px solid #E6E9EE" },
bodyCellLast: { padding: "8px 12px" },

colorPill: {
  padding: "2px 8px",
  borderRadius: 6,
  border: "1px solid #E6E9EE",
  background: "#F9FAFB",
  fontSize: 12,
  fontWeight: 600,
  color: "#374151"
},

    };


    

    /* ------------ bootstrap (edit mode) ------------ */
  useEffect(() => {
  let alive = true;
  async function loadExisting() {
    if (!isEditingExisting) return;
    try {
      const header = await getPO(params.id);
      const full   = await fetchPOWith(params.id, "lines,charges,attachments,tax");

      if (!alive) return;

      const H = header?.data ?? header;
      const F = full?.data ?? full;

      setPo(H || F);
      setLines(Array.isArray((F ?? {}).lines) ? F.lines : []);
      setCharges(Array.isArray((F ?? {}).charges) ? F.charges : []);
      setAttachments(Array.isArray((F ?? {}).attachments) ? F.attachments : []);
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
            const r = await fetch(`${SUPPLIER_BASE}/list?${params}`, { credentials: 'include' });

// supplier view fallback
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
  const list = pickArr(res) || [];
  setItemResults(list);

  // asynchronously enrich missing department/image/color/etc.
  // run in next tick so UI shows results immediately
  //setTimeout(() => enrichProductsInList(list, setItemResults), 0);
setTimeout(() => enrichProductsInList(list, setItemResults), 0);  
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
async function refetchAll(idOverride = po?.id) {
  const id = idOverride ?? po?.id;
  if (!id) return;

  const view = await fetchPOWith(id);   // ✅ use id, not params.id
  const V = view?.data ?? view;

  setPo(V);
  setLines(Array.isArray(V?.lines) ? V.lines : []);
  setCharges(Array.isArray(V?.charges) ? V.charges : []);
  setAttachments(Array.isArray(V?.attachments) ? V.attachments : []);
}
// After lines load, best-effort fetch UOMs so qty shows "PCS" chips
useEffect(() => {
  (async () => {
    const productIds = Array.from(
      new Set((lines || []).map(l => Number(l.product_id)).filter(Boolean))
    );
    for (const pid of productIds) {
      try {
        const res = await listUoms(pid);
        rememberUoms(pickArr(res) || []);
      } catch {}
    }
  })();
  // watching a compact signature of product_id/sell_uom_id to avoid spam
}, [lines.map(l => `${l.product_id}:${l.sell_uom_id}`).join('|')]);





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
         const snapRes = await fetch(`${SUPPLIER_BASE}/view/${supplier.id}`, { credentials: 'include' });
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
const createdObj = created?.data ?? created;   // unwrap gateway wrapper
const createdId  = createdObj?.id;             // get the real id

setPo(createdObj);
setPickOpen(false);
await refetchAll(createdId);                   // pass the id you just got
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
        image_url: absImage(product.image_url || product.thumbnail || product.image_key || null),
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

    async function onUpdateLine(lineId, patch) {
  await updateLine(po.id, lineId, patch);
  await recomputePO(po.id);   // ensure percent/amount discount & taxes recalc
  await refetchAll();
}
    async function onDeleteLine(lineId) {
  if (!confirm("Remove this line?")) return;
  await deleteLine(po.id, lineId);
  await recomputePO(po.id);
  await refetchAll();
}

    async function onAddCharge() {
      if (!chargeForm.label || !chargeForm.amount) return;
      await addCharge(po.id, {
  label: chargeForm.label,
  amount: Number(chargeForm.amount),
  gst_rate: isGST ? Number(chargeForm.gst_rate || 0) : 0,
});
setChargeForm({ label: "", amount: "", gst_rate: 0 });
      setShowAddCharge(false);
      await recomputePO(po.id);
      await refetchAll();
    }
     async function onUpdateCharge(c, patch) {
         await updateCharge(po.id, c.id, patch);
   await recomputePO(po.id);
   await refetchAll();
 }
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

async function saveLogistics() {
  if (!po?.id) return;
  await addAttachment(po.id, {
    transporter_name: transporterName || null,
    lr_number: lrNumber || null,
  });
  setTransporterName("");
  setLrNumber("");
  await refetchAll();
  alert("Logistics saved.");
}
// debounced auto-save (on change)
function queueSaveLogistics(next) {
  if (!po?.id) return;
  setSavingLogistics(true);
  clearTimeout(logisticsSaveTimer.current);
  logisticsSaveTimer.current = setTimeout(async () => {
    await addAttachment(po.id, {
      transporter_name: (next?.transporterName ?? transporterName) || null,
      lr_number: (next?.lrNumber ?? lrNumber) || null,
    });
    await refetchAll();
    setSavingLogistics(false);
  }, 400); // debounce typing
}

// immediate save (on blur)
async function saveLogisticsImmediate() {
  if (!po?.id) return;
  setSavingLogistics(true);
  clearTimeout(logisticsSaveTimer.current);
  await addAttachment(po.id, {
    transporter_name: transporterName || null,
    lr_number: lrNumber || null,
  });
  await refetchAll();
  setSavingLogistics(false);
}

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
        <div style={{ display: "grid", gridTemplateColumns: isGST ? GRID_GST : GRID_LOCAL }}>
          <div style={S.headCell}>No</div>
          <div style={S.headCell}>Items / Services</div>
          {isGST && <div style={S.headCell}>HSN / SAC</div>}
          <div style={S.headCell}>QTY</div>
          <div style={S.headCell}>PRICE/ITEM (₹)</div>
          {isGST && <div style={S.headCell}>DISCOUNT</div>}
          {isGST && <div style={S.headCell}>TAX</div>}
          <div style={{ ...S.headCellLast, textAlign: "right" }}>AMOUNT (₹)</div>
        </div>

    



        {/* data rows */}
        {lines.map((L, idx) => {
          const amount = round2(Number(L.line_total ?? (L.qty * L.unit_price)));
          return (
           <div
  key={L.id}
  style={{ ...S.rowGrid(isGST), borderBottom: "1px solid #E6E9EE" }}


  
>
  {/* No. */}
  <div style={S.bodyCell}>{idx + 1}</div>




  {/* Items / Services: name + color pill on first line, description editable below */}
  <div style={S.bodyCell}>
    <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 600 }}>
      <span>{L.product_name}</span>
      {!!(L.color || L.colour) && (
        <span style={S.colorPill}>color : {L.color || L.colour}</span>
      )}
    </div>

    <div style={{ marginTop: 6 }}>
      <input
        disabled={!canEdit}
        style={{ ...S.input, background: "#F9FAFB" }}
        placeholder="Enter Description (optional)"
        value={L.description || ""}
        onChange={(e) => onUpdateLine(L.id, { description: e.target.value })}
      />
    </div>
  </div>

{/* HSN / SAC (locked) */}
{isGST && (
  <div style={S.bodyCell}>
    <input
      readOnly
      style={{ ...S.input, width: "100%", background: "#F9FAFB", color: "#6B7280" }}
      value={L.hsn || ""}
    />
  </div>
)}
{/* QTY */}
<div style={S.bodyCell}>
  <div style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 8, alignItems: "center" }}>
    <input
      type="number"
      min="0"
      step="1"
      disabled={!canEdit}
      style={{ ...S.input, width: "100%" }}
      value={Number(L.qty ?? 0)}
      onChange={(e) => onUpdateLine(L.id, { qty: Number(e.target.value || 0) })}
    />
    {!!L.sell_uom_id && (
      <span style={{
        padding: "6px 10px",
        borderRadius: 8,
        border: "1px solid #E6E9EE",
        background: "#EEF2FF",
        fontSize: 12,
        whiteSpace: "nowrap"
      }}>
        {uomLabel(L.sell_uom_id)}
      </span>
    )}
  </div>
</div>

 {/* PRICE / ITEM */}
<div style={S.bodyCell}>
  <input
    type="number"
    min="0"
    step="0.01"
    disabled={!canEdit}
    style={{ ...S.input, width: "100%" }}              // let the grid control the width
    value={Number(L.unit_price ?? 0)}                  // <- this makes 0 instead of "0.000"
    onChange={(e) =>
      onUpdateLine(L.id, { unit_price: Number(e.target.value || 0) })
    }
  />
</div>

  {/* DISCOUNT – stack: % on top, ₹ below */}
{isGST && (
  <div style={S.bodyCell}>
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      {/* % Discount (auto-fills from ₹ when type=AMOUNT) */}
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={S.small}>%</span>
        <input
          type="number"
          min="0"
          max="100"
          step="0.01"
          disabled={!canEdit}
          style={{ ...S.input, width: "100%" }}
          placeholder="0"
          value={prettyNum(
  L.discount_type === "PERCENT"
    ? clampPct(L.discount_value)
    : linePctFromAmt(Number(L.discount_value || 0) * Number(L.qty || 0), L)
)}
          onChange={(e) => {
            const pct = clampPct(e.target.value);
            onUpdateLine(L.id, { discount_type: "PERCENT", discount_value: pct });
          }}
        />
      </div>

      {/* ₹ Discount (auto-fills from % when type=PERCENT) */}
      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        <span style={S.small}>₹</span>
        <input
          type="number"
          min="0"
          step="0.01"
          disabled={!canEdit}
          style={{ ...S.input, width: "100%" }}
          placeholder="0"
          value={prettyNum(
  L.discount_type === "AMOUNT"
    ? clampAmt(Number(L.discount_value || 0) * Number(L.qty || 0), lineBase(L)) // show line ₹
    : lineAmtFromPct(L.discount_value, L)                                       // % → line ₹
)}
onChange={(e) => {
  const amtLine = clampAmt(e.target.value, lineBase(L)); // user typed line ₹
  const q = Math.max(1, Number(L.qty || 0));             // avoid /0
  const perUnit = round2(amtLine / q);                   // convert to per-unit for storage
  onUpdateLine(L.id, { discount_type: "AMOUNT", discount_value: perUnit });
}}
        />
      </div>
    </div>
  </div>
)}
  {/* TAX */}
  {isGST && (
    <div style={S.bodyCell}>
      <input
        disabled
          style={{ ...S.input, width: "100%" }} 
        value={round2(
          Number(
            L.line_tax ??
              ((Number(L.qty || 0) * Number(L.unit_price || 0) -
                (L.discount_type === "PERCENT"
                  ? Number(L.unit_price || 0) *
                    Math.min(Math.max(Number(L.discount_value || 0), 0), 100) /
                    100
                  : L.discount_type === "AMOUNT"
                  ? Math.min(
                      Math.max(Number(L.discount_value || 0), 0),
                      Number(L.unit_price || 0)
                    )
                  : 0)) *
                Number(L.tax_pct || 0) /
                100)
          )
        )}
      />
      <div style={S.small}>( {Number(L.tax_pct || 0)}% )</div>
    </div>
  )}

  {/* AMOUNT */}
  <div style={{ ...S.bodyCellLast, textAlign: "right", fontWeight: 700 }}>
    {INR(round2(Number(L.line_total ?? L.qty * L.unit_price)))}
  </div>

  {/* Remove row action */}
  {canEdit && (
    <div
      style={{
        gridColumn: "1 / -1",
        display: "flex",
        justifyContent: "flex-end",
        paddingTop: 6
      }}
    >
      <button style={S.btn} onClick={() => onDeleteLine(L.id)}>
        <Trash2 size={14} /> Remove
      </button>
    </div>
  )}
</div>
          );
        })}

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
{/* subtotal row (below Add Item) */}
{lines.length > 0 && (
  <div
    style={{
      ...S.rowGrid(isGST),
      padding: "8px 10px",
      borderTop: "1px solid #E6E9EE",
      borderBottom: "1px solid #E6E9EE",
      background: "#FAFAFA",
      alignItems: "center"
    }}
  >
    {/* label → right aligned, divider to its right */}
    <div
      style={{
        gridColumn: isGST ? "1 / 6" : "1 / 5",
        textAlign: "right",
        fontWeight: 700,
        color: "#374151",
        paddingRight: 12,
        borderRight: "1px solid #E6E9EE"
      }}
    >
      SUBTOTAL
    </div>

    {/* Discount (GST only) with left & right dividers */}
    {isGST && (
      <div
        style={{
          fontWeight: 700,
          paddingLeft: 12,
          paddingRight: 12,
          borderRight: "1px solid #E6E9EE"
        }}
      >
        {INR(agg.discountTotal)}
      </div>
    )}

    {/* Tax (GST only) with left & right dividers */}
    {isGST && (
      <div
        style={{
          fontWeight: 700,
          paddingLeft: 12,
          paddingRight: 12,
          borderRight: "1px solid #E6E9EE"
        }}
      >
        {INR(agg.taxTotal)}
      </div>
    )}

    {/* Total (always) with left divider */}
    <div
      style={{
        textAlign: "right",
        fontWeight: 800,
        paddingLeft: 12
      }}
    >
      {INR(agg.lineTotal)}
    </div>
  </div>
)}

        {lines.length === 0 && (
          <div style={{ padding: 16, textAlign: "center", color: "#6B7280" }}>
            No items yet. Click <strong>Add Item</strong> to begin.
          </div>
        )}
      </div>
    );
/*{lines.length > 0 && (
  <div style={{ ...S.rowGrid(isGST), padding: "8px 10px", borderTop: "1px solid #E6E9EE", background: "#FAFAFA" }}>
    <div style={{ gridColumn: isGST ? "1 / 6" : "1 / 5", fontWeight: 700, color: "#374151" }}>SUBTOTAL</div>
    {isGST && <div style={{ fontWeight: 700 }}>{INR(agg.discountTotal)}</div>}
    {isGST && <div style={{ fontWeight: 700 }}>{INR(agg.taxTotal)}</div>}
    <div style={{ textAlign: "right", fontWeight: 800 }}>{INR(agg.lineTotal)}</div>
  </div>
)} */

  

// helpers for showing SGST/CGST/IGST rows in totals box
const sameStr = (a,b) => String(a||'').trim().toLowerCase() === String(b||'').trim().toLowerCase();
const isIntraState = () =>
  isGST && po?.ship_from_state && po?.ship_to_state && sameStr(po.ship_from_state, po.ship_to_state);

// effective overall GST rate from header totals (handles mixed slabs)
const overallRate = () => {
  const txbl = Number(po?.taxable_total || 0);
  const tax  = Number(po?.tax_total || 0);
  return txbl > 0 ? round2((tax / txbl) * 100) : 0;
};


// REPLACE the whole function upsertDraftCharge(...) with this


async function addNewCharge() {
  if (!po?.id) return;
  if ((charges || []).length >= 2) {
    alert("You can add up to 2 additional charges.");
    return;
  }
  await addCharge(po.id, {
    label: "Additional charge",
    amount: 0,
    gst_rate: isGST ? 0 : 0,
  });
  await recomputePO(po.id);
  await refetchAll();
}

  const TotalsCard = (
  <div style={S.rightCard}>
    {/* existing charges (editable) */}
{isGST && (charges || []).map((c) => {
  const taxPreview = round2(Number(c.amount || 0) * Number(c.gst_rate || 0) / 100);

  return (
    <div
      key={c.id}
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 110px 100px 36px",
        gap: 6,
        marginBottom: 4,
        alignItems: "center",
      }}
    >
      {/* Label (left) – uncontrolled + save onBlur so spaces work and typing doesn't get reset */}
      <input
        disabled={!canEdit}
        style={S.input}
        defaultValue={c.label || ""}
        onBlur={(e) => {
          const val = e.target.value;
          if (val !== c.label) onUpdateCharge(c, { label: val });
        }}
        placeholder="Charge (eg. Transport)"
      />

      {/* Amount ₹ – show blank if 0; let user type freely; save onBlur */}
      <input
        disabled={!canEdit}
        type="text"
        inputMode="decimal"
        style={S.input}
        defaultValue={Number(c.amount || 0) === 0 ? "" : String(c.amount)}
        onBlur={(e) => {
          const raw = e.target.value.trim();
          const num = raw === "" ? 0 : Number(raw);
          if (!Number.isNaN(num) && num !== Number(c.amount || 0)) {
            onUpdateCharge(c, { amount: num });
          }
        }}
        placeholder="₹"
      />

      {/* GST % – dropdown */}
      <select
        disabled={!canEdit}
        style={S.select}
        defaultValue={Number(c.gst_rate || 0)}
        onChange={(e) => onUpdateCharge(c, { gst_rate: Number(e.target.value) })}
      >
        <option value={0}>0%</option>
        <option value={5}>5%</option>
        <option value={10}>10%</option>
        <option value={12}>12%</option>
        <option value={15}>15%</option>
        <option value={18}>18%</option>
        <option value={20}>20%</option>
        <option value={28}>28%</option>
      </select>

      {/* ❌ remove */}
      {canEdit && (
        <button
          title="Remove"
          onClick={() => onDeleteCharge(c)}
          style={{ ...S.btn, padding: 0, width: 36, height: 36, justifyContent: "center" }}
        >
          <XCircle size={16} />
        </button>
      )}

      {/* Tax preview row */}
      <div
        style={{
          gridColumn: "1 / -1",
          display: "grid",
          gridTemplateColumns: "1fr 110px 100px 36px",
          alignItems: "center",
          fontSize: 12,
          color: "#374151",
        }}
      >
        <div />
        <div />
        <div style={{ textAlign: "right" }}>Tax: ₹{taxPreview}</div>
        <div />
      </div>
    </div>
  );
})}
{/* “Add Additional Charges” as blue text link */}
{isGST && canEdit && (charges || []).length < 2 && (
  <div
    onClick={addNewCharge}
    style={{ color: "#2563EB", fontWeight: 600, cursor: "pointer", margin: "6px 0" }}
  >
    + Add Additional Charges
  </div>
)}

{/* REPLACE the whole inline add-charge form block below with this (keep the surrounding condition as-is) */}
{isGST && canEdit && showAddCharge && (
  <div style={{ margin: "8px 0" }}>
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "1fr 110px 100px 36px",
        gap: 6,
        alignItems: "center",
      }}
    >
      {/* Label */}
      <input
        placeholder="Enter charge (eg. Transport)"
        style={S.input}
        value={chargeForm.label}
        onChange={(e) => upsertDraftCharge({ label: e.target.value })}
      />

      {/* Amount ₹ */}
      <input
        type="number"
        placeholder="₹"
        step="0.01"
        style={S.input}
        value={chargeForm.amount}
        onChange={(e) => upsertDraftCharge({ amount: e.target.value })}
      />

      {/* % */}
      <select
        style={S.select}
        value={Number(chargeForm.gst_rate || 0)}
        onChange={(e) => upsertDraftCharge({ gst_rate: Number(e.target.value) })}
      >
        <option value={0}>0%</option>
        <option value={5}>5%</option>
        <option value={10}>10%</option>
        <option value={12}>12%</option>
        <option value={15}>15%</option>
        <option value={18}>18%</option>
        <option value={20}>20%</option>
        <option value={28}>28%</option>
      </select>

      {/* Close the form */}
      <button
        title="Close"
        onClick={() => setShowAddCharge(false)}
        style={{ ...S.btn, padding: 0, width: 36, height: 36, justifyContent: "center" }}
      >
        <XCircle size={16} />
      </button>
    </div>

    {/* tax preview row (right) */}
    {Number(chargeForm.gst_rate) > 0 && chargeForm.amount !== "" && (
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 110px 100px 36px",
          alignItems: "center",
          fontSize: 12,
          color: "#374151",
          marginTop: 4,
        }}
      >
        <div />
        <div />
        <div style={{ textAlign: "right" }}>
          Tax: ₹{round2((Number(chargeForm.amount || 0) * Number(chargeForm.gst_rate || 0)) / 100)}
        </div>
        <div />
      </div>
    )}
  </div>
)}
    {/* amounts section */}
    <div style={{ marginTop: 6, borderTop: "1px solid #F3F4F6", paddingTop: 10 }}>
      {/* Taxable */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr auto", marginBottom: 6 }}>
        <div>Taxable Amount</div>
        <div style={{ textAlign: "right", fontWeight: 700 }}>{INR(po?.taxable_total)}</div>
      </div>

      {/* GST rows */}
      {isGST && (() => {
        const intra = isIntraState();
        const rate  = overallRate();       // total % on taxable
        const totalTax = Number(po?.tax_total || 0);
        if (totalTax <= 0) return null;

        if (intra) {
          const halfRate = round2(rate / 2);
          const halfTax  = round2(totalTax / 2);
          return (
            <>
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto", marginBottom: 6 }}>
                <div>SGST@{halfRate}</div>
                <div style={{ textAlign: "right" }}>{INR(halfTax)}</div>
              </div>
              <div style={{ display: "grid", gridTemplateColumns: "1fr auto", marginBottom: 6 }}>
                <div>CGST@{halfRate}</div>
                <div style={{ textAlign: "right" }}>{INR(round2(totalTax - halfTax))}</div>
              </div>
            </>
          );
        }
        // inter-state → IGST full
        return (
          <div style={{ display: "grid", gridTemplateColumns: "1fr auto", marginBottom: 6 }}>
            <div>IGST@{rate}</div>
            <div style={{ textAlign: "right" }}>{INR(totalTax)}</div>
          </div>
        );
      })()}
    </div>

    {/* “Add Discount” toggle (bill-level) */}
  {!showBillDiscount && canEdit && (
  <div
    onClick={() => setShowBillDiscount(true)}
    style={{ color: "#2563EB", fontWeight: 600, cursor: "pointer", margin: "8px 0" }}
  >
    + Add Discount
  </div>
)}

{showBillDiscount && (
  <div
    style={{
      display: "grid",
      // left: dropdown | right: %  ₹  X
      gridTemplateColumns: "1fr 90px 120px 36px",
      gap: 8,
      marginTop: 8,
      alignItems: "center",
    }}
  >
    {/* LEFT: scope dropdown */}
    <select
      disabled={!canEdit}
      value={po?.bill_discount_scope || "AFTER_TAX"}
      onChange={(e) => onHeaderChange({ bill_discount_scope: e.target.value })}
      style={{ ...S.select, height: 34 }}
      title={`Base = ${
        (po?.bill_discount_scope || "AFTER_TAX").toUpperCase() === "AFTER_TAX"
          ? "Taxable + GST + Charges (incl. GST)"
          : "Taxable only"
      }`}
    >
      <option value="BEFORE_TAX">Discount Before Tax</option>
      <option value="AFTER_TAX">Discount After Tax</option>
    </select>

    {/* RIGHT: % input */}
    <input
      type="number"
      disabled={!canEdit}
      placeholder="%"
      value={prettyNum(
        po?.bill_discount_type === "PERCENT"
          ? clampPct(po?.bill_discount_value)
          : billPctFromAmount(po?.bill_discount_value || 0, po, charges)
      )}
      onChange={(e) => {
        const pct = clampPct(e.target.value);
        onHeaderChange({
          bill_discount_type: "PERCENT",
          bill_discount_value: pct,          // clamp to 0–100
        });
      }}
      style={{ ...S.input, height: 34, padding: "6px 8px", textAlign: "right", justifySelf: "end" }}
    />

    {/* RIGHT: ₹ input */}
    <input
      type="number"
      disabled={!canEdit}
      placeholder="₹"
      value={prettyNum(
        po?.bill_discount_type === "AMOUNT"
          ? clampAmt(po?.bill_discount_value, billBaseAmount(po, charges))
          : billAmountFromPct(po?.bill_discount_value || 0, po, charges)
      )}
      onChange={(e) => {
        const base = billBaseAmount(po, charges);
        const amt  = clampAmt(e.target.value, base);   // never exceed AFTER_TAX base
        onHeaderChange({
          bill_discount_type: "AMOUNT",
          bill_discount_value: amt,
        });
      }}
      style={{ ...S.input, height: 34, padding: "6px 8px", textAlign: "right", justifySelf: "end" }}
    />

    {/* RIGHT: close */}
    <button
      style={{ ...S.btn, padding: 0, width: 36, height: 34, justifyContent: "center" }}
      onClick={() => {
        onHeaderChange({ bill_discount_type: "NONE", bill_discount_value: 0 });
        setShowBillDiscount(false);
      }}
      title="Remove discount"
    >
      <XCircle size={16} />
    </button>
  </div>
)}
    {/* round off */}
    <div style={{ marginTop: 10, display: "flex", alignItems: "center", gap: 8 }}>
      <input
  type="checkbox"
  disabled={!canEdit}
  checked={!!po?.auto_round_off}
  onChange={async (e) => {
    const v = e.target.checked;
    await onHeaderChange({ auto_round_off: v });
    if (!v) {
      // refresh from server so original total is restored
      await refetchAll();
    }
  }}
/>
      <span style={S.small}>Auto Round Off</span>
    </div>

    {/* total */}
    <div style={{ marginTop: 10, borderTop: "1px solid #F3F4F6", paddingTop: 10, display: "grid", gridTemplateColumns: "1fr auto", gap: 6 }}>
      <div style={{ fontWeight: 800 }}>Total Amount</div>
      <div style={{ textAlign: "right", fontWeight: 800, fontSize: 16 }}>{INR(po?.grand_total)}</div>
    </div>
  </div>
);

useEffect(() => {
  setShowAddCharge(false);
}, []);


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
{/* Logistics — collapsed like the Notes/T&C buttons */}
<div style={{ marginTop: 10 }}>
  {!showLogistics ? (
    <button
      style={S.btn}
      disabled={!canEdit}
      onClick={() => setShowLogistics(true)}
    >
      + Add Transportation Details
    </button>
  ) : (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8, alignItems: "end" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <label style={S.small}>Transportation Name</label>
        <input
          disabled={!canEdit}
          value={transporterName}
          onChange={(e) => { setTransporterName(e.target.value); queueSaveLogistics({ transporterName: e.target.value }); }}
          onBlur={saveLogisticsImmediate}
          placeholder="Enter transporter / carrier name"
          style={S.input}
        />
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        <label style={S.small}>LR Number</label>
        <input
          disabled={!canEdit}
          value={lrNumber}
          onChange={(e) => { setLrNumber(e.target.value); queueSaveLogistics({ lrNumber: e.target.value }); }}
          onBlur={saveLogisticsImmediate}
          placeholder="Enter LR / Lorry Receipt no."
          style={S.input}
        />
      </div>

      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <span style={{ ...S.small, minWidth: 80 }}>
          {savingLogistics ? "Saving…" : "Saved"}
        </span>
        <button
          style={S.btn}
          onClick={() => setShowLogistics(false)}
          title="Hide transportation details"
        >
          <XCircle size={16}/> Close
        </button>
      </div>
    </div>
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

          {/* row 2, left: notes/terms + attachments */}
<div style={{ display: "grid", gap: 12 }}>
  {NotesTerms}

  {/* Attachments (multiple) – LEFT BOTTOM */}
  <div style={S.card}>
    <div style={S.cardHead}>
      <Upload size={16}/> <strong>Attachments</strong>
    </div>

    <div style={{ ...S.cardBody, display: "grid", gap: 8 }}>
      <input
        type="file"
        multiple
        disabled={!canEdit}
        onChange={(e) => onFilesPicked(Array.from(e.target.files || []))}
      />

      {poUploads.length > 0 ? (
        <div style={{ display: "grid", gap: 6 }}>
          {poUploads.map((u, i) => (
            <div
              key={`${u.key}-${i}`}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                border: "1px solid #E6E9EE",
                borderRadius: 8,
                padding: "8px 10px"
              }}
            >
              <div style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: "70%" }}>
                {u.name || u.key}
              </div>
              <a href={poMediaURL(u.key)} target="_blank" rel="noreferrer" style={{ fontWeight: 600 }}>
                View
              </a>
            </div>
          ))}
        </div>
      ) : (
        <div style={S.small}>No files yet. You can add multiple files.</div>
      )}
    </div>
  </div>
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
        {/* Item picker (REPLACED: wider modal + variant/uom flow) */}
        {itemOpen && (
          <div style={S.pickerMask}>
            <div style={{ ...S.modal, width: 1100, maxWidth: '95vw' }}>
              <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", gap: 8 }}>
                <Search size={16}/> 
                <input autoFocus placeholder="Search item / SKU / barcode…" value={itemQ} onChange={(e)=>setItemQ(e.target.value)} style={{ ...S.input }}/>
                <div style={{ flex: 1 }} />
                <button style={S.btn} onClick={()=>setItemOpen(false)}><XCircle size={16}/> Close</button>
              </div>

              <div style={{ maxHeight: "60vh", overflow: "auto", padding: 12 }}>
                {itemLoading && <div style={{ padding: 12, color: "#6B7280" }}>Loading…</div>}

                {!itemLoading && itemResults.map((p) => {
                  // safe fallbacks for fields that may be missing from summary
                // inside itemResults.map((p) => { ... })
  const sku = p.sku || p.barcode || p.shortcut_code || '—';
  // NOTE: we intentionally do not show MRP here
  const dept = p.department_name
    || (p.department && (typeof p.department === 'object' ? p.department.name : p.department))
    || p.department?.label
    || p.department?.title
    || (typeof p.department === 'string' ? p.department : null)
    || '—';
  const hsn = p.hsn || p.hsn_code || p.hsn_sac || '—';
  const gst = (p.gst_rate ?? p.tax_pct ?? 0);

  // DO NOT compute color here — we'll show color & image in product summary only

  return (
    <div
      key={p.id}
      style={{
        border: "1px solid #E6E9EE",
        borderRadius: 8,
        padding: 10,
        marginBottom: 8,
        display: "grid",
        gridTemplateColumns: "1fr 160px 120px 120px",
        gap: 8,
        alignItems: "center"
      }}
    >
      <div>
        <div style={{ fontWeight: 700 }}>{p.name || p.title || 'Untitled'}</div>
        <div style={S.small}>
          SKU: {sku} • Dept: {dept}
        </div>
      </div>

      <div style={{ fontSize: 13 }}>HSN: <strong>{hsn}</strong></div>
      <div style={{ fontSize: 13 }}>GST: <strong>{gst}%</strong></div>

      <div style={{ display: "flex", justifyContent: "flex-end", gap: 8 }}>
        <button style={S.btn} onClick={async () => {
          setSelectorProduct(p);
          setProductDetail(null);
          // fetch full product detail so product summary has image/variants/uoms
          try {
            const full = await fetchProductDetail(p.id); // populates productDetail
            const prodForUI = full ?? p;

            // quick add if no variants and no multiple UOMs
            const hasVariants = Array.isArray(prodForUI.variants) && prodForUI.variants.length > 0;
            const hasMultipleUoms = Array.isArray(prodForUI.uoms) && prodForUI.uoms.length > 1;

            if (!hasVariants && !hasMultipleUoms) {
              const chosenUom = (prodForUI.uoms && prodForUI.uoms[0]) ?? null;
              await onAddItemWithOptions(prodForUI, null, chosenUom ? chosenUom.id : null);
              return;
            }

            // otherwise open product summary modal which shows image & color and will lead to variant/uom
            setProductSummaryOpen(true);
          } catch (err) {
            // if detail fetch fails, still open summary with minimal data
            console.warn('fetchProductDetail failed, opening summary with minimal data', err);
            setProductSummaryOpen(true);
          }
        }}>
          <Plus size={14}/> Add
        </button>
      </div>
    </div>
  );
                })}

                {!itemLoading && itemResults.length === 0 && <div style={{ padding: 12, color: "#6B7280" }}>No items found.</div>}
              </div>
            </div>
          </div>
        )}



  {productSummaryOpen && (selectorProduct || productDetail) && (
  <div style={S.pickerMask}>
    <div style={{ ...S.modal, width: 720 }}>
      <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 8 }}>
        <strong>Variants</strong>
        <div style={{ flex: 1 }} />
        <button
          style={S.btn}
          onClick={() => { setProductSummaryOpen(false); setSelectorProduct(null); }}
        >
          <XCircle size={16}/> Close
        </button>
      </div>

      <div style={{ padding: 12 }}>
        {((productDetail || selectorProduct)?.variants || []).map(v => (
          <div
            key={v.id}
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
                onClick={async () => {
   // remember which variant the user chose
   setSelectedVariantId(v.id);

   // fetch UOMs for this product, filtered to (null scope + this variant)
  const view = (productDetail?.data ? productDetail.data : productDetail) || selectorProduct || {};
  const pid  = view.id ?? view.product_id ?? view.productId;
  const uoms = await loadUomsForVariant(pid, v.id);
   if (uoms.length > 1) {
     // open UOM picker showing only relevant UOMs
     setProductDetail(prev => ({ ...(prev || view), id: (prev?.id ?? view?.id), uoms }));
     setProductSummaryOpen(false);
     setUomOpen(true);
     return;
   }

   // zero or one UOM → add immediately
   const chosen = uoms[0] ?? null;
   setProductSummaryOpen(false);
  await onAddItemWithOptions(view, v.id, chosen ? chosen.id : null);
 }}
                >
                  Select
                </button>
              </div>
            </div>
          </div>
        ))}
  {((productDetail || selectorProduct)?.variants || []).length === 0 && (
          <div style={{ color: "#6B7280" }}>No variants available.</div>
        )}

      </div>
    </div>
  </div>
)}





        {/* Variant picker modal (if product has multiple variants like colors) */}
        {variantOpen && productDetail && (
          <div style={S.pickerMask}>
            <div style={{ ...S.modal, width: 600 }}>
              <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 8 }}>
                <strong>Select variant for</strong>
                <div style={{ fontWeight: 700, marginLeft: 6 }}>{selectorProduct?.name || productDetail.name}</div>
                <div style={{ flex: 1 }} />
                <button style={S.btn} onClick={() => { setVariantOpen(false); setProductDetail(null); setSelectorProduct(null); }}><XCircle size={16}/> Close</button>
              </div>

              <div style={{ padding: 12 }}>
                {detailLoading && <div style={{ padding: 12 }}>Loading…</div>}
                {!detailLoading && (productDetail.variants || []).map(v => (
                  <div key={v.id} style={{ padding: 8, border: "1px solid #EEE", borderRadius: 8, marginBottom: 8, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <div>
                      <div style={{ fontWeight: 700 }}>{v.colour || v.description || `Variant ${v.id}`}</div>
                      <div style={S.small}>{v.description || ''}</div>
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button style={S.btn} onClick={() => {
                        setSelectedVariantId(v.id);
                        setVariantOpen(false);
                        // if product.uoms >1 open uom selection, else directly add
                        if ((productDetail.uoms || []).length > 1) {
                          setUomOpen(true);
                        } else {
                          const u = (productDetail.uoms || [])[0] ?? null;
                          onAddItemWithOptions(productDetail, v.id, u ? u.id : null);
                        }
                      }}>Choose</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

      {/* UOM picker modal (if product has multiple UOMs) */}
{uomOpen && productDetail && (
  <div style={S.pickerMask}>
    <div style={{ ...S.modal, width: 520 }}>
      <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 8 }}>
        <strong>Select UOM</strong>
        <div style={{ flex: 1 }} />
        <button
          style={S.btn}
          onClick={() => { setUomOpen(false); setProductDetail(null); setSelectorProduct(null); }}
        >
          <XCircle size={16}/> Close
        </button>
      </div>

      <div style={{ padding: 12 }}>
        {(productDetail.uoms || []).map((u, idx) => {
          const uomId =
            u.id ??
            u.uom_id ??
            u.sell_uom_id ??
            u.unit_id ??
            null;

          const label =
            u.sell_uom ??
            u.name ??
            u.code ??
            u.label ??
            (uomId != null ? `UOM ${uomId}` : `UOM ${idx + 1}`);

          return (
            <div
              key={uomId ?? `uom-${idx}`}
              style={{
                padding: 8,
                border: "1px solid #EEE",
                borderRadius: 8,
                marginBottom: 8,
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center"
              }}
            >
              <div style={{ fontWeight: 700 }}>{label}</div>
              <button
                style={S.btn}
                onClick={async () => {
                  if (uomId == null) {
                    alert("Invalid UOM: missing id");
                    return;
                  }
                  try {
                    setSelectedUomId(uomId);
                    await onAddItemWithOptions(productDetail, selectedVariantId, uomId);
                    setUomOpen(false); // close after successful add
                  } catch (e) {
                    alert(e?.message || "Failed to add line");
                  }
                }}
              >
                Add
              </button>
            </div>
          );
        })}

        {(productDetail.uoms || []).length === 0 && (
          <div style={{ padding: 8, color: "#6B7280" }}>
            No UOMs defined for this product — adding with default UOM.
          </div>
        )}
      </div>
    </div>
  </div>
)}
      </div>
    );
  }