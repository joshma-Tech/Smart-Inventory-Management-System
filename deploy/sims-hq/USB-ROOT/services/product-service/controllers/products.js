import mysql from 'mysql2/promise';
import { config } from '../config/index.js';
import { emit } from '../utils/kafka.js';

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.pass,
  database: config.db.name,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
});

export async function create(req, res) {
  const { name, hsn_code, brand_id, category_id, default_cp, tax_type, product_metadata_id } = req.body;
  if (!name) return res.status(400).json({ error: 'name is required' });

  const [r] = await pool.query(
    `INSERT INTO products (name, hsn_code, brand_id, category_id, default_cp, tax_type, product_metadata_id, status)
     VALUES (?,?,?,?,?,?,?,'draft')`,
    [name, hsn_code, brand_id, category_id, default_cp, tax_type, product_metadata_id]
  );
  res.status(201).json({ id: r.insertId });
}

export async function list(req, res) {
  const { q, brand_id, category_id, status } = req.query;
  let sql = `SELECT p.*, b.name AS brand_name, c.name AS category_name
               FROM products p
               LEFT JOIN brands b ON b.id = p.brand_id
               LEFT JOIN categories c ON c.id = p.category_id
              WHERE 1=1`;
  const params = [];
  if (q) { sql += ' AND p.name LIKE ?'; params.push(`%${q}%`); }
  if (brand_id) { sql += ' AND p.brand_id=?'; params.push(brand_id); }
  if (category_id) { sql += ' AND p.category_id=?'; params.push(category_id); }
  if (status) { sql += ' AND p.status=?'; params.push(status); }

  const [rows] = await pool.query(sql, params);
  res.json(rows);
}

export async function get(req, res) {
  const { id } = req.params;
  const [[prod]] = await pool.query(`SELECT * FROM products WHERE id=?`, [id]);
  if (!prod) return res.status(404).json({ error: 'Not found' });

  const [variants] = await pool.query(`SELECT * FROM variants WHERE product_id=?`, [id]);
  const [rules] = await pool.query(`SELECT * FROM pricing_rules WHERE product_id=?`, [id]);
  res.json({ ...prod, variants, pricing_rules: rules });
}

export async function update(req, res) {
  const { id } = req.params;
  const fields = ['name','hsn_code','brand_id','category_id','default_cp','tax_type','product_metadata_id','status'];
  const set = []; const vals = [];
  for (const f of fields) if (f in req.body) { set.push(`${f}=?`); vals.push(req.body[f]); }
  if (!set.length) return res.status(400).json({ error: 'no fields' });
  vals.push(id);

  const [r] = await pool.query(`UPDATE products SET ${set.join(',')} WHERE id=?`, vals);
  res.json({ updated: r.affectedRows });
}

export async function archive(req, res) {
  const { id } = req.params;
  const [r] = await pool.query(`UPDATE products SET status='archived' WHERE id=?`, [id]);
  res.json({ archived: r.affectedRows });
}

export async function publish(req, res) {
  const { id } = req.params;
  const [[p]] = await pool.query(`SELECT * FROM products WHERE id=?`, [id]);
  if (!p) return res.status(404).json({ error: 'Not found' });

  if (p.status !== 'active') await pool.query(`UPDATE products SET status='active' WHERE id=?`, [id]);

  await emit('ProductCreated', {
    id: p.id,
    name: p.name,
    brand_id: p.brand_id,
    category_id: p.category_id,
    hsn_code: p.hsn_code,
    tax_type: p.tax_type
  });

  res.json({ status: 'active', emitted: 'ProductCreated' });
}
