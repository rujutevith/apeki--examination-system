const db = require('../config/db');
const { validationResult } = require('express-validator');

// @desc    Get all courses
// @route   GET /api/courses
// @access  Private (Admin, Teacher)
const getAllCourses = async (req, res) => {
    try {
        let query = `
            SELECT 
                c.id,
                c.course_code,
                c.course_name,
                c.description,
                c.credits,
                c.status,
                c.created_at,
                t.id as teacher_id,
                t.teacher_code,
                u.full_name as teacher_name,
                COUNT(DISTINCT sc.student_id) as enrolled_students,
                COUNT(DISTINCT e.id) as exams_count
            FROM courses c
            LEFT JOIN teachers t ON c.teacher_id = t.id
            LEFT JOIN users u ON t.user_id = u.id
            LEFT JOIN student_courses sc ON c.id = sc.course_id AND sc.status = 'active'
            LEFT JOIN examinations e ON c.id = e.course_id AND e.status != 'deleted'
            WHERE c.status = 'active'
        `;
        
        // If user is teacher, only show their courses
        if (req.user.role === 'teacher') {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE user_id = ?', 
                [req.user.id]
            );
            if (teacher.length > 0) {
                query += ` AND c.teacher_id = ${teacher[0].id}`;
            }
        }
        
        query += ` GROUP BY c.id ORDER BY c.course_code ASC`;
        
        const [courses] = await db.query(query);
        
        res.json({
            success: true,
            data: courses,
            count: courses.length
        });
    } catch (error) {
        console.error('Error fetching courses:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch courses',
            error: error.message 
        });
    }
};

// @desc    Get single course by ID
// @route   GET /api/courses/:id
// @access  Private (Admin, Teacher, Student)
const getCourseById = async (req, res) => {
    try {
        const [courses] = await db.query(`
            SELECT 
                c.*,
                t.id as teacher_id,
                t.teacher_code,
                u.full_name as teacher_name,
                u.email as teacher_email,
                (SELECT COUNT(*) FROM student_courses WHERE course_id = c.id AND status = 'active') as enrolled_students,
                (SELECT COUNT(*) FROM examinations WHERE course_id = c.id AND status != 'deleted') as total_exams
            FROM courses c
            LEFT JOIN teachers t ON c.teacher_id = t.id
            LEFT JOIN users u ON t.user_id = u.id
            WHERE c.id = ?
        `, [req.params.id]);
        
        if (courses.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Course not found' 
            });
        }
        
        const course = courses[0];
        
        // Get enrolled students (for admin/teacher)
        if (req.user.role !== 'student') {
            const [students] = await db.query(`
                SELECT 
                    s.id,
                    s.student_code,
                    u.full_name,
                    u.email,
                    sc.enrollment_date,
                    sc.status
                FROM student_courses sc
                JOIN students s ON sc.student_id = s.id
                JOIN users u ON s.user_id = u.id
                WHERE sc.course_id = ? AND sc.status = 'active'
            `, [req.params.id]);
            course.enrolled_students_list = students;
        }
        
        // Get examinations
        const [exams] = await db.query(`
            SELECT 
                e.id,
                e.exam_code,
                e.exam_name,
                e.exam_date,
                e.total_marks,
                e.duration_minutes,
                e.status,
                COUNT(DISTINCT q.id) as total_questions,
                COUNT(DISTINCT er.id) as attempts
            FROM examinations e
            LEFT JOIN questions q ON e.id = q.exam_id
            LEFT JOIN exam_results er ON e.id = er.exam_id
            WHERE e.course_id = ? AND e.status != 'deleted'
            GROUP BY e.id
            ORDER BY e.exam_date DESC
        `, [req.params.id]);
        
        res.json({
            success: true,
            data: {
                ...course,
                examinations: exams
            }
        });
    } catch (error) {
        console.error('Error fetching course:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch course',
            error: error.message 
        });
    }
};

// @desc    Create new course
// @route   POST /api/courses
// @access  Private (Admin only)
const createCourse = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false, 
            errors: errors.array() 
        });
    }

    try {
        const { course_code, course_name, description, credits, teacher_id } = req.body;
        
        // Check if course code already exists
        const [existingCourse] = await db.query(
            'SELECT id FROM courses WHERE course_code = ?', 
            [course_code]
        );
        
        if (existingCourse.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Course code already exists' 
            });
        }
        
        // If teacher_id provided, verify teacher exists and is active
        if (teacher_id) {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE id = ? AND status = "active"', 
                [teacher_id]
            );
            if (teacher.length === 0) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Invalid teacher ID or teacher not active' 
                });
            }
        }
        
        const [result] = await db.query(
            `INSERT INTO courses 
            (course_code, course_name, description, credits, teacher_id, status) 
            VALUES (?, ?, ?, ?, ?, ?)`,
            [course_code, course_name, description || null, credits || 3, teacher_id || null, 'active']
        );
        
        // Log activity
        await db.query(
            'INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)',
            [req.user.id, 'create_course', `Created course: ${course_code} - ${course_name}`]
        );
        
        res.status(201).json({ 
            success: true, 
            message: 'Course created successfully',
            data: {
                id: result.insertId,
                course_code,
                course_name
            }
        });
    } catch (error) {
        console.error('Error creating course:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to create course',
            error: error.message 
        });
    }
};

