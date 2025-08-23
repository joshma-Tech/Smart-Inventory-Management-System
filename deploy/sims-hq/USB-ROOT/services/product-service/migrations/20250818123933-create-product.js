// services/product-service/migrations/XXXX-create-products.js
'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('products', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },

      barcode: { type: Sequelize.STRING(64), allowNull: true, unique: true },
      name: { type: Sequelize.STRING(255), allowNull: false },
      shortcut_code: { type: Sequelize.STRING(64), allowNull: true, unique: true },

      // FK ids to local meta tables
      department_id: {
        type: Sequelize.INTEGER, allowNull: false,
        references: { model: 'departments', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'RESTRICT',
      },
      category_id: {
        type: Sequelize.INTEGER, allowNull: false,
        references: { model: 'categories', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'RESTRICT',
      },
      brand_id: {
        type: Sequelize.INTEGER, allowNull: false,
        references: { model: 'brands', key: 'id' },
        onUpdate: 'CASCADE', onDelete: 'RESTRICT',
      },

      hsn_code: { type: Sequelize.CHAR(6), allowNull: false },
      gst_rate: { type: Sequelize.DECIMAL(5,2), allowNull: false },

      createdAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updatedAt: { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
    });

    await queryInterface.addIndex('products', ['hsn_code'], { name: 'idx_products_hsn_code' });
    await queryInterface.addIndex('products', ['brand_id'], { name: 'idx_products_brand' });
    await queryInterface.addIndex('products', ['department_id'], { name: 'idx_products_department' });
    await queryInterface.addIndex('products', ['category_id'], { name: 'idx_products_category' });
    await queryInterface.addIndex('products', ['name', 'brand_id', 'category_id'], { name: 'idx_products_dup_soft' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('products', 'idx_products_dup_soft').catch(() => {});
    await queryInterface.removeIndex('products', 'idx_products_category').catch(() => {});
    await queryInterface.removeIndex('products', 'idx_products_department').catch(() => {});
    await queryInterface.removeIndex('products', 'idx_products_brand').catch(() => {});
    await queryInterface.removeIndex('products', 'idx_products_hsn_code').catch(() => {});
    await queryInterface.dropTable('products');
  },
};