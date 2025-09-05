'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PurchaseOrder extends Model {
    static associate(models) {

      PurchaseOrder.hasMany(models.PurchaseOrderLine, { foreignKey: 'po_id', as: 'lines' });
      PurchaseOrder.hasMany(models.PurchaseOrderCharge, { foreignKey: 'po_id', as: 'charges' });
      PurchaseOrder.hasMany(models.PurchaseOrderAttachment, { foreignKey: 'po_id', as: 'attachments' });
      PurchaseOrder.hasMany(models.PurchaseOrderTaxBreakup, { foreignKey: 'po_id', as: 'tax_breakup' });
    }
  }

  PurchaseOrder.init(
    {
      // Header
      id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
      po_number_code: { type: DataTypes.STRING(30), allowNull: true, unique: true }, // GST series
      local_purchase_po_number: { type: DataTypes.STRING(30), allowNull: true, unique: true }, // NON_GST series
      status: {
        type: DataTypes.ENUM('draft', 'confirmed', 'cancelled', 'expired'),
        allowNull: false,
        defaultValue: 'draft',
      },
      tax_regime: {
        type: DataTypes.ENUM('GST', 'NON_GST'),
        allowNull: false,
        defaultValue: 'GST',
      },

      // Dates
      po_date: { type: DataTypes.DATEONLY, allowNull: true },
      required_by_date: { type: DataTypes.DATEONLY, allowNull: true },
      valid_till: { type: DataTypes.DATEONLY, allowNull: true },

      // Supplier snapshot
      supplier_id: { type: DataTypes.BIGINT, allowNull: false },
      supplier_name: { type: DataTypes.STRING(200), allowNull: true },
      supplier_tax_id: { type: DataTypes.STRING(50), allowNull: true },
      supplier_contact_first_name: { type: DataTypes.STRING(100), allowNull: true },
      supplier_contact_last_name: { type: DataTypes.STRING(100), allowNull: true },
      supplier_email: { type: DataTypes.STRING(160), allowNull: true },
      supplier_phone: { type: DataTypes.STRING(40), allowNull: true },

      // Ship-from
      ship_from_street: { type: DataTypes.STRING(255), allowNull: true },
      ship_from_city: { type: DataTypes.STRING(120), allowNull: true },
      ship_from_state: { type: DataTypes.STRING(120), allowNull: true },
      ship_from_postal_code: { type: DataTypes.STRING(20), allowNull: true },
      ship_from_country: { type: DataTypes.STRING(120), allowNull: true },

      // Ship-to
      ship_to_street: { type: DataTypes.STRING(255), allowNull: true },
      ship_to_city: { type: DataTypes.STRING(120), allowNull: true },
      ship_to_state: { type: DataTypes.STRING(120), allowNull: true },
      ship_to_postal_code: { type: DataTypes.STRING(20), allowNull: true },
      ship_to_country: { type: DataTypes.STRING(120), allowNull: true },

      // Bill-level discount
      bill_discount_scope: {
        type: DataTypes.ENUM('BEFORE_TAX', 'AFTER_TAX'),
        allowNull: true,
      },
      bill_discount_type: {
        type: DataTypes.ENUM('NONE', 'PERCENT', 'AMOUNT'),
        allowNull: false,
        defaultValue: 'NONE',
      },
      bill_discount_value: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
      bill_discount_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Rounding
      auto_round_off: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      round_off: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Totals (computed & stored)
      items_subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      items_tax: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      charges_subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      charges_tax: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      taxable_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total_before_round: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      grand_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Workflow / audit
      qc_mode: {
        type: DataTypes.ENUM('none', 'header', 'per_line'),
        allowNull: false,
        defaultValue: 'none',
      },
      created_by_user_id: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      updated_by_user_id: { type: DataTypes.BIGINT, allowNull: true },
      approved_by: { type: DataTypes.BIGINT, allowNull: true },
      cancelled_by: { type: DataTypes.BIGINT, allowNull: true },
      confirmed_at: { type: DataTypes.DATE, allowNull: true },
      cancelled_at: { type: DataTypes.DATE, allowNull: true },
      expired_at: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: 'PurchaseOrder',
      tableName: 'purchase_orders',
      underscored: true,          // created_at / updated_at
      timestamps: true,
      indexes: [
        // must-haves
        { unique: true, fields: ['po_number_code'] },
        { unique: true, fields: ['local_purchase_po_number'] },
        { fields: ['tax_regime'] },
        { fields: ['status', 'po_date'] },
        { fields: ['supplier_id', 'po_date'] },
        // nice-to-haves
        { fields: ['valid_till'] },
        { fields: ['created_at'] },
        { fields: ['confirmed_at'] },
      ],
    }
  );

  return PurchaseOrder;
};