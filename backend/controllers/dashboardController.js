const db = require('../config/db');

const getDashboardStats = async (req, res) => {
    try {
        const stats = {};
        
        const [students] = await db.query(
            'SELECT COUNT(*) as total FROM students WHERE status = "active"'
        );
        stats.totalStudents = students[0].total;
        
        const [teachers] = await db.query(
            'SELECT COUNT(*) as total FROM teachers WHERE status = "active"'
        );
        stats.totalTeachers = teachers[0].total;
        
        const [courses] = await db.query(
            'SELECT COUNT(*) as total FROM courses WHERE status = "active"'
        );
        stats.totalCourses = courses[0].total;
        
        const [examinations] = await db.query(
            'SELECT COUNT(*) as total FROM examinations WHERE status != "deleted"'
        );
        stats.totalExaminations = examinations[0].total;
        
        const [upcoming] = await db.query(
            `SELECT COUNT(*) as total FROM examinations 
             WHERE status = 'upcoming' AND exam_date >= CURDATE()`
        );
        stats.upcomingExams = upcoming[0].total;
        
        const [ongoing] = await db.query(
            `SELECT COUNT(*) as total FROM examinations 
             WHERE status = 'ongoing'`
        );
        stats.ongoingExams = ongoing[0].total;
        
        const [completed] = await db.query(
            `SELECT COUNT(*) as total FROM examinations 
             WHERE status = 'completed'`
        );
        stats.completedExams = completed[0].total;
        
        const [attempts] = await db.query(
            'SELECT COUNT(*) as total FROM exam_results'
        );
        stats.totalAttempts = attempts[0].total;
        
        const [passRate] = await db.query(
            `SELECT 
                AVG(CASE WHEN percentage >= 50 THEN 1 ELSE 0 END) * 100 as pass_rate 
             FROM exam_results`
        );
        stats.passRate = Math.round(passRate[0].pass_rate || 0);
        
        let recentActivities = [];
        
        if (req.user.role === 'admin') {
            const [activities] = await db.query(`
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
                    CONCAT('New examination created: ', e.exam_name) as description,
                    e.created_at as timestamp
                FROM examinations e
                ORDER BY e.created_at DESC
                LIMIT 5)
                UNION ALL
                (SELECT 
                    'result' as type,
                    CONCAT('Student completed exam: ', e.exam_name) as description,
                    er.completed_at as timestamp
                FROM exam_results er
                JOIN examinations e ON er.exam_id = e.id
                ORDER BY er.completed_at DESC
                LIMIT 5)
                ORDER BY timestamp DESC
                LIMIT 10
            `);
            recentActivities = activities;
        } else if (req.user.role === 'teacher') {
            const [teacher] = await db.query(
                'SELECT id FROM teachers WHERE user_id = ?', 
                [req.user.id]
            );
            
            if (teacher.length > 0) {
                const [activities] = await db.query(`
                    (SELECT 
                        'exam' as type,
                        CONCAT('Examination created: ', e.exam_name) as description,
                        e.created_at as timestamp
                    FROM examinations e
                    JOIN courses c ON e.course_id = c.id
                    WHERE c.teacher_id = ?
                    ORDER BY e.created_at DESC
                    LIMIT 10)
                    UNION ALL
                    (SELECT 
                        'result' as type,
                        CONCAT('Student completed exam: ', e.exam_name) as description,
                        er.completed_at as timestamp
                    FROM exam_results er
                    JOIN examinations e ON er.exam_id = e.id
                    JOIN courses c ON e.course_id = c.id
                    WHERE c.teacher_id = ?
                    ORDER BY er.completed_at DESC
                    LIMIT 10)
                    ORDER BY timestamp DESC
                    LIMIT 10
                `, [teacher[0].id, teacher[0].id]);
                recentActivities = activities;
            }
        } else {
            const [student] = await db.query(
                'SELECT id FROM students WHERE user_id = ?', 
                [req.user.id]
            );
            
            if (student.length > 0) {
                const [activities] = await db.query(`
                    SELECT 
                        'result' as type,
                        CONCAT('Completed exam: ', e.exam_name, ' - Score: ', er.score, '/', e.total_marks) as description,
                        er.completed_at as timestamp
                    FROM exam_results er
                    JOIN examinations e ON er.exam_id = e.id
                    WHERE er.student_id = ?
                    ORDER BY er.completed_at DESC
                    LIMIT 10
                `, [student[0].id]);
                recentActivities = activities;
            }
        }
        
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
};

const getChartData = async (req, res) => {
    try {
        const [examTrends] = await db.query(`
            SELECT 
                DATE_FORMAT(exam_date, '%Y-%m') as month,
                DATE_FORMAT(exam_date, '%b') as month_name,
                COUNT(*) as exam_count,
                AVG(total_marks) as avg_marks,
                SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as completed_count
            FROM examinations
            WHERE exam_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
            AND status != 'deleted'
            GROUP BY DATE_FORMAT(exam_date, '%Y-%m'), DATE_FORMAT(exam_date, '%b')
            ORDER BY month ASC
        `);
        
        const [enrollmentTrends] = await db.query(`
            SELECT 
                DATE_FORMAT(enrollment_date, '%Y-%m') as month,
                DATE_FORMAT(enrollment_date, '%b') as month_name,
                COUNT(*) as student_count
            FROM students
            WHERE enrollment_date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
            GROUP BY DATE_FORMAT(enrollment_date, '%Y-%m'), DATE_FORMAT(enrollment_date, '%b')
            ORDER BY month ASC
        `);
        
        const [courseDistribution] = await db.query(`
            SELECT 
                c.course_name,
                COUNT(e.id) as exam_count,
                COUNT(DISTINCT er.id) as attempt_count,
                AVG(er.percentage) as avg_score
            FROM courses c
            LEFT JOIN examinations e ON c.id = e.course_id AND e.status != 'deleted'
            LEFT JOIN exam_results er ON e.id = er.exam_id
            WHERE c.status = 'active'
            GROUP BY c.id
            ORDER BY exam_count DESC
            LIMIT 10
        `);
        
        const [gradeDistribution] = await db.query(`
            SELECT 
                grade,
                COUNT(*) as count,
                ROUND(COUNT(*) * 100.0 / (SELECT COUNT(*) FROM exam_results), 2) as percentage
            FROM exam_results
            GROUP BY grade
            ORDER BY 
                FIELD(grade, 'A+', 'A', 'B+', 'B', 'C+', 'C', 'D', 'F')
        `);
        
        const [performanceTrend] = await db.query(`
            SELECT 
                DATE_FORMAT(completed_at, '%Y-%m') as month,
                DATE_FORMAT(completed_at, '%b') as month_name,
                AVG(percentage) as avg_score,
                AVG(CASE WHEN percentage >= 50 THEN 1 ELSE 0 END) * 100 as pass_rate
            FROM exam_results
            WHERE completed_at >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
            GROUP BY DATE_FORMAT(completed_at, '%Y-%m'), DATE_FORMAT(completed_at, '%b')
            ORDER BY month ASC
        `);
        
        res.json({
            success: true,
            data: {
                examTrends,
                enrollmentTrends,
                courseDistribution,
                gradeDistribution,
                performanceTrend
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
};

const getRecentExams = async (req, res) => {
    try {
        let query = `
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
        
        const [exams] = await db.query(query);
        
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
};

module.exports = {
    getDashboardStats,
    getChartData,
    getRecentExams
};