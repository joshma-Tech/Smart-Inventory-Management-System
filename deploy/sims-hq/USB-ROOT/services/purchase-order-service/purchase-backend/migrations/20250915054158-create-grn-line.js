'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('grn_lines', {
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

      grn_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        // references: { model: 'grn_headers', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'CASCADE',
      },

      po_line_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        // references: { model: 'purchase_order_lines', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'SET NULL',
      },

      item_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        // references: { model: 'products', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'SET NULL',
      },

      // UI: Item (PO) — same as invoice? (No -> store typed invoice item)
      invoice_item_name: { type: Sequelize.STRING(200), allowNull: true },

      // UI: HSN/GST/Price OK checkboxes
      hsn_ok:   { type: Sequelize.TINYINT, allowNull: false, defaultValue: 1 },
      gst_ok:   { type: Sequelize.TINYINT, allowNull: false, defaultValue: 1 },
      price_ok: { type: Sequelize.TINYINT, allowNull: false, defaultValue: 1 },

      // NEW: structured overrides when "OK" = false
      invoice_hsn_code: { type: Sequelize.STRING(32), allowNull: true },       // typed HSN/SAC
      invoice_gst_pct:  { type: Sequelize.DECIMAL(5, 2), allowNull: true },    // typed GST %

      // Snapshot + quantities
      po_qty:        { type: Sequelize.DECIMAL(14, 3), allowNull: true },
      received_qty:  { type: Sequelize.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
      accepted_qty:  { type: Sequelize.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
      rejected_qty:  { type: Sequelize.DECIMAL(14, 3), allowNull: false, defaultValue: 0 },
      reject_reason: { type: Sequelize.STRING(160), allowNull: true },

      // Price (when not OK)
      invoice_unit_price: { type: Sequelize.DECIMAL(14, 4), allowNull: true },

      // Quality
      quality_score: { type: Sequelize.TINYINT.UNSIGNED, allowNull: true },

      // Per-line receiving area (optional)
      receiving_area_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,
        // references: { model: 'receiving_points', key: 'id' },
        // onUpdate: 'CASCADE',
        // onDelete: 'SET NULL',
      },

      // Photos + notes
      photos:     { type: Sequelize.JSON, allowNull: true },
      line_notes: { type: Sequelize.TEXT, allowNull: true },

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

    await queryInterface.addIndex('grn_lines', ['grn_id'], { name: 'idx_grn_lines_grn_id' });
    await queryInterface.addIndex('grn_lines', ['item_id'], { name: 'idx_grn_lines_item_id' });
    await queryInterface.addIndex('grn_lines', ['receiving_area_id'], { name: 'idx_grn_lines_receiving_area' });
    await queryInterface.addIndex('grn_lines', ['po_line_id'], { name: 'idx_grn_lines_po_line_id' });

    // (Optional) MySQL 8.0.16+ supports CHECK; enable if your deployment enforces it:
    // await queryInterface.sequelize.query(`
    //   ALTER TABLE grn_lines
    //   ADD CONSTRAINT chk_qty_non_negative
    //   CHECK (received_qty >= 0 AND accepted_qty >= 0 AND rejected_qty >= 0);
    // `);
    // await queryInterface.sequelize.query(`
    //   ALTER TABLE grn_lines
    //   ADD CONSTRAINT chk_qty_balance
    //   CHECK (received_qty = accepted_qty + rejected_qty);
    // `);
    // await queryInterface.sequelize.query(`
    //   ALTER TABLE grn_lines
    //   ADD CONSTRAINT chk_invoice_gst_pct_range
    //   CHECK (invoice_gst_pct IS NULL OR (invoice_gst_pct >= 0 AND invoice_gst_pct <= 100));
    // `);
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('grn_lines', 'idx_grn_lines_grn_id').catch(() => {});
    await queryInterface.removeIndex('grn_lines', 'idx_grn_lines_item_id').catch(() => {});
    await queryInterface.removeIndex('grn_lines', 'idx_grn_lines_receiving_area').catch(() => {});
    await queryInterface.removeIndex('grn_lines', 'idx_grn_lines_po_line_id').catch(() => {});
    await queryInterface.dropTable('grn_lines');
  },
};