// models/customerbranchshippinglocation.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class CustomerBranchShippingLocation extends Model {
    static associate(models) {
      this.belongsTo(models.CustomerBranch, {
        foreignKey: 'branch_id',
        as: 'branch',
      });
    }
  }

  CustomerBranchShippingLocation.init(
    {
      branch_id:     { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      label:         { type: DataTypes.STRING(80),       allowNull: false },
      address_line1: { type: DataTypes.STRING(200),      allowNull: false },
      address_line2: { type: DataTypes.STRING(200) },
      city:          { type: DataTypes.STRING(100),      allowNull: false },
      state:         { type: DataTypes.STRING(100),      allowNull: false },
      postal_code:   { type: DataTypes.STRING(12),       allowNull: false },
      country:       { type: DataTypes.STRING(2),        allowNull: false },
      phone:         { type: DataTypes.STRING(20) },
      is_default:    { type: DataTypes.BOOLEAN,          allowNull: false, defaultValue: false },
    },
    {
      sequelize,
      modelName: 'CustomerBranchShippingLocation',
      tableName: 'customer_branch_shipping_locations',
      underscored: true,
      timestamps: true,
      indexes: [
        { unique: true, fields: ['branch_id', 'label'], name: 'uq_shiploc_label' },
        { fields: ['branch_id'], name: 'ix_shiploc_branch' },
      ],
    }
  );

  return CustomerBranchShippingLocation;
};