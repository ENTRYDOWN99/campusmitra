import React, { useState, useEffect } from 'react';
import {
  Users,
  BellRing,
  CheckCircle2,
  UserX,
  Clock,
  Lock,
  Unlock,
  FileText,
} from 'lucide-react';
import { facultyService } from '../../services/facultyService';
import { useToast } from '../../context/ToastContext';
import type { QueueEntry } from '../../types';

interface FacultyQueueManagerProps {
  facultyId: string;
}

export const FacultyQueueManager: React.FC<FacultyQueueManagerProps> = ({ facultyId }) => {
  const { addToast } = useToast();
  const [queueEntries, setQueueEntries] = useState<QueueEntry[]>([]);
  const [isQueueOpen, setIsQueueOpen] = useState(true);

  useEffect(() => {
    const unsub = facultyService.subscribeFacultyQueue(facultyId, (entries) => {
      setQueueEntries(entries);
    });

    return () => unsub();
  }, [facultyId]);

  const activeWaiting = queueEntries.filter((e) => e.status === 'WAITING');
  const currentlyCalled = queueEntries.find((e) => e.status === 'CALLED');
  const pastEntries = queueEntries.filter(
    (e) => e.status === 'COMPLETED' || e.status === 'SKIPPED' || e.status === 'CANCELLED'
  );

  const handleCallNext = async (entry: QueueEntry) => {
    try {
      await facultyService.callNextStudent(facultyId, entry.id, entry.studentId, entry.tokenNumber);
      addToast(
        'success',
        `Called Token #${entry.tokenNumber}`,
        `In-app arrival alert sent to ${entry.studentName}.`
      );
    } catch (err: any) {
      addToast('error', 'Call failed', err.message);
    }
  };

  const handleMarkCompleted = async (entry: QueueEntry) => {
    try {
      await facultyService.markQueueCompleted(entry.id, entry.studentId);
      addToast(
        'success',
        'Consultation Completed',
        `Token #${entry.tokenNumber} marked completed. Feedback invitation sent.`
      );
    } catch (err: any) {
      addToast('error', 'Completion failed', err.message);
    }
  };

  const handleSkip = async (entry: QueueEntry) => {
    if (confirm(`Skip token #${entry.tokenNumber} (${entry.studentName}) as no-show?`)) {
      try {
        await facultyService.skipQueueStudent(entry.id, entry.studentId);
        addToast('info', 'Student Skipped', `Token #${entry.tokenNumber} skipped.`);
      } catch (err: any) {
        addToast('error', 'Skip failed', err.message);
      }
    }
  };

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Top Controls Bar */}
      <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              Path 1: Virtual Queue Manager
            </span>
          </div>
          <h2 className="text-xl font-black text-slate-900 mt-1">
            Student Consultation Queue
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Call waiting students one-by-one. Each student receives an instant in-app alert when called.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setIsQueueOpen(!isQueueOpen);
              addToast(
                isQueueOpen ? 'warning' : 'success',
                isQueueOpen ? 'Queue Paused' : 'Queue Resumed',
                isQueueOpen ? 'New student queue admissions paused.' : 'Students can now take tokens.'
              );
            }}
            className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all ${
              isQueueOpen
                ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100'
                : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100'
            }`}
          >
            {isQueueOpen ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
            <span>{isQueueOpen ? 'Close Queue Admissions' : 'Open Queue Admissions'}</span>
          </button>
        </div>
      </div>

      {/* Currently Called Spotlight Card */}
      {currentlyCalled ? (
        <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-700 text-white shadow-xl shadow-emerald-500/20 relative overflow-hidden animate-pulse">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 relative z-10">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 text-emerald-100 text-xs font-bold mb-2">
                <BellRing className="w-3.5 h-3.5 text-yellow-300 animate-bounce" />
                CURRENTLY IN CABIN / CALLED
              </div>
              <div className="text-3xl font-black tracking-tight">
                Token #{currentlyCalled.tokenNumber}: {currentlyCalled.studentName}
              </div>
              <div className="text-emerald-100 text-xs mt-1">
                {currentlyCalled.studentRollNo && `Roll No: ${currentlyCalled.studentRollNo} • `}
                Called at: {currentlyCalled.calledAt ? new Date(currentlyCalled.calledAt).toLocaleTimeString() : 'Just now'}
              </div>
              {currentlyCalled.notes && (
                <div className="mt-2 text-xs bg-white/10 p-2.5 rounded-xl border border-white/20">
                  <span className="font-semibold text-emerald-200">Consultation Note:</span> {currentlyCalled.notes}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => handleMarkCompleted(currentlyCalled)}
                className="flex items-center gap-2 px-4 py-2.5 bg-white text-emerald-900 rounded-xl text-xs font-bold hover:bg-emerald-50 shadow-sm transition-all"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>Mark Completed</span>
              </button>
              <button
                onClick={() => handleSkip(currentlyCalled)}
                className="flex items-center gap-1.5 px-3.5 py-2.5 bg-rose-500/80 hover:bg-rose-600 text-white rounded-xl text-xs font-semibold transition-all"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Skip No-Show</span>
              </button>
            </div>
          </div>
        </div>
      ) : activeWaiting.length > 0 ? (
        <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 text-blue-900 flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <Users className="w-4 h-4 text-blue-600" />
            <span>Ready to consult: {activeWaiting.length} student(s) waiting in queue.</span>
          </div>
          <button
            onClick={() => handleCallNext(activeWaiting[0])}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
          >
            <BellRing className="w-3.5 h-3.5" />
            <span>Call Next (Token #{activeWaiting[0].tokenNumber})</span>
          </button>
        </div>
      ) : null}

      {/* Waiting Students Queue Table / Cards */}
      <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs">
        <div className="flex items-center justify-between pb-4 border-b border-slate-100 mb-4">
          <h3 className="font-bold text-slate-900 text-base flex items-center gap-2">
            <Users className="w-4 h-4 text-slate-500" />
            Waiting Queue ({activeWaiting.length})
          </h3>
          <span className="text-xs text-slate-400">Position ordered</span>
        </div>

        {activeWaiting.length === 0 ? (
          <div className="py-12 text-center text-slate-400">
            <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <p className="text-sm font-semibold text-slate-700">No students waiting in queue</p>
            <p className="text-xs text-slate-400 mt-0.5">
              When your status is set to &quot;Available&quot;, students can join and their tickets will appear here live.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {activeWaiting.map((entry, index) => (
              <div
                key={entry.id}
                className="p-4 rounded-2xl border border-slate-200 hover:border-slate-300 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-50/50"
              >
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-800 font-black text-sm flex items-center justify-center shrink-0">
                    #{entry.tokenNumber}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 text-sm">{entry.studentName}</span>
                      {entry.studentRollNo && (
                        <span className="text-[11px] font-semibold text-slate-500 bg-white px-2 py-0.5 rounded-md border border-slate-200">
                          {entry.studentRollNo}
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400">Position {index + 1}</span>
                    </div>

                    {entry.notes && (
                      <p className="text-xs text-slate-600 mt-1 flex items-center gap-1">
                        <FileText className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{entry.notes}</span>
                      </p>
                    )}

                    <div className="text-[10px] text-slate-400 mt-1 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>Joined: {new Date(entry.joinedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    onClick={() => handleCallNext(entry)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold shadow-xs transition-colors"
                  >
                    <BellRing className="w-3.5 h-3.5" />
                    <span>Call Student</span>
                  </button>
                  <button
                    onClick={() => handleSkip(entry)}
                    className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition-colors"
                    title="Skip no-show"
                  >
                    <UserX className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Completed & Past Queue Log */}
      {pastEntries.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-5 shadow-xs">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
            Recent Queue History Today ({pastEntries.length})
          </div>
          <div className="space-y-2">
            {pastEntries.slice(0, 5).map((entry) => (
              <div
                key={entry.id}
                className="flex items-center justify-between text-xs p-2.5 rounded-xl bg-slate-50 text-slate-600"
              >
                <div className="flex items-center gap-2">
                  <span className="font-bold text-slate-800">Token #{entry.tokenNumber}</span>
                  <span>{entry.studentName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      entry.status === 'COMPLETED'
                        ? 'bg-emerald-100 text-emerald-800'
                        : entry.status === 'SKIPPED'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {entry.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
