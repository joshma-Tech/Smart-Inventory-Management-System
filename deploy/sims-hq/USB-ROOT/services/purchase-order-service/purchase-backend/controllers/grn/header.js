// controllers/grn/header.js
'use strict';
const { toNum, clamp } = require('./utils'); // others not used here
const { Op } = require('sequelize');
const db = require('../../models');
const {
  sequelize,
  GrnHeader,
  GrnLine,
  ReceivingPoint,
  StockInReceiving,
  PurchaseOrder,
  PurchaseOrderLine,
  //Supplier,
  //Product,
} = db;

// --- config / tiny utils -----------------------------------------------------
const EDIT_WINDOW_HOURS = Number(process.env.GRN_EDIT_WINDOW_HOURS || 24);
const now = () => new Date();

function withinEditWindow(header) {
  if (!header) return false;
  if (header.status !== 'In-Progress') return false;
  const started = header.started_at ? new Date(header.started_at).getTime() : 0;
  const diffHrs = (Date.now() - started) / (1000 * 60 * 60);
  return diffHrs <= EDIT_WINDOW_HOURS;
}

function asBool(v) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'string') return ['1','true','yes','on'].includes(v.toLowerCase());
  return !!v;
}


function cleanStr(s) {
  return String(s || '').trim();
}

// Find-or-create by (org_id, name); return id
async function ensureReceivingPoint(org_id, nameOrId, t) {
  if (!nameOrId) return null;

  // If numeric id
  const parsed = Number(nameOrId);
  if (Number.isFinite(parsed)) {
    const row = await ReceivingPoint.findByPk(parsed, { transaction: t });
    return row ? row.id : null;
  }

  // Free-typed name → find-or-create
  const name = cleanStr(nameOrId);
  if (!name) return null;

  const [row] = await ReceivingPoint.findOrCreate({
    where: { org_id: org_id || null, name },
    defaults: { org_id: org_id || null, name, type: null, is_active: 1 },
    transaction: t,
  });
  return row.id;
}

// Build a light summary of mismatches to show Box E
function summarizeMismatches(lines = []) {
  let hsnBad = 0, gstBad = 0, priceBad = 0, total = lines.length;
  let shortQty = 0, excessQty = 0, rejectedQty = 0;

  for (const L of lines) {
    if (!asBool(L.hsn_ok)) hsnBad++;
    if (!asBool(L.gst_ok)) gstBad++;
    if (!asBool(L.price_ok)) priceBad++;

    const poq = toNum(L.po_qty, 0);
    const rec = toNum(L.received_qty, 0);
    const acc = toNum(L.accepted_qty, 0);
    const rej = toNum(L.rejected_qty, 0);

    if (rec < poq) shortQty += (poq - rec);
    if (rec > poq) excessQty += (rec - poq);
    rejectedQty += rej;
    // (received = accepted + rejected enforced in UI; we don't hard fail here)
  }

  return {
    lines_total: total,
    hsn_mismatch_lines: hsnBad,
    gst_mismatch_lines: gstBad,
    price_mismatch_lines: priceBad,
    short_qty_total: Number(shortQty.toFixed(3)),
    excess_qty_total: Number(excessQty.toFixed(3)),
    rejected_qty_total: Number(rejectedQty.toFixed(3)),
  };
}

// --- handlers ----------------------------------------------------------------

/**
 * POST /grn/start
 *  Body: { po_id, receiving_area (id or name), dock_gate (id or name), receiver_name? }
 * Creates GRN in "In-Progress" (one active per PO).
 */
exports.start = async (req, res) => {
  const body = req.body || {};
  const poId = body.po_id;
  const orgId = req.user?.org_id || null;

  const receiverName = cleanStr(body.receiver_name);


  if (!poId) return res.status(400).json({ message: 'po_id is required' });

  await sequelize.transaction(async (t) => {
    const po = await PurchaseOrder.findByPk(poId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!po) throw Object.assign(new Error('PO not found'), { status: 404 });
    if (po.status !== 'confirmed') {
      throw Object.assign(new Error('Only CONFIRMED POs can start GRN'), { status: 400 });
    }

    // block multiple active GRNs for same PO (you can relax later if needed)
   const existing = await GrnHeader.findOne({
  where: { po_id: po.id, status: { [Op.in]: ['Scheduled', 'In-Progress'] } },
  transaction: t,
  lock: t.LOCK.UPDATE,
});
if (existing) {
  // Return the already-active GRN so the frontend can navigate/resume
  return res.status(200).json({
    id: existing.id,
    grn_id: existing.id,
    status: existing.status,
  });
}

    const receiving_area_id = await ensureReceivingPoint(orgId, body.receiving_area, t);
    const dock_gate_id = await ensureReceivingPoint(orgId, body.dock_gate, t);

    const supplierSnapshotName = po.supplier_name || null;
    const supplierBillAddr = [
      po.ship_from_street, po.ship_from_city, po.ship_from_state, po.ship_from_postal_code, po.ship_from_country
    ].filter(Boolean).join(', ') || null;

    const header = await GrnHeader.create({
      org_id: orgId,
      po_id: po.id,
      supplier_id: po.supplier_id || null,
      supplier_name: supplierSnapshotName,
      supplier_bill_address: supplierBillAddr,

      status: 'In-Progress',
      started_at: now(),
      received_at: null,
      receiver_name: receiverName || null,

      receiving_area_id,
      dock_gate_id,

      docs_complete: asBool(body.docs_complete) ? 1 : 0,

      notes: body.notes || null,
      attachments: body.attachments || null, // JSON array of keys

      created_at: now(),
      updated_at: now(),
    }, { transaction: t });

    res.status(201).json({ id: header.id, grn_id: header.id });  
  });
};

