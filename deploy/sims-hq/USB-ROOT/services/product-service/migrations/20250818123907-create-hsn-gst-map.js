'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('hsn_gst_map', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },

      hsn_code: { type: Sequelize.CHAR(6), allowNull: false },      // still referenced by products FK
      gst_rate: { type: Sequelize.DECIMAL(5,2), allowNull: false },
      description: { type: Sequelize.STRING(255), allowNull: true },

      // NEW: schedule
      effective_from: { type: Sequelize.DATEONLY, allowNull: false }, // YYYY-MM-DD
      effective_to:   { type: Sequelize.DATEONLY, allowNull: true },  // null = open-ended

      createdAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updatedAt: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
    });

    // Uniqueness: one row per (HSN, start date)
    await queryInterface.addConstraint('hsn_gst_map', {
      fields: ['hsn_code', 'effective_from'],
      type: 'unique',
      name: 'uq_hsn_from',
    });

    // Lookup index for fast “rate on date” queries
    await queryInterface.addIndex('hsn_gst_map', ['hsn_code', 'effective_from', 'effective_to'], {
      name: 'idx_hsn_lookup',
    });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('hsn_gst_map', 'idx_hsn_lookup').catch(() => {});
    await queryInterface.removeConstraint('hsn_gst_map', 'uq_hsn_from').catch(() => {});
    await queryInterface.dropTable('hsn_gst_map');
  },
};