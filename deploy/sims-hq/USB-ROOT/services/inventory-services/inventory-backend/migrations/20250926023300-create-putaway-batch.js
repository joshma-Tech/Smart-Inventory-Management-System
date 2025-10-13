'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('PutawayBatches', {
      id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      // Source document
      source_type: {
        type: Sequelize.ENUM('OPENING', 'GRN'),
        allowNull: false,
      },
      source_id: {
        type: Sequelize.BIGINT,
        allowNull: true, // e.g., grn_line_id; NULL for OPENING
      },

      // SKU
      product_id: { type: Sequelize.BIGINT, allowNull: false },
      variant_id: { type: Sequelize.BIGINT, allowNull: true },

      // Original UOM + quantity at source
      uom_original: {
        type: Sequelize.ENUM('NOS', 'KGS', 'DOZ'),
        allowNull: false,
        defaultValue: 'NOS',
      },
      qty_original: { type: Sequelize.DECIMAL(18, 3), allowNull: false },

      // For conversions
      avg_piece_weight_kg: { type: Sequelize.DECIMAL(18, 3), allowNull: true },
      qty_estimated_nos: { type: Sequelize.DECIMAL(18, 3), allowNull: true },

      // Final confirmed NOS (sum of splits)
      qty_confirmed_nos: { type: Sequelize.DECIMAL(18, 3), allowNull: false },

      // Lifecycle
      status: {
        type: Sequelize.ENUM('DRAFT', 'COMMITTED', 'CANCELLED'),
        allowNull: false,
        defaultValue: 'DRAFT',
      },

      note: { type: Sequelize.STRING(512), allowNull: true },
      user_id: { type: Sequelize.BIGINT, allowNull: true },

      // Optional per-row idempotency
      idempotency_key: { type: Sequelize.STRING(100), allowNull: true },

      // Timestamps
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },

      // Time when COMMITTED
      committed_at: { type: Sequelize.DATE, allowNull: true },
    });

    // Indexes & constraints
    await queryInterface.addIndex('PutawayBatches', ['source_type', 'source_id'], {
      name: 'idx_putaway_source',
    });
    await queryInterface.addIndex('PutawayBatches', ['product_id', 'variant_id'], {
      name: 'idx_putaway_product_variant',
    });
    await queryInterface.addConstraint('PutawayBatches', {
      fields: ['idempotency_key'],
      type: 'unique',
      name: 'uq_putaway_idempotency_key', // allows multiple NULLs in MySQL
    });
  },

  async down(queryInterface) {
    await queryInterface.removeConstraint('PutawayBatches', 'uq_putaway_idempotency_key').catch(() => {});
    await queryInterface.removeIndex('PutawayBatches', 'idx_putaway_product_variant').catch(() => {});
    await queryInterface.removeIndex('PutawayBatches', 'idx_putaway_source').catch(() => {});
    await queryInterface.dropTable('PutawayBatches');
  },
};