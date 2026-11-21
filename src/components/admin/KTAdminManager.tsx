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
} from '../../types';

export const KTAdminManager: React.FC = () => {
  const { currentUser } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<'CSV_UPLOAD' | 'FILES_MODERATION' | 'TIMETABLE' | 'FINALIZATION'>('CSV_UPLOAD');

  // Firestore Snapshots
  const [ktResults, setKtResults] = useState<KTResult[]>([]);
  const [ktStudents, setKtStudents] = useState<KTStudent[]>([]);
  const [studyFiles, setStudyFiles] = useState<KTStudyFile[]>([]);
  const [timetable, setTimetable] = useState<KTTimetable[]>([]);
  const [historyLogs, setHistoryLogs] = useState<KTStatusHistory[]>([]);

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
    const unsubTT = dbService.onCollectionSnapshot('kt_timetable', (docs) => setTimetable(docs as KTTimetable[]));
    const unsubHistory = dbService.onCollectionSnapshot('kt_status_history', (docs) => setHistoryLogs(docs as KTStatusHistory[]));

    return () => {
      unsubResults();
      unsubStudents();
      unsubFiles();
      unsubTT();
      unsubHistory();
    };
  }, []);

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
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-rose-900 via-pink-900 to-slate-900 rounded-3xl p-6 sm:p-7 text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 text-rose-200 text-xs font-semibold backdrop-blur-md">
            <GraduationCap className="w-4 h-4 text-rose-300" />
            University Keep-Terms (KT) Examination Authority
          </div>
          <h2 className="text-xl sm:text-2xl font-black tracking-tight">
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
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-2.5 rounded-2xl border border-slate-200/80 shadow-sm">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setActiveTab('CSV_UPLOAD')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'CSV_UPLOAD'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Upload className="w-4 h-4" />
            <span>Upload Results CSV</span>
          </button>

          <button
            onClick={() => setActiveTab('FILES_MODERATION')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'FILES_MODERATION'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <FileCheck2 className="w-4 h-4" />
            <span>Study Files Moderation</span>
            {studyFiles.filter((f) => f.approvalStatus === 'PENDING').length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-amber-100 text-amber-900 font-bold animate-pulse">
                {studyFiles.filter((f) => f.approvalStatus === 'PENDING').length} Pending
              </span>
            )}
          </button>

          <button
            onClick={() => setActiveTab('TIMETABLE')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'TIMETABLE'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Publish Timetable</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-700">
              {timetable.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('FINALIZATION')}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
              activeTab === 'FINALIZATION'
                ? 'bg-rose-600 text-white shadow-md shadow-rose-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>Re-Exam & Final Status</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-slate-200 text-slate-700">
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

      {/* ================= TAB 2: STUDY FILES MODERATION ================= */}
      {activeTab === 'FILES_MODERATION' && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
          <div className="pb-3 border-b border-slate-100">
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <FileCheck2 className="w-5 h-5 text-rose-600" />
              Faculty Study Notes & Question Papers Moderation
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Strict Gatekeeper Rule: Faculty uploads remain invisible to students until Admin verifies and approves them.
            </p>
          </div>

          {studyFiles.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-xs">
              No study files uploaded by faculty yet.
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
    </div>
  );
};
