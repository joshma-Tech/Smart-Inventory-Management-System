/* services/customer-services/customer-backend/controllers/contact.controller.js */
'use strict';

const { Sequelize, Contact, CustomerBranch, ContactBranchMap } = require('../models');
const { Op } = Sequelize;

/* List contacts for a customer */
exports.list = async (req, res, next) => {
  try {
    const customer_id = parseInt(req.query.customer_id || '0', 10);
    if (!customer_id) return res.status(400).json({ error: 'customer_id is required' });

    const rows = await Contact.findAll({
      where: { customer_id },
      order: [['id', 'DESC']],
    });
    res.json({ ok: true, rows });
  } catch (err) { next(err); }
};

/* Create contact */
exports.create = async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.customer_id) return res.status(400).json({ error: 'customer_id is required' });
    if (!String(b.name || '').trim()) return res.status(400).json({ error: 'name is required' });

    const row = await Contact.create({
      customer_id: b.customer_id,
      name: b.name,
      phone: b.phone || null,
      email: b.email || null,
      role:  b.role  || null,
    });
    res.status(201).json({ ok: true, id: row.id });
  } catch (err) { next(err); }
};

/* Delete contact (also drop links) */
exports.remove = async (req, res, next) => {
  try {
    const id = parseInt(req.params.id || '0', 10);
    if (!id) return res.status(400).json({ error: 'id required' });

    // drop links first (in case FK isn't cascade)
    if (ContactBranchMap) {
      await ContactBranchMap.destroy({ where: { contact_id: id } });
    }
    const n = await Contact.destroy({ where: { id } });
    if (!n) return res.status(404).json({ error: 'not found' });
    res.json({ ok: true, deleted: n });
  } catch (err) { next(err); }
};

/* Link contact ↔ branch (optionally set primary) */
exports.link = async (req, res, next) => {
  try {
    const { contact_id, branch_id } = req.body || {};
    const is_primary = !!req.body?.is_primary;
    if (!contact_id || !branch_id) {
      return res.status(400).json({ error: 'contact_id and branch_id are required' });
    }

    const [c, b] = await Promise.all([
      Contact.findByPk(contact_id),
      CustomerBranch.findByPk(branch_id),
    ]);
    if (!c || !b) return res.status(404).json({ error: 'contact or branch not found' });
    if (c.customer_id !== b.customer_id) {
      return res.status(400).json({ error: 'contact and branch must belong to same customer' });
    }

    // upsert link
    const [row, created] = await ContactBranchMap.findOrCreate({
      where: { contact_id, branch_id },
      defaults: { is_primary: !!is_primary },
    });

    if (!created) {
      await row.update({ is_primary: row.is_primary || is_primary });
    }

    // enforce single primary per branch
    if (is_primary) {
      await ContactBranchMap.update(
        { is_primary: false },
        { where: { branch_id, contact_id: { [Op.ne]: contact_id } } }
      );
      await row.update({ is_primary: true });
    }

    res.json({ ok: true });
  } catch (err) { next(err); }
};

/* Unlink contact ↔ branch */
exports.unlink = async (req, res, next) => {
  try {
    const { contact_id, branch_id } = req.body || {};
    if (!contact_id || !branch_id) {
      return res.status(400).json({ error: 'contact_id and branch_id are required' });
    }
    const n = await ContactBranchMap.destroy({ where: { contact_id, branch_id } });
    res.json({ ok: true, deleted: n });
  } catch (err) { next(err); }
};

/* List link matrix for a customer (flat tuples) */
exports.links = async (req, res, next) => {
  try {
    const customer_id = parseInt(req.query.customer_id || '0', 10);
    if (!customer_id) return res.status(400).json({ error: 'customer_id is required' });

    // Pull links ensuring both sides belong to the same customer
    const rows = await ContactBranchMap.findAll({
      include: [
        { model: Contact, as: 'contact', attributes: ['id','customer_id'], where: { customer_id } },
        { model: CustomerBranch, as: 'branch', attributes: ['id','customer_id'], where: { customer_id } },
      ],
    });

    const data = rows.map(r => ({
      contact_id: r.contact_id,
      branch_id:  r.branch_id,
      is_primary: !!r.is_primary,
    }));

    res.json({ ok: true, rows: data });
  } catch (err) { next(err); }
};