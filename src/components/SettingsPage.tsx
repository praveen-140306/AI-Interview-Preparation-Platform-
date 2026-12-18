import React from 'react';
import { useTheme, THEME_OPTIONS } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { Settings, Palette, Shield, Check, LogOut } from 'lucide-react';

export const SettingsPage: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuth();

  return (
    <div className="space-y-6 max-w-3xl mx-auto">
      <div className="p-6 rounded-3xl theme-hero text-white shadow-lg space-y-2">
        <h2 className="text-2xl font-extrabold flex items-center gap-2 font-heading">
          <Settings className="w-6 h-6" />
          Workspace Settings
        </h2>
        <p className="text-sm text-white/90">
          Manage your appearance preferences and session security.
        </p>
      </div>

      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Palette className="w-5 h-5 text-teal-600 dark:text-teal-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white font-heading">
            Color Theme (Light & Dark Modes)
          </h3>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {THEME_OPTIONS.map((opt) => {
            const selected = theme === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTheme(opt.id)}
                className={`p-3.5 rounded-2xl border text-left flex items-center justify-between transition-all ${
                  selected
                    ? 'border-teal-500 bg-teal-50/70 dark:bg-teal-500/15 ring-2 ring-teal-500/30'
                    : 'border-slate-200 dark:border-slate-700 hover:border-teal-400'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span
                    className="w-6 h-6 rounded-full border border-black/10 shrink-0"
                    style={{ backgroundColor: opt.swatch }}
                  />
                  <div>
                    <p className="text-sm font-bold text-slate-900 dark:text-white">{opt.label}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{opt.description}</p>
                  </div>
                </div>
                {selected && <Check className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-sky-600 dark:text-sky-400" />
          <h3 className="text-base font-bold text-slate-900 dark:text-white font-heading">
            Account & Session Security
          </h3>
        </div>
        <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 space-y-1">
          <p>
            Signed in as: <strong>{user?.email}</strong> ({user?.role || 'user'})
          </p>
          <p className="text-slate-500 dark:text-slate-400">
            All resumes, job descriptions, vector embeddings, and interview reports are strictly isolated to your account via JWT authentication.
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-500/15 hover:bg-rose-100 dark:hover:bg-rose-500/25 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-500/30 font-bold text-xs inline-flex items-center gap-2 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          <span>Sign Out of This Device</span>
        </button>
      </div>
    </div>
  );
};
