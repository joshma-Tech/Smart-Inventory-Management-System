// services/customer-services/customer-backend/routes/customer.routes.js
const express = require('express');

// If your project already has one big controller file, keep using it and
// point multiple handlers from there. Otherwise, split like below:
const Customers = require('../controllers/customer.controller');
const Branches  = require('../controllers/branch.controller');
const Shipping  = require('../controllers/shipping.controller');
const Contacts  = require('../controllers/contact.controller');

const router = express.Router();

/* ───────────────────────────────────────────
   Health
   ─────────────────────────────────────────── */
router.get('/ping',   (_req, res) => res.json({ ok: true, svc: 'customer-backend' }));
router.get('/health', (_req, res) => res.json({ ok: true }));

/* ───────────────────────────────────────────
   Customers (CRUD + export)
   GW permission:
     - list   → customer.list
     - view   → customer.view
     - create → customer.create
     - edit   → customer.edit
     - delete → customer.delete
     - export → customer.export
   ─────────────────────────────────────────── */
router.get('/count',        Customers.count);  
router.get('/list',         Customers.list);       // ?q=&status=&page=&size=
router.get('/view/:id',     Customers.getOne);
router.post('/create',      Customers.create);
router.put('/update/:id',   Customers.update);
router.delete('/delete/:id',Customers.remove);
router.get('/export',       Customers.exportCSV);

/* ───────────────────────────────────────────
   Branches (child of customer)
   GW permission mapping (reuse 6 keys):
     - list/view → customer.view
     - create    → customer.create
     - edit      → customer.edit
     - delete    → customer.delete
   ─────────────────────────────────────────── */
router.get('/branch/list',                     Branches.list);            // ?customer_id=
router.post('/branch/create',                  Branches.create);          // { customer_id, ... }
router.put('/branch/update/:id',               Branches.update);
router.delete('/branch/delete/:id',            Branches.remove);

/* ───────────────────────────────────────────
   Shipping locations (child of branch)
   GW permission mapping:
     - list/view → customer.view
     - create    → customer.create
     - edit      → customer.edit
     - delete    → customer.delete
   ─────────────────────────────────────────── */
router.get('/shipping/list',                   Shipping.list);            // ?branch_id=
router.post('/shipping/create',                Shipping.create);          // { branch_id, ... }
router.put('/shipping/update/:id',             Shipping.update);
router.delete('/shipping/delete/:id',          Shipping.remove);

/* ───────────────────────────────────────────
   Contacts + contact-branch links
   GW permission mapping:
     - list/view/links → customer.view
     - create/link/unlink → customer.create  (or use .edit if you prefer)
     - delete → customer.delete
   ─────────────────────────────────────────── */
router.get('/contact/list',                    Contacts.list);            // ?customer_id=
router.post('/contact/create',                 Contacts.create);          // { customer_id, ... }
router.delete('/contact/delete/:id',           Contacts.remove);

router.post('/contact/link',                   Contacts.link);            // { contact_id, branch_id, is_primary? }
router.post('/contact/unlink',                 Contacts.unlink);          // { contact_id, branch_id }
router.get('/contact/links',                   Contacts.links);           // ?customer_id=

module.exports = router;

/* Mount in your backend server (once):
   const customerRoutes = require('./routes/customer.routes');
   app.use('/customer', customerRoutes);

   This makes final paths like:
     GET  /customer/list
     GET  /customer/view/:id
     ...
     POST /customer/contact/link
*/