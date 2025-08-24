'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('product_variants', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      product_id: { type: Sequelize.INTEGER, allowNull: false },
      // NEW: FK to Colors
      color_id: { type: Sequelize.INTEGER, allowNull: true },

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

    // FKs
    await queryInterface.addConstraint('product_variants', {
      fields: ['product_id'],
      type: 'foreign key',
      name: 'fk_variant_product',
      references: { table: 'products', field: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });
    await queryInterface.addConstraint('product_variants', {
      fields: ['color_id'],
      type: 'foreign key',
      name: 'fk_variant_color',
      references: { table: 'Colors', field: 'id' },
      onDelete: 'SET NULL',
      onUpdate: 'CASCADE',
    });

    // Unique colour per product (kept so frontend continues to work)
    await queryInterface.addConstraint('product_variants', {
      fields: ['product_id', 'colour'],
      type: 'unique',
      name: 'uq_variant_product_colour',
    });

    // Indexes
    await queryInterface.addIndex('product_variants', ['product_id'], { name: 'idx_variant_product' });
    await queryInterface.addIndex('product_variants', ['color_id'], { name: 'idx_variant_color' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('product_variants', 'idx_variant_color').catch(() => {});
    await queryInterface.removeIndex('product_variants', 'idx_variant_product').catch(() => {});
    await queryInterface.removeConstraint('product_variants', 'uq_variant_product_colour').catch(() => {});
    await queryInterface.removeConstraint('product_variants', 'fk_variant_color').catch(() => {});
    await queryInterface.removeConstraint('product_variants', 'fk_variant_product').catch(() => {});
    await queryInterface.dropTable('product_variants');
  },
};