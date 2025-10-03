'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class InventoryRule extends Model {
    static associate(_models) {
      // No cross-service associations; keep IDs only.
    }
  }

  InventoryRule.init(
    {
      product_id: {
        type: DataTypes.BIGINT,
        allowNull: false,
      },
      variant_id: {
        type: DataTypes.BIGINT,
        allowNull: true, // null = rule applies to the product (all variants) in your UI logic
      },

      min_stock_qty: {
        type: DataTypes.DECIMAL(18, 3),
        allowNull: true,
        validate: { min: 0 },
      },
      max_stock_qty: {
        type: DataTypes.DECIMAL(18, 3),
        allowNull: true,
        validate: { min: 0 },
      },

      dead_stock_days: {
        type: DataTypes.INTEGER,
        allowNull: true, // null/0 means "no dead-stock clock"
        validate: { min: 0 },
      },

      active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },

      note: {
        type: DataTypes.STRING(512),
        allowNull: true,
      },

      created_by: { type: DataTypes.BIGINT, allowNull: true },
      updated_by: { type: DataTypes.BIGINT, allowNull: true },
    },
    {
      sequelize,
      modelName: 'InventoryRule',
      tableName: 'InventoryRules',
      // You can also mirror indexes here, but DDL belongs in the migration below.
    }
  );

  return InventoryRule;
};