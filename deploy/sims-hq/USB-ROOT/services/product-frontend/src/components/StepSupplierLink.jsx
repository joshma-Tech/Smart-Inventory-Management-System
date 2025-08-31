import { useEffect, useMemo, useState } from 'react';
import Select from 'react-select';
import {
  listSuppliers,
  getProductSuppliers,
  linkProductSupplier,
  setPrimarySupplier,
  unlinkProductSupplier,
} from '../api';

export default function StepSupplierLink({ product, onChange }) {
  const productId = product?.id;
  const [supplierOpts, setSupplierOpts] = useState([]);
  const [linked, setLinked] = useState([]);
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const pluck = (res) => (Array.isArray(res) ? res : (Array.isArray(res?.data) ? res.data : []));

  const loadSuppliers = async () => {
    try {
      const res = await listSuppliers({ limit: 100 });
      setSupplierOpts(pluck(res).map(s => ({
        value: s.id,
        label: s.company_name,
        email: s.email,
        phone: s.phone,
      })));
    } catch (e) {
      setErr('Failed to load suppliers');
      console.error(e);
    }
  };

  const loadLinked = async () => {
    if (!productId) return;
    try {
      const res = await getProductSuppliers(productId);
      setLinked(pluck(res));
    } catch (e) {
      setErr('Failed to load linked suppliers');
      console.error(e);
    }
  };

  useEffect(() => {
    loadSuppliers();
  }, []);

  useEffect(() => {
    loadLinked();
  }, [productId]);

  const add = async () => {
    if (!productId || !selected) return;
    setBusy(true);
    setErr('');
    try {
      await linkProductSupplier(productId, {
        supplier_id: selected.value,
        is_primary: false,
      });
      setSelected(null);
      await loadLinked();
      onChange?.(product); // keep parent product intact
    } catch (e) {
      setErr('Could not add supplier (check permissions / backend route).');
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  const makePrimary = async (supplierId) => {
    setBusy(true);
    setErr('');
    try {
      await setPrimarySupplier(productId, supplierId);
      await loadLinked();
    } catch (e) {
      setErr('Could not set primary supplier.');
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  const removeLink = async (supplierId) => {
    setBusy(true);
    setErr('');
    try {
      await unlinkProductSupplier(productId, supplierId);
      await loadLinked();
    } catch (e) {
      setErr('Could not remove supplier link.');
      console.error(e);
    } finally {
      setBusy(false);
    }
  };

  const primaryId = useMemo(
    () => linked.find(l => l.is_primary)?.supplier_id ?? null,
    [linked]
  );

  if (!productId) {
    return <div className="text-sm text-gray-600">Create/save the product first to link suppliers.</div>;
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="mb-3 font-medium">Add supplier</div>
        <div className="flex flex-col md:flex-row md:items-center gap-3">
          <div className="md:flex-1 min-w-[240px]">
            <Select
              isDisabled={busy}
              value={selected}
              onChange={setSelected}
              options={supplierOpts}
              placeholder="Search supplier…"
            />
          </div>
          <button
  type="button"                                // ✅ add this
  className="btn primary px-4 py-2 rounded-xl disabled:opacity-60"
  onClick={add}
  disabled={busy || !selected}
>
  {busy ? 'Working…' : 'Add'}
</button>
        </div>
        {err && <div className="mt-3 text-sm text-red-600">{err}</div>}
      </div>

      <div className="rounded-2xl border bg-white p-4 shadow-sm">
        <div className="mb-3 font-medium">Linked suppliers</div>
        {linked.length === 0 ? (
          <div className="text-sm text-gray-600">No suppliers linked yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="text-left text-gray-500 border-b">
                <tr>
                  <th className="py-2 pr-4">Supplier</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Phone</th>
                  <th className="py-2 pr-4">Primary</th>
                  <th className="py-2 pr-4"></th>
                </tr>
              </thead>
              <tbody>
                {linked.map((link) => {
                  const sup = supplierOpts.find(o => o.value === link.supplier_id);
                  return (
                    <tr key={link.supplier_id} className="border-b last:border-b-0">
                      <td className="py-2 pr-4">{sup?.label || link.supplier_name || link.supplier_id}</td>
                      <td className="py-2 pr-4">{sup?.email || link.email || '-'}</td>
                      <td className="py-2 pr-4">{sup?.phone || link.phone || '-'}</td>
                      <td className="py-2 pr-4">
                        {link.is_primary ? (
                          <span className="inline-flex items-center rounded-full border px-2 py-0.5 text-xs">
                            Primary
                          </span>
                        ) : (
                        <button
  type="button"                                // ✅ add this
  className="text-blue-600 hover:underline disabled:opacity-60"
  onClick={() => makePrimary(link.supplier_id)}
  disabled={busy || primaryId === link.supplier_id}
>
  Make primary
</button>
                        )}
                      </td>
                      <td className="py-2 pr-4">
                        
<button
  type="button"                                // ✅ add this
  className="text-red-600 hover:underline disabled:opacity-60"
  onClick={() => removeLink(link.supplier_id)}
  disabled={busy}
>
  Remove
</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}