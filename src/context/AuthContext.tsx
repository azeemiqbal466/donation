import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest, setAuthToken } from '../services/api.ts';
import type { UserProfile } from '../types/index.ts';

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  unreadNotifications: number;
  currentPath: string;
  navigate: (path: string) => void;
  setSession: (user: UserProfile | null, token?: string | null) => void;
  refreshUser: () => Promise<void>;
  refreshUnreadCount: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');

  const navigate = useCallback((path: string) => {
    const normalized = path.startsWith('/') ? path : `/${path}`;
    if (window.location.pathname !== normalized) {
      window.history.pushState({}, '', normalized);
    }
    setCurrentPath(normalized);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshUnreadCount = useCallback(async () => {
    try {
      const data = await apiRequest<{ unreadCount: number }>('/api/notifications');
      setUnreadNotifications(data.unreadCount || 0);
    } catch {
      setUnreadNotifications(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiRequest<{ user: UserProfile }>('/api/auth/me');
      setUser(data.user);
      await refreshUnreadCount();
    } catch {
      setUser(null);
      setUnreadNotifications(0);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setSession = useCallback(
    (nextUser: UserProfile | null, token?: string | null) => {
      if (token !== undefined) {
        setAuthToken(token);
      }
      setUser(nextUser);
      if (nextUser) {
        refreshUnreadCount();
      } else {
        setUnreadNotifications(0);
      }
    },
    [refreshUnreadCount]
  );

  const logout = useCallback(async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST' });
    } catch {
      // Ignore network errors during logout
    }
    setAuthToken(null);
    setUser(null);
    setUnreadNotifications(0);
    navigate('/');
  }, [navigate]);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        unreadNotifications,
        currentPath,
        navigate,
        setSession,
        refreshUser,
        refreshUnreadCount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
