# Dev: Josh
# Supplier Backend Service — PHASE A → PHASE E.1 (Step‑by‑Step)
**Project:** SIMS (Smart Inventory Management System)  
**Service:** `services/supplier-service/supplier-backend`  
**Date:** 2025‑08‑09 (NZ)

This README conducts everything we implemented today so any teammate can reproduce it from scratch. It covers **PHASE A** (Docker & env) through **PHASE E.1** (Purchase Orders). Copy/paste commands are included.

---

## Fast Outcome Summary
- Containerized **Node 20 + Express** service with an entrypoint that **auto‑runs Sequelize migrations** and then starts the app.
- Provisioned **MySQL 8.4** (`supplier-mysql`) with DB `sims_supplier_service`.
- Mounted `.env` via **named volume** `supplier_env` (container path `/app/env/.env`).
- Implemented **Suppliers** module (model + migration + controller + routes) with CRUD.
- Implemented **PurchaseOrders** module + associations to Suppliers with CRUD.
- Verified via `curl` end‑to‑end.

---

# PHASE A — Environment & Docker Integration

### A.1 — Docker Compose (top‑level `docker-compose.yml` excerpt)
```yaml
services:
  supplier-backend:
    container_name: supplier-backend
    build:
      context: ./services/supplier-service/supplier-backend
    ports:
      - "3220:3220"              # host:container
    restart: unless-stopped
    depends_on:
      - supplier-mysql
    volumes:
      - ./services/supplier-service/supplier-backend:/app
      - supplier_env:/app/env    # named volume that contains .env
    networks:
      - sims-network

  supplier-mysql:
    image: mysql:8.4
    container_name: supplier-mysql
    restart: always
    environment:
      MYSQL_ROOT_PASSWORD: root5533155
      MYSQL_DATABASE: sims_supplier_service
      MYSQL_USER: admin
      MYSQL_PASSWORD: "supplierservice^5533155"
    volumes:
      - supplier-mysql-data:/var/lib/mysql
    ports:
      - "3316:3306"
    networks:
      - sims-network

volumes:
  supplier-mysql-data:
  supplier_env:        # created once; holds .env content
    external: true     # we maintain it outside the repo
networks:
  sims-network:
    driver: bridge
```

> Note: Compose warns that `version:` is obsolete; safe to remove.

### A.2 — Create the named volume and put `.env` inside it
Run from the **project root** where `docker-compose.yml` lives (USB‑ROOT):
```bash
# create the named volume ONCE
docker volume create supplier_env

# write .env into the volume at /app/env/.env
docker run --rm -v supplier_env:/app/env alpine sh -lc 'cat > /app/env/.env << "EOF"
SUPPLIER_PORT=3220

SUPPLIER_DB_HOST=supplier-mysql
SUPPLIER_DB_PORT=3306
SUPPLIER_DB_USER=admin
SUPPLIER_DB_PASS=supplierservice^5533155
SUPPLIER_DB_NAME=sims_supplier_service

JWT_SECRET=R9f7a@Z!uV4e^K1#yT2p$N6q*D8w&L0h%M3s_B5j+C7x=E2r
JWT_TTL=1d
EOF'
```

Verify inside the running container:
```bash
docker compose exec supplier-backend sh -lc 'ls -la /app/env && echo && cat /app/env/.env'
```

### A.3 — Dockerfile (inside `supplier-backend/`)
```dockerfile
FROM node:20-alpine
WORKDIR /app

COPY package*.json ./
RUN npm install

COPY . .
RUN chmod +x docker-entrypoint.sh

EXPOSE 3220
ENTRYPOINT ["./docker-entrypoint.sh"]
```

### A.4 — docker-entrypoint.sh
```sh
#!/bin/sh
set -e

echo "⏳ Running DB migrations..."
npx sequelize-cli db:migrate

echo "🚀 Starting Supplier Backend..."
node server.js
```

Make it executable (host):
```bash
chmod +x services/supplier-service/supplier-backend/docker-entrypoint.sh
```

### A.5 — Start services
```bash
docker compose up -d --build supplier-backend
docker compose logs -f supplier-backend
# wait for: "supplier-backend running on :3220"
```

Health check:
```bash
curl http://localhost:3220/health
```

---

# PHASE B — Sequelize Configuration

### B.1 — Initialize Sequelize (already done)
```bash
docker compose exec -it supplier-backend sh
npx sequelize-cli init
# if files exist already, use --force cautiously
```

