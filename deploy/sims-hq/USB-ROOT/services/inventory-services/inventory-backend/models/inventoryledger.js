'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class InventoryLedger extends Model {
    static associate(models) {
      if (models.Location) {
        InventoryLedger.belongsTo(models.Location, {
          foreignKey: 'from_location_id',
          as: 'fromLocation',
        });
        InventoryLedger.belongsTo(models.Location, {
          foreignKey: 'to_location_id',
          as: 'toLocation',
        });
      }
      if (models.PutawayBatch) {
        InventoryLedger.belongsTo(models.PutawayBatch, {
          foreignKey: 'putaway_batch_id',
          as: 'batch',
        });
      }
    }
  }

  InventoryLedger.init(
    {
      product_id: { type: DataTypes.BIGINT, allowNull: false },
      variant_id: { type: DataTypes.BIGINT, allowNull: true },

      qty_signed_nos: { type: DataTypes.DECIMAL(18, 3), allowNull: false },

      movement_type: {
        type: DataTypes.ENUM('IN', 'OUT', 'TRANSFER'),
        allowNull: false,
      },
      reason_code: {
        type: DataTypes.ENUM('OPENING', 'RECEIVING', 'RETURN_OK', 'RETURN_DAMAGED', 'ADJUST', 'TRANSFER', 'SCRAP'),
        allowNull: false,
      },
      status_flag: {
        type: DataTypes.ENUM('NORMAL', 'DAMAGED', 'DEAD', 'REJECTED'),
        allowNull: false,
        defaultValue: 'NORMAL',
      },

      from_location_id: { type: DataTypes.BIGINT, allowNull: true },
      to_location_id: { type: DataTypes.BIGINT, allowNull: true },

      ref_type: {
        type: DataTypes.ENUM('OPENING', 'GRN', 'RETURN', 'INVOICE', 'MANUAL'),
        allowNull: false,
      },
      ref_id: { type: DataTypes.BIGINT, allowNull: true },

      supplier_id: { type: DataTypes.BIGINT, allowNull: true },
      customer_id: { type: DataTypes.BIGINT, allowNull: true },
      sales_invoice_id: { type: DataTypes.BIGINT, allowNull: true },
      sales_return_id: { type: DataTypes.BIGINT, allowNull: true },

      putaway_batch_id: { type: DataTypes.BIGINT, allowNull: true },

      note: { type: DataTypes.STRING(512), allowNull: true },
      user_id: { type: DataTypes.BIGINT, allowNull: true },

      idempotency_key: { type: DataTypes.STRING(100), allowNull: true, unique: true },
    },
    {
      sequelize,
      modelName: 'InventoryLedger',
      tableName: 'InventoryLedgers',
      indexes: [
        { name: 'idx_ledger_prod_var_created', fields: ['product_id', 'variant_id', 'createdAt'] },
        { name: 'idx_ledger_to_loc_created', fields: ['to_location_id', 'createdAt'] },
        { name: 'idx_ledger_from_loc_created', fields: ['from_location_id', 'createdAt'] },
        { name: 'idx_ledger_ref', fields: ['ref_type', 'ref_id'] },
        { name: 'idx_ledger_batch', fields: ['putaway_batch_id'] },
      ],
    }
  );

  // Keep dead-stock rollup fresh whenever a ledger row is created
InventoryLedger.addHook('afterCreate', async (led, { transaction }) => {
  try {
    if (String(led.status_flag).toUpperCase() !== 'NORMAL') return;

    const vId = led.variant_id ?? 0;
    const ts  = new Date(led.get ? led.get('createdAt') : led.createdAt); // ✅ ensure Date

    if (led.movement_type === 'IN') {
      await sequelize.query(`
        INSERT INTO InventoryDeadstockRollups
          (product_id, variant_id, last_in_at_normal, createdAt, updatedAt)
        VALUES (:p, :v, :ts, NOW(), NOW())
        ON DUPLICATE KEY UPDATE
          last_in_at_normal = GREATEST(last_in_at_normal, VALUES(last_in_at_normal)),
          updatedAt = NOW()
      `, { replacements: { p: led.product_id, v: vId, ts }, transaction });
    } else if (led.movement_type === 'OUT' && led.to_location_id == null) {
      await sequelize.query(`
        INSERT INTO InventoryDeadstockRollups
          (product_id, variant_id, last_out_at_normal, createdAt, updatedAt)
        VALUES (:p, :v, :ts, NOW(), NOW())
        ON DUPLICATE KEY UPDATE
          last_out_at_normal = GREATEST(last_out_at_normal, VALUES(last_out_at_normal)),
          updatedAt = NOW()
      `, { replacements: { p: led.product_id, v: vId, ts }, transaction });
    }
  } catch (e) {
    console.error('deadstock rollup hook failed:', e?.message || e);
  }
});


  return InventoryLedger;
};