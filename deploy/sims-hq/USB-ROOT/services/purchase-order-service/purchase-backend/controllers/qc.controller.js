// controllers/qc.controller.js
const { QcTemplate, QcTemplateItem } = require('../models');

// level may be saved as 'level' or 'scope' depending on migration
const levelClause = (q) => {
  const v = q.level || q.scope;
  return v ? { level: v, scope: v } : {};
};

exports.listTemplates = async (req, res, next) => {
  try {
    const { level, scope, active, q } = req.query;
    const where = {};
    if (level || scope) where.level = (level || scope);
    if (active !== undefined) where.active = active === 'true';
    if (q) where.name = q;

    const rows = await QcTemplate.findAll({
      where,
      include: [{ model: QcTemplateItem, as: 'items' }],
      order: [
        ['name', 'ASC'],
        [{ model: QcTemplateItem, as: 'items' }, 'seq', 'ASC'],
        [{ model: QcTemplateItem, as: 'items' }, 'sort_order', 'ASC'], // tolerate alt name
      ],
    });
    res.json(rows);
  } catch (e) { next(e); }
};

exports.createTemplate = async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.name) return res.status(400).json({ error: 'name required' });

    const t = await QcTemplate.create({
      name: b.name,
      level: b.level || b.scope || 'header',
      scope: b.level || b.scope || 'header',
      active: b.active === undefined ? true : !!b.active,
      created_by: req.user?.id || null,
    });
    res.status(201).json(t);
  } catch (e) { next(e); }
};

exports.getTemplate = async (req, res, next) => {
  try {
    const t = await QcTemplate.findByPk(req.params.id, {
      include: [{ model: QcTemplateItem, as: 'items' }],
      order: [[{ model: QcTemplateItem, as: 'items' }, 'seq', 'ASC']],
    });
    if (!t) return res.status(404).json({ error: 'Template not found' });
    res.json(t);
  } catch (e) { next(e); }
};

exports.updateTemplate = async (req, res, next) => {
  try {
    const t = await QcTemplate.findByPk(req.params.id);
    if (!t) return res.status(404).json({ error: 'Template not found' });
    const b = req.body || {};
    await t.update({
      name: b.name ?? t.name,
      level: (b.level ?? b.scope) ?? t.level,
      scope: (b.level ?? b.scope) ?? t.scope,
      active: b.active === undefined ? t.active : !!b.active,
    });
    res.json(t);
  } catch (e) { next(e); }
};

exports.deleteTemplate = async (req, res, next) => {
  try {
    const t = await QcTemplate.findByPk(req.params.id);
    if (!t) return res.status(404).json({ error: 'Template not found' });
    await t.destroy();
    res.json({ ok: true });
  } catch (e) { next(e); }
};

exports.addTemplateItem = async (req, res, next) => {
  try {
    const tpl = await QcTemplate.findByPk(req.params.id);
    if (!tpl) return res.status(404).json({ error: 'Template not found' });

    const b = req.body || {};
    if (!b.label) return res.status(400).json({ error: 'label required' });

    const item = await QcTemplateItem.create({
      template_id: tpl.id,
      label: b.label,
      field_type: b.field_type || b.check_type || 'boolean',
      required: !!b.required,
      tolerance_min: b.tolerance_min ?? null,
      tolerance_max: b.tolerance_max ?? null,
      options: b.options || null,
      seq: b.seq || b.sort_order || 1,
      sort_order: b.sort_order || b.seq || 1,
    });
    res.status(201).json(item);
  } catch (e) { next(e); }
};

exports.updateTemplateItem = async (req, res, next) => {
  try {
    const item = await QcTemplateItem.findOne({
      where: { id: req.params.itemId, template_id: req.params.id },
    });
    if (!item) return res.status(404).json({ error: 'Item not found' });

    const b = req.body || {};
    await item.update({
      label: b.label ?? item.label,
      field_type: b.field_type ?? b.check_type ?? item.field_type,
      required: b.required === undefined ? item.required : !!b.required,
      tolerance_min: b.tolerance_min ?? item.tolerance_min,
      tolerance_max: b.tolerance_max ?? item.tolerance_max,
      options: b.options ?? item.options,
      seq: b.seq ?? b.sort_order ?? item.seq,
      sort_order: b.sort_order ?? b.seq ?? item.sort_order,
    });
    res.json(item);
  } catch (e) { next(e); }
};

exports.deleteTemplateItem = async (req, res, next) => {
  try {
    const item = await QcTemplateItem.findOne({
      where: { id: req.params.itemId, template_id: req.params.id },
    });
    if (!item) return res.status(404).json({ error: 'Item not found' });
    await item.destroy();
    res.json({ ok: true });
  } catch (e) { next(e); }
};