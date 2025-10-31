// controllers/settings/location.controller.js
const { Op } = require('sequelize');
const { Location } = require('../../models');
const sequelize = Location.sequelize;
/* ---------- helpers ---------- */

const TYPES = ['FLOOR', 'ZONE', 'RACK', 'SHELF'];
const DEPTH = { FLOOR: 0, ZONE: 1, RACK: 2, SHELF: 3 };
const ALLOWED_CHILD = { FLOOR: 'ZONE', ZONE: 'RACK', RACK: 'SHELF' }; // SHELF has no children

const toInt = (v) => (v == null || v === '' ? null : Number(v));
const isBlank = (s) => !s || !String(s).trim();

function sanitizeCode(s) {
  return String(s || '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^A-Za-z0-9\-]/g, '-')
    .replace(/\-+/g, '-')
    .toUpperCase();
}

async function ensureParentOk(parent_id, type) {
  if (parent_id == null) {
    if (type !== 'FLOOR') throw new Error('Root nodes must be type FLOOR');
    return { parent: null, depth: 0, path: '' };
  }
  const parent = await Location.findByPk(parent_id);
  if (!parent) throw new Error('Parent not found');
  if (!parent.is_active) throw new Error('Parent is archived/inactive');

  const mustBe = ALLOWED_CHILD[parent.type];
  if (!mustBe || mustBe !== type) {
    throw new Error(`Invalid parent/type: ${parent.type} cannot have ${type}`);
  }
  const depth = DEPTH[type];
  const path = (parent.path || '') + `/${parent.id}`;
  return { parent, depth, path };
}

async function uniqueNameUnderParent({ parent_id, type, name, excludeId = null }) {
  const where = { parent_id, type, name };
  if (excludeId) where.id = { [Op.ne]: excludeId };
  const dup = await Location.findOne({ where, attributes: ['id'] });
  return !dup;
}

async function uniqueFullCode({ full_code, excludeId = null }) {
  const where = { full_code };
  if (excludeId) where.id = { [Op.ne]: excludeId };
  const dup = await Location.findOne({ where, attributes: ['id'] });
  return !dup;
}

function makeAutoCode(type, name, parent) {
  const base = sanitizeCode(name);
  if (!parent) return `F-${base}`;
  const p = parent.full_code || sanitizeCode(parent.name);
  const tag = { ZONE: 'Z', RACK: 'R', SHELF: 'S' }[type] || 'X';
  return `${p}-${tag}-${base}`;
}

/* ---------- controller ---------- */

module.exports = {
  /* GET /inventory/location?parent_id=&type=&active=true|false|all */
  async list(req, res) {
    try {
      const parent_id = toInt(req.query.parent_id);
      const type = req.query.type ? String(req.query.type).toUpperCase() : null;
      const active = (req.query.active || 'true').toLowerCase(); // true|false|all

      const where = {};
      if (parent_id !== null) where.parent_id = parent_id;
      if (type) where.type = type;
      if (active !== 'all') where.is_active = active === 'true';

      const rows = await Location.findAll({
        where,
        order: [['name', 'ASC']],
      });
      res.json({ data: rows });
    } catch (e) {
      res.status(400).json({ message: e.message });
    }
  },

  /* GET /inventory/location/tree?root_id= */
  async tree(req, res) {
    try {
      const rootId = toInt(req.query.root_id);

      // pull only active for tree (keeps UI clean)
      const all = await Location.findAll({
        where: { is_active: true },
        order: [['depth', 'ASC'], ['name', 'ASC']],
      });

      const byParent = new Map();
      for (const row of all) {
        const key = row.parent_id == null ? 'ROOT' : String(row.parent_id);
        if (!byParent.has(key)) byParent.set(key, []);
        byParent.get(key).push(row);
      }

      function build(node) {
        const kids = byParent.get(String(node.id)) || [];
        return {
          id: node.id,
          type: node.type,
          name: node.name,
          full_code: node.full_code,
          is_active: node.is_active,
          children: kids.map(build),
        };
      }

      if (rootId != null) {
        const root = all.find((r) => r.id === rootId);
        if (!root) return res.status(404).json({ message: 'root not found' });
        return res.json({ data: build(root) });
      }

      const roots = byParent.get('ROOT') || [];
      res.json({ data: roots.map(build) });
    } catch (e) {
      res.status(400).json({ message: e.message });
    }
  },

  /* GET /inventory/location/breadcrumbs/:id */
  async breadcrumbs(req, res) {
    try {
      const id = Number(req.params.id);
      const row = await Location.findByPk(id);
      if (!row) return res.status(404).json({ message: 'Not found' });

      const ids = (row.path || '')
        .split('/')
        .filter(Boolean)
        .map((s) => Number(s));
      ids.push(row.id);

      const all = await Location.findAll({ where: { id: { [Op.in]: ids } } });
      // order by ancestor order in ids[]
      const order = new Map(ids.map((v, i) => [v, i]));
      all.sort((a, b) => order.get(a.id) - order.get(b.id));

      const crumbs = all.map((r) => ({
        id: r.id,
        type: r.type,
        name: r.name,
        full_code: r.full_code,
      }));
      res.json({ data: crumbs });
    } catch (e) {
      res.status(400).json({ message: e.message });
    }
  },

  /* GET /inventory/location/:id */
  async getOne(req, res) {
    const id = Number(req.params.id);
    const row = await Location.findByPk(id);
    if (!row) return res.status(404).json({ message: 'Not found' });
    res.json({ data: row });
  },

  /* GET /inventory/location/check/code/:full_code?exclude_id= */
  async checkCodeUnique(req, res) {
    const code = sanitizeCode(req.params.full_code);
    const excludeId = toInt(req.query.exclude_id);
    const ok = await uniqueFullCode({ full_code: code, excludeId });
    res.json({ unique: ok });
  },

  /* POST /inventory/location */
  async create(req, res) {
    try {
      let { parent_id, type, name, full_code, barcode, external_id } = req.body || {};
      parent_id = toInt(parent_id);
      type = String(type || '').toUpperCase();
      name = String(name || '').trim();
      full_code = sanitizeCode(full_code);

      if (!TYPES.includes(type)) throw new Error('Invalid type');
      if (isBlank(name)) throw new Error('name is required');

      const { parent, depth, path } = await ensureParentOk(parent_id, type);

      // auto full_code if empty
      if (isBlank(full_code)) full_code = makeAutoCode(type, name, parent);

      // uniqueness
      const nameOk = await uniqueNameUnderParent({
        parent_id,
        type,
        name,
      });
      if (!nameOk) return res.status(409).json({ message: 'Duplicate name under same parent/type' });

      const codeOk = await uniqueFullCode({ full_code });
      if (!codeOk) return res.status(409).json({ message: 'full_code already exists' });

      const created = await Location.create({
        parent_id,
        type,
        name,
        path,
        depth,
        full_code,
        barcode: isBlank(barcode) ? null : String(barcode),
        external_id: isBlank(external_id) ? null : String(external_id),
        is_active: true,
      });

      res.status(201).json({ data: created });
    } catch (e) {
      res.status(400).json({ message: e.message });
    }
  },

  /* PUT /inventory/location/:id  (no moves/type changes in v1) */
  async update(req, res) {
    try {
      const id = Number(req.params.id);
      const row = await Location.findByPk(id);
      if (!row) return res.status(404).json({ message: 'Not found' });

      const patch = {};
      if ('name' in req.body) {
        const name = String(req.body.name || '').trim();
        if (isBlank(name)) throw new Error('name cannot be blank');
        // unique under same parent/type
        const nameOk = await uniqueNameUnderParent({
          parent_id: row.parent_id,
          type: row.type,
          name,
          excludeId: row.id,
        });
        if (!nameOk) return res.status(409).json({ message: 'Duplicate name under same parent/type' });
        patch.name = name;
      }
      if ('full_code' in req.body) {
        const code = sanitizeCode(req.body.full_code);
        if (isBlank(code)) throw new Error('full_code cannot be blank');
        const codeOk = await uniqueFullCode({ full_code: code, excludeId: row.id });
        if (!codeOk) return res.status(409).json({ message: 'full_code already exists' });
        patch.full_code = code;
      }
      if ('barcode' in req.body) patch.barcode = isBlank(req.body.barcode) ? null : String(req.body.barcode);
      if ('external_id' in req.body) patch.external_id = isBlank(req.body.external_id) ? null : String(req.body.external_id);

      // hard-block structure changes in v1
      if ('type' in req.body || 'parent_id' in req.body) {
        return res.status(400).json({ message: 'Changing type/parent is not allowed (v1)' });
      }

      await row.update(patch);
      res.json({ data: row });
    } catch (e) {
      res.status(400).json({ message: e.message });
    }
  },

  /* DELETE /inventory/location/:id  → archive (soft delete) */
  async archive(req, res) {
    try {
      const id = Number(req.params.id);
      const row = await Location.findByPk(id);
      if (!row) return res.status(404).json({ message: 'Not found' });

      const childCount = await Location.count({ where: { parent_id: id, is_active: true } });
      if (childCount > 0) {
        return res.status(409).json({ message: 'Cannot archive: active children exist' });
      }
      await row.update({ is_active: false });
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ message: e.message });
    }
  },

  /* POST /inventory/location/:id/restore */
  async restore(req, res) {
    try {
      const id = Number(req.params.id);
      const row = await Location.findByPk(id);
      if (!row) return res.status(404).json({ message: 'Not found' });

      if (row.parent_id != null) {
        const parent = await Location.findByPk(row.parent_id);
        if (!parent || !parent.is_active) {
          return res.status(409).json({ message: 'Cannot restore: parent missing or inactive' });
        }
      }
      await row.update({ is_active: true });
      res.json({ ok: true });
    } catch (e) {
      res.status(400).json({ message: e.message });
    }
  },

  /* GET /inventory/location/stats → total count of each type */
async stats(req, res) {
  try {
    const counts = await Location.findAll({
      attributes: [
        'type',
        [sequelize.fn('COUNT', sequelize.col('id')), 'count']
      ],
      group: ['type'],
      raw: true,
    });
    const result = { FLOOR: 0, ZONE: 0, RACK: 0, SHELF: 0 };
    for (const r of counts) result[r.type] = Number(r.count);
    res.json(result);
  } catch (e) {
    res.status(500).json({ message: e.message });
  }
},
};