### B.2 — Link folders with `.sequelizerc` (optional but recommended)
```js
// .sequelizerc
const path = require('path');
module.exports = {
  config: path.resolve('config', 'config.js'),
  'models-path': path.resolve('models'),
  'seeders-path': path.resolve('seeders'),
  'migrations-path': path.resolve('migrations'),
};
```

### B.3 — Configure `config/config.js` to read the mounted .env
```js
require('dotenv').config({ path: '/app/env/.env' });

module.exports = {
  development: {
    username: process.env.SUPPLIER_DB_USER,
    password: process.env.SUPPLIER_DB_PASS,
    database: process.env.SUPPLIER_DB_NAME,
    host: process.env.SUPPLIER_DB_HOST,
    port: process.env.SUPPLIER_DB_PORT,
    dialect: 'mysql',
    logging: false,
  }
};
```

> **Important:** In containers, use `supplier-mysql` as host (not `localhost`).

---

# PHASE C — Suppliers Module

### C.1 — Generate model + migration
```bash
npx sequelize-cli model:generate --name Supplier \
  --attributes company_name:string,company_type:string,tax_id:string, \
contact_first_name:string,contact_last_name:string,email:string,phone:string, \
website:string,street:string,city:string,state:string,postal_code:string, \
country:string,payment_term:string,payment_method:string,bank_name:string, \
bank_account_no:string,description:text,status:string
```

### C.2 — Tweak migration (enums, required fields, timestamps)
- Set `company_name` **NOT NULL**.
- `email` unique (optional at DB level; we used model‑level unique).
- `status` ENUM(`active`,`inactive`,`pending`) with default `active`.
- Keep `createdAt`, `updatedAt` (default timestamps).

Run the migration:
```bash
npx sequelize-cli db:migrate
```

(If you had an early test table `suppliers`, remove it)
```bash
docker compose exec supplier-mysql sh -lc \
'mysql -uadmin -p"$MYSQL_PASSWORD" -e "USE sims_supplier_service; DROP TABLE IF EXISTS suppliers; SHOW TABLES;"'
```

### C.3 — Model validations (in `models/supplier.js`)
```js
email: {
  type: DataTypes.STRING,
  allowNull: false,
  unique: { msg: 'Email address already exists' },
  validate: {
    isEmail: { msg: 'Must be a valid email address' },
    notEmpty: { msg: 'Email is required' }
  },
  set(value) {
    if (typeof value === 'string') {
      this.setDataValue('email', value.trim().toLowerCase());
    }
  }
},
company_name: {
  type: DataTypes.STRING,
  allowNull: false,
  validate: { len: [2, 255] }
},
status: {
  type: DataTypes.ENUM('active','inactive','pending'),
  allowNull: false,
  defaultValue: 'active'
}
```

### C.4 — Controller & Routes
- `controllers/supplierController.js` implements `create`, `list`, `getOne`, `update`, `remove` using Sequelize Model APIs.
- `routes/supplier.js` wires endpoints to controller.
- **Mount in `server.js`** (case‑sensitive file names):
```js
app.use('/suppliers', require('./routes/supplier'));
```

### C.5 — Test (curl)
```bash
# Create
curl -X POST http://localhost:3220/suppliers \
  -H "Content-Type: application/json" \
  -d '{"company_name":"Lion Co","email":"lion@example.com","status":"active"}'

# List / Search / Pagination
curl "http://localhost:3220/suppliers?q=Lion&page=1&limit=10"

# Get one
curl http://localhost:3220/suppliers/1

# Update
curl -X PUT http://localhost:3220/suppliers/1 \
  -H "Content-Type: application/json" \
  -d '{"phone":"021-555-9999","payment_term":"30_days","payment_method":"tt"}'

# Delete
curl -X DELETE http://localhost:3220/suppliers/1
```

---

# PHASE D — Validation (Deferred)
We postponed full request validation (Joi/Zod/express-validator) until core entities are stable. Current model‑level checks catch obvious issues (e.g., email format).

---

# PHASE E.1 — Purchase Orders Module (This only for Jeri)

### E.1.1 — Generate model + migration
```bash
npx sequelize-cli model:generate --name PurchaseOrder \
  --attributes supplier_id:integer,branch_id:integer,order_date:date, \
expected_delivery:date,status:enum:{draft,sent,confirmed,delivered,cancelled},notes:text
```
- In the migration, ensure:
  - `supplier_id` **NOT NULL** and references `Suppliers(id)`
  - Add indexes (e.g., `supplier_id`, `status`, `order_date`) via a follow‑up migration if needed.

