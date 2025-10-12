// migrations/XXXXXXXXXXXXXX-create-sales-receipts.js
'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sales_receipts', {
      id:               { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.BIGINT },

      bill_id:          { type: Sequelize.BIGINT, allowNull: false },

      payment_mode:     { type: Sequelize.STRING(30), allowNull: false },     // CASH/UPI/CARD/BANK
      amount:           { type: Sequelize.DECIMAL(14,2), allowNull: false },
      reference_no:     { type: Sequelize.STRING(80), allowNull: true },
      notes:            { type: Sequelize.STRING(255), allowNull: true },

      paid_at:          { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      created_by_user_id:{ type: Sequelize.BIGINT, allowNull: true },

      created_at:       { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at:       { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await queryInterface.addIndex('sales_receipts', ['bill_id', 'paid_at'], { name: 'ix_sr_bill_paid' });
    await queryInterface.addIndex('sales_receipts', ['payment_mode', 'paid_at'], { name: 'ix_sr_mode_paid' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('sales_receipts', 'ix_sr_mode_paid').catch(() => {});
    await queryInterface.removeIndex('sales_receipts', 'ix_sr_bill_paid').catch(() => {});
    await queryInterface.dropTable('sales_receipts');
  }
};