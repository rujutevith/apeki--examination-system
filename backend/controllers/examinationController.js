const db = require('../config/db');
const { validationResult } = require('express-validator');

const getAllExaminations = async (req, res) => {
    try {
        let query = `
            SELECT 
                e.*,
                c.course_name,
                c.course_code,
                t.id as teacher_id,
                u.full_name as teacher_name,
                COUNT(DISTINCT q.id) as total_questions,
                COUNT(DISTINCT er.id) as total_attempts,
                AVG(er.percentage) as average_score
            FROM examinations e
            JOIN courses c ON e.course_id = c.id
            LEFT JOIN teachers t ON c.teacher_id = t.id
            LEFT JOIN users u ON t.user_id = u.id
            LEFT JOIN questions q ON e.id = q.exam_id
            LEFT JOIN exam_results er ON e.id = er.exam_id
            WHERE e.status != 'deleted'
        `;
        
        if (req.user.role === 'teacher') {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE user_id = ?', 
                [req.user.id]
            );
            if (teacher.length > 0) {
                query += ` AND c.teacher_id = ${teacher[0].id}`;
            }
        }
        
        query += ` GROUP BY e.id ORDER BY e.exam_date DESC`;
        
        const [examinations] = await db.query(query);
        
        res.json({
            success: true,
            data: examinations,
            count: examinations.length
        });
    } catch (error) {
        console.error('Error fetching examinations:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch examinations',
            error: error.message 
        });
    }
};

const getRecentExaminations = async (req, res) => {
    try {
        let query = `
            SELECT 
                e.id,
                e.exam_name,
                e.exam_code,
                e.exam_date,
                e.total_marks,
                e.status,
                c.course_name,
                COUNT(DISTINCT er.id) as students_taken
            FROM examinations e
            JOIN courses c ON e.course_id = c.id
            LEFT JOIN exam_results er ON e.id = er.exam_id
            WHERE e.status != 'deleted'
        `;
        
        if (req.user.role === 'teacher') {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE user_id = ?', 
                [req.user.id]
            );
            if (teacher.length > 0) {
                query += ` AND c.teacher_id = ${teacher[0].id}`;
            }
        }
        
        query += ` GROUP BY e.id ORDER BY e.exam_date DESC LIMIT 10`;
        
        const [examinations] = await db.query(query);
        
        res.json(examinations);
    } catch (error) {
        console.error('Error fetching recent examinations:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch recent examinations',
            error: error.message 
        });
    }
};

const getExaminationById = async (req, res) => {
    try {
        const [examinations] = await db.query(`
            SELECT 
                e.*,
                c.course_name,
                c.course_code,
                t.id as teacher_id,
                u.full_name as teacher_name,
                (SELECT COUNT(*) FROM questions WHERE exam_id = e.id) as total_questions,
                (SELECT COUNT(*) FROM exam_results WHERE exam_id = e.id) as total_attempts
            FROM examinations e
            JOIN courses c ON e.course_id = c.id
            LEFT JOIN teachers t ON c.teacher_id = t.id
            LEFT JOIN users u ON t.user_id = u.id
            WHERE e.id = ?
        `, [req.params.id]);
        
        if (examinations.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Examination not found' 
            });
        }
        
        const exam = examinations[0];
        
        if (req.user.role === 'student') {
            const [student] = await db.query(
                'SELECT id FROM students WHERE user_id = ?', 
                [req.user.id]
            );
            
            if (student.length > 0) {
                const [result] = await db.query(
                    'SELECT id, score, percentage, grade FROM exam_results WHERE student_id = ? AND exam_id = ?',
                    [student[0].id, exam.id]
                );
                exam.has_taken = result.length > 0;
                if (exam.has_taken) {
                    exam.my_score = result[0];
                }
            }
        }
        
        res.json({
            success: true,
            data: exam
        });
    } catch (error) {
        console.error('Error fetching examination:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch examination',
            error: error.message 
        });
    }
};

