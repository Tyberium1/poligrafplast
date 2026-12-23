import React, { useState } from 'react';
import { Send, CheckCircle2 } from 'lucide-react';
import { BrandWatermark } from './BrandLogo';
import { useSiteCopy } from '../hooks/useContent';
import { api } from '../api';
import type { Lang, SiteSettings } from '../types';

export const UrgentQuoteBanner: React.FC<{ lang: Lang; settings: SiteSettings }> = ({
  lang,
  settings,
}) => {
  const t = useSiteCopy(lang, settings).urgent;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+380 ');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.submitLead({ type: 'urgent', name, phone, message });
      setSent(true);
      setName('');
      setPhone('+380 ');
      setMessage('');
    } catch (err: any) {
      setError(err.message || 'Помилка відправки');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="bg-white py-16 lg:py-24">
      <div className="max-w-[1440px] mx-auto px-6 md:px-14 lg:px-20">
        <div className="relative bg-[#0D141C] text-white p-8 sm:p-12 lg:p-16 overflow-hidden border border-white/10">
          <BrandWatermark dark className="absolute -right-10 -top-10 w-72 h-72 opacity-60" />

          <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <h2 className="heading-display text-3xl sm:text-4xl uppercase">
                <span className="font-bold">{t.titleBold}</span>{' '}
                <span className="font-light text-[#3FDBFD]">{t.titleLight}</span>
              </h2>
              <p className="mt-4 text-white/75 text-sm sm:text-base leading-relaxed max-w-xl">
                {t.subtitle}
              </p>
            </div>

            <div className="lg:col-span-6">
              {sent ? (
                <div className="p-6 bg-[#132230] border border-[#00B8D9]/50 flex items-center gap-4">
                  <CheckCircle2 className="w-8 h-8 text-[#3FDBFD] shrink-0" />
                  <p className="text-sm sm:text-base text-white">{t.success}</p>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <input
                      type="text"
                      required
                      placeholder={t.namePh}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-transparent border-b border-white/30 focus:border-[#00B8D9] py-3 text-sm text-white placeholder:text-white/40 focus:outline-none"
                    />
                    <input
                      type="tel"
                      required
                      placeholder={t.phonePh}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full bg-transparent border-b border-white/30 focus:border-[#00B8D9] py-3 text-sm font-mono text-white placeholder:text-white/40 focus:outline-none"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder={t.commentPh}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full bg-transparent border-b border-white/30 focus:border-[#00B8D9] py-3 text-sm text-white placeholder:text-white/40 focus:outline-none"
                  />
                  {error && <p className="text-xs text-red-400">{error}</p>}
                  <button
                    type="submit"
                    disabled={loading}
                    className="pp-luxury-btn inline-flex items-center gap-2.5 px-8 py-4 font-bold text-xs uppercase tracking-[0.16em] cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                    <span>{loading ? '...' : t.submit}</span>
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
