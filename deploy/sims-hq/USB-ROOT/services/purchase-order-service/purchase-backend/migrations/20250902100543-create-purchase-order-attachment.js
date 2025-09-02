'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_attachments', {
      id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true },

      po_id: { type: Sequelize.BIGINT, allowNull: false },

      kind: { type: Sequelize.STRING(20), allowNull: false, defaultValue: 'other' },

      file_url: { type: Sequelize.TEXT, allowNull: false },
      caption: { type: Sequelize.STRING(255), allowNull: true },
      uploaded_by: { type: Sequelize.BIGINT, allowNull: true },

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
    await queryInterface.dropTable('purchase_order_attachments');
  },
};