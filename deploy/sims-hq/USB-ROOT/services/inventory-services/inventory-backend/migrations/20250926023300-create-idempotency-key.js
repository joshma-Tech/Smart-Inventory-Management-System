'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('IdempotencyKeys', {
      id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      // Logical area (e.g., PUTAWAY_OPENING, PUTAWAY_RECEIVING)
      scope: { type: Sequelize.STRING(64), allowNull: false },

      // Client-provided token
      idempotency_key: { type: Sequelize.STRING(100), allowNull: false },

      // Optional payload hash
      request_fingerprint: { type: Sequelize.STRING(128), allowNull: true },

      // Where the created result lives (e.g., 'putaway_batches') and its id
      response_table: { type: Sequelize.STRING(64), allowNull: true },
      response_id: { type: Sequelize.BIGINT, allowNull: true },

      // First time consumed
      used_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },

      // TTL for cleanup
      expires_at: { type: Sequelize.DATE, allowNull: true },

      // Timestamps
      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    // Uniqueness per scope
    await queryInterface.addConstraint('IdempotencyKeys', {
      fields: ['scope', 'idempotency_key'],
      type: 'unique',
      name: 'uq_idemp_scope_key',
    });

    // For periodic cleanup
    await queryInterface.addIndex('IdempotencyKeys', ['expires_at'], {
      name: 'idx_idemp_expires_at',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('IdempotencyKeys', 'idx_idemp_expires_at').catch(() => {});
    await queryInterface.removeConstraint('IdempotencyKeys', 'uq_idemp_scope_key').catch(() => {});
    await queryInterface.dropTable('IdempotencyKeys');
  },
};