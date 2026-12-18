import React, { useState } from 'react';
import {
  LayoutDashboard,
  UploadCloud,
  Sparkles,
  Mic,
  History,
  ShieldCheck,
  Building2,
  User,
  UserCheck,
  X,
  CheckCircle2,
  ArrowRight,
  BookOpen,
  Settings,
  Activity,
  PanelLeftClose,
  PanelLeftOpen
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  hasResume: boolean;
  hasJd: boolean;
}

export interface SidebarMenuItem {
  id: string;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
  group: 'WORKSPACE' | 'PREPARATION' | 'PRACTICE' | 'RESOURCES' | 'ACCOUNT' | 'ADMIN';
  adminOnly?: boolean;
}

export const SIDEBAR_MENU_ITEMS: SidebarMenuItem[] = [
  {
    id: 'dashboard',
    label: 'Overview',
    hint: 'Progress & stats',
    icon: LayoutDashboard,
    group: 'WORKSPACE',
  },
  {
    id: 'upload',
    label: 'Resume & Job Role',
    hint: 'Upload PDF & JD',
    icon: UploadCloud,
    badge: 'Step 1',
    group: 'WORKSPACE',
  },
  {
    id: 'ats',
    label: 'Resume ATS Checker',
    hint: 'Match score & gaps',
    icon: ShieldCheck,
    group: 'PREPARATION',
  },
  {
    id: 'generate',
    label: 'Practice Questions',
    hint: 'RAG AI question studio',
    icon: Sparkles,
    group: 'PREPARATION',
  },
  {
    id: 'personal',
    label: 'My Story Bank',
    hint: 'Project & STAR stories',
    icon: UserCheck,
    group: 'PREPARATION',
  },
  {
    id: 'mock',
    label: 'Mock Interview',
    hint: 'Live Q&A + feedback',
    icon: Mic,
    badge: 'Live',
    group: 'PRACTICE',
  },
  {
    id: 'history',
    label: 'Interview History',
    hint: 'Past sessions & PDFs',
    icon: History,
    group: 'PRACTICE',
  },
  {
    id: 'company',
    label: 'Company Guides',
    hint: 'Company rubrics & tips',
    icon: Building2,
    group: 'RESOURCES',
  },
  {
    id: 'resources',
    label: 'Learning Resources',
    hint: 'Curated study tracks',
    icon: BookOpen,
    group: 'RESOURCES',
  },
  {
    id: 'profile',
    label: 'Profile & Goals',
    hint: 'Role & target company',
    icon: User,
    group: 'ACCOUNT',
  },
  {
    id: 'settings',
    label: 'Settings',
    hint: 'Theme & preferences',
    icon: Settings,
    group: 'ACCOUNT',
  },
  {
    id: 'admin',
    label: 'AI System Monitor',
    hint: 'RAG & DB telemetry',
    icon: Activity,
    badge: 'Admin',
    group: 'ADMIN',
    adminOnly: true,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  isMobileOpen,
  onCloseMobile,
  hasResume,
  hasJd,
}) => {
  const { user } = useAuth();
  const [isCollapsed, setIsCollapsed] = useState(false);

  const isAdmin = (user?.role || '').toLowerCase() === 'admin';

  const visibleItems = SIDEBAR_MENU_ITEMS.filter((item) => !item.adminOnly || isAdmin);
  const groups = Array.from(new Set(visibleItems.map((item) => item.group)));

  const handleSelect = (id: string) => {
    setActiveTab(id);
    onCloseMobile();
  };

  const renderNavContent = (collapsed: boolean) => (
    <div className="flex flex-col h-full justify-between gap-5">
      <div className="space-y-4">
        <div className="hidden lg:flex items-center justify-between px-2">
          {!collapsed && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
              Navigation
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors ml-auto"
          >
            {collapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {groups.map((group) => (
          <div key={group} className="space-y-1">
            {!collapsed && (
              <p className="px-3 text-[10px] font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-widest">
                {group}
              </p>
            )}
            {visibleItems
              .filter((item) => item.group === group)
              .map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={collapsed ? `${item.label} — ${item.hint}` : undefined}
                    onClick={() => handleSelect(item.id)}
                    className={`w-full flex items-center ${
                      collapsed ? 'justify-center px-2 py-2.5' : 'justify-between px-3 py-2.5'
                    } rounded-2xl text-left transition-all duration-150 ${
                      isActive
                        ? 'theme-accent-btn text-white shadow-sm shadow-teal-600/20'
                        : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-white' : 'text-teal-600 dark:text-teal-400'
                        }`}
                      />
                      {!collapsed && (
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-semibold leading-tight truncate">
                            {item.label}
                          </p>
                          <p
                            className={`text-[11px] truncate ${
                              isActive ? 'text-white/85' : 'text-slate-500 dark:text-slate-400'
                            }`}
                          >
                            {item.hint}
                          </p>
                        </div>
                      )}
                    </div>
                    {!collapsed && item.badge && !isActive && (
                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-500/30 shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </div>
        ))}
      </div>

      {!collapsed && (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-800 dark:text-slate-100">
              Prep Checklist
            </span>
            <span className="text-[11px] font-semibold text-teal-700 dark:text-teal-300">
              {(hasResume ? 1 : 0) + (hasJd ? 1 : 0)}/2 Ready
            </span>
          </div>

          <div className="space-y-1.5 text-xs">
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  hasResume ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'
                }`}
              />
              <span>Resume uploaded</span>
            </div>
            <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <CheckCircle2
                className={`w-4 h-4 shrink-0 ${
                  hasJd ? 'text-emerald-500' : 'text-slate-300 dark:text-slate-600'
                }`}
              />
              <span>Target job added</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleSelect(hasResume && hasJd ? 'mock' : 'upload')}
            className="w-full py-2 px-3 rounded-xl text-xs font-bold text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15 hover:bg-teal-100 dark:hover:bg-teal-500/25 border border-teal-200 dark:border-teal-500/30 flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>{hasResume && hasJd ? 'Go to Mock Interview' : 'Complete Setup'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Collapsible Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 bg-white/85 dark:bg-slate-900/85 border-r border-slate-200/90 dark:border-slate-800/90 p-3.5 backdrop-blur-lg transition-all duration-200 ${
          isCollapsed ? 'w-20' : 'w-72'
        }`}
      >
        <div className="sticky top-22 max-h-[calc(100vh-6.5rem)] overflow-y-auto pr-0.5">
          {renderNavContent(isCollapsed)}
        </div>
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-80 max-w-[85vw] bg-white dark:bg-slate-900 h-full p-5 overflow-y-auto shadow-2xl border-r border-slate-200 dark:border-slate-800 z-10">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-slate-200 dark:border-slate-800">
              <span className="font-heading font-extrabold text-base text-slate-900 dark:text-white">
                Menu
              </span>
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="p-2 rounded-xl text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {renderNavContent(false)}
          </aside>
        </div>
      )}

      {/* Mobile Bottom Quick-Access Bar */}
      <nav
        aria-label="Quick mobile navigation"
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-slate-900/95 border-t border-slate-200 dark:border-slate-800 backdrop-blur-lg px-2 py-1.5 flex items-center justify-around shadow-lg"
      >
        {[
          { id: 'dashboard', label: 'Overview', icon: LayoutDashboard },
          { id: 'upload', label: 'Upload', icon: UploadCloud },
          { id: 'mock', label: 'Mock', icon: Mic },
          { id: 'ats', label: 'ATS', icon: ShieldCheck },
          { id: 'history', label: 'History', icon: History },
        ].map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              className={`flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-colors ${
                isActive
                  ? 'text-teal-700 dark:text-teal-300 bg-teal-50 dark:bg-teal-500/15'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
