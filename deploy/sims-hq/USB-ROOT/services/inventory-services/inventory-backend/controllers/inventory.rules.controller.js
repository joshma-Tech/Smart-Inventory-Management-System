'use strict';

const {
  Sequelize,
  sequelize,
  InventoryRule,
} = require('../models');

const { Op } = Sequelize;

/* -------------------- helpers -------------------- */
const asBool = (v) => {
  if (v === true || v === false) return v;
  const s = String(v ?? '').toLowerCase();
  if (['1', 'true', 'yes', 'y'].includes(s)) return true;
  if (['0', 'false', 'no', 'n'].includes(s)) return false;
  return undefined;
};
const asInt = (v) => (v === null || v === undefined || v === '' ? null : Number.parseInt(v, 10));
const asDec = (v) => (v === null || v === undefined || v === '' ? null : Number.parseFloat(v));
const normNullVariant = (v) => (v === undefined ? undefined : (v === null || v === '' || String(v).toLowerCase() === 'null') ? null : v);

/* Basic field validation per spec */
function validateRuleFields({ min_stock_qty, max_stock_qty, dead_stock_days }) {
  const min = asDec(min_stock_qty);
  const max = asDec(max_stock_qty);
  const dead = asInt(dead_stock_days);

  if (min !== null && (Number.isNaN(min) || min < 0)) {
    const e = new Error('min_stock_qty must be >= 0 or null'); e.status = 400; throw e;
  }
  if (max !== null && (Number.isNaN(max) || max < 0)) {
    const e = new Error('max_stock_qty must be >= 0 or null'); e.status = 400; throw e;
  }
  if (min !== null && max !== null && max < min) {
    const e = new Error('max_stock_qty must be >= min_stock_qty'); e.status = 400; throw e;
  }
  if (dead !== null && (Number.isNaN(dead) || dead < 0)) {
    const e = new Error('dead_stock_days must be >= 0 or null'); e.status = 400; throw e;
  }

  return { min, max, dead };
}

/* -------------------- controllers -------------------- */

/** GET /inventory/rules
 * Query: product_id?, variant_id? (use "null" to match product-level), active?, q?, page?, limit?
 */
exports.list = async (req, res, next) => {
  try {
    const where = {};
    const product_id = req.query.product_id ? Number(req.query.product_id) : undefined;
    const variant_id = normNullVariant(req.query.variant_id);
    const active = asBool(req.query.active);
    const q = (req.query.q || '').trim();

    if (product_id !== undefined && !Number.isNaN(product_id)) where.product_id = product_id;
    if (variant_id !== undefined) where.variant_id = variant_id; // can be NULL
    if (active !== undefined) where.active = active;
    if (q) where.note = { [Op.like]: `%${q}%` };

    const page = Math.max(parseInt(req.query.page || '1', 10), 1);
    const limit = Math.min(Math.max(parseInt(req.query.limit || '50', 10), 1), 500);
    const offset = (page - 1) * limit;

    const { rows, count } = await InventoryRule.findAndCountAll({
      where,
      order: [['updatedAt', 'DESC'], ['id', 'DESC']],
      limit,
      offset,
    });

    res.json({ ok: true, rows, count, page, limit });
  } catch (err) {
    next(err);
  }
};

/** POST /inventory/rules
 * Body: { product_id (req), variant_id|null, min_stock_qty?, max_stock_qty?, dead_stock_days?, active?, note? }
 * Upsert per (product_id, variant_id)
 */
exports.create = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const product_id = Number(req.body.product_id);
    if (!product_id || Number.isNaN(product_id)) {
      const e = new Error('product_id is required'); e.status = 400; throw e;
    }
    const variant_id = normNullVariant(req.body.variant_id);
    const { min, max, dead } = validateRuleFields(req.body);
    const active = req.body.active === undefined ? true : !!asBool(req.body.active);
    const note = (req.body.note || null)?.toString().slice(0, 512) || null;

    const payload = {
      product_id,
      variant_id: variant_id ?? null,
      min_stock_qty: min,
      max_stock_qty: max,
      dead_stock_days: dead,
      active,
      note,
      created_by: req.user?.id || null,
      updated_by: req.user?.id || null,
    };

    // Upsert by (product_id, variant_id)
    const existing = await InventoryRule.findOne({
      where: { product_id, variant_id: variant_id ?? null },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    let row;
    if (existing) {
      await existing.update(payload, { transaction: t });
      row = existing;
    } else {
      row = await InventoryRule.create(payload, { transaction: t });
    }

    await t.commit();
    res.status(201).json({ ok: true, row });
  } catch (err) {
    await t.rollback();
    // Unique constraint? (product_id, variant_id)
    if (err.name === 'SequelizeUniqueConstraintError') {
      err.status = 409;
      err.message = 'Rule already exists for this product/variant';
    }
    next(err);
  }
};

