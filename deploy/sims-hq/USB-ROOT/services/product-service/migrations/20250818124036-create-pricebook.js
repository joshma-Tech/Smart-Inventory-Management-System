'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('pricebook', {
      id: { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },

      product_id: { type: Sequelize.INTEGER, allowNull: false },
      variant_id: { type: Sequelize.INTEGER, allowNull: true },

      sell_uom: { type: Sequelize.STRING(16), allowNull: false },
      mrp_inclusive: { type: Sequelize.DECIMAL(12, 2), allowNull: false },

      loss_floor_inclusive: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
      loss_floor_pct:       { type: Sequelize.DECIMAL(6, 2),  allowNull: true },

      is_active: { type: Sequelize.TINYINT, allowNull: false, defaultValue: 1 }, // BOOLEAN in model

      createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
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
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    // Uniqueness: one row per (product, variant, UOM, MRP)
    await queryInterface.addConstraint('pricebook', {
      fields: ['product_id', 'variant_id', 'sell_uom', 'mrp_inclusive'],
      type: 'unique',
      name: 'uq_pricebook_prod_variant_uom_mrp',
    });

    // Helpful indexes
    await queryInterface.addIndex('pricebook', ['product_id'], { name: 'idx_pricebook_product' });
    await queryInterface.addIndex('pricebook', ['variant_id'], { name: 'idx_pricebook_variant' });
    await queryInterface.addIndex('pricebook', ['sell_uom'],   { name: 'idx_pricebook_uom' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('pricebook', 'idx_pricebook_uom').catch(() => {});
    await queryInterface.removeIndex('pricebook', 'idx_pricebook_variant').catch(() => {});
    await queryInterface.removeIndex('pricebook', 'idx_pricebook_product').catch(() => {});
    await queryInterface.removeConstraint('pricebook', 'uq_pricebook_prod_variant_uom_mrp').catch(() => {});
    await queryInterface.removeConstraint('pricebook', 'fk_pricebook_variant').catch(() => {});
    await queryInterface.removeConstraint('pricebook', 'fk_pricebook_product').catch(() => {});
    await queryInterface.dropTable('pricebook');
  }
};