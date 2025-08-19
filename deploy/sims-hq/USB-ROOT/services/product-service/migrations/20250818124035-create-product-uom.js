'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('product_uoms', {
      id: { type: Sequelize.INTEGER, primaryKey: true, autoIncrement: true, allowNull: false },
      product_id: { type: Sequelize.INTEGER, allowNull: false },
      sell_uom: { type: Sequelize.STRING(16), allowNull: false },
      to_base_factor: { type: Sequelize.DECIMAL(10,3), allowNull: false },
      catch_weight: { type: Sequelize.TINYINT, allowNull: false, defaultValue: 0 },
      avg_piece_weight: { type: Sequelize.DECIMAL(10,3), allowNull: true },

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

    // FK → products(id)
    await queryInterface.addConstraint('product_uoms', {
      fields: ['product_id'],
      type: 'foreign key',
      name: 'fk_productuom_product',
      references: { table: 'products', field: 'id' },
      onDelete: 'CASCADE',
      onUpdate: 'CASCADE',
    });

    // Unique UOM per product (no duplicate rows like two NOS for same product)
    await queryInterface.addConstraint('product_uoms', {
      fields: ['product_id', 'sell_uom'],
      type: 'unique',
      name: 'uq_product_uom',
    });

    // Helpful index
    await queryInterface.addIndex('product_uoms', ['product_id'], { name: 'idx_productuom_product' });

    // (Optional) ensure factor > 0 -- MySQL 8 enforces CHECK; uncomment if you want it at DB level
    // await queryInterface.addConstraint('product_uoms', {
    //   fields: ['to_base_factor'],
    //   type: 'check',
    //   name: 'chk_uom_factor_positive',
    //   where: { to_base_factor: { [Sequelize.Op.gt]: 0 } },
    // });
  },

  async down(queryInterface) {
    // if you added the CHECK, remove it here first
    // await queryInterface.removeConstraint('product_uoms', 'chk_uom_factor_positive').catch(() => {});
    await queryInterface.removeIndex('product_uoms', 'idx_productuom_product').catch(() => {});
    await queryInterface.removeConstraint('product_uoms', 'uq_product_uom').catch(() => {});
    await queryInterface.removeConstraint('product_uoms', 'fk_productuom_product').catch(() => {});
    await queryInterface.dropTable('product_uoms');
  },
};