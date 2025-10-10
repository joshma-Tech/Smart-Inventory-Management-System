// models/contact.js
'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class Contact extends Model {
    static associate(models) {
      this.belongsTo(models.Customer, {
        foreignKey: 'customer_id',
        as: 'customer',
      });

      // Many-to-many with branches via contact_branch_map
      if (models.ContactBranchMap && models.CustomerBranch) {
        this.belongsToMany(models.CustomerBranch, {
          through: models.ContactBranchMap,
          foreignKey: 'contact_id',
          otherKey: 'branch_id',
          as: 'branches',
        });
      }
    }
  }

  Contact.init(
    {
      customer_id: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false },
      name:        { type: DataTypes.STRING(120),      allowNull: false },
      phone:       { type: DataTypes.STRING(20) },
      email:       { type: DataTypes.STRING(150) },
      role:        { type: DataTypes.STRING(60) },
    },
    {
      sequelize,
      modelName: 'Contact',
      tableName: 'contacts',
      underscored: true,
      timestamps: true,
      indexes: [
        { fields: ['name'],        name: 'ix_contact_name' },
        { fields: ['email'],       name: 'ix_contact_email' },
        { fields: ['customer_id'], name: 'ix_contact_customer' },
      ],
    }
  );

  return Contact;
};