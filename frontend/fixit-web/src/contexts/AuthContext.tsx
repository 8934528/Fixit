import React, { createContext, useContext, useEffect, useState } from 'react';
import type { RoleName, UserProfile } from '../types/models';
import {
  authApi,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  saveAuthSession,
  usersApi,
} from '../services/api';

interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (...roles: RoleName[]) => boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => getStoredUser());
  const [isLoading, setIsLoading] = useState<boolean>(true);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      setIsLoading(false);
      return;
    }

    usersApi
      .getMe()
      .then((profile) => {
        setUser(profile);
        localStorage.setItem('fixit_user', JSON.stringify(profile));
      })
      .catch(() => {
        clearAuthSession();
        setUser(null);
      })
      .finally(() => setIsLoading(false));

    const handleUnauthorized = () => {
      clearAuthSession();
      setUser(null);
    };

    window.addEventListener('fixit:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('fixit:unauthorized', handleUnauthorized);
  }, []);

  const login = async (email: string, password: string): Promise<UserProfile> => {
    const authRes = await authApi.login(email, password);
    saveAuthSession(authRes);
    setUser(authRes.user);
    return authRes.user;
  };

  const logout = async (): Promise<void> => {
    try {
      await authApi.logout();
    } catch {
      // Ignore logout network error and clear local session
    } finally {
      clearAuthSession();
      setUser(null);
    }
  };

  const refreshProfile = async (): Promise<void> => {
    const profile = await usersApi.getMe();
    setUser(profile);
    localStorage.setItem('fixit_user', JSON.stringify(profile));
  };

  const hasRole = (...roles: RoleName[]): boolean => {
    if (!user) return false;
    return roles.some((r) => user.roles.includes(r));
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        login,
        logout,
        refreshProfile,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

