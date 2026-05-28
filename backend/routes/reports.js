const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken, authorizeRole } = require('../middleware/auth');

// GET: Student performance report
router.get('/student-performance/:studentId', authenticateToken, authorizeRole('admin', 'teacher'), async (req, res) => {
    try {
        const studentId = req.params.studentId;
        
        // Get student basic info
        const [student] = await db.query(`
            SELECT s.*, u.full_name, u.email
            FROM students s
            JOIN users u ON s.user_id = u.id
            WHERE s.id = ?
        `, [studentId]);
        
        if (student.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Student not found' 
            });
        }
        
        // Get all exam results for the student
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
        
        // Calculate statistics
        const stats = {
            totalExams: results.length,
            totalPassed: results.filter(r => r.percentage >= r.passing_marks).length,
            totalFailed: results.filter(r => r.percentage < r.passing_marks).length,
            averageScore: results.reduce((sum, r) => sum + r.percentage, 0) / (results.length || 1),
            bestScore: Math.max(...results.map(r => r.percentage), 0),
            worstScore: Math.min(...results.map(r => r.percentage), 100)
        };
        
        // Get grade distribution
        const gradeDistribution = {
            'A+': results.filter(r => r.grade === 'A+').length,
            'A': results.filter(r => r.grade === 'A').length,
            'B+': results.filter(r => r.grade === 'B+').length,
            'B': results.filter(r => r.grade === 'B').length,
            'C+': results.filter(r => r.grade === 'C+').length,
            'C': results.filter(r => r.grade === 'C').length,
            'D': results.filter(r => r.grade === 'D').length,
            'F': results.filter(r => r.grade === 'F').length
        };
        
        res.json({
            success: true,
            data: {
                student: student[0],
                statistics: stats,
                results: results,
                gradeDistribution: gradeDistribution
            }
        });
    } catch (error) {
        console.error('Error generating student performance report:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to generate report',
            error: error.message 
        });
    }
});

// GET: Course performance report
router.get('/course-performance/:courseId', authenticateToken, authorizeRole('admin', 'teacher'), async (req, res) => {
    try {
        const courseId = req.params.courseId;
        
        // Get course info
        const [course] = await db.query(`
            SELECT c.*, t.teacher_code, u.full_name as teacher_name
            FROM courses c
            LEFT JOIN teachers t ON c.teacher_id = t.id
            LEFT JOIN users u ON t.user_id = u.id
            WHERE c.id = ?
        `, [courseId]);
        
        if (course.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Course not found' 
            });
        }
        
        // Get all examinations for this course
        const [exams] = await db.query(`
            SELECT 
                e.*,
                COUNT(DISTINCT er.id) as students_taken,
                AVG(er.percentage) as average_score,
                AVG(CASE WHEN er.percentage >= e.passing_marks THEN 1 ELSE 0 END) * 100 as pass_rate
            FROM examinations e
            LEFT JOIN exam_results er ON e.id = er.exam_id
            WHERE e.course_id = ?
            GROUP BY e.id
            ORDER BY e.exam_date DESC
        `, [courseId]);
        
        // Get overall course statistics
        const [overallStats] = await db.query(`
            SELECT 
                COUNT(DISTINCT er.student_id) as total_students_taken,
                AVG(er.percentage) as overall_average,
                AVG(CASE WHEN er.percentage >= e.passing_marks THEN 1 ELSE 0 END) * 100 as overall_pass_rate,
                MAX(er.percentage) as highest_score,
                MIN(er.percentage) as lowest_score
            FROM exam_results er
            JOIN examinations e ON er.exam_id = e.id
            WHERE e.course_id = ?
        `, [courseId]);
        
        // Get top performing students
        const [topStudents] = await db.query(`
            SELECT 
                u.full_name,
                s.student_code,
                AVG(er.percentage) as average_score,
                COUNT(er.id) as exams_taken
            FROM exam_results er
            JOIN students s ON er.student_id = s.id
            JOIN users u ON s.user_id = u.id
            JOIN examinations e ON er.exam_id = e.id
            WHERE e.course_id = ?
            GROUP BY s.id
            ORDER BY average_score DESC
            LIMIT 10
        `, [courseId]);
        
        res.json({
            success: true,
            data: {
                course: course[0],
                examinations: exams,
                overallStatistics: overallStats[0],
                topStudents: topStudents
            }
        });
    } catch (error) {
        console.error('Error generating course performance report:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to generate report',
            error: error.message 
        });
    }
});

