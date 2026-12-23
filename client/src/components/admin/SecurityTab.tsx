import React, { useEffect, useState } from 'react';
import { ShieldCheck, AlertTriangle, RefreshCw, Lock } from 'lucide-react';
import { api, type SecurityLogsResponse } from '../../api';

export const SecurityTab: React.FC = () => {
  const [data, setData] = useState<SecurityLogsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.getSecurityLogs();
      setData(res);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  if (!data) {
    return <div className="p-8 text-sm text-white/60">Завантаження журналу безпеки...</div>;
  }

  const highCount = data.summary.find((s) => s.severity === 'high')?.count || 0;
  const medCount = data.summary.find((s) => s.severity === 'medium')?.count || 0;
  const infoCount = data.summary.find((s) => s.severity === 'info')?.count || 0;

  const postureChecks = [
    { label: 'HTTPS / TLS 1.2+', ok: data.posture.httpsEnabled, meta: `Порт ${data.posture.httpsPort}` },
    { label: 'HttpOnly + SameSite=Strict Cookie', ok: data.posture.httpOnlyCookie, meta: 'Без localStorage' },
    { label: 'Хешування паролів', ok: true, meta: data.posture.passwordHashAlgo },
    { label: 'CSRF Origin + Header Guard', ok: data.posture.csrfProtection, meta: 'Активний' },
    { label: 'Strict Content-Security-Policy (XSS)', ok: data.posture.strictCsp, meta: 'script-src self' },
    { label: 'Rate Limiting + Brute-Force Lockout', ok: data.posture.rateLimiting, meta: '5 спроб / 15 хв' },
    { label: 'Перевірка файлів (Magic Bytes)', ok: data.posture.uploadMagicBytesCheck, meta: `PNG/JPG/WEBP ≤ ${data.posture.uploadMaxBytesMb} МБ` },
    { label: 'IP Allowlist адмінки (.env)', ok: true, meta: data.posture.ipAllowlistActive ? 'Увімкнено' : 'Опційно в .env' },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white uppercase tracking-wide flex items-center gap-2.5">
            <ShieldCheck className="w-6 h-6 text-[#3FDBFD]" />
            <span>Центр безпеки та аудит входів</span>
          </h1>
          <p className="text-sm text-white/60 mt-1">
            Моніторинг підозрілих входів, заблокованих атак (XSS, CSRF, brute-force, проби прихованих файлів) і статусу захисту.
          </p>
        </div>

        <button
          type="button"
          onClick={() => load()}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 border border-white/20 hover:border-[#00B8D9] text-xs font-bold uppercase tracking-wider text-white cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Оновити журнал</span>
        </button>
      </div>

      {/* Security Posture Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {postureChecks.map((item, idx) => (
          <div key={idx} className="p-4 bg-[#121C27] border border-white/10">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-white">{item.label}</span>
              <Lock className={`w-3.5 h-3.5 ${item.ok ? 'text-emerald-400' : 'text-amber-400'}`} />
            </div>
            <div className="mt-2 font-mono text-[11px] text-[#3FDBFD]">{item.meta}</div>
          </div>
        ))}
      </div>

      {/* Severity Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 bg-[#121C27] border border-red-500/30">
          <div className="text-xs uppercase text-red-300 font-bold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            Високий ризик / Атаки
          </div>
          <div className="font-mono text-3xl font-bold text-white mt-2">{highCount}</div>
        </div>
        <div className="p-5 bg-[#121C27] border border-amber-500/30">
          <div className="text-xs uppercase text-amber-300 font-bold">Підозрілі події</div>
          <div className="font-mono text-3xl font-bold text-white mt-2">{medCount}</div>
        </div>
        <div className="p-5 bg-[#121C27] border border-white/10">
          <div className="text-xs uppercase text-[#3FDBFD] font-bold">Інформаційні події</div>
          <div className="font-mono text-3xl font-bold text-white mt-2">{infoCount}</div>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="p-6 bg-[#121C27] border border-white/10 overflow-x-auto">
        <h2 className="text-sm font-bold uppercase tracking-wider text-white mb-4">
          Останні події журналу безпеки ({data.logs.length})
        </h2>

        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-white/50 uppercase">
              <th className="py-2.5 pr-3">Час (UTC)</th>
              <th className="py-2.5 pr-3">Подія</th>
              <th className="py-2.5 pr-3">Рівень</th>
              <th className="py-2.5 pr-3">IP</th>
              <th className="py-2.5 pr-3">Шлях</th>
              <th className="py-2.5">Деталі</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {data.logs.map((log) => (
              <tr key={log.id} className="hover:bg-white/[0.02]">
                <td className="py-2.5 pr-3 font-mono text-white/55 whitespace-nowrap">{log.created_at}</td>
                <td className="py-2.5 pr-3 font-mono font-bold text-white whitespace-nowrap">{log.event_type}</td>
                <td className="py-2.5 pr-3">
                  <span
                    className={`px-2 py-0.5 text-[10px] font-bold uppercase ${
                      log.severity === 'high'
                        ? 'bg-red-500/20 text-red-300'
                        : log.severity === 'medium'
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'bg-[#00B8D9]/20 text-[#3FDBFD]'
                    }`}
                  >
                    {log.severity}
                  </span>
                </td>
                <td className="py-2.5 pr-3 font-mono text-[#3FDBFD]">{log.ip}</td>
                <td className="py-2.5 pr-3 font-mono text-white/65 max-w-[180px] truncate">{log.path}</td>
                <td className="py-2.5 text-white/80 max-w-md truncate" title={log.details}>
                  {log.details}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
