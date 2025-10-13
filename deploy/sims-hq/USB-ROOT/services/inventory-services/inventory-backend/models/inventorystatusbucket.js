'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class InventoryStatusBucket extends Model {
    static associate(models) {
      if (models.Location) {
        InventoryStatusBucket.belongsTo(models.Location, {
          foreignKey: 'location_id',
          as: 'location',
        });
      }
    }
  }

  InventoryStatusBucket.init(
    {
      product_id: { type: DataTypes.BIGINT, allowNull: false },
      variant_id: { type: DataTypes.BIGINT, allowNull: true },
      location_id: { type: DataTypes.BIGINT, allowNull: false },
      bucket_code: {
        type: DataTypes.ENUM('NORMAL', 'DAMAGED', 'REJECTED', 'DEAD', 'OTHER'),
        allowNull: false,
      },
      qty_nos: { type: DataTypes.DECIMAL(18, 3), allowNull: false, defaultValue: 0 },
    },
    {
      sequelize,
      modelName: 'InventoryStatusBucket',
      tableName: 'InventoryStatusBuckets',
      indexes: [
        { name: 'idx_inv_status_bucket_pv', fields: ['product_id', 'variant_id'] },
        { name: 'idx_inv_status_bucket_loc', fields: ['location_id'] },
        { name: 'idx_inv_status_bucket_code', fields: ['bucket_code'] },
      ],
    }
  );

  return InventoryStatusBucket;
};