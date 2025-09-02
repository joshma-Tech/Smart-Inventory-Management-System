'use strict';
module.exports = (sequelize, DataTypes) => {
  const PurchaseOrderQc = sequelize.define('PurchaseOrderQc', {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    po_id: { type: DataTypes.BIGINT, allowNull: false },
    po_item_id: { type: DataTypes.BIGINT, allowNull: true }, // null = header-level
    template_id: { type: DataTypes.BIGINT, allowNull: false },
    scope: {
      type: DataTypes.ENUM('HEADER', 'LINE'),
      allowNull: false,
      defaultValue: 'HEADER',
    },
  }, {
    tableName: 'purchase_order_qc',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['po_id'] },
      { fields: ['po_id', 'po_item_id'] },
      { fields: ['po_id', 'scope'] },
      { fields: ['template_id'] },
    ],
  });

  PurchaseOrderQc.associate = (models) => {
    PurchaseOrderQc.belongsTo(models.PurchaseOrder, { foreignKey: 'po_id', as: 'po' });
    PurchaseOrderQc.belongsTo(models.PurchaseOrderLine, { foreignKey: 'po_item_id', as: 'line' });
    // QcTemplate lives in the same service per your controllers
    if (models.QcTemplate) {
      PurchaseOrderQc.belongsTo(models.QcTemplate, { foreignKey: 'template_id', as: 'template' });
    }
  };

  return PurchaseOrderQc;
};