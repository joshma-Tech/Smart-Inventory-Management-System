'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class PutawayBatch extends Model {
    static associate(models) {
      // One batch -> many splits
      if (models.PutawaySplit) {
        PutawayBatch.hasMany(models.PutawaySplit, {
          foreignKey: 'batch_id',
          as: 'splits',
        });
      }
    }
  }

  PutawayBatch.init(
    {
      source_type: { type: DataTypes.ENUM('OPENING', 'GRN'), allowNull: false },
      source_id: { type: DataTypes.BIGINT, allowNull: true },

      product_id: { type: DataTypes.BIGINT, allowNull: false },
      variant_id: { type: DataTypes.BIGINT, allowNull: true },

      uom_original: {
        type: DataTypes.ENUM('NOS', 'KGS', 'DOZ'),
        allowNull: false,
        defaultValue: 'NOS',
      },
      qty_original: { type: DataTypes.DECIMAL(18, 3), allowNull: false },

      avg_piece_weight_kg: { type: DataTypes.DECIMAL(18, 3), allowNull: true },
      qty_estimated_nos: { type: DataTypes.DECIMAL(18, 3), allowNull: true },

      qty_confirmed_nos: { type: DataTypes.DECIMAL(18, 3), allowNull: false },

      status: {
        type: DataTypes.ENUM('DRAFT', 'COMMITTED', 'CANCELLED'),
        allowNull: false,
        defaultValue: 'DRAFT',
      },

      note: { type: DataTypes.STRING(512), allowNull: true },
      user_id: { type: DataTypes.BIGINT, allowNull: true },
      idempotency_key: { type: DataTypes.STRING(100), allowNull: true },

      committed_at: { type: DataTypes.DATE, allowNull: true, field: 'committed_at' },
    },
    {
      sequelize,
      modelName: 'PutawayBatch',
      tableName: 'PutawayBatches',
      indexes: [
        { name: 'idx_putaway_source', fields: ['source_type', 'source_id'] },
        { name: 'idx_putaway_product_variant', fields: ['product_id', 'variant_id'] },
        { name: 'uq_putaway_idempotency_key', unique: true, fields: ['idempotency_key'] },
      ],
    }
  );

  return PutawayBatch;
};