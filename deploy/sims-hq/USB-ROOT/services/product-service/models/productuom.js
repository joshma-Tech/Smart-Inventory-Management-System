// services/product-service/models/productuom.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ProductUom extends Model {
    static associate(_models) {}
  }

  ProductUom.init(
    {
      product_id: { type: DataTypes.INTEGER, allowNull: false },
      // NEW: optional override at variant level
      variant_id: { type: DataTypes.INTEGER, allowNull: true },

      sell_uom: { type: DataTypes.STRING(16), allowNull: false },          // e.g., NOS, DOZEN, KGS
      to_base_factor: { type: DataTypes.DECIMAL(10, 3), allowNull: false },// how many BASE units per 1 sell_uom
      catch_weight: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }, // allow decimals at POS
      avg_piece_weight: { type: DataTypes.DECIMAL(10, 3), allowNull: true },            // helpful when base!=KGS
    },
    {
      sequelize,
      modelName: 'ProductUom',
      tableName: 'product_uoms',
      freezeTableName: true,
      timestamps: true,
    }
  );

  return ProductUom;
};