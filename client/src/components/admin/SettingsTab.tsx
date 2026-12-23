import React, { useEffect, useState } from 'react';
import { Save, Plus, Trash2, KeyRound, CheckCircle2 } from 'lucide-react';
import { api } from '../../api';
import { useToast } from '../ToastProvider';
import type { FaqItem, SiteSettings } from '../../types';

export const SettingsTab: React.FC = () => {
  const [settings, setSettings] = useState<SiteSettings>({});
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [savedNotice, setSavedNotice] = useState('');
  const [newFaq, setNewFaq] = useState({ question_uk: '', question_ru: '', answer_uk: '', answer_ru: '' });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwStatus, setPwStatus] = useState('');
  const { notify } = useToast();

  const load = async () => {
    const [sRes, fRes] = await Promise.all([api.getSettings(), api.getFaqs()]);
    setSettings(sRes.settings);
    setFaqs(fRes.faqs);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Record<string, string> = {};
    for (const [k, v] of Object.entries(settings)) {
      if (v !== undefined) payload[k] = v;
    }
    await api.updateSettings(payload);
    setSavedNotice('Налаштування збережено!');
    notify('Налаштування сайту збережено');
    setTimeout(() => setSavedNotice(''), 2500);
  };

  const handleAddFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFaq.question_uk || !newFaq.answer_uk) return;
    await api.createFaq({
      question_uk: newFaq.question_uk,
      question_ru: newFaq.question_ru || newFaq.question_uk,
      answer_uk: newFaq.answer_uk,
      answer_ru: newFaq.answer_ru || newFaq.answer_uk,
      is_active: 1,
    });
    setNewFaq({ question_uk: '', question_ru: '', answer_uk: '', answer_ru: '' });
    await load();
  };

  const handleDeleteFaq = async (id: number) => {
    if (!window.confirm('Видалити це питання FAQ?')) return;
    await api.deleteFaq(id);
    await load();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwStatus('');
    try {
      await api.changePassword(pwForm.currentPassword, pwForm.newPassword);
      setPwStatus('Пароль успішно змінено!');
      setPwForm({ currentPassword: '', newPassword: '' });
    } catch (err: any) {
      setPwStatus(err.message || 'Помилка зміни пароля');
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wide">
          Контент, контакти та налаштування
        </h1>
        <p className="text-sm text-white/60 mt-1">
          Редагування контактних даних, FAQ та безпеки адміністратора. Усі зміни миттєво оновлюють сайт.
        </p>
      </div>

      {/* Contacts & Brand Settings */}
      <form onSubmit={handleSaveSettings} className="p-6 bg-[#121C27] border border-white/10 space-y-5 text-xs">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">
            Основні реквізити компанії
          </h2>
          {savedNotice && (
            <span className="inline-flex items-center gap-1.5 text-emerald-400 font-bold">
              <CheckCircle2 className="w-4 h-4" />
              {savedNotice}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-white/60 mb-1">Телефон</label>
            <input
              value={settings.phone || ''}
              onChange={(e) => setSettings({ ...settings, phone: e.target.value })}
              className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-white/60 mb-1">Email</label>
            <input
              value={settings.email || ''}
              onChange={(e) => setSettings({ ...settings, email: e.target.value })}
              className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-white/60 mb-1">Адреса (UA)</label>
            <input
              value={settings.address_uk || ''}
              onChange={(e) => setSettings({ ...settings, address_uk: e.target.value })}
              className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
            />
          </div>
          <div>
            <label className="block text-white/60 mb-1">Адрес (RU)</label>
            <input
              value={settings.address_ru || ''}
              onChange={(e) => setSettings({ ...settings, address_ru: e.target.value })}
              className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
            />
          </div>
          <div>
            <label className="block text-white/60 mb-1">Слоган (UA)</label>
            <input
              value={settings.tagline_uk || ''}
              onChange={(e) => setSettings({ ...settings, tagline_uk: e.target.value })}
              className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
            />
          </div>
          <div>
            <label className="block text-white/60 mb-1">Графік роботи</label>
            <input
              value={settings.work_hours_uk || ''}
              onChange={(e) =>
                setSettings({ ...settings, work_hours_uk: e.target.value, work_hours_ru: e.target.value })
              }
              className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          className="inline-flex items-center gap-2 px-6 py-3 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] font-bold uppercase tracking-wider cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>Зберегти налаштування</span>
        </button>
      </form>

      {/* FAQ Manager */}
      <div className="p-6 bg-[#121C27] border border-white/10 space-y-5 text-xs">
        <h2 className="text-sm font-bold uppercase tracking-wider text-white">
          Управління FAQ ({faqs.length})
        </h2>

        <div className="space-y-3">
          {faqs.map((faq) => (
            <div
              key={faq.id}
              className="p-4 bg-[#0D141C] border border-white/10 flex items-start justify-between gap-4"
            >
              <div>
                <div className="font-bold text-white text-sm">{faq.question_uk}</div>
                <div className="text-white/65 mt-1 leading-relaxed">{faq.answer_uk}</div>
              </div>
              <button
                type="button"
                onClick={() => handleDeleteFaq(faq.id)}
                className="p-2 border border-white/15 hover:border-red-500 text-white/50 hover:text-red-400 shrink-0 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAddFaq} className="pt-4 border-t border-white/10 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              required
              placeholder="Нове питання (UA) *"
              value={newFaq.question_uk}
              onChange={(e) => setNewFaq({ ...newFaq, question_uk: e.target.value })}
              className="h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
            />
            <input
              placeholder="Новый вопрос (RU)"
              value={newFaq.question_ru}
              onChange={(e) => setNewFaq({ ...newFaq, question_ru: e.target.value })}
              className="h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
            />
          </div>
          <textarea
            required
            rows={2}
            placeholder="Відповідь (UA) *"
            value={newFaq.answer_uk}
            onChange={(e) => setNewFaq({ ...newFaq, answer_uk: e.target.value })}
            className="w-full p-3 bg-[#0D141C] border border-white/20 text-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#2A92A9] hover:bg-[#00B8D9] text-white hover:text-[#0D141C] font-bold uppercase cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Додати питання FAQ</span>
          </button>
        </form>
      </div>

      {/* Password Change */}
      <form
        onSubmit={handleChangePassword}
        className="p-6 bg-[#121C27] border border-white/10 space-y-4 text-xs max-w-xl"
      >
        <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
          <KeyRound className="w-4 h-4 text-[#3FDBFD]" />
          Зміна пароля адміністратора
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="password"
            required
            placeholder="Поточний пароль"
            value={pwForm.currentPassword}
            onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
            className="h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
          />
          <input
            type="password"
            required
            placeholder="Новий пароль (від 10 симв., A-Z, a-z, 0-9)"
            value={pwForm.newPassword}
            onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
            className="h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
          />
        </div>
        {pwStatus && <div className="text-[#3FDBFD] font-semibold">{pwStatus}</div>}
        <button
          type="submit"
          className="px-5 py-2.5 border border-[#00B8D9] text-[#3FDBFD] hover:bg-[#00B8D9] hover:text-[#0D141C] font-bold uppercase cursor-pointer"
        >
          Оновити пароль
        </button>
      </form>
    </div>
  );
};
