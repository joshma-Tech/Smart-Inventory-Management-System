'use strict';
module.exports = {
  async up(q) {
    await q.addIndex('Suppliers', ['email'],        { unique: true, name: 'ux_suppliers_email' });
    await q.addIndex('Suppliers', ['company_name'], {              name: 'ix_suppliers_company_name' });
    await q.addIndex('Suppliers', ['status'],       {              name: 'ix_suppliers_status' });
  },
  async down(q) {
    await q.removeIndex('Suppliers', 'ux_suppliers_email');
    await q.removeIndex('Suppliers', 'ix_suppliers_company_name');
    await q.removeIndex('Suppliers', 'ix_suppliers_status');
  }
};