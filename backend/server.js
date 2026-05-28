const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ==================== DATABASE (Mock Data) ====================

let USERS = [];
let STUDENTS = [];
let TEACHERS = [];
let COURSES = [];
let EXAMINATIONS = [];
let QUESTIONS = [];
let EXAM_RESULTS = [];

// Initialize data on server start
const initializeData = async () => {
    // Hash passwords
    const adminHash = await bcrypt.hash('Admin@123', 10);
    const teacherHash = await bcrypt.hash('Teacher@123', 10);
    const studentHash = await bcrypt.hash('Student@123', 10);
    
    // Users
    USERS = [
        {
            id: 1,
            email: 'admin@apeki.edu.rw',
            password: adminHash,
            role: 'admin',
            full_name: 'System Administrator',
            status: 'active',
            created_at: new Date()
        },
        {
            id: 2,
            email: 'teacher@apeki.edu.rw',
            password: teacherHash,
            role: 'teacher',
            full_name: 'John Doe',
            status: 'active',
            created_at: new Date()
        },
        {
            id: 3,
            email: 'student@apeki.edu.rw',
            password: studentHash,
            role: 'student',
            full_name: 'Jane Smith',
            status: 'active',
            created_at: new Date()
        }
    ];
    
    // Students
    STUDENTS = [
        {
            id: 1,
            user_id: 3,
            student_code: 'STU001',
            full_name: 'Jane Smith',
            email: 'student@apeki.edu.rw',
            phone: '+250788123456',
            address: 'Kigali, Rwanda',
            parent_name: 'John Smith',
            parent_phone: '+250788123457',
            enrollment_date: '2024-01-15',
            status: 'active'
        },
        {
            id: 2,
            user_id: null,
            student_code: 'STU002',
            full_name: 'Alice Uwase',
            email: 'alice@example.com',
            phone: '+250788234567',
            address: 'Kigali, Rwanda',
            parent_name: 'Bob Uwase',
            parent_phone: '+250788234568',
            enrollment_date: '2024-02-01',
            status: 'active'
        }
    ];
    
    // Teachers
    TEACHERS = [
        {
            id: 1,
            user_id: 2,
            teacher_code: 'TCH001',
            full_name: 'John Doe',
            email: 'teacher@apeki.edu.rw',
            qualification: 'Master in Computer Science',
            specialization: 'Programming',
            phone: '+250788345678',
            hire_date: '2023-01-10',
            status: 'active'
        },
        {
            id: 2,
            user_id: null,
            teacher_code: 'TCH002',
            full_name: 'Dr. Marie Claire',
            email: 'marie@apeki.edu.rw',
            qualification: 'PhD in Mathematics',
            specialization: 'Calculus',
            phone: '+250788456789',
            hire_date: '2023-06-15',
            status: 'active'
        }
    ];
    
    // Courses
    COURSES = [
        {
            id: 1,
            course_code: 'CS101',
            course_name: 'Introduction to Programming',
            description: 'Learn basics of programming',
            credits: 3,
            teacher_id: 1,
            teacher_name: 'John Doe',
            status: 'active'
        },
        {
            id: 2,
            course_code: 'MATH101',
            course_name: 'Calculus I',
            description: 'Introduction to calculus',
            credits: 4,
            teacher_id: 2,
            teacher_name: 'Dr. Marie Claire',
            status: 'active'
        }
    ];
    
    // Examinations
    EXAMINATIONS = [
        {
            id: 1,
            exam_code: 'FINAL-CS101',
            exam_name: 'Final Examination',
            course_id: 1,
            course_name: 'Introduction to Programming',
            duration_minutes: 120,
            total_marks: 100,
            passing_marks: 40,
            exam_date: '2024-12-15',
            start_time: '09:00',
            end_time: '11:00',
            status: 'upcoming'
        },
        {
            id: 2,
            exam_code: 'MID-MATH101',
            exam_name: 'Midterm Examination',
            course_id: 2,
            course_name: 'Calculus I',
            duration_minutes: 90,
            total_marks: 50,
            passing_marks: 20,
            exam_date: new Date().toISOString().split('T')[0],
            start_time: '14:00',
            end_time: '15:30',
            status: 'ongoing'
        }
    ];
    
    // Questions
    QUESTIONS = [
        {
            id: 1,
            exam_id: 1,
            question_text: 'What is JavaScript?',
            option_a: 'A programming language',
            option_b: 'A coffee brand',
            option_c: 'A database',
            option_d: 'An operating system',
            correct_answer: 'A',
            marks: 2
        },
        {
            id: 2,
            exam_id: 1,
            question_text: 'What does HTML stand for?',
            option_a: 'Hyper Text Markup Language',
            option_b: 'High Tech Modern Language',
            option_c: 'Hyper Transfer Markup Language',
            option_d: 'Home Tool Markup Language',
            correct_answer: 'A',
            marks: 2
        }
    ];
    
    // Exam Results
    EXAM_RESULTS = [];
    
    console.log('✅ Data initialized successfully');
};

