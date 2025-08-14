import mysql from 'mysql2/promise';
import { config } from '../config/index.js';

const pool = mysql.createPool({
  host: config.db.host, port: config.db.port, user: config.db.user,
  password: config.db.pass, database: config.db.name,
  waitForConnections: true, connectionLimit: 10, queueLimit: 0
});

export async function create(req, res) {
  const { product_id, name, unit, conversion_ratio, sku_code } = req.body;
  if (!product_id || !sku_code) return res.status(400).json({ error: 'product_id and sku_code required' });

  const [[exists]] = await pool.query(`SELECT id FROM variants WHERE sku_code=?`, [sku_code]);
  if (exists) return res.status(409).json({ error: 'SKU already exists' });

  const [r] = await pool.query(
    `INSERT INTO variants (product_id, name, unit, conversion_ratio, sku_code)
     VALUES (?,?,?,?,?)`,
    [product_id, name || null, unit || null, conversion_ratio || 1, sku_code]
  );
  res.status(201).json({ id: r.insertId });
}

export async function update(req, res) {
  const { id } = req.params;
  const fields = ['name','unit','conversion_ratio','sku_code'];
  const set = []; const vals = [];
  for (const f of fields) if (f in req.body) { set.push(`${f}=?`); vals.push(req.body[f]); }
  if (!set.length) return res.status(400).json({ error: 'no fields' });
  vals.push(id);

  const [r] = await pool.query(`UPDATE variants SET ${set.join(',')} WHERE id=?`, vals);
  res.json({ updated: r.affectedRows });
}
