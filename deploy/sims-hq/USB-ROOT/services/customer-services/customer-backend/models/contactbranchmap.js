'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class ContactBranchMap extends Model {
    static associate(models) {
      this.belongsTo(models.Contact, {
        foreignKey: 'contact_id',
        as: 'contact',
      });
      this.belongsTo(models.CustomerBranch, {
        foreignKey: 'branch_id',
        as: 'branch',
      });
    }
  }

  ContactBranchMap.init(
    {
      contact_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, primaryKey: true },
      branch_id:  { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, primaryKey: true },
      is_primary: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    },
    {
      sequelize,
      modelName: 'ContactBranchMap',
      tableName: 'contact_branch_map',
      underscored: true,
      timestamps: true,
    }
  );

  return ContactBranchMap;
};