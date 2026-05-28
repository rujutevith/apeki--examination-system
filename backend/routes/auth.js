const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { 
    login, 
    changePassword, 
    logout, 
    getProfile 
} = require('../controllers/authController');
const { authenticateToken } = require('../middleware/auth');

// Validation rules
const loginValidation = [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required')
];

const changePasswordValidation = [
    body('current_password').notEmpty().withMessage('Current password is required'),
    body('new_password').isLength({ min: 6 }).withMessage('New password must be at least 6 characters')
];

// Routes
router.post('/login', loginValidation, login);
router.post('/change-password', authenticateToken, changePasswordValidation, changePassword);
router.post('/logout', authenticateToken, logout);
router.get('/profile', authenticateToken, getProfile);

module.exports = router;