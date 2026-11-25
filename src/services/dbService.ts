import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  onSnapshot,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import { db, hasLiveFirebaseConfig } from '../firebase/config';
import {
  DEMO_USERS,
  DEMO_DEPARTMENTS,
  DEMO_ROOMS,
  DEMO_SUBJECTS,
  DEMO_FACULTY_PROFILES,
  DEMO_FACULTY_STATUS,
  DEMO_PERMISSIONS,
  DEMO_COMPLAINTS,
  DEMO_COMPLAINT_VAULT,
  DEMO_COMPLAINT_UPDATES,
  DEMO_RULEBOOKS,
  DEMO_RULEBOOK_SECTIONS,
  DEMO_CHAT_LOGS,
  DEMO_KT_RESULTS,
  DEMO_KT_STUDENTS,
  DEMO_KT_STUDY_FILES,
  DEMO_KT_TIMETABLE,
  DEMO_KT_STATUS_HISTORY,
  DEMO_NOTIFICATIONS,
  DEMO_AUDIT_LOGS,
  DEMO_ACADEMIC_YEARS,
  DEMO_DEPARTMENT_NOTES,
  DEFAULT_SYSTEM_SETTINGS,
} from '../firebase/seed';
import type { User } from '../types';

const STORAGE_KEY_PREFIX = 'campusmitra_db_';

// In-memory store + LocalStorage backup for mock/demo mode
export class LocalStore {
  private data: Record<string, Record<string, any>> = {};
  private listeners: Record<string, Set<(docs: any[]) => void>> = {};
  private docListeners: Record<string, Set<(data: any) => void>> = {};

  constructor() {
    this.initStore();
  }

  private initStore() {
    const collections = [
      'users',
      'departments',
      'rooms',
      'subjects',
      'faculty_profiles',
      'faculty_status',
      'user_permissions',
      'complaints',
      'complaint_identity_vault',
      'complaint_updates',
      'complaint_reactions',
      'identity_access_log',
      'rulebooks',
      'rulebook_sections',
      'chat_logs',
      'kt_results',
      'kt_students',
      'kt_study_files',
      'kt_timetable',
      'kt_status_history',
      'notifications',
      'audit_logs',
      'academic_years',
      'department_notes',
      'system_settings',
    ];

    collections.forEach((col) => {
      const saved = localStorage.getItem(STORAGE_KEY_PREFIX + col);
      if (saved) {
        try {
          this.data[col] = JSON.parse(saved);
        } catch {
          this.data[col] = {};
        }
      } else {
        this.data[col] = {};
      }
    });

    // If users collection is empty, seed demo users
    if (Object.keys(this.data['users'] || {}).length === 0) {
      this.seedDefaults();
    } else {
      // Ensure super admin and updated admin exist in existing storage
      if (!this.data['users']['user_super_admin_01']) {
        const superAdmin = DEMO_USERS.find((u) => u.role === 'SUPER_ADMIN');
        if (superAdmin) this.data['users'][superAdmin.id] = superAdmin;
      }
      if (this.data['users']['user_admin_01'] && this.data['users']['user_admin_01'].fullName.includes('Dean')) {
        const regularAdmin = DEMO_USERS.find((u) => u.id === 'user_admin_01');
        if (regularAdmin) this.data['users']['user_admin_01'] = regularAdmin;
      }
      this.persist('users');

      if (Object.keys(this.data['complaints'] || {}).length === 0) {
        this.seedComplaints();
      }
      if (Object.keys(this.data['rulebooks'] || {}).length === 0) {
        this.seedRulebooks();
      }
      if (Object.keys(this.data['kt_students'] || {}).length === 0) {
        this.seedKT();
      }
      if (Object.keys(this.data['notifications'] || {}).length === 0) {
        this.seedPolishData();
      }
      if (Object.keys(this.data['academic_years'] || {}).length === 0) {
        this.seedDepartmentNotes();
      }
      if (Object.keys(this.data['system_settings'] || {}).length === 0) {
        this.data['system_settings'][DEFAULT_SYSTEM_SETTINGS.id] = DEFAULT_SYSTEM_SETTINGS;
        this.persist('system_settings');
      }
    }
  }

