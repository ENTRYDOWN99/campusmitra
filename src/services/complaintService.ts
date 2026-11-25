import type {
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  ComplaintIdentityVault,
  ComplaintUpdate,
  ComplaintReaction,
  IdentityAccessLog,
  User,
} from '../types';
import { dbService, localStore } from './dbService';

/**
 * Generates an untraceable random alias, e.g. "Student-7F3A"
 * Never derived from real user ID or email.
 */
export function generateRandomAlias(): string {
  const chars = '0123456789ABCDEF';
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `Student-${code}`;
}

export interface SubmitComplaintInput {
  category: ComplaintCategory;
  subject: string;
  description: string;
  photoUrls: string[];
  targetEntityId?: string;
  targetEntityName?: string;
}

export const complaintService = {
  /**
   * Submit a complaint:
   * 1. Creates `complaints` record with random alias only.
   * 2. Writes real identity solely to `complaint_identity_vault`.
   */
  async submitComplaint(
    studentUser: User,
    input: SubmitComplaintInput
  ): Promise<{ complaint: Complaint; vault: ComplaintIdentityVault }> {
    const complaintId = `comp_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const alias = generateRandomAlias();
    const now = new Date().toISOString();

    const complaintData: Complaint = {
      id: complaintId,
      alias,
      category: input.category,
      subject: input.subject.trim(),
      description: input.description.trim(),
      photoUrls: input.photoUrls || [],
      status: 'SUBMITTED',
      targetEntityId: input.targetEntityId,
      targetEntityName: input.targetEntityName,
      escalatedToPrincipal: false,
      thumbsUpCount: 0,
      thumbsDownCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    const vaultData: ComplaintIdentityVault = {
      id: complaintId,
      realUserId: studentUser.id,
      realUserEmail: studentUser.email,
      realUserName: studentUser.fullName,
      studentRollNo: studentUser.studentRollNo || 'N/A',
      submittedAt: now,
    };

    // 1. Save public complaint document (no identity fields)
    await dbService.setDocument('complaints', complaintId, complaintData);

    // 2. Save identity document in vault (read strictly guarded)
    await dbService.setDocument('complaint_identity_vault', complaintId, vaultData);

    // 3. Log audit event
    await dbService.logAudit(studentUser, 'SUBMIT_COMPLAINT', 'complaints', complaintId, {
      alias,
      category: input.category,
    });

    return { complaint: complaintData, vault: vaultData };
  },

  /**
   * Status transitions validator
   */
  validateStatusTransition(
    currentStatus: ComplaintStatus,
    newStatus: ComplaintStatus,
    userRole: string
  ): { valid: boolean; reason?: string } {
    if (userRole === 'ADMIN' || userRole === 'SUPER_ADMIN') {
      const adminAllowed: Record<ComplaintStatus, ComplaintStatus[]> = {
        SUBMITTED: ['UNDER_REVIEW', 'REJECTED_SPAM', 'PUBLISHED'],
        UNDER_REVIEW: ['PUBLISHED', 'REJECTED_SPAM', 'ASSIGNED'],
        PUBLISHED: ['ASSIGNED', 'REJECTED_SPAM'],
        ASSIGNED: ['IN_PROGRESS', 'RESOLVED', 'CLOSED'],
        IN_PROGRESS: ['RESOLVED', 'CLOSED'],
        RESOLVED: ['CLOSED', 'REOPENED', 'ASSIGNED'],
        CLOSED: ['REOPENED'],
        REOPENED: ['UNDER_REVIEW', 'ASSIGNED'],
        REJECTED_SPAM: ['UNDER_REVIEW'],
      };
      if (adminAllowed[currentStatus]?.includes(newStatus)) {
        return { valid: true };
      }
      return {
        valid: false,
        reason: `Admin cannot move complaint from ${currentStatus} to ${newStatus}`,
      };
    }

    if (userRole === 'FACULTY') {
      if (currentStatus === 'ASSIGNED' && newStatus === 'IN_PROGRESS') {
        return { valid: true };
      }
      if (currentStatus === 'IN_PROGRESS' && newStatus === 'RESOLVED') {
        return { valid: true };
      }
      return {
        valid: false,
        reason: `${userRole} can only transition ASSIGNED -> IN_PROGRESS -> RESOLVED`,
      };
    }

    if (userRole === 'STUDENT') {
      if (currentStatus === 'RESOLVED' && (newStatus === 'CLOSED' || newStatus === 'REOPENED')) {
        return { valid: true };
      }
      return {
        valid: false,
        reason: 'Students can only confirm CLOSED or choose REOPENED on RESOLVED complaints',
      };
    }

    return { valid: false, reason: 'Unauthorized role for status transition' };
  },

  /**
   * Transition complaint status
   */
  async updateStatus(
    complaintId: string,
    newStatus: ComplaintStatus,
    actorUser: User,
    reasonOrNote?: string
  ): Promise<void> {
    const complaint = localStore.getDoc('complaints', complaintId) as Complaint | null;
    if (!complaint) {
      throw new Error(`Complaint ${complaintId} not found`);
    }

    const validation = this.validateStatusTransition(complaint.status, newStatus, actorUser.role);
    if (!validation.valid) {
      throw new Error(validation.reason);
    }

    await dbService.updateDocument('complaints', complaintId, {
      status: newStatus,
      updatedAt: new Date().toISOString(),
    });

    if (reasonOrNote) {
      await this.addUpdate(
        complaintId,
        actorUser,
        reasonOrNote,
        [],
        newStatus,
        complaint.status
      );
    }

    await dbService.logAudit(actorUser, 'UPDATE_COMPLAINT_STATUS', 'complaints', complaintId, {
      previousStatus: complaint.status,
      newStatus,
      note: reasonOrNote,
    });
  },

  /**
   * Assign complaint to Faculty / HOD (Admin only)
   * Enforces: Cannot assign to the person the complaint is about.
   */
  async assignComplaint(
    complaintId: string,
    adminUser: User,
    targetUserId: string,
    targetRole: 'FACULTY',
    targetUserName: string
  ): Promise<void> {
    const complaint = localStore.getDoc('complaints', complaintId) as Complaint | null;
    if (!complaint) throw new Error(`Complaint ${complaintId} not found`);

    if (complaint.targetEntityId && complaint.targetEntityId === targetUserId) {
      throw new Error(
        'Policy Violation: Cannot assign a complaint to the person it is filed against!'
      );
    }

    await dbService.updateDocument('complaints', complaintId, {
      assignedToUserId: targetUserId,
      assignedToRole: targetRole,
      status: 'ASSIGNED',
      updatedAt: new Date().toISOString(),
    });

    await this.addUpdate(
      complaintId,
      adminUser,
      `Complaint assigned to ${targetRole.toLowerCase()} member: ${targetUserName}`,
      [],
      'ASSIGNED',
      complaint.status
    );

    await dbService.logAudit(adminUser, 'ASSIGN_COMPLAINT', 'complaints', complaintId, {
      assignedToUserId: targetUserId,
      assignedToRole: targetRole,
    });
  },

  /**
   * Add a progress or resolution update
   */
  async addUpdate(
    complaintId: string,
    authorUser: User,
    updateText: string,
    proofPhotoUrls: string[] = [],
    newStatus?: ComplaintStatus,
    previousStatus?: ComplaintStatus
  ): Promise<ComplaintUpdate> {
    const updateId = `upd_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const now = new Date().toISOString();

    const updateDocData: ComplaintUpdate = {
      id: updateId,
      complaintId,
      authorId: authorUser.id,
      authorRole: authorUser.role,
      updateText: updateText.trim(),
      proofPhotoUrls,
      previousStatus,
      newStatus,
      createdAt: now,
    };

    await dbService.setDocument('complaint_updates', updateId, updateDocData);
    return updateDocData;
  },

  /**
   * Audited Vault Access:
   * Admin enters mandatory reason -> logged to `identity_access_log` -> returns vault doc.
   */
  async viewIdentityWithAudit(
    adminUser: User,
    complaintId: string,
    mandatoryReason: string
  ): Promise<ComplaintIdentityVault> {
    if (adminUser.role !== 'ADMIN' && adminUser.role !== 'SUPER_ADMIN') {
      throw new Error('Access Denied: Only administrators can query the Identity Vault.');
    }

    const trimmedReason = mandatoryReason.trim();
    if (trimmedReason.length < 8) {
      throw new Error('A specific audit justification (min 8 characters) is required.');
    }

    // 1. Fetch from vault
    const vaultDoc = localStore.getDoc('complaint_identity_vault', complaintId) as ComplaintIdentityVault | null;
    if (!vaultDoc) {
      throw new Error(`Identity Vault record for complaint ${complaintId} does not exist.`);
    }

    // 2. Append-only log
    const logId = `log_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const accessLog: IdentityAccessLog = {
      id: logId,
      complaintId,
      accessedByUserId: adminUser.id,
      accessedByEmail: adminUser.email,
      reason: trimmedReason,
      accessedAt: new Date().toISOString(),
    };
    await dbService.setDocument('identity_access_log', logId, accessLog);

    // 3. General audit log
    await dbService.logAudit(adminUser, 'IDENTITY_VAULT_ACCESSED', 'complaint_identity_vault', complaintId, {
      logId,
      reason: trimmedReason,
    });

    return vaultDoc;
  },

  /**
   * Fetch access history logs for a complaint (Admin only)
   */
  getIdentityAccessLogs(complaintId: string): IdentityAccessLog[] {
    const allLogs = localStore.getCollection('identity_access_log') as IdentityAccessLog[];
    return allLogs
      .filter((l) => l.complaintId === complaintId)
      .sort((a, b) => new Date(b.accessedAt).getTime() - new Date(a.accessedAt).getTime());
  },

  /**
   * Thumbs up / down reaction (one per user, changeable)
   */
  async toggleReaction(
    userId: string,
    complaintId: string,
    reactionType: 'UP' | 'DOWN'
  ): Promise<void> {
    const reactionId = `${complaintId}_${userId}`;
    const existing = localStore.getDoc('complaint_reactions', reactionId) as ComplaintReaction | null;
    const complaint = localStore.getDoc('complaints', complaintId) as Complaint | null;
    if (!complaint) return;

    let upDelta = 0;
    let downDelta = 0;
    const now = new Date().toISOString();

    if (!existing) {
      // New reaction
      if (reactionType === 'UP') upDelta = 1;
      else downDelta = 1;

      await dbService.setDocument('complaint_reactions', reactionId, {
        id: reactionId,
        complaintId,
        userId,
        reactionType,
        createdAt: now,
        updatedAt: now,
      });
    } else if (existing.reactionType === reactionType) {
      // Remove reaction
      if (reactionType === 'UP') upDelta = -1;
      else downDelta = -1;

      await dbService.deleteDocument('complaint_reactions', reactionId);
    } else {
      // Flip reaction
      if (reactionType === 'UP') {
        upDelta = 1;
        downDelta = -1;
      } else {
        upDelta = -1;
        downDelta = 1;
      }

      await dbService.updateDocument('complaint_reactions', reactionId, {
        reactionType,
        updatedAt: now,
      });
    }

    const newUp = Math.max(0, (complaint.thumbsUpCount || 0) + upDelta);
    const newDown = Math.max(0, (complaint.thumbsDownCount || 0) + downDelta);

    await dbService.updateDocument('complaints', complaintId, {
      thumbsUpCount: newUp,
      thumbsDownCount: newDown,
      updatedAt: now,
    });
  },

  /**
   * Check for 24-hour first response SLA breach and trigger Escalation to Principal
   */
  async checkAndEscalateSLA(complaints: Complaint[]): Promise<number> {
    const now = Date.now();
    const twentyFourHoursMs = 24 * 60 * 60 * 1000;
    let escalatedCount = 0;

    for (const c of complaints) {
      if (c.status === 'SUBMITTED' && !c.escalatedToPrincipal) {
        const submittedTime = new Date(c.createdAt).getTime();
        if (now - submittedTime > twentyFourHoursMs) {
          await dbService.updateDocument('complaints', c.id, {
            escalatedToPrincipal: true,
            escalatedAt: new Date().toISOString(),
          });
          escalatedCount++;
        }
      }
    }
    return escalatedCount;
  },

  /**
   * Manually trigger SLA escalation on a complaint for testing / demo purposes
   */
  async simulateSLAEscalation(complaintId: string): Promise<void> {
    await dbService.updateDocument('complaints', complaintId, {
      escalatedToPrincipal: true,
      escalatedAt: new Date().toISOString(),
    });
  },
};
