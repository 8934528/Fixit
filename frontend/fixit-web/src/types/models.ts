export type RoleName = 'Administrator' | 'MunicipalStaff' | 'MaintenanceWorker' | 'Resident';

export type AccountStatus = 'Active' | 'Deactivated' | 'Locked' | 'PendingVerification';

export type ReportStatus =
  | 'Submitted'
  | 'UnderReview'
  | 'Verified'
  | 'Assigned'
  | 'InProgress'
  | 'AwaitingInformation'
  | 'Resolved'
  | 'Rejected'
  | 'Duplicate'
  | 'Reopened'
  | 'Withdrawn';

export type ReportPriority = 'Low' | 'Medium' | 'High' | 'Critical';

export type PhotoType = 'Submission' | 'Progress' | 'Resolution';

export type NotificationDeliveryStatus = 'Pending' | 'Delivered' | 'Failed' | 'Read';

export type SouthAfricanProvince =
  | 'EasternCape'
  | 'FreeState'
  | 'Gauteng'
  | 'KwaZuluNatal'
  | 'Limpopo'
  | 'Mpumalanga'
  | 'NorthernCape'
  | 'NorthWest'
  | 'WesternCape';

export type MunicipalityType = 'District' | 'Local';

export type MunicipalitySuggestionStatus = 'Pending' | 'Approved' | 'Rejected' | 'Merged';

export type MunicipalityVerificationStatus = 'Verified' | 'PendingVerification' | 'UnverifiedLegacy';

export const PROVINCE_LABELS: Record<SouthAfricanProvince, string> = {
  EasternCape: 'Eastern Cape',
  FreeState: 'Free State',
  Gauteng: 'Gauteng',
  KwaZuluNatal: 'KwaZulu-Natal',
  Limpopo: 'Limpopo',
  Mpumalanga: 'Mpumalanga',
  NorthernCape: 'Northern Cape',
  NorthWest: 'North West',
  WesternCape: 'Western Cape',
};

export interface Municipality {
  id: string;
  officialCode: string;
  name: string;
  province: SouthAfricanProvince;
  type: MunicipalityType;
  districtMunicipalityId?: string;
  districtMunicipalityName?: string;
  districtMunicipalityCode?: string;
  isActive: boolean;
  isArchived: boolean;
  dataSource?: string;
  dataVersion?: string;
  wardCount: number;
  localMunicipalityCount: number;
  createdAtUtc: string;
  updatedAtUtc: string;
}

export interface Ward {
  id: string;
  municipalityId: string;
  municipalityName: string;
  wardNumber: number;
  officialCode?: string;
  name: string;
  isActive: boolean;
  createdAtUtc: string;
}

export interface MunicipalitySuggestion {
  id: string;
  suggestedName: string;
  province: SouthAfricanProvince;
  municipalityType?: MunicipalityType;
  submittedByUserId: string;
  submittedByName: string;
  submittedByEmail: string;
  status: MunicipalitySuggestionStatus;
  reviewNotes?: string;
  reviewedByAdminId?: string;
  reviewedByAdminName?: string;
  reviewedAtUtc?: string;
  approvedMunicipalityId?: string;
  approvedMunicipalityName?: string;
  createdAtUtc: string;
}

export interface MunicipalitySummary {
  municipality: Municipality;
  totalReports: number;
  openReports: number;
  inProgressReports: number;
  resolvedReports: number;
  residentCount: number;
  municipalStaff: UserProfile[];
  maintenanceWorkers: UserProfile[];
  maintenanceTeams: MaintenanceTeam[];
}

export interface ReferenceDataImport {
  id: string;
  datasetName: string;
  source: string;
  version: string;
  recordCount: number;
  importedAtUtc: string;
}

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  errors?: string[];
  timestampUtc: string;
}

export interface PagedResult<T> {
  items: T[];
  pageNumber: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  hasPreviousPage: boolean;
  hasNextPage: boolean;
}

