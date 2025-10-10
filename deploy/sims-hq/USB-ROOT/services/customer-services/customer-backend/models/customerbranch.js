// models/customerbranch.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CustomerBranch extends Model {
    static associate(models) {
      this.belongsTo(models.Customer, { foreignKey: 'customer_id', as: 'customer' });

      // optional (only if these models exist in your project)
      if (models.CustomerBranchShippingLocation) {
        this.hasMany(models.CustomerBranchShippingLocation, {
          foreignKey: 'branch_id',
          as: 'shipping_locations',
        });
      }
      if (models.Contact && models.ContactBranchMap) {
        this.belongsToMany(models.Contact, {
          through: models.ContactBranchMap,
          foreignKey: 'branch_id',
          otherKey: 'contact_id',
          as: 'contacts',
        });
        this.hasMany(models.ContactBranchMap, {
          foreignKey: 'branch_id',
          as: 'contact_links',
        });
      }
    }
  }

  CustomerBranch.init(
    {
      customer_id:    { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      branch_code:    { type: DataTypes.STRING(32),       allowNull: false },
      name:           { type: DataTypes.STRING(150),      allowNull: false },
      phone:          { type: DataTypes.STRING(20) },
      email:          { type: DataTypes.STRING(150) },

      address_line1:  { type: DataTypes.STRING(200) },
      address_line2:  { type: DataTypes.STRING(200) },
      city:           { type: DataTypes.STRING(100) },
      state:          { type: DataTypes.STRING(100) },
      postal_code:    { type: DataTypes.STRING(12)  },
      country:        { type: DataTypes.STRING(2)   },

      credit_limit:   { type: DataTypes.DECIMAL(12,2), allowNull: false, defaultValue: '0.00' },
      credit_days:    { type: DataTypes.INTEGER,       allowNull: false, defaultValue: 0 },
      on_credit_hold: { type: DataTypes.BOOLEAN,       allowNull: false, defaultValue: false },
      is_primary:     { type: DataTypes.BOOLEAN,       allowNull: false, defaultValue: false },
      status:         { type: DataTypes.ENUM('active','inactive'), allowNull: false, defaultValue: 'active' },
    },
    {
      sequelize,
      modelName: 'CustomerBranch',
      tableName: 'customer_branches',
      underscored: true, // created_at / updated_at
      timestamps: true,
      indexes: [
        { unique: true, fields: ['customer_id', 'branch_code'], name: 'uq_branch_code_per_customer' },
        { fields: ['name'],        name: 'ix_branch_name' },
        { fields: ['customer_id'], name: 'ix_branch_customer' },
      ],
    }
  );

  return CustomerBranch;
};