/** PUT /inventory/rules/:id
 * Partial update
 */
exports.update = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const id = Number(req.params.id);
    if (!id || Number.isNaN(id)) {
      const e = new Error('invalid id'); e.status = 400; throw e;
    }

    const row = await InventoryRule.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!row) { const e = new Error('Not found'); e.status = 404; throw e; }

    // Only allow updating these fields
    const patch = {};
    if ('product_id' in req.body) patch.product_id = Number(req.body.product_id);
    if ('variant_id' in req.body) patch.variant_id = normNullVariant(req.body.variant_id);

    if ('min_stock_qty' in req.body || 'max_stock_qty' in req.body || 'dead_stock_days' in req.body) {
      const merged = {
        min_stock_qty: ('min_stock_qty' in req.body) ? req.body.min_stock_qty : row.min_stock_qty,
        max_stock_qty: ('max_stock_qty' in req.body) ? req.body.max_stock_qty : row.max_stock_qty,
        dead_stock_days: ('dead_stock_days' in req.body) ? req.body.dead_stock_days : row.dead_stock_days,
      };
      const { min, max, dead } = validateRuleFields(merged);
      patch.min_stock_qty = min;
      patch.max_stock_qty = max;
      patch.dead_stock_days = dead;
    }

    if ('active' in req.body) patch.active = !!asBool(req.body.active);
    if ('note' in req.body) patch.note = (req.body.note || null)?.toString().slice(0, 512) || null;

    patch.updated_by = req.user?.id || null;

    // If product_id/variant_id changed, ensure uniqueness
    if ('product_id' in patch || 'variant_id' in patch) {
      const pid = patch.product_id ?? row.product_id;
      const vid = (patch.variant_id !== undefined ? patch.variant_id : row.variant_id) ?? null;

      const dupe = await InventoryRule.findOne({
        where: { product_id: pid, variant_id: vid, id: { [Op.ne]: row.id } },
        transaction: t,
        lock: t.LOCK.UPDATE,
      });
      if (dupe) {
        const e = new Error('Rule already exists for this product/variant'); e.status = 409; throw e;
      }
    }

    await row.update(patch, { transaction: t });
    await t.commit();
    res.json({ ok: true, row });
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

/** DELETE /inventory/rules/:id */
exports.remove = async (req, res, next) => {
  const t = await sequelize.transaction();
  try {
    const id = Number(req.params.id);
    if (!id || Number.isNaN(id)) {
      const e = new Error('invalid id'); e.status = 400; throw e;
    }

    const count = await InventoryRule.destroy({ where: { id }, transaction: t });
    await t.commit();

    if (count === 0) return res.status(404).json({ ok: false, message: 'Not found' });
    res.json({ ok: true, deleted: count });
  } catch (err) {
    await t.rollback();
    next(err);
  }
};

/** GET /inventory/rules/export
 * Same filters as list; outputs CSV
 */
exports.exportCSV = async (req, res, next) => {
  try {
    const where = {};
    const product_id = req.query.product_id ? Number(req.query.product_id) : undefined;
    const variant_id = normNullVariant(req.query.variant_id);
    const active = asBool(req.query.active);
    const q = (req.query.q || '').trim();

    if (product_id !== undefined && !Number.isNaN(product_id)) where.product_id = product_id;
    if (variant_id !== undefined) where.variant_id = variant_id;
    if (active !== undefined) where.active = active;
    if (q) where.note = { [Op.like]: `%${q}%` };

    const rows = await InventoryRule.findAll({
      where,
      order: [['product_id', 'ASC'], ['variant_id', 'ASC']],
    });

    const header = [
      'id','product_id','variant_id','min_stock_qty','max_stock_qty','dead_stock_days','active','note','created_by','updated_by','createdAt','updatedAt'
    ];
    const csv = [header.join(',')];

    for (const r of rows) {
      const line = [
        r.id,
        r.product_id,
        r.variant_id == null ? '' : r.variant_id,
        r.min_stock_qty ?? '',
        r.max_stock_qty ?? '',
        r.dead_stock_days ?? '',
        r.active ? '1' : '0',
        (r.note || '').toString().replace(/[\r\n,]+/g, ' ').slice(0, 250),
        r.created_by ?? '',
        r.updated_by ?? '',
        r.createdAt?.toISOString?.() || '',
        r.updatedAt?.toISOString?.() || '',
      ].join(',');
      csv.push(line);
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="inventory-rules.csv"');
    res.send(csv.join('\n'));
  } catch (err) {
    next(err);
  }
};