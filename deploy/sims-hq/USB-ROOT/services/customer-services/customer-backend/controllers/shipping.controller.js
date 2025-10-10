/* services/customer-services/customer-backend/controllers/shipping.controller.js */
'use strict';

const { CustomerBranch, CustomerBranchShippingLocation, Sequelize } = require('../models');
const { Op } = Sequelize;

/* List shipping locations for a branch */
exports.list = async (req, res, next) => {
  try {
    const branch_id = parseInt(req.query.branch_id || '0', 10);
    if (!branch_id) return res.status(400).json({ error: 'branch_id is required' });

    const rows = await CustomerBranchShippingLocation.findAll({
      where: { branch_id },
      order: [['id', 'DESC']],
    });
    res.json({ ok: true, rows });
  } catch (err) { next(err); }
};

/* Create shipping location (ensure single default per-branch) */
exports.create = async (req, res, next) => {
  try {
    const body = req.body || {};
    const required = ['branch_id','label','address_line1','city','state','postal_code','country'];
    for (const k of required) {
      if (!String(body[k] ?? '').trim()) return res.status(400).json({ error: `${k} is required` });
    }

    const branch = await CustomerBranch.findByPk(body.branch_id);
    if (!branch) return res.status(404).json({ error: 'branch not found' });

    const created = await CustomerBranchShippingLocation.create({
      branch_id: branch.id,
      label: body.label,
      address_line1: body.address_line1,
      address_line2: body.address_line2 || null,
      city: body.city,
      state: body.state,
      postal_code: body.postal_code,
      country: body.country,
      phone: body.phone || null,
      is_default: !!body.is_default,
    });

    if (created.is_default) {
      await CustomerBranchShippingLocation.update(
        { is_default: false },
        { where: { branch_id: branch.id, id: { [Op.ne]: created.id } } }
      );
    }

    res.status(201).json({ ok: true, id: created.id });
  } catch (err) { next(err); }
};

/* Update shipping location */
exports.update = async (req, res, next) => {
  try {
    const sl = await CustomerBranchShippingLocation.findByPk(req.params.id);
    if (!sl) return res.status(404).json({ error: 'not found' });

    const body = req.body || {};
    await sl.update({
      label: body.label ?? sl.label,
      address_line1: body.address_line1 ?? sl.address_line1,
      address_line2: body.address_line2 ?? sl.address_line2,
      city: body.city ?? sl.city,
      state: body.state ?? sl.state,
      postal_code: body.postal_code ?? sl.postal_code,
      country: body.country ?? sl.country,
      phone: body.phone ?? sl.phone,
      is_default: typeof body.is_default === 'boolean' ? body.is_default : sl.is_default,
    });

    if (sl.is_default) {
      await CustomerBranchShippingLocation.update(
        { is_default: false },
        { where: { branch_id: sl.branch_id, id: { [Op.ne]: sl.id } } }
      );
    }

    res.json({ ok: true, id: sl.id });
  } catch (err) { next(err); }
};

/* Delete shipping location */
exports.remove = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id || '0', 10);
    const n = await CustomerBranchShippingLocation.destroy({ where: { id } });
    if (!n) return res.status(404).json({ error: 'not found' });
    res.json({ ok: true, deleted: n });
  } catch (err) { next(err); }
};