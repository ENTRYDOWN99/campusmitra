import { dbService, localStore } from './dbService';
import { hasLiveFirebaseConfig, db } from '../firebase/config';
import { runTransaction, doc } from 'firebase/firestore';
import type {
  FacultyStatus,
  FacultyAvailabilityStatus,
  QueueEntry,
  Appointment,
  AppointmentStatus,
  Feedback,
  Notification,
} from '../types';

export const facultyService = {
  // --- Faculty Live Status ---
  async updateStatus(
    facultyId: string,
    status: FacultyAvailabilityStatus,
    returnTime: string,
    locationText: string,
    updatedBy: string
  ): Promise<FacultyStatus> {
    const data: FacultyStatus = {
      id: facultyId,
      status,
      returnTime: returnTime || 'Available now',
      locationText: locationText || 'Faculty Cabin',
      lastUpdatedBy: updatedBy,
      updatedAt: new Date().toISOString(),
    };

    await dbService.setDocument('faculty_status', facultyId, data);
    return data;
  },

  subscribeStatus(facultyId: string, callback: (status: FacultyStatus | null) => void): () => void {
    return dbService.onDocSnapshot('faculty_status', facultyId, callback);
  },

  subscribeAllFacultyStatuses(callback: (statuses: FacultyStatus[]) => void): () => void {
    return dbService.onCollectionSnapshot('faculty_status', (docs) => {
      callback(docs as FacultyStatus[]);
    });
  },

  // --- PATH 1: Virtual Queue ---
  async getStudentActiveQueueEntry(studentId: string): Promise<QueueEntry | null> {
    const allQueues = localStore.getCollection('queue_entries') as QueueEntry[];
    return (
      allQueues.find(
        (q) => q.studentId === studentId && (q.status === 'WAITING' || q.status === 'CALLED')
      ) || null
    );
  },

  async joinVirtualQueue(
    facultyId: string,
    studentId: string,
    studentName: string,
    studentRollNo?: string,
    notes?: string
  ): Promise<{ success: boolean; entry?: QueueEntry; error?: string }> {
    // Constraint: One active queue entry per student
    const existing = await this.getStudentActiveQueueEntry(studentId);
    if (existing) {
      return {
        success: false,
        error: `You already have an active queue ticket (#${existing.tokenNumber}) with a faculty member. Please wait or cancel before joining another.`,
      };
    }

    // Check faculty availability
    const statusDoc = (await dbService.getUserById ? localStore.getDoc('faculty_status', facultyId) : null) as FacultyStatus | null;
    if (statusDoc && statusDoc.status !== 'AVAILABLE') {
      return {
        success: false,
        error: `Faculty is currently marked as ${statusDoc.status}. Please book an appointment instead (Path 2).`,
      };
    }

    // Determine next token number for this faculty
    const allEntries = (localStore.getCollection('queue_entries') as QueueEntry[]).filter(
      (e) => e.facultyId === facultyId
    );
    const nextTokenNumber = allEntries.length > 0
      ? Math.max(...allEntries.map((e) => e.tokenNumber || 0)) + 1
      : 1;

    const entryId = `queue_${facultyId}_${studentId}_${Date.now()}`;
    const now = new Date().toISOString();

    const newEntry: QueueEntry = {
      id: entryId,
      facultyId,
      studentId,
      studentName,
      studentRollNo,
      tokenNumber: nextTokenNumber,
      status: 'WAITING',
      notes: notes || '',
      joinedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    await dbService.setDocument('queue_entries', entryId, newEntry);

    // Send notification to Faculty
    await this.sendNotification(
      facultyId,
      'New Student in Queue',
      `${studentName} joined your queue (Token #${nextTokenNumber}).`,
      'QUEUE',
      '/faculty'
    );

    return { success: true, entry: newEntry };
  },

  async callNextStudent(_facultyId: string, entryId: string, studentId: string, tokenNumber: number): Promise<void> {
    const now = new Date().toISOString();
    await dbService.updateDocument('queue_entries', entryId, {
      status: 'CALLED',
      calledAt: now,
    });

    // High priority in-app alert notification to student
    await this.sendNotification(
      studentId,
      '🔔 YOUR TOKEN HAS BEEN CALLED!',
      `Token #${tokenNumber}: Please proceed to the faculty cabin immediately.`,
      'QUEUE',
      '/student'
    );
  },

  async markQueueCompleted(entryId: string, studentId: string): Promise<void> {
    const now = new Date().toISOString();
    await dbService.updateDocument('queue_entries', entryId, {
      status: 'COMPLETED',
      completedAt: now,
    });

    // Notify student to give feedback
    await this.sendNotification(
      studentId,
      'Consultation Completed',
      'Your consultation is marked completed. Please take a moment to share your feedback.',
      'QUEUE',
      '/student'
    );
  },

  async skipQueueStudent(entryId: string, studentId: string): Promise<void> {
    await dbService.updateDocument('queue_entries', entryId, {
      status: 'SKIPPED',
    });

    await this.sendNotification(
      studentId,
      'Queue Token Skipped',
      'You were marked as no-show. You may rejoin the queue if needed.',
      'QUEUE',
      '/student'
    );
  },

  async cancelQueueTicket(entryId: string): Promise<void> {
    await dbService.updateDocument('queue_entries', entryId, {
      status: 'CANCELLED',
    });
  },

  subscribeFacultyQueue(facultyId: string, callback: (entries: QueueEntry[]) => void): () => void {
    return dbService.onCollectionSnapshot('queue_entries', (docs) => {
      const list = (docs as QueueEntry[])
        .filter((e) => e.facultyId === facultyId)
        .sort((a, b) => a.tokenNumber - b.tokenNumber);
      callback(list);
    });
  },

  subscribeStudentActiveQueue(studentId: string, callback: (entry: QueueEntry | null) => void): () => void {
    return dbService.onCollectionSnapshot('queue_entries', (docs) => {
      const active = (docs as QueueEntry[]).find(
        (e) => e.studentId === studentId && (e.status === 'WAITING' || e.status === 'CALLED')
      );
      callback(active || null);
    });
  },

  // --- PATH 2: Appointments with Double-Booking Prevention ---
  async bookAppointment(
    facultyId: string,
    studentId: string,
    studentName: string,
    slotDateTime: string,
    durationMinutes: number,
    reason: string
  ): Promise<{ success: boolean; appointment?: Appointment; error?: string }> {
    // 1. Double-booking prevention via transaction / atomic check
    const existingAppointments = (localStore.getCollection('appointments') as Appointment[]).filter(
      (a) =>
        a.facultyId === facultyId &&
        a.slotDateTime === slotDateTime &&
        a.status !== 'REJECTED' &&
        a.status !== 'CANCELLED'
    );

    if (existingAppointments.length > 0) {
      return {
        success: false,
        error: 'Slot conflict: This time slot is already booked for this faculty. Please pick another time slot.',
      };
    }

    // If live Firestore is enabled, use Firestore transaction
    if (hasLiveFirebaseConfig) {
      try {
        const slotKey = `${facultyId}_${slotDateTime.replace(/[^a-zA-Z0-9]/g, '_')}`;
        const slotLockRef = doc(db, 'appointment_locks', slotKey);

        await runTransaction(db, async (transaction) => {
          const lockDoc = await transaction.get(slotLockRef);
          if (lockDoc.exists()) {
            throw new Error('Slot conflict: Double-booking detected in live Firestore transaction.');
          }
          transaction.set(slotLockRef, {
            facultyId,
            slotDateTime,
            studentId,
            bookedAt: new Date().toISOString(),
          });
        });
      } catch (err: any) {
        return {
          success: false,
          error: err.message || 'Slot is no longer available.',
        };
      }
    }

    const appointmentId = `appt_${facultyId}_${studentId}_${Date.now()}`;
    const now = new Date().toISOString();

    const appointment: Appointment = {
      id: appointmentId,
      facultyId,
      studentId,
      studentName,
      slotDateTime,
      durationMinutes: durationMinutes || 20,
      reason,
      status: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    await dbService.setDocument('appointments', appointmentId, appointment);

    // Notify faculty of appointment request
    await this.sendNotification(
      facultyId,
      'New Appointment Request',
      `${studentName} requested a consultation slot on ${new Date(slotDateTime).toLocaleDateString()} at ${new Date(slotDateTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}.`,
      'APPOINTMENT',
      '/faculty'
    );

    return { success: true, appointment };
  },

  async respondAppointment(
    appointmentId: string,
    status: AppointmentStatus,
    studentId: string,
    facultyName: string,
    facultyNote?: string,
    rescheduledSlot?: string
  ): Promise<void> {
    const updateData: Partial<Appointment> = {
      status,
      facultyNote: facultyNote || '',
    };
    if (rescheduledSlot) {
      updateData.slotDateTime = rescheduledSlot;
    }

    await dbService.updateDocument('appointments', appointmentId, updateData);

    const titleMap: Record<string, string> = {
      ACCEPTED: 'Appointment Accepted',
      REJECTED: 'Appointment Declined',
      RESCHEDULED: 'Appointment Rescheduled',
      COMPLETED: 'Appointment Completed',
      CANCELLED: 'Appointment Cancelled',
    };

    const notePart = facultyNote ? ` Note: "${facultyNote}"` : '';
    await this.sendNotification(
      studentId,
      titleMap[status] || 'Appointment Updated',
      `Prof. ${facultyName} has marked your appointment as ${status}.${notePart}`,
      'APPOINTMENT',
      '/student'
    );
  },

  subscribeFacultyAppointments(facultyId: string, callback: (appts: Appointment[]) => void): () => void {
    return dbService.onCollectionSnapshot('appointments', (docs) => {
      const list = (docs as Appointment[])
        .filter((a) => a.facultyId === facultyId)
        .sort((a, b) => new Date(b.slotDateTime).getTime() - new Date(a.slotDateTime).getTime());
      callback(list);
    });
  },

  subscribeStudentAppointments(studentId: string, callback: (appts: Appointment[]) => void): () => void {
    return dbService.onCollectionSnapshot('appointments', (docs) => {
      const list = (docs as Appointment[])
        .filter((a) => a.studentId === studentId)
        .sort((a, b) => new Date(b.slotDateTime).getTime() - new Date(a.slotDateTime).getTime());
      callback(list);
    });
  },

  // --- Feedback Collection ---
  async submitFeedback(
    type: 'QUEUE' | 'APPOINTMENT',
    facultyId: string,
    studentId: string,
    rating: number,
    comments?: string
  ): Promise<Feedback> {
    const feedbackId = `fb_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const data: Feedback = {
      id: feedbackId,
      type,
      facultyId,
      studentId,
      rating,
      comments: comments || '',
      createdAt: new Date().toISOString(),
    };

    await dbService.setDocument('feedback', feedbackId, data);
    return data;
  },

  // --- Notifications Helper ---
  async sendNotification(
    recipientUserId: string,
    title: string,
    body: string,
    type: Notification['type'],
    linkUrl?: string
  ): Promise<Notification> {
    const id = `notif_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const data: Notification = {
      id,
      recipientUserId,
      title,
      body,
      type,
      linkUrl,
      isRead: false,
      createdAt: new Date().toISOString(),
    };

    await dbService.setDocument('notifications', id, data);
    return data;
  },

  subscribeUserNotifications(userId: string, callback: (notifs: Notification[]) => void): () => void {
    return dbService.onCollectionSnapshot('notifications', (docs) => {
      const userNotifs = (docs as Notification[])
        .filter((n) => n.recipientUserId === userId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(userNotifs);
    });
  },
};
