import { createContext, useContext } from 'react';
import type { MunicipalityType, RoleName, SouthAfricanProvince, UserProfile } from '../types/models';

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  phoneNumber?: string;
  residentialArea?: string;
  municipalityId?: string;
  wardId?: string;
  townOrSuburb?: string;
  municipalityNotListed?: boolean;
  suggestedMunicipalityName?: string;
  suggestedProvince?: SouthAfricanProvince;
  suggestedMunicipalityType?: MunicipalityType;
}

export interface AuthContextValue {
  user: UserProfile | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<UserProfile>;
  register: (payload: RegisterPayload) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  hasRole: (...roles: RoleName[]) => boolean;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
};
