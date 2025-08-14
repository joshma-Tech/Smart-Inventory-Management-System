import { Router } from 'express';
import { requireAuth, permit } from '../middleware/auth.js';
import * as P from '../controllers/products.js';
import * as V from '../controllers/variants.js';
import * as R from '../controllers/pricingRules.js';

const r = Router();

r.get('/health', (_req, res) => res.json({ ok: true, service: 'product-service' }));

r.use(requireAuth);

// products
r.post('/products', permit('Admin','ProductManager'), P.create);
r.get('/products', P.list);
r.get('/products/:id', P.get);
r.put('/products/:id', permit('Admin','ProductManager'), P.update);
r.delete('/products/:id', permit('Admin','ProductManager'), P.archive);
r.post('/products/:id/publish', permit('Admin','ProductManager'), P.publish);
r.post('/products/:id/reprice', permit('Admin','ProductManager'), R.reprice);

// variants
r.post('/variants', permit('Admin','ProductManager'), V.create);
r.put('/variants/:id', permit('Admin','ProductManager'), V.update);

// pricing rules
r.post('/pricing-rules', permit('Admin','ProductManager'), R.createRule);

export default r;
