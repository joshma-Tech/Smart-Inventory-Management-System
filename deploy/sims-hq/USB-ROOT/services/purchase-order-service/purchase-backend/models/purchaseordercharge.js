'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PurchaseOrderCharge extends Model {
    static associate(models) {
      // Each charge belongs to one PO
      PurchaseOrderCharge.belongsTo(models.PurchaseOrder, {
        foreignKey: 'po_id',
        as: 'po',
      });
    }
  }

  PurchaseOrderCharge.init(
    {
      // FK → purchase_orders.id
      po_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        comment: 'Parent PO id',
      },

      // e.g., "Transport", "Packing"
      label: {
        type: DataTypes.STRING(120),
        allowNull: false,
        comment: 'Charge label shown on bill',
      },

      // User-entered number (may be tax-inclusive or exclusive)
      amount: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'Entered amount (raw)',
      },

      // GST slab: 0, 5, 12, 18, 28...
      gst_rate: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'GST % for this charge',
      },

      // If true, `amount` already includes GST; server back-solves taxable/tax
      tax_inclusive: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        comment: 'Amount includes tax?',
      },

      // Computed base (pre-tax)
      taxable_amount: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'Computed taxable base',
      },

      // Computed GST amount
      tax_amount: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'Computed GST on this charge',
      },

      // Base + tax (final line total for this charge)
      total_amount: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'taxable_amount + tax_amount',
      },

      // Display ordering
      sort_order: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 1,
        comment: 'UI sort order',
      },
    },
    {
      sequelize,
      modelName: 'PurchaseOrderCharge',
      tableName: 'purchase_order_charges',
      underscored: true, // created_at / updated_at
      timestamps: true,
      indexes: [
        { fields: ['po_id', 'sort_order'] },
        { fields: ['po_id'] },
      ],
      comment: 'Additional charges for a PO (transport, packing, etc.)',
    }
  );

  return PurchaseOrderCharge;
};