const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { 
    getAllTeachers,
    getTeacherById,
    createTeacher,
    updateTeacher,
    deleteTeacher,
    getTeacherCourses
} = require('../controllers/teacherController');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

// Validation rules
const createTeacherValidation = [
    body('full_name').notEmpty().withMessage('Full name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('teacher_code').notEmpty().withMessage('Teacher code is required'),
    body('qualification').optional(),
    body('specialization').optional(),
    body('phone').optional()
];

const updateTeacherValidation = [
    body('full_name').optional().notEmpty(),
    body('email').optional().isEmail(),
    body('qualification').optional(),
    body('specialization').optional(),
    body('phone').optional(),
    body('status').optional().isIn(['active', 'inactive'])
];

// Routes
router.get('/', authenticateToken, authorizeRole('admin'), getAllTeachers);
router.get('/:id', authenticateToken, authorizeRole('admin'), getTeacherById);
router.post('/', authenticateToken, authorizeRole('admin'), createTeacherValidation, createTeacher);
router.put('/:id', authenticateToken, authorizeRole('admin'), updateTeacherValidation, updateTeacher);
router.delete('/:id', authenticateToken, authorizeRole('admin'), deleteTeacher);
router.get('/:id/courses', authenticateToken, getTeacherCourses);

module.exports = router;