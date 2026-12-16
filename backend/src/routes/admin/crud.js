const express = require('express');
const { validate, searchWhere, paginate, findOr404 } = require('../../services/validate');

// Энгийн жагсаалт, үүсгэх, засах, устгах (Partner, History)
module.exports = (Model, { schema, search, order, deleted }) => {
  const router = express.Router();
  router.get('/', async (req, res) => {
    res.json(await paginate(Model, req, { where: searchWhere(req, search), order }));
  });
  router.get('/:id', async (req, res) => res.json(await findOr404(Model, req.params.id)));
  router.post('/', async (req, res) => {
    res.status(201).json(await Model.create(validate(req.body, schema)));
  });
  router.put('/:id', async (req, res) => {
    const row = await findOr404(Model, req.params.id);
    res.json(await row.update(validate(req.body, schema, { partial: true })));
  });
  router.delete('/:id', async (req, res) => {
    const row = await findOr404(Model, req.params.id);
    await row.destroy();
    res.json({ message: deleted });
  });
  return router;
};
