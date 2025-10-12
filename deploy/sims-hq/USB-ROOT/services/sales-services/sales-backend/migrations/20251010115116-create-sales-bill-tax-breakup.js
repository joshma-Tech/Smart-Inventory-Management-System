// migrations/XXXXXXXXXXXXXX-create-sales-bill-tax-breakup.js
'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sales_bill_tax_breakup', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.BIGINT },

      bill_id: { type: Sequelize.BIGINT, allowNull: false },

      // GST slab: 0, 5, 12, 18, 28…
      rate: { type: Sequelize.DECIMAL(5,2), allowNull: false },

      // Split by regime (intra: CGST/SGST, inter: IGST)
      component: {
        type: Sequelize.ENUM('CGST', 'SGST', 'IGST'),
        allowNull: false,
      },

      // Base and tax for this slab+component
      taxable_amount: { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      tax_amount:     { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },

      // Origin (line vs charge)
      source: {
        type: Sequelize.ENUM('LINE', 'CHARGE'),
        allowNull: true,
      },

      // timestamps (underscored)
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

    await queryInterface.addIndex('sales_bill_tax_breakup', ['bill_id'], { name: 'ix_sbtb_bill' });
    await queryInterface.addIndex('sales_bill_tax_breakup', ['bill_id', 'rate', 'component'], {
      name: 'ix_sbtb_bill_rate_comp',
    });
  },

  async down(queryInterface, Sequelize) {
    const dialect = queryInterface.sequelize.getDialect();

    await queryInterface.removeIndex('sales_bill_tax_breakup', 'ix_sbtb_bill_rate_comp').catch(() => {});
    await queryInterface.removeIndex('sales_bill_tax_breakup', 'ix_sbtb_bill').catch(() => {});
    await queryInterface.dropTable('sales_bill_tax_breakup');

    // clean up ENUMs for Postgres (harmless no-op on MySQL)
    if (dialect === 'postgres') {
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_sales_bill_tax_breakup_component";'
      ).catch(() => {});
      await queryInterface.sequelize.query(
        'DROP TYPE IF EXISTS "enum_sales_bill_tax_breakup_source";'
      ).catch(() => {});
    }
  },
};