import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Upload,
  FileCheck2,
  Calendar,
  CheckCircle2,
  Sparkles,
  ExternalLink,
  History,
  Library,
  Edit3,
  Trash2,
  X,
  Layers,
  AlertCircle,
  FileText,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { ktService } from '../../services/ktService';
import type { ParsedCSVRow } from '../../services/ktService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  KTResult,
  KTStudent,
  KTStudyFile,
  KTTimetable,
  KTStatusHistory,
  DepartmentNote,
  AcademicYear,
  Subject,
} from '../../types';

export const KTAdminManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'CSV_UPLOAD' | 'FILES_MODERATION' | 'ACADEMIC_SETUP' | 'TIMETABLE' | 'FINALIZATION'>('CSV_UPLOAD');

  // Firestore Snapshots
  const [ktResults, setKtResults] = useState<KTResult[]>([]);
  const [ktStudents, setKtStudents] = useState<KTStudent[]>([]);
  const [studyFiles, setStudyFiles] = useState<KTStudyFile[]>([]);
  const [departmentNotes, setDepartmentNotes] = useState<DepartmentNote[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [timetable, setTimetable] = useState<KTTimetable[]>([]);
  const [historyLogs, setHistoryLogs] = useState<KTStatusHistory[]>([]);

  // Sub-tab in Files Moderation
  const [moderationType, setModerationType] = useState<'DEPT_NOTES' | 'REMEDIAL_FILES'>('DEPT_NOTES');

  // Rejection Modal State
  const [rejectModal, setRejectModal] = useState<{ noteId: string; noteTitle: string; reason: string } | null>(null);

  // Edit Note Modal State
  const [editNoteModal, setEditNoteModal] = useState<{
    noteId: string;
    academicYearId: string;
    subjectId: string;
    examYear: number;
    title: string;
    description: string;
  } | null>(null);

  // Academic Year Management Form State
  const [newAYCode, setNewAYCode] = useState('');
  const [newAYName, setNewAYName] = useState('');
  const [editingAY, setEditingAY] = useState<AcademicYear | null>(null);

  // Subject Management Form State
  const [newSubCode, setNewSubCode] = useState('');
  const [newSubName, setNewSubName] = useState('');
  const [newSubAYId, setNewSubAYId] = useState('');
  const [newSubSemester, setNewSubSemester] = useState(1);
  const [editingSub, setEditingSub] = useState<Subject | null>(null);

  // Tab 1: CSV Upload State
  const [csvText, setCsvText] = useState('');
  const [examSession, setExamSession] = useState('Winter 2026');
  const [batchYear, setBatchYear] = useState('2023-2027');
  const [semester, setSemester] = useState(5);
  const [parsedRows, setParsedRows] = useState<ParsedCSVRow[]>([]);
  const [isPublishingResults, setIsPublishingResults] = useState(false);

  // Tab 3: Timetable Form State
  const [ttSession, setTtSession] = useState('Winter 2026');
  const [ttSubjectCode, setTtSubjectCode] = useState('CS401');
  const [ttExamDate, setTtExamDate] = useState('2026-12-08');
  const [ttStartTime, setTtStartTime] = useState('10:00 AM');
  const [ttEndTime, setTtEndTime] = useState('01:00 PM');
  const [ttRoom, setTtRoom] = useState('Exam Hall 3 (Auditorium 2nd Floor)');
  const [isPublishingTT, setIsPublishingTT] = useState(false);

  // Tab 4: Re-Exam Finalization State
  const [reExamMarksMap, setReExamMarksMap] = useState<Record<string, number>>({});
  const [isFinalizing, setIsFinalizing] = useState(false);

  useEffect(() => {
    const unsubResults = dbService.onCollectionSnapshot('kt_results', (docs) => setKtResults(docs as KTResult[]));
    const unsubStudents = dbService.onCollectionSnapshot('kt_students', (docs) => setKtStudents(docs as KTStudent[]));
    const unsubFiles = dbService.onCollectionSnapshot('kt_study_files', (docs) => setStudyFiles(docs as KTStudyFile[]));
    const unsubDeptNotes = dbService.onCollectionSnapshot('department_notes', (docs) => setDepartmentNotes(docs as DepartmentNote[]));
    const unsubAY = dbService.onCollectionSnapshot('academic_years', (docs) => setAcademicYears(docs as AcademicYear[]));
    const unsubSubs = dbService.onCollectionSnapshot('subjects', (docs) => setSubjects(docs as Subject[]));
    const unsubTT = dbService.onCollectionSnapshot('kt_timetable', (docs) => setTimetable(docs as KTTimetable[]));
    const unsubHistory = dbService.onCollectionSnapshot('kt_status_history', (docs) => setHistoryLogs(docs as KTStatusHistory[]));

    return () => {
      unsubResults();
      unsubStudents();
      unsubFiles();
      unsubDeptNotes();
      unsubAY();
      unsubSubs();
      unsubTT();
      unsubHistory();
    };
  }, []);

  // Department Notes Moderation Handlers
  const handleApproveDeptNote = async (noteId: string) => {
    if (!currentUser) return;
    try {
      await ktService.moderateDepartmentNote(currentUser, noteId, 'APPROVED');
      showToast('Department Note approved and published live to students!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to approve note', 'error');
    }
  };

  const handleOpenRejectDeptNote = (note: DepartmentNote) => {
    setRejectModal({
      noteId: note.id,
      noteTitle: note.title,
      reason: '',
    });
  };

  const handleConfirmRejectDeptNote = async () => {
    if (!currentUser || !rejectModal) return;
    try {
      await ktService.moderateDepartmentNote(
        currentUser,
        rejectModal.noteId,
        'REJECTED',
        rejectModal.reason.trim() || 'Rejected by college administrator during quality review.'
      );
      showToast('Department Note rejected with feedback.', 'info');
      setRejectModal(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to reject note', 'error');
    }
  };

  const handleOpenEditNote = (note: DepartmentNote) => {
    setEditNoteModal({
      noteId: note.id,
      academicYearId: note.academicYearId || '',
      subjectId: note.subjectId || '',
      examYear: note.examYear || 2025,
      title: note.title,
      description: note.description || '',
    });
  };

  const handleSaveEditNote = async () => {
    if (!currentUser || !editNoteModal) return;
    if (!editNoteModal.title.trim()) {
      showToast('Title cannot be empty', 'error');
      return;
    }

    const selectedAY = academicYears.find((ay) => ay.id === editNoteModal.academicYearId);
    const selectedSub = subjects.find((s) => s.id === editNoteModal.subjectId);

    try {
      await ktService.updateDepartmentNote(currentUser, editNoteModal.noteId, {
        academicYearId: editNoteModal.academicYearId,
        academicYearName: selectedAY ? selectedAY.code : 'FY.BSC.IT',
        subjectId: editNoteModal.subjectId,
        subjectName: selectedSub ? selectedSub.name : 'Subject',
        examYear: Number(editNoteModal.examYear),
        title: editNoteModal.title.trim(),
        description: editNoteModal.description.trim(),
      });
      showToast('Department note details updated successfully!', 'success');
      setEditNoteModal(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to update note', 'error');
    }
  };

  const handleDeleteDeptNote = async (noteId: string) => {
    if (!currentUser) return;
    if (!window.confirm('Are you sure you want to permanently delete this department note?')) return;
    try {
      await ktService.deleteDepartmentNote(currentUser, noteId);
      showToast('Department Note deleted.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete note', 'error');
    }
  };

  // Academic Year Management Handlers
  const handleSaveAcademicYear = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newAYCode.trim() || !newAYName.trim()) {
      showToast('Please provide both Academic Year code and full name', 'error');
      return;
    }

    try {
      await ktService.saveAcademicYear(currentUser, {
        id: editingAY ? editingAY.id : undefined,
        code: newAYCode.trim().toUpperCase(),
        name: newAYName.trim(),
        departmentCode: newAYCode.split('.')[1] || 'IT',
        isActive: true,
      });
      showToast(
        editingAY ? 'Academic Year updated successfully!' : 'New Academic Year added successfully!',
        'success'
      );
      setNewAYCode('');
      setNewAYName('');
      setEditingAY(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to save academic year', 'error');
    }
  };

  const handleToggleAcademicYearStatus = async (ay: AcademicYear) => {
    if (!currentUser) return;
    try {
      await ktService.saveAcademicYear(currentUser, {
        ...ay,
        isActive: !ay.isActive,
      });
      showToast(`Academic Year ${ay.code} ${ay.isActive ? 'deactivated' : 'activated'}!`, 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to update status', 'error');
    }
  };

  const handleDeleteAcademicYear = async (ayId: string) => {
    if (!currentUser) return;
    if (!window.confirm('Are you sure you want to delete this Academic Year? Notes linked to it may be affected.')) return;
    try {
      await ktService.deleteAcademicYear(currentUser, ayId);
      showToast('Academic Year deleted successfully.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete academic year', 'error');
    }
  };

  // Subject Management Handlers
  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;
    if (!newSubCode.trim() || !newSubName.trim()) {
      showToast('Please provide both subject code and name', 'error');
      return;
    }

    const selectedAY = academicYears.find((ay) => ay.id === newSubAYId);

    try {
      await ktService.saveSubject(currentUser, {
        id: editingSub ? editingSub.id : undefined,
        code: newSubCode.trim().toUpperCase(),
        name: newSubName.trim(),
        departmentId: 'dept_it',
        semester: Number(newSubSemester),
        academicYearId: newSubAYId || undefined,
        academicYearCode: selectedAY ? selectedAY.code : undefined,
      });
      showToast(
        editingSub ? 'Subject updated successfully!' : 'New Subject added successfully!',
        'success'
      );
      setNewSubCode('');
      setNewSubName('');
      setNewSubAYId('');
      setEditingSub(null);
    } catch (err: any) {
      showToast(err.message || 'Failed to save subject', 'error');
    }
  };

  const handleDeleteSubject = async (subId: string) => {
    if (!currentUser) return;
    if (!window.confirm('Are you sure you want to delete this subject?')) return;
    try {
      await ktService.deleteSubject(currentUser, subId);
      showToast('Subject removed successfully.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete subject', 'error');
    }
  };

  // Parse CSV when text changes
  const handleParseCSV = (text: string) => {
    setCsvText(text);
    const parsed = ktService.parseResultsCSV(text);
    setParsedRows(parsed);
  };

  const loadSampleCSV = () => {
    const sample = `RollNo, StudentName, Email, SubjectCode, SubjectName, Semester, InternalMarks, ExternalMarks
CS-2023-042, Aarav Verma, student@campusmitra.edu, CS401, Distributed Systems & Cloud, 5, 18, 16
CS-2023-019, Priya Patel, priya@campusmitra.edu, CS401, Distributed Systems & Cloud, 5, 15, 18
CS-2023-005, Rohan Mehta, rohan@campusmitra.edu, CS401, Distributed Systems & Cloud, 5, 24, 38
CS-2023-022, Ananya Rao, ananya@campusmitra.edu, CS302, Database Management Systems, 5, 26, 42
CS-2023-031, Sameer Khan, sameer@campusmitra.edu, CS401, Distributed Systems & Cloud, 5, 12, 14`;
    handleParseCSV(sample);
    showToast('Loaded sample examination result batch CSV', 'info');
  };

  // Publish Initial KT Results
  const handlePublishResults = async () => {
    if (!currentUser) return;
    if (parsedRows.length === 0) {
      showToast('Please provide a valid CSV with student scores', 'error');
      return;
    }

    setIsPublishingResults(true);
    try {
      await ktService.publishKTResults(
        currentUser,
        examSession,
        batchYear,
        Number(semester),
        parsedRows
      );
      showToast(`Results published! Flagged ${parsedRows.filter((r) => r.hasKT).length} students with KT.`, 'success');
      setCsvText('');
      setParsedRows([]);
    } catch (err: any) {
      showToast(err.message || 'Failed to publish KT results', 'error');
    } finally {
      setIsPublishingResults(false);
    }
  };

  // Moderate Faculty Study File
  const handleModerateFile = async (fileId: string, decision: 'APPROVED' | 'REJECTED') => {
    if (!currentUser) return;
    try {
      await ktService.moderateStudyFile(currentUser, fileId, decision);
      showToast(`File ${decision === 'APPROVED' ? 'approved and made live for students' : 'rejected'}`, 'success');
    } catch (err: any) {
      showToast(err.message || 'File moderation failed', 'error');
    }
  };

  // Publish Timetable Entry
  const handlePublishTimetable = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    setIsPublishingTT(true);
    try {
      await ktService.publishTimetableEntry(currentUser, {
        examSession: ttSession,
        subjectId: `sub_${ttSubjectCode.toLowerCase()}`,
        subjectCode: ttSubjectCode,
        examDate: ttExamDate,
        startTime: ttStartTime,
        endTime: ttEndTime,
        roomOrHall: ttRoom,
      });
      showToast(`Supplementary exam scheduled for ${ttSubjectCode} on ${ttExamDate}`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to schedule timetable entry', 'error');
    } finally {
      setIsPublishingTT(false);
    }
  };

  // Finalize Re-Exam Student Marks
  const handleFinalizeStudent = async (studentKtId: string) => {
    if (!currentUser) return;
    const marks = reExamMarksMap[studentKtId];
    if (marks === undefined || isNaN(marks) || marks < 0 || marks > 60) {
      showToast('Please enter a valid re-exam score (0-60 marks)', 'error');
      return;
    }

    setIsFinalizing(true);
    try {
      await ktService.finalizeReExamStatus(currentUser, studentKtId, marks);
      showToast('Re-exam marks finalized and clearance status published!', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to finalize re-exam status', 'error');
    } finally {
      setIsFinalizing(false);
    }
  };

  const pendingKTStudents = ktStudents.filter((s) => s.status === 'PENDING' || s.status === 'APPEARED');
  const clearedKTStudents = ktStudents.filter((s) => s.status === 'CLEARED');

  return (
    <div className="app-stack min-w-0">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-rose-900 via-pink-900 to-slate-900 rounded-2xl sm:rounded-3xl adaptive-hero text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1 rounded-full bg-rose-500/20 text-rose-200 text-[11px] sm:text-xs font-semibold backdrop-blur-md">
            <GraduationCap className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-rose-300 shrink-0" />
            <span>University Keep-Terms (KT) Examination Authority</span>
          </div>
          <h2 className="text-lg sm:text-2xl font-black tracking-tight">
            Academic KT & Supplementary Examination Center
          </h2>
          <p className="text-rose-100/90 text-xs sm:text-sm leading-relaxed">
            Full administrative authority to ingest regular examination CSVs, flag failing candidates, moderate faculty revision notes, publish supplementary timetables, and declare final KT clearance.
          </p>
          <div className="flex flex-wrap gap-2 pt-1 text-xs">
            <span className="px-2.5 py-0.5 rounded-full bg-white/15 font-semibold text-rose-100">
              {ktResults.length} Result Sessions Published
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-200 font-semibold">
              {pendingKTStudents.length} Pending Backlogs
            </span>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 font-semibold">
              {clearedKTStudents.length} Students Cleared
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center justify-between gap-3 bg-white p-2 sm:p-2.5 rounded-2xl border border-slate-200/80 shadow-sm min-w-0 max-w-full">
        <div className="flex items-center gap-1.5 overflow-x-auto max-w-full no-scrollbar sm:flex-wrap pb-0.5 sm:pb-0">
          <button
            onClick={() => setActiveTab('CSV_UPLOAD')}
            className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'CSV_UPLOAD'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Upload className="w-4 h-4 shrink-0" />
            <span>Upload Results CSV</span>
          </button>

          <button
            onClick={() => setActiveTab('FILES_MODERATION')}
            className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'FILES_MODERATION'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileCheck2 className="w-4 h-4 shrink-0" />
            <span>Notes & Files Moderation</span>
            {(departmentNotes.filter((n) => n.approvalStatus === 'PENDING').length +
              studyFiles.filter((f) => f.approvalStatus === 'PENDING').length) > 0 && (
              <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-amber-100 text-amber-900 font-bold animate-pulse">
                {departmentNotes.filter((n) => n.approvalStatus === 'PENDING').length +
                  studyFiles.filter((f) => f.approvalStatus === 'PENDING').length} Pending
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('ACADEMIC_SETUP')}
            className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'ACADEMIC_SETUP'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Layers className="w-4 h-4 shrink-0" />
            <span>Academic Years & Subjects</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700">
              {academicYears.length} AY / {subjects.length} Sub
            </span>
          </button>

          <button
            onClick={() => setActiveTab('TIMETABLE')}
            className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'TIMETABLE'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Calendar className="w-4 h-4 shrink-0" />
            <span>Publish Timetable</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700">
              {timetable.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('FINALIZATION')}
            className={`min-h-[40px] px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'FINALIZATION'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>Re-Exam & Final Status</span>
            <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-slate-200 text-slate-700">
              {pendingKTStudents.length} Pending
            </span>
          </button>
        </div>
      </div>

      {/* ================= TAB 1: CSV UPLOAD & FLAG RESULTS ================= */}
      {activeTab === 'CSV_UPLOAD' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Upload className="w-5 h-5 text-rose-600" />
                  Regular Examination Result Ingestion (CSV)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  The system validates marks against college passing rules (40% aggregate & 24/60 external minimum) and flags candidates with KT.
                </p>
              </div>

              <button
                onClick={loadSampleCSV}
                className="px-3.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-bold transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Load Sample Result CSV
              </button>
            </div>

            {/* Session inputs */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Exam Session
                </label>
                <input
                  type="text"
                  value={examSession}
                  onChange={(e) => setExamSession(e.target.value)}
                  placeholder="e.g. Winter 2026"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Batch Year
                </label>
                <input
                  type="text"
                  value={batchYear}
                  onChange={(e) => setBatchYear(e.target.value)}
                  placeholder="e.g. 2023-2027"
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Semester
                </label>
                <input
                  type="number"
                  value={semester}
                  onChange={(e) => setSemester(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 text-slate-900"
                />
              </div>
            </div>

            {/* CSV Raw Text Area */}
            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                CSV Data Stream (RollNo, StudentName, Email, SubjectCode, SubjectName, Semester, Internal, External)
              </label>
              <textarea
                rows={4}
                value={csvText}
                onChange={(e) => handleParseCSV(e.target.value)}
                placeholder="Paste CSV rows here or click 'Load Sample Result CSV' above..."
                className="w-full px-4 py-3 rounded-2xl border border-slate-200 font-mono text-xs text-slate-800 leading-relaxed bg-slate-50/50"
              />
            </div>

            {/* Parsed Preview Table */}
            {parsedRows.length > 0 && (
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-2">
                    <span>Parsed Candidate Scores ({parsedRows.length} students)</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-bold">
                      {parsedRows.filter((r) => r.hasKT).length} Flagged with KT
                    </span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold">
                      {parsedRows.filter((r) => !r.hasKT).length} Passed
                    </span>
                  </p>

                  <button
                    onClick={handlePublishResults}
                    disabled={isPublishingResults}
                    className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-500/20 cursor-pointer disabled:opacity-50"
                  >
                    {isPublishingResults ? 'Publishing...' : 'Verify & Publish KT List'}
                  </button>
                </div>

                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-600 uppercase text-[10px] font-bold">
                      <tr>
                        <th className="py-2.5 px-3">Roll No</th>
                        <th className="py-2.5 px-3">Student Name</th>
                        <th className="py-2.5 px-3">Subject</th>
                        <th className="py-2.5 px-3">Internal (/40)</th>
                        <th className="py-2.5 px-3">External (/60)</th>
                        <th className="py-2.5 px-3">Total (/100)</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {parsedRows.map((row, idx) => (
                        <tr
                          key={idx}
                          className={row.hasKT ? 'bg-rose-50/40 font-medium' : 'bg-white'}
                        >
                          <td className="py-2.5 px-3 font-mono font-bold">{row.studentRollNo}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-800">{row.studentName}</td>
                          <td className="py-2.5 px-3 text-slate-600">
                            {row.subjectCode} - {row.subjectName}
                          </td>
                          <td className="py-2.5 px-3">{row.internalMarks}</td>
                          <td className="py-2.5 px-3">{row.externalMarks}</td>
                          <td className="py-2.5 px-3 font-bold">{row.totalMarks}</td>
                          <td className="py-2.5 px-3">
                            {row.hasKT ? (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300">
                                KT FLAGGED
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-100 text-emerald-800">
                                PASSED
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 2: STUDY & NOTES FILES MODERATION ================= */}
      {activeTab === 'FILES_MODERATION' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <FileCheck2 className="w-5 h-5 text-rose-600" />
                Study Resources & Notes Library Moderation Desk
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Admin Gatekeeper: Approve, reject with remarks, edit Academic Year & Subject metadata, or delete materials.
              </p>
            </div>

            {/* Sub-toggle between Department Notes & Remedial Files */}
            <div className="flex items-center bg-slate-100 p-1 rounded-xl text-xs font-bold self-start sm:self-auto max-w-full overflow-x-auto no-scrollbar">
              <button
                onClick={() => setModerationType('DEPT_NOTES')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  moderationType === 'DEPT_NOTES'
                    ? 'bg-white text-rose-700 shadow-2xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Library className="w-3.5 h-3.5 shrink-0" />
                <span>Department Notes ({departmentNotes.length})</span>
                {departmentNotes.filter((n) => n.approvalStatus === 'PENDING').length > 0 && (
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                )}
              </button>
              <button
                onClick={() => setModerationType('REMEDIAL_FILES')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 ${
                  moderationType === 'REMEDIAL_FILES'
                    ? 'bg-white text-rose-700 shadow-2xs font-extrabold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <FileText className="w-3.5 h-3.5 shrink-0" />
                <span>KT Remedial Files ({studyFiles.length})</span>
              </button>
            </div>
          </div>

          {/* Subview 1: Department Notes */}
          {moderationType === 'DEPT_NOTES' && (
            <div className="space-y-4">
              {departmentNotes.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No department library notes uploaded yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {departmentNotes.map((note) => (
                    <div
                      key={note.id}
                      className={`p-5 rounded-2xl border space-y-3 flex flex-col justify-between ${
                        note.approvalStatus === 'APPROVED'
                          ? 'border-emerald-300 bg-emerald-50/20'
                          : note.approvalStatus === 'REJECTED'
                          ? 'border-slate-200 bg-slate-50/50'
                          : 'border-amber-300 bg-amber-50/20 ring-2 ring-amber-500/10'
                      }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-xs font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded border border-blue-200">
                              {note.academicYearName}
                            </span>
                            <span className="font-mono text-xs font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                              {note.subjectName}
                            </span>
                            <span className="text-xs font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                              Exam Year {note.examYear}
                            </span>
                          </div>

                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              note.approvalStatus === 'APPROVED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : note.approvalStatus === 'REJECTED'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {note.approvalStatus === 'APPROVED'
                              ? '✓ APPROVED'
                              : note.approvalStatus === 'REJECTED'
                              ? '✗ REJECTED'
                              : '⏳ PENDING REVIEW'}
                          </span>
                        </div>

                        <div>
                          <h4 className="text-sm font-extrabold text-slate-900">{note.title}</h4>
                          {note.description && (
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed line-clamp-2">
                              {note.description}
                            </p>
                          )}
                        </div>

                        {note.approvalStatus === 'REJECTED' && note.rejectionReason && (
                          <div className="bg-rose-50 border border-rose-200 rounded-lg p-2 text-rose-800 text-xs">
                            <strong>Reason:</strong> {note.rejectionReason}
                          </div>
                        )}

                        <div className="text-[11px] text-slate-500 space-y-0.5 pt-1">
                          <p>Uploaded by: <strong className="text-slate-700">{note.uploadedByName}</strong></p>
                          <p>Uploaded on: {new Date(note.createdAt).toLocaleDateString()}</p>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-200/60 space-y-2">
                        <div className="flex items-center justify-between">
                          <a
                            href={note.fileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="text-xs text-blue-600 hover:text-blue-800 font-bold flex items-center gap-1"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            Preview Document ({note.fileType})
                          </a>

                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => handleOpenEditNote(note)}
                              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer flex items-center gap-1"
                              title="Edit Academic Year, Subject, or Exam Year"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-blue-600" />
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteDeptNote(note.id)}
                              className="p-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold cursor-pointer"
                              title="Delete Note"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        {/* Moderation decision buttons */}
                        <div className="flex items-center gap-2 pt-1">
                          {note.approvalStatus !== 'APPROVED' && (
                            <button
                              onClick={() => handleApproveDeptNote(note.id)}
                              className="flex-1 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer transition-colors shadow-2xs"
                            >
                              Approve & Publish Live
                            </button>
                          )}
                          {note.approvalStatus !== 'REJECTED' && (
                            <button
                              onClick={() => handleOpenRejectDeptNote(note)}
                              className="flex-1 py-1.5 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer transition-colors"
                            >
                              Reject Note
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Subview 2: KT Remedial Files */}
          {moderationType === 'REMEDIAL_FILES' && (
            <div className="space-y-4">
              {studyFiles.length === 0 ? (
                <div className="py-12 text-center text-slate-400 text-xs">
                  No remedial study files uploaded by faculty yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {studyFiles.map((file) => (
                    <div
                      key={file.id}
                      className={`p-5 rounded-2xl border space-y-3 ${
                        file.approvalStatus === 'APPROVED'
                          ? 'border-emerald-300 bg-emerald-50/20'
                          : file.approvalStatus === 'REJECTED'
                          ? 'border-slate-200 bg-slate-50/50'
                          : 'border-amber-300 bg-amber-50/20 ring-2 ring-amber-500/10'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-xs font-bold text-slate-800 bg-white px-2.5 py-1 rounded-md border border-slate-200">
                          {file.subjectCode}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                            file.approvalStatus === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : file.approvalStatus === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {file.approvalStatus}
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-bold text-slate-900">{file.title}</h4>
                        <p className="text-xs text-slate-600 mt-1 line-clamp-2">{file.description}</p>
                      </div>

                      <div className="flex items-center justify-between pt-3 border-t border-slate-100">
                        <a
                          href={file.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-blue-600 hover:text-blue-700 font-semibold flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          View Document ({file.fileType})
                        </a>

                        <div className="flex items-center gap-2">
                          {file.approvalStatus === 'PENDING' && (
                            <>
                              <button
                                onClick={() => handleModerateFile(file.id, 'APPROVED')}
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                              >
                                Approve
                              </button>
                              <button
                                onClick={() => handleModerateFile(file.id, 'REJECTED')}
                                className="px-3 py-1.5 rounded-xl border border-rose-300 text-rose-700 hover:bg-rose-50 text-xs font-bold cursor-pointer"
                              >
                                Reject
                              </button>
                            </>
                          )}
                          {file.approvalStatus === 'APPROVED' && (
                            <span className="text-xs text-emerald-700 font-bold flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Live to Students
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ================= TAB: ACADEMIC YEARS & SUBJECTS MANAGEMENT ================= */}
      {activeTab === 'ACADEMIC_SETUP' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Academic Years Management */}
          <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
            <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Layers className="w-5 h-5 text-rose-600" />
                  Academic Years Management
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure department academic years (e.g. FY.BSC.IT, FY.BCOM, FY.BMS).
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 font-bold text-slate-700">
                {academicYears.length} Levels
              </span>
            </div>

            {/* Add / Edit Form */}
            <form onSubmit={handleSaveAcademicYear} className="bg-slate-50 p-4 rounded-2xl border border-slate-200/70 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 uppercase text-[11px] tracking-wider">
                  {editingAY ? 'Edit Academic Year' : 'Add New Academic Year'}
                </span>
                {editingAY && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAY(null);
                      setNewAYCode('');
                      setNewAYName('');
                    }}
                    className="text-xs text-rose-600 hover:underline font-bold"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Code (e.g. FY.BMS, SY.BSC.IT) <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newAYCode}
                    onChange={(e) => setNewAYCode(e.target.value)}
                    placeholder="e.g. FY.BCOM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Full Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newAYName}
                    onChange={(e) => setNewAYName(e.target.value)}
                    placeholder="e.g. First Year B.Com"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-2xs cursor-pointer transition-colors"
              >
                {editingAY ? 'Save Academic Year Changes' : '+ Add Academic Year'}
              </button>
            </form>

            {/* List */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                Existing Academic Years ({academicYears.length})
              </span>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden max-h-80 overflow-y-auto">
                {academicYears.map((ay) => (
                  <div key={ay.id} className="p-3 bg-white flex items-center justify-between text-xs hover:bg-slate-50">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-blue-900 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {ay.code}
                        </span>
                        <span className="font-semibold text-slate-800">{ay.name}</span>
                      </div>
                      <span className={`text-[10px] font-bold mt-1 inline-block ${ay.isActive !== false ? 'text-emerald-600' : 'text-slate-400'}`}>
                        {ay.isActive !== false ? '● Active' : '○ Inactive'}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleToggleAcademicYearStatus(ay)}
                        className="px-2 py-1 rounded-lg border border-slate-200 text-[11px] font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                        title="Toggle active status"
                      >
                        {ay.isActive !== false ? 'Deactivate' : 'Activate'}
                      </button>
                      <button
                        onClick={() => {
                          setEditingAY(ay);
                          setNewAYCode(ay.code);
                          setNewAYName(ay.name);
                        }}
                        className="p-1 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer"
                        title="Edit Academic Year"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteAcademicYear(ay.id)}
                        className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Academic Year"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Subjects Management */}
          <div className="lg:col-span-6 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-5">
            <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-rose-600" />
                  Subjects & Courses Management
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Link subjects directly to specific Academic Years and Semesters.
                </p>
              </div>
              <span className="text-xs px-2.5 py-1 rounded-full bg-slate-100 font-bold text-slate-700">
                {subjects.length} Subjects
              </span>
            </div>

            {/* Add / Edit Subject Form */}
            <form onSubmit={handleSaveSubject} className="bg-slate-50 p-4 rounded-2xl border border-slate-200/70 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-700 uppercase text-[11px] tracking-wider">
                  {editingSub ? 'Edit Subject' : 'Add New Subject'}
                </span>
                {editingSub && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSub(null);
                      setNewSubCode('');
                      setNewSubName('');
                      setNewSubAYId('');
                    }}
                    className="text-xs text-rose-600 hover:underline font-bold"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Subject Code <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newSubCode}
                    onChange={(e) => setNewSubCode(e.target.value)}
                    placeholder="e.g. IT201"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Subject Name <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={newSubName}
                    onChange={(e) => setNewSubName(e.target.value)}
                    placeholder="e.g. Data Structures"
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Academic Year Link
                  </label>
                  <select
                    value={newSubAYId}
                    onChange={(e) => setNewSubAYId(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500"
                  >
                    <option value="">Select Academic Year...</option>
                    {academicYears.map((ay) => (
                      <option key={ay.id} value={ay.id}>
                        {ay.code} ({ay.name})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">
                    Semester (1-8)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={newSubSemester}
                    onChange={(e) => setNewSubSemester(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-2xs cursor-pointer transition-colors"
              >
                {editingSub ? 'Save Subject Changes' : '+ Add Subject'}
              </button>
            </form>

            {/* List */}
            <div className="space-y-2">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                All Subjects Directory ({subjects.length})
              </span>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden max-h-80 overflow-y-auto">
                {subjects.map((sub) => (
                  <div key={sub.id} className="p-3 bg-white flex items-center justify-between text-xs hover:bg-slate-50">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-800 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                          {sub.code}
                        </span>
                        <span className="font-semibold text-slate-800">{sub.name}</span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Academic Year: {sub.academicYearCode || 'General'} • Sem {sub.semester}
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingSub(sub);
                          setNewSubCode(sub.code);
                          setNewSubName(sub.name);
                          setNewSubAYId(sub.academicYearId || '');
                          setNewSubSemester(sub.semester || 1);
                        }}
                        className="p-1 rounded-lg text-blue-600 hover:bg-blue-50 cursor-pointer"
                        title="Edit Subject"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleDeleteSubject(sub.id)}
                        className="p-1 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Subject"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ================= TAB 3: TIMETABLE PUBLISHER ================= */}
      {activeTab === 'TIMETABLE' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Schedule Form */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2 pb-2 border-b border-slate-100">
              <Calendar className="w-5 h-5 text-rose-600" />
              Schedule Supplementary Exam Slot
            </h3>

            <form onSubmit={handlePublishTimetable} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Exam Session
                </label>
                <input
                  type="text"
                  value={ttSession}
                  onChange={(e) => setTtSession(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Subject Code
                </label>
                <input
                  type="text"
                  value={ttSubjectCode}
                  onChange={(e) => setTtSubjectCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 font-mono font-bold"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Examination Date
                </label>
                <input
                  type="date"
                  value={ttExamDate}
                  onChange={(e) => setTtExamDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Start Time
                  </label>
                  <input
                    type="text"
                    value={ttStartTime}
                    onChange={(e) => setTtStartTime(e.target.value)}
                    placeholder="10:00 AM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    End Time
                  </label>
                  <input
                    type="text"
                    value={ttEndTime}
                    onChange={(e) => setTtEndTime(e.target.value)}
                    placeholder="01:00 PM"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Exam Hall / Cabin Room
                </label>
                <input
                  type="text"
                  value={ttRoom}
                  onChange={(e) => setTtRoom(e.target.value)}
                  placeholder="e.g. Exam Hall 3 or Room 304"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isPublishingTT}
                className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-md shadow-rose-500/20 cursor-pointer disabled:opacity-50"
              >
                {isPublishingTT ? 'Scheduling...' : 'Publish Supplementary Slot'}
              </button>
            </form>
          </div>

          {/* Right: Published Timetable Slots */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center justify-between pb-2 border-b border-slate-100">
              <span>Published Supplementary Timetable ({timetable.length})</span>
              <span className="text-xs text-slate-400 font-normal">Real-time sync to student portal</span>
            </h3>

            {timetable.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                No supplementary slots published yet.
              </div>
            ) : (
              <div className="space-y-3">
                {timetable.map((tt) => (
                  <div
                    key={tt.id}
                    className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs flex items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
                          {tt.subjectCode}
                        </span>
                        <span className="font-bold text-slate-800">{tt.examSession}</span>
                      </div>
                      <p className="text-slate-600 font-medium">
                        📅 {new Date(tt.examDate).toLocaleDateString('en-IN', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })} • {tt.startTime} - {tt.endTime}
                      </p>
                      <p className="text-slate-500 text-[11px]">📍 Venue: {tt.roomOrHall}</p>
                    </div>

                    <button
                      onClick={() => dbService.deleteDocument('kt_timetable', tt.id)}
                      className="text-xs text-rose-600 hover:text-rose-700 font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ================= TAB 4: RE-EXAM RESULTS FINALIZATION ================= */}
      {activeTab === 'FINALIZATION' && (
        <div className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-rose-600" />
                Declare Supplementary Re-Exam Results & Final Clearance
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Rule: A student's KT becomes permanently final only after Admin scores the re-examination and publishes the final clearance status.
              </p>
            </div>

            {/* Candidates with KT */}
            <div className="space-y-3">
              <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                Students with Pending Supplementary Evaluation ({pendingKTStudents.length})
              </p>

              {pendingKTStudents.length === 0 ? (
                <div className="py-8 text-center text-slate-400 text-xs">
                  All registered KT students have been evaluated and cleared!
                </div>
              ) : (
                <div className="space-y-3">
                  {pendingKTStudents.map((stu) => {
                    const currentMarks = reExamMarksMap[stu.id] || stu.externalMarks || 0;
                    const total = (stu.internalMarks || 0) + currentMarks;
                    const willPass = total >= 40 && currentMarks >= 24;

                    return (
                      <div
                        key={stu.id}
                        className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900 text-sm">
                              {stu.studentRollNo}
                            </span>
                            <span className="font-bold text-slate-800">{stu.studentName}</span>
                            <span className="px-2 py-0.2 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">
                              {stu.status}
                            </span>
                          </div>
                          <p className="text-slate-600">
                            Subject: <span className="font-semibold">{stu.subjectCode} - {stu.subjectName}</span>
                          </p>
                          <p className="text-slate-500 text-[11px]">
                            Internal Score: {stu.internalMarks}/40 • Previous External: {stu.externalMarks}/60 • Attempt #{stu.attemptNumber}
                          </p>
                        </div>

                        {/* Marks Input & Finalize Button */}
                        <div className="flex items-center gap-3">
                          <div>
                            <label className="block text-[10px] font-bold text-slate-400 uppercase">
                              Re-Exam Score (/60)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={60}
                              value={reExamMarksMap[stu.id] ?? stu.externalMarks}
                              onChange={(e) =>
                                setReExamMarksMap((prev) => ({
                                  ...prev,
                                  [stu.id]: Number(e.target.value),
                                }))
                              }
                              className="w-24 px-3 py-1.5 rounded-xl border border-slate-300 font-bold text-sm text-slate-900 bg-white"
                            />
                          </div>

                          <div className="text-center">
                            <span className="block text-[10px] font-bold text-slate-400 uppercase">
                              Projected
                            </span>
                            <span
                              className={`font-black text-xs px-2 py-0.5 rounded ${
                                willPass
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-rose-100 text-rose-800'
                              }`}
                            >
                              {total}/100 ({willPass ? 'CLEARED' : 'FAILED'})
                            </span>
                          </div>

                          <button
                            onClick={() => handleFinalizeStudent(stu.id)}
                            disabled={isFinalizing}
                            className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm cursor-pointer disabled:opacity-50"
                          >
                            Finalize Status
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Audit History Log */}
            {historyLogs.length > 0 && (
              <div className="pt-4 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5 text-slate-500" />
                  Audit Trail: KT Status Transition History ({historyLogs.length})
                </p>
                <div className="max-h-48 overflow-y-auto space-y-2 text-xs">
                  {historyLogs.map((h) => (
                    <div
                      key={h.id}
                      className="bg-slate-50 border border-slate-200/80 rounded-xl p-2.5 flex items-center justify-between"
                    >
                      <div>
                        <span className="font-bold text-slate-800">{h.oldStatus} &rarr; {h.newStatus}</span>
                        <p className="text-slate-600 text-[11px]">{h.remark}</p>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {new Date(h.timestamp).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Rejection Reason Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center adaptive-modal-overlay">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-md w-full adaptive-modal-panel shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                Reject Department Note
              </h3>
              <button
                onClick={() => setRejectModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-600">
              Provide feedback for note <strong className="text-slate-900">"{rejectModal.noteTitle}"</strong> explaining why it was rejected.
            </p>

            <div>
              <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                Reason / Quality Remark
              </label>
              <textarea
                rows={3}
                value={rejectModal.reason}
                onChange={(e) => setRejectModal({ ...rejectModal, reason: e.target.value })}
                placeholder="e.g. Incomplete syllabus coverage or blurry scanned PDF pages..."
                className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setRejectModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRejectDeptNote}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer transition-colors shadow-2xs"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Note Metadata Modal */}
      {editNoteModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center adaptive-modal-overlay">
          <div className="bg-white rounded-2xl sm:rounded-3xl max-w-lg w-full adaptive-modal-panel shadow-2xl space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                <Edit3 className="w-4 h-4 text-blue-600" />
                Edit Department Note Metadata
              </h3>
              <button
                onClick={() => setEditNoteModal(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Academic Year
                </label>
                <select
                  value={editNoteModal.academicYearId}
                  onChange={(e) => setEditNoteModal({ ...editNoteModal, academicYearId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {academicYears.map((ay) => (
                    <option key={ay.id} value={ay.id}>
                      {ay.code} ({ay.name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Subject
                </label>
                <select
                  value={editNoteModal.subjectId}
                  onChange={(e) => setEditNoteModal({ ...editNoteModal, subjectId: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code ? `${s.code} - ` : ''}{s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Exam Year
                </label>
                <select
                  value={editNoteModal.examYear}
                  onChange={(e) => setEditNoteModal({ ...editNoteModal, examYear: Number(e.target.value) })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value={2026}>2026</option>
                  <option value={2025}>2025</option>
                  <option value={2024}>2024</option>
                  <option value={2023}>2023</option>
                  <option value={2022}>2022</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={editNoteModal.title}
                  onChange={(e) => setEditNoteModal({ ...editNoteModal, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={editNoteModal.description}
                  onChange={(e) => setEditNoteModal({ ...editNoteModal, description: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setEditNoteModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveEditNote}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold cursor-pointer transition-colors shadow-2xs"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
