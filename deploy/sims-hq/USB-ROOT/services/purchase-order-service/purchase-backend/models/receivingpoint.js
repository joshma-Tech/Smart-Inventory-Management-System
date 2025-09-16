'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ReceivingPoint extends Model {
    static associate(models) {
      // ReceivingPoint.belongsTo(models.Org, { foreignKey: 'org_id' }); // (optional) if you have orgs table/model
      // ReceivingPoint.hasMany(models.GrnHeader, { foreignKey: 'receiving_area_id' });
    }
  }

  ReceivingPoint.init(
    {
      id: {
        type: DataTypes.BIGINT.UNSIGNED,
        primaryKey: true,
        autoIncrement: true,
      },
      org_id: {
        type: DataTypes.BIGINT.UNSIGNED,
        allowNull: true, // set to false if org is mandatory
      },
      name: {
        type: DataTypes.STRING(120),
        allowNull: false,
      },
      type: {
        type: DataTypes.ENUM('dock', 'gate', 'area', 'other'),
        allowNull: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },
    },
    {
      sequelize,
      modelName: 'ReceivingPoint',
      tableName: 'receiving_points',
      underscored: true,          // created_at / updated_at
      timestamps: true,
      indexes: [
        { unique: true, fields: ['org_id', 'name'] },
        { fields: ['org_id', 'is_active'] },
      ],
    }
  );

  return ReceivingPoint;
};