'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_lines', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },

      po_id: { type: Sequelize.BIGINT, allowNull: false },
      line_no: { type: Sequelize.INTEGER, allowNull: false },

      product_id: { type: Sequelize.BIGINT, allowNull: true },
      product_sku: { type: Sequelize.STRING(64), allowNull: true },
      product_name: { type: Sequelize.STRING(255), allowNull: false },

      hsn: { type: Sequelize.STRING(16), allowNull: true },
      uom_id: { type: Sequelize.BIGINT, allowNull: true },

      qty: { type: Sequelize.DECIMAL(14,3), allowNull: false, defaultValue: 0 },
      unit_price: { type: Sequelize.DECIMAL(14,4), allowNull: false, defaultValue: 0 },

      discount_type: { type: Sequelize.ENUM('NONE','PERCENT','AMOUNT'), allowNull: false, defaultValue: 'NONE' },
      discount_value: { type: Sequelize.DECIMAL(14,4), allowNull: false, defaultValue: 0 },

      tax_pct: { type: Sequelize.DECIMAL(5,2), allowNull: false, defaultValue: 0 },

      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

   await queryInterface.addIndex('purchase_order_lines', ['po_id'], { name: 'idx_purchase_order_lines_po_id' });
    // Keep line numbers unique within a PO
    await queryInterface.addConstraint('purchase_order_lines', {
      fields: ['po_id', 'line_no'],
      type: 'unique',
      name: 'uq_polines_po_line',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeConstraint('purchase_order_lines', 'uq_polines_po_line').catch(() => {});
    await queryInterface.removeIndex('purchase_order_lines', ['po_id']).catch(() => {});
    await queryInterface.dropTable('purchase_order_lines');
    // Postgres-only cleanup; harmless on MySQL
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_purchase_order_lines_discount_type").catch(() => {});
  },
};