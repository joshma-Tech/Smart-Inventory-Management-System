'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PurchaseOrderLine extends Model {
    static associate(models) {
      // Each line belongs to one Purchase Order
      PurchaseOrderLine.belongsTo(models.PurchaseOrder, {
        foreignKey: 'po_id',
        as: 'po',
      });
    }
  }

  PurchaseOrderLine.init(
    {
      // --- Identity / grouping ---
      po_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
        comment: 'FK → purchase_orders.id',
      },
      line_no: {
        type: DataTypes.INTEGER,
        allowNull: false,
        comment: '1-based row number within a PO; unique with (po_id, line_no)',
      },

      // --- Product snapshot (stored as it was at PO time) ---
      product_id: {
        type: DataTypes.BIGINT,
        allowNull: true,
        comment: 'Optional link to products.id',
      },
      variant_id: {
        type: DataTypes.BIGINT,
        allowNull: true,
        comment: 'Optional link to product_variants.id',
      },
      product_sku: {
        type: DataTypes.STRING(64),
        allowNull: true,
        comment: 'Barcode/SKU shown in UI',
      },
      product_name: {
        type: DataTypes.STRING(255),
        allowNull: false,
        comment: 'Snapshot name printed on PO',
      },
      brand_id: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },
      hsn: {
        type: DataTypes.STRING(16),
        allowNull: true,
        comment: 'HSN/SAC code',
      },
      tax_pct: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'GST rate % (e.g., 0, 5, 12, 18, 28)',
      },
      color: {
        type: DataTypes.STRING(60),
        allowNull: true,
      },
      image_url: {
        type: DataTypes.STRING(500),
        allowNull: true,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: true,
      },

      // --- UOM ---
      sell_uom_id: {
        type: DataTypes.BIGINT,
        allowNull: true,
      },

      // --- Pricing inputs ---
      qty: {
        type: DataTypes.DECIMAL(14, 3),
        allowNull: false,
        defaultValue: 0,
        comment: 'Ordered quantity',
      },
      unit_price: {
        type: DataTypes.DECIMAL(14, 4),
        allowNull: false,
        defaultValue: 0,
        comment: 'Item price per UOM before discount',
      },
      discount_type: {
        type: DataTypes.ENUM('NONE', 'PERCENT', 'AMOUNT'),
        allowNull: false,
        defaultValue: 'NONE',
        comment: 'How discount_value is interpreted',
      },
      discount_value: {
        type: DataTypes.DECIMAL(14, 4),
        allowNull: false,
        defaultValue: 0,
        comment: 'If PERCENT → %, if AMOUNT → per-unit amount, else 0',
      },

      // --- Computed & stored (server maintains) ---
      line_subtotal: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'qty × (unit price after per-unit discount)',
      },
      line_tax: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'line_subtotal × tax_pct%',
      },
      line_total: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'line_subtotal + line_tax',
      },
    },
    {
      sequelize,
      modelName: 'PurchaseOrderLine',
      tableName: 'purchase_order_lines',
      underscored: true, // created_at/updated_at
      timestamps: true,
      indexes: [
        { fields: ['po_id'] },
        { unique: true, fields: ['po_id', 'line_no'] },
      ],
    }
  );

  return PurchaseOrderLine;
};