  public seedDepartmentNotes() {
    DEMO_ACADEMIC_YEARS.forEach((ay) => {
      this.data['academic_years'][ay.id] = ay;
    });
    DEMO_DEPARTMENT_NOTES.forEach((dn) => {
      this.data['department_notes'][dn.id] = dn;
    });
    this.persist('academic_years');
    this.persist('department_notes');
  }

  public seedPolishData() {
    DEMO_NOTIFICATIONS.forEach((n) => {
      this.data['notifications'][n.id] = n;
    });
    DEMO_AUDIT_LOGS.forEach((a) => {
      this.data['audit_logs'][a.id] = a;
    });
    this.persist('notifications');
    this.persist('audit_logs');
  }

  public seedKT() {
    DEMO_KT_RESULTS.forEach((r) => {
      this.data['kt_results'][r.id] = r;
    });
    DEMO_KT_STUDENTS.forEach((s) => {
      this.data['kt_students'][s.id] = s;
    });
    DEMO_KT_STUDY_FILES.forEach((f) => {
      this.data['kt_study_files'][f.id] = f;
    });
    DEMO_KT_TIMETABLE.forEach((t) => {
      this.data['kt_timetable'][t.id] = t;
    });
    DEMO_KT_STATUS_HISTORY.forEach((h) => {
      this.data['kt_status_history'][h.id] = h;
    });
    this.persist('kt_results');
    this.persist('kt_students');
    this.persist('kt_study_files');
    this.persist('kt_timetable');
    this.persist('kt_status_history');
  }

  public seedRulebooks() {
    DEMO_RULEBOOKS.forEach((rb) => {
      this.data['rulebooks'][rb.id] = rb;
    });
    DEMO_RULEBOOK_SECTIONS.forEach((sec) => {
      this.data['rulebook_sections'][sec.id] = sec;
    });
    DEMO_CHAT_LOGS.forEach((cl) => {
      this.data['chat_logs'][cl.id] = cl;
    });
    this.persist('rulebooks');
    this.persist('rulebook_sections');
    this.persist('chat_logs');
  }

  public seedComplaints() {
    DEMO_COMPLAINTS.forEach((c) => {
      this.data['complaints'][c.id] = c;
    });
    DEMO_COMPLAINT_VAULT.forEach((v) => {
      this.data['complaint_identity_vault'][v.id] = v;
    });
    DEMO_COMPLAINT_UPDATES.forEach((u) => {
      this.data['complaint_updates'][u.id] = u;
    });
    this.persist('complaints');
    this.persist('complaint_identity_vault');
    this.persist('complaint_updates');
  }

  public seedDefaults() {
    DEMO_USERS.forEach((u) => {
      this.data['users'][u.id] = u;
    });
    DEMO_DEPARTMENTS.forEach((d) => {
      this.data['departments'][d.id] = d;
    });
    DEMO_ROOMS.forEach((r) => {
      this.data['rooms'][r.id] = r;
    });
    DEMO_SUBJECTS.forEach((s) => {
      this.data['subjects'][s.id] = s;
    });
    DEMO_FACULTY_PROFILES.forEach((f) => {
      this.data['faculty_profiles'][f.id] = f;
    });
    this.data['faculty_status'][DEMO_FACULTY_STATUS.id] = DEMO_FACULTY_STATUS;
    this.data['user_permissions'][DEMO_PERMISSIONS.id] = DEMO_PERMISSIONS;
    this.data['system_settings'][DEFAULT_SYSTEM_SETTINGS.id] = DEFAULT_SYSTEM_SETTINGS;

    this.persist('users');
    this.persist('departments');
    this.persist('rooms');
    this.persist('subjects');
    this.persist('faculty_profiles');
    this.persist('faculty_status');
    this.persist('user_permissions');
    this.persist('system_settings');

    this.seedComplaints();
    this.seedRulebooks();
    this.seedKT();
    this.seedPolishData();
    this.seedDepartmentNotes();
  }

