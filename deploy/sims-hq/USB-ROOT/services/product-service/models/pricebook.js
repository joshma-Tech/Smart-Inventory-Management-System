// services/product-service/models/pricebook.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Pricebook extends Model {
    static associate(_models) {}
  }

  Pricebook.init(
    {
      // Scope
      product_id: { type: DataTypes.INTEGER, allowNull: false },
      variant_id: { type: DataTypes.INTEGER, allowNull: true },

      // Pricing (MRP only; inclusive of tax)
      sell_uom:      { type: DataTypes.STRING(16),  allowNull: false },
      mrp_inclusive: { type: DataTypes.DECIMAL(12,2), allowNull: false },

      // Loss floor (stored both ways)
      loss_floor_inclusive: { type: DataTypes.DECIMAL(12,2), allowNull: true },
      loss_floor_pct:       { type: DataTypes.DECIMAL(6,2),  allowNull: true },

      // Activation
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    {
      sequelize,
      modelName: 'Pricebook',
      tableName: 'pricebook',
      freezeTableName: true,
      timestamps: true,
    }
  );

  return Pricebook;
};