'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Supplier extends Model {
    static associate(models) {
      // A supplier has many purchase orders
      this.hasMany(models.PurchaseOrder, { foreignKey: 'supplier_id' });
    }
  }

  Supplier.init({
    company_name: {
      type: DataTypes.STRING,
      allowNull: false,
      validate: {
        len: [2, 255]  // at least 2 characters
      }
    },
    company_type: {
      type: DataTypes.STRING,
      allowNull: true
    },
    tax_id: DataTypes.STRING,
    contact_first_name: DataTypes.STRING,
    contact_last_name: DataTypes.STRING,
    email: {
      type: DataTypes.STRING,
      allowNull: false, // email is required
      unique: {
        msg: 'Email address already exists' // custom error message
      },
      validate: {
        isEmail: {
          msg: 'Must be a valid email address'
        },
        notEmpty: {
          msg: 'Email is required'
        }
      },
      set(value) {
        if (typeof value === 'string') {
          this.setDataValue('email', value.trim().toLowerCase());
        }
      }
    },
    phone: DataTypes.STRING,
    website: {
      type: DataTypes.STRING,
      validate: {
        isUrl: true
      }
    },
    street: DataTypes.STRING,
    city: DataTypes.STRING,
    state: DataTypes.STRING,
    postal_code: DataTypes.STRING,
    country: DataTypes.STRING,
    payment_term: {
      type: DataTypes.ENUM('15_days', '30_days', '45_days', 'other'),
      allowNull: true
    },
    payment_method: {
      type: DataTypes.ENUM('tt', 'cheque', 'other'),
      allowNull: true
    },
    bank_name: DataTypes.STRING,
    bank_account_no: DataTypes.STRING,
    description: DataTypes.TEXT,
    status: {
      type: DataTypes.ENUM('active', 'inactive', 'pending'),
      allowNull: false,
      defaultValue: 'active'
    }
  }, {
    sequelize,
    modelName: 'Supplier',
  });

  return Supplier;
};