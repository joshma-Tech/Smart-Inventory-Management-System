'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('InventoryLedgers', {
      id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      // Core identifiers (no FK to external services)
      product_id: { type: Sequelize.BIGINT, allowNull: false },
      variant_id: { type: Sequelize.BIGINT, allowNull: true },

      // Movement qty in NOS (signed)
      qty_signed_nos: { type: Sequelize.DECIMAL(18, 3), allowNull: false },

      // Directions & business reason
      movement_type: {
        type: Sequelize.ENUM('IN', 'OUT', 'TRANSFER'),
        allowNull: false,
      },
      reason_code: {
        type: Sequelize.ENUM('OPENING', 'RECEIVING', 'RETURN_OK', 'RETURN_DAMAGED', 'ADJUST', 'TRANSFER', 'SCRAP'),
        allowNull: false,
      },

      // Quality/bucket
      status_flag: {
        type: Sequelize.ENUM('NORMAL', 'DAMAGED', 'DEAD', 'REJECTED'),
        allowNull: false,
        defaultValue: 'NORMAL',
      },

      // Locations (same service)
      from_location_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
        references: { model: 'Locations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },
      to_location_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
        references: { model: 'Locations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },

      // Cross-doc linkage (no FKs—external services)
      ref_type: {
        type: Sequelize.ENUM('OPENING', 'GRN', 'RETURN', 'INVOICE', 'MANUAL'),
        allowNull: false,
      },
      ref_id: { type: Sequelize.BIGINT, allowNull: true },

      supplier_id: { type: Sequelize.BIGINT, allowNull: true },
      customer_id: { type: Sequelize.BIGINT, allowNull: true },
      sales_invoice_id: { type: Sequelize.BIGINT, allowNull: true },
      sales_return_id: { type: Sequelize.BIGINT, allowNull: true },

      // Backref to batch (same service)
      putaway_batch_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
        references: { model: 'PutawayBatches', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
      },

      note: { type: Sequelize.STRING(512), allowNull: true },
      user_id: { type: Sequelize.BIGINT, allowNull: true },

      // Idempotency (also have global table; this helps direct lookups)
      idempotency_key: { type: Sequelize.STRING(100), allowNull: true, unique: true },

      // Timestamps (ledger is append-only; updatedAt will equal createdAt)
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    // Indexes
    await queryInterface.addIndex('InventoryLedgers', ['product_id', 'variant_id', 'createdAt'], {
      name: 'idx_ledger_prod_var_created',
    });
    await queryInterface.addIndex('InventoryLedgers', ['to_location_id', 'createdAt'], {
      name: 'idx_ledger_to_loc_created',
    });
    await queryInterface.addIndex('InventoryLedgers', ['from_location_id', 'createdAt'], {
      name: 'idx_ledger_from_loc_created',
    });
    await queryInterface.addIndex('InventoryLedgers', ['ref_type', 'ref_id'], {
      name: 'idx_ledger_ref',
    });
    await queryInterface.addIndex('InventoryLedgers', ['putaway_batch_id'], {
      name: 'idx_ledger_batch',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('InventoryLedgers', 'idx_ledger_batch').catch(() => {});
    await queryInterface.removeIndex('InventoryLedgers', 'idx_ledger_ref').catch(() => {});
    await queryInterface.removeIndex('InventoryLedgers', 'idx_ledger_from_loc_created').catch(() => {});
    await queryInterface.removeIndex('InventoryLedgers', 'idx_ledger_to_loc_created').catch(() => {});
    await queryInterface.removeIndex('InventoryLedgers', 'idx_ledger_prod_var_created').catch(() => {});
    await queryInterface.dropTable('InventoryLedgers');

    // cleanup ENUMs for Postgres; MySQL ignores
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_InventoryLedgers_movement_type";').catch(() => {});
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_InventoryLedgers_reason_code";').catch(() => {});
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_InventoryLedgers_status_flag";').catch(() => {});
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_InventoryLedgers_ref_type";').catch(() => {});
  },
};