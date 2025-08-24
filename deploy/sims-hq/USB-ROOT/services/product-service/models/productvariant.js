'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ProductVariant extends Model {
    static associate(models) {
      ProductVariant.belongsTo(models.Color, { foreignKey: 'color_id' });
      ProductVariant.belongsTo(models.Product, { foreignKey: 'product_id' });
    }
  }

  ProductVariant.init(
    {
      product_id: { type: DataTypes.INTEGER, allowNull: false },
      color_id:   { type: DataTypes.INTEGER, allowNull: true }, // FK → Colors
      colour:     { type: DataTypes.STRING(64), allowNull: false }, // keeps current UI working
      image_url:  { type: DataTypes.STRING(512), allowNull: true },
      description:{ type: DataTypes.TEXT, allowNull: true },
      dimensions: { type: DataTypes.JSON, allowNull: true },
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