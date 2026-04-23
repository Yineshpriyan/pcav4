import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';
import { toast } from 'sonner';
import { motion } from 'motion/react';
import { Eye, EyeOff, Lock, User as UserIcon } from 'lucide-react';
import { User } from '../types';

export default function Login() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const isConfigMissing = !import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_ANON_KEY;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isConfigMissing) {
      toast.error('Supabase configuration is missing. Please check your environment variables.');
      return;
    }

    if (!username || !password) {
      toast.error('Please fill in all fields');
      return;
    }

    setLoading(true);
    try {
      // Add a timeout for the login request
      const loginPromise = supabase
        .from('user')
        .select('*')
        .eq('username', username)
        .eq('password', password)
        .single();

      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error('Request timed out after 10 seconds')), 10000)
      );

      const { data, error } = (await Promise.race([loginPromise, timeoutPromise])) as any;

      if (error) {
        if (error.code === 'PGRST116') {
          toast.error('Invalid username or password');
        } else {
          toast.error(`Database error: ${error.message}`);
          console.error('Supabase Error:', error);
        }
        return;
      }

      if (!data) {
        toast.error('Invalid username or password');
        return;
      }

      const userData = data as User;
      login(userData);
      toast.success(`Welcome back, ${userData.username}!`);
      
      if (userData.admin_type === 'super_admin') {
        navigate('/super-admin');
      } else {
        navigate('/admin');
      }
    } catch (err: any) {
      toast.error(err.message || 'An error occurred during login');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-10">
          <h1 className="text-5xl font-extrabold text-teal-700 tracking-tighter mb-2">PCA</h1>
          <p className="text-gray-500 font-medium">Student Inquiry & Token Management</p>
        </div>

        <div className="bg-white p-8 rounded-3xl shadow-xl shadow-teal-900/5 border border-gray-100">
          <h2 className="text-2xl font-bold text-gray-900 mb-8">Login View</h2>
          
          {isConfigMissing && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
              <p className="font-bold mb-1">⚠️ Configuration Required</p>
              <p>Please set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in your environment variables/secrets panel.</p>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="text-lg font-bold text-gray-800 ml-1">Username</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-teal-600 transition-colors">
                  <UserIcon size={20} />
                </div>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-12 pr-4 py-4 bg-white border-2 border-gray-900 rounded-full text-lg focus:outline-none focus:ring-4 focus:ring-teal-100 transition-all font-medium"
                  placeholder="Enter username"
                  required
                />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-lg font-bold text-gray-800 ml-1">Password</label>
              <div className="relative group">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none text-gray-400 group-focus-within:text-teal-600 transition-colors">
                  <Lock size={20} />
                </div>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-12 pr-14 py-4 bg-white border-2 border-gray-900 rounded-full text-lg focus:outline-none focus:ring-4 focus:ring-teal-100 transition-all font-medium"
                  placeholder="Enter password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-4 flex items-center text-teal-700 hover:text-teal-800"
                >
                  {showPassword ? <EyeOff size={24} /> : <Eye size={24} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-4 px-4 border border-transparent rounded-full shadow-sm text-xl font-bold text-white bg-teal-600 hover:bg-teal-700 focus:outline-none focus:ring-4 focus:ring-teal-100 disabled:opacity-70 disabled:cursor-not-allowed transition-all mt-8"
            >
              {loading ? (
                <div className="h-7 w-7 animate-spin rounded-full border-4 border-white border-t-transparent" />
              ) : (
                'Login'
              )}
            </button>
          </form>
        </div>
        
        <div className="mt-8 text-center text-gray-400 text-sm">
          &copy; 2026 Admin Panel - PCA System
        </div>
      </motion.div>
    </div>
  );
}
