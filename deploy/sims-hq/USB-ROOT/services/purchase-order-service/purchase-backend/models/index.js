// models/index.js
'use strict';
const { Sequelize, DataTypes } = require('sequelize');
const cfg = require('../config/config.json')[process.env.NODE_ENV || 'development'];

const sequelize = new Sequelize(cfg.database, cfg.username, cfg.password, cfg);
const db = { sequelize, Sequelize };

// Purchase Order models
db.PurchaseOrder            = require('./purchaseorder')(sequelize, DataTypes);
db.PurchaseOrderLine        = require('./purchaseorderline')(sequelize, DataTypes);
db.PurchaseOrderCharge      = require('./purchaseordercharge')(sequelize, DataTypes);
db.PurchaseOrderAttachment  = require('./purchaseorderattachment')(sequelize, DataTypes);
db.PurchaseOrderTaxBreakup  = require('./purchaseordertaxbreakup')(sequelize, DataTypes);

// GRN models
db.GrnHeader        = require('./grnheader')(sequelize, DataTypes);
db.GrnLine          = require('./grnline')(sequelize, DataTypes);
db.ReceivingPoint   = require('./receivingpoint')(sequelize, DataTypes);
db.StockInReceiving = require('./stockinreceiving')(sequelize, DataTypes);

// Run associations if defined
Object.values(db).forEach(m => m && m.associate && m.associate(db));


module.exports = db;