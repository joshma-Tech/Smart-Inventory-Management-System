"use strict";

module.exports = {
  async up(queryInterface, Sequelize) {
    // 1) Drop PurchaseOrders table if it exists
    await queryInterface.dropTable('PurchaseOrders', { cascade: true }).catch(() => {});

    // 2) Remove columns from Suppliers
    const cols = ['payment_term','payment_method','bank_name','bank_account_no'];
    for (const c of cols) {
      await queryInterface.removeColumn('Suppliers', c).catch(() => {});
    }
  },

  async down(queryInterface, Sequelize) {
    // Recreate the columns on Suppliers (types match your previous design)
    await queryInterface.addColumn('Suppliers', 'payment_term',   { type: Sequelize.STRING, allowNull: true });
    await queryInterface.addColumn('Suppliers', 'payment_method', { type: Sequelize.STRING, allowNull: true });
    await queryInterface.addColumn('Suppliers', 'bank_name',      { type: Sequelize.STRING, allowNull: true });
    await queryInterface.addColumn('Suppliers', 'bank_account_no',{ type: Sequelize.STRING, allowNull: true });

    // Recreate PurchaseOrders minimal stub (only if you ever need to undo)
    await queryInterface.createTable('PurchaseOrders', {
      id: { type: Sequelize.INTEGER, autoIncrement: true, primaryKey: true },
      supplier_id: { type: Sequelize.INTEGER, allowNull: false },
      createdAt: { type: Sequelize.DATE, allowNull: false },
      updatedAt: { type: Sequelize.DATE, allowNull: false },
    });
  }
};