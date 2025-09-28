// src/pages/PutAwayReceiving.jsx
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  List,
  Search,
  Package,
  Plus,
  XCircle,
  CheckCircle2,
  Trash2,
} from "lucide-react";
import {
  // list + product/PO/UOM helpers (match StockinReceiving deps)
  listReceiving,
  exportPO,
  getProduct,
  listUoms,
  mediaURL,
  // put-away (commit + locations)
  commitPutawayReceiving,
  listLocations as listInvLocations,
  getBreadcrumbs,
  updateReceiving,
} from "../api.js";

/* ---------------- small utils ---------------- */
// round halves up: 10.4 -> 10, 10.5 -> 11
const roundHalfUp = (n) => Math.round(n);
const pad = (n) => String(n).padStart(2, "0");
const isoDateOnly = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return "";
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
};
const todayISO = () => isoDateOnly(new Date());
const fmtDateTime = (v) => {
  if (!v) return "—";
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return "—";
  return `${d.toLocaleDateString()} ${d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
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
const statusLabel = (s) =>
  (s === "Blocked" || s === "Damaged") ? "Rejected" : (s || "");

const uuid = () =>
  (typeof crypto !== "undefined" && crypto.randomUUID)
    ? crypto.randomUUID()
    : ("idemp_" + Math.random().toString(36).slice(2) + Date.now());

/* ---------------- allocation helpers ---------------- */
const STATUS_OPTIONS = [
  { value: "NORMAL",  label: "Normal (sellable)" },
  { value: "DAMAGED", label: "Damaged" },
  { value: "REJECTED",label: "Rejected" },
];
const statusMapFromReceiving = (s) => {
  const k = String(s || "").toLowerCase();
  if (k === "damaged") return "DAMAGED";
  if (k === "blocked") return "REJECTED";
  return "NORMAL";
};
const fromRowUom = (row) =>
  String(row?.grn_line?.uom || row?.uom || row?.uom_name || "NOS").toUpperCase();

const defaultPiecesForRow = (row) => {
  // GRN/Gate-in UOM (right panel)
  const uomRaw = fromRowUom(row);
  // UOM we show on the left card (joined/PO/product)
  const uomUI  = String(row?._uom || "").toUpperCase();

  const accepted = Number(row?.accepted_qty ?? row?.qty ?? 0);

  // try all places for avg
   const avg = Number(
    row?._avg_piece_weight_kg ??
    row?._avg_piece_weight ??
    row?.grn_line?.avg_piece_weight ??
    row?.grn_line?.avg_piece_weight_kg ??
    row?.avg_piece_weight ??
    row?.avg_piece_weight_kg ??
    0
  ) || 0;

  const isKGS = uomRaw === "KGS" || uomUI === "KGS";

  if (isKGS && avg > 0) {
    // Use the rounding rule you asked for
    return Math.max(0, roundHalfUp(accepted / avg));
  }

  if (uomRaw === "NOS") return Math.floor(accepted);
  if (uomRaw === "DOZ") return Math.floor(accepted * 12);

  return 0;
};

/* ---------------- caches (match StockinReceiving) ---------------- */
const productCache = new Map();   // key: `${productId}|${variantId||''}` -> product info
const poCache = new Map();        // key: po_id -> { po_number, supplier_name, linesById }
const uomLabelCache = new Map();  // key: uom_id -> label

async function ensureProduct(productId, variantId = null) {
  if (!productId) return {};
  const cacheKey = `${productId}|${variantId ?? ""}`;
  if (productCache.has(cacheKey)) return productCache.get(cacheKey);
  try {
    let r = await getProduct(productId, { params: { include: 'variants,uoms' } });
    const p = r?.data ?? r ?? {};

    const variants = Array.isArray(p.variants) ? p.variants : [];
    const v = variantId != null
      ? variants.find((x) => Number(x?.id) === Number(variantId))
      : null;

    const uoms = Array.isArray(p.uoms) ? p.uoms : [];
    uoms.forEach((u) => {
      const id = u.id ?? u.uom_id ?? u.sell_uom_id ?? u.unit_id;
      if (id != null) {
        const label = u.sell_uom || u.name || u.code || u.label || String(id);
        uomLabelCache.set(id, label);
      }
    });


// --- derive avg piece weight from product_uoms ---
const norm = (x) => String(x || "").toUpperCase();
const isKgsRow = (u) =>
  norm(u.sell_uom || u.name || u.code) === "KGS" ||
  Boolean(u.catch_weight ?? u.catchWeight);
const readAvg = (obj) =>
  Number(obj?.avg_piece_weight ?? obj?.avg_piece_weight_kg ?? 0) || 0; // backend uses avg_piece_weight

let avg_piece_weight_kg = undefined;

// 1) try uoms embedded in the product (when ?include=variants,uoms works)
const kgsForVariant = uoms.find(
  (u) =>
    (variantId != null
      ? Number(u.variant_id ?? u.variantId) === Number(variantId)
     : true) && isKgsRow(u)
);
const kgsAny = kgsForVariant || uoms.find(isKgsRow);
const avgFromProduct = readAvg(kgsForVariant) || readAvg(kgsAny);
if (avgFromProduct) avg_piece_weight_kg = avgFromProduct;

// 2) fallback: GET /product/products/:id/uoms (your listUoms)
if (!avg_piece_weight_kg) {
  try {
    const lu = await listUoms(productId);
    const arr = lu?.data ?? lu ?? [];
    const kgsFromList =
      arr.find(
        (u) =>
          (variantId != null
            ? Number(u.variant_id ?? u.variantId) === Number(variantId)
            : true) && isKgsRow(u)
      ) || arr.find(isKgsRow);
    const avgFromList = readAvg(kgsFromList);
    if (avgFromList) avg_piece_weight_kg = avgFromList;
  } catch {
    /* ignore */
 }
}



    const out = {
      id: p.id ?? productId,
      name: p.name || p.product_name || p.item_name || p.title || `#${productId}`,
      barcode: p.barcode || p.ean || p.upc || "",
      shortcut_code: p.shortcut_code || p.sku || p.code || p.item_code || "",
      department_id: p.department_id ?? p.dept_id ?? null,
      department_name: p.department_name || p.dept_name || p.department?.name || "",
      category_id: p.category_id ?? null,
      category_name: p.category_name || p.category?.name || "",
      uom: p.uom_name || p.uom || p.unit || p.unit_name || p.uom?.name || "",
      variant_color: v?.colour || v?.color || v?.description || "",
      color_name:
        v?.colour || v?.color || v?.description ||
        p.color_name || p.colour_name || p.colour || p.color || p.variant_color || p.attributes?.color || "",
      variant_image: absImage(v?.image_url || v?.image_key || ""),
      image: absImage(p.image_url || p.thumbnail || p.image_key || p.image || p.thumb || ""),
      avg_piece_weight_kg,
    };

    productCache.set(cacheKey, out);
    return out;
  } catch {
    const out = {
      id: productId, name: `#${productId}`, barcode: "", shortcut_code: "",
      department_id: null, department_name: "",
      category_id: null, category_name: "",
      uom: "", color_name: "", image: null, variant_image: null, variant_color: "",
    };
    productCache.set(cacheKey, out);
    return out;
  }
}

