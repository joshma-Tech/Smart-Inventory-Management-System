// src/components/PriceEditor.jsx
import { useEffect, useMemo, useState } from 'react';
import VariantChips from './VariantChips.jsx';
import UomChips from './UomChips.jsx';
import { getProduct, updatePricebook } from '../api';

const to2 = (n) => Math.round(Number(n) * 100) / 100;
const mrpFromBase = (b, gst) => to2(Number(b || 0) * (1 + Number(gst || 0) / 100));
const baseFromMrp = (m, gst) => to2(Number(m || 0) / (1 + Number(gst || 0) / 100));

function PriceEditor({ product, setProduct }) {
  const [variants, setVariants] = useState(product?.variants || []);
  const [uoms, setUoms] = useState(product?.uoms || []);
  const [pricebook, setPricebook] = useState(product?.pricebook || []);

  const [variantId, setVariantId] = useState(null);
  const [sellUom, setSellUom] = useState('');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [hasSticker, setHasSticker] = useState(false);
  const [base, setBase] = useState('');
  const [mrp, setMrp] = useState('');
  const [floorPct, setFloorPct] = useState('');
  const [applyAll, setApplyAll] = useState(false);
  const gst = Number(product?.gst_rate || 0);

  const rowsForScope = useMemo(() => {
    return pricebook
      .filter(r => (sellUom ? r.sell_uom === sellUom : true))
      .filter(r => (variantId == null ? r.variant_id == null : r.variant_id === variantId))
      .sort((a, b) => (a.effective_from < b.effective_from ? 1 : -1));
  }, [pricebook, sellUom, variantId]);

  useEffect(() => {
    (async () => {
      if (!product?.id) return;
      const r = await getProduct(product.id);
      const d = r?.data || r || {};
      setProduct(p => ({ ...p, ...(d || {}) }));
      setVariants(d.variants || []);
      setUoms(d.uoms || []);
      setPricebook(d.pricebook || []);
      if (!sellUom && (d.uoms || []).length) setSellUom(d.uoms[0].sell_uom);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id]);

  useEffect(() => {
    if (base !== '' && mrp === '') setMrp(String(mrpFromBase(base, gst)));
  }, [base, gst, mrp]);

  useEffect(() => {
    if (mrp !== '' && base === '') setBase(String(baseFromMrp(mrp, gst)));
  }, [mrp, gst, base]);

  const loadRow = (r) => {
    setVariantId(r.variant_id ?? null);
    setSellUom(r.sell_uom);
    setDate(r.effective_from);
    setHasSticker(!!r.has_mrp_sticker);
    setBase(r.base_price_excl != null ? String(r.base_price_excl) : '');
    setMrp(r.mrp_inclusive != null ? String(r.mrp_inclusive) : '');
    setFloorPct(r.loss_indicator_pct != null ? String(r.loss_indicator_pct) : '');
  };

  const save = async (e) => {
    e?.preventDefault?.();
    if (!product?.id || !sellUom || !date) return;

    let rows = [];
    if (applyAll && variantId == null) {
      const hasUom = (vid) => uoms.some(u => u.sell_uom === sellUom && (u.variant_id == null || u.variant_id === vid));
      const targets = variants.filter(v => hasUom(v.id));
      rows = targets.map(v => ({
        variant_id: v.id,
        sell_uom: sellUom,
        effective_from: date,
        base_price_excl: base !== '' ? Number(base) : null,
        mrp_inclusive: mrp !== '' ? Number(mrp) : null,
        has_mrp_sticker: !!hasSticker,
        loss_indicator_pct: floorPct !== '' ? Number(floorPct) : null,
      }));
    } else {
      rows = [{
        variant_id: variantId || null,
        sell_uom: sellUom,
        effective_from: date,
        base_price_excl: base !== '' ? Number(base) : null,
        mrp_inclusive: mrp !== '' ? Number(mrp) : null,
        has_mrp_sticker: !!hasSticker,
        loss_indicator_pct: floorPct !== '' ? Number(floorPct) : null,
      }];
    }

    await updatePricebook(product.id, { rows });

    const r = await getProduct(product.id);
    const d = r?.data || r || {};
    setProduct(p => ({ ...p, ...(d || {}) }));
    setPricebook(d.pricebook || []);
  };

  return (
    <div className="prod-scope grid grid-cols-1 lg:grid-cols-[300px_1fr] gap-4">
      <div>
        <div className="mb-3">
          <div className="text-xs text-gray-600 mb-1">Variant scope</div>
          <VariantChips variants={variants} value={variantId} onChange={setVariantId} />
        </div>
        <div className="mb-3">
          <div className="text-xs text-gray-600 mb-1">Sell UOM</div>
          <UomChips uoms={uoms} variantId={variantId} value={sellUom} onChange={setSellUom} />
        </div>

        <div className="border rounded-lg bg-white max-h-[420px] overflow-auto">
          <div className="px-3 py-2 text-sm font-medium border-b bg-gray-50">Schedules</div>
          <ul className="divide-y">
            {rowsForScope.map(r => (
              <li key={`${r.variant_id || 'p'}-${r.sell_uom}-${r.effective_from}`}>
                <button
                  type="button"
                  className="w-full text-left px-3 py-2 hover:bg-gray-50 text-sm"
                  onClick={() => loadRow(r)}
                >
                  <div className="font-medium">{r.effective_from}</div>
                  <div className="text-xs text-gray-600">
                    Base ₹{r.base_price_excl} • {r.mrp_inclusive ? `MRP ₹${r.mrp_inclusive}` : 'MRP —'}
                  </div>
                </button>
              </li>
            ))}
            {rowsForScope.length === 0 && <li className="px-3 py-6 text-sm text-gray-500">No rows</li>}
          </ul>
        </div>
      </div>

      <form onSubmit={save} className="grid gap-3">
        <div className="border rounded-2xl p-4 bg-white">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="text-2xl font-semibold">{product?.name}</div>
              <div className="text-sm text-gray-600 mt-1 flex flex-wrap items-center gap-2">
                <span>ID: <code>{product?.id}</code></span>
                {product?.barcode ? <span>• Barcode: <code>{product.barcode}</code></span> : null}
                {product?.shortcut_code ? <span>• Shortcut: <code>{product.shortcut_code}</code></span> : null}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-6 gap-y-2 text-sm">
              <div className="text-gray-500">Base UOM</div><div>{product?.base_uom || 'NOS'}</div>
              <div className="text-gray-500">HSN</div><div>{product?.hsn_code || '-'}</div>
              <div className="text-gray-500">GST %</div><div>{product?.gst_rate ?? '-'}</div>
              <div className="text-gray-500">Brand</div><div>{product?.brand_id ?? '-'}</div>
              <div className="text-gray-500">Category</div><div>{product?.category_id ?? '-'}</div>
              <div className="text-gray-500">Department</div><div>{product?.department_id ?? '-'}</div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="grid gap-1">
            <span className="text-sm">Effective from *</span>
            <input type="date" className="border rounded px-3 py-2" value={date} onChange={e => setDate(e.target.value)} />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">MRP sticker?</span>
            <label className="flex items-center gap-2 px-2 py-2 border rounded bg-white">
              <input type="checkbox" checked={hasSticker} onChange={e => setHasSticker(e.target.checked)} />
              <span>Yes</span>
            </label>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="grid gap-1">
            <span className="text-sm">Base price (exclusive)</span>
            <input
              className="border rounded px-3 py-2" type="number" step="0.01"
              value={base}
              onChange={e => { setBase(e.target.value); if (e.target.value === '') setMrp(''); }}
            />
          </label>
          <label className="grid gap-1">
            <span className="text-sm">MRP (inclusive)</span>
            <input
              className="border rounded px-3 py-2" type="number" step="0.01"
              value={mrp}
              onChange={e => { setMrp(e.target.value); if (e.target.value === '') setBase(''); }}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="grid gap-1">
            <span className="text-sm">Loss floor %</span>
            <input className="border rounded px-3 py-2" type="number" step="0.01"
                   value={floorPct} onChange={e => setFloorPct(e.target.value)} />
          </label>
          <div className="grid gap-1">
            <span className="text-sm">Preview</span>
            <div className="text-xs text-gray-700 border rounded px-3 py-2 bg-white">
              GST @ {gst}% → ₹{to2((Number(base || 0)) * gst / 100)} • Net incl ₹{mrp || '-'} • Net excl ₹{base || '-'}
            </div>
          </div>
        </div>

        {variantId == null && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={applyAll} onChange={e => setApplyAll(e.target.checked)} />
            <span>Apply to all variants (only those that have this UOM)</span>
          </label>
        )}

        <div>
          <button className="btn primary">Save row</button>
        </div>
      </form>
    </div>
  );
}

export default PriceEditor;