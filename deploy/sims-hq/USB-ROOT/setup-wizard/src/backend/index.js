const express  = require('express');
const bodyPar  = require('body-parser');
const fs       = require('fs');
const path     = require('path');
const os       = require('os');
const net      = require('net');
const { execSync } = require('child_process');
const app         = express();
const wizardPort  = 5050;                           // port the wizard uses
const projectRoot = '/app/env';

app.use(bodyPar.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

/* ── helpers ─────────────────────────────────────────────── */


const isIPv4 = ip  => net.isIP(ip) === 4;
const isHost = dns => /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(dns);
/* ────────────────────────────────────────────────────────── */

/* ── GET /setup ──────────────────────────────────────────── */
/* ── GET /setup ──────────────────────────────────────────── */
app.get('/setup', (req, res) => {
  if (fs.existsSync(path.join(projectRoot, '.setup-lock')))
    return res.send('<h2>Setup already complete!</h2>');

  const html = fs.readFileSync(
    path.join(__dirname, 'views', 'setup.html'), 'utf8'
  )
  .replace('{{LAN_IP}}', '')
  .replace('{{BR1_LAN}}', 'kafka1:19092')
  .replace('{{BR2_LAN}}', 'kafka2:19093')
  .replace('{{BR3_LAN}}', 'kafka3:19094')
  .replace('{{BOOTSTRAP_LAN}}', 'kafka1:9092,kafka2:9093,kafka3:9094');

  res.send(html);
});

/* ── POST /setup ─────────────────────────────────────────── */
app.post('/setup', async (req, res) => {
  const f = req.body;
 const lanIP = f.hqLan; // use manually entered LAN IP

  /* 1 ▸ validate IP / DNS format */
  if (!isIPv4(f.hqLan))                  return res.send('Invalid HQ LAN IP');
  if (f.hqWanIp  && !isIPv4(f.hqWanIp))  return res.send('Invalid HQ WAN IP');
  if (f.hqWanDns && !isHost(f.hqWanDns)) return res.send('Invalid HQ WAN DNS');

  /* 2 ▸ use fixed API port */
  const apiPort = 33030;          // always the same

  /* 3 ▸ build bootstrap strings */
  const br1Lan = `${lanIP}:19092`;
  const br2Lan = `${lanIP}:19093`;
  const br3Lan = `${lanIP}:19094`;
  const BOOT_LAN = `${br1Lan},${br2Lan},${br3Lan}`;
  const BOOT_WAN = [f.br1WanIp, f.br2WanIp, f.br3WanIp]
                   .filter(Boolean).join(',');

  /* 4 ▸ write .env and .setup-lock to /app/env (volume) */
  const env = `
ADMIN_USER=${f.adminUser}
ADMIN_PASS=${f.adminPass}
JWT_SECRET=${f.jwtSecret}

HQ_LAN_HOST=${f.hqLan}
HQ_WAN_IP=${f.hqWanIp}
HQ_WAN_DNS=${f.hqWanDns}
HQ_API_PORT=${apiPort}

BROKER1_LAN=${br1Lan}
BROKER2_LAN=${br2Lan}
BROKER3_LAN=${br3Lan}
KAFKA_BOOTSTRAP_LAN=${BOOT_LAN}

BROKER1_WAN=${f.br1WanIp || f.br1WanDns}
BROKER2_WAN=${f.br2WanIp || f.br2WanDns}
BROKER3_WAN=${f.br3WanIp || f.br3WanDns}
KAFKA_BOOTSTRAP_WAN=${BOOT_WAN}
`.trim() + '\n';



  fs.writeFileSync(path.join(projectRoot, '.env'), env);
  fs.writeFileSync(path.join(projectRoot, '.setup-lock'), 'locked');
  res.send('<h2>✅ Setup complete – restart the SIMS stack.</h2>');



});

/* ── redirect root ──────────────────────────────────────── */
app.get('/', (_, res) => res.redirect('/setup'));
app.listen(wizardPort, () =>
  console.log(`Wizard ⇒ http://localhost:${wizardPort}/setup`)
);