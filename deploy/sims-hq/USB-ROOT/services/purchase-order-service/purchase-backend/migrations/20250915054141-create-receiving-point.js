// migrations/XXXXXX-create-receiving-point.js
'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('receiving_points', {
      id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },
      org_id: {
        type: Sequelize.BIGINT.UNSIGNED,
        allowNull: true,          // no FK – multi-tenant hint only
      },
      name: {
        type: Sequelize.STRING(120),
        allowNull: false,
      },
      type: {
        type: Sequelize.ENUM('dock', 'gate', 'area', 'other'),
        allowNull: true,
      },
      is_active: {
        type: Sequelize.TINYINT,
        allowNull: false,
        defaultValue: 1,
      },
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

    await queryInterface.addIndex('receiving_points', ['org_id', 'name'], {
      unique: true,
      name: 'uniq_receiving_points_org_name',
    });
    await queryInterface.addIndex('receiving_points', ['org_id', 'is_active'], {
      name: 'idx_receiving_points_org_active',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('receiving_points', 'uniq_receiving_points_org_name').catch(() => {});
    await queryInterface.removeIndex('receiving_points', 'idx_receiving_points_org_active').catch(() => {});
    await queryInterface.dropTable('receiving_points');
    // If on MySQL, no enum type to drop; ok to ignore.
  },
};