  private persist(col: string) {
    try {
      localStorage.setItem(STORAGE_KEY_PREFIX + col, JSON.stringify(this.data[col] || {}));
    } catch (e) {
      console.warn('LocalStorage save failed:', e);
    }
  }

  public getCollection(col: string): any[] {
    return Object.values(this.data[col] || {});
  }

  public getDoc(col: string, id: string): any | null {
    return this.data[col]?.[id] || null;
  }

  public setDoc(col: string, id: string, docData: any) {
    if (!this.data[col]) this.data[col] = {};
    const now = new Date().toISOString();
    const existing = this.data[col][id] || {};
    const merged = {
      ...existing,
      ...docData,
      id,
      createdAt: existing.createdAt || now,
      updatedAt: now,
    };
    this.data[col][id] = merged;
    this.persist(col);
    this.notifyCollection(col);
    this.notifyDoc(col, id, merged);
    return merged;
  }

  public updateDoc(col: string, id: string, docData: any) {
    if (!this.data[col] || !this.data[col][id]) {
      throw new Error(`Document ${col}/${id} does not exist`);
    }
    const merged = {
      ...this.data[col][id],
      ...docData,
      updatedAt: new Date().toISOString(),
    };
    this.data[col][id] = merged;
    this.persist(col);
    this.notifyCollection(col);
    this.notifyDoc(col, id, merged);
    return merged;
  }

  public deleteDoc(col: string, id: string) {
    if (this.data[col] && this.data[col][id]) {
      delete this.data[col][id];
      this.persist(col);
      this.notifyCollection(col);
      this.notifyDoc(col, id, null);
    }
  }

  public subscribeCollection(col: string, callback: (docs: any[]) => void): () => void {
    if (!this.listeners[col]) {
      this.listeners[col] = new Set();
    }
    this.listeners[col].add(callback);
    // Initial call
    callback(this.getCollection(col));

    return () => {
      this.listeners[col]?.delete(callback);
    };
  }

  public subscribeDoc(col: string, id: string, callback: (data: any) => void): () => void {
    const key = `${col}/${id}`;
    if (!this.docListeners[key]) {
      this.docListeners[key] = new Set();
    }
    this.docListeners[key].add(callback);
    callback(this.getDoc(col, id));

    return () => {
      this.docListeners[key]?.delete(callback);
    };
  }

  private notifyCollection(col: string) {
    const docs = this.getCollection(col);
    this.listeners[col]?.forEach((cb) => {
      try {
        cb(docs);
      } catch (e) {
        console.error(e);
      }
    });
  }

  private notifyDoc(col: string, id: string, data: any) {
    const key = `${col}/${id}`;
    this.docListeners[key]?.forEach((cb) => {
      try {
        cb(data);
      } catch (e) {
        console.error(e);
      }
    });
  }

  public resetAll() {
    Object.keys(this.data).forEach((col) => {
      localStorage.removeItem(STORAGE_KEY_PREFIX + col);
      this.data[col] = {};
    });
    this.seedDefaults();
  }
}

export const localStore = new LocalStore();

/**
 * Universal Database Service
 * Uses Live Firestore if configured; falls back transparently to reactive LocalStore.
 */
