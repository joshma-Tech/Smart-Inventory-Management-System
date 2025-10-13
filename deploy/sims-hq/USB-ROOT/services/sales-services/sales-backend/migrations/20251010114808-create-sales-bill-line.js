// migrations/XXXXXXXXXXXXXX-create-sales-bill-lines.js
'use strict';
/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('sales_bill_lines', {
      id: { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.BIGINT },

      // identity
      bill_id: { type: Sequelize.BIGINT, allowNull: false },
      line_no: { type: Sequelize.INTEGER, allowNull: false, comment: '1-based row number within a bill' },

      // product snapshot
      product_id: { type: Sequelize.BIGINT, allowNull: true },
      variant_id: { type: Sequelize.BIGINT, allowNull: true },
      product_sku: { type: Sequelize.STRING(64), allowNull: true },
      product_name: { type: Sequelize.STRING(255), allowNull: false },
      brand_id: { type: Sequelize.BIGINT, allowNull: true },
      hsn: { type: Sequelize.STRING(16), allowNull: true },
      gst_rate: { type: Sequelize.DECIMAL(5,2), allowNull: false, defaultValue: 0 },
      color: { type: Sequelize.STRING(60), allowNull: true },
      image_url: { type: Sequelize.STRING(500), allowNull: true },
      extra_description: { type: Sequelize.TEXT, allowNull: true },

      // uom
      sell_uom_id: { type: Sequelize.BIGINT, allowNull: true },

      // pricing inputs
      qty: { type: Sequelize.DECIMAL(14,3), allowNull: false, defaultValue: 0 },
      unit_price: { type: Sequelize.DECIMAL(14,4), allowNull: false, defaultValue: 0 },
      discount_type: {
        type: Sequelize.ENUM('NONE','PERCENT','AMOUNT'),
        allowNull: false,
        defaultValue: 'NONE',
      },
      discount_value: { type: Sequelize.DECIMAL(14,4), allowNull: false, defaultValue: 0 },
      chosen_mrp: { type: Sequelize.DECIMAL(14,2), allowNull: true },

      // computed
      line_subtotal: { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      line_tax:      { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },
      line_total:    { type: Sequelize.DECIMAL(14,2), allowNull: false, defaultValue: 0 },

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

    // indexes & constraints
    await queryInterface.addIndex('sales_bill_lines', ['bill_id'], { name: 'ix_sbl_bill_id' });
    await queryInterface.addConstraint('sales_bill_lines', {
      fields: ['bill_id','line_no'],
      type: 'unique',
      name: 'uq_sbl_bill_line',
    });
  },

  async down(queryInterface, Sequelize) {
    await queryInterface.removeConstraint('sales_bill_lines', 'uq_sbl_bill_line').catch(() => {});
    await queryInterface.removeIndex('sales_bill_lines', 'ix_sbl_bill_id').catch(() => {});
    await queryInterface.dropTable('sales_bill_lines');

    // enum cleanup (Postgres; harmless on MySQL)
    await queryInterface.sequelize
      .query('DROP TYPE IF EXISTS "enum_sales_bill_lines_discount_type";')
      .catch(() => {});
  },
};