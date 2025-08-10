'use strict';
const {
  Model
} = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Designation extends Model {
    /**
     * Helper method for defining associations.
     */
    static associate(models) {
      this.belongsToMany(models.Permission, {
        through: models.DesignationPermission,
        foreignKey: 'designationId',
        otherKey: 'permissionId'
      });

      this.hasMany(models.User, {
        foreignKey: 'designationId'
      });
    }
  }

  Designation.init({
    id: {
      type: DataTypes.INTEGER,
      autoIncrement: true,
      primaryKey: true
    },
    name: {
      type: DataTypes.STRING,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'Designation',
    tableName: 'Designations'
  });

  return Designation;
};