// models/purchaseorder.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PurchaseOrder extends Model {
    static associate(models) {
      // Each PO belongs to one supplier
      this.belongsTo(models.Supplier, { foreignKey: 'supplier_id' });
    }
  }

  PurchaseOrder.init(
    {
      supplier_id: DataTypes.INTEGER,
      branch_id: DataTypes.INTEGER,
      order_date: DataTypes.DATE,
      expected_delivery: DataTypes.DATE,
      status: DataTypes.ENUM('draft','sent','confirmed','delivered','cancelled'),
      notes: DataTypes.TEXT,
    },
    {
      sequelize,
      modelName: 'PurchaseOrder',
    }
  );

  return PurchaseOrder;
};