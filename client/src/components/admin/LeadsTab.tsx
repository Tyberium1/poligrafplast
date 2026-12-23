import React, { useEffect, useState, useCallback } from 'react';
import { Search, Download, Trash2, Calculator, Save, ChevronDown, ChevronUp } from 'lucide-react';
import { api } from '../../api';
import { useToast } from '../ToastProvider';
import type { Lead } from '../../types';

const STATUSES = [
  { value: 'new', label: 'Нова' },
  { value: 'in_progress', label: 'В роботі' },
  { value: 'quoted', label: 'Прораховано' },
  { value: 'completed', label: 'Завершено' },
  { value: 'rejected', label: 'Відхилено' },
];

export const LeadsTab: React.FC = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [statusFilter, setStatusFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [notesDraft, setNotesDraft] = useState<Record<number, string>>({});
  const [savingId, setSavingId] = useState<number | null>(null);
  const { notify } = useToast();

  const loadLeads = useCallback(async () => {
    const res = await api.getLeads({ status: statusFilter, type: typeFilter, q: search });
    setLeads(res.leads);
    const map: Record<number, string> = {};
    res.leads.forEach((l) => {
      map[l.id] = l.manager_notes || '';
    });
    setNotesDraft(map);
  }, [statusFilter, typeFilter, search]);

  useEffect(() => {
    loadLeads().catch(() => {});
  }, [loadLeads]);

  const handleStatusChange = async (id: number, status: string) => {
    await api.updateLead(id, { status });
    setLeads((prev) => prev.map((l) => (l.id === id ? { ...l, status: status as Lead['status'] } : l)));
    notify(`Статус заявки #${id} оновлено`);
  };

  const handleSaveNotes = async (id: number) => {
    setSavingId(id);
    try {
      await api.updateLead(id, { manager_notes: notesDraft[id] || '' });
      setLeads((prev) =>
        prev.map((l) => (l.id === id ? { ...l, manager_notes: notesDraft[id] || '' } : l))
      );
      notify(`Нотатку до заявки #${id} збережено`);
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Видалити цю заявку назавжди?')) return;
    await api.deleteLead(id);
    setLeads((prev) => prev.filter((l) => l.id !== id));
    notify(`Заявку #${id} видалено`, 'info');
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Date', 'Type', 'Status', 'Name', 'Phone', 'Company', 'Email', 'Product', 'Weight_kg', 'Est_UAH', 'Message', 'Notes'];
    const rows = leads.map((l) => [
      l.id,
      l.created_at,
      l.type,
      l.status,
      l.name,
      l.phone,
      l.company,
      l.email,
      l.product_name,
      l.calc_data?.weightKg ?? '',
      l.calc_data?.estimatedUah ?? '',
      l.message,
      l.manager_notes,
    ]);
    const csv =
      '\uFEFF' +
      [headers, ...rows]
        .map((row) => row.map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`).join(','))
        .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `poligrafplast-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white uppercase tracking-wide">
            Заявки та розрахунки CRM
          </h1>
          <p className="text-sm text-white/60 mt-1">
            Усі звернення з форм сайту, зворотних дзвінків і калькулятора ваги плівки.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          <Download className="w-4 h-4" />
          <span>Експорт CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 bg-[#121C27] border border-white/10">
        <div className="md:col-span-6 relative">
          <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Пошук: ім’я, телефон, компанія..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full h-10 pl-10 pr-4 bg-[#0D141C] border border-white/15 text-sm text-white focus:border-[#00B8D9] focus:outline-none"
          />
        </div>
        <div className="md:col-span-3">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full h-10 px-3 bg-[#0D141C] border border-white/15 text-xs text-white"
          >
            <option value="all">Усі статуси</option>
            {STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="w-full h-10 px-3 bg-[#0D141C] border border-white/15 text-xs text-white"
          >
            <option value="all">Усі типи</option>
            <option value="calculator">Калькулятор</option>
            <option value="quote">Заявка з модалки</option>
            <option value="urgent">Терміновий прорахунок</option>
            <option value="callback">Дзвінок за 30 сек</option>
          </select>
        </div>
      </div>

      {/* Leads List */}
      <div className="space-y-3">
        {leads.length === 0 && (
          <div className="p-10 text-center bg-[#121C27] border border-white/10 text-white/50 text-sm">
            Заявок за вибраними фільтрами не знайдено.
          </div>
        )}

        {leads.map((lead) => {
          const isOpen = expandedId === lead.id;
          return (
            <div key={lead.id} className="bg-[#121C27] border border-white/10">
              <div className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4 min-w-[220px]">
                  <span className="font-mono text-xs text-white/40">#{lead.id}</span>
                  <div>
                    <div className="font-bold text-white flex items-center gap-2">
                      <span>{lead.name || 'Без імені'}</span>
                      {lead.calc_data && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-[#00B8D9]/20 text-[#3FDBFD] text-[10px] font-bold uppercase">
                          <Calculator className="w-3 h-3" />
                          {lead.calc_data.weightKg} кг
                        </span>
                      )}
                    </div>
                    <div className="text-xs text-white/60 mt-0.5">
                      <span className="font-mono text-[#3FDBFD]">{lead.phone}</span>
                      {lead.company && <span> • {lead.company}</span>}
                      {lead.email && <span> • {lead.email}</span>}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-[11px] font-mono text-white/45">{lead.created_at}</span>

                  <select
                    value={lead.status}
                    onChange={(e) => handleStatusChange(lead.id, e.target.value)}
                    className="h-9 px-3 bg-[#0D141C] border border-white/20 text-xs font-bold text-white cursor-pointer"
                  >
                    {STATUSES.map((s) => (
                      <option key={s.value} value={s.value}>
                        {s.label}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? null : lead.id)}
                    className="h-9 px-3 border border-white/15 hover:border-[#00B8D9] text-xs text-white/80 flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>Деталі</span>
                    {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDelete(lead.id)}
                    className="h-9 w-9 border border-white/15 hover:border-red-500 text-white/50 hover:text-red-400 flex items-center justify-center cursor-pointer"
                    title="Видалити"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {isOpen && (
                <div className="px-5 pb-5 pt-4 border-t border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-5 bg-[#0F1822]">
                  <div className="lg:col-span-7 space-y-3 text-xs">
                    {lead.product_name && (
                      <div>
                        <span className="text-white/50 uppercase">Продукція: </span>
                        <strong className="text-white">{lead.product_name}</strong>
                      </div>
                    )}
                    <div>
                      <span className="text-white/50 uppercase">Коментар клієнта: </span>
                      <p className="text-white/85 mt-1 leading-relaxed">
                        {lead.message || '—'}
                      </p>
                    </div>

                    {lead.calc_data && (
                      <div className="p-4 bg-[#0D141C] border border-[#00B8D9]/40 space-y-1.5">
                        <div className="text-[#3FDBFD] font-bold uppercase tracking-wider">
                          Специфікація з калькулятора ({lead.calc_data.mode})
                        </div>
                        <div className="text-white font-semibold">{lead.calc_data.materialName}</div>
                        <div className="font-mono text-white/80">
                          L = {lead.calc_data.lengthM} м | Δ = {lead.calc_data.thicknessUm} мкм | b ={' '}
                          {lead.calc_data.widthM} м | ρ = {lead.calc_data.density} кг/м³
                        </div>
                        <div className="font-mono text-white/80">
                          Площа: {lead.calc_data.areaM2} м² | GSM: {lead.calc_data.gsm} г/м²
                        </div>
                        <div className="font-mono text-sm font-bold text-[#3FDBFD] pt-1">
                          Вага: {lead.calc_data.weightKg} кг • Орієнтовно ~
                          {Number(lead.calc_data.estimatedUah || 0).toLocaleString('uk-UA')} ₴
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-5 space-y-2">
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-white/60">
                      Нотатки менеджера
                    </label>
                    <textarea
                      rows={4}
                      value={notesDraft[lead.id] ?? ''}
                      onChange={(e) =>
                        setNotesDraft((prev) => ({ ...prev, [lead.id]: e.target.value }))
                      }
                      placeholder="Коментар технолога, сума КП, статус макету..."
                      className="w-full p-3 bg-[#0D141C] border border-white/15 focus:border-[#00B8D9] text-xs text-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveNotes(lead.id)}
                      disabled={savingId === lead.id}
                      className="inline-flex items-center gap-2 px-4 py-2 bg-[#2A92A9] hover:bg-[#00B8D9] text-white hover:text-[#0D141C] text-xs font-bold uppercase cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>{savingId === lead.id ? 'Збереження...' : 'Зберегти нотатку'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
