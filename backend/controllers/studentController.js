const db = require('../config/db');
const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');

// @desc    Get all students
// @route   GET /api/students
// @access  Private (Admin, Teacher)
const getAllStudents = async (req, res) => {
    try {
        let query = `
            SELECT 
                s.id,
                s.student_code,
                s.date_of_birth,
                s.phone,
                s.address,
                s.parent_name,
                s.parent_phone,
                s.enrollment_date,
                s.status as student_status,
                u.id as user_id,
                u.email,
                u.full_name,
                u.status as user_status,
                u.created_at,
                COUNT(DISTINCT sc.course_id) as enrolled_courses,
                COUNT(DISTINCT er.id) as exams_taken,
                AVG(er.percentage) as average_score
            FROM students s 
            JOIN users u ON s.user_id = u.id
            LEFT JOIN student_courses sc ON s.id = sc.student_id AND sc.status = 'active'
            LEFT JOIN exam_results er ON s.id = er.student_id
            WHERE u.status = 'active'
        `;
        
        // If teacher, only show students in their courses
        if (req.user.role === 'teacher') {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE user_id = ?', 
                [req.user.id]
            );
            
            if (teacher.length > 0) {
                query += ` AND s.id IN (
                    SELECT DISTINCT sc.student_id 
                    FROM student_courses sc
                    JOIN courses c ON sc.course_id = c.id
                    WHERE c.teacher_id = ${teacher[0].id}
                )`;
            }
        }
        
        query += ` GROUP BY s.id ORDER BY s.id DESC`;
        
        const [students] = await db.query(query);
        
        res.json({
            success: true,
            data: students,
            count: students.length
        });
    } catch (error) {
        console.error('Error fetching students:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch students',
            error: error.message 
        });
    }
};

// @desc    Get single student by ID
// @route   GET /api/students/:id
// @access  Private (Admin, Teacher)
const getStudentById = async (req, res) => {
    try {
        const [students] = await db.query(`
            SELECT 
                s.*,
                u.email,
                u.full_name,
                u.status as user_status,
                (SELECT COUNT(*) FROM student_courses WHERE student_id = s.id AND status = 'active') as enrolled_courses,
                (SELECT COUNT(*) FROM exam_results WHERE student_id = s.id) as exams_taken,
                (SELECT AVG(percentage) FROM exam_results WHERE student_id = s.id) as average_score,
                (SELECT COUNT(*) FROM exam_results WHERE student_id = s.id AND percentage >= 50) as exams_passed
            FROM students s 
            JOIN users u ON s.user_id = u.id 
            WHERE s.id = ?
        `, [req.params.id]);
        
        if (students.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Student not found' 
            });
        }
        
        // Get enrolled courses
        const [courses] = await db.query(`
            SELECT 
                c.id,
                c.course_code,
                c.course_name,
                c.credits,
                sc.enrollment_date,
                sc.status as enrollment_status
            FROM student_courses sc
            JOIN courses c ON sc.course_id = c.id
            WHERE sc.student_id = ?
        `, [req.params.id]);
        
        res.json({
            success: true,
            data: {
                ...students[0],
                courses: courses
            }
        });
    } catch (error) {
        console.error('Error fetching student:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch student',
            error: error.message 
        });
    }
};

// @desc    Create new student
// @route   POST /api/students
// @access  Private (Admin only)
const createStudent = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false, 
            errors: errors.array() 
        });
    }

    let connection;
    try {
        const { 
            full_name, 
            email, 
            password, 
            student_code, 
            date_of_birth, 
            phone, 
            address,
            parent_name,
            parent_phone, 
            enrollment_date 
        } = req.body;
        
        // Check if email already exists
        const [existingUser] = await db.query(
            'SELECT id FROM users WHERE email = ?', 
            [email]
        );
        
        if (existingUser.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Email already registered' 
            });
        }
        
        // Check if student code already exists
        const [existingStudent] = await db.query(
            'SELECT id FROM students WHERE student_code = ?', 
            [student_code]
        );
        
        if (existingStudent.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Student code already exists' 
            });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        connection = await db.getConnection();
        await connection.beginTransaction();
        
        // Insert into users table
        const [userResult] = await connection.query(
            'INSERT INTO users (email, password, role, full_name, status) VALUES (?, ?, ?, ?, ?)',
            [email, hashedPassword, 'student', full_name, 'active']
        );
        
        // Insert into students table
        const [studentResult] = await connection.query(
            `INSERT INTO students 
            (user_id, student_code, date_of_birth, phone, address, parent_name, parent_phone, enrollment_date, status) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [userResult.insertId, student_code, date_of_birth || null, phone || null, address || null, 
             parent_name || null, parent_phone || null, enrollment_date || new Date(), 'active']
        );
        
        await connection.commit();
        
        res.status(201).json({ 
            success: true, 
            message: 'Student added successfully',
            data: {
                id: studentResult.insertId,
                user_id: userResult.insertId,
                student_code,
                full_name,
                email
            }
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error adding student:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to add student',
            error: error.message 
        });
    } finally {
        if (connection) connection.release();
    }
};

// @desc    Update student
// @route   PUT /api/students/:id
// @access  Private (Admin only)
const updateStudent = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false, 
            errors: errors.array() 
        });
    }

    let connection;
    try {
        const studentId = req.params.id;
        const { full_name, email, phone, address, parent_name, parent_phone, status } = req.body;
        
        // Get student info
        const [student] = await db.query(
            'SELECT user_id FROM students WHERE id = ?', 
            [studentId]
        );
        
        if (student.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Student not found' 
            });
        }
        
        connection = await db.getConnection();
        await connection.beginTransaction();
        
        // Update users table
        if (full_name || email) {
            const updateFields = [];
            const updateValues = [];
            
            if (full_name) {
                updateFields.push('full_name = ?');
                updateValues.push(full_name);
            }
            if (email) {
                updateFields.push('email = ?');
                updateValues.push(email);
            }
            if (status) {
                updateFields.push('status = ?');
                updateValues.push(status);
            }
            
            if (updateFields.length > 0) {
                updateValues.push(student[0].user_id);
                await connection.query(
                    `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
                    updateValues
                );
            }
        }
        
        // Update students table
        const updateFields = [];
        const updateValues = [];
        
        if (phone) {
            updateFields.push('phone = ?');
            updateValues.push(phone);
        }
        if (address !== undefined) {
            updateFields.push('address = ?');
            updateValues.push(address);
        }
        if (parent_name !== undefined) {
            updateFields.push('parent_name = ?');
            updateValues.push(parent_name);
        }
        if (parent_phone !== undefined) {
            updateFields.push('parent_phone = ?');
            updateValues.push(parent_phone);
        }
        
        if (updateFields.length > 0) {
            updateValues.push(studentId);
            await connection.query(
                `UPDATE students SET ${updateFields.join(', ')} WHERE id = ?`,
                updateValues
            );
        }
        
        await connection.commit();
        
        res.json({ 
            success: true, 
            message: 'Student updated successfully' 
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error updating student:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to update student',
            error: error.message 
        });
    } finally {
        if (connection) connection.release();
    }
};

