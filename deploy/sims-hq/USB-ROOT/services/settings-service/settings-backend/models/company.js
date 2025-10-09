'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Company extends Model {
    static associate(models) {
      // future relations
    }
  }

  Company.init({
    name: { type: DataTypes.STRING(150), allowNull: false },
    business_type: DataTypes.ENUM('corp','llc','partnership','s_corp','sole_prop','other'),

    gstin:  { type: DataTypes.STRING(15), allowNull: true },
    pan:    { type: DataTypes.STRING(10), allowNull: true },
    cin:    { type: DataTypes.STRING(21), allowNull: true },
    tan:    { type: DataTypes.STRING(10), allowNull: true },

    phone:  DataTypes.STRING(20),
    email:  DataTypes.STRING(150),
    website:DataTypes.STRING(200),

    contact_name:  DataTypes.STRING(120),
    contact_phone: DataTypes.STRING(20),
    contact_email: DataTypes.STRING(150),

    alt_contact_name:  DataTypes.STRING(120),
    alt_contact_phone: DataTypes.STRING(20),
    alt_contact_email: DataTypes.STRING(150),

    physical_address_line1: DataTypes.STRING(200),
    physical_address_line2: DataTypes.STRING(200),
    physical_city:          DataTypes.STRING(100),
    physical_state:         DataTypes.STRING(100),
    physical_state_code:    DataTypes.STRING(2),
    physical_postal_code:   DataTypes.STRING(6),
    physical_country:       { type: DataTypes.STRING(2), defaultValue: 'IN' },

    billing_same_as_physical: { type: DataTypes.BOOLEAN, defaultValue: true },
    billing_address_line1: DataTypes.STRING(200),
    billing_address_line2: DataTypes.STRING(200),
    billing_city:          DataTypes.STRING(100),
    billing_state:         DataTypes.STRING(100),
    billing_state_code:    DataTypes.STRING(2),
    billing_postal_code:   DataTypes.STRING(6),
    billing_country:       { type: DataTypes.STRING(2), defaultValue: 'IN' },

    bank_name:     DataTypes.STRING(120),
    branch_name:   DataTypes.STRING(120),
    account_name:  DataTypes.STRING(120),
    account_number:DataTypes.STRING(34),
    ifsc_code:     DataTypes.STRING(11),
    swift_code:    DataTypes.STRING(11),
    upi_id:        DataTypes.STRING(120),
    logo_key: DataTypes.STRING(300),

    created_by_name: DataTypes.STRING(120)
  }, {
    sequelize,
    modelName: 'Company',
    tableName: 'companies',
    timestamps: true
  });

  return Company;
};