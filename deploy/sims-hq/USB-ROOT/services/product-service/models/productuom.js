// services/product-service/models/productuom.js
'use strict';
const { Model } = require('sequelize');

// Canonical UOM tokens: no spaces (controller maps "HALF DOZEN" -> "HALF-DOZEN")
const UOM_PATTERN = /^[A-Z0-9._-]{2,16}$/;

module.exports = (sequelize, DataTypes) => {
  class ProductUom extends Model {
    static associate(_models) {}

    // Ensure DECIMALs are numbers in API responses
    toJSON() {
      const v = { ...this.get() };
      if (v.to_base_factor != null) v.to_base_factor = Number(v.to_base_factor);
      if (v.avg_piece_weight != null) v.avg_piece_weight = Number(v.avg_piece_weight);
      return v;
    }
  }

  ProductUom.init(
    {
      product_id: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { isInt: true, min: 1 },
      },

      // NULL = applies to all variants of the product
      variant_id: {
        type: DataTypes.INTEGER,
        allowNull: true,
        set(val) {
          if (val === '' || val === undefined || val === null) {
            this.setDataValue('variant_id', null);
          } else {
            const n = parseInt(val, 10);
            this.setDataValue('variant_id', Number.isFinite(n) ? n : null);
          }
        },
        validate: { isInt: { msg: 'variant_id must be an integer or null' } },
      },

      // e.g., PCS, DOZEN, KGS — store canonical UPPERCASE (controller maps synonyms)
      sell_uom: {
        type: DataTypes.STRING(16),
        allowNull: false,
        set(val) {
          const s = (val == null ? '' : String(val)).trim().toUpperCase();
          this.setDataValue('sell_uom', s);
        },
        validate: {
          notEmpty: { msg: 'sell_uom is required' },
          isValidUom(v) {
            if (!UOM_PATTERN.test(String(v || ''))) {
              throw new Error('sell_uom must be 2–16 chars: A–Z, 0–9, dot, underscore, or hyphen');
            }
          },
        },
        comment: 'Canonical UOM code (e.g., PCS, DOZEN, KGS)',
      },

      // how many BASE units per 1 sell_uom
      to_base_factor: {
        // Precision aligned with migration
        type: DataTypes.DECIMAL(12, 6),
        allowNull: false,
        get() {
          const raw = this.getDataValue('to_base_factor');
          return raw == null ? null : Number(raw);
        },
        set(val) {
          if (val === '' || val == null) {
            this.setDataValue('to_base_factor', null);
          } else {
            this.setDataValue('to_base_factor', val);
          }
        },
        validate: {
          notNull: { msg: 'to_base_factor is required' },
          isPositive(v) {
            if (!(Number(v) > 0)) throw new Error('to_base_factor must be > 0');
          },
        },
        comment: '1 sell_uom = to_base_factor × base units',
      },

      // allow decimal qty at POS
      catch_weight: {
        type: DataTypes.BOOLEAN,
        allowNull: false,
        defaultValue: false,
        set(val) {
          this.setDataValue('catch_weight', !!val);
        },
      },

      // helpful when base != KGS (e.g., 1 PCS ≈ 0.085 kg)
      avg_piece_weight: {
        // Precision aligned with migration
        type: DataTypes.DECIMAL(12, 6),
        allowNull: true,
        get() {
          const raw = this.getDataValue('avg_piece_weight');
          return raw == null ? null : Number(raw);
        },
        set(val) {
          if (val === '' || val === undefined || val === null) {
            this.setDataValue('avg_piece_weight', null);
          } else {
            this.setDataValue('avg_piece_weight', val);
          }
        },
        validate: {
          isPositiveOrNull(v) {
            if (v == null || v === '') return;
            if (!(Number(v) > 0)) throw new Error('avg_piece_weight must be > 0 when provided');
          },
        },
      },
    },
    {
      sequelize,
      modelName: 'ProductUom',
      tableName: 'product_uoms',
      freezeTableName: true,
      timestamps: true,
      hooks: {
        // Extra safety for raw/bulk assignments
        beforeValidate(instance) {
          if (instance.sell_uom != null) {
            const s = String(instance.sell_uom).trim().toUpperCase();
            instance.setDataValue('sell_uom', s);
          }
          if (instance.variant_id === '' || instance.variant_id === undefined) {
            instance.setDataValue('variant_id', null);
          }
          if (instance.avg_piece_weight === '' || instance.avg_piece_weight === undefined) {
            instance.setDataValue('avg_piece_weight', null);
          }
          instance.setDataValue('catch_weight', !!instance.getDataValue('catch_weight'));
        },
      },
    }
  );

  return ProductUom;
};