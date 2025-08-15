// global-frontend/src/api/client.js
import axios from 'axios';

export default axios.create({
  baseURL: '/api',
  timeout: 8000,
  withCredentials: true,                     // send/receive jwt cookie
});

