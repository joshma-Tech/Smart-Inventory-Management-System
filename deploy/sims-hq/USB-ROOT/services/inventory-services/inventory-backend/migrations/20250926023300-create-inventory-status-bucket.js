'use strict';

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface, Sequelize) {
    const dialect = queryInterface.sequelize.getDialect();

    await queryInterface.createTable('InventoryStatusBuckets', {
      id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        autoIncrement: true,
        primaryKey: true,
      },

      // External ids (no FK – come from other services)
      product_id: { type: Sequelize.BIGINT, allowNull: false },
      variant_id: { type: Sequelize.BIGINT, allowNull: true },

      // Local FK → Locations.id
      location_id: {
        type: Sequelize.BIGINT,
        allowNull: false,
        references: { model: 'Locations', key: 'id' },
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
      },

      // ✅ include NORMAL
      bucket_code: {
        type: Sequelize.ENUM('NORMAL', 'DAMAGED', 'REJECTED', 'DEAD', 'OTHER'),
        allowNull: false,
      },

      qty_nos: {
        type: Sequelize.DECIMAL(18, 3),
        allowNull: false,
        defaultValue: 0,
      },

      createdAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
      updatedAt: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.fn('NOW') },
    });

    // Helper (non-unique) indexes
    await queryInterface.addIndex('InventoryStatusBuckets', ['product_id', 'variant_id'], {
      name: 'idx_inv_status_bucket_pv',
    });
    await queryInterface.addIndex('InventoryStatusBuckets', ['location_id'], {
      name: 'idx_inv_status_bucket_loc',
    });
    await queryInterface.addIndex('InventoryStatusBuckets', ['bucket_code'], {
      name: 'idx_inv_status_bucket_code',
    });

    // ❌ DO NOT add a plain 4-col unique constraint; it breaks with NULL variant_id.
    // ✅ Safe uniqueness by dialect:
    if (dialect === 'mysql') {
      // MySQL 8+: use a STORED generated column + unique index
      await queryInterface.sequelize.query(`
        ALTER TABLE InventoryStatusBuckets
        ADD COLUMN variant_id_key BIGINT AS (IFNULL(variant_id, 0)) STORED
      `);
      await queryInterface.sequelize.query(`
        CREATE UNIQUE INDEX ux_inv_status_bucket_pvls_safe
        ON InventoryStatusBuckets (product_id, variant_id_key, location_id, bucket_code)
      `);
    } else if (dialect === 'postgres') {
      // Postgres: unique index on an expression using COALESCE
      await queryInterface.sequelize.query(`
        CREATE UNIQUE INDEX ux_inv_status_bucket_pvls_safe
        ON "InventoryStatusBuckets" (product_id, COALESCE(variant_id, 0), location_id, bucket_code)
      `);
    } else {
      // Fallback: create a regular unique on the 4 columns (works if DB treats NULLs as equal in uniques).
      await queryInterface.addConstraint('InventoryStatusBuckets', {
        fields: ['product_id', 'variant_id', 'location_id', 'bucket_code'],
        type: 'unique',
        name: 'ux_inv_status_bucket_pvls_safe',
      });
    }
  },

  async down(queryInterface, Sequelize) {
    const dialect = queryInterface.sequelize.getDialect();

    // Drop safe unique first
    try {
      if (dialect === 'mysql') {
        // MySQL syntax: DROP INDEX idx_name ON table
        await queryInterface.sequelize.query(
          'DROP INDEX ux_inv_status_bucket_pvls_safe ON InventoryStatusBuckets'
        );
      } else {
        // Postgres / others
        await queryInterface.sequelize.query(
          'DROP INDEX IF EXISTS ux_inv_status_bucket_pvls_safe'
        );
      }
    } catch (e) { /* ignore */ }

    // Drop helper indexes
    await queryInterface.removeIndex('InventoryStatusBuckets', 'idx_inv_status_bucket_code').catch(() => {});
    await queryInterface.removeIndex('InventoryStatusBuckets', 'idx_inv_status_bucket_loc').catch(() => {});
    await queryInterface.removeIndex('InventoryStatusBuckets', 'idx_inv_status_bucket_pv').catch(() => {});

    // Drop generated column (MySQL only)
    if (dialect === 'mysql') {
      await queryInterface.sequelize
        .query('ALTER TABLE InventoryStatusBuckets DROP COLUMN variant_id_key')
        .catch(() => {});
    }

    // Drop table
    await queryInterface.dropTable('InventoryStatusBuckets');

    // PG-only: clean up enum type to allow future enum changes if needed
    if (dialect === 'postgres') {
      await queryInterface.sequelize
        .query('DROP TYPE IF EXISTS "enum_InventoryStatusBuckets_bucket_code";')
        .catch(() => {});
    }
  },
};