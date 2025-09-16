'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    // MAIN TABLE
    await queryInterface.createTable('purchase_orders', {
      // Header
      id: { type: Sequelize.BIGINT, primaryKey: true, autoIncrement: true, allowNull: false },
      po_number_code: { type: Sequelize.STRING(30), allowNull: true, unique: true },           // GST series
      local_purchase_po_number: { type: Sequelize.STRING(30), allowNull: true, unique: true }, // NON_GST series
      status: {
        type: Sequelize.ENUM('draft', 'confirmed', 'cancelled', 'expired'),
        allowNull: false,
        defaultValue: 'draft',
      },
      tax_regime: {
        type: Sequelize.ENUM('GST', 'NON_GST'),
        allowNull: false,
        defaultValue: 'GST',
      },

      // Dates
      po_date: { type: Sequelize.DATEONLY, allowNull: true },
      required_by_date: { type: Sequelize.DATEONLY, allowNull: true },
      valid_till: { type: Sequelize.DATEONLY, allowNull: true },

      // Supplier snapshot
      supplier_id: { type: Sequelize.BIGINT, allowNull: false },
      supplier_name: { type: Sequelize.STRING(200), allowNull: true },
      supplier_tax_id: { type: Sequelize.STRING(50), allowNull: true },
      supplier_contact_first_name: { type: Sequelize.STRING(100), allowNull: true },
      supplier_contact_last_name: { type: Sequelize.STRING(100), allowNull: true },
      supplier_email: { type: Sequelize.STRING(160), allowNull: true },
      supplier_phone: { type: Sequelize.STRING(40), allowNull: true },

      // Ship-from
      ship_from_street: { type: Sequelize.STRING(255), allowNull: true },
      ship_from_city: { type: Sequelize.STRING(120), allowNull: true },
      ship_from_state: { type: Sequelize.STRING(120), allowNull: true },
      ship_from_postal_code: { type: Sequelize.STRING(20), allowNull: true },
      ship_from_country: { type: Sequelize.STRING(120), allowNull: true },

      // Ship-to
      ship_to_street: { type: Sequelize.STRING(255), allowNull: true },
      ship_to_city: { type: Sequelize.STRING(120), allowNull: true },
      ship_to_state: { type: Sequelize.STRING(120), allowNull: true },
      ship_to_postal_code: { type: Sequelize.STRING(20), allowNull: true },
      ship_to_country: { type: Sequelize.STRING(120), allowNull: true },

      // Bill-level discount
      bill_discount_scope: { type: Sequelize.ENUM('BEFORE_TAX', 'AFTER_TAX'), allowNull: true },
      bill_discount_type: {
        type: Sequelize.ENUM('NONE', 'PERCENT', 'AMOUNT'),
        allowNull: false,
        defaultValue: 'NONE',
      },
      bill_discount_value: { type: Sequelize.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
      bill_discount_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Rounding
      auto_round_off: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      round_off: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Totals (computed & stored)
      items_subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      items_tax: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      charges_subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      charges_tax: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      taxable_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total_before_round: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      grand_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Workflow / audit
      qc_mode: {
        type: Sequelize.ENUM('none', 'header', 'per_line'),
        allowNull: false,
        defaultValue: 'none',
      },
      created_by_user_id: { type: Sequelize.BIGINT, allowNull: false, defaultValue: 0 },
      updated_by_user_id: { type: Sequelize.BIGINT, allowNull: true },
      approved_by: { type: Sequelize.BIGINT, allowNull: true },
      cancelled_by: { type: Sequelize.BIGINT, allowNull: true },
      confirmed_at: { type: Sequelize.DATE, allowNull: true },
      cancelled_at: { type: Sequelize.DATE, allowNull: true },
      expired_at: { type: Sequelize.DATE, allowNull: true },

      // Timestamps
      created_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        type: Sequelize.DATE,
        allowNull: false,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    // INDEXES
    await queryInterface.addIndex('purchase_orders', ['tax_regime']);
    await queryInterface.addIndex('purchase_orders', ['status', 'po_date']);
    await queryInterface.addIndex('purchase_orders', ['supplier_id', 'po_date']);
    await queryInterface.addIndex('purchase_orders', ['valid_till']);     // optional
    await queryInterface.addIndex('purchase_orders', ['created_at']);     // optional
    await queryInterface.addIndex('purchase_orders', ['confirmed_at']);   // optional
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.dropTable('purchase_orders');

    // Safe cleanup for ENUMs on Postgres (harmless on MySQL)
    const dropEnum = async (name) =>
      queryInterface.sequelize.query(`DROP TYPE IF EXISTS "${name}"`).catch(() => {});
    await dropEnum('enum_purchase_orders_status');
    await dropEnum('enum_purchase_orders_tax_regime');
    await dropEnum('enum_purchase_orders_bill_discount_scope');
    await dropEnum('enum_purchase_orders_bill_discount_type');
    await dropEnum('enum_purchase_orders_qc_mode');
  },
};