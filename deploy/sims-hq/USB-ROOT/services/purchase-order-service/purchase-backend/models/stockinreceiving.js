'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class StockInReceiving extends Model {
    static associate(models) {
      // StockInReceiving.belongsTo(models.GrnLine, { foreignKey: 'grn_line_id' });
      // StockInReceiving.belongsTo(models.Product, { foreignKey: 'item_id' });
      // StockInReceiving.belongsTo(models.ReceivingPoint, { foreignKey: 'location_area_id' });
    }
  }

  StockInReceiving.init(
    {
      id: {
        type: DataTypes.BIGINT.UNSIGNED,
        primaryKey: true,
        autoIncrement: true,
      },
      org_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true, // set NOT NULL if enforcing tenancy
      },
      grn_line_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      item_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: false,
      },
      accepted_qty: {
        type: DataTypes.DECIMAL(14, 3),
        allowNull: false,
      },
      location_area_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true,
      },
      rack_no: {
        type: DataTypes.STRING(40),
        allowNull: true,
      },
      position_no: {
        type: DataTypes.STRING(40),
        allowNull: true,
      },
      status: {
        type: DataTypes.ENUM('In Receiving', 'Blocked', 'Damaged', 'Moved'),
        allowNull: false,
        defaultValue: 'In Receiving',
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'StockInReceiving',
      tableName: 'stock_in_receiving',
      underscored: true,
      timestamps: true,
      indexes: [
        { fields: ['item_id', 'status'], name: 'idx_sir_item_status' },
        { fields: ['location_area_id'], name: 'idx_sir_location_area' },
        { fields: ['grn_line_id'], name: 'idx_sir_grn_line' },
      ],
    }
  );

  return StockInReceiving;
};