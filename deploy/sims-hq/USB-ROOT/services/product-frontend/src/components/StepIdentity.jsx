// src/components/StepIdentity.jsx
import { useEffect, useMemo, useState } from "react";

/* ----- API helpers (works with your gateway on :40001) ----- */
const API = `${window.location.protocol}//${window.location.hostname}:40001/product`;
const j = (r) => (r.ok ? r.json() : r.text().then((t) => Promise.reject(new Error(t || `${r.status}`))));
const get = (p) => fetch(`${API}${p}`, { credentials: "include" }).then(j);
const post = (p, body) =>
  fetch(`${API}${p}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(j);

/* expected endpoints (payloads with { ok, data })
   - GET /departments                     -> { ok:true, data:[{id,name}] }
   - POST /departments                    -> { ok:true, data:{id,name} }
   - GET /categories                      -> { ok:true, data:[{id,name}] }
   - POST /categories                     -> { ok:true, data:{id,name} }
   - GET /brands                          -> { ok:true, data:[{id,name}] }
   - POST /brands                         -> { ok:true, data:{id,name} }
   - GET /hsn-gst?q=                      -> { ok:true, data:[{hsn_code, description, ...}] }
   - GET /hsn-gst/:hsn                    -> { ok:true, data:{ hsn_code, gst_rate, ... } }
*/

export default function StepIdentity({ initial = {}, onNext, onBack, onChange }) {
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");

  // note: product id is assigned by server on create; we just display placeholder
  const [productId] = useState(initial.product_id || "(auto)");

  // barcode: if auto, leave blank and server will generate
  const [autoBarcode, setAutoBarcode] = useState(true);
  const [barcode, setBarcode] = useState(initial.barcode || "");

  // core identity
  const [producer, setProducer] = useState(initial.producer || "");
  const [nick, setNick] = useState(initial.nick || "");

  // lookups (arrays from DB)
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);

  // selected IDs
  const [deptId, setDeptId] = useState(initial.department_id ?? "");
  const [catId, setCatId] = useState(initial.category_id ?? "");
  const [brandId, setBrandId] = useState(initial.brand_id ?? "");

  // HSN
  const [hsnList, setHsnList] = useState([]);  // raw rows from DB
  const [hsn, setHsn] = useState(initial.hsn_code || "");
  const [gst, setGst] = useState(initial.gst ?? "");

  // helpers
  const byName = (arr, name) =>
    arr.find((v) => v.name?.toLowerCase() === String(name).trim().toLowerCase());
  const selName = (arr, id) => arr.find((v) => Number(v.id) === Number(id))?.name || "";

  // unique HSN codes for dropdown (keep first row per code)
  const uniqueHsns = useMemo(() => {
    const m = new Map();
    (Array.isArray(hsnList) ? hsnList : []).forEach((r) => {
      const code = r.hsn_code || r.hsn || "";
      if (code && !m.has(code)) m.set(code, r);
    });
    return Array.from(m.values()).sort((a, b) => String(a.hsn_code).localeCompare(String(b.hsn_code)));
  }, [hsnList]);

  // bootstrap lists
  useEffect(() => {
    (async () => {
      try {
        const [deps, cats, brs, hsns] = await Promise.all([
          get("/departments").catch(() => ({ ok: true, data: [] })),
          get("/categories").catch(() => ({ ok: true, data: [] })),
          get("/brands").catch(() => ({ ok: true, data: [] })),
          get("/hsn-gst?q=").catch(() => ({ ok: true, data: [] })),
        ]);

        setDepartments(deps?.data ?? deps ?? []);
        setCategories(cats?.data ?? cats ?? []);
        setBrands(brs?.data ?? brs ?? []);
        setHsnList(hsns?.data ?? hsns ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // when HSN changes → fetch GST
  useEffect(() => {
    if (!hsn) {
      setGst("");
      return;
    }
    get(`/hsn-gst/${encodeURIComponent(hsn)}`)
      .then((d) => setGst(d?.data?.gst_rate ?? d?.gst_rate ?? ""))
      .catch(() => setGst(""));
  }, [hsn]);

  // bubble up partial to parent
  useEffect(() => {
    onChange?.({
      product_id: productId,                 // display placeholder
      barcode: autoBarcode ? "" : barcode,  // blank = server will auto-generate
      producer,
      nick,

      department_id: deptId ? Number(deptId) : null,
      category_id: catId ? Number(catId) : null,
      brand_id: brandId ? Number(brandId) : null,

      // also send names (handy for review screens)
      department: selName(departments, deptId),
      category: selName(categories, catId),
      brand: selName(brands, brandId),

      hsn_code: hsn,
      gst,
    });
  }, [productId, autoBarcode, barcode, producer, nick, deptId, catId, brandId, departments, categories, brands, hsn, gst, onChange]);

  // add new department/category/brand by name
  const handleAdd = async (kind, name) => {
    const trimmed = String(name || "").trim();
    if (!trimmed) return;

    const sets = {
      department: [departments, setDepartments, setDeptId, "/departments"],
      category: [categories, setCategories, setCatId, "/categories"],
      brand: [brands, setBrands, setBrandId, "/brands"],
    };
    const [list, setList, setSel, url] = sets[kind];

    // duplicate by name (case-insensitive)
    const existing = byName(list, trimmed);
    if (existing) {
      setSel(existing.id);
      setMsg(`You already added “${trimmed}”. Selected it for you.`);
      setTimeout(() => setMsg(""), 2200);
      return;
    }

    try {
      const res = await post(url, { name: trimmed });
      const created = res?.data ?? res ?? { id: Math.random().toString(36).slice(2, 10), name: trimmed };
      setList([...list, created]);
      setSel(created.id);
    } catch {
      // fallback (offline)
      const fake = { id: Math.random().toString(36).slice(2, 10), name: trimmed };
      setList([...list, fake]);
      setSel(fake.id);
    }
  };

  const askAdd = (kind) => {
    const label = kind.charAt(0).toUpperCase() + kind.slice(1);
    const name = window.prompt(`New ${label} name`);
    if (name) handleAdd(kind, name);
  };

  const canNext = useMemo(() => {
    const haveBarcode = autoBarcode ? true : Boolean(barcode);
    return haveBarcode && producer && deptId && catId && brandId && hsn && gst !== "";
  }, [autoBarcode, barcode, producer, deptId, catId, brandId, hsn, gst]);

  const submit = () => {
    const payload = {
      product_id: productId,
      barcode: autoBarcode ? "" : barcode,
      producer,
      nick,
      department_id: deptId ? Number(deptId) : null,
      category_id: catId ? Number(catId) : null,
      brand_id: brandId ? Number(brandId) : null,
      hsn_code: hsn,
      gst,
    };
    onNext?.(payload);
  };

  if (loading) return <div className="p-6">Loading…</div>;

  return (
    <section className="prod-scope">
      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="um-title">Product identity</div>

        {msg && <div className="um-msg mb-3">{msg}</div>}

        <div className="um-form-grid">
          {/* Product ID (server-generated) */}
          <div className="um-field">
            <label className="um-label">Product ID<span className="req">*</span></label>
            <input className="um-input" value={productId} readOnly />
          </div>

          {/* Barcode + auto toggle */}
          <div className="um-field">
            <label className="um-label">Barcode<span className="req">*</span></label>
            <div className="um-input-row">
              <input
                className="um-input"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                disabled={autoBarcode}
                placeholder={autoBarcode ? "Will be generated on save" : "EAN/UPC"}
              />
              <label
                className={`tick ${autoBarcode ? "on" : ""}`}
                onClick={() => setAutoBarcode((v) => !v)}
                title="Auto barcode"
              >
                <span className="box" />
              </label>
            </div>
          </div>

          {/* Producer name */}
          <div className="um-field">
            <label className="um-label">Producer name<span className="req">*</span></label>
            <input
              className="um-input"
              value={producer}
              onChange={(e) => setProducer(e.target.value)}
              placeholder="e.g., Acme Foods Pvt Ltd"
            />
          </div>

          {/* Nick code */}
          <div className="um-field">
            <label className="um-label">Nick code</label>
            <input
              className="um-input"
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              placeholder="Internal short code (optional)"
            />
          </div>

          {/* Department (dropdown + add) */}
          <div className="um-field">
            <label className="um-label">Department<span className="req">*</span></label>
            <div className="um-input-row">
              <select className="um-input" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
                <option value="">Select department…</option>
                {departments.map((d) => (
                  <option key={d.id || d.name} value={d.id}>{d.name}</option>
                ))}
              </select>
              <button className="btn sm" type="button" onClick={() => askAdd("department")}>+ New</button>
            </div>
          </div>

          {/* Category */}
          <div className="um-field">
            <label className="um-label">Category<span className="req">*</span></label>
            <div className="um-input-row">
              <select className="um-input" value={catId} onChange={(e) => setCatId(e.target.value)}>
                <option value="">Select category…</option>
                {categories.map((c) => (
                  <option key={c.id || c.name} value={c.id}>{c.name}</option>
                ))}
              </select>
              <button className="btn sm" type="button" onClick={() => askAdd("category")}>+ New</button>
            </div>
          </div>

          {/* Brand */}
          <div className="um-field">
            <label className="um-label">Brand<span className="req">*</span></label>
            <div className="um-input-row">
              <select className="um-input" value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                <option value="">Select brand…</option>
                {brands.map((b) => (
                  <option key={b.id || b.name} value={b.id}>{b.name}</option>
                ))}
              </select>
              <button className="btn sm" type="button" onClick={() => askAdd("brand")}>+ New</button>
            </div>
          </div>

          {/* HSN -> GST */}
          <div className="um-field">
            <label className="um-label">HSN code<span className="req">*</span></label>
            <select
              className="um-input"
              value={hsn}
              onChange={(e) => setHsn(e.target.value)}
            >
              <option value="">Select HSN…</option>
              {uniqueHsns.map((h) => (
                <option key={h.hsn_code} value={h.hsn_code}>
                  {h.hsn_code} — {h.description || "—"}
                </option>
              ))}
            </select>
          </div>

          <div className="um-field">
            <label className="um-label">GST (%)</label>
            <input className="um-input" value={gst} readOnly />
          </div>
        </div>

        {/* actions */}
        <div className="mt-6 flex justify-end gap-12">
          {onBack && (
            <button className="btn sm" type="button" onClick={onBack}>
              Back
            </button>
          )}
          <button
            className="um-save"
            type="button"
            disabled={!canNext}
            onClick={submit}
            title={canNext ? "Next" : "Fill required fields"}
          >
            Next
          </button>
        </div>
      </div>
    </section>
  );
}