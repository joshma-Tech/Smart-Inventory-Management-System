'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('grn_headers', {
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

      po_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        // references: { model: 'purchase_orders', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'RESTRICT',
      },

      supplier_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        // references: { model: 'suppliers', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'SET NULL',
      },

      supplier_name: {
        type: Sequelize.STRING(160),
        allowNull: false,
      },
      supplier_bill_address: {
        type: Sequelize.TEXT,
        allowNull: true,
      },

      status: {
        type: Sequelize.ENUM('Scheduled', 'In-Progress', 'Received', 'Cancelled'),
        allowNull: false,
        defaultValue: 'Scheduled',
      },

      started_at: { type: Sequelize.DATE, allowNull: true },
      received_at: { type: Sequelize.DATE, allowNull: true },
      received_by: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        // references: { model: 'users', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'SET NULL',
      },

      receiving_area_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        // references: { model: 'receiving_points', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'SET NULL',
      },
      dock_gate_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        // references: { model: 'receiving_points', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'SET NULL',
      },

      invoice_no: { type: Sequelize.STRING(80), allowNull: true },
      invoice_date: { type: Sequelize.DATEONLY, allowNull: true },
      invoice_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: true },

      delivery_note_no: { type: Sequelize.STRING(80), allowNull: true },
      eway_bill_no: { type: Sequelize.STRING(80), allowNull: true },

      docs_complete: {
        type: Sequelize.TINYINT,
        allowNull: false,
        defaultValue: 0,
      },

      vehicle_no: { type: Sequelize.STRING(40), allowNull: true },
      transporter_name: { type: Sequelize.STRING(120), allowNull: true },
      driver_contact: { type: Sequelize.STRING(40), allowNull: true },

      seal_intact: {
        type: Sequelize.TINYINT,
        allowNull: false,
        defaultValue: 1,
      },

      notes: { type: Sequelize.TEXT, allowNull: true },

      attachments: {
        type: Sequelize.JSON,
        allowNull: true,
      },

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

    await queryInterface.addIndex(
      'grn_headers',
      ['org_id', 'status', 'received_at'],
      { name: 'idx_grn_org_status_received' }
    );
    await queryInterface.addIndex('grn_headers', ['po_id'], { name: 'idx_grn_po_id' });
    await queryInterface.addIndex('grn_headers', ['supplier_id'], { name: 'idx_grn_supplier_id' });
    await queryInterface.addIndex('grn_headers', ['receiving_area_id'], { name: 'idx_grn_receiving_area' });
    await queryInterface.addIndex('grn_headers', ['dock_gate_id'], { name: 'idx_grn_dock_gate' });
    await queryInterface.addIndex('grn_headers', ['invoice_no'], { name: 'idx_grn_invoice_no' });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('grn_headers', 'idx_grn_org_status_received').catch(() => {});
    await queryInterface.removeIndex('grn_headers', 'idx_grn_po_id').catch(() => {});
    await queryInterface.removeIndex('grn_headers', 'idx_grn_supplier_id').catch(() => {});
    await queryInterface.removeIndex('grn_headers', 'idx_grn_receiving_area').catch(() => {});
    await queryInterface.removeIndex('grn_headers', 'idx_grn_dock_gate').catch(() => {});
    await queryInterface.removeIndex('grn_headers', 'idx_grn_invoice_no').catch(() => {});
    await queryInterface.dropTable('grn_headers');
    // Cleanup ENUM in Postgres; for MySQL it's dropped with the table, keep try/catch safe:
    await queryInterface.sequelize.query('DROP TYPE IF EXISTS "enum_grn_headers_status";').catch(() => {});
  },
};