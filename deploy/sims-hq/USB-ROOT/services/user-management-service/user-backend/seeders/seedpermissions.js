'use strict';

module.exports = {
  up: async (queryInterface, Sequelize) => {
    await queryInterface.bulkInsert('Permissions', [
      {
        name: 'userfrontend.access',
        service: 'User Frontend',
        description: 'Allows access to the User Management frontend interface',
        createdAt: new Date(),
        updatedAt: new Date()
      }
      // You can add more permissions here later (e.g., 'user.create', 'user.delete', etc.)
    ], {});
  },

  down: async (queryInterface, Sequelize) => {
    await queryInterface.bulkDelete('Permissions', {
      name: 'userfrontend.access'
    }, {});
  }
};