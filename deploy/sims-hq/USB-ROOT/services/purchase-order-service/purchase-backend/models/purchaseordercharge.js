'use strict';
module.exports = (sequelize, DataTypes) => {
  const PurchaseOrderCharge = sequelize.define('PurchaseOrderCharge', {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    po_id: { type: DataTypes.BIGINT, allowNull: false },
    name: { type: DataTypes.STRING(80), allowNull: false },
    charge_type: {
      type: DataTypes.ENUM('FLAT', 'PERCENT'),
      allowNull: false,
      defaultValue: 'FLAT',
    },
    value: { type: DataTypes.DECIMAL(14,4), allowNull: false, defaultValue: 0 },
    tax_pct: { type: DataTypes.DECIMAL(5,2), allowNull: false, defaultValue: 0 },
  }, {
    tableName: 'purchase_order_charges',
    underscored: true,
    timestamps: true,
    indexes: [{ fields: ['po_id'] }],
  });

  PurchaseOrderCharge.associate = (models) => {
    PurchaseOrderCharge.belongsTo(models.PurchaseOrder, {
      foreignKey: 'po_id',
      as: 'po',
    });
  };

  return PurchaseOrderCharge;
};