// ==================== AUTHENTICATION MIDDLEWARE ====================

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'Access token required' });
    }

    jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key-2024', (err, user) => {
        if (err) {
            return res.status(403).json({ success: false, message: 'Invalid or expired token' });
        }
        req.user = user;
        next();
    });
};

const authorizeRole = (...roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({ success: false, message: 'User not authenticated' });
        }
        if (!roles.includes(req.user.role)) {
            return res.status(403).json({ success: false, message: `Access denied. Required role: ${roles.join(' or ')}` });
        }
        next();
    };
};

// ==================== AUTH ROUTES ====================

// Signup
app.post('/api/auth/signup', async (req, res) => {
    try {
        const { full_name, email, password, role } = req.body;
        
        const existingUser = USERS.find(u => u.email === email);
        if (existingUser) {
            return res.status(400).json({ success: false, message: 'Email already registered' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const newUser = {
            id: USERS.length + 1,
            email,
            password: hashedPassword,
            role: role || 'student',
            full_name,
            status: 'active',
            created_at: new Date()
        };
        USERS.push(newUser);
        
        if (role === 'student' || !role) {
            const newStudent = {
                id: STUDENTS.length + 1,
                user_id: newUser.id,
                student_code: `STU${String(STUDENTS.length + 1).padStart(3, '0')}`,
                full_name,
                email,
                phone: null,
                status: 'active',
                enrollment_date: new Date().toISOString().split('T')[0]
            };
            STUDENTS.push(newStudent);
        } else if (role === 'teacher') {
            const newTeacher = {
                id: TEACHERS.length + 1,
                user_id: newUser.id,
                teacher_code: `TCH${String(TEACHERS.length + 1).padStart(3, '0')}`,
                full_name,
                email,
                qualification: null,
                specialization: null,
                phone: null,
                status: 'active',
                hire_date: new Date().toISOString().split('T')[0]
            };
            TEACHERS.push(newTeacher);
        }
        
        const token = jwt.sign(
            { id: newUser.id, email: newUser.email, role: newUser.role, full_name: newUser.full_name },
            process.env.JWT_SECRET || 'your-secret-key-2024',
            { expiresIn: '24h' }
        );
        
        res.status(201).json({
            success: true,
            message: 'Registration successful',
            token,
            user: {
                id: newUser.id,
                email: newUser.email,
                role: newUser.role,
                full_name: newUser.full_name
            }
        });
    } catch (error) {
        console.error('Signup error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
});

// Login
app.post('/api/auth/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        const user = USERS.find(u => u.email === email);
        
        if (!user) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }
        
        const isValidPassword = await bcrypt.compare(password, user.password);
        
        if (!isValidPassword) {
            return res.status(401).json({ success: false, message: 'Invalid email or password' });
        }
        
        if (user.status !== 'active') {
            return res.status(401).json({ success: false, message: 'Account is deactivated' });
        }
        
        const token = jwt.sign(
            { id: user.id, email: user.email, role: user.role, full_name: user.full_name },
            process.env.JWT_SECRET || 'your-secret-key-2024',
            { expiresIn: '24h' }
        );
        
        res.json({
            success: true,
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                email: user.email,
                role: user.role,
                full_name: user.full_name
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Server error during login' });
    }
});

// Get user profile
app.get('/api/auth/profile', authenticateToken, (req, res) => {
    const user = USERS.find(u => u.id === req.user.id);
    if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    let profileData = {
        id: user.id,
        full_name: user.full_name,
        email: user.email,
        role: user.role
    };
    
    if (user.role === 'student') {
        const student = STUDENTS.find(s => s.user_id === user.id);
        if (student) {
            profileData.phone = student.phone;
            profileData.student_code = student.student_code;
            profileData.address = student.address;
            profileData.enrollment_date = student.enrollment_date;
        }
    } else if (user.role === 'teacher') {
        const teacher = TEACHERS.find(t => t.user_id === user.id);
        if (teacher) {
            profileData.phone = teacher.phone;
            profileData.teacher_code = teacher.teacher_code;
            profileData.qualification = teacher.qualification;
            profileData.specialization = teacher.specialization;
        }
    }
    
    res.json({ success: true, data: profileData });
});

// Update user profile
app.put('/api/auth/profile', authenticateToken, (req, res) => {
    const { full_name, phone, address } = req.body;
    const userIndex = USERS.findIndex(u => u.id === req.user.id);
    
    if (userIndex === -1) {
        return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    if (full_name) {
        USERS[userIndex].full_name = full_name;
    }
    
    if (req.user.role === 'student') {
        const studentIndex = STUDENTS.findIndex(s => s.user_id === req.user.id);
        if (studentIndex !== -1) {
            if (phone) STUDENTS[studentIndex].phone = phone;
            if (address) STUDENTS[studentIndex].address = address;
            if (full_name) STUDENTS[studentIndex].full_name = full_name;
        }
    } else if (req.user.role === 'teacher') {
        const teacherIndex = TEACHERS.findIndex(t => t.user_id === req.user.id);
        if (teacherIndex !== -1) {
            if (phone) TEACHERS[teacherIndex].phone = phone;
            if (full_name) TEACHERS[teacherIndex].full_name = full_name;
        }
    }
    
    res.json({ success: true, message: 'Profile updated successfully' });
});

// Change password
app.post('/api/auth/change-password', authenticateToken, async (req, res) => {
    const { current_password, new_password } = req.body;
    const user = USERS.find(u => u.id === req.user.id);
    
    if (!user) {
        return res.status(404).json({ success: false, message: 'User not found' });
    }
    
    const isValid = await bcrypt.compare(current_password, user.password);
    if (!isValid) {
        return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }
    
    const hashedPassword = await bcrypt.hash(new_password, 10);
    user.password = hashedPassword;
    
    res.json({ success: true, message: 'Password changed successfully' });
});

// Verify token
app.get('/api/auth/verify', authenticateToken, (req, res) => {
    res.json({ success: true, user: req.user });
});

// ==================== STUDENT ROUTES ====================

app.get('/api/students', authenticateToken, (req, res) => {
    if (req.user.role === 'student') {
        const myStudent = STUDENTS.find(s => s.user_id === req.user.id);
        return res.json({ success: true, data: myStudent ? [myStudent] : [], count: myStudent ? 1 : 0 });
    }
    
    res.json({
        success: true,
        data: STUDENTS,
        count: STUDENTS.length
    });
});

app.get('/api/students/:id', authenticateToken, (req, res) => {
    const student = STUDENTS.find(s => s.id === parseInt(req.params.id));
    if (!student) {
        return res.status(404).json({ success: false, message: 'Student not found' });
    }
    res.json({ success: true, data: student });
});

app.post('/api/students', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const { full_name, email, password, student_code, phone, address, parent_name, parent_phone } = req.body;
        
        if (USERS.find(u => u.email === email)) {
            return res.status(400).json({ success: false, message: 'Email already exists' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const newUser = {
            id: USERS.length + 1,
            email,
            password: hashedPassword,
            role: 'student',
            full_name,
            status: 'active',
            created_at: new Date()
        };
        USERS.push(newUser);
        
        const newStudent = {
            id: STUDENTS.length + 1,
            user_id: newUser.id,
            student_code: student_code || `STU${String(STUDENTS.length + 1).padStart(3, '0')}`,
            full_name,
            email,
            phone: phone || null,
            address: address || null,
            parent_name: parent_name || null,
            parent_phone: parent_phone || null,
            enrollment_date: new Date().toISOString().split('T')[0],
            status: 'active'
        };
        STUDENTS.push(newStudent);
        
        res.status(201).json({ success: true, message: 'Student added successfully', data: newStudent });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.put('/api/students/:id', authenticateToken, authorizeRole('admin'), (req, res) => {
    const index = STUDENTS.findIndex(s => s.id === parseInt(req.params.id));
    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Student not found' });
    }
    
    STUDENTS[index] = { ...STUDENTS[index], ...req.body };
    res.json({ success: true, message: 'Student updated successfully', data: STUDENTS[index] });
});

app.delete('/api/students/:id', authenticateToken, authorizeRole('admin'), (req, res) => {
    const index = STUDENTS.findIndex(s => s.id === parseInt(req.params.id));
    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Student not found' });
    }
    
    STUDENTS.splice(index, 1);
    res.json({ success: true, message: 'Student deleted successfully' });
});

// ==================== TEACHER ROUTES ====================

app.get('/api/teachers', authenticateToken, authorizeRole('admin'), (req, res) => {
    res.json({
        success: true,
        data: TEACHERS,
        count: TEACHERS.length
    });
});

app.get('/api/teachers/:id', authenticateToken, authorizeRole('admin'), (req, res) => {
    const teacher = TEACHERS.find(t => t.id === parseInt(req.params.id));
    if (!teacher) {
        return res.status(404).json({ success: false, message: 'Teacher not found' });
    }
    res.json({ success: true, data: teacher });
});

app.post('/api/teachers', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const { full_name, email, password, teacher_code, qualification, specialization, phone } = req.body;
        
        if (USERS.find(u => u.email === email)) {
            return res.status(400).json({ success: false, message: 'Email already exists' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        const newUser = {
            id: USERS.length + 1,
            email,
            password: hashedPassword,
            role: 'teacher',
            full_name,
            status: 'active',
            created_at: new Date()
        };
        USERS.push(newUser);
        
        const newTeacher = {
            id: TEACHERS.length + 1,
            user_id: newUser.id,
            teacher_code: teacher_code || `TCH${String(TEACHERS.length + 1).padStart(3, '0')}`,
            full_name,
            email,
            qualification: qualification || null,
            specialization: specialization || null,
            phone: phone || null,
            status: 'active',
            hire_date: new Date().toISOString().split('T')[0]
        };
        TEACHERS.push(newTeacher);
        
        res.status(201).json({ success: true, message: 'Teacher added successfully', data: newTeacher });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

app.put('/api/teachers/:id', authenticateToken, authorizeRole('admin'), (req, res) => {
    const index = TEACHERS.findIndex(t => t.id === parseInt(req.params.id));
    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Teacher not found' });
    }
    
    TEACHERS[index] = { ...TEACHERS[index], ...req.body };
    res.json({ success: true, message: 'Teacher updated successfully', data: TEACHERS[index] });
});

app.delete('/api/teachers/:id', authenticateToken, authorizeRole('admin'), (req, res) => {
    const index = TEACHERS.findIndex(t => t.id === parseInt(req.params.id));
    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Teacher not found' });
    }
    
    TEACHERS.splice(index, 1);
    res.json({ success: true, message: 'Teacher deleted successfully' });
});

// ==================== COURSE ROUTES ====================

app.get('/api/courses', authenticateToken, (req, res) => {
    let userCourses = COURSES;
    
    if (req.user.role === 'teacher') {
        const teacher = TEACHERS.find(t => t.user_id === req.user.id);
        if (teacher) {
            userCourses = COURSES.filter(c => c.teacher_id === teacher.id);
        }
    }
    
    res.json({
        success: true,
        data: userCourses,
        count: userCourses.length
    });
});

app.get('/api/courses/:id', authenticateToken, (req, res) => {
    const course = COURSES.find(c => c.id === parseInt(req.params.id));
    if (!course) {
        return res.status(404).json({ success: false, message: 'Course not found' });
    }
    res.json({ success: true, data: course });
});

app.post('/api/courses', authenticateToken, authorizeRole('admin'), (req, res) => {
    const { course_code, course_name, description, credits, teacher_id } = req.body;
    const teacher = TEACHERS.find(t => t.id === teacher_id);
    
    const newCourse = {
        id: COURSES.length + 1,
        course_code,
        course_name,
        description: description || null,
        credits: credits || 3,
        teacher_id: teacher_id || null,
        teacher_name: teacher ? teacher.full_name : null,
        status: 'active'
    };
    COURSES.push(newCourse);
    
    res.status(201).json({ success: true, message: 'Course added successfully', data: newCourse });
});

app.put('/api/courses/:id', authenticateToken, authorizeRole('admin'), (req, res) => {
    const index = COURSES.findIndex(c => c.id === parseInt(req.params.id));
    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Course not found' });
    }
    
    COURSES[index] = { ...COURSES[index], ...req.body };
    res.json({ success: true, message: 'Course updated successfully', data: COURSES[index] });
});

app.delete('/api/courses/:id', authenticateToken, authorizeRole('admin'), (req, res) => {
    const index = COURSES.findIndex(c => c.id === parseInt(req.params.id));
    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Course not found' });
    }
    
    COURSES.splice(index, 1);
    res.json({ success: true, message: 'Course deleted successfully' });
});

// ==================== EXAMINATION ROUTES ====================

app.get('/api/examinations', authenticateToken, (req, res) => {
    let userExams = EXAMINATIONS;
    
    if (req.user.role === 'teacher') {
        const teacher = TEACHERS.find(t => t.user_id === req.user.id);
        if (teacher) {
            const teacherCourses = COURSES.filter(c => c.teacher_id === teacher.id);
            const courseIds = teacherCourses.map(c => c.id);
            userExams = EXAMINATIONS.filter(e => courseIds.includes(e.course_id));
        }
    }
    
    res.json({
        success: true,
        data: userExams,
        count: userExams.length
    });
});

app.get('/api/examinations/recent', authenticateToken, (req, res) => {
    const recent = EXAMINATIONS.slice(0, 5);
    res.json(recent);
});

app.get('/api/examinations/:id', authenticateToken, (req, res) => {
    const exam = EXAMINATIONS.find(e => e.id === parseInt(req.params.id));
    if (!exam) {
        return res.status(404).json({ success: false, message: 'Examination not found' });
    }
    res.json({ success: true, data: exam });
});

app.post('/api/examinations', authenticateToken, authorizeRole('admin', 'teacher'), (req, res) => {
    const newExam = {
        id: EXAMINATIONS.length + 1,
        ...req.body,
        status: 'upcoming'
    };
    EXAMINATIONS.push(newExam);
    res.status(201).json({ success: true, message: 'Examination created successfully', data: newExam });
});

app.put('/api/examinations/:id', authenticateToken, authorizeRole('admin', 'teacher'), (req, res) => {
    const index = EXAMINATIONS.findIndex(e => e.id === parseInt(req.params.id));
    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Examination not found' });
    }
    
    EXAMINATIONS[index] = { ...EXAMINATIONS[index], ...req.body };
    res.json({ success: true, message: 'Examination updated successfully', data: EXAMINATIONS[index] });
});

app.delete('/api/examinations/:id', authenticateToken, authorizeRole('admin'), (req, res) => {
    const index = EXAMINATIONS.findIndex(e => e.id === parseInt(req.params.id));
    if (index === -1) {
        return res.status(404).json({ success: false, message: 'Examination not found' });
    }
    
    EXAMINATIONS.splice(index, 1);
    res.json({ success: true, message: 'Examination deleted successfully' });
});

// Get exam questions
app.get('/api/examinations/:id/questions', authenticateToken, async (req, res) => {
    try {
        const examId = parseInt(req.params.id);
        const exam = EXAMINATIONS.find(e => e.id === examId);
        
        if (!exam) {
            return res.status(404).json({ success: false, message: 'Exam not found' });
        }
        
        if (req.user.role === 'student' && exam.status !== 'ongoing') {
            return res.status(403).json({ success: false, message: 'Exam is not available' });
        }
        
        const examQuestions = QUESTIONS.filter(q => q.exam_id === examId);
        const questionsForStudent = examQuestions.map(q => ({
            id: q.id,
            question_text: q.question_text,
            option_a: q.option_a,
            option_b: q.option_b,
            option_c: q.option_c,
            option_d: q.option_d,
            marks: q.marks
        }));
        
        res.json({ success: true, data: questionsForStudent });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Submit exam answers
app.post('/api/examinations/:id/submit', authenticateToken, authorizeRole('student'), async (req, res) => {
    try {
        const examId = parseInt(req.params.id);
        const { answers } = req.body;
        const student = STUDENTS.find(s => s.user_id === req.user.id);
        
        if (!student) {
            return res.status(404).json({ success: false, message: 'Student not found' });
        }
        
        const exam = EXAMINATIONS.find(e => e.id === examId);
        if (!exam) {
            return res.status(404).json({ success: false, message: 'Exam not found' });
        }
        
        const examQuestions = QUESTIONS.filter(q => q.exam_id === examId);
        let totalScore = 0;
        let correctCount = 0;
        
        for (const answer of answers) {
            const question = examQuestions.find(q => q.id === answer.question_id);
            if (question && question.correct_answer === answer.selected_answer) {
                totalScore += question.marks;
                correctCount++;
            }
        }
        
        const percentage = (totalScore / exam.total_marks) * 100;
        let grade = 'F';
        if (percentage >= 90) grade = 'A+';
        else if (percentage >= 80) grade = 'A';
        else if (percentage >= 75) grade = 'B+';
        else if (percentage >= 70) grade = 'B';
        else if (percentage >= 65) grade = 'C+';
        else if (percentage >= 60) grade = 'C';
        else if (percentage >= 50) grade = 'D';
        
        const newResult = {
            id: EXAM_RESULTS.length + 1,
            student_id: student.id,
            exam_id: examId,
            score: totalScore,
            grade: grade,
            percentage: percentage,
            completed_at: new Date()
        };
        EXAM_RESULTS.push(newResult);
        
        res.json({
            success: true,
            message: 'Exam submitted successfully',
            data: {
                score: totalScore,
                total_marks: exam.total_marks,
                percentage: percentage.toFixed(2),
                grade: grade,
                correct_answers: correctCount,
                total_questions: examQuestions.length,
                passed: totalScore >= exam.passing_marks
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Get exam results
app.get('/api/examinations/:id/results', authenticateToken, (req, res) => {
    try {
        const examId = parseInt(req.params.id);
        const exam = EXAMINATIONS.find(e => e.id === examId);
        
        if (!exam) {
            return res.status(404).json({ success: false, message: 'Exam not found' });
        }
        
        const examResults = EXAM_RESULTS.filter(r => r.exam_id === examId);
        
        const resultsWithDetails = examResults.map(result => {
            const student = STUDENTS.find(s => s.id === result.student_id);
            return {
                ...result,
                student_name: student?.full_name,
                student_code: student?.student_code
            };
        });
        
        const statistics = {
            total_students: resultsWithDetails.length,
            average_score: resultsWithDetails.reduce((sum, r) => sum + r.percentage, 0) / (resultsWithDetails.length || 1),
            highest_score: Math.max(...resultsWithDetails.map(r => r.percentage), 0),
            lowest_score: Math.min(...resultsWithDetails.map(r => r.percentage), 100),
            pass_rate: (resultsWithDetails.filter(r => r.percentage >= exam.passing_marks).length / (resultsWithDetails.length || 1)) * 100
        };
        
        res.json({
            success: true,
            data: {
                results: resultsWithDetails,
                statistics: statistics
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
});

// Add question to exam
app.post('/api/examinations/:id/questions', authenticateToken, authorizeRole('admin', 'teacher'), (req, res) => {
    const examId = parseInt(req.params.id);
    const { question_text, option_a, option_b, option_c, option_d, correct_answer, marks } = req.body;
    
    const exam = EXAMINATIONS.find(e => e.id === examId);
    if (!exam) {
        return res.status(404).json({ success: false, message: 'Exam not found' });
    }
    
    const newQuestion = {
        id: QUESTIONS.length + 1,
        exam_id: examId,
        question_text,
        option_a,
        option_b,
        option_c,
        option_d,
        correct_answer,
        marks: marks || 1
    };
    QUESTIONS.push(newQuestion);
    
    res.status(201).json({ success: true, message: 'Question added successfully', data: newQuestion });
});

// ==================== DASHBOARD ROUTES ====================

app.get('/api/dashboard/stats', authenticateToken, (req, res) => {
    const stats = {
        students: STUDENTS.length,
        teachers: TEACHERS.length,
        courses: COURSES.length,
        examinations: EXAMINATIONS.length,
        upcomingExams: EXAMINATIONS.filter(e => e.status === 'upcoming').length,
        ongoingExams: EXAMINATIONS.filter(e => e.status === 'ongoing').length,
        completedExams: EXAMINATIONS.filter(e => e.status === 'completed').length,
        passRate: EXAM_RESULTS.length > 0 
            ? (EXAM_RESULTS.filter(r => r.percentage >= 50).length / EXAM_RESULTS.length) * 100 
            : 0
    };
    
    res.json({
        success: true,
        data: stats
    });
});

app.get('/api/dashboard/chart-data', authenticateToken, (req, res) => {
    res.json({
        success: true,
        data: {
            examTrends: [
                { month: 'Jan', exam_count: 4 },
                { month: 'Feb', exam_count: 6 },
                { month: 'Mar', exam_count: 8 },
                { month: 'Apr', exam_count: 5 },
                { month: 'May', exam_count: 7 },
                { month: 'Jun', exam_count: 9 }
            ],
            enrollmentTrends: [
                { month: 'Jan', student_count: 120 },
                { month: 'Feb', student_count: 135 },
                { month: 'Mar', student_count: 148 },
                { month: 'Apr', student_count: 160 },
                { month: 'May', student_count: 175 },
                { month: 'Jun', student_count: 190 }
            ]
        }
    });
});

// ==================== REPORT ROUTES ====================

// Export exam results as CSV
app.get('/api/reports/export-exam-results/:examId', authenticateToken, authorizeRole('admin', 'teacher'), (req, res) => {
    const examId = parseInt(req.params.examId);
    const exam = EXAMINATIONS.find(e => e.id === examId);
    
    if (!exam) {
        return res.status(404).json({ success: false, message: 'Exam not found' });
    }
    
    const examResults = EXAM_RESULTS.filter(r => r.exam_id === examId);
    const resultsWithDetails = examResults.map(result => {
        const student = STUDENTS.find(s => s.id === result.student_id);
        return {
            'Student Code': student?.student_code || 'N/A',
            'Student Name': student?.full_name || 'N/A',
            'Email': student?.email || 'N/A',
            'Score': result.score,
            'Total Marks': exam.total_marks,
            'Percentage': result.percentage.toFixed(2),
            'Grade': result.grade,
            'Status': result.percentage >= exam.passing_marks ? 'Passed' : 'Failed',
            'Completed At': new Date(result.completed_at).toLocaleString()
        };
    });
    
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename=exam_results_${exam.exam_code}_${Date.now()}.csv`);
    
    if (resultsWithDetails.length === 0) {
        return res.send('No results found');
    }
    
    const headers = Object.keys(resultsWithDetails[0]);
    const csvRows = [];
    csvRows.push(headers.join(','));
    
    for (const row of resultsWithDetails) {
        const values = headers.map(header => {
            const value = row[header];
            return `"${String(value).replace(/"/g, '""')}"`;
        });
        csvRows.push(values.join(','));
    }
    
    res.send(csvRows.join('\n'));
});

// ==================== HEALTH CHECK ====================

app.get('/api/health', (req, res) => {
    res.json({ 
        success: true,
        status: 'OK', 
        message: 'Server is running',
        timestamp: new Date().toISOString()
    });
});

// ==================== ERROR HANDLING ====================

app.use((err, req, res, next) => {
    console.error('Error:', err.message);
    res.status(500).json({ 
        success: false, 
        message: 'Something went wrong!',
        error: err.message 
    });
});

app.use((req, res) => {
    res.status(404).json({ 
        success: false, 
        message: `Route ${req.originalUrl} not found` 
    });
});

// ==================== START SERVER ====================

const startServer = async () => {
    await initializeData();
    
    app.listen(PORT, () => {
        console.log(`\n========================================`);
        console.log(`🚀 Server is running on port ${PORT}`);
        console.log(`========================================`);
        console.log(`📍 Health check: http://localhost:${PORT}/api/health`);
        console.log(`📍 Login: http://localhost:${PORT}/api/auth/login`);
        console.log(`📍 Signup: http://localhost:${PORT}/api/auth/signup`);
        console.log(`\n📝 TEST CREDENTIALS:`);
        console.log(`   👑 ADMIN:    admin@apeki.edu.rw / Admin@123`);
        console.log(`   👨‍🏫 TEACHER:  teacher@apeki.edu.rw / Teacher@123`);
        console.log(`   👨‍🎓 STUDENT:  student@apeki.edu.rw / Student@123`);
        console.log(`========================================\n`);
    });
};

startServer();

module.exports = app;