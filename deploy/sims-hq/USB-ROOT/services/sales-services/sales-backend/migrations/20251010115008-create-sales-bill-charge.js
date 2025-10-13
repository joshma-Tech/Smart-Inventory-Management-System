// migrations/XXXXXXXXXXXXXX-create-sales-bill-charges.js
'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sales_bill_charges', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.BIGINT },

      bill_id: { type: Sequelize.BIGINT, allowNull: false },
      label: { type: Sequelize.STRING(120), allowNull: false },

      // user input
      amount: { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },

      // GST slab
      gst_rate: { type: Sequelize.DECIMAL(5,2), allowNull: false, defaultValue: 0 },

      // inclusive?
      tax_inclusive: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },

      // computed
      taxable_amount: { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      tax_amount:     { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      total_amount:   { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },

      sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },

      // timestamps (underscored)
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

    // indexes
    await queryInterface.addIndex('sales_bill_charges', ['bill_id', 'sort_order'], {
      name: 'ix_sbc_bill_sort',
    });
    await queryInterface.addIndex('sales_bill_charges', ['bill_id'], {
      name: 'ix_sbc_bill',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('sales_bill_charges', 'ix_sbc_bill_sort').catch(() => {});
    await queryInterface.removeIndex('sales_bill_charges', 'ix_sbc_bill').catch(() => {});
    await queryInterface.dropTable('sales_bill_charges');
  },
};