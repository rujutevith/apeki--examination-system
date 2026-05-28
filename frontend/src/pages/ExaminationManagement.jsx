import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import toast from 'react-hot-toast';
import { 
  PlusIcon, PencilIcon, TrashIcon, EyeIcon, 
  ClipboardDocumentListIcon, QuestionMarkCircleIcon 
} from '@heroicons/react/24/outline';

const ExaminationManagement = () => {
  const { token, user } = useAuth();
  const [examinations, setExaminations] = useState([]);
  const [courses, setCourses] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showQuestionsModal, setShowQuestionsModal] = useState(false);
  const [showResultsModal, setShowResultsModal] = useState(false);
  const [editingExam, setEditingExam] = useState(null);
  const [selectedExam, setSelectedExam] = useState(null);
  const [examResults, setExamResults] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    exam_code: '',
    exam_name: '',
    course_id: '',
    duration_minutes: 60,
    total_marks: 100,
    passing_marks: 40,
    exam_date: '',
    start_time: '09:00',
    end_time: '11:00'
  });
  const [questionForm, setQuestionForm] = useState({
    question_text: '',
    option_a: '',
    option_b: '',
    option_c: '',
    option_d: '',
    correct_answer: 'A',
    marks: 1
  });

  useEffect(() => {
    fetchExaminations();
    fetchCourses();
  }, []);

  const fetchExaminations = async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:5000/api/examinations', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setExaminations(response.data.data);
      }
    } catch (error) {
      toast.error('Failed to fetch examinations');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCourses = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/courses', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setCourses(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch courses:', error);
    }
  };

  const fetchQuestions = async (examId) => {
    try {
      const response = await axios.get(`http://localhost:5000/api/examinations/${examId}/questions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setQuestions(response.data.data);
      }
    } catch (error) {
      toast.error('Failed to fetch questions');
    }
  };

  const fetchResults = async (examId) => {
    try {
      const response = await axios.get(`http://localhost:5000/api/examinations/${examId}/results`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setExamResults(response.data.data);
      }
    } catch (error) {
      toast.error('Failed to fetch results');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingExam) {
        await axios.put(`http://localhost:5000/api/examinations/${editingExam.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Examination updated successfully');
      } else {
        await axios.post('http://localhost:5000/api/examinations', formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Examination created successfully');
      }
      fetchExaminations();
      setShowModal(false);
      resetForm();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleAddQuestion = async (e) => {
    e.preventDefault();
    if (!selectedExam) return;
    
    setLoading(true);
    try {
      await axios.post(`http://localhost:5000/api/examinations/${selectedExam.id}/questions`, questionForm, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('Question added successfully');
      setQuestionForm({
        question_text: '',
        option_a: '',
        option_b: '',
        option_c: '',
        option_d: '',
        correct_answer: 'A',
        marks: 1
      });
      fetchQuestions(selectedExam.id);
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to add question');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this examination? This action cannot be undone.')) {
      setLoading(true);
      try {
        await axios.delete(`http://localhost:5000/api/examinations/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Examination deleted successfully');
        fetchExaminations();
      } catch (error) {
        toast.error('Failed to delete examination');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleManageQuestions = async (exam) => {
    setSelectedExam(exam);
    await fetchQuestions(exam.id);
    setShowQuestionsModal(true);
  };

  const handleViewResults = async (exam) => {
    setSelectedExam(exam);
    await fetchResults(exam.id);
    setShowResultsModal(true);
  };

  const resetForm = () => {
    setFormData({
      exam_code: '',
      exam_name: '',
      course_id: '',
      duration_minutes: 60,
      total_marks: 100,
      passing_marks: 40,
      exam_date: '',
      start_time: '09:00',
      end_time: '11:00'
    });
    setEditingExam(null);
  };

  const handleEdit = (exam) => {
    setEditingExam(exam);
    setFormData({
      exam_code: exam.exam_code,
      exam_name: exam.exam_name,
      course_id: exam.course_id,
      duration_minutes: exam.duration_minutes,
      total_marks: exam.total_marks,
      passing_marks: exam.passing_marks,
      exam_date: exam.exam_date ? exam.exam_date.split('T')[0] : '',
      start_time: exam.start_time,
      end_time: exam.end_time
    });
    setShowModal(true);
  };

  const getStatusColor = (status) => {
    switch(status) {
      case 'upcoming': return 'bg-yellow-100 text-yellow-800';
      case 'ongoing': return 'bg-green-100 text-green-800';
      case 'completed': return 'bg-blue-100 text-blue-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar />
      <div className="flex-1 overflow-auto">
        <div className="p-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-3xl font-bold text-blackblue">Examination Management</h1>
              <p className="text-gray-600 mt-2">Create and manage examinations, questions, and results</p>
            </div>
            {(user?.role === 'admin' || user?.role === 'teacher') && (
              <button
                onClick={() => setShowModal(true)}
                className="bg-blackblue text-white px-4 py-2 rounded-lg flex items-center space-x-2 hover:bg-opacity-90 transition duration-200"
              >
                <PlusIcon className="h-5 w-5" />
                <span>Create Exam</span>
              </button>
            )}
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-gray-500 text-sm">Total Exams</p>
              <p className="text-3xl font-bold mt-2">{examinations.length}</p>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-gray-500 text-sm">Upcoming Exams</p>
              <p className="text-3xl font-bold mt-2 text-yellow-600">
                {examinations.filter(e => e.status === 'upcoming').length}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-gray-500 text-sm">Ongoing Exams</p>
              <p className="text-3xl font-bold mt-2 text-green-600">
                {examinations.filter(e => e.status === 'ongoing').length}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-gray-500 text-sm">Completed Exams</p>
              <p className="text-3xl font-bold mt-2 text-blue-600">
                {examinations.filter(e => e.status === 'completed').length}
              </p>
            </div>
          </div>

          {/* Examinations Table */}
          <div className="bg-white rounded-lg shadow-md overflow-hidden">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Exam Code</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Exam Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Course</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Duration</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total Marks</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {loading && examinations.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="px-6 py-4 text-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blackblue mx-auto"></div>
                       </td>
                    </tr>
                  ) : examinations.length === 0 ? (
                    <tr>
                      <td colSpan="8" className="px-6 py-4 text-center text-gray-500">
                        No examinations found. Click "Create Exam" to create one.
                      </td>
                    </tr>
                  ) : (
                    examinations.map((exam) => (
                      <tr key={exam.id} className="hover:bg-gray-50 transition duration-150">
                        <td className="px-6 py-4 whitespace-nowrap font-medium">{exam.exam_code}</td>
                        <td className="px-6 py-4 whitespace-nowrap">{exam.exam_name}</td>
                        <td className="px-6 py-4 whitespace-nowrap">{exam.course_name}</td>
                        <td className="px-6 py-4 whitespace-nowrap">{new Date(exam.exam_date).toLocaleDateString()}</td>
                        <td className="px-6 py-4 whitespace-nowrap">{exam.duration_minutes} min</td>
                        <td className="px-6 py-4 whitespace-nowrap">{exam.total_marks}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`px-2 py-1 text-xs rounded-full ${getStatusColor(exam.status)}`}>
                            {exam.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="flex space-x-2">
                            <button
                              onClick={() => handleManageQuestions(exam)}
                              className="text-purple-600 hover:text-purple-900"
                              title="Manage Questions"
                            >
                              <QuestionMarkCircleIcon className="h-5 w-5" />
                            </button>
                            <button
                              onClick={() => handleViewResults(exam)}
                              className="text-blue-600 hover:text-blue-900"
                              title="View Results"
                            >
                              <ClipboardDocumentListIcon className="h-5 w-5" />
                            </button>
                            {(user?.role === 'admin' || user?.role === 'teacher') && (
                              <>
                                <button
                                  onClick={() => handleEdit(exam)}
                                  className="text-green-600 hover:text-green-900"
                                  title="Edit"
                                >
                                  <PencilIcon className="h-5 w-5" />
                                </button>
                                <button
                                  onClick={() => handleDelete(exam.id)}
                                  className="text-red-600 hover:text-red-900"
                                  title="Delete"
                                >
                                  <TrashIcon className="h-5 w-5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {/* Create/Edit Exam Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold text-blackblue">
                {editingExam ? 'Edit Examination' : 'Create New Examination'}
              </h3>
              <button 
                onClick={() => { setShowModal(false); resetForm(); }} 
                className="text-gray-600 hover:text-gray-900 text-2xl"
              >
                &times;
              </button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Exam Code *</label>
                  <input 
                    type="text" 
                    value={formData.exam_code} 
                    onChange={(e) => setFormData({...formData, exam_code: e.target.value.toUpperCase()})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    placeholder="e.g., FINAL-MATH-101"
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Exam Name *</label>
                  <input 
                    type="text" 
                    value={formData.exam_name} 
                    onChange={(e) => setFormData({...formData, exam_name: e.target.value})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    placeholder="e.g., Final Examination"
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Course *</label>
                  <select 
                    value={formData.course_id} 
                    onChange={(e) => setFormData({...formData, course_id: e.target.value})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    required
                  >
                    <option value="">Select Course</option>
                    {courses.map(course => (
                      <option key={course.id} value={course.id}>
                        {course.course_name} ({course.course_code})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Duration (minutes)</label>
                  <input 
                    type="number" 
                    value={formData.duration_minutes} 
                    onChange={(e) => setFormData({...formData, duration_minutes: parseInt(e.target.value)})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    min="15"
                    max="180"
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Total Marks</label>
                  <input 
                    type="number" 
                    value={formData.total_marks} 
                    onChange={(e) => setFormData({...formData, total_marks: parseInt(e.target.value)})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    min="10"
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Passing Marks</label>
                  <input 
                    type="number" 
                    value={formData.passing_marks} 
                    onChange={(e) => setFormData({...formData, passing_marks: parseInt(e.target.value)})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    min="0"
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Exam Date *</label>
                  <input 
                    type="date" 
                    value={formData.exam_date} 
                    onChange={(e) => setFormData({...formData, exam_date: e.target.value})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start Time</label>
                  <input 
                    type="time" 
                    value={formData.start_time} 
                    onChange={(e) => setFormData({...formData, start_time: e.target.value})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Time</label>
                  <input 
                    type="time" 
                    value={formData.end_time} 
                    onChange={(e) => setFormData({...formData, end_time: e.target.value})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    required 
                  />
                </div>
              </div>
              <div className="flex justify-end space-x-3 mt-6">
                <button 
                  type="button" 
                  onClick={() => { setShowModal(false); resetForm(); }} 
                  className="px-4 py-2 bg-gray-300 rounded-md hover:bg-gray-400 transition duration-200"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={loading}
                  className="px-4 py-2 bg-blackblue text-white rounded-md hover:bg-opacity-90 transition duration-200 disabled:opacity-50"
                >
                  {loading ? 'Processing...' : (editingExam ? 'Update' : 'Create')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manage Questions Modal */}
      {showQuestionsModal && selectedExam && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-10 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4 sticky top-0 bg-white pb-3">
              <div>
                <h3 className="text-xl font-semibold text-blackblue">Manage Questions</h3>
                <p className="text-sm text-gray-600">{selectedExam.exam_name} ({selectedExam.exam_code})</p>
              </div>
              <button 
                onClick={() => setShowQuestionsModal(false)} 
                className="text-gray-600 hover:text-gray-900 text-2xl"
              >
                &times;
              </button>
            </div>
            
            {/* Add Question Form */}
            <div className="bg-gray-50 p-4 rounded-lg mb-6">
              <h4 className="font-semibold mb-3">Add New Question</h4>
              <form onSubmit={handleAddQuestion}>
                <div className="space-y-3">
                  <textarea
                    placeholder="Question Text"
                    value={questionForm.question_text}
                    onChange={(e) => setQuestionForm({...questionForm, question_text: e.target.value})}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md"
                    rows="2"
                    required
                  />
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    <input
                      placeholder="Option A"
                      value={questionForm.option_a}
                      onChange={(e) => setQuestionForm({...questionForm, option_a: e.target.value})}
                      className="px-3 py-2 border border-gray-300 rounded-md"
                      required
                    />
                    <input
                      placeholder="Option B"
                      value={questionForm.option_b}
                      onChange={(e) => setQuestionForm({...questionForm, option_b: e.target.value})}
                      className="px-3 py-2 border border-gray-300 rounded-md"
                      required
                    />
                    <input
                      placeholder="Option C"
                      value={questionForm.option_c}
                      onChange={(e) => setQuestionForm({...questionForm, option_c: e.target.value})}
                      className="px-3 py-2 border border-gray-300 rounded-md"
                      required
                    />
                    <input
                      placeholder="Option D"
                      value={questionForm.option_d}
                      onChange={(e) => setQuestionForm({...questionForm, option_d: e.target.value})}
                      className="px-3 py-2 border border-gray-300 rounded-md"
                      required
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <select
                      value={questionForm.correct_answer}
                      onChange={(e) => setQuestionForm({...questionForm, correct_answer: e.target.value})}
                      className="px-3 py-2 border border-gray-300 rounded-md"
                    >
                      <option value="A">Correct Answer: A</option>
                      <option value="B">Correct Answer: B</option>
                      <option value="C">Correct Answer: C</option>
                      <option value="D">Correct Answer: D</option>
                    </select>
                    <input
                      type="number"
                      placeholder="Marks"
                      value={questionForm.marks}
                      onChange={(e) => setQuestionForm({...questionForm, marks: parseInt(e.target.value)})}
                      className="px-3 py-2 border border-gray-300 rounded-md"
                      min="1"
                      max="10"
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="bg-blackblue text-white px-4 py-2 rounded-md hover:bg-opacity-90"
                  >
                    {loading ? 'Adding...' : 'Add Question'}
                  </button>
                </div>
              </form>
            </div>

            {/* Questions List */}
            <div>
              <h4 className="font-semibold mb-3">Questions ({questions.length})</h4>
              <div className="space-y-3">
                {questions.map((q, idx) => (
                  <div key={q.id} className="border rounded-lg p-3">
                    <p className="font-medium">{idx + 1}. {q.question_text}</p>
                    <div className="grid grid-cols-2 gap-2 mt-2 text-sm">
                      <div className={q.correct_answer === 'A' ? 'text-green-600 font-semibold' : ''}>A. {q.option_a}</div>
                      <div className={q.correct_answer === 'B' ? 'text-green-600 font-semibold' : ''}>B. {q.option_b}</div>
                      <div className={q.correct_answer === 'C' ? 'text-green-600 font-semibold' : ''}>C. {q.option_c}</div>
                      <div className={q.correct_answer === 'D' ? 'text-green-600 font-semibold' : ''}>D. {q.option_d}</div>
                    </div>
                    <p className="text-xs text-gray-500 mt-2">Marks: {q.marks}</p>
                  </div>
                ))}
                {questions.length === 0 && (
                  <p className="text-center text-gray-500 py-4">No questions added yet.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* View Results Modal */}
      {showResultsModal && selectedExam && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-10 mx-auto p-5 border w-full max-w-4xl shadow-lg rounded-md bg-white">
            <div className="flex justify-between items-center mb-4">
              <div>
                <h3 className="text-xl font-semibold text-blackblue">Exam Results</h3>
                <p className="text-sm text-gray-600">{selectedExam.exam_name} ({selectedExam.exam_code})</p>
              </div>
              <button 
                onClick={() => setShowResultsModal(false)} 
                className="text-gray-600 hover:text-gray-900 text-2xl"
              >
                &times;
              </button>
            </div>
            
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student Name</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student Code</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Score</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Percentage</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Grade</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {examResults.map((result) => (
                    <tr key={result.id}>
                      <td className="px-6 py-4 whitespace-nowrap">{result.student_name}</td>
                      <td className="px-6 py-4 whitespace-nowrap">{result.student_code}</td>
                      <td className="px-6 py-4 whitespace-nowrap">{result.score}/{selectedExam.total_marks}</td>
                      <td className="px-6 py-4 whitespace-nowrap">{result.percentage}%</td>
                      <td className="px-6 py-4 whitespace-nowrap font-semibold">{result.grade}</td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs rounded-full ${result.percentage >= selectedExam.passing_marks ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                          {result.percentage >= selectedExam.passing_marks ? 'Passed' : 'Failed'}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {examResults.length === 0 && (
                    <tr>
                      <td colSpan="6" className="px-6 py-4 text-center text-gray-500">
                        No results available yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExaminationManagement;