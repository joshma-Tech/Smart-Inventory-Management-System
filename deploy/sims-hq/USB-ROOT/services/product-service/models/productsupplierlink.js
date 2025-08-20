'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ProductSupplierLink extends Model {
    static associate(_models) {}
  }

  ProductSupplierLink.init(
    {
      product_id:  { type: DataTypes.INTEGER, allowNull: false },
      supplier_id: { type: DataTypes.INTEGER, allowNull: false }, // external ID from supplier-service
      is_primary:  { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false }, // NEW
    },
    {
      sequelize,
      modelName: 'ProductSupplierLink',
      tableName: 'product_supplier_links',
      freezeTableName: true,
      timestamps: true,
    }
  );

  return ProductSupplierLink;
};