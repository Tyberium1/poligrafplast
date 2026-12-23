import React, { useEffect, useState } from 'react';
import { Plus, Save, Trash2 } from 'lucide-react';
import { api } from '../../api';
import { useToast } from '../ToastProvider';
import type { FilmMaterial, SiteSettings } from '../../types';

export const CalculatorTab: React.FC = () => {
  const [materials, setMaterials] = useState<FilmMaterial[]>([]);
  const [settings, setSettings] = useState<SiteSettings>({});
  const [savingSettings, setSavingSettings] = useState(false);
  const { notify } = useToast();
  const [newMat, setNewMat] = useState({
    code: '',
    name_uk: '',
    name_ru: '',
    density: '920',
    price_per_kg: '180',
    typical_thickness: '20–60 мкм',
  });

  const load = async () => {
    const [mRes, sRes] = await Promise.all([api.getMaterials(), api.getSettings()]);
    setMaterials(mRes.materials);
    setSettings(sRes.settings);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleSaveEconomy = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await api.updateSettings({
        min_order_kg: settings.min_order_kg || '50',
        usd_rate: settings.usd_rate || '41.5',
        print_surcharge_pct: settings.print_surcharge_pct || '18',
        waste_allowance_pct: settings.waste_allowance_pct || '5',
      });
      notify('Економічні параметри калькулятора оновлено');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleUpdateMat = async (m: FilmMaterial) => {
    await api.updateMaterial(m.id, m);
    notify(`Матеріал ${m.code} збережено`);
    await load();
  };

  const handleCreateMat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMat.code || !newMat.name_uk) return;
    await api.createMaterial({
      code: newMat.code,
      name_uk: newMat.name_uk,
      name_ru: newMat.name_ru || newMat.name_uk,
      density: Number(newMat.density),
      price_per_kg: Number(newMat.price_per_kg),
      typical_thickness: newMat.typical_thickness,
      is_active: 1,
    });
    setNewMat({
      code: '',
      name_uk: '',
      name_ru: '',
      density: '920',
      price_per_kg: '180',
      typical_thickness: '20–60 мкм',
    });
    await load();
  };

  const handleDeleteMat = async (id: number) => {
    if (!window.confirm('Видалити цей матеріал із калькулятора?')) return;
    await api.deleteMaterial(id);
    await load();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wide">
          Калькулятор і довідник матеріалів
        </h1>
        <p className="text-sm text-white/60 mt-1">
          Керуйте щільністю полімерів (кг/м³), базовими ставками за кілограм та параметрами розрахунку.
        </p>
      </div>

      {/* Global Calculator Economic Params */}
      <form
        onSubmit={handleSaveEconomy}
        className="p-6 bg-[#121C27] border border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end text-xs"
      >
        <div>
          <label className="block text-white/60 uppercase mb-1.5">Мін. замовлення (кг)</label>
          <input
            type="number"
            value={settings.min_order_kg || '50'}
            onChange={(e) => setSettings({ ...settings, min_order_kg: e.target.value })}
            className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white font-mono"
          />
        </div>
        <div>
          <label className="block text-white/60 uppercase mb-1.5">Курс USD (₴)</label>
          <input
            type="number"
            step="0.1"
            value={settings.usd_rate || '41.5'}
            onChange={(e) => setSettings({ ...settings, usd_rate: e.target.value })}
            className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white font-mono"
          />
        </div>
        <div>
          <label className="block text-white/60 uppercase mb-1.5">Націнка флексодруку (%)</label>
          <input
            type="number"
            value={settings.print_surcharge_pct || '18'}
            onChange={(e) => setSettings({ ...settings, print_surcharge_pct: e.target.value })}
            className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white font-mono"
          />
        </div>
        <div>
          <label className="block text-white/60 uppercase mb-1.5">Технічний запас (%)</label>
          <input
            type="number"
            value={settings.waste_allowance_pct || '5'}
            onChange={(e) => setSettings({ ...settings, waste_allowance_pct: e.target.value })}
            className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white font-mono"
          />
        </div>
        <button
          type="submit"
          disabled={savingSettings}
          className="h-10 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{savingSettings ? '...' : 'Зберегти'}</span>
        </button>
      </form>

      {/* Materials Table */}
      <div className="p-6 bg-[#121C27] border border-white/10 overflow-x-auto">
        <h2 className="text-sm font-bold tracking-wider text-white mb-4">
          ПОЛІМЕРНІ ПЛІВКИ ТА ЩІЛЬНОСТІ (ρ)
        </h2>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/10 text-white/50 uppercase">
              <th className="py-2 pr-3">Код</th>
              <th className="py-2 pr-3">Назва (UA)</th>
              <th className="py-2 pr-3">Щільність (кг/м³)</th>
              <th className="py-2 pr-3">Ціна (₴/кг)</th>
              <th className="py-2 pr-3">Товщина</th>
              <th className="py-2 pr-3">Актив.</th>
              <th className="py-2 text-right">Дії</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {materials.map((m) => (
              <tr key={m.id}>
                <td className="py-2.5 pr-3 font-mono font-bold text-[#3FDBFD]">{m.code}</td>
                <td className="py-2.5 pr-3">
                  <input
                    value={m.name_uk}
                    onChange={(e) =>
                      setMaterials((prev) =>
                        prev.map((x) => (x.id === m.id ? { ...x, name_uk: e.target.value } : x))
                      )
                    }
                    className="w-full min-w-[220px] h-9 px-2.5 bg-[#0D141C] border border-white/15 text-white"
                  />
                </td>
                <td className="py-2.5 pr-3">
                  <input
                    type="number"
                    value={m.density}
                    onChange={(e) =>
                      setMaterials((prev) =>
                        prev.map((x) =>
                          x.id === m.id ? { ...x, density: Number(e.target.value) } : x
                        )
                      )
                    }
                    className="w-24 h-9 px-2.5 bg-[#0D141C] border border-white/15 text-white font-mono"
                  />
                </td>
                <td className="py-2.5 pr-3">
                  <input
                    type="number"
                    value={m.price_per_kg}
                    onChange={(e) =>
                      setMaterials((prev) =>
                        prev.map((x) =>
                          x.id === m.id ? { ...x, price_per_kg: Number(e.target.value) } : x
                        )
                      )
                    }
                    className="w-24 h-9 px-2.5 bg-[#0D141C] border border-white/15 text-white font-mono"
                  />
                </td>
                <td className="py-2.5 pr-3">
                  <input
                    value={m.typical_thickness}
                    onChange={(e) =>
                      setMaterials((prev) =>
                        prev.map((x) =>
                          x.id === m.id ? { ...x, typical_thickness: e.target.value } : x
                        )
                      )
                    }
                    className="w-28 h-9 px-2.5 bg-[#0D141C] border border-white/15 text-white font-mono"
                  />
                </td>
                <td className="py-2.5 pr-3">
                  <input
                    type="checkbox"
                    checked={Boolean(m.is_active)}
                    onChange={(e) =>
                      setMaterials((prev) =>
                        prev.map((x) =>
                          x.id === m.id ? { ...x, is_active: e.target.checked ? 1 : 0 } : x
                        )
                      )
                    }
                    className="accent-[#00B8D9]"
                  />
                </td>
                <td className="py-2.5 text-right whitespace-nowrap space-x-2">
                  <button
                    type="button"
                    onClick={() => handleUpdateMat(m)}
                    className="px-3 py-1.5 bg-[#2A92A9] hover:bg-[#00B8D9] text-white hover:text-[#0D141C] font-bold uppercase cursor-pointer"
                  >
                    OK
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteMat(m.id)}
                    className="p-1.5 border border-white/15 hover:border-red-500 text-white/60 hover:text-red-400 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Add New Material Row */}
        <form
          onSubmit={handleCreateMat}
          className="mt-6 pt-5 border-t border-white/10 grid grid-cols-2 sm:grid-cols-6 gap-3 items-end text-xs"
        >
          <div>
            <label className="block text-white/50 mb-1">Код (напр. PVC)</label>
            <input
              required
              value={newMat.code}
              onChange={(e) => setNewMat({ ...newMat, code: e.target.value })}
              className="w-full h-9 px-2.5 bg-[#0D141C] border border-white/20 text-white font-mono uppercase"
            />
          </div>
          <div className="col-span-2">
            <label className="block text-white/50 mb-1">Назва матеріалу (UA)</label>
            <input
              required
              value={newMat.name_uk}
              onChange={(e) => setNewMat({ ...newMat, name_uk: e.target.value })}
              className="w-full h-9 px-2.5 bg-[#0D141C] border border-white/20 text-white"
            />
          </div>
          <div>
            <label className="block text-white/50 mb-1">Щільність кг/м³</label>
            <input
              type="number"
              required
              value={newMat.density}
              onChange={(e) => setNewMat({ ...newMat, density: e.target.value })}
              className="w-full h-9 px-2.5 bg-[#0D141C] border border-white/20 text-white font-mono"
            />
          </div>
          <div>
            <label className="block text-white/50 mb-1">Ціна ₴/кг</label>
            <input
              type="number"
              required
              value={newMat.price_per_kg}
              onChange={(e) => setNewMat({ ...newMat, price_per_kg: e.target.value })}
              className="w-full h-9 px-2.5 bg-[#0D141C] border border-white/20 text-white font-mono"
            />
          </div>
          <button
            type="submit"
            className="h-9 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] font-bold uppercase flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Додати</span>
          </button>
        </form>
      </div>
    </div>
  );
};
