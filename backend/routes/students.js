const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { 
    getAllStudents,
    getStudentById,
    createStudent,
    updateStudent,
    deleteStudent,
    enrollInCourse,
    getStudentResults
} = require('../controllers/studentController');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

// Validation rules
const createStudentValidation = [
    body('full_name').notEmpty().withMessage('Full name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('student_code').notEmpty().withMessage('Student code is required'),
    body('date_of_birth').optional().isDate(),
    body('phone').optional(),
    body('parent_phone').optional()
];

const updateStudentValidation = [
    body('full_name').optional().notEmpty(),
    body('email').optional().isEmail(),
    body('phone').optional(),
    body('status').optional().isIn(['active', 'inactive'])
];

// Routes
router.get('/', authenticateToken, authorizeRole('admin', 'teacher'), getAllStudents);
router.get('/:id', authenticateToken, authorizeRole('admin', 'teacher'), getStudentById);
router.post('/', authenticateToken, authorizeRole('admin'), createStudentValidation, createStudent);
router.put('/:id', authenticateToken, authorizeRole('admin'), updateStudentValidation, updateStudent);
router.delete('/:id', authenticateToken, authorizeRole('admin'), deleteStudent);
router.post('/:id/enroll', authenticateToken, authorizeRole('admin', 'teacher'), enrollInCourse);
router.get('/:id/results', authenticateToken, getStudentResults);

module.exports = router;