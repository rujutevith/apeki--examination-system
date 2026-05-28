import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import toast from 'react-hot-toast';
import { PlusIcon, PencilIcon, TrashIcon, EyeIcon, BookOpenIcon } from '@heroicons/react/24/outline';

const CourseManagement = () => {
  const { token, user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [showModal, setShowModal] = useState(false);
  const [showViewModal, setShowViewModal] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [selectedCourse, setSelectedCourse] = useState(null);
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    course_code: '',
    course_name: '',
    description: '',
    credits: 3,
    teacher_id: ''
  });

  useEffect(() => {
    fetchCourses();
    if (user?.role === 'admin') {
      fetchTeachers();
    }
  }, []);

  const fetchCourses = async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:5000/api/courses', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setCourses(response.data.data);
      }
    } catch (error) {
      toast.error('Failed to fetch courses');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchTeachers = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/teachers', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setTeachers(response.data.data);
      }
    } catch (error) {
      console.error('Failed to fetch teachers:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (editingCourse) {
        await axios.put(`http://localhost:5000/api/courses/${editingCourse.id}`, formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Course updated successfully');
      } else {
        await axios.post('http://localhost:5000/api/courses', formData, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Course added successfully');
      }
      fetchCourses();
      setShowModal(false);
      resetForm();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Operation failed');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm('Are you sure you want to delete this course? This will also remove all associated examinations.')) {
      setLoading(true);
      try {
        await axios.delete(`http://localhost:5000/api/courses/${id}`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        toast.success('Course deleted successfully');
        fetchCourses();
      } catch (error) {
        toast.error(error.response?.data?.message || 'Failed to delete course');
      } finally {
        setLoading(false);
      }
    }
  };

  const handleView = async (course) => {
    setSelectedCourse(course);
    setShowViewModal(true);
  };

  const resetForm = () => {
    setFormData({
      course_code: '',
      course_name: '',
      description: '',
      credits: 3,
      teacher_id: ''
    });
    setEditingCourse(null);
  };

  const handleEdit = (course) => {
    setEditingCourse(course);
    setFormData({
      course_code: course.course_code,
      course_name: course.course_name,
      description: course.description || '',
      credits: course.credits,
      teacher_id: course.teacher_id || ''
    });
    setShowModal(true);
  };

  const getTeacherName = (course) => {
    if (course.teacher_name) return course.teacher_name;
    if (course.teacher_id) return `Teacher ID: ${course.teacher_id}`;
    return 'Not Assigned';
  };

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar />
      <div className="flex-1 overflow-auto">
        <div className="p-8">
          <div className="flex justify-between items-center mb-6">
            <div>
              <h1 className="text-3xl font-bold text-blackblue">Course Management</h1>
              <p className="text-gray-600 mt-2">Manage all courses and their assignments</p>
            </div>
            {user?.role === 'admin' && (
              <button
                onClick={() => setShowModal(true)}
                className="bg-blackblue text-white px-4 py-2 rounded-lg flex items-center space-x-2 hover:bg-opacity-90 transition duration-200"
              >
                <PlusIcon className="h-5 w-5" />
                <span>Add Course</span>
              </button>
            )}
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-gray-500 text-sm">Total Courses</p>
              <p className="text-3xl font-bold mt-2">{courses.length}</p>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-gray-500 text-sm">Active Courses</p>
              <p className="text-3xl font-bold mt-2 text-green-600">
                {courses.filter(c => c.status === 'active').length}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-gray-500 text-sm">Total Credits</p>
              <p className="text-3xl font-bold mt-2 text-blue-600">
                {courses.reduce((sum, c) => sum + (c.credits || 0), 0)}
              </p>
            </div>
            <div className="bg-white rounded-lg shadow-md p-6">
              <p className="text-gray-500 text-sm">Teachers Assigned</p>
              <p className="text-3xl font-bold mt-2 text-purple-600">
                {new Set(courses.filter(c => c.teacher_id).map(c => c.teacher_id)).size}
              </p>
            </div>
          </div>

          {/* Courses Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {loading && courses.length === 0 ? (
              <div className="col-span-3 text-center py-12">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blackblue mx-auto"></div>
              </div>
            ) : courses.length === 0 ? (
              <div className="col-span-3 text-center py-12 bg-white rounded-lg">
                <BookOpenIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                <p className="text-gray-500">No courses found. Click "Add Course" to create one.</p>
              </div>
            ) : (
              courses.map((course) => (
                <div key={course.id} className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300">
                  <div className="p-6">
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h3 className="text-lg font-semibold text-blackblue">{course.course_name}</h3>
                        <p className="text-sm text-gray-500">{course.course_code}</p>
                      </div>
                      <span className={`px-2 py-1 text-xs rounded-full ${
                        course.status === 'active' 
                          ? 'bg-green-100 text-green-800' 
                          : 'bg-red-100 text-red-800'
                      }`}>
                        {course.status || 'active'}
                      </span>
                    </div>
                    <p className="text-gray-600 text-sm mb-4 line-clamp-2">
                      {course.description || 'No description provided.'}
                    </p>
                    <div className="space-y-2 mb-4">
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">Credits:</span>
                        <span className="font-semibold">{course.credits || 3}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">Teacher:</span>
                        <span className="font-semibold">{getTeacherName(course)}</span>
                      </div>
                      <div className="flex justify-between text-sm">
                        <span className="text-gray-500">Examinations:</span>
                        <span className="font-semibold text-blue-600">{course.exams_count || 0}</span>
                      </div>
                    </div>
                    <div className="flex justify-end space-x-2 pt-3 border-t">
                      <button
                        onClick={() => handleView(course)}
                        className="text-blue-600 hover:text-blue-900 p-1"
                        title="View Details"
                      >
                        <EyeIcon className="h-5 w-5" />
                      </button>
                      {user?.role === 'admin' && (
                        <>
                          <button
                            onClick={() => handleEdit(course)}
                            className="text-green-600 hover:text-green-900 p-1"
                            title="Edit"
                          >
                            <PencilIcon className="h-5 w-5" />
                          </button>
                          <button
                            onClick={() => handleDelete(course.id)}
                            className="text-red-600 hover:text-red-900 p-1"
                            title="Delete"
                          >
                            <TrashIcon className="h-5 w-5" />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold text-blackblue">
                {editingCourse ? 'Edit Course' : 'Add New Course'}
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
                  <label className="block text-sm font-medium text-gray-700 mb-1">Course Code *</label>
                  <input 
                    type="text" 
                    value={formData.course_code} 
                    onChange={(e) => setFormData({...formData, course_code: e.target.value.toUpperCase()})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    placeholder="e.g., CS101"
                    required 
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Course Name *</label>
                  <input 
                    type="text" 
                    value={formData.course_name} 
                    onChange={(e) => setFormData({...formData, course_name: e.target.value})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    placeholder="e.g., Introduction to Programming"
                    required 
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
                  <textarea 
                    value={formData.description} 
                    onChange={(e) => setFormData({...formData, description: e.target.value})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                    rows="3"
                    placeholder="Course description and objectives"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Credits</label>
                  <select 
                    value={formData.credits} 
                    onChange={(e) => setFormData({...formData, credits: parseInt(e.target.value)})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                  >
                    <option value="1">1 Credit</option>
                    <option value="2">2 Credits</option>
                    <option value="3">3 Credits</option>
                    <option value="4">4 Credits</option>
                    <option value="5">5 Credits</option>
                    <option value="6">6 Credits</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Assign Teacher</label>
                  <select 
                    value={formData.teacher_id} 
                    onChange={(e) => setFormData({...formData, teacher_id: e.target.value})} 
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                  >
                    <option value="">Select Teacher (Optional)</option>
                    {teachers.map(teacher => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.full_name} ({teacher.teacher_code})
                      </option>
                    ))}
                  </select>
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
                  {loading ? 'Processing...' : (editingCourse ? 'Update' : 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* View Course Modal */}
      {showViewModal && selectedCourse && (
        <div className="fixed inset-0 bg-gray-600 bg-opacity-50 overflow-y-auto h-full w-full z-50">
          <div className="relative top-20 mx-auto p-5 border w-full max-w-2xl shadow-lg rounded-md bg-white">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-xl font-semibold text-blackblue">Course Details</h3>
              <button 
                onClick={() => setShowViewModal(false)} 
                className="text-gray-600 hover:text-gray-900 text-2xl"
              >
                &times;
              </button>
            </div>
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Course Code</p>
                  <p className="font-semibold">{selectedCourse.course_code}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Course Name</p>
                  <p className="font-semibold">{selectedCourse.course_name}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Credits</p>
                  <p className="font-semibold">{selectedCourse.credits || 3}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded">
                  <p className="text-xs text-gray-500">Teacher</p>
                  <p className="font-semibold">{getTeacherName(selectedCourse)}</p>
                </div>
                <div className="bg-gray-50 p-3 rounded md:col-span-2">
                  <p className="text-xs text-gray-500">Description</p>
                  <p className="font-semibold">{selectedCourse.description || 'No description provided.'}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CourseManagement;