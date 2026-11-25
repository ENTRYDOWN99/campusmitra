import type {
  KTResult,
  KTStudent,
  KTStudentStatus,
  KTStudyFile,
  StudyFileApprovalStatus,
  KTTimetable,
  KTStatusHistory,
  User,
  DepartmentNote,
  AcademicYear,
  Subject,
} from '../types';
import { dbService, localStore } from './dbService';

export interface ParsedCSVRow {
  studentRollNo: string;
  studentName: string;
  studentEmail: string;
  subjectCode: string;
  subjectName: string;
  semester: number;
  internalMarks: number;
  externalMarks: number;
  totalMarks: number;
  hasKT: boolean;
  status: KTStudentStatus;
}

export const ktService = {
  /**
   * Parse CSV result file text
   * Format: RollNo, StudentName, Email, SubjectCode, SubjectName, Semester, InternalMarks, ExternalMarks
   */
  parseResultsCSV(csvText: string): ParsedCSVRow[] {
    const lines = csvText.trim().split('\n');
    if (lines.length <= 1) return [];

    const rows: ParsedCSVRow[] = [];
    const startIndex = lines[0].toLowerCase().includes('roll') ? 1 : 0;

    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      const parts = line.split(',').map((p) => p.trim());
      if (parts.length >= 7) {
        const studentRollNo = parts[0];
        const studentName = parts[1];
        const studentEmail = parts[2] || `${studentRollNo.toLowerCase()}@campusmitra.edu`;
        const subjectCode = parts[3];
        const subjectName = parts[4];
        const semester = parseInt(parts[5], 10) || 5;
        const internalMarks = parseFloat(parts[6]) || 0;
        const externalMarks = parseFloat(parts[7]) || 0;
        const totalMarks = internalMarks + externalMarks;

        // Passing criteria: >= 40 total AND external >= 24 (out of 60)
        const hasKT = totalMarks < 40 || externalMarks < 24;
        const status: KTStudentStatus = hasKT ? 'PENDING' : 'CLEARED';

        rows.push({
          studentRollNo,
          studentName,
          studentEmail,
          subjectCode,
          subjectName,
          semester,
          internalMarks,
          externalMarks,
          totalMarks,
          hasKT,
          status,
        });
      }
    }
    return rows;
  },

  /**
   * Admin publishes regular exam results and creates KT entries for flagged students
   */
  async publishKTResults(
    adminUser: User,
    examSession: string,
    batchYear: string,
    semester: number,
    parsedRows: ParsedCSVRow[]
  ): Promise<KTResult> {
    const resultId = `ktr_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const resultDoc: KTResult = {
      id: resultId,
      examSession: examSession.trim(),
      batchYear: batchYear.trim(),
      semester,
      publishedBy: adminUser.fullName,
      isFinal: false,
      createdAt: now,
      updatedAt: now,
    };

    await dbService.setDocument('kt_results', resultId, resultDoc);

    const allUsers = localStore.getCollection('users') as User[];

    // Save only students flagged with KT into kt_students
    const ktRows = parsedRows.filter((r) => r.hasKT);
    for (const r of ktRows) {
      const studentKtId = `kts_${resultId}_${r.studentRollNo}_${r.subjectCode}`;
      const matchedUser = allUsers.find(
        (u) =>
          u.studentRollNo?.toLowerCase() === r.studentRollNo.toLowerCase() ||
          u.email.toLowerCase() === r.studentEmail.toLowerCase()
      );

      const studentDoc: KTStudent = {
        id: studentKtId,
        ktResultId: resultId,
        studentId: matchedUser ? matchedUser.id : `student_${r.studentRollNo}`,
        studentRollNo: r.studentRollNo,
        studentName: r.studentName,
        subjectId: `sub_${r.subjectCode.toLowerCase()}`,
        subjectCode: r.subjectCode,
        subjectName: r.subjectName,
        semester: r.semester,
        internalMarks: r.internalMarks,
        externalMarks: r.externalMarks,
        status: 'PENDING',
        attemptNumber: 1,
        createdAt: now,
        updatedAt: now,
      };

      await dbService.setDocument('kt_students', studentKtId, studentDoc);

      // Append history
      await this.appendStatusHistory(
        studentDoc.studentId,
        studentDoc.subjectId,
        'PENDING',
        'PENDING',
        adminUser.id,
        `Result declared for ${examSession}: ${r.totalMarks}/100 (KT flagged in ${r.subjectCode})`
      );
    }

    await dbService.logAudit(adminUser, 'PUBLISH_KT_RESULTS', 'kt_results', resultId, {
      examSession,
      semester,
      totalStudentsEvaluated: parsedRows.length,
      ktCount: ktRows.length,
    });

    return resultDoc;
  },

  /**
   * Faculty uploads study notes / question paper (Status is PENDING until approved by Admin)
   */
  async uploadStudyFile(
    facultyUser: User,
    subjectId: string,
    subjectCode: string,
    title: string,
    description: string,
    fileUrl: string,
    fileType: string = 'PDF'
  ): Promise<KTStudyFile> {
    const fileId = `ktf_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const fileDoc: KTStudyFile = {
      id: fileId,
      subjectId,
      subjectCode,
      title: title.trim(),
      description: description.trim(),
      fileUrl: fileUrl.trim(),
      fileType: fileType.toUpperCase(),
      uploadedByFacultyId: facultyUser.id,
      approvalStatus: 'PENDING', // STRICT: Requires Admin approval
      createdAt: now,
      updatedAt: now,
    };

    await dbService.setDocument('kt_study_files', fileId, fileDoc);

    await dbService.logAudit(facultyUser, 'UPLOAD_KT_STUDY_FILE', 'kt_study_files', fileId, {
      subjectCode,
      title,
    });

    return fileDoc;
  },

  /**
   * Admin approves or rejects a faculty study file
   */
  async moderateStudyFile(
    adminUser: User,
    fileId: string,
    decision: StudyFileApprovalStatus
  ): Promise<void> {
    await dbService.updateDocument('kt_study_files', fileId, {
      approvalStatus: decision,
      approvedByAdminId: adminUser.id,
      updatedAt: new Date().toISOString(),
    });

    await dbService.logAudit(adminUser, 'MODERATE_KT_STUDY_FILE', 'kt_study_files', fileId, {
      decision,
    });
  },

  /**
   * Admin schedules and publishes supplementary timetable
   */
  async publishTimetableEntry(
    adminUser: User,
    entry: Omit<KTTimetable, 'id' | 'createdAt' | 'updatedAt' | 'publishedBy'>
  ): Promise<KTTimetable> {
    const timetableId = `ktt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const docData: KTTimetable = {
      ...entry,
      id: timetableId,
      publishedBy: adminUser.fullName,
      createdAt: now,
      updatedAt: now,
    };

    await dbService.setDocument('kt_timetable', timetableId, docData);

    await dbService.logAudit(adminUser, 'PUBLISH_KT_TIMETABLE', 'kt_timetable', timetableId, {
      subjectCode: entry.subjectCode,
      examDate: entry.examDate,
    });

    return docData;
  },

  /**
   * Admin uploads re-exam marks and publishes final KT clearance status
   */
  async finalizeReExamStatus(
    adminUser: User,
    ktStudentId: string,
    reExamExternalMarks: number,
    remark?: string
  ): Promise<void> {
    const studentKt = localStore.getDoc('kt_students', ktStudentId) as KTStudent | null;
    if (!studentKt) throw new Error(`KT student record ${ktStudentId} not found`);

    const internal = studentKt.internalMarks || 0;
    const total = internal + reExamExternalMarks;
    const isCleared = total >= 40 && reExamExternalMarks >= 24;
    const newStatus: KTStudentStatus = isCleared ? 'CLEARED' : 'FAILED';

    await dbService.updateDocument('kt_students', ktStudentId, {
      externalMarks: reExamExternalMarks,
      status: newStatus,
      attemptNumber: (studentKt.attemptNumber || 1) + 1,
      updatedAt: new Date().toISOString(),
    });

    await this.appendStatusHistory(
      studentKt.studentId,
      studentKt.subjectId,
      studentKt.status,
      newStatus,
      adminUser.id,
      remark || `Re-exam marks: ${reExamExternalMarks}/60. Total: ${total}/100. Status: ${newStatus}`
    );

    await dbService.logAudit(adminUser, 'FINALIZE_REEXAM_STATUS', 'kt_students', ktStudentId, {
      oldStatus: studentKt.status,
      newStatus,
      reExamExternalMarks,
    });
  },

  /**
   * Append audit trail to kt_status_history
   */
  async appendStatusHistory(
    studentId: string,
    subjectId: string,
    oldStatus: KTStudentStatus,
    newStatus: KTStudentStatus,
    changedByUserId: string,
    remark?: string
  ): Promise<void> {
    const historyId = `ktsh_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const historyDoc: KTStatusHistory = {
      id: historyId,
      studentId,
      subjectId,
      oldStatus,
      newStatus,
      changedByUserId,
      remark,
      timestamp: new Date().toISOString(),
    };
    await dbService.setDocument('kt_status_history', historyId, historyDoc);
  },

  /**
   * Faculty uploads department notes (saved with approvalStatus = 'PENDING')
   */
  async uploadDepartmentNote(
    facultyUser: User,
    data: {
      academicYearId: string;
      academicYearName: string;
      subjectId: string;
      subjectName: string;
      examYear: number;
      title: string;
      description?: string;
      fileUrl: string;
      fileType?: string;
    }
  ): Promise<DepartmentNote> {
    const noteId = `depnote_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
    const now = new Date().toISOString();

    const noteDoc: DepartmentNote = {
      id: noteId,
      academicYearId: data.academicYearId,
      academicYearName: data.academicYearName,
      subjectId: data.subjectId,
      subjectName: data.subjectName,
      examYear: data.examYear,
      title: data.title,
      description: data.description || '',
      fileUrl: data.fileUrl,
      fileType: data.fileType || 'PDF',
      uploadedBy: facultyUser.id,
      uploadedByName: facultyUser.fullName,
      approvalStatus: 'PENDING',
      createdAt: now,
      updatedAt: now,
    };

    await dbService.setDocument('department_notes', noteId, noteDoc);

    await dbService.logAudit(facultyUser, 'UPLOAD_DEPARTMENT_NOTE', 'department_notes', noteId, {
      academicYear: data.academicYearName,
      subjectName: data.subjectName,
      examYear: data.examYear,
      title: data.title,
    });

    return noteDoc;
  },

  /**
   * Admin approves or rejects department notes
   */
  async moderateDepartmentNote(
    adminUser: User,
    noteId: string,
    decision: 'APPROVED' | 'REJECTED',
    rejectionReason?: string
  ): Promise<void> {
    const now = new Date().toISOString();
    await dbService.updateDocument('department_notes', noteId, {
      approvalStatus: decision,
      rejectionReason: rejectionReason || '',
      approvedByAdminId: adminUser.id,
      approvedAt: decision === 'APPROVED' ? now : undefined,
      updatedAt: now,
    });

    await dbService.logAudit(adminUser, 'MODERATE_DEPARTMENT_NOTE', 'department_notes', noteId, {
      decision,
      rejectionReason: rejectionReason || '',
    });
  },

  /**
   * Admin updates department note details (e.g. Academic Year, Subject, Exam Year, Title)
   */
  async updateDepartmentNote(
    adminUser: User,
    noteId: string,
    updates: Partial<DepartmentNote>
  ): Promise<void> {
    const now = new Date().toISOString();
    await dbService.updateDocument('department_notes', noteId, {
      ...updates,
      updatedAt: now,
    });

    await dbService.logAudit(adminUser, 'UPDATE_DEPARTMENT_NOTE', 'department_notes', noteId, {
      updates,
    });
  },

  /**
   * Admin or uploading Faculty deletes a department note
   */
  async deleteDepartmentNote(actorUser: User, noteId: string): Promise<void> {
    await dbService.deleteDocument('department_notes', noteId);

    await dbService.logAudit(actorUser, 'DELETE_DEPARTMENT_NOTE', 'department_notes', noteId, {
      deletedBy: actorUser.fullName,
      role: actorUser.role,
    });
  },

  /**
   * Admin manages Academic Years (add, rename, update)
   */
  async saveAcademicYear(
    adminUser: User,
    yearData: Partial<AcademicYear> & { code: string; name: string }
  ): Promise<AcademicYear> {
    const yearId = yearData.id || `ay_${yearData.code.toLowerCase().replace(/[^a-z0-9]/g, '_')}_${Date.now().toString(36)}`;
    const now = new Date().toISOString();

    const academicYear: AcademicYear = {
      id: yearId,
      code: yearData.code.trim().toUpperCase(),
      name: yearData.name.trim(),
      departmentId: yearData.departmentId,
      departmentCode: yearData.departmentCode,
      yearLevel: yearData.yearLevel ?? 1,
      isActive: yearData.isActive ?? true,
      createdAt: yearData.createdAt || now,
      updatedAt: now,
    };

    await dbService.setDocument('academic_years', yearId, academicYear);

    await dbService.logAudit(adminUser, 'SAVE_ACADEMIC_YEAR', 'academic_years', yearId, {
      code: academicYear.code,
      name: academicYear.name,
      isActive: academicYear.isActive,
    });

    return academicYear;
  },

  /**
   * Admin deactivates or deletes an Academic Year
   */
  async deleteAcademicYear(adminUser: User, yearId: string): Promise<void> {
    await dbService.deleteDocument('academic_years', yearId);

    await dbService.logAudit(adminUser, 'DELETE_ACADEMIC_YEAR', 'academic_years', yearId, {
      deletedBy: adminUser.fullName,
    });
  },

  /**
   * Admin manages Subjects
   */
  async saveSubject(
    adminUser: User,
    subjectData: Partial<Subject> & { code: string; name: string; departmentId: string }
  ): Promise<Subject> {
    const subjectId = subjectData.id || `sub_${subjectData.code.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    const now = new Date().toISOString();
    const subject: Subject = {
      id: subjectId,
      code: subjectData.code,
      name: subjectData.name,
      departmentId: subjectData.departmentId,
      semester: subjectData.semester ?? 1,
      credits: subjectData.credits ?? 3,
      academicYearId: subjectData.academicYearId,
      academicYearCode: subjectData.academicYearCode,
      createdAt: subjectData.createdAt || now,
      updatedAt: now,
    };

    await dbService.setDocument('subjects', subjectId, subject);

    await dbService.logAudit(adminUser, 'SAVE_SUBJECT', 'subjects', subjectId, {
      code: subject.code,
      name: subject.name,
    });

    return subject;
  },

  /**
   * Admin deletes a Subject
   */
  async deleteSubject(adminUser: User, subjectId: string): Promise<void> {
    await dbService.deleteDocument('subjects', subjectId);

    await dbService.logAudit(adminUser, 'DELETE_SUBJECT', 'subjects', subjectId, {
      deletedBy: adminUser.fullName,
    });
  },
};
