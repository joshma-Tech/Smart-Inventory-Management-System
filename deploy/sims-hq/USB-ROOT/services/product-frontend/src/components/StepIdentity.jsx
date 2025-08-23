import { useEffect, useMemo, useState, forwardRef, useImperativeHandle } from "react";

/* ----- API helpers (gateway on :40001) ----- */
const API = `${window.location.protocol}//${window.location.hostname}:40001/product`;
const j = async (r) => {
  const text = await r.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (r.ok) return data;
  throw new Error(data?.message || text || `${r.status}`);
};
const get  = (p) => fetch(`${API}${p}`, { credentials: "include" }).then(j);
const post = (p, body) =>
  fetch(`${API}${p}`, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(j);
const put = (p, body) =>
 fetch(`${API}${p}`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }).then(j);

/* Local catalogue (used as fallback + to stage “+ New” until submit) */
const CATALOG_KEY = "prodCatalog:v2";
const blankCat = () => ({ department: [], category: [], brand: [] });
const loadCatalog = () => {
  try { return JSON.parse(localStorage.getItem(CATALOG_KEY)) || blankCat(); }
  catch { return blankCat(); }
};
const saveCatalog = (obj) => { try { localStorage.setItem(CATALOG_KEY, JSON.stringify(obj)); } catch {} };

/* utils */
const isTmp = (id) => typeof id === "string" && id.startsWith("tmp:");
const tmpId = () => `tmp:${Math.random().toString(36).slice(2,9)}`;
/** Generate a high numeric id on the client when the backend route is missing.
 *  We keep ids >= 900000 to avoid clashing with real ones later.
 */
const nextClientId = (list) => {
  const nums = list.map(x => Number(x.id)).filter(n => Number.isFinite(n) && n > 0);
  const max = nums.length ? Math.max(...nums) : 0;
  return max >= 900000 ? max + 1 : Math.max(max + 1, 900000);
};

const numOrNull = (v) => (v == null || v === "" ? null : Number(v));
const toSel = (v) => (v === 0 || v === '0' || v == null ? '' : String(v));

