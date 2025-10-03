import { useEffect, useMemo, useState } from 'react';

// Parse "service.verb" → { resource, action } with tolerant aliases.
// - resource = FIRST token
// - action   = LAST token (normalized)
// - hyphens/spaces → underscores (e.g., export-csv → export_csv)
function splitPermName(name = '') {
  const parts = String(name).trim().toLowerCase().split('.');
  if (!parts.length) return {};

  // action is LAST token; resource is the rest (joined with '.')
  const actionRaw = (parts.pop() || '').trim().replace(/[-\s]+/g, '_');
  const resource  = parts.join('.').trim(); // e.g. "inventory.management"

  const alias = {
    // VIEW
    view:'view', list:'view', read:'view', get:'view', fetch:'view', show:'view', view_all:'view',
    // CREATE
    create:'create', add:'create', new:'create', import:'create', upload:'create', generate:'create', issue:'create',
    // EDIT
    edit:'edit', update:'edit', patch:'edit', set:'edit', assign:'edit', link:'edit', unlink:'edit',
    map:'edit', unmap:'edit', activate:'edit', deactivate:'edit', toggle:'edit', publish:'edit', unpublish:'edit',
    approve:'edit', reject:'edit', restore:'edit', sync:'edit', recalc:'edit', commit:'edit', write:'edit',
    change_status:'edit', status_change:'edit', change:'edit',
    // DELETE
    delete:'delete', remove:'delete', destroy:'delete', archive:'delete', disable:'delete', cancel:'delete', purge:'delete',
    // EXPORT
    export:'export', download:'export', print:'export', export_csv:'export', export_pdf:'export',
  };

  const action = alias[actionRaw] || actionRaw;
  return (resource && action) ? { resource, action } : {};
}

const ACTIONS = ['view', 'create', 'edit', 'delete', 'export'];
const ACTION_LABEL = {
  view: 'Read',
  create: 'Create',
  edit: 'Update',
  delete: 'Delete',
  export: 'Export',
};



function prettyResourceLabel(resource = '') {
  return resource
    .split('.')                       // ["inventory","management"]
    .map(s => s.replace(/_/g, ' '))   // "purchase_orders" -> "purchase orders"
    .map(s => s.charAt(0).toUpperCase() + s.slice(1))
    .join(' › ');
}


export default function DesignationModal({
  open,
  onClose,
  editing,                      // { id, name } | null
  allPermissions = [],          // [{ id, name, ... }]
  loadPermissionsByDesignation, // (id) -> Promise<[{id,...}]>
  onSave,                       // ({ id, name, permissionIds }) -> Promise
}) {
  const [name, setName] = useState('');
  const [selected, setSelected] = useState(() => new Set()); // Set<permissionId>
  const [loading, setLoading] = useState(false);

  // Build matrix: resource -> { action -> [permIds...] }
  const matrix = useMemo(() => {
    const by = new Map();
    for (const p of allPermissions) {
      const { resource, action } = splitPermName(p.name);
      if (!resource || !action) continue;
      if (!ACTIONS.includes(action)) continue; // ignore verbs we don't render
      if (!by.has(resource)) by.set(resource, {});
      const bucket = by.get(resource);
      if (!bucket[action]) bucket[action] = [];
      if (!bucket[action].includes(p.id)) bucket[action].push(p.id);
    }

    return Array.from(by.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([resource, actions]) => ({ resource, actions }));
  }, [allPermissions]);

  // When opening / switching edit target: load existing selection
  useEffect(() => {
    if (!open) return;
    setName(editing?.name || '');
    setSelected(new Set());
    let cancelled = false;

    (async () => {
      if (editing?.id) {
        setLoading(true);
        try {
          const r = await loadPermissionsByDesignation(editing.id);
          const arr = Array.isArray(r) ? r : (r?.data || []);
          if (!cancelled) setSelected(new Set(arr.map(x => x.id)));
        } finally {
          setLoading(false);
        }
      }
    })();

    return () => { cancelled = true; };
  }, [open, editing, loadPermissionsByDesignation]);

  // Toggle one cell (may contain multiple synonym IDs)
  const toggleCell = (permIds) => {
    const ids = Array.isArray(permIds) ? permIds : [permIds];
    setSelected(prev => {
      const next = new Set(prev);
      const allOn = ids.every(id => next.has(id));
      if (allOn) ids.forEach(id => next.delete(id));
      else ids.forEach(id => next.add(id));
      return next;
    });
  };

  // Normalize before save: if any ID in a cell is selected, include all IDs for that cell.
  const handleSubmit = async (e) => {
    e?.preventDefault?.();
    const trimmed = name.trim();
    if (!trimmed) return;

    const normalized = new Set(selected);
    for (const row of matrix) {
      for (const a of ACTIONS) {
        const ids = row.actions[a];
        if (!ids || !ids.length) continue;
        const anyOn = ids.some(id => normalized.has(id));
        if (anyOn) ids.forEach(id => normalized.add(id));
      }
    }

    await onSave({
      id: editing?.id,
      name: trimmed,
      permissionIds: Array.from(normalized),
    });
  };

  if (!open) return null;

  return (
    <div className="um-modal">
      <div className="overlay" onClick={onClose} />
      <div className="panel">
        {/* Header */}
        <div className="hd">
          <div className="title">{editing ? 'Edit Designation' : 'Add Designation'}</div>
          <div className="actions">
            <button className="um-btn-icon" onClick={onClose} title="Close">✕</button>
          </div>
        </div>

        {/* Body */}
        <div className="bd">
          <form onSubmit={handleSubmit} className="um-form" style={{ maxWidth: '100%' }}>
            <div className="um-field" style={{ maxWidth: 480 }}>
              <label className="um-label">
                Designation Name <span className="req">*</span>
              </label>
              <input
                className="um-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Cashier"
              />
            </div>

            {/* Permission matrix */}
            <div className="um-matrix">
              <div className="um-matrix-row um-matrix-head">
                <div className="c-res">Service</div>
                {ACTIONS.map(a => (
                  <div key={a} className="c-act">{ACTION_LABEL[a]}</div>
                ))}
              </div>

              {matrix.map(({ resource, actions }) => (
                <div key={resource} className="um-matrix-row">
                  <div className="c-res">{prettyResourceLabel(resource)}</div>

                  {ACTIONS.map(a => {
                    const ids = actions[a];
                    const list = Array.isArray(ids) ? ids : (ids ? [ids] : []);
                    const hasPerm = list.length > 0;
                    const checked = hasPerm && list.every(id => selected.has(id));

                    return (
                      <div key={a} className={'c-act' + (hasPerm ? '' : ' disabled')}>
                        {hasPerm ? (
                          <label className={'tick' + (checked ? ' on' : '')}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCell(list)}
                              style={{ display: 'none' }}
                            />
                            <span className="box" />
                          </label>
                        ) : (
                          <span className="na">—</span>
                        )}
                      </div>
                    );
                  })}
                </div>
              ))}

              {loading && (
                <div style={{ padding: '8px 0', color: '#6b7280' }}>
                  Loading existing permissions…
                </div>
              )}
            </div>
          </form>
        </div>

        {/* Footer */}
        <div className="ft">
          <button className="um-save" onClick={handleSubmit}>
            {editing ? 'Save Changes' : 'Create Designation'}
          </button>
        </div>
      </div>
    </div>
  );
}