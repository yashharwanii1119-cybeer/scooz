import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Briefcase, ArrowRight, Lock, Mail } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5EFE6] flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md">
        {/* Brand */}
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-[#6D4C41] to-[#D97706] flex items-center justify-center mx-auto mb-4 shadow-xl shadow-[#2C1A12]/20">
            <Briefcase className="text-white" size={32} />
          </div>
          <h1 className="text-2xl font-black text-[#2C1A12] tracking-tight">FootFlow</h1>
          <p className="text-sm text-stone-600 mt-1">Internal Business Management System</p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-3xl shadow-xl shadow-[#3E2723]/10 border border-[#E6DDD0] p-6 md:p-8">
          <h2 className="text-lg font-bold text-[#2C1A12] mb-1">Sign in to your account</h2>
          <p className="text-xs text-stone-500 mb-6">
            Enter your authorized workspace credentials
          </p>

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-[#FDF2F0] border border-[#F2CFC9] text-[#B84A39] text-xs font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">
                Email / Login ID
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-3 text-stone-400" size={17} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder="name@footflow.in"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D6C7B2] text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#8D5B4C] focus:border-[#8D5B4C] transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1">Password</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-3 text-stone-400" size={17} />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder="••••••••"
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#D6C7B2] text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#8D5B4C] focus:border-[#8D5B4C] transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#3E2723] hover:bg-[#5D4037] text-white text-sm font-bold shadow-lg shadow-[#2C1A12]/20 flex items-center justify-center gap-2 transition-all disabled:opacity-50 mt-2"
            >
              {loading ? 'Authenticating...' : 'Sign In'}
              <ArrowRight size={16} />
            </button>
          </form>
        </div>

        <p className="text-center text-xs text-stone-500 mt-6">
          FootFlow — Streamlined Internal Business Management
        </p>
      </div>
    </div>
  );
};
