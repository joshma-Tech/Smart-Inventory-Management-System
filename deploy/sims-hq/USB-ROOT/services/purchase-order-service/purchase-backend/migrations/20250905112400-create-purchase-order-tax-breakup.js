'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_tax_breakup', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },

      // FK → purchase_orders.id
      po_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'purchase_orders', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },

      // GST slab (0, 5, 12, 18, 28…)
      rate: { type: Sequelize.DECIMAL(5,2), allowNull: false },

      // CGST / SGST / IGST
      component: {
        type: Sequelize.ENUM('CGST', 'SGST', 'IGST'),
        allowNull: false,
      },

      // Base for this slab coming from lines/charges
      taxable_amount: {
        type: Sequelize.DECIMAL(14,2),
        allowNull: false,
        defaultValue: 0,
      },

      // Tax for this slab+component
      tax_amount: {
        type: Sequelize.DECIMAL(14,2),
        allowNull: false,
        defaultValue: 0,
      },

      // Origin (item line or extra charge)
      source: {
        type: Sequelize.ENUM('LINE', 'CHARGE'),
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

    // Indexes
    await queryInterface.addIndex('purchase_order_tax_breakup', ['po_id']);
    await queryInterface.addIndex('purchase_order_tax_breakup', ['po_id', 'rate', 'component']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('purchase_order_tax_breakup', ['po_id']).catch(() => {});
    await queryInterface.removeIndex('purchase_order_tax_breakup', ['po_id', 'rate', 'component']).catch(() => {});
    await queryInterface.dropTable('purchase_order_tax_breakup');

    // Cleanup enums for Postgres (harmless no-op on MySQL)
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_purchase_order_tax_breakup_component").catch(() => {});
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_purchase_order_tax_breakup_source").catch(() => {});
  },
};