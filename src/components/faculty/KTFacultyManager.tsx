import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  Upload,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  Users,
  ExternalLink,
  Library,
  Trash2,
  Clock,
  XCircle,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { ktService } from '../../services/ktService';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import type {
  KTStudent,
  KTStudyFile,
  FacultyProfile,
  Subject,
  AcademicYear,
  DepartmentNote,
} from '../../types';

export const KTFacultyManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'DEPT_NOTES' | 'REMEDIAL_FILES'>('DEPT_NOTES');

  const [facultyProfile, setFacultyProfile] = useState<FacultyProfile | null>(null);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [academicYears, setAcademicYears] = useState<AcademicYear[]>([]);
  const [ktStudents, setKtStudents] = useState<KTStudent[]>([]);
  const [studyFiles, setStudyFiles] = useState<KTStudyFile[]>([]);
  const [departmentNotes, setDepartmentNotes] = useState<DepartmentNote[]>([]);

  // Tab 1: Department Notes Upload Form State
  const [deptAcademicYearId, setDeptAcademicYearId] = useState('');
  const [deptSubjectId, setDeptSubjectId] = useState('');
  const [deptExamYear, setDeptExamYear] = useState<number>(2025);
  const [deptTitle, setDeptTitle] = useState('');
  const [deptDescription, setDeptDescription] = useState('');
  const [deptFileUrl, setDeptFileUrl] = useState('');
  const [isSubmittingDeptNote, setIsSubmittingDeptNote] = useState(false);

  // Tab 2: Remedial KT Upload Form State
  const [selectedSubjectCode, setSelectedSubjectCode] = useState('CS401');
  const [fileTitle, setFileTitle] = useState('');
  const [fileDescription, setFileDescription] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [fileType, setFileType] = useState('PDF');
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    if (!currentUser) return;

    const unsubProfile = dbService.onDocSnapshot('faculty_profiles', currentUser.id, (data) => {
      setFacultyProfile(data as FacultyProfile);
    });

    const unsubSubjects = dbService.onCollectionSnapshot('subjects', (docs) => {
      setSubjects(docs as Subject[]);
    });

    const unsubAY = dbService.onCollectionSnapshot('academic_years', (docs) => {
      const active = (docs as AcademicYear[]).filter((ay) => ay.isActive !== false);
      setAcademicYears(active);
    });

    const unsubStudents = dbService.onCollectionSnapshot('kt_students', (docs) => {
      setKtStudents(docs as KTStudent[]);
    });

    const unsubFiles = dbService.onCollectionSnapshot('kt_study_files', (docs) => {
      setStudyFiles(docs as KTStudyFile[]);
    });

    const unsubDeptNotes = dbService.onCollectionSnapshot('department_notes', (docs) => {
      setDepartmentNotes(docs as DepartmentNote[]);
    });

    return () => {
      unsubProfile();
      unsubSubjects();
      unsubAY();
      unsubStudents();
      unsubFiles();
      unsubDeptNotes();
    };
  }, [currentUser]);

  // Set initial selected academic year and subject for department notes
  useEffect(() => {
    if (academicYears.length > 0 && !deptAcademicYearId) {
      setDeptAcademicYearId(academicYears[0].id);
    }
  }, [academicYears, deptAcademicYearId]);

  // Filter subjects for the selected Academic Year
  const deptFilteredSubjects = subjects.filter((s) => {
    if (!deptAcademicYearId) return true;
    const selectedAY = academicYears.find((ay) => ay.id === deptAcademicYearId);
    if (s.academicYearId === deptAcademicYearId) return true;
    if (selectedAY && s.academicYearCode === selectedAY.code) return true;
    return false;
  });

  useEffect(() => {
    if (deptFilteredSubjects.length > 0) {
      const exists = deptFilteredSubjects.some((s) => s.id === deptSubjectId);
      if (!exists) {
        setDeptSubjectId(deptFilteredSubjects[0].id);
      }
    } else {
      setDeptSubjectId('');
    }
  }, [deptFilteredSubjects, deptSubjectId]);

  // Subjects taught by this faculty member
  const taughtSubjects = subjects.filter((s) =>
    facultyProfile?.subjectsTaught?.includes(s.id) || s.code === 'CS401'
  );

  // KT students in taught subjects
  const mySubjectCodes = new Set(taughtSubjects.map((s) => s.code));
  const mySubjectKTs = ktStudents.filter((k) => mySubjectCodes.has(k.subjectCode));
  const pendingKTCount = mySubjectKTs.filter((k) => k.status === 'PENDING').length;
  const clearedKTCount = mySubjectKTs.filter((k) => k.status === 'CLEARED').length;

  // Study files uploaded by this faculty member
  const myFiles = studyFiles.filter((f) => f.uploadedByFacultyId === currentUser?.id);
  const myDeptNotes = departmentNotes.filter((n) => n.uploadedBy === currentUser?.id);

  // Handle Department Note Upload
  const handleDeptNoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!deptAcademicYearId) {
      showToast('Please select an Academic Year', 'error');
      return;
    }
    if (!deptSubjectId) {
      showToast('Please select a Subject', 'error');
      return;
    }
    if (!deptTitle.trim()) {
      showToast('Please enter a note title', 'error');
      return;
    }
    if (!deptFileUrl.trim()) {
      showToast('Please provide a document URL', 'error');
      return;
    }

    const selectedAY = academicYears.find((ay) => ay.id === deptAcademicYearId);
    const selectedSub = subjects.find((s) => s.id === deptSubjectId);

    setIsSubmittingDeptNote(true);
    try {
      await ktService.uploadDepartmentNote(currentUser, {
        academicYearId: deptAcademicYearId,
        academicYearName: selectedAY ? selectedAY.code : 'FY.BSC.IT',
        subjectId: deptSubjectId,
        subjectName: selectedSub ? selectedSub.name : 'Subject',
        examYear: Number(deptExamYear),
        title: deptTitle.trim(),
        description: deptDescription.trim(),
        fileUrl: deptFileUrl.trim(),
        fileType: 'PDF',
      });
      showToast('Department Note submitted! Awaiting Admin review.', 'success');
      setDeptTitle('');
      setDeptDescription('');
      setDeptFileUrl('');
    } catch (err: any) {
      showToast(err.message || 'Failed to upload department note', 'error');
    } finally {
      setIsSubmittingDeptNote(false);
    }
  };

  // Handle Delete Department Note (allowed for own pending notes)
  const handleDeleteDeptNote = async (noteId: string, status: string) => {
    if (!currentUser) return;
    if (status !== 'PENDING' && currentUser.role !== 'ADMIN' && currentUser.role !== 'SUPER_ADMIN') {
      showToast('Only pending uploads can be deleted.', 'error');
      return;
    }
    if (!window.confirm('Are you sure you want to delete this note upload?')) return;

    try {
      await ktService.deleteDepartmentNote(currentUser, noteId);
      showToast('Department note removed successfully.', 'success');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete note', 'error');
    }
  };

  const loadSampleDeptNote = () => {
    setDeptTitle('Graph Algorithms & Traversal Quick Revision Notes');
    setDeptDescription('Comprehensive BFS, DFS, Dijkstra, and Kruskal algorithms with solved step-by-step trace tables.');
    setDeptFileUrl('https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf');
    setDeptExamYear(2025);
  };

  // Handle Remedial KT File Upload
  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    if (!fileTitle.trim()) {
      showToast('Please enter a descriptive title for the study document', 'error');
      return;
    }
    if (!fileUrl.trim()) {
      showToast('Please provide a document link or sample URL', 'error');
      return;
    }

    const matchedSubject = subjects.find((s) => s.code === selectedSubjectCode);
    const subjectId = matchedSubject ? matchedSubject.id : `sub_${selectedSubjectCode.toLowerCase()}`;

    setIsUploading(true);
    try {
      await ktService.uploadStudyFile(
        currentUser,
        subjectId,
        selectedSubjectCode,
        fileTitle.trim(),
        fileDescription.trim(),
        fileUrl.trim(),
        fileType
      );
      showToast('Study file uploaded! Sent to Administration for approval.', 'success');
      setFileTitle('');
      setFileDescription('');
      setFileUrl('');
    } catch (err: any) {
      showToast(err.message || 'Failed to upload study file', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  const loadSamplePreset = () => {
    setFileTitle('Distributed Systems: Consensus & Clock Sync Formula Sheet');
    setFileDescription('Handwritten summary of Vector Clocks and Byzantine fault recovery algorithms with 5 solved numericals.');
    setFileUrl('https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf');
    setFileType('PDF');
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-800 via-teal-800 to-slate-900 rounded-3xl p-6 sm:p-7 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 text-xs font-semibold backdrop-blur-md">
            <GraduationCap className="w-4 h-4 text-emerald-300" />
            Faculty Academic Recovery & Department Notes Desk
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
            Curriculum Resources & KT Backlog Mentorship
          </h2>
          <p className="text-emerald-100/90 text-xs sm:text-sm leading-relaxed">
            Upload verified department notes structured by Academic Year, Subject, and Exam Year. Support students in regular study and supplementary KT exam recovery.
          </p>
        </div>
      </div>

      {/* KPI Stats Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Pending KT Candidates</span>
            <Users className="w-4 h-4 text-amber-600" />
          </div>
          <p className="text-3xl font-black text-amber-600">{pendingKTCount}</p>
          <p className="text-xs text-slate-400">Awaiting re-examination in your subjects</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Cleared Supplementary</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-3xl font-black text-emerald-600">{clearedKTCount}</p>
          <p className="text-xs text-slate-400">Passed backlog on re-evaluation</p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm space-y-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-bold uppercase tracking-wider">
            <span>Department Notes Uploaded</span>
            <Library className="w-4 h-4 text-blue-600" />
          </div>
          <p className="text-3xl font-black text-slate-900">{myDeptNotes.length}</p>
          <p className="text-xs text-slate-400">
            {myDeptNotes.filter((n) => n.approvalStatus === 'APPROVED').length} approved by Admin
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('DEPT_NOTES')}
          className={`px-5 py-3 text-xs font-bold border-b-2 flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'DEPT_NOTES'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/40'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Library className="w-4 h-4" />
          Department Notes Library Upload ({myDeptNotes.length})
        </button>
        <button
          onClick={() => setActiveTab('REMEDIAL_FILES')}
          className={`px-5 py-3 text-xs font-bold border-b-2 flex items-center gap-2 cursor-pointer transition-all ${
            activeTab === 'REMEDIAL_FILES'
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/40'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          KT Remedial Revision Files ({myFiles.length})
        </button>
      </div>

      {/* TAB 1: Department Notes Library Form & List */}
      {activeTab === 'DEPT_NOTES' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Upload Department Notes Form */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-600" />
                Upload Department Notes
              </h3>
              <button
                onClick={loadSampleDeptNote}
                className="text-xs text-emerald-700 hover:text-emerald-800 font-bold cursor-pointer"
              >
                Fill Sample Note
              </button>
            </div>

            <div className="bg-blue-50 border border-blue-200 rounded-xl p-3 text-xs text-blue-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <span>
                Select predefined <strong>Academic Year</strong> and <strong>Subject</strong> created by Admin. Uploads stay <span className="font-bold underline">PENDING</span> until Admin approval.
              </span>
            </div>

            <form onSubmit={handleDeptNoteSubmit} className="space-y-4 text-xs">
              {/* 1. Academic Year (Predefined from Admin) */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Academic Year <span className="text-red-500">*</span>
                </label>
                <select
                  value={deptAcademicYearId}
                  onChange={(e) => setDeptAcademicYearId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                >
                  {academicYears.map((ay) => (
                    <option key={ay.id} value={ay.id}>
                      {ay.code} — {ay.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* 2. Subject (Cascades from Academic Year) */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Subject <span className="text-red-500">*</span>
                </label>
                <select
                  value={deptSubjectId}
                  onChange={(e) => setDeptSubjectId(e.target.value)}
                  disabled={deptFilteredSubjects.length === 0}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500 disabled:opacity-50"
                  required
                >
                  {deptFilteredSubjects.length === 0 ? (
                    <option value="">No subjects found for selected Academic Year</option>
                  ) : (
                    deptFilteredSubjects.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.code ? `${s.code} - ` : ''}{s.name}
                      </option>
                    ))
                  )}
                </select>
              </div>

              {/* 3. Exam Year */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Exam Year <span className="text-red-500">*</span>
                </label>
                <select
                  value={deptExamYear}
                  onChange={(e) => setDeptExamYear(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                >
                  <option value={2026}>2026</option>
                  <option value={2025}>2025</option>
                  <option value={2024}>2024</option>
                  <option value={2023}>2023</option>
                  <option value={2022}>2022</option>
                </select>
              </div>

              {/* 4. Title */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Note Title <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={deptTitle}
                  onChange={(e) => setDeptTitle(e.target.value)}
                  placeholder="e.g. Unit 2 Tree Traversal & Binary Search Trees"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
              </div>

              {/* 5. Description */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description / Topic Summary
                </label>
                <textarea
                  rows={2}
                  value={deptDescription}
                  onChange={(e) => setDeptDescription(e.target.value)}
                  placeholder="Concise overview of syllabus units covered in this PDF..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* 6. File URL */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  PDF File URL <span className="text-red-500">*</span>
                </label>
                <input
                  type="url"
                  value={deptFileUrl}
                  onChange={(e) => setDeptFileUrl(e.target.value)}
                  placeholder="https://drive.google.com/... or cloud storage URL"
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  required
                />
                <span className="text-[10px] text-slate-400 mt-1 block">Only PDF documents are supported for standard library storage.</span>
              </div>

              <button
                type="submit"
                disabled={isSubmittingDeptNote}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-50 transition-colors"
              >
                {isSubmittingDeptNote ? 'Submitting...' : 'Upload Department Note (Pending Review)'}
              </button>
            </form>
          </div>

          {/* Right: My Uploaded Department Notes List */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900">
                My Uploaded Department Notes ({myDeptNotes.length})
              </h3>
              <span className="text-xs text-slate-400 font-normal">Real-time status tracking</span>
            </div>

            {myDeptNotes.length === 0 ? (
              <div className="py-12 text-center text-slate-400 text-xs">
                You have not uploaded any department library notes yet.
              </div>
            ) : (
              <div className="space-y-3">
                {myDeptNotes.map((note) => (
                  <div
                    key={note.id}
                    className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-2.5"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-[10px] font-bold text-blue-800 bg-blue-100 px-2 py-0.5 rounded border border-blue-200">
                          {note.academicYearName}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-slate-700 bg-white px-2 py-0.5 rounded border border-slate-200">
                          {note.subjectName}
                        </span>
                        <span className="text-[10px] font-bold text-slate-500">
                          {note.examYear}
                        </span>
                      </div>

                      {/* Status Badge */}
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold flex items-center gap-1 ${
                            note.approvalStatus === 'APPROVED'
                              ? 'bg-emerald-100 text-emerald-800'
                              : note.approvalStatus === 'REJECTED'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {note.approvalStatus === 'APPROVED' ? (
                            <>
                              <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                              APPROVED & LIVE
                            </>
                          ) : note.approvalStatus === 'REJECTED' ? (
                            <>
                              <XCircle className="w-3 h-3 text-rose-600" />
                              REJECTED
                            </>
                          ) : (
                            <>
                              <Clock className="w-3 h-3 text-amber-600" />
                              PENDING ADMIN REVIEW
                            </>
                          )}
                        </span>

                        {/* Faculty can delete own PENDING note */}
                        {note.approvalStatus === 'PENDING' && (
                          <button
                            onClick={() => handleDeleteDeptNote(note.id, note.approvalStatus)}
                            className="p-1 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete pending upload"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>

                    <h4 className="font-bold text-slate-900 text-sm">{note.title}</h4>
                    {note.description && (
                      <p className="text-slate-600 text-xs line-clamp-2">{note.description}</p>
                    )}

                    {note.approvalStatus === 'REJECTED' && note.rejectionReason && (
                      <div className="bg-rose-50 border border-rose-200 rounded-lg p-2 text-rose-800 text-[11px]">
                        <strong>Rejection Reason:</strong> {note.rejectionReason}
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                      <a
                        href={note.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 text-[11px]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Preview Document (PDF)
                      </a>
                      <span className="text-[10px] text-slate-400">
                        Uploaded: {new Date(note.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Remedial KT Upload Form & List */}
      {activeTab === 'REMEDIAL_FILES' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Upload Study Notes Form */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Upload className="w-4 h-4 text-emerald-600" />
                Upload Revision Document
              </h3>
              <button
                onClick={loadSamplePreset}
                className="text-xs text-emerald-700 hover:text-emerald-800 font-bold cursor-pointer"
              >
                Fill Sample Note
              </button>
            </div>

            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-xs text-amber-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>
                <strong>Rule 2:</strong> Study files reach students only after Admin verification. Once submitted, status remains <span className="font-bold underline">PENDING</span> until approved.
              </span>
            </div>

            <form onSubmit={handleUploadSubmit} className="space-y-4 text-xs">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Select Course / Subject
                </label>
                <select
                  value={selectedSubjectCode}
                  onChange={(e) => setSelectedSubjectCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900 font-semibold"
                >
                  {taughtSubjects.map((s) => (
                    <option key={s.id} value={s.code}>
                      {s.code} - {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Document Title
                </label>
                <input
                  type="text"
                  value={fileTitle}
                  onChange={(e) => setFileTitle(e.target.value)}
                  placeholder="e.g. Unit 3 Numerical Solved Sheets"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                  required
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Description / Coverage
                </label>
                <textarea
                  rows={2}
                  value={fileDescription}
                  onChange={(e) => setFileDescription(e.target.value)}
                  placeholder="Explain what concepts or questions are solved..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="col-span-2">
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    File URL / Link
                  </label>
                  <input
                    type="url"
                    value={fileUrl}
                    onChange={(e) => setFileUrl(e.target.value)}
                    placeholder="https://drive.google.com/..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Format
                  </label>
                  <select
                    value={fileType}
                    onChange={(e) => setFileType(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 text-slate-900"
                  >
                    <option value="PDF">PDF</option>
                    <option value="DOCX">DOCX</option>
                    <option value="ZIP">ZIP</option>
                  </select>
                </div>
              </div>

              <button
                type="submit"
                disabled={isUploading}
                className="w-full py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
              >
                {isUploading ? 'Submitting...' : 'Submit File for Admin Approval'}
              </button>
            </form>
          </div>

          {/* Right: Uploaded Files Status */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center justify-between pb-2 border-b border-slate-100">
              <span>My Remedial Study Files ({myFiles.length})</span>
              <span className="text-xs text-slate-400 font-normal">Real-time approval status</span>
            </h3>

            {myFiles.length === 0 ? (
              <div className="py-8 text-center text-slate-400 text-xs">
                You have not uploaded any study materials yet.
              </div>
            ) : (
              <div className="space-y-3">
                {myFiles.map((f) => (
                  <div
                    key={f.id}
                    className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                          {f.subjectCode}
                        </span>
                        <h4 className="font-bold text-slate-900">{f.title}</h4>
                      </div>

                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                          f.approvalStatus === 'APPROVED'
                            ? 'bg-emerald-100 text-emerald-800'
                            : f.approvalStatus === 'REJECTED'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {f.approvalStatus === 'APPROVED'
                          ? '✓ APPROVED BY ADMIN'
                          : f.approvalStatus === 'REJECTED'
                          ? '✗ REJECTED'
                          : '⏳ PENDING ADMIN REVIEW'}
                      </span>
                    </div>

                    <p className="text-slate-600 text-[11px] line-clamp-2">{f.description}</p>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-200/60">
                      <a
                        href={f.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 text-[11px]"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Preview Resource ({f.fileType})
                      </a>
                      <span className="text-[10px] text-slate-400">
                        Uploaded on {new Date(f.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
