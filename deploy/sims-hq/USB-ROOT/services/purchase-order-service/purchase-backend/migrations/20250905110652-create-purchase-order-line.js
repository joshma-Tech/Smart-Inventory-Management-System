'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('purchase_order_lines', {
      id: {
        type: Sequelize.BIGINT,
        primaryKey: true,
        autoIncrement: true,
        allowNull: false,
      },

      // --- Identity / grouping ---
      po_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        comment: 'FK → purchase_orders.id',
      },
      line_no: {
        type: Sequelize.INTEGER,
        allowNull: false,
        comment: 'row number within a PO',
      },

      // --- Product snapshot ---
      product_id: { type: Sequelize.BIGINT, allowNull: true },
      variant_id: { type: Sequelize.BIGINT, allowNull: true },
      product_sku: { type: Sequelize.STRING(64), allowNull: true },
      product_name: { type: Sequelize.STRING(255), allowNull: false },
      brand_id: { type: Sequelize.BIGINT, allowNull: true },
      hsn: { type: Sequelize.STRING(16), allowNull: true },
      tax_pct: {
        type: Sequelize.DECIMAL(5, 2),
        allowNull: false,
        defaultValue: 0,
        comment: 'GST rate %',
      },
      color: { type: Sequelize.STRING(60), allowNull: true },
      image_url: { type: Sequelize.STRING(500), allowNull: true },
      description: { type: Sequelize.TEXT, allowNull: true },

      // --- UOM ---
      sell_uom_id: { type: Sequelize.BIGINT, allowNull: true },

      // --- Pricing inputs ---
      qty: {
        type: Sequelize.DECIMAL(14, 3),
        allowNull: false,
        defaultValue: 0,
      },
      unit_price: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
        defaultValue: 0,
      },
      discount_type: {
        type: Sequelize.ENUM('NONE', 'PERCENT', 'AMOUNT'),
        allowNull: false,
        defaultValue: 'NONE',
      },
      discount_value: {
        type: Sequelize.DECIMAL(14, 4),
        allowNull: false,
        defaultValue: 0,
      },

      // --- Computed (server maintains) ---
      line_subtotal: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
      },
      line_tax: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
      },
      line_total: {
        type: Sequelize.DECIMAL(14, 2),
        allowNull: false,
        defaultValue: 0,
      },

      // --- Timestamps ---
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

    // Indexes & constraints
    await queryInterface.addIndex('purchase_order_lines', ['po_id'], {
      name: 'idx_purchase_order_lines_po_id',
    });

    await queryInterface.addConstraint('purchase_order_lines', {
      fields: ['po_id', 'line_no'],
      type: 'unique',
      name: 'uq_polines_po_line',
    });
  },

  async down(queryInterface, Sequelize) {
    // drop unique & enum safely
    await queryInterface.removeConstraint('purchase_order_lines', 'uq_polines_po_line').catch(() => {});
    await queryInterface.removeIndex('purchase_order_lines', 'idx_purchase_order_lines_po_id').catch(() => {});
    await queryInterface.dropTable('purchase_order_lines');
    await queryInterface.sequelize
      .query("DROP TYPE IF EXISTS enum_purchase_order_lines_discount_type")
      .catch(() => {});
  },
};