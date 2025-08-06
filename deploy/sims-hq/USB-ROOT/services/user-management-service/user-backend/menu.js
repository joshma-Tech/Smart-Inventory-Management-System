// user-backend/menu.js

module.exports = [
  {
    key: "user-dashboard",
    name: "User Dashboard",
    route: "/user-dashboard",
    permissions: ["read", "write"]
  },
  {
    key: "designation",
    name: "Designation Management",
    route: "/designation",
    permissions: ["read", "write"]
  },
  {
    key: "permission",
    name: "Permission Management",
    route: "/permission",
    permissions: ["read", "write"]
  }
];