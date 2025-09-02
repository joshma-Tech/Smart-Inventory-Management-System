'use strict';
module.exports = (sequelize, DataTypes) => {
  const PurchaseOrderAudit = sequelize.define('PurchaseOrderAudit', {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    po_id: { type: DataTypes.BIGINT, allowNull: false },
    action: { type: DataTypes.STRING(40), allowNull: false }, // e.g. CREATE, UPDATE, STATUS_CONFIRMED
    actor_id: { type: DataTypes.BIGINT, allowNull: true },
    ip: { type: DataTypes.STRING(64), allowNull: true },
    old_value: { type: DataTypes.JSON, allowNull: true },
    new_value: { type: DataTypes.JSON, allowNull: true },
  }, {
    tableName: 'purchase_order_audit',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['po_id', 'created_at'] },
      { fields: ['action'] },
    ],
  });

  PurchaseOrderAudit.associate = (models) => {
    PurchaseOrderAudit.belongsTo(models.PurchaseOrder, {
      foreignKey: 'po_id',
      as: 'po',
    });
  };

  return PurchaseOrderAudit;
};