async function ensurePO(poId) {
  if (!poId) return { po_number: "", supplier_name: "", linesById: new Map() };
  if (poCache.has(poId)) return poCache.get(poId);
  try {
    const r = await exportPO(poId);
    const h = r?.data ?? r ?? {};
    const out = {
      po_number:
        h.po_number_code || h.po_number || h.po_code || h.local_purchase_po_number || String(poId),
      supplier_name: h.supplier_name || h.party_name || h.supplier || h.vendor_name || "",
      linesById: new Map(),
    };
    const lines = Array.isArray(h.lines) ? h.lines : [];
    for (const L of lines) {
      const id = L.id ?? L.line_id ?? L.po_line_id;
      if (id == null) continue;
      out.linesById.set(id, {
        id,
        product_id: L.product_id ?? null,
        variant_id: L.variant_id ?? null,
        sell_uom_id: L.sell_uom_id ?? null,
        color: L.color || L.colour || null,
        image_url: L.image_url || null,
      });
    }
    poCache.set(poId, out);
    return out;
  } catch {
    const out = { po_number: String(poId), supplier_name: "", linesById: new Map() };
    poCache.set(poId, out);
    return out;
  }
}

async function ensureUomLabel(uomId, productId) {
  if (!uomId) return "";
  if (uomLabelCache.has(uomId)) return uomLabelCache.get(uomId);
  try {
    const r = await listUoms(productId);
    const arr = r?.data ?? r ?? [];
    arr.filter(Boolean).forEach((u) => {
      const id = u.id ?? u.uom_id ?? u.sell_uom_id ?? u.unit_id;
      if (id == null) return;
      const label = u.sell_uom || u.name || u.code || u.label || String(id);
      uomLabelCache.set(id, label);
    });
    return uomLabelCache.get(uomId) || "";
  } catch {
    return "";
  }
}

