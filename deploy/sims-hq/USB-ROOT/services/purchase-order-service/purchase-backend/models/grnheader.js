'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class GrnHeader extends Model {
    static associate(models) {
   GrnHeader.belongsTo(models.PurchaseOrder, { as: 'po', foreignKey: 'po_id' });
   GrnHeader.belongsTo(models.ReceivingPoint, { as: 'receiving_area', foreignKey: 'receiving_area_id' });
   GrnHeader.belongsTo(models.ReceivingPoint, { as: 'dock_gate', foreignKey: 'dock_gate_id' });
   GrnHeader.hasMany(models.GrnLine, { as: 'lines', foreignKey: 'grn_id' });
    }
  }

  GrnHeader.init(
    {
      id: {
        type: DataTypes.BIGINT.UNSIGNED,
        primaryKey: true,
        autoIncrement: true,
      },
      org_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true, // set false if org is mandatory
      },
      po_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      supplier_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      supplier_name: {
        type: DataTypes.STRING(160),
        allowNull: false,
      },
      supplier_bill_address: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('Scheduled', 'In-Progress', 'Received', 'Cancelled'),
        allowNull: false,
        defaultValue: 'Scheduled',
      },
      started_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      received_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      receiver_name: {
  type: DataTypes.STRING(160),
  allowNull: true,
},
      receiving_area_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      dock_gate_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      invoice_no: {
        type: DataTypes.STRING(80),
        allowNull: true,
      },
      invoice_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      invoice_amount: {
        type: DataTypes.DECIMAL(14, 2),
        allowNull: true,
      },
      delivery_note_no: {
        type: DataTypes.STRING(80),
        allowNull: true,
      },
      eway_bill_no: {
        type: DataTypes.STRING(80),
        allowNull: true,
      },
      docs_complete: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
      },
      vehicle_no: {
        type: DataTypes.STRING(40),
        allowNull: true,
      },
      transporter_name: {
        type: DataTypes.STRING(120),
        allowNull: true,
      },
      driver_contact: {
        type: DataTypes.STRING(40),
        allowNull: true,
      },
      seal_intact: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      attachments: {
        type: DataTypes.JSON, // array of file refs/objects
        allowNull: true,
      },
      /* photos specifically taken when seal is NOT intact
      seal_photos: {
        type: DataTypes.JSON, // array of file keys like attachments
        allowNull: true,
      },
    */
    
    },
    {
      sequelize,
      modelName: 'GrnHeader',
      tableName: 'grn_headers',
      underscored: true,
      timestamps: true,
      indexes: [
        { fields: ['org_id', 'status', 'received_at'], name: 'idx_grn_org_status_received' },
        { fields: ['po_id'], name: 'idx_grn_po_id' },
        { fields: ['supplier_id'], name: 'idx_grn_supplier_id' },
        { fields: ['receiving_area_id'], name: 'idx_grn_receiving_area' },
        { fields: ['dock_gate_id'], name: 'idx_grn_dock_gate' },
        { fields: ['invoice_no'], name: 'idx_grn_invoice_no' },
      ],
    }
  );

  return GrnHeader;
};