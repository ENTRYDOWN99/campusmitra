import React, { useState, useEffect } from 'react';
import {
  GraduationCap,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  AlertTriangle,
  History,
  Download,
} from 'lucide-react';
import { dbService } from '../../services/dbService';
import { useAuth } from '../../context/AuthContext';
import type {
  KTStudent,
  KTStudyFile,
  KTTimetable,
  KTStatusHistory,
} from '../../types';
import { DepartmentNotesLibrary } from './DepartmentNotesLibrary';

export const StudentKTView: React.FC = () => {
  const { currentUser } = useAuth();

  const [myKTRecords, setMyKTRecords] = useState<KTStudent[]>([]);
  const [approvedStudyFiles, setApprovedStudyFiles] = useState<KTStudyFile[]>([]);
  const [timetableSlots, setTimetableSlots] = useState<KTTimetable[]>([]);
  const [myHistory, setMyHistory] = useState<KTStatusHistory[]>([]);

  useEffect(() => {
    if (!currentUser) return;

    // RULE 1 & 4: Students can ONLY query own KT data
    const unsubStudents = dbService.onCollectionSnapshot('kt_students', (docs) => {
      const all = docs as KTStudent[];
      const mine = all.filter(
        (s) =>
          s.studentId === currentUser.id ||
          s.studentRollNo.toLowerCase() === currentUser.studentRollNo?.toLowerCase()
      );
      setMyKTRecords(mine);
    });

    // RULE 2: Study files reach students ONLY after Admin approval (approvalStatus === 'APPROVED')
    const unsubFiles = dbService.onCollectionSnapshot('kt_study_files', (docs) => {
      const all = docs as KTStudyFile[];
      const approvedOnly = all.filter((f) => f.approvalStatus === 'APPROVED');
      setApprovedStudyFiles(approvedOnly);
    });

    // Timetable
    const unsubTT = dbService.onCollectionSnapshot('kt_timetable', (docs) => {
      setTimetableSlots(docs as KTTimetable[]);
    });

    // Status History
    const unsubHist = dbService.onCollectionSnapshot('kt_status_history', (docs) => {
      const all = docs as KTStatusHistory[];
      const mine = all.filter((h) => h.studentId === currentUser.id);
      setMyHistory(mine);
    });

    return () => {
      unsubStudents();
      unsubFiles();
      unsubTT();
      unsubHist();
    };
  }, [currentUser]);

  const hasPendingKT = myKTRecords.some((r) => r.status === 'PENDING' || r.status === 'FAILED');
  const clearedCount = myKTRecords.filter((r) => r.status === 'CLEARED').length;

  return (
    <div className="app-stack">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 rounded-2xl sm:rounded-3xl adaptive-hero text-white shadow-lg relative overflow-hidden">
        <div className="relative z-10 max-w-2xl space-y-2 sm:space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-blue-500/20 text-blue-200 text-xs font-semibold backdrop-blur-md">
            <GraduationCap className="w-4 h-4 text-blue-300" />
            University Academic Recovery & KT Status
          </div>
          <h2 className="text-lg sm:text-2xl font-black tracking-tight">
            My Examination Records, Study Sheets & Timetable
          </h2>
          <p className="text-blue-100/90 text-xs sm:text-sm leading-relaxed">
            Strict Zero-Leak Privacy: You can only view your own examination records ({currentUser?.studentRollNo}).
            Access vetted faculty revision notes, download supplementary exam hall tickets, and track your clearance history.
          </p>
        </div>
      </div>

      {/* Summary Alert Banner */}
      {!hasPendingKT && myKTRecords.length > 0 && (
        <div className="bg-emerald-50 border border-emerald-200 rounded-2xl adaptive-card flex items-center gap-3 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-emerald-900">
              All Backlog Courses Cleared ({clearedCount} Subjects Cleared)!
            </h3>
            <p className="text-xs text-emerald-700 mt-0.5">
              Congratulations! You currently have zero pending KT courses. All university requirements have been cleared.
            </p>
          </div>
        </div>
      )}

      {hasPendingKT && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl adaptive-card flex items-center gap-3 shadow-2xs">
          <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-amber-900">Supplementary Examination Required</h3>
            <p className="text-xs text-amber-700 mt-0.5">
              You have pending KT course(s). Download the approved faculty notes below and check your scheduled exam venue on the timetable.
            </p>
          </div>
        </div>
      )}

      {/* Section 1: My KT Course Records */}
      <div className="bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 adaptive-card shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <GraduationCap className="w-5 h-5 text-blue-600" />
            My KT Subject Records ({currentUser?.studentRollNo})
          </h3>
          <span className="text-xs text-slate-400 font-medium">
            Confidential: Bound strictly to your student ID
          </span>
        </div>

        {myKTRecords.length === 0 ? (
          <div className="py-8 text-center text-slate-400 text-xs">
            No KT records found under your account. You have cleared all regular exams!
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myKTRecords.map((rec) => {
              const isCleared = rec.status === 'CLEARED';
              const total = (rec.internalMarks || 0) + (rec.externalMarks || 0);

              return (
                <div
                  key={rec.id}
                  className={`p-5 rounded-2xl border space-y-3 transition-all ${
                    isCleared
                      ? 'border-emerald-300 bg-emerald-50/20'
                      : 'border-amber-300 bg-amber-50/20 ring-2 ring-amber-500/10'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-slate-800 bg-white px-2.5 py-1 rounded-md border border-slate-200">
                      {rec.subjectCode}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-black ${
                        isCleared
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {rec.status === 'CLEARED' ? '✓ CLEARED' : '⚠️ PENDING KT'}
                    </span>
                  </div>

                  <div>
                    <h4 className="text-base font-extrabold text-slate-900">{rec.subjectName}</h4>
                    <p className="text-xs text-slate-500 mt-1">Semester {rec.semester} • Attempt #{rec.attemptNumber}</p>
                  </div>

                  {/* Score breakdown */}
                  <div className="bg-white/80 rounded-xl p-3 border border-slate-200/60 grid grid-cols-3 gap-2 text-center text-xs">
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Internal</p>
                      <p className="font-extrabold text-slate-800">{rec.internalMarks}/40</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase">External</p>
                      <p className="font-extrabold text-slate-800">{rec.externalMarks}/60</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-slate-400 font-bold uppercase">Total</p>
                      <p className={`font-black ${isCleared ? 'text-emerald-700' : 'text-amber-700'}`}>
                        {total}/100
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Approved Faculty Study Files & Materials */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between pb-2 border-b border-slate-100">
          <div>
            <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-blue-600" />
              Approved Faculty Revision Materials & Question Papers
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Only study notes and question banks formally verified and approved by College Administration are displayed here.
            </p>
          </div>
          <span className="text-xs px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-bold">
            {approvedStudyFiles.length} Vetted Files
          </span>
        </div>

        {approvedStudyFiles.length === 0 ? (
          <div className="py-8 text-center text-slate-400 text-xs">
            No approved study files available at this time.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {approvedStudyFiles.map((file) => (
              <div
                key={file.id}
                className="bg-slate-50/70 border border-slate-200 rounded-2xl p-4 text-xs space-y-2 hover:border-blue-300 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                    {file.subjectCode}
                  </span>
                  <span className="text-[10px] text-emerald-700 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Admin Approved
                  </span>
                </div>

                <h4 className="font-bold text-slate-900 text-sm">{file.title}</h4>
                <p className="text-slate-600 text-xs leading-relaxed line-clamp-2">{file.description}</p>

                <div className="pt-2 border-t border-slate-200/60 flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 font-mono">Format: {file.fileType}</span>
                  <a
                    href={file.fileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 text-white font-bold text-xs hover:bg-blue-700 shadow-2xs transition-colors"
                  >
                    <Download className="w-3 h-3" />
                    Download Note
                  </a>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* New Section: Department Notes Library (Academic Year -> Subject -> Exam Year) */}
      <DepartmentNotesLibrary />

      {/* Section 3: Supplementary Timetable & Exam Halls */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-4">
        <div className="pb-2 border-b border-slate-100">
          <h3 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-600" />
            Supplementary Examination Schedule & Room Allocations
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Report to the designated exam hall at least 15 minutes prior to the start time with your student ID card.
          </p>
        </div>

        {timetableSlots.length === 0 ? (
          <div className="py-8 text-center text-slate-400 text-xs">
            Supplementary timetable has not been published yet. Check back soon.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {timetableSlots.map((slot) => {
              // Highlight if this is the student's KT subject!
              const isMySubject = myKTRecords.some((r) => r.subjectCode === slot.subjectCode);

              return (
                <div
                  key={slot.id}
                  className={`p-4 rounded-2xl border text-xs space-y-2 ${
                    isMySubject
                      ? 'border-blue-300 bg-blue-50/30 ring-2 ring-blue-500/10'
                      : 'border-slate-200 bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-slate-800 bg-white px-2 py-0.5 rounded border border-slate-200">
                        {slot.subjectCode}
                      </span>
                      <span className="font-bold text-slate-900">{slot.examSession}</span>
                    </div>
                    {isMySubject && (
                      <span className="px-2 py-0.5 rounded text-[10px] font-black bg-blue-100 text-blue-800">
                        YOUR EXAM
                      </span>
                    )}
                  </div>

                  <p className="font-bold text-slate-800 text-sm">
                    📅 {new Date(slot.examDate).toLocaleDateString('en-IN', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' })}
                  </p>
                  <p className="text-slate-600 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-blue-600" />
                    Timing: {slot.startTime} to {slot.endTime}
                  </p>
                  <p className="text-slate-700 font-medium">📍 Venue: {slot.roomOrHall}</p>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 4: Audit Trail of Status Transitions */}
      {myHistory.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-sm space-y-3">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <History className="w-4 h-4 text-slate-500" />
            My KT Status Progression History ({myHistory.length})
          </p>
          <div className="space-y-2">
            {myHistory.map((h) => (
              <div
                key={h.id}
                className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-xs flex items-center justify-between"
              >
                <div>
                  <span className="font-bold text-slate-800">{h.oldStatus} &rarr; {h.newStatus}</span>
                  <p className="text-slate-600 text-[11px] mt-0.5">{h.remark}</p>
                </div>
                <span className="text-[10px] text-slate-400">
                  {new Date(h.timestamp).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
