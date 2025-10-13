// migrations/XXXXXXXXXXXXXX-create-contacts.js
'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('contacts', {
      id:           { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER.UNSIGNED },
      customer_id:  { type: Sequelize.INTEGER.UNSIGNED, allowNull: false,
                      references: { model: 'customers', key: 'id' },
                      onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      name:         { type: Sequelize.STRING(120), allowNull: false },
      phone:        { type: Sequelize.STRING(20)  },
      email:        { type: Sequelize.STRING(150) },
      role:         { type: Sequelize.STRING(60)  },

      created_at:   { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at:   { allowNull: false, type: Sequelize.DATE,
                      defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await queryInterface.addIndex('contacts', ['name'],  { name: 'ix_contact_name' });
    await queryInterface.addIndex('contacts', ['email'], { name: 'ix_contact_email' });
    await queryInterface.addIndex('contacts', ['customer_id'], { name: 'ix_contact_customer' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('contacts', 'ix_contact_name').catch(() => {});
    await queryInterface.removeIndex('contacts', 'ix_contact_email').catch(() => {});
    await queryInterface.removeIndex('contacts', 'ix_contact_customer').catch(() => {});
    await queryInterface.dropTable('contacts');
  }
};