import React, { useState } from 'react';
import { Lock, ArrowLeft, ShieldCheck } from 'lucide-react';
import { BrandLogo, BrandWatermark } from '../BrandLogo';
import { api } from '../../api';

interface AdminLoginProps {
  onSuccess: () => void;
  onBackToSite: () => void;
}

export const AdminLogin: React.FC<AdminLoginProps> = ({ onSuccess, onBackToSite }) => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.login(username, password);
      setPassword('');
      onSuccess();
    } catch (err: any) {
      setError(err.message || 'Помилка авторизації');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0D141C] text-white flex items-center justify-center p-6 relative overflow-hidden">
      <BrandWatermark dark className="absolute -right-24 -bottom-24 w-[420px] h-[420px] opacity-60" />

      <div className="relative z-10 w-full max-w-md bg-[#121C27] border border-white/15 p-8 sm:p-10 shadow-2xl">
        <button
          type="button"
          onClick={onBackToSite}
          className="inline-flex items-center gap-2 text-xs text-white/60 hover:text-[#3FDBFD] uppercase tracking-wider mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Повернутися на сайт</span>
        </button>

        <div className="mb-8">
          <BrandLogo size="md" subtitle="PROTECTED ADMIN AREA" />
        </div>

        <form onSubmit={handleSubmit} autoComplete="on" className="space-y-5">
          <div>
            <label
              htmlFor="admin-username"
              className="block text-xs font-bold uppercase tracking-wider text-white/70 mb-2"
            >
              Логін
            </label>
            <input
              id="admin-username"
              name="username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full h-12 px-4 bg-[#0D141C] border border-white/20 focus:border-[#00B8D9] text-white text-sm focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="admin-password"
              className="block text-xs font-bold uppercase tracking-wider text-white/70 mb-2"
            >
              Пароль
            </label>
            <input
              id="admin-password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full h-12 px-4 bg-[#0D141C] border border-white/20 focus:border-[#00B8D9] text-white text-sm focus:outline-none"
            />
          </div>

          {error && (
            <div className="p-3 bg-red-500/15 border border-red-500/40 text-xs text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full h-12 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] font-bold text-xs uppercase tracking-[0.16em] flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Lock className="w-4 h-4" />
            <span>{loading ? 'Перевірка...' : 'Увійти в адмін-панель'}</span>
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-white/10 flex items-center gap-2.5 text-[11px] text-white/50">
          <ShieldCheck className="w-4 h-4 text-[#3FDBFD] shrink-0" />
          <span>
            HttpOnly-сесія • scrypt-хешування • Захист від підбору пароля та аудит усіх входів
          </span>
        </div>
      </div>
    </div>
  );
};