const StepIdentity = forwardRef(function StepIdentity({ initial = {}, onChange }, ref) {
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  // server-generated after submit
  const [productId, setProductId] = useState(initial.product_id || "(auto)");

  // barcode (auto or manual)
  const [autoBarcode, setAutoBarcode] = useState(
    initial?.autoBarcode != null
      ? !!initial.autoBarcode
      : !(initial?.barcode && String(initial.barcode).trim() !== "")
  );
  const [barcode, setBarcode] = useState(initial.barcode || "");

  // core identity
  const [producer, setProducer] = useState(initial.producer || "");
  const [nick, setNick] = useState(initial.nick || "");

  // lists (objects: {id,name, pending?})
  const [departments, setDepartments] = useState([]);
  const [categories, setCategories] = useState([]);
  const [brands, setBrands] = useState([]);
  // whether /departments, /categories, /brands endpoints are available
  const [refRoutesUp, setRefRoutesUp] = useState(true);

  // selected values (id can be number or "tmp:xxxx")
  const [deptId, setDeptId] = useState(toSel(initial.department_id));
  const [catId, setCatId] = useState(toSel(initial.category_id));
  const [brandId, setBrandId] = useState(toSel(initial.brand_id));

  // HSN/GST
  const [hsnList, setHsnList] = useState([]);
  const [hsn, setHsn] = useState(initial.hsn_code || "");
  const [gst, setGst] = useState(initial.gst ?? "");

  const byId = (arr, id) =>
    arr.find((x) => (isTmp(id) ? x.id === id : Number(x.id) === Number(id)));

  // unique HSNs for dropdown
  const uniqueHsns = useMemo(() => {
    const m = new Map();
    (Array.isArray(hsnList) ? hsnList : []).forEach((r) => {
      const code = r.hsn_code || r.hsn || "";
      if (code && !m.has(code)) m.set(code, r);
    });
    return Array.from(m.values()).sort((a, b) => String(a.hsn_code).localeCompare(String(b.hsn_code)));
  }, [hsnList]);

  /* bootstrap lists */
  useEffect(() => {
    (async () => {
      try {
        const mem = loadCatalog();

        // Try server refs; fall back to local memory if 404
        const [deps, cats, brs] = await Promise.all([
          get("/departments").catch((e) => {
            setRefRoutesUp(false);
            return { data: mem.department };
          }),
          get("/categories").catch((e) => {
            setRefRoutesUp(false);
            return { data: mem.category };
          }),
          get("/brands").catch((e) => {
            setRefRoutesUp(false);
            return { data: mem.brand };
          }),
        ]);

        setDepartments((deps?.data || []).map((d) => ({ id: d.id, name: d.name })));
        setCategories((cats?.data || []).map((d) => ({ id: d.id, name: d.name })));
        setBrands((brs?.data || []).map((d) => ({ id: d.id, name: d.name })));

        const hsns = await get("/hsn-gst?q=").catch(() => ({ data: [] }));
        setHsnList(hsns?.data ?? []);
      } finally {
        setLoading(false);
      }
    })();
  }, []);
// After lists load, reconcile selection by name if id isn't in list
useEffect(() => {
  if (loading) return;

  const byName = (list, targetName) =>
    list.find(x =>
      String(x.name).toLowerCase() === String(targetName || '').toLowerCase()
    );

  const ensureSel = (list, sel, setSel, nameFromDraft) => {
    const hasId = sel && list.some(x => String(x.id) === String(sel));
    if (!hasId && nameFromDraft) {
      const m = byName(list, nameFromDraft);
      if (m) setSel(String(m.id));
    }
  };

  ensureSel(departments, deptId, setDeptId, initial.department);
  ensureSel(categories,  catId,  setCatId,  initial.category);
  ensureSel(brands,      brandId,setBrandId,initial.brand);
}, [loading, departments, categories, brands]);


  /* GST from HSN */
  useEffect(() => {
    if (!hsn) { setGst(""); return; }
    get(`/hsn-gst/${encodeURIComponent(hsn)}`)
      .then((d) => setGst(d?.data?.gst_rate ?? d?.gst_rate ?? ""))
      .catch(() => setGst(""));
  }, [hsn]);

  // (rehydrate effect removed)

  /* bubble draft up (names for review) */
  useEffect(() => {
    onChange?.({
      product_id: productId,
      barcode: autoBarcode ? "" : barcode,
      producer,
      nick,
      department_id: isTmp(deptId) ? null : numOrNull(deptId),
      category_id:  isTmp(catId)  ? null : numOrNull(catId),
      brand_id:     isTmp(brandId)? null : numOrNull(brandId),
      department: byId(departments, deptId)?.name || "",
      category:   byId(categories, catId)?.name || "",
      brand:      byId(brands, brandId)?.name || "",
      hsn_code: hsn,
      gst,
      autoBarcode,
    });
  }, [productId, autoBarcode, barcode, producer, nick, deptId, catId, brandId, departments, categories, brands, hsn, gst, onChange]);

  /* + New (stage locally; persist on submit) */
  const addItem = (kind) => {
    const name = (window.prompt(`New ${kind[0].toUpperCase() + kind.slice(1)} name`) || "").trim();
    if (!name) return;

    const map = {
      department: [departments, setDepartments, setDeptId],
      category:   [categories, setCategories, setCatId],
      brand:      [brands, setBrands, setBrandId],
    };
    const [list, setList, setSel] = map[kind];

    // duplicates by name
    const exists = list.find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (exists) {
      setSel(exists.id);
      setMsg(`“${name}” already exists. Selected it.`);
      setTimeout(() => setMsg(""), 1800);
      return;
    }

    const item = { id: tmpId(), name, pending: true }; // temp until submit()
    const updated = [...list, item].sort((a, b) => a.name.localeCompare(b.name));
    setList(updated);
    setSel(item.id);

    // store in local memory too (so refresh keeps it)
    const mem = loadCatalog();
    const copy = { ...mem, [kind]: updated };
    saveCatalog(copy);
  };

  /* required to proceed */
const canNext = useMemo(() => {
  const haveBarcode = autoBarcode ? true : Boolean((barcode || '').trim());
  const validHsn    = /^\d{6}$/.test(String(hsn || ''));  // must be 6 digits
  return (
    haveBarcode &&
    (producer || '').trim() &&
    validHsn &&
    gst !== '' &&
    deptId && catId && brandId
  );
}, [autoBarcode, barcode, producer, hsn, gst, deptId, catId, brandId]);
  /* ensure pending refs exist on server; returns numeric id (falls back to local id if route missing) */
  const ensureRef = async (kind, id) => {
    if (!isTmp(id)) return Number(id);

    const map = {
      department: [departments, setDepartments, "/departments"],
      category:   [categories, setCategories, "/categories"],
      brand:      [brands, setBrands, "/brands"],
    };
    const [list, setList, url] = map[kind];
    const item = byId(list, id);
    if (!item) throw new Error(`Missing ${kind}`);

    // If we detected that the routes are unavailable, skip network
    const doOffline = async () => {
      const clientId = nextClientId(list);
      const updated = list.map((x) => (x.id === id ? { id: clientId, name: item.name } : x));
      setList(updated);
      const mem = loadCatalog();
      saveCatalog({ ...mem, [kind]: updated });
      setMsg(`${kind} created offline — using local id ${clientId}.`);
      setTimeout(() => setMsg(""), 2000);
      return clientId;
    };

    if (!refRoutesUp) {
      return doOffline();
    }

    try {
      const created = await post(url, { name: item.name }); // {id,name} or {data:{id,name}}
      const row = created?.data ?? created;
      const updated = list.map((x) => (x.id === id ? { id: row.id, name: row.name } : x));
      setList(updated);
      const mem = loadCatalog();
      saveCatalog({ ...mem, [kind]: updated });
      return Number(row.id);
    } catch (_e) {
      // mark routes down and fall back to offline ids
      setRefRoutesUp(false);
      return doOffline();
    }
  };

const submit = async () => {
  const missing = [];
  const haveBarcode = autoBarcode ? true : Boolean(barcode);
  if (!haveBarcode) missing.push("Barcode (or enable auto)");
  if (!producer) missing.push("Producer name");
  if (!hsn) missing.push("HSN code");
  if (gst === "") missing.push("GST %");
  if (!deptId) missing.push("Department");
  if (!catId) missing.push("Category");
  if (!brandId) missing.push("Brand");
  if (missing.length) {
    const err = new Error(`Required: ${missing.join(", ")}`);
    setMsg(err.message); setTimeout(() => setMsg(""), 2200);
    throw err;
  }

  setSaving(true);
  try {
    // persist any staged (+New) refs first
    const finalDeptId  = await ensureRef("department", deptId);
    const finalCatId   = await ensureRef("category",   catId);
    const finalBrandId = await ensureRef("brand",      brandId);

    // ✅ clean & validate HSN (only 6 digits go to backend)
    const hsnClean = (String(hsn || '').match(/\d{6}/) || [''])[0];
    if (hsnClean.length !== 6) {
      const err = new Error('HSN code must be 6 digits');
      setMsg(err.message); setTimeout(() => setMsg(""), 2200);
      throw err;
    }

    // ✅ new payload (trim strings; remove size/product_group)
    const body = {
      name: (producer || '').trim(),
      barcode: autoBarcode ? '' : (barcode || '').trim(),
      shortcut_code: (nick || '').trim() || null,

      department_id: Number(finalDeptId),
      category_id:   Number(finalCatId),
      brand_id:      Number(finalBrandId),

      hsn_code: hsnClean,
    };
    if (autoBarcode) delete body.barcode;   // don't touch existing barcode on PUT

    // create or update
    if (Number.isFinite(Number(productId))) {
      await put(`/products/${Number(productId)}`, body);
      const created = { id: Number(productId) };
      setProductId(created.id);
      return created;
    } else {
      const res = await post("/products", body);
      const created = res?.data || res || {};
      setProductId(created.id ?? "(auto)");
      if (created.barcode) { setBarcode(created.barcode); }  // keep it in the form
      return created;
    }
  } catch (e) {
    setMsg(e?.message || "Failed to save product");
    setTimeout(() => setMsg(""), 2800);
    throw e;
  } finally {
    setSaving(false);
  }
};

  useImperativeHandle(ref, () => ({
    submit,
    isValid: () => canNext,
    getDraft: () => ({
      product_id: productId,
      barcode: autoBarcode ? "" : barcode,
      producer,
      nick,
      department_id: isTmp(deptId) ? null : numOrNull(deptId),
      category_id:  isTmp(catId)  ? null : numOrNull(catId),
      brand_id:     isTmp(brandId)? null : numOrNull(brandId),
      hsn_code: hsn,
      gst,
      autoBarcode,
    }),
  }));

  if (loading) return <div className="p-6">Loading…</div>;

  return (
    <section className="prod-scope">
      <div className="max-w-5xl mx-auto px-4 py-6">
        <div className="um-title">Product identity</div>
        {!refRoutesUp && (
          <div className="um-msg mb-2">Reference lists (Departments/Categories/Brands) are offline — using local ids. They’ll be saved with the product.</div>
        )}
        {msg && <div className="um-msg mb-3">{msg}</div>}

        <div className="um-form-grid">
          {/* Product ID */}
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

          {/* Producer */}
          <div className="um-field">
            <label className="um-label">Product name<span className="req">*</span></label>
            <input
              className="um-input"
              value={producer}
              onChange={(e) => setProducer(e.target.value)}
              placeholder="e.g., Acme Foods Pvt Ltd"
            />
          </div>

          {/* Nick */}
          <div className="um-field">
            <label className="um-label">Nick code</label>
            <input
              className="um-input"
              value={nick}
              onChange={(e) => setNick(e.target.value)}
              placeholder="Internal short code (optional)"
            />
          </div>

          {/* Department */}
          <div className="um-field">
            <label className="um-label">Department<span className="req">*</span></label>
            <div className="um-input-row">
              <select className="um-input" value={deptId} onChange={(e) => setDeptId(e.target.value)}>
                <option value="">Select department…</option>
                {departments.map((d) => (
                  <option key={String(d.id)} value={String(d.id)}>{d.name}</option>
                ))}
              </select>
              <button className="btn sm" type="button" onClick={() => addItem("department")}>+ New</button>
            </div>
          </div>

          {/* Category */}
          <div className="um-field">
            <label className="um-label">Category<span className="req">*</span></label>
            <div className="um-input-row">
              <select className="um-input" value={catId} onChange={(e) => setCatId(e.target.value)}>
                <option value="">Select category…</option>
                {categories.map((c) => (
                  <option key={String(c.id)} value={String(c.id)}>{c.name}</option>
                ))}
              </select>
              <button className="btn sm" type="button" onClick={() => addItem("category")}>+ New</button>
            </div>
          </div>

          {/* Brand */}
          <div className="um-field">
            <label className="um-label">Brand<span className="req">*</span></label>
            <div className="um-input-row">
              <select className="um-input" value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                <option value="">Select brand…</option>
                {brands.map((b) => (
                  <option key={String(b.id)} value={String(b.id)}>{b.name}</option>
                ))}
              </select>
              <button className="btn sm" type="button" onClick={() => addItem("brand")}>+ New</button>
            </div>
          </div>

          {/* HSN → GST */}
          <div className="um-field">
            <label className="um-label">HSN code<span className="req">*</span></label>
            <select className="um-input" value={hsn} onChange={(e) => setHsn(e.target.value)}>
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
      </div>
    </section>
  );
});

export default StepIdentity;