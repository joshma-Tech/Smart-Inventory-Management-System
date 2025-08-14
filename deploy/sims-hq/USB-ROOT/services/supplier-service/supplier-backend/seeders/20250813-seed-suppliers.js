'use strict';
module.exports = {
  async up (q) {
    await q.bulkInsert('Suppliers', [
      { company_name:'Kauri Foods', email:'ops@kauri.nz', status:'active', createdAt:new Date(), updatedAt:new Date() },
      { company_name:'Rimu Wholesale', email:'hello@rimu.nz', status:'active', createdAt:new Date(), updatedAt:new Date() },
      { company_name:'Pōhutukawa Trading', email:'sales@pohutu.co.nz', status:'inactive', createdAt:new Date(), updatedAt:new Date() }
    ]);
  },
  async down (q) { await q.bulkDelete('Suppliers', null, {}); }
};