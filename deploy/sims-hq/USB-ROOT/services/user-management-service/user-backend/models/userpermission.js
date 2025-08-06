'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class UserPermission extends Model {
    static associate(models) {
      // 🔗 Each UserPermission belongs to a User
      UserPermission.belongsTo(models.User, {
        foreignKey: 'userId',
        as: 'user'
      });

      // 🔗 Each UserPermission belongs to a Permission
      UserPermission.belongsTo(models.Permission, {
        foreignKey: 'permissionId',
        as: 'permission'
      });
    }
  }

  UserPermission.init({
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false
    },
    permissionId: {
      type: DataTypes.INTEGER,
      allowNull: false
    }
  }, {
    sequelize,
    modelName: 'UserPermission',
  });

  return UserPermission;
};