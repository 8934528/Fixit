import type {
  AccountStatus,
  ApiResponse,
  AuditLogItem,
  AuthResponse,
  Category,
  DashboardStatistics,
  MaintenanceTeam,
  MapReportMarker,
  Municipality,
  MunicipalitySuggestion,
  MunicipalitySuggestionStatus,
  MunicipalitySummary,
  MunicipalityType,
  NotificationDeliveryStatus,
  NotificationItem,
  NotificationPreference,
  OfficialDocumentCategory,
  OfficialDocumentCategoryInfo,
  OfficialDocumentRecord,
  PagedResult,
  PhotoType,
  ReferenceDataImport,
  ReportComment,
  ReportDetail,
  ReportPhoto,
  ReportPriority,
  ReportStatus,
  ReportSummary,
  ReverseGeocodeResult,
  SouthAfricanProvince,
  UserProfile,
  Ward,
} from '../types/models';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:5080/api';
const FALLBACK_API_BASE_URLS = ['/api', 'http://localhost:5080/api', 'https://localhost:7183/api'];

async function fetchWithFallback(endpoint: string, init: RequestInit): Promise<Response> {
  const candidates = [
    API_BASE_URL,
    ...FALLBACK_API_BASE_URLS.filter((url) => url !== API_BASE_URL),
  ];

  let lastError: unknown;
  for (const baseUrl of candidates) {
    try {
      return await fetch(`${baseUrl}${endpoint}`, init);
    } catch (err) {
      lastError = err;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to connect to the Fixit API server. Ensure the backend is running on http://localhost:5080.');
}

const STORAGE_KEYS = {
  ACCESS_TOKEN: 'fixit_access_token',
  REFRESH_TOKEN: 'fixit_refresh_token',
  USER: 'fixit_user',
};

export function getStoredToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
}

export function getStoredRefreshToken(): string | null {
  return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
}

export function saveAuthSession(auth: AuthResponse): void {
  localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, auth.accessToken);
  localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, auth.refreshToken);
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(auth.user));
}

export function clearAuthSession(): void {
  localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
  localStorage.removeItem(STORAGE_KEYS.USER);
}

export function getStoredUser(): UserProfile | null {
  const raw = localStorage.getItem(STORAGE_KEYS.USER);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserProfile;
  } catch {
    return null;
  }
}

async function request<T>(
  endpoint: string,
  options: RequestInit = {},
  retryOn401 = true
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});

  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetchWithFallback(endpoint, {
    ...options,
    headers,
  });

  if (response.status === 401 && retryOn401) {
    const refreshToken = getStoredRefreshToken();
    if (refreshToken) {
      const refreshed = await tryRefreshSession(refreshToken);
      if (refreshed) {
        return request<T>(endpoint, options, false);
      }
    }
    clearAuthSession();
    window.dispatchEvent(new CustomEvent('fixit:unauthorized'));
  }

  const json = (await response.json().catch(() => null)) as ApiResponse<T> | null;
  if (!response.ok || !json || !json.success) {
    const errMsg =
      json?.errors?.join(' ') ||
      json?.message ||
      `Request failed with status ${response.status}.`;
    throw new Error(errMsg);
  }

  return json.data;
}

let inFlightRefresh: Promise<boolean> | null = null;

async function tryRefreshSession(refreshToken: string): Promise<boolean> {
  if (inFlightRefresh) {
    return inFlightRefresh;
  }

  inFlightRefresh = (async () => {
    try {
      const res = await fetchWithFallback('/auth/refresh', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      const json = (await res.json()) as ApiResponse<AuthResponse>;
      if (json.success && json.data) {
        saveAuthSession(json.data);
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      inFlightRefresh = null;
    }
  })();

  return inFlightRefresh;
}

export const authApi = {
  login: (email: string, password: string) =>
    request<AuthResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }, false),

  register: (payload: {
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
  }) =>
    request<AuthResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, false),

  logout: () =>
    request<null>('/auth/logout', {
      method: 'POST',
      body: JSON.stringify({ refreshToken: getStoredRefreshToken() }),
    }, false),

  forgotPassword: (email: string) =>
    request<{ verificationCode?: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }, false),

  resetPassword: (email: string, resetToken: string, newPassword: string) =>
    request<null>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, resetToken, newPassword }),
    }, false),

  changePassword: (currentPassword: string, newPassword: string) =>
    request<null>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
};

