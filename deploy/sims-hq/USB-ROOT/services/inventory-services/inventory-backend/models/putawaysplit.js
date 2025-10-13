'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PutawaySplit extends Model {
    static associate(models) {
      // Batch header
      if (models.PutawayBatch) {
        PutawaySplit.belongsTo(models.PutawayBatch, {
          foreignKey: 'batch_id',
          as: 'batch',
        });
      }
      // Destination location
      if (models.Location) {
        PutawaySplit.belongsTo(models.Location, {
          foreignKey: 'to_location_id',
          as: 'toLocation',
        });
      }
    }
  }

  PutawaySplit.init(
    {
      batch_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
      },
      to_location_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
      },
      qty_nos: {
        type: DataTypes.DECIMAL(18, 3),
        allowNull: false,
        validate: { min: 0 },
      },
      status_flag: {
        type: DataTypes.ENUM('NORMAL', 'DAMAGED', 'REJECTED'),
        allowNull: false,
        defaultValue: 'NORMAL',
      },
      note: {
        type: DataTypes.STRING(512),
        allowNull: true,
      },
    },
    {
      sequelize,
      modelName: 'PutawaySplit',
      tableName: 'PutawaySplits',
      indexes: [
        { name: 'idx_putawaysplits_batch', fields: ['batch_id'] },
        { name: 'idx_putawaysplits_location', fields: ['to_location_id'] },
      ],
    }
  );

  return PutawaySplit;
};