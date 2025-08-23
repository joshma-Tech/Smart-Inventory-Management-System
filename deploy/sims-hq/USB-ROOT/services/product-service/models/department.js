'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Department extends Model {
    static associate(models) {
      // If products.department_id exists:
      // Department.hasMany(models.Product, { foreignKey: 'department_id', as: 'products' });
    }
  }

  Department.init(
    {
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        unique: true,
        validate: { notEmpty: true, len: [1, 100] },
      },
    },
    {
      sequelize,
      modelName: 'Department',
      tableName: 'departments', // 👈 important
    }
  );

  return Department;
};