const createExamination = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false, 
            errors: errors.array() 
        });
    }

    try {
        const {
            exam_code,
            exam_name,
            course_id,
            duration_minutes,
            total_marks,
            passing_marks,
            exam_date,
            start_time,
            end_time
        } = req.body;
        
        const [existingExam] = await db.query(
            'SELECT id FROM examinations WHERE exam_code = ?', 
            [exam_code]
        );
        
        if (existingExam.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Exam code already exists' 
            });
        }
        
        const [course] = await db.query(
            'SELECT id, teacher_id FROM courses WHERE id = ? AND status = "active"', 
            [course_id]
        );
        
        if (course.length === 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Course not found or inactive' 
            });
        }
        
        if (req.user.role === 'teacher') {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE user_id = ?', 
                [req.user.id]
            );
            
            if (teacher.length > 0 && course[0].teacher_id !== teacher[0].id) {
                return res.status(403).json({ 
                    success: false, 
                    message: 'You are not authorized to create exams for this course' 
                });
            }
        }
        
        let status = 'upcoming';
        const now = new Date();
        const examDateTime = new Date(`${exam_date}T${start_time}`);
        const examEndDateTime = new Date(`${exam_date}T${end_time}`);
        
        if (examDateTime <= now && examEndDateTime > now) {
            status = 'ongoing';
        } else if (examEndDateTime <= now) {
            status = 'completed';
        }
        
        const [result] = await db.query(
            `INSERT INTO examinations 
            (exam_code, exam_name, course_id, duration_minutes, total_marks, 
             passing_marks, exam_date, start_time, end_time, status) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [exam_code, exam_name, course_id, duration_minutes, total_marks, 
             passing_marks, exam_date, start_time, end_time, status]
        );
        
        await db.query(
            'INSERT INTO activity_logs (user_id, action, details) VALUES (?, ?, ?)',
            [req.user.id, 'create_examination', `Created examination: ${exam_code} - ${exam_name}`]
        );
        
        res.status(201).json({ 
            success: true, 
            message: 'Examination created successfully',
            data: {
                id: result.insertId,
                exam_code,
                exam_name
            }
        });
    } catch (error) {
        console.error('Error creating examination:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to create examination',
            error: error.message 
        });
    }
};

const updateExamination = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false, 
            errors: errors.array() 
        });
    }

    try {
        const examId = req.params.id;
        const updateData = req.body;
        
        const [exam] = await db.query(
            `SELECT e.*, c.teacher_id 
             FROM examinations e 
             JOIN courses c ON e.course_id = c.id 
             WHERE e.id = ?`,
            [examId]
        );
        
        if (exam.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Examination not found' 
            });
        }
        
        if (req.user.role === 'teacher') {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE user_id = ?', 
                [req.user.id]
            );
            
            if (teacher.length > 0 && exam[0].teacher_id !== teacher[0].id) {
                return res.status(403).json({ 
                    success: false, 
                    message: 'You are not authorized to update this examination' 
                });
            }
        }
        
        if (exam[0].status === 'completed') {
            return res.status(400).json({ 
                success: false, 
                message: 'Cannot update completed examination' 
            });
        }
        
        const updateFields = [];
        const updateValues = [];
        
        const allowedFields = ['exam_name', 'duration_minutes', 'total_marks', 'passing_marks', 'exam_date', 'start_time', 'end_time'];
        
        for (const field of allowedFields) {
            if (updateData[field] !== undefined) {
                updateFields.push(`${field} = ?`);
                updateValues.push(updateData[field]);
            }
        }
        
        if (updateData.exam_date || updateData.start_time || updateData.end_time) {
            const examDate = updateData.exam_date || exam[0].exam_date;
            const startTime = updateData.start_time || exam[0].start_time;
            const endTime = updateData.end_time || exam[0].end_time;
            const examDateTime = new Date(`${examDate}T${startTime}`);
            const examEndDateTime = new Date(`${examDate}T${endTime}`);
            const now = new Date();
            
            let newStatus = 'upcoming';
            if (examDateTime <= now && examEndDateTime > now) {
                newStatus = 'ongoing';
            } else if (examEndDateTime <= now) {
                newStatus = 'completed';
            }
            updateFields.push('status = ?');
            updateValues.push(newStatus);
        }
        
        if (updateFields.length === 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'No fields to update' 
            });
        }
        
        updateValues.push(examId);
        await db.query(
            `UPDATE examinations SET ${updateFields.join(', ')} WHERE id = ?`,
            updateValues
        );
        
        res.json({ 
            success: true, 
            message: 'Examination updated successfully' 
        });
    } catch (error) {
        console.error('Error updating examination:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to update examination',
            error: error.message 
        });
    }
};

const deleteExamination = async (req, res) => {
    try {
        const examId = req.params.id;
        
        const [exam] = await db.query(
            'SELECT id, exam_name FROM examinations WHERE id = ?', 
            [examId]
        );
        
        if (exam.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Examination not found' 
            });
        }
        
        const [results] = await db.query(
            'SELECT id FROM exam_results WHERE exam_id = ?', 
            [examId]
        );
        
        if (results.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Cannot delete examination with existing results. Archive instead.' 
            });
        }
        
        await db.query(
            'UPDATE examinations SET status = ? WHERE id = ?',
            ['deleted', examId]
        );
        
        res.json({ 
            success: true, 
            message: 'Examination deleted successfully' 
        });
    } catch (error) {
        console.error('Error deleting examination:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to delete examination',
            error: error.message 
        });
    }
};

const getExamQuestions = async (req, res) => {
    try {
        const examId = req.params.id;
        
        const [exam] = await db.query(
            'SELECT status, course_id FROM examinations WHERE id = ?',
            [examId]
        );
        
        if (exam.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Examination not found' 
            });
        }
        
        if (req.user.role === 'student') {
            const [student] = await db.query(
                'SELECT id FROM students WHERE user_id = ?', 
                [req.user.id]
            );
            
            if (student.length > 0) {
                const [result] = await db.query(
                    'SELECT id FROM exam_results WHERE student_id = ? AND exam_id = ?',
                    [student[0].id, examId]
                );
                
                if (result.length > 0) {
                    return res.status(403).json({ 
                        success: false, 
                        message: 'You have already taken this examination' 
                    });
                }
            }
            
            if (exam[0].status === 'upcoming') {
                return res.status(403).json({ 
                    success: false, 
                    message: 'This examination has not started yet' 
                });
            }
            
            if (exam[0].status === 'completed') {
                return res.status(403).json({ 
                    success: false, 
                    message: 'This examination has already ended' 
                });
            }
        }
        
        let query = `
            SELECT 
                q.id,
                q.question_text,
                q.option_a,
                q.option_b,
                q.option_c,
                q.option_d,
                q.marks
        `;
        
        if (req.user.role !== 'student') {
            query += `, q.correct_answer`;
        }
        
        query += ` FROM questions q WHERE q.exam_id = ? ORDER BY q.id`;
        
        const [questions] = await db.query(query, [examId]);
        
        res.json({
            success: true,
            data: questions,
            count: questions.length,
            exam_status: exam[0].status
        });
    } catch (error) {
        console.error('Error fetching questions:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch questions',
            error: error.message 
        });
    }
};

const addQuestion = async (req, res) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ 
            success: false, 
            errors: errors.array() 
        });
    }

    try {
        const examId = req.params.id;
        const { question_text, option_a, option_b, option_c, option_d, correct_answer, marks } = req.body;
        
        const [exam] = await db.query(
            'SELECT e.status, c.teacher_id FROM examinations e JOIN courses c ON e.course_id = c.id WHERE e.id = ?',
            [examId]
        );
        
        if (exam.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Examination not found' 
            });
        }
        
        if (exam[0].status === 'completed') {
            return res.status(400).json({ 
                success: false, 
                message: 'Cannot add questions to completed examination' 
            });
        }
        
        if (req.user.role === 'teacher') {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE user_id = ?', 
                [req.user.id]
            );
            
            if (teacher.length > 0 && exam[0].teacher_id !== teacher[0].id) {
                return res.status(403).json({ 
                    success: false, 
                    message: 'You are not authorized to add questions to this examination' 
                });
            }
        }
        
        const [result] = await db.query(
            `INSERT INTO questions 
            (exam_id, question_text, option_a, option_b, option_c, option_d, correct_answer, marks) 
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [examId, question_text, option_a, option_b, option_c, option_d, correct_answer, marks || 1]
        );
        
        res.status(201).json({
            success: true,
            message: 'Question added successfully',
            data: {
                id: result.insertId
            }
        });
    } catch (error) {
        console.error('Error adding question:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to add question',
            error: error.message 
        });
    }
};

