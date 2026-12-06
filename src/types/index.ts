/**
 * CampusMitra Data Model Types
 * Role-based College Campus Web App
 */

export type UserRole = 'SUPER_ADMIN' | 'ADMIN' | 'FACULTY' | 'STUDENT';

export interface BaseEntity {
  id: string;
  createdAt: string; // ISO string for local/client, serverTimestamp in Firestore
  updatedAt: string;
}

export interface AdminModulePermissions {
  complaints: boolean;
  rulebook: boolean;
  kt: boolean;
  facultyFinder: boolean;
  notesLibrary: boolean;
  analytics: boolean;
  communityChat?: boolean;
}

export interface SystemSettings extends BaseEntity {
  collegeName: string;
  slaHours: number; // default 24
  escalationContact: string;
  demoModeEnabled: boolean;
  communityChat?: boolean;
}

export interface User extends BaseEntity {
  email: string;
  fullName: string;
  role: UserRole;
  isSuperAdmin?: boolean; // For backward compatibility
  isHOD?: boolean; // For FACULTY role
  departmentId?: string;
  phone?: string;
  studentRollNo?: string;
  academicYear?: string; // e.g. "FY.BSC.IT"
  academicYearId?: string;
  avatarUrl?: string;
  isActive: boolean;
  modulePermissions?: AdminModulePermissions;
}

export interface Department extends BaseEntity {
  code: string;
  name: string;
  description?: string;
  hodFacultyId?: string;
}

export interface Room extends BaseEntity {
  roomNumber: string;
  building: string;
  floor: number;
  departmentId?: string;
  type: 'CABIN' | 'CLASSROOM' | 'LAB' | 'OFFICE';
  name?: string;
}

export interface Subject extends BaseEntity {
  code: string;
  name: string;
  departmentId: string;
  semester: number;
  credits: number;
  academicYearId?: string;
  academicYearCode?: string; // e.g. "FY.BSC.IT"
}

export interface AcademicYear extends BaseEntity {
  code: string; // e.g. "FY.BSC.IT", "SY.BSC.IT", "TY.BSC.IT", "FY.BCOM", "FY.BMS"
  name: string; // e.g. "First Year B.Sc. IT"
  departmentId?: string;
  departmentCode?: string;
  yearLevel?: number; // 1, 2, 3
  isActive: boolean;
}

export interface FacultyProfile extends BaseEntity {
  designation: string;
  departmentId: string;
  cabinRoomId: string;
  subjectsTaught: string[]; // subjectIds
  bio?: string;
  consultationHours?: string;
}

export interface UserPermissions {
  id: string; // userId
  modules: {
    rulebookAdmin: boolean;
    complaintsAdmin: boolean;
    facultySetup: boolean;
    ktAdmin: boolean;
    analyticsAdmin: boolean;
  };
  updatedAt: string;
}

export type FacultyAvailabilityStatus = 'AVAILABLE' | 'BUSY' | 'IN_CLASS' | 'ON_LEAVE';

export interface FacultyStatus {
  id: string; // facultyId
  status: FacultyAvailabilityStatus;
  returnTime?: string;
  locationText?: string;
  lastUpdatedBy: string;
  updatedAt: string;
}

export type QueueStatus = 'WAITING' | 'CALLED' | 'COMPLETED' | 'SKIPPED' | 'CANCELLED';

export interface QueueEntry extends BaseEntity {
  facultyId: string;
  studentId: string;
  studentName: string;
  studentRollNo?: string;
  tokenNumber: number;
  status: QueueStatus;
  notes?: string;
  joinedAt: string;
  calledAt?: string;
  completedAt?: string;
}

export type AppointmentStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED' | 'RESCHEDULED' | 'COMPLETED' | 'CANCELLED';

export interface Appointment extends BaseEntity {
  facultyId: string;
  studentId: string;
  studentName: string;
  slotDateTime: string;
  durationMinutes: number;
  reason: string;
  status: AppointmentStatus;
  facultyNote?: string;
}

export interface Feedback {
  id: string;
  type: 'QUEUE' | 'APPOINTMENT';
  facultyId: string;
  studentId: string;
  rating: number; // 1-5
  comments?: string;
  createdAt: string;
}

export type ComplaintCategory = 'TEACHER' | 'STUDENT' | 'FACILITY' | 'OTHER';

export type ComplaintStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'PUBLISHED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REOPENED'
  | 'REJECTED_SPAM';

export interface Complaint extends BaseEntity {
  alias: string; // e.g. "Student-7F3A"
  category: ComplaintCategory;
  subject: string;
  description: string;
  photoUrls: string[];
  status: ComplaintStatus;
  targetEntityId?: string;
  targetEntityName?: string;
  assignedToUserId?: string;
  assignedToRole?: 'FACULTY';
  escalatedToPrincipal: boolean;
  escalatedAt?: string;
  thumbsUpCount: number;
  thumbsDownCount: number;
}

export interface ComplaintIdentityVault {
  id: string; // complaintId
  realUserId: string;
  realUserEmail: string;
  realUserName: string;
  studentRollNo?: string;
  submittedAt: string;
}

export interface ComplaintUpdate {
  id: string;
  complaintId: string;
  authorId: string;
  authorRole: UserRole;
  updateText: string;
  proofPhotoUrls: string[];
  previousStatus?: ComplaintStatus;
  newStatus?: ComplaintStatus;
  createdAt: string;
}

