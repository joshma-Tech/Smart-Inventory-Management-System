'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('departments', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER },
      name: { type: Sequelize.STRING(100), allowNull: false, unique: true },

      createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    });

    // Optional named unique index (nice for clarity)
    await queryInterface.addIndex('departments', ['name'], {
      unique: true,
      name: 'uq_departments_name',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('departments', 'uq_departments_name').catch(() => {});
    await queryInterface.dropTable('departments');
  },
};