import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppTheme = 'light' | 'ocean' | 'warm' | 'dark';

interface ThemeOption {
  id: AppTheme;
  label: string;
  description: string;
  swatch: string;
}

export const THEME_OPTIONS: ThemeOption[] = [
  { id: 'light', label: 'Clean Daylight', description: 'Crisp & bright (Default)', swatch: '#0d9488' },
  { id: 'ocean', label: 'Ocean Breeze', description: 'Calm sky & sea tones', swatch: '#0284c7' },
  { id: 'warm', label: 'Warm Paper', description: 'Soft eye-comfort cream', swatch: '#d97706' },
  { id: 'dark', label: 'Midnight Focus', description: 'Low-glare dark mode', swatch: '#38bdf8' },
];

interface ThemeContextType {
  theme: AppTheme;
  setTheme: (theme: AppTheme) => void;
  isDarkMode: boolean;
  toggleDarkMode: () => void;
}

const ThemeContext = createContext<ThemeContextType | undefined>(undefined);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<AppTheme>(() => {
    const saved = localStorage.getItem('app_theme') as AppTheme | null;
    if (saved && ['light', 'ocean', 'warm', 'dark'].includes(saved)) {
      return saved;
    }
    return 'light';
  });

  const isDarkMode = theme === 'dark';

  useEffect(() => {
    const root = document.documentElement;
    root.setAttribute('data-theme', theme);
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('app_theme', theme);
    localStorage.setItem('theme', isDarkMode ? 'dark' : 'light');
  }, [theme, isDarkMode]);

  const setTheme = (nextTheme: AppTheme) => setThemeState(nextTheme);
  const toggleDarkMode = () => setThemeState(prev => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider value={{ theme, setTheme, isDarkMode, toggleDarkMode }}>
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => {
  const context = useContext(ThemeContext);
  if (!context) throw new Error('useTheme must be used within ThemeProvider');
  return context;
};
