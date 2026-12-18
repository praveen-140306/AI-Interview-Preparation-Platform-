import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isInitializing: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (
    name: string,
    email: string,
    password: string,
    targetRole?: string,
    targetCompany?: string
  ) => Promise<void>;
  logout: () => void;
  updateUser: (updated: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('ai_interview_token'));
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(true);

  const logout = useCallback(() => {
    api.logout().finally(() => {
      localStorage.removeItem('ai_interview_token');
      setToken(null);
      setUser(null);
    });
  }, []);

  useEffect(() => {
    const handleUnauthorized = () => {
      logout();
    };
    window.addEventListener('auth:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('auth:unauthorized', handleUnauthorized);
  }, [logout]);

  useEffect(() => {
    let active = true;
    const restoreSession = async () => {
      if (!token) {
        if (active) {
          setUser(null);
          setIsInitializing(false);
        }
        return;
      }

      try {
        const fetchedUser = await api.getMe();
        if (active) {
          setUser(fetchedUser);
        }
      } catch {
        if (active) {
          localStorage.removeItem('ai_interview_token');
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setIsInitializing(false);
      }
    };

    restoreSession();
    return () => {
      active = false;
    };
  }, [token]);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const res = await api.login({ email, password });
      localStorage.setItem('ai_interview_token', res.token);
      setToken(res.token);
      setUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (
    name: string,
    email: string,
    password: string,
    targetRole?: string,
    targetCompany?: string
  ) => {
    setIsLoading(true);
    try {
      const res = await api.register({ name, email, password, targetRole, targetCompany });
      localStorage.setItem('ai_interview_token', res.token);
      setToken(res.token);
      setUser(res.user);
    } finally {
      setIsLoading(false);
    }
  };

  const updateUser = (updated: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...updated } : prev));
  };

  return (
    <AuthContext.Provider
      value={{ user, token, isLoading, isInitializing, login, register, logout, updateUser }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};
