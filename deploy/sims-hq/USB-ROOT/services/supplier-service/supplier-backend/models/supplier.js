// services/supplier-service/supplier-backend/models/supplier.js
'use strict';

module.exports = (sequelize, DataTypes) => {
  const { Model } = require('sequelize');

  class Supplier extends Model {
    static associate(models) {
      // add associations later (e.g., hasMany PurchaseOrder)
    }
  }

  Supplier.init(
    {
      // PK
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },

      // Core profile
      company_name: { type: DataTypes.STRING, allowNull: false },
      company_type: { type: DataTypes.STRING },
      tax_id:       { type: DataTypes.STRING },

      // Primary contact
      contact_first_name: { type: DataTypes.STRING },
      contact_last_name:  { type: DataTypes.STRING },

      // Comms
      email: {
        type: DataTypes.STRING,
        allowNull: false,
        unique: { msg: 'Email already exists' },
        validate: { isEmail: true, notEmpty: true },
        set(v) { if (typeof v === 'string') this.setDataValue('email', v.trim().toLowerCase()); }
      },
      phone:   { type: DataTypes.STRING },
      website: { type: DataTypes.STRING },

      // Address
      street:      { type: DataTypes.STRING },
      city:        { type: DataTypes.STRING },
      state:       { type: DataTypes.STRING },
      postal_code: { type: DataTypes.STRING },
      country:     { type: DataTypes.STRING },

      // Attachment URL/path
      attachment_url: {
        type: DataTypes.STRING(2048),
        validate: {
          isValidUrlOrPath(value) {
            if (!value) return;
            const isAbs = /^https?:\/\//i.test(value);
            const isRel = value.startsWith('/uploads/');
            if (!isAbs && !isRel) throw new Error('attachment_url must be absolute URL or start with /uploads/');
          },
        },
      },

      // Meta
      description: { type: DataTypes.TEXT },
      status: {
        type: DataTypes.ENUM('active', 'inactive', 'pending'),
        allowNull: false,
        defaultValue: 'active',
      },
    },
    {
      sequelize,
      modelName: 'Supplier',
      tableName: 'Suppliers',
      timestamps: true,
    }
  );

  return Supplier;
};