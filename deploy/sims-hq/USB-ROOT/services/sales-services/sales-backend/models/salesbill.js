// models/salesbill.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class SalesBill extends Model {
    static associate(models) {
      SalesBill.hasMany(models.SalesBillLine,       { foreignKey: 'bill_id', as: 'lines' });
      SalesBill.hasMany(models.SalesBillCharge,     { foreignKey: 'bill_id', as: 'charges' });
      SalesBill.hasMany(models.SalesBillTaxBreakup, { foreignKey: 'bill_id', as: 'tax_breakup' });
      SalesBill.hasMany(models.SalesReceipt,        { foreignKey: 'bill_id', as: 'receipts' });
    }
  }

  SalesBill.init(
    {
      // Identity / workflow
      status: {
        type: DataTypes.ENUM('quotation', 'unpaid', 'paid', 'cancelled'),
        allowNull: false,
        defaultValue: 'quotation',
      },
      bill_number_code: { type: DataTypes.STRING(30), allowNull: true, unique: true },
      invoice_number:   { type: DataTypes.STRING(30), allowNull: true }, // NEW
      bill_date: { type: DataTypes.DATEONLY, allowNull: false },
      paid_at: { type: DataTypes.DATE, allowNull: true },

      // Customer snapshot
      customer_id: DataTypes.BIGINT,
      customer_branch_id: DataTypes.BIGINT,
      customer_name: DataTypes.STRING(200),
      customer_gstin: DataTypes.STRING(15),
      customer_state: DataTypes.STRING(120),
      customer_state_code: DataTypes.STRING(2),
      customer_phone: DataTypes.STRING(40),
      customer_email: DataTypes.STRING(120),

      // Company snapshot
      company_id: DataTypes.BIGINT,
      company_name: DataTypes.STRING(200),
      company_gstin: DataTypes.STRING(15),
      company_state: DataTypes.STRING(120),
      company_state_code: DataTypes.STRING(2),
      company_address: DataTypes.STRING(255),

      // Billing address snapshot (NEW)
      bill_to_street:      DataTypes.STRING(255),
      bill_to_city:        DataTypes.STRING(120),
      bill_to_state:       DataTypes.STRING(120),
      bill_to_postal_code: DataTypes.STRING(20),
      bill_to_country:     DataTypes.STRING(120),

      // Shipping address snapshot (NEW)
      ship_to_street:      DataTypes.STRING(255),
      ship_to_city:        DataTypes.STRING(120),
      ship_to_state:       DataTypes.STRING(120),
      ship_to_postal_code: DataTypes.STRING(20),
      ship_to_country:     DataTypes.STRING(120),

      // GST context
      pos_state_code: DataTypes.STRING(2),
      supply_type: {
        type: DataTypes.ENUM('INTRA', 'INTER'),
        allowNull: false,
      },

      // Bill-level discount & rounding
      bill_discount_scope: DataTypes.ENUM('BEFORE_TAX', 'AFTER_TAX'),
      bill_discount_type: {
        type: DataTypes.ENUM('NONE', 'PERCENT', 'AMOUNT'),
        allowNull: false,
        defaultValue: 'NONE',
      },
      bill_discount_value: { type: DataTypes.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
      bill_discount_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      auto_round_off: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      round_off: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Totals
      items_subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      items_tax: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      charges_subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      charges_tax: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      taxable_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total_before_round: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      grand_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Payment summary
      paid_amount: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      last_payment_mode: DataTypes.STRING(30),

      // Audit
      created_by_user_id: { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
      updated_by_user_id: { type: DataTypes.BIGINT },
    },
    {
      sequelize,
      modelName: 'SalesBill',
      tableName: 'sales_bills',
      underscored: true,
      timestamps: true,
      indexes: [
        { unique: true, fields: ['bill_number_code'] },
        { unique: true, fields: ['company_id', 'invoice_number'], name: 'uq_sales_bills_company_invoice' }, // matches migration
        { fields: ['status', 'bill_date'], name: 'ix_sales_bills_status_date' },
        { fields: ['customer_id', 'bill_date'], name: 'ix_sales_bills_customer_date' },
        { fields: ['created_at'], name: 'ix_sales_bills_created_at' },
      ],
    }
  );

  return SalesBill;
};