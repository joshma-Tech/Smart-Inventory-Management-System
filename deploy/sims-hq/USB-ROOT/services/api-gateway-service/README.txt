
📘 api-gateway-service – SIMS HQ Microservice Gateway

⸻

🧾 Overview:

The api-gateway-service acts as a central routing layer in the SIMS HQ architecture. It receives requests from the frontend, forwards them to appropriate microservices (e.g., auth-login-service), and returns the response.

⸻

🛠️ Tools & Technologies Used:

Tool	Purpose
Express.js	Backend server / routing
Axios	Forwarding requests to microservices
Dotenv	Managing environment variables
CORS	Handling cross-origin requests
Docker	Containerization
Nodemon	Dev server with auto-restart on changes


⸻

📁 Folder Structure:

api-gateway-service/
│
├── config/               → Config files (e.g., logger)
├── middleware/           → Custom middleware (if any)
├── routes/
│   └── auth.routes.js    → Auth route (POST /api/login)
├── services/
│   └── auth.service.js   → Logic to call auth-login-service
├── .env                  → Contains AUTH_SERVICE_URL, etc.
├── dockerfile            → For containerizing the gateway
├── package.json          → Project metadata & dependencies
├── server.js             → Entry point


⸻

🔗 How to Connect a New Microservice:
	1.	Add a new route file in /routes/ (e.g., inventory.routes.js).
	2.	Create a corresponding service in /services/ that uses axios to forward requests:

const INVENTORY_URL = process.env.INVENTORY_SERVICE_URL || 'http://inventory-service:3002';
const res = await axios.get(`${INVENTORY_URL}/items`);


	3.	Register the route in server.js:

import inventoryRoutes from './routes/inventory.routes.js';
app.use('/api/inventory', inventoryRoutes);


	4.	Update .env with the new service’s internal Docker URL:

INVENTORY_SERVICE_URL=http://inventory-service:3002



⸻

🚀 How to Run:

# Local
npm install
npm run start

# Inside Docker
docker build -t api-gateway-service .
docker run --env-file .env -p 40001:40001 api-gateway-service


⸻

✅ Example Auth Route

auth.routes.js

import express from 'express';
import { login } from '../services/auth.service.js';

const router = express.Router();
router.post('/', login);
export default router;

auth.service.js

const AUTH_URL = process.env.AUTH_SERVICE_URL || 'http://auth-login-service:3000';

export const login = async (req, res) => {
  const response = await axios.post(`${AUTH_URL}/login`, req.body);
  res.status(response.status).json(response.data);
};


⸻

To connect your frontend to the api-gateway-service and to connect backend services behind it, follow this structured guide:

⸻

🧩 FRONTEND → API GATEWAY

✅ What to add in your frontend (e.g. React, Vite, etc.):
	1.	Set the correct API base URL:
	•	For local dev (Vite):
vite.config.js:

server: {
  proxy: {
    '/api': {
      target: 'http://localhost:40001', // API Gateway port
      changeOrigin: true,
    }
  }
}


	2.	Use /api/<route> format in fetch/axios:

// Example login call
await axios.post('/api/login', { username, password });


	3.	✅ This structure allows the frontend to only talk to the gateway, not directly to individual microservices.

⸻

🧩 API GATEWAY → BACKEND MICROSERVICE

✅ What to add in the service (e.g., auth-login-service):
	1.	Expose endpoints normally:
	•	Example in auth-login-service:

app.post('/login', (req, res) => {
  // validate and respond with token
});


	2.	Make sure the Docker service has a hostname in Docker Compose:

services:
  auth-login-service:
    container_name: auth-login-service
    build: ./services/auth-login-service/backend
    ports:
      - "3000:3000"
    networks:
      - sims-network


	3.	In the API Gateway, forward requests using axios:

const AUTH_URL = process.env.AUTH_SERVICE_URL || 'http://auth-login-service:3000';

const response = await axios.post(`${AUTH_URL}/login`, req.body);


	4.	Add environment variable to Gateway (.env or Docker volume):

AUTH_SERVICE_URL=http://auth-login-service:3000



⸻

📶 Data Flow Summary:

Frontend (React/Vite)
    ↓       axios.post('/api/login')
API Gateway (Port 40001)
    ↓       forwards to...
auth-login-service (Port 3000)
    ↓       responds back to Gateway
API Gateway → Frontend (response)


