// src/components/purchaseorders/poApi.jsx
// Thin re-export so all components can keep: `import { ... } from './poApi'`

export {
  listPOs,
  getPO,
  createPO,
  updatePO,
  deletePO,
  confirmPO,
  cancelPO,
  addLine,
  updateLine,
  deleteLine,
  addCharge,
  updateCharge,
  deleteCharge,
  addAttachment,
  deleteAttachment,
  listQcTemplates,
  listSuppliers, 
  listProducts,
  getProduct 
} from '../../api.js';