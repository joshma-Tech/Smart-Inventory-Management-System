'use strict';
module.exports = (sequelize, DataTypes) => {
  const QcTemplateItem = sequelize.define('QcTemplateItem', {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    template_id: { type: DataTypes.BIGINT, allowNull: false },
    label: { type: DataTypes.STRING(200), allowNull: false },
    check_type: {
      type: DataTypes.ENUM('BOOLEAN','NUMBER','TEXT','RANGE','SELECT'),
      allowNull: false,
      defaultValue: 'BOOLEAN',
    },
    required: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    tolerance_min: { type: DataTypes.DECIMAL(12,4), allowNull: true },
    tolerance_max: { type: DataTypes.DECIMAL(12,4), allowNull: true },
    options: { type: DataTypes.JSON, allowNull: true },
    sort_order: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  }, {
    tableName: 'qc_template_items',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['template_id', 'sort_order'] },
    ],
  });

  QcTemplateItem.associate = (models) => {
    if (models.QcTemplate) {
      QcTemplateItem.belongsTo(models.QcTemplate, {
        foreignKey: 'template_id',
        as: 'template',
        onDelete: 'CASCADE',
      });
    }
  };

  return QcTemplateItem;
};