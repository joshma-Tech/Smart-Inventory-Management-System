'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('hsn_gst_map', {
      hsn_code: { type: Sequelize.CHAR(6), allowNull: false, primaryKey: true },
      gst_rate: { type: Sequelize.DECIMAL(5,2), allowNull: false },
      description: { type: Sequelize.STRING(255), allowNull: true }, // NEW
      createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('hsn_gst_map');
  },
};