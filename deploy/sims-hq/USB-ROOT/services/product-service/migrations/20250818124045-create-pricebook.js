'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('pricebook', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      product_variant_id: { type: Sequelize.INTEGER, allowNull: false },
      sell_uom: { type: Sequelize.STRING(16), allowNull: false },
      base_price_excl: { type: Sequelize.DECIMAL(12,2), allowNull: false },
      effective_from: { type: Sequelize.DATEONLY, allowNull: false },
      has_mrp_sticker: { type: Sequelize.TINYINT, allowNull: false, defaultValue: 0 },
      loss_indicator_price: { type: Sequelize.DECIMAL(12,2), allowNull: true },
      target_margin_pct: { type: Sequelize.DECIMAL(6,2), allowNull: true },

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

    // FK → product_variants(id)
    await queryInterface.addConstraint('pricebook', {
      fields: ['product_variant_id'],
      type: 'foreign key',
      name: 'fk_pricebook_variant',
      references: { table: 'product_variants', field: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    // Unique price row per (variant, uom, date)
    await queryInterface.addConstraint('pricebook', {
      fields: ['product_variant_id', 'sell_uom', 'effective_from'],
      type: 'unique',
      name: 'uq_pricebook_variant_uom_date',
    });

    // Lookup speed
    await queryInterface.addIndex('pricebook', ['product_variant_id'], { name: 'idx_pricebook_variant' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('pricebook', 'idx_pricebook_variant').catch(() => {});
    await queryInterface.removeConstraint('pricebook', 'uq_pricebook_variant_uom_date').catch(() => {});
    await queryInterface.removeConstraint('pricebook', 'fk_pricebook_variant').catch(() => {});
    await queryInterface.dropTable('pricebook');
  },
};