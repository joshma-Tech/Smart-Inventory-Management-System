// src/pages/SalesEditor.jsx
import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, Save, CheckCircle2, XCircle, Settings, 
  Plus, Search, Barcode, Trash2, Building2, User, Calendar as CalendarIcon, FileDown, CreditCard, Pencil
} from 'lucide-react';

import {
  // Sales
  createSalesBill, updateSalesBill, getSalesBill, recomputeSalesBill,
  addSalesLine, updateSalesLine, deleteSalesLine,
  addSalesCharge, updateSalesCharge, deleteSalesCharge,
  addSalesReceipt, deleteSalesReceipt, exportSalesBill,
  listSalesLines, listSalesCharges, listSalesReceipts,  getSellable, fulfillSale,

  // Catalog
 listProducts, getProduct, listVariants, listUoms, getPricebook, PRODUCT_BASE,

  // Customers

  listCustomers, getCustomer, listBranches, listContacts, listShipping, CUSTOMER_BASE,

  // media helpers
  productMediaURL,
} from '../api.js';

/* ---------------- utils ---------------- */
const round2 = (x) => Math.round((Number(x) + Number.EPSILON) * 100) / 100;
const INR = (n) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(Number(n || 0));
const todayISO = () => new Date().toISOString().slice(0, 10);
// AFTER — understands content/products + nested variants
const pickArr = (r) => {
  if (Array.isArray(r)) return r;

  // common direct keys
  for (const k of ['data','rows','items','results','content','products']) {
    if (Array.isArray(r?.[k])) return r[k];
  }

  // nested under data
  if (Array.isArray(r?.data)) return r.data;
  for (const k of ['content','items','results','rows','products']) {
    if (Array.isArray(r?.data?.[k])) return r.data[k];
  }

  return [];
};
const clamp = (n, min, max) => Math.min(Math.max(Number(n || 0), min), max);
const clampPct = (v) => Math.min(Math.max(Number(v || 0), 0), 100);
const clampAmt = (v, max) => Math.min(Math.max(Number(v || 0), 0), Number(max || 0));
const prettyNum = (v) => { const n = Number(v); if (!isFinite(n) || n === 0) return ''; return String(n).replace(/(\.\d*?[1-9])0+$/, '$1').replace(/\.0+$/, ''); };



// line helpers
const lineBase = (L) => Number(L.unit_price || 0) * Number(L.qty || 0);
const lineAmtFromPct = (pct, L) => round2(lineBase(L) * clampPct(pct) / 100);
const linePctFromAmt = (amt, L) => {
  const base = lineBase(L);
  return base ? round2(clampAmt(Number(amt || 0), base) / base * 100) : 0;
};

