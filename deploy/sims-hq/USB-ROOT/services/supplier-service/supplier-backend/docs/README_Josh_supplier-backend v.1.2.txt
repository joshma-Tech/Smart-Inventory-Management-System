# Supplier Backend Service — v1.2

**Project:** SIMS (Smart Inventory Management System)  
**Service:** `services/supplier-service/supplier-backend`  
**Date:** 2025-08-13 (NZ)

This release updates the Supplier Backend to **Suppliers-only** scope, removes Purchase Orders, trims unused supplier fields, adds DB indexes, enforces input validation, and seeds demo data.

---

## v1.2 Highlights
- **Suppliers-only**: Removed all Purchase Order–related code, migrations, and database tables.
- **Schema changes**:
  - Dropped `payment_term`, `payment_method`, `bank_name`, `bank_account_no` columns from `Suppliers`.
  - Added indexes:
    - `ux_suppliers_email` (unique)
    - `ix_suppliers_company_name`
    - `ix_suppliers_status`
- **Validation & Error Handling**:
  - `POST`/`PUT /suppliers` uses `express-validator` to validate:
    - `company_name`: string, min length 2
    - `email`: valid email format
    - `status`: optional, must be one of `active|inactive|pending`
  - Returns:
    - **400** for invalid input
    - **409** for duplicate email
- **Seed Data**:
  - Adds 3 sample suppliers for demo/testing via Sequelize seed file.

---

## Quick Start

### 1. Run Migrations
```bash
docker compose exec -it supplier-backend sh -lc 'npx sequelize-cli db:migrate'