const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { 
    getAllCourses,
    getCourseById,
    createCourse,
    updateCourse,
    deleteCourse,
    getCourseExaminations
} = require('../controllers/courseController');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

// Validation rules
const createCourseValidation = [
    body('course_code').notEmpty().withMessage('Course code is required'),
    body('course_name').notEmpty().withMessage('Course name is required'),
    body('credits').optional().isInt({ min: 1, max: 6 }),
    body('teacher_id').optional().isInt()
];

const updateCourseValidation = [
    body('course_code').optional().notEmpty(),
    body('course_name').optional().notEmpty(),
    body('credits').optional().isInt({ min: 1, max: 6 }),
    body('teacher_id').optional(),
    body('status').optional().isIn(['active', 'inactive'])
];

// Routes
router.get('/', authenticateToken, getAllCourses);
router.get('/:id', authenticateToken, getCourseById);
router.post('/', authenticateToken, authorizeRole('admin'), createCourseValidation, createCourse);
router.put('/:id', authenticateToken, authorizeRole('admin'), updateCourseValidation, updateCourse);
router.delete('/:id', authenticateToken, authorizeRole('admin'), deleteCourse);
router.get('/:id/examinations', authenticateToken, getCourseExaminations);

module.exports = router;