export const dbService = {
  async getUserByEmail(email: string): Promise<User | null> {
    const cleanEmail = email.trim().toLowerCase();
    const aliasEmail = cleanEmail.endsWith('@demo.edu')
      ? cleanEmail.replace('@demo.edu', '@campusmitra.edu')
      : cleanEmail.endsWith('@campusmitra.edu')
      ? cleanEmail.replace('@campusmitra.edu', '@demo.edu')
      : cleanEmail;

    if (hasLiveFirebaseConfig) {
      try {
        const usersRef = collection(db, 'users');
        const q = query(usersRef, where('email', 'in', [cleanEmail, aliasEmail]));
        const snap = await getDocs(q);
        if (!snap.empty) {
          const docSnap = snap.docs[0];
          return { id: docSnap.id, ...docSnap.data() } as User;
        }
      } catch (e) {
        console.warn('Live Firestore getUserByEmail error, falling back to local store:', e);
      }
    }
    // Local / demo check
    const users = localStore.getCollection('users') as User[];
    return users.find((u) => {
      const e = u.email.toLowerCase();
      return e === cleanEmail || e === aliasEmail;
    }) || null;
  },

  async getUserById(id: string): Promise<User | null> {
    if (hasLiveFirebaseConfig) {
      try {
        const snap = await getDoc(doc(db, 'users', id));
        if (snap.exists()) {
          return { id: snap.id, ...snap.data() } as User;
        }
      } catch (e) {
        console.warn('Live Firestore getUserById error:', e);
      }
    }
    return localStore.getDoc('users', id) as User | null;
  },

  async setDocument(colName: string, id: string, data: any) {
    if (hasLiveFirebaseConfig) {
      try {
        await setDoc(doc(db, colName, id), {
          ...data,
          updatedAt: serverTimestamp(),
        }, { merge: true });
      } catch (e) {
        console.warn(`Live Firestore setDoc error on ${colName}/${id}:`, e);
      }
    }
    return localStore.setDoc(colName, id, data);
  },

  async updateDocument(colName: string, id: string, data: any) {
    if (hasLiveFirebaseConfig) {
      try {
        await updateDoc(doc(db, colName, id), {
          ...data,
          updatedAt: serverTimestamp(),
        });
      } catch (e) {
        console.warn(`Live Firestore updateDoc error on ${colName}/${id}:`, e);
      }
    }
    return localStore.updateDoc(colName, id, data);
  },

  async deleteDocument(colName: string, id: string) {
    if (hasLiveFirebaseConfig) {
      try {
        await deleteDoc(doc(db, colName, id));
      } catch (e) {
        console.warn(`Live Firestore deleteDoc error on ${colName}/${id}:`, e);
      }
    }
    return localStore.deleteDoc(colName, id);
  },

  onCollectionSnapshot(colName: string, callback: (docs: any[]) => void): () => void {
    if (hasLiveFirebaseConfig) {
      try {
        const unsubscribe = onSnapshot(collection(db, colName), (snap) => {
          const docs = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
          callback(docs);
        }, (err) => {
          console.warn(`Firestore onSnapshot error on ${colName}:`, err);
        });
        return unsubscribe;
      } catch (e) {
        console.warn(`Could not attach live listener on ${colName}:`, e);
      }
    }
    return localStore.subscribeCollection(colName, callback);
  },

  onDocSnapshot(colName: string, id: string, callback: (data: any) => void): () => void {
    if (hasLiveFirebaseConfig) {
      try {
        const unsubscribe = onSnapshot(doc(db, colName, id), (snap) => {
          if (snap.exists()) {
            callback({ id: snap.id, ...snap.data() });
          } else {
            callback(null);
          }
        }, (err) => {
          console.warn(`Firestore onSnapshot error on ${colName}/${id}:`, err);
        });
        return unsubscribe;
      } catch (e) {
        console.warn(`Could not attach doc listener on ${colName}/${id}:`, e);
      }
    }
    return localStore.subscribeDoc(colName, id, callback);
  },

  async logAudit(
    actorUser: User,
    action: string,
    targetCollection: string,
    targetDocumentId: string,
    metadata: Record<string, any> = {}
  ) {
    const id = `audit_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    const logData = {
      id,
      actorUserId: actorUser.id,
      actorEmail: actorUser.email,
      actorRole: actorUser.role,
      action,
      targetCollection,
      targetDocumentId,
      metadata,
      createdAt: new Date().toISOString(),
    };
    return this.setDocument('audit_logs', id, logData);
  },

  resetDemoData() {
    localStore.resetAll();
  },
};
