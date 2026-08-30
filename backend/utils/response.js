function success(res, { statusCode = 200, message = 'Succès', data = null } = {}) {
  return res.status(statusCode).json({ success: true, message, data });
}

function error(res, { statusCode = 500, message = 'Une erreur est survenue', errors = null } = {}) {
  return res.status(statusCode).json({ success: false, message, errors });
}

module.exports = { success, error };
