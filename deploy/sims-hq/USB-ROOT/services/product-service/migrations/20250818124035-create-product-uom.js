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
      sell_uom:        { type: Sequelize.STRING(16), allowNull: false },
      to_base_factor:  { type: Sequelize.DECIMAL(12,6), allowNull: false }, // higher precision
      catch_weight:    { type: Sequelize.TINYINT, allowNull: false, defaultValue: 0 },
      avg_piece_weight:{ type: Sequelize.DECIMAL(12,6), allowNull: true },  // higher precision

      // timestamps
      createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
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

    // unique per scope
    await queryInterface.addConstraint('product_uoms', {
      fields: ['product_id', 'variant_id', 'sell_uom'],
      type: 'unique',
      name: 'uq_product_uom_scoped',
    });

    // helpful indexes
    await queryInterface.addIndex('product_uoms', ['product_id', 'variant_id'], { name: 'idx_productuom_prod_var' });
    await queryInterface.addIndex('product_uoms', ['product_id'], { name: 'idx_productuom_product' });

    // (Optional, MySQL 8+ only) DB-level check:
    // await queryInterface.addConstraint('product_uoms', {
    //   fields: ['to_base_factor'],
    //   type: 'check',
    //   name: 'chk_uom_factor_positive',
    //   where: { to_base_factor: { [Sequelize.Op.gt]: 0 } },
    // });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('product_uoms', 'idx_productuom_product').catch(() => {});
    await queryInterface.removeIndex('product_uoms', 'idx_productuom_prod_var').catch(() => {});
    await queryInterface.removeConstraint('product_uoms', 'uq_product_uom_scoped').catch(() => {});
    await queryInterface.removeConstraint('product_uoms', 'fk_productuom_variant').catch(() => {});
    await queryInterface.removeConstraint('product_uoms', 'fk_productuom_product').catch(() => {});
    await queryInterface.dropTable('product_uoms');
  },
};