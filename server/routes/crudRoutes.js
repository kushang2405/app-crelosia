const express = require('express');
const createCrudController = require('../controllers/crudController');
const { authRequired, staffOnly } = require('../middleware/authMiddleware');

function createCrudRoutes(Model) {
  const router = express.Router();
  const ctrl = createCrudController(Model);

  router.use(authRequired, staffOnly);
  router.get('/', ctrl.list);
  router.get('/:id', ctrl.getById);
  router.post('/', ctrl.create);
  router.put('/:id', ctrl.update);
  router.delete('/:id', ctrl.remove);

  return router;
}

module.exports = createCrudRoutes;
