'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('product_uoms', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },

      // scope
      product_id: { type: Sequelize.INTEGER, allowNull: false },
      variant_id: { type: Sequelize.INTEGER, allowNull: true }, // NULL = applies to all variants of the product

      // data
      sell_uom: { type: Sequelize.STRING(16), allowNull: false },
      to_base_factor: { type: Sequelize.DECIMAL(10,3), allowNull: false },
      catch_weight: { type: Sequelize.TINYINT, allowNull: false, defaultValue: 0 },
      avg_piece_weight: { type: Sequelize.DECIMAL(10,3), allowNull: true },

      // timestamps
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
    await queryInterface.addConstraint('product_uoms', {
      fields: ['product_id'],
      type: 'foreign key',
      name: 'fk_productuom_product',
      references: { table: 'products', field: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    await queryInterface.addConstraint('product_uoms', {
      fields: ['variant_id'],
      type: 'foreign key',
      name: 'fk_productuom_variant',
      references: { table: 'product_variants', field: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    // Scoped unique: only one row per (product, variant-scope, uom)
    await queryInterface.addConstraint('product_uoms', {
      fields: ['product_id', 'variant_id', 'sell_uom'],
      type: 'unique',
      name: 'uq_product_uom_scoped',
    });

    // Helpful indexes
    await queryInterface.addIndex('product_uoms', ['product_id', 'variant_id'], { name: 'idx_productuom_prod_var' });
    await queryInterface.addIndex('product_uoms', ['product_id'], { name: 'idx_productuom_product' });

    // (Optional) DB-level check (uncomment if your DB supports CHECK constraints and you want it)
    // await queryInterface.addConstraint('product_uoms', {
    //   fields: ['to_base_factor'],
    //   type: 'check',
    //   name: 'chk_uom_factor_positive',
    //   where: { to_base_factor: { [Sequelize.Op.gt]: 0 } },
    // });
  },

  async down(queryInterface) {
    // Remove indexes/constraints before dropping
    await queryInterface.removeIndex('product_uoms', 'idx_productuom_product').catch(() => {});
    await queryInterface.removeIndex('product_uoms', 'idx_productuom_prod_var').catch(() => {});
    // If you uncommented the CHECK, remove it here:
    // await queryInterface.removeConstraint('product_uoms', 'chk_uom_factor_positive').catch(() => {});
    await queryInterface.removeConstraint('product_uoms', 'uq_product_uom_scoped').catch(() => {});
    await queryInterface.removeConstraint('product_uoms', 'fk_productuom_variant').catch(() => {});
    await queryInterface.removeConstraint('product_uoms', 'fk_productuom_product').catch(() => {});
    await queryInterface.dropTable('product_uoms');
  },
};