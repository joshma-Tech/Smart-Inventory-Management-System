'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class InventoryBalance extends Model {
    static associate(models) {
      if (models.Location) {
        InventoryBalance.belongsTo(models.Location, {
          foreignKey: 'location_id',
          as: 'location',
        });
      }
    }
  }

  InventoryBalance.init(
    {
      product_id: { type: DataTypes.BIGINT, allowNull: false },
      variant_id: { type: DataTypes.BIGINT, allowNull: true },
      location_id: { type: DataTypes.BIGINT, allowNull: false },

      on_hand_nos: { type: DataTypes.DECIMAL(18, 3), allowNull: false, defaultValue: 0 },
      offhand_nos: { type: DataTypes.DECIMAL(18, 3), allowNull: false, defaultValue: 0 },

      last_movement_at: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: 'InventoryBalance',
      tableName: 'InventoryBalances',
      indexes: [
        { name: 'uq_invbal_prod_var_loc', unique: true, fields: ['product_id', 'variant_id', 'location_id'] },
        { name: 'idx_invbal_prod_var', fields: ['product_id', 'variant_id'] },
        { name: 'idx_invbal_loc', fields: ['location_id'] },
      ],
    }
  );

  return InventoryBalance;
};