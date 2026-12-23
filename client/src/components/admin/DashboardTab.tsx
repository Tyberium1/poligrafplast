import React, { useEffect, useState } from 'react';
import { Inbox, Calculator, Scale, TrendingUp, Package, Layers } from 'lucide-react';
import { api } from '../../api';
import type { Lead } from '../../types';

const STATUS_META: Record<string, { label: string; color: string }> = {
  new: { label: 'Нові', color: '#00B8D9' },
  in_progress: { label: 'В роботі', color: '#F59E0B' },
  quoted: { label: 'Прораховано', color: '#8B5CF6' },
  completed: { label: 'Завершено', color: '#10B981' },
  rejected: { label: 'Відхилено', color: '#EF4444' },
};

export const DashboardTab: React.FC<{ onGoToLeads: () => void }> = ({ onGoToLeads }) => {
  const [data, setData] = useState<{
    kpis: {
      totalLeads: number;
      newLeads: number;
      calcLeads: number;
      totalProducts: number;
      totalMaterials: number;
      totalCalculations: number;
      totalCalculatedKg: number;
      totalEstimatedUah: number;
    };
    statusBreakdown: Array<{ status: string; count: number }>;
    materialBreakdown: Array<{ material_code: string; count: number; total_kg: number }>;
    recentLeads: Lead[];
  } | null>(null);

  useEffect(() => {
    api.dashboard().then(setData).catch(() => {});
  }, []);

  if (!data) {
    return <div className="p-8 text-sm text-white/60">Завантаження аналітики...</div>;
  }

  const { kpis, statusBreakdown, materialBreakdown, recentLeads } = data;
  const maxMatCount = Math.max(1, ...materialBreakdown.map((m) => m.count));

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wide">
          Огляд платформи POLIGRAFPLAST
        </h1>
        <p className="text-sm text-white/60 mt-1">
          Статистика заявок, розрахунків плівки та наповнення каталогу в реальному часі.
        </p>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="p-6 bg-[#121C27] border border-white/10">
          <div className="flex items-center justify-between text-white/60 text-xs uppercase tracking-wider">
            <span>Усього заявок</span>
            <Inbox className="w-4 h-4 text-[#3FDBFD]" />
          </div>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="font-mono text-3xl font-bold text-white">{kpis.totalLeads}</span>
            {kpis.newLeads > 0 && (
              <span className="px-2 py-0.5 bg-[#00B8D9]/20 text-[#3FDBFD] text-xs font-bold">
                +{kpis.newLeads} нових
              </span>
            )}
          </div>
        </div>

        <div className="p-6 bg-[#121C27] border border-white/10">
          <div className="flex items-center justify-between text-white/60 text-xs uppercase tracking-wider">
            <span>Розрахунків у калькуляторі</span>
            <Calculator className="w-4 h-4 text-[#3FDBFD]" />
          </div>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="font-mono text-3xl font-bold text-white">
              {kpis.totalCalculations}
            </span>
            <span className="text-xs text-white/50">({kpis.calcLeads} у заявках)</span>
          </div>
        </div>

        <div className="p-6 bg-[#121C27] border border-white/10">
          <div className="flex items-center justify-between text-white/60 text-xs uppercase tracking-wider">
            <span>Прораховано плівки</span>
            <Scale className="w-4 h-4 text-[#3FDBFD]" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-white">
            {kpis.totalCalculatedKg.toLocaleString('uk-UA')}{' '}
            <span className="text-base font-normal text-[#3FDBFD]">кг</span>
          </div>
        </div>

        <div className="p-6 bg-[#121C27] border border-white/10">
          <div className="flex items-center justify-between text-white/60 text-xs uppercase tracking-wider">
            <span>Орієнтовний обсяг</span>
            <TrendingUp className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="mt-3 font-mono text-3xl font-bold text-emerald-300">
            {kpis.totalEstimatedUah.toLocaleString('uk-UA')}{' '}
            <span className="text-base font-normal">₴</span>
          </div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Material Popularity */}
        <div className="lg:col-span-7 p-6 bg-[#121C27] border border-white/10">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#3FDBFD]" />
              Популярні матеріали в калькуляторі
            </h2>
            <span className="text-xs text-white/50 font-mono">{kpis.totalMaterials} активних</span>
          </div>

          <div className="space-y-4">
            {materialBreakdown.map((m) => (
              <div key={m.material_code}>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-mono font-bold text-white">{m.material_code}</span>
                  <span className="font-mono text-white/70">
                    {m.count} розр. • <strong className="text-[#3FDBFD]">{m.total_kg} кг</strong>
                  </span>
                </div>
                <div className="w-full h-2 bg-white/10">
                  <div
                    className="h-full bg-gradient-to-r from-[#2A92A9] to-[#3FDBFD]"
                    style={{ width: `${Math.max(8, (m.count / maxMatCount) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Status Breakdown */}
        <div className="lg:col-span-5 p-6 bg-[#121C27] border border-white/10">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-sm font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-[#3FDBFD]" />
              Статуси заявок CRM
            </h2>
            <span className="text-xs text-white/50 font-mono">{kpis.totalProducts} позицій</span>
          </div>

          <div className="space-y-3">
            {Object.entries(STATUS_META).map(([key, meta]) => {
              const found = statusBreakdown.find((s) => s.status === key);
              const count = found?.count || 0;
              const pct = kpis.totalLeads > 0 ? Math.round((count / kpis.totalLeads) * 100) : 0;
              return (
                <div key={key} className="flex items-center justify-between p-3 bg-[#0D141C] border border-white/5">
                  <div className="flex items-center gap-3">
                    <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: meta.color }} />
                    <span className="text-xs text-white/85">{meta.label}</span>
                  </div>
                  <div className="font-mono text-xs text-white/70">
                    <strong className="text-white">{count}</strong> ({pct}%)
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Recent Leads */}
      <div className="p-6 bg-[#121C27] border border-white/10">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-sm font-bold uppercase tracking-wider text-white">Останні заявки</h2>
          <button
            type="button"
            onClick={onGoToLeads}
            className="text-xs font-bold uppercase tracking-wider text-[#3FDBFD] hover:underline cursor-pointer"
          >
            Усі заявки →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-white/10 text-white/50 uppercase">
                <th className="py-2.5 pr-4">Клієнт</th>
                <th className="py-2.5 pr-4">Телефон</th>
                <th className="py-2.5 pr-4">Тип</th>
                <th className="py-2.5 pr-4">Розрахунок / Коментар</th>
                <th className="py-2.5">Статус</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {recentLeads.map((l) => (
                <tr key={l.id} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-4">
                    <div className="font-bold text-white">{l.name || 'Без імені'}</div>
                    {l.company && <div className="text-white/50">{l.company}</div>}
                  </td>
                  <td className="py-3 pr-4 font-mono text-[#3FDBFD]">{l.phone}</td>
                  <td className="py-3 pr-4 uppercase text-[11px] text-white/70">{l.type}</td>
                  <td className="py-3 pr-4 text-white/75 max-w-xs truncate">
                    {l.calc_data
                      ? `${l.calc_data.materialName} • ${l.calc_data.weightKg} кг`
                      : l.message || l.product_name || '—'}
                  </td>
                  <td className="py-3">
                    <span
                      className="px-2.5 py-1 text-[10px] font-bold uppercase"
                      style={{
                        backgroundColor: `${STATUS_META[l.status]?.color || '#64748B'}22`,
                        color: STATUS_META[l.status]?.color || '#CBD5E1',
                      }}
                    >
                      {STATUS_META[l.status]?.label || l.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
