import type { BootstrapData, CalcSnapshot, FaqItem, FilmMaterial, Lead, Product, SiteSettings } from './types';

// Secure API client:
// - Uses HttpOnly SameSite=Strict session cookies (ZERO tokens stored in localStorage!)
// - Sends X-Requested-With header for CSRF protection on every API request
async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...((options.headers as Record<string, string>) || {}),
  };
  const res = await fetch(url, {
    ...options,
    credentials: 'same-origin',
    headers,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export interface SecurityAuditLog {
  id: number;
  event_type: string;
  severity: 'info' | 'medium' | 'high';
  ip: string;
  path: string;
  user_agent: string;
  details: string;
  created_at: string;
}

export interface SecurityLogsResponse {
  logs: SecurityAuditLog[];
  summary: Array<{ severity: string; count: number }>;
  topEvents: Array<{ event_type: string; count: number }>;
  posture: {
    httpsEnabled: boolean;
    httpsPort: number;
    forceHttps: boolean;
    httpOnlyCookie: boolean;
    sameSiteStrict: boolean;
    passwordHashAlgo: string;
    csrfProtection: boolean;
    strictCsp: boolean;
    rateLimiting: boolean;
    uploadMagicBytesCheck: boolean;
    uploadMaxBytesMb: number;
    ipAllowlistActive: boolean;
  };
}

export const api = {
  // Public
  bootstrap: () => request<BootstrapData>('/api/bootstrap'),
  submitLead: (payload: {
    type?: string;
    name?: string;
    phone: string;
    email?: string;
    company?: string;
    message?: string;
    product_name?: string;
    calc_data?: CalcSnapshot | null;
  }) => request<{ ok: boolean; id: number }>('/api/leads', { method: 'POST', body: JSON.stringify(payload) }),
  logCalc: (payload: {
    material_code: string;
    mode: string;
    length_m: number;
    thickness_um: number;
    width_m: number;
    density: number;
    weight_kg: number;
    estimated_uah: number;
  }) => request<{ ok: boolean }>('/api/calc-log', { method: 'POST', body: JSON.stringify(payload) }),

  // Auth (HttpOnly Cookie Session)
  login: (username: string, password: string) =>
    request<{ ok: boolean; user: { id: number; username: string; full_name: string; role: string } }>(
      '/api/admin/login',
      { method: 'POST', body: JSON.stringify({ username, password }) }
    ),
  logout: () => request<{ ok: boolean }>('/api/admin/logout', { method: 'POST' }),
  me: () =>
    request<{ user: { id: number; username: string; full_name: string; role: string } }>(
      '/api/admin/me'
    ),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ ok: boolean }>('/api/admin/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  // Security Audit
  getSecurityLogs: () => request<SecurityLogsResponse>('/api/admin/security-logs'),

  // Dashboard
  dashboard: () =>
    request<{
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
    }>('/api/admin/dashboard'),

  // Leads
  getLeads: (params?: { status?: string; type?: string; q?: string }) => {
    const sp = new URLSearchParams();
    if (params?.status) sp.set('status', params.status);
    if (params?.type) sp.set('type', params.type);
    if (params?.q) sp.set('q', params.q);
    return request<{ leads: Lead[] }>(`/api/admin/leads?${sp.toString()}`);
  },
  updateLead: (id: number, data: { status?: string; manager_notes?: string }) =>
    request<{ lead: Lead }>(`/api/admin/leads/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteLead: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/leads/${id}`, { method: 'DELETE' }),

  // Products
  getProducts: () => request<{ products: Product[] }>('/api/admin/products'),
  createProduct: (data: Partial<Product>) =>
    request<{ product: Product }>('/api/admin/products', { method: 'POST', body: JSON.stringify(data) }),
  updateProduct: (id: number, data: Partial<Product>) =>
    request<{ product: Product }>(`/api/admin/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteProduct: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/products/${id}`, { method: 'DELETE' }),

  // Materials
  getMaterials: () => request<{ materials: FilmMaterial[] }>('/api/admin/materials'),
  createMaterial: (data: Partial<FilmMaterial>) =>
    request<{ material: FilmMaterial }>('/api/admin/materials', { method: 'POST', body: JSON.stringify(data) }),
  updateMaterial: (id: number, data: Partial<FilmMaterial>) =>
    request<{ material: FilmMaterial }>(`/api/admin/materials/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteMaterial: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/materials/${id}`, { method: 'DELETE' }),

  // FAQs
  getFaqs: () => request<{ faqs: FaqItem[] }>('/api/admin/faqs'),
  createFaq: (data: Partial<FaqItem>) =>
    request<{ faq: FaqItem }>('/api/admin/faqs', { method: 'POST', body: JSON.stringify(data) }),
  updateFaq: (id: number, data: Partial<FaqItem>) =>
    request<{ faq: FaqItem }>(`/api/admin/faqs/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteFaq: (id: number) =>
    request<{ ok: boolean }>(`/api/admin/faqs/${id}`, { method: 'DELETE' }),

  // Settings & Upload
  getSettings: () => request<{ settings: SiteSettings }>('/api/admin/settings'),
  updateSettings: (settings: Record<string, string>) =>
    request<{ settings: SiteSettings }>('/api/admin/settings', { method: 'PUT', body: JSON.stringify({ settings }) }),
  uploadImage: (filename: string, dataUrl: string) =>
    request<{ url: string }>('/api/admin/upload', { method: 'POST', body: JSON.stringify({ filename, dataUrl }) }),
};
