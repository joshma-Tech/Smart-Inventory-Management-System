'use strict';
module.exports = (sequelize, DataTypes) => {
  const PurchaseOrder = sequelize.define('PurchaseOrder', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },

    code: { type: DataTypes.STRING(30), allowNull: true, unique: true }, // set on confirm

    status: {
      type: DataTypes.ENUM('draft', 'confirmed', 'cancelled', 'expired'),
      allowNull: false,
      defaultValue: 'draft',
    },

    supplier_id: { type: DataTypes.BIGINT, allowNull: false },
    supplier_name: { type: DataTypes.STRING(200), allowNull: true },

    supplier_gst_type_snapshot: {
      type: DataTypes.ENUM('registered', 'composition', 'unregistered', 'unknown'),
      allowNull: true,
    },

    bill_from_address: { type: DataTypes.TEXT, allowNull: true },

    ship_to_name: { type: DataTypes.STRING(200), allowNull: true },
    ship_to_address: { type: DataTypes.TEXT, allowNull: true },

    required_by_date: { type: DataTypes.DATEONLY, allowNull: true },
    valid_till: { type: DataTypes.DATEONLY, allowNull: true },

    currency: { type: DataTypes.STRING(10), allowNull: false, defaultValue: 'INR' },
    payment_terms: { type: DataTypes.TEXT, allowNull: true },

    notes_internal: { type: DataTypes.TEXT, allowNull: true },
    notes_vendor: { type: DataTypes.TEXT, allowNull: true },

    subtotal: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    discount_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    charges_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    tax_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
    grand_total: { type: DataTypes.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

    qc_mode: {
      type: DataTypes.ENUM('none', 'header', 'per_line'),
      allowNull: false,
      defaultValue: 'none',
    },

    created_by: { type: DataTypes.BIGINT, allowNull: false },
    approved_by: { type: DataTypes.BIGINT, allowNull: true },
    cancelled_by: { type: DataTypes.BIGINT, allowNull: true },

    confirmed_at: { type: DataTypes.DATE, allowNull: true },
    cancelled_at: { type: DataTypes.DATE, allowNull: true },
    expired_at: { type: DataTypes.DATE, allowNull: true },
  }, {
    tableName: 'purchase_orders',
    underscored: true,
    timestamps: true, // created_at / updated_at
    indexes: [
      { fields: ['supplier_id', 'status', 'created_at'] },
      { fields: ['status', 'valid_till'] },
      { fields: ['created_at'] },
    ],
  });

  PurchaseOrder.associate = function(models) {
    PurchaseOrder.hasMany(models.PurchaseOrderLine, {
      foreignKey: 'po_id',
      as: 'lines',
      onDelete: 'CASCADE',
    });
    PurchaseOrder.hasMany(models.PurchaseOrderCharge, {
      foreignKey: 'po_id',
      as: 'charges',
      onDelete: 'CASCADE',
    });
    PurchaseOrder.hasMany(models.PurchaseOrderAttachment, {
      foreignKey: 'po_id',
      as: 'attachments',
      onDelete: 'CASCADE',
    });
    PurchaseOrder.hasMany(models.PurchaseOrderQc, {
      foreignKey: 'po_id',
      as: 'qc_links',
      onDelete: 'CASCADE',
    });
    PurchaseOrder.hasMany(models.PurchaseOrderAudit, {
      foreignKey: 'po_id',
      as: 'audits',
      onDelete: 'CASCADE',
    });
  };

  return PurchaseOrder;
};