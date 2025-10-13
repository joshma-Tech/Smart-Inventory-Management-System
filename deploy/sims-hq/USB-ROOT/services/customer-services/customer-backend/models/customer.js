'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Customer extends Model {
    static associate(models) {
      this.hasMany(models.CustomerBranch, { foreignKey: 'customer_id', as: 'branches' });
      this.hasMany(models.Contact,        { foreignKey: 'customer_id', as: 'contacts' });
    }
  }

  Customer.init(
    {
      code:          { type: DataTypes.STRING(32),  allowNull: false },
      name:          { type: DataTypes.STRING(150), allowNull: false },
      status:        { type: DataTypes.ENUM('active', 'inactive'), allowNull: false, defaultValue: 'active' },
      notes:         { type: DataTypes.TEXT,        allowNull: true },
      customer_logo: { type: DataTypes.STRING(300), allowNull: true },
    },
    {
      sequelize,
      modelName: 'Customer',
      tableName: 'customers',
     timestamps: true,
     underscored: false,         // <-- IMPORTANT: match createdAt/updatedAt
     createdAt: 'createdAt',     // optional but explicit
     updatedAt: 'updatedAt',
    }
  );

  return Customer;
};