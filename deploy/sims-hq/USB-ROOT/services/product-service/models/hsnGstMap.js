'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class HsnGstMap extends Model {
    static associate(_models) {}
  }

  HsnGstMap.init(
    {
      hsn_code: { type: DataTypes.CHAR(6), allowNull: false, primaryKey: true },
      gst_rate: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
      description: { type: DataTypes.STRING(255), allowNull: true }, // NEW
    },
    {
      sequelize,
      modelName: 'HsnGstMap',
      tableName: 'hsn_gst_map',
      timestamps: true,
      freezeTableName: true,
    }
  );

  return HsnGstMap;
};