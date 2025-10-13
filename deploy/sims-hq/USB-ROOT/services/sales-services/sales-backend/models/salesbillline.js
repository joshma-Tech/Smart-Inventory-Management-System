// models/salesbillline.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class SalesBillLine extends Model {
    static associate(models) {
      SalesBillLine.belongsTo(models.SalesBill, { foreignKey: 'bill_id', as: 'bill' });
    }
  }

  SalesBillLine.init(
    {
      bill_id: { type: DataTypes.BIGINT, allowNull: false },
      line_no: { type: DataTypes.INTEGER, allowNull: false },

      product_id: DataTypes.BIGINT,
      variant_id: DataTypes.BIGINT,
      product_sku: DataTypes.STRING(64),
      product_name: { type: DataTypes.STRING(255), allowNull: false },
      brand_id: DataTypes.BIGINT,
      hsn: DataTypes.STRING(16),
      gst_rate: { type: DataTypes.DECIMAL(5,2), allowNull: false, defaultValue: 0 },
      color: DataTypes.STRING(60),
      image_url: DataTypes.STRING(500),
      extra_description: DataTypes.TEXT,

      sell_uom_id: DataTypes.BIGINT,

      qty: { type: DataTypes.DECIMAL(14,3), allowNull: false, defaultValue: 0 },
      unit_price: { type: DataTypes.DECIMAL(14,4), allowNull: false, defaultValue: 0 },
      discount_type: {
        type: DataTypes.ENUM('NONE','PERCENT','AMOUNT'),
        allowNull: false,
        defaultValue: 'NONE',
      },
      discount_value: { type: DataTypes.DECIMAL(14,4), allowNull: false, defaultValue: 0 },
      chosen_mrp: DataTypes.DECIMAL(14,2),

      line_subtotal: { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      line_tax:      { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      line_total:    { type: DataTypes.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
    },
    {
      sequelize,
      modelName: 'SalesBillLine',
      tableName: 'sales_bill_lines',
      underscored: true,   // created_at / updated_at
      timestamps: true,
      indexes: [
        { fields: ['bill_id'], name: 'ix_sbl_bill_id' },
        { unique: true, fields: ['bill_id','line_no'], name: 'uq_sbl_bill_line' },
      ],
    }
  );

  return SalesBillLine;
};