// GET: Examination results report
router.get('/exam-results/:examId', authenticateToken, async (req, res) => {
    try {
        const examId = req.params.examId;
        
        // Get exam info
        const [exam] = await db.query(`
            SELECT e.*, c.course_name, c.course_code
            FROM examinations e
            JOIN courses c ON e.course_id = c.id
            WHERE e.id = ?
        `, [examId]);
        
        if (exam.length === 0) {
            return res.status(404).json({ 
                success: false, 
                message: 'Examination not found' 
            });
        }
        
        // Get all results
        const [results] = await db.query(`
            SELECT 
                er.*,
                s.student_code,
                u.full_name as student_name,
                u.email as student_email
            FROM exam_results er
            JOIN students s ON er.student_id = s.id
            JOIN users u ON s.user_id = u.id
            WHERE er.exam_id = ?
            ORDER BY er.percentage DESC
        `, [examId]);
        
        // Calculate statistics
        const stats = {
            totalStudents: results.length,
            totalPassed: results.filter(r => r.percentage >= exam[0].passing_marks).length,
            totalFailed: results.filter(r => r.percentage < exam[0].passing_marks).length,
            averageScore: results.reduce((sum, r) => sum + r.percentage, 0) / (results.length || 1),
            highestScore: Math.max(...results.map(r => r.percentage), 0),
            lowestScore: Math.min(...results.map(r => r.percentage), 100),
            passRate: (results.filter(r => r.percentage >= exam[0].passing_marks).length / (results.length || 1)) * 100
        };
        
        // Grade distribution
        const gradeCount = {
            'A+': results.filter(r => r.grade === 'A+').length,
            'A': results.filter(r => r.grade === 'A').length,
            'B+': results.filter(r => r.grade === 'B+').length,
            'B': results.filter(r => r.grade === 'B').length,
            'C+': results.filter(r => r.grade === 'C+').length,
            'C': results.filter(r => r.grade === 'C').length,
            'D': results.filter(r => r.grade === 'D').length,
            'F': results.filter(r => r.grade === 'F').length
        };
        
        res.json({
            success: true,
            data: {
                examination: exam[0],
                statistics: stats,
                results: results,
                gradeDistribution: gradeCount
            }
        });
    } catch (error) {
        console.error('Error generating exam results report:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to generate report',
            error: error.message 
        });
    }
});