// @desc    Delete student (soft delete)
// @route   DELETE /api/students/:id
// @access  Private (Admin only)
const deleteStudent = async (req, res) => {
    let connection;
    try {
        const studentId = req.params.id;
        
        // Check if student exists
        const [student] = await db.query(
            'SELECT user_id FROM students WHERE id = ?', 
            [studentId]
        );
        
        if (student.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Student not found' 
            });
        }
        
        connection = await db.getConnection();
        await connection.beginTransaction();
        
        // Soft delete - update status
        await connection.query(
            'UPDATE students SET status = ? WHERE id = ?',
            ['inactive', studentId]
        );
        
        // Also deactivate user account
        await connection.query(
            'UPDATE users SET status = ? WHERE id = ?',
            ['inactive', student[0].user_id]
        );
        
        await connection.commit();
        
        res.json({ 
            success: true, 
            message: 'Student deleted successfully' 
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error deleting student:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to delete student',
            error: error.message 
        });
    } finally {
        if (connection) connection.release();
    }
};

// @desc    Enroll student in course
// @route   POST /api/students/:id/enroll
// @access  Private (Admin, Teacher)
const enrollInCourse = async (req, res) => {
    try {
        const studentId = req.params.id;
        const { course_id } = req.body;
        
        // Check if already enrolled
        const [existing] = await db.query(
            'SELECT id FROM student_courses WHERE student_id = ? AND course_id = ?',
            [studentId, course_id]
        );
        
        if (existing.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Student already enrolled in this course' 
            });
        }
        
        await db.query(
            'INSERT INTO student_courses (student_id, course_id, status) VALUES (?, ?, ?)',
            [studentId, course_id, 'active']
        );
        
        res.json({ 
            success: true, 
            message: 'Student enrolled in course successfully' 
        });
    } catch (error) {
        console.error('Error enrolling student:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to enroll student',
            error: error.message 
        });
    }
};

// @desc    Get student results
// @route   GET /api/students/:id/results
// @access  Private (Admin, Teacher, Student)
const getStudentResults = async (req, res) => {
    try {
        const studentId = req.params.id;
        
        // Check authorization
        if (req.user.role === 'student') {
            const [student] = await db.query(
                'SELECT id FROM students WHERE user_id = ?', 
                [req.user.id]
            );
            if (student.length > 0 && student[0].id != studentId) {
                return res.status(403).json({ 
                    success: false, 
                    message: 'Access denied' 
                });
            }
        }
        
        const [results] = await db.query(`
            SELECT 
                er.*,
                e.exam_name,
                e.exam_code,
                e.exam_date,
                e.total_marks,
                e.passing_marks,
                c.course_name,
                c.course_code
            FROM exam_results er
            JOIN examinations e ON er.exam_id = e.id
            JOIN courses c ON e.course_id = c.id
            WHERE er.student_id = ?
            ORDER BY e.exam_date DESC
        `, [studentId]);
        
        res.json({
            success: true,
            data: results,
            count: results.length
        });
    } catch (error) {
        console.error('Error fetching student results:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch results',
            error: error.message 
        });
    }
};

module.exports = {
    getAllStudents,
    getStudentById,
    createStudent,
    updateStudent,
    deleteStudent,
    enrollInCourse,
    getStudentResults
};