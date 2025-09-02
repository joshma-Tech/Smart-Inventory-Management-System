'use strict';
module.exports = (sequelize, DataTypes) => {
  const QcTemplate = sequelize.define('QcTemplate', {
    id: { type: DataTypes.BIGINT, primaryKey: true, autoIncrement: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    scope: {
      type: DataTypes.ENUM('HEADER', 'LINE'),
      allowNull: false,
      defaultValue: 'HEADER',
    },
    description: { type: DataTypes.TEXT, allowNull: true },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
  }, {
    tableName: 'qc_templates',
    underscored: true,
    timestamps: true,
    indexes: [
      { fields: ['active', 'scope'] },
      { fields: ['name'] },
    ],
  });

  QcTemplate.associate = (models) => {
    if (models.QcTemplateItem) {
      QcTemplate.hasMany(models.QcTemplateItem, {
        foreignKey: 'template_id',
        as: 'items',
        onDelete: 'CASCADE',
      });
    }
  };

  return QcTemplate;
};