// GET: Overall school performance report
router.get('/school-overall', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        // Overall statistics
        const [overall] = await db.query(`
            SELECT 
                (SELECT COUNT(*) FROM students WHERE status = 'active') as total_students,
                (SELECT COUNT(*) FROM teachers WHERE status = 'active') as total_teachers,
                (SELECT COUNT(*) FROM courses WHERE status = 'active') as total_courses,
                (SELECT COUNT(*) FROM examinations WHERE status != 'deleted') as total_exams,
                (SELECT COUNT(*) FROM exam_results) as total_exam_attempts,
                (SELECT AVG(percentage) FROM exam_results) as overall_average_score,
                (SELECT AVG(CASE WHEN percentage >= 50 THEN 1 ELSE 0 END) * 100 FROM exam_results) as overall_pass_rate
        `);
        
        // Monthly performance trend
        const [monthlyTrend] = await db.query(`
            SELECT 
                DATE_FORMAT(er.completed_at, '%Y-%m') as month,
                COUNT(er.id) as attempts,
                AVG(er.percentage) as average_score,
                AVG(CASE WHEN er.percentage >= 50 THEN 1 ELSE 0 END) * 100 as pass_rate
            FROM exam_results er
            WHERE er.completed_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
            GROUP BY DATE_FORMAT(er.completed_at, '%Y-%m')
            ORDER BY month ASC
        `);
        
        // Top performing courses
        const [topCourses] = await db.query(`
            SELECT 
                c.course_name,
                c.course_code,
                AVG(er.percentage) as average_score,
                COUNT(DISTINCT er.student_id) as students_count,
                COUNT(er.id) as exam_attempts
            FROM courses c
            JOIN examinations e ON c.id = e.course_id
            JOIN exam_results er ON e.id = er.exam_id
            GROUP BY c.id
            ORDER BY average_score DESC
            LIMIT 5
        `);
        
        // Bottom performing courses
        const [bottomCourses] = await db.query(`
            SELECT 
                c.course_name,
                c.course_code,
                AVG(er.percentage) as average_score,
                COUNT(DISTINCT er.student_id) as students_count,
                COUNT(er.id) as exam_attempts
            FROM courses c
            JOIN examinations e ON c.id = e.course_id
            JOIN exam_results er ON e.id = er.exam_id
            GROUP BY c.id
            ORDER BY average_score ASC
            LIMIT 5
        `);
        
        // Top performing students
        const [topStudents] = await db.query(`
            SELECT 
                u.full_name,
                s.student_code,
                AVG(er.percentage) as average_score,
                COUNT(er.id) as exams_taken,
                AVG(CASE WHEN er.percentage >= 50 THEN 1 ELSE 0 END) * 100 as pass_rate
            FROM students s
            JOIN users u ON s.user_id = u.id
            JOIN exam_results er ON s.id = er.student_id
            GROUP BY s.id
            HAVING exams_taken >= 3
            ORDER BY average_score DESC
            LIMIT 10
        `);
        
        res.json({
            success: true,
            data: {
                overall: overall[0],
                monthlyTrend: monthlyTrend,
                topCourses: topCourses,
                bottomCourses: bottomCourses,
                topStudents: topStudents
            }
        });
    } catch (error) {
        console.error('Error generating overall school report:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to generate report',
            error: error.message 
        });
    }
});

// GET: Export results as CSV (for admin/teacher)
router.get('/export-exam-results/:examId', authenticateToken, authorizeRole('admin', 'teacher'), async (req, res) => {
    try {
        const examId = req.params.examId;
        
        const [results] = await db.query(`
            SELECT 
                s.student_code AS 'Student Code',
                u.full_name AS 'Student Name',
                u.email AS 'Email',
                er.score AS 'Score',
                e.total_marks AS 'Total Marks',
                er.percentage AS 'Percentage',
                er.grade AS 'Grade',
                DATE_FORMAT(er.completed_at, '%Y-%m-%d %H:%i:%s') AS 'Completed At'
            FROM exam_results er
            JOIN students s ON er.student_id = s.id
            JOIN users u ON s.user_id = u.id
            JOIN examinations e ON er.exam_id = e.id
            WHERE er.exam_id = ?
            ORDER BY er.percentage DESC
        `, [examId]);
        
        // Set response headers for CSV download
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=exam_results_${examId}_${Date.now()}.csv`);
        
        // Create CSV
        if (results.length === 0) {
            return res.send('No results found');
        }
        
        const headers = Object.keys(results[0]);
        const csvRows = [];
        csvRows.push(headers.join(','));
        
        for (const row of results) {
            const values = headers.map(header => {
                const value = row[header];
                return `"${String(value).replace(/"/g, '""')}"`;
            });
            csvRows.push(values.join(','));
        }
        
        res.send(csvRows.join('\n'));
    } catch (error) {
        console.error('Error exporting results:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to export results',
            error: error.message 
        });
    }
});

module.exports = router;