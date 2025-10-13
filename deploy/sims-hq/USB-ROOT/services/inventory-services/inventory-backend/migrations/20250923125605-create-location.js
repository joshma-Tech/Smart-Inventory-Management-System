'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('Locations', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.BIGINT },

      parent_id: {
        type: Sequelize.BIGINT,
        allowNull: true,
        references: { model: 'Locations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL'
      },

      // FLOOR | ZONE | RACK | SHELF
      type: { type: Sequelize.ENUM('FLOOR', 'ZONE', 'RACK', 'SHELF'), allowNull: false },

      name: { type: Sequelize.STRING(128), allowNull: false },

      // e.g. "/12/45"
      path: { type: Sequelize.STRING(255), allowNull: false, defaultValue: '/' },

      // 0=FLOOR, 1=ZONE, 2=RACK, 3=SHELF
      depth: { type: Sequelize.TINYINT, allowNull: false, defaultValue: 0 },

      full_code: { type: Sequelize.STRING(128), allowNull: false },
      barcode: { type: Sequelize.STRING(64), allowNull: true },
      external_id: { type: Sequelize.STRING(64), allowNull: true },
      is_active: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: true },

      createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.fn('NOW') }
    });

    await queryInterface.addConstraint('Locations', {
      fields: ['full_code'],
      type: 'unique',
      name: 'uq_loc_full_code'
    });

    await queryInterface.addConstraint('Locations', {
      fields: ['parent_id', 'type', 'name'],
      type: 'unique',
      name: 'uq_loc_parent_type_name'
    });

    await queryInterface.addIndex('Locations', ['type'], { name: 'idx_loc_type' });
    await queryInterface.addIndex('Locations', ['path'], { name: 'idx_loc_path' });
  },

  async down(queryInterface) {
    await queryInterface.dropTable('Locations');
  }
};