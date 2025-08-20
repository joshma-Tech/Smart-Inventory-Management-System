'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // Create table with product-scoped schema
    await queryInterface.createTable('pricebook', {
      id: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },

      // NEW scope
      product_id: { type: Sequelize.INTEGER, allowNull: false },
      variant_id: { type: Sequelize.INTEGER, allowNull: true }, // nullable = applies at product level

      // Pricing
      sell_uom: { type: Sequelize.STRING(16), allowNull: false },
      base_price_excl: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      mrp_inclusive: { type: Sequelize.DECIMAL(12, 2), allowNull: true }, // optional but recommended

      // Schedule & flags
      effective_from: { type: Sequelize.DATEONLY, allowNull: false },
      has_mrp_sticker: { type: Sequelize.TINYINT, allowNull: false, defaultValue: 0 },

      // Floors / targets
      loss_indicator_price: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
      loss_indicator_pct: { type: Sequelize.DECIMAL(6, 2), allowNull: true },
      target_margin_pct: { type: Sequelize.DECIMAL(6, 2), allowNull: true },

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

    // FKs
    await queryInterface.addConstraint('pricebook', {
      fields: ['product_id'],
      type: 'foreign key',
      name: 'fk_pricebook_product',
      references: { table: 'products', field: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    await queryInterface.addConstraint('pricebook', {
      fields: ['variant_id'],
      type: 'foreign key',
      name: 'fk_pricebook_variant',
      references: { table: 'product_variants', field: 'id' },
      onDelete: 'CASCADE', // safe because variant_id is nullable; product-level rows use NULL
      onUpdate: 'CASCADE',
    });

    // Uniqueness per schedule
    await queryInterface.addConstraint('pricebook', {
      fields: ['product_id', 'variant_id', 'sell_uom', 'effective_from'],
      type: 'unique',
      name: 'uq_pricebook_prod_variant_uom_date',
    });

    // Helpful indexes
    await queryInterface.addIndex('pricebook', ['product_id'], { name: 'idx_pricebook_product' });
    await queryInterface.addIndex('pricebook', ['variant_id'], { name: 'idx_pricebook_variant' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('pricebook', 'idx_pricebook_variant').catch(() => {});
    await queryInterface.removeIndex('pricebook', 'idx_pricebook_product').catch(() => {});
    await queryInterface.removeConstraint('pricebook', 'uq_pricebook_prod_variant_uom_date').catch(() => {});
    await queryInterface.removeConstraint('pricebook', 'fk_pricebook_variant').catch(() => {});
    await queryInterface.removeConstraint('pricebook', 'fk_pricebook_product').catch(() => {});
    await queryInterface.dropTable('pricebook');
  },
};