'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_qc', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },

      po_id:      { type: Sequelize.BIGINT, allowNull: false },
      po_item_id: { type: Sequelize.BIGINT, allowNull: true }, // null => header level
      template_id:{ type: Sequelize.BIGINT, allowNull: false },

      scope: {
        type: Sequelize.ENUM('HEADER','LINE'),
        allowNull: false,
        defaultValue: 'HEADER',
      },

      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await queryInterface.addIndex('purchase_order_qc', ['po_id']);
    await queryInterface.addIndex('purchase_order_qc', ['po_id', 'po_item_id']);
    await queryInterface.addIndex('purchase_order_qc', ['po_id', 'scope']);
    await queryInterface.addIndex('purchase_order_qc', ['template_id']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('purchase_order_qc', ['po_id']).catch(() => {});
    await queryInterface.removeIndex('purchase_order_qc', ['po_id','po_item_id']).catch(() => {});
    await queryInterface.removeIndex('purchase_order_qc', ['po_id','scope']).catch(() => {});
    await queryInterface.removeIndex('purchase_order_qc', ['template_id']).catch(() => {});
    await queryInterface.dropTable('purchase_order_qc');
    // cleanup ENUM type name (harmless on MySQL if it doesn't exist)
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_purchase_order_qc_scope").catch(() => {});
  },
};