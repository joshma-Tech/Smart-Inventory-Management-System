import axios from 'axios';
import dotenv from 'dotenv';

dotenv.config(); // Make sure environment variables are loaded

// Pick the value from .env or default to Docker service name
const AUTH_URL = process.env.AUTH_SERVICE_URL || 'http://auth-login-service:3000';

export const login = async (req, res) => {
  try {
    const response = await axios.post(`${AUTH_URL}/lgoin`, req.body);
    res.status(response.status).json(response.data);
  } catch (error) {
    console.error('❌ Error from auth service:', error.message);

    // If there's a response from the auth service, use its status and message
    res
      .status(error.response?.status || 500)
      .json(error.response?.data || { error: 'Gateway error' });
  }
};
