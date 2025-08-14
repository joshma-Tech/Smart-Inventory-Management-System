'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class SupplierRule extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  SupplierRule.init({
    supplier_id: DataTypes.INTEGER,
    min_order_quantity: DataTypes.INTEGER,
    average_delivery_time: DataTypes.INTEGER,
    preferred_days: DataTypes.STRING,
    lead_time_buffer: DataTypes.INTEGER
  }, {
    sequelize,
    modelName: 'SupplierRule',
  });
  return SupplierRule;
};