const express = require('express');
const router = express.Router();
const db = require('../config/db');
const { authenticateToken } = require('../middleware/auth');

// GET: Dashboard statistics
router.get('/stats', authenticateToken, async (req, res) => {
    try {
        const stats = {};
        
        // Get total students
        const [students] = await db.query(
            'SELECT COUNT(*) as total FROM students WHERE status = "active"'
        );
        stats.totalStudents = students[0].total;
        
        // Get total teachers
        const [teachers] = await db.query(
            'SELECT COUNT(*) as total FROM teachers WHERE status = "active"'
        );
        stats.totalTeachers = teachers[0].total;
        
        // Get total courses
        const [courses] = await db.query(
            'SELECT COUNT(*) as total FROM courses WHERE status = "active"'
        );
        stats.totalCourses = courses[0].total;
        
        // Get total examinations
        const [examinations] = await db.query(
            'SELECT COUNT(*) as total FROM examinations WHERE status != "deleted"'
        );
        stats.totalExaminations = examinations[0].total;
        
        // Get upcoming examinations
        const [upcoming] = await db.query(
            `SELECT COUNT(*) as total FROM examinations 
             WHERE status = 'upcoming' AND exam_date >= CURDATE()`
        );
        stats.upcomingExams = upcoming[0].total;
        
        // Get ongoing examinations
        const [ongoing] = await db.query(
            `SELECT COUNT(*) as total FROM examinations 
             WHERE status = 'ongoing'`
        );
        stats.ongoingExams = ongoing[0].total;
        
        // Get completed examinations
        const [completed] = await db.query(
            `SELECT COUNT(*) as total FROM examinations 
             WHERE status = 'completed'`
        );
        stats.completedExams = completed[0].total;
        
        // Get average pass rate
        const [passRate] = await db.query(
            `SELECT 
                AVG(CASE WHEN percentage >= 50 THEN 1 ELSE 0 END) * 100 as pass_rate 
             FROM exam_results`
        );
        stats.passRate = Math.round(passRate[0].pass_rate || 0);
        
        // Get recent activities
        const [recentActivities] = await db.query(`
            (SELECT 
                'student' as type,
                CONCAT('New student registered: ', u.full_name) as description,
                s.created_at as timestamp
            FROM students s
            JOIN users u ON s.user_id = u.id
            ORDER BY s.created_at DESC
            LIMIT 5)
            UNION ALL
            (SELECT 
                'exam' as type,
                CONCAT('Examination created: ', e.exam_name) as description,
                e.created_at as timestamp
            FROM examinations e
            ORDER BY e.created_at DESC
            LIMIT 5)
            ORDER BY timestamp DESC
            LIMIT 10
        `);
        stats.recentActivities = recentActivities;
        
        res.json({
            success: true,
            data: stats
        });
    } catch (error) {
        console.error('Error fetching dashboard stats:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch dashboard statistics',
            error: error.message 
        });
    }
});

// GET: Chart data for dashboard
router.get('/chart-data', authenticateToken, async (req, res) => {
    try {
        // Get monthly examination data for last 6 months
        const [examTrends] = await db.query(`
            SELECT 
                DATE_FORMAT(exam_date, '%Y-%m') as month,
                COUNT(*) as exam_count,
                AVG(total_marks) as avg_marks
            FROM examinations
            WHERE exam_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
            GROUP BY DATE_FORMAT(exam_date, '%Y-%m')
            ORDER BY month ASC
        `);
        
        // Get student enrollment trends
        const [enrollmentTrends] = await db.query(`
            SELECT 
                DATE_FORMAT(enrollment_date, '%Y-%m') as month,
                COUNT(*) as student_count
            FROM students
            WHERE enrollment_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
            GROUP BY DATE_FORMAT(enrollment_date, '%Y-%m')
            ORDER BY month ASC
        `);
        
        // Get course-wise examination distribution
        const [courseDistribution] = await db.query(`
            SELECT 
                c.course_name,
                COUNT(e.id) as exam_count
            FROM courses c
            LEFT JOIN examinations e ON c.id = e.course_id
            WHERE c.status = 'active'
            GROUP BY c.id
            LIMIT 10
        `);
        
        // Get grade distribution
        const [gradeDistribution] = await db.query(`
            SELECT 
                grade,
                COUNT(*) as count
            FROM exam_results
            GROUP BY grade
            ORDER BY 
                FIELD(grade, 'A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F')
        `);
        
        res.json({
            success: true,
            data: {
                examTrends,
                enrollmentTrends,
                courseDistribution,
                gradeDistribution
            }
        });
    } catch (error) {
        console.error('Error fetching chart data:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch chart data',
            error: error.message 
        });
    }
});

// GET: Recent examinations for dashboard
router.get('/recent-exams', authenticateToken, async (req, res) => {
    try {
        const [exams] = await db.query(`
            SELECT 
                e.id,
                e.exam_code,
                e.exam_name,
                e.exam_date,
                e.total_marks,
                e.status,
                c.course_name,
                COUNT(DISTINCT er.id) as students_taken,
                COUNT(DISTINCT q.id) as total_questions
            FROM examinations e
            JOIN courses c ON e.course_id = c.id
            LEFT JOIN exam_results er ON e.id = er.exam_id
            LEFT JOIN questions q ON e.id = q.exam_id
            WHERE e.status != 'deleted'
            GROUP BY e.id
            ORDER BY e.exam_date DESC
            LIMIT 10
        `);
        
        res.json({
            success: true,
            data: exams
        });
    } catch (error) {
        console.error('Error fetching recent exams:', error);
        res.status(500).json({ 
            success: false, 
            message: 'Failed to fetch recent examinations',
            error: error.message 
        });
    }
});

module.exports = router;