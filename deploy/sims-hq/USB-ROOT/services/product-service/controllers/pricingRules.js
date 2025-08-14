import mysql from 'mysql2/promise';
import { config } from '../config/index.js';
import { emit } from '../utils/kafka.js';

const pool = mysql.createPool({
  host: config.db.host, port: config.db.port, user: config.db.user,
  password: config.db.pass, database: config.db.name,
  waitForConnections: true, connectionLimit: 10, queueLimit: 0
});

export async function createRule(req, res) {
  const { product_id, rule_name, formula, applicable_branches } = req.body;
  if (!product_id || !formula) return res.status(400).json({ error: 'product_id and formula required' });

  const [r] = await pool.query(
    `INSERT INTO pricing_rules (product_id, rule_name, formula, applicable_branches)
     VALUES (?,?,?,?)`,
    [product_id, rule_name || 'default', formula, applicable_branches || null]
  );
  res.status(201).json({ id: r.insertId });
}

export async function reprice(req, res) {
  const { id } = req.params;
  const [[prod]] = await pool.query(`SELECT * FROM products WHERE id=?`, [id]);
  if (!prod) return res.status(404).json({ error: 'Not found' });

  const [rules] = await pool.query(`SELECT * FROM pricing_rules WHERE product_id=?`, [id]);
  const rule = rules[0];
  let sp = null;

  if (rule) {
    const cp = Number(prod.default_cp || 0);
    // simple "SP = CP * (1 + 0.20)" parser (placeholder)
    const m = rule.formula.match(/CP\s*\*\s*\(1\s*\+\s*([0-9.]+)\)/i);
    if (m) sp = +(cp * (1 + Number(m[1]))).toFixed(2);
  }

  await emit('ProductPriceUpdated', {
    product_id: prod.id,
    default_cp: prod.default_cp,
    computed_sp: sp,
    rule_id: rule?.id || null
  });

  res.json({ product_id: prod.id, computed_sp: sp });
}
