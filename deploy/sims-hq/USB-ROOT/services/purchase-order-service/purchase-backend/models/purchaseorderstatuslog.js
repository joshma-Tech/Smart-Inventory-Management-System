'use strict';
const {
  Model
} = require('sequelize');
module.exports = (sequelize, DataTypes) => {
  class PurchaseOrderStatusLog extends Model {
    /**
     * Helper method for defining associations.
     * This method is not a part of Sequelize lifecycle.
     * The `models/index` file will call this method automatically.
     */
    static associate(models) {
      // define association here
    }
  }
  PurchaseOrderStatusLog.init({
    purchase_order_id: DataTypes.INTEGER,
    previous_status: DataTypes.STRING,
    new_status: DataTypes.STRING,
    action: DataTypes.STRING,
    changed_by: DataTypes.INTEGER,
    remarks: DataTypes.TEXT,
    changed_at: DataTypes.DATE
  }, {
    sequelize,
    modelName: 'PurchaseOrderStatusLog',
  });
  return PurchaseOrderStatusLog;
};