'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_charges', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.BIGINT },

      po_id: { type: Sequelize.BIGINT, allowNull: false }, // FK to purchase_orders.id

      label: { type: Sequelize.STRING(120), allowNull: false }, // "Transport", "Packing", ...

      amount: { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 }, // raw input
      gst_rate: { type: Sequelize.DECIMAL(5,2), allowNull: false, defaultValue: 0 }, // 0,5,12,18,28
      tax_inclusive: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false }, // amount includes tax?

      taxable_amount: { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 }, // computed base
      tax_amount: { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },     // computed tax
      total_amount: { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },   // base + tax

      sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },

      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    await queryInterface.addIndex('purchase_order_charges', ['po_id', 'sort_order']);
    await queryInterface.addIndex('purchase_order_charges', ['po_id']);
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('purchase_order_charges', ['po_id', 'sort_order']).catch(() => {});
    await queryInterface.removeIndex('purchase_order_charges', ['po_id']).catch(() => {});
    await queryInterface.dropTable('purchase_order_charges');
  },
};