export interface ComplaintReaction {
  id: string; // complaintId_userId
  complaintId: string;
  userId: string;
  reactionType: 'UP' | 'DOWN';
  createdAt: string;
  updatedAt: string;
}

export interface IdentityAccessLog {
  id: string;
  complaintId: string;
  accessedByUserId: string;
  accessedByEmail: string;
  reason: string;
  accessedAt: string;
}

export interface Rulebook extends BaseEntity {
  title: string;
  version: string;
  isLive: boolean;
  publishedAt?: string;
  uploadedBy: string;
}

export interface RulebookSection extends BaseEntity {
  rulebookId: string;
  sectionName: string;
  clauseNumber: string;
  pageNumber: number;
  content: string;
  tags: string[];
}

export interface ChatLog {
  id: string;
  rulebookId?: string;
  question: string;
  answer?: string;
  language: 'en' | 'hi' | 'hinglish' | 'unknown';
  sourceSections: {
    sectionName: string;
    pageNumber: number;
    clauseNumber: string;
  }[];
  wasAnswered: boolean;
  createdAt: string;
}

export interface KTResult extends BaseEntity {
  examSession: string; // e.g. "Winter 2026"
  batchYear: string;
  semester: number;
  resultFileUrl?: string;
  publishedBy: string;
  isFinal: boolean;
}

export type KTStudentStatus = 'PENDING' | 'APPEARED' | 'CLEARED' | 'FAILED';

export interface KTStudent extends BaseEntity {
  ktResultId?: string;
  studentId: string;
  studentRollNo: string;
  studentName: string;
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  internalMarks?: number;
  externalMarks?: number;
  status: KTStudentStatus;
  attemptNumber: number;
}

export type StudyFileApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

export interface DepartmentNote extends BaseEntity {
  academicYearId: string;
  academicYearName: string; // e.g. "FY.BSC.IT"
  subjectId: string;
  subjectName: string;
  examYear: number; // e.g. 2024, 2025
  title: string;
  description: string;
  fileUrl: string;
  fileType: string; // e.g. "PDF"
  uploadedBy: string; // faculty userId
  uploadedByName: string; // faculty fullName
  approvalStatus: StudyFileApprovalStatus;
  rejectionReason?: string;
  approvedByAdminId?: string;
  approvedAt?: string;
}

export interface KTStudyFile extends BaseEntity {
  subjectId: string;
  subjectCode: string;
  title: string;
  description?: string;
  fileUrl: string;
  fileType: string;
  uploadedByFacultyId: string;
  approvalStatus: StudyFileApprovalStatus;
  approvedByAdminId?: string;
}

export interface KTTimetable extends BaseEntity {
  examSession: string;
  subjectId: string;
  subjectCode: string;
  examDate: string;
  startTime: string;
  endTime: string;
  roomOrHall: string;
  publishedBy: string;
}

export interface KTStatusHistory {
  id: string;
  studentId: string;
  subjectId: string;
  oldStatus: KTStudentStatus;
  newStatus: KTStudentStatus;
  changedByUserId: string;
  remark?: string;
  timestamp: string;
}

export type NotificationType = 'QUEUE' | 'APPOINTMENT' | 'COMPLAINT' | 'KT' | 'SYSTEM';

export interface Notification {
  id: string;
  recipientUserId: string;
  title: string;
  body: string;
  type: NotificationType;
  linkUrl?: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  actorUserId: string;
  actorEmail: string;
  actorRole: UserRole;
  action: string;
  targetCollection: string;
  targetDocumentId: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
}

// --- Anonymous Community Chat Module ---

export interface Community extends BaseEntity {
  name: string;
  description: string;
  adminIds: string[];
  isActive: boolean;
}

export interface UserCommunityAlias {
  id: string; // communityId
  aliasId: string; // 128-bit random hex
  displayAlias: string; // e.g. "Student-7F3A9C12"
  createdAt: string;
}

export type CommunityIdeaStatus =
  | 'new'
  | 'interested'
  | 'needs_changes'
  | 'not_now'
  | 'converted'
  | 'hidden';

export interface CommunityIdea {
  id: string;
  communityId: string;
  aliasId: string;
  displayAlias: string;
  text: string;
  status: CommunityIdeaStatus;
  adminNote?: string;
  createdDay: string; // YYYY-MM-DD only, no exact time
  reportCount: number;
}

export type IdeaThreadStatus = 'open' | 'closed';

export interface IdeaThread {
  id: string;
  communityId: string;
  ideaId: string;
  aliasId: string;
  displayAlias?: string;
  adminId: string;
  status: IdeaThreadStatus;
  createdAt: string;
}

export type ThreadMessageSender = 'admin' | 'poster';
export type ThreadMessageType = 'text' | 'reveal';

export interface ThreadMessage {
  id: string;
  threadId: string;
  sender: ThreadMessageSender;
  type: ThreadMessageType;
  text: string;
  createdAt: string;
}

export interface IdeaReport {
  id: string; // one-way SHA-256 hash of ideaId + uid
  ideaId: string;
  reason: string;
  createdDay: string;
}

export interface BlockedAlias {
  id: string; // `${communityId}_${aliasId}`
  communityId: string;
  aliasId: string;
  reason: string;
  createdAt: string;
}

export interface AliasDailyRateLimit {
  id: string; // `${communityId}_${aliasId}_${createdDay}`
  communityId: string;
  aliasId: string;
  createdDay: string;
  count: number;
}
