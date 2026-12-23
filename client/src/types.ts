export type Lang = 'uk' | 'ru';

export interface FilmMaterial {
  id: number;
  code: string;
  name_uk: string;
  name_ru: string;
  density: number;
  price_per_kg: number;
  typical_thickness: string;
  description_uk: string;
  description_ru: string;
  is_omela_standard: number;
  is_active: number;
  sort_order: number;
}

export interface Product {
  id: number;
  slug: string;
  category: string;
  title_uk: string;
  title_ru: string;
  subtitle_uk: string;
  subtitle_ru: string;
  description_uk: string;
  description_ru: string;
  image_url: string;
  badge_uk: string;
  badge_ru: string;
  materials_spec: string;
  thickness_range: string;
  min_order_kg: number;
  default_material_code: string;
  default_thickness: number;
  default_width: number;
  is_featured: number;
  is_active: number;
  sort_order: number;
}

export interface FaqItem {
  id: number;
  question_uk: string;
  question_ru: string;
  answer_uk: string;
  answer_ru: string;
  sort_order: number;
  is_active: number;
}

export interface KpiStat {
  value: string;
  label_uk: string;
  label_ru: string;
}

export interface SiteSettings {
  company_name?: string;
  tagline_uk?: string;
  tagline_ru?: string;
  phone?: string;
  email?: string;
  address_uk?: string;
  address_ru?: string;
  work_hours_uk?: string;
  work_hours_ru?: string;
  min_order_kg?: string;
  usd_rate?: string;
  print_surcharge_pct?: string;
  waste_allowance_pct?: string;
  hero_phrases_uk?: string;
  hero_phrases_ru?: string;
  kpi_stats?: string;
  telegram_handle?: string;
  viber_phone?: string;
  [key: string]: string | undefined;
}

export interface BootstrapData {
  settings: SiteSettings;
  materials: FilmMaterial[];
  products: Product[];
  faqs: FaqItem[];
}

export interface CalcSnapshot {
  id?: string;
  timestamp?: string;
  mode: 'weight' | 'length' | 'multilayer';
  materialCode: string;
  materialName: string;
  lengthM: number;
  widthM: number;
  thicknessUm: number;
  density: number;
  weightKg: number;
  areaM2: number;
  gsm: number;
  rollsCount?: number;
  pouchesCount?: number;
  estimatedUah: number;
  estimatedUsd: number;
  withPrint: boolean;
  layers?: Array<{
    materialCode: string;
    materialName: string;
    thicknessUm: number;
    density: number;
  }>;
}

export interface Lead {
  id: number;
  type: 'quote' | 'calculator' | 'callback' | 'urgent';
  name: string;
  phone: string;
  email: string;
  company: string;
  message: string;
  product_name: string;
  calc_data: CalcSnapshot | null;
  status: 'new' | 'in_progress' | 'quoted' | 'completed' | 'rejected';
  manager_notes: string;
  created_at: string;
  updated_at: string;
}

export interface CalcPrefill {
  materialCode: string;
  thicknessUm: number;
  widthM: number;
  productName?: string;
}
