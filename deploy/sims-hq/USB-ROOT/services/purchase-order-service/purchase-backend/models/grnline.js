'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class GrnLine extends Model {
    static associate(models) {
      // DO NOT reference Product here (it may live in a different service)
      GrnLine.belongsTo(models.GrnHeader,         { as: 'grn',            foreignKey: 'grn_id' });
      GrnLine.belongsTo(models.PurchaseOrderLine, { as: 'po_line',        foreignKey: 'po_line_id' });
      GrnLine.belongsTo(models.ReceivingPoint,    { as: 'receiving_area', foreignKey: 'receiving_area_id' });
    }
  }

  GrnLine.init(
    {
      id: {
        type: DataTypes.BIGINT.UNSIGNED,
        primaryKey: true,
        autoIncrement: true,
      },
      org_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      grn_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      po_line_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      item_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },

      // UI: Item (PO) — same as invoice? (No -> store typed invoice item)
      invoice_item_name: {
        type: DataTypes.STRING(200),
        allowNull: true,
      },

      // UI: HSN/GST/Price OK checkboxes
      hsn_ok: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      gst_ok: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      price_ok: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },

      // NEW: structured overrides when OK = false
      invoice_hsn_code: {
        type: DataTypes.STRING(32),
        allowNull: true,
        // optional: add a simple format check if you want
        // validate: { is: /^[0-9A-Za-z.-]{2,32}$/i },
      },
      invoice_gst_pct: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: true,
        // runtime validation (DB-level CHECK recommended if supported)
        validate: {
          min: 0,
          max: 100,
          isDecimal: true,
        },
      },

      // Quantities
      po_qty: {
        type: DataTypes.DECIMAL(14, 3),
        allowNull: true,
      },
      received_qty: {
        type: DataTypes.DECIMAL(14, 3),
        allowNull: false,
        defaultValue: 0,
      },
      accepted_qty: {
        type: DataTypes.DECIMAL(14, 3),
        allowNull: false,
        defaultValue: 0,
      },
      rejected_qty: {
        type: DataTypes.DECIMAL(14, 3),
        allowNull: false,
        defaultValue: 0,
      },
      reject_reason: {
        type: DataTypes.STRING(160),
        allowNull: true,
      },

      // Price (when not OK)
      invoice_unit_price: {
        type: DataTypes.DECIMAL(14, 4),
        allowNull: true,
      },

      // Quality
      quality_score: {
        type: DataTypes.TINYINT.UNSIGNED, // 0–10
        allowNull: true,
        validate: { min: 0, max: 10 },
      },

      // Per-line area
      receiving_area_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },

      // Photos + notes
      photos: {
        type: DataTypes.JSON,
        allowNull: true,
      },
      line_notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'GrnLine',
      tableName: 'grn_lines',
      underscored: true,
      timestamps: true,
      indexes: [
        { fields: ['grn_id'],            name: 'idx_grn_lines_grn_id' },
        { fields: ['item_id'],           name: 'idx_grn_lines_item_id' },
        { fields: ['receiving_area_id'], name: 'idx_grn_lines_receiving_area' },
        { fields: ['po_line_id'],        name: 'idx_grn_lines_po_line_id' },
      ],
    }
  );

  return GrnLine;
};