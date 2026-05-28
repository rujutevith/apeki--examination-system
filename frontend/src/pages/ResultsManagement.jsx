import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import toast from 'react-hot-toast';
import { 
  ChartBarIcon, 
  AcademicCapIcon, 
  DocumentChartBarIcon,
  ArrowDownTrayIcon,
  EyeIcon 
} from '@heroicons/react/24/outline';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, 
  Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell
} from 'recharts';

const ResultsManagement = () => {
  const { token, user } = useAuth();
  const [exams, setExams] = useState([]);
  const [selectedExam, setSelectedExam] = useState(null);
  const [results, setResults] = useState([]);
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showResultsModal, setShowResultsModal] = useState(false);
  const [selectedResult, setSelectedResult] = useState(null);

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:5000/api/examinations', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        // Show only completed exams for results
        const completedExams = response.data.data.filter(exam => exam.status === 'completed');
        setExams(completedExams);
      }
    } catch (error) {
      toast.error('Failed to fetch examinations');
    } finally {
      setLoading(false);
    }
  };

  const fetchExamResults = async (examId) => {
    setLoading(true);
    try {
      const response = await axios.get(`http://localhost:5000/api/examinations/${examId}/results`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setResults(response.data.data.results);
        setStatistics(response.data.data.statistics);
        setSelectedExam(exams.find(e => e.id === examId));
      }
    } catch (error) {
      toast.error('Failed to fetch results');
    } finally {
      setLoading(false);
    }
  };

  const exportResults = async () => {
    if (!selectedExam) return;
    
    try {
      const response = await axios.get(`http://localhost:5000/api/reports/export-exam-results/${selectedExam.id}`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `exam_results_${selectedExam.exam_code}_${Date.now()}.csv`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Results exported successfully');
    } catch (error) {
      toast.error('Failed to export results');
    }
  };

  const viewStudentResult = (result) => {
    setSelectedResult(result);
    setShowResultsModal(true);
  };

  const getGradeColor = (grade) => {
    const colors = {
      'A+': 'text-green-700',
      'A': 'text-green-600',
      'B+': 'text-blue-600',
      'B': 'text-blue-500',
      'C+': 'text-yellow-600',
      'C': 'text-yellow-500',
      'D': 'text-orange-500',
      'F': 'text-red-600'
    };
    return colors[grade] || 'text-gray-600';
  };

  // Prepare chart data
  const gradeDistribution = results.reduce((acc, result) => {
    acc[result.grade] = (acc[result.grade] || 0) + 1;
    return acc;
  }, {});

  const pieData = Object.entries(gradeDistribution).map(([name, value]) => ({ name, value }));
  const COLORS = ['#0088FE', '#00C49F', '#FFBB28', '#FF8042', '#8884D8', '#82CA9D', '#FFC658', '#FF6B6B'];

  const scoreRanges = [
    { range: '90-100%', count: results.filter(r => r.percentage >= 90).length },
    { range: '80-89%', count: results.filter(r => r.percentage >= 80 && r.percentage < 90).length },
    { range: '70-79%', count: results.filter(r => r.percentage >= 70 && r.percentage < 80).length },
    { range: '60-69%', count: results.filter(r => r.percentage >= 60 && r.percentage < 70).length },
    { range: '50-59%', count: results.filter(r => r.percentage >= 50 && r.percentage < 60).length },
    { range: 'Below 50%', count: results.filter(r => r.percentage < 50).length }
  ];

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar />
      <div className="flex-1 overflow-auto">
        <div className="p-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="text-3xl font-bold text-blackblue">Results Management</h1>
            <p className="text-gray-600 mt-2">View and analyze examination results</p>
          </div>

          {/* Exam Selection Cards */}
          {!selectedExam ? (
            <div>
              <h2 className="text-xl font-semibold mb-4">Select an Examination</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {loading ? (
                  <div className="col-span-3 text-center py-12">
                    <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blackblue mx-auto"></div>
                  </div>
                ) : exams.length === 0 ? (
                  <div className="col-span-3 text-center py-12 bg-white rounded-lg">
                    <DocumentChartBarIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                    <p className="text-gray-500">No completed examinations available.</p>
                  </div>
                ) : (
                  exams.map((exam) => (
                    <div
                      key={exam.id}
                      onClick={() => fetchExamResults(exam.id)}
                      className="bg-white rounded-lg shadow-md p-6 cursor-pointer hover:shadow-lg transition-all duration-300 transform hover:-translate-y-1"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="text-lg font-semibold text-blackblue">{exam.exam_name}</h3>
                          <p className="text-sm text-gray-500">{exam.course_name}</p>
                        </div>
                        <ChartBarIcon className="h-8 w-8 text-gray-400" />
                      </div>
                      <div className="space-y-2">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Exam Code:</span>
                          <span className="font-semibold">{exam.exam_code}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Date:</span>
                          <span className="font-semibold">{new Date(exam.exam_date).toLocaleDateString()}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Total Marks:</span>
                          <span className="font-semibold">{exam.total_marks}</span>
                        </div>
                      </div>
                      <button className="mt-4 w-full bg-blackblue text-white py-2 rounded-lg hover:bg-opacity-90 transition">
                        View Results
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          ) : (
            // Results Dashboard
            <div>
              {/* Back Button */}
              <button
                onClick={() => {
                  setSelectedExam(null);
                  setResults([]);
                  setStatistics(null);
                }}
                className="mb-4 flex items-center text-blackblue hover:text-opacity-80"
              >
                ← Back to Examinations
              </button>

              {/* Exam Info Header */}
              <div className="bg-white rounded-lg shadow-md p-6 mb-6">
                <div className="flex justify-between items-start">
                  <div>
                    <h2 className="text-2xl font-bold text-blackblue">{selectedExam.exam_name}</h2>
                    <p className="text-gray-600">{selectedExam.course_name} • {selectedExam.exam_code}</p>
                    <p className="text-sm text-gray-500 mt-1">Conducted on: {new Date(selectedExam.exam_date).toLocaleDateString()}</p>
                  </div>
                  <button
                    onClick={exportResults}
                    className="flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
                  >
                    <ArrowDownTrayIcon className="h-5 w-5 mr-2" />
                    Export CSV
                  </button>
                </div>
              </div>

              {/* Statistics Cards */}
              {statistics && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-500 text-sm">Total Students</p>
                        <p className="text-3xl font-bold mt-2">{statistics.total_students}</p>
                      </div>
                      <AcademicCapIcon className="h-12 w-12 text-gray-400" />
                    </div>
                  </div>
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-500 text-sm">Average Score</p>
                        <p className="text-3xl font-bold mt-2">{statistics.average_score?.toFixed(1)}%</p>
                      </div>
                      <ChartBarIcon className="h-12 w-12 text-gray-400" />
                    </div>
                  </div>
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-500 text-sm">Pass Rate</p>
                        <p className="text-3xl font-bold mt-2 text-green-600">{statistics.pass_rate?.toFixed(1)}%</p>
                      </div>
                      <CheckCircleIcon className="h-12 w-12 text-green-400" />
                    </div>
                  </div>
                  <div className="bg-white rounded-lg shadow-md p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-gray-500 text-sm">Highest Score</p>
                        <p className="text-3xl font-bold mt-2 text-blue-600">{statistics.highest_score?.toFixed(1)}%</p>
                      </div>
                      <TrophyIcon className="h-12 w-12 text-yellow-400" />
                    </div>
                  </div>
                </div>
              )}

              {/* Charts */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
                {/* Grade Distribution Pie Chart */}
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h3 className="text-lg font-semibold mb-4">Grade Distribution</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie
                        data={pieData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name} (${(percent * 100).toFixed(0)}%)`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {pieData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                {/* Score Range Distribution */}
                <div className="bg-white rounded-lg shadow-md p-6">
                  <h3 className="text-lg font-semibold mb-4">Score Distribution</h3>
                  <ResponsiveContainer width="100%" height={300}>
                    <BarChart data={scoreRanges}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="range" />
                      <YAxis />
                      <Tooltip />
                      <Bar dataKey="count" fill="#8884d8" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Results Table */}
              <div className="bg-white rounded-lg shadow-md overflow-hidden">
                <div className="px-6 py-4 border-b border-gray-200">
                  <h3 className="text-lg font-semibold">Student Results</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-gray-200">
                    <thead className="bg-gray-50">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student Code</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Student Name</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Score</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Percentage</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Grade</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {loading ? (
                        <tr>
                          <td colSpan="7" className="px-6 py-4 text-center">
                            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blackblue mx-auto"></div>
                          </td>
                        </tr>
                      ) : results.length === 0 ? (
                        <tr>
                          <td colSpan="7" className="px-6 py-4 text-center text-gray-500">
                            No results available
                          </td>
                        </tr>
                      ) : (
                        results.map((result) => (
                          <tr key={result.id} className="hover:bg-gray-50">
                            <td className="px-6 py-4 whitespace-nowrap font-medium">{result.student_code}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{result.student_name}</td>
                            <td className="px-6 py-4 whitespace-nowrap">{result.score}/{selectedExam.total_marks}</td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <div className="flex items-center">
                                <span className="font-semibold">{result.percentage.toFixed(1)}%</span>
                                <div className="ml-2 w-16 bg-gray-200 rounded-full h-2">
                                  <div
                                    className="bg-blue-600 rounded-full h-2 transition-all"
                                    style={{ width: `${result.percentage}%` }}
                                  ></div>
                                </div>
                              </div>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`font-bold ${getGradeColor(result.grade)}`}>
                                {result.grade}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <span className={`px-2 py-1 text-xs rounded-full ${
                                result.percentage >= selectedExam.passing_marks
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-red-100 text-red-800'
                              }`}>
                                {result.percentage >= selectedExam.passing_marks ? 'Passed' : 'Failed'}
                              </span>
                            </td>
                            <td className="px-6 py-4 whitespace-nowrap">
                              <button
                                onClick={() => viewStudentResult(result)}
                                className="text-blue-600 hover:text-blue-900"
                              >
                                <EyeIcon className="h-5 w-5" />
                              </button>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Student Result Details Modal */}
      {showResultsModal && selectedResult && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold text-blackblue">Student Result Details</h3>
              <button
                onClick={() => setShowResultsModal(false)}
                className="text-gray-600 hover:text-gray-900 text-2xl"
              >
                &times;
              </button>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Student Name</p>
                  <p className="font-semibold">{selectedResult.student_name}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Student Code</p>
                  <p className="font-semibold">{selectedResult.student_code}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Score</p>
                  <p className="font-semibold">{selectedResult.score} / {selectedExam?.total_marks}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Percentage</p>
                  <p className="font-semibold">{selectedResult.percentage.toFixed(1)}%</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Grade</p>
                  <p className={`font-semibold ${getGradeColor(selectedResult.grade)}`}>
                    {selectedResult.grade}
                  </p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Completed At</p>
                  <p className="font-semibold">{new Date(selectedResult.completed_at).toLocaleString()}</p>
                </div>
              </div>

              <div className="bg-blue-50 p-4 rounded">
                <h4 className="font-semibold mb-2">Performance Analysis</h4>
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Performance Level:</span>
                    <span className="font-semibold">
                      {selectedResult.percentage >= 80 ? 'Excellent' :
                       selectedResult.percentage >= 70 ? 'Very Good' :
                       selectedResult.percentage >= 60 ? 'Good' :
                       selectedResult.percentage >= 50 ? 'Satisfactory' : 'Needs Improvement'}
                    </span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 rounded-full h-2 transition-all"
                      style={{ width: `${selectedResult.percentage}%` }}
                    ></div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={() => setShowResultsModal(false)}
                className="px-4 py-2 bg-blackblue text-white rounded-lg hover:bg-opacity-90"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Trophy Icon component
const TrophyIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
  </svg>
);

// CheckCircle Icon component
const CheckCircleIcon = ({ className }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

export default ResultsManagement;