Run:
```bash
npx sequelize-cli db:migrate
```

### E.1.2 — Associations
- In `models/supplier.js`:
```js
static associate(models) {
  this.hasMany(models.PurchaseOrder, { foreignKey: 'supplier_id' });
}
```
- In `models/purchaseorder.js`:
```js
static associate(models) {
  this.belongsTo(models.Supplier, { foreignKey: 'supplier_id' });
}
```

### E.1.3 — Routes (case‑sensitive!)
Create `routes/purchaseOrders.js` and **export an Express router**:
```js
const router = require('express').Router();
const { PurchaseOrder, Supplier } = require('../models');

router.post('/', async (req, res) => { /* create */ });
router.get('/', async (req, res) => { /* list with filters */ });
router.get('/:id', async (req, res) => { /* get one */ });
router.put('/:id', async (req, res) => { /* update */ });
router.delete('/:id', async (req, res) => { /* delete */ });

module.exports = router;
```
Mount in `server.js`:
```js
app.use('/purchase-orders', require('./routes/purchaseOrders'));
```

> **Common pitfall fixed today:** `TypeError: argument handler must be a function` — occurs when `app.use()` requires the wrong module (e.g., a controller) or the file name case doesn’t match. Ensure the route file exports a router and the `require()` path matches **exactly** (`purchaseOrders.js` vs `purchaseorders.js`).

### E.1.4 — Test (curl)
```bash
# Create (use an existing supplier_id)
curl -X POST http://localhost:3220/purchase-orders \
  -H "Content-Type: application/json" \
  -d '{"supplier_id":2,"branch_id":101,"order_date":"2025-08-10","expected_delivery":"2025-08-15","status":"draft","notes":"first test order"}'

# List
curl "http://localhost:3220/purchase-orders?supplier_id=2"

# Get by id
curl http://localhost:3220/purchase-orders/1
```

---

# Folder Structure (today)
```
supplier-backend/
├── config/
│   ├── config.js                  # loads /app/env/.env
│   └── db.js                      # (legacy pool; Sequelize models used in API)
├── controllers/
│   ├── supplierController.js
│   └── purchaseOrderController.js
├── migrations/
│   ├── YYYYMMDDHHMMSS-create-supplier.js
│   └── YYYYMMDDHHMMSS-create-purchase-order.js
├── models/
│   ├── index.js
│   ├── supplier.js
│   └── purchaseorder.js
├── routes/
│   ├── supplier.js
│   └── purchaseOrders.js
├── seeders/
├── docker-entrypoint.sh
├── Dockerfile
├── package.json
├── server.js
└── README.txt  ← (place this file under supplier-backend/docs if you prefer)
```

---

# Troubleshooting Cheatsheet
- **Service restarts with** `TypeError: argument handler must be a function`  
  → You required the wrong thing in `app.use()`. Ensure the route file exports a router and the file name casing matches exactly.
- **`ECONNREFUSED 127.0.0.1:3306`**  
  → In containers, don’t use `localhost`. Use `supplier-mysql` from the .env and `config/config.js`.
- **Two supplier tables (`Suppliers` and `suppliers`)**  
  → Case matters in table names. Drop the test table: `DROP TABLE IF EXISTS suppliers;`
- **Env not loading**  
  → Verify: `docker compose exec supplier-backend sh -lc 'cat /app/env/.env'`

---

# Useful Commands
```bash
# Build & run just this service
docker compose up -d --build supplier-backend

# Follow logs
docker compose logs -f supplier-backend

# Shell inside container
docker compose exec -it supplier-backend sh

# DB quick checks
docker compose exec supplier-mysql sh -lc \
'mysql -uadmin -p"$MYSQL_PASSWORD" -e "USE sims_supplier_service; SHOW TABLES;"'
docker compose exec supplier-mysql sh -lc \
'mysql -uadmin -p"$MYSQL_PASSWORD" -e "USE sims_supplier_service; DESCRIBE Suppliers;"'
```

---

# Next (PHASE E.2 Preview)
- `PoItems` (line items per PurchaseOrder)
- `DeliveryLogs` (per delivery against a PO)
- Optional: `SupplierPerformance`
- Add input validation (Joi/Zod/express-validator) and error response standardization.
