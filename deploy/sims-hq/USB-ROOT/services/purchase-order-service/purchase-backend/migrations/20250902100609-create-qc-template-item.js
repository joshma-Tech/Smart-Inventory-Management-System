'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('qc_template_items', {
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true },
      template_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'qc_templates', key: 'id' },
        onDelete: 'CASCADE',
        onUpdate: 'CASCADE',
      },
      label: { type: Sequelize.STRING(200), allowNull: false },
      check_type: {
        type: Sequelize.ENUM('BOOLEAN','NUMBER','TEXT','RANGE','SELECT'),
        allowNull: false,
        defaultValue: 'BOOLEAN',
      },
      required: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      tolerance_min: { type: Sequelize.DECIMAL(12,4), allowNull: true },
      tolerance_max: { type: Sequelize.DECIMAL(12,4), allowNull: true },
      options: { type: Sequelize.JSON, allowNull: true },
      sort_order: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 1 },

      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await queryInterface.addIndex('qc_template_items', ['template_id', 'sort_order']);
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('qc_template_items', ['template_id', 'sort_order']).catch(() => {});
    await queryInterface.dropTable('qc_template_items');
    // clean up ENUM for non-MySQL dialects (safe no-op on MySQL)
    await queryInterface.sequelize.query("DROP TYPE IF EXISTS enum_qc_template_items_check_type").catch(() => {});
  },
};