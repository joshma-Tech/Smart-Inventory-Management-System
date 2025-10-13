// migrations/XXXXXXXXXXXXXX-create-customer-branch-shipping-locations.js
'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customer_branch_shipping_locations', {
      id:            { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER.UNSIGNED },
      branch_id:     { type: Sequelize.INTEGER.UNSIGNED, allowNull: false,
                       references: { model: 'customer_branches', key: 'id' },
                       onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      label:         { type: Sequelize.STRING(80),  allowNull: false },
      address_line1: { type: Sequelize.STRING(200), allowNull: false },
      address_line2: { type: Sequelize.STRING(200), allowNull: true },
      city:          { type: Sequelize.STRING(100), allowNull: false },
      state:         { type: Sequelize.STRING(100), allowNull: false },
      postal_code:   { type: Sequelize.STRING(12),  allowNull: false },
      country:       { type: Sequelize.STRING(2),   allowNull: false },
      phone:         { type: Sequelize.STRING(20),  allowNull: true },
      is_default:    { type: Sequelize.BOOLEAN,     allowNull: false, defaultValue: false },

      created_at:    { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at:    { allowNull: false, type: Sequelize.DATE,
                       defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await queryInterface.addIndex(
      'customer_branch_shipping_locations',
      ['branch_id', 'label'],
      { unique: true, name: 'uq_shiploc_label' }
    );
    await queryInterface.addIndex(
      'customer_branch_shipping_locations',
      ['branch_id'],
      { name: 'ix_shiploc_branch' }
    );
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('customer_branch_shipping_locations', 'uq_shiploc_label').catch(() => {});
    await queryInterface.removeIndex('customer_branch_shipping_locations', 'ix_shiploc_branch').catch(() => {});
    await queryInterface.dropTable('customer_branch_shipping_locations');
  },
};