const submitExam = async (req, res) => {
    let connection;
    try {
        const examId = req.params.id;
        const { answers } = req.body;
        
        if (!answers || !Array.isArray(answers)) {
            return res.status(400).json({ 
                success: false, 
                message: 'Invalid answers format' 
            });
        }
        
        const [student] = await db.query(
            'SELECT id FROM students WHERE user_id = ?', 
            [req.user.id]
        );
        
        if (student.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Student profile not found' 
            });
        }
        
        const studentId = student[0].id;
        
        const [existingResult] = await db.query(
            'SELECT id FROM exam_results WHERE student_id = ? AND exam_id = ?',
            [studentId, examId]
        );
        
        if (existingResult.length > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'You have already submitted this examination' 
            });
        }
        
        const [exam] = await db.query(`
            SELECT 
                e.id,
                e.total_marks,
                e.passing_marks,
                e.duration_minutes,
                q.id as question_id,
                q.correct_answer,
                q.marks
            FROM examinations e
            JOIN questions q ON e.id = q.exam_id
            WHERE e.id = ?
        `, [examId]);
        
        if (exam.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Examination not found' 
            });
        }
        
        const [examInfo] = await db.query(
            'SELECT status, end_time, exam_date FROM examinations WHERE id = ?',
            [examId]
        );
        
        if (examInfo[0].status === 'completed') {
            return res.status(400).json({ 
                success: false, 
                message: 'This examination has already ended' 
            });
        }
        
        let totalScore = 0;
        let correctCount = 0;
        const answerDetails = [];
        
        for (const answer of answers) {
            const question = exam.find(q => q.question_id === answer.question_id);
            if (question) {
                const isCorrect = question.correct_answer === answer.selected_answer;
                if (isCorrect) {
                    totalScore += question.marks;
                    correctCount++;
                }
                answerDetails.push({
                    question_id: answer.question_id,
                    selected_answer: answer.selected_answer,
                    is_correct: isCorrect
                });
            }
        }
        
        const percentage = (totalScore / exam[0].total_marks) * 100;
        let grade = 'F';
        if (percentage >= 90) grade = 'A+';
        else if (percentage >= 80) grade = 'A';
        else if (percentage >= 75) grade = 'B+';
        else if (percentage >= 70) grade = 'B';
        else if (percentage >= 65) grade = 'C+';
        else if (percentage >= 60) grade = 'C';
        else if (percentage >= 50) grade = 'D';
        
        connection = await db.getConnection();
        await connection.beginTransaction();
        
        const [result] = await connection.query(
            `INSERT INTO exam_results 
            (student_id, exam_id, score, grade, percentage) 
            VALUES (?, ?, ?, ?, ?)`,
            [studentId, examId, totalScore, grade, percentage]
        );
        
        for (const detail of answerDetails) {
            await connection.query(
                `INSERT INTO student_answers 
                (result_id, question_id, selected_answer, is_correct) 
                VALUES (?, ?, ?, ?)`,
                [result.insertId, detail.question_id, detail.selected_answer, detail.is_correct]
            );
        }
        
        await connection.commit();
        
        res.json({
            success: true,
            message: 'Examination submitted successfully',
            data: {
                score: totalScore,
                total_marks: exam[0].total_marks,
                percentage: percentage.toFixed(2),
                grade: grade,
                correct_answers: correctCount,
                total_questions: exam.length,
                passed: totalScore >= exam[0].passing_marks
            }
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error('Error submitting examination:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to submit examination',
            error: error.message 
        });
    } finally {
        if (connection) connection.release();
    }
};

