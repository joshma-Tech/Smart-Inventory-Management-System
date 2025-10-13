// migrations/XXXXXXXXXXXXXX-create-customers.js
'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customers', {
      id:            { type: Sequelize.INTEGER.UNSIGNED, allowNull: false, autoIncrement: true, primaryKey: true },
      code:          { type: Sequelize.STRING(32),  allowNull: false, unique: 'uq_customer_code' },
      name:          { type: Sequelize.STRING(150), allowNull: false },
      status:        { type: Sequelize.ENUM('active','inactive'), allowNull: false, defaultValue: 'active' },
      notes:         { type: Sequelize.TEXT, allowNull: true },
      customer_logo: { type: Sequelize.STRING(300), allowNull: true },

      createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    // ---- indexes (speed common lookups/sorts) ----
    await queryInterface.addIndex('customers', ['name'],                 { name: 'ix_customer_name' });
    await queryInterface.addIndex('customers', ['status'],               { name: 'ix_customer_status' });
    await queryInterface.addIndex('customers', ['createdAt'],            { name: 'ix_customer_created_at' });
    await queryInterface.addIndex('customers', ['updatedAt'],            { name: 'ix_customer_updated_at' });
    await queryInterface.addIndex('customers', ['status','name'],        { name: 'ix_customer_status_name' });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('customers', 'ix_customer_status_name').catch(() => {});
    await queryInterface.removeIndex('customers', 'ix_customer_updated_at').catch(() => {});
    await queryInterface.removeIndex('customers', 'ix_customer_created_at').catch(() => {});
    await queryInterface.removeIndex('customers', 'ix_customer_status').catch(() => {});
    await queryInterface.removeIndex('customers', 'ix_customer_name').catch(() => {});
    await queryInterface.dropTable('customers');
    // If using Postgres, you might need to drop the enum type; MySQL ignores this.
    // await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_customers_status";').catch(() => {});
  }
};