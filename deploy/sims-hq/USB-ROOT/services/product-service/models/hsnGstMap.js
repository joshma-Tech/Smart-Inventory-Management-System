'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class HsnGstMap extends Model {
    static associate(_models) {}
  }

  HsnGstMap.init(
    {
      id: { type: DataTypes.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },

      hsn_code: { type: DataTypes.CHAR(6), allowNull: false },
      gst_rate: { type: DataTypes.DECIMAL(5, 2), allowNull: false },
      description: { type: DataTypes.STRING(255), allowNull: true },

      effective_from: { type: DataTypes.DATEONLY, allowNull: false },
      effective_to:   { type: DataTypes.DATEONLY, allowNull: true },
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