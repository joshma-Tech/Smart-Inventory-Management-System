'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Location extends Model {
    static associate(models) {
      Location.hasMany(models.Location, { as: 'children', foreignKey: 'parent_id' });
      Location.belongsTo(models.Location, { as: 'parent', foreignKey: 'parent_id' });
    }
  }

  Location.init(
    {
      parent_id:   { type: DataTypes.BIGINT, allowNull: true },
      type:        { type: DataTypes.ENUM('FLOOR','ZONE','RACK','SHELF'), allowNull: false },
      name:        { type: DataTypes.STRING(128), allowNull: false },
      path:        { type: DataTypes.STRING(255), allowNull: false, defaultValue: '/' },
      depth:       { type: DataTypes.TINYINT, allowNull: false, defaultValue: 0 }, // 0=FLOOR,1=ZONE,2=RACK,3=SHELF
      full_code:   { type: DataTypes.STRING(128), allowNull: false },
      barcode:     { type: DataTypes.STRING(64) },
      external_id: { type: DataTypes.STRING(64) },
      is_active:   { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true }
    },
    {
      sequelize,
      modelName: 'Location',
      tableName: 'Locations',
      timestamps: true
    }
  );

  return Location;
};