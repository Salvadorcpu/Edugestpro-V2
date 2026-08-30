const express = require('express');
const router = express.Router();

const { login, me, updatePassword, forgotPassword, resetPassword } = require('../controllers/authController');
const {
  loginValidator,
  updatePasswordValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} = require('../validators/authValidators');
const validate = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

router.post('/login', loginValidator, validate, login);
router.get('/me', authenticate, me);
router.put('/me/password', authenticate, updatePasswordValidator, validate, updatePassword);
router.post('/forgot-password', forgotPasswordValidator, validate, forgotPassword);
router.post('/reset-password', resetPasswordValidator, validate, resetPassword);

module.exports = router;
