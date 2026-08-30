const { validationResult } = require('express-validator');
const { error } = require('../utils/response');

function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    return error(res, {
      statusCode: 422,
      message: 'Données invalides',
      errors: result.array().map((e) => ({ field: e.path, message: e.msg })),
    });
  }
  next();
}

module.exports = validate;
