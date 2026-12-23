import React, { useState, useEffect } from 'react';
import { X, CheckCircle2, Calculator } from 'lucide-react';
import { api } from '../api';
import { useEscapeKey } from '../hooks/useScrollReveal';
import { useSiteCopy } from '../hooks/useContent';
import { useToast } from './ToastProvider';
import type { CalcSnapshot, Lang, SiteSettings } from '../types';

interface LeadModalProps {
  open: boolean;
  onClose: () => void;
  lang: Lang;
  settings: SiteSettings;
  attachedCalc: CalcSnapshot | null;
  productName?: string;
}

export const LeadModal: React.FC<LeadModalProps> = ({
  open,
  onClose,
  lang,
  settings,
  attachedCalc,
  productName = '',
}) => {
  const t = useSiteCopy(lang, settings).modal;
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('+380 ');
  const [company, setCompany] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const { notify } = useToast();
  useEscapeKey(open, onClose);

  useEffect(() => {
    if (open) {
      setDone(false);
      setError('');
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await api.submitLead({
        type: attachedCalc ? 'calculator' : 'quote',
        name,
        phone,
        company,
        email,
        message,
        product_name: productName,
        calc_data: attachedCalc,
      });
      setDone(true);
      notify(lang === 'uk' ? 'Заявку успішно надіслано!' : 'Заявка успешно отправлена!');
      setName('');
      setPhone('+380 ');
      setCompany('');
      setEmail('');
      setMessage('');
    } catch (err: any) {
      setError(err.message || 'Помилка відправки');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] bg-black/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white text-[#0D141C] max-w-lg w-full p-7 sm:p-9 relative shadow-2xl border border-[#CBD5E1]">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 w-9 h-9 rounded-full border border-[#CBD5E1] flex items-center justify-center text-[#475569] hover:bg-[#00B8D9] hover:border-[#00B8D9] hover:text-white transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>

        {done ? (
          <div className="py-8 text-center">
            <div className="w-16 h-16 rounded-full bg-[#E6F7FB] text-[#2A92A9] flex items-center justify-center mx-auto mb-5">
              <CheckCircle2 className="w-9 h-9" />
            </div>
            <h3 className="text-2xl font-bold uppercase mb-3">{t.doneTitle}</h3>
            <p className="text-sm text-[#475569] leading-relaxed mb-7">{t.doneText}</p>
            <button
              type="button"
              onClick={onClose}
              className="px-8 py-3.5 bg-[#0D141C] text-white text-xs font-bold uppercase tracking-widest hover:bg-[#2A92A9] transition-colors cursor-pointer"
            >
              {t.close}
            </button>
          </div>
        ) : (
          <>
            <h3 className="text-2xl font-bold uppercase tracking-wide">{t.title}</h3>
            <p className="text-sm text-[#64748B] mt-1.5">{t.subtitle}</p>

            {productName && (
              <div className="mt-4 px-3.5 py-2 bg-[#F3F6F9] border-l-2 border-[#2A92A9] text-xs font-bold text-[#0D141C]">
                {productName}
              </div>
            )}

            {attachedCalc && (
              <div className="mt-4 p-4 bg-[#0D141C] text-white text-xs space-y-1.5">
                <div className="flex items-center gap-2 text-[#3FDBFD] font-bold uppercase tracking-wider">
                  <Calculator className="w-4 h-4" />
                  <span>{t.attachedCalc}</span>
                </div>
                <div className="font-semibold">{attachedCalc.materialName}</div>
                <div className="font-mono text-white/80">
                  L={attachedCalc.lengthM} м • Δ={attachedCalc.thicknessUm} мкм • b={attachedCalc.widthM} м • ρ={attachedCalc.density} кг/м³
                </div>
                <div className="font-mono text-[#3FDBFD] font-bold pt-1">
                  {lang === 'uk' ? 'Вага:' : 'Вес:'} {attachedCalc.weightKg.toFixed(4).replace('.', ',')} кг • ~{attachedCalc.estimatedUah.toLocaleString('uk-UA')} ₴
                </div>
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <input
                  type="text"
                  required
                  placeholder={t.name}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full border-b border-[#CBD5E1] focus:border-[#00B8D9] py-2.5 text-sm text-[#0D141C] focus:outline-none"
                />
              </div>
              <div>
                <input
                  type="tel"
                  required
                  placeholder={t.phone}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full border-b border-[#CBD5E1] focus:border-[#00B8D9] py-2.5 text-sm font-mono text-[#0D141C] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="text"
                  placeholder={t.company}
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  className="w-full border-b border-[#CBD5E1] focus:border-[#00B8D9] py-2.5 text-sm text-[#0D141C] focus:outline-none"
                />
                <input
                  type="email"
                  placeholder={t.email}
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full border-b border-[#CBD5E1] focus:border-[#00B8D9] py-2.5 text-sm text-[#0D141C] focus:outline-none"
                />
              </div>
              <div>
                <textarea
                  rows={3}
                  placeholder={t.message}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  className="w-full border border-[#CBD5E1] focus:border-[#00B8D9] p-3 text-sm text-[#0D141C] focus:outline-none resize-none"
                />
              </div>

              {error && <p className="text-xs text-red-600">{error}</p>}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-[#00B8D9] hover:bg-[#2A92A9] text-[#0D141C] hover:text-white font-bold text-xs uppercase tracking-[0.16em] transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? t.sending : t.submit}
              </button>
            </form>
          </>
        )}
      </div>
    </div>
  );
};
