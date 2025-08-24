// services/product-service/models/color.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Color extends Model {
    static associate(models) {
      // one color → many variants
      Color.hasMany(models.ProductVariant, { foreignKey: 'color_id' });
    }
  }

  Color.init(
    {
      name: { type: DataTypes.STRING, allowNull: false, unique: true },
      hex:  { type: DataTypes.STRING, allowNull: true },
    },
    {
      sequelize,
      modelName: 'Color',
      tableName: 'Colors',
    }
  );

  return Color;
};