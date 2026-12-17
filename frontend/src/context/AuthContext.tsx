import React, { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, Outlet } from 'react-router-dom';
import { apiFetch } from '../lib/api';

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  language: string;
  theme: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updatePreferences: (prefs: { language?: string; theme?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    apiFetch<AuthUser>('/api/auth/me', { skipAuthRedirect: true })
      .then((u) => {
        if (active) setUser(u);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    const u = await apiFetch<AuthUser>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuthRedirect: true,
    });
    setUser(u);
  };

  const register = async (name: string, email: string, password: string) => {
    const u = await apiFetch<AuthUser>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
      skipAuthRedirect: true,
    });
    setUser(u);
  };

  const logout = async () => {
    await apiFetch('/api/auth/logout', { method: 'POST', skipAuthRedirect: true });
    setUser(null);
  };

  const updatePreferences = async (prefs: { language?: string; theme?: string }) => {
    const u = await apiFetch<AuthUser>('/api/me', {
      method: 'PATCH',
      body: JSON.stringify(prefs),
    });
    setUser(u);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, updatePreferences }}>
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export const ProtectedRoute: React.FC = () => {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center zellige-bg text-[#201C38]">
        <div className="glass-card px-6 py-4 text-sm font-medium">Chargement...</div>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  return <Outlet />;
};
