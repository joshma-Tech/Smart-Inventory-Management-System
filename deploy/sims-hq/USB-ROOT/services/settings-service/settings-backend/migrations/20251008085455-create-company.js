'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('companies', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER },

      // Core
      name: { type: Sequelize.STRING(150), allowNull: false },
      business_type: {
        type: Sequelize.ENUM('corp','llc','partnership','s_corp','sole_prop','other'),
        allowNull: true
      },

      // IDs (India)
      gstin:  { type: Sequelize.STRING(15), allowNull: true, unique: 'uniq_gstin' },
      pan:    { type: Sequelize.STRING(10), allowNull: true, unique: 'uniq_pan' },
      cin:    { type: Sequelize.STRING(21), allowNull: true },
      tan:    { type: Sequelize.STRING(10), allowNull: true },

      // Company contacts
      phone:  { type: Sequelize.STRING(20), allowNull: true },
      email:  { type: Sequelize.STRING(150), allowNull: true },
      website:{ type: Sequelize.STRING(200), allowNull: true },

      // Media
      logo_key: { type: Sequelize.STRING(300), allowNull: true },

      // Primary contact
      contact_name:  { type: Sequelize.STRING(120), allowNull: true },
      contact_phone: { type: Sequelize.STRING(20),  allowNull: true },
      contact_email: { type: Sequelize.STRING(150), allowNull: true },

      // Alternate contact
      alt_contact_name:  { type: Sequelize.STRING(120), allowNull: true },
      alt_contact_phone: { type: Sequelize.STRING(20),  allowNull: true },
      alt_contact_email: { type: Sequelize.STRING(150), allowNull: true },

      // Physical address
      physical_address_line1: { type: Sequelize.STRING(200), allowNull: true },
      physical_address_line2: { type: Sequelize.STRING(200), allowNull: true },
      physical_city:          { type: Sequelize.STRING(100), allowNull: true },
      physical_state:         { type: Sequelize.STRING(100), allowNull: true },
      physical_state_code:    { type: Sequelize.STRING(2),   allowNull: true },
      physical_postal_code:   { type: Sequelize.STRING(6),   allowNull: true },
      physical_country:       { type: Sequelize.STRING(2),   allowNull: false, defaultValue: 'IN' },

      // Billing address
      billing_same_as_physical: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },
      billing_address_line1:    { type: Sequelize.STRING(200), allowNull: true },
      billing_address_line2:    { type: Sequelize.STRING(200), allowNull: true },
      billing_city:             { type: Sequelize.STRING(100), allowNull: true },
      billing_state:            { type: Sequelize.STRING(100), allowNull: true },
      billing_state_code:       { type: Sequelize.STRING(2),   allowNull: true },
      billing_postal_code:      { type: Sequelize.STRING(6),   allowNull: true },
      billing_country:          { type: Sequelize.STRING(2),   allowNull: false, defaultValue: 'IN' },

      // Bank / payments
      bank_name:     { type: Sequelize.STRING(120), allowNull: true },
      branch_name:   { type: Sequelize.STRING(120), allowNull: true },
      account_name:  { type: Sequelize.STRING(120), allowNull: true },
      account_number:{ type: Sequelize.STRING(34),  allowNull: true }, // 34 supports IBAN-length if needed
      ifsc_code:     { type: Sequelize.STRING(11),  allowNull: true },
      swift_code:    { type: Sequelize.STRING(11),  allowNull: true },
      upi_id:        { type: Sequelize.STRING(120), allowNull: true },

      // Meta
      created_by_name: { type: Sequelize.STRING(120), allowNull: true },
      createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') }
    });

    // Helpful indexes
    await queryInterface.addIndex('companies', ['name']);
    await queryInterface.addIndex('companies', ['gstin'], { unique: true, name: 'uniq_gstin' });
    await queryInterface.addIndex('companies', ['pan'],   { unique: true, name: 'uniq_pan' });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('companies', 'uniq_gstin').catch(()=>{});
    await queryInterface.removeIndex('companies', 'uniq_pan').catch(()=>{});
    await queryInterface.dropTable('companies');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_companies_business_type";').catch(()=>{});
  }
};