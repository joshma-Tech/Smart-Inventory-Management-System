// controllers/purchaseOrderController.js
const { PurchaseOrder, Supplier } = require('../models');
const { Op } = require('sequelize');

exports.list = async (req, res) => {
  try {
    const { supplier_id, status, page = 1, limit = 20 } = req.query;
    const where = {};
    if (supplier_id) where.supplier_id = Number(supplier_id);
    if (status) where.status = status;

    const result = await PurchaseOrder.findAndCountAll({
      where,
      include: [{ model: Supplier, attributes: ['id', 'company_name'] }],
      order: [['createdAt', 'DESC']],
      offset: (Number(page) - 1) * Number(limit),
      limit: Number(limit),
    });

    res.json({
      total: result.count,
      page: Number(page),
      rows: result.rows,
    });
  } catch (err) {
    console.error('List POs failed:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.get = async (req, res) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id, {
      include: [{ model: Supplier, attributes: ['id', 'company_name'] }],
    });
    if (!po) return res.status(404).json({ error: 'Not found' });
    res.json(po);
  } catch (err) {
    console.error('Get PO failed:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.create = async (req, res) => {
  try {
    const po = await PurchaseOrder.create(req.body);
    res.status(201).json(po);
  } catch (err) {
    console.error('Create PO failed:', err);
    res.status(400).json({ error: err.message });
  }
};

exports.update = async (req, res) => {
  try {
    const po = await PurchaseOrder.findByPk(req.params.id);
    if (!po) return res.status(404).json({ error: 'Not found' });
    await po.update(req.body);
    res.json(po);
  } catch (err) {
    console.error('Update PO failed:', err);
    res.status(400).json({ error: err.message });
  }
};

exports.remove = async (req, res) => {
  try {
    const rows = await PurchaseOrder.destroy({ where: { id: req.params.id } });
    if (!rows) return res.status(404).json({ error: 'Not found' });
    res.status(204).end();
  } catch (err) {
    console.error('Delete PO failed:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};