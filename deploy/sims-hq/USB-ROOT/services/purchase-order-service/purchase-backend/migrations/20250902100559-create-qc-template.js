'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_templates', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },
      name: { type: Sequelize.STRING(120), allowNull: false },
      scope: {
        type: Sequelize.ENUM('HEADER', 'LINE'),
        allowNull: false,
        defaultValue: 'HEADER',
      },
      description: { type: Sequelize.TEXT, allowNull: true },
      active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },

      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await queryInterface.addIndex('qc_templates', ['active', 'scope']);
    await queryInterface.addIndex('qc_templates', ['name']);
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('qc_templates', ['active', 'scope']).catch(() => {});
    await queryInterface.removeIndex('qc_templates', ['name']).catch(() => {});
    await queryInterface.dropTable('qc_templates');
    // harmless on MySQL; keeps Postgres-friendly projects tidy
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_qc_templates_scope").catch(() => {});
  },
};