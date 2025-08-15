'use strict';
module.exports = {
  async up(queryInterface) {
    // rename physical table
    await queryInterface.renameTable('Departments', 'Department');
  },
  async down(queryInterface) {
    await queryInterface.renameTable('Department', 'Departments');
  },
};