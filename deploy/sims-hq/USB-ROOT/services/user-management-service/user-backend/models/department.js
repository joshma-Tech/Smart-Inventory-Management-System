// models/department.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Department extends Model {
    static associate(models) {
      Department.hasMany(models.User, { foreignKey: 'departmentId', as: 'users' });
    }
  }

  Department.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      name: { type: DataTypes.STRING, allowNull: false, unique: true },
      // keep description/isActive here only if they exist in your table
      // description: DataTypes.TEXT,
      // isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
    },
    {
      sequelize,
      modelName: 'Department',
      tableName: 'Department',   // 👈 singular physical table
      freezeTableName: true,     // 👈 prevent pluralization
      timestamps: true,
    }
  );

  return Department;
};