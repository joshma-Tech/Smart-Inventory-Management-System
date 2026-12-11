# Smart Inventory Management System (SIMS)

A microservices inventory and point-of-sale (POS) web app built by a six-person team
for **TechStock Solutions**, as our AUT BCIS R&D Capstone Project (March – November 2025).

> This is a public copy of our team repository, shared with the team's agreement
> for portfolio use. Original repo: Shaik22175079/smart-inventory-ms

## 🧩 Tech Stack

- **Frontend:** React + Vite + Tailwind CSS (Module Federation)
- **Backend:** Node.js / Express (microservices)
- **Database:** MySQL (a separate database per service + Sequelize ORM)
- **Cache:** Redis
- **Storage:** MinIO (product images, PO attachments, GRN uploads)
- **Messaging:** Apache Kafka (branch-to-HQ sync)
- **Gateway:** API Gateway (port 40001)
- **DevOps:** Docker Compose (one-command setup)
- **Auth:** JWT + Role-Based Access Control (RBAC)

## 🏗️ Architecture

- 12 services (auth, users, suppliers, products, purchase orders, inventory,
  sales, customers, settings and more), each with its own backend and frontend
- Each service owns its own MySQL database
- All requests go through one API Gateway
- Runs as about 30 Docker containers, started with one command

## ✅ Core Features Delivered

- Secure login with role-based access (Admin, Manager, Staff)
- Supplier & product management
- Purchase Orders → Receiving (duplicate-safe with idempotency keys)
- Append-only inventory ledger (on-hand stock calculated from movement history)
- Stock tracking by location and status (NORMAL, DAMAGED, REJECTED)
- CSV / PDF exports
- Operational dashboard
- Min/max rules and dead stock view

## 🙋 My Contributions (Josh Ma)

- **Supplier management backend:** secure login, data management and business rules
- **Product catalogue:** search, filtering and image display
- **Staff login and access control:** clear validation and error handling
- **Stock receiving:** prevents duplicate entries and keeps an auditable record of stock changes
- **AI supplier scoring:** helped design the module so predictive models can be added later
- **Documentation:** database diagrams, READMEs and workflow drafts for the team

## 🚀 How to Run Locally

### Prerequisites
- Docker Desktop installed

### Steps
```bash
git clone https://github.com/joshma-Tech/Smart-Inventory-Management-System.git
cd Smart-Inventory-Management-System/deploy/sims-hq/USB-ROOT
docker compose up
```

Open your browser at `http://localhost:5176`

See `install-readme.txt` in the same folder for first-time setup.

## 👥 Team

| Name | Role |
|------|------|
| Asif Ahmed | Backend & Frontend Lead |
| Josh Ma | Backend & Frontend |
| Bradley Curtis | QA & Client Lead |
| Jeri Camacho | Frontend & Docs |
| Ryan Dang | Frontend |
| Dan Vann | Planning |

## 📋 Project Management

- **Methodology:** Structured Iterative Delivery (SID) / Scrumban
- **Tools:** Trello, GitHub, Microsoft Teams, Discord
- **Client:** TechStock Solutions
- **Mentor:** AUT academic mentor

## 📌 Note

Live demo available on request via a local Docker environment.