// @desc    Update course
// @route   PUT /api/courses/:id
// @access  Private (Admin only)
const updateCourse = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false, 
            errors: errors.array() 
        });
    }

    try {
        const courseId = req.params.id;
        const { course_code, course_name, description, credits, teacher_id, status } = req.body;
        
        // Check if course exists
        const [course] = await db.query(
            'SELECT id, course_code FROM courses WHERE id = ?', 
            [courseId]
        );
        
        if (course.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Course not found' 
            });
        }
        
        // Check if new course code conflicts with existing
        if (course_code && course_code !== course[0].course_code) {
            const [existing] = await db.query(
                'SELECT id FROM courses WHERE course_code = ? AND id != ?', 
                [course_code, courseId]
            );
            if (existing.length > 0) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Course code already exists' 
                });
            }
        }
        
        // If teacher_id provided, verify teacher exists
        if (teacher_id !== undefined && teacher_id !== null) {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE id = ? AND status = "active"', 
                [teacher_id]
            );
            if (teacher.length === 0 && teacher_id !== null) {
                return res.status(400).json({ 
                    success: false, 
                    message: 'Invalid teacher ID or teacher not active' 
                });
            }
        }
        
        // Build update query dynamically
        const updateFields = [];
        const updateValues = [];
        
        if (course_code) {
            updateFields.push('course_code = ?');
            updateValues.push(course_code);
        }
        if (course_name) {
            updateFields.push('course_name = ?');
            updateValues.push(course_name);
        }
        if (description !== undefined) {
            updateFields.push('description = ?');
            updateValues.push(description);
        }
        if (credits) {
            updateFields.push('credits = ?');
            updateValues.push(credits);
        }
        if (teacher_id !== undefined) {
            updateFields.push('teacher_id = ?');
            updateValues.push(teacher_id);
        }
        if (status) {
            updateFields.push('status = ?');
            updateValues.push(status);
        }
        
        if (updateFields.length === 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'No fields to update' 
            });
        }
        
        updateValues.push(courseId);
        await db.query(
            `UPDATE courses SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );
        
        res.json({ 
            success: true, 
            message: 'Course updated successfully' 
        });
    } catch (error) {
        console.error('Error updating course:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to update course',
            error: error.message 
        });
    }
};

// @desc    Delete course (soft delete)
// @route   DELETE /api/courses/:id
// @access  Private (Admin only)
const deleteCourse = async (req, res) => {
    try {
        const courseId = req.params.id;
        
        // Check if course exists
        const [course] = await db.query(
            'SELECT id, course_name FROM courses WHERE id = ?', 
            [courseId]
        );
        
        if (course.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Course not found' 
            });
        }
        
        // Check if course has any active examinations
        const [exams] = await db.query(
            'SELECT id FROM examinations WHERE course_id = ? AND status != "deleted"', 
            [courseId]
        );
        
        if (exams.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Cannot delete course with existing examinations. Delete or complete examinations first.' 
            });
        }
        
        // Check if course has enrolled students
        const [students] = await db.query(
            'SELECT id FROM student_courses WHERE course_id = ? AND status = "active"', 
            [courseId]
        );
        
        if (students.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Cannot delete course with enrolled students. Remove students first.' 
            });
        }
        
        // Soft delete - update status
        await db.query(
            'UPDATE courses SET status = ? WHERE id = ?',
            ['inactive', courseId]
        );
        
        res.json({ 
            success: true, 
            message: 'Course deleted successfully' 
        });
    } catch (error) {
        console.error('Error deleting course:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to delete course',
            error: error.message 
        });
    }
};

// @desc    Get course examinations
// @route   GET /api/courses/:id/examinations
// @access  Private (Admin, Teacher, Student)
const getCourseExaminations = async (req, res) => {
    try {
        const courseId = req.params.id;
        
        const [exams] = await db.query(`
            SELECT 
                e.id,
                e.exam_code,
                e.exam_name,
                e.duration_minutes,
                e.total_marks,
                e.passing_marks,
                e.exam_date,
                e.start_time,
                e.end_time,
                e.status,
                COUNT(DISTINCT q.id) as total_questions,
                COUNT(DISTINCT er.id) as attempts
            FROM examinations e
            LEFT JOIN questions q ON e.id = q.exam_id
            LEFT JOIN exam_results er ON e.id = er.exam_id
            WHERE e.course_id = ? AND e.status != 'deleted'
            GROUP BY e.id
            ORDER BY e.exam_date DESC
        `, [courseId]);
        
        // If student, check if they've taken each exam
        if (req.user.role === 'student') {
            const [student] = await db.query(
                'SELECT id FROM students WHERE user_id = ?', 
                [req.user.id]
            );
            
            if (student.length > 0) {
                for (let exam of exams) {
                    const [taken] = await db.query(
                        'SELECT id, score, percentage, grade FROM exam_results WHERE student_id = ? AND exam_id = ?',
                        [student[0].id, exam.id]
                    );
                    exam.taken = taken.length > 0;
                    if (exam.taken) {
                        exam.score = taken[0].score;
                        exam.percentage = taken[0].percentage;
                        exam.grade = taken[0].grade;
                    }
                }
            }
        }
        
        res.json({
            success: true,
            data: exams,
            count: exams.length
        });
    } catch (error) {
        console.error('Error fetching course examinations:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch examinations',
            error: error.message 
        });
    }
};

module.exports = {
    getAllCourses,
    getCourseById,
    createCourse,
    updateCourse,
    deleteCourse,
    getCourseExaminations
};