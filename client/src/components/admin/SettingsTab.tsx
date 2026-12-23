import React, { useEffect, useState, useMemo } from 'react';
import {
  Save,
  Plus,
  Trash2,
  KeyRound,
  Search,
  RotateCcw,
  FileText,
  Sliders,
  HelpCircle,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { api } from '../../api';
import { copy } from '../../i18n';
import { getMergedCopy } from '../../hooks/useContent';
import { useToast } from '../ToastProvider';
import type { FaqItem, KpiStat, Lang, SiteSettings } from '../../types';

type SubTab = 'texts' | 'brand' | 'faq' | 'password';

const SECTION_LABELS: Record<string, string> = {
  nav: 'Навігація (Меню та кнопка в шапці)',
  hero: 'Головний екран (Hero)',
  about: 'Про компанію, 6 переваг та цитата',
  catalog: 'Каталог продукції (Заголовки, фільтри, кнопки)',
  calc: 'Калькулятор плівки (Усі підписи та формула)',
  production: 'Виробництво та 5 етапів',
  urgent: 'Блок термінового прорахунку',
  faq: 'Секція FAQ (Заголовок)',
  contacts: 'Блок контактів',
  footer: 'Підвал сайту (Футер)',
  modal: 'Модальне вікно заявки',
  callback: 'Віджет зворотного дзвінка за 30 секунд',
};

function setNestedValue(obj: any, path: (string | number)[], value: string): any {
  const clone = Array.isArray(obj) ? [...obj] : { ...obj };
  let cur: any = clone;
  for (let i = 0; i < path.length - 1; i++) {
    const k = path[i];
    cur[k] = Array.isArray(cur[k]) ? [...cur[k]] : { ...cur[k] };
    cur = cur[k];
  }
  cur[path[path.length - 1]] = value;
  return clone;
}

interface FlatField {
  path: (string | number)[];
  keyLabel: string;
  value: string;
  multiline: boolean;
}

function flattenSection(node: any, basePath: (string | number)[] = []): FlatField[] {
  const out: FlatField[] = [];
  if (typeof node === 'string') {
    out.push({
      path: basePath,
      keyLabel: basePath.slice(1).join(' → '),
      value: node,
      multiline: node.length > 75,
    });
    return out;
  }
  if (Array.isArray(node)) {
    node.forEach((item, idx) => {
      out.push(...flattenSection(item, [...basePath, idx]));
    });
    return out;
  }
  if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) {
      out.push(...flattenSection(v, [...basePath, k]));
    }
  }
  return out;
}

