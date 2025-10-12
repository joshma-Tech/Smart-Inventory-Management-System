import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const app = express();
const DIST = path.join(__dirname, 'dist');
// serve built assets
app.use(express.static(DIST));
/**
 * Dynamic Module Federation remote:
 * forwards /remotes/user_app.js -> http://<current-host>:5174/assets/remoteEntry.js
 * (works on localhost AND LAN without hardcoding an IP)
 */
app.get('/remotes/user_app.js', (req, res) => {
  const url = `${req.protocol}://${req.hostname}:5174/assets/remoteEntry.js`;
  res.redirect(302, url);
});

app.get('/remotes/supplier_app.js', (req, res) => {
  const url = `${req.protocol}://${req.hostname}:5177/assets/remoteEntry.js`;
  res.redirect(302, url);
});

app.get('/remotes/product_app.js', (req, res) => {
  const url = `${req.protocol}://${req.hostname}:5178/assets/remoteEntry.js`;
  res.redirect(302, url);
});

app.get('/remotes/purchase_app.js', (req, res) => {
  const url = `${req.protocol}://${req.hostname}:5179/assets/remoteEntry.js`;
  res.redirect(302, url);
});

app.get('/remotes/inventory_app.js', (req, res) => {
  const url = `${req.protocol}://${req.hostname}:5180/assets/remoteEntry.js`;
  res.redirect(302, url);
});

app.get('/remotes/settings_app.js', (req, res) => {
  const url = `${req.protocol}://${req.hostname}:5181/assets/remoteEntry.js`;
  res.redirect(302, url);
});

app.get('/remotes/customer_app.js', (req, res) => {
  const url = `${req.protocol}://${req.hostname}:5182/assets/remoteEntry.js`;
  res.redirect(302, url);
});

app.get('/remotes/sales_app.js', (req, res) => {
  const url = `${req.protocol}://${req.hostname}:5183/assets/remoteEntry.js`;
  res.redirect(302, url);
});




// SPA fallback
app.use((_req, res) => {
  res.sendFile(path.join(DIST, 'index.html'));
});
const PORT = process.env.PORT || 5175;
app.listen(PORT, '0.0.0.0', () => {
  console.log(`🌐 global-frontend running on :${PORT}`);
});