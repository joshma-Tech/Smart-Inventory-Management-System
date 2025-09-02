'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_charges', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },

      po_id: { type: Sequelize.BIGINT, allowNull: false },
      name: { type: Sequelize.STRING(80), allowNull: false },
      charge_type: { type: Sequelize.ENUM('FLAT', 'PERCENT'), allowNull: false, defaultValue: 'FLAT' },
      value: { type: Sequelize.DECIMAL(14,4), allowNull: false, defaultValue: 0 },
      tax_pct: { type: Sequelize.DECIMAL(5,2), allowNull: false, defaultValue: 0 },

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

    await queryInterface.addIndex('purchase_order_charges', ['po_id']);
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('purchase_order_charges', ['po_id']).catch(() => {});
    await queryInterface.dropTable('purchase_order_charges');
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_purchase_order_charges_charge_type").catch(() => {});
  },
};