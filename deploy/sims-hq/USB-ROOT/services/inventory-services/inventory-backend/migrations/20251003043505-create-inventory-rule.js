'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('InventoryRules', {
      id: {
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
        type: Sequelize.BIGINT, // keep BIGINT like your other IDs
      },

      product_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
      },
      variant_id: {
        type: Sequelize.BIGINT,
        allowNull: true, // null means "rule at product level"
      },

      min_stock_qty: {
        type: Sequelize.DECIMAL(18, 3),
        allowNull: true,
      },
      max_stock_qty: {
        type: Sequelize.DECIMAL(18, 3),
        allowNull: true,
      },

      dead_stock_days: {
        type: Sequelize.INTEGER,
        allowNull: true, // null/0 disables dead-stock clock
      },

      active: {
        type: Sequelize.BOOLEAN,
        allowNull: false,
        defaultValue: true,
      },

      note: {
        type: Sequelize.STRING(512),
        allowNull: true,
      },

      created_by: { type: Sequelize.BIGINT, allowNull: true },
      updated_by: { type: Sequelize.BIGINT, allowNull: true },

      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.fn('NOW'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.fn('NOW'),
      },
    });

    // ---- Indexes / constraints ----
    // One rule per (product_id, variant_id). Note: MySQL allows multiple NULLs;
    // your service logic should prevent duplicates where variant_id IS NULL.
    await queryInterface.addIndex('InventoryRules', ['product_id', 'variant_id'], {
      name: 'uq_inventory_rules_product_variant',
      unique: true,
    });

    await queryInterface.addIndex('InventoryRules', ['product_id'], {
      name: 'idx_inventory_rules_product',
    });

    await queryInterface.addIndex('InventoryRules', ['active'], {
      name: 'idx_inventory_rules_active',
    });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('InventoryRules');
  },
};