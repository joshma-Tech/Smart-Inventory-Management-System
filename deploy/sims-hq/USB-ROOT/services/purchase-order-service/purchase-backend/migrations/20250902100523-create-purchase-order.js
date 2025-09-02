'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_orders', {
      id: { type: Sequelize.BIGINT, autoIncrement: true, primaryKey: true },

      code: { type: Sequelize.STRING(30), allowNull: true, unique: true },

      status: {
        type: Sequelize.ENUM('draft', 'confirmed', 'cancelled', 'expired'),
        allowNull: false,
        defaultValue: 'draft',
      },

      supplier_id: { type: Sequelize.BIGINT, allowNull: false },
      supplier_name: { type: Sequelize.STRING(200), allowNull: true },

      supplier_gst_type_snapshot: {
        type: Sequelize.ENUM('registered', 'composition', 'unregistered', 'unknown'),
        allowNull: true,
      },

      bill_from_address: { type: Sequelize.TEXT, allowNull: true },

      ship_to_name: { type: Sequelize.STRING(200), allowNull: true },
      ship_to_address: { type: Sequelize.TEXT, allowNull: true },

      required_by_date: { type: Sequelize.DATEONLY, allowNull: true },
      valid_till: { type: Sequelize.DATEONLY, allowNull: true },

      currency: { type: Sequelize.STRING(10), allowNull: false, defaultValue: 'INR' },
      payment_terms: { type: Sequelize.TEXT, allowNull: true },

      notes_internal: { type: Sequelize.TEXT, allowNull: true },
      notes_vendor: { type: Sequelize.TEXT, allowNull: true },

      subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      discount_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      charges_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      grand_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      qc_mode: {
        type: Sequelize.ENUM('none', 'header', 'per_line'),
        allowNull: false,
        defaultValue: 'none',
      },

      created_by: { type: Sequelize.BIGINT, allowNull: false },
      approved_by: { type: Sequelize.BIGINT, allowNull: true },
      cancelled_by: { type: Sequelize.BIGINT, allowNull: true },

      confirmed_at: { type: Sequelize.DATE, allowNull: true },
      cancelled_at: { type: Sequelize.DATE, allowNull: true },
      expired_at: { type: Sequelize.DATE, allowNull: true },

      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP')
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP')
      },
    });

    await queryInterface.addIndex('purchase_orders', ['supplier_id', 'status', 'created_at']);
    await queryInterface.addIndex('purchase_orders', ['status', 'valid_till']);
    await queryInterface.addIndex('purchase_orders', ['created_at']);
  },

  async down(queryInterface /*, Sequelize */) {
    // For MySQL, enums are inline; just drop table.
    await queryInterface.dropTable('purchase_orders');
  },
};