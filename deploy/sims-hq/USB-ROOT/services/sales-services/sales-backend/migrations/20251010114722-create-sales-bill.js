// migrations/XXXXXXXXXXXXXX-create-sales-bills.js
'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sales_bills', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.BIGINT },

      // Identity / workflow
      status: {
        type: Sequelize.ENUM('quotation', 'unpaid', 'paid', 'cancelled'),
        allowNull: false,
        defaultValue: 'quotation',
      },
      bill_number_code: { type: Sequelize.STRING(30), allowNull: true, unique: true },
      invoice_number:   { type: Sequelize.STRING(30), allowNull: true }, // NEW
      bill_date: { type: Sequelize.DATEONLY, allowNull: false },
      paid_at: { type: Sequelize.DATE, allowNull: true },

      // Customer snapshot
      customer_id: { type: Sequelize.BIGINT, allowNull: true },
      customer_branch_id: { type: Sequelize.BIGINT, allowNull: true },
      customer_name: { type: Sequelize.STRING(200), allowNull: true },
      customer_gstin: { type: Sequelize.STRING(15), allowNull: true },
      customer_state: { type: Sequelize.STRING(120), allowNull: true },
      customer_state_code: { type: Sequelize.STRING(2), allowNull: true },
      customer_phone: { type: Sequelize.STRING(40), allowNull: true },
      customer_email: { type: Sequelize.STRING(120), allowNull: true }, // optional but handy

      // Company snapshot
      company_id: { type: Sequelize.BIGINT, allowNull: true },
      company_name: { type: Sequelize.STRING(200), allowNull: true },
      company_gstin: { type: Sequelize.STRING(15), allowNull: true },
      company_state: { type: Sequelize.STRING(120), allowNull: true },
      company_state_code: { type: Sequelize.STRING(2), allowNull: true },
      company_address: { type: Sequelize.STRING(255), allowNull: true },

      // Billing address snapshot (NEW)
      bill_to_street:       { type: Sequelize.STRING(255), allowNull: true },
      bill_to_city:         { type: Sequelize.STRING(120), allowNull: true },
      bill_to_state:        { type: Sequelize.STRING(120), allowNull: true },
      bill_to_postal_code:  { type: Sequelize.STRING(20),  allowNull: true },
      bill_to_country:      { type: Sequelize.STRING(120), allowNull: true },

      // Shipping address snapshot (NEW)
      ship_to_street:       { type: Sequelize.STRING(255), allowNull: true },
      ship_to_city:         { type: Sequelize.STRING(120), allowNull: true },
      ship_to_state:        { type: Sequelize.STRING(120), allowNull: true },
      ship_to_postal_code:  { type: Sequelize.STRING(20),  allowNull: true },
      ship_to_country:      { type: Sequelize.STRING(120), allowNull: true },

      // GST context
      pos_state_code: { type: Sequelize.STRING(2), allowNull: true },
      supply_type: {
        type: Sequelize.ENUM('INTRA', 'INTER'),
        allowNull: false,
      },

      // Bill-level discount & rounding
      bill_discount_scope: {
        type: Sequelize.ENUM('BEFORE_TAX', 'AFTER_TAX'),
        allowNull: true,
      },
      bill_discount_type: {
        type: Sequelize.ENUM('NONE', 'PERCENT', 'AMOUNT'),
        allowNull: false,
        defaultValue: 'NONE',
      },
      bill_discount_value: { type: Sequelize.DECIMAL(14, 4), allowNull: false, defaultValue: 0 },
      bill_discount_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      auto_round_off: { type: Sequelize.BOOLEAN, allowNull: false, defaultValue: false },
      round_off: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Totals (stored)
      items_subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      items_tax: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      charges_subtotal: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      charges_tax: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      taxable_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      tax_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      total_before_round: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      grand_total: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },

      // Payment summary
      paid_amount: { type: Sequelize.DECIMAL(14, 2), allowNull: false, defaultValue: 0 },
      last_payment_mode: { type: Sequelize.STRING(30), allowNull: true },

      // Audit
      created_by_user_id: { type: Sequelize.BIGINT, allowNull: false, defaultValue: 0 },
      updated_by_user_id: { type: Sequelize.BIGINT, allowNull: true },

      // Timestamps (underscored)
      created_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
      },
      updated_at: {
        allowNull: false,
        type: Sequelize.DATE,
        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'),
      },
    });

    // Indexes
    await queryInterface.addIndex('sales_bills', ['status', 'bill_date'], { name: 'ix_sales_bills_status_date' });
    await queryInterface.addIndex('sales_bills', ['customer_id', 'bill_date'], { name: 'ix_sales_bills_customer_date' });
    await queryInterface.addIndex('sales_bills', ['created_at'], { name: 'ix_sales_bills_created_at' });
    // Optional but useful: keep invoice unique per company
    await queryInterface.addIndex('sales_bills', ['company_id', 'invoice_number'], {
      name: 'uq_sales_bills_company_invoice',
      unique: true,
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeIndex('sales_bills', 'uq_sales_bills_company_invoice').catch(() => {});
    await queryInterface.removeIndex('sales_bills', 'ix_sales_bills_created_at').catch(() => {});
    await queryInterface.removeIndex('sales_bills', 'ix_sales_bills_customer_date').catch(() => {});
    await queryInterface.removeIndex('sales_bills', 'ix_sales_bills_status_date').catch(() => {});
    await queryInterface.dropTable('sales_bills');

    // Cleanup enums for Postgres (harmless on MySQL)
    const dropEnum = async (name) =>
      queryInterface.sequelize.query(`DROP TYPE IF EXISTS "${name}"`).catch(() => {});
    await dropEnum('enum_sales_bills_status');
    await dropEnum('enum_sales_bills_supply_type');
    await dropEnum('enum_sales_bills_bill_discount_scope');
    await dropEnum('enum_sales_bills_bill_discount_type');
  },
};