const { Department, Category, Brand } = require('../models');

const ok = (res, data, code=200) => res.status(code).json({ ok:true, data });
const list = (Model) => async (_req,res)=> {
  const rows = await Model.findAll({ order:[['name','ASC']] });
  ok(res, rows.map(r=>({ id:r.id, name:r.name })));
};
const ensure = (Model) => async (req,res)=> {
  const name = String(req.body?.name||'').trim();
  if (!name) return res.status(400).json({ ok:false, message:'name is required' });
  const found = await Model.findOne({ where:{ name } });
  if (found) return ok(res, { id:found.id, name:found.name });
  const row = await Model.create({ name });
  ok(res, { id:row.id, name:row.name }, 201);
};

module.exports = {
  listDepartments: list(Department),
  createDepartment: ensure(Department),
  listCategories:   list(Category),
  createCategory:   ensure(Category),
  listBrands:       list(Brand),
  createBrand:      ensure(Brand),
};