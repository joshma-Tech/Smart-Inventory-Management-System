/* services/customer-services/customer-backend/controllers/branch.controller.js */
'use strict';

const { CustomerBranch, CustomerBranchShippingLocation, ContactBranchMap, Contact } = require('../models');
const { Op } = require('sequelize');

/* List branches by customer */
exports.list = async (req, res, next) => {
  try {
    const customer_id = parseInt(req.query.customer_id || '0', 10);
    if (!customer_id) return res.status(400).json({ error: 'customer_id is required' });

    const rows = await CustomerBranch.findAll({
      where: { customer_id },
      order: [['id', 'DESC']],
      // keep shipping locations out here (form loads them per-branch)
    });
    res.json({ ok: true, rows });
  } catch (err) { next(err); }
};

/* Create branch (optionally primary) */
exports.create = async (req, res, next) => {
  try {
    const body = req.body || {};
    const required = ['customer_id', 'branch_code', 'name'];
    for (const k of required) {
      if (!String(body[k] ?? '').trim()) {
        return res.status(400).json({ error: `${k} is required` });
      }
    }

    const created = await CustomerBranch.create({
      customer_id: body.customer_id,
      branch_code: body.branch_code,
      name: body.name,
      phone: body.phone || null,
      email: body.email || null,
      address_line1: body.address_line1 || null,
      address_line2: body.address_line2 || null,
      city: body.city || null,
      state: body.state || null,
      postal_code: body.postal_code || null,
      country: body.country || null,
      credit_limit: body.credit_limit ?? '0.00',
      credit_days: body.credit_days ?? 0,
      on_credit_hold: !!body.on_credit_hold,
      is_primary: !!body.is_primary,
      status: body.status || 'active',
    });

    // If marked primary, unset others for the same customer
    if (created.is_primary) {
      await CustomerBranch.update(
        { is_primary: false },
        { where: { customer_id: created.customer_id, id: { [Op.ne]: created.id } } }
      );
    }

    res.status(201).json({ ok: true, id: created.id });
  } catch (err) {
    if (err?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Duplicate branch_code for this customer' });
    }
    next(err);
  }
};

/* Update branch */
exports.update = async (req, res, next) => {
  try {
    const b = await CustomerBranch.findByPk(req.params.id);
    if (!b) return res.status(404).json({ error: 'not found' });

    const body = req.body || {};
    await b.update({
      branch_code: body.branch_code ?? b.branch_code,
      name: body.name ?? b.name,
      phone: body.phone ?? b.phone,
      email: body.email ?? b.email,
      address_line1: body.address_line1 ?? b.address_line1,
      address_line2: body.address_line2 ?? b.address_line2,
      city: body.city ?? b.city,
      state: body.state ?? b.state,
      postal_code: body.postal_code ?? b.postal_code,
      country: body.country ?? b.country,
      credit_limit: body.credit_limit ?? b.credit_limit,
      credit_days: body.credit_days ?? b.credit_days,
      on_credit_hold: typeof body.on_credit_hold === 'boolean' ? body.on_credit_hold : b.on_credit_hold,
      is_primary: typeof body.is_primary === 'boolean' ? body.is_primary : b.is_primary,
      status: body.status ?? b.status,
    });

    // maintain single primary per customer
    if (b.is_primary) {
      await CustomerBranch.update(
        { is_primary: false },
        { where: { customer_id: b.customer_id, id: { [Op.ne]: b.id } } }
      );
    }

    res.json({ ok: true, id: b.id });
  } catch (err) {
    if (err?.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ error: 'Duplicate branch_code for this customer' });
    }
    next(err);
  }
};

/* Delete branch (soft-guard if linked data exists) */
exports.remove = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id || '0', 10);
    const b = await CustomerBranch.findByPk(id);
    if (!b) return res.status(404).json({ error: 'not found' });

    // guard: if shipping locations or contact links exist, block delete
    const [shipCount, linkCount] = await Promise.all([
      CustomerBranchShippingLocation ? CustomerBranchShippingLocation.count({ where: { branch_id: id } }) : 0,
      ContactBranchMap ? ContactBranchMap.count({ where: { branch_id: id } }) : 0,
    ]);
    if (shipCount > 0 || linkCount > 0) {
      return res.status(409).json({ error: 'Cannot delete: child records exist', shipCount, linkCount });
    }

    await CustomerBranch.destroy({ where: { id } });
    res.json({ ok: true, deleted: 1 });
  } catch (err) { next(err); }
};