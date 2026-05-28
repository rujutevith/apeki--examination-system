const db = require('../config/db');
const bcrypt = require('bcryptjs');
const { validationResult } = require('express-validator');

// @desc    Get all teachers
// @route   GET /api/teachers
// @access  Private (Admin only)
const getAllTeachers = async (req, res) => {
    try {
        const [teachers] = await db.query(`
            SELECT 
                t.id,
                t.teacher_code,
                t.qualification,
                t.specialization,
                t.phone,
                t.hire_date,
                t.status as teacher_status,
                u.id as user_id,
                u.email,
                u.full_name,
                u.status as user_status,
                u.created_at,
                COUNT(DISTINCT c.id) as courses_count
            FROM teachers t 
            JOIN users u ON t.user_id = u.id
            LEFT JOIN courses c ON t.id = c.teacher_id
            WHERE u.status = 'active'
            GROUP BY t.id
            ORDER BY t.id DESC
        `);
        
        res.json({
            success: true,
            data: teachers,
            count: teachers.length
        });
    } catch (error) {
        console.error('Error fetching teachers:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch teachers',
            error: error.message 
        });
    }
};

// @desc    Get single teacher by ID
// @route   GET /api/teachers/:id
// @access  Private (Admin)
const getTeacherById = async (req, res) => {
    try {
        const [teachers] = await db.query(`
            SELECT 
                t.*,
                u.email,
                u.full_name,
                u.status as user_status,
                (SELECT COUNT(*) FROM courses WHERE teacher_id = t.id) as courses_count,
                (SELECT COUNT(*) FROM examinations e JOIN courses c ON e.course_id = c.id WHERE c.teacher_id = t.id) as exams_created
            FROM teachers t 
            JOIN users u ON t.user_id = u.id 
            WHERE t.id = ?
        `, [req.params.id]);
        
        if (teachers.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Teacher not found' 
            });
        }
        
        // Get assigned courses
        const [courses] = await db.query(`
            SELECT 
                c.id,
                c.course_code,
                c.course_name,
                c.credits,
                c.status,
                COUNT(DISTINCT sc.student_id) as enrolled_students
            FROM courses c
            LEFT JOIN student_courses sc ON c.id = sc.course_id AND sc.status = 'active'
            WHERE c.teacher_id = ?
            GROUP BY c.id
        `, [req.params.id]);
        
        res.json({
            success: true,
            data: {
                ...teachers[0],
                courses: courses
            }
        });
    } catch (error) {
        console.error('Error fetching teacher:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch teacher',
            error: error.message 
        });
    }
};