export interface UserProfile {
  id: string;
  fullName: string;
  email: string;
  phoneNumber?: string;
  residentialArea?: string;
  townOrSuburb?: string;
  department?: string;
  status: AccountStatus;
  roles: RoleName[];
  municipalityId?: string;
  municipalityName?: string;
  municipalityCode?: string;
  province?: SouthAfricanProvince;
  wardId?: string;
  wardName?: string;
  municipalityVerificationStatus: MunicipalityVerificationStatus;
  requiresMunicipalityReview: boolean;
  createdAtUtc: string;
  lastLoginAtUtc?: string;
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  expiresAtUtc: string;
  user: UserProfile;
}

export interface Category {
  id: string;
  name: string;
  code: string;
  description: string;
  defaultPriority: ReportPriority;
  targetResolutionHours: number;
  isActive: boolean;
  totalReportsCount: number;
}

export interface TeamMember {
  id: string;
  workerId: string;
  workerName: string;
  workerEmail: string;
  workerPhone?: string;
  roleInTeam: string;
  isActive: boolean;
  joinedAtUtc: string;
}

export interface MaintenanceTeam {
  id: string;
  name: string;
  code: string;
  department: string;
  description: string;
  coverageArea?: string;
  isActive: boolean;
  municipalityId?: string;
  municipalityName?: string;
  createdByUserId?: string;
  createdByName?: string;
  requiresMunicipalityReview?: boolean;
  supervisorId?: string;
  supervisorName?: string;
  activeReportCount: number;
  resolvedReportCount: number;
  members: TeamMember[];
  createdAtUtc: string;
}

export interface ReportSummary {
  id: string;
  referenceNumber: string;
  title: string;
  descriptionSnippet: string;
  categoryId: string;
  categoryName: string;
  priority: ReportPriority;
  status: ReportStatus;
  latitude: number;
  longitude: number;
  addressDescription: string;
  areaOrWard?: string;
  municipalityId?: string;
  municipalityName?: string;
  wardId?: string;
  wardName?: string;
  townOrSuburb?: string;
  requiresCentralReview?: boolean;
  residentId: string;
  residentName?: string;
  assignedTeamId?: string;
  assignedTeamName?: string;
  assignedWorkerId?: string;
  assignedWorkerName?: string;
  photoCount: number;
  isOverdue: boolean;
  submittedAtUtc: string;
  dueAtUtc?: string;
  resolvedAtUtc?: string;
}

export interface ReportPhoto {
  id: string;
  reportId: string;
  photoType: PhotoType;
  originalFileName: string;
  contentType: string;
  fileSizeBytes: number;
  caption?: string;
  uploadedByName: string;
  uploadedAtUtc: string;
  downloadUrl: string;
  thumbnailUrl?: string;
}

export interface ReportStatusHistory {
  id: string;
  fromStatus?: ReportStatus;
  toStatus: ReportStatus;
  notes: string;
  isPublic: boolean;
  changedByName: string;
  changedAtUtc: string;
}

export interface ReportComment {
  id: string;
  authorId: string;
  authorName: string;
  authorRole: string;
  content: string;
  isInternal: boolean;
  createdAtUtc: string;
}

export interface ReportAssignment {
  id: string;
  teamId: string;
  teamName: string;
  workerId?: string;
  workerName?: string;
  assignedByName: string;
  instructions?: string;
  isAcknowledged: boolean;
  acknowledgedAtUtc?: string;
  isActive: boolean;
  assignedAtUtc: string;
}

export interface ReportDetail {
  id: string;
  referenceNumber: string;
  title: string;
  description: string;
  categoryId: string;
  categoryName: string;
  priority: ReportPriority;
  status: ReportStatus;
  latitude: number;
  longitude: number;
  addressDescription: string;
  areaOrWard?: string;
  municipalityId?: string;
  municipalityName?: string;
  wardId?: string;
  wardName?: string;
  townOrSuburb?: string;
  requiresCentralReview?: boolean;
  residentId: string;
  residentName?: string;
  residentEmail?: string;
  residentPhone?: string;
  assignedTeamId?: string;
  assignedTeamName?: string;
  assignedWorkerId?: string;
  assignedWorkerName?: string;
  duplicateOfReportId?: string;
  duplicateOfReferenceNumber?: string;
  rejectionReason?: string;
  resolutionNotes?: string;
  obstacleNotes?: string;
  isOverdue: boolean;
  submittedAtUtc: string;
  verifiedAtUtc?: string;
  assignedAtUtc?: string;
  inProgressAtUtc?: string;
  resolvedAtUtc?: string;
  dueAtUtc?: string;
  photos: ReportPhoto[];
  statusHistory: ReportStatusHistory[];
  comments: ReportComment[];
  assignments: ReportAssignment[];
}

