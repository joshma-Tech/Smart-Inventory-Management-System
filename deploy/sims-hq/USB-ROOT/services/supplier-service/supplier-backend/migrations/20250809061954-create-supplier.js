'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Suppliers', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.INTEGER
      },

      // Business identity
      company_name: { type: Sequelize.STRING, allowNull: false },
      company_type: { type: Sequelize.STRING },
      tax_id:       { type: Sequelize.STRING },

      // Contacts
      contact_first_name: { type: Sequelize.STRING },
      contact_last_name:  { type: Sequelize.STRING },
      email:              { type: Sequelize.STRING, unique: true },
      phone:              { type: Sequelize.STRING },
      website:            { type: Sequelize.STRING },

      // Address
      street:      { type: Sequelize.STRING },
      city:        { type: Sequelize.STRING },
      state:       { type: Sequelize.STRING },
      postal_code: { type: Sequelize.STRING },
      country:     { type: Sequelize.STRING },

      // Payment (MVP)
      payment_term: {
        type: Sequelize.ENUM('15_days', '30_days', '45_days', 'other'),
      },
      payment_method: {
        type: Sequelize.ENUM('tt', 'cheque', 'other'),
      },
      bank_name:       { type: Sequelize.STRING },
      bank_account_no: { type: Sequelize.STRING },

      // Misc
      description: { type: Sequelize.TEXT },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'pending'),
        allowNull: false,
        defaultValue: 'active'
      },

      createdAt: { allowNull: false, type: Sequelize.DATE },
      updatedAt: { allowNull: false, type: Sequelize.DATE }
    });

    // Helpful index for name searches
    await queryInterface.addIndex('Suppliers', ['company_name']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('Suppliers', ['company_name']);
    await queryInterface.dropTable('Suppliers');
  }
};