// src/api/client.js
import axios from 'axios';

// Use the browser’s current host so it works on LAN (not just localhost)
const proto = window.location.protocol;     // "http:" or "https:"
const host  = window.location.hostname;     // e.g. "172.20.10.13" or "localhost"
const API   = `${proto}//${host}:40001`;    // http://<host>:40001

const client = axios.create({
  baseURL: API,
  timeout: 8000,
  withCredentials: true, // send/receive HttpOnly cookie
});

export default client;