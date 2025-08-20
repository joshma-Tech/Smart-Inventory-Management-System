// services/product-service/models/pricebook.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Pricebook extends Model {
    static associate(_models) {}
  }

  Pricebook.init(
    {
      // NEW schema (product_id + optional variant_id)
      product_id: { type: DataTypes.INTEGER, allowNull: false },
      variant_id: { type: DataTypes.INTEGER, allowNull: true },

      sell_uom: { type: DataTypes.STRING(16), allowNull: false },           // must exist in product_uoms
      base_price_excl: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      mrp_inclusive: { type: DataTypes.DECIMAL(12, 2), allowNull: true },   // optional but recommended

      effective_from: { type: DataTypes.DATEONLY, allowNull: false },       // YYYY-MM-DD
      has_mrp_sticker: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },

      loss_indicator_price: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
      loss_indicator_pct: { type: DataTypes.DECIMAL(6, 2), allowNull: true },

      target_margin_pct: { type: DataTypes.DECIMAL(6, 2), allowNull: true },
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