const express = require('express');
const router = express.Router();

const {
  createItem,
  listItems,
  updateItem,
  deleteItem,
  createMovement,
  listMovements,
} = require('../controllers/inventoryController');
const {
  createItemValidator,
  updateItemValidator,
  idParamValidator,
  createMovementValidator,
  listItemsValidator,
} = require('../validators/inventoryValidators');
const validate = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { ROLES } = require('../config/constants');

router.use(authenticate, authorize(ROLES.ADMIN));

router.post('/items', createItemValidator, validate, createItem);
router.get('/items', listItemsValidator, validate, listItems);
router.put('/items/:id', updateItemValidator, validate, updateItem);
router.delete('/items/:id', idParamValidator, validate, deleteItem);

router.post('/items/:id/movements', createMovementValidator, validate, createMovement);
router.get('/items/:id/movements', idParamValidator, validate, listMovements);

module.exports = router;
