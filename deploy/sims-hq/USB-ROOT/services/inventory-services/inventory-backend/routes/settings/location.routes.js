// routes/settings/location.routes.js
const express = require('express');
const Ctrl = require('../../controllers/settings/location.controller');

const router = express.Router();

/** Base path (mounted in server.js as /inventory/location) */

/* Read */
router.get('/',                   Ctrl.list);         // ?parent_id=&type=&active=true
router.get('/stats', Ctrl.stats);
router.get('/tree',               Ctrl.tree);         // whole tree (optional: ?root_id=)
router.get('/breadcrumbs/:id',    Ctrl.breadcrumbs);
router.get('/check/code/:full_code', Ctrl.checkCodeUnique); // {unique:true/false}
router.get('/:id',                Ctrl.getOne);

/* Write */
router.post('/',                  Ctrl.create);       // { parent_id, type, name, full_code, ... }
router.put('/:id',                Ctrl.update);       // partial update
router.delete('/:id',             Ctrl.archive);      // soft-delete (is_active=false)
router.post('/:id/restore',       Ctrl.restore);      // set is_active=true

module.exports = router;

/* Mount in your app:
   const locationRoutes = require('./routes/settings/location.routes');
   app.use('/inventory/location', locationRoutes);

   Permission mapping (granular):
     inventory.locations.view    → GET /, GET /tree, GET /breadcrumbs/:id,
                                   GET /check/code/:full_code, GET /:id
     inventory.locations.create  → POST /
     inventory.locations.edit    → PUT /:id, POST /:id/restore
     inventory.locations.delete  → DELETE /:id

   (Alternative coarse-grained settings perms):
     inventory.settings.read   → all GETs above
     inventory.settings.write  → POST/PUT/DELETE/restore
*/