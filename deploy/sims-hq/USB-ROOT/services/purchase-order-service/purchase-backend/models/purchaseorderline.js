'use strict';
module.exports = (sequelize, DataTypes) => {
  const PurchaseOrderLine = sequelize.define('PurchaseOrderLine', {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    po_id: { type: DataTypes.BIGINT, allowNull: false },
    line_no: { type: DataTypes.INTEGER, allowNull: false },

    product_id: { type: DataTypes.BIGINT, allowNull: true },
    product_sku: { type: DataTypes.STRING(64), allowNull: true },
    product_name: { type: DataTypes.STRING(255), allowNull: false },

    hsn: { type: DataTypes.STRING(16), allowNull: true },
    uom_id: { type: DataTypes.BIGINT, allowNull: true },

    qty: { type: DataTypes.DECIMAL(14,3), allowNull: false, defaultValue: 0 },
    unit_price: { type: DataTypes.DECIMAL(14,4), allowNull: false, defaultValue: 0 },

    discount_type: {
      type: DataTypes.ENUM('NONE', 'PERCENT', 'AMOUNT'),
      allowNull: false,
      defaultValue: 'NONE',
    },
    discount_value: { type: DataTypes.DECIMAL(14,4), allowNull: false, defaultValue: 0 },

    tax_pct: { type: DataTypes.DECIMAL(5,2), allowNull: false, defaultValue: 0 },
  }, {
    tableName: 'purchase_order_lines',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['po_id'] },
      { fields: ['po_id', 'line_no'], unique: true },
    ],
  });

  PurchaseOrderLine.associate = (models) => {
    PurchaseOrderLine.belongsTo(models.PurchaseOrder, {
      foreignKey: 'po_id',
      as: 'po',
    });
  };

  return PurchaseOrderLine;
};