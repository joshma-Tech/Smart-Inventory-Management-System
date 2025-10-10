'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('contact_branch_map', {
      contact_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        references: { model: 'contacts', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      branch_id: {
        type: Sequelize.INTEGER.UNSIGNED,
        allowNull: false,
        primaryKey: true,
        references: { model: 'customer_branches', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE',
      },
      is_primary: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('contact_branch_map', ['branch_id'], { name: 'ix_cbm_branch' });
    await queryInterface.addIndex('contact_branch_map', ['contact_id'], { name: 'ix_cbm_contact' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('contact_branch_map', 'ix_cbm_branch').catch(() => {});
    await queryInterface.removeIndex('contact_branch_map', 'ix_cbm_contact').catch(() => {});
    await queryInterface.dropTable('contact_branch_map');
  },
};