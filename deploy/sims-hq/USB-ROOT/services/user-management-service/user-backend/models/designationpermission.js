'use strict';
const {
  Model
} = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class DesignationPermission extends Model {
    static associate(models) {
      // No direct associations needed since this is a junction table
    }
  }
  DesignationPermission.init({
    designationId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    permissionId: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'DesignationPermission',
    timestamps: true
  });

  return DesignationPermission;
};