'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class ProductSupplierLink extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  ProductSupplierLink.init({
    product_id: DataTypes.INTEGER,
    supplier_id: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'ProductSupplierLink',
  });
  return ProductSupplierLink;
};