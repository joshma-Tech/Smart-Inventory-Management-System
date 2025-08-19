'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ProductVariant extends Model {
    static associate(_models) {}
  }

  ProductVariant.init(
    {
      product_id: { type: DataTypes.INTEGER, allowNull: false },
      colour: { type: DataTypes.STRING(64), allowNull: false },
      image_url: { type: DataTypes.STRING(512), allowNull: true },
      description: { type: DataTypes.TEXT, allowNull: true },
      dimensions: { type: DataTypes.JSON, allowNull: true },

      // NEW
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    {
      sequelize,
      modelName: 'ProductVariant',
      tableName: 'product_variants',
      freezeTableName: true,
      timestamps: true,
    }
  );

  return ProductVariant;
};