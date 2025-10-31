'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Product extends Model {
    static associate(models) {
      // ── FK refs (local tables) ───────────────────────────
      Product.belongsTo(models.Department, { foreignKey: 'department_id', as: 'department' });
      Product.belongsTo(models.Category,   { foreignKey: 'category_id',   as: 'category'   });
      Product.belongsTo(models.Brand,      { foreignKey: 'brand_id',      as: 'brand'      });

      // ── Children (already used by controllers) ───────────
      Product.hasMany(models.ProductVariant,      { foreignKey: 'product_id', as: 'variants'      });
      Product.hasMany(models.ProductUom,          { foreignKey: 'product_id', as: 'uoms'          });
      Product.hasMany(models.Pricebook,           { foreignKey: 'product_id', as: 'pricebook'     });
      Product.hasMany(models.ProductSupplierLink, { foreignKey: 'product_id', as: 'supplierLinks' });
    }
  }

  Product.init(
    {
      // server generates if null (e.g., EAN13)
      barcode: {
        type: DataTypes.STRING(64),
        allowNull: true,
        unique: true,
        validate: { len: [1, 64] },
      },

      name: { type: DataTypes.STRING(255), allowNull: false },
      shortcut_code: { type: DataTypes.STRING(64), allowNull: true, unique: true },

      // FK ids to local meta tables
      department_id: { type: DataTypes.INTEGER, allowNull: false },
      category_id:   { type: DataTypes.INTEGER, allowNull: false },
      brand_id:      { type: DataTypes.INTEGER, allowNull: false },

      // HSN → GST (controller fills gst_rate from hsn_gst_map)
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
        { fields: ['barcode'], name: 'idx_products_barcode' },
      ],
    }
  );

  




  return Product;
};