'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PurchaseOrderAttachment extends Model {
    static associate(models) {
      PurchaseOrderAttachment.belongsTo(models.PurchaseOrder, {
        foreignKey: 'po_id',
        as: 'po',
      });
    }
  }

  PurchaseOrderAttachment.init(
    {
      // id: BIGINT PK AI (auto by Sequelize)
      po_id: { type: DataTypes.BIGINT, allowNull: false },

      // free text
      note: { type: DataTypes.TEXT, allowNull: true },
      terms_and_conditions: { type: DataTypes.TEXT, allowNull: true },

      // logistics
      transporter_name: { type: DataTypes.STRING(160), allowNull: true },
      lr_number: { type: DataTypes.STRING(60), allowNull: true },
      vehicle_number: { type: DataTypes.STRING(32), allowNull: true },
      eway_bill_no: { type: DataTypes.STRING(64), allowNull: true },

      // file link (image/pdf)
      attachment_url: { type: DataTypes.TEXT, allowNull: true },
    },
    {
      sequelize,
      modelName: 'PurchaseOrderAttachment',
      tableName: 'purchase_order_attachments',
      underscored: true,            // created_at / updated_at
      timestamps: true,             // handled in migration for NOW defaults
      indexes: [{ fields: ['po_id', 'created_at'] }],
    }
  );

  return PurchaseOrderAttachment;
};