/**
 * GET /grn/:id
 * Returns header + lines + mismatch summary for the page.
 */
exports.getOne = async (req, res) => {
  const id = req.params.id;

  const header = await GrnHeader.findByPk(id, {
    include: [
      { model: PurchaseOrder, as: 'po' },
      { model: ReceivingPoint, as: 'receiving_area' },
      { model: ReceivingPoint, as: 'dock_gate' },
    ],
  });
  if (!header) return res.status(404).json({ message: 'GRN not found' });

   const lines = await GrnLine.findAll({
    where: { grn_id: header.id },
    include: [
     // { model: Product, as: 'item' },
      { model: ReceivingPoint, as: 'receiving_area' },
      { model: PurchaseOrderLine, as: 'po_line' },
    ],
    order: [['id', 'ASC']],
  });

  const summary = summarizeMismatches(lines);

  res.json({ data: header, lines, summary });
};

/**
 * PUT /grn/:id/header
 * Editable only if In-Progress and within the edit window.
 * Body: partial fields from Box A/B/C/F.
 */
exports.updateHeader = async (req, res) => {
  const id = req.params.id;
  const body = req.body || {};
  const orgId = req.user?.org_id || null;

  await sequelize.transaction(async (t) => {
    const header = await GrnHeader.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!header) throw Object.assign(new Error('GRN not found'), { status: 404 });
    if (!withinEditWindow(header)) {
      throw Object.assign(new Error('GRN can be edited only within 24h of start and while In-Progress'), { status: 400 });
    }

    // Receiving point updates (free-type or id)
    if (Object.prototype.hasOwnProperty.call(body, 'receiving_area')) {
      header.receiving_area_id = await ensureReceivingPoint(orgId, body.receiving_area, t);
    }
    if (Object.prototype.hasOwnProperty.call(body, 'dock_gate')) {
      header.dock_gate_id = await ensureReceivingPoint(orgId, body.dock_gate, t);
    }

    // NEW: allow correcting supplier snapshot from UI confirmations
if (Object.prototype.hasOwnProperty.call(body, 'supplier_name')) {
  const nm = String(body.supplier_name ?? '').trim();
  if (nm) header.supplier_name = nm;        // supplier_name is NOT NULL
}
if (Object.prototype.hasOwnProperty.call(body, 'supplier_bill_address')) {
  const addr = String(body.supplier_bill_address ?? '').trim();
  header.supplier_bill_address = addr || null; // address is nullable
}

    // Box A: when/who (guard: don’t allow changing started_at)
if (Object.prototype.hasOwnProperty.call(body, 'receiver_name')) {
  header.receiver_name = cleanStr(body.receiver_name) || null;
}

if (Object.prototype.hasOwnProperty.call(body, 'received_at')) {
  header.received_at = body.received_at ? new Date(body.received_at) : null;
}
    

    // Box B: supplier docs
    const docFields = [
      'invoice_no','invoice_date','invoice_amount',
      'delivery_note_no','eway_bill_no','docs_complete',
    ];
    for (const f of docFields) {
      if (Object.prototype.hasOwnProperty.call(body, f)) {
        header[f] = body[f];
      }
    }
    header.docs_complete = asBool(header.docs_complete) ? 1 : 0;

    // Box C: transport
    const transportFields = ['vehicle_no','transporter_name','driver_contact','seal_intact'];
    for (const f of transportFields) {
      if (Object.prototype.hasOwnProperty.call(body, f)) {
        header[f] = (f === 'seal_intact') ? (asBool(body[f]) ? 1 : 0) : body[f];
      }
    }

    // Box F: notes
    if (Object.prototype.hasOwnProperty.call(body, 'notes')) {
      header.notes = body.notes || null;
    }

    header.updated_at = now();
    await header.save({ transaction: t });

    res.json({ data: header });
  });
};

/**
 * POST /grn/:id/attachments
 * Body: { add: [keys], remove: [keys] }  (MinIO object keys)
 */
/**
 * POST /grn/:id/attachments
 * Body: { add: [keys], remove: [keys] }  (MinIO object keys)
 * NOTE: always writes to `attachments` only. No dynamic field.
 */
