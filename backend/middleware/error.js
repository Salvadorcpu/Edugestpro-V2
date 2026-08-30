const { error } = require('../utils/response');

function notFound(req, res) {
  return error(res, { statusCode: 404, message: `Route non trouvée : ${req.originalUrl}` });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  console.error(err);
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Erreur interne du serveur';
  return error(res, { statusCode, message });
}

module.exports = { notFound, errorHandler };
