'use strict';
module.exports = (sequelize, DataTypes) => {
  const PurchaseOrderAttachment = sequelize.define('PurchaseOrderAttachment', {
    id: { type: DataTypes.BIGINT, autoIncrement: true, primaryKey: true },
    po_id: { type: DataTypes.BIGINT, allowNull: false },
    kind: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'other' }, // e.g. quote/spec/terms/image/other
    file_url: { type: DataTypes.TEXT, allowNull: false },
    caption: { type: DataTypes.STRING(255), allowNull: true },
    uploaded_by: { type: DataTypes.BIGINT, allowNull: true },
  }, {
    tableName: 'purchase_order_attachments',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['po_id', 'created_at'] },
    ],
  });

  PurchaseOrderAttachment.associate = (models) => {
    PurchaseOrderAttachment.belongsTo(models.PurchaseOrder, {
      foreignKey: 'po_id',
      as: 'po',
    });
  };

  return PurchaseOrderAttachment;
};