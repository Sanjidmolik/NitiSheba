import type { ReactNode } from 'react';
import {
  Bell,
  BookOpen,
  Building2,
  FileText,
  ClipboardList,
  Globe,
  Handshake,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Receipt,
  Scale,
  ShieldCheck,
  UserCog,
} from 'lucide-react';
import { copy } from '../i18n/translations';
import { PillNav } from '../components/common/PillNav';
import { ThemeToggle } from '../components/common/ThemeToggle';
import type { Language, User } from '../types';

export type WorkspaceTab =
  | 'overview'
  | 'rights'
  | 'properties'
  | 'rental-requests'
  | 'agreements'
  | 'payments'
  | 'disputes'
  | 'mediation'
  | 'messages'
  | 'notifications'
  | 'profile'
  | 'admin';

interface Props {
  user: User;
  lang: Language;
  activeTab: WorkspaceTab;
  unreadNotifications: number;
  unreadMessages: number;
  onSelectTab: (tab: WorkspaceTab) => void;
  onToggleLanguage: (lang: Language) => void;
  onGoPublicHome: () => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function WorkspaceLayout({
  user,
  lang,
  activeTab,
  unreadNotifications,
  unreadMessages,
  onSelectTab,
  onToggleLanguage,
  onGoPublicHome,
  onSignOut,
  children,
}: Props) {
  const t = copy[lang];

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof LayoutDashboard;
    badge?: number;
    roles?: User['role'][];
  }> = [
    { id: 'overview', label: t.workspace.overview, icon: LayoutDashboard },
    {
      id: 'properties',
      label: t.workspace.properties,
      icon: Building2,
      roles: ['landlord', 'tenant', 'admin'],
    },
    { id: 'rental-requests', label: lang === 'bn' ? 'ভাড়ার আবেদন' : 'Rental Requests', icon: ClipboardList, roles: ['tenant', 'landlord', 'admin'] },
    { id: 'agreements', label: t.workspace.agreements, icon: FileText },
    {
      id: 'payments',
      label: t.workspace.payments,
      icon: Receipt,
      roles: ['landlord', 'tenant', 'admin'],
    },
    { id: 'disputes', label: t.workspace.disputes, icon: Scale },
    { id: 'mediation', label: t.workspace.mediation, icon: Handshake },
    {
      id: 'messages',
      label: t.workspace.messages,
      icon: MessageSquare,
      badge: unreadMessages,
    },
    {
      id: 'notifications',
      label: t.workspace.notifications,
      icon: Bell,
      badge: unreadNotifications,
    },
    { id: 'rights', label: t.workspace.rights, icon: BookOpen },
    { id: 'profile', label: t.workspace.profile, icon: UserCog },
    {
      id: 'admin',
      label: t.workspace.adminPanel,
      icon: ShieldCheck,
      roles: ['admin'],
    },
  ];

  const visibleItems = navItems.filter((item) => !item.roles || item.roles.includes(user.role));

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-slate-900 flex flex-col">
      <header className="sticky top-0 z-30 h-16 bg-white border-b border-[#E5E2DC] px-6 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onGoPublicHome}
          className="no-glass flex items-center gap-2.5 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg bg-[#0F4C3A] text-white flex items-center justify-center">
            <Scale className="w-4 h-4" />
          </span>
          <span className="font-bold text-base tracking-tight text-slate-900">{t.brand}</span>
        </button>

        <div className="flex items-center gap-3 text-xs">
          <ThemeToggle lang={lang} />
          <span className="hidden sm:inline text-slate-600">
            <strong className="text-slate-900">{user.full_name}</strong> · {t.auth[user.role]}
          </span>
          <button
            type="button"
            onClick={() => onToggleLanguage(lang === 'en' ? 'bn' : 'en')}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E2DC] hover:border-[#0F4C3A] font-semibold cursor-pointer"
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E5E2DC] hover:border-red-300 hover:text-red-700 font-semibold cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.workspace.signOut}</span>
          </button>
        </div>
      </header>

      <div className="flex-1 max-w-[1320px] w-full mx-auto flex flex-col lg:flex-row">
        <aside className="lg:w-64 shrink-0 border-b lg:border-b-0 lg:border-r border-[#E5E2DC] bg-white p-3 lg:p-4 overflow-x-auto">
          <PillNav
            orientation="sidebar"
            ariaLabel="Workspace Navigation"
            className="w-full"
            activeId={activeTab}
            onSelect={(id) => onSelectTab(id as WorkspaceTab)}
            items={visibleItems.map((item) => {
              const Icon = item.icon;
              return {
                id: item.id,
                content: (
                  <>
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span>{item.label}</span>
                    </span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="pill-badge font-mono-tabular text-[11px] px-1.5 py-0.5 rounded">
                        {item.badge}
                      </span>
                    )}
                  </>
                ),
              };
            })}
          />
        </aside>

        <main className="flex-1 p-6 lg:p-8 min-w-0">{children}</main>
      </div>
    </div>
  );
}
