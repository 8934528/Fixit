import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
    const handleUnauthorized = () => {
      clearAuthSession();
      setUser(null);
    };

    window.addEventListener('fixit:unauthorized', handleUnauthorized);
    return () => window.removeEventListener('fixit:unauthorized', handleUnauthorized);
  }, []);

  useEffect(() => {
    const token = getStoredToken();
    if (!token) {
      return;
    }

    let active = true;
    usersApi
      .getMe()
      .then((profile) => {
        if (!active) return;
        setUser(profile);
        localStorage.setItem('fixit_user', JSON.stringify(profile));
      })
      .catch(() => {
        if (!active) return;
        clearAuthSession();
        setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(async (email: string, password: string): Promise<UserProfile> => {
    const authRes = await authApi.login(email, password);
    saveAuthSession(authRes);
    setUser(authRes.user);
    return authRes.user;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<UserProfile> => {
    const authRes = await authApi.register(payload);
    saveAuthSession(authRes);
    setUser(authRes.user);
    return authRes.user;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authApi.logout();
    } catch {
      // Ignore logout network error and clear local session
    } finally {
      clearAuthSession();
      setUser(null);
    }
  }, []);

  const refreshProfile = useCallback(async (): Promise<void> => {
    const profile = await usersApi.getMe();
    setUser(profile);
    localStorage.setItem('fixit_user', JSON.stringify(profile));
  }, []);

  const hasRole = useCallback(
    (...roles: RoleName[]): boolean => {
      if (!user) return false;
      return roles.some((r) => user.roles.includes(r));
    },
    [user]
  );

  const contextValue = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isLoading,
      login,
      register,
      logout,
      refreshProfile,
      hasRole,
    }),
    [user, isLoading, login, register, logout, refreshProfile, hasRole]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
};
