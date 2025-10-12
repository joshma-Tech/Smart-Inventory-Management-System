// models/salesreceipt.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class SalesReceipt extends Model {
    static associate(models) {
      SalesReceipt.belongsTo(models.SalesBill, {
        foreignKey: 'bill_id',
        as: 'bill',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
    }
  }

  SalesReceipt.init(
    {
      bill_id:           { type: DataTypes.BIGINT, allowNull: false },
      payment_mode:      { type: DataTypes.STRING(30), allowNull: false },
      amount:            { type: DataTypes.DECIMAL(14,2), allowNull: false },
      reference_no:      { type: DataTypes.STRING(80) },
      notes:             { type: DataTypes.STRING(255) },
      paid_at:           { type: DataTypes.DATE, allowNull: false },
      created_by_user_id:{ type: DataTypes.BIGINT },
    },
    {
      sequelize,
      modelName: 'SalesReceipt',
      tableName: 'sales_receipts',
      underscored: true,     // created_at / updated_at
      timestamps: true,
      indexes: [
        { name: 'ix_sr_bill_paid', fields: ['bill_id', 'paid_at'] },
        { name: 'ix_sr_mode_paid', fields: ['payment_mode', 'paid_at'] },
      ],
    }
  );

  return SalesReceipt;
};