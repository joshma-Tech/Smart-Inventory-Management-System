# Supplier Backend Service — v1.2

**Project:** SIMS (Smart Inventory Management System)  
**Service Path:** `services/supplier-service/supplier-backend`  
**Date:** 2025-08-13 (NZ)

---

## Overview
The Supplier Backend now runs in **Suppliers-only** mode.  
Purchase Orders and related tables have been removed.  
The `Suppliers` table is trimmed to essential fields, indexed, and served via a clean JSON API with validation, search, and pagination.

---

## v1.2 Highlights
1. **Schema Changes**
   - Dropped columns: `payment_term`, `payment_method`, `bank_name`, `bank_account_no`.
   - Removed all Purchase Order–related tables/code.
2. **Indexes**
   - `ux_suppliers_email` (unique)
   - `ix_suppliers_company_name`
   - `ix_suppliers_status`
3. **Validation**
   - `express-validator` for create/update:
     - `company_name`: string, min length 2
     - `email`: valid format
     - `status`: optional, must be `active|inactive|pending`
   - 400 on invalid input, 409 on duplicate email.
4. **Features**
   - Pagination & simple search on GET `/suppliers`
   - Standard JSON responses for all CRUD
   - Seed data for demo/testing

---

## Quick Start

### 1. Run Migrations
```bash
docker compose exec -it supplier-backend sh -lc 'npx sequelize-cli db:migrate'

Folder structure:

supplier-backend/
├── config/                      # Sequelize config
│   └── config.js
├── controllers/                 # Business logic for routes
│   └── supplierController.js
├── migrations/                  # DB schema definitions
│   ├── YYYY...-create-suppliers.js
│   ├── YYYY...-drop-po-and-trim-suppliers.js
│   └── YYYY...-add-supplier-indexes.js
├── models/                      # Sequelize models
│   ├── index.js
│   └── supplier.js
├── routes/                      # Express route definitions
│   └── supplier.js
├── seeders/                     # Demo data seeds
│   └── YYYY...-seed-suppliers.js
├── utils/                        # Utility modules
│   └── validate.js               # express-validator helper
├── docker-entrypoint.sh          # Entrypoint script for migrations + start
├── Dockerfile
├── package.json
├── server.js
└── README_Josh_supplier-backend v1.2.txt