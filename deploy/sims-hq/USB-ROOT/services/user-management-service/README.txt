user-management-service/
│
├── backend/
│   ├── config/
│   │   └── db.js                    # MySQL connection (using Sequelize or Knex)
│   │
│   ├── controllers/
│   │   ├── user.controller.js       # Create, edit, fetch users
│   │   ├── designation.controller.js# Designation CRUD
│   │   └── permission.controller.js # Custom RBAC toggles
│   │
│   ├── models/
│   │   ├── user.model.js
│   │   ├── designation.model.js
│   │   ├── permission.model.js
│   │   ├── branch.model.js
│   │   └── department.model.js
│   │
│   ├── routes/
│   │   ├── user.routes.js
│   │   ├── designation.routes.js
│   │   └── permission.routes.js
│   │
│   ├── services/
│   │   ├── user.service.js
│   │   └── permission.service.js
│   │
│   ├── middleware/
│   │   └── auth.js                  # JWT verify (token comes from auth-login-service)
│   │
│   ├── utils/
│   │   └── rbac.js                  # Merge designation + custom roles
│   │
│   ├── server.js                    # Starts the backend API server
│   ├── Dockerfile                   # Docker image for backend
│   ├── .env                         # MySQL creds, service name
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── UserForm.jsx         # Add/Edit user
│   │   │   ├── DesignationForm.jsx
│   │   │   ├── SearchBar.jsx
│   │   │   └── RoleSettings.jsx     # Custom RBAC UI
│   │   ├── pages/
│   │   │   └── UserDashboard.jsx
│   │   ├── api/
│   │   │   └── userApi.js           # Axios calls to backend via gateway
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── vite.config.js
│   ├── Dockerfile                   # Docker image for React frontend
│   └── package.json
│
├── docker-compose.yml              # Optional if you want to run DB + frontend + backend together
└── README.md