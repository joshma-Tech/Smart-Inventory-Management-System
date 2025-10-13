'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('PutawaySplits', {
      id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      // FK → PutawayBatches.id
      batch_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'PutawayBatches', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'CASCADE', // deleting a batch removes its splits
      },

      // FK → Locations.id
      to_location_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'Locations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT', // locations are archived, not deleted
      },

      qty_nos: {
        type: Sequelize.DECIMAL(18, 3),
        allowNull: false,
      },

      status_flag: {
        type: Sequelize.ENUM('NORMAL', 'DAMAGED', 'REJECTED'),
        allowNull: false,
        defaultValue: 'NORMAL',
      },

      note: {
        type: Sequelize.STRING(512),
        allowNull: true,
      },

      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    await queryInterface.addIndex('PutawaySplits', ['batch_id'], { name: 'idx_putawaysplits_batch' });
    await queryInterface.addIndex('PutawaySplits', ['to_location_id'], { name: 'idx_putawaysplits_location' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('PutawaySplits', 'idx_putawaysplits_location').catch(() => {});
    await queryInterface.removeIndex('PutawaySplits', 'idx_putawaysplits_batch').catch(() => {});
    await queryInterface.dropTable('PutawaySplits');
  },
};