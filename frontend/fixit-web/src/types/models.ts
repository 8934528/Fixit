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
  department?: string;
  status: AccountStatus;
  roles: RoleName[];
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

