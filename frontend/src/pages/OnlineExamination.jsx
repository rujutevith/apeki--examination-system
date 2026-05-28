import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import toast from 'react-hot-toast';
import { ClockIcon, CheckCircleIcon, ExclamationCircleIcon, ArrowLeftIcon, ArrowRightIcon } from '@heroicons/react/24/outline';

const OnlineExamination = () => {
  const { token, user } = useAuth();
  const [exams, setExams] = useState([]);
  const [selectedExam, setSelectedExam] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState({});
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [timeLeft, setTimeLeft] = useState(null);
  const [examStarted, setExamStarted] = useState(false);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchAvailableExams();
  }, []);

  // Timer effect
  useEffect(() => {
    if (examStarted && timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            handleAutoSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [examStarted, timeLeft]);

  const fetchAvailableExams = async () => {
    setLoading(true);
    try {
      const response = await axios.get('http://localhost:5000/api/examinations', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        // Filter only ongoing and upcoming exams for students
        const availableExams = response.data.data.filter(
          exam => exam.status === 'ongoing' || exam.status === 'upcoming'
        );
        setExams(availableExams);
      }
    } catch (error) {
      toast.error('Failed to fetch examinations');
    } finally {
      setLoading(false);
    }
  };

  const startExam = async (exam) => {
    try {
      setLoading(true);
      // Fetch questions for the exam
      const response = await axios.get(`http://localhost:5000/api/examinations/${exam.id}/questions`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (response.data.success) {
        setQuestions(response.data.data);
        setSelectedExam(exam);
        setTimeLeft(exam.duration_minutes * 60);
        setExamStarted(true);
        setAnswers({});
        setCurrentQuestion(0);
        toast.success(`Exam started! You have ${exam.duration_minutes} minutes.`);
      }
    } catch (error) {
      if (error.response?.status === 403) {
        toast.error(error.response.data.message);
      } else {
        toast.error('Failed to start exam');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = (questionId, answer) => {
    setAnswers(prev => ({
      ...prev,
      [questionId]: answer
    }));
  };

  const handleNext = () => {
    if (currentQuestion < questions.length - 1) {
      setCurrentQuestion(prev => prev + 1);
    }
  };

  const handlePrevious = () => {
    if (currentQuestion > 0) {
      setCurrentQuestion(prev => prev - 1);
    }
  };

  const handleSubmitExam = async () => {
    // Check if all questions are answered
    const unanswered = questions.filter(q => !answers[q.id]).length;
    if (unanswered > 0) {
      const confirmSubmit = window.confirm(
        `You have ${unanswered} unanswered question(s). Are you sure you want to submit?`
      );
      if (!confirmSubmit) return;
    }

    setSubmitting(true);
    try {
      const formattedAnswers = Object.entries(answers).map(([questionId, selected_answer]) => ({
        question_id: parseInt(questionId),
        selected_answer
      }));

      const response = await axios.post(
        `http://localhost:5000/api/examinations/${selectedExam.id}/submit`,
        { answers: formattedAnswers },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        setResult(response.data.data);
        setExamSubmitted(true);
        toast.success('Exam submitted successfully!');
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to submit exam');
    } finally {
      setSubmitting(false);
    }
  };

  const handleAutoSubmit = async () => {
    toast.error('Time is up! Submitting your exam...');
    await handleSubmitExam();
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const getTimeColor = () => {
    if (timeLeft < 300) return 'text-red-600';
    if (timeLeft < 600) return 'text-yellow-600';
    return 'text-green-600';
  };

  if (!examStarted && !examSubmitted) {
    // Exam Selection Screen
    return (
      <div className="flex h-screen bg-gray-100">
        <Sidebar />
        <div className="flex-1 overflow-auto">
          <div className="p-8">
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-blackblue">Online Examination</h1>
              <p className="text-gray-600 mt-2">Select an exam to begin</p>
            </div>

            {/* Available Exams Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {loading ? (
                <div className="col-span-3 text-center py-12">
                  <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blackblue mx-auto"></div>
                </div>
              ) : exams.length === 0 ? (
                <div className="col-span-3 text-center py-12 bg-white rounded-lg">
                  <ExclamationCircleIcon className="h-16 w-16 text-gray-400 mx-auto mb-4" />
                  <p className="text-gray-500">No available examinations at the moment.</p>
                </div>
              ) : (
                exams.map((exam) => (
                  <div key={exam.id} className="bg-white rounded-lg shadow-md hover:shadow-lg transition-shadow duration-300">
                    <div className="p-6">
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <h3 className="text-lg font-semibold text-blackblue">{exam.exam_name}</h3>
                          <p className="text-sm text-gray-500">{exam.course_name}</p>
                        </div>
                        <span className={`px-2 py-1 text-xs rounded-full ${
                          exam.status === 'ongoing' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                        }`}>
                          {exam.status === 'ongoing' ? 'Available Now' : 'Upcoming'}
                        </span>
                      </div>
                      <div className="space-y-2 mb-4">
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Duration:</span>
                          <span className="font-semibold">{exam.duration_minutes} minutes</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Total Marks:</span>
                          <span className="font-semibold">{exam.total_marks}</span>
                        </div>
                        <div className="flex justify-between text-sm">
                          <span className="text-gray-500">Passing Marks:</span>
                          <span className="font-semibold">{exam.passing_marks}</span>
                        </div>
                        {exam.status === 'upcoming' && (
                          <div className="flex justify-between text-sm">
                            <span className="text-gray-500">Date:</span>
                            <span className="font-semibold">{new Date(exam.exam_date).toLocaleDateString()}</span>
                          </div>
                        )}
                      </div>
                      <button
                        onClick={() => startExam(exam)}
                        disabled={exam.status !== 'ongoing'}
                        className={`w-full py-2 rounded-lg transition duration-200 ${
                          exam.status === 'ongoing'
                            ? 'bg-blackblue text-white hover:bg-opacity-90'
                            : 'bg-gray-300 text-gray-500 cursor-not-allowed'
                        }`}
                      >
                        {exam.status === 'ongoing' ? 'Start Exam' : 'Not Available Yet'}
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (examSubmitted && result) {
    // Results Screen
    return (
      <div className="flex h-screen bg-gray-100">
        <Sidebar />
        <div className="flex-1 overflow-auto">
          <div className="p-8">
            <div className="max-w-2xl mx-auto">
              <div className="bg-white rounded-lg shadow-md p-8 text-center">
                <CheckCircleIcon className="h-20 w-20 text-green-500 mx-auto mb-4" />
                <h1 className="text-2xl font-bold text-blackblue mb-2">Exam Submitted Successfully!</h1>
                <p className="text-gray-600 mb-6">Thank you for completing the examination.</p>

                <div className="bg-gray-50 rounded-lg p-6 mb-6">
                  <h2 className="text-xl font-semibold mb-4">Your Results</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center">
                      <p className="text-gray-500 text-sm">Your Score</p>
                      <p className="text-3xl font-bold text-blackblue">
                        {result.score} / {result.total_marks}
                      </p>
                    </div>
                    <div className="text-center">
                      <p className="text-gray-500 text-sm">Percentage</p>
                      <p className="text-3xl font-bold text-blackblue">{result.percentage}%</p>
                    </div>
                    <div className="text-center">
                      <p className="text-gray-500 text-sm">Grade</p>
                      <p className="text-3xl font-bold text-blackblue">{result.grade}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-gray-500 text-sm">Status</p>
                      <p className={`text-3xl font-bold ${result.passed ? 'text-green-600' : 'text-red-600'}`}>
                        {result.passed ? 'PASSED' : 'FAILED'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-lg p-4 mb-6">
                  <h3 className="font-semibold mb-2">Performance Summary</h3>
                  <p className="text-sm text-gray-600">
                    Correct Answers: {result.correct_answers} out of {result.total_questions} questions
                  </p>
                  <div className="mt-3 w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-green-600 rounded-full h-2 transition-all duration-500"
                      style={{ width: `${result.percentage}%` }}
                    ></div>
                  </div>
                </div>

                <button
                  onClick={() => {
                    setExamStarted(false);
                    setExamSubmitted(false);
                    setSelectedExam(null);
                    setQuestions([]);
                    setAnswers({});
                    setResult(null);
                    fetchAvailableExams();
                  }}
                  className="bg-blackblue text-white px-6 py-2 rounded-lg hover:bg-opacity-90"
                >
                  Back to Examinations
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Exam Interface
  const currentQ = questions[currentQuestion];
  const progress = ((currentQuestion + 1) / questions.length) * 100;
  const answeredCount = Object.keys(answers).length;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <div className="bg-blackblue text-white sticky top-0 z-10 shadow-lg">
        <div className="container mx-auto px-4 py-3">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-xl font-bold">{selectedExam?.exam_name}</h1>
              <p className="text-sm opacity-75">{selectedExam?.course_name}</p>
            </div>
            <div className="text-right">
              <div className="flex items-center space-x-2">
                <ClockIcon className="h-5 w-5" />
                <span className={`text-2xl font-bold ${getTimeColor()}`}>
                  {formatTime(timeLeft)}
                </span>
              </div>
              <p className="text-xs opacity-75 mt-1">
                Question {currentQuestion + 1} of {questions.length}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-gray-200 h-1">
        <div
          className="bg-blue-600 h-1 transition-all duration-300"
          style={{ width: `${progress}%` }}
        ></div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Question Area */}
          <div className="lg:col-span-3">
            <div className="bg-white rounded-lg shadow-md p-6">
              <div className="mb-4">
                <span className="text-sm text-gray-500">Question {currentQuestion + 1}</span>
                <h2 className="text-xl font-semibold mt-2">{currentQ?.question_text}</h2>
              </div>

              <div className="space-y-3 mt-6">
                {['A', 'B', 'C', 'D'].map((option) => (
                  <label
                    key={option}
                    className={`flex items-center p-4 border rounded-lg cursor-pointer transition duration-200 ${
                      answers[currentQ?.id] === option
                        ? 'border-blackblue bg-blackblue bg-opacity-5'
                        : 'border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                    }`}
                  >
                    <input
                      type="radio"
                      name={`question-${currentQ?.id}`}
                      value={option}
                      checked={answers[currentQ?.id] === option}
                      onChange={() => handleAnswer(currentQ?.id, option)}
                      className="h-4 w-4 text-blackblue focus:ring-blackblue"
                    />
                    <span className="ml-3 font-medium">{option}.</span>
                    <span className="ml-2">{currentQ?.[`option_${option.toLowerCase()}`]}</span>
                  </label>
                ))}
              </div>

              <div className="flex justify-between mt-8">
                <button
                  onClick={handlePrevious}
                  disabled={currentQuestion === 0}
                  className={`flex items-center px-4 py-2 rounded-lg transition duration-200 ${
                    currentQuestion === 0
                      ? 'bg-gray-200 text-gray-400 cursor-not-allowed'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  <ArrowLeftIcon className="h-4 w-4 mr-2" />
                  Previous
                </button>
                {currentQuestion === questions.length - 1 ? (
                  <button
                    onClick={handleSubmitExam}
                    disabled={submitting}
                    className="bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 transition duration-200 disabled:opacity-50"
                  >
                    {submitting ? 'Submitting...' : 'Submit Exam'}
                  </button>
                ) : (
                  <button
                    onClick={handleNext}
                    className="flex items-center px-4 py-2 bg-blackblue text-white rounded-lg hover:bg-opacity-90 transition duration-200"
                  >
                    Next
                    <ArrowRightIcon className="h-4 w-4 ml-2" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Sidebar - Question Palette */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-md p-4 sticky top-24">
              <div className="mb-4">
                <h3 className="font-semibold mb-2">Question Palette</h3>
                <div className="flex justify-between text-sm text-gray-600">
                  <span>Answered: {answeredCount}</span>
                  <span>Unanswered: {questions.length - answeredCount}</span>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {questions.map((q, idx) => (
                  <button
                    key={q.id}
                    onClick={() => setCurrentQuestion(idx)}
                    className={`h-10 w-10 rounded-lg font-semibold transition duration-200 ${
                      currentQuestion === idx
                        ? 'bg-blackblue text-white'
                        : answers[q.id]
                        ? 'bg-green-100 text-green-800 hover:bg-green-200'
                        : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>

              <div className="mt-4 pt-4 border-t">
                <div className="flex items-center justify-between text-xs">
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-green-100 rounded mr-1"></div>
                    <span>Answered</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-gray-100 rounded mr-1"></div>
                    <span>Unanswered</span>
                  </div>
                  <div className="flex items-center">
                    <div className="w-3 h-3 bg-blackblue rounded mr-1"></div>
                    <span>Current</span>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t">
                <div className="text-sm text-gray-600">
                  <p className="font-semibold">Instructions:</p>
                  <ul className="list-disc list-inside text-xs mt-2 space-y-1">
                    <li>Each question carries {currentQ?.marks} mark(s)</li>
                    <li>No negative marking</li>
                    <li>Select one option per question</li>
                    <li>You can review and change answers</li>
                    <li>Submit only when you're finished</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default OnlineExamination;