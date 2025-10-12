// models/salesbillcharge.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class SalesBillCharge extends Model {
    static associate(models) {
      SalesBillCharge.belongsTo(models.SalesBill, { foreignKey: 'bill_id', as: 'bill' });
    }
  }

  SalesBillCharge.init(
    {
      bill_id: { type: DataTypes.BIGINT, allowNull: false },
      label:   { type: DataTypes.STRING(120), allowNull: false },

      amount:       { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      gst_rate:     { type: DataTypes.DECIMAL(5,2),  allowNull: false, defaultValue: 0 },
      tax_inclusive:{ type: DataTypes.BOOLEAN,       allowNull: false, defaultValue: false },

      taxable_amount:{ type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      tax_amount:    { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      total_amount:  { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },

      sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
    },
    {
      sequelize,
      modelName: 'SalesBillCharge',
      tableName: 'sales_bill_charges',
      underscored: true,   // created_at / updated_at
      timestamps: true,
      indexes: [
        { fields: ['bill_id', 'sort_order'], name: 'ix_sbc_bill_sort' },
        { fields: ['bill_id'],               name: 'ix_sbc_bill' },
      ],
    }
  );

  return SalesBillCharge;
};