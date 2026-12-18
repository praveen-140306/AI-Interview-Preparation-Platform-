import React, { useState, useRef, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useTheme, THEME_OPTIONS } from '../context/ThemeContext';
import {
  BrainCircuit,
  Sun,
  Moon,
  LogOut,
  FileText,
  Briefcase,
  Play,
  Menu,
  Search,
  Palette,
  Check,
  ChevronDown,
  Sparkles
} from 'lucide-react';

interface NavbarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  openAuthModal: () => void;
  openQuickJump: () => void;
  toggleMobileMenu: () => void;
  hasResume: boolean;
  hasJd: boolean;
}

export const Navbar: React.FC<NavbarProps> = ({
  setActiveTab,
  openAuthModal,
  openQuickJump,
  toggleMobileMenu,
  hasResume,
  hasJd
}) => {
  const { user, logout } = useAuth();
  const { theme, setTheme, isDarkMode } = useTheme();
  const [isThemeMenuOpen, setIsThemeMenuOpen] = useState(false);
  const themeMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target as Node)) {
        setIsThemeMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const currentThemeOption = THEME_OPTIONS.find(t => t.id === theme) || THEME_OPTIONS[0];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-slate-200/90 dark:border-slate-800/90 bg-white/90 dark:bg-slate-900/90 backdrop-blur-xl transition-colors duration-300 shadow-xs">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 sm:h-18 gap-2">
          {/* Left: Mobile Menu + Brand */}
          <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
            <button
              type="button"
              onClick={toggleMobileMenu}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 rounded-xl text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className="flex items-center gap-3 text-left group min-w-0"
            >
              <div className="w-10 h-10 rounded-2xl theme-accent-btn flex items-center justify-center text-white shadow-md shadow-teal-600/20 group-hover:scale-105 transition-transform shrink-0">
                <BrainCircuit className="w-5 h-5" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-lg sm:text-xl tracking-tight text-slate-900 dark:text-white font-heading truncate">
                    InterviewPrep
                  </span>
                  <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-full bg-teal-50 dark:bg-teal-500/15 text-teal-700 dark:text-teal-300 border border-teal-200 dark:border-teal-500/30">
                    <Sparkles className="w-2.5 h-2.5" />
                    Coach
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 hidden sm:block truncate">
                  Easy, guided interview practice
                </p>
              </div>
            </button>
          </div>

          {/* Center: Quick Jump Search + Status Pills */}
          <div className="hidden md:flex items-center gap-2.5">
            <button
              type="button"
              onClick={openQuickJump}
              className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 dark:text-slate-300 bg-slate-100/90 dark:bg-slate-800/90 hover:bg-slate-200/80 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-all min-w-[190px] justify-between"
              title="Quick jump to any tool (Ctrl+K)"
            >
              <span className="flex items-center gap-2">
                <Search className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" />
                <span>Quick jump...</span>
              </span>
              <kbd className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-white dark:bg-slate-700 text-slate-500 dark:text-slate-300 border border-slate-200 dark:border-slate-600">
                Ctrl+K
              </kbd>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`hidden xl:flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                hasResume
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                  : 'bg-amber-50 dark:bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-500/30 hover:bg-amber-100/70'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>{hasResume ? 'Resume Ready' : 'Add Resume'}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('upload')}
              className={`hidden xl:flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border transition-all ${
                hasJd
                  ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                  : 'bg-sky-50 dark:bg-sky-500/10 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-sky-500/30 hover:bg-sky-100/70'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              <span>{hasJd ? 'Job Ready' : 'Add Job Role'}</span>
            </button>
          </div>

          {/* Right: Quick Start, Theme Selector, User */}
          <div className="flex items-center gap-2">
            {/* Mobile Quick Jump icon */}
            <button
              type="button"
              onClick={openQuickJump}
              aria-label="Quick search navigation"
              className="md:hidden p-2.5 rounded-xl text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              <Search className="w-4 h-4" />
            </button>

            {/* Primary Easy-Access Action */}
            <button
              type="button"
              onClick={() => setActiveTab('mock')}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-white theme-accent-btn hover:opacity-95 shadow-sm shadow-teal-600/20 transition-all"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Start Mock</span>
            </button>

            {/* Theme Picker Dropdown */}
            <div className="relative" ref={themeMenuRef}>
              <button
                type="button"
                onClick={() => setIsThemeMenuOpen(prev => !prev)}
                aria-label="Change color theme"
                aria-expanded={isThemeMenuOpen}
                className="flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-500/50 transition-all"
                title="Change Theme"
              >
                {isDarkMode ? (
                  <Moon className="w-4 h-4 text-sky-400" />
                ) : (
                  <Sun className="w-4 h-4 text-amber-500" />
                )}
                <span className="hidden sm:inline">{currentThemeOption.label}</span>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 hidden sm:inline" />
              </button>

              {isThemeMenuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl p-2 z-50 space-y-1">
                  <div className="px-2.5 py-1.5 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    <Palette className="w-3.5 h-3.5" />
                    <span>Choose Theme</span>
                  </div>
                  {THEME_OPTIONS.map((option) => {
                    const selected = theme === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        onClick={() => {
                          setTheme(option.id);
                          setIsThemeMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors ${
                          selected
                            ? 'bg-teal-50 dark:bg-teal-500/15 text-teal-800 dark:text-teal-200'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-4 h-4 rounded-full border border-black/10 shrink-0"
                            style={{ backgroundColor: option.swatch }}
                          />
                          <div>
                            <p className="text-xs font-bold leading-tight">{option.label}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{option.description}</p>
                          </div>
                        </div>
                        {selected && <Check className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {user ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="flex items-center gap-2 p-1.5 sm:pr-3 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-teal-500/50 transition-all text-xs font-semibold text-slate-800 dark:text-slate-100"
                  title="Profile & Goals"
                >
                  <div className="w-7 h-7 rounded-lg theme-accent-btn text-white font-bold flex items-center justify-center text-xs">
                    {user.name ? user.name[0].toUpperCase() : 'U'}
                  </div>
                  <span className="hidden sm:inline max-w-[110px] truncate">{user.name || 'Candidate'}</span>
                </button>
                <button
                  type="button"
                  onClick={logout}
                  className="p-2 rounded-xl text-slate-500 hover:text-rose-600 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-rose-400/50 transition-all"
                  title="Sign Out"
                  aria-label="Sign Out"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={openAuthModal}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white theme-accent-btn hover:opacity-95 shadow-sm transition-all"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
