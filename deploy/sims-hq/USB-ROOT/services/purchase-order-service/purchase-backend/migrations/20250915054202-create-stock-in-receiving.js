'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('stock_in_receiving', {
      id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      org_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        // references: { model: 'orgs', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'SET NULL',
      },

      grn_line_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        // references: { model: 'grn_lines', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'CASCADE',
      },

      item_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        // references: { model: 'products', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'RESTRICT',
      },

      accepted_qty: {
        type: Sequelize.DECIMAL(14, 3),
        allowNull: false,
      },

      location_area_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        // references: { model: 'receiving_points', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'SET NULL',
      },

      rack_no: { type: Sequelize.STRING(40), allowNull: true },
      position_no: { type: Sequelize.STRING(40), allowNull: true },

      status: {
        type: Sequelize.ENUM('In Receiving', 'Blocked', 'Damaged', 'Moved'),
        allowNull: false,
        defaultValue: 'In Receiving',
      },

      notes: { type: Sequelize.TEXT, allowNull: true },

      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('stock_in_receiving', ['item_id', 'status'], { name: 'idx_sir_item_status' });
    await queryInterface.addIndex('stock_in_receiving', ['location_area_id'], { name: 'idx_sir_location_area' });
    await queryInterface.addIndex('stock_in_receiving', ['grn_line_id'], { name: 'idx_sir_grn_line' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('stock_in_receiving', 'idx_sir_item_status').catch(() => {});
    await queryInterface.removeIndex('stock_in_receiving', 'idx_sir_location_area').catch(() => {});
    await queryInterface.removeIndex('stock_in_receiving', 'idx_sir_grn_line').catch(() => {});
    await queryInterface.dropTable('stock_in_receiving');
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_stock_in_receiving_status";').catch(() => {});
  },
};