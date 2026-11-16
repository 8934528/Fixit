import React, { useEffect, useState } from 'react';
import type { RoleName, UserProfile } from '../types/models';
import {
  authApi,
  clearAuthSession,
  getStoredToken,
  getStoredUser,
  saveAuthSession,
  usersApi,
} from '../services/api';
import { AuthContext, type RegisterPayload } from './AuthContext';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => getStoredUser());
  const [isLoading, setIsLoading] = useState<boolean>(() => !!getStoredToken());

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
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

  const register = async (payload: RegisterPayload): Promise<UserProfile> => {
    const authRes = await authApi.register(payload);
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
        register,
        logout,
        refreshProfile,
        hasRole,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
