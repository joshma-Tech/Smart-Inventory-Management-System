'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Brand extends Model {
    static associate(models) {
      // Optional:
      // Brand.hasMany(models.Product, { foreignKey: 'brand_id', as: 'products' });
    }
  }

  Brand.init(
    {
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        validate: { notEmpty: true, len: [1, 100] },
      },
    },
    {
      sequelize,
      modelName: 'Brand',
      tableName: 'brands',   // <- important: lowercase plural to match your FK
    }
  );

  return Brand;
};