// @desc    Create new teacher
// @route   POST /api/teachers
// @access  Private (Admin only)
const createTeacher = async (req, res) => {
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
            teacher_code, 
            qualification, 
            specialization, 
            phone, 
            hire_date 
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
        
        // Check if teacher code already exists
        const [existingTeacher] = await db.query(
            'SELECT id FROM teachers WHERE teacher_code = ?', 
            [teacher_code]
        );
        
        if (existingTeacher.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Teacher code already exists' 
            });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        connection = await db.getConnection();
        await connection.beginTransaction();
        
        // Insert into users table
        const [userResult] = await connection.query(
            'INSERT INTO users (email, password, role, full_name, status) VALUES (?, ?, ?, ?, ?)',
            [email, hashedPassword, 'teacher', full_name, 'active']
        );
        
        // Insert into teachers table
        const [teacherResult] = await connection.query(
            `INSERT INTO teachers 
            (user_id, teacher_code, qualification, specialization, phone, hire_date, status) 
            VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [userResult.insertId, teacher_code, qualification || null, specialization || null, phone || null, hire_date || null, 'active']
        );
        
        await connection.commit();
        
        res.status(201).json({ 
            success: true, 
            message: 'Teacher added successfully',
            data: {
                id: teacherResult.insertId,
                user_id: userResult.insertId,
                teacher_code,
                full_name,
                email
            }
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error adding teacher:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to add teacher',
            error: error.message 
        });
    } finally {
        if (connection) connection.release();
    }
};

// @desc    Update teacher
// @route   PUT /api/teachers/:id
// @access  Private (Admin only)
const updateTeacher = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false, 
            errors: errors.array() 
        });
    }

    let connection;
    try {
        const teacherId = req.params.id;
        const { full_name, email, qualification, specialization, phone, status } = req.body;
        
        // Get teacher info
        const [teacher] = await db.query(
            'SELECT user_id FROM teachers WHERE id = ?', 
            [teacherId]
        );
        
        if (teacher.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Teacher not found' 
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
                updateValues.push(teacher[0].user_id);
                await connection.query(
                    `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`,
                    updateValues
                );
            }
        }
        
        // Update teachers table
        const updateFields = [];
        const updateValues = [];
        
        if (qualification !== undefined) {
            updateFields.push('qualification = ?');
            updateValues.push(qualification);
        }
        if (specialization !== undefined) {
            updateFields.push('specialization = ?');
            updateValues.push(specialization);
        }
        if (phone !== undefined) {
            updateFields.push('phone = ?');
            updateValues.push(phone);
        }
        
        if (updateFields.length > 0) {
            updateValues.push(teacherId);
            await connection.query(
                `UPDATE teachers SET ${updateFields.join(', ')} WHERE id = ?`,
                updateValues
            );
        }
        
        await connection.commit();
        
        res.json({ 
            success: true, 
            message: 'Teacher updated successfully' 
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error updating teacher:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to update teacher',
            error: error.message 
        });
    } finally {
        if (connection) connection.release();
    }
};

// @desc    Delete teacher (soft delete)
// @route   DELETE /api/teachers/:id
// @access  Private (Admin only)
const deleteTeacher = async (req, res) => {
    let connection;
    try {
        const teacherId = req.params.id;
        
        // Check if teacher exists
        const [teacher] = await db.query(
            'SELECT user_id FROM teachers WHERE id = ?', 
            [teacherId]
        );
        
        if (teacher.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Teacher not found' 
            });
        }
        
        // Check if teacher has active courses
        const [courses] = await db.query(
            'SELECT id FROM courses WHERE teacher_id = ? AND status = "active"', 
            [teacherId]
        );
        
        if (courses.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Cannot delete teacher with active courses. Reassign courses first.' 
            });
        }
        
        connection = await db.getConnection();
        await connection.beginTransaction();
        
        // Soft delete - update status
        await connection.query(
            'UPDATE teachers SET status = ? WHERE id = ?',
            ['inactive', teacherId]
        );
        
        // Also deactivate user account
        await connection.query(
            'UPDATE users SET status = ? WHERE id = ?',
            ['inactive', teacher[0].user_id]
        );
        
        await connection.commit();
        
        res.json({ 
            success: true, 
            message: 'Teacher deleted successfully' 
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error deleting teacher:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to delete teacher',
            error: error.message 
        });
    } finally {
        if (connection) connection.release();
    }
};

// @desc    Get teacher's courses
// @route   GET /api/teachers/:id/courses
// @access  Private (Admin, Teacher)
const getTeacherCourses = async (req, res) => {
    try {
        const teacherId = req.params.id;
        
        const [courses] = await db.query(`
            SELECT 
                c.id,
                c.course_code,
                c.course_name,
                c.description,
                c.credits,
                c.status,
                COUNT(DISTINCT sc.student_id) as enrolled_students,
                COUNT(DISTINCT e.id) as examinations_count
            FROM courses c
            LEFT JOIN student_courses sc ON c.id = sc.course_id AND sc.status = 'active'
            LEFT JOIN examinations e ON c.id = e.course_id
            WHERE c.teacher_id = ? AND c.status = 'active'
            GROUP BY c.id
        `, [teacherId]);
        
        res.json({
            success: true,
            data: courses,
            count: courses.length
        });
    } catch (error) {
        console.error('Error fetching teacher courses:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch courses',
            error: error.message 
        });
    }
};

module.exports = {
    getAllTeachers,
    getTeacherById,
    createTeacher,
    updateTeacher,
    deleteTeacher,
    getTeacherCourses
};