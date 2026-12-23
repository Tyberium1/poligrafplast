import React, { useEffect, useState } from 'react';
import { Plus, Pencil, Trash2, Upload, X, Save } from 'lucide-react';
import { api } from '../../api';
import { useToast } from '../ToastProvider';
import type { FilmMaterial, Product } from '../../types';

const PRESET_IMAGES = [
  { label: 'Doy-Pack Studio', url: '/images/cat-doypack.jpg' },
  { label: 'Flow-Pack & Rolls', url: '/images/cat-flowpack.jpg' },
  { label: 'Sachets & Grocery', url: '/images/cat-sachet-grocery.jpg' },
  { label: 'Flexo Press Hero', url: '/images/hero-flexo.jpg' },
  { label: 'Factory & Lab', url: '/images/factory-production.jpg' },
];

const EMPTY_FORM: Partial<Product> = {
  slug: '',
  category: 'pouches',
  title_uk: '',
  title_ru: '',
  subtitle_uk: '',
  subtitle_ru: '',
  description_uk: '',
  description_ru: '',
  image_url: '/images/cat-doypack.jpg',
  badge_uk: '',
  badge_ru: '',
  materials_spec: 'BOPP / PE',
  thickness_range: '25–90 мкм',
  min_order_kg: 50,
  default_material_code: 'BOPP',
  default_thickness: 30,
  default_width: 0.42,
  is_featured: 1,
  is_active: 1,
  sort_order: 10,
};

