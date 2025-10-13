// migrations/XXXXXXXXXXXXXX-create-customer-branches.js
'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('customer_branches', {
      id:             { allowNull: false, autoIncrement: true, primaryKey: true, type: Sequelize.INTEGER.UNSIGNED },
      customer_id:    { type: Sequelize.INTEGER.UNSIGNED, allowNull: false,
                        references: { model: 'customers', key: 'id' },
                        onDelete: 'CASCADE', onUpdate: 'CASCADE' },
      branch_code:    { type: Sequelize.STRING(32),  allowNull: false },
      name:           { type: Sequelize.STRING(150), allowNull: false },
      phone:          { type: Sequelize.STRING(20),  allowNull: true },
      email:          { type: Sequelize.STRING(150), allowNull: true },

      address_line1:  { type: Sequelize.STRING(200), allowNull: true },
      address_line2:  { type: Sequelize.STRING(200), allowNull: true },
      city:           { type: Sequelize.STRING(100), allowNull: true },
      state:          { type: Sequelize.STRING(100), allowNull: true },
      postal_code:    { type: Sequelize.STRING(12),  allowNull: true },
      country:        { type: Sequelize.STRING(2),   allowNull: true },

      credit_limit:   { type: Sequelize.DECIMAL(12,2), allowNull: false, defaultValue: '0.00' },
      credit_days:    { type: Sequelize.INTEGER,       allowNull: false, defaultValue: 0 },
      on_credit_hold: { type: Sequelize.BOOLEAN,       allowNull: false, defaultValue: false },
      is_primary:     { type: Sequelize.BOOLEAN,       allowNull: false, defaultValue: false },
      status:         { type: Sequelize.ENUM('active','inactive'), allowNull: false, defaultValue: 'active' },

      created_at:     { allowNull: false, type: Sequelize.DATE, defaultValue: Sequelize.literal('CURRENT_TIMESTAMP') },
      updated_at:     { allowNull: false, type: Sequelize.DATE,
                        defaultValue: Sequelize.literal('CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP') },
    });

    await queryInterface.addIndex('customer_branches', ['customer_id', 'branch_code'], {
      unique: true, name: 'uq_branch_code_per_customer',
    });
    await queryInterface.addIndex('customer_branches', ['name'],        { name: 'ix_branch_name' });
    await queryInterface.addIndex('customer_branches', ['customer_id'], { name: 'ix_branch_customer' });
  },

  async down(queryInterface) {
    await queryInterface.removeIndex('customer_branches', 'uq_branch_code_per_customer').catch(() => {});
    await queryInterface.removeIndex('customer_branches', 'ix_branch_name').catch(() => {});
    await queryInterface.removeIndex('customer_branches', 'ix_branch_customer').catch(() => {});
    await queryInterface.dropTable('customer_branches');
    await queryInterface.sequelize
      .query('DROP TYPE IF EXISTS "enum_customer_branches_status";')
      .catch(() => {});
  },
};