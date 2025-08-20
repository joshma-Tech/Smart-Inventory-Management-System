'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('products', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },

      // server fills if null (e.g., P00000042)
      barcode: { type: Sequelize.STRING(64), allowNull: true, unique: true },

      name: { type: Sequelize.STRING(255), allowNull: false },
      shortcut_code: { type: Sequelize.STRING(64), allowNull: true, unique: true },
      size: { type: Sequelize.STRING(64), allowNull: true },
      product_group: { type: Sequelize.STRING(128), allowNull: true },

      // Step-1 base UOM
      base_uom: { type: Sequelize.ENUM('NOS', 'KGS'), allowNull: false },

      // IDs from Global service (no cross-DB FK)
      department_id: { type: Sequelize.INTEGER, allowNull: false },
      category_id: { type: Sequelize.INTEGER, allowNull: false },
      brand_id: { type: Sequelize.INTEGER, allowNull: false },

      // HSN → GST (gst_rate filled from hsn_gst_map in controller)
      hsn_code: { type: Sequelize.CHAR(6), allowNull: false },
      gst_rate: { type: Sequelize.DECIMAL(5,2), allowNull: false },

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

    // (Removed the FK to hsn_gst_map because that table is versioned)
    // Optional: add an index on hsn_code for filters/lookups
    await queryInterface.addIndex('products', ['hsn_code'], { name: 'idx_products_hsn_code' });

    // Indexes for filters & duplicate soft-check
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
    // (MySQL drops ENUM with table; if Postgres, you'd also drop the enum type here)
  },
};