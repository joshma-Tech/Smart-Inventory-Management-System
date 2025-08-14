// simple static server for Vite build
const express = require('express');
const path = require('path');

const app = express();
const dist = path.join(__dirname, 'dist');

app.use(express.static(dist));
// SPA fallback
app.get('*', (_, res) => res.sendFile(path.join(dist, 'index.html')));

const PORT = process.env.PORT || 5173;
app.listen(PORT, () => console.log(`supplier-frontend running on :${PORT}`));