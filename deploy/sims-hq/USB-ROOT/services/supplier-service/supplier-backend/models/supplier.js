// models/supplier.js
'use strict';

const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Supplier extends Model {
    static associate(models) {
      // PHASE E.1: Suppliers-only – no associations
    }
  }

  Supplier.init(
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },

      company_name: {
        type: DataTypes.STRING,
        allowNull: false,
        validate: { len: [2, 255] },
        set(v) { if (typeof v === 'string') this.setDataValue('company_name', v.trim()); }
      },
      company_type: { type: DataTypes.STRING, allowNull: true },
      tax_id: { type: DataTypes.STRING, allowNull: true },

      contact_first_name: { type: DataTypes.STRING, allowNull: true },
      contact_last_name:  { type: DataTypes.STRING, allowNull: true },

      email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: { msg: 'Email address already exists' },
        validate: { isEmail: { msg: 'Must be a valid email address' } },
        set(v) { if (typeof v === 'string') this.setDataValue('email', v.trim().toLowerCase()); }
      },
      phone:   { type: DataTypes.STRING, allowNull: true },
      website: { type: DataTypes.STRING, allowNull: true, validate: { isUrl: true } },

      street:      { type: DataTypes.STRING, allowNull: true },
      city:        { type: DataTypes.STRING, allowNull: true },
      state:       { type: DataTypes.STRING, allowNull: true },
      postal_code: { type: DataTypes.STRING, allowNull: true },
      country:     { type: DataTypes.STRING, allowNull: true },

      // removed per Asif: payment_term, payment_method, bank_name, bank_account_no

      description: { type: DataTypes.TEXT, allowNull: true },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'pending'),
        allowNull: false,
        defaultValue: 'active'
      }
    },
    {
      sequelize,
      modelName: 'Supplier',
      tableName: 'Suppliers',
      timestamps: true,
      indexes: [
        { unique: true, fields: ['email'] },
        { fields: ['company_name'] },
        { fields: ['status'] }
      ]
    }
  );

  return Supplier;
};
