'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Pricebook extends Model {
    static associate(_models) {}
  }

  Pricebook.init(
    {
      product_variant_id: { type: DataTypes.INTEGER, allowNull: false },
      sell_uom: { type: DataTypes.STRING(16), allowNull: false },          // must exist in product_uoms for this product (enforce in controller)
      base_price_excl: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      effective_from: { type: DataTypes.DATEONLY, allowNull: false },      // YYYY-MM-DD
      has_mrp_sticker: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      loss_indicator_price: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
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