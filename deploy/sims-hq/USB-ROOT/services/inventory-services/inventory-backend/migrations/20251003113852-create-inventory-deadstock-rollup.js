'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('InventoryDeadstockRollups', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.BIGINT
      },
      product_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      // NOTE: use 0 to represent "no variant"
      variant_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        defaultValue: 0,
      },
      last_in_at_normal: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      last_out_at_normal: {
        type: Sequelize.DATE,
        allowNull: true,
      },
      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      }
    });

    // Unique per (product, variant [0 = product-level])
    await queryInterface.addConstraint('InventoryDeadstockRollups', {
      fields: ['product_id', 'variant_id'],
      type: 'unique',
      name: 'uq_deadstock_pv',
    });

    // (optional) helper index for lookups by product
    await queryInterface.addIndex('InventoryDeadstockRollups', ['product_id', 'variant_id'], {
      name: 'idx_deadstock_pv',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('InventoryDeadstockRollups');
  }
};