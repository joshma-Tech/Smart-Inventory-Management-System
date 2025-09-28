'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('InventoryBalances', {
      id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      // Core identifiers (no FKs to external services)
      product_id: { type: Sequelize.BIGINT, allowNull: false },
      variant_id: { type: Sequelize.BIGINT, allowNull: true },

      // Location (same service)
      location_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'Locations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },

      // Totals in NOS
      on_hand_nos: {
        type: Sequelize.DECIMAL(18, 3),
        allowNull: false,
        defaultValue: 0,
        comment: 'Sellable (NORMAL) pieces',
      },
      offhand_nos: {
        type: Sequelize.DECIMAL(18, 3),
        allowNull: false,
        defaultValue: 0,
        comment: 'Sum of all non-sellable buckets',
      },

      last_movement_at: { type: Sequelize.DATE, allowNull: true },

      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    // Composite UNIQUE: one row per (product, variant, location)
    await queryInterface.addConstraint('InventoryBalances', {
      fields: ['product_id', 'variant_id', 'location_id'],
      type: 'unique',
      name: 'uq_invbal_prod_var_loc',
    });

    // Helper indexes
    await queryInterface.addIndex('InventoryBalances', ['product_id', 'variant_id'], {
      name: 'idx_invbal_prod_var',
    });
    await queryInterface.addIndex('InventoryBalances', ['location_id'], {
      name: 'idx_invbal_loc',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('InventoryBalances', 'idx_invbal_loc').catch(() => {});
    await queryInterface.removeIndex('InventoryBalances', 'idx_invbal_prod_var').catch(() => {});
    await queryInterface.removeConstraint('InventoryBalances', 'uq_invbal_prod_var_loc').catch(() => {});
    await queryInterface.dropTable('InventoryBalances');
  },
};