/* ---------------- styles (table = EXACT like StockinReceiving) ---------------- */
const S = {
  page: { padding: 20, fontFamily: 'Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial', color: "#111827" },
  top:  { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 },
  title:{ fontSize: 22, fontWeight: 800 },
  btn:  { padding: "8px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700 },
  primary:{ padding: "10px 14px", borderRadius: 8, border: "none", background: "#4F46E5", color: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 8, fontWeight: 700 },

  input:{ height: 40, padding: "8px 10px", borderRadius: 8, border: "1px solid #E6E9EE", outline: "none" },
  topBar:{
    display: "grid",
    gridTemplateColumns: "minmax(260px, 0.9fr) auto auto auto",
    gap: 10, alignItems: "center", marginBottom: 12
  },

  pillsRow:{ display:"flex", gap: 8, alignItems:"center" },
  pill:(active)=>({
    border:"1px solid #E6E9EE", padding:"4px 10px", borderRadius:999,
    cursor:"pointer", background: active ? "#EEF2FF" : "#fff", fontWeight:700, fontSize: 12
  }),

  card:{ border:"1px solid #E6E9EE", borderRadius: 12, background:"#fff", boxShadow:"0 6px 22px rgba(2,6,23,.06)" },
  tableWrap:{ overflowX: "auto" },
  table:{ width:"100%", minWidth: 1280, borderCollapse:"separate", borderSpacing:0 },
  thead:{ background:"#F9FAFB" },
  th:{ padding:"12px 14px", borderBottom:"1px solid #E6E9EE", borderRight:"1px solid #E6E9EE", textAlign:"left", fontWeight:800, color:"#334155" },
  td:{ padding:"12px 14px", borderBottom:"1px solid #F3F4F6", borderRight:"1px solid #F3F4F6" },

  tag:(c)=>({ display:"inline-block", padding:"2px 10px", lineHeight:"20px", borderRadius:999, fontWeight:700, fontSize:12, background:c.bg, color:c.fg }),
  statusPill:(s)=> {
    const map = {
      "in receiving": { bg:"#E0F2FE", fg:"#1D4ED8" },
      blocked:        { bg:"#FEE2E2", fg:"#991B1B" },
      damaged:        { bg:"#FEF3C7", fg:"#92400E" },
      moved:          { bg:"#ECFDF5", fg:"#047857" },
    };
    const k = String(s||"").toLowerCase();
    return (map[k] || { bg:"#EEF2FF", fg:"#3730A3" });
  },

  pager:{ display:"flex", gap:8, alignItems:"center", justifyContent:"center", padding:12 },
  pagerBtn:{ padding:"8px 10px", borderRadius:8, border:"1px solid #E6E9EE", background:"#fff", cursor:"pointer" },

  imgBox:{ width:42, height:42, borderRadius:8, background:"#F3F4F6", display:"flex", alignItems:"center", justifyContent:"center", overflow:"hidden" },
  img:{ width:"100%", height:"100%", objectFit:"cover" },
  small:{ fontSize:12, color:"#6B7280" },
  checkbox:{ width:16, height:16, accentColor:"#4F46E5", cursor:"pointer" },

  // allocation modal
  pickerMask: { position: "fixed", inset: 0, background: "rgba(17,24,39,0.35)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000 },
  modal: { width: 1800, maxWidth: "98vw", maxHeight: "85vh", overflow: "auto", background: "#fff", borderRadius: 10, border: "1px solid #E6E9EE", boxShadow: "0 10px 30px rgba(2,6,23,0.15)" },
  headRow: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 160px 120px 60px", gap: 8, background: "#F3F4F6", padding: "8px 10px", border: "1px solid #E6E9EE", borderRadius: 8, fontWeight: 700 },
  dataRow: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr 160px 120px 60px", gap: 8, padding: "8px 0", alignItems: "center", borderBottom: "1px solid #F3F4F6" },
  btnSm: { padding: "6px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6, height: 32, fontWeight: 700 },
  select: { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff" },
  input2: { width: "100%", padding: "8px 10px", borderRadius: 8, border: "1px solid #E6E9EE", background: "#fff" },
};

/* ---------------- component ---------------- */
export default function PutAwayReceiving() {
  const navigate = useNavigate();

  // filters
  const [q, setQ] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [onlyToday, setOnlyToday] = useState(true);
  const [status, setStatus] = useState("all"); // all | In Receiving | Blocked | Damaged | Moved | rejected

  // data
  const [rawRows, setRawRows] = useState([]);
  const [enrichedRows, setEnrichedRows] = useState([]);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  // selection + pager

  const [page, setPage] = useState(1);
  const size = 20;

  // allocation modal
  const [allocOpen, setAllocOpen] = useState(false);
  const [allocRow, setAllocRow] = useState(null);
  const [allocProduct, setAllocProduct] = useState(null);
  const [allocMeta, setAllocMeta] = useState(null);
  const [pieces, setPieces] = useState("");  // total pieces to split (NOS)
  const [splits, setSplits] = useState([]);  // { location_id, floor, zone, rack, shelf, qty, status }
  const [idempKey, setIdempKey] = useState(uuid());

  // location picker (rack → shelf)
  const [locPickerOpen, setLocPickerOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState("RACK");
  const [selectedRack, setSelectedRack] = useState(null);
  const [locPickerQ, setLocPickerQ] = useState("");
  const [locResults, setLocResults] = useState([]);
  const [locLoading, setLocLoading] = useState(false);
  const [targetRow, setTargetRow] = useState(null);

  const clearDates = () => { setDateFrom(""); setDateTo(""); setOnlyToday(false); setPage(1); };


  const MOVED_TAG = "__MOVED__";

  /* -------- load list (base) -------- */
  const load = useCallback(async () => {
    setLoading(true); setErr("");
    try {
      const params = {
        page: 1, size: 1000,
        ...(status !== "all" && status !== "rejected" ? { status } : {}),
        ...(onlyToday ? { date_from: todayISO(), date_to: todayISO() } : {}),
        ...(dateFrom ? { date_from: dateFrom } : {}),
        ...(dateTo ? { date_to: dateTo } : {}),
        q: undefined, // client-side search
      };
      const resp = await listReceiving(params);
      const arr  = resp?.data ?? resp ?? [];

      const base = arr.map((r) => ({
        id: r.id,
        // keep original for allocation commit
        __source: r,

        // prefer product_id from GRN line
        _product_id: r?.grn_line?.product_id ?? r.product_id ?? null,
        _variant_id: r?.grn_line?.variant_id ?? r.variant_id ?? null,
        _po_line_id: r?.grn_line?.po_line_id ?? null,
        grn_line_id: r.grn_line_id ?? null,
        accepted_qty: Number(r.accepted_qty ?? r.qty ?? 0),

        // location
        location_area_id: r.location_area_id ?? null,
        location_area: r.location_area || null, // { id, name }
        rack_no: r.rack_no || "",
        position_no: r.position_no || "",
        status: r.status || "In Receiving",
        notes: r.notes || "",
        created_at: r.created_at || r.createdAt || null,

        // fallbacks from GRN line
        _line_uom: r?.grn_line?.uom_name || r?.grn_line?.uom || r?.grn_line?.unit || r?.grn_line?.unit_name || "",
        _line_color: r?.grn_line?.color || r?.grn_line?.colour || r?.grn_line?.variant_color || r?.grn_line?.item_color || "",

        // deep path PO id
        _po_id: r?.grn_line?.grn?.po_id ?? r?.grn_line?.po_id ?? r?.grn?.po_id ?? null,
      }));

      setRawRows(base);
      setPage(1);
    } catch (e) {
      setErr(e?.message || "Failed to load receiving list");
      setRawRows([]);
    } finally {
      setLoading(false);
    }
  }, [dateFrom, dateTo, onlyToday, status]);

  useEffect(() => { load(); }, [load]);

  /* -------- join product + PO (match StockinReceiving) -------- */
  useEffect(() => {
    let alive = true;
    (async () => {
      const joined = await Promise.all(
        rawRows.map(async (r) => {
          const poh = await ensurePO(r._po_id);
          const pol = poh?.linesById?.get?.(r._po_line_id) || null;
          const productId = r._product_id || pol?.product_id || null;
          const variantId = r._variant_id || pol?.variant_id || null;
          const prod = await ensureProduct(productId, variantId);
         // keep explicit, resolved IDs so the modal can show them
         const resolvedProductId = prod?.id || productId || r._product_id || null;
         const resolvedVariantId = variantId ?? r._variant_id ?? null;

          // UOM: prefer PO line's sell_uom_id
          let uomLabel = "";
          if (pol?.sell_uom_id) {
            uomLabel = await ensureUomLabel(pol.sell_uom_id, prod.id || productId);
          }
          if (!uomLabel) uomLabel = (prod.uom || r._line_uom || "").trim();

          // Color: PO line -> variant color -> product color -> GRN line
          const colorText = (
            pol?.color ||
            prod.variant_color ||
            prod.color_name ||
            r._line_color ||
            ""
          ).trim();

          // Image: PO line -> variant image -> product image
          const imgUrl = absImage(pol?.image_url) || prod.variant_image || prod.image || null;

          return {
            ...r,
            _product_name: prod.name,
            _barcode: prod.barcode,
            _code: prod.shortcut_code,
            _dept_id: prod.department_id ?? "",
            _dept: prod.department_name || "",
            _cat_id: prod.category_id ?? "",
            _cat: prod.category_name || "",
            _uom: uomLabel,
            _img: imgUrl,
            _color: colorText,
            _po_number: poh.po_number || "",
            _supplier: poh.supplier_name || "",
            _area_name: r.location_area?.name || "",

           // new: stash IDs from join
           _resolved_product_id: resolvedProductId,
           _resolved_variant_id: resolvedVariantId,
           _po_product_id: pol?.product_id ?? null,
           _po_variant_id: pol?.variant_id ?? null,
           _avg_piece_weight_kg: prod.avg_piece_weight_kg ?? undefined,
          };
        })
      );
      if (!alive) return;
      setEnrichedRows(joined);
    })();
    return () => { alive = false; };
  }, [rawRows]);

  /* -------- filter + paginate (match StockinReceiving) -------- */
  useEffect(() => {
    const needle = q.trim().toLowerCase();

 let list = enrichedRows
   .filter((r) => {
     const movedStatus = String(r.status || "").toLowerCase() === "moved";
     const movedNote   = String(r.notes  || "").toUpperCase() === MOVED_TAG;     return !(movedStatus || movedNote);
   })
  .filter((r) => {
      if (!needle) return true;
      const hay = [
        r._product_name, r._barcode, r._code,
        r._po_number, r._supplier,
        r._area_name, r.rack_no, r.position_no,
        r.status, r._dept, r._cat, r._color
      ].map((x) => String(x ?? "").toLowerCase());
      return hay.some((h) => h.includes(needle));
    });

    if (status !== "all") {
      if (status === "rejected") {
        list = list.filter((r) => ["Blocked", "Damaged"].includes(String(r.status)));
      } else {
        list = list.filter((r) => String(r.status).toLowerCase() === status.toLowerCase());
      }
    }

    if (onlyToday || dateFrom || dateTo) {
      const from = onlyToday ? todayISO() : dateFrom;
      const to   = onlyToday ? todayISO() : dateTo;
      list = list.filter((r) => {
        const d = isoDateOnly(r.created_at);
        if (!d) return false;
        if (from && d < from) return false;
        if (to && d > to) return false;
        return true;
      });
    }

    list.sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));

    const start = (page - 1) * size;
    const slice = list.slice(start, start + size);

    setRows(slice);
  }, [enrichedRows, q, status, dateFrom, dateTo, onlyToday, page]);

  const totalPages = Math.max(
    1,
    Math.ceil(
      (enrichedRows.filter((r) => {
         if (String(r.status || "").toLowerCase() === "moved") return false;
        if (String(r.notes  || "").toUpperCase() === MOVED_TAG) return false;
        const k = q.trim().toLowerCase();
        const okSearch = !k || [
          r._product_name, r._barcode, r._code, r._po_number, r._supplier,
          r._area_name, r.rack_no, r.position_no, r.status, r._dept, r._cat, r._color
        ].some((x) => String(x ?? "").toLowerCase().includes(k));
        const okStatus =
          status === "all" ||
          (status === "rejected"
            ? ["Blocked", "Damaged"].includes(String(r.status))
            : String(r.status).toLowerCase() === status.toLowerCase());
        const from = onlyToday ? todayISO() : dateFrom;
        const to   = onlyToday ? todayISO() : dateTo;
        const d = isoDateOnly(r.created_at);
        const okDate =
          !(onlyToday || dateFrom || dateTo) ||
          (!!d && (!from || d >= from) && (!to || d <= to));
        return okSearch && okStatus && okDate;
      })).length / size
    )
  );


  /* -------- open allocation modal for a row -------- */
  async function openAllocate(row) {
    const source = row?.__source;
    if (!source) return;

    setAllocRow(source);
    setAllocOpen(true);
    setIdempKey(uuid());
    setSplits([]);
const dflt = defaultPiecesForRow({
  ...source,
  _avg_piece_weight_kg: row?._avg_piece_weight_kg,
  _uom: row?._uom,
});
setPieces(dflt ? String(dflt) : "");


  // carry over enriched data + canonical IDs for the modal UI
  setAllocMeta({
    product_name: row?._product_name || "",
    code: row?._code || "",
    barcode: row?._barcode || "",
    po_number: row?._po_number || "",
    supplier: row?._supplier || "",
    uom: row?._uom || fromRowUom(source),
    color: row?._color || "",
    dept: row?._dept || "",
    dept_id: row?._dept_id ?? null,
    cat: row?._cat || "",
    cat_id: row?._cat_id ?? null,
    img: row?._img || null,
      // IDs with wide fallbacks (prefer resolved from join)
   product_id:
     row?._resolved_product_id ??
     row?._po_product_id ??
     row?._product_id ??
     source?.grn_line?.product_id ??
     source?.product_id ??
     null,
   variant_id:
     row?._resolved_variant_id ??
     row?._po_variant_id ??
     row?._variant_id ??
     source?.grn_line?.variant_id ??
     source?.variant_id ??
     null,
    po_line_id:
      row?._po_line_id ??
      source?.grn_line?.po_line_id ??
      null,
    grn_line_id:
      row?.grn_line_id ??
      source?.grn_line_id ??
      source?.grn_line?.id ??
      source?.id ??
      null,
    avg_piece_weight_kg:
      row?._avg_piece_weight_kg ??
      row?._avg_piece_weight ??
      source?.grn_line?.avg_piece_weight ??
      source?.grn_line?.avg_piece_weight_kg ??
      source?.avg_piece_weight ??
      source?.avg_piece_weight_kg ??
      undefined,
  });

    // lazy product, for image in modal
    try {
      const pid = source?.grn_line?.product_id ?? source?.product_id;
      if (pid) {
        let p = await getProduct(pid, { params: { include: 'variants,uoms' } });
        p = p?.data ?? p ?? null;
        if (p) p.image_url = absImage(p.image_url || p.thumbnail || p.image_key);
        setAllocProduct(p);
      } else {
        setAllocProduct(null);
      }
    } catch {
      setAllocProduct(null);
    }
  }

  /* -------- modal helpers -------- */
  const piecesNum = Math.max(0, Math.floor(Number(pieces || 0)));
  const sumSplits = useMemo(
    () => splits.reduce((s, r) => s + Math.max(0, Math.floor(Number(r.qty || 0))), 0),
    [splits]
  );
  const remaining = Math.max(0, piecesNum - sumSplits);

  function addSplitRow() {
    setTargetRow(splits.length);
    setPickerMode("RACK");
    setSelectedRack(null);
    setLocPickerQ("");
    setLocPickerOpen(true);
  }
  function removeSplit(i) {
    setSplits((rows) => rows.filter((_, idx) => idx !== i));
  }
  function onQtyChange(i, val) {
    const onlyDigits = String(val || "").replace(/\D+/g, "");
    setSplits((rows) => rows.map((r, idx) => (idx === i ? { ...r, qty: onlyDigits } : r)));
  }
  function equalize() {
    if (splits.length < 2) return;
    const T = piecesNum;
    if (T === 0) return;
    const m = splits.length;
    const base = Math.floor(T / m);
    let rem = T % m;
    setSplits((rows) => rows.map((r) => ({ ...r, qty: base + (rem-- > 0 ? 1 : 0) })));
  }

  useEffect(() => {
    if (!locPickerOpen) return;
    let cancelled = false;
    const run = async () => {
      setLocLoading(true);
      try {
        const params =
          pickerMode === "RACK"
            ? { type: "RACK", q: locPickerQ, active: "true", limit: 50 }
            : { type: "SHELF", parent_id: selectedRack?.id, q: locPickerQ, active: "true", limit: 100 };
        const res = await listInvLocations(params);
        const arr = res?.data ?? res ?? [];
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

  function chooseRack(rack) {
    setSelectedRack(rack);
    setLocPickerQ("");
    setPickerMode("SHELF");
  }
  async function chooseShelfForRow(rowIndex, shelf) {
    try {
      const bcRes = await getBreadcrumbs(shelf.id);
      const bc = (bcRes?.data ?? bcRes ?? []);
      const find = (type) => bc.find((x) => String(x.type).toUpperCase() === type);
      const floor = find("FLOOR")?.name || "";
      const zone  = find("ZONE")?.name || "";
      const rack  = find("RACK")?.name || "";
      const shelfName = find("SHELF")?.name || shelf.name || "";

      setSplits((rows) => {
        const next = [...rows];
        next[rowIndex] = {
          ...(next[rowIndex] || {}),
          location_id: shelf.id,
          floor, zone, rack, shelf: shelfName,
          qty: next[rowIndex]?.qty || "",
          status: next[rowIndex]?.status || statusMapFromReceiving(allocRow?.status) || "NORMAL",
        };
        return next;
      });
      setLocPickerOpen(false);
    } catch {
      alert("Could not read location path. Try another shelf.");
    }
  }

  const canCommit = Boolean(
    allocRow &&
    piecesNum > 0 &&
    sumSplits === piecesNum &&
    splits.length > 0 &&
    splits.every((r) => r.location_id != null && Math.floor(Number(r.qty || 0)) > 0)
  );

  async function doCommit() {
    if (!canCommit) {
      alert("Complete all details. Remaining must be 0 and each row must have a shelf and qty > 0.");
      return;
    }
    const src = allocRow || {};
     const grn_line_id =
   src?.grn_line_id ??
   src?.grn_line?.id ??
   allocMeta?.grn_line_id ??
  src?.id;
const product_id =
   src?.grn_line?.product_id ??
   src?.product_id ??
   allocMeta?.product_id ??
   null;
 const variant_id =
   src?.grn_line?.variant_id ??
   src?.variant_id ??
   allocMeta?.variant_id ??
   null;
    const supplier_id  = src?.grn_line?.grn?.supplier_id ?? src?.supplier_id ?? null;
    const user_id      = null;
    const uom = fromRowUom(src);
    const uiUomIsKgs = String(allocMeta?.uom || "").toUpperCase() === "KGS";
    const accepted_qty = Number(src?.accepted_qty ?? src?.qty ?? 0);
       const avg_piece_weight_kg = Number(
      allocMeta?.avg_piece_weight_kg ??
      allocMeta?.avg_piece_weight ??
      src?.grn_line?.avg_piece_weight ??
      src?.grn_line?.avg_piece_weight_kg ??
      src?.avg_piece_weight ??
      src?.avg_piece_weight_kg ??
      0
    ) || undefined;
    const payload = {
      product_id,
      variant_id,
      supplier_id,
      user_id,
      source: {
        uom,
        accepted_qty,
         ...(((uom === "KGS") || uiUomIsKgs) && avg_piece_weight_kg
     ? { avg_piece_weight_kg }
     : {}),
        entered_nos: piecesNum,
      },
      splits: splits.map((s) => ({
        to_location_id: s.location_id,
        qty_nos: Math.floor(Number(s.qty || 0)),
        status: s.status || "NORMAL",
      })),
      idempotency_key: idempKey,
    };

    try {
      const r = await commitPutawayReceiving(grn_line_id, payload);
      if (!r?.ok) throw new Error(r?.error || r?.message || "Commit failed");
      // mark this receiving row as moved without changing status
try { await updateReceiving(allocRow.id, { notes: MOVED_TAG }); } catch {}
      alert(`Put-away committed${r.batch_id ? ` (batch #${r.batch_id})` : ""}.`);
      setAllocOpen(false);
      setAllocRow(null);
      setSplits([]);
      setPieces("");
      setIdempKey(uuid());
      await load();
    } catch (e) {
      alert(e?.message || "Failed to commit put-away.");
    }
  }

  /* ---------------- UI: Allocation Modal ---------------- */
  const AllocationModal = () => {
    if (!allocOpen || !allocRow) return null;
    const uom = fromRowUom(allocRow);
    const accepted_qty = Number(allocRow?.accepted_qty ?? allocRow?.qty ?? 0);

    return (
      <div style={S.pickerMask}>
        <div style={S.modal}>
          {/* Header */}
          <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", alignItems: "center", gap: 8 }}>
            <strong>Allocate to Inventory</strong>
            <div style={{ flex: 1 }} />
             <button
   style={S.btn}
   onClick={() => {
     setAllocOpen(false);
     setAllocRow(null);
     setAllocMeta(null);
     setAllocProduct(null);
   }}
>
  <XCircle size={16}/> Close
 </button>
          </div>

          {/* Body */}
          <div style={{ padding: 12, display: "grid", gridTemplateColumns: "1fr 320px", gap: 12 }}>
            {/* Left: Splits */}
            <div>
              {/* Summary card */}
              <div style={{ border: "1px solid #E6E9EE", borderRadius: 10, padding: 12, marginBottom: 12 }}>
                <div style={{ display: "grid", gridTemplateColumns: "64px 1fr auto", gap: 12, alignItems: "center" }}>
                   <div style={S.imgBox}>
    {(allocMeta?.img || allocProduct?.image_url)
      ? <img src={allocMeta?.img || allocProduct?.image_url} alt="" style={S.img}/>
      : <span style={S.small}>IMG</span>}
  </div>
                  <div>
                      <div style={{ fontWeight: 800 }}>
    {allocMeta?.product_name
      || allocRow?.grn_line?.product_name
      || allocProduct?.name
      || `#${allocRow?.grn_line?.product_id ?? allocRow?.product_id}`}
  </div>
                     <div style={S.small}>
    PO: {allocMeta?.po_number || allocRow?.grn_line?.po_number || "—"} · Supplier: {allocMeta?.supplier || allocRow?.grn_line?.supplier_name || "—"}
  </div>
                     <div style={{ ...S.small, marginTop: 6 }}>
    Accepted: <strong>{accepted_qty}</strong> {allocMeta?.uom || uom}
  </div>

  {/* extra quick facts */}
  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6, marginTop: 8, fontSize: 12, color: "#4B5563" }}>
    <div>Code: <strong>{allocMeta?.code || "—"}</strong></div>
    <div>Barcode: <strong>{allocMeta?.barcode || "—"}</strong></div>
    <div>Color: <strong>{allocMeta?.color || "—"}</strong></div>
    <div>UOM: <strong>{allocMeta?.uom || uom}</strong></div>
    <div>Dept: <strong>{allocMeta?.dept || (allocMeta?.dept_id ? `#${allocMeta.dept_id}` : "—")}</strong></div>
    <div>Category: <strong>{allocMeta?.cat || (allocMeta?.cat_id ? `#${allocMeta.cat_id}` : "—")}</strong></div>
  </div>
                  </div>
                  <div style={{ minWidth: 220 }}>
                    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                      <label style={S.small}>Pieces to allocate (NOS)</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        style={S.input2}
                        value={pieces}
                        onChange={(e)=> setPieces(e.target.value.replace(/\D+/g, ""))}
                        placeholder="Enter total pieces"
                      />
                      <div style={{ ...S.small, textAlign: "right" }}>
                        Remaining: <strong style={{ color: remaining === 0 ? "#065F46" : "#B91C1C" }}>{remaining}</strong>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Splits table */}
              <div style={{ border: "1px solid #E6E9EE", borderRadius: 10, padding: 12 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                  <strong>Distribute to Shelves</strong>
                  <div style={{ flex: 1 }} />
                  {splits.length > 1 && (
                    <button style={S.btnSm} onClick={equalize} disabled={!piecesNum}><List size={16}/> Auto Split</button>
                  )}
                  <button style={S.btnSm} onClick={addSplitRow}><Plus size={16}/> Add Row</button>
                </div>

                <div style={S.headRow}>
                  <div>Floor</div>
                  <div>Zone</div>
                  <div>Rack</div>
                  <div>Shelf</div>
                  <div>Status</div>
                  <div style={{ textAlign: "right" }}>Qty (NOS)</div>
                  <div></div>
                </div>

                <div style={{ border: "1px solid #F3F4F6", borderTop: "none", borderRadius: "0 0 8px 8px" }}>
                  {splits.map((r, i) => (
                    <div key={i} style={S.dataRow}>
                      <div>{r.floor || "-"}</div>
                      <div>{r.zone  || "-"}</div>
                      <div>{r.rack  || "-"}</div>
                      <div>
                        {r.shelf ? (
                          <button
                            style={S.btnSm}
                            onClick={() => { setTargetRow(i); setPickerMode("RACK"); setSelectedRack(null); setLocPickerQ(""); setLocPickerOpen(true); }}
                          >
                            {r.shelf}
                          </button>
                        ) : (
                          <button
                            style={S.btnSm}
                            onClick={() => { setTargetRow(i); setPickerMode("RACK"); setSelectedRack(null); setLocPickerQ(""); setLocPickerOpen(true); }}
                          >
                            Pick shelf
                          </button>
                        )}
                      </div>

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

                      <div>
                        <input
                          type="text"
                          inputMode="numeric"
                          pattern="[0-9]*"
                          style={{ ...S.input2, textAlign: "right" }}
                          value={r.qty || ""}
                          onChange={(e) => onQtyChange(i, e.target.value)}
                          placeholder="0"
                        />
                      </div>

                      <div style={{ display: "flex", justifyContent: "flex-end" }}>
                        <button title="Remove row" onClick={() => removeSplit(i)} style={{ ...S.btnSm, justifyContent: "center", width: 40 }}>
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

                {/* footer */}
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 12 }}>
                  <div style={S.small}>
                    Idempotency Key: <span style={{ fontFamily: "monospace" }}>{idempKey}</span>
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <button
  style={S.btn}
  onClick={() => {
    setSplits([]);
    setPieces(String(defaultPiecesForRow({
      ...allocRow,
      _avg_piece_weight_kg: allocMeta?.avg_piece_weight_kg,
      _uom: allocMeta?.uom,
    }) || ""));
    setIdempKey(uuid());
  }}
>
  <XCircle size={16}/> Reset
</button>
                    <button
                      style={{ ...S.primary, opacity: canCommit ? 1 : 0.7 }}
                      disabled={!canCommit}
                      onClick={doCommit}
                    >
                      <CheckCircle2 size={16}/> Commit Put-Away
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Quick details */}
            <div style={{ border: "1px solid #E6E9EE", borderRadius: 10, padding: 12 }}>
                 <div style={{ fontWeight: 800, marginBottom: 6 }}>Line Details</div>
 <div style={S.small}>
   GRN Line: <strong>{
     allocMeta?.grn_line_id ??
     allocRow?.grn_line_id ??
     allocRow?.grn_line?.id ??
     allocRow?.id ??
     "—"
   }</strong>
 </div>
 <div style={S.small}>
   Product ID: <strong>{
     allocMeta?.product_id ??
     allocRow?.grn_line?.product_id ??
     allocRow?.product_id ??
     "—"
   }</strong>
 </div>
 <div style={S.small}>
   Variant ID: <strong>{
     allocMeta?.variant_id ??
     allocRow?.grn_line?.variant_id ??
     allocRow?.variant_id ??
     "—"
        }</strong>
 </div>
 <div style={S.small}>
   PO Line ID: <strong>{
     allocMeta?.po_line_id ??
     allocRow?.grn_line?.po_line_id ??
     "—"
   }</strong>
 </div>




              <div style={S.small}>Code: <strong>{allocMeta?.code || "—"}</strong></div>
              <div style={S.small}>Barcode: <strong>{allocMeta?.barcode || "—"}</strong></div>
              <div style={S.small}>Status: <strong>{allocRow?.status || "In Receiving"}</strong></div>
              <div style={{ height: 10 }} />
              <div style={{ fontWeight: 800, marginBottom: 6 }}>UOM</div>
              <div style={S.small}>UOM: <strong>{fromRowUom(allocRow)}</strong></div>
              <div style={S.small}>Accepted Qty: <strong>{accepted_qty}</strong></div>
              {/* ✅ show avg piece weight when KGS is in play */}
{String(allocMeta?.uom || fromRowUom(allocRow)).toUpperCase() === "KGS" && (
  <div style={S.small}>
    Avg piece wt: <strong>{allocMeta?.avg_piece_weight_kg ?? allocMeta?.avg_piece_weight ?? "—"}</strong> kg
  </div>
)}      
</div>
          </div>

          {/* Location Picker Modal (nested) */}
          {locPickerOpen && (
            <div style={S.pickerMask}>
              <div style={{ ...S.modal, width: 960, maxHeight: "70vh" }}>
                <div style={{ padding: 12, borderBottom: "1px solid #F3F4F6", display: "flex", gap: 8, alignItems: "center" }}>
                  <Search size={16}/>
                  <input
                    autoFocus
                    placeholder={pickerMode === "RACK" ? "Search rack code/name…" : "Search shelves in this rack…"}
                    value={locPickerQ}
                    onChange={(e)=>setLocPickerQ(e.target.value)}
                    style={S.input2}
                  />
                  <div style={{ flex: 1 }} />
                  {pickerMode === "SHELF" && (
                    <button style={S.btn} onClick={()=>{ setPickerMode("RACK"); setSelectedRack(null); setLocPickerQ(""); }}>
                      ← Change Rack
                    </button>
                  )}
                  <button style={S.btn} onClick={()=>setLocPickerOpen(false)}><XCircle size={16}/> Close</button>
                </div>

                <div style={{ maxHeight: "52vh", overflow: "auto", padding: 12 }}>
                  {locLoading && <div style={{ padding: 12, color: "#6B7280" }}>Loading…</div>}

                  {!locLoading && pickerMode === "RACK" && (locResults?.map?.((R) => (
                    <div key={R.id} style={{ border: "1px solid #E6E9EE", borderRadius: 8, padding: 10, marginBottom: 8, display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center" }}>
                      <div>
                        <div style={{ fontWeight: 700 }}>{R.name || "Rack"}</div>
                        <div style={S.small}>Code: {R.full_code || "—"}</div>
                      </div>
                      <div>
                        <button style={S.btn} onClick={() => chooseRack(R)}>Choose rack</button>
                      </div>
                    </div>
                  )) || null)}

                  {!locLoading && pickerMode === "SHELF" && (
                    <>
                      <div style={{ padding: "4px 0 10px", color: "#374151" }}>
                        <strong>Rack:</strong> {selectedRack?.name || selectedRack?.full_code || "—"}
                      </div>
                      {(locResults?.map?.((L) => (
                        <div key={L.id} style={{ border: "1px solid #E6E9EE", borderRadius: 8, padding: 10, marginBottom: 8, display: "grid", gridTemplateColumns: "1fr auto", gap: 10, alignItems: "center" }}>
                          <div>
                            <div style={{ fontWeight: 700 }}>{L.name || "Shelf"}</div>
                            <div style={S.small}>Code: {L.full_code || "—"}</div>
                          </div>
                          <div>
                            <button style={S.btn} onClick={() => chooseShelfForRow(targetRow, L)}>Use this shelf</button>
                          </div>
                        </div>
                      )) || null)}
                    </>
                  )}

                  {!locLoading && (!locResults || locResults.length === 0) && (
                    <div style={{ padding: 12, color: "#6B7280" }}>
                      {pickerMode === "RACK" ? "No racks found." : "No shelves in this rack."}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  /* ---------------- Render (TABLE HEADERS EXACT MATCH) ---------------- */
  return (
    <div style={S.page}>
      {/* top */}
      <div style={S.top}>
        <button style={S.btn} onClick={() => navigate("/inventory/putaway")}>
          <ArrowLeft size={16}/> Back
        </button>
        <div style={S.title}>Put-Away — Receiving</div>
        <button style={S.btn} onClick={load}><List size={16}/> Reload</button>
      </div>

      {/* filters + (optionally) bulk */}
      <div style={S.topBar}>
        {/* search */}
        <div style={{ padding:"0 8px", border:"1px solid #E6E9EE", borderRadius:8, display:"flex", alignItems:"center", gap:8, height:40 }}>
          <Search size={16} color="#6B7280"/>
          <input
            placeholder="Search product / barcode / code / PO / supplier / area / rack / position…"
            value={q}
            onChange={(e)=>{ setQ(e.target.value); setPage(1); }}
            style={{ border:"none", outline:"none", flex:1, fontSize:14 }}
          />
        </div>

        {/* date range */}
        <div style={{ display:"flex", alignItems:"center", gap:8, justifySelf:"end" }}>
          <input type="date" value={dateFrom} onChange={(e)=>{ setDateFrom(e.target.value); setOnlyToday(false); setPage(1); }} style={S.input} title="From" />
          <span>to</span>
          <input type="date" value={dateTo} onChange={(e)=>{ setDateTo(e.target.value); setOnlyToday(false); setPage(1); }} style={S.input} title="To" />
          {(dateFrom || dateTo || onlyToday) && (
            <button style={S.pagerBtn} onClick={clearDates}>Clear</button>
          )}
        </div>

        {/* received today */}
        <div style={S.pillsRow}>
          <div
            role="button"
            onClick={() => { setOnlyToday(true); setDateFrom(""); setDateTo(""); setPage(1); }}
            style={S.pill(onlyToday)}
            title="Show entries received today"
          >
            Received Today
          </div>
        </div>

        {/* status */}
        <div style={{ justifySelf:"end" }}>
          <select
            value={status}
            onChange={(e)=>{ setStatus(e.target.value); setPage(1); }}
            style={S.input}
            title="Status"
          >
            <option value="all">All status</option>
            <option>In Receiving</option>
            <option>Blocked</option>
            <option value="rejected">Rejected</option>
            <option>Damaged</option>
            <option>Moved</option>
          </select>
        </div>
      </div>

      {/* table — HEADERS EXACTLY LIKE StockinReceiving */}
      <div className="ui-card" style={S.card}>
        <div style={S.tableWrap}>
          <table style={S.table}>
            <thead style={S.thead}>
              <tr>
                <th style={{ ...S.th, width: 160 }}>PO #</th>
                <th style={{ ...S.th, width: 220 }}>Supplier</th>
                <th style={{ ...S.th, width: 120 }}>Dept</th>
                <th style={{ ...S.th, width: 140 }}>Category</th>
                <th style={{ ...S.th, width: 60 }}>Image</th>
                <th style={{ ...S.th, minWidth: 280 }}>Product</th>
                <th style={{ ...S.th, width: 90 }}>Color</th>
                <th style={{ ...S.th, width: 80 }}>UOM</th>
                <th style={{ ...S.th, width: 120, textAlign:"right" }}>Qty</th>
                <th style={{ ...S.th, width: 160 }}>Area</th>
                <th style={{ ...S.th, width: 120 }}>Rack</th>
                <th style={{ ...S.th, width: 120 }}>Position</th>
                <th style={{ ...S.th, width: 120 }}>Status</th>
                <th style={{ ...S.th, width: 180 }}>Received On</th>
                <th style={{ ...S.th, width: 180, textAlign:"right" }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    {Array.from({ length: 15 }).map((__, j) => (
                      <td key={j} style={S.td}>
                        <div style={{ height: 14, width: 120, background:"#F3F4F6", borderRadius:4 }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : rows.length === 0 ? (
                <tr><td colSpan={15} style={{ padding: 24, textAlign:"center", color:"#6B7280" }}>No records.</td></tr>
             ) : rows.map((r) => {
  const s = S.statusPill(r.status);
  const label = statusLabel(r.status);
  return (
    <tr key={r.id}>
                   
                    <td style={S.td}>{r._po_number || "—"}</td>
                    <td style={S.td}>{r._supplier || "—"}</td>
                    <td style={S.td}>{r._dept || (r._dept_id ? `#${r._dept_id}` : "—")}</td>
                    <td style={S.td}>{r._cat || (r._cat_id ? `#${r._cat_id}` : "—")}</td>

                    {/* Image */}
                    <td style={S.td}>
                      <div style={S.imgBox}>
                        {r._img
                          ? <img src={r._img} alt="" style={S.img}/>
                          : <span style={{ ...S.small, fontWeight:700 }}>
                              {String(r._product_name || "").slice(0,1) || "•"}
                            </span>}
                      </div>
                    </td>

                    {/* Product + Allocate entry point */}
                    <td style={S.td}>
                      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                        <div>
                          <div style={{ fontWeight:700, maxWidth: 360, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                            {r._product_name || `#${r._product_id || r.__source?.product_id || ""}`}
                          </div>
                          <div style={S.small}>
                            {r._code ? `${r._code}` : ""}{r._code && (r._barcode ? " · " : "")}{r._barcode || ""}
                          </div>
                          
                        </div>
                      </div>
                    </td>

                    {/* Color / UOM / Qty / Area / Rack / Position / Status / Date */}
                    <td style={S.td}>{r._color || "—"}</td>
                    <td style={S.td}>{r._uom || "—"}</td>
                    <td style={{ ...S.td, textAlign:"right" }}>{(r.accepted_qty ?? 0).toFixed(3)}</td>
                    <td style={S.td}>{r._area_name || (r.location_area_id ? `#${r.location_area_id}` : "—")}</td>
                    <td style={S.td}>{r.rack_no || "—"}</td>
                    <td style={S.td}>{r.position_no || "—"}</td>
                    <td style={S.td}><span style={S.tag(s)}>{label}</span></td>
                    <td style={S.td}>{fmtDateTime(r.created_at)}</td>
                    <td style={{ ...S.td, textAlign:"right" }}>
  <button
    style={{ ...S.primary, padding: "6px 10px", height: 32 }}
    onClick={() => openAllocate(r)}
    title="Allocate this received line to shelves"
  >
    <Package size={14}/> Allocate
  </button>
</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* pager (same layout) */}
        <div style={S.pager}>
          <button
            style={S.pagerBtn}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page <= 1}
          >
            Prev
          </button>
          <div>Page {page} of {totalPages}</div>
          <button
            style={S.pagerBtn}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page >= totalPages}
          >
            Next
          </button>
        </div>
      </div>

      {err && <div style={{ marginTop: 10, color:"#B91C1C" }}>{err}</div>}

      {/* allocation modal */}
      <AllocationModal />
    </div>
  );
}
