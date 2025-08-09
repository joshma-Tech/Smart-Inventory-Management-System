Dev: Josh
SUPPLIER-BACKEND SERVICE - SIMS PROJECT (README)

📌 Overview
-----------
The supplier-backend is a containerized Node.js microservice designed to manage supplier data as part of the Smart Inventory Management System (SIMS). It uses Express.js, Sequelize ORM, MySQL, and runs in Docker with automatic database migrations and JWT-ready config.

🚀 Tech Stack
-------------
- Node.js 20 (Alpine)
- Express.js
- MySQL 8.4
- Sequelize ORM
- Docker & Docker Compose
- dotenv (.env mounted via volume)
- JWT (ready to integrate)

📁 Folder Structure
-------------------
supplier-backend/
├── config/                # DB pool & Sequelize config
├── controllers/           # Controllers (TBD)
├── middleware/            # Auth middleware (TBD)
├── migrations/            # Sequelize migrations
├── models/                # Sequelize models
├── routes/                # Express route files (TBD)
├── seeders/               # Optional data seeding
├── utils/                 # Utility helpers (TBD)
├── server.js              # Express server entry
├── docker-entrypoint.sh   # Runs DB migrations + starts server
├── Dockerfile             # Docker build instructions
├── .env                   # Mounted from supplier_env volume
├── .gitignore
├── .dockerignore

⚙️ Environment Variables (.env)
-------------------------------
Loaded from volume: supplier_env mounted to /app/env/.env

Example:

SUPPLIER_PORT=3220

SUPPLIER_DB_HOST=supplier-mysql
SUPPLIER_DB_PORT=3306
SUPPLIER_DB_USER=admin
SUPPLIER_DB_PASS=supplierservice^5533155
SUPPLIER_DB_NAME=sims_supplier_service

JWT_SECRET=R9f7a@Z!uV4e^K1#yT2p$N6q*D8w&L0h%M3s_B5j+C7x=E2r
JWT_TTL=1d

🐳 Docker Integration
---------------------
- Dockerfile EXPOSES port 3220 (from .env)
- docker-entrypoint.sh runs Sequelize migrations then starts the server
- supplier_env volume mounts the .env file to /app/env

Docker Compose block for supplier-backend:

  supplier-backend:
    container_name: supplier-backend
    build:
      context: ./services/supplier-service/supplier-backend
    ports:
      - "3220:3220"
    restart: unless-stopped
    depends_on:
      - supplier-mysql
    volumes:
      - ./services/supplier-service/supplier-backend:/app
      - supplier_env:/app/env
    networks:
      - sims-network

📦 Sequelize CLI Usage
----------------------
npx sequelize-cli model:generate --name Supplier --attributes name:string,email:string
npx sequelize-cli db:migrate
npx sequelize-cli db:seed:all

🧪 Test Route
-------------
GET /suppliers → returns all suppliers (if table exists)

📂 .gitignore Highlights
------------------------
- node_modules/
- .env
- logs/
- coverage/
- config/config.json

📂 .dockerignore Highlights
---------------------------
- .env
- .git/
- node_modules/
- coverage/

🔁 Startup Workflow
-------------------
1. Make sure `supplier_env` volume exists and contains valid .env
2. Build & run service:

   docker-compose build supplier-backend
   docker-compose up supplier-backend

3. Or run all services:
   docker-compose up --build -d

✅ Author: Josh (Back-End Developer, SIMS Project)
