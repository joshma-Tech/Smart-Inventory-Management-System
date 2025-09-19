// models/index.js
'use strict';
const { Sequelize, DataTypes } = require('sequelize');
const cfg = require('../config/config.json')[process.env.NODE_ENV || 'development'];

const sequelize = new Sequelize(cfg.database, cfg.username, cfg.password, cfg);

// Helper: load model whether it exports a factory or an instance
function loadModel(path) {
  const mod = require(path);
  return (typeof mod === 'function') ? mod(sequelize, DataTypes) : mod;
}

const db = { sequelize, Sequelize };

/* -------- Purchase Order models -------- */
db.PurchaseOrder           = loadModel('./purchaseorder');
db.PurchaseOrderLine       = loadModel('./purchaseorderline');
db.PurchaseOrderCharge     = loadModel('./purchaseordercharge');
db.PurchaseOrderAttachment = loadModel('./purchaseorderattachment');
db.PurchaseOrderTaxBreakup = loadModel('./purchaseordertaxbreakup');

/* -------- GRN / Receiving models -------- */
db.GrnHeader        = loadModel('./grnheader');        // file: models/grnheader.js
db.GrnLine          = loadModel('./grnline');          // file: models/grnline.js
db.ReceivingPoint   = loadModel('./receivingpoint');   // file: models/receivingpoint.js
db.StockInReceiving = loadModel('./stockinreceiving'); // file: models/stockinreceiving.js

// Run associations if defined on models
Object.values(db).forEach((m) => m && m.associate && m.associate(db));

module.exports = db;