const getExamResults = async (req, res) => {
    try {
        const examId = req.params.id;
        
        let query = `
            SELECT 
                er.id,
                er.score,
                er.grade,
                er.percentage,
                er.completed_at,
                s.id as student_id,
                s.student_code,
                u.full_name as student_name,
                u.email as student_email
            FROM exam_results er
            JOIN students s ON er.student_id = s.id
            JOIN users u ON s.user_id = u.id
            WHERE er.exam_id = ?
        `;
        
        if (req.user.role === 'student') {
            const [student] = await db.query(
                'SELECT id FROM students WHERE user_id = ?', 
                [req.user.id]
            );
            if (student.length > 0) {
                query += ` AND er.student_id = ${student[0].id}`;
            }
        }
        
        query += ' ORDER BY er.percentage DESC';
        
        const [results] = await db.query(query, [examId]);
        
        const [exam] = await db.query(
            'SELECT total_marks, passing_marks, exam_name FROM examinations WHERE id = ?',
            [examId]
        );
        
        const stats = {
            total_students: results.length,
            average_score: results.length > 0 ? results.reduce((sum, r) => sum + r.percentage, 0) / results.length : 0,
            highest_score: results.length > 0 ? Math.max(...results.map(r => r.percentage)) : 0,
            lowest_score: results.length > 0 ? Math.min(...results.map(r => r.percentage)) : 0,
            pass_rate: results.length > 0 ? (results.filter(r => r.percentage >= exam[0].passing_marks).length / results.length) * 100 : 0
        };
        
        res.json({
            success: true,
            data: {
                examination: exam[0],
                statistics: stats,
                results: results,
                count: results.length
            }
        });
    } catch (error) {
        console.error('Error fetching results:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch results',
            error: error.message 
        });
    }
};

module.exports = {
    getAllExaminations,
    getRecentExaminations,
    getExaminationById,
    createExamination,
    updateExamination,
    deleteExamination,
    getExamQuestions,
    addQuestion,
    submitExam,
    getExamResults
};