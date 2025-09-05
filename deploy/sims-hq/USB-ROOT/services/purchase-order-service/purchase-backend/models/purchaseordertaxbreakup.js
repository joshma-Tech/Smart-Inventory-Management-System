'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PurchaseOrderTaxBreakup extends Model {
    static associate(models) {
      // FK → purchase_orders.id
      PurchaseOrderTaxBreakup.belongsTo(models.PurchaseOrder, {
        foreignKey: 'po_id',
        as: 'po',
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      });
    }
  }

  PurchaseOrderTaxBreakup.init(
    {
      // FK → purchase_orders.id
      po_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        references: { model: 'purchase_orders', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
        comment: 'Purchase Order ID',
      },

      // GST slab (e.g., 0, 5, 12, 18, 28)
      rate: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
        comment: 'GST rate (%)',
      },

      // Split by regime (intra: CGST/SGST, inter: IGST)
      component: {
        type: DataTypes.ENUM('CGST', 'SGST', 'IGST'),
        allowNull: false,
      },

      // Base for this slab coming from lines/charges
      taxable_amount: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
      },

      // Tax for this slab+component
      tax_amount: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
      },

      // Origin of this row (item line or extra charge)
      source: {
        type: DataTypes.ENUM('LINE', 'CHARGE'),
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'PurchaseOrderTaxBreakup',
      tableName: 'purchase_order_tax_breakup',
      underscored: true,
      timestamps: true,
      indexes: [
        { fields: ['po_id'] },
        { fields: ['po_id', 'rate', 'component'] },
      ],
    }
  );

  return PurchaseOrderTaxBreakup;
};