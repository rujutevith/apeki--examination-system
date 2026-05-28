import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Dashboard from './pages/Dashboard.jsx';
import StudentManagement from './pages/StudentManagement.jsx';
import TeacherManagement from './pages/TeacherManagement.jsx';
import CourseManagement from './pages/CourseManagement.jsx';
import ExaminationManagement from './pages/ExaminationManagement.jsx';
import OnlineExamination from './pages/OnlineExamination.jsx';
import ResultsManagement from './pages/ResultsManagement.jsx';
import Settings from './pages/Settings.jsx';
import { AuthProvider } from './contexts/AuthContext.jsx';
import PrivateRoute from './components/PrivateRoute.jsx';

function App() {
  return (
    <Router>
      <AuthProvider>
        <Toaster position="top-right" />
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<Signup />} />
          
          {/* Protected Routes */}
          <Route path="/" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
          <Route path="/dashboard" element={<PrivateRoute><Dashboard /></PrivateRoute>} />
          <Route path="/students" element={<PrivateRoute><StudentManagement /></PrivateRoute>} />
          <Route path="/teachers" element={<PrivateRoute><TeacherManagement /></PrivateRoute>} />
          <Route path="/courses" element={<PrivateRoute><CourseManagement /></PrivateRoute>} />
          <Route path="/examinations" element={<PrivateRoute><ExaminationManagement /></PrivateRoute>} />
          <Route path="/online-exam" element={<PrivateRoute><OnlineExamination /></PrivateRoute>} />
          <Route path="/results" element={<PrivateRoute><ResultsManagement /></PrivateRoute>} />
          <Route path="/settings" element={<PrivateRoute><Settings /></PrivateRoute>} />
          
          {/* Catch all - redirect to dashboard */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AuthProvider>
    </Router>
  );
}

export default App;