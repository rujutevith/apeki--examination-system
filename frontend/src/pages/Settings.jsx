import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { useAuth } from '../contexts/AuthContext.jsx';
import Sidebar from '../components/Sidebar.jsx';
import ProfileDropdown from '../components/ProfileDropdown.jsx';
import toast from 'react-hot-toast';

const Settings = () => {
  const { token, user } = useAuth();
  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);
  const [profileData, setProfileData] = useState({
    full_name: '',
    email: '',
    phone: '',
    current_password: '',
    new_password: '',
    confirm_password: ''
  });

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await axios.get('http://localhost:5000/api/auth/profile', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setProfileData({
          ...profileData,
          full_name: response.data.data.full_name || user?.full_name,
          email: response.data.data.email || user?.email,
          phone: response.data.data.phone || ''
        });
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  };

  const handleProfileUpdate = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await axios.put('http://localhost:5000/api/auth/profile', 
        { full_name: profileData.full_name, phone: profileData.phone },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success('Profile updated successfully');
        // Update local user data
        const updatedUser = { ...user, full_name: profileData.full_name };
        localStorage.setItem('user', JSON.stringify(updatedUser));
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to update profile');
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    if (profileData.new_password !== profileData.confirm_password) {
      toast.error('New passwords do not match');
      return;
    }
    if (profileData.new_password.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    
    setLoading(true);
    try {
      const response = await axios.post('http://localhost:5000/api/auth/change-password',
        { current_password: profileData.current_password, new_password: profileData.new_password },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      if (response.data.success) {
        toast.success('Password changed successfully');
        setProfileData({
          ...profileData,
          current_password: '',
          new_password: '',
          confirm_password: ''
        });
      }
    } catch (error) {
      toast.error(error.response?.data?.message || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'profile', name: 'Profile Settings', icon: '👤' },
    { id: 'password', name: 'Change Password', icon: '🔒' },
    { id: 'preferences', name: 'Preferences', icon: '⚙️' },
    { id: 'contract', name: 'Contract & Terms', icon: '📄' }
  ];

  return (
    <div className="flex h-screen bg-gray-100">
      <Sidebar />
      <div className="flex-1 overflow-auto">
        {/* Top Navigation Bar */}
        <div className="bg-white shadow-sm sticky top-0 z-10">
          <div className="flex justify-between items-center px-8 py-4">
            <div>
              <h1 className="text-2xl font-bold text-blackblue">Settings</h1>
              <p className="text-sm text-gray-500">Manage your account settings and preferences</p>
            </div>
            <ProfileDropdown />
          </div>
        </div>

        <div className="p-8">
          <div className="max-w-4xl mx-auto">
            {/* Tabs */}
            <div className="border-b border-gray-200 mb-6">
              <nav className="flex space-x-8">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`py-2 px-1 border-b-2 font-medium text-sm transition duration-200 ${
                      activeTab === tab.id
                        ? 'border-blackblue text-blackblue'
                        : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                    }`}
                  >
                    <span className="mr-2">{tab.icon}</span>
                    {tab.name}
                  </button>
                ))}
              </nav>
            </div>

            {/* Profile Settings Tab */}
            {activeTab === 'profile' && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-6">Profile Information</h2>
                <form onSubmit={handleProfileUpdate} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Full Name
                      </label>
                      <input
                        type="text"
                        value={profileData.full_name}
                        onChange={(e) => setProfileData({...profileData, full_name: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Email Address
                      </label>
                      <input
                        type="email"
                        value={profileData.email}
                        disabled
                        className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 cursor-not-allowed"
                      />
                      <p className="text-xs text-gray-500 mt-1">Email cannot be changed</p>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={profileData.phone}
                        onChange={(e) => setProfileData({...profileData, phone: e.target.value})}
                        className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                        placeholder="+250 788 123 456"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Role
                      </label>
                      <input
                        type="text"
                        value={user?.role || 'Student'}
                        disabled
                        className="w-full px-3 py-2 border border-gray-300 rounded-md bg-gray-50 capitalize cursor-not-allowed"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-6 py-2 bg-blackblue text-white rounded-lg hover:bg-opacity-90 transition duration-200 disabled:opacity-50"
                    >
                      {loading ? 'Saving...' : 'Save Changes'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Change Password Tab */}
            {activeTab === 'password' && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-6">Change Password</h2>
                <form onSubmit={handlePasswordChange} className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Current Password
                    </label>
                    <input
                      type="password"
                      value={profileData.current_password}
                      onChange={(e) => setProfileData({...profileData, current_password: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      New Password
                    </label>
                    <input
                      type="password"
                      value={profileData.new_password}
                      onChange={(e) => setProfileData({...profileData, new_password: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                      required
                    />
                    <p className="text-xs text-gray-500 mt-1">Minimum 6 characters</p>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      value={profileData.confirm_password}
                      onChange={(e) => setProfileData({...profileData, confirm_password: e.target.value})}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue"
                      required
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-6 py-2 bg-blackblue text-white rounded-lg hover:bg-opacity-90 transition duration-200 disabled:opacity-50"
                    >
                      {loading ? 'Changing...' : 'Change Password'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* Preferences Tab */}
            {activeTab === 'preferences' && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-6">Preferences</h2>
                <div className="space-y-6">
                  <div className="border-b pb-4">
                    <h3 className="font-medium mb-3">Notifications</h3>
                    <div className="space-y-3">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-sm text-gray-700">Email notifications for exam reminders</span>
                        <div className="relative">
                          <input type="checkbox" className="sr-only peer" defaultChecked />
                          <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blackblue"></div>
                        </div>
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-sm text-gray-700">Email notifications for results</span>
                        <div className="relative">
                          <input type="checkbox" className="sr-only peer" defaultChecked />
                          <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blackblue"></div>
                        </div>
                      </label>
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-sm text-gray-700">System announcements</span>
                        <div className="relative">
                          <input type="checkbox" className="sr-only peer" defaultChecked />
                          <div className="w-11 h-6 bg-gray-200 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blackblue"></div>
                        </div>
                      </label>
                    </div>
                  </div>
                  <div className="border-b pb-4">
                    <h3 className="font-medium mb-3">Language & Region</h3>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-sm text-gray-700 mb-1">Language</label>
                        <select className="w-full md:w-64 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue">
                          <option>English</option>
                          <option>Kinyarwanda</option>
                          <option>French</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm text-gray-700 mb-1">Time Zone</label>
                        <select className="w-full md:w-64 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blackblue">
                          <option>Africa/Kigali (GMT+2)</option>
                          <option>UTC</option>
                        </select>
                      </div>
                    </div>
                  </div>
                  <div>
                    <button className="px-6 py-2 bg-blackblue text-white rounded-lg hover:bg-opacity-90 transition duration-200">
                      Save Preferences
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Contract & Terms Tab */}
            {activeTab === 'contract' && (
              <div className="bg-white rounded-lg shadow-md p-6">
                <h2 className="text-xl font-semibold mb-6">Contract & Terms of Service</h2>
                <div className="space-y-6">
                  {/* User Contract */}
                  <div className="border rounded-lg p-4">
                    <h3 className="font-semibold text-lg mb-3">User Agreement</h3>
                    <div className="prose prose-sm max-w-none text-gray-600 space-y-3">
                      <p>By using the APEKI TUMBA TSS Online Examination Management System, you agree to the following terms and conditions:</p>
                      <ul className="list-disc pl-5 space-y-2">
                        <li>You will not share your login credentials with任何人 else.</li>
                        <li>You will not attempt to cheat or gain unfair advantage during online examinations.</li>
                        <li>All examination results are final and binding.</li>
                        <li>The school reserves the right to investigate any suspected academic dishonesty.</li>
                        <li>Your personal data will be handled in accordance with our privacy policy.</li>
                      </ul>
                    </div>
                  </div>

                  {/* Privacy Policy */}
                  <div className="border rounded-lg p-4">
                    <h3 className="font-semibold text-lg mb-3">Privacy Policy</h3>
                    <div className="prose prose-sm max-w-none text-gray-600 space-y-3">
                      <p>We are committed to protecting your privacy. This privacy policy explains how we collect, use, and safeguard your information.</p>
                      <ul className="list-disc pl-5 space-y-2">
                        <li><strong>Information Collection:</strong> We collect personal information including name, email, and academic records.</li>
                        <li><strong>Data Usage:</strong> Your data is used solely for academic purposes and examination management.</li>
                        <li><strong>Data Security:</strong> We implement security measures to protect your information.</li>
                        <li><strong>Data Sharing:</strong> We do not share your personal information with third parties without consent.</li>
                        <li><strong>Data Retention:</strong> Your data is retained for as long as you are enrolled in the school.</li>
                      </ul>
                    </div>
                  </div>

                  {/* Accept Terms */}
                  <div className="bg-gray-50 rounded-lg p-4">
                    <label className="flex items-center space-x-3 cursor-pointer">
                      <input type="checkbox" className="h-4 w-4 text-blackblue focus:ring-blackblue" />
                      <span className="text-sm text-gray-700">
                        I have read and agree to the Terms of Service and Privacy Policy
                      </span>
                    </label>
                    <button className="mt-4 px-6 py-2 bg-blackblue text-white rounded-lg hover:bg-opacity-90 transition duration-200">
                      Accept Terms
                    </button>
                  </div>

                  {/* Contact Information */}
                  <div className="bg-blue-50 rounded-lg p-4">
                    <h3 className="font-semibold mb-2">Contact Information</h3>
                    <div className="space-y-1 text-sm text-gray-600">
                      <p><strong>APEKI TUMBA TSS</strong></p>
                      <p>Tumba Sector, Rwanda</p>
                      <p>Email: admin@apeki.edu.rw</p>
                      <p>Phone: +250 788 123 456</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;