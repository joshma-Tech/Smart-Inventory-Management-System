'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('product_supplier_links', {
      id:            { type: Sequelize.INTEGER, allowNull: false, autoIncrement: true, primaryKey: true },
      product_id:    { type: Sequelize.INTEGER, allowNull: false },
      supplier_id:   { type: Sequelize.INTEGER, allowNull: false },  // external ID from supplier-service
      is_primary:    { type: Sequelize.TINYINT, allowNull: false, defaultValue: 0 },
      locked_by_po:  { type: Sequelize.TINYINT, allowNull: false, defaultValue: 0 },

      createdAt:     { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt:     { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    });

    // FK → products(id)
    await queryInterface.addConstraint('product_supplier_links', {
      fields: ['product_id'],
      type: 'foreign key',
      name: 'fk_psl_product',
      references: { table: 'products', field: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    // unique pair (same supplier cannot be linked twice to same product)
    await queryInterface.addConstraint('product_supplier_links', {
      fields: ['product_id', 'supplier_id'],
      type: 'unique',
      name: 'uq_psl_product_supplier',
    });

    // helpful indexes
    await queryInterface.addIndex('product_supplier_links', ['product_id'], { name: 'idx_psl_product' });
    await queryInterface.addIndex('product_supplier_links', ['supplier_id'], { name: 'idx_psl_supplier' });
    await queryInterface.addIndex('product_supplier_links', ['product_id', 'is_primary'], { name: 'idx_psl_product_primary' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('product_supplier_links', 'idx_psl_product_primary').catch(() => {});
    await queryInterface.removeIndex('product_supplier_links', 'idx_psl_supplier').catch(() => {});
    await queryInterface.removeIndex('product_supplier_links', 'idx_psl_product').catch(() => {});
    await queryInterface.removeConstraint('product_supplier_links', 'uq_psl_product_supplier').catch(() => {});
    await queryInterface.removeConstraint('product_supplier_links', 'fk_psl_product').catch(() => {});
    await queryInterface.dropTable('product_supplier_links');
  },
};