export const ProductsTab: React.FC = () => {
  const [products, setProducts] = useState<Product[]>([]);
  const [materials, setMaterials] = useState<FilmMaterial[]>([]);
  const [editing, setEditing] = useState<Partial<Product> | null>(null);
  const [uploading, setUploading] = useState(false);
  const { notify } = useToast();

  const load = async () => {
    const [pRes, mRes] = await Promise.all([api.getProducts(), api.getMaterials()]);
    setProducts(pRes.products);
    setMaterials(mRes.materials);
  };

  useEffect(() => {
    load().catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing.id) {
      await api.updateProduct(editing.id, editing);
      notify('Продукт оновлено');
    } else {
      await api.createProduct(editing);
      notify('Новий продукт додано до каталогу');
    }
    setEditing(null);
    await load();
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Видалити цю позицію каталогу?')) return;
    await api.deleteProduct(id);
    notify('Позицію видалено', 'info');
    await load();
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('Максимальний розмір зображення — 2 МБ', 'error');
      return;
    }
    setUploading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const res = await api.uploadImage(file.name, String(reader.result));
        setEditing((prev) => (prev ? { ...prev, image_url: res.url } : null));
        notify('Зображення завантажено');
      } catch (err: any) {
        notify(err.message || 'Помилка завантаження', 'error');
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white uppercase tracking-wide">
            Каталог продукції
          </h1>
          <p className="text-sm text-white/60 mt-1">
            Управління картками упаковки, фото, технічними характеристиками та прив’язкою до калькулятора.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditing({ ...EMPTY_FORM })}
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] text-xs font-bold uppercase tracking-wider cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          <span>Додати позицію</span>
        </button>
      </div>

      {/* Product Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {products.map((p) => (
          <div key={p.id} className="bg-[#121C27] border border-white/10 flex flex-col justify-between">
            <div>
              <div className="h-40 bg-[#0D141C] relative overflow-hidden">
                <img src={p.image_url} alt={p.title_uk} className="w-full h-full object-cover" />
                <span className="absolute top-3 left-3 px-2 py-0.5 bg-[#0D141C]/85 text-[#3FDBFD] font-mono text-[10px] uppercase">
                  {p.category}
                </span>
                {!p.is_active && (
                  <span className="absolute top-3 right-3 px-2 py-0.5 bg-red-600 text-white text-[10px] font-bold uppercase">
                    Приховано
                  </span>
                )}
              </div>
              <div className="p-5">
                <h3 className="font-bold text-white text-base">{p.title_uk}</h3>
                <p className="text-xs text-white/60 mt-1 line-clamp-2">{p.subtitle_uk}</p>
                <div className="mt-3 flex flex-wrap gap-2 font-mono text-[11px] text-[#7FB8C7]">
                  <span className="px-2 py-0.5 bg-[#0D141C] border border-white/10">
                    {p.materials_spec}
                  </span>
                  <span className="px-2 py-0.5 bg-[#0D141C] border border-white/10">
                    Кальк: {p.default_material_code} / {p.default_thickness}мкм
                  </span>
                </div>
              </div>
            </div>

            <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing({ ...p })}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-white/20 hover:border-[#00B8D9] text-xs text-white cursor-pointer"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>Редагувати</span>
              </button>
              <button
                type="button"
                onClick={() => handleDelete(p.id)}
                className="p-1.5 border border-white/20 hover:border-red-500 text-white/60 hover:text-red-400 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Editor Modal */}
      {editing && (
        <div className="fixed inset-0 z-[80] bg-black/80 flex items-center justify-center p-4 overflow-y-auto">
          <form
            onSubmit={handleSave}
            className="bg-[#121C27] border border-white/15 max-w-3xl w-full p-6 sm:p-8 space-y-5 max-h-[92vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <h2 className="text-lg font-bold text-white uppercase">
                {editing.id ? 'Редагувати продукт' : 'Новий продукт'}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="w-8 h-8 rounded-full border border-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-white/60 mb-1">Назва (UA) *</label>
                <input
                  required
                  value={editing.title_uk || ''}
                  onChange={(e) => setEditing({ ...editing, title_uk: e.target.value })}
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Название (RU)</label>
                <input
                  value={editing.title_ru || ''}
                  onChange={(e) => setEditing({ ...editing, title_ru: e.target.value })}
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Підзаголовок / Призначення (UA)</label>
                <input
                  value={editing.subtitle_uk || ''}
                  onChange={(e) => setEditing({ ...editing, subtitle_uk: e.target.value })}
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Подзаголовок (RU)</label>
                <input
                  value={editing.subtitle_ru || ''}
                  onChange={(e) => setEditing({ ...editing, subtitle_ru: e.target.value })}
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Опис (UA)</label>
                <textarea
                  rows={3}
                  value={editing.description_uk || ''}
                  onChange={(e) => setEditing({ ...editing, description_uk: e.target.value })}
                  className="w-full p-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Описание (RU)</label>
                <textarea
                  rows={3}
                  value={editing.description_ru || ''}
                  onChange={(e) => setEditing({ ...editing, description_ru: e.target.value })}
                  className="w-full p-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block text-white/60 mb-1">Категорія</label>
                <select
                  value={editing.category || 'pouches'}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full h-10 px-2.5 bg-[#0D141C] border border-white/20 text-white"
                >
                  <option value="pouches">Пакети</option>
                  <option value="rolls">Рулонна</option>
                  <option value="food">Харчова</option>
                  <option value="nonfood">Нехарчова</option>
                </select>
              </div>
              <div>
                <label className="block text-white/60 mb-1">Матеріали</label>
                <input
                  value={editing.materials_spec || ''}
                  onChange={(e) => setEditing({ ...editing, materials_spec: e.target.value })}
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Товщина</label>
                <input
                  value={editing.thickness_range || ''}
                  onChange={(e) => setEditing({ ...editing, thickness_range: e.target.value })}
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-white/60 mb-1">Бейдж (UA)</label>
                <input
                  value={editing.badge_uk || ''}
                  onChange={(e) =>
                    setEditing({ ...editing, badge_uk: e.target.value, badge_ru: e.target.value })
                  }
                  className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white"
                />
              </div>
            </div>

            {/* Calculator Pre-fill linkage */}
            <div className="p-4 bg-[#0D141C] border border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block text-[#3FDBFD] mb-1">Матеріал у калькуляторі</label>
                <select
                  value={editing.default_material_code || 'BOPP'}
                  onChange={(e) =>
                    setEditing({ ...editing, default_material_code: e.target.value })
                  }
                  className="w-full h-9 px-2 bg-[#121C27] border border-white/20 text-white"
                >
                  {materials.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.code} ({m.density} кг/м³)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[#3FDBFD] mb-1">Типова товщина (мкм)</label>
                <input
                  type="number"
                  value={editing.default_thickness ?? 30}
                  onChange={(e) =>
                    setEditing({ ...editing, default_thickness: Number(e.target.value) })
                  }
                  className="w-full h-9 px-2 bg-[#121C27] border border-white/20 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[#3FDBFD] mb-1">Типова ширина (м)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editing.default_width ?? 0.42}
                  onChange={(e) =>
                    setEditing({ ...editing, default_width: Number(e.target.value) })
                  }
                  className="w-full h-9 px-2 bg-[#121C27] border border-white/20 text-white font-mono"
                />
              </div>
            </div>

            {/* Image Selection & Direct Upload */}
            <div className="space-y-3 text-xs">
              <label className="block text-white/60">Зображення</label>
              <div className="flex flex-wrap gap-2">
                {PRESET_IMAGES.map((img) => (
                  <button
                    key={img.url}
                    type="button"
                    onClick={() => setEditing({ ...editing, image_url: img.url })}
                    className={`px-3 py-1.5 border cursor-pointer ${
                      editing.image_url === img.url
                        ? 'border-[#00B8D9] bg-[#00B8D9]/20 text-[#3FDBFD]'
                        : 'border-white/15 text-white/70'
                    }`}
                  >
                    {img.label}
                  </button>
                ))}
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-dashed border-[#00B8D9] text-[#3FDBFD] cursor-pointer hover:bg-[#00B8D9]/10">
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploading ? 'Завантаження...' : 'Завантажити файл'}</span>
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>
              <input
                value={editing.image_url || ''}
                onChange={(e) => setEditing({ ...editing, image_url: e.target.value })}
                placeholder="/images/cat-doypack.jpg або https://..."
                className="w-full h-10 px-3 bg-[#0D141C] border border-white/20 text-white font-mono"
              />
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-white/10">
              <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(editing.is_active)}
                  onChange={(e) => setEditing({ ...editing, is_active: e.target.checked ? 1 : 0 })}
                  className="accent-[#00B8D9]"
                />
                <span>Показувати на сайті</span>
              </label>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#00B8D9] hover:bg-[#3FDBFD] text-[#0D141C] text-xs font-bold uppercase tracking-wider cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Зберегти</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
