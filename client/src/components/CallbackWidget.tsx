import React, { useState, useEffect } from 'react';
import { PhoneCall, X, CheckCircle2 } from 'lucide-react';
import { useSiteCopy } from '../hooks/useContent';
import { api } from '../api';
import type { Lang, SiteSettings } from '../types';

export const CallbackWidget: React.FC<{ lang: Lang; settings: SiteSettings }> = ({
  lang,
  settings,
}) => {
  const t = useSiteCopy(lang, settings).callback;
  const [open, setOpen] = useState(false);
  const [phone, setPhone] = useState('+380 ');
  const [calling, setCalling] = useState(false);
  const [countdown, setCountdown] = useState(30.0);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!calling) return;
    const interval = window.setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 0.1) {
          window.clearInterval(interval);
          return 0;
        }
        return Number((prev - 0.1).toFixed(1));
      });
    }, 100);
    return () => window.clearInterval(interval);
  }, [calling]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await api.submitLead({
        type: 'callback',
        name: 'Callback 30s',
        phone,
        message: lang === 'uk' ? 'Запит на зворотний дзвінок за 30 секунд' : 'Запрос на обратный звонок за 30 секунд',
      });
      setCalling(true);
      setDone(true);
    } catch (err: any) {
      setError(err.message || 'Введіть коректний номер');
    }
  };

  return (
    <div className="fixed bottom-6 left-6 z-50 no-print">
      {/* Floating Button with DNPA-inspired Tooltip */}
      <div className="relative group">
        <div className="hidden sm:block absolute left-16 top-1/2 -translate-y-1/2 whitespace-nowrap bg-[#0D141C] text-white text-xs px-3.5 py-2 border border-[#00B8D9]/50 shadow-lg opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          {t.tooltip}
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t.tooltip}
          className="callback-pulse relative w-14 h-14 rounded-full bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] shadow-xl shadow-[#00B8D9]/30 flex flex-col items-center justify-center transition-transform hover:scale-105 cursor-pointer"
        >
          <PhoneCall className="w-5 h-5" />
          <span className="text-[8px] font-bold tracking-wider uppercase mt-0.5">{t.btnText}</span>
        </button>
      </div>

      {/* 30-Second Countdown Callback Modal */}
      {open && (
        <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-[#0D141C] text-white border border-[#00B8D9]/40 max-w-md w-full p-8 relative shadow-2xl">
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                setCalling(false);
                setDone(false);
                setCountdown(30.0);
              }}
              className="absolute top-4 right-4 w-9 h-9 rounded-full border border-white/20 flex items-center justify-center text-white/70 hover:text-white hover:border-[#00B8D9] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center">
              <div className="font-mono text-4xl font-bold text-[#3FDBFD] mb-2">
                00:{countdown.toFixed(1).padStart(4, '0')}
              </div>
              <h3 className="text-xl font-bold uppercase mb-2">{t.title}</h3>
              <p className="text-sm text-white/70 mb-6">{t.subtitle}</p>

              {done ? (
                <div className="p-4 bg-[#142330] border border-[#00B8D9]/50 flex items-center gap-3 text-left">
                  <CheckCircle2 className="w-6 h-6 text-[#3FDBFD] shrink-0" />
                  <span className="text-sm text-white/90">{t.done}</span>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <input
                    type="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+38 (0__) ___-__-__"
                    className="w-full h-12 px-4 bg-[#14202C] border border-white/25 focus:border-[#00B8D9] font-mono text-center text-lg text-white focus:outline-none"
                  />
                  {error && <p className="text-xs text-red-400">{error}</p>}
                  <button
                    type="submit"
                    className="w-full py-3.5 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] font-bold text-xs uppercase tracking-[0.16em] cursor-pointer"
                  >
                    {t.submit}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
