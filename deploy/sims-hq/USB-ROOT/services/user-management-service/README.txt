Perfect bro. Here’s a detailed and organized README.txt file for your User Management Backend, including:
	•	Purpose
	•	Folder structure
	•	Tech stack
	•	Step-by-step changes
	•	Docker/env setup
	•	API Gateway integration
	•	Working endpoints
	•	Middleware and auth info

⸻

📁 README.txt – User Management Backend (SIMS)

⸻

📌 Project Overview

This service handles User Management for the SIMS microservices architecture. It includes:
	•	User CRUD operations
	•	Role-based permissions
	•	Designation control
	•	JWT-based authentication
	•	Dockerized setup
	•	Connected to API Gateway

⸻

🧰 Tech Stack
	•	Node.js (v20+)
	•	Express.js
	•	Sequelize ORM
	•	MySQL
	•	JWT for Auth
	•	Docker + Docker Compose
	•	dotenv for env management
	•	Axios (via API Gateway)
	•	RESTful routing

⸻

📂 Folder Structure

user-backend/
├── config/                 # Sequelize DB config + .env loader
│   └── db.js              # Sequelize connect logic
│   └── config.js          # ORM environment configs (dev/test/prod)
├── controllers/           # Request handlers for user, designation, permission
│   └── user.controller.js
│   └── designation.controller.js
│   └── permission.controller.js
├── middleware/            # Custom middlewares
│   └── auth.js            # JWT verification middleware
├── migrations/            # Sequelize DB migrations
├── models/                # Sequelize model definitions
│   └── index.js           # Auto-load all models
│   └── user.js
│   └── designation.js
│   └── permission.js
├── routes/                # REST API route definitions
│   └── user.routes.js
│   └── designation.routes.js
│   └── permission.routes.js
├── seeders/               # Sequelize seed files (optional)
├── server.js              # App entry point
└── Dockerfile             # Container build file


⸻

⚙️ Setup Instructions

🐳 Docker + Volume-based ENV
	•	.env is mounted via Docker volume: /app/env/.env
	•	No hardcoded secrets in image
	•	Docker command auto-injects env using:

require('dotenv').config({ path: '/app/env/.env' });


⸻

🔐 Auth Middleware (/middleware/auth.js)
	•	Validates Authorization: Bearer <JWT> header
	•	Uses JWT_SECRET from env file
	•	Adds req.user = decodedToken if valid

⸻

🌐 API Routes (base: /api/)

➤ /api/user

Method	Path	Auth	Description
GET	/ping	❌	Health check
POST	/create	✅	Create user
GET	/list	✅	List all users
PUT	/update/:id	✅	Update user info
DELETE	/delete/:id	✅	Delete user

➤ /api/designation

Method	Path	Auth	Description
POST	/create	✅	Create designation
GET	/list	✅	List all designations
PUT	/update/:id	✅	Update designation
PUT	/disable/:id	✅	Soft-delete/disable

➤ /api/permission

Method	Path	Auth	Description
GET	/all	✅	Get all permissions
POST	/assign	✅	Assign permissions
GET	/designation/:id	✅	Get permissions by designation


⸻

🔁 API Gateway Integration

In api-gateway/routes/user.backend.js:
	•	Axios client created with baseURL from env:

baseURL: process.env.USER_MGMT_URL || 'http://user-management-service:3200'

	•	Routes like /usermanagement/user/list → proxy to /api/user/list
	•	All methods forward Authorization header (if any)

Gateway path examples:

GET /usermanagement/ping
GET /usermanagement/user/list
POST /usermanagement/user/create


⸻

🔧 Key Changes Made

✅ Backend
	•	Added proper .env loading from /app/env/.env for Docker
	•	Updated models/index.js to avoid undefined config errors
	•	Implemented JWT middleware in /middleware/auth.js
	•	Created modular route/controller/middleware structure
	•	Tested with curl: all endpoints working ✅

✅ API Gateway
	•	Added /routes/user.backend.js with correct axios forwarding
	•	Included bearer token forwarding to backend
	•	Handled errors gracefully with fallback messages

✅ Docker
	•	Used shared env volume for all containers (volume: all-database_env)
	•	Backends read from /app/env/.env, frontend reads from own .env.local

⸻

✅ Test Examples

# Check API Gateway ping
curl http://localhost:40001/usermanagement/ping

# Create user (with JWT token)
curl -X POST http://localhost:40001/usermanagement/user/create \
  -H "Authorization: Bearer <your_token>" \
  -H "Content-Type: application/json" \
  -d '{"firstName":"Ali","lastName":"Zafar","email":"ali@example.com"}'


⸻

Let me know if you want a Markdown version (README.md) or if we’re ready to move to frontend.js next 🚀