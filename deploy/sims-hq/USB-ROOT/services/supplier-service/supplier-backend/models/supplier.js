'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // 1) Create table
    await queryInterface.createTable('Suppliers', {
      id: {
        type: Sequelize.INTEGER,
        autoIncrement: true,
        primaryKey: true,
      },

      // Core profile
      company_name: { type: Sequelize.STRING, allowNull: false },
      company_type: { type: Sequelize.STRING, allowNull: true },
      tax_id:       { type: Sequelize.STRING, allowNull: true },

      // Primary contact
      contact_first_name: { type: Sequelize.STRING, allowNull: true },
      contact_last_name:  { type: Sequelize.STRING, allowNull: true },

      // Comms
      email:   { type: Sequelize.STRING, allowNull: false },
      phone:   { type: Sequelize.STRING, allowNull: true },
      website: { type: Sequelize.STRING, allowNull: true },

      // Address
      street:      { type: Sequelize.STRING, allowNull: true },
      city:        { type: Sequelize.STRING, allowNull: true },
      state:       { type: Sequelize.STRING, allowNull: true },
      postal_code: { type: Sequelize.STRING, allowNull: true },
      country:     { type: Sequelize.STRING, allowNull: true },

      // Attachment URL/path for image stored in Docker volume
      attachment_url: { type: Sequelize.STRING(2048), allowNull: true },

      // Meta
      description: { type: Sequelize.TEXT, allowNull: true },
      status: {
        type: Sequelize.ENUM('active', 'inactive', 'pending'),
        allowNull: false,
        defaultValue: 'active',
      },

      // Timestamps
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    // 2) Indexes (match model-level indexes)
    await queryInterface.addIndex('Suppliers', ['email'], {
      unique: true,
      name: 'ux_suppliers_email',
    });
    await queryInterface.addIndex('Suppliers', ['company_name'], {
      name: 'ix_suppliers_company_name',
    });
    await queryInterface.addIndex('Suppliers', ['status'], {
      name: 'ix_suppliers_status',
    });
  },

  async down(queryInterface, Sequelize) {
    // Clean up indexes first (defensive), then drop table + enum
    await queryInterface.removeIndex('Suppliers', 'ux_suppliers_email').catch(() => {});
    await queryInterface.removeIndex('Suppliers', 'ix_suppliers_company_name').catch(() => {});
    await queryInterface.removeIndex('Suppliers', 'ix_suppliers_status').catch(() => {});

    await queryInterface.dropTable('Suppliers');

    // Some dialects (e.g., Postgres) keep ENUM types around; safely try to drop it
    // (No-op on MySQL/SQLite)
    if (queryInterface.sequelize.getDialect() === 'postgres') {
      await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_Suppliers_status";').catch(() => {});
    }
  },
};