'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Product extends Model {
    static associate(_models) {}
  }

  Product.init(
    {
      // server generates if null (e.g., P00000042)
      barcode: {
        type: DataTypes.STRING(64),
        allowNull: true,
        unique: true,
        validate: { len: [1, 64] },
      },

      name: { type: DataTypes.STRING(255), allowNull: false },
      shortcut_code: { type: DataTypes.STRING(64), allowNull: true, unique: true },
      size: { type: DataTypes.STRING(64), allowNull: true },
      product_group: { type: DataTypes.STRING(128), allowNull: true },

      // base UOM chosen in Step-1 (drives conversions in product_uoms)
      base_uom: { type: DataTypes.ENUM('NOS', 'KGS'), allowNull: false },

      // IDs from Global service
      department_id: { type: DataTypes.INTEGER, allowNull: false },
      category_id: { type: DataTypes.INTEGER, allowNull: false },
      brand_id: { type: DataTypes.INTEGER, allowNull: false },

      // HSN → GST auto-filled in controller from hsn_gst_map
      hsn_code: { type: DataTypes.CHAR(6), allowNull: false, validate: { len: [6, 6] } },
      gst_rate: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
    },
    {
      sequelize,
      modelName: 'Product',
      tableName: 'products',
      freezeTableName: true,
      timestamps: true,
      indexes: [
        { fields: ['brand_id'], name: 'idx_products_brand' },
        { fields: ['department_id'], name: 'idx_products_department' },
        { fields: ['category_id'], name: 'idx_products_category' },
        { fields: ['name', 'brand_id', 'category_id'], name: 'idx_products_dup_soft' },
      ],
    }
  );

  return Product;
};