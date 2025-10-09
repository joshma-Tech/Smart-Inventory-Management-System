'use strict';
const { Company, Sequelize } = require('../models');
const { Op } = Sequelize;

// small helper
const pick = (obj, keys) => Object.fromEntries(keys.map(k => [k, obj[k]]));

const FIELDS = [
  'name','business_type','gstin','pan','cin','tan','phone','email','website','logo_key',
  'contact_name','contact_phone','contact_email',
  'alt_contact_name','alt_contact_phone','alt_contact_email',
  'physical_address_line1','physical_address_line2','physical_city','physical_state',
  'physical_state_code','physical_postal_code','physical_country',
  'billing_same_as_physical','billing_address_line1','billing_address_line2','billing_city',
  'billing_state','billing_state_code','billing_postal_code','billing_country',
  'bank_name','branch_name','account_name','account_number','ifsc_code','swift_code','upi_id',
  'created_by_name'
];

exports.create = async (req, res, next) => {
  try {
    const data = pick(req.body || {}, FIELDS);
    if (!data.name) return res.status(400).json({ error: 'name is required' });
    const row = await Company.create(data);
    res.status(201).json({ ok: true, id: row.id });
  } catch (err) {
    if (err?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Duplicate GSTIN or PAN' });
    }
    next(err);
  }
};

exports.list = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const limit  = Math.min(parseInt(req.query.limit || '50', 10), 200);
    const offset = Math.max(parseInt(req.query.offset || '0', 10), 0);

    const where = {};
    if (q) {
      where[Op.or] = [
        { name: { [Op.like]: `%${q}%` } },
        { gstin: { [Op.like]: `%${q}%` } },
        { pan: { [Op.like]: `%${q}%` } },
        { phone: { [Op.like]: `%${q}%` } },
        { email: { [Op.like]: `%${q}%` } },
      ];
    }

    const { rows, count } = await Company.findAndCountAll({
      where, limit, offset, order: [['id','DESC']]
    });
    res.json({ ok: true, count, rows });
  } catch (err) { next(err); }
};

exports.getOne = async (req, res, next) => {
  try {
    const row = await Company.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'not found' });
    res.json({ ok: true, row });
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const row = await Company.findByPk(req.params.id);
    if (!row) return res.status(404).json({ error: 'not found' });
    await row.update(pick(req.body || {}, FIELDS));
    res.json({ ok: true, id: row.id });
  } catch (err) {
    if (err?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Duplicate GSTIN or PAN' });
    }
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const n = await Company.destroy({ where: { id: req.params.id } });
    if (!n) return res.status(404).json({ error: 'not found' });
    res.json({ ok: true, deleted: n });
  } catch (err) { next(err); }
};

exports.exportCSV = async (req, res, next) => {
  try {
    const q = (req.query.q || '').trim();
    const where = {};
    if (q) {
      where[Op.or] = [
        { name: { [Op.like]: `%${q}%` } },
        { gstin: { [Op.like]: `%${q}%` } },
        { pan: { [Op.like]: `%${q}%` } },
        { phone: { [Op.like]: `%${q}%` } },
        { email: { [Op.like]: `%${q}%` } },
      ];
    }
    const rows = await Company.findAll({ where, order: [['id','DESC']] });

    const header = [
      'id','name','business_type','gstin','pan','cin','tan','phone','email','website','logo_key',
      'contact_name','contact_phone','contact_email',
      'alt_contact_name','alt_contact_phone','alt_contact_email',
      'physical_address_line1','physical_address_line2','physical_city','physical_state',
      'physical_state_code','physical_postal_code','physical_country',
      'billing_same_as_physical','billing_address_line1','billing_address_line2','billing_city',
      'billing_state','billing_state_code','billing_postal_code','billing_country',
      'bank_name','branch_name','account_name','account_number','ifsc_code','swift_code','upi_id',
      'created_by_name','createdAt','updatedAt'
    ];

    const csv = [header.join(',')];
    for (const r of rows) {
      const v = header.map(k => {
        const raw = r[k] == null ? '' : String(r[k]);
        return `"${raw.replace(/"/g,'""')}"`;
      });
      csv.push(v.join(','));
    }

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="companies.csv"');
    res.send(csv.join('\n'));
  } catch (err) { next(err); }
};