export const SettingsTab: React.FC = () => {
  const [subTab, setSubTab] = useState<SubTab>('texts');
  const [editLang, setEditLang] = useState<Lang>('uk');
  const [searchQuery, setSearchQuery] = useState('');
  const [openSection, setOpenSection] = useState<string>('hero');

  const [settings, setSettings] = useState<SiteSettings>({});
  const [draftUk, setDraftUk] = useState<any>(() => structuredClone(copy.uk));
  const [draftRu, setDraftRu] = useState<any>(() => structuredClone(copy.ru));
  const [kpis, setKpis] = useState<KpiStat[]>([]);
  const [phrasesUkText, setPhrasesUkText] = useState('');
  const [phrasesRuText, setPhrasesRuText] = useState('');
  const [industriesUkText, setIndustriesUkText] = useState('');
  const [industriesRuText, setIndustriesRuText] = useState('');

  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [newFaq, setNewFaq] = useState({
    question_uk: '',
    question_ru: '',
    answer_uk: '',
    answer_ru: '',
  });
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [saving, setSaving] = useState(false);
  const { notify } = useToast();

  const load = async () => {
    const [sRes, fRes] = await Promise.all([api.getSettings(), api.getFaqs()]);
    const s = sRes.settings;
    setSettings(s);
    setFaqs(fRes.faqs);
    setDraftUk(getMergedCopy('uk', s));
    setDraftRu(getMergedCopy('ru', s));

    try {
      setKpis(JSON.parse(s.kpi_stats || '[]'));
    } catch {
      setKpis([]);
    }
    try {
      setPhrasesUkText((JSON.parse(s.hero_phrases_uk || '[]') as string[]).join('\n'));
    } catch {
      setPhrasesUkText('');
    }
    try {
      setPhrasesRuText((JSON.parse(s.hero_phrases_ru || '[]') as string[]).join('\n'));
    } catch {
      setPhrasesRuText('');
    }
    try {
      const ind = JSON.parse(s.industries_json || '{}');
      setIndustriesUkText(Array.isArray(ind.uk) ? ind.uk.join(', ') : '');
      setIndustriesRuText(Array.isArray(ind.ru) ? ind.ru.join(', ') : '');
    } catch {
      setIndustriesUkText('');
      setIndustriesRuText('');
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const activeDraft = editLang === 'uk' ? draftUk : draftRu;
  const setActiveDraft = editLang === 'uk' ? setDraftUk : setDraftRu;

  const sectionsList = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return Object.keys(SECTION_LABELS)
      .map((secKey) => {
        const allFields = flattenSection(activeDraft[secKey], [secKey]);
        const filtered = q
          ? allFields.filter(
              (f) =>
                f.value.toLowerCase().includes(q) || f.keyLabel.toLowerCase().includes(q)
            )
          : allFields;
        return { key: secKey, label: SECTION_LABELS[secKey], fields: filtered };
      })
      .filter((s) => s.fields.length > 0);
  }, [activeDraft, searchQuery]);

  const handleSaveAllTexts = async () => {
    setSaving(true);
    try {
      await api.updateSettings({
        content_overrides_uk: JSON.stringify(draftUk),
        content_overrides_ru: JSON.stringify(draftRu),
      });
      notify('Усі тексти сайту збережено та опубліковано!');
    } catch (err: any) {
      notify(err.message || 'Помилка збереження текстів', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleResetTexts = () => {
    if (!window.confirm(`Скинути тексти (${editLang.toUpperCase()}) до стандартних?`)) return;
    if (editLang === 'uk') setDraftUk(structuredClone(copy.uk));
    else setDraftRu(structuredClone(copy.ru));
    notify('Скинуто локально — натисніть «Зберегти», щоб застосувати', 'info');
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: Record<string, string> = {};
      for (const [k, v] of Object.entries(settings)) {
        if (v !== undefined) payload[k] = v;
      }
      payload.kpi_stats = JSON.stringify(kpis);
      payload.hero_phrases_uk = JSON.stringify(
        phrasesUkText
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean)
      );
      payload.hero_phrases_ru = JSON.stringify(
        phrasesRuText
          .split('\n')
          .map((x) => x.trim())
          .filter(Boolean)
      );
      const indUk = industriesUkText
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      const indRu = industriesRuText
        .split(',')
        .map((x) => x.trim())
        .filter(Boolean);
      if (indUk.length > 0 || indRu.length > 0) {
        payload.industries_json = JSON.stringify({ uk: indUk, ru: indRu });
      }
      await api.updateSettings(payload);
      notify('Реквізити, KPI та Hero-фрази збережено!');
    } catch (err: any) {
      notify(err.message || 'Помилка збереження', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateFaq = async (faq: FaqItem) => {
    try {
      await api.updateFaq(faq.id, faq);
      notify('Питання FAQ оновлено');
    } catch (err: any) {
      notify(err.message || 'Помилка оновлення FAQ', 'error');
    }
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
    notify('Нове питання FAQ додано');
    await load();
  };

  const handleDeleteFaq = async (id: number) => {
    if (!window.confirm('Видалити це питання FAQ?')) return;
    await api.deleteFaq(id);
    notify('Питання видалено', 'info');
    await load();
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.changePassword(pwForm.currentPassword, pwForm.newPassword);
      setPwForm({ currentPassword: '', newPassword: '' });
      notify('Пароль успішно змінено! Усі інші сесії завершено.');
    } catch (err: any) {
      notify(err.message || 'Помилка зміни пароля', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white uppercase tracking-wide">
            CMS — Редактор кожної строчки сайту
          </h1>
          <p className="text-sm text-white/60 mt-1">
            Змінюйте будь-який заголовок, кнопку, абзац, KPI, контакти або FAQ — зміни миттєво з’являються на сайті.
          </p>
        </div>

        {/* Sub-tab Switcher */}
        <div className="flex flex-wrap gap-1.5 bg-[#121C27] p-1 border border-white/10">
          {(
            [
              { id: 'texts', label: 'Усі тексти сайту', icon: FileText },
              { id: 'brand', label: 'Реквізити і KPI', icon: Sliders },
              { id: 'faq', label: `FAQ (${faqs.length})`, icon: HelpCircle },
              { id: 'password', label: 'Пароль', icon: KeyRound },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-bold uppercase tracking-wider cursor-pointer transition-colors ${
                  subTab === tab.id
                    ? 'bg-[#00B8D9] text-[#0D141C]'
                    : 'text-white/70 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* ==================== TAB 1: LINE-BY-LINE SITE TEXTS CMS ==================== */}
      {subTab === 'texts' && (
        <div className="space-y-4">
          <div className="p-4 bg-[#121C27] border border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEditLang('uk')}
                className={`px-3.5 py-2 text-xs font-bold uppercase border cursor-pointer ${
                  editLang === 'uk'
                    ? 'bg-[#00B8D9] border-[#00B8D9] text-[#0D141C]'
                    : 'border-white/20 text-white/70'
                }`}
              >
                Українська (UA)
              </button>
              <button
                type="button"
                onClick={() => setEditLang('ru')}
                className={`px-3.5 py-2 text-xs font-bold uppercase border cursor-pointer ${
                  editLang === 'ru'
                    ? 'bg-[#00B8D9] border-[#00B8D9] text-[#0D141C]'
                    : 'border-white/20 text-white/70'
                }`}
              >
                Русский (RU)
              </button>
            </div>

            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search className="w-4 h-4 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Знайти будь-яку фразу на сайті..."
                className="w-full h-9 pl-9 pr-3 bg-[#0D141C] border border-white/15 text-xs text-white focus:border-[#00B8D9] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleResetTexts}
                className="inline-flex items-center gap-1.5 px-3 py-2 border border-white/20 hover:border-amber-400 text-xs text-white/75 hover:text-amber-300 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Скинути</span>
              </button>
              <button
                type="button"
                onClick={handleSaveAllTexts}
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Збереження...' : 'Зберегти всі тексти'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2.5">
            {sectionsList.map((sec) => {
              const isOpen = searchQuery.trim().length > 0 || openSection === sec.key;
              return (
                <div key={sec.key} className="bg-[#121C27] border border-white/10">
                  <button
                    type="button"
                    onClick={() => setOpenSection(isOpen && !searchQuery ? '' : sec.key)}
                    className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-white/[0.02] cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-[11px] px-2 py-0.5 bg-[#0D141C] text-[#3FDBFD] uppercase">
                        {sec.key}
                      </span>
                      <span className="font-bold text-sm text-white">{sec.label}</span>
                      <span className="text-xs text-white/45">({sec.fields.length} полів)</span>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#3FDBFD]" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-white/50" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-2 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4 bg-[#0E1620]">
                      {sec.fields.map((field) => {
                        const fieldKey = field.path.join('.');
                        return (
                          <div
                            key={fieldKey}
                            className={field.multiline ? 'md:col-span-2' : ''}
                          >
                            <label className="block font-mono text-[11px] text-[#7FB8C7] mb-1">
                              {field.keyLabel}
                            </label>
                            {field.multiline ? (
                              <textarea
                                rows={2}
                                value={field.value}
                                onChange={(e) =>
                                  setActiveDraft((prev: any) =>
                                    setNestedValue(prev, field.path, e.target.value)
                                  )
                                }
                                className="w-full p-2.5 bg-[#0A1017] border border-white/15 focus:border-[#00B8D9] text-xs text-white focus:outline-none"
                              />
                            ) : (
                              <input
                                type="text"
                                value={field.value}
                                onChange={(e) =>
                                  setActiveDraft((prev: any) =>
                                    setNestedValue(prev, field.path, e.target.value)
                                  )
                                }
                                className="w-full h-9 px-3 bg-[#0A1017] border border-white/15 focus:border-[#00B8D9] text-xs text-white focus:outline-none"
                              />
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 2: BRAND, CONTACTS, HERO PHRASES & KPI ==================== */}
      {subTab === 'brand' && (
        <form onSubmit={handleSaveBrand} className="space-y-6 text-xs">
          <div className="p-6 bg-[#121C27] border border-white/10 space-y-4">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              Основні реквізити та контакти
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-white/60 mb-1">Назва бренду</label>
                <input
                  value={settings.company_name || ''}
                  onChange={(e) => setSettings({ ...settings, company_name: e.target.value })}
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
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
                <label className="block text-white/60 mb-1">Графік роботи</label>
                <input
                  value={settings.work_hours_uk || ''}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      work_hours_uk: e.target.value,
                      work_hours_ru: e.target.value,
                    })
                  }
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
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
                <label className="block text-white/60 mb-1">Слоган Hero (UA)</label>
                <input
                  value={settings.tagline_uk || ''}
                  onChange={(e) => setSettings({ ...settings, tagline_uk: e.target.value })}
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Слоган Hero (RU)</label>
                <input
                  value={settings.tagline_ru || ''}
                  onChange={(e) => setSettings({ ...settings, tagline_ru: e.target.value })}
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
            </div>
          </div>

          {/* Hero Typewriter Phrases */}
          <div className="p-6 bg-[#121C27] border border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-white font-bold uppercase mb-1.5">
                Фрази анімації Hero (UA, по 1 на рядок)
              </label>
              <textarea
                rows={4}
                value={phrasesUkText}
                onChange={(e) => setPhrasesUkText(e.target.value)}
                className="w-full p-3 bg-[#0D141C] border border-white/20 text-white font-mono"
              />
            </div>
            <div>
              <label className="block text-white font-bold uppercase mb-1.5">
                Фразы анимации Hero (RU, по 1 на строку)
              </label>
              <textarea
                rows={4}
                value={phrasesRuText}
                onChange={(e) => setPhrasesRuText(e.target.value)}
                className="w-full p-3 bg-[#0D141C] border border-white/20 text-white font-mono"
              />
            </div>
          </div>

          {/* Hero 4 KPI Ring Badges */}
          <div className="p-6 bg-[#121C27] border border-white/10 space-y-3">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white">
              Круглі KPI-показники в Hero
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {kpis.map((stat, idx) => (
                <div key={idx} className="p-3 bg-[#0D141C] border border-white/10 grid grid-cols-12 gap-2">
                  <input
                    value={stat.value}
                    onChange={(e) =>
                      setKpis((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, value: e.target.value } : x))
                      )
                    }
                    placeholder="50 кг"
                    className="col-span-3 h-9 px-2 bg-[#121C27] border border-white/20 text-[#3FDBFD] font-mono font-bold"
                  />
                  <input
                    value={stat.label_uk}
                    onChange={(e) =>
                      setKpis((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, label_uk: e.target.value } : x))
                      )
                    }
                    placeholder="Підпис UA"
                    className="col-span-5 h-9 px-2 bg-[#121C27] border border-white/20 text-white"
                  />
                  <input
                    value={stat.label_ru}
                    onChange={(e) =>
                      setKpis((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, label_ru: e.target.value } : x))
                      )
                    }
                    placeholder="Подпись RU"
                    className="col-span-4 h-9 px-2 bg-[#121C27] border border-white/20 text-white"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Marquee Industries */}
          <div className="p-6 bg-[#121C27] border border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-white/70 mb-1">Біжучий рядок галузей (UA, через кому)</label>
              <input
                value={industriesUkText}
                onChange={(e) => setIndustriesUkText(e.target.value)}
                placeholder="Молочна продукція, Кава та чай, Снеки..."
                className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
              />
            </div>
            <div>
              <label className="block text-white/70 mb-1">Бегущая строка отраслей (RU, через запятую)</label>
              <input
                value={industriesRuText}
                onChange={(e) => setIndustriesRuText(e.target.value)}
                placeholder="Молочная продукция, Кофе и чай, Снеки..."
                className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-7 py-3.5 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Збереження...' : 'Зберегти реквізити і KPI'}</span>
          </button>
        </form>
      )}

      {/* ==================== TAB 3: FULL FAQ CRUD ==================== */}
      {subTab === 'faq' && (
        <div className="p-6 bg-[#121C27] border border-white/10 space-y-5 text-xs">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">
            Редагування питань FAQ ({faqs.length})
          </h2>

          <div className="space-y-4">
            {faqs.map((faq) => (
              <div key={faq.id} className="p-4 bg-[#0D141C] border border-white/10 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <input
                    value={faq.question_uk}
                    onChange={(e) =>
                      setFaqs((prev) =>
                        prev.map((x) => (x.id === faq.id ? { ...x, question_uk: e.target.value } : x))
                      )
                    }
                    className="h-9 px-3 bg-[#121C27] border border-white/15 text-white font-semibold"
                    placeholder="Питання (UA)"
                  />
                  <input
                    value={faq.question_ru}
                    onChange={(e) =>
                      setFaqs((prev) =>
                        prev.map((x) => (x.id === faq.id ? { ...x, question_ru: e.target.value } : x))
                      )
                    }
                    className="h-9 px-3 bg-[#121C27] border border-white/15 text-white"
                    placeholder="Вопрос (RU)"
                  />
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <textarea
                    rows={2}
                    value={faq.answer_uk}
                    onChange={(e) =>
                      setFaqs((prev) =>
                        prev.map((x) => (x.id === faq.id ? { ...x, answer_uk: e.target.value } : x))
                      )
                    }
                    className="p-2.5 bg-[#121C27] border border-white/15 text-white/85"
                    placeholder="Відповідь (UA)"
                  />
                  <textarea
                    rows={2}
                    value={faq.answer_ru}
                    onChange={(e) =>
                      setFaqs((prev) =>
                        prev.map((x) => (x.id === faq.id ? { ...x, answer_ru: e.target.value } : x))
                      )
                    }
                    className="p-2.5 bg-[#121C27] border border-white/15 text-white/85"
                    placeholder="Ответ (RU)"
                  />
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateFaq(faq)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#2A92A9] hover:bg-[#00B8D9] text-white hover:text-[#0D141C] font-bold uppercase cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Зберегти</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteFaq(faq.id)}
                    className="p-1.5 border border-white/15 hover:border-red-500 text-white/50 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddFaq} className="pt-5 border-t border-white/10 space-y-3">
            <div className="text-xs font-bold uppercase text-[#3FDBFD]">Додати нове питання</div>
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
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <textarea
                required
                rows={2}
                placeholder="Відповідь (UA) *"
                value={newFaq.answer_uk}
                onChange={(e) => setNewFaq({ ...newFaq, answer_uk: e.target.value })}
                className="w-full p-3 bg-[#0D141C] border border-white/20 text-white"
              />
              <textarea
                rows={2}
                placeholder="Ответ (RU)"
                value={newFaq.answer_ru}
                onChange={(e) => setNewFaq({ ...newFaq, answer_ru: e.target.value })}
                className="w-full p-3 bg-[#0D141C] border border-white/20 text-white"
              />
            </div>
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] font-bold uppercase cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Додати питання FAQ</span>
            </button>
          </form>
        </div>
      )}

      {/* ==================== TAB 4: PASSWORD ROTATION ==================== */}
      {subTab === 'password' && (
        <form
          onSubmit={handleChangePassword}
          className="p-6 bg-[#121C27] border border-white/10 space-y-4 text-xs max-w-xl"
        >
          <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#3FDBFD]" />
            Зміна пароля адміністратора
          </h2>
          <p className="text-white/60 leading-relaxed">
            Після зміни пароля всі активні сесії на інших пристроях автоматично завершуються.
          </p>
          <div className="space-y-3">
            <input
              type="password"
              required
              placeholder="Поточний пароль"
              value={pwForm.currentPassword}
              onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
              className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
            />
            <input
              type="password"
              required
              placeholder="Новий пароль (від 10 симв., A-Z, a-z, 0-9)"
              value={pwForm.newPassword}
              onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
              className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
            />
          </div>
          <button
            type="submit"
            className="px-6 py-3 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] font-bold uppercase cursor-pointer"
          >
            Оновити пароль
          </button>
        </form>
      )}
    </div>
  );
};
