'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_audit', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },

      po_id: { type: Sequelize.BIGINT, allowNull: false },
      action: { type: Sequelize.STRING(40), allowNull: false },
      actor_id: { type: Sequelize.BIGINT, allowNull: true },
      ip: { type: Sequelize.STRING(64), allowNull: true },
      old_value: { type: Sequelize.JSON, allowNull: true },
      new_value: { type: Sequelize.JSON, allowNull: true },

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

    await queryInterface.addIndex('purchase_order_audit', ['po_id', 'created_at']);
    await queryInterface.addIndex('purchase_order_audit', ['action']);
  },

  async down(queryInterface) {
    await queryInterface.dropTable('purchase_order_audit');
  },
};