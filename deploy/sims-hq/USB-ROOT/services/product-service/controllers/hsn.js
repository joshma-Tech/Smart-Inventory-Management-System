// services/product-service/controllers/hsn.js
const { HsnGstMap, Sequelize } = require('../models');
const { Op } = Sequelize;

const sendError = (res, s, m, extra={}) => res.status(s).json({ ok:false, message:m, ...extra });
const isSix = v => typeof v === 'string' && /^\d{6}$/.test(v);
const toDateOnly = (d) => (d instanceof Date ? d.toISOString().slice(0,10) : String(d||'').slice(0,10));

/** Resolve GST for (hsn, onDate). If onDate not given, return latest schedule row. */
async function resolveRate(hsn, onDate) {
  const where = { hsn_code: hsn };
  const order = [['effective_from', 'DESC']];

  if (onDate) {
    const d = toDateOnly(onDate);
    Object.assign(where, {
      effective_from: { [Op.lte]: d },
      [Op.or]: [{ effective_to: null }, { effective_to: { [Op.gte]: d } }],
    });
  }
  return HsnGstMap.findOne({ where, order });
}

exports.list = async (req, res) => {
  try {
    const { q } = req.query || {};
    const where = q
      ? { [Op.or]: [
          { hsn_code: { [Op.like]: `%${q}%` } },
          { description: { [Op.like]: `%${q}%` } },
        ] }
      : {};
    const rows = await HsnGstMap.findAll({
      where,
      order: [['hsn_code','ASC'], ['effective_from','DESC']],
    });
    res.json({ ok:true, data: rows });
  } catch (e) {
    console.error('hsn.list', e);
    sendError(res, 500, 'Failed to fetch HSN map');
  }
};

exports.getByHsn = async (req, res) => {
  try {
    const hsn = String(req.params.hsn || '');
    if (!isSix(hsn)) return sendError(res, 400, 'hsn must be 6 digits');

    const on = req.query?.on ? toDateOnly(req.query.on) : null;
    const row = await resolveRate(hsn, on);
    if (!row) return sendError(res, 404, on ? 'HSN rate not found for date' : 'HSN not found');

    res.json({ ok:true, data: row });
  } catch (e) {
    console.error('hsn.getByHsn', e);
    sendError(res, 500, 'Failed to fetch HSN');
  }
};

exports.create = async (req, res) => {
  try {
    const { hsn_code, gst_rate, description, effective_from, effective_to, auto_close_prev } = req.body || {};
    const h = String(hsn_code || '');
    if (!isSix(h)) return sendError(res, 400, 'hsn_code must be 6 digits');
    if (gst_rate == null) return sendError(res, 400, 'gst_rate required');
    if (!effective_from) return sendError(res, 400, 'effective_from required');

    // prevent exact duplicate schedule start
    const dup = await HsnGstMap.findOne({ where: { hsn_code: h, effective_from: toDateOnly(effective_from) } });
    if (dup) return sendError(res, 409, 'A schedule already exists for this HSN with the same effective_from');

    // optional: auto-close the previous open row (set its effective_to = day_before)
    if (auto_close_prev) {
      const prev = await HsnGstMap.findOne({
        where: { hsn_code: h, effective_from: { [Op.lt]: toDateOnly(effective_from) }, effective_to: null },
        order: [['effective_from', 'DESC']],
      });
      if (prev) {
        // day_before = effective_from - 1 day (simple string-safe)
        const d = new Date(effective_from);
        d.setDate(d.getDate() - 1);
        await prev.update({ effective_to: toDateOnly(d) });
      }
    }

    const row = await HsnGstMap.create({
      hsn_code: h,
      gst_rate,
      description: description || null,
      effective_from: toDateOnly(effective_from),
      effective_to: effective_to ? toDateOnly(effective_to) : null,
    });

    res.status(201).json({ ok:true, data: row });
  } catch (e) {
    console.error('hsn.create', e);
    sendError(res, 500, 'Failed to save HSN');
  }
};

exports.update = async (req, res) => {
  try {
    const h = String(req.params.hsn || '');
    if (!isSix(h)) return sendError(res, 400, 'hsn must be 6 digits');

    // Which schedule row to update? default: latest; or pass body.effective_from to target a specific one
    const targetFrom = req.body?.effective_from ? toDateOnly(req.body.effective_from) : null;
    const row = targetFrom
      ? await HsnGstMap.findOne({ where: { hsn_code: h, effective_from: targetFrom } })
      : await HsnGstMap.findOne({ where: { hsn_code: h }, order: [['effective_from','DESC']] });

    if (!row) return sendError(res, 404, 'HSN schedule row not found');

    const payload = {};
    if (req.body.hasOwnProperty('gst_rate')) payload.gst_rate = req.body.gst_rate;
    if (req.body.hasOwnProperty('description')) payload.description = req.body.description ?? null;
    if (req.body.hasOwnProperty('effective_to')) payload.effective_to = req.body.effective_to ? toDateOnly(req.body.effective_to) : null;

    await row.update(payload);
    res.json({ ok:true, updated: 1 });
  } catch (e) {
    console.error('hsn.update', e);
    sendError(res, 500, 'Failed to update HSN');
  }
};

exports.remove = async (req, res) => {
  try {
    const h = String(req.params.hsn || '');
    if (!isSix(h)) return sendError(res, 400, 'hsn must be 6 digits');

    const targetFrom = req.query?.effective_from ? toDateOnly(req.query.effective_from) : null;
    if (!targetFrom) return sendError(res, 400, 'effective_from query param required to delete a schedule row');

    const deleted = await HsnGstMap.destroy({ where: { hsn_code: h, effective_from: targetFrom } });
    if (!deleted) return sendError(res, 404, 'HSN schedule row not found');

    res.json({ ok:true, deleted: true });
  } catch (e) {
    console.error('hsn.remove', e);
    sendError(res, 500, 'Failed to delete HSN schedule row');
  }
};