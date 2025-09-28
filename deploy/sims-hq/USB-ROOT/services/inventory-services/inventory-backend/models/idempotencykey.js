'use strict';
const { Model } = require('sequelize');

module.exports = (sequelize, DataTypes) => {
  class IdempotencyKey extends Model {
    static associate(/* models */) {
      // no FKs to other services; nothing to wire here
    }
  }

  IdempotencyKey.init(
    {
      scope: { type: DataTypes.STRING(64), allowNull: false },
      idempotency_key: { type: DataTypes.STRING(100), allowNull: false },
      request_fingerprint: { type: DataTypes.STRING(128), allowNull: true },
      response_table: { type: DataTypes.STRING(64), allowNull: true },
      response_id: { type: DataTypes.BIGINT, allowNull: true },
      used_at: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW },
      expires_at: { type: DataTypes.DATE, allowNull: true },
    },
    {
      sequelize,
      modelName: 'IdempotencyKey',
      tableName: 'IdempotencyKeys',
      indexes: [
        { name: 'idx_idemp_expires_at', fields: ['expires_at'] },
        {
          name: 'uq_idemp_scope_key',
          unique: true,
          fields: ['scope', 'idempotency_key'],
        },
      ],
    }
  );

  return IdempotencyKey;
};