export const reportsApi = {
  getStatistics: () => request<DashboardStatistics>('/reports/statistics'),

  getReports: (params: Record<string, string | number | boolean | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.append(k, String(v));
    });
    return request<PagedResult<ReportSummary>>(`/reports?${qs.toString()}`);
  },

  getMapMarkers: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.append(k, String(v));
    });
    return request<MapReportMarker[]>(`/reports/map?${qs.toString()}`);
  },

  getById: (id: string) => request<ReportDetail>(`/reports/${id}`),

  createMultipart: (formData: FormData) =>
    request<ReportDetail>('/reports/multipart', {
      method: 'POST',
      body: formData,
    }),

  appendResidentInfo: (
    id: string,
    payload: { additionalInformation: string; updatedAddressDescription?: string }
  ) =>
    request<ReportDetail>(`/reports/${id}/resident-info`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  withdrawReport: (id: string, reason?: string) =>
    request<null>(`/reports/${id}/withdraw`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  assignReport: (
    id: string,
    payload: {
      teamId: string;
      workerId?: string;
      priority?: ReportPriority;
      instructions?: string;
    }
  ) =>
    request<ReportDetail>(`/reports/${id}/assign`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  assignMunicipality: (
    id: string,
    payload: { municipalityId: string; wardId?: string; notes?: string }
  ) =>
    request<ReportDetail>(`/reports/${id}/municipality`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  acknowledgeAssignment: (id: string) =>
    request<ReportDetail>(`/reports/${id}/acknowledge`, { method: 'POST' }),

  updateStatus: (
    id: string,
    payload: {
      status: ReportStatus;
      notes: string;
      priority?: ReportPriority;
      isPublic: boolean;
      rejectionReason?: string;
      duplicateOfReportId?: string;
      resolutionNotes?: string;
      obstacleNotes?: string;
    }
  ) =>
    request<ReportDetail>(`/reports/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  addComment: (id: string, content: string, isInternal: boolean) =>
    request<ReportComment>(`/reports/${id}/comments`, {
      method: 'POST',
      body: JSON.stringify({ content, isInternal }),
    }),

  uploadPhotos: (id: string, photoType: PhotoType, caption: string, files: File[]) => {
    const fd = new FormData();
    fd.append('photoType', photoType);
    if (caption) fd.append('caption', caption);
    files.forEach((f) => fd.append('files', f));
    return request<ReportPhoto[]>(`/reports/${id}/photos`, {
      method: 'POST',
      body: fd,
    });
  },

  fetchPhotoBlobUrl: async (downloadUrl: string): Promise<string> => {
    const endpoint = downloadUrl.startsWith('/api/')
      ? downloadUrl.slice('/api'.length)
      : downloadUrl.startsWith('/')
      ? downloadUrl
      : `/${downloadUrl}`;

    const fetchWithAuth = async (): Promise<Response> => {
      const token = getStoredToken();
      return fetchWithFallback(endpoint, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
    };

    let res = await fetchWithAuth();
    if (res.status === 401) {
      const refreshToken = getStoredRefreshToken();
      if (refreshToken && (await tryRefreshSession(refreshToken))) {
        res = await fetchWithAuth();
      }
    }

    if (!res.ok) throw new Error('Unable to load photograph.');
    const blob = await res.blob();
    return URL.createObjectURL(blob);
  },

  exportCsv: async (params: Record<string, string | undefined>): Promise<void> => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.append(k, v);
    });
    const token = getStoredToken();
    const res = await fetch(`${API_BASE_URL}/reports/export?${qs.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error('Failed to export report data.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fixit-reports-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },
};

export const usersApi = {
  getMe: () => request<UserProfile>('/users/me'),

  updateMe: (payload: {
    fullName: string;
    phoneNumber?: string;
    residentialArea?: string;
    townOrSuburb?: string;
    municipalityId?: string;
    wardId?: string;
    municipalityNotListed?: boolean;
    suggestedMunicipalityName?: string;
    suggestedProvince?: SouthAfricanProvince;
    suggestedMunicipalityType?: MunicipalityType;
  }) =>
    request<UserProfile>('/users/me', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  getUsers: (params: {
    search?: string;
    role?: string;
    status?: AccountStatus | '';
    municipalityId?: string;
    pageNumber?: number;
    pageSize?: number;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.append(k, String(v));
    });
    return request<PagedResult<UserProfile>>(`/users?${qs.toString()}`);
  },

  createStaff: (payload: {
    fullName: string;
    email: string;
    password: string;
    phoneNumber?: string;
    department?: string;
    role: string;
    municipalityId?: string;
  }) =>
    request<UserProfile>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminUpdateUser: (
    id: string,
    payload: {
      fullName: string;
      phoneNumber?: string;
      residentialArea?: string;
      townOrSuburb?: string;
      department?: string;
      status: AccountStatus;
      role: string;
      municipalityId?: string;
      wardId?: string;
    }
  ) =>
    request<UserProfile>(`/users/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  setStatus: (id: string, status: AccountStatus) =>
    request<UserProfile>(`/users/${id}/status?status=${status}`, {
      method: 'PATCH',
    }),
};

let activeCategoriesCache: { data: Category[]; expiresAt: number } | null = null;
const CATEGORIES_CACHE_TTL_MS = 60_000;

export const categoriesApi = {
  getAll: async (includeInactive = true): Promise<Category[]> => {
    if (!includeInactive && activeCategoriesCache && Date.now() < activeCategoriesCache.expiresAt) {
      return activeCategoriesCache.data;
    }
    const list = await request<Category[]>(`/categories?includeInactive=${includeInactive}`);
    if (!includeInactive) {
      activeCategoriesCache = { data: list, expiresAt: Date.now() + CATEGORIES_CACHE_TTL_MS };
    }
    return list;
  },

  create: async (payload: {
    name: string;
    code: string;
    description: string;
    defaultPriority: ReportPriority;
    targetResolutionHours: number;
    isActive: boolean;
  }) => {
    const created = await request<Category>('/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    activeCategoriesCache = null;
    return created;
  },

  update: async (
    id: string,
    payload: {
      name: string;
      code: string;
      description: string;
      defaultPriority: ReportPriority;
      targetResolutionHours: number;
      isActive: boolean;
    }
  ) => {
    const updated = await request<Category>(`/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    activeCategoriesCache = null;
    return updated;
  },
};

export const teamsApi = {
  getAll: (includeInactive = true, municipalityId?: string) => {
    const qs = new URLSearchParams({ includeInactive: String(includeInactive) });
    if (municipalityId) qs.append('municipalityId', municipalityId);
    return request<MaintenanceTeam[]>(`/teams?${qs.toString()}`);
  },

  getById: (id: string) => request<MaintenanceTeam>(`/teams/${id}`),

  create: (payload: {
    name: string;
    code: string;
    department: string;
    description: string;
    coverageArea?: string;
    supervisorId?: string;
    isActive: boolean;
  }) =>
    request<MaintenanceTeam>('/teams', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (
    id: string,
    payload: {
      name: string;
      code: string;
      department: string;
      description: string;
      coverageArea?: string;
      supervisorId?: string;
      isActive: boolean;
    }
  ) =>
    request<MaintenanceTeam>(`/teams/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  addMember: (teamId: string, workerId: string, roleInTeam: string) =>
    request<MaintenanceTeam>(`/teams/${teamId}/members`, {
      method: 'POST',
      body: JSON.stringify({ workerId, roleInTeam }),
    }),

  removeMember: (teamId: string, workerId: string) =>
    request<MaintenanceTeam>(`/teams/${teamId}/members/${workerId}`, {
      method: 'DELETE',
    }),
};

export const notificationsApi = {
  getMy: (unreadOnly = false) =>
    request<NotificationItem[]>(`/notifications?unreadOnly=${unreadOnly}`),

  getAdminList: (status?: NotificationDeliveryStatus | '', pageNumber = 1, pageSize = 8) => {
    const qs = new URLSearchParams({
      pageNumber: String(pageNumber),
      pageSize: String(pageSize),
    });
    if (status) qs.append('status', status);
    return request<PagedResult<NotificationItem>>(`/notifications/admin?${qs.toString()}`);
  },

  markRead: async (id: string) => {
    const res = await request<null>(`/notifications/${id}/read`, { method: 'PATCH' });
    window.dispatchEvent(new CustomEvent('fixit:notifications-changed'));
    return res;
  },

  markAllRead: async () => {
    const res = await request<null>('/notifications/read-all', { method: 'PATCH' });
    window.dispatchEvent(new CustomEvent('fixit:notifications-changed'));
    return res;
  },

  retry: (id: string) =>
    request<NotificationItem>(`/notifications/${id}/retry`, { method: 'POST' }),

  getPreferences: () => request<NotificationPreference>('/notifications/preferences'),

  updatePreferences: (payload: NotificationPreference) =>
    request<NotificationPreference>('/notifications/preferences', {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),
};

export const auditApi = {
  getLogs: (params: {
    search?: string;
    action?: string;
    entityName?: string;
    pageNumber?: number;
    pageSize?: number;
  }) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.append(k, String(v));
    });
    return request<PagedResult<AuditLogItem>>(`/audit-logs?${qs.toString()}`);
  },
};

export const municipalitiesApi = {
  getAll: (params: {
    province?: SouthAfricanProvince | '';
    type?: MunicipalityType | '';
    districtMunicipalityId?: string;
    search?: string;
    includeInactive?: boolean;
  } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.append(k, String(v));
    });
    return request<Municipality[]>(`/municipalities?${qs.toString()}`, {}, false);
  },

  getById: (id: string) => request<Municipality>(`/municipalities/${id}`, {}, false),

  getSummary: (id: string) => request<MunicipalitySummary>(`/municipalities/${id}/summary`),

  create: (payload: {
    officialCode: string;
    name: string;
    province: SouthAfricanProvince;
    type: MunicipalityType;
    districtMunicipalityId?: string;
    isActive: boolean;
  }) =>
    request<Municipality>('/municipalities', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  update: (
    id: string,
    payload: {
      officialCode: string;
      name: string;
      province: SouthAfricanProvince;
      type: MunicipalityType;
      districtMunicipalityId?: string;
      isActive: boolean;
    }
  ) =>
    request<Municipality>(`/municipalities/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deactivate: (id: string, archive = false) =>
    request<Municipality>(`/municipalities/${id}/deactivate?archive=${archive}`, {
      method: 'PATCH',
    }),

  activate: (id: string) =>
    request<Municipality>(`/municipalities/${id}/activate`, {
      method: 'PATCH',
    }),

  getWards: (municipalityId: string, includeInactive = false) =>
    request<Ward[]>(`/municipalities/${municipalityId}/wards?includeInactive=${includeInactive}`, {}, false),

  createWard: (
    municipalityId: string,
    payload: { wardNumber: number; officialCode?: string; name: string; isActive: boolean }
  ) =>
    request<Ward>(`/municipalities/${municipalityId}/wards`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSuggestions: (status?: MunicipalitySuggestionStatus | '', province?: SouthAfricanProvince | '') => {
    const qs = new URLSearchParams();
    if (status) qs.append('status', status);
    if (province) qs.append('province', province);
    return request<MunicipalitySuggestion[]>(`/municipalities/suggestions?${qs.toString()}`);
  },

  createSuggestion: (payload: {
    suggestedName: string;
    province: SouthAfricanProvince;
    municipalityType?: MunicipalityType;
  }) =>
    request<MunicipalitySuggestion>('/municipalities/suggestions', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  reviewSuggestion: (
    suggestionId: string,
    payload: {
      decision: MunicipalitySuggestionStatus;
      targetMunicipalityId?: string;
      newMunicipalityCode?: string;
      newMunicipalityName?: string;
      newMunicipalityType?: MunicipalityType;
      newDistrictMunicipalityId?: string;
      reviewNotes?: string;
      linkPendingReports?: boolean;
    }
  ) =>
    request<MunicipalitySuggestion>(`/municipalities/suggestions/${suggestionId}/review`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSeedMetadata: () => request<ReferenceDataImport[]>('/municipalities/seed-metadata'),
};

export const locationApi = {
  reverseGeocode: (lat: number, lng: number, signal?: AbortSignal) => {
    const qs = new URLSearchParams({
      lat: lat.toFixed(6),
      lng: lng.toFixed(6),
    });
    return request<ReverseGeocodeResult>(`/location/reverse-geocode?${qs.toString()}`, {
      signal,
    });
  },
};

export const officialDocumentsApi = {
  getCategories: () =>
    request<OfficialDocumentCategoryInfo[]>('/official-documents/categories'),

  getHistory: (params: {
    category?: OfficialDocumentCategory | '';
    municipalityId?: string;
    pageNumber?: number;
    pageSize?: number;
  } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.append(k, String(v));
    });
    return request<PagedResult<OfficialDocumentRecord>>(`/official-documents/history?${qs.toString()}`);
  },

  generatePdf: async (
    category: OfficialDocumentCategory,
    municipalityId?: string
  ): Promise<{ blob: Blob; fileName: string; documentNumber: string }> => {
    const body = JSON.stringify({
      category,
      municipalityId: municipalityId || null,
    });

    const send = async (): Promise<Response> => {
      const token = getStoredToken();
      return fetchWithFallback('/official-documents/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body,
      });
    };

    let res = await send();
    if (res.status === 401) {
      const refreshToken = getStoredRefreshToken();
      if (refreshToken && (await tryRefreshSession(refreshToken))) {
        res = await send();
      } else {
        clearAuthSession();
        window.dispatchEvent(new CustomEvent('fixit:unauthorized'));
      }
    }

    if (!res.ok) {
      const json = (await res.json().catch(() => null)) as ApiResponse<unknown> | null;
      const errMsg =
        json?.errors?.join(' ') ||
        json?.message ||
        `Unable to generate official PDF document (HTTP ${res.status}).`;
      throw new Error(errMsg);
    }

    const blob = await res.blob();
    const docNum = res.headers.get('X-Document-Number') || '';
    const disposition = res.headers.get('Content-Disposition') || '';
    const match = /filename\*?=(?:UTF-8''|")?([^";\n]+)/i.exec(disposition);
    const fileName = match?.[1]
      ? decodeURIComponent(match[1].replace(/"/g, '').trim())
      : `${docNum || category}.pdf`;

    return { blob, fileName, documentNumber: docNum };
  },
};

