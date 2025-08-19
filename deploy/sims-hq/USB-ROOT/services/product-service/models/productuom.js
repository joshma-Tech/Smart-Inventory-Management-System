'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class ProductUom extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  ProductUom.init({
    product_id: DataTypes.INTEGER,
    sell_uom: DataTypes.STRING,
    to_base_factor: DataTypes.DECIMAL,
    catch_weight: DataTypes.BOOLEAN,
    avg_piece_weight: DataTypes.DECIMAL
  }, {
    sequelize,
    modelName: 'ProductUom',
  });
  return ProductUom;
};