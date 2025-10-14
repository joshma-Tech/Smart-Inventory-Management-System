/* services/customer-services/customer-backend/controllers/customer.controller.js */
'use strict';

const models = require('../models');
const {
  Sequelize,
  Customer,
  CustomerBranch,
  Contact,
} = models;

const { Op } = Sequelize;

const pick = (obj, keys) => Object.fromEntries(keys.map(k => [k, obj[k]]));
const FIELDS = ['code', 'name', 'status', 'notes', 'customer_logo'];

/* -------------------- CREATE -------------------- */
exports.create = async (req, res, next) => {
  try {
    const data = pick(req.body || {}, FIELDS);
    if (!data.code || !data.name) {
      return res.status(400).json({ error: 'code and name are required' });
    }
    const row = await Customer.create(data);
    res.status(201).json({ ok: true, id: row.id });
  } catch (err) {
    if (err?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Duplicate customer code' });
    }
    next(err);
  }
};

/* -------------------- LIST (supports page/size OR limit/offset) -------------------- */
exports.list = async (req, res, next) => {
  try {
    const q       = (req.query.q || '').trim();
    const status  = (req.query.status || '').trim();

    // accept either limit/offset or page/size
    const pageIn  = parseInt(req.query.page ?? '0', 10);
    const sizeIn  = parseInt(req.query.size ?? '0', 10);
    let   limit   = parseInt(req.query.limit ?? '0', 10);
    let   offset  = parseInt(req.query.offset ?? '0', 10);

    if (sizeIn > 0) limit = sizeIn;
    limit = Math.min(Math.max(limit || 50, 1), 200);

    if (pageIn > 0 && !('offset' in req.query)) {
      offset = (pageIn - 1) * limit;
    }
    offset = Math.max(offset || 0, 0);

    const where = {};
    if (q) {
      where[Op.or] = [
        { name: { [Op.like]: `%${q}%` } },
        { code: { [Op.like]: `%${q}%` } },
      ];
    }
    if (status) where.status = status;

    const attributes = {
      include: [
     // Use the model alias that Sequelize emits in SQL: `Customer`
     [Sequelize.literal(
       '(SELECT COUNT(*) FROM customer_branches AS cb WHERE cb.customer_id = `Customer`.`id`)'
     ), 'branches_count'],
     [Sequelize.literal(
      '(SELECT COUNT(*) FROM contacts AS c WHERE c.customer_id = `Customer`.`id`)'
     ), 'contacts_count'],
    ],
  };
  

    const { rows, count } = await Customer.findAndCountAll({
      where,
      attributes,
      limit,
      offset,
      order: [['id', 'DESC']],
    });

    res.json({ ok: true, count, rows });
  } catch (err) { next(err); }
};

/* -------------------- GET ONE (supports ?include=branches,contacts) -------------------- */
exports.getOne = async (req, res, next) => {
  try {
    const incParam = String(req.query.include || '')
      .split(',')
      .map(s => s.trim())
      .filter(Boolean);

    const include = [];

    if (incParam.includes('branches') && CustomerBranch) {
      const branchInc = { model: CustomerBranch, as: 'branches' };
      if (models.CustomerBranchShippingLocation) {
        branchInc.include = [
          { model: models.CustomerBranchShippingLocation, as: 'shipping_locations' },
        ];
      }
      include.push(branchInc);
    }

    if (incParam.includes('contacts') && Contact) {
      include.push({ model: Contact, as: 'contacts' });
    }

    const row = await Customer.findByPk(req.params.id, { include });
    if (!row) return res.status(404).json({ error: 'not found' });
    res.json({ ok: true, row });
  } catch (err) { next(err); }
};

/* -------------------- UPDATE -------------------- */
exports.update = async (req, res, next) => {
  try {
    const row = await Customer.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'not found' });

    const data = pick(req.body || {}, FIELDS);
    if (data.code !== undefined && !String(data.code).trim()) {
      return res.status(400).json({ error: 'code cannot be empty' });
    }
    if (data.name !== undefined && !String(data.name).trim()) {
      return res.status(400).json({ error: 'name cannot be empty' });
    }

    await row.update(data);
    res.json({ ok: true, id: row.id });
  } catch (err) {
    if (err?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Duplicate customer code' });
    }
    next(err);
  }
};

/* -------------------- DELETE (block if invoices exist) -------------------- */
exports.remove = async (req, res, next) => {
  try {
    const id = req.params.id;

    // If another service injects models.Invoice, honor the guard; otherwise skip
    const Invoice = models.Invoice;
    if (Invoice) {
      const invCount = await Invoice.count({ where: { customer_id: id } });
      if (invCount > 0) {
        return res.status(409).json({
          error: 'Cannot delete: invoices exist for this customer',
          invoices: invCount,
        });
      }
    }

    const n = await Customer.destroy({ where: { id } });
    if (!n) return res.status(404).json({ error: 'not found' });
    res.json({ ok: true, deleted: n });
  } catch (err) { next(err); }
};

/* -------------------- EXPORT CSV -------------------- */
exports.exportCSV = async (req, res, next) => {
  try {
    const q      = (req.query.q || '').trim();
    const status = (req.query.status || '').trim();

    const where = {};
    if (q) {
      where[Op.or] = [
        { name: { [Op.like]: `%${q}%` } },
        { code: { [Op.like]: `%${q}%` } },
      ];
    }
    if (status) where.status = status;

    const rows = await Customer.findAll({ where, order: [['id', 'DESC']] });

    const header = ['id','code','name','status','notes','customer_logo','createdAt','updatedAt'];
    const csv = [header.join(',')];
    for (const r of rows) {
      const v = header.map(k => {
        const val = r.get ? r.get(k) : r[k];
        const raw = val == null ? '' : String(val);
        return `"${raw.replace(/"/g, '""')}"`;
      });
      csv.push(v.join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="customers.csv"');
    res.send(csv.join('\n'));
  } catch (err) { next(err); }
};

/* -------------------- COUNT -------------------- */
exports.count = async (req, res, next) => {
  try {
    const status = (req.query.status || '').trim(); // e.g. ?status=active
    const where = {};
    if (status) where.status = status;

    const total = await Customer.count({ where });
    res.json({ ok: true, total });
  } catch (err) { next(err); }
};