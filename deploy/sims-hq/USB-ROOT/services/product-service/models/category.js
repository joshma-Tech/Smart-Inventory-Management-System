'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Category extends Model {
    static associate(models) {
      // Optional (nice to have):
      // Category.hasMany(models.Product, { foreignKey: 'category_id', as: 'products' });
    }
  }

  Category.init(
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
      modelName: 'Category',
      tableName: 'categories', // <-- important: lowercase plural
    }
  );

  return Category;
};