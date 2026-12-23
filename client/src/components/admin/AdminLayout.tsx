import React, { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Inbox,
  Package,
  Calculator,
  Settings,
  ShieldAlert,
  LogOut,
  ExternalLink,
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { AdminLogin } from './AdminLogin';
import { DashboardTab } from './DashboardTab';
import { LeadsTab } from './LeadsTab';
import { ProductsTab } from './ProductsTab';
import { CalculatorTab } from './CalculatorTab';
import { SettingsTab } from './SettingsTab';
import { SecurityTab } from './SecurityTab';
import { api } from '../../api';

type AdminTabId = 'dashboard' | 'leads' | 'products' | 'calculator' | 'security' | 'settings';

export const AdminLayout: React.FC<{ onBackToSite: () => void }> = ({ onBackToSite }) => {
  const [authed, setAuthed] = useState<boolean>(false);
  const [checking, setChecking] = useState<boolean>(true);
  const [user, setUser] = useState<{ username: string; full_name: string } | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTabId>('dashboard');

  const verifySession = async () => {
    try {
      const res = await api.me();
      setUser(res.user);
      setAuthed(true);
    } catch {
      setAuthed(false);
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    verifySession();
  }, []);

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0D141C] text-white flex items-center justify-center text-sm">
        Перевірка захищеної сесії...
      </div>
    );
  }

  if (!authed) {
    return <AdminLogin onSuccess={() => verifySession()} onBackToSite={onBackToSite} />;
  }

  const navItems: Array<{ id: AdminTabId; label: string; icon: React.ComponentType<any> }> = [
    { id: 'dashboard', label: 'Дашборд', icon: LayoutDashboard },
    { id: 'leads', label: 'Заявки CRM', icon: Inbox },
    { id: 'products', label: 'Продукція', icon: Package },
    { id: 'calculator', label: 'Калькулятор', icon: Calculator },
    { id: 'security', label: 'Безпека', icon: ShieldAlert },
    { id: 'settings', label: 'Контент і FAQ', icon: Settings },
  ];

  const handleLogout = async () => {
    await api.logout().catch(() => {});
    setAuthed(false);
  };

  return (
    <div className="min-h-screen bg-[#0B1117] text-white flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#0D141C] border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between shrink-0">
        <div>
          <div className="p-5 border-b border-white/10">
            <BrandLogo size="sm" subtitle="ADMIN PANEL" />
          </div>

          <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-3 px-4 py-3 text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#00B8D9] text-[#0D141C]'
                      : 'text-white/75 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-white/10 space-y-2 hidden lg:block">
          <div className="text-xs text-white/50 truncate px-2">
            {user?.full_name || user?.username}
          </div>
          <button
            type="button"
            onClick={onBackToSite}
            className="w-full flex items-center justify-center gap-2 py-2.5 border border-white/20 hover:border-[#00B8D9] text-xs font-bold uppercase text-white/85 hover:text-[#3FDBFD] cursor-pointer"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>На сайт</span>
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 py-2 text-xs text-white/50 hover:text-red-400 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Вийти</span>
          </button>
        </div>
      </aside>

      {/* Main Area */}
      <main className="flex-1 min-w-0">
        <div className="lg:hidden px-4 py-3 border-b border-white/10 bg-[#0D141C] flex items-center justify-between">
          <button
            type="button"
            onClick={onBackToSite}
            className="text-xs font-bold uppercase text-[#3FDBFD] flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            На сайт
          </button>
          <button type="button" onClick={handleLogout} className="text-xs text-white/60">
            Вийти
          </button>
        </div>

        <div className="p-5 sm:p-8 lg:p-10 max-w-[1360px]">
          {activeTab === 'dashboard' && <DashboardTab onGoToLeads={() => setActiveTab('leads')} />}
          {activeTab === 'leads' && <LeadsTab />}
          {activeTab === 'products' && <ProductsTab />}
          {activeTab === 'calculator' && <CalculatorTab />}
          {activeTab === 'security' && <SecurityTab />}
          {activeTab === 'settings' && <SettingsTab />}
        </div>
      </main>
    </div>
  );
};
