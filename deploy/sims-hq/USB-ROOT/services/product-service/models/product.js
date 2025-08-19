'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class Product extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  Product.init({
    barcode: DataTypes.STRING,
    name: DataTypes.STRING,
    shortcut_code: DataTypes.STRING,
    size: DataTypes.STRING,
    product_group: DataTypes.STRING,
    department_id: DataTypes.INTEGER,
    category_id: DataTypes.INTEGER,
    brand_id: DataTypes.INTEGER,
    hsn_code: DataTypes.STRING,
    gst_rate: DataTypes.DECIMAL
  }, {
    sequelize,
    modelName: 'Product',
  });
  return Product;
};