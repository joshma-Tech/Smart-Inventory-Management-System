'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class InventoryDeadstockRollup extends Model {
    static associate(_models) {}
  }

  InventoryDeadstockRollup.init({
    product_id:         { type: DataTypes.BIGINT, allowNull: false },
    // 0 means "no variant" for unique-key upsert convenience
    variant_id:         { type: DataTypes.BIGINT, allowNull: false, defaultValue: 0 },
    last_in_at_normal:  { type: DataTypes.DATE, allowNull: true },
    last_out_at_normal: { type: DataTypes.DATE, allowNull: true },
  }, {
    sequelize,
    modelName: 'InventoryDeadstockRollup',
    tableName: 'InventoryDeadstockRollups',
    indexes: [
      { unique: true, fields: ['product_id', 'variant_id'], name: 'uq_deadstock_pv' },
      { fields: ['product_id', 'variant_id'], name: 'idx_deadstock_pv' },
    ],
  });

  return InventoryDeadstockRollup;
};