// image helper
const absImage = (src) => {
  if (!src) return '';
  if (typeof src !== 'string') return '';
  if (/^https?:\/\//i.test(src)) return src;
  if (src.startsWith('/product/media/')) return src;
  return productMediaURL(src);
};

// tiny badge
const StatusBadge = ({ value }) => {
  const s = String(value || '').toLowerCase();
  const map = {
    draft:     { bg: '#FFF7E6', text: '#D97706' },
    issued:    { bg: '#ECFDF5', text: '#047857' },
    confirmed: { bg: '#ECFDF5', text: '#047857' },
    paid:      { bg: '#E6FFFA', text: '#0F766E' },
    cancelled: { bg: '#FEF2F2', text: '#B91C1C' },
     unpaid:    { bg:'#ECFDF5', text:'#047857' },
  };
  const { bg, text } = map[s] || { bg: '#EEF2FF', text: '#4F46E5' };
  return (
    <span style={{ display:'inline-block', padding:'2px 8px', borderRadius:999, fontSize:12, fontWeight:700, background:bg, color:text }}>
      {s.charAt(0).toUpperCase() + s.slice(1)}
    </span>
  );
};

// quick totals from lines (client-side preview; server stays source of truth)
const useLineAgg = (lines, isGST) => useMemo(() => {
  let discountTotal = 0, taxableTotalLines = 0, taxTotal = 0, lineAmountTotal = 0;
  for (const L of lines || []) {
    const qty = Number(L.qty || 0);
    const unit = Number(L.unit_price || 0);
    const dtype = String(L.discount_type || 'NONE').toUpperCase();
    const dval = Number(L.discount_value || 0);
    const r = Number(L.gst_rate || 0);

    let perUnitDiscount = 0;
    if (dtype === 'PERCENT') perUnitDiscount = unit * clampPct(dval) / 100;
    else if (dtype === 'AMOUNT') perUnitDiscount = clampAmt(dval, unit);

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

/* ---------------- component ---------------- */
export default function SalesEditor({ mode = 'create', company = null }) {
  const navigate = useNavigate();
  const params = useParams();
  const isEditingExisting = mode === 'edit' && params?.id;

  // header + children
  const [bill, setBill] = useState(null);
  const [lines, setLines] = useState([]);
  const [charges, setCharges] = useState([]);
  const [receipts, setReceipts] = useState([]);
  const agg = useLineAgg(lines, true); // or use isGST if you keep it

  // pickers
  const [pickCustomerOpen, setPickCustomerOpen] = useState(false);
  const [customerQuery, setCustomerQuery] = useState('');
  const [customerResults, setCustomerResults] = useState([]);
  const [custLoading, setCustLoading] = useState(false);
  const custDebounceRef = useRef(0);

  const [itemOpen, setItemOpen] = useState(false);
  const [itemQ, setItemQ] = useState('');
  const [barcode, setBarcode] = useState('');
  const [itemResults, setItemResults] = useState([]);
  const [itemLoading, setItemLoading] = useState(false);
  const itemDebounceRef = useRef(0);

  // product detail + variant/uom pick
  const [productDetail, setProductDetail] = useState(null);
  const [selectorProduct, setSelectorProduct] = useState(null);
  const [variantOpen, setVariantOpen] = useState(false);
  const [uomOpen, setUomOpen] = useState(false);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const variantIdRef = useRef(null);
  const [selectedUomId, setSelectedUomId] = useState(null);
  const [priceOptions, setPriceOptions] = useState([]);
const [priceOpen, setPriceOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);


  // ── live sellable cache (key = `${product_id}:${variant_id ?? 'null'}`)
  const [sellableMap, setSellableMap] = useState({});
  const sellTimerRef = useRef(null);
  const sellKey = (pId, vId) => `${Number(pId) || 0}:${vId == null ? 'null' : Number(vId)}`;
  const lineKey = (L) => sellKey(L.product_id, L.variant_id ?? L.product_variant_id ?? null);



  // --- UOM picker state (fix Hooks-in-JSX issue) ---
const [uomChoices, setUomChoices] = useState([]);
const [uomLoading, setUomLoading] = useState(false);
// near other selectors
const [selectedUomMasterId, setSelectedUomMasterId] = useState(null);
const cleanScan = (s) => (s || '').replace(/[\r\n\t]/g, '').trim();
// AFTER — strip all non-digits, then test length
const looksLikeBarcode = (s) => /^\d{6,}$/.test((s || '').replace(/\D+/g, ''));
const MIN_Q = 3; // don’t query for super-short text

useEffect(() => {
  (async () => {
    if (!uomOpen || !productDetail) return;
    setUomLoading(true);
    try {
      const rows = await loadUomsForVariant(productDetail.id, selectedVariantId);
      setUomChoices(rows || []);
    } finally {
      setUomLoading(false);
    }
  })();
}, [uomOpen, productDetail?.id, selectedVariantId]);
// keep a copy of the selected customer's full object
const [activeCustomer, setActiveCustomer] = useState(null);

// picker for branch/contact/address
const [showCustDetailPicker, setShowCustDetailPicker] = useState(false);
const [branchList, setBranchList]   = useState([]);
const [contactList, setContactList] = useState([]);
const [shipList, setShipList]       = useState([]);

const [selBranchId, setSelBranchId]   = useState(null);
const [selContactId, setSelContactId] = useState(null);
const [selShipId, setSelShipId]       = useState(null);


 // cache UOM names to render qty chips
const uomCacheRef = useRef(new Map());
// eslint-friendly: only setter is used to force a repaint
const [, setUomVersion] = useState(0);
const uomLabel = (id) => uomCacheRef.current.get(Number(id)) || '';

const rememberUoms = (rows = []) => {
  let touched = false;
  rows.filter(Boolean).forEach(u => {
    const mapId =
      u?.id ?? u?.product_uom_id ?? u?.uom_map_id ?? u?.sell_uom_map_id ??
      u?.sell_uom_id ?? u?.uom_id ?? u?.unit_id ?? null;

    const masterId =
      u?.sell_uom_master_id ?? u?.sell_uom_id ?? u?.uom_id ??
      u?.unit_id ?? u?.master_uom_id ?? null;

    const label = u.sell_uom || u.name || u.code || u.label || String(masterId ?? mapId ?? '');

    if (mapId != null && !uomCacheRef.current.has(Number(mapId))) {
      uomCacheRef.current.set(Number(mapId), String(label));
      touched = true;
    }
    if (masterId != null && !uomCacheRef.current.has(Number(masterId))) {
      uomCacheRef.current.set(Number(masterId), String(label));
      touched = true;
    }
  });
  if (touched) setUomVersion(v => v + 1); // force repaint so UOM labels appear after refresh
};

  // UI toggles
// UI toggles
const [showAddCharge, setShowAddCharge] = useState(false);
const [chargeForm, setChargeForm] = useState({ label: '', amount: '', gst_rate: 0 });
const [searchMode, setSearchMode] = useState('name'); // 'name' | 'barcode'
// payment modal state
const [payOpen, setPayOpen] = useState(false);
const [payMode, setPayMode] = useState('cash'); // 'cash' | 'eftpos' | 'split'
const [payCash, setPayCash] = useState('');
const [payCard, setPayCard] = useState('');
  // Address modal
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [addressForm, setAddressForm] = useState({
    bill_to_street: '', bill_to_city: '', bill_to_state: '', bill_to_postal_code: '', bill_to_country: '',
    ship_to_street: '', ship_to_city: '', ship_to_state: '', ship_to_postal_code: '', ship_to_country: '',
  });

  // meta inputs
// meta inputs
//const [invoiceNumber, setInvoiceNumber] = useState('');

  const isGST = (bill?.tax_regime || 'GST') === 'GST';
 // Allow editing unless the bill is finalized
const s = String(bill?.status || '').toLowerCase();
const canEdit = ['quotation', 'unpaid'].includes(s);
const isPaid = s === 'paid';
 const hasLines = lines.length > 0;
 const paidTotal = useMemo(
  () => (receipts || []).reduce((a, r) => a + Number(r.amount || 0), 0),
  [receipts]
);

// step-by-step customer detail wizard
const [custStep, setCustStep] = useState(null); // 'branch' | 'ship' | 'contact' | null
// reuse your showCustDetailPicker as the “wizard open” flag




// lookup helpers
const findBranch = (id) => branchList.find(x => Number(objId(x)) === Number(id)) || null;
const findContact= (id) => contactList.find(x => Number(objId(x)) === Number(id)) || null;
const findShip   = (id) => shipList.find(x => Number(objId(x)) === Number(id)) || null;

const addrOf = (obj = {}) => ({
  street: obj?.street || obj?.line1 || obj?.address_line1 || null,
  city: obj?.city || null,
  state: obj?.state || obj?.state_name || null,
  postal_code: obj?.postal_code || obj?.zip || obj?.pincode || null,
  country: obj?.country || null,
  state_code: obj?.state_code || obj?.code || null,
});

const objId = (o) => o?.id ?? o?.customer_id ?? o?.branch_id ?? o?.contact_id ?? o?.shipping_id ?? null;

async function fetchShipListForBranch(branchId) {
  if (!branchId) return [];
  try {
    const rows = pickArr(await listShipping(branchId));
    return rows;
  } catch (e) {
    console.error('listShipping failed', e);
    return [];
  }
}

async function openCustStep(step) {
  // ensure we have customer and the lists from dedicated endpoints
 const cid = bill?.customer_id ?? objId(activeCustomer);
 if (cid) {
    try {
      if (!activeCustomer) {
         const r = await getCustomer(cid);
        setActiveCustomer(r?.data ?? r ?? {});
      }

      const branches = pickArr(await listBranches(cid)).map(b => ({ ...b, id: objId(b) }));
     const contacts = pickArr(await listContacts(cid)).map(c => ({ ...c, id: objId(c) }));

      setBranchList(branches);
      setContactList(contacts);

      const initialBranchId = (selBranchId ?? bill?.customer_branch_id ?? branches[0]?.id ?? null);
      if (selBranchId == null) setSelBranchId(initialBranchId);

      const ships = initialBranchId ? pickArr(await listShipping(initialBranchId)) : [];
      setShipList(ships);

      if (selShipId == null) setSelShipId(ships[0]?.id ?? null);
      if (selContactId == null) setSelContactId(contacts[0]?.id ?? null);
    } catch (e) {
      console.error('openCustStep load failed', e);
    }
  }

  setCustStep(step);
  setShowCustDetailPicker(true);
}

// auto-advance logic (preselect if single/none)
async function advanceFrom(step) {
  const nxt = step === 'branch' ? 'ship' : step === 'ship' ? 'contact' : null;
  if (nxt) {
    setCustStep(nxt);
  } else {
    setShowCustDetailPicker(false);
    setCustStep(null);
  }
}

async function applyBranchSelection() {
  const B = findBranch(selBranchId);

  // Prefer the branch object itself (flat address_line1, city, state, …)
  // Fallback to nested B.address or customer-level addresses
  const billAddr = addrOf(B || B?.address || activeCustomer?.billing_address || activeCustomer?.address || {});
  const patch = {
    customer_branch_id: B?.id ?? null,
    bill_to_street: billAddr.street,
    bill_to_city: billAddr.city,
    bill_to_state: billAddr.state,
    bill_to_postal_code: billAddr.postal_code,
    bill_to_country: billAddr.country,
    customer_state_code: billAddr.state_code || null,
  };

  // write bill-to now
  await onHeaderChange(patch);

  // refresh ship-to options for this branch and preselect the first one
  const ships = B?.id ? await fetchShipListForBranch(B.id) : [];
  setShipList(ships);
  setSelShipId(ships[0]?.id ?? null);

  await advanceFrom('branch');
}

async function getMrpChoices(productId, variantId, sellUomMasterId) {
  try {
    const res = await getPricebook(productId);
    const rows = pickArr(res) || [];

    const matches = rows.filter(r => {
      const vid =
        r.variant_id ??
        r.product_variant_id ??
        r.variantId ??
        null;

      const uom =
        r.sell_uom_master_id ?? // ← add this
        r.sell_uom_id ??
        r.uom_master_id ??      // ← add this
        r.uom_id ??
        r.unit_id ??
        r.product_uom_id ??
        null;

      // Treat nulls in pricebook as “applies to all”
      const vOk = (variantId == null) || (vid == null) || Number(vid) === Number(variantId);
      const uOk = (sellUomMasterId == null) || (uom == null) || Number(uom) === Number(sellUomMasterId);
      return vOk && uOk;
    });

    const vals = new Set();
    const take = (x) => { const n = Number(x); if (Number.isFinite(n) && n > 0) vals.add(round2(n)); };

    for (const r of matches) {
      // accept more possible price field names
      [
        r.mrp_inclusive, r.mrp,
        r.price_inclusive, r.price_incl, r.price_inc, // common variants
        r.selling_price,                               // some backends
        r.price, r.value, r.rate
      ].forEach(take);
    }

    const out = Array.from(vals.values());
    if (out.length) return out;
  } catch (e) {
    console.warn('getMrpChoices -> fallback', e);
  }

  return collectMrpOptions(productDetail || {}, variantId, sellUomMasterId);
}

async function applyShipSelection() {
  const SAddr = findShip(selShipId);
  const shipAddr = addrOf(SAddr || {});
  const patch = {
    ship_to_street: shipAddr.street, ship_to_city: shipAddr.city, ship_to_state: shipAddr.state,
    ship_to_postal_code: shipAddr.postal_code, ship_to_country: shipAddr.country,
  };
  await onHeaderChange(patch);
  await advanceFrom('ship');
}

async function applyContactSelection() {
  const C = findContact(selContactId);
  const patch = {
    customer_phone: (C?.phone || C?.mobile || bill?.customer_phone || null),
    customer_email: (C?.email || bill?.customer_email || null),
  };
  await onHeaderChange(patch);
  await advanceFrom('contact');
}
const due = Math.max(0, Number(bill?.grand_total || 0) - paidTotal);

// put this under the other tiny utils
function extractLines(obj) {
  const cands = [obj?.lines, obj?.line_items, obj?.sales_lines, obj?.lineItems, obj?.items];
  for (const c of cands) {
    if (Array.isArray(c)) return c;
    if (c && (Array.isArray(c.data) || Array.isArray(c.rows) || Array.isArray(c.items))) {
      return c.data || c.rows || c.items;
    }
  }
  return [];
}


// robust array picker
function pickList(x) {
  if (Array.isArray(x)) return x;
  if (x && Array.isArray(x.data)) return x.data;
  if (x && Array.isArray(x.rows)) return x.rows;
  if (x && Array.isArray(x.items)) return x.items;
  if (x && Array.isArray(x.results)) return x.results;
  if (x && Array.isArray(x.content)) return x.content;
  if (x?.data && Array.isArray(x.data.content)) return x.data.content;
  return [];
}

// existing extractor, now using pickList and covering more keys
function extractLines(obj) {
  const cands = [obj?.lines, obj?.line_items, obj?.sales_lines, obj?.lineItems, obj?.items];
  for (const c of cands) {
    const arr = pickList(c);
    if (arr.length) return arr;
  }
  return [];
}

// ensure each line has an `id` the UI can use
function normalizeLines(arr = []) {
  return arr.map(l => (l && l.id == null)
    ? { ...l, id: l.line_id ?? l.sales_line_id ?? l.item_id ?? l.uuid ?? l._id ?? null }
    : l
  );
}
  /* ------------- styles ------------- */
 //            No   Item                     HSN   QTY    UOM   MRP   DISC   TAX   AMT
const GRID_GST   = '40px minmax(160px,1fr) 160px 120px 120px 140px 160px 120px 150px 110px'; // + Live Qty
const GRID_LOCAL = '40px minmax(160px,1fr) 120px 120px 150px 150px 110px';                   // + Live Qty

  const S = {
    page: { padding: 16, fontFamily: `Inter, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial`, color: '#111827' },
    top: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
    titleWrap: { display: 'flex', alignItems: 'center', gap: 10 },
    backBtn: { display: 'inline-flex', alignItems: 'center', gap: 8, border: '1px solid #E6E9EE', background: '#fff', borderRadius: 8, padding: '8px 12px', cursor: 'pointer' },
    title: { fontSize: 22, fontWeight: 800 },
    badge: { padding: '2px 8px', borderRadius: 999, fontSize: 12, fontWeight: 700, background: isGST ? '#ECFDF5' : '#F5F3FF', color: isGST ? '#065F46' : '#4C1D95' },
    actions: { display: 'flex', gap: 8, alignItems: 'center' },
    btn: { padding: '10px 14px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, height: 40 },
    btnPrimary: { padding: '10px 14px', borderRadius: 8, border: 'none', background: '#5B21B6', color: '#fff', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700, height: 40 },

    strip: { display: 'grid', gridTemplateColumns: '1.2fr 1.2fr 0.9fr', gap: 12, marginBottom: 12 },
    card: { border: '1px solid #E6E9EE', borderRadius: 8, background: '#fff' },
    cardHead: { padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 8 },
    cardBody: { padding: 12 },
    small: { fontSize: 12, color: '#6B7280' },
    input: { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' },
    smallInput: { width: 140, padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff', textAlign: 'left' },
    select: { width: '100%', padding: '8px 10px', borderRadius: 8, border: '1px solid #E6E9EE', background: '#fff' },

 grid: {
   display: 'grid',
   gridTemplateColumns: 'minmax(0,1fr)',  // stack: table first, totals below
   gap: 12,
 },
  
 tableCard: {
   border: '1px solid #E6E9EE',
   borderRadius: 8,
   background: '#fff',
   overflowX: 'auto',   // allow horizontal scroll if needed
   overflowY: 'hidden',
 },
 headCell: { padding: '10px 12px', background: '#F3F4F6', borderBottom: '1px solid #E6E9EE', borderRight: '1px solid #E6E9EE', fontWeight: 700, textAlign: 'left' },
    headCellLast: { padding: '10px 12px', background: '#F3F4F6', borderBottom: '1px solid #E6E9EE', fontWeight: 700, textAlign: 'left' },
    rowGrid: (gst) => ({ display: 'grid', gridTemplateColumns: gst ? GRID_GST : GRID_LOCAL, alignItems: 'center' }),
    bodyCell: { padding: '8px 12px', borderRight: '1px solid #E6E9EE' },
    bodyCellLast: { padding: '8px 12px' },

    dashedAdd: { border: '2px dashed #9CA3AF', borderRadius: 8, padding: 10, margin: 10, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#374151', fontWeight: 700, cursor: 'pointer' },
    scanBtn: { display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, border: '1px solid #E6E9EE', height: 40, borderRadius: 8, background: '#fff', padding: '0 12px', cursor: 'pointer', marginRight: 10 },

    rightCard: { border: '1px solid #E6E9EE', borderRadius: 8, background: '#fff', padding: 12 },
    sectionTitle: { fontWeight: 800, fontSize: 14, marginBottom: 8 },

    pickerMask: { position: 'fixed', inset: 0, background: 'rgba(17,24,39,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 },
    modal: { width: 780, maxWidth: '95vw', maxHeight: '80vh', overflow: 'auto', background: '#fff', borderRadius: 10, border: '1px solid #E6E9EE', boxShadow: '0 10px 30px rgba(2,6,23,0.15)' },

    colorPill: { padding: '2px 8px', borderRadius: 6, border: '1px solid #E6E9EE', background: '#F9FAFB', fontSize: 12, fontWeight: 600, color: '#374151' },

    railCard: { border:'1px solid #E6E9EE', borderRadius:8, background:'#fff', overflow:'hidden', position:'sticky', top:12, alignSelf:'start' },
    railHead: { padding:'10px 12px', background:'#F3F4F6', fontWeight:700, borderBottom:'1px solid #E6E9EE', textAlign:'center' },
    railRow:  { display:'grid', gridTemplateColumns:'1fr auto', gap:6, padding:'8px 10px', borderBottom:'1px solid #F3F4F6' },

        // --- Live Qty styling additions ---
    liveQtyCell: {
      padding: '8px 12px',
      borderLeft: '1px solid #E6E9EE', // vertical separator before Live Qty col
      fontWeight: 800,
      color: '#B91C1C',                // bold red numbers
      textAlign: 'left',
    },
    liveQtyMuted: { color: '#6B7280', fontWeight: 600 }, // for the em-dash
    zeroRowBg: { background: '#FEF2F2' },               // highlight whole row when live qty is 0
  
 compactCols: '1fr 80px 84px 30px',        // label | amount | GST | X
  inputXS: {
    width: '100%',
    padding: '6px 8px',
    borderRadius: 6,
    border: '1px solid #E6E9EE',
    background: '#fff',
    textAlign: 'right',
  },
  selectXS: {
    width: '100%',
    padding: '6px 8px',
    borderRadius: 6,
    border: '1px solid #E6E9EE',
    background: '#fff',
  },
  rightJustify: { justifySelf: 'end' },

};

  /* ------------- data loaders ------------- */

// stop re-trying if the backend rejects total queries
const sellableErrorRef = useRef(false);

// Normalize whatever the server returns into { [key]: { sellable: number } }
function coerceMapFromRows(rows) {
  // Object keyed by line key
  if (rows && !Array.isArray(rows) && typeof rows === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(rows)) {
      if (v == null) { out[k] = { sellable: 0 }; continue; }
      if (typeof v === 'number') { out[k] = { sellable: Number(v) }; continue; }
      if (Array.isArray(v?.locations)) {
        const sum = v.locations
          .map(x => Number(x?.sellable ?? x?.available ?? 0))
          .reduce((a, b) => a + b, 0);
        out[k] = { sellable: sum };
        continue;
      }
      out[k] = { sellable: Number(v.sellable ?? v.total_sellable ?? v.available ?? 0) };
    }
    return out;
  }

  // Array of rows
  if (Array.isArray(rows)) {
    const out = {};
    for (const r of rows) {
      const k = r?.key ?? sellKey(r?.product_id, r?.variant_id ?? r?.product_variant_id ?? null);
      if (!k) continue;
      const sum = Array.isArray(r?.locations)
        ? r.locations.map(x => Number(x?.sellable ?? x?.available ?? 0)).reduce((a, b) => a + b, 0)
        : Number(r?.sellable ?? r?.total_sellable ?? r?.available ?? 0);
      out[k] = { sellable: sum };
    }
    return out;
  }
  return {};
}

// Ask backend for TOTALS using several common conventions; bail if all fail.
async function getTotalsForKeys(keysCsv) {
  const tries = [
    { keys: keysCsv, aggregate: 'total' },
    { keys: keysCsv, totals: 1 },
    { keys: keysCsv, scope: 'total' },
    { keys: keysCsv, location_id: 'all' },
    { keys: keysCsv, location_id: 'total' },
    { keys: keysCsv, location_id: 0 },
    { keys: keysCsv, location_id: -1 },
  ];

  for (const params of tries) {
    try {
      const res = await getSellable(params);
      const rows = res?.data?.rows ?? res?.rows ?? res?.data ?? res;
      const map = coerceMapFromRows(rows);
      if (Object.keys(map).length) return map;
    } catch (e) {
      const status = e?.response?.status ?? e?.status ?? 0;
      // keep trying other shapes, but don't crash the UI
      if (status === 400) continue;
    }
  }

  // Backend truly requires a location; remember and stop polling.
  sellableErrorRef.current = true;
  return {};
}

// 🔎 put this near your other tiny utils
const invoiceNo = (b) => {
  if (!b) return '';
  const candidates = [
    b.invoice_number, b.bill_number, b.invoice_no, b.invoiceNo,
    b.number, b.doc_no, b.doc_number, b.ref_no, b.reference_number,
    b.sequence, b.serial, b.display_number, b.display_no,
  ];
  const first = candidates.find(v => v != null && String(v).trim() !== '');
  return first ? String(first) : '';
};

 const refreshSellable = useCallback(async () => {
   if (sellableErrorRef.current) return; // don't hammer after hard failure
   const keys = Array.from(new Set((lines || [])
     .filter(l => l?.product_id != null)
     .map(lineKey)));
   if (!keys.length) { setSellableMap({}); return; }
   const map = await getTotalsForKeys(keys.join(','));
   setSellableMap(map); }, [lines]);

  // Poll every 5s (and on mount/line changes)
  useEffect(() => {
    if (!bill?.id) return;
    refreshSellable();
    if (sellTimerRef.current) clearInterval(sellTimerRef.current);
    sellTimerRef.current = setInterval(refreshSellable, 5000);
    return () => { if (sellTimerRef.current) clearInterval(sellTimerRef.current); };
  }, [
    bill?.id,
    // re-wire when the set of sellable keys changes
    lines.map(l => `${l.product_id}:${l.variant_id ?? l.product_variant_id ?? 'null'}`).join('|'),
    refreshSellable
  ]);

  useEffect(() => {
  if (!bill?.id) return;
  const alreadyPaid = Number(bill?.grand_total || 0) - paidTotal <= 0;
  if (alreadyPaid) { maybeFulfill(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [bill?.id]);


 const refetchAll = useCallback(async (idOverride) => {
   const id = idOverride ?? bill?.id ?? params?.id;
   if (!id) return;
   const { bill: B, lines: L, charges: C, receipts: R } = await fetchAllParts(id);
   setBill(B || null);
   setLines(L || []);
   setCharges(C || []);
   setReceipts(R || []);
 }, [bill?.id, params?.id]);

useEffect(() => {
  let alive = true;
  (async () => {
    if (!isEditingExisting) return;
    try {
      const { bill: B, lines: L, charges: C, receipts: R } = await fetchAllParts(params.id);
      if (!alive) return;
      setBill(B || null);
      setLines(L || []);
      setCharges(C || []);
      setReceipts(R || []);
    //  setInvoiceNumber(B?.invoice_number || B?.bill_number || '');
    } catch (e) {
      if (!alive) return;
      alert(e?.message || 'Failed to load sale.');
    }
  })();
  return () => { alive = false; };
}, [isEditingExisting, params?.id]);

  async function onHeaderChange(patch) {
    if (!bill?.id) return;
    setBill({ ...bill, ...patch });
    await updateSalesBill(bill.id, patch);
    await recomputeSalesBill(bill.id);
    await refetchAll();
  }

 async function fetchAllParts(id) {
  const [H, Ls, Cs, Rs] = await Promise.all([
    getSalesBill(id),
    listSalesLines(id).catch(() => null),
    listSalesCharges(id).catch(() => null),
    listSalesReceipts(id).catch(() => null),
  ]);

  const billObj = H?.data ?? H ?? {};

  return {
    bill: billObj,
    lines: normalizeLines(Ls ? pickArr(Ls) : extractLines(billObj)),
    charges: Cs ? pickArr(Cs)
                : (Array.isArray(billObj?.charges) ? billObj.charges : extractLines(billObj?.charges || {})),
    receipts: Rs ? pickArr(Rs)
                 : (Array.isArray(billObj?.receipts) ? billObj.receipts : []),
  };
}
async function pasteFromClipboard() {
  try {
    const txt = await navigator.clipboard.readText();
    const t = cleanScan(txt);
    if (!t) { alert('Clipboard is empty.'); return; }
    setItemOpen(true);
    setItemQ(t);
    setBarcode(looksLikeBarcode(t) ? t : '');
  } catch {
    alert('Clipboard blocked by the browser. Click the search box and press ⌘V.');
  }
}


// Sum helper
const sum = (arr, pick = x => x) => (arr || []).reduce((a, b) => a + Number(pick(b) || 0), 0);

// Build payload for /inventory/management/sales/fulfill
function makeFulfillPayload(billState, lineState) {
  const grouped = new Map();
  for (const L of lineState || []) {
    const pid = Number(L.product_id);
    if (!pid) continue;
    const vid = L.variant_id ?? L.product_variant_id ?? null;
    const key = `${pid}:${vid == null ? 'null' : Number(vid)}`;
    const qty = Number(L.qty || 0);
    if (qty <= 0) continue;
    if (!grouped.has(key)) grouped.set(key, { product_id: pid, variant_id: vid, qty_nos: 0 });
    grouped.get(key).qty_nos += qty;
  }
  return {
    bill_id: billState.id,
    idempotency_key: `sale-fulfill:${billState.id}`, // stable → backend idempotency handles repeats
    user_id: billState?.created_by ?? null,
    lines: Array.from(grouped.values()),
  };
}

// Recompute → reload → if fully paid, call inventory fulfillment
const maybeFulfill = async () => {
  if (!bill?.id) return;

  // Always recompute first so totals/due are correct
  await recomputeSalesBill(bill.id);
  const { bill: freshBill, lines: freshLines, receipts: freshReceipts } = await fetchAllParts(bill.id);
  setBill(freshBill); setLines(freshLines); setReceipts(freshReceipts);

  if (!freshLines.length) return; // nothing to fulfill

  const paid = sum(freshReceipts, r => r.amount);
  const dueNow = Math.max(0, Number(freshBill?.grand_total || 0) - paid);
  if (dueNow > 0) return;        // not fully paid → skip

  try {
    await fulfillSale(makeFulfillPayload(freshBill, freshLines));
    // optional: ensure status reflects reality if your backend doesn't auto-update:
    // try { await updateSalesBill(freshBill.id, { status: 'paid' }); } catch {}
    await refetchAll(freshBill.id);  // pull latest + trigger UI lock via canEdit
    refreshSellable();               // live qty rail/table update
    alert('Payment captured and stock fulfilled.');
  } catch (e) {
    const msg = e?.message || e?.response?.data?.error || 'Inventory fulfillment failed';
    alert(`${msg}\nThe payment was recorded, but stock was NOT deducted.`);
  }
};
  /* ------------- customer picker ------------- */
  useEffect(() => {
    if (!pickCustomerOpen) return;
    setCustLoading(true);
    const token = ++custDebounceRef.current;
    const q = (customerQuery || '').trim();

    const run = async () => {
      try {
        const res = await listCustomers(q ? { q, page: 1, size: 20 } : { page: 1, size: 20 });
        if (custDebounceRef.current !== token) return;
        setCustomerResults(pickArr(res));
      } catch {
        try {
          const qs = new URLSearchParams({ q, page: '1', size: '20' }).toString();
          const r = await fetch(`${CUSTOMER_BASE}/list?${qs}`, { credentials: 'include' });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          const j = await r.json();
          if (custDebounceRef.current !== token) return;
          setCustomerResults(pickArr(j));
        } catch {
          if (custDebounceRef.current !== token) return;
          setCustomerResults([]);
        }
      } finally {
        if (custDebounceRef.current === token) setCustLoading(false);
      }
    };

    const t = setTimeout(run, q ? 200 : 0);
    return () => clearTimeout(t);
  }, [customerQuery, pickCustomerOpen]);
async function startWithCustomer(cust) {
  try {
        // 1) Resolve the customer id regardless of key name
    const cid = objId(cust);
    let full = cust;
    if (cid) {
      try { full = await getCustomer(cid); }
      catch {
        const r = await fetch(`${CUSTOMER_BASE}/view/${cid}`, { credentials: 'include' });
        if (r.ok) full = await r.json();
      }
    }
    full = full?.data ?? full ?? {};
    const customerId = objId(full) ?? cid;
    if (!customerId) throw new Error('Missing customer id');
    setActiveCustomer(full);

        // 2) Fetch lists and normalize ids
    const branchesRaw = pickArr(await listBranches(customerId));
    const contactsRaw = pickArr(await listContacts(customerId));
    const branches = branchesRaw.map(b => ({ ...b, id: objId(b) }));
    const contacts = contactsRaw.map(c => ({ ...c, id: objId(c) }));


    const pickFirst = (arr) => (Array.isArray(arr) && arr.length ? arr[0] : null);
    const selBranch = pickFirst(branches);
    const selContact = pickFirst(contacts);

    let ships = [];
   if (objId(selBranch)) {
      ships = pickArr(await listShipping(objId(selBranch)));
    }
    const selShip = pickFirst(ships.map(s => ({ ...s, id: objId(s) })));

    setBranchList(branches);
    setContactList(contacts);
    setShipList(ships);
    setSelBranchId(selBranch?.id ?? null);
    setSelContactId(selContact?.id ?? null);
    setSelShipId(selShip?.id ?? null);

    // 3) Build initial bill from selected branch + ship-to
    const billAddr = addrOf(selBranch || selBranch?.address || full.billing_address || full.address || {});
    const shipAddr = addrOf(selShip || {});

    const body = {
     customer_id: customerId,
      customer_name: full.display_name || full.company_name || full.name || full.business_name || 'Customer',
      customer_phone: (selContact?.phone || selContact?.mobile || full.phone || full.mobile) || null,
      customer_email: (selContact?.email || full.email) || null,
      bill_date: todayISO(),
    // --- company snapshot (for per-company invoice numbers & GST) ---
    company_id: company?.id ?? null,
    company_name: company?.name ?? company?.legal_name ?? null,
    company_gstin: company?.gstin ?? null,
    company_state: company?.state ?? company?.state_name ?? null,
    company_state_code: company?.state_code ?? null,
    company_address: company?.address_line1 ?? company?.address ?? null,

      // Bill-to (branch)
      bill_to_street: billAddr.street,
      bill_to_city: billAddr.city,
      bill_to_state: billAddr.state,
      bill_to_postal_code: billAddr.postal_code,
      bill_to_country: billAddr.country,

      // Ship-to (first shipping location under branch)
      ship_to_street: shipAddr.street,
      ship_to_city: shipAddr.city,
      ship_to_state: shipAddr.state,
      ship_to_postal_code: shipAddr.postal_code,
      ship_to_country: shipAddr.country,

      customer_branch_id: selBranch?.id ?? null,
      customer_state_code: billAddr.state_code || null,
      status: 'quotation', // ← make new sales bills editable
    };

    const created = await createSalesBill(body);
    const obj = created?.data ?? created;
    setBill(obj);
    setPickCustomerOpen(false);

    // 4) If multiple choices exist, open the stepper
    if ((branches?.length || 0) > 1) {
      setCustStep('branch');
      setShowCustDetailPicker(true);
    } else if ((ships?.length || 0) > 1) {
      setCustStep('ship');
      setShowCustDetailPicker(true);
    } else if ((contacts?.length || 0) > 1) {
      setCustStep('contact');
      setShowCustDetailPicker(true);
    }

    await refetchAll(obj?.id);
  } catch (e) {
    console.error('startWithCustomer failed', e);
    alert(e?.message || 'Failed to create sale.');
  }
}
  /* ------------- product picker ------------- */
useEffect(() => {
  if (!itemOpen) return;
  const token = ++itemDebounceRef.current;

  const raw = cleanScan(itemQ || '');
  const digits = (raw || '').replace(/\D+/g, '');

  // Barcode mode: require at least 1 digit, cap at 20
  if (searchMode === 'barcode') {
    if (digits.length === 0) {
      setItemResults([]);
      setItemLoading(false);
      return;
    }
  } else {
    // Name mode: keep existing “short query” guard
    if (!raw || raw.length < 2) {
      setItemResults([]);
      setItemLoading(false);
      return;
    }
  }

  setItemLoading(true);

  (async () => {
    try {
      let rows = [];

      if (searchMode === 'barcode') {
        // STRICT: only straight number, up to 20 digits, no EAN/UPC alternates, no fuzzy qs
        const code = digits.slice(0, 20);
        const pick = (x) => (Array.isArray(x) ? x : pickArr(x) || []);

        // Prefer SDK:
        rows = pick(await listProducts({ barcode: code, page: 1, size: 20 }));

        // Fallback to HTTP only if SDK failed/empty:
        if (!rows.length) {
          const qs = new URLSearchParams({ barcode: code, page: '1', size: '20' }).toString();
          const r = await fetch(`${PRODUCT_BASE}/products?${qs}`, { credentials: 'include' });
          if (r.ok) {
            const j = await r.json();
            rows = pick(j);
          }
        }

        // DO NOT client-filter or do EAN/UPC swaps — return exactly what backend returns
      } else {
        // Name mode unchanged (simple text search)
        const pick = (x) => (Array.isArray(x) ? x : pickArr(x) || []);
        rows = pick(await listProducts({ q: raw, page: 1, size: 20 }));
      }

      if (itemDebounceRef.current === token) setItemResults(rows || []);
    } catch {
      if (itemDebounceRef.current === token) setItemResults([]);
    } finally {
      if (itemDebounceRef.current === token) setItemLoading(false);
    }
  })();
}, [itemOpen, itemQ, searchMode]);



 async function fetchProductDetail(productOrId) {
  setDetailLoading(true);
  try {
    const id = typeof productOrId === "object"
      ? (productOrId.id ?? productOrId.product_id ?? productOrId.productId)
      : productOrId;

    if (!id) return null;

    let full = null;
    try { full = await getProduct(`${id}?include=variants,uoms`); }
    catch { full = await getProduct(id); }
    full = full?.data ?? full;

    // ensure variants
    if (!Array.isArray(full?.variants)) {
      try { full = { ...(full || {}), variants: pickArr(await listVariants(id)) }; } catch {}
    }
    // ensure uoms (used by collectMrpOptions fallback)
    if (!Array.isArray(full?.uoms)) {
      try { full = { ...(full || {}), uoms: pickArr(await listUoms(id)) }; } catch {}
    }

    if (full) {
      full.image_url = absImage(full.image_url || full.thumbnail || full.image_key);
      if (Array.isArray(full.variants)) {
        full.variants = full.variants.map(v => ({ ...v, image_url: absImage(v.image_url || v.image_key) }));
      }
    }

    setProductDetail(full);
    setSelectorProduct(sp => ({ ...(sp || {}), ...(full || {}) }));
    return full;
  } finally {
    setDetailLoading(false);
  }
}

async function loadUomsForVariant(productId, variantId) {
  try {
    const res = await listUoms(productId);
    const rows = (pickArr(res) || []).map(u => ({
      ...u,
      // row id used by product_uoms table (what you save on the line)
      id: u.id ?? u.product_uom_id ?? u.uom_map_id ?? u.sell_uom_map_id,
      // master UOM id (what pricebook uses)
      sell_uom_master_id: u.sell_uom_id ?? u.uom_id ?? u.unit_id ?? u.master_uom_id ?? null,
      sell_uom: u.sell_uom || u.name || u.code || u.label || "",
      variant_id: u.variant_id ?? u.variantId ?? null,
    }));
    rememberUoms(rows);
    return rows.filter(u => u.variant_id == null || Number(u.variant_id) === Number(variantId));
  } catch { return []; }
}

  const isPcUom = (u) => {
  const s = String(u?.sell_uom || u?.name || u?.code || '').toLowerCase();
  return ['pc','pcs','piece','pieces','unit','ea','each'].some(k => s === k || s.includes(k));
};

function collectMrpOptions(product, variantId, sellUomId) {
  const out = new Set();
  const add = (v) => { const n = Number(v); if (isFinite(n) && n > 0) out.add(round2(n)); };

  // product-level
  add(product?.sell_price);
  add(product?.mrp_inclusive);
  add(product?.mrp);
  add(product?.price);

  // variant-level
  const v = (product?.variants || []).find(x => Number(x?.id) === Number(variantId));
  if (v) { add(v.price); add(v.sell_price); add(v.mrp_inclusive); add(v.mrp); }

  // uom-level
  const u = (product?.uoms || []).find(x => {
    const id = x?.id ?? x?.uom_id ?? x?.sell_uom_id ?? x?.unit_id;
    return Number(id) === Number(sellUomId);
  });
  if (u) { add(u.price); add(u.mrp); add(u.mrp_inclusive); }

  // array-ish fields
  for (const k of ['prices','mrps','retail_prices','price_tiers','price_list']) {
    const arr = Array.isArray(product?.[k]) ? product[k] : (product?.[k]?.data || []);
    if (Array.isArray(arr)) arr.forEach(p => add(p?.price ?? p?.mrp ?? p?.value ?? p));
  }
  return Array.from(out.values());
}

// Variant-first flow: no UOM/MRP — add immediately after variant (or product-only)
async function handleProductSelect(summaryProduct) {
  if (!bill?.id) {
    alert('Pick a customer first — bill is not created yet.');
    return;
  }

  setSelectorProduct(summaryProduct);

  const full = await fetchProductDetail(summaryProduct.id);
  if (!full) return;

  const variants = Array.isArray(full.variants) ? full.variants : [];

  // If the product has variants, open the variant picker and stop here.
  if (variants.length >= 1) {
    setProductDetail(full);
    setSelectedVariantId(null);
    setItemOpen(false);
    setVariantOpen(true);
    return;
  }

 // No variants: select UOM then MRP from pricebook
 setProductDetail(full);
 setSelectedVariantId(null);
 setItemOpen(false);
 setUomOpen(true);
}
async function onAddItemWithOptions(productFull, variantId = null, sellUomId = null, unitPriceOverride = null) {
  if (!bill?.id) {
    alert('Pick a customer first — bill is not created yet.');
    return;
  }

  const variants = Array.isArray(productFull?.variants) ? productFull.variants : [];
  const chosenVar = variants.find(v => Number(v.id) === Number(variantId)) || null;
  const variantImg = chosenVar?.image_url || productFull?.image_url || productFull?.thumbnail || null;

  if (Array.isArray(productFull?.uoms)) rememberUoms(productFull.uoms);

  const variantText = chosenVar?.colour || chosenVar?.color || chosenVar?.description || null;
 const uomText = sellUomId ? uomLabel(sellUomId) : null;
  // Prefer variant price → then product → allow explicit override last
 const computedFallback = Number(
   chosenVar?.sell_price ?? chosenVar?.mrp_inclusive ?? chosenVar?.mrp ??
   productFull?.sell_price ?? productFull?.mrp_inclusive ?? productFull?.mrp ?? 0
 );
 const unitPrice = Number(unitPriceOverride ?? computedFallback);

  const body = {
    product_id: productFull.id,
    product_name: productFull.name || productFull.title || 'Item',
    product_sku: productFull.sku || productFull.shortcut_code || null, // keep once
    product_barcode: productFull.barcode || productFull.ean || productFull.upc || null,
    variant_barcode: chosenVar?.barcode || chosenVar?.ean || chosenVar?.upc || null,
    image_url: absImage(variantImg),
    hsn: productFull.hsn || productFull.hsn_code || productFull.hsn_sac || null,
    qty: 1,
    unit_price: unitPrice,
    discount_type: 'NONE',
    discount_value: 0,
    gst_rate: (bill?.tax_regime || 'GST') === 'GST' ? Number(productFull.gst_rate ?? 0) : 0,

    // include both spellings; some backends only accept one
    variant_id: variantId ?? null,
    product_variant_id: variantId ?? null,
    sell_uom_id: sellUomId ?? null,
    uom_id: sellUomId ?? null,

    // UI sugar
     // store UOM text into extra_description for later display/search
   extra_description: [variantText || productFull.description, uomText ? `UOM: ${uomText}` : null]
   .filter(Boolean)
     .join(' • ') || null,
    color: variantText || null,

   // persist the exact choice the user tapped
   chosen_mrp: unitPrice || null,
  };

  try {
        // UI guard: block add if not in inventory / zero sellable
    const location_id = bill?.location_id;
    if (location_id) {
      const k = sellKey(productFull.id, variantId ?? null);
      try {
        const r = await getSellable({ location_id, keys: k });
        const rows = r?.data?.rows || r?.rows || {};
        const avail = Number(rows?.[k]?.sellable || 0);
        if (avail <= 0) {
          alert('No stock in inventory (or product not added).');
          return;
        }
      } catch (_) {
        // ignore; backend will still block
      }
    }

    await addSalesLine(bill.id, body);
  } catch (e) {
    const msg =
      e?.message ||
      e?.response?.data?.message ||
      e?.response?.data?.error ||
      'Failed to add item';
    alert(msg);
    return;
  }

  // close & reset lightweightly
  setVariantOpen(false);
  setUomOpen(false);
  setPriceOpen(false);

  setSelectorProduct(null);
  setProductDetail(null);
  setBarcode('');
  setItemQ('');
  setSelectedVariantId(null);
  variantIdRef.current = null;
  setSelectedUomId(null);
  setPriceOptions([]);

  await recomputeSalesBill(bill.id);
  await refetchAll();
}




 // after lines load, fetch UOMs for each product to repopulate the cache
useEffect(() => {
  if (!lines || !lines.length) return;
  (async () => {
    const productIds = [...new Set(lines.map(l => Number(l.product_id)).filter(Boolean))];
    for (const pid of productIds) {
      try {
        const res = await listUoms(pid);
        const rows = (pickArr(res) || []).map(u => ({
          ...u,
          // map id (table row id used on lines)
          id: u.id ?? u.product_uom_id ?? u.uom_map_id ?? u.sell_uom_map_id,
          // master id (used by pricebooks/etc.)
          sell_uom_master_id:
            u.sell_uom_master_id ?? u.sell_uom_id ?? u.uom_id ?? u.unit_id ?? u.master_uom_id ?? null,
          sell_uom: u.sell_uom || u.name || u.code || u.label || '',
        }));
        rememberUoms(rows);
      } catch {}
    }
  })();
  // re-run when the set of product ids changes
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [lines.map(l => `${l.product_id}`).join('|')]);

  /* ------------- lines/charges/receipts mutations ------------- */
async function onUpdateLine(lineIdOrObj, patch) {
  const lid = typeof lineIdOrObj === 'object' ? (lineIdOrObj.id ?? lineIdOrObj.line_id) : lineIdOrObj;
  await updateSalesLine(bill.id, lid, patch);
  await recomputeSalesBill(bill.id);
  await refetchAll();
}

async function smartProductSearch(q) {
  const raw = cleanScan(q);
  if (!raw || raw.length < MIN_Q) return [];

  const digits = raw.replace(/\D+/g, '');
  const looksBarcode = digits.length >= 8 && digits.length <= 20; // typical range
  const token = looksBarcode ? digits : raw;

  const toArr = (x) => Array.isArray(x) ? x : pickArr(x) || [];
  const trySDK  = async (params) => { try { const r = await listProducts(params); return toArr(r); } catch { return []; } };
  const tryHTTP = async (params) => {
    try {
      const qs = new URLSearchParams({ page:'1', size:'20', ...params }).toString();
      const r = await fetch(`${PRODUCT_BASE}/products?${qs}`, { credentials: 'include' });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      const j = await r.json();
      return toArr(j);
    } catch { return []; }
  };

  const bag = new Map();

  if (looksBarcode) {
    for (const p of await trySDK({ barcode: token, page:1, size:20 })) bag.set(p.id ?? crypto.randomUUID?.() ?? Math.random(), p);
    if (bag.size === 0) for (const p of await tryHTTP({ barcode: token })) bag.set(p.id ?? Math.random(), p);

    if (bag.size === 0) {
      for (const p of await trySDK({ ean: token, page:1, size:20 })) bag.set(p.id ?? Math.random(), p);
      if (bag.size === 0) for (const p of await tryHTTP({ ean: token })) bag.set(p.id ?? Math.random(), p);
    }
    if (bag.size === 0) {
      for (const p of await trySDK({ upc: token, page:1, size:20 })) bag.set(p.id ?? Math.random(), p);
      if (bag.size === 0) for (const p of await tryHTTP({ upc: token })) bag.set(p.id ?? Math.random(), p);
    }
  } else {
    // text search only when it’s not a barcode
    for (const p of await trySDK({ q: raw, page:1, size:20 })) bag.set(p.id ?? Math.random(), p);
    if (bag.size === 0) for (const p of await tryHTTP({ q: raw })) bag.set(p.id ?? Math.random(), p);
  }

  let arr = Array.from(bag.values());

  // If backend returns too much on barcode queries, filter here
  if (looksBarcode) {
    const od = (s) => String(s || '').replace(/\D+/g, '');
    arr = arr.filter(p => {
      const fields = [p.barcode, p.ean, p.upc].map(od);
      return fields.some(v => v === digits || v.startsWith(digits) || v.includes(digits));
    });
  }

  // Sort: exact -> prefix -> contains -> name closeness
  const od = (s) => String(s || '').replace(/\D+/g, '');
  const norm = (s) => String(s || '').toLowerCase();
  const needle = looksBarcode ? digits : norm(raw);

  arr.sort((a, b) => {
    const aF = [od(a.barcode), od(a.ean), od(a.upc)];
    const bF = [od(b.barcode), od(b.ean), od(b.upc)];

    if (looksBarcode) {
      const aExact = aF.includes(needle);
      const bExact = bF.includes(needle);
      if (aExact !== bExact) return bExact - aExact;

      const aStart = aF.some(v => v.startsWith(needle));
      const bStart = bF.some(v => v.startsWith(needle));
      if (aStart !== bStart) return bStart - aStart;

      const aCont = aF.some(v => v.includes(needle));
      const bCont = bF.some(v => v.includes(needle));
      if (aCont !== bCont) return bCont - aCont;
    }

    const aName = norm(a.name || a.title || '');
    const bName = norm(b.name || b.title || '');
    const ai = aName.indexOf(norm(raw));
    const bi = bName.indexOf(norm(raw));
    return (ai === -1) - (bi === -1) || ai - bi;
  });

  return arr;
}

async function onDeleteLine(lineIdOrObj) {
  const lid = typeof lineIdOrObj === 'object' ? (lineIdOrObj.id ?? lineIdOrObj.line_id) : lineIdOrObj;
  if (!confirm('Remove this line?')) return;
  await deleteSalesLine(bill.id, lid);
  await recomputeSalesBill(bill.id);
  await refetchAll();
}
  async function onAddCharge() {
    if (!chargeForm.label || chargeForm.amount === '') return;
    await addSalesCharge(bill.id, {
      label: chargeForm.label,
      amount: Number(chargeForm.amount || 0),
      gst_rate: isGST ? Number(chargeForm.gst_rate || 0) : 0,
    });
    setChargeForm({ label: '', amount: '', gst_rate: 0 });
    setShowAddCharge(false);
    await recomputeSalesBill(bill.id);
    await refetchAll();
  }
  async function onUpdateCharge(c, patch) {
    await updateSalesCharge(bill.id, c.id, patch);
    await recomputeSalesBill(bill.id);
    await refetchAll();
  }
  async function onDeleteCharge(c) {
    if (!confirm('Remove this charge?')) return;
    await deleteSalesCharge(bill.id, c.id);
    await recomputeSalesBill(bill.id);
    await refetchAll();
  }

 async function onAddReceipt(amount, mode, extra = {}) {
  if (isPaid) return alert('This invoice is already paid. New payments are not allowed.');
  if (!bill?.id) return;
  const amt = Number(amount || 0);
  if (!(amt > 0)) return alert('Enter amount');

  await addSalesReceipt(bill.id, {
    amount: amt,
    payment_mode: String(mode || 'cash').toUpperCase(),
    paid_at: new Date().toISOString(),
    ...extra,
  });
  await refetchAll();
}
 async function onDeleteReceipt(r) {
  if (isPaid) return alert('Payments on a PAID invoice cannot be deleted.');
  if (!confirm('Remove this receipt?')) return;
  await deleteSalesReceipt(bill.id, r.id);
  await refetchAll();
}

  function openAddressModal() {
    setAddressForm({
      bill_to_street: bill?.bill_to_street || '',
      bill_to_city: bill?.bill_to_city || '',
      bill_to_state: bill?.bill_to_state || '',
      bill_to_postal_code: bill?.bill_to_postal_code || '',
      bill_to_country: bill?.bill_to_country || '',
      ship_to_street: bill?.ship_to_street || '',
      ship_to_city: bill?.ship_to_city || '',
      ship_to_state: bill?.ship_to_state || '',
      ship_to_postal_code: bill?.ship_to_postal_code || '',
      ship_to_country: bill?.ship_to_country || '',
    });
    setShowAddressModal(true);
  }
  async function saveAddressModal() {
    await onHeaderChange({
      bill_to_street: addressForm.bill_to_street || null,
      bill_to_city: addressForm.bill_to_city || null,
      bill_to_state: addressForm.bill_to_state || null,
      bill_to_postal_code: addressForm.bill_to_postal_code || null,
      bill_to_country: addressForm.bill_to_country || null,
      ship_to_street: addressForm.ship_to_street || null,
      ship_to_city: addressForm.ship_to_city || null,
      ship_to_state: addressForm.ship_to_state || null,
      ship_to_postal_code: addressForm.ship_to_postal_code || null,
      ship_to_country: addressForm.ship_to_country || null,
    });
    setShowAddressModal(false);
  }

  /* ------------- UI bits ------------- */
  const goBack = () => navigate('/sales');

  const fmtAddr = (obj, prefix = 'bill_to') =>
    [obj?.[`${prefix}_street`], obj?.[`${prefix}_city`], obj?.[`${prefix}_state`], obj?.[`${prefix}_country`], obj?.[`${prefix}_postal_code`]]
      .filter(Boolean).join(', ');

  // tax helpers for right card
  const sameStr = (a,b) => String(a||'').trim().toLowerCase() === String(b||'').trim().toLowerCase();
   const isIntraState = () =>
   isGST && bill?.ship_to_state && bill?.company_state && sameStr(bill.company_state, bill.ship_to_state);
  const overallRate = () => {
    const txbl = Number(bill?.taxable_total || 0);
    const tax  = Number(bill?.tax_total || 0);
    return txbl > 0 ? round2((tax / txbl) * 100) : 0;
  };

  const HeaderStrip = (
    <div style={S.strip}>
      {/* Customer */}
      <div style={S.card}>
        <div style={S.cardHead}>
  <User size={16}/> <strong>Customer</strong>
  <div style={{ flex: 1 }} />
  <button
    style={{ ...S.btn, height: 32, padding: '6px 10px' }}
    onClick={() => setPickCustomerOpen(true)}
    disabled={!!bill && !canEdit}
  >
    {bill ? 'Change Customer' : 'Add Customer'}
  </button>
  
</div>



        <div style={S.cardBody}>
         {bill ? (
  <>
    <div style={{ fontWeight: 700 }}>{bill.customer_name || '—'}</div>
    <div style={{ ...S.small, marginTop: 6 }}>Phone: <strong>{bill.customer_phone || '—'}</strong></div>
    {bill?.customer_email ? <div style={S.small}>Email: {bill.customer_email}</div> : null}

    {/* Branch + ✏️ */}
    <div style={{ ...S.small, marginTop: 8, display:'flex', alignItems:'center', gap:6 }}>
      <strong>Branch:</strong>
      <span>
        {(() => {
          const b = findBranch(bill?.customer_branch_id);
          return b?.name || b?.display_name || (bill?.customer_branch_id ? `Branch #${bill.customer_branch_id}` : '—');
        })()}
      </span>
      {canEdit && (
        <button
          title="Change branch"
          style={{ ...S.btn, height: 24, padding: '2px 8px' }}
          onClick={() => openCustStep('branch')}
        >
          <Pencil size={14}/>
        </button>
      )}
    </div>

    {/* Ship To + ✏️ */}
    <div style={{ ...S.small, marginTop: 4, display:'flex', alignItems:'center', gap:6 }}>
      <strong>Ship To:</strong>
      <span>{fmtAddr(bill, 'ship_to') || '—'}</span>
      {canEdit && (
        <button
          title="Change ship-to"
          style={{ ...S.btn, height: 24, padding: '2px 8px' }}
          onClick={() => openCustStep('ship')}
        >
          <Pencil size={14}/>
        </button>
      )}
    </div>

    {/* Contact + ✏️ */}
    <div style={{ ...S.small, marginTop: 4, display:'flex', alignItems:'center', gap:6 }}>
      <strong>Contact:</strong>
      <span>{bill.customer_email || bill.customer_phone || '—'}</span>
      {canEdit && (
        <button
          title="Change contact"
          style={{ ...S.btn, height: 24, padding: '2px 8px' }}
          onClick={() => openCustStep('contact')}
        >
          <Pencil size={14}/>
        </button>
      )}
    </div>

    {/* keep bill-to snapshot */}
    <div style={{ ...S.small, marginTop: 8 }}>
      <strong>Billing Address:</strong> {fmtAddr(bill, 'bill_to') || '—'}
    </div>
  </>
) : (
  <div style={S.small}>Pick a customer to start…</div>
)}
        </div>
      </div>

      {/* Addresses */}
      <div style={S.card}>
        <div style={S.cardHead}><Building2 size={16}/> <strong>Addresses</strong>
          <div style={{ flex: 1 }} />
          <button style={{ ...S.btn, height: 32, padding: '6px 10px' }} disabled={!canEdit || !bill} onClick={openAddressModal}>Change Address</button>
        </div>
        <div style={S.cardBody}>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Bill To</div>
          <div style={{ marginBottom: 10 }}>{fmtAddr(bill, 'bill_to') || '—'}</div>
          <div style={{ fontWeight: 700, marginBottom: 4 }}>Ship To</div>
          <div>{fmtAddr(bill, 'ship_to') || '—'}</div>
        </div>
      </div>

      {/* Invoice meta */}
      <div style={S.card}>
        <div style={S.cardHead}><CalendarIcon size={16}/> <strong>Invoice Details</strong></div>
   <div style={{ ...S.cardBody, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, alignItems: 'end' }}>
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <label style={S.small}>Invoice No.</label>
  <input
  disabled
  readOnly
  value={invoiceNo(bill)}
  placeholder={bill?.id ? `#${bill.id}` : 'Auto-generated'}
  style={S.smallInput}
/>
  </div>
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <label style={S.small}>Invoice Date</label>
    <input
      type="date"
      disabled={!canEdit}
      value={bill?.bill_date || todayISO()}
      onChange={(e)=>onHeaderChange({ bill_date: e.target.value })}
      style={S.smallInput}
    />
  </div>
</div>
      </div>
    </div>
  );

  /* ------------ lines table ------------ */
  const LinesTable = (
    <div style={S.tableCard}>
      {/* header */}
      <div style={{ display: 'grid', gridTemplateColumns: isGST ? GRID_GST : GRID_LOCAL }}>
        <div style={S.headCell}>No</div>
        <div style={S.headCell}>Items / Services</div>
        {isGST && <div style={S.headCell}>HSN / SAC</div>}
        <div style={S.headCell}>QTY</div>
         <div style={S.headCell}>UOM</div>
        <div style={S.headCell}>MRP (₹)</div>
        {isGST && <div style={S.headCell}>DISCOUNT</div>}
 {isGST && <div style={S.headCell}>TAX</div>}
 <div style={{ ...S.headCell, textAlign: 'right' }}>AMOUNT (₹)</div>
<div style={S.headCellLast}>Live Qty (Total)</div>
      </div>

      {/* rows */}
{lines.map((L, idx) => {
  // compute live qty for this line
  const k = lineKey(L);
  const row = sellableMap?.[k];
  const q = row ? Number(row.sellable ?? row.total_sellable ?? row.available ?? 0) : null;
  const zeroLive = q === 0;

  return (
    <div
      key={L.id}
      style={{
        ...S.rowGrid(isGST),
        borderBottom: '1px solid #E6E9EE',
        ...(zeroLive ? S.zeroRowBg : null), // <— light red if zero live qty
      }}
    >
            {/* No */}
            <div style={S.bodyCell}>{idx + 1}</div>

            {/* Item name + description */}
            <div style={S.bodyCell}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600 }}>
                <span>{L.product_name}</span>
                {!!(L.color || L.colour) && <span style={S.colorPill}>color : {L.color || L.colour}</span>}
              </div>
              <div style={{ marginTop: 6 }}>
                <input
                  disabled={!canEdit}
                  style={{ ...S.input, background: '#F9FAFB' }}
                  placeholder="Enter Description (optional)"
                  value={L.description || ''}
                  onChange={(e) => onUpdateLine(L.id, { description: e.target.value })}
                />
              </div>
            </div>

            {/* HSN */}
            {isGST && (
              <div style={S.bodyCell}>
                <input readOnly style={{ ...S.input, background: '#F9FAFB', color: '#6B7280' }} value={L.hsn || ''} />
              </div>
            )}

            {/* QTY */}
            <div style={S.bodyCell}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8, alignItems: 'center' }}>
             <input
                  type="number" min="0" step="1"
                  disabled={!canEdit}
                  style={{ ...S.input }}
                  value={Number(L.qty ?? 0)}
                  onChange={(e) => {
                    const nextQty = Number(e.target.value || 0);
                   const k = lineKey(L);
                   const avail = Number(sellableMap?.[k]?.sellable ?? Infinity);
                   if (Number.isFinite(avail)) {
                      if (avail <= 0) { alert('No stock in inventory.'); return; }
                      if (nextQty > avail) { alert(`Only ${avail} available in inventory.`); return; }
                    }
                    onUpdateLine(L.id, { qty: nextQty });
                  }}
                />

              </div>
            </div>

        {/* UOM */}
<div style={S.bodyCell}>
  {(() => {
    const id =
      L.sell_uom_id ??
      L.uom_id ??
      L.unit_id ??
      L.sell_uom_master_id ??
      null;

    const fromCache = id != null ? uomLabel(id) : '';
    const fromLine  = L.sell_uom || L.uom_name || L.uom || L.unit_name || '';
    const fromExtra =
      typeof L.extra_description === 'string'
        ? (L.extra_description.match(/UOM:\s*([A-Za-z0-9 ._-]+)/i)?.[1] || '')
        : '';

    return fromCache || fromLine || fromExtra || '—';
  })()}
</div>

            {/* PRICE/ITEM */}
            <div style={S.bodyCell}>
              <input
                type="number" min="0" step="0.01"
                disabled={!canEdit}
                style={{ ...S.input }}
                value={Number(L.unit_price ?? 0)}
                onChange={(e) => onUpdateLine(L.id, { unit_price: Number(e.target.value || 0) })}
              />
            </div>

            {/* DISCOUNT (% and ₹) */}
            {isGST && (
              <div style={S.bodyCell}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={S.small}>%</span>
                    <input
                      type="number" min="0" max="100" step="0.01"
                      disabled={!canEdit}
                      style={{ ...S.input }}
                      placeholder="0"
                      value={prettyNum(
                        L.discount_type === 'PERCENT'
                          ? clampPct(L.discount_value)
                          : linePctFromAmt(Number(L.discount_value || 0) * Number(L.qty || 0), L)
                      )}
                      onChange={(e) => {
                        const pct = clampPct(e.target.value);
                        onUpdateLine(L.id, { discount_type: 'PERCENT', discount_value: pct });
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={S.small}>₹</span>
                    <input
                      type="number" min="0" step="0.01"
                      disabled={!canEdit}
                      style={{ ...S.input }}
                      placeholder="0"
                      value={prettyNum(
                        L.discount_type === 'AMOUNT'
                          ? clampAmt(Number(L.discount_value || 0) * Number(L.qty || 0), lineBase(L))
                          : lineAmtFromPct(L.discount_value, L)
                      )}
                      onChange={(e) => {
                        const amtLine = clampAmt(e.target.value, lineBase(L));
                        const q = Math.max(1, Number(L.qty || 0));
                        const perUnit = round2(amtLine / q);
                        onUpdateLine(L.id, { discount_type: 'AMOUNT', discount_value: perUnit });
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
  style={{ ...S.input }}
  value={round2(
    Number(
      L.line_tax ??
        ((Number(L.qty || 0) * Number(L.unit_price || 0) -
          (L.discount_type === 'PERCENT'
            ? Number(L.unit_price || 0) * clampPct(L.discount_value) / 100
            : L.discount_type === 'AMOUNT'
            ? clampAmt(Number(L.discount_value || 0), Number(L.unit_price || 0))
            : 0)) *
            Number((L.gst_rate ?? L.tax_pct ?? 0)) / 100)
    )
  )}
/>
<div style={S.small}>( {Number(L.gst_rate ?? L.tax_pct ?? 0)}% )</div>
               
              </div>
            )}

            {/* AMOUNT */}
            <div style={{ ...S.bodyCellLast, textAlign: 'right', fontWeight: 700 }}>
              {INR(round2(Number(L.line_total ?? L.qty * L.unit_price)))}
            </div>

{/* LIVE QTY (Total) */}
<div style={S.liveQtyCell}>
  {q == null ? <span style={S.liveQtyMuted}>—</span> : q}
</div>

            {/* remove row */}
            {canEdit && (
              <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end', paddingTop: 6 }}>
                <button style={S.btn} onClick={() => onDeleteLine(L.id)}><Trash2 size={14}/> Remove</button>
              </div>
            )}
          </div>
        );
      })}

    {/* add row + scan */}
{canEdit && (
  <div style={{ padding: '6px 8px', borderBottom: '1px solid #F3F4F6', display: 'flex', gap: 10, alignItems: 'center' }}>
    <div
      onClick={() => { setSearchMode('name'); setItemOpen(true); setItemQ(''); }}
      style={{ ...S.dashedAdd, flex: 1 }}
    >
      <Plus size={16}/> Add Item
    </div>

    <button
      style={S.scanBtn}
      onClick={() => { setSearchMode('barcode'); setItemOpen(true); setItemQ(''); }}
    >
      <Barcode size={16}/> Scan Barcode
    </button>
  </div>
)}
      {/* subtotal row */}
      {lines.length > 0 && (
        <div
          style={{
            ...S.rowGrid(isGST),
            padding: '8px 10px',
            borderTop: '1px solid #E6E9EE',
            borderBottom: '1px solid #E6E9EE',
            background: '#FAFAFA',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              gridColumn: isGST ? '1 / 7' : '1 / 6',
              textAlign: 'right',
              fontWeight: 700,
              color: '#374151',
              paddingRight: 12,
              borderRight: '1px solid #E6E9EE',
            }}
          >
            SUBTOTAL
          </div>

          {isGST && (
            <div style={{ fontWeight: 700, paddingLeft: 12, paddingRight: 12, borderRight: '1px solid #E6E9EE' }}>
              {INR(agg.discountTotal)}
            </div>
          )}
          {isGST && (
            <div style={{ fontWeight: 700, paddingLeft: 12, paddingRight: 12, borderRight: '1px solid #E6E9EE' }}>
              {INR(agg.taxTotal)}
            </div>
          )}
          <div style={{ textAlign: 'right', fontWeight: 800, paddingLeft: 12 }}>
            {INR(agg.lineTotal)}
          </div>
                  {/* empty cell for Live Qty column */}
                  <div style={{ borderLeft: '1px solid #E6E9EE' }} />
         <div />
        </div>
      )}

      {lines.length === 0 && (
        <div style={{ padding: 16, textAlign: 'center', color: '#6B7280' }}>
          No items yet. Click <strong>Add Item</strong> to begin.
        </div>
      )}
    </div>
  );


  // small live-qty rail that sits OUTSIDE the table (right side of lines)
const LiveQtyRail = (
  <div style={S.railCard}>
    <div style={S.railHead}>Live Qty</div>
    {lines.length ? (
      lines.map((L, idx) => {
        const k = lineKey(L);
        const row = sellableMap?.[k];
        const q = row ? Number(row.sellable || 0) : null;
        return (
          <div key={L.id ?? idx} style={S.railRow}>
            <div style={{ ...S.small, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis' }}>
              {idx + 1}. {L.product_name}
            </div>
            <div style={{ fontWeight:800, textAlign:'right', color:'#B91C1C' }}>
              {bill?.location_id ? (q == null ? '—' : q) : <span style={{ color:'#6B7280' }}>Set loc</span>}
            </div>
          </div>
        );
      })
    ) : (
      <div style={{ padding:12, color:'#6B7280' }}>No lines</div>
    )}
  </div>
);


  /* ------------ right totals + charges + receipts ------------ */
  const TotalsCard = (
    <div style={S.rightCard}>
      {/* existing charges (editable inline) */}
      {isGST && (charges || []).map((c) => {
        const taxPreview = round2(Number(c.amount || 0) * Number(c.gst_rate || 0) / 100);
        return (
          <div key={c.id} style={{ display: 'grid', gridTemplateColumns: S.compactCols, gap: 6, marginBottom: 4, alignItems: 'center' }}>
            <input
              disabled={!canEdit}
              style={S.input}
              defaultValue={c.label || ''}
              onBlur={(e) => { const val = e.target.value; if (val !== c.label) onUpdateCharge(c, { label: val }); }}
              placeholder="Charge (eg. Shipping)"
            />
            <input
              disabled={!canEdit}
              type="text"
              inputMode="decimal"
              style={S.inputXS}
              defaultValue={Number(c.amount || 0) === 0 ? '' : String(c.amount)}
              onBlur={(e) => {
                const raw = e.target.value.trim();
                const num = raw === '' ? 0 : Number(raw);
                if (!Number.isNaN(num) && num !== Number(c.amount || 0)) onUpdateCharge(c, { amount: num });
              }}
              placeholder="₹"
            />
            <select
              disabled={!canEdit}
              style={S.selectXS}
              defaultValue={Number(c.gst_rate || 0)}
              onChange={(e) => onUpdateCharge(c, { gst_rate: Number(e.target.value) })}
            >
              <option value={0}>0%</option>
              <option value={5}>5%</option>
              <option value={12}>12%</option>
              <option value={18}>18%</option>
              <option value={28}>28%</option>
            </select>
            {canEdit && (
              <button title="Remove" onClick={() => onDeleteCharge(c)} style={{ ...S.btn, padding: 0, width: 30, height: 30, justifyContent: 'center' }}>
                <XCircle size={16} />
              </button>
            )}

            <div style={{ gridColumn: '1 / -1', display: 'grid', gridTemplateColumns: S.compactCols, alignItems: 'center', fontSize: 12, color: '#374151' }}>
              <div />
              <div />
              <div style={{ textAlign: 'right' }}>Tax: ₹{taxPreview}</div>
              <div />
            </div>
          </div>
        );
      })}

      {/* add charge link */}
      {isGST && canEdit && (
        <div
          onClick={() => setShowAddCharge(true)}
          style={{ color: '#2563EB', fontWeight: 600, cursor: 'pointer', margin: '6px 0', textAlign: 'right' }}
>
          + Add Additional Charges
        </div>
      )}

      {/* inline add charge form */}
      {isGST && canEdit && showAddCharge && (
        <div style={{ margin: '8px 0' }}>
         <div style={{ display: 'grid', gridTemplateColumns: S.compactCols, gap: 6, alignItems: 'center' }}>
            <input
              placeholder="Enter charge (eg. Shipping)"
              style={S.input}
              value={chargeForm.label}
              onChange={(e) => setChargeForm(f => ({ ...f, label: e.target.value }))}
            />
            <input
              type="number"
              placeholder="₹"
              step="0.01"
              style={S.inputXS}
              value={chargeForm.amount}
              onChange={(e) => setChargeForm(f => ({ ...f, amount: e.target.value }))}
            />
            <select
               style={S.selectXS}
              value={Number(chargeForm.gst_rate || 0)}
              onChange={(e) => setChargeForm(f => ({ ...f, gst_rate: Number(e.target.value) }))}
            >
              <option value={0}>0%</option>
              <option value={5}>5%</option>
              <option value={12}>12%</option>
              <option value={18}>18%</option>
              <option value={28}>28%</option>
            </select>
            <button title="Close"onClick={() => setShowAddCharge(false)} style={{ ...S.btn, padding: 0, width: 36, height: 36, justifyContent: 'center' }}>
              <XCircle size={16} />
            </button>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 6 }}>
            <button style={S.btn} onClick={onAddCharge}><Save size={16}/> Save Charge</button>
          </div>
        </div>
      )}

      {/* amounts */}
      <div style={{ marginTop: 6, borderTop: '1px solid #F3F4F6', paddingTop: 10 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', marginBottom: 6 }}>
          <div>Taxable Amount</div>
          <div style={{ textAlign: 'right', fontWeight: 700 }}>{INR(bill?.taxable_total)}</div>
        </div>

        {isGST && (() => {
          const intr = isIntraState();
          const rate = overallRate();
          const totalTax = Number(bill?.tax_total || 0);
          if (totalTax <= 0) return null;

          if (intr) {
            const halfRate = round2(rate / 2);
            const halfTax = round2(totalTax / 2);
            return (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', marginBottom: 6 }}>
                  <div>SGST@{halfRate}</div>
                  <div style={{ textAlign: 'right' }}>{INR(halfTax)}</div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', marginBottom: 6 }}>
                  <div>CGST@{halfRate}</div>
                  <div style={{ textAlign: 'right' }}>{INR(round2(totalTax - halfTax))}</div>
                </div>
              </>
            );
          }

          return (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', marginBottom: 6 }}>
              <div>GST</div>
              <div style={{ textAlign: 'right' }}>{INR(totalTax)}</div>
            </div>
          );
        })()}

        <div style={{ marginTop: 10, borderTop: '1px solid #F3F4F6', paddingTop: 10, display: 'grid', gridTemplateColumns: '1fr auto', gap: 6 }}>
          <div style={{ fontWeight: 800 }}>Total Amount</div>
          <div style={{ textAlign: 'right', fontWeight: 800, fontSize: 16 }}>{INR(bill?.grand_total)}</div>
        </div>
      </div>

      {/* receipts (payments) */}
      <div style={{ marginTop: 16 }}>
        <div style={S.sectionTitle}>Payments</div>
        <div style={{ display: 'grid', gap: 6 }}>
          {(receipts || []).map((r) => (
            <div key={r.id} style={{ display: 'grid', gridTemplateColumns: '1fr auto 36px', alignItems: 'center', gap: 8 }}>
              <div className="truncate">
   {r.paid_at ? new Date(r.paid_at).toLocaleString() :
    r.created_at ? new Date(r.created_at).toLocaleString() : '—'}
   {" · "}
   {(String(r.payment_mode || '').toLowerCase() === 'eftpos') ? 'EFTPOS' :
    (String(r.payment_mode || '').toLowerCase() === 'cash') ? 'Cash' :
    String(r.payment_mode || '').toUpperCase()}
 </div>
 <div style={{ textAlign: 'right', fontWeight: 700 }}>{INR(r.amount)}</div>
            {!isPaid && (
  <button
    style={{ ...S.btn, padding: 0, width: 32, height: 32, justifyContent: 'center' }}
    onClick={() => onDeleteReceipt(r)}
    title="Delete payment"
  >
    <Trash2 size={14}/>
  </button>
)}
            </div>
          ))}
        </div>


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
          <div style={S.title}>Sales Bill</div>
          <span style={S.badge}>{isGST ? 'GST' : 'Local (NON_GST)'}</span>
          {bill?.status && <span style={{ marginLeft: 8 }}><StatusBadge value={bill.status} /></span>}
        </div>
<div style={S.actions}>
  <button style={S.btn} onClick={() => refetchAll()}>
    <Settings size={16}/> Refresh
  </button>

  <button
    style={S.btn}
    onClick={() => { try { if (bill?.id) exportSalesBill(bill.id); } catch {} }}
    disabled={!bill?.id}
    title="Export invoice"
  >
    <FileDown size={16}/> Export
  </button>

  {!isPaid && (
    <>
      <button
        style={{ ...S.btn, background:'#10B981', color:'#fff', border:'none' }}
        disabled={!bill?.id || due <= 0}
        onClick={() => {
          setPayMode('cash');
          setPayCash(String(due));
          setPayCard('');
          setPayOpen(true);
        }}
      >
        <CreditCard size={16}/> Make Payment
      </button>

      <button
        style={{ ...S.btnPrimary, opacity: hasLines ? 1 : 0.75 }}
        disabled={!hasLines || !canEdit}
        onClick={async () => {
          if (!bill?.bill_date) { alert('Invoice date is required.'); return; }
          await recomputeSalesBill(bill.id);
          alert('Saved.');
        }}
      >
        <CheckCircle2 size={16}/> Save
      </button>
    </>
  )}
</div>
      </div>

      {HeaderStrip}

      {/* address modal */}
      {showAddressModal && (
        <div style={S.pickerMask}>
          <div style={{ ...S.modal, width: 700 }}>
            <div style={{ padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Building2 size={16}/> <strong>Edit Bill To / Ship To</strong>
              <div style={{ flex: 1 }} />
              <button style={S.btn} onClick={() => setShowAddressModal(false)}><XCircle size={16}/> Cancel</button>
            </div>

            <div style={{ padding: 12, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <div style={{ gridColumn: '1 / -1', fontWeight: 700 }}>Bill To</div>
              <input placeholder="Street / Address" style={S.input} value={addressForm.bill_to_street} onChange={(e)=>setAddressForm(f=>({ ...f, bill_to_street: e.target.value }))}/>
              <input placeholder="City" style={S.input} value={addressForm.bill_to_city} onChange={(e)=>setAddressForm(f=>({ ...f, bill_to_city: e.target.value }))}/>
              <input placeholder="State *" style={S.input} value={addressForm.bill_to_state} onChange={(e)=>setAddressForm(f=>({ ...f, bill_to_state: e.target.value }))}/>
              <input placeholder="Postal Code" style={S.input} value={addressForm.bill_to_postal_code} onChange={(e)=>setAddressForm(f=>({ ...f, bill_to_postal_code: e.target.value }))}/>
              <input placeholder="Country" style={S.input} value={addressForm.bill_to_country} onChange={(e)=>setAddressForm(f=>({ ...f, bill_to_country: e.target.value }))}/>

              <div style={{ gridColumn: '1 / -1', height: 8 }} />

              <div style={{ gridColumn: '1 / -1', fontWeight: 700 }}>Ship To</div>
              <input placeholder="Street / Address" style={S.input} value={addressForm.ship_to_street} onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_street: e.target.value }))}/>
              <input placeholder="City" style={S.input} value={addressForm.ship_to_city} onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_city: e.target.value }))}/>
              <input placeholder="State" style={S.input} value={addressForm.ship_to_state} onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_state: e.target.value }))}/>
              <input placeholder="Postal Code" style={S.input} value={addressForm.ship_to_postal_code} onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_postal_code: e.target.value }))}/>
              <input placeholder="Country" style={S.input} value={addressForm.ship_to_country} onChange={(e)=>setAddressForm(f=>({ ...f, ship_to_country: e.target.value }))}/>
            </div>

            <div style={{ padding: 12, display: 'flex', justifyContent: 'flex-end', gap: 8, borderTop: '1px solid #F3F4F6' }}>
              <button style={S.btn} onClick={() => setShowAddressModal(false)}>Cancel</button>
              <button
                style={S.btnPrimary}
                onClick={async ()=>{
                  if (!addressForm.bill_to_state) { alert('Bill To state is required.'); return; }
                  await saveAddressModal();
                }}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}


{/* step-by-step customer detail wizard */}
{showCustDetailPicker && activeCustomer && (
  <div style={S.pickerMask}>
    <div style={{ ...S.modal, width: 640 }}>
      <div style={{ padding:12, borderBottom:'1px solid #F3F4F6', display:'flex', alignItems:'center', gap:8 }}>
        <User size={16}/>
        <strong>
          {custStep === 'branch'  && 'Select Branch'}
          {custStep === 'ship'    && 'Select Ship To'}
          {custStep === 'contact' && 'Select Contact'}
        </strong>
        <div style={{ flex:1 }} />
        <button
          style={S.btn}
          onClick={() => { setShowCustDetailPicker(false); setCustStep(null); }}
        >
          <XCircle size={16}/> Close
        </button>
      </div>

      <div style={{ padding:12, display:'grid', gridTemplateColumns:'1fr', gap:12 }}>
        {custStep === 'branch' && (
          <div>
            <div style={{ fontWeight:700, marginBottom:6 }}>Branch</div>
            <select
  style={S.select}
  value={selBranchId ?? ''}
  onChange={async (e) => {
    const id = e.target.value ? Number(e.target.value) : null;
    setSelBranchId(id);
    const ships = id ? await fetchShipListForBranch(id) : [];
    setShipList(ships);
    setSelShipId(ships[0]?.id ?? null);
  }}
>
              {branchList.length === 0 && <option value="">(No branches)</option>}
              {branchList.map(b => (
                <option key={b.id} value={b.id}>
                  {b.name || b.display_name || `Branch #${b.id}`}
                </option>
              ))}
            </select>
          </div>
        )}

        {custStep === 'ship' && (
          <div>
            <div style={{ fontWeight:700, marginBottom:6 }}>Ship To</div>
            <select
              style={S.select}
              value={selShipId ?? ''}
              onChange={(e)=>setSelShipId(e.target.value ? Number(e.target.value) : null)}
            >
              {shipList.length === 0 && <option value="">(No shipping addresses)</option>}
              {shipList.map(a => (
                <option key={a.id} value={a.id}>
                 {(a.nickname || a.label || '') + ' ' + [a.street || a.line1 || a.address_line1, a.city, a.state].filter(Boolean).join(', ')}
                </option>
              ))}
            </select>
          </div>
        )}

        {custStep === 'contact' && (
          <div>
            <div style={{ fontWeight:700, marginBottom:6 }}>Contact</div>
            <select
              style={S.select}
              value={selContactId ?? ''}
              onChange={(e)=>setSelContactId(e.target.value ? Number(e.target.value) : null)}
            >
              {contactList.length === 0 && <option value="">(No contacts)</option>}
              {contactList.map(c => (
                <option key={c.id} value={c.id}>
                  {c.name || c.full_name || c.email || `Contact #${c.id}`}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div style={{ padding:12, display:'flex', justifyContent:'flex-end', gap:8, borderTop:'1px solid #F3F4F6' }}>
        {custStep && custStep !== 'branch' && (
          <button
            style={S.btn}
            onClick={() => setCustStep(custStep === 'contact' ? 'ship' : 'branch')}
          >
            Back
          </button>
        )}

        {custStep === 'branch'  && <button style={S.btnPrimary} onClick={applyBranchSelection}>Next</button>}
        {custStep === 'ship'    && <button style={S.btnPrimary} onClick={applyShipSelection}>Next</button>}
        {custStep === 'contact' && (
          <button style={S.btnPrimary} onClick={applyContactSelection}>
            <CheckCircle2 size={16}/> Apply
          </button>
        )}
      </div>
    </div>
  </div>
)}



{/* payment modal */}
{payOpen && (
  <div style={S.pickerMask}>
    <div style={{ ...S.modal, width: 520 }}>
      <div style={{ padding:12, borderBottom:'1px solid #F3F4F6', display:'flex', alignItems:'center', gap:8 }}>
        <CreditCard size={16}/> <strong>Take Payment</strong>
        <div style={{ flex:1 }} />
        <button style={S.btn} onClick={() => setPayOpen(false)}><XCircle size={16}/> Close</button>
      </div>

      <div style={{ padding:12, display:'grid', gap:10 }}>
        <div style={{ fontSize:12, color:'#6B7280' }}>Due: {INR(due)}</div>

        <div style={{ display:'flex', gap:12 }}>
          <label><input type="radio" checked={payMode==='cash'}  onChange={()=>setPayMode('cash')} /> Cash</label>
          <label><input type="radio" checked={payMode==='eftpos'} onChange={()=>setPayMode('eftpos')} /> EFTPOS</label>
          <label><input type="radio" checked={payMode==='split'}  onChange={()=>setPayMode('split')} /> Split</label>
        </div>

        {payMode !== 'split' ? (
          <input
            style={S.input}
            inputMode="decimal"
            placeholder="Amount"
            value={payCash}
            onChange={(e)=>setPayCash(e.target.value)}
          />
        ) : (
          <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:8 }}>
            <div>
              <label style={S.small}>Cash</label>
              <input style={S.input} inputMode="decimal" value={payCash} onChange={(e)=>setPayCash(e.target.value)} />
            </div>
            <div>
              <label style={S.small}>EFTPOS</label>
              <input style={S.input} inputMode="decimal" value={payCard} onChange={(e)=>setPayCard(e.target.value)} />
            </div>
            <div style={{ gridColumn:'1 / -1', fontSize:12, color:'#6B7280' }}>
              Total: {INR(Number(payCash||0) + Number(payCard||0))} / Due: {INR(due)}
            </div>
          </div>
        )}

        <div style={{ display:'flex', justifyContent:'flex-end', gap:8 }}>
          <button
            style={S.btn}
           onClick={async () => {
  const a1 = Number(payCash || 0);
  const a2 = Number(payMode === 'split' ? (payCard || 0) : 0);

  if (payMode === 'cash')   await onAddReceipt(a1, 'cash');
  if (payMode === 'eftpos') await onAddReceipt(a1, 'eftpos');
  if (payMode === 'split') {
    if (a1 > 0) await onAddReceipt(a1, 'cash');
    if (a2 > 0) await onAddReceipt(a2, 'eftpos');
  }

  setPayOpen(false);
  await maybeFulfill(); // will deduct stock if fully paid
}}
          >
            <CheckCircle2 size={16}/> Confirm Payment
          </button>
        </div>
      </div>
    </div>
  </div>
)}

      {/* grid: lines left, totals right */}
 <div style={S.grid}>
   <div style={{ minWidth: 0 }}>{LinesTable}</div>
   <div style={{ width: 380, justifySelf: 'end' }}>{TotalsCard}</div>  {/* below + right */}
 </div>

      {/* Customer picker */}
      {pickCustomerOpen && (
        <div style={S.pickerMask}>
          <div style={S.modal}>
            <div style={{ padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Search size={16}/> <input autoFocus placeholder="Search customer name / phone…" value={customerQuery} onChange={(e)=>setCustomerQuery(e.target.value)} style={{ ...S.input }}/>
              <div style={{ flex: 1 }} />
              <button style={S.btn} onClick={() => setPickCustomerOpen(false)}><XCircle size={16}/> Close</button>
            </div>
            <div style={{ maxHeight: '60vh', overflow: 'auto', padding: 12 }}>
              {custLoading && <div style={{ padding: 12, color: '#6B7280' }}>Loading…</div>}
{!custLoading && customerResults.map((c, idx) => {
  const cid = objId(c);
  return (
    <div
      key={`cust-${cid ?? idx}`}
      style={{ padding: 10, border: '1px solid #E6E9EE', borderRadius: 8, marginBottom: 8, cursor: 'pointer' }}
      onClick={() => startWithCustomer(c)}
    >
      <div style={{ fontWeight: 700 }}>{c.display_name || c.company_name || c.name || 'Customer'}</div>
      <div style={S.small}>{c.phone || c.mobile || '—'}</div>
    </div>
  );
})}
              {!custLoading && customerResults.length === 0 && (
                <div style={{ padding: 12, color: '#6B7280' }}>No customers found.</div>
              )}
            </div>
          </div>
        </div>
      )}
{/* Product picker */}
{itemOpen && (
  <div style={S.pickerMask}>
    <div style={{ ...S.modal, width: 1100 }}>
      <div style={{ padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 8 }}>
        <Search size={16}/>
      <input
  autoFocus
  placeholder={searchMode === 'name' ? "Search items by name…" : "Scan / type barcode…"}
  value={itemQ}
 onChange={(e)=>{
   const v = e.target.value;
   setItemQ(searchMode === 'barcode' ? v.replace(/\D+/g, '') : v);
 }}
  style={{ ...S.input }}
  inputMode={searchMode === 'barcode' ? "numeric" : "text"}
/>
        <div style={{ flex: 1 }} />
        <button style={S.btn} onClick={() => setItemOpen(false)}>
          <XCircle size={16}/> Close
        </button>
      </div>

      <div style={{ maxHeight: '60vh', overflow: 'auto', padding: 12 }}>
        {itemLoading && <div style={{ padding: 12, color: '#6B7280' }}>Loading…</div>}

        {!itemLoading && (itemResults?.length ? (
          itemResults.map((p) => {
             const toDigits = (s) => String(s || '').replace(/\D+/g, '');
 const bc = toDigits(p.barcode) || toDigits(p.ean) || toDigits(p.upc) || '—';
            const dept =
              p.department_name ||
              (typeof p.department === 'object'
                ? (p.department?.name || p.department?.label || p.department?.title)
                : p.department) ||
              '—';
            const hsn  = p.hsn || p.hsn_code || p.hsn_sac || '—';
            const gst  = Number(p.gst_rate ?? p.tax_pct ?? 0);
            const price = Number(p.sell_price ?? p.mrp_inclusive ?? p.mrp ?? p.price ?? 0);

            return (
              <div
                key={p.id}
                style={{
                  border: '1px solid #E6E9EE',
                  borderRadius: 8,
                  padding: 10,
                  marginBottom: 8,
                  display: 'grid',
                  gridTemplateColumns: '1fr 140px 90px 180px',
                  gap: 8,
                  alignItems: 'center'
                }}
              >
                <div>
                  <div style={{ fontWeight: 700 }}>{p.name || p.title || 'Item'}</div>
                  <div style={S.small}>Barcode: {bc} • Dept: {dept}</div>
                </div>

                <div style={{ fontSize: 13 }}>HSN: <strong>{hsn}</strong></div>
                <div style={{ fontSize: 13 }}>GST: <strong>{gst}%</strong></div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10, justifyContent: 'flex-end' }}>
                  <div style={{ fontWeight: 700 }}>{price ? INR(price) : ''}</div>
                   {(() => {
     const k = sellKey(p.id, null); // no variant yet; variant gets rechecked before add
     const known = sellableMap?.[k];
     const soldOut = known && Number(known.sellable || 0) <= 0;
     return (
       <button
         style={{ ...S.btn, opacity: soldOut ? 0.5 : 1, cursor: soldOut ? 'not-allowed' : 'pointer' }}
         disabled={soldOut}
         onClick={() => handleProductSelect(p)}
         title={soldOut ? 'No stock in inventory' : 'Add'}
       >
          Add
       </button>
     );
   })()}
                </div>
              </div>
            );
          })
        ) : (
          <div style={{ padding: 12, color: '#6B7280' }}>No products found.</div>
        ))}
      </div>
    </div>
  </div>
)}
{/* Variant picker */}
{variantOpen && productDetail && (
  <div style={S.pickerMask}>
    <div style={S.modal}>
      <div style={{ padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 8 }}>
        <Search size={16}/> <strong>Select Variant</strong>
        <div style={{ flex: 1 }} />
        <button style={S.btn} onClick={() => setVariantOpen(false)}>
          <XCircle size={16}/> Close
        </button>
      </div>

      <div style={{ maxHeight: '60vh', overflow: 'auto', padding: 12 }}>
        {(productDetail.variants || []).map((v) => (
          <div
            key={v.id}
            style={{
              border: '1px solid #E6E9EE',
              borderRadius: 10,
              padding: 10,
              marginBottom: 8,
              display: 'grid',
              gridTemplateColumns: '1fr auto auto', // info | image | button
              gap: 12,
              alignItems: 'center',
              background: '#fff',
            }}
          >
            {/* left: variant info */}
            <div style={{ minWidth: 0 }}>
              <div style={{ fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {v.colour || v.color || v.description || `Variant #${v.id}`}
              </div>
              {(v.description || v.sku || v.barcode) && (
                <div style={{ fontSize: 12, color: '#6B7280' }}>
 {v.description ? `${v.description} • ` : ''}{v.barcode || v.ean || v.upc || ''}
                </div>
              )}
              {(v.price || v.sell_price || v.mrp_inclusive || v.mrp) ? (
                <div style={{ fontSize: 12, fontWeight: 700 }}>
                  {INR(v.price || v.sell_price || v.mrp_inclusive || v.mrp)}
                </div>
              ) : null}
            </div>

            {/* middle: image */}
            {(v.image_url || productDetail.image_url) ? (
              <img
                src={v.image_url || productDetail.image_url}
                alt=""
                style={{ width: 80, height: 60, objectFit: 'cover', borderRadius: 8, background: '#F3F4F6', border: '1px solid #E5E7EB' }}
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
            ) : <div />}

            {/* right: Select button */}
            <div style={{ display:'flex', justifyContent:'flex-end' }}>
              <button
                style={S.btn}
                onClick={async () => {
   const vId = v.id;
   variantIdRef.current = vId;
   setSelectedVariantId(vId);
   // next step: ask UOM even if there’s only one
   setVariantOpen(false);
   setUomOpen(true);
 }}
              >
                Select
              </button>
            </div>
          </div>
        ))}

        {(!productDetail.variants || productDetail.variants.length === 0) && (
          <div style={{ color: '#6B7280' }}>No variants available.</div>
        )}
      </div>
    </div>
  </div>
)}
    {/* UOM picker */}
{uomOpen && productDetail && (
  <div style={S.pickerMask}>
    <div style={S.modal}>
      <div style={{ padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 8 }}>
        <Search size={16}/> <strong>Select Unit of Measure</strong>
        <div style={{ flex: 1 }} />
        <button style={S.btn} onClick={() => setUomOpen(false)}><XCircle size={16}/> Close</button>
      </div>

      <div style={{ maxHeight: '60vh', overflow: 'auto', padding: 12 }}>
        {uomLoading && <div style={{ padding: 12, color: '#6B7280' }}>Loading…</div>}

        {!uomLoading && (uomChoices.length ? (
          uomChoices.map((u) => (
            <div
              key={u.id}
              style={{ padding: 10, border: '1px solid #E6E9EE', borderRadius: 8, marginBottom: 8, cursor: 'pointer' }}
            onClick={async () => {
  const rowId = u.id;
  const masterId = u.sell_uom_master_id ?? u.sell_uom_id ?? u.uom_id ?? u.unit_id ?? null;
  if (rowId == null) { alert('Invalid UOM: missing id'); return; }

  setSelectedUomId(rowId);
  setSelectedUomMasterId(masterId);

  const vId = variantIdRef.current ?? selectedVariantId; // ← use ref as backup
  const mrps = await getMrpChoices(productDetail.id, vId, masterId ?? rowId);

  setPriceOptions(mrps || []);
  setUomOpen(false);
  setPriceOpen(true);
}}
            >
              <div style={{ fontWeight: 700 }}>{u.sell_uom || u.name || u.code || `UOM #${u.id}`}</div>
            </div>
          ))
        ) : (
          <div style={{ padding: 12, color: '#6B7280' }}>No UOMs found.</div>
        ))}
      </div>
    </div>
  </div>
)}


{priceOpen && productDetail && (
  <div style={S.pickerMask}>
    <div style={S.modal}>
      <div style={{ padding: 12, borderBottom: '1px solid #F3F4F6', display: 'flex', alignItems: 'center', gap: 8 }}>
        <Search size={16}/> <strong>Select MRP</strong>
        <div style={{ flex: 1 }} />
        <button style={S.btn} onClick={() => setPriceOpen(false)}><XCircle size={16}/> Close</button>
      </div>

      <div style={{ maxHeight: '60vh', overflow: 'auto', padding: 12 }}>
        {(priceOptions || []).map((p, i) => {
          const val = Number(p);
          const disabled = !Number.isFinite(val) || val <= 0;
          return (
            <div
              key={`${val}-${i}`}
              style={{
                padding: 10,
                border: '1px solid #E6E9EE',
                borderRadius: 8,
                marginBottom: 8,
                cursor: disabled ? 'not-allowed' : 'pointer',
                display: 'grid',
                gridTemplateColumns: '1fr auto',
                alignItems: 'center',
                opacity: disabled ? 0.6 : 1,
              }}
              onClick={async () => {
                if (disabled) return;
                await onAddItemWithOptions(
                  productDetail,
                  (variantIdRef.current ?? selectedVariantId ?? null),
                  (selectedUomId ?? selectedUomMasterId ?? null),
                  val
                );
                setPriceOpen(false);
                setItemOpen(false);
              }}
            >
              <div style={{ fontWeight: 700 }}>{INR(val)}</div>
              <div style={{ fontSize: 12, color: '#6B7280' }}>Tap to use</div>
            </div>
          );
        })}
        {(!priceOptions || priceOptions.length === 0) && (
          <div style={{ padding: 12, color: '#6B7280' }}>No prices found.</div>
        )}
      </div>
    </div>
  </div>
)}


    </div>
  );
}
