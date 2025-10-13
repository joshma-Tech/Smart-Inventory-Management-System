// models/salesbilltaxbreakup.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class SalesBillTaxBreakup extends Model {
    static associate(models) {
      SalesBillTaxBreakup.belongsTo(models.SalesBill, {
        foreignKey: 'bill_id',
        as: 'bill',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
    }
  }

  SalesBillTaxBreakup.init(
    {
      bill_id: { type: DataTypes.BIGINT, allowNull: false },
      rate:    { type: DataTypes.DECIMAL(5,2), allowNull: false },
      component: {
        type: DataTypes.ENUM('CGST', 'SGST', 'IGST'),
        allowNull: false,
      },
      taxable_amount: { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      tax_amount:     { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      source: {
        type: DataTypes.ENUM('LINE', 'CHARGE'),
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'SalesBillTaxBreakup',
      tableName: 'sales_bill_tax_breakup',
      underscored: true,  // created_at / updated_at
      timestamps: true,
      indexes: [
        { fields: ['bill_id'], name: 'ix_sbtb_bill' },
        { fields: ['bill_id', 'rate', 'component'], name: 'ix_sbtb_bill_rate_comp' },
      ],
    }
  );

  return SalesBillTaxBreakup;
};