export interface MapReportMarker {
  id: string;
  referenceNumber: string;
  title: string;
  categoryId: string;
  categoryName: string;
  priority: ReportPriority;
  status: ReportStatus;
  latitude: number;
  longitude: number;
  addressDescription: string;
  areaOrWard?: string;
  municipalityId?: string;
  municipalityName?: string;
  requiresCentralReview?: boolean;
  assignedTeamName?: string;
  submittedAtUtc: string;
}

export interface ChartItem {
  label: string;
  count: number;
}

export interface TimeSeriesPoint {
  period: string;
  count: number;
}

export interface TeamPerformance {
  teamId: string;
  teamName: string;
  activeAssigned: number;
  completedCount: number;
  averageResolutionHours: number;
}

export interface DashboardStatistics {
  totalReports: number;
  newReports: number;
  pendingReports: number;
  awaitingAssignmentReports: number;
  inProgressReports: number;
  resolvedReports: number;
  rejectedReports: number;
  overdueReports: number;
  totalRegisteredResidents: number;
  totalMaintenanceWorkers: number;
  activeMaintenanceTeams: number;
  reportsByCategory: ChartItem[];
  reportsByStatus: ChartItem[];
  reportsSubmittedOverTime: TimeSeriesPoint[];
  reportsResolvedOverTime: TimeSeriesPoint[];
  reportsByArea: ChartItem[];
  teamPerformance: TeamPerformance[];
}

export interface NotificationItem {
  id: string;
  userId: string;
  userEmail: string;
  reportId?: string;
  reportReferenceNumber?: string;
  title: string;
  message: string;
  type: string;
  deliveryStatus: NotificationDeliveryStatus;
  isRead: boolean;
  retryCount: number;
  failureReason?: string;
  createdAtUtc: string;
  deliveredAtUtc?: string;
  readAtUtc?: string;
}

export interface NotificationPreference {
  enableInAppNotifications: boolean;
  enablePushNotifications: boolean;
  enableEmailNotifications: boolean;
  notifyOnStatusChange: boolean;
  notifyOnComments: boolean;
  notifyOnResolution: boolean;
}

export interface AuditLogItem {
  id: string;
  userId?: string;
  userEmail?: string;
  userRole?: string;
  action: string;
  entityName: string;
  entityId?: string;
  changeSummary: string;
  ipAddress?: string;
  timestampUtc: string;
}

export interface ReverseGeocodeResult {
  latitude: number;
  longitude: number;
  formattedAddress?: string | null;
  streetAddress?: string | null;
  suburb?: string | null;
  cityOrTown?: string | null;
  province?: string | null;
  postalCode?: string | null;
  country?: string | null;
  landmark?: string | null;
  provider: string;
  resolved: boolean;
}

export type OfficialDocumentCategory =
  | 'MunicipalityOverview'
  | 'ReportsAndInfrastructure'
  | 'MaintenanceOperations'
  | 'UsersAndSystemActivity'
  | 'SystemSummaryAndPerformance';

export type DocumentGenerationStatus = 'Completed' | 'Failed';

export interface OfficialDocumentCategoryInfo {
  category: OfficialDocumentCategory;
  key: string;
  title: string;
  description: string;
  supportsMunicipalityFilter: boolean;
}

export interface OfficialDocumentRecord {
  id: string;
  documentNumber: string;
  category: OfficialDocumentCategory;
  categoryLabel: string;
  documentTitle: string;
  generatedByUserId: string;
  generatedByFullName: string;
  generatedByRole: string;
  municipalityId?: string | null;
  municipalityName?: string | null;
  status: DocumentGenerationStatus;
  recordCount: number;
  failureReason?: string | null;
  generatedAtUtc: string;
}

