'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('product_variants', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      product_id: { type: Sequelize.INTEGER, allowNull: false },
      colour: { type: Sequelize.STRING(64), allowNull: false },
      image_url: { type: Sequelize.STRING(512), allowNull: true },
      description: { type: Sequelize.TEXT, allowNull: true },
      dimensions: { type: Sequelize.JSON, allowNull: true },

    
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

    // FK → products(id)
    await queryInterface.addConstraint('product_variants', {
      fields: ['product_id'],
      type: 'foreign key',
      name: 'fk_variant_product',
      references: { table: 'products', field: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    // Unique colour per product
    await queryInterface.addConstraint('product_variants', {
      fields: ['product_id', 'colour'],
      type: 'unique',
      name: 'uq_variant_product_colour',
    });

    // Lookups
    await queryInterface.addIndex('product_variants', ['product_id'], { name: 'idx_variant_product' });
    await queryInterface.addIndex('product_variants', ['product_id', 'is_active'], { name: 'idx_variants_product_active' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('product_variants', 'idx_variants_product_active').catch(() => {});
    await queryInterface.removeIndex('product_variants', 'idx_variant_product').catch(() => {});
    await queryInterface.removeConstraint('product_variants', 'uq_variant_product_colour').catch(() => {});
    await queryInterface.removeConstraint('product_variants', 'fk_variant_product').catch(() => {});
    await queryInterface.dropTable('product_variants');
  },
};