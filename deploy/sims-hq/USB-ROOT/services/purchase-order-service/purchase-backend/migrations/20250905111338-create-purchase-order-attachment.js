'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_attachments', {
      id: { type: Sequelize.BIGINT, allowNull: false, autoIncrement: true, primaryKey: true },

      po_id: { type: Sequelize.BIGINT, allowNull: false },

      note: { type: Sequelize.TEXT, allowNull: true },
      terms_and_conditions: { type: Sequelize.TEXT, allowNull: true },

      transporter_name: { type: Sequelize.STRING(160), allowNull: true },
      lr_number: { type: Sequelize.STRING(60), allowNull: true },
      vehicle_number: { type: Sequelize.STRING(32), allowNull: true },
      eway_bill_no: { type: Sequelize.STRING(64), allowNull: true },

      attachment_url: { type: Sequelize.TEXT, allowNull: true },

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

    await queryInterface.addIndex('purchase_order_attachments', ['po_id', 'created_at']);
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('purchase_order_attachments', ['po_id', 'created_at']).catch(() => {});
    await queryInterface.dropTable('purchase_order_attachments');
  },
};