exports.attach = async (req, res) => {
  const id = req.params.id;
  const { add = [], remove = [] } = req.body || {};

  await sequelize.transaction(async (t) => {
    const header = await GrnHeader.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!header) throw Object.assign(new Error('GRN not found'), { status: 404 });
    if (!withinEditWindow(header)) {
      throw Object.assign(new Error('Cannot edit attachments after the edit window'), { status: 400 });
    }

    // Work only with `attachments`
    let arr = Array.isArray(header.attachments) ? [...header.attachments] : [];

    if (Array.isArray(add) && add.length) {
      for (const k of add) if (!arr.includes(k)) arr.push(k);
    }
    if (Array.isArray(remove) && remove.length) {
      arr = arr.filter(k => !remove.includes(k));
    }

    header.attachments = arr;
    header.updated_at = now();
    await header.save({ transaction: t });

    res.json({ data: header.attachments });
  });
};

/**
 * POST /grn/:id/cancel
 * Allowed if Scheduled or In-Progress and no accepted stock exists yet.
 */
exports.cancel = async (req, res) => {
  const id = req.params.id;

  await sequelize.transaction(async (t) => {
    const header = await GrnHeader.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!header) throw Object.assign(new Error('GRN not found'), { status: 404 });

    if (!['Scheduled', 'In-Progress'].includes(header.status)) {
      throw Object.assign(new Error('Only Scheduled/In-Progress GRNs can be cancelled'), { status: 400 });
    }

    // ✅ safe check: any receiving stock linked to this GRN?
    const accExists = await StockInReceiving.count({
      include: [{
        model: GrnLine,
        as: 'grn_line',
        required: true,
        where: { grn_id: header.id },
      }],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (accExists > 0) {
      throw Object.assign(new Error('Cannot cancel: receiving stock already created'), { status: 409 });
    }

    header.status = 'Cancelled';
    header.updated_at = new Date();
    await header.save({ transaction: t });

    res.json({ data: header });
  });
};




/**
 * POST /grn/:id/finalize
 * Validates lines, sets Received, stamps received_at, and creates stock_in_receiving rows.
 */
exports.finalize = async (req, res) => {
  const id = req.params.id;
  const orgId = req.user?.org_id || null;

  await sequelize.transaction(async (t) => {
    const header = await GrnHeader.findByPk(id, { transaction: t, lock: t.LOCK.UPDATE });
    if (!header) throw Object.assign(new Error('GRN not found'), { status: 404 });
    if (header.status !== 'In-Progress') {
      throw Object.assign(new Error('Only In-Progress GRNs can be finalized'), { status: 400 });
    }

    const lines = await GrnLine.findAll({ where: { grn_id: header.id }, transaction: t, lock: t.LOCK.UPDATE });
    if (!lines.length) {
      throw Object.assign(new Error('Cannot finalize: no lines captured'), { status: 400 });
    }

    // Validate each line & compute receiving stock payloads
    const stockRows = [];
    for (const L of lines) {
      const rec = toNum(L.received_qty, 0);
      const acc = toNum(L.accepted_qty, 0);
      const rej = toNum(L.rejected_qty, 0);

      if (rec < 0 || acc < 0 || rej < 0) {
        throw Object.assign(new Error('Quantities cannot be negative'), { status: 400 });
      }
      if (Number((acc + rej).toFixed(3)) !== Number(rec.toFixed(3))) {
        throw Object.assign(new Error('Each line must satisfy: received = accepted + rejected'), { status: 400 });
      }

      if (acc > 0) {
        stockRows.push({
          org_id: orgId,
          grn_line_id: L.id,
          item_id: L.item_id || null,
          accepted_qty: acc,
          location_area_id: L.receiving_area_id || header.receiving_area_id || null,
          rack_no: null,
          position_no: null,
          status: 'In Receiving',
          notes: null,
          created_at: now(),
          updated_at: now(),
        });
      }
    }

    // Optional: require docs_complete to finalize (toggle later via config)
    const mustEnforceDocs = asBool(process.env.GRN_REQUIRE_DOCS_COMPLETE || false);
    if (mustEnforceDocs && !asBool(header.docs_complete)) {
      throw Object.assign(new Error('Documents are not complete; cannot finalize'), { status: 400 });
    }

    


    // Mark header received
    header.status = 'Received';
    header.received_at = now();
    header.updated_at = now();
    await header.save({ transaction: t });

    // Insert receiving stock
    if (stockRows.length) {
      await StockInReceiving.bulkCreate(stockRows, { transaction: t });
    }

    // TODO: emit notifications to Inventory/Procurement/Finance based on mismatches or shortages

    res.json({ data: header, created_receiving: stockRows.length });
  });
};

/**
 * GET /grn/:id/export
 * For now, just return header + lines (JSON). Replace with PDF later.
 */
exports.exportOne = async (req, res) => {
  const id = req.params.id;

  const header = await GrnHeader.findByPk(id, {
    include: [
      { model: PurchaseOrder, as: 'po' },
      { model: ReceivingPoint, as: 'receiving_area' },
      { model: ReceivingPoint, as: 'dock_gate' },
      { model: GrnLine, as: 'lines', include: [
        //{ model: Product, as: 'item' },
        { model: ReceivingPoint, as: 'receiving_area' },
        { model: PurchaseOrderLine, as: 'po_line' },
      ]},
    ],
  });

  if (!header) return res.status(404).json({ message: 'GRN not found' });
  res.json({ data: header });
};