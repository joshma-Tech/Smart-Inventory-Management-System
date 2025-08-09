'use strict';

module.exports = {
  async up (queryInterface, Sequelize) {
    // add FK to Suppliers(id)
    await queryInterface.addConstraint('PurchaseOrders', {
      fields: ['supplier_id'],
      type: 'foreign key',
      name: 'fk_purchaseorders_supplier', // custom name
      references: { table: 'Suppliers', field: 'id' },
      onUpdate: 'CASCADE',
      onDelete: 'RESTRICT'
    });

    // add useful indexes
    await queryInterface.addIndex('PurchaseOrders', ['supplier_id'], { name: 'ix_po_supplier' });
    await queryInterface.addIndex('PurchaseOrders', ['status'], { name: 'ix_po_status' });
    await queryInterface.addIndex('PurchaseOrders', ['order_date'], { name: 'ix_po_order_date' });
  },

  async down (queryInterface, Sequelize) {
    await queryInterface.removeIndex('PurchaseOrders', 'ix_po_order_date');
    await queryInterface.removeIndex('PurchaseOrders', 'ix_po_status');
    await queryInterface.removeIndex('PurchaseOrders', 'ix_po_supplier');
    await queryInterface.removeConstraint('PurchaseOrders', 'fk_purchaseorders_supplier');
  }
};