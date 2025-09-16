'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class GrnLine extends Model {
    static associate(models) {
      // GrnLine.belongsTo(models.GrnHeader, { foreignKey: 'grn_id' });
      // GrnLine.belongsTo(models.PurchaseOrderLine, { foreignKey: 'po_line_id' });
      // GrnLine.belongsTo(models.Product, { foreignKey: 'item_id' });
      // GrnLine.belongsTo(models.ReceivingPoint, { foreignKey: 'receiving_area_id' });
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
        allowNull: true, // set NOT NULL if you enforce tenancy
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
      invoice_item_name: {
        type: DataTypes.STRING(200),
        allowNull: true,
      },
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
      invoice_unit_price: {
        type: DataTypes.DECIMAL(14, 4),
        allowNull: true,
      },
      quality_score: {
        type: DataTypes.TINYINT.UNSIGNED, // 0-10
        allowNull: true,
      },
      receiving_area_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      photos: {
        type: DataTypes.JSON, // array of objects/keys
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
        { fields: ['grn_id'], name: 'idx_grn_lines_grn_id' },
        { fields: ['item_id'], name: 'idx_grn_lines_item_id' },
        { fields: ['receiving_area_id'], name: 'idx_grn_lines_receiving_area' },
        { fields: ['po_line_id'], name: 'idx_grn_lines_po_line_id' },
      ],
    }
  );

  return GrnLine;
};