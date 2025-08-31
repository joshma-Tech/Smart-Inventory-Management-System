'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ProductSupplierLink extends Model {
    static associate(_models) {
      // wire up later if needed, e.g.:
      // _models.Product.hasMany(ProductSupplierLink, { foreignKey: 'product_id', as: 'supplierLinks' });
    }
  }

  ProductSupplierLink.init(
    {
      product_id:   { type: DataTypes.INTEGER,  allowNull: false },
      supplier_id:  { type: DataTypes.INTEGER,  allowNull: false }, // external ID from supplier-service
      is_primary:   { type: DataTypes.BOOLEAN,  allowNull: false, defaultValue: false },
      locked_by_po: { type: DataTypes.BOOLEAN,  allowNull: false, defaultValue: false },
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